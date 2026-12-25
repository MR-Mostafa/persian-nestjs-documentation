### پیکربندی

برنامه‌ها اغلب در **محیط‌های** مختلفی اجرا می‌شوند و هر محیط به تنظیمات پیکربندی اختصاصی خود نیاز دارد. برای مثال، محیط محلی معمولاً به اطلاعات احراز هویت پایگاه داده متکی است که فقط برای نمونهٔ محلی آن معتبر است، در حالی که محیط Production از مجموعهٔ جداگانه‌ای از اطلاعات احراز هویت استفاده می‌کند. از آنجا که متغیرهای پیکربندی میان محیط‌ها تغییر می‌کنند، بهترین رویه این است که [متغیرهای پیکربندی را در محیط ذخیره کنید](https://12factor.net/config).

متغیرهای محیطی که بیرون از برنامه تعریف شده‌اند، درون Node.js از طریق شیء سراسری `process.env` قابل‌دسترسی هستند. می‌توانید محیط‌های متعدد را با تنظیم جداگانهٔ متغیرهای محیطی در هر یک مدیریت کنید؛ اما این کار به‌سرعت دست‌وپاگیر می‌شود، به‌ویژه در محیط‌های توسعه و تست که این مقادیر باید به‌آسانی قابل‌تغییر باشند یا بتوان آن‌ها را Mock کرد.

در برنامه‌های Node.js، مرسوم است که هر محیط را با یک فایل `.env` حاوی جفت‌های کلید-مقدار نمایش دهند. در این صورت، اجرای برنامه در محیطی دیگر تنها به معنای جایگزین کردن فایل `.env` مناسب است.

راهکار مناسب برای پیاده‌سازی این تکنیک در Nest، ایجاد یک `ConfigModule` است که یک `ConfigService` ارائه می‌دهد و فایل `.env` متناسب را بارگذاری می‌کند. می‌توانید خودتان یک Module مشابه بنویسید، اما برای سهولت کار، Nest پکیج `@nestjs/config` را فراهم کرده است. این فصل به معرفی این پکیج می‌پردازد.

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/config
```

> info **نکته** پکیج `@nestjs/config` در لایهٔ درونی از [dotenv](https://github.com/motdotla/dotenv) استفاده می‌کند.

> warning **توجه** پکیج `@nestjs/config` به TypeScript نسخهٔ 4.1 یا بالاتر نیاز دارد.

#### شروع به کار

پس از تکمیل نصب، `ConfigModule` را Import کنید. معمولاً آن را در `AppModule` ریشه Import می‌کنید و رفتار آن را با متد ایستای `.forRoot()` کنترل می‌کنید. در این مرحله، جفت‌های کلید-مقدار متغیرهای محیطی Parse و Resolve می‌شوند. در ادامه، با روش‌های مختلف دسترسی به کلاس `ConfigService` از `ConfigModule` در سایر Feature Moduleها آشنا می‌شوید.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule.forRoot()],
})
export class AppModule {}
```

این کد یک فایل `.env` را از مسیر پیش‌فرض (دایرکتوری‌ای که فرایند از آن آغاز شده، معمولاً ریشهٔ پروژه) بارگذاری و Parse می‌کند، جفت‌های کلید-مقدار فایل `.env` را با متغیرهای محیطی موجود در `process.env` ادغام می‌کند و نتیجه را در یک ساختار خصوصی ذخیره می‌کند که از طریق `ConfigService` در دسترس است. متد `forRoot()`، Provider مربوط به `ConfigService` را ثبت می‌کند که متد `get()` را برای خواندن این متغیرهای پیکربندی Parse و ادغام‌شده ارائه می‌دهد. از آنجا که `@nestjs/config` بر [dotenv](https://github.com/motdotla/dotenv) متکی است، از قواعد آن پکیج برای حل تعارض نام متغیرهای محیطی استفاده می‌کند. هنگامی که یک کلید هم در محیط Runtime (مثلاً از طریق دستور Shell مانند `export DATABASE_USER=test`) و هم در فایل `.env` وجود داشته باشد، متغیر محیط Runtime اولویت دارد. اگر می‌خواهید مقادیر فایل `.env` اولویت داشته باشند، گزینهٔ `override` را روی `true` تنظیم کنید.

نمونه‌ای از یک فایل `.env` به شکل زیر است:

```json
DATABASE_USER=test
DATABASE_PASSWORD=test
```

اگر لازم است برخی متغیرهای محیطی پیش از بارگذاری `ConfigModule` و راه‌اندازی برنامهٔ Nest در دسترس باشند (برای مثال، برای ارسال پیکربندی Microservice به متد `NestFactory#createMicroservice()`)، از گزینهٔ `--env-file` در Nest CLI استفاده کنید. این گزینه مسیر فایل `.env` را مشخص می‌کند تا پیش از شروع برنامه بارگذاری شود. CLI این فایل را به Flag `--env-file` در Node.js ارسال می‌کند؛ برای جزئیات بیشتر به [مستندات Node.js](https://nodejs.org/dist/v20.18.1/docs/api/cli.html#--env-fileconfig) مراجعه کنید.

```bash
$ nest start --env-file .env
```

#### مسیر سفارشی فایل env

به‌صورت پیش‌فرض، این پکیج به دنبال فایل `.env` در دایرکتوری کاری فعلی (معمولاً دایرکتوری ریشهٔ برنامه) می‌گردد. برای مشخص کردن مسیر دیگری برای فایل `.env`، ویژگی `envFilePath` را در شیء گزینه‌های اختیاری که به `forRoot()` ارسال می‌کنید، به شکل زیر تنظیم کنید:

```typescript
ConfigModule.forRoot({
  envFilePath: '.development.env',
});
```

همچنین می‌توانید چند مسیر برای فایل‌های `.env` مشخص کنید:

```typescript
ConfigModule.forRoot({
  envFilePath: ['.env.development.local', '.env.development'],
});
```

اگر متغیری در بیش از یک فایل وجود داشته باشد، اولین فایل اولویت دارد.

#### غیرفعال کردن بارگذاری متغیرهای env

اگر نمی‌خواهید فایل `.env` بارگذاری شود و فقط می‌خواهید به متغیرهای محیطی موجود در محیط Runtime (برای مثال، متغیرهایی که با دستورهای Shell مانند `export DATABASE_USER=test` تنظیم شده‌اند) دسترسی داشته باشید، ویژگی `ignoreEnvFile` را در شیء گزینه‌ها روی `true` تنظیم کنید:

```typescript
ConfigModule.forRoot({
  ignoreEnvFile: true,
});
```

#### پشتیبانی بومی از `.env`

Node.js می‌تواند به‌تنهایی فایل `.env` را با Flag `--env-file` (که گزینهٔ `nest start --env-file` در بخش بالا بر آن متکی است) یا با متد `process.loadEnvFile()` بارگذاری کند. برای اینکه بارگذاری فایل را به Node.js بسپارید و برای سایر کارها همچنان از `ConfigModule` استفاده کنید، مطابق بخش بالا `ignoreEnvFile` را روی `true` قرار دهید تا این Module فقط `process.env` را بخواند:

```bash
$ node --env-file=.env dist/main.js
```

از آنجا که هنگام اجرای `forRoot()` متغیرها از قبل در `process.env` قرار دارند، اعتبارسنجی، `ConfigService#get()` و توابع Factory در `registerAs()` طبق معمول کار می‌کنند. با این حال، `ConfigModule` این متغیرها را از پیش تعریف‌شده در نظر می‌گیرد؛ بنابراین فقط تا زمانی اعتبارسنجی می‌شوند که `validatePredefined` مقدار پیش‌فرض `true` خود را حفظ کرده باشد. متغیری که از قبل در محیط Runtime تنظیم شده است همیشه بر فایل اولویت دارد (معادلی برای گزینهٔ `override` وجود ندارد)، و در صورت استفاده از چند Flag `--env-file`، آخرین فایل اولویت دارد که برخلاف رفتار `envFilePath` است.

متد `process.loadEnvFile()` باید پیش از Import شدن `AppModule` اجرا شود، زیرا `forRoot()` هنگام ارزیابی فایل `app.module` مقادیر `process.env` را می‌خواند. فراخوانی آن در بدنهٔ `main.ts` دیر انجام می‌شود؛ بنابراین آن را در یک فایل جداگانه قرار دهید و آن فایل را در ابتدا Import کنید:

```typescript
@@filename(main)
import './load-env.js'; // contains only process.loadEnvFile()
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
```

به‌عنوان جایگزین، می‌توانید مسئولیت بارگذاری فایل‌ها (`envFilePath`، `override` و موارد مشابه) را بر عهدهٔ `ConfigModule` بگذارید و فقط Parser را از طریق گزینهٔ `parser` جایگزین کنید. Parser محتوای هر فایل را به‌صورت `Buffer` دریافت می‌کند و جفت‌های کلید-مقدار را برمی‌گرداند (پیش‌فرض `dotenv.parse` است). از آنجا که `util.parseEnv()` فقط رشته می‌پذیرد، ابتدا Buffer را به رشته تبدیل کنید:

```typescript
import { parseEnv } from 'node:util';

ConfigModule.forRoot({
  parser: (buf) => parseEnv(buf.toString()),
});
```

> warning **هشدار** Parser داخلی Node.js که پشت این APIها قرار دارد کاملاً با dotenv سازگار نیست. برای مثال، یک UTF-8 BOM در نام اولین کلید باقی می‌ماند، وجود علامت نقل‌قول درون یک مقدار نقل‌قول‌شده باعث پایان یافتن مقدار می‌شود (`'it's here'` به `it` تبدیل می‌شود) و مقداری که تنها از فاصله تشکیل شده باشد خط بعدی را می‌بلعد؛ در نتیجه متغیر تعریف‌شده در آن خط از دست می‌رود. همچنین رفتار آن در نسخه‌های جزئی Node.js 20.x و 22.x تغییر کرده است. Node.js متغیرها را بسط نمی‌دهد و `parseEnv()` کلیدها را به‌صورت مرتب‌شده بر اساس نام برمی‌گرداند؛ بنابراین گزینهٔ `parser` را با [`expandVariables`](/application/configuration#expandable-variables) ترکیب نکنید: ارجاع به متغیری که نامش در ترتیب مرتب‌سازی بعدتر قرار می‌گیرد، طوری Resolve می‌شود که گویی آن متغیر اصلاً تنظیم نشده است.

#### استفادهٔ سراسری از Module

برای استفاده از `ConfigModule` در سایر Moduleها، باید آن را Import کنید (مانند هر Module دیگر در Nest). به‌عنوان جایگزین، می‌توانید با تنظیم ویژگی `isGlobal` در شیء گزینه‌ها روی `true`، آن را مطابق زیر به‌عنوان یک [Global Module](/modules#global-modules) تعریف کنید. در این حالت، پس از بارگذاری `ConfigModule` در Module ریشه (مثلاً `AppModule`)، نیازی به Import کردن آن در سایر Moduleها ندارید.

```typescript
ConfigModule.forRoot({
  isGlobal: true,
});
```

#### فایل‌های پیکربندی سفارشی

برای پروژه‌های پیچیده‌تر، می‌توانید از فایل‌های پیکربندی سفارشی استفاده کنید که اشیای پیکربندی تودرتو برمی‌گردانند. این کار به شما امکان می‌دهد تنظیمات پیکربندی مرتبط را بر اساس کارکرد (مثلاً تنظیمات مربوط به پایگاه داده) دسته‌بندی کرده و در فایل‌های جداگانه ذخیره کنید تا بتوانید آن‌ها را به‌طور مستقل مدیریت کنید.

یک فایل پیکربندی سفارشی یک تابع Factory را Export می‌کند که یک شیء پیکربندی برمی‌گرداند. شیء پیکربندی می‌تواند هر شیء سادهٔ JavaScript با هر عمق تودرتویی باشد. درون تابع Factory، شیء `process.env` شامل جفت‌های کلید-مقدار متغیرهای محیطی است که به‌طور کامل Resolve شده‌اند (به‌طوری که فایل `.env` و متغیرهای تعریف‌شدهٔ بیرونی همان‌طور که در [شروع به کار](/application/configuration#getting-started) توضیح داده شد، Resolve و ادغام شده‌اند). از آنجا که کنترل شیء پیکربندی برگشتی در دست شماست، می‌توانید هر منطقی که نیاز دارید برای تبدیل مقادیر به نوع مناسب، تعیین مقادیر پیش‌فرض و موارد مشابه اضافه کنید. برای مثال:

```typescript
@@filename(config/configuration)
export default () => ({
  port: parseInt(process.env.PORT ?? '', 10) || 3000,
  database: {
    host: process.env.DATABASE_HOST,
    port: parseInt(process.env.DATABASE_PORT ?? '', 10) || 5432
  }
});
```

این فایل را با ویژگی `load` در شیء گزینه‌هایی که به متد `ConfigModule.forRoot()` ارسال می‌کنید بارگذاری کنید:

```typescript
import configuration from './config/configuration.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [configuration],
    }),
  ],
})
export class AppModule {}
```

> info **نکته** مقدار اختصاص‌داده‌شده به ویژگی `load` یک آرایه است؛ بنابراین می‌توانید چند فایل پیکربندی را بارگذاری کنید (مثلاً `load: [databaseConfig, authConfig]`).

فایل‌های پیکربندی سفارشی همچنین امکان بارگذاری پیکربندی از قالب‌های دیگر مانند YAML را فراهم می‌کنند. در ادامه نمونه‌ای از پیکربندی در قالب YAML آورده شده است:

```yaml
http:
  host: 'localhost'
  port: 8080

db:
  postgres:
    url: 'localhost'
    port: 5432
    database: 'yaml-db'

  sqlite:
    database: 'sqlite.db'
```

برای خواندن و Parse کردن فایل‌های YAML می‌توانید از پکیج `js-yaml` استفاده کنید:

```bash
$ npm i js-yaml
```

پس از نصب پکیج، از تابع `load()` آن برای خواندن فایل YAML ایجادشده در بالا استفاده کنید:

```typescript
@@filename(config/configuration)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';

const YAML_CONFIG_FILENAME = 'config.yaml';

export default () => {
  return load(
    readFileSync(join(import.meta.dirname, YAML_CONFIG_FILENAME), 'utf8'),
  ) as Record<string, any>;
};
```

> warning **توجه** Nest CLI در طول فرایند Build فایل‌های «assets» (فایل‌های غیر TS) شما را به‌صورت خودکار در پوشهٔ `dist` کپی نمی‌کند. برای اطمینان از کپی شدن فایل‌های YAML، آن‌ها را در شیء `compilerOptions#assets` درون فایل `nest-cli.json` مشخص کنید. برای مثال، اگر پوشهٔ `config` هم‌سطح پوشهٔ `src` باشد، `compilerOptions#assets` را با مقدار `"assets": [{{ '{' }}"include": "../config/*.yaml", "outDir": "./dist/config"{{ '}' }}]` اضافه کنید. برای جزئیات بیشتر بخش [Assets](/cli/monorepo#assets) را ببینید.

فایل‌های پیکربندی به‌صورت خودکار اعتبارسنجی نمی‌شوند، حتی اگر از گزینهٔ `validationSchema` در `ConfigModule` استفاده کنید (این گزینه فقط روی متغیرهای محیطی اعمال می‌شود). اگر به اعتبارسنجی نیاز دارید یا می‌خواهید تبدیل‌هایی اعمال کنید، آن‌ها را درون تابع Factory انجام دهید که در آن کنترل کامل روی شیء پیکربندی دارید.

برای مثال، برای اطمینان از اینکه پورت در بازهٔ مشخصی قرار دارد، یک مرحلهٔ اعتبارسنجی به تابع Factory اضافه کنید:

```typescript
@@filename(config/configuration)
export default () => {
  const config = load(
    readFileSync(join(import.meta.dirname, YAML_CONFIG_FILENAME), 'utf8'),
  ) as Record<string, any>;

  if (config.http.port < 1024 || config.http.port > 49151) {
    throw new Error('HTTP port must be between 1024 and 49151');
  }

  return config;
};
```

اکنون، اگر پورت خارج از بازهٔ مشخص‌شده باشد، برنامه هنگام راه‌اندازی خطا پرتاب می‌کند.

<app-banner-observe></app-banner-observe>

#### استفاده از `ConfigService`

برای دسترسی به مقادیر پیکربندی، ابتدا `ConfigService` را تزریق کنید. مانند هر Provider دیگر، باید Module دربرگیرندهٔ آن، یعنی `ConfigModule` را در Module استفاده‌کننده Import کنید (مگر اینکه ویژگی `isGlobal` را در شیء گزینه‌های ارسال‌شده به `ConfigModule.forRoot()` روی `true` تنظیم کرده باشید). آن را مطابق زیر در یک Feature Module Import کنید:

```typescript
@@filename(feature.module)
@Module({
  imports: [ConfigModule],
  // ...
})
```

سپس آن را از طریق Constructor تزریق کنید:

```typescript
constructor(private configService: ConfigService) {}
```

> info **نکته** `ConfigService` را از پکیج `@nestjs/config` Import کنید.

سپس از آن در کلاس خود استفاده کنید:

```typescript
// get an environment variable
const dbUser = this.configService.get<string>('DATABASE_USER');

// get a custom configuration value
const dbHost = this.configService.get<string>('database.host');
```

همان‌طور که در بالا نشان داده شد، از متد `configService.get()` برای دریافت یک متغیر محیطی ساده با ارسال نام متغیر استفاده کنید. می‌توانید یک آرگومان نوع به‌عنوان راهنمای نوع در TypeScript ارسال کنید (مثلاً `get<string>(...)`). همان‌طور که در مثال دوم نشان داده شده است، متد `get()` همچنین می‌تواند یک شیء پیکربندی سفارشی تودرتو (ایجادشده با یک [فایل پیکربندی سفارشی](/application/configuration#custom-configuration-files)) را پیمایش کند.

همچنین می‌توانید کل شیء پیکربندی سفارشی تودرتو را با استفاده از یک Interface به‌عنوان راهنمای نوع دریافت کنید:

```typescript
interface DatabaseConfig {
  host: string;
  port: number;
}

const dbConfig = this.configService.get<DatabaseConfig>('database');

// you can now use `dbConfig.port` and `dbConfig.host`
const port = dbConfig.port;
```

متد `get()` یک آرگومان دوم اختیاری نیز می‌پذیرد که مقدار پیش‌فرض را تعیین می‌کند تا در صورت نبود کلید برگردانده شود:

```typescript
// use "localhost" when "database.host" is not defined
const dbHost = this.configService.get<string>('database.host', 'localhost');
```

اگر مقداری الزامی است، به‌جای آن از متد `getOrThrow()` استفاده کنید. این متد همان آرگومان‌های `get()` را می‌پذیرد، اما اگر مقداری که Resolve شده برابر با `undefined` باشد خطا پرتاب می‌کند و نوع بازگشتی آن `undefined` را شامل نمی‌شود:

```typescript
// throws if "DATABASE_USER" is not defined
const dbUser = this.configService.getOrThrow<string>('DATABASE_USER');
```

کلاس `ConfigService` دو Generic اختیاری (آرگومان نوع) دارد. اولی از دسترسی به یک ویژگی ناموجود در پیکربندی جلوگیری می‌کند:

```typescript
interface EnvironmentVariables {
  PORT: number;
  TIMEOUT: string;
}

// somewhere in the code
constructor(private configService: ConfigService<EnvironmentVariables>) {
  const port = this.configService.get('PORT', { infer: true });

  // TypeScript Error: this is invalid as the URL property is not defined in EnvironmentVariables
  const url = this.configService.get('URL', { infer: true });
}
```

با تنظیم ویژگی `infer` روی `true`، متد `ConfigService#get` نوع ویژگی را از روی Interface استنتاج می‌کند. برای مثال، نوع `port` برابر `number` است، زیرا `PORT` در Interface `EnvironmentVariables` دارای نوع `number` است (در صورت فعال بودن گزینهٔ کامپایلر `strictNullChecks`، نوع آن `number | undefined` خواهد بود).

با قابلیت `infer`، همچنین می‌توانید نوع ویژگی یک شیء پیکربندی سفارشی تودرتو را حتی هنگام استفاده از Dot Notation استنتاج کنید:

```typescript
constructor(private configService: ConfigService<{ database: { host: string } }>) {
  const dbHost = this.configService.get('database.host', { infer: true })!;
  // typeof dbHost === "string"                                          |
  //                                                                     +--> non-null assertion operator
}
```

دومین Generic به اولی وابسته است. این آرگومان مانند یک Type Assertion عمل می‌کند و نوع `undefined` را از خروجی احتمالی متدهای `ConfigService` در زمان فعال بودن `strictNullChecks` حذف می‌کند. برای مثال:

```typescript
// ...
constructor(private configService: ConfigService<{ PORT: number }, true>) {
  //                                                               ^^^^
  const port = this.configService.get('PORT', { infer: true });
  //    ^^^ The type of port is 'number', so you don't need TS type assertions
}
```

> info **نکته** برای اینکه متد `ConfigService#get` متغیرهای `process.env` را نادیده بگیرد و مقادیر را فقط از فایل‌های پیکربندی سفارشی (و در صورت استفاده از اعتبارسنجی، از متغیرهای محیطی اعتبارسنجی‌شده) بازیابی کند، گزینهٔ `skipProcessEnv` را در شیء گزینه‌های ارسال‌شده به `ConfigModule.forRoot()` روی `true` تنظیم کنید.

#### Namespaceهای پیکربندی

همان‌طور که در بخش [فایل‌های پیکربندی سفارشی](/application/configuration#custom-configuration-files) بالا نشان داده شد، `ConfigModule` به شما امکان می‌دهد چند فایل پیکربندی سفارشی تعریف و بارگذاری کنید. می‌توانید سلسله‌مراتب‌های پیچیدهٔ پیکربندی را با اشیای پیکربندی تودرتو، مطابق همان بخش، مدیریت کنید. به‌عنوان جایگزین، می‌توانید یک شیء پیکربندی دارای Namespace را با تابع `registerAs()` به شکل زیر برگردانید:

```typescript
@@filename(config/database.config)
export default registerAs('database', () => ({
  host: process.env.DATABASE_HOST,
  port: process.env.DATABASE_PORT || 5432
}));
```

مانند فایل‌های پیکربندی سفارشی، درون تابع Factory مربوط به `registerAs()`، شیء `process.env` حاوی جفت‌های کلید-مقدار متغیرهای محیطی است که به‌طور کامل Resolve شده‌اند (به‌طوری که فایل `.env` و متغیرهای تعریف‌شدهٔ بیرونی همان‌طور که در [شروع به کار](/application/configuration#getting-started) توضیح داده شد، Resolve و ادغام شده‌اند).

> info **نکته** تابع `registerAs()` از پکیج `@nestjs/config` Export شده است.

پیکربندی دارای Namespace را با ویژگی `load` در شیء گزینه‌های متد `forRoot()` بارگذاری کنید، دقیقاً به همان روشی که یک فایل پیکربندی سفارشی را بارگذاری می‌کنید:

```typescript
import databaseConfig from './config/database.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [databaseConfig],
    }),
  ],
})
export class AppModule {}
```

برای دریافت مقدار `host` از Namespace `database`، از Dot Notation استفاده کنید. `'database'` را به‌عنوان پیشوند نام ویژگی به کار ببرید. این پیشوند متناظر با نام Namespace است (که به‌عنوان آرگومان اول به تابع `registerAs()` ارسال شده است):

```typescript
const dbHost = this.configService.get<string>('database.host');
```

به‌عنوان جایگزین، می‌توانید Namespace `database` را مستقیماً تزریق کنید که Strong Typing در اختیارتان می‌گذارد:

```typescript
constructor(
  @Inject(databaseConfig.KEY)
  private dbConfig: ConfigType<typeof databaseConfig>,
) {}
```

> info **نکته** نوع `ConfigType` از پکیج `@nestjs/config` Export شده است.

#### پیکربندی‌های دارای Namespace در Moduleها

برای استفاده از یک پیکربندی دارای Namespace به‌عنوان شیء پیکربندی یک Module دیگر در برنامه، از متد `.asProvider()` روی شیء پیکربندی استفاده کنید. این متد پیکربندی دارای Namespace شما را به یک تعریف Provider تبدیل می‌کند که می‌توانید آن را به متد `forRootAsync()` (یا معادل آن) در Module هدفی که می‌خواهید پیکربندی کنید ارسال کنید:

```typescript
import databaseConfig from './config/database.config.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync(databaseConfig.asProvider()),
  ],
})
```

برای درک نحوهٔ عملکرد متد `.asProvider()`، به مقدار بازگشتی آن توجه کنید:

```typescript
// Return value of the .asProvider() method
{
  imports: [ConfigModule.forFeature(databaseConfig)],
  useFactory: (configuration: ConfigType<typeof databaseConfig>) => configuration,
  inject: [databaseConfig.KEY]
}
```

این ساختار به شما امکان می‌دهد پیکربندی‌های دارای Namespace را بدون نوشتن کد Boilerplate به سایر Moduleها متصل کنید و برنامهٔ خود را منظم و ماژولار نگه دارید.

#### Cache کردن متغیرهای محیطی

دسترسی به `process.env` می‌تواند کند باشد. برای بهبود کارایی متد `ConfigService#get` در خواندن متغیرهای ذخیره‌شده در `process.env`، ویژگی `cache` را در شیء گزینه‌های ارسال‌شده به `ConfigModule.forRoot()` تنظیم کنید:

```typescript
ConfigModule.forRoot({
  cache: true,
});
```

#### Partial Registration

تا اینجا فایل‌های پیکربندی را در Module ریشه (مثلاً `AppModule`) با متد `forRoot()` پردازش کرده‌ایم. در ساختار پروژه‌های پیچیده‌تر، ممکن است فایل‌های پیکربندی مخصوص هر قابلیت در چند دایرکتوری مختلف قرار داشته باشند. به‌جای بارگذاری همهٔ این فایل‌ها در Module ریشه، می‌توانید از قابلیتی در پکیج `@nestjs/config` به نام **Partial Registration** استفاده کنید که فقط به فایل‌های پیکربندی مرتبط با هر Feature Module ارجاع می‌دهد. برای انجام Partial Registration، از متد ایستای `forFeature()` درون یک Feature Module به شکل زیر استفاده کنید:

```typescript
import databaseConfig from './config/database.config.js';

@Module({
  imports: [ConfigModule.forFeature(databaseConfig)],
})
export class DatabaseModule {}
```

> warning **هشدار** در برخی شرایط، ممکن است لازم باشد به ویژگی‌های بارگذاری‌شده از طریق Partial Registration به‌جای Constructor، درون Hook `onModuleInit()` دسترسی داشته باشید. دلیلش این است که متد `forFeature()` در طول مقداردهی اولیهٔ Module اجرا می‌شود و ترتیب مقداردهی اولیهٔ Moduleها نامعین است. اگر به مقادیری که به این شیوه توسط یک Module دیگر بارگذاری شده‌اند در Constructor دسترسی پیدا کنید، ممکن است آن Module که پیکربندی به آن وابسته است هنوز مقداردهی اولیه نشده باشد. متد `onModuleInit()` تنها پس از مقداردهی اولیهٔ تمام Moduleهایی که به آن‌ها وابسته است اجرا می‌شود؛ بنابراین این روش ایمن است.

#### اعتبارسنجی Schema

اگر متغیرهای محیطی الزامی فراهم نشده باشند یا با قواعد اعتبارسنجی مشخصی مطابقت نداشته باشند، پرتاب کردن یک Exception هنگام راه‌اندازی برنامه یک رویهٔ استاندارد است. پکیج `@nestjs/config` از دو روش برای این کار پشتیبانی می‌کند:

- یک Schema سازگار با [Standard Schema](https://standardschema.dev/) که از طریق گزینهٔ `validationSchema` ارسال می‌شود. هر کتابخانه‌ای که این مشخصات را پیاده‌سازی کند قابل‌استفاده است، مانند [Zod](https://zod.dev/)، [Valibot](https://valibot.dev/) و [ArkType](https://arktype.io/).
- یک تابع سفارشی `validate()` که متغیرهای محیطی را به‌عنوان ورودی می‌گیرد.

کتابخانهٔ اعتبارسنجی دلخواه خود را نصب کنید. در این مثال از Zod استفاده شده است:

```bash
$ npm install --save zod
```

اکنون یک Schema اعتبارسنجی تعریف کنید و آن را از طریق ویژگی `validationSchema` در شیء گزینه‌های ارسال‌شده به `forRoot()` به شکل زیر ارسال کنید:

```typescript
@@filename(app.module)
import { z } from 'zod';

@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema: z.object({
        NODE_ENV: z
          .enum(['development', 'production', 'test', 'provision'])
          .default('development'),
        PORT: z.coerce.number().default(3000),
      }),
    }),
  ],
})
export class AppModule {}
```

این Schema مقادیر پیش‌فرضی برای `NODE_ENV` و `PORT` تعیین می‌کند که اگر این متغیرها را در محیط (فایل `.env` یا محیط فرایند) فراهم نکنید، استفاده می‌شوند. برای الزامی کردن یک متغیر، آن را بدون مقدار پیش‌فرض بگذارید. در این صورت، مرحلهٔ اعتبارسنجی هنگام راه‌اندازی برنامه در نبود متغیر یک Exception پرتاب می‌کند.

متغیرهای محیطی همیشه به‌صورت رشته دریافت می‌شوند؛ به همین دلیل `PORT` از `z.coerce.number()` استفاده می‌کند. `ConfigService` مقادیر برگردانده‌شده توسط Schema را ارائه می‌دهد؛ بنابراین Coercionها و تبدیل‌های تعریف‌شده در Schema روی پیکربندی‌ای که برنامهٔ شما می‌خواند اعمال می‌شوند. متغیرهایی که در Schema تعریف نشده‌اند نیز همچنان از طریق `ConfigService` در دسترس باقی می‌مانند.

به‌صورت پیش‌فرض، متغیرهای محیطی ناشناخته (تعداد زیاد متغیرهای نامرتبطی که `process.env` همیشه همراه دارد، مانند `PATH` و `HOME`) باعث ایجاد Exception اعتبارسنجی نمی‌شوند و تمام متغیرهای نامعتبر گزارش می‌شوند، نه فقط اولین مورد. هر خطای اعتبارسنجی در قالب `PATH: message` فرمت‌بندی می‌شود و خطاها با خط جدید به هم متصل می‌شوند.

می‌توانید گزینه‌های اختصاصی کتابخانه را از طریق کلید `validationOptions` ارسال کنید. از آنجا که نوع این گزینه بر اساس مشخصات Standard Schema تعریف شده است، تنظیمات اختصاصی کتابخانه زیر کلید `libraryOptions` قرار می‌گیرند:

```typescript
@@filename(app.module)
import { z } from 'zod';

@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema: z.object({
        NODE_ENV: z
          .enum(['development', 'production', 'test', 'provision'])
          .default('development'),
        PORT: z.coerce.number().default(3000),
      }),
      validationOptions: {
        libraryOptions: {
          // options specific to your validation library
        },
      },
    }),
  ],
})
export class AppModule {}
```

> info **نکته** Joi همچنان پشتیبانی می‌شود، اما به **Joi v18 یا بالاتر** نیاز دارد که مشخصات Standard Schema را پیاده‌سازی می‌کند. مانند قبل `Joi.object({{ '{' }} ... &#125;)` را به `validationSchema` ارسال کنید و تنظیمات Joi مانند `allowUnknown` و `abortEarly` را زیر `validationOptions.libraryOptions` قرار دهید. برای Schemaهای Joi، پکیج `@nestjs/config` پیش‌فرض‌های قدیمی خود یعنی `allowUnknown: true` و `abortEarly: false` را حفظ می‌کند و گزینه‌هایی را که ارسال می‌کنید با اولویت بالاتر با آن‌ها ادغام می‌کند. برای پروژه‌های جدید، استفاده از یک کتابخانهٔ مدرن Standard Schema مانند Zod را توصیه می‌کنیم.

> info **نکته** برای غیرفعال کردن اعتبارسنجی متغیرهای محیطی از پیش تعریف‌شده، ویژگی `validatePredefined` را در شیء گزینه‌های ارسال‌شده به `forRoot()` روی `false` تنظیم کنید. متغیرهای محیطی از پیش تعریف‌شده، متغیرهای فرایند (متغیرهای `process.env`) هستند که پیش از Import شدن Module تنظیم شده‌اند. برای مثال، اگر برنامهٔ خود را با دستور `PORT=3000 node main.js` اجرا کنید، `PORT` یک متغیر محیطی از پیش تعریف‌شده است.

#### تابع سفارشی validate

به‌عنوان جایگزین، می‌توانید یک تابع `validate` **همگام** مشخص کنید. این تابع شیئی شامل متغیرهای محیطی (از فایل `.env` و فرایند) دریافت می‌کند و شیئی شامل متغیرهای محیطی اعتبارسنجی‌شده برمی‌گرداند تا در صورت نیاز بتوانید آن‌ها را تبدیل یا ویرایش کنید. اگر این تابع خطایی پرتاب کند، برنامه راه‌اندازی نمی‌شود.

در این مثال از پکیج‌های `class-transformer` و `class-validator` استفاده شده است. ابتدا موارد زیر را تعریف کنید:

- یک کلاس با قیدهای اعتبارسنجی،
- یک تابع validate که از توابع `plainToInstance` و `validateSync` استفاده می‌کند.

```typescript
@@filename(env.validation)
import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNumber, Max, Min, validateSync } from 'class-validator';

enum Environment {
  Development = "development",
  Production = "production",
  Test = "test",
  Provision = "provision",
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment;

  @IsNumber()
  @Min(0)
  @Max(65535)
  PORT: number;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(
    EnvironmentVariables,
    config,
    { enableImplicitConversion: true },
  );
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validatedConfig;
}
```

پس از آماده شدن این بخش، تابع `validate` را به‌عنوان یکی از گزینه‌های پیکربندی `ConfigModule` ارسال کنید:

```typescript
@@filename(app.module)
import { validate } from './env.validation.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      validate,
    }),
  ],
})
export class AppModule {}
```

#### توابع Getter سفارشی

`ConfigService` یک متد Generic به نام `get()` تعریف می‌کند که مقدار پیکربندی را بر اساس کلید بازیابی می‌کند. همچنین می‌توانید برای سبک کدنویسی طبیعی‌تر، توابع Getter اضافه کنید:

```typescript
@@filename(api-config.service)
@Injectable()
export class ApiConfigService {
  constructor(private configService: ConfigService) {}

  get isAuthEnabled(): boolean {
    return this.configService.get('AUTH_ENABLED') === 'true';
  }
}
@@switch
@Dependencies(ConfigService)
@Injectable()
export class ApiConfigService {
  constructor(configService) {
    this.configService = configService;
  }

  get isAuthEnabled() {
    return this.configService.get('AUTH_ENABLED') === 'true';
  }
}
```

> info **نکته** این مثال فرض می‌کند که `AUTH_ENABLED` یک رشته است. اگر Schema اعتبارسنجی شما آن را به مقدار بولی تبدیل کند، `get()` مقدار تبدیل‌شده را برمی‌گرداند؛ بنابراین به‌جای مقایسهٔ آن با `'true'`، مستقیماً `this.configService.get<boolean>('AUTH_ENABLED')` را برگردانید.

اکنون می‌توانید از تابع Getter به شکل زیر استفاده کنید:

```typescript
@@filename(app.service)
@Injectable()
export class AppService {
  constructor(apiConfigService: ApiConfigService) {
    if (apiConfigService.isAuthEnabled) {
      // Authentication is enabled
    }
  }
}
@@switch
@Dependencies(ApiConfigService)
@Injectable()
export class AppService {
  constructor(apiConfigService) {
    if (apiConfigService.isAuthEnabled) {
      // Authentication is enabled
    }
  }
}
```

#### Hook بارگذاری متغیرهای محیطی

اگر پیکربندی یک Module به متغیرهای محیطی بارگذاری‌شده از فایل `.env` وابسته است، از Hook `ConfigModule.envVariablesLoaded` استفاده کنید تا پیش از خواندن شیء `process.env` مطمئن شوید فایل بارگذاری شده است:

```typescript
export async function getStorageModule() {
  await ConfigModule.envVariablesLoaded;
  return process.env.STORAGE === 'S3' ? S3StorageModule : DefaultStorageModule;
}
```

این ساختار تضمین می‌کند که پس از Resolve شدن Promise مربوط به `ConfigModule.envVariablesLoaded`، تمام متغیرهای پیکربندی بارگذاری شده‌اند.

#### پیکربندی شرطی Module

گاهی ممکن است بخواهید یک Module را به‌صورت شرطی بارگذاری کنید و شرط را در یک متغیر محیطی مشخص کنید. پکیج `@nestjs/config` کلاس `ConditionalModule` را برای این منظور فراهم کرده است.

```typescript
@Module({
  imports: [
    ConfigModule.forRoot(),
    ConditionalModule.registerWhen(FooModule, 'USE_FOO'),
  ],
})
export class AppModule {}
```

این Module کلاس `FooModule` را بارگذاری می‌کند، مگر اینکه متغیر محیطی `USE_FOO` روی `false` تنظیم شده باشد (بدون حساسیت به بزرگی و کوچکی حروف). اگر این متغیر تعریف نشده باشد، `FooModule` بارگذاری می‌شود. همچنین می‌توانید یک شرط سفارشی ارسال کنید: تابعی که ارجاع `process.env` را دریافت می‌کند و یک مقدار بولی برمی‌گرداند:

```typescript
@Module({
  imports: [
    ConfigModule.forRoot(),
    ConditionalModule.registerWhen(
      FooBarModule,
      (env: NodeJS.ProcessEnv) => !!env['foo'] && !!env['bar'],
    ),
  ],
})
export class AppModule {}
```

هنگام استفاده از `ConditionalModule`، مطمئن شوید که `ConfigModule` نیز در برنامه بارگذاری شده است تا Hook `ConfigModule.envVariablesLoaded` Resolve شود. اگر این Hook ظرف 5 ثانیه (یا ظرف زمان Timeout بر حسب میلی‌ثانیه که از طریق ویژگی `timeout` در آرگومان سوم `options` متد `registerWhen()` تنظیم شده است) Resolve نشود، `ConditionalModule` خطا پرتاب می‌کند و Nest راه‌اندازی برنامه را متوقف می‌کند.

#### متغیرهای قابل‌بسط

پکیج `@nestjs/config` از بسط متغیرهای محیطی پشتیبانی می‌کند. با این تکنیک می‌توانید متغیرهای محیطی تودرتو ایجاد کنید که در آن‌ها درون تعریف یک متغیر، به متغیر دیگری ارجاع داده می‌شود. برای مثال:

```json
APP_URL=mywebsite.com
SUPPORT_EMAIL=support@${APP_URL}
```

با این ساختار، متغیر `SUPPORT_EMAIL` به `'support@mywebsite.com'` Resolve می‌شود. Syntax مربوط به `${{ '{' }}...{{ '}' }}` باعث Resolve شدن مقدار متغیر `APP_URL` درون تعریف `SUPPORT_EMAIL` می‌شود.

> info **نکته** پکیج `@nestjs/config` برای این قابلیت در لایهٔ درونی از [dotenv-expand](https://github.com/motdotla/dotenv-expand) استفاده می‌کند.

بسط متغیرهای محیطی را با ویژگی `expandVariables` در شیء گزینه‌های ارسال‌شده به `ConfigModule.forRoot()` مطابق زیر فعال کنید. همچنین می‌توانید به‌جای `true`، شیئی حاوی گزینه‌های `dotenv-expand` ارسال کنید.

```typescript
@@filename(app.module)
@Module({
  imports: [
    ConfigModule.forRoot({
      // ...
      expandVariables: true,
    }),
  ],
})
export class AppModule {}
```

#### استفاده در `main.ts`

اگرچه پیکربندی در یک Service ذخیره می‌شود، همچنان می‌توانید از آن در فایل `main.ts` استفاده کنید؛ برای مثال، برای خواندن متغیرهایی مانند پورت برنامه یا Host مربوط به CORS.

برای دسترسی به آن، از متد `app.get()` همراه با کلاس Service استفاده کنید:

```typescript
const configService = app.get(ConfigService);
```

سپس می‌توانید مانند معمول با فراخوانی متد `get()` همراه با کلید پیکربندی از آن استفاده کنید:

```typescript
const port = configService.get('PORT');
```
