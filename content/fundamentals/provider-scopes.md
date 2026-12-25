### Injection Scopeها

اگر از زبان برنامه‌نویسی دیگری به Nest آمده‌اید، شاید برایتان عجیب باشد که در Nest تقریباً همه‌چیز میان Requestهای ورودی به اشتراک گذاشته می‌شود: Connection Pool پایگاه داده، Serviceهای Singleton دارای State سراسری و مواردی از این دست. Node.js از مدل Request/Response چندنخی و Stateless پیروی نمی‌کند؛ مدلی که در آن هر Request در یک Thread جداگانه پردازش می‌شود. بنابراین استفاده از Instanceهای Singleton در برنامه‌های Nest کاملاً **ایمن** است.

با این حال، موارد خاصی وجود دارد که در آن‌ها طول عمر مبتنی بر Request رفتار مطلوب است؛ برای نمونه، Cache کردن به ازای هر Request در برنامه‌های GraphQL، ردیابی Request و Multi-tenancy. Injection Scopeها به شما امکان می‌دهند طول عمر مورد نیاز خود را برای Provider تنظیم کنید.

#### Scope مربوط به Provider

یک Provider می‌تواند هر یک از Scopeهای زیر را داشته باشد:

<table>
  <tr>
    <td><code>DEFAULT</code></td>
    <td>یک Instance واحد از Provider در سراسر برنامه به اشتراک گذاشته می‌شود. طول عمر این Instance مستقیماً به Lifecycle برنامه وابسته است. پس از Bootstrap شدن برنامه، از تمام Providerهای Singleton نمونه‌سازی شده است. Scope پیش‌فرض همان Singleton است.</td>
  </tr>
  <tr>
    <td><code>REQUEST</code></td>
    <td>یک Instance جدید از Provider به‌طور انحصاری برای هر <strong>Request</strong> ورودی ساخته می‌شود. این Instance پس از پردازش Request توسط Garbage Collector جمع‌آوری می‌شود.</td>
  </tr>
  <tr>
    <td><code>TRANSIENT</code></td>
    <td>Providerهای Transient میان مصرف‌کنندگان به اشتراک گذاشته نمی‌شوند. هر مصرف‌کننده‌ای که یک Provider از نوع Transient تزریق کند، یک Instance جدید و اختصاصی دریافت می‌کند.</td>
  </tr>
</table>

> info **نکته** Scope از نوع Singleton برای بیشتر کاربردها **توصیه** می‌شود. اشتراک‌گذاری Providerها میان مصرف‌کنندگان و میان Requestها به این معنا است که می‌توان Instance را Cache کرد و مقداردهی اولیهٔ آن تنها یک بار، هنگام راه‌اندازی برنامه، انجام می‌شود.

#### نحوهٔ استفاده

Injection Scope را با ارسال Property `scope` در شیء گزینه‌های Decorator `@Injectable()` مشخص کنید:

```typescript
import { Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.REQUEST })
export class CatsService {}
```

به‌طور مشابه، برای [Providerهای سفارشی](/fundamentals/custom-providers)، Property `scope` را در شکل کامل ثبت Provider تنظیم کنید:

```typescript
{
  provide: 'CACHE_MANAGER',
  useClass: CacheManager,
  scope: Scope.TRANSIENT,
}
```

> info **نکته** Enum `Scope` را از `@nestjs/common` Import کنید.

Scope از نوع Singleton حالت پیش‌فرض است و نیازی به اعلام آن نیست. اگر می‌خواهید یک Provider را به‌طور صریح به‌صورت Singleton-scoped اعلام کنید، از مقدار `Scope.DEFAULT` برای Property `scope` استفاده کنید.

