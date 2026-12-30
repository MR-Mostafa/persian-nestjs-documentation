### Idempotency Keyها

پکیج `@nestjs/idempotency` امکان تلاش مجدد ایمن را برای Routeها، GraphQL Mutationها و Message Handlerها فراهم می‌کند. به‌ازای هر `Idempotency-Key`، Handler فقط یک بار اجرا می‌شود و در تلاش‌های بعدی همان نتیجه برمی‌گردد.

یکی از مشتریان فروشگاه آنلاین غذا و لوازم گربه در قطار است و با اپلیکیشن فروشگاه روی گوشی خود هزینهٔ غذای خشک سالمون و خاک گربه را می‌پردازد. اپلیکیشن، Request `POST /orders/ord_1001/pay` را ارسال می‌کند. Server از طریق ارائه‌دهندهٔ پرداخت مبلغ را از کارت کسر می‌کند، اما پاسخ هرگز به گوشی نمی‌رسد. اپلیکیشن نمی‌تواند تشخیص دهد که Request به Server نرسیده یا Response به گوشی نرسیده است؛ بنابراین دوباره تلاش می‌کند. بدون محافظت، این تلاش مجدد به یکی از دو شکل زیر به خطا می‌رود:

- Request دوم پس از پایان Request نخست می‌رسد. سفارش از پیش `paid` شده است؛ بنابراین مشتری برای پرداختی که با موفقیت انجام شده پیام خطا می‌گیرد.
- Request دوم زمانی می‌رسد که Request نخست هنوز منتظر پاسخ ارائه‌دهندهٔ پرداخت است. هر دو Request از بررسی «آیا سفارش هنوز در وضعیت pending است؟» عبور می‌کنند و مبلغ دو بار از کارت کسر می‌شود.

یک **Idempotency Key** هر دو مشکل را حل می‌کند. Client برای هر بار اقدام به پرداخت یک کلید یکتا تولید می‌کند و آن را در Header `Idempotency-Key` با هر تلاش مجدد ارسال می‌کند. Server به‌ازای هر کلید، Handler را یک بار اجرا می‌کند، نتیجه را ذخیره می‌کند و به تمام تلاش‌های مجدد با همان نتیجه پاسخ می‌دهد. `@nestjs/idempotency` این سازوکار را برای HTTP Routeها، GraphQL Mutationها و Microservice Handlerها تنها با یک Decorator یعنی `@Idempotent()` پیاده‌سازی می‌کند. رفتار HTTP آن از [پیش‌نویس Header Idempotency-Key در IETF](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) پیروی می‌کند.

در این آموزش، Endpoint پرداخت را Idempotent می‌کنید، اپلیکیشن موبایل را طوری پیاده‌سازی می‌کنید که بتواند به‌صورت ایمن دوباره تلاش کند، کلیدها را به PostgreSQL (یا Redis) منتقل می‌کنید، رسیدهای ذخیره‌شده را رمزنگاری می‌کنید، از GraphQL Mutation محافظت می‌کنید و از پردازش تکراری Eventهای `order.paid` در Service ارسال جلوگیری می‌کنید.

#### پیش‌نیازها

این آموزش از API سفارش‌های فروشگاه آغاز می‌شود که از پیش موارد زیر را دارد:

- یک `OrdersModule` با `OrdersService` و `OrdersController`. هر `Order` دارای `id`، `userId`، `items`، `total` به سنت و `status` با مقادیر `'pending'`، `'paid'`، `'shipped'` یا `'refunded'` است.
- یک `PaymentProviderClient` که SDK ارائه‌دهندهٔ پرداخت را Wrap می‌کند. هنگامی که کارت رد شود یک `HttpException` با کد 402 و هنگامی که ارائه‌دهنده از دسترس خارج باشد یک `ServiceUnavailableException` (503) پرتاب می‌کند.
- یک `AuthGuard` که Bearer Token را اعتبارسنجی کرده و `req.user` را تنظیم می‌کند (بخش [Authentication](/security/authentication#authentication) را ببینید)، و یک Parameter Decorator به نام `@CurrentUser()` که آن را می‌خواند.
- یک `ValidationPipe` سراسری و یک TCP Client برای Service ارسال که با نام `SHIPPING_SERVICE` ثبت شده است.
- داده‌های آن از طریق Drizzle در PostgreSQL ذخیره می‌شوند و پایگاه‌داده توسط `@nestjs/drizzle` ثبت شده است (بخش [Drizzle](/data/drizzle) را ببینید). از TypeORM استفاده می‌کنید؟ بخش [ذخیره‌سازی کلیدها در PostgreSQL](/reliability/idempotency#ذخیرهسازی-کلیدها-در-postgresql) با پیاده‌سازی Store برای TypeORM پایان می‌یابد.

باید از متد زیر محافظت کنیم:

```typescript
@@filename(orders/orders.service)
async pay(orderId: string, user: User, dto: PayOrderDto): Promise<PaymentReceipt> {
  const order = this.ordersRepository.findOwned(orderId, user.id);
  if (order.status !== 'pending') {
    throw new ConflictException(`Order ${order.id} is already ${order.status}`);
  }
  const charge = await this.paymentProviderClient.charge({
    amount: order.total,
    paymentMethod: dto.paymentMethod,
    reference: order.id,
  });
  this.ordersRepository.markPaid(order.id);
  this.shipping.emit('order.paid', {
    eventId: `order-paid:${order.id}`,
    orderId: order.id,
  });

  return {
    orderId: order.id,
    receiptId: charge.id,
    amount: charge.amount,
    cardLast4: charge.cardLast4,
    paidAt: charge.createdAt,
  };
}
```

بررسی وضعیت به‌تنهایی نمی‌تواند از دو بار کسر شدن مبلغ جلوگیری کند: اگر دو Request هم‌زمان برسند، پیش از آنکه حتی یکی از آن‌ها به `markPaid()` برسد، هر دو وضعیت `pending` را می‌بینند.

پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/idempotency
```

#### Idempotent کردن Endpoint پرداخت

`IdempotencyModule` را یک بار در Root Module ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import type { User } from './orders/order.js';
import { OrdersModule } from './orders/orders.module.js';

@Module({
  imports: [
    IdempotencyModule.forRoot({
      // Runs after guards, so req.user is set. Keys never collide across users.
      scope: (req: { user?: User }) => req.user?.id,
    }),
    OrdersModule,
  ],
})
export class AppModule {}
```

این Module سراسری است و یک Interceptor در سطح کل برنامه ثبت می‌کند که برای Handlerهایی که با `@Idempotent()` علامت‌گذاری نشده‌اند کاری انجام نمی‌دهد؛ بنابراین رفتار هیچ Route دیگری تغییر نمی‌کند.

گزینهٔ `scope` به کلیدهای هر کاربر فضای نام اختصاصی خودش را می‌دهد. بدون آن، تمام Clientها یک فضای نام مشترک دارند و کلیدی که یک کاربر انتخاب می‌کند می‌تواند رسید کاربر دیگری را Replay کند. با وجود آن، آلیس و باب هر دو می‌توانند `Idempotency-Key: 1` بفرستند بدون اینکه هرگز نتایج یکدیگر را ببینند. ازآنجاکه Guardها پیش از Interceptorها اجرا می‌شوند، هنگام اجرای `scope` مقدار `req.user` از پیش تنظیم شده است و یک Request احراز هویت‌نشده پیش از آنکه بتواند کلیدی مصرف کند رد می‌شود. اگر کاربری پس از ورود به سیستم یک Handler دارای `@Idempotent()` بدون `scope` را فراخوانی کند، Module یک بار به‌ازای هر Handler هشدار Log می‌کند. در مواردی که یک فضای نام مشترک عمدی است (مانند یک Webhook کلیدگذاری‌شده با شناسه‌های Event ارائه‌دهنده)، مقدار `scope: false` را تنظیم کنید.

اکنون Handler را علامت‌گذاری کنید:

```typescript
@@filename(orders/orders.controller)
import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { Idempotent } from '@nestjs/idempotency';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { PayOrderDto } from './dto/pay-order.dto.js';
import type { User } from './order.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post(':id/pay')
  @Idempotent({ required: true })
  pay(
    @Param('id') id: string,
    @Body() dto: PayOrderDto,
    @CurrentUser() user: User,
  ) {
    return this.ordersService.pay(id, user, dto);
  }
}
```

گزینهٔ `required: true` هر Request بدون کلید را پیش از اجرای Handler با خطای 400 و کد `IDEMPOTENCY_KEY_REQUIRED` رد می‌کند. تکرار پرداخت بدون کلید ایمن نیست. بهتر است چنین پرداختی را رد کنید تا خطر کسر مجدد مبلغ از کارت پیش نیاید.

برای یک Request دارای کلید، مراحل زیر رخ می‌دهد:

1. Interceptor یک **Fingerprint** از Request محاسبه می‌کند: یک Hash از نوع SHA-256 از Scope، متد، URL (شامل شناسهٔ سفارش) و Body، با کلیدهای مرتب‌شده در اشیا.
2. به‌صورت Atomic روی **کلید Record** یعنی `<scope>:<key>` (برای مثال `usr_alice:5e0f6d0e-…`) یک Lock می‌گیرد. اگر Record از پیش وجود داشته باشد، Handler اجرا نمی‌شود (جدول زیر را ببینید). در طول اجرای Handler، Interceptor پیوسته Lock را تمدید می‌کند تا یک Handler کند هرگز آن را به یک تلاش مجدد واگذار نکند.
3. Handler اجرا می‌شود. پس از پایان آن، Lock به یک Record تکمیل‌شده تبدیل می‌شود که Response را نگه می‌دارد: Status Code، Body و Headerهای یک فهرست مجاز کوتاه (`Location`، `Content-Type`، `Content-Language`، `Content-Location`، `ETag` و `Last-Modified`) در صورت تنظیم شدن توسط Handler یا Middleware. این Headerها Body ذخیره‌شده را توصیف می‌کنند؛ بنابراین تلاش مجددی که با `Accept-Language` متفاوت ارسال شود همچنان `Content-Language` مربوط به Body ذخیره‌شده را می‌گیرد. Cookieها و Headerهای مربوط به CORS و Rate Limiting متعلق به Request اصلی هستند و هرگز Replay نمی‌شوند.

هر Request بعدی با همان کلید یکی از پاسخ‌های زیر را دریافت می‌کند:

| وضعیت                                  | پاسخ                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| Request نخست هنوز در حال اجرا است       | 409 `IDEMPOTENCY_KEY_IN_USE`، به‌همراه Header `Retry-After`                             |
| Request نخست کامل شده است              | Status و Body ذخیره‌شده، به‌علاوهٔ `Idempotent-Replayed: true`. Handler اجرا نمی‌شود.   |
| همان کلید، اما با Body یا URL متفاوت   | 422 `IDEMPOTENCY_KEY_REUSED`                                                            |

خطاها نیز قابل ذخیره‌سازی هستند. بخش [تنظیم TTLها و مدیریت خطا](/reliability/idempotency#تنظیم-ttlها-و-مدیریت-خطا) توضیح می‌دهد کدام خطاها ذخیره می‌شوند.

ازآنجاکه Interceptor سراسری است، بیرون از Interceptorهای Controllerها و Handlerهای شما اجرا می‌شود. Body ذخیره‌شده دقیقاً همان چیزی است که Client پس از اجرای Serializerها و سایر Interceptorها دریافت کرده است و در یک Replay هیچ‌یک از آن‌ها اجرا نمی‌شود. Pipeها درون آن اجرا می‌شوند؛ بنابراین خطای 400 از `ValidationPipe` مانند هر خطای Client دیگری ذخیره می‌شود. سایر Interceptorهای سراسری موضوع متفاوتی هستند، همان‌طور که چک‌لیست Production توضیح می‌دهد.

تا زمانی که [کلیدها را در PostgreSQL ذخیره کنید](/reliability/idempotency#store-keys-in-postgresql)، Recordها در حافظه و در `InMemoryIdempotencyStore` پیش‌فرض نگهداری می‌شوند. این وضعیت برای یک نمونهٔ منفرد در محیط توسعه مناسب است، اما هر نمونه از API Recordهای اختصاصی خودش را دارد و این Recordها با راه‌اندازی مجدد از بین می‌روند. هنگامی که `NODE_ENV` برابر `production` باشد، برنامه با این پیکربندی راه‌اندازی نمی‌شود و خطایی می‌دهد که نحوهٔ ثبت یک Store را توضیح می‌دهد.

#### ارسال کلیدها از اپلیکیشن موبایل

Server فقط در صورتی می‌تواند Requestهای تکراری را تشخیص دهد که Client هر بار آن‌ها را به یک شکل بفرستد. اپلیکیشن از دو قاعده پیروی می‌کند:

- کلید را زمانی می‌سازد که مشتری روی **Pay** ضربه بزند، نه به‌ازای هر Request. تمام تلاش‌های مجدد آن پرداخت همان کلید را ارسال می‌کنند، حتی اگر اپلیکیشن بسته و دوباره باز شود؛ بنابراین کلید همراه با پرداخت در انتظار ذخیره می‌شود.
- کلید جدید را تنها برای یک تصمیم تازه از سوی مشتری می‌سازد، مانند انتخاب کارت دیگر پس از رد شدن پرداخت. ارسال یک کلید قدیمی با Body متفاوت خطای 422 می‌دهد.

```typescript
@@filename(mobile/pay-order)
export interface Receipt {
  orderId: string;
  receiptId: string;
  amount: number;
  cardLast4: string;
  paidAt: string;
}

export interface PendingPayment {
  orderId: string;
  paymentMethod: string;
  idempotencyKey: string;
}

export class PaymentError extends Error {
  constructor(
    readonly status: number,
    readonly body: { code?: string; message?: string },
  ) {
    super(body.message ?? `Payment failed with status ${status}`);
  }
}

// Call when the customer taps "Pay", and save the result with the order
// (for example in AsyncStorage). Retries, even after an app restart, reuse it.
export function startPayment(orderId: string, paymentMethod: string): PendingPayment {
  return { orderId, paymentMethod, idempotencyKey: crypto.randomUUID() };
}

export async function payOrder(
  apiUrl: string,
  token: string,
  payment: PendingPayment,
  maxAttempts = 5,
): Promise<Receipt> {
  for (let attempt = 1; ; attempt++) {
    const backoff = 250 * 2 ** (attempt - 1);
    let res: Response;
    try {
      res = await fetch(`${apiUrl}/orders/${payment.orderId}/pay`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': payment.idempotencyKey,
        },
        body: JSON.stringify({ paymentMethod: payment.paymentMethod }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      // No response: the card may or may not have been charged. Same key, try again.
      if (attempt >= maxAttempts) {
        throw err;
      }
      await sleep(backoff);
      continue;
    }
    if (res.ok) {
      return res.json(); // the first result, even if Idempotent-Replayed: true
    }
    const body = await res.json().catch(() => ({})); // a proxy's 502 page isn't JSON
    const retryable =
      res.status >= 500 || // the server released the key
      res.status === 429 ||
      body.code === 'IDEMPOTENCY_KEY_IN_USE'; // the first attempt is still running
    if (!retryable || attempt >= maxAttempts) {
      throw new PaymentError(res.status, body);
    }
    const retryAfter = Number(res.headers.get('Retry-After'));
    await sleep(retryAfter > 0 ? retryAfter * 1000 : backoff);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
```

متد `crypto.randomUUID()` در مرورگرها و Node.js در دسترس است. در React Native از یک کتابخانهٔ UUID مانند `randomUUID()` در `expo-crypto` استفاده کنید.

پاسخ‌هایی که اپلیکیشن ممکن است دریافت کند و معنای آن‌ها برای تلاش مجدد عبارت‌اند از:

| پاسخ                                                          | معنا                                                                     | تلاش مجدد با همان کلید؟                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------- |
| بدون پاسخ (خطای شبکه، Timeout)                                | ممکن است مبلغ از کارت کسر شده یا نشده باشد                               | بله                                               |
| 2xx                                                           | انجام شد. با `Idempotent-Replayed: true`، نتیجهٔ تلاش نخست است           | خیر، رسید را نشان دهید                            |
| 409 با کد `IDEMPOTENCY_KEY_IN_USE`                            | تلاش نخست هنوز در حال اجرا است                                            | بله، پس از `Retry-After` ثانیه                    |
| 5xx                                                           | تلاش شکست خورد و Server کلید را آزاد کرد                                 | بله، با Backoff                                   |
| 429                                                           | پیش از اجرای Handler Rate Limiting اعمال شده است                           | بله، پس از `Retry-After` ثانیه                    |
| 422 `IDEMPOTENCY_KEY_REUSED`                                  | یک Bug: کلید برای Request متفاوتی دوباره استفاده شده است                 | خیر                                               |
| هر 4xx دیگر: 400، 402 (ردشده)، 404، 409 (از پیش پرداخت‌شده)   | قطعی است. هر تلاش مجدد با این کلید همان پاسخ را می‌گیرد                  | خیر. خطا را نشان دهید؛ تلاش جدید کلید جدید می‌گیرد |

مقدار `code` را بررسی کنید، نه فقط Status را. کد 409 می‌تواند به این معنا نیز باشد که سفارش از پیش پرداخت شده است و آن پاسخ قطعی است.

#### ذخیره‌سازی کلیدها در PostgreSQL

Store درون‌حافظه‌ای در محیط Production کافی نیست. Recordهای آن هر زمان Process متوقف شود (در هر Deploy یا جایگزینی Container) ناپدید می‌شوند؛ بنابراین تلاش مجددی که پس از آن برسد پرداخت را دوباره اجرا می‌کند. علاوه‌بر این، به‌محض اجرای API روی بیش از یک نمونه، تلاش مجددی که به نمونهٔ دیگر برسد Record را پیدا نمی‌کند و دو نمونه می‌توانند هر دو Lock را بگیرند. Recordها به یک Store مشترک نیاز دارند که بتواند عمل «ایجاد در صورت نبودن» را به‌صورت Atomic انجام دهد.

`@nestjs/idempotency` چنین Store مشترکی ارائه نمی‌کند؛ بلکه قرارداد یعنی Interface `IdempotencyStore` را تعریف می‌کند و شما آن را در یک Provider در برنامهٔ خود با پایگاه‌داده یا Redis Client موجود پیاده‌سازی می‌کنید. این Interface چهار متد دارد که هر کدام ابتدا کلید Record و یک Owner دریافت می‌کنند و مدت‌زمان‌ها برحسب میلی‌ثانیه و به‌صورت عدد صحیح ارسال می‌شوند:

- `acquire(key, owner, fingerprint, lockTtl)` Lock را ایجاد می‌کند یا Record موجود (در حال اجرا یا تکمیل‌شده همراه با Response آن) را برمی‌گرداند. باید Atomic باشد: از میان هر تعداد فراخوانی هم‌روند برای یک کلید آزاد، فقط یکی می‌تواند Lock را بگیرد.
- `complete(key, owner, response, ttl)` در صورتی که `owner` همچنان دارندهٔ Lock باشد، آن را به یک Record تکمیل‌شده تبدیل می‌کند.
- `release(key, owner)` در صورتی که `owner` همچنان دارندهٔ Lock باشد، آن را حذف می‌کند تا یک تلاش مجدد بتواند Handler را دوباره اجرا کند.
- `extend(key, owner, lockTtl)` در صورتی که `owner` همچنان دارندهٔ Lock باشد، زمان انقضای Lock را به اندازهٔ `lockTtl` از لحظهٔ فعلی تعیین می‌کند. Interceptor در طول اجرای Handler و ذخیره‌سازی نتیجهٔ آن، هر `lockTtl / 3` یک بار این متد را فراخوانی می‌کند.

مقدار `owner` یک شناسهٔ تصادفی برای هر تلاش است که به آن Fencing Token می‌گویند. اگر یک تلاش از تمدید Lock خود باز بماند (برای مثال نمونهٔ آن متوقف شود) و یک تلاش مجدد پس از `lockTtl` کلید را تصاحب کند، فراخوانی‌های `extend()`، `complete()` یا `release()` از تلاش قدیمی به‌جای بازنویسی Record تلاش مجدد کاری انجام نمی‌دهند. بنابراین بررسی شرط «آیا `owner` همچنان دارندهٔ Lock است؟» باید در همان عملیات Atomic نوشتن انجام شود: اگر این شرط را ابتدا با یک عملیات خواندن جداگانه بررسی کنید، ممکن است در فاصلهٔ خواندن و نوشتن، تلاش دیگری Lock را بگیرد.

در این بخش، این Store دو بار نشان داده شده است: ابتدا با Drizzle (مسیر اصلی این آموزش) و سپس زیر عنوان «با TypeORM» در پایان بخش، همان Store برای برنامه‌ای که ORM آن TypeORM است. یکی از این دو را انتخاب کنید.

فروشگاه داده‌های خود را با Drizzle در PostgreSQL نگه می‌دارد؛ بنابراین در Schema مربوط به Drizzle جدولی برای Recordها در نظر می‌گیریم:

```typescript
@@filename(database/schema)
import type { IdempotencyStoredPayload } from '@nestjs/idempotency';
import { bigint, index, json, pgTable, text } from 'drizzle-orm/pg-core';

/** One row per idempotency record: an in-flight lock, or a completed response. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    // SHA-256 of the record key: keys can be longer than an index entry allows.
    keyHash: text('key_hash').primaryKey(),
    key: text('key').notNull(),
    fingerprint: text('fingerprint').notNull(),
    // The attempt holding the lock; null once the record is completed.
    owner: text('owner'),
    // null while in flight. json, not jsonb: jsonb rejects "\u0000" in strings.
    response: json('response').$type<IdempotencyStoredPayload>(),
    // Epoch milliseconds.
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idempotency_keys_expires_at_idx').on(table.expiresAt)],
);
```

کلید اصلی یک Hash از نوع SHA-256 از کلید Record است، زیرا کلیدهای Record (شامل Scope، کلید Client و در GraphQL مسیر Field) می‌توانند طولانی‌تر از حد مجاز PostgreSQL برای یک ورودی Index باشند. ستون Response از نوع `json` است نه `jsonb`، زیرا `jsonb` نویسهٔ `\u0000` درون یک رشته را رد می‌کند و یک Response Body ممکن است حاوی آن باشد. Migration را با drizzle-kit بسازید و مانند همیشه با `npx drizzle-kit migrate` اعمال کنید:

```bash
$ npx drizzle-kit generate --name=idempotency
```

```sql
@@filename(drizzle/0000_idempotency.sql)
CREATE TABLE "idempotency_keys" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"owner" text,
	"response" json,
	"expires_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idempotency_keys_expires_at_idx" ON "idempotency_keys" USING btree ("expires_at");
```

این Store هر متد را با Query Builder مربوط به Drizzle پیاده‌سازی می‌کند. پایگاه‌داده را با `@InjectDrizzle()` از `@nestjs/drizzle` تزریق می‌کند و Constructor، Store را در `IdempotencyStorage` (یعنی یک Registry که `IdempotencyModule` آن را Export می‌کند) ثبت می‌کند:

```typescript
@@filename(idempotency/drizzle-idempotency.store)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  IdempotencyStorage,
  type IdempotencyAcquireResult,
  type IdempotencyStore,
  type IdempotencyStoredPayload,
} from '@nestjs/idempotency';
import { and, eq, gt, inArray, lte } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { createHash } from 'node:crypto';
import { idempotencyKeys } from '../database/schema.js';

export type Database = NodePgDatabase;

const { keyHash, owner: ownerColumn, expiresAt } = idempotencyKeys;

@Injectable()
export class DrizzleIdempotencyStore implements IdempotencyStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: IdempotencyStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(
    key: string,
    owner: string,
    fingerprint: string,
    lockTtl: number,
  ): Promise<IdempotencyAcquireResult> {
    const hash = hashOf(key);
    // A second round only happens when the row was released or expired
    // between the two statements below.
    for (let attempt = 0; attempt < 5; attempt++) {
      const now = Date.now();
      const lock = { fingerprint, owner, response: null, expiresAt: now + lockTtl };
      // Insert the lock, or take over an expired row. Of many concurrent
      // callers, PostgreSQL lets one write, and re-checks `setWhere` for the
      // others against the winner's row: they get no row back.
      const taken = await this.db
        .insert(idempotencyKeys)
        .values({ keyHash: hash, key, ...lock })
        .onConflictDoUpdate({
          target: keyHash,
          set: lock,
          setWhere: lte(expiresAt, now),
        })
        .returning({ keyHash });
      if (taken.length) {
        return { state: 'acquired' };
      }

      // Someone else holds the key: report their lock or record.
      const [row] = await this.db
        .select()
        .from(idempotencyKeys)
        .where(eq(keyHash, hash));
      if (row && row.expiresAt > now) {
        return row.response === null
          ? { state: 'in-flight', fingerprint: row.fingerprint }
          : { state: 'completed', fingerprint: row.fingerprint, response: row.response };
      }
    }
    throw new Error(`The idempotency record for "${key}" kept changing; try again`);
  }

  async complete(
    key: string,
    owner: string,
    response: IdempotencyStoredPayload,
    ttl: number,
  ): Promise<boolean> {
    const now = Date.now();
    const done = await this.db
      .update(idempotencyKeys)
      .set({ owner: null, response, expiresAt: now + ttl })
      .where(this.ownedBy(key, owner, now))
      .returning({ keyHash });
    return done.length === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    const released = await this.db
      .delete(idempotencyKeys)
      .where(this.ownedBy(key, owner, Date.now()))
      .returning({ keyHash });
    return released.length === 1;
  }

  async extend(key: string, owner: string, lockTtl: number): Promise<boolean> {
    const now = Date.now();
    const extended = await this.db
      .update(idempotencyKeys)
      .set({ expiresAt: now + lockTtl })
      .where(this.ownedBy(key, owner, now))
      .returning({ keyHash });
    return extended.length === 1;
  }

  /**
   * Deletes up to `limit` expired rows, for a scheduled job. Expired rows are
   * already ignored, and reused by the next request with the same key.
   */
  async prune(limit = 1000): Promise<number> {
    const now = Date.now();
    const expired = this.db
      .select({ keyHash })
      .from(idempotencyKeys)
      .where(lte(expiresAt, now))
      .limit(limit);
    const deleted = await this.db
      .delete(idempotencyKeys)
      // Checks the expiry again: a row taken over since the subquery read it stays.
      .where(and(inArray(keyHash, expired), lte(expiresAt, now)))
      .returning({ keyHash });
    return deleted.length;
  }

  /** The caller's lock, if it still holds it and it hasn't expired. */
  private ownedBy(key: string, owner: string, now: number) {
    return and(eq(keyHash, hashOf(key)), eq(ownerColumn, owner), gt(expiresAt, now));
  }
}

function hashOf(key: string) {
  return createHash('sha256').update(key).digest('hex');
}
```

نوع پایگاه‌داده `NodePgDatabase` است و Testهای بخش بعدی، پایگاه‌دادهٔ PGlite خود را به آن Cast می‌کنند، زیرا Store تنها از Query Builder مشترک هر دو Driver استفاده می‌کند. هر متد یک دستور واحد است که PostgreSQL بدون نیاز به Transaction به‌صورت Atomic اجرا می‌کند:

- `acquire()` Lock را درج می‌کند یا یک ردیف منقضی‌شده را با یک `INSERT ... ON CONFLICT DO UPDATE ... WHERE expires_at <= now` تصاحب می‌کند. هنگامی که چند فراخوانی‌کننده برای یک کلید رقابت کنند، PostgreSQL به یکی اجازهٔ نوشتن می‌دهد و شرط `WHERE` را برای بقیه در برابر ردیف برنده دوباره بررسی می‌کند؛ بنابراین هیچ ردیفی دریافت نمی‌کنند و به‌جای آن Lock برنده را می‌خوانند. اگر آن ردیف در این میان ناپدید شود (آزاد یا منقضی شود)، `acquire()` دوباره چرخه را تکرار می‌کند.
- `complete()`، `extend()` و `release()` در بخش `WHERE` دستور نوشتن، Owner و منقضی نشدن Lock را بررسی می‌کنند و تعداد ردیف‌های بازگشتی از `returning()` را می‌شمارند که روی تمام Driverهای Drizzle یکسان کار می‌کند.
- ردیف‌های منقضی‌شده بلافاصله نادیده گرفته می‌شوند و Request بعدی با همان کلید از ردیف آن دوباره استفاده می‌کند. برای حذف بقیه، `prune()` را از یک Job زمان‌بندی‌شده (برای مثال با `@Interval()` از `@nestjs/schedule`) فراخوانی کنید. این متد در خود `DELETE` دوباره انقضا را بررسی می‌کند تا ردیفی که در این میان توسط یک تلاش مجدد تصاحب شده باقی بماند.

زمان‌های انقضا از ساعت هر نمونه (`Date.now()`) می‌آیند؛ بنابراین ساعت‌ها را همگام نگه دارید (کاری که NTP انجام می‌دهد). هر Request از نوع Idempotent یک یا دو دستور به Connection Pool اضافه می‌کند، به‌علاوهٔ یک `UPDATE` هر `lockTtl / 3` در طول اجرای Handler آن.

این Store یک Provider معمولی است. پایگاه‌داده را با `DrizzleModule` ثبت کنید (بخش [Drizzle](/data/drizzle) را ببینید) و Store را به Providerهای `AppModule` اضافه کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { IdempotencyModule } from '@nestjs/idempotency';
import { drizzle } from 'drizzle-orm/node-postgres';
import { DrizzleIdempotencyStore } from './idempotency/drizzle-idempotency.store.js';
import type { User } from './orders/order.js';
import { OrdersModule } from './orders/orders.module.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL! }),
    }),
    IdempotencyModule.forRoot({
      scope: (req: { user?: User }) => req.user?.id,
    }),
    OrdersModule,
  ],
  // Registers itself with IdempotencyStorage when Nest creates it.
  providers: [DrizzleIdempotencyStore],
})
export class AppModule {}
```

> info **نکته** برنامه مقادیر `DATABASE_URL` و پس از رمزنگاری رسیدها، `IDEMPOTENCY_KEYS` را از `process.env` می‌خواند. یک برنامهٔ واقعی Environment Variableهای خود را از طریق `@nestjs/config` و با یک Schema اعتبارسنجی بارگذاری می‌کند تا در صورت نبودن هر متغیر، راه‌اندازی را متوقف کند، و به‌جای آن `ConfigService` را به این Factoryها تزریق می‌کند.

هنگام راه‌اندازی، Module نام Store مورد استفاده را Log می‌کند (`IdempotencyStorage: DrizzleIdempotencyStore`) و پس از آن دیگر ثبت جدیدی نمی‌پذیرد:

- هر برنامه یک Store دارد. فراخوانی دوم `registerSource()` با نام بردن از هر دو کلاس خطا پرتاب می‌کند.
- Store را در Constructor یک Provider از نوع Singleton ثبت کنید. Registry هنگام مقداردهی اولیهٔ `IdempotencyModule` قفل می‌شود؛ بنابراین اگر Store را دیرتر ثبت کنید (از یک Lifecycle Hook، به‌ازای هر Request یا در یک Lazy-Loaded Module) به‌جای اینکه ثبت آن بی‌سروصدا نادیده گرفته شود، خطا دریافت می‌کنید.
- بدون یک Store ثبت‌شده، Module Recordها را در حافظه نگه می‌دارد. در محیط Production (`NODE_ENV=production`) از شروع به این شکل خودداری می‌کند، مگر اینکه `allowInMemoryStorage: true` را تنظیم کنید که به معنای پذیرش از دست رفتن Recordها در هر راه‌اندازی مجدد یا Deploy است.

برای آزمایش همهٔ Storeها از یک مجموعهٔ Contract Test استفاده می‌شود که `@nestjs/idempotency/testing` آن را به‌صورت Test Caseهای ساده برای هر Test Runner Export می‌کند. این مجموعه تمام متد‌ها، بررسی‌های Owner، انقضا و با گزینهٔ `concurrent`، Race Conditionهایی را پوشش می‌دهد که یک Store با الگوی خواندن و سپس نوشتن در آن‌ها خطا می‌کند. پروژهٔ نمونه آن را روی این Store در PGlite و در PostgreSQL از طریق یک `pg` Pool اجرا می‌کند، جایی که 32 فراخوانی‌کننده روی حداکثر 16 اتصال برای هر کلید رقابت می‌کنند:

```typescript
@@filename(test/step-3.drizzle-store.spec)
import { PGlite } from '@electric-sql/pglite';
import { IdempotencyStorage } from '@nestjs/idempotency';
import { idempotencyStoreContract } from '@nestjs/idempotency/testing';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { DrizzleIdempotencyStore, type Database } from '../src/idempotency/drizzle-idempotency.store.js';

