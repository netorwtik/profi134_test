import { Injectable, Logger } from '@nestjs/common';
import { DomainEvent } from '@app/common';
import { TelegramNotificationService } from '../infrastructure/telegram-notification.service';

@Injectable()
export class NotificationHandler {
  private readonly logger = new Logger(NotificationHandler.name);

  constructor(private readonly telegramService: TelegramNotificationService) {}

  async handle(event: DomainEvent): Promise<void> {
    this.logger.log(`Handling event ${event.id} (${event.type})`);
    await this.telegramService.sendEventNotification(event);
  }
}
