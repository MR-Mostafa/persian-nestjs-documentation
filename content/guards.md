### Guardها

یک Guard، یک کلاس است که Decorator `@Injectable()` روی آن قرار گرفته و Interface `CanActivate` را پیاده‌سازی می‌کند.

<figure><img class="illustrative-image" src="/assets/Guards_1.png" /></figure>

Guardها یک **مسئولیت واحد** دارند: آن‌ها بر پایهٔ شرایط موجود در Runtime (مانند دسترسی‌ها، نقش‌ها یا ACLها) تعیین می‌کنند که آیا یک Request مشخص توسط Route Handler پردازش شود یا خیر. به این فرایند اغلب **Authorization** گفته می‌شود. در برنامه‌های سنتی Express، معمولاً [Middleware](/middleware) مسئولیت Authorization و **Authentication** را بر عهده داشت. این دو مفهوم به هم نزدیک‌اند و معمولاً در کنار هم به کار می‌روند. Middleware گزینهٔ مناسبی برای Authentication است، زیرا کارهایی مانند اعتبارسنجی یک Token و اضافه کردن Propertyها به شیء `request` به یک Route Context خاص (و Metadata آن) وابسته نیستند.

با این حال، Middleware ذاتاً از Context بی‌اطلاع است: نمی‌داند پس از فراخوانی `next()` کدام Handler اجرا خواهد شد. در مقابل، **Guardها** به Instance مربوط به `ExecutionContext` دسترسی دارند و بنابراین دقیقاً می‌دانند چه چیزی در ادامه اجرا می‌شود. Guardها نیز مانند Exception Filterها، Pipeها و Interceptorها به شما امکان می‌دهند منطق پردازشی را به‌صورت Declarative و دقیقاً در نقطهٔ مناسب از چرخهٔ Request/Response قرار دهید. این ویژگی به DRY ماندن کد شما کمک می‌کند.

> info **نکته** Guardها **پس از** تمام Middlewareها، اما **پیش از** هر Interceptor یا Pipe اجرا می‌شوند.

#### Authorization Guard

همان‌طور که اشاره شد، **Authorization** یکی از کاربردهای رایج Guardها است، زیرا Routeهای مشخص باید تنها زمانی در دسترس باشند که فراخوانی‌کننده (معمولاً یک کاربر احراز هویت‌شدهٔ مشخص) دسترسی‌های کافی داشته باشد. `AuthGuard` که اکنون می‌سازیم، فرض می‌کند کاربر احراز هویت شده و در نتیجه یک Token در Headerهای Request قرار دارد. این Guard، Token را استخراج و اعتبارسنجی می‌کند و بر اساس اطلاعات استخراج‌شده تصمیم می‌گیرد که آیا Request می‌تواند ادامه یابد یا خیر.

```typescript
@@filename(auth.guard)
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = context.switchToHttp().getRequest();
    return validateRequest(request);
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthGuard {
  async canActivate(context) {
    const request = context.switchToHttp().getRequest();
    return validateRequest(request);
  }
}
```

> info **نکته** برای مشاهدهٔ یک مثال واقعی از سازوکار Authentication، به فصل [Authentication](/security/authentication) مراجعه کنید. برای یک مثال پیشرفته‌تر از Authorization نیز فصل [Authorization](/security/authorization) را ببینید.

منطق درون تابع `validateRequest()` می‌تواند به هر اندازه که نیاز است ساده یا پیچیده باشد. هدف این مثال نشان دادن جایگاه Guardها در چرخهٔ Request/Response است.

هر Guard باید متد `canActivate()` را پیاده‌سازی کند. این متد با برگرداندن یک مقدار Boolean مشخص می‌کند که آیا Request فعلی مجاز است یا نه. این مقدار به‌صورت Synchronous یا به‌صورت Asynchronous (از طریق `Promise` یا `Observable`) برگردانده می‌شود. Nest از مقدار بازگشتی برای تصمیم‌گیری دربارهٔ گام بعدی استفاده می‌کند:

- اگر `true` برگرداند، Request پردازش می‌شود.
- اگر `false` برگرداند، Nest این Request را رد می‌کند.

