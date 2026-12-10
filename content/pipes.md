### Pipeها

یک Pipe، یک کلاس است که Decorator `@Injectable()` روی آن قرار گرفته و Interface `PipeTransform` را پیاده‌سازی می‌کند.

<figure>
  <img class="illustrative-image" src="/assets/Pipe_1.png" />
</figure>

Pipeها دو کاربرد رایج دارند:

- **Transformation**: تبدیل داده‌های ورودی به شکل دلخواه (برای نمونه، از رشته به عدد صحیح)
- **Validation**: ارزیابی داده‌های ورودی و عبور دادن آن‌ها بدون تغییر در صورت معتبر بودن؛ در غیر این صورت، پرتاب یک Exception

در هر دو حالت، Pipeها روی آرگومان‌هایی عمل می‌کنند که توسط یک <a href="/controllers#route-parameters">Route Handler در Controller</a> پردازش می‌شوند. Nest دقیقاً پیش از فراخوانی متد، یک Pipe را در مسیر اجرا قرار می‌دهد؛ Pipe آرگومان‌های ارسال‌شده برای آن متد را دریافت می‌کند و روی آن‌ها عمل می‌کند. هرگونه تبدیل یا اعتبارسنجی در همین نقطه انجام می‌شود و پس از آن، Route Handler با آرگومان‌های (احتمالاً) تبدیل‌شده فراخوانی می‌شود.

Nest تعدادی Pipe داخلی دارد که می‌توانید به‌صورت آماده از آن‌ها استفاده کنید؛ همچنین می‌توانید Pipeهای اختصاصی خودتان را بسازید. این فصل Pipeهای داخلی را معرفی می‌کند و نحوهٔ اتصال آن‌ها به Route Handlerها را شرح می‌دهد. سپس با بررسی چند Pipe سفارشی، نشان می‌دهد چگونه یک Pipe را از صفر بسازید.

> info **نکته** Pipeها درون محدودهٔ Exceptionها اجرا می‌شوند. اگر یک Pipe یک Exception پرتاب کند، لایهٔ Exceptionها (Exception Filter سراسری و هر [Exception Filter](/exception-filters) اعمال‌شده روی Context فعلی) آن را مدیریت می‌کند. هنگامی که یک Pipe یک Exception پرتاب کند، Route Handler اجرا نمی‌شود. همین ویژگی باعث می‌شود Pipeها مکان توصیه‌شده برای اعتبارسنجی داده‌هایی باشند که از منابع خارجی و در مرز سیستم وارد برنامه می‌شوند.

#### Pipeهای داخلی

Nest به‌صورت آماده Pipeهای زیر را فراهم می‌کند که همگی از `@nestjs/common` export شده‌اند:

- `ValidationPipe`
- `StandardSchemaValidationPipe`
- `ParseIntPipe`
- `ParseFloatPipe`
- `ParseBoolPipe`
- `ParseArrayPipe`
- `ParseUUIDPipe`
- `ParseEnumPipe`
- `DefaultValuePipe`
- `ParseFilePipe`
- `ParseDatePipe`

بیایید با `ParseIntPipe` شروع کنیم. این Pipe نمونه‌ای از کاربرد **Transformation** است: تضمین می‌کند که پارامتر Route Handler به یک عدد صحیح JavaScript تبدیل شود، یا در صورت ناموفق بودن تبدیل، یک Exception پرتاب می‌کند. در ادامهٔ این فصل، یک پیاده‌سازی سفارشی ساده از `ParseIntPipe` خواهیم ساخت. تکنیک‌های زیر دربارهٔ سایر Transformation Pipeهای داخلی (`ParseBoolPipe`، `ParseFloatPipe`، `ParseEnumPipe`، `ParseArrayPipe`، `ParseDatePipe` و `ParseUUIDPipe`) نیز صدق می‌کنند که در این فصل به‌طور کلی به آن‌ها Pipeهای `Parse*` می‌گوییم.

#### اتصال Pipeها

