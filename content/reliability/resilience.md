### Resilience

پکیج `@nestjs/resilience` قابلیت‌های Retry، Timeout، Circuit Breaker، Bulkhead و Fallback را در قالب Decorator به Controllerها، Resolverها، Message Handlerها و Gatewayها اضافه می‌کند.

دیر یا زود، هر برنامه‌ای که سامانهٔ دیگری را فراخوانی می‌کند با سامانه‌ای کند یا از دسترس خارج‌شده روبه‌رو می‌شود. بدون یک راهکار مشخص، یک وابستگی کند Request Handlerهای شما را اشغال می‌کند، Clientها تا پایان مهلت تعیین‌شدهٔ خود منتظر می‌مانند و تلاش‌های مجدد در هر لایه فشار روی Service را که از قبل زیر بار است بیشتر می‌کنند.

`@nestjs/resilience` ابزارهای معمول را در قالب Decorator در اختیار شما می‌گذارد: **Retry**، **Timeout**، **Circuit Breaker**، **Bulkhead** و **Fallback**. این ابزارها روی **Entrypointها** در برنامهٔ شما اعمال می‌شوند، یعنی Controllerها، GraphQL Resolverها، Message Handlerهای Microservice و WebSocket Gatewayها. برای کدهای درون Serviceها، همان تنظیمات به‌صورت Policy Object در دسترس هستند. یک Global Interceptor واحد Decoratorها را اعمال می‌کند، بنابراین رفتار آن‌ها روی هر Transport یکسان است و هر شکست به خطای بومی همان Transport تبدیل می‌شود. برای نمونه روی HTTP، یک Timeout پاسخ `504 Gateway Timeout` و یک Circuit Breaker باز پاسخ `503 Service Unavailable` همراه با Header `Retry-After` برمی‌گرداند.

در این آموزش، API سفارش‌های یک فروشگاه آنلاین غذا و لوازم گربه را در برابر اختلال‌ها مقاوم می‌کنید. در مرحلهٔ تسویه‌حساب، برنامه هزینهٔ ارسال را از شرکت حمل‌ونقل استعلام می‌گیرد و API استعلام قیمت شرکت حمل‌ونقل در بهترین حالت کند است و گاهی از دسترس خارج می‌شود. در پایان، کندی API شرکت حمل‌ونقل تسویه‌حساب را حداکثر حدود سه ثانیه به تأخیر می‌اندازد. به‌محض اینکه مشخص شود شرکت حمل‌ونقل از دسترس خارج شده است، برنامه در مرحلهٔ تسویه‌حساب دیگر منتظر پاسخ آن نمی‌ماند: مشتریان به‌جای خطا، نرخ ثابت ارسال را می‌بینند و یک Job پس‌زمینه تا زمانی که API شرکت حمل‌ونقل دوباره در دسترس قرار بگیرد، آن را فراخوانی نمی‌کند.

#### پیش‌نیازها

در این آموزش فرض بر این است که یک `OrdersModule` دارید که `OrdersService` را Export می‌کند. این Service به متد‌های زیر نیاز دارد: `findOne(id)` (که برای شناسهٔ ناشناخته `NotFoundException` پرتاب می‌کند)، `findAll()`، `update(id, changes)` و `exportCsv()`. ساختار سفارش‌ها به این شکل است:

```typescript
@@filename(orders/order)
export interface OrderItem {
  productId: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'paid' | 'shipped';
}

export function subtotal(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
```

پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/resilience
```

بخش [تلاش مجدد ایمن برای یک POST](/reliability/resilience#تلاش-مجدد-ایمن-برای-یک-post) همچنین از `@nestjs/idempotency` استفاده می‌کند (بخش [Idempotency Keyها](/reliability/idempotency) را ببینید).

#### ثبت Module

`ResilienceModule` را در Root Module Import کنید. مقادیر پیش‌فرض Fieldها و یک Preset با نام `carrier` را پیکربندی کنید که نحوهٔ برخورد برنامه با شرکت حمل‌ونقل را توصیف می‌کند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { ResilienceModule } from '@nestjs/resilience';
import { OrdersModule } from './orders/orders.module.js';
import { ShippingModule } from './shipping/shipping.module.js';

@Module({
  imports: [
    ResilienceModule.forRoot({
      defaults: {
        timeout: '5s',
        retry: { attempts: 3, backoff: { delay: '200ms', maxDelay: '2s' } },
      },
      presets: {
        carrier: {
          timeout: '2s',
          retry: { attempts: 2 },
          circuitBreaker: { failureRateThreshold: 50, minimumCalls: 10, openDuration: '30s' },
        },
      },
    }),
    OrdersModule,
    ShippingModule,
  ],
})
export class AppModule {}
```

این دو گزینه کارهای متفاوتی انجام می‌دهند:

- `defaults` مقادیر پیش‌فرض Fieldهای هر مرحله‌ای را پر می‌کند که یک Decorator یا Preset آن را فعال کرده است. مقادیر پیش‌فرض هرگز به‌خودی‌خود مرحله‌ای را فعال نمی‌کنند. در اینجا، یک Retry ابتدا مدت‌زمانی تصادفی بین 0 و 200 ms (`delay`) منتظر می‌ماند، سپس تا 400 ms و هر بار سقف زمان انتظار دو برابر می‌شود تا به سقف 2 ثانیه (`maxDelay`) برسد. یک `@Timeout()` بدون آرگومان به معنای 5 ثانیه است.
- `presets` مجموعه‌های نام‌گذاری‌شده‌ای از مراحل را نگه می‌دارد، معمولاً یکی به‌ازای هر وابستگی. Preset مربوط به `carrier` به هر تلاش 2 ثانیه فرصت می‌دهد، حداکثر 2 تلاش انجام می‌دهد و یک Circuit Breaker اضافه می‌کند. تمام Routeها، Handlerها و Serviceهایی که از این Preset استفاده می‌کنند، این Breaker را **با نام `carrier` به اشتراک می‌گذارند**. شرکت حمل‌ونقل یک وابستگی است و به همین دلیل یک Breaker دارد.

هر گزینهٔ دارای مقدار زمانی، میلی‌ثانیه یا رشته‌ای مانند `'200ms'`، `'2s'` یا `'30s'` را می‌پذیرد.

این Module سراسری است، بنابراین آن را یک بار در Root Module Import کنید. یک Interceptor در سطح کل برنامه ثبت می‌کند که برای Handlerهای بدون Resilience Decorator، به‌جز نگاشت خطا، کاری انجام نمی‌دهد. Module هنگام راه‌اندازی پیکربندی خود را بررسی می‌کند. ناشناخته بودن نام Preset، نامعتبر بودن مدت‌زمان یا عدد (مانند `NaN` حاصل از یک Environment Variable تنظیم‌نشده)، نبود متد مربوط به Fallback یا تعریف دو پیکربندی متفاوت برای یک Breaker با نام یکسان باعث می‌شود راه‌اندازی برنامه شکست بخورد و خطا به اولین Request موکول نشود. برای ساخت گزینه‌ها از روی پیکربندی از `ResilienceModule.forRootAsync()` استفاده کنید.

#### تعیین بودجهٔ زمانی برای Route استعلام قیمت

با یک Client برای شرکت حمل‌ونقل شروع کنید. هر متد یک `AbortSignal` می‌گیرد و آن را به `fetch()` ارسال می‌کند:

```typescript
@@filename(shipping/carrier.client)
import { Injectable } from '@nestjs/common';
import type { Order } from '../orders/order.js';

export interface ShippingQuote {
  service: string;
  price: number;
  estimatedDays: number;
}

export interface Shipment {
  id: string;
  reference: string;
  trackingNumber: string;
}

export class CarrierError extends Error {
  constructor(readonly status: number) {
    super(`The carrier answered with status ${status}`);
  }
}

@Injectable()
export class CarrierClient {
  private readonly baseUrl = process.env.CARRIER_URL ?? 'https://api.carrier.example.com';

  getQuotes(order: Order, signal: AbortSignal): Promise<ShippingQuote[]> {
    return this.post('/v2/quotes', { reference: order.id, items: order.items }, signal);
  }

  /** The carrier returns the existing shipment when it has seen the reference before. */
  createShipment(order: Order, signal: AbortSignal): Promise<Shipment> {
    return this.post('/v2/shipments', { reference: order.id, items: order.items }, signal);
  }

  private async post<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) {
      throw new CarrierError(response.status);
    }
    return (await response.json()) as T;
  }
}
```

