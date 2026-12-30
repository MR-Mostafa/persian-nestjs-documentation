### Distributed Lockها

پکیج `@nestjs/locks` با استفاده از Leaseهایی که تمام نمونه‌های برنامه در یک Store مشترک بررسی می‌کنند، یک Job زمان‌بندی‌شده یا هر کد دیگری را در هر لحظه تنها روی یک نمونه اجرا می‌کند.

یک فروشگاه آنلاین غذا و لوازم گربه دو Job زمان‌بندی‌شده را با `@nestjs/schedule` اجرا می‌کند. هر شب ساعت 02:00، Job مربوط به Export فاکتورهای روز را به سامانهٔ حسابداری می‌فرستد. هر پنج دقیقه هم Job تطبیق موجودی از انبار می‌خواهد موجودی همهٔ محصولات را بشمارد و نتیجه را در جدول محصولات ثبت می‌کند. هر دو روی یک نمونه به‌درستی کار می‌کنند. در محیط Production، API سفارش‌ها روی سه نمونه اجرا می‌شود و `@nestjs/schedule` تمام `@Cron()`ها را روی هر سه نمونه اجرا می‌کند:

- سامانهٔ حسابداری هر فاکتور را سه بار ثبت می‌کند.
- هر پنج دقیقه سه بار از انبار درخواست شمارش کامل می‌شود. برای شمارش کامل، کل فهرست محصولات صفحه‌به‌صفحه پیمایش می‌شود و این کار در پایان ماه بیش از پنج دقیقه طول می‌کشد. بنابراین در Tick بعدی، وقتی شمارش اول هنوز ادامه دارد، شمارش دوم آغاز می‌شود و سپس نوبت به شمارش سوم می‌رسد.

راهکارهای معمول هم نقاط ضعفی دارند. اگر `RUN_JOBS=true` را روی یک نمونه تنظیم کنید، مشکلی پیش نمی‌آید مگر اینکه حین Rolling Deploy به‌مدت یک دقیقه دو نمونه با این تنظیم داشته باشید یا همان نمونهٔ اجراکنندهٔ Job از کار بیفتد. تنظیم کلید در Redis با `SET NX` در ابتدای Job هم تا زمانی مؤثر است که توقف دارندهٔ کلید بر اثر Stop-the-World Garbage Collection یا Network Partition از TTL کلید بیشتر نشود. در صورت طولانی‌تر شدن توقف، نمونهٔ دیگری کلید را می‌گیرد و نمونهٔ اول وقتی دوباره شروع به کار می‌کند، به تصور اینکه هنوز کلید را در اختیار دارد، اجرای Job را به پایان می‌رساند. دوباره دو نمونه هم‌زمان می‌نویسند و هیچ‌کدام از دیگری خبر ندارد. گزینهٔ `waitForCompletion: true` روی `@Cron()` تنها روی یک نمونه از هم‌پوشانی یک Job با خودش جلوگیری می‌کند.

`@nestjs/locks` اختیار اجرای Job را با یک **Lease** به یک نمونه می‌دهد. دارندهٔ Lease تا زمانی که فعال است پیوسته آن را تمدید می‌کند و همهٔ نمونه‌ها آن را در یک Store مشترک بررسی می‌کنند. دو Decorator یعنی `@OnOneInstance()` و `@WithoutOverlapping()` (به سبک `onOneServer()` و `withoutOverlapping()` در Laravel) آن را روی یک Job زمان‌بندی‌شده اعمال می‌کنند. این دو Decorator از یک Distributed Lock استفاده می‌کنند که خودتان هم می‌توانید آن را بگیرید. این Lock هر دو ویژگی لازم برای اطمینان از عملکردش را دارد: یک `AbortSignal` که هنگام از دست رفتن Lease، Abort می‌شود و یک **Fencing Token** که با هر بار گرفتن یک کلید بزرگ‌تر می‌شود تا بتوان عملیات نوشتن را در صورتی که Lease دارنده در طول توقف او منقضی شده باشد رد کرد. Leader Election نیز همان Lease است که تا زمانی که Leader زنده است نگه داشته می‌شود.

در این آموزش آن را روی PostgreSQL با Drizzle به فروشگاه اضافه می‌کنید:

- اجراهای تکراری را با یک Test روی سه نمونه از برنامه اثبات کنید.
- Lockها را در جدولی از پایگاه‌دادهٔ برنامه نگه دارید.
- هر Job را روی یک نمونه اجرا کنید تا در صورت از کار افتادن آن، نمونهٔ دیگری اجرای Job را بر عهده بگیرد.
- از هم‌پوشانی یک شمارش طولانی موجودی با خودش جلوگیری کنید.
- هنگام ثبت موجودی از Fencing استفاده کنید تا یک نمونهٔ متوقف‌شده نتواند شمارش تازه‌تر را بازنویسی کند.
- Export را به‌صورت دستی از یک Admin Endpoint اجرا کنید، بی‌آنکه هرگز با اجرای زمان‌بندی‌شده هم‌زمان شود.
- به‌جای پایگاه‌داده، Lockها را در Redis نگه دارید.
- Feed هشدار انبار را با Leader Election روی یک نمونه نگه دارید.

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/locks
```

#### مشاهدهٔ مشکل

در آغاز آموزش، برنامه به این شکل است. Export شبانه تمام سفارش‌های ثبت‌شدهٔ بدون فاکتور را برمی‌دارد، Batch را بارگذاری می‌کند و سفارش‌ها را با شناسهٔ Batch علامت‌گذاری می‌کند:

```typescript
@@filename(invoices/invoice-export.job.step-1)
import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Cron } from '@nestjs/schedule';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { Database } from '../database/drizzle.js';
import { orders } from '../database/schema.js';
import { AccountingClient } from './accounting.client.js';

@Injectable()
export class InvoiceExportJob {
  private readonly logger = new Logger(InvoiceExportJob.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly accountingClient: AccountingClient,
  ) {}

  @Cron(process.env.INVOICE_EXPORT_CRON ?? '0 2 * * *', { name: 'invoice-export', timeZone: 'Europe/Warsaw' })
  async exportInvoices() {
    // Every placed order without an invoice, not "yesterday's orders": a night
    // the export didn't run is caught up the next night.
    const pending = await this.db
      .select()
      .from(orders)
      .where(and(eq(orders.status, 'placed'), isNull(orders.invoicedAt)))
      .orderBy(orders.placedAt);
    if (pending.length === 0) {
      return;
    }

    const batch = await this.accountingClient.uploadInvoices(
      pending.map((order) => ({
        orderId: order.id,
        userId: order.userId,
        total: order.total,
        placedAt: order.placedAt.toISOString(),
      })),
    );
    await this.db
      .update(orders)
      .set({ invoicedAt: new Date(), invoiceBatch: batch.batchId })
      .where(inArray(orders.id, pending.map((order) => order.id)));
    this.logger.log(`Exported ${pending.length} invoices in batch ${batch.batchId}`);
  }
}
```

سامانهٔ حسابداری هر Batch دریافتی را ثبت می‌کند؛ بنابراین اگر یک Batch دو بار بارگذاری شود، دو بار ثبت می‌شود. Job تطبیق موجودی نتیجهٔ شمارش را از انبار می‌گیرد و ثبت می‌کند:

```typescript
@@filename(inventory/stock-reconciliation.job.step-1)
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StockRepository } from './stock.repository.step-1.js';
import { WarehouseClient } from './warehouse.client.js';

@Injectable()
export class StockReconciliationJob {
  private readonly logger = new Logger(StockReconciliationJob.name);

  constructor(
    private readonly warehouseClient: WarehouseClient,
    private readonly stockRepository: StockRepository,
  ) {}

  @Cron(process.env.STOCK_RECONCILIATION_CRON ?? CronExpression.EVERY_5_MINUTES, { name: 'stock-reconciliation' })
  async reconcileStock() {
    const counts = await this.warehouseClient.stockCounts();
    const written = await this.stockRepository.writeStock(counts);
    this.logger.log(`Reconciled stock for ${written} products`);
  }
}
```

عبارت‌های Cron از Environment Variableها (با زمان‌بندی واقعی به‌عنوان پیش‌فرض) خوانده می‌شوند تا Testها و بخش [امتحان کنید](/reliability/locks#امتحان-کنید) بتوانند آن‌ها را سریع‌تر اجرا یا غیرفعال کنند. `AccountingClient` و `WarehouseClient` جایگزین دو سامانهٔ خارجی هستند و هر کدام تعداد کارهایی را که از آن‌ها خواسته شده می‌شمارند. پایگاه‌داده متعلق به خود برنامه است که با `DrizzleModule` در `app.module.ts` ثبت شده و با `@InjectDrizzle()` تزریق می‌شود.

> info **نکته** برای کوتاه‌تر شدن آموزش، مقادیر را مستقیماً از `process.env` می‌خوانیم. در یک برنامهٔ واقعی، Environment Variableها را از طریق [`@nestjs/config`](/application/configuration) با یک Schema اعتبارسنجی بارگذاری کنید تا نبود یک متغیر، برنامه را هنگام راه‌اندازی متوقف کند نه در نخستین Request، و مقادیر را از `ConfigService` بخوانید.

پیش از تغییر دادن هر چیزی، مشکل را اثبات کنید. این Test سه نمونه از برنامه را در یک Process و روی یک پایگاه‌داده (PostgreSQL درون‌پردازشی با [PGlite](https://pglite.dev) یا یک PostgreSQL Server در صورت پیکربندی) اجرا می‌کند و زمان‌بندی‌ها را روی هر سه نمونه از طریق Registry خود `@nestjs/schedule` اجرا می‌کند، درست همان‌طور که در ساعت 02:00 اجرا می‌شوند:

```typescript
@@filename(test/step-1.duplicate-runs.e2e-spec)
describe.each(targets)('three instances with plain @Cron() jobs, on %s', (_, target) => {
  let database: TestDatabase;
  let accounting: FakeAccounting;
  let warehouse: FakeWarehouse;
  let instances: TestingModule[];
  let logger: CapturingLogger;

  beforeEach(async (context) => {
    if (!target) {
      return context.skip();
    }
    database = await openDatabase(target, 'locks_step_1');
    accounting = new FakeAccounting();
    warehouse = new FakeWarehouse();
    logger = new CapturingLogger();
    instances = [];
    for (let i = 0; i < 3; i++) {
      instances.push(await startInstance({ database, module: StepOneApp, accounting, warehouse, logger }));
    }
  });
  afterEach(async () => {
    for (const app of instances ?? []) {
      await app.close();
    }
    await database?.close();
  });

  /**
   * 02:00: every instance's scheduler fires the job, through @nestjs/schedule's own
   * callback (which doesn't wait for the job to finish).
   */
  const tick = (name: string) =>
    Promise.all(instances.map((app) => app.get(SchedulerRegistry).getCronJob(name).fireOnTick()));

  it('records every invoice three times', async () => {
    await tick('invoice-export');
    await until(() => logger.matching('Exported 3 invoices').length === 3);
    const orders = ['ord_1001', 'ord_1002', 'ord_1004'];
    expect(booked(accounting)).toEqual([orders, orders, orders]);
    // The orders point at whichever batch wrote last; the accounting system has all three.
    const rows = await database.query<{ invoice_batch: string }>(
      "SELECT DISTINCT invoice_batch FROM orders WHERE status = 'placed'",
    );
    expect(rows).toHaveLength(1);
  });

  it('asks the warehouse for three full counts every five minutes', async () => {
    await tick('stock-reconciliation');
    await until(() => logger.matching('Reconciled stock').length === 3);
    expect(warehouse.counts).toBe(3);
  });
});
```

سه Batch (هر کدام با همان سه سفارش) و سه شمارش کامل. جدول `orders` پس از آن عادی به نظر می‌رسد و هر سفارش یک شناسهٔ Batch دارد؛ به همین دلیل تا زمانی که بخش حسابداری تماس نگیرد، این مشکل پنهان می‌ماند.

#### نگهداری Lockها در پایگاه‌داده

`@nestjs/locks` به‌محض Import کردن `LocksModule` روی یک In-Memory Store کار می‌کند. این Store فقط در محدودهٔ یک Process مانع از گرفتن هم‌زمان یک Lock توسط چند فراخوانی‌کننده می‌شود: سه نمونه هر کدام Store خودشان را دارند، هر سه «همان» Lock را می‌گیرند و هیچ تغییری رخ نمی‌دهد. Lockها به یک Store مشترک میان همهٔ نمونه‌ها نیاز دارند و این پکیج چنین Store آماده‌ای عرضه نمی‌کند؛ بلکه قرارداد یعنی Interface `LockStore` را تعریف می‌کند و شما آن را در یک Provider در برنامهٔ خود با پایگاه‌داده‌ای که از پیش دارید پیاده‌سازی می‌کنید.

در این بخش، این Store دو بار نشان داده شده است: ابتدا با Drizzle روی PostgreSQL (ثبت‌شده از طریق [`@nestjs/drizzle`](/data/drizzle) با Driver `pg` که مسیر اصلی آموزش است) و سپس زیر عنوان «با TypeORM» در پایان بخش، همان Store برای برنامه‌ای که ORM آن TypeORM است. یکی از این دو را انتخاب کنید یا Lockها را با [پیاده‌سازی Store روی Redis](/reliability/locks#پیادهسازی-store-روی-redis) در Redis نگه دارید. با Drizzle، هر Lock یک ردیف به‌ازای هر کلید است:

```typescript
@@filename(database/schema)
// The locks, read and written by DrizzleLockStore: one row per lock key.

