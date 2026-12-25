### Queueها

Queueها یک Design Pattern هستند که به شما کمک می‌کنند با چالش‌های رایج مقیاس‌پذیری و کارایی برنامه‌ها کنار بیایید. چند نمونه از مسائلی که Queueها در حل آن‌ها کمک می‌کنند عبارت‌اند از:

- هموارسازی اوج بار پردازشی. برای مثال، اگر کاربران بتوانند در زمان‌های دلخواه کارهای پرمصرف از نظر منابع را آغاز کنند، می‌توانید به‌جای اجرای همگام، این کارها را به یک Queue اضافه کنید. سپس فرایندهای Worker کارها را به‌صورت کنترل‌شده از Queue برمی‌دارند. با رشد برنامه، می‌توانید Consumerهای Queue بیشتری اضافه کنید تا پردازش کارهای Backend را مقیاس‌پذیر کنید.
- شکستن کارهای یکپارچه‌ای که در غیر این صورت ممکن است Event Loop مربوط به Node.js را مسدود کنند. برای مثال، اگر Request کاربر به پردازش سنگین CPU مانند Transcoding صدا نیاز دارد، می‌توانید این کار را به فرایندهای دیگر واگذار کنید تا فرایندهایی که با کاربر در تعامل هستند همچنان پاسخ‌گو بمانند.
- فراهم کردن یک کانال ارتباطی قابل‌اعتماد میان Serviceها. برای مثال، می‌توانید کارها (Jobها) را در یک فرایند یا Service در Queue قرار دهید و در فرایند یا Service دیگر پردازش کنید. با گوش دادن به رویدادهای وضعیت، هر فرایند یا Service می‌تواند از تکمیل، خطا یا سایر تغییرات وضعیت در چرخهٔ حیات Job مطلع شود. هنگامی که Producerها یا Consumerهای Queue از کار بیفتند، وضعیت آن‌ها حفظ می‌شود و پس از راه‌اندازی مجدد Nodeها، پردازش کارها می‌تواند به‌صورت خودکار ادامه یابد.

Nest پکیج `@nestjs/bullmq` را برای یکپارچه‌سازی با BullMQ و پکیج `@nestjs/bull` را برای یکپارچه‌سازی با Bull ارائه می‌دهد. هر دو پکیج پوشش‌دهندهٔ کتابخانه‌های متناظر خود هستند که توسط یک تیم واحد توسعه داده شده‌اند. Bull در حالت نگهداری قرار دارد (تیم فقط Bugها را برطرف می‌کند)، در حالی که BullMQ به‌طور فعال توسعه می‌یابد و یک پیاده‌سازی مدرن TypeScript با مجموعه‌ای متفاوت از قابلیت‌ها ارائه می‌دهد. اگر Bull نیازهای شما را برآورده می‌کند، همچنان گزینه‌ای قابل‌اعتماد و آزموده‌شده در عمل است.

هم BullMQ و هم Bull از [Redis](https://redis.io/) برای ماندگاری داده‌های Job استفاده می‌کنند؛ بنابراین به یک نمونهٔ در حال اجرای Redis نیاز دارید. از آنجا که مبتنی بر Redis هستند، معماری Queue شما می‌تواند کاملاً توزیع‌شده و مستقل از پلتفرم باشد. برای مثال، می‌توانید تعدادی از <a href="/application/queues#producers">Producerها</a>، <a href="/application/queues#consumers">Consumerها</a> و <a href="/application/queues#event-listeners">Listenerهای</a> Queue را در Nest روی یک یا چند Node اجرا کنید و سایر Producerها، Consumerها و Listenerها را روی پلتفرم‌های دیگر Node.js در سایر Nodeهای شبکه اجرا کنید.

> info **نکته** برای دیدن یک Queue ارسال ایمیل در یک برنامهٔ کامل، همراه با تلاش مجدد و بدون ارسال تکراری، آموزش [ارسال ایمیل و اجرای Jobهای پس‌زمینه در Node.js](/tutorials/background-jobs) را دنبال کنید.

این فصل پکیج‌های `@nestjs/bullmq` و `@nestjs/bull` را پوشش می‌دهد. برای آشنایی بیشتر و جزئیات پیاده‌سازی، به [مستندات BullMQ](https://docs.bullmq.io/) و [مرجع Bull](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md) مراجعه کنید.

#### نصب BullMQ

برای شروع استفاده از BullMQ، وابستگی‌های مورد نیاز را نصب کنید.

```bash
$ npm install --save @nestjs/bullmq bullmq ioredis
```

پس از تکمیل فرایند نصب، `BullModule` را در Module ریشهٔ `AppModule` Import کنید.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: 'localhost',
        port: 6379,
      },
    }),
  ],
})
export class AppModule {}
```

متد `forRoot()` یک شیء پیکربندی `bullmq` ثبت می‌کند که تمام Queueهای ثبت‌شده در برنامه از آن استفاده می‌کنند (مگر اینکه خلاف آن مشخص شده باشد). در ادامه چند ویژگی پیکربندی آورده شده است:

- `connection: ConnectionOptions` - گزینه‌هایی برای پیکربندی اتصال Redis. برای اطلاعات بیشتر به [Connections](https://docs.bullmq.io/guide/connections) مراجعه کنید.
- `backendFactory: BullMQBackendFactory` - تابع Factory برای Backendهای قابل‌جایگزینی (مانند PostgreSQL). برای اطلاعات بیشتر به [Backendهای قابل‌جایگزینی](/application/queues#pluggable-backends-postgresql) مراجعه کنید.
- `prefix: string` - پیشوند برای تمام کلیدهای Queue (به‌صورت پیش‌فرض `bull`).
- `defaultJobOptions: DefaultJobOptions` - تنظیمات پیش‌فرض برای Jobهای جدید. برای اطلاعات بیشتر به [DefaultJobOptions](https://docs.bullmq.io/api/interfaces/v6.DefaultJobOptions.html) مراجعه کنید. این تنظیمات روی Jobهایی که از طریق `FlowProducer` اضافه می‌شوند اعمال نمی‌شوند؛ برای توضیح بیشتر [bullmq#1034](https://github.com/taskforcesh/bullmq/issues/1034) را ببینید.
- `defaultWorkerOptions: Omit<WorkerOptions, 'connection'>` - تنظیمات پیش‌فرض برای هر Worker، مانند `lockDuration` یا `drainDelay`. گزینهٔ `connection` را نمی‌توان اینجا تنظیم کرد، زیرا Workerها آن را از Queue به ارث می‌برند. برای اطلاعات بیشتر به [گزینه‌های Worker](/application/queues#worker-options) مراجعه کنید.
- `settings: AdvancedRepeatOptions` - تنظیمات پیشرفته برای Jobهای تکرارشونده. معمولاً نباید این تنظیمات را تغییر داد. برای اطلاعات بیشتر به [AdvancedRepeatOptions](https://docs.bullmq.io/api/interfaces/v6.AdvancedRepeatOptions.html) مراجعه کنید.
- `extraOptions` - گزینه‌های اضافی برای مقداردهی اولیهٔ Module. بخش [ثبت دستی](/application/queues#ثبت-دستی) را ببینید.

تمام گزینه‌ها اختیاری هستند. به‌جز `extraOptions` و `defaultWorkerOptions`، همهٔ آن‌ها مستقیماً به Constructor مربوط به کلاس `Queue` در BullMQ ارسال می‌شوند. برای فهرست کامل، به [مرجع API مربوط به QueueOptions](https://docs.bullmq.io/api/interfaces/v6.QueueOptions.html) مراجعه کنید.

برای ثبت یک Queue، Dynamic Module `BullModule.registerQueue()` را مطابق زیر Import کنید:

```typescript
BullModule.registerQueue({
  name: 'audio',
});
```

> info **نکته** برای ایجاد چند Queue، چند شیء پیکربندی را (به‌عنوان آرگومان‌های جداگانه) به متد `registerQueue()` ارسال کنید.

متد `registerQueue()` Queueها را نمونه‌سازی و/یا ثبت می‌کند. Queueها میان Moduleها و فرایندهایی که با Credentials یکسان به یک Database در Redis متصل می‌شوند مشترک هستند. هر Queue با ویژگی `name` خود شناسایی می‌شود. نام Queue هم به‌عنوان Injection Token (برای تزریق Queue به Controllerها و Providerها) و هم به‌عنوان آرگومان برای Decoratorهایی که Consumer کلاس‌ها و Listenerها را به Queueها متصل می‌کنند به کار می‌رود.

همچنین می‌توانید برخی از گزینه‌های از پیش پیکربندی‌شده را برای یک Queue خاص مطابق زیر جایگزین کنید:

```typescript
BullModule.registerQueue({
  name: 'audio',
  connection: {
    port: 6380,
  },
});
```

BullMQ از روابط والد-فرزند میان Jobها نیز پشتیبانی می‌کند. این ویژگی امکان ساخت Flowها را فراهم می‌کند که در آن‌ها Jobها گره‌های درخت‌هایی با عمق دلخواه هستند. برای اطلاعات بیشتر بخش [Flows](https://docs.bullmq.io/guide/flows) را در مستندات BullMQ ببینید.

برای ثبت یک Flow Producer از متد `registerFlowProducer()` استفاده کنید:

```typescript
BullModule.registerFlowProducer({
  name: 'flowProducerName',
});
```

از آنجا که Jobها در Redis ذخیره می‌شوند، هر بار که یک Queue نام‌گذاری‌شده نمونه‌سازی شود (برای مثال هنگام شروع یا راه‌اندازی مجدد برنامه)، تلاش می‌کند تمام Jobهای قدیمی باقی‌مانده از نشست ناتمام قبلی را پردازش کند.

هر Queue می‌تواند یک یا چند Producer، Consumer و Listener داشته باشد. Consumerها Jobها را به ترتیب مشخصی از Queue برمی‌دارند: FIFO (پیش‌فرض)، LIFO یا بر اساس اولویت‌ها. بخش <a href="/application/queues#job-options">گزینه‌های Job</a> نحوهٔ کنترل ترتیب پردازش را توضیح می‌دهد.

<app-banner-enterprise></app-banner-enterprise>

#### پیکربندی‌های نام‌گذاری‌شده

اگر Queueهای شما به چند نمونهٔ Redis متصل می‌شوند، می‌توانید از تکنیکی به نام **پیکربندی‌های نام‌گذاری‌شده** استفاده کنید. این قابلیت به شما امکان می‌دهد چند پیکربندی را زیر کلیدهای مشخص ثبت کنید و سپس در گزینه‌های Queue به آن‌ها ارجاع دهید.

برای مثال، با فرض اینکه علاوه بر نمونهٔ پیش‌فرض، یک نمونهٔ Redis اضافی دارید که چند Queue در برنامهٔ شما از آن استفاده می‌کنند، می‌توانید پیکربندی آن را مطابق زیر ثبت کنید:

```typescript
BullModule.forRoot('alternative-config', {
  connection: {
    port: 6381,
  },
});
```

در مثال بالا، `'alternative-config'` یک کلید پیکربندی است (می‌تواند هر رشته‌ای باشد).

اکنون می‌توانید در شیء گزینه‌های `registerQueue()` به این پیکربندی اشاره کنید:

```typescript
BullModule.registerQueue({
  configKey: 'alternative-config',
  name: 'video',
});
```

#### Backendهای قابل‌جایگزینی (PostgreSQL)

BullMQ از Backendهای ذخیره‌سازی قابل‌جایگزینی (مانند PostgreSQL) از طریق Factoryهای سفارشی Backend پشتیبانی می‌کند. Backend مربوط به PostgreSQL به‌جای `ioredis` به پکیج `pg` نیاز دارد (`npm install --save pg`). می‌توانید `backendFactory` را به‌صورت سراسری در `BullModule.forRoot()` یا به‌ازای هر Queue در `BullModule.registerQueue()` پیکربندی کنید.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { createPostgresBackend } from 'bullmq';

@Module({
  imports: [
    BullModule.forRoot({
      backendFactory: createPostgresBackend,
      connection: {
        host: 'localhost',
        port: 5432,
        user: 'postgres',
        password: 'password',
        database: 'mydb',
        migrate: true,
      },
    }),
  ],
})
export class AppModule {}
```

