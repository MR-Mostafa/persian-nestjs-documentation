### پاسخ‌های Stream

یک Route Handler می‌تواند یک شیء `Response` استاندارد وب، یک `ReadableStream` یا یک Async Iterable مانند یک Async Generator بازگرداند. Nest این داده را به‌محض تولید، با رعایت Backpressure ارسال می‌کند و هنگام قطع اتصال Client آن را متوقف می‌کند. این قابلیت روی Adapterهای Express، Fastify و Node به یک شکل کار می‌کند.

از این قابلیت برای پاسخ‌هایی استفاده کنید که تولید آن‌ها زمان‌بر است یا برای نگهداری کامل در حافظه بیش از حد بزرگ هستند: Tokenهای یک LLM، Requestهایی که به API دیگری Proxy می‌شوند یا یک خروجی حجیم.

> info **نکته** این قابلیت به `@nestjs/core` نسخهٔ 12.4.0 یا بالاتر نیاز دارد. در نسخه‌های قدیمی‌تر، Nest در پاسخ به بیشتر این مقادیر یک شیء JSON خالی با Status Code 200 می‌فرستد.

#### بازگرداندن یک Stream

کوتاه‌ترین راه برای Stream کردن، استفاده از یک Async Generator است. هر مقداری که تولید کند، به‌محض اینکه Client آمادهٔ دریافت آن باشد ارسال می‌شود:

```typescript
@Get('story')
async *story() {
  for await (const token of this.llm.stream('Tell me a story')) {
    yield token;
  }
}
```

