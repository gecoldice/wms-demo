import { Injectable, Logger } from '@nestjs/common';

export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
}

export interface SendEmailResult {
  sent: boolean;
  reason?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  isConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS,
    );
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    if (!this.isConfigured()) {
      this.logger.warn('SMTP not configured, email not sent');
      return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }

    this.logger.log(`[SMTP mock] To: ${input.to} | Subject: ${input.subject}`);
    this.logger.debug(input.body);
    // When SMTP_* env vars are set, integrate nodemailer here for production use.
    return { sent: true };
  }
}