گزینهٔ `migrate: true` جدول‌های BullMQ را هنگام راه‌اندازی در یک Schema اختصاصی به نام `bullmq` ایجاد می‌کند. بدون آن، برنامه روی Database فاقد این جدول‌ها با خطا متوقف می‌شود.

تابع `backendFactory` پیکربندی‌شده به‌صورت خودکار به تمام Componentهای زیربنایی BullMQ (`Queue`، `Worker`، `QueueEvents` و `FlowProducer`)، از جمله میزبان‌های Worker یعنی `@Processor()` و `@QueueEventsListener()` منتقل می‌شود.

#### Producerها

Producerهای Job، Jobها را به Queueها اضافه می‌کنند. Producerها معمولاً Serviceهای برنامه ([Providerهای](/providers) Nest) هستند. برای افزودن Job به یک Queue، ابتدا Queue را به Service تزریق کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';

@Injectable()
export class AudioService {
  constructor(@InjectQueue('audio') private audioQueue: Queue) {}
}
```

> info **نکته** Decorator `@InjectQueue()` Queue را با نام آن، همان‌گونه که در فراخوانی متد `registerQueue()` مشخص شده است (مثلاً `'audio'`)، شناسایی می‌کند.

اکنون با فراخوانی متد `add()` روی Queue و ارسال نام Job و یک شیء دادهٔ تعریف‌شده توسط کاربر، یک Job اضافه کنید. داده‌های Job باید قابل Serialize شدن باشند، زیرا Jobها در Redis ذخیره می‌شوند. ساختار داده دلخواه است؛ از آن برای نمایش معنای Job خود استفاده کنید. نام Job به یک <a href="/application/queues#consumers">Consumer</a> امکان می‌دهد انواع مختلف Jobها را از هم تفکیک کند.

```typescript
const job = await this.audioQueue.add('transcode', {
  foo: 'bar',
});
```

#### گزینه‌های Job

Jobها می‌توانند گزینه‌های اضافی مرتبط با خود داشته باشند. یک شیء گزینه‌ها را به‌عنوان آرگومان سوم متد `Queue.add()`، پس از داده‌های Job ارسال کنید. برخی از گزینه‌های Job عبارت‌اند از:

- `priority`: `number` - مقدار اولویت، از 0 تا 2,097,151. مقدار `0` (پیش‌فرض) به معنای نبود اولویت صریح است؛ Jobهای بدون اولویت پیش از Jobهای اولویت‌دار پردازش می‌شوند و در میان Jobهای اولویت‌دار، اعداد کوچک‌تر زودتر پردازش می‌شوند. استفاده از اولویت‌ها تأثیر جزئی روی کارایی دارد؛ بنابراین تنها در صورت نیاز از آن‌ها استفاده کنید.
- `delay`: `number` - زمان انتظار (بر حسب میلی‌ثانیه) پیش از اینکه این Job بتواند پردازش شود. برای دقت بیشتر در زمان‌بندی تأخیرها، بهتر است ساعت Workerها و Producerها با هم همگام باشد.
- `attempts`: `number` - تعداد کل دفعات تلاش برای اجرای Job تا زمان تکمیل (به‌صورت پیش‌فرض 1).
- `backoff`: `number | BackoffOptions` - تنظیم Backoff برای تلاش‌های مجدد خودکار در صورت شکست Job. بخش [BackoffOptions](https://docs.bullmq.io/api/interfaces/v6.BackoffOptions.html) را ببینید.
- `lifo`: `boolean` - اگر `true` باشد، Job را به‌جای سمت چپ، به سمت راست Queue اضافه می‌کند (پیش‌فرض `false`).
- `jobId`: `string` - شناسهٔ Job را جایگزین می‌کند. به‌صورت پیش‌فرض، شناسهٔ Job یک عدد صحیح یکتا است. اگر از این گزینه استفاده می‌کنید، تضمین یکتا بودن شناسه بر عهدهٔ خودتان است. اگر شناسه‌ای از قبل وجود داشته باشد، Job جدید با آن شناسه اضافه نمی‌شود.
- `removeOnComplete`: `boolean | number | KeepJobs` - اگر `true` باشد، پس از تکمیل موفق Job، آن را حذف می‌کند. مقدار عددی تعداد Jobهایی را که باید نگهداری شوند مشخص می‌کند و یک شیء `KeepJobs` حداکثر عمر و/یا تعداد را تعیین می‌کند. به‌صورت پیش‌فرض، Job در مجموعهٔ تکمیل‌شده‌ها نگهداری می‌شود.
- `removeOnFail`: `boolean | number | KeepJobs` - اگر `true` باشد، پس از شکست Job در تمام تلاش‌ها، آن را حذف می‌کند. مقدار عددی یا شیء `KeepJobs` مشابه `removeOnComplete` عمل می‌کند. به‌صورت پیش‌فرض، Job در مجموعهٔ ناموفق‌ها نگهداری می‌شود.
- `stackTraceLimit`: `number` - تعداد خطوط Stack Trace ثبت‌شده برای یک Job ناموفق را محدود می‌کند.

> info **نکته** BullMQ دیگر گزینهٔ `repeat` را در `Queue.add()` نمی‌پذیرد. برای اجرای تکرارشوندهٔ یک Job (برای مثال، بر اساس یک الگوی Cron)، با متد `Queue#upsertJobScheduler()` یک Job Scheduler بسازید. بخش [Job Schedulers](https://docs.bullmq.io/guide/job-schedulers) را در مستندات BullMQ ببینید.