export const locks = pgTable('locks', {
  key: text('key').primaryKey(),
  /** The holder's id; null once released. */
  owner: text('owner'),
  fencingToken: bigint('fencing_token', { mode: 'number' }).notNull(),
  /** On the database's clock: every instance agrees on it. */
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/** Fencing tokens for every key: a sequence never goes back, so they only grow. */
export const locksFencingTokenSeq = pgSequence('locks_fencing_token_seq');
```

ابزار drizzle-kit فایل Migration را تولید می‌کند:

```bash
$ npx drizzle-kit generate --name=locks
$ npx drizzle-kit migrate
```

```sql
@@filename(drizzle/0002_locks.sql)
CREATE SEQUENCE "public"."locks_fencing_token_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "locks" (
	"key" text PRIMARY KEY NOT NULL,
	"owner" text,
	"fencing_token" bigint NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
```

این قرارداد سه متد دارد و دو آرگومان اول هر متد، کلید Lock و `owner` هستند. پکیج برای هر بار گرفتن Lock یک شناسهٔ تصادفی برای آرگومان دوم تولید می‌کند. مدت‌زمان‌ها به‌صورت عدد صحیح و بر حسب میلی‌ثانیه ارسال می‌شوند.

- `acquire(key, owner, ttl)` اگر Lock فعالی روی کلید نباشد، کلید را می‌گیرد و Fencing Token مربوط به Lock را برمی‌گرداند. در غیر این صورت اعلام می‌کند که کلید در اختیار دیگری است. این عملیات باید Atomic باشد. از میان هر تعداد فراخوانی‌کنندهٔ هم‌زمان، فقط یکی می‌تواند کلید را بگیرد.
- `renew(key, owner, ttl)` نقش Heartbeat را دارد. اگر `owner` همچنان یک Lock فعال روی کلید داشته باشد، مهلت اعتبار Lock را از لحظهٔ فعلی به‌اندازهٔ `ttl` تعیین می‌کند. پکیج تا زمانی که Lock در اختیار دارنده است، هر `ttl / 3` یک بار این متد را فراخوانی می‌کند.
- `release(key, owner)` در صورتی که `owner` همچنان دارندهٔ Lock باشد، آن را پس می‌دهد.

بررسی «در صورتی که `owner` همچنان دارندهٔ Lock باشد» باید در همان دستور نوشتن انجام شود: اگر ابتدا این شرط را در یک عملیات خواندن جداگانه بررسی کنید، ممکن است در فاصلهٔ بین خواندن و نوشتن، نمونهٔ دیگری Lock را بگیرد. همچنین Store مقدار `ttl` را با ساعت خودش می‌سنجد تا همهٔ نمونه‌ها صرف‌نظر از ساعت محلی خود بر زمان انقضای یک Lock توافق داشته باشند. در Drizzle، این کار شامل یک Insert شرطی و دو Update شرطی است:

```typescript
@@filename(database/drizzle-lock.store)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { LocksStorage, type LockAcquireResult, type LockStore } from '@nestjs/locks';
import { and, eq, gt, sql } from 'drizzle-orm';
import type { Database } from './drizzle.js';
import { locks } from './schema.js';

/** `ttl` from now, on the database's clock. */
const expiresIn = (ttl: number) => sql`clock_timestamp() + ${ttl} * interval '1 millisecond'`;

/** The lock on `key`, if `owner` still holds it: the compare-and-set of renew() and release(). */
const heldBy = (key: string, owner: string) =>
  and(eq(locks.key, key), eq(locks.owner, owner), gt(locks.expiresAt, sql`clock_timestamp()`));

@Injectable()
export class DrizzleLockStore implements LockStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: LocksStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(key: string, owner: string, ttl: number): Promise<LockAcquireResult> {
    // One statement: insert the lock, or take over a released or expired one. Of any number
    // of concurrent callers, one inserts or updates the row; the others find it held.
    const [row] = await this.db
      .insert(locks)
      .values({ key, owner, fencingToken: sql`nextval('locks_fencing_token_seq')`, expiresAt: expiresIn(ttl) })
      .onConflictDoUpdate({
        target: locks.key,
        // nextval() here runs after the row is locked: a later holder always gets a
        // greater token than the one before it. The row's own token is the floor, so a
        // sequence that went back (a restore, a failover) can't hand a key an old token.
        set: {
          owner,
          fencingToken: sql`greatest(nextval('locks_fencing_token_seq'), ${locks.fencingToken} + 1)`,
          expiresAt: expiresIn(ttl),
        },
        setWhere: sql`${locks.owner} is null or ${locks.expiresAt} <= clock_timestamp()`,
      })
      .returning({ fencingToken: locks.fencingToken });
    return row ? { acquired: true, fencingToken: row.fencingToken } : { acquired: false };
  }

  async renew(key: string, owner: string, ttl: number): Promise<boolean> {
    const rows = await this.db
      .update(locks)
      .set({ expiresAt: expiresIn(ttl) })
      .where(heldBy(key, owner))
      .returning({ key: locks.key });
    return rows.length === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    // Keep the row, so the next acquire() always takes the update path above, whose token is
    // drawn after the row is locked.
    const rows = await this.db
      .update(locks)
      .set({ owner: null })
      .where(heldBy(key, owner))
      .returning({ key: locks.key });
    return rows.length === 1;
  }
}
```

چند نکته دربارهٔ این Store:

- **`acquire()` یک دستور واحد است.** اگر ردیفی برای کلید وجود نداشته باشد، عملیات Insert کلید را در اختیار فراخوانی‌کننده می‌گذارد؛ `ON CONFLICT DO UPDATE` با شرط `WHERE` خود یک ردیف آزادشده یا منقضی‌شده را تصاحب می‌کند و PostgreSQL پس از قفل کردن ردیف آن شرط `WHERE` را دوباره بررسی می‌کند. از میان فراخوانی‌کنندگانی که برای گرفتن یک کلید رقابت می‌کنند، فقط یکی ردیف را دریافت می‌کند و بقیه چیزی دریافت نمی‌کنند. اجرای `SELECT` و سپس `INSERT` به چند فراخوانی‌کننده اجازهٔ ورود می‌داد.
- **Fencing Token از یک Sequence گرفته می‌شود**. این کار در همان دستور و پس از قفل شدن ردیف انجام می‌شود. مقدار Sequence هرگز کاهش نمی‌یابد. پس هر بار که کلیدی را می‌گیرید، حتی پس از آزاد شدن یا انقضای Lock، مقدار Token از مقدار قبلی بیشتر است. چون حتی فراخوانی‌کننده‌ای که در رقابت شکست می‌خورد هم یک مقدار مصرف می‌کند، بین مقادیر فاصله می‌افتد. این فاصله اهمیتی ندارد. تابع `greatest()` مقدار Token خود ردیف را حد پایین مقدار بعدی قرار می‌دهد: اگر Sequence به هر دلیلی به عقب برگردد (بازیابی از نسخهٔ پشتیبان یا Failover به یک Replica عقب‌مانده)، یک کلید باز هم نمی‌تواند Token تکراری بگیرد. بخش [حفاظت از نوشتن‌ها با Fencing](/reliability/locks#حفاظت-از-نوشتنها-با-fencing) کاربرد این Token را نشان می‌دهد.
- **`release()` ردیف را نگه می‌دارد** و Owner را پاک می‌کند تا دفعهٔ بعد همیشه برای گرفتن کلید از Update استفاده شود. اگر ردیف حذف می‌شد، ممکن بود یک عملیات Insert که Token خود را زودتر گرفته بود، پس از اینکه دارندهٔ بعدی کلید را آزاد کرد، آن را بگیرد و Token کوچک‌تری برگرداند.
- **`clock_timestamp()`** به‌جای `now()`: تابع `now()` زمان شروع Transaction است که انقضای یک Lock نباید به آن وابسته باشد.
- چرا به‌جای `pg_advisory_lock()` از جدول استفاده می‌کنیم؟ یک Advisory Lock به Session وابسته است؛ بنابراین دارنده باید برای کل بخش بحرانی یک اتصال را از Pool در اختیار نگه دارد، هنگام قطع آن اتصال بدون اطلاع Lock را از دست می‌دهد، نمی‌تواند آن را تمدید کند و Fencing Token هم دریافت نمی‌کند. اگر دارنده متوقف شود، Lock هم منقضی نمی‌شود. یک ردیف تمام این‌ها را از طریق هر Pool فراهم می‌کند.

پکیج این قرارداد را در قالب یک مجموعهٔ Test عرضه می‌کند تا پیش از اتکا به Store از درستی عملکرد آن مطمئن شوید. `lockStoreContract()` موارد Test را برای هر Test Runner برمی‌گرداند و `concurrent: true` رقابت‌های هم‌روند را اضافه می‌کند:

```typescript
@@filename(test/step-2.drizzle-lock-store.e2e-spec)
describe('DrizzleLockStore on PGlite, the LockStore contract', () => {
  const client = new PGlite();
  const db = drizzlePglite({ client }) as unknown as Database;
  beforeAll(() => migratePglite(db as never, { migrationsFolder }));
  afterAll(() => client.close());

  // The concurrency cases run too; with one connection, PGlite runs them one statement at a time.
  const cases = lockStoreContract(() => new DrizzleLockStore(db, new LocksStorage()), { concurrent: true });
  for (const c of cases) {
    it(c.name, c.run);
  }
});
```

پروژهٔ نمونه همین مجموعه را روی یک PostgreSQL Server با یک Pool دارای 20 اتصال و 32 فراخوانی‌کنندهٔ رقیب اجرا می‌کند، جایی که دستورات واقعاً هم‌پوشانی دارند. آن را به همین شکل در CI روی نسخهٔ PostgreSQL محیط Production اجرا کنید.

اکنون Module و Store را در کنار `DrizzleModule` برنامه ثبت کنید. Store یک Provider ساده است؛ Constructor آن، Store را ثبت می‌کند، بنابراین نیازی به پیکربندی اضافه نیست:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { LocksModule } from '@nestjs/locks';
import { ScheduleModule } from '@nestjs/schedule';
import { drizzle } from 'drizzle-orm/node-postgres';
import { DrizzleLockStore } from './database/drizzle-lock.store.js';
import * as schema from './database/schema.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';

@Module({
  imports: [
    // A pg pool on DATABASE_URL, closed in onApplicationShutdown(), after running jobs
    // finished and handed their locks back. The jobs and the store inject it with @InjectDrizzle().
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    ScheduleModule.forRoot(),
    LocksModule.forRoot(),
    InvoicesModule,
    InventoryModule,
  ],
  providers: [DrizzleLockStore],
})
export class AppModule {}
```

`LocksModule.forRoot()` گزینه‌های `ttl` (پیش‌فرض `'30s'`: مدت اعتبار Lock بدون تمدید که تعیین می‌کند در صورت خرابی یک نمونه، نمونهٔ دیگر چه زمانی کار را تحویل می‌گیرد)، `storeTimeout` (پیش‌فرض `'10s'`: حداکثر زمان انتظار برای هر فراخوانی Store پیش از اعلام خطا، تا پاسخ ندادن Store باعث معطل ماندن Job، Request یا فرایند خاموش شدن برنامه نشود)، `clock` برای Testها و `allowInMemoryStorage` را می‌پذیرد. `forRootAsync()` همین گزینه‌ها را از یک Factory می‌گیرد. این Module سراسری است، بنابراین `Locks`، `LocksContext` و `LocksStorage` همه‌جا در دسترس‌اند. هنگام مقداردهی اولیه، نام Store مورد استفاده را Log می‌کند:

```bash
[Nest] 1270  - 09/24/2026, 9:44:02 AM     LOG [LocksModule] LocksStorage: DrizzleLockStore
```

اگر چیزی ثبت نشده باشد، این خط `InMemoryLockStore` و معنای آن را اعلام می‌کند. در حالت `NODE_ENV=production` و بدون Store ثبت‌شده، برنامه شروع نمی‌شود، زیرا در حافظه هر نمونه همان Lock را می‌گیرد و همان Job را اجرا می‌کند:

```bash
Error: LocksStorage: no LockStore is registered, and NODE_ENV is "production": in memory, a lock only excludes callers in this process, so every instance of the app would take the same lock and run the same job. Implement LockStore in a provider that injects LocksStorage and calls `storage.registerSource(this)` in its constructor, or set `allowInMemoryStorage: true` in the LocksModule options to run in memory anyway (one instance).
```

**با TypeORM.** همان Store برای برنامه‌ای که ORM آن TypeORM است، روی همان جدول و Sequence. Drizzle همچنان مسیر اصلی آموزش است: این Store را به‌جای Store بالا انتخاب کنید، نه در کنار آن. جدول یک Entity است و هر ستون نوع خود را صریح اعلام می‌کند تا TypeORM CLI (که آن را بدون Decorator Metadata بارگذاری می‌کند) همان Schema برنامه را ببیند:

```typescript
@@filename(typeorm/lock.entity)
import { Column, Entity, PrimaryColumn } from 'typeorm';

// The locks table, read and written by TypeOrmLockStore: the same table as the Drizzle
// schema in src/database/schema.ts. Every column states its type, so the entity loads the
// same with or without emitted decorator metadata (the TypeORM CLI runs it through tsx,
// which emits none).

@Entity('locks')
export class LockEntity {
  @PrimaryColumn({ type: 'text' })
  key: string;

  /** The holder's id; null once released. */
  @Column({ type: 'text', nullable: true })
  owner: string | null;

  /** Drawn from locks_fencing_token_seq, which the migration creates. `pg` returns a bigint as a string. */
  @Column({ type: 'bigint', name: 'fencing_token' })
  fencingToken: string;

  /** On the database's clock: every instance agrees on it. */
  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;
}
```

TypeORM CLI و `TypeOrmModule` یک مجموعه گزینهٔ مشترک در فایل Data Source دارند:

```typescript
@@filename(typeorm/data-source)
import { DataSource, type DataSourceOptions } from 'typeorm';
import { LockEntity } from './lock.entity.js';
import { Locks1790321710846 } from './migrations/1790321710846-Locks.js';

/** What the application's TypeOrmModule and the TypeORM CLI share. */
export const dataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [LockEntity],
  migrations: [Locks1790321710846],
} satisfies DataSourceOptions;

// The TypeORM CLI's data source: `migration:generate` compares the entities with this database.
export default new DataSource(dataSourceOptions);
```

Migration را از روی Entity روی پایگاه‌داده‌ای بسازید که Migrationهای قبلی شما روی آن اعمال شده‌اند. CLI به یک TypeScript Loader برای فایل Data Source نیاز دارد؛ در اینجا از `tsx` استفاده شده است:

```bash
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Locks -d src/typeorm/data-source.ts --pretty
Migration /store/src/typeorm/migrations/1790321710846-Locks.ts has been generated successfully.
```

TypeORM هیچ Entity برای Sequence ندارد؛ بنابراین Migration تولیدشده تنها جدول را می‌سازد. Sequence را خودتان پیش از جدول به آن اضافه کنید و در `down()` حذفش کنید:

```typescript
@@filename(typeorm/migrations/1790321710846-Locks)
import { MigrationInterface, QueryRunner } from "typeorm";

export class Locks1790321710846 implements MigrationInterface {
    name = 'Locks1790321710846'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Added by hand: TypeORM has no entity for a sequence, so the CLI doesn't generate it.
        await queryRunner.query(`
            CREATE SEQUENCE "locks_fencing_token_seq"
        `);
        await queryRunner.query(`
            CREATE TABLE "locks" (
                "key" text NOT NULL,
                "owner" text,
                "fencing_token" bigint NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                CONSTRAINT "PK_c6e1e10d298aec42ba087dd57e5" PRIMARY KEY ("key")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE "locks"
        `);
        await queryRunner.query(`
            DROP SEQUENCE "locks_fencing_token_seq"
        `);
    }

}
```

بخش `migrations` در Data Source آن را فهرست می‌کند. آن را اعمال کنید و بررسی کنید که Entity و پایگاه‌داده با هم منطبق‌اند. این بررسی Sequenceها را مقایسه نمی‌کند، بنابراین مورد اضافه‌شده تغییر محسوب نمی‌شود:

```bash
$ npx tsx ./node_modules/typeorm/cli.js migration:run -d src/typeorm/data-source.ts
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Check -d src/typeorm/data-source.ts --check
No changes in database schema were found
```

اکنون Store، با همان قواعد Store مربوط به Drizzle:

```typescript
@@filename(typeorm/typeorm-lock.store)
import { Injectable } from '@nestjs/common';
import { LocksStorage, type LockAcquireResult, type LockStore } from '@nestjs/locks';
import { DataSource } from 'typeorm';
import { LockEntity } from './lock.entity.js';

/** `ttl` from now, on the database's clock. */
const EXPIRES_IN = "clock_timestamp() + :ttl * interval '1 millisecond'";

/** The lock on `key`, if `owner` still holds it: the compare-and-set of renew() and release(). */
const HELD_BY = 'key = :key AND owner = :owner AND expires_at > clock_timestamp()';

@Injectable()
export class TypeOrmLockStore implements LockStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: LocksStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(key: string, owner: string, ttl: number): Promise<LockAcquireResult> {
    // One statement: insert the lock, or take over a released or expired one. It is SQL
    // because the takeover draws its token from the locked row, which orUpdate() can't
    // express: it sets each column from EXCLUDED, whose nextval() ran before the row lock.
    const rows: { fencing_token: string }[] = await this.dataSource.query(
      `INSERT INTO locks (key, owner, fencing_token, expires_at)
       VALUES ($1, $2, nextval('locks_fencing_token_seq'), clock_timestamp() + $3 * interval '1 millisecond')
       ON CONFLICT (key) DO UPDATE SET
         owner = EXCLUDED.owner,
         fencing_token = greatest(nextval('locks_fencing_token_seq'), locks.fencing_token + 1),
         expires_at = clock_timestamp() + $3 * interval '1 millisecond'
       WHERE locks.owner IS NULL OR locks.expires_at <= clock_timestamp()
       RETURNING fencing_token`,
      [key, owner, ttl],
    );
    const [row] = rows;
    // `pg` returns a bigint as a string; the package takes the token as a number.
    return row ? { acquired: true, fencingToken: Number(row.fencing_token) } : { acquired: false };
  }

  async renew(key: string, owner: string, ttl: number): Promise<boolean> {
    const { affected } = await this.dataSource
      .createQueryBuilder()
      .update(LockEntity)
      .set({ expiresAt: () => EXPIRES_IN })
      .where(HELD_BY, { key, owner, ttl })
      .execute();
    return affected === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    // Keep the row, so the next acquire() always takes the update path above, whose token is
    // drawn after the row is locked.
    const { affected } = await this.dataSource
      .createQueryBuilder()
      .update(LockEntity)
      .set({ owner: null })
      .where(HELD_BY, { key, owner })
      .execute();
    return affected === 1;
  }
}
```

- **`acquire()` تنها دستوری است که به‌صورت SQL نوشته می‌شود**، از طریق `dataSource.query()`. متد `orUpdate()` در Insert Query Builder یک `ON CONFLICT DO UPDATE` با `WHERE` در گزینهٔ `overwriteCondition` می‌نویسد، اما تمام ستون‌ها را از `EXCLUDED` تنظیم می‌کند: در این حالت Token همان مقداری خواهد بود که Insert پیش از Row Lock گرفته است و ممکن است دارندهٔ بعدی کلید پیش‌تر Token بزرگ‌تری دریافت کرده باشد. SQL آن را در `SET` و پس از Row Lock می‌گیرد، دقیقاً مانند Drizzle Store.
- **`renew()` و `release()`** با Update Query Builder و قرار دادن Owner و انقضا در `WHERE` نوشته می‌شوند و `affected` را می‌خوانند. هرگز از `save()` استفاده نکنید و پیش از نوشتن هم `findOneBy()` را فراخوانی نکنید. اگر ابتدا داده‌ها را بخوانید، ممکن است در فاصلهٔ خواندن و نوشتن، نمونهٔ دیگری Lock را بگیرد.
- **Token با `Number()` تبدیل می‌شود.** Driver `pg` ستون `bigint` را به‌صورت رشته برمی‌گرداند و پکیج یک Token رشته‌ای را رد می‌کند.
- **استفاده از آن** به‌جای Drizzle Store: `TypeOrmModule.forRoot(dataSourceOptions)` در `AppModule` و `TypeOrmLockStore` در Providerهای آن به‌جای `DrizzleLockStore`. این Store شیء `DataSource` ارائه‌شده توسط `TypeOrmModule` را تزریق می‌کند و خط راه‌اندازی نام `TypeOrmLockStore` را چاپ می‌کند.

مجموعهٔ Contract Test بدون تغییر و همراه با Testهای هم‌روندی روی آن اجرا می‌شود. TypeORM از طریق `pg` متصل می‌شود؛ بنابراین برای اجرای این مجموعه به یک PostgreSQL Server نیاز است و در نبود آن، Testها اجرا نمی‌شوند. سه مورد Test دیگر بررسی می‌کنند که Tokenهای یک کلید پس از عقب رفتن Sequence همچنان رشد کنند، Entity و Migration با هم منطبق باشند (همان کاری که `migration:generate --check` انجام می‌دهد) و Store هنگام قرار گرفتن در یک Module خودش را ثبت کند:

```typescript
@@filename(test/typeorm-lock.store.e2e-spec)
/**
 * TypeOrmLockStore against the package's contract suite (`@nestjs/locks/testing`), on
 * PostgreSQL (the server in SQL_TEST_PG_URL, else a throwaway local cluster; see
 * test-support/postgres.ts), with the migration the TypeORM CLI generated. A pool, so the
 * concurrency cases race for real. Skipped, with the reason, without a server.
 */
import { Logger } from '@nestjs/common';
import { LocksModule, LocksStorage } from '@nestjs/locks';
import { lockStoreContract } from '@nestjs/locks/testing';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { startPostgres } from '../../../test-support/postgres.js';
import { dataSourceOptions } from '../src/typeorm/data-source.js';
import { TypeOrmLockStore } from '../src/typeorm/typeorm-lock.store.js';

const { postgres, reason } = await startPostgres();
afterAll(() => postgres?.stop());

describe.skipIf(!postgres)(`TypeOrmLockStore on PostgreSQL${postgres ? '' : ` (skipped: ${reason})`}`, () => {
  let dataSource: DataSource;
  let url: string;

  beforeAll(async () => {
    url = await postgres!.createDatabase('locks_typeorm_store');
    dataSource = await new DataSource({ ...dataSourceOptions, url, poolSize: 20 }).initialize();
    await dataSource.runMigrations();
  });
  afterAll(() => dataSource?.destroy());

  describe('the LockStore contract', () => {
    // The expiry cases wait in real time: the store reads the database's clock.
    const cases = lockStoreContract(() => new TypeOrmLockStore(dataSource, new LocksStorage()), { concurrent: { callers: 32 } });
    for (const c of cases) {
      it(c.name, c.run);
    }
  });

  it("keeps a key's tokens growing after the sequence went back (a restore, a failover to a lagging replica)", async () => {
    const store = new TypeOrmLockStore(dataSource, new LocksStorage());
    const key = `reset-${Date.now()}`;
    await dataSource.query("SELECT setval('locks_fencing_token_seq', 1000)");
    const before = await store.acquire(key, 'a', 5_000);
    expect(before.acquired).toBe(true);
    expect(await store.release(key, 'a')).toBe(true);
    await dataSource.query('ALTER SEQUENCE locks_fencing_token_seq RESTART WITH 1');
    const after = await store.acquire(key, 'b', 5_000);
    expect(after.acquired).toBe(true);
    expect((after as { fencingToken: number }).fencingToken).toBeGreaterThan((before as { fencingToken: number }).fencingToken);
  });

  it('has a migration that matches the entity (what `migration:generate --check` checks)', async () => {
    const { upQueries } = await dataSource.driver.createSchemaBuilder().log();
    expect(upQueries.map((query) => query.query)).toEqual([]);
  });

  it('registers itself when provided in a module', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const app = await Test.createTestingModule({
      imports: [TypeOrmModule.forRoot({ ...dataSourceOptions, url }), LocksModule.forRoot()],
      providers: [TypeOrmLockStore],
    }).compile();
    await app.init();
    try {
      expect(app.get(LocksStorage).source).toBe(app.get(TypeOrmLockStore));
      expect(log).toHaveBeenCalledWith('LocksStorage: TypeOrmLockStore');
    } finally {
      log.mockRestore();
      await app.close();
    }
  });
});
```

> info **نکته** از Prisma استفاده می‌کنید؟ بخش [قرارداد Store](/reliability/locks#قرارداد-store) پس از آموزش فهرست تضمین‌های لازم و نحوهٔ پیاده‌سازی متد‌های Atomic را در Prisma نشان می‌دهد. Store خود را با همان موارد آزمایش کنید.

#### اجرای هر Job روی یک نمونه

Decorator `@OnOneInstance()` را کنار `@Cron()` به هر دو Job اضافه کنید:

```typescript
@@filename(invoices/invoice-export.job.step-3)
import { OnOneInstance } from '@nestjs/locks';
import { Cron } from '@nestjs/schedule';
```

```typescript
@@filename(invoices/invoice-export.job.step-3)
@Cron(process.env.INVOICE_EXPORT_CRON ?? '0 2 * * *', { name: 'invoice-export', timeZone: 'Europe/Warsaw' })
@OnOneInstance({ key: 'invoices:nightly-export' })
async exportInvoices() {
```

```typescript
@@filename(inventory/stock-reconciliation.job.step-3)
@Cron(process.env.STOCK_RECONCILIATION_CRON ?? CronExpression.EVERY_5_MINUTES, { name: 'stock-reconciliation' })
@OnOneInstance({ key: 'inventory:stock-reconciliation' })
async reconcileStock() {
```

این تمام تغییر لازم است. عملکرد آن:

- **نخستین نمونه‌ای که Scheduler آن Job را اجرا کند، Lease آن Job را می‌گیرد** (یک Lock به نام کلید با پسوند `:owner`) و تا زمانی که زنده است هر `ttl / 3` آن را تمدید می‌کند. همین نمونه این Tick و تمام Tickهای بعدی را اجرا می‌کند.
- **روی سایر نمونه‌ها، از Tick صرف‌نظر می‌شود**: فراخوانی بدون اجرای متد به نتیجه می‌رسد، یک خط Debug دلیل آن را اعلام می‌کند و `LocksEvents.jobSkips$` آن را گزارش می‌دهد ([رویدادها](/reliability/locks#رویدادها)). چیزی در صف قرار نمی‌گیرد؛ خود زمان‌بندی Job ملاک است.
- **هنگامی که دارنده از کار بیفتد**، تمدید را متوقف می‌کند، Lease پس از `ttl` (30 ثانیه) منقضی می‌شود و هر نمونه‌ای که پس از انقضای Lease زودتر به Tick بعدی برسد، Job را تحویل می‌گیرد. هنگامی که دارنده به‌طور عادی خاموش شود، اجراهای در جریان را به پایان می‌رساند، Lease را پس می‌دهد و Tick بعدی در هر نمونه‌ای آن را می‌گیرد.
- **Decoratorها متد را Wrap می‌کنند.** `@nestjs/schedule` Patch نمی‌شود و از وجود آن‌ها بی‌خبر است: Explorer آن، Metadata مربوط به `@Cron()` را روی Wrapper (صرف‌نظر از ترتیب Decoratorها) پیدا می‌کند و Wrapper را فراخوانی می‌کند، و Wrapper از `LocksModule` می‌پرسد آیا این فراخوانی مجاز به اجرا است یا نه. Jobهای `@Interval()` و `@Timeout()` و همچنین فراخوانی مستقیم متد توسط خودتان به همین شکل کار می‌کنند.
- **کلید** به‌صورت پیش‌فرض `ClassName.methodName` است. آن را روی تمام Jobهایی که هرگز نباید دو بار اجرا شوند به‌صورت صریح تنظیم کنید: تغییر نام کلاس یا متد مقدار پیش‌فرض را تغییر می‌دهد و در طول یک Rolling Deploy نمونه‌های قدیمی و جدید هر کدام Job را یک بار اجرا می‌کنند. اگر دو Job کلید پیش‌فرض یکسانی داشته باشند، هنگام راه‌اندازی خطا رخ می‌دهد. اگر کلید یک Job با کلید Lease یک Job دیگر (`<key>:owner`) یا با کلید یک Leader Election یکی باشد نیز همین خطا رخ می‌دهد، چون در غیر این صورت بدون هیچ هشداری مانع اجرای یکدیگر می‌شوند.

مالکیت به‌عمد پایدار است. رقابت در هر Tick ساده‌تر بود، اما زمان وقوع هر Tick در همهٔ نمونه‌ها دقیقاً یکسان نیست: ساعت نمونه‌ها ده‌ها میلی‌ثانیه با هم اختلاف دارد؛ بنابراین اگر برای هر Tick یک Lock می‌گرفتیم، باید آن را پس از پایان اجرا به‌اندازهٔ اختلاف ساعت‌ها نگه می‌داشتیم و برای Jobهای سریع هم باید «زمان اجرا» را ثبت می‌کردیم تا نمونه‌ای که ساعتش عقب است همان Tick را دوباره اجرا نکند. با نگه داشتن Lease بین Tickها، هیچ‌یک از این پیچیدگی‌ها پیش نمی‌آید. در عوض، همهٔ Tickهای یک Job روی یک نمونه اجرا می‌شوند که برای Jobهای زمان‌بندی‌شده به‌ندرت مشکل‌ساز است.

تکلیف Tickهایی که هیچ‌کس اجرا نمی‌کند چیست؟ در زمانی که دارنده از دسترس خارج است، تا مدت `ttl` از Tickها صرف‌نظر می‌شود و ممکن است زمان اجرای Export شبانه با همان سی ثانیه مصادف شود. **Tickهای ازدست‌رفته جبران نمی‌شوند**: هیچ چیزی آخرین زمان اجرای یک Job را ثبت نمی‌کند. Jobها را طوری بنویسید که تمام کارهای سررسیدشده را انجام دهند نه فقط «کارهای دیروز» را. Export تمام سفارش‌های بدون فاکتور را برمی‌دارد، بنابراین اگر یک شب اجرا نشود، شب بعد کارهای عقب‌مانده را هم انجام می‌دهد؛ Job تطبیق موجودی نتیجهٔ شمارش فعلی را ثبت می‌کند، پس با از دست رفتن یک Tick، داده‌ها فقط پنج دقیقه دیرتر به‌روز می‌شوند. اگر Job در هر Tick کار متفاوتی انجام دهد، زمان آخرین اجرا را در جدول خودش نگه می‌دارد.

Test بخش [مشاهدهٔ مشکل](/reliability/locks#مشاهدهٔ-مشکل) اکنون با Jobهای جدید و Store هر فاکتور را یک بار ثبت می‌کند و Test مربوط به توقف تمدید یک نمونه (ساعت آن ثابت می‌ماند، گویی Process متوقف شده) تحویل کار به نمونهٔ دیگر را نشان می‌دهد:

```typescript
@@filename(test/step-3.one-instance.e2e-spec)
it('records every invoice once, and counts the stock once per tick', async () => {
  const apps = [await start(), await start(), await start()];
  await tick(apps, 'export');
  expect(booked(accounting)).toEqual([['ord_1001', 'ord_1002', 'ord_1004']]);
  await tick(apps, 'reconcile');
  await tick(apps, 'reconcile');
  expect(warehouse.counts).toBe(2);
  expect(logger.matching(/runs on this instance \(lease "inventory:stock-reconciliation:owner"/)).toHaveLength(1);
  expect(logger.matching('Skipped StockReconciliationJob.reconcileStock: it runs on another instance')).toHaveLength(4);
});
```

```typescript
@@filename(test/step-3.one-instance.e2e-spec)
it('moves the job to another instance when its owner dies, after ttl', async () => {
  // A's clock stands still: it stops renewing, as if its process died.
  const crashed = await start({ clock: new ManualLockClock(), ttl: '1s' });
  const survivor = await start({ ttl: '1s' });
  await tick([crashed, survivor], 'export');
  expect(booked(accounting)).toHaveLength(1);

  await database.query("INSERT INTO orders (id, user_id, items, total, status, placed_at) VALUES ('ord_1005', 'usr_dave', '[]', 999, 'placed', now())");
  expect(await survivor.get(InvoiceExportJob).exportInvoices()).toBeUndefined(); // the lease is still A's
  await sleep(1_200); // the database's clock passes A's lease
  await survivor.get(InvoiceExportJob).exportInvoices();
  expect(booked(accounting)).toEqual([['ord_1001', 'ord_1002', 'ord_1004'], ['ord_1005']]);
});
```

`ManualLockClock` ساعت مخصوص پکیج برای Testها است: تنها زمانی حرکت می‌کند که به آن گفته شود. نمونه‌ای که از این ساعت استفاده می‌کند هرگز Lockهایش را تمدید نمی‌کند؛ بنابراین پایگاه‌داده با ساعت خودش Lockهای آن نمونه را پس از `ttl` منقضی می‌کند.

#### جلوگیری از هم‌پوشانی یک اجرای طولانی با خودش

`@OnOneInstance()` تطبیق موجودی را روی یک نمونه متمرکز می‌کند، اما مانع شروع شمارش بعدی توسط همان نمونه درحالی‌که شمارش قبلی هنوز تمام نشده است نمی‌شود، همان‌طور که یک `@Cron()` ساده نیز مانع نمی‌شود. در پایان ماه شمارش بیش از پنج دقیقه طول می‌کشد، بنابراین درخواست دوم و سپس سوم برای شمارش کامل به انبار می‌رسد. `@WithoutOverlapping()` را اضافه کنید:

```typescript
@@filename(inventory/stock-reconciliation.job.step-4)
@Cron(process.env.STOCK_RECONCILIATION_CRON ?? CronExpression.EVERY_5_MINUTES, { name: 'stock-reconciliation' })
@OnOneInstance({ key: 'inventory:stock-reconciliation' })
@WithoutOverlapping()
async reconcileStock() {
```

اکنون هر اجرا یک Lock دوم با همان کلید می‌گیرد (دو Decorator روی یک متد همان کلید را به اشتراک می‌گذارند)، آن را برای تمام مدت اجرا نگه می‌دارد و تمدید می‌کند و هنگام پایان اجرا آزادش می‌کند. اگر در زمان یک Tick، Lock در اختیار باشد، آن Tick روی این نمونه یا هر نمونهٔ دیگر نادیده گرفته می‌شود: از Tickهای حین یک شمارش طولانی صرف‌نظر می‌شود و نخستین Tick پس از پایان آن اجرا می‌شود. اگر اجرا به‌طور ناگهانی متوقف شود، Lock پس از `ttl` منقضی می‌شود و Tick بعدی اجرا می‌شود. `@WithoutOverlapping()` به‌تنهایی (بدون `@OnOneInstance()`) به معنای «هر نمونه‌ای، در هر لحظه تنها یک اجرا» است.

این Test دو نمونه را با یک `ManualLockClock` مشترک اجرا می‌کند، شمارش را ناتمام نگه می‌دارد و ساعت را به‌اندازهٔ سه Tick جلو می‌برد:

```typescript
@@filename(test/step-4.without-overlapping.e2e-spec)
it('with @WithoutOverlapping(), every tick during the run is skipped, then the next one runs', async () => {
  const [owner, other] = [await start(StepFourJob), await start(StepFourJob)];
  const slow = warehouse.pauseNext();
  const first = owner!.reconcileStock();
  await until(() => warehouse.counts === 1);
  for (let tick = 0; tick < 3; tick++) {
    await clock.advance('5m'); // the run goes on, its locks renewed
    await Promise.all([owner!.reconcileStock(), other!.reconcileStock()]);
  }
  expect(warehouse.counts).toBe(1);
  expect(logger.matching('Skipped StockReconciliationJob.reconcileStock: a run is still in progress')).toHaveLength(3);
  expect(logger.matching('Skipped StockReconciliationJob.reconcileStock: it runs on another instance')).toHaveLength(3);
  slow.resume();
  await first;
  await clock.advance('5m');
  await Promise.all([owner!.reconcileStock(), other!.reconcileStock()]);
  expect(warehouse.counts).toBe(2);
});
```

`clock.advance('5m')` تمام تمدیدهایی را که در طول مسیر سررسید می‌شوند به‌ترتیب اجرا می‌کند و منتظر رسیدن هر کدام به Store می‌ماند؛ بنابراین پانزده دقیقه از یک اجرای طولانی تنها یک لحظه طول می‌کشد، درحالی‌که Lockهای اجرا در تمام مدت تمدید شده‌اند.

#### حفاظت از نوشتن‌ها با Fencing

یک Lease نمی‌تواند دارنده‌ای را که متوقف شده است مهار کند. تطبیق موجودی را روی نمونهٔ A در نظر بگیرید: شمارش‌ها را از انبار می‌خواند (غذای خشک سالمون: 12)، و سپس A در یک Stop-the-World Garbage Collection، یک Swap، یک VM Migration یا یک Debugger متوقف می‌شود و تمدید را ادامه نمی‌دهد. سی ثانیه بعد پایگاه‌داده Lockهای آن را منقضی می‌کند و B در Tick بعدی Job را تحویل می‌گیرد: شمارش‌های تازه‌تر را می‌خواند (از آن زمان سه بسته فروخته و ارسال شده است: غذای خشک سالمون: 9) و آن‌ها را می‌نویسد. سپس A بیدار می‌شود و اجرای خود را با شمارش‌هایی که پیش از توقف خوانده بود به پایان می‌رساند. موجودی غذای خشک سالمون دوباره به 12 می‌رسد و فروشگاه سه بسته‌ای را می‌فروشد که ندارد.

وقتی پایگاه‌داده درخواست تمدید بعدی A را رد می‌کند، Signal این نمونه Abort می‌شود، اما اگر عملیات نوشتن پیش‌تر آغاز شده باشد، به پایان می‌رسد. به محدودهٔ تضمین‌های Lease توجه کنید. هر دارنده مهلت خود را از زمان ارسال آخرین درخواست تمدیدی که Store تأیید کرده است محاسبه می‌کند. این مهلت به‌اندازهٔ `ttl` است و پیش از پردازش درخواست در Store شروع می‌شود. بنابراین دارنده‌ای که در حال اجراست، حداکثر تا زمان انقضای Lock در Store از آن دست می‌کشد و Signal آن پیش از آنکه نمونهٔ دیگری بتواند کلید را بگیرد Abort می‌شود. خطر فقط زمانی وجود دارد که دارنده در حال اجرا نباشد (مکث کرده باشد، متوقف شده باشد یا Event Loop آن مسدود شده باشد). از زمان انقضای Lock در Store تا زمان ازسرگیری اجرا، دارنده همچنان تصور می‌کند Lock را در اختیار دارد. **Fencing Token** جلوی نوشتن داده‌های این دارنده را می‌گیرد. هر بار که کلیدی را می‌گیرید، Token آن از تمام Tokenهای قبلی همان کلید بزرگ‌تر است. منبعی که داده‌ها در آن نوشته می‌شوند، بزرگ‌ترین Token دریافتی را نگه می‌دارد و Tokenهای کوچک‌تر را رد می‌کند. چون Token نمونهٔ A از Token نمونهٔ B کوچک‌تر است، عملیات نوشتن دیرهنگام A هیچ داده‌ای را به‌روز نمی‌کند.

یک ستون برای آن به جدول محصولات اضافه می‌شود:

```typescript
@@filename(database/schema)
export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** In cents. */
  price: integer('price').notNull(),
  inStock: integer('in_stock').notNull(),
  /** The fencing token of the stock reconciliation run that last wrote `inStock`. */
  stockFencingToken: bigint('stock_fencing_token', { mode: 'number' }).notNull().default(0),
});
```

```bash
$ npx drizzle-kit generate --name=stock_fencing_token
$ npx drizzle-kit migrate
```

```sql
@@filename(drizzle/0003_stock_fencing_token.sql)
ALTER TABLE "products" ADD COLUMN "stock_fencing_token" bigint DEFAULT 0 NOT NULL;
```

Repository فقط در صورتی موجودی یک محصول را ثبت می‌کند که پیش‌تر هیچ اجرایی با Token بزرگ‌تر موجودی آن محصول را ثبت نکرده باشد. در همان دستور، Token این اجرا را هم ثبت می‌کند:

```typescript
@@filename(inventory/stock.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, lte } from 'drizzle-orm';
import type { Database } from '../database/drizzle.js';
import { products } from '../database/schema.js';
import type { StockCount } from './warehouse.client.js';

@Injectable()
export class StockRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Writes the counts a reconciliation run read, fenced by the run's token: a product that a
   * newer run (a greater token) already wrote is left alone.
   */
  async writeStock(counts: StockCount[], fencingToken: number): Promise<{ written: number; stale: number }> {
    let written = 0;
    for (const { productId, count } of counts) {
      const rows = await this.db
        .update(products)
        .set({ inStock: count, stockFencingToken: fencingToken })
        .where(and(eq(products.id, productId), lte(products.stockFencingToken, fencingToken)))
        .returning({ id: products.id });
      written += rows.length;
    }
    return { written, stale: counts.length - written };
  }
}
```

Job این Token و همچنین Signal خود را از `LocksContext` دریافت می‌کند. `@nestjs/schedule` این متد را بدون آرگومان فراخوانی می‌کند، بنابراین Context آن‌ها را از طریق `AsyncLocalStorage` به تمام Serviceهایی که Job فراخوانی می‌کند منتقل می‌کند:

```typescript
@@filename(inventory/stock-reconciliation.job)
import { Injectable, Logger } from '@nestjs/common';
import { LocksContext, OnOneInstance, WithoutOverlapping } from '@nestjs/locks';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StockRepository } from './stock.repository.js';
import { WarehouseClient } from './warehouse.client.js';

@Injectable()
export class StockReconciliationJob {
  private readonly logger = new Logger(StockReconciliationJob.name);

  constructor(
    private readonly warehouseClient: WarehouseClient,
    private readonly stockRepository: StockRepository,
    private readonly locksContext: LocksContext,
  ) {}

  @Cron(process.env.STOCK_RECONCILIATION_CRON ?? CronExpression.EVERY_5_MINUTES, { name: 'stock-reconciliation' })
  @OnOneInstance({ key: 'inventory:stock-reconciliation' })
  @WithoutOverlapping()
  async reconcileStock() {
    const { fencingToken, signal } = this.locksContext;
    // Aborts the count if this run loses its lock...
    const counts = await this.warehouseClient.stockCounts({ signal });
    // ...and the token stops a write that slips through anyway.
    const { written, stale } = await this.stockRepository.writeStock(counts, fencingToken!);
    if (stale > 0) {
      this.logger.warn(`Skipped ${stale} stale stock writes: a newer run (token > ${fencingToken}) wrote those products`);
    }
    this.logger.log(`Reconciled stock for ${written} products (fencing token ${fencingToken})`);
  }
}
```

این Token متعلق به Run Lock است و برای هر اجرا یک مقدار جدید و بزرگ‌تر دارد. Signal هنگامی که Run Lock یا Lease نمونه از دست برود Abort می‌شود، و دلیل آن یک `LockLostError` است که می‌گوید از دست رفتن چگونه تشخیص داده شده است: Store یک تمدید را رد کرده، یا `ttl` بدون رسیدن تمدید به Store سپری شده است. Signal را به آنچه Job فراخوانی می‌کند ارسال کنید: `fetch`، Driver پایگاه‌داده یا یک HTTP Client؛ هر Job با نادیده گرفتن آن، همان‌طور که در هر Process دیگری رخ می‌دهد، به اجرا ادامه می‌دهد. هیچ چیزی به‌اجبار متوقف نمی‌شود.

این Test توقف را روی PostgreSQL بازتولید می‌کند. نمونهٔ A روی یک `ManualLockClock` اجرا می‌شود، بنابراین تمدید را متوقف می‌کند؛ پس از اینکه A نتیجهٔ شمارش را خواند، Client انبار فرایند شمارش A را معلق نگه می‌دارد. موجودی قفسه‌ها تغییر می‌کند. B پس از 1.2 ثانیه (`ttl` در Test یک ثانیه است) کار را تحویل می‌گیرد و موجودی غذای خشک سالمون را 9 ثبت می‌کند. سپس شمارش A ادامه می‌یابد:

```typescript
@@filename(test/step-5.fencing.e2e-spec)
it('without fencing, the paused instance overwrites the fresh count with its stale one', async () => {
  const { stale, resume } = await pauseAWhileBTakesOver(UnfencedJob);
  resume(); // A wakes up and writes what it read before the pause
  expect(await stale).toBeUndefined();
  expect(await kibble()).toBe(12); // three bags the store doesn't have
});

it("with the run's fencing token, the database refuses the stale write", async () => {
  const { stale, resume } = await pauseAWhileBTakesOver(StockReconciliationJob);
  resume(); // A wakes up before it noticed it lost its locks, and writes
  expect(await stale).toBeUndefined();
  expect(await kibble()).toBe(9);
  expect(logger.matching(/WARN Skipped 3 stale stock writes: a newer run \(token > \d+\) wrote those products/)).toHaveLength(1);
  const tokens = await database.query<{ stock_fencing_token: string }>('SELECT DISTINCT stock_fencing_token FROM products');
  expect(tokens).toHaveLength(1); // every product carries B's token
});

it('a run that notices it lost its lock stops at its signal, before writing', async () => {
  const { stale, resume } = await pauseAWhileBTakesOver(StockReconciliationJob);
  await clockA.advance('1s'); // A's clock moves: its next renewal is refused
  expect(await stale).toBeInstanceOf(LockLostError);
  resume();
  expect(await kibble()).toBe(9);
  expect(logger.matching(/WARN Lost the lock "inventory:stock-reconciliation(:owner)?"/).length).toBeGreaterThan(0);
});
```

با Job بخش قبل، دادهٔ قدیمی ثبت می‌شود و موجودی غذای خشک سالمون دوباره به 12 می‌رسد. با Token، پایگاه‌داده آن را رد می‌کند و Job در Log می‌نویسد که از ثبت سه مقدار قدیمی صرف‌نظر کرده است. همچنین اجرایی که پیش از نوشتن به تمدید بعدی برسد، با دریافت Signal و با خطای `LockLostError` متوقف می‌شود و هیچ چیزی نمی‌نویسد. پکیج برای هر Lock ازدست‌رفته یک هشدار ثبت می‌کند و رویداد `lock-lost` را منتشر می‌کند، زیرا از دست رفتن Lock به معنای آن است که شاید نمونهٔ دیگری همین حالا در همان بخش بحرانی باشد: تنها Token آن دو را از هم جدا نگه می‌دارد.

#### اجرای دستی Export

بخش حسابداری گاهی Export را پیش از ساعت 02:00 درخواست می‌کند. یک Admin Endpoint آن را اجرا می‌کند و این اجرا هرگز نباید هم‌زمان با اجرای زمان‌بندی‌شده، روی هیچ نمونه‌ای، انجام شود. اجرای زمان‌بندی‌شده Lock با نام کلید خود را در اختیار دارد؛ Endpoint همان Lock را با `Locks.withLock()` می‌گیرد و تا دو ثانیه منتظر اجرایی می‌ماند که در آستانهٔ پایان است:

```typescript
@@filename(invoices/invoice-exports.controller)
import {
  ConflictException,
  Controller,
  HttpCode,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { LockNotAcquiredError, Locks } from '@nestjs/locks';
import { AdminGuard } from '../admin/admin.guard.js';
import { INVOICE_EXPORT_LOCK, InvoiceExportJob } from './invoice-export.job.js';

@Controller('admin/invoice-exports')
@UseGuards(AdminGuard)
export class InvoiceExportsController {
  constructor(
    private readonly locks: Locks,
    private readonly invoiceExportJob: InvoiceExportJob,
  ) {}

  /** Runs the export now, unless a run (scheduled or not) holds its lock. */
  @Post()
  @HttpCode(200)
  async exportNow() {
    try {
      return await this.locks.withLock(INVOICE_EXPORT_LOCK, () => this.invoiceExportJob.export(), { wait: '2s' });
    } catch (error) {
      if (error instanceof LockNotAcquiredError) {
        if (error.reason === 'shutdown') {
          throw new ServiceUnavailableException('The server is shutting down. Try again.');
        }
        throw new ConflictException('An invoice export is already running. Try again when it has finished.');
      }
      throw error;
    }
  }
}
```

Job کلید را به‌صورت یک ثابت Export می‌کند، `@WithoutOverlapping()` را نیز می‌گیرد و منطق کار را از متد زمان‌بندی‌شده جدا می‌کند تا Endpoint بتواند آن را فراخوانی کند و نتیجه‌اش را برگرداند:

```typescript
@@filename(invoices/invoice-export.job)
/** The export's lock: held by a run, scheduled or started by hand. */
export const INVOICE_EXPORT_LOCK = 'invoices:nightly-export';

export interface InvoiceExportResult {
  exported: number;
  batchId?: string;
}
```

```typescript
@@filename(invoices/invoice-export.job)
@Cron(process.env.INVOICE_EXPORT_CRON ?? '0 2 * * *', { name: 'invoice-export', timeZone: 'Europe/Warsaw' })
@OnOneInstance({ key: INVOICE_EXPORT_LOCK })
@WithoutOverlapping()
async exportInvoices() {
  await this.export();
}

/** Call it under the INVOICE_EXPORT_LOCK lock. */
async export(): Promise<InvoiceExportResult> {
```

`withLock(key, fn, options)` تابع `fn` را در حالی اجرا می‌کند که Lock را در اختیار دارد و چه `fn` با موفقیت به پایان برسد و چه خطا پرتاب کند، Lock را آزاد می‌کند. `wait` مشخص می‌کند متد تا چه مدت با Backoff برای گرفتن Lock تلاش کند و پس از آن خطای `LockNotAcquiredError` بدهد. به‌صورت پیش‌فرض فقط یک بار تلاش می‌کند. `acquire(key, options)` همین کار را بدون Callback انجام می‌دهد: یک `Lock` برمی‌گرداند، یا هنگامی که کلید گرفته شده باشد یا برنامه در حال خاموش شدن باشد `null` برمی‌گرداند، و خودتان یا با `await using` آن را آزاد می‌کنید. هر `Lock` دارای `fencingToken` و `signal` است و درون `withLock()` نیز `LocksContext` همین مقادیر را دارد، دقیقاً مانند درون یک Job.

هر دو همچنین یک `signal` اختصاصی (برای نمونه Signal مربوط به Request) می‌گیرند که انتظار را متوقف می‌کند. این Signal انتظار برای Store را نیز متوقف می‌کند: فراخوانی‌ای که هنوز منتظر پاسخ Store است با دلیل Signal رد می‌شود، `fn` اجرا نمی‌شود و اگر Store پس از آن Lock را اعطا کند به Store برگردانده می‌شود. `wait` مدت فراخوانی در حال اجرای Store را محدود نمی‌کند؛ گزینهٔ `storeTimeout` در Module این کار را انجام می‌دهد، بنابراین یک فراخوانی حداکثر به اندازهٔ `wait` به‌علاوهٔ `storeTimeout` طول می‌کشد. اگر Store ظرف `storeTimeout` پاسخ ندهد، فراخوانی با `LockStoreTimeoutError` شکست می‌خورد.

نه `LockNotAcquiredError` و نه `LockStoreTimeoutError` هیچ HTTP Status همراه خود ندارند: رقابت بر سر Lock و توقف Store اشتباه فراخوانی‌کننده نیست، بنابراین Handler تصمیم می‌گیرد. `LockNotAcquiredError` همچنین زمانی رخ می‌دهد که برنامه در حال خاموش شدن است، زیرا از آن پس دیگر Lock جدیدی اعطا نمی‌کند: مقدار `reason` آن `'taken'` یا `'shutdown'` است. در این مثال، اگر Lock در اختیار دیگری باشد، Handler پاسخ `409` می‌دهد و هنگام خاموش شدن برنامه پاسخ `503` می‌دهد تا نمونهٔ دیگری بتواند به Request پاسخ دهد. هر خطای دیگری دوباره پرتاب می‌شود. هنگام اجرای دستی Export، هر نمونه‌ای که نوبت Tick زمان‌بندی‌شده‌اش برسد، چون Lock آزاد نیست از اجرای آن صرف‌نظر می‌کند.

> info **نکته** `AdminGuard` یک نمونهٔ نمایشی است. از این Route با [Authorization](/security/authorization) واقعی برنامهٔ خود محافظت کنید.

#### پیاده‌سازی Store روی Redis

Store یک قرارداد است، بنابراین می‌تواند هر جایی قرار بگیرد که نمونه‌های شما از پیش به آن متصل هستند. اگر آن محل Redis باشد، هر متد یک Lua Script است که Redis آن را به‌صورت Atomic اجرا می‌کند:

```typescript
@@filename(redis/redis-lock.store)
import { Inject, Injectable } from '@nestjs/common';
import { LocksStorage, type LockAcquireResult, type LockStore } from '@nestjs/locks';
import { REDIS } from './redis.module.js';

/** The one ioredis method this store needs. */
export interface RedisEval {
  eval(script: string, numKeys: number, ...args: (string | number)[]): Promise<unknown>;
}

// Takes the lock if nobody holds it, expiring on Redis's clock, and draws a fencing token
// from a counter that never goes back. Returns the token, or 0.
const ACQUIRE = `
if redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then
  return redis.call('INCR', KEYS[2])
end
return 0
`;

// Renews the lock, if it is still ours.
const RENEW = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('PEXPIRE', KEYS[1], ARGV[2])
end
return 0
`;

// Deletes the lock, if it is still ours.
const RELEASE = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

/** Where the fencing counter lives; no lock key can be named like it. */
const FENCING_COUNTER = 'locks:fencing-token';

@Injectable()
export class RedisLockStore implements LockStore {
  constructor(
    @Inject(REDIS) private readonly redis: RedisEval,
    storage: LocksStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(key: string, owner: string, ttl: number): Promise<LockAcquireResult> {
    const token = Number(await this.redis.eval(ACQUIRE, 2, this.key(key), FENCING_COUNTER, owner, ttl));
    return token > 0 ? { acquired: true, fencingToken: token } : { acquired: false };
  }

  async renew(key: string, owner: string, ttl: number): Promise<boolean> {
    return (await this.redis.eval(RENEW, 1, this.key(key), owner, ttl)) === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    return (await this.redis.eval(RELEASE, 1, this.key(key), owner)) === 1;
  }

  private key(key: string) {
    return `locks:key:${key}`;
  }
}
```

`SET NX PX` فقط در صورتی کلید را می‌گیرد که آزاد باشد. زمان انقضای کلید بر اساس ساعت Redis و بر حسب میلی‌ثانیه تعیین می‌شود. دستور `INCR` در همان Script مقدار Token را از یک شمارندهٔ مشترک برای همهٔ کلیدها می‌گیرد. دوام Fencing به دوام همین شمارنده بستگی دارد. این شمارنده هرگز منقضی نمی‌شود و هرگز نباید به عقب برگردد: در Redis قابلیت Persistence (با AOF یا RDB با فاصلهٔ زمانی کوتاه) را فعال و `maxmemory-policy noeviction` را تنظیم کنید، زیرا شمارنده‌ای که دوباره از 1 شروع شود (راه‌اندازی مجدد بدون Persistence یا اجرای `FLUSHALL`) Tokenهایی تحویل می‌دهد که دارندگان از پیش دارند، و Evict شدن یک Lock زیر فشار حافظه به معنای از دست رفتن آن است. در صورت Failover به یک Replica غیرهم‌زمان، ممکن است آخرین داده‌های نوشته‌شده نیز از دست بروند: هم Lock گرفته‌شده درست پیش از آن (همان حالت دارندهٔ متوقف‌شده که Token آن را پوشش می‌دهد) و هم آخرین افزایش‌های شمارنده، که پس از آن دارندهٔ بعدی ممکن است همان Token دارندهٔ قبلی را دریافت کند و دیگر Token آن دو را از هم متمایز نکند. جایی که Fencing باید در برابر Failover نیز پایدار بماند، Lockها را در پایگاه‌داده نگه دارید که Sequence آن در همان WAL ردیف‌ها قرار دارد، یا از Replication هم‌زمان در Redis استفاده کنید.

در Redis Cluster، Script مربوط به `ACQUIRE` به شکلی که نوشته شده با خطای `CROSSSLOT` شکست می‌خورد: یک Cluster تنها زمانی یک Script را اجرا می‌کند که همهٔ کلیدهای آن به یک Slot یکسان Hash شوند، و کلید Lock و شمارنده چنین نیستند. هر دو را زیر یک Hash Tag نام‌گذاری کنید، یعنی `{{ '{' }}locks{{ '}' }}:key:<key>` و `{{ '{' }}locks{{ '}' }}:fencing-token`: آنگاه Cluster تنها `locks` را Hash می‌کند، بنابراین شمارنده و همهٔ Lockها در یک Slot روی یک Shard قرار می‌گیرند. شمارنده‌ای با نام جدید یا روی یک Cluster جدید دوباره از 1 شروع می‌شود، یعنی همان شروعی که هرگز نباید رخ دهد. پیش از نخستین Acquire روی آن، نمونه‌هایی را که از کلیدهای قدیمی استفاده می‌کنند متوقف کنید و مقدار شمارندهٔ جدید را برابر مقدار شمارندهٔ قدیمی تنظیم کنید (`SET {{ '{' }}locks{{ '}' }}:fencing-token <value>`)، تا Token بعدی از هر Token تحویل‌داده‌شدهٔ قبلی بزرگ‌تر باشد.

`redis.module` این Client را با Token `REDIS` فراهم می‌کند؛ این مثال برای وابسته نبودن به پکیج خارجی از یک Client حداقلی با امضای `eval()` کتابخانهٔ ioredis استفاده می‌کند و در برنامهٔ شما معادل `new Redis(process.env.REDIS_URL)` است:

```typescript
@@filename(redis/redis.module)
import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { RedisClient } from './redis.client.js';

export const REDIS = Symbol('REDIS');

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      // With ioredis: new Redis(process.env.REDIS_URL)
      useFactory: () => new RedisClient(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379'),
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: RedisClient) {}

  // After onModuleDestroy(), where running jobs finish and hand their locks back.
  async onApplicationShutdown() {
    await this.redis.quit();
  }
}
```

Provider را در Module برنامه جایگزین کنید، و هیچ چیز دیگری تغییر نمی‌کند:

```typescript
@@filename(app.module.step-7)
@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    RedisModule,
    ScheduleModule.forRoot(),
    LocksModule.forRoot(),
    InvoicesModule,
    InventoryModule,
  ],
  providers: [RedisLockStore],
})
export class AppModule {}
```

این مثال مجموعهٔ Contract Test را روی یک `redis-server` واقعی با هشت اتصال اجرا می‌کند تا فراخوانی‌ها هم‌پوشانی داشته باشند، و سپس سه نمونه از برنامه را روی آن اجرا می‌کند:

```typescript
@@filename(test/step-7.redis-lock-store.e2e-spec)
describe('the LockStore contract', () => {
  // Several connections, so calls really overlap; expiry is Redis's own clock (real time).
  const pool = Array.from({ length: 8 }, () => new RedisLockStore(connect(), new LocksStorage()));
  let next = 0;
  const cases = lockStoreContract(() => pool[next++ % pool.length]!, { concurrent: true });
  for (const c of cases) {
    it(c.name, c.run);
  }
});
```

Redis Client را در `onApplicationShutdown()` ببندید، همان‌طور که این Module انجام می‌دهد؛ `@nestjs/drizzle` نیز Pool پایگاه‌داده را در همین فاز می‌بندد. Nest هر فاز خاموش شدن را برای کل برنامه پیش از رفتن به فاز بعدی اجرا می‌کند: پکیج در `onModuleDestroy()` تمام Leaseها را پس می‌دهد و در `beforeApplicationShutdown()` هر Lock دیگری را که هنوز در اختیار است آزاد می‌کند، بنابراین صرف‌نظر از ترتیب Import، وقتی `onApplicationShutdown()` هر Module اجرا می‌شود، دیگر هیچ بخشی از پکیج به اتصال نیاز ندارد. اگر هنگام آغاز خاموش شدن، Tick یا Election هنوز منتظر Store باشد، انتظار را متوقف می‌کند: از Tick صرف‌نظر می‌شود و اگر Store پس از آن Lock را اعطا کند، به Store برگردانده می‌شود تا Store متوقف‌شده مانع Deploy نشود.

#### نگهداری Feed انبار روی یک نمونه

انبار هشدارهای کمبود موجودی را از طریق یک Feed ارسال می‌کند که برای هر فروشگاه فقط یک اتصال را مجاز می‌داند. این یک Job زمان‌بندی‌شده نیست؛ اتصالی است که یک نمونه باید تا زمانی که زنده است نگه دارد و اگر از کار افتاد، نمونهٔ دیگری آن را تحویل بگیرد. این یک Leader Election است و دقیقاً همان Lease مربوط به مالکیت یک Job است که به‌عمد نگه داشته می‌شود:

```typescript
@@filename(inventory/warehouse-feed)
import { Injectable, Logger } from '@nestjs/common';
import { LeaderElection, type Lock, type OnLeadershipAcquired, type OnLeadershipLost } from '@nestjs/locks';
import { WarehouseClient } from './warehouse.client.js';

/**
 * The warehouse's alert feed allows one connection per shop, so one instance of the app
 * holds it: the leader. When the leader goes down, another instance connects within the
 * lease's `ttl`.
 */
@Injectable()
@LeaderElection('inventory:warehouse-feed')
export class WarehouseFeed implements OnLeadershipAcquired, OnLeadershipLost {
  private readonly logger = new Logger(WarehouseFeed.name);

  constructor(private readonly warehouseClient: WarehouseClient) {}

  onLeadershipAcquired(lock: Lock) {
    this.logger.log(`Connected to the warehouse feed (fencing token ${lock.fencingToken})`);
    // The connection ends with the leadership: `lock.signal` aborts when the lease is lost
    // or this instance steps down.
    this.warehouseClient.subscribe(
      (alert) => this.logger.warn(`Low stock: ${alert.count} left of ${alert.productId}`),
      { signal: lock.signal },
    );
  }

  onLeadershipLost() {
    this.logger.log('Disconnected from the warehouse feed');
  }
}
```

```typescript
@@filename(inventory/inventory.module)
import { Module } from '@nestjs/common';
import { StockReconciliationJob } from './stock-reconciliation.job.js';
import { StockRepository } from './stock.repository.js';
import { WarehouseClient } from './warehouse.client.js';
import { WarehouseFeed } from './warehouse-feed.js';

@Module({
  providers: [StockReconciliationJob, StockRepository, WarehouseClient, WarehouseFeed],
})
export class InventoryModule {}
```

`@LeaderElection(key)` روی یک Singleton Provider قرار می‌گیرد. از `onApplicationBootstrap` به بعد، هر نمونه تلاش می‌کند Lease مربوط به کلید را بگیرد و هر `ttl / 3` به تلاش ادامه می‌دهد؛ نمونه‌ای که آن را دارد تمدیدش می‌کند. `onLeadershipAcquired(lock)` هنگامی که این نمونه Leader شود، با `signal` و `fencingToken` مربوط به Lease اجرا می‌شود؛ و `onLeadershipLost(lock)` زمانی که از رهبری خارج شود، چه به‌دلیل از دست رفتن Lease و چه به‌دلیل کناره‌گیری هنگام خاموش شدن یا پس از خطا دادن `onLeadershipAcquired()`. گزینهٔ `ttl` مدت Lease را تعیین می‌کند؛ مقدار پیش‌فرض همان 30 ثانیهٔ Module است، بنابراین اگر Leader از کار بیفتد ظرف نیم دقیقه جایگزین می‌شود و اگر به‌طور عادی خاموش شود، در تلاش بعدی سایر نمونه‌ها جایگزین می‌شود.

این Test سه نمونه را راه‌اندازی می‌کند و وجود یک اتصال، تحویل کار هنگام خاموش شدن و نقطهٔ کور Leader متوقف‌شده را نشان می‌دهد:

```typescript
@@filename(test/step-8.leader-election.e2e-spec)
await until(() => connected().length === 2, 10_000); // the lease expired in the database
warehouse.notify({ productId: 'salmon-kibble-2kg', count: 2 });
// Both receive it: the paused leader hasn't noticed yet. Anything it writes on the feed's
// behalf needs its fencing token, which is lower than the new leader's.
expect(logger.matching('WARN Low stock: 2 left of salmon-kibble-2kg')).toHaveLength(2);
// The old leader wakes up: its renewal is refused, and it learns it lost the lease.
await clock.advance('3s');
expect(leading.get(crashed)).toBe(false);
expect(disconnected()).toHaveLength(1);
```

اگر Leader متوقف شود، تا شکست تمدید بعدی همچنان متصل است و پیام‌هایی را که Feed در این میان می‌فرستد دریافت می‌کند. این همان نقطهٔ کور بخش [حفاظت از نوشتن‌ها با Fencing](/reliability/locks#حفاظت-از-نوشتنها-با-fencing) است و همان راه‌حل را دارد. هر عملیاتی که Leader به نمایندگی از گروه انجام می‌دهد، با Token مربوط به Lease همراه است.

#### امتحان کنید

پایگاه‌داده را ایجاد کنید و Migrationها را اعمال کنید:

```bash
$ psql postgres://localhost:5432/postgres -c 'CREATE DATABASE store'
$ DATABASE_URL=postgres://localhost:5432/store npx drizzle-kit migrate
```

سه نمونه را روی پورت‌های 3001، 3002 و 3003 با `ADMIN_TOKEN=s3cret` و تطبیق موجودی هر ده ثانیه به‌جای پنج دقیقه راه‌اندازی کنید تا بتوانید عملکرد آن‌ها را مشاهده کنید: `STOCK_RECONCILIATION_CRON='*/10 * * * * *'`. هر نمونه Lock Store ثبت‌شدهٔ خود را Log می‌کند. نخستین نمونه‌ای که بالا می‌آید رهبری Feed انبار را به دست می‌گیرد و در نخستین Tick، پیش از بالا آمدن دو نمونهٔ دیگر، تطبیق موجودی را بر عهده می‌گیرد:

```bash
[Nest] 48817  - 09/25/2026, 8:59:26 AM     LOG [LocksModule] LocksStorage: DrizzleLockStore
[Nest] 48817  - 09/25/2026, 8:59:26 AM     LOG [NestApplication] Nest application successfully started +9ms
[Nest] 48817  - 09/25/2026, 8:59:26 AM     LOG [Locks] Leading "inventory:warehouse-feed" (fencing token 1)
[Nest] 48817  - 09/25/2026, 8:59:26 AM     LOG [WarehouseFeed] Connected to the warehouse feed (fencing token 1)
[Nest] 48817  - 09/25/2026, 8:59:30 AM     LOG [Locks] StockReconciliationJob.reconcileStock runs on this instance (lease "inventory:stock-reconciliation:owner", fencing token 2)
[Nest] 48817  - 09/25/2026, 8:59:30 AM     LOG [WarehouseClient] Counted 3 products
[Nest] 48817  - 09/25/2026, 8:59:30 AM     LOG [StockReconciliationJob] Reconciled stock for 3 products (fencing token 3)
[Nest] 48817  - 09/25/2026, 8:59:40 AM     LOG [WarehouseClient] Counted 3 products
[Nest] 48817  - 09/25/2026, 8:59:40 AM     LOG [StockReconciliationJob] Reconciled stock for 3 products (fencing token 9)
```

دو نمونهٔ دیگر از اجرای هر Tick صرف‌نظر می‌کنند و این موضوع را در سطح debug ثبت می‌کنند:

```bash
[Nest] 48849  - 09/25/2026, 8:59:40 AM   DEBUG [Locks] Skipped StockReconciliationJob.reconcileStock: it runs on another instance
[Nest] 48849  - 09/25/2026, 8:59:50 AM   DEBUG [Locks] Skipped StockReconciliationJob.reconcileStock: it runs on another instance
```

جدول Lockها، Lease، Run Lock (آزادشده، بنابراین مالک آن null است و Token آن با هر اجرا افزایش می‌یابد) و Lease مربوط به Feed را نشان می‌دهد. هر Lock سی ثانیه پس از آخرین تمدید خود بر اساس ساعت پایگاه‌داده منقضی می‌شود:

```bash
$ psql postgres://localhost:5432/store -c "SELECT key, owner, fencing_token, expires_at - clock_timestamp() AS expires_in FROM locks ORDER BY key"
                 key                  |                owner                 | fencing_token |   expires_in
--------------------------------------+--------------------------------------+---------------+-----------------
 inventory:stock-reconciliation       |                                      |             9 | 00:00:26.026727
 inventory:stock-reconciliation:owner | 1feff401-d3c9-41b1-a559-d7b458e2905f |             2 | 00:00:26.054034
 inventory:warehouse-feed             | a4980740-ae27-4d95-af0b-0935d65fffb9 |             1 | 00:00:22.784351
(3 rows)
```

مقادیر Fencing Token متوالی نیستند، چون حتی تلاش ناموفق برای گرفتن Lock هم یک مقدار از Sequence مصرف می‌کند. Export را به‌صورت دستی اجرا کنید. بدون Admin Token، Guard پاسخ `403` برمی‌گرداند؛ سپس دو Request را هم‌زمان به دو نمونهٔ مختلف ارسال کنید:

```bash
$ curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:3002/admin/invoice-exports
403
$ for port in 3002 3003; do (curl -s -X POST localhost:$port/admin/invoice-exports -H 'x-admin-token: s3cret'; echo) & done; wait
{"exported":3,"batchId":"acc_447817af"}
{"exported":0}
```

یک Request موفق به گرفتن Lock شد و سه سفارش در انتظار را Export کرد. دیگری منتظر آن ماند، پس از آزاد شدن Lock آن را گرفت و دید موردی باقی نمانده است. اگر Request بیش از دو ثانیه منتظر بماند، پاسخ `409` دریافت می‌کند. نمونه‌ای که Export را اجرا کرد Batch را Log می‌کند:

```bash
[Nest] 48849  - 09/25/2026, 8:59:44 AM     LOG [AccountingClient] Booked batch acc_447817af: ord_1001, ord_1002, ord_1004
[Nest] 48849  - 09/25/2026, 8:59:44 AM     LOG [InvoiceExportJob] Exported 3 invoices in batch acc_447817af
```

اکنون نخستین نمونه را که تطبیق موجودی را اجرا می‌کند و Leader مربوط به Feed است، بدون دادن فرصت پاک‌سازی، متوقف کنید:

```bash
$ kill -9 48817
```

مدتی هیچ اتفاقی نمی‌افتد: دو نمونهٔ دیگر همچنان از اجرای Tickها صرف‌نظر می‌کنند، زیرا Leaseها هنوز در جدول هستند. سی ثانیه پس از آخرین تمدید، هر کدام منقضی می‌شوند. Lease مربوط به Feed زودتر منقضی می‌شود، زیرا روی زمان‌بندی خودش تمدید می‌شد، و در Tick بعدی یکی از نمونه‌ها Job را تحویل می‌گیرد:

```bash
[Nest] 48849  - 09/25/2026, 9:00:11 AM     LOG [Locks] Leading "inventory:warehouse-feed" (fencing token 28)
[Nest] 48849  - 09/25/2026, 9:00:11 AM     LOG [WarehouseFeed] Connected to the warehouse feed (fencing token 28)
[Nest] 48849  - 09/25/2026, 9:00:20 AM     LOG [Locks] StockReconciliationJob.reconcileStock runs on this instance (lease "inventory:stock-reconciliation:owner", fencing token 32)
[Nest] 48849  - 09/25/2026, 9:00:20 AM     LOG [WarehouseClient] Counted 3 products
[Nest] 48849  - 09/25/2026, 9:00:20 AM     LOG [StockReconciliationJob] Reconciled stock for 3 products (fencing token 34)
```

به‌جای آن، مالک جدید را با `Ctrl+C` متوقف کنید. Shutdown Hookهای آن هر دو Lease را پس می‌دهند (`main.ts` تابع `app.enableShutdownHooks()` را فراخوانی می‌کند):

```bash
[Nest] 48849  - 09/25/2026, 9:00:35 AM     LOG [Locks] Stepped down from "inventory:warehouse-feed"
[Nest] 48849  - 09/25/2026, 9:00:35 AM     LOG [WarehouseFeed] Disconnected from the warehouse feed
```

آخرین نمونه در Tick بعدی خود Job را و در تلاش بعدی خود Feed را تحویل می‌گیرد؛ چند ثانیه بعد به‌جای سی ثانیه:

```bash
[Nest] 48859  - 09/25/2026, 9:00:40 AM     LOG [Locks] StockReconciliationJob.reconcileStock runs on this instance (lease "inventory:stock-reconciliation:owner", fencing token 41)
[Nest] 48859  - 09/25/2026, 9:00:40 AM     LOG [WarehouseClient] Counted 3 products
[Nest] 48859  - 09/25/2026, 9:00:40 AM     LOG [StockReconciliationJob] Reconciled stock for 3 products (fencing token 43)
[Nest] 48859  - 09/25/2026, 9:00:41 AM     LOG [Locks] Leading "inventory:warehouse-feed" (fencing token 45)
[Nest] 48859  - 09/25/2026, 9:00:41 AM     LOG [WarehouseFeed] Connected to the warehouse feed (fencing token 45)
```

در نهایت آخرین نمونه را نیز با `Ctrl+C` متوقف کنید. پیش از خروج از رهبری Feed کناره‌گیری می‌کند:

```bash
[Nest] 48859  - 09/25/2026, 9:00:50 AM     LOG [Locks] Stepped down from "inventory:warehouse-feed"
[Nest] 48859  - 09/25/2026, 9:00:50 AM     LOG [WarehouseFeed] Disconnected from the warehouse feed
```

#### Test کردن

برنامه‌ای که `LocksModule` را Import کند و هیچ Store ثبت نکند روی In-Memory Store اجرا می‌شود، بنابراین یک End-to-End Test برای یک نمونه به هیچ چیز نیاز ندارد: هر Tick یک بار اجرا می‌شود. برای کنار گذاشتن Drizzle Store در یک Test، Provider آن را با یک `InMemoryLockStore` ساده جایگزین کنید؛ یک نمونهٔ ساده خودش را ثبت نمی‌کند، بنابراین پیش‌فرض In-Memory اعمال می‌شود.

برای آزمایش قابلیت اصلی پکیج، چند نمونه را در یک Process اجرا کنید. هر نمونه یک برنامهٔ Nest است؛ نمونه‌های یک برنامه یک Store را به اشتراک می‌گذارند. تابع کمکی مثال یک نمونه را روی پایگاه‌دادهٔ مشترک، با Fakeها و گزینه‌های `LocksModule` مخصوص Test راه‌اندازی می‌کند:

```typescript
@@filename(test/helpers)
export async function startInstance(options: InstanceOptions): Promise<TestingModule> {
  if (options.database.url) {
    process.env.DATABASE_URL = options.database.url;
  }
  let builder = Test.createTestingModule({ imports: [options.module] })
    .overrideProvider(AccountingClient)
    .useValue(options.accounting)
    .overrideProvider(WarehouseClient)
    .useValue(options.warehouse);
  if (options.database.pglite) {
    builder = builder.overrideProvider(getDrizzleToken()).useValue(options.database.pglite);
  }
  if (options.locks) {
    builder = builder.overrideProvider(LOCKS_MODULE_OPTIONS).useValue(options.locks);
  }
  const app = await builder.compile();
  app.useLogger(options.logger);
  options.onCompiled?.(app);
  await app.init();
  return app;
}
```

- **پایگاه‌داده را به اشتراک بگذارید.** در PGlite، پایگاه‌داده‌ای را که `DrizzleModule` ثبت می‌کند (`getDrizzleToken()`) در هر نمونه با همان پایگاه‌دادهٔ مشترک Drizzle جایگزین می‌کنید که Migrationهای واقعی روی آن اعمال شده‌اند. `DrizzleLockStore` آن را با `@InjectDrizzle()` تزریق می‌کند، بنابراین نمونه‌ها جدول Lockها را دقیقاً مانند محیط Production به اشتراک می‌گذارند. هنگام استفاده از PostgreSQL Server، هر نمونه Pool خودش را از URL پایگاه‌داده باز می‌کند. بدون پایگاه‌داده، یک `InMemoryLockStore` را میان نمونه‌ها با ثبت آن در هر کدام از طریق `LocksStorage.registerSource()` و گزینهٔ `replace` پیش از `init()` به اشتراک بگذارید.
- **Jobها را خودتان اجرا کنید.** متد (مانند `await job.exportInvoices()`) را روی هر نمونه فراخوانی کنید، یا در `@nestjs/schedule` از `schedulerRegistry.getCronJob(name).fireOnTick()` استفاده کنید. هر دو روش به اجرای Wrapper منجر می‌شوند. زمان‌بندی‌های واقعی را روی تاریخی تنظیم کنید که هرگز نمی‌رسد: فایل `vitest.config.mts` در مثال هر دو متغیر Cron را روی 29 فوریه ساعت 3 صبح تنظیم می‌کند.
- **زمان را کنترل کنید.** `LOCKS_MODULE_OPTIONS` را با یک `ManualLockClock` بازنویسی کنید تا در آن نمونه، زمان برای همهٔ تمدیدها، مهلت‌ها و `wait` فقط وقتی پیش برود که Test ساعت را جلو می‌برد: `await clock.advance('5m')` تمام مواردی را که در مسیر سررسید می‌شوند به‌ترتیب اجرا می‌کند و منتظر رسیدن هر تمدید به Store می‌ماند. نمونه‌ای که ساعت آن را جلو نبرید یک Process متوقف‌شده است. هنگام استفاده از PGlite یا یک Server، ساعت Store بر اساس زمان واقعی کار می‌کند، بنابراین یک `ttl` کوتاه (`'1s'`) و یک `sleep` باعث انقضای Lockهای نمونهٔ متوقف‌شده می‌شود؛ با In-Memory Store، همان `ManualLockClock` را به آن بدهید تا زمان انقضا نیز تابع همین ساعت باشد.
- **با بررسی Logها** یا `LocksEvents` مشخص کنید کدام نمونه Job را اجرا می‌کند. همهٔ Tickهای نادیده‌گرفته‌شده (`jobSkips$`)، Lockهای ازدست‌رفته و تغییرات Leader (`events$`) را هم بررسی کنید. این رویدادها همچنین روی کانال‌های Diagnostics به نام `nestjs:locks:job-skipped`، `nestjs:locks:lock-lost`، `nestjs:locks:leadership-acquired` و `nestjs:locks:leadership-lost` منتشر می‌شوند.
- مانند Storeهای Drizzle، TypeORM و Redis، **Store خود را آزمایش کنید**. برای این کار مجموعهٔ Contract Test را روی همان Server مورد استفاده در Production اجرا کنید.

برای اطلاعات بیشتر دربارهٔ راه‌اندازی Testها بخش [End-to-End Testing](/fundamentals/testing#end-to-end-testing) را ببینید.

#### چک‌لیست Production

- یک Store مشترک روی پایگاه‌داده یا Redis خود ثبت کنید و مجموعهٔ Contract Test را با فعال بودن `concurrent` در CI روی همان نسخه‌ای که در Production اجرا می‌کنید، اجرا کنید. در محیط Production برنامه بدون آن راه‌اندازی نمی‌شود، مگر اینکه `allowInMemoryStorage` تنظیم شده باشد که تنها برای یک نمونه مناسب است.
- روی تمام Jobهایی که هرگز نباید دو بار اجرا شوند، `key` را تنظیم کنید تا تغییر نام یا یک Minifier در طول Rolling Deploy نتواند آن را تغییر دهد.
- مقدار `ttl` را بسیار بیشتر از زمان رفت‌وبرگشت Store و طولانی‌ترین توقف قابل‌پذیرش Event Loop انتخاب کنید، اما آن را آن‌قدر کوتاه نگه دارید که با خرابی یک نمونه تعداد زیادی Tick از دست نرود. تمدیدها هر `ttl / 3` ارسال می‌شوند؛ 30 ثانیه برای بیشتر Jobها مناسب است. Run Lock یک Job طولانی با همان سرعت تمدید می‌شود، بنابراین `ttl` آن نیازی ندارد کل مدت اجرا را پوشش دهد.
- مقدار `storeTimeout` را بسیار بیشتر از بیشترین زمان پاسخ‌گویی Store در شرایط عادی بگذارید: اگر فراخوانی Store از آن بگذرد شکست می‌خورد، بنابراین Tick اجرا نمی‌شود و `acquire()` با `LockStoreTimeoutError` رد می‌شود. مقدار پیش‌فرض 10 ثانیه همچنین حداکثر زمانی را محدود می‌کند که یک Store متوقف‌شده (یک Pool بدون اتصال آزاد، یک Failover یا یک Redis Client که در حالت آفلاین دستورها را صف‌بندی می‌کند) می‌تواند یک Job، یک Request یا یک تمدید را معطل نگه دارد.
- Jobهایی بنویسید که کارهای سررسیدشده را انجام دهند، نه کار مربوط به همان Tick را. Tickهای ازدست‌رفته جبران نمی‌شوند: با از کار افتادن مالک ممکن است تا مدت `ttl` همهٔ Tickها از دست بروند. از Tickهای حین اجرای طولانی هم صرف‌نظر می‌شود.
- `LocksContext.signal` را به آنچه یک Job فراخوانی می‌کند ارسال کنید و برای محافظت از عملیات نوشتن برگشت‌ناپذیر، از `LocksContext.fencingToken` در همان دستور نوشتن استفاده کنید. روی رویداد `lock-lost` از `LocksEvents` یا کانال Diagnostics هشدار تعریف کنید: این رویداد به معنای آن است که تلاش برای تمدید به‌مدت بیش از `ttl` ناموفق بوده است، زیرا Store در دسترس نبوده یا Event Loop مسدود شده است، و ممکن است نمونهٔ دیگری در حال اجرای همان بخش بحرانی باشد.
- `app.enableShutdownHooks()` را فراخوانی کنید تا هنگام Deploy، Leaseها فوراً تحویل داده شوند به‌جای اینکه منتظر انقضا بمانند. Redis Client را در `onApplicationShutdown()` ببندید، همان فازی که `@nestjs/drizzle` در آن Pool پایگاه‌داده را می‌بندد: پکیج تمام Leaseها را در `onModuleDestroy()` پس می‌دهد و هر Lock دیگری را در `beforeApplicationShutdown()` آزاد می‌کند، فازهایی که Nest ابتدا برای کل برنامه تکمیل می‌کند. اگر Job مربوط به یک Lease کمتر از یک ثانیه پیش از خاموش شدن شروع شده باشد، پکیج آن Lease را فوراً پس نمی‌دهد و تا پایان آن ثانیه نگه می‌دارد تا نمونه‌هایی که همان Tick را اجرا می‌کنند از آن صرف‌نظر کنند و دوباره اجرا نشود.
- اگر از Redis Store استفاده می‌کنید، در Redis قابلیت Persistence را فعال و `maxmemory-policy noeviction` را تنظیم کنید. شمارندهٔ Fencing هرگز نباید به عقب برگردد و Lockها هرگز نباید Evict شوند.
- با Database Store، جدول و Sequence را از طریق Migrationهای خود ایجاد کنید و اندازهٔ Connection Pool را برای یک دستور کوتاه به‌ازای هر تمدید برای هر Lock فعال، به‌علاوهٔ یک دستور به‌ازای هر Tick برای هر نمونه، در نظر بگیرید.
- ساعت نمونه‌ها را در هر حال با NTP همگام نگه دارید. انقضا بر اساس ساعت Store سنجیده می‌شود، اما هر دارنده مهلت خودش را محاسبه می‌کند و `@nestjs/schedule` بر اساس ساعت نمونه اجرا می‌شود.
- سطح Log: Tickهای صرف‌نظرشده در سطح `debug` ثبت می‌شوند. این سطح را مدتی پس از استقرار روشن نگه دارید تا ببینید Jobها روی یک نمونه مستقر می‌شوند. برای پایش دائمی آن‌ها، به‌جای تحلیل Log، رویدادهای `LocksEvents.jobSkips$` را بر اساس `job` و `reason` بشمارید.

#### قرارداد Store

در این آموزش، Store با Drizzle، TypeORM و Redis نوشته شد. این بخش آنچه را هر `LockStore` برای پیاده‌سازی با پایگاه‌داده یا ORM دیگر باید انجام دهد خلاصه می‌کند. [Interface مربوط به `LockStore`](https://github.com/nestjs/locks/blob/master/lib/interfaces/lock-store.interface.ts) قرارداد کامل و Race Conditionهایی را که هر قاعده از آن‌ها جلوگیری می‌کند مستند کرده است.

**ثبت.** Store یک Singleton Provider عادی است که در Constructor خود `registerSource(this)` را روی `LocksStorage` قابل‌تزریق فراخوانی می‌کند. Registry بلافاصله ساختار آن را بررسی می‌کند، ثبت دوم را رد می‌کند مگر اینکه `replace: true` ارسال شده باشد، و هنگام مقداردهی اولیهٔ `LocksModule` قفل می‌شود و Store مورد استفاده را Log می‌کند. اگر هیچ چیزی ثبت نشده باشد، Module از `InMemoryLockStore` استفاده می‌کند که فقط در محدودهٔ یک Process مانع از گرفتن هم‌زمان یک Lock توسط چند فراخوانی‌کننده می‌شود. با `NODE_ENV=production`، راه‌اندازی در عوض با خطا متوقف می‌شود، مگر اینکه `allowInMemoryStorage: true` تنظیم کرده باشید.

**متد‌ها.** هر سه متد Atomic هستند. هر یک تعیین می‌کند که کلید در اختیار چه کسی باشد. اگر خواندن و نوشتن در دو عملیات جداگانه و پشت سر هم انجام شوند، دو فراخوانی‌کننده می‌توانند وارد بخش بحرانی شوند. این همان اجرای تکراری است که پکیج برای جلوگیری از آن طراحی شده است.

| متد | چه کاری انجام می‌دهد | چگونه Atomic می‌ماند |
| --- | --- | --- |
| `acquire(key, owner, ttl)` | اگر Lock فعالی روی کلید نباشد (Lock وجود نداشته باشد، آزاد شده باشد یا منقضی شده باشد)، کلید را با یک Fencing Token بزرگ‌تر از تمام Tokenهای قبلی آن کلید می‌گیرد | یک Insert که ردیف آزادشده یا منقضی‌شده را در همان دستور تصاحب می‌کند و انقضا را در زمان نوشتن دوباره بررسی می‌کند، تا از میان بسیاری از فراخوانی‌کنندگان هم‌زمان دقیقاً یکی برنده شود؛ Token پس از بررسی برداشته می‌شود |
| `renew(key, owner, ttl)` | زمان انقضای Lock فعال مالک را طوری تنظیم می‌کند که از این لحظه به‌مدت `ttl` معتبر باشد | یک Compare-and-Set: مالک و انقضا در `WHERE` همان دستوری قرار دارند که می‌نویسد |
| `release(key, owner)` | Lock فعال مالک را آزاد می‌کند (حذف می‌کند یا به‌عنوان آزادشده علامت می‌زند) تا فراخوانی‌کنندهٔ بعدی فوراً آن را بگیرد. هرگز Token کلید را بازنشانی نمی‌کند | یک Compare-and-Set، مانند `renew()` |

**موارد دیگری که Store باید درست انجام دهد** و همگی توسط مجموعهٔ Test بررسی می‌شوند: همهٔ متد‌ها با Lock منقضی‌شده طوری رفتار می‌کنند که انگار وجود ندارد، چه حذف شده باشد و چه نشده باشد (`expires_at > now` در همهٔ شرط‌ها، یا واگذاری انقضا به Server)؛ `ttl` بر اساس ساعت Store و به میلی‌ثانیه اندازه‌گیری می‌شود و می‌تواند چند هفته باشد (فراتر از یک عدد صحیح 32 بیتی: `bigint`، `PEXPIRE`)؛ کلیدها رشته‌هایی تا 500 نویسهٔ Unicode هستند که دقیقاً از هم متمایز نگه داشته می‌شوند؛ Tokenها اعداد صحیح ایمن و مثبت هستند که به‌شکل عدد برگردانده می‌شوند. PostgreSQL ستون `bigint` را به‌صورت رشته برمی‌گرداند مگر اینکه ORM آن را تبدیل کند؛ پکیج چنین Tokenهایی را بلافاصله با پیامی که راه‌حل را مشخص می‌کند رد می‌کند، به‌جای آنکه اجازه دهد Fencing بی‌صدا از کار بیفتد.

**با Prisma.** Drizzle Store الگوی اصلی است با همان جدول و Sequence؛ بخش [نگهداری Lockها در پایگاه‌داده](/reliability/locks#نگهداری-lockها-در-پایگاهداده) آن را با TypeORM نیز نشان می‌دهد. `acquire()` یک دستور `INSERT ... ON CONFLICT (key) DO UPDATE ... WHERE owner IS NULL OR expires_at <= clock_timestamp() RETURNING fencing_token` است که Token در بخش `SET` پس از Row Lock برداشته می‌شود. متد `upsert()` در Prisma هیچ شرطی روی Update ندارد، بنابراین از `$queryRaw` استفاده کنید. `renew()` و `release()` مالک و انقضا را در `WHERE` مربوط به `updateMany()` قرار می‌دهند و `count === 1` را بررسی می‌کنند. هرگز از `update()` پس از `findUnique()` استفاده نکنید، زیرا در این حالت خواندن پیش از نوشتن و جدا از آن انجام می‌شود.

با مجموعهٔ Test موجود در `@nestjs/locks/testing` **آن را آزمایش کنید**. `lockStoreContract()` موارد Test را برای هر Test Runner برمی‌گرداند. `concurrent: true` تعداد 16 فراخوانی‌کننده را برای هر کلید به رقابت می‌اندازد و گزینهٔ `callers` این تعداد را افزایش می‌دهد؛ آن را روی یک Server با Connection Pool اجرا کنید تا فراخوانی‌ها واقعاً هم‌پوشانی داشته باشند. `advanceTime` ساعت Store را برای موارد انقضا جلو می‌برد؛ بدون آن، Testها برای انقضای Lockها در مجموع حدود بیست‌وپنج ثانیه در زمان واقعی منتظر می‌مانند. مدت اعتبار هر Lock را `ttl` تعیین می‌کند (پیش‌فرض 2.5 ثانیه). Testها در نیمهٔ این مدت بررسی می‌کنند که Lock هنوز در اختیار دارنده باشد و پس از گذشت یک‌ششم این مدت از زمان انقضا بررسی می‌کنند که آزاد شده باشد. اگر زمان رفت‌وبرگشت Store طولانی است، این مقدار را افزایش دهید.

#### مرجع

##### گزینه‌های Module

`LocksModule.forRoot()` این گزینه‌ها را می‌پذیرد؛ `forRootAsync()` آن‌ها را از `useFactory`، `useClass` یا `useExisting` (یک کلاس پیاده‌سازی‌کنندهٔ `LocksOptionsFactory`) دریافت می‌کند. Store یک گزینه نیست: آن را با `LocksStorage` ثبت کنید، همان‌طور که در [نگهداری Lockها در پایگاه‌داده](/reliability/locks#نگهداری-lockها-در-پایگاهداده) آمده است.

| گزینه | پیش‌فرض | معنا |
| --- | --- | --- |
| `ttl` | `'30s'` | مدت اعتبار Lock بدون تمدید که تعیین می‌کند در صورت خرابی یک نمونه، نمونهٔ دیگر چه زمانی کار را تحویل می‌گیرد. مقدار پیش‌فرض برای هر Lock، Lease و Election. یک مدت‌زمان: میلی‌ثانیه یا رشته‌ای مانند `'15s'` یا `'2m'` |
| `storeTimeout` | `'10s'` | مدت انتظار برای هر فراخوانی Store (`acquire()`، `renew()`، `release()`). پس از آن، فراخوانی با `LockStoreTimeoutError` شکست می‌خورد: `acquire()` رد می‌شود، Tick اجرا نمی‌شود، در نوبت بعدی دوباره برای تمدید تلاش می‌شود و اگر Store پس از آن Lock را اعطا کند، به Store برگردانده می‌شود |
| `clock` | ساعت سیستم | یک `LockClock`. Testها یک `ManualLockClock` ارسال می‌کنند ([Test کردن](/reliability/locks#test-کردن)) |
| `allowInMemoryStorage` | `false` | با `NODE_ENV=production` و بدون Store ثبت‌شده، راه‌اندازی شکست می‌خورد؛ با مقدار `true` برنامه همچنان با In-Memory Store (یک نمونه) اجرا می‌شود |
| `isGlobal` | `true` | Module را به‌صورت سراسری ثبت می‌کند. در سطح بالای `forRoot()` و `forRootAsync()` |

##### Decoratorها و متد‌ها

| API | گزینه‌ها | نکات |
| --- | --- | --- |
| `@OnOneInstance()` | `key`، `ttl` | Job را روی نمونه‌ای اجرا می‌کند که Lease مربوط به `<key>:owner` را در اختیار دارد؛ نمونه‌های دیگر از Tick صرف‌نظر می‌کنند. [اجرای هر Job روی یک نمونه](/reliability/locks#اجرای-هر-job-روی-یک-نمونه) |
| `@WithoutOverlapping()` | `key`، `ttl` | تا زمانی که اجرایی Lock مربوط به `<key>` را در اختیار دارد، روی هر نمونه‌ای از Tick صرف‌نظر می‌کند. [جلوگیری از هم‌پوشانی یک اجرای طولانی با خودش](/reliability/locks#جلوگیری-از-همپوشانی-یک-اجرای-طولانی-با-خودش) |
| `@LeaderElection(key)` | `ttl` | روی یک Singleton Provider پیاده‌سازی‌کنندهٔ `OnLeadershipAcquired`، `OnLeadershipLost` یا هر دو. [نگهداری Feed انبار روی یک نمونه](/reliability/locks#نگهداری-feed-انبار-روی-یک-نمونه) |
| `Locks.acquire(key, options)` | `ttl`، `wait`، `signal` | یک `Lock` برمی‌گرداند، یا هنگامی که کلید همچنان در اختیار دیگری باشد یا برنامه در حال خاموش شدن باشد `null` برمی‌گرداند. [اجرای دستی Export](/reliability/locks#اجرای-دستی-export) |
| `Locks.withLock(key, fn, options)` | `ttl`، `wait`، `signal` | `fn(lock)` را در حالی اجرا می‌کند که Lock را در اختیار دارد و سپس Lock را آزاد می‌کند؛ هنگامی که کلید همچنان در اختیار دیگری باشد یا برنامه در حال خاموش شدن باشد با `LockNotAcquiredError` رد می‌شود |

- مقدار `key` به‌صورت پیش‌فرض `ClassName.methodName` است و دو Job Decorator روی یک متد آن را به اشتراک می‌گذارند. مقدار `ttl` به‌صورت پیش‌فرض مقدار Module است.
- مقدار `wait` به‌صورت پیش‌فرض `0` (یک بار تلاش) است؛ با مقدار بیشتر، تلاش‌ها با Backoff تکرار می‌شوند. `signal` انتظار را متوقف می‌کند، از جمله برای فراخوانی در جریان Store. هیچ‌یک از دو گزینهٔ `wait` و `ttl` مدت فراخوانی Store را محدود نمی‌کند؛ `storeTimeout` در Module این کار را انجام می‌دهد.
- هر `Lock` دارای `key`، `owner`، `fencingToken`، `signal`، `held`، `release()` و `[Symbol.asyncDispose]` است، بنابراین `await using` آن را آزاد می‌کند.
- `LocksContext` درون یک Job، یک Callback مربوط به `withLock()` یا `run(lock, fn)` دارای `lock`، `fencingToken` و `signal` است؛ بیرون از آن‌ها مقدارشان `undefined` است. [حفاظت از نوشتن‌ها با Fencing](/reliability/locks#حفاظت-از-نوشتنها-با-fencing)

##### رویدادها

`LocksEvents.events$` هر رویداد را Emit می‌کند و آن را روی کانال `node:diagnostics_channel` خودش نیز منتشر می‌کند. هر Payload دارای `type`، `key` و `fencingToken` است.

| رویداد | کانال | سایر Fieldها | زمان وقوع |
| --- | --- | --- | --- |
| `lock-lost` | `nestjs:locks:lock-lost` | `detectedBy`: `'renewal'` یا `'deadline'` | دارنده‌ای Lock در حال استفادهٔ خود را از دست داده است. روی آن هشدار تعریف کنید |
| `leadership-acquired` | `nestjs:locks:leadership-acquired` | ندارد | این نمونه Leader کلید `key` شد |
| `leadership-lost` | `nestjs:locks:leadership-lost` | `reason`: `'lost'` یا `'released'` | این نمونه از رهبری خارج شد: Lease از دست رفت یا کناره‌گیری کرد |

`LocksEvents.jobSkips$` یک رویداد `job-skipped` برای هر فراخوانی به یک Job با `@OnOneInstance()` یا `@WithoutOverlapping()` که پیش از `onApplicationShutdown()` بدون اجرا به پایان برسد Emit می‌کند و آن را روی `nestjs:locks:job-skipped` نیز منتشر می‌کند. این جریان از `events$` جدا است: هر نمونه‌ای به‌جز مالک از هر Tick صرف‌نظر می‌کند، بنابراین این رویدادها برای شمارش هستند، نه هشدار دادن. Payload دارای `type`، `job` (`ClassName.methodName`)، `key` (کلید خود Job، نه Lease مربوط به `<key>:owner` آن) و `reason` است:

| `reason` | زمان وقوع |
| --- | --- |
| `ownership-unavailable` | Lease مربوط به `<key>:owner` اعطا نشد: نمونهٔ دیگری آن را در اختیار دارد یا Store آن را دیرتر از آنکه قابل استفاده باشد اعطا کرده است |
| `run-lock-unavailable` | Run Lock مربوط به `<key>` اعطا نشد: اجرایی در جریان است یا Store آن را دیرتر از آنکه قابل استفاده باشد اعطا کرده است |
| `shutdown` | برنامه در حال خاموش شدن است |

```typescript
@@filename(metrics/job-skip-metrics)
@Injectable()
export class JobSkipMetrics implements OnModuleInit {
  constructor(private readonly events: LocksEvents) {}

  onModuleInit() {
    // skippedTicks: a counter from your metrics library
    this.events.jobSkips$.subscribe(({ job, reason }) => skippedTicks.add(1, { job, reason }));
  }
}
```

رویدادها فقط مشاهدات همین نمونه را عیناً بازتاب می‌دهند: آخرین اجرای یک Job را ثبت نمی‌کنند و Tickهایی را که Scheduler هرگز اجرا نکرده نمی‌شمارند. خطای Store یک Skip نیست: فراخوانی مانند قبل رد می‌شود.

> warning **هشدار** یک Subscriber روی `events$`، `jobSkips$` یا یک کانال `nestjs:locks:*` نباید خطا پرتاب کند: rxjs و Node خطای آن را به‌عنوان `uncaughtException` دوباره پرتاب می‌کنند. یک Subscriber مربوط به Skip در هر Tick اجرا می‌شود، بنابراین خطا در آن ظرف یک Tick نمایان می‌شود.

##### خطاها

هیچ‌یک از آن‌ها HTTP Status همراه خود ندارند: رقابت بر سر Lock اشتباه فراخوانی‌کننده نیست، بنابراین Handler پاسخ را انتخاب می‌کند ([اجرای دستی Export](/reliability/locks#اجرای-دستی-export) پاسخ `409` یا هنگام خاموش شدن `503` برمی‌گرداند).

| خطا | Propertyها | زمان پرتاب |
| --- | --- | --- |
| `LocksError` | ندارد | کلاس پایهٔ سه خطای زیر |
| `LockNotAcquiredError` | `key`، `waitMs`، `reason` | `withLock()` نتوانست ظرف `wait` Lock را بگیرد (`reason: 'taken'`)، یا برنامه در حال خاموش شدن است (`'shutdown'`) |
| `LockLostError` | `key`، `fencingToken`، `detectedBy` | دلیلی که `signal` یک Lock ازدست‌رفته با آن Abort می‌شود: Store تمدید را رد کرد (`'renewal'`)، یا `ttl` بدون تمدید تأییدشده سپری شد (`'deadline'`) |
| `LockStoreTimeoutError` | `key`، `method`، `timeoutMs` | فراخوانی Store (`method`: `'acquire'`، `'renew'` یا `'release'`) ظرف `storeTimeout` پاسخ نداد |
