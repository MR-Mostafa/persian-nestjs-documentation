### پذیرش پرداخت‌ها با Webhookها در Node.js

پرداخت‌ها را در Node.js با NestJS بپذیرید: Webhookهای ارائه‌دهندهٔ پرداخت مانند Stripe، بررسی امضا، Idempotency Keyها و اعمال دقیقاً یک‌بارهٔ Eventها.

این آموزش پرداخت‌ها را به یک Backend فروشگاه اینترنتی اضافه می‌کند: API برای هر سفارش یک پرداخت در ارائه‌دهندهٔ پرداخت ایجاد می‌کند و سفارش تنها زمانی پرداخت‌شده محسوب می‌شود که Webhook امضاشدهٔ ارائه‌دهنده پرداخت را تأیید کند. بازگشت مرورگر از صفحهٔ پرداخت هرگز ملاک تأیید پرداخت نیست. این آموزش ادامهٔ [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend) است. دریافت پول کار ارائه‌دهنده است. کار API این است که آن را یک بار درخواست کند، تنها به چیزی اعتماد کند که ارائه‌دهنده امضا کرده است، و هر یک از Eventهای ارائه‌دهنده را دقیقاً یک بار اعمال کند، صرف‌نظر از اینکه با چه ترتیبی و چند بار برسند.

در پایان، این API کارهای زیر را انجام می‌دهد:

- از طریق یک Client دارای Type روی [`@nestjs/http-client`](/application/http-client) و با شناسهٔ سفارش به‌عنوان Idempotency Key ارائه‌دهنده، برای هر سفارش یک پرداخت در ارائه‌دهنده ایجاد می‌کند تا تلاش مجدد یا کلیک دوم هرگز پرداخت دومی نسازد.
- Webhookهای ارائه‌دهنده را با [`@nestjs/webhooks`](/http/webhooks) دریافت می‌کند، امضای آن‌ها را با استفاده از Raw Body بررسی می‌کند، موارد تکراری را بر اساس شناسهٔ Event کنار می‌گذارد و هر Webhook را در همان Transaction ثبت می‌کند که تغییر ناشی از آن را اعمال می‌کند.
- سفارش را با یک به‌روزرسانی شرطی از `placed` به `paid` منتقل می‌کند تا یک Event Replay شده، دیرهنگام یا خارج از ترتیب چیزی را تغییر ندهد و یک پرداخت هرگز سفارش لغوشده‌ای را برنگرداند.
- هنگام شکست پرداخت، سفارش را لغو می‌کند و موجودی آن را با منطق لغو آموزش فروشگاه اینترنتی برمی‌گرداند.
- `order.paid` را تنها پس از Commit شدن Transaction پرداخت، از طریق [Transactional Outbox](/reliability/outbox) اعلام می‌کند.
- این موارد را در Testهایی که Webhookها را همانند ارائه‌دهنده امضا می‌کنند، روی PostgreSQL اثبات می‌کند.

**چه چیزهایی شبیه‌سازی شده‌اند.** در این مثال از ارائه‌دهندهٔ پرداخت واقعی استفاده نمی‌شود و هیچ‌یک از کدهای این صفحه مبلغی از کارت برداشت نمی‌کنند. ارائه‌دهنده فرضی است: API آن شبیه Stripe طراحی شده است (یک `POST` با Bearer Key و یک Header `Idempotency-Key`) و Webhookهای آن از [Standard Webhooks](https://www.standardwebhooks.com) پیروی می‌کنند، یعنی طرحی که بسیاری از ارائه‌دهندگان از آن استفاده می‌کنند. وقتی API را امتحان می‌کنید، یک Script کوچک نقش ارائه‌دهنده را ایفا می‌کند و Testها خودشان Requestهای ارائه‌دهنده را امضا می‌کنند. بخش [انتقال به یک ارائه‌دهندهٔ واقعی](/tutorials/payments-webhooks#انتقال-به-یک-ارائهدهندهٔ-واقعی) مواردی را که برای یک ارائه‌دهندهٔ واقعی تغییر می‌کنند فهرست می‌کند.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| Endpointهای آموزش فروشگاه اینترنتی: `/auth/*`، `/me`، `/health/*`، `/products`، `/cart` و `/orders` | [شروع از Backend فروشگاه اینترنتی](/tutorials/payments-webhooks#شروع-از-backend-فروشگاه-اینترنتی) |
| `POST /orders/:id/payment` | [ایجاد پرداخت](/tutorials/payments-webhooks#ایجاد-پرداخت) |
| `POST /webhooks/payments` | [دریافت Webhookهای ارائه‌دهنده](/tutorials/payments-webhooks#دریافت-webhookهای-ارائهدهنده) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-payments-webhooks](https://github.com/nestjs/example-payments-webhooks) قرار دارد.

#### شروع از Backend فروشگاه اینترنتی

از کل برنامهٔ تکمیل‌شدهٔ [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend) شروع کنید: `src/`، `test/`، پوشهٔ `drizzle/` همراه با Migration آن و پایگاه‌داده‌اش. این آموزش چند فایل آن را تغییر می‌دهد و دومین Migration را اضافه می‌کند. سه پکیج جدید را نصب کنید:

```bash
$ npm i --save @nestjs/webhooks @nestjs/outbox @nestjs/http-client
```

- `@nestjs/webhooks`، Webhookهای ارائه‌دهنده را اعتبارسنجی می‌کند و مواردی را که قبلاً پردازش شده‌اند نادیده می‌گیرد.
- `@nestjs/outbox` فهرست Webhookهای پردازش‌شده (**Inbox** خود) را در پایگاه‌دادهٔ شما نگه می‌دارد و `order.paid` را پس از Commit ارسال می‌کند. `@nestjs/webhooks` حتی در برنامه‌ای که هیچ Webhook ارسال نمی‌کند، برای Inbox به آن نیاز دارد.
- `@nestjs/http-client`، API ارائه‌دهنده را فراخوانی می‌کند.

ارائه‌دهنده سه چیز به شما می‌دهد: URL مربوط به API خود، یک API Key و یک Secret امضای Webhook، که Standard Webhooks آن را به‌صورت `whsec_` و به دنبال آن base64 می‌نویسد. ارائه‌دهندهٔ ساختگی بخش [امتحان کنید](/tutorials/payments-webhooks#امتحان-کنید) هر کلیدی و Secret تولیدشدهٔ شما را می‌پذیرد. آن‌ها را به `.env` اضافه کنید:

```bash
PAYMENTS_API_URL=http://localhost:4000
PAYMENTS_API_KEY=sk_test_anything
# From the provider's dashboard. For the fake provider: echo "whsec_$(openssl rand -base64 32)"
PAYMENTS_WEBHOOK_SECRET=
```

Schema پیکربندی آن‌ها را هنگام راه‌اندازی بررسی می‌کند تا نبود Secret به‌جای شکست خوردن همهٔ Webhookها، برنامه را متوقف کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  // Signs the access tokens: at least 32 bytes.
  JWT_SECRET: z.string().min(32),
  // The browser origins allowed to call the API, comma-separated. None by default.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.url())),
  // The payment provider's API, and the key it gave you.
  PAYMENTS_API_URL: z.url(),
  PAYMENTS_API_KEY: z.string().min(1),
  // Verifies the provider's webhooks: whsec_ and base64, from the provider's dashboard.
  PAYMENTS_WEBHOOK_SECRET: z.string().startsWith('whsec_'),
  // "off" in tests, which run the outbox relay themselves.
  OUTBOX_RELAY: z.enum(['on', 'off']).default('on'),
});

export type Env = z.infer<typeof envSchema>;
```

متغیر `OUTBOX_RELAY` به Testها اجازه می‌دهد Relay مربوط به Outbox را خودشان اجرا کنند، همان‌طور که در بخش [Test کردن](/tutorials/payments-webhooks#test-کردن) انجام می‌شود.

#### ثبت پرداخت‌ها روی سفارش‌ها

به هر سفارش، وضعیت `paid` (میان `placed` و `shipped`) و همچنین شناسهٔ پرداخت ثبت‌شده نزد ارائه‌دهنده اضافه می‌شود. در `src/database/schema.ts`، جدول `orders` به شکل زیر درمی‌آید:

```typescript
@@filename(src/database/schema)
// ...
export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    // placed, then paid and shipped, or cancelled.
    status: text('status', { enum: ['placed', 'paid', 'shipped', 'cancelled'] }).notNull(),
    total: integer('total').notNull(),
    // The provider's id for the payment, set when it succeeds.
    paymentId: text('payment_id'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('orders_user_id_created_at_idx').on(table.userId, table.createdAt)],
);
// ...
```

وضعیت یک ستون `text` است که Drizzle برای مقادیر آن Type تعیین می‌کند، بنابراین وضعیت جدید نیازی به تغییر در پایگاه‌داده ندارد. Migration مربوط به افزودن ستون `payment_id` را بسازید و اعمال کنید:

```bash
$ npx drizzle-kit generate --name=payments
$ npx drizzle-kit migrate
```

Serviceهای زیر Transaction مربوط به Drizzle را به یکدیگر می‌دهند، بنابراین برای Type آن نامی تعیین کنید:

```typescript
@@filename(src/database/drizzle)
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** What `db.transaction()` hands its callback. */
export type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];
```

#### ایجاد پرداخت

API ارائه‌دهنده یک فراخوانی دارد که این فروشگاه به آن نیاز دارد: ایجاد یک پرداخت برای یک مبلغ، که شناسهٔ پرداخت و صفحهٔ پرداخت ارائه‌دهنده را برمی‌گرداند تا مشتری اطلاعات کارتش را آنجا وارد کند. فروشگاه هرگز اطلاعات کارت را نمی‌بیند. Typeهای داده‌های ارسالی ارائه‌دهنده در Responseهای API و Webhookهای آن:

```typescript
@@filename(src/payments/payment)
/** A payment, as the provider's API returns it. */
export interface Payment {
  id: string;
  /** In cents. */
  amount: number;
  currency: string;
  /** What the payment is for: the order's id. */
  reference: string;
  status: 'requires_payment' | 'succeeded' | 'failed';
  /** The provider's payment page, where the customer pays. */
  checkoutUrl: string;
}

