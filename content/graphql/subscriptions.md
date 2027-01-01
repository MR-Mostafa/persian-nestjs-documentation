### Subscriptionها

علاوه بر واکشی داده با Queryها و تغییر داده با Mutationها، مشخصات GraphQL از نوع سوم Operation به نام `subscription` پشتیبانی می‌کند. Subscriptionهای GraphQL داده را از Server به Clientهایی ارسال می‌کنند که مایل به شنیدن پیام‌های Real-Time هستند. مانند Queryها، Subscriptionها مجموعه‌ای از Fieldها را برای تحویل به Client مشخص می‌کنند. با این حال، به‌جای برگرداندن فوری یک نتیجهٔ واحد، یک کانال باز می‌کنند و هر زمان که رویداد خاصی رخ دهد، Server نتیجه‌ای را به Client ارسال می‌کند.

یکی از کاربردهای رایج Subscriptionها، اطلاع‌رسانی به Client دربارهٔ رویدادهای خاص، مانند ایجاد یک Object جدید یا به‌روزرسانی Fieldها است (بخش [Subscriptionها](https://www.apollographql.com/docs/react/data/subscriptions) را در مستندات Apollo ببینید).

#### فعال‌سازی Subscriptionها با Apollo Driver

Subscriptionها از طریق WebSockets توسط پکیج [graphql-ws](https://github.com/enisdenjo/graphql-ws) منتقل می‌شوند. `@nestjs/graphql` از قبل به آن وابسته است، اما اگر مستقیماً از آن Import می‌کنید (برای مثال، Type `Context` استفاده‌شده در بخش [Authentication روی WebSockets](/graphql/subscriptions#authentication-روی-websockets))، آن را در پروژهٔ خود نیز نصب کنید:

```bash
$ npm i --save graphql-ws
```

سپس Transport را فعال کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': true,
  },
}),
```

> warning **هشدار** پشتیبانی از `subscriptions-transport-ws` در `@nestjs/graphql` v14 **حذف** شد. این پکیج دیگر جزو وابستگی‌ها نیست و کلید `'subscriptions-transport-ws'` دیگر در Object گزینه‌های `subscriptions` پذیرفته نمی‌شود. اگر در حال ارتقا هستید، این کلید را با `'graphql-ws'` جایگزین کنید و Clientهای خود را به پروتکل جدیدتر به‌روزرسانی کنید. این دو پروتکل از نظر قالب پیام‌های مبادله‌شده با هم سازگار نیستند. بنابراین Clientهایی که همچنان از `subscriptions-transport-ws` استفاده می‌کنند در برقراری اتصال با خطا مواجه می‌شوند. امضای Callback `onConnect` نیز متفاوت است: با `graphql-ws`، این Callback مقدار Connection Context را دریافت می‌کند و باید مقادیر اضافی Context را در Field `extra` آن قرار دهید (بخش [Authentication روی WebSockets](/graphql/subscriptions#authentication-روی-websockets) را در ادامه ببینید).

#### Code First

برای ایجاد یک Subscription با رویکرد Code First، از Decorator `@Subscription()` (که از پکیج `@nestjs/graphql` Export می‌شود) و کلاس `PubSub` از پکیج `graphql-subscriptions` استفاده کنید که یک **Publish/Subscribe API** ساده فراهم می‌کند.

Subscription Handler زیر با فراخوانی `PubSub#asyncIterableIterator` در یک رویداد **مشترک** می‌شود. این متد یک آرگومان واحد به نام `triggerName` می‌پذیرد که متناظر با نام یک Event Topic است.

```typescript
const pubSub = new PubSub();

@Resolver(() => Author)
export class AuthorResolver {
  // ...
  @Subscription(() => Comment)
  commentAdded() {
    return pubSub.asyncIterableIterator('commentAdded');
  }
}
```

> info **نکته** همهٔ Decoratorها از پکیج `@nestjs/graphql` Export می‌شوند، در حالی که کلاس `PubSub` از پکیج `graphql-subscriptions` Export می‌شود (`npm i graphql-subscriptions`).

