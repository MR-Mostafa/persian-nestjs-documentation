### زمان‌بندی وظایف

زمان‌بندی وظایف به شما امکان می‌دهد کد دلخواه (متد‌ها یا توابع) را در یک تاریخ و ساعت مشخص، در بازه‌های تکرارشونده، یا یک بار پس از تأخیر معین اجرا کنید. در دنیای Linux، این کار اغلب در سطح سیستم‌عامل توسط ابزارهایی مانند [cron](https://en.wikipedia.org/wiki/Cron) انجام می‌شود. برای برنامه‌های Node.js نیز چند پکیج وجود دارد که عملکردی مشابه cron را شبیه‌سازی می‌کنند. Nest پکیج `@nestjs/schedule` را ارائه می‌دهد که با پکیج محبوب [cron](https://github.com/kelektiv/node-cron) در Node.js یکپارچه شده است. این فصل به معرفی پکیج `@nestjs/schedule` می‌پردازد.

#### نصب

برای شروع استفاده از آن، وابستگی‌های مورد نیاز را نصب کنید.

```bash
$ npm install --save @nestjs/schedule
```

برای فعال کردن زمان‌بندی Jobها، `ScheduleModule` را در Module ریشهٔ `AppModule` Import کنید و Static متد `forRoot()` را مطابق زیر فراخوانی کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ScheduleModule.forRoot()
  ],
})
export class AppModule {}
```

فراخوانی `forRoot()`، Scheduler را مقداردهی اولیه می‌کند و تمام <a href="/application/task-scheduling#declarative-cron-jobs">Cron Jobها</a>، <a href="/application/task-scheduling#declarative-timeouts">Timeoutها</a> و <a href="/application/task-scheduling#declarative-intervals">Intervalهای</a> Declarative موجود در برنامه را ثبت می‌کند. Jobهای زمان‌بندی‌شده در Lifecycle Hook `onApplicationBootstrap` آغاز می‌شوند و این تضمین می‌کند که تمام Moduleها بارگذاری شده‌اند و Jobهای زمان‌بندی‌شدهٔ خود را تعریف کرده‌اند.

> warning **هشدار** متد `forRoot()` را فقط در یک Module فراخوانی کنید. هر Import اضافی تمام Handlerهای `@Cron()`، `@Interval()` و `@Timeout()` موجود در برنامه را دوباره ثبت می‌کند؛ بنابراین Import کردن آن در سه Module باعث می‌شود هر Job سه بار اجرا شود.

#### Cron Jobهای Declarative

یک Cron Job اجرای خودکار یک تابع دلخواه (فراخوانی متد) را زمان‌بندی می‌کند. Cron Jobها می‌توانند به دو شکل اجرا شوند:

- یک بار، در یک تاریخ و ساعت مشخص.
- به‌صورت تکرارشونده. Jobهای تکرارشونده می‌توانند در یک لحظهٔ مشخص درون یک بازهٔ معین اجرا شوند (برای مثال، یک بار در ساعت، یک بار در هفته، یا هر 5 دقیقه یک بار).

برای تعریف یک Cron Job، Decorator `@Cron()` را مطابق زیر روی یک متد قرار دهید که حاوی کد مورد نظر برای اجراست:

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  @Cron('45 * * * * *')
  handleCron() {
    this.logger.debug('Called when the current second is 45');
  }
}
```

در این مثال، متد `handleCron()` هر بار که ثانیهٔ فعلی برابر `45` باشد فراخوانی می‌شود. به عبارت دیگر، این متد یک بار در هر دقیقه، در ثانیهٔ 45 اجرا می‌شود.

