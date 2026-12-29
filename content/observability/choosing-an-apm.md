### انتخاب APM

یک APM واحد که برای همهٔ برنامه‌های NestJS بهترین باشد وجود ندارد: گزینهٔ مناسب به این بستگی دارد که چه بخشی از سامانهٔ شما با Nest ساخته شده است، هم‌اکنون چه ابزارهایی اجرا می‌کنید و علاوه‌بر خود برنامه چه چیزهایی را باید ببینید. در این فصل ابزارهایی را که توسعه‌دهندگان معمولاً سراغ آن‌ها می‌روند ([NestJS Observe](/observability/overview)، OpenTelemetry، Sentry، Datadog، New Relic و Elastic APM) در کنار هم مقایسه می‌کنیم: هر کدام در یک برنامهٔ Nest چگونه راه‌اندازی می‌شوند، پس از نصب چه بخش‌هایی از Nest را می‌بینند و هر یک چه زمانی انتخاب درستی است.

#### پاسخ کوتاه

- **NestJS Observe** برای Serviceهای NestJS در سامانهٔ شما (چه تمام Backend شما را تشکیل دهند و چه بخشی از آن را) و Frontendهای وبی که آن‌ها را فراخوانی می‌کنند: Traceهایی با نام‌گذاری خودتان (`OrdersService.create`، نه `express.middleware`) بدون نیاز به اجرای برنامهٔ جانبی، از یک صفحه تا Requestهای Nest ایجادشده توسط آن صفحه، یک Verdict برای هر Deploy و Overhead در مقیاس میکروثانیه. این Traceها از طریق OpenTelemetry به Traceهای Serviceهایی متصل می‌شوند که با زبان‌های دیگر نوشته شده‌اند.
- **OpenTelemetry** برای Serviceهایی که Nest نیستند، یا زمانی که یک استاندارد مستقل از فروشنده در تمام Serviceها، از جمله Serviceهای Nest، می‌خواهید.
- **Sentry** اگر خطاها در برنامه‌های موبایل یا Backendهایی با چند زبان مختلف دغدغهٔ اصلی شما است، یا Session Replay می‌خواهید.
- **Datadog یا New Relic** اگر یک پلتفرم واحد برای چند زبان و زیرساخت واقعی می‌خواهید و نیروی لازم برای مدیریت آن را دارید.
- **Elastic APM** اگر هم‌اکنون Elastic Stack را اجرا می‌کنید، یا داده‌ها باید روی زیرساختی بمانند که خودتان کنترل می‌کنید.

