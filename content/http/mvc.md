### Model-View-Controller

به‌صورت پیش‌فرض، Nest در پشت صحنه از کتابخانهٔ [Express](https://github.com/expressjs/express) استفاده می‌کند. در نتیجه، هر تکنیکی که برای استفاده از الگوی MVC (Model-View-Controller) در Express وجود دارد، در Nest نیز قابل استفاده است.

ابتدا با استفاده از ابزار [CLI](https://github.com/nestjs/nest-cli) یک برنامهٔ Nest جدید بسازید:

```bash
$ npm i -g @nestjs/cli
$ nest new project
```

برای ساخت یک برنامهٔ MVC، به یک [Template Engine](https://expressjs.com/en/guide/using-template-engines.html) نیز نیاز دارید تا HTML Viewها را رندر کند:

```bash
$ npm install --save hbs
```

این مثال از موتور `hbs` ([Handlebars](https://github.com/pillarjs/hbs#readme)) استفاده می‌کند، اما می‌توانید از هر موتوری که با نیازهای شما سازگار است استفاده کنید. پس از پایان نصب، نمونهٔ Express را با کد زیر پیکربندی کنید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
  );

  app.useStaticAssets(join(import.meta.dirname, '..', 'public'));
  app.setBaseViewsDir(join(import.meta.dirname, '..', 'views'));
  app.setViewEngine('hbs');

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { join } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(
    AppModule,
  );

  app.useStaticAssets(join(import.meta.dirname, '..', 'public'));
  app.setBaseViewsDir(join(import.meta.dirname, '..', 'views'));
  app.setViewEngine('hbs');

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

این کد به Express می‌گوید که پوشهٔ `public` محل ذخیرهٔ فایل‌های استاتیک است، پوشهٔ `views` حاوی Templateهاست و Template Engine `hbs` خروجی HTML را رندر می‌کند.

> info **نکته** همین فراخوانی‌ها با `NodeAdapter` نیز کار می‌کنند: به‌جای آن، برنامه را با `new NodeAdapter()` و Type `NestNodeApplication` ایجاد کنید (بخش [Node Adapter](/http/performance#node-adapter) را ببینید). Node Adapter از Decorator `@Render()` پشتیبانی می‌کند، اما از متد `res.render()`، که در بخش [رندر پویای Template](/http/mvc#رندر-پویای-template) در ادامه آمده است، پشتیبانی نمی‌کند.

#### رندر کردن Template

اکنون یک پوشهٔ `views` ایجاد کنید و یک Template به نام `index.hbs` داخل آن قرار دهید. این Template مقدار `message` ارسال‌شده از Controller را چاپ می‌کند:

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>App</title>
  </head>
  <body>
    {{ "{{ message }\}" }}
  </body>
</html>
```

سپس فایل `app.controller` را باز کنید و محتوای آن را با کد زیر جایگزین کنید:

```typescript
@@filename(app.controller)
import { Get, Controller, Render } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  @Render('index')
  root() {
    return { message: 'Hello world!' };
  }
}
```

این کد Template مورد استفاده را در Decorator `@Render()` مشخص می‌کند و مقدار بازگشتی متد Route Handler برای رندر شدن به Template ارسال می‌شود. مقدار بازگشتی یک Object دارای Property `message` است که با Placeholder `message` در Template مطابقت دارد.

هنگامی که برنامه در حال اجرا است، مرورگر خود را باز کنید و به نشانی `http://localhost:3000` بروید. باید پیام `Hello world!` را ببینید.

#### افزودن Layout

موتور `hbs` از Layoutها پشتیبانی می‌کند: Templateهای پوشانندهٔ مشترک که Viewهای مجزا درون آن‌ها رندر می‌شوند. برای استفاده از Layout، متغیر محلی `layout` را با متد `setLocal()` (Wrapper مربوط به Nest برای [app.locals](https://expressjs.com/en/5x/api.html#app.locals) در Express) تنظیم کنید. کد قبلی را به‌صورت زیر تغییر دهید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
  );

  app.setLocal('layout', 'layouts/app');
  app.useStaticAssets(join(import.meta.dirname, '..', 'public'));
  app.setBaseViewsDir(join(import.meta.dirname, '..', 'views'));
  app.setViewEngine('hbs');

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { join } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(
    AppModule,
  );

  app.setLocal('layout', 'layouts/app');
  app.useStaticAssets(join(import.meta.dirname, '..', 'public'));
  app.setBaseViewsDir(join(import.meta.dirname, '..', 'views'));
  app.setViewEngine('hbs');

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

سپس یک پوشهٔ `layouts` درون `views` ایجاد کنید و فایل `app.hbs` را با محتوای زیر به آن اضافه کنید:

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>App</title>
  </head>
  <body>
    {{ '{' }}{{ '{' }}{{ '{' }}body{{ '}' }}{{ '}' }}{{ '}' }}
  </body>
</html>
```

سپس فایل `index.hbs` را به‌شکل زیر به‌روزرسانی کنید:

```html
{{ "{{ message }\}" }}
```

ساختار فایل‌های حاصل به‌صورت زیر خواهد بود:

<div class="file-tree">
  <div class="item">views</div>
  <div class="children">
    <div class="item">layouts</div>
    <div class="children">
      <div class="item">app.hbs</div>
    </div>
    <div class="item">index.hbs</div>
  </div>
</div>

#### رندر پویای Template

اگر منطق برنامه باید به‌صورت پویا تصمیم بگیرد که کدام Template رندر شود، از Decorator `@Res()` استفاده کنید و نام View را به‌جای Decorator `@Render()` در Route Handler مشخص کنید:

> info **نکته** هنگامی که Nest وجود Decorator `@Res()` را تشخیص دهد، شیء `response` اختصاصی کتابخانه را تزریق می‌کند و می‌توانید از آن برای رندر پویای Template استفاده کنید. برای آشنایی بیشتر با شیء `response`، [مرجع API کتابخانهٔ Express](https://expressjs.com/en/api.html) را ببینید.

```typescript
@@filename(app.controller)
import { Get, Controller, Res, Render } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private appService: AppService) {}

  @Get()
  root(@Res() res: Response) {
    return res.render(
      this.appService.getViewName(),
      { message: 'Hello world!' },
    );
  }
}
```

#### مثال

یک مثال آماده در [نمونهٔ 15-mvc](https://github.com/nestjs/nest/tree/master/sample/15-mvc) در دسترس است.

#### Fastify

همان‌طور که در فصل [HTTP Adapterها](/http/performance) اشاره شد، می‌توانید از هر HTTP Provider سازگاری در Nest استفاده کنید. یکی از این کتابخانه‌ها [Fastify](https://github.com/fastify/fastify) است. برای ساخت یک برنامهٔ MVC با Fastify، پکیج‌های زیر را نصب کنید:

```bash
$ npm i --save @fastify/static @fastify/view handlebars
```

مراحل بعدی تقریباً همان مراحل کار با Express هستند و فقط تفاوت‌های جزئی مختص هر پلتفرم دارند. پس از پایان نصب، فایل `main.ts` را باز کنید و محتوای آن را به‌روزرسانی کنید:

```typescript
@@filename(main)
import { NestFactory } from '@nestjs/core';
import { NestFastifyApplication, FastifyAdapter } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { join } from 'node:path';
import Handlebars from 'handlebars';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );
  app.useStaticAssets({
    root: join(import.meta.dirname, '..', 'public'),
    prefix: '/public/',
  });
  app.setViewEngine({
    engine: {
      handlebars: Handlebars,
    },
    templates: join(import.meta.dirname, '..', 'views'),
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
@@switch
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { join } from 'node:path';
import Handlebars from 'handlebars';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new FastifyAdapter());
  app.useStaticAssets({
    root: join(import.meta.dirname, '..', 'public'),
    prefix: '/public/',
  });
  app.setViewEngine({
    engine: {
      handlebars: Handlebars,
    },
    templates: join(import.meta.dirname, '..', 'views'),
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

API کتابخانهٔ Fastify چند تفاوت دارد، اما نتیجهٔ نهایی فراخوانی این متد‌ها یکسان است. یک تفاوت مهم این است که در Fastify، نام Template ارسالی به Decorator `@Render()` باید شامل پسوند فایل باشد:

```typescript
@@filename(app.controller)
import { Get, Controller, Render } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  @Render('index.hbs')
  root() {
    return { message: 'Hello world!' };
  }
}
```

همچنین می‌توانید از Decorator `@Res()` برای تزریق مستقیم Response استفاده کنید و مطابق کد زیر مشخص کنید کدام View رندر شود:

```typescript
import { Get, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';

@Get()
root(@Res() res: FastifyReply) {
  return res.view('index.hbs', { message: 'Hello world!' });
}
```

هنگامی که برنامه در حال اجرا است، مرورگر خود را باز کنید و به نشانی `http://localhost:3000` بروید. باید پیام `Hello world!` را ببینید.

#### مثال

یک مثال آماده در [نمونهٔ 17-mvc-fastify](https://github.com/nestjs/nest/tree/master/sample/17-mvc-fastify) در دسترس است.
