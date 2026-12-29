### Instrumentation دستی

بخش عمدهٔ SDK به‌صورت Instrumentation خودکار است: یک بار آن را پیکربندی می‌کنید و خودش تصمیم می‌گیرد چه چیزهایی را ثبت کند. `TracerService` نیمهٔ دستی آن است. آن را در هر جایی از برنامهٔ خود تزریق کنید تا درون یک Request در حال Trace، Span اضافه کنید، Context را به آن Request پیوند دهید، خطاهایی را که خودتان مدیریت کرده‌اید ضبط کنید و Metricهای اختصاصی خودتان را گزارش دهید.

```typescript
@@filename(cats.service)
import { Injectable } from '@nestjs/common';
import { TracerService } from '@nestjs/observe';

@Injectable()
export class CatsService {
  constructor(private readonly tracerService: TracerService) {}
}
```

`ObserveModule.forRoot()` یک Module سراسری ثبت می‌کند که `TracerService` را Export می‌کند؛ بنابراین می‌توانید آن را در هر Module بدون Import کردن مجدد `ObserveModule` تزریق کنید. (`forRootAsync()` نیز سراسری است، مگر اینکه `global: false` را ارسال کنید.) هر متد، Trace را از Async Context جاری می‌خواند. خارج از یک Request، Job یا سایر Operationهای Instrument شده هیچ Trace برای اتصال وجود ندارد، بنابراین چیزی ثبت نمی‌شود: `createSpan()`، Callback خود را بدون Trace اجرا می‌کند، `activeSpan()` به یک Span Resolve می‌شود که چیزی ثبت نمی‌کند، `setAttribute()` کاری انجام نمی‌دهد، `getAttribute()` مقدار `undefined` برمی‌گرداند، `captureError()` چیزی ثبت نمی‌کند و یک بار هشدار Log می‌کند، و `currentTraceId()` مقدار `null` برمی‌گرداند. پیش از SDK نسخهٔ 0.3.27، این فراخوانی‌ها خطا پرتاب می‌کردند. [Metricهای سفارشی](#metricهای-سفارشی) به یک Trace گره نخورده‌اند و در هر جایی کار می‌کنند.

#### ساخت Spanها

متد `createSpan(name, callback)`، Callback را درون یک Span جدید و تودرتو زیر Span فعال فعلی اجرا می‌کند و یک Promise از مقدار بازگشتی Callback برمی‌گرداند. مدت‌زمان Span برابر با مدت‌زمان Callback است؛ بنابراین هر چیزی را که می‌خواهید اندازه‌گیری شود `await` کنید:

```typescript
@@filename(cats.service)
async findOne(id: string, activeUser: ActiveUserData) {
  return this.tracerService.createSpan('cats.findOne', async (span) => {
    span.addTags({ userId: activeUser.sub, catId: id });
    return this.catsRepository.findOne(id);
  });
}
```

Spanها بر اساس Call Stack تودرتو می‌شوند: فراخوانی `createSpan()` درون Callback یک `createSpan()` دیگر به فرزند آن تبدیل می‌شود که Waterfall موجود در صفحهٔ جزئیات Trace را تولید می‌کند. Callback می‌تواند همگام یا ناهمزمان باشد. Spanهایی که به‌صورت خودکار Instrument شده‌اند (متد‌های Controller، Providerها، فراخوانی‌های پایگاه‌داده) و Spanهای سفارشی شما یک درخت مشترک دارند؛ بنابراین Span دارای نام دلخواه شما دقیقاً در همان جایی ظاهر می‌شود که نسبت به بقیه اجرا شده است.

آرگومان `span` یک `TraceSpanDelegate` است. متد `addTags(tags)` آن (یا `setTag(key, value)` برای یک مورد واحد) جفت‌های کلید-مقدار را تنها به همان Span متصل می‌کند. مانند گزینهٔ `tags` که در بخش [SDK → Tagها و Attributeهای سفارشی](/observability/sdk#tags-and-custom-attributes) شرح داده شده، این مقادیر قابل جست‌وجو هستند و روی Span در نمای Trace نمایش داده می‌شوند. تفاوت در دامنه است: آن گزینه تمام Requestها را پوشش می‌دهد، درحالی‌که این Tagها یک Span را پوشش می‌دهند.

متد `activeSpan()` بدون ساختن یک Span جدید به `TraceSpanDelegate` مربوط به Span فعال فعلی Resolve می‌شود. از آن برای افزودن Tag به Span دربرگیرنده از درون کدی استفاده کنید که خودش آن را نساخته است:

```typescript
const span = await this.tracerService.activeSpan();
span.addTags({ cacheHit: 'false' });
```

اگر هیچ Span فعالی وجود نداشته باشد، به یک Span Resolve می‌شود که چیزی ثبت نمی‌کند و Tagهای اضافه‌شده به آن دور ریخته می‌شوند.

<figure><img src="https://www.observe.nestjs.com/docs/sdk/spans.webp" alt="Spanها" /></figure>

> info **نکته** نمای تحلیلی **Spans** داده‌ها را بر اساس نام Span و در تمام Routeهایی که آن‌ها را فراخوانی می‌کنند تجمیع می‌کند. نام‌هایی انتخاب کنید که کار انجام‌شده را توصیف کنند (`orders.recalculate`، `cache.lookup`) نه فراخوانی‌کننده را، تا داشبورد بتواند به شما بگوید آیا کاری همه‌جا کند است یا تنها از یک Endpoint.

#### ضبط خطاهای مدیریت‌شده

خطاهایی که از یک Controller، Job یا Span به بیرون منتشر می‌شوند به‌صورت خودکار ثبت می‌شوند. `captureError()` برای خطاهایی است که منتشر نمی‌شوند: هر چیزی که Catch و مدیریت کرده‌اید اما همچنان می‌خواهید در داشبورد دیده شود:

```typescript
try {
  await this.billing.sync(accountId);
} catch (error) {
  await this.tracerService.captureError(error as Error, {
    accountId,
    retryable: 'true',
  });
}
```

این خطا همراه با Tagهای اختیاری ثبت‌شده کنار آن به Trace فعلی متصل می‌شود و در صورت فعال بودن [`sourceContext`](/observability/sdk#error-source-context)، مانند سایر خطاهای ضبط‌شده، بافت کد منبع را نیز دریافت می‌کند.

#### Attributeهای در سطح Request

متد‌های `setAttribute(key, value)` و `getAttribute(key)` در Context Store اختصاصی Trace می‌نویسند و از آن می‌خوانند. مقادیر آن تا پایان عمر Request حفظ می‌شوند و از هر جایی در لایه‌های پایین‌دستی، بدون نیاز به عبور دادن آن‌ها از پارامترهای تک‌تک توابع، قابل خواندن هستند:

```typescript
this.tracerService.setAttribute('tenantId', tenant.id);
// ...later, in a different service on the same request
const tenantId = this.tracerService.getAttribute('tenantId');
```

متد `getAttribute()` برای کلیدی که هرگز تنظیم نشده و همچنین خارج از Context یک Trace (جایی که `setAttribute()` کاری انجام نمی‌دهد) مقدار `undefined` برمی‌گرداند. اگر یک Attribute در یک Guard، Interceptor یا هر فراخوانی Trace شدهٔ دیگری تنظیم شود، تا پایان Request باقی می‌ماند.

Trace ID نیز در همین Store نگهداری می‌شود؛ بنابراین `getAttribute(traceIdKey)`، Trace ID فعلی را بازیابی می‌کند، مثلاً برای همبستگی با یک سامانهٔ خارجی یا [انتشار آن به Service دیگری](/observability/distributed-tracing). متد `currentTraceId()` شکل کوتاه همان جست‌وجو است و خارج از Context یک Trace مقدار `null` برمی‌گرداند.

برای تعیین Type این Store، ساختار آن را به‌عنوان نخستین آرگومان Type به `TracerService` ارسال کنید. سپس کلیدها و مقادیر، از جمله مسیرهای تودرتو، بر اساس آن بررسی می‌شوند:

```typescript
interface RequestStore {
  tenantId: string;
  flags: { betaCheckout: boolean };
}

@Injectable()
export class CheckoutService {
  constructor(private readonly tracerService: TracerService<RequestStore>) {}

  enableBeta() {
    this.tracerService.setAttribute('flags.betaCheckout', true);
  }
}
```

> info **نکته** `ObserveModule` نمونهٔ `AsyncLocalStorage` را که Trace Context را نگه می‌دارد نیز با استفاده از کلاس `AsyncLocalStorage` به‌عنوان Injection Token، Export می‌کند. Store هر Operation یک `Map` است که می‌توانید مستقیماً در آن بنویسید و از آن بخوانید؛ `setAttribute()`/`getAttribute()` دسترسی به آن را با حفظ Type فراهم می‌کنند. اگر در حال حاضر از الگوی شرح‌داده‌شده در راهنمای [Async Local Storage](/recipes/async-local-storage) استفاده می‌کنید، این Store می‌تواند جایگزین نمونهٔ دستی شما شود: مقادیر خود را در `Map` آن نگه دارید و باز کردن Store را به SDK بسپارید، زیرا فراخوانی `run()` یا `enterWith()` با Store اختصاصی خودتان باعث می‌شود این Store جایگزین Store مربوط به Operation شود. اگر Store جداگانه‌ای هم دارید، برای ثبت آن به‌جای کلاس `AsyncLocalStorage` از Token اختصاصی خودتان استفاده کنید.

#### Metricهای سفارشی

سه نوع Metric در دسترس است که هر کدام با نام ساخته می‌شوند (یا اگر آن نام از پیش وجود داشته باشد، بازیابی می‌شوند). آن‌ها به بخش **Custom** داشبورد گزارش می‌شوند و می‌توانید مانند هر Metric داخلی دیگری روی آن‌ها Alert تنظیم کنید.

برخلاف متد‌های بالا، Metricها به یک Trace گره نخورده‌اند؛ بنابراین می‌توانید آن‌ها را از هر جایی، از جمله کد راه‌اندازی و خاموش شدن، Hookهای `onModuleInit()` و Cron Jobها گزارش کنید.

| متد       | کاربرد                                                                        | متد گزارش‌دهی |
| --------- | -------------------------------------------------------------------------- | ---------------- |
| `counter` | مقادیری که تنها افزایش می‌یابند: Requestهای پاسخ‌داده‌شده، سفارش‌های ثبت‌شده، تلاش‌های مجدد | `increment()`    |
| `gauge`   | مقادیری که بالا و پایین می‌روند: عمق Queue، اتصال‌های فعال، نسبت Cache         | `increment()`، `decrement()`، `setValue(value)` |
| `summary` | توزیع‌هایی که می‌خواهید روی آن‌ها Quantile بگیرید: Latency، اندازهٔ Payload    | `observe(value)` |

```typescript
@@filename(cats.service)
this.tracerService
  .counter('cats.lookups', { description: 'Number of cat lookups' })
  .increment();

this.tracerService
  .gauge('cats.active.sessions', {
    kind: 'ratio',
    initialValue: 0,
    description: 'Number of active sessions',
  })
  .increment();

const latency = this.tracerService.summary('cats.lookup.duration', {
  description: 'Duration of cat lookups in milliseconds',
});
const startedAt = performance.now();
try {
  return await this.catsRepository.findOne(id);
} finally {
  // Observed in a finally so a failed lookup still lands in the distribution -
  // dropping the slow failures is how a latency summary ends up flattering itself.
  latency.observe(performance.now() - startedAt);
}
```

فراخوانی دوبارهٔ `counter('orders.placed')` همان نمونه را برمی‌گرداند؛ بنابراین نیازی به نگهداری ارجاع به آن در یک Field نیست، هرچند انجام آن در یک مسیر پرترافیک کم‌هزینه‌تر است. ارسال Attributeها در فراخوانی بعدی، توضیحات و Labelهای Metric موجود را درجا به‌روزرسانی می‌کند.

| Attribute            | قابل اعمال برای         | توضیح                                                                                                                               |
| -------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `description`  | counter، gauge، summary | در کنار Metric در داشبورد نمایش داده می‌شود. بهتر است آن را تنظیم کنید، چون نام Metric به‌تنهایی به‌ندرت برای خوانندهٔ بعدی گویاست.           |
| `labels`       | counter، gauge، summary | ابعادی که Metric بر اساس آن‌ها تفکیک می‌شود تا نمودار به‌جای یک خط تجمیعی واحد، قابل تفکیک باشد.                                    |
| `initialValue` | counter، gauge          | مقدار اولیه. تنها زمانی اعمال می‌شود که Metric هنوز روی `0` باشد تا تعریف مجدد Metric هنگام راه‌اندازی دوباره، مقدار شمارش‌شدهٔ قبلی را بازنویسی نکند. |
| `kind`         | gauge                   | `'ratio'` (پیش‌فرض) برای مقادیری که به‌ازای هر گزارش مستقل‌اند، یا `'additive'` برای مقادیری که در میان نمونه‌های گزارش‌دهنده جمع می‌شوند. |
| `sampleSize`   | summary                 | تعداد مشاهدات نگهداری‌شده به‌ازای هر Label برای محاسبهٔ Quantileها که مصرف حافظهٔ Summary را تحت بار محدود می‌کند.                   |

<figure><img src="https://www.observe.nestjs.com/docs/sdk/custom-metrics.webp" alt="Metricهای سفارشی" /></figure>

اگر یک Metric تعریف شده باشد اما هرگز گزارشی از آن نرسیده باشد، در داشبورد به‌جای `0` به‌صورت «unknown» نمایش داده می‌شود. این یک وضعیت واقعی است، نه دادهٔ ناموجود: «هرگز خبری از این Metric نداشته‌ایم» و «این Metric هم‌اکنون صفر است» دو واقعیت متفاوت‌اند و نمایش دومی به‌جای اولی یک Deploy خراب را پنهان می‌کرد.

#### خلاصهٔ API

| متد                               | نیاز به Trace | توضیح                                                               |
| --------------------------------- | :-----------: | ------------------------------------------------------------------- |
| `createSpan(name, callback)`      |       ✓       | اجرای `callback` درون یک Child Span جدید؛ نتیجهٔ آن را برمی‌گرداند  |
| `activeSpan()`                    |       ✓       | به `TraceSpanDelegate` مربوط به Span در حال اجرا Resolve می‌شود     |
| `captureError(error, tags?)`      |       ✓       | ثبت یک خطای مدیریت‌شده روی Trace فعلی                               |
| `setAttribute(key, value)`        |       ✓       | نوشتن در Context Store در سطح Request                               |
| `getAttribute(key)`               |       ✓       | خواندن از Context Store در سطح Request                              |
| `currentTraceId()`                |       ✗       | Trace ID فعال، یا `null` خارج از Trace                              |
| `counter(name, attributes?)`      |       ✗       | دریافت یا ساخت یک Metric افزایشی یکنواخت                            |
| `gauge(name, attributes?)`        |       ✗       | دریافت یا ساخت یک Metric با قابلیت افزایش و کاهش                    |
| `summary(name, attributes?)`      |       ✗       | دریافت یا ساخت یک Metric توزیعی با Quantileها                       |

#### گام بعدی

- [Distributed Tracing](/observability/distributed-tracing): از `currentTraceId()` برای حفظ یک Trace واحد در مرز Serviceها استفاده کنید.
- [داشبورد](/observability/dashboard): محل نمایش Spanها، خطاهای ضبط‌شده و Metricهای سفارشی.
