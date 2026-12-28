### Sequelize

پکیج `@nestjs/sequelize` ابزار ORM [Sequelize](https://sequelize.org/) را با Nest یکپارچه می‌کند. همچنین از پکیج [sequelize-typescript](https://github.com/RobinBuschmann/sequelize-typescript) استفاده می‌کند که Decoratorهایی برای تعریف اعلانی Modelها ارائه می‌دهد.

برای شروع استفاده از آن، ابتدا وابستگی‌های مورد نیاز را نصب کنید. در این فصل از Relational DBMS محبوب [MySQL](https://www.mysql.com/) استفاده می‌کنیم، اما Sequelize از بسیاری از پایگاه‌داده‌های رابطه‌ای مانند PostgreSQL، MySQL، Microsoft SQL Server، SQLite و MariaDB پشتیبانی می‌کند. روندی که در این فصل طی می‌کنیم برای هر پایگاه‌دادهٔ تحت پشتیبانی Sequelize یکسان است؛ کافی است کتابخانه‌های Client API مرتبط با پایگاه‌دادهٔ انتخابی خود را نصب کنید.

```bash
$ npm install --save @nestjs/sequelize sequelize sequelize-typescript mysql2
$ npm install --save-dev @types/sequelize
```

پس از تکمیل نصب، می‌توانید `SequelizeModule` را در `AppModule` ریشه Import کنید.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [
    SequelizeModule.forRoot({
      dialect: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      models: [],
    }),
  ],
})
export class AppModule {}
```

متد `forRoot()` از تمام Propertyهای پیکربندی ارائه‌شده توسط Constructor Sequelize پشتیبانی می‌کند ([بیشتر بخوانید](https://sequelize.org/docs/v6/getting-started/#connecting-to-a-database)). علاوه بر این، چند Property پیکربندی اضافی نیز وجود دارد که در ادامه توضیح داده می‌شوند.

<table>
  <tr>
    <td><code>retryAttempts</code></td>
    <td>تعداد تلاش‌ها برای اتصال به پایگاه‌داده (پیش‌فرض: <code>10</code>)</td>
  </tr>
  <tr>
    <td><code>retryDelay</code></td>
    <td>فاصلهٔ زمانی بین تلاش‌های مجدد برای برقراری Connection (ms) (پیش‌فرض: <code>3000</code>)</td>
  </tr>
  <tr>
    <td><code>autoLoadModels</code></td>
    <td>در صورت <code>true</code> بودن، Modelها به‌صورت خودکار بارگذاری می‌شوند (پیش‌فرض: <code>false</code>)</td>
  </tr>
  <tr>
    <td><code>autoCloseConnection</code></td>
    <td>در صورت <code>true</code> بودن، Connection هنگام خاموش شدن برنامه بسته می‌شود (پیش‌فرض: <code>true</code>)</td>
  </tr>
  <tr>
    <td><code>synchronize</code></td>
    <td>در صورت <code>true</code> بودن، Modelهایی که به‌صورت خودکار بارگذاری شده‌اند همگام‌سازی می‌شوند (پیش‌فرض: <code>true</code>)</td>
  </tr>
</table>

پس از انجام این مرحله، شیء `Sequelize` بدون نیاز به Import کردن هیچ‌گونه Module دیگری در سراسر پروژه برای تزریق در دسترس خواهد بود؛ برای نمونه:

```typescript
@@filename(app.service)
import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class AppService {
  constructor(private sequelize: Sequelize) {}
}
@@switch
import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';

@Dependencies(Sequelize)
@Injectable()
export class AppService {
  constructor(sequelize) {
    this.sequelize = sequelize;
  }
}
```

#### Modelها

Sequelize الگوی Active Record را پیاده‌سازی می‌کند. با این الگو، مستقیماً از Model کلاس‌ها برای تعامل با پایگاه‌داده استفاده می‌کنید. برای ادامهٔ مثال، دست‌کم به یک Model نیاز داریم. بیایید Model `User` را تعریف کنیم.

```typescript
@@filename(user.model)
import { Column, Model, Table } from 'sequelize-typescript';

@Table
export class User extends Model {
  @Column
  firstName: string;

  @Column
  lastName: string;