const migrationsFolder = new URL('../drizzle', import.meta.url).pathname;
// ...
describe('DrizzleIdempotencyStore on PGlite', () => {
  let pglite: PGlite;
  let store: DrizzleIdempotencyStore;

  beforeAll(async () => {
    pglite = new PGlite();
    const db = drizzlePglite({ client: pglite });
    await migratePglite(db, { migrationsFolder }); // npx drizzle-kit migrate
    store = new DrizzleIdempotencyStore(db as unknown as Database, new IdempotencyStorage());
  });
  afterAll(() => pglite.close());

  describe('the IdempotencyStore contract', () => {
    // The store reads Date.now(): fake Date alone, so the driver keeps its timers.
    beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
    afterEach(() => vi.useRealTimers());

    // One store and one table for every case: each case uses keys of its own.
    const cases = idempotencyStoreContract(() => store, {
      advanceTime: (ms) => vi.setSystemTime(Date.now() + ms),
      concurrent: true,
    });
    for (const c of cases) {
      it(c.name, c.run);
    }
  });
  // ...
});
```

**با TypeORM.** اگر ORM برنامهٔ شما TypeORM است، می‌توانید همان Store را روی همان جدول پیاده‌سازی کنید. در ادامهٔ آموزش همچنان از Drizzle استفاده می‌کنیم. این Store جایگزین Store قبلی است و نباید هر دو را با هم به کار ببرید. جدول یک Entity است و هر ستون نوع خود را صریح اعلام می‌کند تا TypeORM CLI (که آن را بدون Decorator Metadata بارگذاری می‌کند) همان Schema برنامه را ببیند:

```typescript
@@filename(typeorm/idempotency-key.entity)
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

// The idempotency_keys table of the Drizzle schema in src/database/schema.ts, as an entity.
// Every column states its type, so the entity loads the same with or without emitted
// decorator metadata (the TypeORM CLI runs it through tsx, which emits none).

/** Reads a `bigint` column as a number: TypeORM returns it as a string. */
const epochMs = {
  to: (value: number) => value,
  from: (value: string) => Number(value),
};

/** One row per idempotency record: an in-flight lock, or a completed response. */
@Entity('idempotency_keys')
@Index('idempotency_keys_expires_at_idx', ['expiresAt'])
export class IdempotencyKeyEntity {
  // SHA-256 of the record key: keys can be longer than an index entry allows.
  @PrimaryColumn({ type: 'text', name: 'key_hash' })
  keyHash: string;

  @Column({ type: 'text' })
  key: string;

  @Column({ type: 'text' })
  fingerprint: string;

  // The attempt holding the lock; null once the record is completed.
  @Column({ type: 'text', nullable: true })
  owner: string | null;

  // null while in flight. json, not jsonb: jsonb rejects "\u0000" in strings. An
  // IdempotencyStoredPayload, typed `object`: its `unknown` body doesn't fit TypeORM's insert types.
  @Column({ type: 'json', nullable: true })
  response: object | null;

  // Epoch milliseconds.
  @Column({ type: 'bigint', name: 'expires_at', transformer: epochMs })
  expiresAt: number;
}
```

TypeORM ستون `bigint` را به‌صورت رشته برمی‌گرداند؛ بنابراین یک Transformer مقدار `expiresAt` را به‌صورت عدد می‌خواند. نوع ستون Response به‌جای `IdempotencyStoredPayload` برابر `object` است، زیرا Body از نوع `unknown` در Payload با Typeهای مورد استفادهٔ TypeORM برای عملیات Insert سازگار نیست؛ Store هنگام خواندن یک Record آن را Cast می‌کند. TypeORM CLI و `TypeOrmModule` یک مجموعه گزینهٔ مشترک در فایل Data Source دارند:

```typescript
@@filename(typeorm/data-source)
import { DataSource, type DataSourceOptions } from 'typeorm';
import { IdempotencyKeyEntity } from './idempotency-key.entity.js';
import { Idempotency1790321611502 } from './migrations/1790321611502-Idempotency.js';

/** What the application's TypeOrmModule and the TypeORM CLI share. */
export const dataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [IdempotencyKeyEntity],
  migrations: [Idempotency1790321611502],
} satisfies DataSourceOptions;

// The TypeORM CLI's data source: `migration:generate` compares the entities with this database.
export default new DataSource(dataSourceOptions);
```

Migration را از روی Entity بسازید، اعمال کنید و بررسی کنید که Entity و پایگاه‌داده با هم منطبق‌اند. CLI به یک TypeScript Loader برای فایل Data Source نیاز دارد؛ در اینجا از `tsx` استفاده شده است:

```bash
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Idempotency -d src/typeorm/data-source.ts --pretty
Migration /store/src/typeorm/migrations/1790321611502-Idempotency.ts has been generated successfully.
$ npx tsx ./node_modules/typeorm/cli.js migration:run -d src/typeorm/data-source.ts
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Check -d src/typeorm/data-source.ts --check
No changes in database schema were found
```

Migration تولیدشده یعنی `1790321611502-Idempotency.ts` همان دستورات `CREATE TABLE` و `CREATE INDEX` در Migration مربوط به Drizzle است و `migrations` در Data Source آن را فهرست می‌کند. اکنون Store، با همان قواعد Store مربوط به Drizzle:

```typescript
@@filename(typeorm/typeorm-idempotency.store)
import { Injectable } from '@nestjs/common';
import {
  IdempotencyStorage,
  type IdempotencyAcquireResult,
  type IdempotencyStore,
  type IdempotencyStoredPayload,
} from '@nestjs/idempotency';
import { createHash } from 'node:crypto';
import { DataSource, MoreThan } from 'typeorm';
import { IdempotencyKeyEntity } from './idempotency-key.entity.js';

/**
 * Keeps idempotency records in PostgreSQL, through TypeORM: the Drizzle
 * store, on the same table. Each method is a single statement, so the
 * guarantees hold with any number of API instances.
 */
@Injectable()
export class TypeOrmIdempotencyStore implements IdempotencyStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: IdempotencyStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(
    key: string,
    owner: string,
    fingerprint: string,
    lockTtl: number,
  ): Promise<IdempotencyAcquireResult> {
    const hash = hashOf(key);
    // A second round only happens when the row was released or expired
    // between the two statements below.
    for (let attempt = 0; attempt < 5; attempt++) {
      const now = Date.now();
      // Insert the lock, or take over an expired row. Of many concurrent
      // callers, PostgreSQL lets one write, and re-checks the overwrite
      // condition for the others against the winner's row: they get no row back.
      const { raw } = await this.dataSource
        .createQueryBuilder()
        .insert()
        .into(IdempotencyKeyEntity)
        .values({ keyHash: hash, key, fingerprint, owner, response: null, expiresAt: now + lockTtl })
        .orUpdate(['fingerprint', 'owner', 'response', 'expires_at'], ['key_hash'], {
          overwriteCondition: { where: 'idempotency_keys.expires_at <= :now', parameters: { now } },
        })
        .returning(['keyHash'])
        .updateEntity(false)
        .execute();
      if ((raw as unknown[]).length === 1) {
        return { state: 'acquired' };
      }

      // Someone else holds the key: report their lock or record.
      const row = await this.dataSource.manager.findOneBy(IdempotencyKeyEntity, { keyHash: hash });
      if (row && row.expiresAt > now) {
        return row.response === null
          ? { state: 'in-flight', fingerprint: row.fingerprint }
          : { state: 'completed', fingerprint: row.fingerprint, response: row.response as IdempotencyStoredPayload };
      }
    }
    throw new Error(`The idempotency record for "${key}" kept changing; try again`);
  }

  async complete(
    key: string,
    owner: string,
    response: IdempotencyStoredPayload,
    ttl: number,
  ): Promise<boolean> {
    const now = Date.now();
    const { affected } = await this.dataSource.manager.update(IdempotencyKeyEntity, ownedBy(key, owner, now), {
      owner: null,
      response,
      expiresAt: now + ttl,
    });
    return affected === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    const { affected } = await this.dataSource.manager.delete(IdempotencyKeyEntity, ownedBy(key, owner, Date.now()));
    return affected === 1;
  }

  async extend(key: string, owner: string, lockTtl: number): Promise<boolean> {
    const now = Date.now();
    const { affected } = await this.dataSource.manager.update(IdempotencyKeyEntity, ownedBy(key, owner, now), {
      expiresAt: now + lockTtl,
    });
    return affected === 1;
  }

  /**
   * Deletes up to `limit` expired rows, for a scheduled job. Expired rows are
   * already ignored, and reused by the next request with the same key.
   */
  async prune(limit = 1000): Promise<number> {
    const expired = this.dataSource.manager
      .createQueryBuilder(IdempotencyKeyEntity, 'expired')
      .select('expired.keyHash')
      .where('expired.expiresAt <= :now')
      .limit(limit);
    const { affected } = await this.dataSource
      .createQueryBuilder()
      .delete()
      .from(IdempotencyKeyEntity)
      .where(`key_hash IN (${expired.getQuery()})`)
      // Checks the expiry again: a row taken over since the subquery read it stays.
      .andWhere('expires_at <= :now', { now: Date.now() })
      .execute();
    return affected ?? 0;
  }
}

