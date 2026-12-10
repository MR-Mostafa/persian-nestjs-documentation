### Moduleها

یک Module، یک کلاس است که `@Module()` به‌عنوان Decorator روی آن قرار گرفته است. این Decorator اطلاعات Metadata لازم را فراهم می‌کند تا **Nest** بتواند ساختار برنامه را سازمان‌دهی و مدیریت کند.

<figure><img class="illustrative-image" src="/assets/Modules_1.png" /></figure>

هر برنامهٔ Nest دست‌کم یک Module دارد که همان **Root Module** است. Root Module نقطهٔ شروعی است که Nest از روی آن **Application Graph** را می‌سازد؛ یعنی ساختار داخلی‌ای که Nest برای Resolve کردن روابط و وابستگی‌ها میان Moduleها و Providerها به کار می‌گیرد. یک برنامهٔ بسیار کوچک ممکن است تنها یک Root Module داشته باشد، اما بیشتر برنامه‌ها دارای چندین Module هستند که هرکدام مجموعه‌ای نزدیک و مرتبط از **قابلیت‌ها** را کپسوله می‌کنند. استفاده از Moduleها روش **توصیه‌شده** برای سازمان‌دهی Componentهای شما است.

`@Module()` یک شیء واحد می‌گیرد که Propertyهای آن، Module را توصیف می‌کنند:

|               |                                                                                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `providers`   | Providerهایی که توسط Injector در Nest نمونه‌سازی می‌شوند و ممکن است دست‌کم در سراسر همین Module به اشتراک گذاشته شوند                                                                                      |
| `controllers` | مجموعهٔ Controllerهای تعریف‌شده در این Module که باید نمونه‌سازی شوند                                                                                                                                    |
| `imports`     | فهرست Moduleهای Import شده که Providerهای موردنیاز در این Module را Export می‌کنند                                                                                                                        |
| `exports`     | زیرمجموعه‌ای از `providers` که توسط این Module تأمین می‌شوند و باید در دسترس سایر Moduleهایی که این Module را Import می‌کنند قرار بگیرند. می‌توانید خود Provider یا Token آن (مقدار `provide`) را قرار دهید |

هر Module به‌صورت پیش‌فرض Providerهای خود را **کپسوله می‌کند**: یعنی فقط می‌توانید Providerهایی را تزریق کنید که بخشی از Module فعلی باشند یا به‌طور صریح توسط یکی از Moduleهای Import شده، Export شده باشند. Providerهایی که یک Module آن‌ها را Export می‌کند، رابط عمومی یا همان API آن Module را تشکیل می‌دهند.

#### Root Module از روی Metadata

یک برنامهٔ کوچک می‌تواند از تعریف کلاس برای Root Module صرف‌نظر کند و Metadata آن را مستقیماً به `NestFactory.create()` بدهد:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { CatsController } from './cats/cats.controller.js';
import { CatsService } from './cats/cats.service.js';

const app = await NestFactory.create({
  controllers: [CatsController],
  providers: [CatsService],
});
await app.listen(process.env.PORT ?? 3000);
```

در این حالت، Nest خودش یک کلاس به نام `AppModule` می‌سازد و `@Module()` را روی آن اعمال می‌کند؛ بنابراین این شیء دقیقاً همان Propertyهای Decorator (از جمله `imports`) را می‌پذیرد. اگر این شیء حاوی Property ناشناخته‌ای باشد، راه‌اندازی برنامه به همان شکل با خطا متوقف می‌شود. دو متد دیگر یعنی `NestFactory.createApplicationContext()` و `NestFactory.createMicroservice()` نیز همین ساختار را می‌پذیرند.

زمانی کلاس را خودتان بنویسید که خودِ Root Module به [Middleware](/middleware) (از طریق متد خود یعنی `configure()`) یا [Lifecycle Hookهای](/fundamentals/lifecycle-events) مخصوص به خود نیاز دارد، یا زمانی که می‌خواهید به آن ارجاع دهید (مانند `app.select(AppModule)`)، یا هنگامی که قرار است دستور `nest generate` موارد ساخته‌شده را در آن ثبت کند.

#### Feature Moduleها

در مثال ما، `CatsController` و `CatsService` ارتباط نزدیکی با هم دارند و به یک دامنهٔ واحد از برنامه اختصاص دارند؛ بنابراین منطقی است که آن‌ها را در قالب یک Feature Module دسته‌بندی کنیم. یک Feature Module کدهای مربوط به یک قابلیت مشخص را سازمان‌دهی می‌کند و مرزها را شفاف نگه می‌دارد. اهمیت این کار هم‌زمان با رشد برنامه یا بزرگ‌تر شدن تیم بیشتر می‌شود و با اصول [SOLID](https://en.wikipedia.org/wiki/SOLID) هم‌راستا است.

در گام بعد، `CatsModule` را می‌سازیم تا Controller و Service را کنار هم گروه‌بندی کند:

```typescript
@@filename(cats/cats.module)
import { Module } from '@nestjs/common';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

