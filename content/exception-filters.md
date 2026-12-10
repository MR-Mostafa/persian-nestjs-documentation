### Exception Filterها

Nest دارای یک **لایهٔ Exceptionها** به‌صورت داخلی است که تمام Exceptionهای مدیریت‌نشده‌ای را که هنگام رسیدگی به یک Request یا پیام ورودی رخ می‌دهند، پردازش می‌کند. زمانی که کد برنامهٔ شما یک Exception را مدیریت نکند، این لایه آن را دریافت می‌کند و به‌طور خودکار پاسخی مناسب و کاربرپسند ارسال می‌کند.

<figure>
  <img class="illustrative-image" src="/assets/Filter_1.png" />
</figure>

این کار به‌طور پیش‌فرض توسط یک **Exception Filter سراسری** داخلی انجام می‌شود که Exceptionهای از نوع `HttpException` (و Subclassهای آن) را مدیریت می‌کند. هنگامی که یک Exception **ناشناخته** باشد (یعنی نه از نوع `HttpException` باشد و نه یک Class که از `HttpException` ارث‌بری می‌کند)، Exception Filter داخلی پاسخ JSON پیش‌فرض زیر را تولید می‌کند:

```json
{
  "statusCode": 500,
  "message": "Internal server error"
}
```

> info **نکته** Exception Filter سراسری تا حدی از Library `http-errors` پشتیبانی می‌کند. اگر خطای پرتاب‌شده دارای Propertyهای `statusCode` و `message` با همان ساختاری باشد که این Library تولید می‌کند، به‌جای پاسخ پیش‌فرض `InternalServerErrorException` برای Exceptionهای ناشناخته، با همان مقادیر بازگردانده می‌شود. از NestJS v12.2 به بعد، اگر در خطا مقدار Property `expose` برابر با `false` باشد، Response به‌جای پیام خود خطا، حاوی Reason Phrase استاندارد آن Status Code (برای نمونه `Bad Gateway`) خواهد بود. از آنجا که `http-errors` برای Status Codeهای 500 و بالاتر مقدار `expose` را روی `false` قرار می‌دهد، هرگاه پیام یک خطای 5xx قرار است به دست Client برسد، گزینهٔ `expose: true` را به `createError()` بدهید.

#### پرتاب Exceptionهای استاندارد

Nest یک Class داخلی به نام `HttpException` فراهم کرده است که از Package `@nestjs/common` در دسترس قرار می‌گیرد. در APIهای معمول REST و GraphQL مبتنی بر HTTP، بهترین رویه این است که هنگام بروز شرایط خطای مشخص، اشیای استاندارد HTTP Response ارسال شوند.

برای نمونه، در `CatsController` یک Method به نام `findAll()` (یک Route Handler برای `GET`) وجود دارد. فرض کنید این Route Handler یک Exception پرتاب کند. برای نمایش این رفتار، آن را به شکل زیر Hard-code می‌کنیم:

```typescript
@@filename(cats.controller)
@Get()
async findAll() {
  throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
}
```

> info **نکته** `HttpStatus` یک Enum کمکی است که از Package `@nestjs/common` Import می‌شود.

هنگامی که Client این Endpoint را فراخوانی کند، Response به این شکل خواهد بود:

```json
{
  "statusCode": 403,
  "message": "Forbidden"
}
```

Constructor مربوط به `HttpException` دو آرگومان الزامی می‌گیرد که Response را مشخص می‌کنند:

- آرگومان `response` بدنهٔ JSON در Response را تعیین می‌کند. این آرگومان مطابق توضیح زیر می‌تواند یک `string` یا یک `object` باشد.
- آرگومان `status` مقدار [HTTP Status Code](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status) را تعیین می‌کند.

به‌صورت پیش‌فرض، بدنهٔ JSON در Response شامل دو Property است:

- `statusCode`: مقدار پیش‌فرض آن همان HTTP Status Code ارسال‌شده در آرگومان `status` است
- `message`: توضیح کوتاهی دربارهٔ خطای HTTP بر اساس مقدار `status`

برای اینکه تنها بخش پیام را در این بدنهٔ JSON Override کنید، یک رشته در آرگومان `response` قرار دهید. برای Override کردن کل بدنهٔ JSON پاسخ، یک شیء در آرگومان `response` ارسال کنید. Nest آن شیء را Serialize می‌کند و به‌عنوان بدنهٔ JSON در Response برمی‌گرداند.