> warning **توجه** `PubSub` یک کلاس است که یک API سادهٔ `publish` و `subscribe` ارائه می‌دهد. در [راهنمای راه‌اندازی graphql-subscriptions](https://www.apollographql.com/docs/graphql-subscriptions/setup.html) بیشتر بیاموزید. مستندات Apollo هشدار می‌دهد که [پیاده‌سازی پیش‌فرض](https://github.com/apollographql/graphql-subscriptions#getting-started-with-your-first-subscription) برای محیط Production مناسب نیست. در برنامه‌های Production بهتر است از یک پیاده‌سازی `PubSub` با پشتوانهٔ یک Store خارجی استفاده شود (فهرست [پیاده‌سازی‌های PubSub](https://github.com/apollographql/graphql-subscriptions#pubsub-implementations) را ببینید).

این کد بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Subscription {
  commentAdded: Comment!
}
```

Subscriptionها بر اساس تعریف، یک Object با تنها یک Property در سطح بالا برمی‌گردانند که کلید آن نام Subscription است. این نام یا از نام متد Subscription Handler به ارث برده می‌شود (یعنی `commentAdded` در بالا) یا مطابق مثال زیر به‌صورت صریح از طریق گزینهٔ `name` در آرگومان دوم Decorator `@Subscription()` مشخص می‌شود.

```typescript
@Subscription(() => Comment, {
  name: 'commentAdded',
})
subscribeToCommentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

این ساختار همان SDL نمونهٔ کد قبلی را تولید می‌کند، اما نام متد را از نام Subscription جدا می‌کند.

#### انتشار رویدادها

برای انتشار رویداد، از متد `PubSub#publish` استفاده کنید. این متد اغلب درون یک Mutation فراخوانی می‌شود تا زمانی که بخشی از Object Graph تغییر کرد، یک به‌روزرسانی سمت Client را راه‌اندازی کند. برای مثال:

```typescript
@@filename(posts/posts.resolver)
@Mutation(() => Comment)
async addComment(
  @Args('postId', { type: () => Int }) postId: number,
  @Args('comment', { type: () => CommentInput }) comment: CommentInput,
) {
  const newComment = this.commentsService.addComment({ id: postId, comment });
  pubSub.publish('commentAdded', { commentAdded: newComment });
  return newComment;
}
```

متد `PubSub#publish` یک `triggerName` (باز هم آن را به‌عنوان نام یک Event Topic در نظر بگیرید) به‌عنوان Parameter اول و یک Event Payload به‌عنوان Parameter دوم می‌پذیرد. همان‌طور که اشاره شد، یک Subscription بر اساس تعریف، مقداری برمی‌گرداند و آن مقدار شکل مشخصی دارد. دوباره به SDL تولیدشده برای Subscription `commentAdded` نگاه کنید:

```graphql
type Subscription {
  commentAdded: Comment!
}
```

این تعریف نشان می‌دهد که Subscription باید یک Object با یک Property سطح بالا به نام `commentAdded` برگرداند که مقدار آن یک Object `Comment` است. شکل Event Payload منتشرشده توسط متد `PubSub#publish` باید با شکل مقداری که انتظار می‌رود Subscription برگرداند مطابقت داشته باشد. در مثال بالا، دستور `pubSub.publish('commentAdded', {{ '{' }} commentAdded: newComment {{ '}' }})` یک رویداد `commentAdded` با Payload دارای شکل مناسب منتشر می‌کند. اگر شکل‌ها مطابقت نداشته باشند، Subscription هنگام Resolve شدن رویداد با خطا مواجه می‌شود.

#### فیلتر کردن Subscriptionها

برای کنار گذاشتن رویدادهای خاص، Property `filter` را روی یک Filter Function تنظیم کنید. این Function مانند Callback ارسالی به متد `filter()` یک آرایه عمل می‌کند. دو آرگومان می‌پذیرد: `payload` که حاوی Event Payload (همان‌طور که توسط Event Publisher ارسال شده) است، و `variables` که حاوی هر آرگومان ارسال‌شده همراه با Subscription Request است. این Function یک مقدار Boolean برمی‌گرداند که تعیین می‌کند آیا رویداد باید برای Client Listenerها منتشر شود یا نه.

```typescript
@Subscription(() => Comment, {
  filter: (payload, variables) =>
    payload.commentAdded.title === variables.title,
})
commentAdded(@Args('title') title: string) {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

#### تغییر دادن Payloadهای Subscription

برای تبدیل Event Payload منتشرشده، Property `resolve` را روی یک Function تنظیم کنید. این Function مقدار Event Payload (ارسال‌شده توسط Event Publisher) را دریافت می‌کند و مقدار مناسب را برمی‌گرداند.

```typescript
@Subscription(() => Comment, {
  resolve: value => value,
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

> warning **توجه** اگر از گزینهٔ `resolve` استفاده می‌کنید، Payload بدون Wrapper را برگردانید (در مثال ما، Object `newComment` را مستقیماً برگردانید، نه یک Object `{{ '{' }} commentAdded: newComment {{ '}' }}`).

برای دسترسی به Providerهای تزریق‌شده (برای مثال، برای اعتبارسنجی داده با یک Service خارجی)، از ساختار زیر استفاده کنید.

```typescript
@Subscription(() => Comment, {
  resolve(this: AuthorResolver, value) {
    // "this" refers to an instance of "AuthorResolver"
    return value;
  }
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

همین ساختار با Filterها نیز کار می‌کند:

```typescript
@Subscription(() => Comment, {
  filter(this: AuthorResolver, payload, variables) {
    // "this" refers to an instance of "AuthorResolver"
    return payload.commentAdded.title === variables.title;
  }
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

#### Schema First

برای ایجاد یک Subscription معادل در Nest، از Decorator `@Subscription()` استفاده کنید.

```typescript
const pubSub = new PubSub();

@Resolver('Author')
export class AuthorResolver {
  // ...
  @Subscription()
  commentAdded() {
    return pubSub.asyncIterableIterator('commentAdded');
  }
}
```

برای کنار گذاشتن رویدادهای خاص بر اساس Context و آرگومان‌ها، Property `filter` را تنظیم کنید.

```typescript
@Subscription('commentAdded', {
  filter: (payload, variables) =>
    payload.commentAdded.title === variables.title,
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

برای تبدیل Payload منتشرشده، از یک Function `resolve` استفاده کنید.

```typescript
@Subscription('commentAdded', {
  resolve: value => value,
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

برای دسترسی به Providerهای تزریق‌شده (برای مثال، برای اعتبارسنجی داده با یک Service خارجی)، از ساختار زیر استفاده کنید:

```typescript
@Subscription('commentAdded', {
  resolve(this: AuthorResolver, value) {
    // "this" refers to an instance of "AuthorResolver"
    return value;
  }
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

همین ساختار با Filterها نیز کار می‌کند:

```typescript
@Subscription('commentAdded', {
  filter(this: AuthorResolver, payload, variables) {
    // "this" refers to an instance of "AuthorResolver"
    return payload.commentAdded.title === variables.title;
  }
})
commentAdded() {
  return pubSub.asyncIterableIterator('commentAdded');
}
```

آخرین مرحله، به‌روزرسانی فایل Type Definitionها است.

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post]
}

type Post {
  id: Int!
  title: String
  votes: Int
}

type Query {
  author(id: Int!): Author
}

type Comment {
  id: String
  content: String
}

type Subscription {
  commentAdded(title: String!): Comment
}
```

با این کار، یک Subscription واحد به شکل `commentAdded(title: String!): Comment` ساخته‌ایم. یک [نمونهٔ کامل Schema First](https://github.com/nestjs/nest/blob/master/sample/12-graphql-schema-first) در مخزن NestJS موجود است.

#### PubSub

مثال‌های بالا یک نمونهٔ محلی از `PubSub` ایجاد می‌کنند. رویکرد ترجیحی این است که `PubSub` را به‌عنوان یک [Provider](/fundamentals/custom-providers) تعریف کنید و آن را از طریق Constructor (با استفاده از Decorator `@Inject()`) تزریق کنید تا همان نمونه در سراسر برنامه دوباره استفاده شود. برای مثال، یک Provider را به شکل زیر تعریف کنید و سپس در هر جا که نیاز است `'PUB_SUB'` را تزریق کنید.

```typescript
{
  provide: 'PUB_SUB',
  useValue: new PubSub(),
}
```

#### سفارشی‌سازی Server مربوط به Subscriptionها

برای سفارشی‌سازی Server مربوط به Subscriptionها (برای مثال، برای تغییر مسیر آن که به‌طور پیش‌فرض برابر با مسیر GraphQL Endpoint است)، یک Object از گزینه‌ها برای `graphql-ws` در Property `subscriptions` ارسال کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': {
      path: '/graphql',
    },
  },
});
```

برای پیکربندی دستی WebSocket Server زیربنایی (برای مثال، برای فعال کردن `perMessageDeflate`، محدود کردن `maxPayload` یا افزودن بررسی `verifyClient`)، یک `WebSocketServer` از [`ws`](https://github.com/websockets/ws) بسازید و آن را به‌عنوان `server` ارسال کنید:

```typescript
import { WebSocketServer } from 'ws';

GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': {
      server: new WebSocketServer({
        noServer: true,
        path: '/subscriptions',
        maxPayload: 1024 * 1024,
      }),
    },
  },
});
```

- باید Server را با `noServer: true` بسازید تا Nest بتواند Requestهای HTTP Upgrade را به آن هدایت کند. اگر Server را بدون این تنظیم بسازید، Nest خطا پرتاب می‌کند.
- اگر Server دارای یک `path` باشد، بر `graphql-ws.path` و مسیر GraphQL Endpoint اولویت دارد.
- Server به `graphql-ws` تحویل داده می‌شود که گزینهٔ `handleProtocols` آن را جایگزین می‌کند و هنگام خاموش شدن برنامه، آن را می‌بندد و همهٔ Listenerهای آن را حذف می‌کند.
- برای هر `GraphQLModule` از یک Server جداگانه استفاده کنید؛ یک نمونه را نمی‌توان میان Moduleها به اشتراک گذاشت.

اگر Listener دیگری هم برای `upgrade` از همان HTTP Server استفاده کند (برای مثال، یک Gateway با استفاده از [`WsAdapter`](/websockets/adapter#ws-library))، Nest، Requestهای Upgrade مربوط به مسیرهای دیگر را به آن واگذار می‌کند و اگر هیچ‌یک از Listenerها ظرف یک ثانیه به Handshake پاسخ ندهند، اتصال را می‌بندد. اگر Listener دیگری با تأخیر پاسخ می‌دهد، برای مثال پس از احراز هویت Request، مهلت انتظار را با `unclaimedUpgradeTimeout` (بر حسب میلی‌ثانیه) افزایش دهید یا آن را روی `0` تنظیم کنید تا چنین اتصال‌هایی به سایر Listenerها واگذار شوند:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': {
      unclaimedUpgradeTimeout: 5000,
    },
  },
});
```

