### Webhookها

پکیج `@nestjs/webhooks` پس از Commit شدن Transaction، Webhookهای امضاشده را برای شرکای شما می‌فرستد و در صورت شکست، برای ارسال دوباره تلاش می‌کند. این پکیج Webhookهای دریافتی را هم بر اساس Body خام آن‌ها اعتبارسنجی می‌کند.

> info **نکته** برای مشاهدهٔ کاربرد Webhookهای یک ارائه‌دهندهٔ پرداخت در یک فروشگاه کامل، راهنمای [پذیرش پرداخت با Webhookها در Node.js](/tutorials/payments-webhooks) را دنبال کنید.

یک فروشگاه آنلاین غذای گربه و ملزومات حیوانات، محصولات خود را از طریق API به پناهگاه‌های گربه و فروشندگان واسطه‌ای می‌فروشد که به‌صورت عمده خرید می‌کنند. Northside Pet Supplies که یک فروشندهٔ واسطه است، سفارشی ثبت می‌کند و می‌خواهد بدون Polling متوجه شود سفارش چه زمانی ارسال و چه زمانی لغو می‌شود: برای این کار، سامانهٔ انبارش باید یک Webhook دریافت کند. فروشگاه نیز Webhook دریافت می‌کند: ارائه‌دهندهٔ پرداخت، پرداخت‌ها را گزارش می‌دهد و شرکت حمل‌ونقل، ارسال‌ها را اعلام می‌کند. هر دو مسیر در ظاهر ساده به نظر می‌رسند و هر دو به شکل‌های مشابهی دچار خطا می‌شوند:

- **ارسال.** یک `fetch()` پس از Commit شدن سفارش، اگر Process در این میان متوقف شود از دست می‌رود و برای یک Transaction که پس از آن Rollback می‌شود نیز ارسال می‌شود. تلاش مجدد، همان Event را دو بار بدون اطلاع به شریک ارسال می‌کند. هر شریک برای روش امضای اختصاصی، Verifier خودش را می‌نویسد. شریکی که یک ساعت از دسترس خارج باشد زیر بار Requestها می‌رود، یک Endpoint ازکارافتاده هرگز غیرفعال نمی‌شود و هیچ‌کس نمی‌تواند به پرسش «آیا آن را ارسال کردید؟» پاسخ دهد. علاوه‌بر این، URL واردشده توسط شریک می‌تواند به یک حملهٔ Server-Side Request Forgery منجر شود: نشانی `https://169.254.169.254/` با Credentialهای ابری پاسخ می‌دهد.
- **دریافت.** امضا روی Body پس از تجزیه و Serialize مجدد توسط Framework بررسی می‌شود (یک فاصلهٔ اضافی آن را خراب می‌کند و یک Body دست‌کاری‌شده ممکن است عبور کند)، به‌جای مقایسه در زمان ثابت با `===` مقایسه می‌شود، پنجرهٔ Timestamp ندارد و ارسال مجدد یک Event باعث می‌شود Handler دو بار اجرا شود: سفارشی که دو بار پرداخت‌شده ثبت می‌شود یا دو بار ارسال می‌شود.

`@nestjs/webhooks` امکان پیکربندی هر دو مسیر را یکجا فراهم می‌کند. Webhookهای خروجی از طریق [Outbox](/reliability/outbox) منتقل می‌شوند: `webhooks.dispatch()` پیام را در همان Transaction سفارش اضافه می‌کند و پس از Commit، یک Worker آن را میان Endpointهای شریک Fan-out می‌کند، هر Request را مطابق استاندارد [Standard Webhooks](https://www.standardwebhooks.com) امضا می‌کند، حدود دو روز با Backoff تلاش مجدد انجام می‌دهد، Log تمام تلاش‌ها را نگه می‌دارد و در صورت درخواست، ارسال مجدد انجام می‌دهد. برای دریافت Webhookها تنها به یک Decorator یعنی `@VerifyWebhook()` نیاز دارید که امضا را روی Body خام بررسی می‌کند و ارسال‌های تکراری را نادیده می‌گیرد.

در این آموزش، Webhookها را به API سفارش‌های فروشگاه، روی PostgreSQL و با Drizzle اضافه می‌کنید:

- شرکا از طریق API در `order.shipped` و `order.cancelled` مشترک می‌شوند و Secret خود را تنها یک بار می‌بینند.
- API پس از Commit، Webhookها را به‌صورت امضاشده ارسال می‌کند و هنگام از دسترس خارج بودن شریک، آن‌ها را دوباره امتحان می‌کند.
- شرکا Log تحویل خود را می‌خوانند و درخواست Replay می‌دهند.
- API، Webhookهای پرداخت ارائه‌دهندهٔ پرداخت (Standard Webhooks) و Webhookهای ارسال شرکت حمل‌ونقل (طرح Stripe) را دریافت کرده، روی Body خام اعتبارسنجی می‌کند و دقیقاً یک بار پردازش می‌کند.
- چرخش Secretها بدون وقفه انجام می‌شود و هر URL که به درون شبکهٔ فروشگاه اشاره کند رد می‌شود.

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/webhooks
```

این آموزش روی PostgreSQL و از طریق [Drizzle ORM](https://orm.drizzle.team) و [`@nestjs/drizzle`](/data/drizzle) با Driver `pg` اجرا می‌شود: Endpointها و Log تحویل در همان پایگاه‌داده‌ای نگهداری می‌شوند که سفارش‌ها در آن قرار دارند، روی یک Server پایگاه‌داده که فراتر از عمر هر نمونه از برنامه باقی می‌ماند. از TypeORM یا MySQL استفاده می‌کنید؟ این آموزش را دنبال کنید و بخش‌های «با TypeORM» و «با MySQL» را در [نگهداری Webhookها در پایگاه‌داده](/http/webhooks#نگهداری-webhookها-در-پایگاهداده) برای اطلاع از تفاوت‌ها ببینید.

Webhookهای خروجی در واقع پیام‌های Outbox هستند و Inbox مربوط به Outbox از پردازش دوبارهٔ Webhookهای ورودی جلوگیری می‌کند؛ بنابراین برنامه Outbox را نیز اجرا می‌کند (`@nestjs/outbox` که در [آموزش Outbox](/reliability/outbox) نصب و راه‌اندازی شده است).

برنامهٔ نمونه، یعنی API سفارش‌های فروشگاه آنلاین، فهرست محصولات، شرکایی که API را فراخوانی می‌کنند و سفارش‌های آن‌ها را در سه جدول اختصاصی نگه می‌دارد. در بخش‌های بعدی داده‌ها را از این جدول‌ها می‌خوانیم و در آن‌ها می‌نویسیم. این داده‌ها مختص مثال‌اند و Webhookها به آن‌ها نیازی ندارند: جدول‌های Webhook و Outbox متعلق به Storeهای خودشان هستند و همان Storeها آن‌ها را ایجاد می‌کنند، همان‌طور که در [نگهداری Webhookها در پایگاه‌داده](/http/webhooks#نگهداری-webhookها-در-پایگاهداده) نشان داده شده است.

جدول `products` فهرست محصولات است:

| ستون | نوع | توضیحات |
| --- | --- | --- |
| `id` | `text` | کلید اصلی، مانند `salmon-kibble-2kg` |
| `name` | `text` | نام نمایشی، مانند `Salmon kibble, 2 kg` |
| `price` | `integer` | به سنت |

جدول `partners` اطلاعات پناهگاه‌های گربه و فروشندگان واسطه‌ای را نگه می‌دارد که به‌صورت عمده از طریق API خرید می‌کنند و Webhookهای آن را دریافت می‌کنند:

| ستون | نوع | توضیحات |
| --- | --- | --- |
| `id` | `text` | کلید اصلی، مانند `northside` |
| `name` | `text` | نام نمایشی، مانند `Northside Pet Supplies` |
| `api_key_hash` | `text` | مقدار SHA-256 کلید API شریک، در قالب Hex. یکتا |

جدول `orders` سفارش‌های شرکا را نگه می‌دارد. مقدار `status` هر سفارش از `placed` به `paid` و `shipped`، یا به `cancelled` تغییر می‌کند:

| ستون | نوع | توضیحات |
| --- | --- | --- |
| `id` | `text` | کلید اصلی |
| `partner_id` | `text` | ارجاع به `partners.id` |
| `items` | `jsonb` | اقلام سفارش به‌صورت آرایهٔ JSON: مقادیر `productId`، `quantity` و `price` واحد (به سنت) برای هر قلم |
| `total` | `integer` | به سنت |
| `status` | `text` | `placed`، `paid`، `shipped` یا `cancelled` |
| `payment_id` | `text` | Nullable: هنگام پرداخت سفارش مقداردهی می‌شود |
| `tracking_number` | `text` | Nullable: هنگام ارسال سفارش مقداردهی می‌شود |

سایر ستون‌ها Nullable نیستند.

فهرست محصولات دو کالا دارد: `salmon-kibble-2kg` با قیمت 2499 سنت و `clumping-litter-10l` با قیمت 1599 سنت، و دو شریک نیز کلیدهای API نمونه دارند (در محیط واقعی هنگام ثبت‌نام شرکا کلیدهای واقعی صادر کنید):

| شریک | `id` | کلید API |
| --- | --- | --- |
| Northside Pet Supplies، یک فروشندهٔ واسطه | `northside` | `partner_northside_7c1d2e` |
| Riverside Cat Shelter | `riverside` | `partner_riverside_91ab44` |

#### نگهداری Webhookها در پایگاه‌داده

برای Webhookها یا Outbox محل عبور آن‌ها نیازی نیست چیزی بسازید: نه جدولی، نه Entity و نه Prisma Model. کافی است دو Store آن‌ها را ثبت کنید تا هر کدام Schema اختصاصی خود یعنی `nest_webhooks` و `nest_outbox` را بسازد و Migration آن را اعمال کند: در محیط توسعه و Testها هنگام راه‌اندازی، و در محیط Production با `npx @nestjs/webhooks migrate` و `npx @nestjs/outbox migrate` یا با استفاده از `migrationSql()` آن‌ها در Migrationهای خودتان.

این پکیج، Endpointها و Secretهای آن‌ها، پیام‌های Dispatchشده، تحویل‌ها و Log هر تلاش را در یک **Store** نگه می‌دارد و از طریق دو قرارداد `WebhookEndpointStore` و `WebhookDeliveryStore` به آن‌ها دسترسی دارد. تا زمانی که Store ثبت نکنید، Module آن‌ها را در حافظه نگه می‌دارد: برای اولین اجرا مناسب است، اما با راه‌اندازی مجدد تمام تحویل‌های در انتظار از دست می‌روند و دو نمونهٔ هم‌زمان آن‌ها را به اشتراک نمی‌گذارند.

> warning **هشدار** در حالت `NODE_ENV=production` و بدون ثبت Store، راه‌اندازی برنامه با خطا متوقف می‌شود، مگر اینکه `allowInMemoryStorage: true` را تنظیم کنید.

در PostgreSQL، Store اختصاصی پکیج یعنی `PostgresWebhookStore` را از `@nestjs/webhooks/postgres` ثبت کنید. Outbox نیز برای نگهداری پیام‌هایی که Webhookهای Dispatchشده را از Transaction شما خارج می‌کنند و برای Inbox که از پردازش مجدد Webhookهای ورودی جلوگیری می‌کند، به یک Store نیاز دارد: `PostgresOutboxStore` از `@nestjs/outbox/postgres`، مطابق [آموزش Outbox](/reliability/outbox#keep-messages-in-your-database). هر دو، دستورات SQL خود را از طریق Client پایگاه‌داده‌ای که برنامه از پیش دارد اجرا می‌کنند و جدول‌هایشان را در Schemaهای اختصاصی خود نگه می‌دارند. این‌ها Providerهای معمولی هستند که یک بار در Root Module، در کنار `WebhooksModule` و `OutboxModule` ثبت می‌شوند: هر چهار مورد در سطح کل برنامه در دسترس‌اند. `AppModule` هر کدام را با یک Factory می‌سازد که پایگاه‌دادهٔ Drizzle و Registry ذخیره‌سازی پکیج متناظر را تزریق می‌کند تا Store خودش را در آن ثبت کند:

```typescript
@@filename(app.module)
{
  // Outbox messages and the inbox, in your database, in a schema of their own (nest_outbox)
  provide: PostgresOutboxStore,
  inject: [getDrizzleToken(), OutboxStorage],
  useFactory: (db: Database, outboxStorage: OutboxStorage) =>
    new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
},
{
  // Endpoints, deliveries and their log, in your database, in a schema of their own (nest_webhooks)
  provide: PostgresWebhookStore,
  inject: [getDrizzleToken(), WebhooksStorage],
  useFactory: (db: Database, webhooksStorage: WebhooksStorage) =>
    new PostgresWebhookStore({ executor: fromDrizzle(db) }, webhooksStorage),
},
```

تابع `fromDrizzle(db)` نقش **Executor** را برای Storeها دارد: دستورات آن‌ها را از طریق پایگاه‌دادهٔ Drizzle شما، صرف‌نظر از Driver مورد استفاده (مانند `pg` یا PGlite)، اجرا می‌کند. توابع `fromPg(pool)`، `fromTypeOrm(dataSource)`، `fromPrisma(prisma)` و `fromKysely(db)` همین کار را برای Pool مربوط به node-postgres، TypeORM، Prisma و Kysely انجام می‌دهند. هر دو پکیج `@nestjs/webhooks/postgres` و `@nestjs/outbox/postgres` آن‌ها را Export می‌کنند، بنابراین `AppModule` تابع `fromDrizzle` را یک بار برای هر دو Store Import می‌کند. هنگام راه‌اندازی، هر Module نام Store مورد استفادهٔ خود را Log می‌کند.

**ساختار Schema.** Store مربوط به Webhook جدول‌های خود را در Schema اختصاصی خود یعنی `nest_webhooks` نگه می‌دارد (گزینهٔ `schema` نام دیگری تعیین می‌کند). در MySQL که Schema ندارد، این‌ها جدول‌هایی در پایگاه‌دادهٔ اتصال هستند که نام Schema به‌عنوان پیشوند آن‌ها قرار می‌گیرد: `nest_webhooks_endpoints` و به همین ترتیب.

| جدول | محتوا |
| --- | --- |
| `nest_webhooks.endpoints` | Endpointهای شرکا: URL، انواع Event، Tenant و Secretها |
| `nest_webhooks.messages` | دقیقاً همان چیزی که Dispatch شده است، بایت‌به‌بایت |
| `nest_webhooks.deliveries` | یک ردیف به‌ازای هر پیام و Endpoint، به‌همراه وضعیت، تعداد تلاش‌ها و Lease آن |
| `nest_webhooks.delivery_attempts` | Log: هر تلاش به‌همراه Status Code، Response و مدت‌زمان آن |
| `nest_webhooks.migrations` | نسخه‌های اعمال‌شده از Schema مربوط به Store |

Store مربوط به Outbox پیام‌ها، Dead Letterها و Inbox خود را در `nest_outbox` (در MySQL به‌شکل `nest_outbox_messages` و نظایر آن) نگه می‌دارد، مطابق [آموزش Outbox](/reliability/outbox#keep-messages-in-your-database). این جدول‌ها متعلق به Storeها هستند: Migrationهای شما آن‌ها را ایجاد نمی‌کنند و جدول‌های خودتان نیز با آن‌ها تداخل پیدا نمی‌کنند. چند تصمیم طراحی در این بخش برای پکیج اهمیت دارد:

- Secretهای یک Endpoint به‌صورت یک آرایهٔ JSON ذخیره می‌شوند که جدیدترین آن‌ها در ابتدا قرار دارد: هنگام چرخش، Secret قدیمی برای دورهٔ هم‌پوشانی همراه با زمان انقضا باقی می‌ماند. در صورت پیکربندی `encryption` (بخش [ثبت Moduleها](/http/webhooks#ثبت-moduleها) را ببینید)، داده‌ها هنگام ذخیره‌سازی رمزگذاری می‌شوند.
- ستون `body` پیام از نوع `text` است، نه `jsonb`. این دقیقاً همان JSON است که امضا و ارسال شده و `jsonb` قالب‌بندی آن را تغییر می‌دهد: در آن صورت شریکی که Request و امضای آن را ذخیره کرده دیگر نمی‌تواند یک Replay را اعتبارسنجی کند.
- هر Delivery به‌ازای هر ترکیب پیام و Endpoint یکتا است. فرایند Fan-out که Deliveryها را می‌سازد پس از Commit و درون Outbox اجرا می‌شود، بنابراین ممکن است دو بار اجرا شود؛ کلید یکتا باعث می‌شود در اجرای دوم چیزی درج نشود.
- هیچ Foreign Key از Delivery به Endpoint آن وجود ندارد: Log یک Endpoint حذف‌شده باقی می‌ماند. تلاش‌ها همراه با Delivery خود حذف می‌شوند.
- زمان‌ها بر حسب میلی‌ثانیه از مبدأ Epoch (`bigint`) و از ساعت خود پکیج ثبت می‌شوند، نه ساعت پایگاه‌داده.

**Migrationها.** این پکیج‌ها Schemaهای خود را به‌صورت Migrationهای نسخه‌بندی‌شده عرضه می‌کنند و خود Storeها آن‌ها را اعمال می‌کنند. با گزینهٔ `migrate`، هر Store هنگام راه‌اندازی و پیش از شروع Relay و Worker، Migrationهایی را که هنوز روی Schema آن اعمال نشده‌اند در یک Transaction واحد با Advisory Lock اجرا می‌کند: اگر چند نمونه هم‌زمان راه‌اندازی شوند، یکی Migration را انجام می‌دهد و بقیه می‌بینند کاری باقی نمانده است. مقدار پیش‌فرض `migrate` برابر با `true` است، مگر در حالت `NODE_ENV=production`. بنابراین در محیط توسعه و Testها، Storeها در نخستین اجرا Schemaهای خود را می‌سازند و Migrationهای شما تنها جدول‌های خودتان را ایجاد می‌کنند.

در محیط Production، Migrationها را پیش از شروع نسخهٔ جدید برنامه اعمال کنید، همان‌طور که Migrationهای خودتان را اعمال می‌کنید، تا هیچ نمونه‌ای هنگام بالا آمدن، Schema را تغییر ندهد: در میانهٔ یک Rolling Deploy این کار جدول‌های شلوغ را قفل می‌کند و یک کاربر پایگاه‌داده با کمترین سطح دسترسی نیز به هر حال اجازهٔ آن را ندارد. ابزار خط فرمان این پکیج‌ها این کار را در مرحلهٔ Deploy شما، در کنار `npx drizzle-kit migrate` انجام می‌دهد. این ابزارها نشانی پایگاه‌داده را از `DATABASE_URL` یا از `--url` می‌خوانند و به نصب بودن `pg` نیاز دارند:

```bash
$ npx @nestjs/webhooks status
Schema "nest_webhooks" is at version 0; this version of @nestjs/webhooks needs version 1.
$ npx @nestjs/webhooks migrate
Migrated schema "nest_webhooks" to version 1 (applied 1).
$ npx @nestjs/outbox migrate
Migrated schema "nest_outbox" to version 1 (applied 1).
```

دستور `status` تا زمانی که Schema عقب باشد با کد 1 خارج می‌شود که آن را برای بررسی در CI مناسب می‌سازد. اگر می‌خواهید به‌جای آن Migrationها را با ابزار Migration خودتان اعمال کنید، SQL آن‌ها را از `npx @nestjs/webhooks sql` و `npx @nestjs/outbox sql` یا در کد از `PostgresWebhookStore.migrationSql()` و `PostgresOutboxStore.migrationSql()` بگیرید: دستورات تمام Migrationها به‌همراه ثبت نسخه. هر کدام را مانند Migratorهای TypeORM و Drizzle در یک Transaction واحد اجرا کنید. در TypeORM، این کار به شکل یک Migration اختصاصی در کنار Migrationهایی است که برای Entityهای شما تولید می‌شود:

```typescript
@@filename(typeorm/migrations/1790801311590-WebhookStores)
import { PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { PostgresWebhookStore } from '@nestjs/webhooks/postgres';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class WebhookStores1790801311590 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(PostgresOutboxStore.migrationSql());
    await queryRunner.query(PostgresWebhookStore.migrationSql());
  }

  async down(): Promise<void> {
    throw new Error('The webhook and outbox stores have no down migrations.');
  }
}
```

در drizzle-kit، به‌ازای هر Store یک Migration سفارشی بسازید و فایل تولیدشده را با SQL آن پر کنید، به‌طوری که یک خط `--> statement-breakpoint` میان دستورات باشد: در این حالت Migrator مربوط به Drizzle آن‌ها را یکی‌یکی اجرا می‌کند که PGlite به آن نیاز دارد. در کد نیز `migrationSql()` با گزینهٔ `statementBreakpoints: true` همین خروجی را برمی‌گرداند.

```bash
$ npx drizzle-kit generate --custom --name=outbox
$ npx @nestjs/outbox sql --statement-breakpoints > drizzle/20261103120000_outbox/migration.sql
$ npx drizzle-kit generate --custom --name=webhooks
$ npx @nestjs/webhooks sql --statement-breakpoints > drizzle/20261103120100_webhooks/migration.sql
```

در MySQL، متد `migrationStatements()` در Storeها هر دستور را در رشته‌ای جداگانه برمی‌گرداند و یک Migration در TypeORM در هر فراخوانی فقط یک دستور را اجرا می‌کند:

```typescript
@@filename(typeorm/mysql-migrations/1790801311590-WebhookStores)
for (const statement of [...MySqlOutboxStore.migrationStatements(), ...MySqlWebhookStore.migrationStatements()]) {
  await queryRunner.query(statement);
}
```

هنگامی که `migrate` خاموش باشد، اگر Schema یک Store عقب مانده باشد، راه‌اندازی را با خطای `WebhookSchemaError` (و Store مربوط به Outbox با `OutboxSchemaError`) متوقف می‌کند که هر سه روش بالا را نام می‌برد و تمام فراخوانی‌ها را نیز به همین شکل رد می‌کند تا زمانی که Schema به‌روز شود؛ این به‌روزرسانی بدون نیاز به راه‌اندازی مجدد تشخیص داده می‌شود. در طول یک Rolling Deploy، نسخهٔ قبلی برنامه همچنان روی Schema به‌روزرسانی‌شده توسط نسخهٔ جدید به کار خود ادامه می‌دهد. هیچ Down Migration وجود ندارد.

**Transactionها.** هیچ متدی از Webhook Store، Transaction شما را دریافت نمی‌کند. `webhooks.dispatch(tx, ...)` پیام را از طریق Outbox Store درون Transaction شما به Outbox اضافه می‌کند و `webhook.processInTransaction(tx, ...)` نیز یک Webhook ورودی را به همین شکل در Inbox مربوط به Outbox ثبت می‌کند؛ Fan-out پس از Commit، Worker و سایر بخش‌ها روی اتصال‌های اختصاصی خود Storeها اجرا می‌شوند. در Drizzle، `tx` همان چیزی است که `db.transaction()` به Callback خود می‌دهد، مطابق بخش‌های بعدی. Outbox Store خود شیء پایگاه‌داده را که دستوراتش به‌صورت مستقل Commit می‌شوند، با خطای `OutboxTransactionRequiredError` رد می‌کند و توضیح می‌دهد چه چیزی باید ارسال شود. در سایر Executorها، یک Client از node-postgres پس از `BEGIN` (نه Pool)، شیء `EntityManager` مربوط به TypeORM از `dataSource.transaction()`، Transaction Client تعاملی Prisma یا یک Transaction در Kysely را ارسال کنید.

**سطح Isolation.** Storeها به سطح READ COMMITTED یعنی سطح Isolation پیش‌فرض PostgreSQL متکی هستند: دستورات آن‌ها هم‌زمان با هم رقابت می‌کنند و در سطح سخت‌گیرانه‌تر دچار خطاهای Serialization می‌شوند. هنگام راه‌اندازی، هر کدام `default_transaction_isolation` پایگاه‌داده را بررسی می‌کند و اگر سخت‌گیرانه‌تر باشد متوقف می‌شود. Transactionهای خود شما می‌توانند در هر سطحی اجرا شوند. با این حال، در REPEATABLE READ یا SERIALIZABLE، نسخهٔ تکراری یک Webhook ورودی که `processInTransaction()` در Transaction شما مدیریت می‌کند و با Commit نسخهٔ اول رقابت دارد، به‌جای اینکه به‌عنوان تکراری نادیده گرفته شود با خطای Serialization در PostgreSQL شکست می‌خورد: فرستنده خطا دریافت می‌کند و در تلاش بعدی متوجه می‌شود که Webhook ثبت شده است.

**با TypeORM.** `TypeOrmModule` در `AppModule` جایگزین `DrizzleModule` می‌شود و هر دو Store روی `DataSource` ارائه‌شده توسط آن و از طریق `fromTypeOrm()` اجرا می‌شوند:

```typescript
@@filename(typeorm/app.module)
{
  // Outbox messages and the inbox, in your database, in a schema of their own (nest_outbox)
  provide: PostgresOutboxStore,
  inject: [DataSource, OutboxStorage],
  useFactory: (dataSource: DataSource, outboxStorage: OutboxStorage) =>
    new PostgresOutboxStore({ executor: fromTypeOrm(dataSource) }, outboxStorage),
},
{
  // Endpoints, deliveries and their log, in your database, in a schema of their own (nest_webhooks)
  provide: PostgresWebhookStore,
  inject: [DataSource, WebhooksStorage],
  useFactory: (dataSource: DataSource, webhooksStorage: WebhooksStorage) =>
    new PostgresWebhookStore({ executor: fromTypeOrm(dataSource) }, webhooksStorage),
},
```

در جاهایی که آموزش، `tx` مربوط به Drizzle را به `dispatch()` و `processInTransaction()` ارسال می‌کند، `EntityManager` داده‌شده به Callback در `dataSource.transaction()` را ارسال کنید و `Webhooks<EntityManager>` را تزریق کنید. Outbox Store شیء `dataSource.manager` را رد می‌کند، زیرا نوشتن‌های آن به‌طور مستقل Commit می‌شوند. کد زیر `cancelOrder()` از Service سفارش‌ها در بخش [ارسال order.shipped و order.cancelled پس از Commit](/http/webhooks#ارسال-ordershipped-و-ordercancelled-پس-از-commit) را با TypeORM نشان می‌دهد:

```typescript
@@filename(typeorm/orders.service)
const order = await this.dataSource.transaction(async (manager) => {
  const row = await manager.findOne(OrderEntity, { where: { id, partnerId: partner.id }, lock: { mode: 'pessimistic_write' } });
  if (!row) {
    throw new NotFoundException(`Order ${id} not found`);
  }
  if (row.status === 'shipped' || row.status === 'cancelled') {
    throw new ConflictException(`Order ${id} is ${row.status}`);
  }
  await manager.update(OrderEntity, id, { status: 'cancelled' });

  // The transaction's EntityManager: the webhook is sent only if the cancellation commits.
  const data: OrderCancelled = { orderId: id, reason };
  await this.webhooks.dispatch(manager, { type: 'order.cancelled', tenant: row.partnerId, data });
  return { ...row, status: 'cancelled' as const };
});
```

Entityها و Migrationهای خود شما بدون تغییر باقی می‌مانند: دستور `migration:generate` تنها Entityهای شما را با پایگاه‌داده مقایسه می‌کند و به Schemaهای Storeها دست نمی‌زند.

**با MySQL.** در MySQL 8.4 یا 9.x، Storeها و Executor را به‌جای PostgreSQL از `@nestjs/outbox/mysql` و `@nestjs/webhooks/mysql` Import کنید. Providerها یکسان هستند، با `MySqlOutboxStore` و `MySqlWebhookStore` روی یک پایگاه‌دادهٔ Drizzle از `drizzle-orm/mysql2`:

```typescript
@@filename(mysql/app.module)
import { MySqlOutboxStore } from '@nestjs/outbox/mysql';
import { fromDrizzle, MySqlWebhookStore } from '@nestjs/webhooks/mysql';
import { drizzle } from 'drizzle-orm/mysql2';
// ...
DrizzleModule.forRootAsync({
  // Drizzle on MySQL: a mysql2 pool on DATABASE_URL (mysql://), whose database holds the stores' tables too
  useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL! }),
}),
// ...
{
  // Outbox messages and the inbox, in your database, in tables of their own (nest_outbox_*)
  provide: MySqlOutboxStore,
  inject: [getDrizzleToken(), OutboxStorage],
  useFactory: (db: Database, outboxStorage: OutboxStorage) =>
    new MySqlOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
},
{
  // Endpoints, deliveries and their log, in your database, in tables of their own (nest_webhooks_*)
  provide: MySqlWebhookStore,
  inject: [getDrizzleToken(), WebhooksStorage],
  useFactory: (db: Database, webhooksStorage: WebhooksStorage) =>
    new MySqlWebhookStore({ executor: fromDrizzle(db) }, webhooksStorage),
},
```

برای سایر Clientها، Executor عبارت است از `fromMysql2(pool)` برای Pool در `mysql2/promise`، `fromTypeOrm(dataSource)` برای یک `DataSource` با نوع `mysql`، `fromPrisma(prisma)` برای Prisma از طریق `@prisma/adapter-mariadb` یا `fromKysely(db)` برای `MysqlDialect` در Kysely. تفاوت‌های آن با PostgreSQL:

- **جدول‌ها به‌جای Schema.** MySQL درون یک پایگاه‌داده Schema ندارد؛ بنابراین Storeها جدول‌های خود را در پایگاه‌دادهٔ اتصال (همان که در مسیر URL آمده است) در کنار جدول‌های شما نگه می‌دارند و `schema` به پیشوند آن‌ها تبدیل می‌شود: `nest_webhooks_endpoints`، `nest_webhooks_deliveries` و نظایر آن، و `nest_outbox_messages` برای Outbox. این پیشوند حروف کوچک انگلیسی، ارقام و زیرخط را تا حداکثر 40 کاراکتر می‌پذیرد.
- **Transactionهای شما.** `dispatch()` و `processInTransaction()` هم در REPEATABLE READ (پیش‌فرض MySQL) و هم در READ COMMITTED کار می‌کنند: نیازی به پیکربندی نیست و Storeها پیش‌فرض پایگاه‌داده را بررسی نمی‌کنند. هنگامی که MySQL یک Deadlock را در Transaction شما می‌شکند (خطای 1213)، کل Transaction را Rollback می‌کند و خطای Client به کد شما می‌رسد: Transaction را دوباره اجرا کنید. خود Storeها Transactionهای اختصاصی خودشان را به‌طور خودکار دوباره اجرا می‌کنند. در `processInTransaction()`، این اتفاق ممکن است زمانی بیفتد که نسخه‌های تکراری یک Webhook هم‌زمان برسند و Transaction نسخهٔ اول Rollback شود: فرستنده خطا می‌گیرد و تلاش مجدد آن با موفقیت انجام می‌شود.
- **کلیدها محدود هستند.** شناسه‌ها و Tenantها ستون‌های دارای Index هستند: حداکثر طول شناسه 255 کاراکتر و حداکثر طول Tenant برابر 256 کاراکتر است. شناسه‌های خود پکیج و محدودیتی که برای `tenant` تعیین می‌کند با این سقف‌ها سازگارند. شناسهٔ یک Webhook ورودی نیز در کلید Inbox با حداکثر 255 کاراکتر قرار می‌گیرد و Verifier روی تمام پایگاه‌داده‌ها پیش از اجرای Handler، شناسه‌های طولانی‌تر را با کد 401 رد می‌کند.
- **Migrationها یک Transaction واحد نیستند.** MySQL هر دستور DDL را به‌طور مستقل Commit می‌کند؛ بنابراین `migrate` دستورات را یکی‌یکی و تحت یک قفل (`GET_LOCK()`) اعمال می‌کند و اجرای شکست‌خورده از همان دستوری که متوقف شده ادامه می‌یابد. ابزار خود شما نیز باید در هر فراخوانی یک دستور ارسال کند، همان‌طور که در Migration مربوط به TypeORM در بخش **Migrationها** در بالا نشان داده شد. ابزارهای خط فرمان نشانی `mysql://` را می‌پذیرند و `sql --dialect mysql` دستورات SQL مربوط به MySQL را چاپ می‌کند: برای Migration سفارشی در drizzle-kit گزینهٔ `--statement-breakpoints` را اضافه کنید، زیرا Migrator مربوط به MySQL در آن به‌ازای هر Breakpoint یک دستور می‌فرستد.
- **Server پایگاه‌داده.** Storeها هنگام راه‌اندازی آن را بررسی می‌کنند و MariaDB، اتصال بدون پایگاه‌داده و `sql_mode` غیر سخت‌گیرانه (پیش‌فرض MySQL سخت‌گیرانه است) را رد می‌کنند. همچنین `NO_BACKSLASH_ESCAPES` را نیز در آن قرار ندهید.