Decorator `@Cron()` از [الگوهای استاندارد Cron](https://man7.org/linux/man-pages/man5/crontab.5.html) زیر پشتیبانی می‌کند:

- ستاره (برای مثال، `*`)
- بازه‌ها و فهرست‌ها (برای مثال، `1-3,5`)
- گام‌ها (برای مثال، `*/2`)

در مثال بالا، رشتهٔ `45 * * * * *` را به Decorator ارسال کردیم. راهنمای زیر نشان می‌دهد هر جایگاه در رشتهٔ الگوی Cron چگونه تفسیر می‌شود:

<pre class="language-javascript"><code class="language-javascript">
* * * * * *
| | | | | |
| | | | | day of week
| | | | months
| | | day of month
| | hours
| minutes
seconds (optional)
</code></pre>

چند نمونه از الگوهای Cron عبارت‌اند از:

<table>
  <tbody>
    <tr>
      <td><code>* * * * * *</code></td>
      <td>هر ثانیه</td>
    </tr>
    <tr>
      <td><code>45 * * * * *</code></td>
      <td>هر دقیقه، در ثانیهٔ 45</td>
    </tr>
    <tr>
      <td><code>0 10 * * * *</code></td>
      <td>هر ساعت، در ابتدای دقیقهٔ 10</td>
    </tr>
    <tr>
      <td><code>0 */30 9-17 * * *</code></td>
      <td>هر 30 دقیقه، از ساعت 9 صبح تا 5 عصر</td>
    </tr>
   <tr>
      <td><code>0 30 11 * * 1-5</code></td>
      <td>دوشنبه تا جمعه، ساعت 11:30 صبح</td>
    </tr>
  </tbody>
</table>

پکیج `@nestjs/schedule` یک Enum به نام `CronExpression` با الگوهای پرکاربرد Cron ارائه می‌دهد. می‌توانید مطابق زیر از این Enum استفاده کنید:

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  @Cron(CronExpression.EVERY_30_SECONDS)
  handleCron() {
    this.logger.debug('Called every 30 seconds');
  }
}
```

در این مثال، متد `handleCron()` هر `30` ثانیه یک بار فراخوانی می‌شود. هر متد که با `@Cron()` علامت‌گذاری شده باشد، به‌صورت خودکار درون یک بلوک `try-catch` قرار می‌گیرد؛ بنابراین در صورت بروز Exception، خطا در Console ثبت می‌شود.

به‌جای آن، می‌توانید یک شیء `Date` از JavaScript به Decorator `@Cron()` ارسال کنید. این کار باعث می‌شود Job دقیقاً یک بار، در تاریخ مشخص‌شده اجرا شود.

> info **نکته** برای زمان‌بندی Jobها نسبت به تاریخ فعلی، از محاسبات تاریخ در JavaScript استفاده کنید. برای مثال، `@Cron(new Date(Date.now() + 10 * 1000))` یک Job را طوری زمان‌بندی می‌کند که 10 ثانیه پس از شروع برنامه اجرا شود.

همچنین می‌توانید گزینه‌های اضافی را به‌عنوان پارامتر دوم به Decorator `@Cron()` ارسال کنید.

<table>
  <tbody>
    <tr>
      <td><code>name</code></td>
      <td>
        به شما امکان می‌دهد پس از تعریف یک Cron Job به آن دسترسی داشته باشید و آن را کنترل کنید.
      </td>
    </tr>
    <tr>
      <td><code>timeZone</code></td>
      <td>
        منطقهٔ زمانی اجرا را مشخص می‌کند. این گزینه زمان واقعی اجرا را نسبت به منطقهٔ زمانی شما تنظیم می‌کند. اگر منطقهٔ زمانی نامعتبر باشد، خطایی پرتاب می‌شود. تمام مناطق زمانی موجود را می‌توانید در وب‌سایت <a href="http://momentjs.com/timezone/">Moment Timezone</a> بررسی کنید.
      </td>
    </tr>
    <tr>
      <td><code>utcOffset</code></td>
      <td>
        به‌جای استفاده از گزینهٔ <code>timeZone</code>، مقدار Offset منطقهٔ زمانی شما را مشخص می‌کند. آن را با <code>timeZone</code> ترکیب نکنید.
      </td>
    </tr>
    <tr>
      <td><code>waitForCompletion</code></td>
      <td>
        اگر <code>true</code> باشد، تا زمانی که Callback فعلی <code>onTick</code> به پایان نرسد، هیچ نمونهٔ دیگری از Cron Job اجرا نمی‌شود. هر اجرای زمان‌بندی‌شدهٔ جدیدی که در حین اجرای Cron Job فعلی رخ دهد، به‌طور کامل نادیده گرفته می‌شود.
      </td>
    </tr>
    <tr>
      <td><code>disabled</code></td>
      <td>
        اگر <code>true</code> باشد، Job اصلاً اجرا نمی‌شود (پیش‌فرض <code>false</code> است).
      </td>
    </tr>
  </tbody>
</table>

```typescript
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class NotificationService {
  @Cron('* * 0 * * *', {
    name: 'notifications',
    timeZone: 'Europe/Paris',
  })
  triggerNotifications() {}
}
```

با استفاده از <a href="/application/task-scheduling#dynamic-schedule-module-api">API پویا</a> می‌توانید پس از تعریف یک Cron Job به آن دسترسی داشته باشید و آن را کنترل کنید، یا یک Cron Job را به‌صورت پویا ایجاد کنید (به‌طوری که الگوی Cron آن در Runtime تعیین شود). برای دسترسی به یک Cron Job Declarative از طریق API، باید با ارسال ویژگی `name` در شیء گزینه‌ها (آرگومان دوم اختیاری Decorator)، نامی به Job اختصاص دهید.

#### Intervalهای Declarative

برای مشخص کردن اینکه یک متد باید در یک بازهٔ مشخص (تکرارشونده) اجرا شود، Decorator `@Interval()` را پیش از تعریف متد قرار دهید. مقدار بازه را به‌صورت عددی بر حسب میلی‌ثانیه مطابق زیر به Decorator ارسال کنید:

```typescript
@Interval(10000)
handleInterval() {
  this.logger.debug('Called every 10 seconds');
}
```

> info **نکته** این سازوکار در لایهٔ زیرین از تابع `setInterval()` در JavaScript استفاده می‌کند. همچنین می‌توانید برای زمان‌بندی Jobهای تکرارشونده از یک Cron Job استفاده کنید.

برای کنترل Interval Declarative خود از بیرون کلاس تعریف‌کننده از طریق <a href="/application/task-scheduling#dynamic-schedule-module-api">API پویا</a>، با ساختار زیر نامی به Interval اختصاص دهید:

```typescript
@Interval('notifications', 2500)
handleInterval() {}
```

هر متد که با `@Interval()` علامت‌گذاری شده باشد، به‌صورت خودکار درون یک بلوک `try-catch` قرار می‌گیرد؛ بنابراین در صورت بروز Exception، خطا در Console ثبت می‌شود.

<a href="/application/task-scheduling#dynamic-intervals">API پویا</a> همچنین امکان **ایجاد** Intervalهای پویا (که ویژگی‌های آن‌ها در Runtime تعیین می‌شود) و **فهرست کردن و حذف** آن‌ها را فراهم می‌کند.

<app-banner-enterprise></app-banner-enterprise>

#### Timeoutهای Declarative

برای مشخص کردن اینکه یک متد باید یک بار پس از یک تأخیر مشخص اجرا شود، Decorator `@Timeout()` را پیش از تعریف متد قرار دهید. فاصلهٔ زمانی از شروع برنامه را (بر حسب میلی‌ثانیه) مطابق زیر به Decorator ارسال کنید:

```typescript
@Timeout(5000)
handleTimeout() {
  this.logger.debug('Called once after 5 seconds');
}
```

> info **نکته** این سازوکار در لایهٔ زیرین از تابع `setTimeout()` در JavaScript استفاده می‌کند.

هر متد که با `@Timeout()` علامت‌گذاری شده باشد، به‌صورت خودکار درون یک بلوک `try-catch` قرار می‌گیرد؛ بنابراین در صورت بروز Exception، خطا در Console ثبت می‌شود.

برای کنترل Timeout Declarative خود از بیرون کلاس تعریف‌کننده از طریق <a href="/application/task-scheduling#dynamic-schedule-module-api">API پویا</a>، با ساختار زیر نامی به Timeout اختصاص دهید:

```typescript
@Timeout('notifications', 2500)
handleTimeout() {}
```

<a href="/application/task-scheduling#dynamic-timeouts">API پویا</a> همچنین امکان **ایجاد** Timeoutهای پویا (که ویژگی‌های آن‌ها در Runtime تعیین می‌شود) و **فهرست کردن و حذف** آن‌ها را فراهم می‌کند.

#### API پویای Module زمان‌بندی

Module `@nestjs/schedule` یک API پویا برای مدیریت <a href="/application/task-scheduling#declarative-cron-jobs">Cron Jobها</a>، <a href="/application/task-scheduling#declarative-timeouts">Timeoutها</a> و <a href="/application/task-scheduling#declarative-intervals">Intervalهای</a> Declarative فراهم می‌کند. این API همچنین به شما امکان می‌دهد Cron Jobها، Timeoutها و Intervalهای **پویا** ایجاد و مدیریت کنید که ویژگی‌های آن‌ها در Runtime تعریف می‌شود.

#### Cron Jobهای پویا

با استفاده از API مربوط به `SchedulerRegistry` می‌توانید از هر جای کد بر اساس نام به یک نمونهٔ `CronJob` دسترسی پیدا کنید. ابتدا `SchedulerRegistry` را به‌شکل استاندارد از طریق Constructor تزریق کنید:

```typescript
constructor(private schedulerRegistry: SchedulerRegistry) {}
```

> info **نکته** `SchedulerRegistry` را از پکیج `@nestjs/schedule` Import کنید.

سپس در یک کلاس از آن استفاده کنید. فرض کنید یک Cron Job با تعریف زیر ساخته شده است:

```typescript
@Cron('* * 8 * * *', {
  name: 'notifications',
})
triggerNotifications() {}
```

به شکل زیر به این Job دسترسی پیدا کنید:

```typescript
const job = this.schedulerRegistry.getCronJob('notifications');

