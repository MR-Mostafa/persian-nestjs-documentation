### Outbox

`@nestjs/outbox` رویدادها و پیام‌ها را به‌صورت قابل‌اعتماد منتشر می‌کند: هر رویداد یا پیام همراه با داده‌های شما در یک Transaction پایگاه‌داده ذخیره می‌شود. سپس Relay آن را ارسال می‌کند و در صورت شکست، دوباره تلاش می‌کند.

هنگامی که یک مشتری در یک فروشگاه آنلاین غذا و لوازم گربه سفارشی ثبت می‌کند، API سفارش‌ها سفارش را ذخیره می‌کند و آن را با یک رویداد `OrderPlaced` اعلام می‌کند. سه بخش به این رویداد واکنش نشان می‌دهند: یک ایمیل تأیید ارسال می‌شود، موجودی رزرو می‌شود و یک Service جداگانهٔ Analytics فروش را ثبت می‌کند.

ذخیرهٔ سفارش و انتشار رویداد دو عملیات نوشتن در دو سامانهٔ متفاوت‌اند و هیچ Transaction مشترکی هر دو را پوشش نمی‌دهد:

- **ابتدا ذخیره، سپس انتشار.** اگر بین این دو مرحله Process از کار بیفتد یا Broker در دسترس نباشد، سفارش وجود دارد اما `OrderPlaced` از دست می‌رود. مشتری هیچ ایمیلی دریافت نمی‌کند، موجودی رزرو نمی‌شود و Analytics فروش را کمتر از مقدار واقعی ثبت می‌کند.
- **ابتدا انتشار، سپس ذخیره.** اگر Insert شکست بخورد، از مشتری بابت سفارشی تشکر می‌شود که وجود ندارد.
- **تلاش مجدد برای انتشار در صورت بروز خطا.** اگر پس از ارسال موفق Timeout رخ دهد، به نظر می‌رسد ارسال ناموفق بوده است. در نتیجه، در تلاش بعدی پیام دوباره ارسال می‌شود و مشتری دو ایمیل دریافت می‌کند.

این همان مسئلهٔ Dual-Write است. `ClientProxy.emit()`، `EventEmitter2` و `EventBus` در CQRS همگی پیام‌ها را از حافظه منتشر می‌کنند، بنابراین همگی این مشکل را دارند.

یک Transactional Outbox با تبدیل رویداد به یک ردیف، این مشکل را برطرف می‌کند. `Outbox.add()` پیام را در جدول Outbox، در **همان Transaction پایگاه‌داده که سفارش در آن ثبت می‌شود**، درج می‌کند؛ بنابراین یا هر دو Commit می‌شوند یا هیچ‌کدام. سپس یک Relay پیام‌هایی را که Commit شده‌اند منتشر می‌کند. در صورت شکست، Relay با Backoff دوباره برای انتشار پیام تلاش می‌کند و پیام‌هایی را که انتشارشان هر بار با شکست مواجه می‌شود به جدول Dead-Letter منتقل می‌کند. تلاش‌های مجدد به این معنا است که یک Consumer ممکن است یک پیام را دو بار ببیند؛ بنابراین هر Consumer شناسهٔ پیام‌هایی را که پردازش کرده است در یک **Inbox** نگه می‌دارد و موارد تکراری را نادیده می‌گیرد.

در این آموزش، Outbox را روی PostgreSQL با Drizzle به API سفارش‌های فروشگاه اضافه می‌کنید:

- `POST /orders` سفارش و پیام‌های آن را در یک Transaction ذخیره می‌کند.
- دو Handler درون‌پردازشی ایمیل تأیید را می‌فرستند و موجودی را رزرو می‌کنند.
- یک Microservice جداگانهٔ Analytics با پایگاه‌دادهٔ اختصاصی خود، رویدادهای هر سفارش را به‌ترتیب از طریق TCP دریافت می‌کند.
- در صورت شکست، انتشار پیام تکرار می‌شود. یک Admin API کوچک هم امکان فهرست کردن پیام‌های Dead-Letter، بازگرداندن آن‌ها به صف و حذفشان را فراهم می‌کند.
- چند نمونه از API به‌صورت ایمن کار را میان خود تقسیم می‌کنند.

#### پیش‌نیازها

