### Health Checkها

یکپارچه‌سازی Terminus قابلیت Health Checkهای **Readiness و Liveness** را فراهم می‌کند. Health Checkها در معماری‌های پیچیدهٔ Backend حیاتی هستند. در توسعهٔ وب، معمولاً برای Health Check آدرس جداگانه‌ای در نظر می‌گیرند، برای نمونه `https://my-website.com/health/readiness`.
یک Service یا مؤلفه‌ای از زیرساخت شما (مانند [Kubernetes](https://kubernetes.io/)) این آدرس را به‌صورت پیوسته بررسی می‌کند. بسته به کد وضعیت HTTP بازگشتی از یک Request `GET` به این آدرس، آن Service در صورت دریافت پاسخ «ناسالم» اقدام لازم را انجام می‌دهد.
ازآنجاکه تعریف «سالم» یا «ناسالم» بسته به نوع Service ارائه‌شده توسط شما متفاوت است، یکپارچه‌سازی **Terminus** مجموعه‌ای از **Health Indicatorها** را ارائه می‌دهد.

برای نمونه، اگر Web Server شما داده‌هایش را در MongoDB ذخیره می‌کند، باید بدانید که آیا MongoDB همچنان در حال اجراست یا خیر.
در این حالت، می‌توانید از `MongooseHealthIndicator` استفاده کنید. پس از پیکربندی (مطابق توضیح زیر)، آدرس Health Check شما بسته به فعال بودن یا نبودن MongoDB، یک کد وضعیت HTTP سالم یا ناسالم برمی‌گرداند.

#### شروع کار

برای شروع کار با `@nestjs/terminus`، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm install --save @nestjs/terminus
```

#### راه‌اندازی یک Health Check

یک Health Check خلاصه‌ای از **Health Indicatorها** را نمایش می‌دهد. هر Health Indicator بررسی می‌کند آیا یک Service در وضعیت سالم قرار دارد یا ناسالم. نتیجهٔ Health Check زمانی مثبت است که تمام Health Indicatorهای اختصاص‌داده‌شده فعال و در حال اجرا باشند.

برای شروع نخستین Health Check، `HealthModule` را ایجاد و `TerminusModule` را به آرایهٔ `imports` آن اضافه کنید.

> info **نکته** برای ایجاد این Module با استفاده از [Nest CLI](/cli/overview)، دستور `$ nest g module health` را اجرا کنید.

```typescript
@@filename(health.module)
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

@Module({
  imports: [TerminusModule]
})
export class HealthModule {}
```

یک [Controller](/controllers) اجرای Health Checkها را بر عهده دارد. این Controller را می‌توانید با [Nest CLI](/cli/overview) تولید کنید.

```bash
$ nest g controller health
```

> info **نکته** اکیداً توصیه می‌کنیم Shutdown Hookها را در برنامهٔ خود فعال کنید. با فعال شدن این Hookها، Terminus از این Lifecycle Event برای گزارش وضعیت `'shutting_down'` و اعمال [Timeout مربوط به Graceful Shutdown](#timeout-مربوط-به-graceful-shutdown) استفاده می‌کند. در بخش [خاموش شدن برنامه](/fundamentals/lifecycle-events#application-shutdown) بیشتر بخوانید.

#### Liveness و Readiness

پس از نصب `@nestjs/terminus`، Import کردن `TerminusModule` و ایجاد یک Controller جدید، آمادهٔ ساخت یک Health Check هستید.

Orchestratorهایی مانند Kubernetes دو پرسش متفاوت می‌پرسند، بنابراین بیشتر برنامه‌ها دو Health Check دارند:

- **Liveness**: آیا Process از کار افتاده است؟ اگر این بررسی شکست بخورد، Orchestrator، Container را دوباره راه‌اندازی می‌کند. وابستگی‌ها را اینجا بررسی نکنید. راه‌اندازی مجدد Container مشکل پایگاه‌داده‌ای را که از دسترس خارج شده است برطرف نمی‌کند.
- **Readiness**: آیا برنامه همین حالا می‌تواند به Requestها پاسخ دهد؟ اگر این بررسی شکست بخورد، Orchestrator ارسال ترافیک را تا زمانی که بررسی دوباره موفق شود متوقف می‌کند. وابستگی‌هایی را بررسی کنید که برنامه بدون آن‌ها نمی‌تواند کار کند.

```typescript
@@filename(health.controller)
import { Controller, Get } from '@nestjs/common';
import { HealthCheckService, FetchHealthIndicator, DiskHealthIndicator, HealthCheck } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: FetchHealthIndicator,
    private disk: DiskHealthIndicator,
  ) {}

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.http.pingCheck('payments', 'https://payments.example.com/health'),
      () => this.disk.checkStorage('storage', { path: '/', thresholdPercent: 0.9 }),
    ]);
  }
}
@@switch
import { Controller, Dependencies, Get } from '@nestjs/common';
import { HealthCheckService, FetchHealthIndicator, DiskHealthIndicator, HealthCheck } from '@nestjs/terminus';

@Controller('health')
@Dependencies(HealthCheckService, FetchHealthIndicator, DiskHealthIndicator)
export class HealthController {
  constructor(health, http, disk) {
    this.health = health;
    this.http = http;
    this.disk = disk;
  }

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.http.pingCheck('payments', 'https://payments.example.com/health'),
      () => this.disk.checkStorage('storage', { path: '/', thresholdPercent: 0.9 }),
    ]);
  }
}
```

بررسی Liveness هیچ‌گونه Indicator ندارد: دریافت پاسخ نشان می‌دهد Process زنده است. همچنان می‌توانید Indicatorهایی اضافه کنید که تنها خود Process را بررسی می‌کنند، مانند [Memory Health Indicator](#memory-health-indicator).

اگر API پرداخت پاسخ دهد و کمتر از 90% فضای Disk اشغال شده باشد، Route موجود در `http://localhost:3000/health/ready` شیء زیر را با کد وضعیت `200` برمی‌گرداند:

```json
{
  "status": "ok",
  "info": {
    "payments": { "status": "up", "responseTime": 87 },
    "storage": { "status": "up", "responseTime": 1 }
  },
  "error": {},
  "details": {
    "payments": { "status": "up", "responseTime": 87 },
    "storage": { "status": "up", "responseTime": 1 }
  }
}
```

پکیج `@nestjs/terminus` نوع این شیء پاسخ را با نام `HealthCheckResult` Export می‌کند.

|           |                                                                                                                                                                                             |                                      |
|-----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------|
| `status`  | اگر حتی یک Health Indicator شکست خورده باشد، وضعیت `'error'` است. اگر هیچ‌یک از Indicatorها شکست نخورده باشند اما دست‌کم یکی `'degraded'` باشد، وضعیت `'degraded'` است. اگر برنامهٔ Nest در حال خاموش شدن باشد اما همچنان Requestهای HTTP را بپذیرد، وضعیت `'shutting_down'` است. | `'error' \| 'ok' \| 'degraded' \| 'shutting_down'` |
| `info`    | شیئی شامل اطلاعات مربوط به هر Health Indicator با وضعیت `'up'` یا `'degraded'`، به بیان دیگر «همچنان در حال سرویس‌دهی».                                                                              | `object`                             |
| `error`   | شیئی شامل اطلاعات مربوط به هر Health Indicator با وضعیت `'down'`، به بیان دیگر «ناسالم».                                                                          | `object`                             |
| `details` | شیئی شامل اطلاعات مربوط به تمام Health Indicatorها.                                                                                                                                | `object`                             |

وضعیت کلی Health Check از Indicatorهای آن به دست می‌آید:

| Indicatorها | `status` | کد وضعیت HTTP |
|---|---|---|
| همه `'up'` | `'ok'` | `200` |
| دست‌کم یکی `'degraded'`، هیچ‌کدام `'down'` نباشند | `'degraded'` | `200` |
| دست‌کم یکی `'down'` | `'error'` | `503` |

#### Health Indicatorهای داخلی