> info **نکته** از NestJS v12 به بعد، WebSocket Gatewayها از Providerهای Request-scoped پشتیبانی می‌کنند. این Scope به اتصال Socket وابسته است، نه به یک پیام واحد. بخش [Gatewayهای Request-scoped](/websockets/gateways#request-scoped-gateways) را ببینید.

> warning **توجه** برخی Providerها باید به‌صورت Singleton عمل کنند و نباید از Providerهای Request-scoped استفاده کنند، مانند [_Passport Strategyها_](/recipes/passport#request-scoped-strategies) یا _Cron Controllerها_.

#### Scope مربوط به Controller

هر Controller نیز می‌تواند Scope داشته باشد که روی تمام Route Handlerهای تعریف‌شده در آن Controller اعمال می‌شود. مانند Scope مربوط به Provider، Scope یک Controller طول عمر آن را مشخص می‌کند. برای یک Controller از نوع Request-scoped، به ازای هر Request ورودی یک Instance جدید ساخته می‌شود و پس از پردازش Request توسط Garbage Collector جمع‌آوری می‌شود.

Scope مربوط به Controller را با Property `scope` در شیء `ControllerOptions` اعلام کنید:

```typescript
@Controller({
  path: 'cats',
  scope: Scope.REQUEST,
})
export class CatsController {}
```

> warning **هشدار** Controllerها تنها از Scopeهای `DEFAULT` و `REQUEST` پشتیبانی می‌کنند. هیچ Class دیگری یک Controller را تزریق نمی‌کند؛ بنابراین Controller دارای `Scope.TRANSIENT` هرگز ساخته نمی‌شود. از NestJS v12.7 به بعد، Nest هنگام راه‌اندازی برای آن یک هشدار در Log ثبت می‌کند.

#### سلسله‌مراتب Scope

Scope از نوع `REQUEST` در زنجیرهٔ تزریق به سمت بالا سرایت می‌کند. اگر یک Controller به یک Provider از نوع Request-scoped وابسته باشد، خودش نیز Request-scoped می‌شود.

گراف وابستگی زیر را در نظر بگیرید: `CatsController <- CatsService <- CatsRepository`. اگر `CatsService` به‌صورت Request-scoped باشد (و بقیه Singleton پیش‌فرض باشند)، `CatsController` نیز Request-scoped می‌شود، زیرا به Service تزریق‌شده وابسته است. `CatsRepository`، که به `CatsService` وابسته نیست، Singleton-scoped باقی می‌ماند.

وابستگی‌های Transient-scoped از این الگو پیروی نمی‌کنند. اگر `DogsService` (که Singleton-scoped است) Provider `LoggerService` را که Transient است تزریق کند، یک Instance تازه از آن دریافت می‌کند. با این حال، `DogsService` همچنان Singleton-scoped باقی می‌ماند؛ بنابراین تزریق آن در هر جای برنامه به یک Instance جدید از `DogsService` Resolve _نمی‌شود_. اگر چنین رفتاری می‌خواهید، `DogsService` را نیز به‌طور صریح به‌عنوان `TRANSIENT` علامت‌گذاری کنید.

<app-banner-courses></app-banner-courses>

#### Request Provider

در یک برنامهٔ مبتنی بر HTTP Server (برای نمونه، با `@nestjs/platform-express` یا `@nestjs/platform-fastify`)، ممکن است هنگام استفاده از Providerهای Request-scoped بخواهید به ارجاعی از شیء اصلی Request دسترسی داشته باشید. برای این کار، شیء `REQUEST` را تزریق کنید.

Provider مربوط به `REQUEST` ذاتاً Request-scoped است؛ بنابراین هنگام استفاده از آن نیازی به مشخص کردن صریح Scope از نوع `REQUEST` ندارید (اگر مشخص کنید، نادیده گرفته می‌شود). تمام Providerهایی که به یک Provider از نوع Request-scoped وابسته باشند، به‌طور خودکار Request-scoped می‌شوند و این رفتار قابل تغییر نیست.

```typescript
import { Injectable, Scope, Inject } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';

@Injectable({ scope: Scope.REQUEST })
export class CatsService {
  constructor(@Inject(REQUEST) private request: Request) {}
}
```

به‌دلیل تفاوت‌های Platform زیربنایی و پروتکل، در برنامه‌های Microservice یا GraphQL دسترسی به Request ورودی اندکی متفاوت است. در برنامه‌های [GraphQL](/graphql/quick-start)، به‌جای `REQUEST`، `CONTEXT` را تزریق کنید:

```typescript
import { Injectable, Scope, Inject } from '@nestjs/common';
import { CONTEXT } from '@nestjs/graphql';

@Injectable({ scope: Scope.REQUEST })
export class CatsService {
  constructor(@Inject(CONTEXT) private context) {}
}
```

سپس مقدار `context` خود را (در `GraphQLModule`) طوری پیکربندی کنید که `request` را به‌عنوان یک Property در بر داشته باشد.

#### Inquirer Provider

برای دریافت Class محل ساخت یک Provider (برای نمونه در Providerهای Logging یا Metrics)، Token `INQUIRER` را تزریق کنید:

```typescript
import { Inject, Injectable, Scope } from '@nestjs/common';
import { INQUIRER } from '@nestjs/core';

@Injectable({ scope: Scope.TRANSIENT })
export class HelloService {
  constructor(@Inject(INQUIRER) private parentClass: object) {}

  sayHello(message: string) {
    console.log(`${this.parentClass?.constructor?.name}: ${message}`);
  }
}
```

سپس به شکل زیر از آن استفاده کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { HelloService } from './hello.service.js';

@Injectable()
export class AppService {
  constructor(private helloService: HelloService) {}

  getRoot(): string {
    this.helloService.sayHello('My name is getRoot');

    return 'Hello world!';
  }
}
```

در مثال بالا، هنگامی که `AppService#getRoot` فراخوانی می‌شود، عبارت `"AppService: My name is getRoot"` در Console ثبت می‌شود.

#### کارایی

Providerهای Request-scoped بر کارایی برنامه اثر می‌گذارند. اگرچه Nest تا حد ممکن Metadata را Cache می‌کند، همچنان باید به ازای هر Request یک Instance از Class شما بسازد که باعث کندتر شدن میانگین زمان پاسخ‌دهی و افت نتایج کلی Benchmark می‌شود. به‌شدت توصیه می‌کنیم از Scope پیش‌فرض Singleton استفاده کنید، مگر آنکه Request-scoped بودن یک Provider ضروری باشد.

> info **نکته** در برنامه‌ای با طراحی مناسب که از Providerهای Request-scoped استفاده می‌کند، افزایش Latency نباید بیشتر از ~5% باشد.

بسیاری از Providerها تنها برای خواندن مقداری که به Request فعلی تعلق دارد (کاربر احراز هویت‌شده، Tenant یا Locale) به‌صورت Request-scoped تعریف می‌شوند. برای این منظور، یک Store مبتنی بر `AsyncLocalStorage` برای هر Request، همهٔ Providerها را به‌صورت Singleton نگه می‌دارد و به یک شکل در HTTP Handlerها، Message Handlerهای Microservice و Jobهای Queue کار می‌کند. اگر برنامهٔ شما از [NestJS Observe](/observability/overview) استفاده می‌کند، این ابزار از پیش یک Store از همین نوع را برای تمام Requestها، پیام‌ها و Jobهایی که Instrument می‌کند نگه می‌دارد: بدون نیاز به تغییر Scope یا نگهداری Store اختصاصی، با `TracerService.setAttribute()` در آن بنویسید و از هر نقطه‌ای در ادامهٔ مسیر با `getAttribute()` بخوانید. برای جزئیات و گزینه‌های جایگزین، به [Async Local Storage](/recipes/async-local-storage#nestjs-observe) مراجعه کنید.

#### Durable Providerها

همان‌طور که در بخش قبل اشاره شد، Providerهای Request-scoped ممکن است Latency را افزایش دهند، زیرا وجود دست‌کم یک Provider از نوع Request-scoped (تزریق‌شده به Instance مربوط به Controller، یا در لایه‌ای عمیق‌تر به یکی از Providerهای آن) باعث می‌شود خود Controller نیز Request-scoped شود. در نتیجه Controller باید به ازای هر Request جداگانه دوباره ساخته (نمونه‌سازی) و پس از آن توسط Garbage Collector جمع‌آوری شود. برای نمونه، در 30k Request موازی، 30k Instance موقت از Controller (و Providerهای Request-scoped آن) ایجاد می‌شود.

اگر Provider مشترکی که بیشتر Providerها به آن وابسته‌اند (مانند یک اتصال پایگاه داده یا یک Logger Service) به‌صورت Request-scoped باشد، تمام آن Providerها نیز به‌طور خودکار Request-scoped می‌شوند. این موضوع می‌تواند در **برنامه‌های Multi-tenant** چالش‌برانگیز باشد؛ به‌ویژه برنامه‌هایی که یک Provider مرکزی و Request-scoped برای «منبع داده» دارند که Headerها یا یک Token را از شیء Request می‌خواند و بر اساس مقادیر آن‌ها، اتصال پایگاه داده یا Schema متناظر با همان Tenant را بازیابی می‌کند.

برای نمونه، فرض کنید 10 مشتری مختلف از برنامهٔ شما استفاده می‌کنند. هر مشتری **منبع دادهٔ اختصاصی خودش** را دارد و می‌خواهید مطمئن شوید مشتری A هرگز نمی‌تواند به پایگاه دادهٔ مشتری B دسترسی پیدا کند. یک راه برای دستیابی به این هدف، تعریف یک Provider از نوع Request-scoped برای «منبع داده» است که «مشتری فعلی» را از روی شیء Request تشخیص می‌دهد و پایگاه دادهٔ متناظر را بازیابی می‌کند. این رویکرد ظرف چند دقیقه برنامهٔ شما را به یک برنامهٔ Multi-tenant تبدیل می‌کند. ایراد اصلی آن این است که بخش بزرگی از Componentهای برنامهٔ شما احتمالاً به Provider «منبع داده» متکی هستند؛ در نتیجه به‌طور ضمنی Request-scoped می‌شوند و این موضوع کارایی برنامه را کاهش می‌دهد.

وقتی تنها 10 مشتری دارید، می‌توانید به‌جای بازسازی هر درخت به ازای هر Request، 10 [DI Sub-tree](/fundamentals/module-ref#resolving-scoped-providers) مجزا (یکی به ازای هر مشتری) داشته باشید. اگر Providerهای شما به هیچ‌یک از Propertyهایی که واقعاً مختص هر Request هستند (مانند UUID یک Request) متکی نباشند، بلکه به ویژگی‌های مشخصی وابسته باشند که امکان تجمیع (دسته‌بندی) Requestها را فراهم می‌کنند، دلیلی برای _بازسازی DI Sub-tree_ در هر Request ورودی وجود ندارد.

**Durable Providerها** دقیقاً برای همین منظور طراحی شده‌اند.

پیش از علامت‌گذاری Providerها به‌عنوان Durable، باید یک **استراتژی** ثبت کنید که به Nest بگوید آن «ویژگی‌های مشترک Request» چه هستند و منطق گروه‌بندی Requestها (یعنی مرتبط کردن آن‌ها با DI Sub-treeهای متناظرشان) را فراهم کند.

```typescript
import {
  HostComponentInfo,
  ContextId,
  ContextIdFactory,
  ContextIdStrategy,
} from '@nestjs/core';
import type { Request } from 'express';

const tenants = new Map<string, ContextId>();

export class AggregateByTenantContextIdStrategy implements ContextIdStrategy {
  attach(contextId: ContextId, request: Request) {
    const tenantId = request.headers['x-tenant-id'] as string;
    let tenantSubTreeId: ContextId;

    if (tenants.has(tenantId)) {
      tenantSubTreeId = tenants.get(tenantId);
    } else {
      tenantSubTreeId = ContextIdFactory.create();
      tenants.set(tenantId, tenantSubTreeId);
    }

    // If tree is not durable, return the original "contextId" object
    return (info: HostComponentInfo) =>
      info.isTreeDurable ? tenantSubTreeId : contextId;
  }
}
```

> info **نکته** مانند Request Scope، ویژگی Durability نیز در زنجیرهٔ تزریق به سمت بالا سرایت می‌کند. اگر A به B وابسته باشد و B به‌عنوان `durable` علامت‌گذاری شده باشد، A نیز به‌طور ضمنی Durable می‌شود؛ مشروط بر اینکه تمام سایر وابستگی‌های Request-scoped مربوط به A نیز Durable باشند (و مگر آنکه A به‌طور صریح با `Scope.REQUEST` و `durable: false` تعریف شده باشد).

> warning **هشدار** این استراتژی برای برنامه‌هایی با تعداد زیاد Tenant ایده‌آل نیست.

مقدار بازگشتی از Method `attach` به Nest می‌گوید برای یک میزبان مشخص از کدام شناسهٔ Context استفاده کند. در این مثال، مشخص می‌کنیم که وقتی Component میزبان (برای نمونه یک Controller از نوع Request-scoped) به‌عنوان Durable علامت‌گذاری شده باشد، به‌جای شیء اصلی `contextId` که به‌طور خودکار تولید شده، از `tenantSubTreeId` استفاده شود (در ادامه یاد می‌گیرید چگونه Providerها را به‌عنوان Durable علامت‌گذاری کنید). همچنین در مثال بالا **هیچ‌گونه Payload** ثبت نشده است (Payload همان Provider مربوط به `REQUEST`/`CONTEXT` است که نمایندهٔ «ریشه»، یعنی والد این Sub-tree است).

برای ثبت Payload برای یک درخت Durable، به‌جای آن از ساختار زیر استفاده کنید:

```typescript
// The return of `AggregateByTenantContextIdStrategy#attach` method:
return {
  resolve: (info: HostComponentInfo) =>
    info.isTreeDurable ? tenantSubTreeId : contextId,
  payload: { tenantId },
};
```

اکنون هر زمان که Provider مربوط به `REQUEST` (یا `CONTEXT` در برنامه‌های GraphQL) را با `@Inject(REQUEST)`/`@Inject(CONTEXT)` تزریق کنید، شیء `payload` تزریق می‌شود (که در این مثال شامل یک Property واحد یعنی `tenantId` است).

> warning **هشدار** هنگامی که Controller یا Gateway پردازش‌کنندهٔ یک Request به‌صورت Durable باشد، `REQUEST` برای تمام Providerهای آن Request برابر با `payload` است؛ از جمله Guardها، Interceptorها و Pipeهای Request-scoped که Durable نیستند. در آن بخش‌ها، Request را از [`ExecutionContext`](/fundamentals/execution-context) بخوانید.

برای Providerهایی که Durable نیستند، Propertyهای `payload` روی شیء Request کپی می‌شوند و جایگزین Propertyهای هم‌نام می‌شوند. نام‌هایی را انتخاب کنید که Request از آن‌ها استفاده نمی‌کند، مانند `tenantId`.

پس از آماده شدن این استراتژی، آن را در هر جای کد خود (به‌صورت سراسری اعمال می‌شود)، برای نمونه در فایل `main.ts`، ثبت کنید:

```typescript
ContextIdFactory.apply(new AggregateByTenantContextIdStrategy());
```

> info **نکته** Class `ContextIdFactory` از Package `@nestjs/core` Import می‌شود.

به شرطی که این ثبت پیش از رسیدن هرگونه Request به برنامهٔ شما انجام شود، همه‌چیز مطابق انتظار کار خواهد کرد.

در نهایت، برای تبدیل یک Provider معمولی به یک Durable Provider، Flag `durable` را روی `true` تنظیم کنید و Scope آن را به `Scope.REQUEST` تغییر دهید. Nest تنها روی Providerهایی که به‌طور صریح با `Scope.REQUEST` تعریف شده باشند، Flag `durable` را می‌خواند؛ اگر یک Provider تنها به‌طور ضمنی (از طریق وابستگی‌هایش) Request-scoped شده باشد، همان‌طور که در نکتهٔ بالا توضیح داده شد، Durability خود را از همان وابستگی‌ها به ارث می‌برد.

```typescript
import { Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.REQUEST, durable: true })
export class CatsService {}
```

به‌طور مشابه، برای [Providerهای سفارشی](/fundamentals/custom-providers)، Property `durable` را در شکل کامل ثبت Provider تنظیم کنید:

```typescript
{
  provide: 'foobar',
  useFactory: () => { ... },
  scope: Scope.REQUEST,
  durable: true,
}
```

> info **نکته** برای مشاهدهٔ Durable Providerها در یک برنامهٔ کامل Multi-tenant با تعداد محدودی Sub-tree، راهنمای [ساخت Backend یک Multi-tenant SaaS در Node.js](/tutorials/multi-tenant-saas#give-each-organization-its-own-di-sub-tree) را دنبال کنید.
