import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { CreateEventDto, DomainEvent } from '@app/common';
import { EventsService } from '../application/events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({
    description: 'Event was serialized as JSON and confirmed by RabbitMQ.',
  })
  async create(@Body() dto: CreateEventDto): Promise<DomainEvent> {
    return this.eventsService.publish(dto);
  }
}