ازآنجاکه بسیاری از برنامه‌ها به Health Indicatorهای مشابه نیاز دارند، [`@nestjs/terminus`](https://github.com/nestjs/terminus) مجموعه‌ای از Indicatorهای ازپیش‌تعریف‌شده را فراهم می‌کند:

| Indicator | آنچه بررسی می‌کند | پکیج‌های مورد نیاز |
|---|---|---|
| [`FetchHealthIndicator`](#http-health-check) (جایگزین `HttpHealthIndicator` منسوخ‌شده) | پاسخ دادن یک HTTP Endpoint | ندارد |
| [`TypeOrmHealthIndicator`](#typeorm-health-indicator) | پاسخ دادن پایگاه‌داده به یک Query | `@nestjs/typeorm`، `typeorm` |
| [`MongooseHealthIndicator`](#other-database-indicators) | پاسخ دادن پایگاه‌داده به یک Ping | `@nestjs/mongoose`، `mongoose` |
| [`SequelizeHealthIndicator`](#other-database-indicators) | پاسخ دادن پایگاه‌داده به یک Query | `@nestjs/sequelize`، `sequelize` |
| [`MikroOrmHealthIndicator`](#other-database-indicators) | پاسخ دادن پایگاه‌داده به یک Query | `@mikro-orm/nestjs`، `@mikro-orm/core` |
| [`PrismaHealthIndicator`](#other-database-indicators) | پاسخ دادن پایگاه‌داده به یک Query | `@prisma/client` |
| [`MicroserviceHealthIndicator`](#microservice-health-indicator) | برقراری اتصال به یک Microservice Transport | `@nestjs/microservices` |
| [`GRPCHealthIndicator`](#grpc-health-indicator) | گزارش وضعیت `SERVING` توسط یک gRPC Service | `@nestjs/microservices`، `@grpc/grpc-js`، `@grpc/proto-loader` |
| [`MemoryHealthIndicator`](#memory-health-indicator) | ماندن مصرف حافظهٔ Process زیر حد مجاز | ندارد |
| [`DiskHealthIndicator`](#disk-health-indicator) | ماندن مصرف Disk زیر حد مجاز | ندارد |

Terminus تنها پکیج‌های مربوط به Indicatorهایی را که تزریق می‌کنید بارگذاری می‌کند.

#### HTTP Health Check

`FetchHealthIndicator` یک HTTP Endpoint را با تابع بومی `fetch()` بررسی می‌کند:

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.http.pingCheck('nestjs-docs', 'https://docs.nestjs.com'),
  ]);
}
```

اگر آدرس ظرف یک ثانیه با یک کد وضعیت `2xx` پاسخ دهد، Indicator برابر `'up'` است.

##### بررسی کدهای مشخص پاسخ HTTP

در برخی موارد ممکن است بخواهید معیارهای خاصی را بررسی و پاسخ را اعتبارسنجی کنید. برای نمونه، فرض کنید `https://my-external-service.com` کد پاسخ `204` برمی‌گرداند. با گزینهٔ `verify` می‌توانید به‌طور مشخص همان کد پاسخ را بررسی کنید و تمام کدهای دیگر را ناسالم در نظر بگیرید.

`verify` تابعی (Sync یا Async) است که پاسخ را دریافت می‌کند و یک مقدار Boolean برمی‌گرداند که نشان می‌دهد آیا پاسخ سالم (`true`) در نظر گرفته می‌شود یا ناسالم (`false`).

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () =>
      this.http.pingCheck('my-external-service', 'https://my-external-service.com', {
        verify: (res) => res.status === 204,
      }),
  ]);
}
```

اگر Service پاسخ ناسالم برگرداند، `statusCode` و `statusText` آن پاسخ به نتیجه اضافه می‌شوند.

##### استفاده از یک HTTP Client دیگر

به‌صورت پیش‌فرض، تابع بومی `fetch()`، Request را ارسال می‌کند. برای استفاده از HTTP Client خودتان، تابعی را با گزینهٔ `fetch` ارسال کنید.

اگر از [`@nestjs/http-client`](/application/http-client) استفاده می‌کنید، متد `request()` را ارسال کنید:

```typescript
this.http.pingCheck('billing', 'https://billing.example.com/health', {
  fetch: this.httpClient.request,
});
```

این Client در پاسخ‌های `4xx` یا `5xx` خطا پرتاب می‌کند و به‌صورت پیش‌فرض در صورت دریافت برخی از این پاسخ‌ها (مانند `503`)، تا پیش از پایان Timeout مربوط به Health Check دوباره تلاش می‌کند. برای بررسی چنین پاسخی با `verify`، مقادیر `throwOnHttpError` و `retry` را برابر `false` تنظیم کنید:

```typescript
this.http.pingCheck('billing', 'https://billing.example.com/health', {
  fetch: (url, init) => this.httpClient.request(url, { ...init, throwOnHttpError: false, retry: false }),
  verify: (res) => res.status === 503,
});
```

با `@nestjs/axios`، Observable را به Promise تبدیل کنید:

```typescript
this.http.pingCheck('billing', 'https://billing.example.com/health', {
  fetch: (url, init) => lastValueFrom(this.httpService.request({ url, ...init })),
});
```

> warning **هشدار** `HttpHealthIndicator`، که به پکیج `@nestjs/axios` نیاز دارد، منسوخ شده است. به‌جای آن از `FetchHealthIndicator` استفاده کنید.

#### TypeOrm Health Indicator

Terminus به شما اجازه می‌دهد بررسی‌های پایگاه‌داده را به Health Check خود اضافه کنید. پیش از استفاده از این Health Indicator، فصل [پایگاه‌داده](/data/typeorm) را بخوانید و مطمئن شوید اتصال پایگاه‌دادهٔ برنامهٔ شما برقرار است.

> info **نکته** `TypeOrmHealthIndicator` در پشت صحنه دستور SQL `SELECT 1` را اجرا می‌کند که معمولاً برای بررسی زنده بودن پایگاه‌داده استفاده می‌شود. برای پایگاه‌داده‌های Oracle از `SELECT 1 FROM DUAL` و برای SAP HANA از `SELECT now() FROM dummy` استفاده می‌کند.

`TypeOrmHealthIndicator` را در `HealthController` خود تزریق کنید و آن را به Health Check اضافه کنید:

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.db.pingCheck('database').withTimeout('1s'),
  ]);
}
```

اگر پایگاه‌دادهٔ شما در دسترس باشد، یک Request `GET` به `http://localhost:3000/health` نتیجهٔ JSON زیر را برمی‌گرداند:

```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up", "responseTime": 12 }
  },
  "error": {},
  "details": {
    "database": { "status": "up", "responseTime": 12 }
  }
}
```

اگر برنامهٔ شما از [چند پایگاه‌داده](/data/typeorm#چند-پایگاهداده) استفاده می‌کند، هر Data Source را در `HealthController` خود تزریق کنید. سپس ارجاع Data Source را با گزینهٔ `connection` به `TypeOrmHealthIndicator` ارسال کنید.

```typescript
@@filename(health.controller)
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
    @InjectDataSource('albumsConnection')
    private albumsConnection: DataSource,
    @InjectDataSource()
    private defaultConnection: DataSource,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('albums-database', { connection: this.albumsConnection }).withTimeout('1s'),
      () => this.db.pingCheck('database', { connection: this.defaultConnection }).withTimeout('1s'),
    ]);
  }
}
```


#### سایر Indicatorهای پایگاه‌داده

سایر Indicatorهای پایگاه‌داده مانند `TypeOrmHealthIndicator` کار می‌کنند. Indicator را تزریق کنید و بررسی آن را اضافه کنید:

```typescript
this.mongoose.pingCheck('mongodb');
this.sequelize.pingCheck('database');
this.mikroOrm.pingCheck('database');
this.prisma.pingCheck('database', this.prismaClient);
```

#### Disk Health Indicator

`DiskHealthIndicator` میزان فضای ذخیره‌سازی مصرف‌شده را بررسی می‌کند. برای شروع، `DiskHealthIndicator` را در `HealthController` خود تزریق کنید. مثال زیر فضای مصرف‌شدهٔ مسیر `/` (در Windows از `C:\\` استفاده کنید) را بررسی می‌کند.
اگر بیش از 50% کل فضای ذخیره‌سازی مصرف شده باشد، Health Check وضعیت ناسالم گزارش می‌دهد.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.disk.checkStorage('storage', { path: '/', thresholdPercent: 0.5 }),
  ]);
}
```

متد `DiskHealthIndicator.checkStorage()` می‌تواند فضای مصرف‌شده را با یک مقدار ثابت نیز مقایسه کند.
در مثال زیر، اگر فضای مصرف‌شده در مسیر `/` از 250GB بیشتر شود، Health Check وضعیت ناسالم گزارش می‌دهد.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.disk.checkStorage('storage', { path: '/', threshold: '250gb' })
  ]);
}
```

#### Memory Health Indicator

از `MemoryHealthIndicator` استفاده کنید تا مطمئن شوید Process شما از یک حد مجاز حافظه فراتر نمی‌رود.
مثال زیر Heap مربوط به Process شما را بررسی می‌کند.

> info **نکته** حافظه‌ای که به‌صورت پویا تخصیص می‌یابد در بخش Heap قرار دارد. `checkHeap()` مقدار `heapUsed` را که `process.memoryUsage()` گزارش می‌دهد (میزان حافظهٔ Heap که V8 در حال حاضر استفاده می‌کند) با آستانهٔ تعیین‌شده مقایسه می‌کند: عددی برحسب بایت یا رشته‌ای مانند `'512kb'`، `'150mb'` یا `'2gb'`.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.memory.checkHeap('memory_heap', '150mb'),
  ]);
}
```

همچنین می‌توانید RSS مربوط به Process خود را با `MemoryHealthIndicator.checkRSS()` بررسی کنید. در مثال زیر، اگر بیش از 150MB حافظه به Process تخصیص یافته باشد، کد وضعیت پاسخ نشان‌دهندهٔ وضعیت ناسالم خواهد بود.

> info **نکته** RSS (Resident Set Size) نشان می‌دهد چه مقدار حافظه به Process تخصیص داده شده و در RAM نگهداری می‌شود.
> این مقدار شامل حافظه‌ای که Swap شده نیست، اما حافظهٔ کتابخانه‌های اشتراکی را (تا زمانی که Pageهای آن کتابخانه‌ها واقعاً در حافظه باشند) و همچنین تمام حافظهٔ Stack و Heap را در بر می‌گیرد.


```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.memory.checkRSS('memory_rss', '150mb'),
  ]);
}
```


#### Microservice Health Indicator

`MicroserviceHealthIndicator` بررسی می‌کند آیا برنامهٔ شما می‌تواند به یک [Microservice Transport](/microservices/basics) مانند Redis، NATS یا TCP متصل شود یا نه. به پکیج `@nestjs/microservices` و پکیج مربوط به همان Transport نیاز دارد.

همان `transport` و `options` را که برای Client آن Transport استفاده می‌کنید ارسال کنید. مثال زیر یک Redis Server را بررسی می‌کند:

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () =>
      this.microservice.pingCheck<RedisOptions>('redis', {
        transport: Transport.REDIS,
        options: { host: 'localhost', port: 6379 },
      }),
  ]);
}
```

