### رویدادها

پکیج [Event Emitter](https://www.npmjs.com/package/@nestjs/event-emitter) (`@nestjs/event-emitter`) یک پیاده‌سازی از الگوی Observer ارائه می‌دهد که به شما امکان می‌دهد در رویدادهایی که در برنامهٔ شما رخ می‌دهند مشترک شوید و به آن‌ها گوش دهید. رویدادها راهکار مناسبی برای جداسازی بخش‌های مختلف برنامه هستند، زیرا یک رویداد واحد می‌تواند چند Listener داشته باشد که هیچ وابستگی‌ای به یکدیگر ندارند.

`EventEmitterModule` به‌صورت داخلی از پکیج [eventemitter2](https://github.com/EventEmitter2/EventEmitter2) استفاده می‌کند.

#### شروع به کار

ابتدا پکیج مورد نیاز را نصب کنید:

```shell
$ npm i --save @nestjs/event-emitter
```

پس از تکمیل نصب، `EventEmitterModule` را در `AppModule` ریشه Import کنید و Static متد `forRoot()` آن را مطابق زیر فراخوانی کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [
    EventEmitterModule.forRoot()
  ],
})
export class AppModule {}
```

فراخوانی `.forRoot()`، Event Emitter را مقداردهی اولیه می‌کند و تمام Event Listenerهای Declarative موجود در برنامه را ثبت می‌کند. ثبت Listenerها در Lifecycle Hook `onApplicationBootstrap` انجام می‌شود که تضمین می‌کند تمام Moduleها بارگذاری شده‌اند و Event Listenerهای خود را تعریف کرده‌اند. این Module به‌صورت پیش‌فرض به‌عنوان یک [Global Module](/modules#global-modules) ثبت می‌شود؛ بنابراین می‌توانید Event Emitter را در هر جایی بدون Import مجدد `EventEmitterModule` تزریق کنید. برای تغییر این رفتار، گزینهٔ `global` را روی `false` تنظیم کنید.

برای پیکربندی نمونهٔ داخلی `EventEmitter2`، مطابق زیر یک شیء پیکربندی به متد `.forRoot()` ارسال کنید:

```typescript
EventEmitterModule.forRoot({
  // set this to `true` to use wildcards
  wildcard: false,
  // the delimiter used to segment namespaces
  delimiter: '.',
  // set this to `true` if you want to emit the newListener event
  newListener: false,
  // set this to `true` if you want to emit the removeListener event
  removeListener: false,
  // the maximum amount of listeners that can be assigned to an event
  maxListeners: 10,
  // show event name in memory leak message when more than maximum amount of listeners is assigned
  verboseMemoryLeak: false,
  // disable throwing uncaughtException if an error event is emitted and it has no listeners
  ignoreErrors: false,
});
```

#### ارسال رویدادها

برای ارسال (یعنی منتشر کردن) یک رویداد، ابتدا `EventEmitter2` را از طریق Constructor تزریق کنید:

```typescript
constructor(private eventEmitter: EventEmitter2) {}
```

> info **نکته** `EventEmitter2` را از پکیج `@nestjs/event-emitter` Import کنید.

سپس مطابق زیر از آن در کلاس استفاده کنید:

```typescript
this.eventEmitter.emit(
  'order.created',
  new OrderCreatedEvent({
    orderId: 1,
    payload: {},
  }),
);
```

#### گوش دادن به رویدادها

برای تعریف یک Event Listener، متد مربوط به مدیریت رویداد را با Decorator `@OnEvent()` مطابق زیر علامت‌گذاری کنید:

```typescript
@OnEvent('order.created')
handleOrderCreatedEvent(payload: OrderCreatedEvent) {
  // handle and process "OrderCreatedEvent" event
}
```

> info **نکته** اگر یک Event Listener متعلق به یک Provider از نوع [Request-scoped](/fundamentals/injection-scopes) باشد، Nest برای هر رویدادی که مدیریت می‌کند یک نمونهٔ جدید از آن Provider می‌سازد. Payload رویداد جایگزین شیء Request می‌شود؛ بنابراین تزریق `REQUEST` در آن Provider، همان Payload را در اختیارتان می‌گذارد. اگر داده‌ای که به‌عنوان Payload منتشر می‌کنید خود شیء Request ورودی است (یا شناسهٔ Context آن را در بر دارد)، گزینهٔ `inheritRequestContextId` را در `forRoot()` روی `true` تنظیم کنید تا Listener به‌جای ساخت یک DI Sub-tree جدید، از همان DI Sub-tree آن Request دوباره استفاده کند.

آرگومان اول برای یک Event Emitter ساده می‌تواند `string` یا `symbol` باشد و برای یک Wildcard Emitter می‌تواند `string | symbol | Array<string | symbol>` باشد.

آرگومان دوم (اختیاری) شیئی شامل گزینه‌های Listener است:

```typescript
export type OnEventOptions = OnOptions & {
  /**
   * If "true", prepends (instead of appends) the given listener to the array of listeners.
   *
   * @see https://github.com/EventEmitter2/EventEmitter2#emitterprependlistenerevent-listener-options
   *
   * @default false
   */
  prependListener?: boolean;

  /**
   * If "true", errors thrown by the onEvent callback are logged instead of rethrown. If "false", they are rethrown.
   *
   * @default true
   */
  suppressErrors?: boolean;

  /**
   * Registration priority. Higher values run first. Listeners that omit this option use `0`, so a positive priority runs before them and a negative one after them. Listeners with the same priority keep discovery order (reverse discovery order for `prependListener: true` listeners).
   *
   * @default 0
   */
  priority?: number;
};
```

> info **نکته** برای آشنایی بیشتر با شیء `OnOptions`، به [مستندات `eventemitter2`](https://github.com/EventEmitter2/EventEmitter2#emitteronevent-listener-options-objectboolean) مراجعه کنید.

برای مثال، Listener زیر به‌صورت ناهمگام اجرا می‌شود:

```typescript
@OnEvent('order.created', { async: true })
handleOrderCreatedEvent(payload: OrderCreatedEvent) {
  // handle and process "OrderCreatedEvent" event
}
```

برای استفاده از Namespaceها و Wildcardها، گزینهٔ `wildcard` را به متد `EventEmitterModule#forRoot()` ارسال کنید. وقتی Namespaceها و Wildcardها فعال باشند، رویدادها می‌توانند یا رشته‌های تفکیک‌شده با جداکننده (`foo.bar`) یا آرایه (`['foo', 'bar']`) باشند. می‌توانید جداکننده را با گزینهٔ `delimiter` پیکربندی کنید. با فعال بودن Namespaceها، می‌توانید با استفاده از یک Wildcard در رویدادها مشترک شوید:

```typescript
@OnEvent('order.*')
handleOrderEvents(payload: OrderCreatedEvent | OrderRemovedEvent | OrderUpdatedEvent) {
  // handle and process an event
}
```

یک Wildcard تکی دقیقاً با یک بخش مطابقت دارد. برای مثال، `order.*` با رویدادهای `order.created` و `order.shipped` مطابقت دارد، اما با `order.delayed.out_of_stock` نه. برای گوش دادن به چنین رویدادهایی، از الگوی Wildcard چندسطحی (یعنی `**`) استفاده کنید که در [مستندات EventEmitter2 دربارهٔ Wildcardهای چندسطحی](https://github.com/EventEmitter2/EventEmitter2#multi-level-wildcards) توضیح داده شده است.

با این الگو می‌توانید برای مثال یک Event Listener بسازید که تمام رویدادها را دریافت کند:

```typescript
@OnEvent('**')
handleEverything(payload: any) {
  // handle and process an event
}
```

> info **نکته** کلاس `EventEmitter2` چند متد کاربردی برای تعامل با رویدادها، مانند `waitFor()` و `onAny()`، فراهم می‌کند. برای جزئیات بیشتر به [مستندات EventEmitter2](https://github.com/EventEmitter2/EventEmitter2) مراجعه کنید.

#### اولویت Listenerها

برای تعیین ترتیب فراخوانی Listenerهای یک رویداد واحد، `priority` را در گزینه‌های `@OnEvent()` ارسال کنید. Nest تمام Listenerهای `@OnEvent` را گردآوری می‌کند، آن‌ها را بر اساس اولویت مرتب می‌کند (بیشترین مقدار اول) و تنها پس از آن ثبتشان می‌کند. Listenerهایی که `priority` را مشخص نکنند مقدار `0` می‌گیرند: Listenerهای با اولویت مثبت پیش از آن‌ها و Listenerهای با اولویت منفی پس از آن‌ها اجرا می‌شوند. مقادیر `Infinity` و `-Infinity` مجاز هستند و `NaN` معادل `0` در نظر گرفته می‌شود.

```typescript
@OnEvent('order.created', { priority: 10 })
checkInventory(payload: OrderCreatedEvent) {
  // runs first
}

@OnEvent('order.created')
notifyWarehouse(payload: OrderCreatedEvent) {
  // priority 0, runs after the check
}

@OnEvent('order.created', { priority: -5 })
recordAnalytics(payload: OrderCreatedEvent) {
  // runs last
}
```

Listenerهایی که `prependListener: true` دارند، همانند حالت بدون اولویت، پیش از سایر Listenerهای `@OnEvent` قرار می‌گیرند. Nest هر یک از این دو گروه را به‌طور جداگانه بر اساس اولویت مرتب می‌کند؛ بنابراین یک Listener ثبت‌شده در ابتدا همچنان پیش از یک Listener ثبت‌شده در انتها که اولویت بالاتری دارد، اجرا می‌شود. Listenerهای دارای اولویت یکسان همان ترتیبی را که بدون اولویت دارند حفظ می‌کنند: ترتیب شناسایی برای Listenerهای ثبت‌شده در انتها و ترتیب معکوس شناسایی برای Listenerهای ثبت‌شده در ابتدا.

اولویت فقط ترتیب Listenerهای `@OnEvent` با نام رویداد یکسان را در میان خودشان تنظیم می‌کند. Listenerهایی را که مستقیماً روی `EventEmitter2` اضافه شده‌اند، در همان جایگاه اولیهٔ خود باقی می‌گذارد. همچنین یک Listener دارای Wildcard (`order.*`) و یک Listener با نام دقیق (`order.created`) را در همان ترتیبی نگه می‌دارد که [EventEmitter2](https://github.com/EventEmitter2/EventEmitter2) آن‌ها را فراخوانی می‌کند.

اولویت تنها برای Listenerهایی برقرار است که کار خود را هنگام انتشار رویداد به‌صورت همگام آغاز می‌کنند:

- Listenerهایی که با `async: true`، `nextTick: true` یا `promisify: true` ثبت شده‌اند به تعویق می‌افتند؛ بنابراین صرف‌نظر از اولویتشان، پس از تمام Listenerهای همگام اجرا می‌شوند. برای مثال، `@OnEvent('order.created', {{ '{' }} priority: 10, async: true {{ '}' }})` همچنان پس از `notifyWarehouse()` در مثال بالا اجرا می‌شود.
- در مورد Listenerهای Providerهای [Request-scoped](/fundamentals/injection-scopes) یا Durable، ابتدا باید نمونهٔ Provider مربوطه Resolve شود. بنابراین ممکن است اجرای بدنهٔ این Listenerها پس از Listenerهای با اولویت پایین‌تر آغاز شود. ترتیب اجرا بر اساس اولویت برای این Listenerها تضمین نمی‌شود.

اولویت تعیین می‌کند Listenerها به چه ترتیبی فراخوانی شوند، نه اینکه آیا Listener بعدی اجرا می‌شود یا خیر. در هر حالتی، از جمله در یک `emit()` ساده، اگر یک Listener با اولویت بالاتر خطا پرتاب کند یا Promise آن Reject شود، Listenerهای پس از آن همچنان اجرا می‌شوند. یک بررسی امنیتی با اولویت بالاتر نمی‌تواند برای جلوگیری از اجرای Listener بعدی (مانند `notifyWarehouse()` در مثال بالا) بر پرتاب خطا تکیه کند.

#### جلوگیری از از دست رفتن رویدادها

رویدادهایی که پیش از Lifecycle Hook `onApplicationBootstrap` یا در طول آن منتشر می‌شوند (برای مثال از درون Constructorها یا متد‌های `onModuleInit()`) ممکن است از دست بروند، زیرا احتمال دارد Listenerها هنوز ثبت نشده باشند.

برای جلوگیری از این مشکل، از متد `waitUntilReady()` متعلق به `EventEmitterReadinessWatcher` (که از `@nestjs/event-emitter` Export شده است) استفاده کنید. این متد یک Promise برمی‌گرداند که پس از ثبت شدن تمام Listenerها Resolve می‌شود. آن را در Lifecycle Hook `onApplicationBootstrap` مربوط به Provider خود پیش از انتشار رویدادها فراخوانی کنید:

```typescript
await this.eventEmitterReadinessWatcher.waitUntilReady();
this.eventEmitter.emit(
  'order.created',
  new OrderCreatedEvent({ orderId: 1, payload: {} }),
);
```

> info **توجه** این کار تنها برای رویدادهایی ضروری است که پیش از تکمیل Lifecycle Hook `onApplicationBootstrap` منتشر می‌شوند.

#### مثال

یک مثال عملی در [نمونهٔ Event Emitter](https://github.com/nestjs/nest/tree/master/sample/30-event-emitter) موجود است.
