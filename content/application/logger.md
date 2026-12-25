### Logger

Nest هنگام راه‌اندازی برنامه و در چند موقعیت دیگر، مانند نمایش Exceptionهایی که برنامه Catch کرده است، از Logger داخلی خود برای ثبت Logهای سیستمی استفاده می‌کند. این قابلیت را کلاس `Logger` در پکیج `@nestjs/common` فراهم می‌کند. می‌توانید رفتار سیستم ثبت Log را به‌طور کامل کنترل کنید؛ از جمله موارد زیر:

- غیرفعال کردن کامل ثبت Log
- تعیین سطح جزئیات (مانند نمایش خطاها، هشدارها، اطلاعات Debug و غیره)
- پیکربندی قالب پیام‌های Log (خام، JSON، رنگی و غیره)
- جایگزینی Timestamp در Logger پیش‌فرض (برای مثال، استفاده از استاندارد ISO 8601 به‌عنوان قالب تاریخ)
- جایگزینی کامل Logger پیش‌فرض
- سفارشی‌سازی Logger پیش‌فرض با ارث‌بری از آن
- استفاده از Dependency Injection برای ساده‌تر کردن ترکیب و تست برنامه

همچنین می‌توانید از Logger داخلی استفاده کنید یا پیاده‌سازی سفارشی خود را بسازید تا رویدادها و پیام‌های سطح برنامهٔ خود را Log کنید.

Logger داخلی تنها یک ابزار ساده برای محیط توسعه نیست. این Logger در کنار [خروجی JSON](#json-logging)، [پارامترهای ساختاریافتهٔ Log](#structured-logging-params) و Trace ID که [NestJS Observe](#correlating-logs-with-requests) به هر خط Log ثبت‌شده در طول پردازش یک Request اضافه می‌کند، نیازهای بیشتر برنامه‌های Production را پوشش می‌دهد: یک رکورد خوانا برای ماشین در هر خط روی stdout، فیلدهای قابل‌جست‌وجو، سطوح Log و راهی برای پیوند دادن هر خط به Request مربوط به آن. پلتفرم‌های Container و Log Aggregatorها (مانند CloudWatch، Cloud Logging، Datadog، Loki، Elasticsearch و غیره) همین خروجی را بدون هیچ وابستگی اضافه‌ای در برنامهٔ شما دریافت و پردازش می‌کنند. بخش [ثبت Log در محیط Production](#ثبت-log-در-محیط-production) در ادامه، پیکربندی کامل آن را نشان می‌دهد.

زمانی به سراغ یک کتابخانه اختصاصی مانند [Pino](https://github.com/pinojs/pino) یا [Winston](https://github.com/winstonjs/winston) بروید که به قابلیتی نیاز دارید که Logger داخلی به‌عمد آن را کنار گذاشته است: نوشتن در فایل‌ها یا سایر Transportها از درون فرایند برنامه، Serializerهای سفارشی، یا بهره‌گیری از حداکثر Throughput در Serviceهایی با حجم بسیار بالای Log. بخش [استفاده از Logger خارجی](#استفاده-از-logger-خارجی) را ببینید.

#### سفارشی‌سازی اولیه

برای غیرفعال کردن ثبت Log، ویژگی `logger` را در شیء گزینه‌های (اختیاری) برنامهٔ Nest که به‌عنوان آرگومان دوم به متد `NestFactory.create()` ارسال می‌شود، روی `false` تنظیم کنید.

```typescript
const app = await NestFactory.create(AppModule, {
  logger: false,
});
await app.listen(process.env.PORT ?? 3000);
```

برای فعال کردن سطوح مشخصی از Log، ویژگی `logger` را برابر آرایه‌ای از رشته‌ها قرار دهید که سطوح مورد نظر برای نمایش را مشخص می‌کنند:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: ['error', 'warn'],
});
await app.listen(process.env.PORT ?? 3000);
```

مقادیر این آرایه می‌توانند هر ترکیبی از `'log'`، `'fatal'`، `'error'`، `'warn'`، `'debug'` و `'verbose'` باشند.

> info **نکته** سطوح Log از شدیدترین سطح موجود در آرایه به بالا به‌صورت آبشاری فعال می‌شوند: هر سطحی که دست‌کم به همان اندازه شدید باشد نیز فعال می‌شود. بنابراین `['log']` سطوح `'warn'`، `'error'` و `'fatal'` را نیز فعال می‌کند. سطوح با شدت کمتر تنها در صورتی فعال می‌شوند که در فهرست آمده باشند؛ بنابراین `['debug', 'error']` سطوح `'debug'`، `'error'` و `'fatal'` را فعال می‌کند، اما `'log'` یا `'warn'` را نه.

برای فعال کردن یک سطح و تمام سطوح شدیدتر از آن، به‌جای فهرست کردن دستی سطوح، آرایه را با `filterLogLevels()` بسازید. این تابع یک رشته می‌پذیرد و به همین دلیل برای متغیر محیطی انتخاب مناسبی است:

```typescript
import { filterLogLevels } from '@nestjs/common';

const app = await NestFactory.create(AppModule, {
  logger: filterLogLevels(process.env.LOG_LEVEL ?? '>=warn'), // ['warn', 'error', 'fatal']
});
```

علاوه بر `'>=warn'`، این تابع `'>warn'` (فقط شدیدتر از `warn`)، یک فهرست جداشده با ویرگول مانند `'log,error'`، یا یک سطح تکی را نیز می‌پذیرد. اگر رشته خالی یا ناشناخته باشد، تابع تمام سطوح را برمی‌گرداند. اگر بعد از `>` یا `>=` سطح ناشناخته‌ای بیاید، تابع خطا پرتاب می‌کند.

برای خواندن سطوح از محیط، نیازی نیست این کار را خودتان پیاده‌سازی کنید: وقتی هیچ سطحی ارسال نشده باشد، `ConsoleLogger` داخلی متغیر محیطی `NEST_LOG_LEVEL` را با همین قالب‌ها می‌خواند:

```bash
NEST_LOG_LEVEL='>=warn' node dist/main.js
```

این متغیر نخستین باری خوانده می‌شود که Logger یک سطح را بررسی می‌کند، نه هنگام Import شدن `@nestjs/common`؛ بنابراین مقداری که بعداً از یک فایل `.env` بارگذاری شود نیز در نظر گرفته می‌شود. سطوحی که در کد ارسال شوند (از طریق گزینهٔ `logger`، گزینهٔ `logLevels` یا `app.useLogger()`) بر آن اولویت دارند. اگر مقدار نامعتبر باشد، Logger یک هشدار ثبت و تمام سطوح را فعال می‌کند.

برای تغییر سطوح پس از ایجاد برنامه (برای مثال، پس از بارگذاری پیکربندی)، آرایه‌ای از سطوح را به `app.useLogger()` ارسال کنید. Nest آن را به متد `setLogLevels()` مربوط به Logger فعلی تحویل می‌دهد:

```typescript
app.useLogger(['error', 'warn']);
```

برای غیرفعال کردن خروجی رنگی، یک نمونهٔ `ConsoleLogger` با ویژگی `colors` روی `false` را به‌عنوان مقدار ویژگی `logger` ارسال کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    colors: false,
  }),
});
```

