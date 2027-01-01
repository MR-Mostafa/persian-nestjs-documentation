### ساخت Microserviceها در Node.js با RabbitMQ

Microserviceهایی در Node.js و TypeScript با NestJS و RabbitMQ بسازید: Eventها، Request-Response، Retryها، Dead Letterها و بدون از دست رفتن هیچ پیامی.

این برنامه یک فروشگاه آنلاین کوچک است که به دو Service تقسیم شده است. Service **orders** یک HTTP API است که سفارش‌ها را دریافت می‌کند و آن‌ها را در PostgreSQL نگه می‌دارد. Service **fulfillment** یک Worker با پایگاه‌دادهٔ اختصاصی خودش است که برای هر سفارش یک مرسوله آماده می‌کند. این دو Service از طریق [RabbitMQ](https://www.rabbitmq.com/) و با استفاده از RabbitMQ Transport در `@nestjs/microservices` با هم ارتباط برقرار می‌کنند. ارسال یک پیام تنها یک فراخوانی است. چالش اصلی مدیریت اتفاق‌هایی است که در این فرایند رخ می‌دهند: از کار افتادن یک Service در میانهٔ پردازش پیام، پیامی که هر بار با خطا مواجه می‌شود، پیامی که دو بار می‌رسد، از دسترس خارج بودن Broker هنگام Commit شدن یک سفارش، و پاسخ ندادن یک Service.

در پایان، این دو Service کارهای زیر را انجام می‌دهند:

- در یک [Nest CLI Monorepo](/cli/monorepo#monorepo-mode) کنار هم قرار می‌گیرند و قراردادهای پیام خود را به‌صورت Zod Schema از یک [کتابخانه](/cli/libraries) به اشتراک می‌گذارند تا هم فرستنده و هم گیرنده پیام‌ها را اعتبارسنجی کنند.
- هر سفارش را با یک **Event** به نام `order.placed` اعلام می‌کنند که از طریق [Transactional Outbox](/reliability/outbox) منتشر می‌شود: سفارش تنها پس از Commit شدن اعلام می‌شود و هر سفارشی که Commit شود، حتماً اعلام خواهد شد، حتی زمانی که RabbitMQ از دسترس خارج است.
- هر Event را تنها پس از پردازش آن Acknowledge می‌کنند تا در صورت از کار افتادن یا پرتاب خطا توسط Worker هیچ داده‌ای از دست نرود.
- پردازش یک Event ناموفق را فقط به تعداد دفعات مشخصی تکرار می‌کنند، سپس آن را به Dead-Letter Queue منتقل می‌کنند و پیامی را که قرارداد خود را نقض کند بلافاصله به آنجا می‌برند.
- هر Event را تنها یک بار پردازش می‌کنند، هرچند RabbitMQ تحویل At-Least-Once دارد.
- وضعیت مرسولهٔ یک سفارش را با یک **Request** دارای Timeout از Service مربوط به fulfillment می‌پرسند و در صورت نیامدن پاسخ، به HTTP Client کد 503 می‌دهند.
- Eventها را میان چند Instance از Worker تقسیم می‌کنند و هنگام توقف یک Instance، پردازش Eventهای در حال اجرا را به پایان می‌رسانند.
- همهٔ این موارد را در Testها روی یک RabbitMQ و PostgreSQL واقعی اثبات می‌کنند.

Service مربوط به orders ورود کاربر ندارد تا تمرکز این آموزش روی ارتباط میان Serviceها بماند. برای افزودن آن، آموزش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) را دنبال کنید که هر دو Service از قراردادهای آن (اعتبارسنجی با Zod، بررسی پیکربندی هنگام راه‌اندازی، Headerهای امنیتی، CORS، OpenAPI، Logهای JSON و Health Checkها) پیروی می‌کنند.

در ادامه، Endpointهای Service مربوط به orders و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /orders`, `GET /orders/:id`, `GET /health/live`, `GET /health/ready`, `GET /docs` | [ساخت Orders API](/tutorials/microservices-rabbitmq#ساخت-orders-api) |
| `GET /orders/:id/shipment` | [پرسش از یک Service دیگر با Request-Response](/tutorials/microservices-rabbitmq#پرسش-از-یک-service-دیگر-با-request-response) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-microservices-rabbitmq](https://github.com/nestjs/example-microservices-rabbitmq) قرار دارد.

و این‌ها پیام‌های میان Serviceها هستند:

| پیام | سبک | Queue | بخش |
| --- | --- | --- | --- |
| `order.placed` | Event، از orders به fulfillment | `fulfillment.events` | [انتشار Eventها با Transactional Outbox](/tutorials/microservices-rabbitmq#انتشار-eventها-با-transactional-outbox) |
| `shipment.find` | Request-Response، از orders به fulfillment | `fulfillment.requests` | [پرسش از یک Service دیگر با Request-Response](/tutorials/microservices-rabbitmq#پرسش-از-یک-service-دیگر-با-request-response) |

به Node.js نسخهٔ 22 یا بالاتر و Docker برای اجرای RabbitMQ و PostgreSQL نیاز دارید.

#### ایجاد Workspace

یک پروژه با [Nest CLI](/cli/overview) بسازید، سپس دومین برنامه و یک کتابخانه به آن اضافه کنید. افزودن یک پروژه، Workspace را به [حالت Monorepo](/cli/monorepo#monorepo-mode) تبدیل می‌کند: هر برنامه به `apps/` منتقل می‌شود و کتابخانه به `libs/` می‌رود و از هر دو برنامه با نام `@app/contracts` قابل Import است:

```bash
$ npm i -g @nestjs/cli
$ nest new orders --directory shop
$ cd shop
$ nest generate app fulfillment
$ nest generate library contracts --prefix @app
```

دستور `nest new`، [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را در `package.json` Workspace نصب و به برنامهٔ orders تولیدشده متصل می‌کند. دستور `nest generate app` این وابستگی را حفظ می‌کند اما SDK را به برنامهٔ جدید متصل نمی‌کند. فایل‌های اختصاصی Serviceها در ادامه آن را به هر دو متصل می‌کنند، هر کدام با `serviceId` اختصاصی خودش تا هر Service با نام خودش گزارش دهد.

هر دو Service از ریشهٔ Workspace و با وابستگی‌های همان یک `package.json` Build و اجرا می‌شوند. [Node Adapter](/http/performance#node-adapter) و پکیج‌های آموزش JWT، سپس `@nestjs/microservices` همراه با دو پکیج مورد نیاز RabbitMQ Transport آن، و `@nestjs/outbox` را نصب کنید. به Express Adapter و supertest، که CLI نصب کرده است، نیازی نیست:

```bash
$ npm uninstall @nestjs/platform-express @types/express supertest @types/supertest
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/swagger @nestjs/terminus
$ npm i --save @nestjs/microservices amqplib amqp-connection-manager @nestjs/outbox
$ npm i --save-dev drizzle-kit@rc @types/pg
```

CLI در هر پروژه یک Controller، یک Service و چند Test نمونه ساخته است. آن‌ها را حذف کنید؛ همهٔ فایل‌های مورد نیاز این آموزش در ادامه آمده‌اند:

```bash
$ rm -r apps/orders/src apps/orders/test apps/fulfillment/src apps/fulfillment/test libs/contracts/src
```

RabbitMQ را همراه با رابط کاربری مدیریت آن و همچنین PostgreSQL اجرا کنید. هر Service مالک داده‌های خودش است، بنابراین هر کدام یک پایگاه‌دادهٔ اختصاصی می‌گیرد و هیچ‌یک جدول‌های دیگری را نمی‌خواند:

```bash
$ docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:4-management
$ docker run -d --name shop-db -e POSTGRES_PASSWORD=shop -p 5432:5432 postgres:17
$ docker exec shop-db psql -U postgres -c "CREATE DATABASE orders" -c "CREATE DATABASE fulfillment"
```

رابط کاربری مدیریت در `http://localhost:15672` با نام کاربری `guest` و رمز عبور `guest` در دسترس است. این رابط Queueها، پیام‌های داخل آن‌ها و Consumerهای هر کدام را نشان می‌دهد که سریع‌ترین راه برای دیدن عملکرد بخش‌های بعدی است.

هر Service پیکربندی خود را از یک فایل `.env` اختصاصی می‌خواند. فایل مربوط به orders در `apps/orders/.env` قرار دارد:

```bash
DATABASE_URL=postgres://postgres:shop@localhost:5432/orders
RABBITMQ_URL=amqp://guest:guest@localhost:5672
```

فایل `apps/fulfillment/.env` نیز پیکربندی fulfillment، از جمله تنظیمات پایگاه‌دادهٔ اختصاصی آن را در بر دارد:

```bash
DATABASE_URL=postgres://postgres:shop@localhost:5432/fulfillment
RABBITMQ_URL=amqp://guest:guest@localhost:5672
```

#### اشتراک‌گذاری قراردادهای پیام

یک پیام، نوعی API میان دو Service است که جداگانه Deploy می‌شوند؛ بنابراین طراحی ساختار آن به‌اندازهٔ طراحی یک HTTP Endpoint به دقت نیاز دارد. قراردادها به‌صورت Zod Schema در کتابخانه قرار دارند: Service مربوط به orders هر Event را پیش از ارسال بر اساس آن‌ها بررسی می‌کند و Service مربوط به fulfillment هر پیام دریافتی را بررسی می‌کند.

Event `order.placed` و Envelope که Outbox این Event را در آن قرار می‌دهد:

```typescript
@@filename(libs/contracts/src/orders.events)
import { z } from 'zod';

export const ORDER_PLACED = 'order.placed';

const item = z.object({
  sku: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(1).max(100),
});

export const orderPlacedSchema = z.object({
  orderId: z.uuid(),
  customerEmail: z.email(),
  shippingAddress: z.string().trim().min(1).max(500),
  items: z.array(item).min(1).max(50),
  placedAt: z.iso.datetime(),
});
export type OrderPlaced = z.infer<typeof orderPlacedSchema>;

/**
 * What the outbox relay publishes: the message's id, which stays the same
 * when the message is published again, and the event itself as the payload.
 */
export const outboxEnvelope = <T extends z.ZodType>(payload: T) =>
  z.object({
    id: z.string().min(1),
    topic: z.string(),
    key: z.string().nullable(),
    headers: z.record(z.string(), z.string()),
    createdAt: z.number(),
    payload,
  });

export const orderPlacedEnvelopeSchema = outboxEnvelope(orderPlacedSchema);
export type OrderPlacedEnvelope = z.infer<typeof orderPlacedEnvelopeSchema>;
```

Request مربوط به یک مرسوله و پاسخ آن:

```typescript
@@filename(libs/contracts/src/fulfillment.requests)
import { z } from 'zod';

export const FIND_SHIPMENT = 'shipment.find';

export const findShipmentSchema = z.object({ orderId: z.uuid() });
export type FindShipment = z.infer<typeof findShipmentSchema>;

export const shipmentSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(['preparing', 'shipped']),
  items: z.array(z.object({ sku: z.string(), quantity: z.number() })),
  createdAt: z.iso.datetime(),
});
export type Shipment = z.infer<typeof shipmentSchema>;
```

Queueها نیز بخشی از قرارداد هستند. RabbitMQ Transport، Queue خود را در هر دو سمت اعلان می‌کند: Consumer هنگام شروع گوش دادن، و هر Producer هنگام اتصال، تا پیامی که پیش از اجرای Consumer ارسال شده همچنان یک Queue برای قرار گرفتن داشته باشد. RabbitMQ اعلانی را که گزینه‌هایش با Queue موجود متفاوت باشد رد می‌کند (`PRECONDITION_FAILED` و Channel بسته می‌شود)، بنابراین هر دو سمت آن‌ها را از اینجا می‌گیرند:

```typescript
@@filename(libs/contracts/src/queues)
import type { RmqOptions } from '@nestjs/microservices';

type QueueOptions = NonNullable<RmqOptions['options']>['queueOptions'];

/** How long the orders service waits for an answer from the fulfillment service. */
export const REQUEST_TIMEOUT_MS = 3_000;

export const FULFILLMENT_EVENTS_QUEUE = 'fulfillment.events';
export const FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE = 'fulfillment.events.dead';

/**
 * The consumer and every producer declare the queue, with the same options:
 * RabbitMQ refuses a declaration that differs from the queue's.
 */
export const fulfillmentEventsQueueOptions: QueueOptions = {
  durable: true,
  arguments: {
    // Replicated across the cluster's nodes, and counts deliveries.
    'x-queue-type': 'quorum',
    // An event whose consumer dies before acknowledging it, 5 times over,
    // is dead-lettered: it's probably what kills the consumer.
    'x-delivery-limit': 5,
  },
  deadLetterExchange: '',
  deadLetterRoutingKey: FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE,
};

export const FULFILLMENT_REQUESTS_QUEUE = 'fulfillment.requests';

export const fulfillmentRequestsQueueOptions: QueueOptions = {
  durable: true,
  // A request nobody took within the caller's timeout is dropped: the caller gave up.
  messageTtl: REQUEST_TIMEOUT_MS,
};
```

- **دو Queue.** Eventها و Requestها به Queueهای اختصاصی خود می‌روند. یک Request در Queue مربوط به Eventها پشت تمام Eventهای پیش از خود منتظر می‌ماند و پس از موجی از سفارش‌ها Timeout می‌خورد.
- **یک Quorum Queue برای Eventها.** Quorum Queueها میان گره‌های یک Cluster از RabbitMQ تکثیر می‌شوند و تعداد تحویل‌ها را می‌شمارند: پس از `x-delivery-limit` بار تحویل مجدد، Broker به‌جای تحویل دوبارهٔ پیام، آن را Dead-Letter می‌کند. RabbitMQ 4 تحویل را زمانی می‌شمارد که اتصال Consumer پیش از Acknowledge کردن پیام قطع شود، نه زمانی که خود Consumer پیام را دوباره در صف می‌گذارد؛ بنابراین این محدودیت هر Event را که هر بار Consumer خود را از کار می‌اندازد شناسایی می‌کند. تلاش‌های مجدد برای Eventهایی که صرفاً با خطا مواجه می‌شوند توسط Worker در بخش [تلاش مجدد، سپس Dead-Letter](/tutorials/microservices-rabbitmq#تلاش-مجدد،-سپس-dead-letter) شمرده می‌شوند.
- **یک Dead-Letter Queue.** مقدار `deadLetterExchange: ''` همان Exchange پیش‌فرض است که بر اساس نام Queue مسیریابی می‌کند؛ بنابراین Dead Letterهای Broker به `fulfillment.events.dead` می‌روند، همان جایی که Worker نیز Dead Letterهای خود را منتقل می‌کند.
- **یک Time to Live برای Requestها.** اگر یک Request بیش از Timeout فراخوانی‌کننده در Queue منتظر بماند، پاسخش به کسی نمی‌رسد؛ بنابراین Broker آن را کنار می‌گذارد.

فایل ورودی کتابخانه هر سه را Export می‌کند:

```typescript
@@filename(libs/contracts/src/index)
export * from './fulfillment.requests.js';
export * from './orders.events.js';
export * from './queues.js';
```

#### ساخت Orders API

Service مربوط به orders یک HTTP API شبیه آموزش JWT روی Node Adapter است که پیکربندی آن هنگام راه‌اندازی اعتبارسنجی می‌شود. URL مربوط به Broker در کنار URL پایگاه‌داده قرار می‌گیرد:

```typescript
@@filename(apps/orders/src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/ }),
  // The browser origins allowed to call the API, comma-separated. None by default.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.url())),
});

export type Env = z.infer<typeof envSchema>;
```

هر سفارش اقلام خود را به‌صورت JSON نگه می‌دارد، همان‌گونه که Event آن‌ها را حمل می‌کند:

```typescript
@@filename(apps/orders/src/database/schema)
import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export interface OrderItem {
  sku: string;
  quantity: number;
}

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerEmail: text('customer_email').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  items: jsonb('items').$type<OrderItem[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export type Order = typeof orders.$inferSelect;
```

هر Service فایل `drizzle.config.ts` و پوشهٔ Migrationهای اختصاصی خودش را دارد. drizzle-kit از ریشهٔ Workspace اجرا می‌شود، بنابراین فایل پیکربندی، `.env` مربوط به Service را خودش بارگذاری می‌کند:

```typescript
@@filename(apps/orders/drizzle.config)
import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Locally, the service's .env file; in CI and production, the environment.
if (existsSync('apps/orders/.env')) {
  process.loadEnvFile('apps/orders/.env');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/orders/src/database/schema.ts',
  out: './apps/orders/drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

نخستین Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --config apps/orders/drizzle.config.ts --name=orders
$ npx drizzle-kit migrate --config apps/orders/drizzle.config.ts
```

بدنهٔ Request همان Schema مربوط به Event بدون Fieldهایی است که Service تنظیم می‌کند، بنابراین API نمی‌تواند سفارشی را بپذیرد که Event آن را رد می‌کند:

```typescript
@@filename(apps/orders/src/orders/orders.schemas)
import { orderPlacedSchema } from '@app/contracts';
import type { z } from 'zod';

// The request body is the event without the fields the service sets.
export const placeOrderSchema = orderPlacedSchema.pick({ customerEmail: true, shippingAddress: true, items: true });
export type PlaceOrderDto = z.infer<typeof placeOrderSchema>;
```

Controller سفارش‌ها را ثبت می‌کند و می‌خواند:

```typescript
@@filename(apps/orders/src/orders/orders.controller)
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { placeOrderSchema, type PlaceOrderDto } from './orders.schemas.js';
import { OrdersService } from './orders.service.js';

const orderId = { schema: z.uuid() };

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  place(@Body({ schema: placeOrderSchema }) dto: PlaceOrderDto) {
    return this.ordersService.place(dto);
  }

  @Get(':id')
  findOne(@Param('id', orderId) id: string) {
    return this.ordersService.findOne(id);
  }
}
```

Orders Module آن را همراه با Service ثبت می‌کند که در بخش بعدی نوشته می‌شود:

```typescript
@@filename(apps/orders/src/orders/orders.module)
import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
```

Health Checkها مشابه آموزش JWT و بدون Decoratorهای Authentication هستند. Readiness پایگاه‌داده را بررسی می‌کند و عمداً RabbitMQ را بررسی نمی‌کند: هنگام قطعی Broker، Service همچنان سفارش می‌پذیرد، همان‌طور که بخش بعدی نشان می‌دهد؛ بنابراین اگر Service را از Load Balancer خارج کنیم، به‌جای اینکه ارسال مرسوله به تأخیر بیفتد، ثبت سفارش شکست می‌خورد:

```typescript
@@filename(apps/orders/src/health/database.health)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @InjectDrizzle() private readonly db: NodePgDatabase,
  ) {}

  isHealthy(key: string) {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        await this.db.execute(sql`select 1`);
      })
      .withTimeout('1s');
  }
}
```

Controller، Liveness و Readiness را ارائه می‌دهد:

```typescript
@@filename(apps/orders/src/health/health.controller)
import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  // Not RabbitMQ: the transport reconnects by itself, and while the broker is
  // down, orders still commit, with their events kept in the outbox.
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
```

Health Module، Terminus را Import می‌کند:

```typescript
@@filename(apps/orders/src/health/health.module)
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [DatabaseHealthIndicator],
})
export class HealthModule {}
```

`main.ts` مانند آموزش JWT، Headerهای امنیتی، CORS از `CORS_ORIGINS`، Logهای JSON در محیط Production و سند OpenAPI را تنظیم می‌کند (بخش [تنظیم Headerهای امنیتی و CORS](/tutorials/rest-api-jwt-authentication#تنظیم-headerهای-امنیتی-و-cors) را ببینید). این فایل `ObserveInstrument` را که Root Module بخش [بعد](/tutorials/microservices-rabbitmq#publish-events-with-the-transactional-outbox) Export می‌کند، در گزینه‌های برنامه یعنی آرگومان سوم هنگام استفاده از Adapter ارسال می‌کند:

```typescript
@@filename(apps/orders/src/main)
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';

const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  // One JSON object per line in production; readable text in development.
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
});
app.useSecurityHeaders();
// On SIGTERM, the outbox relay finishes its publishes before the RabbitMQ client closes.
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });

const document = new DocumentBuilder().setTitle('Orders API').setVersion('1.0').build();
SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));

await app.listen(config.get('PORT', { infer: true }));
```

Root Module همراه با Outbox، که بخش بعدی توضیح می‌دهد، آخرین فایل Service مربوط به orders است.

#### انتشار Eventها با Transactional Outbox

وقتی یک سفارش Commit می‌شود، Service مربوط به fulfillment باید از آن مطلع شود. کد سرراست، سفارش را ذخیره می‌کند و سپس `client.emit('order.placed', ...)` را فراخوانی می‌کند. این‌ها دو عملیات نوشتن در دو سیستم جداگانه هستند و در یک Transaction مشترک قرار ندارند: اگر بین این دو مرحله فرایند متوقف شود یا RabbitMQ از دسترس خارج باشد، سفارش وجود دارد اما هرگز مرسوله‌ای آماده نمی‌شود. Emit کردن در ابتدا هم بهتر نیست: اگر درج بعدی شکست بخورد، برای سفارشی که وجود ندارد مرسوله آماده می‌شود.

[`@nestjs/outbox`](/reliability/outbox) Event را به یک ردیف تبدیل می‌کند. `outbox.add()` آن را در **همان Transaction** مربوط به سفارش درج می‌کند تا هر دو Commit شوند یا هیچ‌یک. سپس یک Relay پیام‌های Commit شده را منتشر می‌کند و آن‌قدر دوباره تلاش می‌کند تا Broker آن‌ها را بپذیرد. `ClientProxyTransport` مربوط به Relay، پیام‌ها را از طریق یک `ClientProxy` با `emit()` منتشر می‌کند، یعنی همان فراخوانی‌ای که بدون Outbox انجام می‌دادید، و `emit()` در RabbitMQ Client تنها زمانی کامل می‌شود که Broker پیام را تأیید کرده باشد (Publisher Confirms)؛ بنابراین «منتشرشده» یعنی RabbitMQ آن را دریافت کرده است.

Service سفارش را درج می‌کند و Event را از طریق همان `tx` اضافه می‌کند:

```typescript
@@filename(apps/orders/src/orders/orders.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Outbox } from '@nestjs/outbox';
import { ORDER_PLACED, orderPlacedSchema } from '@app/contracts';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { orders, type Order } from '../database/schema.js';
import type { PlaceOrderDto } from './orders.schemas.js';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

@Injectable()
export class OrdersService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly outbox: Outbox<Transaction>,
  ) {}

  async place(dto: PlaceOrderDto): Promise<Order> {
    const order = await this.db.transaction(async (tx) => {
      const [order] = await tx.insert(orders).values(dto).returning();
      // Checked against the contract the consumer validates with: a payload it
      // would reject fails this request, and rolls the order back.
      const event = orderPlacedSchema.parse({
        orderId: order.id,
        customerEmail: order.customerEmail,
        shippingAddress: order.shippingAddress,
        items: order.items,
        placedAt: order.createdAt.toISOString(),
      });
      // Through tx: the message commits with the order, or not at all.
      await this.outbox.add(tx, { topic: ORDER_PLACED, key: order.id, payload: event });
      return order;
    });
    this.outbox.notify(); // publish now, instead of at the relay's next poll
    return order;
  }

  async findOne(id: string): Promise<Order> {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, id));
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }
}
```

- **Event درون Transaction اعتبارسنجی می‌شود.** `orderPlacedSchema.parse()` برای Event نامعتبر از نظر Service مربوط به fulfillment خطا پرتاب می‌کند و سفارش همراه با آن Rollback می‌شود. یک Bug در Producer به‌جای ارسال پیامی که هرگز قابل پردازش نیست، باعث شکست یک Request با کد 500 می‌شود.
- **کلید برابر شناسهٔ سفارش است.** پیام‌های دارای کلید یکسان یکی‌یکی و به ترتیب Commit شدن Transactionهای خود منتشر می‌شوند، بنابراین یک Event بعدی دربارهٔ همان سفارش (مثلاً لغو سفارش) در مسیر Broker هرگز از این یکی جلو نمی‌زند.
- **`notify()` پس از Commit**، Relay را بیدار می‌کند تا Event به‌جای انتظار تا Poll بعدی، بلافاصله ارسال شود.

Root Module، Outbox را همراه با Store آن و RabbitMQ Client مورد استفاده برای انتشار ثبت می‌کند:

```typescript
@@filename(apps/orders/src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { createObserveModule } from '@nestjs/observe';
import { ClientProxyTransport, OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { FULFILLMENT_EVENTS_QUEUE, fulfillmentEventsQueueOptions } from '@app/contracts';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { OrdersModule } from './orders/orders.module.js';

export const FULFILLMENT_EVENTS = 'FULFILLMENT_EVENTS';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'orders',
    }),
    ConfigModule.forRoot({ isGlobal: true, envFilePath: 'apps/orders/.env', validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    OutboxModule.forRootAsync({
      imports: [
        ClientsModule.registerAsync([
          {
            name: FULFILLMENT_EVENTS,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => ({
              transport: Transport.RMQ,
              options: {
                urls: [config.get('RABBITMQ_URL', { infer: true })],
                queue: FULFILLMENT_EVENTS_QUEUE,
                queueOptions: fulfillmentEventsQueueOptions,
                // Written to disk by the broker, so a broker restart keeps them.
                persistent: true,
              },
            }),
          },
        ]),
      ],
      // Publishes with the client's emit(), which resolves once the broker confirmed the message.
      transports: { fulfillment: ClientProxyTransport(FULFILLMENT_EVENTS) },
      useFactory: () => ({
        relay: { pollInterval: '1s', publishTimeout: '10s' },
        // Retries for 30 to 60 minutes, through a broker outage, before dead-lettering.
        retry: { attempts: 70, backoff: { delay: '1s', maxDelay: '1m' } },
      }),
    }),
    OrdersModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    {
      // The outbox's messages, in this service's database (schema nest_outbox).
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: NodePgDatabase, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
  ],
})
export class AppModule {}
```

- **`PostgresOutboxStore`** پیام‌های Outbox را در پایگاه‌دادهٔ سفارش‌ها و در یک Schema اختصاصی به نام `nest_outbox` نگه می‌دارد که در محیط توسعه هنگام راه‌اندازی آن را می‌سازد و Migrate می‌کند (بخش [نگهداری پیام‌ها در پایگاه‌دادهٔ خودتان](/reliability/outbox#keep-messages-in-your-database) را ببینید). Migrationهای شما آن را نمی‌سازند.
- **Client همان Queue مشترک و گزینه‌های آن را می‌گیرد** تا `fulfillment.events` را دقیقاً مانند Worker اعلان کند. گزینهٔ `persistent: true` از Broker می‌خواهد هر پیام را روی Disk نگه دارد: مقدار پیش‌فرض Client برابر `false` است.
- **`ClientsModule` در `imports` مربوط به Outbox قرار دارد**، زیرا `ClientProxyTransport(FULFILLMENT_EVENTS)` یک کلاس است که Nest درون `OutboxModule` از آن نمونه می‌سازد و Client را با نامش در آن تزریق می‌کند.
- **`retry`** یک پیام را برای 30 تا 60 دقیقه تلاش مجدد نگه می‌دارد که برای راه‌اندازی مجدد Broker یا یک قطعی کوتاه کافی است. پس از آن، پیام به Dead Letterهای خود Outbox می‌رود که `OutboxDeadLetters` می‌تواند آن را دوباره در صف بگذارد (بخش [Retryها و Dead-Letter Queue](/reliability/outbox#retries-and-the-dead-letter-queue) را ببینید).
- **`ObserveModule` در `imports` اول می‌آید**، همانند [شروع سریع SDK](/observability/sdk#quick-start): Moduleها به ترتیب معکوس متوقف می‌شوند، بنابراین آخرین موردی است که متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [توقف](/observability/sdk#shutdown) را ببینید). `createObserveModule()` آن را همراه با `ObserveInstrument` برمی‌گرداند که `main.ts` به Nest ارسال می‌کند.
- **تا زمانی که پروژه را متصل نکنید، جفت کلید خالی است.** بدون آن، SDK چیزی ارسال نمی‌کند و هنگام راه‌اندازی این موضوع را اعلام می‌کند. اجرای `npx @nestjs/observe link` در ریشهٔ Workspace مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` ریشه می‌نویسد و `--env-file .env` را به Scriptهای `nest start` اضافه می‌کند تا پیش از Import شدن `AppModule` و زمانی که SDK آن‌ها را می‌خواند در محیط موجود باشند: `ConfigModule` فایل `apps/orders/.env` را دیرتر از این زمان بارگذاری می‌کند (بخش [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) را ببینید). کلیدها به یک پروژه محدود هستند، بنابراین Service مربوط به fulfillment، که با همان Script اجرا می‌شود، از همان جفت کلید استفاده می‌کند (بخش [نخستین پروژه](/observability/overview#نخستین-پروژه) را ببینید).

Service مربوط به orders را اجرا کنید. این پروژهٔ پیش‌فرض Workspace است، بنابراین `nest start` بدون نام آن را اجرا می‌کند:

```bash
$ npm run start
```

هنگام راه‌اندازی، Outbox نام Store خود را که Schema آن را ساخته است در Log ثبت می‌کند:

```bash
LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
```

یک سفارش ثبت کنید. سفارش Commit می‌شود و Event آن در `fulfillment.events` منتظر یک Worker می‌ماند که در بخش بعدی اضافه می‌شود (رابط کاربری مدیریت یک پیام آماده در آن Queue نشان می‌دهد):

```bash
$ curl localhost:3000/orders --json '{"customerEmail":"ada@example.com","shippingAddress":"1 Analytical Way, London","items":[{"sku":"KB-01","quantity":2}]}'
{"id":"0e32101b-33a4-483b-84fc-e2f438df69f9","customerEmail":"ada@example.com","shippingAddress":"1 Analytical Way, London","items":[{"sku":"KB-01","quantity":2}],"createdAt":"2026-11-23T19:41:15.833Z"}
```

#### مصرف Eventها در Fulfillment Worker

Service مربوط به fulfillment پیکربندی اختصاصی خودش را دارد، با یک تنظیم بیشتر: هر Instance چند Event را به‌صورت هم‌زمان پردازش کند.

```typescript
@@filename(apps/fulfillment/src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3001),
  DATABASE_URL: z.url(),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/ }),
  // How many events one instance handles at the same time.
  PREFETCH_COUNT: z.coerce.number().int().min(1).max(100).default(10),
});

export type Env = z.infer<typeof envSchema>;
```

جدول آن برای هر سفارش یک مرسوله نگه می‌دارد. شناسهٔ سفارش Primary Key است که همین باعث می‌شود تحویل دوم همان Event بی‌خطر باشد، همان‌طور که بخش [پردازش هر Event تنها یک بار](/tutorials/microservices-rabbitmq#پردازش-هر-event-تنها-یک-بار) نشان می‌دهد:

```typescript
@@filename(apps/fulfillment/src/database/schema)
import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const shipments = pgTable('shipments', {
  // One shipment per order: the key that makes a second delivery a no-op.
  orderId: uuid('order_id').primaryKey(),
  status: text('status', { enum: ['preparing', 'shipped'] }).notNull().default('preparing'),
  customerEmail: text('customer_email').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  items: jsonb('items').$type<{ sku: string; quantity: number }[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});
```

پیکربندی drizzle-kit آن مانند Service مربوط به orders اما با مسیرهای اختصاصی خودش است:

```typescript
@@filename(apps/fulfillment/drizzle.config)
import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Locally, the service's .env file; in CI and production, the environment.
if (existsSync('apps/fulfillment/.env')) {
  process.loadEnvFile('apps/fulfillment/.env');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/fulfillment/src/database/schema.ts',
  out: './apps/fulfillment/drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

Migration آن را بسازید و روی پایگاه‌دادهٔ اختصاصی خودش اعمال کنید:

```bash
$ npx drizzle-kit generate --config apps/fulfillment/drizzle.config.ts --name=shipments
$ npx drizzle-kit migrate --config apps/fulfillment/drizzle.config.ts
```

##### Acknowledge کردن پس از اتمام کار

به‌طور پیش‌فرض، RabbitMQ Transport اصلاً پیام‌ها را Acknowledge نمی‌کند (`noAck` برابر `true` است): Broker به‌محض تحویل پیام به Worker آن را حذف می‌کند. اگر یک Worker در میانهٔ پردازش یک Event از کار بیفتد، آن را از دست می‌دهد. با `noAck: false`، Broker هر پیام را تا زمانی که Worker با `channel.ack()` آن را Acknowledge کند نگه می‌دارد و اگر اتصال Worker پیش از آن قطع شود، پیام را دوباره به همین Instance یا Instance دیگر تحویل می‌دهد (بخش [تأیید دریافت پیام](/microservices/rabbitmq#message-acknowledgement) را ببینید).

در Acknowledge دستی باید به نکته‌ای توجه کرد: وقتی یک Handler خطا پرتاب کند، Nest خطا را Log می‌کند و کار دیگری انجام نمی‌دهد. پیام تأییدنشده باقی می‌ماند. پردازش آن دوباره امتحان نمی‌شود و به Dead-Letter Queue هم نمی‌رود. پیام تا زمان بسته شدن Channel یکی از Slotهای Prefetch آن Instance را اشغال می‌کند و پس از آن دوباره تحویل داده می‌شود. پیامی که در یک Pipe در اعتبارسنجی رد شود اصلاً به بدنهٔ Handler نمی‌رسد، بنابراین یک `try`/`catch` در آنجا هم نمی‌تواند تکلیف آن را مشخص کند. یک [Interceptor](/interceptors) هر دو را می‌بیند، زیرا Pipeها و Handler درون `next.handle()` آن اجرا می‌شوند:

```typescript
@@filename(apps/fulfillment/src/messaging/rmq-ack.interceptor)
import { Injectable, Logger, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { RmqContext } from '@nestjs/microservices';
import { FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE, FULFILLMENT_EVENTS_QUEUE } from '@app/contracts';
import type { ConfirmChannel, Message } from 'amqplib';
import { setTimeout } from 'node:timers/promises';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { InvalidMessageException } from './invalid-message.exception.js';

/** How many times an event is tried before it's dead-lettered. */
const MAX_ATTEMPTS = 5;

/** The wait before each retry: 1, 2, 4, then 8 seconds. */
const backoff = (attempt: number) => Math.min(1_000 * 2 ** (attempt - 1), 16_000);

/**
 * Acknowledges an event once its handler succeeded, and only then. A failed
 * event is retried, after a backoff, up to MAX_ATTEMPTS times, then moved to
 * the dead-letter queue with its error. An invalid message is moved there at once.
 */
@Injectable()
export class RmqAckInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RmqAckInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<void> {
    const rmq = context.switchToRpc().getContext<RmqContext>();
    // The transport's channels confirm publishes (amqp-connection-manager's default).
    const channel = rmq.getChannelRef() as ConfirmChannel;
    const message = rmq.getMessage() as Message;
    const pattern = rmq.getPattern();
    // Counted here, in a header: RabbitMQ 4 doesn't count a nack() with requeue as an attempt.
    const attempt = Number(message.properties.headers?.['x-attempt'] ?? 1);

    /** Publishes a copy to `queue`, waits for the broker to confirm it, then acknowledges the original. */
    const moveTo = async (queue: string, headers: Record<string, unknown>) => {
      channel.sendToQueue(queue, message.content, {
        ...message.properties,
        headers: { ...message.properties.headers, ...headers },
      });
      await channel.waitForConfirms();
      channel.ack(message);
    };

    const settle = async () => {
      try {
        // Runs the pipes and the handler: a failed validation lands below too.
        await lastValueFrom(next.handle(), { defaultValue: undefined });
      } catch (error) {
        if (!(error instanceof InvalidMessageException) && attempt < MAX_ATTEMPTS) {
          const delay = backoff(attempt);
          this.logger.warn(`Attempt ${attempt} of ${pattern} failed, retrying in ${delay} ms: ${error}`);
          await setTimeout(delay);
          return moveTo(FULFILLMENT_EVENTS_QUEUE, { 'x-attempt': attempt + 1 });
        }
        const reason = error instanceof InvalidMessageException ? JSON.stringify(error.getError()) : String(error);
        this.logger.error(`Dead-lettered ${pattern} after ${attempt} attempt(s): ${reason}`);
        return moveTo(FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE, { 'x-attempts': attempt, 'x-error': reason.slice(0, 1_000) });
      }
      channel.ack(message);
    };

    return from(
      settle().catch((error) => {
        // The channel closed meanwhile: the broker gives the event to another consumer.
        this.logger.warn(`Could not settle ${pattern}: ${error}`);
      }),
    );
  }
}
```

- **`ack()` تنها پس از Resolve شدن Handler.** Handler در پایگاه‌داده می‌نویسد و پس از Commit، Resolve می‌شود، بنابراین تأیید هر Event به این معناست که مرسولهٔ مربوط به آن حتماً Commit شده است. از کار افتادن برنامه پیش از `ack()`، Event را در Queue باقی می‌گذارد.
- **هر Retry یک نسخهٔ تازه است.** پس از خطا، Interceptor پیام را دوباره در انتهای Queue همراه با شمارهٔ تلاش آن در Header `x-attempt` منتشر می‌کند، منتظر تأیید نسخهٔ جدید توسط Broker می‌ماند و تنها پس از آن پیام اصلی را Acknowledge می‌کند. برگرداندن پیام با `nack(message, false, true)` کوتاه‌تر بود، اما RabbitMQ 4 چنین Requeue کردنی را در محدودیت تحویل نمی‌شمارد و پیام شمارهٔ تلاشی با خود ندارد: پیامی که هر بار شکست می‌خورد تا ابد در حلقه می‌افتد. از کار افتادن بین انتشار نسخهٔ جدید و `ack()` دو نسخه باقی می‌گذارد که بخش [پردازش هر Event تنها یک بار](/tutorials/microservices-rabbitmq#پردازش-هر-event-تنها-یک-بار) آن را بی‌خطر می‌کند.
- **پس از آخرین تلاش ناموفق، پیام به Dead-Letter Queue می‌رود**، به همان روش و همراه با خطا در Header `x-error`، تا هر کسی Dead Letter را می‌خواند ببیند چرا ناموفق بوده است.
- **Backoff پیام را نگه می‌دارد.** انتظار پیش از تلاش مجدد یکی از Slotهای Prefetch آن Instance را مشغول نگه می‌دارد. وقتی پایگاه‌داده از دسترس خارج است، دقیقاً همین را می‌خواهید: Worker به‌جای اینکه ظرف چند میلی‌ثانیه به سقف دفعات تلاش برسد، سرعت خود را کم می‌کند. در مقابل، یک Delay Queue (یک Queue با Message TTL که پس از انقضای پیام، آن را از طریق سازوکار Dead-Letter به `fulfillment.events` برمی‌گرداند) این Slot را آزاد می‌کند، به بهای اعلان Queueهای بیشتر.
- **خطای بسته بودن Channel مدیریت می‌شود.** اگر هنگام اجرای Handler اتصال قطع شده باشد، `ack()` خطا پرتاب می‌کند و Broker از قبل پیام را برای یک Consumer دیگر برگردانده است.

> info **نکته** اگر فرستادن فوری یک پیام ناموفق به Dead-Letter بدون تلاش مجدد کافی است، خود Transport می‌تواند این کار را برایتان انجام دهد: گزینهٔ `nackOnInternalError` در `@nestjs/microservices` نسخهٔ 12.6.1 و بالاتر هنگام شکست Handler با یک خطای داخلی، پیام را بدون Requeue رد می‌کند (بخش [تأیید دریافت پیام](/microservices/rabbitmq#message-acknowledgement) را ببینید). این Service ابتدا پردازش Event را دوباره امتحان می‌کند، بنابراین خودش تکلیف پیام‌ها را مشخص می‌کند.

خطای اعتبارسنجی نوع متفاوتی از خطاست: تلاش مجدد برای پیامی که قرارداد خود را نقض کرده آن را اصلاح نمی‌کند. Validation Pipe این Exception را پرتاب می‌کند و Interceptor بلافاصله پیام نامعتبر را به Dead-Letter Queue منتقل می‌کند:

```typescript
@@filename(apps/fulfillment/src/messaging/invalid-message.exception)
import { RpcException } from '@nestjs/microservices';

interface Issue {
  message: string;
  path?: readonly (PropertyKey | { key: PropertyKey })[];
}

/** A message that breaks its contract: no retry will make it valid. */
export class InvalidMessageException extends RpcException {
  constructor(issues: readonly Issue[]) {
    const path = (issue: Issue) =>
      issue.path?.map((segment) => String(typeof segment === 'object' ? segment.key : segment)).join('.');
    super({ message: 'Invalid message', issues: issues.map((issue) => `${path(issue)}: ${issue.message}`) });
  }
}
```

##### تلاش مجدد، سپس Dead-Letter

پیامی که هر بار با خطا مواجه می‌شود، یعنی یک Poison Message، نباید تا ابد در حلقه بماند. Interceptor یک Event را 5 بار (`MAX_ATTEMPTS`) با مجموع 15 ثانیه Backoff امتحان می‌کند و سپس آن را به `fulfillment.events.dead` منتقل می‌کند. پیامی که پیش از آنکه Interceptor بتواند خطایی را بگیرد Worker را از کار می‌اندازد، مثلاً با خطای تمام شدن حافظه، هر بار که Broker قطع شدن اتصال Worker را می‌بیند برمی‌گردد. محدودیت تحویل Quorum Queue پس از 5 بار تحویل مجدد آن را Dead-Letter می‌کند.

Transport تنها Queue مورد مصرف خود را اعلان می‌کند، و RabbitMQ پیامی را که به یک Queue ناموجود مسیریابی شود، از جمله Dead Letterها، بی‌صدا کنار می‌گذارد. بنابراین Worker خودش هنگام راه‌اندازی و پیش از مصرف هر پیامی، Dead-Letter Queue را اعلان می‌کند:

```typescript
@@filename(apps/fulfillment/src/messaging/dead-letter-queue)
import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE } from '@app/contracts';
import { connect } from 'amqplib';
import type { Env } from '../config.js';

/**
 * The transport declares only the queue it consumes. RabbitMQ drops a dead
 * letter whose queue doesn't exist, so declare it before the first event.
 */
@Injectable()
export class DeadLetterQueue implements OnApplicationBootstrap {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async onApplicationBootstrap() {
    const connection = await connect(this.config.get('RABBITMQ_URL', { infer: true }));
    try {
      const channel = await connection.createChannel();
      await channel.assertQueue(FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE, {
        durable: true,
        arguments: { 'x-queue-type': 'quorum' },
      });
    } finally {
      await connection.close();
    }
  }
}
```

اگر هنگام راه‌اندازی Worker، RabbitMQ در دسترس نباشد، این اعلان شکست می‌خورد و راه‌اندازی نیز متوقف می‌شود: پلتفرم Worker را آن‌قدر دوباره اجرا می‌کند تا Broker پاسخ دهد. پس از شروع به کار Worker، هرگاه اتصال قطع شود Transport به‌طور خودکار دوباره متصل می‌شود.

یک Dead Letter بدنهٔ خود را حفظ می‌کند. پیامی که Worker به آنجا منتقل کرده دارای Headerهای `x-attempts` و `x-error` است؛ پیامی که Broker پس از محدودیت تحویل منتقل کرده، در عوض Headerهای `x-death` با دلیل `delivery_limit` دارد. آن‌ها را در پنل **Get messages** مربوط به `fulfillment.events.dead` در رابط کاربری مدیریت بخوانید، علت را برطرف کنید و پس از فعال کردن Plugin، پیام‌ها را با یک [Shovel](https://www.rabbitmq.com/docs/shovel) (گزینهٔ **Move messages** در رابط کاربری مدیریت) برگردانید.

##### پردازش هر Event تنها یک بار

RabbitMQ تحویل At-Least-Once دارد. اگر Worker پس از Commit کردن مرسوله و پیش از `ack()` از کار بیفتد، همان Event دوباره به آن تحویل داده می‌شود. اگر تأییدیهٔ انتشار پیام گم شود و Outbox Relay دوباره آن را منتشر کند نیز همین اتفاق می‌افتد. Consumer باید تحویل دوم را بی‌اثر کند.

در اینجا Primary Key مرسوله برابر شناسهٔ سفارش است و درج یک دستور واحد است که در صورت تعارض کاری انجام نمی‌دهد:

```typescript
@@filename(apps/fulfillment/src/shipments/shipments.service)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { OrderPlaced, Shipment } from '@app/contracts';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { shipments } from '../database/schema.js';

@Injectable()
export class ShipmentsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Creates the order's shipment. `false` when it exists: this delivery is a duplicate. */
  async createFor(event: OrderPlaced): Promise<boolean> {
    // One statement: two deliveries of the same event, on two instances at the
    // same moment, can't both insert. A SELECT before the INSERT could let both through.
    const created = await this.db
      .insert(shipments)
      .values({
        orderId: event.orderId,
        customerEmail: event.customerEmail,
        shippingAddress: event.shippingAddress,
        items: event.items,
      })
      .onConflictDoNothing({ target: shipments.orderId })
      .returning({ orderId: shipments.orderId });
    return created.length === 1;
  }

  async find(orderId: string): Promise<Shipment | null> {
    const [shipment] = await this.db.select().from(shipments).where(eq(shipments.orderId, orderId));
    if (!shipment) {
      return null;
    }
    const { status, items, createdAt } = shipment;
    return { orderId, status, items, createdAt: createdAt.toISOString() };
  }
}
```

`createFor()` از روی آنچه `INSERT` برگردانده مشخص می‌کند آیا در این نوبت تحویل پیام، مرسوله ایجاد شده است یا نه. اگر Service ابتدا مرسوله را Select کند و سپس در نبود آن درج کند، بین این دو مرحله شکاف وجود دارد: دو نسخه از Event در اجرای هم‌زمان روی دو Instance یا روی یک Instance با Prefetch Count بیشتر از یک، هر دو چیزی پیدا نمی‌کنند و درج دوم با خطای Unique Violation شکست می‌خورد و Interceptor دوباره آن را امتحان می‌کند. [Testها](/tutorials/microservices-rabbitmq#test-it) دقیقاً همین خطا را آشکار می‌کنند.

> info **نکته** وقتی اثر یک Event ردیفی با کلید طبیعی نیست، برای مثال ارسال یک ایمیل، مقدار `id` پیام را از Envelope بگیرید و در همان Transaction مربوط به اثر، آن را به‌عنوان Primary Key در جدول پیام‌های پردازش‌شده ثبت کنید. `OutboxInbox` از `@nestjs/outbox` چنین جدولی است، همان‌طور که بخش [Analytics Microservice](/reliability/outbox#publish-to-the-analytics-microservice) در فصل Outbox نشان می‌دهد.

Controller، Event را پردازش می‌کند. Pipe، Envelope را در برابر قرارداد اعتبارسنجی می‌کند و Interceptor آن را Acknowledge می‌کند:

```typescript
@@filename(apps/fulfillment/src/shipments/shipments.controller)
import { Controller, Logger, StandardSchemaValidationPipe, UseInterceptors, UsePipes } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { ORDER_PLACED, orderPlacedEnvelopeSchema, type OrderPlacedEnvelope } from '@app/contracts';
import { InvalidMessageException } from '../messaging/invalid-message.exception.js';
import { RmqAckInterceptor } from '../messaging/rmq-ack.interceptor.js';
import { ShipmentsService } from './shipments.service.js';

@Controller()
@UsePipes(new StandardSchemaValidationPipe({ exceptionFactory: (issues) => new InvalidMessageException(issues) }))
export class ShipmentsController {
  private readonly logger = new Logger(ShipmentsController.name);

  constructor(private readonly shipmentsService: ShipmentsService) {}

  @EventPattern(ORDER_PLACED)
  @UseInterceptors(RmqAckInterceptor)
  async onOrderPlaced(@Payload({ schema: orderPlacedEnvelopeSchema }) envelope: OrderPlacedEnvelope) {
    const created = await this.shipmentsService.createFor(envelope.payload);
    if (created) {
      this.logger.log(`Shipment created for order ${envelope.payload.orderId}`);
    } else {
      this.logger.log(`Skipped duplicate ${envelope.topic} ${envelope.id}`);
    }
  }
}
```

Shipments Module، Controller و Service را ثبت می‌کند:

```typescript
@@filename(apps/fulfillment/src/shipments/shipments.module)
import { Module } from '@nestjs/common';
import { ShipmentsController } from './shipments.controller.js';
import { ShipmentsService } from './shipments.service.js';

@Module({
  controllers: [ShipmentsController],
  providers: [ShipmentsService],
})
export class ShipmentsModule {}
```

##### راه‌اندازی Worker

Worker روی دو Queue گوش می‌دهد: Eventها با Acknowledge دستی، و Requestها که [بخش بعدی](/tutorials/microservices-rabbitmq#ask-another-service-with-request-response) از آن‌ها استفاده می‌کند. گزینه‌های هر دو Server در یک فایل قرار دارند که Testها نیز از آن استفاده می‌کنند:

```typescript
@@filename(apps/fulfillment/src/messaging/transport)
import { Transport, type RmqOptions } from '@nestjs/microservices';
import {
  FULFILLMENT_EVENTS_QUEUE,
  FULFILLMENT_REQUESTS_QUEUE,
  fulfillmentEventsQueueOptions,
  fulfillmentRequestsQueueOptions,
} from '@app/contracts';
import type { Env } from '../config.js';

type Config = Pick<Env, 'RABBITMQ_URL' | 'PREFETCH_COUNT'>;

/** Events: acknowledged once handled, so a crash or an error loses none of them. */
export const eventsServer = (config: Config): RmqOptions => ({
  transport: Transport.RMQ,
  options: {
    urls: [config.RABBITMQ_URL],
    queue: FULFILLMENT_EVENTS_QUEUE,
    queueOptions: fulfillmentEventsQueueOptions,
    noAck: false,
    // At most this many unacknowledged events on this instance at a time.
    prefetchCount: config.PREFETCH_COUNT,
    // On shutdown: stop taking events, then wait for the ones in flight.
    gracefulShutdown: true,
    gracePeriod: 20_000,
  },
});

/** Requests: their own queue, so they never wait behind a backlog of events. */
export const requestsServer = (config: Config): RmqOptions => ({
  transport: Transport.RMQ,
  options: {
    urls: [config.RABBITMQ_URL],
    queue: FULFILLMENT_REQUESTS_QUEUE,
    queueOptions: fulfillmentRequestsQueueOptions,
    gracefulShutdown: true,
    gracePeriod: 5_000,
  },
});
```

- **`prefetchCount`** مشخص می‌کند Broker هر بار چند Event تأییدنشده به یک Instance ارسال کند و در نتیجه چند Event هم‌زمان پردازش شوند. مقدار پیش‌فرض Transport برابر `0` یعنی بدون محدودیت است: نخستین Instance متصل‌شده همهٔ پیام‌های Queue را می‌گرفت و بقیه بیکار می‌ماندند.
- **`gracefulShutdown`** باعث می‌شود Server هنگام توقف ابتدا Consumer خود را لغو کند، سپس حداکثر تا `gracePeriod` منتظر پایان پردازش Eventها بماند و در آخر Channel خود را ببندد. بخش [اجرای چند Worker](/tutorials/microservices-rabbitmq#اجرای-چند-worker) را ببینید.
- **Requestها به‌طور خودکار Acknowledge می‌شوند** (`noAck` مقدار پیش‌فرض خود را حفظ می‌کند). از دست رفتن یک Request هنگام از کار افتادن هزینه‌ای ندارد: فراخوانی‌کننده Timeout می‌خورد و می‌تواند دوباره بپرسد. از دست رفتن یک Event هنگام از کار افتادن یعنی مرسوله‌ای که هرگز ارسال نمی‌شود.

Root Module متعلق به Worker یک `ObserveModule` اختصاصی خودش، پایگاه‌داده و Dead-Letter Queue را ثبت می‌کند. پوشهٔ `health/` آن همان نسخهٔ Service مربوط به orders است، زیرا هر دو پایگاه‌دادهٔ اختصاصی خودشان را بررسی می‌کنند:

```bash
$ cp -r apps/orders/src/health apps/fulfillment/src/health
```

Root Module آن:

```typescript
@@filename(apps/fulfillment/src/app.module)
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { drizzle } from 'drizzle-orm/node-postgres';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { DeadLetterQueue } from './messaging/dead-letter-queue.js';
import { ShipmentsModule } from './shipments/shipments.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'fulfillment',
    }),
    ConfigModule.forRoot({ isGlobal: true, envFilePath: 'apps/fulfillment/.env', validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    ShipmentsModule,
    HealthModule,
  ],
  providers: [DeadLetterQueue],
})
export class AppModule {}
```

Worker یک [Hybrid Application](/faq/hybrid-application) است: یک HTTP Server برای Health Checkهای پلتفرم، و دو RabbitMQ Server. دستور `listen()` پیش از `startAllMicroservices()` می‌آید تا پیش از رسیدن نخستین پیام، همهٔ Moduleها مقداردهی اولیه شده باشند و Dead-Letter Queue وجود داشته باشد. `instrument` در گزینه‌های `NestFactory.create()` قرار می‌گیرد، یعنی فراخوانی‌ای که برنامه را می‌سازد و سپس `connectMicroservice()`، Serverهای RabbitMQ را به آن اضافه می‌کند:

```typescript
@@filename(apps/fulfillment/src/main)
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';
import { eventsServer, requestsServer } from './messaging/transport.js';

const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
});
// On SIGTERM: stop consuming, finish the messages in flight, then close the pool.
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
const rabbitmq = {
  RABBITMQ_URL: config.get('RABBITMQ_URL', { infer: true }),
  PREFETCH_COUNT: config.get('PREFETCH_COUNT', { infer: true }),
};
app.connectMicroservice(eventsServer(rabbitmq));
app.connectMicroservice(requestsServer(rabbitmq));

// The HTTP server (health checks) first: every module is initialized before a message arrives.
await app.listen(config.get('PORT', { infer: true }));
await app.startAllMicroservices();
```

Worker را از Terminal دیگری روی Port 3001 اجرا کنید:

```bash
$ npm run start -- fulfillment
```

سفارشی را که در Queue منتظر بود برمی‌دارد:

```bash
LOG [NestApplication] Nest application successfully started
LOG [NestMicroservice] Nest microservice successfully started
LOG [NestMicroservice] Nest microservice successfully started
LOG [ShipmentsController] Shipment created for order 0e32101b-33a4-483b-84fc-e2f438df69f9
```

#### پرسش از یک Service دیگر با Request-Response

Eventها روش پیش‌فرض میان Serviceها هستند: Service مربوط به orders منتظر Service مربوط به fulfillment نمی‌ماند، نیازی به روشن بودن آن ندارد و نمی‌داند چه کس دیگری گوش می‌دهد. با این حال برخی پرسش‌ها همین حالا پاسخ می‌خواهند، زیرا یک HTTP Client منتظر آن است. مسیر `GET /orders/:id/shipment` با `send()` و `@MessagePattern()` به‌صورت Request-Response روی RabbitMQ از Service مربوط به fulfillment می‌پرسد مرسولهٔ سفارش در چه وضعیتی است.

Worker از روی پایگاه‌دادهٔ خود پاسخ می‌دهد. Handler را به Controller آن اضافه کنید:

```typescript
@@filename(apps/fulfillment/src/shipments/shipments.controller)
import { Controller, Logger, StandardSchemaValidationPipe, UseInterceptors, UsePipes } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';
import {
  FIND_SHIPMENT,
  ORDER_PLACED,
  findShipmentSchema,
  orderPlacedEnvelopeSchema,
  type FindShipment,
  type OrderPlacedEnvelope,
} from '@app/contracts';
import { InvalidMessageException } from '../messaging/invalid-message.exception.js';
import { RmqAckInterceptor } from '../messaging/rmq-ack.interceptor.js';
import { ShipmentsService } from './shipments.service.js';

@Controller()
@UsePipes(new StandardSchemaValidationPipe({ exceptionFactory: (issues) => new InvalidMessageException(issues) }))
export class ShipmentsController {
  private readonly logger = new Logger(ShipmentsController.name);

  constructor(private readonly shipmentsService: ShipmentsService) {}

  @EventPattern(ORDER_PLACED)
  @UseInterceptors(RmqAckInterceptor)
  async onOrderPlaced(@Payload({ schema: orderPlacedEnvelopeSchema }) envelope: OrderPlacedEnvelope) {
    const created = await this.shipmentsService.createFor(envelope.payload);
    if (created) {
      this.logger.log(`Shipment created for order ${envelope.payload.orderId}`);
    } else {
      this.logger.log(`Skipped duplicate ${envelope.topic} ${envelope.id}`);
    }
  }

  @MessagePattern(FIND_SHIPMENT)
  find(@Payload({ schema: findShipmentSchema }) { orderId }: FindShipment) {
    return this.shipmentsService.find(orderId);
  }
}
```

Request توسط همان Pipe اعتبارسنجی می‌شود. یک Request نامعتبر به‌جای رفتن به Dead-Letter پاسخ خطا می‌گیرد، زیرا Worker دریافت Requestها را به‌صورت دستی تأیید نمی‌کند.

در سمت orders، یک Client کوچک Request را ارسال می‌کند و حداکثر به مدت `REQUEST_TIMEOUT_MS` منتظر پاسخ می‌ماند:

```typescript
@@filename(apps/orders/src/orders/fulfillment.client)
import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { FIND_SHIPMENT, REQUEST_TIMEOUT_MS, shipmentSchema, type Shipment } from '@app/contracts';
import { firstValueFrom, timeout } from 'rxjs';

export const FULFILLMENT_REQUESTS = 'FULFILLMENT_REQUESTS';

/** Asks the fulfillment service, and waits for its answer. */
@Injectable()
export class FulfillmentClient {
  private readonly logger = new Logger(FulfillmentClient.name);

  constructor(@Inject(FULFILLMENT_REQUESTS) private readonly client: ClientProxy) {}

  async findShipment(orderId: string): Promise<Shipment | null> {
    let reply: unknown;
    try {
      reply = await firstValueFrom(
        // A request waits in the queue until a worker takes it: no answer is
        // an answer too, after the timeout.
        this.client.send(FIND_SHIPMENT, { orderId }).pipe(timeout(REQUEST_TIMEOUT_MS)),
      );
    } catch (error) {
      this.logger.warn('The fulfillment service did not answer', { orderId, error: String(error) });
      throw new ServiceUnavailableException('The fulfillment service is unavailable, try again later');
    }
    return shipmentSchema.nullable().parse(reply);
  }
}
```

- **Timeout الزامی است.** روی RabbitMQ، وقتی Service مربوط به fulfillment از دسترس خارج باشد، `send()` شکست نمی‌خورد: Request در `fulfillment.requests` منتظر یک Consumer می‌ماند و `send()` به‌خودی‌خود Timeout ندارد، بنابراین HTTP Request معلق می‌ماند. عملگر `timeout()` در RxJS به این انتظار پایان می‌دهد (بخش [مدیریت Timeoutها](/microservices/basics#handling-timeouts) را ببینید).
- **نبود پاسخ برابر 503 است.** بدون نگاشت، `TimeoutError` به‌صورت 500 به Client می‌رسید که یعنی Service مربوط به orders خراب است. `503 Service Unavailable` می‌گوید یکی از وابستگی‌ها از دسترس خارج است و همان Request ممکن است بعداً موفق شود.
- **عمر Request از مهلت انتظار فراخوانی‌کننده بیشتر نمی‌شود.** Message TTL در Queue برابر همان Timeout است. اگر هیچ‌یک از Consumerها به‌موقع Request را دریافت نکند، Broker آن را کنار می‌گذارد تا پس از بازگشت Worker، پاسخی برای Client که دیگر منتظر نیست ارسال نشود.
- **پاسخ نیز اعتبارسنجی می‌شود**، با `shipmentSchema` موجود در قرارداد، تا اگر Service مربوط به fulfillment پاسخ خود را تغییر داده باشد، در همین نقطه به‌صراحت خطا دهد.
- **هرگز `send()` را درون یک Transaction پایگاه‌داده فراخوانی نکنید.** این کار Transaction و اتصال آن را به اندازهٔ زمان پاسخ‌گویی Service دیگر باز نگه می‌دارد.

Controller مرسوله را برمی‌گرداند، یا تا زمانی که Worker هنوز آن را آماده نکرده پاسخ 404 می‌دهد:

```typescript
@@filename(apps/orders/src/orders/orders.controller)
import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { FulfillmentClient } from './fulfillment.client.js';
import { placeOrderSchema, type PlaceOrderDto } from './orders.schemas.js';
import { OrdersService } from './orders.service.js';

const orderId = { schema: z.uuid() };

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly fulfillmentClient: FulfillmentClient,
  ) {}

  @Post()
  place(@Body({ schema: placeOrderSchema }) dto: PlaceOrderDto) {
    return this.ordersService.place(dto);
  }

  @Get(':id')
  findOne(@Param('id', orderId) id: string) {
    return this.ordersService.findOne(id);
  }

  @Get(':id/shipment')
  async findShipment(@Param('id', orderId) id: string) {
    const order = await this.ordersService.findOne(id);
    const shipment = await this.fulfillmentClient.findShipment(order.id);
    if (!shipment) {
      throw new NotFoundException('No shipment yet');
    }
    return shipment;
  }
}
```

Orders Module، Request Client را روی Queue مربوط به Requestها با گزینه‌های مشترک آن ثبت می‌کند:

```typescript
@@filename(apps/orders/src/orders/orders.module)
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { FULFILLMENT_REQUESTS_QUEUE, fulfillmentRequestsQueueOptions } from '@app/contracts';
import type { Env } from '../config.js';
import { FULFILLMENT_REQUESTS, FulfillmentClient } from './fulfillment.client.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: FULFILLMENT_REQUESTS,
        inject: [ConfigService],
        useFactory: (config: ConfigService<Env, true>) => ({
          transport: Transport.RMQ,
          options: {
            urls: [config.get('RABBITMQ_URL', { infer: true })],
            queue: FULFILLMENT_REQUESTS_QUEUE,
            queueOptions: fulfillmentRequestsQueueOptions,
          },
        }),
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService, FulfillmentClient],
})
export class OrdersModule {}
```

Client از طریق Direct Reply-To در RabbitMQ (`amq.rabbitmq.reply-to`)، یعنی `replyQueue` پیش‌فرض آن، پاسخ می‌دهد: هیچ Reply Queue برای اعلان یا پاک‌سازی وجود ندارد.

#### اجرای چند Worker

دومین Instance از Worker را روی یک Port دیگر اجرا کنید. RabbitMQ هر Event را به یکی از Consumerهای Queue تحویل می‌دهد، بنابراین Instanceها بدون هیچ هماهنگی میان خود کار را تقسیم می‌کنند (**Competing Consumers**):

```bash
$ PORT=3002 npm run start -- fulfillment
```

هر Instance حداکثر `PREFETCH_COUNT` عدد Event تأییدنشده نگه می‌دارد تا یک Instance کند پیام‌هایی را انباشته نکند که یک Instance بیکار می‌تواند پردازش کند. وقتی Handler عمدتاً منتظر پایگاه‌داده می‌ماند، آن را برای Throughput بیشتر افزایش دهید و در حد اندازهٔ Pool یا کمتر نگه دارید، زیرا هر Event در حال اجرا هنگام نوشتن یک اتصال را اشغال می‌کند.

اکنون Eventهای سفارش‌های مختلف می‌توانند هم‌زمان، روی Instanceهای متفاوت و به هر ترتیبی پردازش شوند. این برای `order.placed` که تنها Event سفارش خود است مشکلی ندارد. وقتی یک سفارش Eventهای بیشتری داشته باشد، ممکن است Event لغو سفارش پیش از Event ثبت همان سفارش پردازش شود: هر Handler را طوری بنویسید که به ترتیب رسیدن وابسته نباشد (اگر هنگام لغو، مرسوله‌ای پیدا نشود، یک مرسوله با وضعیت لغوشده ثبت می‌شود و بعداً دستور `INSERT ... ON CONFLICT DO NOTHING` مربوط به ثبت سفارش، آن را تغییر نمی‌دهد)، یا Eventهای هر سفارش را به یک Consumer بدهید.

##### توقف بدون از دست رفتن Event

هر Deploy، Signal `SIGTERM` می‌فرستد. با `enableShutdownHooks()`، Worker، Serverهای خود را می‌بندد. با `gracefulShutdown`، هر Server ابتدا Consumer خود را لغو می‌کند تا Broker دیگر پیامی به این Instance نفرستد، سپس حداکثر تا `gracePeriod` منتظر Handlerهای در حال اجرا می‌ماند و تنها پس از آن Channel خود را می‌بندد. Eventهای در حال اجرا به پایان می‌رسند و Acknowledge می‌شوند. اگر اجرای Handler یک Event بیش از Grace Period طول بکشد، هنگام بسته شدن Channel آن Event هنوز تأیید نشده است و Broker آن را به Instance دیگری تحویل می‌دهد. در نتیجه Event دو بار پردازش می‌شود، اما نحوهٔ درج مرسوله مانع از ایجاد مشکل می‌شود. Shutdown Timeout پلتفرم (مانند `terminationGracePeriodSeconds` در Kubernetes) را بیشتر از `gracePeriod` تنظیم کنید تا فرایند حین انتظار به‌اجبار متوقف نشود.

Service مربوط به orders نیز پیش از توقف کارهای در حال اجرا را به پایان می‌رساند. با دریافت `SIGTERM`، Outbox Relay برداشتن پیام‌های جدید را متوقف می‌کند، انتشارهای در حال اجرا را تمام می‌کند و بقیه را پیش از بسته شدن RabbitMQ Client برای Instance دیگر آزاد می‌کند. پیامی که انتشار آن نیمه‌کاره مانده همچنان در Outbox است و از Instance بعدی ارسال می‌شود.

#### امتحان کنید

در حالی که هر دو Service و دو Instance از Worker در حال اجرا هستند، یک سفارش ثبت کنید و مرسولهٔ آن را بخواهید:

```bash
$ curl localhost:3000/orders --json '{"customerEmail":"grace@example.com","shippingAddress":"7 Compiler Street, Arlington","items":[{"sku":"KB-01","quantity":1},{"sku":"MS-02","quantity":1}]}'
{"id":"c384ae0e-0577-42b1-9e88-32f106eb55dc","customerEmail":"grace@example.com","shippingAddress":"7 Compiler Street, Arlington","items":[{"sku":"KB-01","quantity":1},{"sku":"MS-02","quantity":1}],"createdAt":"2026-11-23T19:42:23.739Z"}
$ curl localhost:3000/orders/c384ae0e-0577-42b1-9e88-32f106eb55dc/shipment
{"orderId":"c384ae0e-0577-42b1-9e88-32f106eb55dc","status":"preparing","items":[{"sku":"KB-01","quantity":1},{"sku":"MS-02","quantity":1}],"createdAt":"2026-11-23T19:42:23.768Z"}
```

یکی از دو Worker آن را Log می‌کند. چند سفارش دیگر ثبت کنید تا Log هر دو Worker بخشی از آن‌ها را نشان دهد:

```bash
LOG [ShipmentsController] Shipment created for order c384ae0e-0577-42b1-9e88-32f106eb55dc
```

RabbitMQ را متوقف کنید و یک سفارش ثبت کنید. Service مربوط به orders همچنان آن را در چند میلی‌ثانیه می‌پذیرد: سفارش و Event آن با هم Commit می‌شوند و Relay به تلاش ادامه می‌دهد:

```bash
$ docker stop rabbitmq
$ curl -i localhost:3000/orders --json '{"customerEmail":"ada@example.com","shippingAddress":"1 Analytical Way, London","items":[{"sku":"KB-01","quantity":1}]}'
HTTP/1.1 201 Created
...
{"id":"4b41b558-e7d9-42dc-bfa8-6b2932396d13","customerEmail":"ada@example.com","shippingAddress":"1 Analytical Way, London","items":[{"sku":"KB-01","quantity":1}],"createdAt":"2026-11-23T19:42:39.505Z"}
```

Service مربوط به orders هر تلاش را با زمان انتظار فزاینده Log می‌کند:

```bash
ERROR [ClientProxy] Disconnected from RMQ. Trying to reconnect.
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 885ms (attempt 1 of 70 failed): Error: Connection lost. Trying to reconnect...
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 1572ms (attempt 2 of 70 failed): Error: Connection lost. Trying to reconnect...
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 3403ms (attempt 3 of 70 failed): Error: Connection lost. Trying to reconnect...
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 5309ms (attempt 4 of 70 failed): Error: Connection lost. Trying to reconnect...
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 15601ms (attempt 5 of 70 failed): Error: Connection lost. Trying to reconnect...
WARN [OutboxRelay] Retrying order.placed 01a209ee-9195-7167-9b4f-2048f3cc3e6e in 19064ms (attempt 6 of 70 failed): Error: Connection lost. Trying to reconnect...
```

RabbitMQ را دوباره اجرا کنید. Client دوباره متصل می‌شود، تلاش بعدی Relay، Event را منتشر می‌کند و یکی از Workerها مرسوله را آماده می‌کند:

```bash
$ docker start rabbitmq
LOG [ClientProxy] Successfully connected to RMQ broker
LOG [ShipmentsController] Shipment created for order 4b41b558-e7d9-42dc-bfa8-6b2932396d13
```

حالا هر دو Worker را متوقف کنید و وضعیت یک مرسوله را بخواهید. Request تا زمان Timeout در Queue خود منتظر می‌ماند و سه ثانیه بعد Client پاسخ 503 می‌گیرد:

```bash
$ curl -i localhost:3000/orders/4b41b558-e7d9-42dc-bfa8-6b2932396d13/shipment
HTTP/1.1 503 Service Unavailable
...
{"message":"The fulfillment service is unavailable, try again later","error":"Service Unavailable","statusCode":503}
```

در پایان، دوباره یک Worker اجرا کنید و پیامی منتشر کنید که قرارداد را نقض می‌کند، همان‌طور که یک Producer دارای Bug انجام می‌دهد. Management API پیام را در Exchange پیش‌فرض منتشر می‌کند و این Exchange آن را به `fulfillment.events` می‌فرستد:

```bash
$ curl -u guest:guest localhost:15672/api/exchanges/%2F/amq.default/publish --json '{"routing_key":"fulfillment.events","properties":{},"payload":"{\"pattern\":\"order.placed\",\"data\":{\"id\":\"x\",\"payload\":{\"orderId\":\"not-a-uuid\"}}}","payload_encoding":"string"}'
{"routed":true}
```

Worker آن را بلافاصله و بدون تلاش مجدد به Dead-Letter Queue منتقل می‌کند:

```bash
ERROR [RmqAckInterceptor] Dead-lettered order.placed after 1 attempt(s): {"message":"Invalid message","issues":["topic: Invalid input: expected string, received undefined",...,"payload.orderId: Invalid UUID",...]}
```

اکنون `fulfillment.events.dead` آن را همراه با `x-attempts: 1` و مشکلات اعتبارسنجی در `x-error` نگه می‌دارد.

#### Test کردن

تضمین‌های این صفحه دربارهٔ Crashها، تحویل‌های مجدد، Timeoutها و قطعی‌ها هستند که یک Mock Broker نمی‌تواند آن‌ها را شبیه‌سازی کند. Testها روی یک RabbitMQ و PostgreSQL واقعی، همراه با یک Virtual Host و دو پایگاه‌دادهٔ اختصاصی اجرا می‌شوند، زیرا Queueها را پاک و جدول‌ها را خالی می‌کنند. آن‌ها Serviceها را در فرایند Test اجرا می‌کنند و HTTP Requestها را با `app.inject()` که Node Adapter فراهم می‌کند ارسال می‌کنند.

تنظیمات Test را به `vitest.config.e2e.ts` تولیدشده توسط CLI اضافه کنید. Testها Broker و پایگاه‌داده‌ها را از متغیرهای `TEST_*` می‌گیرند:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // The test files share one broker and its queues.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 30_000,
    env: {
      DATABASE_URL: 'postgres://unused-in-tests',
      RABBITMQ_URL: process.env.TEST_RABBITMQ_URL ?? 'amqp://unused-in-tests',
    },
  },
});
```

Helperها Instanceهای Worker را اجرا می‌کنند، Dead-Letter Queue را می‌خوانند و یک TCP Proxy در مسیر اتصال به Broker اجرا می‌کنند. بستن Proxy همهٔ اتصال‌های عبوری از آن را دقیقاً مانند یک Crash یا قطعی شبکه قطع می‌کند، بدون اینکه Broker برای سایر اتصال‌ها متوقف شود:

```typescript
@@filename(apps/fulfillment/test/support)
import { createServer, connect as connectTcp, type Server, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import {
  FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE,
  FULFILLMENT_EVENTS_QUEUE,
  FULFILLMENT_REQUESTS_QUEUE,
  fulfillmentEventsQueueOptions,
  fulfillmentRequestsQueueOptions,
} from '@app/contracts';
import { connect } from 'amqplib';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { eventsServer, requestsServer } from '../src/messaging/transport.js';

export const rabbitmqUrl = process.env.TEST_RABBITMQ_URL!;
export const fulfillmentDatabaseUrl = process.env.TEST_FULFILLMENT_DATABASE_URL!;

/** The fulfillment database, migrated. */
export async function fulfillmentDatabase() {
  const db = drizzle({ client: new Pool({ connectionString: fulfillmentDatabaseUrl }) });
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  return db;
}

/** Empties the fulfillment queues, so a test sees only its own messages. */
export async function purgeQueues() {
  const connection = await connect(rabbitmqUrl);
  const channel = await connection.createChannel();
  const queues = [
    [FULFILLMENT_EVENTS_QUEUE, fulfillmentEventsQueueOptions],
    [FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE, { durable: true, arguments: { 'x-queue-type': 'quorum' } }],
    [FULFILLMENT_REQUESTS_QUEUE, fulfillmentRequestsQueueOptions],
  ] as const;
  for (const [queue, options] of queues) {
    await channel.assertQueue(queue, options);
    await channel.purgeQueue(queue);
  }
  await connection.close();
}

/** The messages in the dead-letter queue, taken out of it. */
export async function takeDeadLetters() {
  const connection = await connect(rabbitmqUrl);
  const channel = await connection.createChannel();
  const letters = [];
  for (let message; (message = await channel.get(FULFILLMENT_EVENTS_DEAD_LETTER_QUEUE, { noAck: true })); ) {
    letters.push({ body: JSON.parse(message.content.toString()), headers: message.properties.headers ?? {} });
  }
  await connection.close();
  return letters;
}

/** Starts an instance of the fulfillment worker, with a pool of its own. */
export async function startWorker(options: { rabbitmqUrl?: string; prefetchCount?: number; gracePeriod?: number } = {}) {
  const db = drizzle({ client: new Pool({ connectionString: fulfillmentDatabaseUrl }) });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(db)
    .compile();
  const app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter(), { logger: process.env.TEST_LOGS ? undefined : false });
  const config = { RABBITMQ_URL: options.rabbitmqUrl ?? rabbitmqUrl, PREFETCH_COUNT: options.prefetchCount ?? 10 };
  const events = eventsServer(config);
  if (options.gracePeriod !== undefined) {
    events.options!.gracePeriod = options.gracePeriod;
  }
  app.connectMicroservice(events);
  app.connectMicroservice(requestsServer(config));
  await app.init();
  await app.startAllMicroservices();
  return app;
}

/** A TCP proxy to the broker: closing it cuts every connection through it, as a crash or an outage would. */
export async function brokerProxy() {
  const target = new URL(rabbitmqUrl);
  const sockets = new Set<Socket>();
  let server: Server | undefined;
  let port = 0;
  const open = async () => {
    server = createServer((client) => {
      const upstream = connectTcp(Number(target.port || 5672), target.hostname);
      for (const socket of [client, upstream]) {
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
        socket.on('error', () => {
          client.destroy();
          upstream.destroy();
        });
      }
      client.pipe(upstream).pipe(client);
    });
    await new Promise<void>((resolve) => server!.listen(port, '127.0.0.1', resolve));
    port = (server.address() as { port: number }).port;
  };
  await open();
  const url = new URL(rabbitmqUrl);
  url.hostname = '127.0.0.1';
  url.port = String(port);
  return {
    url: url.toString(),
    open,
    close: async () => {
      for (const socket of sockets) {
        socket.destroy();
      }
      await new Promise((resolve) => server?.close(resolve));
    },
  };
}

/** Polls `check` until it returns a truthy value. */
export async function eventually<T>(check: () => Promise<T>, timeout = 20_000): Promise<NonNullable<T>> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) {
      return value;
    }
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for the condition');
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
```

Testهای Worker، Eventها را به همان شیوهٔ Service مربوط به orders منتشر می‌کنند و تضمین‌های Consumer را پوشش می‌دهند. `vi.mock()` زمان Backoff در Interceptor را کوتاه می‌کند تا پنج تلاش در چند میلی‌ثانیه انجام شوند:

```typescript
@@filename(apps/fulfillment/test/shipments.e2e-spec)
import { randomUUID } from 'node:crypto';
import type { NestNodeApplication } from '@nestjs/platform-node';
import { ClientProxyFactory, Transport, type ClientProxy } from '@nestjs/microservices';
import {
  FULFILLMENT_EVENTS_QUEUE,
  ORDER_PLACED,
  fulfillmentEventsQueueOptions,
  type OrderPlacedEnvelope,
} from '@app/contracts';
import { eq, sql } from 'drizzle-orm';
import { lastValueFrom } from 'rxjs';
import { shipments } from '../src/database/schema.js';
import { ShipmentsService } from '../src/shipments/shipments.service.js';
import {
  brokerProxy,
  eventually,
  fulfillmentDatabase,
  fulfillmentDatabaseUrl,
  purgeQueues,
  rabbitmqUrl,
  startWorker,
  takeDeadLetters,
} from './support.js';

// The retry backoff, shortened: the broker's delivery limit is what's under test.
vi.mock('node:timers/promises', async (importOriginal) => {
  const timers = await importOriginal<typeof import('node:timers/promises')>();
  return { ...timers, setTimeout: (ms: number) => timers.setTimeout(Math.min(ms, 20)) };
});

describe.skipIf(!rabbitmqUrl || !fulfillmentDatabaseUrl)('Fulfillment worker (e2e)', () => {
  let db: Awaited<ReturnType<typeof fulfillmentDatabase>>;
  let producer: ClientProxy;
  const workers: NestNodeApplication[] = [];

  beforeAll(async () => {
    db = await fulfillmentDatabase();
    // Publishes the way the orders service does: to the events queue, persistent, confirmed.
    producer = ClientProxyFactory.create({
      transport: Transport.RMQ,
      options: {
        urls: [rabbitmqUrl],
        queue: FULFILLMENT_EVENTS_QUEUE,
        queueOptions: fulfillmentEventsQueueOptions,
        persistent: true,
      },
    });
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE shipments`);
    await purgeQueues();
  });

  afterEach(async () => {
    await Promise.all(workers.splice(0).map((worker) => worker.close()));
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await producer.close();
    await db.$client.end();
  });

  async function worker(options?: Parameters<typeof startWorker>[0]) {
    const app = await startWorker(options);
    workers.push(app);
    return { app, createFor: vi.spyOn(app.get(ShipmentsService), 'createFor') };
  }

  function orderPlaced(): OrderPlacedEnvelope {
    const orderId = randomUUID();
    return {
      id: randomUUID(),
      topic: ORDER_PLACED,
      key: orderId,
      headers: {},
      createdAt: Date.now(),
      payload: {
        orderId,
        customerEmail: 'ada@example.com',
        shippingAddress: '1 Analytical Way, London',
        items: [{ sku: 'KB-01', quantity: 1 }],
        placedAt: new Date().toISOString(),
      },
    };
  }

  const publish = (data: unknown) => lastValueFrom(producer.emit(ORDER_PLACED, data), { defaultValue: undefined });
  const shipmentCount = async () => (await db.select({ orderId: shipments.orderId }).from(shipments)).length;

  it('creates one shipment per order, and acknowledges a redelivered copy as a duplicate', async () => {
    const { app, createFor } = await worker();
    const service = app.get(ShipmentsService);
    // Both copies reach the database at the same time, as they can on two instances.
    let release!: () => void;
    const bothArrived = new Promise<void>((resolve) => (release = resolve));
    createFor.mockImplementation(async (event) => {
      if (createFor.mock.calls.length === 2) {
        release();
      }
      await bothArrived;
      return ShipmentsService.prototype.createFor.call(service, event);
    });
    const event = orderPlaced();

    await publish(event);
    await publish(event); // the outbox republishes a message whose confirmation it missed

    await eventually(async () => createFor.mock.calls.length === 2);
    const created = await Promise.all(createFor.mock.results.map((result) => result.value));
    expect(created.sort()).toEqual([false, true]); // one of them created the shipment
    expect(await shipmentCount()).toBe(1);
    expect(await takeDeadLetters()).toEqual([]);
  });

  it('dead-letters a message that breaks the contract, without retrying it', async () => {
    const { createFor } = await worker();

    await publish({ id: randomUUID(), payload: { orderId: 'not-a-uuid' } });

    const letter = await eventually(async () => (await takeDeadLetters()).at(0));
    expect(letter.body.data.payload).toEqual({ orderId: 'not-a-uuid' });
    expect(letter.headers).toMatchObject({ 'x-attempts': 1, 'x-error': expect.stringContaining('Invalid UUID') });
    expect(createFor).not.toHaveBeenCalled();
  });

  it('retries a failed event, and creates the shipment once it succeeds', async () => {
    const { createFor } = await worker();
    createFor.mockRejectedValueOnce(new Error('Connection terminated unexpectedly'));
    const event = orderPlaced();

    await publish(event);

    await eventually(async () => (await shipmentCount()) === 1);
    expect(createFor).toHaveBeenCalledTimes(2);
  });

  it('dead-letters an event that keeps failing, with its error, after its last attempt', async () => {
    const { createFor } = await worker();
    createFor.mockRejectedValue(new Error('Bug: column "items" does not exist'));
    const event = orderPlaced();

    await publish(event);

    const letter = await eventually(async () => (await takeDeadLetters()).at(0));
    expect(letter.body.data.id).toBe(event.id);
    expect(letter.headers).toMatchObject({ 'x-attempts': 5, 'x-error': 'Error: Bug: column "items" does not exist' });
    expect(createFor).toHaveBeenCalledTimes(5); // MAX_ATTEMPTS
  });

  it('delivers an event again when the worker handling it crashes before acknowledging it', async () => {
    const proxy = await brokerProxy();
    const crashing = await worker({ rabbitmqUrl: proxy.url, gracePeriod: 200 });
    crashing.createFor.mockReturnValue(new Promise(() => {})); // never finishes
    const event = orderPlaced();

    await publish(event);
    await eventually(async () => crashing.createFor.mock.calls.length === 1);
    const survivor = await worker();
    await proxy.close(); // the crashing worker's connection drops, with the event unacknowledged

    await eventually(async () => (await shipmentCount()) === 1);
    expect(survivor.createFor).toHaveBeenCalledTimes(1);
  });

  it('shares events between workers, each handled once', async () => {
    const first = await worker({ prefetchCount: 1 });
    const second = await worker({ prefetchCount: 1 });
    const events = Array.from({ length: 20 }, orderPlaced);

    await Promise.all(events.map(publish));

    await eventually(async () => (await shipmentCount()) === 20);
    expect(first.createFor.mock.calls.length).toBeGreaterThan(0);
    expect(second.createFor.mock.calls.length).toBeGreaterThan(0);
    expect(first.createFor.mock.calls.length + second.createFor.mock.calls.length).toBe(20);
  });

  it('finishes the event in flight when it shuts down', async () => {
    const stopping = await worker();
    const service = stopping.app.get(ShipmentsService);
    stopping.createFor.mockImplementation(async (event) => {
      await new Promise((resolve) => setTimeout(resolve, 1_000)); // a slow handler
      return ShipmentsService.prototype.createFor.call(service, event);
    });
    const event = orderPlaced();

    await publish(event);
    await eventually(async () => stopping.createFor.mock.calls.length === 1);
    await stopping.app.close(); // waits for the handler, which commits and acknowledges
    workers.splice(workers.indexOf(stopping.app), 1);

    const [shipment] = await db.select().from(shipments).where(eq(shipments.orderId, event.payload.orderId));
    expect(shipment).toBeDefined();
    const next = await worker();
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(next.createFor).not.toHaveBeenCalled(); // nothing was requeued
  });

  it('requeues the event in flight when the grace period runs out', async () => {
    const stopping = await worker({ gracePeriod: 200 });
    stopping.createFor.mockReturnValue(new Promise(() => {})); // outlives the grace period
    const event = orderPlaced();

    await publish(event);
    await eventually(async () => stopping.createFor.mock.calls.length === 1);
    await stopping.app.close();
    workers.splice(workers.indexOf(stopping.app), 1);
    const next = await worker();

    await eventually(async () => (await shipmentCount()) === 1);
    expect(next.createFor).toHaveBeenCalledTimes(1);
  });
});
```

- **Test مربوط به Crash**، Handler مربوط به Worker اول را مسدود می‌کند تا Event در حال اجرا و تأییدنشده باشد، سپس اتصال آن را قطع می‌کند. Broker، Event را به Worker دوم می‌دهد تا مرسوله را بسازد.
- **Testهای Shutdown** یک Worker را در حالی که Event در حال اجراست می‌بندند: اگر Handler در مهلت Grace Period کارش را به پایان برساند، چیزی دوباره تحویل داده نمی‌شود و اگر کار آن بیش از این مهلت طول بکشد، Event به Worker بعدی می‌رسد.

Testهای End-to-End هر دو Service را اجرا می‌کنند. Service مربوط به orders از طریق Proxy به Broker می‌رسد، بنابراین یک Test می‌تواند RabbitMQ را تنها از دسترس آن خارج کند:

```typescript
@@filename(apps/orders/test/orders.e2e-spec)
import { fileURLToPath } from 'node:url';
import { getDrizzleToken } from '@nestjs/drizzle';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import { Outbox, OutboxRelay } from '@nestjs/outbox';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { FULFILLMENT_EVENTS_QUEUE, fulfillmentEventsQueueOptions } from '@app/contracts';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { shipments } from '../../fulfillment/src/database/schema.js';
import {
  brokerProxy,
  eventually,
  fulfillmentDatabase,
  purgeQueues,
  rabbitmqUrl,
  startWorker,
} from '../../fulfillment/test/support.js';
import { AppModule, FULFILLMENT_EVENTS } from '../src/app.module.js';
import { orders } from '../src/database/schema.js';

const ordersDatabaseUrl = process.env.TEST_ORDERS_DATABASE_URL;

describe.skipIf(!rabbitmqUrl || !ordersDatabaseUrl)('Orders to fulfillment (e2e)', () => {
  const ordersDb = drizzle({ client: new Pool({ connectionString: ordersDatabaseUrl }) });
  let fulfillmentDb: Awaited<ReturnType<typeof fulfillmentDatabase>>;
  let proxy: Awaited<ReturnType<typeof brokerProxy>>;
  let app: NestNodeApplication;
  let worker: NestNodeApplication | undefined;

  beforeAll(async () => {
    await migrate(ordersDb, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    fulfillmentDb = await fulfillmentDatabase();
    await purgeQueues();
    await ordersDb.execute(sql`TRUNCATE orders`);
    await fulfillmentDb.execute(sql`TRUNCATE shipments`);
    // The orders service reaches the broker through a proxy the tests can cut.
    proxy = await brokerProxy();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(ordersDb) // the outbox's store runs on it too
      .overrideProvider(FULFILLMENT_EVENTS)
      .useValue(
        ClientProxyFactory.create({
          transport: Transport.RMQ,
          options: {
            urls: [proxy.url],
            queue: FULFILLMENT_EVENTS_QUEUE,
            queueOptions: fulfillmentEventsQueueOptions,
            persistent: true,
          },
        }),
      )
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter(), { logger: process.env.TEST_LOGS ? undefined : false });
    await app.init();
    worker = await startWorker();
  });

  afterAll(async () => {
    await worker?.close();
    await app.close(); // closes the orders pool too
    await proxy.close();
    await fulfillmentDb.$client.end();
  });

  const placeOrder = () =>
    app.inject({
      method: 'POST',
      url: '/orders',
      payload: {
        customerEmail: 'ada@example.com',
        shippingAddress: '1 Analytical Way, London',
        items: [{ sku: 'KB-01', quantity: 2 }],
      },
    });
  const shipmentCount = async () => (await fulfillmentDb.select({ orderId: shipments.orderId }).from(shipments)).length;

  it('places an order, and the fulfillment service ships it', async () => {
    const placed = await placeOrder();
    expect(placed.statusCode).toBe(201);
    const { id } = placed.json<{ id: string }>();

    const shipment = await eventually(async () => {
      const res = await app.inject({ method: 'GET', url: `/orders/${id}/shipment` });
      return res.statusCode === 200 && res.json();
    });
    expect(shipment).toMatchObject({ orderId: id, status: 'preparing', items: [{ sku: 'KB-01', quantity: 2 }] });
  });

  it('publishes nothing when the order rolls back', async () => {
    const before = await shipmentCount();
    const outbox = app.get(Outbox);
    const add = outbox.add.bind(outbox);
    vi.spyOn(outbox, 'add').mockImplementationOnce(async (tx, messages) => {
      await add(tx, messages); // the message is written...
      throw new Error('Connection terminated unexpectedly'); // ...then the transaction fails
    });

    expect((await placeOrder()).statusCode).toBe(500);
    expect(await app.get(OutboxRelay).stats()).toMatchObject({ pending: 0 });

    // The next order goes out alone: the rolled-back one never existed.
    expect((await placeOrder()).statusCode).toBe(201);
    await eventually(async () => (await shipmentCount()) === before + 1);
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    expect(await shipmentCount()).toBe(before + 1);
    expect(await ordersDb.$count(orders)).toBe(before + 1);
  });

  it('accepts orders while the broker is down, and publishes them once it is back', async () => {
    const before = await shipmentCount();
    await proxy.close();

    const placed = await placeOrder();
    expect(placed.statusCode).toBe(201);
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    expect(await shipmentCount()).toBe(before);
    expect(await app.get(OutboxRelay).stats()).toMatchObject({ pending: 1 });

    await proxy.open();
    await eventually(async () => (await shipmentCount()) === before + 1, 40_000);
    expect(await app.get(OutboxRelay).stats()).toMatchObject({ pending: 0, deadLetters: 0 });
  });

  it('answers 503 when the fulfillment service does not answer in time', async () => {
    const { id } = (await placeOrder()).json<{ id: string }>();
    await worker!.close();
    worker = undefined;

    const started = Date.now();
    const res = await app.inject({ method: 'GET', url: `/orders/${id}/shipment` });

    expect(res.statusCode).toBe(503);
    expect(Date.now() - started).toBeGreaterThanOrEqual(2_900); // the request's timeout
  });
});
```

Test مربوط به Rollback اجازه می‌دهد `outbox.add()`، Event را بنویسد و سپس Transaction را مانند قطع اتصال پایگاه‌داده با خطا مواجه می‌کند: سفارش و Event آن با هم ناپدید می‌شوند و سفارش بعدی تنها موردی است که ارسال می‌شود. Test قطعی، هنگامی که Broker در دسترس نیست سفارشی ثبت می‌کند، بررسی می‌کند که تا وقتی Event در Outbox منتظر است چیزی ارسال نشده، و پس از بازگشت Broker ارسال می‌شود.

یک بار پایگاه‌داده‌های Test و Virtual Host را بسازید، سپس هر دو فایل را اجرا کنید:

```bash
$ docker exec shop-db psql -U postgres -c "CREATE DATABASE orders_test" -c "CREATE DATABASE fulfillment_test"
$ docker exec rabbitmq rabbitmqctl add_vhost test
$ docker exec rabbitmq rabbitmqctl set_permissions -p test guest ".*" ".*" ".*"
$ export TEST_RABBITMQ_URL=amqp://guest:guest@localhost:5672/test
$ export TEST_ORDERS_DATABASE_URL=postgres://postgres:shop@localhost:5432/orders_test
$ export TEST_FULFILLMENT_DATABASE_URL=postgres://postgres:shop@localhost:5432/fulfillment_test
$ npm run test:e2e

 Test Files  2 passed (2)
      Tests  12 passed (12)
```

درج موجود در `createFor()` را با یک `SELECT` و به دنبال آن `INSERT` جایگزین کنید؛ نخستین Test شکست می‌خورد: این Test هر دو نسخهٔ Event را تا رسیدن هر دو نگه می‌دارد، همان‌طور که دو Instance آن‌ها را اجرا می‌کردند، و درج دوم قید Primary Key را نقض می‌کند. `@UseInterceptors(RmqAckInterceptor)` را حذف کنید؛ پیام نامعتبر هرگز به Dead-Letter نمی‌رود و تا توقف Worker به‌صورت تأییدنشده در آن باقی می‌ماند.

#### چک‌لیست Production

[چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT برای Service مربوط به orders نیز صدق می‌کند. برای Serviceها و Broker:

- **Migrationها را به‌عنوان یک مرحلهٔ انتشار اجرا کنید**، برای هر Service روی پایگاه‌دادهٔ اختصاصی خودش، و Migration مربوط به Outbox را با `npx @nestjs/outbox migrate` در پایگاه‌دادهٔ orders: با `NODE_ENV=production`، Outbox Store هنگام راه‌اندازی Migrate نمی‌کند.
- **RabbitMQ را به‌صورت یک Cluster سه‌گره‌ای اجرا کنید.** یک Quorum Queue پیام‌های خود را در اکثریت گره‌ها تکثیر می‌کند و هنگام از کار افتادن یک گره همچنان کار می‌کند. URL همهٔ گره‌ها را در `urls` به Serviceها بدهید تا هنگام از دسترس خارج شدن یک گره به گره دیگر متصل شوند.
- **به هر Service یک کاربر Broker اختصاصی بدهید.** کاربر `guest` موجود در Image رمز عبوری دارد که همه می‌دانند. به ازای هر Service یک کاربر با مجوز فقط روی Queueهای مورد استفادهٔ آن بسازید و در ارتباطات شبکه‌ای با `amqps://` متصل شوید.
- **روی Dead-Letter Queue هشدار تنظیم کنید.** هر پیام در `fulfillment.events.dead` یعنی سفارشی بدون مرسوله. روی طول آن هشدار بگذارید، Headerهای `x-error` و `x-death` را بخوانید و پس از رفع علت، پیام‌ها را برگردانید.
- **عمق Queue و تأخیر Outbox را زیر نظر بگیرید.** رشد `fulfillment.events` یعنی Workerها توان همگام شدن با بار را ندارند: Instance اضافه کنید. رشد `lagMs` از `OutboxRelay.stats()` یعنی Service مربوط به orders نمی‌تواند منتشر کند (بخش [اجرای چند Instance](/reliability/outbox#run-several-instances) را ببینید).
- **قراردادها را نسخه‌گذاری کنید.** حین Rolling Deploy، نسخه‌های قدیمی و جدید هر دو Service با هم پیام ردوبدل می‌کنند. Fieldهای جدید را اختیاری اضافه کنید، آن‌ها را تنها زمانی حذف کنید که همهٔ Producerها ارسال آن‌ها را متوقف کرده باشند و برای تغییر ناسازگار یک Topic جدید مانند `order.placed.v2` تعیین کنید.
- **مقدار `gracePeriod` را کمتر از Shutdown Timeout پلتفرم تنظیم کنید** و زمان اجرای Handlerها را کاملاً کمتر از آن نگه دارید.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط هر Service روی پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. با وجود [NestJS Observe](/observability/overview) در هر دو Service، RabbitMQ Transport شناسهٔ Trace را در Headerهای هر پیام حمل می‌کند، بنابراین `GET /orders/:id/shipment` و پاسخ Service مربوط به fulfillment به‌صورت یک Trace واحد نمایش داده می‌شوند (بخش [Distributed Tracing](/observability/distributed-tracing#distributed-tracing) را ببینید).

#### گام‌های بعدی

- ورود کاربران را اضافه کنید و به مشتریان تنها سفارش‌های خودشان را نشان دهید: [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts).
- مدیریت موجودی و پرداخت‌ها را به Service مربوط به orders اضافه کنید: [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend) و [پذیرش پرداخت‌ها با Webhookها](/tutorials/payments-webhooks).
- Eventها را با یک Exchange و `wildcards` به چند Service مسیریابی کنید، یا گزینه‌های پیام را با `RmqRecordBuilder` تنظیم کنید: [RabbitMQ](/microservices/rabbitmq).
- Eventها را به‌صورت درون‌فرایندی نیز همراه با Retryها و Dead Letterها در پایگاه‌دادهٔ خودتان پردازش کنید: [Outbox](/reliability/outbox#outbox).
- Payloadها را اعتبارسنجی کنید، از Handlerها محافظت کنید و خطاها را در یک Microservice نگاشت کنید: [Pipeها](/microservices/pipes)، [Guardها](/microservices/guards) و [Exception Filterها](/microservices/exception-filters).
