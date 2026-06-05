import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHmac } from 'crypto';
import * as QRCode from 'qrcode';
import { AttendanceStatus, NotificationType } from '@edutrack/shared';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MarkAttendanceDto } from './dto';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── QR-посещаемость ───────────────────────────────────
  private qrSecret(): string {
    return process.env.JWT_SECRET ?? 'edutrack_qr_secret';
  }

  private sign(studentId: string): string {
    const sig = createHmac('sha256', this.qrSecret()).update(studentId).digest('base64url').slice(0, 16);
    return `${Buffer.from(studentId).toString('base64url')}.${sig}`;
  }

  private verify(code: string): string {
    const [idPart, sig] = (code ?? '').split('.');
    if (!idPart || !sig) throw new BadRequestException('Некорректный QR-код');
    const studentId = Buffer.from(idPart, 'base64url').toString('utf8');
    const expected = createHmac('sha256', this.qrSecret()).update(studentId).digest('base64url').slice(0, 16);
    if (sig !== expected) throw new BadRequestException('Подпись QR-кода не совпадает');
    return studentId;
  }

  /** PNG QR-кода ученика: ссылка на страницу check-in. */
  async qrPng(studentId: string): Promise<Buffer> {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Ученик не найден');
    const base = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
    const url = `${base}/checkin?c=${this.sign(studentId)}`;
    return QRCode.toBuffer(url, { type: 'png', width: 360, margin: 2 });
  }

  /** Отметка по QR: PRESENT на сегодняшнем занятии группы ученика. */
  async checkin(code: string) {
    const studentId = this.verify(code);
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { group: true },
    });
    if (!student) throw new NotFoundException('Ученик не найден');
    if (!student.groupId) throw new BadRequestException('Ученик не привязан к группе');

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    let lesson = await this.prisma.lesson.findFirst({
      where: { groupId: student.groupId, date: { gte: dayStart } },
      orderBy: { date: 'desc' },
    });
    if (!lesson) {
      lesson = await this.prisma.lesson.create({
        data: { groupId: student.groupId, startTime: new Date().toTimeString().slice(0, 5) },
      });
    }

    const already = await this.prisma.attendance.findUnique({
      where: { lessonId_studentId: { lessonId: lesson.id, studentId } },
    });
    await this.prisma.attendance.upsert({
      where: { lessonId_studentId: { lessonId: lesson.id, studentId } },
      create: { lessonId: lesson.id, studentId, status: AttendanceStatus.PRESENT },
      update: { status: AttendanceStatus.PRESENT },
    });

    return {
      ok: true,
      fullName: student.fullName,
      group: student.group?.name ?? null,
      status: AttendanceStatus.PRESENT,
      alreadyMarked: Boolean(already),
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };
  }

  // Преподаватель «открывает» группу — создаётся занятие на сегодня
  async openLesson(groupId: string, topic?: string, startTime?: string) {
    const group = await this.prisma.group.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Группа не найдена');
    return this.prisma.lesson.create({
      data: { groupId, topic, startTime },
    });
  }

  async getLesson(lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        group: { include: { course: true, students: true } },
        attendances: true,
      },
    });
    if (!lesson) throw new NotFoundException('Занятие не найдено');
    return lesson;
  }

  /**
   * Отмечает посещаемость по списку учеников.
   * Для ABSENT и LATE — автоматически уведомляет родителя.
   */
  async mark(lessonId: string, marks: MarkAttendanceDto[]) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { group: { include: { course: true } } },
    });
    if (!lesson) throw new NotFoundException('Занятие не найдено');

    const results = [];
    for (const mark of marks) {
      const record = await this.prisma.attendance.upsert({
        where: { lessonId_studentId: { lessonId, studentId: mark.studentId } },
        create: {
          lessonId,
          studentId: mark.studentId,
          status: mark.status,
          lateMinutes: mark.lateMinutes,
          comment: mark.comment,
        },
        update: {
          status: mark.status,
          lateMinutes: mark.lateMinutes,
          comment: mark.comment,
        },
      });
      results.push(record);
      await this.maybeNotify(mark, lesson);
    }
    return results;
  }

  private async maybeNotify(
    mark: MarkAttendanceDto,
    lesson: { startTime: string | null; group: { course: { name: string } } },
  ) {
    if (mark.status === AttendanceStatus.PRESENT) return;

    const student = await this.prisma.student.findUnique({
      where: { id: mark.studentId },
      select: { parentId: true },
    });
    if (!student?.parentId) return;

    if (mark.status === AttendanceStatus.ABSENT) {
      await this.notifications.notifyParent({
        parentId: student.parentId,
        type: NotificationType.ATTENDANCE_ABSENT,
        vars: { courseName: lesson.group.course.name, time: lesson.startTime ?? '—' },
      });
    } else if (mark.status === AttendanceStatus.LATE) {
      await this.notifications.notifyParent({
        parentId: student.parentId,
        type: NotificationType.ATTENDANCE_LATE,
        vars: { lateMinutes: mark.lateMinutes ?? 0 },
      });
    }
  }

  // Посещаемость ученика за период (по умолчанию текущий месяц)
  async studentHistory(studentId: string, from?: Date) {
    const since = from ?? new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    return this.prisma.attendance.findMany({
      where: { studentId, lesson: { date: { gte: since } } },
      include: { lesson: { include: { group: { include: { course: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
