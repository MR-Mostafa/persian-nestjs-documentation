### HTTP Adapterها

Nest مستقیماً با یک HTTP Server ارتباط برقرار نمی‌کند؛ بلکه از طریق یک **HTTP Adapter** عمل می‌کند که وظیفهٔ اصلی آن هدایت Middlewareها و Handlerها به پیاده‌سازی‌های اختصاصی کتابخانهٔ زیربنایی است. این طراحی باعث می‌شود Nest مستقل از Framework باشد: Controllerها، Providerها، Guardها، Pipeها و Filterهای شما بدون تغییر روی هر یک از Adapterهای زیر اجرا می‌شوند و می‌توانید از یکی به دیگری مهاجرت کنید.

| Adapter          | پکیج                    | مبتنی بر                                                                |
| ---------------- | -------------------------- | ----------------------------------------------------------------------- |
| `ExpressAdapter` | `@nestjs/platform-express` | [Express](https://expressjs.com/) (پیش‌فرض)                             |
| `FastifyAdapter` | `@nestjs/platform-fastify` | [Fastify](https://fastify.dev/)                                         |
| `NodeAdapter`    | `@nestjs/platform-node`    | Module [`node:http`](https://nodejs.org/api/http.html) در Node.js       |

> info **نکته** پیاده‌سازی Framework Adapter تنها برای کتابخانه‌ای ممکن است که Pipeline پردازش Request و Response مشابهی با Express ارائه دهد.

#### انتخاب Adapter

از NestJS نسخهٔ 12.3 به بعد، `NodeAdapter` را توصیه می‌کنیم. این Adapter سریع‌ترین گزینه در میان هر سه مورد است (بخش [کارایی](/http/performance#کارایی) را ببینید) و اشیای Request و Response آن همراه با Helperهایی به سبک Express عرضه می‌شوند؛ بنابراین بیشتر Express Middlewareها و بیشتر کدهایی که برای Express Adapter نوشته شده‌اند، بدون تغییر با آن کار می‌کنند. در صورت ارسال نکردن Adapter، Nest همچنان از Express استفاده می‌کند؛ بنابراین برای استفاده از Node Adapter باید آن را به‌صراحت انتخاب کنید (مطابق بخش [Node Adapter](/http/performance#node-adapter)). در NestJS نسخهٔ 13، `NodeAdapter` به گزینهٔ پیش‌فرض تبدیل خواهد شد.

اگر می‌خواهید از Pluginها و قابلیت‌های Fastify مانند [Route Constraints](/http/performance#route-constraints) استفاده کنید، `FastifyAdapter` را انتخاب کنید. اگر برنامهٔ شما به APIهای Express وابسته است که Node Adapter آن‌ها را پیاده‌سازی نمی‌کند (بخش [سازگاری با Express](/http/performance#سازگاری-با-express) را ببینید) یا به پکیج‌هایی وابسته است که فقط از Express پشتیبانی می‌کنند، روی `ExpressAdapter` بمانید.

#### کارایی

در Benchmarkهای ما (`wrk` با 100 اتصال روی Node.js 24، روی یک Route سادهٔ `GET`، یک Route `GET` دارای پارامتر و یک Route `POST` با بدنهٔ JSON)، Nest روی `NodeAdapter` در هر ثانیه حدود 50% Request بیشتر نسبت به `ExpressAdapter` و حدود 5% بیشتر نسبت به `FastifyAdapter` پردازش کرد. برای اجرای همین Benchmark روی سیستم خود، مراحل موجود در [nestjs/nest#18063](https://github.com/nestjs/nest/pull/18063#reproducing-the-benchmark) را دنبال کنید.

به خاطر داشته باشید که Adapter تنها بخش کوچکی از هر Request را مدیریت می‌کند. Routeهایی که روی پایگاه‌داده Query اجرا می‌کنند یا Serviceهای دیگر را فراخوانی می‌کنند، بیشتر زمان خود را در انتظار آن‌ها می‌گذرانند؛ بنابراین انتخاب Adapter بیشترین تأثیر را در Routeهای سبک با نرخ Request بالا دارد.

برای اینکه ببینید تغییر Adapter روی برنامهٔ واقعی شما (و نه در یک Benchmark) چه اثری می‌گذارد، این تغییر را در قالب یک Release مجزا و در حالی که [NestJS Observe](https://www.observe.nestjs.com/?ref=docs-http-adapters 'NestJS Observe') نصب است مستقر کنید. Observe، Requestها را روی هر سه Adapter به یک شکل ثبت می‌کند و هر Release یک ارزیابی دریافت می‌کند که Latency و نرخ خطا را به‌ازای هر Route پیش و پس از آن مقایسه می‌کند؛ بنابراین هم Route سبکی که سریع‌تر شده و هم Route سنگینی که تغییری نکرده است، هر دو مشخص می‌شوند (بخش [Releaseها و ارزیابی‌های آن‌ها](/observability/dashboard#releases-and-their-verdicts) را ببینید).

#### Node Adapter

`NodeAdapter`، Nest را مستقیماً روی Module `node:http` و بدون هیچ Framework میانی دیگری اجرا می‌کند. ابتدا پکیج مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/platform-node
```

سپس یک نمونه از `NodeAdapter` را به `NestFactory.create()` ارسال کنید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
  );
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

Type `NestNodeApplication` متد‌های اختصاصی پلتفرم را روی شیء برنامه در اختیار شما قرار می‌دهد: `useBodyParser()`، `useStaticAssets()`، `setViewEngine()`، `setBaseViewsDir()`، `setLocal()` و `inject()`.

در E2E Testهای خود نیز یک نمونه از `NodeAdapter` به `createNestApplication()` ارسال کنید. بدون ارسال آن، Testing Module یک برنامهٔ Express ایجاد می‌کند؛ در نتیجه تست‌ها روی Adapter مورد استفادهٔ برنامه اجرا نمی‌شوند و در صورت نصب نبودن پکیج `@nestjs/platform-express` با خطا مواجه می‌شوند:

```typescript
app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
```

همانند Fastify Adapter، متد `app.inject()` یک Request ساختگی را با استفاده از [light-my-request](https://github.com/fastify/light-my-request) به برنامه ارسال می‌کند؛ بنابراین برای تست لازم نیست Server روی پورتی گوش بدهد و تنها `app.init()` کافی است:

```typescript
const result = await app.inject({ method: 'GET', url: '/cats' });
expect(result.statusCode).toEqual(200);
```

##### سازگاری با Express

اشیای Request و Response نمونه‌هایی از `NodeRequest` و `NodeResponse` (Exportشده از `@nestjs/platform-node`) هستند. این کلاس‌ها `IncomingMessage` و `ServerResponse` در Node را با Propertyها و متدهایی به سبک Express گسترش می‌دهند که Middlewareها، Exception Filterها و Handlerهای `@Res()` معمولاً به آن‌ها متکی هستند؛ مانند `req.get()`، `req.is()`، `req.route`، `req.ip`، `req.ips`، `req.hostname`، `res.status()`، `res.send()`، `res.json()`، `res.set()`، `res.type()`، `res.cookie()`، `res.redirect()`، `res.sendFile()` و `res.locals`. Middleware در یک پشتهٔ مشابه Express اجرا می‌شود و از همان امضای `(req, res, next)` استفاده می‌کند.

پکیج‌های پرکاربرد Middleware در Express مانند `helmet`، `compression`، `cookie-parser`، `express-session`، `express-rate-limit`، `csrf-csrf`، `morgan` و `passport` (به‌همراه Guardهای `@nestjs/passport`) در Node Adapter درست مانند زمانی کار می‌کنند که از Express Adapter استفاده می‌کنید. هرگاه فصلی از این مستندات دستورالعمل‌های جداگانه‌ای برای Express و Fastify ارائه دهد (برای مثال، [Compression](/http/compression) یا [Session](/http/session))، دستورالعمل‌های Express را دنبال کنید.

Node Adapter در چند مورد به‌طور آگاهانه با Express تفاوت دارد:

- تطبیق Routeها، مانند Fastify، بر اساس میزان اختصاصی بودن انجام می‌شود، نه بر اساس ترتیب ثبت آن‌ها.
- تطبیق مسیرها برای Routeها، Middlewareها و `exclude()` به‌شکل یکسان، مانند Fastify، به بزرگی و کوچکی حروف حساس است.
- رشته‌ای که از یک Route Handler بازگردانده می‌شود به‌صورت `text/plain` ارسال می‌شود، نه `text/html`.
- مقدار `req.path` شکل Decodeشدهٔ همان مسیری است که Router با آن تطبیق یافته است؛ بنابراین Middlewareهایی که آن را بررسی می‌کنند همان مسیر Routeها را می‌بینند.
- این Adapter هیچ Header `ETag` اضافه نمی‌کند و یک Request شرطی (`If-None-Match`، `If-Modified-Since`) مانند Fastify پاسخ کامل را دریافت می‌کند، نه `304 Not Modified`، حتی اگر خود Handler مقدار `ETag` یا `Last-Modified` را تنظیم کند. متد‌های `res.sendFile()` و `useStaticAssets()` همچنان `ETag` ارسال می‌کنند و با `304` پاسخ می‌دهند.
- پارامتر Route با طول بیشتر از 100 کاراکتر تطبیق نمی‌یابد (بخش [تنظیمات Node Adapter](/http/performance#تنظیمات-node-adapter) را ببینید).
- بدنهٔ JSON دارای کلیدهای `__proto__` یا `constructor.prototype` رد می‌شود (بخش [Body Parserها](/http/performance#body-parserها) را ببینید).

برخی APIهای Express در دسترس نیستند: `res.render()` (به‌جای آن از Decorator [`@Render()`](/http/mvc) استفاده کنید)، `res.download()`، `res.format()`، `res.attachment()`، `res.contentType()` (به‌جای آن از `res.type()` استفاده کنید)، `res.jsonp()`، `res.links()`، `res.location()` (به‌جای آن از `res.set('Location', url)` استفاده کنید)، `res.vary()`، `req.accepts()` و انواع آن، `req.fresh` و `req.stale`، `req.host`، `req.range()`، `req.subdomains`، `req.xhr`، Mount کردن یک برنامهٔ Express با `app.use()` و تنظیمات Express که Adapter به‌جای آن‌ها [گزینه‌ها](/http/performance#node-adapter-options) را می‌پذیرد (برای مثال، `trustProxy` به‌جای تنظیم `trust proxy`).

##### تنظیمات Node Adapter

همانند Fastify، طول پارامترهای Route حداکثر به 100 کاراکتر محدود است. درخواستی که پارامتر آن طولانی‌تر باشد، در صورت وجود به Route منطبق دیگری (برای مثال، یک Wildcard Route) منتقل می‌شود و در غیر این صورت پاسخ `414 URI Too Long` دریافت می‌کند. برای تغییر این محدودیت، گزینهٔ `maxParamLength` را به سازندهٔ `NodeAdapter` ارسال کنید:

```typescript
new NodeAdapter({ maxParamLength: 500 });
```

در پشت یک Reverse Proxy یا Load Balancer، اتصال‌ها از سمت Proxy می‌آیند؛ بنابراین `req.ip` نشانی Proxy است و هنگامی که Proxy لایهٔ TLS را خاتمه می‌دهد، `req.protocol` برابر با `'http'` است. برای خواندن نشانی، پروتکل و میزبان Client از Headerهای `X-Forwarded-For`، `X-Forwarded-Proto` و `X-Forwarded-Host` که یک Proxy مورد اعتماد تنظیم می‌کند، گزینهٔ `trustProxy` را ارسال کنید. همانند Fastify، این گزینه مقدار `true` برای اعتماد به همهٔ Proxyها، نشانی‌ها یا Subnetهای Proxyهای شما (مانند `'loopback'` یا `'10.0.0.0/8'`، جداشده با کاما یا در یک آرایه) یا تابعی را می‌پذیرد که یک نشانی و تعداد Hop آن را دریافت کرده و مشخص می‌کند آیا باید به آن اعتماد کرد یا نه:

```typescript
new NodeAdapter({ trustProxy: 'loopback' });
```

در این حالت `req.ip`، `req.ips`، `req.protocol`، `req.secure` و `req.hostname` مانند Express کار می‌کنند و [مسیریابی Sub-domain](/controllers#sub-domain-routing) نیز به همین شکل عمل می‌کند. برخلاف تنظیم Express، این گزینه تعداد Hop را نمی‌پذیرد: همانند Fastify، مقدار عددی به هیچ Proxy اعتماد نمی‌کند، زیرا نمی‌تواند یک Proxy را از Clientهایی که خودشان Header `X-Forwarded-For` ارسال کرده‌اند تشخیص دهد.

> warning **هشدار** تنها به Proxyهایی که در جلوی برنامهٔ شما قرار دارند اعتماد کنید. Clientهایی که بتوانند مستقیماً به برنامه دسترسی پیدا کنند، می‌توانند هر Header `X-Forwarded-*` دلخواهی ارسال کنند.

به‌صورت پیش‌فرض، Query Stringها مانند Express و Fastify به کلیدهای مسطح تجزیه می‌شوند: عبارت `?filter[where][name]=John` کلید `filter[where][name]` را تولید می‌کند. برای تجزیهٔ Objectها و آرایه‌های تودرتو، همانند Fastify گزینهٔ `querystringParser` را ارسال کنید. این تابع با Query String بدون علامت `?` ابتدایی (و در صورت نبودن آن در URL، با یک رشتهٔ خالی) فراخوانی می‌شود:

```typescript
import qs from 'qs';

new NodeAdapter({ querystringParser: (str) => qs.parse(str) });
```

##### Body Parserها

Node Adapter همراه با Body Parserهای اختصاصی خود برای `json`، `urlencoded`، `text` و `raw` عرضه می‌شود، بنابراین به پکیج `body-parser` وابسته نیست. این Parserها همان گزینه‌های همتایان خود در `body-parser` مانند `limit`، `inflate`، `strict` و `type` را می‌پذیرند. همانند Express، Nest به‌صورت پیش‌فرض Parserهای `json` و `urlencoded` را ثبت می‌کند و گزینهٔ `rawBody` و متد `useBodyParser()` مطابق توضیح بخش [بدنهٔ خام](/faq/raw-body) عمل می‌کنند.

حداکثر اندازهٔ پیش‌فرض بدنه همانند Express برابر با `100kb` است، در حالی که Fastify Adapter پیش‌فرض 1 MiB در Fastify را به ارث می‌برد. بدنهٔ بزرگ‌تر با پاسخ `413 Payload Too Large` رد می‌شود. برای افزایش این محدودیت، بخش [محدودیت اندازهٔ Body Parser](/faq/raw-body#body-parser-size-limit) را ببینید.

مانند Fastify، Parser `json` هر بدنه‌ای را که برای تزریق Propertyهای Prototype به کار برود رد می‌کند: بدنه‌ای با کلید `__proto__` یا `constructor.prototype` پاسخ `400 Bad Request` دریافت می‌کند. برای تعیین رفتار هر یک از گزینه‌های `onProtoPoisoning` و `onConstructorPoisoning`، مقدار `'remove'` را برای حذف کلید مربوطه به‌جای رد کردن بدنه یا مقدار `'ignore'` را برای حفظ آن (مطابق رفتار `body-parser`) انتخاب کنید. Parser `urlencoded` نیز همین گزینه‌ها را می‌پذیرد.

```typescript
app.useBodyParser('json', { onProtoPoisoning: 'remove' });
```

##### Timeoutهای Server

همانند Express، این Adapter مقادیر پیش‌فرض `http.Server` در Node را حفظ می‌کند: یک اتصال Keep-Alive بی‌کار پس از 5 ثانیه (`keepAliveTimeout`) بسته می‌شود و یک Request باید ظرف 300 ثانیه (`requestTimeout`) به‌طور کامل دریافت شود. Fastify این مقادیر را به‌ترتیب روی 72 ثانیه و بدون محدودیت تنظیم می‌کند. در پشت Load Balancer یا Reverse Proxy، مقدار `keepAliveTimeout` را بیشتر از Timeout بی‌کاری Proxy نگه دارید؛ در غیر این صورت Proxy ممکن است از اتصالی که Server در حال بستن آن است دوباره استفاده کند و پاسخ `502 Bad Gateway` برگرداند. Timeoutها را پیش از فراخوانی `listen()` روی Server تنظیم کنید:

```typescript
const server = app.getHttpServer();
server.keepAliveTimeout = 72_000;
```

##### فایل‌های استاتیک و Viewها

متد `useStaticAssets()` فایل‌های یک پوشه را با استفاده از پکیج [serve-static](https://www.npmjs.com/package/serve-static) ارائه می‌دهد. این متد همانند Express گزینه‌های آن پکیج به‌همراه `prefix` را می‌پذیرد. متد `setViewEngine()` یا نام یک موتور را مانند Express (بخش [Model-View-Controller](/http/mvc) را ببینید) می‌پذیرد، یا شیء تنظیمات `@fastify/view` شامل موتور و پوشهٔ `templates` را دریافت می‌کند.

##### سایر پکیج‌ها

- **آپلود فایل:** `FileInterceptor()`، سایر Interceptorهای آپلود و `MulterModule` را به‌جای `@nestjs/platform-express` از `@nestjs/platform-node` Import کنید. این‌ها همان Interceptorهای مبتنی بر Multer هستند، بنابراین بقیهٔ فصل [آپلود فایل](/http/file-upload) بدون تغییر کاربرد دارد.
- **ارائهٔ برنامهٔ تک‌صفحه‌ای:** پکیج `@nestjs/serve-static` (نسخهٔ 12.1.1 یا بالاتر) فایل‌ها را از طریق Adapter ارائه می‌دهد و بنابراین نیازی به پکیج `express` ندارد. Fallback Route آن برای مسیرهای سمت Client به `@nestjs/platform-node` نسخهٔ 12.3.1 یا بالاتر نیاز دارد.
- **GraphQL:** همانند Express، از Driver `@nestjs/apollo` (نسخهٔ 14.1.1 یا بالاتر) استفاده کنید. Driver `@nestjs/mercurius` به Fastify Adapter نیاز دارد.

#### Fastify Adapter

[Fastify](https://github.com/fastify/fastify) در Nest جایگزین مناسبی برای Express است، زیرا مسائل طراحی را به شیوه‌ای مشابه Express حل می‌کند و اکوسیستم Pluginهای اختصاصی خود را دارد. برای استفاده از Fastify، از `FastifyAdapter` داخلی مطابق نمونهٔ زیر استفاده کنید.

##### نصب

ابتدا پکیج مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/platform-fastify
```

##### Adapter

پس از نصب پلتفرم Fastify، می‌توانید از `FastifyAdapter` استفاده کنید.

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter()
  );
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

به‌صورت پیش‌فرض، Fastify تنها روی واسط `localhost` گوش می‌دهد ([راهنمای شروع سریع Fastify](https://fastify.dev/docs/latest/Guides/Getting-Started/#your-first-server) را ببینید). برای پذیرش اتصال روی سایر میزبان‌ها، مقدار `'0.0.0.0'` را در فراخوانی `listen()` مشخص کنید:

```typescript
async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );
  await app.listen(3000, '0.0.0.0');
}
```

##### پکیج‌های اختصاصی پلتفرم

هنگامی که از `FastifyAdapter` استفاده می‌کنید، Nest از Fastify به‌عنوان **HTTP Provider** استفاده می‌کند. این به آن معناست که راهکارهای مبتنی بر Express ممکن است کار نکنند و باید به‌جای آن‌ها از پکیج‌های معادل Fastify استفاده کنید.

##### پاسخ Redirect

Fastify پاسخ‌های Redirect را کمی متفاوت از Express مدیریت می‌کند. برای Redirect در Fastify، ابتدا Status Code را با `status()` تنظیم کنید و سپس `redirect()` را با URL فراخوانی کنید:

```typescript
@Get()
index(@Res() res) {
  res.status(302).redirect('/login');
}
```

##### تنظیمات Fastify

می‌توانید گزینه‌ها را از طریق سازندهٔ `FastifyAdapter` به نمونهٔ Fastify ارسال کنید. برای مثال:

```typescript
new FastifyAdapter({ logger: true });
```

##### Middleware

توابع Middleware به‌جای Wrapperهای Fastify، اشیای خام `req` و `res` را دریافت می‌کنند. این شیوهٔ عملکرد پکیج `@fastify/middie` است که Nest در پشت صحنه از آن استفاده می‌کند. برای اطلاعات بیشتر، [مستندات Middleware در Fastify](https://fastify.dev/docs/latest/Reference/Middleware/) را ببینید.

```typescript
@@filename(logger.middleware)
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { FastifyRequest, FastifyReply } from 'fastify';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: FastifyRequest['raw'], res: FastifyReply['raw'], next: () => void) {
    console.log('Request...');
    next();
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class LoggerMiddleware {
  use(req, res, next) {
    console.log('Request...');
    next();
  }
}
```

این رفتار در چند مورد با Express تفاوت دارد که هنگام انتقال Middleware اهمیت دارد:

- شیء خام `res` فاقد Helperهای Express مانند `res.status()` یا `res.json()` است؛ بنابراین فراخوانی آن‌ها یک `TypeError` پرتاب می‌کند و Request با پاسخ `500` شکست می‌خورد. برای رد کردن یک Request، یک Exception پرتاب کنید (برای مثال، `throw new UnauthorizedException()`) تا [لایهٔ Exceptionها](/exception-filters) آن را به پاسخ متناظر تبدیل کند.
- Middleware پیش از آنکه Fastify بدنهٔ Request را تجزیه کند، اجرا می‌شود و شیء خام `req` پارامترهای Route را در بر ندارد؛ بنابراین `req.body` و `req.params` در داخل آن `undefined` هستند. بررسی‌هایی که به آن‌ها وابسته‌اند، مانند اعتبارسنجی یک بدنهٔ امضاشده، باید در یک [Guard](/guards) قرار گیرند که پس از در دسترس قرار گرفتن هر دو اجرا می‌شود.

> info **نکته** Guardها، Interceptorها و Exception Filterها از `switchToHttp()` اشیای Wrapper `FastifyRequest` و `FastifyReply` مربوط به Fastify را دریافت می‌کنند، نه اشیای خامی که به Middleware داده می‌شود. در آنجا از `reply.status()` و `reply.send()` یا از `reply.raw` برای دسترسی به Response زیربنایی Node.js استفاده کنید.

##### Route Config

برای اعمال قابلیت [Route Config](https://fastify.dev/docs/latest/Reference/Routes/#config) در Fastify از Decorator `@RouteConfig()` استفاده کنید.

```typescript
@RouteConfig({ output: 'hello world' })
@Get()
index(@Req() req) {
  return req.routeOptions.config.output;
}
```

##### Route Constraints

برای اعمال قابلیت [Route Constraints](https://fastify.dev/docs/latest/Reference/Routes/#constraints) در Fastify از Decorator `@RouteConstraints()` استفاده کنید.

```typescript
@RouteConstraints({ version: '1.2.x' })
newFeature() {
  return 'This works only for version >= 1.2.x';
}
```

> info **نکته** `@RouteConfig()` و `@RouteConstraints()` از `@nestjs/platform-fastify` Import می‌شوند.

##### مثال

یک مثال آماده در [مخزن nestjs/nest](https://github.com/nestjs/nest/tree/master/sample/10-fastify) در دسترس است.

#### Express Adapter

[Express](https://expressjs.com/) بسیار پرکاربرد و شناخته‌شده است و مجموعهٔ گسترده‌ای از Middlewareهای سازگار دارد. در صورت ارسال نکردن Adapter به `NestFactory.create()`، Nest از `ExpressAdapter` موجود در پکیج `@nestjs/platform-express` استفاده می‌کند؛ بنابراین نیازی به تنظیمات اضافه نیست. برای دسترسی به متد‌های اختصاصی Express در شیء برنامه، Type `NestExpressApplication` را ارسال کنید:

```typescript
const app = await NestFactory.create<NestExpressApplication>(AppModule);
```

برای اینکه پس از پیش‌فرض شدن `NodeAdapter` همچنان برنامهٔ خود را روی Express نگه دارید، یک نمونه از `ExpressAdapter` را به‌صورت صریح ارسال کنید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import {
  ExpressAdapter,
  NestExpressApplication,
} from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
  );
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```
