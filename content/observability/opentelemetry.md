### OpenTelemetry

[OpenTelemetry](https://opentelemetry.io/ 'OpenTelemetry') استاندارد مستقل از فروشنده برای Traceها، Metricها و Logها است. برنامه را یک بار Instrument می‌کنید، داده‌ها را به هر Backend سازگار (مانند Jaeger، Grafana Tempo یا یکی از فروشندگان متعددی که پروتکل OpenTelemetry (OTLP) را می‌پذیرند) ارسال می‌کنید و بعداً بدون دست زدن به کد برنامه می‌توانید Backend خود را تغییر دهید.

برای Serviceهای Nest در سامانهٔ خود، چه کل Backend شما باشند و چه بخشی از آن، مجبور نیستید میان آن و [NestJS Observe](/observability/overview) یکی را انتخاب کنید: Observe به‌تنهایی یا در کنار OpenTelemetry فعلی شما کار می‌کند و Serviceهای نوشته‌شده با زبان‌های دیگر از طریق OpenTelemetry در Traceهای آن مشارکت می‌کنند. این صفحه نشان می‌دهد هر کدام چه چیزهایی را برای یک برنامهٔ Nest ثبت می‌کنند، چگونه [هر دو را در کنار هم اجرا کنید](#running-beside-opentelemetry) و چگونه [OpenTelemetry را در یک برنامهٔ Nest راه‌اندازی کنید](#zero-code-setup).

#### آنچه NestJS Observe اضافه می‌کند

OpenTelemetry یک برنامهٔ Node.js را از بیرون Instrument می‌کند: هنگام بارگذاری، HTTP Server، Router و Driver پایگاه‌داده را Patch می‌کند. راهی برای دیدن ساختاری که Nest در این میان می‌سازد ندارد؛ بنابراین یک Trace با اصطلاحات کتابخانه‌ها نمایش داده می‌شود. یک Request کند `POST /orders` در یک Backend OpenTelemetry روی NestJS 11 تقریباً چنین شکلی دارد (در NestJS 12، آن دو Nest Span نیز وجود ندارند):

```bash
POST /orders                          1,812 ms
  OrdersController.create             1,806 ms
    create                            1,806 ms
      pg.query SELECT customers          11 ms
      POST api.stripe.com             1,747 ms
```

NestJS Observe، Framework را از درون Instrument می‌کند. Nest هر Provider ساخته‌شده را از طریق گزینهٔ `instrument` در `NestFactory.create()` در اختیار آن می‌گذارد؛ بنابراین هر فراخوانی متد روی یک Controller، Service، Repository، Guard، Interceptor یا Pipe به یک Span با همان نامی که خودتان گذاشته‌اید تبدیل می‌شود. همان Request در Observe:

```bash
POST /orders                          1,812 ms
  AuthGuard.canActivate                   3 ms
  OrdersController.create             1,806 ms   self 1 ms
    OrdersService.create              1,805 ms   self 6 ms
      CustomersService.findById          12 ms
        SELECT customers                 11 ms
      PricingService.quote               38 ms
      PaymentsService.charge          1,749 ms
        POST api.stripe.com           1,747 ms
```

هیچ‌کس برای `PricingService.quote` یک Span ننوشته است و هیچ‌کس مجبور نبود از پیش حدس بزند که ممکن است مهم باشد. ازآنجاکه درخت کامل است، Observe می‌تواند زمانی را که هر متد به‌تنهایی صرف کرده است (زمان خالص) محاسبه کند، به‌جای اینکه آن را به حدس و گمان بسپارد. در OpenTelemetry، رسیدن به همین درخت به معنای افزودن دستی یک Span به تک‌تک متد‌های مهم است؛ کدی که باید نوشته شود، به‌روز نگه داشته شود و تنها مواردی را پوشش می‌دهد که کسی از پیش به آن‌ها مشکوک بوده است (بخش [افزودن Spanهای اختصاصی خودتان](#افزودن-spanهای-اختصاصی-خودتان) را ببینید).

تفاوت پس از سطح Request نیز ادامه دارد:

- **بدون نیاز به اجرای زیرساخت اضافه.** یک Pipeline مربوط به OpenTelemetry شامل SDK، Exporter، معمولاً یک Collector و یک Backend برای ذخیره‌سازی، Query و Alert روی داده‌ها است. Observe تنها یک دستور یعنی `npx @nestjs/observe link` است که SDK را نصب می‌کند، آن را به برنامهٔ شما متصل می‌کند و کلید API را در `.env` می‌نویسد. نیازی به نگهداری هیچ Collector یا Backend نیست.
- **اجزای سازندهٔ Nest دقیقاً به همان شکلی که هستند ثبت می‌شوند.** مصرف‌کننده‌های Queue، Handlerهای `@Cron()`، Resolverهای GraphQL، Handlerهای Microservice و Gatewayهای WebSocket هر کدام به‌عنوان نوع Operation اختصاصی خود ثبت می‌شوند و یک Job در BullMQ یا Bull با Request ثبت‌کنندهٔ آن در صف، Trace مشترک دارد.
- **همگام با Framework.** Observe توسط تیم Nest در کنار خود Nest ساخته و نگهداری می‌شود. در مقابل، Instrumentation اختصاصی Nest در OpenTelemetry هنوز از NestJS 12 پشتیبانی نمی‌کند (بخش [چه چیزهایی برای Nest ثبت می‌شود](#چه-چیزهایی-برای-nest-ثبت-میشود) را ببینید).
- **فراتر از Traceها.** پایش خطا با بافت کد منبع، زمان انتظار در Queue و تلاش‌های مجدد، تفکیک محل صرف زمان به‌ازای هر کلاس، Runtime Profiling و Releaseها همگی با همین SDK و در تمام پلن‌ها، از جمله پلن رایگان، عرضه می‌شوند.

OpenTelemetry حوزه‌هایی را پوشش می‌دهد که Observe به‌عمد وارد آن‌ها نمی‌شود:

- Observe تنها NestJS روی Node.js را Instrument می‌کند. Serviceهای نوشته‌شده با زبان‌های دیگر از طریق OpenTelemetry در Traceهای آن مشارکت می‌کنند: با [گزینهٔ `openTelemetry`](#running-beside-opentelemetry)، یک Service Nest به Traceهای W3C منتقل‌شده در Header `traceparent` می‌پیوندد و با [Export کردن Spanها از طریق OTLP](#export-کردن-spanها-از-طریق-otlp)، Spanهای این Service به همان Backend ارسال می‌شوند که Spanهای سایر Serviceها را نگه می‌دارد. بدون این گزینه، Serviceها از طریق Header `x-request-id` به هم مرتبط می‌شوند (بخش [Distributed Tracing](/observability/distributed-tracing) را ببینید).
- این یک Hosted Service است و OTLP دریافت نمی‌کند: Spanهای یک OpenTelemetry SDK در Observe ظاهر نمی‌شوند. با این حال می‌تواند Spanهای خودش را در کنار آنچه به Observe می‌فرستد، از طریق OTLP به Backend مربوط به OpenTelemetry شما Export کند (بخش [Export کردن Spanها از طریق OTLP](#export-کردن-spanها-از-طریق-otlp) را ببینید).
- Instrumentation سطح کتابخانه در OpenTelemetry یک Client را هر جا که فراخوانی شود ثبت می‌کند. Observe، Driverهای پایگاه‌داده و HTTP Clientها را به همان شیوه و سایر Clientها را به‌عنوان Provider Instrument می‌کند: اگر یک Client مربوط به Redis یا Kafka به‌عنوان Provider ثبت شده باشد (که در یک برنامهٔ Nest تقریباً همیشه چنین است)، برای هر فراخوانی یک Span می‌گیرد، اما یک Client ساخته‌شده خارج از Dependency Injection ثبت نمی‌شود.

بنابراین این دو مکمل یکدیگرند. زمانی که استقلال از فروشنده، نگهداری Telemetry روی زیرساخت خودتان یا جمع‌آوری Spanهای همهٔ Serviceها در یک Backend الزام باشد، OpenTelemetry پایه و اساس است. NestJS Observe دید در سطح Framework را به Serviceهای Nest شما می‌دهد: به‌تنهایی، یا [در کنار OpenTelemetry](#running-beside-opentelemetry) در همان Traceهای بقیهٔ سامانهٔ شما.

برای مطالعهٔ کامل دلایل طراحی، مقالهٔ [NestJS و OpenTelemetry: چرا خود Framework را Instrument می‌کنیم](https://dev.to/nestjs/nestjs-and-opentelemetry-why-we-instrument-the-framework-instead-50i6) را ببینید.

#### اجرا در کنار OpenTelemetry

NestJS Observe می‌تواند Serviceهای Nest را در سامانه‌ای پوشش دهد که در سایر بخش‌ها OpenTelemetry اجرا می‌کند، و همچنین می‌تواند درون یک برنامهٔ Nest در کنار OpenTelemetry SDK اجرا شود. برای هر دو حالت، گزینهٔ `openTelemetry` را روشن کنید:

```typescript
ObserveModule.forRoot({
  // ...
  openTelemetry: true,
});
```

با روشن بودن آن:

- **یک Request در یک W3C Trace همان Trace ID را حفظ می‌کند.** هنگامی که یک Request با Header `traceparent` می‌رسد (از یک Service Instrument شده با OpenTelemetry به هر زبانی، یا از یک Mesh یا Load Balancer دارای Tracing)، Observe آن را تحت همان Trace ID گزارش می‌دهد تا همان شناسه‌ای را داشته باشد که بقیهٔ Trace در Backend مربوط به OpenTelemetry شما دارد. Header `x-request-id` تنها زمانی حفظ می‌شود که به همان Trace اشاره کند؛ یعنی همان چیزی که یک Service دیگر مجهز به Observe می‌فرستد. یک شناسهٔ نامرتبط، مانند شناسه‌ای که Envoy و Istio روی هر Request می‌گذارند، کنار گذاشته می‌شود.
- **فراخوانی‌های خروجی از Service، Trace را ادامه می‌دهند.** هر فراخوانی خروجی در کنار `x-request-id` یک `traceparent` می‌فرستد که Span خود همان فراخوانی والد آن است، و `tracestate` و تصمیم Sampling فراخوانی‌کننده را نیز منتقل می‌کند تا Spanهای Service بعدی زیر آن فراخوانی تودرتو شوند. این رفتار شامل `fetch` و `undici` در تمام نسخه‌های پشتیبانی‌شدهٔ Node.js و Clientهای ساخته‌شده روی `node:http` در Node.js نسخهٔ 22.12 و بالاتر است.
- **یک OpenTelemetry SDK در همان Process، Trace را تعیین می‌کند.** Observe هر Request را تحت Trace ID مربوط به Span بازشده توسط SDK برای آن (از جمله Request آغازگر یک Trace) گزارش می‌دهد و ارسال `traceparent` روی فراخوانی‌های خروجی را به SDK می‌سپارد. در نتیجه هر Request در هر دو ابزار یک Trace ID واحد دارد و هر فراخوانی دقیقاً یک `traceparent` حمل می‌کند. SDK همچنان Spanهای خود را ثبت می‌کند و Observe، Spanهای سطح Provider را اضافه می‌کند. اگر SDK به‌جای W3C Trace Context از B3 استفاده کند، Observe باز هم Trace آن را دنبال می‌کند و یک `traceparent` در همان Trace در کنار Headerهای B3 اضافه می‌کند.
- **Jobهای Queue و پیام‌های Microservice در هر دو ابزار در Trace مربوط به Request می‌مانند.** از `@nestjs/observe` نسخهٔ 0.3.23 به بعد، یک Job در BullMQ یا Bull هنگام اضافه شدن حین پردازش یک Request و پیامی که از طریق یک Client ثبت‌شده با `ClientsModule` روی Transport حامل Trace ID (TCP و Redis در `@nestjs/microservices` نسخهٔ 12.0.4 یا بالاتر؛ NATS، Kafka، RabbitMQ، MQTT 5 و gRPC در نسخهٔ 12.3.3 یا بالاتر) ارسال می‌شود، W3C Trace Context مربوط به Request را در کنار Trace ID آن حمل می‌کنند. یک مصرف‌کنندهٔ Instrument شده با OpenTelemetry، به هر زبانی، Trace را از روی آن ادامه می‌دهد. در یک Service Nest مجهز به OpenTelemetry SDK، Observe این Context را به SDK تحویل می‌دهد که هیچ Instrumentation برای BullMQ یا Transportهای TCP و Redis در Nest ندارد: Spanهای SDK در Job یا Handler و `traceparent` روی فراخوانی‌های آن‌ها به Trace مربوط به Request تعلق دارند، درست همان‌طور که Job و Handler در Observe چنین‌اند. هر جا که یک Instrumentation خودش Trace را حمل کند (افزونهٔ [`bullmq-otel`](https://www.npmjs.com/package/bullmq-otel) در BullMQ یا Instrumentation مربوط به gRPC در SDK)، Spanهای Job یا Handler زیر Span بازشده توسط آن تودرتو می‌شوند (با `bullmq-otel`، از `@nestjs/observe` نسخهٔ 0.3.24).

Trace ID مشترک است. با فعال بودن [Export از طریق OTLP](#exporting-spans-over-otlp)، Spanهای Service Nest نیز مشترک می‌شوند: Backend مربوط به OpenTelemetry شما کل Trace را نشان می‌دهد و Observe بخش مربوط به Service Nest را. بدون آن، Backend بخش سایر Serviceها و Observe بخش Service Nest را نشان می‌دهد. Observe یک W3C Trace ID را به‌صورت UUID می‌نویسد و هر دو قالب در Observe کار می‌کنند: شناسهٔ `4bf92f3577b34da6a3ce929d0e0e4736` از Jaeger یا Tempo همان Trace مربوط به `4bf92f35-77b3-4da6-a3ce-929d0e0e4736` را پیدا می‌کند.

بدون این گزینه، Observe تنها `x-request-id` را می‌خواند و ارسال می‌کند و کاری به هیچ OpenTelemetry SDK در Process ندارد. Jobها و پیام‌ها همچنان در Observe درون همان Trace می‌مانند: اگر یک Job در BullMQ یا Bull حین پردازش یک Request اضافه شود، تحت Trace ID همان Request اجرا می‌شود، چه Worker آن در همان Process اجرا شود و چه در Service دیگری، و پیامی که روی یک Microservice Transport حامل خودکار Trace ID ارسال شود نیز همین‌گونه است (بخش [Distributed Tracing](/observability/distributed-tracing) نشان می‌دهد کدام Transportها و از چه نسخه‌ای چنین می‌کنند).

> info **نکته** این گزینه در کنار گزارش‌دهی به NestJS Observe کار می‌کند. از `@nestjs/observe` نسخهٔ 0.3.24 به بعد، از لحظهٔ شروع برنامه فعال است تا نخستین Requestهای یک نمونهٔ جدید نیز در Traceهای پیرامون آن بمانند؛ پیش از 0.3.24، با نخستین Batch پذیرفته‌شده توسط Collector روشن می‌شد. این گزینه در طول قطعی‌ها و Rate Limitهای Collector نیز روشن می‌ماند تا یک قطعی در Observe، Traceهای در حال عبور از سایر Serviceهای شما را تکه‌تکه نکند. تنها زمانی (همراه با یک خط در Log) متوقف می‌شود که Collector، Credentialهای برنامه را رد کند یا Worker مربوط به SDK از کار افتاده باشد. Requestهای پردازش‌شده در این فاصله مانند حالت خاموش بودن گزینه Trace می‌شوند. با `enabled: false` یا بدون Credentialها، هرگز روشن نمی‌شود.

> warning **هشدار** NestJS Observe و OpenTelemetry SDK هر دو Driverهای پایگاه‌داده را Hook می‌کنند. این ترکیب با `pg` آزمایش شده است؛ پیش از محیط Production، آن را با Driverهایی که استفاده می‌کنید در محیط Staging امتحان کنید.

#### Export کردن Spanها از طریق OTLP

از `@nestjs/observe` نسخهٔ 0.3.23 به بعد، با روشن بودن گزینهٔ `openTelemetry`، Observe می‌تواند Spanهایی را که ثبت می‌کند از طریق OTLP/HTTP به Backend مربوط به OpenTelemetry شما (یک OpenTelemetry Collector، Jaeger، Grafana Tempo یا هر فروشندهٔ پذیرندهٔ OTLP) نیز Export کند. در این حالت بخش مربوط به Service Nest از یک Trace، تا سطح متد‌های Provider، در همان Waterfall کنار سایر Serviceها قرار می‌گیرد. مقدار گزینهٔ `otlp` را روی Endpoint مربوط به OTLP/HTTP در Backend تنظیم کنید:

```typescript
ObserveModule.forRoot({
  // ...
  openTelemetry: true,
  otlp: {
    endpoint: 'http://localhost:4318',
  },
});
```

تنظیم `otlp: true` به‌جای آن، Endpoint، Headerها، پروتکل و نام Service را از متغیرهای استاندارد `OTEL_EXPORTER_OTLP_*`، `OTEL_SERVICE_NAME` و `OTEL_RESOURCE_ATTRIBUTES` می‌خواند؛ آن متغیرها هرگز به‌تنهایی Export را روشن نمی‌کنند. کدگذاری پیش‌فرض `http/protobuf` است و `protocol: 'http/json'` آن را به JSON تغییر می‌دهد. gRPC پشتیبانی نمی‌شود؛ بنابراین Endpoint را روی پورت HTTP در Backend (به‌طور قراردادی 4318) تنظیم کنید.

هر Request به یک Server Span (در صورت ورود در یک Trace، زیر Span فراخوانی‌کننده) و هر Job در Queue به یک Consumer Span تبدیل می‌شود. Spanهای Controller، Provider و دستی زیر آن به Internal Span و Queryهای پایگاه‌داده و فراخوانی‌های خروجی به Client Span تبدیل می‌شوند؛ Span یک فراخوانی خروجی والد چیزی است که Service بعدی Export می‌کند. خطاها به‌صورت وضعیت Span و یک Event از نوع `exception`، با همان پنهان‌سازی داده‌های حساس در Observe، ثبت می‌شوند. اگر فراخوانی‌کننده هنگام Sampling تصمیم گرفته باشد Trace یک Request را ثبت نکند، آن Request Export نمی‌شود.

Export در کنار گزارش‌دهی به NestJS Observe اجرا می‌شود، نه به‌جای آن، و در تمام پلن‌ها وجود دارد:

- **پلن‌های پولی** تمام Traceهایی را که SDK ثبت می‌کند Export می‌کنند، صرف‌نظر از اینکه Observe بعداً چه بخشی از نسخهٔ خودش را نگه می‌دارد.
- **پلن Free** همان چیزی را Export می‌کند که Observe نگه می‌دارد. به‌محض اینکه برنامه‌های شما 30,000 Event در یک روز UTC ارسال کنند یا سهمیهٔ ماهانه تمام شود، بیشتر Waterfallها متوقف می‌شوند و Requestها و Jobهای پشت آن‌ها بدون Spanهای زیرمجموعه Export می‌شوند. خطاهای Server، Jobهای ناموفق و هر موردی بالای 1 ثانیه Trace کامل خود را حفظ می‌کنند. هنگامی که Collector در دسترس نباشد، مشخص نیست Observe چه چیزی را نگه می‌دارد؛ بنابراین Export در پلن Free چند دقیقه پس از شروع قطعی متوقف می‌شود و با Batch بعدی پذیرفته‌شده توسط Collector از سر گرفته می‌شود.

> info **نکته** Export با نخستین Batch پذیرفته‌شده توسط Collector شروع می‌شود که پاسخ آن مشخص می‌کند پلن برنامه چه مواردی را شامل می‌شود، و Log زمان روشن شدن آن را اعلام می‌کند. هر زمان که گزینهٔ `openTelemetry` متوقف شود، Export نیز متوقف می‌شود. بدون گزینهٔ `openTelemetry` یا بدون Credentialها، هیچ چیزی Export نمی‌شود و SDK هنگام راه‌اندازی دلیل آن را اعلام می‌کند.

#### راه‌اندازی بدون کد

> info **نکته** بخش بزرگی از مستندات Node.js در OpenTelemetry فرض می‌کند برنامهٔ Compile شده به‌صورت CommonJS اجرا می‌شود. برنامه‌های ساخته‌شده با `nest new` در Nest 12 به‌صورت ES Module هستند و به یک Loader Flag اضافه نیاز دارند. هر دو حالت در ادامه آمده‌اند. در Nest 12 یک Build از نوع CommonJS نیز به آن Flag نیاز دارد، زیرا پکیج‌های `@nestjs/*` به‌صورت ES Module هستند و خودشان Express را Import می‌کنند. بدون آن، Express Instrument نمی‌شود و HTTP Span بدون Route خود نام‌گذاری می‌شود.

سریع‌ترین راه برای گرفتن Trace از یک برنامهٔ Nest، Instrumentation بدون کد در OpenTelemetry است. پکیج مربوط به API و مجموعهٔ Auto-Instrumentationها را نصب کنید:

```bash
$ npm i --save @opentelemetry/api @opentelemetry/auto-instrumentations-node
```

Instrumentation باید پیش از Nest و کتابخانه‌هایی که Patch می‌کند بارگذاری شود؛ بنابراین به‌جای `main.ts` در خط فرمان `node` قرار می‌گیرد. برای یک Build از نوع CommonJS:

```bash
$ OTEL_SERVICE_NAME=orders-api \
  OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
  node --require @opentelemetry/auto-instrumentations-node/register dist/main.js
```

برای یک Build از نوع ES Module، Loader Hook مربوط به OpenTelemetry نیز الزامی است:

```bash
$ OTEL_SERVICE_NAME=orders-api \
  OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
  node --experimental-loader=@opentelemetry/instrumentation/hook.mjs \
  --import @opentelemetry/auto-instrumentations-node/register dist/main.js
```

اگر پلتفرم شما Process را برایتان اجرا می‌کند و نمی‌توانید دستور را تغییر دهید، همین Flagها را در Environment Variable `NODE_OPTIONS` قرار دهید.

Spanها از طریق OTLP به Endpoint پیکربندی‌شدهٔ شما ارسال می‌شوند. برای مشاهدهٔ محلی آن‌ها، Jaeger در یک Container واحد اجرا می‌شود و OTLP را روی پورت 4318 می‌پذیرد:

```bash
$ docker run --rm -p 16686:16686 -p 4318:4318 jaegertracing/jaeger
```

نشانی `http://localhost:16686` را باز کنید، یک Request به برنامهٔ خود بفرستید و Trace زیر نام Service تنظیم‌شدهٔ شما ظاهر می‌شود.

#### پیکربندی SDK در کد

برای اینکه Exporter، Sampler یا Instrumentationها را خودتان انتخاب کنید، به‌جای نقطهٔ ورود `register`، SDK را از یک فایل اختصاصی خودتان شروع کنید:

```bash
$ npm i --save @opentelemetry/api @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node @opentelemetry/exporter-trace-otlp-http
```

```typescript
@@filename(instrumentation)
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

export const otelSdk = new NodeSDK({
  serviceName: 'orders-api',
  traceExporter: new OTLPTraceExporter(),
  instrumentations: [getNodeAutoInstrumentations()],
});

otelSdk.start();
```

`OTLPTraceExporter` نشانی Endpoint خود را از `OTEL_EXPORTER_OTLP_ENDPOINT` می‌خواند و مقدار پیش‌فرض آن `http://localhost:4318` است. فایل را پیش از هر چیز دیگری، دقیقاً مانند نقطهٔ ورود بدون کد، بارگذاری کنید:

```bash
# CommonJS
$ node --require ./dist/instrumentation.js dist/main.js

# ES modules
$ node --experimental-loader=@opentelemetry/instrumentation/hook.mjs \
  --import ./dist/instrumentation.js dist/main.js
```

در یک Build از نوع CommonJS می‌توانید به‌جای آن، فایل را در همان خط اول `main.ts` پیش از `@nestjs/core` و `AppModule` Import کنید. در یک Build از نوع ES Module و برای Express در Nest 12 این کار کافی نیست، زیرا Loader Hook باید در خط فرمان ثبت شود.

SDK، Spanها را به‌صورت Batch Export می‌کند. برای ارسال آخرین Batch هنگام توقف برنامه، پس از پایان خاموش شدن Nest، `otelSdk.shutdown()` را فراخوانی کنید؛ برای مثال از یک Hook `onApplicationShutdown()` با فعال بودن [Shutdown Hookها](/fundamentals/lifecycle-events#application-shutdown).

#### چه چیزهایی برای Nest ثبت می‌شود

مجموعهٔ Auto-Instrumentationها، HTTP Requestهای ورودی و خروجی (از جمله `fetch`)، Express و Driverهای رایج پایگاه‌داده مانند `pg`، `mysql2`، `mongodb` و Mongoose را ثبت می‌کند. ORMهای ساخته‌شده روی این Driverها مانند TypeORM، MikroORM و Drizzle از طریق Queryهایی که اجرا می‌کنند دیده می‌شوند.

خود Nest توسط `@opentelemetry/instrumentation-nestjs-core`، که بخشی از این مجموعه است، پوشش داده می‌شود. این پکیج سه نوع Span منتشر می‌کند:

| نام Span                        | نوع               | آنچه پوشش می‌دهد                                  |
| ------------------------------- | ----------------- | ---------------------------------------------- |
| `Create Nest App`               | `app_creation`    | فراخوانی `NestFactory.create()` هنگام راه‌اندازی |
| `<ControllerName>.<memberName>` | `request_context` | کل Request از دید Nest                            |
| `<memberName>`                  | `handler`         | متد مربوط به Controller پاسخ‌دهنده به Request  |

> warning **هشدار** در زمان نگارش این متن، `@opentelemetry/instrumentation-nestjs-core` از نسخه‌های پایین‌تر از 12 در `@nestjs/core` پشتیبانی می‌کند. در NestJS 12 سه Span بالا ثبت نمی‌شوند و یک Trace تنها شامل Spanهای HTTP و پایگاه‌داده است. بررسی کنید نسخه‌ای از پکیج که نصب می‌کنید از کدام نسخه‌های NestJS پشتیبانی می‌کند.

Spanها در سطح Controller متوقف می‌شوند. Providerهایی که Controller فراخوانی می‌کند (Serviceها، Repositoryها و Guardها، Interceptorها و Pipeهای پیرامون آن) به‌صورت خودکار Trace نمی‌شوند؛ بنابراین زمان صرف‌شده در کد خودتان به‌صورت یک Span یکپارچه و تقسیم‌نشده نمایش داده می‌شود. در Fastify Adapter، Spanهای سطح Route از `@fastify/otel` (نگهداری‌شده توسط تیم Fastify) می‌آیند که بخشی از مجموعهٔ Auto-Instrumentationها نیست.

#### افزودن Spanهای اختصاصی خودتان

برای دیدن درون Providerهای خود، با OpenTelemetry API، Span بسازید. `startActiveSpan()`، Span جدید را والد تمام کارهایی قرار می‌دهد که درون Callback اجرا می‌شوند، از جمله Spanهای پایگاه‌داده و HTTP:

```typescript
@@filename(pricing.service)
import { Injectable } from '@nestjs/common';
import { SpanStatusCode, trace } from '@opentelemetry/api';

const tracer = trace.getTracer('orders-api');

@Injectable()
export class PricingService {
  async quote(cart: Cart) {
    return tracer.startActiveSpan('PricingService.quote', async (span) => {
      try {
        span.setAttribute('cart.items', cart.items.length);
        return await this.calculate(cart);
      } catch (error) {
        span.recordException(error as Error);
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        span.end();
      }
    });
  }
}
```

تمام Spanهایی که شروع می‌کنید باید پایان یابند، از جمله زمانی که کار با خطا مواجه می‌شود، و بلوک `finally` دقیقاً برای همین است. Import کردن پکیج مربوط به API حتی زمانی که هیچ SDK در حال اجرا نیست ایمن است: بدون SDK، فراخوانی‌ها کاری انجام نمی‌دهند.

این دقیقاً همان کاری است که NestJS Observe برایتان انجام می‌دهد: با نصب بودن SDK آن، هر متد از Provider از پیش یک Span است و API دستی تنها برای کدی لازم است که متد یک Provider نیست.
