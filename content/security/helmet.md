### Headerهای امنیتی

Headerهای امنیتی، مانند مواردی که [Helmet](https://github.com/helmetjs/helmet) تنظیم می‌کند، به مرورگرها می‌گویند محافظت‌هایی در برابر حملات شناخته‌شدهٔ وب مانند Cross-Site Scripting و Clickjacking فعال کنند. نمونه‌هایی از آن‌ها `Content-Security-Policy`، `Strict-Transport-Security` و `X-Frame-Options` هستند.

از NestJS نسخهٔ 12.1 به بعد، Nest می‌تواند این Headerها را با `app.useSecurityHeaders()` برای شما تنظیم کند. این قابلیت از همان پیش‌فرض‌های Helmet 8 استفاده می‌کند، روی Express، Fastify و [Node Adapter](/http/performance#node-adapter) به‌طور یکسان کار می‌کند و به هیچ پکیج اضافه‌ای نیاز ندارد.

#### شروع کار

برای فعال کردن Headerها، متد `useSecurityHeaders()` را روی شیء برنامهٔ Nest فراخوانی کنید:

```typescript
// main.ts
const app = await NestFactory.create(AppModule);
app.useSecurityHeaders();
await app.listen(process.env.PORT ?? 3000);
```

این Headerها روی تمام Responseها تنظیم می‌شوند: Responseهای Route، Responseهای `404`، Responseهای خطا، Responseهای ردشده توسط [محافظت در برابر CSRF](/security/csrf) و Streamهای Server-Sent Events. Header `X-Powered-By` حذف می‌شود. قواعد زیر برقرارند:

- متد `useSecurityHeaders()` را پیش از `app.init()` یا `app.listen()` فراخوانی کنید. فراخوانی آن پس از این متد‌ها یا فراخوانی دوبارهٔ آن، خطا پرتاب می‌کند.
- گزینه‌ها هنگام فراخوانی متد اعتبارسنجی می‌شوند؛ بنابراین اگر پیکربندی نادرست باشد، برنامه هنگام راه‌اندازی با خطا مواجه می‌شود (بخش [پیکربندی Headerها](/security/helmet#پیکربندی-headerها) را ببینید).
- Headerها توسط یک Middleware در سطح Framework (در Express و Node Adapter) یا Hook `onRequest` (در Fastify) نوشته می‌شوند که دقیقاً در نقطهٔ فراخوانی متد ثبت می‌شود. Middlewareهایی که پیش از آن فراخوانی با `app.use()` ثبت شده باشند زودتر اجرا می‌شوند و Responseهایی که آن Middlewareها خودشان ارسال می‌کنند شامل این Headerها نخواهند بود؛ بنابراین `useSecurityHeaders()` را بلافاصله پس از `NestFactory.create()` فراخوانی کنید.
- متد `app.enableCsrfProtection()` از همان Request Hook استفاده می‌کند. می‌توانید این دو متد را به هر ترتیبی فراخوانی کنید: Headerها همیشه پیش از اجرای بررسی CSRF نوشته می‌شوند.

#### Headerهای پیش‌فرض

بدون گزینه، `useSecurityHeaders()` Headerهای زیر را با همان مقادیر Helmet 8 ارسال می‌کند:

| Header | مقدار پیش‌فرض | گزینه |
| ----------------------------------- | --------------------------------------------------------------- | ------------------------------- |
| `Content-Security-Policy` | بخش [Content Security Policy](/security/helmet#content-security-policy) را ببینید | `contentSecurityPolicy` |
| `Cross-Origin-Embedder-Policy` | ارسال نمی‌شود | `crossOriginEmbedderPolicy` |
| `Cross-Origin-Opener-Policy` | `same-origin` | `crossOriginOpenerPolicy` |
| `Cross-Origin-Resource-Policy` | `same-origin` | `crossOriginResourcePolicy` |
| `Origin-Agent-Cluster` | `?1` | `originAgentCluster` |
| `Referrer-Policy` | `no-referrer` | `referrerPolicy` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | `strictTransportSecurity` |
| `X-Content-Type-Options` | `nosniff` | `xContentTypeOptions` |
| `X-DNS-Prefetch-Control` | `off` | `xDnsPrefetchControl` |
| `X-Download-Options` | `noopen` | `xDownloadOptions` |
| `X-Frame-Options` | `SAMEORIGIN` | `xFrameOptions` |
| `X-Permitted-Cross-Domain-Policies` | `none` | `xPermittedCrossDomainPolicies` |
| `X-XSS-Protection` | `0` | `xXssProtection` |
| `X-Powered-By` | حذف می‌شود | `xPoweredBy` |

> info **نکته** مرورگرها `Strict-Transport-Security` را روی HTTP ساده نادیده می‌گیرند. تنظیم `X-XSS-Protection: 0` قابلیت XSS Auditor را در مرورگرهای قدیمی غیرفعال می‌کند. این قابلیت خود منشأ آسیب‌پذیری‌هایی بود.

#### پیکربندی Headerها

هر گزینه یک Header را کنترل می‌کند. برای حذف Header مقدار `false`، برای ارسال مقدار پیش‌فرض آن `true` یا برای پیکربندی آن یک شیء ارسال کنید:

```typescript
app.useSecurityHeaders({
  xFrameOptions: false,
  strictTransportSecurity: { maxAge: 63072000, preload: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});
```

گزینه‌هایی که شیء می‌پذیرند، ویژگی‌های زیر را قبول می‌کنند:

| گزینه | ویژگی‌ها |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contentSecurityPolicy` | `directives`، `useDefaults` (پیش‌فرض `true`) و `reportOnly` (پیش‌فرض `false`). بخش [Content Security Policy](/security/helmet#content-security-policy) را ببینید. |
| `crossOriginEmbedderPolicy` | `policy`: `'require-corp'` (ارسالی برای `true`)، `'credentialless'` یا `'unsafe-none'`. |
| `crossOriginOpenerPolicy` | `policy`: `'same-origin'` (پیش‌فرض)، `'same-origin-allow-popups'`، `'noopener-allow-popups'` یا `'unsafe-none'`. |
| `crossOriginResourcePolicy` | `policy`: `'same-origin'` (پیش‌فرض)، `'same-site'` یا `'cross-origin'`. |
| `referrerPolicy` | `policy`: یک Referrer Policy مانند `'strict-origin-when-cross-origin'` (پیش‌فرض `'no-referrer'`)، یا فهرستی از Policyها که مرورگرها آن‌ها را به‌عنوان زنجیرهٔ جایگزین می‌خوانند. |
| `strictTransportSecurity` | `maxAge` به ثانیه (پیش‌فرض `31536000` برابر 365 روز)، `includeSubDomains` (پیش‌فرض `true`) و `preload` (پیش‌فرض `false`). |
| `xDnsPrefetchControl` | `allow` (پیش‌فرض `false`). مقدار `true` باعث ارسال `on` می‌شود. |
| `xFrameOptions` | `action`: `'sameorigin'` (پیش‌فرض) یا `'deny'`. |
| `xPermittedCrossDomainPolicies` | `permittedPolicies`: `'none'` (پیش‌فرض)، `'master-only'`، `'by-content-type'` یا `'all'`. |

سایر گزینه‌ها، یعنی `originAgentCluster`، `xContentTypeOptions`، `xDownloadOptions`، `xPoweredBy` و `xXssProtection` تنها یک مقدار Boolean می‌پذیرند. برای نمونه، `xPoweredBy: false` باعث حفظ Header `X-Powered-By` می‌شود.

گزینه‌های ناشناس، ویژگی‌های ناشناس و مقادیر نامعتبر هنگام فراخوانی `useSecurityHeaders()` خطا پرتاب می‌کنند. اگر از نام‌های قدیمی گزینه‌های Helmet استفاده کنید، پیکربندی رد می‌شود و پیام خطا نام فعلی گزینه را پیشنهاد می‌کند، برای نمونه `Invalid security headers configuration: unknown option "hsts" (helmet's legacy name, use "strictTransportSecurity").`

یک Route همچنان می‌تواند یک Header را با Decorator [`@Header()`](/controllers#response-headers) بازنویسی کند. برای نمونه، به این شکل می‌توان به سایت‌های دیگر اجازه داد تصویری را بارگذاری کنند:

```typescript
@Get('avatars/:id')
@Header('Cross-Origin-Resource-Policy', 'cross-origin')
findAvatar(@Param('id') id: string) {}
```

> info **نکته** در Fastify، `reply.header()` نیز یک Header را بازنویسی می‌کند، اما `reply.removeHeader()` نمی‌تواند Header تنظیم‌شده توسط `useSecurityHeaders()` را حذف کند.

#### Content Security Policy

مقدار پیش‌فرض `Content-Security-Policy` همانند Helmet 8 است. این Header در یک خط و بدون فاصله پس از نقطه‌ویرگول‌ها ارسال می‌شود:

```text
default-src 'self';
base-uri 'self';
font-src 'self' https: data:;
form-action 'self';
frame-ancestors 'self';
img-src 'self' data:;
object-src 'none';
script-src 'self';
script-src-attr 'none';
style-src 'self' https: 'unsafe-inline';
upgrade-insecure-requests
```

برای تغییر آن از ویژگی `directives` استفاده کنید:

```typescript
app.useSecurityHeaders({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", 'https://cdn.example.com'],
      connectSrc: ["'self'", 'wss://realtime.example.com'],
      upgradeInsecureRequests: null,
    },
  },
});
```

Directiveها به شکل زیر عمل می‌کنند:

- نام‌ها به‌صورت camelCase (`scriptSrc`) یا kebab-case (`'script-src'`) نوشته می‌شوند.
- هرگاه یک Directive تنظیم کنید، **جایگزین** Directive پیش‌فرض هم‌نام می‌شود؛ بنابراین اگر می‌خواهید `'self'` را نگه دارید آن را ذکر کنید. سایر Directiveها به Policy اضافه می‌شوند.
- هر مقدار یک رشته یا فهرستی از رشته‌ها است. `true` یا یک فهرست خالی یک Directive بدون مقدار ارسال می‌کند، و `null` یا `false` یک Directive (از جمله موارد پیش‌فرض) را حذف می‌کند.
- کلیدواژه‌ها، Nonceها و Hashها باید درون علامت نقل‌قول تکی قرار گیرند، مانند `"'self'"`. مقدار `self` بدون علامت نقل‌قول رد می‌شود، زیرا مرورگرها آن را به‌عنوان نام Host می‌خوانند.
- مقادیر تنها می‌توانند شامل نویسه‌های ASCII قابل‌چاپ باشند و نباید شامل `;` یا `,` باشند تا یک مقدار نتواند Directive یا Policy دیگری اضافه کند.

برای ارسال تنها Directiveهای خودتان، `useDefaults` را روی `false` تنظیم کنید. در این حالت Policy به یک Directive `defaultSrc` نیاز دارد، مگر آنکه برای حذف عمدی آن `defaultSrc: null` تنظیم کنید.

برای آزمودن یک Policy بدون خراب کردن صفحات، `reportOnly` را روی `true` تنظیم کنید. در این حالت، Nest، Header `Content-Security-Policy-Report-Only` را ارسال می‌کند و مرورگرها به‌جای مسدود کردن، موارد نقض را گزارش می‌دهند. برای دریافت گزارش‌ها یک Directive `report-to` یا `report-uri` اضافه کنید.

```typescript
app.useSecurityHeaders({
  contentSecurityPolicy: { reportOnly: true },
});
```

برای حذف کامل این Header، `contentSecurityPolicy` را روی `false` تنظیم کنید.

#### Swagger UI و IDEهای GraphQL

این Policy روی تمام Responseها، از جمله صفحات HTML ابزارهای API اعمال می‌شود.

[Swagger UI](/openapi/introduction) ارائه‌شده توسط `@nestjs/swagger`، Scriptها و Stylesheetهای خود را از برنامهٔ شما بارگذاری می‌کند؛ بنابراین با Policy پیش‌فرض کار می‌کند. اگر با گزینهٔ `customJs`، Script اضافه می‌کنید، Hostهای آن‌ها را به `scriptSrc` اضافه کنید. کد Inline از گزینهٔ `customJsStr` نیازمند `'unsafe-inline'` است. Directive پیش‌فرض `upgrade-insecure-requests` مرورگرها را وادار می‌کند Scriptها و Stylesheetها را روی HTTPS بارگذاری کنند؛ بنابراین اگر Swagger UI را خارج از محیط توسعهٔ محلی روی HTTP ساده (برای نمونه روی یک Staging Server که از طریق نشانی IP به آن دسترسی دارید) ارائه دهید، Scriptها و Stylesheetها بارگذاری نمی‌شوند. Swagger UI را روی HTTPS ارائه دهید یا این Directive را با `upgradeInsecureRequests: null` حذف کنید.

[GraphiQL](/graphql/quick-start#graphql-ide)، که توسط Apollo Driver ارائه می‌شود، React و GraphiQL را از `unpkg.com` بارگذاری می‌کند و با یک Inline Script آغاز می‌شود. به‌صورت پیش‌فرض GraphiQL تنها زمانی فعال است که `NODE_ENV` برابر `production` نباشد؛ بنابراین Policy را تنها در همان حالت آزادتر کنید:

```typescript
const isProduction = process.env.NODE_ENV === 'production';

app.useSecurityHeaders({
  contentSecurityPolicy: isProduction
    ? true
    : {
        directives: {
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
        },
      },
});
```

[Apollo Sandbox](/graphql/quick-start#apollo-sandbox)، که با `ApolloServerPluginLandingPageLocalDefault()` فعال می‌شود، Scriptها، تصاویر و Manifest خود را از CDN مربوط به Apollo بارگذاری می‌کند و Sandbox را درون یک Frame قرار می‌دهد:

```typescript
app.useSecurityHeaders({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        'https://embeddable-sandbox.cdn.apollographql.com',
      ],
      imgSrc: [
        "'self'",
        'data:',
        'https://apollo-server-landing-page.cdn.apollographql.com',
      ],
      manifestSrc: [
        "'self'",
        'https://apollo-server-landing-page.cdn.apollographql.com',
      ],
      frameSrc: ["'self'", 'https://sandbox.embed.apollographql.com'],
    },
  },
});
```

> warning **هشدار** قرار دادن `'unsafe-inline'` در `script-src` بیشتر محافظتی را که CSP در برابر Cross-Site Scripting ارائه می‌دهد برای تمام صفحاتی که برنامهٔ شما ارائه می‌کند از بین می‌برد. در محیط Production از آن پرهیز کنید.

#### استفادهٔ مستقیم از Helmet

برنامه‌هایی که از قبل از Helmet استفاده می‌کنند می‌توانند به استفاده از آن ادامه دهند. از آنجا که نام گزینه‌های `useSecurityHeaders()` با Helmet یکسان است، پیکربندی Helmet معمولاً هنگام مهاجرت بدون تغییر منتقل می‌شود، با دو استثنا:

- مقادیر Directiveهای CSP باید رشته، فهرستی از رشته‌ها، Boolean یا `null` باشند. توابعی که Helmet برای تولید Nonce به‌ازای هر Request می‌پذیرد پشتیبانی نمی‌شوند.
- نام گزینه‌های قدیمی Helmet رد می‌شوند:

| نام قدیمی Helmet | گزینه |
| ------------------------------ | ------------------------------- |
| `dnsPrefetchControl` | `xDnsPrefetchControl` |
| `frameguard` | `xFrameOptions` |
| `hidePoweredBy` | `xPoweredBy` |
| `hsts` | `strictTransportSecurity` |
| `ieNoOpen` | `xDownloadOptions` |
| `noSniff` | `xContentTypeOptions` |
| `permittedCrossDomainPolicies` | `xPermittedCrossDomainPolicies` |
| `xssFilter` | `xXssProtection` |

برای استفاده از خود Helmet، پکیج مناسب پلتفرم خود را نصب کنید و آن را پیش از سایر فراخوانی‌های `app.use()` یا توابع راه‌اندازی که ممکن است `app.use()` را فراخوانی کنند ثبت کنید. پلتفرم زیربنایی Middlewareها را به ترتیب ثبت اعمال می‌کند؛ بنابراین Helmet ثبت‌شده پس از یک Route روی آن Route اعمال نمی‌شود. Directiveهای CSP نشان‌داده‌شده در بالا با گزینهٔ `contentSecurityPolicy` در Helmet نیز کار می‌کنند.

##### Express

```bash
$ npm i helmet
```

```typescript
// main.ts
import helmet from 'helmet';

app.use(helmet());
```

##### Fastify

با `FastifyAdapter`، از پکیج [@fastify/helmet](https://github.com/fastify/fastify-helmet) استفاده کنید. این ابزار یک [Fastify Plugin](https://fastify.dev/docs/latest/Reference/Plugins/) است، نه Middleware؛ بنابراین آن را با `app.register()` ثبت کنید:

```bash
$ npm i @fastify/helmet
```

```typescript
// main.ts
import helmet from '@fastify/helmet';

await app.register(helmet);
```