برای پایگاه‌داده‌ای دیگر، Store سفارشی خود را بنویسید: بخش [قرارداد Store](/http/webhooks#قرارداد-store) توضیح می‌دهد چه وظایفی دارد.

#### ثبت Moduleها

`OutboxModule` و `WebhooksModule` را در Root Module، در کنار `DrizzleModule` (که پایگاه‌دادهٔ Drizzle را ثبت می‌کند) ثبت کنید. هر دو Store را در `providers` همان Root Module قرار دهید. Feature Moduleها در بخش‌های بعدی ساخته می‌شوند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { WebhooksModule, WebhooksStorage } from '@nestjs/webhooks';
import { fromDrizzle, PostgresWebhookStore } from '@nestjs/webhooks/postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Database } from './database/drizzle.js';
import * as schema from './database/schema.js';
import { OrdersModule } from './orders/orders.module.js';
import { PartnerWebhooksModule } from './partner-webhooks/partner-webhooks.module.js';

@Module({
  imports: [
    // A pg pool on DATABASE_URL, closed in onApplicationShutdown(), after the relay and the
    // worker drained. The services inject it with @InjectDrizzle(), the stores' factories too.
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    // Outgoing webhooks travel through the outbox: dispatched in the order's transaction,
    // handed to the webhooks worker after the commit.
    OutboxModule.forRootAsync({
      useFactory: () => ({
        relay: { enabled: process.env.OUTBOX_RELAY !== 'off', pollInterval: '1s' },
      }),
    }),
    WebhooksModule.forRootAsync({
      useFactory: () => ({
        // The types partners may subscribe to; dispatch() refuses any other.
        eventTypes: ['order.shipped', 'order.cancelled'],
        // Ten attempts: 5s, 20s, 80s, ... capped at a day, about two days in all.
        retry: { attempts: 10, backoff: { delay: '5s', factor: 4, maxDelay: '1d' } },
        // An endpoint that fails every attempt for five days is switched off.
        disableEndpointAfter: '5d',
        delivery: {
          timeout: '15s',
          // Development only: deliver over http:// and to this machine. Without it, only
          // public https:// endpoints are accepted.
          allowHttp: process.env.WEBHOOKS_ALLOW_LOCAL === '1',
          allowPrivateNetworks: process.env.WEBHOOKS_ALLOW_LOCAL === '1',
        },
        worker: { enabled: process.env.WEBHOOKS_WORKER !== 'off', pollInterval: '1s' },
        // Endpoint secrets at rest: the first key encrypts, every key decrypts.
        encryption: process.env.WEBHOOKS_ENCRYPTION_KEYS
          ? { keys: process.env.WEBHOOKS_ENCRYPTION_KEYS.split(',').map((key) => key.trim()) }
          : undefined,
      }),
    }),
    OrdersModule,
    PartnerWebhooksModule,
  ],
  providers: [
    {
      // Outbox messages and the inbox, in your database, in a schema of their own (nest_outbox)
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
    {
      // Endpoints, deliveries and their log, in your database, in a schema of their own (nest_webhooks)
      provide: PostgresWebhookStore,
      inject: [getDrizzleToken(), WebhooksStorage],
      useFactory: (db: Database, webhooksStorage: WebhooksStorage) =>
        new PostgresWebhookStore({ executor: fromDrizzle(db) }, webhooksStorage),
    },
  ],
})
export class AppModule {}
```

`WebhooksModule` به Outbox نیاز دارد: `dispatch()` در واقع یک `Outbox.add()` است و Fan-out که پیام Commitشده را به Deliveryها تبدیل می‌کند یک Handler مربوط به Outbox است. بدون `OutboxModule`، راه‌اندازی با خطا متوقف می‌شود و دلیل آن را اعلام می‌کند. بخش `relay` در Outbox هر ثانیه با Polling وجود پیام‌های Commitشده را بررسی می‌کند و آن‌ها را به Fan-out تحویل می‌دهد. با `OUTBOX_RELAY=off` می‌توانید آن را غیرفعال کنید. سایر گزینه‌ها که هنگام شروع برنامه مقداردهی می‌شوند:

- `eventTypes`: انواع پیام‌هایی که این برنامه ارسال می‌کند. `dispatch()` هر نوع دیگری را رد می‌کند و Endpointهایی که بخواهند در نوع دیگری مشترک شوند نیز با خطایی شامل انواع شناخته‌شده رد می‌شوند.
- `retry`: همان ساختار مشترک با Outbox، HTTP Client و Resilience. ده تلاش و یک Backoff که از 5 ثانیه شروع می‌شود، چهار برابر می‌شود و با Jitter تا حداکثر یک روز محدود می‌شود: دقیقاً همان چیزی که استاندارد Standard Webhooks توصیه می‌کند، یعنی «برنامهٔ تلاش مجدد در بازهٔ چند روز».
- `disableEndpointAfter`: هر Endpoint که به مدت پنج روز در تمام تلاش‌ها بدون حتی یک موفقیت شکست بخورد خاموش می‌شود و به مالک آن اطلاع داده می‌شود (بخش [تلاش مجدد، Log تحویل و Replay](/http/webhooks#تلاش-مجدد،-log-تحویل-و-replay) را ببینید).
- `delivery`: هر تلاش 15 ثانیه برای DNS، اتصال، TLS، Request و Response فرصت دارد. `allowHttp` و `allowPrivateNetworks` به‌صورت پیش‌فرض خاموش‌اند: تنها Endpointهای عمومی `https://` پذیرفته می‌شوند. `WEBHOOKS_ALLOW_LOCAL=1` آن‌ها را در محیط توسعه، جایی که گیرندهٔ شریک روی همین دستگاه اجرا می‌شود، روشن می‌کند. نشانی‌های Metadata ابری حتی در آن حالت نیز مسدود می‌مانند.
- `worker`: تحویل‌دهندهٔ پس‌زمینه، یک عدد به‌ازای هر Process. مقدار `WEBHOOKS_WORKER=off` آن را در نمونه‌هایی که فقط API را ارائه می‌دهند خاموش می‌کند.
- `encryption`: Secretهای Endpoint را هنگام ذخیره‌سازی رمزگذاری می‌کند. مانند سایر پکیج‌های این مجموعه، برای رمزگذاری از کلید نخست و برای رمزگشایی از همهٔ کلیدها استفاده می‌شود. اختیاری، از طریق `WEBHOOKS_ENCRYPTION_KEYS`.

> info **نکته** این آموزش برای کوتاه ماندن، `process.env` را مستقیماً می‌خواند. در یک برنامهٔ واقعی، متغیرهای محیطی را از طریق [`@nestjs/config`](/application/configuration) با یک Schema اعتبارسنجی بارگذاری کنید تا نبود یک متغیر، برنامه را هنگام راه‌اندازی متوقف کند نه در اولین Request، و مقادیر را از `ConfigService` بخوانید (`inject: [ConfigService]` در Factoryها).

مدت‌زمان‌ها به میلی‌ثانیه یا به‌صورت رشته‌هایی مانند `'15s'` و `'5d'` هستند. هر دو Module سراسری هستند: `Webhooks`، `WebhookEndpoints`، `WebhookDeliveries`، `WebhooksEvents` و `WebhooksStorage` در هر جایی قابل تزریق‌اند. فایل `main.ts` یک Validation Pipe برای DTOهای API شرکا متصل می‌کند (بخش بعدی را ببینید) و Shutdown Hookها را فعال می‌کند تا هنگام Deploy، Relay و Worker کارهای در حال اجرا را به پایان برسانند:

```typescript
@@filename(main)
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // The partner API's DTOs; whitelist: properties without a decorator are dropped.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  // On SIGTERM the outbox relay and the webhook worker finish what they started.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

هنگام راه‌اندازی، هر دو Module نام Store مورد استفادهٔ خود را Log می‌کنند و در اولین اجرا، Storeها Schemaهایی را که ساخته‌اند Log می‌کنند:

```bash
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [WebhooksModule] WebhooksStorage: PostgresWebhookStore
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [WebhooksModule] PostgresWebhookStore: migrated schema "nest_webhooks" to version 1.
```

#### امکان اشتراک شرکا

پناهگاه‌ها و فروشندگان واسطه، API شرکا را با یک کلید API فراخوانی می‌کنند: دو شریک این مثال، یعنی Northside Pet Supplies (فروشندهٔ واسطه) و Riverside Cat Shelter، کلیدهای نمونهٔ خود را در بخش [نصب](/http/webhooks#نصب) دارند. `PartnerGuard` مقدار Hash کلید را جست‌وجو می‌کند و شریک را روی Request تنظیم می‌کند، و `@CurrentPartner()` آن را می‌خواند:

```typescript
@@filename(partners/partner.guard)
import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import type { Database } from '../database/drizzle.js';
import { partners } from '../database/schema.js';

export interface Partner {
  id: string;
  name: string;
}

/** Authenticates a partner by its API key: `Authorization: Bearer <key>`. */
@Injectable()
export class PartnerGuard implements CanActivate {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string>; partner?: Partner }>();
    const key = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (!key) {
      throw new UnauthorizedException();
    }
    const hash = createHash('sha256').update(key).digest('hex');
    const [partner] = await this.db
      .select({ id: partners.id, name: partners.name })
      .from(partners)
      .where(eq(partners.apiKeyHash, hash));
    if (!partner) {
      throw new UnauthorizedException();
    }
    request.partner = partner;
    return true;
  }
}

