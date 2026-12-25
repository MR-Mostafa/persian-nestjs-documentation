### Execution Context

Nest چندین Class کمکی در اختیارتان می‌گذارد تا برنامه‌هایی بنویسید که در چندین Context برنامه (برای نمونه، Contextهای برنامهٔ مبتنی بر HTTP Server، Microserviceها و WebSockets) کار کنند. این ابزارهای کمکی اطلاعاتی دربارهٔ Execution Context فعلی ارائه می‌دهند که با استفاده از آن‌ها می‌توانید [Guardها](/guards)، [Filterها](/exception-filters) و [Interceptorهای](/interceptors) عمومی بسازید که در مجموعهٔ گسترده‌ای از Controllerها، Methodها و Execution Contextها کار می‌کنند.

این فصل دو مورد از این Classها را پوشش می‌دهد: `ArgumentsHost` و `ExecutionContext`.

#### ArgumentsHost Class

Class `ArgumentsHost` چندین Method برای بازیابی آرگومان‌های ارسال‌شده به یک Handler فراهم می‌کند. این Class به شما امکان می‌دهد Context مناسب (برای نمونه، HTTP، RPC (Microservice) یا WebSockets) را برای بازیابی آرگومان‌ها انتخاب کنید. Framework در جاهایی که ممکن است بخواهید به `ArgumentsHost` دسترسی داشته باشید، یک Instance از آن را (که معمولاً با نام پارامتر `host` به آن اشاره می‌شود) فراهم می‌کند. برای نمونه، Method `catch()` در یک [Exception Filter](/exception-filters#arguments-host) با یک Instance از `ArgumentsHost` فراخوانی می‌شود.

`ArgumentsHost` به‌عنوان یک Abstraction روی آرگومان‌های Handler عمل می‌کند. برای نمونه، در برنامه‌های HTTP Server (هنگام استفاده از `@nestjs/platform-express`)، شیء `host` آرایهٔ `[request, response, next]` در Express را کپسوله می‌کند؛ در این آرایه، `request` شیء Request، `response` شیء Response و `next` تابعی است که چرخهٔ Request-Response برنامه را کنترل می‌کند. در مقابل، در برنامه‌های [GraphQL](/graphql/quick-start)، شیء `host` حاوی آرایهٔ `[root, args, context, info]` است.

#### Context فعلی برنامه

هنگامی که [Guardها](/guards)، [Filterها](/exception-filters) و [Interceptorهای](/interceptors) عمومی می‌سازید که قرار است در چندین Context برنامه اجرا شوند، به راهی نیاز دارید تا نوع برنامه‌ای را که Method شما در حال حاضر در آن اجرا می‌شود تشخیص دهید. برای این کار از Method `getType()` در `ArgumentsHost` استفاده کنید. این Method به‌صورت آماده `'http'`، `'rpc'` یا `'ws'` را برمی‌گرداند و Packageهایی مانند `@nestjs/graphql` نیز Typeهای اختصاصی خودشان را اضافه می‌کنند:

```typescript
if (host.getType() === 'http') {
  // do something that is only important in the context of regular HTTP requests (REST)
} else if (host.getType() === 'rpc') {
  // do something that is only important in the context of microservice requests
} else if (host.getType<GqlContextType>() === 'graphql') {
  // do something that is only important in the context of GraphQL requests
}
```

> info **نکته** Type `GqlContextType` از Package `@nestjs/graphql` Import می‌شود.

با در دست داشتن نوع برنامه، همان‌طور که در ادامه نشان داده شده است، می‌توانید Componentهای عمومی‌تری بنویسید.

#### آرگومان‌های Handler در Host

یک راه برای بازیابی آرایهٔ آرگومان‌های ارسال‌شده به Handler، استفاده از Method `getArgs()` روی شیء host است:

```typescript
const [req, res, next] = host.getArgs();
```

با استفاده از Method `getArgByIndex()` می‌توانید یک آرگومان مشخص را بر اساس Index استخراج کنید:

```typescript
const request = host.getArgByIndex(0);
const response = host.getArgByIndex(1);
```

این مثال‌ها اشیای Request و Response را بر اساس Index بازیابی می‌کنند که معمولاً توصیه نمی‌شود، زیرا برنامه را به یک Execution Context خاص وابسته می‌کند. به‌جای آن، می‌توانید با استفاده از یکی از Methodهای کمکی شیء `host` برای تغییر به Context مناسب برنامه، کد خود را مقاوم‌تر و قابل استفادهٔ مجدد کنید. Methodهای کمکی تغییر Context در زیر نشان داده شده‌اند.

```typescript
/**
 * Switch context to RPC.
 */
switchToRpc(): RpcArgumentsHost;
/**
 * Switch context to HTTP.
 */
switchToHttp(): HttpArgumentsHost;
/**
 * Switch context to WebSockets.
 */
switchToWs(): WsArgumentsHost;
```

بیایید مثال قبلی را با استفاده از Method `switchToHttp()` بازنویسی کنیم. فراخوانی Method کمکی `host.switchToHttp()` یک شیء `HttpArgumentsHost` متناسب با Context برنامهٔ HTTP برمی‌گرداند. شیء `HttpArgumentsHost` دو Method کاربردی برای استخراج اشیای مورد نظر دارد. این مثال همچنین Typeهای Express را به‌عنوان Type Argument ارسال می‌کند تا این Methodها اشیای Express را با Type اصلی خودشان برگردانند:

```typescript
const ctx = host.switchToHttp();
const request = ctx.getRequest<Request>();
const response = ctx.getResponse<Response>();
```

به‌طور مشابه، `WsArgumentsHost` و `RpcArgumentsHost` نیز Methodهایی دارند که اشیای متناسب با Contextهای WebSockets و Microserviceها را برمی‌گردانند. Methodهای `WsArgumentsHost` به این شرح هستند:

```typescript
export interface WsArgumentsHost {
  /**
   * Returns the data object.
   */
  getData<T>(): T;
  /**
   * Returns the client object.
   */
  getClient<T>(): T;
}
```

و Methodهای `RpcArgumentsHost` به این شرح هستند:

```typescript
export interface RpcArgumentsHost {
  /**
   * Returns the data object.
   */
  getData<T>(): T;

  /**
   * Returns the context object.
   */
  getContext<T>(): T;
}
```

#### ExecutionContext Class

`ExecutionContext` از `ArgumentsHost` ارث‌بری می‌کند و جزئیات بیشتری دربارهٔ فرایند اجرای فعلی ارائه می‌دهد. مانند `ArgumentsHost`، Nest در جاهایی که ممکن است به `ExecutionContext` نیاز داشته باشید (مانند Method `canActivate()` در یک [Guard](/guards#execution-context) و Method `intercept()` در یک [Interceptor](/interceptors#execution-context))، یک Instance از آن را فراهم می‌کند. این Interface شامل Methodهای زیر است:

```typescript
export interface ExecutionContext extends ArgumentsHost {
  /**
   * Returns the type of the controller class which the current handler belongs to.
   */
  getClass<T>(): Type<T>;
  /**
   * Returns a reference to the handler (method) that will be invoked next in the
   * request pipeline.
   */
  getHandler(): Function;
}
```

Method `getHandler()` ارجاعی به آن Handler که در آستانهٔ فراخوانی است برمی‌گرداند. Method `getClass()` نیز Type مربوط به Controller Class را که این Handler به آن تعلق دارد برمی‌گرداند. برای نمونه، در یک Context مربوط به HTTP، اگر Request در حال پردازش از نوع `POST` باشد و به Method `create()` در `CatsController` متصل شده باشد، `getHandler()` ارجاعی به Method `create()` را برمی‌گرداند و `getClass()` خود **Class** `CatsController` را (نه یک Instance از آن) برمی‌گرداند.

```typescript
const methodKey = ctx.getHandler().name; // "create"
const className = ctx.getClass().name; // "CatsController"
```

دسترسی هم‌زمان به Class فعلی و Method مربوط به Handler انعطاف‌پذیری بالایی فراهم می‌کند. مهم‌تر از همه، به شما امکان می‌دهد از درون Guardها یا Interceptorها، Metadata تنظیم‌شده توسط Decoratorهای ساخته‌شده با `Reflector#createDecorator` یا Decorator توکار `@SetMetadata()` را بخوانید. بخش‌های زیر این کاربرد را پوشش می‌دهند.

<app-banner-enterprise></app-banner-enterprise>

#### Reflection و Metadata

Nest به شما امکان می‌دهد **Metadata سفارشی** را از طریق Decoratorهای ساخته‌شده با Method `Reflector#createDecorator` یا با Decorator توکار `@SetMetadata()` به Route Handlerها پیوست کنید. این بخش دو رویکرد را با هم مقایسه می‌کند و نشان می‌دهد چگونه می‌توان از درون یک Guard یا Interceptor به Metadata دسترسی پیدا کرد.

برای ساخت Decoratorهای Strongly Typed با `Reflector#createDecorator`، Type Argument را مشخص کنید. برای نمونه، بیایید یک Decorator به نام `Roles` بسازیم که آرایه‌ای از رشته‌ها را به‌عنوان آرگومان می‌گیرد.

```ts
@@filename(roles.decorator)
import { Reflector } from '@nestjs/core';

export const Roles = Reflector.createDecorator<string[]>();
```

Decorator `Roles` در اینجا تابعی است که تنها یک آرگومان از نوع `string[]` می‌گیرد.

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

این کار Metadata مربوط به Decorator `Roles` را به Method `create()` پیوست می‌کند و نشان می‌دهد که تنها کاربران دارای نقش `admin` باید اجازهٔ دسترسی به این Route را داشته باشند.

برای دسترسی به نقش یا نقش‌های Route (Metadata سفارشی)، دوباره از Class کمکی `Reflector` استفاده کنید. `Reflector` را می‌توان به روش معمول به یک Class تزریق کرد:

```typescript
@@filename(roles.guard)
@Injectable()
export class RolesGuard {
  constructor(private reflector: Reflector) {}
}
@@switch
@Injectable()
@Dependencies(Reflector)
export class RolesGuard {
  constructor(reflector) {
    this.reflector = reflector;
  }
}
```

> info **نکته** Class `Reflector` از Package `@nestjs/core` Import می‌شود.

اکنون برای خواندن Metadata مربوط به Handler، از Method `get()` استفاده کنید:

```typescript
const roles = this.reflector.get(Roles, context.getHandler());
```

Method `Reflector#get` دو آرگومان می‌گیرد: ارجاعی به یک Decorator و یک **Context** (Target مربوط به Decorator) که Metadata از آن بازیابی می‌شود. در این مثال، **Decorator** مشخص‌شده `Roles` است (فایل `roles.decorator.ts` در بالا را ببینید). Context با فراخوانی `context.getHandler()` فراهم می‌شود که Metadata را برای Route Handler در حال پردازش استخراج می‌کند. به یاد داشته باشید که `getHandler()` یک **ارجاع** به تابع Route Handler در اختیار شما می‌گذارد.

به‌جای آن، می‌توانید Metadata را در سطح Controller تنظیم کنید تا روی تمام Routeهای موجود در Controller Class اعمال شود.

```typescript
@@filename(cats.controller)
@Roles(['admin'])
@Controller('cats')
export class CatsController {}
@@switch
@Roles(['admin'])
@Controller('cats')
export class CatsController {}
```

در این حالت، برای استخراج Metadata مربوط به Controller، به‌جای `context.getHandler()`، مقدار `context.getClass()` را به‌عنوان آرگومان دوم (برای ارائهٔ Controller Class به‌عنوان Context استخراج Metadata) ارسال کنید:

```typescript
@@filename(roles.guard)
const roles = this.reflector.get(Roles, context.getClass());
```

از آنجا که Metadata می‌تواند در چندین سطح تعریف شود، ممکن است نیاز داشته باشید آن را از چندین Context استخراج و ادغام کنید. Class `Reflector` دو Method کمکی برای این کار فراهم می‌کند که Metadata مربوط به **هر دو** سطح Controller و Method را یکجا استخراج کرده و به روش‌های متفاوتی با هم ترکیب می‌کنند.

سناریوی زیر را در نظر بگیرید؛ در این سناریو، Metadata مربوط به `Roles` را در هر دو سطح تعریف کرده‌اید.

```typescript
@@filename(cats.controller)
@Roles(['user'])
@Controller('cats')
export class CatsController {
  @Post()
  @Roles(['admin'])
  async create(@Body() createCatDto: CreateCatDto) {
    this.catsService.create(createCatDto);
  }
}
@@switch
@Roles(['user'])
@Controller('cats')
export class CatsController {
  @Post()
  @Roles(['admin'])
  @Bind(Body())
  async create(createCatDto) {
    this.catsService.create(createCatDto);
  }
}
```

اگر قصد دارید `'user'` را به‌عنوان نقش پیش‌فرض مشخص کنید و آن را به‌صورت انتخابی برای برخی Methodها Override کنید، از Method `getAllAndOverride()` استفاده کنید. این Method با بررسی Targetها به ترتیبی که ارسال کرده‌اید، نخستین مقدار تعریف‌شده را برمی‌گرداند:

```typescript
const roles = this.reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()]);
```

اگر یک Guard با این کد در Context مربوط به Method `create()` و با Metadata بالا اجرا شود، `roles` حاوی `['admin']` خواهد بود.

برای دریافت Metadata از هر دو سطح و ادغام آن‌ها (این Method هم آرایه‌ها و هم اشیا را ادغام می‌کند)، از Method `getAllAndMerge()` استفاده کنید:

```typescript
const roles = this.reflector.getAllAndMerge(Roles, [context.getHandler(), context.getClass()]);
```

این کار باعث می‌شود `roles` حاوی `['admin', 'user']` باشد (مقادیر به ترتیب Targetها به هم الحاق می‌شوند).

برای هر دو Method، ارجاع Decorator (یا کلید Metadata) را به‌عنوان آرگومان اول و آرایه‌ای از Contextهای Target مربوط به Metadata (یعنی فراخوانی‌های `getHandler()` و/یا `getClass()`) را به‌عنوان آرگومان دوم ارسال می‌کنید.

#### Low-level approach

همان‌طور که پیش‌تر اشاره شد، به‌جای استفاده از `Reflector#createDecorator` می‌توانید از Decorator توکار `@SetMetadata()` برای پیوست کردن Metadata به یک Handler استفاده کنید.

```typescript
@@filename(cats.controller)
@Post()
@SetMetadata('roles', ['admin'])
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
@@switch
@Post()
@SetMetadata('roles', ['admin'])
@Bind(Body())
async create(createCatDto) {
  this.catsService.create(createCatDto);
}
```

> info **نکته** Decorator `@SetMetadata()` از Package `@nestjs/common` Import می‌شود.

ساختار بالا Metadata مربوط به `roles` را (`roles` کلید Metadata و `['admin']` مقدار متناظر آن است) به Method `create()` پیوست می‌کند. هرچند این روش کار می‌کند، استفادهٔ مستقیم از `@SetMetadata()` در Routeها رویهٔ مناسبی نیست. به‌جای آن، همان‌طور که در ادامه نشان داده شده است، Decoratorهای اختصاصی خودتان را بسازید:

```typescript
@@filename(roles.decorator)
import { SetMetadata } from '@nestjs/common';

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
@@switch
import { SetMetadata } from '@nestjs/common';

export const Roles = (...roles) => SetMetadata('roles', roles);
```

این رویکرد تمیزتر و خواناتر است و به رویکرد `Reflector#createDecorator` شباهت دارد. تفاوت در این است که با `@SetMetadata()` کنترل بیشتری روی کلید و مقدار Metadata دارید و می‌توانید Decoratorهایی بسازید که بیش از یک آرگومان می‌گیرند.

با آماده شدن Decorator سفارشی `@Roles()`، می‌توانید از آن برای Decorate کردن Method `create()` استفاده کنید.

```typescript
@@filename(cats.controller)
@Post()
@Roles('admin')
async create(@Body() createCatDto: CreateCatDto) {
  this.catsService.create(createCatDto);
}
@@switch
@Post()
@Roles('admin')
@Bind(Body())
async create(createCatDto) {
  this.catsService.create(createCatDto);
}
```

برای دسترسی به نقش یا نقش‌های Route (Metadata سفارشی)، دوباره از Class کمکی `Reflector` استفاده کنید:

```typescript
@@filename(roles.guard)
@Injectable()
export class RolesGuard {
  constructor(private reflector: Reflector) {}
}
@@switch
@Injectable()
@Dependencies(Reflector)
export class RolesGuard {
  constructor(reflector) {
    this.reflector = reflector;
  }
}
```

> info **نکته** Class `Reflector` از Package `@nestjs/core` Import می‌شود.

اکنون برای خواندن Metadata مربوط به Handler، از Method `get()` استفاده کنید.

```typescript
const roles = this.reflector.get<string[]>('roles', context.getHandler());
```

در اینجا، به‌جای ارجاع به Decorator، **کلید** Metadata (در این مثال `'roles'`) را به‌عنوان آرگومان اول ارسال می‌کنید. بقیهٔ موارد مانند مثال `Reflector#createDecorator` است.
