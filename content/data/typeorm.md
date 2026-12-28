### TypeORM

پکیج `@nestjs/typeorm` ابزار [TypeORM](https://github.com/typeorm/typeorm) را با Nest یکپارچه می‌کند. TypeORM یکی از بالغ‌ترین Object Relational Mapperها (ORMها) برای TypeScript است. از آنجا که با TypeScript نوشته شده است، به‌خوبی با Nest یکپارچه می‌شود.

برای شروع، وابستگی‌های مورد نیاز را نصب کنید. در این فصل از [MySQL](https://www.mysql.com/) استفاده می‌شود، اما TypeORM از بسیاری از پایگاه‌داده‌های رابطه‌ای دیگر مانند PostgreSQL، Oracle، Microsoft SQL Server و SQLite و همچنین پایگاه‌داده‌های NoSQL مانند MongoDB پشتیبانی می‌کند. مراحل این فصل برای تمام پایگاه‌داده‌های تحت پشتیبانی TypeORM یکسان است؛ تنها کافی است کتابخانهٔ Client مربوط به پایگاه‌دادهٔ خود را نصب کنید.

```bash
$ npm install --save @nestjs/typeorm typeorm mysql2
```

پس از تکمیل نصب، `TypeOrmModule` را در `AppModule` ریشه Import کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      entities: [],
      synchronize: true,
    }),
  ],
})
export class AppModule {}
```

> warning **هشدار** در محیط Production از `synchronize: true` استفاده نکنید؛ در غیر این صورت ممکن است داده‌های Production را از دست بدهید. خاموش کردن آن در این محیط، برای نمونه با `synchronize: process.env.NODE_ENV !== 'production'`، به‌تنهایی کافی نیست: در این حالت Production هیچ جدولی نخواهد داشت. به‌جای آن، Schema آن را با [Migrationها](/data/typeorm#migrationها) بسازید.

> info **نکته** برای استفاده از SQLite، به‌جای `mysql2`، پکیج `better-sqlite3` را نصب کنید، گزینهٔ `type: 'better-sqlite3'` را در پیکربندی قرار دهید و `database` را روی مسیر یک فایل یا `':memory:'` تنظیم کنید. SQLite به گزینه‌های `host`، `port`، `username` و `password` نیازی ندارد.

متد `forRoot()` تمام Propertyهای پیکربندی تحت پشتیبانی [Constructor `DataSource`](https://typeorm.io/docs/data-source/data-source-options#common-data-source-options) در TypeORM را می‌پذیرد. همچنین Propertyهای اضافی زیر را می‌پذیرد:

<table>
  <tr>
    <td><code>retryAttempts</code></td>
    <td>تعداد تلاش‌ها برای اتصال به پایگاه‌داده (پیش‌فرض: <code>10</code>)</td>
  </tr>
  <tr>
    <td><code>retryDelay</code></td>
    <td>فاصلهٔ زمانی بین تلاش‌های مجدد برای برقراری Connection، بر حسب میلی‌ثانیه (پیش‌فرض: <code>3000</code>)</td>
  </tr>
  <tr>
    <td><code>toRetry</code></td>
    <td>تابعی که خطای Connection را دریافت می‌کند و مقداری برمی‌گرداند که مشخص می‌کند آیا باید دوباره برای اتصال تلاش کرد یا خیر. به‌صورت پیش‌فرض، پس از هر خطا دوباره برای اتصال تلاش می‌شود</td>
  </tr>
  <tr>
    <td><code>verboseRetryLog</code></td>
    <td>در صورت <code>true</code> بودن، پیام خطا در Log مربوط به هر تلاش مجدد برای برقراری Connection درج می‌شود (پیش‌فرض: <code>false</code>)</td>
  </tr>
  <tr>
    <td><code>autoLoadEntities</code></td>
    <td>در صورت <code>true</code> بودن، Entityها به‌صورت خودکار بارگذاری می‌شوند (پیش‌فرض: <code>false</code>). بخش <a href="/data/typeorm#بارگذاری-خودکار-entityها">بارگذاری خودکار Entityها</a> را ببینید</td>
  </tr>
  <tr>
    <td><code>manualInitialization</code></td>
    <td>در صورت <code>true</code> بودن، DataSource هنگام راه‌اندازی Module مقداردهی اولیه نمی‌شود؛ بنابراین هیچ Connection برقرار نمی‌شود و هیچ Migration اجرا نمی‌شود. باید خودتان <code>DataSource.initialize()</code> را فراخوانی کنید و در صورت نیاز تلاش‌های مجدد را مدیریت کنید (پیش‌فرض: <code>false</code>)</td>
  </tr>
</table>

> info **نکته** برای آشنایی بیشتر با گزینه‌های موجود، مستندات [گزینه‌های DataSource در TypeORM](https://typeorm.io/docs/data-source/data-source-options) را ببینید.

پس از انجام این مرحله، می‌توانید اشیای `DataSource` و `EntityManager` مربوط به TypeORM را بدون Import کردن هیچ‌گونه Module در هر جای پروژه تزریق کنید. برای نمونه:

```typescript
@@filename(app.module)
import { DataSource } from 'typeorm';

