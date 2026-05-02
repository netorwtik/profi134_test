import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DomainEvent } from '@app/common';

@Injectable()
export class TelegramNotificationService {
  private readonly logger = new Logger(TelegramNotificationService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendEventNotification(event: DomainEvent): Promise<void> {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID');

    if (!token || !chatId) {
      this.logger.warn(
        `Telegram credentials are not configured. Event ${event.id} was processed without sending.`,
      );
      return;
    }

    const text = [
      `Event: ${event.type}`,
      `ID: ${event.id}`,
      `Time: ${event.occurredAt}`,
      `Payload: ${JSON.stringify(event.payload)}`,
    ].join('\n');

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Telegram API error ${response.status}: ${body}`);
    }

    this.logger.log(`Telegram notification sent for event ${event.id}`);
  }
}