- PostgreSQL، به همراه [Drizzle ORM](https://orm.drizzle.team) روی Driver `pg` که از طریق [`@nestjs/drizzle`](/data/drizzle) ثبت شده است. پیام‌های Outbox همراه با ردیف‌های شما Commit می‌شوند، بنابراین در همان پایگاه‌داده‌ای ذخیره می‌شوند که سفارش‌ها در آن قرار دارند. عمر Server این پایگاه‌داده از عمر هر یک از نمونه‌های برنامه بیشتر است. از TypeORM، Prisma یا MySQL استفاده می‌کنید؟ آموزش را برای آشنایی با عملکرد برنامه دنبال کنید: بخش [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) پیاده‌سازی Store را با هر کدام از آن‌ها نشان می‌دهد.
- `@nestjs/microservices`، برای ارتباط TCP با Service مربوط به Analytics در بخش [انتشار به Microservice مربوط به Analytics](/reliability/outbox#انتشار-به-microservice-مربوط-به-analytics).

پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/outbox
```

برنامهٔ نمونه، یعنی API سفارش‌های فروشگاه آنلاین، محصولات و سفارش‌های خود را در دو جدول اختصاصی نگه می‌دارد که در بخش‌های بعدی داده‌ها را از آن‌ها می‌خوانید و در آن‌ها می‌نویسید. این‌ها داده‌های برنامهٔ نمونه هستند، نه چیزی که Outbox به آن نیاز داشته باشد: جدول‌های Outbox متعلق به Store آن هستند و خود Store آن‌ها را ایجاد می‌کند، همان‌طور که بخش [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) نشان می‌دهد.

`products` فهرست محصولات است و رزرو موجودی برای یک سفارش، واحدها را از `in_stock` به `reserved` منتقل می‌کند:

| ستون | نوع | نکات |
| --- | --- | --- |
| `id` | `text` | کلید اصلی، مانند `salmon-kibble-2kg` |
| `name` | `text` | نام نمایشی، مانند `Salmon kibble, 2 kg` |
| `price` | `integer` | به سنت |
| `in_stock` | `integer` | واحدهای موجود برای سفارش |
| `reserved` | `integer` | واحدهای رزروشده برای سفارش‌های ثبت‌شده. پیش‌فرض `0` |

`orders` سفارش‌هایی را نگه می‌دارد که `POST /orders` ذخیره می‌کند:

| ستون | نوع | نکات |
| --- | --- | --- |
| `id` | `text` | کلید اصلی |
| `user_id` | `text` | مشتری ثبت‌کنندهٔ سفارش |
| `items` | `jsonb` | ردیف‌های سفارش به‌صورت یک آرایهٔ JSON: مقدار `productId`، `quantity` و `price` واحد (به سنت) برای هر ردیف |
| `total` | `integer` | به سنت |
| `status` | `text` | `placed` یا `cancelled` |

هیچ ستونی در هیچ‌یک از این دو جدول Nullable نیست.

فهرست محصولات شامل دو کالا است: `salmon-kibble-2kg` با قیمت 2499 سنت و موجودی 10 عدد، و `clumping-litter-10l` با قیمت 1599 سنت و موجودی 1 عدد.

#### نگهداری پیام‌ها در پایگاه‌داده

نیازی نیست چیزی برای Outbox ایجاد کنید: نه جدولی، نه Entity و نه Model در Prisma. Store آن را ثبت کنید تا خود Store، Schema اختصاصی `nest_outbox` را بسازد و آن را Migrate کند: هنگام راه‌اندازی در محیط توسعه و Testها، و در محیط Production با `npx @nestjs/outbox migrate` یا با `migrationSql()` در Migrationهای خودتان.

Outbox پیام‌ها، Dead-Letterها و Inboxهای Consumerها را در همان پایگاه‌دادهٔ جدول‌های شما نگه می‌دارد، زیرا باید همراه با ردیف‌های شما Commit شوند. تا زمانی که Store برای آن‌ها ثبت نکنید، Outbox آن‌ها را در حافظه نگه می‌دارد: برای اجرای اولیه مناسب است، اما با راه‌اندازی مجدد، همهٔ پیام‌هایی که هنوز منتشر نشده‌اند از دست می‌روند. داده‌ها بین نمونه‌ها مشترک نیستند و هیچ‌یک از عملیات Outbox در Transactionهای شما انجام نمی‌شود.

> warning **هشدار** با `NODE_ENV=production` و بدون Store ثبت‌شده، راه‌اندازی با خطا متوقف می‌شود، مگر اینکه `allowInMemoryStorage: true` را تنظیم کرده باشید.

روی PostgreSQL، Store خود پکیج یعنی `PostgresOutboxStore` را از `@nestjs/outbox/postgres` ثبت کنید. این Store دستورهای SQL خود را از طریق همان Database Client موجود در برنامهٔ شما اجرا می‌کند تا بتواند به Transactionهای شما بپیوندد، و جدول‌های خود را در یک Schema اختصاصی نگه می‌دارد. این یک Provider عادی است که یک بار در Root Module کنار `OutboxModule` ثبت می‌شود: هر دو در سطح کل برنامه هستند و هر `outbox.add()` در هر Module از طریق آن انجام می‌شود. Root Module آن را با یک Factory می‌سازد که پایگاه‌دادهٔ Drizzle و Registry مربوط به `OutboxStorage` را تزریق می‌کند و Store خودش را در آن ثبت می‌کند:

```typescript
@@filename(app.module)
{
  // Messages and inbox records in your database, in a schema of their own (nest_outbox)
  provide: PostgresOutboxStore,
  inject: [getDrizzleToken(), OutboxStorage],
  useFactory: (db: Database, outboxStorage: OutboxStorage) =>
    new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
},
```

`fromDrizzle(db)` همان **Executor** این Store است: دستورهای Store را از طریق پایگاه‌دادهٔ Drizzle شما با هر Driver (مانند `pg` یا PGlite) اجرا می‌کند. `fromPg(pool)`، `fromTypeOrm(dataSource)`، `fromPrisma(prisma)` و `fromKysely(db)` همین کار را برای node-postgres Pool، TypeORM، Prisma و Kysely انجام می‌دهند. هنگام راه‌اندازی، Module خط `OutboxStorage: PostgresOutboxStore` را Log می‌کند.

**Schema.** Store جدول‌های خود را در یک Schema اختصاصی به نام `nest_outbox` نگه می‌دارد (گزینهٔ `schema` نام دیگری تعیین می‌کند). در MySQL که Schema ندارد، این‌ها جدول‌هایی در پایگاه‌دادهٔ اتصال هستند که نام Schema پیشوند آن‌ها است: `nest_outbox_messages` و مانند آن.

| جدول | محتوای جدول |
| --- | --- |
| `nest_outbox.messages` | هر پیام از زمان `add()` تا زمانی که منتشر یا Dead-Letter شود، همراه با تعداد تلاش‌ها و Lease آن |
| `nest_outbox.dead_letters` | پیام‌های ناموفق، همراه با دلیل و خطای هر تلاش |
| `nest_outbox.inbox` | شناسه‌های پیام‌هایی که هر Consumer پردازش کرده است |
| `nest_outbox.migrations` | نسخه‌های اعمال‌شدهٔ Schema مربوط به Store |

این جدول‌ها متعلق به Store هستند: Migrationهای شما آن‌ها را نمی‌سازند، Schema مربوط به ORM شما آن‌ها را تعریف نمی‌کند و جدول‌های شما نمی‌توانند با آن‌ها تداخل داشته باشند. drizzle-kit و Prisma Migrate به‌صورت پیش‌فرض روی Schema `public` کار می‌کنند و TypeORM روی جدول‌های Entityهای خود؛ بنابراین ابزارهای آن‌ها کاری به `nest_outbox` ندارند.

**Migrationها.** پکیج این Schema را به‌صورت Migrationهای نسخه‌بندی‌شده ارائه می‌دهد و خود Store آن‌ها را اعمال می‌کند. با گزینهٔ `migrate`، هنگام شروع برنامه و پیش از اجرای Relay، Migrationهایی را که هنوز روی Schema اجرا نشده‌اند در یک Transaction دارای Advisory Lock اعمال می‌کند: از میان چند نمونه‌ای که هم‌زمان راه‌اندازی می‌شوند، یکی Migrationها را اجرا می‌کند و برای بقیه کاری باقی نمی‌ماند. مقدار `migrate` به‌صورت پیش‌فرض `true` است، به‌جز در حالت `NODE_ENV=production`. بنابراین در محیط توسعه و در Testها، Store در نخستین اجرا Schema خود را می‌سازد و Migrationهای شما تنها جدول‌های خودتان (در اینجا `products` و `orders`) را ایجاد می‌کنند.

در محیط Production، پیش از شروع نسخهٔ جدید برنامه، Migrationها را همان‌طور که Migrationهای خودتان را اعمال می‌کنید اجرا کنید تا هیچ نمونه‌ای هنگام بالا آمدن Schema را تغییر ندهد: در میانهٔ یک Rolling Deploy چنین کاری جدول‌های پرکار را قفل می‌کند و یک کاربر پایگاه‌داده با کمترین سطح دسترسی نیز اصلاً مجاز به این کار نیست. خط فرمان پکیج این کار را در مرحلهٔ Deploy شما در کنار `npx drizzle-kit migrate` انجام می‌دهد. این ابزار آدرس پایگاه‌داده را از `DATABASE_URL` یا `--url` می‌خواند و به نصب بودن `pg` نیاز دارد:

```bash
$ npx @nestjs/outbox status
Schema "nest_outbox" is at version 0; this version of @nestjs/outbox needs version 1.
$ npx @nestjs/outbox migrate
Migrated schema "nest_outbox" to version 1 (applied 1).
```

دستور `status` تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد با کد 1 خارج می‌شود و به همین دلیل برای بررسی در CI مناسب است. اگر می‌خواهید Migrationها را با ابزار Migration خودتان اعمال کنید، SQL آن‌ها را از `npx @nestjs/outbox sql` یا در کد از `PostgresOutboxStore.migrationSql()` بگیرید: دستورهای هر Migration، یکی در هر پاراگراف، همراه با دستورهای ثبت نسخه. آن‌ها را در یک Transaction اجرا کنید، همان‌طور که Migratorهای TypeORM و Drizzle انجام می‌دهند. در TypeORM، این یک Migration اختصاصی در کنار Migrationهایی است که برای Entityهای شما تولید می‌شود:

```typescript
@@filename(typeorm/migrations/1790801276314-OutboxStore)
import { PostgresOutboxStore } from '@nestjs/outbox/postgres';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OutboxStore1790801276314 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(PostgresOutboxStore.migrationSql());
  }

  // The store's migrations only ever add tables, columns and indexes: it has no down migrations.
  async down(): Promise<void> {}
}
```

با drizzle-kit، یک Migration سفارشی بسازید و فایل ایجادشده را با SQL پر کنید، همراه با یک خط `--> statement-breakpoint` میان دستورها: آنگاه Migrator مربوط به Drizzle آن‌ها را یکی‌یکی اجرا می‌کند؛ کاری که PGlite به آن نیاز دارد. در کد، `migrationSql()` با `statementBreakpoints: true` همین خروجی را برمی‌گرداند.

```bash
$ npx drizzle-kit generate --custom --name=outbox
$ npx @nestjs/outbox sql --statement-breakpoints > drizzle/20261103120000_outbox/migration.sql
```

در MySQL، `MySqlOutboxStore.migrationStatements()` هر دستور را در رشته‌ای جداگانه برمی‌گرداند و Migration در TypeORM در هر فراخوانی یک دستور اجرا می‌کند:

```typescript
@@filename(typeorm/mysql-migrations/1790801276314-OutboxStore)
for (const statement of MySqlOutboxStore.migrationStatements()) {
  await queryRunner.query(statement);
}
```

وقتی `migrate` خاموش باشد، اگر Schema یک Store به‌روز نباشد، راه‌اندازی با `OutboxSchemaError` (که این سه روش را نام می‌برد) شکست می‌خورد و تمام فراخوانی‌ها نیز به همین شکل شکست می‌خورند تا زمانی که Schema به‌روز شود؛ Store این به‌روزرسانی را بدون نیاز به راه‌اندازی مجدد متوجه می‌شود. Migrationها تنها جدول، ستون و Index اضافه می‌کنند، بنابراین در طول یک Rolling Deploy نسخهٔ قبلی برنامه همچنان روی Schema جدید اجرا می‌شود. هیچ Down Migration وجود ندارد.

**Transactionها.** `outbox.add()` شیء Transaction شما را دریافت می‌کند، همان‌طور که در [ذخیرهٔ سفارش و پیام‌های آن در یک Transaction](/reliability/outbox#ذخیرهٔ-سفارش-و-پیامهای-آن-در-یک-transaction) نشان داده شده است، و `processInTransaction()` در یک Handler نیز همین‌طور: در Drizzle، همان شیء `tx` ارائه‌شده به Callback توسط `db.transaction()`. Store دستورهای خود را روی همان Transaction اجرا می‌کند تا همراه با عملیات نوشتن شما Commit یا Rollback شوند. اگر خود پایگاه‌داده ارسال شود (که دستورهای آن به‌طور مستقل Commit می‌شوند)، Store آن را با `OutboxTransactionRequiredError` رد می‌کند و می‌گوید چه چیزی باید ارسال شود. با سایر Executorها، یک Client مربوط به node-postgres پس از `BEGIN` (نه Pool)، `EntityManager` مربوط به TypeORM از `dataSource.transaction()`، Transaction Client تعاملی Prisma یا یک Transaction از Kysely ارسال کنید.

**Isolation.** Transactionهای خود Store (Claimها، انتقال به Dead-Letter و صف‌بندی مجدد) به READ COMMITTED، سطح Isolation پیش‌فرض PostgreSQL، تکیه دارند: هنگام راه‌اندازی، Store مقدار `default_transaction_isolation` پایگاه‌داده را بررسی می‌کند و اگر سخت‌گیرانه‌تر باشد با خطا متوقف می‌شود. Transactionهای شما می‌توانند در هر سطحی اجرا شوند. `add()` ابتدا یک Lock به‌ازای هر کلید روی Transaction شما می‌گیرد تا Transactionهایی که پیام‌هایی با کلید یکسان اضافه می‌کنند به‌نوبت عمل کنند و پیام‌های یک کلید به ترتیب Commit شدن Transactionهای آن‌ها شماره‌گذاری شوند. در سطح REPEATABLE READ یا SERIALIZABLE، اگر در دو تحویل هم‌زمان یک پیام، `processInTransaction()` فراخوانی شود، دومی ممکن است به‌جای نادیده گرفته شدن به‌عنوان پیام تکراری، با خطای Serialization شکست بخورد: Handler آن شکست می‌خورد و Relay در تلاش بعدی Record را پیدا می‌کند.

**با TypeORM.** `TypeOrmModule` جای `DrizzleModule` را در Root Module می‌گیرد و Store روی `DataSource` ارائه‌شده از آن، از طریق `fromTypeOrm()` اجرا می‌شود:

```typescript
@@filename(typeorm/app.module)
{
  // Messages and inbox records in your database, in a schema of their own (nest_outbox)
  provide: PostgresOutboxStore,
  inject: [DataSource, OutboxStorage],
  useFactory: (dataSource: DataSource, outboxStorage: OutboxStorage) =>
    new PostgresOutboxStore({ executor: fromTypeOrm(dataSource) }, outboxStorage),
},
```

در جاهایی که آموزش `tx` مربوط به Drizzle را به `outbox.add()` می‌دهد، `EntityManager` را که `dataSource.transaction()` به Callback خود می‌دهد ارسال کنید و نوع Outbox را با آن مشخص کنید. Store شیء `dataSource.manager` را که عملیات نوشتن آن به‌طور مستقل Commit می‌شوند رد می‌کند. این Service سفارش‌ها با TypeORM است:

```typescript
@@filename(typeorm/orders.service)
@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly outbox: Outbox<EntityManager>,
  ) {}

  async placeOrder({ userId, items }: PlaceOrderDto): Promise<Order> {
    if (!items?.length) {
      throw new BadRequestException('An order needs at least one item');
    }

    const order = await this.dataSource.transaction(async (manager) => {
      // ... price the items through manager (an unknown product throws) and build the order
      await manager.insert(OrderEntity, order);

      // The transaction's EntityManager: the message commits or rolls back with the order.
      await this.outbox.add(manager, { topic: 'order.placed', payload: order });
      return order;
    });

    this.outbox.notify(); // publish now instead of at the next poll
    return order;
  }
}
```

**با Prisma.** `PrismaService` خود را در Factory به `fromPrisma()` بدهید و به `outbox.add()` همان Transaction Client را که `prisma.$transaction()` به Callback خود می‌دهد ارسال کنید. تنها در این حالت تعاملی به Transaction Client دسترسی دارید: شکل آرایه‌ای یعنی `prisma.$transaction([query1, query2])` نمی‌تواند شامل `outbox.add()` باشد. Store خود Client را که دستورهایش مستقل Commit می‌شوند رد می‌کند. Transactionهای خود Store تا 10 ثانیه منتظر اتصال می‌مانند و تا یک دقیقه اجرا می‌شوند که از پیش‌فرض‌های Prisma بیشتر است: آرگومان دوم `fromPrisma()` این مقادیر را با `maxWait` و `timeout` تغییر می‌دهد.

**با MySQL.** برای MySQL 8.4 LTS و 9.x، و MariaDB 11.4.7 به بعد یا 11.8.2 به بعد، `@nestjs/outbox/mysql` دارای `MySqlOutboxStore` است. Store و Executor آن را از آنجا Import کنید: Provider یکسان است و گزینه‌ها و نام Executorها نیز همین‌طور. این API سفارش‌ها روی MySQL، با Drizzle روی Driver `mysql2` است:

```typescript
@@filename(mysql/app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, MySqlOutboxStore } from '@nestjs/outbox/mysql';
import { drizzle } from 'drizzle-orm/mysql2';
import { NotificationsModule } from '../notifications/notifications.module.js';
import type { Database } from './drizzle.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // A mysql2 pool on DATABASE_URL (mysql://...), whose path names the database
      useFactory: () => ({ drizzle, connection: { uri: process.env.DATABASE_URL! } }),
    }),
    OutboxModule.forRoot({ relay: { pollInterval: '1s' } }),
    NotificationsModule,
  ],
  providers: [
    {
      // Messages and inbox records in your database, in tables of their own (nest_outbox_*)
      provide: MySqlOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, outboxStorage: OutboxStorage) =>
        new MySqlOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
    OrdersService,
  ],
})
export class AppModule {}
```

`fromMysql2(pool)`، `fromTypeOrm(dataSource)` برای Data Source از نوع `mysql` یا `mariadb`، `fromPrisma(prisma)` با Driver Adapter `@prisma/adapter-mariadb` (که MySQL را پشتیبانی می‌کند) و `fromKysely(db)` سایر Clientها را پشتیبانی می‌کنند. تفاوت‌ها با PostgreSQL:

- **جدول‌ها، نه یک Schema.** پایگاه‌دادهٔ MySQL فاقد Schema است؛ بنابراین Store جدول‌های خود را در پایگاه‌دادهٔ اتصال (همان که در مسیر URL آمده) نگه می‌دارد و گزینهٔ `schema` پیشوند آن‌ها است: `nest_outbox_messages`، `nest_outbox_dead_letters` و `nest_outbox_inbox` در کنار `nest_outbox_migrations` و `nest_outbox_locks`. این نام حروف کوچک، ارقام و زیرخط را تا 40 نویسه می‌پذیرد. اگر در تنظیمات اتصال پایگاه‌داده‌ای مشخص نشود، راه‌اندازی با خطا متوقف می‌شود.
- **کلیدهای محدود.** شناسه‌ها، Topicها، کلیدها و نام‌های Consumer ستون‌های دارای Index با حداکثر 255 نویسه هستند که بایت‌به‌بایت مقایسه می‌شوند: `order-1` و `Order-1` دو کلید مجزا هستند. مقدار طولانی‌تر پیش از هر دستور با `RangeError` رد می‌شود: هم در `add()` و هم در Inbox پیش از اجرای Handler.
- **سطح Isolation شما.** Transactionهای شما می‌توانند در سطح REPEATABLE READ (پیش‌فرض MySQL) یا READ COMMITTED اجرا شوند. اگر تحویلی هم‌زمان با تحویل دیگر به `processInTransaction()` برسد، منتظر آن می‌ماند و سپس در هر دو سطح به دلیل تکراری بودن از اجرای Handler صرف‌نظر می‌کند.
- **Deadlockها به Transaction شما می‌رسند.** `add()` در Transaction شما یک ردیف به‌ازای هر کلید قفل می‌کند، یکی از 16,384 ردیفی که کلیدها میان خود به اشتراک می‌گذارند و Store هنگام راه‌اندازی آن‌ها را می‌سازد: اگر دو کلید ردیف مشترکی داشته باشند، تولیدکنندگان پیام برای این دو کلید هم مانند تولیدکنندگان پیام برای یک کلید به‌نوبت کار می‌کنند. به همین دلیل، به‌ندرت پیش می‌آید که تولیدکننده‌ای نامرتبط کند شود. وقتی MySQL برای رفع Deadlock، Transaction شما را متوقف کند (خطای 1213)، کل Transaction را Rollback می‌کند و Store نمی‌تواند کار شما را دوباره اجرا کند: خطا به‌عنوان خطای Client شما به کدتان می‌رسد، بنابراین Transaction را دوباره اجرا کنید. با وجود این ردیف‌ها، دو چیز هنوز می‌تواند باعث Deadlock شود: سه تحویل هم‌زمان از یک پیام که در آن‌ها `processInTransaction()` فراخوانی می‌شود و Transaction اول Rollback می‌شود، و Transactionهای خود شما که همان Lockها را با ترتیب متفاوت می‌گیرند. Transactionهای خود Store هنگام Deadlock به‌طور خودکار دوباره تلاش می‌کنند.
- **Migrationهای غیرتراکنشی.** MySQL هر دستور DDL را به‌طور مستقل Commit می‌کند، بنابراین `migrate` و `npx @nestjs/outbox migrate --url mysql://...` دستورها را یکی‌یکی زیر یک Lock اعمال می‌کنند و اجرایی که در نیمه‌راه متوقف شود از همان‌جا ادامه می‌دهد. ابزار خود شما نیز باید در هر فراخوانی یک دستور بفرستد، همان‌طور که Migration مربوط به TypeORM در بخش **Migrationها** بالا انجام می‌دهد، و یک Migration سفارشی در drizzle-kit از `npx @nestjs/outbox sql --dialect mysql --statement-breakpoints` استفاده می‌کند، زیرا Migrator مربوط به MySQL آن در هر Breakpoint یک دستور می‌فرستد.
- **MariaDB.** خط فرمان از طریق URL با پیشوند `mysql://` به MariaDB متصل می‌شود. از MariaDB 11.6.2 که `innodb_snapshot_isolation` در آن به‌صورت پیش‌فرض روشن است، `add()` در یک Transaction با سطح REPEATABLE READ می‌تواند هنگام قفل کردن کلیدی که Transaction دیگری پس از ثبت Snapshot توسط Transaction شما روی آن نوشته است با خطای 1020 شکست بخورد: مانند خطای 1213، Transaction را دوباره اجرا کنید یا آن را در سطح READ COMMITTED اجرا کنید. MariaDB ساختار JSON را حداکثر تا عمق 32 سطح تودرتو می‌پذیرد، بنابراین Payload در آنجا می‌تواند حداکثر 30 سطح عمق داشته باشد و عمیق‌تر از آن باعث شکست `add()` با خطای 4040 می‌شود.

#### ثبت Outbox

`OutboxModule` را در Root Module، در کنار `DrizzleModule` (که پایگاه‌دادهٔ Drizzle را ثبت می‌کند) و همراه با Store بخش [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) ثبت کنید. Feature Moduleهایی که این Module Import می‌کند در گام‌های بعدی ساخته می‌شوند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ClientProxyTransport, OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Database } from './database/drizzle.js';
import * as schema from './database/schema.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { OutboxAdminModule } from './outbox-admin/outbox-admin.module.js';