job.stop();
console.log(job.lastDate());
```

متد `getCronJob()`، Cron Job نام‌گذاری‌شده را برمی‌گرداند. شیء بازگشتی `CronJob` دارای متد‌های زیر است:

- `stop()` - یک Job زمان‌بندی‌شده برای اجرا را متوقف می‌کند.
- `start()` - Job متوقف‌شده را دوباره راه‌اندازی می‌کند.
- `setTime(time: CronTime)` - زمان‌بندی را به‌روزرسانی می‌کند و تنها در صورتی Job را دوباره راه‌اندازی می‌کند که از پیش در حال اجرا بوده باشد. اگر Job متوقف بوده است، برای اجرای آن با زمان‌بندی جدید `start()` را فراخوانی کنید.
- `lastDate()` - زمان آخرین اجرای Job را در قالب یک شیء `Date` در JavaScript برمی‌گرداند. اگر Job هنوز اجرا نشده باشد، `null` برمی‌گرداند.
- `nextDate()` - نمایشی از نوع `DateTime` برای تاریخی که اجرای بعدی Job در آن زمان‌بندی شده است، برمی‌گرداند.
- `nextDates(count: number)` - آرایه‌ای با `count` عضو از نوع `DateTime` برمی‌گرداند که زمان‌های بعدی اجرای Job را نشان می‌دهند. مقدار پیش‌فرض `count` برابر 0 است و در این حالت متد آرایه‌ای خالی برمی‌گرداند.

> info **نکته** برای تبدیل یک شیء `DateTime` (از نوع [Luxon](https://moment.github.io/luxon/)) به معادل `Date` در JavaScript، متد `toJSDate()` را روی آن فراخوانی کنید.

با استفاده از متد `SchedulerRegistry#addCronJob` مطابق زیر یک Cron Job جدید به‌صورت پویا **ایجاد** کنید:

```typescript
addCronJob(name: string, seconds: string) {
  const job = new CronJob(`${seconds} * * * * *`, () => {
    this.logger.warn(`time (${seconds}) for job ${name} to run!`);
  });

  this.schedulerRegistry.addCronJob(name, job);
  job.start();

  this.logger.warn(
    `job ${name} added for each minute at ${seconds} seconds!`,
  );
}
```

این کد از کلاس `CronJob` در پکیج `cron` برای ایجاد Cron Job استفاده می‌کند. Constructor مربوط به کلاس `CronJob`، مانند <a href="/application/task-scheduling#declarative-cron-jobs">Decorator</a> `@Cron()`، یک الگوی Cron را به‌عنوان آرگومان اول می‌پذیرد. آرگومان دوم یک Callback است که هنگام فعال شدن Timer مربوط به Cron اجرا می‌شود. متد `SchedulerRegistry#addCronJob` دو آرگومان می‌گیرد: نامی برای `CronJob` و خود شیء `CronJob`.

> warning **هشدار** فراموش نکنید که پیش از دسترسی به `SchedulerRegistry`، آن را تزریق کنید. `CronJob` را از پکیج `cron` Import کنید.

با استفاده از متد `SchedulerRegistry#deleteCronJob` مطابق زیر یک Cron Job نام‌گذاری‌شده را **حذف** کنید:

```typescript
deleteCron(name: string) {
  this.schedulerRegistry.deleteCronJob(name);
  this.logger.warn(`job ${name} deleted!`);
}
```

با استفاده از متد `SchedulerRegistry#getCronJobs` مطابق زیر تمام Cron Jobها را **فهرست** کنید:

```typescript
getCrons() {
  const jobs = this.schedulerRegistry.getCronJobs();
  jobs.forEach((value, key, map) => {
    let next;
    try {
      next = value.nextDate().toJSDate();
    } catch (e) {
      next = 'error: next fire date is in the past!';
    }
    this.logger.log(`job: ${key} -> next: ${next}`);
  });
}
```

