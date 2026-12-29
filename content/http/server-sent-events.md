### Server-Sent Events

Server-Sent Events (SSE) نوعی فناوری Server Push است که به Client اجازه می‌دهد به‌روزرسانی‌های خودکار را از طریق یک اتصال HTTP از Server دریافت کند. هر اعلان به‌صورت یک بلوک متنی ارسال می‌شود که با دو کاراکتر خط جدید پایان می‌یابد (برای آشنایی بیشتر، [Server-sent events در MDN](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) را ببینید).

> info **نکته** برای مشاهدهٔ کاربرد Server-Sent Events در یک برنامهٔ کامل که برای هر کاربر، فقط به‌روزرسانی‌های پروژه‌های خودش را Stream می‌کند، راهنمای [ساخت API مدیریت پروژه با Node.js](/tutorials/project-management-api) را دنبال کنید.

#### نحوهٔ استفاده

برای فعال کردن Server-Sent Events روی یک Route (که در یک **کلاس Controller** ثبت شده است)، Route Handler را با Decorator `@Sse()` مشخص کنید.

```typescript
@Sse('sse')
sse(): Observable<MessageEvent> {
  return interval(1000).pipe(map((_) => ({ data: { hello: 'world' } })));
}
```

> info **نکته** Decorator `@Sse()` و Interface `MessageEvent` از پکیج `@nestjs/common` Import می‌شوند، در حالی که `Observable`، `interval` و `map` از پکیج `rxjs` Import می‌شوند.