Service این Signal را به Client می‌دهد. همچنین فهرستی از نرخ‌های ثابت و متدی برای ثبت ارسال محموله دارد که در ادامه به‌ترتیب در Circuit Breaker و هنگام تلاش مجدد برای POST به کار می‌روند:

```typescript
@@filename(shipping/shipping.service)
import { Injectable } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service.js';
import { CarrierClient, type Shipment, type ShippingQuote } from './carrier.client.js';

@Injectable()
export class ShippingService {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly carrierClient: CarrierClient,
  ) {}

  async getQuotes(orderId: string, signal: AbortSignal): Promise<ShippingQuote[]> {
    const order = await this.ordersService.findOne(orderId);
    return this.carrierClient.getQuotes(order, signal);
  }

  flatRateQuotes(): ShippingQuote[] {
    return [{ service: 'flat-rate', price: 4.99, estimatedDays: 5 }];
  }

  async createShipment(orderId: string, signal: AbortSignal): Promise<Shipment> {
    const order = await this.ordersService.findOne(orderId);
    return this.carrierClient.createShipment(order, signal);
  }
}
```

اکنون نوبت Route است. `@Resilience('carrier')` این Preset را اعمال می‌کند و `@Signal()` شیء `AbortSignal` مربوط به تلاش فعلی را تزریق می‌کند:

```typescript
@@filename(shipping/shipping.controller)
import { Controller, Get, Query } from '@nestjs/common';
import { Resilience, Signal, Timeout } from '@nestjs/resilience';
import { ShippingService } from './shipping.service.js';

@Controller('shipping')
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get('quotes')
  @Resilience('carrier')
  @Timeout('1.5s')
  getQuotes(@Query('orderId') orderId: string, @Signal() signal: AbortSignal) {
    return this.shippingService.getQuotes(orderId, signal);
  }
}
```

`CarrierClient` و `ShippingService` را به‌عنوان Provider و `ShippingController` را به‌عنوان Controller در `ShippingModule` (که `OrdersModule` را Import می‌کند) ثبت کنید.

در مرحلهٔ تسویه‌حساب فرصت زیادی برای انتظار نیست. به همین دلیل `@Timeout('1.5s')` برای این Route مهلت کوتاه‌تری نسبت به Preset تعیین می‌کند. تنظیمات **مرحله‌به‌مرحله** تعیین می‌شوند: Decorator روی Handler برای مرحلهٔ خودش بر Preset اولویت دارد و Preset همچنان Retry و Breaker را تأمین می‌کند. یک `@Timeout()` بدون آرگومان همان 2 ثانیهٔ Preset را می‌گیرد و تنها زمانی به `defaults.timeout` برمی‌گردد که هیچ Preset یا `@Timeout()` در سطح کلاس مدت‌زمانی تعیین نکرده باشد.

هنگامی که زمان یک تلاش تمام شود، سه اتفاق می‌افتد:

1. آن تلاش با یک `ResilienceTimeoutError` رد می‌شود.
2. Signal با همان خطا Abort می‌شود. `fetch()` اتصال را می‌بندد و Promise آن Reject می‌شود. به این ترتیب برنامه منتظر پاسخی نمی‌ماند که دیگر مصرف‌کننده‌ای ندارد. لغو عملیات به‌صورت مشارکتی است: کدی که Signal را نادیده بگیرد در پس‌زمینه به اجرا ادامه می‌دهد و نتیجه‌اش کنار گذاشته می‌شود.
3. ازآنجاکه `GET` یک متد ایمن است، Retry موجود در Preset تلاش دومی انجام می‌دهد. تنها Pipeها، Interceptorهای داخلی و Handler دوباره اجرا می‌شوند. Guardها و Middleware به‌ازای هر Request یک بار اجرا می‌شوند.

اگر تلاش دوم نیز Timeout شود، Client پاسخ `504` دریافت می‌کند:

```json
{
  "statusCode": 504,
  "error": "Gateway Timeout",
  "message": "The operation timed out",
  "code": "TIMEOUT"
}
```

Timeout **به‌ازای هر تلاش** اعمال می‌شود؛ بنابراین اگر API شرکت حمل‌ونقل پاسخ ندهد، اجرای این Route حدود 3.2 ثانیه طول می‌کشد: دو تلاش 1.5 ثانیه‌ای به‌علاوهٔ حداکثر 200 ms Backoff. وضعیت 504 به‌عمد به‌جای 408 انتخاب شده است. کد 408 نشان می‌دهد _Client_ در ارسال Request خود بیش از حد کند بوده است و برخی Clientها و Proxyها پس از دریافت پاسخ 408، Request را به‌طور خودکار دوباره می‌فرستند، حتی اگر متد آن `POST` باشد.

خطاهای Client شکست محسوب نمی‌شوند. اگر شناسهٔ سفارش ناشناخته باشد، برنامه پیش از فراخوانی API شرکت حمل‌ونقل، `NotFoundException` پرتاب می‌کند و پاسخ 404 برمی‌گرداند. این Request تکرار نمی‌شود و Breaker هم آن را نمی‌شمارد.

> info **نکته** کدی که نمی‌تواند Signal را به‌عنوان پارامتر دریافت کند می‌تواند `ResilienceContext` را تزریق کند و `signal` و `attempt` آن را بخواند. این Context تلاش فعلی را از `AsyncLocalStorage` می‌خواند، بنابراین در هر Service فراخوانی‌شده توسط Handler و روی هر Transport کار می‌کند. هر Policy Object مورد استفاده درون تلاش نیز Signal آن را به ارث می‌برد، بنابراین Timeout مربوط به Route تلاش‌های مجدد آن Policy را نیز متوقف می‌کند.

#### شکست سریع با Circuit Breaker

Breaker موجود در Preset نتیجهٔ هر تلاش را ثبت می‌کند. Breaker مربوط به `carrier` به‌محض اینکه دست‌کم `minimumCalls` (10) فراخوانی ثبت کرده باشد و دست‌کم `failureRateThreshold` (50%) از آن‌ها شکست خورده باشند باز می‌شود. به‌صورت پیش‌فرض 20 فراخوانی آخر را بررسی می‌کند. هر خطایی (از جمله Timeoutها) شکست محسوب می‌شود، به‌جز خطاهای Client و مواردی که Policyهای دیگر رد می‌کنند. خطای Client یک `HttpException` از نوع 4xx یا هر خطای دیگری با Property به نام `status` یا `statusCode` در بازهٔ 4xx است. این شامل `CarrierError` نیز می‌شود: وقتی شرکت حمل‌ونقل به یک Request نامعتبر پاسخ `422` می‌دهد، از دسترس خارج نشده است؛ بنابراین Breaker خطا را نادیده می‌گیرد و Retry آن را تکرار نمی‌کند. کد `408` یا `429` از سوی شرکت حمل‌ونقل استثنا است، زیرا به معنای آن است که API شرکت حمل‌ونقل در حال محدود کردن بار ورودی است و مانند `5xx` شمرده می‌شود. یک `HttpException` با یکی از این وضعیت‌ها همچنان خطای Client است: Handler آن را برای پاسخ به فراخوانی‌کنندهٔ خودش پرتاب کرده و ربطی به وضعیت شرکت حمل‌ونقل ندارد. برای تغییر معیار شمارش، یک تابع `recordIf` در گزینه‌های Breaker ارسال کنید.