همچنین هنگامی که متغیر محیطی `NO_COLOR` روی هر مقدار غیرخالی تنظیم شده باشد، رنگ‌ها به‌صورت پیش‌فرض غیرفعال هستند.

برای تعیین یک پیشوند برای هر پیام Log، یک نمونهٔ `ConsoleLogger` با ویژگی `prefix` تنظیم‌شده ارسال کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    prefix: 'MyApp', // Default is "Nest"
  }),
});
```

جدول زیر تمام گزینه‌های موجود را فهرست می‌کند:

| گزینه | توضیحات | پیش‌فرض |
| --- | --- | --- |
| `logLevels` | سطوح Log فعال. در صورت تنظیم نشدن، از متغیر محیطی `NEST_LOG_LEVEL` خوانده می‌شود. | `['log', 'fatal', 'error', 'warn', 'debug', 'verbose']` |
| `timestamp` | در صورت فعال بودن، Timestamp (اختلاف زمانی) میان پیام Log فعلی و قبلی را چاپ می‌کند. توجه: هنگام فعال بودن `json` از این گزینه استفاده نمی‌شود. | `false` |
| `prefix` | پیشوندی که برای هر پیام Log استفاده می‌شود. توجه: هنگام فعال بودن `json` از این گزینه استفاده نمی‌شود. | `Nest` |
| `json` | در صورت فعال بودن، پیام Log را در قالب JSON چاپ می‌کند. | `false` |
| `colors` | در صورت فعال بودن، پیام Log را به‌صورت رنگی چاپ می‌کند. | `true` (`false` در صورت فعال بودن `json` یا تنظیم بودن `NO_COLOR`) |
| `context` | Context مربوط به Logger. | `undefined` |
| `forceConsole` | در صورت فعال بودن، به‌جای `process.stdout.write`/`process.stderr.write` از `console.log`/`console.error` استفاده می‌کند. در محیط‌های تست مانند Jest که فراخوانی‌های Console را Buffer می‌کنند کاربردی است. | `false` |
| `compact` | در صورت فعال بودن، پیام Log را در یک خط چاپ می‌کند، حتی اگر شیئی با چند ویژگی باشد. اگر روی یک عدد تنظیم شود، حداکثر n عنصر درونی تا زمانی که تمام ویژگی‌ها در breakLength جا شوند در یک خط ترکیب می‌شوند. عناصر کوتاه آرایه نیز کنار هم گروه‌بندی می‌شوند. | `false` (`true` در صورت فعال بودن `json`) |
| `maxArrayLength` | حداکثر تعداد عناصر Array، TypedArray، Map، Set، WeakMap و WeakSet را که هنگام قالب‌بندی نمایش داده می‌شوند مشخص می‌کند. برای نمایش همهٔ عناصر، آن را روی null یا Infinity قرار دهید. برای نمایش ندادن هیچ عنصری، روی 0 یا عدد منفی قرار دهید. وقتی `json` فعال، رنگ‌ها غیرفعال و `compact` روی true باشد نادیده گرفته می‌شود، زیرا خروجی JSON قابل Parse شدن تولید می‌شود. | `100` |
| `maxStringLength` | حداکثر تعداد کاراکترهایی را که هنگام قالب‌بندی نمایش داده می‌شوند مشخص می‌کند. برای نمایش همهٔ کاراکترها، روی null یا Infinity قرار دهید. برای نمایش ندادن هیچ کاراکتری، روی 0 یا عدد منفی قرار دهید. وقتی `json` فعال، رنگ‌ها غیرفعال و `compact` روی true باشد نادیده گرفته می‌شود، زیرا خروجی JSON قابل Parse شدن تولید می‌شود. | `10000` |
| `sorted` | در صورت فعال بودن، کلیدها را هنگام قالب‌بندی اشیا مرتب می‌کند. می‌تواند یک تابع مرتب‌سازی سفارشی نیز باشد. وقتی `json` فعال، رنگ‌ها غیرفعال و `compact` روی true باشد نادیده گرفته می‌شود، زیرا خروجی JSON قابل Parse شدن تولید می‌شود. | `false` |
| `depth` | تعداد سطوح بازگشتی را هنگام قالب‌بندی شیء مشخص می‌کند. برای بررسی اشیای بزرگ کاربردی است. برای پیمایش بازگشتی تا حداکثر اندازهٔ Call Stack مقدار Infinity یا null ارسال کنید. وقتی `json` فعال، رنگ‌ها غیرفعال و `compact` روی true باشد نادیده گرفته می‌شود، زیرا خروجی JSON قابل Parse شدن تولید می‌شود. | `5` |
| `showHidden` | اگر true باشد، Symbolها و ویژگی‌های غیرقابل‌شمارش شیء در نتیجهٔ قالب‌بندی‌شده گنجانده می‌شوند. عناصر WeakMap و WeakSet و همچنین ویژگی‌های Prototype تعریف‌شده توسط کاربر نیز در نتیجه گنجانده می‌شوند. | `false` |
| `redact` | ویژگی‌هایی که باید در مقادیری که Log می‌شوند پوشانده شوند، به‌صورت نام کلید (`'password'`) یا مسیرهای نقطه‌دار (`'user.password'`). بخش [پوشاندن مقادیر حساس](#پوشاندن-مقادیر-حساس) را ببینید. | `undefined` |
| `breakLength` | طولی که در آن مقادیر ورودی در چند خط شکسته می‌شوند. برای قالب‌بندی ورودی در یک خط (همراه با تنظیم «compact» روی true) آن را روی Infinity بگذارید. وقتی `json` فعال، رنگ‌ها غیرفعال و `compact` روی true باشد نادیده گرفته می‌شود، زیرا خروجی JSON قابل Parse شدن تولید می‌شود. | `Infinity` هنگام فعال بودن `compact`، یا وقتی رنگ‌ها غیرفعال باشند و `compact` به‌صراحت `false` نباشد؛ در غیر این صورت `80` |

#### ثبت Log در قالب JSON

ثبت Log در قالب JSON برای مشاهده‌پذیری برنامه و یکپارچه‌سازی با سیستم‌های مدیریت Log ضروری است. برای فعال کردن آن، یک نمونهٔ `ConsoleLogger` با ویژگی `json` روی `true` بسازید و آن را هنگام ایجاد نمونهٔ برنامه به‌عنوان مقدار ویژگی `logger` ارسال کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    json: true,
  }),
});
```

