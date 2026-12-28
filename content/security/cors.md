### CORS

اشتراک‌گذاری منابع بین مبدأهای مختلف (CORS) سازوکاری است که اجازه می‌دهد منابع از دامنهٔ دیگری درخواست شوند. Nest بسته به پلتفرم مورد استفاده، از پکیج [cors](https://github.com/expressjs/cors) در Express یا پکیج [@fastify/cors](https://github.com/fastify/fastify-cors) در Fastify استفاده می‌کند. این پکیج‌ها گزینه‌های متنوعی فراهم می‌کنند که می‌توانید مطابق نیازهای خود سفارشی کنید.

#### شروع کار

برای فعال کردن CORS، متد `enableCors()` را روی شیء برنامهٔ Nest فراخوانی کنید.

```typescript
const app = await NestFactory.create(AppModule);
app.enableCors();
await app.listen(process.env.PORT ?? 3000);
```

متد `enableCors()` یک شیء پیکربندی اختیاری می‌پذیرد. ویژگی‌های در دسترس آن در مستندات رسمی [گزینه‌های پیکربندی CORS](https://github.com/expressjs/cors#configuration-options) توضیح داده شده‌اند. به‌عنوان جایگزین، یک [تابع Callback](https://github.com/expressjs/cors#customizing-cors-settings-dynamically-per-request) ارسال کنید که شیء پیکربندی را برای هر Request محاسبه کند.

همچنین می‌توانید CORS را از طریق شیء گزینه‌های متد `create()` فعال کنید. ویژگی `cors` را برای فعال کردن CORS با تنظیمات پیش‌فرض روی `true` تنظیم کنید، یا برای سفارشی‌سازی رفتار آن یک [شیء پیکربندی CORS](https://github.com/expressjs/cors#configuration-options) یا [تابع Callback](https://github.com/expressjs/cors#customizing-cors-settings-dynamically-per-request) به‌عنوان مقدار ویژگی `cors` ارسال کنید.

```typescript
const app = await NestFactory.create(AppModule, { cors: true });
await app.listen(process.env.PORT ?? 3000);
```

#### Originهای مجاز پیش‌فرض

بدون گزینهٔ `origin`، مانند حالت `enableCors()` یا `cors: true`، تمام Adapterها به Requestهای هر Origin با `Access-Control-Allow-Origin: *` پاسخ می‌دهند. در این صورت هر وب‌سایتی می‌تواند از مرورگر بازدیدکننده API شما را فراخوانی کند و پاسخ‌ها را بخواند. مرورگر پاسخ‌های مربوط به Requestهایی را که Cookie یا HTTP Authentication دارند به اشتراک نمی‌گذارد، اما Requestها از شبکهٔ بازدیدکننده می‌آیند؛ بنابراین هر سایتی می‌تواند پاسخ‌های APIهایی را بخواند که بر اساس موقعیت Client در شبکه به آن اعتماد می‌کنند، مانند یک Service اینترانتی یا یک Service که دسترسی به آن با فهرست IPهای مجاز محدود شده است.

برای پذیرش Requestها تنها از Frontendهای خودتان، Originهای آن‌ها را فهرست کنید:

```typescript
app.enableCors({
  origin: ['https://app.example.com', 'https://admin.example.com'],
});
```

> warning **هشدار** گزینهٔ `origin: true` را با `credentials: true` ترکیب نکنید. تنظیم `origin: true` باعث می‌شود Header `Origin` مربوط به Request عیناً بازتاب داده شود؛ بنابراین هر وب‌سایتی می‌تواند به نمایندگی از کاربر واردشده Requestهای احراز هویت‌شده ارسال کند و پاسخ‌ها را بخواند.

#### متد‌های مجاز پیش‌فرض

این دو پکیج پیش‌فرض‌های یکسانی ندارند؛ بنابراین `enableCors()` بدون گزینه، مقدار `Access-Control-Allow-Methods` یکسانی روی هر دو پلتفرم اعلام نمی‌کند. پکیج [cors](https://github.com/expressjs/cors) در Express مقدار `GET,HEAD,PUT,PATCH,POST,DELETE` را برمی‌گرداند، در حالی که [@fastify/cors](https://github.com/fastify/fastify-cors) تنها [متد‌های فهرست امن CORS](https://fetch.spec.whatwg.org/#methods) یعنی `GET,HEAD,POST` را برمی‌گرداند.

> warning **هشدار** در Fastify، یک `PUT`، `PATCH` یا `DELETE` به‌صورت Cross-Origin در مرحلهٔ Preflight رد می‌شود، مگر آنکه خودتان متد را فهرست کنید. همان کد برنامه در Express بدون مشکل کار می‌کند.

هر دو پکیج از گزینهٔ یکسانی به نام `methods` استفاده می‌کنند؛ بنابراین هرگاه API شما از Origin دیگری با متدی خارج از فهرست امن فراخوانی می‌شود، این گزینه را به‌صراحت تنظیم کنید. این گزینه هم توسط `enableCors()` و هم توسط ویژگی `cors` در شیء گزینه‌های `create()` پذیرفته می‌شود.

```typescript
app.enableCors({
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
});
```
