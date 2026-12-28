### Rate Limiting

یکی از روش‌های رایج برای محافظت از برنامه‌ها در برابر حملات Brute-Force، **Rate Limiting** است. برای شروع، پکیج `@nestjs/throttler` را نصب کنید.

```bash
$ npm i --save @nestjs/throttler
```

پس از تکمیل نصب، `ThrottlerModule` را مانند سایر پکیج‌های Nest با متد `forRoot()` یا `forRootAsync()` پیکربندی کنید.

```typescript
@@filename(app.module)
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60000,
          limit: 10,
        },
      ],
    }),
  ],
})
export class AppModule {}
```

این کار گزینه‌های سراسری را برای Routeهای محافظت‌شدهٔ برنامهٔ شما تنظیم می‌کند: `ttl` (زمان ماندگاری به میلی‌ثانیه) و `limit` (حداکثر تعداد Requestها درون بازهٔ `ttl`).

پس از Import کردن Module، نحوهٔ متصل کردن `ThrottlerGuard` را انتخاب کنید. هر نوع اتصال توضیح‌داده‌شده در فصل [Guardها](/guards#guardها) کار می‌کند. برای نمونه، برای متصل کردن Guard به‌صورت سراسری، این Provider را به یکی از Moduleها اضافه کنید:

```typescript
{
  provide: APP_GUARD,
  useClass: ThrottlerGuard
}
```

#### چند تعریف Throttler

گاهی به چند تعریف Throttling نیاز دارید، مانند حداکثر 3 فراخوانی در ثانیه، 20 فراخوانی در 10 ثانیه و 100 فراخوانی در دقیقه. برای این کار، آن‌ها را در آرایه با گزینه‌های نام‌گذاری‌شده تعریف کنید. بعداً می‌توانید در Decoratorهای `@SkipThrottle()` و `@Throttle()` به این نام‌ها ارجاع دهید تا گزینه‌ها را به‌ازای هر Route یا Controller تغییر دهید.

```typescript
@@filename(app.module)
@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 3,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 20
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 100
      }
    ]),
  ],
})
export class AppModule {}
```

#### سفارشی‌سازی

ممکن است بخواهید Guard را به یک Controller یا به‌صورت سراسری متصل کنید، اما Rate Limiting را برای یک یا چند Endpoint غیرفعال کنید. برای این منظور، از Decorator `@SkipThrottle()` برای غیرفعال کردن Throttler روی کل یک کلاس یا یک Route واحد استفاده کنید. Decorator `@SkipThrottle()` همچنین شیئی با کلیدهای رشته‌ای (نام‌های Throttler) و مقادیر Boolean می‌پذیرد. این قابلیت زمانی مفید است که می‌خواهید _بیشتر_ بخش‌های یک Controller را مستثنا کنید اما نه تمام Routeها را، و همچنین زمانی که بیش از یک مجموعهٔ Throttler دارید و می‌خواهید مستثنا کردن را به‌ازای هر مجموعه پیکربندی کنید. اگر شیئی ارسال نکنید، مقدار پیش‌فرض برابر `{{ '{' }} default: true {{ '}' }}` است.

```typescript
@SkipThrottle()
@Controller('users')
export class UsersController {}
```

Decorator `@SkipThrottle()` می‌تواند یک Route یا کلاس را مستثنا کند، یا Rate Limiting را برای یک Route در کلاسی که مستثنا شده است، دوباره فعال کند.

```typescript
@SkipThrottle()
@Controller('users')
export class UsersController {
  // Rate limiting is applied to this route.
  @SkipThrottle({ default: false })
  dontSkip() {
    return 'List users work with Rate limiting.';
  }
  // This route will skip rate limiting.
  doSkip() {
    return 'List users work without Rate limiting.';
  }
}
```

Decorator `@Throttle()` مقادیر `limit` و `ttl` تنظیم‌شده در Module ریشه را بازنویسی می‌کند تا گزینه‌های امنیتی سخت‌گیرانه‌تر یا آزادتر اعمال شود. می‌توانید آن را روی کلاس یا متد اعمال کنید. از نسخهٔ 5 به بعد، این Decorator شیئی می‌پذیرد که کلیدهای آن نام مجموعه‌های Throttler و مقادیر آن اشیایی با کلیدهای `limit` و `ttl` (و به‌صورت اختیاری `blockDuration`) هستند، مشابه گزینه‌های ارسالی به Module ریشه. اگر در گزینه‌های ریشه نامی تنظیم نکرده‌اید، از کلید `default` استفاده کنید:

```typescript
// Override default configuration for Rate limiting and duration.
@Throttle({ default: { limit: 3, ttl: 60000 } })
@Get()
findAll() {
  return "List users works with custom rate limiting.";
}
```

#### Proxyها

اگر برنامهٔ شما پشت یک Proxy Server اجرا می‌شود، HTTP Adapter را برای اعتماد به Proxy پیکربندی کنید. گزینه‌های `trust proxy` در [Express](http://expressjs.com/en/guide/behind-proxies.html)، [Fastify](https://www.fastify.io/docs/latest/Reference/Server/#trustproxy) و [Node Adapter](/http/performance#node-adapter) را ببینید.

مثال زیر `trust proxy` را برای Express Adapter فعال می‌کند:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 'loopback'); // Trust requests from the loopback address
  await app.listen(3000);
}

