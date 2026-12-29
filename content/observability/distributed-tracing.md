### Distributed Tracing

یک **Trace** شامل تمام داده‌هایی است که برنامه‌های شما تحت یک Trace ID واحد ثبت کرده‌اند: Request یا Job آغازگر آن و تمام Spanهای زیرمجموعهٔ آن. درون یک Service واحد، این کار به‌صورت خودکار انجام می‌شود. SDK هنگام شروع کار یک Trace ID تولید می‌کند و تمام Spanهای زیرمجموعه، از جمله مواردی که به‌صورت دستی با [`TracerService`](/observability/manual-instrumentation) اضافه می‌کنید، آن را به ارث می‌برند.

در میان چند Service، این موضوع به کانال ارتباطی بستگی دارد. فراخوانی‌های HTTP و Jobهای Queue به‌صورت خودکار Trace ID را حمل می‌کنند و Transportهای داخلی Microservice نیز در نسخه‌های به‌اندازهٔ کافی جدید `@nestjs/microservices` (نسخهٔ 12.0.4 برای TCP و Redis، و نسخهٔ 12.3.3 برای NATS، Kafka، RabbitMQ، MQTT 5 و gRPC) همین کار را انجام می‌دهند. در نسخه‌های قدیمی‌تر، Trace ID باید به‌صورت دستی ارسال شود. یک اقدام واحد کاربر که بیش از یک Service را درگیر می‌کند (یک فراخوانی API که به یک gRPC Service منشعب می‌شود، یا پیامی که از طریق یک Microservice Transport به برنامهٔ دیگری ارسال می‌شود) تنها زمانی در داشبورد شما به‌صورت **یک Trace واحد** نمایش داده می‌شود که تمام Serviceهای درگیر از یک Trace ID یکسان استفاده کنند. در غیر این صورت، هر Service شناسهٔ اختصاصی خود را از طریق `traceIdGenerator` تولید می‌کند و آن اقدام به شکل چند Trace جدا از هم، یکی به‌ازای هر Service، نشان داده می‌شود.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/service-flow.webp" alt="همبستگی Trace در میان Serviceها" /></figure>

هر جا که نیاز به ارسال دستی باشد، این کار در کد برنامه انجام می‌شود نه در تنظیمات داشبورد، و الگو همیشه یکسان است: فراخوانی‌کننده، Trace ID فعلی خود را روی هر کانالی که پروتکل در اختیار دارد قرار می‌دهد و `traceIdGenerator` در سمت فراخوانی‌شونده آن را دوباره می‌خواند. این صفحه روش انجام آن را برای هر Transport نشان می‌دهد.

#### خواندن Trace ID فعلی

برای ارسال یک Trace ID به Service پایین‌دستی، یک Service ابتدا شناسه‌ای را که هم‌اکنون تحت آن اجرا می‌شود می‌خواند. متد `TracerService.currentTraceId()` آن را برمی‌گرداند:

```typescript
@@filename(orders.service)
import { Injectable } from '@nestjs/common';
import { TracerService } from '@nestjs/observe';

@Injectable()
export class OrdersService {
  constructor(private readonly tracerService: TracerService) {}

  async report(orderId: string) {
    const traceId = this.tracerService.currentTraceId();
    // ...forward traceId to the next service
  }
}
```

این متد از همان Context Store مربوط به `getAttribute()`/`setAttribute()` می‌خواند و خارج از Context یک Trace مقدار `null` برمی‌گرداند. اگر ممکن است کد شما خارج از یک Trace اجرا شود (مانند یک Startup Hook)، پیش از تنظیم Header، مقدار `null` را بررسی کنید.

#### HTTP به HTTP

انتشار Trace در HTTP در هر دو جهت خودکار است. در مسیر ورودی، `traceIdGenerator` پیش‌فرض یک Header معتبر `x-request-id` را می‌پذیرد و در غیر این صورت یک UUID مرتب‌شده بر اساس زمان (v7) تولید می‌کند. در مسیر خروجی، SDK مقدار Trace ID فعلی را به‌عنوان `x-request-id` به Requestهای خروجی‌ای که از پیش این Header را ندارند اضافه می‌کند؛ بنابراین فراخوانی از یک Service Instrument شده به دیگری بدون هیچ کد اضافه‌ای در همان Trace قرار می‌گیرد.