/** The provider's webhook body: Standard Webhooks' `type`, `timestamp` and `data`. */
export interface PaymentEvent {
  type: 'payment.succeeded' | 'payment.failed';
  timestamp: string;
  data: Payment;
}
```

Client کلاس کوچکی است که یک [`HttpClient`](/application/http-client) اختصاصی با نام `payments` را در بر می‌گیرد:

```typescript
@@filename(src/payments/payments.client)
import { Injectable } from '@nestjs/common';
import { HttpClient, InjectHttpClient, toHttpException } from '@nestjs/http-client';
import type { Order } from '../database/schema.js';
import type { Payment } from './payment.js';

/** The payment provider's API: the one call this shop makes. */
@Injectable()
export class PaymentsClient {
  constructor(@InjectHttpClient('payments') private readonly http: HttpClient) {}

  /** The order's payment. Called again for the same order, it returns the same payment. */
  async createPayment(order: Pick<Order, 'id' | 'total'>): Promise<Payment> {
    try {
      const { data } = await this.http.post<Payment>('/v1/payments', {
        json: { amount: order.total, currency: 'usd', reference: order.id },
        // One key per order: a retry, or a second click, can't create a second payment.
        headers: { 'idempotency-key': order.id },
        // POST isn't retried by default; with the key, retrying is safe.
        retry: { methods: ['POST'] },
      });
      return data;
    } catch (error) {
      // 502 when the provider fails, 504 when it doesn't answer in time.
      throw toHttpException(error);
    }
  }
}
```

- **Idempotency Key برابر شناسهٔ سفارش است.** یک Timeout پس از ایجاد پرداخت توسط ارائه‌دهنده مانند خطا به نظر می‌رسد، بنابراین Client دوباره تلاش می‌کند و مشتری ممکن است دو بار روی «پرداخت» کلیک کند. با همان کلید، ارائه‌دهنده به‌جای ساخت پرداخت جدید، پرداختی را که قبلاً ساخته برمی‌گرداند. یک سفارش، یک پرداخت.
- **تلاش مجدد برای `POST` فعال است.** HTTP Client به‌طور پیش‌فرض `POST` را Retry نمی‌کند، زیرا تکرار آن می‌تواند دو بار مبلغ برداشت کند (بخش [Retryها](/application/http-client#retries) را ببینید). این کلید تکرار را ایمن می‌کند، بنابراین در این Request، Retry فعال شده است.
- **خطاها به 502 یا 504 تبدیل می‌شوند.** `toHttpException()` خطای ارائه‌دهنده را به‌جای `500` به `502 Bad Gateway` و کندی آن را به `504 Gateway Timeout` تبدیل و Log می‌کند (بخش [مدیریت خطاها](/application/http-client#مدیریت-خطاها) را ببینید).
- **`data` اعتبارسنجی نمی‌شود.** Type Argument، Response را توصیف می‌کند؛ هیچ چیزی آن را در زمان اجرا بررسی نمی‌کند. این برای API مستند یک ارائه‌دهنده که آن را با کلید خودتان فراخوانی می‌کنید قابل‌قبول است.

Service بررسی می‌کند که سفارش متعلق به مشتری و همچنان `placed` باشد، سپس از ارائه‌دهنده درخواست می‌کند:

```typescript
@@filename(src/payments/payments.service)
import { ConflictException, Injectable } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service.js';
import { PaymentsClient } from './payments.client.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly paymentsClient: PaymentsClient,
  ) {}

  /** Starts paying for the user's order: where to send the customer to pay. */
  async start(userId: string, orderId: string) {
    const order = await this.ordersService.findOne(userId, orderId);
    if (order.status !== 'placed') {
      throw new ConflictException(`Order is ${order.status}`);
    }
    // Outside any transaction: no database connection waits on the provider.
    const payment = await this.paymentsClient.createPayment(order);
    return { paymentId: payment.id, checkoutUrl: payment.checkoutUrl };
  }
}
```

فراخوانی ارائه‌دهنده خارج از هر Transaction پایگاه‌داده انجام می‌شود. اگر Transaction منتظر پاسخ API شرکت دیگری بماند، تا زمان دریافت پاسخ، یکی از اتصال‌های Pool و Row Lockهای خود را در اختیار نگه می‌دارد. خواندن و فراخوانی Atomic نیستند: مشتری می‌تواند میان این دو سفارش را لغو کند. این موضوع در اینجا بی‌خطر است، زیرا پرداخت تنها از طریق Webhook می‌تواند سفارش را تغییر دهد و Webhook وضعیت را دوباره در همان دستوری بررسی می‌کند که تغییر را اعمال می‌کند.

```typescript
@@filename(src/payments/payments.controller)
import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { PaymentsService } from './payments.service.js';

const orderId = { schema: z.uuid() };

@Controller('orders')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // The same order always gets the same payment, so this answers 200, new or not.
  @Can.Anyone()
  @Post(':id/payment')
  @HttpCode(200)
  start(@CurrentUser('id') userId: string, @Param('id', orderId) id: string) {
    return this.paymentsService.start(userId, id);
  }
}
```

Payments Module، Client را با URL مربوط به API، کلید به‌صورت Bearer Token و Timeout به ازای هر تلاش ثبت می‌کند. این Module، `OrdersModule` را Import می‌کند، پس `exports: [OrdersService]` را به آن Module اضافه کنید (نسخهٔ نهایی آن در بخش [اعلام سفارش‌های پرداخت‌شده پس از Commit](/tutorials/payments-webhooks#اعلام-سفارشهای-پرداختشده-پس-از-commit) آمده است):

```typescript
@@filename(src/payments/payments.module)
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpClientModule } from '@nestjs/http-client';
import type { Env } from '../config.js';
import { OrdersModule } from '../orders/orders.module.js';
import { PaymentWebhooksController } from './payment-webhooks.controller.js';
import { PaymentsClient } from './payments.client.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [
    OrdersModule,
    HttpClientModule.registerAsync({
      name: 'payments',
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        baseUrl: config.get('PAYMENTS_API_URL', { infer: true }),
        headers: { authorization: `Bearer ${config.get('PAYMENTS_API_KEY', { infer: true })}` },
        timeout: '10s',
      }),
    }),
  ],
  controllers: [PaymentsController, PaymentWebhooksController],
  providers: [PaymentsClient, PaymentsService],
})
export class PaymentsModule {}
```

استفاده از Idempotency Key در فراخوانی API ارائه‌دهنده، تلاش مجدد را ایمن می‌کند. مسیر `POST /orders/:id/payment` خود شما نیز برای تلاش مجدد ایمن است، زیرا فراخوانی دوم همان پرداخت را برمی‌گرداند. برای Routeهایی که فراخوانی دوم آن‌ها کاری را دوباره انجام می‌دهد، مانند Route مربوط به برداشت مستقیم از یک کارت ذخیره‌شده، به Idempotency Keyهای اختصاصی ارسالی از سمت Client نیاز است: [`@nestjs/idempotency`](/reliability/idempotency) Handler را یک بار به ازای هر `Idempotency-Key` اجرا می‌کند و به تلاش‌های مجدد با Response ذخیره‌شده پاسخ می‌دهد. این پکیج فقط قرارداد Store را ارائه می‌دهد. بنابراین در محیط Production باید Store را روی پایگاه‌دادهٔ خودتان پیاده‌سازی کنید، همان‌طور که بخش [ذخیرهٔ کلیدها در PostgreSQL](/reliability/idempotency#store-keys-in-postgresql) نشان می‌دهد.

#### دریافت Webhookهای ارائه‌دهنده

وقتی مشتری پرداخت را انجام داد یا کارت رد شد، ارائه‌دهنده یک Webhook ارسال می‌کند: یک `POST` امضاشده به URL ثبت‌شدهٔ شما در Dashboard آن، در اینجا `https://<your API>/webhooks/payments`. امضا یک HMAC از شناسهٔ Event، یک Timestamp و بدنه با Secret مشترک است. بررسی آن به بدنه دقیقاً همان‌گونه که امضا شده نیاز دارد، نه Object ساخته‌شده توسط Body Parser، بنابراین برنامه را با `rawBody: true` بسازید (بخش [Raw Body](/faq/raw-body) را ببینید):

