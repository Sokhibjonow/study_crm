import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class TelegramChannel {
  private readonly logger = new Logger('TelegramChannel');
  private readonly token = process.env.TELEGRAM_BOT_TOKEN;

  get enabled(): boolean {
    return Boolean(this.token);
  }

  async send(telegramId: string, message: string): Promise<void> {
    if (!this.enabled) {
      this.logger.warn(`[MOCK] Telegram → ${telegramId}: ${message}`);
      return;
    }
    const res = await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramId, text: message }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Telegram API error ${res.status}: ${body}`);
    }
  }
}