انتشار خروجی، `fetch` و `undici` (از جمله [HTTP Client](/application/http-client)) را در تمام نسخه‌های پشتیبانی‌شدهٔ Node و همچنین Clientهای ساخته‌شده روی `node:http` (مانند axios، got و `@nestjs/axios`) را در Node نسخهٔ 22.12 و بالاتر (نخستین نسخه‌ای که اجازه می‌دهد پس از ساخت شیء Request، Header به آن اضافه شود) پوشش می‌دهد. برای محدود کردن میزبان‌هایی که این Header را دریافت می‌کنند یا خاموش کردن آن، بخش [`outgoing.http.propagateTraceId`](/observability/sdk#database-queries-and-outbound-http) را ببینید.

در نسخهٔ قدیمی‌تر Node با یک Client مبتنی بر axios، یک بار یک Request Interceptor ثبت کنید تا شناسه را خودتان ارسال کنید:

```typescript
@@filename(orders.module)
@Module({
  imports: [HttpModule],
})
export class OrdersModule implements OnModuleInit {
  constructor(
    private readonly httpService: HttpService,
    private readonly tracerService: TracerService,
  ) {}

  onModuleInit() {
    this.httpService.axiosRef.interceptors.request.use((config) => {
      config.headers['x-request-id'] = this.tracerService.currentTraceId();
      return config;
    });
  }
}
```

> info **نکته** بسیاری از Reverse Proxyها و Load Balancerها (مانند nginx، Envoy و AWS ALB) می‌توانند `x-request-id` را روی هر Request ورودی تنظیم کنند. هنگامی که این کار را انجام دهند، Trace ID در داشبورد شما با Request ID موجود در Access Logهای Proxy شما مطابقت دارد. با روشن بودن گزینهٔ [`openTelemetry`](/observability/opentelemetry#opentelemetry)، یک `traceparent` استاندارد W3C بر مقدار `x-request-id` مربوط به یک Trace متفاوت اولویت دارد.

#### OpenTelemetry و W3C Trace Context

Serviceهایی که با OpenTelemetry Instrument شده‌اند، Trace را به‌جای `x-request-id` در Header `traceparent` استاندارد W3C منتقل می‌کنند. با روشن بودن گزینهٔ `openTelemetry`، SDK در مسیر ورودی `traceparent` را می‌خواند و Trace ID موجود در آن به Trace ID مربوط به Request تبدیل می‌شود. در مسیر خروجی نیز `traceparent` را در کنار `x-request-id` ارسال می‌کند. به این ترتیب یک Service Nest به Traceهای مشترک Serviceهای پیرامون خود، با هر زبانی که نوشته شده باشند، می‌پیوندد. بخش [اجرا در کنار OpenTelemetry](/observability/opentelemetry#اجرا-در-کنار-opentelemetry) را ببینید.

#### از مرورگر

یک Trace می‌تواند از مرورگر نیز شروع شود. صفحه‌ای که Browser SDK یعنی `@nestjs/observe-browser` را اجرا می‌کند، Trace ID بازدید صفحهٔ خود را همراه با فراخوانی‌های API شما در Header `traceparent` استاندارد W3C در کنار عضو `observe` در `tracestate` ارسال می‌کند. از `@nestjs/observe` نسخهٔ 0.3.30 به بعد، `traceIdGenerator` پیش‌فرض هر Request را تحت همان Trace و با اولویت بالاتر از `x-request-id` گزارش می‌دهد، بنابراین بازدید صفحه و Requestهای Nest ناشی از آن یک Trace واحد هستند. هیچ ابزار دیگری آن عضو را ارسال نمی‌کند، بنابراین برنامه‌ای که هرگز Browser SDK را اجرا نکند Requestهای خود را دقیقاً مانند قبل نام‌گذاری می‌کند.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/browser-trace.webp" alt="Trace مربوط به یک بازدید صفحه همراه با Request Nest زیر فراخوانی ایجادکنندهٔ آن" /></figure>

نیازهای پیکربندی به محل ارائهٔ API بستگی دارد:

- **همان Origin**: اگر Frontend و API از یک Origin ارائه می‌شوند، نیازی به پیکربندی نیست.
- **Origin دیگر**: Origin مربوط به API را در `tracePropagationTargets` در Browser SDK فهرست کنید و در پیکربندی CORS مربوط به API خود، Request Headerهای `traceparent` و `tracestate` را مجاز کنید.
- اگر **یک `traceIdGenerator` سفارشی** را جایگزین پیاده‌سازی پیش‌فرض کنید، Trace ID مرورگر دیگر به‌صورت خودکار پذیرفته نمی‌شود.

برای سمت مرورگر بخش [پایش Frontend](https://www.observe.nestjs.com/documentation/frontend#joining-the-trace 'Joining the trace') و برای کارهایی که داشبورد با Trace متصل‌شده انجام می‌دهد بخش [Frontend وب](/observability/dashboard#frontend-وب) را ببینید.

#### gRPC

پروتکل gRPC Header ندارد و تنها از Metadata استفاده می‌کند. در `@nestjs/microservices` نسخهٔ 12.3.3 یا بالاتر، Trace ID به‌صورت خودکار در آن منتقل می‌شود: SDK مقدار Trace ID فعلی را به‌عنوان Metadata `x-request-id` به هر فراخوانی انجام‌شده از طریق یک `ClientGrpc` ثبت‌شده به‌عنوان Provider (برای مثال با `ClientsModule`) اضافه می‌کند و `traceIdGenerator` پیش‌فرض در Service gRPC آن را می‌پذیرد؛ بنابراین نیازی به کد برنامه نیست. Metadata ارسال‌شده توسط خودتان در یک فراخوانی اولویت دارد: مقدار `x-request-id` موجود در آن همان چیزی است که Service می‌پذیرد. با روشن بودن گزینهٔ [`openTelemetry`](/observability/opentelemetry#opentelemetry)، Metadata یک `traceparent` استاندارد W3C را نیز حمل می‌کند تا یک gRPC Server Instrument شده با OpenTelemetry، به هر زبانی، Trace را ادامه دهد.

در نسخه‌های قدیمی‌تر، فراخوانی‌کننده Trace ID را به‌عنوان Metadata ضمیمه می‌کند و Service gRPC تابع `traceIdGenerator` را برای خواندن دوبارهٔ آن بازنویسی می‌کند، زیرا Generator پیش‌فرض در آنجا Metadata مربوط به gRPC را نمی‌خواند:

```typescript
@@filename(caller)
import { Metadata } from '@grpc/grpc-js';

const metadata = new Metadata();
const traceId = this.tracerService.currentTraceId();
if (traceId) {
  metadata.set('x-request-id', traceId);
}
this.heroesService.findOne({ id: 1 }, metadata);
```

```typescript
@@filename(app.module)
import { randomUUID } from 'node:crypto';

// gRPC service - passed to createObserveModule(), not forRoot()
export const { ObserveModule, ObserveInstrument } = createObserveModule({
  traceIdGenerator: (call: any) => {
    const inbound = call.metadata?.get?.('x-request-id')?.[0];
    return typeof inbound === 'string' && inbound.length > 0
      ? inbound
      : randomUUID(); // no id was propagated - this call started its own trace
  },
});
```

برای نحوهٔ خواندن و نوشتن Metadata در هر دو سمت یک فراخوانی، فصل [gRPC](/microservices/grpc) را ببینید.

#### TCP، Redis، NATS و سایر Microservice Transportها

تمام Microservice Transportهای داخلی به‌محض اینکه هر دو Service نسخهٔ به‌اندازهٔ کافی جدیدی از `@nestjs/microservices` را به‌همراه `@nestjs/observe` نسخهٔ 0.3.0 یا بالاتر اجرا کنند، Trace ID را به‌صورت خودکار حمل می‌کنند:

| Transport  | از `@nestjs/microservices`                 | نحوهٔ انتقال Trace ID                |
| ---------- | ------------------------------------------ | ------------------------------------ |
| TCP، Redis | 12.0.4                                     | درون Packet                          |
| NATS       | 12.3.3                                     | به‌عنوان Header پیام                 |
| Kafka      | 12.3.3                                     | به‌عنوان Record Header               |
| RabbitMQ   | 12.3.3                                     | در Property `headers` پیام           |
| MQTT       | 12.3.3، روی MQTT 5 (`protocolVersion: 5`)  | به‌عنوان User Property               |
| gRPC       | 12.3.3                                     | به‌عنوان Call Metadata (بخش [gRPC](#grpc) را ببینید) |

SDK مقدار Trace ID فعلی را با نام `x-request-id` به هر Packet ارسالی از طریق یک `ClientProxy` ثبت‌شده به‌عنوان Provider (برای مثال با `ClientsModule`) ضمیمه می‌کند و `traceIdGenerator` پیش‌فرض در سمت گیرنده آن را می‌پذیرد؛ بنابراین نیازی به کد برنامه نیست. در Transportهایی که آن را به‌عنوان Header حمل می‌کنند، Header هم‌نامی که کد خودتان روی یک Record Builder یا در گزینهٔ `headers` یا `userProperties` مربوط به Client تنظیم کند بر مقدار SDK اولویت دارد. ازآنجاکه شناسه در آنجا یک Header سادهٔ `x-request-id` است، یک Service غیر Nest نیز می‌تواند آن را بخواند یا به یک Service Nest ارسال کند. با روشن بودن گزینهٔ [`openTelemetry`](/observability/opentelemetry#opentelemetry)، یک `traceparent` استاندارد W3C نیز به همین شیوه در کنار آن منتقل می‌شود تا یک Service Instrument شده با OpenTelemetry، به هر زبانی، بتواند Trace را ادامه دهد.

در نسخه‌های قدیمی‌تر `@nestjs/microservices` و همچنین روی MQTT 3.1.1 که User Property ندارد، Trace ID به‌صورت خودکار منتقل نمی‌شود و هر Service، Trace خودش را آغاز می‌کند. اگر نمی‌توانید ارتقا دهید، شناسه را در Header پشتیبانی‌شده توسط Transport ارسال کنید (`NatsRecordBuilder#setHeaders()`، `RmqRecordBuilder#setOptions({{ '{' }} headers {{ '}' }})`، یا `headers` یک پیام Kafka) و `traceIdGenerator` را بازنویسی کنید تا آن را از Context ارائه‌شده توسط Transport بخواند:

```typescript
@@filename(app.module)
import { randomUUID } from 'node:crypto';

// receiving service, over NATS
export const { ObserveModule, ObserveInstrument } = createObserveModule({
  traceIdGenerator: (ctx: any) =>
    ctx.getHeaders?.()?.get('x-request-id') || randomUUID(),
});
```

این Generator شیء Context مربوط به Transport را دریافت می‌کند؛ بنابراین همین کد هم برای پیام‌های Request-Response (`send()`) و هم برای پیام‌های مبتنی بر Event (`emit()`) کار می‌کند. یک Transport سفارشی هنگامی که Client آن مقدار `metadata` یک Packet را همراه آن ارسال کند و Context آن این مقدار را از متد `getMetadata()` برگرداند، دقیقاً مانند Transportهای داخلی شناسه را حمل می‌کند: Generator پیش‌فرض مقدار `x-request-id` را از آنجا می‌پذیرد.

> warning **هشدار** همان `traceIdGenerator` هم برای HTTP Requestها و هم برای RPC Contextها فراخوانی می‌شود. در یک [برنامهٔ Hybrid](/faq/hybrid-application) که هم HTTP و هم یک Microservice Transport را ارائه می‌دهد، Generator را به‌صورت تدافعی بنویسید: ابتدا `headers` را بررسی کنید و اگر وجود نداشت، از Context مربوط به Transport استفاده کنید.

#### GraphQL

هنگامی که GraphQL Server پشت لایهٔ HTTP همان Service قرار دارد، نیازی به پیکربندی اضافه نیست. GraphQL Server به همان Trace می‌پیوندد که HTTP Agent پیش‌تر برای آن Request باز کرده است. همان‌طور که در بالا توضیح دادیم، ممکن است این Trace از طریق `x-request-id` منتشر شده باشد. تنها Operationهایی که هیچ HTTP Trace دربرگیرنده‌ای ندارند، مانند یک Subscription روی WebSocket خام، به مدیریت جداگانه نیاز دارند و در حال حاضر برای انتشار Trace ID در این حالت Hook داخلی وجود ندارد.

#### Jobهای Queue (BullMQ و Bull)

انتشار در Queue خودکار است. هنگامی که یک Job از درون یک Operation در حال Trace (یک Request Handler، یک RPC Handler یا Job دیگر) اضافه می‌شود، SDK مقدار Trace ID فعلی را روی گزینه‌های Job ثبت می‌کند و پردازنده‌ای که Job را برمی‌دارد به‌جای تولید شناسهٔ جدید، تحت همان شناسه اجرا می‌شود. Request و تمام Jobهایی که در صف گذاشته است بدون هیچ کد اضافه‌ای به‌صورت یک Trace واحد نمایش داده می‌شوند:

```typescript
@@filename(orders.controller)
@Post()
async create(@Body() dto: CreateOrderDto) {
  const order = await this.ordersService.create(dto);
  // The job inherits this request's trace id
  await this.ordersQueue.add('send-confirmation', { orderId: order.id });
  return order;
}
```

این قابلیت در `@nestjs/bullmq` و `@nestjs/bull` برای هر دو متد `add()` و `addBulk()` یکسان عمل می‌کند، چه Worker در همان Process تولیدکننده اجرا شود و چه در یک Service جداگانه: شناسه همراه با Job از طریق Redis منتقل می‌شود. هر Job هنگام تلاش مجدد، همان شناسه‌ای را که با آن در صف گذاشته شده حفظ می‌کند؛ بنابراین تمام تلاش‌ها در همان Trace قرار می‌گیرند.

دو حالت به‌عمد Trace اختصاصی خود را آغاز می‌کنند:

- **Jobهای تکرارشونده و Handlerهای `@nestjs/schedule`.** یک زمان‌بندی فراتر از عمر Operation ثبت‌کنندهٔ آن باقی می‌ماند؛ بنابراین هر اجرا Trace اختصاصی خودش را دارد نه اینکه بخشی از یک Trace بی‌انتها متصل به Request تنظیم‌کنندهٔ زمان‌بندی باشد.
- **Jobهای اضافه‌شده خارج از هر Operation در حال Trace**، برای مثال از یک Bootstrap Hook یا یک Script ساده. در اینجا هیچ Trace فعالی برای به ارث بردن وجود ندارد.

> info **نکته** Trace ID زیر گزینهٔ `observeTraceId` در Job ذخیره می‌شود. برای متصل کردن یک Job به یک Trace خارجی که SDK آن را ندیده است (برای مثال، موردی که توسط یک تولیدکنندهٔ غیر Nest در صف گذاشته شده)، هنگام افزودن Job این گزینه را خودتان تنظیم کنید.

با روشن بودن گزینهٔ [`openTelemetry`](/observability/opentelemetry#opentelemetry)، از `@nestjs/observe` نسخهٔ 0.3.23 به بعد، یک Job همچنین W3C Trace Context زمان افزوده شدن خود را زیر گزینهٔ `observeTraceparent` حمل می‌کند و پردازنده در آن اجرا می‌شود. به این ترتیب یک OpenTelemetry SDK در Process اجراکنندهٔ Job، Trace مربوط به Request را ادامه می‌دهد: Spanهای Job در Backend مربوط به OpenTelemetry شما و Serviceهایی که Job فراخوانی می‌کند در همان Trace مربوط به Request قرار می‌گیرند، درست همان‌طور که Job در Observe قرار دارد. با افزونهٔ OpenTelemetry اختصاصی BullMQ یعنی [`bullmq-otel`](https://www.npmjs.com/package/bullmq-otel) روی Queue و Worker، پردازنده در Span مصرف‌کننده‌ای که این افزونه باز می‌کند (یکی از Spanهای همان Trace) اجرا می‌شود و از `@nestjs/observe` نسخهٔ 0.3.24 به بعد، Spanهای Job زیر آن تودرتو می‌شوند.

> warning **هشدار** به ارث بردن Trace برای Jobها به `@nestjs/observe` نسخهٔ 0.3.0 یا بالاتر در **هر دو** سمت، یعنی هم Service اضافه‌کنندهٔ Job و هم Service پردازش‌کنندهٔ آن، نیاز دارد. با یک تولیدکنندهٔ قدیمی‌تر، Jobها هیچ شناسه‌ای حمل نمی‌کنند و هر اجرا مانند قبل Trace خودش را باز می‌کند.

#### یک Trace در داشبورد چگونه به نظر می‌رسد

به‌محض اینکه Serviceها روی یک Trace ID توافق کنند، صفحهٔ جزئیات Trace تمام اجراهایی را که تحت آن انجام شده (در میان Serviceها، Requestها و Jobها) به‌صورت یک Waterfall واحد نمایش می‌دهد: عمق تودرتو بودن به‌صورت تورفتگی، مدت‌زمان به‌صورت طول نوار و موقعیت افقی به‌صورت زمان اجرای Span. هنگام خواندن آن، نکات زیر را در نظر داشته باشید:

- **Self time** عددی است که اهمیت دارد. مدت‌زمان یک Span منهای زمانی که فرزندان آن صرف کرده‌اند، زمانی است که خود آن Span در کد خودش گذرانده است. رتبه‌بندی بر اساس مدت‌زمان کل همیشه Controller را در صدر می‌گذارد (چون همه‌چیز را در بر دارد)؛ رتبه‌بندی بر اساس زمان خالص آن فراخوانی Repository را که واقعاً زمان را مصرف کرده آشکار می‌کند. هر صفحهٔ Execution جدولی از Spanها دارد که به همین ترتیب مرتب شده است.
- **فرزندان هم‌پوشان علامت‌گذاری می‌شوند.** هنگامی که مجموع زمان فرزندان یک Span از مدت‌زمان خود آن بیشتر شود، یعنی به‌صورت هم‌روند اجرا شده‌اند (`Promise.all`، یک Fan-out موازی) و این موضوع در ردیف مربوط به آن Span مشخص می‌شود.
- **Spanهای ناموفق علامت‌گذاری می‌شوند** و صفحهٔ Execution با یک کارت خطا برای نخستین Span پرتاب‌کنندهٔ خطا آغاز می‌شود: کلاس خطا، پیام، Stack Trace خلاصه‌شده با علامت‌گذاری Frame پرتاب‌کننده، و خطوط کد منبع اطراف آن هنگام روشن بودن [`sourceContext`](/observability/sdk#error-source-context).
- **Logها روی محور زمانی Trace قرار می‌گیرند.** با فعال بودن `forwardLogs`، هر خط بر اساس فاصلهٔ زمانی آن از شروع Trace قرار می‌گیرد و با Span در حال اجرا در لحظهٔ ثبت آن برچسب‌گذاری می‌شود؛ Hover روی یک خط، همان لحظه را روی Waterfall مشخص می‌کند.

<figure><img src="https://www.observe.nestjs.com/docs/telemetry/traces.webp" alt="Waterfall مربوط به Trace" /></figure>

در صفحهٔ هر Execution ناموفق یا به‌طور غیرعادی کند، دکمهٔ **Copy agent prompt** کل صفحه (بافت، خطا، Stack Trace همراه با کد منبع، برترین Spanها بر اساس زمان خالص و Logها) را به‌صورت یک Prompt مستقل Markdown برای یک Coding Agent بسته‌بندی می‌کند. بخش [داشبورد](/observability/dashboard#داشبورد) را ببینید.