اگر اتصال ظرف یک ثانیه برقرار نشود، Indicator برابر `'down'` است.

#### gRPC Health Indicator

`GRPCHealthIndicator` یک Service [gRPC](/microservices/grpc) را بررسی می‌کند که [پروتکل استاندارد Health Checking در gRPC](https://github.com/grpc/grpc/blob/master/doc/health-checking.md) را پیاده‌سازی کرده است. به پکیج‌های `@nestjs/microservices`، `@grpc/grpc-js` و `@grpc/proto-loader` نیاز دارد.

آرگومان دوم نام Service مورد پرس‌وجو است. اگر Service ظرف یک ثانیه وضعیت `SERVING` را گزارش دهد، Indicator برابر `'up'` است.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class

@Get()
@HealthCheck()
check() {
  return this.health.check([
    () =>
      this.grpc.checkService<GrpcOptions>('hero_service', 'hero.health.v1', {
        url: 'localhost:5000',
      }),
  ]);
}
```

#### Health Indicator سفارشی

در برخی موارد، Health Indicatorهای ازپیش‌تعریف‌شدهٔ ارائه‌شده توسط `@nestjs/terminus` تمام نیازهای Health Check شما را پوشش نمی‌دهند. در این حالت می‌توانید یک Health Indicator سفارشی بسازید.

بیشتر Health Indicatorها از الگوی یکسانی پیروی می‌کنند: یک عملیات را اجرا کنید، اگر موفق شد Indicator را `'up'` و اگر شکست خورد `'down'` علامت‌گذاری کنید. `HealthIndicatorService` این الگو را با `attempt()` پیاده‌سازی می‌کند. برای نمایش ساختار یک Indicator، یک مثال به نام `QueueHealthIndicator` می‌سازیم که تا زمانی که [Queue](/application/queues) `emails` ظرف یک ثانیه پاسخ دهد، وضعیت `'up'` دارد.

```typescript
@@filename(queue.health)
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { Queue } from 'bullmq';

@Injectable()
export class QueueHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @InjectQueue('emails') private readonly queue: Queue,
  ) {}

  isHealthy(key: string) {
    return this.healthIndicatorService
      .check(key)
      .attempt(() => this.queue.getWaitingCount())
      .withSuccessData((waiting) => ({ waiting }))
      .withTimeout('1s');
  }
}
@@switch
import { getQueueToken } from '@nestjs/bullmq';
import { Injectable, Dependencies } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';

@Injectable()
@Dependencies(HealthIndicatorService, getQueueToken('emails'))
export class QueueHealthIndicator {
  constructor(healthIndicatorService, queue) {
    this.healthIndicatorService = healthIndicatorService;
    this.queue = queue;
  }

  isHealthy(key) {
    return this.healthIndicatorService
      .check(key)
      .attempt(() => this.queue.getWaitingCount())
      .withSuccessData((waiting) => ({ waiting }))
      .withTimeout('1s');
  }
}
```

`attempt()` یک تابع Sync یا Async می‌پذیرد و به‌محض اینکه اجرای تابع با موفقیت به پایان برسد، Indicator را `'up'` علامت‌گذاری می‌کند. `withSuccessData()` مقدار بازگشتی تابع را دریافت می‌کند و داده‌ای را که به نتیجه اضافه می‌شود انتخاب می‌کند (بخش [داده‌های اضافی](#دادههای-اضافی) را ببینید). اگر تابع خطا پرتاب کند، Indicator به شکل `'down'` علامت‌گذاری می‌شود و پیام خطا به نتیجه اضافه می‌شود. در هر دو حالت، مدت‌زمان اجرای تابع با نام `responseTime` گزارش می‌شود. `withTimeout()` مدت‌زمانی را که Attempt می‌تواند طول بکشد محدود می‌کند (بخش [پیکربندی یک بررسی](#پیکربندی-یک-بررسی) را ببینید).

سپس Health Indicator را به‌عنوان یک Provider ثبت کنید:

```typescript
@@filename(health.module)
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller.js';
import { QueueHealthIndicator } from './queue.health.js';

@Module({
  controllers: [HealthController],
  imports: [TerminusModule, BullModule.registerQueue({ name: 'emails' })],
  providers: [QueueHealthIndicator],
})
export class HealthModule {}
```

گام آخر افزودن Health Indicator جدید به Endpoint مربوط به Health Check است:

```typescript
@@filename(health.controller)
import { HealthCheckService, HealthCheck } from '@nestjs/terminus';
import { Controller, Get } from '@nestjs/common';
import { QueueHealthIndicator } from './queue.health.js';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private queueHealthIndicator: QueueHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  healthCheck() {
    return this.health.check([
      () => this.queueHealthIndicator.isHealthy('queue'),
    ]);
  }
}
@@switch
import { HealthCheckService, HealthCheck } from '@nestjs/terminus';
import { Controller, Dependencies, Get } from '@nestjs/common';
import { QueueHealthIndicator } from './queue.health.js';

@Controller('health')
@Dependencies(HealthCheckService, QueueHealthIndicator)
export class HealthController {
  constructor(health, queueHealthIndicator) {
    this.health = health;
    this.queueHealthIndicator = queueHealthIndicator;
  }

