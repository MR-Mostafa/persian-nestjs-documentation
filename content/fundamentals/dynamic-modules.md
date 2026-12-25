### Dynamic Moduleها

[فصل Moduleها](/modules) مبانی Moduleهای Nest را پوشش می‌دهد و معرفی کوتاهی از [Dynamic Moduleها](/modules#dynamic-modules) ارائه می‌کند. این فصل موضوع را بیشتر باز می‌کند: Dynamic Moduleها چه هستند، چگونه ساخته می‌شوند و چه زمانی باید از آن‌ها استفاده کرد.

#### مقدمه

بیشتر مثال‌های کد در بخش **Overview** مستندات از Moduleهای معمولی یا Static استفاده می‌کنند. Moduleها گروه‌هایی از Componentها مانند [Providerها](/providers) و [Controllerها](/controllers) را تعریف می‌کنند که در کنار هم بخش ماژولاری از برنامه را می‌سازند. آن‌ها یک Execution Context یا Scope برای این Componentها فراهم می‌کنند. برای نمونه، Providerهای تعریف‌شده در یک Module بدون نیاز به Export شدن برای سایر اعضای همان Module قابل دسترس هستند. وقتی لازم است یک Provider بیرون از یک Module در دسترس باشد، ابتدا از Module میزبان خود Export و سپس در Module مصرف‌کننده Import می‌شود.

یک مثال آشنا را در نظر بگیرید. ابتدا `UsersModule`، `UsersService` را فراهم و Export می‌کند. `UsersModule` Module **میزبان** برای `UsersService` است.

```typescript
import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';

@Module({
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

در گام بعد، `AuthModule`، `UsersModule` را Import می‌کند و به این ترتیب Providerهای Export شدهٔ `UsersModule` درون `AuthModule` در دسترس قرار می‌گیرند:

```typescript
import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [UsersModule],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
```

این ساختارها به ما امکان می‌دهند برای نمونه `UsersService` را به `AuthService` (که در `AuthModule` میزبانی می‌شود) تزریق کنیم:

```typescript
import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(private readonly usersService: UsersService) {}
  /*
    Implementation that makes use of this.usersService
  */
}
```

به این روش، اتصال **Static** Moduleها می‌گوییم. تمام اطلاعاتی که Nest برای متصل کردن Moduleها به یکدیگر نیاز دارد در Moduleهای میزبان و مصرف‌کننده تعریف شده است. Nest با انجام مراحل زیر، `UsersService` را درون `AuthModule` در دسترس قرار می‌دهد:

1. نمونه‌سازی از `UsersModule`، شامل Import کردن Moduleهایی که خود `UsersModule` مصرف می‌کند و Resolve کردن هرگونه وابستگی به‌صورت Transitive (به [Providerهای سفارشی](/fundamentals/custom-providers) مراجعه کنید).
2. نمونه‌سازی از `AuthModule` و در دسترس قرار دادن Providerهای Export شدهٔ `UsersModule` برای Componentهای درون `AuthModule` (گویی در خود `AuthModule` تعریف شده بودند).
3. تزریق یک Instance از `UsersService` به `AuthService`.

#### کاربرد Dynamic Module

در اتصال Static Moduleها، Module مصرف‌کننده هیچ راهی برای **تأثیرگذاری** بر نحوهٔ پیکربندی Providerهای Module میزبان ندارد. این موضوع برای Moduleهای عمومی که باید برای هر مصرف‌کننده رفتار متفاوتی داشته باشند اهمیت دارد؛ درست مانند یک «Plugin» که پیش از استفاده به مقداری پیکربندی نیاز دارد.

به‌عنوان مثال، یک Module برای تولید شناسه‌های عمومی Entityهای شما در نظر بگیرید. شناسه‌هایی که با یک پیشوند نوع آغاز می‌شوند، مانند `usr_` برای کاربران و `ord_` برای سفارش‌ها، در یک نگاه مشخص می‌کنند به کدام نوع Entity اشاره دارند. منطق تولید برای همهٔ Entityها یکسان است و تنها پیشوند تفاوت دارد. با اتصال Static، یک `IdGeneratorModule` فقط می‌تواند یک تولیدکننده با یک پیکربندی ثابت برای همهٔ Moduleهایی که آن را Import می‌کنند فراهم کند. در حالی که می‌خواهیم `UsersModule` و `OrdersModule` هر یک این Module را با پیشوند اختصاصی خودشان Import کنند.

**Dynamic Moduleها** دقیقاً برای همین نیاز طراحی شده‌اند. یک Dynamic Module، API لازم را فراهم می‌کند تا هنگام Import کردن یک Module در Module دیگر، Propertyها و رفتار آن را سفارشی کنید.

<app-banner-observe></app-banner-observe>

#### مثال Dynamic Module

بهتر است ابتدا ببینیم این Module از دیدگاه Module مصرف‌کننده چگونه به نظر می‌رسد و سپس به ترتیب معکوس به پیاده‌سازی آن برسیم. در یک Static Import هیچ راهی برای ارسال پیشوند وجود ندارد:

```typescript
import { Module } from '@nestjs/common';
import { IdGeneratorModule } from '../id-generator/id-generator.module.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [IdGeneratorModule],
  providers: [UsersService],
})
export class UsersModule {}
```

در مقابل، یک Dynamic Import یک شیء گزینه‌ها ارسال می‌کند. آرایه‌های `imports` در این دو مثال را مقایسه کنید:

```typescript
import { Module } from '@nestjs/common';
import { IdGeneratorModule } from '../id-generator/id-generator.module.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [IdGeneratorModule.register({ prefix: 'usr' })],
  providers: [UsersService],
})
export class UsersModule {}
```

اجزای سازندهٔ مثال Dynamic را بررسی می‌کنیم:

1. `IdGeneratorModule` یک Class معمولی است؛ بنابراین باید یک **Static Method** به نام `register()` داشته باشد. این Method به این دلیل Static است که روی خود Class فراخوانی می‌شود، نه روی یک **Instance** از آن Class. این Method می‌تواند هر نامی داشته باشد، اما طبق قرارداد `register()`، `forRoot()` یا `forFeature()` نام‌گذاری می‌شود (به [رهنمودهای جامعه](#community-guidelines) مراجعه کنید).
2. Method `register()` را خودمان تعریف می‌کنیم؛ بنابراین می‌تواند هر آرگومانی را که بخواهیم بپذیرد. معمولاً، مانند همین مثال، یک شیء گزینه‌ها می‌پذیرد.
3. مقدار بازگشتی از `register()` در آرایهٔ `imports`، در کنار Classهای Module قرار می‌گیرد؛ بنابراین باید چیزی باشد که Nest بتواند با آن مانند یک Module رفتار کند.

در واقع، `register()` یک `DynamicModule` برمی‌گرداند. یک Dynamic Module، نوعی Module است که در Runtime ساخته می‌شود. این شیء دقیقاً همان Propertyهای Metadata یک Static Module را به اضافهٔ یک Property اضافی به نام `module` دارد. در ادامه، برای مقایسه، یک تعریف نمونه از Static Module آمده است:

```typescript
@Module({
  imports: [DogsModule],
  controllers: [CatsController],
  providers: [CatsService],
  exports: [CatsService],
})
```

یک Dynamic Module شیئی با همان Propertyها است، به‌علاوهٔ Property `module` که به خود Class مربوط به Module ارجاع می‌دهد.

> info **نکته** برای یک Dynamic Module، تمام Propertyهای شیء گزینه‌های Module اختیاری هستند، **به‌جز** `module`.

بنابراین وظیفهٔ Static Method `register()` این است که شیئی را برگرداند که Interface `DynamicModule` را پیاده‌سازی می‌کند. فراخوانی آن یک Module را در اختیار آرایهٔ `imports` قرار می‌دهد؛ بسیار شبیه به فهرست کردن یک Class مربوط به Module در حالت Static. تفاوت در این است که Propertyهای Module به‌جای تعریف ثابت در Decorator `@Module()`، از طریق کد مشخص می‌شوند.

دو نکتهٔ دیگر برای تکمیل این بحث:

1. آرایهٔ `imports` در Decorator `@Module()` نه‌تنها Classهای Module (برای نمونه `imports: [UsersModule]`)، بلکه Dynamic Moduleهای بازگشتی از Static Methodها (برای نمونه `imports: [IdGeneratorModule.register(...)]`) را نیز می‌پذیرد.
2. یک Dynamic Module خودش هم می‌تواند Moduleهای دیگر را Import کند. اگر به Providerهایی از سایر Moduleها وابسته است، آن‌ها را در Property اختیاری `imports` آن فهرست کنید؛ دقیقاً همان‌طور که در Decorator `@Module()` یک Static Module انجام می‌دهید.

با در نظر گرفتن این موارد، نخستین نسخهٔ `IdGeneratorModule` به‌صورت Dynamic چنین است:

```typescript
import { DynamicModule, Module } from '@nestjs/common';
import { IdGenerator } from './id-generator.js';

