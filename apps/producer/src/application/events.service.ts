import { Injectable } from '@nestjs/common';
import { CreateEventDto, DomainEvent } from '@app/common';
import { randomUUID } from 'node:crypto';
import { RabbitMqPublisher } from '../infrastructure/rabbitmq.publisher';

@Injectable()
export class EventsService {
  constructor(private readonly publisher: RabbitMqPublisher) {}

  async publish(dto: CreateEventDto): Promise<DomainEvent> {
    const event: DomainEvent = {
      id: dto.id ?? randomUUID(),
      type: dto.type,
      payload: dto.payload,
      occurredAt: new Date().toISOString(),
    };

    await this.publisher.publish(event);
    return event;
  }
}
