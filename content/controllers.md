### Controllerها

Controllerها مسئول مدیریت **Request**های ورودی و ارسال **Response** به سمت Client هستند.

<figure><img class="illustrative-image" src="/assets/Controllers_1.png" /></figure>

هدف یک Controller، مدیریت Requestهای مشخصی برای برنامه است. سازوکار **Routing** تعیین می‌کند که کدام Controller هر Request را مدیریت کند. هر Controller اغلب چندین Route دارد و هر Route می‌تواند عملیات متفاوتی را انجام دهد.

برای ایجاد یک Controller پایه، از Classها و **Decorator**ها استفاده می‌کنید. Decoratorها Classها را به Metadata لازم پیوند می‌دهند و Nest از این اطلاعات برای ساخت نقشهٔ Routing استفاده می‌کند تا Requestها را به Controllerهای متناظرشان متصل کند.

> info **نکته** برای ایجاد یک CRUD Controller همراه با قابلیت داخلی [Validation](https://docs.nestjs.com/application/validation)، از [CRUD Generator](https://docs.nestjs.com/recipes/crud-generator#crud-generator) در CLI استفاده کنید: `nest g resource [name]`.

#### Routing

در مثال زیر از `@Controller()` استفاده شده است؛ این Decorator برای تعریف یک Controller پایه **الزامی** است و در اینجا یک پیشوند مسیر اختیاری به نام `cats` نیز می‌گیرد. تعیین پیشوند مسیر در `@Controller()` باعث دسته‌بندی Routeهای مرتبط می‌شود و کدهای تکراری را کاهش می‌دهد. برای نمونه، اگر بخواهید Routeهایی را که موجودیت‌های گربه را مدیریت می‌کنند زیر مسیر `/cats` دسته‌بندی کنید، کافی است پیشوند `cats` را در `@Controller()` مشخص کنید. به این ترتیب نیازی نیست آن بخش از مسیر را برای تک‌تک Routeهای موجود در فایل تکرار کنید.

```typescript
@@filename(cats.controller)
import { Controller, Get } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Get()
  findAll(): string {
    return 'This action returns all cats';
  }
}
@@switch
import { Controller, Get } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Get()
  findAll() {
    return 'This action returns all cats';
  }
}
```

> info **نکته** برای ایجاد یک Controller با استفاده از CLI، دستور `$ nest g controller [name]` را اجرا کنید.

قرار گرفتن `@Get()` (که یک Decorator برای HTTP Request Method است) پیش از Method تعریف‌شدهٔ `findAll()` به Nest اعلام می‌کند که یک Handler برای یک Endpoint مشخص بسازد. هر Endpoint با HTTP Request Method (در اینجا GET) و مسیر Route تعریف می‌شود. مسیر Route یک Handler از ترکیب پیشوند (اختیاری) تعریف‌شده برای Controller **و** هر مسیری که در Decorator آن Method مشخص شده باشد به دست می‌آید. از آنجا که در این مثال پیشوند `cats` روی Controller تنظیم شده و هیچ مسیری در Decorator خود Method قرار نگرفته است، Nest تمام Requestهای `GET /cats` را به این Handler نگاشت می‌کند.

اگر در Decorator این Method نیز مسیری مانند `@Get('breed')` مشخص می‌شد، Route حاصل `GET /cats/breed` می‌شد.

هنگامی که یک Request از نوع `GET /cats` دریافت می‌شود، Nest آن را به Method تعریف‌شدهٔ کاربر (`findAll()`) هدایت می‌کند. نام این Method دلخواه است: شما باید یک Method تعریف کنید تا Route به آن متصل شود، اما Nest هیچ اهمیت خاصی برای نام آن قائل نیست.

این Method مقدار Status Code برابر با 200 را همراه با Response متناظر (که در این مثال یک رشته است) برمی‌گرداند. برای توضیح علت این رفتار، ابتدا باید دو گزینهٔ **متفاوتی** را معرفی کنیم که Nest برای مدیریت و شکل‌دهی Responseها در اختیار می‌گذارد:

<table>
  <tr>
    <td>استاندارد (توصیه‌شده)</td>
    <td>
      در این روش داخلی، هنگامی که یک Route Handler یک Object یا Array در JavaScript برمی‌گرداند، آن مقدار <strong>به‌صورت خودکار</strong>
      به JSON Serialize می‌شود. اما زمانی که یک نوع دادهٔ Primitive در JavaScript (مانند <code>string</code>، <code>number</code> یا <code>boolean</code>) برمی‌گرداند، Nest همان مقدار را بدون تلاش برای Serialize کردن ارسال می‌کند. بنابراین مدیریت Response سرراست است: فقط مقدار را برگردانید تا Nest بقیهٔ کارها را انجام دهد.
      <br />
      <br /> مقدار <strong>Status Code</strong> در Response به‌صورت پیش‌فرض 200 است، به‌جز در Requestهای POST
      که از کد 201 استفاده می‌کنند. با افزودن <code>@HttpCode(...)</code>
      در سطح Handler می‌توانید این رفتار را تغییر دهید (به بخش <a href='controllers#status-code'>Status Code</a> مراجعه کنید).
    </td>
  </tr>
  <tr>
    <td>اختصاصی Library</td>
    <td>
      می‌توانید از <a href="https://expressjs.com/en/api.html#res" rel="nofollow" target="_blank">شیء Response</a> اختصاصی Library (مانند Express) استفاده کنید و آن را با <code>@Res()</code> در امضای Route Handler تزریق کنید (مانند <code>findAll(@Res() response)</code>). این رویکرد امکان استفاده از Methodهای بومی مدیریت Response در آن شیء را فراهم می‌کند. برای نمونه، در Express می‌توانید Responseها را با کدی مانند <code>response.status(200).send()</code> بسازید.
    </td>
  </tr>
</table>

> warning **هشدار** Nest تشخیص می‌دهد که چه زمانی یک Handler از `@Res()` یا `@Next()` استفاده کرده است؛ این موضوع نشان می‌دهد شما گزینهٔ اختصاصی Library را انتخاب کرده‌اید. اگر هر دو رویکرد هم‌زمان به کار بروند، رویکرد استاندارد برای آن Route **به‌طور خودکار غیرفعال می‌شود** و دیگر مطابق انتظار کار نمی‌کند. برای ترکیب این دو رویکرد (مثلاً زمانی که شیء Response را فقط برای تنظیم Cookieها یا Headerها تزریق می‌کنید و بقیهٔ کارها را به عهدهٔ Framework می‌گذارید)، گزینهٔ `passthrough` را در `@Res({{ '{' }} passthrough: true {{ '}' }})` برابر با `true` قرار دهید.

<app-banner-observe></app-banner-observe>

#### شیء Request

Handlerها اغلب به جزئیات **Request** ارسالی از سمت Client نیاز دارند. Nest دسترسی به [شیء Request](https://expressjs.com/en/api.html#req) در Platform زیربنایی (به‌صورت پیش‌فرض Express) را فراهم می‌کند. برای دسترسی به آن، `@Req()` را به امضای Handler اضافه کنید تا Nest شیء Request را تزریق کند.

```typescript
@@filename(cats.controller)
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';

@Controller('cats')
export class CatsController {
  @Get()
  findAll(@Req() request: Request): string {
    return 'This action returns all cats';
  }
}
@@switch
import { Controller, Bind, Get, Req } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Get()
  @Bind(Req())
  findAll(request) {
    return 'This action returns all cats';
  }
}
```

> info **نکته** برای بهره‌گیری از تعریف Typeهای `express` (مانند پارامتر `request: Request` در مثال بالا)، Package مربوط به `@types/express` را نصب کنید.

شیء Request نمایندهٔ درخواست HTTP است و Propertyهایی برای Query String، Route Parameterها، HTTP Headerها و Body دارد (به [مستندات Express](https://expressjs.com/en/api.html#req) مراجعه کنید). در بیشتر موارد نیازی نیست به‌صورت دستی به این Propertyها دسترسی پیدا کنید؛ به‌جای آن، از Decoratorهای اختصاصی مانند `@Body()` یا `@Query()` استفاده کنید که به‌صورت آماده در دسترس هستند. جدول زیر Decoratorهای ارائه‌شده و اشیای متناظرشان در Platform زیربنایی را نشان می‌دهد.

<table>
  <tbody>
    <tr>
      <td><code>@Request(), @Req()</code></td>
      <td><code>req</code></td></tr>
    <tr>
      <td><code>@Response(), @Res()</code><span class="table-code-asterisk">*</span></td>
      <td><code>res</code></td>
    </tr>
    <tr>
      <td><code>@Next()</code></td>
      <td><code>next</code></td>
    </tr>
    <tr>
      <td><code>@Session()</code></td>
      <td><code>req.session</code></td>
    </tr>
    <tr>
      <td><code>@Param(key?: string)</code></td>
      <td><code>req.params</code> / <code>req.params[key]</code></td>
    </tr>
    <tr>
      <td><code>@Body(key?: string)</code></td>
      <td><code>req.body</code> / <code>req.body[key]</code></td>
    </tr>
    <tr>
      <td><code>@Query(key?: string)</code></td>
      <td><code>req.query</code> / <code>req.query[key]</code></td>
    </tr>
    <tr>
      <td><code>@Headers(name?: string)</code></td>
      <td><code>req.headers</code> / <code>req.headers[name]</code></td>
    </tr>
    <tr>
      <td><code>@Cookies(name?: string)</code></td>
      <td>Cookieهای Request / مقدار Cookie با نام <code>name</code> (به <a routerLink="/techniques/cookies">Cookieها</a> مراجعه کنید)</td>
    </tr>
    <tr>
      <td><code>@SignedCookies(name?: string)</code></td>
      <td>Signed Cookieهای تأییدشده / مقدار Signed Cookie با نام <code>name</code></td>
    </tr>
    <tr>
      <td><code>@Ip()</code></td>
      <td><code>req.ip</code></td>
    </tr>
    <tr>
      <td><code>@HostParam()</code></td>
      <td><code>req.hosts</code></td>
    </tr>
  </tbody>
</table>

<sup>\* </sup>برای سازگاری با تعریف Typeها در Platformهای مختلف HTTP زیربنایی (مانند Express و Fastify)، Nest دو Decorator به نام‌های `@Res()` و `@Response()` ارائه می‌دهد. `@Res()` یک Alias برای `@Response()` است و هر دو مستقیماً شیء بومی `response` مربوط به Platform زیربنایی را در دسترس قرار می‌دهند. هنگام استفاده از آن‌ها، تعریف Typeهای مربوط به Library زیربنایی (مانند `@types/express`) را نیز نصب کنید تا بتوانید به‌طور کامل از قابلیت‌های Type بهره‌مند شوید. توجه داشته باشید که با تزریق `@Res()` یا `@Response()` در یک Route Handler، Nest برای آن Handler وارد **حالت اختصاصی Library** می‌شود و مسئولیت مدیریت Response بر عهدهٔ خودتان قرار می‌گیرد. در این وضعیت، باید با فراخوانی یک Method روی شیء `response` (مانند `res.json(...)` یا `res.send(...)`) پاسخ را ارسال کنید؛ در غیر این صورت Request بی‌پاسخ و معلق می‌ماند.

Decoratorهای `@Body()`، `@Query()`، `@Param()` و `@RawBody()` یک شیء تنظیمات دارای Propertyهای `schema` و `pipes` نیز می‌پذیرند. این قابلیت اجازه می‌دهد Schemaهای سازگار با [Standard Schema](https://standardschema.dev/) (مانند موارد ساخته‌شده با Zod، Valibot یا ArkType) را مستقیماً به Route Parameterها متصل کنید.

```typescript
@Post()
create(@Body({ schema: createCatSchema }) createCatDto: CreateCatDto) {
  return this.catsService.create(createCatDto);
}

@Get(':id')
findOne(@Param('id', { schema: z.coerce.number().int().positive() }) id: number) {
  return this.catsService.findOne(id);
}
```

این Decoratorها به‌تنهایی فقط Schema را به‌عنوان Metadata پیوست می‌کنند. برای اعتبارسنجی داده‌ها بر اساس آن، `StandardSchemaValidationPipe` داخلی یا یک Pipe سفارشی را ثبت کنید که `metadata.schema` را می‌خواند.

> info **نکته** برای یادگیری نحوهٔ ساخت Decoratorهای اختصاصی خودتان، فصل [Decoratorهای سفارشی Route](/custom-decorators) را ببینید.

#### Resourceها

پیش‌تر یک Endpoint برای دریافت Resource مربوط به گربه‌ها (**GET** Route) تعریف کردیم. معمولاً به یک Endpoint برای ایجاد رکوردهای جدید هم نیاز داریم. بیایید یک Handler برای **POST** اضافه کنیم:

```typescript
@@filename(cats.controller)
import { Controller, Get, Post } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Post()
  create(): string {
    return 'This action adds a new cat';
  }

  @Get()
  findAll(): string {
    return 'This action returns all cats';
  }
}
@@switch
import { Controller, Get, Post } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Post()
  create() {
    return 'This action adds a new cat';
  }

  @Get()
  findAll() {
    return 'This action returns all cats';
  }
}
```

Nest برای تمام HTTP Methodهای استاندارد، Decorator فراهم کرده است: `@Get()`، `@Post()`، `@Put()`، `@Delete()`، `@Patch()`، `@Options()`، `@Head()` و `@QueryMethod()`. مورد آخر به HTTP Method با نام `QUERY` نگاشت می‌شود و برای جلوگیری از تداخل نام با `@Query()` (که یک Parameter Decorator است)، به شکل `QueryMethod` نام‌گذاری شده است. علاوه بر این، `@All()` یک Endpoint تعریف می‌کند که همهٔ این Methodها را مدیریت می‌کند.

#### Wildcardهای Route

Nest از Routeهای مبتنی بر الگو نیز پشتیبانی می‌کند. برای مثال، علامت ستاره (`*`) در انتهای یک مسیر به‌عنوان Wildcard عمل می‌کند و با هر ترکیبی از کاراکترها مطابقت می‌یابد. در مثال زیر، Method تعریف‌شدهٔ `findAll()` برای هر Route که با `abcd/` شروع شود اجرا خواهد شد، صرف‌نظر از اینکه چند کاراکتر پس از آن بیاید.

```typescript
@Get('abcd/*')
findAll() {
  return 'This route uses a wildcard';
}
```

مسیر `'abcd/*'` با `abcd/`، `abcd/123`، `abcd/abc` و موارد مشابه مطابقت دارد. در مسیرهای مبتنی بر رشته، خط تیره (`-`) و نقطه (`.`) به‌صورت کاراکترهای عادی تفسیر می‌شوند.

این رویکرد با Express، Fastify و Node Adapter کار می‌کند. با این حال، Express v5 قوانین Routing خود را سخت‌گیرانه‌تر کرده است: در Express خالص، برای کار کردن Route باید Wildcard دارای نام باشد (مانند `abcd/{{ '{' }}*splat&#125;` که در آن `splat` یک نام دلخواه برای پارامتر Wildcard است و معنای ویژه‌ای ندارد). از آنجا که Nest یک لایهٔ سازگاری برای Express فراهم می‌کند، همچنان می‌توانید از علامت ستارهٔ بدون نام (`*`) به‌عنوان Wildcard استفاده کنید.

اما برای ستاره‌هایی که در **میانهٔ یک Route** قرار می‌گیرند، Express نیازمند Wildcardهای نام‌گذاری‌شده است (مانند `ab{{ '{' }}*splat&#125;cd`)، در حالی که Fastify اصلاً از آن‌ها پشتیبانی نمی‌کند. Node Adapter نیز از همان Syntax مربوط به Express پیروی می‌کند.

#### تداخل Routeها و ترتیب Resolve شدن آن‌ها

Nest همهٔ Routeها را به ترتیب تعریف شدنشان ثبت می‌کند. در نتیجه، روی Adapterهایی که به ترتیب ثبت حساس هستند (مانند Adapter پیش‌فرض Express)، یک Route پارامتریک می‌تواند بدون هیچ هشداری یک Route مشخص‌تر را Shadow کند:

```typescript
@Controller('users')
export class UsersController {
  @Get(':id')
  findOne() {}

  @Get('me') // never reached: `:id` matches "me" first
  findMe() {}
}
```

چنین خطایی به‌سادگی از چشم دور می‌ماند: برنامه بدون هیچ هشداری راه‌اندازی می‌شود و مشکل تنها در Runtime آشکار می‌شود؛ یعنی زمانی که یک Request به Handler اشتباه تحویل داده می‌شود. استفاده از Pipeهایی مانند `ParseIntPipe` هم در اینجا کمکی نمی‌کند، زیرا سازوکار Routing، Handler را *پیش از* اجرای هرگونه Pipe انتخاب می‌کند.

NestJS v12 دو Property اختیاری به `NestApplicationOptions` اضافه کرده است که از بروز این مشکل جلوگیری می‌کنند. مقدار پیش‌فرض هر دو مورد همان رفتار قبلی است؛ بنابراین برنامه‌های موجود تا زمانی که این تنظیمات را تغییر ندهید، تحت تأثیر قرار نمی‌گیرند.

گزینهٔ **`routeConflictPolicy`** عیب‌یابی در زمان Bootstrap را فعال می‌کند. این گزینه برای هر نوع تداخل، یکی از سطوح شدت `'off'` (مقدار پیش‌فرض)، `'warn'` یا `'error'` را می‌پذیرد:

```typescript
const app = await NestFactory.create(AppModule, {
  routeConflictPolicy: { duplicate: 'error', shadow: 'warn' },
});
```

<table>
  <tr>
    <td><code>duplicate</code></td>
    <td>دو Route دارای Method، مسیر، Host و نسخهٔ کاملاً یکسانی هستند.</td>
  </tr>
  <tr>
    <td><code>shadow</code></td>
    <td>دو الگوی Route می‌توانند با یک Request واحد مطابقت پیدا کنند (مانند <code>/users/me</code> و <code>/users/:id</code>).</td>
  </tr>
</table>

با انتخاب `'error'`، تمام جفت‌های متداخل در یک `RouteConflictException` واحد تجمیع می‌شوند و این Exception هنگام مقداردهی اولیهٔ برنامه (در `app.init()`، یا در `app.listen()` اگر `init()` را صریحاً فراخوانی نکنید) پرتاب می‌شود. به این ترتیب، همهٔ تداخل‌ها را یکجا می‌بینید و مجبور نیستید در هر بار راه‌اندازی مجدد فقط یکی از آن‌ها را کشف کنید.

گزینهٔ **`routeResolutionStrategy`** ترتیب ثبت Routeها را کنترل می‌کند. قرار دادن آن روی `'specificity'` باعث می‌شود ابتدا دقیق‌ترین Routeها ثبت شوند (بخش‌های ثابت بر بخش‌های پارامتریک تقدم دارند و بخش‌های پارامتریک نیز بر Wildcardها تقدم دارند)؛ در نتیجه، مثال بالا صرف‌نظر از ترتیب تعریف در کد به‌درستی کار می‌کند:

```typescript
const app = await NestFactory.create(AppModule, {
  routeResolutionStrategy: 'specificity',
});
```

مقدار پیش‌فرض `'declaration'` است که همان رفتار پیشین را حفظ می‌کند.

> info **نکته** به‌جز سیاست `duplicate`، این گزینه‌ها تنها روی Adapterهایی اهمیت دارند که ترتیب ثبت در آن‌ها بر تطبیق مسیر اثر می‌گذارد. `ExpressAdapter` به ترتیب ثبت حساس است، اما `FastifyAdapter` و `NodeAdapter` چنین نیستند، زیرا Router داخلی آن‌ها از قبل Routeها را بر پایهٔ میزان دقیق بودن رتبه‌بندی می‌کند. روی این دو Adapter، مرتب‌سازی با `'specificity'` اثری ندارد و سیاست `shadow` فقط Routeهایی را گزارش می‌کند که تنها در نام پارامتر با هم تفاوت دارند (مانند `/users/:id` و `/users/:username`)؛ در حالی که سیاست `duplicate` روی هر سه Adapter اعمال می‌شود. Typeهای `RouteConflictPolicy`، `RouteConflictPolicyLevel` و `RouteResolutionStrategy` از `@nestjs/common` Export شده‌اند.

#### Status Code

همان‌طور که اشاره شد، **Status Code** پیش‌فرض برای Response برابر با **200** است، مگر برای Requestهای POST که مقدار پیش‌فرض آن‌ها **201** است. می‌توانید این رفتار را با استفاده از `@HttpCode(...)` در سطح Handler تغییر دهید.

```typescript
@Post()
@HttpCode(204)
create() {
  return 'This action adds a new cat';
}
```

> info **نکته** `HttpCode` را از `@nestjs/common` به برنامه Import کنید.

در بسیاری از مواقع، Status Code ثابت نیست و به عوامل مختلفی بستگی دارد. در چنین حالتی، از شیء **Response** اختصاصی Library (تزریق‌شده با `@Res()`) استفاده کنید یا در صورت بروز خطا، یک Exception پرتاب کنید.

#### Headerهای Response

برای تنظیم یک Response Header سفارشی، از `@Header()` یا شیء Response اختصاصی Library استفاده کنید (و مستقیماً `res.header()` را فراخوانی کنید).

```typescript
@Post()
@Header('Cache-Control', 'no-store')
create() {
  return 'This action adds a new cat';
}
```

> info **نکته** `Header` را از `@nestjs/common` به برنامه Import کنید.

#### Redirection

برای Redirect کردن یک Response به یک URL مشخص، می‌توانید از `@Redirect()` یا شیء Response اختصاصی Library استفاده کنید (و مستقیماً `res.redirect()` را فراخوانی کنید).

`@Redirect()` دو آرگومان اختیاری `url` و `statusCode` می‌گیرد. در صورت مشخص نکردن `statusCode`، مقدار پیش‌فرض آن `302` (`Found`) خواهد بود.

```typescript
@Get()
@Redirect('https://nestjs.com', 301)
```

> info **نکته** برای تعیین پویای HTTP Status Code یا URL مقصد Redirect، یک شیء برگردانید که از Interface مربوط به `HttpRedirectResponse` (که از `@nestjs/common` Export شده است) پیروی کند.

مقادیر بازگشتی بر هر آرگومانی که به `@Redirect()` داده شده باشد مقدم هستند و آن را بازنویسی می‌کنند. برای مثال:

```typescript
@@filename()
@Get('docs')
@Redirect('https://docs.nestjs.com', 302)
getDocs(@Query('version') version) {
  if (version && version === '5') {
    return { url: 'https://docs.nestjs.com/v5/' };
  }
}
@@switch
@Get('docs')
@Redirect('https://docs.nestjs.com', 302)
@Bind(Query('version'))
getDocs(version) {
  if (version && version === '5') {
    return { url: 'https://docs.nestjs.com/v5/' };
  }
}
```

#### Route Parameterها

زمانی که باید **داده‌های پویا** را به‌عنوان بخشی از Request بپذیرید (مثلاً `GET /cats/1` برای دریافت گربه با شناسهٔ `1`)، Routeهای دارای مسیر ثابت کارساز نیستند. برای تعریف یک Route دارای پارامتر، **Token**های Route Parameter را به مسیر اضافه کنید تا مقادیر پویا از URL استخراج شوند؛ همان‌طور که در `@Get()` در مثال زیر دیده می‌شود. سپس می‌توانید با افزودن `@Param()` به‌عنوان Decorator به امضای Method، به این Route Parameterها دسترسی پیدا کنید.

> info **نکته** Routeهای دارای پارامتر را پس از مسیرهای ثابت تعریف کنید تا مسیر پارامتریک، ترافیک مربوط به مسیر ثابت را زودتر جذب نکند. برای آشنایی با گزینه‌هایی که این تداخل را در زمان Bootstrap تشخیص می‌دهند یا به‌طور خودکار حل می‌کنند، بخش [تداخل Routeها و ترتیب Resolve شدن آن‌ها](/controllers#route-conflicts-and-resolution-order) را ببینید.

```typescript
@@filename()
@Get(':id')
findOne(@Param() params: any): string {
  console.log(params.id);
  return `This action returns a #${params.id} cat`;
}
@@switch
@Get(':id')
@Bind(Param())
findOne(params) {
  console.log(params.id);
  return `This action returns a #${params.id} cat`;
}
```

در این کد، `@Param()` روی یکی از پارامترهای Method (`params` در مثال بالا) قرار می‌گیرد و **Route** Parameterها را در قالب Propertyهای همان پارامتر در داخل Method در دسترس می‌گذارد. همان‌طور که در کد مشخص است، می‌توانید به پارامتر `id` به شکل `params.id` دسترسی داشته باشید. در روشی دیگر، می‌توانید یک Token پارامتر مشخص را به این Decorator بدهید و در بدنهٔ Method مستقیماً با نام متغیر به آن Route Parameter ارجاع دهید.

> info **نکته** `Param` را از `@nestjs/common` به برنامه Import کنید.

```typescript
@@filename()
@Get(':id')
findOne(@Param('id') id: string): string {
  return `This action returns a #${id} cat`;
}
@@switch
@Get(':id')
@Bind(Param('id'))
findOne(id) {
  return `This action returns a #${id} cat`;
}
```

#### Sub-domain Routing

Decorator مربوط به `@Controller()` می‌تواند یک گزینهٔ `host` بگیرد تا شرط کند که HTTP Host در Requestهای ورودی با مقدار مشخصی مطابقت داشته باشد.

```typescript
@@filename(admin.controller)
@Controller({ host: 'admin.example.com' })
export class AdminController {
  @Get()
  index(): string {
    return 'Admin page';
  }
}
@@switch
@Controller({ host: 'admin.example.com' })
export class AdminController {
  @Get()
  index() {
    return 'Admin page';
  }
}
```

> warning **هشدار** از آنجا که **Fastify** از Routerهای تودرتو پشتیبانی نمی‌کند، در صورت استفاده از Sub-domain Routing باید از Adapter پیش‌فرض Express یا از Node Adapter استفاده کنید.

همانند `path` در یک Route، گزینهٔ `host` هم می‌تواند با استفاده از Tokenها مقدار پویای قرارگرفته در آن موقعیت از نام Host را استخراج کند؛ مشابه Token مربوط به Host Parameter که در `@Controller()` در مثال زیر آمده است. برای دسترسی به Host Parameterهایی که به این شکل تعریف شده‌اند، `@HostParam()` را به امضای Method اضافه کنید.

```typescript
@@filename(account.controller)
@Controller({ host: ':account.example.com' })
export class AccountController {
  @Get()
  getInfo(@HostParam('account') account: string) {
    return account;
  }
}
@@switch
@Controller({ host: ':account.example.com' })
export class AccountController {
  @Get()
  @Bind(HostParam('account'))
  getInfo(account) {
    return account;
  }
}
```

#### اشتراک‌گذاری State

توسعه‌دهندگانی که از سایر زبان‌های برنامه‌نویسی می‌آیند ممکن است با شنیدن این نکته شگفت‌زده شوند که در Nest تقریباً همه‌چیز میان Requestهای ورودی به اشتراک گذاشته می‌شود. این شامل منابعی مانند Connection Pool پایگاه داده، Serviceهای Singleton دارای State سراسری و موارد دیگر است. Node.js از مدل Multi-threaded و Stateless برای چرخهٔ Request/Response (مدلی که در آن هر Request توسط یک Thread جداگانه پردازش می‌شود) پیروی نمی‌کند. در نتیجه، استفاده از Instanceهای Singleton در برنامهٔ Nest کاملاً **ایمن** است.

با این حال، در برخی موارد خاص ممکن است طول عمر وابسته به هر Request برای Controllerها موردنیاز باشد؛ مثلاً برای Cache کردن در سطح هر Request در برنامه‌های GraphQL، رهگیری Requestها یا Multi-tenancy. برای آشنایی با نحوهٔ کنترل این رفتار، فصل [Injection Scopeها](/fundamentals/injection-scopes) را ببینید.

#### اجرای Asynchronous

JavaScript مدرن تکیهٔ فراوانی بر مدیریت **Asynchronous** داده‌ها دارد و Nest نیز به‌طور کامل از توابع `async` پشتیبانی می‌کند. هر تابع `async` همواره یک `Promise` برمی‌گرداند؛ بنابراین یک Route Handler می‌تواند مقداری معوق را برگرداند که Nest به‌صورت خودکار آن را Resolve می‌کند:

```typescript
@@filename(cats.controller)
@Get()
async findAll(): Promise<any[]> {
  return [];
}
@@switch
@Get()
async findAll() {
  return [];
}
```

همچنین Route Handlerها می‌توانند [Streamهای Observable](https://rxjs.dev/guide/observable) در RxJS را برگردانند. Nest به‌طور داخلی روی Stream موردنظر Subscribe می‌کند و پس از پایان یافتن Stream، آخرین مقداری را که Emit شده است Resolve می‌کند.

```typescript
@@filename(cats.controller)
@Get()
findAll(): Observable<any[]> {
  return of([]);
}
@@switch
@Get()
findAll() {
  return of([]);
}
```

هر دو رویکرد معتبر هستند؛ رویکردی را انتخاب کنید که بیشترین تناسب را با نیازهای شما دارد.

#### Payloadهای Request

Route Handler مربوط به POST در مثال پیشین هیچ پارامتری از سمت Client نمی‌پذیرفت. بیایید با افزودن `@Body()` این مورد را کامل کنیم.

پیش از ادامه (در صورتی که از TypeScript استفاده می‌کنید)، باید Schema مربوط به **DTO** (مخفف Data Transfer Object) را تعریف کنیم. DTO یک شیء است که قالب داده‌های ارسالی در شبکه را مشخص می‌کند. می‌توان Schema مربوط به DTO را با استفاده از Interfaceهای **TypeScript** یا Classهای ساده تعریف کرد، اما استفاده از **Classها** گزینهٔ توصیه‌شده است. Classها بخشی از استاندارد ES6 در JavaScript هستند و به همین دلیل در کد JavaScript پس از Compile به‌عنوان موجودیت‌های واقعی حفظ می‌شوند. در مقابل، Interfaceهای TypeScript در فرایند Transpilation حذف می‌شوند و Nest نمی‌تواند در Runtime به آن‌ها دسترسی داشته باشد. این تفاوت از آن جهت اهمیت دارد که قابلیت‌هایی مانند **Pipeها** نیازمند دسترسی به Metatype متغیرها در Runtime هستند و این امکان تنها با Classها فراهم می‌شود.

یک Class به نام `CreateCatDto` ایجاد کنید:

```typescript
@@filename(create-cat.dto)
export class CreateCatDto {
  name: string;
  age: number;
  breed: string;
}
```

این Class سه Property پایه دارد. اکنون می‌توانیم از این DTO جدید در داخل `CatsController` استفاده کنیم:

```typescript
@@filename(cats.controller)
@Post()
async create(@Body() createCatDto: CreateCatDto) {
  return 'This action adds a new cat';
}
@@switch
@Post()
@Bind(Body())
async create(createCatDto) {
  return 'This action adds a new cat';
}
```

> info **نکته** `ValidationPipe` می‌تواند Propertyهایی را که Route Handler نباید دریافت کند فیلتر کند. کافی است Propertyهای مجاز را در Whitelist قرار دهید تا هر Property خارج از Whitelist به‌طور خودکار از شیء نهایی حذف شود. در مثال `CreateCatDto`، این Whitelist شامل سه Property به نام‌های `name`، `age` و `breed` است. جزئیات بیشتر را در بخش [حذف Propertyهای اضافی](https://docs.nestjs.com/application/validation#stripping-properties) بخوانید.

#### Query Parameterها

برای استخراج Query Parameterها از Requestهای ورودی، از Decorator مربوط به `@Query()` استفاده کنید.

یک Route را در نظر بگیرید که فهرستی از گربه‌ها را بر پایهٔ Query Parameterهایی مانند `age` و `breed` فیلتر می‌کند. ابتدا Query Parameterها را در `CatsController` تعریف کنید:

```typescript
@@filename(cats.controller)
@Get()
async findAll(@Query('age') age: number, @Query('breed') breed: string) {
  return `This action returns all cats filtered by age: ${age} and breed: ${breed}`;
}
@@switch
@Get()
@Bind(Query('age'), Query('breed'))
async findAll(age, breed) {
  return `This action returns all cats filtered by age: ${age} and breed: ${breed}`;
}
```

در این مثال، Decorator مربوط به `@Query()` مقادیر `age` و `breed` را از Query String استخراج می‌کند. برای نمونه، ارسال یک Request به مسیر زیر:

```plaintext
GET /cats?age=2&breed=Persian
```

باعث می‌شود مقدار `age` برابر با `'2'` و مقدار `breed` برابر با `'Persian'` شود. مقادیر Query Parameter به‌صورت رشته دریافت می‌شوند و نوشتن Type Annotation به شکل `number` به‌تنهایی آن‌ها را به عدد تبدیل نمی‌کند. برای دریافت مقدار عددی، یک Pipe مانند `ParseIntPipe` را اعمال کنید (به فصل [Pipeها](/pipes) مراجعه کنید).

اگر برنامهٔ شما باید Query Parameterهای پیچیده‌تری مانند اشیای تودرتو یا آرایه‌ها را پردازش کند:

```plaintext
?filter[where][name]=John&filter[where][age]=30
?item[]=1&item[]=2
```

HTTP Adapter خود (Express، Fastify یا Node) را طوری پیکربندی کنید که از یک Query Parser مناسب استفاده کند. در Express، از Parser نوع `extended` استفاده کنید که از اشیای Query پیچیده پشتیبانی می‌کند:

```typescript
@@filename(main)
const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.set('query parser', 'extended');
@@switch
const app = await NestFactory.create(AppModule);
app.set('query parser', 'extended');
```

در Fastify، از گزینهٔ `querystringParser` در تنظیمات Router استفاده کنید:

```typescript
@@filename(main)
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter({
    routerOptions: {
      querystringParser: (str) => qs.parse(str),
    },
  }),
);
@@switch
const app = await NestFactory.create(
  AppModule,
  new FastifyAdapter({
    routerOptions: {
      querystringParser: (str) => qs.parse(str),
    },
  }),
);
```

Node Adapter نیز گزینهٔ `querystringParser` را مستقیماً می‌پذیرد:

```typescript
@@filename(main)
const app = await NestFactory.create<NestNodeApplication>(
  AppModule,
  new NodeAdapter({
    querystringParser: (str) => qs.parse(str),
  }),
);
@@switch
const app = await NestFactory.create(
  AppModule,
  new NodeAdapter({
    querystringParser: (str) => qs.parse(str),
  }),
);
```

> info **نکته** `qs` یک Query String Parser است که از ساختارهای تودرتو و آرایه‌ها پشتیبانی می‌کند. آن را با دستور `npm install qs` نصب کنید.

#### مدیریت خطاها

مبحث مدیریت خطاها (یعنی کار با Exceptionها) در فصل [Exception Filterها](/exception-filters) پوشش داده شده است.

#### پایش Routeها در محیط Production

یک Controller که روی سیستم شما بی‌نقص کار می‌کند، ممکن است زیر بار ترافیک واقعی رفتار کاملاً متفاوتی نشان دهد. در محیط Production، پرسش اصلی هرگز این نیست که «آیا این Route کار می‌کند؟»، بلکه این است که «چرا زمان پاسخ‌دهی `GET /cats/:id` پس از استقرار روز سه‌شنبه از 40 ms به 900 ms رسید، و آیا این مشکل برای تمام Requestها رخ می‌دهد یا تنها مربوط به یک Tenant خاص است؟»

Route Handlerها واحد طبیعی برای پاسخ دادن به این پرسش هستند و [NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') دقیقاً در سطح همین واحد گزارش می‌دهد. از آنجا که SDK مربوط به `@nestjs/observe` به‌جای پوشش دادن لایهٔ بیرونی HTTP Server مستقیماً به Lifecycle مربوط به Request در خود Nest متصل می‌شود، هر اندازه‌گیری با همان الگوی Route که تعریف کرده‌اید برچسب‌گذاری می‌شود (`GET /cats/:id`، نه 10,000 آدرس URL مجزا). در نتیجه، هر Route تنها یک سطر است که می‌توانید آن را مرتب‌سازی کنید، روی نمودار ببرید و برایش هشدار تنظیم کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  instrument: ObserveInstrument,
});
```

این تنظیم در کنار Import کردن `ObserveModule.forRoot()` در Root Module، تمام کاری است که برای یکپارچه‌سازی لازم دارید. از آنجا به بعد، پیدا کردن علت کندی یک Route تنها سه کلیک فاصله دارد: فهرست Routeها را بر اساس p95 مرتب کنید؛ عملیات موردنظر را باز کنید تا ببینید افت کارایی ثابت است یا جهشی و آیا هم‌زمان با انتشار نسخهٔ جدیدی آغاز شده است یا خیر؛ سپس یکی از اجراهای کند را باز کنید و نمودار Waterfall آن را بخوانید تا مشخص شود کدام Controller، کدام Method از Service یا کدام Query زمان را به خود اختصاص داده است. زمان صرف‌شده به تفکیک هر **Class و Method** و با کسر زمان سپری‌شده در حالت انتظار محاسبه می‌شود؛ بنابراین حالتی که `CatsService.findOne()` مدت 800 ms را صرف اجرای کدهای داخلی خودش می‌کند، بلافاصله از حالتی که `CatsService.findOne()` به مدت 800 ms منتظر پاسخ پایگاه داده می‌ماند قابل تشخیص است.

برای راه‌اندازی به فصل [Observability](/observability/overview) و برای مشاهدهٔ روند کامل پیگیری از یک هشدار تا یک Request مشخص، به بخش [Dashboard](/observability/dashboard) مراجعه کنید.

#### نمونهٔ کامل یک Resource

مثال زیر از چندین Decorator موجود برای ساخت یک Controller پایه بهره می‌گیرد. این Controller چند Method را برای دسترسی به داده‌های داخلی و تغییر آن‌ها در دسترس قرار می‌دهد.

```typescript
@@filename(cats.controller)
import { Controller, Get, Query, Post, Body, Put, Param, Delete } from '@nestjs/common';
import { CreateCatDto, UpdateCatDto, ListAllEntities } from './dto.js';

@Controller('cats')
export class CatsController {
  @Post()
  create(@Body() createCatDto: CreateCatDto) {
    return 'This action adds a new cat';
  }

  @Get()
  findAll(@Query() query: ListAllEntities) {
    return `This action returns all cats (limit: ${query.limit} items)`;
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return `This action returns a #${id} cat`;
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateCatDto: UpdateCatDto) {
    return `This action updates a #${id} cat`;
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return `This action removes a #${id} cat`;
  }
}
@@switch
import { Controller, Get, Query, Post, Body, Put, Param, Delete, Bind } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Post()
  @Bind(Body())
  create(createCatDto) {
    return 'This action adds a new cat';
  }

  @Get()
  @Bind(Query())
  findAll(query) {
    return `This action returns all cats (limit: ${query.limit} items)`;
  }

  @Get(':id')
  @Bind(Param('id'))
  findOne(id) {
    return `This action returns a #${id} cat`;
  }

  @Put(':id')
  @Bind(Param('id'), Body())
  update(id, updateCatDto) {
    return `This action updates a #${id} cat`;
  }

  @Delete(':id')
  @Bind(Param('id'))
  remove(id) {
    return `This action removes a #${id} cat`;
  }
}
```

> info **نکته** Nest CLI یک Generator (یا Schematic) ارائه می‌دهد که **تمام کدهای Boilerplate** را به‌صورت خودکار تولید می‌کند تا نیازی به نوشتن دستی آن‌ها نداشته باشید. جزئیات بیشتر را در راهنمای [CRUD Generator](/recipes/crud-generator) بخوانید.

#### راه‌اندازی

حتی پس از تعریف کامل `CatsController`، Nest هنوز از وجود آن باخبر نیست و یک Instance از این Class ایجاد نمی‌کند.

Controllerها همیشه باید متعلق به یک Module باشند؛ به همین دلیل آرایهٔ `controllers` را درون `@Module()` قرار می‌دهیم. از آنجا که تا اینجا به‌جز Root Module یعنی `AppModule` هیچ Module دیگری تعریف نکرده‌ایم، از همان برای ثبت `CatsController` استفاده می‌کنیم:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { CatsController } from './cats/cats.controller.js';

@Module({
  controllers: [CatsController],
})
export class AppModule {}
```

با پیوست شدن این Metadata به Class این Module از طریق `@Module()`، اکنون Nest می‌تواند تشخیص دهد کدام Controllerها باید Mount شوند.

#### رویکرد اختصاصی Library

تا اینجا روش استاندارد Nest برای مدیریت Responseها را بررسی کردیم. راه جایگزین، استفاده از [شیء Response](https://expressjs.com/en/api.html#res) اختصاصی Library است که با Decorator مربوط به `@Res()` تزریق می‌شود. برای نمایش تفاوت‌ها، بیایید `CatsController` را به شکل زیر بازنویسی کنیم:

```typescript
@@filename()
import { Controller, Get, Post, Res, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';

@Controller('cats')
export class CatsController {
  @Post()
  create(@Res() res: Response) {
    res.status(HttpStatus.CREATED).send();
  }

  @Get()
  findAll(@Res() res: Response) {
    res.status(HttpStatus.OK).json([]);
  }
}
@@switch
import { Controller, Get, Post, Bind, Res, HttpStatus } from '@nestjs/common';

@Controller('cats')
export class CatsController {
  @Post()
  @Bind(Res())
  create(res) {
    res.status(HttpStatus.CREATED).send();
  }

  @Get()
  @Bind(Res())
  findAll(res) {
    res.status(HttpStatus.OK).json([]);
  }
}
```

این رویکرد با دادن کنترل کامل روی شیء Response (مانند دست‌کاری Headerها و دسترسی به امکانات اختصاصی Library)، انعطاف‌پذیری بیشتری فراهم می‌کند؛ اما باید با احتیاط از آن استفاده کرد. این روش معمولاً خوانایی کمتری دارد و با معایبی همراه است. مهم‌ترین عیب آن وابسته شدن کد شما به Platform است، زیرا Libraryهای زیربنایی مختلف ممکن است APIهای متفاوتی روی شیء Response داشته باشند. همچنین تست‌نویسی را دشوارتر می‌کند؛ زیرا در کنار سایر موارد، باید شیء Response را هم Mock کنید.

علاوه بر این، در این رویکرد سازگاری با قابلیت‌های Nest که به مدیریت استاندارد Response متکی هستند (مانند Interceptorها و Decoratorهای `@HttpCode()` / `@Header()`) از دست می‌رود. برای برطرف کردن این محدودیت، گزینهٔ `passthrough` را فعال کنید:

```typescript
@@filename()
@Get()
findAll(@Res({ passthrough: true }) res: Response) {
  res.status(HttpStatus.OK);
  return [];
}
@@switch
@Get()
@Bind(Res({ passthrough: true }))
findAll(res) {
  res.status(HttpStatus.OK);
  return [];
}
```

به این ترتیب، می‌توانید با شیء Response بومی تعامل داشته باشید (برای مثال، بر اساس شرایط خاصی Cookieها یا Headerها را تنظیم کنید) و بقیهٔ فرایند را به عهدهٔ Framework بگذارید.
