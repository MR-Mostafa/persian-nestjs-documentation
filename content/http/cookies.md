### Cookieها

یک **HTTP Cookie** قطعهٔ کوچکی از داده است که مرورگر کاربر آن را ذخیره می‌کند. Cookieها به‌عنوان سازوکاری قابل‌اطمینان برای وب‌سایت‌ها طراحی شده‌اند تا اطلاعات مربوط به وضعیت را به خاطر بسپارند. هنگامی که کاربر دوباره از وب‌سایت بازدید می‌کند، مرورگر به‌صورت خودکار Cookie را همراه با Request ارسال می‌کند.

از NestJS نسخهٔ 12.1 به بعد، پشتیبانی از Cookieها در خود Nest وجود دارد. همان API روی تمام HTTP Adapterها (Express، Fastify یا Adapter سفارشی شما که از `AbstractHttpAdapter` ارث‌بری می‌کند) کار می‌کند و هیچ پکیج اضافه‌ای لازم نیست:

- Parameter Decoratorهای `@Cookies()` و `@SignedCookies()`، Cookieهای ارسال‌شده همراه با Request را می‌خوانند
- متد‌های `setCookie()` و `clearCookie()` در HTTP Adapter، Headerهای `Set-Cookie` را روی Response می‌نویسند
- گزینهٔ `cookies` در سطح برنامه، Signed Cookieها را با پشتیبانی از چرخش Secretها فعال می‌کند