> info **نکته** فقط پیاده‌سازی `ws` پشتیبانی می‌شود. Adapterهای Fastify و uWebSockets مربوط به `graphql-ws` را نمی‌توان به این شکل متصل کرد.

#### Authentication روی WebSockets

برای بررسی اینکه آیا کاربر احراز هویت شده است یا نه، از Callback Function `onConnect` استفاده کنید که می‌توانید آن را در گزینه‌های `subscriptions` مشخص کنید.

با `graphql-ws`، Callback `onConnect` مقدار Connection Context شامل `connectionParams` را دریافت می‌کند.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': {
      onConnect: (context: Context<any>) => {
        const { connectionParams, extra } = context;
        const authToken = connectionParams.authToken;
        if (!isValid(authToken)) {
          throw new Error('Token is not valid');
        }
        // when using graphql-ws, additional context values should be stored in the extra field
        extra.user = { user: {} };
      },
    },
  },
  context: ({ extra }) => {
    // you can now access your additional context value through the extra field
  },
});
```

#### فعال‌سازی Subscriptionها با Mercurius Driver

برای فعال‌سازی Subscriptionها، Property `subscription` را روی `true` تنظیم کنید.

```typescript
GraphQLModule.forRoot<MercuriusDriverConfig>({
  driver: MercuriusDriver,
  subscription: true,
}),
```

> info **نکته** همچنین می‌توانید یک Object از گزینه‌ها ارسال کنید تا یک Emitter سفارشی راه‌اندازی کنید، اتصال‌های ورودی را اعتبارسنجی کنید و غیره. گزینهٔ `subscription` را در [گزینه‌های Mercurius Plugin](https://github.com/mercurius-js/mercurius/blob/master/docs/api/options.md#plugin-options) ببینید.

#### Code First

برای ایجاد یک Subscription با رویکرد Code First، از Decorator `@Subscription()` (که از پکیج `@nestjs/graphql` Export می‌شود) و کلاس `PubSub` از پکیج `mercurius` استفاده کنید که یک **Publish/Subscribe API** ساده فراهم می‌کند.

Subscription Handler زیر با فراخوانی `PubSub#subscribe` در یک رویداد **مشترک** می‌شود. این متد نام Topic را به‌عنوان آرگومان خود می‌پذیرد.