export const ANALYTICS_SERVICE = 'ANALYTICS_SERVICE';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // A pg pool on DATABASE_URL, closed in onApplicationShutdown(), after the relay drained.
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    OutboxModule.forRootAsync({
      imports: [
        ClientsModule.registerAsync([
          {
            name: ANALYTICS_SERVICE,
            useFactory: () => ({
              transport: Transport.TCP,
              options: {
                host: process.env.ANALYTICS_HOST ?? '127.0.0.1',
                port: Number(process.env.ANALYTICS_PORT ?? 4001),
              },
            }),
          },
        ]),
      ],
      transports: { analytics: ClientProxyTransport(ANALYTICS_SERVICE) },
      useFactory: () => ({
        // Each message goes to exactly one transport; `local` runs @OnOutboxMessage() handlers.
        route: (message) => (message.topic.startsWith('analytics.') ? 'analytics' : 'local'),
        relay: {
          enabled: process.env.OUTBOX_RELAY !== 'off',
          pollInterval: '1s',
          lease: '30s',
          publishTimeout: '10s',
        },
        retry: {
          attempts: 10,
          backoff: { delay: '1s', maxDelay: '1m' },
        },
      }),
    }),
    OrdersModule,
    NotificationsModule,
    InventoryModule,
    OutboxAdminModule,
  ],
  providers: [
    {
      // Messages and inbox records in your database, in a schema of their own (nest_outbox)
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
  ],
})
export class AppModule {}
```

`ClientProxyTransport(ANALYTICS_SERVICE)` کلاسی است که Nest درون `OutboxModule` از آن نمونه می‌سازد. بنابراین `transports` در کنار `useFactory` قرار می‌گیرد، یعنی همان‌جایی که کلاس‌ها را مشخص می‌کنید. Factory هنگام شروع برنامه اجرا می‌شود و بقیهٔ گزینه‌ها را برمی‌گرداند:

- `transports` و `route`: محل انتشار هر پیام. `local` یک Transport داخلی است و Handlerهای `@OnOutboxMessage()` را در همین Process اجرا می‌کند ([پردازش order.placed به‌صورت درون‌پردازشی](/reliability/outbox#پردازش-orderplaced-بهصورت-درونپردازشی)). `ClientProxyTransport(ANALYTICS_SERVICE)` پیام را از طریق همان TCP Client که `ClientsModule` با این نام ثبت کرده است منتشر می‌کند. به همین دلیل این Module در `imports` قرار دارد ([انتشار به Microservice مربوط به Analytics](/reliability/outbox#انتشار-به-microservice-مربوط-به-analytics)). `route` دقیقاً یک Transport به‌ازای هر پیام انتخاب می‌کند.
- `relay`: ناشر پس‌زمینه. هر `pollInterval` یک بار وجود پیام را بررسی می‌کند، برای پیام‌هایی که Claim کرده به مدت `lease` یک Lease ثبت می‌کند و برای هر بار انتشار حداکثر `publishTimeout` فرصت می‌دهد. تنظیم `OUTBOX_RELAY=off` آن را در نمونه‌های صرفاً API خاموش می‌کند ([اجرای چند نمونه](/reliability/outbox#اجرای-چند-نمونه)).
- `retry`: 10 تلاش، با Backoff نمایی که از 1 ثانیه شروع می‌شود و سقف آن 1 دقیقه است ([تلاش‌های مجدد و صف Dead-Letter](/reliability/outbox#تلاشهای-مجدد-و-صف-dead-letter)).

> info **نکته** برای کوتاه‌تر شدن مثال، در این آموزش `process.env` را مستقیماً می‌خوانیم. در یک برنامهٔ واقعی، Environment Variableها را از طریق [`@nestjs/config`](/application/configuration) با یک Schema اعتبارسنجی بارگذاری کنید تا نبود `DATABASE_URL` برنامه را هنگام راه‌اندازی متوقف کند، و مقادیر را از `ConfigService` در Factoryها بخوانید.

مدت‌زمان‌ها به میلی‌ثانیه یا رشته‌هایی مانند `'30s'` و `'1m'` هستند. `OutboxModule` سراسری است: `Outbox`، `OutboxStorage`، `OutboxRelay`، `OutboxEvents`، `OutboxDeadLetters` و `OutboxInbox` در هر جای برنامه قابل‌تزریق هستند.

#### ذخیرهٔ سفارش و پیام‌های آن در یک Transaction

این Model سفارش است:

```typescript
@@filename(orders/order)
export interface OrderItem {
  productId: string;
  quantity: number;
  /** Unit price in cents, copied from the catalog when the order is placed. */
  price: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  /** In cents. */
  total: number;
  status: 'placed' | 'cancelled';
}

export class PlaceOrderDto {
  userId: string;
  items: { productId: string; quantity: number }[];
}
```

`OrdersService.placeOrder()` یک Transaction در Drizzle باز می‌کند و از طریق همان `tx` قیمت اقلام را محاسبه می‌کند، سفارش را درج می‌کند و پیام‌ها را اضافه می‌کند:

```typescript
@@filename(orders/orders.service)
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Outbox } from '@nestjs/outbox';
import type { Database, Transaction } from '../database/drizzle.js';
import { orders, products } from '../database/schema.js';
import type { Order, PlaceOrderDto } from './order.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly outbox: Outbox<Transaction>,
  ) {}

  async placeOrder({ userId, items }: PlaceOrderDto): Promise<Order> {
    if (!items?.length) {
      throw new BadRequestException('An order needs at least one item');
    }

    const order = await this.db.transaction(async (tx) => {
      // ... price the items through tx (an unknown product throws) and build the order
      await tx.insert(orders).values(order);

      // Drizzle's tx: the messages commit or roll back with the order.
      await this.outbox.add(tx, [
        { topic: 'order.placed', payload: order },
        { topic: 'analytics.order.placed', key: order.id, payload: order },
      ]);
      return order;
    });

    this.outbox.notify(); // publish now instead of at the next poll
    return order;
  }
}
```

`outbox.add()` ابتدا Handle مربوط به Transaction و سپس پیام یا آرایه‌ای از پیام‌ها را می‌گیرد. در Drizzle، این Handle همان `tx` است که `db.transaction()` به Callback خود می‌دهد و Service نوع آن را به Outbox می‌دهد: `Outbox<Transaction>`. Store آن‌ها را از طریق همان `tx` درج می‌کند، بنابراین پیام‌ها همراه با سفارش Commit یا Rollback می‌شوند. Store ناهمگام است، بنابراین مانند هر Query دیگر روی `add()` از await استفاده کنید. هر API در پکیج که به Transaction شما می‌پیوندد، Handle را به‌عنوان نخستین آرگومان می‌گیرد.

چند نکته:

- **یک پیام به‌ازای هر مقصد.** هر پیام دقیقاً به یک Transport می‌رود. همان رویداد هم به Handlerهای درون‌پردازشی و هم به Service مربوط به Analytics می‌رود، بنابراین Service دو پیام `order.placed` و `analytics.order.placed` را در همان Transaction اضافه می‌کند.
- **Payloadها Snapshot هستند.** `add()` بلافاصله Payload را Serialize می‌کند، بنابراین تغییرات بعدی روی شیء `order` منتشر نمی‌شوند.
- **شناسه‌ها.** هر پیام یک `id` از نوع UUIDv7 مرتب‌شده بر اساس زمان می‌گیرد. Consumerها با آن موارد تکراری را حذف می‌کنند.
- **`notify()`.** هیچ چیزی درون Transaction منتشر نمی‌شود. پس از Commit، `notify()` باعث بیدار شدن Relay می‌شود. بدون آن، پیام در Poll بعدی، حداکثر تا `pollInterval` بعد، ارسال می‌شود.

اگر درون Transaction خطایی پرتاب شود، سفارش و پیام‌های آن با هم Rollback می‌شوند و Relay هرگز آن‌ها را نمی‌بیند. این قاعده در مورد کالای ناشناخته، Insert ناموفق و هر خطایی پس از `add()` نیز صدق می‌کند. بخش [Test کردن](/reliability/outbox#test-کردن) این موضوع را با ایجاد خطا در Transaction پس از نوشته شدن پیام‌ها اثبات می‌کند.

همیشه Transaction را ارسال کنید، هرگز خود پایگاه‌داده را ارسال نکنید: `outbox.add(this.db, message)` پیام را به‌طور مستقل و در حالت Autocommit می‌نویسد؛ یعنی دقیقاً همان Dual-Write که قصد حذف آن را دارید. Store آن را با `OutboxTransactionRequiredError` رد می‌کند و خود `add()` نیز وقتی هیچ Handle دریافت نکند همین کار را می‌کند.

این Service را روی HTTP در دسترس قرار دهید:

```typescript
@@filename(orders/orders.controller)
import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { PlaceOrderDto } from './order.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  place(@Body() dto: PlaceOrderDto) {
    return this.ordersService.placeOrder(dto);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id') id: string) {
    return this.ordersService.cancelOrder(id);
  }
}
```

#### پردازش order.placed به‌صورت درون‌پردازشی

یک Handler برای `order.placed` ایمیل تأیید را ارسال می‌کند. Mailer جایگزینی برای SDK سرویس‌دهندهٔ ایمیل شما است:

```typescript
@@filename(notifications/mailer.service)
import { Injectable, Logger } from '@nestjs/common';
import type { Order } from '../orders/order.js';

/** Stand-in for your email provider's SDK. */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  async sendOrderConfirmation(order: Order): Promise<void> {
    this.logger.log(`Order confirmation for ${order.id} sent to ${order.userId}`);
  }
}
```

```typescript
@@filename(notifications/order-emails.handler)
import { Injectable } from '@nestjs/common';
import { OnOutboxMessage } from '@nestjs/outbox';
import type { Order } from '../orders/order.js';
import { MailerService } from './mailer.service.js';

@Injectable()
export class OrderEmailsHandler {
  constructor(private readonly mailerService: MailerService) {}

  // The consumer's inbox skips messages it has already handled.
  @OnOutboxMessage('order.placed', { consumer: 'order-confirmation-email' })
  async sendConfirmation(order: Order) {
    await this.mailerService.sendOrderConfirmation(order);
  }
}
```

Handlerهای `@OnOutboxMessage()` روی Providerها کشف می‌شوند، بنابراین `MailerService` و `OrderEmailsHandler` را به‌عنوان Provider در یک `NotificationsModule` ثبت کنید. آن‌ها باید Singleton باشند: یک Handler روی یک Request-Scoped Provider در راه‌اندازی خطا می‌دهد. Handler در آرگومان اول Payload (در اینجا سفارش) و در آرگومان دوم Context را دریافت می‌کند. `message` در Context شامل `id`، `topic`، `key` و `headers` پیام است.

هر Handler یک Inbox دارد که نام آن با `consumer` تعیین می‌شود. پیش از فراخوانی Handler، Transport محلی بررسی می‌کند آیا Consumer با نام `order-confirmation-email` پیش‌تر این شناسهٔ پیام را پردازش کرده است یا نه. پس از موفقیت Handler، شناسه را ثبت می‌کند. `consumer` الزامی است و باید ثابت بماند: یک نام جدید باعث می‌شود تمام پیام‌های گذشته جدید به نظر برسند.

بین ارسال ایمیل و ثبت شناسه در Inbox فاصله‌ای وجود دارد: اگر Process پس از ارسال ایمیل اما پیش از ثبت شناسه از کار بیفتد، با تحویل مجدد پیام، ایمیل دوباره ارسال می‌شود. این وضعیت برای ایمیل پذیرفتنی است، اما برای رزرو موجودی که در همان پایگاه‌دادهٔ Inbox ثبت می‌شود، پذیرفتنی نیست. Handler رزرو با ثبت شناسه درون Transaction خودش این فاصله را از بین می‌برد:

```typescript
@@filename(inventory/stock-reservation.handler)
import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { NonRetryableMessageError, OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Database, Transaction } from '../database/drizzle.js';
import { products } from '../database/schema.js';
import type { Order } from '../orders/order.js';

@Injectable()
export class StockReservationHandler {
  private readonly logger = new Logger(StockReservationHandler.name);

  constructor(@InjectDrizzle() private readonly db: Database) {}