@Module({
  controllers: [CatsController],
  providers: [CatsService],
})
export class CatsModule {}
```

> info **نکته** برای ایجاد یک Module با استفاده از CLI، دستور `$ nest g module cats` را اجرا کنید.

در کد بالا، `CatsModule` را در فایل `cats.module.ts` تعریف کردیم و همهٔ فایل‌های مرتبط با آن را به دایرکتوری `cats` انتقال دادیم. آخرین گام آن است که این Module را در Root Module (یعنی `AppModule` که در فایل `app.module.ts` تعریف شده است) Import کنیم:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { CatsModule } from './cats/cats.module.js';

@Module({
  imports: [CatsModule],
})
export class AppModule {}
```

ساختار دایرکتوری اکنون به این شکل است:

<div class="file-tree">
  <div class="item">src</div>
  <div class="children">
    <div class="item">cats</div>
    <div class="children">
      <div class="item">dto</div>
      <div class="children">
        <div class="item">create-cat.dto.ts</div>
      </div>
      <div class="item">interfaces</div>
      <div class="children">
        <div class="item">cat.interface.ts</div>
      </div>
      <div class="item">cats.controller.ts</div>
      <div class="item">cats.module.ts</div>
      <div class="item">cats.service.ts</div>
    </div>
    <div class="item">app.module.ts</div>
    <div class="item">main.ts</div>
  </div>
</div>

#### Shared Moduleها

در Nest، همهٔ Moduleها به‌صورت پیش‌فرض **Singleton** هستند؛ بنابراین می‌توانید یک Instance یکسان از هر Provider را میان چندین Module به اشتراک بگذارید.

<figure><img class="illustrative-image" src="/assets/Shared_Module_1.png" /></figure>

هر Module به‌طور خودکار یک **Shared Module** محسوب می‌شود: به‌محض ساخته شدن، هر Module دیگری می‌تواند دوباره از آن استفاده کند. فرض کنید می‌خواهید یک Instance از `CatsService` را میان چند Module دیگر به اشتراک بگذارید. برای این کار، ابتدا Provider موردنظر یعنی `CatsService` را با افزودن به آرایهٔ `exports` آن Module، **Export** کنید:

```typescript
@@filename(cats.module)
import { Module } from '@nestjs/common';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

@Module({
  controllers: [CatsController],
  providers: [CatsService],
  exports: [CatsService],
})
export class CatsModule {}
```

اکنون هر Module که `CatsModule` را Import کند، به `CatsService` دسترسی دارد و همان Instance واحد را با تمام Moduleهای دیگری که آن را Import کرده‌اند به اشتراک می‌گذارد.

ثبت مستقیم `CatsService` در تک‌تک Moduleهایی که به آن نیاز دارند نیز کار می‌کند، اما در آن حالت هر Module یک Instance مجزا از آن Service دریافت خواهد کرد. ساخت چندین Instance مصرف حافظه را افزایش می‌دهد و می‌تواند به رفتارهای پیش‌بینی‌نشده‌ای منجر شود. برای مثال، اگر Service دارای State داخلی باشد، ممکن است State در Instanceهای مختلف یکسان نباشد.

کپسوله کردن `CatsService` در یک Module مانند `CatsModule` و Export کردن آن تضمین می‌کند که هر Module که `CatsModule` را Import می‌کند، از همان Instance مشترک استفاده کند. این کار مصرف حافظه را کاهش می‌دهد و رفتار برنامه را پیش‌بینی‌پذیرتر می‌کند، زیرا State و منابع مشترک در یک نقطه مدیریت می‌شوند. اشتراک‌گذاری بهینهٔ Serviceها در سراسر برنامه یکی از مزایای کلیدی Modularity و Dependency Injection است.

<app-banner-observe></app-banner-observe>

#### Re-export کردن Module

همان‌طور که در بالا دیدیم، Moduleها می‌توانند Providerهای داخلی خود را Export کنند. علاوه بر آن، می‌توانند Moduleهایی را که Import کرده‌اند Re-export کنند. در مثال زیر، `CommonModule` هم به داخل `CoreModule` Import شده **و** هم از آن Export شده است؛ در نتیجه برای هر Module که `CoreModule` را Import کند در دسترس خواهد بود.

```typescript
@Module({
  imports: [CommonModule],
  exports: [CommonModule],
})
export class CoreModule {}
```

