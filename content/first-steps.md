### گام‌های نخست

این مجموعه از مقالات، **مبانی اصلی** Nest را پوشش می‌دهد. برای معرفی اجزای سازندهٔ اساسی یک برنامهٔ Nest، یک برنامهٔ CRUD پایه می‌سازیم که قابلیت‌های آن بخش بزرگی از مباحث را در سطح مقدماتی پوشش می‌دهد.

#### زبان

Nest با [TypeScript](https://www.typescriptlang.org/) نوشته شده است، روی [Node.js](https://nodejs.org/en/) اجرا می‌شود و از هر دو زبان TypeScript و JavaScript خالص پشتیبانی می‌کند. از آنجا که Nest به جدیدترین قابلیت‌های زبان متکی است، استفاده از آن با JavaScript خالص به [Babel](https://babeljs.io/) نیاز دارد.

بیشتر مثال‌های این مستندات از TypeScript استفاده می‌کنند، اما می‌توانید **هر قطعه کد را** با کلید تغییر زبان در گوشهٔ بالای سمت راست آن، به Syntax زبان JavaScript خالص تغییر دهید.

#### پیش‌نیازها

مطمئن شوید که [Node.js](https://nodejs.org) روی سیستم‌عامل شما نصب شده است. اجرای یک برنامهٔ Nest به نسخهٔ **v20.19 یا جدیدتر** (یا **v22.12+** در شاخهٔ 22.x) نیاز دارد. Generatorهای Nest CLI (مانند `nest new` و `nest generate`) به نسخهٔ **v22.22.3+، v24.15+ یا v26+** نیاز دارند. توصیه می‌کنیم از آخرین نسخهٔ فعال LTS استفاده کنید که هر دو پیش‌نیاز را برآورده می‌کند.

#### راه‌اندازی

سریع‌ترین راه برای راه‌اندازی یک پروژهٔ جدید، استفاده از [Nest CLI](/cli/overview) است. پس از اطمینان از نصب [npm](https://www.npmjs.com/)، دستورهای زیر را در Terminal خود اجرا کنید:

```bash
$ npm i -g @nestjs/cli
$ nest new project-name
```

CLI می‌پرسد از کدام Module System استفاده شود: ESM (حالت پیش‌فرض) که از Vitest به‌عنوان Test Runner استفاده می‌کند، یا CommonJS که از Jest استفاده می‌کند. برای انتخاب بدون نمایش این پرسش، گزینهٔ `--type esm` یا `--type cjs` را ارسال کنید.

همچنین CLI می‌پرسد که آیا [NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe')، یعنی Platform رسمی Observability برای Nest، راه‌اندازی شود یا خیر. اگر پاسخ مثبت دهید، پروژهٔ تولیدشده شامل SDK مربوط به `@nestjs/observe` خواهد بود که از پیش به `AppModule` و `NestFactory.create()` متصل شده است. در یک Terminal تعاملی، پاسخ پیش‌فرض این پرسش مثبت است؛ بدون Terminal تعاملی، مانند محیط CI یا Shell یک Coding Agent، از این پرسش عبور می‌شود و Observe به پروژه اضافه می‌شود، اما تا زمانی که پروژه را Link نکنید هیچ داده‌ای ارسال نمی‌کند. برای عبور از این پرسش با هر یک از این دو انتخاب، گزینهٔ `--observe` یا `--no-observe` را ارسال کنید. برای آشنایی با قابلیت‌هایی که Observe پوشش می‌دهد، به فصل [Observability](/observability/overview) مراجعه کنید.

در صورتی که Observe را راه‌اندازی کنید، CLI پس از نصب وابستگی‌ها پیشنهاد می‌دهد پروژهٔ جدید را به آن Link کنید. با پذیرش این پیشنهاد، کدی چاپ می‌شود تا آن را در نشانی [observe.nestjs.com/link](https://www.observe.nestjs.com/link 'Link a project to NestJS Observe') تأیید کنید (اگر حساب کاربری ندارید، ابتدا ثبت‌نام کنید؛ طرح رایگان نیازی به اطلاعات پرداخت ندارد). سپس CLI مقادیر App Key و Secret را در فایل `.env` می‌نویسد و تمام Scriptهای `nest start` (`start`، `start:dev` و `start:debug`) را طوری تنظیم می‌کند که آن را بارگذاری کنند. از دفعهٔ بعدی که برنامه را اجرا کنید، گزارش‌دهی Requestها، Background Jobها، خطاها و Distributed Traceها آغاز می‌شود. برای Link کردن پروژه در زمان دیگر، یا در مواردی که CLI این پیشنهاد را نمایش نمی‌دهد (در نبود Terminal یا هنگام استفاده از `--skip-install`)، دستور `npx @nestjs/observe link` را در دایرکتوری پروژه اجرا کنید؛ به بخش [Link کردن از طریق Terminal](/observability/sdk#linking-from-the-terminal) مراجعه کنید.

علاوه بر این، CLI می‌پرسد کدام‌یک از Coding Agentها باید Agent Skillهای رسمی NestJS را دریافت کنند (به‌صورت پیش‌فرض همهٔ آن‌ها). به بخش [Coding Agentها](/first-steps#coding-agentها) مراجعه کنید.

در عوض، برای ایجاد پروژه در پوشهٔ فعلی از داخل یک Script یا Shell یک Coding Agent، دستور زیر را اجرا کنید:

```bash
$ npx @nestjs/cli new . --skip-git --package-manager npm
```

در نبود Terminal، CLI هیچ پرسشی نمایش نمی‌دهد و از مقادیر پیش‌فرض گفته‌شده در بالا استفاده می‌کند: ESM، Observe و Agent Skillها برای Codex، Cursor و Claude Code.

> info **نکته** پروژه‌های جدید با فعال بودن حالت [strict](https://www.typescriptlang.org/tsconfig#strict) در TypeScript تولید می‌شوند. برای غیرفعال کردن این حالت، مقدار `"strict": false` را در فایل تولیدشدهٔ `tsconfig.json` قرار دهید.

CLI یک دایرکتوری به نام `project-name` می‌سازد، وابستگی‌ها را نصب می‌کند، چند فایل Boilerplate تولید می‌کند و چندین فایل اصلی را داخل دایرکتوری `src/` قرار می‌دهد.

<div class="file-tree">
  <div class="item">src</div>
  <div class="children">
    <div class="item">app.controller.spec.ts</div>
    <div class="item">app.controller.ts</div>
    <div class="item">app.module.ts</div>
    <div class="item">app.service.ts</div>
    <div class="item">main.ts</div>
  </div>
</div>

جدول زیر این فایل‌های اصلی را شرح می‌دهد:

|                          |                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `app.controller.ts`      | یک Controller پایه با تنها یک Route.                                                            |
| `app.controller.spec.ts` | Unit Testهای مربوط به Controller.                                                               |
| `app.module.ts`          | Root Module برنامه.                                                                             |
| `app.service.ts`         | یک Service پایه با تنها یک متد.                                                              |
| `main.ts`                | فایل ورودی برنامه. این فایل از `NestFactory` برای ایجاد یک Instance از برنامهٔ Nest استفاده می‌کند. |

فایل `main.ts` شامل یک تابع Async است که برنامه را **Bootstrap** می‌کند:

```typescript
@@filename(main)

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

برای ایجاد یک Instance از برنامهٔ Nest، از `NestFactory` در `@nestjs/core` استفاده کنید که چند متد برای این منظور در دسترس قرار می‌دهد. متد مربوط به `create()` یک شیء برنامه برمی‌گرداند که Interface مربوط به `INestApplication` را پیاده‌سازی می‌کند. متد‌های این شیء در فصل‌های بعدی شرح داده می‌شوند. در مثال `main.ts` بالا، برنامه یک HTTP Listener راه‌اندازی می‌کند و منتظر Requestهای ورودی HTTP می‌ماند.

ساختار پروژهٔ تولیدشده توسط Nest CLI این قرارداد را ترویج می‌کند که هر Module در دایرکتوری اختصاصی خودش نگهداری شود.

> info **نکته** به‌صورت پیش‌فرض، اگر هنگام ایجاد برنامه خطایی رخ دهد، Process با کد `1` خاتمه می‌یابد. اگر می‌خواهید به‌جای خروج از برنامه، خطا پرتاب شود، گزینهٔ `abortOnError` را غیرفعال کنید (برای مثال: `NestFactory.create(AppModule, {{ '{' }} abortOnError: false {{ '}' }})`).

<app-banner-courses></app-banner-courses>

#### Platform

Nest به‌گونه‌ای طراحی شده است که مستقل از Platform عمل کند. استقلال از Platform این امکان را می‌دهد که بخش‌های منطقی قابل‌استفادهٔ مجددی بسازید و آن‌ها را در انواع مختلفی از برنامه‌ها به کار ببرید. Nest می‌تواند با هر HTTP Framework در Node.js کار کند، به‌شرط آنکه برای آن Framework یک Adapter ساخته شده باشد. سه Platform مبتنی بر HTTP به‌صورت آماده پشتیبانی می‌شوند: [Express](https://expressjs.com/)، [Fastify](https://www.fastify.io) و Module داخلی [`node:http`](https://nodejs.org/api/http.html) در Node.js. گزینه‌ای را انتخاب کنید که بیشترین تناسب را با نیازهای شما دارد (به [HTTP Adapterها](/http/performance) مراجعه کنید).

|                    |                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform-express` | [Express](https://expressjs.com/) یک Web Framework شناخته‌شده و مینیمال برای Node.js است. این کتابخانه امتحان‌پس‌داده و آمادهٔ محیط Production، منابع گسترده‌ای در جامعهٔ توسعه‌دهندگان دارد. Nest به‌صورت پیش‌فرض از پکیج مربوط به `@nestjs/platform-express` استفاده می‌کند؛ بنابراین نیازی به تنظیمات اولیه نیست.                                                               |
| `platform-fastify` | [Fastify](https://www.fastify.io/) یک Framework با کارایی بالا و سربار کم است که بر بهره‌وری و سرعت تمرکز دارد. برای یادگیری نحوهٔ استفاده از آن، به [Fastify Adapter](/http/performance#fastify-adapter) مراجعه کنید.                                                                                                                                                              |
| `platform-node`    | `NodeAdapter` برنامهٔ Nest را مستقیماً روی Module داخلی `node:http` در Node.js اجرا می‌کند و سریع‌ترین گزینه در میان این سه مورد است. اشیای Request و Response آن همراه با Helperهایی به سبک Express عرضه می‌شوند؛ بنابراین بیشتر Middlewareهای Express با آن کار می‌کنند. از v12.3 به بعد استفاده از آن را توصیه می‌کنیم و در v13 به گزینهٔ پیش‌فرض تبدیل خواهد شد. برای یادگیری نحوهٔ استفاده از آن، به [Node Adapter](/http/performance#node-adapter) مراجعه کنید. |

هر Platform یک Interface مخصوص به خود برای برنامه ارائه می‌دهد: به ترتیب `NestExpressApplication`، `NestFastifyApplication` و `NestNodeApplication`.

از v12.6 به بعد، زمانی که یک Instance از Adapter را به متد مربوط به `NestFactory.create()` بدهید، Type شیء `app` از روی آن Instance استنتاج می‌شود. در نتیجه، این شیء متد‌های مختص همان Platform را در دسترس قرار می‌دهد. بدون ارسال Adapter، برنامهٔ Nest روی Express اجرا می‌شود و شیء `app` زمانی متد‌های Express را در دسترس قرار می‌دهد که مانند مثال زیر، یک Type مشخص کنید. مشخص کردن Type **ضروری نیست**، **مگر آنکه** بخواهید به API مربوط به Platform زیربنایی دسترسی داشته باشید.

```typescript
const app = await NestFactory.create<NestExpressApplication>(AppModule);
```

##### استفاده از Node Adapter

از v12.3 به بعد، توصیه می‌کنیم برنامه‌های جدید را روی Node Adapter اجرا کنید. از آنجا که این Adapter هنوز گزینهٔ پیش‌فرض نیست، ابتدا پکیج آن را نصب کنید:

```bash
$ npm i --save @nestjs/platform-node
```

سپس در فایل `main.ts`، یک Instance از `NodeAdapter` را به `NestFactory.create()` بدهید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';

async function bootstrap() {
  // A NestNodeApplication, inferred from the adapter
  const app = await NestFactory.create(AppModule, new NodeAdapter());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new NodeAdapter());
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

هیچ بخش دیگری از برنامه تغییر نمی‌کند: Controllerها، Providerها و بیشتر Middlewareهای Express همان‌طور که هستند کار می‌کنند. برای مشاهدهٔ معدود جاهایی که رفتار آن با Express تفاوت دارد، به بخش [Node Adapter](/http/performance#node-adapter) مراجعه کنید.

End-to-end Test تولیدشده توسط CLI (`test/app.e2e-spec.ts`) یک Instance مستقل از برنامه می‌سازد که اگر Adapter مشخص نکنید، روی Express اجرا می‌شود. به فراخوانی `createNestApplication()` در آن فایل هم `new NodeAdapter()` را بدهید تا این Test روی همان Adapter برنامه اجرا شود.

#### اجرای برنامه

پس از پایان مراحل نصب، دستور زیر را اجرا کنید تا برنامه راه‌اندازی شود و به Requestهای ورودی HTTP گوش دهد:

```bash
$ npm run start
```

> info **نکته** برای افزایش سرعت Buildهای محیط توسعه، با ارسال `-b swc` به‌عنوان Flag به Script مربوط به `start`، از [SWC Builder](/recipes/swc) استفاده کنید: `npm run start -- -b swc`.

این دستور HTTP Server را روی پورت تعریف‌شده در فایل `src/main.ts` راه‌اندازی می‌کند (`3000`، مگر آنکه Environment Variable مربوط به `PORT` تنظیم شده باشد). پس از اجرای برنامه، مرورگر خود را باز کنید و به نشانی `http://localhost:3000/` بروید. باید پیام `Hello World!` را مشاهده کنید.

برای پایش تغییرات فایل‌ها، برنامه را به‌جای دستور بالا با دستور زیر راه‌اندازی کنید:

```bash
$ npm run start:dev
```

این دستور فایل‌های شما را زیر نظر می‌گیرد و هر زمان که تغییر کنند، کد را دوباره Compile و Server را مجدداً راه‌اندازی می‌کند.

#### Linting و Formatting

هدف [Nest CLI](/cli/overview) ایجاد ساختار اولیه برای یک گردش کار توسعهٔ قابل‌اعتماد و مقیاس‌پذیر است. برای فراهم کردن یک گردش کار پیش‌فرض و سریع، پروژه‌های TypeScript تولیدشده از پیش دارای یک **Linter** و یک **Formatter** کد هستند: به ترتیب [oxlint](https://oxc.rs/docs/guide/usage/linter.html) و [Prettier](https://prettier.io/).

> info **نکته** مطمئن نیستید Formatterها و Linterها چه تفاوتی با هم دارند؟ بخش [مقایسه](https://prettier.io/docs/en/comparison.html) در مستندات Prettier را ببینید.

برای محیط‌های Headless که در آن‌ها از IDE استفاده نمی‌شود (مانند Continuous Integration، Git Hookها و غیره)، پروژه شامل Scriptهای آمادهٔ `npm` است که [`oxlint`](https://www.npmjs.com/package/oxlint) و [`prettier`](https://www.npmjs.com/package/prettier) را اجرا می‌کنند:

```bash
# Lint with oxlint
$ npm run lint

# Format with prettier
$ npm run format
```

#### Coding Agentها

پروژه‌هایی که با دستور `nest new` تولید می‌شوند، برای Coding Agentهایی مانند Codex، Cursor و Claude Code آماده شده‌اند. این پروژه‌ها شامل یک فایل `AGENTS.md` (که پروژه را به Agentها معرفی می‌کند و آن‌ها را به همین مستندات ارجاع می‌دهد) و همچنین [Agent Skillهای رسمی NestJS](https://github.com/nestjs/agent-skills) هستند. این [Agent Skillها](https://agentskills.io) مباحث شروع پروژه، افزودن قابلیت‌ها، Authentication و Authorization، داده، تست‌نویسی و محیط Production را همراه با APIهای فعلی و اشتباهاتی که با وجود آن‌ها تست‌ها همچنان با موفقیت اجرا می‌شوند پوشش می‌دهند. هر زمان که کار موردنظر با یک Skill هم‌خوانی داشته باشد، Agent خودبه‌خود آن را بارگذاری می‌کند. همچنین Agentها می‌توانند این مستندات را در قالب Markdown بخوانند: فایل [llms.txt](https://docs.nestjs.com/llms.txt) فهرست همهٔ فصل‌ها را در اختیار می‌گذارد.

به‌صورت پیش‌فرض، دستور `nest new` این Skillها را برای Codex، Cursor و Claude Code به مسیرهای `.agents/skills` و `.claude/skills` اضافه می‌کند. برای انتخاب Agentها، گزینهٔ `--skills` را ارسال کنید (برای نمونه، `--skills cursor` یا `--skills claude,agents`) یا برای کنار گذاشتن Skillها، گزینهٔ `--skip-skills` را بدهید. بخش [گزینه‌های دستور `new`](/cli/usages#nest-new) را ببینید.

هنگامی که یک Agent دستور `nest new` را اجرا می‌کند، کسی به پرسش‌ها پاسخ نمی‌دهد؛ بنابراین پروژه با تنظیمات پیش‌فرض ساخته می‌شود: [NestJS Observe](/observability/overview) راه‌اندازی می‌شود اما Link نمی‌شود و تا زمان Link شدن هیچ داده‌ای ارسال نمی‌کند. خروجی CLI و فایل تولیدشدهٔ `AGENTS.md` از Agent می‌خواهند به شما اطلاع دهد که دستور `npx @nestjs/observe link` را اجرا کنید؛ این دستور پس از آنکه کدی را در مرورگر تأیید کنید، پروژه را Link می‌کند. برای کنار گذاشتن Observe، گزینهٔ `--no-observe` را ارسال کنید.

برای افزودن این Skillها به یک پروژهٔ موجود یا به‌روزرسانی آن‌ها به آخرین نسخه، دستور زیر را اجرا کنید:

```bash
$ npx @nestjs/skills@latest add
```

این دستور Skillها را در مسیر `.agents/skills` کپی می‌کند که Codex و Cursor از آن می‌خوانند. برای کپی کردن آن‌ها در مسیر `.claude/skills` ویژهٔ Claude Code گزینهٔ `--agent claude`، برای هر دو مسیر گزینهٔ `--agent all` و برای نصب روی تمام پروژه‌های دستگاه خود گزینهٔ `--global` را ارسال کنید. در Claude Code، این Skillها به‌صورت Plugin هم در دسترس هستند:

```bash
$ claude plugin marketplace add nestjs/agent-skills
$ claude plugin install nestjs@nestjs
```

#### افزودن قابلیت‌ها

ورود کاربران، Database، Background Jobها، ایمیل، File Storage و بیشتر قابلیت‌های دیگر از طریق پکیج‌های First-Party ارائه می‌شوند: کافی است یکی از آن‌ها را با npm نصب و Module آن را Import کنید. صفحهٔ [Batteries included](/faq/batteries-included) پکیج مربوط به هر نیاز را فهرست می‌کند و بخش [آموزش‌ها](/tutorials/overview) با استفاده از آن‌ها برنامه‌های کاملی را گام‌به‌گام می‌سازد.
