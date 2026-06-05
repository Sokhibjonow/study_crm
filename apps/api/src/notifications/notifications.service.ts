import { Injectable, Logger } from '@nestjs/common';
import {
  NotificationChannel,
  NotificationStatus,
  NotificationType,
} from '@edutrack/shared';
import { PrismaService } from '../prisma/prisma.service';
import { EmailChannel } from './channels/email.channel';
import { SmsChannel } from './channels/sms.channel';
import { TelegramChannel } from './channels/telegram.channel';
import { renderTemplate } from './templates';

interface NotifyParentArgs {
  parentId: string;
  type: NotificationType;
  vars?: Parameters<typeof renderTemplate>[1];
  message?: string; // если задано — переопределяет шаблон
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('NotificationsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramChannel,
    private readonly sms: SmsChannel,
    private readonly email: EmailChannel,
  ) {}

  /**
   * Отправляет родителю уведомление, выбирая лучший доступный канал:
   * Telegram → SMS → Email. Каждый факт доставки логируется в БД.
   */
  async notifyParent({ parentId, type, vars, message }: NotifyParentArgs): Promise<void> {
    const parent = await this.prisma.parent.findUnique({
      where: { id: parentId },
      include: { user: true },
    });
    if (!parent) {
      this.logger.warn(`Родитель ${parentId} не найден — уведомление пропущено`);
      return;
    }

    const text = message ?? renderTemplate(type, vars ?? {});
    const { channel, target } = this.pickChannel(parent);

    const record = await this.prisma.notification.create({
      data: {
        parentId,
        type,
        channel,
        message: text,
        status: NotificationStatus.PENDING,
      },
    });

    try {
      if (channel === NotificationChannel.TELEGRAM) {
        await this.telegram.send(target, text);
      } else if (channel === NotificationChannel.SMS) {
        await this.sms.send(target, text);
      } else {
        await this.email.send(target, text);
      }
      await this.prisma.notification.update({
        where: { id: record.id },
        data: { status: NotificationStatus.SENT, sentAt: new Date() },
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.logger.error(`Ошибка отправки уведомления ${record.id}: ${error}`);
      await this.prisma.notification.update({
        where: { id: record.id },
        data: { status: NotificationStatus.FAILED, error },
      });
    }
  }

  private pickChannel(parent: {
    telegramId: string | null;
    phone: string;
    user: { email: string } | null;
  }): { channel: NotificationChannel; target: string } {
    if (parent.telegramId) {
      return { channel: NotificationChannel.TELEGRAM, target: parent.telegramId };
    }
    if (parent.phone) {
      return { channel: NotificationChannel.SMS, target: parent.phone };
    }
    return { channel: NotificationChannel.EMAIL, target: parent.user?.email ?? '' };
  }

  list(parentId?: string) {
    return this.prisma.notification.findMany({
      where: parentId ? { parentId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