برای استفاده از یک Pipe، یک Instance از کلاس آن Pipe را به Context مناسب متصل کنید. در مثال `ParseIntPipe`، می‌خواهیم Pipe را به یک متد مشخص که نقش Route Handler را دارد متصل کنیم و مطمئن شویم پیش از فراخوانی متد اجرا می‌شود. ساختار زیر این کار را انجام می‌دهد؛ به این روش، اتصال Pipe در سطح پارامتر متد می‌گوییم:

```typescript
@Get(':id')
async findOne(@Param('id', ParseIntPipe) id: number) {
  return this.catsService.findOne(id);
}
```

این کار یکی از دو نتیجهٔ زیر را تضمین می‌کند: یا پارامتری که `findOne()` دریافت می‌کند یک عدد است (همان‌طور که `this.catsService.findOne()` انتظار دارد)، یا پیش از فراخوانی Route Handler یک Exception پرتاب می‌شود.

برای نمونه، فرض کنید این Route به شکل زیر فراخوانی شود:

```bash
GET localhost:3000/abc
```

Nest یک Exception پرتاب می‌کند که Response زیر را تولید می‌کند:

```json
{
  "statusCode": 400,
  "message": "Validation failed (numeric string is expected)",
  "error": "Bad Request"
}
```

این Exception از اجرای بدنهٔ متد `findOne()` جلوگیری می‌کند.

در مثال بالا، یک کلاس (`ParseIntPipe`) را ارسال کردیم، نه یک Instance. این کار نمونه‌سازی را بر عهدهٔ Framework می‌گذارد و استفاده از Dependency Injection را ممکن می‌سازد. درست مانند Guardها و Exception Filterها، می‌توانید به‌جای آن همان‌جا یک Instance بسازید و آن را ارسال کنید؛ این کار زمانی مفید است که بخواهید با ارسال گزینه‌ها، رفتار Pipe داخلی را سفارشی کنید:

```typescript
@Get(':id')
async findOne(
  @Param('id', new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }))
  id: number,
) {
  return this.catsService.findOne(id);
}
```

سایر Transformation Pipeها (همهٔ Pipeهای **Parse\***) به همین شیوه متصل می‌شوند. آن‌ها با Route Parameterها، پارامترهای Query String و مقادیر بدنهٔ Request کار می‌کنند.

برای نمونه، با یک پارامتر Query String:

```typescript
@Get()
async findOne(@Query('id', ParseIntPipe) id: number) {
  return this.catsService.findOne(id);
}
```

مثال زیر با استفاده از `ParseUUIDPipe` بررسی می‌کند که آیا یک پارامتر رشته‌ای، یک UUID است یا نه:

```typescript
@@filename()
@Get(':uuid')
async findOne(@Param('uuid', new ParseUUIDPipe()) uuid: string) {
  return this.catsService.findOne(uuid);
}
@@switch
@Get(':uuid')
@Bind(Param('uuid', new ParseUUIDPipe()))
async findOne(uuid) {
  return this.catsService.findOne(uuid);
}
```

> info **نکته** به‌صورت پیش‌فرض، `ParseUUIDPipe` هر نسخه‌ای از UUID را می‌پذیرد (نسخه‌های 1 تا 8، Nil و Max UUID). برای محدود کردن آن به یک نسخهٔ مشخص، گزینهٔ `version` را ارسال کنید (`'1'`، `'2'`، `'3'`، `'4'`، `'5'`، `'6'`، `'7'` یا `'8'`). از NestJS v12.1.2 به بعد، گزینهٔ `version` این نسخه‌ها را به‌صورت عدد نیز می‌پذیرد (برای نمونه `7`)، و همچنین مقدار `'all'` را برای پذیرش هر نسخه‌ای می‌پذیرد (معادل ارسال نکردن `version`). Type `UUIDVersion` این مقادیر را مشخص می‌کند و از `@nestjs/common` Export شده است.

اتصال Validation Pipeها اندکی متفاوت است که در ادامهٔ این فصل به آن می‌پردازیم.

> info **نکته** برای مشاهدهٔ مثال‌های گسترده از Validation Pipeها، به [تکنیک‌های اعتبارسنجی](/application/validation) مراجعه کنید.

