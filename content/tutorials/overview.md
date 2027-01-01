### آموزش‌های Backend در Node.js

آموزش‌های گام‌به‌گام برای ساخت Backendهای کامل Node.js در TypeScript با NestJS: REST API و GraphQL API، MongoDB، Microserviceها، MCP Serverها و هوش مصنوعی.

در هر آموزش، ساخت برنامه‌ای مشابه آنچه تیم‌ها در عمل منتشر می‌کنند، از یک پروژهٔ خالی آغاز می‌شود و تا رسیدن به کدی قابل Deploy ادامه می‌یابد. برای جزئیات هر بخش هم به فصل‌های مرتبط در این مستندات لینک داده شده است. این آموزش‌ها از APIهای روز استفاده می‌کنند: اعتبارسنجی با Zod Schemaها، Node Adapter، [`@nestjs/authentication`](/security/authentication) و Drizzle روی PostgreSQL یا Mongoose روی MongoDB. همهٔ نمونه‌کدها از برنامه‌ای گرفته شده‌اند که ساخته و آزمایش شده است و هر خروجی در این صفحات حاصل اجرای آن است. هر برنامهٔ تکمیل‌شده با نام `nestjs/example-<slug>` روی GitHub نیز قرار دارد؛ برای مثال [nestjs/example-rest-api-jwt-authentication](https://github.com/nestjs/example-rest-api-jwt-authentication).

بیشتر کارهای یک Backend به عملیات معمول CRUD اختصاص دارد. به همین دلیل، این آموزش‌ها بر مسائل فراتر از CRUD تمرکز دارند. وقتی دو Request هم‌زمان می‌رسند، وقتی یک Client دوباره تلاش می‌کند یا وقتی یک Token به سرقت می‌رود، چه رخ می‌دهد؟ هر یک از این آموزش‌ها این تضمین‌ها را روی یک پایگاه‌دادهٔ واقعی آزمایش می‌کند، نه روی یک Mock.

#### از کجا شروع کنیم

از [ساخت REST API با Authentication مبتنی بر JWT در Node.js](/tutorials/rest-api-jwt-authentication) شروع کنید. این آموزش با یک فایل آغاز می‌شود و اعتبارسنجی Request، پایگاه‌دادهٔ PostgreSQL، ثبت‌نام با Access Token و Refresh Token، Rate Limiting، Headerهای امنیتی، سند OpenAPI، Health Checkها، Logهای JSON و End-to-End Testها را اضافه می‌کند.

بیشتر آموزش‌های دیگر از برنامهٔ تکمیل‌شدهٔ همین آموزش شروع می‌شوند و آنچه را برای کار خود نیاز دارند اضافه می‌کنند. اما آموزش [پذیرش پرداخت‌ها با Webhookها](/tutorials/payments-webhooks) ادامهٔ Backend فروشگاه اینترنتی است.

اگر از MongoDB استفاده می‌کنید، به‌جای آن از [ساخت CRUD REST API با Node.js و MongoDB](/tutorials/mongodb-crud-api) شروع کنید. این آموزش مستقل است و از یک پروژهٔ خالی آغاز می‌شود.

#### فهرست آموزش‌ها

| آموزش | آنچه می‌سازید | بخش دشواری که حل می‌کند |
| --- | --- | --- |
| [REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) | یک Notes API همراه با ثبت‌نام، Access Token و Refresh Token، PostgreSQL، OpenAPI، Health Checkها و Testها | استفادهٔ مجدد از Refresh Token، زمان پاسخ‌دهی ورود که وجود حساب‌ها را فاش می‌کند و رقابت میان نوشتن‌های هم‌زمان |
| [ورود با Google](/tutorials/google-login) | قابلیت Sign in with Google برای Notes API: دریافت ID Token از برنامه‌های وب و موبایل، مبادله با JWTهای اختصاصی API و حساب‌های متصل | واگذار نکردن یک حساب به کسی که زودتر با ایمیل آن ثبت‌نام کرده است و ایجاد تنها یک حساب حتی اگر چندین درخواست برای اولین ورود هم‌زمان برسند |
| [CRUD REST API با MongoDB](/tutorials/mongodb-crud-api) | یک کاتالوگ محصول روی MongoDB از طریق Mongoose: ایجاد، فهرست، خواندن، به‌روزرسانی جزئی و حذف | جلوگیری از بروز خطای 500 در صورت نامعتبر بودن قالب شناسه یا تکراری بودن SKU، تزریق Operator، صفحاتی که هرگز محصولی را تکرار نمی‌کنند یا جا نمی‌اندازند و ویرایش‌هایی که یکدیگر را بازنویسی نمی‌کنند |
| [GraphQL API](/tutorials/graphql-api) | یک GraphQL API برای وبلاگ: پست‌ها با پیش‌نویس، نظرها، Cursor Pagination، Mutationهای ورود و Subscription نظرها، روی Apollo و PostgreSQL | بارگذاری دسته‌ای Queryهای N+1 به ازای هر Request، پنهان ماندن پیش‌نویس‌ها و ایمیل‌ها در تمام مسیرها، کدهای خطایی که Client می‌تواند بر اساس آن‌ها اقدام کند و اعمال همان بررسی‌های HTTP روی WebSocket |
| [Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend) | کاتالوگی که فقط کارکنان آن را ویرایش می‌کنند، سبدهای خرید، تسویه‌حساب، لغو و ارسال سفارش | فروش نرفتن بیش از موجودی، صرف‌نظر از تعداد مشتریانی که هم‌زمان تسویه‌حساب می‌کنند |
| [Backend از نوع Multi-Tenant SaaS](/tutorials/multi-tenant-saas) | سازمان‌ها، نقش‌ها، دعوت‌نامه‌های ایمیلی، پروژه‌های متعلق به Tenant و یک Audit Log | محدود نگه داشتن هر Query در مرز Tenant خود و از دست ندادن آخرین Owner یک سازمان |
| [API مدیریت پروژه](/tutorials/project-management-api) | پروژه‌ها، وظیفه‌ها و نظرها، به‌روزرسانی‌های زنده از طریق Server-Sent Events و یادآورهای سررسید | بررسی مجوزها Record به Record و تغییرات وضعیتی که یکدیگر را بازنویسی نمی‌کنند |
| [Backend چت بلادرنگ](/tutorials/realtime-chat) | یک WebSocket Gateway با Roomها، تاریخچهٔ پیام‌ها، وضعیت حضور و نشانگرهای در حال نوشتن | انجام Authentication برای Socketها و بررسی عضویت در هر پیام |
| [سامانهٔ رزرواسیون](/tutorials/booking-system) | منابع قابل‌رزرو، بازه‌های آزاد روزانه، رزروها و لغوها | جلوگیری از ثبت رزروهای هم‌پوشان برای یک منبع با تضمین پایگاه‌داده |
| [ایمیل‌ها و Background Jobها](/tutorials/background-jobs) | ایمیل خوش‌آمدگویی و خلاصهٔ روزانه، ارسال‌شده از یک Queue در BullMQ | ایمیل‌هایی که نه از دست می‌روند و نه دو بار ارسال می‌شوند و Jobهای زمان‌بندی‌شده که تنها روی یک Instance اجرا می‌شوند |
| [سرویس آپلود فایل](/tutorials/file-uploads) | آپلودها، دانلودها، لینک‌های دارای انقضا و سهمیه به ازای هر کاربر، روی Disk یا S3 | بررسی نوع و اندازه هم‌زمان با Stream کردن و حفظ سهمیه‌ها در آپلودهای هم‌زمان |
| [پرداخت‌ها با Webhookها](/tutorials/payments-webhooks) | پرداخت‌ها برای Backend فروشگاه اینترنتی، تأییدشده توسط Webhookهای امضاشدهٔ ارائه‌دهنده | اعمال هر Event پرداخت دقیقاً یک بار، به هر ترتیبی |
| [Backend چت هوش مصنوعی](/tutorials/ai-chat-backend) | یک چت‌بات روی یادداشت‌های کاربر، مجهز به Toolهایی برای کار با یادداشت‌ها و قابلیت Stream کردن پاسخ‌ها به مرورگر | Toolهایی که فقط داده‌های خود کاربر را می‌بینند و متوقف کردن Model هنگام قطع اتصال مرورگر |
| [MCP Server](/tutorials/mcp-server) | یک MCP Server برای سامانهٔ پشتیبانی: Toolهایی برای جست‌وجو و پاسخ به تیکت‌ها، تیکت‌ها به‌صورت Resource و یک Prompt پاسخ، روی Streamable HTTP و stdio | اعتبارسنجی OAuth Access Tokenها به‌عنوان یک Resource Server، دسترسی نداشتن Token یک تیم به تیکت‌های تیم دیگر و Scope مربوط به نوشتن که Model نمی‌تواند آن را دور بزند |
| [Microserviceها با RabbitMQ](/tutorials/microservices-rabbitmq) | یک Orders API و یک Fulfillment Worker در یک Monorepo، در ارتباط از طریق RabbitMQ با Eventها و Request-Response | از دست نرفتن پیام‌ها در اثر Crash یا قطعی Broker، انتقال Poison Messageها به Dead Letter و پردازش هر Event تنها یک بار |

#### پیش‌نیازها

- Node.js نسخهٔ 22 یا بالاتر و [Nest CLI](/cli/overview).
- Docker برای اجرای محلی PostgreSQL، MongoDB، RabbitMQ و Redis در آموزش‌هایی که از آن‌ها استفاده می‌کنند.
- `curl` برای امتحان کردن Endpointها. هر آموزش سند OpenAPI خود را نیز با Swagger UI ارائه می‌دهد.

آموزش چت هوش مصنوعی بدون نیاز به API Key ارائه‌دهندهٔ Model اجرا می‌شود. در این آموزش از یک Model با رفتار از پیش برنامه‌ریزی‌شده استفاده می‌شود و نحوهٔ پیکربندی یک Model واقعی هم آمده است.

#### بیشتر بخوانید

- تصمیم‌گیری دربارهٔ اینکه آیا Nest برای پروژهٔ شما مناسب است یا نه: [مقایسهٔ Nest با Fastify، Express و Hono](/faq/nest-vs-fastify-express-hono).
- انتقال یک برنامهٔ موجود: [مهاجرت از Express](/migrating/express) و [مهاجرت از Fastify](/migrating/fastify).
- دیدن عملکرد API شما در محیط Production: [NestJS Observe](/observability/overview).