/** The caller's lock, if it still holds it and it hasn't expired. */
function ownedBy(key: string, owner: string, now: number) {
  return { keyHash: hashOf(key), owner, expiresAt: MoreThan(now) };
}

function hashOf(key: string) {
  return createHash('sha256').update(key).digest('hex');
}
```

- **`acquire()`** همان `INSERT ... ON CONFLICT DO UPDATE ... WHERE expires_at <= now` از طریق Insert Query Builder است: `orUpdate()` ستون‌هایی را که هنگام تصاحب ردیف بازنویسی می‌شوند فهرست می‌کند، گزینهٔ `overwriteCondition` آن همان شرط `WHERE` است و `returning()` فقط برای فراخوانی‌کننده‌ای ردیف برمی‌گرداند که عملیات نوشتن را انجام داده است.
- **`complete()`، `extend()` و `release()`** از متد‌های `update()` و `delete()` در Entity Manager استفاده می‌کنند، Owner و `MoreThan(now)` را در شرط‌ها می‌گنجانند و مقدار `affected` را می‌خوانند. هرگز از `save()` استفاده نکنید: ابتدا ردیف را می‌خواند و ممکن است در فاصلهٔ خواندن و نوشتن، تلاش دیگری ردیف را تصاحب کند.
- **`prune()`** Subquery مربوط به انتخاب ردیف‌های منقضی‌شده را با یک Select Query Builder می‌سازد و SQL آن را در `WHERE` مربوط به `DELETE` کنار بررسی انقضا قرار می‌دهد.

این Store، `DataSource` ارائه‌شده توسط `TypeOrmModule` را تزریق می‌کند. Module را با گزینه‌های Data Source به‌جای `DrizzleModule` و این Store را به‌جای `DrizzleIdempotencyStore` ثبت کنید:

```typescript
@@filename(typeorm/app.module)
import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { User } from '../orders/order.js';
import { OrdersModule } from '../orders/orders.module.js';
import { dataSourceOptions } from './data-source.js';
import { TypeOrmIdempotencyStore } from './typeorm-idempotency.store.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      // The entity and migration the CLI uses; migrations run on deploy (`migration:run`).
      useFactory: () => ({ ...dataSourceOptions, url: process.env.DATABASE_URL }),
    }),
    IdempotencyModule.forRoot({
      scope: (req: { user?: User }) => req.user?.id,
    }),
    OrdersModule,
  ],
  // Registers itself with IdempotencyStorage when Nest creates it.
  providers: [TypeOrmIdempotencyStore],
})
export class AppModule {}
```

مجموعهٔ Contract Test بدون تغییر روی آن اجرا می‌شود. TypeORM از طریق `pg` متصل می‌شود؛ بنابراین مجموعه به یک PostgreSQL Server نیاز دارد و در نبود آن اجرا نمی‌شود. یک Test دیگر نیز بررسی می‌کند که Entity و Migration با هم منطبق باشند، دقیقاً همان کاری که `migration:generate --check` انجام می‌دهد:

```typescript
@@filename(test/typeorm-idempotency.store.spec)
import { IdempotencyStorage } from '@nestjs/idempotency';
import { idempotencyStoreContract } from '@nestjs/idempotency/testing';
import { DataSource } from 'typeorm';
import { startPostgres } from '../../../test-support/postgres.js';
import { dataSourceOptions } from '../src/typeorm/data-source.js';
import { TypeOrmIdempotencyStore } from '../src/typeorm/typeorm-idempotency.store.js';
// ...
const { postgres, reason } = await startPostgres();
afterAll(() => postgres?.stop());

describe.skipIf(!postgres)(`TypeOrmIdempotencyStore on PostgreSQL${postgres ? '' : ` (skipped: ${reason})`}`, () => {
  let dataSource: DataSource;
  let url: string;
  let store: TypeOrmIdempotencyStore;

  beforeAll(async () => {
    url = await postgres!.createDatabase('idempotency_typeorm_store');
    dataSource = await new DataSource({ ...dataSourceOptions, url, poolSize: 16 }).initialize();
    await dataSource.runMigrations(); // npx typeorm migration:run
    store = new TypeOrmIdempotencyStore(dataSource, new IdempotencyStorage());
  });
  afterAll(() => dataSource?.destroy());

  describe('the IdempotencyStore contract', () => {
    // The store reads Date.now(): fake Date alone, so the driver keeps its timers.
    beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
    afterEach(() => vi.useRealTimers());

    // One store and one table for every case: each case uses keys of its own.
    // 32 callers per race, on up to 16 connections.
    const cases = idempotencyStoreContract(() => store, {
      advanceTime: (ms) => vi.setSystemTime(Date.now() + ms),
      concurrent: { callers: 32 },
    });
    for (const c of cases) {
      it(c.name, c.run);
    }
  });

  it('has a migration that matches the entity (what `migration:generate --check` checks)', async () => {
    const { upQueries } = await dataSource.driver.createSchemaBuilder().log();
    expect(upQueries.map((query) => query.query)).toEqual([]);
  });
  // ...
});
```

`startPostgres()` یک Helper برای Test است که یک پایگاه‌دادهٔ موقت روی PostgreSQL Server می‌سازد یا بدون آن از اجرای مجموعه صرف‌نظر می‌کند. مثال همچنین دو نمونه از `AppModule` مربوط به TypeORM را روی یک پایگاه‌داده اجرا می‌کند، به‌طوری که یکی مبلغ را کسر می‌کند و دیگری پاسخ 409 می‌دهد.

> info **نکته** از Prisma استفاده می‌کنید؟ بخش [قرارداد Store](/reliability/idempotency#قرارداد-store) پس از آموزش، نحوهٔ بیان این دستورات در Prisma را نشان می‌دهد. Store خود را با همان مجموعه بررسی کنید.

#### ذخیره‌سازی کلیدها در Redis به‌جای PostgreSQL

اگر API شما از قبل از Redis استفاده می‌کند، می‌تواند به‌جای PostgreSQL Recordها را در آنجا نگه دارد. Redis برای این Store بسیار مناسب است: هر Record یک Hash کوچک است که Redis به‌طور خودکار منقضی می‌کند (بنابراین نیازی به Job پاک‌سازی نیست)، و برای دسترسی به کلیدهای پرترافیک، به‌جای گرفتن Row Lock در پایگاه‌دادهٔ اصلی، تنها یک رفت‌وبرگشت به حافظه لازم است. نمونهٔ چنین کلیدی، کلیدی است که Client هنگام تلاش مجدد برای یک پرداخت، هر ثانیه می‌فرستد. هزینهٔ آن، نگهداری، محافظت و پشتیبان‌گیری از یک Store دوم است و Redis باید طوری پیکربندی شود که هرگز Recordها را Evict نکند (چک‌لیست Production را ببینید).

هر متد یک Lua Script واحد است که Redis به‌صورت Atomic اجرا می‌کند:

```typescript
@@filename(idempotency/redis-idempotency.store)
import { Inject, Injectable } from '@nestjs/common';
import {
  IdempotencyStorage,
  type IdempotencyAcquireResult,
  type IdempotencyStore,
  type IdempotencyStoredPayload,
} from '@nestjs/idempotency';
import { REDIS } from '../redis/redis.module.js';

/** The one ioredis method this store needs. */
export interface RedisClient {
  eval(script: string, numKeys: number, ...args: (string | number)[]): Promise<unknown>;
}

// Creates the lock if no record exists. Otherwise returns the record, in the
// same round trip.
const ACQUIRE = `
if redis.call('EXISTS', KEYS[1]) == 0 then
  redis.call('HSET', KEYS[1], 'state', 'in-flight', 'fp', ARGV[1], 'owner', ARGV[2])
  redis.call('PEXPIRE', KEYS[1], ARGV[3])
  return {1}
end
local r = redis.call('HMGET', KEYS[1], 'state', 'fp', 'resp')
return {0, r[1], r[2], r[3]}
`;

// Turns our lock into a completed record, unless another attempt took it over.
const COMPLETE = `
if redis.call('HGET', KEYS[1], 'owner') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'state', 'completed', 'resp', ARGV[2])
redis.call('HDEL', KEYS[1], 'owner')
redis.call('PEXPIRE', KEYS[1], ARGV[3])
return 1
`;

// Deletes the lock, but only if it is still ours.
const RELEASE = `
if redis.call('HGET', KEYS[1], 'owner') == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

// Renews our lock while the handler runs, but only if it is still ours.
const EXTEND = `
if redis.call('HGET', KEYS[1], 'owner') ~= ARGV[1] then return 0 end
redis.call('PEXPIRE', KEYS[1], ARGV[2])
return 1
`;

type AcquireReply =
  | [1]
  | [0, 'in-flight' | 'completed', string, string | null];

@Injectable()
export class RedisIdempotencyStore implements IdempotencyStore {
  constructor(
    @Inject(REDIS) private readonly redis: RedisClient,
    storage: IdempotencyStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(
    key: string,
    owner: string,
    fingerprint: string,
    lockTtl: number,
  ): Promise<IdempotencyAcquireResult> {
    const reply = (await this.redis.eval(
      ACQUIRE, 1, this.key(key), fingerprint, owner, lockTtl,
    )) as AcquireReply;
    if (reply[0] === 1) {
      return { state: 'acquired' };
    }
    const [, state, storedFingerprint, response] = reply;
    return state === 'completed'
      ? { state, fingerprint: storedFingerprint, response: JSON.parse(response!) }
      : { state, fingerprint: storedFingerprint };
  }

  async complete(
    key: string,
    owner: string,
    response: IdempotencyStoredPayload,
    ttl: number,
  ): Promise<boolean> {
    const done = await this.redis.eval(
      COMPLETE, 1, this.key(key), owner, JSON.stringify(response), ttl,
    );
    return done === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    const released = await this.redis.eval(RELEASE, 1, this.key(key), owner);
    return released === 1;
  }

  async extend(key: string, owner: string, lockTtl: number): Promise<boolean> {
    const extended = await this.redis.eval(EXTEND, 1, this.key(key), owner, lockTtl);
    return extended === 1;
  }

  private key(key: string) {
    return `idem:${key}`;
  }
}
```

هر Record یک Hash در نشانی `idem:<scope>:<key>` با Fieldهای `state`، `fp` (Fingerprint)، `owner` و `resp` (Response ذخیره‌شده به‌صورت JSON) است. این Hash به‌صورت خودکار منقضی می‌شود: اگر پردازش هنوز ادامه داشته باشد، `lockTtl` پس از آخرین تمدید و اگر تمام شده باشد، `ttl` پس از اتمام پردازش؛ بنابراین نیازی به Job پاک‌سازی نیست. هر Script فقط با یک کلید کار می‌کند، بنابراین Store با Redis Cluster نیز کار می‌کند. Redis یک Script را به‌صورت Atomic اجرا می‌کند، اما هنگامی که دستور بعدی شکست بخورد، تغییرات قبلی Script را لغو نمی‌کند. برای نمونه `PEXPIRE` مقادیر کسری میلی‌ثانیه را نمی‌پذیرد و اگر پس از `HSET` شکست بخورد، یک Lock بدون انقضا باقی می‌گذارد. به همین دلیل Interceptor زمان را برحسب میلی‌ثانیه و به‌صورت عدد صحیح به Store می‌دهد.

Nest، Redis Client را تزریق می‌کند و Constructor، Store را ثبت می‌کند، دقیقاً مانند Store مربوط به PostgreSQL. هر برنامه یک Store دارد؛ بنابراین `RedisIdempotencyStore` در `AppModule` جایگزین Store قبلی می‌شود:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { RedisIdempotencyStore } from './idempotency/redis-idempotency.store.js';
import type { User } from './orders/order.js';
import { OrdersModule } from './orders/orders.module.js';
import { RedisModule } from './redis/redis.module.js';