  @Column({ defaultValue: true })
  isActive: boolean;
}
```

> info **نکته** دربارهٔ Decoratorهای موجود [اینجا](https://github.com/RobinBuschmann/sequelize-typescript#column) بیشتر بخوانید.

فایل Model `User` در پوشهٔ `users` قرار دارد. این پوشه شامل تمام فایل‌های مرتبط با `UsersModule` است. خودتان می‌توانید تصمیم بگیرید فایل‌های Model را کجا نگه دارید، اما توصیه می‌کنیم آن‌ها را نزدیک **Domain** مربوط به آن‌ها و در پوشهٔ Module متناظر ایجاد کنید.

برای شروع استفاده از Model `User`، باید آن را با درج در آرایهٔ `models` در گزینه‌های متد `forRoot()` به Sequelize معرفی کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from './users/user.model.js';

@Module({
  imports: [
    SequelizeModule.forRoot({
      dialect: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      models: [User],
    }),
  ],
})
export class AppModule {}
```

در ادامه، بیایید به `UsersModule` نگاهی بیندازیم:

```typescript
@@filename(users.module)
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from './user.model.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [SequelizeModule.forFeature([User])],
  providers: [UsersService],
  controllers: [UsersController],
})
export class UsersModule {}
```

این Module از متد `forFeature()` برای تعیین اینکه کدام Modelها در Scope فعلی ثبت می‌شوند استفاده می‌کند. با این تنظیم، می‌توانید `UserModel` را با استفاده از Decorator `@InjectModel()` در `UsersService` تزریق کنید:

```typescript
@@filename(users.service)
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User } from './user.model.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User)
    private userModel: typeof User,
  ) {}

  async findAll(): Promise<User[]> {
    return this.userModel.findAll();
  }

  findOne(id: string): Promise<User> {
    return this.userModel.findOne({
      where: {
        id,
      },
    });
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    await user.destroy();
  }
}
@@switch
import { Injectable, Dependencies } from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { User } from './user.model.js';

@Injectable()
@Dependencies(getModelToken(User))
export class UsersService {
  constructor(usersRepository) {
    this.usersRepository = usersRepository;
  }

  async findAll() {
    return this.userModel.findAll();
  }

  findOne(id) {
    return this.userModel.findOne({
      where: {
        id,
      },
    });
  }

  async remove(id) {
    const user = await this.findOne(id);
    await user.destroy();
  }
}
```

> warning **توجه** فراموش نکنید `UsersModule` را در `AppModule` ریشه Import کنید.

اگر `SequelizeModule.forFeature` را در یک Module Import کرده‌اید و می‌خواهید از Model در خارج از آن Module استفاده کنید، باید Providerهایی را که این متد تولید می‌کند دوباره Export کنید.
می‌توانید این کار را با Export کردن کل Module به شکل زیر انجام دهید:

```typescript
@@filename(users.module)
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from './user.entity.js';

@Module({
  imports: [SequelizeModule.forFeature([User])],
  exports: [SequelizeModule]
})
export class UsersModule {}
```

اکنون اگر `UsersModule` را در `UserHttpModule` Import کنید، می‌توانید از `@InjectModel(User)` در Providerهای Module دوم استفاده کنید.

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
    <td>هر سطر در جدول اصلی دقیقاً یک سطر مرتبط در جدول خارجی دارد</td>
  </tr>
  <tr>
    <td><code>One-to-many / Many-to-one</code></td>
    <td>هر سطر در جدول اصلی یک یا چند سطر مرتبط در جدول خارجی دارد</td>
  </tr>
  <tr>
    <td><code>Many-to-many</code></td>
    <td>هر سطر در جدول اصلی چند سطر مرتبط در جدول خارجی دارد و هر سطر در جدول خارجی نیز چند سطر مرتبط در جدول اصلی دارد</td>
  </tr>
</table>

برای تعریف Relationها در Modelها، از **Decoratorهای** متناظر استفاده کنید. برای نمونه، برای تعریف اینکه هر `User` می‌تواند چند عکس داشته باشد، از Decorator `@HasMany()` استفاده کنید.

```typescript
@@filename(user.model)
import { Column, Model, Table, HasMany } from 'sequelize-typescript';
import { Photo } from '../photos/photo.model.js';

@Table
export class User extends Model {
  @Column
  firstName: string;

  @Column
  lastName: string;

  @Column({ defaultValue: true })
  isActive: boolean;

  @HasMany(() => Photo)
  photos: Photo[];
}
```

