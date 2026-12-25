### Lazy Loading برای Moduleها

به‌صورت پیش‌فرض، Moduleها به‌صورت Eager بارگذاری می‌شوند: به‌محض بارگذاری برنامه، تمام Moduleها نیز بارگذاری می‌شوند، چه فوراً به آن‌ها نیاز باشد و چه نباشد. این رفتار برای بیشتر برنامه‌ها مناسب است، اما می‌تواند برای برنامه‌ها و Workerهایی که در یک **محیط Serverless** اجرا می‌شوند و در آن Latency راه‌اندازی («Cold Start») اهمیت حیاتی دارد، به گلوگاه تبدیل شود.

Lazy Loading می‌تواند با بارگذاری تنها Moduleهایی که یک فراخوانی خاص از تابع Serverless به آن‌ها نیاز دارد، زمان Bootstrap را کاهش دهد. همچنین می‌توانید پس از «Warm» شدن تابع Serverless، سایر Moduleها را به‌صورت Asynchronous بارگذاری کنید تا زمان Bootstrap برای فراخوانی‌های بعدی باز هم کوتاه‌تر شود (ثبت با تأخیر Module).

> info **نکته** اگر با Framework **[Angular](https://angular.dev/)** آشنا باشید، ممکن است پیش‌تر با اصطلاح «[lazy-loading modules](https://angular.dev/guide/ngmodules/lazy-loading#lazy-loading-basics)» روبه‌رو شده باشید. این تکنیک در Nest **از نظر عملکردی متفاوت** است؛ بنابراین آن را قابلیتی کاملاً جداگانه در نظر بگیرید که صرفاً نام مشابهی دارد.

> warning **هشدار** [Methodهای Lifecycle Hook](/fundamentals/lifecycle-events) در Moduleها و Serviceهایی که به‌صورت Lazy بارگذاری شده‌اند فراخوانی نمی‌شوند.

#### شروع کار

برای بارگذاری Moduleها در زمان نیاز، Nest با ارائهٔ Class `LazyModuleLoader` این امکان را فراهم می‌کند که آن را مانند هر وابستگی دیگری به یک Class تزریق کنید:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService {
  constructor(private lazyModuleLoader: LazyModuleLoader) {}
}
@@switch
@Injectable()
@Dependencies(LazyModuleLoader)
export class CatsService {
  constructor(lazyModuleLoader) {
    this.lazyModuleLoader = lazyModuleLoader;
  }
}
```

> info **نکته** Class `LazyModuleLoader` از Package `@nestjs/core` Import می‌شود.

به‌عنوان روش جایگزین، می‌توانید از درون فایل Bootstrap برنامهٔ خود (`main.ts`) ارجاعی به Provider مربوط به `LazyModuleLoader` به دست آورید:

```typescript
// "app" represents a Nest application instance
const lazyModuleLoader = app.get(LazyModuleLoader);
```

با آماده شدن این بخش، می‌توانید هر Module را با ساختار زیر بارگذاری کنید:

```typescript
const { LazyModule } = await import('./lazy.module.js');
const moduleRef = await this.lazyModuleLoader.load(() => LazyModule);
```

> info **نکته** Moduleهای بارگذاری‌شده به‌صورت Lazy در نخستین باری که Method `LazyModuleLoader#load` فراخوانی می‌شود، **Cache می‌شوند**. بنابراین هر تلاش بعدی برای بارگذاری `LazyModule` **بسیار سریع** است و به‌جای بارگذاری مجدد Module، همان Instance موجود در Cache را برمی‌گرداند.
>
> ```bash
> Load "LazyModule" attempt: 1
> time: 2.379ms
> Load "LazyModule" attempt: 2
> time: 0.294ms
> Load "LazyModule" attempt: 3
> time: 0.303ms
> ```
>
> همچنین، Moduleهای بارگذاری‌شده به‌صورت Lazy با Moduleهایی که هنگام Bootstrap برنامه به‌صورت Eager بارگذاری شده‌اند و نیز هر Lazy Module دیگری که بعداً در برنامهٔ شما ثبت شود، گراف Module یکسانی دارند.

در اینجا، `lazy.module.ts` یک فایل TypeScript است که یک **Module معمولی Nest** را Export می‌کند (نیازی به هیچ تغییر اضافه‌ای نیست).

Method `LazyModuleLoader#load` یک [Module Reference](/fundamentals/module-ref) (مربوط به `LazyModule`) برمی‌گرداند که به شما امکان می‌دهد فهرست داخلی Providerها را پیمایش کنید و با استفاده از Injection Token هر Provider به‌عنوان کلید جست‌وجو، ارجاعی به آن به دست آورید.

> info **نکته** Method `load()` یک آرگومان دوم اختیاری به‌صورت یک Object تنظیمات می‌پذیرد. Property `logger` آن را روی `false` تنظیم کنید تا Logهایی که Nest هنگام بارگذاری Module تولید می‌کند، نمایش داده نشوند.

برای نمونه، فرض کنید یک `LazyModule` با تعریف زیر داریم:

```typescript
@Module({
  providers: [LazyService],
  exports: [LazyService],
})
export class LazyModule {}
```

> info **نکته** Moduleهای بارگذاری‌شده به‌صورت Lazy نمی‌توانند به‌عنوان **Global Module** ثبت شوند، زیرا به‌صورت Lazy و در زمان نیاز، پس از نمونه‌سازی تمام Moduleهای ثبت‌شده به‌صورت Static، ثبت می‌شوند. به همین ترتیب، **Global Enhancerهای** ثبت‌شده (Guardها، Interceptorها و غیره) نیز به‌درستی **کار نخواهند کرد**.

با این تعریف، می‌توانیم ارجاعی به Provider مربوط به `LazyService` به دست آوریم:

```typescript
const { LazyModule } = await import('./lazy.module.js');
const moduleRef = await this.lazyModuleLoader.load(() => LazyModule);

const { LazyService } = await import('./lazy.service.js');
const lazyService = moduleRef.get(LazyService);
```

> warning **هشدار** اگر از **webpack** استفاده می‌کنید، فایل `tsconfig.json` خود را به‌روزرسانی کنید: مقدار `compilerOptions.module` را روی `"esnext"` قرار دهید و Property `compilerOptions.moduleResolution` را با مقدار `"node"` اضافه کنید:
>
> ```json
> {
>   "compilerOptions": {
>     "module": "esnext",
>     "moduleResolution": "node",
>     ...
>   }
> }
> ```
>
> با تنظیم این گزینه‌ها، می‌توانید از قابلیت [Code Splitting](https://webpack.js.org/guides/code-splitting/) در webpack استفاده کنید.

#### Lazy Loading برای Controllerها، Gatewayها و Resolverها

از آنجا که Controllerها (یا Resolverها در برنامه‌های GraphQL) در Nest نمایندهٔ مجموعه‌ای از Routeها، مسیرها یا Topicها (یا Queryها و Mutationها) هستند، با استفاده از Class `LazyModuleLoader` **نمی‌توانید آن‌ها را به‌صورت Lazy بارگذاری کنید**.

> error **هشدار** Controllerها، [Resolverها](/graphql/resolvers) و [Gatewayهایی](/websockets/gateways) که درون Moduleهای بارگذاری‌شده به‌صورت Lazy ثبت شده‌اند، مطابق انتظار عمل نخواهند کرد. به‌طور مشابه، نمی‌توانید Middleware را (با پیاده‌سازی Method `configure()` از Interface `NestModule` همراه با `MiddlewareConsumer`) در زمان نیاز ثبت کنید.

برای نمونه، فرض کنید در حال ساخت یک REST API (برنامهٔ HTTP) با Fastify در لایهٔ زیرین (با استفاده از Package `@nestjs/platform-fastify`) هستید. Fastify به شما اجازه نمی‌دهد پس از آنکه برنامه آماده شد و شروع به گوش دادن کرد، Route جدیدی ثبت کنید. بنابراین حتی اگر Nest نگاشت Routeهای ثبت‌شده در Controllerهای Module را تحلیل می‌کرد، Routeهای بارگذاری‌شده به‌صورت Lazy قابل دسترس نبودند، زیرا هیچ راهی برای ثبت آن‌ها در Runtime وجود ندارد.

به‌طور مشابه، برخی Transport Strategyهای ارائه‌شده توسط Package `@nestjs/microservices` (از جمله Kafka، gRPC و RabbitMQ) باید پیش از برقراری اتصال، به Topicها یا Channelهای مشخصی Subscribe شوند. به‌محض اینکه برنامهٔ شما شروع به گوش دادن به پیام‌ها کند، Framework نمی‌تواند به Topicهای جدید Subscribe شود.

در نهایت، Package `@nestjs/graphql` با فعال بودن رویکرد Code First، Schema مربوط به GraphQL را در لحظه بر اساس Metadata تولید می‌کند. این کار نیازمند آن است که تمام Classها از پیش بارگذاری شده باشند؛ در غیر این صورت نمی‌تواند یک Schema معتبر بسازد.

#### کاربردهای رایج

Moduleهای بارگذاری‌شده به‌صورت Lazy بیشتر زمانی کاربرد دارند که یک Worker، Cron Job، Lambda یا تابع Serverless دیگر، یا یک Webhook باید بر اساس آرگومان‌های ورودی خود (مسیر Route، تاریخ، Query Parameterها و غیره)، Serviceهای متفاوتی (منطق متفاوتی) را اجرا کند. Lazy Loading برای Moduleها در برنامه‌های Monolithic که در آن‌ها زمان راه‌اندازی چندان اهمیتی ندارد، توجیه کمتری دارد.