```typescript
@@filename(src/main)
// ...
const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  // Webhooks are verified on the bytes the provider signed, not on a re-serialized body.
  rawBody: true,
  logger: new ConsoleLogger({
    // ...
  }),
});
// ...
```

Root Module، Outbox، Store آن و Webhooks Module را با ارائه‌دهنده به‌عنوان یک **Receiver** ثبت می‌کند:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { WebhooksModule } from '@nestjs/webhooks';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { CartModule } from './cart/cart.module.js';
import { HealthModule } from './health/health.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { ProductsModule } from './products/products.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'shop-api',
    }),
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          issuer: 'shop-api',
          audience: 'shop-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    // After AuthenticationModule: its guard reads the user that authentication sets.
    AuthorizationModule.forRoot(),
    ThrottlerModule.forRoot([
      // Per IP address, on every route.
      { name: 'default', ttl: minutes(1), limit: 100 },
      // Per email and IP address, wherever the request body names an account.
      {
        name: 'account',
        ttl: minutes(15),
        limit: 5,
        skipIf: (context) => !accountEmail(context.switchToHttp().getRequest()),
        getTracker: (req) => `${accountEmail(req)}|${normalizeIp(req.ip)}`,
      },
    ]),
    // Runs order.paid after the commit, and keeps the inbox that deduplicates webhooks.
    OutboxModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        relay: { enabled: config.get('OUTBOX_RELAY', { infer: true }) === 'on', pollInterval: '1s' },
      }),
    }),
    // Receives webhooks only: this shop sends none, so it needs no webhook store.
    WebhooksModule.forRootAsync({
      outgoing: false,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        receivers: {
          // The provider follows Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature.
          payments: { scheme: 'standard', secret: config.get('PAYMENTS_WEBHOOK_SECRET', { infer: true }) },
        },
      }),
    }),
    UsersModule,
    AuthModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    {
      // Outbox messages and the inbox, in the shop's database, in a schema of their own (nest_outbox).
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: NodePgDatabase, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
  ],
})
export class AppModule {}
```

- **`outgoing: false`.** `@nestjs/webhooks` می‌تواند Webhook نیز ارسال کند، همراه با Endpointها، تحویل‌ها و یک Store برای آن‌ها. این فروشگاه فقط آن‌ها را دریافت می‌کند، بنابراین به هیچ‌یک از آن‌ها نیاز ندارد.
- **نام Receiver** یعنی `payments` همان نامی است که Decorator مربوط به Route ذکر می‌کند. `scheme: 'standard'` سه Header با پیشوند `webhook-` را بررسی می‌کند، امضا را در زمان ثابت اعتبارسنجی می‌کند و مطمئن می‌شود Timestamp امضاشده حداکثر پنج دقیقه با زمان فعلی فاصله دارد تا جلوی Replay شدن یک Request ضبط‌شده در آینده گرفته شود.
- **`PostgresOutboxStore`**، Inbox و پیام‌های Outbox را در پایگاه‌دادهٔ فروشگاه و در یک Schema اختصاصی به نام `nest_outbox` نگه می‌دارد که هنگام راه‌اندازی برنامه در محیط توسعه و Testها خودش آن را می‌سازد و Migrate می‌کند. Migrationهای شما جدول‌های آن را نمی‌سازند (بخش [نگهداری پیام‌ها در پایگاه‌دادهٔ خودتان](/reliability/outbox#keep-messages-in-your-database) را ببینید).

Controller:

```typescript
@@filename(src/payments/payment-webhooks.controller)
import { Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { ApiSecurity } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { IncomingWebhook, VerifyWebhook } from '@nestjs/webhooks';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { z } from 'zod';
import { OrdersService } from '../orders/orders.service.js';
import type { PaymentEvent } from './payment.js';

const orderId = z.uuid();

// The signature authenticates the provider, not a token. And a provider
// delivers in bursts, from a few addresses: the per-IP limit would refuse them.
@Public()
@ApiSecurity({})
@SkipThrottle()
@Controller('webhooks/payments')
export class PaymentWebhooksController {
  private readonly logger = new Logger(PaymentWebhooksController.name);

  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly ordersService: OrdersService,
  ) {}

  @Post()
  @HttpCode(200)
  @VerifyWebhook('payments')
  async receive(@IncomingWebhook() webhook: IncomingWebhook<PaymentEvent>) {
    const { type, data: payment } = webhook.payload;
    if (!orderId.safeParse(payment.reference).success) {
      // Not a payment this shop created: answered 200, so the provider doesn't retry it.
      this.logger.warn(`Ignoring ${type} for ${payment.id}: its reference isn't an order id`);
      return;
    }
    // The event's id is recorded in the inbox in the same transaction as the order's
    // new status: a redelivery, even one racing this request, changes nothing.
    await this.db.transaction(async (tx) =>
      webhook.processInTransaction(tx, () => {
        switch (type) {
          case 'payment.succeeded':
            return this.ordersService.markPaid(tx, payment);
          case 'payment.failed':
            return this.ordersService.cancelUnpaid(tx, payment.reference);
          default:
            // Other types are recorded, and change nothing.
            return undefined;
        }
      }),
    );
  }
}
```

- **`@VerifyWebhook('payments')`** پیش از Handler اجرا می‌شود. اگر امضای Request با امضایی که با استفاده از Secret محاسبه می‌شود مطابقت نداشته باشد، پاسخ `401` برگردانده می‌شود و Handler هرگز اجرا نمی‌شود. پاسخ نمی‌گوید چه چیزی اشتباه بوده است: یک جاعل چیزی از آن نمی‌آموزد.
- **`@Public()` و `@SkipThrottle()`.** Global Guard آموزش JWT از ارائه‌دهنده Token می‌خواست و محدودیت به ازای هر IP آن موجی از تحویل‌ها را رد می‌کرد. خود امضا همان Authentication است.
- **`processInTransaction()`** بر اساس شناسهٔ Event از پردازش تکراری جلوگیری می‌کند. شناسهٔ Webhook را از طریق `tx` در Inbox ثبت می‌کند و سپس Callback را تنها در صورتی اجرا می‌کند که شناسه جدید باشد. ثبت شناسه و تغییر سفارش با هم Commit یا با هم Rollback می‌شوند. اگر Webhook دوباره تحویل داده شود، حتی اگر هنگام پردازش نسخهٔ اول به Instance دیگری برسد، شناسه از قبل ثبت شده است و چیزی تغییر نمی‌کند. Controller همچنان `200` پاسخ می‌دهد تا ارائه‌دهنده تلاش مجدد را متوقف کند.
- **`@HttpCode(200)`.** اگر ارائه‌دهنده پاسخی خارج از محدودهٔ `2xx` دریافت کند، تا چند روز ارسال Webhook را تکرار می‌کند. اگر Handler خطایی پرتاب کند، Transaction و همراه با آن ثبت شناسه در Inbox Rollback می‌شوند و تلاش مجدد ارائه‌دهنده شانس دیگری پیدا می‌کند.
- **Eventهایی که مربوط به یک سفارش نیستند نیز پاسخ می‌گیرند.** پرداختی که `reference` آن شناسهٔ سفارش نباشد (مثلاً از برنامهٔ دیگری روی همان حساب ارائه‌دهنده) Log می‌شود و پاسخ `200` می‌گیرد؛ اگر به مرحلهٔ بعد می‌رفت، مقایسهٔ `uuid` با `500` شکست می‌خورد و تا روزها دوباره تلاش می‌شد. نوع Event ناشناخته برای switch ثبت می‌شود و چیزی را تغییر نمی‌دهد.

#### علامت‌گذاری سفارش‌ها به‌عنوان پرداخت‌شده دقیقاً یک بار

Inbox تحویل مجدد همان Event را تشخیص می‌دهد، اما نمی‌تواند دو Event متفاوت دربارهٔ یک سفارش را شناسایی کند: یک `payment.succeeded` که پس از لغو توسط مشتری می‌رسد، یک `payment.failed` از تلاش قبلی که پس از موفقیت می‌رسد، یا ارائه‌دهنده‌ای که Event دومی برای همان پرداخت ارسال می‌کند. بنابراین تغییر سفارش نیز یک به‌روزرسانی شرطی است، مانند هر تغییر وضعیت دیگر در آموزش فروشگاه اینترنتی. در `OrdersService`، متد‌های `cancel()` و `ship()` تغییر می‌کنند، `markPaid()`، `cancelUnpaid()`، `cancelPlaced()` و `explainUnpaid()` جدید هستند و پاسخ 409 در `refuse()` اکنون وضعیت فعلی سفارش را هرچه باشد نشان می‌دهد، مثلاً `Order is placed`؛ متد‌های `checkout()`، `findMine()`، `findOne()` و `items()` بدون تغییر می‌مانند:

```typescript
@@filename(src/orders/orders.service)
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Outbox } from '@nestjs/outbox';
import { and, asc, desc, eq, gte, sql, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Transaction } from '../database/drizzle.js';
import { cartItems, orderItems, orders, products, type Order, type OrderItem } from '../database/schema.js';
import type { Payment } from '../payments/payment.js';