#### Pipeهای سفارشی

همان‌طور که اشاره شد، می‌توانید Pipeهای خودتان را بسازید. اگرچه Nest پیاده‌سازی‌های داخلی و قدرتمندی از `ParseIntPipe` و `ValidationPipe` ارائه می‌دهد، بیایید نسخه‌های ساده‌ای از هر یک را از صفر بسازیم تا ببینیم Pipeهای سفارشی چگونه ساخته می‌شوند.

کار را با یک `ValidationPipe` ساده شروع می‌کنیم. در ابتدا، این Pipe یک مقدار ورودی می‌گیرد و آن را بدون تغییر برمی‌گرداند؛ یعنی مانند یک تابع همانی عمل می‌کند.

```typescript
@@filename(validation.pipe)
import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';

@Injectable()
export class ValidationPipe implements PipeTransform {
  transform(value: any, metadata: ArgumentMetadata) {
    return value;
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class ValidationPipe {
  transform(value, metadata) {
    return value;
  }
}
```

> info **نکته** `PipeTransform<T, R>` یک Generic Interface است که هر Pipe باید آن را پیاده‌سازی کند. `T` بیانگر Type مربوط به `value` ورودی و `R` بیانگر Type بازگشتی متد `transform()` است.

هر Pipe برای رعایت قرارداد Interface `PipeTransform` باید متد `transform()` را پیاده‌سازی کند. این متد دو پارامتر دارد:

- `value`
- `metadata`

پارامتر `value` همان آرگومان متد است که در حال پردازش است (پیش از آنکه Route Handler آن را دریافت کند) و `metadata` نیز Metadata آن آرگومان است. شیء Metadata، Propertyهای زیر را دارد:

```typescript
export interface ArgumentMetadata {
  type: 'body' | 'query' | 'param' | 'custom';
  metatype?: Type<unknown>;
  data?: string;
  schema?: StandardSchemaV1;
}
```

این Propertyها آرگومان در حال پردازش را توصیف می‌کنند:

<table>
  <tr>
    <td>
      <code>type</code>
    </td>
    <td>نشان می‌دهد که آیا آرگومان یک body
      (<code>@Body()</code>)، query
      (<code>@Query()</code>)، param
      (<code>@Param()</code>) یا پارامتر سفارشی است (به
      <a routerLink="/custom-decorators">Decoratorهای سفارشی</a> مراجعه کنید).</td>
  </tr>
  <tr>
    <td>
      <code>metatype</code>
    </td>
    <td>
      Metatype آرگومان؛ برای نمونه
      <code>String</code>. اگر اعلان Type را در امضای Route Handler حذف کنید یا از JavaScript خالص استفاده کنید، این مقدار
      <code>undefined</code> خواهد بود.
    </td>
  </tr>
  <tr>
    <td>
      <code>data</code>
    </td>
    <td>رشته‌ای که به Decorator داده شده است؛ برای نمونه
      <code>@Body('string')</code>. اگر رشته‌ای به Decorator ندهید (مانند <code>@Body()</code>)، مقدار آن
      <code>undefined</code> است.</td>
  </tr>
  <tr>
    <td>
      <code>schema</code>
    </td>
    <td>
      یک Schema سازگار با Standard Schema که از طریق گزینه‌های Parameter Decorator مانند <code>@Body({{ '{' }} schema {{ '}' }})</code> یا <code>@Param('id', {{ '{' }} schema {{ '}' }})</code> پیوست شده است. در صورت پیوست نشدن Schema، مقدار آن <code>undefined</code> است.
    </td>
  </tr>
</table>

> warning **هشدار** Interfaceهای TypeScript هنگام Transpilation ناپدید می‌شوند. اگر Type یک پارامتر متد به‌جای یک کلاس به‌صورت یک Interface تعریف شده باشد، مقدار `metatype` برابر با `Object` خواهد بود.

> info **نکته** `StandardSchemaValidationPipe` داخلی از فیلد `schema` برای اعتبارسنجی آرگومان‌ها با هر کتابخانه سازگار با Standard Schema استفاده می‌کند. آرگومان‌های بدون Schema بدون تغییر عبور می‌کنند.