```typescript
@Resolver(() => Author)
export class AuthorResolver {
  // ...
  @Subscription(() => Comment)
  commentAdded(@Context('pubsub') pubSub: PubSub) {
    return pubSub.subscribe('commentAdded');
  }
}
```

> info **نکته** همهٔ Decoratorهای استفاده‌شده در مثال بالا از پکیج `@nestjs/graphql` Export می‌شوند، در حالی که کلاس `PubSub` از پکیج `mercurius` Export می‌شود.

> warning **توجه** `PubSub` یک کلاس است که یک API سادهٔ `publish` و `subscribe` ارائه می‌دهد. برای ثبت یک کلاس سفارشی `PubSub`، بخش [Subscriptionها با PubSub سفارشی](https://github.com/mercurius-js/mercurius/blob/master/docs/subscriptions.md#subscriptions-with-custom-pubsub) را در مستندات Mercurius ببینید.

این کد بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Subscription {
  commentAdded: Comment!
}
```

Subscriptionها بر اساس تعریف، یک Object با تنها یک Property در سطح بالا برمی‌گردانند که کلید آن نام Subscription است. این نام یا از نام متد Subscription Handler به ارث برده می‌شود (یعنی `commentAdded` در بالا) یا مطابق مثال زیر به‌صورت صریح از طریق گزینهٔ `name` در آرگومان دوم Decorator `@Subscription()` مشخص می‌شود.

```typescript
@Subscription(() => Comment, {
  name: 'commentAdded',
})
subscribeToCommentAdded(@Context('pubsub') pubSub: PubSub) {
  return pubSub.subscribe('commentAdded');
}
```

این ساختار همان SDL نمونهٔ کد قبلی را تولید می‌کند، اما نام متد را از نام Subscription جدا می‌کند.

#### انتشار رویدادها

برای انتشار رویداد، از متد `PubSub#publish` استفاده کنید. این متد اغلب درون یک Mutation فراخوانی می‌شود تا زمانی که بخشی از Object Graph تغییر کرد، یک به‌روزرسانی سمت Client را راه‌اندازی کند. برای مثال:

```typescript
@@filename(posts/posts.resolver)
@Mutation(() => Comment)
async addComment(
  @Args('postId', { type: () => Int }) postId: number,
  @Args('comment', { type: () => CommentInput }) comment: CommentInput,
  @Context('pubsub') pubSub: PubSub,
) {
  const newComment = this.commentsService.addComment({ id: postId, comment });
  await pubSub.publish({
    topic: 'commentAdded',
    payload: {
      commentAdded: newComment
    }
  });
  return newComment;
}
```

همان‌طور که اشاره شد، یک Subscription بر اساس تعریف، مقداری برمی‌گرداند و آن مقدار شکل مشخصی دارد. دوباره به SDL تولیدشده برای Subscription `commentAdded` نگاه کنید:

```graphql
type Subscription {
  commentAdded: Comment!
}
```

این تعریف نشان می‌دهد که Subscription باید یک Object با یک Property سطح بالا به نام `commentAdded` برگرداند که مقدار آن یک Object `Comment` است. شکل Event Payload منتشرشده توسط متد `PubSub#publish` باید با شکل مقداری که انتظار می‌رود Subscription برگرداند مطابقت داشته باشد. در مثال بالا، دستور `pubSub.publish({{ '{' }} topic: 'commentAdded', payload: {{ '{' }} commentAdded: newComment {{ '}' }} {{ '}' }})` یک رویداد `commentAdded` با Payload دارای شکل مناسب منتشر می‌کند. اگر شکل‌ها مطابقت نداشته باشند، Subscription هنگام Resolve شدن رویداد با خطا مواجه می‌شود.

#### فیلتر کردن Subscriptionها

برای کنار گذاشتن رویدادهای خاص، Property `filter` را روی یک Filter Function تنظیم کنید. این Function مانند Callback ارسالی به متد `filter()` یک آرایه عمل می‌کند. دو آرگومان می‌پذیرد: `payload` که حاوی Event Payload (همان‌طور که توسط Event Publisher ارسال شده) است، و `variables` که حاوی هر آرگومان ارسال‌شده همراه با Subscription Request است. این Function یک مقدار Boolean برمی‌گرداند که تعیین می‌کند آیا رویداد باید برای Client Listenerها منتشر شود یا نه.

```typescript
@Subscription(() => Comment, {
  filter: (payload, variables) =>
    payload.commentAdded.title === variables.title,
})
commentAdded(@Args('title') title: string, @Context('pubsub') pubSub: PubSub) {
  return pubSub.subscribe('commentAdded');
}
```

برای دسترسی به Providerهای تزریق‌شده (برای مثال، برای اعتبارسنجی داده با یک Service خارجی)، از ساختار زیر استفاده کنید.

```typescript
@Subscription(() => Comment, {
  filter(this: AuthorResolver, payload, variables) {
    // "this" refers to an instance of "AuthorResolver"
    return payload.commentAdded.title === variables.title;
  }
})
commentAdded(@Args('title') title: string, @Context('pubsub') pubSub: PubSub) {
  return pubSub.subscribe('commentAdded');
}
```

#### Schema First

برای ایجاد یک Subscription معادل در Nest، از Decorator `@Subscription()` استفاده کنید.

```typescript
@Resolver('Author')
export class AuthorResolver {
  // ...
  @Subscription()
  commentAdded(@Context('pubsub') pubSub: PubSub) {
    return pubSub.subscribe('commentAdded');
  }
}
```

برای کنار گذاشتن رویدادهای خاص بر اساس Context و آرگومان‌ها، Property `filter` را تنظیم کنید.

```typescript
@Subscription('commentAdded', {
  filter: (payload, variables) =>
    payload.commentAdded.title === variables.title,
})
commentAdded(@Context('pubsub') pubSub: PubSub) {
  return pubSub.subscribe('commentAdded');
}
```

برای دسترسی به Providerهای تزریق‌شده (برای مثال، برای اعتبارسنجی داده با یک Service خارجی)، از ساختار زیر استفاده کنید:

```typescript
@Subscription('commentAdded', {
  filter(this: AuthorResolver, payload, variables) {
    // "this" refers to an instance of "AuthorResolver"
    return payload.commentAdded.title === variables.title;
  }
})
commentAdded(@Context('pubsub') pubSub: PubSub) {
  return pubSub.subscribe('commentAdded');
}
```

آخرین مرحله، به‌روزرسانی فایل Type Definitionها است.

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post]
}