@Module({})
export class IdGeneratorModule {
  static register(): DynamicModule {
    return {
      module: IdGeneratorModule,
      providers: [IdGenerator],
      exports: [IdGenerator],
    };
  }
}
```

فراخوانی `IdGeneratorModule.register()` یک شیء `DynamicModule` برمی‌گرداند که Propertyهای آن اساساً همان مواردی است که تاکنون به‌عنوان Metadata از طریق Decorator `@Module()` فراهم می‌کردیم.

> info **نکته** `DynamicModule` را از `@nestjs/common` Import کنید.

با این حال، این Module هنوز قابل پیکربندی نیست. در بخش بعدی این موضوع را حل می‌کنیم.

#### پیکربندی Module

Module مصرف‌کننده، همان‌طور که در بالا نشان داده شد، گزینه‌ها را به `register()` ارسال می‌کند. پرسش این است که چگونه این گزینه‌ها را به Component نیازمند آن‌ها برسانیم. `IdGeneratorModule` یک Service قابل تزریق به نام `IdGenerator` را میزبانی و Export می‌کند و این `IdGenerator` است که به پیشوند نیاز دارد. فعلاً مقدار پیشوند به‌صورت Hardcoded در این Service نوشته شده است:

```typescript
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

@Injectable()
export class IdGenerator {
  generate(): string {
    const options = { prefix: 'usr' };
    return `${options.prefix}_${randomUUID()}`;
  }
}
```

کار باقی‌ماندهٔ ما انتقال شیء `options` از Method `register()` به `IdGenerator` است و برای این کار از _Dependency Injection_ استفاده می‌کنیم. نکتهٔ کلیدی این است: `IdGeneratorModule`، `IdGenerator` را تأمین می‌کند و `IdGenerator` به شیء `options` وابسته است که تنها در Runtime فراهم می‌شود. بنابراین، در Runtime، ابتدا شیء `options` را به Nest IoC Container متصل می‌کنیم و سپس اجازه می‌دهیم Nest آن را به `IdGenerator` تزریق کند. همان‌طور که فصل **Providerهای سفارشی** توضیح می‌دهد، Providerها می‌توانند [هر مقداری باشند](/fundamentals/custom-providers#non-service-based-providers)، نه فقط Serviceها؛ بنابراین یک شیء سادهٔ `options` نیز کار می‌کند.

ابتدا گزینه‌ها را با یک Interface توصیف کنید و یک Injection Token برای آن‌ها تعریف کنید. اگر یک Token به‌عنوان ثابت (یا یک `Symbol`) در فایلی جداگانه تعریف شود، می‌توان آن را هر جا نیاز بود Import کرد:

```typescript
@@filename(id-generator.interfaces)
export interface IdGeneratorModuleOptions {
  prefix: string;
}

