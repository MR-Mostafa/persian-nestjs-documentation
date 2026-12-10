### مقدمه

Nest (NestJS) یک Framework برای ساخت برنامه‌های کارآمد و مقیاس‌پذیر سمت Server با [Node.js](https://nodejs.org/) است، از یک API کوچک در یک فایل گرفته تا سیستم‌هایی در سطح Enterprise که چندین تیم روی آن‌ها کار می‌کنند. این Framework از Progressive JavaScript بهره می‌برد، با [TypeScript](https://www.typescriptlang.org/) ساخته شده و به‌طور کامل از آن پشتیبانی می‌کند (البته همچنان می‌توانید با JavaScript خالص هم کدنویسی کنید). Nest عناصری از OOP (Object-Oriented Programming)، FP (Functional Programming) و FRP (Functional Reactive Programming) را با هم ترکیب می‌کند.

در لایهٔ زیرین، Nest از Frameworkهای پایدار HTTP Server مانند [Express](https://expressjs.com/) (به‌صورت پیش‌فرض) استفاده می‌کند و در صورت نیاز می‌توان آن را طوری پیکربندی کرد که به‌جای Express از [Fastify](https://github.com/fastify/fastify) یا Module داخلی `node:http` در Node.js استفاده کند (به [HTTP Adapterها](/http/performance) مراجعه کنید). برای مقایسهٔ Nest با این Frameworkها و همچنین Hono، به [Nest در برابر Fastify، Express و Hono](/faq/nest-vs-fastify-express-hono) مراجعه کنید.

روی `node:http` و از طریق [`NodeAdapter`](/http/performance#node-adapter)، Nest در هر ثانیه حدود 3% Request کمتر از Fastify خالص و حدود 50% بیشتر از Express پردازش می‌کند ([Benchmark](/faq/nest-vs-fastify-express-hono#performance)).

Nest سطحی از Abstraction را روی این Frameworkهای رایج Node.js (Express و Fastify) فراهم می‌کند، اما APIهای آن‌ها را نیز مستقیماً در اختیار توسعه‌دهنده قرار می‌دهد. این ویژگی دست شما را باز می‌گذارد تا از مجموعهٔ گستردهٔ Moduleهای Third-Party موجود برای Platform زیربنایی استفاده کنید.

#### فلسفه

در سال‌های اخیر، به لطف Node.js، زبان JavaScript به «زبان مشترک» وب هم برای برنامه‌های Frontend و هم برای برنامه‌های Backend تبدیل شده است. این روند به شکل‌گیری پروژه‌هایی مانند [Angular](https://angular.dev/)، [React](https://github.com/facebook/react) و [Vue](https://github.com/vuejs/core) انجامیده است که بهره‌وری توسعه‌دهندگان را بالا می‌برند و ساخت برنامه‌های Frontend سریع، Testable و توسعه‌پذیر را ممکن می‌سازند. با اینکه تعداد زیادی کتابخانه، Helper و ابزار عالی برای Node.js (و JavaScript سمت Server) وجود دارد، هیچ‌یک از آن‌ها مسئلهٔ اصلی یعنی **معماری** را به‌طور مؤثر حل نمی‌کند.

Nest یک معماری آماده برای برنامه فراهم می‌کند که به توسعه‌دهندگان و تیم‌ها امکان می‌دهد برنامه‌هایی بسیار Testable، مقیاس‌پذیر، Loosely Coupled و قابل‌نگهداری بسازند. این معماری به‌شدت از Angular الهام گرفته است.

تیم Nest مجموعه‌ای از پکیج‌های First-Party مبتنی بر این معماری را نگهداری می‌کند. این پکیج‌ها نیازهای رایج در بیشتر Backendها را پوشش می‌دهند، از جمله Authentication و Authorization، دسترسی به داده‌ها، Queueها و زمان‌بندی، ایمیل، File Storage، ترجمه، Webhookها، Workflowها، GraphQL، WebSockets، Microserviceها، Observability و AI. تمام این پکیج‌ها با الگوی یکسانی به برنامه متصل می‌شوند. به همین دلیل Nest یک Framework از نوع Batteries-Included است. برای مشاهدهٔ پکیج مربوط به هر نیاز، به [Batteries included](/faq/batteries-included) مراجعه کنید.

#### نصب

برای شروع، می‌توانید ساختار اولیهٔ پروژه را با [Nest CLI](/cli/overview) ایجاد کنید یا [یک پروژهٔ Starter را Clone کنید](#روشهای-جایگزین). هر دو روش نتیجهٔ یکسانی دارند.

برای ایجاد ساختار اولیهٔ پروژه با Nest CLI، دستورهای زیر را اجرا کنید. این دستورها یک دایرکتوری جدید برای پروژه ایجاد می‌کنند و فایل‌های اولیهٔ هستهٔ Nest و Moduleهای پشتیبان را در آن قرار می‌دهند تا پروژه از همان ابتدا ساختاری متعارف داشته باشد. استفاده از **Nest CLI** را به کاربرانی که برای نخستین بار سراغ Nest می‌آیند توصیه می‌کنیم. در فصل [گام‌های نخست](/first-steps) نیز همین روش را دنبال می‌کنیم.

```bash
$ npm i -g @nestjs/cli
$ nest new project-name
```

برای یک پروژهٔ کوچک یا نسخهٔ اولیه، دستور `nest new project-name --minimal` برنامه‌ای تولید می‌کند که کد آن در [یک فایل](/cli/usages#one-file-projects) قرار دارد.

همچنین Nest برای رفع نیازهای رایج در بیشتر Backendها، پکیج‌های First-Party ارائه می‌کند، از جمله [Authentication](/security/authentication)، [ایمیل](/application/mail)، [File Storage](/application/file-storage)، [Webhookها](/http/webhooks)، [Queueها](/application/queues)، [AI](/ai/overview) و [MCP](/mcp/overview). بنابراین پیش از افزودن یک کتابخانه دیگر، این پکیج‌ها را بررسی کنید.

#### روش‌های جایگزین

به‌عنوان روش جایگزین، می‌توانید پروژهٔ Starter مربوط به TypeScript را با **Git** نصب کنید:

```bash
$ git clone https://github.com/nestjs/typescript-starter.git project
$ cd project
$ npm install
$ npm run start
```

> info **نکته** برای Clone کردن Repository بدون تاریخچهٔ Git آن، از [degit](https://github.com/Rich-Harris/degit) استفاده کنید.

مرورگر خود را باز کنید و به نشانی [`http://localhost:3000/`](http://localhost:3000/) بروید.

برای نصب نسخهٔ JavaScript این پروژهٔ Starter، در مجموعهٔ دستورهای بالا از `javascript-starter.git` استفاده کنید.

همچنین می‌توانید یک پروژهٔ جدید را از صفر و با نصب دستی پکیج‌های اصلی و پشتیبان شروع کنید. در این حالت، باید فایل‌های Boilerplate پروژه را خودتان تنظیم کنید. دست‌کم به این وابستگی‌ها نیاز دارید: `@nestjs/core`، `@nestjs/common`، `rxjs` و `reflect-metadata`. برای مطالعهٔ راهنمای گام‌به‌گام ساخت یک پروژهٔ کامل به این روش، به مقالهٔ [ساخت یک برنامهٔ NestJS از صفر با حداقل امکانات در 5 گام](https://dev.to/micalevisk/5-steps-to-create-a-bare-minimum-nestjs-app-from-scratch-5c3b) مراجعه کنید.
