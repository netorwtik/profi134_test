import { RabbitMqPublisher } from '../infrastructure/rabbitmq.publisher';
import { EventsService } from './events.service';

describe('EventsService', () => {
  it('generates event id when it is not provided', async () => {
    const publishMock = jest.fn().mockResolvedValue(undefined);
    const publisher = {
      publish: publishMock,
    } as unknown as RabbitMqPublisher;
    const service = new EventsService(publisher);

    const event = await service.publish({
      type: 'test.created',
      payload: { message: 'hello' },
    });

    expect(event.id).toEqual(expect.any(String));
    expect(event.type).toBe('test.created');
    expect(publishMock).toHaveBeenCalledWith(event);
  });
});