export const ID_GENERATOR_OPTIONS = 'ID_GENERATOR_OPTIONS';
```

سپس در Static Method `register()`، شیء گزینه‌ها را به IoC Container متصل کنید. از آنجا که Module را به‌صورت پویا می‌سازیم و یکی از Propertyهای Module فهرست Providerهای آن است، شیء گزینه‌ها را به‌عنوان یک Provider تعریف می‌کنیم. به آرایهٔ `providers` توجه کنید:

```typescript
import { DynamicModule, Module } from '@nestjs/common';
import { IdGenerator } from './id-generator.js';
import {
  ID_GENERATOR_OPTIONS,
  IdGeneratorModuleOptions,
} from './id-generator.interfaces.js';

@Module({})
export class IdGeneratorModule {
  static register(options: IdGeneratorModuleOptions): DynamicModule {
    return {
      module: IdGeneratorModule,
      providers: [
        {
          provide: ID_GENERATOR_OPTIONS,
          useValue: options,
        },
        IdGenerator,
      ],
      exports: [IdGenerator],
    };
  }
}
```

اکنون گزینه‌ها را به `IdGenerator` تزریق کنید. یک Provider ثبت‌شده با Token غیرمبتنی بر Class، همان‌طور که در بخش [Tokenهای Provider غیرمبتنی بر Class](/fundamentals/custom-providers#non-class-based-provider-tokens) توضیح داده شده، با Decorator `@Inject()` تزریق می‌شود:

```typescript
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ID_GENERATOR_OPTIONS,
  type IdGeneratorModuleOptions,
} from './id-generator.interfaces.js';

