### MikroORM

[MikroORM](https://mikro-orm.io) یک TypeScript ORM برای Node.js مبتنی بر الگوهای Data Mapper، Unit of Work و Identity Map است. این کتابخانه از MongoDB، MySQL، MariaDB، PostgreSQL، SQLite، Microsoft SQL Server و Oracle پشتیبانی می‌کند. پکیج `@mikro-orm/nestjs` آن را با Nest یکپارچه می‌کند: ORM و `EntityManager` آن را به‌عنوان Provider ثبت می‌کند، تزریق Repository را فراهم می‌آورد، برای هر HTTP Request یک Request Context می‌سازد و هنگام خاموش شدن برنامه، Connection پایگاه‌داده را می‌بندد.

این فصل بخش‌های اختصاصی Nest در این یکپارچه‌سازی را پوشش می‌دهد. برای پوشش کامل خود ORM، [مستندات MikroORM](https://mikro-orm.io/docs) را ببینید.

> info **توجه** `@mikro-orm/nestjs` یک پکیج شخص ثالث است و توسط تیم هستهٔ NestJS مدیریت نمی‌شود. هرگونه مشکل مربوط به این کتابخانه را در [مخزن mikro-orm/nestjs](https://github.com/mikro-orm/nestjs) گزارش دهید.

> info **نکته** این فصل نسخهٔ 7 MikroORM و نسخهٔ 7 `@mikro-orm/nestjs` را هدف قرار داده است. اگر از نسخهٔ 6 MikroORM ارتقا می‌دهید، [راهنمای ارتقای MikroORM نسخهٔ 6 به 7](https://mikro-orm.io/docs/upgrading-v6-to-v7) را ببینید.

#### نصب

Nest Module را به‌همراه MikroORM، پکیج مربوط به Decoratorهای آن و Driver پایگاه‌دادهٔ خود نصب کنید. در این فصل از SQLite استفاده می‌شود:

```bash
$ npm i @mikro-orm/nestjs @mikro-orm/core @mikro-orm/decorators @mikro-orm/sqlite
```

MikroORM برای هر پایگاه‌دادهٔ تحت پشتیبانی یک Driver پکیج ارائه می‌دهد، مانند `@mikro-orm/postgresql`، `@mikro-orm/mysql` و `@mikro-orm/mongodb`. برای فهرست کامل، [راهنمای شروع سریع MikroORM](https://mikro-orm.io/docs/quick-start#installation) را ببینید.

> info **نکته** از نسخهٔ 7 MikroORM به بعد، Decoratorها دیگر از `@mikro-orm/core` Export نمی‌شوند. پروژه‌های Nest از Decoratorهای قدیمی (آزمایشی) استفاده می‌کنند؛ بنابراین Decoratorهایی مانند `@Entity()` و `@Property()` را از `@mikro-orm/decorators/legacy` Import کنید. `EntityManager`، `EntityRepository` و `MikroORM` را از Driver پکیج خود (برای نمونه `@mikro-orm/sqlite`) و سایر Typeها (برای نمونه Symbol `EntityRepositoryType`) را از `@mikro-orm/core` Import کنید. قطعات کد این فصل شامل دستورهای import مرتبط هستند.

پس از تکمیل نصب، `MikroOrmModule` را در `AppModule` ریشه Import کنید:

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { SqliteDriver } from '@mikro-orm/sqlite';

@Module({
  imports: [
    MikroOrmModule.forRoot({
      driver: SqliteDriver,
      dbName: 'my-db-name.sqlite3',
      entities: ['./dist/**/*.entity.js'],
      entitiesTs: ['./src/**/*.entity.ts'],
      metadataProvider: ReflectMetadataProvider,
    }),
  ],
})
export class AppModule {}
```

متد `forRoot()` همان شیء پیکربندی `MikroORM.init()` را می‌پذیرد. برای فهرست کامل گزینه‌ها، [مستندات پیکربندی MikroORM](https://mikro-orm.io/docs/configuration) را ببینید. الگوهای Glob مربوط به `entities` و `entitiesTs` به MikroORM می‌گویند فایل‌های Entity شما را کجا پیدا کند: هنگام اجرا از روی فایل‌های منبع TypeScript از `entitiesTs` و هنگام اجرا از روی فایل‌های JavaScript تولیدشده پس از Compile از `entities` استفاده می‌کند (بخش [کشف مبتنی بر پوشه](https://mikro-orm.io/docs/folder-based-discovery) را ببینید).

> info **نکته** از نسخهٔ 7 MikroORM به بعد، `ReflectMetadataProvider` دیگر Metadata Provider پیش‌فرض نیست. آن را همان‌طور که در بالا نشان داده شده است به‌صراحت تنظیم کنید تا MikroORM بتواند نوع Propertyها را از Metadata تولیدشده توسط TypeScript برای Decoratorهای قدیمی استنتاج کند.

افزون بر این، `forRoot()` از گزینه‌های اختصاصی Nest زیر پشتیبانی می‌کند که همگی در ادامهٔ این فصل توضیح داده می‌شوند:

<table>
  <tr>
    <td><code>autoLoadEntities</code></td>
    <td>در صورت <code>true</code> بودن، Entityهای ثبت‌شده از طریق <code>forFeature()</code> به‌صورت خودکار به پیکربندی اضافه می‌شوند (پیش‌فرض: <code>false</code>)</td>
  </tr>
  <tr>
    <td><code>registerRequestContext</code></td>
    <td>در صورت <code>true</code> بودن، یک Middleware ثبت می‌کند که برای هر HTTP Request یک Request Context می‌سازد (پیش‌فرض: <code>true</code>)</td>
  </tr>
  <tr>
    <td><code>forRoutesPath</code></td>
    <td>مسیر Routeهایی که Middleware مربوط به Request Context روی آن‌ها اعمال می‌شود (پیش‌فرض: تمام Routeها)</td>
  </tr>
  <tr>
    <td><code>scope</code></td>
    <td><a href="/fundamentals/injection-scopes">Injection Scope</a> مربوط به Provider <code>EntityManager</code> (پیش‌فرض: <code>Scope.DEFAULT</code>)</td>
  </tr>
  <tr>
    <td><code>contextName</code></td>
    <td>نام Connection، که هنگام اتصال به <a href="/data/mikroorm#چند-پایگاهداده">چند پایگاه‌داده</a> الزامی است</td>
  </tr>
</table>

به‌عنوان جایگزین، می‌توانید پیکربندی خود را در یک فایل جداگانه به نام `mikro-orm.config.ts` نگه دارید که [CLI مربوط به MikroORM](https://mikro-orm.io/docs/quick-start#setting-up-the-commandline-tool) نیز از آن استفاده می‌کند. تابع کمکی `defineConfig()` که از Driver پکیج شما Export می‌شود، گزینهٔ `driver` را به‌صورت خودکار برایتان تنظیم می‌کند:

```typescript
// mikro-orm.config.ts
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { defineConfig } from '@mikro-orm/sqlite';

export default defineConfig({
  dbName: 'my-db-name.sqlite3',
  entities: ['./dist/**/*.entity.js'],
  entitiesTs: ['./src/**/*.entity.ts'],
  metadataProvider: ReflectMetadataProvider,
});
```

سپس پیکربندی را به `forRoot()` ارسال کنید. از نسخهٔ 7 MikroORM به بعد، `forRoot()` دیگر فهرست آرگومان خالی نمی‌پذیرد؛ بنابراین باید پیکربندی را به‌صراحت ارسال کنید:

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import config from './mikro-orm.config.js';

@Module({
  imports: [MikroOrmModule.forRoot(config)],
})
export class AppModule {}
```

پس از آن، اشیای `MikroORM` و `EntityManager` بدون نیاز به Import کردن هیچ‌گونه Module در جای دیگر، در سراسر پروژه برای تزریق در دسترس هستند:

```typescript
import { Injectable } from '@nestjs/common';
import { EntityManager, MikroORM } from '@mikro-orm/sqlite';

@Injectable()
export class AppService {
  constructor(
    private readonly orm: MikroORM,
    private readonly em: EntityManager,
  ) {}
}
```

> info **توجه** برای دریافت API اختصاصی Driver، کلاس‌های `EntityManager` و `MikroORM` را از پکیج `@mikro-orm/<driver>` Import کنید که در آن `<driver>` برابر با `sqlite`، `postgresql`، `mysql` یا هر Driver مورد استفادهٔ شما است. اگر `@mikro-orm/sql` را به‌عنوان وابستگی نصب کرده باشید، می‌توانید `EntityManager` را از آنجا نیز Import کنید. کلاس‌های Generic که از `@mikro-orm/core` Export شده‌اند نیز به‌عنوان Injection Token ثبت می‌شوند.

#### Repositoryها

MikroORM از الگوی طراحی Repository پشتیبانی می‌کند؛ بنابراین هر Entity دارای Repository اختصاصی خود است. برای جزئیات، [مستندات Repositoryهای MikroORM](https://mikro-orm.io/docs/repositories) را ببینید. برای ادامهٔ مثال، یک Entity به نام `Photo` تعریف کنید:

```typescript
// photo/photo.entity.ts
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity()
export class Photo {
  @PrimaryKey()
  id: number;

  @Property()
  name: string;
}
```

> info **نکته** علاوه بر Decoratorها، MikroORM می‌تواند Entityها را با تابع کمکی `defineEntity()` یا کلاس `EntitySchema` تعریف کند. اطلاعات بیشتر را در [راهنمای تعریف Entity در MikroORM](https://mikro-orm.io/docs/defining-entities) بخوانید.

برای تعیین اینکه کدام Repositoryها در Scope فعلی ثبت شوند، از متد `forFeature()` استفاده کنید:

```typescript
// photo/photo.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Photo } from './photo.entity.js';
import { PhotoService } from './photo.service.js';
import { PhotoController } from './photo.controller.js';

@Module({
  imports: [MikroOrmModule.forFeature([Photo])],
  providers: [PhotoService],
  controllers: [PhotoController],
})
export class PhotoModule {}
```

> info **توجه** Entityهای پایه را از طریق `forFeature()` ثبت نکنید، زیرا برای آن‌ها Repository وجود ندارد. با این حال، Entityهای پایه باید بخشی از پیکربندی ORM باشند (برای نمونه در گزینهٔ `entities` در `forRoot()`).

سپس `PhotoModule` را در `AppModule` ریشه Import کنید:

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import config from './mikro-orm.config.js';
import { PhotoModule } from './photo/photo.module.js';

@Module({
  imports: [MikroOrmModule.forRoot(config), PhotoModule],
})
export class AppModule {}
```

اکنون می‌توانید Repository مربوط به `Photo` را با استفاده از Decorator `@InjectRepository()` در `PhotoService` تزریق کنید:

```typescript
// photo/photo.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository } from '@mikro-orm/sqlite';
import { Photo } from './photo.entity.js';

@Injectable()
export class PhotoService {
  constructor(
    @InjectRepository(Photo)
    private readonly photoRepository: EntityRepository<Photo>,
    private readonly em: EntityManager,
  ) {}

  findAll(): Promise<Photo[]> {
    return this.photoRepository.findAll();
  }

  findOne(id: number): Promise<Photo | null> {
    return this.photoRepository.findOne({ id });
  }

  async create(name: string): Promise<Photo> {
    const photo = this.photoRepository.create({ name });
    await this.em.flush();
    return photo;
  }

  async remove(id: number): Promise<void> {
    const photo = await this.photoRepository.findOneOrFail({ id });
    await this.em.remove(photo).flush();
  }
}
```

Repositoryها متد‌های `persist()` یا `flush()` ندارند؛ بنابراین عملیات نوشتن از طریق `EntityManager` انجام می‌شوند که الگوی [Unit of Work](https://mikro-orm.io/docs/unit-of-work) را پیاده‌سازی می‌کند. متد `create()` در Repository، Entity جدید را برای ذخیره‌سازی نشانه‌گذاری می‌کند و `em.flush()` تمام تغییرات در انتظار را در یک Transaction واحد روی پایگاه‌داده می‌نویسد.

#### استفاده از Repositoryهای سفارشی

برای افزودن متد‌های Query اختصاصی خود، از `EntityRepository` ارث‌بری کنید و Entity را از طریق گزینهٔ `repository` به کلاس خود متصل کنید:

```typescript
// author/author.entity.ts
import { EntityRepositoryType } from '@mikro-orm/core';
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { AuthorRepository } from './author.repository.js';

@Entity({ repository: () => AuthorRepository })
export class Author {
  // enables type inference in `em.getRepository()`
  [EntityRepositoryType]?: AuthorRepository;

  @PrimaryKey()
  id: number;

  @Property()
  name: string;
}
```

```typescript
// author/author.repository.ts
import { EntityRepository } from '@mikro-orm/sqlite';
import { Author } from './author.entity.js';

export class AuthorRepository extends EntityRepository<Author> {
  findByName(name: string): Promise<Author | null> {
    return this.findOne({ name });
  }
}
```

هنگامی که Entity `Author` را به `forFeature()` ارسال می‌کنید، خود کلاس مربوط به Repository سفارشی نیز در Module به‌عنوان Provider ثبت می‌شود. بنابراین می‌توانید Repository را مستقیماً با استفاده از کلاس آن و بدون Decorator `@InjectRepository()` تزریق کنید:

```typescript
@Injectable()
export class AuthorService {
  constructor(private readonly authorRepository: AuthorRepository) {}
}
```

#### بارگذاری خودکار Entityها

افزودن دستی Entityها به آرایهٔ `entities` در پیکربندی می‌تواند خسته‌کننده باشد. علاوه بر این، ارجاع به Entityها از Module ریشه، مرزهای Domain برنامه را می‌شکند و باعث نشت جزئیات پیاده‌سازی به سایر بخش‌های برنامه می‌شود. مسیرهای Glob این مشکل را حل می‌کنند، اما هنگام Bundle کردن برنامه (برای نمونه در یک [Monorepo](/cli/monorepo)) کار نمی‌کنند: MikroORM فایل‌های منطبق را در Runtime جست‌وجو می‌کند و یک Bundle آن‌ها را به‌صورت فایل‌های جداگانه در بر ندارد.

به‌عنوان جایگزین، می‌توانید با تنظیم Property `autoLoadEntities` در شیء پیکربندی (ارسالی به متد `forRoot()`) روی `true`، همان‌طور که در زیر نشان داده شده است، Entityها را به‌صورت خودکار بارگذاری کنید:

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { SqliteDriver } from '@mikro-orm/sqlite';

@Module({
  imports: [
    MikroOrmModule.forRoot({
      driver: SqliteDriver,
      dbName: 'my-db-name.sqlite3',
      metadataProvider: ReflectMetadataProvider,
      autoLoadEntities: true,
    }),
  ],
})
export class AppModule {}
```

با فعال بودن این گزینه، هر Entity ثبت‌شده از طریق متد `forFeature()` به‌صورت خودکار به آرایهٔ `entities` در شیء پیکربندی اضافه می‌شود.

> info **توجه** اگر یک Entity را از طریق متد `forFeature()` ثبت نکرده باشید و فقط از طریق یک Relation در Entity دیگری به آن ارجاع داده باشید، `autoLoadEntities` آن را به پیکربندی اضافه نمی‌کند.

> info **توجه** `autoLoadEntities` هیچ اثری روی MikroORM CLI ندارد. پیکربندی CLI همچنان باید فهرست کامل Entityها را در بر بگیرد. با این حال، می‌توانید در این پیکربندی از Glob استفاده کنید، زیرا CLI، Bundle برنامه را اجرا نمی‌کند.

#### Request Context

MikroORM تمام Entityهای بارگذاری‌شده را در یک [Identity Map](https://mikro-orm.io/docs/identity-map) نگه می‌دارد که نباید میان Requestهای هم‌زمان به اشتراک گذاشته شود. هر Request به Fork اختصاصی خود از `EntityManager` با یک Identity Map تازه نیاز دارد. `MikroOrmModule` این کار را برای شما انجام می‌دهد: یک Middleware برای تمام Routeها ثبت می‌کند که هر HTTP Request را درون یک `RequestContext` اجرا می‌کند. در آن Context، `EntityManager` سراسری تزریق‌شده (و هر Repository وابسته به آن) اجرای عملیات را به‌طور خودکار به Fork همان Request واگذار می‌کند.

خارج از یک Request Context، MikroORM از استفاده از `EntityManager` سراسری برای عملیاتی که به Identity Map وابسته‌اند، مانند `find()` یا `flush()`، خودداری می‌کند و خطای `ValidationError` پرتاب می‌کند. [بخش بعدی](/data/mikroorm#request-scoped-handlers-in-queues) نشان می‌دهد چگونه برای کدی که بخشی از یک HTTP Request نیست، Context بسازید.

برای اعمال Middleware تنها روی زیرمجموعه‌ای از Routeها، گزینهٔ `forRoutesPath` را تنظیم کنید. برای غیرفعال کردن آن، `registerRequestContext` را روی `false` قرار دهید. برای نمونه، به‌جای استفاده از Middleware، می‌توانید با تبدیل Provider `EntityManager` به [Request-Scoped](/fundamentals/injection-scopes) اجازه دهید Nest برای هر Request یک Fork از `EntityManager` بسازد:

```typescript
// app.module.ts
import { Module, Scope } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import config from './mikro-orm.config.js';

@Module({
  imports: [
    MikroOrmModule.forRoot({
      ...config,
      registerRequestContext: false,
      scope: Scope.REQUEST,
    }),
  ],
})
export class AppModule {}
```

> warning **هشدار** با `scope: Scope.REQUEST`، هر Provider وابسته به `EntityManager` (از جمله Repositoryها) نیز Request-Scoped می‌شود. این موضوع بر کارایی اثر می‌گذارد، همان‌طور که در [فصل Injection Scopeها](/fundamentals/injection-scopes#performance) توضیح داده شده است.

#### Handlerهای Request-Scoped در Queueها

Middleware تنها برای Requestهای HTTP اجرا می‌شود. کدی که خارج از آن جریان اجرا می‌شود، مانند Consumerهای [Queue](/application/queues) و [وظایف زمان‌بندی‌شده](/application/task-scheduling)، فاقد Request Context است؛ بنابراین باید خودتان آن را بسازید.

برای این متد‌ها، از Decorator `@CreateRequestContext()` استفاده کنید. این Decorator یک Fork از `EntityManager` می‌سازد و متد `async` را که روی آن اعمال شده است، درون یک Context جدید اجرا می‌کند. این Decorator برای یافتن `EntityManager` به سراغ Property `orm` (یک Instance از `MikroORM`) یا Property `em` (یک Instance از `EntityManager`) در کلاس می‌رود؛ بنابراین یکی از آن‌ها را با همین نام تزریق کنید:

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CreateRequestContext } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sqlite';
import { Photo } from './photo.entity.js';

@Injectable()
export class PhotoStatsService {
  private readonly logger = new Logger(PhotoStatsService.name);

  constructor(private readonly orm: MikroORM) {}

  @Cron(CronExpression.EVERY_HOUR)
  @CreateRequestContext()
  async logPhotoCount() {
    // runs in a separate context, with its own identity map
    const count = await this.orm.em.count(Photo);
    this.logger.log(`Found ${count} photos`);
  }
}
```

> warning **هشدار** `@CreateRequestContext()` را مستقیماً بالای متد و زیر سایر Decoratorهای متد مانند `@Cron()` قرار دهید. این Decorator متد را با یک Wrapper جایگزین می‌کند. Decoratorهایی که بالای آن نوشته می‌شوند Metadata خود را به آن Wrapper متصل می‌کنند، اما Decoratorهایی که زیر آن قرار می‌گیرند Metadata خود را به متد اصلی متصل می‌کنند که Nest هرگز آن را نمی‌بیند (در این مثال، Cron Job ثبت نمی‌شود).

> info **توجه** همان‌طور که از نامش پیدا است، این Decorator همیشه یک Context جدید می‌سازد؛ برخلاف جایگزین آن `@EnsureRequestContext()` که تنها در صورتی Context می‌سازد که متد از قبل درون Context دیگری در حال اجرا نباشد. پیش از نسخهٔ 6 MikroORM، `@CreateRequestContext()` با نام `@UseRequestContext()` شناخته می‌شد و پیش از نسخهٔ 7 از `@mikro-orm/core` Export می‌شد.

#### Transactionها

MikroORM تمام عملیات نوشتن را تا زمان فراخوانی `em.flush()` در صف نگه می‌دارد و سپس همهٔ آن‌ها را در یک Transaction واحد قرار می‌دهد. برای کنترل دستی مرزهای Transaction، برای نمونه برای چند بار Flush کردن یا ترکیب تغییرات با Queryهای دیگر، از متد `em.transactional()` استفاده کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/sqlite';
import { Photo } from './photo.entity.js';

@Injectable()
export class PhotoService {
  constructor(private readonly em: EntityManager) {}

  async createMany(names: string[]): Promise<void> {
    await this.em.transactional(async (em) => {
      for (const name of names) {
        em.create(Photo, { name });
      }
    });
  }
}
```

Callback یک Fork از `EntityManager` دریافت می‌کند که درون Transaction اجرا می‌شود. پس از اتمام Callback، MikroORM آن Fork را Flush می‌کند و Transaction را Commit می‌کند. اگر Callback خطایی پرتاب کند، MikroORM عملیات Rollback را روی Transaction انجام می‌دهد و خطا را دوباره پرتاب می‌کند.

به‌عنوان جایگزین، از Decorator `@Transactional()` استفاده کنید تا متد `async` که این Decorator روی آن اعمال شده است، در `em.transactional()` اجرا شود:

```typescript
import { Injectable } from '@nestjs/common';
import { Transactional } from '@mikro-orm/decorators/legacy';
import { EntityManager } from '@mikro-orm/sqlite';
import { Photo } from './photo.entity.js';

@Injectable()
export class PhotoService {
  constructor(private readonly em: EntityManager) {}

  @Transactional()
  async createMany(names: string[]): Promise<void> {
    for (const name of names) {
      this.em.create(Photo, { name });
    }
  }
}
```

مانند `@CreateRequestContext()`، این Decorator شیء `EntityManager` را از طریق Property `em` یا `orm` در کلاس پیدا می‌کند و اگر کلاس هیچ‌یک را نداشته باشد از Context فعلی استفاده می‌کند. هنگام فراخوانی درون یک Transaction دیگر، `em.transactional()` یک Transaction تودرتو (یک Savepoint) آغاز می‌کند، در حالی که `@Transactional()` به‌صورت پیش‌فرض به Transaction موجود می‌پیوندد. برای گزینه‌های Propagation، سطوح Isolation و Locking، [مستندات Transactionهای MikroORM](https://mikro-orm.io/docs/transactions) را ببینید.

#### Serialization

Entityهای MikroORM دارای متد `toJSON()` هستند که [قواعد Serialization](https://mikro-orm.io/docs/serializing) در MikroORM را اعمال می‌کند: Propertyهای پنهان را حذف می‌کند، Serializerهای سفارشی Propertyها را اعمال می‌کند، Relationهای بارگذاری‌شده را به‌صورت اشیای تودرتو و Relationهای بارگذاری‌نشده را به‌صورت Primary Key آن‌ها Serialize می‌کند. هنگامی که یک Route Handler یک Entity برمی‌گرداند، Nest آن را به JSON تبدیل می‌کند؛ بنابراین این قواعد به‌صورت خودکار اعمال می‌شوند.

> warning **هشدار** از [Serializer داخلی Nest](/application/serialization) (`ClassSerializerInterceptor`) برای Entityهای MikroORM استفاده نکنید. این ابزار به `class-transformer` متکی است که Wrapperهای مورد استفادهٔ MikroORM برای Relationها را نمی‌شناسد: ساختار داخلی یک `Reference` را Serialize می‌کند و پیمایش یک `Collection` به فراخوانی بازگشتی بی‌پایان (خطای «Maximum call stack size exceeded») منجر می‌شود.

در عوض، Serialization را روی خود Entity با گزینه‌های MikroORM پیکربندی کنید:

```typescript
// book/book.entity.ts
import { type Rel } from '@mikro-orm/core';
import { Entity, ManyToOne, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { Author } from '../author/author.entity.js';

@Entity()
export class Book {
  @PrimaryKey()
  id: number;

  @Property()
  title: string;

  @Property({ hidden: true }) // Equivalent of class-transformer's `@Exclude()`
  hiddenField: number = Date.now();

  @Property({ persist: false }) // Similar to class-transformer's `@Expose()`. Only exists in memory, but is serialized.
  count?: number;

  @ManyToOne(() => Author, {
    serializer: (author: Author) => author.name,
    serializedName: 'authorName',
  }) // Equivalent of class-transformer's `@Transform()`
  author: Rel<Author>;
}
```

> info **نکته** هنگامی که Entityها به یکدیگر ارجاع می‌دهند، نوع Relation را با استفاده از `Rel<T>` (یا `Ref<T>`) از `@mikro-orm/core` مشخص کنید و Entity مقصد را همان‌طور که در بالا نشان داده شده است به Decorator مربوط به Relation ارسال کنید. در غیر این صورت، TypeScript مقدار Decorator Metadata را طوری تولید می‌کند که مستقیماً به کلاس مرتبط ارجاع دهد. در پروژه‌های ESM، Importهای چرخه‌ای میان فایل‌های Entity در زمان راه‌اندازی با خطای `ReferenceError` (مانند «Cannot access 'Author' before initialization») شکست می‌خورند.

برای کنترل Serialization در یک Route Handler مشخص، Entity را به‌صراحت با تابع `serialize()` تبدیل کنید که توسط Driver پکیج شما و همچنین `@mikro-orm/core` Export شده است. این تابع گزینه‌هایی مانند `populate`، `exclude`، `fields` و `groups` را می‌پذیرد:

```typescript
@Get(':id')
async findOne(@Param('id', ParseIntPipe) id: number) {
  const book = await this.em.findOneOrFail(Book, { id }, { populate: ['author'] });
  return serialize(book, { fields: ['title', 'author'] }); // { title: '...', authorName: '...' }
}
```

برای دریافت یک شیء ساده با قواعد پیش‌فرض اعمال‌شده، `wrap(entity).toObject()` را فراخوانی کنید.

#### چند پایگاه‌داده

برای اتصال به چند پایگاه‌داده، `MikroOrmModule.forRoot()` را یک بار به‌ازای هر پایگاه‌داده فراخوانی کنید و به هر Connection یک `contextName` یکتا بدهید. در این پیکربندی، `registerRequestContext` را روی تمام Connectionها برابر `false` قرار دهید، زیرا Middleware پیش‌فرض تنها با یک Connection بدون نام کار می‌کند. در عوض، `MikroOrmModule.forMiddleware()` را یک بار Import کنید. Middleware آن یک Request Context می‌سازد که تمام Connectionها را پوشش می‌دهد:

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { Album } from './album/album.entity.js';
import { Photo } from './photo/photo.entity.js';

@Module({
  imports: [
    MikroOrmModule.forRoot({
      contextName: 'photos',
      registerRequestContext: false,
      driver: SqliteDriver,
      dbName: 'photos.sqlite3',
      entities: [Photo],
      metadataProvider: ReflectMetadataProvider,
    }),
    MikroOrmModule.forRoot({
      contextName: 'albums',
      registerRequestContext: false,
      driver: SqliteDriver,
      dbName: 'albums.sqlite3',
      entities: [Album],
      metadataProvider: ReflectMetadataProvider,
    }),
    MikroOrmModule.forMiddleware(),
  ],
})
export class AppModule {}
```

> warning **توجه** اگر از `MikroOrmModule.forRootAsync()` استفاده می‌کنید، `contextName` را کنار `useFactory` تنظیم کنید، نه درون شیء گزینه‌هایی که Factory برمی‌گرداند.

با این پیکربندی، نام Context را به متد `forFeature()` و Decorator `@InjectRepository()` ارسال کنید:

```typescript
// album/album.module.ts
@Module({
  imports: [MikroOrmModule.forFeature([Album], 'albums')],
  providers: [AlbumService],
})
export class AlbumModule {}
```

برای تزریق `MikroORM` یا `EntityManager` یک Connection مشخص، از Decoratorهای `@InjectMikroORM()` و `@InjectEntityManager()` استفاده کنید:

```typescript
// album/album.service.ts
import { Injectable } from '@nestjs/common';
import { InjectEntityManager, InjectMikroORM, InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository, MikroORM } from '@mikro-orm/sqlite';
import { Album } from './album.entity.js';

@Injectable()
export class AlbumService {
  constructor(
    @InjectRepository(Album, 'albums')
    private readonly albumRepository: EntityRepository<Album>,
    @InjectEntityManager('albums')
    private readonly em: EntityManager,
    @InjectMikroORM('albums')
    private readonly orm: MikroORM,
  ) {}
}
```

برای تزریق تمام Instanceهای ثبت‌شدهٔ `MikroORM` به‌صورت یک آرایه، از Decorator `@InjectMikroORMs()` استفاده کنید.

#### تست

در زمان اجرای Unit Test برای یک برنامه، معمولاً می‌خواهید از اتصال به پایگاه‌داده پرهیز کنید تا مجموعهٔ تست‌ها مستقل و سریع بماند. با این حال، کلاس‌های شما ممکن است به Repositoryها و `EntityManager` وابسته باشند. برای Resolve کردن این کلاس‌ها، پیاده‌سازی‌های Mock را با استفاده از [Providerهای سفارشی](/fundamentals/custom-providers) ارائه دهید.

پکیج `@mikro-orm/nestjs` تابع `getRepositoryToken()` را ارائه می‌دهد که بر اساس Entity داده‌شده یک Injection Token آماده برمی‌گرداند (برای نمونه `'PhotoRepository'` برای Entity `Photo`) و به شما امکان می‌دهد Repository را Mock کنید. برای یک Repository سفارشی، از خود کلاس آن به‌عنوان Token استفاده کنید:

```typescript
import { Module } from '@nestjs/common';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { EntityManager } from '@mikro-orm/sqlite';
import { Photo } from './photo.entity.js';
import { PhotoService } from './photo.service.js';

@Module({
  providers: [
    PhotoService,
    {
      // or, for a custom repository: `provide: PhotoRepository`
      provide: getRepositoryToken(Photo),
      useValue: mockedRepository,
    },
    {
      provide: EntityManager,
      useValue: mockedEntityManager,
    },
  ],
})
export class PhotoModule {}
```

اکنون هرجا یک کلاس در این Module با استفاده از Decorator `@InjectRepository(Photo)` درخواست Repository مربوط به `Photo` را داشته باشد، شیء `mockedRepository` تزریق می‌شود. برای [چند پایگاه‌داده](/data/mikroorm#چند-پایگاهداده)، نام Context را به‌عنوان آرگومان دوم ارسال کنید، برای نمونه `getRepositoryToken(Album, 'albums')`.

#### پیکربندی ناهمزمان

هنگامی که نیاز دارید گزینه‌های Module را به‌جای حالت ایستا، به‌صورت ناهمزمان ارسال کنید، از متد `forRootAsync()` استفاده کنید. مانند بیشتر Dynamic Moduleها، Nest چند روش برای پیکربندی ناهمزمان ارائه می‌دهد.

یک روش، استفاده از تابع Factory است. مانند سایر [Factory Providerها](/fundamentals/custom-providers#factory-providers-usefactory)، تابع Factory می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند:

```typescript
MikroOrmModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (configService: ConfigService) => ({
    dbName: configService.getOrThrow<string>('DB_NAME'),
    autoLoadEntities: true,
    metadataProvider: ReflectMetadataProvider,
  }),
  inject: [ConfigService],
  driver: SqliteDriver,
});
```

> warning **هشدار** گزینهٔ `driver` را همان‌طور که در بالا نشان داده شده است، کنار `useFactory` تنظیم کنید. Module باید پیش از فراخوانی Factory از Driver مطلع باشد تا کلاس‌های `EntityManager` و `MikroORM` مخصوص آن Driver را به‌عنوان Injection Token ثبت کند. اگر این گزینه را تنظیم نکنید، Nest هنگام تزریق `EntityManager` از Driver پکیج شما نمی‌تواند وابستگی را Resolve کند و خطا می‌دهد.

به‌عنوان جایگزین، می‌توانید `MikroOrmModule` را به‌جای Factory، با یک کلاس به شکل زیر پیکربندی کنید:

```typescript
MikroOrmModule.forRootAsync({
  useClass: MikroOrmConfigService,
  driver: SqliteDriver,
});
```

ساختار بالا `MikroOrmConfigService` را درون `MikroOrmModule` نمونه‌سازی می‌کند و از آن برای ساخت شیء گزینه‌های مورد نیاز استفاده می‌کند. در این مثال، `MikroOrmConfigService` باید Interface `MikroOrmOptionsFactory` را همان‌طور که در زیر نشان داده شده است پیاده‌سازی کند. `MikroOrmModule` متد `createMikroOrmOptions()` را روی Instance ساخته‌شده از کلاس ارائه‌شده فراخوانی می‌کند.

```typescript
import { Injectable } from '@nestjs/common';
import { MikroOrmModuleOptions, MikroOrmOptionsFactory } from '@mikro-orm/nestjs';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Injectable()
export class MikroOrmConfigService implements MikroOrmOptionsFactory {
  createMikroOrmOptions(): MikroOrmModuleOptions {
    return {
      dbName: 'my-db-name.sqlite3',
      autoLoadEntities: true,
      metadataProvider: ReflectMetadataProvider,
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider موجود برای گزینه‌ها به‌جای ساخت یک Instance اختصاصی درون `MikroOrmModule`، از ساختار `useExisting` استفاده کنید. این Provider باید Interface `MikroOrmOptionsFactory` را پیاده‌سازی کند و یک Module موجود در `imports` باید آن را Export کرده باشد:

```typescript
MikroOrmModule.forRootAsync({
  imports: [DatabaseConfigModule],
  useExisting: MikroOrmConfigService,
  driver: SqliteDriver,
});
```

#### خاموش شدن برنامه

`MikroOrmModule` در Lifecycle Hook `onApplicationShutdown()`، که Nest هنگام فراخوانی `app.close()` اجرا می‌کند، ORM و Connection پایگاه‌دادهٔ آن را می‌بندد. با این حال، Nest به‌صورت پیش‌فرض به Signalهای خاتمهٔ فرایند مانند `SIGTERM` گوش نمی‌دهد؛ بنابراین هنگام خاتمه یافتن فرایند، Connection بسته نمی‌شود. برای بستن آن در این حالت نیز، [Shutdown Hookها](/fundamentals/lifecycle-events#application-shutdown) را فعال کنید:

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

#### Observability

[NestJS Observe](https://www.observe.nestjs.com/?ref=docs-mikroorm 'NestJS Observe')، پلتفرم رسمی Observability ما، Queryهای MikroORM را بدون هیچ پیکربندی ثبت می‌کند. در PostgreSQL، MySQL و MongoDB، SDK روی Driver زیربنایی (`pg`، `mysql2` یا `mongodb`، از جمله نسخهٔ تودرتویی که MikroORM هنگام ناسازگاری نسخه‌ها نصب می‌کند) Instrumentation انجام می‌دهد؛ بنابراین هر دستور بدون مقادیر پارامترها به‌صورت یک Span زیر متد اجراکنندهٔ آن در Provider ثبت می‌شود، و یک Request کند نشان می‌دهد در انتظار کدام Query بوده است. MariaDB، SQLite و SQL Server هنوز پوشش داده نشده‌اند. بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/sql.webp" alt="یک Query بازشده در نمای Waterfall" /></figure>

#### مثال

برای مشاهدهٔ برنامه‌های کاملی که از NestJS با MikroORM استفاده می‌کنند، مخازن [nestjs-realworld-example-app](https://github.com/mikro-orm/nestjs-realworld-example-app) و [nestjs-example-app](https://github.com/mikro-orm/nestjs-example-app) را ببینید.