/** The partner `PartnerGuard` authenticated. */
export const CurrentPartner = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<{ partner: Partner }>().partner,
);
```

یک اشتراک شامل یک URL، انواع Event مورد نظر برای دریافت و یک توضیح است؛ در به‌روزرسانی تنها موارد تغییریافته ارسال می‌شوند. DTOها ساختار داده را بررسی می‌کنند و بررسی URL و انواع Event را به خود پکیج می‌سپارند که می‌داند چه چیزهایی قابل قبول است. Bodyهای Request با هر ابزاری که برنامه از پیش استفاده می‌کند اعتبارسنجی می‌شوند: هر DTO در این صفحه به دو شکل آمده است، هم به‌صورت یک کلاس با Decoratorهای `class-validator` و هم به‌صورت یک Zod Schema؛ بنابراین سبکی را که استفاده می‌کنید انتخاب کنید و نمونه‌کد دیگر را نادیده بگیرید:

```typescript
@@filename(partner-webhooks/webhook-endpoints.dto)
import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

/** Body of `POST /partner/webhook-endpoints`. The package checks the URL and the types themselves. */
export class CreateEndpointDto {
  @IsString()
  url: string;

  /** `order.shipped`, `order.cancelled`, or `*` for both. */
  @IsArray()
  @IsString({ each: true })
  eventTypes: string[];

  @IsOptional()
  @IsString()
  description?: string;
}

/** Body of `PATCH /partner/webhook-endpoints/:id`: only what is sent changes. */
export class UpdateEndpointDto {
  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  eventTypes?: string[];

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
```

در ادامه، همین قواعد را در قالب Zod Schemaها می‌بینید. Typeهای استنتاج‌شده از این Schemaها جایگزین کلاس‌ها می‌شوند. Nest 12.1 هر شیء [Standard Schema](https://standardschema.dev/) از Zod، Valibot یا ArkType را از طریق `StandardSchemaValidationPipe` اعتبارسنجی می‌کند:

```typescript
@@filename(partner-webhooks/webhook-endpoints.schemas)
import { z } from 'zod';

/** Body of `POST /partner/webhook-endpoints`. The package checks the URL and the types themselves. */
export const createEndpointSchema = z.object({
  url: z.string(),
  /** `order.shipped`, `order.cancelled`, or `*` for both. */
  eventTypes: z.array(z.string()),
  description: z.string().optional(),
});
export type CreateEndpointDto = z.infer<typeof createEndpointSchema>;

/** Body of `PATCH /partner/webhook-endpoints/:id`: only what is sent changes. */
export const updateEndpointSchema = z.object({
  url: z.string().optional(),
  eventTypes: z.array(z.string()).optional(),
  description: z.string().nullable().optional(),
  enabled: z.boolean().optional(),
});
export type UpdateEndpointDto = z.infer<typeof updateEndpointSchema>;
```

API اشتراک یک Controller روی `WebhookEndpoints` است. هر فراخوانی، شناسهٔ شریک را به‌عنوان **Tenant** ارسال می‌کند: هر Endpoint برای آن Tenant ایجاد و برای همان Tenant فهرست می‌شود. اگر شناسهٔ Endpoint متعلق به شریک دیگری را بدهید، API طوری پاسخ می‌دهد که گویی آن Endpoint وجود ندارد:

```typescript
@@filename(partner-webhooks/webhook-endpoints.controller)
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { WebhookEndpoints } from '@nestjs/webhooks';
import { CurrentPartner, PartnerGuard, type Partner } from '../partners/partner.guard.js';
import { CreateEndpointDto, UpdateEndpointDto } from './webhook-endpoints.dto.js';

/** A partner's subscriptions. Every call is scoped to the partner: another partner's endpoint is a 404. */
@Controller('partner/webhook-endpoints')
@UseGuards(PartnerGuard)
export class WebhookEndpointsController {
  constructor(private readonly webhookEndpoints: WebhookEndpoints) {}

  /** Returns the endpoint and its secret. The secret is shown this once. */
  @Post()
  create(@CurrentPartner() partner: Partner, @Body() dto: CreateEndpointDto) {
    return this.webhookEndpoints.create({
      url: dto.url,
      eventTypes: dto.eventTypes,
      description: dto.description ?? null,
      tenant: partner.id,
    });
  }

  @Get()
  list(@CurrentPartner() partner: Partner) {
    return this.webhookEndpoints.list({ tenant: partner.id });
  }

  @Get(':id')
  async get(@CurrentPartner() partner: Partner, @Param('id') id: string) {
    const endpoint = await this.webhookEndpoints.get(id, { tenant: partner.id });
    if (!endpoint) {
      throw new NotFoundException(`Webhook endpoint ${id} not found`);
    }
    return endpoint;
  }

  @Patch(':id')
  update(@CurrentPartner() partner: Partner, @Param('id') id: string, @Body() dto: UpdateEndpointDto) {
    return this.webhookEndpoints.update(id, dto, { tenant: partner.id });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@CurrentPartner() partner: Partner, @Param('id') id: string) {
    await this.webhookEndpoints.delete(id, { tenant: partner.id });
  }