متد `getCronJobs()` یک `Map` برمی‌گرداند. این کد روی Map پیمایش می‌کند و متد `nextDate()` هر `CronJob` را فراخوانی می‌کند. در API مربوط به `CronJob`، اگر Job قبلاً اجرا شده باشد و تاریخ اجرای بعدی نداشته باشد، `nextDate()` یک Exception پرتاب می‌کند.

#### Intervalهای پویا

با متد `SchedulerRegistry#getInterval` ارجاعی به یک Interval دریافت کنید. مانند بخش بالا، `SchedulerRegistry` را به‌شکل استاندارد از طریق Constructor تزریق کنید:

```typescript
constructor(private schedulerRegistry: SchedulerRegistry) {}
```

سپس مطابق زیر از آن استفاده کنید:

```typescript
const interval = this.schedulerRegistry.getInterval('notifications');
clearInterval(interval);
```

با استفاده از متد `SchedulerRegistry#addInterval` مطابق زیر یک Interval جدید به‌صورت پویا **ایجاد** کنید:

```typescript
addInterval(name: string, milliseconds: number) {
  const callback = () => {
    this.logger.warn(`Interval ${name} executing at time (${milliseconds})!`);
  };

  const interval = setInterval(callback, milliseconds);
  this.schedulerRegistry.addInterval(name, interval);
}
```

این کد یک Interval استاندارد JavaScript ایجاد می‌کند و سپس آن را به متد `SchedulerRegistry#addInterval` ارسال می‌کند.
این متد دو آرگومان می‌گیرد: نامی برای Interval و خود Interval.

با استفاده از متد `SchedulerRegistry#deleteInterval` مطابق زیر یک Interval نام‌گذاری‌شده را **حذف** کنید:

```typescript
deleteInterval(name: string) {
  this.schedulerRegistry.deleteInterval(name);
  this.logger.warn(`Interval ${name} deleted!`);
}
```

با استفاده از متد `SchedulerRegistry#getIntervals` مطابق زیر نام تمام Intervalها را **فهرست** کنید:

```typescript
getIntervals() {
  const intervals = this.schedulerRegistry.getIntervals();
  intervals.forEach(key => this.logger.log(`Interval: ${key}`));
}
```

#### Timeoutهای پویا

با متد `SchedulerRegistry#getTimeout` ارجاعی به یک Timeout دریافت کنید. مانند بخش بالا، `SchedulerRegistry` را به‌شکل استاندارد از طریق Constructor تزریق کنید:

```typescript
constructor(private readonly schedulerRegistry: SchedulerRegistry) {}
```

سپس مطابق زیر از آن استفاده کنید:

```typescript
const timeout = this.schedulerRegistry.getTimeout('notifications');
clearTimeout(timeout);
```

با استفاده از متد `SchedulerRegistry#addTimeout` مطابق زیر یک Timeout جدید به‌صورت پویا **ایجاد** کنید:

```typescript
addTimeout(name: string, milliseconds: number) {
  const callback = () => {
    this.logger.warn(`Timeout ${name} executing after (${milliseconds})!`);
  };

  const timeout = setTimeout(callback, milliseconds);
  this.schedulerRegistry.addTimeout(name, timeout);
}
```

این کد یک Timeout استاندارد JavaScript ایجاد می‌کند و سپس آن را به متد `SchedulerRegistry#addTimeout` ارسال می‌کند.
این متد دو آرگومان می‌گیرد: نامی برای Timeout و خود Timeout.

با استفاده از متد `SchedulerRegistry#deleteTimeout` مطابق زیر یک Timeout نام‌گذاری‌شده را **حذف** کنید:

```typescript
deleteTimeout(name: string) {
  this.schedulerRegistry.deleteTimeout(name);
  this.logger.warn(`Timeout ${name} deleted!`);
}
```

با استفاده از متد `SchedulerRegistry#getTimeouts` مطابق زیر نام تمام Timeoutها را **فهرست** کنید:

```typescript
getTimeouts() {
  const timeouts = this.schedulerRegistry.getTimeouts();
  timeouts.forEach(key => this.logger.log(`Timeout: ${key}`));
}
```

#### اجرا روی چند نمونه

Scheduler هر Job را در تمام فرایندهای برنامهٔ شما اجرا می‌کند. با وجود سه نمونه پشت یک Load Balancer، یک Job زمان‌بندی‌شده با `@Cron('0 2 * * *')` هر شب سه بار اجرا می‌شود: سه خروجی فاکتور، سه دسته ایمیل یادآوری.