  @OnOutboxMessage('order.placed', { consumer: 'stock-reservation' })
  async reserve(order: Order, ctx: OutboxHandlerContext<Transaction>) {
    await this.db.transaction(async (tx) => {
      // Records the message id through tx, then runs the callback only if this consumer
      // hasn't processed it yet. Await it: the record commits with the reservation.
      await ctx.processInTransaction(tx, async () => {
        for (const { productId, quantity } of order.items) {
          const reserved = await tx
            .update(products)
            .set({ inStock: sql`${products.inStock} - ${quantity}`, reserved: sql`${products.reserved} + ${quantity}` })
            .where(and(eq(products.id, productId), gte(products.inStock, quantity)))
            .returning({ id: products.id });
          if (reserved.length === 0) {
            // Retrying won't create stock: dead-letter it now and let a human decide.
            throw new NonRetryableMessageError(`Not enough stock for "${productId}" (order ${order.id})`);
          }
        }
        this.logger.log(`Reserved stock for order ${order.id}`);
      });
    });
  }
}
```

`ctx.processInTransaction(tx, work)` ابتدا Record مربوط به Inbox را از طریق Transaction خود Handler درج می‌کند و سپس تنها در صورتی که این Consumer هنوز پیام را پردازش نکرده باشد `work` را فراخوانی می‌کند. در غیر این صورت از `work` صرف‌نظر می‌کند و نتیجه‌ای برمی‌گرداند که پرچم `duplicate` آن `true` است. این Record و به‌روزرسانی موجودی با هم Commit می‌شوند، بنابراین رزرو دقیقاً یک بار انجام می‌شود: در صورت تحویل مجدد پیام، Inbox این Record را پیدا می‌کند و از اجرای Handler صرف‌نظر می‌کند. اگر `work` خطا پرتاب کند، هر دو Rollback می‌شوند و تلاش بعدی بدون باقی ماندن اثری از تلاش قبلی آغاز می‌شود. درون Callback مربوط به Transaction برای آن از await استفاده کنید تا Record پیش از `COMMIT` نوشته شود؛ بررسی تکراری بودن درون فراخوانی انجام می‌شود، بنابراین جا انداختن `await` نمی‌تواند باعث عبور پیام تکراری از این بررسی شود. این Handler را در یک `InventoryModule` ثبت کنید.

| Handler | رفتار | تضمین |
| --- | --- | --- |
| پیش‌فرض | اگر Inbox شناسه را داشته باشد از Handler صرف‌نظر می‌کند و پس از موفقیت Handler شناسه را ثبت می‌کند | یک بار، مگر آنکه Process میان پایان Handler و ثبت Record از کار بیفتد یا نمونهٔ دیگری هم‌زمان همان پیام را تحویل دهد |
| فراخوانی `ctx.processInTransaction(tx, work)` | شناسه را در Transaction خود Handler همراه با سایر داده‌هایی که می‌نویسد ثبت می‌کند | دقیقاً یک بار برای عملیات نوشتن در همان پایگاه‌داده |
| `inbox: false` | با هر بار تحویل پیام، Handler اجرا می‌شود | دست‌کم یک بار |

هر دو Handler برای هر پیام `order.placed` به‌صورت هم‌زمان اجرا می‌شوند. اگر اجرای یکی از آن‌ها ناموفق باشد، انتشار هم ناموفق خواهد بود و Relay دوباره برای انتشار کل پیام تلاش می‌کند. در تلاش بعدی، Inbox هر Handler که پیش‌تر موفق بوده است، از اجرای دوبارهٔ آن جلوگیری می‌کند.

Relay به Handlerها به اندازهٔ `publishTimeout` (در اینجا 10 ثانیه) فرصت می‌دهد. اگر بیشتر طول بکشند، این تلاش ناموفق محسوب می‌شود و `signal` موجود در Context نیز Abort می‌شود: `ctx.signal` را به فراخوانی‌هایی که Handler انجام می‌دهد، مانند گزینهٔ `signal` در `fetch()`، ارسال کنید تا آن‌ها نیز متوقف شوند. اگر Handler آن را نادیده بگیرد به اجرا ادامه می‌دهد، و اگر در این حین تلاش مجدد به همین Process برسد، Inbox به‌جای اجرای دوبارهٔ Handler منتظر پایان آن می‌ماند.

#### انتشار به Microservice مربوط به Analytics

تنظیمات لازم در سمت API از قبل انجام شده است. در `AppModule`، `ClientProxyTransport(ANALYTICS_SERVICE)` پیام‌ها را از طریق همان `ClientProxy` که `ClientsModule` با این نام ثبت کرده است منتشر می‌کند و `route` هر Topic با الگوی `analytics.*` را به آن می‌فرستد. این Transport دستور `client.emit(topic, envelope)` را صدا می‌زند، همان فراخوانی‌ای که بدون Outbox انجام می‌دادید. Envelope شامل `id`، `topic`، `key`، `headers`، `createdAt` و `payload` پیام است.

لغو یک سفارش، دومین رویداد Analytics را برای همان سفارش تولید می‌کند. یک متد به نام `cancelOrder()` به `OrdersService` اضافه کنید و `NotFoundException` و `ConflictException` را از `@nestjs/common` Import کنید:

```typescript
@@filename(orders/orders.service)
async cancelOrder(id: string): Promise<Order> {
  const order = await this.db.transaction(async (tx) => {
    const [row] = await tx.select().from(orders).where(eq(orders.id, id)).for('update');
    if (!row) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    if (row.status !== 'placed') {
      throw new ConflictException(`Order ${id} is ${row.status}`);
    }

    await tx.update(orders).set({ status: 'cancelled' }).where(eq(orders.id, id));
    const order: Order = { ...row, status: 'cancelled' };
    await this.outbox.add(tx, { topic: 'analytics.order.cancelled', key: order.id, payload: order });
    return order;
  });

  this.outbox.notify();
  return order;
}
```

Controller سفارش‌ها از پیش مسیر `POST /orders/:id/cancel` را به آن هدایت می‌کند. دستور `SELECT ... FOR UPDATE` ردیف سفارش را قفل می‌کند تا دو درخواست لغو برای یک سفارش به‌نوبت اجرا شوند و دومی وضعیت `cancelled` را ببیند و پاسخ `409` بدهد. هر دو پیام Analytics شناسهٔ سفارش را به‌عنوان `key` خود به کار می‌برند. پیام‌هایی که یک کلید مشترک دارند، یکی‌یکی و به ترتیب Commit شدن Transactionهای آن‌ها منتشر می‌شوند. تا زمانی که تلاش برای انتشار مجدد `analytics.order.placed` ادامه دارد، `analytics.order.cancelled` منتظر می‌ماند تا Analytics پیام لغو سفارش را پیش از پیام ثبت آن دریافت نکند. انتشار پیام‌های دارای کلیدهای دیگر ادامه دارد. انتظار پیام‌های هم‌کلید هم فقط تا پایان تلاش‌های مجدد طول می‌کشد: به‌محض اینکه پیامی Dead-Letter شود (بخش بعدی را ببینید)، پیام‌های پشت آن ارسال می‌شوند.

پیام `order.placed` برای Handlerهای درون‌پردازشی به‌عمد هیچ کلیدی ندارد. یک کلید میان تمام پیام‌هایی که آن را حمل می‌کنند، فارغ از Topic یا Transport، مشترک است. اگر پیام ایمیل نیز از شناسهٔ سفارش استفاده می‌کرد، اختلال در سامانهٔ ایمیل جلوی رویدادهای Analytics آن سفارش را می‌گرفت.

Service مربوط به Analytics یک برنامهٔ Nest مجزا است و مانند هر Service دیگری مالک داده‌های خود است: یک پایگاه‌دادهٔ PostgreSQL اختصاصی با Schema و Migrationهای خودش. این Service هرگز جدول‌های API سفارش‌ها را نمی‌خواند و هر رویداد سفارش را در جدول اختصاصی خود (باز هم داده‌های برنامهٔ نمونه) ثبت می‌کند:

`order_events` یک ردیف به‌ازای هر رویداد سفارش دارد و درآمد برابر مجموع ستون `amount` آن است:

| ستون | نوع | نکات |
| --- | --- | --- |
| `seq` | `bigint`، generated identity | کلید اصلی، به ترتیب ورود |
| `order_id` | `text` | دارای Index |
| `event` | `text` | `placed` یا `cancelled` |
| `amount` | `integer` | تغییر در درآمد، به سنت: مبلغ کل سفارش هنگام ثبت و منفی آن هنگام لغو |
| `recorded_at` | `timestamptz` | پیش‌فرض `now()` |

ازآنجاکه یک برنامهٔ مستقل است، Root Module خودش یعنی `AppModule` را دارد که `OutboxModule` و Store را یک بار ثبت می‌کند، دقیقاً مانند API سفارش‌ها. این Service تنها مصرف‌کننده است، بنابراین Relay خاموش می‌شود و Store روی پایگاه‌دادهٔ خود این Service اجرا می‌شود. `OutboxInbox` Inbox این Service را در همان پایگاه‌داده کنار `order_events` نگه می‌دارد تا رویداد و سابقهٔ پردازش آن با هم Commit شوند. جدول‌های Store برای پیام‌ها خالی می‌مانند و با خاموش بودن Relay، هیچ چیز آن‌ها را Poll نمی‌کند:

```typescript
@@filename(analytics-service/app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AnalyticsController } from './analytics.controller.js';
import type { Database } from './database/drizzle.js';
import * as schema from './database/schema.js';
import { OrderStatsService } from './order-stats.service.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // This service's own database, not the order API's.
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    // Consumer only: no relay runs.
    OutboxModule.forRoot({ relay: { enabled: false } }),
  ],
  controllers: [AnalyticsController],
  providers: [
    {
      // This service's inbox, in its own database (the store's tables for messages stay empty)
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
    OrderStatsService,
  ],
})
export class AppModule {}
```

`OrderStatsService` یک رویداد را ثبت می‌کند و درآمد تا این لحظه را برمی‌گرداند. یک Transaction باز می‌کند و `inbox.processInTransaction(tx, 'analytics', messageId, work)` را فراخوانی می‌کند: Record مربوط به Inbox و ردیف `order_events` با هم Commit می‌شوند، بنابراین تحویل مجدد یک رویداد هیچ تغییری ایجاد نمی‌کند، حتی اگر Service در نیمه‌راه از کار بیفتد:

```typescript
@@filename(analytics-service/order-stats.service)
import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { OutboxInbox } from '@nestjs/outbox';
import type { Database, Transaction } from './database/drizzle.js';
import { orderEvents } from './database/schema.js';

/** The fields of the order API's `Order` that this service reads. */
export interface OrderSnapshot {
  id: string;
  total: number;
}

export type OrderEvent = 'placed' | 'cancelled';

@Injectable()
export class OrderStatsService {
  private readonly logger = new Logger(OrderStatsService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly outboxInbox: OutboxInbox,
  ) {}

  /**
   * Records an order event once per message id. The inbox record and the event commit in
   * one transaction, so a redelivered message changes nothing. `false` for a duplicate.
   */
  async record(messageId: string, event: OrderEvent, order: OrderSnapshot): Promise<boolean> {
    const outcome = await this.db.transaction(async (tx) =>
      // Records the message id through tx, then runs the callback only if it is new here.
      this.outboxInbox.processInTransaction(tx, 'analytics', messageId, async () => {
        const amount = event === 'placed' ? order.total : -order.total;
        await tx.insert(orderEvents).values({ orderId: order.id, event, amount });
        return this.revenue(tx);
      }),
    );
    if (outcome.duplicate) {
      return false;
    }
    this.logger.log(`Order ${order.id} ${event}, revenue is now ${outcome.result}`);
    return true;
  }

  /** Total revenue in cents. */
  async revenue(db: Database | Transaction = this.db): Promise<number> {
    // ... the sum of amount in order_events, read through db
  }

  // ...
}
```

```typescript
@@filename(analytics-service/analytics.controller)
import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import type { OutboxEnvelope } from '@nestjs/outbox';
import { OrderStatsService, type OrderEvent, type OrderSnapshot } from './order-stats.service.js';

@Controller()
export class AnalyticsController {
  private readonly logger = new Logger(AnalyticsController.name);
  /** The last event handled for each key: one order's events run one at a time. */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(private readonly orderStatsService: OrderStatsService) {}

  @EventPattern('analytics.order.placed')
  onPlaced(@Payload() envelope: OutboxEnvelope<OrderSnapshot>) {
    return this.apply('placed', envelope);
  }

  @EventPattern('analytics.order.cancelled')
  onCancelled(@Payload() envelope: OutboxEnvelope<OrderSnapshot>) {
    return this.apply('cancelled', envelope);
  }

  private apply(event: OrderEvent, envelope: OutboxEnvelope<OrderSnapshot>) {
    // Events arrive in the order the relay published them, but handlers are asynchronous:
    // without a queue, a cancellation could commit before the placement it follows.
    return this.inOrder(envelope.key ?? envelope.id, async () => {
      // The envelope id is the outbox message id: stable across redeliveries.
      const recorded = await this.orderStatsService.record(envelope.id, event, envelope.payload);
      if (!recorded) {
        this.logger.warn(`Skipped duplicate ${envelope.topic} ${envelope.id}`);
      }
    });
  }

  private inOrder(key: string, work: () => Promise<void>): Promise<void> {
    const next = (this.queues.get(key) ?? Promise.resolve()).then(work, work);
    this.queues.set(key, next);
    const forget = () => {
      if (this.queues.get(key) === next) {
        this.queues.delete(key);
      }
    };
    next.then(forget, forget);
    return next;
  }
}
```

رویدادهای یک سفارش به همان ترتیبی می‌رسند که Relay آن‌ها را منتشر کرده است، اما Handlerها ناهمگام هستند: دو مورد از آن‌ها می‌توانند هم‌زمان اجرا شوند و ممکن است لغو سفارش پیش از ثبت همان سفارش Commit شود. Controller رویدادهای یک کلید را یکی‌یکی به ترتیب ورود، و رویدادهای سفارش‌های مختلف را به‌صورت موازی پردازش می‌کند.

```typescript
@@filename(analytics-service/main)
import { NestFactory } from '@nestjs/core';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.TCP,
    options: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4001) },
  });
  app.enableShutdownHooks();
  await app.listen();
}
await bootstrap();
```

`inbox.processInTransaction()` برای Consumer همان تضمینی را می‌دهد که Handler دارای `@OnOutboxMessage()` با `ctx.processInTransaction()` دریافت می‌کند: عملیات نوشتن در پایگاه‌دادهٔ خود Consumer دقیقاً یک بار انجام می‌شود. هنگامی که اثر جانبی یک Consumer بیرون از پایگاه‌دادهٔ آن باشد (مانند ارسال ایمیل)، به‌جای آن از `inbox.process(consumer, id, work)` استفاده کنید: اگر Consumer این شناسه را پیش‌تر دیده باشد از `work` صرف‌نظر می‌کند و پس از موفقیت `work` آن را ثبت می‌کند.

> warning **هشدار** روی TCP، «منتشرشده» تنها به این معنا است که بایت‌ها از API سفارش‌ها خارج شده‌اند. اگر Service مربوط به Analytics پس از دریافت یک رویداد اما پیش از پردازش آن از کار بیفتد، آن رویداد از دست می‌رود. برای رویدادهایی که نباید از دست بروند، از نوعی Transport استفاده کنید که Broker آن دریافت را تأیید کند: Kafka، RabbitMQ با Publisher Confirmها یا NATS JetStream. `ClientProxyTransport` گزینهٔ `toPacket` را می‌پذیرد که پیام را به Record مخصوص آن Transport همراه با کلید و Headerهای خودش نگاشت می‌کند.

#### تلاش‌های مجدد و صف Dead-Letter

اگر انتشار پیام به‌دلیل پرتاب خطا از سوی Handler، رد شدن اتصال TCP یا طول کشیدن انتشار بیش از `publishTimeout` ناموفق باشد، Relay پیام را دوباره زمان‌بندی می‌کند:

- مدت انتظار پیش از هر تلاش مجدد افزایش می‌یابد: 1 ثانیه، 2 ثانیه، 4 ثانیه و به همین ترتیب تا سقف `maxDelay` (در اینجا 1 دقیقه). مدت هر انتظار به‌صورت تصادفی بین نصف آن مقدار و مقدار کامل انتخاب می‌شود تا تلاش‌های مجدد هم‌زمان انجام نشوند.
- هر شکست به‌عنوان هشدار همراه با شمارهٔ تلاش و مدت انتظار تا تلاش بعدی Log می‌شود.
- پس از `retry.attempts` شکست (در اینجا 10)، پیام با دلیل `exhausted` و خطای تمام تلاش‌ها به جدول Dead-Letter منتقل می‌شود.
- در صورت پرتاب `NonRetryableMessageError`، تلاش مجددی در کار نیست. پیام بلافاصله با دلیل `rejected` به Dead-Letter منتقل می‌شود. هر خطایی که تابع اختیاری `retry.retryIf(error, attempt, message)` برای آن `false` برگرداند نیز همین وضعیت را دارد. هنگامی که چند Handler شکست بخورند، پیام تنها در صورتی رد می‌شود که همگی `NonRetryableMessageError` پرتاب کرده باشند. در غیر این صورت، Relay دوباره تلاش می‌کند و Handlerهایی که موفق شده‌اند اجرا نمی‌شوند. پیام زمانی رد می‌شود که فقط خطاهای دائمی باقی مانده باشند.
- اگر برای یک Topic هیچ Handler دارای `@OnOutboxMessage()` وجود نداشته باشد، Relay به‌جای انتقال پیام به Dead-Letter دوباره برای انتشار آن تلاش می‌کند. در طول یک Rolling Deploy، Relay یک نمونهٔ قدیمی ممکن است پیام یک Topic را ببیند که تنها نسخهٔ جدید آن را پردازش می‌کند.
- وقتی پیامی به Dead-Letter منتقل می‌شود، دیگر مانع انتشار پیام‌های بعدی با همان کلید نیست و آن پیام‌ها بدون انتظار برای این پیام منتشر می‌شوند. `retry` را طوری تنظیم کنید که در طول قطعی‌های قابل‌پیش‌بینی، فرصت تلاش مجدد تمام نشود.

Handler موجودی هنگامی که موجودی کافی نباشد `NonRetryableMessageError` پرتاب می‌کند. تلاش مجدد موجودی ایجاد نمی‌کند، بنابراین پیام مستقیماً به جدول Dead-Letter می‌رود تا یک فرد تصمیم بگیرد چه اقدامی انجام دهد.

`OutboxDeadLetters` امکان فهرست کردن، بررسی، بازگرداندن به صف و حذف پیام‌های Dead-Letter را فراهم می‌کند. پکیج هیچ HTTP Route ثبت نمی‌کند، بنابراین آن را پشت Guard خودتان در دسترس قرار دهید. همین Controller آمار Outbox را نیز از Service `OutboxMetrics` که در بخش بعد ساخته می‌شود برمی‌گرداند:

```typescript
@@filename(outbox-admin/outbox-admin.controller)
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OutboxDeadLetters } from '@nestjs/outbox';
import { AdminGuard } from './admin.guard.js';
import { OutboxMetrics } from './outbox-metrics.service.js';

@Controller('admin/outbox')
@UseGuards(AdminGuard)
export class OutboxAdminController {
  constructor(
    private readonly outboxDeadLetters: OutboxDeadLetters,
    private readonly outboxMetrics: OutboxMetrics,
  ) {}

  @Get('dead-letters')
  list(@Query('topic') topic?: string) {
    return this.outboxDeadLetters.list({ topic });
  }

  @Post('dead-letters/:id/requeue')
  @HttpCode(HttpStatus.OK)
  async requeue(@Param('id') id: string) {
    return { requeued: await this.outboxDeadLetters.requeue(id) };
  }

  @Delete('dead-letters/:id')
  async purge(@Param('id') id: string) {
    return { purged: await this.outboxDeadLetters.purge(id) };
  }

  @Get('stats')
  stats() {
    return this.outboxMetrics.snapshot();
  }
}
```

```typescript
@@filename(outbox-admin/admin.guard)
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';

type HttpRequest = { headers: Record<string, string | string[] | undefined> };

