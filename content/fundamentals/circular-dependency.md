### وابستگی چرخه‌ای

وابستگی چرخه‌ای زمانی رخ می‌دهد که دو Class به یکدیگر وابسته باشند. برای نمونه، Class A به Class B نیاز دارد و Class B نیز به Class A نیاز دارد. وابستگی‌های چرخه‌ای در Nest می‌توانند میان Moduleها و میان Providerها به وجود آیند.

تا حد امکان از وابستگی‌های چرخه‌ای پرهیز کنید، اما همیشه این کار ممکن نیست. در چنین مواردی، Nest دو روش برای Resolve کردن وابستگی‌های چرخه‌ای میان Providerها در اختیار شما می‌گذارد: استفاده از **Forward Referencing** یا استفاده از Class **ModuleRef** برای بازیابی یک Provider Instance از DI Container. این فصل هر دو تکنیک و همچنین نحوهٔ Resolve کردن وابستگی‌های چرخه‌ای میان Moduleها را شرح می‌دهد.

> warning **هشدار** وابستگی چرخه‌ای می‌تواند بر اثر استفاده از «Barrel Fileها» (فایل‌های `index.ts`) برای دسته‌بندی Importها نیز رخ دهد. برای Classهای Module و Provider از Barrel Fileها استفاده نکنید. به‌ویژه، برای Import کردن فایل‌های موجود در همان دایرکتوری، از Barrel File استفاده نکنید؛ یعنی `cats/cats.controller` نباید برای Import کردن فایل `cats/cats.service`، مسیر `cats` را Import کند. برای جزئیات بیشتر، [این Issue در GitHub دربارهٔ Barrel Fileها و وابستگی‌های چرخه‌ای](https://github.com/nestjs/nest/issues/1181#issuecomment-430197191) را ببینید.

#### Forward Reference

یک **Forward Reference** که با تابع کمکی `forwardRef()` ساخته می‌شود، به Nest اجازه می‌دهد به Classهایی ارجاع دهد که هنوز تعریف نشده‌اند. برای نمونه، اگر `CatsService` و `CommonService` به یکدیگر وابسته باشند، هر دو طرف این رابطه می‌توانند از `@Inject()` و تابع کمکی `forwardRef()` برای Resolve کردن وابستگی چرخه‌ای استفاده کنند. در غیر این صورت، Nest آن‌ها را نمونه‌سازی نمی‌کند، زیرا تمام Metadata ضروری در دسترس نخواهد بود. در ادامه یک مثال آمده است:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService {
  constructor(
    @Inject(forwardRef(() => CommonService))
    private commonService: CommonService,
  ) {}
}
@@switch
@Injectable()
@Dependencies(forwardRef(() => CommonService))
export class CatsService {
  constructor(commonService) {
    this.commonService = commonService;
  }
}
```

> info **نکته** تابع `forwardRef()` از Package `@nestjs/common` Import می‌شود.

با این کار، یک طرف رابطه تکمیل می‌شود. اکنون همین کار را برای `CommonService` نیز انجام دهید:

```typescript
@@filename(common.service)
@Injectable()
export class CommonService {
  constructor(
    @Inject(forwardRef(() => CatsService))
    private catsService: CatsService,
  ) {}
}
@@switch
@Injectable()
@Dependencies(forwardRef(() => CatsService))
export class CommonService {
  constructor(catsService) {
    this.catsService = catsService;
  }
}
```

> warning **هشدار** ترتیب نمونه‌سازی نامعین است. مطمئن شوید کد شما به این وابسته نیست که کدام Constructor ابتدا فراخوانی می‌شود. وابستگی‌های چرخه‌ای که به Providerهای دارای `Scope.REQUEST` متکی هستند، می‌توانند باعث undefined شدن وابستگی‌ها شوند. برای اطلاعات بیشتر، [این Issue در GitHub دربارهٔ وابستگی‌های چرخه‌ای Request-scoped](https://github.com/nestjs/nest/issues/5778) را ببینید.

> warning **هشدار** وقتی یک Class در Constructor خود وابستگی `forwardRef()` دارد، همان شیئی که Constructor روی آن اجرا شده است تزریق نمی‌شود. Nest یک Placeholder را که پیش از اجرای Constructor ایجاد شده است تزریق می‌کند و Propertyهایی را که Constructor مقداردهی کرده روی آن کپی می‌کند. در نتیجه، این Class نمی‌تواند از فیلدهای `#private` استفاده کند و `this` که درون Constructor آن Capture شده است (برای نمونه، در یک Event Listener یا Timer) به شیئی اشاره می‌کند که بقیهٔ برنامه هرگز آن را دریافت نمی‌کند. این رفتار حتی زمانی که `forwardRef()` تنها برای دور زدن ترتیب Importها به کار رفته باشد نیز صدق می‌کند. وابستگی‌های چرخه‌ای رفتارهای غیرمنتظره‌ای از این دست به همراه دارند و به‌طور کلی رویهٔ نامناسبی هستند؛ بنابراین هر زمان که ممکن است ساختار کد خود را اصلاح کنید تا این چرخه حذف شود.

> warning **هشدار** در Providerهای Request-scoped و [Durable](/fundamentals/injection-scopes#durable-providers)، در Constructor مربوط به Class تزریق‌کننده، مقداری را از یک Class دارای وابستگی `forwardRef()` نخوانید. ممکن است Constructor خود آن Class هنوز اجرا نشده باشد؛ بنابراین مقداری که در آنجا از آن کپی می‌شود می‌تواند `undefined` باشد و یک Durable Provider همان کپی را برای Requestهای بعدی نگه می‌دارد. به‌جای این کار، مقدار را زمانی که به آن نیاز دارید بخوانید.

#### راهکار جایگزین با Class ModuleRef

یک جایگزین برای `forwardRef()` این است که کد خود را Refactor کنید و از Class `ModuleRef` برای بازیابی یک Provider در یک طرف رابطه‌ای که در غیر این صورت چرخه‌ای می‌شد استفاده کنید. دربارهٔ Class کمکی `ModuleRef` در فصل [Module Reference](/fundamentals/module-ref) بیشتر بخوانید.

#### Forward Reference برای Module

برای Resolve کردن وابستگی‌های چرخه‌ای میان Moduleها، از همان تابع کمکی `forwardRef()` در هر دو طرف ارتباط Moduleها استفاده کنید. برای نمونه:

```typescript
@@filename(common.module)
@Module({
  imports: [forwardRef(() => CatsModule)],
})
export class CommonModule {}
```

با این کار، یک طرف رابطه تکمیل می‌شود. اکنون همین کار را برای `CatsModule` نیز انجام دهید:

```typescript
@@filename(cats.module)
@Module({
  imports: [forwardRef(() => CommonModule)],
})
export class CatsModule {}
```