> info **نکته** اگر یک Instance از `Error` به‌عنوان آرگومان `response` ارسال شود، درون بدنهٔ Response Serialize نمی‌شود. در عوض، Nest همان بدنهٔ پیش‌فرض `{{ '{' }} statusCode, message {{ '}' }}` متناظر با آن وضعیت را ارسال می‌کند تا Propertyهای خطا برای Client افشا نشوند. برای نگه‌داشتن خطای اصلی جهت ثبت Log، به‌جای این کار آن را به‌عنوان `cause` ارسال کنید. این رفتار تنها به خود آرگومان `response` مربوط می‌شود: خطایی که درون یک شیء Response به‌صورت تودرتو قرار گرفته باشد، مانند `{{ '{' }} message: 'Payment failed', error {{ '}' }}`، مانند هر مقدار دیگری Serialize می‌شود و برخی خطاها حجم زیادی داده Serialize می‌کنند (برای نمونه، یک `AxiosError` شامل Headerهای Request و Stack Trace است). چنین خطاهایی را نیز به‌عنوان `cause` ارسال کنید.

آرگومان دوم Constructor، یعنی `status`، باید یک HTTP Status Code معتبر باشد. بهترین رویه، استفاده از Enum `HttpStatus` است که از `@nestjs/common` Import می‌شود.