اگر از پیش یک `Response` دارید، همان را بازگردانید. متد `toTextStreamResponse()` در AI SDK یک نمونه از آن را برمی‌گرداند و `fetch()` نیز به چنین شیئی Resolve می‌شود. همچنین می‌توانید یک Promise یا `Observable` حاوی چنین شیئی برگردانید. برای متوقف کردن فراخوانی Model هنگام خروج Client، بخش [قطع اتصال Client](/http/streaming-responses#قطع-اتصال-client) را ببینید:

```typescript
@Post('chat')
chat(@Body() { messages }: ChatDto) {
  return streamText({ model, messages }).toTextStreamResponse();
}

@Get('quotes')
quotes() {
  return fetch('https://quotes.example.com/latest');
}
```

یک `ReadableStream` بیشترین کنترل را در اختیار شما می‌گذارد، زیرا بلافاصله متوجه خروج Client می‌شود (بخش [قطع اتصال Client](/http/streaming-responses#قطع-اتصال-client) را ببینید):

```typescript
@Get('ticker')
ticker() {
  let timer: NodeJS.Timeout;
  return new ReadableStream({
    start(controller) {
      timer = setInterval(() => controller.enqueue(`${Date.now()}\n`), 1000);
    },
    cancel() {
      clearInterval(timer);
    },
  });
}
```

> info **نکته** `Response` و `ReadableStream` در Node.js به‌صورت سراسری در دسترس هستند؛ بنابراین نیازی به Import کردن آن‌ها نیست.

هر شیء دیگری که متد `Symbol.asyncIterator` داشته باشد نیز پذیرفته می‌شود؛ از جمله `Readable` در Node.js. آرایه‌ها، `Set`ها و سایر Sync Iterableها همچنان به‌صورت JSON Serialize می‌شوند. شیئی از نوع Thenable که این متد را نیز داشته باشد (مانند یک Mongoose Query)، طبق روال معمول Await می‌شود.

#### Stream چه مقادیری می‌تواند تولید کند؟

هر Chunk بر اساس نوع آن ارسال می‌شود:

| Chunk                                       | نحوهٔ ارسال                                  | `Content-Type` پیش‌فرض      |
| ------------------------------------------- | -------------------------------------------- | --------------------------- |
| رشته                                        | متن UTF-8                                    | `text/plain; charset=utf-8` |
| `Uint8Array`، `Buffer` و سایر داده‌های Binary | بایت‌ها بدون تغییر                           | `application/octet-stream`  |
| هر مقدار دیگر                               | یک خط JSON ([NDJSON](https://github.com/ndjson/ndjson-spec)) | `application/x-ndjson`      |

نخستین Chunk مقدار پیش‌فرض `Content-Type` را تعیین می‌کند. برای تنظیم مقدار دلخواه خود از `@Header()` استفاده کنید که اولویت بالاتری دارد:

```typescript
@Get('events')
@Header('Content-Type', 'text/event-stream')
async *events() {
  yield 'data: hello\n\n';
}
```

یک Chunk با مقدار `undefined` چیزی ارسال نمی‌کند، و Chunkهایی که `JSON.stringify()` آن‌ها را رد کند (مانند `BigInt`) باعث شکست Stream می‌شوند.

#### Status و Headerها

در یک Generator یا `ReadableStream`، Decoratorهای `@HttpCode()` و `@Header()` همانند هر Route دیگری اعمال می‌شوند. این موضوع شامل Status Code پیش‌فرض `POST` یعنی 201 نیز می‌شود: اگر Clientهای شما انتظار 200 دارند، `@HttpCode(200)` را اضافه کنید.

یک `Response` کل پاسخ را تشکیل می‌دهد؛ بنابراین Status و Headerهای آن بر مقادیری که پیش‌تر از طریق `@HttpCode()`، `@Header()`، Guard یا Middleware تنظیم شده‌اند اولویت دارند. Headerهایی که خود آن تنظیم نکرده است (مانند Headerهای CORS) حفظ می‌شوند و مقادیر `Set-Cookie` آن به مقادیر موجود اضافه می‌شوند. یک `Response` بدون `Content-Type` به‌صورت `application/octet-stream` ارسال می‌شود، مگر اینکه `@Header()` یا یک Middleware مقدار دیگری تنظیم کرده باشد. یک `Response` همیشه دارای Status است (به‌صورت پیش‌فرض 200 مگر اینکه مقدار دیگری تنظیم کنید)؛ بنابراین `@HttpCode()` اثری روی آن ندارد.

```typescript
@Post('jobs')
createJob() {
  // A 202, not the 201 of POST. CORS headers set earlier are kept.
  return new Response(this.jobs.progress(), {
    status: 202,
    headers: { 'Content-Type': 'application/x-ndjson' },
  });
}
```

یک `Response` با Body `null`، مانند پاسخ 204 یا خروجی `Response.redirect()`، با Status و Headerهای خود و بدون Body ارسال می‌شود.

تابع `fetch()` بدنهٔ Response بازگشتی را Decode می‌کند، اما Headerهای `Content-Encoding` و `Content-Length` و همچنین Headerهای مربوط به اتصال مانند `Keep-Alive` را دست‌نخورده باقی می‌گذارد. Nest این Headerها را از یک `Response` حاصل از `fetch()` حذف می‌کند تا بتوانید آن را بدون تغییر بازگردانید. اگر خودتان یک `Response` جدید از روی آن بسازید (مانند `new Response(upstream.body, upstream)`)، با همان Headerهایی که به آن داده‌اید ارسال می‌شود؛ بنابراین خودتان آن Headerها را حذف کنید.

#### خطاها

ارسال Headerها تا آماده شدن نخستین Chunk به تعویق می‌افتد، زیرا پس از ارسال Headerها هیچ‌یک از Exception Filterها نمی‌توانند پاسخ دهند. بنابراین خطایی که پیش از نخستین Chunk رخ دهد مانند هر خطای دیگری در یک Route Handler است: از [Exception Filterها](/exception-filters) عبور می‌کند و Client یک Response خطای مناسب دریافت می‌کند.

```typescript
@Get('story')
async *story() {
  // Answered with a 404
  const story = await this.findStory();
  if (!story) {
    throw new NotFoundException();
  }
  yield* story.chapters;
}
```

برای ارسال Headerها پیش از آماده شدن نخستین Chunk (برای مثال، تا Client بداند اتصال باز شده است)، ابتدا یک رشتهٔ خالی Yield کنید. از آن لحظه به بعد، خطاها دیگر به Exception Filterها نمی‌رسند.

پس از ارسال Headerها، هر خطایی ثبت می‌شود و اتصال به‌جای پایان عادی، به‌طور ناگهانی بسته می‌شود تا یک پاسخ ناقص با یک پاسخ کامل اشتباه گرفته نشود: `fetch()` هنگام خواندن Body با خطا Reject می‌شود و `curl` خطا گزارش می‌دهد. اگر Clientهای شما باید بدانند چه خطایی رخ داده است، خطا را خودتان در Generator بگیرید و اطلاعات آن را همراه با داده‌های Stream بفرستید.

بدنه‌ای که پیش‌تر خوانده شده است (برای مثال، با `await response.text()`) یا قفل شده است، قابل ارسال نیست؛ در این حالت Nest به‌جای ارسال پاسخ خالی، Status Code 500 برمی‌گرداند. در یک Async Generator امکان تشخیص چنین وضعیتی وجود ندارد: اگر یک Generator تا انتها اجرا شده باشد، به‌سادگی چیزی ارسال نمی‌کند.

#### قطع اتصال Client

هنگامی که Client اتصال را قطع می‌کند (حتی پیش از نخستین Chunk)، Nest Stream را متوقف می‌کند تا یک فراخوانی پولی LLM بی‌دلیل ادامه پیدا نکند:

- یک `ReadableStream` یا Body یک `Response` لغو می‌شود که بلافاصله `cancel()` آن را فراخوانی می‌کند؛
- یک `Readable` در Node.js Destroy می‌شود؛
- متد `return()` یک Async Generator فراخوانی می‌شود که بلوک‌های `finally` آن را اجرا می‌کند.

```typescript
@Get('story')
async *story() {
  const llm = await this.llm.connect();
  try {
    for await (const token of llm.stream('Tell me a story')) {
      yield token;
    }
  } finally {
    await llm.close();
  }
}
```

> warning **هشدار** JavaScript فراخوانی `return()` را تا `yield` بعدی یک Async Generator در صف نگه می‌دارد؛ بنابراین اگر یک Generator در انتظار نتیجهٔ یک `await` باشد، تنها پس از به نتیجه رسیدن آن `await` متوقف می‌شود. اگر ممکن است Upstream برای مدتی طولانی داده‌ای نفرستد، از `ReadableStream` استفاده کنید، زیرا `cancel()` آن بلافاصله اجرا می‌شود.

متوقف کردن Stream همیشه منبع دادهٔ آن را متوقف نمی‌کند. برای نمونه، اگر `Response` حاصل از `toTextStreamResponse()` در AI SDK را لغو کنید، فراخوانی Model تا پایان ادامه می‌یابد و هزینهٔ آن هم محاسبه می‌شود، مگر اینکه `abortSignal` آن Abort شود. برای توقف فراخوانی هنگام قطع اتصال Client، آن را از درون `cancel()` لغو کنید:

```typescript
@Post('chat')
chat(@Body() { messages }: ChatDto) {
  const abort = new AbortController();
  const answer = streamText({ model, messages, abortSignal: abort.signal });
  const reader = answer.textStream.getReader();
  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
      } else {
        controller.enqueue(value);
      }
    },
    cancel() {
      abort.abort();
    },
  });
}
```

این رفتار را برای تمام `Response`هایی که کتابخانه‌ها در اختیار شما می‌گذارند بررسی کنید.

#### Clientهای کند

Chunk بعدی تنها زمانی خوانده می‌شود که Client توان دریافت آن را داشته باشد؛ بنابراین یک Client کند، به‌جای پر کردن حافظهٔ Server، سرعت تولیدکننده را کاهش می‌دهد. یک Async Generator به‌سادگی در `yield` خود متوقف می‌ماند و `pull()` در `ReadableStream` فراخوانی نمی‌شود.

با این حال، واسطه‌های بین Nest و Client همچنان می‌توانند Chunkها را نگه دارند. Middleware مربوط به [Compression](/http/compression) و Proxyهایی مانند nginx، Response را Buffer می‌کنند: برای nginx، Header `X-Accel-Buffering: no` را تنظیم کنید.

#### Requestهای HEAD

در پاسخ به Request از نوع `HEAD`، Stream ارسال نمی‌شود: یک Generator اصلاً شروع نمی‌شود و یک `ReadableStream` لغو می‌شود. از NestJS نسخهٔ 12.7 به بعد، یک Web Stream پیش از لغو شدن شروع می‌شود تا هر Node.js Stream درونی آن بسته شود. بنابراین اگر یک Generator درون `Response` قرار گرفته باشد، تا نخستین Chunk خود اجرا می‌شود. اگر شروع آن پرهزینه است، خود Generator را بازگردانید. Status و Headerها طبق معمول ارسال می‌شوند، اما ازآنجاکه نخستین Chunk هرگز خوانده نمی‌شود، Routeهایی که به `Content-Type` پیش‌فرض متکی هستند با `application/octet-stream` پاسخ می‌دهند. اگر این مقدار اهمیت دارد، آن را با `@Header()` تنظیم کنید.

#### Interceptorها

یک [Interceptor](/interceptors) Stream را به‌صورت یک مقدار واحد می‌بیند که پیش از شروع Stream به آن می‌رسد. بنابراین `finalize()` و `timeout()` آن پیش از پایان Stream به اتمام می‌رسند و Interceptorها Chunkها را نمی‌بینند.

یک Stream را نمی‌توان به‌عنوان بخشی از یک ساختار دیگر ارسال کرد. اگر یک Interceptor آن را درون یک شیء ساده قرار دهد (مانند یک Interceptor سراسری که هر نتیجه‌ای را زیر کلید `data` می‌گذارد)، Nest همان Stream را ارسال می‌کند و سایر Routeها Wrapper خود را حفظ می‌کنند. Nest فقط سطح اول شیء را بررسی می‌کند: اگر یک Stream در عمق بیشتری تودرتو شده باشد یا درون نمونهٔ یک کلاس نگهداری شود، مانند هر مقدار دیگری Serialize می‌شود. یک Interceptor همچنین می‌تواند:

- آن را بدون تغییر عبور دهد، مانند `tap()`؛
- آن را با Stream دیگری جایگزین کند، برای مثال Stream دومی که اولی را می‌خواند و هر Chunk را تغییر می‌دهد؛
- هر مقدار دیگری مانند یک اعلان یا `null` بازگرداند تا Nest به‌جای Stream آن را ارسال کند.

اگر Interceptor یک Stream را به یک مقدار ساده تبدیل کند (برای مثال، با تبدیل آن به JSON و سپس Parse کردن نتیجه)، Nest همان مقدار ساده را ارسال می‌کند: یک شیء JSON خالی برای یک Async Generator یا `ReadableStream`. اگر Stream متعلق به Handler ارسال نشود، پس از پایان Response متوقف می‌شود؛ بنابراین Interceptor نمی‌تواند پس از آن به خواندن آن ادامه دهد.

`ClassSerializerInterceptor` و `StandardSchemaSerializerInterceptor` Stream را با Stream دیگری جایگزین می‌کنند که هر شیء تولیدشده را هم‌زمان با تولید [Serialize](/application/serialization) می‌کند؛ به این ترتیب `@Exclude()`، گروه‌های `@Expose()`، `@Transform()` و Schema روی تک‌تک خطوط JSON اعمال می‌شوند. رشته‌ها و Chunkهای Binary بدون تغییر ارسال می‌شوند؛ همچنین `Response` و یک `Readable` در Node.js خارج از حالت Object نیز بدون تغییر می‌مانند و `StandardSchemaSerializerInterceptor` روی Route بدون Schema به Stream دست نمی‌زند.

اگر یک Interceptor بیرون از آن‌ها متصل شده باشد، به‌جای `ReadableStream` یا یک `Readable` در حالت Object، یک Async Iterable دریافت می‌کند. قطع اتصال Client و Request از نوع `HEAD` Stream مربوط به Handler را دقیقاً مانند حالت نبود این Interceptorها متوقف می‌کنند. شیئی که Serialize کردن آن شکست بخورد (به دلیل پرتاب خطا در `@Transform()` یا ناسازگاری شیء با Schema)، باعث شکست Stream مانند هر [خطای](/http/streaming-responses#errors) دیگری می‌شود: با Status Code 500 پیش از نخستین Chunk، و با بستن اتصال پس از آن.

#### Handlerهایی که از @Res() استفاده می‌کنند

اگر یک Handler شیء Response را با `@Res()` تزریق کند، Response را خودش ارسال می‌کند؛ بنابراین Nest مقدار بازگشتی آن را نادیده می‌گیرد و یک Generator هرگز شروع نمی‌شود. با فعال کردن گزینهٔ `passthrough` در `@Res()`، Stream بازگشتی طبق روال معمول ارسال می‌شود.

#### انتخاب روش Stream کردن

- **یک Stream**، مطابق توضیح این صفحه، برای هر داده‌ای که در طول زمان و در هر قالبی تولید می‌شود و با `fetch()` خوانده می‌شود.
- [**`@Sse()`**](/http/server-sent-events) برای Eventهایی که از یک `Observable` به یک `EventSource` ارسال می‌شوند، همراه با شناسهٔ Eventها و قابلیت اتصال مجددی که فراهم می‌کنند.
- [**`StreamableFile`**](/http/file-upload#streaming-files) برای فایل‌ها، همراه با `Content-Disposition` و `Content-Length` آن‌ها.
