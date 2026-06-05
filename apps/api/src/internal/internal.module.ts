import { Body, Controller, Get, Injectable, Module, Query, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { AttendanceStatus } from '@edutrack/shared';
import { Public } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';
import { verifyTgToken } from '../common/tg-link';
import { InternalGuard } from './internal.guard';

class LinkDto {
  @IsString() telegramId!: string;
  @IsString() phone!: string;
}

class LinkTokenDto {
  @IsString() telegramId!: string;
  @IsString() token!: string;
}

@Injectable()
class InternalService {
  constructor(private readonly prisma: PrismaService) {}

  // Привязка Telegram-аккаунта к родителю по номеру телефона
  async link(telegramId: string, phone: string) {
    const normalized = phone.replace(/\s/g, '');
    const parent = await this.prisma.parent.findFirst({
      where: { OR: [{ phone: normalized }, { additionalPhone: normalized }] },
    });
    if (!parent) return { linked: false };
    await this.prisma.parent.update({ where: { id: parent.id }, data: { telegramId } });
    return { linked: true, fullName: parent.fullName };
  }

  // Привязка по подписанному токену из QR/deep-link
  async linkByToken(telegramId: string, token: string) {
    const parentId = verifyTgToken(token);
    if (!parentId) return { linked: false };
    const parent = await this.prisma.parent.findUnique({ where: { id: parentId } });
    if (!parent) return { linked: false };
    await this.prisma.parent.update({ where: { id: parentId }, data: { telegramId } });
    return { linked: true, fullName: parent.fullName };
  }

  private async parentByTg(telegramId: string) {
    return this.prisma.parent.findUnique({ where: { telegramId } });
  }

  async profile(telegramId: string) {
    const parent = await this.parentByTg(telegramId);
    if (!parent) return null;
    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id },
      include: { group: { include: { course: true } } },
    });
    return { fullName: parent.fullName, phone: parent.phone, children: students.map((s) => ({
      fullName: s.fullName,
      course: s.group?.course.name ?? null,
      group: s.group?.name ?? null,
    })) };
  }

  async attendance(telegramId: string) {
    const parent = await this.parentByTg(telegramId);
    if (!parent) return null;
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id },
      include: {
        attendances: { where: { lesson: { date: { gte: monthStart } } }, include: { lesson: true } },
      },
    });
    return students.map((s) => {
      const total = s.attendances.length;
      const present = s.attendances.filter(
        (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
      ).length;
      return { fullName: s.fullName, present, total, recent: s.attendances.slice(-5).map((a) => ({
        date: a.lesson.date, status: a.status,
      })) };
    });
  }

  async payment(telegramId: string) {
    const parent = await this.parentByTg(telegramId);
    if (!parent) return null;
    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id },
      include: { payments: { orderBy: { dueDate: 'desc' }, take: 3 } },
    });
    return students.map((s) => ({
      fullName: s.fullName,
      payments: s.payments.map((p) => ({
        amount: Number(p.amount), status: p.status, dueDate: p.dueDate, period: p.period,
      })),
    }));
  }

  async schedule(telegramId: string) {
    const parent = await this.parentByTg(telegramId);
    if (!parent) return null;
    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id },
      include: { group: { include: { schedules: true, course: true } } },
    });
    return students.map((s) => ({
      fullName: s.fullName,
      course: s.group?.course.name ?? null,
      schedule: s.group?.schedules ?? [],
    }));
  }
}

@Controller('internal/bot')
@UseGuards(InternalGuard)
@Public()
class InternalController {
  constructor(private readonly svc: InternalService) {}

  @Get('link')
  link(@Query() q: LinkDto) {
    return this.svc.link(q.telegramId, q.phone);
  }

  @Get('link-token')
  linkToken(@Query() q: LinkTokenDto) {
    return this.svc.linkByToken(q.telegramId, q.token);
  }

  @Get('profile')
  profile(@Query('telegramId') telegramId: string) {
    return this.svc.profile(telegramId);
  }

  @Get('attendance')
  attendance(@Query('telegramId') telegramId: string) {
    return this.svc.attendance(telegramId);
  }

  @Get('payment')
  payment(@Query('telegramId') telegramId: string) {
    return this.svc.payment(telegramId);
  }

  @Get('schedule')
  schedule(@Query('telegramId') telegramId: string) {
    return this.svc.schedule(telegramId);
  }
}

@Module({ controllers: [InternalController], providers: [InternalService] })
export class InternalModule {}