await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.set('trust proxy', 'loopback'); // Trust requests from the loopback address
  await app.listen(3000);
}

await bootstrap();
```

برای Fastify Adapter، به‌جای آن گزینهٔ `trustProxy` را ارسال کنید:

```typescript
@@filename(main)
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter({ trustProxy: 'loopback' }), // Trust requests from the loopback address
);
@@switch
const app = await NestFactory.create(
  AppModule,
  new FastifyAdapter({ trustProxy: 'loopback' }), // Trust requests from the loopback address
);
```

> warning **هشدار** در Fastify نسخهٔ 5.12.1 و بالاتر، که `@nestjs/platform-fastify` نسخهٔ 12 نصب می‌کند، ارسال یک عدد به‌عنوان `trustProxy` (تعداد Hop مانند `1`) باعث می‌شود Fastify به هیچ Proxy اعتماد نکند. در این صورت `request.ip` نشانی خود Proxy است و Throttler تمام Clientهای پشت Proxy را یکی می‌شمارد. به‌جای آن، مانند مثال بالا، نشانی یا بازهٔ Proxy خود را ارسال کنید.

برای Node Adapter، گزینهٔ `trustProxy` آن را ارسال کنید که همان مقادیر Fastify را می‌پذیرد (در اینجا نیز ارسال یک عدد باعث می‌شود به هیچ Proxy اعتماد نشود):

```typescript
@@filename(main)
const app = await NestFactory.create<NestNodeApplication>(
  AppModule,
  new NodeAdapter({ trustProxy: 'loopback' }), // Trust requests from the loopback address
);
@@switch
const app = await NestFactory.create(
  AppModule,
  new NodeAdapter({ trustProxy: 'loopback' }), // Trust requests from the loopback address
);
```

فعال کردن `trust proxy` به شما امکان می‌دهد نشانی IP اصلی را از Header `X-Forwarded-For` بازیابی کنید. همچنین می‌توانید متد `getTracker()` را بازنویسی کنید تا به‌جای اتکا به `req.ip`، نشانی IP را از این Header استخراج کنید. مثال زیر برای Express و Node Adapter است که `req.ips` را به یک شکل مرتب می‌کنند:

```typescript
@@filename(throttler-behind-proxy.guard)
import { ThrottlerGuard } from '@nestjs/throttler';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    return req.ips.length ? req.ips[0] : req.ip; // individualize IP extraction to meet your own needs
  }
}
```

> info **نکته** در Fastify، آرایهٔ `request.ips` از نزدیک‌ترین نشانی به دورترین مرتب می‌شود؛ بنابراین نخستین عنصر آن نشانی Proxy است و این Guard تمام Clientهای پشت Proxy را یکی می‌شمارد. در این حالت، Tracker پیش‌فرض را که از `request.ip` استفاده می‌کند نگه دارید. API شیء Request را برای [Express](https://expressjs.com/en/api.html#req.ips) و [Fastify](https://www.fastify.io/docs/latest/Reference/Request/) ببینید.

#### WebSocketها

این Module با WebSocketها کار می‌کند، اما مستلزم ارث‌بری از کلاس `ThrottlerGuard` و بازنویسی متد `handleRequest()` آن به شکل زیر است:

```typescript
@Injectable()
export class WsThrottlerGuard extends ThrottlerGuard {
  async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const { context, limit, ttl, throttler, blockDuration, generateKey } =
      requestProps;

    const client = context.switchToWs().getClient();
    const tracker = client._socket.remoteAddress;
    const key = generateKey(context, tracker, throttler.name);
    const { totalHits, timeToExpire, isBlocked, timeToBlockExpire } =
      await this.storageService.increment(
        key,
        ttl,
        limit,
        blockDuration,
        throttler.name,
      );

