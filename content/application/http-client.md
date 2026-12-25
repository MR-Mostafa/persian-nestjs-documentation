### HTTP Client

بیشتر برنامه‌ها سایر Serviceها را از طریق HTTP فراخوانی می‌کنند. پکیج `@nestjs/http-client` یک Client برای این کار فراهم می‌کند که بر پایهٔ API `fetch` همراه Node.js ساخته شده است. این پکیج قابلیت‌هایی را که `fetch` فاقد آن‌هاست اضافه می‌کند: Base URLها، Headerهای پیش‌فرض، بدنه‌های JSON، پارامترهای مسیر و Query، Responseهای دارای نوع، Timeoutها، تلاش‌های مجدد، Interceptorها و Clientهای نام‌گذاری‌شده. آن را به‌صورت یک Module در Nest پیکربندی و مانند هر Provider دیگری تزریق می‌کنید.

این پکیج به‌جز `@nestjs/common` و `@nestjs/core` هیچ وابستگی دیگری ندارد. هر متد یک Promise برمی‌گرداند؛ بنابراین با `await` منتظر نتیجهٔ Requestها می‌مانید و خطاها را با `try`/`catch` مدیریت می‌کنید. اگر Observableها را ترجیح می‌دهید، بخش [کار با RxJS](/application/http-client#کار-با-rxjs) را ببینید.

> info **نکته** این پکیج جایگزین `HttpModule` مبتنی بر Axios از `@nestjs/axios` است که این فصل پیش‌تر به آن می‌پرداخت. `@nestjs/axios` همچنان در دسترس است. برای مهاجرت، بخش [مهاجرت از @nestjs/axios](/application/http-client#مهاجرت-از-nestjsaxios) را ببینید.

#### نصب

برای شروع، پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/http-client
```

#### شروع به کار

`HttpClientModule` را در آن Module که Requestها را ارسال می‌کند Import کنید و یک Client را با متد `register()` ثبت کنید:

```typescript
@@filename(cats.module)
import { Module } from '@nestjs/common';
import { HttpClientModule } from '@nestjs/http-client';
import { CatsService } from './cats.service.js';

@Module({
  imports: [
    HttpClientModule.register({
      baseUrl: 'https://api.example.com/v1',
      timeout: '5s',
    }),
  ],
  providers: [CatsService],
})
export class CatsModule {}
```

سپس کلاس `HttpClient` را تزریق کنید:

```typescript
@@filename(cats.service)
import { Injectable } from '@nestjs/common';
import { HttpClient } from '@nestjs/http-client';
import type { Cat } from './interfaces/cat.interface.js';

@Injectable()
export class CatsService {
  constructor(private readonly http: HttpClient) {}

  async findAll(): Promise<Cat[]> {
    const { data } = await this.http.get<Cat[]>('/cats');
    return data;
  }
}
```

Request به `https://api.example.com/v1/cats` ارسال می‌شود. یک URL نسبی دقیقاً با یک `/` میان آن‌ها به انتهای `baseUrl` اضافه می‌شود؛ بنابراین پیشوند `/v1` حفظ می‌شود (برخلاف `new URL('/cats', base)` که آن را حذف می‌کرد). یک Client بدون `baseUrl` به URLهای مطلق نیاز دارد.

مانند سایر متد‌های `register()`، هر فراخوانی یک Client برای آن Module که آن را Import می‌کند می‌سازد. برای اینکه یک Client در تمام Moduleها قابل‌تزریق باشد، `isGlobal: true` را تنظیم کنید.

#### Clientهای نام‌گذاری‌شده

یک برنامه معمولاً با چند Service بالادستی ارتباط برقرار می‌کند که هر یک Base URL، Credentials و Timeoutهای اختصاصی خود را دارد. به هر Client یک `name` بدهید:

```typescript
@@filename(repos.module)
@Module({
  imports: [
    HttpClientModule.register({
      name: 'github',
      baseUrl: 'https://api.github.com',
      headers: { accept: 'application/vnd.github+json' },
    }),
  ],
  providers: [ReposService],
})
export class ReposModule {}
```

و آن را با Decorator `@InjectHttpClient()` تزریق کنید:

```typescript
@@filename(repos.service)
@Injectable()
export class ReposService {
  constructor(@InjectHttpClient('github') private readonly github: HttpClient) {}
}
```

هر Client که بدون نام ثبت شود، Client پیش‌فرض است و به‌صورت `HttpClient` تزریق می‌شود. تابع `getHttpClientToken(name)` Injection Token یک Client را برمی‌گرداند که در تست‌ها و Custom Providerها کاربردی است.

#### پیش‌فرض‌های سطح برنامه

تنظیماتی که تمام Clientها به اشتراک می‌گذارند، مانند Header `user-agent`، یک Timeout، یک سیاست Retry یا یک Logging Interceptor، در `HttpClientModule.forRoot()` قرار می‌گیرند. آن را یک بار در Module ریشه Import کنید. این Module همیشه سراسری است:

```typescript
@@filename(app.module)
@Module({
  imports: [
    HttpClientModule.forRoot({
      headers: { 'user-agent': 'cats-service/1.0' },
      timeout: '10s',
    }),
    CatsModule,
    ReposModule,
  ],
})
export class AppModule {}
```

`forRoot()` به‌تنهایی هیچ Client ثبت نمی‌کند و `baseUrl` نیز نمی‌پذیرد. تنظیمات اختصاصی هر Client بر پیش‌فرض‌های آن اولویت دارد، با سه استثنا: Headerها ادغام می‌شوند (برای حذف یک Header پیش‌فرض، مقدار آن را در Client برابر `null` قرار دهید)، تنظیمات Retry فیلدبه‌فیلد ادغام می‌شوند و Interceptorهای `forRoot()` پیش از Interceptorهای خود Client اجرا می‌شوند.

#### پیکربندی ناهمگام

برای ساخت گزینه‌های یک Client از سایر Providerها، مانند `ConfigService` از فصل [پیکربندی](/application/configuration#پیکربندی)، از `registerAsync()` استفاده کنید:

```typescript
@@filename(repos.module)
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpClientModule, type Duration } from '@nestjs/http-client';
import { ReposService } from './repos.service.js';

@Module({
  imports: [
    HttpClientModule.registerAsync({
      name: 'github',
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseUrl: config.getOrThrow<string>('GITHUB_API_URL'),
        headers: { authorization: `Bearer ${config.getOrThrow<string>('GITHUB_TOKEN')}` },
        timeout: config.get<Duration>('GITHUB_TIMEOUT', '5s'),
      }),
    }),
  ],
  providers: [ReposService],
})
export class ReposModule {}
```

تابع Factory می‌تواند `async` باشد. این تابع همان گزینه‌های `register()` را با نوع `HttpClientFactoryOptions` برمی‌گرداند، به‌جز `name`، `isGlobal`، `imports` و کلاس‌های Interceptor: Nest برای ساخت Module پیش از اجرای Factory به این موارد نیاز دارد؛ بنابراین آن‌ها کنار `useFactory` قرار می‌گیرند. اگر یک Factory هر یک از این موارد را برگرداند، برنامه هنگام راه‌اندازی متوقف می‌شود.

به‌جای Factory، می‌توانید یک کلاس ارسال کنید که Interface `HttpClientOptionsFactory` را پیاده‌سازی می‌کند. Nest آن را درون Module مربوط به Client نمونه‌سازی می‌کند و متد `createHttpClientOptions()` آن را فراخوانی می‌کند:

```typescript
@@filename(github-client.config)
@Injectable()
export class GithubClientConfig implements HttpClientOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createHttpClientOptions(): HttpClientFactoryOptions {
    return { baseUrl: this.config.getOrThrow<string>('GITHUB_API_URL') };
  }
}
```

```typescript
HttpClientModule.registerAsync({
  name: 'github',
  imports: [ConfigModule],
  useClass: GithubClientConfig,
});
```

برای استفادهٔ مجدد از یک Provider موجود به‌جای ساخت یک نسخهٔ خصوصی، `useExisting: GithubClientConfig` را تعیین کنید و همان Module را که این Provider را Export می‌کند در `imports` قرار دهید. `forRootAsync()` نیز به همین شکل کار می‌کند. در این حالت، کلاس مشخص‌شده با `useClass` یا `useExisting`، Interface `HttpClientModuleOptionsFactory` را با متد `createHttpClientModuleOptions()` پیاده‌سازی می‌کند.

#### ارسال Requestها

یک Client برای هر فعل HTTP یک متد دارد: `get()`، `post()`، `put()`، `patch()`، `delete()`، `head()` و `options()`. هر کدام یک URL و یک شیء اختیاری برای گزینه‌ها می‌گیرد و به یک `HttpResponse` Resolve می‌شود. متد `request()` فعل HTTP را از طریق گزینهٔ `method` دریافت می‌کند.

```typescript
@@filename(repos.service)
@Injectable()
export class ReposService {
  constructor(@InjectHttpClient('github') private readonly github: HttpClient) {}

  async findAll(org: string): Promise<Repo[]> {
    const { data } = await this.github.get<Repo[]>('/orgs/:org/repos', {
      params: { org },
      query: { type: 'public', sort: 'updated', topic: ['nest', 'typescript'] },
    });
    return data;
  }

  async createIssue(owner: string, repo: string, issue: CreateIssueDto): Promise<Issue> {
    const { data } = await this.github.post<Issue>('/repos/:owner/:repo/issues', {
      params: { owner, repo },
      json: issue,
    });
    return data;
  }
}
```

گزینه‌ها مشابه همان مواردی هستند که یک Controller در Nest از Request می‌خواند:

- `params` بخش‌های `:name` مسیر را به‌صورت URI-encoded پر می‌کند. بخشی که مقداری نداشته باشد، حتی در صورت حذف `params`، خطا پرتاب می‌کند؛ کلیدی که با هیچ بخشی مطابقت نداشته باشد، یا مقداری که Request را به Endpoint دیگری هدایت کند (رشتهٔ خالی، `.` یا `..`) نیز به همین ترتیب خطا پرتاب می‌کند.
- `query` یک شیء یا نمونهٔ `URLSearchParams` است که به هر Query موجود در URL اضافه می‌شود. آرایه‌ها کلید را تکرار می‌کنند (`topic=nest&topic=typescript`)، مقادیر `Date` به رشتهٔ ISO تبدیل می‌شوند و مقادیر `null` و `undefined` نادیده گرفته می‌شوند. اولین Request بالا به `https://api.github.com/orgs/nestjs/repos?type=public&sort=updated&topic=nest&topic=typescript` ارسال می‌شود.
- `json` با `JSON.stringify()` Serialize می‌شود و Header `content-type: application/json` را تنظیم می‌کند، مگر اینکه خودتان مقداری برای آن تنظیم کرده باشید.
- `body` بدون تغییر به `fetch` ارسال می‌شود: رشته، `Buffer`، `FormData`، `URLSearchParams`، `Blob`، یک Stream وب یا Node.js، یا یک Async Iterable. یا `json` را ارسال کنید یا `body` را، نه هر دو را. یک Request `GET` یا `HEAD` دارای بدنه، پیش از ارسال هر چیزی خطا پرتاب می‌کند.
- `headers` با Headerهای Client ادغام می‌شود و در صورت تکرار یک Header، مقدار تعیین‌شده در Request اولویت دارد. مقدار `null` یک Header را حذف می‌کند.
- `timeout`، `retry`، `signal`، `throwOnHttpError`، `redirect` و `dispatcher` تنظیمات Client را برای یک Request جایگزین می‌کنند و در ادامه توضیح داده می‌شوند.
- `context` یک شیء با ساختار آزاد است که [Interceptorها](/application/http-client#interceptorها) می‌توانند آن را بخوانند.

آرگومان نوع، مانند `Repo[]`، ساختار `data` را توصیف می‌کند. هیچ چیزی آن را در Runtime بررسی نمی‌کند؛ بنابراین Responseهای APIهایی را که تحت کنترل شما نیستند اعتبارسنجی کنید. گزینهٔ `responseType` نحوهٔ خواندن بدنه را کنترل می‌کند:

| `responseType` | `data` |
| --- | --- |
| `'auto'` (پیش‌فرض) | JSON پس از Parse شدن هنگامی که `content-type` برابر JSON باشد (از جمله انواع `+json`)، در غیر این صورت رشته. در صورت خالی بودن بدنه، برای Responseهای `204` و `205` و برای Requestهای `HEAD` برابر `undefined` است. Response `304` مانند هر وضعیت غیر 2xx به‌صورت پیش‌فرض خطا پرتاب می‌کند؛ با `throwOnHttpError: false`، مقدار `data` آن `undefined` است. |
| `'json'` | JSON پس از Parse شدن، صرف‌نظر از Content Type. |
| `'text'` | یک رشته. |
| `'arrayBuffer'` | یک `ArrayBuffer`. |
| `'stream'` | یک `Readable` در Node.js. بخش [Responseهای Stream](/application/http-client#responseهای-stream) را ببینید. |
| `'response'` | شیء وب `Response` با بدنهٔ خوانده‌نشده. |

نوع `data` از `responseType` پیروی می‌کند؛ بنابراین `responseType: 'text'` به `HttpResponse<string>` Resolve می‌شود. یک Response موفق که بدنهٔ آن با وجود انتظار، JSON معتبر نباشد، با یک `HttpParseError` Reject می‌شود. شیء Response ساختار زیر را دارد:

```typescript
interface HttpResponse<T> {
  status: number;
  statusText: string;
  ok: boolean;
  headers: Headers; // a web Headers object: headers.get('etag')
  data: T;
  url: string; // the final URL, after redirects
  request: HttpRequest; // the request that was sent, after interceptors ran
}
```

#### Timeoutها و لغو Request

`fetch` به‌جز محدودیت‌های 5 دقیقه‌ای undici (HTTP Client درونی Node.js)، هیچ Timeout اختصاصی ندارد. برای هر Client یک `timeout` بر حسب میلی‌ثانیه یا به‌صورت رشتهٔ مدت‌زمان مانند `'500ms'`، `'5s'` یا `'2m'` تنظیم کنید. مقدار نامعتبر هنگام راه‌اندازی باعث بروز خطایی می‌شود که نام آن گزینه را ذکر می‌کند. مقدار `0` به معنای نبود Timeout است و حالت پیش‌فرض است.

Timeout برای **هر تلاش** اعمال می‌شود، نه برای کل فراخوانی. این زمان شامل Interceptorهای آن تلاش و خواندن بدنهٔ Response نیز می‌شود. برای `responseType: 'stream'` و `'response'`، به‌محض رسیدن Headerها متوقف می‌شود تا یک دانلود طولانی قطع نشود. با پایان یافتن این زمان، تلاش با یک `HttpTimeoutError` ناموفق می‌شود و Request مانند هر [خطای موقت](/application/http-client#retries) دیگری دوباره ارسال می‌شود.

برای لغو یک Request، یک `AbortSignal` به‌عنوان گزینهٔ `signal` ارسال کنید. این سیگنال با Timeout ترکیب می‌شود. یک Request لغوشده، همانند `fetch` با `reason` مربوط به سیگنال Reject می‌شود و هرگز دوباره ارسال نمی‌شود، حتی در حین انتظار میان دو تلاش.

به دلیل تلاش‌های مجدد، یک فراخوانی می‌تواند تا `attempts × timeout` به‌علاوهٔ زمان‌های انتظار میان تلاش‌ها طول بکشد. برای تعیین محدودیت روی کل فراخوانی، یک Deadline به‌عنوان سیگنال ارسال کنید:

```typescript
const { data } = await this.github.get<Repo>('/repos/:owner/:repo', {
  params: { owner, repo },
  signal: AbortSignal.timeout(10_000),
});
```

این Deadline با یک `DOMException` به نام `TimeoutError` Reject می‌شود که `toHttpException()` آن را مانند `HttpTimeoutError` به `504 Gateway Timeout` نگاشت می‌کند. برای ترکیب آن با یک سیگنال دیگر، از `AbortSignal.any([signal, AbortSignal.timeout(10_000)])` استفاده کنید.

#### تلاش‌های مجدد

تلاش‌های مجدد **به‌صورت پیش‌فرض فعال هستند**. بدون هیچ پیکربندی، یک Client تا 3 تلاش برای `GET`، `HEAD`، `OPTIONS`، `PUT` و `DELETE` انجام می‌دهد؛ یعنی Methodهایی که HTTP آن‌ها را Idempotent تعریف کرده است. تلاش مجدد در موارد زیر انجام می‌شود:

- خطاهای اتصال، مانند رد شدن یا ریست شدن اتصال (از جمله ریست شدن حین خواندن بدنه)،
- Timeoutهای مربوط به هر تلاش،
- Responseهای `408`، `429`، `500`، `502`، `503` و `504`.

میان تلاش‌ها، Client با Exponential Backoff و Full Jitter صبر می‌کند: یک تأخیر تصادفی تا 200 ms پس از اولین تلاش، تا 400 ms پس از دومین تلاش و به همین ترتیب، با سقف 30 ثانیه. مقدار Header `Retry-After` در Response، بر حسب ثانیه یا به‌صورت تاریخ HTTP، جایگزین Backoff می‌شود. اگر زمان انتظار تعیین‌شده در این Header از سقف مجاز بیشتر باشد، Client اصلاً صبر نمی‌کند و Response `429` یا `503` را بلافاصله برمی‌گرداند (یا خطا پرتاب می‌کند). اگر بدنهٔ Request یک Stream باشد، Client هرگز آن Request را دوباره ارسال نمی‌کند، زیرا Stream در اولین تلاش مصرف شده است.

گزینهٔ `retry` یک عدد برای تعداد تلاش‌ها، `false` برای تنها یک تلاش یا یک شیء می‌پذیرد:

```typescript
HttpClientModule.register({
  name: 'github',
  baseUrl: 'https://api.github.com',
  retry: {
    attempts: 4, // in total, including the first request
    backoff: { delay: '500ms', factor: 2, maxDelay: '5s', jitter: 'full' },
    retryIf: (error, attempt) => !(error instanceof HttpNetworkError),
    methods: ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'],
    statusCodes: [408, 429, 500, 502, 503, 504],
  },
}),
```

هر فیلدی که حذف کنید مقدار پیش‌فرض خود را حفظ می‌کند. `backoff` همچنین می‌تواند تابعی باشد که شمارهٔ تلاش ناموفق و خطای آن را دریافت کرده و یک مدت‌زمان برمی‌گرداند. `jitter` می‌تواند `'full'`، `'equal'` (دست‌کم نیمی از تأخیر محاسبه‌شده) یا `'none'` باشد. `retryIf` فقط برای خطاهایی فراخوانی می‌شود که Client در هر صورت دوباره تلاش می‌کرد؛ بنابراین می‌تواند پیش‌فرض‌ها را محدودتر کند اما نه گسترده‌تر؛ برای گسترده‌تر کردن از `methods` و `statusCodes` استفاده کنید. این تابع خطای `HttpResponseError` (به‌همراه `body` آن)، `HttpTimeoutError` یا `HttpNetworkError` مربوط به تلاش ناموفق را دریافت می‌کند.

تنظیمات Retry لایه‌ای هستند: ابتدا `forRoot()`، سپس Client و در نهایت Request. هر لایه فقط فیلدهایی را که تنظیم کرده جایگزین می‌کند و یک لایهٔ بعدی می‌تواند پس از یک `false` قبلی، تلاش‌های مجدد را دوباره فعال کند. با این حال، `methods` و `statusCodes` به‌جای افزودن به فهرست‌های پیش‌فرض، آن‌ها را **جایگزین** می‌کنند.

برای `POST` و `PATCH` تلاش مجدد انجام نمی‌شود، زیرا تکرار آن‌ها برای مثال می‌تواند مبلغ را دو بار از حساب مشتری کسر کند. وقتی API بالادستی از کلیدهای Idempotency پشتیبانی می‌کند، یک کلید ارسال کنید و تلاش مجدد را برای آن Request فعال کنید:

```typescript
const { data } = await this.payments.post<Charge>('/charges', {
  json: charge,
  headers: { 'idempotency-key': `charge-${order.id}` },
  retry: { methods: ['POST'] },
});
```

این کلید عملیات را شناسایی می‌کند؛ بنابراین هر تلاش همان کلید را ارسال می‌کند و Service بالادستی به‌جای ایجاد تراکنش دوم، نتیجهٔ اصلی را برمی‌گرداند. تنظیم `methods: ['POST']` روی خود Client باعث توقف تلاش‌های مجدد `GET` نیز می‌شود، زیرا این فهرست جایگزین فهرست پیش‌فرض می‌شود.

> warning **هشدار** تلاش‌های مجدد در طول زنجیره‌ای از Serviceها در هم ضرب می‌شوند. اگر Service A، Service B را فراخوانی کند و B، Service C را، و هر گام 3 تلاش انجام دهد، یک Request ناموفق به C به 9 فراخوانی به C تبدیل می‌شود که دقیقاً زمانی می‌رسند که C از پیش تحت فشار است. تلاش مجدد را فقط در یک لایه انجام دهید، معمولاً همان Service که وابستگی خارجی را فراخوانی می‌کند، و روی Clientهایی که Serviceهای خودتان را صدا می‌زنند `retry: false` بگذارید.

#### مدیریت خطاها

یک Request با یکی از خطاهای زیر Reject می‌شود که همگی از کلاس `HttpClientError` ارث می‌برند:

| خطا | زمان رخداد | فیلدها |
| --- | --- | --- |
| `HttpResponseError` | Service بالادستی با وضعیت غیر 2xx پاسخ داد. | `status`، `statusText`، `headers`، `body` (JSON پس از Parse شدن، در غیر این صورت متن)، `method`، `url` |
| `HttpTimeoutError` | زمان `timeout` در آخرین تلاش به پایان رسید. | `timeoutMs`، `method`، `url` |
| `HttpNetworkError` | اتصال ناموفق بود: DNS، اتصال ردشده یا ریست‌شده، TLS، یا یک Redirect که Client آن را رد کرد (به Origin دیگر، یا با `redirect: 'error'`). | `cause` (برای مثال با `cause.code` برابر `ECONNREFUSED`)، `method`، `url` |
| `HttpParseError` | یک Response موفق با وجود انتظار، JSON معتبر نیست. | `status`، `statusText`، `headers`، `body` (متن خام)، `method`، `url` |

یک Request لغوشده با دلیل سیگنال Reject می‌شود و خطاهای پرتاب‌شده توسط Interceptorها بدون تغییر منتقل می‌شوند. اگر Client از ارسال Request خودداری کند، مثلاً به دلیل مقدار نامعتبر `params`، Promise با `TypeError` Reject می‌شود. برای دریافت Responseهای غیر 2xx به‌عنوان مقدار به‌جای خطا، `throwOnHttpError: false` را روی Client یا روی یک Request تنظیم کنید و خودتان `ok` یا `status` را بررسی کنید.

اگر یکی از این خطاها از یک Route Handler خارج شود، Nest Response `500 Internal Server Error` برمی‌گرداند. اما از دید فراخوانندگان API شما، خطای Service بالادستی معمولاً معادل `502 Bad Gateway` و پاسخ ندادن آن در مهلت مقرر معادل `504 Gateway Timeout` است. تابع `toHttpException()` خطاها را به همین شکل نگاشت می‌کند:

| خطا | تبدیل می‌شود به |
| --- | --- |
| `HttpResponseError` | `502 Bad Gateway`، یا وضعیت و بدنهٔ Response دریافتی از Service بالادستی هنگامی که وضعیت در `forward` فهرست شده باشد |
| `HttpTimeoutError`، یا `TimeoutError` ناشی از Deadline مربوط به `AbortSignal.timeout()` | `504 Gateway Timeout` |
| `HttpNetworkError`، `HttpParseError` | `502 Bad Gateway` |
| هر مورد دیگر، از جمله یک `HttpException` | بدون تغییر برگردانده می‌شود تا Nest طبق معمول آن را مدیریت کند |

```typescript
@@filename(repos.service)
async findOne(owner: string, repo: string): Promise<Repo> {
  try {
    const { data } = await this.github.get<Repo>('/repos/:owner/:repo', {
      params: { owner, repo },
    });
    return data;
  } catch (error) {
    if (error instanceof HttpResponseError && error.status === 404) {
      throw new NotFoundException(`Repository ${owner}/${repo} not found`);
    }
    throw toHttpException(error);
  }
}
```

به‌صورت پیش‌فرض، بدنهٔ Response دریافتی از Service بالادستی به فراخوانی‌کننده منتقل نمی‌شود، زیرا ممکن است جزئیات داخلی آن Service را افشا کند. برای عبور دادن وضعیت‌های منتخب به‌همراه بدنهٔ آن‌ها، مانند `422` که بدنهٔ آن به فراخوانی‌کننده می‌گوید چه چیزی را اصلاح کند، از `toHttpException(error, options)` با `forward` برابر `[422]` یا برای تمام وضعیت‌ها برابر `true` استفاده کنید. خطای اصلی به‌عنوان `cause` در Exception نگهداری می‌شود.

Exception Filter داخلی Nest یک `HttpException` را [Log نمی‌کند](/exception-filters#exceptions-logging)؛ بنابراین یک `502` یا `504` هیچ اثری بر جای نمی‌گذاشت. به همین دلیل `toHttpException()` هر خطایی را که به `5xx` تبدیل می‌کند، با Context `HttpClient` Log می‌کند:

```text
ERROR [HttpClient] GET https://api.github.com/repos/nestjs/nest failed with 503 Service Unavailable; answering 502 Bad Gateway
```

وقتی بخش دیگری، مانند Exception Filter خودتان، از پیش خطاهای Service بالادستی را Log می‌کند، گزینهٔ `log` را روی `false` تنظیم کنید.

به‌جای نگاشت خطاها در هر Service، می‌توانید اجازه دهید بدون تغییر از Handler خارج شوند و آن‌ها را در یک [Exception Filter](/exception-filters#binding-filters) نگاشت کنید. با این روش در محل فراخوانی به `try`/`catch` نیازی ندارید و Interceptorهای بیرونی‌تر همچنان خطای اصلی را می‌بینند:

```typescript
@@filename(http-client-error.filter)
import { ArgumentsHost, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { HttpClientError, toHttpException } from '@nestjs/http-client';

@Catch(HttpClientError)
export class HttpClientErrorFilter extends BaseExceptionFilter {
  catch(error: HttpClientError, host: ArgumentsHost) {
    super.catch(toHttpException(error), host);
  }
}
```

Deadline مربوط به `AbortSignal.timeout()` یک `HttpClientError` نیست؛ بنابراین اگر از Deadline استفاده می‌کنید، `DOMException` را به `@Catch()` اضافه کنید. `toHttpException()` یک `HttpException` برمی‌گرداند؛ بنابراین در یک Handler مربوط به Microservice یا WebSocket، خطاها را خودتان به `RpcException` یا `WsException` تبدیل کنید.

> info **نکته** پیام‌ها و اشیای خطا در Logها ثبت می‌شوند؛ بنابراین Client اطلاعات محرمانه را از آن‌ها دور نگه می‌دارد. پیام خطا هرگز بدنهٔ Response را شامل نمی‌شود و مقادیر Query در URL موجود در آن پوشانده می‌شوند، مانند `GET https://api.example.com/users?email=***`. فیلدهای `url`، `headers` و `body` از نوع non-enumerable هستند: کد شما می‌تواند آن‌ها را بخواند، اما Loggerها و `JSON.stringify()` از آن‌ها صرف‌نظر می‌کنند.

#### Interceptorها

یک Interceptor هر Request را که Client ارسال می‌کند در بر می‌گیرد. این Interceptor Request و یک تابع `next` را که آن را ارسال می‌کند دریافت می‌کند و شیء وب `Response` حاصل را برمی‌گرداند. ساده‌ترین شکل آن یک تابع است:

```typescript
@@filename(api-key.interceptor)
import type { HttpClientInterceptorFn } from '@nestjs/http-client';

export function apiKeyInterceptor(apiKey: string): HttpClientInterceptorFn {
  return (request, next) => {
    request.headers.set('x-api-key', apiKey);
    return next(request);
  };
}
```

شیء `HttpRequest` شامل `method`، `url` (نمونهٔ `URL`)، `headers` (نمونهٔ `Headers`)، `body`، `signal`، شمارهٔ `attempt` و `context` Request است. می‌توانید آن را درجا تغییر دهید یا یک کپی تغییریافته را به `next()` ارسال کنید. Interceptorها Response را **پیش از** بررسی وضعیت می‌بینند؛ بنابراین Responseهای `4xx` یا `5xx` نیز به آن‌ها می‌رسند. هر Interceptor باید یا نتیجهٔ Resolve شدن `next()` را برگرداند یا یک `Response` را که خودش ساخته است.

وقتی یک Interceptor به Providerهای دیگری نیاز دارد، آن را در قالب یک کلاس بنویسید که Interface `HttpClientInterceptor` را پیاده‌سازی می‌کند:

```typescript
@@filename(github-auth.interceptor)
import { Injectable } from '@nestjs/common';
import type { HttpClientInterceptor, HttpHandler, HttpRequest } from '@nestjs/http-client';
import { GithubTokenService } from './github-token.service.js';

@Injectable()
export class GithubAuthInterceptor implements HttpClientInterceptor {
  constructor(private readonly tokens: GithubTokenService) {}

  async intercept(request: HttpRequest, next: HttpHandler): Promise<Response> {
    request.headers.set('authorization', `Bearer ${await this.tokens.getToken()}`);
    return next(request);
  }
}
```

Interceptorها را در آرایهٔ `interceptors` مربوط به `register()` یا `forRoot()`، یا کنار `useFactory` در نسخه‌های ناهمگام ارسال کنید:

```typescript
@@filename(repos.module)
@Module({
  imports: [
    HttpClientModule.register({
      name: 'github',
      baseUrl: 'https://api.github.com',
      interceptors: [GithubAuthInterceptor],
    }),
  ],
  providers: [GithubTokenService, GithubAuthInterceptor, ReposService],
})
export class ReposModule {}
```

Nest کلاس‌های Interceptor را هنگام مقداردهی اولیهٔ برنامه Resolve می‌کند؛ بنابراین یک Interceptor حتی می‌تواند به یک Service وابسته باشد که همان Client را تزریق می‌کند. اگر کلاس در هر جایی از برنامه به‌عنوان Provider ثبت شده باشد (مانند `GithubAuthInterceptor` در بالا)، از همان نمونه استفاده می‌شود. در غیر این صورت، Nest آن را درون Module خود Client می‌سازد که به Providerهای سراسری و Moduleهایی که در گزینهٔ `imports` مربوط به `register()` ارسال می‌کنید دسترسی دارد. یک Factory ناهمگام نیز می‌تواند Interceptorها را در گزینه‌های خود برگرداند، اما فقط توابع و نمونه‌ها را، مانند `apiKeyInterceptor(config.getOrThrow('API_KEY'))`.

Interceptorها به ترتیبی که فهرست شده‌اند اجرا می‌شوند، به‌طوری که اولین مورد بیرونی‌ترین است و Interceptorهای `forRoot()` پیش از Interceptorهای خود Client اجرا می‌شوند. آن‌ها **یک بار به‌ازای هر تلاش** اجرا می‌شوند؛ بنابراین هر تلاش مجدد یک Token تازه می‌گیرد و `request.attempt` به آن‌ها می‌گوید این کدام تلاش است. وقتی یک تلاش ناموفق شود، `next()` با یک `HttpNetworkError` یا `HttpTimeoutError` یا با دلیل لغو Reject می‌شود. این ویژگی Interceptor را به جای مناسبی برای ثبت Log ترافیک بالادستی تبدیل می‌کند:

```typescript
@@filename(http-logging.interceptor)
import { Injectable, Logger } from '@nestjs/common';
import type { HttpClientInterceptor, HttpHandler, HttpRequest } from '@nestjs/http-client';

@Injectable()
export class HttpLoggingInterceptor implements HttpClientInterceptor {
  private readonly logger = new Logger('HttpClient');

  async intercept(request: HttpRequest, next: HttpHandler): Promise<Response> {
    const target = `${request.method} ${request.url.origin}${request.url.pathname}`;
    const start = performance.now();
    try {
      const response = await next(request);
      const ms = Math.round(performance.now() - start);
      this.logger.log(`${target} ${response.status} ${ms}ms (attempt ${request.attempt})`);
      return response;
    } catch (error) {
      this.logger.warn(`${target} failed: ${(error as Error).name} (attempt ${request.attempt})`);
      throw error;
    }
  }
}
```

با ثبت آن در `HttpClientModule.forRoot()` و `interceptors: [HttpLoggingInterceptor]`، Requestهای تمام Clientها Log می‌شوند. این کد مسیر را بدون Query String ثبت می‌کند، زیرا Query String اغلب حاوی داده‌های شخصی یا کلیدهاست.

> info **نکته** برای Tracing نیازی به Interceptor ندارید. [NestJS Observe](/observability/distributed-tracing#http-to-http) هر فراخوانی خروجی `fetch` را به‌عنوان یک Span ثبت می‌کند و Trace ID را به سایر Serviceهای Nest منتقل می‌کند.

#### Responseهای Stream

برای عبور دادن یک Response حجیم بدون Buffer کردن آن در حافظه، `responseType: 'stream'` را تنظیم کنید. مقدار `data` یک `Readable` در Node.js است که می‌توانید آن را از یک Route Handler درون یک [`StreamableFile`](/http/file-upload#streaming-files) برگردانید:

```typescript
@@filename(invoices.controller)
@Get(':id/pdf')
async download(@Param('id') id: string): Promise<StreamableFile> {
  const { data, headers } = await this.billing.get('/invoices/:id/pdf', {
    params: { id },
    responseType: 'stream',
  });
  return new StreamableFile(data, {
    type: headers.get('content-type') ?? 'application/pdf',
  });
}
```

Timeout به‌محض رسیدن Headerها متوقف می‌شود، در حالی که لغو کردن `signal` همچنان دانلود را متوقف می‌کند. یک Response غیر 2xx مانند معمول خوانده شده و به‌صورت `HttpResponseError` پرتاب می‌شود. Header `content-length` مربوط به Service بالادستی را به‌عنوان گزینهٔ `length` ارسال نکنید: `fetch` بدنه‌های gzip و brotli را از حالت فشرده خارج می‌کند؛ بنابراین Stream می‌تواند طولانی‌تر از مقداری باشد که Header اعلام کرده است. برای `ReadableStream` وب، از `responseType: 'response'` استفاده کنید و `data.body` را بخوانید.

#### Proxyها، TLS و Redirectها

`fetch` در Node.js روی undici اجرا می‌شود که Dispatcher پیش‌فرض آن یک Pool از اتصالات Keep-alive نگه می‌دارد؛ بنابراین حالت رایج به هیچ پیکربندی‌ای نیاز ندارد. برای تغییر اندازهٔ Pool، مسیریابی از طریق یک Proxy یا استفاده از تنظیمات سفارشی TLS (یک CA خصوصی یا گواهی‌های Client)، یک Dispatcher از undici را به‌عنوان گزینهٔ `dispatcher` ارسال کنید:

```typescript
@@filename(partner.module)
import { readFileSync } from 'node:fs';
import { Agent } from 'undici';

@Module({
  imports: [
    HttpClientModule.register({
      name: 'partner',
      baseUrl: 'https://partner.example.com',
      dispatcher: new Agent({
        connections: 20,
        connect: {
          ca: readFileSync('certs/partner-ca.pem'),
          cert: readFileSync('certs/client.pem'),
          key: readFileSync('certs/client-key.pem'),
        },
      }),
    }),
  ],
})
export class PartnerModule {}
```

برای یک Proxy، `new ProxyAgent('http://proxy.internal:3128')` را ارسال کنید. Node.js این کلاس‌ها را از یک Module داخلی ارائه نمی‌دهد؛ بنابراین خودتان پکیج `undici` را نصب کنید (`@nestjs/http-client` به آن وابسته نیست)، ترجیحاً با همان نسخهٔ اصلی که نسخهٔ Node.js شما همراه خود دارد. یک `http.Agent` در Node.js که Axios آن را به‌عنوان `httpsAgent` می‌پذیرد، با `fetch` کار نمی‌کند و Compile نمی‌شود. برای مسیریابی تمام Clientها از طریق Proxy تعریف‌شده در متغیرهای محیطی `HTTP_PROXY`، `HTTPS_PROXY` و `NO_PROXY`، Node.js را روی نسخه‌ای که از آن پشتیبانی می‌کند با `--use-env-proxy` اجرا کنید (یا `NODE_USE_ENV_PROXY=1` را تنظیم کنید).

گزینهٔ `redirect` نحوهٔ مدیریت Responseهای `3xx` را کنترل می‌کند. یک Client دارای `baseUrl` تنها Redirectهای روی Origin خود را دنبال می‌کند و Redirect به یک Host دیگر را با `HttpNetworkError` متوقف می‌کند، زیرا Headerهای آن حاوی Credentials همان Service بالادستی هستند (بخش [امنیت](/application/http-client#امنیت) را ببینید). یک Client بدون `baseUrl` به `fetch` اجازه می‌دهد Redirectها را به هر جایی دنبال کند و هنگام تغییر Origin، Headerهای `authorization` و `cookie` را حذف می‌کند، اما نه سایر Headerها را.

برای یک API که به‌عمد به Host دیگری Redirect می‌کند، `redirect` را روی `'follow'` بگذارید تا با `baseUrl` نیز Redirectها را به هر جایی دنبال کند؛ برای بروز خطا در هر Redirect آن را روی `'error'` بگذارید؛ یا برای دریافت Responseهای `3xx` به همان شکل، روی `'manual'` تنظیم کنید. یک Response `3xx` موفقیت محسوب نمی‌شود؛ بنابراین برای خواندن Header `location` آن، `'manual'` را با `throwOnHttpError: false` ترکیب کنید.

#### امنیت

این Client در برابر چند اشتباه رایج محافظت می‌کند:

- **یک Client دارای `baseUrl` فقط به Origin خود Request ارسال می‌کند.** یک URL مطلق روی همان Origin، مانند لینک صفحه‌بندی، کار می‌کند، اما URL روی Host دیگر پیش از ارسال هر چیزی خطا پرتاب می‌کند. یک Redirect به Host دیگر نیز پیش از تکرار Request در آنجا ناموفق می‌شود. Headerها و Interceptorهای Client، Credentials آن Service بالادستی را حمل می‌کنند و یک URL گرفته‌شده از ورودی کاربر یا از Response بالادستی نباید آن‌ها را دریافت کند. برای فراخوانی Hostهای دلخواه از یک Client بدون `baseUrl` استفاده کنید، یا برای یک API که عمداً به Host دیگر Redirect می‌کند، `redirect: 'follow'` را تنظیم کنید.
- **پارامترهای مسیر Encode می‌شوند.** مقادیر Request را به‌جای ساخت مسیر با String Interpolation، در `params` و `query` قرار دهید. آن‌ها URI-encoded می‌شوند و یک مقدار `params` مانند `..` به‌جای هدایت Request به Endpoint دیگر خطا پرتاب می‌کند.
- **Credentials در URLها رد می‌شوند.** یک `baseUrl` یا URL Request مانند `https://user:pass@example.com` خطا پرتاب می‌کند. به‌جای آن، Credentials را در Header `authorization` ارسال کنید. مقدار Header دارای Line Break، بدون درج مقدار آن در پیام، خطا پرتاب می‌کند.
- **خطاها برای ثبت Log امن هستند**، همان‌طور که در [مدیریت خطاها](/application/http-client#مدیریت-خطاها) توضیح داده شده است.

#### تست‌نویسی

یک `fetch` از نوع Stub ساده‌ترین راه برای تست کدی است که یک API خارجی را فراخوانی می‌کند. آن را به `HttpClientModule.forRoot()` ارسال کنید تا تمام Clientها ضمن حفظ Base URL، Headerها، سیاست Retry و Interceptorهای خود از آن استفاده کنند. این Stub تنها کافی است یک `Response` استاندارد برگرداند:

```typescript
@@filename(repos.service.spec)
import { Test } from '@nestjs/testing';
import { HttpClientModule } from '@nestjs/http-client';
import { vi } from 'vitest';
import { ReposModule } from './repos.module.js';
import { ReposService } from './repos.service.js';

describe('ReposService', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  let repos: ReposService;

  beforeEach(async () => {
    fetch.mockReset();
    const moduleRef = await Test.createTestingModule({
      imports: [HttpClientModule.forRoot({ fetch }), ReposModule],
    }).compile();
    await moduleRef.init();
    repos = moduleRef.get(ReposService);
  });

  it('lists the public repositories of an organization', async () => {
    fetch.mockResolvedValueOnce(Response.json([{ name: 'nest' }]));

    await expect(repos.findAll('nestjs')).resolves.toEqual([{ name: 'nest' }]);
    const [url] = fetch.mock.calls[0];
    expect(String(url)).toBe(
      'https://api.github.com/orgs/nestjs/repos?type=public&sort=updated&topic=nest&topic=typescript',
    );
  });

  it('retries a 503', async () => {
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json([]));

    await expect(repos.findAll('nestjs')).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
```

به هر فراخوانی `Response` اختصاصی خودش را بدهید، همان‌طور که `mockResolvedValueOnce()` در بالا انجام می‌دهد: بدنهٔ یک Response تنها یک بار قابل‌خواندن است؛ بنابراین `mockResolvedValue()` یک Response از پیش خوانده‌شده را به تلاش مجدد تحویل می‌داد. هر Client که گزینهٔ `fetch` اختصاصی خود را تنظیم کند آن را حفظ می‌کند، زیرا تنظیمات Client بر پیش‌فرض‌های `forRoot()` اولویت دارد. Client بدون آن در هر Request `globalThis.fetch` را فراخوانی می‌کند؛ بنابراین `vi.stubGlobal('fetch', stub)` نیز کار می‌کند.

برای یک تست End-to-End از برنامه‌ای که از پیش `forRoot()` را فراخوانی می‌کند، به‌جای آن گزینه‌هایش را جایگزین کنید. این کار تمام گزینه‌های `forRoot()` را جایگزین می‌کند، به‌جز Interceptorهایی که مستقیماً به `forRoot()` یا کنار `useFactory` ارسال شده‌اند که همچنان اجرا می‌شوند:

```typescript
const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(HTTP_CLIENT_MODULE_OPTIONS)
  .useValue({ fetch })
  .compile();
```

برای اینکه HTTP را به‌طور کامل از یک تست حذف کنید، خود Client را با `overrideProvider(getHttpClientToken('github'))` جایگزین کنید. بیرون از Nest، برای مثال در یک اسکریپت، یک Client را با `new HttpClient(options)` بسازید.

#### کار با RxJS

برای ترکیب یک Request با عملگرهای RxJS، آن را درون یک Observable قرار دهید. `defer()` Request را هنگام اشتراک در Observable آغاز می‌کند، در حالی که `from()` آن را بلافاصله آغاز می‌کند:

```typescript
import { defer } from 'rxjs';

const cats$ = defer(() => this.http.get<Cat[]>('/cats'));
```

هیچ‌یک از این دو هنگام لغو اشتراک، Request را لغو نمی‌کند. وقتی به این رفتار نیاز دارید، برای مثال با `switchMap()`، لغو اشتراک را به یک `AbortController` متصل کنید:

```typescript
import { Observable } from 'rxjs';

function fromRequest<T>(send: (signal: AbortSignal) => Promise<T>): Observable<T> {
  return new Observable<T>((subscriber) => {
    const controller = new AbortController();
    send(controller.signal).then(
      (value) => {
        subscriber.next(value);
        subscriber.complete();
      },
      (error) => subscriber.error(error),
    );
    return () => controller.abort();
  });
}

const cats$ = fromRequest((signal) => this.http.get<Cat[]>('/cats', { signal }));
```

#### مهاجرت از `@nestjs/axios`

پکیج `@nestjs/axios` همچنان در دسترس است و هر دو پکیج می‌توانند در طول مهاجرت کنار هم نصب باشند. جدول زیر قابلیت‌های آن را به `@nestjs/http-client` نگاشت می‌کند:

| `@nestjs/axios` | `@nestjs/http-client` |
| --- | --- |
| `HttpModule.register()` با `baseURL` | `HttpClientModule.register()` با `baseUrl` |
| `HttpModule.registerAsync()` | `HttpClientModule.registerAsync()` که `name` نیز می‌پذیرد |
| `HttpModuleOptionsFactory` با `createHttpOptions()` | `HttpClientOptionsFactory` با `createHttpClientOptions()` |
| `extraProviders` در `registerAsync()` | یک Module که Providerها را Export می‌کند و در `imports` ارسال می‌شود |
| یک `HttpService` به‌ازای هر Module که آن را Import می‌کند | Clientهای نام‌گذاری‌شده که با `@InjectHttpClient(name)` تزریق می‌شوند |
| متد‌های `HttpService` که Observable برمی‌گردانند | متد‌های `HttpClient` که Promise برمی‌گردانند |
| `firstValueFrom(this.httpService.get(url))` | `await this.http.get(url)` |
| `post(url, data)` | `post(url, options)` با داده درون `json` (یا `body`) |
| `params` در پیکربندی Request | `query`. آرایه‌ها کلید را تکرار می‌کنند، در حالی که Axios `key[]=` می‌نویسد. در `@nestjs/http-client`، `params` بخش‌های `:name` مسیر را پر می‌کند و برای کلیدی که با هیچ بخشی مطابقت نداشته باشد خطا پرتاب می‌کند. |
| `response.headers['etag']` | `response.headers.get('etag')` |
| `AxiosError` با `error.response?.status` | `HttpResponseError` با `error.status` و `error.body` |
| `error.code === 'ECONNABORTED'` | `HttpTimeoutError` |
| `validateStatus: () => true` | `throwOnHttpError: false` |
| `axiosRef` (نمونهٔ Axios) | هیچ نمونهٔ زیربنایی وجود ندارد. از گزینه‌های Client استفاده کنید یا یک تابع سفارشی به‌عنوان `fetch` ارسال کنید. |
| `axiosRef.interceptors.request.use()` و `response.use()` | `interceptors` با یک تابع واحد برای هر دو Request و Response |
| `httpsAgent` یا `proxy` | `dispatcher`، یک `Agent` یا `ProxyAgent` از undici |
| `maxRedirects: 0` | `redirect: 'manual'` |
| بدون تلاش مجدد، مگر اینکه `axios-retry` اضافه کنید | تلاش مجدد به‌صورت پیش‌فرض برای متد‌های Idempotent فعال است. `retry: false` رفتار Axios را بازمی‌گرداند. |
| `timeout` برای کل Request | `timeout` به‌ازای هر تلاش، همچنین به‌صورت رشته مانند `'5s'` |
| `onUploadProgress`، `onDownloadProgress` | معادلی ندارد. به‌جای آن بایت‌های یک Stream را بشمارید. |
