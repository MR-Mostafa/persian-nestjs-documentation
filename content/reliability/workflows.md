### Workflowهای پایدار

`@nestjs/workflows` فرایندهایی را که روزها طول می‌کشند (مانند تکمیل یک سفارش) به‌صورت یک متد `async` واحد اجرا می‌کند که Stepهای آن در پایگاه‌دادهٔ شما ذخیره می‌شوند و پس از راه‌اندازی مجدد هم حفظ می‌شوند.

برخی فرایندهای کسب‌وکار روزها زمان می‌برند و چند سامانه را در بر می‌گیرند. در یک فروشگاه آنلاین غذا و لوازم گربه، تکمیل سفارش این مراحل را دارد:

1. برداشت وجه از کارت مشتری از طریق ارائه‌دهندهٔ پرداخت.
2. رزرو اقلام در انبار.
3. انتظار تا 3 روز برای دریافت Webhook مربوط به `shipment.delivered` از شرکت حمل‌ونقل.
4. بازگرداندن وجه و آزاد کردن موجودی در صورتی که Webhook هرگز نرسد یا شرکت حمل‌ونقل بسته را برگرداند. در غیر این صورت، 7 روز انتظار و سپس درخواست ثبت نظر از مشتری.

این فرایند باید پس از Deploy یا Crash هم ادامه پیدا کند، دقیقاً یک بار وجه را برداشت کند، در صورت شکست، اثر کارهای انجام‌شده را خنثی کند و به تیم پشتیبانی بگوید هر سفارش در چه مرحله‌ای است. با `@nestjs/workflows` آن را به‌صورت یک متد `async` روی یک کلاس قابل‌تزریق می‌نویسید. هر اثر جانبی در یک **Step** ثبت‌شده در Journal اجرا می‌شود. پس از راه‌اندازی مجدد، متد دوباره از ابتدا اجرا می‌شود و Stepهای تکمیل‌شده به‌جای اجرای دوباره، نتایج ثبت‌شدهٔ خود را برمی‌گردانند. در طول Wait و Sleep، نمونه به حالت تعلیق درمی‌آید و در پایگاه‌دادهٔ خودتان ذخیره می‌شود. در زمان سررسید، هر Process روی هر Host می‌تواند اجرای آن را از سر بگیرد. نیازی به اجرای Workflow Server جداگانه ندارید.

#### Workflowها، Queueها یا Sagaها؟

Nest از پیش دو ابزار برای کارهایی که بعداً انجام می‌شوند دارد و هر کدام همچنان انتخاب درست برای کار خود هستند:

