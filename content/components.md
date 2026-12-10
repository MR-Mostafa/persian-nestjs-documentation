### Providerها

Providerها یکی از مفاهیم بنیادی در Nest هستند. بسیاری از کلاس‌های پایهٔ Nest، مانند Serviceها، Repositoryها، Factoryها و Helperها، می‌توانند به‌عنوان Provider در نظر گرفته شوند. ایدهٔ اصلی Provider این است که می‌توان آن را به‌عنوان یک وابستگی **تزریق** کرد تا اشیا بتوانند با یکدیگر ارتباط برقرار کنند. در این میان، Runtime خود Nest مسئولیت «متصل کردن» این اشیا به یکدیگر را بر عهده می‌گیرد.

<figure><img class="illustrative-image" src="/assets/Components_1.png" /></figure>

در فصل پیشین، یک `CatsController` پایه ساختیم. بهتر است Controllerها Requestهای HTTP را مدیریت کنند و کارهای پیچیده‌تر را به **Providerها** بسپارند. در ساده‌ترین شکل، Providerها همان کلاس‌های معمولی JavaScript هستند که در آرایهٔ `providers` یک Module فهرست شده‌اند. برای جزئیات بیشتر، به فصل [Moduleها](/modules) مراجعه کنید.

> info **نکته** Nest امکان طراحی و سازمان‌دهی وابستگی‌ها را به شیوه‌ای شیءگرا فراهم می‌کند؛ بنابراین پیروی از [اصول SOLID](https://en.wikipedia.org/wiki/SOLID) رویکرد مناسبی است.

#### Serviceها

بیایید کار را با ساخت یک `CatsService` آغاز کنیم. این Service ذخیره‌سازی و بازیابی داده‌ها را برای `CatsController` مدیریت می‌کند. از آنجا که منطق برنامه را کپسوله می‌کند، گزینهٔ طبیعی و مناسبی برای تعریف به‌عنوان یک Provider است.

```typescript
@@filename(cats.service)
import { Injectable } from '@nestjs/common';
import type { Cat } from './interfaces/cat.interface.js';

@Injectable()
export class CatsService {
  private readonly cats: Cat[] = [];

  create(cat: Cat) {
    this.cats.push(cat);
  }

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

  create(cat) {
    this.cats.push(cat);
  }

  findAll() {
    return this.cats;
  }
}
```

> info **نکته** برای ایجاد یک Service با استفاده از CLI، دستور `$ nest g service cats` را اجرا کنید.

`CatsService` یک کلاس پایه با یک Property و دو متد است. بخش کلیدی جدید در آن، استفاده از `@Injectable()` است. این Decorator با پیوست کردن Metadata به کلاس اعلام می‌کند که `CatsService` می‌تواند توسط [IoC](https://en.wikipedia.org/wiki/Inversion_of_control) Container در Nest مدیریت شود.

این مثال از یک Interface به نام `Cat` نیز استفاده می‌کند:

```typescript
@@filename(interfaces/cat.interface)
export interface Cat {
  name: string;
  age: number;
  breed: string;
}
```

اکنون که یک Service برای ذخیره و بازیابی گربه‌ها داریم، بیایید از آن در `CatsController` استفاده کنیم:

```typescript
@@filename(cats.controller)
import { Controller, Get, Post, Body } from '@nestjs/common';
import { CreateCatDto } from './dto/create-cat.dto.js';
import { CatsService } from './cats.service.js';
import type { Cat } from './interfaces/cat.interface.js';

@Controller('cats')
export class CatsController {
  constructor(private catsService: CatsService) {}

  @Post()
  async create(@Body() createCatDto: CreateCatDto) {
    this.catsService.create(createCatDto);
  }

  @Get()
  async findAll(): Promise<Cat[]> {
    return this.catsService.findAll();
  }
}
@@switch
import { Controller, Get, Post, Body, Bind, Dependencies } from '@nestjs/common';
import { CatsService } from './cats.service.js';

@Controller('cats')
@Dependencies(CatsService)
export class CatsController {
  constructor(catsService) {
    this.catsService = catsService;
  }

  @Post()
  @Bind(Body())
  async create(createCatDto) {
    this.catsService.create(createCatDto);
  }

  @Get()
  async findAll() {
    return this.catsService.findAll();
  }
}
```

`CatsService` از طریق Constructor این کلاس **تزریق** می‌شود. بخش بعدی چگونگی Resolve شدن آن توسط Nest را شرح می‌دهد.

#### Dependency Injection

ساختار Nest حول محور **Dependency Injection** به‌عنوان یک Design Pattern بنا شده است. برای آشنایی مقدماتی با این مفهوم، به [مستندات Angular](https://angular.dev/guide/di) مراجعه کنید.

Nest وابستگی‌ها را بر اساس Type آن‌ها Resolve می‌کند. در مثال زیر، Nest با تأمین یک Instance از `CatsService`، وابستگی `catsService` را Resolve می‌کند. با استفاده از Scope پیش‌فرض (Singleton)، Nest این Instance را یک بار می‌سازد و آن را میان تمام Classهایی که به آن وابسته‌اند به اشتراک می‌گذارد. سپس Nest آن Instance را به Constructor این Controller تحویل می‌دهد:

```typescript
constructor(private catsService: CatsService) {}
```

همین تک‌خط دو کار انجام می‌دهد:

- کلیدواژهٔ `private` پارامتر `catsService` را به یک **Parameter Property** در TypeScript تبدیل می‌کند: یعنی عضوی به نام `catsService` روی کلاس تعریف می‌کند و آرگومان ورودی Constructor را به آن نسبت می‌دهد؛ بنابراین نیازی نیست خودتان عبارت `this.catsService = catsService` را بنویسید.
- Type Annotation مربوط به `CatsService` همان چیزی است که Nest بر اساس آن وابستگی را Resolve می‌کند. TypeScript در زمان Compile، Typeهای پارامترهای Constructor را در قالب Metadata خروجی می‌دهد و Container با خواندن آن Metadata تشخیص می‌دهد کدام Provider را تأمین کند.

> warning **هشدار** از آنجا که فرایند Resolve کردن به Type خروجی‌داده‌شده متکی است، Type Annotation باید به چیزی اشاره کند که در Runtime وجود داشته باشد؛ یعنی یک **کلاس**. همهٔ Interfaceها و Type Aliasها در جریان Compile حذف می‌شوند. اگر `AppConfig` یک Interface باشد، تعریف `constructor(private config: AppConfig)` هیچ Token مشخصی برای جست‌وجو در اختیار Nest نمی‌گذارد و برنامه هنگام راه‌اندازی با خطای "Nest can't resolve dependencies" متوقف می‌شود. همین اتفاق هنگام Import کردن یک کلاس با `import type` رخ می‌دهد، زیرا آن Import نیز حذف می‌شود. برای تزریق چیزی که کلاس نیست، آن را تحت یک Token ثبت کنید و به‌شکل صریح با `@Inject()` تزریق کنید؛ همان‌طور که در بخش [Providerهای سفارشی](/fundamentals/custom-providers#interfaces-and-abstract-classes) توضیح داده شده است.

#### Scopeها

به‌صورت پیش‌فرض، طول عمر («Scope») هر Provider با Lifecycle برنامه منطبق است. هنگامی که برنامه Bootstrap می‌شود، Nest تمام وابستگی‌ها را Resolve می‌کند؛ به این معنا که از تک‌تک Providerها نمونه‌سازی می‌شود. به همین ترتیب، هنگام متوقف شدن برنامه نیز تمام Providerها از بین می‌روند. همچنین می‌توانید Scope متفاوتی به یک Provider بدهید؛ برای مثال، آن را **Request-scoped** کنید تا طول عمرش به یک Request منفرد گره بخورد. برای جزئیات بیشتر، به فصل [Injection Scopeها](/fundamentals/injection-scopes) مراجعه کنید.

<app-banner-courses></app-banner-courses>

#### Providerهای سفارشی

Nest دارای یک Container داخلی برای Inversion of Control (IoC) است که روابط میان Providerها را مدیریت می‌کند. این Container زیربنای Dependency Injection است و فراتر از Providerهای مبتنی بر کلاس که تا اینجا دیدیم عمل می‌کند: همچنین می‌توانید Providerها را با مقادیر ساده، کلاس‌ها و Factoryهای Synchronous یا Asynchronous تعریف کنید. برای مشاهدهٔ مثال‌ها، به فصل [Providerهای سفارشی](/fundamentals/custom-providers) مراجعه کنید.

#### Providerهای اختیاری

برخی وابستگی‌ها همیشه الزامی نیستند. برای مثال، یک کلاس ممکن است به یک **Object پیکربندی** وابسته باشد، اما در صورت ارائه نشدن آن به سراغ مقادیر پیش‌فرض برود. چنین وابستگی‌ای اختیاری است و نبود آن نباید باعث بروز خطا شود.

برای علامت‌گذاری یک وابستگی به‌عنوان اختیاری، `@Optional()` را روی پارامتر Constructor اعمال کنید:

```typescript
import { Injectable, Optional, Inject } from '@nestjs/common';

@Injectable()
export class HttpService<T> {
  constructor(@Optional() @Inject('HTTP_OPTIONS') private httpClient: T) {}
}
```

این مثال یک Provider سفارشی را تزریق می‌کند و به همین دلیل **Token** سفارشی `HTTP_OPTIONS` را به `@Inject()` می‌دهد. مثال‌های پیشین از تزریق مبتنی بر Constructor استفاده می‌کردند که در آن هر وابستگی از روی کلاس خودش در امضای Constructor شناسایی می‌شد. برای مطالعهٔ بیشتر دربارهٔ Providerهای سفارشی و Tokenهای آن‌ها، به فصل [Providerهای سفارشی](/fundamentals/custom-providers) مراجعه کنید.

`@Optional()` فقط بر رفتار برنامه در زمانی که آن Provider _موجود نباشد_ اثر می‌گذارد: اگر چیزی تحت `HTTP_OPTIONS` ثبت نشده باشد، Nest به‌جای متوقف شدن با خطا در زمان راه‌اندازی، مقدار `undefined` را تزریق می‌کند. بنابراین خود کلاس مسئول مدیریت حالت جایگزین است؛ معمولاً اگر مقداری تزریق شده باشد، کلاس آن را با مقادیر پیش‌فرض ادغام می‌کند و در صورت تداخل، مقدار تزریق‌شده را در اولویت قرار می‌دهد.

#### تزریق مبتنی بر Property

مثال‌های ارائه‌شده تا اینجا از تزریق مبتنی بر Constructor استفاده می‌کنند که در آن Providerها از طریق Constructor تزریق می‌شوند. در برخی موارد، **تزریق مبتنی بر Property** راحت‌تر است. برای مثال، اگر یک کلاس پایه به یک یا چند Provider وابسته باشد، ارسال آن‌ها به کلاس پایه از طریق `super()` در تک‌تک Subclassها دست‌وپاگیر می‌شود. به‌جای این کار، می‌توانید `@Inject()` را مستقیماً روی یک Property اعمال کنید:

```typescript
import { Injectable, Inject } from '@nestjs/common';

@Injectable()
export class HttpService<T> {
  @Inject('HTTP_OPTIONS')
  private readonly httpClient: T;
}
```

> warning **هشدار** اگر کلاس شما از کلاس دیگری ارث‌بری نمی‌کند، تزریق **مبتنی بر Constructor** را ترجیح دهید. Constructor به‌شکل صریح مشخص می‌کند که کلاس به کدام وابستگی‌ها نیاز دارد و این کار دنبال کردن کد را نسبت به Propertyهایی که با `@Inject()` علامت‌گذاری شده‌اند ساده‌تر می‌کند.

#### ثبت Provider

اکنون که یک Provider (`CatsService`) و یک مصرف‌کننده (`CatsController`) داریم، باید این Service را در Nest ثبت کنیم تا Nest بتواند آن را تزریق کند. برای این کار، Service را به آرایهٔ `providers` درون `@Module()` در فایل Module (`app.module.ts`) اضافه کنید:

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

اکنون Nest می‌تواند وابستگی‌های `CatsController` را Resolve کند.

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
<div class="item">cats.service.ts</div>
</div>
<div class="item">app.module.ts</div>
<div class="item">main.ts</div>
</div>
</div>

#### نمونه‌سازی دستی

تا اینجا، Nest وابستگی‌ها را به‌صورت خودکار Resolve کرده است. اما در برخی شرایط ممکن است لازم باشد از سیستم Dependency Injection خارج شوید و Providerها را به‌صورت دستی بازیابی یا نمونه‌سازی کنید. دو روش این موارد را پوشش می‌دهد:

- برای بازیابی Instanceهای موجود یا نمونه‌سازی پویا از Providerها، از `ModuleRef` استفاده کنید که در فصل [Module Reference](/fundamentals/module-ref) شرح داده شده است.
- برای دریافت Providerها در داخل تابع `bootstrap()` (مثلاً برای برنامه‌های Standalone یا برای استفاده از یک Service پیکربندی در حین Bootstrap شدن)، بخش [برنامه‌های Standalone](/standalone-applications) را ببینید.
