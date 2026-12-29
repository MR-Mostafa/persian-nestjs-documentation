### SDK

SDK `@nestjs/observe` همان ابزاری است که Requestها، Jobها، خطاها، Logها و Traceهای برنامهٔ شما را به داشبورد [NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') ارسال می‌کند. این SDK به‌جای چسباندن یک Agent عمومی Node.js به Process، به چرخهٔ حیات Request خود Nest (Controllerها، Interceptorها، Resolverها و مصرف‌کننده‌های Queue) متصل می‌شود؛ بنابراین بیشتر چیزهایی که در داشبورد دیده می‌شوند نیازی به تعریف دستی Spanها ندارند.

> info **نکته** هنوز مطمئن نیستید ارزش راه‌اندازی را دارد؟ [دموی زنده](https://www.observe-demo.nestjs.com/dashboard 'NestJS Observe live demo') نشان می‌دهد این Instrumentation چه خروجی تولید می‌کند (Traceها، Waterfallها، خطاها و Jobهای یک Service پررفت‌وآمد) بدون اینکه چیزی نصب کنید.

#### نصب

دو راه برای راه‌اندازی SDK وجود دارد: یک دستور که کار را برایتان انجام می‌دهد، یا انجام دستی همان مراحل.

**با یک دستور.** دستور زیر را در پوشهٔ پروژهٔ خود اجرا کنید:

```bash
$ npx @nestjs/observe link
```

این دستور یک کد هشت‌حرفی چاپ می‌کند. آن را در [observe.nestjs.com/link](https://www.observe.nestjs.com/link 'Link a project to NestJS Observe') وارد کنید (اگر حساب ندارید ابتدا ثبت‌نام کنید) و تأیید کنید. سپس دستور جفت کلید پروژه را با نام‌های `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` در `.env` می‌نویسد، `.env` را در فهرست نادیده‌گیری Git قرار می‌دهد و `--env-file .env` را به تمام Scriptهایی که `nest start` را اجرا می‌کنند (`start`، `start:dev` و `start:debug` در یک پروژهٔ `nest new`) اضافه می‌کند.

اگر برنامه هنوز از SDK استفاده نمی‌کند، این دستور `@nestjs/observe` را نیز با مدیر پکیج شما نصب می‌کند و سه ویرایش بخش [شروع سریع](#شروع-سریع) در ادامه را برایتان انجام می‌دهد. پیش از تأیید شما، این موضوع را اعلام می‌کند. برای دیدن دقیق تغییرات آن، بخش [اتصال از Terminal](#اتصال-از-terminal) را ببینید.

> warning **هشدار** این SDK به `@nestjs/core` نسخهٔ v11.1.4 یا بالاتر (به‌دلیل اتکا به گزینهٔ `instrument` برنامه که در آن نسخه معرفی شد) و در صورت استفادهٔ برنامه از GraphQL، به `@nestjs/graphql` نسخهٔ v13.4.4 یا بالاتر نیاز دارد. نسخه‌های قدیمی‌تر Hookهای مورد نیاز SDK را ندارند.

**به‌صورت دستی.** SDK را نصب کنید:

```bash
$ npm i @nestjs/observe
```

سپس سه ویرایش بخش [شروع سریع](#شروع-سریع) در ادامه را انجام دهید، در صفحهٔ **API Keys** پروژهٔ خود یک کلید API بسازید (بخش [نخستین پروژه](/observability/overview#نخستین-پروژه) را ببینید) و جفت کلید را در `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. هر جا که دستور خودکار اتصال کد را به عهدهٔ خودتان بگذارد نیز باید از همین روش استفاده کنید.

#### شروع سریع

یکپارچه‌سازی در سه گام انجام می‌شود. نخست، `createObserveModule()` را یک بار فراخوانی کنید، معمولاً در `app.module.ts` یا فایل دیگری در سطح ریشه. این تابع یک جفت متناظر (یک Nest Module و یک Hook `instrument`) متصل به یک پیکربندی واحد برمی‌گرداند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY!,
      appSecret: process.env.OBSERVE_APP_SECRET!,
      serviceId: 'cats-app',
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

دوم، `ObserveModule.forRoot()` را با دست‌کم یک `serviceId` در Root Module خود Import کنید (مطابق بالا). سوم، `ObserveInstrument` را به `NestFactory.create()` ارسال کنید تا SDK پیش از شروع پاسخ‌دهی به ترافیک به برنامه متصل شود:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

> warning **Fastify** در صورت استفاده از `FastifyAdapter` (یا هر Adapter صریح دیگری)، Adapter آرگومان دوم را اشغال می‌کند؛ بنابراین گزینه‌های برنامه و در نتیجه `instrument` به آرگومان **سوم** منتقل می‌شوند:
>
> ```typescript
> const app = await NestFactory.create<NestFastifyApplication>(
>   AppModule,
>   new FastifyAdapter(),
>   { instrument: ObserveInstrument },
> );
> ```
>
> ارسال شیء گزینه‌ها به‌عنوان آرگومان دوم در کنار یک Adapter باعث می‌شود بدون هیچ خطایی نادیده گرفته شود و SDK هرگز متصل نشود.

این کل فرایند یکپارچه‌سازی است. به‌محض اینکه برنامه ترافیک دریافت کند، Requestها، خطاها و Traceها ظرف چند لحظه در داشبورد پروژهٔ شما ظاهر می‌شوند، بدون نیاز به پیکربندی Exporter یا طراحی Schema. همین گزینهٔ `instrument` توسط `NestFactory.createMicroservice()` و `NestFactory.createApplicationContext()` نیز پذیرفته می‌شود؛ بنابراین Workerها و برنامه‌های مستقل به همین شیوه Instrument می‌شوند.

> info **نکته** خود `createObserveModule()` یک شیء گزینه دریافت می‌کند که نحوهٔ تولید Trace IDها، ضبط بافت کد منبع خطا و انتخاب Providerهای Instrument شده را کنترل می‌کند؛ بخش‌های [همبستگی Trace](#همبستگی-trace) و [بافت کد منبع خطا](#بافت-کد-منبع-خطا) در ادامه را ببینید. تمام موارد دیگر از طریق `ObserveModule.forRoot()` پیکربندی می‌شوند.

#### پیکربندی Module

فراتر از Credentialها در شروع سریع، این گزینه‌ها تعیین می‌کنند SDK چگونه برنامهٔ شما را شناسایی کند، داده‌های ثبت‌شده را به کجا بفرستد و چه میزان اطلاعات دربارهٔ خودش گزارش دهد.

##### Authentication و شناسایی برنامه

```typescript
ObserveModule.forRoot({
  appKey: process.env.OBSERVE_APP_KEY!,
  appSecret: process.env.OBSERVE_APP_SECRET!,
  serviceId: 'cats-app',
});
```

| گزینه            | نوع      | پیش‌فرض  | توضیح                                                                                                                                                                                                      |
| ---------------- | -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appKey`         | `string` | الزامی   | توسط `npx @nestjs/observe link` با نام `OBSERVE_APP_KEY` در `.env` نوشته می‌شود، یا از صفحهٔ **API Keys** پروژهٔ شما ساخته می‌شود؛ بخش [نخستین پروژه](/observability/overview#نخستین-پروژه) را ببینید. آن را خارج از کنترل نسخه نگه دارید. |
| `appSecret`      | `string` | الزامی   | در کنار `appKey` به همان روش صادر و با نام `OBSERVE_APP_SECRET` نوشته می‌شود. آن را خارج از کنترل نسخه نگه دارید.                                                                                           |
| `serviceId`      | `string` | الزامی   | این برنامه را در داشبورد شما شناسایی می‌کند. اگر چندین نمونه از یک Service اجرا می‌کنید، از مقداری یکتا به‌ازای هر نمونه (نام میزبان، شناسهٔ Container) استفاده کنید تا در Profiler از هم متمایز شوند.       |
| `serviceVersion` | `string \| false` | استنتاج‌شده | استقرار را شناسایی می‌کند: یک Semantic Version، یک Commit Hash یا هر شناسهٔ دیگری با حداکثر 50 کاراکتر. در صورت تنظیم نشدن، SDK آن را هنگام راه‌اندازی استنتاج می‌کند (ادامه را ببینید)؛ مقدار `false` هیچ نسخه‌ای گزارش نمی‌کند. |

هر Request و Job، Release پاسخ‌دهنده به خود را ثبت می‌کند که پشتوانهٔ نمای **Releases** است: مقایسهٔ هر نسخه با نسخهٔ پیش از آن و یک [Verdict](/observability/dashboard#releases-and-their-verdicts) دربارهٔ تغییرات آن. معمولاً نیازی به تنظیم `serviceVersion` ندارید. در صورت تنظیم نشدن، SDK هنگام شروع برنامه Release را از نخستین منبع موجود در فهرست زیر استنتاج می‌کند:

1. **`OBSERVE_SERVICE_VERSION`** در Environment Variableها، برای استقرارهایی که می‌خواهند بدون تغییر کد، نسخه را صریح مشخص کنند.
2. **Commit ارائه‌شده توسط پلتفرم یا CI شما در زمان اجرا**: Vercel، Render، Railway، Heroku (با Dyno Metadata)، Coolify و Dokku، یا GitHub Actions، GitLab CI، Bitbucket Pipelines، CircleCI، Buildkite، Azure Pipelines و AWS CodeBuild برای برنامه‌ای که یک CI Job بالا می‌آورد. متغیرهای `GIT_COMMIT_SHA`، `GIT_COMMIT`، `GIT_SHA`، `COMMIT_SHA` و `SOURCE_VERSION` نیز خوانده می‌شوند.
3. **Commit موجود در محل اجرای Process**، خوانده‌شده از `.git` مخزن.
4. **Revision اختصاص‌داده‌شده توسط یک پلتفرم Container به هر Deploy**: `K_REVISION` در Cloud Run و `CONTAINER_APP_REVISION` در Azure Container Apps.

یک Container Image ساخته‌شده توسط Pipeline خودتان معمولاً هیچ‌یک از این‌ها را ندارد، زیرا Build پوشهٔ `.git` را کنار می‌گذارد و متغیرهای CI به درون Image منتقل نمی‌شوند. Commit را هنگام Build به آن بدهید:

```bash
$ docker build --build-arg GIT_SHA=$(git rev-parse HEAD) .
```

به‌همراه `ARG GIT_SHA` و `ENV OBSERVE_SERVICE_VERSION=$GIT_SHA` در Dockerfile. مقدار `serviceVersion` ارسالی توسط خودتان بر تمام موارد بالا اولویت دارد. یک Commit استنتاج‌شده به‌طور کامل، دقیقاً همان‌طور که `git rev-parse HEAD` چاپ می‌کند، گزارش می‌شود و داشبورد آن را برای نمایش کوتاه می‌کند؛ همین شکل کامل نیز مقداری است که هنگام حل کردن یک Issue به‌عنوان `fixedInVersion` ارسال می‌کنید.

> info **نکته** در پروژه‌ای که [به GitHub متصل است](/observability/dashboard#pull-requests-and-github)، هر Release بر اساس Commit با Pull Requestهای خود تطبیق داده می‌شود. یک Commit استنتاج‌شده به‌خودی‌خود کار می‌کند. اگر نسخه را خودتان تنظیم می‌کنید، آن را برابر Commit قرار دهید یا به Commit ختم کنید، مانند `1.42.0+9fceb02`.

<figure><img src="https://www.observe.nestjs.com/docs/sdk/deployments.webp" alt="Releaseها" /></figure>

##### اتصال از Terminal

دستور `npx @nestjs/observe link` بدون نیاز به Copy کردن یک Secret از مرورگر، جفت کلید را روی دستگاه توسعه‌دهنده قرار می‌دهد و SDK را در برنامه‌ای که هنوز از آن استفاده نمی‌کند راه‌اندازی می‌کند. آن را در پوشهٔ پروژه (همان پوشهٔ دارای `package.json`) اجرا کنید یا با `--cwd <dir>` به آن اشاره کنید:

1. یک کد هشت‌حرفی مانند `BCDF-GHJK` چاپ می‌کند و [observe.nestjs.com/link](https://www.observe.nestjs.com/link 'Link a project to NestJS Observe') را در مرورگر شما باز می‌کند. با `--no-browser`، در CI یا بدون Terminal تنها نشانی را چاپ می‌کند. کد پس از 15 دقیقه منقضی می‌شود. اگر برنامه هنوز از SDK استفاده نمی‌کند، این دستور در زیر کد اعلام می‌کند که پس از تأیید شما آن را نصب و متصل خواهد کرد.
2. کد را در آن صفحه وارد کنید. اگر هنوز حساب ندارید ابتدا ثبت‌نام کنید و اگر خارج شده‌اید وارد شوید. در هر دو حالت، پس از آن به صفحهٔ کد بازمی‌گردید.
3. درخواست را بررسی کنید: در این صفحه، نام میزبان دستگاه و نام پکیج را که دستور ارسال کرده است می‌بینید. سپس محل ذخیرهٔ کلید را انتخاب کنید. پیشنهاد پیش‌فرض، جدیدترین پروژهٔ شما و برنامه‌ای هم‌نام پکیج شما در آن پروژه است. اگر چنین برنامه‌ای وجود نداشته باشد، یک برنامهٔ جدید پیشنهاد می‌شود. می‌توانید هر دو را تغییر دهید، از جمله به یک پروژهٔ جدید.
4. تأیید کنید. داشبورد یک کلید API جدید برای آن برنامه صادر می‌کند و دستور آن را در پروژه می‌نویسد.

در هر پروژه، دستور حداکثر سه فایل را تغییر می‌دهد:

- **`.env`** مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را درون تک‌نقل‌قول دریافت می‌کند، جفت قبلی را جایگزین می‌کند و سایر خطوط را دست‌نخورده می‌گذارد. یک فایل `.env` جدید به‌گونه‌ای ساخته می‌شود که تنها برای خود شما قابل خواندن باشد. نقل‌قول‌ها عمدی هستند: یک کلید یا Secret می‌تواند شامل `$` و `&` باشد که `dotenv-expand` (یا `ConfigModule` با `expandVariables`) آن‌ها را بازنویسی می‌کرد و یک Shell هنگام Source کردن فایل روی آن‌ها متوقف می‌شد.
- **`.gitignore`** ورودی `.env` را دریافت می‌کند، مگر اینکه این فایل از پیش نادیده گرفته شده باشد (همان‌طور که در پروژهٔ ساخته‌شده با `nest new` هست).
- **`package.json`**: تمام Scriptهایی که دستور آن‌ها با `nest start` شروع می‌شود، `--env-file .env` را می‌گیرند: `start`، `start:dev` و `start:debug` در پروژهٔ ساخته‌شده با `nest new` و همچنین Scriptهای اختصاصی هر برنامه در یک Monorepo. Scriptهایی که از پیش یک فایل env ارسال می‌کنند دست‌نخورده می‌مانند و `start:prod` (`node dist/main`) نیز همین‌طور. هر یک از Scriptهای `start` یا `start:dev` که برنامه را به روش دیگری اجرا کنند نیز دست‌نخورده می‌مانند، اما دستور نام آن را اعلام می‌کند تا خودتان `.env` را در آنجا بارگذاری کنید (برای مثال با `node --env-file=.env`).

در برنامه‌ای که هنوز از SDK استفاده نمی‌کند (هیچ فایل منبعی `@nestjs/observe` را Import نکرده باشد)، دستور SDK را نیز به همان روش `nest new` راه‌اندازی می‌کند:

- **SDK** با همان نسخهٔ خود دستور نصب می‌شود (`@nestjs/observe@^0.3.16` از نسخهٔ 0.3.16). دستور از مدیر پکیجی استفاده می‌کند که Lockfile پروژه متعلق به آن است (pnpm، Yarn، Bun یا npm) و تا ریشهٔ مخزن بالا می‌رود تا یک پکیج درون Workspace بتواند Lockfile ریشه را پیدا کند. اگر Lockfile پیدا نشود، دستور از مقدار Field `packageManager` در `package.json` استفاده می‌کند و اگر این Field هم وجود نداشته باشد، از npm استفاده می‌کند. نسخهٔ `@nestjs/observe` نصب‌شده اما قدیمی‌تر از دستور نیز به همین روش ارتقا می‌یابد. در آن حالت `npx @nestjs/observe@latest link` را اجرا کنید، زیرا `npx` ساده نسخهٔ نصب‌شده در پروژه را اجرا می‌کند.
- **Root Module** همان Module است که `main.ts` به `NestFactory.create()` می‌دهد. دستور با دنبال کردن Import آن، فایل مربوط را پیدا می‌کند، فراخوانی `createObserveModule()` را به آن می‌افزاید و `ObserveModule.forRoot()` را در ابتدای آرایهٔ `imports` قرار می‌دهد. گزینه‌ها جفت کلید را از `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` می‌خوانند و `serviceId` را برابر نام برنامهٔ تأییدشدهٔ شما با حروف کوچک، تبدیل فاصله به خط تیره و حذف سایر نشانه‌گذاری‌ها قرار می‌دهند (`Cats API` به `cats-api` تبدیل می‌شود).
- **`main.ts`** گزینهٔ `instrument: ObserveInstrument` را درون شیء گزینه‌های `NestFactory.create()`، یا در صورت نبودن، به‌عنوان یک آرگومان گزینهٔ جدید ارسال می‌کند.

ویرایش‌ها از سبک نقل‌قول، نقطه‌ویرگول و تورفتگی هر فایل پیروی می‌کنند و یا هر دو فایل تغییر می‌کنند یا هیچ‌کدام. دستور نام آن‌ها را فهرست می‌کند تا بتوانید با `git diff` بررسی‌شان کنید.

در برخی پروژه‌ها، دستور پیکربندی دستی کد را به شما می‌سپارد و دلیلش را چاپ می‌کند؛ بخش [شروع سریع](#شروع-سریع) ویرایش‌های لازم را نشان می‌دهد. این کار را در یک Workspace با چند برنامه (کلید متعلق به یکی از آن‌هاست)، در یک پروژهٔ JavaScript و هر جا که نتواند کد را با اطمینان ویرایش کند انجام می‌دهد؛ برای مثال هنگامی که `main.ts`، Root Module را از طریق Path Alias به‌جای مسیر نسبی Import کرده باشد، وقتی `imports` یک آرایهٔ ساده نباشد یا وقتی گزینهٔ `instrument` از پیش ارسال شده باشد. اگر نصب شکست بخورد، دستور فرمان نصب را چاپ می‌کند تا خودتان اجرا کنید و پیکربندی کد را نیز به عهدهٔ شما می‌گذارد.

اگر لازم باشد دستور SDK را در پروژه نصب کند، پیش از درخواست کد بررسی می‌کند که پروژه `@nestjs/core` را داشته باشد و نسخهٔ NestJS آن از 11 قدیمی‌تر نباشد. اگر هر یک از این دو شرط برقرار نباشد، دستور پروژه را نمی‌پذیرد.

تا زمان رسیدن کلید هیچ چیزی نوشته نمی‌شود؛ بنابراین یک اتصال ردشده، منقضی‌شده یا قطع‌شده پروژه را بدون تغییر رها می‌کند.

> warning **هشدار** فقط در صورتی کد را تأیید کنید که خودتان فرایند اتصال را آغاز کرده باشید و کد دقیقاً با کد نمایش‌داده‌شده در Terminal شما یکسان باشد. کد به‌جای قرار گرفتن در URL به‌صورت دستی وارد می‌شود تا هیچ‌کس نتواند لینکی برایتان بفرستد که کلیدی را برای خودش تأیید کند.

کلید مانند هر کلید دیگری در صفحهٔ **API Keys** پروژه با نام `CLI` و زمان صدور ظاهر می‌شود و پس از یک سال منقضی می‌شود؛ برای کلید جدید دستور را دوباره اجرا کنید. فایل `.env` روی دستگاهی می‌ماند که دستور را اجرا کرده؛ بنابراین هر هم‌تیمی (یا هر دستگاه اضافه) نیز `npx @nestjs/observe link` را اجرا می‌کند و کلید اختصاصی خودش را برای همان برنامه دریافت می‌کند.

##### خواندن جفت کلید از محیط

هنگامی که `appKey` یا `appSecret` تنظیم نشده یا خالی باشد، یا همچنان Placeholder تولیدشده توسط `nest new` (`'YOUR_APP_KEY'` و `'YOUR_APP_SECRET'`) را داشته باشد، `ObserveModule` به‌جای آن مقادیر `OBSERVE_APP_KEY` یا `OBSERVE_APP_SECRET` را از محیط می‌خواند. همین ویژگی باعث می‌شود پروژه‌ای که با Observe ساخته شده به‌محض متصل شدن، بدون هیچ تغییری در `AppModule`، گزارش‌دهی را شروع کند. مقداری که خودتان ارسال کنید همیشه اولویت دارد و همین رفتار جایگزین برای گزینه‌های Resolve شده توسط `forRootAsync()` نیز اعمال می‌شود.

این متغیرها هنگام Resolve شدن گزینه‌ها (برای `forRoot()`، هنگام Import شدن فایل `AppModule`) خوانده می‌شوند؛ بنابراین در آن لحظه باید از پیش در `process.env` موجود باشند. Flag `--env-file` آن‌ها را پیش از اجرای هر Module بارگذاری می‌کند.

در محیط Production، به‌جای ارسال `.env`، مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در محیط (تنظیمات Secretها یا Environment Variableهای پلتفرم خود) قرار دهید. پروژه‌ای که با `nest new` ساخته شده برای `start:prod` دستور `node dist/main` را اجرا می‌کند که به هر حال `.env` را بارگذاری نمی‌کند، و `nest start` یک `--env-file` ناموجود را نادیده می‌گیرد تا یک Clone تازه یا اجرای CI بدون `.env` همچنان بالا بیاید. از صفحهٔ **API Keys** پروژه یک کلید مجزا به Production بدهید تا لغو کردن کلید توسعه هرگز گزارش‌دهی Production را متوقف نکند.

> info **نکته** دستور `link` و خواندن جایگزین از محیط به `@nestjs/observe` نسخهٔ 0.3.15 یا بالاتر نیاز دارند. نصب و اتصال SDK در برنامه‌ای که هنوز از آن استفاده نمی‌کند به نسخهٔ 0.3.16 یا بالاتر نیاز دارد.

##### خاموش کردن SDK خارج از Production

برای جلوگیری از گزارش‌دهی یک محیط (توسعهٔ محلی یا اجرای CI)، `ObserveModule` را همچنان Import شده نگه دارید و آن را با `enabled` خاموش کنید، به‌جای ارسال Credentialهای جعلی که فرستاده و رد می‌شوند:

```typescript
ObserveModule.forRoot({
  enabled: process.env.NODE_ENV === 'production',
  appKey: process.env.OBSERVE_APP_KEY ?? '',
  appSecret: process.env.OBSERVE_APP_SECRET ?? '',
  serviceId: 'cats-app',
});
```

تنظیم `enabled: false` هیچ چیزی ثبت و ارسال نمی‌کند (نه Trace، نه Metricهای Runtime و نه Log، و هیچ درخواستی به هیچ Collector) و نیازی به Credential ندارد. Module سر جای خود می‌ماند؛ بنابراین `TracerService` همچنان قابل تزریق است و فراخوانی آن بی‌ضرر است. تنظیم نکردن Credentialها نیز چیزی ارسال نمی‌کند، اما در هر راه‌اندازی هشدار Log می‌کند، زیرا در Production معمولاً به این معناست که Environment Variableها به Process نرسیده‌اند. گزینهٔ `enabled` به `@nestjs/observe` نسخهٔ 0.3.13 یا بالاتر نیاز دارد.

##### پیکربندی ناهمزمان

هنگامی که Credentialها به‌جای `process.env` مستقیماً از یک Provider پیکربندی می‌آیند، از `forRootAsync()` استفاده کنید. این متد همان ساختارهای `useFactory`/`inject`، `useClass` و `useExisting` سایر Dynamic Moduleهای Nest (یک کلاس با پیاده‌سازی `ObserveOptionsFactory` و متد `createObserveOptions()`) به‌علاوهٔ `extraProviders` و `global` را می‌پذیرد:

```typescript
@@filename(app.module)
ObserveModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    appKey: config.getOrThrow('OBSERVE_APP_KEY'),
    appSecret: config.getOrThrow('OBSERVE_APP_SECRET'),
    serviceId: config.get('SERVICE_ID', 'cats-app'),
    serviceVersion: config.get('GIT_SHA'),
  }),
});
```

##### Endpoint مربوط به Collector

```typescript
ObserveModule.forRoot({
  // ...
  endpoint: 'https://observe-api.nestjs.com',
});
```

گزینهٔ `endpoint` (پیش‌فرض `'https://observe-api.nestjs.com'`) نشانی پایهٔ Collector است. Telemetry و Profileها از آن به‌طور مشترک استفاده می‌کنند، بنابراین هرگز نمی‌توانند به دو مقصد متفاوت اشاره کنند. برای بازنویسی آن بدون تغییر پیکربندی، Environment Variable `OBSERVE_ENDPOINT` را تنظیم کنید. NestJS Observe یک Hosted Service است و `observe-api.nestjs.com` تنها Collector آن است؛ این Endpoint را زمانی تغییر دهید که ترافیک شما باید از یک Forwarding Proxy عبور کند یا بخواهید محیط Test را به یک Stub پذیرندهٔ Batchها متصل کنید.

##### اشکال‌زدایی خود SDK

```typescript
ObserveModule.forRoot({
  // ...
  debug: true,
});
```

گزینهٔ `debug` (پیش‌فرض `false`) اطلاعات تشخیصی اضافه‌ای از SDK در کنسول Log می‌کند. هنگام راه‌اندازی Instrumentation از آن استفاده کنید و در محیط Production خاموشش کنید.

##### خاموش شدن

هنگامی که برنامه بسته می‌شود (`app.close()`، یا `SIGTERM` پس از فراخوانی `app.enableShutdownHooks()`)، SDK پیش از توقف هر آنچه را هنوز در اختیار دارد ارسال می‌کند: Requestها و Jobهایی که پس از آخرین Batch تمام شده‌اند، خطاهای آن‌ها، خطوط Log ذخیره‌شده در Buffer پیش از شروع خاموش شدن و یک نمونهٔ پایانی Runtime. حداکثر به مدت `shutdownFlushTimeout` (پیش‌فرض `2000` میلی‌ثانیه) منتظر Collector می‌ماند و سپس اجازهٔ خروج برنامه را می‌دهد؛ مقدار `0` ارسال پایانی را رد می‌کند.

دو عامل تعیین می‌کنند چه چیزهایی ارسال می‌شوند:

- **Signalها.** Nest تنها در صورتی Shutdown Hookها را روی `SIGTERM` اجرا می‌کند که برنامه هنگام Bootstrap، `app.enableShutdownHooks()` را فراخوانی کرده باشد. بدون آن، یک Deploy یا کاهش مقیاس Process را بلافاصله پایان می‌دهد و چند ثانیهٔ آخر Telemetry از دست می‌رود.
- **ترتیب Moduleها.** Moduleهای سراسری به ترتیب معکوس Import خاموش می‌شوند. Jobهایی که هنگام خاموش شدن هنوز در حال اجرا هستند تنها زمانی گزارش می‌شوند که `ObserveModule` در `imports` مربوط به Root Module شما پیش از `BullModule` و پیش از هر Module ثبت‌کنندهٔ Queue آمده باشد.

در مجموعه‌های Test که برنامه را با Credentialهای واقعی بالا می‌آورند، `shutdownFlushTimeout: 0` را تنظیم کنید تا هر `app.close()`، Requestهای آن Test را به پروژهٔ شما نفرستد یا منتظر Collector خارج از دسترس محیط Test نماند. ارسال پایانی به `@nestjs/observe` نسخهٔ 0.3.10 یا بالاتر نیاز دارد.

#### Instrumentation خودکار

تمام موارد این بخش بدون هیچ کدی از سوی شما ثبت می‌شوند؛ نصب SDK کافی است. گزینه‌ها تنها دامنهٔ آن را محدود یا آن را خاموش می‌کنند.

##### Queryهای پایگاه‌داده و HTTP خروجی

از `@nestjs/observe` نسخهٔ 0.3.0 به بعد، Queryهای پایگاه‌داده و Requestهای خروجی بدون نیاز به پیکربندی به‌صورت Span و تودرتو زیر متد فراخوانی‌کننده ظاهر می‌شوند. یک فراخوانی کند Repository نشان می‌دهد دقیقاً منتظر _کدام_ دستور بوده است.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/sql.webp" alt="یک Query بازشده در Waterfall" /></figure>

پایگاه‌داده‌ها به‌جای سطح ORM در سطح Driver Instrument می‌شوند: `pg`، `mysql2`، `mssql` و `mongodb` در صورت وابستگی برنامه به آن‌ها تشخیص داده می‌شوند، که TypeORM، MikroORM، Drizzle، Mongoose، Knex، Sequelize و Driver Adapterهای Prisma را بدون نام بردن از هیچ‌یک پوشش می‌دهد. SQL Server استثنا است: `mssql` همان چیزی است که TypeORM و SQL Server Adapter در Prisma روی آن اجرا می‌شوند، اما Knex، Sequelize و MikroORM مستقیماً از طریق `tedious` با SQL Server ارتباط می‌گیرند که هنوز پوشش داده نشده است (همان‌طور که `mssql/msnodesqlv8` نیز پوشش داده نشده). ORMهایی که نسخهٔ تودرتوی اختصاصی خودشان از یک Driver را همراه دارند (مانند MikroORM و Mongoose هنگام ناسازگاری نسخه‌ها) نیز پوشش داده می‌شوند. کارهای داخلی خود Driver (Handshake اتصال، Authentication، Pingها) ثبت نمی‌شوند. هر Query Span با فعل و نام جدول خود (`SELECT users`) برچسب‌گذاری می‌شود و دستور را در حالی حمل می‌کند که **تمام Literalها حذف شده‌اند**: رشته‌ها، اعداد، فهرست‌های `IN (...)` و Commentها پیش از خروج Span از Process جایگزین می‌شوند و پارامترهای Bound شده اصلاً خوانده نمی‌شوند. Queryهای تکراری زیر یک والد در یک گره واحد با تعداد ادغام می‌شوند؛ بنابراین یک N+1 به‌جای 47 ردیف به‌صورت `SELECT order_items ×47` خوانده می‌شود.

سایر Clientها (از جمله Redis و Kafka) در سطح کتابخانه Instrument نمی‌شوند. با این حال، یک برنامهٔ Nest تقریباً همیشه آن‌ها را به‌عنوان Provider ثبت می‌کند (یک Client `ioredis` از یک Factory، یک `ClientKafka` از `ClientsModule`) و SDK فراخوانی متد‌های تمام Providerها را ثبت می‌کند: هر فراخوانی روی Client یک Span زیر متد فراخوانی‌کننده است و فراخوانی بازگردانندهٔ Promise (مانند دستورات `ioredis`) تا زمان به نتیجه رسیدن زمان‌سنجی می‌شود. Client ساخته‌شده و فراخوانی‌شده خارج از Dependency Injection ثبت نمی‌شود.

HTTP خروجی از کانال‌های Diagnostics خود Node خوانده می‌شود؛ بنابراین `fetch`، `undici` و تمام ابزارهای ساخته‌شده روی `node:http` (axios، got و بیشتر SDKها) بدون هیچ Patch کردنی پوشش داده می‌شوند. Span با `GET api.example.com` برچسب‌گذاری می‌شود و URL را با پوشاندن پارامترهای حساس Query حمل می‌کند. SDK همچنین Trace ID فعلی را به‌عنوان `x-request-id` می‌فرستد که [Tracing از HTTP به HTTP](/observability/distributed-tracing#http-to-http) را خودکار می‌کند. با روشن بودن گزینهٔ [`openTelemetry`](/observability/opentelemetry#opentelemetry)، یک `traceparent` استاندارد W3C نیز می‌فرستد: `http.traceContext: false` آن Header را خاموش نگه می‌دارد و `propagateTraceId` تعیین می‌کند هر دو Header به کجا ارسال شوند.

```typescript
ObserveModule.forRoot({
  // ...
  outgoing: {
    database: true,
    http: {
      ignore: (url) => url.startsWith('https://internal-metrics.'),
      // Only forward the trace id to your own services
      propagateTraceId: (url) => url.includes('.svc.cluster.local'),
    },
  },
});
```

برای خاموش کردن کل این بخش `outgoing: false` یا به‌صورت مجزا `database: false` / `http: false` را تنظیم کنید.

> info **نکته** برای این Spanها **هزینه‌ای دریافت نمی‌شود**. آن‌ها جزئیات Span متدی را نشان می‌دهند که پیش‌تر ارسال کرده‌اید؛ بنابراین جزو Observability Eventها یا سقف نرخ شما به حساب نمی‌آیند. یک Request با ده Query همان هزینهٔ قبل را دارد.

##### فراخوانی‌های Model

از `@nestjs/observe` نسخهٔ 0.3.20 به بعد، یک `fetch` به ارائه‌دهندهٔ Model مصرف آن فراخوانی را نیز روی Span خروجی ثبت می‌کند: نام Model، تعداد Tokenهای ورودی، خروجی و ورودی Cache شده که پاسخ ارائه‌دهنده اعلام می‌کند، و برای یک Stream، زمان رسیدن به نخستین Event. ارائه‌دهندگان OpenAI، Azure OpenAI، Anthropic، Google Gemini و Vertex AI، Amazon Bedrock، Mistral، Groq، OpenRouter، Together AI، DeepSeek، xAI، Cohere و Perplexity بر اساس میزبان شناسایی می‌شوند؛ بنابراین SDKهای رسمی، Vercel AI SDK و LangChain همگی بدون نام بردن پوشش داده می‌شوند.

- **خواندن هم‌زمان با عبور پاسخ.** SDK پاسخ را با همان سرعت کد شما (از جمله Streamها) می‌خواند و بدون تغییر تحویل می‌دهد. Stream لغوشده توسط کد شما در سمت ارائه‌دهنده نیز لغو می‌شود.
- **Promptها و Completionها هرگز ارسال نمی‌شوند.** تنها نام Model و تعداد Tokenها از Process خارج می‌شوند.
- **تنها `fetch`.** فراخوانی انجام‌شده از طریق `node:http` (axios یا Client پیش‌فرض AWS SDK برای Bedrock) همان Span خروجی معمولی را بدون Model یا Tokenها نگه می‌دارد.

یک Gateway پیش روی ارائه‌دهندگان (LiteLLM، Portkey یا Proxy خودتان) یا یک Model از نوع Self-Hosted با API سازگار با OpenAI بر اساس میزبان اضافه می‌شود و فراخوانی‌های آن با ارائه‌دهندهٔ `custom` برچسب‌گذاری می‌شوند. تنظیم `outgoing: {{ '{' }} llm: false {{ '}' }}` خواندن فراخوانی‌های Model را متوقف می‌کند و Spanهای سادهٔ آن‌ها را نگه می‌دارد:

```typescript
ObserveModule.forRoot({
  // ...
  outgoing: {
    llm: { hosts: ['llm-gateway.internal:4000'] },
  },
});
```

یک [قاعدهٔ Production](/observability/production-rules) می‌تواند تعداد فراخوانی‌های Model یک Request را محدود کند.

##### Gatewayهای WebSocket

پیام‌های پردازش‌شده توسط `@SubscribeMessage()` به‌صورت Request با پروتکل `ws` و شناسهٔ Operation به شکل `GatewayClass:pattern` روی هر Platform Adapter گزارش می‌شوند. بلوک گزینهٔ `ws` همان Hookهای `ignore`، `tags`، `setAttributes` و `getUserId` سایر Transportها را می‌پذیرد و هر کدام `{{ '{' }} gateway, pattern, client, data {{ '}' }}` را دریافت می‌کنند. اتصال‌ها و قطع اتصال‌ها Operation نیستند و گزارش نمی‌شوند.

##### Queueها

هر دو پکیج `@nestjs/bullmq` و `@nestjs/bull` اصلی Instrument می‌شوند: هر اجرای Processor به‌صورت یک Job همراه با زمان انتظار در Queue، شمارهٔ تلاش و نتیجه گزارش می‌شود. یک Job اضافه‌شده از درون یک Operation در حال Trace، Trace ID آن Operation را به ارث می‌برد؛ بخش [Distributed Tracing](/observability/distributed-tracing#distributed-tracing) را ببینید.

##### Metricهای Runtime و Profiling

```typescript
ObserveModule.forRoot({
  // ...
  runtimeMetrics: true,
  runtimeMetricsInterval: 60000,
});
```

گزینهٔ `runtimeMetrics` (پیش‌فرض `true`) حافظه، CPU، Garbage Collection و Latency مربوط به Event Loop را در یک بازه (`runtimeMetricsInterval`، پیش‌فرض `60000` میلی‌ثانیه) نمونه‌برداری می‌کند و به **Profiler** می‌دهد. همین نمونه‌ها به‌عنوان ضربان برنامه نیز عمل می‌کنند: یک Alert از نوع **Telemetry silence** هنگام قطع رسیدن آن‌ها فعال می‌شود که پایش سبک Uptime بدون Probe خارجی را در اختیار شما می‌گذارد.

#### خطاها و Requestهای ناموفق

خطایی که از یک Controller، Resolver یا Job به بیرون منتشر شود به‌صورت خودکار ضبط می‌شود. این گزینه‌ها تعیین می‌کنند چه چیزهایی همراه آن بیایند: کد منبع اطراف Frame خطادار و Headerها و Body مربوط به Request ناموفق.

##### بافت کد منبع خطا

خطاهایی که از یک Controller، Resolver، Job یا Span به بیرون منتشر می‌شوند به‌صورت خودکار ضبط می‌شوند. هنگامی که `sourceContext` فعال باشد (پیش‌فرض)، SDK خطوط کد منبع اطراف هر Stack Frame درون‌برنامه‌ای یک خطای ضبط‌شده را نیز می‌خواند و ضمیمه می‌کند. این کار به داشبورد اجازه می‌دهد کد خطادار را در کنار Stack Trace نمایش دهد، حتی برای خطایی در Production روی Buildهایی که در اختیار ندارید.

```typescript
@@filename(app.module)
export const { ObserveModule, ObserveInstrument } = createObserveModule({
  sourceContext: {
    linesOfContext: 5,
    maxFrames: 5,
    sourceMaps: false,
  },
});
```

این گزینه متعلق به `createObserveModule()` است، نه `forRoot()`. برای غیرفعال کردن آن `sourceContext: false` تنظیم کنید یا شیئی برای تنظیم پیش‌فرض‌ها ارسال کنید:

| گزینه            | نوع       | پیش‌فرض | توضیح                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `linesOfContext` | `number`  | `5`     | تعداد خطوط خوانده‌شده در هر دو طرف خط مربوط به Frame.                                                                                                                                                                                                                                                                                                                        |
| `maxFrames`      | `number`  | `5`     | تعداد Frameهای درون‌برنامه‌ای از بالای Stack که کد منبع به آن‌ها ضمیمه می‌شود. اندازهٔ Payload را در Stackهای عمیق محدود می‌کند.                                                                                                                                                                                                                                            |
| `sourceMaps`     | `boolean` | `false` | پیش از خواندن کد منبع، با استفاده از Source Mapها موقعیت اصلی Frameهای کد Compile شده را پیدا می‌کند. تنها زمانی لازم است که Process خروجی Compile شده را _بدون_ پشتیبانی Source Map خود Node (`--enable-source-maps` یا `process.setSourceMapsEnabled(true)`) اجرا کند؛ با روشن بودن آن، Frameها از پیش موقعیت اصلی را دارند و این گزینه اضافه است. برای هر فایل Compile شده، فقط بار اول لازم است Map تجزیه شود و نتیجه پس از آن Cache می‌شود. |

> warning **هشدار** فعال کردن این گزینه بخش‌هایی از کد منبع برنامهٔ شما (معمولاً چند خط اطراف خطا) را به داشبورد ارسال کرده و در کنار خطا ذخیره می‌کند. Frameهای درون `node_modules` و بخش‌های داخلی Node هرگز خوانده نمی‌شوند و تنها کد منبع برنامه خوانده می‌شود. اگر ارسال هر بخشی از کد منبع برای پروژهٔ شما قابل‌قبول نیست، آن را خاموش کنید.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/error-with-source.webp" alt="کارت خطا همراه با بافت کد منبع" /></figure>

##### ضبط Requestهای ناموفق و کند

هنگامی که یک HTTP Request **شکست می‌خورد**، SDK فقط Headerهای مشخص‌شده در فهرست مجاز کوچک و ثابتی را همراه آن ثبت می‌کند: `user-agent`، `content-type`، `content-length`، `accept`، `host`، `origin` و `referer`. هیچ‌یک از این‌ها فراخوانی‌کننده را احراز هویت یا شناسایی نمی‌کنند. اگر `slowerThanMs` را تنظیم کنید، Requestهایی که دست‌کم آن‌قدر طول کشیده‌اند نیز به همین شکل ضبط می‌شوند، چه شکست خورده باشند چه نه. برای Requestهای عادی هیچ‌یک از این داده‌ها ثبت نمی‌شود. ثبت Body مربوط به Request به‌صورت پیش‌فرض **غیرفعال** است. در صورت نیاز، آن را صریحاً فعال کنید:

```typescript
ObserveModule.forRoot({
  // ...
  http: {
    capture: {
      headers: ['user-agent', 'x-tenant-id'],
      body: { maxBytes: 4096 }, // default 2048, at most 16384
      slowerThanMs: 2000,
    },
  },
});
```

تمام داده‌های ضبط‌شده پیش از خروج از Process از [`redaction`](/observability/sdk#logs) عبور می‌کنند: کلیدهای حساس (`password`، `token`، `authorization` و ...) بر اساس نام درون Body پوشانده می‌شوند و اگر نام یک Header حساس را در فهرست وارد کنید، به‌جای مقدار آن `[REDACTED]` ثبت می‌شود. با تنظیم `capture: false` هیچ‌یک از این داده‌ها ثبت نمی‌شود. داده‌های ضبط‌شده در صفحهٔ جزئیات Request به‌صورت کارت **Request** نشان داده می‌شوند.

#### Logها و همبستگی Trace

هر اجرا یک Trace ID دریافت می‌کند. این گزینه‌ها تعیین می‌کنند خطوط Log شما چگونه به آن مرتبط شوند: ارسال به داشبورد، یا تنها درج شناسه روی آن‌ها تا سامانهٔ Log خودتان بتواند به Trace لینک دهد.

##### Logها

```typescript
ObserveModule.forRoot({
  // ...
  forwardLogs: true,
  redaction: {
    enabled: true,
    keys: ['internalToken'],
    patterns: [/acct_[a-z0-9]{16}/gi],
  },
});
```

گزینهٔ `forwardLogs` (پیش‌فرض `false`) خطوط Log برنامهٔ شما (هر چیزی که از طریق `Logger` خود Nest نوشته شده) را همراه با همبستگی به Trace فعال در لحظهٔ نوشتن هر خط، به داشبورد ارسال می‌کند. در صفحهٔ یک اجرا، هر خط روی محور زمانی Trace کنار Span در حال اجرا هنگام نوشته شدن آن قرار می‌گیرد. ارسال Logها در پلن Pro و بالاتر در دسترس است.

ارسال Logها آن‌ها را به زیرساختی منتقل می‌کند که تحت کنترل شما نیست؛ بنابراین Redaction به‌صورت پیش‌فرض روشن است. همین Redaction پیام و Stack هر خطای ضبط‌شده و هر دادهٔ ضبط‌شده از Request را نیز، صرف‌نظر از روشن یا خاموش بودن `forwardLogs`، پاک‌سازی می‌کند:

| Field در `redaction` | نوع        | پیش‌فرض        | توضیح                                                                                                                                                                                                                                                                   |
| -------------------- | ---------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`            | `boolean`  | `true`         | آیا اصلاً پاک‌سازی انجام شود یا نه.                                                                                                                                                                                                                                     |
| `useDefaultPatterns` | `boolean`  | `true`         | الگوهای داخلی را اعمال می‌کند: Bearer Tokenها، JWTها، شناسه‌های کلید AWS، کلیدهای خصوصی PEM، رمزهای عبور در URLها (`scheme://user:password@host`)، Secretهای `key=value` و شمارهٔ کارت‌های معتبر بر اساس Luhn. تنها زمانی غیرفعال کنید که کل آن‌ها را با `patterns` خودتان جایگزین می‌کنید؛ هیچ حالت پشتیبانی‌شده‌ای برای ارسال Log بدون Redaction وجود ندارد. |
| `patterns`           | `RegExp[]` | -              | الگوهای اضافه برای پوشاندن Secretهایی با ساختار اختصاصی پروژهٔ شما (پیشوندهای Token داخلی، شناسه‌های مشتری). همیشه به‌صورت Global اعمال می‌شوند تا تطبیق به نخستین رخداد در یک خط محدود نشود.                                                                             |
| `keys`               | `string[]` | -              | کلیدهایی که به فهرست داخلی اضافه می‌شوند و مقادیرشان به‌طور کامل پوشانده می‌شود (در Attributeهای Log، Headerها و Bodyهای ضبط‌شده و Query Stringهای URL). بدون حساسیت به بزرگی/کوچکی حروف و با نادیده گرفتن `-`/`_` مقایسه می‌شوند؛ بنابراین `apiKey`، `api_key` و `API-KEY` یک ورودی واحد هستند. |
| `replacement`        | `string`   | `'[REDACTED]'` | متنی که جایگزین هر مورد منطبق می‌شود.                                                                                                                                                                                                                                   |

> info **نکته** حتی با خاموش بودن `forwardLogs`، SDK، `ConsoleLogger` را طوری گسترش می‌دهد که هر خط نوشته‌شده درون یک اجرای در حال Trace، شناسهٔ Trace آن را حمل کند (`attachTraceIdToLogs`، بخش [همبستگی Trace](#همبستگی-trace) را ببینید). این کار به شما اجازه می‌دهد سامانهٔ تجمیع Log خودتان را بدون ارسال محتوای Log به جای دیگری با Traceهای داشبورد همبسته کنید.

##### همبستگی Trace

این موارد نیز گزینه‌های `createObserveModule()` هستند و تعیین می‌کنند Requestها چگونه Trace ID بگیرند و آن شناسه چگونه در Logهای خودتان ظاهر شود:

```typescript
@@filename(app.module)
import { randomUUID } from 'node:crypto';

export const { ObserveModule, ObserveInstrument } = createObserveModule({
  traceIdKey: 'traceId',
  traceIdGenerator: (req: any) => req.headers['x-request-id'] ?? randomUUID(),
  attachTraceIdToLogs: true,
});
```

| گزینه                 | نوع                        | پیش‌فرض                                                                                       | توضیح                                                                                                                               |
| --------------------- | -------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `traceIdKey`          | `string`                   | `'traceId'`                                                                                   | کلیدی که Trace ID زیر آن در Request Context ذخیره می‌شود تا بعداً از طریق `TracerService` بازیابی شود.                             |
| `traceIdGenerator`    | `(req: unknown) => string` | در صورت وجود، `x-request-id` معتبر (Header در HTTP یا Metadata در Packet مربوط به Microservice) را می‌پذیرد و در غیر این صورت UUID v7 می‌سازد | Trace ID را به‌ازای هر Request تولید می‌کند. برای HTTP با شیء Request و برای سایر پروتکل‌ها با Transport Context فراخوانی می‌شود.   |
| `attachTraceIdToLogs` | `boolean`                  | `true`                                                                                        | `ConsoleLogger` را برای افزودن Trace ID به پیام‌های Log گسترش می‌دهد تا Logها حتی بدون `forwardLogs` با Traceها همبسته شوند. در قالب متنی پیش‌فرض، شناسه پس از پیام در انتهای خط می‌آید (`   Trace ID: <id>`)؛ با [JSON Logging](/application/logger#json-logging) به‌صورت یک Field `traceId` است. خطوط نوشته‌شده خارج از یک اجرای در حال Trace تغییری نمی‌کنند. |

ازآنجاکه Generator پیش‌فرض یک `x-request-id` ورودی را می‌پذیرد، زنجیره‌ای از HTTP Serviceها بدون هیچ پیکربندی اضافه‌ای از پیش یک Trace مشترک دارند. Serviceهای Instrument شده با OpenTelemetry به‌جای آن Trace را در `traceparent` منتقل می‌کنند که گزینهٔ `openTelemetry` در `forRoot()` آن را می‌خواند و می‌فرستد؛ بخش [اجرا در کنار OpenTelemetry](/observability/opentelemetry#اجرا-در-کنار-opentelemetry) را ببینید. همین موضوع برای Microservice Transportها نیز صادق است: TCP و Redis در `@nestjs/microservices` نسخهٔ 12.0.4 یا بالاتر و NATS، Kafka، RabbitMQ، MQTT 5 و gRPC در نسخهٔ 12.3.3 یا بالاتر. انتشار در نسخه‌های قدیمی‌تر و GraphQL چند خط کد می‌خواهد؛ بخش [Distributed Tracing](/observability/distributed-tracing) را ببینید.

#### شکل‌دهی به آنچه ثبت می‌شود

این گزینه‌ها داده‌های ثبت‌شده توسط SDK را غنی می‌کنند (Request برای چه کسی بوده و دربارهٔ چه چیزی بوده) و مواردی را که نیاز ندارید کنار می‌گذارند.

##### مرتبط کردن کاربران با Telemetry

گزینهٔ `getUserId`، Request ورودی را می‌خواند و هر شناسه‌ای را که سامانهٔ شما برای یک شخص استفاده می‌کند (شناسهٔ کاربر، شناسهٔ حساب یا شناسهٔ در سطح Tenant) برمی‌گرداند. یک بار تنظیم کنید تا نمای **Users** به‌صورت خودکار پر شود:

```typescript
ObserveModule.forRoot({
  // ...
  http: {
    getUserId: (req) => req.user?.id ?? 'anonymous',
  },
});
```

همین گزینه روی `rpc` (دریافت‌کنندهٔ شناسهٔ Transport و `BaseRpcContext`)، `grpc` (دریافت‌کنندهٔ شیء فراخوانی)، `graphql` (دریافت‌کنندهٔ GraphQL Context برای Operationهای بدون HTTP Request دربرگیرنده) و `ws` (دریافت‌کنندهٔ پیام Gateway) نیز وجود دارد و هر کدام به‌جای HTTP Request Context اختصاصی Transport خود را می‌خوانند. گزارش شناسهٔ کاربر اختیاری است: ترافیک بدون آن همچنان همه‌جا به‌جز نماهای به‌ازای هر کاربر دیده می‌شود. داشبورد این شناسه را به‌عنوان یک رشتهٔ غیرشفاف در نظر می‌گیرد و هرگز تلاش نمی‌کند آن را به نام یا ایمیل تبدیل کند؛ بنابراین یک شناسهٔ داخلی غیرشفاف را به هر دادهٔ شناسایی‌کنندهٔ شخصی ترجیح دهید.

##### Tagها و Attributeهای سفارشی

بخش‌های `http`، `rpc`، `grpc`، `graphql` و `jobs` هر کدام همین دو گزینه را برای پیوست دادن داده‌های خودتان به هر Request تحت پوشش می‌پذیرند:

| گزینه           | نحوهٔ اعمال                                                        | توضیح                                                                                                   |
| --------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `tags`          | همان `Record<string, string>` ایستا روی تمام Requestها             | به Observe ارسال می‌شود. برای ثابت‌هایی که در هر فراخوانی تغییر نمی‌کنند، مانند `project`، `env`، `region`. |
| `setAttributes` | تابعی که از Request/فراخوانی/Job جفت‌های کلید-مقدار برمی‌گرداند    | در برنامهٔ شما می‌ماند. برای Context هر فراخوانی که کدتان بعداً می‌خواند، مانند شناسهٔ Tenant یا Feature Flag. |

```typescript
ObserveModule.forRoot({
  // ...
  http: {
    tags: { project: 'cats-app', env: process.env.NODE_ENV ?? 'development' },
    setAttributes: (req) => ({ tenantId: req.headers['x-tenant-id'] }),
  },
  jobs: {
    setAttributes: (job) => ({ queueName: job.queueName, jobName: job.name }),
  },
});
```

مقادیر `tags` به‌عنوان Tag روی Request یا Job حاصل ظاهر می‌شوند و در صفحهٔ جزئیات آن قابل جست‌وجو و مشاهده هستند.

مقادیر `setAttributes` **به Observe ارسال نمی‌شوند** و در داشبورد ظاهر نمی‌شوند. با شروع هر فراخوانی، در [Attributeهای در سطح Request](/observability/manual-instrumentation#attributeهای-در-سطح-request) آن نوشته می‌شوند، دقیقاً مانند فراخوانی `setAttribute()` توسط خودتان برای هر کلید، تا هر کدی که آن فراخوانی را پردازش می‌کند بتواند با `getAttribute()` آن‌ها را بخواند. این تابع هر آنچه را Transport دارد دریافت می‌کند: شیء Request برای `http`، شناسهٔ Transport و `BaseRpcContext` برای `rpc`، شیء فراخوانی برای `grpc`، اطلاعات Resolve و GraphQL Context برای `graphql`، و `{{ '{' }} queueName, name, id {{ '}' }}` برای `jobs`.

کلیدی هم‌نام `traceIdKey` یا یکی از کلیدهای با پیشوند `#` اختصاصی SDK با یک هشدار کنار گذاشته می‌شود تا یک Request نتواند Trace ID خودش را انتخاب کند.

برای دیدن یک مقدار به‌ازای هر فراخوانی در داشبورد، آن را با `TracerService` به‌عنوان Tag روی یک Span اضافه کنید (بخش [Instrumentation دستی](/observability/manual-instrumentation) را ببینید):

```typescript
const span = await this.tracerService.activeSpan();
span.addTags({ tenantId: String(this.tracerService.getAttribute('tenantId')) });
```

> info **نکته** یک GraphQL Server معمولاً یک HTTP Endpoint است؛ بنابراین Requestهای آن از پیش مشمول گزینه‌های `http` هستند: `http.ignore` پیش از رسیدن Request به لایهٔ GraphQL، آن را از فرایند Trace کنار می‌گذارد و `http.getUserId` کاربر را برای Queryهای روی HTTP تأمین می‌کند. بلوک `graphql` رفتار _درون_ Requestهایی که از این فیلتر عبور کرده‌اند را به‌ازای هر Operation (نه هر Resolver) تنظیم می‌کند و `graphql.getUserId` تنها برای Operationهایی بررسی می‌شود که از پیش درون یک HTTP Trace نیستند، مانند Subscriptionها روی WebSocket.

##### نادیده گرفتن Operationهای پرسروصدا

هر بلوک Transport ورودی (`http`، `rpc`، `grpc`، `graphql` و `ws`) یک گزینهٔ `ignore` دارد که برای فراخوانی‌های منطبق (مانند یک Health Check Endpoint، یک Probe داخلی یا هر چیزی که ارزش Trace ندارد) Instrumentation را به‌کلی غیرفعال می‌کند:

```typescript
ObserveModule.forRoot({
  // ...
  http: {
    ignore: ['/health', { method: 'GET', path: /^\/internal\// }],
  },
  rpc: {
    ignore: (transportId, ctx) =>
      ctx instanceof TcpContext && ctx.getPattern() === 'ping',
  },
  grpc: {
    ignore: (call) => call.path.endsWith('/Health/Check'),
  },
  graphql: {
    ignore: (info) => info.fieldName === 'healthcheck',
  },
});
```

گزینهٔ `http.ignore` آرایه‌ای از مسیرها، جفت‌های `{{ '{' }} method, path {{ '}' }}` (`path` می‌تواند رشته یا `RegExp` باشد) و `RegExp`های ساده یا یک تابع شرطی واحد روی Request را می‌پذیرد. گزینه‌های `rpc.ignore`، `grpc.ignore` و `graphql.ignore` توابع شرطی روی Context اختصاصی هر Transport (به‌ترتیب شناسهٔ Transport در `@nestjs/microservices` و `BaseRpcContext`، شیء فراخوانی gRPC و اطلاعات Resolve در GraphQL) هستند. اگر نام یک Field در GraphQL با شرط تطبیق داشته باشد، کل Operation که با آن Field آغاز شده از فرایند Trace کنار گذاشته می‌شود، نه فقط همان Field: یک Operation به‌صورت سرتاسری اندازه‌گیری می‌شود، بنابراین یا Trace می‌شود یا نه.

گزینهٔ `ignore` به‌کلی از تولید Telemetry جلوگیری می‌کند. فیلترهای حذف در کنترل‌های هزینهٔ داشبورد ابزار متفاوتی هستند: آن‌ها Eventهای از پیش تولیدشده را هنگام دریافت دور می‌ریزند تا حجم داده‌های مشمول هزینه کاهش یابد. هنگامی که نمی‌خواهید Trace وجود داشته باشد از `ignore` استفاده کنید و هنگامی که می‌خواهید هزینه را روی داده‌هایی که SDK از پیش تولید می‌کند تنظیم کنید از فیلترهای حذف استفاده کنید.

بخش `http` علاوه‌بر این، گزینهٔ `queryParamsObfuscateRegex` را می‌پذیرد که یک `RegExp` برای پوشاندن مقادیر حساس Query String پیش از ارسال است. این گزینه روی Redaction داخلی اعمال می‌شود که همیشه پارامترهای حساس شناخته‌شده (`token`، `password`، `code`، `signature` و نظایر آن) را می‌پوشاند.

##### Sampling و Batching برای Traceها

```typescript
ObserveModule.forRoot({
  // ...
  tracesSampleRate: 0.25,
  maxTracesPerBatch: 1000,
  flushInterval: 5000,
});
```

| گزینه               | نوع                                                                        | پیش‌فرض | توضیح                                                                                                     |
| ------------------- | -------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------- |
| `tracesSampleRate`  | `number \| ((protocol: 'http' \| 'rpc' \| 'grpc' \| 'graphql' \| 'ws', attributes) => boolean)` | `1.0`   | کسری از Traceهای ارسالی، یا یک تابع شرطی برای تصمیم‌گیری به‌ازای هر Trace. مقدار `0` تنظیم‌نشده محسوب شده و همه را می‌فرستد؛ برای ارسال نکردن هیچ موردی `() => false` بدهید. `1.0` همه و `0.1` معادل 10% را می‌فرستد. |
| `maxTracesPerBatch` | `number`                                                                   | `1000`  | سقف تعداد Traceهای ارسالی در هر Batch برای محدود کردن حجم در برنامه‌های پرترافیک.                         |
| `flushInterval`     | `number` (ms)                                                              | `5000`  | فاصلهٔ زمانی دسته‌بندی و ارسال Traceهای جمع‌آوری‌شده توسط SDK.                                            |

Telemetry درون Process در Buffer نگهداری می‌شود و به‌جای ارسال هم‌زمان با هر Request، در بازهٔ ارسال دسته‌ای فرستاده می‌شود. Sampling در اینجا تعیین می‌کند SDK چه چیزی _تولید_ کند. کنترل‌های هزینهٔ سطح پروژه در داشبورد (Sampling برای Spanها، سقف نرخ، فیلترهای حذف) روی آنچه از پیش ارسال شده عمل می‌کنند و بدون Deploy مجدد قابل تغییرند.

#### تعریف Objectiveها در کد

Decorator `@Objective()` تعهد هر Route را در کنار Handler مسئول اجرای آن مشخص می‌کند و Observe هر تعهد را به یک [SLO](/observability/dashboard#slos) تبدیل می‌کند. این Objective همراه با Route تحت پوشش، در همان تغییر نوشته، بازبینی و نسخه‌بندی می‌شود:

```typescript
import { Objective } from '@nestjs/observe';

@Controller('orders')
export class OrdersController {
  @Post()
  @Objective({ availability: 99.9, latency: { underMs: 300, target: 99 } })
  create(@Body() dto: CreateOrderDto) {
    return this.ordersService.create(dto);
  }
}
```

| گزینه          | تعهد مربوط به آن                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------- |
| `availability` | درصدی از Requestها که با خطای مدیریت‌نشده شکست نمی‌خورند (`99.9` برای سه نُه).           |
| `latency`      | `{{ '{' }} underMs, target {{ '}' }}`: `target` درصد از Requestها در کمتر از `underMs` میلی‌ثانیه تمام می‌شوند. |
| `windowDays`   | بازهٔ لغزان ارزیابی: 7، 14، 28 (پیش‌فرض) یا 30 روز.                                      |
| `name`         | نام نمایشی در داشبورد، به‌جای Route و تعهد.                                              |

مقدار هدف از 90 تا 99.999 است و یک Handler می‌تواند تا ده `@Objective()` داشته باشد؛ هر مقداری خارج از این بازه‌ها Log شده و هنگام شروع برنامه کنار گذاشته می‌شود. هر تعهد به SLO اختصاصی خود در سطح برنامه و Route مربوط به آن Handler تبدیل می‌شود و پس از دریافت ترافیک توسط Route ظاهر می‌شود. از آن پس، این SLO از طریق کد مدیریت می‌شود: هدف، بازه یا نام را تغییر دهید و Deploy کنید تا همان SLO به‌روز شود. داشبورد این SLO را با برچسب **in code** نشان می‌دهد و امکان ویرایش آن را نمی‌دهد. تا زمانی که Decorator در کد باقی بماند، حذف SLO از داشبورد موقتی است، زیرا SDK هر ساعت Objectiveهای هر Route را دوباره ارسال می‌کند. برای کنار گذاشتن یک Objective، ابتدا Decorator را بردارید و سپس SLO را حذف کنید. SLOها به پلنی نیاز دارند که شامل آن‌ها باشد (Scale یا Enterprise)؛ در هر پلن دیگری، تعریف Objectiveها ارسال می‌شود، اما نادیده گرفته می‌شود.

#### مرجع کامل پیکربندی

تمام گزینه‌ها در یک نگاه. گزینه‌های فهرست‌شده زیر `createObserveModule()` باید در آنجا تنظیم شوند؛ سایر موارد در `forRoot()`/`forRootAsync()` قرار می‌گیرند.

| محل                     | گزینه                                 | کاربرد                                                                    |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------------- |
| `createObserveModule()` | `sourceContext`                       | پیوست کردن خطوط کد منبع به Stack Frameهای خطا                             |
| `createObserveModule()` | `traceIdKey`                          | کلید بافتی که Trace ID زیر آن ذخیره می‌شود                                |
| `createObserveModule()` | `traceIdGenerator`                    | نحوهٔ دریافت Trace ID برای هر Request                                     |
| `createObserveModule()` | `attachTraceIdToLogs`                 | افزودن Trace ID به خروجی `ConsoleLogger`                                  |
| `createObserveModule()` | `skipInstrumentation`                 | تابع شرطی برای مستثنا کردن نمونه‌های Provider از Instrumentation          |
| `forRoot()`             | `appKey`, `appSecret`                 | جفت کلید API پروژه (یا `OBSERVE_APP_KEY`، `OBSERVE_APP_SECRET`)           |
| `forRoot()`             | `endpoint`                            | نشانی پایهٔ Collector (یا `OBSERVE_ENDPOINT`)                             |
| `forRoot()`             | `enabled`                             | مقدار `false` هیچ چیزی ثبت و ارسال نمی‌کند، برای توسعه و CI               |
| `forRoot()`             | `serviceId`, `serviceVersion`         | هویت برنامه و Release (در صورت تنظیم نشدن، Release استنتاج می‌شود)        |
| `forRoot()`             | `http`, `rpc`, `grpc`, `graphql`      | گزینه‌های `tags`، `setAttributes`، `getUserId` و `ignore` به‌ازای هر Transport |
| `forRoot()`             | `jobs`                                | گزینه‌های `tags` و `setAttributes` برای Jobهای Queue و زمان‌بندی‌شده      |
| `forRoot()`             | `http.queryParamsObfuscateRegex`      | پوشاندن مقادیر حساس Query String                                          |
| `forRoot()`             | `http.capture`                        | Headerها (و به‌صورت اختیاری Body) ثبت‌شده برای Requestهای ناموفق و کند    |
| `forRoot()`             | `outgoing`                            | Spanهای Query پایگاه‌داده و HTTP خروجی؛ `outgoing.llm` برای فراخوانی‌های Model |
| `forRoot()`             | `openTelemetry`                       | `traceparent` استاندارد W3C در ورود و خروج، در کنار یک OpenTelemetry SDK |
| `forRoot()`             | `otlp`                                | Export کردن Spanها از طریق OTLP به Backend مربوط به OpenTelemetry شما     |
| `forRoot()`             | `ws`                                  | گزینه‌های `tags`، `setAttributes`، `getUserId` و `ignore` برای WebSocket Gateway |
| `forRoot()`             | `runtimeMetrics`, `runtimeMetricsInterval` | نمونه‌های Profiler و ضربان برنامه                                    |
| `forRoot()`             | `forwardLogs`, `redaction`            | ارسال جریانی Logها و پاک‌سازی آن‌ها                                       |
| `forRoot()`             | `tracesSampleRate`                    | کسری (یا تابع شرطی) از Traceها برای ارسال                                 |
| `forRoot()`             | `maxTracesPerBatch`, `flushInterval`  | Batching                                                                  |
| `forRoot()`             | `spanCollapse`                        | ادغام Spanهای تکراری با والد مشترک (آستانهٔ پیش‌فرض `20`، نگهداری `3` Span با بیشترین زمان اجرا) |
| `forRoot()`             | `shutdownFlushTimeout`                | مدت انتظار هنگام بستن برنامه برای ارسال پایانی (پیش‌فرض `2000` میلی‌ثانیه) |
| `forRoot()`             | `debug`                               | اطلاعات تشخیصی SDK                                                        |

#### گام بعدی

- [Instrumentation دستی](/observability/manual-instrumentation): افزودن Spanهای سفارشی، ضبط خطاهای مدیریت‌شده، پیوست کردن Attributeهای در سطح Request و گزارش Metricهای سفارشی.
- [Distributed Tracing](/observability/distributed-tracing): حفظ یک Trace واحد در HTTP، gRPC، Microservice Transportها و GraphQL.
- [داشبورد](/observability/dashboard): آنچه پس از اجرای SDK نمایش داده می‌شود و ارتباط نماها با یکدیگر.
