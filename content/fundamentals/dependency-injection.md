### Providerهای سفارشی

در فصل‌های پیشین به جنبه‌های مختلفی از **Dependency Injection (DI)** و نحوهٔ استفادهٔ Nest از آن اشاره کردیم. یک نمونه، Dependency Injection [مبتنی بر Constructor](/providers#dependency-injection) است که Instanceها (معمولاً Service Providerها) را به Classها تزریق می‌کند. Dependency Injection به‌صورت بنیادی در هستهٔ Nest تعبیه شده است. تا اینجا تنها یک الگوی اصلی را بررسی کرده‌ایم. با پیچیده‌تر شدن برنامه، ممکن است به مجموعهٔ کامل قابلیت‌های سیستم DI نیاز پیدا کنید؛ بنابراین در این فصل آن را با جزئیات بیشتری بررسی می‌کنیم.

#### مبانی DI

Dependency Injection یک تکنیک [Inversion of Control (IoC)](https://en.wikipedia.org/wiki/Inversion_of_control) است که در آن، به‌جای نمونه‌سازی دستوری وابستگی‌ها در کد خودتان، مسئولیت نمونه‌سازی آن‌ها را به IoC Container (در اینجا، سیستم Runtime در NestJS) واگذار می‌کنید. در ادامه بررسی می‌کنیم که در این مثال از فصل [Providerها](/providers) چه اتفاقی می‌افتد.

نخست، یک Provider تعریف می‌کنیم. Decorator `@Injectable()`، Class `CatsService` را به‌عنوان یک Provider نشانه‌گذاری می‌کند.

```typescript
@@filename(cats.service)
import { Injectable } from '@nestjs/common';
import type { Cat } from './interfaces/cat.interface.js';

@Injectable()
export class CatsService {
  private readonly cats: Cat[] = [];

  findAll(): Cat[] {
    return this.cats;
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class CatsService {
  constructor() {
    this.cats = [];
  }

  findAll() {
    return this.cats;
  }
}
```

سپس از Nest می‌خواهیم این Provider را به Controller Class ما تزریق کند:

```typescript
@@filename(cats.controller)
import { Controller, Get } from '@nestjs/common';
import { CatsService } from './cats.service.js';
import type { Cat } from './interfaces/cat.interface.js';

@Controller('cats')
export class CatsController {
  constructor(private catsService: CatsService) {}

  @Get()
  async findAll(): Promise<Cat[]> {
    return this.catsService.findAll();
  }
}
@@switch
import { Controller, Get, Dependencies } from '@nestjs/common';
import { CatsService } from './cats.service.js';

@Controller('cats')
@Dependencies(CatsService)
export class CatsController {
  constructor(catsService) {
    this.catsService = catsService;
  }

  @Get()
  async findAll() {
    return this.catsService.findAll();
  }
}
```

در نهایت، Provider را در Nest IoC Container ثبت می‌کنیم:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { CatsController } from './cats/cats.controller.js';
import { CatsService } from './cats/cats.service.js';

@Module({
  controllers: [CatsController],
  providers: [CatsService],
})
export class AppModule {}
```

این فرایند در سه مرحلهٔ اصلی انجام می‌شود:

1. در فایل `cats.service.ts`، Decorator `@Injectable()` اعلام می‌کند که Nest IoC Container می‌تواند Class `CatsService` را مدیریت کند.
2. در فایل `cats.controller.ts`، Class `CatsController` وابستگی خود به Token `CatsService` را از طریق تزریق در Constructor اعلام می‌کند:

```typescript
  constructor(private catsService: CatsService)
```

3. در فایل `app.module.ts`، Token `CatsService` را به Class `CatsService` از فایل `cats.service.ts` مرتبط می‌کنیم. بخش <a href="/fundamentals/custom-providers#standard-providers">Providerهای استاندارد</a> در ادامه دقیقاً نشان می‌دهد که این ارتباط (که به آن _ثبت_ نیز گفته می‌شود) چگونه انجام می‌شود.

هنگامی که Nest IoC Container از `CatsController` نمونه‌سازی می‌کند، ابتدا به دنبال هرگونه وابستگی\* می‌گردد. وقتی وابستگی `CatsService` را پیدا می‌کند، Token `CatsService` را جست‌وجو می‌کند و طبق مرحلهٔ ثبت (شماره 3 در بالا)، به Class `CatsService` می‌رسد. Nest با فرض Scope پیش‌فرض `SINGLETON`، یا یک Instance از `CatsService` می‌سازد، آن را Cache می‌کند و برمی‌گرداند، یا اگر یک Instance از پیش Cache شده باشد، همان Instance موجود را برمی‌گرداند.

\*این توضیح برای روشن شدن مفهوم ساده شده است. در عمل، تحلیل کد برای یافتن وابستگی‌ها فرایندی پیچیده است که هنگام Bootstrap شدن برنامه انجام می‌شود. یک ویژگی مهم این است که تحلیل وابستگی‌ها (یا «ساخت گراف وابستگی») به‌صورت **Transitive** عمل می‌کند: در مثال بالا، اگر خود `CatsService` نیز وابستگی‌هایی داشت، آن‌ها هم Resolve می‌شدند. گراف وابستگی تضمین می‌کند که وابستگی‌ها به ترتیب درست، یعنی به‌طور کلی «از پایین به بالا»، Resolve شوند. این سازوکار شما را از مدیریت دستی گراف‌های پیچیدهٔ وابستگی بی‌نیاز می‌کند.

<app-banner-courses></app-banner-courses>

#### Providerهای استاندارد

Decorator `@Module()` را دقیق‌تر بررسی می‌کنیم. در `app.module` تعریف می‌کنیم:

```typescript
@Module({
  controllers: [CatsController],
  providers: [CatsService],
})
```

Property `providers` آرایه‌ای از Providerها می‌گیرد. تا اینجا این Providerها را به‌صورت فهرستی از نام Classها وارد کرده‌ایم. در واقع، Syntax `providers: [CatsService]` شکل خلاصه‌شدهٔ Syntax کامل‌تر زیر است:

```typescript
providers: [
  {
    provide: CatsService,
    useClass: CatsService,
  },
];
```

این ساختار صریح، فرایند ثبت را نشان می‌دهد: Token `CatsService` را به Class `CatsService` مرتبط می‌کند. ساختار خلاصه برای رایج‌ترین کاربرد در نظر گرفته شده است؛ جایی که از یک Token برای درخواست یک Instance از Class هم‌نام با آن استفاده می‌شود.

#### Providerهای سفارشی

گاهی نیازمندی‌های شما فراتر از آن چیزی می‌رود که _Providerهای استاندارد_ ارائه می‌دهند. برای نمونه:

- می‌خواهید به‌جای اینکه Nest از یک Class نمونه‌سازی کند (یا یک Instance موجود در Cache را برگرداند)، خودتان یک Instance سفارشی ایجاد کنید.
- می‌خواهید در یک وابستگی دوم، دوباره از یک Class موجود استفاده کنید.
- می‌خواهید برای تست کردن، یک Class را با نسخهٔ Mock آن Override کنید.

Nest امکان تعریف Providerهای سفارشی را برای مدیریت این موارد فراهم می‌کند و چندین روش برای تعریف آن‌ها ارائه می‌دهد. بخش‌های زیر هر یک از این روش‌ها را بررسی می‌کنند.

> info **نکته** اگر در Resolve کردن وابستگی‌ها به مشکل برخوردید، متغیر محیطی `NEST_DEBUG` را تنظیم کنید تا هنگام راه‌اندازی، Logهای بیشتری دربارهٔ Resolve شدن وابستگی‌ها دریافت کنید.

#### Value Providerها: `useValue`

Syntax `useValue` برای تزریق یک مقدار ثابت، قرار دادن یک Library خارجی در Nest Container، یا جایگزین کردن یک پیاده‌سازی واقعی با یک شیء Mock مفید است. برای نمونه، فرض کنید می‌خواهید Nest برای تست از یک نسخهٔ Mock از `CatsService` استفاده کند:

```typescript
import { CatsService } from './cats.service.js';

const mockCatsService = {
  /* mock implementation
  ...
  */
};

@Module({
  imports: [CatsModule],
  providers: [
    {
      provide: CatsService,
      useValue: mockCatsService,
    },
  ],
})
export class AppModule {}
```

در این مثال، `mockCatsService` به‌عنوان شیء Mock تعریف شده است و Token `CatsService` به آن Resolve می‌شود. `useValue` به یک مقدار نیاز دارد؛ در این مثال، این مقدار یک Literal Object است که Interface یکسانی با Class `CatsService` دارد و جایگزین آن می‌شود. به دلیل ویژگی [Structural Typing](https://www.typescriptlang.org/docs/handbook/type-compatibility.html) در TypeScript، می‌توانید از هر شیئی با Interface سازگار استفاده کنید؛ از جمله یک Literal Object یا یک Instance از یک Class که با `new` ساخته شده است.

#### Tokenهای Provider غیرمبتنی بر Class

تا اینجا، از نام Classها به‌عنوان Provider Token (مقدار Property `provide` در یک Provider داخل آرایهٔ `providers`) استفاده کرده‌ایم. این روش با الگوی استاندارد [تزریق مبتنی بر Constructor](/providers#dependency-injection) هم‌خوانی دارد که در آن Token نیز نام یک Class است. (برای مرور مبحث Tokenها، بخش <a href="/fundamentals/custom-providers#di-fundamentals">مبانی DI</a> را ببینید.) گاهی لازم است با انعطاف‌پذیری بیشتری از رشته‌ها یا Symbolها به‌عنوان DI Token استفاده کنید. برای نمونه:

```typescript
import { connection } from './connection.js';

@Module({
  providers: [
    {
      provide: 'CONNECTION',
      useValue: connection,
    },
  ],
})
export class AppModule {}
```

در این مثال، یک Token رشته‌ای (`'CONNECTION'`) را به شیء `connection` که از قبل وجود دارد و از یک فایل خارجی Import شده است، مرتبط می‌کنیم.

> warning **توجه** علاوه بر رشته‌ها، می‌توانید از [Symbolهای](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol) JavaScript یا [Enumهای](https://www.typescriptlang.org/docs/handbook/enums.html) TypeScript نیز به‌عنوان مقدار Token استفاده کنید.

الگوی استاندارد [تزریق مبتنی بر Constructor](/providers#dependency-injection) **ایجاب می‌کند** که وابستگی با نام یک Class اعلام شود. اما Provider سفارشی `'CONNECTION'` از یک Token رشته‌ای استفاده می‌کند. برای تزریق این نوع Provider، از Decorator `@Inject()` استفاده کنید که تنها یک آرگومان می‌گیرد: همان Token.

```typescript
@@filename()
@Injectable()
export class CatsRepository {
  constructor(@Inject('CONNECTION') connection: Connection) {}
}
@@switch
@Injectable()
@Dependencies('CONNECTION')
export class CatsRepository {
  constructor(connection) {}
}
```

> info **نکته** Decorator `@Inject()` از Package `@nestjs/common` Import می‌شود.

`@Inject()` تنها به پارامترهای Constructor محدود نیست: می‌توانید آن را روی یک Property از Class نیز اعمال کنید. برای دیدن موارد کاربرد آن، به بخش [تزریق مبتنی بر Property](/providers#property-based-injection) مراجعه کنید.

مثال‌های بالا برای سادگی توضیح، مستقیماً از رشتهٔ `'CONNECTION'` استفاده کرده‌اند. برای سازمان‌دهی بهتر و منظم‌تر کد، Tokenها را در یک فایل جداگانه مانند `constants.ts` تعریف کنید و هر جا نیاز بود، آن‌ها را Import کنید؛ درست همان‌طور که با Symbolها یا Enumها عمل می‌کنید.

#### Interfaceها و Abstract Classها

Typeها و Interfaceهای TypeScript هنگام Compile حذف می‌شوند؛ بنابراین Nest نمی‌تواند در Runtime به آن‌ها ارجاع دهد. یک Interface می‌تواند شکل یک وابستگی را توصیف کند، اما به‌تنهایی نمی‌تواند به‌عنوان یک DI Token عمل کند.

از آنجا که Nest بر اساس Tokenهای Runtime، Providerها را Resolve می‌کند، هنگام ثبت یک Provider برای یک Interface از یک Token رشته‌ای یا `Symbol` استفاده کنید:

```typescript
export interface LoggerService {
  log(message: string): void;
}

export const LOGGER_SERVICE = Symbol('LOGGER_SERVICE');

@Injectable()
export class PinoLoggerService implements LoggerService {
  log(message: string) {
    // implementation details
  }
}

@Module({
  providers: [
    {
      provide: LOGGER_SERVICE,
      useClass: PinoLoggerService,
    },
  ],
})
export class AppModule {}
```

برای تزریق این Provider، همان Token را به Decorator `@Inject()` بدهید:

```typescript
@Injectable()
export class CatsService {
  constructor(
    @Inject(LOGGER_SERVICE)
    private readonly logger: LoggerService,
  ) {}
}
```

برخلاف Interfaceها، Abstract Classها در Runtime وجود دارند. می‌توانید از یک Abstract Class هم به‌عنوان قرارداد TypeScript و هم به‌عنوان DI Token استفاده کنید:

```typescript
export abstract class LoggerService {
  abstract log(message: string): void;
}

@Injectable()
export class PinoLoggerService implements LoggerService {
  log(message: string) {
    // implementation details
  }
}

@Module({
  providers: [
    {
      provide: LoggerService,
      useClass: PinoLoggerService,
    },
  ],
})
export class AppModule {}
```

وقتی از Abstract Class به‌عنوان Token استفاده می‌کنید، تزریق مبتنی بر Constructor مستقیماً از Type آن استفاده می‌کند و نیازی به `@Inject()` ندارد:

```typescript
@Injectable()
export class CatsService {
  constructor(private readonly logger: LoggerService) {}
}
```

زمانی که DI Token در Runtime باید از یک Class مستقل باشد، از Tokenهای رشته‌ای یا `Symbol` استفاده کنید. Tokenهای `Symbol` به‌ویژه برای Libraryها و برنامه‌های بزرگ‌تر مفید هستند: هر Symbol هویت یکتایی در Runtime دارد و از تداخل‌های ناخواسته‌ای جلوگیری می‌کند که ممکن است هنگام استفادهٔ Providerهای نامرتبط از یک Token رشته‌ای یکسان رخ دهد. هنگام استفاده از یک Token از نوع Symbol، آن را از یک فایل مشترک Export کنید و هر جا که Provider ثبت و تزریق می‌شود، از همان Instance از Symbol استفاده کنید. زمانی که می‌خواهید یک ساختار واحد هم نقش قرارداد و هم نقش Runtime Token را داشته باشد و تزریق ساده‌تر در Constructor را ترجیح می‌دهید، از Abstract Class استفاده کنید. وقتی Type تنها برای بررسی در زمان Compile به کار می‌رود و نیازی به DI Token نیست، یک Interface ساده همچنان گزینهٔ مناسبی است.

#### Class Providerها: `useClass`

Syntax `useClass` به شما امکان می‌دهد به‌صورت پویا تعیین کنید که هنگام Resolve شدن یک Token، کدام Class انتخاب شود. برای نمونه، فرض کنید یک Abstract Class (یا Class پیش‌فرض) به نام `ConfigService` داریم و می‌خواهیم Nest بسته به محیط فعلی، پیاده‌سازی متفاوتی از Service پیکربندی ارائه دهد. کد زیر این رویکرد را پیاده‌سازی می‌کند:

```typescript
const configServiceProvider = {
  provide: ConfigService,
  useClass:
    process.env.NODE_ENV === 'development'
      ? DevelopmentConfigService
      : ProductionConfigService,
};

@Module({
  providers: [configServiceProvider],
})
export class AppModule {}
```

دو نکته در این نمونه قابل توجه است. نخست اینکه `configServiceProvider` را به‌صورت یک Literal Object تعریف کرده و سپس آن را در Property `providers` از Module Decorator قرار داده‌ایم. این کار صرفاً برای سازمان‌دهی کد است و از نظر عملکرد دقیقاً معادل مثال‌های پیشین این فصل است.

دوم اینکه از نام Class `ConfigService` به‌عنوان Token استفاده کرده‌ایم. برای هر Class وابسته به `ConfigService`، Nest یک Instance از Class ارائه‌شده (`DevelopmentConfigService` یا `ProductionConfigService`) تزریق می‌کند و هر پیاده‌سازی پیش‌فرضی را که ممکن است در جای دیگری (برای نمونه یک `ConfigService` تعریف‌شده با Decorator `@Injectable()`) تعریف شده باشد، Override می‌کند.

#### Factory Providerها: `useFactory`

Syntax `useFactory` به شما امکان می‌دهد Providerها را **به‌صورت پویا** بسازید. مقدار Provider همان چیزی است که Factory Function برمی‌گرداند. Factory Function می‌تواند بسته به نیاز، ساده یا پیچیده باشد. یک Factory ساده ممکن است به هیچ Provider دیگری وابسته نباشد. یک Factory پیچیده‌تر می‌تواند Providerهایی را که برای محاسبهٔ نتیجه به آن‌ها نیاز دارد تزریق کند. برای حالت دوم، ساختار Factory Provider دو سازوکار مرتبط دارد:

1. Factory Function می‌تواند (به‌صورت اختیاری) آرگومان بپذیرد.
2. Property (اختیاری) `inject` آرایه‌ای از Providerها می‌پذیرد که Nest هنگام نمونه‌سازی، آن‌ها را Resolve می‌کند و به‌عنوان آرگومان به Factory Function می‌دهد. این Providerها را می‌توان به‌صورت اختیاری نیز علامت‌گذاری کرد. این دو فهرست با هم متناظرند: Nest به همان ترتیب، Instanceهای فهرست `inject` را به‌عنوان آرگومان به Factory Function ارسال می‌کند. مثال زیر این رفتار را نشان می‌دهد.

```typescript
@@filename()
const connectionProvider = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider: MyOptionsProvider, optionalProvider?: string) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [MyOptionsProvider, { token: 'SomeOptionalProvider', optional: true }],
  //       \______________/             \__________________/
  //        This provider                The provider with this token
  //        is mandatory.                can resolve to `undefined`.
};

