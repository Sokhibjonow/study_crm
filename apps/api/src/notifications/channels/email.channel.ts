import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailChannel {
  private readonly logger = new Logger('EmailChannel');
  private readonly provider = process.env.EMAIL_PROVIDER ?? 'mock';
  private readonly from = process.env.EMAIL_FROM ?? 'noreply@edutrack.local';
  private transporter: nodemailer.Transporter | null = null;

  get enabled(): boolean {
    return this.provider !== 'mock' && Boolean(process.env.SMTP_HOST);
  }

  private getTransporter(): nodemailer.Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: Number(process.env.SMTP_PORT ?? 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        },
      });
    }
    return this.transporter;
  }

  async send(email: string, message: string, subject = 'EduTrack'): Promise<void> {
    if (!this.enabled) {
      this.logger.warn(`[MOCK] Email → ${email}: ${message}`);
      return;
    }
    await this.getTransporter().sendMail({
      from: this.from,
      to: email,
      subject,
      text: message,
    });
  }
}