export type OrderWithItems = Order & { items: Omit<OrderItem, 'orderId'>[] };

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly outbox: Outbox<Transaction>,
  ) {}

  // ...

  /** The owner cancels an order that isn't paid yet, and its stock goes back. */
  cancel(userId: string, id: string): Promise<Order> {
    return this.db.transaction(async (tx) => {
      const order = await this.cancelPlaced(tx, and(eq(orders.id, id), eq(orders.userId, userId)));
      return order ?? this.refuse(tx, id, userId);
    });
  }

  /** The provider confirmed the payment. Runs in the webhook's transaction. */
  async markPaid(tx: Transaction, payment: Payment): Promise<Order | undefined> {
    // Conditional: only a placed order, for the amount it totals, becomes paid.
    // A replayed event, or one for a cancelled order, changes nothing.
    const [order] = await tx
      .update(orders)
      .set({ status: 'paid', paymentId: payment.id })
      .where(and(eq(orders.id, payment.reference), eq(orders.status, 'placed'), eq(orders.total, payment.amount)))
      .returning();
    if (!order) {
      await this.explainUnpaid(tx, payment);
      return undefined;
    }
    // Commits with the new status, or not at all: nothing hears of a payment that rolled back.
    await this.outbox.add(tx, {
      topic: 'order.paid',
      key: order.id,
      payload: { orderId: order.id, userId: order.userId, total: order.total, paymentId: payment.id },
    });
    return order;
  }

  /** The provider says the payment failed: the order is cancelled and its stock goes back. */
  cancelUnpaid(tx: Transaction, orderId: string): Promise<Order | undefined> {
    return this.cancelPlaced(tx, eq(orders.id, orderId));
  }

  /** Staff ship a paid order. */
  async ship(id: string): Promise<Order> {
    const [order] = await this.db
      .update(orders)
      .set({ status: 'shipped' })
      .where(and(eq(orders.id, id), eq(orders.status, 'paid')))
      .returning();
    return order ?? this.refuse(this.db, id);
  }

  /** Cancels the order if it's still placed, and puts its stock back, in the caller's transaction. */
  private async cancelPlaced(tx: Transaction, where: SQL | undefined): Promise<Order | undefined> {
    // Conditional: of a cancel and a payment racing for the same order, one wins.
    const [order] = await tx
      .update(orders)
      .set({ status: 'cancelled' })
      .where(and(where, eq(orders.status, 'placed')))
      .returning();
    if (!order) {
      return undefined;
    }
    for (const { productId, quantity } of await this.items(tx, order.id)) {
      await tx
        .update(products)
        .set({ stock: sql`${products.stock} + ${quantity}` })
        .where(eq(products.id, productId));
    }
    return order;
  }

  /** Logs why a payment changed nothing, unless it's a second event for the same payment. */
  private async explainUnpaid(tx: Transaction, payment: Payment): Promise<void> {
    const [order] = await tx
      .select({ status: orders.status, total: orders.total, paymentId: orders.paymentId })
      .from(orders)
      .where(eq(orders.id, payment.reference));
    if (order?.paymentId === payment.id) {
      return;
    }
    // A payment for a cancelled order, or for the wrong amount: the money has to go back.
    this.logger.warn(
      `Payment ${payment.id} of ${payment.amount} for order ${payment.reference} changed nothing ` +
        `(order ${order ? `${order.status}, total ${order.total}` : 'not found'}): refund it`,
    );
  }

  // ...

  /** Why a conditional update changed nothing: 404 if the order isn't there (or isn't theirs), 409 otherwise. */
  private async refuse(db: Pick<NodePgDatabase, 'select'>, id: string, userId?: string): Promise<never> {
    const [order] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(and(eq(orders.id, id), userId ? eq(orders.userId, userId) : undefined));
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    throw new ConflictException(`Order is ${order.status}`);
  }
}
```

- **`markPaid()` یک `UPDATE` واحد است** که بند `WHERE` آن ایجاب می‌کند سفارش در وضعیت `placed` و پرداخت برابر مبلغ کل آن باشد. سفارش لغوشده، لغوشده می‌ماند، سفارش پرداخت‌شده، پرداخت‌شده می‌ماند و پرداخت با مبلغ نادرست هیچ سفارشی را تسویه نمی‌کند. پیش از این به‌روزرسانی، سفارش جداگانه خوانده نمی‌شود، بنابراین درخواست لغو نمی‌تواند بین بررسی و نوشتن اجرا شود.
- **لغو مشتری و پرداخت ارائه‌دهنده روی همان ردیف با هم رقابت می‌کنند** و هر دو مشروط به `placed` هستند. PostgreSQL ردیف را برای نخستین `UPDATE` Lock می‌کند؛ دومی منتظر می‌ماند، سپس می‌بیند سفارش دیگر `placed` نیست و چیزی را تغییر نمی‌دهد. دقیقاً یکی برنده می‌شود و موجودی تنها در صورتی برمی‌گردد که لغو برنده شده باشد.
- **پرداختی که چیزی را تغییر ندهد خطا نیست.** Handler به‌طور عادی برمی‌گردد، Event ثبت می‌شود و ارائه‌دهنده `200` خود را می‌گیرد. پاسخ `409` باعث می‌شد ارائه‌دهنده تا روزها یک Event غیرقابل‌اعمال را دوباره امتحان کند. با این حال پول جابه‌جا شده است: `explainUnpaid()` هشداری برای بازپرداخت آن Log می‌کند، مگر اینکه سفارش از قبل با همین پرداخت تسویه شده باشد.
- **`payment.failed` سفارش را لغو می‌کند**. منطق لغو همان منطق آموزش فروشگاه اینترنتی است که اکنون در `cancelPlaced()` قرار دارد و هم لغو مشتری و هم Webhook آن را در Transaction اختصاصی خود اجرا می‌کنند: سفارش تنها تا زمانی که `placed` باشد لغو می‌شود و موجودی آن در همان Transaction برمی‌گردد. سبد خرید مشتری از زمان تسویه‌حساب خالی شده است، بنابراین برای تلاش مجدد دوباره تسویه‌حساب می‌کند.
- **مشتریان تنها سفارش‌هایی را لغو می‌کنند که پرداخت نشده‌اند.** لغو یک سفارش پرداخت‌شده به معنای بازپرداخت از طریق ارائه‌دهنده است که این آموزش از آن صرف‌نظر کرده است. کارکنان نیز اکنون تنها سفارش‌های `paid` را ارسال می‌کنند: ارسال یک سفارش `placed` پاسخ 409 با متن `Order is placed` می‌گیرد.

#### اعلام سفارش‌های پرداخت‌شده پس از Commit

بخش‌های دیگر فروشگاه به یک پرداخت واکنش نشان می‌دهند: ایمیل تأیید، انبار، حسابداری. ارسال پیام به این بخش‌ها از درون Handler مربوط به Webhook همان مشکلی را دارد که [فصل Outbox](/reliability/outbox) توضیح می‌دهد: اگر پیش از Commit ارسال شوند، پرداختی را اعلام می‌کنند که Transaction آن ممکن است همچنان Rollback شود؛ اگر پس از آن ارسال شوند، در صورت توقف فرایند در میانه از دست می‌روند. `markPaid()` یک پیام `order.paid` را از طریق `tx` به Outbox اضافه می‌کند تا پیام همراه با وضعیت جدید سفارش Commit شود و Relay آن را پس از Commit همراه با تلاش‌های مجدد تحویل دهد. Handler آن، به‌عنوان جایگزینی برای ایمیل تأیید:

```typescript
@@filename(src/orders/order-paid.handler)
import { Injectable, Logger } from '@nestjs/common';
import { OnOutboxMessage } from '@nestjs/outbox';