  @Get()
  @HealthCheck()
  healthCheck() {
    return this.health.check([
      () => this.queueHealthIndicator.isHealthy('queue'),
    ]);
  }
}
```

اگر Queue به‌موقع پاسخ دهد، Health Check نتیجهٔ زیر را برمی‌گرداند:

```json
{
  "status": "ok",
  "info": {
    "queue": { "status": "up", "waiting": 3, "responseTime": 4 }
  },
  "error": {},
  "details": {
    "queue": { "status": "up", "waiting": 3, "responseTime": 4 }
  }
}
```

> info **نکته** Terminus خودش Attemptها را اجرا می‌کند، بنابراین می‌توانید یک Attempt را یا به‌صورت مستقیم (`this.queueHealthIndicator.isHealthy('queue')`) یا در قالب یک تابع (مانند مثال بالا) به `health.check([...])` ارسال کنید.

##### کنترل صریح با up() و down()

گاهی «سالم» معنایی فراتر از «عملیات خطا پرتاب نکرد» دارد. برای اینکه خودتان دربارهٔ وضعیت تصمیم بگیرید، به‌جای استفاده از `attempt()` مستقیماً `up()` یا `down()` برگردانید. Indicator زیر تنها تا زمانی سالم است که Cache متصل باشد.

```typescript
@@filename(cache.health)
@Injectable()
export class CacheHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly cache: CacheService,
  ) {}

  async isHealthy(key: string) {
    const indicator = this.healthIndicatorService.check(key);
    const isConnected = await this.cache.isConnected();

    if (!isConnected) {
      return indicator.down('cache unreachable');
    }

    return indicator.up();
  }
}
```

هر دو متد `up()` و `down()` یا شیئی شامل داده‌های اضافی (که به نتیجه اضافه می‌شود) یا یک رشته (که به‌عنوان Property با نام `message` اضافه می‌شود) را می‌پذیرند.

##### وضعیت Degraded

هر مشکلی دلیل موجهی برای خارج کردن برنامه از چرخهٔ سرویس‌دهی نیست. برای نمونه، در دسترس نبودن یک Cache برنامه را کند می‌کند اما آن را از کار نمی‌اندازد. برای چنین مواردی، یک Indicator می‌تواند `degraded()` برگرداند. یک Indicator در وضعیت Degraded باعث شکست Health Check نمی‌شود: زیر `info` فهرست می‌شود، وضعیت کلی `'degraded'` می‌شود و کد وضعیت HTTP همچنان `200` می‌ماند. Orchestratorها به ارسال ترافیک ادامه می‌دهند، درحالی‌که این وضعیت در پایش قابل مشاهده می‌ماند.

```typescript
@@filename(cache.health)
// Within the `CacheHealthIndicator`-class
if (!isConnected) {
  return indicator.degraded('cache unreachable, serving without cache');
}
```

```json
{
  "status": "degraded",
  "info": {
    "cache": { "status": "degraded", "message": "cache unreachable, serving without cache" }
  },
  "error": {},
  "details": {
    "cache": { "status": "degraded", "message": "cache unreachable, serving without cache" }
  }
}
```

مانند `up()` و `down()`، `degraded()` نیز یا شیئی شامل داده‌های اضافی یا یک رشتهٔ پیام را می‌پذیرد. به‌محض اینکه وضعیت یکی از Indicatorها برابر `'down'` شود، صرف‌نظر از Indicatorهای Degraded، وضعیت کلی `'error'` خواهد بود.

> warning **هشدار** یک Health Indicator ساخته‌شده با `up()`، `down()` و `degraded()` وضعیت خود را با برگرداندن یکی از آن‌ها گزارش می‌دهد. اگر این Health Indicator خطا پرتاب کند، Terminus آن را خطای برنامه‌نویسی تلقی می‌کند. در این حالت به‌جای گزارش وضعیت ناسالم، کل Health Check متوقف می‌شود و به‌جای `503` پاسخ `500` برمی‌گردد. اگر Indicator شما عملیاتی را Wrap می‌کند که ممکن است خطا پرتاب کند، از `attempt()` استفاده کنید که خطای پرتاب‌شده را به وضعیت `'down'` تبدیل می‌کند.

#### پیکربندی یک بررسی

هر بررسی ساخته‌شده با `attempt()` یک `HealthCheckAttempt` برمی‌گرداند. این شامل Indicatorهای سفارشی شما و همچنین Indicatorهای داخلی (به‌جز `HttpHealthIndicator` منسوخ‌شده) می‌شود. پیش از اجرای Attempt، می‌توانید آن را با فراخوانی زنجیره‌ای متد‌های زیر پیکربندی کنید. ترتیب زنجیره کردن آن‌ها اهمیتی ندارد.

برای تعیین مدت‌زمان می‌توانید تعداد میلی‌ثانیه‌ها یا رشته‌ای مانند `'200ms'`، `'2s'` یا `'15m'` را وارد کنید.

##### Timeoutها

`withTimeout()` مدت‌زمانی را که Attempt می‌تواند طول بکشد محدود می‌کند. به‌محض پایان زمان، Indicator برابر `'down'` علامت‌گذاری می‌شود و شیئی از نوع `AbortSignal` که تابع شما به‌عنوان Property `signal` از آرگومان خود دریافت می‌کند، Abort می‌شود. آن `signal` را به عملیات اصلی (برای نمونه به `fetch()`) ارسال کنید تا آن هم لغو شود و در پس‌زمینه باقی نماند.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class
@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.db.pingCheck('database').withTimeout('1.5s'),
    () => this.queueHealthIndicator.isHealthy('queue'),
  ]);
}
```

اگر Queue در Indicator سفارشی ظرف یک ثانیه پاسخ ندهد، Health Check با نتیجهٔ زیر پاسخ می‌دهد:

```json
{
  "status": "error",
  "info": {
    "database": { "status": "up", "responseTime": 12 }
  },
  "error": {
    "queue": { "status": "down", "message": "timeout of 1000ms exceeded", "responseTime": 1001 }
  },
  "details": {
    "database": { "status": "up", "responseTime": 12 },
    "queue": { "status": "down", "message": "timeout of 1000ms exceeded", "responseTime": 1001 }
  }
}
```