@Module({
  imports: [TypeOrmModule.forRoot(), UsersModule],
})
export class AppModule {
  constructor(private dataSource: DataSource) {}
}
@@switch
import { DataSource } from 'typeorm';

@Dependencies(DataSource)
@Module({
  imports: [TypeOrmModule.forRoot(), UsersModule],
})
export class AppModule {
  constructor(dataSource) {
    this.dataSource = dataSource;
  }
}
```

#### الگوی Repository

[TypeORM](https://github.com/typeorm/typeorm) از **الگوی طراحی Repository** پشتیبانی می‌کند؛ بنابراین هر Entity دارای Repository اختصاصی خود است. این Repositoryها را از DataSource دریافت می‌کنید.

برای ادامهٔ مثال، دست‌کم به یک Entity نیاز داریم. اکنون Entity `User` را تعریف می‌کنیم.

```typescript
@@filename(user.entity)
import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ default: true })
  isActive: boolean;
}
```

> info **نکته** دربارهٔ Entityها در [مستندات TypeORM](https://typeorm.io/docs/entity/entities/) بیشتر بخوانید.

فایل Entity `User` در پوشهٔ `users` قرار دارد که شامل تمام فایل‌های مرتبط با `UsersModule` است. می‌توانید فایل‌های Model خود را هرجا مایل هستید نگه دارید، اما توصیه می‌کنیم آن‌ها را نزدیک **Domain** مربوط به آن‌ها و در پوشهٔ Module متناظر قرار دهید.

برای شروع استفاده از Entity `User`، آن را با افزودن به آرایهٔ `entities` در گزینه‌های `forRoot()` به TypeORM معرفی کنید (مگر اینکه از یک مسیر Glob ایستا استفاده کنید):

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './users/user.entity.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      entities: [User],
      synchronize: true,
    }),
  ],
})
export class AppModule {}
```

در ادامه، نگاهی به `UsersModule` می‌اندازیم:

```typescript
@@filename(users.module)
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { User } from './user.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [UsersService],
  controllers: [UsersController],
})
export class UsersModule {}
```

این Module از متد `forFeature()` برای تعیین اینکه کدام Repositoryها در Scope فعلی ثبت می‌شوند استفاده می‌کند. با این تنظیم، می‌توانید Repository مربوط به `User` را با Decorator `@InjectRepository()` در `UsersService` تزریق کنید:

```typescript
@@filename(users.service)
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  findAll(): Promise<User[]> {
    return this.usersRepository.find();
  }

  findOne(id: number): Promise<User | null> {
    return this.usersRepository.findOneBy({ id });
  }

  async remove(id: number): Promise<void> {
    await this.usersRepository.delete(id);
  }
}
@@switch
import { Injectable, Dependencies } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './user.entity.js';

@Injectable()
@Dependencies(getRepositoryToken(User))
export class UsersService {
  constructor(usersRepository) {
    this.usersRepository = usersRepository;
  }

  findAll() {
    return this.usersRepository.find();
  }

  findOne(id) {
    return this.usersRepository.findOneBy({ id });
  }

  async remove(id) {
    await this.usersRepository.delete(id);
  }
}
```