export interface OrderPaid {
  orderId: string;
  userId: string;
  total: number;
  paymentId: string;
}

/** Runs after the payment's transaction commits: a stand-in for the confirmation email. */
@Injectable()
export class OrderPaidHandler {
  private readonly logger = new Logger(OrderPaidHandler.name);

  // The consumer's inbox skips a message it has already handled.
  @OnOutboxMessage('order.paid', { consumer: 'order-paid-confirmation' })
  confirm({ orderId, total }: OrderPaid) {
    this.logger.log(`Order ${orderId} paid (${total} cents): sending the confirmation`);
  }
}
```

`consumer` آن Inbox اختصاصی خودش را دارد، بنابراین پیامی که Relay دو بار تحویل دهد یک بار پردازش می‌شود (بخش [پردازش order.placed به‌صورت درون‌فرایندی](/reliability/outbox#handle-orderplaced-in-process) را ببینید). Handler روی Providerها شناسایی می‌شود، بنابراین `OrdersModule` آن را ثبت می‌کند و `OrdersService` را برای Payments Module Export می‌کند:

```typescript
@@filename(src/orders/orders.module)
import { Module } from '@nestjs/common';
import { OrderPaidHandler } from './order-paid.handler.js';
import { OrderPolicy } from './order.policy.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrderPolicy, OrderPaidHandler],
  exports: [OrdersService],
})
export class OrdersModule {}
```

#### امتحان کنید

ارائه‌دهندهٔ ساختگی یک Script با نام `scripts/fake-payments-provider.ts` است. این Script پرداخت‌ها را یک بار به ازای هر Idempotency Key ایجاد می‌کند، در حافظه نگه می‌دارد و نقش صفحهٔ پرداخت ارائه‌دهنده را بازی می‌کند: یک `POST` به `checkoutUrl` یک پرداخت به معنای پرداخت مشتری است و `?outcome=failed` به معنای کارت ردشده. سپس Event را دقیقاً مطابق مشخصات Standard Webhooks با همان Secret امضا می‌کند و به فروشگاه می‌فرستد. همچنین می‌تواند یک Event را با همان شناسه دوباره تحویل دهد، همان‌طور که ارائه‌دهنده وقتی به‌موقع `2xx` نگیرد انجام می‌دهد:

```typescript
@@filename(scripts/fake-payments-provider)
/**
 * A stand-in for the payment provider, for trying the shop on your machine. It is not a
 * provider: it charges nothing, and it keeps its payments in memory.
 *
 *   POST /v1/payments                          creates a payment, once per Idempotency-Key
 *   POST /checkout/:paymentId?outcome=failed   the customer pays (or the card is declined)
 *   POST /events/:eventId/resend               delivers an event again, with the same id
 *
 * Its webhooks are signed the way Standard Webhooks specifies, with PAYMENTS_WEBHOOK_SECRET,
 * and posted to WEBHOOK_URL (default http://localhost:3000/webhooks/payments).
 */