/** Placeholder: protect these routes with your application's real authorization. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HttpRequest>();
    const token = process.env.ADMIN_TOKEN;
    const given = request.headers['x-admin-token'];
    return !!token && typeof given === 'string' && sameSecret(given, token);
  }
}

/** Compares in constant time, so response times don't give the token away. */
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
```

> info **نکته** `AdminGuard` یک نمونهٔ نمایشی است. Dead-Letterها شامل Payloadهای کامل از جمله داده‌های مشتریان هستند، بنابراین از این Routeها با [Authorization](/security/authorization) واقعی برنامهٔ خود محافظت کنید.

`requeue()` یک Dead-Letter را با سهمیهٔ جدید تلاش مجدد و **همان شناسه** به Outbox برمی‌گرداند. Consumerهایی که پیش‌تر آن را پردازش کرده‌اند از طریق Inbox خود از آن صرف‌نظر می‌کنند. بنابراین اگر پس از تأمین موجودی، پیام سفارشی را که با کمبود موجودی مواجه شده بود دوباره در صف قرار دهید، موجودی رزرو می‌شود و ایمیل تأیید دیگری ارسال نمی‌شود. `requeue()` و `purge()` همچنین آرایه‌ای از شناسه‌ها یا یک فیلتر بر اساس `topic`، `key` یا `failedBefore` را می‌پذیرند. آن‌ها فیلتر خالی را رد می‌کنند؛ برای هدف قرار دادن تمام Dead-Letterها `all: true` ارسال کنید.

#### اجرای چند نمونه

تعداد Hostها هرقدر باشد، تمام نمونه‌های API سفارش‌ها Relay خود را روی جدول‌های مشترکی اجرا می‌کنند. پایگاه‌داده تصمیم می‌گیرد هر پیام به کدام نمونه برسد:

- **Claimها.** یک Relay دسته‌ای از پیام‌ها را با نوشتن یک Lease به مدت `lease` (30 ثانیه) و با یک Token تصادفی برای همان Claim تصاحب می‌کند. Claimها زیر Claim Lock مربوط به Store به‌نوبت انجام می‌شوند و `SKIP LOCKED` از ردیف‌هایی که Relay دیگری در حال نوشتن روی آن‌ها است عبور می‌کند، بنابراین دو Relay هرگز یک پیام یکسان دریافت نمی‌کنند. آن‌ها دسته‌های خود را به‌صورت موازی منتشر می‌کنند.
- **Fencing.** هر نوشتن بعدی برای یک پیام (منتشرشده، زمان‌بندی مجدد یا انتقال به Dead-Letter) باید Lease Token را ارائه دهد؛ بنابراین اگر یک Relay بیش از مدت Lease خود متوقف بماند، نمی‌تواند کار Relay جایگزین را بازنویسی کند.
- **ترتیب میان نمونه‌ها.** پیام‌های یک کلید به ترتیب Commit شدن Transactionهای آن‌ها ارسال می‌شوند، فارغ از اینکه کدام نمونه آن‌ها را اضافه کرده باشد: `add()` باعث می‌شود Transactionهایی که همان کلید را اضافه می‌کنند به‌نوبت اجرا شوند. Transactionهایی را که پیام‌های کلیددار اضافه می‌کنند کوتاه نگه دارید.
- **رزرو دقیقاً یک بار.** اگر یک پیام هم‌زمان به دو نمونهٔ مختلف تحویل داده شود، هر دو نمونه می‌خواهند همان کلید اصلی را در Inbox ثبت کنند. نمونهٔ دوم منتظر Transaction اول می‌ماند و در صورت Commit شدن آن، از اجرای Handler صرف‌نظر می‌کند.
- **از کار افتادن نمونه‌ها.** اگر نمونه‌ای درحالی‌که Lease در اختیار دارد از کار بیفتد، پیام‌های آن پس از انقضای Lease توسط نمونهٔ دیگری منتشر می‌شوند. اگر پس از انتشار اما پیش از ثبت آن از کار بیفتد، پیام بار دوم منتشر می‌شود و Inboxهای Consumerها مورد تکراری را کنار می‌گذارند. با از کار افتادن نمونه هیچ چیزی از دست نمی‌رود، زیرا هیچ چیزی روی خود نمونه ذخیره نیست: پیام‌ها ردیف‌هایی در پایگاه‌داده هستند.
- **مهلت باقی‌ماندهٔ Lease.** اگر کمتر از `publishTimeout` (10 ثانیه) از Lease باقی مانده باشد، Relay هرگز انتشار پیام را آغاز نمی‌کند و به‌جای آن بقیهٔ پیام‌های دسته را آزاد می‌کند. `publishTimeout` را بسیار کمتر از `lease` نگه دارید.
- **ساعت‌ها.** Leaseها از ساعت Relay استفاده می‌کنند، بنابراین ساعت Hostها را با NTP همگام نگه دارید تا اختلاف ساعت آن‌ها بسیار کمتر از بازهٔ `lease` باشد.
- **نمونه‌های صرفاً API.** یک نمونه را با `OUTBOX_RELAY=off` راه‌اندازی کنید تا بدون انتشار، تنها پیام تولید کند. `notify()` تنها Relay همان نمونه‌ای را که پیام را اضافه کرده بیدار می‌کند، بنابراین یک نمونهٔ دارای Relay پیام‌ها را ظرف یک `pollInterval` برمی‌دارد.
- **Workerهای صرفاً Relay.** حالت معکوس نیز کار می‌کند: یک Worker راه‌اندازی‌شده با `NestFactory.createApplicationContext(AppModule)` و بدون HTTP Server پیام‌هایی را که نمونه‌های API اضافه می‌کنند منتشر می‌کند. Timer مربوط به Poll در Relay آن Process را زنده نگه می‌دارد تا یک Shutdown Hook آن را متوقف کند.

Graceful Shutdown به Shutdown Hookها نیاز دارد:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // On SIGTERM the relay stops claiming, finishes in-flight publishes and releases its leases.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

هنگام دریافت `SIGTERM`، Relay عملیات Claim را متوقف می‌کند و برای پایان هر یک از عملیات انتشار در حال اجرا حداکثر به اندازهٔ `publishTimeout` منتظر می‌ماند. سپس Lease پیام‌هایی را که Claim کرده اما هنوز انتشارشان را شروع نکرده است آزاد می‌کند تا نمونهٔ دیگری به‌جای انتظار برای انقضای Lease، بلافاصله آن‌ها را بردارد. این کار در `onModuleDestroy()`، پیش از آنکه `ClientsModule` اتصال TCP Client را در `onApplicationShutdown()` ببندد، انجام می‌شود.

برای پایش Outbox، در `OutboxEvents` مشترک شوید و `relay.stats()` را بخوانید:

```typescript
@@filename(outbox-admin/outbox-metrics.service)
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { OutboxEvents, OutboxRelay } from '@nestjs/outbox';

@Injectable()
export class OutboxMetrics implements OnModuleInit {
  readonly counters = { published: 0, retried: 0, deadLettered: 0, leaseLost: 0 };
  /** Time from add() to a successful publish, for the latest message. */
  lastPublishLagMs = 0;

  constructor(
    private readonly outboxEvents: OutboxEvents,
    private readonly outboxRelay: OutboxRelay,
  ) {}

  onModuleInit() {
    this.outboxEvents.events$.subscribe((event) => {
      switch (event.type) {
        case 'published':
          this.counters.published++;
          this.lastPublishLagMs = Date.now() - event.message.createdAt;
          break;
        case 'retry-scheduled':
          this.counters.retried++;
          break;
        case 'dead-lettered':
          this.counters.deadLettered++;
          break;
        case 'lease-lost':
          this.counters.leaseLost++;
          break;
      }
    });
  }

  async snapshot() {
    // pending, ready, leased, deadLetters, lagMs (how long the longest-waiting message has waited)...
    const stats = await this.outboxRelay.stats();
    return { ...stats, ...this.counters, lastPublishLagMs: this.lastPublishLagMs };
  }
}
```

`relay.stats()` مقدار `lagMs` را گزارش می‌دهد، یعنی بیشترین مدت‌زمانی که یک پیام در صف منتظر مانده است. این مقدار هنگام از کار افتادن یک سامانهٔ پایین‌دستی افزایش می‌یابد و در کنار `deadLetters` عددی است که باید روی آن هشدار تعریف کنید. پیامی که با `delay` زمان‌بندی شده تا زمان سررسیدش شمرده نمی‌شود. رویداد `published` خود پیام را حمل می‌کند، بنابراین `Date.now() - message.createdAt` تأخیر انتشار سرتاسری است. `OutboxEvents` چهار رویدادی را که `switch` می‌شمارد Emit می‌کند. `lease-lost` به معنای آن است که Relay دیگری هنگام انتشار یک پیام آن را تصاحب کرده، بنابراین آن پیام ممکن است دو بار به Consumerهای خود برسد. `OutboxAdminController`، `AdminGuard` و `OutboxMetrics` را در یک `OutboxAdminModule` ثبت کنید.

هر رویداد همچنین روی یک کانال [`node:diagnostics_channel`](https://nodejs.org/api/diagnostics_channel.html) مانند `nestjs:outbox:published` منتشر می‌شود. کتابخانه‌های Tracing و Metrics می‌توانند بدون هیچ کد Nest در آن‌ها مشترک شوند و تمام برنامه‌های Nest در آن Process را ببینند.

خطاها را درون Subscriberهای خود بگیرید. RxJS و `diagnostics_channel` هر دو خطای یک Subscriber را به‌عنوان Uncaught Exception دوباره پرتاب می‌کنند و Process را متوقف می‌کنند. Relay تا آن لحظه نتیجهٔ پیام را ذخیره کرده است، بنابراین خود پیام در امان است.

برنامهٔ نمونه این بخش را روی یک Server PostgreSQL اجرا می‌کند: دو Relay که 20 سفارش را به اشتراک می‌گذارند، سه نمونه (یکی از آن‌ها صرفاً API) که 12 سفارش را ثبت و لغو می‌کنند به‌طوری‌که هر پیام یک بار منتشر می‌شود و رویدادهای هر سفارش به ترتیب هستند، یک Transaction در انتظار Lock نمونهٔ دیگر روی همان کلید، نمونه‌ای که هنگام در اختیار داشتن Lease از کار می‌افتد و یک Graceful Shutdown.

#### امتحان کنید

دو پایگاه‌داده بسازید: `store` برای API سفارش‌ها و `analytics` برای Service مربوط به Analytics، و Migrationهای هر Service را اعمال کنید: Migrationهای API سفارش‌ها جدول‌ها و محصولات بخش [پیش‌نیازها](/reliability/outbox#پیشنیازها) را می‌سازند و Migrationهای Service مربوط به Analytics جدول `order_events` را ایجاد می‌کنند.

Service مربوط به Analytics را (پورت TCP 4001) روی `analytics` و API سفارش‌ها را (پورت 3000) روی `store` با `ADMIN_TOKEN=s3cret` در محیط API راه‌اندازی کنید. هر کدام Store ثبت‌شدهٔ خود را Log می‌کنند و Store در نخستین اجرا Schema خود را می‌سازد:

```bash
[Nest] 52654  - 09/30/2026, 6:45:43 PM     LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
[Nest] 52654  - 09/30/2026, 6:45:43 PM     LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
[Nest] 52743  - 09/30/2026, 6:45:59 PM     LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
[Nest] 52743  - 09/30/2026, 6:46:00 PM     LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
```

یک سفارش ثبت کنید:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"userId":"user-42","items":[{"productId":"salmon-kibble-2kg","quantity":2}]}'
{"id":"07fafff6-9892-4298-aeef-dc2c3d5d6bf5","userId":"user-42","items":[{"productId":"salmon-kibble-2kg","quantity":2,"price":2499}],"total":4998,"status":"placed"}
```

Log مربوط به API دو Handler درون‌پردازشی را نشان می‌دهد:

```bash
[Nest] 52743  - 09/30/2026, 6:46:07 PM     LOG [MailerService] Order confirmation for 07fafff6-9892-4298-aeef-dc2c3d5d6bf5 sent to user-42
[Nest] 52743  - 09/30/2026, 6:46:07 PM     LOG [StockReservationHandler] Reserved stock for order 07fafff6-9892-4298-aeef-dc2c3d5d6bf5
```

و Log در Service مربوط به Analytics نیز TCP Consumer را نشان می‌دهد:

```bash
[Nest] 52654  - 09/30/2026, 6:46:07 PM     LOG [OrderStatsService] Order 07fafff6-9892-4298-aeef-dc2c3d5d6bf5 placed, revenue is now 4998
```

اگر کالای ناشناخته‌ای سفارش دهید، اعتبارسنجی سفارش درون Transaction ناموفق خواهد بود. پاسخ `400` است و هیچ چیزی به Outbox نمی‌رسد:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"userId":"user-42","items":[{"productId":"catnip-mouse","quantity":1}]}'
{"message":"Unknown product \"catnip-mouse\"","error":"Bad Request","statusCode":400}
```

اکنون دو بسته خاک گربهٔ توده‌شونده (`clumping-litter-10l`) سفارش دهید که تنها یک بسته از آن در انبار موجود است. API سفارش را می‌پذیرد، زیرا رزرو موجودی به‌صورت ناهمگام انجام می‌شود. ایمیل تأیید ارسال می‌شود و پیام رزرو در نخستین تلاش به Dead-Letter منتقل می‌شود:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"userId":"user-7","items":[{"productId":"clumping-litter-10l","quantity":2}]}'
{"id":"bf4b8bb3-fd47-4c03-9650-ee991cce3dbe","userId":"user-7","items":[{"productId":"clumping-litter-10l","quantity":2,"price":1599}],"total":3198,"status":"placed"}
```

```bash
[Nest] 52743  - 09/30/2026, 6:46:15 PM     LOG [MailerService] Order confirmation for bf4b8bb3-fd47-4c03-9650-ee991cce3dbe sent to user-7
[Nest] 52743  - 09/30/2026, 6:46:15 PM    WARN [OutboxRelay] Dead-lettered order.placed 01a0f335-aae8-7027-b795-ca9dab21e44d after 1 attempt(s) (rejected): NonRetryableMessageError: Not enough stock for "clumping-litter-10l" (order bf4b8bb3-fd47-4c03-9650-ee991cce3dbe)
```

صف Dead-Letter را بررسی کنید. بدون Header به نام `x-admin-token`، Guard پاسخ `403` برمی‌گرداند:

```bash
$ curl localhost:3000/admin/outbox/dead-letters -H 'x-admin-token: s3cret'
```

```json
[
  {
    "id": "01a0f335-aae8-7027-b795-ca9dab21e44d",
    "topic": "order.placed",
    "payload": {
      "id": "bf4b8bb3-fd47-4c03-9650-ee991cce3dbe",
      "items": [{ "price": 1599, "quantity": 2, "productId": "clumping-litter-10l" }],
      "total": 3198,
      "status": "placed",
      "userId": "user-7"
    },
    "headers": {},
    "key": null,
    "createdAt": 1790786775784,
    "attempts": 1,
    "lastError": "NonRetryableMessageError: Not enough stock for \"clumping-litter-10l\" (order bf4b8bb3-fd47-4c03-9650-ee991cce3dbe)",
    "history": [
      {
        "at": 1790786775809,
        "error": "NonRetryableMessageError: Not enough stock for \"clumping-litter-10l\" (order bf4b8bb3-fd47-4c03-9650-ee991cce3dbe)",
        "attempt": 1,
        "transport": "local"
      }
    ],
    "reason": "rejected",
    "failedAt": 1790786775809
  }
]
```

