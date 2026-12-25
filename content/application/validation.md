### اعتبارسنجی

هر داده‌ای را که یک برنامهٔ وب دریافت می‌کند، پیش از انجام هر عملی روی آن اعتبارسنجی کنید. Nest چند Pipe فراهم کرده است که Requestهای ورودی را به‌صورت خودکار اعتبارسنجی می‌کنند:

- `ValidationPipe` Classهایی را که قواعد [class-validator](https://github.com/typestack/class-validator) به‌صورت Decorator روی آن‌ها اعمال شده است اعتبارسنجی می‌کند.
- `StandardSchemaValidationPipe` Schemaهای نوشته‌شده با [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/)، [ArkType](https://arktype.io/) یا هر کتابخانه دیگری را که با [Standard Schema](https://standardschema.dev/) سازگار است اعتبارسنجی می‌کند.
- `ParseIntPipe`، `ParseBoolPipe`، `ParseArrayPipe` و `ParseUUIDPipe` مقادیر منفرد را اعتبارسنجی و تبدیل می‌کنند.

#### مرور کلی

فصل [Pipeها](/pipes) نحوهٔ عملکرد Pipeها و روش اتصال آن‌ها به پارامترها، Route Handlerها، Controllerها یا کل برنامه را توضیح می‌دهد. این فصل بر پایهٔ آن بنا شده است و کاربرد عملی دو Validation Pipe را پوشش می‌دهد.

تفاوت این دو Pipe در محل قرارگیری قواعد اعتبارسنجی است:

- در `ValidationPipe`، قواعد به‌صورت Decorator روی یک **DTO کلاس** تعریف می‌شوند و همان کلاس نیز نوع TypeScript پارامتر است. این رویکرد با ابزارهای [Mapped Types](#mapped-types) و Plugin مربوط به Swagger CLI یکپارچه می‌شود.
- در `StandardSchemaValidationPipe`، قواعد یک **شیء Schema** هستند و نوع TypeScript پارامتر از روی Schema استنتاج می‌شود. Schemaها با متد‌های کتابخانه خود ترکیب می‌شوند و هیچ کلاس یا Reflection Metadata در کار نیست.

هر دو Pipe را می‌توان هم‌زمان ثبت کرد. `ValidationPipe` فقط پارامترهایی را اعتبارسنجی می‌کند که نوع آن‌ها یک کلاس باشد و `StandardSchemaValidationPipe` فقط پارامترهایی را اعتبارسنجی می‌کند که برای آن‌ها Schema تعریف شده باشد؛ بنابراین می‌توانید در یک برنامهٔ موجود به‌تدریج از Schemaها استفاده کنید.

#### استفاده از ValidationPipe داخلی

برای شروع استفاده از آن، ابتدا وابستگی‌های مورد نیاز را نصب کنید.

```bash
$ npm i --save class-validator class-transformer
```

> info **نکته** `ValidationPipe` از پکیج `@nestjs/common` Export شده است.

از آنجا که این Pipe از کتابخانه‌های [`class-validator`](https://github.com/typestack/class-validator) و [`class-transformer`](https://github.com/typestack/class-transformer) استفاده می‌کند، از گزینه‌های متعددی پشتیبانی می‌کند. آن‌ها را در قالب یک شیء پیکربندی به Constructor این Pipe ارسال کنید. گزینه‌های اختصاصی خود Pipe عبارت‌اند از:

```typescript
export interface ValidationPipeOptions extends ValidatorOptions {
  transform?: boolean;
  disableErrorMessages?: boolean;
  exceptionFactory?: (errors: ValidationError[]) => any;
  errorFormat?: 'list' | 'grouped';
  maxErrorMessagesLength?: number;
}
```

علاوه بر این موارد، تمام گزینه‌های `class-validator` (به‌ارث‌برده‌شده از Interface `ValidatorOptions`) نیز در دسترس هستند:

<table>
  <tr>
    <th>گزینه</th>
    <th>نوع</th>
    <th>توضیحات</th>
  </tr>
  <tr>
    <td><code>enableDebugMessages</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator هنگام بروز مشکل، پیام‌های هشدار اضافی در Console چاپ می‌کند.</td>
  </tr>
  <tr>
    <td><code>skipUndefinedProperties</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator از اعتبارسنجی تمام ویژگی‌هایی که در شیء ورودی undefined هستند صرف‌نظر می‌کند.</td>
  </tr>
  <tr>
    <td><code>skipNullProperties</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator از اعتبارسنجی تمام ویژگی‌هایی که در شیء ورودی null هستند صرف‌نظر می‌کند.</td>
  </tr>
  <tr>
    <td><code>skipMissingProperties</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator از اعتبارسنجی تمام ویژگی‌هایی که در شیء ورودی null یا undefined هستند صرف‌نظر می‌کند.</td>
  </tr>
  <tr>
    <td><code>whitelist</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator هر ویژگی‌ای را که هیچ Decorator اعتبارسنجی ندارد از شیء اعتبارسنجی‌شده (بازگشتی) حذف می‌کند.</td>
  </tr>
  <tr>
    <td><code>forbidNonWhitelisted</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، Validator به‌جای حذف ویژگی‌های خارج از Whitelist، یک Exception پرتاب می‌کند.</td>
  </tr>
  <tr>
    <td><code>forbidUnknownValues</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، تلاش برای اعتبارسنجی اشیای ناشناخته بلافاصله با خطا مواجه می‌شود.</td>
  </tr>
  <tr>
    <td><code>disableErrorMessages</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، خطاهای اعتبارسنجی به Client برگردانده نمی‌شوند.</td>
  </tr>
  <tr>
    <td><code>errorHttpStatusCode</code></td>
    <td><code>number</code></td>
    <td>این تنظیم به شما امکان می‌دهد مشخص کنید در صورت بروز خطا از چه نوع Exception استفاده شود. به‌صورت پیش‌فرض <code>BadRequestException</code> پرتاب می‌شود.</td>
  </tr>
  <tr>
    <td><code>exceptionFactory</code></td>
    <td><code>Function</code></td>
    <td>آرایه‌ای از خطاهای اعتبارسنجی دریافت می‌کند و شیء Exception را برمی‌گرداند تا Pipe آن را پرتاب کند.</td>
  </tr>
  <tr>
    <td><code>groups</code></td>
    <td><code>string[]</code></td>
    <td>گروه‌هایی که در طول اعتبارسنجی شیء استفاده می‌شوند.</td>
  </tr>
  <tr>
    <td><code>always</code></td>
    <td><code>boolean</code></td>
    <td>مقدار پیش‌فرض گزینهٔ <code>always</code> در Decoratorها را تنظیم می‌کند. مقدار پیش‌فرض را می‌توان در گزینه‌های Decorator جایگزین کرد.</td>
  </tr>

  <tr>
    <td><code>strictGroups</code></td>
    <td><code>boolean</code></td>
    <td>اگر <code>groups</code> ارائه نشده یا خالی باشد، Decoratorهایی را که حداقل یک گروه دارند نادیده می‌گیرد.</td>
  </tr>
  <tr>
    <td><code>dismissDefaultMessages</code></td>
    <td><code>boolean</code></td>
    <td>اگر روی true تنظیم شود، اعتبارسنجی از پیام‌های پیش‌فرض استفاده نمی‌کند. پیام خطا اگر به‌صراحت تنظیم نشده باشد، همیشه <code>undefined</code> خواهد بود.</td>
  </tr>
  <tr>
    <td><code>validationError.target</code></td>
    <td><code>boolean</code></td>
    <td>مشخص می‌کند که آیا target باید در <code>ValidationError</code> در دسترس قرار گیرد یا خیر. <code>ValidationPipe</code> آن را به‌صورت پیش‌فرض روی <code>false</code> قرار می‌دهد؛ بنابراین یک <code>exceptionFactory</code> که <code>error.target</code> را می‌خواند مقدار <code>undefined</code> دریافت می‌کند، مگر اینکه این گزینه روی <code>true</code> تنظیم شود.</td>
  </tr>
  <tr>
    <td><code>validationError.value</code></td>
    <td><code>boolean</code></td>
    <td>مشخص می‌کند که آیا مقدار اعتبارسنجی‌شده باید در <code>ValidationError</code> در دسترس قرار گیرد یا خیر.</td>
  </tr>
  <tr>
    <td><code>stopAtFirstError</code></td>
    <td><code>boolean</code></td>
    <td>وقتی روی true تنظیم شود، اعتبارسنجی ویژگی مورد نظر پس از برخورد با اولین خطا متوقف می‌شود. به‌صورت پیش‌فرض false است.</td>
  </tr>
  <tr>
    <td><code>errorFormat</code></td>
    <td><code>'list' | 'grouped'</code></td>
    <td>قالب پیام‌های خطای اعتبارسنجی را مشخص می‌کند. مقدار <code>'list'</code> (پیش‌فرض) آرایه‌ای از رشته‌های پیام خطا برمی‌گرداند. مقدار <code>'grouped'</code> شیئی با مسیر ویژگی‌ها به‌عنوان کلید و آرایه‌هایی از پیام‌های خطای تغییرنیافته به‌عنوان مقدار برمی‌گرداند و پیام‌های اعتبارسنجی سفارشی را بدون افزودن پیشوند مسیر والد حفظ می‌کند.</td>
  </tr>
  <tr>
    <td><code>maxErrorMessagesLength</code></td>
    <td><code>number</code></td>
    <td>حداکثر طول کل پیام‌ها (بر حسب کاراکتر) در Response خطای Exception Factory داخلی. خطاهای فراتر از این حد حذف می‌شوند و آخرین پیام این موضوع را اعلام می‌کند. برای برداشتن محدودیت، آن را روی <code>Infinity</code> تنظیم کنید. مقداری که عدد نباشد، مانند <code>NaN</code> که <code>Number()</code> از یک متغیر محیطی تنظیم‌نشده تولید می‌کند، مقدار پیش‌فرض را می‌گیرد. به‌صورت پیش‌فرض <code>1000000</code> است.</td>
  </tr>
</table>

> info **توجه** اطلاعات بیشتر دربارهٔ پکیج `class-validator` را در [مخزن](https://github.com/typestack/class-validator) آن ببینید.

#### اعتبارسنجی خودکار

با اتصال `ValidationPipe` در سطح برنامه شروع کنید تا هر Endpoint در برابر دریافت داده‌های نامعتبر محافظت شود.

```typescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

برای تست این Pipe، یک Endpoint ساده ایجاد کنید:

```typescript
@Post()
create(@Body() createUserDto: CreateUserDto) {
  return 'This action adds a new user';
}
```

> info **نکته** TypeScript برای **Genericها یا Interfaceها** Metadata تولید نمی‌کند؛ بنابراین `ValidationPipe` نمی‌تواند DTOهایی را که با آن‌ها تعریف شده‌اند اعتبارسنجی کند. برای DTOهای خود از Concrete کلاس‌ها استفاده کنید.

> info **نکته** برای Import کردن DTOها از Type-only Import استفاده نکنید، زیرا Type-only Importها در Runtime حذف می‌شوند. به‌جای `import type {{ '{' }} CreateUserDto {{ '}' }}` از `import {{ '{' }} CreateUserDto {{ '}' }}` استفاده کنید.

در گام بعدی، قواعد اعتبارسنجی را با Decoratorهای ارائه‌شده توسط پکیج `class-validator` به `CreateUserDto` اضافه کنید ([فهرست کامل](https://github.com/typestack/class-validator#validation-decorators) را ببینید). از آن پس، هر Route که از `CreateUserDto` استفاده کند، این قواعد را اعمال خواهد کرد.

```typescript
import { IsEmail, IsNotEmpty } from 'class-validator';

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  password: string;
}
```

با اعمال این قواعد، اگر مقدار ویژگی `email` در بدنهٔ Request نامعتبر باشد، برنامه یک Response با وضعیت `400 Bad Request` و بدنهٔ زیر برمی‌گرداند:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["email must be an email"]
}
```

`ValidationPipe` سایر بخش‌های Request را نیز اعتبارسنجی می‌کند. برای مثال، برای پذیرش فقط مقادیر عددی در پارامتر مسیر `:id`، از ساختار زیر استفاده کنید:

```typescript
@Get(':id')
findOne(@Param() params: FindOneParams) {
  return 'This action returns a user';
}
```

مانند یک DTO، `FindOneParams` یک کلاس است که قواعد اعتبارسنجی را با `class-validator` تعریف می‌کند:

```typescript
import { IsNumberString } from 'class-validator';

export class FindOneParams {
  @IsNumberString()
  id: string;
}
```

> warning **هشدار** `@IsOptional()` سایر Validatorهای یک ویژگی را نه‌تنها وقتی مقدار آن `undefined` باشد، بلکه وقتی `null` باشد نیز نادیده می‌گیرد. بدنه‌ای مانند `{{ '{' }}"title": null{{ '}' }}` از اعتبارسنجی عبور می‌کند و مقدار `null` می‌تواند به Database شما برسد. برای ویژگی‌ای که ممکن است ارسال نشود اما نباید `null` باشد، به‌جای `@IsOptional()` از `@ValidateIf((_, value) => value !== undefined)` در کنار سایر Validatorهای آن ویژگی استفاده کنید.

#### غیرفعال کردن جزئیات خطاها

پیام‌های خطا توضیح می‌دهند که چه ایرادی در Request وجود داشته است، اما برخی محیط‌های Production ترجیح می‌دهند این جزئیات را افشا نکنند. برای غیرفعال کردن جزئیات خطاها، یک شیء تنظیمات به `ValidationPipe` ارسال کنید:

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    disableErrorMessages: true,
  }),
);
```

در نتیجه، بدنهٔ Response دیگر شامل جزئیات پیام‌های خطا نخواهد بود.

#### حذف ویژگی‌های اضافی

`ValidationPipe` همچنین می‌تواند ویژگی‌هایی را که Route Handler نباید دریافت کند فیلتر کند. هنگامی که ویژگی‌های مجاز را در **Whitelist** قرار می‌دهید، هر ویژگی‌ای که در Whitelist نباشد از شیء نهایی حذف می‌شود. برای مثال، اگر Handler انتظار `email` و `password` را داشته باشد اما Request شامل ویژگی `age` نیز باشد، `age` از DTO نهایی حذف می‌شود. برای فعال کردن این رفتار، `whitelist` را روی `true` تنظیم کنید.

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
  }),
);
```

با فعال بودن این گزینه، ویژگی‌هایی که در کلاس اعتبارسنجی هیچ Decorator ندارند حذف می‌شوند.

همچنین می‌توانید به‌جای حذف این ویژگی‌ها، Requestهایی را که حاوی ویژگی‌های خارج از Whitelist هستند با یک Response خطا رد کنید. برای این کار، علاوه بر `whitelist`، گزینهٔ `forbidNonWhitelisted` را نیز روی `true` تنظیم کنید.

<app-banner-courses></app-banner-courses>

#### تبدیل اشیای Payload

Payloadها از طریق شبکه به‌صورت اشیای سادهٔ JavaScript دریافت می‌شوند. `ValidationPipe` می‌تواند هر Payload را به نمونه‌ای از DTO کلاس متناظر با آن تبدیل کند. برای فعال کردن تبدیل خودکار، `transform` را روی `true` تنظیم کنید. می‌توانید این کار را در سطح متد انجام دهید:

```typescript
@@filename(cats.controller)
@Post()
@UsePipes(new ValidationPipe({ transform: true }))
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
```

برای فعال کردن سراسری این رفتار، این گزینه را روی یک Pipe سراسری تنظیم کنید:

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    transform: true,
  }),
);
```

با فعال بودن تبدیل خودکار، `ValidationPipe` انواع Primitive را نیز تبدیل می‌کند. در مثال زیر، متد `findOne()` پارامتر مسیر `id` را به‌عنوان آرگومان دریافت می‌کند:

```typescript
@Get(':id')
findOne(@Param('id') id: number) {
  console.log(typeof id === 'number'); // true
  return 'This action returns a user';
}
```

پارامترهای مسیر و پارامترهای Query همیشه به‌صورت رشته دریافت می‌شوند. از آنجا که در امضای متد، نوع `id` به‌صورت `number` تعریف شده است، `ValidationPipe` شناسهٔ رشته‌ای را به عدد تبدیل می‌کند.

#### تبدیل صریح

در بخش قبلی دیدیم که `ValidationPipe` چگونه پارامترهای Query و مسیر را بر اساس نوع اعلان‌شدهٔ آن‌ها به‌طور ضمنی تبدیل می‌کند. این تبدیل نیازمند فعال بودن تبدیل خودکار است.

وقتی تبدیل خودکار غیرفعال است، می‌توانید مقادیر را به‌صورت صریح با `ParseIntPipe` یا `ParseBoolPipe` تبدیل کنید. `ParseStringPipe` وجود ندارد، زیرا پارامترهای مسیر و Query از پیش رشته هستند.

```typescript
@Get(':id')
findOne(
  @Param('id', ParseIntPipe) id: number,
  @Query('sort', ParseBoolPipe) sort: boolean,
) {
  console.log(typeof id === 'number'); // true
  console.log(typeof sort === 'boolean'); // true
  return 'This action returns a user';
}
```

> info **نکته** `ParseIntPipe` و `ParseBoolPipe` از پکیج `@nestjs/common` Export شده‌اند.

#### Mapped Types

قابلیت‌هایی مانند **CRUD** (ایجاد، خواندن، به‌روزرسانی و حذف) اغلب به چند نسخهٔ متفاوت از یک نوع پایه نیاز دارند. Nest توابع کمکی فراهم می‌کند که این تبدیل‌های نوع را انجام می‌دهند.

> warning **هشدار** اگر برنامهٔ شما از پکیج `@nestjs/swagger` استفاده می‌کند، برای اطلاعات بیشتر دربارهٔ Mapped Types به [این فصل](/openapi/mapped-types) مراجعه کنید. به‌طور مشابه، اگر از پکیج `@nestjs/graphql` استفاده می‌کنید، [این فصل](/graphql/mapped-types) را ببینید. هر دو پکیج به‌شدت به Type Metadata وابسته‌اند و به همین دلیل نسخه‌های اختصاصی خود از این ابزارها را Export می‌کنند. Import کردن آن‌ها از `@nestjs/mapped-types` به‌جای `@nestjs/swagger` یا `@nestjs/graphql` می‌تواند پیامدهای جانبی مستندنشده‌ای ایجاد کند.

برای اعتبارسنجی ورودی، اغلب دو گونهٔ **create** و **update** از یک نوع پایهٔ DTO تعریف می‌شود: گونهٔ **create** تمام فیلدها را الزامی می‌کند، در حالی که گونهٔ **update** آن‌ها را اختیاری می‌سازد. ابزارهای Mapped Types این گونه‌ها را بدون تکرار اعلان ویژگی‌ها یا Decoratorهای اعتبارسنجی آن‌ها مشتق می‌کنند. نوع **create** زیر را در نظر بگیرید:

```typescript
export class CreateCatDto {
  name: string;
  age: number;
  breed: string;
}
```

> info **نکته** توابع `PartialType()`، `PickType()`، `OmitType()` و `IntersectionType()` از پکیج `@nestjs/mapped-types` Import می‌شوند.

تابع `PartialType()` یک نوع (کلاس) برمی‌گرداند که تمام ویژگی‌های نوع ورودی در آن اختیاری هستند:

```typescript
export class UpdateCatDto extends PartialType(CreateCatDto) {}
```

> info **نکته** مانند `@IsOptional()`، تابع `PartialType()` اعتبارسنجی را علاوه بر `undefined` برای `null` نیز نادیده می‌گیرد. برای اعتبارسنجی `null` و صرف‌نظر کردن فقط از `undefined`، شیء `{{ '{' }} skipNullProperties: false {{ '}' }}` را به‌عنوان آرگومان دوم ارسال کنید.

تابع `PickType()` نوعی را از زیرمجموعه‌ای از ویژگی‌های نوع ورودی می‌سازد:

```typescript
export class UpdateCatAgeDto extends PickType(CreateCatDto, ['age'] as const) {}
```

تابع `OmitType()` نوعی می‌سازد که تمام ویژگی‌های نوع ورودی را **به‌جز** موارد فهرست‌شده دارد. آرگومان دوم آرایه‌ای از نام ویژگی‌هاست:

```typescript
export class UpdateCatDto extends OmitType(CreateCatDto, ['name'] as const) {}
```

تابع `IntersectionType()` ویژگی‌های دو نوع را در یک نوع (کلاس) جدید ترکیب می‌کند. برای مثال، با فرض وجود یک نوع اضافی:

```typescript
export class AdditionalCatInfo {
  color: string;
}
```

نوع زیر شامل ویژگی‌های هر دو است:

```typescript
export class UpdateCatDto extends IntersectionType(
  CreateCatDto,
  AdditionalCatInfo,
) {}
```

توابع کمکی Mapped Types ترکیب‌پذیر هستند. برای مثال، نوع زیر تمام ویژگی‌های `CreateCatDto` به‌جز `name` را دارد و همهٔ آن‌ها اختیاری هستند:

```typescript
export class UpdateCatDto extends PartialType(
  OmitType(CreateCatDto, ['name'] as const),
) {}
```

#### Parse کردن و اعتبارسنجی آرایه‌ها

TypeScript برای انواع Generic مانند آرایه‌ها Metadata تولید نمی‌کند؛ بنابراین `ValidationPipe` نمی‌تواند عناصر یک پارامتر آرایه‌ای را اعتبارسنجی کند. در کد زیر، عناصر `createUserDtos` اعتبارسنجی نمی‌شوند:

```typescript
@Post()
createBulk(@Body() createUserDtos: CreateUserDto[]) {
  return 'This action adds new users';
}
```

برای اعتبارسنجی آرایه، یک کلاس اختصاصی با ویژگی‌ای که آرایه را در بر می‌گیرد بسازید یا از `ParseArrayPipe` استفاده کنید:

```typescript
@Post()
createBulk(
  @Body(new ParseArrayPipe({ items: CreateUserDto }))
  createUserDtos: CreateUserDto[],
) {
  return 'This action adds new users';
}
```

`ParseArrayPipe` برای Parse کردن پارامترهای Query نیز کاربردی است. متد `findByIds()` را در نظر بگیرید که کاربران را بر اساس شناسه‌های ارسال‌شده در Query String برمی‌گرداند:

```typescript
@Get()
findByIds(
  @Query('ids', new ParseArrayPipe({ items: Number, separator: ',' }))
  ids: number[],
) {
  return 'This action returns users by ids';
}
```

این ساختار پارامترهای Query را در Requestهایی مانند نمونهٔ زیر Parse و اعتبارسنجی می‌کند:

```bash
GET /?ids=1,2,3
```

به‌صورت پیش‌فرض، `ParseArrayPipe` آرایه را در اولین عنصر نامعتبر رد می‌کند. با تنظیم گزینهٔ `stopAtFirstError` روی `false`، تمام عناصر را اعتبارسنجی می‌کند و خطاهای همهٔ عناصر نامعتبر را گزارش می‌دهد، به‌طوری که ابتدای هر پیام اندیس آن عنصر قرار می‌گیرد، مانند `[2] email must be an email`. در این حالت، گزینهٔ `maxErrorMessagesLength` که `ParseArrayPipe` نیز مانند `ValidationPipe` می‌پذیرد، بر مجموع طول پیام‌های همهٔ عناصر اعمال می‌شود. پس از رسیدن مجموع طول پیام‌ها به این حد، اعتبارسنجی با مشاهدهٔ عنصر نامعتبر بعدی متوقف می‌شود. عناصر پس از آن اعتبارسنجی نمی‌شوند و آخرین پیام اعلام می‌کند که برخی خطاها حذف شده‌اند. در صورت استفاده از یک `exceptionFactory` سفارشی، این محدودیت اعمال نمی‌شود.

#### اعتبارسنجی مبتنی بر Schema

`StandardSchemaValidationPipe` مقادیر را به‌جای کلاس‌های دارای Decorator، بر اساس Schemaها اعتبارسنجی می‌کند. این Pipe هر Schema را که مشخصات [Standard Schema](https://standardschema.dev/) را پیاده‌سازی کرده باشد می‌پذیرد، از جمله [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/) و [ArkType](https://arktype.io/). Schema مرجع واحد برای یک Payload است: مقدار را در Runtime اعتبارسنجی می‌کند و نوع استنتاج‌شده از آن، نوع TypeScript پارامتر Handler است. مثال‌های این بخش از Zod استفاده می‌کنند.

```bash
$ npm i --save zod
```

یک Schema تعریف کنید و نوع DTO را از روی آن استنتاج کنید:

```typescript
@@filename(create-user.dto)
import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
  displayName: z.string().max(50).optional(),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