@Module({
  providers: [
    connectionProvider,
    MyOptionsProvider, // class-based provider
    // { provide: 'SomeOptionalProvider', useValue: 'anything' },
  ],
})
export class AppModule {}
@@switch
const connectionProvider = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider, optionalProvider) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [MyOptionsProvider, { token: 'SomeOptionalProvider', optional: true }],
  //       \______________/            \__________________/
  //        This provider               The provider with this token
  //        is mandatory.               can resolve to `undefined`.
};

@Module({
  providers: [
    connectionProvider,
    MyOptionsProvider, // class-based provider
    // { provide: 'SomeOptionalProvider', useValue: 'anything' },
  ],
})
export class AppModule {}
```

#### Alias Providerها: `useExisting`

Syntax `useExisting` به شما امکان می‌دهد برای Providerهای موجود Alias بسازید؛ این کار دو مسیر برای دسترسی به یک Provider واحد فراهم می‌کند. در مثال زیر، Token (رشته‌ای) `'AliasedLoggerService'` یک Alias برای Token (مبتنی بر Class) `LoggerService` است. فرض کنید دو وابستگی متفاوت داریم: یکی به `'AliasedLoggerService'` و دیگری به `LoggerService`. اگر هر دو وابستگی با Scope `SINGLETON` مشخص شده باشند، هر دو به یک Instance واحد Resolve می‌شوند.

```typescript
@Injectable()
class LoggerService {
  /* implementation details */
}