Payload به‌صورت `jsonb` ذخیره می‌شود که ترتیب کلیدهای خودش را نگه می‌دارد، بنابراین کلیدهای آن با ترتیبی متفاوت از زمان اضافه شدن برمی‌گردند.

موجودی را تأمین کنید و سپس پیام را با شناسهٔ آن دوباره در صف بگذارید:

```bash
$ psql postgres://localhost:5432/store -c "UPDATE products SET in_stock = in_stock + 5 WHERE id = 'clumping-litter-10l'"
UPDATE 1
$ curl -X POST localhost:3000/admin/outbox/dead-letters/01a0f335-aae8-7027-b795-ca9dab21e44d/requeue \
    -H 'x-admin-token: s3cret'
{"requeued":1}
```

رزرو انجام می‌شود. Inbox مربوط به Handler ایمیل از پیش شناسهٔ این پیام را دارد، بنابراین ایمیل دومی ارسال نمی‌شود:

```bash
[Nest] 52743  - 09/30/2026, 6:46:24 PM     LOG [StockReservationHandler] Reserved stock for order bf4b8bb3-fd47-4c03-9650-ee991cce3dbe
```

در نهایت، Service مربوط به Analytics را با `Ctrl+C` متوقف کنید و سپس یک سفارش ثبت و لغو کنید:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"userId":"user-42","items":[{"productId":"salmon-kibble-2kg","quantity":1}]}'
{"id":"908139a7-2bab-4dd8-988a-bdde8c087074","userId":"user-42","items":[{"productId":"salmon-kibble-2kg","quantity":1,"price":2499}],"total":2499,"status":"placed"}
$ curl -X POST localhost:3000/orders/908139a7-2bab-4dd8-988a-bdde8c087074/cancel
{"id":"908139a7-2bab-4dd8-988a-bdde8c087074","userId":"user-42","items":[{"price":2499,"quantity":1,"productId":"salmon-kibble-2kg"}],"total":2499,"status":"cancelled"}
$ curl localhost:3000/admin/outbox/stats -H 'x-admin-token: s3cret'
{"pending":2,"ready":0,"leased":0,"deadLetters":0,"oldestDueAt":1790786821554,"lagMs":3351,"inFlight":0,"published":5,"retried":3,"deadLettered":1,"leaseLost":0,"lastPublishLagMs":62}
```

هر دو پیام Analytics در حالت انتظار هستند. `lagMs` تا زمانی که قطعی ادامه دارد افزایش می‌یابد و `retried` تعداد تلاش‌های ناموفق را می‌شمارد. `ready` برابر 0 است: پیام ثبت سفارش در انتظار تلاش بعدی است و با اینکه زمان ارسال پیام لغو فرا رسیده، این پیام هم باید منتظر بماند، زیرا هر دو کلید مشترکی دارند. API هر تلاش ناموفق را Log می‌کند:

```bash
[Nest] 52743  - 09/30/2026, 6:47:01 PM    WARN [OutboxRelay] Retrying analytics.order.placed 01a0f336-5db2-72ad-80c8-17c07908dfa1 in 546ms (attempt 1 of 10 failed): Error: connect ECONNREFUSED 127.0.0.1:4001
[Nest] 52743  - 09/30/2026, 6:47:02 PM    WARN [OutboxRelay] Retrying analytics.order.placed 01a0f336-5db2-72ad-80c8-17c07908dfa1 in 1617ms (attempt 2 of 10 failed): Error: connect ECONNREFUSED 127.0.0.1:4001
[Nest] 52743  - 09/30/2026, 6:47:04 PM    WARN [OutboxRelay] Retrying analytics.order.placed 01a0f336-5db2-72ad-80c8-17c07908dfa1 in 2084ms (attempt 3 of 10 failed): Error: connect ECONNREFUSED 127.0.0.1:4001
```

Service مربوط به Analytics را دوباره راه‌اندازی کنید. در تلاش بعدی، Relay ابتدا پیام ثبت سفارش و سپس پیام لغو آن را منتشر می‌کند. محاسبهٔ درآمد از مقدار قبلی ادامه می‌یابد، زیرا در پایگاه‌دادهٔ Service ذخیره است نه در حافظهٔ آن:

```bash
[Nest] 53368  - 09/30/2026, 6:47:29 PM     LOG [OrderStatsService] Order 908139a7-2bab-4dd8-988a-bdde8c087074 placed, revenue is now 10695
[Nest] 53368  - 09/30/2026, 6:47:29 PM     LOG [OrderStatsService] Order 908139a7-2bab-4dd8-988a-bdde8c087074 cancelled, revenue is now 8196
```

#### Test کردن

در یک E2E Test، PostgreSQL را به‌صورت درون‌پردازشی با [PGlite](https://pglite.dev) و Migrationهای واقعی خود اجرا کنید، حلقهٔ Poll را خاموش کنید و خودتان Relay را هدایت کنید. `relay.runOnce()` یک Batch را Claim و پردازش می‌کند و پس از اتمام پردازش، Promise آن Resolve می‌شود:

```typescript
@@filename(test/orders.e2e-spec)
import { PGlite } from '@electric-sql/pglite';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Outbox, OutboxRelay } from '@nestjs/outbox';
import { Test, type TestingModule } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { of } from 'rxjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ANALYTICS_SERVICE, AppModule } from '../src/app.module.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { OrdersService } from '../src/orders/orders.service.js';

describe('OrdersService (outbox)', () => {
  const client = new PGlite(); // PostgreSQL, in-process
  const db = drizzle({ client });
  const mailer = { sendOrderConfirmation: vi.fn() };
  const analytics = { emit: vi.fn(() => of(undefined)) };
  let moduleRef: TestingModule;
  let orders: OrdersService;
  let relay: OutboxRelay;

  beforeAll(async () => {
    // Your migrations: the order tables. The outbox's store creates its schema in init().
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    process.env.OUTBOX_RELAY = 'off'; // no poll loop: the test drives the relay
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db) // the outbox's store runs on it too
      .overrideProvider(MailerService)
      .useValue(mailer)
      .overrideProvider(ANALYTICS_SERVICE)
      .useValue(analytics)
      .compile();
    await moduleRef.init();
    orders = moduleRef.get(OrdersService);
    relay = moduleRef.get(OutboxRelay);
  });

  afterAll(async () => {
    await moduleRef.close();
    await client.close();
  });

  it('publishes order events only after the order commits', async () => {
    const order = await orders.placeOrder({ userId: 'user-42', items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }] });
    expect(mailer.sendOrderConfirmation).not.toHaveBeenCalled();

    await relay.runOnce(); // claim and publish one batch

    expect(mailer.sendOrderConfirmation).toHaveBeenCalledWith(order);
    expect(analytics.emit).toHaveBeenCalledWith(
      'analytics.order.placed',
      expect.objectContaining({ key: order.id, payload: order }),
    );
    expect(await relay.stats()).toMatchObject({ pending: 0, deadLetters: 0 });
  });

  it('publishes nothing when the transaction rolls back', async () => {
    const outbox = moduleRef.get(Outbox);
    const add = outbox.add.bind(outbox);
    vi.spyOn(outbox, 'add').mockImplementationOnce(async (tx, messages) => {
      await add(tx, messages); // the messages are written...
      throw new Error('Connection terminated unexpectedly'); // ...then the transaction fails
    });

    await expect(
      orders.placeOrder({ userId: 'user-42', items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }] }),
    ).rejects.toThrow('Connection terminated unexpectedly');

    expect(await relay.stats()).toMatchObject({ pending: 0 });
    expect(await relay.runOnce()).toMatchObject({ claimed: 0 });
  });
});
```

- Outbox، Store آن، Migrationها و ارسال درون‌پردازشی همگی واقعی هستند. تنها Mailer و Client مربوط به Analytics به‌صورت Stub هستند.
- پایگاه‌داده‌ای را که `DrizzleModule` ثبت می‌کند با نمونهٔ PGlite جایگزین کنید. `getDrizzleToken()` Token آن را برمی‌گرداند. Factory مربوط به Store همان Token را تزریق می‌کند، بنابراین سفارش‌ها و Outbox پایگاه‌داده را به اشتراک می‌گذارند (همان‌طور که در Production Pool را به اشتراک می‌گذارند) و Store هنگام مقداردهی اولیهٔ Module، Schema خود را آنجا می‌سازد. Module همچنان Pool مربوط به `pg` خود را باز می‌کند اما این Pool هیچ‌گاه به پایگاه‌داده متصل نمی‌شود.
- Test مربوط به Rollback اجازه می‌دهد `outbox.add()` پیام‌ها را بنویسد و سپس باعث شکست Transaction می‌شود. سفارش و پیام‌های آن با هم ناپدید می‌شوند و `runOnce()` هیچ چیزی برای Claim پیدا نمی‌کند.
- برای رفتارهای وابسته به زمان مانند Backoff و انقضای Lease، `Date.now()` را با `vi.spyOn(Date, 'now')` جلو ببرید. Relay زمان را هم برای خودش و هم برای Store از آن می‌گیرد، و Timerهای واقعی برای Socketها و HTTP به کار خود ادامه می‌دهند.
- PGlite تنها یک اتصال دارد، بنابراین Transactionها را یکی‌یکی اجرا می‌کند. رقابت میان نمونه‌ها را روی یک Server PostgreSQL با همان نسخهٔ اصلی محیط Production آزمایش کنید، همان‌طور که مثال برای [اجرای چند نمونه](/reliability/outbox#اجرای-چند-نمونه) انجام می‌دهد.
- برای کنار گذاشتن Outbox در یک Test، Store را جایگزین کنید: `overrideProvider(PostgresOutboxStore).useValue(new InMemoryOutboxStore())`. یک نمونهٔ ساده خودش را ثبت نمی‌کند، بنابراین Outbox به In-Memory Store خود برمی‌گردد و Schema مربوط به Store ایجاد نمی‌شود. البته نمی‌تواند به Transactionهای Drizzle شما بپیوندد: یک پیام Rollback شده همچنان منتشر می‌شود و Store نخستین بار که Transaction شما را دریافت کند هشداری Log می‌کند.

#### تضمین‌های تحویل

در مجموع، تحویل **دست‌کم یک بار** تضمین می‌شود و Inboxهای Consumerها پیام‌های تکراری را نادیده می‌گیرند.

| وضعیت | نتیجه |
| --- | --- |
| Transaction سفارش Rollback شود | پیام هرگز وجود نداشته و هرگز منتشر نمی‌شود |
| Transaction سفارش Commit شود | در نهایت منتشر می‌شود، یا همراه با تاریخچهٔ خطاهای خود Dead-Letter می‌شود |
| یک Relay پس از Claim از کار بیفتد | پس از انقضای Lease توسط نمونهٔ دیگری منتشر می‌شود |
| یک Relay پس از انتشار اما پیش از ثبت آن از کار بیفتد | دو بار منتشر می‌شود. Inboxها مورد تکراری را کنار می‌گذارند |
| یک انتشار یا Handler شکست بخورد | با Backoff دوباره تلاش می‌شود و سپس Dead-Letter می‌شود (`exhausted`) |
| یک انتشار یا Handler از `publishTimeout` طولانی‌تر شود | یک تلاش ناموفق محسوب می‌شود و `ctx.signal` نیز Abort می‌شود. اگر Handler آن را نادیده بگیرد به اجرا ادامه می‌دهد؛ تلاش مجدد در همان Process منتظر آن می‌ماند |
| `NonRetryableMessageError` پرتاب شود یا `retryIf` مقدار `false` را برگرداند | بلافاصله Dead-Letter می‌شود (`rejected`) |
| پیام‌ها `key` مشترک داشته باشند | به ترتیب اضافه شدن منتشر می‌شوند. تا زمانی که تلاش برای انتشار مجدد یک پیام ادامه دارد، پیام‌های بعدی با همان کلید منتظر می‌مانند |
| یک پیام Dead-Letter شود | کلید آن آزاد می‌شود، بنابراین پیام‌های بعدی با همان کلید از آن عبور می‌کنند |
| Transportهای TCP، Redis یا Core NATS | «منتشرشده» به معنای خروج دادهٔ نوشته‌شده از Process است. از کار افتادن Consumer پس از آن باعث از دست رفتن پیام می‌شود |

ترتیب پیام‌های دارای کلید مشترک را شماره‌هایی تعیین می‌کنند که Store به آن‌ها داده است. شناسهٔ پیام مبنای ترتیب نیست، زیرا بر اساس ساعت نمونهٔ ایجادکنندهٔ پیام تولید می‌شود و ساعت نمونه‌ها با هم تفاوت دارند. PostgreSQL، Transactionها را به‌صورت هم‌زمان اجرا می‌کند، بنابراین Store باعث می‌شود Transactionهایی که پیام‌هایی با کلید یکسان اضافه می‌کنند به‌نوبت عمل کنند و شماره‌گذاری از ترتیب Commit پیروی کند (بخش [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) را ببینید).

#### چک‌لیست Production

- یک Store روی پایگاه‌دادهٔ برنامهٔ خود و روی یک Server پایگاه‌داده ثبت کنید: `PostgresOutboxStore`، `MySqlOutboxStore` یا پیاده‌سازی اختصاصی خودتان ([قرارداد Store](/reliability/outbox#قرارداد-store)). هرگز Outbox را روی خود نمونه، در حافظه یا در یک پایگاه‌دادهٔ فایلی مانند SQLite روی Disk آن نگه ندارید: Filesystem یک Container هنگام جایگزینی Task از بین می‌رود و تمام پیام‌هایی که هنوز منتشر نشده‌اند همراه آن از بین می‌روند. محافظ Production بدون Store از راه‌اندازی جلوگیری می‌کند؛ `allowInMemoryStorage` را تنها برای یک Process تنظیم کنید که از دست رفتن پیام‌هایش قابل‌پذیرش است.
- پیش از شروع نسخهٔ جدید، Migrationهای Store را با `npx @nestjs/outbox migrate` یا ابزار Migration خودتان اعمال کنید و در CI با `npx @nestjs/outbox status` آن‌ها را بررسی کنید. با `NODE_ENV=production`، Store هنگام راه‌اندازی Migrate نمی‌کند و اگر Schema به‌روز نباشد، راه‌اندازی با خطا متوقف می‌شود.
- روی PostgreSQL، سطح Isolation پیش‌فرض پایگاه‌داده را روی READ COMMITTED (مقدار پیش‌فرض) نگه دارید: Store سطح سخت‌گیرانه‌تر را هنگام راه‌اندازی رد می‌کند.
- روی `lagMs` و `deadLetters` از `relay.stats()` و همچنین روی رویدادهای `dead-lettered` از `OutboxEvents` یا کانال Diagnostics به نام `nestjs:outbox:dead-lettered` هشدار تعریف کنید.
- `retry` را متناسب با مدت‌زمان احتمالی قطعی سامانه‌های پایین‌دستی تنظیم کنید. پیش‌فرض پکیج برابر 20 تلاش و در مجموع حدود 30 تا 60 دقیقه است. در این آموزش، با 10 تلاش و سقف انتظار 1 دقیقه برای هر تلاش، پس از 2 تا 4 دقیقه دیگر تلاشی صورت نمی‌گیرد و آنگاه پیام‌های بعدی همان کلید از پیام منتقل‌شده به Dead-Letter عبور می‌کنند.
- نام‌های `consumer` را ثابت نگه دارید. ورودی‌های Inbox با آن‌ها کلیدگذاری می‌شوند، بنابراین یک Consumer با نام جدید تمام پیام‌های گذشته را جدید می‌بیند.
- Inboxها را پاک‌سازی کنید. هیچ چیزی به‌صورت خودکار `OutboxInbox.prune()` را برای شما فراخوانی نمی‌کند. آن را از طریق یک [Cron Job](/application/task-scheduling#cron-jobهای-declarative)، برای نمونه `inbox.prune('30d')`، اجرا کنید. بازهٔ نگهداری را طولانی‌تر از بیشترین فاصلهٔ زمانی تا تحویل مجدد پیام در نظر بگیرید، حتی اگر پیام دوباره در صف قرار بگیرد.
- زمان اجرای Handlerها را کمتر از `publishTimeout` نگه دارید و `ctx.signal` را به فراخوانی‌هایی که انجام می‌دهند ارسال کنید. یک Handler کندتر یک تلاش ناموفق محسوب می‌شود؛ Leaseها تمدید نمی‌شوند.
- `app.enableShutdownHooks()` را فراخوانی کنید تا هنگام Deploy، کارهای در حال اجرای Relay به پایان برسند و پیامی در حالت Lease باقی نماند. `DrizzleModule` پس از آن در `onApplicationShutdown()` Pool را می‌بندد.
- از Routeهای Dead-Letter محافظت کنید. آن‌ها Payloadهای کامل را نمایش می‌دهند.
- Payloadها را نسخه‌بندی کنید. پیامی که در نسخهٔ قبلی اضافه شده ممکن است پس از Deploy تحویل داده شود.
- به هر جریان مرتب کلید اختصاصی خودش را بدهید و یک کلید را میان پیام‌های متعلق به Transportهای مختلف به اشتراک نگذارید.
- Transactionهایی را که `outbox.add()` را صدا می‌زنند کوتاه نگه دارید. Lock به‌ازای هر کلید باعث می‌شود Transactionهایی که پیام‌هایی با کلید یکسان اضافه می‌کنند به‌نوبت عمل کنند. Transactionهای تعاملی Prisma به‌صورت پیش‌فرض پس از 5 ثانیه Timeout می‌دهند (`transactionOptions` روی Client یا به‌ازای هر فراخوانی).
- در MySQL، اگر Transaction دارای `outbox.add()` با Deadlock (خطای 1213) شکست بخورد، آن را دوباره اجرا کنید: MySQL کل آن را Rollback کرده است.
- اندازهٔ Connection Pool را متناسب با نیاز Requestها و Relay تعیین کنید: هر Claim یک اتصال را برای یک Transaction کوتاه در اختیار می‌گیرد.
- مجموعه‌های Contract Test را با `concurrent: true` در CI روی Store اختصاصی خود، روی یک Pool و در برابر همان موتور و نسخهٔ اصلی پایگاه‌داده‌ای که در Production استفاده می‌کنید، اجرا کنید.

#### قرارداد Store

`PostgresOutboxStore` و `MySqlOutboxStore` دو Interface ذخیره‌سازی پکیج را پیاده‌سازی می‌کنند: `OutboxStore` برای پیام‌ها و Dead-Letterها، و `OutboxInboxStore` برای Inboxهای Consumerها. برای پایگاه‌دادهٔ دیگر، آن‌ها را در یک Provider اختصاصی پیاده‌سازی کنید. JSDoc هر متد روی این Interfaceها می‌گوید چه کاری باید انجام دهد و هر قاعده از کدام Race Condition جلوگیری می‌کند.

**ثبت.** Store یک Singleton Provider عادی است که در Constructor خود `registerSource()` را روی `OutboxStorage` قابل‌تزریق، برای قراردادهایی که پیاده‌سازی می‌کند با نام `messages` و `inbox` فراخوانی می‌کند. یک Service صرفاً مصرف‌کننده می‌تواند تنها یک Inbox Store ثبت کند. Registry بلافاصله ساختار آن را بررسی می‌کند (هر متد باید تابع باشد)، ثبت دوم را رد می‌کند مگر اینکه `replace: true` ارسال شده باشد، و هنگام مقداردهی اولیهٔ `OutboxModule` قفل می‌شود و Store مورد استفاده را Log می‌کند. اگر ثبت Store را در یک Request-Scoped Provider، در Provider یک Lazy-Loaded Module یا در یک Lifecycle Hook انجام دهید، زمان ثبت گذشته است و خطا پرتاب می‌شود.

اگر Store ثبت نکرده باشید، Outbox روی In-Memory Store خود اجرا می‌شود و هنگام راه‌اندازی آن را اعلام می‌کند:

```bash
[Nest] 19039  - 09/23/2026, 11:28:45 AM     LOG [OutboxModule] OutboxStorage: InMemoryOutboxStore (the default: state is lost on restart and not shared between instances)
```

از دست رفتن داده‌ها هنگام راه‌اندازی مجدد تنها مشکل این راه میان‌بر نیست. یک In-Memory Store نمی‌تواند به Transaction شما بپیوندد، بنابراین `add()` را بلافاصله اعمال می‌کند و نخستین باری که یک Transaction Handle دریافت کند هشدار می‌دهد. در این اجرا، Transaction سفارش پیام خود را اضافه کرد و سپس شکست خورد، اما ایمیل تأیید با وجود این خطا ارسال شد:

```bash
[Nest] 19039  - 09/23/2026, 11:28:45 AM    WARN [OutboxModule] InMemoryOutboxStore.add() received your transaction handle, and can't join it: the write applies at once, so a rolled-back transaction won't undo it. Register a store for your database with OutboxStorage.registerSource(). (Logged once.)
[Nest] 19039  - 09/23/2026, 11:28:46 AM     LOG [MailerService] Order confirmation for 7435d418-5d9a-48a0-b186-6cfd2e34b9f4 sent to user-7
```

با `NODE_ENV=production`، همان برنامه راه‌اندازی نمی‌شود:

```bash
Error: OutboxStorage: no store is registered for `messages` (OutboxStore) and `inbox` (OutboxInboxStore), and NODE_ENV is "production": in memory, messages and inbox records would be lost on restart and not shared between instances. Register a store on your database: PostgresOutboxStore (@nestjs/outbox/postgres), MySqlOutboxStore (@nestjs/outbox/mysql), or your own OutboxStore and OutboxInboxStore in a provider that injects OutboxStorage and calls `storage.registerSource({ messages: this, inbox: this })` in its constructor. Or set `allowInMemoryStorage: true` in the OutboxModule options to run in memory anyway.
```

اگر برنامه فقط یک نمونه دارد و از دست رفتن وضعیت آن قابل‌قبول است، می‌توانید برای عبور از این محدودیت، `allowInMemoryStorage: true` را صراحتاً در گزینه‌های Module تنظیم کنید.

**Atomicity.** در Store میان تولیدکنندگان، Relayها و عملیات تحویل پیام رقابت وجود دارد. `add()` باید پیام‌های یک کلید را به ترتیب Commit شدن Transactionهای آن‌ها شماره‌گذاری کند، `claim()` هرگز نباید روی یک پیام برای دو Relay Lease ثبت کند یا از پیام قدیمی‌تر همان کلید جلو بزند، عملیات نوشتن بعدی هر Relay باید فقط تا زمانی اعمال شود که Lease آن معتبر است و دو تحویل یک پیام باید در `recordInbox()` با هم هماهنگ شوند. بنابراین هر متدی که وضعیت را تغییر می‌دهد باید از یک دستور شرطی واحد یا یک Transaction با Lock مناسب استفاده کند. هرگز نباید خواندن و سپس نوشتن را در دو عملیات مستقل انجام دهد. `add()` و `recordInbox()` شیء Transaction شما را دست‌نخورده دریافت می‌کنند: باید از طریق آن بنویسند و هر چیزی را که Transaction نباشد (مانند خود پایگاه‌داده) با `OutboxTransactionRequiredError` رد کنند.

**Store را آزمایش کنید** و برای این کار از مجموعه‌های Test موجود در `@nestjs/outbox/testing` استفاده کنید. `outboxStoreContract()` و `outboxInboxStoreContract()` قراردادها را به‌صورت موارد Test برای هر Test Runner برمی‌گردانند: هر مورد یک `name` و یک تابع `run()` است که در صورت شکست خطا پرتاب می‌کند. Testهای آموزش آن‌ها را از طریق Drizzle روی `PostgresOutboxStore` اجرا می‌کنند. برای اجرای آن‌ها روی Store خودتان نیز مانند این مثال به این موارد نیاز دارید: تابعی که Store را با جدول‌های خالی برگرداند، راهی برای شروع یکی از Transactionها و `notATransaction`، یعنی یک Handle که Store باید آن را رد کند:

```typescript
@@filename(test/drizzle-outbox.store.e2e-spec)
/** A store on emptied tables, built the way Nest builds it: with the database and a registry. */
async function freshStore(db: Database): Promise<OutboxStoreHarness<Transaction> & { store: PostgresOutboxStore }> {
  await db.execute(sql`TRUNCATE nest_outbox.messages, nest_outbox.dead_letters, nest_outbox.inbox RESTART IDENTITY`);
  return {
    store: new PostgresOutboxStore({ executor: fromDrizzle(db) }, new OutboxStorage()),
    transaction: (work) => db.transaction(work),
    notATransaction: db,
  };
}