> warning **توجه** فراموش نکنید `UsersModule` را در `AppModule` ریشه Import کنید.

اگر `TypeOrmModule.forFeature()` را در یک Module Import کرده‌اید و می‌خواهید از Repository در خارج از آن Module استفاده کنید، باید Providerهایی را که این متد تولید می‌کند دوباره Export کنید. می‌توانید این کار را با Export کردن کل Module انجام دهید:

```typescript
@@filename(users.module)
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  exports: [TypeOrmModule]
})
export class UsersModule {}
```

اکنون اگر `UsersModule` را در `UserHttpModule` Import کنید، می‌توانید از `@InjectRepository(User)` در Providerهای Module دوم استفاده کنید:

```typescript
@@filename(users-http.module)
import { Module } from '@nestjs/common';
import { UsersModule } from './users.module.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [UsersModule],
  providers: [UsersService],
  controllers: [UsersController]
})
export class UserHttpModule {}
```

#### Relationها

Relationها ارتباط‌هایی میان دو یا چند جدول‌اند که بر اساس فیلدهای مشترک میان آن‌ها شکل می‌گیرند. این فیلدها اغلب شامل Primary Key و Foreign Key هستند.

سه نوع Relation وجود دارد:

<table>
  <tr>
    <td><code>One-to-one</code></td>
    <td>هر سطر در جدول اصلی دقیقاً یک سطر مرتبط در جدول خارجی دارد. برای تعریف این نوع Relation از Decorator <code>@OneToOne()</code> استفاده کنید.</td>
  </tr>
  <tr>
    <td><code>One-to-many / Many-to-one</code></td>
    <td>هر سطر در جدول اصلی یک یا چند سطر مرتبط در جدول خارجی دارد. برای تعریف این نوع Relation از Decoratorهای <code>@OneToMany()</code> و <code>@ManyToOne()</code> استفاده کنید.</td>
  </tr>
  <tr>
    <td><code>Many-to-many</code></td>
    <td>هر سطر در جدول اصلی چند سطر مرتبط در جدول خارجی دارد و هر سطر در جدول خارجی نیز چند سطر مرتبط در جدول اصلی دارد. برای تعریف این نوع Relation از Decorator <code>@ManyToMany()</code> استفاده کنید.</td>
  </tr>
</table>

برای تعریف Relationها در Entityها، از **Decoratorهای** متناظر استفاده کنید. برای نمونه، برای تعریف اینکه هر `User` می‌تواند چند عکس داشته باشد، از Decorator `@OneToMany()` استفاده کنید.

```typescript
@@filename(user.entity)
import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Photo } from '../photos/photo.entity.js';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ default: true })
  isActive: boolean;

  @OneToMany(type => Photo, photo => photo.user)
  photos: Photo[];
}
```

> info **نکته** برای آشنایی بیشتر با Relationها در TypeORM، به [مستندات TypeORM](https://typeorm.io/docs/relations/relations) مراجعه کنید.

#### بارگذاری خودکار Entityها

افزودن دستی Entityها به آرایهٔ `entities` در گزینه‌های DataSource می‌تواند خسته‌کننده باشد. علاوه بر این، ارجاع به Entityها از Module ریشه، مرزهای Domain برنامه را می‌شکند و باعث نشت جزئیات پیاده‌سازی به سایر بخش‌های برنامه می‌شود. برای پرهیز از این مشکل، Property `autoLoadEntities` در شیء گزینه‌های ارسالی به `forRoot()` را روی `true` تنظیم کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      ...
      autoLoadEntities: true,
    }),
  ],
})
export class AppModule {}
```

با فعال بودن این گزینه، هر Entity ثبت‌شده از طریق متد `forFeature()` به‌صورت خودکار به آرایهٔ `entities` در گزینه‌های DataSource اضافه می‌شود.

> warning **هشدار** اگر یک Entity را از طریق `forFeature()` ثبت نکرده باشید و فقط از طریق یک Relation در Entity دیگری به آن ارجاع داده باشید، `autoLoadEntities` آن را به پیکربندی اضافه نمی‌کند.

#### جداسازی تعریف Entity

می‌توانید یک Entity و ستون‌های آن را مستقیماً در Model کلاس با استفاده از Decoratorها تعریف کنید. به‌عنوان جایگزین، می‌توانید Entityها و ستون‌های آن‌ها را در فایل‌های جداگانه با استفاده از [Entity Schemaها](https://typeorm.io/docs/entity/separating-entity-definition) تعریف کنید.

```typescript
import { EntitySchema } from 'typeorm';
import { User } from './user.entity.js';