@Module({
  imports: [
    RedisModule,
    IdempotencyModule.forRoot({
      scope: (req: { user?: User }) => req.user?.id,
    }),
    OrdersModule,
  ],
  providers: [RedisIdempotencyStore],
})
export class AppModule {}
```

`RedisModule` نماد Redis Module برنامهٔ شما است: یک Module سراسری که یک Client از ioredis را زیر Token `REDIS` (برای مثال با `useFactory: () => new Redis(process.env.REDIS_URL!)`) فراهم می‌کند و آن را در `onApplicationShutdown()` پس از اینکه پکیج پردازش Requestهای در جریان را به پایان رساند، با `quit()` می‌بندد. `RedisClient` فقط به `eval()` نیاز دارد و نمونهٔ `Redis` در ioredis این متد را بدون نیاز به تغییر در اختیار می‌گذارد. هنگام راه‌اندازی، خط Log عبارت `IdempotencyStorage: RedisIdempotencyStore` را نشان می‌دهد و قواعد Registry از Store مربوط به PostgreSQL اعمال می‌شوند: یک Store، ثبت‌شده در Constructor.

پروژهٔ نمونه مجموعهٔ Contract Test را روی این Store نیز اجرا می‌کند:

```typescript
@@filename(test/step-4.redis-store.spec)
import { idempotencyStoreContract } from '@nestjs/idempotency/testing';
// ...
describe('RedisIdempotencyStore, the IdempotencyStore contract (on FakeRedis)', () => {
  let redis: FakeRedis;
  const cases = idempotencyStoreContract(
    () => {
      redis = new FakeRedis();
      return new RedisIdempotencyStore(redis, new IdempotencyStorage());
    },
    // Redis expires keys on its own clock: the fake's.
    { advanceTime: (ms) => redis.advance(ms), concurrent: true },
  );
  for (const c of cases) {
    it(c.name, c.run);
  }
});
```

> info **نکته** پروژهٔ نمونهٔ این آموزش Redis Server ندارد؛ بنابراین در Testها، Store را با یک Fake در همان Process آزمایش می‌کنند. این Fake همان چهار Script را با JavaScript پیاده‌سازی می‌کند. این کار منطق Store و نحوهٔ خواندن پاسخ‌ها را پوشش می‌دهد، اما خود Lua را نه. پیش از اتکا به این Store، مجموعهٔ Contract Test را روی یک Redis واقعی (برای مثال در یک Container) اجرا کنید. بدون `advanceTime`، مجموعه منتظر انقضای واقعی می‌ماند که حدود ده ثانیه طول می‌کشد.

در نمونه‌کدهای Module در ادامهٔ آموزش از `DrizzleIdempotencyStore` استفاده می‌شود. با Redis، به‌جای آن `RedisIdempotencyStore` را ثبت کنید: رمزنگاری، Service ارسال و گزینه‌های تنظیم دقیقاً یکسان کار می‌کنند و با فعال بودن رمزنگاری، Field `resp` به‌جای ستون `response` Envelope رمزنگاری‌شده را نگه می‌دارد.

#### رمزنگاری رسیدهای ذخیره‌شده

Response ذخیره‌شده کل رسید است: شناسهٔ رسید ارائه‌دهندهٔ پرداخت، مبلغ و چهار رقم آخر کارت. این اطلاعات در جدول `idempotency_keys` به‌صورت متن ساده، در هر نسخهٔ پشتیبان و هر Dump از پایگاه‌داده قرار می‌گیرند؛ بنابراین Recordها را در حالت سکون رمزنگاری کنید.

کلیدهای رمزنگاری Secretهایی هستند که بهتر است برنامه آن‌ها را هنگام راه‌اندازی بخواند و از خواندنشان هنگام Import شدن `app.module.ts` بپرهیزد. به همین دلیل از `forRootAsync()` استفاده کنید. Store تغییری نمی‌کند و همچنان یک Provider در `AppModule` است که خودش را ثبت می‌کند. Factory هم گزینه‌ها را برمی‌گرداند:

```typescript
@@filename(app.module)
IdempotencyModule.forRootAsync({
  useFactory: () => ({
    scope: (req: { user?: User }) => req.user?.id,
    encryption: {
      // Newest first: seal with the first key, open with any of them.
      keys: process.env.IDEMPOTENCY_KEYS!.split(','),
    },
  }),
}),
```

یک کلید با `openssl rand -base64 32` بسازید و آن را با نام `IDEMPOTENCY_KEYS` در Secret Manager خود ذخیره کنید. با فعال بودن رمزنگاری، ستون `response` به‌جای رسید، یک Envelope رمزنگاری‌شده به شکل `v1.<keyId>.<iv>.<ciphertext>.<tag>` نگه می‌دارد:

- Recordها با AES-256-GCM و یک IV تصادفی به‌ازای هر Record رمزنگاری می‌شوند.
- Fingerprint به‌صورت متن ساده باقی می‌ماند. Store باید آن را مقایسه کند و در هر حال یک Hash است.
- اصالت کلید Record همراه با داده‌ها بررسی می‌شود. بنابراین اگر Record را زیر کلید کاربر دیگری کپی کنید، رمزگشایی آن شکست می‌خورد و برای آن کاربر Replay نمی‌شود.
- تا زمانی که رمزنگاری فعال است، Recordهای متن ساده رد می‌شوند تا هیچ‌کس با دسترسی نوشتن به جدول نتواند یک Response جعلی درج کند.
- یک کلید رشته‌ای باید دست‌کم 32 کاراکتر باشد و با HKDF-SHA256 بسط داده می‌شود. این روش برای یک Secret تصادفی مانند مورد بالا مناسب است، اما Password Hash نیست؛ بنابراین از رمز عبوری که یک انسان انتخاب کرده استفاده نکنید. اگر کلید کوتاه‌تر باشد یا در ابتدا یا انتهای آن فاصله باشد، راه‌اندازی برنامه با خطایی که کلید مشکل‌دار را مشخص می‌کند متوقف می‌شود (برای مثال، در `IDEMPOTENCY_KEYS=new, old` کلید دوم با فاصله شروع می‌شود).

رمزنگاری را پیش از ذخیره شدن نخستین Record در Endpoint فعال کنید. این تنظیم قالب Record را در هر دو جهت تغییر می‌دهد: با فعال کردن رمزنگاری، Recordهایی که قبلاً به‌صورت متن ساده ذخیره شده‌اند دیگر خوانده نمی‌شوند. با غیرفعال کردن آن نیز Recordهای رمزنگاری‌شده خوانده نمی‌شوند. در هر دو حالت، تا زمان انقضای این Recordها، تلاش برای Replay آن‌ها به خطای 500 می‌انجامد که در ادامه توضیح می‌دهیم.

برای چرخش کلید بدون ایجاد اختلال در Replayها:

1. کلید جدیدی بسازید و `IDEMPOTENCY_KEYS=old-key,new-key` را Deploy کنید. نمونه‌ها همچنان Recordها را با کلید قدیمی رمزنگاری می‌کنند، اما می‌توانند Recordهای رمزنگاری‌شده با کلید جدید را رمزگشایی کنند.
2. پس از اینکه تمام نمونه‌ها با این پیکربندی اجرا شدند، `IDEMPOTENCY_KEYS=new-key,old-key` را Deploy کنید. Recordهای جدید با کلید جدید رمزنگاری می‌شوند و Recordهای قدیمی همچنان قابل رمزگشایی‌اند. در طول Rolling Deploy، نمونه‌هایی که هنوز راه‌اندازی مجدد نشده‌اند به‌دلیل اجرای گام اول می‌توانند Recordهای جدید را رمزگشایی کنند.
3. پس از سپری شدن `ttl` (48 ساعت؛ بخش [تنظیم TTLها و مدیریت خطا](/reliability/idempotency#تنظیم-ttlها-و-مدیریت-خطا) را ببینید)، تمام Recordهای رمزنگاری‌شده با کلید قدیمی منقضی شده‌اند. `IDEMPOTENCY_KEYS=new-key` را Deploy کنید.

اگر کلیدی را زودتر از موعد حذف کنید، هنگام Replay کردن Recordهای رمزنگاری‌شده با آن کلید، سیستم به شیوهٔ **Fail-Closed** عمل می‌کند. Client خطای 500 با کد `IDEMPOTENCY_RECORD_UNREADABLE` می‌گیرد، شکست Log می‌شود و Handler دوباره اجرا نمی‌شود: وجود Record نشان می‌دهد که مبلغ قبلاً از کارت کسر شده است و اجرای مجدد Handler ممکن است باعث شود مبلغ دوباره کسر شود. این خطا با منقضی شدن Record برطرف می‌شود.

#### پرداخت از طریق GraphQL

وب‌سایت فروشگاه از طریق یک GraphQL Mutation پرداخت انجام می‌دهد. `GraphQLModule` را در `AppModule` ثبت کنید:

```typescript
@@filename(app.module)
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: true,
}),
```

سپس Mutation را کنار Queryهای Orders Resolver اضافه کنید. در GraphQL، کلید می‌تواند مانند REST از Header `Idempotency-Key` یا از یک Argument بیاید. یک Argument کلید را در Schema قرار می‌دهد، جایی که Code Generatorها و بازبین‌ها آن را می‌بینند. همچنین برای GraphQL Clientها مناسب‌تر است که معمولاً Headerها را به‌جای هر Operation، یک بار به‌ازای هر اتصال تنظیم می‌کنند. `@Idempotent()` در صورت وجود Argument `idempotencyKey` روی Mutation آن را می‌خواند و در غیر این صورت از Header استفاده می‌کند؛ بنابراین Resolver تنها کافی است این Argument را اعلان کند:

```typescript
@@filename(orders/orders.resolver)
@Mutation(() => PaymentReceipt)
@Idempotent({ required: true })
payOrder(
  @Args('orderId', { type: () => ID }) orderId: string,
  @Args('input') input: PayOrderDto,
  @Args('idempotencyKey') _idempotencyKey: string,
  @CurrentUser() user: User,
) {
  return this.ordersService.pay(orderId, user, input);
}
```

`PayOrderDto` همان کلاسی است که REST Endpoint از آن استفاده می‌کند، با این تفاوت که `@InputType()` و `@Field()` به آن اضافه شده‌اند. `PaymentReceipt` یک `@ObjectType()` با Fieldهای رسید است. Resolver از همان `AuthGuard` استفاده می‌کند که Request را از GraphQL Context می‌خواند. `scope` در Module نیز همان Request را می‌گیرد، بنابراین کلیدها در اینجا نیز به‌ازای هر کاربر هستند. این Argument یک `String` غیر Null است؛ بنابراین اعتبارسنجی GraphQL از پیش هر Operation بدون آن را رد می‌کند:

```graphql
mutation PayOrder($orderId: ID!, $paymentMethod: String!, $key: String!) {
  payOrder(orderId: $orderId, input: { paymentMethod: $paymentMethod }, idempotencyKey: $key) {
    receiptId
    amount
    cardLast4
    paidAt
  }
}
```

تلاش مجدد با همان متغیرها نتیجهٔ ذخیره‌شدهٔ `payOrder` را با همان Typeهایی که Resolver برگردانده بازمی‌گرداند؛ بنابراین یک Field از نوع `Date` به‌صورت `Date` Replay می‌شود. مسیر Field به انتهای کلید Record اضافه می‌شود (مانند `usr_alice:<key>:payOrder`)، زیرا یک Operation می‌تواند شامل چندین Mutation باشد. هر Field به‌طور مجزا ذخیره و Replay می‌شود و Aliasها بخشی از مسیر هستند؛ بنابراین تلاش مجدد باید همان Document را ارسال کند.

هر رد شدن، خطایی روی همان Field است نه یک HTTP Status. Response همچنان 200 است، زیرا سایر Fieldها در همان Operation ممکن است موفق شده باشند، و Status و زمان انتظار تلاش مجدد در `extensions` قرار دارند (`locations` حذف شده است):

```json
{
  "errors": [
    {
      "message": "A request with this idempotency key is still being processed.",
      "path": ["payOrder"],
      "extensions": {
        "code": "IDEMPOTENCY_KEY_IN_USE",
        "httpStatus": 409,
        "retryAfter": 2
      }
    }
  ],
  "data": null
}
```

به همین دلیل، Replayهای GraphQL Header `Idempotent-Replayed` را تنظیم نمی‌کنند.

#### جلوگیری از پردازش تکراری Eventهای order.paid

پس از پرداخت، `OrdersService` یک Event `order.paid` منتشر می‌کند و Service ارسال پیک را هماهنگ می‌کند. در عمل، Eventها دست‌کم یک بار تحویل داده می‌شوند. یک Publisher که پس از Timeout دوباره تلاش می‌کند، یا یک Broker (مانند RabbitMQ، Kafka، NATS JetStream) که پیام Acknowledge نشده را دوباره تحویل می‌دهد، می‌تواند همان Event را دو بار ارسال کند و مشتری دو بسته دریافت کند.

برای جلوگیری از پردازش تکراری Eventها به شناسه‌ای نیاز دارید که در هر بار تحویل یک Event ثابت بماند. به همین دلیل، شناسه را از داده‌ها استخراج می‌کنیم و در هر ارسال شناسهٔ جدیدی نمی‌سازیم. هر سفارش یک بار پرداخت می‌شود؛ بنابراین `OrdersService` از `order-paid:` به‌همراه شناسهٔ سفارش استفاده می‌کند. [Event Handler](/microservices/basics#event-based) را با `@Idempotent()` علامت‌گذاری کنید و `keyFrom` را روی آن شناسه تنظیم کنید:

```typescript
@@filename(shipping/shipping.controller)
import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { Idempotent } from '@nestjs/idempotency';
import { ShipmentsService } from './shipments.service.js';