import { createHmac, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

const port = Number(process.env.PROVIDER_PORT ?? 4000);
const webhookUrl = process.env.WEBHOOK_URL ?? 'http://localhost:3000/webhooks/payments';
const secret = process.env.PAYMENTS_WEBHOOK_SECRET ?? '';
if (!secret.startsWith('whsec_')) {
  throw new Error('Set PAYMENTS_WEBHOOK_SECRET to the secret the shop was started with');
}
// The key is the base64 after the whsec_ prefix.
const key = Buffer.from(secret.slice('whsec_'.length), 'base64');

const payments = new Map<string, Record<string, unknown>>(); // by idempotency key
const events = new Map<string, string>(); // event id to body

/** Signs and posts an event, as the provider would: HMAC-SHA256 of `id.timestamp.body`. */
async function deliver(id: string, body: string): Promise<number> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': `v1,${signature}`,
    },
    body,
  });
  return response.status;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<[number, unknown]> {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  const [, first, id, action] = url.pathname.split('/');

  if (req.method === 'POST' && url.pathname === '/v1/payments') {
    const idempotencyKey = req.headers['idempotency-key'];
    if (typeof idempotencyKey !== 'string' || !req.headers.authorization?.startsWith('Bearer ')) {
      return [400, { error: 'An API key and an Idempotency-Key are required' }];
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    // The same key returns the payment it created the first time.
    if (!payments.has(idempotencyKey)) {
      const paymentId = `pay_${randomUUID().slice(0, 8)}`;
      const checkoutUrl = `http://localhost:${port}/checkout/${paymentId}`;
      payments.set(idempotencyKey, { id: paymentId, ...JSON.parse(body), status: 'requires_payment', checkoutUrl });
    }
    return [200, payments.get(idempotencyKey)];
  }

  if (req.method === 'POST' && first === 'checkout') {
    const payment = [...payments.values()].find((p) => p.id === id);
    if (!payment) {
      return [404, { error: 'No such payment' }];
    }
    payment.status = url.searchParams.get('outcome') === 'failed' ? 'failed' : 'succeeded';
    const eventId = `evt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
    const body = JSON.stringify({ type: `payment.${payment.status}`, timestamp: new Date().toISOString(), data: payment });
    events.set(eventId, body);
    return [200, { event: eventId, type: `payment.${payment.status}`, delivered: await deliver(eventId, body) }];
  }

  if (req.method === 'POST' && first === 'events' && action === 'resend') {
    const body = events.get(id);
    return body ? [200, { event: id, delivered: await deliver(id, body) }] : [404, { error: 'No such event' }];
  }
  return [404, { error: 'Not found' }];
}

createServer((req, res) => {
  handle(req, res).then(
    ([status, body]) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body)),
    (error) => res.writeHead(500).end(String(error)),
  );
}).listen(port, () => console.log(`Fake payment provider on http://localhost:${port}`));
```

Node.js فایل TypeScript را مستقیماً اجرا می‌کند (نسخهٔ 22.18 یا بالاتر). گزینهٔ `--env-file`، Secret فروشگاه را در اختیار آن می‌گذارد. این Script خارج از `src/` قرار دارد، بنابراین `nest build` آن را کنار می‌گذارد:

```bash
$ node --env-file=.env scripts/fake-payments-provider.ts
Fake payment provider on http://localhost:4000
```

فروشگاه را در Terminal دیگری با `npm run start` اجرا کنید. هنگام راه‌اندازی، Store مربوط به Outbox، Schema خود را می‌سازد:

```bash
LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
```

مانند آموزش فروشگاه اینترنتی، به‌عنوان Ada و Sam وارد شوید (Sam جزو کارکنان است)، یک صفحه‌کلید به کاتالوگ اضافه کنید و برای دو عدد از آن سفارش ثبت کنید (Tokenها و بدنه‌ها اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ SAM="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ curl localhost:3000/products -H "$SAM" --json '{"name":"Mechanical keyboard","description":"Hot-swappable switches","price":12900,"stock":5}'
{"id":"dd947855-c8cd-4321-bec7-eb66d8f5f9c2","name":"Mechanical keyboard",...,"stock":5,...}
$ curl -X PUT localhost:3000/cart/items/dd947855-c8cd-4321-bec7-eb66d8f5f9c2 -H "$ADA" --json '{"quantity":2}'
$ curl -X POST localhost:3000/orders -H "$ADA"
{"id":"2145ea60-1156-47f1-b304-ffaa33582c34","userId":"884ebd52-aec8-4eec-b7db-6a3bb7623f36","status":"placed","total":25800,"paymentId":null,"createdAt":"2026-11-19T22:38:15.908Z","items":[...]}
```

پرداخت را درخواست کنید. فراخوانی دوم، مانند تلاش مجدد پس از Timeout، همان پرداخت را برمی‌گرداند زیرا ارائه‌دهنده همان Idempotency Key را دریافت کرده است. کارکنان هنوز نمی‌توانند سفارش را ارسال کنند، زیرا پرداخت نشده است:

```bash
$ curl -X POST localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34/payment -H "$ADA"
{"paymentId":"pay_27a152e7","checkoutUrl":"http://localhost:4000/checkout/pay_27a152e7"}
$ curl -X POST localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34/payment -H "$ADA"
{"paymentId":"pay_27a152e7","checkoutUrl":"http://localhost:4000/checkout/pay_27a152e7"}
$ curl -X POST localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34/ship -H "$SAM"
{"message":"Order is placed","error":"Conflict","statusCode":409}
```

مشتری در صفحهٔ ارائه‌دهنده پرداخت می‌کند. ارائه‌دهندهٔ ساختگی در پاسخ، Event ارسالی و وضعیتی را که فروشگاه برگردانده است نشان می‌دهد. سفارش پرداخت شده است، بنابراین کارکنان می‌توانند آن را ارسال کنند و تأییدیه پس از Commit ارسال شده است:

```bash
$ curl -X POST localhost:4000/checkout/pay_27a152e7
{"event":"evt_a194bac0079a448a","type":"payment.succeeded","delivered":200}
$ curl localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34 -H "$ADA"
{"id":"2145ea60-1156-47f1-b304-ffaa33582c34",...,"status":"paid","total":25800,"paymentId":"pay_27a152e7",...}
$ curl -X POST localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34/ship -H "$SAM"
{"id":"2145ea60-1156-47f1-b304-ffaa33582c34",...,"status":"shipped","total":25800,"paymentId":"pay_27a152e7",...}
```

Log برنامه ارسال شدن تأییدیه را نشان می‌دهد:

```bash
LOG [OrderPaidHandler] Order 2145ea60-1156-47f1-b304-ffaa33582c34 paid (25800 cents): sending the confirmation
```

ارائه‌دهنده Event را دوباره تحویل می‌دهد: فروشگاه پاسخ `200` می‌دهد و هیچ چیز تغییر نمی‌کند. Request امضاشده با هر چیزی جز Secret پاسخ `401` می‌گیرد:

```bash
$ curl -X POST localhost:4000/events/evt_a194bac0079a448a/resend
{"event":"evt_a194bac0079a448a","delivered":200}
$ curl localhost:3000/orders/2145ea60-1156-47f1-b304-ffaa33582c34 -H "$ADA"
{"id":"2145ea60-1156-47f1-b304-ffaa33582c34",...,"status":"shipped",...}
$ curl -i localhost:3000/webhooks/payments -H 'webhook-id: evt_forged' -H "webhook-timestamp: $(date +%s)" -H 'webhook-signature: v1,Zm9yZ2Vk' \
    --json '{"type":"payment.succeeded","timestamp":"2026-11-19T22:30:00.000Z","data":{"id":"pay_forged","amount":25800,...}}'
HTTP/1.1 401 Unauthorized
{"message":"Webhook signature verification failed","error":"Unauthorized","statusCode":401}
```

کارت ردشده سفارش را لغو می‌کند و موجودی آن را برمی‌گرداند: پس از سفارش اول سه صفحه‌کلید باقی مانده بود، سفارش دوم یکی برداشت و رد شدن کارت آن را برگرداند. اگر مشتری سپس در صفحهٔ ارائه‌دهنده دوباره تلاش کند و پرداخت موفق شود، `payment.succeeded` دیرهنگام سفارش را برنمی‌گرداند و فروشگاه بازپرداختی را که باید انجام دهد Log می‌کند:

```bash
$ curl -X PUT localhost:3000/cart/items/dd947855-c8cd-4321-bec7-eb66d8f5f9c2 -H "$ADA" --json '{"quantity":1}'
$ curl -X POST localhost:3000/orders -H "$ADA"
{"id":"20b90e94-af9e-4d41-8bca-e3449dc13deb",...,"status":"placed","total":12900,...}
$ curl -X POST localhost:3000/orders/20b90e94-af9e-4d41-8bca-e3449dc13deb/payment -H "$ADA"
{"paymentId":"pay_07c5a5e9","checkoutUrl":"http://localhost:4000/checkout/pay_07c5a5e9"}
$ curl -X POST "localhost:4000/checkout/pay_07c5a5e9?outcome=failed"
{"event":"evt_464c1af968bd4fc8","type":"payment.failed","delivered":200}
$ curl localhost:3000/orders/20b90e94-af9e-4d41-8bca-e3449dc13deb -H "$ADA"
{"id":"20b90e94-af9e-4d41-8bca-e3449dc13deb",...,"status":"cancelled","total":12900,"paymentId":null,...}
$ curl localhost:3000/products/dd947855-c8cd-4321-bec7-eb66d8f5f9c2
{"id":"dd947855-c8cd-4321-bec7-eb66d8f5f9c2","name":"Mechanical keyboard",...,"stock":3,...}
$ curl -X POST localhost:4000/checkout/pay_07c5a5e9
{"event":"evt_95f96f70f1e1419c","type":"payment.succeeded","delivered":200}
$ curl localhost:3000/orders/20b90e94-af9e-4d41-8bca-e3449dc13deb -H "$ADA"
{"id":"20b90e94-af9e-4d41-8bca-e3449dc13deb",...,"status":"cancelled","total":12900,"paymentId":null,...}
```

Log موفقیت دیرهنگام را برای بازپرداخت علامت‌گذاری می‌کند و سفارش لغوشده باقی می‌ماند:

```bash
WARN [OrdersService] Payment pay_07c5a5e9 of 12900 for order 20b90e94-af9e-4d41-8bca-e3449dc13deb changed nothing (order cancelled, total 12900): refund it
```

ارائه‌دهندهٔ ساختگی را متوقف کنید؛ درخواست پرداخت پس از شکست سه تلاش Client، پاسخ `502` می‌گیرد و دلیل آن در Log ثبت می‌شود، نه در Response:

```bash
$ curl -X PUT localhost:3000/cart/items/dd947855-c8cd-4321-bec7-eb66d8f5f9c2 -H "$ADA" --json '{"quantity":1}'
$ curl -X POST localhost:3000/orders -H "$ADA"
{"id":"f43ba16e-fd3e-4f4e-ba12-bcff19c3c3bb",...,"status":"placed","total":12900,...}
$ curl -X POST localhost:3000/orders/f43ba16e-fd3e-4f4e-ba12-bcff19c3c3bb/payment -H "$ADA"
{"message":"Bad Gateway","statusCode":502}
```

Log دلیل انصراف Client را نشان می‌دهد:

```bash
ERROR [HttpClient] POST http://localhost:4000/v1/payments failed: ECONNREFUSED; answering 502 Bad Gateway
```

#### Test کردن

Testها نقش ارائه‌دهنده را بازی می‌کنند: هر Webhook را با `signWebhook()` از `@nestjs/webhooks/testing` امضا می‌کنند که بدنه و Headerهای یک فرستندهٔ Standard Webhooks را با Secret موجود در برنامه تولید می‌کند. API ارائه‌دهنده یک `fetch` از نوع Stub است، بنابراین Testها بررسی می‌کنند فروشگاه چه چیزی ارسال می‌کند و فروشگاه هرگز به شبکه متصل نمی‌شود. مانند آموزش فروشگاه اینترنتی، آن‌ها روی یک PostgreSQL Server واقعی و از طریق Pool اجرا می‌شوند، زیرا دو نسخه از یک Event و لغو مشتری تنها آنجا واقعاً با هم رقابت می‌کنند. تنظیمات پرداخت را به محیط اجرای Testها اضافه کنید:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    env: {
      DATABASE_URL: 'postgres://unused-in-tests',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
      // Never called: the tests stub fetch.
      PAYMENTS_API_URL: 'https://payments.invalid',
      PAYMENTS_API_KEY: 'test-only-key',
      PAYMENTS_WEBHOOK_SECRET: 'whsec_dGVzdC1vbmx5LXdlYmhvb2stc2VjcmV0LTMyLWJ5dGVz',
      // The tests run the outbox relay themselves.
      OUTBOX_RELAY: 'off',
    },
  },
});
```

Testها، Idempotency Key، از دسترس خارج بودن ارائه‌دهنده، Webhookهای امضاشده و جعلی، موارد تکراری روی دو Instance، مبالغ اشتباه و رقابت پرداخت با لغو را پوشش می‌دهند:

```typescript
@@filename(test/payments.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { OutboxRelay } from '@nestjs/outbox';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { signWebhook } from '@nestjs/webhooks/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { orders, products, users } from '../src/database/schema.js';
import { OrderPaidHandler } from '../src/orders/order-paid.handler.js';
import { OrdersService } from '../src/orders/orders.service.js';
import type { PaymentEvent } from '../src/payments/payment.js';

// A real PostgreSQL with a pool, so a redelivery and a cancel really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Payments (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  // The provider's API: every call the shop makes to it lands here.
  const fetch = vi.fn<typeof globalThis.fetch>();
  let app: NestNodeApplication;
  let other: NestNodeApplication; // a second instance of the API, on a pool of its own
  let relay: OutboxRelay;

  async function createApp(database: NodePgDatabase) {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(database) // the outbox's store runs on it too
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    return moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter(), { rawBody: true }).init();
  }

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, products, refresh_tokens CASCADE`);
    vi.stubGlobal('fetch', fetch);
    app = await createApp(db);
    other = await createApp(drizzle({ client: new Pool({ connectionString: url, max: 10 }) }));
    relay = app.get(OutboxRelay);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await other.close();
    await app.close(); // closes the pools too
  });

  let clients = 0;

  async function signUp(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      remoteAddress: `10.0.1.${++clients}`,
    });
    return { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
  }

  /** A placed order for 2 of a product with 5 in stock. */
  async function placeOrder() {
    const [product] = await db.insert(products).values({ name: 'Keycaps', description: '', price: 9900, stock: 5 }).returning();
    const headers = await signUp(`buyer-${crypto.randomUUID()}@example.com`);
    await app.inject({ method: 'PUT', url: `/cart/items/${product.id}`, headers, payload: { quantity: 2 } });
    const order = (await app.inject({ method: 'POST', url: '/orders', headers })).json<{ id: string; total: number }>();
    return { ...order, productId: product.id, headers };
  }

  /** The request the provider sends: Standard Webhooks, signed with the shared secret. */
  function event(type: PaymentEvent['type'], order: { id: string; total: number }, secret = process.env.PAYMENTS_WEBHOOK_SECRET!) {
    const data = {
      id: `pay_${order.id.slice(0, 8)}`,
      amount: order.total,
      currency: 'usd',
      reference: order.id,
      status: type === 'payment.succeeded' ? 'succeeded' : 'failed',
      checkoutUrl: 'https://payments.invalid/checkout',
    };
    return signWebhook({ scheme: 'standard', secret, payload: { type, timestamp: new Date().toISOString(), data } });
  }

  const deliver = ({ headers, body }: { headers: Record<string, string>; body: string }, to = app) =>
    to.inject({ method: 'POST', url: '/webhooks/payments', headers, payload: body });

  const statusOf = async (id: string) =>
    (await db.select({ status: orders.status }).from(orders).where(eq(orders.id, id)))[0].status;
  const stockOf = async (id: string) =>
    (await db.select({ stock: products.stock }).from(products).where(eq(products.id, id)))[0].stock;

  it('creates the payment with the order id as the idempotency key, retries included', async () => {
    const order = await placeOrder();
    const payment = { id: 'pay_1', checkoutUrl: 'https://payments.invalid/checkout/pay_1' };
    fetch
      .mockReset()
      .mockResolvedValueOnce(new Response(null, { status: 503 })) // the provider hiccups: retried
      .mockResolvedValueOnce(Response.json(payment))
      .mockResolvedValueOnce(Response.json(payment));

    const first = await app.inject({ method: 'POST', url: `/orders/${order.id}/payment`, headers: order.headers });
    const second = await app.inject({ method: 'POST', url: `/orders/${order.id}/payment`, headers: order.headers });

    expect(first.json()).toEqual({ paymentId: 'pay_1', checkoutUrl: payment.checkoutUrl });
    expect(second.json()).toEqual(first.json());
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const [input, init] of fetch.mock.calls) {
      expect(String(input)).toBe('https://payments.invalid/v1/payments');
      expect(new Headers(init?.headers).get('idempotency-key')).toBe(order.id);
      expect(JSON.parse(String(init?.body))).toEqual({ amount: order.total, currency: 'usd', reference: order.id });
    }
  });

  it('answers 502 when the provider is down', async () => {
    const order = await placeOrder();
    fetch.mockReset().mockRejectedValue(new TypeError('fetch failed'));

    const res = await app.inject({ method: 'POST', url: `/orders/${order.id}/payment`, headers: order.headers });

    expect(res.statusCode).toBe(502);
  });

  it('marks the order paid when a signed payment.succeeded arrives', async () => {
    const order = await placeOrder();
    const confirm = vi.spyOn(app.get(OrderPaidHandler), 'confirm');

    const res = await deliver(event('payment.succeeded', order));

    expect(res.statusCode).toBe(200);
    expect(await statusOf(order.id)).toBe('paid');
    await relay.runOnce(); // order.paid goes out after the commit
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ orderId: order.id }), expect.anything());
  });

  it('rejects a webhook that the provider did not sign', async () => {
    const order = await placeOrder();

    const res = await deliver(event('payment.succeeded', order, 'whsec_c29tZW9uZS1lbHNlcy1zZWNyZXQtb2YtMzItYnl0ZXM='));

    expect(res.statusCode).toBe(401);
    expect(await statusOf(order.id)).toBe('placed');
  });

  it('processes an event once, even when two instances receive it at the same time', async () => {
    const order = await placeOrder();
    const confirm = vi.spyOn(app.get(OrderPaidHandler), 'confirm').mockClear();
    const markPaid = [app, other].map((instance) => vi.spyOn(instance.get(OrdersService), 'markPaid'));
    const paid = event('payment.succeeded', order);

    const results = await Promise.all([deliver(paid, app), deliver(paid, other)]);

    expect(results.map((res) => res.statusCode)).toEqual([200, 200]);
    expect(await statusOf(order.id)).toBe('paid');
    // The inbox record, in the order's transaction, stopped the other copy.
    expect(markPaid[0].mock.calls.length + markPaid[1].mock.calls.length).toBe(1);
    await relay.runOnce();
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('pays nothing for the wrong amount, or for a payment that is not for an order', async () => {
    const order = await placeOrder();

    const wrongAmount = await deliver(event('payment.succeeded', { ...order, total: order.total - 1 }));
    const notAnOrder = await deliver(event('payment.succeeded', { ...order, id: 'invoice-2041' }));

    expect([wrongAmount.statusCode, notAnOrder.statusCode]).toEqual([200, 200]);
    expect(await statusOf(order.id)).toBe('placed');
  });

  it('never brings a cancelled order back', async () => {
    const order = await placeOrder();
    await app.inject({ method: 'POST', url: `/orders/${order.id}/cancel`, headers: order.headers });

    const res = await deliver(event('payment.succeeded', order));

    expect(res.statusCode).toBe(200); // a retry couldn't change anything: no point in one
    expect(await statusOf(order.id)).toBe('cancelled');
    expect(await stockOf(order.productId)).toBe(5);
  });

  it('cancels the order and puts its stock back when the payment fails', async () => {
    const order = await placeOrder();
    expect(await stockOf(order.productId)).toBe(3);

    await deliver(event('payment.failed', order));

    expect(await statusOf(order.id)).toBe('cancelled');
    expect(await stockOf(order.productId)).toBe(5);
  });

  it('lets a payment or a cancel win, never both', async () => {
    const order = await placeOrder();

    await Promise.all([
      deliver(event('payment.succeeded', order)),
      app.inject({ method: 'POST', url: `/orders/${order.id}/cancel`, headers: order.headers }),
    ]);

    const status = await statusOf(order.id);
    expect(['paid', 'cancelled']).toContain(status);
    expect(await stockOf(order.productId)).toBe(status === 'paid' ? 3 : 5);
  });
});
```

