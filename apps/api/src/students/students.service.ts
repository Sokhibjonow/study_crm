import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { StudentStatus } from '@edutrack/shared';
import { PrismaService } from '../prisma/prisma.service';
import { signTgToken } from '../common/tg-link';
import { CreateStudentDto, UpdateStudentDto } from './dto';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** PNG QR-кода для привязки Telegram родителя: deep-link t.me/<bot>?start=<token>. */
  async tgLinkQr(studentId: string): Promise<Buffer> {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { parentId: true },
    });
    if (!student) throw new NotFoundException('Ученик не найден');
    if (!student.parentId) throw new BadRequestException('У ученика нет родителя');

    const username = process.env.BOT_USERNAME ?? 'EdutrackCrmBot';
    const url = `https://t.me/${username}?start=${signTgToken(student.parentId)}`;
    return QRCode.toBuffer(url, { type: 'png', width: 360, margin: 2 });
  }

  findAll(filters: { groupId?: string; status?: StudentStatus }) {
    return this.prisma.student.findMany({
      where: {
        groupId: filters.groupId,
        status: filters.status,
      },
      include: {
        group: { include: { course: true } },
        parent: true,
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(id: string) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        group: { include: { course: true, schedules: true } },
        parent: true,
        payments: { orderBy: { dueDate: 'desc' } },
        testResults: { orderBy: { date: 'desc' } },
        attendances: { orderBy: { createdAt: 'desc' }, take: 30, include: { lesson: true } },
      },
    });
    if (!student) throw new NotFoundException('Ученик не найден');
    return student;
  }

  async create(dto: CreateStudentDto) {
    let parentId = dto.parentId;

    // Если переданы данные родителя — создаём/переиспользуем запись
    if (!parentId && dto.parent) {
      const parent = await this.prisma.parent.create({
        data: {
          fullName: dto.parent.fullName,
          phone: dto.parent.phone,
          additionalPhone: dto.parent.additionalPhone,
          telegramId: dto.parent.telegramId,
        },
      });
      parentId = parent.id;
    }

    return this.prisma.student.create({
      data: {
        fullName: dto.fullName,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        phone: dto.phone,
        groupId: dto.groupId,
        parentId,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        status: dto.status ?? StudentStatus.ACTIVE,
      },
      include: { parent: true, group: true },
    });
  }

  update(id: string, dto: UpdateStudentDto) {
    return this.prisma.student.update({
      where: { id },
      data: {
        fullName: dto.fullName,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        phone: dto.phone,
        groupId: dto.groupId,
        parentId: dto.parentId,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        status: dto.status,
      },
    });
  }

  remove(id: string) {
    return this.prisma.student.delete({ where: { id } });
  }
}