    // Throw an error when the user reached their limit.
    if (isBlocked) {
      await this.throwThrottlingException(context, {
        limit,
        ttl,
        key,
        tracker,
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire,
      });
    }

    return true;
  }
}
```

> info **نکته** مثال بالا نشانی Client را از `client._socket` می‌خواند که با پکیج `@nestjs/platform-ws` کار می‌کند. اگر از `@nestjs/platform-socket.io` استفاده می‌کنید، `client._socket` را با `client.conn` جایگزین کنید.

هنگام کار با WebSocketها نکات زیر را در نظر داشته باشید:

- این Guard را با `APP_GUARD` یا `app.useGlobalGuards()` ثبت نکنید. Guardهای سراسری برای Routeهای HTTP نیز اجرا می‌شوند، در حالی که این Guard تنها Contextهای WebSocket را مدیریت می‌کند.
- وقتی تعداد Requestها به حد مجاز می‌رسد، Nest یک Event `exception` منتشر می‌کند؛ بنابراین مطمئن شوید یک Listener برای آن آماده است.

> info **نکته** هنگامی که [چند تعریف Throttler](/security/rate-limiting#چند-تعریف-throttler) پیکربندی می‌کنید، `handleRequest()` یک بار به‌ازای هر مجموعهٔ Throttler اجرا می‌شود. همان‌طور که در بالا نشان داده شده است، هنگام تولید کلید ذخیره‌سازی و هنگام فراخوانی `storageService.increment()` مقدار `throttler.name` را از `ThrottlerRequest` ارسال کنید تا هر Throttler نام‌گذاری‌شده محدودیت خود را ردیابی کند.

#### GraphQL

`ThrottlerGuard` با Requestهای GraphQL نیز کار می‌کند. دوباره از Guard ارث‌بری کنید، اما این بار متد `getRequestResponse()` را بازنویسی کنید:

```typescript
@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  getRequestResponse(context: ExecutionContext) {
    const gqlCtx = GqlExecutionContext.create(context);
    const ctx = gqlCtx.getContext();
    return { req: ctx.req, res: ctx.res };
  }
}
```

Guard مقادیر `req` و `res` را از Context مربوط به GraphQL می‌خواند؛ بنابراین گزینهٔ `context` باید هر دو را در آن قرار دهد، همان‌طور که در بخش [دسترسی به اشیای Request و Response](/graphql/quick-start#accessing-the-request-and-response-objects) نشان داده شده است. در Fastify، این گزینه Request و Reply را دریافت می‌کند: `context: (request, reply) => ({{ '{' }} req: request, res: reply {{ '}' }})`. بدون `res`، تمام Requestها با خطای `Cannot read properties of undefined (reading 'header')` شکست می‌خورند، مگر آنکه `setHeaders` برابر `false` باشد.

Subscriptionها هیچ Request و Response از نوع HTTP ندارند؛ بنابراین Guard روی آن‌ها نیز به همین شکل شکست می‌خورد. برای مستثنا کردن آن‌ها از Rate Limiting، متد `shouldSkip()` را نیز بازنویسی کنید:

```typescript
@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  getRequestResponse(context: ExecutionContext) {
    const gqlCtx = GqlExecutionContext.create(context);
    const ctx = gqlCtx.getContext();
    return { req: ctx.req, res: ctx.res };
  }

  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const info = GqlExecutionContext.create(context).getInfo();
    return info?.operation.operation === 'subscription';
  }
}
```

به‌عنوان جایگزین، می‌توانید `@SkipThrottle()` را روی هر Subscription Resolver قرار دهید. این Decorator، Throttler پیش‌فرض یعنی `default` را مستثنا می‌کند؛ بنابراین با [Throttlerهای نام‌گذاری‌شده](/security/rate-limiting#multiple-throttler-definitions)، نام آن‌ها را ارسال کنید: `@SkipThrottle({{ '{' }} short: true, long: true {{ '}' }})`.

#### پیکربندی

گزینه‌های زیر برای هر شیء درون آرایهٔ ارسالی به `ThrottlerModule` معتبر هستند:

<table>
  <tr>
    <td><code>name</code></td>
    <td>نامی که به‌صورت داخلی برای ردیابی مجموعهٔ Throttler در حال استفاده به کار می‌رود. در صورت ارسال نشدن، پیش‌فرض <code>default</code> است. برای Throttlerهای نام‌گذاری‌شده، نام به Headerهای Response مربوط به Rate Limit نیز اضافه می‌شود (برای نمونه <code>X-RateLimit-Remaining-long</code>)</td>
  </tr>
  <tr>
    <td><code>ttl</code></td>
    <td>تعداد میلی‌ثانیه‌هایی که هر Request در فضای ذخیره‌سازی نگه داشته می‌شود</td>
  </tr>
  <tr>
    <td><code>limit</code></td>
    <td>حداکثر تعداد Requestها درون بازهٔ TTL</td>
  </tr>
  <tr>
    <td><code>blockDuration</code></td>
    <td>تعداد میلی‌ثانیه‌هایی که پس از رسیدن به محدودیت، Requestها مسدود می‌شوند. پیش‌فرض آن مقدار <code>ttl</code> است</td>
  </tr>
  <tr>
    <td><code>ignoreUserAgents</code></td>
    <td>آرایه‌ای از عبارت‌های باقاعده مطابق با User Agentهایی که هنگام Throttling باید نادیده گرفته شوند</td>
  </tr>
  <tr>
    <td><code>skipIf</code></td>
    <td>تابعی که <code>ExecutionContext</code> را می‌گیرد و یک <code>boolean</code> برای صرف‌نظر از منطق Throttler برمی‌گرداند. مانند <code>@SkipThrottle()</code>، اما مبتنی بر Request</td>
  </tr>
  <tr>
    <td><code>getTracker</code></td>
    <td>تابعی که منطق Tracker پیش‌فرض را برای این مجموعهٔ Throttler بازنویسی می‌کند (جدول زیر را ببینید)</td>
  </tr>
  <tr>
    <td><code>generateKey</code></td>
    <td>تابعی که منطق تولید کلید پیش‌فرض را برای این مجموعهٔ Throttler بازنویسی می‌کند (جدول زیر را ببینید)</td>
  </tr>
  <tr>
    <td><code>setHeaders</code></td>
    <td>مشخص می‌کند آیا Headerهای Rate Limit به Response اضافه شوند یا نه. پیش‌فرض <code>true</code> است</td>
  </tr>
</table>

برای تنظیم یک Storage سفارشی، یا اعمال برخی از گزینه‌های بالا به‌صورت سراسری روی تمام مجموعه‌های Throttler، به‌جای آرایه یک شیء گزینه‌ها ارسال کنید. مجموعه‌های Throttler را در ویژگی `throttlers` آن تعریف کنید و از گزینه‌های جدول زیر استفاده کنید:

<table>
  <tr>
    <td><code>storage</code></td>
    <td>یک Storage Service سفارشی که وضعیت Throttling را ردیابی می‌کند. بخش <a href="/security/rate-limiting#storageها">Storageها</a> را ببینید</td>
  </tr>
  <tr>
    <td><code>ignoreUserAgents</code></td>
    <td>آرایه‌ای از عبارت‌های باقاعده مطابق با User Agentهایی که هنگام Throttling باید نادیده گرفته شوند</td>
  </tr>
  <tr>
    <td><code>skipIf</code></td>
    <td>تابعی که <code>ExecutionContext</code> را می‌گیرد و یک <code>boolean</code> برای صرف‌نظر از منطق Throttler برمی‌گرداند. مانند <code>@SkipThrottle()</code>، اما مبتنی بر Request</td>
  </tr>
  <tr>
    <td><code>throttlers</code></td>
    <td>آرایه‌ای از مجموعه‌های Throttler که با استفاده از جدول بالا تعریف می‌شوند</td>
  </tr>
  <tr>
    <td><code>errorMessage</code></td>
    <td>یک <code>string</code> یا تابعی که <code>ExecutionContext</code> و <code>ThrottlerLimitDetail</code> را می‌گیرد و یک <code>string</code> برمی‌گرداند که پیام خطای پیش‌فرض Throttler را بازنویسی می‌کند</td>
  </tr>
  <tr>
    <td><code>getTracker</code></td>
    <td>تابعی که Request و <code>ExecutionContext</code> را می‌گیرد و یک <code>string</code> (یا <code>Promise</code> از آن) برمی‌گرداند و منطق پیش‌فرض متد <code>getTracker()</code> را بازنویسی می‌کند</td>
  </tr>
  <tr>
    <td><code>generateKey</code></td>
    <td>تابعی که <code>ExecutionContext</code>، رشتهٔ Tracker (<code>string</code>) و نام Throttler (<code>string</code>) را می‌گیرد و یک <code>string</code> برمی‌گرداند که کلید ذخیره‌سازی مقدار Rate Limit است. این تابع منطق پیش‌فرض متد <code>generateKey()</code> را بازنویسی می‌کند</td>
  </tr>
  <tr>
    <td><code>setHeaders</code></td>
    <td>مشخص می‌کند آیا Headerهای Rate Limit به Response اضافه شوند یا نه. پیش‌فرض <code>true</code> است</td>
  </tr>
  <tr>
    <td><code>ipv6SubnetPrefix</code></td>
    <td>طول پیشوند مورد استفاده برای گروه‌بندی نشانی‌های IPv6 در یک Tracker واحد، تا یک Client نتواند با چرخش میان نشانی‌های زیرشبکهٔ خود محدودیت را دور بزند. تنها روی Tracker داخلی اعمال می‌شود (نه روی یک <code>getTracker</code> سفارشی). پیش‌فرض <code>64</code> است</td>
  </tr>
</table>

#### پیکربندی ناهمزمان

ممکن است بخواهید پیکربندی Rate Limiting خود را به‌صورت ناهمزمان بارگذاری کنید. از متد `forRootAsync()` استفاده کنید که از Dependency Injection و متد‌های `async` پشتیبانی می‌کند.

یک روش، استفاده از تابع Factory است:

```typescript
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get('THROTTLE_TTL'),
          limit: config.get('THROTTLE_LIMIT'),
        },
      ],
    }),
  ],
})
export class AppModule {}
```

همچنین می‌توانید از ساختار `useClass` استفاده کنید:

```typescript
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useClass: ThrottlerConfigService,
    }),
  ],
})
export class AppModule {}
```

این روش به شرطی کار می‌کند که `ThrottlerConfigService`، Interface `ThrottlerOptionsFactory` را پیاده‌سازی کند.

#### Storageها

Storage داخلی یک Cache درون‌حافظه‌ای است که Requestها را تا پایان TTL آن‌ها ردیابی می‌کند. می‌توانید Storage سفارشی خود را به گزینهٔ `storage` در `ThrottlerModule` ارسال کنید، به شرط آنکه کلاس آن Interface `ThrottlerStorage` را پیاده‌سازی کند.

برای Serverهای توزیع‌شده، می‌توانید از Storage Provider ارائه‌شده توسط جامعهٔ توسعه‌دهندگان برای [Redis](https://github.com/jmcdo29/nest-lab/tree/main/packages/throttler-storage-redis) استفاده کنید تا همهٔ Serverها به یک منبع دادهٔ مشترک متکی باشند.

> info **توجه** `ThrottlerStorage` را می‌توان از `@nestjs/throttler` Import کرد.

#### توابع کمکی زمان

`@nestjs/throttler` پنج تابع کمکی Export می‌کند که زمان‌بندی‌ها را خواناتر از مقادیر خام میلی‌ثانیه می‌کنند: `seconds`، `minutes`، `hours`، `days` و `weeks`. هر یک تعداد معادل میلی‌ثانیه را برمی‌گرداند. برای نمونه، `seconds(5)` مقدار `5000` را برمی‌گرداند.

#### راهنمای مهاجرت

هنگام مهاجرت به نسخهٔ 5 یا بالاتر، قرار دادن گزینه‌های خود درون یک آرایه برای بیشتر برنامه‌ها کافی است.

اگر از Storage سفارشی استفاده می‌کنید، `ttl` و `limit` خود را درون یک آرایه قرار دهید و آن را به ویژگی `throttlers` در شیء گزینه‌ها نسبت دهید.

Decorator `@SkipThrottle()` اکنون یک شیء اختیاری با کلیدهای رشته‌ای (نام‌های Throttler) و مقادیر Boolean می‌پذیرد که پیش‌فرض آن `{{ '{' }} default: true {{ '}' }}` است.

Decorator `@Throttle()` اکنون شیئی با کلیدهای رشته‌ای (نام مجموعه‌های Throttler، که باز هم در صورت نبود نام برابر `'default'` است) و مقادیری از نوع اشیای دارای کلیدهای `limit` و `ttl` می‌پذیرد.

> warning **هشدار** مقدار `ttl` اکنون بر حسب **میلی‌ثانیه** است. اگر برای خوانایی بیشتر می‌خواهید `ttl` را بر حسب ثانیه بنویسید، از تابع کمکی `seconds` همین پکیج استفاده کنید که مقدار را در 1000 ضرب می‌کند.

برای اطلاعات بیشتر، [گزارش تغییرات نسخهٔ 5.0](https://github.com/nestjs/throttler/blob/master/CHANGELOG.md#501) را ببینید.