export interface OrderPaidEvent {
  eventId: string;
  orderId: string;
}

@Controller()
export class ShippingController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @EventPattern('order.paid')
  @Idempotent({ required: true, keyFrom: { payload: 'eventId' } })
  async onOrderPaid(@Payload() event: OrderPaidEvent) {
    await this.shipmentsService.createFor(event.orderId);
  }
}
```

به‌صورت پیش‌فرض، Microservice Handlerها کلید را از Property `idempotencyKey` در Payload و سپس از Transport Header نام‌گذاری‌شده توسط گزینهٔ `header` می‌خوانند. در اینجا، `keyFrom` به‌جای آن `eventId` را می‌خواند و `required: true` Eventهایی را که فاقد آن هستند رد می‌کند.

Service ارسال یک برنامهٔ مستقل با پایگاه‌داده و `IdempotencyModule` اختصاصی خودش است و همان کلاس پیاده‌ساز Store را ثبت می‌کند:

```typescript
@@filename(shipping/shipping.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { IdempotencyModule } from '@nestjs/idempotency';
import { drizzle } from 'drizzle-orm/node-postgres';
import { DrizzleIdempotencyStore } from '../idempotency/drizzle-idempotency.store.js';
import { ShipmentsService } from './shipments.service.js';
import { ShippingController } from './shipping.controller.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL! }),
    }),
    IdempotencyModule.forRoot({
      ttl: '7d', // brokers can redeliver long after the first delivery
    }),
  ],
  controllers: [ShippingController],
  providers: [ShipmentsService, DrizzleIdempotencyStore],
})
export class ShippingModule {}
```

```typescript
@@filename(shipping/main)
import { NestFactory } from '@nestjs/core';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { ShippingModule } from './shipping.module.js';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(ShippingModule, {
    transport: Transport.TCP,
    options: { host: '0.0.0.0', port: 4001 },
  });
  await app.listen();
}
bootstrap();
```

چند نکته با API متفاوت است:

- از `scope` استفاده نمی‌شود، زیرا شناسه‌های Event در کل سامانه یکتا هستند.
- مقدار `ttl` برابر 7 روز است، زیرا یک پیام می‌تواند مدت‌ها پس از نخستین پردازش از یک Dead-Letter Queue بازگردد.
- Recordها متعلق به هر Handler هستند: کلید Record به نام کلاس و متد مربوط به Handler ختم می‌شود، مانند `order-paid%3Aord_1001:ShippingController.onOrderPaid`. Nest تمام Handlerهای ثبت‌شده برای یک Event را اجرا می‌کند؛ بنابراین یک Handler دوم برای `order.paid` (مثلاً برای ایمیل کردن کد رهگیری) Recordهای اختصاصی خودش را نگه می‌دارد و همچنان هر Event را یک بار پردازش می‌کند.

یک Event تکراری به یکی از دو شکل مدیریت می‌شود:

- اگر تحویل نخست تکمیل شده باشد، مورد تکراری نادیده گرفته می‌شود. نتیجهٔ ذخیره‌شده «Replay» می‌شود و ازآنجاکه Eventها پاسخی ندارند، اتفاقی نمی‌افتد.
- اگر تحویل نخست هنوز در حال اجرا باشد، مورد تکراری با `IDEMPOTENCY_KEY_IN_USE` رد می‌شود و Nest خطا را Log می‌کند. در یک Transport که پیام‌ها را Acknowledge می‌کند (مانند RabbitMQ یا Kafka)، آن تحویل را به‌عنوان پردازش‌شده Acknowledge نکنید. اجازه دهید Transport آن را بعداً دوباره تحویل دهد تا در آن زمان نادیده گرفته شود.

در هر دو حالت، پیک تنها یک بار رزرو می‌شود. تلاش‌های مجدد پرداخت HTTP از ابتدا Event تکراری تولید نمی‌کنند، زیرا Request در صورت Replay هرگز به `OrdersService` نمی‌رسد.

#### تنظیم TTLها و مدیریت خطا

مقادیر پیش‌فرض نقطهٔ شروع هستند. این پیکربندی نهایی API است:

```typescript
@@filename(app.module)
IdempotencyModule.forRootAsync({
  useFactory: () => ({
    scope: (req: { user?: User }) => req.user?.id,
    encryption: {
      // Newest first: seal with the first key, open with any of them.
      keys: process.env.IDEMPOTENCY_KEYS!.split(','),
    },
    // Longer than the app keeps retrying a queued payment (24 hours).
    ttl: '48h',
    // A crashed instance blocks a key for at most 45 seconds. While a
    // charge runs, its lock is renewed every 15 seconds.
    lockTtl: '45s',
    // How long a client waits after a 409 before it asks again.
    retryAfter: '2s',
  }),
}),
```

برای تعیین مدت‌زمان، تعداد میلی‌ثانیه‌ها یا رشته‌ای مانند `'45s'`، `'48h'` یا `'7d'` وارد کنید. مقداری که Parse نشود برنامه را هنگام راه‌اندازی با خطایی که نام گزینه را ذکر می‌کند متوقف می‌کند.

- **`ttl`** (پیش‌فرض: `'24h'`) مدت‌زمانی است که یک نتیجهٔ تکمیل‌شده می‌تواند Replay شود. باید طولانی‌تر از بیشترین مدتی باشد که یک Client به تلاش مجدد ادامه می‌دهد. اپلیکیشن پرداخت‌های آفلاین را تا یک روز در صف نگه می‌دارد، بنابراین اینجا 48 ساعت است. پس از `ttl`، کلید فراموش می‌شود و تلاش مجدد Handler را دوباره اجرا می‌کند. در این برنامه، مبلغ دوباره از کارت کسر نمی‌شود و در عوض خطای 409 «قبلاً پرداخت شده است» برمی‌گردد، اما مشتری رسید را دریافت نمی‌کند.
- **`lockTtl`** (پیش‌فرض: `'60s'`) مدتی است که Lock پس از ازکارافتادن نمونهٔ اجراکنندهٔ Handler معتبر می‌ماند. در طول اجرای Handler، Interceptor هر `lockTtl / 3` (اینجا هر 15 ثانیه) Lock را تمدید می‌کند؛ بنابراین پرداختی که بیش از 45 ثانیه طول بکشد همچنان آن را حفظ می‌کند و تلاش مجدد کد 409 می‌گیرد. وقتی تمدیدها متوقف شوند، Lock در پایان مهلت اعتبارش منقضی می‌شود و در تلاش بعدی می‌توان کلید را گرفت. `lockTtl` کوتاه‌تر پس از توقف ناگهانی، کلیدها را زودتر آزاد می‌کند اما دفعات تمدید بیشتری دارد. اگر Store برای تمدید Lock در دسترس نباشد، Interceptor هشداری مبنی بر از دست رفتن Lock Log می‌کند.
- **`maxLockHold`** (پیش‌فرض: `'1h'`) حداکثر مدتی است که Lock در طول اجرای Handler تمدید می‌شود. اگر Handler بیش از این مدت معلق بماند، تمدید Lock متوقف می‌شود؛ بنابراین Lock آن پس از `lockTtl` منقضی می‌شود و یک تلاش مجدد ممکن است Handler را برای بار دوم اجرا کند. اگر Handler در نهایت تمام شود، نتیجه‌اش تنها در صورتی ذخیره می‌شود که هیچ تلاش مجددی کلید را تصاحب نکرده باشد.
- **`retryAfter`** (پیش‌فرض: `'1s'`) مقدار Header `Retry-After` روی پاسخ 409 به ثانیهٔ کامل است. کسر از کارت معمولاً یک یا دو ثانیه زمان می‌برد؛ بنابراین API از Clientها می‌خواهد به‌جای یک ثانیه، 2 ثانیه صبر کنند.

Decorator `@Idempotent()` گزینه‌های `required`، `ttl`، `lockTtl`، `maxLockHold`، `retryAfter`، `keyFrom`، `scope`، `fingerprint` و `storeIf` را می‌پذیرد که گزینه‌های Module را برای آن Handler بازنویسی می‌کنند. گزینهٔ `fingerprint` مشخص می‌کند تلاش مجدد چه چیزهایی را باید تکرار کند، برای مثال Body بدون Timestamp سمت Client؛ متد و URL همیشه در محاسبهٔ Fingerprint لحاظ می‌شوند. این Decorator روی کلاس یک Controller یا Resolver نیز کار می‌کند و Handlerهای تغییردهندهٔ وضعیت را پوشش می‌دهد: Routeهای GET و Queryهای GraphQL نادیده گرفته می‌شوند مگر اینکه `@Idempotent()` اختصاصی خودشان را داشته باشند. `@Idempotent()` اختصاصی یک Handler با گزینه‌های کلاس ادغام می‌شود؛ بنابراین `required: true` در سطح کلاس همچنان روی هر Handler که تنها `lockTtl` را تنظیم کرده، اعمال می‌شود.

تابع `scope` برای هر نوع Handler اجرا می‌شود و ورودی آن به نوع Handler بستگی دارد: Request برای HTTP و GraphQL، اما Payload پیام برای یک Microservice Handler. در برنامه‌ای که هر دو را از یک `IdempotencyModule` ارائه می‌دهد، به‌جای تابع، شیئی با یک تابع به‌ازای هر Context زیر کلیدهای `http`، `graphql` و `rpc` به `scope` بدهید. هر تابع برای ورودی همان Context دارای Type است و Context بدون تابع دارای Scope نخواهد بود.

همهٔ نتایج ذخیره نمی‌شوند. به‌صورت پیش‌فرض هر نتیجه‌ای با کد وضعیت کمتر از 500 ذخیره می‌شود:

| نتیجه                                                                       | پیش‌فرض                                                      | دلیل                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| 2xx                                                                         | ذخیره و Replay می‌شود                                        | پرداخت موفق بوده است                                       |
| 4xx `HttpException` (اعتبارسنجی 400، ردشده 402، 404، 409 از پیش پرداخت‌شده) | ذخیره می‌شود و در هر Replay دوباره پرتاب می‌شود              | قطعی است: همان Request همان پاسخ را می‌گیرد                |
| خطای دیگری با `status` از نوع 4xx (`AuthorizationError`، 403)               | به‌صورت Exception متناظر Nest برای آن Status ذخیره و Replay می‌شود | پکیج آن را به همان Status تبدیل می‌کند                |
| 5xx یا خطای ناشناخته (ارائه‌دهندهٔ پرداخت 503، ازکارافتادگی پایگاه‌داده)    | ذخیره نمی‌شود. کلید آزاد می‌شود تا در تلاش بعدی Handler دوباره اجرا شود | بیشتر شکست‌ها پیش از اثر جانبی رخ می‌دهند                  |
| `StreamableFile`، Streamها، `@Res()` بدون `passthrough`                     | ذخیره نمی‌شود. کلید آزاد شده و هشداری Log می‌شود             | قابل Replay نیستند                                         |

یک خطای Replay شده به‌صورت یک `HttpException` ساده با Status و Body ذخیره‌شده بازسازی می‌شود و دوباره از Exception Filterهای شما عبور می‌کند. هر Filter که `instanceof` را در برابر یک کلاس Exception سفارشی بررسی کند، هنگام Replay، کلاس پایه را می‌بیند.

گزینهٔ `storeIf` این قاعده را تغییر می‌دهد. این تابع Status و در صورت پرتاب خطا توسط Handler، خود خطا را دریافت می‌کند. برای مثال، `storeIf: () => true` خطاهای 5xx را نیز مانند Stripe ذخیره می‌کند. این موضوع برای تنها خلأ باقی‌مانده در رفتار پیش‌فرض اهمیت دارد: خطای 5xx که **پس از** اثر جانبی رخ دهد. اگر ارائه‌دهندهٔ پرداخت مبلغ را از کارت کسر کند و سپس `markPaid()` شکست بخورد، کلید آزاد می‌شود و تلاش مجدد دوباره مبلغ را کسر می‌کند. سه راه برای پر کردن این خلأ وجود دارد:

- به ارائه‌دهندهٔ پرداخت کلیدی برگرفته از شناسهٔ کاربر و Idempotency Key ارسال کنید. بیشتر ارائه‌دهندگان پرداخت Idempotency Key اختصاصی خود را می‌پذیرند، بنابراین ارائه‌دهنده نیز از کسر مجدد مبلغ جلوگیری می‌کند. Idempotency Key به‌تنهایی کافی نیست، زیرا دو کاربر می‌توانند کلید یکسانی بفرستند.
- خطاهای 5xx را برای این Handler با `storeIf` ذخیره کنید و از اپلیکیشن بخواهید پس از 5xx تلاش جدیدی آغاز کند. برای اینکه فقط خطای پس از کسر مبلغ ذخیره شود، در همان نقطه یک Exception اختصاصی پرتاب کنید و نوع آن را بررسی کنید: `storeIf: (status, error) => status < 500 || error instanceof ChargeCapturedError`.
- پرداخت و Event را در یک Transaction واحد با یک [Transactional Outbox](/reliability/outbox#prerequisites) بنویسید.

#### آزمایش کنید

Service ارسال و همچنین API را با پیکربندی `DATABASE_URL` (پس از اعمال Migrationها)، `IDEMPOTENCY_KEYS` و Sandbox ارائه‌دهندهٔ پرداخت اجرا کنید. پاسخ Sandbox حدود نیم ثانیه طول می‌کشد. از میان Headerها فقط موارد مرتبط در خروجی‌های زیر آمده‌اند.

پرداخت بدون کلید رد می‌شود:

```bash
$ curl -i localhost:3000/orders/ord_1001/pay \
    -H 'Authorization: Bearer alice-token' \
    --json '{"paymentMethod":"pm_card_visa"}'