تا زمانی که Breaker **باز** است، فراخوانی‌ها بلافاصله شکست می‌خورند و شرکت حمل‌ونقل اصلاً فراخوانی نمی‌شود. Client پاسخ `503` همراه با Header `Retry-After` دریافت می‌کند. این Header نشان می‌دهد چند ثانیه مانده تا Breaker اجازهٔ عبور یک فراخوانی Probe را بدهد. لایهٔ Retry بیرون از Breaker قرار دارد، بنابراین اگر Breaker درخواستی را رد کند، هرگز برای آن تلاش مجدد انجام نمی‌شود.

پس از `openDuration` (30 ثانیه)، Breaker در حالت **Half-Open** قرار می‌گیرد و اجازهٔ عبور یک فراخوانی Probe را می‌دهد (`halfOpenMaxCalls` را ببینید). اگر Probe موفق شود، Breaker بسته می‌شود و با یک پنجرهٔ خالی از نو شروع می‌کند. اگر شکست بخورد، Breaker برای 30 ثانیهٔ دیگر باز می‌شود. Breaker برای این کار از Timer استفاده نمی‌کند؛ وضعیت را در فراخوانی بعدی بررسی می‌کند.

پاسخ 503 درست است، اما در مرحلهٔ تسویه‌حساب راه بهتری هم وجود دارد. یک Fallback اضافه کنید که تا زمانی که مشخص است شرکت حمل‌ونقل از دسترس خارج شده، نرخ‌های ثابت را برگرداند (`Fallback` و `CircuitOpenError` را از `@nestjs/resilience` Import کنید):

```typescript
@@filename(shipping/shipping.controller)
@Get('quotes')
@Resilience('carrier')
@Timeout('1.5s')
@Fallback('flatRateQuotes', {
  handleIf: (error) => error instanceof CircuitOpenError,
})
getQuotes(@Query('orderId') orderId: string, @Signal() signal: AbortSignal) {
  return this.shippingService.getQuotes(orderId, signal);
}

flatRateQuotes() {
  return this.shippingService.flatRateQuotes();
}
```

`@Fallback()` نام یکی از متد‌های همان کلاس یا یک تابع را می‌پذیرد. TypeScript بررسی می‌کند که کلاس یک متد با آن نام داشته باشد. Fallback با خطا و `ExecutionContext` فراخوانی می‌شود و هر چه برگرداند به پاسخ تبدیل می‌شود؛ می‌تواند یک مقدار، یک `Promise` یا یک `Observable` باشد. Fallback بیرونی‌ترین مرحله است، بنابراین مواردی را که Breaker رد می‌کند نیز دریافت می‌کند.

به‌صورت پیش‌فرض، یک Fallback جایگزین همهٔ خطاها به‌جز خطاهای Client می‌شود. گزینهٔ `handleIf` این دامنه را محدودتر می‌کند. ارسال بسته‌های سنگینی مانند کیسه‌های خاک گربه با نرخ ثابت برای فروشگاه هزینه دارد، بنابراین در این مثال نرخ‌های ثابت آخرین راه‌حل‌اند: تنها زمانی ارائه می‌شوند که Breaker اعلام کند شرکت حمل‌ونقل از دسترس خارج است، و اگر فقط یک پاسخ با تأخیر برسد، Client همچنان کد 504 دریافت می‌کند.

> info **نکته** برای بررسی یک Breaker از درون کد خودتان، `ResilienceService` را تزریق کنید و `circuitBreaker('carrier')` را فراخوانی کنید. Breaker مقادیر `state` و `stats` را در دسترس می‌گذارد و می‌توانید با `trip()` و `reset()` آن را به‌اجبار باز یا بسته کنید.

#### محدود کردن Exportهای هم‌زمان CSV با Bulkhead

بخش عملیات داخلی تمام سفارش‌ها را به‌صورت یک فایل CSV دانلود می‌کند. برای ساخت این فایل باید همهٔ سفارش‌ها خوانده شوند که بار زیادی به پایگاه‌داده و CPU تحمیل می‌کند. دو Export هم‌زمان مشکلی ندارد، اما بیست Export هم‌زمان تسویه‌حساب را برای همه کند می‌کند. یک Bulkhead تعداد اجراهای هم‌زمان را محدود می‌کند:

```typescript
@@filename(orders/orders.controller)
import { Controller, Get, Header } from '@nestjs/common';
import { Bulkhead } from '@nestjs/resilience';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('export')
  @Header('Content-Type', 'text/csv')
  @Bulkhead({ maxConcurrent: 2, maxQueue: 3, queueTimeout: '10s' })
  export() {
    return this.ordersService.exportCsv();
  }
}
```

دو Export به‌صورت هم‌زمان اجرا می‌شوند. حداکثر سه Request دیگر، هر کدام تا 10 ثانیه، منتظر خالی شدن یک Slot می‌مانند. ششمین Request بلافاصله پاسخ `503` می‌گیرد و هر Request در صف انتظار نیز پس از پایان 10 ثانیه همین پاسخ را دریافت می‌کند:

```json
{
  "statusCode": 503,
  "error": "Service Unavailable",
  "message": "Server is at capacity",
  "code": "BULKHEAD_FULL"
}
```

این پاسخ 503 فاقد Header `Retry-After` است، زیرا کسی نمی‌داند چه زمانی یک Slot آزاد می‌شود. وضعیت 503 به‌جای 429 انتخاب شده است، زیرا 429 نشان می‌دهد که نرخ ارسال Request از سوی Client بیش از حد مجاز است، درحالی‌که پر شدن Bulkhead به معنای تکمیل ظرفیت Server برای همه است.

یک Slot تا پایان کار Handler یا تا پایان مهلتی که Timeout مربوط به Route برای آن تلاش تعیین کرده است اشغال می‌ماند. اگر Handler، Signal خود را نادیده بگیرد، در پس‌زمینه به اجرا ادامه می‌دهد، اما Bulkhead دیگر آن را نمی‌شمارد. این هم دلیل دیگری برای انتقال Signal به همهٔ فراخوانی‌هایی است که آن را می‌پذیرند. یک Bulkhead بدون نام متعلق به Handler خودش است و با نام آن Handler ثبت می‌شود. برای خواندن بار آن، `ResilienceService` را تزریق کنید و `bulkhead('OrdersController.export')` را بررسی کنید که شمارنده‌های `active` و `queued` دارد. برای اشتراک‌گذاری یک Pool از Slotها میان چند Handler، به Bulkhead یک `name` بدهید.

#### تلاش مجدد ایمن برای یک POST

تا اینجا، تلاش‌های مجدد تنها روی `GET` انجام شده‌اند. این رفتار عمدی است. روی HTTP، Retry تنها روی متد‌های ایمن `GET`، `HEAD` و `OPTIONS` و روی GraphQL تنها روی Queryها اعمال می‌شود. اجرای دوبارهٔ یک `POST` ممکن است دو محموله ایجاد کند و پکیج نمی‌تواند بداند آیا این بی‌خطر است یا نه. بنابراین از Retry یک Preset روی `POST` به‌سادگی صرف‌نظر می‌شود. اگر Decorator `@Retry()` به‌صورت مستقیم روی یک Handler از نوع `POST` گذاشته شود نیز از آن صرف‌نظر می‌شود و هنگام راه‌اندازی هشدار داده می‌شود:

```bash
WARN [ResilienceModule] @Retry() on ShippingController.createShipment() is inactive: it only re-runs safe operations (GET, HEAD, OPTIONS, GraphQL queries). If the handler is safe to repeat, use @Retry({ idempotent: true }).
```

ثبت مجدد درخواست ارسال محموله _ایمن_ است، زیرا شرکت حمل‌ونقل با استفاده از `reference` (همان شناسهٔ سفارش) از ثبت تکراری محموله‌ها جلوگیری می‌کند. این موضوع به دلیل دیگری نیز اهمیت دارد: حتی اگر مهلت ثبت درخواست تمام شده باشد، ممکن است شرکت حمل‌ونقل آن را ثبت کرده باشد، بنابراین تلاش مجدد در هر حال باید ایمن باشد. تنظیم `idempotent: true` روی `@Retry()` روشی است که با آن اعلام می‌کنید اجرای دوبارهٔ Handler درون یک Request مشکلی ندارد:

```typescript
@@filename(shipping/shipping.controller)
import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Idempotent } from '@nestjs/idempotency';
import { CircuitOpenError, Fallback, Resilience, Retry, Signal, Timeout } from '@nestjs/resilience';
import { ShippingService } from './shipping.service.js';

@Controller('shipping')
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get('quotes')
  @Resilience('carrier')
  @Timeout('1.5s')
  @Fallback('flatRateQuotes', {
    handleIf: (error) => error instanceof CircuitOpenError,
  })
  getQuotes(@Query('orderId') orderId: string, @Signal() signal: AbortSignal) {
    return this.shippingService.getQuotes(orderId, signal);
  }

  flatRateQuotes() {
    return this.shippingService.flatRateQuotes();
  }

  @Post('shipments')
  @Idempotent()
  @Resilience('carrier')
  @Retry({ idempotent: true })
  createShipment(@Body('orderId') orderId: string, @Signal() signal: AbortSignal) {
    return this.shippingService.createShipment(orderId, signal);
  }
}
```

`@Retry()` در سطح Handler، به‌صورت Field به Field با Retry موجود در Preset ادغام می‌شود. Fieldهایی که شما تنظیم می‌کنید اولویت دارند و بقیه از Preset و سپس از `defaults.retry` می‌آیند. بنابراین این Route همان 2 تلاش Preset را نگه می‌دارد و تنها `idempotent: true` را اضافه می‌کند. Timeout با مدت‌زمان 2 ثانیه و Breaker موجود در Preset همچنان اعمال می‌شوند. تنها یک Decorator می‌تواند `idempotent: true` را اعلام کند: یک Preset نمی‌تواند اعلام کند که اجرای مجدد تمام Handlerهایی که از آن استفاده می‌کنند ایمن است.

`idempotent: true` و `@Idempotent()` دو مسئلهٔ متفاوت را حل می‌کنند:

- `idempotent: true` به **Server** اجازه می‌دهد Handler را درون یک Request دوباره اجرا کند.
- `@Idempotent()` هنگام ارسال مجدد کل Request از سوی **Client**، از اجرای تکراری آن جلوگیری می‌کند. هنگامی که یک Client درخواستی را با همان Header `Idempotency-Key` تکرار کند، پاسخ ذخیره‌شده را پس می‌گیرد و Handler دوباره اجرا نمی‌شود.

`IdempotencyModule` را **پیش از** `ResilienceModule` ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { IdempotencyModule } from '@nestjs/idempotency';
import { ResilienceModule } from '@nestjs/resilience';
import { OrdersModule } from './orders/orders.module.js';
import { ShippingModule } from './shipping/shipping.module.js';

@Module({
  imports: [
    // Import order matters: the first global interceptor runs outermost.
    IdempotencyModule.forRoot({}),
    ResilienceModule.forRoot({
      defaults: {
        timeout: '5s',
        retry: { attempts: 3, backoff: { delay: '200ms', maxDelay: '2s' } },
      },
      presets: {
        carrier: {
          timeout: '2s',
          retry: { attempts: 2 },
          circuitBreaker: { failureRateThreshold: 50, minimumCalls: 10, openDuration: '30s' },
        },
      },
    }),
    OrdersModule,
    ShippingModule,
  ],
})
export class AppModule {}
```

هر Module یک Global Interceptor ثبت می‌کند. Interceptor مربوط به Module اول در ترتیب Import در بیرونی‌ترین لایه اجرا می‌شود. با این ترتیب:

- پیش از اجرای هرگونه Retry، Breaker یا Timeout، پاسخ ذخیره‌شده بازگردانده می‌شود یا اگر پردازش Request با آن کلید هنوز ادامه داشته باشد، پاسخ `409` برمی‌گردد. اگر درخواست ارسال محموله قبلاً با موفقیت ثبت شده باشد، حتی وقتی Breaker باز است، همان پاسخ قبلی برمی‌گردد.
- تمام تلاش‌های مجدد یک Request تحت یک کلید Claim شدهٔ واحد انجام می‌شوند.
- پاسخ ذخیره‌شده نتیجهٔ نهایی پس از تلاش‌های مجدد و هر Fallback است.
- یک `503` یا `504` پاسخ 5xx است، بنابراین کلید آزاد می‌شود و Client می‌تواند بعداً با همان کلید دوباره تلاش کند.

آزاد کردن کلید روی `504` یک نکتهٔ حساس دارد. کلید به‌محض پاسخ Timeout آزاد می‌شود، اما ممکن است عملیات پس از پایان مهلت همچنان در جریان باشد یا Request قبلاً به API شرکت حمل‌ونقل رسیده باشد؛ بنابراین تلاش مجدد با همان کلید می‌تواند با آن هم‌پوشانی پیدا کند. به همین دلیل اثر جانبی در سامانهٔ پایین‌دستی باید برای تکرار ایمن باشد، همان‌طور که شرکت حمل‌ونقل با `reference` آن را ایمن کرده است. ارسال Signal، مانند کاری که `createShipment()` انجام می‌دهد، کار محلی را زودتر متوقف می‌کند.

#### استفاده از همان Policyها درون Serviceها

مقدار `total` سفارش‌های در انتظار، هزینهٔ تخمینی ارسال را هم در بر می‌گیرد. هر 15 دقیقه، یک Job پس‌زمینه هزینهٔ ارسال را دوباره استعلام می‌گیرد. این Job یک Entrypoint نیست، بنابراین از یک **Policy Object** استفاده می‌کند که از `ResilienceService` می‌گیرید:

```typescript
@@filename(shipping/repricing.service)
import { Injectable, Logger } from '@nestjs/common';
import { CircuitOpenError, ResilienceService, type ResiliencePolicy } from '@nestjs/resilience';
import { subtotal } from '../orders/order.js';
import { OrdersService } from '../orders/orders.service.js';
import { CarrierClient } from './carrier.client.js';

@Injectable()
export class RepricingService {
  private readonly logger = new Logger(RepricingService.name);
  private readonly resiliencePolicy: ResiliencePolicy;

  constructor(
    resilience: ResilienceService,
    private readonly ordersService: OrdersService,
    private readonly carrierClient: CarrierClient,
  ) {
    this.resiliencePolicy = resilience.preset('carrier');
  }