برنامه‌هایی که از قبل از `cookie-parser` یا `@fastify/cookie` استفاده می‌کنند بدون تغییر به کار خود ادامه می‌دهند. برای آشنایی با نحوهٔ تعامل این دو رویکرد، بخش [استفاده از cookie-parser یا @fastify/cookie](#استفاده-از-cookie-parser-یا-fastifycookie) را ببینید.

#### خواندن Cookieها

برای استخراج Cookieها از Request ورودی، از Decorator `@Cookies()` استفاده کنید. برای استخراج یک Cookie خاص، نام آن را به Decorator بدهید. اگر نامی مشخص نکنید، همهٔ Cookieها را در قالب شیئی دریافت می‌کنید که کلیدهای آن نام Cookieها هستند.

```typescript
import { Controller, Cookies, Get } from '@nestjs/common';

@Controller('preferences')
export class PreferencesController {
  @Get()
  findAll(@Cookies() cookies: Record<string, string>) {
    return cookies;
  }

  @Get('theme')
  findTheme(@Cookies('theme') theme?: string) {
    return theme ?? 'light';
  }
}
```

> info **نکته** Decorator `@Cookies()` را از پکیج `@nestjs/common` Import کنید.

اگر Cookie با نام مشخص‌شده ارسال نشده باشد، مقدار `undefined` را دریافت می‌کنید. Nest تنها زمانی Header `Cookie` را Parse می‌کند که پارامتری به Cookieها نیاز داشته باشد و این کار را حداکثر یک بار به‌ازای هر Request انجام می‌دهد. مقادیر Percent-Decode می‌شوند و هنگامی که یک نام بیش از یک بار ظاهر شود، نخستین مورد اولویت دارد (مرورگرها ابتدا Cookie با خاص‌ترین مسیر را ارسال می‌کنند).

مانند `@Query()` یا `@Param()`، می‌توانید پس از نام Cookie، [Pipeها](/pipes) را ارسال کنید:

```typescript
@Get('cart')
findCart(@Cookies('cartSize', ParseIntPipe) cartSize: number) {
  return { cartSize };
}
```

با این تنظیم، اگر مقدار Cookie به‌شکل `cartSize=abc` باشد، Response با وضعیت `400 Bad Request` برمی‌گردد. اگر Cookie ارسال نشود نیز همین Response برمی‌گردد، مگر اینکه گزینهٔ `optional` را در Pipe فعال کنید.

> info **نکته** Pipeها پارامترهای Cookie را با ویژگی `type` در `ArgumentMetadata` برابر `'custom'` دریافت می‌کنند. در نتیجه، یک `ValidationPipe` سراسری آن‌ها را نادیده می‌گیرد، مگر آنکه گزینهٔ `validateCustomDecorators` آن را فعال کنید.

> warning **هشدار** `@Cookies()`، Signatureها را تأیید نمی‌کند. مقادیر آن مستقیماً از Client می‌آیند و ممکن است دست‌کاری شده باشند؛ بنابراین هر مقداری را که باید به آن اعتماد کنید با `@SignedCookies()` بخوانید (بخش [امضای Cookieها](#امضای-cookieها) را ببینید).

#### تنظیم و پاک کردن Cookieها

Cookieها از طریق HTTP Adapter نوشته می‌شوند که دو متد برای این منظور ارائه می‌دهد:

- `setCookie(response, name, value, options?)` یک Header `Set-Cookie` به Response اضافه می‌کند
- `clearCookie(response, name, options?)` یک Header `Set-Cookie` اضافه می‌کند که Cookie را بلافاصله منقضی می‌کند

هر دو متد شیء Response بومی را به‌عنوان آرگومان اول می‌پذیرند. در یک Route Handler، `HttpAdapterHost` را تزریق کنید (بخش [HTTP Adapter](/faq/http-adapter) را ببینید) و شیء Response را با Decorator `@Res()` و فعال بودن گزینهٔ `passthrough` دریافت کنید:

```typescript
import { Body, Controller, Delete, Put, Res } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Controller('preferences')
export class PreferencesController {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  @Put('theme')
  setTheme(
    @Body('theme') theme: string,
    @Res({ passthrough: true }) res: unknown,
  ) {
    this.adapterHost.httpAdapter.setCookie(res, 'theme', theme, {
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365, // one year, in seconds
    });
  }

  @Delete('theme')
  resetTheme(@Res({ passthrough: true }) res: unknown) {
    this.adapterHost.httpAdapter.clearCookie(res, 'theme');
  }
}
```

> warning **هشدار** برای واگذاری منطق مدیریت Response به Framework، گزینهٔ `passthrough` را همان‌طور که در بالا نشان داده شده است روی `true` تنظیم کنید. برای جزئیات، بخش [رویکرد اختصاصی کتابخانه](/controllers#رویکرد-اختصاصی-کتابخانه) در فصل Controllerها را ببینید.

Controller هرگز نیازی ندارد نوع شیء Response را بداند: `setCookie()` هر آنچه را که پلتفرم زیربنایی فراهم کند (یک `Response` در Express، یک `FastifyReply` و غیره) می‌پذیرد که کد را مستقل از پلتفرم نگه می‌دارد. هر فراخوانی Header `Set-Cookie` اختصاصی خود را اضافه می‌کند؛ بنابراین تمام Cookieهای تنظیم‌شده هنگام پردازش یک Request روی تمام پلتفرم‌ها ارسال می‌شوند. از آنجا که این متد‌ها تنها به شیء Response نیاز دارند، می‌توانید آن‌ها را از درون یک Guard یا Interceptor نیز با استفاده از `context.switchToHttp().getResponse()` فراخوانی کنید.

> info **نکته** `setCookie()` و `clearCookie()` اعضای اختیاری Interface `HttpServer` هستند. `AbstractHttpAdapter` آن‌ها را یک بار بر پایهٔ متد `appendHeader()` خود پیاده‌سازی می‌کند؛ بنابراین هر Adapter که از آن ارث می‌برد (از جمله `ExpressAdapter` و `FastifyAdapter`) از آن‌ها پشتیبانی می‌کند.

مقدار Cookie باید یک رشته باشد. این مقدار همیشه با `encodeURIComponent()` Percent-Encode می‌شود (و `@Cookies()` آن را Percent-Decode می‌کند)؛ بنابراین ذخیرهٔ هر رشته‌ای بی‌خطر است. سایر نوع‌ها را خودتان تبدیل کنید، برای نمونه با `JSON.stringify()`.

آرگومان `options` (Interface `CookieSerializeOptions`، که از `@nestjs/common` Export شده است) ویژگی‌های زیر را می‌پذیرد:

| گزینه | توضیح | پیش‌فرض |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `path` | ویژگی `Path`. | `'/'` |
| `domain` | ویژگی `Domain`. باید نام Host معتبری باشد و می‌تواند با یک نقطه شروع شود. اگر آن را مشخص نکنید، Cookie تنها برای همان Host است. | تنظیم‌نشده |
| `maxAge` | ویژگی `Max-Age` بر حسب **ثانیه**. باید عدد صحیح باشد. | تنظیم‌نشده |
| `expires` | ویژگی `Expires` به‌صورت `Date`. مرورگرها هنگام تنظیم هر دو، به `maxAge` اولویت می‌دهند. | تنظیم‌نشده |
| `httpOnly` | ویژگی `HttpOnly`. Cookie را از JavaScript سمت Client پنهان می‌کند. | `false` |
| `secure` | ویژگی `Secure`. مرورگر Cookie را تنها روی HTTPS ارسال می‌کند. | `false` |
| `sameSite` | ویژگی `SameSite`: یکی از `'strict'`، `'lax'` یا `'none'`. مقدار `'none'` نیازمند `secure: true` است. | تنظیم‌نشده |
| `partitioned` | ویژگی `Partitioned` (CHIPS). نیازمند `secure: true` است. | `false` |
| `priority` | ویژگی `Priority` (غیراستاندارد، پشتیبانی‌شده در Chromium): `'low'`، `'medium'` یا `'high'`. | تنظیم‌نشده |
| `signed` | مقدار را با نخستین Secret پیکربندی‌شده امضا می‌کند. بخش [امضای Cookieها](#امضای-cookieها) را ببینید. | `false` |

به‌جز `path`، هیچ ویژگی دیگری مقدار پیش‌فرض ندارد، از جمله `httpOnly`، که با رفتار Express و `@fastify/cookie` مطابقت دارد. برای Cookieهایی که حامل Credentials یا شناسه‌های Session هستند، مقادیر `httpOnly`، `secure` و `sameSite` را به‌صراحت تنظیم کنید.

> warning **هشدار** `maxAge` همانند RFC 6265 و `@fastify/cookie` بر حسب **ثانیه** بیان می‌شود. متد `res.cookie()` در Express مقدار `maxAge` را بر حسب **میلی‌ثانیه** می‌پذیرد؛ بنابراین اگر همان مقدار را بدون تبدیل به کار ببرید، مدت اعتبار Cookie 1000 برابر می‌شود. برای یک روز، `60 * 60 * 24` ارسال کنید.

`clearCookie()` یک Cookie خالی با `Max-Age=0` و تاریخ `Expires` در گذشته می‌نویسد. مرورگرها تنها زمانی یک Cookie را حذف می‌کنند که `path` و `domain` با مقادیر زمان تنظیم آن مطابقت داشته باشند؛ بنابراین همان مقادیر را به هر دو متد ارسال کنید. از آنجا که `path` در هر دو به‌صورت پیش‌فرض `/` است، `clearCookie(res, 'theme')` Cookie تنظیم‌شده با `setCookie(res, 'theme', value)` را پاک می‌کند. گزینه‌های `maxAge`، `expires` و `signed` توسط `clearCookie()` نادیده گرفته می‌شوند.

#### امضای Cookieها

در Signed Cookie، یک HMAC Signature در کنار مقدار Cookie قرار دارد تا Server بتواند تشخیص دهد که آیا Client مقدار را دست‌کاری کرده است یا خیر. برای فعال کردن امضا، یک Secret از طریق گزینهٔ `cookies` در متد `NestFactory.create()` ارسال کنید:

```typescript
// main.ts
const app = await NestFactory.create(AppModule, {
  cookies: {
    secret: process.env.COOKIE_SECRET,
  },
});
```

سپس، Cookieها را با گزینهٔ `signed` تنظیم کنید و آن‌ها را با Decorator `@SignedCookies()` دوباره بخوانید:

```typescript
import {
  Body,
  Controller,
  Get,
  Post,
  Res,
  SignedCookies,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly authService: AuthService,
  ) {}

  @Post('login')
  async signIn(
    @Body() signInDto: SignInDto,
    @Res({ passthrough: true }) res: unknown,
  ) {
    const user = await this.authService.signIn(signInDto);
    this.adapterHost.httpAdapter.setCookie(res, 'uid', String(user.id), {
      signed: true,
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60, // one hour, in seconds
    });
  }

  @Get('profile')
  getProfile(@SignedCookies('uid') userId?: string) {
    if (!userId) {
      throw new UnauthorizedException();
    }
    return this.authService.findProfile(userId);
  }

  @Post('logout')
  signOut(@Res({ passthrough: true }) res: unknown) {
    this.adapterHost.httpAdapter.clearCookie(res, 'uid');
  }
}
```

> info **نکته** Decorator `@SignedCookies()` را از پکیج `@nestjs/common` Import کنید.

`@SignedCookies('uid')` هنگامی که Signature تأیید شود، به مقدار اصلی و بدون امضا Resolve می‌شود. هنگامی که Cookie ناموجود باشد، امضا نشده باشد، دست‌کاری شده باشد یا با Secret پیکربندی‌نشده‌ای امضا شده باشد، به `undefined` Resolve می‌شود. در صورت فراخوانی بدون نام، `@SignedCookies()` شیئی برمی‌گرداند که تنها شامل Cookieهایی است که Signature آن‌ها تأیید شده است. مانند `@Cookies()`، پس از نام Cookie نیز Pipeها را می‌پذیرد.

> warning **هشدار** یک Signature هرگز منقضی نمی‌شود. Server تا زمانی که Secret آن پیکربندی شده باشد مقدار امضاشده را می‌پذیرد: `maxAge` و `clearCookie()` تنها روی مرورگر اثر می‌گذارند؛ بنابراین کپی Cookie با نام `uid` حتی پس از خروج کاربر همچنان معتبر است. برای پایان دادن به Sessionها روی Server، یک شناسهٔ تصادفی Session در Cookie ذخیره کنید و خود Session و زمان انقضای آن را روی Server نگه دارید.

اگر Secret را پیکربندی نکرده باشید، `setCookie()` با گزینهٔ `signed` خطا پرتاب می‌کند. Resolve کردن پارامتر `@SignedCookies()` نیز خطا ایجاد می‌کند (مگر اینکه `cookie-parser`، Signed Cookieها را فراهم کند، [ادامه](#using-cookie-parser-or-fastifycookie) را ببینید). در نتیجه، به‌جای اینکه مقدار همهٔ Signed Cookieها بدون اعلام خطا `undefined` باشد، Response با وضعیت `500 Internal Server Error` برمی‌گردد. اگر Secret خالی باشد (رشتهٔ خالی، آرایهٔ خالی یا آرایه‌ای با عنصر خالی)، هنگام ایجاد برنامه خطا رخ می‌دهد.

> warning **هشدار** یک `secret` برابر `undefined`، برای نمونه به دلیل تنظیم نشدن یک متغیر محیطی، به‌عنوان نبود Secret محسوب می‌شود. برنامه راه‌اندازی می‌شود و خطا تنها زمانی آشکار می‌شود که یک Request یک Signed Cookie را تنظیم کند یا بخواند. پیکربندی خود را هنگام راه‌اندازی اعتبارسنجی کنید، برای نمونه همان‌طور که در فصل [پیکربندی](/application/configuration#پیکربندی) توضیح داده شده است.

> warning **هشدار** امضا از یکپارچگی Cookie محافظت می‌کند، نه از محرمانگی آن: مقدار به‌صورت متن ساده ذخیره می‌شود و Client می‌تواند آن را بخواند. داده‌های حساس را در یک Signed Cookie ذخیره نکنید. همچنین توجه داشته باشید که همانند پکیج `cookie-signature`، نام Cookie بخشی از دادهٔ امضاشده نیست؛ بنابراین مقداری که برای یک Cookie امضا شده، هنگام ارسال توسط Client با نام دیگری نیز تأیید می‌شود. به همین دلیل، مقادیری را که Client انتخاب می‌کند (مانند پوسته یا URL بازگشت) با همان Secret مربوط به Cookie شناسایی‌کنندهٔ کاربر امضا نکنید.

##### چرخش Secretها

برای جایگزینی یک Secret بدون ابطال Cookieهای امضاشده با آن، آرایه‌ای از Secretها ارسال کنید. Nest، Cookieهای جدید را با نخستین Secret امضا می‌کند و Cookieهای ورودی را در برابر همهٔ آن‌ها تأیید می‌کند:

```typescript
// main.ts
const app = await NestFactory.create(AppModule, {
  cookies: {
    // Signs with the first secret, verifies with all of them.
    secret: ['current-secret', 'previous-secret'],
  },
});
```

برای چرخش Secretها، Secret جدید را به ابتدای آرایه اضافه کنید. Secret قبلی را زمانی حذف کنید که تمام Cookieهای امضاشده با آن منقضی شده باشند. Signatureها در زمان ثابت و در برابر تمام Secretها مقایسه می‌شوند تا زمان پاسخ‌دهی فاش نکند کدام Secret مطابقت داشته است.

##### قالب Signature

Nest، Cookieها را در قالب پکیج `cookie-signature` امضا می‌کند که `cookie-parser` و `express-session` نیز از آن استفاده می‌کنند: پیشوند `s:`، به‌دنبال آن مقدار، یک نقطه و چکیدهٔ HMAC-SHA256 مقدار در قالب base64 بدون Padding. در نتیجه:

- Cookieهایی که با همان Secret توسط Express (گزینهٔ `signed` در `res.cookie()`)، `cookie-parser` یا `express-session` امضا شده‌اند پس از مهاجرت به API داخلی همچنان تأیید می‌شوند و `cookie-parser` نیز می‌تواند Cookieهای امضاشده توسط Nest را تأیید کند
- مقادیر امضاشده توسط `@fastify/cookie` (که پیشوند `s:` را حذف می‌کند) نیز تأیید می‌شوند. عکس این موضوع صادق نیست: متد `unsignCookie()` در `@fastify/cookie` به دلیل پیشوند `s:` نمی‌تواند Cookieهای امضاشده توسط Nest را تأیید کند

#### نام‌ها و ویژگی‌های نامعتبر

`setCookie()` و `clearCookie()` ورودی نامعتبر را به‌جای Escape کردن رد می‌کنند تا هیچ نام Cookie یا ویژگی نتواند ویژگی‌ها یا Headerهای اضافی از طریق نویسه‌های `;`، CR یا LF تزریق کند. این متد‌ها در موارد زیر خطای `TypeError` پرتاب می‌کنند:

- نام، یک Token معتبر RFC 7230 نباشد (برای نمونه شامل فاصله، `;`، `=` یا نویسه‌های کنترلی باشد)
- `path` شامل `;` یا نویسه‌ای خارج از ASCII قابل‌چاپ باشد
- `domain` نام Host معتبری نباشد (نقطه در ابتدا مجاز است)
- `maxAge` عدد صحیح نباشد یا `expires` یک `Date` معتبر نباشد
- `sameSite` یا `priority` یکی از مقادیر مجاز نباشد
- `sameSite` برابر `'none'` یا `partitioned` برابر `true` باشد در حالی که `secure` برابر `true` نباشد. مرورگرها چنین Cookieهایی را بدون اعلام خطا نادیده می‌گیرند؛ بنابراین Nest این اشتباه را گزارش می‌دهد
- مقدار رشته نباشد

محتوای مقدار هرگز رد نمی‌شود: از آنجا که Percent-Encode می‌شود، نویسه‌های `;`، CR یا LF در مقدار به `%3B`، `%0D` یا `%0A` تبدیل می‌شوند.

این خطاها HTTP Exception نیستند؛ بنابراین در صورت پرتاب از یک Route Handler، Client یک Response `500 Internal Server Error` دریافت می‌کند. اگر نام یک Cookie یا ویژگی آن از ورودی کاربر می‌آید، پیش از فراخوانی `setCookie()` آن را اعتبارسنجی کنید.

> info **نکته** Nest قواعد پیشوندهای نام Cookie یعنی `__Host-` و `__Secure-` را اعمال نمی‌کند. اگر از آن‌ها استفاده می‌کنید، ویژگی‌های مورد نیازشان را خودتان تنظیم کنید: `secure: true` برای هر دو، به‌علاوهٔ `path: '/'` و نبود `domain` برای `__Host-`.

#### استفاده از cookie-parser یا @fastify/cookie

پیش از افزوده شدن پشتیبانی داخلی، خواندن Cookieها نیازمند Middleware `cookie-parser` (در Express) یا Plugin `@fastify/cookie` (در Fastify) بود. برنامه‌هایی که از آن‌ها استفاده می‌کنند همچنان کار می‌کنند و Decoratorهای داخلی با آن‌ها سازگارند:

- `@Cookies()` هر زمان که یک Middleware یا Plugin `req.cookies` را مقداردهی کرده باشد، آن را عیناً برمی‌گرداند و تنها در غیر این صورت خود Header `Cookie` را Parse می‌کند. بنابراین رفتار آن پکیج حفظ می‌شود. برای نمونه، `cookie-parser` هنگامی که Secret دریافت کند، Signed Cookieها را از `req.cookies` به `req.signedCookies` منتقل می‌کند و Cookieهای JSON با پیشوند `j:` را به شیء تبدیل می‌کند.
- هنگامی که گزینهٔ `cookies.secret` در سطح برنامه تنظیم شده باشد، `@SignedCookies()` همیشه Header خام `Cookie` را در برابر Secretهای Nest تأیید می‌کند و `req.signedCookies` را نادیده می‌گیرد. از همان Secret (یا Secretهایی) استفاده کنید که برای Middleware خود پیکربندی کرده‌اید تا Cookieهای امضاشده توسط آن همچنان تأیید شوند.
- بدون گزینهٔ `cookies.secret`، `@SignedCookies()` به شیء `req.signedCookies` پرشده توسط `cookie-parser` (در صورت دریافت Secret) بازمی‌گردد و Cookieهایی را که این پکیج نامعتبر علامت‌گذاری کرده است، ناموجود در نظر می‌گیرد. `@fastify/cookie` ویژگی `req.signedCookies` را پر نمی‌کند؛ بنابراین در Fastify، `@SignedCookies()` نیازمند گزینهٔ `cookies.secret` است.

Nest هرگز خود `req.cookies` را مقداردهی نمی‌کند. اگر `cookie-parser` یا `@fastify/cookie` را حذف می‌کنید، هر کدی را که `request.cookies` را می‌خواند (یا `reply.setCookie()` را فراخوانی می‌کند) با Decoratorهای داخلی و متد‌های Adapter جایگزین کنید. به همین ترتیب، اگر برنامهٔ شما Decorator `@Cookies()` سفارشی خود را با `createParamDecorator()` تعریف کرده است، می‌توانید آن را با نسخهٔ داخلی جایگزین کنید. هنگام جایگزینی فراخوانی‌های `res.cookie()` با `setCookie()`، به یاد داشته باشید `maxAge` را از میلی‌ثانیه به ثانیه تبدیل کنید.

##### Express (cookie-parser)

ابتدا پکیج [cookie-parser](https://github.com/expressjs/cookie-parser) (و Typeهای آن برای کاربران TypeScript) را نصب کنید:

```shell
$ npm i cookie-parser
$ npm i -D @types/cookie-parser
```

پس از تکمیل نصب، Middleware `cookie-parser` را به‌صورت سراسری (برای نمونه در فایل `main.ts`) اعمال کنید:

```typescript
import cookieParser from 'cookie-parser';
// somewhere in your initialization file
app.use(cookieParser('my-secret'));
```

آرگومان اول یک Secret اختیاری (یا آرایه‌ای از Secretها) برای تأیید Signed Cookieها است. این Middleware، Header `Cookie` را Parse می‌کند و Cookieها را در `req.cookies` و در صورت ارائهٔ Secret، Signed Cookieهای تأییدشده را در `req.signedCookies` ارائه می‌دهد (اگر یک Signed Cookie در اعتبارسنجی شکست بخورد، مقدار `false` دارد). برای سایر گزینه‌ها، [مخزن cookie-parser](https://github.com/expressjs/cookie-parser) را ببینید.

با این تنظیم، می‌توانید Cookieها را با Decoratorهای `@Cookies()` و `@SignedCookies()` یا از شیء Request بخوانید:

```typescript
@Get()
findAll(@Req() request: Request) {
  console.log(request.cookies); // or "request.cookies['cookieKey']"
  // or console.log(request.signedCookies);
}
```

برای پیوست کردن یک Cookie به Response خروجی، از متد `setCookie()` در Adapter یا متد `Response#cookie()` استفاده کنید:

```typescript
@Get()
findAll(@Res({ passthrough: true }) response: Response) {
  response.cookie('key', 'value');
}
```

> info **نکته** Decoratorهای `@Req()` و `@Res()` را از پکیج `@nestjs/common` و `Request` و `Response` را از پکیج `express` Import کنید.

##### Fastify (@fastify/cookie)

ابتدا پکیج مورد نیاز را نصب کنید:

```shell
$ npm i @fastify/cookie
```

پس از تکمیل نصب، Plugin `@fastify/cookie` را ثبت کنید:

```typescript
import fastifyCookie from '@fastify/cookie';

// somewhere in your initialization file
const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
await app.register(fastifyCookie, {
  secret: 'my-secret', // for cookies signature
});
```

با این تنظیم، می‌توانید Cookieها را با Decorator `@Cookies()` یا از شیء Request بخوانید:

```typescript
@Get()
findAll(@Req() request: FastifyRequest) {
  console.log(request.cookies); // or "request.cookies['cookieKey']"
}
```

برای پیوست کردن یک Cookie به Response خروجی، از متد `setCookie()` در Adapter یا متد `FastifyReply#setCookie()` استفاده کنید ([مستندات @fastify/cookie دربارهٔ ارسال Cookieها](https://github.com/fastify/fastify-cookie#sending) را ببینید):

```typescript
@Get()
findAll(@Res({ passthrough: true }) response: FastifyReply) {
  response.setCookie('key', 'value');
}
```

> info **نکته** Decoratorهای `@Req()` و `@Res()` را از پکیج `@nestjs/common` و `FastifyRequest` و `FastifyReply` را از پکیج `fastify` Import کنید.
