### رویدادهای Lifecycle

یک برنامهٔ Nest و همین‌طور هر یک از اجزای آن، دارای یک Lifecycle است که توسط Nest مدیریت می‌شود. Nest برای شما **Lifecycle Hookهایی** فراهم می‌کند که دید روشنی نسبت به رویدادهای کلیدی Lifecycle می‌دهند و امکان می‌دهند هنگام رخ دادن آن‌ها واکنش نشان دهید (کدهای ثبت‌شده را روی Moduleها، Providerها یا Controllerهای خود اجرا کنید).

#### توالی Lifecycle

نمودار زیر توالی رویدادهای کلیدی Lifecycle برنامه را از زمان Bootstrap شدن برنامه تا خروج Process در Node.js نمایش می‌دهد. کل Lifecycle به سه فاز تقسیم می‌شود: **مقداردهی اولیه**، **اجرا** و **خاتمه**. با در نظر داشتن این Lifecycle می‌توانید برای مقداردهی اولیهٔ مناسب Moduleها و Serviceها برنامه‌ریزی کنید، اتصال‌های فعال را مدیریت کنید و هنگام دریافت سیگنال خاتمه، برنامهٔ خود را به‌صورت کنترل‌شده متوقف کنید.

<figure><img class="illustrative-image" src="/assets/lifecycle-events.png" /></figure>

#### رویدادهای Lifecycle

