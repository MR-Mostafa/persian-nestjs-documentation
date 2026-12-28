### Prisma

[Prisma](https://www.prisma.io) یک ORM [متن‌باز](https://github.com/prisma/prisma) برای Node.js و TypeScript است. می‌توانید از آن به‌عنوان **جایگزینی** برای نوشتن SQL خام یا سایر ابزارهای دسترسی به پایگاه‌داده مانند SQL Query Builderها (مانند [knex.js](https://knexjs.org/)) یا سایر ORMها (مانند [TypeORM](https://typeorm.io/) و [Sequelize](https://sequelize.org/)) استفاده کنید. Prisma از PostgreSQL، MySQL، SQL Server، SQLite، CockroachDB و MongoDB پشتیبانی می‌کند ([پایگاه‌داده‌های تحت پشتیبانی](https://www.prisma.io/docs/orm/reference/supported-databases) را ببینید). این فصل از Prisma ORM 7 استفاده می‌کند که با پایگاه‌داده‌های SQL کار می‌کند؛ پروژه‌های MongoDB فعلاً روی Prisma ORM 6 باقی می‌مانند.

با اینکه می‌توانید از Prisma با JavaScript ساده نیز استفاده کنید، این ابزار به‌طور کامل از قابلیت‌های TypeScript بهره می‌برد و سطحی از Type Safety ارائه می‌دهد که فراتر از تضمین‌های سایر ORMها در اکوسیستم TypeScript است. برای جزئیات، [مقایسهٔ تضمین‌های Type Safety در Prisma و TypeORM](https://www.prisma.io/docs/orm/more/comparisons/prisma-and-typeorm#type-safety) را ببینید.

Prisma هیچ پکیج اختصاصی برای Nest ندارد. در عوض، از روی Prisma Schema خود یک Client با تضمین Type Safety (یعنی Prisma Client) تولید می‌کنید، آن را درون یک Provider قرار می‌دهید و آن Provider را هرجا که به دسترسی به پایگاه‌داده نیاز دارید تزریق می‌کنید. این فصل این یکپارچه‌سازی را با یک پایگاه‌دادهٔ [SQLite](https://sqlite.org/) راه‌اندازی می‌کند که نیازی به Server پایگاه‌داده ندارد، و در طول مسیر تفاوت‌های مربوط به PostgreSQL، MySQL و SQL Server را نیز یادآوری می‌کند.

> info **توجه** برای آشنایی کلی با نحوهٔ کارکرد Prisma، راهنمای [شروع سریع](https://www.prisma.io/docs/getting-started/prisma-orm/quickstart/prisma-postgres) را دنبال کنید یا بخش [مقدمه](https://www.prisma.io/docs/orm/overview/introduction/what-is-prisma) را در [مستندات Prisma](https://www.prisma.io/docs) بخوانید. برای افزودن Prisma به پروژه‌ای که از قبل پایگاه‌داده دارد، راهنمای [افزودن Prisma به پروژهٔ موجود](https://www.prisma.io/docs/getting-started/setup-prisma/add-to-existing-project-typescript-postgres) را دنبال کنید. اگر در حال مهاجرت از TypeORM هستید، راهنمای [مهاجرت از TypeORM به Prisma](https://www.prisma.io/docs/guides/migrate-from-typeorm) را بخوانید.

#### نصب

[Prisma CLI](https://www.prisma.io/docs/orm/tools/prisma-cli) و `dotenv` را به‌عنوان وابستگی‌های توسعه نصب کنید، سپس Prisma Client و Driver Adapter مربوط به پایگاه‌دادهٔ خود را نصب کنید. برای SQLite، Adapter `@prisma/adapter-better-sqlite3` خود Driver `better-sqlite3` را نیز نصب می‌کند:

```bash
$ npm install prisma@7 dotenv --save-dev
$ npm install @prisma/client@7 @prisma/adapter-better-sqlite3
```

> warning **هشدار** Prisma ORM 7 را همان‌طور که در بالا نشان داده شده است به‌صراحت نصب کنید. در زمان نگارش این متن، Tag `latest` در پکیج `prisma` روی npm به نسخهٔ پیش‌انتشار Prisma 8 اشاره دارد که CLI متفاوتی است و دستورهای `prisma migrate` و `prisma generate` مورد استفاده در این فصل را ندارد. `prisma` و `@prisma/client` را روی یک نسخهٔ اصلی یکسان نگه دارید.

<details><summary>اگر از PostgreSQL، MySQL، SQL Server یا Azure SQL استفاده می‌کنید، این بخش را باز کنید</summary>

به‌جای `@prisma/adapter-better-sqlite3`، Adapter مربوط به پایگاه‌دادهٔ خود را نصب کنید. هر Adapter پکیج شامل Driver پایگاه‌دادهٔ خود است.

- برای PostgreSQL:

```bash
$ npm install @prisma/adapter-pg
```

- برای MySQL (و MariaDB):

```bash
$ npm install @prisma/adapter-mariadb
```

- برای SQL Server و Azure SQL:

```bash
$ npm install @prisma/adapter-mssql
```

</details>

سپس، پیکربندی اولیهٔ Prisma را با دستور `init` ایجاد کنید. پیش از دستورهای Prisma CLI، پیشوند `npx` را قرار دهید تا نسخهٔ نصب‌شده در پروژهٔ شما اجرا شود:

```bash
$ npx prisma init --datasource-provider sqlite --output ../src/generated/prisma
```

این دستور فایل‌های زیر را ایجاد می‌کند:

- `prisma/schema.prisma`: شامل Schema پایگاه‌دادهٔ شما، از جمله Data Source Provider و Generator مربوط به Prisma Client است
- `prisma7.config.ts`: فایل پیکربندی Prisma است که در پوشهٔ ریشهٔ پروژه ساخته می‌شود. محل Schema و Migrationها را مشخص می‌کند و Connection URL پایگاه‌داده را از متغیر محیطی `DATABASE_URL` می‌خواند. نسخه‌های Prisma ORM پیش از 7.10 نام این فایل را `prisma.config.ts` می‌گذارند که Prisma همچنان آن را می‌شناسد.
- `.env`: یک فایل [dotenv](https://github.com/motdotla/dotenv) است که Connection URL پایگاه‌داده را در متغیر محیطی `DATABASE_URL` ذخیره می‌کند

همچنین `.env` و پوشهٔ Client تولیدشده را به فایل `.gitignore` شما اضافه می‌کند.

#### تنظیم مسیر خروجی Generator

Prisma Client در پوشه‌ای تولید می‌شود که توسط فیلد `output` در بلوک `generator`، نسبت به فایل Schema، تعیین شده است. گزینهٔ `--output` در بالا Client را درون `src` قرار می‌دهد تا همراه با بقیهٔ برنامهٔ شما Compile شود. بدون این گزینه، `prisma init` مسیر را روی `../generated/prisma` تنظیم می‌کند که خارج از `src` است. همچنین می‌توانید مسیر را مستقیماً در Prisma Schema خود تنظیم کنید:

```groovy
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
```

از آنجا که Client تولیدشده از Version Control مستثنا است، پیش از Build کردن برنامه در یک Checkout تازه یا در CI دستور `npx prisma generate` را اجرا کنید.

#### پیکربندی قالب Module

Prisma قالب Module مربوط به Client تولیدشده را از فایل `tsconfig.json` شما استنتاج می‌کند. اگر پروژهٔ NestJS شما از ES Moduleها استفاده می‌کند (حالت پیش‌فرض برای پروژه‌های جدید)، یک Client از نوع ES Module دریافت می‌کند و نیازی به پیکربندی اضافه ندارد.

اگر پروژهٔ شما از CommonJS استفاده می‌کند، `moduleFormat` را در Generator روی `cjs` تنظیم کنید:

```groovy
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "cjs"
}
```

> info **توجه** Client تولیدشدهٔ ESM به `import.meta` وابسته است که در CommonJS در دسترس نیست. نسخه‌های پیش از Prisma ORM 7.10 هر زمان که در `tsconfig.json` گزینهٔ `module` روی `nodenext` تنظیم شده باشد، حتی در یک پروژهٔ CommonJS، یک ES Module تولید می‌کنند؛ بنابراین به‌جای اتکا به استنتاج خودکار، `moduleFormat` را به‌صراحت تنظیم کنید.

#### تنظیم Connection پایگاه‌داده

بلوک `datasource` در فایل `schema.prisma` مشخص می‌کند از کدام پایگاه‌داده استفاده می‌کنید. با گزینهٔ `--datasource-provider sqlite`، دستور `prisma init` فیلد `provider` آن را روی `sqlite` تنظیم می‌کند (پیش‌فرض `postgresql` است):

```groovy
datasource db {
  provider = "sqlite"
}
```

خود Connection URL بخشی از Schema نیست: فایل پیکربندی Prisma آن را از متغیر محیطی `DATABASE_URL` می‌خواند که `prisma init` در `.env` تنظیم می‌کند:

```bash
DATABASE_URL="file:./dev.db"
```

یک پایگاه‌دادهٔ SQLite یک فایل ساده است؛ بنابراین به‌جای _Host_ و _Port_، Connection URL به یک فایل محلی اشاره می‌کند که در این مثال `dev.db` در پوشهٔ ریشهٔ پروژه است. Prisma هنگام اجرای نخستین Migration این فایل را ایجاد می‌کند.

Prisma CLI فایل `.env` را از طریق Import مربوط به `dotenv/config` در ابتدای فایل پیکربندی Prisma بارگذاری می‌کند. با این حال، برنامهٔ NestJS شما `.env` را به‌صورت خودکار بارگذاری نمی‌کند. پکیج `@nestjs/config` را نصب و [`ConfigModule`](/application/configuration) را به‌صورت سراسری در `AppModule` ثبت کنید تا `PrismaService` بتواند `DATABASE_URL` را از طریق `ConfigService` بخواند:

```bash
$ npm install @nestjs/config
```

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
})
export class AppModule {}
```

<details><summary>اگر از PostgreSQL، MySQL، SQL Server یا Azure SQL استفاده می‌کنید، این بخش را باز کنید</summary>

در PostgreSQL، MySQL و SQL Server، Connection URL به _Server پایگاه‌داده_ اشاره می‌کند. Provider متناظر را به `prisma init` ارسال کنید (برای نمونه `--datasource-provider postgresql`) یا فیلد `provider` در بلوک `datasource` را تغییر دهید و `DATABASE_URL` را در `.env` تنظیم کنید. برای قالب مورد نیاز، [مرجع Connection URLها](https://www.prisma.io/docs/orm/reference/connection-urls) را ببینید.

**PostgreSQL**

```groovy
datasource db {
  provider = "postgresql"
}
```

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=SCHEMA"
```

Placeholderهای با حروف بزرگ را با Credentials پایگاه‌دادهٔ خود جایگزین کنید. اگر مطمئن نیستید برای Placeholder `SCHEMA` چه مقداری قرار دهید، به احتمال زیاد مقدار پیش‌فرض `public` مناسب است. اگر هنوز Server پایگاه‌دادهٔ PostgreSQL ندارید، دستور `npx prisma dev` را اجرا کنید تا یک پایگاه‌دادهٔ محلی Prisma Postgres در Terminal شما راه‌اندازی شود.

**MySQL**

```groovy
datasource db {
  provider = "mysql"
}
```

```bash
DATABASE_URL="mysql://USER:PASSWORD@HOST:PORT/DATABASE"
```

Placeholderهای با حروف بزرگ را با Credentials پایگاه‌دادهٔ خود جایگزین کنید.

**Microsoft SQL Server / Azure SQL Server**

```groovy
datasource db {
  provider = "sqlserver"
}
```

```bash
DATABASE_URL="sqlserver://HOST:PORT;database=DATABASE;user=USER;password=PASSWORD;encrypt=true"
```

Placeholderهای با حروف بزرگ را با Credentials پایگاه‌دادهٔ خود جایگزین کنید. اگر مطمئن نیستید برای گزینهٔ `encrypt` چه مقداری قرار دهید، به احتمال زیاد مقدار پیش‌فرض `true` مناسب است.

</details>

#### Modelها و Migrationها

[Prisma Migrate](https://www.prisma.io/docs/orm/prisma-migrate/getting-started) فایل‌های SQL Migration را از مدل دادهٔ اعلانی موجود در Prisma Schema شما تولید می‌کند. این فایل‌های Migration کاملاً قابل سفارشی‌سازی هستند؛ بنابراین می‌توانید قابلیت‌های اضافی پایگاه‌دادهٔ زیربنایی را پیکربندی کنید یا دستورهای اضافی (برای نمونه برای Seed کردن) در آن‌ها بگنجانید.

این فصل از دو Model استفاده می‌کند. آن‌ها را به فایل `schema.prisma` خود اضافه کنید:

```groovy
model User {
  id    Int     @default(autoincrement()) @id
  email String  @unique
  name  String?
  posts Post[]
}

model Post {
  id        Int      @default(autoincrement()) @id
  title     String
  content   String?
  published Boolean? @default(false)
  author    User?    @relation(fields: [authorId], references: [id])
  authorId  Int?
}
```

سپس نخستین Migration را تولید و روی پایگاه‌داده اجرا کنید:

```bash
$ npx prisma migrate dev --name init
```

دستور `prisma migrate dev` فایل‌های SQL را تولید می‌کند و آن‌ها را مستقیماً روی پایگاه‌داده اجرا می‌کند. از آنجا که پایگاه‌داده هنوز وجود ندارد، فایل `dev.db` را نیز ایجاد می‌کند. فایل‌های Migration در پوشهٔ `prisma` ساخته می‌شوند:

```bash
$ tree prisma
prisma
├── migrations
│   ├── 20201207100915_init
│   │   └── migration.sql
│   └── migration_lock.toml
└── schema.prisma
```

<details><summary>برای مشاهدهٔ دستورهای SQL تولیدشده، این بخش را باز کنید</summary>

جدول‌های زیر در پایگاه‌دادهٔ SQLite شما ایجاد شدند:

```sql
-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "email" TEXT NOT NULL,
    "name" TEXT
);

-- CreateTable
CREATE TABLE "Post" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "published" BOOLEAN DEFAULT false,
    "authorId" INTEGER,
    CONSTRAINT "Post_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
```

</details>

#### تولید Prisma Client

Prisma Client یک Client پایگاه‌دادهٔ Type-Safe است که از روی Prisma Schema شما _تولید می‌شود_. این رویکرد به Prisma Client امکان می‌دهد عملیات [CRUD](https://www.prisma.io/docs/orm/prisma-client/queries/crud) را به‌صورت _متناسب_ با Modelهای شما ارائه دهد. Client و Typeهای آن را با دستور `generate` تولید کنید:

```bash
$ npx prisma generate
```

`prisma migrate dev` این دستور را برای شما اجرا نمی‌کند. هر زمان که Schema خود را تغییر دادید، `prisma generate` را دوباره اجرا کنید تا Client و Typeهای آن همگام بمانند.

فایل تولیدشدهٔ `client.ts` همان Entry Point مربوط به Client است. این فایل کلاس `PrismaClient`، یک Type برای هر Model (برای نمونه `User` و `Post`) و Namespace `Prisma` را که شامل Typeهای ورودی Queryها است (برای نمونه `Prisma.UserCreateInput`) Export می‌کند. مانند هر Import نسبی دیگری در یک پروژهٔ ESM، آن را با پسوند `.js` Import کنید (`./generated/prisma/client.js`).

#### PrismaService

در یک برنامهٔ NestJS، Prisma Client را از طریق یک Provider در دسترس قرار می‌دهید. یک کلاس به نام `PrismaService` بسازید که از `PrismaClient` ارث‌بری کند تا Service دارای کل API مربوط به Prisma Client باشد، و Driver Adapter پایگاه‌دادهٔ خود را به Constructor `PrismaClient` ارسال کنید. Prisma ORM 7 برای ساخت Client به یک Driver Adapter (یا یک Prisma Accelerate URL) نیاز دارد.

یک فایل `prisma.service.ts` در پوشهٔ `src/prisma` ایجاد کنید:

```typescript
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const adapter = new PrismaBetterSqlite3({
      url: configService.getOrThrow<string>('DATABASE_URL'),
    });
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

Constructor پیش از فراخوانی `super()`، مقدار `DATABASE_URL` را از طریق `ConfigService` می‌خواند. اگر این متغیر تنظیم نشده باشد، متد `getOrThrow()` خطا پرتاب می‌کند؛ بنابراین نبود Connection URL برنامه را در زمان راه‌اندازی متوقف می‌کند. Hookهای `onModuleInit()` و `onModuleDestroy()` این Connection را مدیریت می‌کنند، همان‌طور که در بخش [چرخهٔ حیات Connection](#چرخهٔ-حیات-connection) توضیح داده شده است.

> info **نکته** اگر از `@nestjs/config` استفاده نمی‌کنید، Node.js را با Flag `--env-file=.env` اجرا کنید و به‌جای آن در Constructor `process.env.DATABASE_URL` را بخوانید.

<details><summary>اگر از PostgreSQL، MySQL، SQL Server یا Azure SQL استفاده می‌کنید، این بخش را باز کنید</summary>

`PrismaBetterSqlite3` را با Adapter کلاس پایگاه‌دادهٔ خود (`PrismaPg`، `PrismaMariaDb` یا `PrismaMssql`) جایگزین کنید و تنظیمات Connection را که Driver آن انتظار دارد ارسال کنید. هر یک از این Adapterها یک Connection String نیز می‌پذیرند. برای نمونه، با PostgreSQL:

```typescript
import { PrismaPg } from '@prisma/adapter-pg';

// inside the PrismaService constructor
const adapter = new PrismaPg({
  connectionString: configService.getOrThrow<string>('DATABASE_URL'),
});
super({ adapter });
```

</details>

#### چرخهٔ حیات Connection

Prisma Client به‌صورت Lazy، یعنی هنگام ارسال نخستین Query، متصل می‌شود. فراخوانی `$connect()` در Hook `onModuleInit()` باعث می‌شود Connection در زمان راه‌اندازی برنامه برقرار شود تا در صورت پیکربندی نادرست Connection، خطا در زمان راه‌اندازی رخ دهد، نه در نخستین Request.

فراخوانی `$disconnect()` در Hook `onModuleDestroy()` هنگام خاموش شدن برنامه Connection را می‌بندد. همچنین Driver Adapter را آزاد می‌کند که باعث بسته شدن Connection زیربنایی Driver می‌شود (برای نمونه Connection Pool ساخته‌شده توسط `PrismaPg` را می‌بندد). Nest هنگام فراخوانی `app.close()` متد `onModuleDestroy()` را فراخوانی می‌کند. برای فراخوانی آن هنگامی که فرایند یک Signal خاتمه مانند `SIGTERM` دریافت می‌کند، Shutdown Hookها را در فایل `main.ts` فعال کنید:

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

برای آشنایی بیشتر با Shutdown Hookها، بخش [Application shutdown](/fundamentals/lifecycle-events#application-shutdown) را ببینید.

> info **نکته** Prisma ORM 7 از Event `beforeExit` (`$on('beforeExit', ...)`)، که یکپارچه‌سازی‌های قدیمی‌تر Prisma از آن برای بستن برنامه استفاده می‌کردند، پشتیبانی نمی‌کند. به‌جای آن از Lifecycle Hookهای Nest، همان‌طور که در بالا نشان داده شد، استفاده کنید.

#### PrismaModule

`PrismaService` را در یک Module اختصاصی ثبت کنید که آن را Export کند. یک فایل `prisma.module.ts` کنار Service ایجاد کنید:

```typescript
import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

`PrismaModule` را در تمام Moduleهایی که به دسترسی به پایگاه‌داده نیاز دارند Import کنید. Providerها به‌صورت پیش‌فرض Singleton هستند؛ بنابراین همهٔ این Moduleها یک Instance از `PrismaService` و Connection آن را به اشتراک می‌گذارند.

> info **نکته** اگر بیشتر Moduleهای شما به دسترسی به پایگاه‌داده نیاز دارند، می‌توانید Decorator `@Global()` را روی `PrismaModule` قرار دهید و آن را تنها یک بار در Module ریشه Import کنید. برای بررسی مزایا و معایب این کار، بخش [Global Moduleها](/modules#global-moduleها) را ببینید.

#### اجرای Query از درون Serviceها

پس از آماده شدن `PrismaModule`، `PrismaService` را در Providerهای خود تزریق کنید و از طریق Propertyهای Model آن مانند `this.prisma.user` روی پایگاه‌داده Query اجرا کنید. `UsersService` زیر Queryهای CRUD مربوط به Model `User` را Wrap می‌کند:

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma, User } from '../generated/prisma/client.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async user(where: Prisma.UserWhereUniqueInput): Promise<User | null> {
    return this.prisma.user.findUnique({ where });
  }

  async users(params: {
    skip?: number;
    take?: number;
    cursor?: Prisma.UserWhereUniqueInput;
    where?: Prisma.UserWhereInput;
    orderBy?: Prisma.UserOrderByWithRelationInput;
  }): Promise<User[]> {
    const { skip, take, cursor, where, orderBy } = params;
    return this.prisma.user.findMany({ skip, take, cursor, where, orderBy });
  }

  async createUser(data: Prisma.UserCreateInput): Promise<User> {
    return this.prisma.user.create({ data });
  }

  async updateUser(params: {
    where: Prisma.UserWhereUniqueInput;
    data: Prisma.UserUpdateInput;
  }): Promise<User> {
    const { where, data } = params;
    return this.prisma.user.update({ data, where });
  }

  async deleteUser(where: Prisma.UserWhereUniqueInput): Promise<User> {
    return this.prisma.user.delete({ where });
  }
}
```

این Service از Typeهای تولیدشده برای پارامترها و مقادیر بازگشتی خود استفاده می‌کند؛ بنابراین نیازی به نوشتن Interfaceهای جداگانه برای Modelهای خود ندارید. در یک برنامهٔ واقعی، Service محل منطق کسب‌وکار شما نیز هست. برای نمونه، یک `UsersService` می‌تواند یک متد به نام `updatePassword()` داشته باشد که مسئول به‌روزرسانی رمز عبور کاربر است.

سپس یک Controller این Service را از طریق Route Handlerها در دسترس قرار می‌دهد:

```typescript
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { UsersService } from './users.service.js';
import { User as UserModel } from '../generated/prisma/client.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll(@Query('search') search?: string): Promise<UserModel[]> {
    return this.usersService.users({
      where: search
        ? {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
            ],
          }
        : undefined,
      orderBy: { id: 'asc' },
    });
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<UserModel | null> {
    return this.usersService.user({ id });
  }

  @Post()
  async create(
    @Body() userData: { name?: string; email: string },
  ): Promise<UserModel> {
    return this.usersService.createUser(userData);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<UserModel> {
    return this.usersService.deleteUser({ id });
  }
}
```

> info **نکته** Typeهای تولیدشده تنها در Compile Time وجود دارند؛ بنابراین `ValidationPipe` نمی‌تواند از آن‌ها برای اعتبارسنجی Payloadهای Request استفاده کند. برای اعتبارسنجی Body یک Request، یک DTO کلاس تعریف کنید، همان‌طور که در بخش [اعتبارسنجی](/application/validation) توضیح داده شده است.

در نهایت، Controller و Service را در یک `UsersModule` ثبت کنید که `PrismaModule` را Import می‌کند، و `UsersModule` را در `AppModule` خود Import کنید:

```typescript
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
```

#### Transactionها

Prisma Client چند روش برای اجرای Queryها درون یک Transaction ارائه می‌دهد ([Transactionها و Queryهای دسته‌ای](https://www.prisma.io/docs/orm/prisma-client/queries/transactions) را ببینید):

- **Nested Writeها** که یک سطر را همراه با سطرهای مرتبط آن در یک Query واحد ایجاد یا به‌روزرسانی می‌کنند، به‌صورت خودکار درون یک Transaction اجرا می‌شوند.
- **عملیات متوالی**: آرایه‌ای از Queryها را به `$transaction()` ارسال کنید. Prisma آن‌ها را به ترتیب، درون یک Transaction واحد اجرا می‌کند و خروجی آن به آرایه‌ای از نتایج آن‌ها Resolve می‌شود.
- **Interactive Transactionها**: یک تابع async به `$transaction()` ارسال کنید. Prisma هنگام Resolve شدن تابع، Transaction را Commit می‌کند و هنگام پرتاب خطا، آن را Rollback می‌کند.

متد‌های زیر دو شکل اخیر را در `UsersService` نشان می‌دهند:

```typescript
async publishedPosts(skip: number, take: number) {
  const [posts, total] = await this.prisma.$transaction([
    this.prisma.post.findMany({ where: { published: true }, skip, take }),
    this.prisma.post.count({ where: { published: true } }),
  ]);
  return { posts, total };
}

async deleteUserWithPosts(id: number): Promise<User> {
  return this.prisma.$transaction(async (tx) => {
    await tx.post.deleteMany({ where: { authorId: id } });
    return tx.user.delete({ where: { id } });
  });
}
```

در یک Interactive Transaction، Prisma یک Transaction Client (`tx`) به تابع می‌دهد. تمام Queryها را از طریق همین Client ارسال کنید. Queryهایی که از طریق `this.prisma` ارسال شوند، خارج از Transaction اجرا می‌شوند. در هر دو شکل `$transaction()`، می‌توانید یک شیء تنظیمات با Propertyهای `maxWait`، `timeout` و `isolationLevel` به‌عنوان آرگومان دوم ارسال کنید.

ارسال `tx` به تمام متدهایی که در یک Transaction مشارکت دارند، Serviceهای شما را به یکدیگر وابسته می‌کند. اگر می‌خواهید به‌جای آن مرزهای Transaction را با یک Decorator تعریف کنید، از Transactional Plugin در پکیج [`nestjs-cls`](/recipes/async-local-storage#nestjs-cls) به‌همراه [Prisma Adapter](https://papooch.github.io/nestjs-cls/plugins/available-plugins/transactional/prisma-adapter) آن (`@nestjs-cls/transactional-adapter-prisma`) استفاده کنید. این ابزار Transaction Client فعال را در AsyncLocalStorage نگه می‌دارد و یک Decorator `@Transactional()` و یک `TransactionHost` قابل تزریق فراهم می‌کند.

#### تست

هنگام اجرای Unit Test برای یک Provider وابسته به `PrismaService`، معمولاً می‌خواهید از اتصال به پایگاه‌داده پرهیز کنید. از آنجا که `PrismaService` یک کلاس Provider معمولی است، می‌توانید آن را با یک Mock جایگزین کنید. برای این کار، از خود کلاس به‌عنوان Injection Token و از یکی از روش‌های استاندارد [Provider سفارشی](/fundamentals/custom-providers) مانند `useValue` استفاده کنید:

```typescript
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let usersService: UsersService;
  const prismaMock = {
    user: {
      findUnique: vi.fn(),
    },
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    usersService = moduleRef.get(UsersService);
  });

  it('returns a user by id', async () => {
    const user = { id: 1, email: 'alice@prisma.io', name: 'Alice' };
    prismaMock.user.findUnique.mockResolvedValue(user);

    expect(await usersService.user({ id: 1 })).toEqual(user);
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
    });
  });
});
```

این Mock به‌طور کامل جایگزین `PrismaService` می‌شود؛ بنابراین Hook `onModuleInit()` آن اجرا نمی‌شود و تست هرگز Connection پایگاه‌داده باز نمی‌کند. اگر Module تحت تست، `PrismaModule` را Import می‌کند، به‌جای این روش، Provider را با `overrideProvider(PrismaService)` جایگزین کنید. برای ابزارهای تست بیشتر، بخش [تست‌نویسی](/fundamentals/testing) را ببینید.

#### Observability

[NestJS Observe](https://www.observe.nestjs.com/?ref=docs-prisma 'NestJS Observe')، پلتفرم رسمی Observability ما، Queryهای Prisma را از طریق همان Driver Adapter که روی آن اجرا می‌شوند ثبت می‌کند. در PostgreSQL (`@prisma/adapter-pg`) و SQL Server (`@prisma/adapter-mssql`)، هر دستور بدون مقادیر پارامترها به‌صورت یک Span زیر متد اجراکنندهٔ آن در Provider ثبت می‌شود؛ بنابراین یک Request کند نشان می‌دهد در انتظار کدام Query بوده است و یک حلقهٔ N+1 به‌صورت تکرار یک دستور واحد دیده می‌شود. Adapter مربوط به MySQL و MariaDB (`@prisma/adapter-mariadb`) و Adapter مربوط به SQLite روی Driverهایی اجرا می‌شوند که هنوز Instrumentation روی آن‌ها انجام نشده است. بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/sql.webp" alt="یک Query بازشده در نمای Waterfall" /></figure>

#### مثال

پروژه‌های نمونهٔ آمادهٔ اجرا برای [REST](https://github.com/prisma/prisma-examples/tree/b53fad046a6d55f0090ddce9fd17ec3f9b95cab3/orm/nest) و [GraphQL](https://github.com/prisma/prisma-examples/tree/b53fad046a6d55f0090ddce9fd17ec3f9b95cab3/orm/nest-graphql) در مخزن [`prisma-examples`](https://github.com/prisma/prisma-examples/) در دسترس هستند. برای منابع بیشتر، صفحهٔ [NestJS و Prisma](https://www.prisma.io/nestjs) را در وب‌سایت Prisma ببینید.