- **[BullMQ](/application/queues#bullmq-installation)** در هر نوبت یک واحد کار پس‌زمینه را اجرا می‌کند (مانند ارسال ایمیل یا تبدیل قالب ویدیو)، با محدودیت هم‌زمانی، Rate Limit، اولویت و Jobهای دارای تأخیر یا تکرارشونده. برای فرایندی که فقط یک کار را با تأخیر انجام می‌دهد («اگر سفارش ظرف یک ساعت پرداخت نشد، آن را لغو کن»)، یک Job با تأخیر و یک ستون وضعیت کافی است.
- **[CQRS Sagaها](/recipes/cqrs#sagas)** رویدادها را درون یک Process به Command تبدیل می‌کنند. این‌ها برای واکنش‌هایی مناسب هستند که از دست رفتن وضعیت در حال اجرا هنگام راه‌اندازی مجدد در آن‌ها قابل‌پذیرش است. در جاهایی که این‌طور نیست، همان رویدادها می‌توانند Workflowها را آغاز کنند و به آن‌ها Signal بفرستند: بخش [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) را ببینید.
- **Workflowها** برای فرایندی با چند Step مناسب هستند که ساعت‌ها یا روزها منتظر Timerها یا رویدادهای بیرونی می‌ماند، باید در برابر راه‌اندازی‌های مجدد و Deployها پایدار بماند و هنگام شکست یا لغو، اثر Stepهای تکمیل‌شدهٔ خود را خنثی کند. این‌ها محدودیت هم‌زمانی، Rate Limit، اولویت و Scheduleهای اختصاصی خود را دارند و یک Step همچنان می‌تواند کارهای سنگین را به یک Queue در BullMQ بسپارد.

هر نمونهٔ Workflow یک ردیف در پایگاه‌دادهٔ برنامهٔ شماست، بنابراین شروع کردن آن می‌تواند بخشی از همان Transaction باشد که سفارش را ذخیره می‌کند: Transaction را به‌عنوان گزینهٔ `transaction` به `start()` ارسال کنید. سفارش و Workflow تکمیل آن با هم Commit می‌شوند یا اصلاً Commit نمی‌شوند. یک Job Queue از طریق اتصال اختصاصی خود (Redis یا Pool اختصاصی PostgreSQL در BullMQ) می‌نویسد، بنابراین ذخیرهٔ سفارش و افزودن Job آن به صف، دو عملیات نوشتن جداگانه‌اند و اگر برنامه در فاصلهٔ میان آن‌ها از کار بیفتد، یکی از آن‌ها از دست می‌رود. همین موضوع دربارهٔ Signalها نیز صادق است: یک Webhook می‌تواند سفارش را به‌روزرسانی کند و Workflow آن را در یک Transaction بیدار کند.

در ادامه می‌بینید Queueها و Sagaها در چه مواردی کافی نیستند: کدی که پس از یک انتظار پایدار ادامه می‌یابد ([درخواست ثبت نظر پس از یک هفته انتظار](/reliability/workflows#درخواست-ثبت-نظر-پس-از-یک-هفته-انتظار))، رقابت بین وقوع یک رویداد و پایان مهلت ([انتظار برای Webhook تحویل](/reliability/workflows#انتظار-برای-webhook-تحویل)) و سازوکار Compensation که پس از Crash نیز به کار خود ادامه می‌دهد ([امکان لغو سفارش برای تیم پشتیبانی](/reliability/workflows#امکان-لغو-سفارش-برای-تیم-پشتیبانی)).

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/workflows
```

در این آموزش، Workflowها را با Store خود پکیج در PostgreSQL نگه می‌داریم و از Drizzle استفاده می‌کنیم که از طریق [`@nestjs/drizzle`](/data/drizzle) ثبت شده است. بخش [نگهداری Workflowها در پایگاه‌داده](/reliability/workflows#نگهداری-workflowها-در-پایگاهداده) این Store را با TypeORM و همچنین MySQL Store خود پکیج نشان می‌دهد. Testهای این صفحه از [PGlite](https://pglite.dev) استفاده می‌کنند، بنابراین نیازی به Server ندارند.

سفارش‌ها در جدول اختصاصی برنامهٔ نمونه یعنی `orders` نگهداری می‌شوند. این آموزش از جایگزین‌های درون‌حافظه‌ای برای SDK ارائه‌دهندهٔ پرداخت (`PaymentProviderClient`)، جدول موجودی (`InventoryService`) و سرویس‌دهندهٔ ایمیل (`MailService`) استفاده می‌کند. مانند سامانه‌های واقعی، این جایگزین‌ها نیز با استفاده از Idempotency Key از پردازش تکراری Requestها جلوگیری می‌کنند. ساختار سفارش‌ها به این شکل است:

```typescript
@@filename(orders/order)
export interface OrderItem {
  productId: string;
  quantity: number;
  /** Unit price in cents. */
  price: number;
}

/** How the carrier ships it. Express orders are fulfilled first. */
export type Shipping = 'standard' | 'express';

export type OrderStatus = 'placed' | 'delivered' | 'returned' | 'cancelled';

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  shipping: Shipping;
  /** In cents. */
  total: number;
  status: OrderStatus;
}

export class PlaceOrderDto {
  userId: string;
  items: OrderItem[];
  /** Default 'standard'. */
  shipping?: Shipping;
}

export interface FulfilmentResult {
  chargeId: string;
  trackingNumber: string;
}
```

##### ثبت Module

`WorkflowsModule` را یک بار در Root Module، در کنار [`DrizzleModule`](/data/drizzle) (که پایگاه‌دادهٔ Drizzle تزریق‌شده توسط `@InjectDrizzle()` را ثبت می‌کند) Import کنید. کلاس‌های Workflow همان Providerهای عادی هستند، بنابراین در `providers` کنار Serviceهایی قرار می‌گیرند که تزریق می‌کنند. در اینجا نسخهٔ نهایی Module را می‌بینید: Workflowها و Controllerهایی که فهرست می‌کند در بخش‌های بعدی نوشته می‌شوند و نخستین Provider، PostgreSQL Store خود پکیج است که در بخش [نگهداری Workflowها در پایگاه‌داده](/reliability/workflows#نگهداری-workflowها-در-پایگاهداده) توضیح داده می‌شود.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { WorkflowsModule, WorkflowStorage } from '@nestjs/workflows';
import { fromDrizzle, PostgresWorkflowStore } from '@nestjs/workflows/postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Database } from './database/drizzle.js';
import * as schema from './database/schema.js';
import { InventoryService } from './inventory/inventory.service.js';
import { InvoiceBatchWorkflow } from './invoices/invoice-batch.workflow.js';
import { InvoicesController } from './invoices/invoices.controller.js';
import { InvoicesService } from './invoices/invoices.service.js';
import { MailService } from './mail/mail.service.js';
import { OrderFulfilmentWorkflow } from './orders/order-fulfilment.workflow.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';
import { PaymentProviderClient } from './payments/payment-provider.client.js';
import { PaymentsService } from './payments/payments.service.js';
import { CarrierWebhookController } from './shipping/carrier-webhook.controller.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // Drizzle on PostgreSQL: a pg pool on DATABASE_URL, closed after the worker handed its instances back
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    WorkflowsModule.forRoot({
      worker: {
        concurrency: 10, // instances this process executes at once
        leaseDuration: '30s', // how long a crashed process keeps its instances
        shutdownTimeout: '10s', // how long a deploy waits for running steps
      },
    }),
  ],
  controllers: [OrdersController, CarrierWebhookController, InvoicesController],
  providers: [
    {
      // Instances and journals in your database, in a schema of their own (nest_workflows)
      provide: PostgresWorkflowStore,
      inject: [getDrizzleToken(), WorkflowStorage],
      useFactory: (db: Database, workflowStorage: WorkflowStorage) =>
        new PostgresWorkflowStore({ executor: fromDrizzle(db) }, workflowStorage),
    },
    OrdersService,
    PaymentProviderClient,
    PaymentsService,
    InventoryService,
    MailService,
    InvoicesService,
    OrderFulfilmentWorkflow,
    InvoiceBatchWorkflow,
  ],
})
export class AppModule {}
```

> info **نکته** این آموزش برای کوتاه ماندن، `process.env` را مستقیماً می‌خواند. در یک برنامهٔ واقعی، Environment Variableها را از طریق [`@nestjs/config`](/application/configuration) با یک Schema اعتبارسنجی بارگذاری کنید تا نبود `DATABASE_URL` برنامه را هنگام راه‌اندازی متوقف کند، و آن را در Factory از `ConfigService` بخوانید.

همهٔ گزینه‌ها اختیاری هستند: `WorkflowsModule.forRoot()` به همین شکل کار می‌کند. برای خواندن آن‌ها از `ConfigService`، از `forRootAsync()` با یک Factory یا یک کلاس در `useClass` که `WorkflowsOptionsFactory` و متد `createWorkflowsOptions()` آن را پیاده‌سازی می‌کند استفاده کنید.

`worker` درون Process برنامهٔ شما اجرا می‌شود. هر ثانیه برای یافتن نمونه‌های سررسیدشده Polling انجام می‌دهد و هر فراخوانی محلی `start()` یا `signal()` بلافاصله آن را بیدار می‌کند. نمونه‌های سررسیدشده را با یک Lease در اختیار می‌گیرد و پس از گذشت هر یک‌سوم از `leaseDuration`، آن را تمدید می‌کند. اگر Process از کار بیفتد، نمونه‌های آن پس از انقضای Lease دوباره قابل Claim هستند. در Processهایی که تنها باید Workflowها را آغاز کنند، به آن‌ها Signal بفرستند و وضعیتشان را بررسی کنند (مانند Podهای API)، گزینهٔ `worker: false` را تنظیم کنید. به‌صورت پیش‌فرض، برای هر Step تا 3 بار تلاش می‌شود. مدت Backoff از 1 ثانیه شروع می‌شود و هر بار تا سقف 5 دقیقه دو برابر می‌شود. گزینهٔ `retry` در اینجا آن پیش‌فرض را تغییر می‌دهد.

در `main.ts`، Shutdown Hookها را فعال کنید. هنگام دریافت `SIGTERM`، Worker عملیات Claim را متوقف می‌کند، `signal` مربوط به Stepهای در حال اجرا را Abort می‌کند، حداکثر به‌اندازهٔ `shutdownTimeout` منتظر می‌ماند و نمونه‌هایی را که متوقف کرده به Store برمی‌گرداند. آنگاه Process دیگری به‌جای انتظار برای انقضای Lease، بلافاصله آن‌ها را برمی‌دارد.

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // On SIGTERM, stop claiming work and hand running instances back.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

##### نگهداری Workflowها در پایگاه‌داده

نمونه‌های Workflow، Journalهای آن‌ها، Signalهایی که منتظرشان هستند و Signalهای ارسال‌شده در یک **Store** نگهداری می‌شوند. تا زمانی که یکی ثبت نکنید، Module آن‌ها را در حافظه نگه می‌دارد: برای اجرای اولیه مناسب است، اما راه‌اندازی مجدد تمام سفارش‌های در حال اجرا را از بین می‌برد و دو Process آن‌ها را به اشتراک نمی‌گذارند.

> warning **هشدار** با `NODE_ENV=production` و بدون Store ثبت‌شده، راه‌اندازی با خطا متوقف می‌شود، مگر اینکه `allowInMemoryStorage: true` تنظیم کرده باشید.

روی PostgreSQL، Store خود پکیج یعنی `PostgresWorkflowStore` را از `@nestjs/workflows/postgres` ثبت کنید. این Store دستورهای SQL خود را از طریق همان Database Client موجود در برنامهٔ شما اجرا می‌کند تا بتواند به Transactionهای شما بپیوندد. این یک Provider عادی است که یک بار در Root Module کنار `WorkflowsModule` ثبت می‌شود: هر دو در سطح کل برنامه هستند. در `AppModule` بالا، نخستین Provider همین است: یک Factory که پایگاه‌دادهٔ Drizzle و Registry مربوط به `WorkflowStorage` را تزریق می‌کند و Store خودش را در آن ثبت می‌کند.

`fromDrizzle(db)` همان **Executor** این Store است: دستورهای Store را از طریق پایگاه‌دادهٔ Drizzle شما با هر Driver (مانند `pg` یا PGlite) اجرا می‌کند. `fromPg(pool)`، `fromTypeOrm(dataSource)`، `fromPrisma(prisma)` و `fromKysely(db)` همین کار را برای node-postgres Pool، TypeORM، Prisma و Kysely انجام می‌دهند. هنگام راه‌اندازی، Module خط `WorkflowStorage: PostgresWorkflowStore` را Log می‌کند.

**Schema.** نیازی نیست چیزی برای Workflowها ایجاد کنید: نه جدولی، نه Entity و نه Model در Prisma. Store جدول‌های خود را در یک Schema اختصاصی به نام `nest_workflows` نگه می‌دارد (گزینهٔ `schema` نام دیگری تعیین می‌کند) و خودش آن را ایجاد و Migrate می‌کند. در MySQL که Schema ندارد، این‌ها جدول‌هایی در پایگاه‌دادهٔ اتصال هستند که نام Schema پیشوند آن‌ها است: `nest_workflows_instances` و مانند آن.

| جدول | محتوای جدول |
| --- | --- |
| `nest_workflows.instances` | هر نمونهٔ Workflow: ورودی، وضعیت، خروجی یا خطا، زمان سررسید و Lease آن |
| `nest_workflows.journal` | Stepها، Sleepها، Waitها و Compensationهای ثبت‌شدهٔ هر نمونه به همراه نتایج آن‌ها |
| `nest_workflows.waits` | Signalهایی که یک نمونهٔ معلق منتظر آن‌ها است |
| `nest_workflows.signals` | Signalهای ارسال‌شده، تا زمانی که `purge()` مواردی را که دیگر هیچ نمونه‌ای نمی‌تواند دریافت کند حذف کند |
| `nest_workflows.schedules` | Scheduleها به همراه مشخصات، وضعیت و اجرای بعدی آن‌ها |
| `nest_workflows.rate_limits` | پنجره‌های Rate Limit، به‌ازای هر Workflow و کلید |
| `nest_workflows.migrations` | نسخه‌های اعمال‌شدهٔ Schema مربوط به Store |

این جدول‌ها متعلق به Store هستند: Migrationهای شما آن‌ها را نمی‌سازند و جدول‌های شما نمی‌توانند با آن‌ها تداخل داشته باشند.

**Migrationها.** پکیج این Schema را به‌صورت Migrationهای نسخه‌بندی‌شده ارائه می‌دهد و خود Store آن‌ها را اعمال می‌کند. با گزینهٔ `migrate`، هنگام راه‌اندازی و پیش از اجرای Worker، Migrationهایی را که Schema هنوز دریافت نکرده است در یک Transaction دارای Advisory Lock اعمال می‌کند: از میان چند Process که هم‌زمان راه‌اندازی می‌شوند، یکی Migrate می‌کند و بقیه می‌بینند کاری باقی نمانده است. مقدار `migrate` به‌صورت پیش‌فرض `true` است، به‌جز با `NODE_ENV=production`. بنابراین در محیط توسعه و در Testها، Store در نخستین اجرا Schema خود را می‌سازد و Migrationهای شما تنها جدول‌های خودتان (در اینجا `orders`) را ایجاد می‌کنند.

در محیط Production، پیش از شروع نسخهٔ جدید برنامه، Migrationها را همان‌طور که Migrationهای خودتان را اعمال می‌کنید اجرا کنید تا هیچ Process هنگام بالا آمدن Schema را تغییر ندهد: در میانهٔ یک Rolling Deploy چنین کاری جدول‌های پرکار را قفل می‌کند و یک کاربر پایگاه‌داده با کمترین سطح دسترسی نیز اصلاً مجاز به این کار نیست. خط فرمان پکیج این کار را در مرحلهٔ Deploy شما در کنار `npx drizzle-kit migrate` انجام می‌دهد. آدرس پایگاه‌داده را از `DATABASE_URL` یا `--url` می‌خواند و به نصب بودن `pg` نیاز دارد:

```bash
$ npx @nestjs/workflows status
Schema "nest_workflows" is at version 0; this version of @nestjs/workflows needs version 1.
$ npx @nestjs/workflows migrate
Migrated schema "nest_workflows" to version 1 (applied 1).
```

دستور `status` تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد با کد 1 خارج می‌شود و به همین دلیل برای بررسی در CI مناسب است. اگر می‌خواهید Migrationها را با ابزار Migration خودتان اعمال کنید، SQL آن‌ها را از `npx @nestjs/workflows sql` یا در کد از `PostgresWorkflowStore.migrationSql()` بگیرید: دستورهای هر Migration، یکی در هر پاراگراف، همراه با ثبت نسخه. آن‌ها را در یک Transaction اجرا کنید، همان‌طور که Migratorهای TypeORM و Drizzle انجام می‌دهند. در TypeORM، این یک Migration اختصاصی در کنار Migrationهایی است که برای Entityهای شما تولید می‌شود:

```typescript
@@filename(typeorm/migrations/1790801342207-WorkflowStore)
import { PostgresWorkflowStore } from '@nestjs/workflows/postgres';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class WorkflowStore1790801342207 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(PostgresWorkflowStore.migrationSql());
  }

  async down(): Promise<void> {
    throw new Error('The workflow store has no down migrations.');
  }
}
```

با drizzle-kit، یک Migration سفارشی بسازید و فایل ایجادشده را با SQL پر کنید، همراه با یک خط `--> statement-breakpoint` میان دستورها: آنگاه Migrator مربوط به Drizzle آن‌ها را یکی‌یکی اجرا می‌کند؛ کاری که PGlite به آن نیاز دارد. در کد، `migrationSql()` با `statementBreakpoints: true` همین خروجی را برمی‌گرداند.

```bash
$ npx drizzle-kit generate --custom --name=workflows
$ npx @nestjs/workflows sql --statement-breakpoints > drizzle/20261103120000_workflows/migration.sql
```

در MySQL، `MySqlWorkflowStore.migrationStatements()` دستورها را یکی در هر رشته برمی‌گرداند و یک Migration در TypeORM آن‌ها را یکی در هر فراخوانی اجرا می‌کند:

```typescript
@@filename(typeorm/mysql-migrations/1790801342207-WorkflowStore)
for (const statement of MySqlWorkflowStore.migrationStatements()) {
  await queryRunner.query(statement);
}
```

وقتی `migrate` خاموش باشد، اگر Schema یک Store از نسخهٔ مورد نیاز عقب باشد، راه‌اندازی با `WorkflowSchemaError` (که این سه روش را نام می‌برد) شکست می‌خورد و تمام فراخوانی‌ها نیز به همین شکل شکست می‌خورند تا زمانی که Schema به‌روز شود؛ Store این به‌روزرسانی را بدون نیاز به راه‌اندازی مجدد متوجه می‌شود. Migrationها تنها جدول، ستون و Index اضافه می‌کنند، بنابراین در طول یک Rolling Deploy نسخهٔ قبلی برنامه همچنان روی Schema جدید اجرا می‌شود. هیچ Down Migration وجود ندارد.

**Transactionها.** `start()` و `signal()` شیء Transaction شما را در گزینهٔ `transaction` دریافت می‌کنند: در Drizzle، همان شیء `tx` ارائه‌شده به Callback توسط `db.transaction()`، همان‌طور که در [شروع Workflow هم‌زمان با ثبت سفارش](/reliability/workflows#شروع-workflow-همزمان-با-ثبت-سفارش) نشان داده شده است. Store دستورهای خود را روی همان Transaction اجرا می‌کند تا همراه با نوشتن‌های شما Commit یا Rollback شوند. اگر خود پایگاه‌داده ارسال شود (که دستورهای آن به‌طور مستقل Commit می‌شوند)، Store آن را با یک `TypeError` رد می‌کند و می‌گوید چه چیزی باید ارسال شود. با سایر Executorها، یک Client مربوط به node-postgres پس از `BEGIN` (نه Pool)، `EntityManager` مربوط به TypeORM از `dataSource.transaction()`، Transaction Client تعاملی Prisma یا یک Transaction از Kysely ارسال کنید.

**Isolation.** Store به READ COMMITTED، سطح Isolation پیش‌فرض PostgreSQL، تکیه دارد: دستورهای آن با یکدیگر رقابت می‌کنند و در سطح سخت‌گیرانه‌تر با خطاهای Serialization شکست می‌خورند. هنگام راه‌اندازی، مقدار `default_transaction_isolation` پایگاه‌داده را بررسی می‌کند و اگر سخت‌گیرانه‌تر باشد با خطا متوقف می‌شود. فراخوانی `signal()` در Transaction شما نیز به سطح READ COMMITTED نیاز دارد، زیرا در سطوح سخت‌گیرانه‌تر ممکن است هنگام بیدار کردن نمونه‌ها، Waitهایی را که پس از Snapshot آن Transaction Commit شده‌اند نبیند. به همین دلیل، Store در این سطوح فراخوانی را با `TypeError` رد می‌کند.

**با TypeORM.** `TypeOrmModule` جای `DrizzleModule` را در `AppModule` می‌گیرد و Store روی `DataSource` ارائه‌شده از آن، از طریق `fromTypeOrm()` اجرا می‌شود:

```typescript
@@filename(typeorm/app.module)
{
  // Instances and journals in your database, in a schema of their own (nest_workflows)
  provide: PostgresWorkflowStore,
  inject: [DataSource, WorkflowStorage],
  useFactory: (dataSource: DataSource, workflowStorage: WorkflowStorage) =>
    new PostgresWorkflowStore({ executor: fromTypeOrm(dataSource) }, workflowStorage),
},
```

در جاهایی که آموزش `tx` مربوط به Drizzle را به `start()` و `signal()` می‌دهد، `EntityManager` ارائه‌شده به Callback توسط `dataSource.transaction()` را ارسال کنید. Store شیء `dataSource.manager` را که نوشتن‌هایش به‌طور مستقل Commit می‌شوند رد می‌کند. این متد `place()` در Service سفارش‌ها از بخش [شروع Workflow هم‌زمان با ثبت سفارش](/reliability/workflows#شروع-workflow-همزمان-با-ثبت-سفارش) با TypeORM است:

```typescript
@@filename(typeorm/orders.service)
return this.dataSource.transaction(async (manager) => {
  await manager.insert(OrderEntity, order);
  // Same transaction: the fulfilment exists if and only if the order does.
  const fulfilment = await this.workflowClient.start(OrderFulfilmentWorkflow, order, {
    id: fulfilmentId(order.id),
    transaction: manager,
  });
  return { ...order, fulfilment };
});
```

> info **نکته** با Prisma، Client را به `fromPrisma()` و به‌عنوان `transaction`، همان Transaction Client ارائه‌شده به Callback توسط `prisma.$transaction()` را ارسال کنید. Transactionهای خود Store تا 10 ثانیه منتظر اتصال می‌مانند و تا یک دقیقه اجرا می‌شوند که از پیش‌فرض‌های Prisma بیشتر است: آرگومان دوم `fromPrisma()` این مقادیر را با `maxWait` و `timeout` تغییر می‌دهد. اگر برنامهٔ شما به‌صورت ناگهانی و با حجم بالا Signal می‌فرستد، به Transactionهای خود آن نیز `maxWait` بیشتری بدهید، زیرا Signalها پشت سر یکدیگر در صف قرار می‌گیرند.

**با MySQL.** پکیج یک Store برای MySQL 8.4 LTS و 9.x نیز دارد به نام `MySqlWorkflowStore` از `@nestjs/workflows/mysql` با Executorهای هم‌نام. MariaDB هنوز پشتیبانی نمی‌شود: Store هنگام راه‌اندازی آن را رد می‌کند. Provider یکسان است، با کلاس و Executor مربوط به MySQL Store. این `AppModule` با Drizzle روی یک mysql2 Pool است که در آن `mode: 'default'` تنظیم Drizzle برای یک Schema روی MySQL است:

```typescript
@@filename(mysql/app.module)
import { fromDrizzle, MySqlWorkflowStore } from '@nestjs/workflows/mysql';
import { drizzle } from 'drizzle-orm/mysql2';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // Drizzle on MySQL: a mysql2 pool on DATABASE_URL (mysql://...), whose path names the database
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema, mode: 'default' as const }),
    }),
    // ...
  ],
  providers: [
    {
      // Instances and journals in your database, in tables of their own (nest_workflows_*)
      provide: MySqlWorkflowStore,
      inject: [getDrizzleToken(), WorkflowStorage],
      useFactory: (db: Database, workflowStorage: WorkflowStorage) =>
        new MySqlWorkflowStore({ executor: fromDrizzle(db) }, workflowStorage),
    },
    // ...
  ],
})
export class AppModule {}
```

`fromMysql2(pool)`، `fromTypeOrm(dataSource)`، `fromPrisma(prisma)` و `fromKysely(db)` همین کار را برای mysql2 Pool، TypeORM، Prisma (از طریق `@prisma/adapter-mariadb`) و Kysely انجام می‌دهند. `start()` و `signal()` همان نوع اشیای Transaction را می‌پذیرند که در PostgreSQL دیدید. در صورت استفاده از mysql2، اتصال را پس از `beginTransaction()` می‌پذیرند. تفاوت‌ها با PostgreSQL:

- **جدول‌ها.** MySQL فاقد Schema درون یک پایگاه‌داده است؛ بنابراین Store جدول‌های خود را در پایگاه‌دادهٔ اتصال (همان که در مسیر URL آمده) نگه می‌دارد و گزینهٔ `schema` پیشوند نام آن‌ها است: `nest_workflows_instances`، `nest_workflows_signals` و مانند آن، در کنار `nest_workflows_migrations` و `nest_workflows_locks` که نسخه‌ها و Lockهای آن را نگه می‌دارند.
- **کلیدهای محدود.** شناسه‌ها، نام‌ها و کلیدها ستون‌های دارای Index با طول محدود هستند. شناسهٔ یک نمونه، نام Workflow یا Signal، مقادیر `key` و `id` یک Signal، و کلید هم‌زمانی یا Rate Limit حداکثر 255 نویسه، شناسهٔ یک Schedule حداکثر 230 نویسه، و نام یک Step، Sleep یا Wait حداکثر 512 نویسه می‌پذیرند. `start()` و `signal()` مقدار طولانی‌تر را پیش از هر نوشتنی با `RangeError` رد می‌کنند. کلیدها همچنان مانند PostgreSQL به‌صورت دقیق مقایسه می‌شوند.
- **Transactionهای شما.** `start()` و `signal()` با گزینهٔ `transaction` در سطح REPEATABLE READ (پیش‌فرض MySQL) و در سطح READ COMMITTED کار می‌کنند: عملیات بیدار کردن، Waitها را با یک Locking Read می‌خواند که موارد Commit شده پس از Snapshot آن Transaction را نیز می‌بیند. از SERIALIZABLE پرهیز کنید، زیرا در این سطح MySQL خواندن‌های عادی را به خواندن‌های قفل‌کننده تبدیل می‌کند: فراخوانی `start()` در این نوع Transaction تا پایان آن مانع پردازش همهٔ Signalها می‌شود.
- **Deadlockها.** MySQL یک Deadlock را با Rollback کردن یکی از Transactionها و خطای 1213 (`ER_LOCK_DEADLOCK`) می‌شکند. Store Transactionهای خودش را دوباره اجرا می‌کند. در Transactionهای شما، Rollback نوشتن‌های شما را نیز برگردانده است، بنابراین خطا به کد شما می‌رسد: Transaction را دوباره اجرا کنید. هنگامی که یک Transaction ابتدا یک سفارش را ذخیره می‌کند و سپس Signal می‌فرستد، درحالی‌که Transaction دیگری ابتدا Signal می‌فرستد و سپس همان سفارش را ذخیره می‌کند، به همین شکل Deadlock رخ می‌دهد.
- **Migrationها.** MySQL هر دستور DDL را به‌طور مستقل Commit می‌کند، بنابراین Migrationها نمی‌توانند در یک Transaction اجرا شوند. Store و `npx @nestjs/workflows migrate` آن‌ها را یکی‌یکی زیر یک Lock (`GET_LOCK()`) اعمال می‌کنند تا Processهایی که هم‌زمان راه‌اندازی می‌شوند همچنان تنها یک بار Migrate کنند و اجرایی که در نیمه‌راه متوقف شود از همان‌جا ادامه دهد. خط فرمان URL با پیشوند `mysql://` می‌گیرد و به نصب بودن `mysql2` نیاز دارد، و `npx @nestjs/workflows sql --dialect mysql` کد SQL را چاپ می‌کند. با ابزار خودتان، دستورها را به‌ترتیب، هر کدام یک بار و یکی در هر فراخوانی اعمال کنید، همان‌طور که Migration مربوط به TypeORM بالا انجام می‌دهد: برای drizzle-kit که Migrator MySQL آن در هر Breakpoint یک دستور می‌فرستد، `--statement-breakpoints` اضافه کنید.

برای پایگاه‌دادهٔ دیگر، Store اختصاصی خودتان را بنویسید: بخش [قرارداد Store](/reliability/workflows#قرارداد-store) توضیح می‌دهد چه کاری باید انجام دهد.

#### نوشتن Workflow

هر اثر جانبی به یک Idempotency Key نیاز دارد. یک Step **دست‌کم یک بار** اجرا می‌شود: اگر Process پس از برداشت وجه از کارت توسط ارائه‌دهندهٔ پرداخت اما پیش از رسیدن نتیجه به Journal از کار بیفتد، Step دوباره اجرا می‌شود. موتور به هر Step یک `idempotencyKey` می‌دهد که در تمام تلاش‌ها و Processها ثابت می‌ماند (`<instance id>:<step name>`). آن را به سامانه‌ای که فراخوانی می‌کنید ارسال کنید تا اثر تنها یک بار رخ دهد:

```typescript
@@filename(payments/payments.service)
import { Injectable } from '@nestjs/common';
import { NonRetryableStepError } from '@nestjs/workflows';
import type { Order } from '../orders/order.js';
import { PaymentProviderClient } from './payment-provider.client.js';

export interface Charge {
  chargeId: string;
  amount: number;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly paymentProviderClient: PaymentProviderClient) {}

  async charge(order: Order, idempotencyKey: string): Promise<Charge> {
    // The payment provider answers a repeated Idempotency-Key with the first response,
    // so a retried step never charges the card twice.
    const charge = await this.paymentProviderClient.createCharge(
      { amount: order.total, currency: 'USD', reference: order.id },
      { idempotencyKey },
    );
    if (charge.status === 'declined') {
      // Retrying won't help. Fail the step now.
      throw new NonRetryableStepError(`The payment provider declined the card for order ${order.id}.`);
    }
    return { chargeId: charge.id, amount: charge.amount };
  }

  async refund(chargeId: string, idempotencyKey: string): Promise<void> {
    await this.paymentProviderClient.createRefund({ chargeId }, { idempotencyKey });
  }
}
```

`InventoryService.reserve()` همین ایده را بدون API خارجی دنبال می‌کند: از کلید به‌عنوان کلید اصلی رزرو استفاده می‌کند تا تلاش مجدد، رزروی را که از پیش ساخته پیدا کند. هنگامی که کالایی ناموجود باشد `NonRetryableStepError` پرتاب می‌کند. `MailService` کلید را به‌عنوان شناسهٔ پیام به سرویس‌دهندهٔ ایمیل ارسال می‌کند.

اکنون نوبت Workflow است. Decorator `@Workflow()` را روی یک کلاس قرار دهید، به آن نام بدهید و `run()` را پیاده‌سازی کنید:

```typescript
@@filename(orders/order-fulfilment.workflow)
import { Workflow, type WorkflowContext, type WorkflowRunner } from '@nestjs/workflows';
import { InventoryService } from '../inventory/inventory.service.js';
import { MailService } from '../mail/mail.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { shipmentDelivered } from '../shipping/carrier-event.js';
import type { FulfilmentResult, Order } from './order.js';

/** One fulfilment per order: the order id is the workflow instance id. */
export const fulfilmentId = (orderId: string) => `order-${orderId}`;

@Workflow('order-fulfilment')
export class OrderFulfilmentWorkflow implements WorkflowRunner<Order, FulfilmentResult> {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly inventoryService: InventoryService,
    private readonly mailService: MailService,
  ) {}

  async run(ctx: WorkflowContext, order: Order): Promise<FulfilmentResult> {
    const charge = await ctx.step(
      'charge-payment',
      ({ idempotencyKey }) => this.paymentsService.charge(order, idempotencyKey),
      {
        retry: { attempts: 5, backoff: { delay: '2s' } },
        compensate: (charge, { idempotencyKey }) => this.paymentsService.refund(charge.chargeId, idempotencyKey),
      },
    );

    await ctx.step(
      'reserve-stock',
      ({ idempotencyKey }) => this.inventoryService.reserve(order.items, idempotencyKey),
      { compensate: ({ reservationId }) => this.inventoryService.release(reservationId) },
    );

    // ...the delivery wait and the review request continue here
  }
}
```

`ctx.step()` تابع را یک بار اجرا می‌کند و نتیجه‌اش را در Journal می‌نویسد. هر بار که نمونه دوباره اجرا شود (پس از Wait، Sleep یا از کار افتادن)، `run()` از ابتدا شروع می‌شود و `charge-payment` بدون فراخوانی ارائه‌دهندهٔ پرداخت، برداشت ثبت‌شده در Journal را برمی‌گرداند. نتایج باید JSON-Serializable باشند و حتی در نخستین اجرا نیز در شکل JSON خود برمی‌گردند: یک `Date` به‌صورت رشته برمی‌گردد. نوع بازگشتی نیز همین را اعلام می‌کند (`Journaled<Charge>`)، بنابراین TypeScript روی کدی که با مقدار ثبت‌شده در Journal مانند یک شیء زنده رفتار کند خطا می‌دهد.

- **`retry`**: مقدار `attempts` نخستین تلاش را نیز می‌شمارد و `backoff` انتظار پیش از هر تلاش مجدد را تعیین می‌کند: `delay`، ضریب رشد `factor`، سقف `maxDelay` و `jitter` اختیاری. یک عدد شکل کوتاه‌شدهٔ تعداد تلاش‌ها است و `false` به معنای یک تلاش است. یک تلاش ناموفق نمونه را تا پایان مدت Backoff متوقف نگه می‌دارد، بنابراین پس از راه‌اندازی مجدد نیز تلاش بعدی انجام می‌شود. یک `NonRetryableStepError` (مانند کارت ردشده) بلافاصله Step را به شکست می‌کشاند.
- **`compensate`**: هنگامی که Step تکمیل شود ثبت می‌شود. اگر Workflow بعداً شکست بخورد یا لغو شود، Compensationهای Stepهای تکمیل‌شده به ترتیب معکوس اجرا می‌شوند. هر Compensation مانند یک Step در Journal ثبت می‌شود، در صورت شکست دوباره اجرا می‌شود و Idempotency Key مخصوص خود را دارد. اگر `reserve-stock` به‌دلیل ناموجود بودن یک کالا شکست بخورد، وجه برداشت‌شده بازگردانده می‌شود. بخش [درخواست ثبت نظر پس از یک هفته انتظار](/reliability/workflows#درخواست-ثبت-نظر-پس-از-یک-هفته-انتظار) نشان می‌دهد پس از تحویل سفارش چگونه به این وضعیت پایان دهید.

Stepها می‌توانند به‌صورت موازی نیز اجرا شوند. برای رزرو مستقل هر قلم، به‌ازای هر قلم یک Step شروع کنید و هم‌زمان منتظر همهٔ آن‌ها بمانید. هر Step نام اختصاصی خود را با اندیس قلم در آن دارد و بنابراین Idempotency Key و Compensation خودش را می‌گیرد:

```typescript
@@filename(orders/order-fulfilment.workflow)
// One step per item, all at once: each reserves its item under its own key, and
// releases it if the order is undone.
await Promise.all(
  order.items.map((item, i) =>
    ctx.step(
      `reserve-item-${i}`,
      ({ idempotencyKey }) => this.inventoryService.reserve([item], idempotencyKey),
      { compensate: ({ reservationId }) => this.inventoryService.release(reservationId) },
    ),
  ),
);
```

اگر یک قلم ناموجود باشد، Step آن شکست می‌خورد، بقیه به پایان می‌رسند و Compensationهای آن‌هایی که تکمیل شده‌اند اجرا می‌شوند: رزروها آزاد می‌شوند و سپس وجه بازگردانده می‌شود. Compensationها به ترتیب معکوس فراخوانی‌های `ctx.step()` اجرا می‌شوند، فارغ از اینکه کدام Step زودتر تمام شده باشد. ادامهٔ آموزش همان Step واحد `reserve-stock` را نگه می‌دارد.

این کلاس یک Singleton است که میان تمام سفارش‌های در حال اجرا به اشتراک گذاشته می‌شود و تزریق در Constructor مانند معمول کار می‌کند. وضعیت هر سفارش را در متغیرهای محلی نگه دارید، هرگز روی `this` نگذارید.

#### شروع Workflow

##### شروع Workflow هم‌زمان با ثبت سفارش

ثبت سفارش و شروع فرایند تکمیل آن باید با هم انجام شوند. ثبت سفارشی که هرگز پردازش نمی‌شود به همان اندازه مشکل‌ساز است که برداشت وجه برای سفارشی که هرگز ذخیره نشده است. بنابراین `OrdersService` ذخیرهٔ سفارش و شروع Workflow را در یک Transaction در Drizzle انجام می‌دهد. `WorkflowClient` نمونه‌ها را شروع می‌کند؛ `tx` مربوط به Transaction را به آن بدهید:

```typescript
@@filename(orders/orders.service)
import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { WorkflowClient } from '@nestjs/workflows';
import { eq } from 'drizzle-orm';
import type { Database } from '../database/drizzle.js';
import { orders } from '../database/schema.js';
import { fulfilmentId, OrderFulfilmentWorkflow } from './order-fulfilment.workflow.js';
import type { Order, PlaceOrderDto } from './order.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly workflowClient: WorkflowClient,
  ) {}

  async place(dto: PlaceOrderDto) {
    const total = dto.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order: Order = {
      id: randomUUID().slice(0, 8),
      userId: dto.userId,
      items: dto.items,
      shipping: dto.shipping ?? 'standard',
      total,
      status: 'placed',
    };

    return this.db.transaction(async (tx) => {
      await tx.insert(orders).values(order);
      // Same transaction: the fulfilment exists if and only if the order does.
      const fulfilment = await this.workflowClient.start(OrderFulfilmentWorkflow, order, {
        id: fulfilmentId(order.id),
        transaction: tx,
      });
      return { ...order, fulfilment };
    });
  }

  async findOne(id: string): Promise<Order> {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, id));
    if (!order) {
      throw new NotFoundException(`Order ${id} not found.`);
    }
    return order;
  }

  // ...markDelivered() is added in the next section
}
```

با گزینهٔ `transaction`، Store نمونه را از طریق همان Transaction ایجاد می‌کند که ORM به Callback داده است؛ بنابراین همراه با سفارش Commit می‌شود یا اگر هر چیزی بعداً در Callback شکست بخورد همراه با آن Rollback می‌شود. Worker تنها نمونه‌های Commit شده را می‌بیند: این یکی را در نخستین Poll پس از Commit برمی‌دارد. همیشه Transaction را ارسال کنید، نه خود پایگاه‌داده را که Store آن را رد می‌کند: `start()` بدون این گزینه به‌طور مستقل می‌نویسد، یعنی همان Dual-Write که این گزینه آن را حذف می‌کند. با TypeORM، `EntityManager` مربوط به Transaction و با Prisma، Transaction Client را ارسال کنید، همان‌طور که در [نگهداری Workflowها در پایگاه‌داده](/reliability/workflows#نگهداری-workflowها-در-پایگاهداده) نشان داده شده است.

شناسهٔ نمونه از شناسهٔ سفارش گرفته می‌شود که `start()` را Idempotent می‌کند. اگر همان شناسه را با همان ورودی به کار ببرید، متد نمونهٔ موجود را با `created: false` برمی‌گرداند و اگر ورودی متفاوت باشد، خطای `WorkflowIdConflictError` پرتاب می‌کند. یک Job تطبیق می‌تواند آن را دوباره برای یک سفارش فراخوانی کند بدون اینکه دو بار وجه برداشت شود.

##### گزارش وضعیت آن

Controller سفارش‌ها را ثبت می‌کند و گزارش می‌دهد تکمیل آن‌ها در چه مرحله‌ای است:

```typescript
@@filename(orders/orders.controller)
import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { WorkflowClient } from '@nestjs/workflows';
import { fulfilmentId } from './order-fulfilment.workflow.js';
import { PlaceOrderDto } from './order.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly workflowClient: WorkflowClient,
  ) {}

  @Post()
  place(@Body() dto: PlaceOrderDto) {
    return this.ordersService.place(dto);
  }

  @Get(':id/fulfilment')
  async fulfilment(@Param('id') id: string) {
    const instance = await this.workflowClient.getStatus(fulfilmentId(id), { journal: true });
    if (!instance) {
      throw new NotFoundException(`Order ${id} not found.`);
    }
    return {
      status: instance.status,
      stage: instance.customStatus,
      waitingFor: instance.waits.map((wait) => wait.signal),
      wakeAt: instance.wakeAt === null ? null : new Date(instance.wakeAt).toISOString(),
      steps: Object.fromEntries(instance.journal.map((entry) => [entry.name, entry.status])),
      error: instance.error?.message ?? null,
    };
  }

  // ...cancel() is added for customer support, below
}
```

`getStatus()` نمونه را برمی‌گرداند: `status`، `wakeAt`، Signalهایی که در `waits` منتظرشان است، `error` یا `output` و با گزینهٔ `journal`، تمام Stepها. وضعیت‌ها عبارت‌اند از `pending`، `running`، `suspended`، `compensating`، `completed`، `failed`، `cancelled` و `compensation_failed`؛ بخش [معنای هر وضعیت](/reliability/workflows#معنای-هر-وضعیت) توضیح می‌دهد هر کدام چه معنایی دارد و چه اقدامی باید برای آن انجام داد. Endpoint نمونه را به یک نمای کوچک نگاشت می‌کند. نمونهٔ خام را به مشتریان برنگردانید، زیرا شامل ورودی و جزئیات Lease است.

مقدار `stage` از خود Workflow می‌آید. `ctx.setStatus()` **وضعیت سفارشی** نمونه را تنظیم می‌کند، یک مقدار JSON تا 16 KiB که `getStatus()` و `list()` آن را با نام `customStatus` برمی‌گردانند: در اینجا واژه‌ای برای بیان مرحلهٔ فعلی سفارش. آن را در `run()` با پیش رفتن سفارش تنظیم کنید و پس از تحویل توسط شرکت حمل‌ونقل روی `delivered` بگذارید (در بخش [درخواست ثبت نظر پس از یک هفته انتظار](/reliability/workflows#درخواست-ثبت-نظر-پس-از-یک-هفته-انتظار)):

```typescript
@@filename(orders/order-fulfilment.workflow)
const charge = await ctx.step(
  'charge-payment',
  // ...the charge, as above
);
ctx.setStatus('paid');

await ctx.step(
  'reserve-stock',
  // ...the reservation, as above
);
ctx.setStatus('awaiting-delivery');
```

این وضعیت در Journal ثبت نمی‌شود. هر اجرا `run()` و همراه با آن فراخوانی‌های `setStatus()` را Replay می‌کند، بنابراین هر اجرا در مسیر خود دوباره وضعیت را تنظیم می‌کند و تنظیم وضعیت در یک حلقه باعث رشد Journal نمی‌شود. Workflow هرگز آن را نمی‌خواند، بنابراین هیچ تصمیمی به آن وابسته نیست. این مقدار همراه با نوشتن بعدی نمونه ثبت می‌شود: هنگام شروع Step بعدی، هنگام متوقف شدن نمونه یا هنگام پایان آن. بنابراین Endpoint درحالی‌که `reserve-stock` منتظر تلاش مجدد است مقدار `paid` و به‌محض اینکه نمونه منتظر اعلام وضعیت از طرف شرکت حمل‌ونقل می‌ماند، مقدار `awaiting-delivery` را نشان می‌دهد. وضعیتی که Workflow دیگر آن را تغییر ندهد باقی می‌ماند، مانند `awaiting-delivery` روی یک سفارش لغوشده: `status` می‌گوید چه اتفاقی افتاده است. مقداری که JSON نباشد یا در قالب JSON بیش از 16 KiB شود نمونه را با `TypeError` به شکست می‌کشاند، و `undefined` وضعیت را پاک می‌کند. هر تغییر نوشته‌شده به‌صورت رویداد `custom-status` Emit می‌شود.

#### انتظار برای Signalها و Timerها

##### انتظار برای Webhook تحویل

در گام بعد، Workflow منتظر شرکت حمل‌ونقل می‌ماند. Webhook و Workflow یک Signal مشترک دارند: یک نام و نوع Payload آن که یک بار تعریف می‌شود تا هیچ سمتی نتواند نام را اشتباه بنویسد یا ساختار نادرست بفرستد:

```typescript
@@filename(shipping/carrier-event)
import { WorkflowSignal } from '@nestjs/workflows';

/** The body the carrier POSTs to our webhook. */
export interface CarrierEvent {
  type: 'shipment.in_transit' | 'shipment.delivered' | 'shipment.returned';
  /** The store's order id. */
  reference: string;
  trackingNumber: string;
  occurredAt: string;
}

/** Sent by the webhook, awaited by the fulfilment workflow. The order id is its key. */
export const shipmentDelivered = new WorkflowSignal<CarrierEvent>('shipment.delivered');
```

این را پس از `reserve-stock` به `run()` اضافه کنید:

```typescript
@@filename(orders/order-fulfilment.workflow)
const delivery = await ctx.waitForSignal('await-delivery', shipmentDelivered, {
  key: order.id,
  timeout: '3d',
});
if (!delivery) {
  ctx.fail(`Order ${order.id} was not delivered within 3 days.`);
}
```

`waitForSignal()` انتظار را ثبت می‌کند و نمونه را متوقف نگه می‌دارد: وضعیت آن `suspended` و `wakeAt` برابر مهلت آن می‌شود. هیچ حافظه، Timer یا Worker برای آن 3 روز اشغال نمی‌شود. این فراخوانی با Payload مربوط به Signal (با نوع `CarrierEvent`) یا پس از گذشت Timeout با `null` به نتیجه می‌رسد. در حالت دوم، `ctx.fail()` نمونه را به شکست می‌کشاند و Compensationها به ترتیب معکوس اجرا می‌شوند: موجودی آزاد می‌شود و سپس وجه بازگردانده می‌شود. با گزینهٔ `match` می‌توانید شرط دیگری برای فیلتر کردن Signalها بر اساس Payload تعیین کنید، مانند `match: (event) => event.trackingNumber !== ''`؛ این تابع در هر Replay دوباره اجرا می‌شود، بنابراین باید یک تابع خالص بر اساس Payload باشد.

Webhook سفارش را به‌عنوان تحویل‌شده علامت‌گذاری می‌کند و Signal را می‌فرستد. هر دو در یک متد جدید به نام `OrdersService.markDelivered()` در یک Transaction انجام می‌شوند تا وضعیت سفارش و Signal با هم Commit شوند. آن را همراه با Import مربوط به Signal اضافه کنید:

```typescript
@@filename(orders/orders.service)
import { shipmentDelivered, type CarrierEvent } from '../shipping/carrier-event.js';

async markDelivered(event: CarrierEvent): Promise<void> {
  await this.db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({ status: 'delivered' })
      .where(eq(orders.id, event.reference))
      .returning({ id: orders.id });
    if (updated.length === 0) {
      throw new NotFoundException(`Order ${event.reference} not found.`);
    }
    // The order's new status and the signal commit together.
    await this.workflowClient.signal(shipmentDelivered, event, { key: event.reference, transaction: tx });
  });
}
```

Controller درخواست Callback را راستی‌آزمایی می‌کند و به Service می‌سپارد:

```typescript
@@filename(shipping/carrier-webhook.controller)
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service.js';
import type { CarrierEvent } from './carrier-event.js';

@Controller('webhooks/carrier')
export class CarrierWebhookController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(200)
  async handle(@Body() event: CarrierEvent) {
    // Verify the carrier's signature header before trusting the body.
    if (event.type === 'shipment.delivered') {
      await this.ordersService.markDelivered(event);
    }
    return { received: true };
  }
}
```

`signal()` Signal را همراه با یک کلید همبستگی `key` ذخیره می‌کند و نمونه‌های منتظر آن Signal و کلید را بیدار می‌کند. کلیدها به‌صورت دقیق تطبیق داده می‌شوند، بنابراین با استفاده از شناسهٔ سفارش، تحویل یک سفارش باعث بیدار شدن Workflow سفارش دیگری نمی‌شود، و انتظاری بدون کلید تنها Signalهای ارسال‌شده بدون کلید را می‌پذیرد. Signalها پایدار هستند. اگر Webhook پیش از رسیدن Workflow به نقطهٔ انتظار برسد، همچنان در نظر گرفته می‌شود و هر Signal به‌ازای هر نمونه حداکثر یک بار مصرف می‌شود، بنابراین تلاش‌های مجدد شرکت حمل‌ونقل بی‌خطرند. با این حال هر کدام یک Signal ذخیره می‌کنند، مگر اینکه یک `id` (مانند کد رهگیری) ارسال کنید: یک Signal با نام و `id` یکسان یک بار ذخیره می‌شود و تکرار آن `signalId` اولی را با `created: false` برمی‌گرداند. اگر تحویل پس از پایان مهلت ثبت شود، Timeout اولویت دارد، حتی اگر در لحظهٔ پایان مهلت هیچ Worker فعالی وجود نداشته باشد.

Controller تنها پس از Commit شدن Transaction پاسخ `200` می‌دهد. اگر فروشگاه سفارش را نشناسد، Transaction ثبت تحویل Rollback می‌شود، Controller پاسخ `404` می‌دهد و هیچ Signal باقی نمی‌ماند. اگر پایگاه‌داده دچار خطا شود، شرکت حمل‌ونقل خطا دریافت می‌کند و Webhook را دوباره می‌فرستد. Signalهای ارسال‌شده در یک Transaction تا پایان آن پشت سر هم در صف می‌مانند، بنابراین چنین Transactionهایی را کوتاه نگه دارید. روی PostgreSQL، Transaction باید از سطح Isolation پیش‌فرض READ COMMITTED استفاده کند؛ Store سطح سخت‌گیرانه‌تر را که ممکن است Wait ثبت‌شده در حین اجرا را از دست بدهد رد می‌کند. روی MySQL، پیش‌فرض REPEATABLE READ نیز کار می‌کند.

##### انتظار برای هر کدام که زودتر رخ دهد

شرکت حمل‌ونقل همیشه موفق به تحویل بسته نمی‌شود. در این صورت، بسته را به انبار برمی‌گرداند و `shipment.returned` را گزارش می‌کند. یک Signal دوم کنار اولی تعریف کنید:

```typescript
@@filename(shipping/carrier-event)
/** Sent by the webhook when the carrier brings the parcel back to the warehouse. The order id is its key. */
export const shipmentReturned = new WorkflowSignal<CarrierEvent>('shipment.returned');
```

Webhook این Signal را هم مانند Signal تحویل می‌فرستد. متد جدید `OrdersService.markReturned()` وضعیت سفارش را روی `returned` می‌گذارد و Signal را در یک Transaction، مانند `markDelivered()`، ارسال می‌کند:

```typescript
@@filename(shipping/carrier-webhook.controller)
if (event.type === 'shipment.returned') {
  await this.ordersService.markReturned(event);
}
```

اکنون Workflow تا زمان تحویل بسته، بازگشت آن یا پایان مهلت 3 روزه منتظر می‌ماند، هر کدام که زودتر رخ دهد. فراخوانی `waitForSignal()` را با `ctx.waitForAny()` جایگزین کنید:

```typescript
@@filename(orders/order-fulfilment.workflow)
const outcome = await ctx.waitForAny('await-delivery', {
  delivered: ctx.signalWait(shipmentDelivered, { key: order.id }),
  returned: ctx.signalWait(shipmentReturned, { key: order.id }),
  timedOut: ctx.timer('3d'),
});
if (outcome.key === 'returned') {
  ctx.fail(`The carrier returned order ${order.id} to the warehouse.`);
}
if (outcome.key === 'timedOut') {
  ctx.fail(`Order ${order.id} was not delivered within 3 days.`);
}
const delivery = outcome.value;
```

`ctx.signalWait()` و `ctx.timer()` تنها یک شرط را توصیف می‌کنند و `waitForAny()` هم‌زمان منتظر همهٔ آن‌ها می‌ماند. نمونه را یک بار همراه با تمام Signalهایی که منتظرشان است و زودترین مهلت متوقف می‌کند، و با `key` شرطی که زودتر رخ داده و `value` آن (Payload یک Signal یا `null` برای Timer) به نتیجه می‌رسد. بررسی `key` نوع `value` را محدود می‌کند، بنابراین پس از دو بررسی، `delivery` یک `CarrierEvent` است. بستهٔ بازگشتی نمونه را به شکست می‌کشاند و Compensationها موجودی را که به انبار برگشته آزاد می‌کنند و وجه را برمی‌گردانند. Field `waitingFor` در Endpoint وضعیت، تا زمانی که نمونه منتظر است هر دو Signal را فهرست می‌کند.

نتیجه به‌صورت یک ورودی واحد با نام Wait در Journal ثبت می‌شود تا هر اجرای بعدی همان برنده را دریافت کند. هنگامی که چند شرط هم‌زمان آماده باشند، آن Signal که زودتر ثبت شده است برنده می‌شود، صرف‌نظر از اینکه با کدام شرط تطبیق یافته است. Signal ارسال‌شده پس از مهلت یک Timer شمرده نمی‌شود، دقیقاً مانند `timeout` در `waitForSignal()`، و Timerها از لحظهٔ نخستین رسیدن به Wait محاسبه می‌شوند. تنها Signal برنده برداشته می‌شود: بازگشتی که پس از تحویل گزارش شود برای Wait بعدی همان نمونه باقی می‌ماند. اگر می‌خواهید منتظر دریافت چند Signal بمانید تا همهٔ آن‌ها برسند، چند فراخوانی `waitForSignal()` را در `Promise.all()` قرار دهید و نتیجه را await کنید: هر کدام به‌طور مستقل در Journal ثبت می‌شوند و نمونه یک بار برای همهٔ آن‌ها متوقف می‌شود. یک Child Workflow نیز می‌تواند یک شرط باشد، همان‌طور که بخش [شروع Child Workflowها](/reliability/workflows#شروع-child-workflowها) نشان می‌دهد.

##### درخواست ثبت نظر پس از یک هفته انتظار

`run()` را با نقطهٔ بی‌بازگشت، یک Timer پایدار و آخرین Step به پایان برسانید:

```typescript
@@filename(orders/order-fulfilment.workflow)
// Point of no return: the parcel arrived, so nothing from here on refunds
// the charge or releases the stock, not a failure and not a cancel.
ctx.commit('delivered');
ctx.setStatus('delivered');

await ctx.sleep('before-review-request', '7d');
await ctx.step('send-review-request', ({ idempotencyKey }) =>
  this.mailService.sendReviewRequest(order, idempotencyKey),
);

return { chargeId: charge.chargeId, trackingNumber: delivery.trackingNumber };
```

`ctx.sleep()` زمان بیدار شدن را ذخیره می‌کند و مانند Wait نمونه را متوقف نگه می‌دارد. پس از 7 روز، هر Worker می‌تواند اجرای نمونه را از سر بگیرد. اجرا هرگز زودتر از موعد از سر گرفته نمی‌شود و معمولاً از زمان سررسید تا شروع مجدد اجرا حداکثر یک بازهٔ Polling طول می‌کشد. هنگام از سرگیری، `run()` از ابتدا Replay می‌شود: `charge-payment` و `await-delivery` مقادیر ثبت‌شده در Journal خود را برمی‌گردانند، بنابراین `charge` و `delivery` یک هفته بعد همچنان در Scope هستند. با یک Job دارای تأخیر نمی‌توان اجرای کد را به این شکل ادامه داد. برای تعلیق اجرا تا زمانی مشخص، شیئی با `until` (یک `Date` یا میلی‌ثانیهٔ Epoch محاسبه‌شده از مقادیر ثبت‌شده در Journal مانند `ctx.now()`) ارسال کنید.

`ctx.commit()` نقطهٔ بی‌بازگشت را علامت‌گذاری می‌کند. به‌محض تحویل بسته، بازگرداندن وجه اشتباه خواهد بود، هر اتفاقی که بعداً بیفتد. `commit()` تمام Compensationهای ثبت‌شده تا آن لحظه را کنار می‌گذارد. اگر بعداً همهٔ تلاش‌ها برای ارسال ایمیل درخواست نظر شکست بخورند، نمونه با خطای آن Step به‌صورت `failed` پایان می‌یابد و هیچ چیزی بازگردانده یا آزاد نمی‌شود. لغو پس از این نقطه نیز هیچ کاری را برنمی‌گرداند. تنها Stepهای پس از `commit()` Compensationهایی ثبت می‌کنند که همچنان می‌توانند اجرا شوند. نقطهٔ Commit با نام خود در Journal ثبت می‌شود، بنابراین مانند یک Step Replay می‌شود و Endpoint وضعیت آن را به‌عنوان `delivered` فهرست می‌کند.

##### تعیین Timeout برای کل Workflow

گزینهٔ `timeout` یک Wait تنها همان یک Wait و `timeout` یک Step تنها یک تلاش را محدود می‌کند. برای محدود کردن کل یک نمونه، به Workflow یک Run Timeout بدهید:

```typescript
@Workflow('order-fulfilment', { timeout: '30d' })
```

مهلت برابر زمان شروع نمونه به‌علاوهٔ Timeout است که به‌عنوان `deadline` همراه نمونه ذخیره می‌شود؛ بنابراین در طول راه‌اندازی‌های مجدد و Deployها حفظ می‌شود و یک نمونهٔ متوقف‌شده حتی اگر Sleep یا Wait آن دیرتر تمام شود، برای آن بیدار می‌شود. به‌محض گذشت مهلت، نمونه در فراخوانی بعدی `ctx` متوقف می‌شود (Step در حال اجرا ابتدا به پایان می‌رسد)، Compensationهای آن اجرا می‌شوند و با `WorkflowTimeoutError` به‌صورت `failed` پایان می‌یابد. Compensationها محدود به این مهلت نیستند. در اینجا Wait پس از 3 روز منقضی می‌شود و Sleep برابر 7 روز است، بنابراین 30 روز یک حاشیهٔ امن است. `start()` نیز گزینهٔ `timeout` را می‌پذیرد که مقدار Decorator را برای همان نمونه بازنویسی می‌کند.

#### لغو و مدیریت Workflowها

##### امکان لغو سفارش برای تیم پشتیبانی

یک Route به نام `cancel()` به `OrdersController` اضافه کنید و `ConflictException` و `HttpCode` را به Import آن از `@nestjs/common` بیفزایید. `OrdersService.markCancelled()` وضعیت سفارش را تنظیم می‌کند:

```typescript
@@filename(orders/orders.controller)
// Customer support only: protect it with your staff guard.
@Post(':id/cancel')
@HttpCode(202)
async cancel(@Param('id') id: string, @Body('reason') reason: string) {
  const order = await this.ordersService.findOne(id);
  if (order.status === 'delivered') {
    throw new ConflictException(`Order ${id} was delivered. Start a return instead.`);
  }
  // accepted is false if the fulfilment already ended or was already cancelled.
  const { accepted } = await this.workflowClient.cancel(fulfilmentId(id), reason);
  if (accepted) {
    await this.ordersService.markCancelled(id);
  }
  return { accepted };
}
```

`cancel()` یک پرچم تنظیم می‌کند. یک نمونهٔ متوقف‌شده بلافاصله بیدار می‌شود. یک نمونهٔ در حال اجرا اجازه می‌دهد Step فعلی‌اش تمام شود و در فراخوانی بعدی `ctx` متوقف می‌شود. (نمونهٔ در حال اجرا در Process دیگر، در تمدید بعدی Lease خود، ظرف یک‌سوم `leaseDuration`، متوجه این پرچم می‌شود.) در هر حال، Compensationهای Stepهای تکمیل‌شده به ترتیب معکوس اجرا می‌شوند و نمونه با دلیل لغو به‌عنوان پیام خطای خود به‌صورت `cancelled` پایان می‌یابد. `cancel()` نمونه را همراه با یک پرچم `accepted` برمی‌گرداند. این پرچم زمانی `false` است که نمونه پیش‌تر تکمیل شده یا شکست خورده باشد، در حال انجام Compensation برای یک شکست باشد، یا پیش‌تر درخواست لغو یا Terminate برای آن ثبت شده باشد. لغو دوم هیچ تغییری نمی‌دهد و دلیل اول حفظ می‌شود.

به‌محض اینکه شرکت حمل‌ونقل تحویل را گزارش کرده باشد، Route پاسخ `409` می‌دهد، زیرا پشتیبانی باید به‌جای آن فرایند مرجوعی را آغاز کند. Workflow به آن بررسی وابسته نیست. لغوی که پس از `ctx.commit('delivered')` به آن برسد، درخواست نظر را متوقف می‌کند و هیچ وجهی برنمی‌گرداند. اگر Workflow پیش از مصرف رویداد تحویل، درخواست لغو را دریافت کند، همچنان وجه را برمی‌گرداند، زیرا هنوز به نقطهٔ بی‌بازگشت نرسیده است.

##### معنای هر وضعیت

Field `status` یک نمونه می‌گوید در حال انجام چه کاری است و آیا به دخالت شما نیاز دارد یا نه:

| وضعیت | معنا | اقدام لازم |
| --- | --- | --- |
| `pending` | شروع شده اما هنوز توسط Worker تصاحب نشده است. نمونه‌ای که `pending` بماند منتظر یک Slot هم‌زمانی یا جا در پنجرهٔ Rate Limit است، یا نسخه‌ای دارد که هیچ Worker فعالی آن را ثبت نکرده است | تا زمانی که یک محدودیت آن را نگه داشته، هیچ. در غیر این صورت، یک Worker با آن نسخه Deploy کنید یا نمونه را حذف کنید |
| `running` | یک Worker Lease آن را در اختیار دارد و در حال اجرای آن است | هیچ. `cancel()` آن را در فراخوانی بعدی `ctx` متوقف می‌کند و `terminate()` آن را بدون اجرای Compensation متوقف می‌کند |
| `suspended` | روی یک Sleep، یک Wait یا Backoff یک تلاش مجدد متوقف شده تا `wakeAt` یا یک Signal | هیچ. یک Signal یا `cancel()` آن را بیدار می‌کند |
| `compensating` | در حال خنثی کردن اثر Stepهای تکمیل‌شده پس از یک شکست یا لغو | هیچ: به‌صورت `failed`، `cancelled` یا `compensation_failed` پایان می‌یابد. `terminate()` عملیات جبرانی را متوقف می‌کند |
| `completed` | تمام‌شده، با نتیجهٔ `run()` به‌عنوان `output` آن | هیچ، تا زمانی که سیاست نگهداری آن را پاک‌سازی کند |
| `cancelled` | لغوشده پس از اجرای Compensationها، یا Terminate شده بدون آن‌ها (`error.name` برابر `WorkflowTerminatedError` است). `error.message` دلیل آن است | هیچ، تا زمانی که سیاست نگهداری آن را پاک‌سازی کند |
| `failed` | یک Step از تلاش دست کشیده، `ctx.fail()` فراخوانی شده، Run Timeout گذشته یا Journal به حد مجازش رسیده و سپس Compensationها اجرا شده‌اند. یا یک خطای تعریف (مانند زمانی که یک Deploy باعث اختلال در Replay می‌شود) آن را بدون Compensation به شکست کشانده است | اگر هیچ Compensation اجرا نشده، علت را برطرف و آن را Retry کنید. در غیر این صورت کار تمام است: اثر Stepهای تکمیل‌شده خنثی شده است |
| `compensation_failed` | یک عملیات جبرانی در نیمه‌راه متوقف شده است. `error` خطای اصلی است همراه با خطای خود Compensation در `error.compensation` | علت را برطرف کنید (مانند API انبار که از دسترس خارج بوده) و آن را Retry کنید. یا عملیات جبرانی را به‌صورت دستی تکمیل و نمونه را حذف کنید |

##### Retry، حذف یا Terminate

`WorkflowClient` اقدام‌های ستون آخر جدول را فراهم می‌کند. آن‌ها را از یک Route مخصوص کارکنان یا یک Script فراخوانی کنید:

```typescript
await this.workflowClient.retry(fulfilmentId(orderId));
await this.workflowClient.delete(fulfilmentId(orderId));
await this.workflowClient.terminate(fulfilmentId(orderId), 'Refunded by hand after a chargeback.');
```

- **`retry()`** یک نمونهٔ `failed` را دوباره از روی Journal آن اجرا می‌کند: Stepهای تکمیل‌شده نتایج خود را برمی‌گردانند، Step شکست‌خورده سهمیهٔ تلاش‌های خود را پس می‌گیرد و Sleepها و Waitهایی که نمونه نیمه‌کاره رها کرده بود از نو شروع می‌شوند. اگر یک Deploy باعث اختلال در Replay شده باشد، پس از اجرای کد اصلاح‌شده می‌توان اجرای نمونه را دوباره امتحان کرد. این متد نمونه‌ای را که Compensationهای آن اجرا شده‌اند رد می‌کند، زیرا ادامهٔ اجرا به نتایج عملیاتی وابسته است که اثرشان خنثی شده است: به‌جای آن یک نمونهٔ جدید شروع کنید. نمونه‌ای که از Run Timeout خود گذشته به یک مهلت جدید در گزینهٔ `timeout` (محاسبه‌شده از اکنون) یا `false` برای نداشتن مهلت نیاز دارد. یک نمونهٔ `compensation_failed` آن Compensationهایی را که تکمیل نشده‌اند دوباره اجرا می‌کند، هر کدام با سهمیهٔ تلاش تازه، و همان‌طور که قرار بود پایان می‌یابد: `failed` یا `cancelled`.
- **`delete()`** یک نمونهٔ تمام‌شده را همراه با Journal آن حذف می‌کند. نمونهٔ ناتمام به گزینهٔ `force` نیاز دارد و بدون اجرای Compensationها حذف می‌شود: از آن برای نمونه‌ای استفاده کنید که دیگر هیچ Worker نمی‌تواند آن را اجرا کند، مانند نمونه‌ای از نسخه‌ای که دیگر Deploy نمی‌کنید.
- **`cancel()`**، همان‌طور که بالا گفته شد، نمونه‌ای را که هنوز در حال اجرا است متوقف می‌کند و Compensationهای آن را اجرا می‌کند.
- **`terminate()`** نمونه‌ای را بدون اجرای Compensationهای آن متوقف می‌کند. از این متد زمانی استفاده کنید که انجام عملیات جبرانی مجاز یا ممکن نباشد، مانند سفارشی که پشتیبانی پیش‌تر به‌صورت دستی وجه آن را برگردانده است. یک نمونهٔ متوقف‌شده بلافاصله، یک نمونهٔ در حال اجرا در فراخوانی بعدی `ctx` و یک نمونهٔ در حال Compensation پس از پایان Compensation جاری متوقف می‌شود. این نمونه به‌صورت `cancelled` با یک `WorkflowTerminatedError` پایان می‌یابد که پیام آن همان دلیل است (و بدون دلیل برابر `Terminated.`). این دستور پس از `cancel()` نیز پذیرفته می‌شود و جایگزین آن می‌شود، و `cancel()` پس از آن رد می‌شود. فرزندان آن طبق `parentClose` رفتار می‌کنند، مانند هر پایان دیگر.

`retry()` و `delete()` اگر وضعیت نمونه اجازهٔ اجرای این عملیات را ندهد یا تغییر دیگری هم‌زمان روی نمونه اعمال شود، یک `WorkflowStateError` با `status` برابر `409` پرتاب می‌کنند. یک Retry با نام `$retry:1`، `$retry:2` و ادامهٔ آن، همراه با وضعیت و خطایی که Retry کرده، در Journal ثبت می‌شود و هر دو اقدام با نام `workflow-retried` و `workflow-deleted` Emit می‌شوند.

##### پاک‌سازی نمونه‌های تمام‌شده

نمونه‌های تمام‌شده همراه با Journalهای خود باقی می‌مانند تا زمانی که آن‌ها را پاک‌سازی کنید. `purge()` نمونه‌هایی را که از پایان اجرای آن‌ها بیش از مدت تعیین‌شده در گزینهٔ `olderThan` گذشته است به‌صورت دسته‌ای حذف می‌کند و همچنین Signalهایی را که دیگر هیچ نمونه‌ای نمی‌تواند دریافت کند پاک می‌کند. یک نمونه تنها Signalهایی را می‌گیرد که پس از شروع آن ارسال شده باشند، بنابراین به‌محض اینکه تمام نمونه‌های ناتمام پس از یک Signal شروع شده باشند و آن Signal از `olderThan` قدیمی‌تر باشد، حذف می‌شود؛ جدیدترین Signal همیشه باقی می‌ماند. نمونه‌های `compensation_failed` منتظر بررسی انسانی هستند، بنابراین تنها زمانی پاک‌سازی می‌شوند که آن‌ها را در گزینهٔ `status` فهرست کنید. آن را هر شب، روی یک نمونه از برنامهٔ خود، با `@Cron()` از `@nestjs/schedule` و `@OnOneInstance()` از [`@nestjs/locks`](/reliability/locks) اجرا کنید:

```typescript
@Injectable()
export class WorkflowRetentionJob {
  constructor(private readonly workflowClient: WorkflowClient) {}

  @Cron('30 3 * * *')
  @OnOneInstance({ key: 'workflows:purge' })
  async purge() {
    return this.workflowClient.purge({ olderThan: '30d' });
  }
}
```

`purge()` با تعداد `instances` و `signals` حذف‌شده و همچنین پنجره‌های Rate Limit تمام‌شده (`rateLimits`) به نتیجه می‌رسد. تا زمانی که Signal ذخیره است، `id` آن از ثبت مجددش جلوگیری می‌کند، بنابراین `olderThan` را طولانی‌تر از پنجرهٔ ارسال مجدد هر فرستنده (مانند تلاش‌های مجدد Webhook شرکت حمل‌ونقل) نگه دارید.

#### محدودیت‌ها، فرزندان و کارهای دسته‌ای

##### محدود کردن تعداد اجراهای هم‌زمان

یک Worker هر نمونهٔ سررسیدشده‌ای را که برایش جا داشته باشد اجرا می‌کند. سه گزینه در میان تمام Workerها تعیین می‌کنند چه چیزی و با چه ترتیبی اجرا شود: محدودیت هم‌زمانی، Rate Limit و اولویت. فرایند تکمیل سفارش دو مورد اول را در `@Workflow()` تنظیم می‌کند:

```typescript
@@filename(orders/order-fulfilment.workflow)
@Workflow('order-fulfilment', {
  // One execution per customer at a time, so two of their orders never charge their card at once.
  concurrency: { limit: 1, key: (order: Order) => order.userId },
  // Each execution sends the payment provider one request at most: a charge, or a refund.
  rateLimit: { max: 10, duration: '1s' },
})
```

**هم‌زمانی.** `concurrency` تعداد نمونه‌هایی را که هم‌زمان اجرا می‌شوند محدود می‌کند: یک `limit` برای کل Workflow یا یک `limit` به‌ازای هر کلید با تابع `key` (در اینجا شناسهٔ مشتری). در یک آرایه می‌توانید از هر نوع محدودیت یک مورد تعیین کنید. یک نمونه تنها زمانی Slot را اشغال می‌کند که در حال اجرا باشد (از جمله هنگام اجرای Compensationها)، نه هنگام Sleep یا Wait: این محدودیت از سامانه‌هایی که Stepها صدا می‌زنند محافظت می‌کند و سفارشی که روزها متوقف مانده جلوی کسی را نمی‌گیرد. اگر Process از کار بیفتد پس از انقضای Leaseهای خود، Slotهای خود را آزاد می‌کند. نمونه‌های فراتر از محدودیت همچنان سررسیدشده باقی می‌مانند و منتظر Slot می‌مانند (با اولویت قدیمی‌ترین سررسید)، و Worker از کلیدهایی که ظرفیتشان پر شده است می‌گذرد تا سفارش‌های زیاد یک مشتری مانع پردازش سفارش مشتری دیگر نشود. کلید هنگام شروع نمونه از روی ورودی محاسبه می‌شود و گزینهٔ `concurrencyKey` در `start()` برای Workflow دارای محدودیت کلیدی، کلید دیگری تعیین می‌کند.

**Rate Limitها.** `rateLimit` تعداد اجراهایی را که در هر پنجره شروع می‌شوند محدود می‌کند: `max` به‌ازای هر `duration` برای Workflow یا به‌ازای هر کلید با تابع `key` که گزینهٔ `rateLimitKey` در `start()` آن را بازنویسی می‌کند. هر اجرا شمرده می‌شود؛ چه نخستین اجرا و چه هر ازسرگیری پس از Sleep، Signal، Backoff تلاش مجدد یا لغو، زیرا هر کدام می‌تواند سامانه‌ای را که محدودیت از آن محافظت می‌کند صدا بزند. تکمیل سفارش در هر اجرا حداکثر یک درخواست به ارائه‌دهندهٔ پرداخت می‌فرستد، بنابراین این گزینه درخواست‌های آن و همچنین اجراهایی را که درخواستی نمی‌فرستند محدود می‌کند. یک پنجره با نخستین اجرا پس از پایان پنجرهٔ قبلی باز می‌شود و تا زمان بسته شدن `max` اجرا را می‌پذیرد، بنابراین دو پنجرهٔ پشت سر هم می‌توانند در طول یک `duration` دو برابر `max` را بپذیرند. اگر ارائه‌دهندهٔ پرداخت 20 درخواست در ثانیه را مجاز می‌داند، محدودیت را روی 10 تنظیم کنید.

**اولویت‌ها.** گزینهٔ `priority` در `start()` تعیین می‌کند چه چیزی اول Claim شود: کمترین عدد اولویت، و سپس بیشترین تأخیر از سررسید. این یک عدد صحیح از 1 تا 2,097,151 است و نمونه‌های شروع‌شده بدون اولویت، پیش از همهٔ نمونه‌های دارای اولویت قرار می‌گیرند. سفارش‌های فوری اول انجام می‌شوند:

```typescript
@@filename(orders/orders.service)
const fulfilment = await this.workflowClient.start(OrderFulfilmentWorkflow, order, {
  id: fulfilmentId(order.id),
  transaction: tx,
  // Lower runs first: express orders before standard ones.
  priority: order.shipping === 'express' ? 1 : 2,
});
```

ازآنجاکه نمونه‌های بدون اولویت اول انجام می‌شوند، به‌محض اینکه سفارش‌ها اولویت بگیرند، سایر کارها نیز برای قرار گرفتن پس از آن‌ها به اولویت نیاز دارند: Schedule مربوط به Batch فاکتورها در بخش [اجرای Workflowها طبق Schedule](/reliability/workflows#اجرای-workflowها-طبق-schedule) عدد 10 را به آن می‌دهد. هر نمونه اولویت خود را در تمام اجراها حفظ می‌کند و فرزندان آن را از والد خود به ارث می‌برند. اولویت‌ها سخت‌گیرانه هستند: جریان پیوستهٔ سفارش‌های فوری، سفارش‌های عادی را عقب نگه می‌دارد. `@StartOn()` همین گزینه را می‌پذیرد، همان‌طور که در [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) نشان داده شده است.

محدودیت‌ها از بالاترین نسخهٔ ثبت‌شدهٔ Workflow می‌آیند و روی تمام نسخه‌های آن اعمال می‌شوند، و هر Process محدودیت‌های کدی را که اجرا می‌کند اعمال می‌کند؛ بنابراین هر تغییری در آن‌ها را همه‌جا Deploy کنید. تعداد نمونه‌هایی که Workerها Claim می‌کنند هرگز از حد مجاز بیشتر نمی‌شود، اما ممکن است موقتاً کمتر باشد. وقتی Workerها هم‌زمان Poll می‌کنند، ممکن است پر شدن ظرفیت یک پنجرهٔ کوتاه به چند Poll نیاز داشته باشد، و با داشتن هم‌زمان کلید هم‌زمانی و کلید Rate Limit، نمونه‌ای که به‌دلیل محدودیت یکی از کلیدها نادیده گرفته شده باشد، منتظر Claim بعدی می‌ماند. Claimها همچنین نمونه‌های سررسیدشده را بر اساس اولویت مرتب می‌کنند که Index روی `wake_at` آن را فراهم نمی‌کند: هزینهٔ این مرتب‌سازی برای تعداد کمی نمونهٔ سررسیدشده ناچیز است، اما با انباشته شدن تعداد زیادی نمونه محسوس می‌شود. `drain()` هنگامی که دیگر هیچ موردی نتواند شروع شود متوقف می‌شود.

##### شروع Child Workflowها

فرایند ارسال حالا مراحل بیشتری دارد. برای دریافت بسته توسط شرکت حمل‌ونقل وقت رزرو کنید، در صورت لغو عملیات سفارش رزرو را لغو کنید و سپس منتظر تحویل یا بازگشت بمانید. این خود یک فرایند مستقل با Stepها، تلاش‌های مجدد و وضعیت اختصاصی خودش است؛ بنابراین Workflow اختصاصی خودش را به آن بدهید و آن را به‌عنوان **فرزند** تکمیل سفارش اجرا کنید:

```typescript
@@filename(shipping/shipment.workflow)
import { Workflow, type WorkflowContext, type WorkflowRunner } from '@nestjs/workflows';
import type { Order } from '../orders/order.js';
import { shipmentDelivered, shipmentReturned, type CarrierEvent } from './carrier-event.js';
import { CarrierClient } from './carrier.client.js';

/** Books the carrier's pickup, and waits for the delivery: a child of the order's fulfilment. */
@Workflow('shipment')
export class ShipmentWorkflow implements WorkflowRunner<Order, CarrierEvent> {
  constructor(private readonly carrierClient: CarrierClient) {}

  async run(ctx: WorkflowContext, order: Order): Promise<CarrierEvent> {
    await ctx.step(
      'book-pickup',
      ({ idempotencyKey }) => this.carrierClient.bookPickup(order, idempotencyKey),
      { compensate: ({ pickupId }) => this.carrierClient.cancelPickup(pickupId) },
    );

    const outcome = await ctx.waitForAny('await-delivery', {
      delivered: ctx.signalWait(shipmentDelivered, { key: order.id }),
      returned: ctx.signalWait(shipmentReturned, { key: order.id }),
      timedOut: ctx.timer('3d'),
    });
    if (outcome.key === 'returned') {
      ctx.fail(`The carrier returned order ${order.id} to the warehouse.`);
    }
    if (outcome.key === 'timedOut') {
      ctx.fail(`Order ${order.id} was not delivered within 3 days.`);
    }
    return outcome.value;
  }
}
```

`CarrierClient` جایگزینی برای API رزرو شرکت حمل‌ونقل است که مانند ارائه‌دهندهٔ پرداخت، به یک Idempotency Key تکراری همان رزرو نخست را برمی‌گرداند. در تکمیل سفارش، فرزند جای Wait را می‌گیرد:

```typescript
@@filename(orders/order-fulfilment.workflow)
// Starts the shipment, and waits for it to end: its delivery, or a ChildWorkflowFailedError.
const delivery = await ctx.executeChild(ShipmentWorkflow, order);
```

`ShipmentWorkflow` و `CarrierClient` را به‌عنوان Provider کنار Workflow تکمیل سفارش ثبت کنید. Webhook شرکت حمل‌ونقل تغییر نمی‌کند: همچنان با شناسهٔ سفارش Signal می‌فرستد، اما اکنون نمونهٔ Workflow ارسال منتظر آن است.

- **`ctx.executeChild()`** فرزند را شروع می‌کند و منتظر پایان آن می‌ماند. هر دو با نام‌های `$child:<id>` و `$result:<id>` در Journal ثبت می‌شوند تا Replay به‌جای شروع یک فرزند دیگر همان فرزند را برگرداند و تکمیل سفارش در این میان متوقف شود. `ctx.startChild()` تنها آن را شروع می‌کند و یک Handle برمی‌گرداند: `result()` آن منتظر فرزند می‌ماند و این Handle می‌تواند شرطی در `waitForAny()` باشد تا فرزند را با یک Timer یا Signal به رقابت بگذارد.
- **شناسه‌ها.** شناسهٔ یک فرزند به‌صورت پیش‌فرض ترکیبی از شناسهٔ والد، نام Workflow و شمارندهٔ فرزندان آن Workflow در این اجرا است، مانند `order-71e1973d/shipment#1`. به فرزندانی که از شاخه‌های موازی شروع می‌شوند گزینهٔ `id` برگرفته از داده‌های خود بدهید تا Replay (که ممکن است به ترتیب دیگری به آن‌ها برسد) هر کدام را پیدا کند.
- **شکست‌ها.** اگر فرزند شکست بخورد، لغو یا Terminate شود، `executeChild()` یک `ChildWorkflowFailedError` با `status` آن و خطای آن به‌عنوان `cause` پرتاب می‌کند. اگر گرفته نشود، مانند هر خطای دیگری تکمیل سفارش را به شکست می‌کشاند: وقتی بسته برمی‌گردد، ابتدا Workflow ارسال شکست می‌خورد و Compensation آن رزرو حمل را لغو می‌کند. سپس Workflow تکمیل سفارش شکست می‌خورد و Compensationهای آن وجه را برمی‌گردانند و موجودی را آزاد می‌کنند. آن را بگیرید تا راه دیگری را امتحان کنید، مانند شرکت حمل‌ونقل دیگر.
- **`parentClose`** تعیین می‌کند چه بر سر فرزندی بیاید که هنگام پایان یافتن والد یا شروع Compensation آن هنوز در حال اجرا است: `'cancel'` (پیش‌فرض) آن را لغو می‌کند و Compensationهای آن اجرا می‌شوند؛ `'terminate'` آن را بدون Compensation متوقف می‌کند؛ `'abandon'` آن را در حال اجرا رها می‌کند. هنگامی که پشتیبانی سفارش را لغو کند، ارسال سفارش و در پی آن رزرو دریافت بسته نیز لغو می‌شود.
- یک فرزند اولویت والد خود را به ارث می‌برد مگر اینکه به `startChild()` اولویتی داده شود، و گزینه‌های `concurrencyKey` و `rateLimitKey` را مانند `start()` می‌پذیرد. `getStatus()` با گزینهٔ `children` فرزندان یک نمونه را (هر کدام با `parentId` آن) فهرست می‌کند و `list()` بر اساس `parentId` در میان آن‌ها صفحه‌بندی می‌کند.

##### Stepهای طولانی‌مدت

یک Step می‌تواند ساعت‌ها اجرا شود. در طول اجرا، Worker به‌طور پیوسته Lease را در پس‌زمینه تمدید می‌کند. برای کارهای دسته‌ای طولانی، پیشرفت را Checkpoint کنید تا از کار افتادن، Job را از صفر شروع نکند. در اینجا یک Batch ماهانه فاکتورها را صفحه به صفحه تولید می‌کند:

```typescript
@@filename(invoices/invoice-batch.workflow)
import { Workflow, type WorkflowContext, type WorkflowRunner, type WorkflowStepContext } from '@nestjs/workflows';
import { InvoicesService } from './invoices.service.js';

interface Checkpoint {
  cursor: number | null;
  rendered: number;
}

@Workflow('invoice-batch')
export class InvoiceBatchWorkflow implements WorkflowRunner<{ month: string }, { rendered: number }> {
  constructor(private readonly invoicesService: InvoicesService) {}

  async run(ctx: WorkflowContext, { month }: { month: string }) {
    return ctx.step(
      'render-invoices',
      async ({ progress, heartbeat, signal }: WorkflowStepContext<Checkpoint>) => {
        // After a crash, the next attempt starts from the last checkpoint.
        let { cursor, rendered } = progress ?? { cursor: 0, rendered: 0 };
        while (cursor !== null) {
          const page = await this.invoicesService.renderPage(month, cursor, signal);
          cursor = page.nextCursor;
          rendered += page.rendered;
          await heartbeat({ cursor, rendered });
        }
        return { rendered };
      },
      { heartbeatTimeout: '2m' },
    );
  }
}
```

- `heartbeat(progress)` Checkpoint را در Journal می‌نویسد. اگر تلاش از کار بیفتد، تلاش بعدی آن را در `progress` دریافت می‌کند. تعیین نوع پارامتر به‌صورت `WorkflowStepContext<Checkpoint>` نوع هر دو را مشخص می‌کند. صفحه‌ای که در حال پردازش بوده دوباره تولید می‌شود، بنابراین `renderPage()` باید به‌جای افزودن به انتها، بازنویسی کند.
- `heartbeatTimeout` تلاشی را که فراخوانی `heartbeat()` را متوقف کرده (مانند تلاشی که روی یک Socket معلق گیر کرده درحالی‌که Process هنوز زنده است) به شکست می‌کشاند. گزینهٔ `timeout` کل مدت تلاش را محدود می‌کند.
- `signal` هنگام خاموش شدن، از دست رفتن Lease و این Timeoutها Abort می‌شود. آن را به I/O خود ارسال کنید.

یک Schedule در پایین این Batch را هر ماه شروع می‌کند. اگر کار باید در Processهای جداگانه اجرا شود (مانند یک Pool از PDF Rendererها)، آن را از درون یک Step به یک Queue در [BullMQ](/application/queues) بسپارید و منتظر بمانید تا Job پایان کار را با یک Signal اعلام کند. شناسهٔ Job برابر `idempotencyKey` همان Step است تا در صورت اجرای مجدد Step، آن Job دو بار در صف قرار نگیرد:

```typescript
await ctx.step('enqueue-render', async ({ idempotencyKey }) => {
  await this.invoicesQueue.add('render', { month }, { jobId: idempotencyKey });
});
const rendered = await ctx.waitForSignal('await-render', invoicesRendered, { key: month, timeout: '6h' });
```

پردازندهٔ Queue پس از پایان Job گزارش می‌دهد:

```typescript
await this.workflowClient.signal(invoicesRendered, result, { key: job.data.month, id: job.id });
```

مقدار `id` باعث می‌شود اگر BullMQ همان Job را دوباره اجرا کند، Signal تنها یک بار ذخیره شود، و اگر یک Job پیش از رسیدن Workflow به Wait تمام شود، همچنان شمرده می‌شود، زیرا Signalها پایدار هستند.

##### اجرای Workflowها طبق Schedule

فاکتورها روز اول هر ماه سررسید می‌شوند. به‌جای استفاده از Cron Job برای شروع Batch، یک Schedule روی Workflow تعریف کنید:

```typescript
@@filename(invoices/invoice-batch.workflow)
import { Workflow, type WorkflowContext, type WorkflowRunner, type WorkflowStepContext } from '@nestjs/workflows';

/** The month before the one `at` falls in, in UTC ('2026-09' in October 2026): 02:00 on the 1st in New York is the 1st in UTC too. */
const lastMonth = (at: number) => new Date(new Date(at).setUTCDate(0)).toISOString().slice(0, 7);

@Workflow('invoice-batch', {
  schedules: [
    {
      id: 'monthly-invoices',
      // At 02:00 on the 1st of every month, in the store's time zone: last month's invoices.
      cron: '0 2 1 * *',
      tz: 'America/New_York',
      // A deploy or an outage at 02:00 delays the batch instead of skipping a month.
      missed: 'once',
      // After the orders (express 1, standard 2): without a priority, it would go before them.
      priority: 10,
      input: ({ at }) => ({ month: lastMonth(at) }),
    },
  ],
})
export class InvoiceBatchWorkflow implements WorkflowRunner<{ month: string }, { rendered: number }> {
  // ...as before
}
```

هر نمونهٔ Worker که کد آن این Schedule را تعریف کرده باشد رخدادهای آن را شروع می‌کند، و هر رخداد یک نمونه شروع می‌کند، فارغ از تعداد Workerها: شناسهٔ آن ترکیبی از شناسهٔ Schedule و زمان رخداد است، مانند `monthly-invoices@2026-10-01T06:00:00.000Z`. تابع `input` اطلاعات رخداد، `id` مربوط به Schedule و زمان `at` آن را دریافت می‌کند و نمونه نیز همین اطلاعات را در `ctx.schedule` می‌گیرد که برای نمونه‌های شروع‌شده به روش دیگر `null` است.

- **زمان اجرا.** `cron` دارای 5 Field (یا 6 Field با ثانیه در ابتدا)، `every` یک بازهٔ ثابت و `rrule` یک قاعدهٔ تکرار RFC 5545 است. زمان‌ها به وقت محلی در `tz` (به‌صورت پیش‌فرض UTC) هستند، بنابراین Batch پیش و پس از تغییر ساعت تابستانی در نیویورک ساعت 02:00 شروع می‌شود. وقتی ساعت‌ها عقب کشیده می‌شوند، زمان محلی‌ای که دو بار رخ می‌دهد تنها یک بار (بار اول) اجرا می‌شود؛ بنابراین یک Schedule ساعتی در تکرار دوم آن ساعت اجرا نمی‌شود. وقتی ساعت‌ها جلو کشیده می‌شوند، زمانی که وجود ندارد همچنان به اندازهٔ پرش ساعت دیرتر اجرا می‌شود: 02:30 ساعت 03:30 اجرا می‌شود. `every` گزینهٔ `tz` نمی‌پذیرد و صرف‌نظر از منطقهٔ زمانی یک بازهٔ ثابت را تکرار می‌کند. `startAt`، `endAt` و `limit` یک Schedule را محدود می‌کنند.
- **`missed`** تعیین می‌کند با رخدادهایی که هنگام Deploy یا قطعی هیچ Worker برای شروع آن‌ها فعال نبوده چه شود. `'skip'` (پیش‌فرض) تنها در صورتی یکی را شروع می‌کند که Worker ظرف یک دقیقه از زمان آن پیدایش کند؛ `'once'` آخرین آن‌ها را شروع می‌کند؛ `'all'` تک‌تک آن‌ها (حداکثر 100 مورد آخر) را شروع می‌کند و به `overlap: 'allow'` نیاز دارد. رخدادهایی که از آن‌ها عبور می‌شود در رویداد `schedule-skipped` گزارش می‌شوند.
- **`overlap`** تعیین می‌کند یک رخداد درحالی‌که نمونه‌ای از همین Schedule هنوز ناتمام است چه کار کند: `'skip'` (پیش‌فرض) از آن عبور می‌کند و رویداد `schedule-skipped` می‌دهد؛ `'allow'` در هر حال آن را شروع می‌کند؛ `'cancel-previous'` نمونهٔ در حال اجرا را لغو می‌کند؛ `'buffer-one'` آن را به‌محض پایان نمونهٔ در حال اجرا شروع می‌کند.

یک Schedule تعریف‌شده متعلق به کد است، از جمله هنگام Rolling Deploy که کد قدیمی و جدید کنار هم اجرا می‌شوند. هر Process هنگام شروع، Scheduleهایی را که Workflowهای آن تعریف کرده‌اند ذخیره می‌کند و تا زمانی که Worker آن اجرا می‌شود هر دقیقه آن‌ها را تأیید می‌کند. اگر Schedule در کد یک Process تعریف نشده باشد یا نسخهٔ جدیدتر Workflow آن را به شکل دیگری تعریف کرده باشد، آن Process تا زمانی که Process دیگری Schedule را تأیید می‌کند، آن را تغییر نمی‌دهد. اگر پنج دقیقه بگذرد و هیچ‌یک از Processها آن را تأیید نکنند، هر Process Schedule تعریف‌نشده در کد خودش را (فارغ از اینکه Workflow مربوط به آن Schedule را اجرا کند یا نه) حذف می‌کند و تعریف دیگر را با تعریف خودش جایگزین می‌کند. بنابراین یک Pod قدیمی که در میانهٔ Rollout راه‌اندازی مجدد شود کاری به Scheduleهای اضافه‌شده در کد جدید یا تغییریافته در نسخهٔ جدید ندارد، Schedule حذف‌شده در یک Deploy حدود پنج دقیقه پس از توقف آخرین Process کد قدیمی حذف می‌شود (حتی وقتی Deploy کل Workflow آن را حذف کرده باشد) و یک Rollback تعریف قدیمی را برمی‌گرداند.

Processهای کدهای دیگر روی همان پایگاه‌داده (مانند Workerهای Workflowهای دیگر) نیز وقتی به مدت پنج دقیقه هیچ Worker دارای کد تعریف‌کنندهٔ یک Schedule اجرا نشده باشد (مانند زمان Scale شدن آن‌ها به صفر) آن Schedule را حذف می‌کنند. Process بعدی که کدش آن را تعریف کرده باشد هنگام شروع دوباره آن را ذخیره می‌کند و Schedule از نو شروع می‌شود: از رخداد بعدی خود، در حالت فعال و با شمارش اجراها از صفر.

`WorkflowClient.schedules` که با نام `WorkflowSchedules` نیز قابل‌تزریق است، Scheduleها را در زمان اجرا مدیریت می‌کند. `trigger('monthly-invoices')` همین حالا یک رخداد را صرف‌نظر از مقدار `overlap` و حتی هنگام مکث Schedule با زمان اکنون به‌عنوان `at` شروع می‌کند. `pause()` رخدادها را تا فراخوانی `resume()` متوقف می‌کند که از نخستین رخداد پس از اکنون ادامه می‌دهد. `preview()` رخدادهای بعدی را به میلی‌ثانیهٔ Epoch برمی‌گرداند و `get()` و `list()` Scheduleها را می‌خوانند. هر Schedule که در کد تعریف نشده باشد (مانند یک Schedule به‌ازای هر مشتری) با `upsert()` ذخیره و با `remove()` حذف می‌شود، درحالی‌که نمونه‌هایی که شروع کرده همچنان به اجرا ادامه می‌دهند:

```typescript
await this.workflowClient.schedules.upsert(`reorder-reminder-${user.id}`, {
  workflow: ReorderReminderWorkflow,
  // Every 4 weeks, on Saturdays at 09:00 in the customer's time zone
  rrule: 'FREQ=WEEKLY;INTERVAL=4;BYDAY=SA;BYHOUR=9;BYMINUTE=0',
  tz: user.timeZone,
  input: { userId: user.id },
});
```

`upsert()` و `remove()` هر Schedule تعریف‌شده در کد را رد می‌کنند، زیرا آن را باید در کد تغییر دهید.

##### انتظار برای نتیجه

بیشتر فراخوانی‌کنندگان یک Workflow را شروع می‌کنند و به کار خود ادامه می‌دهند. برخی به نتیجهٔ آن نیاز دارند: حسابداری که فاکتورهای یک ماه را همین حالا، پیش از تولید توسط Schedule، می‌خواهد یک Route را صدا می‌زند که آن‌ها را تولید می‌کند و تعداد را برمی‌گرداند. `startAndWait()` نمونه را شروع می‌کند و منتظر پایان آن می‌ماند:

```typescript
@@filename(invoices/invoices.controller)
import { Controller, HttpCode, Param, Post, Res } from '@nestjs/common';
import { WorkflowClient, WorkflowResultTimeoutError } from '@nestjs/workflows';
import type { Response } from 'express';
import { InvoiceBatchWorkflow } from './invoice-batch.workflow.js';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly workflowClient: WorkflowClient) {}

  // Accounting only: protect it with your staff guard.
  @Post(':month')
  @HttpCode(200)
  async render(@Param('month') month: string, @Res({ passthrough: true }) response: Response) {
    try {
      // One batch per month: calling again, while it runs or after it ended, waits for the same one.
      return await this.workflowClient.startAndWait(InvoiceBatchWorkflow, { month }, { id: `invoices-${month}` }, { timeout: '30s' });
    } catch (error) {
      if (!(error instanceof WorkflowResultTimeoutError)) {
        throw error;
      }
      // The batch keeps running: answer now, and let the accountant call again later.
      response.status(202);
      return { rendering: true };
    }
  }
}
```

- `startAndWait()` برابر `start()` و سپس `result()` است که منتظر پایان یک نمونه می‌ماند و با خروجی آن به نتیجه می‌رسد. برای شناسه‌ای که از پیش نمونه‌ای دارد، منتظر همان نمونه می‌ماند؛ بنابراین اگر حسابدار در حین اجرای Batch یا پس از پایان آن دوباره Route را صدا بزند، همان Batch را می‌گیرد. گزینه‌های انتظار آرگومان چهارم هستند: `timeout` در آرگومان سوم همچنان Run Timeout نمونه می‌ماند.
- پس از گذشت `timeout` انتظار (بر اساس زمان واقعی نه ساعت Module)، با `WorkflowResultTimeoutError` رد می‌شود و نمونه به اجرا ادامه می‌دهد: Route پاسخ `202` می‌دهد. گزینهٔ `signal` هنگام Abort شدن انتظار را متوقف می‌کند، مانند زمانی که فراخوانی‌کننده ارتباط را قطع کند.
- هنگام خاموش شدن، انتظار تا زمانی که Worker Stepهای در حال اجرای خود را تمام کند (حداکثر تا `shutdownTimeout`) ادامه می‌یابد، بنابراین نمونه‌ای که در این میان تمام شود همچنان با نتیجهٔ خود پاسخ می‌دهد. سپس انتظار پیش از آنکه Nest HTTP Server را متوقف کند با یک `Error` رد می‌شود و Route بلافاصله (در اینجا با `500`) پاسخ می‌دهد به‌جای آنکه خاموش شدن را تا `timeout` انتظار معطل نگه دارد.
- نمونه‌ای که شکست خورده، لغو یا Terminate شده باشد با `WorkflowFailedError` رد می‌شود که `status` آن نحوهٔ پایان و `cause` آن خطای آن است. در اینجا پاسخ `500` است.
- `result()` منتظر یک نمونه بر اساس شناسهٔ آن (مانند نمونه‌ای که `trigger()` شروع کرده) می‌ماند، فارغ از اینکه کدام Process آن را اجرا می‌کند. `startAndWait()` گزینهٔ `transaction` را رد می‌کند، زیرا نمونه تنها پس از Commit شدن Transaction شما وجود دارد: `start()` را درون Transaction و `result()` را پس از Commit صدا بزنید.

#### Deploy ایمن تغییرات

Journal بر اساس نام کلیدگذاری می‌شود، بنابراین نام Stepها، Sleepها و Waitها قراردادی با تمام نمونه‌های در حال اجرا هستند. نام همچنین بخشی از Idempotency Key است.

فرض کنید `charge-payment` را به `charge-card` تغییر نام می‌دهید و Deploy می‌کنید. سفارشی که منتظر شرکت حمل‌ونقل بود از سر گرفته می‌شود، هیچ ورودی `charge-card` در Journal خود پیدا نمی‌کند و ممکن بود دوباره از کارت وجه برداشت کند، با کلیدی که ارائه‌دهندهٔ پرداخت هرگز ندیده است. پیش از اجرای نخستین Step جدید در یک اجرا، موتور بررسی می‌کند که کد به تمام Stepهای موجود در Journal رسیده باشد. در اینجا نرسیده است، بنابراین نمونه بدون برداشت وجه شکست می‌خورد:

```text
Instance "order-6d0f8c06" of workflow "order-fulfilment@1" does not match its journal:
"charge-payment", "reserve-stock", "await-delivery" were recorded by an earlier run but not
reached before the new step "charge-card". A deployed change renamed, removed or reordered steps.
Ship such changes as a new version (@Workflow(name, { version })) and keep the old class
registered until its instances finish.
```

Compensationهای آن نیز اجرا نمی‌شوند، زیرا توسط کدی تعریف شده‌اند که دیگر مطابقت ندارد. نمونه برای بررسی انسانی باقی می‌ماند. این بررسی تغییر Stepهایی را که نامشان یکسان مانده اما بدنه‌شان اکنون کار دیگری انجام می‌دهد، تشخیص نمی‌دهد.

برخی تغییرات نیازی به نسخهٔ جدید ندارند:

- تغییر بدنهٔ یک Step بدون تغییر معنای آن،
- افزودن Stepها پس از آخرین Step، Sleep یا Wait که دست‌کم یکی از نمونه‌های در حال اجرا به آن رسیده است،
- تغییر گزینه‌های Retry و Timeoutها.

هر تغییر دیگری به‌عنوان یک نسخهٔ جدید منتشر می‌شود. فرض کنید تیم بازاریابی بلافاصله پس از پرداخت یک تأییدیهٔ سفارش می‌خواهد. درج یک Step پیش از `reserve-stock` آنچه را یک Replay می‌بیند تغییر می‌دهد، بنابراین از کلاس یک رونوشت بگیرید و نسخهٔ آن را بالا ببرید:

```typescript
@@filename(orders/order-fulfilment-v2.workflow)
@Workflow('order-fulfilment', {
  version: 2,
  // The limits of the highest registered version apply to every version: keep them.
  concurrency: { limit: 1, key: (order: Order) => order.userId },
  rateLimit: { max: 10, duration: '1s' },
})
export class OrderFulfilmentWorkflowV2 implements WorkflowRunner<Order, FulfilmentResult> {
  // ...same constructor as version 1

  async run(ctx: WorkflowContext, order: Order): Promise<FulfilmentResult> {
    const charge = await ctx.step(
      'charge-payment',
      // ...unchanged
    );
    ctx.setStatus('paid');

    await ctx.step('send-order-confirmation', ({ idempotencyKey }) =>
      this.mailService.sendOrderConfirmation(order, idempotencyKey),
    );

    // ...the rest is unchanged from version 1
  }
}
```

هر دو کلاس را ثبت کنید. هر نمونه نسخه‌ای را که با آن شروع شده حفظ می‌کند و هر Worker تنها نسخه‌هایی را که ثبت کرده Claim می‌کند، بنابراین Podهای قدیمی و جدید می‌توانند در طول یک Rolling Deploy کنار هم اجرا شوند. نمونه‌های جدید روی بالاترین نسخهٔ ثبت‌شده شروع می‌شوند، حتی وقتی Controller همچنان `OrderFulfilmentWorkflow` را ارسال می‌کند، زیرا کلاس تنها نام Workflow را مشخص می‌کند. برای ثابت نگه داشتن روی یک نسخه، `version: 1` را به گزینه‌های `start()` اضافه کنید. پس از آنکه `list()` با نام Workflow، `version: 1` و وضعیت‌های ناتمام (`pending`، `running`، `suspended` و `compensating`) خالی برگشت، نسخهٔ 1 را حذف کنید.

##### قواعد کدنویسی Workflow

`run()` هر بار که نمونه‌ای از سر گرفته شود دوباره از ابتدا اجرا می‌شود. کد میان Stepها در هر اجرا دوباره اجرا می‌شود، بنابراین باید هر بار همان تصمیم‌ها را بگیرد:

- هر چیزی را که با دنیای بیرون تماس می‌گیرد یا از آن می‌خواند درون یک Step بگذارید: فراخوانی‌های HTTP، خواندن و نوشتن پایگاه‌داده، Feature Flagها.
- بیرون از Stepها به‌جای `Date.now()`، `Math.random()` و `randomUUID()` از `ctx.now()`، `ctx.random()` و `ctx.uuid()` استفاده کنید. نتایج این سه متد در Journal ثبت می‌شوند.
- درون `run()` تنها روی عملیات `ctx` و محاسبات خالص از `await` استفاده کنید. هرگز منتظر یک Timer واقعی نمانید.
- نام‌های Step، Sleep و Wait باید در طول یک اجرا یکتا باشند. در یک حلقه اندیس را به نام اضافه کنید، مانند `remind-1` و `remind-2`. به فرزندانی که از شاخه‌های موازی شروع می‌شوند یک `id` اختصاصی بدهید.
- متد‌های `ctx` را درون تابع یک Step فراخوانی نکنید. این تابع یک بار اجرا می‌شود و Replayها تنها نتیجه‌اش را می‌بینند، بنابراین اگر یک Step متد‌های `ctx` را فراخوانی کند، موتور نمونه را به شکست می‌کشاند. به‌جای فراخوانی `ctx.fail()` درون یک Step، یک `NonRetryableStepError` پرتاب کنید.
- اگر خطاها را در `run()` می‌گیرید، آنچه را مدیریت نمی‌کنید دوباره پرتاب کنید. `isWorkflowInterrupt()` جریان کنترل موتور را شناسایی می‌کند. موتور به آن وابسته نیست: حتی اگر یک Interrupt گرفته و نادیده گرفته شود، هیچ Step اجرا نمی‌شود، `commit()` دوباره خطا پرتاب می‌کند و درخواست لغو همچنان نمونه را لغو می‌کند. اما بلوک‌های `finally` در هر تعلیق اجرا می‌شوند، بنابراین اثرهای جانبی را بیرون از آن‌ها نگه دارید.
- استفاده از `Promise.all()` روی Stepها مشکلی ندارد، و یک Step در همان `Promise.all()` همراه با یک Sleep یا Wait پس از آن شروع می‌شود. `Promise.race()` و `Promise.any()` برای Replay ایمن نیستند.
- ورودی‌ها، نتایج Step و Payloadهای Signal باید JSON-Serializable باشند. یک `Date` در نخستین اجرا و در هر Replay به‌صورت رشته برمی‌گردد و نوع‌های `Journaled` نتایج و Payloadها همین را اعلام می‌کنند.
- هیچ وضعیت مخصوص یک اجرا را روی `this` نگه ندارید: یک نمونه از کلاس به تمام سفارش‌ها سرویس می‌دهد.

#### امتحان و Test کردن

##### امتحان کنید

پایگاه‌داده را بسازید، Migrationهای خود را اعمال کنید و برنامه را با اشاره دادن `DATABASE_URL` به پایگاه‌داده راه‌اندازی کنید:

```bash
$ npm run start:dev
...
[Nest] 33662  - 09/30/2026, 1:28:30 PM     LOG [WorkflowsModule] WorkflowStorage: PostgresWorkflowStore
[Nest] 33662  - 09/30/2026, 1:28:30 PM     LOG [WorkflowsModule] PostgresWorkflowStore: migrated schema "nest_workflows" to version 1.
[Nest] 33662  - 09/30/2026, 1:28:30 PM     LOG [NestApplication] Nest application successfully started +8ms
```

Log نام Store مورد استفاده (نه پیش‌فرض In-Memory) را اعلام می‌کند و می‌گوید Store Schema خود را ساخته است: Migrationهای شما جدول `orders` و Store جدول‌های خودش را ایجاد کرده‌اند. یک سفارش ثبت کنید و سپس وضعیت آن را بپرسید:

```bash
$ curl -X POST http://localhost:3000/orders -H "Content-Type: application/json" \
    -d '{"userId": "u_42", "items": [{"productId": "salmon-kibble-2kg", "quantity": 1, "price": 2499}]}'
{"id":"f7e1e1eb","userId":"u_42","items":[{"productId":"salmon-kibble-2kg","quantity":1,"price":2499}],"shipping":"standard","total":2499,"status":"placed","fulfilment":{"id":"order-f7e1e1eb","workflow":"order-fulfilment","version":1,"created":true,"status":"pending"}}

$ curl http://localhost:3000/orders/f7e1e1eb/fulfilment
{"status":"suspended","stage":"awaiting-delivery","waitingFor":["shipment.delivered","shipment.returned"],"wakeAt":"2026-10-03T11:28:42.251Z","steps":{"charge-payment":"completed","reserve-stock":"completed","await-delivery":"pending"},"error":null}
```

سفارش و Workflow تکمیل آن با هم Commit شدند، Worker اجرای نمونه را بر عهده گرفت، وجه از کارت برداشت شد، غذای خشک رزرو شد و نمونه متوقف مانده تا شرکت حمل‌ونقل تحویل یا بازگشت را گزارش کند یا مهلت 3 روزه در `wakeAt` بگذرد.

اکنون نقش شرکت حمل‌ونقل را بازی کنید و تحویل را گزارش دهید:

```bash
$ curl -X POST http://localhost:3000/webhooks/carrier -H "Content-Type: application/json" \
    -d '{"type": "shipment.delivered", "reference": "f7e1e1eb", "trackingNumber": "TRK123456789", "occurredAt": "2026-09-30T14:05:00Z"}'
{"received":true}

$ curl http://localhost:3000/orders/f7e1e1eb/fulfilment
{"status":"suspended","stage":"delivered","waitingFor":[],"wakeAt":"2026-10-07T11:28:58.885Z","steps":{"charge-payment":"completed","reserve-stock":"completed","await-delivery":"completed","delivered":"completed","before-review-request":"pending"},"error":null}
```

نمونه از نقطهٔ بی‌بازگشت خود عبور کرده و تا زمان سررسید درخواست نظر در 7 روز آینده در حالت Sleep است. پشتیبانی دیگر نمی‌تواند سفارش را لغو کند و تحویل برای سفارشی که فروشگاه نمی‌شناسد رد می‌شود:

```bash
$ curl -X POST http://localhost:3000/orders/f7e1e1eb/cancel -H "Content-Type: application/json" -d '{"reason": "Changed my mind."}'
{"message":"Order f7e1e1eb was delivered. Start a return instead.","error":"Conflict","statusCode":409}

$ curl -X POST http://localhost:3000/webhooks/carrier -H "Content-Type: application/json" \
    -d '{"type": "shipment.delivered", "reference": "nope", "trackingNumber": "TRK1", "occurredAt": "2026-09-30T14:05:00Z"}'
{"message":"Order nope not found.","error":"Not Found","statusCode":404}
```

سفارش دومی ثبت کنید (اینجا شناسهٔ `58b424f5` می‌گیرد) و درحالی‌که منتظر شرکت حمل‌ونقل است آن را لغو کنید:

```bash
$ curl -X POST http://localhost:3000/orders/58b424f5/cancel -H "Content-Type: application/json" \
    -d '{"reason": "Customer ordered the wrong size."}'
{"accepted":true}

$ curl http://localhost:3000/orders/58b424f5/fulfilment
{"status":"cancelled","stage":"awaiting-delivery","waitingFor":[],"wakeAt":null,"steps":{"charge-payment":"completed","reserve-stock":"completed","await-delivery":"cancelled","$compensate:reserve-stock":"completed","$compensate:charge-payment":"completed"},"error":"Customer ordered the wrong size."}
```

Journal هر دو Compensation را نشان می‌دهد: ابتدا موجودی آزاد شد و سپس وجه بازگردانده شد. Wait هرگز تمام نشد، بنابراین `cancelled` علامت‌گذاری شده و مرحله در آخرین مقداری که Workflow تنظیم کرده باقی می‌ماند.

نمونه‌ها ردیف‌هایی در پایگاه‌دادهٔ شما، در Schema مربوط به Store، کنار سفارش‌ها هستند:

```bash
$ psql "$DATABASE_URL" -c "SELECT o.id, o.status, w.status AS fulfilment, w.runs FROM orders o JOIN nest_workflows.instances w ON w.id = 'order-' || o.id ORDER BY w.created_at"
    id    |  status   | fulfilment | runs
----------+-----------+------------+------
 f7e1e1eb | delivered | suspended  |    2
 58b424f5 | cancelled | cancelled  |    2
(2 rows)
```

در نهایت، برنامه را دوباره راه‌اندازی کنید و دوباره وضعیت سفارش اول را بپرسید. وضعیت آن تغییر نکرده و Store چیزی برای Migrate پیدا نکرده است. Process دومی را روی پورت دیگر با همان پایگاه‌داده راه‌اندازی کنید تا آن دو کار را میان خود تقسیم کنند: هر نمونه در هر لحظه روی یکی از آن‌ها اجرا می‌شود. برای دیدن Timeout 3 روزه بدون 3 روز صبر کردن، از یک ساعت Test استفاده کنید، مانند Testهای زیر.

##### Test با ساعت دستی

دو چیز Testهای Workflow را سریع و قطعی می‌کند:

- هر Timestamp مورد استفادهٔ موتور (مهلت‌ها، زمان‌های تلاش مجدد، انقضای Lease و `ctx.now()`) از `clock` مربوط به Module می‌آید. یک `ManualWorkflowClock` تنها زمانی حرکت می‌کند که `advance()` را فراخوانی کنید.
- با غیرفعال بودن Worker، هیچ چیزی در پس‌زمینه اجرا نمی‌شود. `WorkflowWorker.drain()` تمام نمونه‌های سررسیدشده را اجرا می‌کند تا دیگر موردی که بتواند شروع شود باقی نماند، و رخدادهای Scheduleهایی را که ساعت از آن‌ها عبور کرده شروع می‌کند. ساعت از 1 ژانویه 2026 ساعت 00:00 UTC شروع می‌شود، بنابراین هر Test که ساعت را چند روز جلو ببرد، نخستین رخداد Batch فاکتورها را نیز در ساعت 07:00 UTC شروع می‌کند.

Testها را روی PGlite با Migrationهای واقعی خود اجرا کنید. پایگاه‌داده‌ای را که `DrizzleModule` ثبت می‌کند (`getDrizzleToken()` Token آن را برمی‌گرداند) با یک نمونه روی PGlite بازنویسی کنید: Workflow Store نیز از آن پیروی می‌کند زیرا Factory آن را تزریق می‌کند و هنگام شروع برنامه Schema خود را آنجا می‌سازد. `WORKFLOWS_MODULE_OPTIONS` را با یک `ManualWorkflowClock` و Worker غیرفعال بازنویسی کنید. پایگاه‌داده و جایگزین‌های APIهای خارجی را میان برنامه‌ها به اشتراک بگذارید، زیرا عمر آن‌ها از یک Process بیشتر است:

```typescript
@@filename(test/support)
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { Test } from '@nestjs/testing';
import { ManualWorkflowClock, WORKFLOWS_MODULE_OPTIONS, WorkflowClient, WorkflowWorker } from '@nestjs/workflows';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
// ...AppModule, getDrizzleToken and the stand-in services

/**
 * PostgreSQL in-process (PGlite), with the app's migrations applied: the orders
 * table. The workflow store creates its own tables when the application starts.
 */
export async function createDatabase() {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  return { db, close: () => client.close() };
}

/** Your database and the external APIs. They outlive a process, so every "process" in a test shares them. */
export async function createWorld() {
  const database = await createDatabase();
  return {
    db: database.db,
    paymentProvider: new PaymentProviderClient(),
    inventory: new InventoryService(),
    mail: new MailService(),
    invoices: new InvoicesService(database.db as unknown as Database),
    close: database.close,
  };
}

export type World = Awaited<ReturnType<typeof createWorld>>;

export async function bootApp(clock: ManualWorkflowClock, world: World) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(world.db)
    .overrideProvider(WORKFLOWS_MODULE_OPTIONS)
    .useValue({ clock, worker: { enabled: false, shutdownTimeout: 50 } })
    .overrideProvider(PaymentProviderClient)
    .useValue(world.paymentProvider)
    .overrideProvider(InventoryService)
    .useValue(world.inventory)
    .overrideProvider(MailService)
    .useValue(world.mail)
    .overrideProvider(InvoicesService)
    .useValue(world.invoices)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0, '127.0.0.1');
  return {
    app,
    url: await app.getUrl(),
    orders: app.get(OrdersService),
    workflows: app.get(WorkflowClient),
    worker: app.get(WorkflowWorker),
    close: () => app.close(),
  };
}

export type App = Awaited<ReturnType<typeof bootApp>>;
```

با ساعت دستی، Timeout 3 روزه تنها یک فراخوانی `advance()` است:

```typescript
@@filename(test/order-fulfilment.spec)
describe('order fulfilment', () => {
  let clock: ManualWorkflowClock;
  let world: World;
  let node: App;

  beforeEach(async () => {
    clock = new ManualWorkflowClock();
    world = await createWorld();
    node = await bootApp(clock, world);
  });

  afterEach(async () => {
    await node.close();
    await world.close();
  });

  // ...

  it('refunds and releases the stock when the carrier never confirms delivery', async () => {
    const order = await node.orders.place({ userId: 'u_42', items: [{ productId: KIBBLE, quantity: 1, price: 2499 }] });
    await node.worker.drain(); // charge, reserve, then park for up to 3 days

    clock.advance('3d');
    await node.worker.drain(); // the wait times out and the compensations run

    const fulfilment = await node.workflows.getStatus(fulfilmentId(order.id), { journal: true });
    expect(fulfilment).toMatchObject({
      status: 'failed',
      error: { message: `Order ${order.id} was not delivered within 3 days.` },
    });
    // Compensations run in reverse: release the stock, then refund.
    expect(fulfilment!.journal.filter((entry) => entry.kind === 'compensation').map((entry) => entry.name)).toEqual([
      '$compensate:reserve-stock',
      '$compensate:charge-payment',
    ]);
    expect(world.paymentProvider.refunds).toHaveLength(1);
    expect(world.inventory.stock.get(KIBBLE)).toBe(25);
  });

  // ...

  it('saves the order and starts its fulfilment together, or neither', async () => {
    // The transaction fails after start(): say, the next statement hits a constraint.
    const original = node.workflows.start.bind(node.workflows);
    vi.spyOn(node.workflows, 'start').mockImplementationOnce(async (...args) => {
      await original(...args); // the instance is created in the transaction...
      throw new Error('insert or update on table "order_lines" violates foreign key constraint');
    });
    await expect(place()).rejects.toThrow('violates foreign key constraint');

    // ...and rolled back with it: no order, no fulfilment for the worker to charge.
    expect(await world.db.select().from(orders)).toEqual([]);
    expect(await node.workflows.list()).toEqual([]);
    expect(await node.worker.drain()).toBe(0);
    expect(world.paymentProvider.requests).toBe(0);
  });
});
```

##### Test بازیابی پس از Crash

`createWorld()` به‌ازای هر Test یک پایگاه‌دادهٔ تازه می‌سازد. برای آزمایش بازیابی پس از Crash به دو برنامه با پایگاه‌دادهٔ مشترک نیاز دارید. بستن یک برنامه درحالی‌که یک Step معلق مانده است یک Crash را شبیه‌سازی می‌کند: Timeout خاموش شدن منقضی می‌شود و Lease مربوط به Process ازکارافتاده تا زمان انقضایش در پایگاه‌داده باقی می‌ماند. برنامهٔ دوم پس از آن کار را تحویل می‌گیرد:

```typescript
@@filename(test/crash-recovery.spec)
it('survives a crash in the middle of an order', async () => {
  const first = await bootApp(clock, world);
  const order = await first.orders.place({ userId: 'u_42', items: [{ productId: KIBBLE, quantity: 1, price: 2499 }] });

  // The process dies while reserving stock, after the payment provider charged the card.
  const reserve = vi.spyOn(world.inventory, 'reserve').mockImplementationOnce(() => new Promise<never>(() => {}));
  void first.worker.drain();
  await vi.waitFor(() => expect(reserve).toHaveBeenCalled());
  await first.close();

  // Another process on the same database takes over once the dead one's lease expires.
  const second = await bootApp(clock, world);
  clock.advance('31s');
  await second.worker.drain();

  expect(await second.workflows.getStatus(fulfilmentId(order.id))).toMatchObject({
    status: 'suspended',
    waits: [
      { signal: 'shipment.delivered', key: order.id },
      { signal: 'shipment.returned', key: order.id },
    ],
  });
  expect(world.paymentProvider.charges).toHaveLength(1); // journaled: not charged again
  expect(reserve.mock.calls.map(([, key]) => key)).toEqual([
    `order-${order.id}:reserve-stock`, // the attempt that died
    `order-${order.id}:reserve-stock`, // the retry, with the same key
  ]);
  await second.close();
});
```

همین راه‌اندازی، از کار افتادن در میانهٔ Compensationها را نیز پوشش می‌دهد: Process بعدی Journal را Replay می‌کند تا فهرست Compensationها را بازسازی کند، از موارد انجام‌شده صرف‌نظر می‌کند و با بقیه ادامه می‌دهد. PGlite فقط یک اتصال دارد، بنابراین نمی‌تواند رقابت دو Worker بر سر یک نمونه را نشان دهد؛ Testهای Store این آموزش رقابت‌های قرارداد را روی یک PostgreSQL Server، به همراه سه برنامه که 30 سفارش را به اشتراک می‌گذارند، اجرا می‌کنند.

برای دادن Store اختصاصی به یک Test بدون بازنویسی Providerها، پیش از `init()` متد `registerSource()` را روی `moduleRef.get(WorkflowStorage)` با `replace: true` فراخوانی کنید: بدون آن، ثبت دوم خطا پرتاب می‌کند. گزینهٔ `clock` هر `WorkflowClock` (شیئی که `now()` آن میلی‌ثانیهٔ Epoch برمی‌گرداند) را می‌پذیرد، بنابراین یک Test می‌تواند موتور را با ساعتی که از پیش دارد هدایت کند.

#### همراه با CQRS

اگر برنامهٔ شما از [الگوی CQRS](/recipes/cqrs) پیروی می‌کند، Command Handlerها رویداد منتشر می‌کنند و Event Handlerها و Sagaها به آن‌ها واکنش نشان می‌دهند. آن‌ها در حافظه واکنش نشان می‌دهند: رویدادی که درست پیش از توقف Process منتشر شود هرگز به آن‌ها نمی‌رسد و اگر یک Saga منتظر رویداد دوم باشد، با راه‌اندازی مجدد رویداد اول را فراموش می‌کند. Entry Point `@nestjs/workflows/cqrs` اجازه می‌دهد خود رویدادها به‌صورت پایدار Workflowها را شروع کنند و به آن‌ها Signal بفرستند، درحالی‌که کد شما همچنان Command اجرا و رویداد منتشر می‌کند. این قابلیت با `@nestjs/cqrs` نسخهٔ 11 و بالاتر، ثبت‌شده با `CqrsModule.forRoot()` مطابق الگو، کار می‌کند.

##### نگاشت رویدادها به Workflowها

در اینجا تکمیل سفارش مانند قبل هنگام ثبت سفارش شروع می‌شود و هنگام گزارش تحویل توسط شرکت حمل‌ونقل بیدار می‌شود، اما فراخوانی‌های Workflow Client از کد برنامه حذف شده‌اند. `WorkflowsCqrsModule` را کنار `CqrsModule` و `WorkflowsModule` Import کنید:

```typescript
@@filename(app.module)
import { CqrsModule } from '@nestjs/cqrs';
import { WorkflowsModule, WorkflowStorage } from '@nestjs/workflows';
import { WorkflowsCqrsModule } from '@nestjs/workflows/cqrs';

@Module({
  imports: [
    // ...DrizzleModule, as before
    CqrsModule.forRoot(),
    WorkflowsModule.forRoot(),
    WorkflowsCqrsModule, // mapped events start and signal workflows
  ],
  controllers: [OrdersController, CarrierWebhookController],
  providers: [
    // ...the store and the services, as before
    PlaceOrderHandler,
    MarkDeliveredHandler,
    ChargePaymentHandler,
    OrderFulfilmentWorkflow,
  ],
})
export class AppModule {}
```

سپس رویدادها را روی کلاس مربوط به Workflow نگاشت کنید. `@StartOn()` هنگام انتشار یک رویداد Workflow را شروع می‌کند و `@SignalOn()` یکی از Signalهای آن را ارسال می‌کند:

```typescript
@@filename(orders/order-fulfilment.workflow)
import { SignalOn, StartOn } from '@nestjs/workflows/cqrs';
import { OrderDeliveredEvent } from './order-delivered.event.js';
import { OrderPlacedEvent } from './order-placed.event.js';

@Workflow('order-fulfilment')
@StartOn(OrderPlacedEvent, {
  id: (event) => fulfilmentId(event.order.id),
  input: (event) => event.order,
  // Lower runs first: express orders before standard ones.
  priority: (event) => (event.order.shipping === 'express' ? 1 : 2),
})
@SignalOn(OrderDeliveredEvent, {
  signal: shipmentDelivered,
  key: (event) => event.delivery.reference,
  id: (event) => event.delivery.trackingNumber,
  payload: (event) => event.delivery,
})
export class OrderFulfilmentWorkflow implements WorkflowRunner<Order, FulfilmentResult> {
  // ...the constructor, which now injects CommandBus too, and run()
}
```

مقدار `id` در `@StartOn()` الزامی است. شناسهٔ نمونه را مانند `start()` از کلید کسب‌وکار استخراج می‌کند تا رویدادی که دو بار منتشر شده، نمونه‌ای را که اولی شروع کرده پیدا کند. همچنین گزینه‌های `priority`، `concurrencyKey` و `rateLimitKey` از `start()` را هر کدام به‌صورت یک مقدار یا تابعی از رویداد می‌پذیرد: در اینجا سفارش‌های فوری مانند قبل اول انجام می‌شوند. `id` در `@SignalOn()` اختیاری است و به `id` مربوط به Signal تبدیل می‌شود: رویداد تحویلی که دوباره منتشر شود (مثلاً به‌دلیل ارسال مجدد Webhook از طرف شرکت حمل‌ونقل) Signal دومی ذخیره نمی‌کند. `input` به‌صورت پیش‌فرض خود رویداد است و `payload` یک Signal نیز همین‌طور. TypeScript ورودی را با `run()` و Payload را با نوع Signal بررسی می‌کند. رویدادها کلاس‌های ساده هستند، مانند `OrderPlacedEvent` با پارامتر Constructor به شکل `readonly order: Order`.

Command Handler سفارش را ذخیره می‌کند و رویداد را در یک Transaction منتشر می‌کند:

```typescript
@@filename(orders/place-order.handler)
import { randomUUID } from 'node:crypto';
import { CommandHandler, EventBus, type ICommandHandler } from '@nestjs/cqrs';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../database/drizzle.js';
import { orders } from '../database/schema.js';
import type { Order } from './order.js';
import { OrderPlacedEvent } from './order-placed.event.js';
import { PlaceOrderCommand } from './place-order.command.js';

@CommandHandler(PlaceOrderCommand)
export class PlaceOrderHandler implements ICommandHandler<PlaceOrderCommand> {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly eventBus: EventBus,
  ) {}

  async execute({ dto }: PlaceOrderCommand): Promise<Order> {
    const total = dto.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order: Order = {
      id: randomUUID().slice(0, 8),
      userId: dto.userId,
      items: dto.items,
      shipping: dto.shipping ?? 'standard',
      total,
      status: 'placed',
    };

    return this.db.transaction(async (tx) => {
      await tx.insert(orders).values(order);
      // The transaction rides along as the dispatcher context: the fulfilment
      // this event starts commits with the order, or rolls back with it.
      await this.eventBus.publish(new OrderPlacedEvent(order), { transaction: tx });
      return order;
    });
  }
}
```

آرگومان دوم `publish()` و `publishAll()` همان Dispatcher Context مربوط به CQRS است. `WorkflowsCqrsModule` خاصیت `transaction` آن را می‌خواند و به `start()` و `signal()` می‌دهد، بنابراین نمونه دقیقاً مانند گزینهٔ `transaction` از طریق Transaction شما ساخته می‌شود. با TypeORM، Dispatcher Context همان `EntityManager` ارائه‌شده به Callback توسط `dataSource.transaction()` را در همان خاصیت `transaction` قرار می‌دهد. `publish()` پس از شروع شدن و Signal گرفتن Workflowها به نتیجه می‌رسد و تنها پس از آن رویداد به Event Handlerها و Sagaهای شما می‌رسد. رویدادهایی که هیچ Workflow آن‌ها را نگاشت نکرده بدون تغییر مستقیماً عبور می‌کنند. Controllerها Commandها را اجرا می‌کنند: `POST /orders` دستور `PlaceOrderCommand` و Webhook شرکت حمل‌ونقل دستور `MarkDeliveredCommand` را اجرا می‌کند که `MarkDeliveredHandler` آن همین کار را برای تحویل انجام می‌دهد: وضعیت سفارش را به‌روزرسانی می‌کند و `OrderDeliveredEvent` را در یک Transaction منتشر می‌کند تا وضعیت و Signal با هم Commit شوند.

این Module هر Publisher را که Event Bus دارد Wrap می‌کند، بنابراین Publisher تنظیم‌شده با گزینهٔ `eventPublisher` در `CqrsModule.forRoot()` (برای نمونه یک Message Broker) همچنان پس از Workflowها همهٔ رویدادها را دریافت می‌کند. جایگزین کردن `EventBus.publisher` پس از راه‌اندازی باعث دور زدن Workflowها می‌شود، بنابراین اگر چیزی این کار را بکند راه‌اندازی شکست می‌خورد. همچنین زمانی که یک Workflow رویدادها را نگاشت کند اما `WorkflowsCqrsModule` Import نشده باشد، وقتی یک کلاس یک رویداد را دو بار نگاشت کند یا وقتی `@StartOn()` کلیدی به یک Workflow بدون محدودیت به‌ازای هر کلید بدهد نیز راه‌اندازی شکست می‌خورد. وقتی دو نسخه از یک Workflow ثبت شده باشند، `@StartOn()` بالاترین نسخه تعیین می‌کند چه چیزی شروع شود و یک Signal به نمونه‌های منتظر تمام نسخه‌ها می‌رسد (یک بار ارسال می‌شود)، بنابراین تعریف‌های `@SignalOn()` آن‌ها باید روی Payload و `id` توافق داشته باشند: اگر نداشته باشند `publish()` رد می‌شود.

نگاشت‌ها روی کلاس‌های Workflow قرار دارند، بنابراین این کلاس‌ها را در هر Process که رویدادهای نگاشت‌شده را منتشر می‌کند ثبت کنید، از جمله Processهایی که هیچ Workflow اجرا نمی‌کنند (مانند یک API که تنها سفارش ثبت می‌کند). کلاس‌ها و Store را مانند معمول آنجا ثبت کنید و `worker: false` را به `WorkflowsModule.forRoot()` بدهید: آن Process، Workflowها را شروع می‌کند و به آن‌ها Signal می‌فرستد و Processهای Worker آن‌ها را اجرا می‌کنند. هر Process که `WorkflowsCqrsModule` را Import کند اما هیچ Workflow دارای نگاشت رویداد ثبت نکند، هیچ Workflow را شروع نمی‌کند و هیچ Signal نمی‌فرستد و هنگام راه‌اندازی هشداری با همین مضمون Log می‌کند.

##### اجرای Commandها از درون Stepها

یک Step می‌تواند Commandها را اجرا کند. Idempotency Key مربوط به Step را همراه با Command ارسال کنید تا Handler آن را به سامانه‌ای که فراخوانی می‌کند بدهد:

```typescript
@@filename(orders/order-fulfilment.workflow)
const charge = await ctx.step(
  'charge-payment',
  ({ idempotencyKey }) => this.commandBus.execute(new ChargePaymentCommand(order, idempotencyKey)),
  {
    retry: { attempts: 5, backoff: { delay: '2s' } },
    compensate: (charge, { idempotencyKey }) => this.paymentsService.refund(charge.chargeId, idempotencyKey),
  },
);
```

`ChargePaymentHandler` متد `PaymentsService.charge()` را با آن کلید فراخوانی می‌کند تا حتی اگر Step دوباره اجرا شود، برداشت وجه تکرار نشود. نتیجهٔ Command نیز مانند نتیجهٔ هر Step دیگر در Journal ثبت می‌شود. یک Step می‌تواند رویداد نیز منتشر کند و Signal بفرستد. ازآنجاکه دست‌کم یک بار اجرا می‌شود، رویداد منتشرشده از یک Step ممکن است دوباره منتشر شود. یک شروع نگاشت‌شده نمونهٔ خود را پیدا می‌کند و همین‌طور `start()` بدون `id` در یک Step: شناسه‌ای برگرفته از `idempotencyKey` همان Step، نام Workflow و جایگاه آن در میان شروع‌های همان Workflow در آن Step می‌گیرد و تکرار آن همان نمونه را همان‌طور که اول شروع شده (از جمله ورودی) برمی‌گرداند. یک Signal ارسال‌شده از درون یک Step (به‌صورت مستقیم یا از طریق رویداد نگاشت‌شده) یک بار ذخیره می‌شود: بدون `id` اختصاصی، شناسه‌ای برگرفته از `idempotencyKey` همان Step و جایگاهش در میان Signalهای هم‌نام و هم‌کلید آن Step می‌گیرد. آن‌ها را به ترتیبی ثابت ارسال کنید. اگر یک Step چند Signal با نام و کلید یکسان را هم‌زمان می‌فرستد، بهتر است به هر کدام یک `id` اختصاصی بدهید.

##### تضمین هر روش انتشار

تضمین به این بستگی دارد که رویداد چگونه و چه زمانی منتشر شود:

| شیوهٔ انتشار رویداد | شروع یا Signal مربوط به Workflow | در صورت از کار افتادن Process یا شکست نوشتن |
| --- | --- | --- |
| درون Transaction شما، با قرار دادن Transaction در Dispatcher Context | همراه با نوشتن‌های شما Commit می‌شود یا اصلاً Commit نمی‌شود | هیچ چیز نیمه‌کاره نمی‌ماند. شروع یا Signal ناموفق `publish()` را رد می‌کند و Transaction شما Rollback می‌شود |
| رویدادهای یک Aggregate، از `commit()` با Transaction در Dispatcher Context (`@nestjs/cqrs` 12.1 یا بالاتر)، یا با `publishAll()` درون Transaction شما، مانند پایین | همراه با نوشتن‌های شما Commit می‌شود یا اصلاً Commit نمی‌شود | مانند بالا: شروع یا Signal ناموفق `commit()` یا `publishAll()` را رد می‌کند و Transaction شما Rollback می‌شود |
| پس از Commit شدن Transaction شما | پیش از به نتیجه رسیدن `publish()` نوشته می‌شود | اگر Process در فاصلهٔ بین Commit و انتشار رویداد از کار بیفتد، شروع Workflow یا ارسال Signal از دست می‌رود. رویداد را از طریق یک Job تطبیق دوباره منتشر کنید. وجود `id` برای شروع Workflow این کار را ایمن می‌کند. برای Signal هم در صورتی چنین است که `@SignalOn()` شناسهٔ آن را تعیین کند |
| از `commit()` بدون Transaction، از یک Aggregate ادغام‌شده با `EventPublisher` | بیرون از Transaction شما و در پس‌زمینه نوشته می‌شود مگر اینکه روی `commit()` از await استفاده کنید (12.1 یا بالاتر) | در صورت از کار افتادن وقتی چیزی منتظرش نباشد از دست می‌رود و با Rollback شدن Transaction شما باقی می‌ماند. شکست‌ها به `UnhandledExceptionBus` و Log می‌روند و Module یک بار به‌ازای هر کلاس رویداد هشدار Log می‌کند |
| از `commit()` بدون Transaction، از یک Aggregate دارای `@Publishable()` | بیرون از Transaction شما و در پس‌زمینه نوشته می‌شود مگر اینکه روی `commit()` از await استفاده کنید (12.1 یا بالاتر) | در صورت از کار افتادن وقتی چیزی منتظرش نباشد از دست می‌رود و با Rollback شدن Transaction شما باقی می‌ماند. بدون await، شکست یک Unhandled Promise Rejection است که به‌صورت پیش‌فرض Node.js را متوقف می‌کند. هیچ چیزی آن را از یک `publish()` عادی متمایز نمی‌کند، بنابراین هشداری داده نمی‌شود |
| از درون یک Step مربوط به Workflow | یک بار، هر چند بار که Step اجرا شود | اجرای مجدد Step باعث شروع نمونهٔ جدید یا ذخیرهٔ Signal دوم نمی‌شود |

یک Aggregate ادغام‌شده با `EventPublisher.mergeObjectContext()` یا `mergeClassContext()` یا دارای Decorator `@Publishable()`، رویدادهای خود را از `commit()` منتشر می‌کند. در `@nestjs/cqrs` 12.1 یا بالاتر، `commit()` مانند `publish()` یک Dispatcher Context می‌پذیرد و خروجی Event Bus را برمی‌گرداند. Transaction خود را به آن بدهید و درون Transaction مربوط به Command Handler روی آن از await استفاده کنید: آنگاه رویدادهای Aggregate در همان Transaction، Workflowها را شروع می‌کنند و به آن‌ها Signal می‌فرستند و هنگام شکست شروع یا Signal، `commit()` رد می‌شود که Transaction را Rollback می‌کند:

```typescript
await order.commit({ transaction: tx });
```

`commit()` هنگام تحویل رویدادهای Aggregate، پیش از نوشته شدن Workflowها، آن‌ها را پاک می‌کند؛ بنابراین پس از شکست، Command را دوباره با یک Aggregate تازه بارگذاری‌شده اجرا کنید.

بدون Dispatcher Context، `commit()` بیرون از Transaction شما منتشر می‌کند: Workflowها همچنان شروع می‌شوند اما Rollback آن‌ها را بر جا می‌گذارد و از کار افتادن پیش از نوشته شدنشان آن‌ها را از بین می‌برد. اجازه ندهید رویدادهایی منتشر کند که Workflowها را شروع می‌کنند یا به آن‌ها Signal می‌فرستند. در `@nestjs/cqrs` 12.0 یا پایین‌تر، `commit()` هیچ Context نمی‌پذیرد و چیزی برای انتظار برنمی‌گرداند، بنابراین رویدادهای Aggregate را خودتان درون Transaction مربوط به Command Handler منتشر و سپس پاک کنید:

```typescript
await this.eventBus.publishAll(order.getUncommittedEvents(), { transaction: tx });
order.uncommit();
```

Module به شما اطلاع می‌دهد چه زمانی یک رویداد نگاشت‌شده از `commit()` یک Aggregate ادغام‌شده بدون Transaction برسد: نخستین بار هشداری با نام کلاس رویداد Log می‌کند. رویدادهای یک Aggregate دارای `@Publishable()` مانند یک فراخوانی عادی `publish()` بدون هیچ Dispatcher Context می‌رسند، بنابراین هشداری نمی‌گیرند.

Event Handlerها و Sagaهای شما همچنان پس از Workflowها همهٔ رویدادها را در حافظه دریافت می‌کنند. درون یک Transaction، مانند همیشه پیش از Commit اجرا می‌شوند، بنابراین ممکن است به رویدادی واکنش نشان دهند که Transaction آن سپس Rollback می‌شود. Sagaهایی که یک رویداد را به یک Command تبدیل می‌کنند می‌توانند همان Saga بمانند. اما Sagaهایی که رویدادها را به خاطر می‌سپارند (مانند موردی که پس از سفارش منتظر پرداخت می‌ماند و پس از یک ساعت متوقف می‌شود) در واقع نوعی Workflow هستند: Workflow را از نخستین رویداد شروع کنید، بقیه را به Signalها نگاشت کنید و بگذارید `waitForSignal()` همراه با `timeout` انتظار را به‌صورت پایدار انجام دهد.

#### آماده‌سازی برای Production

##### کوتاه نگه داشتن Journalها

هر اجرا کل Journal نمونه را بارگذاری و `run()` را از ابتدا Replay می‌کند. فرایندی با تعداد ثابتی Step، Journal خود را کوچک نگه می‌دارد، اما حلقه‌ای که در هر دور یک Step یا Sleep دارد تا زمانی که اجرا می‌شود ورودی اضافه می‌کند و هر اجرا کندتر می‌شود. Module هنگامی که یک Journal به 1,000 ورودی یا 1 MB برسد هشدار می‌دهد: یک بار به‌ازای هر نمونه هنگام عبور از این مرز، در Log و به‌صورت رویداد `journal-large`. به‌محض اینکه به 10,000 ورودی یا 10 MB برسد، نمونه پیش از ثبت ورودی بعدی شکست می‌خورد: Compensationهای آن اجرا می‌شوند (که همچنان می‌توانند ورودی‌های خودشان را ثبت کنند) و با `WorkflowJournalLimitError` به‌صورت `failed` پایان می‌یابد. گزینهٔ `journal` در Module هر دو مرز را جابه‌جا می‌کند. آن‌ها را متناسب با طولانی‌ترین Workflow عادی خود با حاشیهٔ امن تنظیم کنید و برای خاموش کردن یک محدودیت، آن را برابر `Infinity` بگذارید:

```typescript
WorkflowsModule.forRoot({
  journal: { warnEntries: 500, maxEntries: 5_000 },
});
```

فرایندی که برای همیشه ادامه می‌یابد (مانند اشتراک ماهانهٔ خاک گربه) به‌جای آن در یک نمونهٔ جدید ادامه می‌دهد. پس از یک سال تحویل، آخرین Step آن نمونهٔ سال بعد را شروع می‌کند و نمونهٔ فعلی تکمیل می‌شود:

```typescript
async run(ctx: WorkflowContext, subscription: Subscription) {
  for (let month = 1; month <= 12; month++) {
    await ctx.step(`ship-${month}`, ({ idempotencyKey }) => this.subscriptionsService.ship(subscription, idempotencyKey));
    await ctx.sleep(`wait-${month}`, '30d');
  }

  const next = { ...subscription, year: subscription.year + 1 };
  return ctx.step('continue', async () => {
    const { id } = await this.workflowClient.start(LitterSubscriptionWorkflow, next, {
      id: `subscription-${subscription.id}-${next.year}`,
    });
    return id;
  });
}
```

این Step نمونهٔ بعدی را یک بار شروع می‌کند: اگر Step دوباره اجرا شود، همان نمونه‌ای را پیدا می‌کند که قبلاً شروع کرده است. نمونهٔ جدید یک Journal تازه و شناسهٔ اختصاصی خودش را دارد، بنابراین سال تمام‌شده تا زمان پاک‌سازی توسط سیاست نگهداری خواندنی باقی می‌ماند. ادامه دادن با همان شناسه مستلزم آن بود که هر Store یک Journal را درجا و زیر Lease مربوط به Worker جایگزین کند؛ شناسهٔ جدید هیچ نیاز تازه‌ای از Store ندارد. هنگامی که هر دور مستقل باشد، یک Schedule از آن هم ساده‌تر است: به‌ازای هر رخداد یک نمونه با Journal اختصاصی شروع می‌کند، همان‌طور که در [اجرای Workflowها طبق Schedule](/reliability/workflows#اجرای-workflowها-طبق-schedule) نشان داده شده است.

##### رمزنگاری داده‌های ذخیره‌شده توسط Workflowها

Store هر آنچه را Workflowهای شما پردازش می‌کنند نگه می‌دارد: سفارش‌ها، برداشت‌ها، تحویل‌ها. برای آنکه این داده‌ها برای هر کسی که پایگاه‌داده یا پشتیبان‌های آن را می‌خواند ناخوانا بماند، به Module یک **Payload Codec** بدهید. `AesGcmPayloadCodec` با الگوریتم AES-256-GCM و با کلیدهایی از Secret Manager شما رمزنگاری می‌کند. آن را در Factory مربوط به Module بسازید که هنگام راه‌اندازی اجرا می‌شود:

```typescript
@@filename(app.module)
import { AesGcmPayloadCodec, WorkflowsModule, WorkflowStorage } from '@nestjs/workflows';

WorkflowsModule.forRootAsync({
  useFactory: () => ({
    worker: {
      // ...as before
    },
    // Encrypts what the store keeps. The key comes from your secret manager, through the environment.
    codec: new AesGcmPayloadCodec({
      keys: { '2026-09': process.env.WORKFLOWS_KEY_2026_09! },
      current: '2026-09',
    }),
  }),
}),
```

هر کلید 32 بایت تصادفی در قالب base64 (`openssl rand -base64 32`) با یک شناسهٔ دلخواه شما است. کلیدی که وجود نداشته باشد (یک Environment Variable تنظیم‌نشده)، در قالب base64 نباشد یا 32 بایت نباشد، راه‌اندازی را با خطایی که نام آن را ذکر می‌کند متوقف می‌کند.

- **آنچه رمزنگاری می‌شود**: هر چیزی که داده‌های شما را نگه می‌دارد. ورودی‌ها و خروجی‌ها، نتایج Step و Checkpointها، Payloadهای Signal، وضعیت‌های سفارشی، دلایل لغو، ورودی‌های Scheduleها و پیام‌ها و Stack خطاها. هر Payload با کلیدی مشتق‌شده برای خودش و با محل ذخیره‌سازی به‌عنوان Authenticated Data رمزنگاری می‌شود، بنابراین اگر کسی Payload را دست‌کاری کند یا آن را به نمونه یا Field دیگری منتقل کند، رمزگشایی با خطا مواجه می‌شود و Payload خوانده نمی‌شود. Payloadهای 1 KiB یا بیشتر ابتدا فشرده می‌شوند. اگر Payloadها اسرار را با داده‌های انتخابی مهاجم مخلوط می‌کنند و مهاجمان می‌توانند اندازه‌های ذخیره‌شده را ببینند، این قابلیت را با `compress: false` غیرفعال کنید.
- **آنچه خواندنی می‌ماند**، زیرا Store روی آن تطبیق، فیلتر، مرتب‌سازی یا شمارش انجام می‌دهد: شناسه‌ها، نام‌ها و نسخه‌های Workflow، وضعیت‌ها، نام‌ها و کلیدهای Signal، کلیدهای هم‌زمانی و Rate Limit، اولویت‌ها، پیوند به والدها و Scheduleها، نام ورودی‌های Journal و تمام زمان‌ها. خطاها نام خود را (مانند `StepFailedError`) حفظ می‌کنند. بنابراین شناسه و کلیدهایی انتخاب کنید که اطلاعات حساسی نداشته باشند: `order-71e1973d`، نه یک نشانی ایمیل. در اینجا کلید هم‌زمانی شناسهٔ مشتری است که در `concurrency_key` خواندنی است.
- **شکل ذخیره‌شده**: `$wf1:aes-256-gcm:2026-09.` و به دنبال آن متن رمزنگاری‌شده، به‌صورت یک رشته در همان ستون‌های JSON، بنابراین Store به هیچ تغییری نیاز ندارد.

**چرخش کلیدها.** یک کلید جدید اضافه کنید و آن را `current` قرار دهید. هر Payload با همان کلیدی رمزگشایی می‌شود که با آن رمزنگاری شده، و هر چیزی که از آن پس نوشته شود از کلید فعلی استفاده می‌کند. هیچ چیز به‌صورت دسته‌جمعی دوباره رمزنگاری نمی‌شود: Payloadها با پیش رفتن نمونه‌ها بازنویسی می‌شوند و قدیمی‌ها با پاک‌سازی از بین می‌روند. بنابراین هر کلیدی را تا زمانی که چیزی رمزنگاری‌شده با آن ممکن است هنوز خوانده شود در فهرست نگه دارید: نمونه‌های ناتمام، Signalهای هنوز پاک‌سازی‌نشده و Scheduleهای ذخیره‌شده با آن. ورودی یک Schedule تعریف‌شده هنگام راه‌اندازی و هر دقیقه دوباره با کلید فعلی ذخیره می‌شود، اما ورودی یک Schedule ثبت‌شده با Upsert تنها در `upsert()` بعدی به‌روزرسانی می‌شود: `pause()` و `resume()` آن را همان‌طور که ذخیره شده نگه می‌دارند.

```typescript
codec: new AesGcmPayloadCodec({
  keys: {
    '2027-03': process.env.WORKFLOWS_KEY_2027_03!,
    '2026-09': process.env.WORKFLOWS_KEY_2026_09!,
  },
  current: '2027-03',
}),
```

نمونه‌ای که Payloadهای آن به کلیدی نیاز دارند که در فهرست نیست قابل خواندن نیست: `getStatus()` خطایی با نام کلید پرتاب می‌کند، `list()` نمونه را بدون Payloadهای آن نشان می‌دهد و Workerها تا بازگشت کلید به آن دست نمی‌زنند و سپس آن را اجرا می‌کنند.

افزودن یک Codec اختلالی در اجرای نمونه‌های فعال ایجاد نمی‌کند: Payloadهای ذخیره‌شده پیش از آن همان‌طور که هستند خوانده می‌شوند و نوشتن‌های جدید رمزنگاری می‌شوند. مرز محافظت نیز همین‌جا است. کسی که دسترسی نوشتن روی پایگاه‌داده دارد می‌تواند یک Payload رمزنگاری‌شده را با یک Payload رمزنگاری‌نشده جایگزین کند تا سیستم آن را بخواند: Codec از آنچه کدگذاری کرده در برابر خواندن و دست‌کاری محافظت می‌کند، نه از پایگاه‌داده در برابر کسانی که مجوز نوشتن در آن دارند.

یک Codec اختصاصی `WorkflowPayloadCodec` را پیاده‌سازی می‌کند: یک `id` (که همراه هر Payload ذخیره می‌شود) و متد‌های `encode()` و `decode()` که مقدار و محل ذخیره‌سازی آن را دریافت می‌کنند. کلاس آن را به `codec` بدهید تا Nest آن را همراه با وابستگی‌هایش از Moduleهای سراسری (مانند یک KMS Client) بسازد. برای جایگزین کردن یک Codec، جدید را اول و قدیمی را پس از آن فهرست کنید: اولی کدگذاری می‌کند و هر Payload توسط Codec دارای شناسهٔ خودش رمزگشایی می‌شود.

##### چک‌لیست Production

- `idempotencyKey` را به هر اثر جانبی، از جمله Compensationها، ارسال کنید. Stepها دست‌کم یک بار اجرا می‌شوند.
- به Signalهایی که فرستندهٔ آن‌ها می‌تواند دو بار اجرا شود (مانند Webhook با تلاش مجدد فرستنده یا یک Message Consumer) یک `id` بدهید. Signalهای ارسال‌شده از درون یک Step به‌طور خودکار یکی دریافت می‌کنند.
- `enableShutdownHooks()` را فراخوانی کنید و `shutdownTimeout` را کمتر از Grace Period پلتفرم خود (به‌صورت پیش‌فرض 30 ثانیه در Kubernetes) نگه دارید.
- `leaseDuration` را آگاهانه انتخاب کنید. این مدت‌زمانی است که نمونه‌های یک Process ازکارافتاده پیش از تحویل گرفته شدن توسط Process دیگر منتظر می‌مانند، و هر Process که Event Loop آن بیش از این مدت متوقف بماند، نمونه‌های خود را از دست می‌دهد. برای تعیین زمان انقضای Lease، سیستم Timestampهای ثبت‌شده در Hostهای مختلف را با هم مقایسه می‌کند، بنابراین ساعت آن‌ها را با NTP همگام و `leaseDuration` را بسیار بیشتر از هر اختلاف ساعتی نگه دارید.
- یک Store روی پایگاه‌دادهٔ خود ثبت کنید: `PostgresWorkflowStore`، `MySqlWorkflowStore` یا پیاده‌سازی اختصاصی خودتان. در حافظه یا در فایلی روی Disk مربوط به Container، وضعیت همراه با نمونه از بین می‌رود: پیش‌فرض In-Memory تمام سفارش‌های در حال اجرا را هنگام راه‌اندازی مجدد از دست می‌دهد و راه‌اندازی در محیط Production آن را رد می‌کند. مجموعهٔ Contract Test را در CI روی Store اختصاصی خود، روی پایگاه‌دادهٔ آن و با `concurrent: true` اجرا کنید.
- پیش از شروع نسخهٔ جدید، Migrationهای Store را با `npx @nestjs/workflows migrate` یا ابزار Migration خودتان اعمال کنید و در CI با `npx @nestjs/workflows status` آن‌ها را بررسی کنید. با `NODE_ENV=production`، Store هنگام راه‌اندازی Migrate نمی‌کند و Schema عقب‌مانده راه‌اندازی را با خطا متوقف می‌کند.
- هر تعداد Worker که می‌خواهید روی هر تعداد Host اجرا کنید. اندازهٔ Connection Pool را متناسب با آن‌ها تنظیم کنید: هر نمونهٔ در حال اجرا Lease خود را تمدید می‌کند و Journal خود را از طریق Pool می‌نویسد، و هر Poll برای Claim خود یک اتصال در اختیار می‌گیرد.
- Workflowها را در همان Transaction شروع کنید که ردیف‌های کسب‌وکار آن‌ها را می‌نویسد (`transaction: tx` یا `EntityManager` در TypeORM)، تا از کار افتادن میان آن دو سفارشی بدون تکمیل بر جای نگذارد. همیشه Transaction را ارسال کنید، هرگز پایگاه‌دادهٔ ریشه را ارسال نکنید. با CQRS، رویدادها را درون همان Transaction و با قرار دادن Transaction در Dispatcher Context منتشر کنید.
- Transactionهایی را که Signal می‌فرستند کوتاه نگه دارید: Signalها و تعلیق‌هایی که Wait ثبت می‌کنند پشت آن‌ها در صف می‌مانند. روی PostgreSQL، آن‌ها و همچنین Isolation پیش‌فرض پایگاه‌داده را روی READ COMMITTED نگه دارید: Store سطح سخت‌گیرانه‌تر را رد می‌کند. روی MySQL، آن‌ها را روی REPEATABLE READ یا READ COMMITTED نگه دارید و هنگامی که Transaction با Deadlock (خطای 1213) شکست خورد آن را دوباره اجرا کنید.
- Signatureهای Webhook را راستی‌آزمایی کنید و تنها پس از Commit شدن Transaction شامل Signal پاسخ `2xx` برگردانید.
- روی نمونه‌هایی که به بررسی انسانی نیاز دارند هشدار تعریف کنید. `compensation_failed` به معنای آن است که یک عملیات جبرانی در نیمه‌راه متوقف شده، و یک نمونهٔ `failed` با `WorkflowNonDeterminismError` به معنای آن است که یک Deploy باعث اختلال در Replay شده است. `WorkflowClient.list()` آن‌ها را پیدا می‌کند و بخش [معنای هر وضعیت](/reliability/workflows#معنای-هر-وضعیت) می‌گوید با هر کدام چه کنید: پس از رفع علت `retry()` کنید یا `delete()`. برای Logها و Metricها، در `WorkflowEvents.events$` یا در کانال‌های Diagnostics به شکل `nestjs:workflows:*` (که ابزارهای Tracing بدون Nest می‌خوانند) مشترک شوید؛ بخش [رویدادها](/reliability/workflows#رویدادها) نگاشت آن‌ها روی یک Trace را نشان می‌دهد.
- نقطهٔ بی‌بازگشت خود را با `ctx.commit()` علامت‌گذاری کنید. پیش از آن، در صورت شکست یا لغو، اثر Stepهای تکمیل‌شده خنثی می‌شود.
- نمونه‌های تمام‌شده را هر شب با `purge()` روی یک نمونه از برنامه پاک‌سازی کنید، همان‌طور که در [پاک‌سازی نمونه‌های تمام‌شده](/reliability/workflows#پاکسازی-نمونههای-تمامشده) نشان داده شده است. مقدار `olderThan` آن را طولانی‌تر از پنجرهٔ ارسال مجدد هر فرستنده نگه دارید: `id` هر Signal تنها تا زمانی که آن Signal ذخیره است از ثبت مجددش جلوگیری می‌کند.
- Journalها را کوتاه نگه دارید: حلقه‌ها را محدود کنید و فرایندی را که هرگز تمام نمی‌شود در یک نمونهٔ جدید ادامه دهید ([کوتاه نگه داشتن Journalها](/reliability/workflows#کوتاه-نگه-داشتن-journalها)). به فرایندی که در مقطعی باید دست بکشد یک Run Timeout بدهید ([تعیین Timeout برای کل Workflow](/reliability/workflows#تعیین-timeout-برای-کل-workflow)).
- محدودیت‌های هم‌زمانی و Rate Limit را متناسب با سامانه‌هایی که Stepها صدا می‌زنند تنظیم کنید و تغییر آن‌ها را روی همهٔ Processها Deploy کنید: هر Process محدودیت‌های کدی را که اجرا می‌کند اعمال می‌کند. به‌محض اینکه برخی نمونه‌ها اولویت گرفتند، به بقیه نیز اولویت بدهید، زیرا نمونه‌های بدون اولویت اول اجرا می‌شوند.
- یک Schedule تعریف‌شده را روی تمام Processهایی Deploy کنید که Workflow آن را ثبت می‌کنند: تنها Workerهایی که کد آن‌ها این Schedule را تعریف کرده باشد رخدادهایش را شروع می‌کنند. Schedule حذف‌شده در یک Deploy (یا Schedule مربوط به Workflow حذف‌شده) همچنان روی Processهای کد قدیمی شروع می‌شود و حدود پنج دقیقه پس از توقف آخرین آن‌ها حذف می‌شود. برای کاری که در نبود Worker در زمان سررسید نباید نادیده گرفته شود، `missed` را تنظیم کنید. اگر Processهای کدهای دیگر پایگاه‌داده را به اشتراک می‌گذارند، یک Schedule را به مدت پنج دقیقه بدون Worker دارای کد تعریف‌کنندهٔ آن رها نکنید: آن‌ها حذفش می‌کنند و به‌محض شروع یکی از آن‌ها از نو آغاز می‌شود.
- داده‌های ذخیره‌شده در Store را با یک Codec و کلیدهایی از Secret Manager خود رمزنگاری کنید ([رمزنگاری داده‌های ذخیره‌شده توسط Workflowها](/reliability/workflows#رمزنگاری-دادههای-ذخیرهشده-توسط-workflowها)). هر کلید قدیمی را تا زمانی که داده‌ای رمزنگاری‌شده با آن ممکن است خوانده شود در فهرست نگه دارید و شناسه و کلیدهایی انتخاب کنید که اطلاعات حساسی نداشته باشند، زیرا خواندنی می‌مانند.

#### مرجع

##### گزینه‌های Module

`WorkflowsModule.forRoot()` این گزینه‌ها را می‌پذیرد؛ `forRootAsync()` آن‌ها را از `useFactory`، `useClass` یا `useExisting` (یک کلاس پیاده‌سازی‌کنندهٔ `WorkflowsOptionsFactory`) دریافت می‌کند. Token گزینه‌ها `WORKFLOWS_MODULE_OPTIONS` است. Store یک گزینه نیست: آن را با `WorkflowStorage` ثبت کنید، همان‌طور که در [نگهداری Workflowها در پایگاه‌داده](/reliability/workflows#نگهداری-workflowها-در-پایگاهداده) آمده است.

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `worker.enabled` | `true` | اجرای حلقهٔ Polling. `worker: false` شکل کوتاه‌شدهٔ `enabled: false` است: Process، Workflowها را شروع می‌کند، به آن‌ها Signal می‌فرستد و وضعیتشان را بررسی می‌کند و `WorkflowWorker.drain()` نمونه‌های سررسیدشده را بر حسب تقاضا اجرا می‌کند |
| `worker.id` | `hostname:pid:random` | نام Worker که به‌عنوان `leaseOwner` نمونه نمایش داده می‌شود |
| `worker.concurrency` | `10` | تعداد نمونه‌هایی که این Process هم‌زمان اجرا می‌کند |
| `worker.pollInterval` | `'1s'` | بازهٔ جست‌وجو برای نمونه‌های سررسیدشده. هر `start()` یا `signal()` محلی بلافاصله حلقه را بیدار می‌کند |
| `worker.leaseDuration` | `'30s'` | مدت اعتبار یک Claim بدون تمدید، و در نتیجه مدت نگه داشتن نمونه‌ها توسط یک Process ازکارافتاده |
| `worker.heartbeatInterval` | یک‌سوم `leaseDuration` | بازهٔ تمدید Lease توسط یک نمونهٔ در حال اجرا |
| `worker.shutdownTimeout` | `'10s'` | مدت انتظار برای اتمام اجراهای جاری هنگام خاموش شدن، پیش از واگذاری مجدد آن‌ها به Store |
| `retry` | 3 تلاش، `'1s'` با دو برابر شدن تا `'5m'`، بدون Jitter | پیش‌فرض برای تمام Stepها. Fieldهای Retry را در پایین ببینید |
| `journal.warnEntries`، `journal.warnBytes` | `1000`، `1000000` | با رسیدن به هر یک از این دو حد، ثبت هشدار در Log و Emit کردن `journal-large`، یک بار به‌ازای هر نمونه ([کوتاه نگه داشتن Journalها](/reliability/workflows#کوتاه-نگه-داشتن-journalها)) |
| `journal.maxEntries`، `journal.maxBytes` | `10000`، `10000000` | با رسیدن به هر یک از این دو حد، شکست نمونه با `WorkflowJournalLimitError` پیش از ثبت ورودی بعدی. `Infinity` بررسی را غیرفعال می‌کند |
| `clock` | ساعت سیستم | یک `WorkflowClock`. Testها یک `ManualWorkflowClock` ارسال می‌کنند ([Test با ساعت دستی](/reliability/workflows#test-با-ساعت-دستی)) |
| `allowInMemoryStorage` | `false` | با `NODE_ENV=production` و بدون Store ثبت‌شده، راه‌اندازی شکست می‌خورد؛ با مقدار `true` برنامه در این شرایط هم با In-Memory Store اجرا می‌شود |
| `codec` | ندارد | یک `WorkflowPayloadCodec`، کلاس آن یا فهرستی از آن‌ها: اولی کدگذاری می‌کند و هر کدام Payloadهایی را که خودش کدگذاری کرده رمزگشایی می‌کند ([رمزنگاری داده‌های ذخیره‌شده توسط Workflowها](/reliability/workflows#رمزنگاری-دادههای-ذخیرهشده-توسط-workflowها)) |
| `isGlobal` | `true` | Module را به‌صورت سراسری ثبت می‌کند. در سطح بالای `forRoot()` و `forRootAsync()` |

گزینهٔ `retry` (مربوط به Module، `retry` یک Step یا `compensateRetry` آن) عددی برای تعداد تلاش‌ها، `false` برای یک تلاش، یا شیئی با این Fieldها است. تنظیمات `retry` هر Step با تنظیمات Module ادغام می‌شوند و برای هر Field، مقدار تعیین‌شده در Step اولویت دارد.

| Field | پیش‌فرض | معنا |
| --- | --- | --- |
| `attempts` | `3` | کل تعداد تلاش‌ها، شامل تلاش اول |
| `backoff.delay` | `'1s'` | مدت انتظار پیش از نخستین تلاش مجدد |
| `backoff.factor` | `2` | ضریب رشد به‌ازای هر تلاش مجدد؛ `1` انتظار را ثابت نگه می‌دارد |
| `backoff.maxDelay` | `'5m'` | سقف مدت یک انتظار |
| `backoff.jitter` | `'none'` | `'full'` (از صفر تا مدت انتظار)، `'equal'` (از نصف تا تمام آن) یا `'none'` |
| `retryIf` | همهٔ خطاها | `(error, attempt) => boolean`: مقدار `false` بلافاصله Step را به شکست می‌کشاند |

`backoff` همچنین می‌تواند تابعی به شکل `(attempt, error) => duration` باشد. در صورت بروز `NonRetryableStepError` هرگز تلاش مجدد انجام نمی‌شود.

##### PostgreSQL Store

`new PostgresWorkflowStore(options, workflowStorage)` از `@nestjs/workflows/postgres` این گزینه‌ها را می‌پذیرد:

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `executor` | الزامی | شیوهٔ دسترسی Store به پایگاه‌داده: `fromDrizzle(db)`، `fromTypeOrm(dataSource)`، `fromPg(pool)`، `fromPrisma(prisma, options)` یا `fromKysely(db)` |
| `schema` | `'nest_workflows'` | نام Schema جدول‌های آن که نخستین Migration می‌سازد. حروف، ارقام و زیرخط، بدون شروع با رقم، حداکثر 63 نویسه |
| `migrate` | `true`، به‌جز با `NODE_ENV=production` | اعمال Migrationهای معوق هنگام شروع برنامه. با `false`، تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد راه‌اندازی با `WorkflowSchemaError` شکست می‌خورد |

هر Executor، Database Client شما و نوع مخصوص به خود از شیء Transaction را می‌گیرد که `start()` و `signal()` سپس آن را در `transaction` می‌پذیرند:

| Executor | ورودی | شیء Transaction |
| --- | --- | --- |
| `fromDrizzle(db)` | یک پایگاه‌دادهٔ PostgreSQL در Drizzle با هر Driver | همان شیء `tx` ارائه‌شده به Callback توسط `db.transaction()` |
| `fromTypeOrm(dataSource)` | یک `DataSource` از نوع `postgres` یا `manager` آن | شیء `EntityManager` ارائه‌شده به Callback توسط `dataSource.transaction()`، یا یک `QueryRunner` پس از `startTransaction()` |
| `fromPg(pool)` | یک `Pool` از node-postgres یا یک `Client` متصل | یک Client (مانند خروجی `pool.connect()`) پس از `BEGIN` |
| `fromPrisma(prisma, options)` | یک Prisma Client روی PostgreSQL از طریق یک Driver Adapter مانند `@prisma/adapter-pg` یا موتور Prisma. گزینه‌های `maxWait` (پیش‌فرض `'10s'`) و `timeout` (پیش‌فرض `'1m'`) Transactionهای خود Store را محدود می‌کنند | همان شیء Transaction Client ارائه‌شده به Callback توسط `prisma.$transaction()` |
| `fromKysely(db)` | یک نمونهٔ `Kysely` با Dialect مربوط به PostgreSQL. دستورهای Store از Pluginهای آن صرف‌نظر می‌کنند | همان شیء Transaction ارائه‌شده به Callback توسط `db.transaction().execute()`، یا یک Controlled Transaction |

متد `migrate()` در Store، فارغ از مقدار گزینهٔ `migrate`، بلافاصله Migrationهای معوق را اعمال می‌کند و Promise آن با نسخه‌های اعمال‌شده Resolve می‌شود. `PostgresWorkflowStore.migrationSql()` کد SQL آن‌ها را همراه با دستورهای ثبت نسخه برمی‌گرداند. گزینه‌های آن عبارت‌اند از `schema`، نسخه‌های شروع `from` (پیش‌فرض `0` برای پایگاه‌دادهٔ جدید) و مقصد `to` (پیش‌فرض: نسخه‌ای که پکیج به آن نیاز دارد) و `statementBreakpoints` که دستورها را با خطوط `--> statement-breakpoint` مخصوص drizzle-kit جدا می‌کند. اگر از نسخهٔ 0 شروع کنید، کد SQL با `CREATE SCHEMA IF NOT EXISTS` شروع می‌شود که به دسترسی CREATE روی پایگاه‌داده نیاز دارد: اگر شخص دیگری Schema را برایتان ایجاد کرده است، این دستور را از SQL حذف کنید. `PostgresWorkflowStore.schemaVersion` نسخه‌ای است که پکیج به آن نیاز دارد. نسخهٔ خود یک Schema بالاترین نسخه در جدول `migrations` آن است.

##### MySQL Store

`new MySqlWorkflowStore(options, workflowStorage)` از `@nestjs/workflows/mysql` روی MySQL 8.4 LTS و 9.x اجرا می‌شود و این گزینه‌ها را می‌پذیرد:

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `executor` | الزامی | شیوهٔ دسترسی Store به پایگاه‌داده: `fromDrizzle(db)`، `fromTypeOrm(dataSource)`، `fromMysql2(pool)`، `fromPrisma(prisma, options)` یا `fromKysely(db)` از `@nestjs/workflows/mysql` |
| `schema` | `'nest_workflows'` | ابتدای نام جدول‌های آن (`nest_workflows_instances`...) در پایگاه‌دادهٔ اتصال. حروف کوچک، ارقام و زیرخط، بدون شروع با رقم، حداکثر 40 نویسه |
| `migrate` | `true`، به‌جز با `NODE_ENV=production` | اعمال Migrationهای معوق هنگام شروع برنامه، هر بار یک دستور. با `false`، تا زمانی که جدول‌ها از نسخهٔ مورد نیاز عقب باشند راه‌اندازی با `WorkflowSchemaError` شکست می‌خورد |

| Executor | ورودی | شیء Transaction |
| --- | --- | --- |
| `fromDrizzle(db)` | یک پایگاه‌دادهٔ MySQL در Drizzle (`drizzle-orm/mysql2`) | همان شیء `tx` ارائه‌شده به Callback توسط `db.transaction()` |
| `fromTypeOrm(dataSource)` | یک `DataSource` از نوع `mysql` یا `manager` آن | شیء `EntityManager` ارائه‌شده به Callback توسط `dataSource.transaction()`، یا یک `QueryRunner` پس از `startTransaction()` |
| `fromMysql2(pool)` | یک mysql2 Pool یا یک اتصال | یک اتصال (مانند خروجی `pool.getConnection()`) پس از `beginTransaction()` |
| `fromPrisma(prisma, options)` | یک Prisma Client روی MySQL از طریق `@prisma/adapter-mariadb`. گزینه‌های `maxWait` (پیش‌فرض `'10s'`) و `timeout` (پیش‌فرض `'1m'`) Transactionهای خود Store از جمله `migrate()` را محدود می‌کنند: برای آن `timeout` را افزایش دهید یا از خط فرمان Migrate کنید | همان شیء Transaction Client ارائه‌شده به Callback توسط `prisma.$transaction()` |
| `fromKysely(db)` | یک نمونهٔ `Kysely` با `MysqlDialect`. دستورهای Store از Pluginهای آن صرف‌نظر می‌کنند | همان شیء Transaction ارائه‌شده به Callback توسط `db.transaction().execute()`، یا یک Controlled Transaction |

هنگام راه‌اندازی، Store وضعیت Server و اتصال را بررسی می‌کند: MySQL نه MariaDB؛ یک `sql_mode` سخت‌گیرانه (`STRICT_TRANS_TABLES`، پیش‌فرض MySQL) که بدون آن MySQL مقدار بیش از حد طولانی برای ستون را برش می‌دهد؛ و وجود یک پایگاه‌داده که جدول‌هایش در آن قرار گیرند. این Store تعداد ردیف‌های تطبیق‌یافته توسط یک Update را می‌شمارد، بنابراین پرچم `FOUND_ROWS` در mysql2 را (که به‌صورت پیش‌فرض روشن است و در Adapter مربوط به Prisma نام آن `foundRows` است) روشن و حالت SQL به نام `NO_BACKSLASH_ESCAPES` را خاموش نگه دارید.

شناسه‌ها، نام‌ها و کلیدهای آن ستون‌های دارای Index با طول محدود برحسب نویسه هستند:

| کلید | حداکثر |
| --- | --- |
| شناسهٔ یک نمونه، شامل فرزند (به‌صورت پیش‌فرض `<parent id>/<workflow>#<n>`) و نمونه‌ای که یک Schedule شروع می‌کند (`<schedule id>@<time>`) | 255 |
| شناسهٔ یک Schedule | 230 |
| نام یک Workflow، نام یک Signal، `key` و `id`، کلید هم‌زمانی، کلید Rate Limit | 255 |
| نام یک ورودی Journal: مربوط به Step، Sleep یا Wait و مواردی که موتور اضافه می‌کند مانند `$compensate:<step>` و `$child:<child id>` | 512 |

مقدار طولانی‌تر پیش از هر SQL با `RangeError` (که نام آن را ذکر می‌کند) شکست می‌خورد. `migrate()` و `MySqlWorkflowStore.schemaVersion` مانند PostgreSQL Store هستند. `MySqlWorkflowStore.migrationSql()` همان گزینه‌ها را می‌پذیرد و دستورها را برای اعمال به‌ترتیب (هر کدام یک بار) برمی‌گرداند، و `MySqlWorkflowStore.migrationStatements()` گزینه‌های `schema`، `from` و `to` را می‌گیرد و آن‌ها را یکی در هر رشته برای ابزاری که در هر فراخوانی یک دستور اجرا می‌کند برمی‌گرداند. نسخهٔ خود یک Schema بالاترین نسخهٔ اعمال‌شده در جدول `<schema>_migrations` آن است.

##### خط فرمان

`npx @nestjs/workflows` Migrationهای هر یک از دو Store را در مرحلهٔ Deploy اعمال یا در CI بررسی می‌کند. گزینه‌های `--url` (پیش‌فرض `DATABASE_URL`) و `--schema` (پیش‌فرض `nest_workflows`) را می‌پذیرد. URL نوع Store را انتخاب می‌کند: `postgres://` یا `postgresql://` برای PostgreSQL (نیازمند نصب بودن `pg`) و `mysql://` برای MySQL (نیازمند نصب بودن `mysql2`).

| دستور | عملکرد |
| --- | --- |
| `migrate` | Migrationهای معوق را اعمال می‌کند، همان‌طور که `migrate: true` هنگام راه‌اندازی انجام می‌دهد |
| `status` | نسخهٔ Schema و نسخهٔ مورد نیاز پکیج را چاپ می‌کند و تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد با کد 1 خارج می‌شود |
| `sql` | خروجی SQL مربوط به `migrationSql()` را از `--from` تا `--to` بدون نیاز به پایگاه‌داده چاپ می‌کند: برای PostgreSQL، یا برای MySQL با `--dialect mysql`. گزینهٔ `--statement-breakpoints` دستورها را برای drizzle-kit جدا می‌کند |

##### قرارداد Store

`PostgresWorkflowStore` و `MySqlWorkflowStore` Interface `WorkflowStore` را پیاده‌سازی می‌کنند. برای پایگاه‌دادهٔ دیگر، آن را در یک Provider اختصاصی پیاده‌سازی کنید. JSDoc هر متد روی `WorkflowStore` می‌گوید آن متد چه کاری باید انجام دهد و هر قاعده از کدام Race Condition جلوگیری می‌کند.

**ثبت.** Store یک Singleton Provider عادی است که در Constructor خود `registerSource(this)` را روی `WorkflowStorage` قابل‌تزریق فراخوانی می‌کند. Registry بلافاصله ساختار آن را بررسی می‌کند، ثبت دوم را رد می‌کند مگر اینکه `replace: true` ارسال شده باشد، و هنگام مقداردهی اولیهٔ `WorkflowsModule` قفل می‌شود و Store مورد استفاده را Log می‌کند. یک Request-Scoped Provider، یک Provider در یک Lazy-Loaded Module یا یک Lifecycle Hook بیش از حد دیر ثبت می‌شوند و خطا پرتاب می‌کنند. بدون هیچ ثبتی، Module از `InMemoryWorkflowStore` استفاده می‌کند: راه‌اندازی مجدد تمام نمونه‌های در حال اجرا را از بین می‌برد و دو Process آن‌ها را به اشتراک نمی‌گذارند. همچنین نمی‌تواند به Transaction شما بپیوندد، بنابراین `start()` و `signal()` با گزینهٔ `transaction` بلافاصله می‌نویسند و نخستین بار هشداری Log می‌شود. با `NODE_ENV=production`، راه‌اندازی در عوض با خطایی که Storeهای پکیج و Interface مورد نیاز برای پیاده‌سازی را نام می‌برد شکست می‌خورد، مگر اینکه `allowInMemoryStorage: true` در گزینه‌های Module تنظیم کرده باشید.

**Atomicity.** Workerها، Signalها، لغوها، Retryها، پاک‌سازی‌ها و Scheduleها از طریق Store با یکدیگر رقابت می‌کنند. `claim()` هرگز نباید Lease یک نمونه را هم‌زمان به دو Worker بدهد، `write()` تنها باید تا زمانی که Lease مربوط به Worker برقرار است بنویسد و `signal()` نباید نمونه‌ای را که در حال ورود به حالت تعلیق است از قلم بیندازد. بنابراین هر متد تغییردهندهٔ وضعیت، یک دستور شرطی واحد یا یک Transaction با Lock مناسب است، هرگز خواندن و به دنبال آن نوشتن نیست. دو متد اختیاری هستند: `createInTransaction()` و `signalInTransaction()` که `start()` و `signal()` آن‌ها را با همان شیء Transaction شما، بدون تغییر، فراخوانی می‌کنند. این دو متد باید عملیات نوشتن را از طریق همان Transaction انجام دهند و Handle ریشه را (که نوشتن‌هایش مستقل Commit می‌شوند) رد کنند. روی PostgreSQL، `signalInTransaction()` همچنین هر Transaction با سطح Isolation غیر از READ COMMITTED را رد می‌کند، زیرا ممکن است هنگام بیدار کردن نمونه‌ها، Waitهایی را که پس از Snapshot آن Transaction Commit شده‌اند نبیند.

**آزمایش آن** با مجموعهٔ Test از `@nestjs/workflows/testing` انجام می‌شود. `workflowStoreContract()` قرارداد را به‌صورت موارد Test (شامل رقابت‌ها) برای هر Test Runner برمی‌گرداند. Testهای آموزش آن را روی `PostgresWorkflowStore` از طریق Drizzle و روی `MySqlWorkflowStore` روی MySQL اجرا می‌کنند، همان‌طور که شما روی Store خودتان اجرا می‌کنید، با تابعی که Store را روی جدول‌های خالی برمی‌گرداند:

```typescript
@@filename(test/drizzle-workflow.store.spec)
// The concurrency cases run too; with one connection, PGlite runs them one statement at a time.
const cases = workflowStoreContract(() => freshStore(db), { concurrent: true, transaction: (work) => db.transaction(work) });
for (const c of cases) {
  it(c.name, c.run);
}
```

با `concurrent: true`، مجموعه Claimها (از جمله تحت محدودیت‌ها)، Signalها، تعلیق‌ها، نوشتن‌های نهایی فرزندان، لغوها و Terminateها، Retryها، پاک‌سازی‌ها و Claimهای Schedule را با یکدیگر به رقابت می‌اندازد: برای نمونه 60 Signal در برابر 60 تعلیق. آن را روی یک Server پایگاه‌داده با Connection Pool نیز اجرا کنید، جایی که Store بدون Lockهای مناسب در آن شکست می‌خورد. با گزینهٔ `transaction` (تابعی که یکی از Transactionهای شما را باز می‌کند)، موارد مربوط به دو متد اختیاری نیز اجرا می‌شوند. Testهای خود پکیج این مجموعه را روی یک Drizzle Store دست‌نویس اجرا می‌کنند تا نشان دهند که یک Store نوشته‌شده بر اساس همین Interface می‌تواند این Testها را با موفقیت بگذراند.

پکیج‌های ساخته‌شده روی این موتور (مانند یک Job Queue) بخش‌های مستقل از ذخیره‌سازی آن (ساعت‌ها، Retryها، Payload Codecها، محدودیت‌ها، حلقهٔ Leased Worker و Scheduleها) را از `@nestjs/workflows/core` می‌گیرند؛ برنامه‌ها به آن نیازی ندارند.

##### گزینه‌های فراخوانی

| فراخوانی | گزینه‌ها | توضیح در |
| --- | --- | --- |
| `@Workflow(name, options)` | `version` (پیش‌فرض `1`)، `timeout` (Run Timeout؛ پیش‌فرض ندارد)، `concurrency` (`limit` و یک تابع `key` برای محدودیت به‌ازای هر کلید؛ یکی از هر کدام در یک آرایه)، `rateLimit` (`max`، `duration` و یک تابع `key`؛ یکی از هر کدام در یک آرایه)، `schedules` (گزینه‌های Schedule را در پایین ببینید) | [Deploy ایمن تغییرات](/reliability/workflows#deploy-ایمن-تغییرات)، [تعیین Timeout برای کل Workflow](/reliability/workflows#تعیین-timeout-برای-کل-workflow)، [محدود کردن تعداد اجراهای هم‌زمان](/reliability/workflows#محدود-کردن-تعداد-اجراهای-همزمان)، [اجرای Workflowها طبق Schedule](/reliability/workflows#اجرای-workflowها-طبق-schedule) |
| `ctx.step(name, fn, options)` | `retry`، `timeout`، `heartbeatTimeout`، `compensate`، `compensateRetry` | [نوشتن Workflow](/reliability/workflows#نوشتن-workflow)، [Stepهای طولانی‌مدت](/reliability/workflows#stepهای-طولانیمدت) |
| `ctx.waitForSignal(name, signal, options)` | `key`، `timeout` (در صورت گذشتن، `null` برمی‌گرداند)، `match` (یک فیلتر خالص روی Payload) | [انتظار برای Webhook تحویل](/reliability/workflows#انتظار-برای-webhook-تحویل) |
| `ctx.sleep(name, duration)` | یک مدت‌زمان، یا شیئی با `until` (یک `Date` یا میلی‌ثانیهٔ Epoch) | [درخواست ثبت نظر پس از یک هفته انتظار](/reliability/workflows#درخواست-ثبت-نظر-پس-از-یک-هفته-انتظار) |
| `ctx.waitForAny(name, conditions)` | شیئی از شرط‌ها: `ctx.signalWait(signal, options)` (`key`، `match`)، `ctx.timer(duration)` (مدت‌زمان یا شیئی با `until`) یا Handle یک فرزند. با `key` و `value` برنده به نتیجه می‌رسد | [انتظار برای هر کدام که زودتر رخ دهد](/reliability/workflows#انتظار-برای-هر-کدام-که-زودتر-رخ-دهد) |
| `ctx.startChild(workflow, input, options)`، `ctx.executeChild(workflow, input, options)` | `id` (پیش‌فرض: شناسهٔ والد، نام Workflow و شمارنده، مانند `order-71e1973d/shipment#1`)، `version`، `timeout`، `parentClose` (`'cancel'`، `'terminate'` یا `'abandon'`؛ پیش‌فرض `'cancel'`)، `priority` (پیش‌فرض: اولویت والد)، `concurrencyKey`، `rateLimitKey` | [شروع Child Workflowها](/reliability/workflows#شروع-child-workflowها) |
| `ctx.setStatus(status)` | یک مقدار JSON تا 16 KiB، یا `undefined` برای پاک کردن آن | [گزارش وضعیت آن](/reliability/workflows#گزارش-وضعیت-آن) |
| `ctx.schedule` | فراخوانی نیست: `id` مربوط به Schedule و زمان `at` رخدادی که نمونه را شروع کرده، یا `null` | [اجرای Workflowها طبق Schedule](/reliability/workflows#اجرای-workflowها-طبق-schedule) |
| `WorkflowClient.start(workflow, input, options)` | `id` (پیش‌فرض یک UUID تصادفی، یا درون یک Step شناسه‌ای مشتق از Step)، `version` (پیش‌فرض بالاترین نسخهٔ ثبت‌شده)، `timeout` (پیش‌فرض مقدار Decorator)، `transaction`، `priority` (1 تا 2,097,151، عدد کمتر اول؛ به‌صورت پیش‌فرض اولویتی تعیین نمی‌شود و نمونه‌های بدون اولویت پیش از همه اجرا می‌شوند)، `concurrencyKey`، `rateLimitKey` (به‌جای کلیدهایی که محدودیت‌ها محاسبه می‌کنند) | [شروع Workflow هم‌زمان با ثبت سفارش](/reliability/workflows#شروع-workflow-همزمان-با-ثبت-سفارش)، [محدود کردن تعداد اجراهای هم‌زمان](/reliability/workflows#محدود-کردن-تعداد-اجراهای-همزمان) |
| `WorkflowClient.signal(signal, payload, options)` | `key`، `id` (یک Signal با نام و شناسهٔ یکسان را یک بار ذخیره می‌کند؛ درون یک Step از Step مشتق می‌شود)، `transaction` | [انتظار برای Webhook تحویل](/reliability/workflows#انتظار-برای-webhook-تحویل)، [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) |
| `WorkflowClient.startAndWait(workflow, input, options, wait)` | گزینه‌های `start()` به‌جز `transaction`، و گزینه‌های `result()` به‌عنوان `wait` | [انتظار برای نتیجه](/reliability/workflows#انتظار-برای-نتیجه) |
| `WorkflowClient.result(id, options)` | `timeout` (زمان واقعی؛ پیش‌فرض ندارد)، `signal` (با Abort شدن انتظار را متوقف می‌کند) | [انتظار برای نتیجه](/reliability/workflows#انتظار-برای-نتیجه) |
| `WorkflowClient.getStatus(id, options)` | `journal`، `children` | [گزارش وضعیت آن](/reliability/workflows#گزارش-وضعیت-آن)، [شروع Child Workflowها](/reliability/workflows#شروع-child-workflowها) |
| `WorkflowClient.cancel(id, reason)`، `terminate(id, reason)` | ندارد | [امکان لغو سفارش برای تیم پشتیبانی](/reliability/workflows#امکان-لغو-سفارش-برای-تیم-پشتیبانی)، [Retry، حذف یا Terminate](/reliability/workflows#retry،-حذف-یا-terminate) |
| `WorkflowClient.list(filter)` | `status` (یکی یا فهرستی از آن‌ها)، `workflow`، `version`، `parentId`، `scheduleId`، `limit` (پیش‌فرض `100`)، `offset` | [Deploy ایمن تغییرات](/reliability/workflows#deploy-ایمن-تغییرات) |
| `WorkflowClient.retry(id, options)` | `timeout` (یک Run Timeout جدید از اکنون، یا `false` برای نداشتن آن؛ پیش‌فرض مقدار نمونه) | [Retry، حذف یا Terminate](/reliability/workflows#retry،-حذف-یا-terminate) |
| `WorkflowClient.delete(id, options)` | `force` (حذف نمونهٔ ناتمام نیز؛ پیش‌فرض `false`) | [Retry، حذف یا Terminate](/reliability/workflows#retry،-حذف-یا-terminate) |
| `WorkflowClient.purge(options)` | `olderThan` (الزامی)، `status` (پیش‌فرض `completed`، `failed` و `cancelled`)، `batchSize` (پیش‌فرض `500`) | [پاک‌سازی نمونه‌های تمام‌شده](/reliability/workflows#پاکسازی-نمونههای-تمامشده) |
| `WorkflowClient.schedules`، یا `WorkflowSchedules` قابل‌تزریق | `upsert(id, options)` (گزینه‌های Schedule همراه با `workflow` و به‌طور اختیاری `version` و یک `input` از نوع JSON)، `get(id)`، `list(filter)` (`workflow`، `limit`، `offset`)، `remove(id)`، `pause(id)` و `resume(id)` (هیچ‌کدام ورودی ذخیره‌شده را دوباره رمزنگاری نمی‌کنند)، `trigger(id)` (در هر Process که Workflow را ثبت کرده باشد، مگر اینکه Schedule یک `version` را ثابت کرده باشد) و `preview(schedule, options)` (شناسه یا زمان‌بندی یک Schedule؛ `from` و `count` با پیش‌فرض `10`) | [اجرای Workflowها طبق Schedule](/reliability/workflows#اجرای-workflowها-طبق-schedule) |
| `@StartOn(event, options)` | `id` (الزامی)، `input` (پیش‌فرض خود رویداد)، `priority`، `concurrencyKey`، `rateLimitKey` (مانند `start()`: یک مقدار یا تابعی از رویداد که در آن `undefined` پیش‌فرض را نگه می‌دارد) | [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) |
| `@SignalOn(event, options)` | `signal`، `key`، `id`، `payload` (پیش‌فرض خود رویداد) | [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) |
| `EventBus.publish(event, context)`، `publishAll(events, context)`، `commit(context)` یک Aggregate (`@nestjs/cqrs` 12.1 یا بالاتر) | `transaction`، که پس از Import شدن `WorkflowsCqrsModule` از Dispatcher Context خوانده می‌شود | [همراه با CQRS](/reliability/workflows#همراه-با-cqrs) |

تابع یک Step مقادیر `idempotencyKey`، `attempt`، `signal`، `progress` و `heartbeat()` را دریافت می‌کند؛ یک Compensation همین مقادیر را به‌علاوهٔ دلیل برگرداندن Workflow دریافت می‌کند.

یک Schedule (تعریف‌شده در `@Workflow()` یا ذخیره‌شده با `upsert()`) این گزینه‌ها را می‌پذیرد:

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `id` | در `@Workflow()` الزامی است | در سطح کل برنامه یکتا: حروف، ارقام، `.`، `:`، `_` و `-`. `upsert()` آن را به‌عنوان نخستین آرگومان می‌گیرد |
| `cron`، `every`، `rrule` | یکی از این سه الزامی است | یک عبارت Cron با 5 Field یا 6 Field با ثانیه در ابتدا؛ یک بازهٔ دست‌کم یک ثانیه‌ای محاسبه‌شده از `startAt`؛ یا یک قاعدهٔ تکرار RFC 5545 |
| `tz` | `'UTC'` | منطقهٔ زمانی IANA برای `cron` و `rrule`. با `every` مجاز نیست |
| `startAt`، `endAt` | ندارد | هیچ رخدادی پیش از `startAt` یا پس از `endAt` اجرا نمی‌شود |
| `limit` | ندارد | تعداد رخدادهایی که پیش از پایان شروع می‌کند |
| `missed` | `'skip'` | رخدادهایی که هیچ Worker برای شروعشان فعال نبوده: `'skip'`، `'once'` یا `'all'` |
| `overlap` | `'skip'` | رخدادی که در حین ناتمام بودن نمونه‌ای از همین Schedule سررسید شود: `'skip'`، `'allow'`، `'cancel-previous'` یا `'buffer-one'` |
| `priority` | ندارد | اولویت نمونه‌هایی که شروع می‌کند |
| `input` | ندارد | ورودی نمونه‌ها: یک مقدار JSON، یا در `@Workflow()` تابعی از رخداد |

##### رویدادها

`WorkflowEvents.events$` هر رویداد را Emit می‌کند و آن را روی Diagnostics Channel به نام `nestjs:workflows:<type>` (برای نمونه `nestjs:workflows:step-failed`) نیز منتشر می‌کند. هر Payload دارای `type`، `id` (شناسهٔ نمونه)، `workflow`، `version` و `at` (زمان موتور به میلی‌ثانیه) است.

| رویداد | سایر Fieldها | زمان وقوع |
| --- | --- | --- |
| `workflow-started` | ندارد | نخستین اجرای یک نمونه آغاز شد |
| `workflow-resumed` | `run` | یک اجرای بعدی آغاز شد: پس از Wait، Sleep، Retry یا Crash |
| `workflow-suspended` | `wakeAt`، `waits` | یک اجرا نمونه را متوقف کرد |
| `step-completed` | `step`، `attempt`، `durationMs` | تلاش یک Step موفق شد |
| `step-failed` | `step`، `attempt`، `error`، `retryAt` | تلاش یک Step شکست خورد؛ وقتی Step دست بکشد `retryAt` برابر `null` است |
| `signal-received` | `wait`، `signal`، `signalId` | یک Wait، Signal دریافت کرد |
| `signal-timed-out` | `wait`، `signal` | مهلت یک Wait بدون Signal منطبق سپری شد |
| `workflow-compensating` | `error` | نمونه شکست خورد یا لغو شد و عملیات جبرانی را آغاز می‌کند |
| `step-compensated` | `step`، `attempt` | Compensation یک Step تکمیل شد |
| `workflow-completed` | `output` | نمونه تکمیل شد |
| `workflow-failed` | `error` | نمونه پس از اجرای Compensationهای خود شکست خورد |
| `workflow-cancelled` | `error` | نمونه پس از اجرای Compensationهای خود لغو شد؛ `error.message` دلیل آن است |
| `workflow-compensation-failed` | `error` | یک Compensation در نیمه‌راه متوقف شد. به بررسی انسانی نیاز دارد |
| `journal-large` | `entries`، `bytes` | Journal به `journal.warnEntries` یا `journal.warnBytes` رسید؛ یک بار به‌ازای هر نمونه |
| `workflow-retried` | `from`، `error` | `retry()` یک نمونهٔ `failed` یا `compensation_failed` را دوباره باز کرد؛ `error` خطایی است که داشت |
| `workflow-deleted` | `status` | `delete()` یک نمونه را حذف کرد؛ `status` وضعیتی است که داشت |
| `custom-status` | `status` | یک نوشتن وضعیت سفارشی نمونه را تغییر داد |
| `child-started` | `child`، `childWorkflow`، `childVersion` | نمونه یک فرزند شروع کرد |
| `schedule-skipped` | `reason` (`'missed'` یا `'overlap'`)، `from`، `to` | یک Schedule از رخدادهایی عبور کرد. `id` آن شناسهٔ Schedule است |

هر نمونه روی یک Trace نگاشت می‌شود، فارغ از اینکه کدام Processها در طول روزها یا هفته‌ها آن را اجرا کنند؛ بنابراین Trace را بر اساس `id` نمونه کلیدگذاری کنید. نمونه همان Root Span از `workflow-started` تا رویداد نهایی آن (`workflow-completed`، `workflow-failed`، `workflow-cancelled` یا `workflow-compensation-failed`) است. هر اجرا یک Child Span از `workflow-started` یا `workflow-resumed` تا `workflow-suspended` یا رویداد نهایی است. هر تلاش Step یک Span درون آن است که در `step-completed` (که زمان شروعش را می‌توان از روی `durationMs` محاسبه کرد) یا در `step-failed` پایان می‌یابد. سایر رویدادها، Eventهایی روی Span اجرا هستند. ابزارهای Tracing در Diagnostics Channelها مشترک می‌شوند، بنابراین این کار نیازی به هیچ کدی در برنامهٔ شما ندارد.

##### خطاها

خطاهای پکیج از `WorkflowError` ارث می‌برند، به‌جز دو موردی که جریان کنترل هستند یا خودتان آن‌ها را پرتاب می‌کنید. مواردی که روی یک نمونهٔ ناموفق دیده می‌شوند با نام خود در `error` آن قرار دارند.

| خطا | HTTP Status | زمان پرتاب |
| --- | --- | --- |
| `WorkflowIdConflictError` | `409` | `start()` با یک شناسهٔ موجود اما Workflow یا ورودی متفاوت، `signal()` با یک `id` که پیش‌تر برای همان Signal با کلید دیگر استفاده شده، یا `startChild()` با شناسه‌ای که Workflow، والد یا ورودی دیگری از آن استفاده می‌کند |
| `WorkflowNotFoundError` | `404` | `cancel()`، `terminate()`، `retry()`، `delete()` یا `result()` برای یک شناسهٔ ناشناخته، یک متد مربوط به Schedule با شناسهٔ Schedule ناشناخته، یا `start()` یا `trigger()` یک Schedule برای هر Workflow که این برنامه نتواند آن را Resolve کند |
| `WorkflowStateError` | `409` | `retry()` روی نمونه‌ای که `failed` یا `compensation_failed` نیست یا Compensationهای آن اجرا شده‌اند؛ `delete()` روی نمونهٔ ناتمام بدون `force`؛ رقابت هر کدام با تغییر دیگر روی نمونه؛ `upsert()` یا `remove()` روی یک Schedule تعریف‌شده در کد |
| `NonRetryableStepError` | ندارد | خودتان آن را از یک Step پرتاب می‌کنید تا Step بدون تلاش مجدد شکست بخورد |
| `StepFailedError` | ندارد | درون `run()`، تلاش‌های یک Step بدون موفقیت پایان یافته‌اند؛ شامل `step`، `attempts` و نام و پیام خطای اصلی در `cause` |
| `StepTimeoutError` | ندارد | تلاش یک Step از `timeout` یا `heartbeatTimeout` خود گذشت. دوباره تلاش می‌شود |
| `WorkflowFailedError` | ندارد | `ctx.fail()` نمونه را به شکست کشاند. همچنین خطایی که `result()` و `startAndWait()` برای نمونه‌ای که بدون تکمیل پایان یافته با آن رد می‌شوند، شامل `instanceId`، `status` و خطای آن در `cause` |
| `ChildWorkflowFailedError` | ندارد | یک فرزند شکست خورده، لغو یا Terminate شده است: خطایی که `ctx.executeChild()` و `result()` یک فرزند در والد پرتاب می‌کنند، شامل `workflow`، `instanceId`، `status` و خطای فرزند در `cause`. از `WorkflowFailedError` ارث می‌برد |
| `WorkflowResultTimeoutError` | ندارد | `result()` یا `startAndWait()` بیش از `timeout` خود منتظر ماند، شامل `instanceId` و `timeoutMs`. نمونه به اجرا ادامه می‌دهد |
| `WorkflowDefinitionError` | ندارد | استفادهٔ دو بار از یک نام در یک اجرا، یا فراخوانی `ctx` درون یک Step. نمونه بدون Compensation شکست می‌خورد |
| `WorkflowNonDeterminismError` | ندارد | یک Deploy Stepهایی را که نمونه‌های در حال اجرا در Journal ثبت کرده‌اند تغییر نام داده، حذف یا جابه‌جا کرده است. از `WorkflowDefinitionError` ارث می‌برد. [Deploy ایمن تغییرات](/reliability/workflows#deploy-ایمن-تغییرات) |
| `WorkflowInterrupt` | ندارد | جریان کنترل موتور (یک تعلیق یا یک لغو). آن را دوباره پرتاب کنید؛ `isWorkflowInterrupt()` آن را شناسایی می‌کند |
| `WorkflowTimeoutError` | ندارد | تنها با نام، روی نمونه‌ای که از Run Timeout خود گذشته: Compensation اجرا کرده و شکست خورده است |
| `WorkflowCancelledError` | ندارد | تنها با نام، روی یک نمونهٔ لغوشده: پیام آن دلیل لغو است |
| `WorkflowTerminatedError` | ندارد | تنها با نام، روی یک نمونهٔ Terminate شده که به‌صورت `cancelled` پایان می‌یابد: پیام آن دلیل است |
| `WorkflowDeletedError` | ندارد | تنها با نام، به‌عنوان علت خطای `ChildWorkflowFailedError` در والد، وقتی `delete()` با `force` فرزند را پیش از پایانش حذف کرده است |
| `WorkflowJournalLimitError` | ندارد | تنها با نام، روی نمونه‌ای که Journal آن به `journal.maxEntries` یا `journal.maxBytes` رسیده: Compensation اجرا کرده و شکست خورده است |
| `WorkflowSchemaError` | ندارد | Schema مربوط به `PostgresWorkflowStore` یا `MySqlWorkflowStore` درحالی‌که `migrate` خاموش است از Migrationهای پکیج عقب است، یا اعمال آن‌ها شکست خورده (`cause`؛ در MySQL، پیام خطا نام دستوری را ذکر می‌کند که اجرای بعدی از آنجا ادامه می‌یابد): راه‌اندازی و هر فراخوانی تا رفع آن شکست می‌خورند. شامل `schema`، `version` و `requiredVersion`. از `@nestjs/workflows/postgres` و `@nestjs/workflows/mysql` |

`MySqlWorkflowStore` همچنین هر شناسه، نام یا کلید طولانی‌تر از ستونش را پیش از هر SQL با `RangeError` رد می‌کند ([MySQL Store](/reliability/workflows#mysql-store)). اگر در Transaction شما Deadlock رخ دهد، خطای 1213 از MySQL به کد شما می‌رسد. Store این Transaction را دوباره اجرا نمی‌کند، زیرا عملیات نوشتن شما هم Rollback شده‌اند.