رویدادهای Lifecycle هنگام Bootstrap شدن و Shutdown برنامه رخ می‌دهند. Nest در هر یک از رویدادهای Lifecycle زیر، Methodهای ثبت‌شدهٔ Lifecycle Hook روی Moduleها، Providerها و Controllerها را فراخوانی می‌کند (همان‌طور که در بخش [خاتمهٔ برنامه](/fundamentals/lifecycle-events#application-shutdown) توضیح داده شده است، **Shutdown Hookها** باید ابتدا فعال شده باشند). همان‌طور که در نمودار بالا نشان داده شده است، Nest همچنین Methodهای زیربنایی مناسب را برای آغاز و توقف گوش دادن به اتصال‌ها فراخوانی می‌کند.

در جدول زیر، `onModuleInit()` و `onApplicationBootstrap()` تنها زمانی فراخوانی می‌شوند که برنامه مقداردهی اولیه شود: هنگامی که `app.init()` یا `app.listen()` را به‌طور صریح فراخوانی کنید، یا زمانی که یک برنامهٔ مستقل با `NestFactory.createApplicationContext()` ایجاد کنید که خودش مقداردهی اولیه را برای شما انجام می‌دهد.

Hookهای `onModuleDestroy()`، `beforeApplicationShutdown()` و `onApplicationShutdown()` تنها زمانی فراخوانی می‌شوند که `app.close()` را به‌طور صریح فراخوانی کنید، یا هنگامی که Process یک سیگنال سیستمی (مانند `SIGTERM`) دریافت کند و شما در زمان Bootstrap برنامه، `enableShutdownHooks()` را فراخوانی کرده باشید (بخش [خاتمهٔ برنامه](/fundamentals/lifecycle-events#application-shutdown) را در ادامه ببینید).

| Method مربوط به Lifecycle Hook  | رویداد Lifecycle که باعث فراخوانی Method مربوط به Hook می‌شود                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onModuleInit()`                | پس از Resolve شدن وابستگی‌های Module میزبان فراخوانی می‌شود.                                                                                                                                                         |
| `onApplicationBootstrap()`      | پس از مقداردهی اولیهٔ تمام Moduleها، اما پیش از شروع گوش دادن به اتصال‌ها فراخوانی می‌شود.                                                                                                                             |
| `onModuleDestroy()`\*           | پس از دریافت سیگنال خاتمه (برای نمونه، `SIGTERM`) فراخوانی می‌شود.                                                                                                                                                   |
| `beforeApplicationShutdown()`\* | پس از تکمیل تمام Handlerهای `onModuleDestroy()` (Resolve یا Reject شدن Promiseها) فراخوانی می‌شود؛<br />پس از تکمیل (Resolve یا Reject شدن Promiseها)، تمام اتصال‌های موجود بسته می‌شوند (`app.close()` فراخوانی می‌شود). |
| `onApplicationShutdown()`\*     | پس از بسته شدن اتصال‌ها، به‌عنوان آخرین گام `app.close()` فراخوانی می‌شود.                                                                                                                                             |

\* برای این رویدادها، اگر `app.close()` را به‌طور صریح فراخوانی نمی‌کنید، باید این قابلیت را فعال کنید تا با سیگنال‌های سیستمی مانند `SIGTERM` کار کنند. بخش [خاتمهٔ برنامه](/fundamentals/lifecycle-events#application-shutdown) را در ادامه ببینید.

> info **نکته** یک Microservice Transporter که گزینهٔ `gracefulShutdown` را دارد (به [TCP](/microservices/basics#getting-started)، [Redis](/microservices/redis#options)، [NATS](/microservices/nats#options)، [MQTT](/microservices/mqtt#options)، [RabbitMQ](/microservices/rabbitmq#options) و [gRPC](/microservices/grpc#options) مراجعه کنید)، اجازه می‌دهد Requestها و رویدادهای در حال پردازش پیش از فراخوانی `onApplicationShutdown()` به پایان برسند.

> warning **هشدار** Lifecycle Hookهای فهرست‌شده در بالا برای Classهای **Request-scoped** فراخوانی نمی‌شوند. Classهای Request-scoped به Lifecycle برنامه وابسته نیستند و طول عمر آن‌ها غیرقابل‌پیش‌بینی است. این Classها به‌طور انحصاری برای هر Request ساخته می‌شوند و پس از ارسال Response توسط Garbage Collector جمع‌آوری می‌شوند.

> info **نکته** Nest دو Method `onModuleInit()` و `onApplicationBootstrap()` را Module به Module و بر اساس فاصلهٔ هر Module از Root Module در گراف Import فراخوانی می‌کند: ابتدا عمیق‌ترین Moduleهای Import‌شده (و Global Moduleها) اجرا می‌شوند و در انتها Root Module اجرا می‌شود. Nest پیش از رفتن به Module بعدی، منتظر تکمیل Hookهای هر Module می‌ماند. Shutdown Hookها به ترتیب معکوس اجرا می‌شوند.

#### نحوهٔ استفاده

هر Lifecycle Hook با یک Interface نمایش داده می‌شود. Interfaceها از نظر فنی اختیاری هستند، زیرا پس از Compile شدن TypeScript دیگر وجود ندارند. با این حال، استفاده از آن‌ها برای بهره‌مندی از Strong Typing و ابزارهای ویرایشگر رویهٔ مناسبی است. برای ثبت یک Lifecycle Hook، Interface متناظر را پیاده‌سازی کنید. برای نمونه، برای ثبت یک Method که هنگام مقداردهی اولیهٔ Module روی یک Class مشخص (مانند یک Controller، Provider یا Module) فراخوانی شود، Interface مربوط به `OnModuleInit` را با تعریف Method `onModuleInit()` پیاده‌سازی کنید:

```typescript
@@filename()
import { Injectable, OnModuleInit } from '@nestjs/common';

@Injectable()
export class UsersService implements OnModuleInit {
  onModuleInit() {
    console.log(`The module has been initialized.`);
  }
}
@@switch
import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersService {
  onModuleInit() {
    console.log(`The module has been initialized.`);
  }
}
```

#### مقداردهی اولیهٔ Asynchronous

هر دو Hook یعنی `OnModuleInit` و `OnApplicationBootstrap` به شما اجازه می‌دهند فرایند مقداردهی اولیهٔ برنامه را به تعویق بیندازید. یک `Promise` برگردانید یا Method را به‌صورت `async` تعریف کنید و در بدنهٔ Method با `await` منتظر تکمیل یک عملیات Asynchronous بمانید.

```typescript
@@filename()
async onModuleInit(): Promise<void> {
  await this.fetch();
}
@@switch
async onModuleInit() {
  await this.fetch();
}
```

#### Application shutdown

Hookهای `onModuleDestroy()`، `beforeApplicationShutdown()` و `onApplicationShutdown()` در فاز خاتمه، در پاسخ به فراخوانی صریح `app.close()` یا (در صورت فعال‌سازی) هنگام دریافت سیگنال‌های سیستمی مانند `SIGTERM` فراخوانی می‌شوند. این قابلیت اغلب همراه با [Kubernetes](https://kubernetes.io/) برای مدیریت Lifecycle مربوط به Containerها، همراه با Dynoهای [Heroku](https://www.heroku.com/) و خدمات مشابه استفاده می‌شود.

Listenerهای Shutdown Hook منابع سیستم را مصرف می‌کنند؛ بنابراین به‌صورت پیش‌فرض غیرفعال هستند. برای استفاده از Shutdown Hookها، با فراخوانی `enableShutdownHooks()` **باید Listenerها را فعال کنید**:

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Starts listening for shutdown hooks
  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

> warning **هشدار** به‌دلیل محدودیت‌های ذاتی Platform، پشتیبانی NestJS از Shutdown Hookهای برنامه در Windows محدود است. می‌توانید انتظار داشته باشید که `SIGINT`، `SIGBREAK` و تا حدی `SIGHUP` کار کنند. با این حال، `SIGTERM` در Windows هرگز کار نمی‌کند، زیرا خاتمه دادن به یک Process در Task Manager بدون قید و شرط است (برنامه هیچ راهی برای تشخیص یا جلوگیری از آن ندارد). برای اطلاعات بیشتر دربارهٔ نحوهٔ مدیریت `SIGINT`، `SIGBREAK` و سایر سیگنال‌ها در Windows، [مستندات مدیریت سیگنال در libuv](https://docs.libuv.org/en/v1.x/signal.html) و مستندات Node.js دربارهٔ [رویدادهای سیگنال](https://nodejs.org/api/process.html#process_signal_events) را ببینید.

> info **نکته** `enableShutdownHooks()` با راه‌اندازی Listenerها حافظه مصرف می‌کند. هنگامی که چندین برنامهٔ Nest را در یک Process واحد از Node.js اجرا می‌کنید (برای نمونه، هنگام اجرای موازی Testها)، ممکن است Node.js دربارهٔ تعداد زیاد Listenerها هشدار دهد. به همین دلیل، Shutdown Hookها به‌صورت پیش‌فرض فعال نیستند. هنگام اجرای چندین Instance در یک Process واحد از Node.js، این نکته را در نظر داشته باشید.

هنگامی که برنامه یک سیگنال خاتمه دریافت می‌کند، تمام Methodهای ثبت‌شدهٔ `onModuleDestroy()`، `beforeApplicationShutdown()` و `onApplicationShutdown()` را به همین ترتیب فراخوانی می‌کند. `beforeApplicationShutdown()` و `onApplicationShutdown()` سیگنال متناظر را به‌عنوان پارامتر اول خود دریافت می‌کنند (`onModuleDestroy()` هیچ آرگومانی نمی‌گیرد). اگر یک Method ثبت‌شده Promise برگرداند، Nest تا زمانی که آن Promise به وضعیت Resolve یا Reject نرسد، توالی را ادامه نمی‌دهد.

```typescript
@@filename()
@Injectable()
class UsersService implements OnApplicationShutdown {
  onApplicationShutdown(signal: string) {
    console.log(signal); // e.g., "SIGINT"
  }
}
@@switch
@Injectable()
class UsersService {
  onApplicationShutdown(signal) {
    console.log(signal); // e.g., "SIGINT"
  }
}
```

> info **نکته** فراخوانی `app.close()` باعث خاتمهٔ Process در Node.js نمی‌شود. این کار تنها توالی Shutdown (شامل Hookهای `onModuleDestroy()`، `beforeApplicationShutdown()` و `onApplicationShutdown()`، به‌علاوهٔ بستن Server زیربنایی) را اجرا می‌کند. اگر Intervalهای فعال، Taskهای پس‌زمینهٔ طولانی‌مدت و مواردی از این دست وجود داشته باشد، Process خودبه‌خود خارج نخواهد شد.
