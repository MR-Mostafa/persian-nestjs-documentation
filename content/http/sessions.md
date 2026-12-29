### Session

**HTTP Sessionها** اطلاعات مربوط به کاربر را در طول چندین Request ذخیره می‌کنند که به‌ویژه برای برنامه‌های [MVC](/http/mvc) کاربرد دارد.

#### استفاده با Express (پیش‌فرض)

ابتدا پکیج [express-session](https://github.com/expressjs/session) (و Typeهای آن برای کاربران TypeScript) را نصب کنید:

```shell
$ npm i express-session
$ npm i -D @types/express-session
```

پس از پایان نصب، Middleware `express-session` را به‌عنوان Middleware سراسری اعمال کنید (برای مثال، در فایل `main.ts`):

```typescript
import session from 'express-session';
// somewhere in your initialization file
app.use(
  session({
    secret: 'my-secret',
    resave: false,
    saveUninitialized: false,
  }),
);
```

> warning **توجه** Session Store پیش‌فرض سمت Server فقط برای اشکال‌زدایی و توسعه طراحی شده است و برای محیط Production در نظر گرفته نشده است. این Store در بیشتر شرایط دچار نشت حافظه می‌شود و نمی‌توان آن را به بیش از یک Process گسترش داد. اطلاعات بیشتر را در [مخزن express-session](https://github.com/expressjs/session) بخوانید.

مقدار `secret` برای امضا کردن Cookie شناسهٔ Session استفاده می‌شود. این مقدار می‌تواند یک رشته (یک Secret واحد) یا آرایه‌ای از Secretها باشد. اگر آرایه‌ای ارائه دهید، تنها عنصر نخست برای امضای Cookie شناسهٔ Session به کار می‌رود، در حالی که هنگام بررسی امضا در Requestها تمام عناصر در نظر گرفته می‌شوند. Secret نباید به‌سادگی قابل حدس زدن باشد؛ مجموعه‌ای تصادفی از کاراکترها بهترین گزینه است.

فعال کردن گزینهٔ `resave` باعث می‌شود Session دوباره در Session Store ذخیره شود، حتی اگر در طول Request هیچ تغییری نکرده باشد. مقدار پیش‌فرض `true` است، اما اتکا به مقدار پیش‌فرض منسوخ شده است، زیرا این مقدار پیش‌فرض در آینده تغییر خواهد کرد.

به‌طور مشابه، فعال کردن گزینهٔ `saveUninitialized` باعث می‌شود Session «مقداردهی‌نشده» در Store ذخیره شود. یک Session زمانی مقداردهی‌نشده است که جدید باشد اما تغییری نکرده باشد. انتخاب `false` برای پیاده‌سازی Sessionهای ورود به سیستم، کاهش مصرف فضای ذخیره‌سازی Server یا رعایت قوانینی که گرفتن مجوز را پیش از تنظیم Cookie الزامی می‌کنند مفید است. وقتی Client بدون Session چندین Request موازی ارسال می‌کند، انتخاب `false` به کاهش احتمال بروز Race Condition نیز کمک می‌کند ([مستندات `saveUninitialized`](https://github.com/expressjs/session#saveuninitialized) را ببینید).

Middleware `session` چندین گزینهٔ دیگر نیز می‌پذیرد. دربارهٔ آن‌ها در [مستندات API express-session](https://github.com/expressjs/session#options) بیشتر بخوانید.

> info **نکته** استفاده از گزینهٔ `cookie.secure: true` توصیه می‌شود. با این حال، به وب‌سایتی با HTTPS فعال نیاز دارد، زیرا Cookieهای امن تنها روی HTTPS ارسال می‌شوند. اگر `secure` تنظیم شده باشد و سایت خود را از طریق HTTP باز کنید، Cookie تنظیم نمی‌شود. اگر Node.js Server شما پشت یک Proxy اجرا می‌شود و از `secure: true` استفاده می‌کنید، باید به Proxy اعتماد کنید: در Express مقدار `"trust proxy"` را تنظیم کنید یا گزینهٔ `trustProxy` را به `NodeAdapter` ارسال کنید (بخش [Rate Limiting](/security/rate-limiting#rate-limiting) را ببینید).

پس از این کار، می‌توانید مقادیر Session را از درون Route Handlerها مطابق زیر تنظیم کنید و بخوانید:

```typescript
@Get()
findAll(@Req() request: Request) {
  request.session.visits = request.session.visits ? request.session.visits + 1 : 1;
}
```

> info **نکته** Decorator `@Req()` از پکیج `@nestjs/common` و `Request` از پکیج `express` Import می‌شوند.

به‌جای آن، می‌توانید از Decorator `@Session()` برای استخراج شیء Session از Request مطابق زیر استفاده کنید:

```typescript
@Get()
findAll(@Session() session: Record<string, any>) {
  session.visits = session.visits ? session.visits + 1 : 1;
}
```

> info **نکته** Decorator `@Session()` از پکیج `@nestjs/common` Import می‌شود.

#### استفاده با Fastify

ابتدا پکیج مورد نیاز را نصب کنید:

```shell
$ npm i @fastify/secure-session
```

پس از پایان نصب، Plugin `@fastify/secure-session` را ثبت کنید:

```typescript
import secureSession from '@fastify/secure-session';

// somewhere in your initialization file
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter(),
);
await app.register(secureSession, {
  secret: 'averylogphrasebiggerthanthirtytwochars',
  salt: 'mq9hDxBVDbspDR6n',
});
```

> info **نکته** همچنین می‌توانید [از پیش یک کلید تولید کنید](https://github.com/fastify/fastify-secure-session) یا از [چرخش کلید](https://github.com/fastify/fastify-secure-session#using-keys-with-key-rotation) استفاده کنید.

دربارهٔ گزینه‌های موجود در [مخزن @fastify/secure-session](https://github.com/fastify/fastify-secure-session) بیشتر بخوانید.

پس از این کار، می‌توانید مقادیر Session را از درون Route Handlerها مطابق زیر تنظیم کنید و بخوانید:

```typescript
@Get()
findAll(@Req() request: FastifyRequest) {
  const visits = request.session.get('visits');
  request.session.set('visits', visits ? visits + 1 : 1);
}
```

به‌جای آن، می‌توانید از Decorator `@Session()` برای استخراج شیء Session از Request مطابق زیر استفاده کنید:

```typescript
@Get()
findAll(@Session() session: secureSession.Session) {
  const visits = session.get('visits');
  session.set('visits', visits ? visits + 1 : 1);
}
```

> info **نکته** Decorator `@Session()` از پکیج `@nestjs/common` Import می‌شود، در حالی که `secureSession.Session` از پکیج `@fastify/secure-session` می‌آید (دستور Import: `import * as secureSession from '@fastify/secure-session'`).