این پیکربندی Logها را در یک قالب JSON ساختاریافته چاپ می‌کند که یکپارچه‌سازی با سیستم‌های خارجی مانند Log Aggregatorها و پلتفرم‌های ابری را آسان‌تر می‌کند. برای مثال، پلتفرم‌هایی مانند **AWS ECS** (Elastic Container Service) به‌طور بومی از Logهای JSON پشتیبانی می‌کنند و قابلیت‌هایی مانند موارد زیر را فراهم می‌کنند:

- **فیلتر کردن Logها**: محدود کردن Logها بر اساس فیلدهایی مانند سطح Log، Timestamp یا Metadata سفارشی.
- **جست‌وجو و تحلیل**: استفاده از ابزارهای Query برای تحلیل و ردیابی روندهای رفتاری برنامه.

اگر از [NestJS Mau](https://mau.nestjs.com) استفاده می‌کنید، ثبت Log در قالب JSON همچنین امکان مشاهدهٔ Logها را در قالبی منظم و ساختاریافته فراهم می‌کند که به‌ویژه برای Debug و پایش کارایی بسیار مفید است.

> info **توجه** وقتی `json` روی `true` تنظیم شود، `ConsoleLogger` به‌صورت پیش‌فرض `colors` را `false` و `compact` را `true` قرار می‌دهد. با این دو مقدار، هر رکورد با `JSON.stringify()` Serialize می‌شود؛ بنابراین خروجی، JSON معتبر و عاری از نشانه‌های قالب‌بندی اضافی است. برای محیط توسعه می‌توانید به‌صراحت `colors` را روی `true` (یا `compact` را روی `false`) بگذارید. در این حالت رکوردها با `util.inspect()` مربوط به Node رندر می‌شوند که خواندن آن‌ها هنگام Debug محلی آسان‌تر است، اما خروجی دیگر کاملاً با قواعد JSON مطابقت ندارد.

هنگامی که ثبت Log در قالب JSON فعال باشد، خروجی Log به شکل زیر (در یک خط) خواهد بود:

```json
{
  "level": "log",
  "pid": 19096,
  "timestamp": 1607370779834,
  "message": "Starting Nest application...",
  "context": "NestFactory"
}
```

هر رکورد دارای فیلدهای زیر است:

- `level`: سطح Log.
- `pid`: شناسهٔ فرایند.
- `timestamp`: زمان نوشته شدن رکورد بر حسب میلی‌ثانیه از Unix Epoch. گزینه‌های `timestamp` و `prefix` و همچنین [قالب سفارشی Timestamp](#extend-built-in-logger) فقط روی خروجی متنی اعمال می‌شوند.
- `message`: پیام، دقیقاً همان‌گونه که به Logger ارسال شده است.
- `context`: Context مربوط به Logger، در صورت وجود.
- `stack`: Stack Trace ارسال‌شده به `error()`، در صورت وجود.
- `params`: [پارامترهای ساختاریافتهٔ Log](#structured-logging-params)، در صورت ارسال.

همانند حالت متنی، رکوردهای `error` در stderr و تمام سطوح دیگر در stdout نوشته می‌شوند.

#### پارامترهای ساختاریافتهٔ Log

پیام‌های Log اغلب نیاز دارند Metadata همراه خود داشته باشند: شناسهٔ کاربر، مدت‌زمان Request، یا Correlation ID. از NestJS نسخهٔ 12 به بعد، اشیای ساده‌ای که **پس از** اولین آرگومان پیام ارسال می‌شوند به‌عنوان پارامترهای ساختاریافته در نظر گرفته می‌شوند و به‌جای انتشار به‌عنوان رکوردهای جداگانه، به همان رکورد Log پیوست می‌شوند.

```typescript
const logger = new Logger('UserService');
logger.log('User created', { userId: 1, email: 'foo@bar.com' });
```

در حالت متنی، پارامترها به‌صورت درون‌خطی به همان خط قالب‌بندی‌شده اضافه می‌شوند:

```plaintext
[Nest] 3785  - 02/26/2026, 10:04:41 AM     LOG [UserService] User created { userId: 1, email: 'foo@bar.com' }
```

وقتی چند شیء ساده ارسال شود، در یک مجموعهٔ واحد از پارامترها ادغام می‌شوند:

```typescript
logger.log('Request handled', { method: 'GET' }, { path: '/api', duration: 42 });
```

```plaintext
[Nest] 3785  - 02/26/2026, 10:04:41 AM     LOG [UserService] Request handled { method: 'GET', path: '/api', duration: 42 }
```

در حالت JSON، پارامترها به‌صورت پیش‌فرض زیر کلید `params` قرار می‌گیرند:

```json
{
  "level": "log",
  "pid": 3785,
  "timestamp": 1772089691769,
  "message": "User created",
  "context": "UserService",
  "params": { "userId": 1, "email": "foo@bar.com" }
}
```

برای اینکه به‌جای آن، پارامترها در ریشهٔ شیء JSON پخش شوند (روشی که برخی Log Aggregatorها ترجیح می‌دهند)، گزینهٔ `flattenParams` را فعال کنید:

```typescript
new ConsoleLogger({ json: true, flattenParams: true });
```

```json
{
  "level": "log",
  "pid": 3785,
  "timestamp": 1772089691769,
  "message": "User created",
  "context": "UserService",
  "userId": 1,
  "email": "foo@bar.com"
}
```

گزینه‌های مرتبط با این قابلیت در `ConsoleLogger` عبارت‌اند از:

| گزینه | توضیحات | پیش‌فرض |
| --- | --- | --- |
| `structuredParams` | در صورت فعال بودن، اشیای ساده‌ای که پس از پیام Log می‌شوند به‌عنوان پارامتر به همان رکورد پیوست می‌شوند. | `true` |
| `flattenParams` | در صورت فعال بودن، پارامترها به‌جای قرار گرفتن زیر `params`، در ریشهٔ رکورد JSON پخش می‌شوند. پارامتری که کلید آن از قبل در رکورد استفاده شده باشد (مانند `message` یا `level`) حذف می‌شود. فقط در حالت JSON؛ نیازمند `structuredParams` است. | `false` |

> info **نکته** تنها **اشیای ساده** به‌عنوان پارامتر در نظر گرفته می‌شوند. آرایه‌ها، رشته‌ها، اعداد، نمونه‌های کلاس و `null` همچنان به‌عنوان پیام‌های جداگانه Log می‌شوند (رشته‌ای که به‌عنوان *آخرین* آرگومان ارسال شود همچنان به‌عنوان Context در نظر گرفته می‌شود)، و شیء ساده‌ای که به‌عنوان *نخستین* آرگومان ارسال شود همچنان به‌عنوان خود پیام تلقی می‌شود. برای بازگرداندن رفتار پیش از نسخهٔ 12، گزینهٔ `structuredParams: false` را تنظیم کنید.

#### پوشاندن مقادیر حساس

Headerها، بدنهٔ Requestها و خطاهای دریافتی از HTTP Clientها اغلب حاوی اطلاعات محرمانه‌اند. برای اینکه هنگام ارسال این داده‌ها به Logger، اطلاعات محرمانه در خروجی ظاهر نشود، ویژگی‌هایی را که باید پوشانده شوند در گزینهٔ `redact` فهرست کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    json: true,
    redact: ['password', 'authorization', 'user.token'],
  }),
});
```

```typescript
logger.log('User signed in', {
  userId: 1,
  password: 'secret',
  headers: { authorization: 'Bearer abc' },
});
// {"level":"log",...,"message":"User signed in","params":{"userId":1,"password":"[REDACTED]","headers":{"authorization":"[REDACTED]"}}}
```

نام بدون نقطه (`password`) با هر ویژگی‌ای به همین نام در هر عمقی مطابقت دارد. یک مسیر نقطه‌دار (`user.token`) نیز در هر عمقی، زمانی مطابقت دارد که آخرین کلیدهای منتهی به یک ویژگی دقیقاً همان کلیدها باشند. اندیس‌های آرایه نادیده گرفته می‌شوند؛ بنابراین `users.token` با `{{ '{' }} users: [{{ '{' }} token {{ '}' }}] {{ '}' }}` نیز مطابقت دارد. مقایسهٔ کلیدها بدون حساسیت به بزرگی و کوچکی حروف انجام می‌شود. برای استفاده از جایگزینی غیر از `"[REDACTED]"`، یک شیء ارسال کنید: `redact: {{ '{' }} paths: ['password'], censor: '***' {{ '}' }}`.

Redaction روی پارامترهای ساختاریافته و روی پیام‌هایی که رشته نیستند (اشیا، آرایه‌ها و خطاها، از جمله ویژگی `cause` آن‌ها)، در هر دو حالت متنی و JSON اعمال می‌شود. پیام‌های رشته‌ای، پیام خطا و Stack Trace عیناً چاپ می‌شوند؛ بنابراین اطلاعات محرمانه را درون آن‌ها قرار ندهید. مقادیری که Log می‌کنید هرگز تغییر نمی‌کنند: تنها اشیای موجود در مسیر رسیدن به یک ویژگی پوشانده‌شده کپی می‌شوند.

#### ثبت Log در محیط Production

ترکیب خروجی JSON و پارامترهای ساختاریافته، تنها با همین Logger داخلی، Logهایی در سطح Production در اختیارتان می‌گذارد:

```typescript
// main.ts
const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    json: true,
    logLevels: ['log', 'warn', 'error', 'fatal'],
  }),
});
```

```typescript
// orders.service.ts
@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  async capture(order: Order) {
    // ...
    this.logger.log('Payment captured', { orderId: order.id, amount: order.total });
  }
}
```

با نصب [NestJS Observe](#correlating-logs-with-requests)، هر خط نوشته‌شده در طول یک Request، بدون تغییر دادن حتی یک فراخوانی Log، Trace ID آن Request را نیز همراه دارد:

```json
{"level":"log","pid":66803,"timestamp":1789978166281,"message":"Payment captured","context":"OrdersService","params":{"orderId":"ord_8f2a","amount":4200},"traceId":"0199a3f2-7c1e-7b40-9d2a-5e8f1c3b7a64"}
```

همین یک خط را می‌توان بر اساس سطح و Context فیلتر کرد، بر اساس `orderId` جست‌وجو کرد و به سایر خطوط همان Request پیوند داد؛ یعنی همان کاری که بیشتر تیم‌ها برای آن یک Logger شخص ثالث نصب می‌کنند. Logها را به همین شکل روی stdout بنویسید و جمع‌آوری و ارسال آن‌ها را به پلتفرم (Docker، Kubernetes، ECS، Cloud Run و غیره) بسپارید. این کار چرخش فایل‌ها، Buffering و ارسال Log را از فرایند برنامهٔ شما خارج نگه می‌دارد.

> info **نکته** اگر Log Aggregator شما فقط فیلدهای سطح ریشه را Index می‌کند، `flattenParams: true` را تنظیم کنید تا `orderId` به‌جای `params.orderId` به‌صورت یک فیلد در سطح ریشه قرار گیرد.

#### استفاده از Logger برای ثبت Logهای برنامه

می‌توانید چند مورد از تکنیک‌های بالا را ترکیب کنید تا رفتار و قالب‌بندی یکدستی در هر دو بخش Logهای سیستمی Nest و Logهای رویدادها و پیام‌های خود برنامه داشته باشید.

یک رویهٔ خوب این است که در هر یک از Serviceهای خود یک نمونه از کلاس `Logger` از `@nestjs/common` بسازید و نام Service را به‌عنوان آرگومان `context` به Constructor مربوط به کلاس `Logger` ارسال کنید:

```typescript
import { Logger, Injectable } from '@nestjs/common';

