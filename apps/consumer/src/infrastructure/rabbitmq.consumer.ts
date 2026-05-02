import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Channel, ChannelModel, ConsumeMessage, connect } from 'amqplib';
import { DomainEvent, getRabbitMqOptions, sleep } from '@app/common';
import { NotificationHandler } from '../application/notification.handler';

@Injectable()
export class RabbitMqConsumer
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(RabbitMqConsumer.name);
  private connection?: ChannelModel;
  private channel?: Channel;
  private readonly processedIds = new Set<string>();

  constructor(
    private readonly configService: ConfigService,
    private readonly notificationHandler: NotificationHandler,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.start();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.closeConnection();
  }

  private async start(): Promise<void> {
    const options = getRabbitMqOptions(this.configService);
    const connection = await connect(options.url);
    this.connection = connection;
    connection.on('error', (error) => {
      this.logger.error(
        `RabbitMQ connection error: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
    connection.on('close', () => {
      this.logger.warn('RabbitMQ connection closed');
    });

    const channel = await connection.createChannel();
    this.channel = channel;
    await channel.assertExchange(options.exchange, 'topic', { durable: true });
    await channel.assertQueue(options.queue, { durable: true });
    await channel.bindQueue(
      options.queue,
      options.exchange,
      options.routingKey,
    );
    await channel.prefetch(options.prefetch);
    await channel.consume(
      options.queue,
      (message) => void this.consume(message),
      {
        noAck: false,
      },
    );

    this.logger.log(`Listening RabbitMQ queue ${options.queue}`);
  }

  private async consume(message: ConsumeMessage | null): Promise<void> {
    if (!message || !this.channel) {
      return;
    }

    const event = this.parseMessage(message);
    const messageId =
      typeof message.properties.messageId === 'string'
        ? message.properties.messageId
        : undefined;
    const eventId = event?.id ?? messageId ?? 'unknown';
    const attempt = this.getAttempt(message);
    const options = getRabbitMqOptions(this.configService);

    if (!event) {
      this.logger.error(
        `Failed to parse message ${eventId}; rejecting without requeue`,
      );
      this.channel.reject(message, false);
      return;
    }

    if (this.processedIds.has(event.id)) {
      this.logger.warn(`Duplicate event ${event.id} ignored`);
      this.channel.ack(message);
      return;
    }

    try {
      await this.notificationHandler.handle(event);
      this.processedIds.add(event.id);
      this.channel.ack(message);
      this.logger.log(`Processed event ${event.id} successfully`);
    } catch (error) {
      this.logger.error(
        `Failed to process event ${event.id} attempt ${attempt}/${options.maxProcessingAttempts}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );

      if (attempt >= options.maxProcessingAttempts) {
        this.channel.reject(message, false);
        return;
      }

      this.channel.ack(message);
      await sleep(options.retryDelayMs * attempt);
      this.republish(event, attempt + 1);
    }
  }

  private parseMessage(message: ConsumeMessage): DomainEvent | null {
    try {
      const parsed: unknown = JSON.parse(message.content.toString('utf8'));
      if (!this.isDomainEvent(parsed)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  private getAttempt(message: ConsumeMessage): number {
    // amqplib exposes headers as any in its public typings.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const rawAttempt = message.properties.headers?.attempt;
    return typeof rawAttempt === 'number' && rawAttempt > 0 ? rawAttempt : 1;
  }

  private isDomainEvent(value: unknown): value is DomainEvent {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const candidate = value as Partial<DomainEvent>;
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.type === 'string' &&
      typeof candidate.occurredAt === 'string' &&
      !!candidate.payload &&
      typeof candidate.payload === 'object'
    );
  }

  private republish(event: DomainEvent, attempt: number): void {
    const options = getRabbitMqOptions(this.configService);
    if (!this.channel) {
      throw new Error('RabbitMQ channel is not initialized');
    }

    this.channel.publish(
      options.exchange,
      options.routingKey,
      Buffer.from(JSON.stringify(event)),
      {
        contentType: 'application/json',
        deliveryMode: 2,
        messageId: event.id,
        timestamp: Date.now(),
        headers: {
          eventId: event.id,
          eventType: event.type,
          attempt,
        },
      },
    );
    this.logger.warn(`Requeued event ${event.id} for attempt ${attempt}`);
  }

  private async closeConnection(): Promise<void> {
    const channel = this.channel;
    const connection = this.connection;
    this.channel = undefined;
    this.connection = undefined;

    await channel?.close().catch(() => undefined);
    await connection?.close().catch(() => undefined);
  }
}
