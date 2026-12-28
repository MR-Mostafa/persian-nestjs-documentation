### Drizzle

به‌عنوان جایگزینی برای TypeORM، می‌توانید از [Drizzle ORM](https://orm.drizzle.team/) به‌همراه پکیج `@nestjs/drizzle` استفاده کنید. Drizzle یک ORM سبک و TypeScript-first است. جدول‌ها را با توابع ساده تعریف می‌کنید و Queryها را با یک Query Builder شبیه به SQL (یا API مربوط به Relational Queryها برای خواندن داده‌های تودرتو) می‌نویسید و Drizzle نوع تمام نتایج را از روی Schema استنتاج می‌کند. هیچ Entity کلاس، Decorator یا مرحلهٔ تولید کدی وجود ندارد.

برای شروع، وابستگی‌های مورد نیاز را نصب کنید. در این فصل از [PostgreSQL](https://www.postgresql.org/) با Driver `node-postgres` استفاده می‌شود، اما Drizzle از بسیاری از پایگاه‌داده‌های دیگر از جمله MySQL، SQLite و Microsoft SQL Server و همچنین پایگاه‌داده‌های Serverless مانند Neon، Turso و Cloudflare D1 پشتیبانی می‌کند. مراحل این فصل برای تمام پایگاه‌داده‌های تحت پشتیبانی Drizzle یکسان است: Driver مناسب پایگاه‌دادهٔ خود را نصب کنید و `drizzle()` را به‌جای `drizzle-orm/node-postgres` از [Entry Point](https://orm.drizzle.team/docs/connect-overview) متناظر (برای نمونه `drizzle-orm/mysql2` یا `drizzle-orm/libsql`) Import کنید.

```bash
$ npm install --save @nestjs/drizzle drizzle-orm@rc pg
$ npm install --save-dev drizzle-kit@rc @types/pg
```

> info **نکته** در این فصل از نسخهٔ 1 Drizzle ORM استفاده می‌شود که در حال حاضر با Tag `rc` منتشر شده است. مستندات Drizzle برای همین نسخه نوشته شده‌اند. `@nestjs/drizzle` از Drizzle نسخهٔ 0.35 و بالاتر نیز پشتیبانی می‌کند. در نسخه‌های 0.x، تنها Relationها و Relational Queryها نسبت به این فصل متفاوت عمل می‌کنند (بخش [ارتقا به نسخهٔ 1](https://orm.drizzle.team/docs/upgrade-v1) را ببینید).

#### Schema

در Drizzle، Schema پایگاه‌داده را با TypeScript می‌نویسید. هر جدول را با تابعی مانند `pgTable()` تعریف می‌کنید و آن را از یک فایل Schema، Export می‌کنید. بیایید جدول `users` را تعریف کنیم:

```typescript
@@filename(db/schema)
import { boolean, integer, pgTable, text } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
```

ابزارهای کمکی `$inferSelect` و `$inferInsert` نوع سطرها را از تعریف جدول استخراج می‌کنند؛ بنابراین نیازی به همگام نگه داشتن یک Model کلاس جداگانه با Schema نیست. برای مشاهدهٔ انواع ستون‌های در دسترس، بخش [تعریف Schema](https://orm.drizzle.team/docs/sql-schema-declaration) را در مستندات Drizzle ببینید.

#### ثبت پایگاه‌داده

پس از نصب وابستگی‌ها و تعریف Schema، `DrizzleModule` را در `AppModule` ریشه Import کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';

@Module({
  imports: [
    DrizzleModule.forRoot({
      drizzle,
      connection: process.env.DATABASE_URL!,
    }),
  ],
})
export class AppModule {}
```

گزینهٔ `drizzle` تابع `drizzle()` مربوط به Driver شما را می‌پذیرد. `DrizzleModule` آن را با `connection` و سایر گزینه‌های Drizzle یک بار به‌ازای هر Instance از برنامه فراخوانی می‌کند. در نتیجه، هر برنامه، از جمله هر برنامه‌ای که تست‌های E2E شما می‌سازند، Connection Pool اختصاصی خود را دریافت می‌کند که هنگام خاموش شدن آن برنامه بسته می‌شود. از آنجا که خود تابع را ارسال می‌کنید، تمام Driverهای تحت پشتیبانی Drizzle به یک شکل کار می‌کنند و TypeScript مقادیر `connection` و سایر گزینه‌ها را با Signature تابع `drizzle()` آن Driver بررسی می‌کند.

متد `forRoot()` از گزینه‌های زیر پشتیبانی می‌کند:

<table>
  <tr>
    <td><code>drizzle</code></td>
    <td>تابع <code>drizzle()</code> مربوط به Driver شما، برای نمونه تابعی که <code>drizzle-orm/node-postgres</code> آن را Export می‌کند</td>
  </tr>
  <tr>
    <td><code>connection</code></td>
    <td>یک Connection String یا گزینه‌های Connection در Driver (برای نمونه پیکربندی Pool در <code>pg</code>)</td>
  </tr>
  <tr>
    <td><code>db</code></td>
    <td>یک Instance از پایگاه‌داده که خودتان ساخته‌اید و به‌جای <code>drizzle</code> و <code>connection</code> استفاده می‌شود (ادامه را ببینید)</td>
  </tr>
  <tr>
    <td><code>autoCloseConnection</code></td>
    <td>در صورت <code>true</code> بودن، Client پایگاه‌داده (<code>db.$client</code>) هنگام خاموش شدن برنامه بسته می‌شود (پیش‌فرض: <code>true</code>)</td>
  </tr>
</table>

سایر گزینه‌ها مانند `relations`، `logger` یا `casing` نیز به `drizzle()` ارسال می‌شوند.

> info **نکته** مانند گزینه‌های هر Module دیگری، گزینه‌های `forRoot()` هنگام Import فایل `AppModule` ارزیابی می‌شوند؛ بنابراین `process.env.DATABASE_URL` باید در همان زمان مقداردهی شده باشد (برای نمونه با اجرای Node.js همراه با Flag `--env-file=.env`). برای خواندن Connection String از طریق `ConfigService`، از `forRootAsync()` استفاده کنید که در بخش «پیکربندی ناهمزمان» در ادامه توضیح داده شده است.

> info **نکته** با فراخوانی `app.close()`، Client بسته می‌شود. اگر [Shutdown Hookها](/fundamentals/lifecycle-events#application-shutdown) فعال باشند، با دریافت Signal خاتمه توسط فرایند نیز Client بسته می‌شود. Clientهای مبتنی بر Pool (مانند `node-postgres`، `postgres.js` و `mysql2`) با `end()` و سایر Clientها (مانند `better-sqlite3`، `libsql` و PGlite) با `close()` بسته می‌شوند. برای پایگاه‌داده‌ای که با تابع [`withReplicas()`](https://orm.drizzle.team/docs/read-replicas) در Drizzle ساخته شده است، Clientهای پایگاه‌دادهٔ اصلی و تمام Replicaها بسته می‌شوند (در Drizzle نسخهٔ 0.44.6 و بالاتر؛ نسخه‌های قدیمی‌تر Replicaها را در دسترس قرار نمی‌دهند و بنابراین فقط Client پایگاه‌دادهٔ اصلی بسته می‌شود). Client ثبت‌شده با چند نام مختلف، تنها یک بار بسته می‌شود.

پس از ثبت Module، می‌توانید پایگاه‌داده را در هر جای پروژه (بدون Import کردن هیچ Module دیگری) با Decorator `@InjectDrizzle()` تزریق کنید. برای نمونه:

```typescript
@@filename(app.service)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

@Injectable()
export class AppService {
  constructor(
    @InjectDrizzle()
    private readonly db: NodePgDatabase,
  ) {}
}
@@switch
import { Injectable, Dependencies } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';

@Injectable()
@Dependencies(getDrizzleToken())
export class AppService {
  constructor(db) {
    this.db = db;
  }
}
```

برای ثبت پایگاه‌داده‌ای که خودتان می‌سازید، برای نمونه پایگاه‌داده‌ای که عملیات خواندن را با تابع `withReplicas()` در Drizzle به Replicaها هدایت می‌کند، آن را به‌عنوان `db` ارسال کنید. آن را در Factory مربوط به `forRootAsync()` بسازید که به‌ازای هر برنامه یک بار اجرا می‌شود:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { withReplicas } from 'drizzle-orm/pg-core';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({
        db: withReplicas(drizzle(process.env.DATABASE_URL!), [
          drizzle(process.env.REPLICA_DATABASE_URL!),
        ]),
      }),
    }),
  ],
})
export class AppModule {}
```

> warning **هشدار** همچنین می‌توانید یک Instance از `db` را به `forRoot()` ارسال کنید. برای نمونه، ممکن است فایل `db` این Instance را Export کند و Seed Scriptهای شما نیز همان فایل را Import کنند. این Instance فقط یک بار، هنگام اولین Import فایل، ساخته می‌شود. تمام برنامه‌های ساخته‌شده از `AppModule` آن را به اشتراک می‌گذارند و نخستین برنامه‌ای که خاموش شود آن را می‌بندد؛ این موضوع باعث شکست مجموعهٔ تست‌های E2E می‌شود که برای هر تست یک برنامهٔ جدید می‌سازند. در این حالت، `autoCloseConnection` را روی `false` تنظیم کنید و خودتان Client را ببندید.

#### Queryها

برخلاف یکپارچه‌سازی TypeORM، در Drizzle مرحلهٔ `forFeature()` وجود ندارد. جدول‌های Drizzle اشیای ساده‌ای هستند که هرجا Query می‌سازید آن‌ها را Import می‌کنید و پایگاه‌داده به‌صورت سراسری ثبت می‌شود؛ بنابراین هر Provider می‌تواند آن را تزریق کند. بیایید `UsersService` را پیاده‌سازی کنیم:

```typescript
@@filename(users.service)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users, type NewUser, type User } from '../db/schema.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectDrizzle()
    private readonly db: NodePgDatabase,
  ) {}

  findAll(): Promise<User[]> {
    return this.db.select().from(users);
  }

  async findOne(id: number): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async create(user: NewUser): Promise<User> {
    const [createdUser] = await this.db.insert(users).values(user).returning();
    return createdUser;
  }

  async remove(id: number): Promise<void> {
    await this.db.delete(users).where(eq(users.id, id));
  }
}
@@switch
import { Injectable, Dependencies } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { users } from '../db/schema.js';

@Injectable()
@Dependencies(getDrizzleToken())
export class UsersService {
  constructor(db) {
    this.db = db;
  }

  findAll() {
    return this.db.select().from(users);
  }

  async findOne(id) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async create(user) {
    const [createdUser] = await this.db.insert(users).values(user).returning();
    return createdUser;
  }

  async remove(id) {
    await this.db.delete(users).where(eq(users.id, id));
  }
}
```

یک Query در Drizzle زمانی اجرا می‌شود که await شود (یا از یک تابع `async` برگردانده شود) و نوع نتیجهٔ آن از روی ستون‌هایی که انتخاب می‌کند استنتاج می‌شود. مستندات Drizzle بخش‌های [انتخاب](https://orm.drizzle.team/docs/select)، [درج](https://orm.drizzle.team/docs/insert)، [به‌روزرسانی](https://orm.drizzle.team/docs/update) و [حذف](https://orm.drizzle.team/docs/delete) سطرها را با جزئیات پوشش می‌دهند.

#### Relationها

Relationها ارتباط‌های میان دو یا چند جدول بر پایهٔ فیلدهای مشترک، معمولاً Primary Key و Foreign Key، هستند. [Relational Queryها](https://orm.drizzle.team/docs/rqb-v2) در Drizzle از آن‌ها برای واکشی داده‌های تودرتو، مانند کاربران همراه با عکس‌هایشان، بدون نوشتن دستی Join استفاده می‌کنند.

بیایید جدول `photos` را اضافه کنیم که ستون `userId` آن به جدول `users` ارجاع می‌دهد:

```typescript
@@filename(db/schema)
export const photos = pgTable('photos', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  url: text().notNull(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
});
```

Relationهای کل Schema را به‌صورت یکجا با تابع `defineRelations()` تعریف می‌کنید. برای نمونه، هر کاربر می‌تواند چند عکس داشته باشد و هر عکس متعلق به یک کاربر است:

```typescript
@@filename(db/relations)
import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

export const relations = defineRelations(schema, (r) => ({
  users: {
    photos: r.many.photos(),
  },
  photos: {
    user: r.one.users({
      from: r.photos.userId,
      to: r.users.id,
    }),
  },
}));
```

برای در دسترس قرار دادن Relationها در Relational Queryها، آن‌ها را با گزینهٔ `relations` به `drizzle()` ارسال کنید:

```typescript
DrizzleModule.forRoot({
  drizzle,
  connection: process.env.DATABASE_URL!,
  relations,
}),
```

اکنون نوع پایگاه‌داده به Relationها وابسته است؛ بنابراین آن را یک بار تعریف کنید و هرجا پایگاه‌داده را تزریق می‌کنید از آن استفاده کنید:

```typescript
@@filename(db/database)
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { relations } from './relations.js';

export type Database = NodePgDatabase<typeof relations>;
```

با این تنظیم، Typeها در سراسر API مربوط به `db.query` مشخص‌اند:

```typescript
@@filename(users.service)
@Injectable()
export class UsersService {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}

  findOneWithPhotos(id: number) {
    return this.db.query.users.findFirst({
      where: { id },
      with: { photos: true },
    });
  }
}
```

> info **نکته** Relationها فقط در اجرای Relational Queryها نقش دارند. قیدهای Foreign Key را با `references()` در تعریف جدول مشخص می‌کنید. برای اطلاعات بیشتر، بخش [Relationها](https://orm.drizzle.team/docs/relations-v2) را در مستندات Drizzle ببینید.

#### Transactionهای Drizzle

Transaction پایگاه‌داده یک واحد کار است که سامانهٔ مدیریت پایگاه‌داده آن را به‌صورت یکپارچه و مستقل از سایر Transactionها در نظر می‌گیرد: یا تمام تغییرات آن اعمال می‌شوند، یا هیچ‌کدام اعمال نمی‌شوند. برای اطلاعات بیشتر، صفحهٔ [Database transaction](https://en.wikipedia.org/wiki/Database_transaction) در ویکی‌پدیا را ببینید.

برای شروع یک [Transaction در Drizzle](https://orm.drizzle.team/docs/transactions)، متد `transaction()` پایگاه‌دادهٔ تزریق‌شده را فراخوانی کنید. Callback یک شیء Transaction (`tx`) دریافت می‌کند که همان Query API پایگاه‌داده را ارائه می‌دهد:

```typescript
async deactivate(id: number) {
  await this.db.transaction(async (tx) => {
    await tx.update(users).set({ isActive: false }).where(eq(users.id, id));
    await tx.delete(photos).where(eq(photos.userId, id));
  });
}
```

اگر Callback خطا پرتاب کند یا `tx.rollback()` را فراخوانی کند، عملیات Rollback روی Transaction انجام می‌شود و `transaction()` با همان خطا Reject می‌شود. در غیر این صورت، عملیات Commit روی Transaction انجام می‌شود و `transaction()` با مقداری که Callback برگردانده است Resolve می‌شود. Queryهایی که متعلق به Transaction هستند باید از طریق `tx` اجرا شوند، نه از طریق پایگاه‌دادهٔ تزریق‌شده.

> info **نکته** برای اینکه کد چند Provider را در یک Transaction اجرا کنید و نیازی به ارسال `tx` بین آن‌ها نداشته باشید، از `AsyncLocalStorage` برای انتقال Transaction بین Providerها استفاده کنید. پکیج [`nestjs-cls`](/recipes/async-local-storage#nestjs-cls) یک Transactional Plugin همراه با [Drizzle Adapter](https://papooch.github.io/nestjs-cls/plugins/available-plugins/transactional/drizzle-orm-adapter) ارائه می‌دهد که این کار را انجام می‌دهد.

#### Repositoryهای سفارشی

Drizzle لایهٔ Repository ندارد: Queryها را از روی پایگاه‌دادهٔ تزریق‌شده و تعریف جدول‌ها می‌سازید. برای نگه داشتن Queryهای یک جدول در یک محل و ساده کردن Unit Test کلاسهایی که از آن‌ها استفاده می‌کنند، می‌توانید خودتان یک Repository به‌صورت یک Provider معمولی بنویسید:

```typescript
@@filename(users.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { users, type User } from '../db/schema.js';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectDrizzle()
    private readonly db: Database,
  ) {}

  findActive(): Promise<User[]> {
    return this.db.select().from(users).where(eq(users.isActive, true));
  }

  async deactivate(id: number): Promise<void> {
    await this.db.update(users).set({ isActive: false }).where(eq(users.id, id));
  }
}
```

`UsersRepository` را در آرایهٔ `providers` در `UsersModule` ثبت کنید و به‌جای پایگاه‌داده، آن را در `UsersService` تزریق کنید. در Unit Testها، آن را با یک [Provider سفارشی](/fundamentals/custom-providers) جایگزین کنید که مقدار `useValue` آن شیئی است که متد‌های مورد استفادهٔ Service شما، مانند `findActive()`، را پیاده‌سازی می‌کند.

> warning **هشدار** متد‌های Repository روی پایگاه‌دادهٔ تزریق‌شده Query اجرا می‌کنند، نه روی `tx` یک Transaction. اگر از Connection Pool استفاده کنید و در جای دیگری با `db.transaction()` یک Transaction آغاز کنید، این متد‌ها روی Connection دیگری اجرا می‌شوند و در نتیجه بخشی از آن Transaction نیستند. برای اجرای آن‌ها درون یک Transaction، `tx` را به‌عنوان پارامتر بپذیرید یا همان‌طور که در بالا توضیح داده شد، از `nestjs-cls` برای انتقال Transaction استفاده کنید.

#### Migrationها

[Migrationها](https://orm.drizzle.team/docs/migrations) Schema پایگاه‌داده را به‌صورت گام‌به‌گام به‌روزرسانی می‌کنند تا با مدل دادهٔ برنامه همگام بماند، در حالی که داده‌های موجود حفظ می‌شوند. برای تولید و اجرای Migrationها، Drizzle یک CLI اختصاصی به نام [Drizzle Kit](https://orm.drizzle.team/docs/kit-overview) ارائه می‌دهد که تنظیمات خود را از فایل `drizzle.config.ts` در پوشهٔ ریشهٔ پروژه می‌خواند:

```typescript
@@filename(drizzle.config)
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

با وجود این فایل، دستور `npx drizzle-kit generate` فایل‌های SQL Migration را از تغییرات Schema شما می‌سازد و `npx drizzle-kit migrate` آن‌ها را روی پایگاه‌داده اعمال می‌کند.

Drizzle Kit خارج از برنامهٔ Nest اجرا می‌شود؛ بنابراین Migrationها نمی‌توانند از Dependency Injection یا سایر قابلیت‌های اختصاصی Nest استفاده کنند. Drizzle Kit فایل `.env` را از پوشهٔ محل اجرا بارگذاری می‌کند؛ بنابراین `process.env.DATABASE_URL` بدون `ConfigModule` در `drizzle.config.ts` در دسترس است. متغیرهایی که از قبل در محیط تنظیم شده‌اند نسبت به فایل اولویت دارند.

اگر می‌خواهید Migrationهای در انتظار هنگام راه‌اندازی برنامه اعمال شوند، پایگاه‌داده را در یک Factory مربوط به `forRootAsync()` بسازید و Migrationها را آنجا اعمال کنید. این Factory می‌تواند `async` باشد و Nest تا زمان Resolve شدن آن، Providerهایی را که پایگاه‌داده را تزریق می‌کنند نمی‌سازد:

```typescript
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

DrizzleModule.forRootAsync({
  useFactory: async () => {
    const db = drizzle(process.env.DATABASE_URL!, { relations });
    await migrate(db, { migrationsFolder: './drizzle' });
    return { db };
  },
}),
```

> warning **هشدار** هنگامی که چند Instance از برنامه هم‌زمان راه‌اندازی می‌شوند، هر یک از آن‌ها تلاش می‌کند Migrationها را اعمال کند. در چنین Deploymentهایی، به‌جای این روش، `drizzle-kit migrate` را به‌عنوان مرحلهٔ جداگانه‌ای از فرایند انتشار خود اجرا کنید.

<app-banner-courses></app-banner-courses>

#### چند پایگاه‌داده

برخی پروژه‌ها به چند Connection پایگاه‌داده نیاز دارند و `DrizzleModule` از این حالت نیز پشتیبانی می‌کند. هر پایگاه‌داده را با یک Import جداگانه از `DrizzleModule` ثبت کنید. در این حالت، تمام پایگاه‌داده‌ها به‌جز یکی باید نام داشته باشند:

```typescript
@Module({
  imports: [
    DrizzleModule.forRoot({
      drizzle,
      connection: process.env.DATABASE_URL!,
      relations,
    }),
    DrizzleModule.forRoot({
      name: 'analytics',
      drizzle,
      connection: process.env.ANALYTICS_DATABASE_URL!,
    }),
  ],
})
export class AppModule {}
```

> warning **توجه** پایگاه‌داده‌ای که بدون `name` ثبت شود، `default` نام‌گذاری می‌شود. چند پایگاه‌داده را بدون نام یا با نام یکسان ثبت نکنید: در این حالت همگی یک Injection Token مشترک خواهند داشت و تنها یکی از آن‌ها تزریق می‌شود.

نیازی نیست پایگاه‌داده‌ها Driver یکسانی داشته باشند: `analytics` می‌تواند به‌راحتی یک فایل SQLite باشد که با تابع `drizzle()` از `drizzle-orm/better-sqlite3` باز شده است. برای تزریق پایگاه‌داده‌ای غیر از پایگاه‌دادهٔ پیش‌فرض، نام آن را به Decorator `@InjectDrizzle()` ارسال کنید:

```typescript
@Injectable()
export class ReportsService {
  constructor(
    @InjectDrizzle('analytics')
    private readonly analyticsDb: NodePgDatabase,
  ) {}
}
```

همچنین می‌توانید هر پایگاه‌داده‌ای را با تابع `getDrizzleToken()` در یک Factory Provider تزریق کنید؛ این تابع Injection Token پایگاه‌دادهٔ مورد نظر را بر اساس نام آن برمی‌گرداند:

```typescript
@Module({
  providers: [
    {
      provide: ReportsService,
      useFactory: (analyticsDb: NodePgDatabase) => {
        return new ReportsService(analyticsDb);
      },
      inject: [getDrizzleToken('analytics')],
    },
  ],
})
export class ReportsModule {}
```

#### تست

در زمان اجرای Unit Test برای یک برنامه، معمولاً می‌خواهید از اتصال به پایگاه‌داده پرهیز کنید تا مجموعهٔ تست‌ها مستقل و سریع بمانند. با این حال، کلاس‌های شما به پایگاه‌دادهٔ تزریق‌شده با `@InjectDrizzle()` وابسته‌اند. برای حل این مشکل، پایگاه‌داده را با استفاده از یک [Provider سفارشی](/fundamentals/custom-providers) با یک Mock جایگزین کنید. تابع `getDrizzleToken()` مقدار Injection Token پایگاه‌دادهٔ پیش‌فرض (یا پایگاه‌داده‌ای که نام آن را ارسال می‌کنید) را برمی‌گرداند:

```typescript
@Module({
  providers: [
    UsersService,
    {
      provide: getDrizzleToken(),
      useValue: mockDb,
    },
  ],
})
export class UsersModule {}
```

اکنون Nest هرجا یک کلاس با Decorator `@InjectDrizzle()` پایگاه‌داده را درخواست کند، شیء `mockDb` را تزریق می‌کند. Query Builder در Drizzle زنجیره‌ای است (برای نمونه `select().from().where()`)؛ بنابراین یک Mock باید تمام متد‌های موجود در زنجیره‌ای را که کد شما فراخوانی می‌کند پیاده‌سازی کند. برای Queryهای پیچیده‌تر، یا Queryها را به [Repositoryهای سفارشی](/data/drizzle#repositoryهای-سفارشی) منتقل کنید و همان Repositoryها را Mock کنید، یا این تست‌ها را روی یک پایگاه‌دادهٔ واقعی اجرا کنید.

#### پیکربندی ناهمزمان

برای ارسال گزینه‌های `DrizzleModule` به‌صورت ناهمزمان به‌جای حالت ایستا، از متد `forRootAsync()` استفاده کنید. این متد از چند روش برای ارائهٔ گزینه‌ها پشتیبانی می‌کند.

یک روش، استفاده از تابع Factory است. این Factory مانند هر [Provider ناهمزمان](/fundamentals/async-providers) دیگری رفتار می‌کند: می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند. همان گزینه‌های `forRoot()` (به‌جز `name`) را برمی‌گرداند، یعنی یا `drizzle` و `connection` یا یک Instance از `db`:

```typescript
DrizzleModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (configService: ConfigService) => ({
    drizzle,
    connection: configService.getOrThrow<string>('DATABASE_URL'),
    relations,
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید از ساختار `useClass` استفاده کنید:

```typescript
DrizzleModule.forRootAsync({
  imports: [ConfigModule],
  useClass: DrizzleConfigService,
});
```

با این ساختار، `DrizzleModule` کلاس `DrizzleConfigService` را نمونه‌سازی می‌کند، وابستگی‌های آن را از Moduleهای موجود در `imports`، Resolve می‌کند و متد `createDrizzleOptions()` آن را برای دریافت گزینه‌ها فراخوانی می‌کند. بنابراین `DrizzleConfigService` باید Interface `DrizzleOptionsFactory` را پیاده‌سازی کند:

```typescript
@Injectable()
class DrizzleConfigService implements DrizzleOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  createDrizzleOptions(): DrizzleModuleFactoryOptions {
    return {
      drizzle,
      connection: this.configService.getOrThrow<string>('DATABASE_URL'),
      relations,
    };
  }
}
```

> info **نکته** `createDrizzleOptions()` نام پایگاه‌دادهٔ در حال ثبت را دریافت می‌کند (`undefined` برای پایگاه‌دادهٔ پیش‌فرض)؛ بنابراین یک کلاس می‌تواند چند پایگاه‌داده را پیکربندی کند.

برای استفادهٔ مجدد از یک Provider متعلق به Module دیگر به‌جای نمونه‌سازی `DrizzleConfigService` درون `DrizzleModule`، از ساختار `useExisting` استفاده کنید:

```typescript
DrizzleModule.forRootAsync({
  imports: [DatabaseConfigModule],
  useExisting: DrizzleConfigService,
});
```

این روش مانند `useClass` عمل می‌کند، با یک تفاوت کلیدی: `DrizzleModule` به‌جای ساخت یک Instance جدید، از همان Instance مربوط به `DrizzleConfigService` که توسط یک Module Import شده (در اینجا `DatabaseConfigModule`) Export شده است دوباره استفاده می‌کند.