- **هر Event یک شناسهٔ جدید می‌گیرد.** `signWebhook()` در هر فراخوانی یکی می‌سازد. Inbox در `nest_outbox` قرار دارد که `TRUNCATE` جدول‌های فروشگاه آن را خالی نمی‌کند، بنابراین یک شناسهٔ ثابت در اجرای اول موفق می‌شد و در تمام اجراهای بعدی به‌عنوان تکراری نادیده گرفته می‌شد.
- **پاسخ 401 از بررسی امضا می‌آید.** همان Request با Secret درست در Test قبلی پاسخ `200` می‌گیرد، بنابراین Route آن را به‌خاطر نبود Token رد نمی‌کند.
- **Relay زمانی اجرا می‌شود که Test بگوید.** با `OUTBOX_RELAY=off`، `relay.runOnce()` پیام‌های `order.paid` Commit شده را تحویل می‌دهد و Spy تعداد فراخوانی‌های Handler را می‌شمارد.
- **دو Instance از API** دقیقاً هم‌زمان همان Request امضاشده را دریافت می‌کنند، هر یک روی Pool اختصاصی خود، همانند دو Pod پشت یک Load Balancer. یکی شناسه را ثبت می‌کند و سفارش را پرداخت‌شده می‌کند؛ عملیات درج در Inbox در Instance دیگر منتظر آن Transaction می‌ماند، سپس شناسه را پیدا می‌کند و `markPaid()` در مجموع تنها یک بار اجرا می‌شود.
- **API ارائه‌دهنده یک بار 503 پاسخ می‌دهد.** Client درخواست `POST` را با همان Idempotency Key دوباره امتحان می‌کند و مشتری پرداخت را دریافت می‌کند: سه فراخوانی به ارائه‌دهنده برای دو Request، هر سه با شناسهٔ سفارش به‌عنوان کلید.