@Injectable()
export class IdGenerator {
  constructor(
    @Inject(ID_GENERATOR_OPTIONS)
    private readonly options: IdGeneratorModuleOptions,
  ) {}

  generate(): string {
    return `${this.options.prefix}_${randomUUID()}`;
  }
}
```

با آماده شدن این بخش‌ها، هر Module مصرف‌کننده، Generator اختصاصی خودش را پیکربندی می‌کند:

```typescript
@Module({
  imports: [IdGeneratorModule.register({ prefix: 'usr' })],
  providers: [UsersService],
})
export class UsersModule {}

@Module({
  imports: [IdGeneratorModule.register({ prefix: 'ord' })],
  providers: [OrdersService],
})
export class OrdersModule {}
```

هر دو `UsersService` و `OrdersService`، `IdGenerator` را تزریق می‌کنند، اما هر یک Instance اختصاصی خودش را دریافت می‌کند که توسط Module Importکننده پیکربندی شده است: شناسه‌های کاربر با `usr_` و شناسه‌های سفارش با `ord_` آغاز می‌شوند.

یک مثال آماده و قابل اجرا در [نمونهٔ Dynamic Moduleها](https://github.com/nestjs/nest/tree/master/sample/25-dynamic-modules) روی GitHub در دسترس است.

#### رهنمودهای جامعه

ممکن است در برخی Packageهای `@nestjs/` با Methodهایی مانند `forRoot()`، `register()` و `forFeature()` روبه‌رو شده باشید و کنجکاو بوده باشید چه تفاوتی با هم دارند. قانون سخت‌گیرانه‌ای وجود ندارد، اما Packageهای `@nestjs/` از این رهنمودها پیروی می‌کنند:

- `register()` یک Dynamic Module را تنها برای استفادهٔ Module فراخوانی‌کننده پیکربندی می‌کند، درست مانند `IdGeneratorModule` ما. برای نمونه، با `@nestjs/http-client`، دستور `HttpClientModule.register({{ '{' }} baseUrl: 'someUrl' {{ '}' }})` یک HTTP Client برای Module فراخوانی‌کننده پیکربندی می‌کند. Module دیگری می‌تواند `HttpClientModule.register({{ '{' }} baseUrl: 'somewhere else' {{ '}' }})` را فراخوانی کند تا یک Client با پیکربندی متفاوت دریافت کند. می‌توانید این کار را در هر تعداد Module که بخواهید انجام دهید.
- `forRoot()` یک Dynamic Module را یک بار پیکربندی می‌کند و از همان پیکربندی در چندین جا (احتمالاً بدون آگاهی مصرف‌کنندگان) دوباره استفاده می‌کند. به همین دلیل هر برنامه یک `GraphQLModule.forRoot()`، یک `TypeOrmModule.forRoot()` و مواردی از این دست دارد.
- `forFeature()` از پیکربندی تنظیم‌شده توسط `forRoot()` استفاده می‌کند، اما بخشی از آن را متناسب با نیازهای Module فراخوانی‌کننده تغییر می‌دهد (برای نمونه، اینکه Module به کدام Repositoryها دسترسی دارد یا Logger باید از کدام Context استفاده کند).

هر یک از این موارد معمولاً همتای Asynchronous نیز دارد (`registerAsync()`، `forRootAsync()` و `forFeatureAsync()`) که همان کاربرد را دارد، اما پیکربندی را از طریق Dependency Injection در Nest Resolve می‌کند.

#### Dynamic module identity

به‌صورت پیش‌فرض، Nest هر Dynamic Module را از طریق ارجاع شیء آن شناسایی می‌کند (`moduleIdGeneratorAlgorithm: 'reference'`). فراخوانی `IdGeneratorModule.register({{ '{' }} prefix: 'usr' {{ '}' }})` در دو Module متفاوت، دو شیء Dynamic Module مجزا و در نتیجه دو Instance جداگانه از Module (و Instanceهای جداگانه‌ای از Providerهای آن‌ها) تولید می‌کند، حتی زمانی که گزینه‌ها کاملاً یکسان باشند.

برای اشتراک‌گذاری یک Instance واحد از یک Dynamic Module میان چندین Module، شیء `DynamicModule` بازگشتی را به یک متغیر مشترک اختصاص دهید و هر جا نیاز بود Import کنید، یا آن را یک بار در یک Module Import کرده و [دوباره Export کنید](/modules#dynamic-modules).

اگر به‌جای آن می‌خواهید Nest آن دسته از Dynamic Moduleهایی را که تعاریف Serialize شدهٔ آن‌ها با هم مطابقت دارد ادغام کند، هنگام ایجاد برنامه (یا یک Microservice، Application Context یا Testing Module)، گزینهٔ `moduleIdGeneratorAlgorithm` را روی `'deep-hash'` تنظیم کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  moduleIdGeneratorAlgorithm: 'deep-hash',
});
```

