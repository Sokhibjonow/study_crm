import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Logger } from '@nestjs/common';
import { NotificationType, PaymentStatus } from '@edutrack/shared';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreatePaymentDto } from './dto';

export type CheckoutProvider = 'payme' | 'click';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  findAll(filters: { studentId?: string; status?: PaymentStatus }) {
    return this.prisma.payment.findMany({
      where: { studentId: filters.studentId, status: filters.status },
      include: { student: { select: { id: true, fullName: true, parentId: true } } },
      orderBy: { dueDate: 'desc' },
    });
  }

  create(dto: CreatePaymentDto) {
    return this.prisma.payment.create({
      data: {
        studentId: dto.studentId,
        amount: dto.amount,
        dueDate: new Date(dto.dueDate),
        period: dto.period,
        status: PaymentStatus.PENDING,
      },
    });
  }

  // Администратор отмечает оплату
  async markPaid(paymentId: string, method?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { student: true },
    });
    if (!payment) throw new NotFoundException('Платёж не найден');

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.PAID, paidAt: new Date(), method },
    });

    if (payment.student.parentId) {
      await this.notifications.notifyParent({
        parentId: payment.student.parentId,
        type: NotificationType.PAYMENT_RECEIVED,
      });
    }
    return updated;
  }

  /**
   * Формирует checkout-ссылку онлайн-оплаты.
   * Если merchant-реквизиты не заданы — возвращает mock-ссылку на страницу симуляции.
   */
  async checkout(paymentId: string, provider: CheckoutProvider) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Платёж не найден');
    if (payment.status === PaymentStatus.PAID) throw new BadRequestException('Платёж уже оплачен');

    const amount = Number(payment.amount);
    const web = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
    const merchant = process.env.PAYMENT_MERCHANT_ID;

    if (!merchant) {
      return {
        provider,
        mock: true,
        url: `${web}/pay-mock?payment=${paymentId}&provider=${provider}&amount=${amount}`,
      };
    }

    if (provider === 'payme') {
      // Payme: base64(m=merchant;ac.payment_id=ID;a=сумма_в_тийинах)
      const params = `m=${merchant};ac.payment_id=${paymentId};a=${Math.round(amount * 100)}`;
      const url = `https://checkout.paycom.uz/${Buffer.from(params).toString('base64')}`;
      return { provider, mock: false, url };
    }

    // Click
    const serviceId = process.env.CLICK_SERVICE_ID ?? '';
    const url =
      `https://my.click.uz/services/pay?service_id=${serviceId}` +
      `&merchant_id=${merchant}&amount=${amount}&transaction_param=${paymentId}`;
    return { provider, mock: false, url };
  }

  /** Подтверждение онлайн-оплаты (webhook провайдера / mock-страница). */
  async confirmOnline(paymentId: string, provider: CheckoutProvider) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Платёж не найден');
    if (payment.status === PaymentStatus.PAID) return { ok: true, alreadyPaid: true };
    await this.markPaid(paymentId, provider);
    return { ok: true };
  }

  // Ежедневная проверка: напоминания за 3 дня и просрочки
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkDuePayments() {
    const now = new Date();
    const in3Days = new Date(now);
    in3Days.setDate(now.getDate() + 3);

    // Напоминания за ~3 дня
    const upcoming = await this.prisma.payment.findMany({
      where: {
        status: PaymentStatus.PENDING,
        dueDate: { gte: now, lte: in3Days },
      },
      include: { student: true },
    });
    for (const p of upcoming) {
      if (p.student.parentId) {
        await this.notifications.notifyParent({
          parentId: p.student.parentId,
          type: NotificationType.PAYMENT_REMINDER,
          vars: { days: 3 },
        });
      }
    }

    // Просрочки
    const overdue = await this.prisma.payment.findMany({
      where: { status: PaymentStatus.PENDING, dueDate: { lt: now } },
      include: { student: true },
    });
    for (const p of overdue) {
      await this.prisma.payment.update({
        where: { id: p.id },
        data: { status: PaymentStatus.OVERDUE },
      });
      if (p.student.parentId) {
        await this.notifications.notifyParent({
          parentId: p.student.parentId,
          type: NotificationType.PAYMENT_OVERDUE,
        });
      }
    }
    this.logger.log(
      `Проверка оплат: ${upcoming.length} напоминаний, ${overdue.length} просрочек`,
    );
    return { reminders: upcoming.length, overdue: overdue.length };
  }
}
