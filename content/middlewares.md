### Middleware

Middleware تابعی است که **پیش از** Route Handler فراخوانی می‌شود. توابع Middleware در چرخهٔ Request-Response برنامه، به اشیای [Request](https://expressjs.com/en/4x/api.html#req) و [Response](https://expressjs.com/en/4x/api.html#res) و همچنین به تابع Middleware بعدی یعنی `next()` دسترسی دارند. تابع Middleware **بعدی** معمولاً با متغیری به نام `next` مشخص می‌شود.

<figure><img class="illustrative-image" src="/assets/Middlewares_1.png" /></figure>

Middlewareهای Nest به‌صورت پیش‌فرض معادل Middlewareهای [Express](https://expressjs.com/en/guide/using-middleware.html) هستند. مستندات رسمی Express قابلیت‌های Middleware را به این صورت شرح می‌دهد:

<blockquote class="external">
  توابع Middleware می‌توانند کارهای زیر را انجام دهند:
  <ul>
    <li>اجرای هرگونه کد.</li>
    <li>اعمال تغییر در اشیای Request و Response.</li>
    <li>پایان دادن به چرخهٔ Request-Response.</li>
    <li>فراخوانی تابع Middleware بعدی در Stack.</li>
    <li>اگر تابع Middleware فعلی به چرخهٔ Request-Response پایان ندهد، باید <code>next()</code> را فراخوانی کند تا کنترل را به تابع Middleware بعدی بسپارد؛ در غیر این صورت، Request معلق می‌ماند.</li>
  </ul>
</blockquote>

می‌توانید Middleware سفارشی Nest را به‌صورت یک تابع یا یک Class دارای Decorator `@Injectable()` پیاده‌سازی کنید. بهتر است این Class، Interface `NestMiddleware` را پیاده‌سازی کند، در حالی که تابع الزام خاصی ندارد. بیایید با پیاده‌سازی یک Class ساده برای Middleware شروع کنیم.

> warning **هشدار** Express و Fastify به شیوه‌های متفاوتی Middleware را مدیریت می‌کنند و امضای Method متفاوتی ارائه می‌دهند، در حالی که Node Adapter از همان امضای Express استفاده می‌کند. برای جزئیات بیشتر، به فصل [HTTP Adapterها](/http/performance#middleware) مراجعه کنید.

```typescript
@@filename(logger.middleware)
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    console.log('Request...');
    next();
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class LoggerMiddleware {
  use(req, res, next) {
    console.log('Request...');
    next();
  }
}
```

#### Dependency Injection

Middleware در Nest به‌طور کامل از Dependency Injection پشتیبانی می‌کند. درست مانند Providerها و Controllerها، Classهای Middleware نیز می‌توانند **وابستگی‌هایی را تزریق کنند** که در همان Module در دسترس هستند. طبق معمول، وابستگی‌ها از طریق `constructor` تزریق می‌شوند.

#### اعمال کردن Middleware

Middleware در Decorator `@Module()` ثبت نمی‌شود؛ در عوض، آن را در Method `configure()` از Class مربوط به Module تنظیم می‌کنید. Moduleهایی که شامل Middleware هستند باید Interface `NestModule` را پیاده‌سازی کنند. بیایید `LoggerMiddleware` را در سطح `AppModule` تنظیم کنیم.

```typescript
@@filename(app.module)
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';

@Module({
  imports: [CatsModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes('cats');
  }
}
@@switch
import { Module } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';

@Module({
  imports: [CatsModule],
})
export class AppModule {
  configure(consumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes('cats');
  }
}
```

در مثال بالا، `LoggerMiddleware` روی Route Handlerهای مسیر `/cats` که در `CatsController` تعریف شده‌اند اعمال شده است. برای محدود کردن Middleware به یک Request Method مشخص، شیئی شامل `path` مسیر و `method` درخواست را به Method `forRoutes()` بدهید. در مثال زیر، Enum `RequestMethod` برای اشاره به Request Method موردنظر Import شده است.

```typescript
@@filename(app.module)
import { Module, NestModule, RequestMethod, MiddlewareConsumer } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';

@Module({
  imports: [CatsModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: 'cats', method: RequestMethod.GET });
  }
}
@@switch
import { Module, RequestMethod } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';

@Module({
  imports: [CatsModule],
})
export class AppModule {
  configure(consumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: 'cats', method: RequestMethod.GET });
  }
}
```

> info **نکته** Method `configure()` می‌تواند Asynchronous باشد. آن را با `async` تعریف کنید تا بتوانید درون بدنهٔ Method، با `await` منتظر تکمیل یک عملیات Asynchronous بمانید.

> warning **هشدار** هنگام استفاده از Adapterهای Express و Node، به‌صورت پیش‌فرض Nest دو Body Parser مربوط به `json` و `urlencoded` را ثبت می‌کند (`express.json()` و `express.urlencoded()` روی Express، و Parserهای داخلی خود Adapter روی Node). برای سفارشی‌سازی این Parserها از طریق `MiddlewareConsumer`، هنگام ایجاد برنامه با `NestFactory.create()` گزینهٔ `bodyParser` را برابر با `false` قرار دهید تا Parserهای پیش‌فرض غیرفعال شوند.

#### Wildcardهای Route

Middleware از Routeهای مبتنی بر الگو نیز پشتیبانی می‌کند. برای نمونه، Wildcard نام‌گذاری‌شده (`*splat`) با هر ترکیبی از کاراکترها در یک Route مطابقت دارد. در مثال زیر، Middleware برای هر Route که با `abcd/` شروع شود، صرف‌نظر از تعداد کاراکترهای پس از آن، اجرا می‌شود.

```typescript
forRoutes({
  path: 'abcd/*splat',
  method: RequestMethod.ALL,
});
```

> info **نکته** `splat` صرفاً نام پارامتر Wildcard است و هیچ معنای ویژه‌ای ندارد. می‌توانید از هر نام دلخواهی استفاده کنید، مانند `*wildcard`.

مسیر `'abcd/*splat'` با `abcd/1`، `abcd/123`، `abcd/abc` و موارد مشابه مطابقت دارد. در مسیرهای مبتنی بر رشته، خط تیره (`-`) و نقطه (`.`) به‌صورت کاراکترهای عادی تفسیر می‌شوند. با این حال، مسیر `abcd/` بدون هیچ کاراکتر اضافی با این الگو مطابقت ندارد. برای پوشش دادن آن نیز، Wildcard را درون آکولاد قرار دهید تا اختیاری شود:

```typescript
forRoutes({
  path: 'abcd/{*splat}',
  method: RequestMethod.ALL,
});
```

> warning **هشدار** یک مسیر رشته‌ای ساده، زیرمسیرها را در Adapterهای مختلف به شکل متفاوتی تطبیق می‌دهد. در Express و Node Adapter، عبارت `forRoutes('cats')` باعث اجرای Middleware برای زیرمسیرهایی مانند `/cats/breed` نیز می‌شود؛ اما در Fastify فقط با `/cats` مطابقت دارد. برای تطبیق `/cats` و زیرمسیرهای آن در همهٔ Adapterها، کاراکتر اسلش را داخل Wildcard اختیاری قرار دهید: `forRoutes('cats{{ '{' }}/*splat&#125;')`.

#### Middleware Consumer

`MiddlewareConsumer` یک Class کمکی است که چندین Method داخلی برای مدیریت Middleware ارائه می‌دهد. همهٔ این Methodها را می‌توان به [سبک Fluent](https://en.wikipedia.org/wiki/Fluent_interface) به‌صورت **زنجیره‌ای** فراخوانی کرد. Method `forRoutes()` یک رشته، چند رشته، یک شیء `RouteInfo`، یک Class از نوع Controller یا چند Class از نوع Controller می‌پذیرد. در بیشتر موارد، فهرستی از **Controllerها** را که با ویرگول از هم جدا شده‌اند به آن می‌دهید. در ادامه مثالی با یک Controller آمده است:

```typescript
@@filename(app.module)
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';
import { CatsController } from './cats/cats.controller.js';

@Module({
  imports: [CatsModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes(CatsController);
  }
}
@@switch
import { Module } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';
import { CatsController } from './cats/cats.controller.js';

@Module({
  imports: [CatsModule],
})
export class AppModule {
  configure(consumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes(CatsController);
  }
}
```

> info **نکته** Method `apply()` یک Middleware یا چندین آرگومان برای مشخص کردن <a href="/middleware#multiple-middleware">چند Middleware</a> می‌پذیرد.

#### مستثنا کردن Routeها

برای **مستثنا کردن** برخی Routeها از اعمال Middleware، از Method `exclude()` استفاده کنید. این Method یک رشته، چند رشته یا یک شیء `RouteInfo` می‌پذیرد که مشخص می‌کند کدام Routeها باید مستثنا شوند:

```typescript
consumer
  .apply(LoggerMiddleware)
  .exclude(
    { path: 'cats', method: RequestMethod.GET },
    { path: 'cats', method: RequestMethod.POST },
    'cats/{*splat}',
  )
  .forRoutes(CatsController);
```

در مثال بالا، `LoggerMiddleware` به تمام Routeهای تعریف‌شده درون `CatsController` متصل می‌شود، **به‌جز** مواردی که با سه ورودی ارسال‌شده به Method `exclude()` مطابقت دارند.

> info **نکته** Method `exclude()` با استفاده از Package [path-to-regexp](https://github.com/pillarjs/path-to-regexp#parameters) از پارامترهای Wildcard پشتیبانی می‌کند.

مسیرهای ارسال‌شده به `exclude()` بدون [Global Prefix](/faq/global-prefix) تعریف می‌شوند؛ پیشوندی که Nest خودش آن را اضافه می‌کند، مگر آنکه Route از آن مستثنا شده باشد. اگر یک مورد استثنا با مسیری مطابقت داشته باشد که از Global Prefix مستثنا شده و فاقد پارامتر یا Wildcard است، Middleware برای آن مسیر نیز (که بدون پیشوند ارائه می‌شود) اجرا نخواهد شد. این تطبیق از حساسیت Router به بزرگی و کوچکی حروف پیروی می‌کند.

```typescript
// main.ts
app.setGlobalPrefix('api', { exclude: ['health', 'health/ready'] });

// app.module.ts
consumer
  .apply(LoggerMiddleware)
  .exclude('health', 'health/*splat')
  .forRoutes('*splat');
```

در اینجا، `health/*splat` باعث می‌شود Middleware برای `/health/ready` نیز اجرا نشود. از آنجا که این الگو با خود `/health` مطابقت ندارد، مسیر `health` هم جداگانه در فهرست قرار گرفته است.

مسیری که با یک پارامتر آغاز می‌شود، مانند `:lang/login`، با کل مسیر Request (شامل Global Prefix و نسخه) تطبیق داده می‌شود؛ بنابراین ممکن است Routeهای بیشتری از آنچه انتظار دارید مستثنا کند. تا جای ممکن مسیر را با متن ثابت آغاز کنید. از NestJS v12.7 به بعد، از میان مسیرهایی که با یک Wildcard آغاز می‌شوند، تنها یک Wildcard منفرد (`*path` یا `{{ '{' }}*path{{ '}' }}`) بدون Global Prefix و نسخه تطبیق داده می‌شود.

#### Functional Middleware

Class `LoggerMiddleware` که تا اینجا استفاده کردیم حداقلی است: هیچ Member، هیچ Method اضافی و هیچ وابستگی‌ای ندارد. چنین Middlewareهایی را می‌توان به‌جای Class، به‌صورت یک تابع ساده تعریف کرد. به این نوع Middleware، **Functional Middleware** می‌گویند. بیایید برای نمایش تفاوت، Logger Middleware را از یک Class به یک تابع تبدیل کنیم:

```typescript
@@filename(logger.middleware)
import type { Request, Response, NextFunction } from 'express';

export function logger(req: Request, res: Response, next: NextFunction) {
  console.log('Request...');
  next();
}
@@switch
export function logger(req, res, next) {
  console.log('Request...');
  next();
}
```

سپس در `AppModule` از آن استفاده کنید:

```typescript
@@filename(app.module)
consumer
  .apply(logger)
  .forRoutes(CatsController);
```

> info **نکته** هرگاه Middleware شما به هیچ وابستگی‌ای نیاز ندارد، بهتر است از **Functional Middleware** استفاده کنید.

#### استفاده از چند Middleware

برای اتصال چند Middleware که به‌ترتیب اجرا شوند، فهرستی جداشده با ویرگول را به Method `apply()` بدهید:

```typescript
consumer.apply(cors(), helmet(), logger).forRoutes(CatsController);
```

#### Global Middleware

برای اتصال یکبارهٔ Middleware به تمام Routeهای ثبت‌شده، از Method `use()` روی Instance مربوط به `INestApplication` استفاده کنید:

```typescript
@@filename(main)
const app = await NestFactory.create(AppModule);
app.use(logger);
await app.listen(process.env.PORT ?? 3000);
```

> info **نکته** Global Middleware ثبت‌شده با `app.use()` به DI Container دسترسی ندارد؛ بنابراین در این حالت از [Functional Middleware](middleware#functional-middleware) استفاده کنید. در عوض، می‌توانید از یک Class Middleware استفاده کنید و آن را با `.forRoutes('*')` درون `AppModule` (یا هر Module دیگری) متصل کنید.

#### مدیریت خطاها

هنگامی که یک Middleware یک Exception پرتاب می‌کند، [لایهٔ Exceptionها](/exception-filters) در Nest آن را دریافت می‌کند و درست مانند Exceptionهای پرتاب‌شده از یک Route Handler، پاسخ مناسبی ارسال می‌کند. رویکرد توصیه‌شده این است که یک `HttpException` (یا یکی از Subclassهای داخلی آن مانند `UnauthorizedException`) پرتاب کنید:

```typescript
@@filename(auth.middleware)
import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    if (!req.headers.authorization) {
      throw new UnauthorizedException();
    }
    next();
  }
}
@@switch
import { Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class AuthMiddleware {
  use(req, res, next) {
    if (!req.headers.authorization) {
      throw new UnauthorizedException();
    }
    next();
  }
}
```

اگر Middleware به‌صورت Asynchronous عمل می‌کند، Method `use()` را با `async` تعریف کنید (یا یک `Promise` برگردانید) تا در صورت Reject شدن Promise، خطا به لایهٔ Exceptionها هدایت شود:

```typescript
@@filename(auth.middleware)
@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private readonly authService: AuthService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const user = await this.authService.verify(req.headers.authorization);
    if (!user) {
      throw new UnauthorizedException();
    }
    req['user'] = user;
    next();
  }
}
```

همچنین می‌توانید خطا را به `next()` بدهید. این کار هنگام Wrap کردن Middlewareهای موجود به سبک Express که خطاها را از طریق Callback گزارش می‌کنند، مفید است:

```typescript
use(req: Request, res: Response, next: NextFunction) {
  if (!req.headers.authorization) {
    return next(new UnauthorizedException());
  }
  next();
}
```

> warning **هشدار** از آنجا که Middleware پیش از انتخاب Route Handler اجرا می‌شود، تنها Exception Filterهای **سراسری** (ثبت‌شده با `app.useGlobalFilters()` یا Token `APP_FILTER`) قادر به دریافت Exceptionهای پرتاب‌شده از Middleware هستند. Filterهای Method-scoped و Controller-scoped فراخوانی نمی‌شوند و اتصال Filter به Class مربوط به Middleware با استفاده از `@UseFilters()` نیز پشتیبانی نمی‌شود.

> info **نکته** Middleware ثبت‌شده با `app.use()` توسط Platform زیربنایی HTTP (Express یا Fastify) مدیریت می‌شود، نه توسط `MiddlewareModule` در Nest. ترجیحاً پرتاب خطاها (یا فراخوانی `next(err)`) را از داخل Middlewareهایی انجام دهید که با `MiddlewareConsumer` متصل شده‌اند تا لایهٔ Exceptionها بتواند این خطاها را پردازش کند.