آن‌ها را همراه با Testهای آموزش فروشگاه اینترنتی، یکی پس از دیگری، اجرا کنید زیرا جدول‌های یکسانی را خالی می‌کنند:

```bash
$ TEST_DATABASE_URL=postgres://postgres:shop@localhost:5432/shop_test npm run test:e2e -- --no-file-parallelism

 Test Files  3 passed (3)
      Tests  18 passed (18)
```

عبارت `eq(orders.status, 'placed')` را از `markPaid()` حذف کنید؛ Testهای «never brings a cancelled order back» و «lets a payment or a cancel win, never both» شکست می‌خورند: پرداخت دیرهنگام سفارش لغوشده را دوباره فعال می‌کند، در حالی که کالاهای آن به موجودی برگشته‌اند. `markPaid()` را مستقیماً و بدون عبور از `processInTransaction()` فراخوانی کنید؛ Test دو Instance شکست می‌خورد: هر دو Instance آن را اجرا می‌کنند.

#### انتقال به یک ارائه‌دهندهٔ واقعی

آنچه این آموزش شبیه‌سازی می‌کند و آنچه یک ارائه‌دهندهٔ واقعی تغییر می‌دهد:

- **API.** متد `PaymentsClient.createPayment()` را با فراخوانی ایجاد پرداخت ارائه‌دهندهٔ خود (یا SDK آن) جایگزین کنید و شناسهٔ سفارش را به‌عنوان Idempotency Key آن نگه دارید. ارائه‌دهندگان کلیدها را برای مدت محدودی نگه می‌دارند و برخی کلید استفاده‌شده با Parameterهای متفاوت را رد می‌کنند: رفتار ارائه‌دهندهٔ خود را بررسی کنید. پیش از استفاده از کلیدهای واقعی، این فراخوانی را در حالت Test ارائه‌دهنده و با کلیدهای Test آن اجرا کنید.
- **Webhookها.** برای ارائه‌دهنده‌ای که از Standard Webhooks پیروی می‌کند، Receiver بدون تغییر می‌ماند: تنها Secret، Type مربوط به Payload و نام Eventهای آن تغییر می‌کنند. Stripe با طرح اختصاصی خودش امضا می‌کند که همان Module آن را با `scheme: 'stripe'` و بدون `header` اعتبارسنجی می‌کند؛ در این حالت شناسهٔ Event برابر `id` موجود در Payload است (بخش [دریافت Webhookهای شبیه Stripe از شرکت حمل‌ونقل](/http/webhooks#receive-the-carriers-stripe-like-webhooks) را ببینید). Eventهای ارائه‌دهنده را در Controller به `markPaid()` و `cancelUnpaid()` نگاشت کنید.
- **URL.** نشانی `https://<your API>/webhooks/payments` را در Dashboard ارائه‌دهنده ثبت کنید. روی دستگاه خودتان، ابزار خط فرمان ارائه‌دهنده یا یک Tunnel، Webhookهای آن را به `localhost` Forward می‌کند.

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/ecommerce-backend#production-checklist) آموزش فروشگاه اینترنتی اینجا هم صدق می‌کند. به‌طور خاص برای پرداخت‌ها:

- **تنها به Webhook اعتماد کنید.** بازگشت مرورگر از صفحهٔ ارائه‌دهنده هیچ چیز را ثابت نمی‌کند: هر کسی می‌تواند آن URL را باز کند. سفارش زمانی پرداخت‌شده است که `payment.succeeded` امضاشده برسد، و صفحهٔ موفقیت وضعیت سفارش را می‌خواند.
- **`rawBody: true` را حفظ کنید و Secret را در Secret Store پلتفرم خود نگه دارید.** هنگام Rotate کردن Secret توسط ارائه‌دهنده، هر دو را به‌صورت یک آرایه در گزینهٔ `secret` به Receiver بدهید: همهٔ آن‌ها امتحان می‌شوند.
- **اگر پرداخت وضعیت سفارش را تغییر نداده است، مبلغ آن را برگردانید.** پرداختی برای یک سفارش لغوشده با `refund it` Log می‌شود. برای آن هشدار، Alert تنظیم کنید، یا از درون Handler از طریق API ارائه‌دهنده و با کلیدگذاری بر اساس شناسهٔ پرداخت، بازپرداخت انجام دهید.
- **سفارش‌های پرداخت‌نشده را منقضی کنید.** موجودی کالاهای هر سفارش ثبت‌شده تا زمان پرداخت یا لغو آن سفارش در حالت رزرو می‌ماند. مواردی را که مثلاً یک ساعت پرداخت‌نشده مانده‌اند از طریق یک [Cron Job](/application/task-scheduling#cron-jobهای-declarative) لغو کنید؛ این Job برای هر سفارش `cancelUnpaid()` را اجرا می‌کند و خودش تحت یک [Lock](/reliability/locks) اجرا می‌شود تا فقط یک Instance آن را اجرا کند.
- **Migrationهای Outbox را پیش از Deploy اعمال کنید**، با `npx @nestjs/outbox migrate` در کنار `npx drizzle-kit migrate`. با `NODE_ENV=production`، Store هنگام راه‌اندازی Migrate نمی‌کند.
- **رکوردهای قدیمی Inbox را پاک کنید**. در یک Cron Job از `OutboxInbox.prune()` استفاده کنید و مدت نگهداری رکوردها را بیشتر از دورهٔ تلاش مجدد ارائه‌دهنده در نظر بگیرید (Stripe تا سه روز دوباره تلاش می‌کند). تحویل مجددی که پس از پاک شدن شناسه‌اش برسد دوباره Handler را اجرا می‌کند و تنها به‌روزرسانی شرطی جلوی آن را می‌گیرد.
- **Handler را کوتاه نگه دارید.** ارائه‌دهنده منتظر پاسخ می‌ماند و دچار Timeout می‌شود. هر کار کندی باید در یک Outbox Handler و پس از Commit انجام شود.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. سپس ارائه‌دهنده را در Traceهای خود ببینید: [NestJS Observe](/observability/overview) هر Request را همراه با یک Trace از Spanهای آن ثبت می‌کند و فراخوانی API ارائه‌دهنده به‌صورت یک Request خروجی زیر متد فراخوانی‌کننده نمایش داده می‌شود، بنابراین یک ارائه‌دهندهٔ کند در Trace مربوط به `POST /orders/:id/payment` دیده می‌شود (بخش [Queryها، فراخوانی‌های خروجی و Requestهای ثبت‌شده](/observability/dashboard#queries-outbound-calls-and-captured-requests) را ببینید).

#### گام‌های بعدی

- امکان بازپرداخت مبلغ سفارش‌های پرداخت‌شده و لغو این سفارش‌ها همراه با بازپرداخت را فراهم کنید: یک فراخوانی دیگر در `PaymentsClient` با شناسهٔ پرداخت در Idempotency Key آن، و یک Event `payment.refunded` در Controller.
- ایمیل تأیید را واقعاً از Handler مربوط به `order.paid` ارسال کنید: [ایمیل](/application/mail).
- هنگام پرداخت شدن یک سفارش، با Webhookهای امضاشدهٔ اختصاصی خودتان به شرکا اطلاع دهید: [Webhookها](/http/webhooks#webhookها).
- سایر Endpointها را با Idempotency Keyها برای تلاش مجدد ایمن کنید: [Idempotency Keyها](/reliability/idempotency).
- فرایند پرداخت را در محیط Production، Request به Request مشاهده کنید: [Observability](/observability/overview).
