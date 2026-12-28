### محافظت در برابر CSRF

جعل درخواست میان‌سایتی (CSRF یا XSRF) حمله‌ای است که در آن یک سایت مخرب، مرورگر کاربر را وادار به ارسال Requestهای ناخواسته و تغییردهندهٔ وضعیت به برنامهٔ شما می‌کند. از آنجا که مرورگر Cookieهای کاربر را به آن Requestها پیوست می‌کند، برنامه با آن‌ها طوری برخورد می‌کند که گویی خود کاربر عمداً آن‌ها را ارسال کرده است.

از نسخهٔ 12.1 به بعد، NestJS به‌صورت داخلی از برنامه در برابر CSRF محافظت می‌کند. این قابلیت روی Express، Fastify و [Node Adapter](/http/performance#node-adapter) به‌طور یکسان کار می‌کند و به هیچ پکیج اضافی، Cookie، Session یا تغییری در کد Client شما نیاز ندارد.

#### نحوهٔ کارکرد

مرورگرهای مدرن به Server می‌گویند هر Request از کجا آمده است. آن‌ها یک Header [`Sec-Fetch-Site`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Sec-Fetch-Site) (بخشی از Fetch Metadata) ارسال می‌کنند که وقتی یکی از صفحات خودتان Request را ارسال کرده باشد برابر `same-origin` و وقتی سایت دیگری آن را ارسال کرده باشد برابر `same-site` یا `cross-site` است. همچنین در Requestهای Cross-Origin یک Header `Origin` ارسال می‌کنند. محافظت داخلی، Requestهای تغییردهندهٔ وضعیتی را که مرورگر به‌عنوان Cross-Origin گزارش می‌دهد، مطابق الگوریتم [`CrossOriginProtection`](https://pkg.go.dev/net/http#CrossOriginProtection) در Go 1.25 رد می‌کند.

به‌طور دقیق، هر Request به شکل زیر بررسی می‌شود:

1. Requestهای `GET`، `HEAD` و `OPTIONS` همیشه مجاز هستند.
2. اگر Request دارای Header `Sec-Fetch-Site` باشد، مقادیر `same-origin` و `none` (پیمایشی که خود کاربر آغاز کرده است، مانند باز کردن یک نشانک) مجاز هستند. هر مقدار دیگری، از جمله `same-site`، رد می‌شود.
3. اگر Request نه Header `Sec-Fetch-Site` و نه `Origin` داشته باشد، مجاز است، زیرا از یک مرورگر نمی‌آید.
4. در غیر این صورت، Host موجود در Header `Origin` باید با Header `Host` مربوط به Request (یا `:authority` در HTTP/2) مطابقت داشته باشد. مقایسه بدون حساسیت به بزرگی و کوچکی حروف است و Port پیش‌فرض Scheme را نادیده می‌گیرد؛ بنابراین `https://example.com` با `example.com:443` مطابقت دارد. Header `X-Forwarded-Host` نادیده گرفته می‌شود.

Requestهایی که در حالت عادی رد می‌شوند، در صورتی که با یک [Route مستثنا](/security/csrf#excluding-routes) مطابقت داشته باشند یا `Origin` آن‌ها یکی از [Originهای مورد اعتماد](/security/csrf#originهای-مورد-اعتماد) باشد، همچنان مجاز خواهند بود.

#### شروع کار

برای فعال کردن این محافظت، متد `enableCsrfProtection()` را روی شیء برنامهٔ Nest فراخوانی کنید:

```typescript
// main.ts
const app = await NestFactory.create(AppModule);
app.enableCsrfProtection();
await app.listen(process.env.PORT ?? 3000);
```

این بررسی برای تمام Requestها، از جمله Request به Routeهایی که وجود ندارند، پیش از Middlewareهای Nest، تجزیهٔ Body، Guardها، Interceptorها و Route Handlerها اجرا می‌شود. قواعد زیر برقرارند:

- متد `enableCsrfProtection()` را پیش از `app.init()` یا `app.listen()` فراخوانی کنید. فراخوانی آن پس از این متد‌ها یا فراخوانی دوبارهٔ آن، خطا پرتاب می‌کند.
- گزینه‌ها هنگام فراخوانی متد اعتبارسنجی می‌شوند؛ بنابراین اگر پیکربندی نادرست باشد، برنامه هنگام راه‌اندازی با خطا مواجه می‌شود. برای نمونه، یک گزینه با املای نادرست خطای `Invalid CSRF protection options: unknown option "trustedOrigin" (expected "trustedOrigins", "exclude").` پرتاب می‌کند.
- این بررسی به‌عنوان یک Middleware در سطح Framework (در Express و Node Adapter) یا Hook `onRequest` (در Fastify) دقیقاً در نقطهٔ فراخوانی متد ثبت می‌شود. Middlewareهایی که پیش از آن فراخوانی با `app.use()` ثبت شده باشند زودتر اجرا می‌شوند؛ بنابراین `enableCsrfProtection()` را بلافاصله پس از `NestFactory.create()` فراخوانی کنید.
- متد `app.useSecurityHeaders()` (بخش [Headerهای امنیتی](/security/helmet) را ببینید) از همان Request Hook استفاده می‌کند. می‌توانید این دو متد را به هر ترتیبی فراخوانی کنید: Headerها همیشه پیش از اجرای بررسی CSRF نوشته می‌شوند تا Requestهای ردشده نیز آن‌ها را داشته باشند.
- متد‌های `setGlobalPrefix()` و `enableVersioning()` را می‌توان پیش یا پس از `enableCsrfProtection()` فراخوانی کرد، زیرا استثناها هنگام مقداردهی اولیهٔ برنامه Resolve می‌شوند.

#### Requestهای ردشده

یک Request ردشده به یک `ForbiddenException` تبدیل می‌شود که مانند هر Exception دیگری از [Exception Filterهای](/exception-filters) سراسری شما عبور می‌کند. بدون Filter سفارشی، Client پاسخ `403` زیر را دریافت می‌کند:

```json
{
  "message": "Cross-origin request detected from Sec-Fetch-Site header",
  "error": "Forbidden",
  "statusCode": 403
}
```

هنگامی که Request فاقد Header `Sec-Fetch-Site` باشد و `Origin` آن با `Host` مطابقت نداشته باشد، پیام برابر `Cross-origin request detected, and/or browser is out of date: Sec-Fetch-Site is missing, and Origin does not match Host` است.

از آنجا که این بررسی پیش از مسیریابی اجرا می‌شود، Filterها، Guardها و Interceptorهای سطح Controller برای Requestهای ردشده اجرا نمی‌شوند.

#### گزینه‌ها

متد `enableCsrfProtection()` یک شیء اختیاری برای تنظیم گزینه‌ها می‌پذیرد:

```typescript
app.enableCsrfProtection({
  trustedOrigins: ['https://admin.example.com'],
  exclude: [{ path: 'webhooks/stripe', method: RequestMethod.POST }],
});
```

| گزینه | نوع | توضیح |
| ---------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `trustedOrigins` | `string[]` | Originهایی که مجاز به ارسال Requestهای Cross-Origin و تغییردهندهٔ وضعیت هستند. به‌صورت پیش‌فرض خالی است. |
| `exclude` | آرایه‌ای از مسیرها و اشیای `RouteInfo`، یا یک تابع | Requestهایی که از بررسی مستثنا می‌شوند. تنها برای Requestهایی بررسی می‌شود که در غیر این صورت رد می‌شدند. |

هر گزینهٔ دیگری هنگام فراخوانی متد رد می‌شود.

#### Originهای مورد اعتماد

یک Frontend ارائه‌شده از Origin دیگر، مانند پنل مدیریت روی یک زیردامنهٔ هم‌تراز، Requestهای Cross-Origin ارسال می‌کند. مرورگر آن‌ها را به‌عنوان `same-site` یا `cross-site` گزارش می‌دهد؛ بنابراین رد می‌شوند مگر آنکه Origin آن Frontend را در `trustedOrigins` فهرست کنید:

```typescript
app.enableCsrfProtection({
  trustedOrigins: ['https://admin.example.com', 'http://localhost:4200'],
});
```

هر ورودی باید نمایش رشته‌ای یک Origin در قالب `scheme://host[:port]` باشد:

- مسیر (حتی یک `/` پایانی)، Query String، Fragment، Credentials و Wildcardها مجاز نیستند. هر Origin را به‌صورت جداگانه فهرست کنید.
- ورودی‌ها به همان شیوه‌ای نرمال‌سازی می‌شوند که مرورگرها Header `Origin` را به رشته تبدیل می‌کنند: حروف کوچک و بدون Port پیش‌فرض. `https://Example.com:443` به `https://example.com` تبدیل می‌شود.
- یک Request زمانی معاف است که Header `Origin` آن دقیقاً برابر یکی از ورودی‌ها باشد.

یک ورودی نامعتبر هنگام راه‌اندازی خطا پرتاب می‌کند، برای نمونه `Invalid trusted origin "https://example.com/": expected "scheme://host[:port]", without a path, query string or fragment.`

> warning **هشدار** Originهای مجازشده توسط [CORS](/security/cors) به‌صورت خودکار مورد اعتماد نیستند. اگر یک Frontend از Origin دیگر Requestهای تغییردهندهٔ وضعیت همراه با Credentials ارسال می‌کند، Origin آن را در `trustedOrigins` نیز فهرست کنید.

#### مستثنا کردن Routeها

Requestهای Server به Server معمولاً نه `Sec-Fetch-Site` و نه `Origin` دارند؛ بنابراین بدون نیاز به پیکربندی مجاز شناخته می‌شوند. یک Route را زمانی مستثنا کنید که باید Requestهایی با Origin خارجی بپذیرد؛ برای نمونه هنگامی که یک ارسال‌کنندهٔ Webhook، Header `Origin` را تنظیم می‌کند، یا یک Identity Provider کاربر را با یک فرم Cross-Site از نوع `POST` به برنامهٔ شما برمی‌گرداند (SAML یا حالت پاسخ `form_post` در OAuth).

استثناها همانند `MiddlewareConsumer.exclude()` (بخش [Middleware](/middleware) را ببینید) تعریف می‌شوند: به‌صورت مسیری که با تمام متد‌های Request مطابقت دارد، یا به‌صورت یک شیء `RouteInfo` با `path`، `method` و یک `version` اختیاری. مسیرها بدون Global Prefix تعریف می‌شوند:

```typescript
// main.ts
import { RequestMethod } from '@nestjs/common';

app.setGlobalPrefix('api');
app.enableCsrfProtection({
  exclude: [
    // POST /api/webhooks/stripe
    { path: 'webhooks/stripe', method: RequestMethod.POST },
    // POST /api/auth/saml/callback
    { path: 'auth/saml/callback', method: RequestMethod.POST },
  ],
});
```

استثناها هنگام مقداردهی اولیهٔ برنامه Resolve می‌شوند:

- [Global Prefix](/faq/global-prefix) اضافه می‌شود، مگر آنکه Route از آن مستثنا شده باشد. اگر یک استثنا با مسیری مطابقت داشته باشد که از Prefix مستثنا شده و فاقد پارامتر یا Wildcard است، روی آن مسیر نیز که بدون Prefix ارائه می‌شود اعمال می‌شود. این تطبیق همیشه به بزرگی و کوچکی حروف حساس است. برای نمونه، در حالی که `webhooks/stripe` از Prefix مستثنا شده، `webhooks/*path` هر دو مسیر `/api/webhooks/github` و `/webhooks/stripe` را مستثنا می‌کند.
- با [نسخه‌بندی URI](/http/versioning)، بخش نسخه از ویژگی `version` اضافه می‌شود. نسخهٔ پیش‌فرض اعمال نمی‌شود؛ بنابراین روی استثنای یک Route نسخه‌بندی‌شده، `version` را تنظیم کنید.
- پارامترهای Route و Wildcardها مانند مسیرهای Route کار می‌کنند، برای نمونه `webhooks/:provider` یا `webhooks/*path`.

برخلاف `MiddlewareConsumer.exclude()`، تطبیق دقیق است، زیرا در صورت تطبیق سهل‌گیرانه ممکن است Request به یک Route برسد که از بررسی مستثنا نشده است:

- تطبیق به بزرگی و کوچکی حروف حساس است و علامت / پایانی مطابقت نمی‌کند. Query String نادیده گرفته می‌شود.
- مسیرهای غیرمتعارف Request هرگز مطابقت نمی‌کنند: مسیرهایی که شامل `//`، بخش‌های `.` یا `..`، `;`، `#`، `\` یا نسخه‌های Percent-Encoded از `.`، `/` یا `\` باشند. این Requestها هم مانند سایر Requestها بررسی می‌شوند. به این ترتیب، سازوکار محافظت به‌صورت Fail Closed عمل می‌کند.
- در Fastify، استثناها همانند `MiddlewareConsumer.exclude()` پیش از اجرای `rewriteUrl` با URL تطبیق داده می‌شوند.

اگر برنامهٔ Fastify شما گزینه‌های Router یعنی `ignoreTrailingSlash` یا `caseSensitive: false` را فعال کرده باشد، گونه‌های مختلف یک مسیر مستثنا همچنان به Route می‌رسند اما مستثنا نمی‌شوند و بنابراین رد می‌شوند. اگر Clientها به چنین گونه‌هایی نیاز دارند، آن‌ها را به‌صراحت فهرست کنید. از آنجا که علامت / پایانی از مسیر استثنا حذف می‌شود، برای تطبیق آن از یک گروه اختیاری استفاده کنید:

```typescript
app.enableCsrfProtection({
  exclude: [
    // matches /webhooks/stripe and /webhooks/stripe/
    { path: 'webhooks/stripe{/}', method: RequestMethod.POST },
    // a variant accepted with caseSensitive: false
    { path: 'webhooks/Stripe', method: RequestMethod.POST },
  ],
});
```

به‌جای فهرست، `exclude` یک تابع Predicate نیز می‌پذیرد که شیء Request پلتفرم (یک `Request` در Express، یک `FastifyRequest` یا یک `NodeRequest`) را دریافت می‌کند و برای صرف‌نظر کردن از بررسی `true` برمی‌گرداند. این تابع تنها برای Requestهایی فراخوانی می‌شود که در غیر این صورت رد می‌شدند.

> warning **هشدار** یک تابع Predicate شیء Request خام را دریافت می‌کند؛ بنابراین هیچ‌یک از قواعد تطبیق بالا روی آن اعمال نمی‌شود. برای نمونه، تابعی که بررسی می‌کند آیا `request.url` با `/public/` شروع می‌شود، برای `/public/../account` نیز از بررسی صرف‌نظر می‌کند که یک Router یا Proxy ممکن است آن را به `/account` نگاشت کند. هرجا می‌توانید فهرست Routeها را ترجیح دهید.

#### محدودیت‌ها

- این محافظت یک روش مبتنی بر Token نیست. بلکه به Header `Sec-Fetch-Site` مرورگر (که مرورگرها تنها برای Originهای امن یعنی HTTPS یا `localhost` ارسال می‌کنند) یا به Header `Origin` متکی است.
- Requestهای `GET`، `HEAD` و `OPTIONS` هرگز بررسی نمی‌شوند؛ بنابراین Handlerهای این متد‌ها نباید وضعیت را تغییر دهند.
- روش جایگزین `Origin`/`Host` از Scheme اطلاعی ندارد. برای مرورگرهایی که `Sec-Fetch-Site` ارسال نمی‌کنند، Request از `http://example.com` به `https://example.com` مجاز است (Fail Open)، همانند Go. قابلیت [HSTS](/security/helmet#default-headers) که `app.useSecurityHeaders()` به‌صورت پیش‌فرض ارسال می‌کند، این خطر را کاهش می‌دهد.
- Header `X-Forwarded-Host` نادیده گرفته می‌شود. اگر Proxy شما Header `Host` را بازنویسی می‌کند، مرورگرهایی که `Sec-Fetch-Site` ارسال نمی‌کنند به روش جایگزین می‌رسند و پاسخ `403` دریافت می‌کنند. Proxy را برای حفظ `Host` پیکربندی کنید یا Public Origin خود را به `trustedOrigins` اضافه کنید.
- هنگامی که CORS پس از محافظت ثبت شده باشد (مانند حالت گزینهٔ `cors` در `NestFactory.create()`)، پاسخ `403` شامل Headerهای CORS نیست.
- Middlewareهایی که پیش از `enableCsrfProtection()` با `app.use()` ثبت شده باشند، پیش از بررسی اجرا می‌شوند و Requestهایی که این Middlewareها به آن‌ها پاسخ می‌دهند بررسی نمی‌شوند.
- Requestهای ارتقای WebSocket بررسی نمی‌شوند. اگر [Gatewayهای](/websockets/gateways) شما اتصالات را با Cookie احراز هویت می‌کنند، خودتان Header `Origin` مربوط به Handshake را اعتبارسنجی کنید.

#### چه زمانی به رویکرد مبتنی بر Token نیاز دارید

CSRF از Credentialهایی سوءاستفاده می‌کند که مرورگر به‌صورت خودکار به Requestها پیوست می‌کند؛ بنابراین Clientهای غیرمرورگری مانند برنامه‌های موبایل، ابزارهای CLI و سایر Serverها به محافظت CSRF نیازی ندارند. Requestهای آن‌ها نه `Sec-Fetch-Site` و نه `Origin` دارند و مجاز هستند.

همهٔ مرورگرهایی که به‌صورت خودکار به‌روز می‌شوند از سال 2023 Header `Sec-Fetch-Site` را ارسال می‌کنند. مرورگرهای بسیار قدیمی که هیچ‌یک از این دو Header را نمی‌فرستند شبیه Clientهای غیرمرورگری به نظر می‌رسند و بنابراین Requestهای آن‌ها نیز مجاز است. اگر ملزم به محافظت از کاربران چنین مرورگرهایی هستید، یک روش مبتنی بر Token را مطابق زیر اضافه کنید.

#### محافظت مبتنی بر Token

روش‌های مبتنی بر Token یک Secret را در Cookie یا Session ذخیره می‌کنند و Client را ملزم می‌کنند همراه هر Request تغییردهندهٔ وضعیت یک Token متناظر ارسال کند. این روش‌ها نیازمند تغییر در کد Client شما و یک پکیج وابسته به پلتفرم زیربنایی هستند.

##### Express

پکیج [csrf-csrf](https://github.com/Psifi-Solutions/csrf-csrf) را نصب کنید:

```bash
$ npm i csrf-csrf
```

سپس Middleware آن را به‌صورت سراسری ثبت کنید. تابع `doubleCsrf()` نیازمند گزینه‌های `getSecret` و `getSessionIdentifier` است؛ سایر گزینه‌ها مقدار پیش‌فرض دارند:

```typescript
// main.ts
import { doubleCsrf } from 'csrf-csrf';

const { doubleCsrfProtection } = doubleCsrf(doubleCsrfOptions);
app.use(doubleCsrfProtection);
```

> warning **هشدار** همان‌طور که در [مستندات csrf-csrf](https://github.com/Psifi-Solutions/csrf-csrf?tab=readme-ov-file#getting-started) ذکر شده است، پیش از استفاده از این Middleware باید یک Session Middleware یا `cookie-parser` را مقداردهی اولیه کنید. `doubleCsrf()` همچنین تابعی برمی‌گرداند که Tokenهایی را که Routeهای شما به Clientها می‌دهند تولید می‌کند. برای جزئیات بیشتر به مستندات مراجعه کنید.

##### Fastify

پکیج [@fastify/csrf-protection](https://github.com/fastify/csrf-protection) را نصب کنید:

```bash
$ npm i @fastify/csrf-protection
```

سپس آن را به‌عنوان یک Fastify Plugin ثبت کنید:

```typescript
// main.ts
import fastifyCsrf from '@fastify/csrf-protection';

// after registering a storage plugin
await app.register(fastifyCsrf);
```

> warning **هشدار** همان‌طور که در [مستندات @fastify/csrf-protection](https://github.com/fastify/csrf-protection#usage) توضیح داده شده است، پیش از ثبت این Plugin باید یک Storage Plugin (`@fastify/cookie`، `@fastify/session` یا `@fastify/secure-session`) ثبت کنید.