```

سپس Pipe را در سطح برنامه متصل کنید:

```typescript
@@filename(main)
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

آنگاه Schema را با گزینهٔ `schema` در Parameter Decorator به یک پارامتر متصل کنید:

```typescript
@@filename(users.controller)
@Post()
create(@Body({ schema: createUserSchema }) createUserDto: CreateUserDto) {
  return this.usersService.create(createUserDto);
}
```

این Pipe فقط پارامترهایی را که برای آن‌ها Schema تعریف شده است اعتبارسنجی می‌کند و سایر مقادیر را بدون تغییر عبور می‌دهد؛ بنابراین اتصال سراسری آن ایمن است. اگر بدنهٔ Request با Schema مطابقت نداشته باشد، برنامه Response `400 Bad Request` برمی‌گرداند. ابتدای هر پیام مسیر ویژگی نامعتبر قرار می‌گیرد:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": [
    "email: Invalid email address",
    "password: Too small: expected string to have >=8 characters"
  ]
}
```

Decoratorهای `@Body()`، `@Query()` و `@Param()` و همچنین `@MessageBody()` در [Gatewayها](/websockets/gateways) و `@Payload()` در [Microserviceها](/microservices/basics) از گزینهٔ `schema` پشتیبانی می‌کنند. برای اعتبارسنجی کل شیء، آن را به‌عنوان تنها آرگومان ارسال کنید، یا برای اعتبارسنجی یک مقدار منفرد، آن را پس از نام ویژگی قرار دهید:

```typescript
@Post('invitations')
invite(@Body('email', { schema: z.email() }) email: string) {
  return this.usersService.invite(email);
}
```

#### Coercion و تبدیل

پارامترهای مسیر و پارامترهای Query همیشه به‌صورت رشته دریافت می‌شوند. Schemaهای دارای Coercion مانند `z.coerce.number()` آن‌ها را پیش از اعتبارسنجی تبدیل می‌کنند:

```typescript
@Get(':id')
findOne(@Param('id', { schema: z.coerce.number().int().positive() }) id: number) {
  return this.usersService.findOne(id);
}
```

Schemaها می‌توانند مقادیر پیش‌فرض و تبدیل‌ها را نیز اعمال کنند. Schema زیر Query String یک فهرست صفحه‌بندی‌شده را توصیف می‌کند:

```typescript
@@filename(list-users-query.dto)
import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
```

```typescript
@Get()
findAll(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
  return this.usersService.findAll(query);
}
```

برای Request `GET /users?page=2&search=%20kamil%20`، Handler مقدار `page` را به‌صورت عدد `2`، مقدار `limit` را با پیش‌فرض `20` و `search` را به‌صورت رشتهٔ `'kamil'` بدون فاصله‌های ابتدا و انتها دریافت می‌کند.

به‌صورت پیش‌فرض، این Pipe **خروجی** Schema را به Handler ارسال می‌کند؛ بنابراین Coercion، مقادیر پیش‌فرض و تبدیل‌ها اعمال می‌شوند. اگر می‌خواهید مقدار اعتبارسنجی شود اما ورودی اصلی بدون تغییر عبور کند، گزینهٔ `transform` را روی `false` تنظیم کنید. در این حالت، نوع پارامتر را برابر نوع ورودی Schema قرار دهید (`z.input<typeof schema>` در Zod).

#### ویژگی‌های ناشناخته

نحوهٔ برخورد با ویژگی‌های تعریف‌نشده را خود Schema تعیین می‌کند، نه Pipe. در Zod:

- `z.object()` ویژگی‌های ناشناخته را حذف می‌کند، مشابه گزینهٔ `whitelist` در `ValidationPipe`.
- `z.strictObject()` آن‌ها را رد می‌کند، مشابه گزینهٔ `forbidNonWhitelisted`. پیام خطا `Unrecognized key: "age"` است.
- `z.looseObject()` آن‌ها را حفظ می‌کند.

#### مشتق کردن Schemaها

ابزارهای [Mapped Types](#mapped-types) DTO کلاس‌های جدید را از کلاس‌های موجود مشتق می‌کنند. در کار با Schemaها، متد‌های خود کتابخانه همین نقش را ایفا می‌کنند:

```typescript
@@filename(update-user.dto)
import { z } from 'zod';
import { createUserSchema } from './create-user.dto.js';

