import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NotificationHandler } from './application/notification.handler';
import { RabbitMqConsumer } from './infrastructure/rabbitmq.consumer';
import { TelegramNotificationService } from './infrastructure/telegram-notification.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
  ],
  providers: [
    RabbitMqConsumer,
    NotificationHandler,
    TelegramNotificationService,
  ],
})
export class ConsumerModule {}