برای اجرای یک Job فقط روی یک نمونه در هر Tick، Decorator `@OnOneInstance()` از [`@nestjs/locks`](/reliability/locks) را کنار Decorator `@Cron()`، `@Interval()` یا `@Timeout()` آن اضافه کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { OnOneInstance } from '@nestjs/locks';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class InvoicesJob {
  @Cron('0 2 * * *')
  @OnOneInstance({ key: 'invoices:nightly-export' })
  async exportInvoices() {
    // ...
  }
}
```

نمونه‌ها از طریق یک Lock Store مشترک، مانند Database PostgreSQL یا Redis شما، هماهنگ می‌شوند. اولین نمونه‌ای که Job را اجرا می‌کند، یک Lease روی آن می‌گیرد و تا زمانی که فعال است آن را تمدید می‌کند، و سایر نمونه‌ها به‌جای قرار دادن Tickهای خود در Queue، آن‌ها را رد می‌کنند. اگر مالک متوقف شود، نمونهٔ دیگری در Tick بعدی مسئولیت Job را بر عهده می‌گیرد. هر Job که ممکن است اجرای آن بیشتر از بازهٔ خود طول بکشد، از `@WithoutOverlapping()` نیز استفاده می‌کند تا در حالی که اجرای قبلی هنوز ادامه دارد، هر Tick جدید را رد کند. فصل [Distributed Lockها](/reliability/locks) نحوهٔ ثبت Module و Store را نشان می‌دهد.

#### اطمینان از اجرای واقعی یک Cron Job

یک Job زمان‌بندی‌شده که خطا پرتاب می‌کند، مشکلی است که از آن باخبر خواهید شد. اما یک Job زمان‌بندی‌شده که بی‌سروصدا *دیگر زمان‌بندی نمی‌شود* (فرایند Crash کرده، Container از زمان‌بندی خارج شده، یا در یک Deployment عبارت `@Cron()` با غلط املایی منتشر شده است) مشکلی است که تا زمانی که نبود گزارش تولیدی آن مشخص نشود، کسی از آن باخبر نمی‌شود.

پایش Cron دقیقاً برای همین نوع خرابی به وجود آمده است و [NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') بدون نیاز به Service Ping شخص ثالث یا Heartbeat URL که Job هنگام خروج فراخوانی کند، آن را پوشش می‌دهد. اجراهای زمان‌بندی‌شده در کنار Queue Consumerها به‌عنوان **Job** گزارش می‌شوند و هر یک شامل مدت‌زمان، نتیجه و دلیل شکست است. یک قاعدهٔ هشدار **Job Silence** زمانی فعال می‌شود که یک Job نام‌گذاری‌شده در مهلتی که تعیین کرده‌اید (از 2 دقیقه تا 7 روز) گزارشی ارسال نکرده باشد: *«اگر `daily-invoices` در 26 ساعت گذشته گزارشی ارسال نکرده است، به من هشدار بده»*.

دو نکته باعث می‌شود این قابلیت به‌جای ایجاد نویز، واقعاً کاربردی باشد. یک Scope که هرگز هیچ گزارشی ارسال نکرده است، هشدار نمی‌دهد؛ بنابراین می‌توانید قاعده را پیش از انتشار Job اضافه کنید بدون اینکه برای چیزی که هنوز یکپارچه نشده هشدار بگیرید. همچنین قواعد دارای برنامهٔ بی‌صدا کردن دوره‌ای هستند تا یک Job که به‌طور طبیعی در آخر هفته اجرا نمی‌شود، روز شنبه کسی را بیدار نکند.

هر Handler که نیاز دارد پیشرفت خود را گزارش دهد می‌تواند `TracerService` را تزریق کند و از درون اجرا، Spanها یا Metricهای سفارشی ثبت کند. Metricها به‌طور خاص به یک Trace وابسته نیستند؛ بنابراین می‌توان آن‌ها را هم از درون Cron Jobها و هم از Lifecycle Hookها گزارش کرد. برای این موضوع بخش [Manual Instrumentation](/observability/manual-instrumentation) و برای راه‌اندازی فصل [مشاهده‌پذیری](/observability/overview) را ببینید.

#### مثال

یک مثال عملی در [نمونهٔ 27-scheduling](https://github.com/nestjs/nest/tree/master/sample/27-scheduling) موجود است.
