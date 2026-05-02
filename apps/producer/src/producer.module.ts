import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventsService } from './application/events.service';
import { RabbitMqPublisher } from './infrastructure/rabbitmq.publisher';
import { EventsController } from './presentation/events.controller';
import { HealthController } from './presentation/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
  ],
  controllers: [EventsController, HealthController],
  providers: [EventsService, RabbitMqPublisher],
})
export class ProducerModule {}