HTTP/1.1 400 Bad Request

{"statusCode":400,"error":"Bad Request","code":"IDEMPOTENCY_KEY_REQUIRED","message":"An idempotency key is required for this operation."}
```

نخستین فراخوانی با کلید مبلغ را از کارت کسر می‌کند:

```bash
$ KEY=$(uuidgen)
$ curl -i localhost:3000/orders/ord_1001/pay \
    -H 'Authorization: Bearer alice-token' \
    -H "Idempotency-Key: $KEY" \
    --json '{"paymentMethod":"pm_card_visa"}'
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{"orderId":"ord_1001","receiptId":"ch_0001","amount":4098,"cardLast4":"4242","paidAt":"2026-09-22T11:09:25.813Z"}
```

تلاش مجدد با همان کلید دقیقاً همان رسید را با همان مقدار `paidAt` دریافت می‌کند و ارائه‌دهندهٔ پرداخت فراخوانی نمی‌شود:

```bash
$ curl -i localhost:3000/orders/ord_1001/pay \
    -H 'Authorization: Bearer alice-token' \
    -H "Idempotency-Key: $KEY" \
    --json '{"paymentMethod":"pm_card_visa"}'
HTTP/1.1 201 Created
Idempotent-Replayed: true
Content-Type: application/json; charset=utf-8

{"orderId":"ord_1001","receiptId":"ch_0001","amount":4098,"cardLast4":"4242","paidAt":"2026-09-22T11:09:25.813Z"}
```

همان کلید با کارت متفاوت یک Bug سمت Client است:

```bash
$ curl -i localhost:3000/orders/ord_1001/pay \
    -H 'Authorization: Bearer alice-token' \
    -H "Idempotency-Key: $KEY" \
    --json '{"paymentMethod":"pm_card_mastercard"}'
HTTP/1.1 422 Unprocessable Entity

{"statusCode":422,"error":"Unprocessable Entity","code":"IDEMPOTENCY_KEY_REUSED","message":"This idempotency key was already used for a different request."}
```

در نهایت، دو Request با یک کلید جدید هم‌زمان برای سفارش دیگر ارسال کنید. یکی مبلغ را کسر می‌کند و دیگری درحالی‌که ارائه‌دهندهٔ پرداخت هنوز مشغول کار است، کد 409 با `Retry-After: 2` دریافت می‌کند:

```bash
$ KEY=$(uuidgen)
$ for i in 1 2; do
  curl -s -o /dev/null -w '%{http_code} %header{retry-after}\n' \
    localhost:3000/orders/ord_1002/pay \
    -H 'Authorization: Bearer alice-token' \
    -H "Idempotency-Key: $KEY" \
    --json '{"paymentMethod":"pm_card_visa"}' &
done; wait
409 2
201
```

> info **نکته** گزینهٔ `--json` به curl نسخهٔ 7.82 یا بالاتر و `%header` در `-w` به curl نسخهٔ 7.84 یا بالاتر نیاز دارد.

#### Test کردن

در E2E Testها، پیکربندی واقعی برنامه را حفظ کنید اما Provider `DrizzleIdempotencyStore` را با یک `InMemoryIdempotencyStore` ساده بازنویسی کنید. یک نمونهٔ ساده خودش را ثبت نمی‌کند؛ بنابراین Module به Store درون‌حافظه‌ای خودش برمی‌گردد و ازآنجاکه Nest هرگز `DrizzleIdempotencyStore` را نمی‌سازد، برنامه هیچ Query به پایگاه‌داده نمی‌فرستد (یک Pool مربوط به node-postgres در نخستین Query متصل می‌شود، بنابراین `DrizzleModule` نیز هیچ اتصالی باز نمی‌کند). کلید رمزنگاری همچنان از `IDEMPOTENCY_KEYS` می‌آید؛ بنابراین آن را در محیط Test، برای مثال با `test.env` در `vitest.config.mts` تنظیم کنید.

ارائه‌دهندهٔ پرداخت را با یک تأخیر کوچک Mock کنید تا پردازش دو Request که هم‌زمان ارسال می‌شوند، هم‌پوشانی داشته باشد:

```typescript
@@filename(test/pay-order.e2e-spec)
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { InMemoryIdempotencyStore } from '@nestjs/idempotency';
import { Test } from '@nestjs/testing';
import { setTimeout } from 'node:timers/promises';
import { EMPTY } from 'rxjs';
import request from 'supertest';
import type { MockInstance } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DrizzleIdempotencyStore } from '../src/idempotency/drizzle-idempotency.store.js';
import { SHIPPING_SERVICE } from '../src/orders/orders.service.js';
import { PaymentProviderClient } from '../src/payments/payment-provider.client.js';