  /** Refreshes the shipping part of every pending order's total. */
  async repricePendingOrders(): Promise<number> {
    const pending = (await this.ordersService.findAll()).filter((order) => order.status === 'pending');
    let repriced = 0;
    for (const order of pending) {
      try {
        const quotes = await this.resiliencePolicy.execute(
          ({ signal }) => this.carrierClient.getQuotes(order, signal),
          { source: 'RepricingService.repricePendingOrders' },
        );
        const shipping = Math.min(...quotes.map((quote) => quote.price));
        await this.ordersService.update(order.id, { total: subtotal(order) + shipping });
        repriced++;
      } catch (error) {
        if (error instanceof CircuitOpenError) {
          this.logger.warn(`The carrier is unavailable, stopping after ${repriced} of ${pending.length} orders`);
          break;
        }
        this.logger.error(`Could not reprice order ${order.id}`, (error as Error).stack);
      }
    }
    return repriced;
  }
}
```

`RepricingService` را به Providerهای `ShippingModule` اضافه کنید و `repricePendingOrders()` را از یک Job زمان‌بندی‌شده فراخوانی کنید (بخش [زمان‌بندی وظایف](/application/task-scheduling#cron-jobهای-declarative) را ببینید).

`resilience.preset('carrier')` این Preset را به‌صورت یک Policy برمی‌گرداند. Breaker این Policy **همان نمونه‌ای** است که Routeها هم از آن استفاده می‌کنند. بنابراین Job و بخش تسویه‌حساب هر دو از اطلاعاتی که دیگری دربارهٔ وضعیت شرکت حمل‌ونقل به دست می‌آورد استفاده می‌کنند:

- تا زمانی که Breaker باز است، Job بلافاصله `CircuitOpenError` می‌گیرد و متوقف می‌شود، بدون اینکه برای هر سفارش تا پایان Timeout منتظر بماند.
- اگر Job زودتر از بخش تسویه‌حساب متوجه اختلال در API شرکت حمل‌ونقل شود، تلاش‌های ناموفق آن Breaker را باز می‌کنند و بخش تسویه‌حساب بدون انتظار برای پایان Timeoutها نرخ ثابت را نمایش می‌دهد.

چند نکته با Entrypointها تفاوت دارد:

- `execute()` مقدار `signal` و شمارهٔ تلاش (`attempt`) را به تابع شما می‌دهد. گزینهٔ `source` رویدادهایی را که این فراخوانی Emit می‌کند برچسب‌گذاری می‌کند.
- فراخوانی‌ای که به‌طور عادی با یک نتیجهٔ نامطلوب برگردد (مانند فراخوانی `fetch()` که با یک `Response` با وضعیت 503 به نتیجه می‌رسد) خطا نیست، بنابراین `retryIf` هرگز آن را نمی‌بیند. برای تلاش مجدد روی آن، `retryOnResult(result, attempt)` را در گزینه‌های `retry` مربوط به `create()` یا یک Preset تنظیم کنید. Entrypointها آن را نادیده می‌گیرند و `@Retry()` چنین گزینه‌ای ندارد.
- یک Policy Object هیچ `GET` یا `POST` برای بررسی ندارد، بنابراین Retry موجود در Preset **همیشه** اعمال می‌شود. تنها فراخوانی‌هایی را Wrap کنید که تکرار آن‌ها ایمن است (استعلام قیمت چنین است).
- `@Timeout('1.5s')` فقط روی همان Route اعمال می‌شود. مهلت Job همان 2 ثانیه‌ای است که Preset تعیین می‌کند.
- Policy را یک بار بسازید (برای نمونه در Constructor)، نه در هر فراخوانی. برای گزینه‌هایی که Preset نیستند از `resilience.create(options, name)` استفاده کنید.

چرا `@Retry()` را روی `repricePendingOrders()` نگذاریم؟ Resilience Decoratorها نوعی Metadata هستند که Global Interceptor آن را می‌خواند و Interceptorها تنها پیرامون Entrypointها اجرا می‌شوند. این Decorator روی متد Provider اثری ندارد، بنابراین هنگام راه‌اندازی هشدار می‌گیرید:

```bash
WARN [ResilienceModule] Resilience decorators on RepricingService.repricePendingOrders() have no effect: RepricingService is not a controller, resolver or gateway. They apply to entrypoints only. Inside services, use a policy object (ResilienceService.preset() or create(), or new RetryPolicy() etc.).
```

این رفتار به سه دلیل عمدی است:

- Wrap کردن متد‌های دلخواه Providerها نمونه‌های Request-Scoped و Transient را که Nest پس از راه‌اندازی می‌سازد پوشش نمی‌دهد.
- تلاش‌های مجدد پنهان‌شده در عمق Serviceها در هم ضرب می‌شوند. یک Route با 3 تلاش که یک Service با 3 تلاش را صدا می‌زند و آن هم یک SDK با 3 تلاش را فراخوانی می‌کند، تا 27 Request به وابستگی‌ای می‌فرستد که از پیش تحت فشار است.
- یک Policy Object در محل فراخوانی قابل مشاهده است و دقیقاً می‌بینید چه کاری انجام می‌دهد.

> info **نکته** یک Entrypoint بدون Decorator نیز همچنان خطاهای Resilience را نگاشت می‌کند. اگر یک Service درون یک Route ساده `CircuitOpenError` پرتاب کند، Client پاسخ `503` همراه با `Retry-After` می‌گیرد. برای خاموش کردن این رفتار، `mapErrors: false` را در گزینه‌های Module تنظیم کنید.

#### سایر Transportها

همان Decoratorها روی Handlerهای Microservice نیز کار می‌کنند. Service انبار هنگام بسته‌بندی مجدد یک سفارش از طریق TCP استعلام قیمت می‌گیرد:

```typescript
@@filename(shipping/shipping.handlers)
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { Resilience, Retry, Signal } from '@nestjs/resilience';
import { ShippingService } from './shipping.service.js';

@Controller()
export class ShippingHandlers {
  constructor(private readonly shippingService: ShippingService) {}

  @MessagePattern('shipping.quotes')
  @Resilience('carrier')
  @Retry({ attempts: 3 })
  getQuotes(@Payload() data: { orderId: string }, @Signal() signal: AbortSignal) {
    return this.shippingService.getQuotes(data.orderId, signal);
  }
}
```

`ShippingHandlers` را به `controllers` در `ShippingModule` اضافه کنید.

پیام‌ها متدی مانند `GET` یا `POST` ندارند که ایمن بودن تکرار آن‌ها را مشخص کند؛ بنابراین روی Message Handlerها، Event Handlerها و WebSocket Handlerها تنها یک `@Retry()` روی خود Handler تلاش مجدد را فعال می‌کند. Retry یک Preset یا `@Retry()` در سطح کلاس بدون `idempotent: true` به‌تنهایی آنجا اعمال نمی‌شود تا استفادهٔ مجدد از Preset `carrier` نتواند بی‌صدا یک Handler دارای اثر جانبی را دوباره اجرا کند. در اینجا `@Retry()` روی Handler آن را فعال می‌کند و `attempts: 3` تعداد تلاش‌های تعیین‌شده در Preset را از 2 به 3 افزایش می‌دهد. تنها روی Handlerهایی از آن استفاده کنید که اجرای دو بار آن‌ها ایمن است. خطاها به‌صورت یک `RpcException` با Payload ساختاریافته به فراخوانی‌کننده می‌رسند:

```json
{ "status": "error", "code": "CIRCUIT_OPEN", "statusCode": 503, "message": "Service temporarily unavailable", "retryAfter": 30 }
```

یک Timeout دارای `"code": "TIMEOUT"` و `"statusCode": 504` و بدون `retryAfter` است. در یک برنامهٔ ترکیبی، Microservice را با `inheritAppConfig: true` متصل کنید، وگرنه Global Interceptor به Handlerهای آن نمی‌رسد (بخش [برنامهٔ ترکیبی](/faq/hybrid-application#sharing-configuration) را ببینید):

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.connectMicroservice<MicroserviceOptions>(
    { transport: Transport.TCP, options: { port: 3001 } },
    { inheritAppConfig: true },
  );
  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

GraphQL Resolverها به همین شکل کار می‌کنند. اگر برنامهٔ شما GraphQL ارائه می‌دهد، یک Resolver به Providerهای `ShippingModule` اضافه کنید:

```typescript
@@filename(shipping/shipping.resolver)
import { Args, Field, Float, Int, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { Resilience, Signal, Timeout } from '@nestjs/resilience';
import { ShippingService } from './shipping.service.js';

@ObjectType('ShippingQuote')
export class ShippingQuoteModel {
  @Field() service: string;
  @Field(() => Float) price: number;
  @Field(() => Int) estimatedDays: number;
}

@Resolver(() => ShippingQuoteModel)
export class ShippingResolver {
  constructor(private readonly shippingService: ShippingService) {}

  @Query(() => [ShippingQuoteModel], { nullable: true })
  @Resilience('carrier')
  @Timeout('1.5s')
  shippingQuotes(@Args('orderId') orderId: string, @Signal() signal: AbortSignal) {
    return this.shippingService.getQuotes(orderId, signal);
  }
}
```

برای Queryها تلاش مجدد انجام می‌شود، درحالی‌که Mutationها درست مانند Requestهای `POST` به `idempotent: true` نیاز دارند. هر خطا تنها باعث شکست همان Field می‌شود. پاسخ همچنان وضعیت 200 دارد و کد خطا در `extensions` قرار می‌گیرد:

```graphql
{ shippingQuotes(orderId: "1001") { service price } }
```

```json
{
  "errors": [
    {
      "message": "The operation timed out",
      "locations": [{ "line": 1, "column": 3 }],
      "path": ["shippingQuotes"],
      "extensions": { "code": "TIMEOUT", "httpStatus": 504 }
    }
  ],
  "data": { "shippingQuotes": null }
}
```

یک Breaker باز مقادیر `"code": "CIRCUIT_OPEN"`، `"httpStatus": 503` و زمان انتظار را در `"retryAfter"` برحسب ثانیه گزارش می‌دهد. پکیج به‌جای `extensions.http` در Apollo مقدار `httpStatus` را تنظیم می‌کند، زیرا Apollo مقدار `extensions.http` را روی کل پاسخ اعمال می‌کند، درحالی‌که تنها یک Field شکست خورده است.

#### مشاهدهٔ تغییر وضعیت‌های Breaker

هر Policy رویدادهای دارای نوع Emit می‌کند: `retry`، `timeout`، `circuit-open`، `circuit-half-open`، `circuit-closed`، `circuit-rejected`، `bulkhead-rejected`، `rate-limited` و `fallback`. هر رویداد شامل نام `policy` و در صورت وجود، `source` آن است: Entrypoint (مانند `ShippingController.getQuotes`) یا برچسب ارسال‌شده به `execute()`. برای دریافت آن‌ها `ResilienceEvents` را تزریق کنید: `events$` آن یک جریان RxJS از تمام رویدادهای Policyهای این برنامه است. مواردی را که باید دیده شوند Log کنید:

```typescript
@@filename(resilience.logger)
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ResilienceEvents } from '@nestjs/resilience';