@Injectable()
class MyService {
  private readonly logger = new Logger(MyService.name);

  doSomething() {
    this.logger.log('Doing something...');
  }
}
```

در پیاده‌سازی پیش‌فرض Logger، مقدار `context` درون کروشه چاپ می‌شود، مانند `NestFactory` در مثال زیر:

```bash
[Nest] 19096  - 12/08/2019, 7:12:59 AM     LOG [NestFactory] Starting Nest application...
```

اگر ساخت یک پیام پرهزینه است، به‌جای خود پیام تابعی ارسال کنید که آن را برمی‌گرداند. در قالب متنی پیش‌فرض، `ConsoleLogger` داخلی تنها زمانی این تابع را فراخوانی می‌کند که آن سطح فعال باشد؛ بنابراین یک خط `debug` غیرفعال هیچ هزینه‌ای ندارد:

```typescript
this.logger.debug(() => `Cache state: ${JSON.stringify(this.cache.dump())}`);
```

اگر یک Logger سفارشی از طریق `app.useLogger()` معرفی کنید، Nest به‌صورت داخلی از آن استفاده می‌کند و فراخوانی‌های انجام‌شده از طریق نمونه‌های `Logger` به آن واگذار می‌شوند. کد شما مستقل از پیاده‌سازی باقی می‌ماند و می‌توانید با فراخوانی `app.useLogger()`، Logger پیش‌فرض را با Logger خود جایگزین کنید.

برای مثال، اگر مراحل بخش <a href="/application/logger#dependency-injection">Dependency Injection</a> در ادامه را دنبال کنید و `app.useLogger(app.get(MyLogger))` را فراخوانی کنید، فراخوانی‌های بعدی `this.logger.log()` از درون `MyService` باعث می‌شوند متد `log()` روی نمونهٔ `MyLogger` فراخوانی شود.

این روش برای بیشتر موارد کافی است. اگر به سفارشی‌سازی بیشتری (مانند افزودن و فراخوانی متد‌های سفارشی) نیاز دارید، بخش <a href="/application/logger#injecting-a-custom-logger">تزریق یک Logger سفارشی</a> را ببینید.

#### Logها با Timestamp

برای چاپ اختلاف Timestamp در کنار هر پیامی که Log می‌شود، تنظیم اختیاری `timestamp: true` را هنگام ایجاد نمونهٔ Logger ارسال کنید:

```typescript
import { Logger, Injectable } from '@nestjs/common';

