import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

@Injectable()
export class EmailChannel implements OnModuleInit {
  private readonly logger = new Logger(EmailChannel.name);
  private transporter: Transporter | null = null;
  private fromAddress: string | null = null;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const host = this.config.get<string>('SMTP_HOST');
    if (!host) {
      this.logger.warn('SMTP_HOST 未設定，Email 通知停用');
      return;
    }

    const port = Number(this.config.get<string>('SMTP_PORT') ?? '587');
    const user = this.config.get<string>('SMTP_USER') ?? '';
    const pass = this.config.get<string>('SMTP_PASSWORD') ?? '';
    this.fromAddress = this.config.get<string>('SMTP_FROM') ?? user;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    this.logger.log(`Email 通知已啟用（SMTP: ${host}:${port}）`);
  }

  async send(email: string, subject: string, body: string): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn('SMTP 未設定，跳過 Email 通知');
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: this.fromAddress ?? undefined,
        to: email,
        subject,
        text: body,
      });
      this.logger.log(`Email 已發送至 ${email}：${subject}`);
      return true;
    } catch (error) {
      this.logger.error(`Email 發送失敗 (to: ${email})`, error);
      return false;
    }
  }
}