@Injectable()
export class ResilienceLogger implements OnModuleInit {
  private readonly logger = new Logger('Resilience');

  constructor(private readonly resilienceEvents: ResilienceEvents) {}

  onModuleInit() {
    this.resilienceEvents.events$.subscribe((event) => {
      switch (event.type) {
        case 'circuit-open':
        case 'circuit-half-open':
        case 'circuit-closed':
          this.logger.warn(`Circuit "${event.policy}" went from ${event.from} to ${event.to}`);
          break;
        case 'bulkhead-rejected':
          this.logger.warn(`${event.source} is at capacity (${event.active} running, ${event.queued} queued)`);
          break;
        case 'fallback':
          this.logger.log(`${event.source} answered with its fallback`);
          break;
      }
    });
  }
}
```

`ResilienceLogger` را به آرایهٔ `providers` در `AppModule` اضافه کنید.

هر Policy، حتی اگر بدون Module ساخته شده باشد، هر رویداد را روی [Diagnostics Channel](https://nodejs.org/api/diagnostics_channel.html) اختصاصی خود مانند `nestjs:resilience:timeout` یا `nestjs:resilience:circuit-open` منتشر می‌کند. ابزارهای Metrics و Tracing می‌توانند بدون هیچ وابستگی به این پکیج در آن‌ها مشترک شوند. `ResilienceTimeoutEvent` نوع پیام‌های یکی از کانال‌ها و `ResilienceEvent` یک Union از همهٔ آن‌ها است:

```typescript
import { subscribe } from 'node:diagnostics_channel';
import type { ResilienceTimeoutEvent } from '@nestjs/resilience';

const timeouts = new Map<string, number>();

subscribe('nestjs:resilience:timeout', (message) => {
  const { policy } = message as ResilienceTimeoutEvent;
  timeouts.set(policy, (timeouts.get(policy) ?? 0) + 1);
});
```

[NestJS Observe](/observability/overview#what-it-offers) از پیش HTTP خروجی را از Diagnostics Channelهای Node می‌خواند (بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید). هنوز در کانال‌های `nestjs:resilience` مشترک نشده است. پس از آنکه مشترک شود، می‌تواند تلاش‌های مجدد و Timeoutها را به Span مربوط به Request متصل کند، از وضعیت هر Breaker به‌تفکیک نام نمودار بکشد و روی رد شدن‌های Bulkhead هشدار دهد، بدون آنکه هیچ کدی در هیچ‌یک از دو پکیج به دیگری وابسته باشد.

#### امتحان کنید

برنامه را با تنظیم `CARRIER_URL` روی یک Stub شرکت حمل‌ونقل که تحت کنترل شما است (مانند یک Mock Server یا چند خط `node:http`) راه‌اندازی کنید. تا زمانی که شرکت حمل‌ونقل پاسخ می‌دهد، بخش تسویه‌حساب نرخ‌های لحظه‌ای را دریافت می‌کند:

```bash
$ curl "localhost:3000/shipping/quotes?orderId=1001"
[{"service":"ground","price":6.9,"estimatedDays":4},{"service":"express","price":14.5,"estimatedDays":1}]
```

اکنون کاری کنید Stub به Requestها پاسخ ندهد. همان Request پس از حدود 3 ثانیه پاسخ `504` برمی‌گرداند و Stub می‌بیند هر دو Request آن لغو شده‌اند:

```bash
$ curl "localhost:3000/shipping/quotes?orderId=1001"
{"statusCode":504,"error":"Gateway Timeout","message":"The operation timed out","code":"TIMEOUT"}
```

به ارسال آن ادامه دهید. هر Request دو تلاش ناموفق ثبت می‌کند. در پنجمین Request کند، Breaker تعداد 10 فراخوانی در پنجرهٔ خود دارد که 9 مورد از آن‌ها شکست خورده‌اند. Breaker باز می‌شود، تلاش دوم Request رد می‌شود و Fallback پاسخ می‌دهد. برنامه این را Log می‌کند:

```bash
WARN [Resilience] Circuit "carrier" went from closed to open
LOG [Resilience] ShippingController.getQuotes answered with its fallback
```

از این پس، ثبت درخواست ارسال محموله بلافاصله و بدون فراخوانی API شرکت حمل‌ونقل شکست می‌خورد:

```bash
$ curl -i -X POST localhost:3000/shipping/shipments \
    -H "Content-Type: application/json" \
    -H "Idempotency-Key: 5f1c2a9e-shipment-1001" \
    -d '{"orderId":"1001"}'
HTTP/1.1 503 Service Unavailable
Retry-After: 30

{"statusCode":503,"error":"Service Unavailable","message":"Service temporarily unavailable","code":"CIRCUIT_OPEN"}
```

در همین حال، در پاسخ به استعلام قیمت بلافاصله نرخ ثابت برگردانده می‌شود:

```bash
$ curl "localhost:3000/shipping/quotes?orderId=1002"
[{"service":"flat-rate","price":4.99,"estimatedDays":5}]
```

اجازه دهید Stub دوباره پاسخ دهد و 30 ثانیه صبر کنید. درخواست استعلام قیمت بعدی همان Probe است. این درخواست موفق می‌شود، بنابراین Breaker بسته می‌شود و بخش تسویه‌حساب دوباره نرخ‌های لحظه‌ای را نمایش می‌دهد:

```bash
WARN [Resilience] Circuit "carrier" went from open to half-open
WARN [Resilience] Circuit "carrier" went from half-open to closed
```

ثبت مجدد درخواست ارسال محموله با همان `Idempotency-Key` اکنون محموله را ایجاد می‌کند و `201` برمی‌گرداند. پاسخ 503 قبلی کلید را آزاد کرده بود.

#### Test کردن

بهتر است رفتار Resilience را Test کنید، اما لازم نیست برای این کار 30 ثانیه منتظر Breaker بمانید. `CarrierClient` را با یک Fake جایگزین کنید و از Fake Timerهای Vitest برای ساعت استفاده کنید. تنها `setTimeout`، `clearTimeout` و `Date` را Fake کنید تا HTTP Server و supertest همچنان با I/O واقعی کار کنند:

```typescript
@@filename(test/shipping.e2e-spec)
import type { INestApplication } from '@nestjs/common';
import { ResilienceService } from '@nestjs/resilience';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { CarrierClient } from '../src/shipping/carrier.client.js';

