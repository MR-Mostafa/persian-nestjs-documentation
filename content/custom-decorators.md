### Decoratorهای سفارشی Route

Nest بر پایهٔ قابلیتی از زبان به نام **Decoratorها** ساخته شده است. Decoratorها در بسیاری از زبان‌های برنامه‌نویسی مفهومی جاافتاده هستند، اما در JavaScript هنوز نسبتاً جدید محسوب می‌شوند. برای آشنایی عمیق‌تر با نحوهٔ کارکرد Decoratorها، [این مقاله](https://medium.com/google-developers/exploring-es7-decorators-76ecb65fb841) را ببینید. در ادامه یک تعریف ساده آمده است:

<blockquote class="external">
  یک Decorator در ES2016 عبارتی است که یک تابع برمی‌گرداند و می‌تواند Target، Name و Property Descriptor را به‌عنوان آرگومان دریافت کند.
  برای اعمال آن، کاراکتر <code>@</code> را در ابتدای Decorator قرار می‌دهید و آن را دقیقاً بالای بخشی می‌گذارید که قصد Decorate کردن آن را دارید.
  Decoratorها را می‌توان برای یک کلاس، یک متد یا یک Property تعریف کرد.
</blockquote>

#### Param Decoratorها

Nest مجموعه‌ای از **Param Decoratorها** را فراهم می‌کند که می‌توانید در Route Handlerهای HTTP از آن‌ها استفاده کنید. جدول زیر فهرست آن‌ها را در کنار اشیای سادهٔ Express (یا Fastify) معادل هر یک نشان می‌دهد:

<table>
  <tbody>
    <tr>
      <td><code>@Request(), @Req()</code></td>
      <td><code>req</code></td>
    </tr>
    <tr>
      <td><code>@Response(), @Res()</code></td>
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
      <td><code>@Param(param?: string)</code></td>
      <td><code>req.params</code> / <code>req.params[param]</code></td>
    </tr>
    <tr>
      <td><code>@Body(param?: string)</code></td>
      <td><code>req.body</code> / <code>req.body[param]</code></td>
    </tr>
    <tr>
      <td><code>@Query(param?: string)</code></td>
      <td><code>req.query</code> / <code>req.query[param]</code></td>
    </tr>
    <tr>
      <td><code>@Headers(param?: string)</code></td>
      <td><code>req.headers</code> / <code>req.headers[param]</code></td>
    </tr>
    <tr>
      <td><code>@Ip()</code></td>
      <td><code>req.ip</code></td>
    </tr>
    <tr>
      <td><code>@HostParam(param?: string)</code></td>
      <td><code>req.hosts</code> / <code>req.hosts[param]</code></td>
    </tr>
  </tbody>
</table>

همچنین می‌توانید **Decoratorهای سفارشی** خودتان را بسازید. برای اینکه ببینید این کار چرا مفید است، الگویی رایج در برنامه‌های Node.js را در نظر بگیرید: Propertyها به شیء **Request** اضافه می‌شوند و سپس در هر Route Handler به‌صورت دستی با کدی شبیه به زیر استخراج می‌شوند:

```typescript
const user = req.user;
```

برای اینکه کد شما خواناتر و شفاف‌تر شود، می‌توانید یک Decorator به نام `@User()` بسازید و در تمام Controllerهای خود دوباره از آن استفاده کنید:

```typescript
@@filename(user.decorator)
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const User = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
```

سپس می‌توانید هر جا که نیاز داشتید از آن استفاده کنید:

```typescript
@@filename()
@Get()
async findOne(@User() user: UserEntity) {
  console.log(user);
}
@@switch
@Get()
@Bind(User())
async findOne(user) {
  console.log(user);
}
```

#### ارسال داده

هنگامی که رفتار Decorator شما به شرط خاصی وابسته است، از پارامتر `data` برای ارسال آرگومان به Factory Function آن Decorator استفاده کنید. یکی از کاربردهای آن، ساخت یک Decorator سفارشی است که یک Property را بر اساس کلید از شیء Request استخراج می‌کند. برای نمونه، فرض کنید [لایهٔ Authentication](/security/authentication#read-the-current-user) شما Requestها را اعتبارسنجی می‌کند و یک Entity کاربر را به شیء Request اضافه می‌کند. Entity کاربر برای یک Request احراز هویت‌شده ممکن است به این شکل باشد:

```json
{
  "id": 101,
  "firstName": "Alan",
  "lastName": "Turing",
  "email": "alan@email.com",
  "roles": ["admin"]
}
```

بیایید یک Decorator تعریف کنیم که نام یک Property را به‌عنوان کلید دریافت کند و در صورت وجود، مقدار متناظر آن را برگرداند (یا اگر وجود نداشت یا شیء `user` ایجاد نشده بود، `undefined` برگرداند):

```typescript
@@filename(user.decorator)
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const User = createParamDecorator(
  (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    return data ? user?.[data] : user;
  },
);
@@switch
import { createParamDecorator } from '@nestjs/common';

export const User = createParamDecorator((data, ctx) => {
  const request = ctx.switchToHttp().getRequest();
  const user = request.user;

  return data ? user && user[data] : user;
});
```

سپس می‌توانید از طریق Decorator `@User()` در Controller به یک Property خاص دسترسی پیدا کنید:

```typescript
@@filename()
@Get()
async findOne(@User('firstName') firstName: string) {
  console.log(`Hello ${firstName}`);
}
@@switch
@Get()
@Bind(User('firstName'))
async findOne(firstName) {
  console.log(`Hello ${firstName}`);
}
```

می‌توانید از همین Decorator با کلیدهای مختلف برای دسترسی به Propertyهای متفاوت استفاده کنید. اگر شیء `user` ساختاری تودرتو یا پیچیده داشته باشد، این رویکرد پیاده‌سازی Route Handler را ساده‌تر و خواناتر می‌کند.

> info **نکته** `createParamDecorator<T>()` به‌صورت Generic تعریف شده است؛ بنابراین می‌توانید Type Safety را به‌طور صریح اعمال کنید، برای نمونه: `createParamDecorator<string>((data, ctx) => ...)`. به‌عنوان جایگزین، می‌توانید Type پارامتر را در Factory Function مشخص کنید، برای نمونه: `createParamDecorator((data: string, ctx) => ...)`. اگر هر دو را حذف کنید، Type پارامتر `data` به‌صورت `any` در نظر گرفته می‌شود.

#### کار با Pipeها

Nest با Param Decoratorهای سفارشی دقیقاً مانند Param Decoratorهای داخلی (`@Body()`، `@Param()` و `@Query()`) رفتار می‌کند. این یعنی Pipeها برای پارامترهایی که با Decoratorهای سفارشی نشانه‌گذاری شده‌اند (در مثال‌های ما، آرگومان `user`) نیز اجرا می‌شوند. همچنین می‌توانید یک Pipe را مستقیماً روی Decorator سفارشی اعمال کنید:

```typescript
@@filename()
@Get()
async findOne(
  @User(new ValidationPipe({ validateCustomDecorators: true }))
  user: UserEntity,
) {
  console.log(user);
}
@@switch
@Get()
@Bind(User(new ValidationPipe({ validateCustomDecorators: true })))
async findOne(user) {
  console.log(user);
}
```

> info **نکته** به‌صورت پیش‌فرض، `ValidationPipe` آرگومان‌هایی را که با Decoratorهای سفارشی نشانه‌گذاری شده‌اند اعتبارسنجی نمی‌کند. به همین دلیل در مثال بالا گزینهٔ `validateCustomDecorators` روی `true` تنظیم شده است.

Decoratorهای سفارشی گزینهٔ `schema` مربوط به Param Decoratorهای داخلی را نیز می‌پذیرند. یک Schema سازگار با [Standard Schema](https://standardschema.dev/) مانند Zod Schema ارسال کنید تا `StandardSchemaValidationPipe` با گزینهٔ فعال `validateCustomDecorators`، مقدار Decorator را بر اساس همان Schema اعتبارسنجی کند:

```typescript
@Get()
async findOne(@User('email', { schema: z.email() }) email: string) {
  console.log(email);
}
```

برای جزئیات بیشتر به [اعتبارسنجی Decoratorهای سفارشی](/application/validation#اعتبارسنجی-decoratorهای-سفارشی) مراجعه کنید.

#### ترکیب Decoratorها

Nest تابع کمکی `applyDecorators()` را برای ترکیب چندین Decorator فراهم می‌کند. برای نمونه، فرض کنید می‌خواهید تمام Decoratorهای مرتبط با Authentication را در یک Decorator واحد ترکیب کنید:

```typescript
@@filename(auth.decorator)
import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';

export function Auth(...roles: Role[]) {
  return applyDecorators(
    SetMetadata('roles', roles),
    UseGuards(AuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
  );
}
@@switch
import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';

export function Auth(...roles) {
  return applyDecorators(
    SetMetadata('roles', roles),
    UseGuards(AuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
  );
}
```

سپس می‌توانید از این Decorator سفارشی `@Auth()` به شکل زیر استفاده کنید:

```typescript
@Get('users')
@Auth('admin')
findAllUsers() {}
```

این کار هر چهار Decorator را با یک اعلان واحد اعمال می‌کند.

> warning **هشدار** Decorator `@ApiHideProperty()` از پکیج `@nestjs/swagger` قابل ترکیب نیست و با تابع `applyDecorators()` به‌درستی کار نمی‌کند.