@Injectable()
class MyService {
  private readonly logger = new Logger(MyService.name, { timestamp: true });

  doSomething() {
    this.logger.log('Doing something with timestamp here ->');
  }
}
```

این کد خروجی‌ای در قالب زیر تولید می‌کند:

```bash
[Nest] 19096  - 04/19/2024, 7:12:59 AM     LOG [MyService] Doing something with timestamp here -> +5ms
```

به `+5ms` در انتهای خط توجه کنید. این مقدار نشان می‌دهد از زمان ثبت خط قبلی در این فرایند چقدر گذشته است. فرقی نمی‌کند آن خط را همین Logger نوشته باشد یا `ConsoleLogger` دیگری.

#### پیاده‌سازی سفارشی

می‌توانید با تنظیم ویژگی `logger` روی شیئی که Interface `LoggerService` را پیاده‌سازی می‌کند، یک پیاده‌سازی سفارشی Logger برای ثبت Logهای سیستمی در اختیار Nest قرار دهید. برای مثال، می‌توانید به Nest بگویید از شیء سراسری `console` در JavaScript (که Interface `LoggerService` را پیاده‌سازی می‌کند) به شکل زیر استفاده کند:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: console,
});
await app.listen(process.env.PORT ?? 3000);
```

برای پیاده‌سازی Logger سفارشی خود، هر یک از متد‌های Interface `LoggerService` را مطابق زیر پیاده‌سازی کنید:

```typescript
import { LoggerService, LogLevel, Injectable } from '@nestjs/common';

@Injectable()
export class MyLogger implements LoggerService {
  /**
   * Write a 'log' level log.
   */
  log(message: any, ...optionalParams: any[]) {}

  /**
   * Write a 'fatal' level log.
   */
  fatal(message: any, ...optionalParams: any[]) {}

  /**
   * Write an 'error' level log.
   */
  error(message: any, ...optionalParams: any[]) {}

  /**
   * Write a 'warn' level log.
   */
  warn(message: any, ...optionalParams: any[]) {}

  /**
   * Write a 'debug' level log.
   */
  debug?(message: any, ...optionalParams: any[]) {}

  /**
   * Write a 'verbose' level log.
   */
  verbose?(message: any, ...optionalParams: any[]) {}

  /**
   * Set the enabled log levels. Called by `app.useLogger()`
   * when it's given an array of levels.
   */
  setLogLevels?(levels: LogLevel[]) {}
}
```

Nest آرگومان‌های یک فراخوانی را مستقیماً به Logger شما منتقل می‌کند؛ بنابراین در `error()` بسته به نحوهٔ فراخوانی، یک جایگاه ممکن است به Stack Trace یا Context اختصاص یابد. یک نمونهٔ `Logger` که با یک Context ساخته شده است، آن را به‌عنوان آخرین آرگومان اضافه می‌کند و وقتی `error()` تنها با پیام فراخوانی شده باشد، ابتدا `undefined` را در جایگاه Stack قرار می‌دهد:

| فراخوانی | مقدار `optionalParams` دریافت‌شده توسط `error()` |
| --- | --- |
| `Logger.error('Failed', err.stack)` | `[err.stack]` |
| `Logger.error('Failed', 'MyService')` | `['MyService']` |
| `new Logger('MyService').error('Failed')` | `[undefined, 'MyService']` |
| `new Logger('MyService').error('Failed', err.stack)` | `[err.stack, 'MyService']` |
| `new Logger('MyService').error(err)` | `[undefined, 'MyService']` |

وقتی یک آرگومان اضافی وجود داشته باشد، می‌تواند هر کدام از این دو باشد. `ConsoleLogger` داخلی یک رشته را زمانی به‌عنوان Stack Trace در نظر می‌گیرد که شامل Stack Frameها باشد (خطی با تورفتگی مانند `at bootstrap (main.ts:8:9)` پس از خط اول)، و در غیر این صورت آن را Context تلقی می‌کند. وقتی دو آرگومان اضافی وجود داشته باشد، به‌ترتیب Stack Trace (یا `undefined`) و Context هستند. وقتی پیام خود یک خطا باشد، مانند آخرین ردیف، Stack Trace روی خود شیء خطا قرار دارد (`message.stack`). Exception Filterهای Nest، Exceptionهای مدیریت‌نشده را به همین شکل و با Context `'ExceptionsHandler'` Log می‌کنند.

سپس می‌توانید نمونه‌ای از `MyLogger` را از طریق ویژگی `logger` در شیء گزینه‌های برنامهٔ Nest ارسال کنید:

```typescript
const app = await NestFactory.create(AppModule, {
  logger: new MyLogger(),
});
await app.listen(process.env.PORT ?? 3000);
```

این تکنیک با وجود سادگی، از Dependency Injection برای کلاس `MyLogger` استفاده نمی‌کند. این موضوع می‌تواند به‌ویژه در تست‌نویسی چالش‌هایی ایجاد کند و قابلیت استفادهٔ مجدد `MyLogger` را محدود کند. برای راهکار بهتر، بخش <a href="/application/logger#dependency-injection">Dependency Injection</a> در ادامه را ببینید.