> info **نکته** برای آشنایی بیشتر با Associationها در Sequelize، [این فصل](https://github.com/RobinBuschmann/sequelize-typescript#model-association) را بخوانید.

#### بارگذاری خودکار Modelها

افزودن دستی Modelها به آرایهٔ `models` در گزینه‌های Connection می‌تواند خسته‌کننده باشد. علاوه بر این، ارجاع به Modelها از Module ریشه، مرزهای Domain برنامه را می‌شکند و باعث نشت جزئیات پیاده‌سازی به سایر بخش‌های برنامه می‌شود. برای حل این مشکل، همان‌طور که در زیر نشان داده شده است، با تنظیم هر دو Property `autoLoadModels` و `synchronize` روی `true` در شیء پیکربندی (ارسالی به متد `forRoot()`)، Modelها را به‌صورت خودکار بارگذاری کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [
    SequelizeModule.forRoot({
      ...
      autoLoadModels: true,
      synchronize: true,
    }),
  ],
})
export class AppModule {}
```

با تعیین این گزینه، هر Model ثبت‌شده از طریق متد `forFeature()` به‌صورت خودکار به آرایهٔ `models` در شیء پیکربندی اضافه می‌شود.

> warning **هشدار** توجه داشته باشید که اگر یک Model را از طریق متد `forFeature()` ثبت نکرده باشید و فقط از طریق یک Association در Model دیگری به آن ارجاع داده باشید، آن Model به این فهرست اضافه نمی‌شود.

#### Transactionهای Sequelize

یک Transaction پایگاه‌داده نمایانگر یک واحد کار است که درون یک سامانهٔ مدیریت پایگاه‌داده روی پایگاه‌داده اجرا می‌شود و به‌صورت یکپارچه، قابل‌اطمینان و مستقل از سایر Transactionها در نظر گرفته می‌شود. Transaction به‌طور کلی بیانگر هرگونه تغییر در پایگاه‌داده است ([بیشتر بخوانید](https://en.wikipedia.org/wiki/Database_transaction)).

راهبردهای متفاوتی برای مدیریت [Transactionهای Sequelize](https://sequelize.org/docs/v6/other-topics/transactions/) وجود دارد. در ادامه نمونه‌ای از پیاده‌سازی یک Managed Transaction (با Auto-Callback) آمده است.

ابتدا باید شیء `Sequelize` را به روش معمول در یک کلاس تزریق کنید:

```typescript
@Injectable()
export class UsersService {
  constructor(private sequelize: Sequelize) {}
}
```

> info **نکته** کلاس `Sequelize` از پکیج `sequelize-typescript` Import می‌شود.

اکنون می‌توانید از این شیء برای ایجاد یک Transaction استفاده کنید.

```typescript
async createMany() {
  try {
    await this.sequelize.transaction(async t => {
      const transactionHost = { transaction: t };

      await this.userModel.create(
          { firstName: 'Abraham', lastName: 'Lincoln' },
          transactionHost,
      );
      await this.userModel.create(
          { firstName: 'John', lastName: 'Boothe' },
          transactionHost,
      );
    });
  } catch (err) {
    // Transaction has been rolled back
    // err is whatever rejected the promise chain returned to the transaction callback
  }
}
```

> info **نکته** توجه داشته باشید که Instance مربوط به `Sequelize` تنها برای شروع Transaction استفاده می‌شود. با این حال، تست کردن این کلاس مستلزم Mock کردن کل شیء `Sequelize` (که چندین متد دارد) خواهد بود. بنابراین، توصیه می‌کنیم از یک Factory کلاس کمکی (برای نمونه `TransactionRunner`) استفاده کنید و یک Interface با مجموعهٔ محدودی از متد‌های مورد نیاز برای مدیریت Transactionها تعریف کنید. این روش Mock کردن این متد‌ها را بسیار ساده می‌کند.

#### Migrationها

[Migrationها](https://sequelize.org/docs/v6/other-topics/migrations/) روشی برای به‌روزرسانی گام‌به‌گام Schema پایگاه‌داده فراهم می‌کنند تا همگام با مدل دادهٔ برنامه باقی بماند و هم‌زمان داده‌های موجود در پایگاه‌داده حفظ شوند. برای تولید، اجرا و بازگردانی Migrationها، Sequelize یک [CLI](https://sequelize.org/docs/v6/other-topics/migrations/#installing-the-cli) اختصاصی ارائه می‌دهد.

Migration کلاس‌ها از کد منبع برنامهٔ Nest جدا هستند و چرخهٔ حیات آن‌ها توسط Sequelize CLI مدیریت می‌شود. بنابراین، نمی‌توانید در Migrationها از Dependency Injection و سایر قابلیت‌های اختصاصی Nest استفاده کنید. برای آشنایی بیشتر با Migrationها، راهنمای موجود در [مستندات Sequelize](https://sequelize.org/docs/v6/other-topics/migrations/#installing-the-cli) را دنبال کنید.

<app-banner-courses></app-banner-courses>

#### چند پایگاه‌داده

برخی پروژه‌ها به چند Connection پایگاه‌داده نیاز دارند. این کار با این Module نیز امکان‌پذیر است. برای کار با چند Connection، ابتدا Connectionها را ایجاد کنید. در این حالت، نام‌گذاری Connectionها **الزامی** است.

فرض کنید یک Entity به نام `Album` دارید که در پایگاه‌دادهٔ اختصاصی خود ذخیره شده است.

```typescript
const defaultOptions = {
  dialect: 'postgres',
  port: 5432,
  username: 'user',
  password: 'password',
  database: 'db',
  synchronize: true,
};