> warning **هشدار** گزینهٔ `timeout` در Indicatorهای داخلی پایگاه‌داده، Microservice و gRPC (برای نمونه `this.db.pingCheck('database', {{ '{' }} timeout: 1500 {{ '}' }})`) منسوخ شده است. به‌جای آن `.withTimeout()` را روی Attempt بازگشتی به‌صورت زنجیره‌ای فراخوانی کنید.

##### Caching

Orchestratorها معمولاً هر چند ثانیه یک بار Health Checkها را Poll می‌کنند و اجرای برخی بررسی‌ها در هر Request بیش از حد پرهزینه است. `cacheFor()` نتیجهٔ یک Attempt را برای مدت‌زمان داده‌شده Cache می‌کند. تا زمانی که نتیجهٔ ذخیره‌شده معتبر است، تابع دوباره اجرا نمی‌شود. اگر اجرای تابع در جریان باشد، همهٔ Health Checkهای هم‌زمان از نتیجهٔ همان اجرا استفاده می‌کنند. Cache میان Requestها مشترک است و کلید آن همان کلید Indicator است.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class
@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.db.pingCheck('database').withTimeout('1.5s').cacheFor('5s'),
  ]);
}
```

نتایج ارائه‌شده از Cache با `cachedResponse: true` علامت‌گذاری می‌شوند:

```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up", "responseTime": 12, "cachedResponse": true }
  },
  "error": {},
  "details": {
    "database": { "status": "up", "responseTime": 12, "cachedResponse": true }
  }
}
```

##### بررسی‌های کند

وابستگی‌ای که همچنان پاسخ می‌دهد اما کند است، `'down'` نیست. `degradedAfter()` یک Attempt را در صورتی که موفق شود اما دست‌کم به اندازهٔ زمان تعیین‌شده طول بکشد، به‌جای `'up'` برابر `'degraded'` علامت‌گذاری می‌کند. آن را با `withTimeout()` ترکیب کنید تا تعیین کنید از چه زمانی وضعیت وابستگی کُند به `'down'` تبدیل می‌شود.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class
@Get()
@HealthCheck()
check() {
  return this.health.check([
    // < 200ms: up, 200-1000ms: degraded, > 1000ms: down
    () => this.db.pingCheck('database').degradedAfter('200ms').withTimeout('1s'),
  ]);
}
```