#### گسترش Logger داخلی

به‌جای نوشتن یک Logger از صفر، ممکن است بتوانید با ارث‌بری از کلاس داخلی `ConsoleLogger` و جایگزینی بخش‌های دلخواه از رفتار پیاده‌سازی پیش‌فرض، نیازهای خود را برطرف کنید:

```typescript
import { ConsoleLogger } from '@nestjs/common';

export class MyLogger extends ConsoleLogger {
  error(message: any, ...optionalParams: any[]) {
    // add your tailored logic here
    super.error(message, ...optionalParams);
  }
}
```

Stack Trace و Context همان‌طور که در بخش <a href="/application/logger#custom-implementation">پیاده‌سازی سفارشی</a> فهرست شده است به `optionalParams` می‌رسند.

همین رویکرد قالب Timestamp را نیز تغییر می‌دهد. برای مثال، برای چاپ Timestampهای ISO 8601 به‌جای تاریخی که مطابق Locale قالب‌بندی شده است، متد protected `getTimestamp()` را جایگزین کنید:

```typescript
import { ConsoleLogger } from '@nestjs/common';

export class IsoTimestampLogger extends ConsoleLogger {
  protected getTimestamp() {
    return new Date().toISOString();
  }
}
```

```bash
[Nest] 19096  - 2026-09-28T06:46:17.869Z     LOG [NestFactory] Starting Nest application...
```