describe('POST /orders/:id/pay', () => {
  let app: INestApplication;
  let charge: MockInstance<PaymentProviderClient['charge']>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DrizzleIdempotencyStore)
      .useValue(new InMemoryIdempotencyStore())
      .overrideProvider(SHIPPING_SERVICE)
      .useValue({ emit: () => EMPTY })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.listen(0, '127.0.0.1');

    charge = vi.spyOn(app.get(PaymentProviderClient), 'charge').mockImplementation(async (input) => {
      await setTimeout(100); // slow enough for duplicates to overlap
      return {
        id: 'ch_test',
        amount: input.amount,
        cardLast4: '4242',
        reference: input.reference,
        createdAt: new Date().toISOString(),
      };
    });
  });

  afterEach(() => app.close());

  const pay = (key: string) =>
    request(app.getHttpServer())
      .post('/orders/ord_1001/pay')
      .set('Authorization', 'Bearer alice-token')
      .set('Idempotency-Key', key)
      .send({ paymentMethod: 'pm_card_visa' });

  it('charges once when the app retries', async () => {
    const first = await pay('key-1').expect(201);
    const retry = await pay('key-1').expect(201).expect('Idempotent-Replayed', 'true');

    expect(retry.body).toEqual(first.body);
    expect(charge).toHaveBeenCalledTimes(1);
  });

  it('rejects a duplicate that arrives while the first is in flight', async () => {
    const [a, b] = await Promise.all([pay('key-2'), pay('key-2')]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(charge).toHaveBeenCalledTimes(1);
  });
});
```

پس از مقداردهی اولیهٔ برنامه، `app.get(IdempotencyStorage).source` Store مورد استفاده (در اینجا نمونهٔ درون‌حافظه‌ای) را برمی‌گرداند. متد `peek(key)` آن Record خام زیر یک کلید Record مانند `usr_alice:key-1` (`state`، `fingerprint` و `response`) را برای Assertهایی مانند «پرداخت ردشده ذخیره شده است» برمی‌گرداند. Store اختصاصی خود را جداگانه با مجموعهٔ Contract Test از بخش [ذخیره‌سازی کلیدها در PostgreSQL](/reliability/idempotency#ذخیرهسازی-کلیدها-در-postgresql) در برابر یک Server واقعی آزمایش کنید. اگر می‌خواهید به‌جای آن Drizzle Store را در E2E Testها نگه دارید، پایگاه‌دادهٔ ثبت‌شده توسط `DrizzleModule` را با `overrideProvider(getDrizzleToken()).useValue(db)` (`getDrizzleToken` از `@nestjs/drizzle` می‌آید) جایگزین کنید، که در آن `db` یک پایگاه‌دادهٔ Drizzle روی PGlite است که Migrationهای شما روی آن اعمال شده‌اند. پروژهٔ نمونه رمزنگاری، GraphQL، Eventها و تنظیمات را به همین روش آزمایش می‌کند.

برای اطلاعات بیشتر دربارهٔ راه‌اندازی Testها، بخش [End-to-End Testing](/fundamentals/testing#end-to-end-testing) را ببینید.

#### چک‌لیست Production

- یک Store مشترک (پایگاه‌داده یا Redis) ثبت کنید، حتی برای یک نمونهٔ منفرد: Recordهای درون‌حافظه‌ای در هر راه‌اندازی مجدد یا Deploy از بین می‌روند و تلاش مجدد پس از آن Handler را دوباره اجرا می‌کند. مجموعهٔ Contract Test را با گزینهٔ `concurrent` فعال روی آن اجرا کنید. در Production، برنامه بدون Store راه‌اندازی نمی‌شود مگر اینکه `allowInMemoryStorage` تنظیم شده باشد. در Redis، `maxmemory-policy noeviction` را پیکربندی کنید. اگر Record پیش از انقضا Evict شود، ممکن است مبلغ دوباره از کارت کسر شود و ازآنجاکه هر Record مربوط به Idempotency دارای TTL است، سیاست‌های `volatile-*` نیز آن‌ها را Evict می‌کنند.
- روی هر Endpoint که پول جابه‌جا می‌کند یا چیزی می‌سازد که تکرار آن برای مشتری محسوس است، `required: true` را تنظیم کنید.
- برای هر Endpoint که در دسترس Client است، گزینهٔ `scope` را تنظیم کنید. بدون آن، کلید یک کاربر می‌تواند پاسخ کاربر دیگری را Replay کند. Module هنگام فراخوانی Handler بدون Scope توسط کاربر واردشده هشدار Log می‌کند.
- Interceptor مربوط به Idempotency را بیرون از سایر Interceptorهای سراسری نگه دارید. Interceptorهای سراسری به ترتیب ثبت اجرا می‌شوند و Providerهای `APP_INTERCEPTOR` در `AppModule` پیش از Providerهای متناظر در Moduleهای واردشده به آن ثبت می‌شوند. بنابراین این Interceptorها در لایه‌ای بیرون از Interceptor مربوط به Idempotency اجرا می‌شوند و تمام Replayها را می‌بینند. Module هنگام راه‌اندازی دربارهٔ آن‌ها هشدار می‌دهد و اگر یکی از آن‌ها `ClassSerializerInterceptor` باشد از شروع خودداری می‌کند، زیرا Replay یک شیء ساده به آن تحویل می‌دهد و Fieldهایی را که `@Exclude()` پنهان می‌کند ارسال می‌کند. چنین Interceptorهایی را با `app.useGlobalInterceptors()` در `main.ts` یا در یک Module Import شده پس از `IdempotencyModule` ثبت کنید.
- در یک Store پایگاه‌داده‌ای، جدول آن را از طریق Migrationهای خود بسازید، اندازهٔ Connection Pool را برای دستورات آن تنظیم کنید، ساعت نمونه‌ها را همگام نگه دارید و `prune()` را طبق زمان‌بندی فراخوانی کنید.
- `ttl` را بالاتر از پنجرهٔ تلاش مجدد Client نگه دارید. `lockTtl` تنها نیاز دارد یک توقف ناگهانی را پوشش دهد، زیرا Lock در طول اجرای Handler تمدید می‌شود.
- Eventها را زیر نظر بگیرید. `IdempotencyEvents` تزریق‌پذیر است و جریان `events$` آن هر Replay، هر رد شدن همراه با `code` آن و هر Lock ازدست‌رفته را گزارش می‌دهد. همین Eventها روی کانال‌های Diagnostics `nestjs:idempotency:replayed`، `nestjs:idempotency:rejected` و `nestjs:idempotency:lock-lost` برای ابزارهای Tracing منتشر می‌شوند. روی `lock-lost` هشدار تنظیم کنید: به این معناست که نتیجهٔ تلاش در Store نیست (به‌دلیل شکست تمدیدها در اثر در دسترس نبودن Store یا مسدود شدن Event Loop بیش از `lockTtl`، یا شکست Store هنگام نوشتن نتیجه) و یک تلاش مجدد ممکن است Handler را دوباره اجرا کند.
- هنگامی که پاسخ‌ها حاوی داده‌های شخصی یا پرداخت هستند، `encryption` را پیش از ذخیره شدن نخستین Record در Endpoint روشن کنید. کلیدها را در Secret Manager نگه دارید، برای تعویضشان سه گام بالا را انجام دهید و هرگز کلیدی را پیش از گذشت `ttl` حذف نکنید.
- به ارائه‌دهندهٔ پرداخت کلیدی برگرفته از شناسهٔ کاربر و Idempotency Key ارسال کنید تا شکست پس از کسر مبلغ پوشش داده شود.
- هنگامی که چند Service یک Redis مشترک دارند، به هر کدام پیشوند کلید اختصاصی (`idem:` در Store) یا پایگاه‌دادهٔ مجزا بدهید. کلیدهای Record تنها درون یک Service یکتا هستند: دو Service می‌توانند هر دو یک کلاس Handler هم‌نام داشته باشند و یک Client ممکن است یک کلید را به هر دو بفرستد.
- بررسی وضعیت را در Service، ترجیحاً به‌صورت یک Update شرطی در پایگاه‌داده، نگه دارید. یک Idempotency Key از پردازش تکراری یک اقدام جلوگیری می‌کند، اما اگر کاربر دو بار روی دکمه بزند و دو کلید ساخته شود، دو اقدام مجزا انجام داده است.
- به مرورگرها اجازهٔ ارسال Header را بدهید. برای Clientهای Cross-Origin، `Idempotency-Key` را به `allowedHeaders` در CORS و `Idempotent-Replayed` و `Retry-After` را به `exposedHeaders` اضافه کنید.
- پاسخ‌های Idempotent را کوچک نگه دارید. کل Response Body ذخیره می‌شود و پکیج هنوز محدودیت اندازه ندارد.

#### قرارداد Store

در این آموزش Store با Drizzle، TypeORM و Redis نوشته شد. این بخش وظایف هر `IdempotencyStore` را برای نوشتن آن با ORM دیگری خلاصه می‌کند. بخش «Implementing a store» در README مربوط به پکیج تمام متد‌ها را با جزئیات شرح داده است.

**ثبت کردن.** Store یک Provider معمولی از نوع Singleton است که در Constructor خود `registerSource(this)` را روی `IdempotencyStorage` تزریق‌پذیر فراخوانی می‌کند. Registry بلافاصله ساختار را بررسی می‌کند، ثبت دوم را فقط با گزینهٔ `replace: true` می‌پذیرد و هنگام مقداردهی اولیهٔ `IdempotencyModule` قفل می‌شود و نام Store مورد استفاده را Log می‌کند. اگر چیزی ثبت نشود، Module از `InMemoryIdempotencyStore` استفاده می‌کند که نمی‌توان آن را بین نمونه‌ها به اشتراک گذاشت و Recordهای خود را در راه‌اندازی مجدد از دست می‌دهد. در حالت `NODE_ENV=production`، راه‌اندازی با خطا متوقف می‌شود مگر اینکه `allowInMemoryStorage: true` تنظیم شود که از دست رفتن Recordها را در هر راه‌اندازی مجدد یا Deploy می‌پذیرد.

**متد‌ها.** هر چهار مورد Atomic هستند: هر کدام تعیین می‌کنند چه کسی دارندهٔ یک کلید است و اگر خواندن و نوشتن دو عملیات جداگانه باشند، ممکن است هر یک از دو Request همان Handler را اجرا کند و مبلغ دو بار کسر شود. هدف این پکیج جلوگیری از همین مشکل است. هیچ‌کدام Transaction شما را دریافت نمی‌کنند: یک Record مربوط به Idempotency مستقل نوشته می‌شود و هرگز بخشی از Business Transaction شما نیست.

| متد | وظیفه | نحوهٔ حفظ Atomic بودن |
| --- | --- | --- |
| `acquire(key, owner, fingerprint, lockTtl)` | Lock را روی کلید آزاد یا منقضی‌شده می‌گیرد یا Record یافت‌شده را برمی‌گرداند | یک Insert که یک ردیف منقضی‌شده را در همان دستور تصاحب می‌کند، تا از میان فراخوانی‌کنندگان هم‌روند دقیقاً یکی برنده شود و بقیه Record برنده را بخوانند |
| `complete(key, owner, response, ttl)` | Lock فعال Owner را به یک Record تکمیل‌شده تبدیل می‌کند | یک Compare-and-Set: بررسی Owner و انقضا در `WHERE` دستور نوشتن انجام می‌شود |
| `release(key, owner)` | Lock فعال Owner را حذف می‌کند تا تلاش مجدد بتواند Handler را اجرا کند | یک Compare-and-Set، همانند `complete()` |
| `extend(key, owner, lockTtl)` | Lock فعال Owner را تمدید می‌کند | یک Compare-and-Set، همانند `complete()` |

**با Prisma.** Storeهای Drizzle و TypeORM الگو هستند، با همان جدول:

- **`acquire()`** یک `INSERT ... ON CONFLICT (key_hash) DO UPDATE ... WHERE expires_at <= now RETURNING` است. متد `upsert()` در Prisma شرطی روی Update ندارد؛ بنابراین از `$queryRaw` استفاده کنید. هنگامی که هیچ ردیفی برنگشت، مانند سایر Storeها Record را بخوانید.
- **`complete()`، `release()` و `extend()`** Owner و انقضا را در `WHERE` قرار می‌دهند و تعداد ردیف‌ها را می‌شمارند: `updateMany()` یا `deleteMany()` با `keyHash`، `owner` و شرط `gt: now` روی `expiresAt` در `where` و بررسی `count === 1`. از `update()` پس از `findUnique()` استفاده نکنید، چون در این حالت خواندن پیش از نوشتن و جدا از آن انجام می‌شود.
- **ستون Response** در هر ORM از نوع `json` است نه `jsonb`: نوع `jsonb` نویسهٔ `\u0000` درون یک رشته را رد می‌کند و یک Response Body می‌تواند حاوی آن باشد.

Store را با مجموعهٔ `@nestjs/idempotency/testing` **آزمایش کنید**، همان‌طور که برای Storeهای Drizzle، TypeORM و Redis انجام می‌شود. `idempotencyStoreContract()` موارد Test را برای هر Test Runner برمی‌گرداند. `concurrent: true` تعداد 16 فراخوانی‌کننده را برای هر کلید به رقابت می‌گذارد؛ آن را روی PostgreSQL با Connection Pool اجرا کنید، جایی که فراخوانی‌ها واقعاً هم‌پوشانی دارند. `advanceTime` ساعت Store را برای موارد انقضا جلو می‌برد و بدون آن، Testها تا انقضای واقعی منتظر می‌مانند.

#### مرجع

##### گزینه‌های Module

`IdempotencyModule.forRoot()` گزینه‌های زیر را می‌پذیرد. `forRootAsync()` گزینه‌های `isGlobal` و `imports` را در سطح بالا، کنار `useFactory`، `useClass` یا `useExisting` می‌پذیرد و Factory بقیه را برمی‌گرداند. تمام گزینه‌ها به‌جز `header`، `replayHeaders`، `storeTimeout`، `encryption`، `allowInMemoryStorage` و `isGlobal` می‌توانند به‌ازای هر کلاس یا Handler در `@Idempotent()` نیز تنظیم شوند و هنگام ادغام با گزینه‌های Module، به‌ازای هر Field اولویت دارند.

| گزینه | نوع | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `required` | `boolean` | `false` | فراخوانی‌های بدون کلید را با `IDEMPOTENCY_KEY_REQUIRED` رد می‌کند. بخش [Idempotent کردن Endpoint پرداخت](/reliability/idempotency#idempotent-کردن-endpoint-پرداخت) را ببینید. |
| `scope` | تابع، شیء یا `false` | ندارد | فضای نام کلید، مانند شناسهٔ کاربر. یک شیء به‌ازای هر Context یک تابع زیر `http`، `graphql` و `rpc` دارد. `false` عمداً یک فضای نام مشترک می‌سازد. |
| `ttl` | `Duration` | `'24h'` | مدت‌زمان قابل Replay بودن یک نتیجهٔ تکمیل‌شده. بخش [تنظیم TTLها و مدیریت خطا](/reliability/idempotency#تنظیم-ttlها-و-مدیریت-خطا) را ببینید. |
| `lockTtl` | `Duration` | `'60s'` | مدت اعتبار Lock فعال پس از توقف تمدیدها. Lock هر `lockTtl / 3` تمدید می‌شود. |
| `maxLockHold` | `Duration` | `'1h'` | حداکثر مدتی که Lock در طول اجرای Handler تمدید می‌شود. بخش [تنظیم TTLها و مدیریت خطا](/reliability/idempotency#تنظیم-ttlها-و-مدیریت-خطا) را ببینید. |
| `retryAfter` | `Duration` | `'1s'` | زمان انتظار ارسالی با `IDEMPOTENCY_KEY_IN_USE` به ثانیهٔ کامل (گردشده به بالا). |
| `keyFrom` | منبع، یا یک منبع به‌ازای هر Context | ادامه را ببینید | محل خواندن کلید: `header`، `arg` (GraphQL)، `payload` (Microserviceها) یا تابعی از `ExecutionContext`. |
| `fingerprint` | `(payload, context) => unknown` | کل Payload | آنچه تلاش مجدد باید تکرار کند. متد و URL، Field در GraphQL یا الگوی پیام و Scope همیشه در محاسبهٔ Fingerprint لحاظ می‌شوند. |
| `storeIf` | `(status, error) => boolean` | `status < 500` | کدام نتایج ذخیره و Replay می‌شوند. بقیه کلید را آزاد می‌کنند. |
| `header` | `string` | `'Idempotency-Key'` | نام HTTP Header مورد استفاده (که در GraphQL نیز خوانده می‌شود) و نام Transport Header برای Microserviceها. |
| `replayHeaders` | `string[]` | ندارد | Response Headerهایی که علاوه‌بر `Location`، `Content-Type`، `Content-Language`، `Content-Location`، `ETag` و `Last-Modified` Replay می‌شوند. `Set-Cookie` و Headerهایی که پلتفرم برای هر Response می‌نویسد هنگام راه‌اندازی رد می‌شوند. |
| `storeTimeout` | `Duration` | `'10s'` | حداکثر مدت‌زمان مجاز برای هر فراخوانی Store (`acquire()`، `complete()`، `release()` و `extend()`). بخش [خطاها](/reliability/idempotency#خطاها) را ببینید. |
| `encryption` | شیئی دارای `keys` | خاموش | رمزنگاری AES-256-GCM روی Recordهای ذخیره‌شده. `keys` فهرستی از `Buffer`های 32 بایتی یا رشته‌های دست‌کم 32 کاراکتری است که جدیدترین کلید در ابتدای آن قرار می‌گیرد. بخش [رمزنگاری رسیدهای ذخیره‌شده](/reliability/idempotency#رمزنگاری-رسیدهای-ذخیرهشده) را ببینید. |
| `allowInMemoryStorage` | `boolean` | `false` | به یک برنامهٔ Production اجازه می‌دهد بدون Store ثبت‌شده شروع شود. |
| `isGlobal` | `boolean` | `true` | Module را به‌صورت سراسری ثبت می‌کند. |

برای تعیین مدت‌زمان، تعداد میلی‌ثانیه‌ها یا رشته‌ای مانند `'45s'`، `'48h'` یا `'7d'` وارد کنید.

کلید به‌صورت پیش‌فرض از منابع زیر می‌آید:

| Context | منبع پیش‌فرض |
| --- | --- |
| HTTP | Header `Idempotency-Key` (گزینهٔ `header`) |
| GraphQL | Argument `idempotencyKey` در Mutation، سپس Header |
| Microserviceها | Property `idempotencyKey` در Payload، سپس Transport Header نام‌گذاری‌شده توسط `header` |

هر کلید از 1 تا 255 کاراکتر قابل‌چاپ ASCII تشکیل می‌شود. اگر کلید در Payload عدد باشد، ارقام آن به‌عنوان کلید در نظر گرفته می‌شوند.

##### Eventها

`IdempotencyEvents.events$` تمام Eventها را منتشر می‌کند و هر کدام روی یک کانال Diagnostics نیز منتشر می‌شود. هر Payload دارای `type`، `context` (`'http'`، `'graphql'` یا `'rpc'`)، `handler` (مانند `OrdersController.pay`)، `key` و در صورت وجود `scope` است.

| نوع | کانال | Type مربوط به Payload | سایر Fieldها | زمان وقوع |
| --- | --- | --- | --- | --- |
| `replayed` | `nestjs:idempotency:replayed` | `IdempotencyReplayedEvent` | `status` | یک تلاش مجدد نتیجهٔ ذخیره‌شده را گرفت یا یک Event تکراری نادیده گرفته شد |
| `rejected` | `nestjs:idempotency:rejected` | `IdempotencyRejectedEvent` | `code`، `status` | یک فراخوانی پیش از اجرای Handler رد شد. برای `IDEMPOTENCY_KEY_REQUIRED` و `IDEMPOTENCY_KEY_INVALID` مقدار `key` وجود ندارد. |
| `lock-lost` | `nestjs:idempotency:lock-lost` | `IdempotencyLockLostEvent` | `phase` (`'extend'`، `'complete'` یا `'release'`) | نتیجهٔ تلاش در Store نیست، بنابراین تلاش مجدد ممکن است Handler را دوباره اجرا کند |

`IdempotencyEvent` یک Union از هر سه نوع Payload است.

##### خطاها

هنگام رد شدن فراخوانی، یکی از کدهای زیر از نوع `IdempotencyErrorCode` برگردانده می‌شود. در HTTP، کد در Response Body است. در GraphQL، در `extensions` خطای Field به‌همراه `httpStatus` و برای 409 به‌همراه `retryAfter` قرار دارد. در Microserviceها، Payload مربوط به `RpcException` دارای `status`، `code`، `statusCode`، `message` و برای 409 دارای `retryAfter` است.

| کد | Status | پیام | علت |
| --- | --- | --- | --- |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | An idempotency key is required for this operation. | نبود کلید، با `required: true` |
| `IDEMPOTENCY_KEY_INVALID` | 400 | The idempotency key must be 1 to 255 printable ASCII characters. | کلید بیش از حد طولانی، دارای کاراکترهای دیگر، یا غیررشته‌ای و غیرعددی |
| `IDEMPOTENCY_KEY_IN_USE` | 409، با `Retry-After` | A request with this idempotency key is still being processed. | فراخوانی نخست با این کلید هنوز در حال اجرا است |
| `IDEMPOTENCY_KEY_REUSED` | 422 | This idempotency key was already used for a different request. | همان کلید با Fingerprint متفاوت |
| `IDEMPOTENCY_RECORD_UNREADABLE` | 500 | The stored result for this idempotency key could not be read. | رمزگشایی Record ذخیره‌شده شکست خورده است، مثلاً به‌دلیل حذف کلید آن |

هر فراخوانی Store در صورتی که بیش از `storeTimeout` طول بکشد، شکست می‌خورد. Timeout در `acquire()` باعث شکست Request با `IdempotencyStoreTimeoutError` (Export شده از `@nestjs/idempotency`) می‌شود. Timeout در `complete()` یا `release()` به‌صورت یک Lock ازدست‌رفته گزارش می‌شود و نتیجه همچنان به فراخوانی‌کننده ارسال می‌شود.
