import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChannelModel, ConfirmChannel, connect } from 'amqplib';
import {
  DomainEvent,
  EVENTS_EXCHANGE,
  EVENTS_QUEUE,
  EVENTS_ROUTING_KEY,
  getRabbitMqOptions,
  sleep,
} from '@app/common';

@Injectable()
export class RabbitMqPublisher implements OnApplicationShutdown {
  private readonly logger = new Logger(RabbitMqPublisher.name);
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;

  constructor(private readonly configService: ConfigService) {}

  async publish(event: DomainEvent): Promise<void> {
    const options = getRabbitMqOptions(this.configService);
    const payload = Buffer.from(JSON.stringify(event));
    let lastError: unknown;

    for (let attempt = 1; attempt <= options.publishRetries; attempt += 1) {
      try {
        const channel = await this.getChannel();
        const accepted = channel.publish(
          options.exchange || EVENTS_EXCHANGE,
          options.routingKey || EVENTS_ROUTING_KEY,
          payload,
          {
            contentType: 'application/json',
            deliveryMode: 2,
            messageId: event.id,
            timestamp: Date.now(),
            headers: {
              eventId: event.id,
              eventType: event.type,
              attempt: 1,
            },
          },
        );

        if (!accepted) {
          await new Promise<void>((resolve) => channel.once('drain', resolve));
        }

        await channel.waitForConfirms();
        this.logger.log(`Published event ${event.id} (${event.type})`);
        return;
      } catch (error) {
        lastError = error;
        this.logger.warn(
          `Publish attempt ${attempt}/${options.publishRetries} failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        await this.closeConnection();
        if (attempt < options.publishRetries) {
          await sleep(options.retryDelayMs * attempt);
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Failed to publish RabbitMQ message');
  }

  async onApplicationShutdown(): Promise<void> {
    await this.closeConnection();
  }

  private async getChannel(): Promise<ConfirmChannel> {
    if (this.channel) {
      return this.channel;
    }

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
      this.channel = undefined;
      this.connection = undefined;
    });

    const channel = await connection.createConfirmChannel();
    this.channel = channel;
    await channel.assertExchange(options.exchange, 'topic', {
      durable: true,
    });
    await channel.assertQueue(options.queue || EVENTS_QUEUE, {
      durable: true,
    });
    await channel.bindQueue(
      options.queue || EVENTS_QUEUE,
      options.exchange || EVENTS_EXCHANGE,
      options.routingKey || EVENTS_ROUTING_KEY,
    );
    return channel;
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