#### اعتبارسنجی مبتنی بر Schema

> info **نکته** در بخش‌های زیر، برای نشان دادن نحوهٔ کارکرد Pipeها، Validation Pipeها را از صفر می‌سازیم. برای اعتبارسنجی مبتنی بر Schema در محیط Production، به‌جای آن از `StandardSchemaValidationPipe` داخلی استفاده کنید. این Pipe با Zod، Valibot، ArkType و هر کتابخانه دیگری که با [Standard Schema](https://standardschema.dev/) سازگار است کار می‌کند و Schema پیوست‌شده از طریق گزینهٔ `schema` در Parameter Decoratorهایی مانند `@Body()` و `@Param()` را می‌خواند. برای جزئیات بیشتر، به [اعتبارسنجی مبتنی بر Schema](/application/validation#اعتبارسنجی-مبتنی-بر-schema) مراجعه کنید.

بیایید Validation Pipe خود را کاربردی‌تر کنیم. متد `create()` در `CatsController` را در نظر بگیرید: می‌خواهیم پیش از اجرای متد مربوط به Service، مطمئن شویم که شیء بدنهٔ POST معتبر است.

```typescript
@@filename()
@Post()
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
@@switch
@Post()
async create(@Body() createCatDto) {
  this.catsService.create(createCatDto);
}
```

پارامتر بدنهٔ `createCatDto` از نوع `CreateCatDto` است:

```typescript
@@filename(create-cat.dto)
export class CreateCatDto {
  name: string;
  age: number;
  breed: string;
}
```

هر Request به متد `create()` باید بدنهٔ معتبری داشته باشد؛ بنابراین باید سه Member شیء `createCatDto` را اعتبارسنجی کنیم. می‌توانستیم این کار را درون Route Handler انجام دهیم، اما این کار **Single Responsibility Principle** (SRP) را نقض می‌کرد.

رویکرد دیگر، ساخت یک **کلاس اعتبارسنج** و واگذاری این کار به آن است. ایراد این روش این است که باید همیشه به یاد داشته باشیم در ابتدای هر متد، اعتبارسنج را فراخوانی کنیم.

دربارهٔ Middleware اعتبارسنجی چطور؟ این کار ممکن است جواب بدهد، اما نمی‌توان یک **Middleware عمومی** ساخت که در هر Context در سراسر برنامه قابل استفاده باشد. Middleware از **Execution Context**، از جمله اینکه کدام Handler قرار است فراخوانی شود و چه پارامترهایی دارد، آگاهی ندارد.

Pipeها دقیقاً برای همین کاربرد طراحی شده‌اند؛ بنابراین Validation Pipe خود را کامل‌تر می‌کنیم.

<app-banner-courses></app-banner-courses>

#### اعتبارسنجی اشیا بر اساس Schema

چندین روش برای اعتبارسنجی اشیا به شیوه‌ای تمیز و مطابق اصل [DRY](https://en.wikipedia.org/wiki/Don%27t_repeat_yourself) وجود دارد. یکی از رویکردهای رایج، اعتبارسنجی **مبتنی بر Schema** است که در اینجا از آن استفاده می‌کنیم.

کتابخانه [Zod](https://zod.dev/) به شما امکان می‌دهد Schemaها را با یک API خوانا تعریف کنید. بیایید یک Validation Pipe بسازیم که از Schemaهای Zod استفاده می‌کند.

ابتدا پکیج مورد نیاز را نصب کنید:

```bash
$ npm install --save zod
```

کلاس زیر یک Schema را به‌عنوان آرگومان Constructor می‌گیرد و `schema.parse()` را فراخوانی می‌کند که آرگومان ورودی را بر اساس آن Schema اعتبارسنجی می‌کند.

همان‌طور که پیش‌تر اشاره شد، یک **Validation Pipe** یا مقدار را برمی‌گرداند یا یک Exception پرتاب می‌کند. این Pipe مقداری را برمی‌گرداند که Schema آن را Parse کرده است، یا در صورت ناموفق بودن اعتبارسنجی، یک `BadRequestException` پرتاب می‌کند.

بخش بعدی نشان می‌دهد که چگونه با استفاده از Decorator `@UsePipes()`، Schema مناسب را برای یک Route Handler مشخص فراهم کنید. این کار Validation Pipe را در Contextهای مختلف قابل استفادهٔ مجدد می‌کند؛ دقیقاً همان هدفی که به دنبال آن بودیم.

```typescript
@@filename()
import { PipeTransform, ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { ZodType } from 'zod';

export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodType) {}

  transform(value: unknown, metadata: ArgumentMetadata) {
    try {
      const parsedValue = this.schema.parse(value);
      return parsedValue;
    } catch (error) {
      throw new BadRequestException('Validation failed');
    }
  }
}
@@switch
import { BadRequestException } from '@nestjs/common';

export class ZodValidationPipe {
  constructor(schema) {
    this.schema = schema;
  }

  transform(value, metadata) {
    try {
      const parsedValue = this.schema.parse(value);
      return parsedValue;
    } catch (error) {
      throw new BadRequestException('Validation failed');
    }
  }
}
```

#### اتصال Validation Pipeها

پیش‌تر دیدیم چگونه Transformation Pipeها (مانند `ParseIntPipe` و بقیهٔ Pipeهای `Parse*`) را متصل کنیم. اتصال Validation Pipeها نیز به همان اندازه سرراست است.

در این حالت، می‌خواهیم Pipe را در سطح متد متصل کنیم. برای استفاده از `ZodValidationPipe` در مثال خود، باید:

1. یک Instance از `ZodValidationPipe` ایجاد کنیم
2. Zod Schema مخصوص همان Context را به Constructor آن Pipe بدهیم
3. Pipe را به متد متصل کنیم

در ادامه، نمونه‌ای از یک Zod Schema را می‌بینید:

```typescript
import { z } from 'zod';

export const createCatSchema = z.object({
  name: z.string(),
  age: z.number(),
  breed: z.string(),
});

export type CreateCatDto = z.infer<typeof createCatSchema>;
```

Pipe را با Decorator `@UsePipes()` متصل کنید:

```typescript
@@filename(cats.controller)
@Post()
@UsePipes(new ZodValidationPipe(createCatSchema))
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
@@switch
@Post()
@Bind(Body())
@UsePipes(new ZodValidationPipe(createCatSchema))
async create(createCatDto) {
  this.catsService.create(createCatDto);
}
```

> info **نکته** Decorator `@UsePipes()` از پکیج `@nestjs/common` Import می‌شود.

همچنین می‌توانید `ZodValidationPipe` را در کنار Pipeهای داخلی، به یک پارامتر مشخص متصل کنید. مثال زیر Route Parameter `id` را با `ParseIntPipe` و بدنهٔ Request را با `ZodValidationPipe` اعتبارسنجی می‌کند:

```typescript
@Put('/:id')
async update(
  @Param('id', ParseIntPipe) id: number,
  @Body(new ZodValidationPipe(createCatSchema)) body: CreateCatDto
): Promise<void> {
  this.catsService.update(id, body);
}
```

> warning **هشدار** برای استفاده از کتابخانه `zod` باید گزینهٔ `strictNullChecks` را در تنظیمات Compiler در فایل `tsconfig.json` فعال کنید.

#### Class Validator

> warning **هشدار** تکنیک‌های این بخش نیازمند TypeScript هستند و اگر برنامهٔ شما با JavaScript خالص نوشته شده باشد در دسترس نیستند.

این بخش پیاده‌سازی جایگزینی برای تکنیک اعتبارسنجی ما ارائه می‌دهد.

Nest به‌خوبی با کتابخانه [class-validator](https://github.com/typestack/class-validator) کار می‌کند که اعتبارسنجی مبتنی بر Decorator را فراهم می‌کند. اعتبارسنجی مبتنی بر Decorator به‌خوبی با قابلیت‌های **Pipe** در Nest هماهنگ می‌شود، زیرا Pipe به `metatype` آرگومان در حال پردازش دسترسی دارد. پیش از شروع، پکیج‌های مورد نیاز را نصب کنید:

```bash
$ npm i --save class-validator class-transformer
```

پس از نصب این پکیج‌ها، چند Decorator به کلاس `CreateCatDto` اضافه کنید. این کار مزیت مهم این تکنیک را نشان می‌دهد: کلاس `CreateCatDto` همچنان مرجع واحد برای شیء بدنهٔ POST باقی می‌ماند و نیازی به یک کلاس اعتبارسنجی جداگانه ندارید.

```typescript
@@filename(create-cat.dto)
import { IsString, IsInt } from 'class-validator';

export class CreateCatDto {
  @IsString()
  name: string;

  @IsInt()
  age: number;

  @IsString()
  breed: string;
}
```

> info **نکته** دربارهٔ Decoratorهای class-validator در [مستندات class-validator](https://github.com/typestack/class-validator#usage) بیشتر بخوانید.

اکنون می‌توانیم یک کلاس به نام `ValidationPipe` بسازیم که از این Decoratorها استفاده می‌کند.

```typescript
@@filename(validation.pipe)
import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }
    const object = plainToInstance(metatype, value);
    const errors = await validate(object);
    if (errors.length > 0) {
      throw new BadRequestException('Validation failed');
    }
    return value;
  }

  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Boolean, Number, Array, Object];
    return !types.includes(metatype);
  }
}
```

> info **نکته** این Pipe عمداً ساده نگه داشته شده است. نیازی نیست خودتان یک Validation Pipe عمومی بسازید: Nest به‌صورت آماده یک `ValidationPipe` توانمندتر ارائه می‌دهد که در پایان این بخش شرح داده شده است.

> warning **توجه** کد بالا از کتابخانه [class-transformer](https://github.com/typestack/class-transformer) استفاده می‌کند که توسط همان نویسندهٔ کتابخانه **class-validator** ساخته شده است و بنابراین این دو به‌خوبی با هم کار می‌کنند.

بیایید این کد را بررسی کنیم. نخست، متد `transform()` با `async` علامت‌گذاری شده است. این کار ممکن است، زیرا Nest هم از Pipeهای Synchronous و هم از Pipeهای **Asynchronous** پشتیبانی می‌کند. این متد را `async` تعریف می‌کنیم چون برخی اعتبارسنجی‌های class-validator [می‌توانند Asynchronous باشند](https://github.com/typestack/class-validator#custom-validation-classes) (Promise برمی‌گردانند).

در ادامه، از Destructuring برای استخراج فیلد `metatype` از شیء `ArgumentMetadata` استفاده می‌کنیم. با این روش، دیگر لازم نیست کل شیء `ArgumentMetadata` را دریافت کنیم و سپس در دستوری جداگانه به متغیر `metatype` مقدار بدهیم.

متد کمکی `toValidate()` هنگامی که آرگومان در حال پردازش یک Type بومی JavaScript باشد، از اعتبارسنجی صرف‌نظر می‌کند. Typeهای بومی نمی‌توانند Decorator اعتبارسنجی داشته باشند؛ بنابراین دلیلی برای اعتبارسنجی آن‌ها وجود ندارد.

سپس، از تابع `plainToInstance()` در class-transformer برای تبدیل شیء سادهٔ JavaScript آرگومان به یک شیء دارای Type استفاده می‌کنیم تا بتوانیم اعتبارسنجی را اعمال کنیم. این کار ضروری است، زیرا بدنهٔ POST ورودی، هنگام Deserialize شدن از Request شبکه، **هیچ اطلاعاتی دربارهٔ Type ندارد** (نحوهٔ کار Platform زیربنایی مانند Express همین‌گونه است). از آنجا که class-validator به Decoratorهای اعتبارسنجی تعریف‌شده روی DTO متکی است، به‌جای اعتبارسنجی یک شیء ساده، بدنهٔ ورودی را به یک Instance از کلاس دارای Decorator تبدیل می‌کنیم.

در نهایت، از آنجا که این یک **Validation Pipe** است، یا مقدار را بدون تغییر برمی‌گرداند یا یک Exception پرتاب می‌کند.

گام آخر، اتصال `ValidationPipe` است. Pipeها می‌توانند Parameter-scoped، Method-scoped، Controller-scoped یا Global-scoped باشند. پیش‌تر، Validation Pipe مبتنی بر Zod را در سطح متد و با `@UsePipes()` متصل کردیم. در مثال زیر، یک Instance از Validation Pipe همین بخش را به Decorator `@Body()` در Route Handler متصل می‌کنیم تا Pipe بدنهٔ POST را اعتبارسنجی کند.

```typescript
@@filename(cats.controller)
@Post()
async create(
  @Body(new ValidationPipe()) createCatDto: CreateCatDto,
) {
  this.catsService.create(createCatDto);
}
```

Pipeهای Parameter-scoped زمانی مفید هستند که منطق اعتبارسنجی تنها به یک پارامتر مربوط باشد.

#### Pipeهای Global-scoped

از آنجا که `ValidationPipe` طوری طراحی شده است که تا حد امکان عمومی باشد، بیشترین کاربرد آن به‌عنوان یک Pipe از نوع **Global-scoped** است که روی تمام Route Handlerها در سراسر برنامه اعمال می‌شود.

```typescript
@@filename(main)
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

> warning **توجه** در یک برنامهٔ Hybrid، متد `useGlobalPipes()` به‌صورت پیش‌فرض Pipeها را برای Microserviceهای متصل تنظیم نمی‌کند (برای تغییر این رفتار به [برنامهٔ Hybrid](/faq/hybrid-application) مراجعه کنید). در یک برنامهٔ Microservice استاندارد (غیر Hybrid)، متد `useGlobalPipes()`، Pipeها را به‌صورت سراسری ثبت می‌کند.

Pipeهای سراسری که خارج از Moduleها ثبت می‌شوند (مانند مثال بالا با `useGlobalPipes()`) نمی‌توانند وابستگی‌ها را تزریق کنند، زیرا این اتصال خارج از Context یک Module انجام می‌شود. برای حل این مسئله، می‌توانید یک Pipe سراسری را با استفاده از ساختار زیر **مستقیماً در یک Module دلخواه** ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useClass: ValidationPipe,
    },
  ],
})
export class AppModule {}
```

> info **نکته** هنگامی که از این رویکرد برای انجام Dependency Injection در Pipe استفاده می‌کنید، صرف‌نظر از اینکه آن را در کدام Module ثبت کرده باشید، Pipe در عمل سراسری خواهد بود. آن را در همان Module محل تعریف Pipe (`ValidationPipe` در مثال بالا) ثبت کنید. همچنین `useClass` تنها راه ثبت یک Provider سفارشی نیست؛ در [Providerهای سفارشی](/fundamentals/custom-providers) بیشتر بخوانید.

#### ValidationPipe داخلی

نیازی نیست خودتان یک Validation Pipe عمومی بسازید: Nest به‌صورت آماده `ValidationPipe` را فراهم می‌کند. `ValidationPipe` داخلی گزینه‌های بیشتری نسبت به نمونهٔ ساخته‌شده در این فصل دارد؛ نمونه‌ای که برای نمایش سازوکار یک Pipe سفارشی، ساده نگه داشته شده است. برای اعتبارسنجی مبتنی بر Schema نیز Nest به‌صورت داخلی `StandardSchemaValidationPipe` را ارائه می‌دهد. برای جزئیات کامل و مثال‌های متعدد به [تکنیک‌های اعتبارسنجی](/application/validation) مراجعه کنید.

#### کاربرد تبدیل

اعتبارسنجی تنها کاربرد Pipeهای سفارشی نیست. همان‌طور که در ابتدای این فصل اشاره شد، یک Pipe همچنین می‌تواند داده‌های ورودی را به قالب دلخواه **تبدیل** کند. این کار به این دلیل ممکن است که مقدار بازگشتی از متد `transform()` جایگزین مقدار قبلی آرگومان می‌شود.

این قابلیت چه زمانی مفید است؟ گاهی اوقات داده‌های ارسال‌شده از سمت Client پیش از آنکه Route Handler بتواند آن‌ها را پردازش کند نیاز به تغییر دارند (برای نمونه، تبدیل از رشته به عدد صحیح). همچنین ممکن است برخی فیلدهای الزامی ارسال نشده باشند و بخواهید مقادیر پیش‌فرض اعمال کنید. **Transformation Pipeها** این وظایف را با قرار دادن یک تابع پردازشی میان Request سمت Client و Route Handler انجام می‌دهند.

در ادامه یک `ParseIntPipe` ساده آمده است که یک رشته را به عدد صحیح Parse می‌کند. (همان‌طور که پیش‌تر اشاره شد، Nest یک `ParseIntPipe` داخلی و پیشرفته‌تر دارد؛ این تنها یک مثال ساده از یک Transformation Pipe سفارشی است.)

```typescript
@@filename(parse-int.pipe)
import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';

@Injectable()
export class ParseIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const val = parseInt(value, 10);
    if (isNaN(val)) {
      throw new BadRequestException('Validation failed');
    }
    return val;
  }
}
@@switch
import { Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class ParseIntPipe {
  transform(value, metadata) {
    const val = parseInt(value, 10);
    if (isNaN(val)) {
      throw new BadRequestException('Validation failed');
    }
    return val;
  }
}
```

سپس می‌توانیم این Pipe را به پارامتر انتخاب‌شده متصل کنیم:

```typescript
@@filename()
@Get(':id')
async findOne(@Param('id', new ParseIntPipe()) id) {
  return this.catsService.findOne(id);
}
@@switch
@Get(':id')
@Bind(Param('id', new ParseIntPipe()))
async findOne(id) {
  return this.catsService.findOne(id);
}
```

یکی دیگر از تبدیل‌های مفید، یافتن Entity یک **کاربر موجود** در Database با استفاده از ID ارسال‌شده در Request است:

```typescript
@@filename()
@Get(':id')
findOne(@Param('id', UserByIdPipe) userEntity: UserEntity) {
  return userEntity;
}
@@switch
@Get(':id')
@Bind(Param('id', UserByIdPipe))
findOne(userEntity) {
  return userEntity;
}
```

پیاده‌سازی این Pipe را به خواننده واگذار می‌کنیم. مانند سایر Transformation Pipeها، این Pipe یک مقدار ورودی (یک `id`) دریافت می‌کند و یک مقدار خروجی (یک شیء `UserEntity`) برمی‌گرداند. این کار با انتقال کدهای Boilerplate از Route Handler به یک Pipe قابل استفادهٔ مجدد، باعث می‌شود کد شما بیشتر حالت Declarative پیدا کند و مطابق اصل [DRY](https://en.wikipedia.org/wiki/Don%27t_repeat_yourself) باشد.

#### فراهم کردن مقادیر پیش‌فرض

به‌صورت پیش‌فرض، Pipeهای `Parse*` انتظار دارند مقدار پارامتر تعریف‌شده باشد و هنگام دریافت `null` یا `undefined` یک Exception پرتاب می‌کنند (مگر آنکه گزینهٔ `optional` آن‌ها را روی `true` تنظیم کنید). برای اینکه یک Endpoint بتواند نبود پارامترهای Query String را مدیریت کند، یک مقدار پیش‌فرض فراهم کنید تا پیش از اجرای Pipeهای `Parse*` روی آن اعمال شود. `DefaultValuePipe` برای همین منظور طراحی شده است. همان‌طور که در زیر نشان داده شده است، یک `DefaultValuePipe` را در Decorator `@Query()` پیش از Pipe `Parse*` مرتبط نمونه‌سازی کنید:

```typescript
@@filename()
@Get()
async findAll(
  @Query('activeOnly', new DefaultValuePipe(false), ParseBoolPipe) activeOnly: boolean,
  @Query('page', new DefaultValuePipe(0), ParseIntPipe) page: number,
) {
  return this.catsService.findAll({ activeOnly, page });
}
```