<app-banner-enterprise></app-banner-enterprise>

#### Execution Context

متد `canActivate()` یک آرگومان می‌گیرد که همان Instance مربوط به `ExecutionContext` است. `ExecutionContext` از `ArgumentsHost` ارث‌بری می‌کند که پیش‌تر در فصل Exception Filterها آن را بررسی کردیم. نمونهٔ بالا از همان متد‌های کمکی تعریف‌شده روی `ArgumentsHost` برای دریافت ارجاعی به شیء `Request` استفاده می‌کند. برای اطلاعات بیشتر دربارهٔ این موضوع، به بخش **Arguments Host** در فصل [Exception Filterها](/exception-filters#arguments-host) مراجعه کنید.

`ExecutionContext` با ارث‌بری از `ArgumentsHost` چندین متد کمکی اضافه می‌کند که جزئیات بیشتری دربارهٔ فرایند اجرای فعلی فراهم می‌کنند. این جزئیات به شما کمک می‌کنند Guardهای عمومی‌تری بسازید که در مجموعهٔ گسترده‌ای از Controllerها، متد‌ها و Execution Contextها کار کنند. برای آشنایی بیشتر با `ExecutionContext`، به فصل [Execution Context](/fundamentals/execution-context) مراجعه کنید.

#### Authentication مبتنی بر نقش

بیایید یک Guard کاربردی‌تر بسازیم که تنها به کاربران دارای یک نقش مشخص اجازهٔ دسترسی بدهد. ابتدا یک قالب پایه برای Guard می‌سازیم و در بخش‌های بعدی آن را تکمیل می‌کنیم. فعلاً این Guard به تمام Requestها اجازهٔ عبور می‌دهد:

```typescript
@@filename(roles.guard)
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    return true;
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class RolesGuard {
  canActivate(context) {
    return true;
  }
}
```

#### اتصال Guardها

Guardها نیز مانند Pipeها و Exception Filterها می‌توانند Controller-scoped، Method-scoped یا Global-scoped باشند. در ادامه، با استفاده از Decorator `@UseGuards()` یک Guard به‌صورت Controller-scoped تنظیم می‌کنیم. این Decorator یک Guard یا فهرستی جداشده با ویرگول از Guardها را می‌پذیرد؛ بنابراین می‌توانید مجموعه‌ای از Guardها را با یک اعلان اعمال کنید.

```typescript
@@filename()
@Controller('cats')
@UseGuards(RolesGuard)
export class CatsController {}
```

> info **نکته** Decorator `@UseGuards()` از پکیج `@nestjs/common` Import می‌شود.

در کد بالا، کلاس `RolesGuard` را (به‌جای یک Instance) ارسال کردیم و مسئولیت نمونه‌سازی را بر عهدهٔ Framework گذاشتیم تا استفاده از Dependency Injection ممکن شود. درست مانند Pipeها و Exception Filterها، می‌توانید به‌طور مستقیم یک Instance ایجاد و ارسال کنید:

```typescript
@@filename()
@Controller('cats')
@UseGuards(new RolesGuard())
export class CatsController {}
```

ساختار بالا، Guard را به تمام Handlerهای تعریف‌شده در این Controller متصل می‌کند. برای اعمال Guard تنها روی یک متد مشخص، از Decorator `@UseGuards()` در **سطح متد** استفاده کنید.

برای تنظیم یک Guard سراسری، از متد `useGlobalGuards()` روی Instance برنامهٔ Nest استفاده کنید:

```typescript
@@filename()
const app = await NestFactory.create(AppModule);
app.useGlobalGuards(new RolesGuard());
```

> warning **توجه** در یک برنامهٔ Hybrid، متد `useGlobalGuards()` به‌صورت پیش‌فرض Guardها را برای Microserviceهای متصل تنظیم نمی‌کند (برای تغییر این رفتار به [برنامهٔ Hybrid](/faq/hybrid-application) مراجعه کنید). در یک برنامهٔ Microservice استاندارد (غیر Hybrid)، متد `useGlobalGuards()`، Guardها را به‌صورت سراسری ثبت می‌کند.

Guardهای سراسری برای تمام Controllerها و همهٔ Route Handlerهای برنامه اعمال می‌شوند. با این حال، یک Guard سراسری که خارج از Moduleها ثبت شود (مانند مثال بالا با `useGlobalGuards()`) نمی‌تواند وابستگی‌ها را تزریق کند، زیرا ثبت آن خارج از Context یک Module انجام می‌شود. برای حل این مسئله، Guard را با استفاده از ساختار زیر مستقیماً در یک Module دلخواه ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
```

> info **نکته** هنگامی که از این رویکرد برای انجام Dependency Injection در Guard استفاده می‌کنید، صرف‌نظر از اینکه آن را در کدام Module ثبت کرده باشید، Guard سراسری خواهد بود. توصیه می‌کنیم آن را در همان Module محل تعریف Guard (`RolesGuard` در مثال بالا) ثبت کنید. همچنین `useClass` تنها راه ثبت یک Provider سفارشی نیست. برای اطلاعات بیشتر به [Providerهای سفارشی](/fundamentals/custom-providers) مراجعه کنید.

> info **نکته** می‌توانید Token `APP_GUARD` را چندین بار (در یک Module یا در Moduleهای مختلف) ثبت کنید؛ هر Guard ثبت‌شده برای هر Request و به ترتیب ثبت اجرا می‌شود. `APP_GUARD` (مانند سایر Tokenهای `APP_*`) یک Pseudo-provider است که Framework آن را هنگام Bootstrap مصرف می‌کند: بعداً نمی‌توان آن را با `app.get()` بازیابی کرد یا در جای دیگری تزریق کرد.

> info **نکته** Guardهای Request-scoped و Transient که با `APP_GUARD` ثبت می‌شوند (و سایر Enhancerهای ثبت‌شده با Tokenهای `APP_*`) روی Controllerها، Gatewayها و Resolverها اعمال می‌شوند. روی Handlerهایی که یک Integration در سایر Providerها پیدا می‌کند، مانند Queue Consumerها، فقط Guardها و سایر Enhancerهای Default-scoped اعمال می‌شوند.

#### تعیین نقش‌ها برای هر Handler

`RolesGuard` ما کار می‌کند، اما هنوز چندان هوشمند نیست: از مهم‌ترین قابلیت Guard، یعنی [Execution Context](/fundamentals/execution-context)، بهره نمی‌برد. این Guard اطلاعی از نقش‌ها یا اینکه کدام نقش‌ها برای هر Handler مجاز هستند ندارد. برای نمونه، `CatsController` ممکن است برای Routeهای مختلف، سیاست‌های دسترسی متفاوتی داشته باشد. برخی Routeها ممکن است تنها برای کاربران مدیر در دسترس باشند، در حالی که برخی دیگر در دسترس همه هستند. چگونه می‌توانیم نقش‌ها را به‌شیوه‌ای انعطاف‌پذیر و قابل استفادهٔ مجدد به Routeها متصل کنیم؟

در اینجا **Metadata سفارشی** به کار می‌آید (به [Reflection و Metadata](/fundamentals/execution-context#reflection-و-metadata) مراجعه کنید). Nest به شما امکان می‌دهد **Metadata** سفارشی را از طریق Decoratorهای ساخته‌شده با Static متد `Reflector.createDecorator()` یا از طریق Decorator داخلی `@SetMetadata()` به Route Handlerها پیوست کنید.

برای نمونه، بیایید با متد `Reflector.createDecorator()` یک Decorator به نام `@Roles()` بسازیم که Metadata را به Handler پیوست کند. `Reflector` به‌صورت آماده توسط Framework فراهم شده و از پکیج `@nestjs/core` Export شده است.

```ts
@@filename(roles.decorator)
import { Reflector } from '@nestjs/core';

export const Roles = Reflector.createDecorator<string[]>();
```

Decorator `Roles` تابعی است که یک آرگومان از نوع `string[]` می‌گیرد.

برای استفاده از این Decorator، آن را روی Handler قرار دهید:

```typescript
@@filename(cats.controller)
@Post()
@Roles(['admin'])
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
@@switch
@Post()
@Roles(['admin'])
@Bind(Body())
async create(createCatDto) {
  this.catsService.create(createCatDto);
}
```

در اینجا Metadata مربوط به Decorator `Roles` را به متد `create()` پیوست کردیم تا نشان دهیم تنها کاربران دارای نقش `admin` باید اجازهٔ دسترسی به این Route را داشته باشند.

همچنین می‌توانید به‌جای استفاده از متد `Reflector.createDecorator()`، از Decorator داخلی `@SetMetadata()` استفاده کنید. برای اطلاعات بیشتر، بخش [رویکرد سطح پایین](/fundamentals/execution-context#low-level-approach) را ببینید.

#### کنار هم قرار دادن همهٔ اجزا

اکنون بیایید این بخش‌ها را در `RolesGuard` کنار هم بگذاریم. در حال حاضر، این Guard در همهٔ حالت‌ها `true` برمی‌گرداند و اجازه می‌دهد هر Request ادامه یابد. می‌خواهیم مقدار بازگشتی را بر اساس مقایسهٔ **نقش‌های اختصاص‌یافته به کاربر فعلی** با نقش‌های مورد نیاز برای Route در حال پردازش، شرطی کنیم. برای دسترسی به نقش یا نقش‌های Route (Metadata سفارشی)، دوباره از کلاس `Reflector` به شکل زیر استفاده می‌کنیم:

```typescript
@@filename(roles.guard)
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from './roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get(Roles, context.getHandler());
    if (!roles) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    return matchRoles(roles, user.roles);
  }
}
@@switch
import { Injectable, Dependencies } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from './roles.decorator.js';

