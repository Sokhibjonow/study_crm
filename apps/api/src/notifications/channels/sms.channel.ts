import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SmsChannel {
  private readonly logger = new Logger('SmsChannel');
  private readonly provider = process.env.SMS_PROVIDER ?? 'mock';
  private readonly apiUrl = process.env.SMS_API_URL;
  private readonly apiKey = process.env.SMS_API_KEY;
  private readonly sender = process.env.SMS_SENDER ?? 'EduTrack';

  get enabled(): boolean {
    return this.provider !== 'mock' && Boolean(this.apiUrl && this.apiKey);
  }

  async send(phone: string, message: string): Promise<void> {
    if (!this.enabled) {
      this.logger.warn(`[MOCK] SMS → ${phone}: ${message}`);
      return;
    }
    // Универсальный HTTP-провайдер. Адаптируйте payload под вашего вендора
    // (Eskiz, Play Mobile, Twilio и т.п.).
    const res = await fetch(this.apiUrl as string, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ from: this.sender, to: phone, text: message }),
    });
    if (!res.ok) {
      throw new Error(`SMS API error ${res.status}: ${await res.text()}`);
    }
  }
}