const loggerAliasProvider = {
  provide: 'AliasedLoggerService',
  useExisting: LoggerService,
};

@Module({
  providers: [LoggerService, loggerAliasProvider],
})
export class AppModule {}
```

#### Providerهای غیرمبتنی بر Service

Providerها اغلب Serviceها را تأمین می‌کنند، اما به این مورد محدود نیستند. یک Provider می‌تواند **هر** مقداری را تأمین کند. برای نمونه، یک Provider می‌تواند بر اساس محیط فعلی، یک شیء پیکربندی تأمین کند:

```typescript
const configFactory = {
  provide: 'CONFIG',
  useFactory: () => {
    return process.env.NODE_ENV === 'development' ? devConfig : prodConfig;
  },
};

@Module({
  providers: [configFactory],
})
export class AppModule {}
```

#### Export کردن Provider سفارشی

یک Provider سفارشی نیز مانند هر Provider دیگری، به Module تعریف‌کنندهٔ خود محدود است. برای اینکه در سایر Moduleها در دسترس باشد، باید آن را Export کنید؛ این کار را می‌توانید با Token آن یا با کل شیء Provider انجام دهید.

مثال زیر Provider را از طریق Token آن Export می‌کند:

```typescript
@@filename()
const connectionFactory = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider: OptionsProvider) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [OptionsProvider],
};

@Module({
  providers: [connectionFactory],
  exports: ['CONNECTION'],
})
export class AppModule {}
@@switch
const connectionFactory = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [OptionsProvider],
};

@Module({
  providers: [connectionFactory],
  exports: ['CONNECTION'],
})
export class AppModule {}
```

به‌جای آن، می‌توانید کل شیء Provider را Export کنید:

```typescript
@@filename()
const connectionFactory = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider: OptionsProvider) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [OptionsProvider],
};

@Module({
  providers: [connectionFactory],
  exports: [connectionFactory],
})
export class AppModule {}
@@switch
const connectionFactory = {
  provide: 'CONNECTION',
  useFactory: (optionsProvider) => {
    const options = optionsProvider.get();
    return new DatabaseConnection(options);
  },
  inject: [OptionsProvider],
};

@Module({
  providers: [connectionFactory],
  exports: [connectionFactory],
})
export class AppModule {}
```