  /** A new secret. The old one keeps signing for 24 hours, so the partner can switch without a gap. */
  @Post(':id/rotate-secret')
  @HttpCode(HttpStatus.OK)
  async rotateSecret(@CurrentPartner() partner: Partner, @Param('id') id: string) {
    return { secret: await this.webhookEndpoints.rotateSecret(id, { tenant: partner.id }) };
  }
}
```

هنگام استفاده از Zod، برای هر پارامتر Body به‌جای کلاس، Schema آن را مشخص می‌کنید:

```typescript
@@filename(partner-webhooks/webhook-endpoints.controller)
import { createEndpointSchema, updateEndpointSchema, type CreateEndpointDto, type UpdateEndpointDto } from './webhook-endpoints.schemas.js';
// ...
@Post()
create(@CurrentPartner() partner: Partner, @Body({ schema: createEndpointSchema }) dto: CreateEndpointDto) {
  // ...
}

@Patch(':id')
update(@CurrentPartner() partner: Partner, @Param('id') id: string, @Body({ schema: updateEndpointSchema }) dto: UpdateEndpointDto) {
  // ...
}
```

> info **نکته** DTOها تنها توسط یک Validation Pipe اعمال می‌شوند: `ValidationPipe` را به‌صورت سراسری با `useGlobalPipes()` در `main.ts` مطابق بخش [ثبت Moduleها](/http/webhooks#ثبت-moduleها) (`whitelist`، Propertyهای بدون Decorator را حذف می‌کند) یا به‌صورت یک Provider از نوع `APP_PIPE` متصل کنید. با Zod Schemaها، به‌جای آن `StandardSchemaValidationPipe` را به همین روش متصل کنید: هر برنامه از یکی از این دو استفاده می‌کند. صفحهٔ [اعتبارسنجی](/application/validation) گزینه‌های هر کدام را شرح می‌دهد.

متد `create()`، Endpoint را همراه با `secret` آن یعنی یک رشتهٔ `whsec_…` مطابق Standard Webhooks متشکل از 32 بایت تصادفی تولیدشده در همین جا برمی‌گرداند. این API آن را تنها همین یک بار نمایش می‌دهد: `list()` و `get()` هرگز آن را شامل نمی‌شوند و شریکی که آن را گم کند باید Secret را تعویض کند. پکیج این Secret را (در صورت تنظیم `encryption` به‌صورت رمزگذاری‌شده) نگه می‌دارد، زیرا با آن امضا می‌کند، و `getSecret()` مقدار فعلی را برمی‌گرداند؛ این متد برای دکمهٔ «نمایش» پس از ورود مجدد، در صورت وجود چنین قابلیتی در API شما، کاربرد دارد. Endpointهایی که از Svix یا هر فرستندهٔ Standard Webhooks دیگری منتقل می‌شوند، Secretهای خود را حفظ می‌کنند: یک Script انتقال، `whsec_…` موجود شریک را به‌عنوان `secret` به `create()` می‌دهد تا Verifier شریک بدون وقفه به کار خود ادامه دهد، و `rotateSecret()` نیز به همین شکل یک `secret` مشخص را می‌پذیرد. پکیج ورودی شریک را بررسی می‌کند و در صورت نامعتبر بودن، یک `InvalidWebhookEndpointError` با Status Code 400 پرتاب می‌کند: هر URL که با `https://` (یا در صورت فعال بودن `allowHttp`، با `http://`) شروع نشود، حاوی Credential باشد یا میزبان آن یک نشانی مسدودشده مانند `https://169.254.169.254/latest/meta-data/` یا `https://localhost/` باشد؛ یا هر نوع Event که در `eventTypes` نباشد. خطاهای شریک با 400 و شناسه‌های متعلق به شرکای دیگر با 404 از طریق یک Filter واحد برگردانده می‌شوند:

```typescript
@@filename(partner-webhooks/webhooks-error.filter)
import { Catch, HttpException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { WebhooksError } from '@nestjs/webhooks';

/**
 * The package's errors carry an HTTP status (400 for an endpoint it refuses, 404 for another
 * partner's endpoint or delivery); this answers with it and the error's message.
 */
@Catch(WebhooksError)
export class WebhooksErrorFilter extends BaseExceptionFilter {
  override catch(error: WebhooksError, host: ArgumentsHost) {
    const status = (error as { status?: number }).status;
    super.catch(status ? new HttpException(error.message, status, { cause: error }) : error, host);
  }
}
```

```typescript
@@filename(partner-webhooks/partner-webhooks.module)
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { WebhookDeliveriesController } from './webhook-deliveries.controller.js';
import { WebhookEndpointsController } from './webhook-endpoints.controller.js';
import { WebhooksErrorFilter } from './webhooks-error.filter.js';

@Module({
  controllers: [WebhookEndpointsController, WebhookDeliveriesController],
  // Turns the package's errors (a refused URL, another partner's endpoint) into 4xx responses.
  providers: [{ provide: APP_FILTER, useClass: WebhooksErrorFilter }],
})
export class PartnerWebhooksModule {}
```

Controller مربوط به Log تحویل که [در ادامه](/http/webhooks#retries-the-delivery-log-and-replay) به این Module اضافه می‌شود، بخش دیگر ماجرا را به شریک نشان می‌دهد، یعنی اینکه چه چیزهایی به Endpointهای همان شریک ارسال شده است.

#### ارسال order.shipped و order.cancelled پس از Commit

`Webhooks.dispatch()` مانند `Outbox.add()` ابتدا Transaction Handle شما را دریافت می‌کند: در Drizzle، همان `tx` که `db.transaction()` به Callback خود می‌دهد و Service نوع آن را به `Webhooks<Transaction>` می‌دهد. لغو سفارش، آن را به‌روزرسانی کرده و `order.cancelled` را روی همان `tx` Dispatch می‌کند؛ ارسال سفارش (که شرکت حمل‌ونقل آن را در بخش [دریافت Webhookهای مشابه Stripe از شرکت حمل‌ونقل](/http/webhooks#دریافت-webhookهای-مشابه-stripe-از-شرکت-حملونقل) آغاز می‌کند) آن را به‌روزرسانی کرده و `order.shipped` را Dispatch می‌کند. مقدار `tenant` همان شریکی است که سفارش را ثبت کرده، بنابراین تنها Endpointهای آن شریک این پیام را دریافت می‌کنند:

```typescript
@@filename(orders/orders.service)
@Injectable()
export class OrdersService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly webhooks: Webhooks<Transaction>,
  ) {}

  // ...

  /** Cancels an order that hasn't shipped, and tells the partner in the same transaction. */
  async cancelOrder(partner: Partner, id: string, reason: string): Promise<Order> {
    const order = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, id), eq(orders.partnerId, partner.id)))
        .for('update');
      if (!row) {
        throw new NotFoundException(`Order ${id} not found`);
      }
      if (row.status === 'shipped' || row.status === 'cancelled') {
        throw new ConflictException(`Order ${id} is ${row.status}`);
      }
      await tx.update(orders).set({ status: 'cancelled' }).where(eq(orders.id, id));

      // Drizzle's tx: the webhook is sent only if the cancellation commits, and only to the
      // partner's own endpoints (the tenant).
      const data: OrderCancelled = { orderId: id, reason };
      await this.webhooks.dispatch(tx, { type: 'order.cancelled', tenant: row.partnerId, data });
      return { ...row, status: 'cancelled' as const };
    });

    this.webhooks.notify(); // deliver now instead of at the next poll
    return order;
  }

  // ...

  /** The carrier picked the order up: marks it shipped and tells the partner, in one transaction (the carrier's webhook). */
  async markShipped(tx: Transaction, orderId: string, trackingNumber: string): Promise<Order> {
    const [row] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!row) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    if (row.status !== 'paid') {
      throw new ConflictException(`Order ${orderId} is ${row.status}, not paid`);
    }
    await tx.update(orders).set({ status: 'shipped', trackingNumber }).where(eq(orders.id, orderId));

    const data: OrderShipped = { orderId, trackingNumber };
    await this.webhooks.dispatch(tx, { type: 'order.shipped', tenant: row.partnerId, data });
    return { ...row, status: 'shipped', trackingNumber };
  }
}
```

درون Transaction هیچ چیزی از Process خارج نمی‌شود. اگر Transaction با Rollback پایان یابد، انگار پیام هرگز وجود نداشته است. اگر Commit شود، Outbox Relay پیام را برمی‌دارد (`notify()` از آن می‌خواهد همین حالا به‌جای Poll بعدی این کار را انجام دهد) و آن را به Fan-out مربوط به پکیج می‌دهد تا به‌ازای هر Endpoint فعال آن Tenant که در این نوع Event مشترک است، یک Delivery بسازد. سپس Worker هر کدام را امضا و ارسال می‌کند. این همان چیزی است که Server مربوط به Northside در هر تلاش تحویل، با `webhook-id` یکسان و دقیقاً همان Body که در `dispatch()` Serialize شده بود دریافت می‌کند:

```http
POST /store/webhooks HTTP/1.1
content-type: application/json
user-agent: NestJS-Webhooks/1.0
webhook-id: msg_01a0f33b898e7341950339801ec3319a
webhook-timestamp: 1790787160
webhook-signature: v1,<base64 HMAC-SHA256 of "msg_01a0f33b898e7341950339801ec3319a.1790787160.{the body}">

{"type":"order.shipped","timestamp":"2026-09-30T16:52:40.462Z","data":{"orderId":"1067d04c-0617-44ac-9a29-67297867329e","trackingNumber":"TRK-4471-0001"}}
```

برای تولید امضا از Secret همان Endpoint به‌عنوان کلید استفاده می‌شود؛ بنابراین شریک می‌تواند آن را با هر کتابخانهٔ Standard Webhooks یا با همین پکیج اعتبارسنجی کند. گیرندهٔ Northside یک برنامهٔ Nest مستقل با Root Module اختصاصی خودش است که فقط Webhook دریافت می‌کند. در این برنامه `outgoing: false` تنظیم شده و `@VerifyWebhook('store')` روی Route قرار دارد. متغیر `STORE_WEBHOOK_SECRET` فهرستی جداشده با کاما می‌پذیرد، زیرا فروشگاه هنگام [چرخش Secretها](/http/webhooks#چرخش-secretها) به‌مدت یک روز هر Request را با دو Secret امضا می‌کند:

```typescript
@@filename(partner-service/app.module)
import { Module } from '@nestjs/common';
import { OutboxModule } from '@nestjs/outbox';
import { WebhooksModule } from '@nestjs/webhooks';
import { StoreWebhooksController } from './store-webhooks.controller.js';

/**
 * Northside's side: a service that only receives. `outgoing: false` leaves out the
 * endpoints, deliveries and worker. The outbox's inbox deduplicates redeliveries by
 * webhook-id; in memory here, on the partner's own database in production (the outbox's
 * store, as in the outbox tutorial's analytics service).
 */
@Module({
  imports: [
    OutboxModule.forRoot({ relay: { enabled: false } }),
    WebhooksModule.forRootAsync({
      outgoing: false,
      useFactory: () => {
        const secrets = process.env.STORE_WEBHOOK_SECRET;
        if (!secrets) {
          throw new Error('Set STORE_WEBHOOK_SECRET to the secret the store gave this endpoint');
        }
        return {
          receivers: {
            // Every listed secret is tried: keep the old one next to the new one while the store rotates.
            store: { scheme: 'standard', secret: secrets.split(',') },
          },
        };
      },
    }),
  ],
  controllers: [StoreWebhooksController],
})
export class AppModule {}
```

```typescript
@@filename(partner-service/store-webhooks.controller)
import { Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { IncomingWebhook, VerifyWebhook } from '@nestjs/webhooks';

/** What the store sends: the Standard Webhooks payload, `type`, `timestamp` and `data`. */
export type StoreEvent =
  | { type: 'order.shipped'; timestamp: string; data: { orderId: string; trackingNumber: string } }
  | { type: 'order.cancelled'; timestamp: string; data: { orderId: string; reason: string } };

@Controller('store')
export class StoreWebhooksController {
  private readonly logger = new Logger(StoreWebhooksController.name);

  @Post('webhooks')
  @HttpCode(HttpStatus.NO_CONTENT)
  @VerifyWebhook('store')
  receive(@IncomingWebhook() webhook: IncomingWebhook<StoreEvent>) {
    const event = webhook.payload;
    if (event.type === 'order.shipped') {
      this.logger.log(`Order ${event.data.orderId} shipped, tracking ${event.data.trackingNumber} (${webhook.id})`);
    } else {
      this.logger.log(`Order ${event.data.orderId} cancelled: ${event.data.reason} (${webhook.id})`);
    }
  }
}
```

```typescript
@@filename(partner-service/main)
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  // rawBody: the signature is checked on the bytes the store signed, not on a re-serialized body.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 4100);
}
await bootstrap();
```

`OutboxModule` در برنامهٔ شریک، Inbox مورد نیاز `@VerifyWebhook()` برای تشخیص Webhookهای تکراری را فراهم می‌کند. اینجا در حافظه اجرا می‌شود؛ یک شریک واقعی، Outbox Store را روی پایگاه‌دادهٔ خودش ثبت می‌کند، مانند `PostgresOutboxStore` روی PostgreSQL، همان‌طور که Service تحلیل در [آموزش Outbox](/reliability/outbox#publish-to-the-analytics-microservice) انجام می‌دهد.

#### تلاش مجدد، Log تحویل و Replay

پاسخ 2xx از شریک به معنای موفقیت است. هر چیز دیگری یک تلاش ناموفق محسوب می‌شود: 5xx، 4xx، 3xx (Redirectها هرگز دنبال نمی‌شوند)، Timeout یا اتصال ردشده. Worker پس از Backoff دوباره تلاش می‌کند، Header `Retry-After` را به ثانیه یا به شکل تاریخ HTTP رعایت می‌کند (تا سقف Backoff یعنی یک روز؛ هر مقدار دیگری نادیده گرفته می‌شود) و در پاسخ‌های 429، 502، 503 یا 504 آن Endpoint را تا همان زمان، و بدون Header به مدت پنج ثانیه، متوقف می‌کند: سایر Deliveryهای آن بدون تلاش منتظر می‌مانند تا شریکی که درخواست توقف کوتاه کرده تنها یک Probe دریافت کند نه یک Probe به‌ازای هر Batch، درحالی‌که Deliveryهای سایر شرکا ادامه می‌یابند. سه پاسخ باعث پایان زودهنگام یک Delivery می‌شوند: 410 Gone که Endpoint را نیز غیرفعال می‌کند (`gone`)؛ مقصدی که Transport آن را رد کند (بررسی‌های اشتراک در هر ارسال دوباره اجرا می‌شوند، زیرا DNS تغییر می‌کند)؛ و پاسخ منفی از `retry.retryIf`. پس از آخرین تلاش، وضعیت Delivery برابر با `failed` با دلیل `exhausted` می‌شود.

هر Endpoint که به مدت `disableEndpointAfter` در تمام تلاش‌ها شکست بخورد با دلیل `failing` غیرفعال می‌شود و `WebhooksEvents`، Event `endpoint-disabled` را منتشر می‌کند: به شریک اطلاع دهید. با هر تلاش موفق، شمارش زمان از نو آغاز می‌شود. یک Endpoint غیرفعال، چه توسط Worker و چه توسط خود شریک (`enabled: false` در `update()` اشتراک)، برای پیام‌هایی که در زمان غیرفعال بودن آن Dispatch می‌شوند هیچ Delivery دریافت نمی‌کند: Fan-out از آن می‌گذرد و این Deliveryها بعداً هم ایجاد نمی‌شوند. Replay نیز چنین کاری نمی‌کند، زیرا تنها Deliveryهای موجود را دوباره ارسال می‌کند. آنچه وجود دارد، Deliveryهایی هستند که هنگام غیرفعال شدن Endpoint در صف انتظار بودند: وقتی نوبتشان برسد با دلیل `endpoint-disabled` شکست می‌خورند و پس از فعال‌سازی مجدد، شریک می‌تواند آن‌ها را به‌عنوان Deliveryهای شکست‌خورده دوباره درخواست کند. پس از فعال‌سازی مجدد، شکست‌های قبلی دیگر در محاسبهٔ این بازه لحاظ نمی‌شوند و Endpoint پیام‌هایی را که از آن پس Dispatch می‌شوند دریافت می‌کند.

هر تلاش در Log ثبت می‌شود: Status Code، مدت‌زمان، 4 KB ابتدایی Body پاسخ و خطا. شریک Log خود را می‌خواند و درخواست ارسال مجدد یک Delivery یا تمام Deliveryهای شکست‌خورده از زمان شروع یک قطعی را می‌دهد. تلاش مجدد گروهی یک Endpoint و زمان شروع قطعی را می‌گیرد که هر دو اختیاری هستند:

```typescript
@@filename(partner-webhooks/webhook-deliveries.dto)
import { IsISO8601, IsOptional, IsString } from 'class-validator';

/** Body of `POST /partner/webhook-deliveries/retry`: every failed delivery since an outage began. */
export class RetryDeliveriesDto {
  /** One endpoint's, or every endpoint's. */
  @IsOptional()
  @IsString()
  endpointId?: string;

  /** Deliveries created at or after this time (ISO 8601): the start of the outage. */
  @IsOptional()
  @IsISO8601()
  since?: string;
}
```

```typescript
@@filename(partner-webhooks/webhook-deliveries.schemas)
import { z } from 'zod';

/** Body of `POST /partner/webhook-deliveries/retry`: every failed delivery since an outage began. */
export const retryDeliveriesSchema = z.object({
  /** One endpoint's, or every endpoint's. */
  endpointId: z.string().optional(),
  /** Deliveries created at or after this time (ISO 8601): the start of the outage. */
  since: z.iso.datetime().optional(),
});
export type RetryDeliveriesDto = z.infer<typeof retryDeliveriesSchema>;
```

```typescript
@@filename(partner-webhooks/webhook-deliveries.controller)
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { WebhookDeliveries, type WebhookDeliveryStatus } from '@nestjs/webhooks';
import { CurrentPartner, PartnerGuard, type Partner } from '../partners/partner.guard.js';
import { RetryDeliveriesDto } from './webhook-deliveries.dto.js';

/** A partner's delivery log: what was sent, how each attempt went, and a way to ask for it again. */
@Controller('partner/webhook-deliveries')
@UseGuards(PartnerGuard)
export class WebhookDeliveriesController {
  constructor(private readonly webhookDeliveries: WebhookDeliveries) {}

  /** Newest first. */
  @Get()
  list(
    @CurrentPartner() partner: Partner,
    @Query('endpointId') endpointId?: string,
    @Query('status') status?: WebhookDeliveryStatus,
    @Query('type') type?: string,
  ) {
    return this.webhookDeliveries.list({ tenant: partner.id, endpointId, status, type });
  }

  /** The delivery, the message that was sent, and every attempt: status code, duration, the start of the response. */
  @Get(':id')
  async get(@CurrentPartner() partner: Partner, @Param('id') id: string) {
    const delivery = await this.webhookDeliveries.get(id, { tenant: partner.id });
    if (!delivery) {
      throw new NotFoundException(`Webhook delivery ${id} not found`);
    }
    return delivery;
  }

  /** Sends one delivery again, now, with the same webhook-id: a replay of a lost webhook, or a retry of a failed one. */
  @Post(':id/retry')
  @HttpCode(HttpStatus.OK)
  async retry(@CurrentPartner() partner: Partner, @Param('id') id: string) {
    return { retried: await this.webhookDeliveries.retry(id, { tenant: partner.id }) };
  }

  /** Retries every failed delivery, of one endpoint or all, since an outage began. */
  @Post('retry')
  @HttpCode(HttpStatus.OK)
  async retryFailed(@CurrentPartner() partner: Partner, @Body() dto: RetryDeliveriesDto) {
    const since = dto.since === undefined ? undefined : new Date(dto.since);
    const retried = await this.webhookDeliveries.retry(
      { endpointId: dto.endpointId, status: 'failed', since },
      { tenant: partner.id },
    );
    return { retried };
  }
}
```

با Zod Schema:

```typescript
@@filename(partner-webhooks/webhook-deliveries.controller)
import { retryDeliveriesSchema, type RetryDeliveriesDto } from './webhook-deliveries.schemas.js';
// ...
@Post('retry')
@HttpCode(HttpStatus.OK)
async retryFailed(@CurrentPartner() partner: Partner, @Body({ schema: retryDeliveriesSchema }) dto: RetryDeliveriesDto) {
  // ...
}
```

یک تلاش مجدد، دور جدیدی را آغاز می‌کند: مقدار `attempts` به 0 برمی‌گردد و Webhook بلافاصله با همان `webhook-id` و همان Body ارسال می‌شود. Log دورهای قبلی حفظ می‌شود. چون شناسه یکسان است، شریکی که Inbox آن این شناسه را نگه داشته است بدون اجرای Handler خود با 2xx پاسخ می‌دهد؛ بنابراین Replay برای یک Webhook تحویل‌شده نیز ایمن است: Northside پس از از دست دادن پایگاه‌دادهٔ خودش می‌تواند ارسال دوبارهٔ Webhookهای یک ساعت گذشته را درخواست کند و تنها مواردی را دریافت کند که هنوز پردازش نکرده است.

اپراتورها نیز از طریق `WebhookDeliveries` بدون Tenant به همین امکانات دسترسی دارند: `stats()` (تعداد pending، due، leased و failed به‌همراه `lagMs` یعنی مدت انتظاری که عقب‌افتاده‌ترین Delivery داشته و معیار اصلی هشداردهی است)، `retry()` در میان تمام Tenantها و `prune('30d')` که هیچ بخشی آن را به‌صورت خودکار برای شما فراخوانی نمی‌کند. جریان `WebhooksEvents.events$`، Eventهای `delivered`، `retry-scheduled`، `delivery-failed`، `endpoint-disabled` و `destination-blocked` را منتشر می‌کند که هر کدام روی یک کانال `node:diagnostics_channel` با نام `nestjs:webhooks:<event>` نیز منتشر می‌شوند.

#### دریافت Webhookهای ارائه‌دهندهٔ پرداخت

ارائه‌دهندهٔ پرداخت از طریق یک Request مطابق Standard Webhooks به فروشگاه اطلاع می‌دهد که پرداختی انجام شده است. اعتبارسنجی آن به Body دقیقاً همان‌گونه که ارائه‌دهنده امضا کرده نیاز دارد؛ بنابراین برنامه با `rawBody: true` ساخته می‌شود. این گزینه هم روی Express و هم روی Fastify کار می‌کند:

```typescript
@@filename(main)
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  // rawBody: incoming webhooks are verified on the bytes that were signed, not on a re-serialized body.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  // The partner API's DTOs; whitelist: properties without a decorator are dropped.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  // On SIGTERM the outbox relay and the webhook worker finish what they started.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

فرستنده در گزینهٔ `receivers` مربوط به Module، با همان نامی که Route استفاده خواهد کرد، قرار می‌گیرد. Secret ارائه‌دهندهٔ پرداخت همان مقداری است که در داشبورد آن نمایش داده می‌شود:

```typescript
@@filename(app.module)
// The senders whose webhooks this API accepts, by the name @VerifyWebhook() uses.
receivers: {
  // The payment provider follows Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature.
  payments: { scheme: 'standard', secret: process.env.PAYMENTS_WEBHOOK_SECRET! },
  // The carrier copied Stripe's scheme under its own header: Carrier-Signature: t=...,v1=...
  carrier: { scheme: 'stripe', header: 'Carrier-Signature', secret: process.env.CARRIER_WEBHOOK_SECRET! },
},
```

Decorator `@VerifyWebhook('payments')` روی Route پیش از اجرای Handler، Request را اعتبارسنجی می‌کند و `@IncomingWebhook()` دادهٔ اعتبارسنجی‌شده را می‌دهد: مقدار `id` که فرستنده به Webhook اختصاص داده است، مقدار امضاشدهٔ `timestamp`، دادهٔ `payload` تجزیه‌شده از بایت‌های امضاشده و `processInTransaction()`:

```typescript
@@filename(provider-webhooks/payment-provider-webhooks.controller)
import { Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { IncomingWebhook, VerifyWebhook } from '@nestjs/webhooks';
import type { Database } from '../database/drizzle.js';
import { OrdersService } from '../orders/orders.service.js';

/** The payment provider's payload: the Standard Webhooks shape, `type`, `timestamp` and `data`. */
export interface PaymentProviderEvent {
  type: 'payment.succeeded' | 'payment.failed';
  timestamp: string;
  data: { paymentId: string; orderId: string; amount: number };
}

@Controller('webhooks/payments')
export class PaymentProviderWebhooksController {
  private readonly logger = new Logger(PaymentProviderWebhooksController.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly ordersService: OrdersService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @VerifyWebhook('payments')
  async receive(@IncomingWebhook() webhook: IncomingWebhook<PaymentProviderEvent>) {
    const { type, data } = webhook.payload;
    if (type !== 'payment.succeeded') {
      this.logger.log(`Ignoring ${type} for order ${data.orderId}`);
      return;
    }
    // Exactly once: the webhook's id is recorded in the same transaction as the order's new
    // status, so a redelivery, even one racing this request on another instance, changes nothing.
    const result = await this.db.transaction(async (tx) =>
      webhook.processInTransaction(tx, () => this.ordersService.markPaid(tx, data.orderId, data.paymentId, data.amount)),
    );
    if (!result.duplicate) {
      this.logger.log(`Order ${data.orderId} paid: ${data.paymentId}, ${data.amount} cents`);
    }
  }
}
```

```typescript
@@filename(orders/orders.service)
/** The payment provider confirmed the payment. Runs inside the receiver's transaction. */
async markPaid(tx: Transaction, orderId: string, paymentId: string, amount: number): Promise<Order> {
  const [row] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
  if (!row) {
    throw new NotFoundException(`Order ${orderId} not found`);
  }
  if (row.status !== 'placed') {
    throw new ConflictException(`Order ${orderId} is ${row.status}`);
  }
  if (amount !== row.total) {
    throw new ConflictException(`Payment ${paymentId} is for ${amount}, and order ${orderId} totals ${row.total}`);
  }
  await tx.update(orders).set({ status: 'paid', paymentId }).where(eq(orders.id, orderId));
  return { ...row, status: 'paid', paymentId };
}
```

```typescript
@@filename(provider-webhooks/provider-webhooks.module)
import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { CarrierWebhooksController } from './carrier-webhooks.controller.js';
import { PaymentProviderWebhooksController } from './payment-provider-webhooks.controller.js';

/** The webhooks the store receives: the payment provider's payments and the carrier's shipments. */
@Module({
  imports: [OrdersModule],
  controllers: [PaymentProviderWebhooksController, CarrierWebhooksController],
})
export class ProviderWebhooksModule {}
```

مواردی که Decorator به‌ترتیب بررسی می‌کند: هر سه Header دارای پیشوند `webhook-` وجود دارند و ساختار درستی دارند، به‌طوری که طول `webhook-id` حداکثر 255 کاراکتر (بر حسب Code Point) است؛ یکی از امضاهای `v1,` در `webhook-signature` با HMAC حاصل از `id.timestamp.body` با یکی از Secretهای پیکربندی‌شده مطابقت دارد (مقایسه در زمان ثابت؛ هنگام چرخش Secret توسط ارائه‌دهندهٔ پرداخت می‌توان چندین Secret فهرست کرد)؛ Timestamp امضاشده حداکثر 5 دقیقه جلوتر یا عقب‌تر از زمان فعلی است؛ و Body از نوع JSON است. یک Request ناموفق با Status Code 401 و پیامی عمومی پاسخ داده می‌شود. دلیل شکست هرگز به فرستنده اعلام نمی‌شود؛ بلکه در Event `verification-failed` به‌همراه نام گیرنده منتشر می‌شود. Body امضاشده‌ای که JSON نباشد، پیش از آنکه Decorator آن را ببیند از Body Parser موجود در Framework کد 400 می‌گیرد و بنابراین هیچ Event برای آن منتشر نمی‌شود. همین موضوع برای Body بزرگ‌تر از محدودیت اندازهٔ Body Parser (به‌صورت پیش‌فرض 100 kB در Express و 1 MiB در Fastify) نیز صادق است: پیش از اجرای Decorator کد 413 دریافت می‌کند و Event منتشر نمی‌شود. اگر ارائه‌دهندهٔ پرداخت Bodyهای بزرگ‌تری می‌فرستد، محدودیت را با `useBodyParser()` افزایش دهید، مطابق توضیح [Body خام](/faq/raw-body#body-parser-size-limit).

پس از آن نوبت به تشخیص Webhookهای تکراری می‌رسد. ارائه‌دهندهٔ پرداخت تا زمانی که 2xx دریافت نکند دوباره تلاش می‌کند؛ بنابراین یک Timeout پس از موفقیت Handler باعث می‌شود همان `webhook-id` را دوباره ارسال کند. گیرنده یک Inbox از شناسه‌های پردازش‌شده نگه می‌دارد (Inbox مربوط به Outbox با Consumer `webhooks:payments`): برای شناسه‌های تکراری، گیرنده بدون اجرای Handler یک Response با وضعیت 200 و بدنهٔ خالی می‌فرستد و شناسه تنها پس از موفقیت Handler ثبت می‌شود؛ بنابراین اگر Handler خطا پرتاب کند، در تلاش مجدد ارائه‌دهندهٔ پرداخت دوباره اجرا می‌شود. اگر دو نسخه از یک Webhook هم‌زمان به یک نمونه از برنامه برسند، Handler فقط یک بار اجرا می‌شود. اگر این دو نسخه هم‌زمان به دو نمونهٔ جداگانه برسند، ممکن است هر دو نمونه Handler را اجرا کنند. در بند بعدی به همین مسئله می‌پردازیم.

`markPaid()` وضعیت مالی سفارش را تغییر می‌دهد؛ بنابراین Controller یک گام فراتر می‌رود و از `processInTransaction()` استفاده می‌کند: شناسهٔ Webhook *از طریق Transaction خود سفارش* ثبت می‌شود و `markPaid()` تنها زمانی اجرا می‌شود که شناسه جدید باشد. این ثبت و وضعیت جدید با هم Commit می‌شوند. ارسال مجدد پس از توقف ناگهانی بین Handler و نوشتن در Inbox، یا نسخه‌ای که روی نمونهٔ دیگری با این Request رقابت می‌کند، شناسه را پیدا می‌کند و چیزی را تغییر نمی‌دهد؛ در این حالت، `duplicate` در نتیجه تنظیم می‌شود و Controller به کمک آن فقط یک بار Log ثبت می‌کند. هنگامی که `markPaid()` خطا پرتاب کند (مثلاً برای پرداختی با مبلغ اشتباه)، Transaction و در نتیجه ثبت شناسه نیز Rollback می‌شوند. فرستنده کد 409 دریافت می‌کند و پس از اصلاح سفارش، در تلاش بعدی فرصت پردازش دوبارهٔ Webhook فراهم می‌شود.

برای محیط توسعه، یک Script کوچک با استفاده از `signWebhook()` از `@nestjs/webhooks/testing` یک Request را دقیقاً به شیوهٔ ارائه‌دهندهٔ پرداخت (و در بخش بعدی، شرکت حمل‌ونقل) امضا می‌کند:

```typescript
@@filename(scripts/send-webhook)
/**
 * Sends the signed request the payment provider or the carrier would send, for trying the API by hand:
 *
 *   npx tsx scripts/send-webhook.ts payments payment.succeeded '{"paymentId":"pay_1","orderId":"...","amount":4998}'
 *   npx tsx scripts/send-webhook.ts carrier shipment.shipped '{"orderId":"...","trackingNumber":"TRK-0001"}'
 *
 * Signs with PAYMENTS_WEBHOOK_SECRET or CARRIER_WEBHOOK_SECRET, the secrets the API was
 * started with, and posts to API_URL (default http://localhost:3000). WEBHOOK_ID sends a
 * redelivery with a given id; TAMPER=1 changes a byte of the body after signing it.
 */
import { signWebhook } from '@nestjs/webhooks/testing';
import { randomUUID } from 'node:crypto';

const [sender, type, json = '{}'] = process.argv.slice(2);
if (sender !== 'payments' && sender !== 'carrier') {
  console.error('usage: send-webhook.ts <payments|carrier> <type> <data as JSON>');
  process.exit(2);
}
const data: unknown = JSON.parse(json);
const id = process.env.WEBHOOK_ID;

function secret(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Set ${name}`);
  }
  return value;
}

const signed =
  sender === 'payments'
    ? signWebhook({
        scheme: 'standard',
        secret: secret('PAYMENTS_WEBHOOK_SECRET'),
        id,
        payload: { type, timestamp: new Date().toISOString(), data },
      })
    : signWebhook({
        scheme: 'stripe',
        header: 'Carrier-Signature',
        secret: secret('CARRIER_WEBHOOK_SECRET'),
        payload: { id: id ?? `evt_${randomUUID().replaceAll('-', '')}`, type, data },
      });

const body = process.env.TAMPER ? `${signed.body.slice(0, -1)} }` : signed.body;
const response = await fetch(`${process.env.API_URL ?? 'http://localhost:3000'}/webhooks/${sender}`, {
  method: 'POST',
  headers: signed.headers,
  body,
});
console.log(`${response.status} ${await response.text()}`);
```

#### دریافت Webhookهای مشابه Stripe از شرکت حمل‌ونقل

شرکت حمل‌ونقل از طرح Stripe الگوبرداری کرده است: یک Header به شکل `Carrier-Signature: t=…,v1=…`، مقدار Hex مربوط به HMAC-SHA256 از `t.body` با کلید متن Secret و شناسهٔ Event درون Payload. گیرنده در [گزینهٔ `receivers`](/http/webhooks#receive-the-payment-providers-webhooks) همین را اعلام می‌کند: `scheme: 'stripe'` همراه با نام `header`. برای Webhookهای خود Stripe نیز از همین گیرنده بدون `header` استفاده می‌شود. Webhookهای GitHub و فرستندگانی با طرح سفارشی خود در بخش [سایر فرستنده‌ها](/http/webhooks#سایر-فرستندهها) آمده‌اند.

بخش جالب، خود Handler است. علامت‌گذاری سفارش به‌عنوان ارسال‌شده و اطلاع‌رسانی به شریک در یک Transaction واحد انجام می‌شوند: وضعیت جدید سفارش، پیام `order.shipped` شریک (از طریق Outbox) و ثبت Inbox این Webhook یا همه با هم Commit می‌شوند یا هیچ‌کدام:

```typescript
@@filename(provider-webhooks/carrier-webhooks.controller)
import { Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { IncomingWebhook, VerifyWebhook, Webhooks } from '@nestjs/webhooks';
import type { Database } from '../database/drizzle.js';
import { OrdersService } from '../orders/orders.service.js';

/** The carrier's payload, Stripe-like: the event's `id` is in the body, which is what the signature covers. */
export interface CarrierEvent {
  id: string;
  type: 'shipment.shipped' | 'shipment.delivered';
  data: { orderId: string; trackingNumber: string };
}

@Controller('webhooks/carrier')
export class CarrierWebhooksController {
  private readonly logger = new Logger(CarrierWebhooksController.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly ordersService: OrdersService,
    private readonly webhooks: Webhooks,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @VerifyWebhook('carrier')
  async receive(@IncomingWebhook() webhook: IncomingWebhook<CarrierEvent>) {
    const { type, data } = webhook.payload;
    if (type !== 'shipment.shipped') {
      this.logger.log(`Ignoring ${type} for order ${data.orderId}`);
      return;
    }
    // One transaction: the order's status, the partner's order.shipped webhook (through the
    // outbox) and this webhook's inbox record commit together, or not at all.
    const result = await this.db.transaction(async (tx) =>
      webhook.processInTransaction(tx, () => this.ordersService.markShipped(tx, data.orderId, data.trackingNumber)),
    );
    if (result.duplicate) {
      return;
    }
    this.webhooks.notify(); // deliver order.shipped now instead of at the next poll
    this.logger.log(`Order ${data.orderId} shipped, tracking ${data.trackingNumber}`);
  }
}
```

`markShipped()` همان متدی است که در بخش [ارسال order.shipped و order.cancelled پس از Commit](/http/webhooks#ارسال-ordershipped-و-ordercancelled-پس-از-commit) تعریف شد. شناسهٔ تشخیص موارد تکراری همان `id` مربوط به Event از Payload امضاشده است، نه یک Header، زیرا طرح Stripe همین را امضا می‌کند. Event `shipment.shipped` برای سفارشی که هنوز پرداخت نشده با کد 409 رد می‌شود و چیزی ثبت نمی‌شود: وقتی شرکت حمل‌ونقل پس از رسیدن پرداخت دوباره آن را امتحان کند، همان شناسهٔ Event پردازش می‌شود.

#### سایر فرستنده‌ها

Webhookهای GitHub از `scheme: 'github'` استفاده می‌کنند: `X-Hub-Signature-256` که مقدار Hex مربوط به HMAC-SHA256 از Body با کلید متن Secret است. در GitHub مقدار **Content type** مربوط به Hook را روی `application/json` تنظیم کنید: مقدار پیش‌فرض آن یعنی `application/x-www-form-urlencoded`، Payload را به‌عنوان یک Field فرم ارسال می‌کند و گیرنده به تمام تحویل‌ها با کد 400 پاسخ می‌دهد زیرا Body از نوع JSON نیست.

> warning **هشدار** GitHub نه Timestamp و نه شناسه را امضا می‌کند. یک Request ضبط‌شده تا ابد معتبر می‌ماند و تشخیص موارد تکراری به‌صورت پیش‌فرض بر اساس Header `X-GitHub-Delivery` انجام می‌شود که امضا نشده است: همان Request اگر با مقدار جدیدی در آن Header دوباره ارسال شود، Handler را دوباره اجرا می‌کند.

به‌جای آن، با گزینهٔ `id` در گیرنده، Body امضاشده را مبنای تشخیص Webhookهای تکراری قرار دهید. Payload از روی بایت‌های امضاشده تجزیه می‌شود؛ بنابراین یک Replay همان شناسهٔ اصلی را دارد و Inbox آن را نادیده می‌گیرد:

```typescript
receivers: {
  github: {
    scheme: 'github',
    secret: process.env.GITHUB_WEBHOOK_SECRET!,
    // The signed body, not the unsigned X-GitHub-Delivery header: a replayed request has a known id.
    id: (payload) => createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
  },
},
```

Inbox هر شناسه را تا زمانی که `OutboxInbox.prune()` آن را پاک کند به خاطر می‌سپارد؛ بنابراین برای GitHub این پنجرهٔ زمانی تعیین می‌کند یک Replay تا چه مدت شناسایی می‌شود: آن را طولانی نگه دارید. اگر پس از آن دوباره ارسال شود، Request تأیید و اجرا می‌شود؛ پذیرش Webhookهای GitHub تنها از نشانی‌هایی که خودش منتشر می‌کند (`hooks` در `https://api.github.com/meta`) دامنهٔ فرستنده‌های مجاز را محدود می‌کند.

برای فرستنده‌ای با طرح امضای اختصاصی، کلاسی تعریف کنید که از `WebhookSignatureScheme` ارث می‌برد. فرض کنید فروشگاه محصولاتش را از طریق یک Marketplace هم می‌فروشد. این Marketplace ابتدا URL مقصد و سپس Body را کنار هم قرار می‌دهد، حاصل را امضا می‌کند و شناسهٔ Event را در Body قرار می‌دهد:

```typescript
@@filename(provider-webhooks/marketplace.scheme)
import { WebhookSignatureScheme, type WebhookSignatureCheck, type WebhookSignedRequest } from '@nestjs/webhooks';
import { createHmac } from 'node:crypto';

/**
 * The marketplace's scheme: `X-Marketplace-Signature` is the base64 HMAC-SHA256 of the URL it
 * posts to followed by the body, keyed with the secret's text, and the event's id is in the body.
 * A scheme sees the request's headers and raw body, so the URL comes in through the constructor:
 * the one registered in the marketplace's dashboard.
 */
export class MarketplaceScheme extends WebhookSignatureScheme {
  constructor(private readonly url: string) {
    super();
  }

  verify({ headers, rawBody }: WebhookSignedRequest, keys: readonly Buffer[]): WebhookSignatureCheck {
    const signature = headers['x-marketplace-signature'];
    if (signature === undefined) {
      return { valid: false, reason: 'missing-header', detail: 'no x-marketplace-signature header' };
    }
    if (typeof signature !== 'string') {
      return { valid: false, reason: 'malformed-header', detail: 'x-marketplace-signature is repeated' };
    }

    const candidates = [Buffer.from(signature, 'base64')];
    for (const key of keys) {
      const expected = createHmac('sha256', key).update(this.url).update(rawBody).digest();
      // In constant time, never with ===.
      if (WebhookSignatureScheme.matches(expected, candidates)) {
        return { valid: true };
      }
    }
    return { valid: false, reason: 'invalid-signature', detail: 'no signature matches a configured secret' };
  }

  /** The deduplication id: the event's, from the signed body. */
  override idFromPayload(payload: unknown): string | undefined {
    const id = (payload as { eventId?: unknown } | null)?.eventId;
    return typeof id === 'string' ? id : undefined;
  }
}
```

- متد `verify(request, keys)`، `headers` (با نام‌هایی به حروف کوچک) و `rawBody` مربوط به Request را بدون تغییر، به‌همراه یک کلید به‌ازای هر Secret پیکربندی‌شده دریافت می‌کند. در صورت موفقیت، `valid: true` را برمی‌گرداند. اگر فرستنده شناسهٔ Webhook را در Header فرستاده باشد، نتیجه شامل `id` نیز می‌شود. اگر طرح امضا زمان را هم پوشش دهد، `timestamp` امضاشده بر حسب ثانیه از مبدأ Epoch در نتیجه می‌آید و در این صورت `tolerance` گیرنده اعمال می‌شود. در صورت شکست، متد `valid: false` را همراه با `reason` برای Event `verification-failed` و یک `detail` برمی‌گرداند. این متد به‌صورت همگام و پیش از تجزیهٔ Body به JSON اجرا می‌شود.
- متد `WebhookSignatureScheme.matches(expected, candidates)` مقایسه را در زمان ثابت انجام می‌دهد. هرگز امضاها را با `===` مقایسه نکنید.
- متد `idFromPayload(payload, headers)` زمانی که هیچ‌یک از Headerها حاوی شناسه نباشد، شناسهٔ لازم برای تشخیص موارد تکراری را از Body تجزیه‌شده استخراج می‌کند، همان‌طور که طرح داخلی Stripe با `id` مربوط به Event انجام می‌دهد. شناسهٔ طولانی‌تر از 255 کاراکتر، چه از Header به دست آید و چه از Payload، با `malformed-header` رد می‌شود.
- متد `key(secret)` هر Secret پیکربندی‌شده را یک بار هنگام راه‌اندازی به کلیدی که `verify()` دریافت می‌کند تبدیل می‌کند. اگر Secret نامعتبر باشد، راه‌اندازی برنامه متوقف می‌شود. پیاده‌سازی پیش‌فرض متن Secret را می‌گیرد و مقدار خالی یا مقداری با نویسهٔ فاصلهٔ سفید در ابتدا یا انتها را رد می‌کند. برای Secretهای کدگذاری‌شده آن را بازنویسی کنید، همان‌طور که طرح `standard` برای `whsec_…` انجام می‌دهد.

گیرنده یک نمونه از این کلاس را می‌پذیرد:

```typescript
receivers: {
  marketplace: {
    scheme: new MarketplaceScheme('https://api.store.example.com/webhooks/marketplace'),
    secret: process.env.MARKETPLACE_WEBHOOK_SECRET!,
  },
},
```

#### چرخش Secretها

ممکن است یک Secret نشت کند، یا سیاست یک شریک تعیین کند که یک سال کافی است. Endpoint `POST /partner/webhook-endpoints/:id/rotate-secret` (بخش [امکان اشتراک شرکا](/http/webhooks#امکان-اشتراک-شرکا) را ببینید) یک Secret جدید برمی‌گرداند و Secret قدیمی به مدت `secretRotationOverlap` یعنی 24 ساعت در کنار آن به امضا کردن ادامه می‌دهد: هر Delivery دو امضای `v1,` حمل می‌کند و یک Verifier مطابق Standard Webhooks هر کدام را که مطابقت داشته باشد می‌پذیرد. شریک Secret جدید را به فهرست خود اضافه می‌کند، Deploy می‌کند و مطابق زمان‌بندی خودش Secret قدیمی را حذف می‌کند. پس از دورهٔ هم‌پوشانی، تنها Secret جدید امضا می‌کند. فراخوانی `rotateSecret()` با `overlap: 0` Secret قدیمی را بلافاصله برای حالت نشت Secret از رده خارج می‌کند.

برای رمزگذاری Secretها هنگام ذخیره‌سازی، `WEBHOOKS_ENCRYPTION_KEYS` را تنظیم کنید. هر کلید را با `openssl rand -base64 32` بسازید و جدیدترین کلید را در ابتدای فهرست قرار دهید. Endpointهای قبلی همچنان قابل خواندن‌اند. Secretهای آن‌ها که به‌صورت متن ساده ذخیره شده‌اند، در چرخش بعدی رمزگذاری می‌شوند.

#### آزمایش کنید

پایگاه‌داده را ایجاد کنید و Migrationهای خود را روی آن اعمال کنید تا جدول‌ها و ردیف‌های API سفارش‌ها از بخش [نصب](/http/webhooks#نصب) ساخته شوند:

```bash
$ psql postgres://localhost:5432/postgres -c 'CREATE DATABASE store'
```

Secretهایی را که ارائه‌دهندهٔ پرداخت و شرکت حمل‌ونقل با فروشگاه به اشتراک می‌گذارند (که در اینجا فرضی هستند) Export کنید، تحویل به همین دستگاه را مجاز کنید و API را روی پورت 3000 اجرا کنید:

```bash
$ export PAYMENTS_WEBHOOK_SECRET=whsec_$(openssl rand -base64 32)
$ export CARRIER_WEBHOOK_SECRET=carrier_test_$(openssl rand -hex 6)
$ export WEBHOOKS_ALLOW_LOCAL=1
```

```bash
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [WebhooksModule] WebhooksStorage: PostgresWebhookStore
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [WebhooksModule] PostgresWebhookStore: migrated schema "nest_webhooks" to version 1.
[Nest] 55905  - 09/30/2026, 6:52:36 PM     LOG [NestApplication] Nest application successfully started +2ms
```

Migrationهای شما جدول‌های API سفارش‌ها را ساختند و Storeها نیز Schemaهای خود را در کنار آن‌ها ایجاد کردند. Northside با کلید API خود در هر دو Event روی گیرنده‌ای که قرار است روی پورت 4100 اجرا کند مشترک می‌شود. پاسخ همین یک بار Secret را در بر دارد:

```bash
$ curl -s -X POST localhost:3000/partner/webhook-endpoints \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"url":"http://127.0.0.1:4100/store/webhooks","eventTypes":["order.shipped","order.cancelled"],"description":"Warehouse system"}'
{"id":"ep_01a0f33b79e27154b8fd089a10f3e48e","tenant":"northside","url":"http://127.0.0.1:4100/store/webhooks","eventTypes":["order.shipped","order.cancelled"],"description":"Warehouse system","enabled":true,"disabledReason":null,"failingSince":null,"createdAt":1790787156450,"updatedAt":1790787156450,"secret":"whsec_yKaIEKkc0ZpOWofM8Fx1Wc5yxdffKSsP1jolLCynqug="}
$ curl -s localhost:3000/partner/webhook-endpoints -H 'Authorization: Bearer partner_northside_7c1d2e'
[{"id":"ep_01a0f33b79e27154b8fd089a10f3e48e","tenant":"northside","url":"http://127.0.0.1:4100/store/webhooks","eventTypes":["order.shipped","order.cancelled"],"description":"Warehouse system","enabled":true,"disabledReason":null,"failingSince":null,"createdAt":1790787156450,"updatedAt":1790787156450}]
```

> info **نکته** گزینهٔ `--json` به curl نسخهٔ 7.82 یا بالاتر نیاز دارد.

URL یک Service مربوط به Metadata ابری پیش از ذخیره شدن هر چیزی رد می‌شود، و هر نوع Event که API ارسال نمی‌کند نیز رد می‌شود. Riverside Cat Shelter (شریک دیگر) برای Endpoint متعلق به Northside کد 404 دریافت می‌کند:

```bash
$ curl -s -X POST localhost:3000/partner/webhook-endpoints \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"url":"https://169.254.169.254/latest/meta-data/","eventTypes":["*"]}'
{"statusCode":400,"message":"Invalid webhook URL: 169.254.169.254 is link-local (cloud metadata)"}
$ curl -s -X POST localhost:3000/partner/webhook-endpoints \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"url":"https://hooks.northside.example.com/store","eventTypes":["order.paid"]}'
{"statusCode":400,"message":"Unknown message type \"order.paid\". Known: order.shipped, order.cancelled"}
$ curl -s -o /dev/null -w '%{http_code}' localhost:3000/partner/webhook-endpoints/ep_01a0f33b79e27154b8fd089a10f3e48e \
    -H 'Authorization: Bearer partner_riverside_91ab44'
404
```

گیرندهٔ Northside یعنی `partner-service/main.ts` را روی پورت 4100 با Secret داده‌شده در متغیرهای محیطی آن اجرا کنید:

```bash
STORE_WEBHOOK_SECRET=whsec_yKaIEKkc0ZpOWofM8Fx1Wc5yxdffKSsP1jolLCynqug=
```

اکنون یک سفارش ثبت کنید و بگذارید ارائه‌دهندهٔ پرداخت آن را پرداخت کند و شرکت حمل‌ونقل آن را ارسال کند. Script زیر Requestهایی را که آن‌ها ارسال می‌کردند با Secretهای Export شده در بالا امضا می‌کند:

```bash
$ curl -s -X POST localhost:3000/orders \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"items":[{"productId":"salmon-kibble-2kg","quantity":2}]}'
{"id":"1067d04c-0617-44ac-9a29-67297867329e","partnerId":"northside","items":[{"productId":"salmon-kibble-2kg","quantity":2,"price":2499}],"total":4998,"status":"placed","paymentId":null,"trackingNumber":null}
$ npx tsx scripts/send-webhook.ts payments payment.succeeded \
    '{"paymentId":"pay_8f21c","orderId":"1067d04c-0617-44ac-9a29-67297867329e","amount":4998}'
200
$ npx tsx scripts/send-webhook.ts carrier shipment.shipped \
    '{"orderId":"1067d04c-0617-44ac-9a29-67297867329e","trackingNumber":"TRK-4471-0001"}'
200
$ curl -s localhost:3000/orders/1067d04c-0617-44ac-9a29-67297867329e -H 'Authorization: Bearer partner_northside_7c1d2e'
{"id":"1067d04c-0617-44ac-9a29-67297867329e","partnerId":"northside","items":[{"price":2499,"quantity":2,"productId":"salmon-kibble-2kg"}],"total":4998,"status":"shipped","paymentId":"pay_8f21c","trackingNumber":"TRK-4471-0001"}
```

Log مربوط به API نشان می‌دهد هر دو Webhook پردازش شده‌اند و Log مربوط به Northside نشان می‌دهد `order.shipped` بلافاصله پس از Webhook شرکت حمل‌ونقل، با `webhook-id` خود رسیده است:

```bash
[Nest] 55905  - 09/30/2026, 6:52:39 PM     LOG [PaymentProviderWebhooksController] Order 1067d04c-0617-44ac-9a29-67297867329e paid: pay_8f21c, 4998 cents
[Nest] 55905  - 09/30/2026, 6:52:40 PM     LOG [CarrierWebhooksController] Order 1067d04c-0617-44ac-9a29-67297867329e shipped, tracking TRK-4471-0001
```

```bash
[Nest] 56040  - 09/30/2026, 6:52:40 PM     LOG [StoreWebhooksController] Order 1067d04c-0617-44ac-9a29-67297867329e shipped, tracking TRK-4471-0001 (msg_01a0f33b898e7341950339801ec3319a)
```

Log تحویل Northside این Delivery را در بر دارد و جزئیات آن شامل پیام و همان یک تلاش، به‌همراه Status Code شریک و مدت‌زمان آن است:

```bash
$ curl -s localhost:3000/partner/webhook-deliveries -H 'Authorization: Bearer partner_northside_7c1d2e'
[{"id":"dlv_01a0f33b89ac720aa76e2c3da97f3c14","messageId":"msg_01a0f33b898e7341950339801ec3319a","endpointId":"ep_01a0f33b79e27154b8fd089a10f3e48e","tenant":"northside","type":"order.shipped","status":"succeeded","attempts":1,"nextAttemptAt":null,"lastAttemptAt":1790787160533,"lastStatusCode":204,"lastError":null,"failureReason":null,"createdAt":1790787160462,"completedAt":1790787160544}]
$ curl -s localhost:3000/partner/webhook-deliveries/dlv_01a0f33b89ac720aa76e2c3da97f3c14 -H 'Authorization: Bearer partner_northside_7c1d2e'
```

```json
{
  "id": "dlv_01a0f33b89ac720aa76e2c3da97f3c14",
  "messageId": "msg_01a0f33b898e7341950339801ec3319a",
  "endpointId": "ep_01a0f33b79e27154b8fd089a10f3e48e",
  "tenant": "northside",
  "type": "order.shipped",
  "status": "succeeded",
  "attempts": 1,
  "nextAttemptAt": null,
  "lastAttemptAt": 1790787160533,
  "lastStatusCode": 204,
  "lastError": null,
  "failureReason": null,
  "createdAt": 1790787160462,
  "completedAt": 1790787160544,
  "message": {
    "id": "msg_01a0f33b898e7341950339801ec3319a",
    "type": "order.shipped",
    "tenant": "northside",
    "body": "{\"type\":\"order.shipped\",\"timestamp\":\"2026-09-30T16:52:40.462Z\",\"data\":{\"orderId\":\"1067d04c-0617-44ac-9a29-67297867329e\",\"trackingNumber\":\"TRK-4471-0001\"}}",
    "createdAt": 1790787160462
  },
  "history": [
    { "deliveryId": "dlv_01a0f33b89ac720aa76e2c3da97f3c14", "attempt": 1, "at": 1790787160533, "durationMs": 11, "statusCode": 204, "response": "", "error": null }
  ]
}
```

گیرندهٔ Northside را با `Ctrl+C` متوقف کنید، سپس یک سفارش ثبت کرده و آن را لغو کنید. Delivery در برقراری اتصال شکست می‌خورد، API زمان انتظار تا تلاش بعدی را Log می‌کند و Log شریک نشان می‌دهد Delivery با خطای خود در وضعیت Pending است:

```bash
$ curl -s -X POST localhost:3000/orders \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"items":[{"productId":"clumping-litter-10l","quantity":1}]}'
{"id":"d6a36832-6b83-40f6-960b-0c6aa905ae18","partnerId":"northside","items":[{"productId":"clumping-litter-10l","quantity":1,"price":1599}],"total":1599,"status":"placed","paymentId":null,"trackingNumber":null}
$ curl -s -X POST localhost:3000/orders/d6a36832-6b83-40f6-960b-0c6aa905ae18/cancel \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"reason":"out of stock"}'
{"id":"d6a36832-6b83-40f6-960b-0c6aa905ae18","partnerId":"northside","items":[{"price":1599,"quantity":1,"productId":"clumping-litter-10l"}],"total":1599,"status":"cancelled","paymentId":null,"trackingNumber":null}
$ curl -s 'localhost:3000/partner/webhook-deliveries?status=pending' -H 'Authorization: Bearer partner_northside_7c1d2e'
[{"id":"dlv_01a0f33b8f51724da606406a85418fab","messageId":"msg_01a0f33b8f367090b44d3de36eed8f13","endpointId":"ep_01a0f33b79e27154b8fd089a10f3e48e","tenant":"northside","type":"order.cancelled","status":"pending","attempts":1,"nextAttemptAt":1790787164580,"lastAttemptAt":1790787161969,"lastStatusCode":null,"lastError":"Error: connect ECONNREFUSED 127.0.0.1:4100","failureReason":null,"createdAt":1790787161910,"completedAt":null}]
```

```bash
[Nest] 55905  - 09/30/2026, 6:52:42 PM    WARN [WebhookWorker] Retrying webhook delivery dlv_01a0f33b8f51724da606406a85418fab (order.cancelled) in 2609ms (attempt 1 of 10 failed): Error: connect ECONNREFUSED 127.0.0.1:4100
```

گیرنده را دوباره اجرا کنید. تلاش مجدد با موفقیت انجام می‌شود و Log هر دو تلاش را نگه می‌دارد:

```bash
[Nest] 56304  - 09/30/2026, 6:52:45 PM     LOG [StoreWebhooksController] Order d6a36832-6b83-40f6-960b-0c6aa905ae18 cancelled: out of stock (msg_01a0f33b8f367090b44d3de36eed8f13)
```

```bash
$ curl -s localhost:3000/partner/webhook-deliveries/dlv_01a0f33b8f51724da606406a85418fab -H 'Authorization: Bearer partner_northside_7c1d2e'
```

```json
{
  "id": "dlv_01a0f33b8f51724da606406a85418fab",
  "type": "order.cancelled",
  "status": "succeeded",
  "attempts": 2,
  "lastStatusCode": 204,
  "history": [
    { "attempt": 1, "at": 1790787161969, "durationMs": 2, "statusCode": null, "response": null, "error": "Error: connect ECONNREFUSED 127.0.0.1:4100" },
    { "attempt": 2, "at": 1790787165060, "durationMs": 11, "statusCode": 204, "response": "", "error": null }
  ]
}
```

Northside همان Delivery را دوباره درخواست می‌کند. با همان `webhook-id` ارسال می‌شود، Inbox گیرنده آن را می‌شناسد و بدون اجرای Handler با 204 پاسخ می‌دهد (چیز جدیدی در Log آن ثبت نمی‌شود)، و Log تحویل یک دور جدید را نشان می‌دهد:

```bash
$ curl -s -X POST localhost:3000/partner/webhook-deliveries/dlv_01a0f33b8f51724da606406a85418fab/retry \
    -H 'Authorization: Bearer partner_northside_7c1d2e'
{"retried":1}
$ curl -s localhost:3000/partner/webhook-deliveries/dlv_01a0f33b8f51724da606406a85418fab -H 'Authorization: Bearer partner_northside_7c1d2e'
```

```json
{
  "status": "succeeded",
  "attempts": 1,
  "history": [
    { "attempt": 1, "at": 1790787161969, "statusCode": null, "error": "Error: connect ECONNREFUSED 127.0.0.1:4100" },
    { "attempt": 2, "at": 1790787165060, "statusCode": 204, "error": null },
    { "attempt": 1, "at": 1790787166185, "statusCode": 204, "error": null }
  ]
}
```

اکنون سمت ارائه‌دهندهٔ پرداخت. یک ارسال مجدد با همان `webhook-id` (یک 200 گم‌شده که باعث تلاش مجدد ارائه‌دهنده شده) پاسخ داده می‌شود اما دوباره پردازش نمی‌شود: API تنها یک پرداخت Log می‌کند. یک Body دست‌کاری‌شده و یک Secret اشتباه بدون اعلام دلیل رد می‌شوند:

```bash
$ curl -s -X POST localhost:3000/orders \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"items":[{"productId":"salmon-kibble-2kg","quantity":1}]}'
{"id":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","partnerId":"northside","items":[{"productId":"salmon-kibble-2kg","quantity":1,"price":2499}],"total":2499,"status":"placed","paymentId":null,"trackingNumber":null}
$ WEBHOOK_ID=msg_2c9e4f1a npx tsx scripts/send-webhook.ts payments payment.succeeded \
    '{"paymentId":"pay_9d0a2","orderId":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","amount":2499}'
200
$ WEBHOOK_ID=msg_2c9e4f1a npx tsx scripts/send-webhook.ts payments payment.succeeded \
    '{"paymentId":"pay_9d0a2","orderId":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","amount":2499}'
200
$ TAMPER=1 npx tsx scripts/send-webhook.ts payments payment.succeeded \
    '{"paymentId":"pay_9d0a2","orderId":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","amount":2499}'
401 {"message":"Webhook signature verification failed","error":"Unauthorized","statusCode":401}
$ PAYMENTS_WEBHOOK_SECRET=whsec_$(openssl rand -base64 32) npx tsx scripts/send-webhook.ts payments payment.succeeded \
    '{"paymentId":"pay_9d0a2","orderId":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","amount":2499}'
401 {"message":"Webhook signature verification failed","error":"Unauthorized","statusCode":401}
```

```bash
[Nest] 55905  - 09/30/2026, 6:52:48 PM     LOG [PaymentProviderWebhooksController] Order d7dbe1ab-c408-4688-9e9e-2925ed2025a3 paid: pay_9d0a2, 2499 cents
```

در نهایت، Secret مربوط به Endpoint را تعویض کنید. گیرنده همچنان با Secret قدیمی اجرا می‌شود و با این حال، Delivery بعدی تأیید می‌شود، زیرا هر دو امضا را حمل می‌کند. سپس گیرنده را با قرار دادن Secret جدید در ابتدا و Secret قدیمی پس از آن (همان‌گونه که یک شریک آن را Deploy می‌کند) دوباره راه‌اندازی کنید و سفارش دیگری ثبت و لغو کنید: آن Delivery نیز تأیید می‌شود:

```bash
$ curl -s -X POST localhost:3000/partner/webhook-endpoints/ep_01a0f33b79e27154b8fd089a10f3e48e/rotate-secret \
    -H 'Authorization: Bearer partner_northside_7c1d2e'
{"secret":"whsec_BUPv/LlKhv9qDH7udP3gsGPquuj4WaopeP8fxyouWOk="}
$ curl -s -X POST localhost:3000/orders/d7dbe1ab-c408-4688-9e9e-2925ed2025a3/cancel \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"reason":"customer changed their mind"}'
{"id":"d7dbe1ab-c408-4688-9e9e-2925ed2025a3","partnerId":"northside","items":[{"price":2499,"quantity":1,"productId":"salmon-kibble-2kg"}],"total":2499,"status":"cancelled","paymentId":"pay_9d0a2","trackingNumber":null}
```

```bash
[Nest] 56304  - 09/30/2026, 6:52:50 PM     LOG [StoreWebhooksController] Order d7dbe1ab-c408-4688-9e9e-2925ed2025a3 cancelled: customer changed their mind (msg_01a0f33bb022712e8e440b7adef8208f)
```

```bash
STORE_WEBHOOK_SECRET=whsec_BUPv/LlKhv9qDH7udP3gsGPquuj4WaopeP8fxyouWOk=,whsec_yKaIEKkc0ZpOWofM8Fx1Wc5yxdffKSsP1jolLCynqug=
```

```bash
$ curl -s -X POST localhost:3000/orders \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"items":[{"productId":"clumping-litter-10l","quantity":2}]}'
{"id":"d203fd6f-7396-489b-9d20-775cd8a6ca4e","partnerId":"northside","items":[{"productId":"clumping-litter-10l","quantity":2,"price":1599}],"total":3198,"status":"placed","paymentId":null,"trackingNumber":null}
$ curl -s -X POST localhost:3000/orders/d203fd6f-7396-489b-9d20-775cd8a6ca4e/cancel \
    -H 'Authorization: Bearer partner_northside_7c1d2e' \
    --json '{"reason":"ordered twice"}'
{"id":"d203fd6f-7396-489b-9d20-775cd8a6ca4e","partnerId":"northside","items":[{"price":1599,"quantity":2,"productId":"clumping-litter-10l"}],"total":3198,"status":"cancelled","paymentId":null,"trackingNumber":null}
```

```bash
[Nest] 56624  - 09/30/2026, 6:52:52 PM     LOG [StoreWebhooksController] Order d203fd6f-7396-489b-9d20-775cd8a6ca4e cancelled: ordered twice (msg_01a0f33bb8ad7249a0fa069361100c49)
```

Deliveryها ردیف‌هایی در پایگاه‌دادهٔ شما، درون Schema مربوط به Store هستند:

```bash
$ psql "$DATABASE_URL" -c "SELECT type, status, attempts, last_status_code FROM nest_webhooks.deliveries ORDER BY created_at"
      type       |  status   | attempts | last_status_code
-----------------+-----------+----------+------------------
 order.shipped   | succeeded |        1 |              204
 order.cancelled | succeeded |        1 |              204
 order.cancelled | succeeded |        1 |              204
 order.cancelled | succeeded |        1 |              204
(4 rows)
```

#### تست‌نویسی

در یک E2E Test، PostgreSQL را به‌صورت درون‌پردازشی با [PGlite](https://pglite.dev) و Migrationهای واقعی خود اجرا کنید، Relay و Worker را خاموش کنید، Transport را با نمونه‌ای جایگزین کنید که Requestها را ضبط می‌کند و Requestهای ارائه‌دهندگان را با `signWebhook()` امضا کنید. نمونهٔ پایگاه‌داده‌ای را که `DrizzleModule` ثبت می‌کند (`getDrizzleToken()` Token آن را برمی‌گرداند) با نمونه‌ای مبتنی بر PGlite جایگزین کنید. چون همین نمونه به Factoryهای Storeها تزریق می‌شود، Storeها نیز از آن استفاده می‌کنند و هنگام شروع برنامه Schemaهای خود را در آن می‌سازند:

```typescript
@@filename(test/webhooks.e2e-spec)
import { PGlite } from '@electric-sql/pglite';
import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { OutboxRelay } from '@nestjs/outbox';
import { Test } from '@nestjs/testing';
import { InMemoryWebhookTransport, WebhookEndpoints, WebhookTransport, WebhookWorker } from '@nestjs/webhooks';
import { signWebhook } from '@nestjs/webhooks/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import * as schema from '../src/database/schema.js';
import { OrdersService } from '../src/orders/orders.service.js';

const PAYMENTS_SECRET = `whsec_${Buffer.alloc(32, 1).toString('base64')}`;
const CARRIER_SECRET = 'carrier_test_secret';

describe('Order webhooks', () => {
  const client = new PGlite(); // PostgreSQL, in-process
  const db = drizzle({ client });
  const transport = new InMemoryWebhookTransport(); // records requests instead of sending them
  const partner = { id: 'northside', name: 'Northside Pet Supplies' };
  let app: INestApplication;
  let relay: OutboxRelay;
  let worker: WebhookWorker;
  let endpoint: { id: string; secret: string };

  beforeAll(async () => {
    // The real migrations: the order tables. The stores create their schemas when the app starts.
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    process.env.PAYMENTS_WEBHOOK_SECRET = PAYMENTS_SECRET;
    process.env.CARRIER_WEBHOOK_SECRET = CARRIER_SECRET;
    process.env.OUTBOX_RELAY = 'off'; // no poll loops: the test drives the relay and the worker
    process.env.WEBHOOKS_WORKER = 'off';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db) // the stores' factories inject it too
      .overrideProvider(WebhookTransport)
      .useValue(transport)
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    await app.init();
    relay = app.get(OutboxRelay);
    worker = app.get(WebhookWorker);
    endpoint = await app.get(WebhookEndpoints).create({ url: 'https://hooks.northside.example.com/store', eventTypes: ['*'], tenant: partner.id });
  });

  afterAll(async () => {
    await app.close();
    await client.close();
  });

  /** Publishes committed messages (the fan-out), then runs one worker batch. */
  const deliver = async () => {
    await relay.runOnce();
    return worker.runOnce();
  };
  const shipment = (orderId: string, id = 'evt_1') =>
    signWebhook({
      scheme: 'stripe',
      header: 'Carrier-Signature',
      secret: CARRIER_SECRET,
      payload: { id, type: 'shipment.shipped', data: { orderId, trackingNumber: 'TRK-1' } },
    });

  it("sends order.shipped to the partner once the carrier's webhook commits", async () => {
    const order = await app.get(OrdersService).placeOrder(partner, { items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }] });
    const paid = signWebhook({
      scheme: 'standard',
      secret: PAYMENTS_SECRET,
      payload: { type: 'payment.succeeded', data: { paymentId: 'pay_1', orderId: order.id, amount: order.total } },
    });
    await request(app.getHttpServer()).post('/webhooks/payments').set(paid.headers).send(paid.body).expect(200);
    const shipped = shipment(order.id);
    await request(app.getHttpServer()).post('/webhooks/carrier').set(shipped.headers).send(shipped.body).expect(200);
    expect(transport.sent).toEqual([]); // nothing until the outbox relays the commit

    expect(await deliver()).toMatchObject({ delivered: 1 });

    const sent = transport.single({ type: 'order.shipped', endpointId: endpoint.id });
    expect(sent.data).toEqual({ orderId: order.id, trackingNumber: 'TRK-1' });
    expect(sent.isSignedWith(endpoint.secret)).toBe(true);
  });

  it('processes a redelivered shipment webhook once', async () => {
    const [order] = await db.select().from(schema.orders);
    const shipped = shipment(order!.id);
    await request(app.getHttpServer()).post('/webhooks/carrier').set(shipped.headers).send(shipped.body).expect(200, '');
    expect(await deliver()).toMatchObject({ claimed: 0 });
    expect(transport.sent).toHaveLength(1);
  });

  it('refuses a webhook whose body was altered', async () => {
    const shipped = shipment('order-x', 'evt_2');
    await request(app.getHttpServer())
      .post('/webhooks/carrier')
      .set(shipped.headers)
      .send(shipped.body.replace('TRK-1', 'TRK-2'))
      .expect(401);
    expect(await deliver()).toMatchObject({ claimed: 0 });
  });
});
```

- Outbox، هر دو Store، Migrationها، Fan-out، امضا کردن و اعتبارسنجی واقعی هستند. تنها شبکه جایگزین شده است: `InMemoryWebhookTransport` با 200 پاسخ می‌دهد و هر Request را نگه می‌دارد، و `respondWith(503)` یا یک تابع، شریکی را شبیه‌سازی می‌کند که از دسترس خارج، کند یا سخت‌گیر است.
- `deliver()` کل Pipeline پس از Commit است: `relay.runOnce()` پیام‌های Commit شده را منتشر می‌کند (Fan-out، Deliveryها را می‌سازد)، و `worker.runOnce()` یک Batch را Claim کرده و ارسال می‌کند.
- `SentWebhook.isSignedWith(secret)` امضای `v1` را با Secret یک Endpoint بررسی می‌کند و `data` همان `data` درون Body است؛ بنابراین Test دقیقاً روی همان چیزی Assert می‌کند که شریک اعتبارسنجی کرده و می‌خواند.
- `signWebhook()` همان Body و Headerهایی را تولید می‌کند که ارائه‌دهندهٔ پرداخت، Stripe یا GitHub ارسال می‌کردند. برای ارسال مجدد از همان `id` دوباره استفاده کنید، برای تست Tolerance مقدار `timestamp` را جابه‌جا کنید و برای یک Request دست‌کاری‌شده یک بایت از Body را تغییر دهید.
- برای رفتارهایی که به زمان وابسته‌اند، مانند Backoff، Leaseها و هم‌پوشانی چرخش، `Date.now()` را با `vi.spyOn(Date, 'now')` جلو ببرید. Worker و Storeها زمان را از آن می‌گیرند و Timerهای واقعی برای Socketها به کار خود ادامه می‌دهند.
- فایل `tutorial.e2e-spec.ts` این مثال تمام بخش‌های این صفحه را روی HTTP واقعی، روی PGlite و روی یک Server PostgreSQL اجرا می‌کند: API از طریق Transport پیش‌فرض به گیرندهٔ شریک تحویل می‌دهد، همراه با قطعی، Replay، ارسال‌های مجدد و چرخش. فایل `zod.e2e-spec.ts` همان برنامه را با نسخه‌های Zod مربوط به DTOها و `StandardSchemaValidationPipe` بالا می‌آورد. Testهای Store آن، Storeها را از طریق Drizzle روی PGlite، PostgreSQL و MySQL، و از طریق TypeORM روی PostgreSQL اجرا می‌کنند: مجموعه‌های Contract، یک Dispatch که همراه با سفارش Commit و Rollback می‌شود، و Schemaها در محیط Production.

برای اطلاعات بیشتر دربارهٔ راه‌اندازی تست‌ها، بخش [تست‌های End-to-end](/fundamentals/testing#end-to-end-testing) را ببینید.

#### تضمین‌های تحویل

Webhookهای خروجی **دست‌کم یک بار** تحویل داده می‌شوند؛ گیرنده بر اساس `webhook-id` از پردازش مجدد آن‌ها جلوگیری می‌کند.

| وضعیت | نتیجه |
| --- | --- |
| Transaction سفارش Rollback شود | پیام هرگز وجود نداشته و چیزی ارسال نمی‌شود |
| Transaction سفارش Commit شود | یک Delivery به‌ازای هر Endpoint مشترک‌شدهٔ آن Tenant، که در نهایت تحویل داده می‌شود یا همراه با Log تلاش‌هایش شکست می‌خورد |
| Outbox پیام را دوباره تحویل دهد (یک Relay پس از Fan-out متوقف شده باشد) | Fan-out به‌صورت Idempotent عمل می‌کند: یک Delivery به‌ازای هر پیام و Endpoint |
| Endpoint پس از پیام ساخته شده باشد یا غیرفعال باشد | آن را دریافت نمی‌کند و Replay نیز آن را برنمی‌گرداند |
| یک Worker پس از Claim کردن متوقف شود | پس از انقضای Lease (`worker.lease`، 1 دقیقه) توسط Worker دیگری ارسال می‌شود |
| یک Worker پس از ارسال و پیش از ثبت متوقف شود | Webhook در مجموع **دو بار ارسال می‌شود**، بار دوم پس از انقضای Lease و با همان `webhook-id` |
| دو Worker، یک Delivery مشترک | Claim برای مدت Lease انحصاری است و هر نوشتن بعدی با آن Fence می‌شود |
| شریک با 2xx پاسخ دهد | تحویل داده شده است |
| پاسخ دیگری بدهد یا اصلاً پاسخ ندهد | با Backoff دوباره تلاش می‌شود، `Retry-After` رعایت می‌شود؛ کدهای 429، 502، 503 و 504 سرعت ارسال به Endpoint را کنترل می‌کنند |
| با 410 Gone پاسخ دهد | شکست می‌خورد (`rejected`) و Endpoint غیرفعال می‌شود (`gone`) |
| تمام تلاش‌ها به مدت `disableEndpointAfter` شکست بخورند | Endpoint یک بار غیرفعال می‌شود (`failing`) |
| شریک درخواست Replay بدهد | یک دور جدید با همان `webhook-id`، بنابراین Inbox آن را نادیده می‌گیرد |

تحویل‌ها **ترتیب تضمینی ندارند**. یک Worker تحویل‌های یک Endpoint را یکی‌یکی و از عقب‌افتاده‌ترین مورد ارسال می‌کند، اما یک تلاش ناموفق منتظر Backoff خود می‌ماند درحالی‌که پیام‌های بعدی ارسال می‌شوند، چند Worker هم‌زمان به یک Endpoint ارسال می‌کنند و یک Replay پیامی قدیمی را همین حالا می‌فرستد. دو به‌روزرسانی از یک سفارش می‌توانند به هر ترتیبی به شریک برسند. گیرنده‌ها مانند موارد تکراری با آن برخورد می‌کنند: `timestamp` درون Body زمان Dispatch شدن پیام است (`webhook-timestamp` زمان امضا شدن این تلاش است)، بنابراین یک Handler می‌تواند Event قدیمی‌تر از وضعیتی را که از پیش دارد نادیده بگیرد یا Webhook را به‌عنوان یک Signal در نظر بگیرد و وضعیت فعلی را از API بخواند.

Webhookهای ورودی با Inbox پیش‌فرض **در حالت عادی یک بار به‌ازای هر شناسهٔ Webhook و گیرنده** Handler خود را اجرا می‌کنند (پس از توقف ناگهانی میان Handler و نوشتن Inbox، یا هنگام رقابت دو نسخه روی دو نمونه دوباره اجرا می‌شوند) و کار درون `processInTransaction()` آن‌ها **دقیقاً یک بار** انجام می‌شود.

#### چک‌لیست Production

- Endpointها و Deliveryها را در پایگاه‌دادهٔ برنامهٔ خود و روی یک Server پایگاه‌داده نگه دارید: `PostgresWebhookStore` یا `MySqlWebhookStore` و Outbox Store را در کنار آن ثبت کنید ([نگهداری Webhookها در پایگاه‌داده](/http/webhooks#نگهداری-webhookها-در-پایگاهداده)). Guard محیط Production اجازهٔ شروع در حافظه را نمی‌دهد؛ گزینهٔ `allowInMemoryStorage` برای Processهایی است که از دست رفتن Deliveryهای در انتظار آن‌ها برایتان قابل قبول است.
- Migrationهای هر دو Store را پیش از شروع نسخهٔ جدید، با `npx @nestjs/webhooks migrate` و `npx @nestjs/outbox migrate` یا ابزار Migration خودتان اعمال کنید و آن‌ها را در CI با `status` بررسی کنید. با `NODE_ENV=production`، Storeها هنگام راه‌اندازی Migration انجام نمی‌دهند و Schema عقب‌مانده باعث شکست راه‌اندازی می‌شود.
- در PostgreSQL، سطح Isolation پیش‌فرض پایگاه‌داده را روی READ COMMITTED نگه دارید: Storeها سطح سخت‌گیرانه‌تر را رد می‌کنند. در MySQL، هنگامی که MySQL یک Deadlock را در Transaction شما می‌شکند (خطای 1213)، Transaction را دوباره اجرا کنید: آن Transaction همراه با پیام‌هایی که Dispatch کرده و Webhookهایی که ثبت کرده Rollback شده است.
- گزینه‌های `delivery.allowHttp` و `delivery.allowPrivateNetworks` را خاموش بگذارید. URL شریک ورودی غیرقابل‌اعتماد است و خود Transport آن را Resolve کرده و نشانی بررسی‌شده را Pin می‌کند. برای تنها بازهٔ خصوصی که واقعاً به آن تحویل می‌دهید از `allowedAddresses` استفاده کنید و روی Eventهای `destination-blocked` هشدار تنظیم کنید: مشتری که Webhook خود را به Service مربوط به Metadata شما نشانه گرفته ارزش بررسی دارد.
- Worker را تنها در چند نمونه (`WEBHOOKS_WORKER`) اجرا کنید، نه در تمام Podهای API: هر Claim یک Transaction کوتاه است و Leaseها مانع ارسال دوگانهٔ یک Delivery می‌شوند.
- روی `lagMs` و `failed` از `deliveries.stats()` و روی `endpoint-disabled` هشدار تنظیم کنید: از طریق ایمیل به شریک اطلاع دهید که Endpoint او خاموش شده و دلیل آن چیست.
- Payloadها را نسخه‌بندی کنید. یک شریک Handler خود را سال‌ها نگه می‌دارد و `retry()` دقیقاً همان Body را که Dispatch شده بود دوباره ارسال می‌کند. به `data` یک نوع، Field جدید اضافه کنید، اما هرگز Field موجود را تغییر نام ندهید یا حذف نکنید. برای یک تغییر ناسازگار، نوع جدیدی مانند `order.shipped.v2` را به `eventTypes` اضافه کنید و تا زمانی که شرکا اشتراک خود را منتقل کنند هر دو را در یک Transaction Dispatch کنید (`dispatch()` آرایه نیز می‌پذیرد)؛ هر Endpoint مشترک‌شده روی `*` هر دو را می‌گیرد. سپس Dispatch کردن نوع قدیمی را متوقف کنید. Replay پیام‌های قدیمی‌تر تا زمان پاک‌سازی Log همچنان شکل قدیمی را دارند.
- Log تحویل و قابلیت Replay را در اختیار شرکا بگذارید. این کار پیش از آنکه درخواست پشتیبانی ثبت کنند به پرسش «آیا آن را ارسال کردید؟» پاسخ می‌دهد.
- هنگام تعویض Secretها دورهٔ هم‌پوشانی را رعایت کنید. هرگز از `overlap: 0` استفاده نکنید، مگر در صورت نشت Secret. با `WEBHOOKS_ENCRYPTION_KEYS`، Secretها را هنگام ذخیره‌سازی رمزگذاری کنید. کلیدها را در یک Secret Manager نگه دارید.
- Log را پاک‌سازی کنید. `deliveries.prune('30d')` را از یک [Cron Job](/application/task-scheduling#cron-jobهای-declarative) اجرا کنید؛ هیچ بخشی آن را به‌صورت خودکار برای شما زمان‌بندی نمی‌کند.
- برای Webhookهای ورودی، `rawBody: true` را فعال نگه دارید و Secretهای گیرنده‌ها را در متغیرهای محیطی نگه دارید. هنگام چرخش Secret توسط یک ارائه‌دهنده، هم Secret قدیمی و هم جدید را فهرست کنید.
- Handlerهای ارائه‌دهندگان را کوتاه و به‌خودی‌خود Idempotent (مثلاً یک بررسی وضعیت درون Transaction) نگه دارید، حتی با وجود `processInTransaction()`: Inbox در برابر ارسال مجدد محافظت می‌کند و آن بررسی در برابر ارائه‌دهنده‌ای که برای یک واقعهٔ واحد دو Event متفاوت می‌فرستد.
- هنگام پاک‌سازی Inbox با `OutboxInbox.prune()`، مدت نگهداری شناسه‌ها را طولانی‌تر از دورهٔ تلاش مجدد همهٔ ارائه‌دهندگان در نظر بگیرید (Stripe سه روز تلاش مجدد می‌کند، GitHub اصلاً تلاش مجدد نمی‌کند). برای GitHub، این بازه همچنین تعیین می‌کند تا چه زمانی می‌توان تکراری بودن یک Request را بر اساس Body آن تشخیص داد ([سایر فرستنده‌ها](/http/webhooks#سایر-فرستندهها)).
- متد `app.enableShutdownHooks()` را فراخوانی کنید تا هنگام Deploy، تلاش‌های در حال اجرا تمام شوند و بقیه آزاد شوند.
- برای یک Store سفارشی، مجموعه‌های Contract را با `concurrent: true` در CI و در برابر همان نسخهٔ پایگاه‌داده‌ای که در Production دارید اجرا کنید.

#### قرارداد Store

`PostgresWebhookStore` و `MySqlWebhookStore` هر دو قرارداد پکیج یعنی `WebhookEndpointStore` و `WebhookDeliveryStore` را پیاده‌سازی می‌کنند. برای پایگاه‌داده‌ای دیگر، آن‌ها را در یک Provider سفارشی پیاده‌سازی کنید. JSDoc هر متد در این دو Interface قواعد آن و Race Conditionهایی را که از آن‌ها جلوگیری می‌کند بیان کرده است.

**ثبت کردن.** Store یک Provider معمولی از نوع Singleton است که در سازندهٔ خود متد `registerSource()` را روی `WebhooksStorage` تزریق‌پذیر فراخوانی می‌کند و قراردادهایی را که پیاده‌سازی کرده نام می‌برد: `endpoints`، `deliveries` یا هر دو از یک کلاس. Registry بلافاصله ساختار را بررسی می‌کند، ثبت دوم را مگر با ارسال `replace: true` رد می‌کند و هنگام مقداردهی اولیهٔ `WebhooksModule` قفل می‌شود و نام Store مورد استفاده را Log می‌کند. اگر چیزی ثبت نشود، Module از `InMemoryWebhookStore` استفاده می‌کند که با راه‌اندازی مجدد، Endpointها و Deliveryهای در انتظار را از دست می‌دهد و نمی‌تواند آن‌ها را میان نمونه‌ها به اشتراک بگذارد. در حالت `NODE_ENV=production`، راه‌اندازی با خطا متوقف می‌شود، مگر اینکه با تنظیم `allowInMemoryStorage: true` این وضعیت را مجاز کنید.

**بدون Transaction Handle.** برخلاف `add()` در Outbox، هیچ متدی در اینجا Transaction شما را دریافت نمی‌کند: Outbox پیام را از Transaction شما خارج می‌کند و Webhook Store روی اتصال‌های اختصاصی خودش اجرا می‌شود.

**متد‌ها.** متدهایی که Atomic علامت‌گذاری شده‌اند، یک دستور شرطی واحد یا یک Transaction واحد با Row Lock هستند، نه خواندن و سپس نوشتن؛ مجموعه‌های Contract دقیقاً روی همین‌ها رقابت ایجاد می‌کنند.

| متد | وظیفه | Atomic |
| --- | --- | --- |
| `createEndpoint`، `getEndpoint`، `listEndpoints`، `updateEndpoint`، `deleteEndpoint` | چرخهٔ حیات یک Endpoint؛ `list` جدیدترین را ابتدا می‌آورد، بر اساس Tenant | خیر |
| `findSubscribedEndpoints(tenant, type)` | Endpointهای فعال دقیقاً همین Tenant که در این نوع (یا `*`) مشترک‌اند: Query مربوط به Fan-out | خیر، اما مجموعهٔ تست بررسی می‌کند که این متد هرگز Endpoint متعلق به Tenant دیگری را برنگرداند |
| `addEndpointSecret(id, secret, expireOthersAt, now)` | چرخش: Secret جدید در ابتدا، بقیه دارای زمان انقضا | بله: ردیف قفل می‌شود، بنابراین دو چرخش هم‌زمان هر دو اعمال می‌شوند |
| `recordEndpointFailure(id, failure)` | در اولین شکست `failingSince` را تنظیم می‌کند؛ پس از شکست به مدت کافی Endpoint را غیرفعال می‌کند و یک بار آن را اعلام می‌کند | بله: ردیف قفل می‌شود |
| `recordEndpointSuccess(id)` | مقدار `failingSince` را پاک می‌کند | خیر |
| `createDeliveries(message, deliveries)` | Fan-out: درج پیام اگر وجود نداشته باشد، و درج هر Delivery اگر جفت `(messageId, endpointId)` آن وجود نداشته باشد | بله: کلید یکتا روی این جفت، مانند `ON CONFLICT DO NOTHING` در PostgreSQL |
| `claimDeliveries(request)` | تحویل‌های سررسیدشده را از عقب‌افتاده‌ترین مورد به‌همراه پیامشان Lease می‌کند | بله: `FOR UPDATE SKIP LOCKED` و سپس Lease |
| `recordDeliveryAttempt(id, owner, update)` | نتیجهٔ تلاش و ردیف Log را ثبت می‌کند، در صورتی که `owner` همچنان دارندهٔ Lease باشد | بله: با دارندهٔ Lease Fence می‌شود |
| `releaseDeliveries(ids, owner, nextAttemptAt)` | Leaseها را پس می‌دهد و در صورت درخواست به تعویق می‌اندازد | بله: Fence می‌شود |
| `getDelivery`، `getMessage`، `listDeliveries`، `listDeliveryAttempts`، `deliveryStats` | عملیات خواندن؛ `list` جدیدترین را ابتدا می‌آورد، بر اساس Tenant، Endpoint، پیام، وضعیت و نوع | خیر |
| `retryDeliveries(filter, now)` | یک دور جدید برای موارد منطبق که Lease نشده‌اند | بله: یک `UPDATE` با شرط Lease در `WHERE` آن |
| `pruneDeliveries(before)` | تحویل‌های پایان‌یافتهٔ قدیمی‌تر از `before`، Logهای آن‌ها و پیام‌های بدون Delivery باقی‌مانده | خیر، اما هرگز یک Delivery در انتظار را حذف نمی‌کند |

**آن را تست کنید** با `webhookEndpointStoreContract()` و `webhookDeliveryStoreContract()` از `@nestjs/webhooks/testing`. هر مورد تست از تابعی که ارسال می‌کنید یک Store روی جدول‌های خالی دریافت می‌کند. تست‌های این آموزش هر دو مجموعه را روی `PostgresWebhookStore` از طریق Drizzle اجرا می‌کنند، همان‌گونه که شما روی Store خودتان اجرا می‌کنید:

```typescript
@@filename(test/drizzle-webhook.store.e2e-spec)
/** A store on emptied tables, built the way Nest builds it: with the database and a registry. */
async function freshStore(db: Database) {
  await db.execute(sql.raw(`TRUNCATE ${STORE_TABLES.join(', ')} RESTART IDENTITY`));
  return { store: new PostgresWebhookStore({ executor: fromDrizzle(db) }, new WebhooksStorage()) };
}

// ...

// The concurrency cases run too; with one connection, PGlite runs them one statement at a time.
describe('the endpoint contract', () => {
  for (const c of webhookEndpointStoreContract(() => freshStore(db), { concurrent: true })) {
    it(c.name, c.run);
  }
});
describe('the delivery contract', () => {
  for (const c of webhookDeliveryStoreContract(() => freshStore(db), { concurrent: true })) {
    it(c.name, c.run);
  }
});
```

با `concurrent: true`، این مجموعه‌ها چرخش‌ها و شکست‌ها را روی یک Endpoint، Workerهای در حال Claim هم‌زمان، Fan-out یک پیام، یک Worker قدیمی در برابر Takeover، و یک تلاش مجدد در برابر Claim را به رقابت می‌گذارند. روی PGlite با یک اتصال، به‌صورت ترتیبی با موفقیت اجرا می‌شوند: آن‌ها را روی یک Server واقعی نیز، از طریق Pool متشکل از چندین اتصال اجرا کنید، جایی که Store بدون قفل‌های درست شکست می‌خورد. تست‌های خود پکیج این مجموعه‌ها را روی یک Store دست‌نویس با Drizzle اجرا می‌کنند تا ثابت شود Store نوشته‌شده مطابق Interfaceها آن‌ها را با موفقیت پشت سر می‌گذارد.

#### مرجع

##### گزینه‌های Module

`WebhooksModule.forRoot()` گزینه‌های زیر را می‌پذیرد. `forRootAsync()` گزینه‌های `outgoing`، `transport` (به‌صورت کلاس)، `imports` و `isGlobal` را در سطح بالا، کنار `useFactory`، `useClass` یا `useExisting` می‌پذیرد و Factory بقیه را برمی‌گرداند. بخش [ثبت Moduleها](/http/webhooks#ثبت-moduleها) را ببینید.

| گزینه | پیش‌فرض | توضیح |
| --- | --- | --- |
| `eventTypes` | هر نوعی | انواع پیام‌هایی که این برنامه ارسال می‌کند. `dispatch()` و Endpointهای جدید تنها این موارد را می‌پذیرند (Endpointها `*` را نیز می‌پذیرند). |
| `retry` | 10 تلاش | شامل `attempts` (با احتساب تلاش اول)، `backoff` و `retryIf(error, attempt, delivery)`. یک عدد مقدار `attempts` را تنظیم می‌کند و `false` به معنای تنها یک تلاش است. |
| `retry.backoff` | توضیحات را ببینید | شامل `delay` (`'5s'`)، `factor` (4)، `maxDelay` (`'1d'` که سقف `Retry-After` نیز هست)، `jitter`: مقادیر `'equal'`، `'full'` یا `'none'` (پیش‌فرض `'equal'`). یا تابعی از شمارهٔ تلاش، خطا و Delivery که یک مدت‌زمان برمی‌گرداند. |
| `disableEndpointAfter` | `'5d'` | هر Endpoint را که به این مدت در تمام تلاش‌ها بدون هیچ موفقیتی شکست خورده غیرفعال می‌کند. مقدار `false` هیچ Endpoint را غیرفعال نمی‌کند. |
| `secretRotationOverlap` | `'24h'` | مدت‌زمانی که یک Secret قدیمی پس از چرخش در کنار Secret جدید به امضا ادامه می‌دهد. |
| `delivery.timeout` | `'15s'` | یک تلاش: DNS، اتصال، TLS، Request و Response. کوتاه‌تر از `worker.lease`. |
| `delivery.allowHttp` | `false` | نشانی‌های `http://` را برای Endpoint می‌پذیرد. برای محیط توسعه. |
| `delivery.allowPrivateNetworks` | `false` | تحویل به بازه‌های Loopback، خصوصی، Shared-Address و Unique-Local را مجاز می‌کند. برای محیط توسعه. نشانی‌های Link-Local و Metadata ابری همچنان مسدود می‌مانند. |
| `delivery.allowedAddresses` | هیچ | بازه‌های CIDR مانند `10.20.0.0/16` که در حالت عادی مسدود می‌شدند، اما تحویل به آن‌ها انجام می‌شود. |
| `delivery.maxResponseSize` | 4096 | تعداد بایت‌هایی از Body پاسخ که خوانده شده و در Log نگهداری می‌شود. |
| `delivery.userAgent` | `NestJS-Webhooks/1.0` | مقدار Header `User-Agent`. |
| `worker.enabled` | `true` | تحویل را در این Process انجام می‌دهد. در نمونه‌هایی که تنها Dispatch می‌کنند، روی `false` تنظیم کنید. |
| `worker.pollInterval` | `'1s'` | فاصلهٔ انتظار میان Pollها در حالت بی‌کاری. `notify()` بلافاصله Poll می‌کند. |
| `worker.batchSize` | 50 | تعداد Deliveryهایی که در هر Poll Claim می‌شوند. |
| `worker.concurrency` | 10 | تعداد Endpointهایی که به‌طور هم‌زمان به آن‌ها تحویل انجام می‌شود. تحویل‌های یک Endpoint به‌صورت یکی‌یکی ارسال می‌شوند. |
| `worker.lease` | `'1m'` | مدت‌زمان انحصاری بودن یک Claim. طولانی‌تر از `delivery.timeout`. |
| `encryption` | خاموش | Secretهای Endpoint را هنگام ذخیره‌سازی رمزگذاری می‌کند. `keys` فهرستی از `Buffer`های 32 بایتی یا رشته‌های دست‌کم 32 کاراکتری است که جدیدترین کلید در ابتدای آن قرار دارد. برای رمزگذاری از کلید نخست و برای رمزگشایی از همهٔ کلیدها استفاده می‌شود. |
| `receivers` | هیچ | فرستندگانی که این برنامه Webhookهای آن‌ها را می‌پذیرد، بر اساس نامی که `@VerifyWebhook()` استفاده می‌کند (جدول بعدی را ببینید). |
| `transport` | `HttpWebhookTransport` | یک کلاس از نوع `WebhookTransport` در سطح بالا، یا یک نمونه از Factory ناهمزمان. |
| `allowInMemoryStorage` | `false` | به یک برنامهٔ Production اجازه می‌دهد بدون Storeهای ثبت‌شده شروع شود. |
| `outgoing` | `true` | فقط در سطح بالا. در یک Service که فقط Webhook دریافت می‌کند، روی `false` تنظیم کنید: بدون Endpoint، Delivery، Worker یا Store. |
| `imports` | هیچ | فقط در سطح بالا. Moduleهایی که Exportهایشان به کلاس Transport تزریق می‌شوند. |
| `isGlobal` | `true` | فقط در سطح بالا. Module را به‌صورت سراسری ثبت می‌کند. |

مدت‌زمان‌ها به میلی‌ثانیه یا رشته‌هایی مانند `'15s'`، `'24h'` یا `'5d'` هستند. Injection Token این گزینه‌ها `WEBHOOKS_MODULE_OPTIONS` است.

هر ورودی از `receivers` گزینه‌های زیر را می‌پذیرد (بخش‌های [دریافت Webhookهای ارائه‌دهندهٔ پرداخت](/http/webhooks#دریافت-webhookهای-ارائهدهندهٔ-پرداخت) و [دریافت Webhookهای مشابه Stripe از شرکت حمل‌ونقل](/http/webhooks#دریافت-webhookهای-مشابه-stripe-از-شرکت-حملونقل) را ببینید):

| گزینه | قابل اعمال برای | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `scheme` | همه | الزامی | `'standard'`، `'stripe'`، `'github'` یا نمونه‌ای از کلاسی که از `WebhookSignatureScheme` ارث می‌برد |
| `secret` | همه | الزامی | یک Secret یا آرایه‌ای از Secretها هنگام چرخش توسط فرستنده. همه امتحان می‌شوند. |
| `tolerance` | `standard`، `stripe`، سفارشی | `'5m'` | بیشترین فاصلهٔ قابل قبول میان Timestamp امضاشده و زمان فعلی، در هر دو جهت |
| `header` | `stripe` | `'stripe-signature'` | Header امضا، برای فرستندگانی که از طرح Stripe الگوبرداری کرده‌اند |
| `id` | `stripe`، `github` | `id` درون Payload؛ Header `X-GitHub-Delivery` که امضا نشده است (بخش [سایر فرستنده‌ها](/http/webhooks#سایر-فرستندهها) را ببینید) | تابعی از Payload و Headerها که شناسهٔ تشخیص موارد تکراری با حداکثر 255 کاراکتر را برمی‌گرداند |
| `dedupe` | همه | `true` | هر شناسهٔ Webhook را که این گیرنده پیش‌تر پردازش کرده نادیده می‌گیرد |
| `consumer` | همه | `webhooks:<name>` | نام Consumer در Inbox. آن را ثابت نگه دارید. حداکثر 255 کاراکتر (با احتساب مقدار پیش‌فرض): مقدار طولانی‌تر راه‌اندازی را با `TypeError` متوقف می‌کند |

##### Storeهای PostgreSQL و MySQL

`new PostgresWebhookStore(options, webhooksStorage)` از `@nestjs/webhooks/postgres` و `new MySqlWebhookStore(options, webhooksStorage)` از `@nestjs/webhooks/mysql` گزینه‌های زیر را می‌پذیرند. `PostgresOutboxStore` و `MySqlOutboxStore` مربوط به Outbox نیز همین گزینه‌ها را با مقدار پیش‌فرض `'nest_outbox'` برای `schema` می‌پذیرند:

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `executor` | الزامی | روش دسترسی Store به پایگاه‌داده: `fromDrizzle(db)`، `fromTypeOrm(dataSource)`، `fromPrisma(prisma, options)`، `fromKysely(db)` و همچنین `fromPg(pool)` در PostgreSQL یا `fromMysql2(pool)` در MySQL که از زیرمسیر خود Store Import می‌شوند: Executor گویش دیگر Compile نمی‌شود |
| `schema` | `'nest_webhooks'` | در PostgreSQL، نام Schema جدول‌های آن که نخستین Migration می‌سازد: حروف، ارقام و زیرخط، بدون شروع با رقم، حداکثر 63 کاراکتر. در MySQL، پیشوند جدول‌های آن در پایگاه‌دادهٔ اتصال (`nest_webhooks_endpoints`...): حروف کوچک، ارقام و زیرخط، بدون شروع با رقم، حداکثر 40 کاراکتر |
| `migrate` | `true`، مگر با `NODE_ENV=production` | اعمال Migrationهای در انتظار هنگام شروع برنامه. با `false`، تا زمانی که Schema عقب باشد راه‌اندازی با `WebhookSchemaError` شکست می‌خورد |

هر Executor، Client پایگاه‌دادهٔ شما و نوع اختصاصی شیء Transaction خود را می‌پذیرد که `dispatch()` و `processInTransaction()` سپس آن را دریافت می‌کنند:

| Executor | ورودی | شیء Transaction |
| --- | --- | --- |
| `fromDrizzle(db)` | یک پایگاه‌دادهٔ Drizzle: در PostgreSQL با هر Driver؛ در MySQL از `drizzle-orm/mysql2` | همان `tx` که `db.transaction()` به Callback خود می‌دهد |
| `fromTypeOrm(dataSource)` | یک `DataSource` با نوع `postgres` یا `mysql` | همان `EntityManager` که `dataSource.transaction()` به Callback خود می‌دهد، یا یک `QueryRunner` پس از `startTransaction()` |
| `fromPg(pool)` | یک `Pool` از node-postgres در PostgreSQL | یک Client از `pool.connect()` پس از `BEGIN` |
| `fromMysql2(pool)` | یک Pool از `mysql2/promise` در MySQL | یک اتصال از `pool.getConnection()` پس از `beginTransaction()` |
| `fromPrisma(prisma, options)` | یک Prisma Client از طریق Driver Adapter مانند `@prisma/adapter-pg` یا `@prisma/adapter-mariadb` در MySQL. گزینه‌های `maxWait` (پیش‌فرض `'10s'`) و `timeout` (پیش‌فرض `'1m'`) Transactionهای خود Storeها را محدود می‌کنند | همان Transaction Client که `prisma.$transaction()` به Callback خود می‌دهد |
| `fromKysely(db)` | یک نمونهٔ `Kysely` با گویش PostgreSQL یا MySQL | همان Transaction که `db.transaction().execute()` به Callback خود می‌دهد |

متد `migrate()` در Store بدون توجه به گزینهٔ `migrate`، Migrationهای در انتظار را بلافاصله اعمال می‌کند و با نسخه‌های اعمال‌شده Resolve می‌شود. `PostgresWebhookStore.migrationSql()` و `MySqlWebhookStore.migrationSql()` دستورات SQL خود را به‌همراه ثبت نسخه برمی‌گردانند. گزینه‌های آن‌ها عبارت‌اند از `schema`، نسخه‌های `from` (پیش‌فرض `0` برای یک پایگاه‌دادهٔ جدید) و `to` (پیش‌فرض: نسخه‌ای که پکیج به آن نیاز دارد)، و `statementBreakpoints` که `--> statement-breakpoint` مربوط به drizzle-kit را میان دستورات قرار می‌دهد. در PostgreSQL، از نسخهٔ 0، SQL با `CREATE SCHEMA IF NOT EXISTS` شروع می‌شود که به دسترسی CREATE روی پایگاه‌داده نیاز دارد: اگر Schema را از قبل برایتان ساخته‌اند، این دستور را از SQL کنار بگذارید. `MySqlWebhookStore.migrationStatements()` دستورات MySQL را هر کدام در یک رشتهٔ مجزا برمی‌گرداند تا به ترتیب و هر کدام یک بار اجرا شوند. `schemaVersion` نسخه‌ای است که پکیج به آن نیاز دارد. نسخهٔ خود Schema بالاترین نسخهٔ اعمال‌شده در جدول `migrations` آن است.

ابزار خط فرمان `npx @nestjs/webhooks` گزینهٔ `--url` (پیش‌فرض `DATABASE_URL`) را می‌پذیرد که Scheme آن Store را انتخاب می‌کند: `postgres://` یا `postgresql://` برای Schema مربوط به `PostgresWebhookStore`، و `mysql://` برای جدول‌های `MySqlWebhookStore`. همچنین `--schema` (پیش‌فرض `nest_webhooks`) را نیز می‌پذیرد. ابزار `npx @nestjs/outbox` همین کار را برای Storeهای Outbox انجام می‌دهد:

| دستور | وظیفه |
| --- | --- |
| `migrate` | Migrationهای در انتظار را همانند `migrate: true` هنگام راه‌اندازی اعمال می‌کند. به نصب بودن `pg` یا `mysql2` نیاز دارد |
| `status` | نسخهٔ Schema و نسخهٔ مورد نیاز پکیج را چاپ می‌کند و تا زمانی که Schema عقب باشد با کد 1 خارج می‌شود |
| `sql` | دستورات SQL خروجی `migrationSql()` را از `--from` تا `--to` بدون نیاز به پایگاه‌داده چاپ می‌کند: برای PostgreSQL یا با `--dialect mysql` برای MySQL. گزینهٔ `--statement-breakpoints` دستورات را برای drizzle-kit جدا می‌کند |

##### Serviceها و Decoratorها

- `Webhooks`: متد `dispatch(tx, message)` یک پیام یا آرایه‌ای از پیام‌ها با `type`، `data`، `tenant` و یک `id` اختیاری دریافت می‌کند و برای نوع ناشناخته، داده‌ای که JSON-serializable نباشد یا شناسهٔ نامعتبر یک `TypeError` پرتاب می‌کند. `notify()` Relay را همین حالا اجرا می‌کند.
- `WebhookEndpoints`: متد‌های `create(input)`، `list(query)`، `get(id, scope)`، `update(id, changes, scope)`، `delete(id, scope)`، `getSecret(id, scope)` و `rotateSecret(id, options)` که در آن `options` مقادیر `tenant`، `overlap` و `secret` را می‌پذیرد. `create()` نیز یک `secret` (یک `whsec_…` موجود برای استفاده به‌جای تولید مقدار جدید) می‌پذیرد. بخش [امکان اشتراک شرکا](/http/webhooks#امکان-اشتراک-شرکا) را ببینید.
- `WebhookDeliveries`: متد‌های `list(query)`، `get(id, scope)`، `retry(idOrFilter, scope)`، `stats()` و `prune(olderThan)`. بخش [تلاش مجدد، Log تحویل و Replay](/http/webhooks#تلاش-مجدد،-log-تحویل-و-replay) را ببینید.
- `WebhookWorker`: تحویل‌دهنده که هنگام بالا آمدن برنامه شروع به کار می‌کند، مگر اینکه `worker.enabled` برابر با `false` باشد. `start()`؛ `stop()` که Claim کردن را متوقف می‌کند، منتظر پایان تلاش‌های در حال اجرا می‌ماند و Deliveryهایی را که شروع نکرده آزاد می‌کند؛ `running`؛ `notify()` که به‌جای نوبت بعدی همین حالا Poll می‌کند؛ `runOnce()` که یک Batch را Claim و تحویل می‌دهد و با تعداد `claimed`، `delivered`، `retried`، `failed`، `released` و تعداد مواردی که Lease را از دست داده (`leaseLost`) Resolve می‌شود و با Worker متوقف‌شده نیز کار می‌کند، همان‌گونه که Testها آن را هدایت می‌کنند؛ و `stats()` که همانند `WebhookDeliveries.stats()` است.
- `WEBHOOKS_OUTBOX_TOPIC`: Topic مربوط به Outbox که پیام‌های Dispatch شده روی آن حرکت می‌کنند، یعنی `'nestjs.webhooks.message'`، به سمت Handler دارای `@OnOutboxMessage()` در پکیج (همان Fan-out). یک Outbox که `route` آن میان چند Transport انتخاب می‌کند، این Topic را به `local` می‌فرستد.
- `WebhookVerifier`: متد `verify(receiver, request)` یک Request را که از طریق یک Route HTTP نرسیده (مانند یک Request ذخیره‌شده در یک Queue) بر اساس `headers` و `rawBody` آن بررسی می‌کند.
- `@VerifyWebhook(receiver)` روی یک متد یا Controller Webhookها را اعتبارسنجی و از پردازش دوبارهٔ آن‌ها جلوگیری می‌کند. `@IncomingWebhook()` Webhook اعتبارسنجی‌شده را تزریق می‌کند: `receiver`، `id`، `timestamp`، `payload`، `rawBody` و `processInTransaction()`. `@WebhookPayload()` تنها Payload را تزریق می‌کند و مانند `@Body()` Pipe می‌پذیرد.

##### Transportها

Worker ارسال را از طریق Provider `WebhookTransport` انجام می‌دهد. پیاده‌سازی پیش‌فرض، یعنی `HttpWebhookTransport`، از روی گزینه‌های `delivery` ساخته می‌شود: یک `POST` به‌ازای هر تلاش روی `node:http` و `node:https`، Resolve کردن میزبان تنها یک بار و بررسی تمام نشانی‌هایی که به آن Resolve می‌شود، Pin کردن Socket به نشانی بررسی‌شده، دنبال نکردن Redirectها و استفاده نکردن از Proxy متغیرهای محیطی. سازندهٔ آن دو گزینه می‌پذیرد که `delivery` ندارد:

- `ca`: مراجع صدور گواهی برای اعتماد علاوه‌بر مراجع خود Node، برای Endpointهای پشت یک CA خصوصی. این موارد به Trust Store خود Node اضافه می‌شوند، بنابراین Endpointهای عمومی همچنان اعتبارسنجی می‌شوند.
- `lookup`: نام میزبان را به‌جای Resolver سیستم، به تمام نشانی‌های آن (هر کدام شامل `address` و `family` برابر 4 یا 6) Resolve می‌کند. تمام نشانی‌های بازگشتی آن همچنان بررسی می‌شوند و اتصال به اولین نشانی برقرار می‌شود.

برای استفاده از آن‌ها، یک نمونه را به‌عنوان `transport` با همان `allowHttp`، `allowPrivateNetworks` و `allowedAddresses` موجود در `delivery` ارسال کنید: `delivery` همچنان تعیین می‌کند `WebhookEndpoints` چه URLهایی را بپذیرد و Transport تعیین می‌کند به چه نشانی‌هایی متصل شود.

```typescript
WebhooksModule.forRoot({
  delivery: { allowedAddresses: ['10.20.0.0/16'] },
  transport: new HttpWebhookTransport({
    allowedAddresses: ['10.20.0.0/16'],
    ca: readFileSync('/etc/ssl/partners-ca.pem'),
  }),
}),
```

یک Transport سفارشی از `WebhookTransport` ارث‌بری می‌کند و `send(request, options)` را پیاده‌سازی می‌کند، که در آن `options` شامل `signal` تلاش و شمارهٔ `attempt` آن است. Request حامل `url`، `headers` امضاشده و `body`، و همچنین شناسه‌های Endpoint، Delivery و پیام است. Promise را با `statusCode`، `headers` و ابتدای `body` پاسخ، صرف‌نظر از وضعیت، Resolve کنید و تنها زمانی خطا پرتاب کنید که هیچ پاسخی نباشد؛ هنگامی که `signal` پس از `delivery.timeout` Abort شد متوقف شوید. خطاهای `NonRetryableWebhookError` و `WebhookDestinationBlockedError` باعث شکست Delivery بدون تلاش مجدد می‌شوند؛ در صورت بروز هر خطای دیگری، ارسال دوباره امتحان می‌شود. کلاس را به‌عنوان `transport` در سطح بالای `forRoot()` یا `forRootAsync()` ارسال کنید تا Nest آن را بسازد (`imports` برای Moduleهایی که وابستگی‌های کلاس را فراهم می‌کنند)، یا یک نمونه ارسال کنید. این کار Guard ضد SSRF را با هر کاری که خود Transport انجام می‌دهد جایگزین می‌کند: ارسال از طریق یک Egress Proxy که خودش این محافظت را اعمال می‌کند (مانند Smokescreen) یکی از دلایل نوشتن Transport سفارشی است؛ Wrap کردن `HttpWebhookTransport` آن Guard را حفظ می‌کند.

برای Testها، `InMemoryWebhookTransport` بدون استفاده از شبکه یا بررسی نشانی، Requestها را به‌جای ارسال ثبت می‌کند (بخش [تست‌نویسی](/http/webhooks#تستنویسی) را ببینید):

- `sent`: تمام Requestها از قدیمی‌ترین به جدیدترین، به‌صورت `SentWebhook`ها. متد `clear()` آن را خالی می‌کند.
- `respondWith(answer)`: نحوهٔ پاسخ‌دهی Endpoint از این لحظه به بعد، که تا پیش از آن 200 است. یک وضعیت (`503`)، یک پاسخ (`statusCode`، `headers` مانند `retry-after`، `body`)، یا تابعی از Request و شمارهٔ تلاش که یکی از این دو را برمی‌گرداند و برای شبیه‌سازی نبود پاسخ خطا پرتاب می‌کند.
- `filter(query)` و `single(query)`: Requestهای منطبق با `type`، `url` (رشته یا `RegExp`)، `endpointId` و `messageId`، یا تابعی از `SentWebhook`. متد `single()` مگر در صورتی که دقیقاً یک مورد منطبق باشد، با فهرست کردن موارد ارسال‌شده خطا پرتاب می‌کند.

یک `SentWebhook` دارای `request`، شمارهٔ `attempt` در دور خودش، `sentAt`، مقادیر `url`، `type`، `messageId`، `endpointId`، `deliveryId`، `headers` و `body` مربوط به Request، مقدار `data` (بخش `data` از Body به‌صورت تجزیه‌شده) و `isSignedWith(secret)` است که امضای `v1` را در برابر Secret یک Endpoint بررسی می‌کند.

##### Eventها

`WebhooksEvents.events$` تمام Eventها را منتشر می‌کند و هر کدام روی کانال Diagnostics با نام `nestjs:webhooks:<type>` نیز منتشر می‌شود.

| نوع | Type مربوط به Payload | Fieldها علاوه‌بر `type` |
| --- | --- | --- |
| `delivered` | `WebhooksDeliveredEvent` | `delivery`، `statusCode`، `attempt`، `durationMs` |
| `retry-scheduled` | `WebhooksRetryScheduledEvent` | `delivery`، `error`، `statusCode` (بدون پاسخ برابر `null`)، `attempt`، `delayMs` |
| `delivery-failed` | `WebhooksDeliveryFailedEvent` | `delivery`، `error`، `statusCode`، `attempt`، `reason` |
| `endpoint-disabled` | `WebhooksEndpointDisabledEvent` | `endpointId`، `tenant`، `reason` (`'failing'` یا `'gone'`) |
| `destination-blocked` | `WebhooksDestinationBlockedEvent` | `endpointId`، `tenant`، `reason`، `address` |
| `verification-failed` | `WebhooksVerificationFailedEvent` | `receiver`، `reason` |

مقدار `reason` یک Delivery شکست‌خورده می‌تواند `exhausted`، `rejected` (410 Gone، مقصد مسدودشده، `NonRetryableWebhookError` یا `retryIf`)، `endpoint-disabled` یا `endpoint-deleted` باشد. مقدار `reason` یک شکست اعتبارسنجی می‌تواند `missing-header`، `malformed-header` (شامل شناسهٔ Webhook طولانی‌تر از 255 کاراکتر نیز هست)، `invalid-signature`، `timestamp-out-of-tolerance` یا `invalid-payload` باشد. `WebhooksEvent` Union Type همهٔ Typeهای Payload است.

##### خطاها

تمام خطاها به‌جز `NonRetryableWebhookError` از `WebhooksError` ارث‌بری می‌کنند. مواردی که `status` دارند برای Exception Filter مربوط به API شرکا در نظر گرفته شده‌اند، مطابق بخش [امکان اشتراک شرکا](/http/webhooks#امکان-اشتراک-شرکا).

| خطا | Status | زمان پرتاب |
| --- | --- | --- |
| `InvalidWebhookEndpointError` | 400 | URL، انواع Event یا Secret یک Endpoint رد شده باشند. `field` نام مورد خطادار را مشخص می‌کند. |
| `WebhookEndpointNotFoundError` | 404 | Endpoint وجود ندارد یا متعلق به Tenant دیگری است |
| `WebhookDeliveryNotFoundError` | 404 | Delivery وجود ندارد یا متعلق به Tenant دیگری است |
| `WebhookVerificationError` | 401، یا 400 برای `invalid-payload` | `WebhookVerifier.verify()` یک Request را رد کند. دارای `receiver` و `reason` است. |
| `WebhookDestinationBlockedError` | ندارد | URL مربوط به Endpoint یک نشانی مسدودشده است یا به آن Resolve می‌شود. Delivery بدون تلاش مجدد شکست می‌خورد. |
| `WebhookResponseError` | ندارد | Endpoint پاسخی خارج از 2xx داده است. دارای `statusCode` و همچنین `retryAfterMs` از Header `Retry-After` است. |
| `WebhookDeliveryTimeoutError` | ندارد | در بازهٔ `delivery.timeout` پاسخی دریافت نشده است |
| `NonRetryableWebhookError` | ندارد | یک Transport سفارشی آن را برای شکست دادن Delivery بدون تلاش مجدد پرتاب می‌کند |
| `WebhookSchemaError` | ندارد | Schema یک Store درحالی‌که `migrate` خاموش است از Migrationهای پکیج عقب باشد، یا اعمال آن‌ها شکست خورده باشد (`cause`): راه‌اندازی و تمام فراخوانی‌ها تا رفع مشکل شکست می‌خورند. دارای `schema`، `version` و `requiredVersion` است. از `@nestjs/webhooks/postgres` و `@nestjs/webhooks/mysql` |

`@VerifyWebhook()` به یک Request ردشده با کد 401 (و برای Body امضاشده‌ای که JSON نباشد با 400) و پیامی عمومی پاسخ می‌دهد و دلیل آن به Event `verification-failed` می‌رود. یک Request که Body آن به‌صورت خام نگه داشته نشده باشد، اگر JSON یا فرم نباشد کد 415 دریافت می‌کند و در غیر این صورت کد 500 می‌گیرد و نبود `rawBody: true` را Log می‌کند.