// All properties optional, like PartialType()
export const updateUserSchema = createUserSchema.partial();

// Only the listed properties, like PickType()
export const changeEmailSchema = createUserSchema.pick({ email: true });

// Every property except the listed ones, like OmitType()
export const publicProfileSchema = createUserSchema.omit({ password: true });

// Additional properties, like IntersectionType()
export const createAdminSchema = createUserSchema.extend({
  role: z.enum(['admin', 'editor']),
});

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
```

آرایه‌ها نیز به مدیریت ویژه‌ای نیاز ندارند. Schema هر عنصر را درون `z.array()` قرار دهید تا تمام عناصر اعتبارسنجی شوند:

```typescript
@Post('bulk')
createBulk(
  @Body({ schema: z.array(createUserSchema) }) createUserDtos: CreateUserDto[],
) {
  return this.usersService.createMany(createUserDtos);
}
```

ابتدای پیام مربوط به هر عنصر نامعتبر اندیس آن قرار می‌گیرد؛ برای مثال `1.email: Invalid email address`.

#### اعتبارسنجی Decoratorهای سفارشی

Parameter Decoratorهایی که با [`createParamDecorator()`](/custom-decorators) ساخته می‌شوند نیز گزینهٔ `schema` را می‌پذیرند. برای مثال، Decorator زیر شناسهٔ Tenant را از یکی از Headerهای Request استخراج می‌کند:

```typescript
@@filename(tenant-id.decorator)
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const TenantId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest().headers['x-tenant-id'],
);
```

```typescript
@Get()
findAll(@TenantId({ schema: z.uuid() }) tenantId: string) {
  return this.projectsService.findAll(tenantId);
}
```

این Pipe از Decoratorهای سفارشی صرف‌نظر می‌کند، مگر اینکه گزینهٔ `validateCustomDecorators` را فعال کنید:

```typescript
app.useGlobalPipes(
  new StandardSchemaValidationPipe({
    validateCustomDecorators: true,
  }),
);
```

#### گزینه‌های اعتبارسنجی با Schema

Constructor مربوط به کلاس `StandardSchemaValidationPipe` گزینه‌های زیر را می‌پذیرد:

<table>
  <tr>
    <th>گزینه</th>
    <th>نوع</th>
    <th>توضیحات</th>
  </tr>
  <tr>
    <td><code>transform</code></td>
    <td><code>boolean</code></td>
    <td>اگر <code>true</code> باشد، Handler مقدار تولیدشده توسط Schema را دریافت می‌کند. اگر <code>false</code> باشد، پس از اعتبارسنجی موفق، ورودی اصلی را دریافت می‌کند. پیش‌فرض: <code>true</code>.</td>
  </tr>
  <tr>
    <td><code>validateCustomDecorators</code></td>
    <td><code>boolean</code></td>
    <td>اگر <code>true</code> باشد، پارامترهای Decoratorهای سفارشی ایجادشده با <code>createParamDecorator()</code> نیز اعتبارسنجی می‌شوند. پیش‌فرض: <code>false</code>.</td>
  </tr>
  <tr>
    <td><code>validateOptions</code></td>
    <td><code>Record&lt;string, unknown&gt;</code></td>
    <td>اگر کتابخانه از این گزینه‌ها پشتیبانی کند، آن‌ها به متد <code>~standard.validate()</code> در Schema ارسال می‌شوند.</td>
  </tr>
  <tr>
    <td><code>errorHttpStatusCode</code></td>
    <td><code>number</code></td>
    <td>کد وضعیت HTTP مربوط به Exception پرتاب‌شده هنگام ناموفق بودن اعتبارسنجی. پیش‌فرض: <code>400</code>.</td>
  </tr>
  <tr>
    <td><code>exceptionFactory</code></td>
    <td><code>Function</code></td>
    <td>آرایه‌ای از ایرادهای اعتبارسنجی را دریافت می‌کند و Exception را برمی‌گرداند تا Pipe آن را پرتاب کند.</td>
  </tr>
  <tr>
    <td><code>maxErrorMessagesLength</code></td>
    <td><code>number</code></td>
    <td>حداکثر طول کل پیام‌ها (بر حسب کاراکتر) در Response خطای Exception Factory داخلی، با احتساب مسیری که همراه هر پیام می‌آید. ایرادهای فراتر از این حد حذف می‌شوند و آخرین پیام این موضوع را اعلام می‌کند. یک <code>exceptionFactory</code> سفارشی تمام ایرادها را دریافت می‌کند. برای برداشتن محدودیت، آن را روی <code>Infinity</code> تنظیم کنید. مقداری که عدد نباشد، مانند <code>NaN</code> که <code>Number()</code> از یک متغیر محیطی تنظیم‌نشده تولید می‌کند، مقدار پیش‌فرض را می‌گیرد. پیش‌فرض: <code>1000000</code>.</td>
  </tr>
</table>

برای تغییر شکل Response خطا از `exceptionFactory` استفاده کنید. هر ایراد دارای یک `message` است و برای مقادیر تودرتو یک `path` دارد که بخش‌های آن یا کلید ویژگی هستند یا اشیایی با ویژگی `key`:

```typescript
app.useGlobalPipes(
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues) =>
      new UnprocessableEntityException({
        message: 'Validation failed',
        errors: issues.map((issue) => ({
          path: issue.path
            ?.map((segment) => (typeof segment === 'object' ? segment.key : segment))
            .join('.'),
          message: issue.message,
        })),
      }),
  }),
);
```

با این Factory، یک Request نامعتبر Response `422 Unprocessable Entity` تولید می‌کند:

```json
{
  "message": "Validation failed",
  "errors": [
    { "path": "email", "message": "Invalid email address" },
    { "path": "password", "message": "Too small: expected string to have >=8 characters" }
  ]
}
```

#### سایر کتابخانه‌های Schema

هیچ بخشی از این Pipe مختص Zod نیست. همین گزینهٔ `schema` یک Schema از Valibot را نیز می‌پذیرد:

```typescript
import * as v from 'valibot';