این تغییر فقط روی خروجی متنی اعمال می‌شود. در [ثبت Log در قالب JSON](#ثبت-log-در-قالب-json)، فیلد `timestamp` همیشه بر حسب میلی‌ثانیه از Unix Epoch است.

می‌توانید از چنین Logger گسترش‌یافته‌ای در Feature Moduleهای خود همان‌طور که در بخش <a href="/application/logger#using-the-logger-for-application-logging">استفاده از Logger برای ثبت Logهای برنامه</a> در بالا توضیح داده شد استفاده کنید.

می‌توانید با ارسال نمونه‌ای از Logger گسترش‌یافتهٔ خود از طریق ویژگی `logger` در شیء گزینه‌های برنامه (همان‌طور که در بخش <a href="/application/logger#custom-implementation">پیاده‌سازی سفارشی</a> بالا نشان داده شد) یا با استفاده از تکنیک بخش <a href="/application/logger#dependency-injection">Dependency Injection</a> در ادامه، به Nest بگویید از آن برای ثبت Logهای سیستمی استفاده کند. در این صورت، همان‌طور که در کد نمونهٔ بالا نشان داده شده است، `super` را فراخوانی کنید تا فراخوانی متد Log به کلاس والد (داخلی) واگذار شود و Nest بتواند همچنان از قابلیت‌های داخلی مورد انتظار خود استفاده کند.

<app-banner-courses></app-banner-courses>

#### Dependency Injection

برای قابلیت‌های پیشرفته‌تر ثبت Log، از Dependency Injection بهره ببرید. برای مثال، ممکن است بخواهید `ConfigService` را برای سفارشی‌سازی به Logger خود تزریق کنید و سپس Logger سفارشی خود را به سایر Controllerها و/یا Providerها تزریق کنید. برای فعال کردن Dependency Injection برای Logger سفارشی، یک کلاس بسازید که `LoggerService` را پیاده‌سازی کند و آن کلاس را به‌عنوان یک Provider در یک Module ثبت کنید. برای مثال، می‌توانید:

1. کلاس `MyLogger` را تعریف کنید که یا از `ConsoleLogger` داخلی ارث ببرد یا آن را به‌طور کامل جایگزین کند، همان‌طور که در بخش‌های قبلی نشان داده شد. مطمئن شوید Interface `LoggerService` را پیاده‌سازی کرده‌اید.
2. یک `LoggerModule` مطابق زیر بسازید و `MyLogger` را از آن Module ارائه دهید.

```typescript
import { Module } from '@nestjs/common';
import { MyLogger } from './my-logger.service.js';

@Module({
  providers: [MyLogger],
  exports: [MyLogger],
})
export class LoggerModule {}
```

با این ساختار، Logger سفارشی شما در دسترس هر Module دیگری قرار می‌گیرد. از آنجا که کلاس `MyLogger` بخشی از یک Module است، می‌تواند از Dependency Injection استفاده کند (برای مثال برای تزریق `ConfigService`). یک گام دیگر لازم است تا Nest از این Logger سفارشی برای ثبت Logهای سیستمی (مانند راه‌اندازی و مدیریت خطاها) استفاده کند.

از آنجا که نمونه‌سازی برنامه (`NestFactory.create()`) بیرون از Context هر Module انجام می‌شود، در چرخهٔ معمول Dependency Injection هنگام مقداردهی اولیه قرار نمی‌گیرد. بنابراین باید مطمئن شوید دست‌کم یکی از Moduleهای برنامه `LoggerModule` را Import کرده است تا Nest یک نمونهٔ Singleton از کلاس `MyLogger` بسازد.

سپس می‌توانید با ساختار زیر به Nest بگویید از همان نمونهٔ Singleton مربوط به `MyLogger` استفاده کند:

```typescript
const app = await NestFactory.create(AppModule, {
  bufferLogs: true,
});
app.useLogger(app.get(MyLogger));
await app.listen(process.env.PORT ?? 3000);
```

> info **توجه** در مثال بالا، `bufferLogs` روی `true` تنظیم شده است تا تمام Logها تا زمان متصل شدن یک Logger سفارشی (در اینجا `MyLogger`) در یک Buffer نگهداری شوند. با فعال بودن `autoFlushLogs` (حالت پیش‌فرض)، Nest خودکار Buffer را Flush می‌کند: یک برنامهٔ HTTP (یا Microservice) هنگام شروع به گوش دادن در `app.listen()` آن را Flush می‌کند و یک [Application Context](/standalone-applications) مستقل هنگام فراخوانی `app.useLogger()` آن را Flush می‌کند. اگر مقداردهی اولیه ناموفق باشد، Nest بلافاصله آن را Flush می‌کند. وقتی Nest نتواند یک Provider بسازد (برای مثال به دلیل پرتاب خطا در Factory آن)، برای چاپ Buffer و خطا به `ConsoleLogger` اصلی بازمی‌گردد. وقتی یک Lifecycle Hook مانند `onModuleInit()` Reject شود، Nest، محتوای Buffer را از طریق Logger متصل‌شدهٔ شما (یا اگر هنوز هیچ Logger دیگری متصل نشده باشد، از طریق Logger اصلی) چاپ می‌کند، اما خود خطا را Log نمی‌کند: فراخوانی‌ای که مقداردهی اولیه را آغاز کرده است، مانند `app.listen()`، با آن خطا Reject می‌شود. برای اینکه Buffer را خودتان با `app.flushLogs()` (یا Static متد `Logger.flush()`) Flush کنید، `autoFlushLogs` را روی `false` بگذارید.

در اینجا، متد `get()` از نمونهٔ `NestApplication` نمونهٔ Singleton مربوط به `MyLogger` را بازیابی می‌کند. این تکنیک در واقع روشی برای «تزریق» یک نمونهٔ Logger برای استفاده در Nest است. فراخوانی `app.get()` به این وابسته است که آن نمونه ابتدا از طریق Import کردن Module، همان‌طور که در بالا توضیح داده شد، ایجاد شده باشد.

همچنین می‌توانید این Provider یعنی `MyLogger` را به Feature کلاس‌های خود تزریق کنید تا رفتار ثبت Log در هر دو بخش Logهای سیستمی Nest و Logهای برنامه یکدست باشد. برای اطلاعات بیشتر بخش‌های <a href="/application/logger#using-the-logger-for-application-logging">استفاده از Logger برای ثبت Logهای برنامه</a> و <a href="/application/logger#injecting-a-custom-logger">تزریق یک Logger سفارشی</a> در ادامه را ببینید.

> warning **هشدار** اگر یک Factory مربوط به Provider یا یک Lifecycle Hook خودش `process.exit()` را فراخوانی کند (برای مثال پس از ناموفق بودن بررسی اتصال)، یا یکی از مراحل راه‌اندازی هرگز به پایان نرسد (مانند اتصالی که مدام تلاش مجدد می‌کند)، هیچ چیزی از درون Buffer چاپ نمی‌شود؛ حتی وقتی فرایند را با `Ctrl+C` متوقف کنید. به‌جای آن خطا پرتاب کنید تا مقداردهی اولیه ناموفق شود و Nest این Buffer را Flush کند.

هنگامی که Logهای راه‌اندازی باید همیشه قابل‌مشاهده باشند، حتی اگر فرایند خارج شود یا متوقف بماند، آن‌ها را Buffer نکنید: یک نمونهٔ Logger را به‌عنوان گزینهٔ `logger` به `NestFactory.create()` ارسال کنید (همان‌طور که در [پیاده‌سازی سفارشی](#پیادهسازی-سفارشی) نشان داده شد) تا Nest هر خط را به‌محض ثبت شدن تحویل آن دهد. این نمونه بیرون از سیستم Dependency Injection ساخته می‌شود؛ بنابراین نمی‌تواند Providerهایی مانند `ConfigService` را تزریق کند.

#### تزریق یک Logger سفارشی

برای شروع، Logger داخلی را با کدی مشابه زیر گسترش دهید. گزینهٔ `scope` که به‌عنوان Metadata پیکربندی برای Subclass `ConsoleLogger` ارسال شده است، Scope نوع [Transient](/fundamentals/injection-scopes) را مشخص می‌کند تا هر مصرف‌کننده نمونهٔ اختصاصی Logger خود را دریافت کند. این موضوع مهم است، زیرا هر Module از طریق `setContext()` یک Context یکتا روی Logger خود تنظیم می‌کند؛ با یک Singleton، این فراخوانی Context را در سراسر برنامه بازنویسی می‌کرد. در این مثال، متد‌های جداگانهٔ `ConsoleLogger` (مانند `log()`، `warn()` و غیره) را گسترش نداده‌ایم، اما می‌توانید این کار را انجام دهید.

```typescript
import { Injectable, Scope, ConsoleLogger } from '@nestjs/common';

@Injectable({ scope: Scope.TRANSIENT })
export class MyLogger extends ConsoleLogger {
  customLog() {
    this.log('Please feed the cat!');
  }
}
```

سپس یک `LoggerModule` با ساختاری مانند زیر بسازید:

```typescript
import { Module } from '@nestjs/common';
import { MyLogger } from './my-logger.service.js';

@Module({
  providers: [MyLogger],
  exports: [MyLogger],
})
export class LoggerModule {}
```

در گام بعد، `LoggerModule` را در Feature Module خود Import کنید. از آنجا که `MyLogger` از `ConsoleLogger` ارث می‌برد، می‌توانید از متد `setContext()` آن استفاده کنید و کار با Logger سفارشی آگاه از Context را مطابق زیر شروع کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { MyLogger } from './my-logger.service.js';

@Injectable()
export class CatsService {
  private readonly cats: Cat[] = [];

  constructor(private myLogger: MyLogger) {
    // Due to transient scope, CatsService has its own unique instance of MyLogger,
    // so setting context here will not affect other instances in other services
    this.myLogger.setContext('CatsService');
  }

  findAll(): Cat[] {
    // You can call all the default methods
    this.myLogger.warn('About to return cats!');
    // And your custom methods
    this.myLogger.customLog();
    return this.cats;
  }
}
```

`MyLogger` سایر بخش‌های API مربوط به `ConsoleLogger` را نیز به ارث می‌برد: `resetContext()` مقدار Context ارسال‌شده به Constructor را بازیابی می‌کند و `isLevelEnabled('debug')` مشخص می‌کند آیا یک سطح در حال حاضر فعال است یا خیر تا بتوانید از آماده‌سازی داده برای خطی که دور انداخته می‌شود صرف‌نظر کنید.

در نهایت، در فایل `main.ts` مطابق زیر به Nest بگویید از یک نمونهٔ Logger سفارشی استفاده کند. این مثال رفتار Logger را (با جایگزینی متد‌های `ConsoleLogger` مانند `log()`، `warn()` و غیره) تغییر نمی‌دهد، بنابراین این مرحله در اینجا کاملاً ضروری نیست. اما اگر منطق سفارشی به آن متد‌ها اضافه کنید و بخواهید Nest از همان پیاده‌سازی استفاده کند، این مرحله **ضروری** است.

```typescript
const app = await NestFactory.create(AppModule, {
  bufferLogs: true,
});
app.useLogger(new MyLogger());
await app.listen(process.env.PORT ?? 3000);
```

> info **نکته** به‌عنوان جایگزین، به‌جای تنظیم `bufferLogs` روی `true`، می‌توانید Logger را به‌طور موقت با گزینهٔ `logger: false` غیرفعال کنید. توجه داشته باشید که اگر `logger: false` را به `NestFactory.create()` ارسال کنید، تا زمانی که `useLogger()` را فراخوانی نکنید هیچ چیزی Log نمی‌شود و ممکن است خطاهای مهم مقداردهی اولیه را از دست بدهید. اگر برایتان مهم نیست چند پیام اولیه با Logger پیش‌فرض Log شوند، گزینهٔ `logger: false` را حذف کنید.

#### همبسته‌سازی Logها با Requestها

متمرکز کردن Logها مشکل ذخیره‌سازی را حل می‌کند، نه بررسی و عیب‌یابی را. به‌محض اینکه همهٔ نمونه‌ها Logهایشان را به یک محل ارسال کنند، بخش دشوار ماجرا بازسازی یک Request *واحد* از میان هزاران خط درهم‌تنیده می‌شود. به همین دلیل بخش بزرگی از Debug در محیط Production در واقع صرف تولید یک Correlation ID و انتقال آن به تمام فراخوانی‌های Log می‌شود، به این امید که در هیچ مرحله‌ای از مسیر، ارسال آن فراموش نشده باشد.

[NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') این زحمت را از میان برمی‌دارد. گزینهٔ `forwardLogs` را روشن کنید تا هر خط نوشته‌شده از طریق `Logger` در Nest به‌همراه همان Trace که در آن نوشته شده است، ثبت شود:

```typescript
ObserveModule.forRoot({
  serviceId: 'orders-api',
  forwardLogs: true,
});
```

دقیقاً مانند قبل `this.logger.log()` را با پارامتر `orderId` فراخوانی می‌کنید: نه نیازی به تولید Correlation ID است و نه نیازی به عبور دادن شیء Context از لایهٔ Service. سپس در صفحهٔ اجرا، Logهای همان Request روی محور زمان Trace نمایش داده می‌شوند و هر خط در کنار Span فعال در لحظهٔ ثبت آن قرار می‌گیرد؛ بنابراین موضوعی مانند «هشدار تلاش مجدد *پیش از* Timeout رخ داد، نه پس از آن» را می‌توانید مستقیماً ببینید، به‌جای اینکه از روی Timestampها در سه جریان Log مختلف حدس بزنید.

پارامترهای ساختاریافتهٔ Log نیز منتقل می‌شوند؛ بنابراین `orderId` به‌جای ادغام شدن درون متن پیام، به‌صورت یک فیلد قابل‌جست‌وجو باقی می‌ماند. خطوط Log به‌تنهایی قابلیت تعریف هشدار نیز دارند؛ برای مثال: «وقتی `payment declined` در 15 دقیقه بیش از 10 بار ظاهر شد به من اطلاع بده».

اگر ترجیح می‌دهید محتوای Log را در Log Aggregator خودتان نگه دارید، نیازی به ارسال آن‌ها ندارید. حتی با خاموش بودن `forwardLogs`، SDK رفتار `ConsoleLogger` را به‌گونه‌ای گسترش می‌دهد که هر خط نوشته‌شده در طول یک Request Trace ID همان Request را همراه داشته باشد: در انتهای خط در قالب پیش‌فرض (`   Trace ID: <id>`، پس از پیام) و به‌صورت فیلد `traceId` هنگام فعال بودن [ثبت Log در قالب JSON](#ثبت-log-در-قالب-json):

```json
{"level":"log","pid":66803,"timestamp":1789978166281,"message":"Payment captured","context":"OrdersService","traceId":"0199a3f2-7c1e-7b40-9d2a-5e8f1c3b7a64"}
```

همین شناسه برای پرش از یک خط در ابزار فعلی شما به Trace کامل در داشبورد کافی است. این ویژگی به‌صورت پیش‌فرض فعال است و با گزینهٔ `attachTraceIdToLogs` کنترل می‌شود (بخش [همبسته‌سازی Trace](/observability/sdk#trace-correlation) را ببینید). خطوط نوشته‌شده بیرون از یک Request (برای مثال هنگام راه‌اندازی) بدون تغییر باقی می‌مانند. این قابلیت تنها روی `ConsoleLogger` داخلی Nest اعمال می‌شود؛ بنابراین اگر آن را با یک [Logger خارجی](#use-external-logger) جایگزین کنید، شناسه را خودتان با `TracerService.currentTraceId()` بخوانید. برای تنظیمات ارسال و Redaction به [مرجع SDK](/observability/sdk#logs) مراجعه کنید.

Trace ID تنها چیزی نیست که در طول عمر یک Request باقی می‌ماند. SDK برای هر Request، Job و پیامی که Instrument می‌کند یک مخزن `AsyncLocalStorage` نگه می‌دارد و `TracerService` آن را از طریق `setAttribute()` و `getAttribute()` در دسترس قرار می‌دهد. این مخزن جای مناسبی برای نگهداری اطلاعات کاربر یا Tenant است که Request از طرف او ارسال شده است. در هر مرحله از ادامهٔ پردازش می‌توانید این اطلاعات را بخوانید، بدون اینکه لازم باشد آن‌ها را به تک‌تک فراخوانی‌ها منتقل کنید. بخش [ویژگی‌های Request-scoped](/observability/manual-instrumentation#request-scoped-attributes) و همچنین دستورالعمل [Async Local Storage](/recipes/async-local-storage) را برای مقایسه با مخزنی که خودتان راه‌اندازی می‌کنید ببینید.

#### استفاده از Logger خارجی

همان‌طور که بخش [ثبت Log در محیط Production](#ثبت-log-در-محیط-production) نشان می‌دهد، Logger داخلی به‌تنهایی ثبت Log ساختاریافته و متمرکز را برای بیشتر برنامه‌ها پوشش می‌دهد. با این حال برخی نیازمندی‌ها همچنان به یک کتابخانه اختصاصی مانند [Pino](https://github.com/pinojs/pino) یا [Winston](https://github.com/winstonjs/winston) نیاز دارند: چند Transport درون‌فرایندی (فایل‌ها، syslog، HTTP)، Serializerهای سفارشی، یا کمترین سربار ممکن در Serviceهایی که حجم بسیار بالایی Log تولید می‌کنند. مانند هر برنامهٔ استاندارد Node.js، می‌توانید از این Moduleها در Nest به‌طور کامل بهره ببرید: Interface `LoggerService` را همان‌طور که در [پیاده‌سازی سفارشی](#پیادهسازی-سفارشی) توضیح داده شد پیاده‌سازی کنید، یا از یک یکپارچه‌سازی آمادهٔ جامعهٔ کاربری استفاده کنید.