این ابزارها مانع یکدیگر نیستند: NestJS Observe به‌تنهایی یا در کنار OpenTelemetry یا پلتفرم APM فعلی شما کار می‌کند (بخش [استفاده از بیش از یک ابزار](#استفاده-از-بیش-از-یک-ابزار) را ببینید).

> info **نکته** آزمودن NestJS Observe روی برنامهٔ خودتان حدود یک دقیقه زمان می‌برد: دستور `npx @nestjs/observe link` را در پروژه اجرا کنید و کدی را که چاپ می‌کند تأیید کنید. پلن Free نیازی به اطلاعات پرداخت ندارد و [دموی زنده](https://www.observe-demo.nestjs.com/dashboard?ref=docs-choosing-an-apm 'NestJS Observe live demo') داشبورد را روی داده‌های یک Service پررفت‌وآمد بدون نیاز به هیچ ثبت‌نامی نشان می‌دهد.

#### آنچه هر APM از یک برنامهٔ Nest نیاز دارد

بیشتر Agentهای APM با Patch کردن کتابخانه‌ها هنگام بارگذاری آن‌ها کار می‌کنند: HTTP Server، Router و Driver پایگاه‌داده. بنابراین Agent باید پیش از Import کردن هر یک از این‌ها توسط برنامهٔ شما شروع به کار کند، که در یک برنامهٔ Nest به معنای پیش از `@nestjs/core` و پیش از `AppModule` است.

دو راه برای این کار وجود دارد: یک Preload Flag روی دستور `node` (`--require` برای CommonJS، و `--import` به‌همراه یک Loader Hook برای ES Moduleها)، یا یک فایل Instrumentation که در خط اول `main.ts` Import شود. شروع یک Agent از درون یک Nest Module شکننده است: تا آن زمان ممکن است Nest و برخی کتابخانه‌هایی که Agent آن‌ها را Patch می‌کند از پیش بارگذاری شده باشند و هر چیزی که زودتر بارگذاری شده باشد ثبت نمی‌شود. تمام فروشندگان زیر در مستندات خود همین نکته را می‌گویند: آن را در ابتدا اجرا کنید.

قالب Module بیش از گذشته اهمیت دارد. تا Nest 11، دستور `nest new` یک پروژهٔ CommonJS می‌ساخت. در Nest 12، دستور `nest new` پروژهٔ ES Module می‌سازد و برای بیشتر Agentها، ES Moduleها به معنای یک Loader Flag اضافه و گاهی تعداد کمتری کتابخانهٔ Instrument شده است. هر جا فروشنده هر دو دستور خط فرمان را مستند کرده باشد، هر دو در ادامه آورده شده‌اند.

#### NestJS Observe

NestJS Observe پلتفرم Observability است که به‌طور اختصاصی برای Nest و توسط تیم NestJS ساخته شده است. با اجرای یک دستور در پروژهٔ خود می‌توانید آن را راه‌اندازی کنید:

```bash
$ npx @nestjs/observe link
```

این دستور کدی چاپ می‌کند که آن را در داشبورد تأیید می‌کنید (و در صورت نیاز ابتدا ثبت‌نام می‌کنید)، سپس `@nestjs/observe` را نصب می‌کند، `ObserveModule` را در Root Module شما ثبت می‌کند، گزینهٔ `instrument` را به `NestFactory.create()` ارسال می‌کند و کلید API را در `.env` می‌نویسد. انجام دستی آن همین سه ویرایش است؛ بخش‌های [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) و [شروع سریع](/observability/sdk#شروع-سریع) را ببینید. نیازی به Preload Flag نیست: Nest تمام Providerهایی را که می‌سازد از طریق Hook `instrument` به SDK تحویل می‌دهد، بنابراین کلاس‌های خودتان به ترتیب بارگذاری وابسته نیستند و راه‌اندازی برای CommonJS و ES Moduleها یکسان است.

**چه بخش‌هایی از Nest را می‌بیند:** هر Provider را. هر فراخوانی متد روی یک Controller، Service، Repository، Guard، Interceptor یا Pipe در طول یک Request، Job یا پیام به یک Span با همان نامی که خودتان گذاشته‌اید تبدیل می‌شود؛ بنابراین `PricingService.quote` بدون آنکه کسی آن را اضافه کرده باشد در Trace دیده می‌شود. مصرف‌کننده‌های Queue، Handlerهای `@Cron()`، Resolverهای GraphQL و Gatewayهای WebSocket دقیقاً به‌عنوان همان چیزی که هستند ثبت می‌شوند و یک Job در BullMQ یا Bull با Request صف‌گذار آن Trace مشترک دارد. Queryهای اجراشده از طریق `pg`، `mysql2`، `mssql` و `mongodb` (یعنی TypeORM، Drizzle، MikroORM، Mongoose و Adapterهای `pg` و SQL Server در Prisma) و فراخوانی‌های HTTP خروجی زیر متدی که آن‌ها را انجام داده نشان داده می‌شوند.

**با این داده‌ها چه می‌کند:** Telemetry در سطح هر متد همان چیزی است که بقیهٔ داشبورد می‌خواند؛ بنابراین هیچ‌یک از موارد زیر فراتر از SDK نیازی به پیکربندی ندارد:

- **یک Verdict برای هر Deploy**، در تمام پلن‌ها: آیا خطاهای Server افزایش یافته‌اند، به‌همراه گروه‌های خطایی که نخستین بار در این Release دیده شده‌اند، Routeهایی که دیگر Request دریافت نمی‌کنند، و Queryها، فراخوانی‌های خروجی و متدهایی که جدیدند، حذف شده‌اند یا بیشتر فراخوانی می‌شوند. یک N+1 جدید به‌صورت دستوری دیده می‌شود که 44× بیشتر به‌ازای هر Request اجرا شده است، معمولاً خیلی پیش از آنکه p95 را جابه‌جا کند. بخش [Releaseها و Verdictهای آن‌ها](/observability/dashboard#releaseها-و-verdictهای-آنها) را ببینید.
- **«آیا یک Release این مشکل را برطرف کرد؟»** برای خطایی که به یک Issue تبدیل شده است، بر اساس Requestهای خود همان Release روی Routeهایی که خطا در آن‌ها رخ داده ارزیابی می‌شود و پس از وجود ترافیک کافی، پاسخ **Fixed** یا **Not fixed** می‌دهد. بخش [Issueها](/observability/dashboard#issueها) را ببینید.
- **واگذاری خطاها به یک Coding Agent**: یک کلیک، یک Request ناموفق یا Job کند را به یک Prompt مستقل تبدیل می‌کند و در پلن‌های پولی یک [MCP Server](/observability/mcp-server) به Agent اجازه می‌دهد Telemetry شما را Query کند و Deployهای خودش را ارزیابی کند.
- **Alertها بدون نیاز به پیکربندی**: یک ایمیل هنگام بروز خطایی که Observe هرگز ندیده است، و برای برنامه‌ای که شبانه‌روزی اجرا می‌شود، هنگام غیرعادی شدن نرخ خطا یا قطع ارسال Telemetry از آن، در تمام پلن‌ها از جمله Free.
- **Overhead بسیار کم**: حدود یک‌دهم میلی‌ثانیه روی میانهٔ Latency یک Endpoint معمولی. با همان روش محاسبهٔ Benchmarkهای شخص ثالث برای سایر Agentها، این مقدار 7 µs به‌ازای هر Request روی یک Endpoint تک‌فراخوانی و 20 µs روی یک Endpoint با 9 فراخوانی است، در برابر 45 µs برای Sentry، 130 µs برای Datadog، 200 µs برای New Relic و 31-77 µs برای OpenTelemetry (برای منابع و ملاحظات، بخش [سربار عملکردی SDK](/observability/overview#سربار-عملکردی-sdk) را ببینید).

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/traces.webp" alt="یک Trace در NestJS Observe که هر متد Provider را به‌صورت یک Span نمایش می‌دهد" /></figure>

**در Pull Requestها و ویرایشگر شما:** در پلن‌های پولی، پروژه‌ای که به GitHub متصل شده Pull Requestهای عرضه‌شده در هر Release را فهرست می‌کند، روی یک Pull Request باز دیدگاهی ثبت می‌کند که نشان می‌دهد کدی که تغییر می‌دهد چه سهمی از ترافیک Production را پاسخ می‌دهد، و روی Pull Request لینک‌شده به یک خطا دیدگاهی می‌گذارد که پس از Deploy شدن نشان می‌دهد آیا اصلاح پابرجا مانده است یا نه. یک افزونه برای VS Code، WebStorm و IntelliJ IDEA تعداد Requestها، Latency و خطاها را بالای هر Route و متد نشان می‌دهد. بخش‌های [Pull Requestها و GitHub](/observability/dashboard#pull-requestها-و-github) و [آمار Production در ویرایشگر شما](/observability/dashboard#آمار-production-در-ویرایشگر-شما) را ببینید.

**در Frontend وب:** یک Browser SDK با نام `@nestjs/observe-browser` بازدید صفحات را به‌همراه Web Vitals آن‌ها، خطاهای JavaScript با محل وقوع آن‌ها در کد منبع به کمک Source Mapهای شما و فراخوانی‌های صفحه به API شما ثبت می‌کند. این فراخوانی‌ها Trace ID بازدید صفحه را حمل می‌کنند؛ بنابراین صفحه و Requestهای Nest ناشی از آن، تا سطح هر متد Provider، یک Trace واحد هستند. این SDK برای Angular، React، Next.js و Vue دارای Adapter است؛ بخش [پایش Frontend](https://www.observe.nestjs.com/documentation/frontend?ref=docs-choosing-an-apm 'NestJS Observe frontend monitoring') را ببینید.

**مواردی که دامنهٔ آن از بقیه محدودتر است:** در سمت Backend، تنها NestJS روی Node.js را Instrument می‌کند. Serviceهای نوشته‌شده با زبان‌های دیگر از طریق OpenTelemetry در Traceهای آن شریک می‌شوند (بخش [استفاده از بیش از یک ابزار](#استفاده-از-بیش-از-یک-ابزار) را ببینید)، اما Spanهای آن‌ها در Backend مربوط به OpenTelemetry شما می‌مانند، زیرا Observe داده‌های OTLP را دریافت نمی‌کند. در سمت Frontend، صفحات وب را پوشش می‌دهد: هیچ Mobile SDK یا Session Replay ندارد. تنها به‌صورت Hosted عرضه می‌شود و زیرساخت را فراتر از Runtime خود هر Process Node.js پایش نمی‌کند. جزئیات Query در سطح Driver شامل `pg`، `mysql2`، `mssql` و `mongodb` است؛ Clientهای Redis و Kafka هنگامی که به‌عنوان Nest Provider ثبت شوند (راه‌اندازی معمول) به‌صورت Span دیده می‌شوند و فراخوانی‌های Cloud SDK به‌صورت HTTP Requestهایی که انجام می‌دهند نمایش داده می‌شوند. به `@nestjs/core` نسخهٔ 11.1.4 یا بالاتر و Node.js نسخهٔ 20.19 یا بالاتر، روی Express، Fastify یا (در Nest 12) Node Adapter نیاز دارد.

آن را برای Serviceهای NestJS خود (کل Backend یا بخشی از آن) زمانی انتخاب کنید که پرسش همیشگی شما این است که کدام‌یک از کلاس‌های خودتان کند است یا آخرین Deploy چه چیزی را تغییر داده است. [با پلن Free شروع کنید](https://www.observe.nestjs.com/?ref=docs-choosing-an-apm 'NestJS Observe') بدون نیاز به اطلاعات پرداخت، یا [دموی زنده](https://www.observe-demo.nestjs.com/dashboard?ref=docs-choosing-an-apm 'NestJS Observe live demo') را باز کنید تا داشبورد را روی داده‌های یک Service پررفت‌وآمد بدون ثبت‌نام ببینید.

#### OpenTelemetry

[OpenTelemetry](https://opentelemetry.io/ 'OpenTelemetry') استاندارد مستقل از فروشنده است: یک بار Instrument می‌کنید و Traceها، Metricها و Logها را به هر Backend پذیرندهٔ OTLP ارسال می‌کنید؛ از جمله Jaeger، Grafana Tempo یا یکی از فروشندگان متعددی که آن را می‌پذیرند، مانند Datadog، New Relic و Elastic. راه‌اندازی آن در یک برنامهٔ Nest در بخش [OpenTelemetry → راه‌اندازی بدون کد](/observability/opentelemetry#zero-code-setup) پوشش داده شده است.

**چه بخش‌هایی از Nest را می‌بیند:** HTTP Server، Router، فراخوانی‌های خروجی و طیف گسترده‌ای از Driverها از طریق Auto-Instrumentationهای Node.js. Instrumentation اختصاصی Nest آن، یعنی `@opentelemetry/instrumentation-nestjs-core`، در NestJS 11 و نسخه‌های قبل‌تر سه نوع Span اضافه می‌کند (ایجاد برنامه، Request Context با نام `Controller.method` و Route Handler) و برای Providerهای زیر آن هیچ Span اضافه نمی‌کند. نسخهٔ فعلی آن (0.71.0) از `@nestjs/core` پایین‌تر از 12 پشتیبانی می‌کند، بنابراین در NestJS 12 اصلاً هیچ Nest Span اضافه نمی‌کند.

آن را برای Serviceهایی که Nest نیستند، زمانی که می‌خواهید Backend را خودتان انتخاب (و تغییر) دهید یا زمانی که داده‌ها باید روی زیرساخت خودتان بمانند انتخاب کنید. در سامانه‌ای که هر دو را دارد، NestJS Observe به Traceهای آن می‌پیوندد و می‌تواند Spanهای Serviceهای Nest را به همان Backend Export کند.

#### Sentry

Sentry پیش از هر چیز یک ردیاب خطا است که Performance Tracing داخلی دارد. این ابزار یک SDK رسمی برای Nest دارد:

```typescript
@@filename(instrument)
import * as Sentry from '@sentry/nestjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 1.0,
});
```

```typescript
@@filename(main)
// This import comes before everything else
import './instrument.js';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
```

سپس `SentryModule.forRoot()` را از `@sentry/nestjs/setup` به imports در Root Module خود اضافه کنید و اگر هنوز برای گرفتن همهٔ Exceptionها یک Exception Filter ثبت نکرده‌اید، `SentryGlobalFilter` را به‌عنوان `APP_FILTER` پیش از هر Filter دیگری ثبت کنید.

**چه بخش‌هایی از Nest را می‌بیند:** بیش از هر یک از Agentهای عمومی دیگر. SDK مربوط به Sentry علاوه‌بر HTTP و Driverهای رایج پایگاه‌داده، برای Request Pipeline مربوط به Nest یعنی Middlewareها، Guardها، Pipeها، Interceptorها، Filterها و Route Handlerها (به شرطی که `@Injectable()` باشند) Span می‌سازد. Instrument کردن لایهٔ Service همچنان بر عهدهٔ خودتان است.

آن را زمانی انتخاب کنید که خطاها در برنامه‌های موبایل یا Backendهایی با چند زبان دغدغهٔ اصلی شما است، یا Session Replay می‌خواهید. Sentry را می‌توان به‌صورت Self-Hosted نیز اجرا کرد.

#### Datadog

Tracer مربوط به Datadog، یعنی `dd-trace`، Traceها را به یک نمونهٔ Datadog Agent که در کنار برنامهٔ خود اجرا می‌کنید می‌فرستد و سپس Agent آن‌ها را به مقصد ارسال می‌کند:

```bash
$ npm i dd-trace
$ DD_SERVICE=orders-api DD_ENV=production node --require dd-trace/init dist/main.js
```

برای ES Moduleها در Node.js نسخهٔ 20.6 و بالاتر، یک شکل کوتاه با یک Flag وجود دارد:

```bash
$ node --import dd-trace/initialize.mjs dist/main.js
```

**چه بخش‌هایی از Nest را می‌بیند:** NestJS در فهرست Web Frameworkهایی که Tracer مربوط به Node.js در Datadog پشتیبانی می‌کند نیست؛ مستندات آن تنها از Nest به‌عنوان Framework دارای نقطهٔ ورود سفارشی یاد می‌کند که مربوط به ترتیب بارگذاری است، نه Instrumentation. این Tracer از Express یا Fastify، فراخوانی‌های خروجی و طیف گسترده‌ای از Driverها پشتیبانی می‌کند. BullMQ (نسخهٔ 5.66 و بالاتر) نیز جزو کتابخانه‌های پشتیبانی‌شده است. یک پکیج جامعه‌محور به نام `nestjs-ddtrace` می‌تواند Controllerها و Providerهای شما را در Spanهای Datadog Wrap کند.

آن را زمانی انتخاب کنید که بیش از یک زبان و زیرساخت واقعی دارید که می‌خواهید در کنار برنامه پایش کنید.

#### New Relic

Agent مربوط به Node.js در New Relic مستقیماً به New Relic گزارش می‌دهد و برای APM نیازی به اجرای Collector ندارد:

```bash
$ npm i newrelic
$ NEW_RELIC_APP_NAME=orders-api NEW_RELIC_LICENSE_KEY=... node -r newrelic dist/main.js
```

برای ES Moduleها، New Relic یک Loader در کنار Preload مستند کرده است و فایل پیکربندی `newrelic.js` باید به `newrelic.cjs` تغییر نام یابد:

```bash
$ node --import newrelic/esm-loader.mjs -r newrelic dist/main.js
```

**چه بخش‌هایی از Nest را می‌بیند:** `@nestjs/core` در فهرست Moduleهای Instrument شدهٔ New Relic (نسخهٔ 10 و بالاتر) قرار دارد که Transactionها را بر اساس Routeهای Nest شما نام‌گذاری می‌کند. در لایه‌های پایین‌تر، Express یا Fastify، HTTP خروجی و Driverهایی شامل `pg`، `mysql2`، `mongodb`، `ioredis` و Prisma (`@prisma/client` نسخهٔ 5 و بالاتر) را دریافت می‌کنید. BullMQ و Bull در این فهرست نیستند و Providerهای خودتان به‌صورت Span ثبت نمی‌شوند، مگر اینکه آن‌ها را به‌صورت دستی اضافه کنید. نسخهٔ فعلی Agent به Node.js نسخهٔ 22.16 یا بالاتر نیاز دارد.

آن را زمانی انتخاب کنید که یک پلتفرم کامل (APM، زیرساخت، Logها و مرورگر) می‌خواهید و Node.js یکی از چند زبان شما است.

#### Elastic APM

Agent مربوط به Node.js در Elastic APM، Traceها را به یک APM Server و از آنجا به Elasticsearch ارسال می‌کند، جایی که Kibana آن‌ها را نمایش می‌دهد:

```bash
$ npm i elastic-apm-node
$ ELASTIC_APM_SERVICE_NAME=orders-api \
  ELASTIC_APM_SERVER_URL=https://apm.example.com:8200 \
  ELASTIC_APM_SECRET_TOKEN=... \
  node -r elastic-apm-node/start.js dist/main.js
```

برای ES Moduleها، پشتیبانی این Agent در مستندات خودش ناکامل و آزمایشی توصیف شده است: یک Loader اضافه می‌کنید، همچنان Agent را جداگانه اجرا می‌کنید و تنها زیرمجموعه‌ای از Moduleها (`http`، Express، Fastify، `pg`، `ioredis` و چند مورد دیگر) Instrument می‌شوند:

```bash
$ node -r elastic-apm-node/start.js --experimental-loader=elastic-apm-node/loader.mjs dist/main.js
```

**چه بخش‌هایی از Nest را می‌بیند:** NestJS در فهرست Frameworkهای پشتیبانی‌شدهٔ این Agent نیست. این ابزار Server زیربنایی را Instrument می‌کند، بنابراین Transactionها بر اساس Route نام‌گذاری می‌شوند، و Queryهای اجراشده از طریق `pg`، `mysql2`، `mongodb` و `ioredis` را ثبت می‌کند. Controllerها، Serviceها و Repositoryهای شما به‌صورت Span ثبت نمی‌شوند، مگر اینکه با API خود Agent اضافه شوند، و BullMQ و Bull در فهرست آن نیستند. مستندات خود Elastic اکنون EDOT یعنی توزیع OpenTelemetry آن برای Node.js را نیز پیشنهاد می‌کند که تقریباً همان چیزهایی را می‌بیند که [OpenTelemetry](#opentelemetry) می‌بیند.

آن را زمانی انتخاب کنید که هم‌اکنون Elastic Stack را اجرا می‌کنید، یا زمانی که داده‌ها باید روی زیرساختی بمانند که خودتان کنترل می‌کنید.

#### مقایسهٔ کنار هم

|                                            | NestJS Observe                                             | Sentry                                                          | Datadog                                         | New Relic                                      | Elastic APM                                                       |
| ------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| راه‌اندازی                                 | `npx @nestjs/observe link`، یا یک Module و یک گزینه       | فایل Instrument با Import در خط اول، Module، Filter            | `--require dd-trace/init`، به‌همراه Datadog Agent | `-r newrelic` و کلید License                   | `-r elastic-apm-node/start.js`، به‌همراه APM Server و Elasticsearch |
| ES Moduleها (پیش‌فرض Nest 12)              | همان راه‌اندازی                                            | مستندات Sentry را ببینید                                        | `--import dd-trace/initialize.mjs`              | `--import newrelic/esm-loader.mjs -r newrelic` | Loader آزمایشی، زیرمجموعه‌ای از Moduleها                          |
| شناخت خود Nest                             | ساخته‌شده برای آن                                          | Spanهای Pipeline (Guardها، Pipeها، Interceptorها، Filterها، Handlerها) | در فهرست نیست                                   | `@nestjs/core` نسخهٔ 10+ در فهرست است          | در فهرست نیست                                                     |
| Providerهای خودتان به‌صورت Span، خودکار    | بله                                                        | خیر                                                             | پکیج جامعه‌محور (`nestjs-ddtrace`)           | خیر                                            | خیر                                                               |
| Jobهای BullMQ                              | بله، متصل به Request صف‌گذار                               | برای پیکربندی خود بررسی کنید                                    | پشتیبانی‌شده (5.66+)                            | در فهرست نیست                                  | در فهرست نیست                                                     |
| نیاز به اجرای برنامهٔ جانبی در کنار برنامه | هیچ                                                        | هیچ (یا Self-Host)                                              | Datadog Agent                                   | هیچ                                            | APM Server، Elasticsearch، Kibana (یا Elastic Cloud)              |
| قابلیت Self-Host                           | خیر                                                        | بله                                                             | خیر                                             | خیر                                            | بله                                                               |
| زبان‌ها                                    | NestJS؛ سایر زبان‌ها از طریق OpenTelemetry در Traceها شریک‌اند | متعدد                                                           | متعدد                                           | متعدد                                          | متعدد                                                             |
| Frontendهای وب                             | Browser SDK، یک Trace از صفحه تا Nest                      | بله، با Session Replay                                          | بله                                             | بله                                            | بله (RUM Agent)                                                   |
| پایش زیرساخت                               | خیر                                                        | خیر                                                             | بله                                             | بله                                            | بله                                                               |
| Overhead به‌ازای هر Request (روش شخص ثالث) | 7-20 µs                                                    | 45 µs                                                           | 130 µs                                          | 200 µs                                         | در آنجا اندازه‌گیری نشده است                                      |

در این فصل قیمتی ذکر نشده است: شیوه‌های قیمت‌گذاری مبتنی بر هر میزبان، هر کاربر، هر گیگابایت و هر Event به‌سادگی به یکدیگر تبدیل نمی‌شوند و تغییر می‌کنند. پیش از تصمیم‌گیری، ترافیک خودتان را روی هر کدام برآورد قیمت کنید. پلن‌های NestJS Observe در بخش [اشتراک](/observability/overview#اشتراک) فهرست شده‌اند. ردیف Overhead از Benchmarkهای شخص ثالث روی Endpointهای تقریباً خالی و روی دستگاه‌های متفاوت استخراج شده است؛ بنابراین آن را به‌عنوان یک جهت‌گیری کلی بخوانید نه یک رتبه‌بندی دقیق (بخش [سربار عملکردی SDK](/observability/overview#سربار-عملکردی-sdk) را ببینید).

#### چگونه انتخاب کنید

- **هم‌اکنون برای Serviceهای دیگر از Elastic، Datadog یا New Relic استفاده می‌کنید؟** برنامهٔ Nest را به آن اضافه کنید و بدانید که Router و Driverها را خواهید دید، نه Providerهای خودتان را. اگر این کافی نیست، NestJS Observe می‌تواند در کنار آن برای لایهٔ برنامه قرار گیرد.
- **بیشتر نگران خطاها در برنامه‌های موبایل یا چند زبان هستید، یا Session Replay می‌خواهید؟** Sentry.
- **یک Frontend وب دارید که یک API Nest را فراخوانی می‌کند و یک Trace واحد از صفحه تا متد Provider می‌خواهید؟** NestJS Observe، به‌همراه Browser SDK آن در Frontend.
- **چند زبان در مسیر Request دارید که باید یک Trace مشترک داشته باشند؟** OpenTelemetry روی Serviceهایی که Nest نیستند و NestJS Observe روی Serviceهای Nest: با `openTelemetry` و `otlp`، Serviceهای Nest به همان Traceها می‌پیوندند و Spanهای خود را تا سطح هر متد Provider به Backend مربوط به OpenTelemetry شما Export می‌کنند تا کل Trace نمایش داده شود. یک پلتفرم APM همهٔ Serviceها را در یک محصول پوشش می‌دهد، اما در Serviceهای Nest تنها Router و Driverها را می‌بیند، نه Providerها را.
- **داده‌ها باید روی زیرساخت خودتان بمانند؟** Elastic، Sentry به‌صورت Self-Hosted، یا OpenTelemetry با یک Backend تحت مدیریت خودتان.
- **یک Backend با NestJS دارید، امروز هیچ Tracing ندارید و هیچ‌کس یک هفته وقت برای راه‌اندازی آن نداشته است؟** NestJS Observe دقیقاً برای همین سناریو ساخته شده است: راه‌اندازی بالا کل کار است و پلن Free برای دیدن Verdict نخستین Deploy شما کافی است. [از اینجا شروع کنید](https://www.observe.nestjs.com/?ref=docs-choosing-an-apm 'NestJS Observe').

#### استفاده از بیش از یک ابزار

- **NestJS Observe در کنار OpenTelemetry:** با گزینهٔ `openTelemetry` در SDK، یک Service Nest مقدار `traceparent` استاندارد W3C را می‌خواند و ارسال می‌کند و به Traceهای مشترک سایر Serviceهای شما می‌پیوندد، و با `otlp` همچنین Spanهای خود را تا سطح هر متد Provider به Backend مربوط به OpenTelemetry شما Export می‌کند. بخش [اجرا در کنار OpenTelemetry](/observability/opentelemetry#اجرا-در-کنار-opentelemetry) را ببینید.
- **NestJS Observe در کنار Datadog یا New Relic:** پلتفرم فعلی را برای زیرساخت و سایر Serviceها نگه دارید، `openTelemetry` را روشن کنید و `otlp` را به Endpoint مربوط به OTLP آن پلتفرم اشاره دهید تا Spanهای Providerهای Service Nest نیز در Traceهای آن قرار گیرند.
- **NestJS Observe در کنار Sentry:** Sentry را برای مواردی که NestJS Observe پوشش نمی‌دهد (برنامه‌های موبایل، Session Replay، Backendهای زبان‌های دیگر) نگه دارید و NestJS Observe را به Backend مربوط به Nest اضافه کنید.