type Post {
  id: Int!
  title: String
  votes: Int
}

type Query {
  author(id: Int!): Author
}

type Comment {
  id: String
  content: String
}

type Subscription {
  commentAdded(title: String!): Comment
}
```

با این کار، یک Subscription واحد به شکل `commentAdded(title: String!): Comment` ساخته‌ایم.

#### PubSub

مثال‌های بالا از Emitter پیش‌فرض `PubSub` ([mqemitter](https://github.com/mcollina/mqemitter)) استفاده می‌کنند. برای محیط Production، رویکرد ترجیحی استفاده از `mqemitter-redis` است. به‌عنوان جایگزین، می‌توانید یک پیاده‌سازی سفارشی `PubSub` ارائه دهید (بخش [Subscriptionها](https://github.com/mercurius-js/mercurius/blob/master/docs/subscriptions.md) را در مستندات Mercurius ببینید).

```typescript
import mqemitterRedis from 'mqemitter-redis';

GraphQLModule.forRoot<MercuriusDriverConfig>({
  driver: MercuriusDriver,
  subscription: {
    emitter: mqemitterRedis({
      port: 6579,
      host: '127.0.0.1',
    }),
  },
});
```

#### Authentication روی WebSockets

برای بررسی اینکه آیا کاربر احراز هویت شده است یا نه، از Callback Function `verifyClient` استفاده کنید که می‌توانید آن را در گزینه‌های `subscription` مشخص کنید.

Callback `verifyClient` در اولین آرگومان خود Object `info` را دریافت می‌کند که می‌توانید از آن برای خواندن Headerهای Request استفاده کنید.

```typescript
GraphQLModule.forRoot<MercuriusDriverConfig>({
  driver: MercuriusDriver,
  subscription: {
    verifyClient: (info, next) => {
      const authorization = info.req.headers?.authorization as string;
      if (!authorization?.startsWith('Bearer ')) {
        return next(false);
      }
      next(true);
    },
  }
}),
```