با `'deep-hash'`، Nest تعریف هر Dynamic Module را Serialize و Hash می‌کند؛ بنابراین فراخوانی‌های جداگانه‌ای که تعاریف آن‌ها به شکل یکسانی Serialize می‌شوند، یک Instance واحد از Module را به اشتراک می‌گذارند. Serialize کردن اشیای بزرگی که به یک Dynamic Module متصل هستند سربار راه‌اندازی ایجاد می‌کند، و تعاریفی که قابل Serialize کردن نباشند به هویت مبتنی بر ارجاع بازمی‌گردند.

> info **نکته** در [تست‌نویسی](/fundamentals/testing)، `Test.createTestingModule()` همین گزینه را به‌عنوان آرگومان دوم می‌پذیرد (`Test.createTestingModule(metadata, {{ '{' }} moduleIdGeneratorAlgorithm: 'deep-hash' {{ '}' }})`). توجه داشته باشید که `overrideModule()` صرف‌نظر از این تنظیم، همچنان Dynamic Moduleها را بر اساس ارجاع شیء تطبیق می‌دهد.

#### Configurable Module Builder

ساخت دستی Dynamic Moduleهایی با قابلیت پیکربندی بالا که Methodهای Asynchronous (`registerAsync()`، `forRootAsync()` و غیره) را نیز ارائه دهند، پیچیده است؛ به‌ویژه برای تازه‌واردان. Nest برای ساده‌سازی این کار، Class `ConfigurableModuleBuilder` را فراهم کرده است که در چند خط کد، یک «الگوی اولیه» برای Module می‌سازد.

به‌عنوان مثال، `IdGeneratorModule` بالا را طوری تبدیل می‌کنیم که از `ConfigurableModuleBuilder` استفاده کند. این Module همچنان Interface `IdGeneratorModuleOptions` را حفظ می‌کند، اما Builder خودش Injection Token را تولید می‌کند؛ بنابراین دیگر نیازی به ثابت `ID_GENERATOR_OPTIONS` نیست.

فایل جدیدی در کنار `id-generator.module.ts` با نام `id-generator.module-definition.ts` بسازید و با `ConfigurableModuleBuilder` تعریف `IdGeneratorModule` را ایجاد کنید:

```typescript
@@filename(id-generator.module-definition)
import { ConfigurableModuleBuilder } from '@nestjs/common';
import type { IdGeneratorModuleOptions } from './id-generator.interfaces.js';

export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<IdGeneratorModuleOptions>().build();
@@switch
import { ConfigurableModuleBuilder } from '@nestjs/common';

export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder().build();
```

در گام بعد، فایل `id-generator.module.ts` را تغییر دهید تا از `ConfigurableModuleClass` تولیدشده ارث‌بری کند:

```typescript
import { Module } from '@nestjs/common';
import { IdGenerator } from './id-generator.js';
import { ConfigurableModuleClass } from './id-generator.module-definition.js';

@Module({
  providers: [IdGenerator],
  exports: [IdGenerator],
})
export class IdGeneratorModule extends ConfigurableModuleClass {}
```

مانند هر Dynamic Module دیگری، Metadata بازگشتی از Methodهای تولیدشده، Metadata موجود در Decorator `@Module()` را گسترش می‌دهد؛ بنابراین `IdGenerator` در کنار Provider گزینه‌هایی که به‌صورت خودکار تولید شده است، تأمین و Export می‌شود.

