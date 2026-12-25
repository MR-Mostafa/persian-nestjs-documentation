### Serialization

فرایند Serialization پیش از بازگرداندن اشیا در یک Response شبکه انجام می‌شود. این مرحله جای مناسبی برای تعریف قواعد تبدیل و پاک‌سازی داده‌هایی است که به Client ارسال می‌شوند. برای مثال، داده‌های حساس مانند رمزهای عبور باید همیشه از Response حذف شوند و برخی ویژگی‌ها ممکن است به تبدیل بیشتر نیاز داشته باشند، مانند بازگرداندن تنها زیرمجموعه‌ای از ویژگی‌های یک Entity. انجام دستی این تبدیل‌ها در هر Handler خسته‌کننده و مستعد خطاست و اطمینان از پوشش داده شدن همهٔ موارد را دشوار می‌کند.

#### مرور کلی

Nest دو Interceptor داخلی فراهم کرده است که این قواعد را به‌صورت Declarative اعمال می‌کنند:

- `ClassSerializerInterceptor` از پکیج [class-transformer](https://github.com/typestack/class-transformer) استفاده می‌کند. این Interceptor مقدار برگشتی یک Route Handler را می‌گیرد و تابع `instanceToPlain()` را روی آن اعمال می‌کند؛ این تابع Decoratorهای `class-transformer` تعریف‌شده روی کلاس Entity یا DTO را در نظر می‌گیرد. بخش نخست این فصل به این رویکرد می‌پردازد.

- `StandardSchemaSerializerInterceptor` Responseها را با یک Schema نوشته‌شده در [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/)، [ArkType](https://arktype.io/) یا هر کتابخانه دیگری که با [Standard Schema](https://standardschema.dev/) سازگار است، اعتبارسنجی و تبدیل می‌کند. بخش [Serialization مبتنی بر Schema](#serialization-مبتنی-بر-schema) را ببینید.

> info **نکته** هیچ‌یک از این دو Interceptor Responseهای [StreamableFile](/http/file-upload#streaming-files) را Serialize نمی‌کند.

یک [Response به‌صورت Stream](/http/streaming-responses#interceptors) در Routeهای HTTP شیءبه‌شیء Serialize می‌شود: هر شیئی که یک Async Generator، یک `Readable` در حالت Object Mode یا یک `ReadableStream` تولید می‌کند، پیش از ارسال به‌عنوان یک خط JSON از Interceptor عبور می‌کند. رشته‌ها و تکه‌های باینری بدون تغییر ارسال می‌شوند.

#### حذف ویژگی‌ها

فرض کنید می‌خواهید ویژگی `password` یک Entity کاربر را از تمام Responseها حذف کنید. روی Entity به شکل زیر Decorator بگذارید:

```typescript
import { Exclude } from 'class-transformer';

export class UserEntity {
  id: number;
  firstName: string;
  lastName: string;

  @Exclude()
  password: string;

  constructor(partial: Partial<UserEntity>) {
    Object.assign(this, partial);
  }
}
```

اکنون یک Controller با یک Route Handler در نظر بگیرید که نمونه‌ای از این کلاس را برمی‌گرداند:

```typescript
@UseInterceptors(ClassSerializerInterceptor)
@Get()
findOne(): UserEntity {
  return new UserEntity({
    id: 1,
    firstName: 'John',
    lastName: 'Doe',
    password: 'password',
  });
}
```

> warning **هشدار** Handler باید نمونه‌ای از کلاس را برگرداند. یک شیء سادهٔ JavaScript، مانند `{{ '{' }} user: new UserEntity() {{ '}' }}`، به‌درستی Serialize نمی‌شود. برای Serialize کردن اشیای ساده، بخش [تبدیل اشیای ساده](#تبدیل-اشیای-ساده) را ببینید.

> info **نکته** `ClassSerializerInterceptor` از `@nestjs/common` Import می‌شود.

هنگامی که به این Endpoint Request ارسال شود، Client Response زیر را دریافت می‌کند:

```json
{
  "id": 1,
  "firstName": "John",
  "lastName": "Doe"
}
```

این Interceptor را می‌توان در سطح کل برنامه نیز متصل کرد (بخش [اتصال Interceptorها](/interceptors#اتصال-interceptorها) را ببینید). این Interceptor در کنار تعریف کلاس Entity تضمین می‌کند که **هر** Route Handler که یک `UserEntity` برمی‌گرداند، ویژگی `password` را حذف کند و این قاعده در یک جا اعمال شود.

#### نمایش ویژگی‌ها

از Decorator `@Expose()` برای تعیین نام‌های مستعار برای ویژگی‌ها یا محاسبهٔ مقدار یک ویژگی با یک تابع (مشابه یک **Getter**) به شکل زیر استفاده کنید.

```typescript
@Expose()
get fullName(): string {
  return `${this.firstName} ${this.lastName}`;
}
```

#### تبدیل

برای تبدیل‌های بیشتر روی داده‌ها از Decorator `@Transform()` استفاده کنید. برای مثال، ساختار زیر به‌جای کل شیء `RoleEntity`، تنها ویژگی `name` آن را برمی‌گرداند.

```typescript
@Transform(({ value }) => value.name)
role: RoleEntity;
```

#### ارسال گزینه‌ها

برای جایگزینی رفتار پیش‌فرض توابع تبدیل، گزینه‌ها را به Decorator `@SerializeOptions()` ارسال کنید.

```typescript
@SerializeOptions({
  excludePrefixes: ['_'],
})
@Get()
findOne(): UserEntity {
  return new UserEntity();
}
```

> info **نکته** Decorator `@SerializeOptions()` از `@nestjs/common` Import می‌شود.

گزینه‌های ارسال‌شده به `@SerializeOptions()` به‌عنوان آرگومان دوم به تابع زیربنایی `instanceToPlain()` منتقل می‌شوند. در این مثال، تمام ویژگی‌هایی که با پیشوند `_` آغاز می‌شوند حذف می‌شوند.

#### تبدیل اشیای ساده

گزینهٔ `type` در `@SerializeOptions()` Responseها را پیش از Serialization به نمونه‌هایی از کلاس مشخص‌شده تبدیل می‌کند؛ بنابراین Decoratorهای `class-transformer` آن کلاس حتی زمانی که Handler یک شیء ساده برمی‌گرداند نیز اعمال می‌شوند. این کار نیاز به نمونه‌سازی از کلاس یا فراخوانی `plainToInstance()` در هر Handler را از بین می‌برد.

در مثال زیر، هر دو شاخهٔ شرطی اشیای سادهٔ JavaScript برمی‌گردانند که به نمونه‌های `UserEntity` تبدیل شده و Decoratorهای مربوط روی آن‌ها اعمال می‌شود:

```typescript
@UseInterceptors(ClassSerializerInterceptor)
@SerializeOptions({ type: UserEntity })
@Get()
findOne(@Query('id', ParseIntPipe) id: number): UserEntity {
  if (id === 1) {
    return {
      id: 1,
      firstName: 'John',
      lastName: 'Doe',
      password: 'password',
    };
  }

  return {
    id: 2,
    firstName: 'Kamil',
    lastName: 'Mysliwiec',
    password: 'password2',
  };
}
```

> info **نکته** اعلان نوع بازگشتی Handler به TypeScript امکان می‌دهد بررسی کند که شیء سادهٔ برگشتی با ساختار DTO یا Entity مطابقت دارد. تابع `plainToInstance()` این Type Checking را انجام نمی‌دهد؛ در نتیجه، ممکن است یک شیء ناسازگار شناسایی نشود.

> warning **هشدار** شکل Response بر اساس کلاس `type` تعیین می‌شود، نه بر اساس کلاس مقدار برگشتی. مقداری که نمونه‌ای از کلاس `type` نباشد، مانند نمونه‌ای از یک Entity دیگر، همانند یک شیء ساده تبدیل می‌شود: Decoratorهای کلاس خود آن مقدار (مانند `@Exclude()`) نادیده گرفته می‌شوند و ویژگی‌هایی که کلاس `type` تعریف نکرده است بدون تغییر کپی می‌شوند. برای ارسال تنها ویژگی‌های کلاس `type`، روی هر یک از آن‌ها Decorator `@Expose()` بگذارید و `excludeExtraneousValues: true` را به گزینه‌های همان Decorator `@SerializeOptions()` اضافه کنید.


#### Serialization مبتنی بر Schema

`StandardSchemaSerializerInterceptor` ساختار Responseها را به‌جای Decoratorهای کلاس، با یک Schema تعیین می‌کند. Schema دقیقاً مشخص می‌کند چه داده‌ای از API خارج می‌شود: این Interceptor مقدار برگشتی Route Handler را از Schema عبور می‌دهد و خروجی Schema را به Client ارسال می‌کند. همچنین هر نوع Schema را که مشخصات [Standard Schema](https://standardschema.dev/) را پیاده‌سازی کرده باشد می‌پذیرد. مثال‌های این بخش از Zod استفاده می‌کنند.

از آنجا که `z.object()` ویژگی‌هایی را که در Schema تعریف نشده‌اند حذف می‌کند، یک Schema Response در عین حال نقش یک Allowlist را نیز دارد. Schema زیر تضمین می‌کند که `password` کاربر هرگز ارسال نشود، حتی زمانی که Service کل ردیف Database را برمی‌گرداند:

```typescript
@@filename(user-response.schema)
import { z } from 'zod';

export const userResponseSchema = z.object({
  id: z.number(),
  firstName: z.string(),
  lastName: z.string(),
});

export type UserResponse = z.infer<typeof userResponseSchema>;
```

این Interceptor را متصل کنید و Schema را با گزینهٔ `schema` در Decorator `@SerializeOptions()` انتخاب کنید:

```typescript
@@filename(users.controller)
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { userResponseSchema } from './user-response.schema.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseInterceptors(StandardSchemaSerializerInterceptor)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  @SerializeOptions({ schema: userResponseSchema })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Get()
  @SerializeOptions({ schema: userResponseSchema })
  findAll() {
    return this.usersService.findAll();
  }
}
```

Service رکوردهای کاربری را برمی‌گرداند که شامل ویژگی `password` هستند، اما Client فقط ویژگی‌های تعریف‌شده را دریافت می‌کند:

```json
{
  "id": 1,
  "firstName": "John",
  "lastName": "Doe"
}
```

هنگامی که یک Handler (مانند `findAll()`) آرایه‌ای برمی‌گرداند، این Interceptor، Schema را روی **هر عنصر** اعمال می‌کند، همان‌طور که روی هر شیء در یک [Response به‌صورت Stream](/http/streaming-responses#interceptors) در Routeهای HTTP عمل می‌کند. Schema یک عنصر واحد را ارسال کنید، نه Schema یک آرایه را.

مقادیر `null`، `undefined`، مقادیر Primitive و Responseهای `StreamableFile` بدون تغییر ارسال می‌شوند؛ Responseهای Handlerهایی که Schema ندارند نیز به همین ترتیب هستند.

#### تبدیل Responseها با Schemaها

تبدیل‌های Schema همان کار `@Expose()` و `@Transform()` را در کلاس‌ها انجام می‌دهند. Schema زیر یک ویژگی محاسبه‌شدهٔ `fullName` اضافه می‌کند و شیء تودرتوی `role` را با نام آن جایگزین می‌کند:

```typescript
@@filename(user-response.schema)
import { z } from 'zod';

export const userResponseSchema = z
  .object({
    id: z.number(),
    firstName: z.string(),
    lastName: z.string(),
    role: z.object({ id: z.number(), name: z.string() }),
  })
  .transform((user) => ({
    id: user.id,
    fullName: `${user.firstName} ${user.lastName}`,
    role: user.role.name,
  }));
```

برای کاربری با نقش `admin`، Client Response زیر را دریافت می‌کند:

```json
{
  "id": 1,
  "fullName": "John Doe",
  "role": "admin"
}
```

همین Schema در Valibot با استفاده از `v.pipe()` و `v.transform()` نوشته می‌شود:

```typescript
import * as v from 'valibot';

export const userResponseSchema = v.pipe(
  v.object({
    id: v.number(),
    firstName: v.string(),
    lastName: v.string(),
    role: v.object({ id: v.number(), name: v.string() }),
  }),
  v.transform((user) => ({
    id: user.id,
    fullName: `${user.firstName} ${user.lastName}`,
    role: user.role.name,
  })),
);
```

#### اتصال Schema Serializer

`@SerializeOptions()` می‌تواند علاوه بر Route Handler، روی کلاس Controller نیز قرار گیرد. Schema تنظیم‌شده روی کلاس برای تمام Handlerهای آن اعمال می‌شود و Schema تنظیم‌شده روی یک Handler اولویت دارد:

```typescript
@Controller('users')
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: userResponseSchema })
export class UsersController {}
```

برای اتصال این Interceptor در سطح کل برنامه، نمونهٔ `Reflector` را به آن ارسال کنید؛ Interceptor از این نمونه برای خواندن Metadata مربوط به `@SerializeOptions()` استفاده می‌کند:

```typescript
@@filename(main)
const app = await NestFactory.create(AppModule);
app.useGlobalInterceptors(
  new StandardSchemaSerializerInterceptor(app.get(Reflector)),
);
```

به‌عنوان جایگزین، همان‌طور که در [اتصال Interceptorها](/interceptors#اتصال-interceptorها) توضیح داده شده است، آن را با Token `APP_INTERCEPTOR` ثبت کنید تا Nest، `Reflector` را برای شما تزریق کند. Handlerهایی که Schema ندارند تحت تأثیر Interceptor سراسری قرار نمی‌گیرند.

Constructor این Interceptor گزینه‌های پیش‌فرض را نیز می‌پذیرد؛ این گزینه‌ها زمانی اعمال می‌شوند که نه Handler و نه Controller آن هیچ‌گونه Schema تنظیم نکرده باشند:

<table>
  <tr>
    <td><code>schema</code></td>
    <td>Schema پیش‌فرضی که زمانی استفاده می‌شود که <code>@SerializeOptions()</code> هیچ‌گونه Schema ارائه نداده باشد.</td>
  </tr>
  <tr>
    <td><code>validateOptions</code></td>
    <td>اگر کتابخانه از این گزینه‌ها پشتیبانی کند، آن‌ها به متد <code>~standard.validate()</code> در Schema ارسال می‌شوند. یک Handler می‌تواند آن‌ها را با گزینهٔ <code>validateOptions</code> در <code>@SerializeOptions()</code> جایگزین کند.</td>
  </tr>
</table>

#### خطاهای Serialization

اگر Response با Schema خود مطابقت نداشته باشد، مثلاً یکی از ویژگی‌های یک رکورد وجود نداشته باشد یا نوع آن اشتباه باشد، اشکال از Server است و ارتباطی به Request ندارد. در این حالت، Interceptor خطایی پرتاب می‌کند که ایرادهای Schema را فهرست می‌کند و Client به‌جای داده‌هایی که به‌طور ناقص Serialize شده‌اند، Response `500 Internal Server Error` دریافت می‌کند. پیام خطا به‌همراه این ایرادها توسط Exception Filter پیش‌فرض Log می‌شود.

یک مثال عملی که از Valibot استفاده می‌کند [در اینجا](https://github.com/nestjs/nest/tree/master/sample/36-valibot-serializer) موجود است.

#### مثال

یک مثال عملی از `ClassSerializerInterceptor` [در اینجا](https://github.com/nestjs/nest/tree/master/sample/21-serializer) موجود است.

#### WebSocketها و Microserviceها

اگرچه مثال‌های این فصل بر پایهٔ برنامه‌های HTTP (مانند Express یا Fastify) هستند، هم `ClassSerializerInterceptor` و هم `StandardSchemaSerializerInterceptor` برای WebSocketها و Microserviceها، صرف‌نظر از نوع Transport، دقیقاً به همین شکل عمل می‌کنند. استثنا مربوط به Stream است: تنها در Routeهای HTTP هر شیئی که Stream تولید می‌کند Serialize می‌شود و سایر Transportها، مانند WebSocketها، Microserviceها و Subscriptionهای GraphQL، Stream را دقیقاً همان‌گونه که Handler برگردانده است دریافت می‌کنند.

#### اطلاعات بیشتر

دربارهٔ Decoratorها و گزینه‌های موجود در مخزن [class-transformer](https://github.com/typestack/class-transformer) بیشتر بخوانید. برای کتابخانه‌های Schema، به مستندات [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/) و [ArkType](https://arktype.io/) مراجعه کنید.