اگر پایگاه‌داده پس از 800 میلی‌ثانیه پاسخ دهد، Health Check همچنان با کد وضعیت `200` پاسخ می‌دهد، اما وضعیت `'degraded'` را گزارش می‌کند (بخش [وضعیت Degraded](#وضعیت-degraded) را ببینید):

```json
{
  "status": "degraded",
  "info": {
    "database": { "status": "degraded", "responseTime": 800 }
  },
  "error": {},
  "details": {
    "database": { "status": "degraded", "responseTime": 800 }
  }
}
```

##### بررسی‌های غیربحرانی

برخی وابستگی‌ها برای پاسخ‌دهی به Requestها ضروری نیستند. برای نمونه، اگر Queue `emails` در دسترس نباشد، ایمیل‌ها بعداً ارسال می‌شوند اما برنامه همچنان کار می‌کند. شما می‌خواهید مشکل را در Health Check ببینید، اما Orchestrator نباید برنامه را از چرخهٔ سرویس‌دهی خارج کند. `degradedOnFailure()` یک Attempt ناموفق را به‌جای `'down'` برابر `'degraded'` علامت‌گذاری می‌کند. این رفتار هم برای خطاهای پرتاب‌شده و هم برای Timeoutها اعمال می‌شود. پیام خطا در نتیجه باقی می‌ماند.

```typescript
@@filename(health.controller)
// Within the `HealthController`-class
@Get()
@HealthCheck()
check() {
  return this.health.check([
    () => this.db.pingCheck('database').withTimeout('1.5s'),
    () => this.queueHealthIndicator.isHealthy('queue').degradedOnFailure(),
  ]);
}
```

اگر Queue به‌موقع پاسخ ندهد، Health Check با کد وضعیت `200` و نتیجهٔ زیر پاسخ می‌دهد:

```json
{
  "status": "degraded",
  "info": {
    "database": { "status": "up", "responseTime": 12 },
    "queue": { "status": "degraded", "message": "timeout of 1000ms exceeded", "responseTime": 1001 }
  },
  "error": {},
  "details": {
    "database": { "status": "up", "responseTime": 12 },
    "queue": { "status": "degraded", "message": "timeout of 1000ms exceeded", "responseTime": 1001 }
  }
}
```

می‌توانید هر دو متد را روی یک Attempt ترکیب کنید. در این صورت، بررسی کند و بررسی ناموفق هر دو وضعیت `'degraded'` می‌گیرند؛ اما تنها مورد ناموفق دارای `message` است.

##### داده‌های اضافی

سه متد داده‌های خودتان را به نتیجهٔ یک بررسی اضافه می‌کنند:

- `withData()` داده‌های ایستا را به هر نتیجه اضافه می‌کند، مانند تیم مالک یک وابستگی.
- `withSuccessData()` هنگام موفقیت بررسی، داده‌ها را از مقدار بازگشتی تابع Attempt انتخاب می‌کند.
- `withFailureData()` هنگام شکست بررسی، داده‌ها را از خطا انتخاب می‌کند.

```typescript
this.healthIndicatorService
  .check('payments')
  .attempt(() => this.payments.ping())
  .withData({ owner: 'team-billing' })
  .withSuccessData((result) => ({ region: result.region }))
  .withFailureData((error) => ({ code: (error as PaymentError).code }));
```

اگر Service پرداخت اتصال را رد کند، نتیجه به این شکل خواهد بود:

```json
{
  "status": "error",
  "info": {},
  "error": {
    "payments": { "status": "down", "message": "connect ECONNREFUSED 10.0.0.7:443", "owner": "team-billing", "code": "ECONNREFUSED", "responseTime": 4 }
  },
  "details": {
    "payments": { "status": "down", "message": "connect ECONNREFUSED 10.0.0.7:443", "owner": "team-billing", "code": "ECONNREFUSED", "responseTime": 4 }
  }
}
```

`withSuccessData()` و `withFailureData()` یک تابع Sync یا Async، یا یک شیء را می‌پذیرند. این متد‌ها روی Indicatorهای داخلی نیز کار می‌کنند، برای نمونه `this.db.pingCheck('database').withData({{ '{' }} owner: 'team-billing' {{ '}' }})`.

هنگام افزودن داده این نکات را در نظر داشته باشید:

- فراخوانی‌های چندبارهٔ یک متد با هم ادغام می‌شوند و آخرین فراخوانی اولویت دارد.
- کلیدهای `status`، `responseTime` و `cachedResponse` توسط Terminus رزرو شده‌اند. در داده‌های شما نادیده گرفته می‌شوند و یک بار به‌ازای هر Indicator هشداری Log می‌شود.

#### Logging

به‌صورت پیش‌فرض، Terminus هنگام شکست یک Health Check یک خطا Log می‌کند. هنگامی که یک Timeout برای Graceful Shutdown پیکربندی شده باشد، پیشرفت خاموش شدن را نیز Log می‌کند. متد `TerminusModule.forRoot()` کنترل بیشتری بر نحوهٔ Log کردن خطاها به شما می‌دهد و اجازه می‌دهد Logging را به‌طور کامل در اختیار بگیرید.

این بخش گام‌به‌گام ساخت یک Logger سفارشی به نام `TerminusLogger` را نشان می‌دهد. این Logger از `ConsoleLogger` داخلی ارث می‌برد تا بتوانید انتخاب کنید کدام بخش‌های Logger را بازنویسی کنید.

> info **نکته** برای یادگیری بیشتر دربارهٔ Loggerهای سفارشی در Nest، بخش [تزریق Logger سفارشی](/application/logger#تزریق-یک-logger-سفارشی) را ببینید.


```typescript
@@filename(terminus-logger.service)
import { Injectable, Scope, ConsoleLogger } from '@nestjs/common';

@Injectable({ scope: Scope.TRANSIENT })
export class TerminusLogger extends ConsoleLogger {
  error(message: any, stack?: string, context?: string): void;
  error(message: any, ...optionalParams: any[]): void;
  error(
    message: unknown,
    stack?: unknown,
    context?: unknown,
    ...rest: unknown[]
  ): void {
    // Override how error messages are logged here
  }
}
```

پس از ساخت Logger سفارشی، آن را به `TerminusModule.forRoot()` ارسال کنید:

```typescript
@@filename(health.module)
@Module({
imports: [
  TerminusModule.forRoot({
    logger: TerminusLogger,
  }),
],
})
export class HealthModule {}
```


برای غیرفعال کردن تمام پیام‌های Log از سوی Terminus (از جمله پیام‌های خطا)، گزینهٔ `logger` را برابر `false` تنظیم کنید:

```typescript
@@filename(health.module)
@Module({
imports: [
  TerminusModule.forRoot({
    logger: false,
  }),
],
})
export class HealthModule {}
```



همچنین می‌توانید نحوهٔ نمایش خطاهای Health Check را در Logهای خود پیکربندی کنید.

| سبک Log خطا          | توضیح                                                                                                                        | مثال                                                              |
|:------------------|:-----------------------------------------------------------------------------------------------------------------------------------|:---------------------------------------------------------------------|
| `json` (پیش‌فرض) | هنگام شکست یک بررسی، خلاصهٔ نتیجهٔ Health Check را به‌صورت یک شیء JSON چاپ می‌کند                                                    | <figure><img src="/assets/Terminus_Error_Log_Json.png" /></figure>   |
| `pretty`          | هنگام شکست یک بررسی، خلاصهٔ نتیجهٔ Health Check را در کادرهای قالب‌بندی‌شده با برجسته‌سازی نتایج موفق و ناموفق چاپ می‌کند      | <figure><img src="/assets/Terminus_Error_Log_Pretty.png" /></figure> |

برای تغییر سبک Log، از گزینهٔ پیکربندی `errorLogStyle` استفاده کنید:

```typescript
@@filename(health.module)
@Module({
  imports: [
    TerminusModule.forRoot({
      errorLogStyle: 'pretty',
    }),
  ]
})
export class HealthModule {}
```

#### Timeout مربوط به Graceful Shutdown

اگر لازم است برنامه با تأخیر خاموش شود، Terminus می‌تواند این تأخیر را با گزینهٔ `gracefulShutdownTimeoutMs` (به میلی‌ثانیه، پیش‌فرض `0`) برای شما مدیریت کند.
این تنظیم به‌ویژه در کنار یک Orchestrator مانند Kubernetes بسیار مفید است.
با تعیین تأخیری کمی طولانی‌تر از فاصلهٔ بین دو بررسی Readiness، می‌توانید هنگام خاموش کردن Containerها به Zero Downtime دست یابید: به‌محض دریافت Signal خاتمه، Health Check وضعیت `'shutting_down'` را با کد وضعیت `503` گزارش می‌دهد تا Orchestrator ارسال ترافیک جدید را متوقف کند، درحالی‌که برنامه در طول این تأخیر پردازش Requestهای در جریان را به پایان می‌رساند.

```typescript
@@filename(health.module)
@Module({
  imports: [
    TerminusModule.forRoot({
      gracefulShutdownTimeoutMs: 1000,
    }),
  ]
})
export class HealthModule {}
```

> warning **هشدار** این تأخیر تنها روی `SIGTERM` اعمال می‌شود، یعنی همان Signal ارسالی توسط Orchestratorهایی مانند Kubernetes هنگام متوقف کردن یک Container. Signalهای دیگر (مانند `SIGINT` از `Ctrl+C`) همچنان Health Check را به `'shutting_down'` تغییر می‌دهند، اما برنامه را بلافاصله خاموش می‌کنند. مطمئن شوید [Shutdown Hookها](/fundamentals/lifecycle-events#application-shutdown) فعال باشند؛ در غیر این صورت Terminus هرگز آن Signal را دریافت نمی‌کند.

#### مستندسازی Swagger

اگر پکیج `@nestjs/swagger` نصب شده باشد، Decorator `@HealthCheck()` این Endpoint را برای شما مستندسازی می‌کند. پاسخ‌های `200` و `503` را توصیف می‌کند و دو Schema ثبت می‌کند که میان تمام Endpointهای Health Check شما مشترک هستند: `TerminusHealthCheckResult` و `TerminusHealthIndicatorResult`.

برای غیرفعال کردن مستندسازی یک Endpoint، گزینهٔ `swaggerDocumentation` را برابر `false` تنظیم کنید:

```typescript
@@filename(health.controller)
// Within the `HealthController`-class
@Get()
@HealthCheck({ swaggerDocumentation: false })
check() {
  return this.health.check([]);
}
```

#### Bundling

Terminus، Peer Dependencyهای اختیاری خود (برای نمونه `@nestjs/typeorm` یا `@nestjs/mongoose`) را با `import()` بارگذاری می‌کند تا Bundlerها بتوانند آن‌ها را در Bundle بگنجانند. اگر Build شما `node_modules` را به‌صورت External نگه می‌دارد (که پیش‌فرض Nest CLI است)، نیازی نیست کاری انجام دهید.

اگر برنامهٔ خود را همراه با وابستگی‌هایش Bundle می‌کنید، Bundler برای یافتن Peer Dependencyهای اختیاری نصب‌نشده هم تلاش می‌کند و Build شکست می‌خورد. آن پکیج‌ها را به‌عنوان External علامت‌گذاری کنید. برای نمونه با esbuild:

```typescript
await build({
  entryPoints: ['dist/main.js'],
  bundle: true,
  platform: 'node',
  external: ['@nestjs/mongoose', '@nestjs/sequelize', '@mikro-orm/core'],
});
```

با webpack یا Rspack از گزینهٔ `externals` یا `IgnorePlugin` استفاده کنید. Rollup، Rolldown و Vite پکیج‌هایی را که نتوانند Resolve کنند به‌صورت پیش‌فرض External نگه می‌دارند.

پکیج `@nestjs/swagger` استثنا است: Terminus آن را با `require()` بارگذاری می‌کند که تنها webpack آن را دنبال می‌کند. با سایر Bundlerها، `@nestjs/swagger` را External نگه دارید، وگرنه Endpointهای Health Check در [مستندسازی Swagger](#مستندسازی-swagger) وجود نخواهند داشت. این Endpointها در مستندات یک CommonJS Bundle ساخته‌شده با esbuild (خروجی پیش‌فرض آن برای `platform: 'node'`) نیز نمایش داده نمی‌شوند، زیرا Terminus در آن حالت نمی‌تواند آن پکیج را بارگذاری کند.

#### Test کردن

برای Test کردن اینکه برنامهٔ شما اختلال در یکی از وابستگی‌ها را چگونه گزارش می‌دهد، Indicator را در یک [End-to-End Test](/fundamentals/testing#end-to-end-testing) جایگزین کنید:

```typescript
const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(QueueHealthIndicator)
  .useValue({
    isHealthy: () => ({ queue: { status: 'down', message: 'queue unreachable' } }),
  })
  .compile();

const app = moduleRef.createNestApplication();
await app.init();

await request(app.getHttpServer()).get('/health').expect(503);
```

> info **نکته** `@nestjs/terminus` به‌صورت ES Module منتشر شده است. اگر Testهای شما روی Jest اجرا می‌شوند، [راهنمای مهاجرت](/migration-guide#testing-stack) را ببینید.

#### Observability

هر Health Check به یک پرسش Orchestrator پاسخ می‌دهد: آیا این نمونه باید ترافیک دریافت کند؟ به شما نمی‌گوید کدام Route پس از آخرین Deploy کندتر شده یا نمونه‌ای که در Readiness Probe شکست خورده مشغول چه کاری بوده است. [NestJS Observe](https://www.observe.nestjs.com/?ref=docs-terminus 'NestJS Observe')، پلتفرم رسمی Observability ما، Requestها، Jobها، خطاها، Queryها و Traceها را ثبت می‌کند و از میزان مصرف CPU و حافظه و تأخیر Event Loop در هر نمونه نیز نمونه‌برداری می‌کند. دو مورد از تنظیمات این پلتفرم در کنار بررسی‌های این فصل کاربرد دارند.

Probeها هر چند ثانیه یک بار Health Endpoint را فراخوانی می‌کنند و اگر نادیده گرفته نشوند، ترافیک واقعی را در میان Metricهای Request پنهان می‌کنند. آن‌ها را با گزینهٔ `http.ignore` در SDK کنار بگذارید (بخش [نادیده گرفتن عملیات پرسروصدا](/observability/sdk#ignoring-noisy-operations) را ببینید):

```typescript
@@filename(app.module)
ObserveModule.forRoot({
  // ...
  http: { ignore: ['/health'] },
});
```

موفق بودن یک بررسی Liveness نیز به این معنا نیست که برنامه در حال سرویس‌دهی است. برای برنامه‌هایی که شبانه‌روزی اجرا می‌شوند، همهٔ طرح‌ها، حتی طرح رایگان، هشدار داخلی دارند. اگر فعالیت برنامه متوقف شود یا نرخ خطای آن غیرعادی شود، این هشدار از طریق ایمیل به شما اطلاع می‌دهد. فصل [Observability](/observability/overview) را ببینید.

#### مثال‌های بیشتر

[نمونهٔ kitchen sink](https://github.com/nestjs/terminus/tree/master/sample/000-kitchen-sink-app) یک برنامهٔ کوچک است که بیشتر مطالب این فصل را ترکیب می‌کند: بررسی Liveness و Readiness، Health Indicatorهای داخلی و سفارشی، وضعیت `'degraded'` و Testها. به هیچ پایگاه‌داده‌ای نیاز ندارد.

مثال‌های قابل‌اجرای بیشتر (یکی به‌ازای هر Health Indicator داخلی) در [پوشهٔ نمونه‌های Terminus](https://github.com/nestjs/terminus/tree/master/sample) در دسترس‌اند.
