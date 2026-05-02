import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { RabbitMqPublisher } from '../apps/producer/src/infrastructure/rabbitmq.publisher';
import { ProducerModule } from '../apps/producer/src/producer.module';

describe('Producer API (e2e)', () => {
  let app: INestApplication<App>;
  const publisher = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [ProducerModule],
    })
      .overrideProvider(RabbitMqPublisher)
      .useValue(publisher)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect(({ body }) => {
        const responseBody = body as Record<string, unknown>;
        expect(responseBody.status).toBe('ok');
        expect(responseBody.service).toBe('producer');
      });
  });

  it('/events (POST)', () => {
    return request(app.getHttpServer())
      .post('/events')
      .send({
        type: 'test.created',
        payload: {
          message: 'hello',
        },
      })
      .expect(201)
      .expect(({ body }) => {
        const responseBody = body as Record<string, unknown>;
        expect(responseBody.id).toEqual(expect.any(String));
        expect(responseBody.type).toBe('test.created');
        expect(publisher.publish).toHaveBeenCalled();
      });
  });
});
