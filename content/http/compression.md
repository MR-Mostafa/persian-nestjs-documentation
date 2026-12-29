### Compression

Compression می‌تواند حجم Response Body را به‌طور چشمگیری کاهش دهد و در نتیجه بارگذاری برنامهٔ وب را سریع‌تر کند.

برای وب‌سایت‌های **پرترافیک** در محیط Production، قویاً توصیه می‌کنیم Compression را به مؤلفه‌ای خارج از Application Server، معمولاً یک Reverse Proxy (برای نمونه Nginx)، بسپارید. در آن حالت، از Compression Middleware استفاده نکنید.

#### استفاده با Express (پیش‌فرض)

برای فعال کردن فشرده‌سازی Response، از پکیج Middleware به نام [compression](https://github.com/expressjs/compression) استفاده کنید. این Middleware از کدگذاری‌های gzip، deflate و Brotli پشتیبانی می‌کند و بر اساس Header `Accept-Encoding` در Request یکی را انتخاب می‌کند.

ابتدا پکیج‌های مورد نیاز را نصب کنید:

```bash
$ npm i --save compression
$ npm i --save-dev @types/compression
```

پس از تکمیل نصب، Compression Middleware را به‌صورت سراسری اعمال کنید:

```typescript
import compression from 'compression';
// somewhere in your initialization file
app.use(compression());
```

#### استفاده با Fastify

اگر از `FastifyAdapter` استفاده می‌کنید، به‌جای آن از Plugin [@fastify/compress](https://github.com/fastify/fastify-compress) استفاده کنید:

```bash
$ npm i --save @fastify/compress
```

پس از تکمیل نصب، Plugin `@fastify/compress` را ثبت کنید. این ابزار به‌صورت پیش‌فرض تمام Responseهای واجد شرایط را فشرده می‌کند.

> warning **هشدار** مطمئن شوید هنگام ساخت برنامه، نوع `NestFastifyApplication` را ارسال می‌کنید. در غیر این صورت متد `register()` برای اعمال Plugin در دسترس نخواهد بود.

```typescript
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';

import compression from '@fastify/compress';

// inside bootstrap()
const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
await app.register(compression);
```

به‌صورت پیش‌فرض، `@fastify/compress` از فهرست زیر به‌ترتیب اولویت، نخستین کدگذاری را که Client می‌پذیرد انتخاب می‌کند: `zstd` (در نسخه‌های Node.js با پشتیبانی از آن)، `br` (Brotli)، `gzip` و `deflate`. الگوریتم Brotli نسبت فشرده‌سازی بالایی به دست می‌دهد، اما فشرده‌سازی در سطوح کیفیت بالاتر زمان بیشتری می‌برد. مقدار پیش‌فرض کیفیت Brotli (`BROTLI_PARAM_QUALITY`) در این Plugin برابر 4 و در zlib برابر 11 است. می‌توانید آن را روی هر مقداری از 0 (سریع‌ترین) تا 11 (کوچک‌ترین خروجی) تنظیم کنید و میان زمان فشرده‌سازی و حجم Response تعادل برقرار کنید. این مقدار را متناسب با بار کاری خود تنظیم کنید. مثال زیر کیفیت را به‌صراحت تنظیم می‌کند:

```typescript
import { constants } from 'node:zlib';
// somewhere in your initialization file
await app.register(compression, { brotliOptions: { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } } });
```

به‌عنوان جایگزین، می‌توانید `@fastify/compress` را به gzip و deflate محدود کنید. ممکن است Responseها بزرگ‌تر باشند، اما سریع‌تر فشرده می‌شوند.

برای تعیین کدگذاری‌ها، گزینهٔ `encodings` را در آرگومان دوم `app.register()` ارسال کنید:

```typescript
await app.register(compression, { encodings: ['gzip', 'deflate'] });
```

این پیکربندی به `@fastify/compress` می‌گوید تنها از کدگذاری‌های gzip و deflate استفاده کند و در صورتی که Client از هر دو پشتیبانی کند، gzip را ترجیح دهد.