در ادامه چند مثال برای سفارشی‌سازی Jobها با گزینه‌های Job آورده شده است.

برای به تأخیر انداختن شروع یک Job، از ویژگی `delay` استفاده کنید.

```typescript
const job = await this.audioQueue.add(
  'transcode',
  {
    foo: 'bar',
  },
  { delay: 3000 }, // 3 seconds delayed
);
```

برای افزودن یک Job به سمت راست Queue (یعنی پردازش آن به‌صورت **LIFO**، آخرین ورودی، اولین خروجی)، ویژگی `lifo` را روی `true` تنظیم کنید.

```typescript
const job = await this.audioQueue.add(
  'transcode',
  {
    foo: 'bar',
  },
  { lifo: true },
);
```

برای اولویت‌دهی به یک Job، از ویژگی `priority` استفاده کنید.

```typescript
const job = await this.audioQueue.add(
  'transcode',
  {
    foo: 'bar',
  },
  { priority: 2 },
);
```

برای فهرست کامل گزینه‌ها، به مراجع API مربوط به [JobsOptions](https://docs.bullmq.io/api/types/v6.JobsOptions.html) و [BaseJobOptions](https://docs.bullmq.io/api/interfaces/v6.BaseJobOptions.html) مراجعه کنید.

#### Consumerها

یک Consumer، یک **کلاس** است که Methodهایی را برای پردازش Jobهای اضافه‌شده به Queue، گوش دادن به رویدادهای Queue، یا هر دو تعریف می‌کند. یک Consumer کلاس را با Decorator `@Processor()` مطابق زیر تعریف کنید:

```typescript
import { Processor } from '@nestjs/bullmq';

@Processor('audio')
export class AudioConsumer {}
```

> info **نکته** Consumerها باید به‌عنوان `providers` ثبت شوند تا پکیج `@nestjs/bullmq` بتواند آن‌ها را شناسایی کند.

آرگومان رشته‌ای Decorator (مثلاً `'audio'`) مشخص می‌کند کدام Queue باید به این کلاس متصل شود. Consumer کلاس باید از `WorkerHost` ارث ببرد و متد `process()` آن را پیاده‌سازی کند:

```typescript
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('audio')
export class AudioConsumer extends WorkerHost {
  async process(job: Job<any, any, string>): Promise<any> {
    let progress = 0;
    for (let i = 0; i < 100; i++) {
      await doSomething(job.data);
      progress += 1;
      await job.updateProgress(progress);
    }
    return {};
  }
}
```

متد `process()` هر زمان که Worker بیکار باشد و Jobهایی برای پردازش در Queue وجود داشته باشند فراخوانی می‌شود. این متد شیء `job` را به‌عنوان تنها آرگومان خود دریافت می‌کند. مقداری که برمی‌گرداند در شیء Job ذخیره می‌شود و بعداً قابل‌دسترسی است؛ برای مثال، در یک Listener برای رویداد `completed`.

اشیای `Job` متد‌های متعددی دارند که امکان تعامل با وضعیت آن‌ها را فراهم می‌کنند. برای مثال، کد بالا از متد `updateProgress()` برای به‌روزرسانی پیشرفت Job استفاده می‌کند. برای فهرست کامل به [مرجع API مربوط به Job](https://docs.bullmq.io/api/classes/v6.Job.html) مراجعه کنید.

در Bull، می‌توانستید با ارسال یک `name` به Decorator `@Process()` مطابق زیر مشخص کنید که یک متد Handler **فقط** Jobهایی از نوع خاص (Jobهای دارای یک `name` مشخص) را پردازش کند.

> warning **هشدار** این روش در BullMQ کار نمی‌کند. برای آشنایی با رویکرد BullMQ ادامه را بخوانید.

```typescript
@Process('transcode')
async transcode(job: Job<unknown>) { ... }
```

BullMQ از این رفتار پشتیبانی نمی‌کند، زیرا باعث سردرگمی می‌شد. به‌جای آن، از یک دستور `switch` روی نام Job استفاده کنید تا برای هر نوع Job، Serviceها یا منطق متفاوتی را فراخوانی کنید:

```typescript
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('audio')
export class AudioConsumer extends WorkerHost {
  async process(job: Job<any, any, string>): Promise<any> {
    switch (job.name) {
      case 'transcode': {
        let progress = 0;
        for (let i = 0; i < 100; i++) {
          await doSomething(job.data);
          progress += 1;
          await job.updateProgress(progress);
        }
        return {};
      }
      case 'concatenate': {
        await doSomeLogic2();
        break;
      }
    }
  }
}
```

این موضوع در بخش [named processor](https://docs.bullmq.io/patterns/named-processor) مستندات BullMQ توضیح داده شده است.

#### گزینه‌های Worker

هر Consumer روی `Worker` اختصاصی خود در BullMQ اجرا می‌شود. برای پیکربندی آن، گزینه‌های Worker را به‌عنوان آرگومان دوم Decorator `@Processor()` ارسال کنید. برای فهرست کامل به [WorkerOptions](https://docs.bullmq.io/api/interfaces/v6.WorkerOptions.html) مراجعه کنید.

```typescript
@Processor('audio', { concurrency: 5, lockDuration: 60000 })
export class AudioConsumer extends WorkerHost {}
```

آرگومان‌های Decorator هنگام تعریف کلاس ارزیابی می‌شوند؛ بنابراین نمی‌توانند از Providerهای تزریق‌شده مانند `ConfigService` بیایند. برای تنظیم یک‌بارهٔ گزینه‌های Worker برای همهٔ Consumerها، یا برای بارگذاری ناهمگام آن‌ها، `defaultWorkerOptions` را به `forRoot()` یا `registerQueue()` ارسال کنید، یا آن را از تابع Factory در `forRootAsync()` یا `registerQueueAsync()` برگردانید:

```typescript
BullModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    connection: {
      host: configService.get('QUEUE_HOST'),
      port: configService.get('QUEUE_PORT'),
    },
    defaultWorkerOptions: {
      lockDuration: configService.get('QUEUE_LOCK_DURATION'),
      drainDelay: 30,
    },
  }),
  inject: [ConfigService],
});
```

گزینه‌های یک Worker به ترتیب زیر ترکیب می‌شوند و موارد بعدی اولویت دارند:

1. تنظیماتی که با Queue خود به اشتراک می‌گذارد، مانند `connection`، `prefix`، `telemetry` و `skipVersionCheck`.
2. `defaultWorkerOptions`. اگر هم `forRoot()` و هم `registerQueue()` آن را تنظیم کنند، شیء مربوط به Queue به‌طور کامل جایگزین شیء ریشه می‌شود (کلیدها با هم ادغام نمی‌شوند).
3. گزینه‌های ارسال‌شده به `@Processor()` یا به یک مورد در `processors` در `registerQueue()`.

> info **نکته** `defaultWorkerOptions` فقط روی Workerها اعمال می‌شود. نمونه‌های `QueueEvents` پشت [Listenerهای رویداد Queue](/application/queues#event-listeners) از آن استفاده نمی‌کنند.

#### Consumerهای Request-scoped

هنگامی که یک Consumer به‌عنوان Request-scoped علامت‌گذاری شود ([Injection Scopeها](/fundamentals/injection-scopes#provider-scope) را ببینید)، یک نمونهٔ جدید از کلاس به‌طور اختصاصی برای هر Job ایجاد می‌شود. این نمونه پس از تکمیل Job توسط Garbage Collector آزاد می‌شود.

```typescript
@Processor({
  name: 'audio',
  scope: Scope.REQUEST,
})
```

از آنجا که Consumer کلاس‌های Request-scoped به‌صورت پویا نمونه‌سازی می‌شوند و Scope آن‌ها محدود به یک Job واحد است، می‌توانید Job فعلی را از طریق Constructor با استفاده از Token `JOB_REF` تزریق کنید.

```typescript
constructor(@Inject(JOB_REF) jobRef: Job) {
  console.log(jobRef);
}
```

> info **نکته** Token `JOB_REF` از پکیج `@nestjs/bullmq` Import می‌شود.

#### Listenerهای رویداد

BullMQ هنگام بروز تغییرات وضعیت در Queue و/یا Job، مجموعه‌ای از رویدادها را منتشر می‌کند. می‌توانید در سطح Worker با Decorator `@OnWorkerEvent(event)` یا در سطح Queue با یک کلاس Listener اختصاصی و Decorator `@OnQueueEvent(event)` در این رویدادها مشترک شوید.

رویدادهای Worker باید درون یک کلاس <a href="/application/queues#consumers">Consumer</a> (یعنی کلاس که با Decorator `@Processor()` علامت‌گذاری شده است) تعریف شوند. برای گوش دادن به یک رویداد، از Decorator `@OnWorkerEvent(event)` با نام رویداد مورد نظر استفاده کنید. برای مثال، برای گوش دادن به رویدادی که هنگام ورود یک Job به وضعیت فعال در Queue `audio` منتشر می‌شود، از ساختار زیر استفاده کنید:

```typescript
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('audio')
export class AudioConsumer extends WorkerHost {
  @OnWorkerEvent('active')
  onActive(job: Job) {
    console.log(
      `Processing job ${job.id} of type ${job.name} with data ${job.data}...`,
    );
  }

  // ...
}
```

فهرست کامل رویدادهای Worker و آرگومان‌های آن‌ها به‌صورت ویژگی‌های Interface [WorkerListener](https://docs.bullmq.io/api/interfaces/v6.WorkerListener.html) در دسترس است.

Listenerهای رویداد Queue باید از Decorator `@QueueEventsListener(queue)` استفاده کنند و از کلاس `QueueEventsHost` ارائه‌شده توسط `@nestjs/bullmq` ارث ببرند. برای گوش دادن به یک رویداد، از Decorator `@OnQueueEvent(event)` با نام رویداد مورد نظر استفاده کنید. برای مثال، برای گوش دادن به رویدادی که هنگام ورود یک Job به وضعیت فعال در Queue `audio` منتشر می‌شود، از ساختار زیر استفاده کنید:

```typescript
import {
  QueueEventsHost,
  QueueEventsListener,
  OnQueueEvent,
} from '@nestjs/bullmq';

@QueueEventsListener('audio')
export class AudioEventsListener extends QueueEventsHost {
  @OnQueueEvent('active')
  onActive(job: { jobId: string; prev?: string }) {
    console.log(`Processing job ${job.jobId}...`);
  }

  // ...
}
```

> info **نکته** Listenerهای رویداد Queue باید به‌عنوان `providers` ثبت شوند تا پکیج `@nestjs/bullmq` بتواند آن‌ها را شناسایی کند.

فهرست کامل رویدادهای Queue و آرگومان‌های آن‌ها به‌صورت ویژگی‌های Interface [QueueEventsListener](https://docs.bullmq.io/api/interfaces/v6.QueueEventsListener.html) در دسترس است.

#### مدیریت Queue

Queueها یک API برای عملیات مدیریتی مانند توقف موقت و از سر گرفتن، و بازیابی تعداد Jobها در وضعیت‌های مختلف دارند. برای مشاهدهٔ API کامل به [مرجع API مربوط به Queue](https://docs.bullmq.io/api/classes/v6.Queue.html) مراجعه کنید. این متد‌ها را مستقیماً روی شیء `Queue` فراخوانی کنید، همان‌طور که در مثال‌های توقف موقت و از سر گرفتن در زیر نشان داده شده است.

یک Queue را با متد `pause()` به‌صورت موقت متوقف کنید. Queue متوقف‌شده تا زمانی که از سر گرفته نشود Jobهای جدید را پردازش نمی‌کند، اما پردازش Jobهایی که پیش‌تر شروع شده است تا پایان ادامه می‌یابد.

```typescript
await audioQueue.pause();
```

برای از سر گرفتن یک Queue متوقف‌شده، از متد `resume()` مطابق زیر استفاده کنید:

```typescript
await audioQueue.resume();
```

#### مشاهده‌پذیری Queueها در محیط Production

Queueها به شیوه‌هایی دچار شکست می‌شوند که Endpointهای HTTP نمی‌شوند. یک Job کد وضعیتی به کاربر منتظر برنمی‌گرداند؛ بلکه بی‌سروصدا سه بار با Backoff دوباره تلاش می‌کند و تنها نشانه این است که اتفاقی در ادامهٔ مسیر هرگز رخ نداده است. بنابراین دو پرسش کلیدی عبارت‌اند از *«آیا این Queue از پس حجم کار برمی‌آید؟»* و *«آیا آن Job اصلاً اجرا شده است؟»* و Logهای خود Consumer به هیچ‌یک از این دو پاسخ نمی‌دهند.

[NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') Consumerهای Queue را به‌صورت خودکار Instrument می‌کند، دقیقاً همان‌طور که Controllerها را Instrument می‌کند: کلاس‌های `@Processor()` و Handlerهای آن‌ها به‌عنوان Job شناسایی می‌شوند؛ بنابراین نیازی به اتصال دستی Spanها نیست:

- **زمان انتظار در Queue جدا از زمان اجرا اندازه‌گیری می‌شود.** اگر اجرای یک Job فقط 200 ms طول بکشد اما چهار دقیقه در Queue منتظر مانده باشد، مشکل از کمبود ظرفیت است و Handler کند نیست. این دو عدد در کنار هم گزارش می‌شوند تا تشخیص دهید با کدام مشکل روبه‌رو هستید.
- **تلاش‌ها و دلایل شکست برای هر اجرا ثبت می‌شوند.** می‌بینید که یک Job در تلاش 3 موفق شده است، نه اینکه فقط موفقیت نهایی را ببینید؛ و این معمولاً تفاوت میان «عادی» و «در حال افت تدریجی و خاموش» است.
- **می‌توانید برای قطع گزارش‌دهی هشدار تنظیم کنید.** یک قاعدهٔ *Job Silence* زمانی فعال می‌شود که یک Job نام‌گذاری‌شده به‌مدتی بیش از مهلتی که تعیین کرده‌اید گزارشی ارسال نکرده باشد. به این ترتیب همان شبی که Consumer صورت‌حساب شبانه از کار می‌افتد متوجه می‌شوید، نه در پایان ماه.

Jobهای ناموفق همان کارت خطای Requestهای ناموفق را دارند: Stack Trace با ارجاع به خطوط متناظر در کد منبع، Logهای نوشته‌شده در طول اجرا و نمودار Waterfall از کارهایی که Job پیش از پرتاب خطا انجام داده است. برای راه‌اندازی، فصل [مشاهده‌پذیری](/observability/overview) را ببینید.

#### فرایندهای جداگانه

Handlerهای Job می‌توانند در یک فرایند جداگانه (ایجادشده با Fork) نیز اجرا شوند (بخش [Sandboxed processors](https://docs.bullmq.io/guide/workers/sandboxed-processors) را در مستندات BullMQ ببینید). این روش چند مزیت دارد:

- فرایند ایزوله است؛ بنابراین اگر Crash کند، Worker تحت تأثیر قرار نمی‌گیرد.
- می‌توانید کد Blocking را بدون تأثیر روی Queue اجرا کنید (Jobها دچار Stall نمی‌شوند).
- بهره‌گیری بهتر از پردازنده‌های چند‌هسته‌ای.
- اتصالات کمتر به Redis.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { join } from 'node:path';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'audio',
      processors: [join(import.meta.dirname, 'processor.js')],
    }),
  ],
})
export class AppModule {}
```

> warning **هشدار** از آنجا که تابع شما در فرایندی اجرا می‌شود که با Fork ایجاد شده است، Dependency Injection (و IoC Container) در دسترس نیست. تابع Processor شما باید تمام نمونه‌های وابستگی‌های خارجی مورد نیاز خود را در بر داشته باشد یا بسازد.

#### پیکربندی ناهمگام

ممکن است بخواهید گزینه‌های `bullmq` را به‌جای حالت Static، به‌صورت ناهمگام ارسال کنید. در این صورت، از متد `forRootAsync()` استفاده کنید که چند روش برای مدیریت پیکربندی ناهمگام فراهم می‌کند. به‌طور مشابه، برای ارسال ناهمگام گزینه‌های Queue از متد `registerQueueAsync()` استفاده کنید.

یک رویکرد، استفاده از تابع Factory است:

```typescript
BullModule.forRootAsync({
  useFactory: () => ({
    connection: {
      host: 'localhost',
      port: 6379,
    },
  }),
});
```

این Factory مانند هر [Provider ناهمگام](/fundamentals/async-providers) دیگری عمل می‌کند (برای مثال، می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند).

```typescript
BullModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    connection: {
      host: configService.get('QUEUE_HOST'),
      port: configService.get('QUEUE_PORT'),
    },
  }),
  inject: [ConfigService],
});
```

به‌جای آن، می‌توانید از Syntax مربوط به `useClass` استفاده کنید:

```typescript
BullModule.forRootAsync({
  useClass: BullConfigService,
});
```

ساختار بالا یک نمونه از `BullConfigService` درون `BullModule` ایجاد می‌کند و از آن برای ارائهٔ شیء گزینه‌ها با فراخوانی `createSharedConfiguration()` استفاده می‌کند. این بدان معناست که `BullConfigService` باید Interface `SharedBullConfigurationFactory` را مطابق زیر پیاده‌سازی کند:

```typescript
@Injectable()
class BullConfigService implements SharedBullConfigurationFactory {
  createSharedConfiguration(): BullRootModuleOptions {
    return {
      connection: {
        host: 'localhost',
        port: 6379,
      },
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider که از Module دیگری Import شده (به‌جای ساخت `BullConfigService` درون `BullModule`)، از Syntax مربوط به `useExisting` استفاده کنید.

```typescript
BullModule.forRootAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

این ساختار مشابه `useClass` عمل می‌کند با یک تفاوت اساسی: `BullModule` در Moduleهایی که Import شده‌اند جست‌وجو می‌کند تا به‌جای ساخت یک نمونهٔ جدید، از `ConfigService` موجود دوباره استفاده کند.

به‌طور مشابه، برای ارسال ناهمگام گزینه‌های Queue از متد `registerQueueAsync()` استفاده کنید. ویژگی `name` را بیرون از تابع Factory مشخص کنید.

```typescript
BullModule.registerQueueAsync({
  name: 'audio',
  useFactory: () => ({
    connection: {
      host: 'localhost',
      port: 6379,
    },
  }),
});
```

#### ثبت دستی

به‌صورت پیش‌فرض، `BullModule` Componentهای BullMQ (Queueها، Processorها و Serviceهای Listener رویداد) را به‌صورت خودکار در Lifecycle Hook `onModuleInit` ثبت می‌کند. در برخی موارد، این رفتار مطلوب شما نیست. برای جلوگیری از ثبت خودکار، گزینهٔ `manualRegistration` را در `BullModule` فعال کنید:

```typescript
BullModule.forRoot({
  extraOptions: {
    manualRegistration: true,
  },
});
```

برای ثبت دستی این Componentها، `BullRegistrar` را تزریق کنید و متد `register()` آن را، ترجیحاً درون Lifecycle Hook `onModuleInit()` یا `onApplicationBootstrap()`، فراخوانی کنید.

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { BullRegistrar } from '@nestjs/bullmq';

@Injectable()
export class AudioService implements OnModuleInit {
  constructor(private bullRegistrar: BullRegistrar) {}

  onModuleInit() {
    if (yourConditionHere) {
      this.bullRegistrar.register();
    }
  }
}
```

تا زمانی که `BullRegistrar#register()` را فراخوانی نکنید، هیچ‌یک از Componentهای BullMQ کار نمی‌کنند؛ به این معنا که هیچ‌یک از Jobها پردازش نمی‌شوند.

#### نصب Bull

> info **توجه** اگر از BullMQ استفاده می‌کنید، از این بخش و بخش‌های بعدی صرف‌نظر کنید.

برای شروع استفاده از Bull، وابستگی‌های مورد نیاز را نصب کنید.

```bash
$ npm install --save @nestjs/bull bull
```

پس از تکمیل فرایند نصب، `BullModule` را در Module ریشهٔ `AppModule` Import کنید.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';

@Module({
  imports: [
    BullModule.forRoot({
      redis: {
        host: 'localhost',
        port: 6379,
      },
    }),
  ],
})
export class AppModule {}
```

متد `forRoot()` یک شیء پیکربندی `bull` ثبت می‌کند که تمام Queueهای ثبت‌شده در برنامه از آن استفاده می‌کنند (مگر اینکه خلاف آن مشخص شده باشد). یک شیء پیکربندی شامل ویژگی‌های زیر است (همگی اختیاری):

- `limiter: RateLimiter` - گزینه‌هایی برای کنترل نرخ پردازش Jobهای Queue. برای اطلاعات بیشتر به [RateLimiter](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queue) مراجعه کنید.
- `redis: RedisOpts` - گزینه‌هایی برای پیکربندی اتصال Redis. برای اطلاعات بیشتر به [RedisOpts](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queue) مراجعه کنید.
- `prefix: string` - پیشوند برای تمام کلیدهای Queue.
- `defaultJobOptions: JobOpts` - گزینه‌هایی برای کنترل تنظیمات پیش‌فرض Jobهای جدید. برای اطلاعات بیشتر به [JobOpts](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queueadd) مراجعه کنید.
- `settings: AdvancedSettings` - تنظیمات پیشرفتهٔ پیکربندی Queue. معمولاً نباید این تنظیمات را تغییر داد. برای اطلاعات بیشتر به [AdvancedSettings](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queue) مراجعه کنید.

این گزینه‌ها مستقیماً به Constructor مربوط به کلاس `Queue` در Bull ارسال می‌شوند. برای جزئیات به [بخش Queue در مرجع Bull](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queue) مراجعه کنید.

برای ثبت یک Queue، Dynamic Module `BullModule.registerQueue()` را مطابق زیر Import کنید:

```typescript
BullModule.registerQueue({
  name: 'audio',
});
```

> info **نکته** برای ایجاد چند Queue، چند شیء پیکربندی را (به‌عنوان آرگومان‌های جداگانه) به متد `registerQueue()` ارسال کنید.

متد `registerQueue()` Queueها را نمونه‌سازی و/یا ثبت می‌کند. Queueها میان Moduleها و فرایندهایی که با Credentials یکسان به یک Database در Redis متصل می‌شوند مشترک هستند. هر Queue با ویژگی `name` خود شناسایی می‌شود. نام Queue هم به‌عنوان Injection Token (برای تزریق Queue به Controllerها و Providerها) و هم به‌عنوان آرگومان برای Decoratorهایی که Consumer کلاس‌ها و Listenerها را به Queueها متصل می‌کنند به کار می‌رود.

همچنین می‌توانید برخی از گزینه‌های از پیش پیکربندی‌شده را برای یک Queue خاص مطابق زیر جایگزین کنید:

```typescript
BullModule.registerQueue({
  name: 'audio',
  redis: {
    port: 6380,
  },
});
```

از آنجا که Jobها در Redis ذخیره می‌شوند، هر بار که یک Queue نام‌گذاری‌شده نمونه‌سازی شود (برای مثال هنگام شروع یا راه‌اندازی مجدد برنامه)، تلاش می‌کند تمام Jobهای قدیمی باقی‌مانده از نشست ناتمام قبلی را پردازش کند.

هر Queue می‌تواند یک یا چند Producer، Consumer و Listener داشته باشد. Consumerها Jobها را به ترتیب مشخصی از Queue برمی‌دارند: FIFO (پیش‌فرض)، LIFO یا بر اساس اولویت‌ها. بخش <a href="/application/queues#job-options">گزینه‌های Job</a> نحوهٔ کنترل ترتیب پردازش را توضیح می‌دهد.

<app-banner-enterprise></app-banner-enterprise>

#### پیکربندی‌های نام‌گذاری‌شده

اگر Queueهای شما به چند نمونهٔ Redis متصل می‌شوند، می‌توانید از تکنیکی به نام **پیکربندی‌های نام‌گذاری‌شده** استفاده کنید. این قابلیت به شما امکان می‌دهد چند پیکربندی را زیر کلیدهای مشخص ثبت کنید و سپس در گزینه‌های Queue به آن‌ها ارجاع دهید.

برای مثال، با فرض اینکه علاوه بر نمونهٔ پیش‌فرض، یک نمونهٔ Redis اضافی دارید که چند Queue در برنامهٔ شما از آن استفاده می‌کنند، می‌توانید پیکربندی آن را مطابق زیر ثبت کنید:

```typescript
BullModule.forRoot('alternative-config', {
  redis: {
    port: 6381,
  },
});
```

در مثال بالا، `'alternative-config'` یک کلید پیکربندی است (می‌تواند هر رشته‌ای باشد).

اکنون می‌توانید در شیء گزینه‌های `registerQueue()` به این پیکربندی اشاره کنید:

```typescript
BullModule.registerQueue({
  configKey: 'alternative-config',
  name: 'video',
});
```

#### Producerها

Producerهای Job، Jobها را به Queueها اضافه می‌کنند. Producerها معمولاً Serviceهای برنامه ([Providerهای](/providers) Nest) هستند. برای افزودن Job به یک Queue، ابتدا Queue را به Service تزریق کنید:

```typescript
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';

@Injectable()
export class AudioService {
  constructor(@InjectQueue('audio') private audioQueue: Queue) {}
}
```

> info **نکته** Decorator `@InjectQueue()` Queue را با نام آن، همان‌گونه که در فراخوانی متد `registerQueue()` مشخص شده است (مثلاً `'audio'`)، شناسایی می‌کند.

اکنون با فراخوانی متد `add()` روی Queue و ارسال یک شیء دادهٔ تعریف‌شده توسط کاربر، یک Job اضافه کنید. داده‌های Job باید قابل Serialize شدن باشند، زیرا Jobها در Redis ذخیره می‌شوند. ساختار داده دلخواه است؛ از آن برای نمایش معنای Job خود استفاده کنید.

```typescript
const job = await this.audioQueue.add({
  foo: 'bar',
});
```

#### Jobهای نام‌گذاری‌شده

Jobها می‌توانند نام داشته باشند. این قابلیت به شما امکان می‌دهد <a href="/application/queues#consumers">Consumerهای</a> تخصصی بسازید که فقط Jobهای دارای نام مشخص را پردازش می‌کنند.

```typescript
const job = await this.audioQueue.add('transcode', {
  foo: 'bar',
});
```

> warning **هشدار** هنگام استفاده از Jobهای نام‌گذاری‌شده، باید برای هر نام یکتایی که به Queue اضافه می‌شود یک Processor ایجاد کنید؛ در غیر این صورت Queue گزارش می‌دهد که Processor مربوط به آن Job وجود ندارد. برای اطلاعات بیشتر دربارهٔ پردازش Jobهای نام‌گذاری‌شده، بخش <a href="/application/queues#consumers">Consumerها</a> را ببینید.

#### گزینه‌های Job

Jobها می‌توانند گزینه‌های اضافی مرتبط با خود داشته باشند. یک شیء گزینه‌ها را پس از داده‌های Job در متد `Queue.add()` ارسال کنید. گزینه‌های Job عبارت‌اند از:

- `priority`: `number` - مقدار اولویت اختیاری. از 1 (بالاترین اولویت) تا MAX_INT (پایین‌ترین اولویت). استفاده از اولویت‌ها تأثیر جزئی روی کارایی دارد؛ بنابراین با احتیاط از آن‌ها استفاده کنید.
- `delay`: `number` - زمان انتظار (بر حسب میلی‌ثانیه) پیش از اینکه این Job بتواند پردازش شود. برای دقت بیشتر در زمان‌بندی تأخیرها، بهتر است ساعت Server و Clientها با هم همگام باشد.
- `attempts`: `number` - تعداد کل دفعات تلاش برای اجرای Job تا زمان تکمیل.
- `repeat`: `RepeatOpts` - Job را بر اساس یک الگوی Cron تکرار می‌کند. بخش [RepeatOpts](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queueadd) را ببینید.
- `backoff`: `number | BackoffOpts` - تنظیم Backoff برای تلاش‌های مجدد خودکار در صورت شکست Job. بخش [BackoffOpts](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queueadd) را ببینید.
- `lifo`: `boolean` - اگر `true` باشد، Job را به‌جای سمت چپ، به سمت راست Queue اضافه می‌کند (پیش‌فرض `false`).
- `timeout`: `number` - تعداد میلی‌ثانیه‌هایی که پس از آن Job با خطای Timeout ناموفق می‌شود.
- `jobId`: `number | string` - شناسهٔ Job را جایگزین می‌کند. به‌صورت پیش‌فرض، شناسهٔ Job یک عدد صحیح یکتا است. اگر از این گزینه استفاده می‌کنید، تضمین یکتا بودن شناسه بر عهدهٔ خودتان است. اگر شناسه‌ای از قبل وجود داشته باشد، Job جدید با آن شناسه اضافه نمی‌شود.
- `removeOnComplete`: `boolean | number` - اگر `true` باشد، پس از تکمیل موفق Job، آن را حذف می‌کند. مقدار عددی تعداد Jobهایی را که باید نگهداری شوند مشخص می‌کند. به‌صورت پیش‌فرض، Job در مجموعهٔ تکمیل‌شده‌ها نگهداری می‌شود.
- `removeOnFail`: `boolean | number` - اگر `true` باشد، پس از شکست Job در تمام تلاش‌ها، آن را حذف می‌کند. مقدار عددی تعداد Jobهایی را که باید نگهداری شوند مشخص می‌کند. به‌صورت پیش‌فرض، Job در مجموعهٔ ناموفق‌ها نگهداری می‌شود.
- `stackTraceLimit`: `number` - تعداد خطوط Stack Trace ثبت‌شده برای یک Job ناموفق را محدود می‌کند.

در ادامه چند مثال برای سفارشی‌سازی Jobها با گزینه‌های Job آورده شده است.

برای به تأخیر انداختن شروع یک Job، از ویژگی `delay` استفاده کنید.

```typescript
const job = await this.audioQueue.add(
  {
    foo: 'bar',
  },
  { delay: 3000 }, // 3 seconds delayed
);
```

برای افزودن یک Job به سمت راست Queue (یعنی پردازش آن به‌صورت **LIFO**، آخرین ورودی، اولین خروجی)، ویژگی `lifo` را روی `true` تنظیم کنید.

```typescript
const job = await this.audioQueue.add(
  {
    foo: 'bar',
  },
  { lifo: true },
);
```

برای اولویت‌دهی به یک Job، از ویژگی `priority` استفاده کنید.

```typescript
const job = await this.audioQueue.add(
  {
    foo: 'bar',
  },
  { priority: 2 },
);
```

#### Consumerها

یک Consumer، یک **کلاس** است که Methodهایی را برای پردازش Jobهای اضافه‌شده به Queue، گوش دادن به رویدادهای Queue، یا هر دو تعریف می‌کند. یک Consumer کلاس را با Decorator `@Processor()` مطابق زیر تعریف کنید:

```typescript
import { Processor } from '@nestjs/bull';

@Processor('audio')
export class AudioConsumer {}
```

> info **نکته** Consumerها باید به‌عنوان `providers` ثبت شوند تا پکیج `@nestjs/bull` بتواند آن‌ها را شناسایی کند.

آرگومان رشته‌ای Decorator (مثلاً `'audio'`) مشخص می‌کند کدام Queue باید به متد‌های این کلاس متصل شود.

درون یک Consumer کلاس، Handlerهای Job را با قرار دادن Decorator `@Process()` روی متد‌های Handler تعریف کنید.

```typescript
import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';

@Processor('audio')
export class AudioConsumer {
  @Process()
  async transcode(job: Job<unknown>) {
    let progress = 0;
    for (let i = 0; i < 100; i++) {
      await doSomething(job.data);
      progress += 1;
      await job.progress(progress);
    }
    return {};
  }
}
```

متد دارای Decorator (مثلاً `transcode()`) هر زمان که Worker بیکار باشد و Jobهایی برای پردازش در Queue وجود داشته باشند فراخوانی می‌شود. این متد شیء `job` را به‌عنوان تنها آرگومان خود دریافت می‌کند. مقداری که برمی‌گرداند در شیء Job ذخیره می‌شود و بعداً قابل‌دسترسی است؛ برای مثال، در یک Listener برای رویداد `completed`.

اشیای `Job` متد‌های متعددی دارند که امکان تعامل با وضعیت آن‌ها را فراهم می‌کنند. برای مثال، کد بالا از متد `progress()` برای به‌روزرسانی پیشرفت Job استفاده می‌کند. برای API کامل `Job` به [بخش Job در مرجع Bull](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#job) مراجعه کنید.

می‌توانید با ارسال یک `name` به Decorator `@Process()` مطابق زیر مشخص کنید که یک متد Handler **فقط** Jobهایی از نوع خاص (Jobهای دارای یک `name` مشخص) را پردازش کند. یک Consumer کلاس می‌تواند چند Handler `@Process()` داشته باشد، یکی برای هر نوع Job (`name`). هنگام استفاده از Jobهای نام‌گذاری‌شده، مطمئن شوید برای هر نام یک Handler وجود دارد.

```typescript
@Process('transcode')
async transcode(job: Job<unknown>) { ... }
```

> warning **هشدار** وقتی چند Consumer برای یک Queue واحد تعریف می‌کنید، گزینهٔ `concurrency` در `@Process({{ '{' }} concurrency: 1 {{ '}' }})` اعمال نمی‌شود. حداقل `concurrency` برابر با تعداد Consumerهای تعریف‌شده است. این موضوع حتی زمانی که Handlerهای `@Process()` از نام‌های متفاوت برای پردازش Jobهای نام‌گذاری‌شده استفاده می‌کنند نیز صادق است.

#### Consumerهای Request-scoped

هنگامی که یک Consumer به‌عنوان Request-scoped علامت‌گذاری شود ([Injection Scopeها](/fundamentals/injection-scopes#provider-scope) را ببینید)، یک نمونهٔ جدید از کلاس به‌طور اختصاصی برای هر Job ایجاد می‌شود. این نمونه پس از تکمیل Job توسط Garbage Collector آزاد می‌شود.

```typescript
@Processor({
  name: 'audio',
  scope: Scope.REQUEST,
})
```

از آنجا که Consumer کلاس‌های Request-scoped به‌صورت پویا نمونه‌سازی می‌شوند و Scope آن‌ها محدود به یک Job واحد است، می‌توانید Job فعلی را از طریق Constructor با استفاده از Token `JOB_REF` تزریق کنید.

```typescript
constructor(@Inject(JOB_REF) jobRef: Job) {
  console.log(jobRef);
}
```

> info **نکته** Token `JOB_REF` از پکیج `@nestjs/bull` Import می‌شود.

#### Listenerهای رویداد

Bull هنگام بروز تغییرات وضعیت در Queue و/یا Job، مجموعه‌ای از رویدادها را منتشر می‌کند. پکیج `@nestjs/bull` مجموعه‌ای از Decoratorها را Export می‌کند که به شما امکان می‌دهد در مجموعه‌ای اصلی از رویدادهای استاندارد مشترک شوید.

Listenerهای رویداد باید درون یک کلاس <a href="/application/queues#consumers">Consumer</a> (یعنی کلاس که با Decorator `@Processor()` علامت‌گذاری شده است) تعریف شوند. برای گوش دادن به یک رویداد، از یکی از Decoratorهای جدول زیر برای تعریف Handler آن رویداد استفاده کنید. برای مثال، برای گوش دادن به رویدادی که هنگام ورود یک Job به وضعیت فعال در Queue `audio` منتشر می‌شود، از ساختار زیر استفاده کنید:

```typescript
import { Processor, Process, OnQueueActive } from '@nestjs/bull';
import type { Job } from 'bull';

@Processor('audio')
export class AudioConsumer {

  @OnQueueActive()
  onActive(job: Job) {
    console.log(
      `Processing job ${job.id} of type ${job.name} with data ${job.data}...`,
    );
  }
  ...
```

از آنجا که Bull در یک محیط توزیع‌شده (چند Node) عمل می‌کند، مفهوم محلی بودن رویداد را تعریف می‌کند. رویدادها ممکن است یا به‌طور کامل درون یک فرایند واحد، یا روی Queueهای مشترک از فرایندهای مختلف رخ دهند. یک رویداد **محلی** زمانی تولید می‌شود که یک عمل یا تغییر وضعیت روی یک Queue در فرایند محلی رخ دهد. به عبارت دیگر، وقتی Producerها و Consumerهای رویداد شما محدود به یک فرایند واحد باشند، تمام رویدادهای رخ‌داده روی Queueها محلی هستند.

هنگامی که یک Queue میان چند فرایند به اشتراک گذاشته می‌شود، رویدادهای **سراسری** وارد عمل می‌شوند. برای اینکه یک Listener در یک فرایند، اعلان رویدادی را که در فرایند دیگری رخ داده است دریافت کند، باید برای دریافت یک رویداد سراسری ثبت شود.

Handlerهای رویداد هر زمان که رویداد متناظرشان منتشر شود فراخوانی می‌شوند. هر Handler با امضای نشان‌داده‌شده در جدول زیر فراخوانی می‌شود که دسترسی به اطلاعات مرتبط با رویداد را فراهم می‌کند. یک تفاوت کلیدی میان امضای Handlerهای رویداد محلی و سراسری در زیر جدول توضیح داده شده است.

<table>
  <tr>
    <th>Listenerهای رویداد محلی</th>
    <th>Listenerهای رویداد سراسری</th>
    <th>امضای متد مربوط به Handler / زمان وقوع رویداد</th>
  </tr>
  <tr>
    <td><code>@OnQueueError()</code></td><td><code>@OnGlobalQueueError()</code></td><td><code>handler(error: Error)</code> - خطایی رخ داده است. <code>error</code> حاوی خطایی است که باعث انتشار این رویداد شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueWaiting()</code></td><td><code>@OnGlobalQueueWaiting()</code></td><td><code>handler(jobId: number | string)</code> - یک Job منتظر است تا به‌محض بیکار شدن یک Worker پردازش شود. <code>jobId</code> حاوی شناسهٔ Job واردشده به این وضعیت است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueActive()</code></td><td><code>@OnGlobalQueueActive()</code></td><td><code>handler(job: Job)</code> - Job <code>job</code> آغاز شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueStalled()</code></td><td><code>@OnGlobalQueueStalled()</code></td><td><code>handler(job: Job)</code> - Job <code>job</code> به‌عنوان Stalled علامت‌گذاری شده است. برای Debug کردن Workerهایی که Crash می‌کنند یا Event Loop را متوقف می‌کنند کاربردی است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueProgress()</code></td><td><code>@OnGlobalQueueProgress()</code></td><td><code>handler(job: Job, progress: number)</code> - پیشرفت Job <code>job</code> به مقدار <code>progress</code> به‌روزرسانی شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueCompleted()</code></td><td><code>@OnGlobalQueueCompleted()</code></td><td><code>handler(job: Job, result: any)</code> - Job <code>job</code> با موفقیت و با نتیجهٔ <code>result</code> تکمیل شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueFailed()</code></td><td><code>@OnGlobalQueueFailed()</code></td><td><code>handler(job: Job, err: Error)</code> - Job <code>job</code> با دلیل <code>err</code> ناموفق شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueuePaused()</code></td><td><code>@OnGlobalQueuePaused()</code></td><td><code>handler()</code> - Queue به‌صورت موقت متوقف شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueResumed()</code></td><td><code>@OnGlobalQueueResumed()</code></td><td><code>handler()</code> - پردازش Queue از سر گرفته شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueCleaned()</code></td><td><code>@OnGlobalQueueCleaned()</code></td><td><code>handler(jobs: Job[], type: string)</code> - Jobهای قدیمی از Queue پاک‌سازی شده‌اند. <code>jobs</code> آرایه‌ای از Jobهای پاک‌سازی‌شده و <code>type</code> نوع Jobهای پاک‌سازی‌شده است.</td>
  </tr>
  <tr>
    <td><code>@OnQueueDrained()</code></td><td><code>@OnGlobalQueueDrained()</code></td><td><code>handler()</code> - هر زمان که Queue تمام Jobهای در انتظار را پردازش کرده باشد منتشر می‌شود (حتی اگر برخی Jobهای دارای تأخیر هنوز پردازش نشده باشند).</td>
  </tr>
  <tr>
    <td><code>@OnQueueRemoved()</code></td><td><code>@OnGlobalQueueRemoved()</code></td><td><code>handler(job: Job)</code> - Job <code>job</code> با موفقیت حذف شده است.</td>
  </tr>
</table>

هنگام گوش دادن به رویدادهای سراسری، امضای متد‌ها می‌تواند کمی با همتای محلی خود متفاوت باشد. به‌طور خاص، هر Handler که در نسخهٔ محلی شیء `job` دریافت می‌کند، در نسخهٔ سراسری به‌جای آن `jobId` (`number | string`) دریافت می‌کند. برای به دست آوردن ارجاع به شیء واقعی `job` در چنین حالتی، از متد `Queue#getJob()` استفاده کنید. این فراخوانی یک Promise برمی‌گرداند؛ بنابراین Handler را `async` تعریف کنید و Promise بازگشتی را await کنید. برای مثال:

```typescript
@OnGlobalQueueCompleted()
async onGlobalCompleted(jobId: number, result: any) {
  const job = await this.immediateQueue.getJob(jobId);
  console.log('(Global) on completed: job ', job.id, ' -> result: ', result);
}
```

> info **نکته** برای دسترسی به شیء `Queue` (برای فراخوانی `getJob()`)، باید آن را تزریق کنید. همچنین Queue باید در همان Module که آن را تزریق می‌کنید ثبت شده باشد.

علاوه بر Decoratorهای اختصاصی Listener رویداد، می‌توانید از Decorator عمومی `@OnQueueEvent()` در ترکیب با یکی از Enumهای `BullQueueEvents` یا `BullQueueGlobalEvents` استفاده کنید. برای اطلاعات بیشتر دربارهٔ رویدادها به [بخش Events در مرجع Bull](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#events) مراجعه کنید.

#### مدیریت Queue

Queueها یک API برای عملیات مدیریتی مانند توقف موقت و از سر گرفتن، و بازیابی تعداد Jobها در وضعیت‌های مختلف دارند. برای مشاهدهٔ API کامل به [بخش Queue در مرجع Bull](https://github.com/OptimalBits/bull/blob/master/REFERENCE.md#queue) مراجعه کنید. این متد‌ها را مستقیماً روی شیء `Queue` فراخوانی کنید، همان‌طور که در مثال‌های توقف موقت و از سر گرفتن در زیر نشان داده شده است.

یک Queue را با متد `pause()` به‌صورت موقت متوقف کنید. Queue متوقف‌شده تا زمانی که از سر گرفته نشود Jobهای جدید را پردازش نمی‌کند، اما پردازش Jobهایی که پیش‌تر شروع شده است تا پایان ادامه می‌یابد.

```typescript
await audioQueue.pause();
```

برای از سر گرفتن یک Queue متوقف‌شده، از متد `resume()` مطابق زیر استفاده کنید:

```typescript
await audioQueue.resume();
```

#### فرایندهای جداگانه

Handlerهای Job می‌توانند در یک فرایند جداگانه (ایجادشده با Fork) نیز اجرا شوند (بخش [Separate processes](https://github.com/OptimalBits/bull#separate-processes) را در مستندات Bull ببینید). این روش چند مزیت دارد:

- فرایند ایزوله است؛ بنابراین اگر Crash کند، Worker تحت تأثیر قرار نمی‌گیرد.
- می‌توانید کد Blocking را بدون تأثیر روی Queue اجرا کنید (Jobها دچار Stall نمی‌شوند).
- بهره‌گیری بهتر از پردازنده‌های چند‌هسته‌ای.
- اتصالات کمتر به Redis.

```ts
@@filename(app.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { join } from 'node:path';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'audio',
      processors: [join(import.meta.dirname, 'processor.js')],
    }),
  ],
})
export class AppModule {}
```

از آنجا که تابع شما در فرایندی اجرا می‌شود که با Fork ایجاد شده است، Dependency Injection (و IoC Container) در دسترس نیست. تابع Processor شما باید تمام نمونه‌های وابستگی‌های خارجی مورد نیاز خود را در بر داشته باشد یا بسازد.

```ts
@@filename(processor)
import { Job, DoneCallback } from 'bull';

export default function (job: Job, cb: DoneCallback) {
  console.log(`[${process.pid}] ${JSON.stringify(job.data)}`);
  cb(null, 'It works');
}
```

#### پیکربندی ناهمگام

ممکن است بخواهید گزینه‌های `bull` را به‌جای حالت Static، به‌صورت ناهمگام ارسال کنید. در این صورت، از متد `forRootAsync()` استفاده کنید که چند روش برای مدیریت پیکربندی ناهمگام فراهم می‌کند.

یک رویکرد، استفاده از تابع Factory است:

```typescript
BullModule.forRootAsync({
  useFactory: () => ({
    redis: {
      host: 'localhost',
      port: 6379,
    },
  }),
});
```

این Factory مانند هر [Provider ناهمگام](/fundamentals/async-providers) دیگری عمل می‌کند (برای مثال، می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند).

```typescript
BullModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    redis: {
      host: configService.get('QUEUE_HOST'),
      port: configService.get('QUEUE_PORT'),
    },
  }),
  inject: [ConfigService],
});
```

به‌جای آن، می‌توانید از Syntax مربوط به `useClass` استفاده کنید:

```typescript
BullModule.forRootAsync({
  useClass: BullConfigService,
});
```

ساختار بالا یک نمونه از `BullConfigService` درون `BullModule` ایجاد می‌کند و از آن برای ارائهٔ شیء گزینه‌ها با فراخوانی `createSharedConfiguration()` استفاده می‌کند. این بدان معناست که `BullConfigService` باید Interface `SharedBullConfigurationFactory` را مطابق زیر پیاده‌سازی کند:

```typescript
@Injectable()
class BullConfigService implements SharedBullConfigurationFactory {
  createSharedConfiguration(): BullRootModuleOptions {
    return {
      redis: {
        host: 'localhost',
        port: 6379,
      },
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider که از Module دیگری Import شده (به‌جای ساخت `BullConfigService` درون `BullModule`)، از Syntax مربوط به `useExisting` استفاده کنید.

```typescript
BullModule.forRootAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

این ساختار مشابه `useClass` عمل می‌کند با یک تفاوت اساسی: `BullModule` در Moduleهایی که Import شده‌اند جست‌وجو می‌کند تا به‌جای ساخت یک نمونهٔ جدید، از `ConfigService` موجود دوباره استفاده کند.

به‌طور مشابه، برای ارسال ناهمگام گزینه‌های Queue از متد `registerQueueAsync()` استفاده کنید. ویژگی `name` را بیرون از تابع Factory مشخص کنید.

```typescript
BullModule.registerQueueAsync({
  name: 'audio',
  useFactory: () => ({
    redis: {
      host: 'localhost',
      port: 6379,
    },
  }),
});
```

#### مثال

یک مثال عملی در [نمونهٔ 26-queues](https://github.com/nestjs/nest/tree/master/sample/26-queues) موجود است.
