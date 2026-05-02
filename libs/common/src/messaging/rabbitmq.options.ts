import { ConfigService } from '@nestjs/config';

export interface RabbitMqOptions {
  url: string;
  exchange: string;
  queue: string;
  routingKey: string;
  prefetch: number;
  publishRetries: number;
  retryDelayMs: number;
  maxProcessingAttempts: number;
}

export const getRabbitMqOptions = (
  configService: ConfigService,
): RabbitMqOptions => ({
  url: configService.get<string>(
    'RABBITMQ_URL',
    'amqp://guest:guest@localhost:5672',
  ),
  exchange: configService.get<string>('RABBITMQ_EXCHANGE', 'events.exchange'),
  queue: configService.get<string>('RABBITMQ_QUEUE', 'events.notifications'),
  routingKey: configService.get<string>(
    'RABBITMQ_ROUTING_KEY',
    'events.notification.created',
  ),
  prefetch: getNumber(configService, 'RABBITMQ_PREFETCH', 5),
  publishRetries: getNumber(configService, 'RABBITMQ_PUBLISH_RETRIES', 5),
  retryDelayMs: getNumber(configService, 'RABBITMQ_RETRY_DELAY_MS', 1000),
  maxProcessingAttempts: getNumber(
    configService,
    'RABBITMQ_MAX_PROCESSING_ATTEMPTS',
    3,
  ),
});

const getNumber = (
  configService: ConfigService,
  key: string,
  defaultValue: number,
): number => {
  const rawValue = configService.get<string | number>(key, defaultValue);
  const value =
    typeof rawValue === 'number' ? rawValue : Number.parseInt(rawValue, 10);

  return Number.isFinite(value) ? value : defaultValue;
};