#### Dependency Injection

کلاس یک Module نیز می‌تواند Providerها را **تزریق** کند (مثلاً برای پیکربندی):

```typescript
@@filename(cats.module)
import { Module } from '@nestjs/common';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

@Module({
  controllers: [CatsController],
  providers: [CatsService],
})
export class CatsModule {
  constructor(private catsService: CatsService) {}
}
@@switch
import { Module, Dependencies } from '@nestjs/common';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

@Module({
  controllers: [CatsController],
  providers: [CatsService],
})
@Dependencies(CatsService)
export class CatsModule {
  constructor(catsService) {
    this.catsService = catsService;
  }
}
```

با این حال، خود کلاس‌های Module را به دلیل ایجاد [Circular Dependencyها](/fundamentals/circular-dependency) نمی‌توان به‌عنوان Provider تزریق کرد.

#### Global Moduleها

Import کردن مجموعهٔ ثابتی از Moduleها در همهٔ بخش‌های برنامه می‌تواند خسته‌کننده شود. در [Angular](https://angular.dev)، `providers` در Scope سراسری ثبت می‌شوند و پس از تعریف، در همه‌جا در دسترس هستند. در مقابل، Nest هر Provider را در Scope همان Module کپسوله می‌کند: بدون Import کردن Module دربرگیرندهٔ آن‌ها، نمی‌توانید از Providerهای یک Module در جای دیگری استفاده کنید.

اگر می‌خواهید مجموعه‌ای از Providerها به‌صورت آماده در همه‌جای برنامه در دسترس باشند (مانند Helperها یا اتصال‌های Database)، آن Module را با `@Global()` به یک Module **سراسری** تبدیل کنید:

```typescript
import { Module, Global } from '@nestjs/common';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

@Global()
@Module({
  controllers: [CatsController],
  providers: [CatsService],
  exports: [CatsService],
})
export class CatsModule {}
```

`@Global()` آن Module را Global-scoped می‌کند. Global Moduleها را **فقط یک بار** ثبت کنید؛ معمولاً در Root Module یا در Core Module. در مثال بالا، این Provider یعنی `CatsService` در همه‌جا در دسترس خواهد بود و Moduleهایی که آن را تزریق می‌کنند نیازی ندارند `CatsModule` را به آرایهٔ `imports` خود اضافه کنند.

> info **نکته** توصیه نمی‌کنیم در طراحی برنامه همه‌چیز را سراسری کنید. Global Moduleها کدهای Boilerplate را کاهش می‌دهند، اما استفاده از آرایهٔ `imports` باعث می‌شود API یک Module به شکلی کنترل‌شده و صریح در اختیار سایر Moduleها قرار بگیرد. این کار قابلیت نگهداری ساختار برنامه را حفظ می‌کند، تنها بخش‌هایی از هر Module را که دیگران واقعاً نیاز دارند به اشتراک می‌گذارد و از وابستگی غیرضروری میان بخش‌های نامرتبط برنامه جلوگیری می‌کند.

#### Dynamic Moduleها

Dynamic Moduleها اجازه می‌دهند Moduleهایی بسازید که در Runtime پیکربندی می‌شوند. این قابلیت زمانی کاربردی است که Providerهای یک Module به گزینه‌هایی وابسته باشند که توسط Module دیگر (هنگام Import کردن آن) تأمین می‌شوند. برای مثال، `FeatureFlagsModule` در کد زیر، Feature Flagهای برنامه را از طریق متد ایستای خود یعنی `forRoot()` دریافت می‌کند:

```typescript
@@filename(feature-flags.module)
import { DynamicModule, Module } from '@nestjs/common';
import { FEATURE_FLAGS } from './feature-flags.constants.js';
import { FeatureFlagsService } from './feature-flags.service.js';

@Module({
  providers: [FeatureFlagsService],
  exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {
  static forRoot(flags: Record<string, boolean>): DynamicModule {
    return {
      module: FeatureFlagsModule,
      providers: [{ provide: FEATURE_FLAGS, useValue: flags }],
    };
  }
}
@@switch
import { Module } from '@nestjs/common';
import { FEATURE_FLAGS } from './feature-flags.constants.js';
import { FeatureFlagsService } from './feature-flags.service.js';

@Module({
  providers: [FeatureFlagsService],
  exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {
  static forRoot(flags) {
    return {
      module: FeatureFlagsModule,
      providers: [{ provide: FEATURE_FLAGS, useValue: flags }],
    };
  }
}
```

Injection Token با نام `FEATURE_FLAGS` یک ثابت ساده است (`export const FEATURE_FLAGS = 'FEATURE_FLAGS';`)؛ همان‌طور که در بخش [Tokenهای Provider غیرمبتنی بر کلاس](/fundamentals/custom-providers#non-class-based-provider-tokens) توضیح داده شده است.

> info **نکته** این متد یعنی `forRoot()` می‌تواند یک Dynamic Module را به‌صورت Synchronous یا Asynchronous (یعنی از طریق یک `Promise`) برگرداند.

Propertyهای بازگردانده‌شده توسط `forRoot()` مقادیر Metadata تعریف‌شده در `@Module()` را **گسترش می‌دهند** (نه اینکه جایگزین آن‌ها شوند). بنابراین Module نهایی هم دارای `FeatureFlagsService` تعریف‌شده به‌صورت ایستا و هم دارای Provider ثبت‌شده به‌صورت پویا یعنی `FEATURE_FLAGS` است. از آنجا که هر دو به یک Module تعلق دارند، این Service می‌تواند Flagها را تزریق کند:

```typescript
@@filename(feature-flags.service)
import { Inject, Injectable } from '@nestjs/common';
import { FEATURE_FLAGS } from './feature-flags.constants.js';

@Injectable()
export class FeatureFlagsService {
  constructor(
    @Inject(FEATURE_FLAGS) private readonly flags: Record<string, boolean>,
  ) {}

  isEnabled(flag: string): boolean {
    return this.flags[flag] ?? false;
  }
}
@@switch
import { Dependencies, Injectable } from '@nestjs/common';
import { FEATURE_FLAGS } from './feature-flags.constants.js';

@Injectable()
@Dependencies(FEATURE_FLAGS)
export class FeatureFlagsService {
  constructor(flags) {
    this.flags = flags;
  }

  isEnabled(flag) {
    return this.flags[flag] ?? false;
  }
}
```

این Module فقط `FeatureFlagsService` را Export می‌کند؛ در نتیجه خود Flagها در حد جزئیات پیاده‌سازی داخلی Module باقی می‌مانند.

`FeatureFlagsModule` را به شکل زیر Import و پیکربندی کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module.js';

@Module({
  imports: [
    FeatureFlagsModule.forRoot({
      newCheckout: true,
      betaDashboard: false,
    }),
  ],
})
export class AppModule {}
```

تنها همان Module که `FeatureFlagsModule.forRoot()` را Import می‌کند می‌تواند `FeatureFlagsService` را تزریق کند. فراخوانی دوبارهٔ `forRoot()` در یک Module دیگر، یک Instance دوم با پیکربندی مجزا ایجاد می‌کند. برای اشتراک‌گذاری یک Instance واحد، Module را یک بار پیکربندی کنید و آن را Re-export کنید. برای Re-export کردن یک Dynamic Module، خود کلاس آن Module را بدون فراخوانی دوبارهٔ `forRoot()` در آرایهٔ `exports` قرار دهید:

```typescript
@@filename(core.module)
import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module.js';

@Module({
  imports: [
    FeatureFlagsModule.forRoot({
      newCheckout: true,
      betaDashboard: false,
    }),
  ],
  exports: [FeatureFlagsModule],
})
export class CoreModule {}
```

اکنون هر Module که `CoreModule` را Import کند می‌تواند `FeatureFlagsService` را تزریق کند و همهٔ آن‌ها از همان Flagهای مشترک استفاده خواهند کرد.

در روشی دیگر، برای ثبت یک Dynamic Module در Scope سراسری، Property با نام `global` را در شیء بازگشتی از `forRoot()` برابر با `true` قرار دهید. با این کار، `FeatureFlagsService` بدون نیاز به Import کردن هیچ Module دیگری در همه‌جا قابل‌تزریق می‌شود:

```typescript
return {
  global: true,
  module: FeatureFlagsModule,
  providers: [{ provide: FEATURE_FLAGS, useValue: flags }],
};
```

> warning **هشدار** همان‌طور که پیش‌تر اشاره شد، سراسری کردن همه‌چیز **تصمیم طراحی مناسبی نیست**.

گزینه‌هایی که مقدارشان تنها در Runtime مشخص می‌شود (مانند مقادیر خوانده‌شده توسط `ConfigService`) به نسخهٔ Asynchronous از `forRoot()` نیاز دارند. فصل [Dynamic Moduleها](/fundamentals/dynamic-modules) این موضوع و جزئیات بیشتری را پوشش می‌دهد.

> info **نکته** برای یادگیری نحوهٔ ساخت Dynamic Moduleهای بسیار قابل‌سفارشی‌سازی با `ConfigurableModuleBuilder`، بخش [Configurable Module Builder](/fundamentals/dynamic-modules#configurable-module-builder) را ببینید.