> warning **هشدار** Routeهای Server-Sent Events باید یک Stream از نوع `Observable` (یا یک `Promise` که به چنین مقداری Resolve می‌شود، مطابق نمونهٔ [ادامهٔ همین صفحه](/http/server-sent-events#client-disconnection)) بازگردانند. اگر به‌جای آن می‌خواهید از یک Async Generator، `ReadableStream` یا یک Web `Response` Stream کنید، آن را از یک Route معمولی بازگردانید: بخش [پاسخ‌های Stream](/http/streaming-responses) را ببینید.

در مثال بالا، یک Route به نام `sse` تعریف کرده‌ایم که به‌روزرسانی‌های بلادرنگ را منتشر می‌کند. Clientها می‌توانند با استفاده از [EventSource API](https://developer.mozilla.org/en-US/docs/Web/API/EventSource) به این Eventها گوش دهند.

متد `sse()` یک `Observable` بازمی‌گرداند که چندین شیء `MessageEvent` منتشر می‌کند (در این مثال، در هر ثانیه یک `MessageEvent` جدید). هر شیء `MessageEvent` برای انطباق با استاندارد باید از Interface زیر پیروی کند:

```typescript
export interface MessageEvent {
  data?: string | object;
  id?: string;
  type?: string;
  retry?: number;
  comment?: string;
}
```

اگر `data` یک شیء باشد، به JSON Serialize می‌شود. ویژگی `type` به‌عنوان Field `event` در SSE ارسال می‌شود و `comment` به‌صورت یک خط Comment ارسال می‌شود که Clientهای `EventSource` آن را نادیده می‌گیرند (برای مثال، به‌عنوان Keep-Alive کاربرد دارد). اگر `id` را تنظیم نکنید، Nest یک شناسهٔ افزایشی به هر Event اختصاص می‌دهد.

پس از این کار، می‌توانید یک نمونه از کلاس `EventSource` در برنامهٔ سمت Client خود بسازید و Route `/sse` (که با مسیر ارسال‌شده به Decorator `@Sse()` در بالا مطابقت دارد) را به‌عنوان Argument سازنده ارسال کنید.

یک نمونه از `EventSource` یک اتصال پایدار به HTTP Server باز می‌کند و Server نیز Eventها را در قالب `text/event-stream` ارسال می‌کند. این اتصال تا زمانی که با فراخوانی `EventSource.close()` بسته نشود، باز می‌ماند.

پس از باز شدن اتصال، پیام‌های ورودی از Server در قالب Event به کد شما تحویل داده می‌شوند. اگر پیام ورودی دارای Field `event` باشد، Event ایجادشده هم‌نام با مقدار آن Field خواهد بود. اگر Field `event` وجود نداشته باشد، یک Event عمومی به نام `message` منتشر می‌شود ([مستندات EventSource در MDN](https://developer.mozilla.org/en-US/docs/Web/API/EventSource) را ببینید).

```javascript
const eventSource = new EventSource('/sse');
eventSource.onmessage = ({ data }) => {
  console.log('New message', JSON.parse(data));
};
```

#### Status Code و Headerها

یک Route دارای `@Sse()`، Headerهایی را که با Decorator `@Header()` تنظیم شده‌اند ارسال می‌کند. از NestJS نسخهٔ 12.1.3 به بعد، این Route همچنین مقدار Status Code را که Handler یا Interceptor پیش از شروع Stream روی Response تنظیم کرده است ارسال می‌کند و در Fastify نیز Headerهایی را که آن‌ها تنظیم کرده‌اند ارسال می‌کند (Express پیش‌تر آن‌ها را ارسال می‌کرد). برای تنظیم این موارد در Handler، شیء Response را با Decorator `@Res()` و با فعال کردن گزینهٔ `passthrough` تزریق کنید:

```typescript
@Sse('sse')
sse(@Res({ passthrough: true }) res: Response): Observable<MessageEvent> {
  res.status(202);
  res.header('x-version', '1.0.0');
  return interval(1000).pipe(map((_) => ({ data: { hello: 'world' } })));
}
```

> info **نکته** `Res` از پکیج `@nestjs/common` و Type `Response` از پکیج `express` Import می‌شوند. در Fastify، از Type `FastifyReply` در پکیج `fastify` استفاده کنید.

#### قطع اتصال Client

هنگامی که Client اتصال SSE را می‌بندد (برای مثال، با `eventSource.close()`)، Nest به‌صورت خودکار اشتراک خود را از `Observable` بازگشتی لغو می‌کند. این کار Stream مربوط به Eventها را متوقف می‌کند و تمام منابع مرتبط، از جمله Interval Timer در مثال بالا را پاک‌سازی می‌کند.

برای اجرای منطق پاک‌سازی سفارشی هنگام قطع اتصال Client، از عملگر `finalize` استفاده کنید:

```typescript
@Sse('sse')
sse(): Observable<MessageEvent> {
  return interval(1000).pipe(
    map((_) => ({ data: { hello: 'world' } })),
    finalize(() => console.log('Client disconnected')),
  );
}
```

> info **نکته** عملگر `finalize` (Import شده از `rxjs`) هر زمان که `Observable` پایان یابد، Callback خود را اجرا می‌کند: چه با تکمیل، چه با خطا و چه با لغو اشتراک (که شامل قطع اتصال Client نیز می‌شود). همین ویژگی آن را به محل مناسبی برای آزادسازی منابع خارجی متصل به Stream، مانند Cursorهای پایگاه‌داده یا File Handleها، تبدیل می‌کند.

یک Handler دارای `@Sse()` می‌تواند ناهمزمان باشد و به‌جای بازگرداندن مستقیم `Observable`، یک `Promise<Observable>` بازگرداند. این الگو زمانی رایج است که Stream پیش از تولید نخستین Event به آماده‌سازی پرهزینه‌ای نیاز دارد، مانند باز کردن یک Cursor پایگاه‌داده، دریافت یک Model Session یا انجام Authorization در یک Service پایین‌دستی.

```typescript
@Sse('stream')
async stream(): Promise<Observable<MessageEvent>> {
  const session = await createSession();

  return new Observable(subscriber => {
    // ...produce events from `session`
  });
}
```

در این حالت ممکن است پاک‌سازی انجام نشود. اگر Client **در حالی که Promise هنوز در حال Resolve شدن است** اتصال را قطع کند، Nest هرگز در `Observable` بازگشتی مشترک نمی‌شود، زیرا تولیدکننده‌ای را شروع نمی‌کند که مصرف‌کننده‌اش قبلاً اتصال را قطع کرده است. این رفتار برای Stream درست است، اما به این معناست که منطق پاک‌سازی `Observable` هرگز اجرا نمی‌شود و هر منبعی که در مرحلهٔ آماده‌سازی تخصیص یافته است (`session` در مثال بالا) نشت می‌کند.

برای رفع این مشکل، `AbortSignal` مربوط به Request را با Decorator `@SseSignal()` تزریق کنید:

```typescript
import { MessageEvent, Sse, SseSignal } from '@nestjs/common';
import { EMPTY, Observable } from 'rxjs';

@Sse('stream')
async stream(@SseSignal() signal: AbortSignal): Promise<Observable<MessageEvent>> {
  const session = await createSession();

  if (signal.aborted) {
    // The client disconnected during setup. The Observable below will never be
    // subscribed, so release the resource here.
    await session.close();
    return EMPTY;
  }

  return new Observable(subscriber => {
    const stream = session.start();
    stream.on('data', data => subscriber.next({ data }));

    return () => {
      stream.stop();
      session.close();
    };
  });
}
```

#### طول عمر Signal

این Signal بیانگر طول عمر **SSE Response** است، نه فقط اتصال. به‌محض اینکه Stream به هر دلیلی پایان یابد، این Signal در وضعیت Aborted قرار می‌گیرد:

- Client اتصال را قطع کرده باشد؛
- `Observable` کامل شده باشد؛
- `Observable` با خطا مواجه شده باشد.

این ویژگی، Signal را به یک Hook پاک‌سازی واحد برای کل Request تبدیل می‌کند. به‌جای تکرار منطق پاک‌سازی میان یک Listener روی `abort` و تابع پاک‌سازی خود `Observable`، می‌توانید منابع را یک‌بار به Signal متصل کنید تا در تمام مسیرهای خروج آزاد شوند:

```typescript
@Sse('stream')
async stream(@SseSignal() signal: AbortSignal): Promise<Observable<MessageEvent>> {
  // The signal aborts when the response ends, so the fetch is canceled whether
  // the client disconnected or the stream simply finished.
  const upstream = await fetch(UPSTREAM_URL, { signal });

  return new Observable(subscriber => {
    // ...
  });
}
```

از آنجا که Signal در پایان عادی نیز Abort می‌شود، بررسی `signal.aborted` برای تشخیص اینکه «آیا Client اتصال را قطع کرده است؟» تنها **در طول مرحلهٔ آماده‌سازی** و پیش از بازگرداندن `Observable` معنادار است. در آن نقطه، Stream هنوز نمی‌تواند کامل شده باشد؛ بنابراین Abort شدن Signal به‌طور قطعی به معنای قطع اتصال Client است.

> warning **توجه** پاک‌سازی متصل به Event `abort` ممکن است در کنار تابع پاک‌سازی `Observable` نیز اجرا شود؛ بنابراین آن را Idempotent پیاده‌سازی کنید.

درون یک تولیدکننده نیز می‌توانید از این Signal برای پایان دادن به Stream هنگام خروج Client استفاده کنید:

```typescript
return new Observable<MessageEvent>(subscriber => {
  const timer = setInterval(() => subscriber.next({ data: 'tick' }), 1000);
  const onAbort = () => subscriber.complete();

  signal.addEventListener('abort', onAbort, { once: true });

  return () => {
    clearInterval(timer);
    signal.removeEventListener('abort', onAbort);
  };
});
```

> info **نکته** `@SseSignal()` تنها روی Routeهای `@Sse()` مقداردهی می‌شود و مقدار آن در هر Route Handler دیگری `undefined` است. این قابلیت روی پلتفرم‌های Express و Fastify به یک شکل کار می‌کند.

#### Clientهای کند

امکان Pause کردن یک `Observable` وجود ندارد؛ بنابراین وقتی Client داده‌ها را نمی‌خواند، Eventها در حافظه منتظر می‌مانند. اگر Stream یک Client عقب بماند و بیش از 4 میلیون کاراکتر از داده‌های Event در صف ارسال به آن Client جمع شود، Nest یک هشدار ثبت می‌کند و اتصال را طوری قطع می‌کند که گویی Client اتصال را قطع کرده است؛ این کار همچنین اشتراک `Observable` را لغو می‌کند. سپس یک `EventSource` دوباره متصل می‌شود و شناسهٔ آخرین Event دریافتی خود را ارسال می‌کند. اندازهٔ هر Event برابر با مجموع طول `data`، `comment`، `type` و `id` آن است و صرف‌نظر از محتوایش، دست‌کم 16 کاراکتر در نظر گرفته می‌شود.

برای یک Route که داده‌های حجیم را سریع‌تر از سرعت خواندن Clientها Stream می‌کند، این محدودیت را با گزینهٔ `maxPendingDataLength` افزایش دهید یا برای برداشتن کامل آن، مقدارش را روی `0` یا `Infinity` تنظیم کنید:

```typescript
@Sse('logs', { maxPendingDataLength: 64 * 1024 * 1024 })
logs(): Observable<MessageEvent> {
  // ...
}
```

مقداری که عدد نباشد، مانند مقدار `NaN` حاصل از `Number()` روی یک Environment Variable تنظیم‌نشده، به مقدار پیش‌فرض برمی‌گردد.

#### مثال

یک مثال آماده در [نمونهٔ 28-sse](https://github.com/nestjs/nest/tree/master/sample/28-sse) در دسترس است.