export const UserSchema = new EntitySchema<User>({
  name: 'User',
  target: User,
  columns: {
    id: {
      type: Number,
      primary: true,
      generated: true,
    },
    firstName: {
      type: String,
    },
    lastName: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  relations: {
    photos: {
      type: 'one-to-many',
      target: 'Photo', // the name of the PhotoSchema
    },
  },
});
```

> warning **هشدار** اگر گزینهٔ `target` را ارائه دهید، گزینهٔ `name` باید با نام کلاس مقصد مطابقت داشته باشد. اگر `target` را ارائه ندهید، می‌توانید از هر نامی استفاده کنید.

هرجا که Nest انتظار دریافت یک Entity کلاس را دارد، می‌توانید یک Instance از `EntitySchema` به آن بدهید. برای نمونه:

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserSchema } from './user.schema.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserSchema])],
  providers: [UsersService],
  controllers: [UsersController],
})
export class UsersModule {}
```

#### Transactionهای TypeORM

یک [Transaction پایگاه‌داده](https://en.wikipedia.org/wiki/Database_transaction) واحد کاری است که روی پایگاه‌داده اجرا می‌شود و به‌صورت یکپارچه، قابل‌اطمینان و مستقل از سایر Transactionها در نظر گرفته می‌شود. Transaction به‌طور کلی بیانگر هرگونه تغییر در پایگاه‌داده است.

چند راهبرد برای مدیریت [Transactionهای TypeORM](https://typeorm.io/docs/advanced-topics/transactions/) وجود دارد. ما کلاس `QueryRunner` را توصیه می‌کنیم، زیرا کنترل کامل روی Transaction در اختیار شما قرار می‌دهد.

ابتدا، شیء `DataSource` را مانند معمول در یک کلاس تزریق کنید:

```typescript
@Injectable()
export class UsersService {
  constructor(private dataSource: DataSource) {}
}
```

> info **نکته** کلاس `DataSource` از پکیج `typeorm` Import می‌شود.

سپس از آن برای ایجاد یک Transaction استفاده کنید:

```typescript
async createMany(users: User[]) {
  const queryRunner = this.dataSource.createQueryRunner();

  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    await queryRunner.manager.save(users[0]);
    await queryRunner.manager.save(users[1]);

    await queryRunner.commitTransaction();
  } catch (err) {
    // since we have errors, roll back the changes we made
    await queryRunner.rollbackTransaction();
  } finally {
    // you need to release a manually instantiated query runner
    await queryRunner.release();
  }
}
```

> info **نکته** از `dataSource` تنها برای ساخت `QueryRunner` استفاده می‌شود. با این حال، تست کردن این کلاس مستلزم Mock کردن کل شیء `DataSource` است که متد‌های زیادی دارد. در عوض، یک Factory کلاس کمکی (برای نمونه `QueryRunnerFactory`) توصیه می‌کنیم که یک Interface شامل تنها متد‌های مورد نیاز برای مدیریت Transactionها پیاده‌سازی کند. این کار Mock کردن آن متد‌ها را ساده می‌کند.

<app-banner-observe></app-banner-observe>

به‌عنوان جایگزین، می‌توانید از متد `transaction()` مبتنی بر Callback روی شیء `DataSource` استفاده کنید (بخش [ساخت و استفاده از Transactionها](https://typeorm.io/docs/advanced-topics/transactions/#creating-and-using-transactions) را در مستندات TypeORM ببینید):

```typescript
async createMany(users: User[]) {
  await this.dataSource.transaction(async manager => {
    await manager.save(users[0]);
    await manager.save(users[1]);
  });
}
```

#### Subscriberها

با [Subscriberهای](https://typeorm.io/docs/advanced-topics/listeners-and-subscribers#what-is-a-subscriber) TypeORM می‌توانید به Eventهای مشخصی از Entityها گوش دهید.

```typescript
import {
  DataSource,
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
} from 'typeorm';
import { User } from './user.entity.js';

@EventSubscriber()
export class UserSubscriber implements EntitySubscriberInterface<User> {
  constructor(dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  listenTo() {
    return User;
  }

  beforeInsert(event: InsertEvent<User>) {
    console.log(`BEFORE USER INSERTED: `, event.entity);
  }
}
```

> error **هشدار** Event Subscriberها نمی‌توانند [Request-Scoped](/fundamentals/injection-scopes) باشند.

اکنون، کلاس `UserSubscriber` را به آرایهٔ `providers` اضافه کنید:

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { UserSubscriber } from './user.subscriber.js';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [UsersService, UserSubscriber],
  controllers: [UsersController],
})
export class UsersModule {}
```

#### Migrationها

[Migrationها](https://typeorm.io/docs/advanced-topics/migrations/) روشی برای به‌روزرسانی گام‌به‌گام Schema پایگاه‌داده فراهم می‌کنند تا همگام با مدل دادهٔ برنامه باقی بماند و هم‌زمان داده‌های موجود در پایگاه‌داده حفظ شوند. برای تولید، اجرا و بازگردانی Migrationها، TypeORM یک [CLI](https://typeorm.io/docs/advanced-topics/migrations/#creating-a-new-migration) اختصاصی ارائه می‌دهد.

برای اعمال Migrationهای در انتظار هنگام راه‌اندازی برنامه، مقدار `migrations` را روی مسیر فایل‌های Migration تولیدشده پس از Compile تنظیم کنید و `migrationsRun` را در حالی که `synchronize` خاموش است فعال کنید:

```typescript
TypeOrmModule.forRoot({
  // ...connection options
  entities: [User],
  migrations: ['dist/migrations/*.js'],
  migrationsRun: true,
  synchronize: false,
}),
```

به‌عنوان جایگزین، آن‌ها را با TypeORM CLI (`typeorm migration:run`) به‌عنوان یک مرحلهٔ Deployment پیش از شروع نسخهٔ جدید اجرا کنید.

Migration کلاس‌ها از کد منبع برنامهٔ Nest جدا هستند و TypeORM چرخهٔ حیات آن‌ها را مدیریت می‌کند. بنابراین، نمی‌توانید در Migrationها از Dependency Injection یا سایر قابلیت‌های اختصاصی Nest استفاده کنید. برای آشنایی بیشتر، [راهنمای Migrationها](https://typeorm.io/docs/advanced-topics/migrations/) را در مستندات TypeORM ببینید.

#### چند پایگاه‌داده

برخی پروژه‌ها به چند Connection پایگاه‌داده نیاز دارند و این Module از آن نیز پشتیبانی می‌کند. برای کار با چند Connection، ابتدا آن‌ها را ایجاد کنید. در این حالت، هر DataSource به‌جز DataSource پیش‌فرض باید یک **نام** یکتا داشته باشد.

فرض کنید یک Entity به نام `Album` دارید که در پایگاه‌دادهٔ اختصاصی خود ذخیره شده است.

```typescript
const defaultOptions = {
  type: 'postgres' as const,
  port: 5432,
  username: 'user',
  password: 'password',
  database: 'db',
  synchronize: true,
};

@Module({
  imports: [
    TypeOrmModule.forRoot({
      ...defaultOptions,
      host: 'user_db_host',
      entities: [User],
    }),
    TypeOrmModule.forRoot({
      ...defaultOptions,
      name: 'albumsConnection',
      host: 'album_db_host',
      entities: [Album],
    }),
  ],
})
export class AppModule {}
```

> warning **توجه** اگر مقدار `name` را برای یک DataSource تنظیم نکنید، نام آن برابر `default` خواهد بود. چند DataSource را بدون نام یا با نام یکسان ثبت نکنید؛ در غیر این صورت یکدیگر را بازنویسی می‌کنند.

> warning **توجه** اگر از `TypeOrmModule.forRootAsync()` استفاده می‌کنید، **همچنین** باید نام DataSource را بیرون از `useFactory` تنظیم کنید. برای نمونه:
>
> ```typescript
> TypeOrmModule.forRootAsync({
>   name: 'albumsConnection',
>   useFactory: ...,
>   inject: ...,
> }),
> ```
>
> برای جزئیات بیشتر، [مسئلهٔ #86 در nestjs/typeorm](https://github.com/nestjs/typeorm/issues/86) را ببینید.

در این مرحله، Entityهای `User` و `Album` هرکدام با DataSource اختصاصی خود ثبت شده‌اند. با این پیکربندی، باید برای متد `TypeOrmModule.forFeature()` و Decorator `@InjectRepository()` مشخص کنید از کدام DataSource استفاده شود. اگر نام DataSource را ارسال نکنید، از DataSource `default` استفاده می‌شود.

```typescript
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    TypeOrmModule.forFeature([Album], 'albumsConnection'),
  ],
})
export class AppModule {}
```

همچنین می‌توانید `DataSource` یا `EntityManager` مربوط به یک DataSource مشخص را تزریق کنید:

```typescript
@Injectable()
export class AlbumsService {
  constructor(
    @InjectDataSource('albumsConnection')
    private dataSource: DataSource,
    @InjectEntityManager('albumsConnection')
    private entityManager: EntityManager,
  ) {}
}
```

همچنین می‌توانید هر `DataSource` را با استفاده از تابع `getDataSourceToken()` در یک Factory Provider تزریق کنید:

```typescript
@Module({
  providers: [
    {
      provide: AlbumsService,
      useFactory: (albumsConnection: DataSource) => {
        return new AlbumsService(albumsConnection);
      },
      inject: [getDataSourceToken('albumsConnection')],
    },
  ],
})
export class AlbumsModule {}
```

#### تست

در زمان اجرای Unit Test برای یک برنامه، معمولاً می‌خواهید از اتصال به پایگاه‌داده پرهیز کنید تا مجموعهٔ تست‌ها مستقل و تا حد امکان سریع بماند. با این حال، کلاس‌های شما ممکن است به Repositoryهایی وابسته باشند که از Instance مربوط به DataSource دریافت می‌شوند. راهکار، ساخت Repositoryهای Mock با استفاده از [Providerهای سفارشی](/fundamentals/custom-providers) است. هر Repository ثبت‌شده به‌صورت خودکار با یک Token به شکل `<EntityName>Repository` شناخته می‌شود که در آن `EntityName` نام Entity کلاس شما است.

پکیج `@nestjs/typeorm` تابع `getRepositoryToken()` را Export می‌کند که این Token را برای یک Entity مشخص برمی‌گرداند. برای یک DataSource نام‌گذاری‌شده، نام DataSource را به‌عنوان آرگومان دوم ارسال کنید.

```typescript
@Module({
  providers: [
    UsersService,
    {
      provide: getRepositoryToken(User),
      useValue: mockRepository,
    },
  ],
})
export class UsersModule {}
```

اکنون `mockRepository` به‌عنوان Repository مربوط به `User` استفاده می‌شود. هرگاه یک کلاس آن را با `@InjectRepository(User)` تزریق کند، Nest شیء ثبت‌شدهٔ `mockRepository` را ارائه می‌دهد.

#### پیکربندی ناهمزمان

ممکن است بخواهید گزینه‌های Module را به‌جای حالت ایستا، به‌صورت ناهمزمان ارسال کنید. در این حالت، از متد `forRootAsync()` استفاده کنید که از چند روش برای ارائهٔ پیکربندی ناهمزمان پشتیبانی می‌کند.

یک روش، استفاده از تابع Factory است:

```typescript
TypeOrmModule.forRootAsync({
  useFactory: () => ({
    type: 'mysql',
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: 'root',
    database: 'test',
    entities: [],
    synchronize: true,
  }),
});
```

این Factory مانند هر [Provider ناهمزمان](/fundamentals/async-providers) دیگری رفتار می‌کند (برای نمونه می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند).

```typescript
TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (configService: ConfigService) => ({
    type: 'mysql',
    host: configService.get('HOST'),
    port: +configService.get('PORT'),
    username: configService.get('USERNAME'),
    password: configService.get('PASSWORD'),
    database: configService.get('DATABASE'),
    entities: [],
    synchronize: true,
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید از ساختار `useClass` استفاده کنید:

```typescript
TypeOrmModule.forRootAsync({
  useClass: TypeOrmConfigService,
});
```

ساختار بالا `TypeOrmConfigService` را درون `TypeOrmModule` نمونه‌سازی می‌کند و با فراخوانی `createTypeOrmOptions()` از آن برای ساخت شیء گزینه‌ها استفاده می‌کند. این به معنای آن است که `TypeOrmConfigService` باید Interface `TypeOrmOptionsFactory` را پیاده‌سازی کند:

```typescript
@Injectable()
export class TypeOrmConfigService implements TypeOrmOptionsFactory {
  createTypeOrmOptions(): TypeOrmModuleOptions {
    return {
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      entities: [],
      synchronize: true,
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider Import شده از Module دیگر به‌جای ساخت `TypeOrmConfigService` درون `TypeOrmModule`، از ساختار `useExisting` استفاده کنید:

```typescript
TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

این روش مانند `useClass` عمل می‌کند، با یک تفاوت کلیدی: `TypeOrmModule` در Moduleهای Import شده جست‌وجو می‌کند تا به‌جای ساخت Instance جدید، از یک `ConfigService` موجود دوباره استفاده کند.

> info **نکته** Property `name` را در همان سطح Propertyهای `useFactory`، `useClass` یا `useExisting` تعریف کنید. این کار به Nest امکان می‌دهد DataSource را با Injection Token مناسب ثبت کند.

#### Factory سفارشی برای DataSource

همراه با پیکربندی ناهمزمان (`useFactory`، `useClass` یا `useExisting`)، می‌توانید به‌صورت اختیاری یک تابع `dataSourceFactory` مشخص کنید تا به‌جای اینکه `TypeOrmModule` آن را بسازد، خودتان DataSource مربوط به TypeORM را ارائه دهید.

`dataSourceFactory` شیء `DataSourceOptions` مربوط به TypeORM را که توسط پیکربندی ناهمزمان Resolve شده است دریافت می‌کند و یک `Promise` برمی‌گرداند که به یک `DataSource` در TypeORM Resolve می‌شود. اگر DataSource بازگشتی هنوز مقداردهی اولیه نشده باشد، `TypeOrmModule` آن را مقداردهی اولیه می‌کند (مگر اینکه `manualInitialization` تنظیم شده باشد).

```typescript
TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  // Use useFactory, useClass, or useExisting
  // to configure the DataSourceOptions.
  useFactory: (configService: ConfigService) => ({
    type: 'mysql',
    host: configService.get('HOST'),
    port: +configService.get('PORT'),
    username: configService.get('USERNAME'),
    password: configService.get('PASSWORD'),
    database: configService.get('DATABASE'),
    entities: [],
    synchronize: true,
  }),
  // dataSourceFactory receives the configured DataSourceOptions
  // and returns a Promise<DataSource>.
  dataSourceFactory: async (options) => {
    const dataSource = await new DataSource(options!).initialize();
    return dataSource;
  },
});
```

> info **نکته** کلاس `DataSource` از پکیج `typeorm` Import می‌شود.

#### مثال

یک مثال اجرایی در [برنامهٔ نمونهٔ TypeORM](https://github.com/nestjs/nest/tree/master/sample/05-sql-typeorm) در مخزن NestJS در دسترس است.

<app-banner-enterprise></app-banner-enterprise>