در نهایت، `IdGenerator` را به‌روزرسانی کنید تا به‌جای Token `ID_GENERATOR_OPTIONS`، Provider گزینه‌های تولیدشده توسط Builder را تزریق کند:

```typescript
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IdGeneratorModuleOptions } from './id-generator.interfaces.js';
import { MODULE_OPTIONS_TOKEN } from './id-generator.module-definition.js';

@Injectable()
export class IdGenerator {
  constructor(
    @Inject(MODULE_OPTIONS_TOKEN)
    private readonly options: IdGeneratorModuleOptions,
  ) {}

  generate(): string {
    return `${this.options.prefix}_${randomUUID()}`;
  }
}
```

ارث‌بری از `ConfigurableModuleClass` نه‌تنها Method `register()` را (مانند پیاده‌سازی دستی) در اختیار `IdGeneratorModule` می‌گذارد، بلکه `registerAsync()` را نیز فراهم می‌کند که به مصرف‌کنندگان امکان می‌دهد Module را به‌صورت Asynchronous پیکربندی کنند. برای نمونه، Factory زیر پیشوند را با استفاده از `ConfigService` از Package [`@nestjs/config`](/application/configuration) می‌خواند:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { IdGeneratorModule } from '../id-generator/id-generator.module.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [
    IdGeneratorModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        prefix: configService.getOrThrow<string>('USER_ID_PREFIX'),
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [UsersService],
})
export class UsersModule {}
```

Method `registerAsync()` شیئی با Propertyهای زیر می‌گیرد:

```typescript
{
  /**
   * Modules whose exported providers the factory, class, or existing
   * provider depends on.
   */
  imports?: ModuleMetadata['imports'];
  /**
   * Function returning options (or a Promise resolving to options) to configure the
   * module.
   */
  useFactory?: (...args: any[]) => Promise<ModuleOptions> | ModuleOptions;
  /**
   * Dependencies that a Factory may inject.
   */
  inject?: FactoryProvider['inject'];
  /**
   * Injection token resolving to a class that will be instantiated as a provider.
   * The class must implement the corresponding interface.
   */
  useClass?: Type<
    ConfigurableModuleOptionsFactory<ModuleOptions, FactoryClassMethodKey>
  >;
  /**
   * Injection token resolving to an existing provider. The provider must implement
   * the corresponding interface.
   */
  useExisting?: Type<
    ConfigurableModuleOptionsFactory<ModuleOptions, FactoryClassMethodKey>
  >;
  /**
   * List of parent module's providers that will be filtered to only provide necessary
   * providers for the 'inject' array.
   */
  provideInjectionTokensFrom?: Provider[];
}
```

این Propertyها را یک‌به‌یک بررسی می‌کنیم:

- `imports` - Moduleهایی که باید در Dynamic Module، Import شوند تا Factory، Class یا Provider موجود بتواند Providerهای Export شدهٔ آن‌ها را تزریق کند. مثال بالا `ConfigModule` را برای تزریق `ConfigService`، Import می‌کند.
- `useFactory` - تابعی که شیء گزینه‌ها را برمی‌گرداند. این تابع می‌تواند Synchronous یا Asynchronous باشد. برای تزریق وابستگی‌ها به Factory Function، از Property `inject` استفاده کنید. مثال بالا از همین حالت استفاده می‌کند.
- `inject` - آرایه‌ای از وابستگی‌ها برای تزریق به Factory Function. ترتیب وابستگی‌ها باید با ترتیب پارامترهای Factory Function مطابقت داشته باشد.
- `useClass` - یک Class برای نمونه‌سازی به‌عنوان Provider. این Class باید Interface متناظر را پیاده‌سازی کند که به‌صورت پیش‌فرض به معنای ارائهٔ Method `create()` برای برگرداندن شیء گزینه‌ها است. بخش [Options Factory Class سفارشی](#custom-options-factory-class) در ادامه را ببینید.
- `useExisting` - گونه‌ای از `useClass` که به‌جای دستور دادن به Nest برای ساخت یک Instance جدید از Class، از یک Provider موجود دوباره استفاده می‌کند. این Provider باید همان Interface مربوط به یک Class در `useClass` را پیاده‌سازی کند (و در نتیجه باید Method `create()` را فراهم کند، مگر آنکه نام Method را مطابق توضیح بخش [Options Factory Class سفارشی](#custom-options-factory-class) در ادامه تغییر دهید).
- `provideInjectionTokensFrom` - همراه با `useFactory` (یا `useExisting`) و `inject` به کار می‌رود: فهرستی از Providerها که Nest موارد فهرست‌شده در `inject` را از میان آن‌ها انتخاب می‌کند و در Dynamic Module ثبت می‌کند. این ویژگی زمانی مفید است که یک Module گزینه‌های خودش را به Module تودرتویی منتقل می‌کند که آن را به‌صورت Asynchronous پیکربندی می‌کند.

همیشه دقیقاً یکی از سه گزینهٔ `useFactory`، `useClass` و `useExisting` را انتخاب کنید، زیرا این سه با هم قابل ترکیب نیستند.

#### کلید Method سفارشی

به‌صورت پیش‌فرض، `ConfigurableModuleClass` دو Method به نام‌های `register()` و همتای آن یعنی `registerAsync()` فراهم می‌کند. برای استفاده از نام Method متفاوت، از Method `ConfigurableModuleBuilder#setClassMethodName` استفاده کنید. برای نمونه، اگر قرار است Module شما یک بار برای کل برنامه پیکربندی شود، [رهنمودهای جامعه](#community-guidelines) نام `forRoot()` را پیشنهاد می‌کنند:

```typescript
@@filename(id-generator.module-definition)
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<IdGeneratorModuleOptions>()
    .setClassMethodName('forRoot')
    .build();
@@switch
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder().setClassMethodName('forRoot').build();
```

این کار به `ConfigurableModuleBuilder` دستور می‌دهد به‌جای آن، یک Class با Methodهای `forRoot()` و `forRootAsync()` تولید کند:

```typescript
@Module({
  imports: [
    IdGeneratorModule.forRoot({ prefix: 'id' }), // <-- note "forRoot" instead of "register"
    // or alternatively:
    // IdGeneratorModule.forRootAsync({
    //   useFactory: () => ({ prefix: 'id' }),
    //   inject: [...any extra dependencies...],
    // }),
  ],
})
export class AppModule {}
```

#### Options Factory Class سفارشی

از آنجا که Method `registerAsync()` (یا `forRootAsync()`، یا هر نام دیگری بسته به پیکربندی) به مصرف‌کنندگان اجازه می‌دهد تعریف یک Provider را ارسال کنند که به گزینه‌های Module Resolve می‌شود، مصرف‌کننده می‌تواند یک Class برای ساخت شیء گزینه‌ها نیز معرفی کند:

```typescript
@Module({
  imports: [
    IdGeneratorModule.registerAsync({
      useClass: IdGeneratorConfigService,
    }),
  ],
})
export class UsersModule {}
```

به‌صورت پیش‌فرض، این Class باید Method `create()` را فراهم کند که گزینه‌های Module را برمی‌گرداند. Interface `ConfigurableModuleOptionsFactory` که از `@nestjs/common` Export شده است، این قرارداد را توصیف می‌کند:

```typescript
import { ConfigurableModuleOptionsFactory, Injectable } from '@nestjs/common';
import type { IdGeneratorModuleOptions } from '../id-generator/id-generator.interfaces.js';

@Injectable()
export class IdGeneratorConfigService
  implements ConfigurableModuleOptionsFactory<IdGeneratorModuleOptions, 'create'>
{
  create(): IdGeneratorModuleOptions {
    return { prefix: 'usr' };
  }
}
```

اگر Library شما از قرارداد نام‌گذاری متفاوتی پیروی می‌کند، با Method `ConfigurableModuleBuilder#setFactoryMethodName` به `ConfigurableModuleBuilder` بگویید انتظار Method متفاوتی (برای نمونه `createIdGeneratorOptions`) را داشته باشد:

```typescript
@@filename(id-generator.module-definition)
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<IdGeneratorModuleOptions>()
    .setFactoryMethodName('createIdGeneratorOptions')
    .build();
@@switch
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder()
    .setFactoryMethodName('createIdGeneratorOptions')
    .build();
```

اکنون Class `IdGeneratorConfigService` باید به‌جای `create()`، Method `createIdGeneratorOptions()` را ارائه دهد:

```typescript
@Module({
  imports: [
    IdGeneratorModule.registerAsync({
      useClass: IdGeneratorConfigService, // <-- this class must provide the "createIdGeneratorOptions" method
    }),
  ],
})
export class UsersModule {}
```

#### گزینه‌های اضافی

در برخی موارد، یک Module به گزینه‌های اضافی نیاز دارد که نحوهٔ رفتار آن را تعیین می‌کنند، اما نباید در Provider مربوط به `MODULE_OPTIONS_TOKEN` گنجانده شوند، زیرا به Providerهای ثبت‌شده در درون Module بی‌ربط‌اند. یک مثال خوب، Flag `isGlobal` است: `IdGenerator` نیازی ندارد بداند که آیا Module میزبان آن به‌عنوان یک Global Module ثبت شده است یا خیر.

برای چنین گزینه‌هایی، از Method `ConfigurableModuleBuilder#setExtras` استفاده کنید:

```typescript
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<IdGeneratorModuleOptions>()
    .setExtras(
      {
        isGlobal: false,
      },
      (definition, extras) => ({
        ...definition,
        global: extras.isGlobal,
      }),
    )
    .build();
```

آرگومان اول ارسال‌شده به Method `setExtras` شیئی شامل مقادیر پیش‌فرض Propertyهای اضافی است. آرگومان دوم تابعی است که دو ورودی دریافت می‌کند: تعریف Module تولیدشده به‌صورت خودکار (شامل `providers`، `exports` و غیره) و شیء `extras` که Propertyهای اضافی (مقادیر مشخص‌شده توسط مصرف‌کننده یا مقادیر پیش‌فرض) را نگه می‌دارد. این تابع تعریف اصلاح‌شدهٔ Module را برمی‌گرداند. در این مثال، Property `extras.isGlobal` به Property `global` در تعریف Module نسبت داده می‌شود که تعیین می‌کند آیا Module سراسری است یا نه (به [Dynamic Moduleها](/modules#dynamic-modules) در فصل Moduleها مراجعه کنید).

اکنون هنگام Import کردن این Module، مصرف‌کنندگان می‌توانند Flag اضافی `isGlobal` را نیز ارسال کنند. برای نمونه، برنامه‌ای که از یک پیشوند واحد برای تمام شناسه‌های خود استفاده می‌کند می‌تواند Module را یک بار و به‌صورت سراسری ثبت کند:

```typescript
@Module({
  imports: [
    IdGeneratorModule.register({
      isGlobal: true,
      prefix: 'id',
    }),
  ],
})
export class AppModule {}
```

با این حال، از آنجا که `isGlobal` به‌عنوان یک Property اضافی تعریف شده است، بخشی از شیء گزینه‌های ارائه‌شده توسط `MODULE_OPTIONS_TOKEN` نیست:

```typescript
@Injectable()
export class IdGenerator {
  constructor(
    @Inject(MODULE_OPTIONS_TOKEN)
    private readonly options: IdGeneratorModuleOptions,
  ) {
    // "options" object will not have the "isGlobal" property
    // ...
  }
}
```

#### گسترش Methodهای تولیدشده به‌صورت خودکار

Static Methodهای تولیدشده به‌صورت خودکار (`register()`، `registerAsync()` و غیره) را می‌توان در صورت نیاز به شکل زیر گسترش داد:

```typescript
import { DynamicModule, Module } from '@nestjs/common';
import { IdGenerator } from './id-generator.js';
import {
  ASYNC_OPTIONS_TYPE,
  ConfigurableModuleClass,
  OPTIONS_TYPE,
} from './id-generator.module-definition.js';

@Module({
  providers: [IdGenerator],
  exports: [IdGenerator],
})
export class IdGeneratorModule extends ConfigurableModuleClass {
  static register(options: typeof OPTIONS_TYPE): DynamicModule {
    return {
      // your custom logic here
      ...super.register(options),
    };
  }

  static registerAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
    return {
      // your custom logic here
      ...super.registerAsync(options),
    };
  }
}
```

به دو Type یعنی `OPTIONS_TYPE` و `ASYNC_OPTIONS_TYPE` توجه کنید که باید از فایل تعریف Module، Export شوند:

```typescript
export const {
  ConfigurableModuleClass,
  MODULE_OPTIONS_TOKEN,
  OPTIONS_TYPE,
  ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<IdGeneratorModuleOptions>().build();
```