@Injectable()
@Dependencies(Reflector)
export class RolesGuard {
  constructor(reflector) {
    this.reflector = reflector;
  }

  canActivate(context) {
    const roles = this.reflector.get(Roles, context.getHandler());
    if (!roles) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    return matchRoles(roles, user.roles);
  }
}
```

> info **نکته** در برنامه‌های Node.js، رویهٔ رایج این است که کاربر مجاز را به شیء `request` پیوست کنند. بنابراین نمونهٔ بالا فرض می‌کند `request.user` حاوی Instance کاربر و نقش‌های او است. در برنامهٔ خودتان، احتمالاً این کار را در یک **Authentication Guard** سفارشی (یا Middleware) انجام می‌دهید. برای اطلاعات بیشتر دربارهٔ این موضوع، به فصل [Authentication](/security/authentication) مراجعه کنید.

> warning **هشدار** تابع `matchRoles()` توسط Nest فراهم نشده است. منطق آن می‌تواند به هر اندازه که برنامهٔ شما نیاز دارد ساده یا پیچیده باشد؛ هدف این مثال نشان دادن جایگاه Guardها در چرخهٔ Request/Response است.

برای جزئیات بیشتر دربارهٔ استفاده از `Reflector` متناسب با Context، به بخش [Reflection و Metadata](/fundamentals/execution-context#reflection-و-metadata) در فصل **Execution Context** مراجعه کنید.

اگر کاربر برای دسترسی به یک Endpoint مجوز کافی نداشته باشد و به آن Request بفرستد، Nest به‌طور خودکار Response زیر را برمی‌گرداند:

```json
{
  "statusCode": 403,
  "message": "Forbidden resource",
  "error": "Forbidden"
}
```

در پس‌زمینه، هنگامی که یک Guard مقدار `false` برمی‌گرداند، Framework یک `ForbiddenException` پرتاب می‌کند. برای برگرداندن Response خطای متفاوت، به‌جای آن Exception دلخواهتان را پرتاب کنید. برای نمونه:

```typescript
throw new UnauthorizedException();
```

هر Exception پرتاب‌شده از سوی یک Guard، توسط [لایهٔ Exceptionها](/exception-filters) (Exception Filter سراسری و هر Exception Filter اعمال‌شده روی Context فعلی) مدیریت می‌شود.

> info **نکته** برای مشاهدهٔ یک مثال واقعی از نحوهٔ پیاده‌سازی Authorization، به فصل [Authorization](/security/authorization) مراجعه کنید.