const liveQuotes = [{ service: 'ground', price: 6.9, estimatedDays: 4 }];

/** A carrier call that only ends when its signal aborts. */
const hang = (_order: unknown, signal: AbortSignal) =>
  new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

describe('Shipping quotes', () => {
  let app: INestApplication;
  const carrier = { getQuotes: vi.fn(), createShipment: vi.fn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CarrierClient)
      .useValue(carrier)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    // Fake only timers and Date: the HTTP server and supertest keep real I/O.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.resetAllMocks();
    await app.close();
  });

  it('answers 504 and cancels the carrier call when the carrier hangs', async () => {
    carrier.getQuotes.mockImplementation(hang);

    // .then() sends the request now; the clock only moves when we advance it.
    const response = request(app.getHttpServer())
      .get('/shipping/quotes?orderId=1001')
      .then((res) => res);
    await vi.waitFor(() => expect(carrier.getQuotes).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(5_000); // two attempts of 1.5 s, plus backoff

    expect((await response).status).toBe(504);
    expect(carrier.getQuotes).toHaveBeenCalledTimes(2);
    const [, signal] = carrier.getQuotes.mock.calls[0];
    expect(signal.aborted).toBe(true);
  });

  it('serves flat rates while the breaker is open, then recovers', async () => {
    carrier.getQuotes.mockResolvedValue(liveQuotes);
    const breaker = app.get(ResilienceService).circuitBreaker('carrier');
    breaker.trip();

    const fallback = await request(app.getHttpServer()).get('/shipping/quotes?orderId=1001');
    expect(fallback.body).toEqual([
      { service: 'flat-rate', price: 4.99, estimatedDays: 5 },
    ]);
    expect(carrier.getQuotes).not.toHaveBeenCalled();

    vi.advanceTimersByTime(30_000); // openDuration: the next call is a probe
    const live = await request(app.getHttpServer()).get('/shipping/quotes?orderId=1001');
    expect(live.body).toEqual(liveQuotes);
    expect(breaker.state).toBe('closed');
  });
});
```

چند نکته باعث کارکرد درست این Test می‌شود:

- `vi.waitFor()` منتظر می‌ماند تا Request واقعاً به شرکت حمل‌ونقل برسد. تنها در آن زمان Timerهایی برای جلو بردن وجود دارد. با فعال بودن Fake Timerها، `vi.waitFor()` ساعت را به اندازهٔ بازهٔ Polling خود (50 ms) نیز جلو می‌برد که همچنان بسیار کمتر از بودجهٔ 1.5 ثانیه‌ای است.
- `vi.advanceTimersByTimeAsync()` Timeoutها و Backoff را به‌ترتیب اجرا می‌کند و اجازه می‌دهد Promiseهای میان آن‌ها به نتیجه برسند.
- `trip()` Breaker را مستقیماً باز می‌کند، بنابراین برای Test کردن حالت باز نیازی نیست ده شکست تولید کنید. ازآنجاکه Breaker مقدار `openDuration` را در فراخوانی بعدی با `Date` مقایسه می‌کند، جلو بردن ساعت مصنوعی کافی است تا آن فراخوانی به Probe تبدیل شود.
- Breakerها، Bulkheadها و Outbound Rate Limitها متعلق به برنامه‌ای هستند که آن‌ها را ساخته، بنابراین هر برنامهٔ Test با وضعیت تازه شروع می‌شود.
- برای Test با تنظیمات متفاوت (مانند `openDuration` کوتاه‌تر)، گزینه‌های Module را با `overrideProvider(RESILIENCE_MODULE_OPTIONS)` بازنویسی کنید.

برای مبانی Test کردن بخش [End-to-End Testing](/fundamentals/testing#end-to-end-testing) را ببینید.

#### چک‌لیست Production

- **زمان کل عملیات را در نظر بگیرید.** زمان هر تلاش ضرب‌در تعداد تلاش‌ها، به‌علاوهٔ Backoff، نباید از Timeout هیچ‌یک از دو طرف، یعنی Client و Load Balancer، بیشتر شود. برای Route استعلام قیمت، این حدود 3.2 ثانیه است.
- **فقط عملیاتی را تکرار کنید که تکرارشان ایمن است.** مقدار `idempotent: true` را تنها زمانی تنظیم کنید که اجرای دوم درون همان Request بی‌خطر باشد. آن را همراه با `@Idempotent()` به کار ببرید تا تلاش‌های مجدد Client را مدیریت کنید.
- **Signal را به هر فراخوانی I/O ارسال کنید.** در غیر این صورت، عملیات پس از پایان مهلت در پس‌زمینه ادامه می‌یابد و Bulkhead که آن را پذیرفته است دیگر آن را نمی‌شمارد.
- **تنها در یک لایه تلاش مجدد کنید.** یا در Entrypoint یا در Policy مربوط به Service تلاش مجدد انجام دهید، نه هر دو؛ و تلاش‌های مجدد را در SDKها و HTTP Clientهای زیرین خاموش کنید.
- **هر Breaker را متناسب با وابستگی آن تنظیم کنید.** `minimumCalls` را آن‌قدر بالا بگذارید که دو خطا در شب آن را باز نکند، `openDuration` را نزدیک به زمان معمول بازیابی وابستگی تنظیم کنید و از `recordIf` برای کنار گذاشتن خطاهایی استفاده کنید که نشانهٔ قطعی نیستند.
- **برای هر Breaker یک Timeout بگذارید.** یک Breaker تنها از فراخوانی‌هایی یاد می‌گیرد که به پایان برسند. فراخوانی‌ای که معلق بماند هرگز شمرده نمی‌شود و یک Probe معلق باعث می‌شود یک Breaker در حالت Half-Open هر چیز دیگری را رد کند.
- **به یاد داشته باشید که وضعیت به‌ازای هر Process است.** با چند نمونه، هر نمونه Breakerها، Bulkheadها و Outbound Rate Limitهای خودش را دارد و هر راه‌اندازی مجدد آن‌ها را از نو شروع می‌کند. هر Breaker مستقل باز می‌شود، محدودیت‌های Bulkhead به‌ازای هر نمونه اعمال می‌شوند و یک Outbound Rate Limit به تعداد `limit` فراخوانی به‌ازای هر نمونه اجازه می‌دهد.
- **Fallbackها را کم‌هزینه و مستقل نگه دارید.** یک Fallback هرگز نباید وابستگی‌ای را که جایگزین آن شده فراخوانی کند.
- **روی تغییر وضعیت‌ها هشدار تعریف کنید.** باز شدن یک Breaker و رد کردن Requestها توسط Bulkheadها نشانه‌هایی هستند که باید برای آن‌ها هشدار فوری تعریف شود.
- **یک Idempotency Store ثبت کنید.** بدون آن، `@Idempotent()` Recordهای خود را در حافظهٔ هر Process نگه می‌دارد. این Recordها با هر راه‌اندازی مجدد یا Deploy از بین می‌روند و برنامه هم در محیط Production راه‌اندازی نمی‌شود. بخش [ذخیره‌سازی کلیدها در PostgreSQL](/reliability/idempotency#ذخیرهسازی-کلیدها-در-postgresql) را در آموزش Idempotency ببینید.
- **Moduleها را با ترتیب درست متصل کنید.** `ResilienceModule` را یک بار در Root Module و `IdempotencyModule` را پیش از آن Import کنید. برای برنامه‌های ترکیبی از `inheritAppConfig: true` استفاده کنید.
- **در Clientهای خود از Retry-After پیروی کنید.** این Header به آن‌ها می‌گوید چه زمانی تلاش دوباره می‌تواند موفق شود.

#### مرجع

##### گزینه‌های Module

`ResilienceModule.forRoot()` این گزینه‌ها را می‌پذیرد. `forRootAsync()` همان شیء را از یک Factory، یک کلاس پیاده‌سازی‌کنندهٔ `ResilienceOptionsFactory` یا یک Provider موجود می‌سازد.

| گزینه | نوع | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `defaults` | `ResilienceDefaults` | ندارد | مقادیر پیش‌فرض Fieldها برای `retry`، `timeout`، `circuitBreaker` و `bulkhead`. این مقادیر فقط برای تکمیل تنظیمات مراحلی به کار می‌روند که یک Decorator یا Preset فعال کرده است و هرگز خودشان مرحله‌ای را فعال نمی‌کنند. بخش [ثبت Module](/reliability/resilience#ثبت-module) را ببینید. |
| `presets` | `Record<string, ResiliencePreset>` | ندارد | مجموعه‌های نام‌گذاری‌شده از مراحل: `retry`، `timeout`، `circuitBreaker`، `bulkhead`، `outboundRateLimit` و `fallback`. Breaker، Bulkhead و Outbound Rate Limit یک Preset با نام آن Preset به اشتراک گذاشته می‌شوند. |
| `mapErrors` | `boolean` | `true` | خطاهای Resilience پرتاب‌شده از هر Handler (با یا بدون Decorator) را به خطای همان Transport، مطابق جدول خطاها در پایین، تبدیل می‌کند. |
| `isGlobal` | `boolean` | `true` | Module را به‌صورت سراسری ثبت می‌کند. آن را یک بار در Root Module ثبت کنید. |

هر گزینهٔ دارای مقدار زمانی، میلی‌ثانیه یا رشته‌ای مانند `'200ms'`، `'2s'` یا `'15m'` را می‌پذیرد. Injection Token گزینه‌ها `RESILIENCE_MODULE_OPTIONS` است.

##### Decoratorها

هر Decorator روی یک Handler یا روی یک کلاس کار می‌کند، به‌جز `@Signal()` که یک Parameter Decorator است.

| Decorator | گزینه‌ها (پیش‌فرض) |
| --- | --- |
| `@Retry(options)` | `attempts` (3، شامل تلاش اول؛ `Infinity` تا زمان Abort شدن Signal دوباره تلاش می‌کند)، `backoff`، `retryIf(error, attempt)` (همهٔ خطاها به‌جز خطاهای Client)، `idempotent` (بخش [تلاش مجدد ایمن برای یک POST](/reliability/resilience#تلاش-مجدد-ایمن-برای-یک-post) را ببینید). `@Retry(5)` مقدار `attempts` را تنظیم می‌کند و `@Retry(false)` یک Retry به‌ارث‌رسیده را خاموش می‌کند. |
| `backoff` (در `@Retry()`) | `delay` (`'200ms'`)، `factor` (2)، `maxDelay` (`'30s'`)، `jitter`: `'full'`، `'equal'` یا `'none'` (`'full'`، یا `'none'` وقتی `factor` برابر 1 باشد). یا تابعی از تلاش ناموفق و خطای آن که یک مدت‌زمان برمی‌گرداند. |
| `@Timeout(duration)` | بودجهٔ زمانی به‌ازای هر تلاش. بدون آرگومان، Timeout مربوط به Preset یا کلاس، و سپس `defaults.timeout`. |
| `@CircuitBreaker(options)` | `name`، `failureRateThreshold` (50، به‌صورت درصد)، `minimumCalls` (10)، `slidingWindow` (20 فراخوانی آخر: `type` برابر `'count'` یا `'time'` همراه با `size`)، `openDuration` (`'30s'`)، `halfOpenMaxCalls` (1)، `recordIf(error)` (همهٔ خطاها به‌جز خطاهای Client). یک رشته به معنای نام Breaker است. بخش [شکست سریع با Circuit Breaker](/reliability/resilience#شکست-سریع-با-circuit-breaker) را ببینید. |
| `@Bulkhead(options)` | `name`، `maxConcurrent` (10)، `maxQueue` (0)، `queueTimeout` (بدون محدودیت). یک رشته به معنای نام Bulkhead است. بخش [محدود کردن Exportهای هم‌زمان CSV با Bulkhead](/reliability/resilience#محدود-کردن-exportهای-همزمان-csv-با-bulkhead) را ببینید. |
| `@Fallback(method, options)` | نام یکی از متد‌های همان کلاس یا یک تابع. متد یا تابع انتخاب‌شده با خطا و `ExecutionContext` فراخوانی می‌شود. `handleIf(error)` (همهٔ خطاها به‌جز خطاهای Client). |
| `@Resilience(preset)` | یک Preset از `presets` را مرحله‌به‌مرحله اعمال می‌کند. |
| `@Signal()` | `AbortSignal` مربوط به تلاش فعلی. |

گزینهٔ `outboundRateLimit` در یک Preset مقادیر `limit` (تعداد فراخوانی در هر `interval`)، `interval` و `maxWait` (0: رد کردن فوری) را می‌پذیرد.

`ResilienceService` متد‌های `preset(name)`، `create(options, name)`، `circuitBreaker(name)`، `bulkhead(name)`، `circuitBreakers()` و `bulkheads()` را فراهم می‌کند. بخش [استفاده از همان Policyها درون Serviceها](/reliability/resilience#استفاده-از-همان-policyها-درون-serviceها) را ببینید.

##### رویدادها

هر رویداد روی `ResilienceEvents.events$` و روی Diagnostics Channel به نام `nestjs:resilience:<type>` منتشر می‌شود. هر Payload دارای `type`، `policy` و در صورت وجود، `source` است (بخش [مشاهدهٔ تغییر وضعیت‌های Breaker](/reliability/resilience#مشاهدهٔ-تغییر-وضعیتهای-breaker) را ببینید).

| نوع | نوع Payload | سایر Fieldها |
| --- | --- | --- |
| `retry` | `ResilienceRetryEvent` | `attempt` (تلاشی که شکست خورده، با شروع از 1)، `delayMs` (مدت انتظار پیش از تلاش بعدی)، `error` |
| `timeout` | `ResilienceTimeoutEvent` | `timeoutMs` |
| `circuit-open` | `ResilienceCircuitOpenEvent` | `from`، `to` |
| `circuit-half-open` | `ResilienceCircuitHalfOpenEvent` | `from`، `to` |
| `circuit-closed` | `ResilienceCircuitClosedEvent` | `from`، `to` |
| `circuit-rejected` | `ResilienceCircuitRejectedEvent` | `retryAfterMs` |
| `bulkhead-rejected` | `ResilienceBulkheadRejectedEvent` | `reason` (`'full'` یا `'queue-timeout'`)، `active`، `queued` |
| `rate-limited` | `ResilienceRateLimitedEvent` | `retryAfterMs` |
| `fallback` | `ResilienceFallbackEvent` | `error` |

وضعیت یک Breaker (`from` و `to`) یکی از `'closed'`، `'open'` یا `'half-open'` است. `ResilienceEvent` یک Union از تمام انواع Payload است.

##### خطاها

همهٔ خطاها از `ResilienceError` ارث می‌برند که دارای `code` و نام `policy` است.

| خطا | کد | HTTP | پیام ارسال‌شده به Clientها | Fieldها |
| --- | --- | --- | --- | --- |
| `ResilienceTimeoutError` | `TIMEOUT` | 504 | The operation timed out | `timeoutMs` |
| `CircuitOpenError` | `CIRCUIT_OPEN` | 503، با `Retry-After` | Service temporarily unavailable | `retryAfterMs` |
| `BulkheadFullError` | `BULKHEAD_FULL` | 503 | Server is at capacity | `reason` |
| `OutboundRateLimitError` | `RATE_LIMITED` | 503، با `Retry-After` | Rate limit of a dependency exceeded | `retryAfterMs` |

روی Handlerهای Microservice و WebSocket، خطا یک `RpcException` یا `WsException` است که Payload آن دارای `status`، `code`، `statusCode`، `message` و در مواردی که زمان انتظار مشخص است، `retryAfter` به ثانیه است. روی GraphQL، خطای Field دارای `code`، `httpStatus` و `retryAfter` در `extensions` است (بخش [سایر Transportها](/reliability/resilience#سایر-transportها) را ببینید).
