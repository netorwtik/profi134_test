# Profi134 Test: Nest.js + RabbitMQ + Telegram

Микросервисный пример на Nest.js.

- `producer` принимает HTTP-запросы, формирует idempotent event с UUID и публикует JSON-сообщение в RabbitMQ через confirm channel с ретраями.
- `consumer` читает RabbitMQ queue, вручную подтверждает сообщения, повторно публикует событие при ошибке обработки и отправляет уведомление в Telegram.
- `libs/common` содержит общие DTO, типы событий и RabbitMQ config helpers.

## Требования

- Node.js 24+
- npm
- Docker и Docker Compose
- Telegram bot token и chat id, если нужна реальная отправка в Telegram

## Настройка

```powershell
npm install
Copy-Item .env.example .env
```

`.env` нужен для локального запуска и Telegram-настроек. Docker Compose уже содержит рабочие RabbitMQ defaults.

Для локального запуска сервисов без Docker используйте:

```env
RABBITMQ_URL=amqp://guest:guest@localhost:5672
```

Для запуска сервисов внутри Docker используется:

```env
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
```

Telegram-переменные:

```env
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

Если они пустые, consumer обработает событие и залогирует пропуск отправки.

## Запуск через Docker

```powershell
docker compose up --build
```

Producer API:

- `POST http://localhost:3000/events`
- `GET http://localhost:3000/health`
- Swagger: `http://localhost:3000/api/docs`

RabbitMQ UI:

- `http://localhost:15672`
- login/password: `guest` / `guest`

Пример события:

```powershell
Invoke-RestMethod -Method Post `
  -Uri http://localhost:3000/events `
  -ContentType 'application/json' `
  -Body '{"type":"user.registered","payload":{"message":"New user","userId":42}}'
```

Можно передать свой idempotency key:

```json
{
  "id": "9f85a5de-66d2-4f4c-8a1e-95049f2ddbf4",
  "type": "user.registered",
  "payload": {
    "message": "New user",
    "userId": 42
  }
}
```

## Локальный запуск

RabbitMQ:

```powershell
docker compose up rabbitmq
```

В двух отдельных терминалах:

```powershell
npm run start:producer:dev
npm run start:consumer:dev
```

## Проверки

```powershell
npm run build
npm test
npm run test:e2e
npm run lint
```

## Архитектура

```text
apps/
  producer/
    src/application      business use cases
    src/infrastructure   RabbitMQ publisher
    src/presentation     HTTP controllers + Swagger
  consumer/
    src/application      event handler
    src/infrastructure   RabbitMQ consumer + Telegram API client
libs/
  common/
    src/events           DTO and event contracts
    src/messaging        queue/exchange config
```

Consumer хранит обработанные event id в памяти для демонстрации идемпотентности. Для production-сценария этот набор стоит заменить на Redis/PostgreSQL с TTL или уникальным индексом.