از آرگومان **سوم** و اختیاری Constructor با نام `options` می‌توان برای مشخص کردن علت خطا ([cause](https://nodejs.org/en/blog/release/v16.9.0/#error-cause)) استفاده کرد. شیء `cause` درون شیء Response Serialize نمی‌شود، اما برای ثبت Log مفید است؛ زیرا اطلاعاتی دربارهٔ خطای درونی که باعث پرتاب شدن `HttpException` شده است فراهم می‌کند.

در ادامه مثالی آمده است که کل بدنهٔ Response را Override می‌کند و علت خطا را نیز مشخص می‌کند:

```typescript
@@filename(cats.controller)
@Get()
async findAll() {
  try {
    await this.service.findAll();
  } catch (error) {
    throw new HttpException({
      status: HttpStatus.FORBIDDEN,
      error: 'This is a custom message',
    }, HttpStatus.FORBIDDEN, {
      cause: error
    });
  }
}
```

در این حالت، Response به شکل زیر خواهد بود:

```json
{
  "status": 403,
  "error": "This is a custom message"
}
```

#### ثبت Log برای Exceptionها

Exception Filter به‌صورت پیش‌فرض Exceptionهای داخلی مانند `HttpException` (و هر Exception دیگری که از آن ارث‌بری کند) را در Log ثبت نمی‌کند. این Exceptionها بخشی از جریان عادی برنامه در نظر گرفته می‌شوند و بنابراین در Console ظاهر نمی‌شوند. همین رفتار برای `WsException` و `RpcException` نیز در Contextهای مربوط به خودشان برقرار است.

`HttpException` از Class `IntrinsicException` ارث‌بری می‌کند که از Package `@nestjs/common` Export شده است. Exception Filterهای داخلی هرگز Instanceهای `IntrinsicException` را Log نمی‌کنند و از همین راه، Exceptionهایی را که بخشی از عملکرد عادی برنامه هستند از سایر موارد متمایز می‌کنند.

برای ثبت Log این Exceptionها، مطابق توضیح بخش [Exception Filterها](#exception-filters) در ادامه، یک Exception Filter سفارشی ایجاد کنید.

#### ردیابی خطاها در محیط Production

یک Exception Filter تعیین می‌کند که *Client* چه چیزی ببیند. این Filter به‌تنهایی به شما نمی‌گوید که دوازده دقیقه پیش پرتاب شدن یک `TypeError` در `OrdersService` آغاز شده، در 4% از فرایندهای تسویه‌حساب رخ می‌دهد و تنها مشتریانی را درگیر کرده است که سبد خریدشان شامل کالای تخفیف‌دار است. همچنین مشخص نمی‌کند کدام خط کد این خطا را پرتاب کرده است.

روش معمول این است که Stack Trace را در Log ثبت کنند و بعداً به دنبال آن بگردند، اما این کار کافی نیست: یک Stack Trace در فایل Log به خروجی کامپایل‌شده (`/var/app/current/dist/orders/orders.service.js:35`) اشاره می‌کند، بافت کد منبع را به همراه ندارد و مشخص نمی‌کند که این اولین رخداد خطا است یا ده‌هزارمین بار.

[NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') با یک خطای مدیریت‌نشده به‌عنوان یک موجودیت درجهٔ اول رفتار می‌کند، نه یک خط ساده در Log. هر خطایی که به لایهٔ Exceptionها برسد، همراه با Request ایجادکنندهٔ آن ثبت می‌شود و:

- **Stack Trace همراه با کد منبع ارائه می‌شود.** آن Frame از طریق Source Mapهای شما به `src/orders/orders.service.ts:35` برگردانده می‌شود و خطوط اطراف آن به‌صورت درجا نمایش داده می‌شوند؛ بنابراین می‌توانید بدون نیاز به Clone کردن چیزی، کد خطادار را مستقیماً داخل کارت خطا بخوانید.
- **رخدادها در قالب نقص‌های واحد دسته‌بندی می‌شوند.** خطاهایی که Class و شکل Stack یکسانی دارند، در یک گروه دارای اثرانگشت یکتا تجمیع می‌شوند که شامل تعداد رخداد، زمان اولین و آخرین مشاهده، و نسخهٔ منتشرشده‌ای است که خطا در آن پدید آمده است. عبارتی مانند «جدید از نسخهٔ v2.4.1» واقعیتی است که مستقیماً از روی صفحه می‌خوانید، نه چیزی که مجبور به استنتاج آن باشید.
- **خطا بافت خود را حفظ می‌کند.** Trace مربوط به آن، کاربری که با آن مواجه شده، Logهایی که در طول همان Request نوشته شده‌اند و Spanهایی که پیش از پرتاب خطا اجرا شده‌اند، همگی به آن پیوست می‌شوند؛ در نتیجه می‌توانید ببینید Request در لحظهٔ شکست مشغول چه کاری بوده است.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/error-with-source.webp" alt="کارت خطا همراه با بافت کد منبع" /></figure>

از آنجا که خطا از پیش کد مربوط به خود را به همراه دارد، می‌توانید تنها با یک کلیک آن را به یک Coding Agent بسپارید: گزینهٔ **Copy agent prompt** خود خطا، Stack Trace کوتاه‌شده همراه با خطوط کد منبع، Spanهای کند و Logهای پیرامونی را در قالب یک Prompt مستقل برای Claude Code، Cursor یا هر ابزار دیگری که Repository شما در آن باز است بسته‌بندی می‌کند.

این سازوکار مکمل Filterهای شرح‌داده‌شده در این فصل است و جایگزین آن‌ها نمی‌شود: Filterها پاسخ نهایی را شکل می‌دهند، در حالی که Instrumentation آنچه را در مسیر رسیدن به آنجا رخ داده است ثبت می‌کند. برای آشنایی با تمام اطلاعاتی که SDK دربارهٔ یک خطا ثبت می‌کند به [پایش خطاها](/observability/error-monitoring)، برای راه‌اندازی به فصل [Observability](/observability/overview) و برای تبدیل یک خطای تکرارشونده به یک Issue قابل‌پیگیری که برطرف شدن خودش را تأیید می‌کند به [Dashboard](/observability/dashboard#issues) مراجعه کنید.

#### Exceptionهای سفارشی

در بیشتر موارد، نیازی به نوشتن Exceptionهای سفارشی نخواهید داشت و می‌توانید از HTTP Exceptionهای داخلی Nest که در بخش بعدی توضیح داده شده‌اند استفاده کنید. اگر واقعاً به Exceptionهای سفارشی نیاز دارید، رویهٔ مناسب این است که **سلسله‌مراتب Exception** مخصوص به خودتان را بسازید؛ به‌طوری که Exceptionهای سفارشی شما از Class پایهٔ `HttpException` ارث‌بری کنند. با این کار، Nest این Exceptionها را می‌شناسد و به‌طور خودکار پاسخ‌های خطا را مدیریت می‌کند. بیایید چنین Exception سفارشی‌ای را پیاده‌سازی کنیم:

```typescript
@@filename(forbidden.exception)
export class ForbiddenException extends HttpException {
  constructor() {
    super('Forbidden', HttpStatus.FORBIDDEN);
  }
}
```

از آنجا که `ForbiddenException` از `HttpException` پایه ارث‌بری می‌کند، با Exception Handler داخلی سازگار است و بنابراین می‌توانیم درون Method `findAll()` از آن استفاده کنیم.

```typescript
@@filename(cats.controller)
@Get()
async findAll() {
  throw new ForbiddenException();
}
```

#### HTTP Exceptionهای داخلی

Nest مجموعه‌ای از Exceptionهای استاندارد را فراهم می‌کند که از `HttpException` پایه ارث‌بری می‌کنند. این موارد از Package `@nestjs/common` در دسترس هستند و بسیاری از رایج‌ترین HTTP Exceptionها را پوشش می‌دهند:

- `BadRequestException`
- `UnauthorizedException`
- `NotFoundException`
- `ForbiddenException`
- `NotAcceptableException`
- `RequestTimeoutException`
- `ConflictException`
- `GoneException`
- `HttpVersionNotSupportedException`
- `PayloadTooLargeException`
- `UnsupportedMediaTypeException`
- `UnprocessableEntityException`
- `InternalServerErrorException`
- `NotImplementedException`
- `ImATeapotException`
- `MethodNotAllowedException`
- `MisdirectedException`
- `BadGatewayException`
- `ServiceUnavailableException`
- `GatewayTimeoutException`
- `PreconditionFailedException`

تمام Exceptionهای داخلی همچنین می‌توانند از طریق پارامتر `options`، یک `cause` و یک توضیح برای خطا ارائه دهند:

```typescript
throw new BadRequestException('Something bad happened', {
  cause: new Error(),
  description: 'Some error description',
});
```

در این حالت، Response به شکل زیر خواهد بود:

```json
{
  "message": "Something bad happened",
  "error": "Some error description",
  "statusCode": 400
}
```

#### کدهای خطای قابل‌خواندن برای ماشین

مقادیر `status` و `message` در یک Exception خطا را به‌اندازهٔ کافی برای انسان توضیح می‌دهند، اما انشعاب منطق کد بر پایهٔ آن‌ها در سمت Client دشوار است. چندین خطای متمایز، مانند ایمیل نامعتبر و رمز عبور ضعیف، همگی می‌توانند با وضعیت `400 Bad Request` ظاهر شوند و همین موضوع Client را ناچار می‌کند برای تشخیص آن‌ها از یکدیگر، رشتهٔ پیام قابل‌خواندن برای انسان را Parse کند.

برای پرهیز از این کار، یک `errorCode` از طریق پارامتر `options` ارسال کنید. این مقدار یک شناسهٔ پایدار و قابل‌خواندن برای ماشین است که در بدنهٔ Response Serialize می‌شود:

```typescript
throw new BadRequestException('Password is too weak', {
  errorCode: 'WEAK_PASSWORD',
});
```

در نتیجه، Response این کد را در کنار فیلدهای معمول به همراه خواهد داشت:

```json
{
  "message": "Password is too weak",
  "error": "Bad Request",
  "statusCode": 400,
  "errorCode": "WEAK_PASSWORD"
}
```

فیلد `errorCode` اختیاری است و می‌توان آن را با `cause` و `description` ترکیب کرد. این قابلیت روی خود `HttpException` نیز در دسترس است؛ بنابراین Exceptionهای سفارشی هم می‌توانند آن را تنظیم کنند:

```typescript
throw new HttpException(
  'Forbidden',
  HttpStatus.FORBIDDEN,
  { errorCode: 'ACCOUNT_SUSPENDED' },
);
```

> info **نکته** برخلاف `cause` که برای ثبت Log در نظر گرفته شده و هرگز Serialize نمی‌شود، `errorCode` بخشی از بدنهٔ Response است و برای استفاده در سمت Clientها طراحی شده است.

#### Exception Filterها

Exception Filter داخلی بسیاری از حالت‌ها را به‌طور خودکار مدیریت می‌کند، اما ممکن است بخواهید **کنترل کامل** روی لایهٔ Exceptionها داشته باشید؛ برای نمونه، برای افزودن ثبت Log یا استفاده از یک Schema متفاوت برای JSON بر پایهٔ عوامل پویا. **Exception Filterها** دقیقاً برای همین هدف طراحی شده‌اند. آن‌ها به شما اجازه می‌دهند جریان دقیق اجرا و محتوای Response ارسالی به سمت Client را کنترل کنید.

بیایید یک Exception Filter بسازیم که Exceptionهای نمونهٔ Class `HttpException` را دریافت کند و منطق Response سفارشی برایشان پیاده‌سازی کند. برای این کار، باید به اشیای `Request` و `Response` در Platform زیربنایی دسترسی داشته باشیم. از شیء `Request` برای استخراج `url` اصلی و گنجاندن آن در Response استفاده می‌کنیم و با شیء `Response` نیز از طریق Method `response.json()` کنترل مستقیم پاسخ ارسالی را در دست می‌گیریم.

```typescript
@@filename(http-exception.filter)
import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();

    response
      .status(status)
      .json({
        statusCode: status,
        timestamp: new Date().toISOString(),
        path: request.url,
      });
  }
}
@@switch
import { Catch, HttpException } from '@nestjs/common';

@Catch(HttpException)
export class HttpExceptionFilter {
  catch(exception, host) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();
    const status = exception.getStatus();

    response
      .status(status)
      .json({
        statusCode: status,
        timestamp: new Date().toISOString(),
        path: request.url,
      });
  }
}
```

> info **نکته** بهتر است تمام Exception Filterها، Generic Interface مربوط به `ExceptionFilter<T>` را پیاده‌سازی کنند. این کار ایجاب می‌کند که Method `catch(exception: T, host: ArgumentsHost)` را با امضای مشخص‌شده فراهم کنید. پارامتر `T` نوع Exception را نشان می‌دهد.

> warning **هشدار** اگر از `@nestjs/platform-fastify` استفاده می‌کنید، به‌جای `response.json()` از `response.send()` استفاده کنید و Typeهای متناظر را از `fastify` Import کنید. هنگام استفاده از `@nestjs/platform-node`، این مثال بدون هیچ تغییری کار می‌کند.

Decorator `@Catch(HttpException)` اطلاعات Metadata لازم را به Exception Filter پیوند می‌دهد و به Nest اعلام می‌کند که این Filter مشخص، تنها به دنبال Exceptionهایی از نوع `HttpException` است و نه هیچ مورد دیگری. Decorator `@Catch()` می‌تواند یک پارامتر واحد یا فهرستی جداشده با ویرگول بپذیرد؛ این ویژگی اجازه می‌دهد یک Filter را به‌طور هم‌زمان برای چندین نوع Exception تنظیم کنید.

#### Arguments Host

بیایید نگاهی به پارامترهای Method `catch()` بیندازیم. پارامتر `exception` همان شیء Exception است که در حال حاضر پردازش می‌شود. پارامتر `host` یک شیء از نوع `ArgumentsHost` است؛ ابزاری کمکی که دسترسی به آرگومان‌های ارسال‌شده به Handler اصلی را، در هر Context که فراخوانی شده باشد، در اختیار شما می‌گذارد. در نمونهٔ کد بالا، از Methodهای کمکی آن برای دریافت اشیای `Request` و `Response` مربوط به درخواستی استفاده کردیم که Exception از آن برخاسته است. مبحث `ArgumentsHost` به‌طور کامل در فصل [Execution Context](/fundamentals/execution-context) پوشش داده شده است.

دلیل این سطح از Abstraction آن است که `ArgumentsHost` در تمام Contextها کار می‌کند: هم در Context مربوط به HTTP Server که در اینجا استفاده شد، و هم در Microserviceها و WebSockets. فصل Execution Context نشان می‌دهد که چگونه از طریق همین شیء به <a href="/fundamentals/execution-context#host-handler-arguments">آرگومان‌های زیربنایی</a> در **هر** Context دسترسی پیدا کنید؛ قابلیتی که اجازه می‌دهد یک Exception Filter واحد بنویسید که در تمام آن‌ها کار کند.

<app-banner-courses></app-banner-courses>

#### اتصال Filterها

بیایید `HttpExceptionFilter` جدیدمان را به Method `create()` در `CatsController` متصل کنیم.

```typescript
@@filename(cats.controller)
@Post()
@UseFilters(new HttpExceptionFilter())
async create(@Body() createCatDto: CreateCatDto) {
  throw new ForbiddenException();
}
@@switch
@Post()
@UseFilters(new HttpExceptionFilter())
@Bind(Body())
async create(createCatDto) {
  throw new ForbiddenException();
}
```

> info **نکته** Decorator `@UseFilters()` از Package `@nestjs/common` Import می‌شود.

درست مانند Decorator `@Catch()`، Decorator `@UseFilters()` نیز یک Instance از Filter یا فهرستی جداشده با ویرگول از Instanceهای Filter را می‌پذیرد. در اینجا، یک Instance از `HttpExceptionFilter` را به‌صورت درجا ایجاد کردیم. در عوض، می‌توانید خود Class را (به‌جای یک Instance) ارسال کنید تا نمونه‌سازی بر عهدهٔ Framework گذاشته شود و استفاده از **Dependency Injection** امکان‌پذیر شود.

```typescript
@@filename(cats.controller)
@Post()
@UseFilters(HttpExceptionFilter)
async create(@Body() createCatDto: CreateCatDto) {
  throw new ForbiddenException();
}
@@switch
@Post()
@UseFilters(HttpExceptionFilter)
@Bind(Body())
async create(createCatDto) {
  throw new ForbiddenException();
}
```

> info **نکته** هر جا امکان دارد، اتصال Filterها با استفاده از Class را به ارسال Instance ترجیح دهید. این کار **مصرف حافظه** را کاهش می‌دهد، زیرا Nest می‌تواند یک Instance از همان Class را در سراسر Module شما دوباره به کار بگیرد.

در مثال بالا، `HttpExceptionFilter` تنها روی Route Handler مربوط به `create()` اعمال شده است که آن را Method-scoped می‌کند. Exception Filterها را می‌توان در سطوح مختلفی تعریف کرد: Method-scoped (یک Method از یک Controller، Resolver یا Gateway)، Controller-scoped یا Global-scoped. برای نمونه، برای تنظیم یک Filter به‌صورت Controller-scoped به شکل زیر عمل کنید:

```typescript
@@filename(cats.controller)
@Controller()
@UseFilters(new HttpExceptionFilter())
export class CatsController {}
```

این کار `HttpExceptionFilter` را برای تمام Route Handlerهای تعریف‌شده درون `CatsController` تنظیم می‌کند.

برای ایجاد یک Filter به‌صورت Global-scoped، به شکل زیر عمل کنید:

```typescript
@@filename(main)
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

> warning **هشدار** Method `useGlobalFilters()` برای Gatewayها یا برنامه‌های Hybrid هیچ‌گونه Filter تنظیم نمی‌کند.

Filterهای Global-scoped در کل برنامه، برای تمام Controllerها و همهٔ Route Handlerها استفاده می‌شوند. از نظر Dependency Injection، Filterهای سراسری که بیرون از هر Module ثبت می‌شوند (مانند مثال بالا با `useGlobalFilters()`) نمی‌توانند وابستگی‌ها را تزریق کنند، زیرا این ثبت خارج از Context هرگونه Module انجام می‌شود. برای حل این مسئله، می‌توانید یک Filter به‌صورت Global-scoped را با استفاده از ساختار زیر **مستقیماً از درون هر Module** ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}
```

> info **نکته** هنگامی که از این رویکرد برای انجام Dependency Injection در Filter استفاده می‌کنید، صرف‌نظر از اینکه این ساختار در کدام Module به کار رفته باشد، Filter در عمل سراسری خواهد بود. آن را در همان Module ثبت کنید که Filter (`HttpExceptionFilter` در مثال بالا) در آن تعریف شده است. همچنین `useClass` تنها راه ثبت یک Provider سفارشی نیست. در بخش [Providerهای سفارشی](/fundamentals/custom-providers) بیشتر بخوانید.

> info **نکته** Exceptionهای پرتاب‌شده از [Middleware](/middleware#error-handling) نیز توسط لایهٔ Exceptionها پردازش می‌شوند. از آنجا که Middleware پیش از انتخاب Route Handler اجرا می‌شود، تنها Exception Filterهای **سراسری** اعمال می‌شوند (`app.useGlobalFilters()` یا `APP_FILTER`). اتصال‌های `@UseFilters()` در سطح Method-scoped و Controller-scoped فراخوانی نمی‌شوند.

با این تکنیک می‌توانید هر تعداد Filter که نیاز دارید ثبت کنید؛ کافی است هر کدام را به آرایهٔ `providers` بیفزایید.

#### دریافت همهٔ Exceptionها

برای دریافت **هرگونه** Exception مدیریت‌نشده، صرف‌نظر از نوع آن، فهرست پارامترهای Decorator `@Catch()` را خالی بگذارید؛ یعنی `@Catch()`.

> warning **هشدار** منظور از «هرگونه Exception مدیریت‌نشده» در اینجا، هرگونه Exception است که از زنجیرهٔ Handlerهای یک Request به بیرون منتشر شود: شامل Middleware، Guardها، Interceptorها، Pipeها و خود Route Handler. لایهٔ Exceptionها این فراخوانی را Wrap می‌کند و بنابراین تنها خطاهایی را می‌بیند که از همین مسیر به عقب بازمی‌گردند. یک Catch-all Filter جایگزینی برای `process.on('uncaughtException')` و `process.on('unhandledRejection')` **نیست**. خطایی که از درون Callback مربوط به `setTimeout`، از Listener رویدادی که بیرون از Handler منتشر شده، یا از یک Promise که هرگز await نشده است پرتاب شود، از Request آغازکنندهٔ خود خارج شده است و بنابراین هیچ‌یک از Filterها فراخوانی نمی‌شود. این خطاها همچنان باعث Crash کردن یا ناپایداری Process می‌شوند و همان‌طور که در [مستندات Node.js](https://nodejs.org/api/process.html#event-uncaughtexception) توضیح داده شده است، باید در سطح Process مدیریت شوند.

مثال زیر مستقل از Platform است: این کد به‌جای استفادهٔ مستقیم از اشیای اختصاصی Platform یعنی `Request` و `Response`، پاسخ را از طریق [HTTP Adapter](./faq/http-adapter) ارسال می‌کند و بنابراین همین Filter هم با Express و هم با Fastify کار می‌کند.

```typescript
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    // In certain situations `httpAdapter` might not be available in the
    // constructor, so resolve it here.
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();

    const httpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const responseBody = {
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
    };

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
```

> warning **هشدار** هنگام ترکیب یک Catch-everything Filter با یک Filter متصل به یک نوع Exception مشخص، **ابتدا** Catch-everything Filter را اعلان کنید تا Filter مشخص‌تر همچنان بتواند نوعی را که به آن متصل شده است مدیریت کند.

#### ارث‌بری

معمولاً Exception Filterهای کاملاً سفارشی و متناسب با نیازمندی‌های برنامهٔ خود ایجاد می‌کنید. با این حال، در برخی موارد ممکن است بخواهید **Exception Filter سراسری** داخلی را گسترش دهید و رفتار آن را تنها در شرایط خاصی Override کنید.

برای واگذاری پردازش Exception به Filter پایه، از `BaseExceptionFilter` ارث‌بری کنید و Method به‌ارث‌رسیدهٔ `catch()` را فراخوانی کنید.

```typescript
@@filename(all-exceptions.filter)
import { Catch, ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    super.catch(exception, host);
  }
}
@@switch
import { Catch } from '@nestjs/common';content/middlewares.md
خط 227
import { BaseExceptionFilter } from '@nestjs/core';

@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  catch(exception, host) {
    super.catch(exception, host);
  }
}
```

> warning **هشدار** Filterهای Method-scoped و Controller-scoped که از `BaseExceptionFilter` ارث‌بری می‌کنند، نباید با `new` نمونه‌سازی شوند. در عوض، اجازه دهید Framework آن‌ها را به‌طور خودکار نمونه‌سازی کند.

Filterهای سراسری **می‌توانند** به یکی از دو روش زیر، Filter پایه را گسترش دهند.

روش اول این است که هنگام نمونه‌سازی از Filter سراسری سفارشی، ارجاع `HttpAdapter` را به Constructor بدهید:

```typescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const { httpAdapter } = app.get(HttpAdapterHost);
  app.useGlobalFilters(new AllExceptionsFilter(httpAdapter));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

روش دوم این است که <a href="exception-filters#binding-filters">همان‌طور که پیش‌تر نشان داده شد</a>، Filter را با Token `APP_FILTER` ثبت کنید.
