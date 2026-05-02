import { TelegramNotificationService } from '../infrastructure/telegram-notification.service';
import { NotificationHandler } from './notification.handler';

describe('NotificationHandler', () => {
  it('delegates event notification to Telegram service', async () => {
    const sendEventNotificationMock = jest.fn().mockResolvedValue(undefined);
    const telegramService = {
      sendEventNotification: sendEventNotificationMock,
    } as unknown as TelegramNotificationService;
    const handler = new NotificationHandler(telegramService);
    const event = {
      id: '227fe5c6-7169-4638-b32d-a3e2c558d387',
      type: 'test.created',
      payload: { message: 'hello' },
      occurredAt: new Date().toISOString(),
    };

    await handler.handle(event);

    expect(sendEventNotificationMock).toHaveBeenCalledWith(event);
  });
});