@Module({
  imports: [
    SequelizeModule.forRoot({
      ...defaultOptions,
      host: 'user_db_host',
      models: [User],
    }),
    SequelizeModule.forRoot({
      ...defaultOptions,
      name: 'albumsConnection',
      host: 'album_db_host',
      models: [Album],
    }),
  ],
})
export class AppModule {}
```

> warning **توجه** اگر مقدار `name` را برای یک Connection تنظیم نکنید، نام آن برابر `default` قرار می‌گیرد. توجه داشته باشید که نباید چند Connection بدون نام یا با نام یکسان داشته باشید؛ در غیر این صورت یکدیگر را بازنویسی می‌کنند.

در این مرحله، Modelهای `User` و `Album` هرکدام با Connection اختصاصی خود ثبت شده‌اند. با این پیکربندی، باید برای متد `SequelizeModule.forFeature()` و Decorator `@InjectModel()` مشخص کنید از کدام Connection استفاده شود. اگر نام Connection را ارسال نکنید، از Connection `default` استفاده می‌شود.

```typescript
@Module({
  imports: [
    SequelizeModule.forFeature([User]),
    SequelizeModule.forFeature([Album], 'albumsConnection'),
  ],
})
export class AppModule {}
```

همچنین می‌توانید برای یک Connection مشخص، Instance مربوط به `Sequelize` را تزریق کنید:

```typescript
@Injectable()
export class AlbumsService {
  constructor(
    @InjectConnection('albumsConnection')
    private sequelize: Sequelize,
  ) {}
}
```

همچنین امکان تزریق هر Instance مربوط به `Sequelize` در Providerها وجود دارد:

```typescript
@Module({
  providers: [
    {
      provide: AlbumsService,
      useFactory: (albumsSequelize: Sequelize) => {
        return new AlbumsService(albumsSequelize);
      },
      inject: [getConnectionToken('albumsConnection')],
    },
  ],
})
export class AlbumsModule {}
```

#### تست

در زمان اجرای Unit Test برای یک برنامه، معمولاً می‌خواهید از برقراری Connection به پایگاه‌داده پرهیز کنید تا مجموعهٔ تست‌ها مستقل بماند و اجرای آن‌ها تا حد امکان سریع باشد. اما کلاس‌های شما ممکن است به Modelهایی وابسته باشند که از Instance مربوط به Connection دریافت می‌شوند. چگونه باید این موضوع را مدیریت کنید؟ راهکار، ساخت Modelهای Mock است. برای این منظور، [Providerهای سفارشی](/fundamentals/custom-providers) تعریف کنید. هر Model ثبت‌شده به‌صورت خودکار با یک Token به شکل `<ModelName>Model` شناخته می‌شود که در آن `ModelName` نام Model کلاس شما است.

پکیج `@nestjs/sequelize` تابع `getModelToken()` را ارائه می‌دهد که بر اساس Model داده‌شده یک Token آماده برمی‌گرداند.

```typescript
@Module({
  providers: [
    UsersService,
    {
      provide: getModelToken(User),
      useValue: mockModel,
    },
  ],
})
export class UsersModule {}
```

اکنون شیء جایگزین `mockModel` به‌عنوان `UserModel` استفاده می‌شود. هرگاه یک کلاس با استفاده از Decorator `@InjectModel()` درخواست `UserModel` کند، Nest از شیء ثبت‌شدهٔ `mockModel` استفاده خواهد کرد.

#### پیکربندی ناهمزمان

ممکن است بخواهید گزینه‌های `SequelizeModule` را به‌جای حالت ایستا، به‌صورت ناهمزمان ارسال کنید. در این حالت، از متد `forRootAsync()` استفاده کنید که چند روش برای مدیریت پیکربندی ناهمزمان فراهم می‌کند.

یک روش، استفاده از تابع Factory است:

```typescript
SequelizeModule.forRootAsync({
  useFactory: () => ({
    dialect: 'mysql',
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: 'root',
    database: 'test',
    models: [],
  }),
});
```

این Factory مانند هر [Provider ناهمزمان](https://docs.nestjs.com/fundamentals/async-providers) دیگری رفتار می‌کند (برای نمونه می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند).

```typescript
SequelizeModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (configService: ConfigService) => ({
    dialect: 'mysql',
    host: configService.get('HOST'),
    port: +configService.get('PORT'),
    username: configService.get('USERNAME'),
    password: configService.get('PASSWORD'),
    database: configService.get('DATABASE'),
    models: [],
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید از ساختار `useClass` استفاده کنید:

```typescript
SequelizeModule.forRootAsync({
  useClass: SequelizeConfigService,
});
```

ساختار بالا `SequelizeConfigService` را درون `SequelizeModule` نمونه‌سازی می‌کند و با فراخوانی `createSequelizeOptions()` از آن برای ارائهٔ شیء گزینه‌ها استفاده می‌کند. توجه داشته باشید که این کار به معنای آن است که `SequelizeConfigService` باید Interface `SequelizeOptionsFactory` را پیاده‌سازی کند، همان‌طور که در زیر نشان داده شده است:

```typescript
@Injectable()
class SequelizeConfigService implements SequelizeOptionsFactory {
  createSequelizeOptions(): SequelizeModuleOptions {
    return {
      dialect: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: 'root',
      database: 'test',
      models: [],
    };
  }
}
```

برای جلوگیری از ساخت `SequelizeConfigService` درون `SequelizeModule` و استفاده از یک Provider Import شده از Module دیگر، می‌توانید از ساختار `useExisting` استفاده کنید.

```typescript
SequelizeModule.forRootAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

این ساختار مانند `useClass` عمل می‌کند، با یک تفاوت کلیدی: `SequelizeModule` در Moduleهای Import شده جست‌وجو می‌کند تا به‌جای ساخت Instance جدید، از یک `ConfigService` موجود دوباره استفاده کند.

#### Observability

[NestJS Observe](https://www.observe.nestjs.com/?ref=docs-sequelize 'NestJS Observe')، پلتفرم رسمی Observability ما، Queryهای Sequelize را بدون نیاز به پیکربندی ثبت می‌کند. در PostgreSQL و MySQL، SDK روی Driver زیربنایی (`pg` یا `mysql2`) Instrumentation انجام می‌دهد؛ بنابراین هر دستور بدون مقادیر پارامترها به‌صورت یک Span زیر متد اجراکنندهٔ آن در Provider ثبت می‌شود و یک Request کند نشان می‌دهد در انتظار کدام Query بوده است. Dialectهای MariaDB، SQLite و SQL Server روی Driverهایی اجرا می‌شوند که هنوز Instrumentation روی آن‌ها انجام نشده است (`mariadb`، `sqlite3` و `tedious`). بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/sql.webp" alt="یک Query بازشده در نمای Waterfall" /></figure>

#### مثال

یک مثال اجرایی [اینجا](https://github.com/nestjs/nest/tree/master/sample/07-sequelize) در دسترس است.