export const createUserSchema = v.object({
  email: v.pipe(v.string(), v.email()),
  password: v.pipe(v.string(), v.minLength(8)),
});

export type CreateUserDto = v.InferOutput<typeof createUserSchema>;
```

یا یک Schema از ArkType:

```typescript
import { type } from 'arktype';

export const createUserSchema = type({
  email: 'string.email',
  password: 'string >= 8',
});

export type CreateUserDto = typeof createUserSchema.infer;
```

پیام‌های خطا توسط خود کتابخانه تولید می‌شوند؛ بنابراین متن آن‌ها در کتابخانه‌های مختلف متفاوت است.

> info **نکته** همین Schemaها می‌توانند API شما را در سند OpenAPI توصیف کنند. بخش [Standard Schema (Zod, Valibot)](/openapi/introduction#standard-schema-zod-valibot) را در فصل OpenAPI ببینید.

یک مثال عملی [در اینجا](https://github.com/nestjs/nest/tree/master/sample/35-zod-validation) موجود است.

#### WebSocketها و Microserviceها

اگرچه مثال‌های این فصل بر پایهٔ برنامه‌های HTTP (مانند Express یا Fastify) هستند، هر دو `ValidationPipe` و `StandardSchemaValidationPipe` برای WebSocketها و Microserviceها، صرف‌نظر از نوع Transport، دقیقاً به همین شکل عمل می‌کنند. به‌صورت پیش‌فرض، هر دو هنگام ناموفق بودن اعتبارسنجی یک HTTP Exception پرتاب می‌کنند. برای گزارش خطاها به شکلی که Transport درک کند، از گزینهٔ `exceptionFactory` یک `WsException` یا `RpcException` برگردانید:

```typescript
new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    new WsException(issues.map((issue) => issue.message)),
});
```

#### اطلاعات بیشتر

برای آشنایی بیشتر با Validatorهای سفارشی، پیام‌های خطا و Decoratorهای موجود، به مخزن [class-validator](https://github.com/typestack/class-validator) مراجعه کنید. برای کتابخانه‌های Schema، به مستندات [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/) و [ArkType](https://arktype.io/) و همچنین فهرست [کتابخانه‌های سازگار با Standard Schema](https://standardschema.dev/schema#what-schema-libraries-implement-the-spec) مراجعه کنید.