describe('PostgresOutboxStore through fromDrizzle on PGlite: the store contract', () => {
  // ...
  // The concurrency cases run too; with one connection, PGlite runs them one transaction at a time.
  for (const c of outboxStoreContract(() => freshStore(db), { concurrent: true })) {
    it(c.name, c.run);
  }
  describe('the inbox contract', () => {
    for (const c of outboxInboxStoreContract(() => freshStore(db), { concurrent: true })) {
      it(c.name, c.run);
    }
  });
});
```

`concurrent: true` رقابت‌هایی را اضافه می‌کند که یک Store ساده در آن‌ها شکست می‌خورد: تولیدکنندگان پیام با کلید یکسان که Transactionهایشان هم‌پوشانی دارند، Relayهایی که هم‌زمان Claim می‌کنند، رقابت تولیدکنندگان و Relayها، رقابت میان عملیات نوشتن یک Relay با Lease منقضی‌شده و تصاحب پیام از سوی Relay دیگر و دو تحویل از یک پیام. روی PGlite این Testها به‌صورت یک Transaction در هر لحظه با موفقیت اجرا می‌شوند، بنابراین آن‌ها را روی یک Server با Pool نیز اجرا کنید، جایی که Transactionها واقعاً هم‌پوشانی دارند، روی همان موتور و نسخهٔ اصلی پایگاه‌دادهٔ محیط Production. آموزش هر دو مجموعه را از طریق هر کدام از Clientهای خود اجرا می‌کند: Drizzle روی PGlite و PostgreSQL، TypeORM و Prisma روی PostgreSQL و Drizzle روی MySQL در برابر `MySqlOutboxStore`. Testهای خود پکیج نیز آن‌ها را روی Storeهای دست‌نویس با Drizzle، TypeORM و Prisma اجرا می‌کنند تا نشان دهند پیاده‌سازی Store بر اساس این Interfaceها می‌تواند در این Testها موفق شود.

Storeهای پکیج‌های دیگر می‌توانند در جای دیگری قرار بگیرند: برای مثال، Redis برای Idempotency Store مناسب است. Store مربوط به Outbox باید در همان پایگاه‌دادهٔ برنامه باشد، زیرا پیام‌های آن باید همراه با ردیف‌های شما در پایگاه‌دادهٔ شما Commit شوند.

#### استفاده از BullMQ روی Postgres به‌جای آن

BullMQ 6 یک Backend روی PostgreSQL دارد، بنابراین این پرسش مطرح است که آیا جدول Job آن می‌تواند نقش Outbox را بازی کند یا نه. بررسی BullMQ 6.3.x برای این پکیج، بر اساس مطالعهٔ کد منتشرشده و بدون اجرای آن، نشان می‌دهد که در حال حاضر چنین امکانی وجود ندارد.

- `Queue.add()` همیشه روی Connection Pool خود BullMQ و در حالت Autocommit اجرا می‌شود. Interface مربوط به Backend عمداً هیچ نوع Connection یا Transaction در دسترس قرار نمی‌دهد، بنابراین `add()` نمی‌تواند به Transaction درج سفارش شما بپیوندد.
- خود Enqueue یک تابع SQL است به نام `bullmq.add_job(...)`. فراخوانی آن روی Transaction خودتان Atomic خواهد بود، اما این تابع داخلی است، Signature آن با Migrationهای Schema در BullMQ تغییر می‌کند و هر یک از Transactionهایی که آن را صدا بزنند هنگام Commit، Lock سراسری NOTIFY در Postgres را می‌گیرند.
- `@nestjs/bullmq` 12.0.0 نمی‌تواند Backend مربوط به Postgres را برای یک Queue واحد انتخاب کند. تنها راه، `setDefaultBackendFactory()` سراسری BullMQ در سطح Process است.

آنچه لازم است یک گزینهٔ Upstream برای اجرای `add()` روی Client ارائه‌شده توسط فراخوانی‌کننده (تا Job همراه با سفارش Commit شود) به‌علاوهٔ یک گزینهٔ Backend در `@nestjs/bullmq` است. اگر هر دو گزینه فراهم شوند، جدول Job می‌تواند نقش Outbox را داشته باشد و Workerهای BullMQ بدون نیاز به Relay میانی، Claim، تلاش مجدد و مجموعهٔ Jobهای ناموفق را مدیریت کنند. تا آن زمان، از این Outbox استفاده کنید و پیام‌ها را از طریق یک `OutboxTransport` در BullMQ منتشر کنید. این Transport باید `queue.add(topic, payload)` را با `id` پیام Outbox به‌عنوان `jobId` فراخوانی کند تا اگر پیام دوباره منتشر شد، تا زمانی که Job وجود دارد نادیده گرفته شود.

#### مثال

یک مثال آماده و قابل‌اجرا در [نمونهٔ 37-outbox](https://github.com/nestjs/nest/tree/master/sample/37-outbox) در دسترس است: API سفارش‌ها روی PostgreSQL با Drizzle، Handlerهای درون‌پردازشی آن، Microservice مربوط به Analytics با پایگاه‌دادهٔ اختصاصی خود، Admin API برای Dead-Letter و Testها.

#### مرجع

##### گزینه‌های Module

`OutboxModule.forRoot()` این گزینه‌ها را می‌پذیرد. `forRootAsync()` کلاس‌های `transports`، `imports` و `isGlobal` را در سطح بالای خود و بقیه را از `useFactory`، `useClass` یا `useExisting` (یک کلاس پیاده‌سازی‌کنندهٔ `OutboxOptionsFactory`) دریافت می‌کند، همان‌طور که در [ثبت Outbox](/reliability/outbox#ثبت-outbox) آمده است. Token گزینه‌ها `OUTBOX_MODULE_OPTIONS` است. Store یک گزینه نیست: آن را به‌عنوان Provider ثبت کنید، همان‌طور که در [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) آمده است. مدت‌زمان‌ها به میلی‌ثانیه یا رشته‌هایی مانند `'30s'` و `'1m'` هستند.

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `transports` | ندارد | کلاس‌ها یا نمونه‌های نام‌گذاری‌شدهٔ `OutboxTransport`. گزینهٔ `local` (Handlerهای `@OnOutboxMessage()`) داخلی و رزروشده است |
| `imports` | ندارد | Moduleهایی که کلاس‌های Transport، Exportهای آن‌ها را تزریق می‌کنند |
| `route` | تنها مقصد موجود | `(message) => name`: برای هر پیام فقط یک Transport را به‌عنوان مقصد تعیین می‌کند. اگر هم‌زمان از Handler و Transport یا از چند Transport استفاده می‌کنید، تعیین این گزینه الزامی است |
| `relay.enabled` | `true` | `false` در نمونه‌هایی که تنها تولیدکننده یا تنها مصرف‌کننده هستند |
| `relay.pollInterval` | `'1s'` | مدت انتظار میان Pollها در حالت بیکاری |
| `relay.batchSize` | `100` | تعداد پیام در هر Claim |
| `relay.lease` | `'30s'` | مدت‌زمانی که یک Claim انحصاری است |
| `relay.concurrency` | `10` | تعداد گروه‌های پیام که بر اساس کلید تشکیل شده‌اند و در یک Batch به‌صورت موازی منتشر می‌شوند |
| `relay.publishTimeout` | یک‌سوم `lease` | انتشار کندتر یک تلاش ناموفق محسوب می‌شود و `signal` آن Abort می‌شود |
| `retry.attempts` | `20` | تعداد کل تلاش‌ها، شامل تلاش اول، پیش از Dead-Letter شدن پیام. `retry: 5` به معنای 5 تلاش و `retry: false` به معنای یک تلاش است |
| `retry.backoff` | `'1s'` با دو برابر شدن تا `'5m'`، Equal Jitter | شیئی با `delay`، `factor`، `maxDelay` و `jitter` (`'equal'`، `'full'` یا `'none'`)، یا تابعی به شکل `(attempt, error, message) => duration` |
| `retry.retryIf` | همهٔ خطاها | `(error, attempt, message) => boolean`: مقدار `false` پیام را بلافاصله Dead-Letter می‌کند |
| `allowInMemoryStorage` | `false` | با `NODE_ENV=production` و بدون Store ثبت‌شده، راه‌اندازی شکست می‌خورد؛ با مقدار `true`، در این حالت هم Outbox با In-Memory Store اجرا می‌شود |
| `isGlobal` | `true` | Module را به‌صورت سراسری ثبت می‌کند |

##### Storeها

`new PostgresOutboxStore(options, outboxStorage)` از `@nestjs/outbox/postgres` و `new MySqlOutboxStore(options, outboxStorage)` از `@nestjs/outbox/mysql` این گزینه‌ها را می‌پذیرند. بدون `outboxStorage`، Store هیچ جا ثبت نمی‌شود که برای یک Script یا Test مناسب است.

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `executor` | الزامی | شیوهٔ دسترسی Store به پایگاه‌داده: یکی از Executorهای زیر از همان Entry Point خود Store. Executor مربوط به Dialect دیگر Compile نمی‌شود |
| `schema` | `'nest_outbox'` | در PostgreSQL، نام Schema جدول‌های آن که نخستین Migration می‌سازد: حروف، ارقام و زیرخط، بدون شروع با رقم، حداکثر 63 نویسه. در MySQL، پیشوند جدول‌های آن در پایگاه‌دادهٔ اتصال: حروف کوچک، ارقام و زیرخط، بدون شروع با رقم، حداکثر 40 نویسه |
| `migrate` | `true`، به‌جز با `NODE_ENV=production` | اعمال Migrationهای معوق هنگام شروع برنامه. با `false`، تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد راه‌اندازی با `OutboxSchemaError` شکست می‌خورد |

هر Executor، Database Client شما و نوع خاصی از شیء Transaction را می‌پذیرد. سپس همان شیء Transaction را به `outbox.add()` و `processInTransaction()` می‌دهید:

| Executor | ورودی | شیء Transaction |
| --- | --- | --- |
| `fromDrizzle(db)` | یک پایگاه‌دادهٔ Drizzle: در PostgreSQL با هر Driver؛ در MySQL با `mysql2` | همان شیء `tx` ارائه‌شده به Callback توسط `db.transaction()` |
| `fromTypeOrm(dataSource)` | یک `DataSource` از نوع `postgres`، `mysql` یا `mariadb` | شیء `EntityManager` ارائه‌شده به Callback توسط `dataSource.transaction()`، یا یک `QueryRunner` پس از `startTransaction()` |
| `fromPrisma(prisma, options)` | یک Prisma Client از طریق یک Driver Adapter مانند `@prisma/adapter-pg` یا `@prisma/adapter-mariadb` برای MySQL. گزینه‌های `maxWait` (پیش‌فرض `'10s'`) و `timeout` (پیش‌فرض `'1m'`) Transactionهای خود Store را محدود می‌کنند | همان شیء Transaction Client ارائه‌شده به Callback توسط `prisma.$transaction()` |
| `fromKysely(db)` | یک نمونهٔ `Kysely` با Dialect مربوط به PostgreSQL یا MySQL | همان شیء Transaction ارائه‌شده به Callback توسط `db.transaction().execute()` |
| `fromPg(pool)` | PostgreSQL: یک `Pool` از node-postgres یا یک `Client` متصل | یک Client (مانند خروجی `pool.connect()`) پس از `BEGIN` |
| `fromMysql2(pool)` | MySQL: یک Pool از `mysql2/promise` یا یک اتصال | یک اتصال (مانند خروجی `pool.getConnection()`) پس از `beginTransaction()` |

متد `migrate()` در Store، فارغ از مقدار گزینهٔ `migrate`، بلافاصله Migrationهای معوق را اعمال می‌کند و Promise آن با نسخه‌های اعمال‌شده Resolve می‌شود. متد Static `migrationSql()` کد SQL آن‌ها را همراه با دستورهای ثبت نسخه برمی‌گرداند و `MySqlOutboxStore.migrationStatements()` هر یک از همان دستورها را در رشته‌ای جداگانه برمی‌گرداند. آن‌ها گزینه‌های `schema`، نسخهٔ شروع `from` (پیش‌فرض `0` برای پایگاه‌دادهٔ جدید) و نسخهٔ مقصد `to` (پیش‌فرض: نسخه‌ای که پکیج به آن نیاز دارد) را می‌پذیرند، و `migrationSql()` گزینهٔ `statementBreakpoints` را نیز می‌گیرد. از نسخهٔ 0 روی PostgreSQL، SQL با `CREATE SCHEMA IF NOT EXISTS` شروع می‌شود که به دسترسی CREATE روی پایگاه‌داده نیاز دارد: اگر شخص دیگری Schema را برایتان ایجاد کرده است، این دستور را از SQL حذف کنید. Static Property `schemaVersion` نسخه‌ای است که پکیج به آن نیاز دارد.

خط فرمان `npx @nestjs/outbox` گزینه‌های `--url` (پیش‌فرض `DATABASE_URL`) و `--schema` (پیش‌فرض `nest_outbox`) را می‌پذیرد. یک URL با پیشوند `mysql://` Migrationهای `MySqlOutboxStore` را انتخاب می‌کند و به نصب بودن `mysql2` نیاز دارد:

| دستور | عملکرد |
| --- | --- |
| `migrate` | Migrationهای معوق را اعمال می‌کند، همان‌طور که `migrate: true` هنگام راه‌اندازی انجام می‌دهد |
| `status` | نسخهٔ Schema و نسخهٔ مورد نیاز پکیج را چاپ می‌کند و تا زمانی که Schema از نسخهٔ مورد نیاز عقب باشد با کد 1 خارج می‌شود |
| `sql` | خروجی SQL مربوط به `migrationSql()` را از `--from` تا `--to` بدون نیاز به پایگاه‌داده چاپ می‌کند: برای PostgreSQL، یا برای MySQL با `--dialect mysql`. گزینهٔ `--statement-breakpoints` دستورها را برای یک Migration سفارشی در drizzle-kit جدا می‌کند |

در MySQL، Store به MySQL 8.4 LTS یا 9.x، یا MariaDB 11.4.7 به بعد یا 11.8.2 به بعد با `sql_mode` سخت‌گیرانه (پیش‌فرض MySQL) نیاز دارد: یک `sql_mode` غیرسخت‌گیرانه یا نسخهٔ قدیمی‌تر MariaDB راه‌اندازی را با خطا متوقف می‌کند.

##### پیام‌ها و Handlerها

پیامی که به `outbox.add(tx, message)` ارسال می‌شود ([ذخیرهٔ سفارش و پیام‌های آن در یک Transaction](/reliability/outbox#ذخیرهٔ-سفارش-و-پیامهای-آن-در-یک-transaction)) این Fieldها را دارد:

| Field | الزامی | معنا |
| --- | --- | --- |
| `topic` | بله | مقداری که `route` و Handlerها برای تطبیق پیام به کار می‌برند |
| `payload` | بله | هنگام اجرای `add()` به JSON Serialize می‌شود |
| `key` | خیر | کلید ترتیب‌دهی: پیام‌هایی که آن را به اشتراک می‌گذارند یکی‌یکی به ترتیب Commit منتشر می‌شوند |
| `headers` | خیر | Headerهای رشته‌ای که به Transportها ارسال می‌شوند |
| `id` | خیر | شناسهٔ یکتای اختصاصی شما. پیش‌فرض یک UUIDv7 است؛ Consumerها با آن موارد تکراری را حذف می‌کنند |
| `delay` یا `availableAt` | خیر | پیام پیش از سپری شدن مدت مشخص‌شده از زمان فعلی یا پیش از رسیدن زمان تعیین‌شده منتشر نمی‌شود. استفادهٔ هم‌زمان از هر دو مجاز نیست |

- `@OnOutboxMessage(topic, options)` گزینه‌های `consumer` (الزامی: نام Inbox مربوط به Handler) و `inbox` (پیش‌فرض `true`؛ با مقدار `false`، Handler با هر بار تحویل پیام اجرا می‌شود) را می‌پذیرد. [پردازش order.placed به‌صورت درون‌پردازشی](/reliability/outbox#پردازش-orderplaced-بهصورت-درونپردازشی)
- Context هر Handler دارای `message`، `consumer`، `attempt`، `signal` و `processInTransaction(tx, work)` است.
- `ClientProxyTransport(token, options)` آن Topic را همراه با یک Envelope شامل `id`، `topic`، `key`، `headers`، `createdAt` و `payload` (`OutboxEnvelope`) Emit می‌کند. گزینهٔ `toPacket(message, envelope)` آن `pattern` و `data` اختصاصی شما را برمی‌گرداند. [انتشار به Microservice مربوط به Analytics](/reliability/outbox#انتشار-به-microservice-مربوط-به-analytics)

##### Serviceها

| Service | متد‌ها |
| --- | --- |
| `Outbox` | `add(tx, messages)`، `notify()` |
| `OutboxRelay` | `stats()`: مقادیر `pending`، `ready`، `leased`، `deadLetters`، `oldestDueAt`، `lagMs`، `inFlight`. `runOnce()`: مقادیر `claimed`، `published`، `retried`، `deadLettered`، `released`، `leaseLost`. همچنین `notify()`، `start()` و `stop()` |
| `OutboxDeadLetters` | `list(query)` (بر اساس `topic`، `key`، `limit`، `offset`؛ جدیدترین‌ها اول)، `get(id)`، `requeue(target)`، `purge(target)`. مقدار target یک شناسه، آرایه‌ای از شناسه‌ها، یا فیلتری بر اساس `ids`، `topic`، `key`، `failedBefore` یا `all: true` است. [تلاش‌های مجدد و صف Dead-Letter](/reliability/outbox#تلاشهای-مجدد-و-صف-dead-letter) |
| `OutboxInbox` | `process(consumer, id, work)`، `processInTransaction(tx, consumer, id, work)`، `prune(olderThan)`. نتیجهٔ Promise هر دو متد `process` شامل `duplicate` است. مقدار `result` نیز در صورتی در نتیجه می‌آید که `work` اجرا شده باشد |

##### رویدادها

`OutboxEvents.events$` هر رویداد را Emit می‌کند و آن را روی کانال `node:diagnostics_channel` خودش نیز منتشر می‌کند. هر Payload دارای `type` و `message` است. بخش [اجرای چند نمونه](/reliability/outbox#اجرای-چند-نمونه) آن‌ها را می‌شمارد. خطاها را درون Subscriberهای خود بگیرید: RxJS و `diagnostics_channel` هر دو خطای یک Subscriber را به‌عنوان Uncaught Exception دوباره پرتاب می‌کنند.

| رویداد | کانال | سایر Fieldها | زمان وقوع |
| --- | --- | --- | --- |
| `published` | `nestjs:outbox:published` | `transport`، `durationMs` | یک Transport پیام را پذیرفت |
| `retry-scheduled` | `nestjs:outbox:retry-scheduled` | `transport`، `error`، `attempt`، `delayMs` | انتشار شکست خورد و دوباره تلاش خواهد شد |
| `dead-lettered` | `nestjs:outbox:dead-lettered` | `transport`، `error`، `attempt`، `reason` | پیام به Dead-Letterها منتقل شد. روی آن هشدار تعریف کنید |
| `lease-lost` | `nestjs:outbox:lease-lost` | ندارد | Relay دیگری در میانهٔ انتشار پیام را تصاحب کرد، بنابراین ممکن است دو بار منتشر شود |

مقدار `reason` یک Dead-Letter برابر `exhausted` (تمام شدن تلاش‌های مجدد) یا `rejected` (وقتی `NonRetryableMessageError` پرتاب شود یا `retryIf` مقدار `false` را برگرداند) است.

##### خطاها

هیچ‌یک از آن‌ها HTTP Status همراه خود ندارند. `OutboxError` کلاس پایهٔ چهار خطایی است که پکیج پرتاب می‌کند.

| خطا | زمان پرتاب |
| --- | --- |
| `OutboxTransactionRequiredError` | `add()` یا `processInTransaction()` هیچ Transaction Handle دریافت نکرد یا Store یک Handle غیرتراکنشی را رد کرد |
| `OutboxPublishTimeoutError` | یک انتشار از `relay.publishTimeout` طولانی‌تر شد (`timeoutMs`). یک تلاش ناموفق محسوب می‌شود |
| `OutboxNoHandlerError` | هیچ Handler دارای `@OnOutboxMessage()` برای آن Topic در این Process وجود ندارد (`topic`). دوباره تلاش می‌شود |
| `OutboxSchemaError` | Schema مربوط به Store درحالی‌که `migrate` خاموش است از Migrationهای پکیج عقب است، یا اعمال آن‌ها شکست خورده (`cause`): راه‌اندازی و هر فراخوانی تا رفع آن شکست می‌خورند. دارای `schema`، `version` و `requiredVersion`. از `@nestjs/outbox/postgres` و `@nestjs/outbox/mysql` |
| `NonRetryableMessageError` | خودتان آن را از یک Handler یا Transport پرتاب می‌کنید تا پیام بدون تلاش مجدد به Dead-Letter برود |
