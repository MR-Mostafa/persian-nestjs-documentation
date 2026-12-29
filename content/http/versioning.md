### Versioning

> info **نکته** این فصل تنها برای برنامه‌های مبتنی بر HTTP کاربرد دارد.

Versioning به شما امکان می‌دهد **نسخه‌های مختلف** Controllerها یا Routeهای مجزا را در یک برنامهٔ واحد اجرا کنید. برنامه‌ها به‌طور مداوم تغییر می‌کنند و اغلب لازم است Breaking Changeها را اعمال کنید و هم‌زمان از نسخهٔ قبلی برنامه نیز پشتیبانی کنید.

Nest از چهار نوع Versioning پشتیبانی می‌کند:

<table>
  <tr>
    <td><a href='http/versioning#uri-versioning-type'><code>URI Versioning</code></a></td>
    <td>نسخه درون URI مربوط به Request ارسال می‌شود (پیش‌فرض)</td>
  </tr>
  <tr>
    <td><a href='http/versioning#header-versioning-type'><code>Header Versioning</code></a></td>
    <td>یک Request Header سفارشی نسخه را مشخص می‌کند</td>
  </tr>
  <tr>
    <td><a href='http/versioning#media-type-versioning-type'><code>Media Type Versioning</code></a></td>
    <td>Header <code>Accept</code> در Request نسخه را مشخص می‌کند</td>
  </tr>
  <tr>
    <td><a href='http/versioning#custom-versioning-type'><code>Custom Versioning</code></a></td>
    <td>هر بخشی از Request می‌تواند نسخه (یا نسخه‌ها) را مشخص کند. شما یک تابع سفارشی ارائه می‌دهید که نسخه (یا نسخه‌ها) را استخراج می‌کند.</td>
  </tr>
</table>

#### نوع URI Versioning

در URI Versioning از نسخه‌ای استفاده می‌شود که درون URI مربوط به Request ارسال می‌شود؛ مانند `https://example.com/v1/route` و `https://example.com/v2/route`.

> warning **توجه** در URI Versioning، نسخه به‌صورت خودکار پس از <a href="/faq/global-prefix">پیشوند مسیر سراسری</a> (در صورت وجود) و پیش از مسیر هر Controller یا Route به URI اضافه می‌شود.

برای فعال کردن URI Versioning در برنامهٔ خود، به‌صورت زیر عمل کنید:

```typescript
@@filename(main)
const app = await NestFactory.create(AppModule);
// or "app.enableVersioning()"
app.enableVersioning({
  type: VersioningType.URI,
});
await app.listen(process.env.PORT ?? 3000);
```

> warning **توجه** به‌صورت پیش‌فرض، نسخه در URI به‌طور خودکار با پیشوند `v` می‌آید. برای تغییر این پیشوند، کلید `prefix` را روی مقدار دلخواه خود تنظیم کنید یا برای غیرفعال کردن آن، مقدارش را `false` قرار دهید.

> info **نکته** Enum `VersioningType` برای استفاده در Property `type` در دسترس است و از پکیج `@nestjs/common` Import می‌شود.

#### نوع Header Versioning

در Header Versioning از یک Request Header سفارشی به انتخاب کاربر استفاده می‌شود و مقدار آن، نسخهٔ مورد استفاده برای Request را مشخص می‌کند.

برای فعال کردن **Header Versioning** در برنامهٔ خود، به‌صورت زیر عمل کنید:

```typescript
@@filename(main)
const app = await NestFactory.create(AppModule);
app.enableVersioning({
  type: VersioningType.HEADER,
  header: 'Custom-Header',
});
await app.listen(process.env.PORT ?? 3000);
```

Property `header` نام Header حاوی نسخهٔ Request است.

> info **نکته** Enum `VersioningType` برای استفاده در Property `type` در دسترس است و از پکیج `@nestjs/common` Import می‌شود.

#### نوع Media Type Versioning

در Media Type Versioning از Header `Accept` در Request برای مشخص کردن نسخه استفاده می‌شود.

درون Header `Accept`، نسخه با یک نقطه‌ویرگول (`;`) از Media Type جدا می‌شود و پس از این نقطه‌ویرگول، یک جفت کلید-مقدار قرار می‌گیرد که نسخهٔ مورد استفاده برای Request را نشان می‌دهد؛ مانند `Accept: application/json;v=2`. کلید به‌عنوان پیشوند نسخه در نظر گرفته می‌شود؛ بنابراین Property `key` باید هم کلید و هم جداکننده را شامل شود.

برای فعال کردن **Media Type Versioning** در برنامهٔ خود، به‌صورت زیر عمل کنید:

```typescript
@@filename(main)
const app = await NestFactory.create(AppModule);
app.enableVersioning({
  type: VersioningType.MEDIA_TYPE,
  key: 'v=',
});
await app.listen(process.env.PORT ?? 3000);
```

Property `key` شامل کلید و جداکنندهٔ جفت کلید-مقداری است که نسخه را در بر دارد. برای `Accept: application/json;v=2`، Property `key` را روی `v=` تنظیم کنید.

> info **نکته** Enum `VersioningType` برای استفاده در Property `type` در دسترس است و از پکیج `@nestjs/common` Import می‌شود.

#### نوع Custom Versioning

در Custom Versioning می‌توان نسخه (یا نسخه‌ها) را از هر بخشی از Request استخراج کرد. Nest، Request ورودی را با یک تابع `extractor` تحلیل می‌کند که یک رشته یا آرایه‌ای از رشته‌ها بازمی‌گرداند.

اگر درخواست‌کننده چندین نسخه ارائه دهد، تابع Extractor می‌تواند آرایه‌ای از رشته‌ها را که از بالاترین نسخه به پایین‌ترین نسخه مرتب شده‌اند بازگرداند. تطبیق نسخه‌ها با Routeها به‌ترتیب از بالاترین به پایین‌ترین انجام می‌شود.

اگر `extractor` یک رشتهٔ خالی یا آرایهٔ خالی برگرداند، هیچ Route نسخه‌بندی‌شده‌ای تطبیق نمی‌یابد و Request ارسال‌شده به آن Status Code `404` دریافت می‌کند. Routeهای [`VERSION_NEUTRAL`](/http/versioning#version-neutral) همچنان تطبیق می‌یابند؛ همچنین در صورتی که [نسخهٔ پیش‌فرض سراسری](/http/versioning#نسخهٔ-پیشفرض-سراسری) تنظیم نشده باشد، Routeهایی که نسخه‌ای مشخص نکرده‌اند نیز تطبیق می‌یابند.

برای مثال، اگر یک Request ورودی اعلام کند که از نسخه‌های `1`، `2` و `3` پشتیبانی می‌کند، `extractor` **باید** مقدار `['3', '2', '1']` را برگرداند. این کار تضمین می‌کند که بالاترین نسخهٔ ممکن Route در اولویت انتخاب شود.

اگر نسخه‌های `['3', '2', '1']` استخراج شوند، اما Routeها تنها برای نسخه‌های `2` و `1` وجود داشته باشند، Route منطبق با نسخهٔ `2` انتخاب می‌شود (نسخهٔ `3` نادیده گرفته می‌شود).

> warning **توجه** با Adapterهای Express و Node، تابع `extractor` خود را طوری پیاده‌سازی کنید که تنها یک نسخه (یک رشته یا آرایه‌ای با یک عنصر) برگرداند. انتخاب بالاترین نسخهٔ منطبق از یک آرایهٔ چندعنصری با این Adapterها **به‌طور مطمئن کار نمی‌کند**، زیرا Routeهایی که مسیر مشترک دارند به‌ترتیب ثبت بررسی می‌شوند. اگر به این رفتار نیاز دارید، از Fastify Adapter استفاده کنید، زیرا هم از انتخاب یک نسخهٔ مشخص و هم از انتخاب بالاترین نسخهٔ منطبق پشتیبانی می‌کند.

برای فعال کردن **Custom Versioning** در برنامهٔ خود، یک تابع `extractor` ایجاد کنید و آن را به `enableVersioning()` ارسال کنید:

```typescript
@@filename(main)
// Example extractor that pulls out a list of versions from a custom header and turns it into a sorted array.
// This example uses Fastify, but Express requests can be processed in a similar way.
const extractor = (request: FastifyRequest): string | string[] =>
  [request.headers['custom-versioning-field'] ?? '']
     .flatMap(v => v.split(','))
     .filter(v => !!v)
     .sort()
     .reverse()

const app = await NestFactory.create(AppModule);
app.enableVersioning({
  type: VersioningType.CUSTOM,
  extractor,
});
await app.listen(process.env.PORT ?? 3000);
```

#### نحوهٔ استفاده

Versioning به شما اجازه می‌دهد Controllerها و Routeهای مجزا را نسخه‌بندی کنید و همچنین برخی منابع را از Versioning مستثنا کنید. نحوهٔ استفاده صرف‌نظر از نوع Versioning برنامهٔ شما یکسان است.

> warning **توجه** اگر Versioning برای برنامه فعال باشد اما یک Controller یا Route نسخه‌ای مشخص نکند (و هیچ [نسخهٔ پیش‌فرض سراسری](/http/versioning#نسخهٔ-پیشفرض-سراسری) تنظیم نشده باشد)، آن Controller یا Route مانند یک منبع [`VERSION_NEUTRAL`](/http/versioning#version-neutral) رفتار می‌کند. در URI Versioning، تنها در مسیر بدون نسخهٔ خود ارائه می‌شود (`/cats`، درحالی‌که `/v1/cats` Status Code `404` دریافت می‌کند). در سایر انواع Versioning، با هر نسخه‌ای که Request داشته باشد یا حتی بدون نسخه ارائه می‌شود. یک Request که شامل نسخه‌ای بدون Controller یا Route متناظر باشد Status Code `404` دریافت می‌کند؛ همین‌طور یک Request بدون نسخه زمانی که تنها Controllerها یا Routeهای نسخه‌بندی‌شده با مسیر آن مطابقت داشته باشند.

#### نسخه‌های Controller

می‌توان یک نسخه را روی یک Controller اعمال کرد تا نسخهٔ تمام Routeهای درون آن Controller تنظیم شود.

برای افزودن نسخه به یک Controller، به‌صورت زیر عمل کنید:

```typescript
@@filename(cats.controller)
@Controller({
  version: '1',
})
export class CatsControllerV1 {
  @Get('cats')
  findAll(): string {
    return 'This action returns all cats for version 1';
  }
}
@@switch
@Controller({
  version: '1',
})
export class CatsControllerV1 {
  @Get('cats')
  findAll() {
    return 'This action returns all cats for version 1';
  }
}
```

#### نسخه‌های Route

می‌توان یک نسخه را روی یک Route مجزا اعمال کرد. این نسخه هر نسخهٔ دیگری را که بر آن Route اثر می‌گذارد، مانند نسخهٔ Controller، Override می‌کند.

برای افزودن نسخه به یک Route مجزا، به‌صورت زیر عمل کنید:

```typescript
@@filename(cats.controller)
import { Controller, Get, Version } from '@nestjs/common';

@Controller()
export class CatsController {
  @Version('1')
  @Get('cats')
  findAllV1(): string {
    return 'This action returns all cats for version 1';
  }

  @Version('2')
  @Get('cats')
  findAllV2(): string {
    return 'This action returns all cats for version 2';
  }
}
@@switch
import { Controller, Get, Version } from '@nestjs/common';

@Controller()
export class CatsController {
  @Version('1')
  @Get('cats')
  findAllV1() {
    return 'This action returns all cats for version 1';
  }

  @Version('2')
  @Get('cats')
  findAllV2() {
    return 'This action returns all cats for version 2';
  }
}
```

#### چندین نسخه

می‌توان چندین نسخه را روی یک Controller یا Route اعمال کرد. برای استفاده از چندین نسخه، مقدار نسخه را به‌شکل یک آرایه تنظیم کنید:

```typescript
@@filename(cats.controller)
@Controller({
  version: ['1', '2'],
})
export class CatsController {
  @Get('cats')
  findAll(): string {
    return 'This action returns all cats for version 1 or 2';
  }
}
@@switch
@Controller({
  version: ['1', '2'],
})
export class CatsController {
  @Get('cats')
  findAll() {
    return 'This action returns all cats for version 1 or 2';
  }
}
```

#### نسخهٔ «خنثی»

برخی Controllerها یا Routeها صرف‌نظر از نسخه، رفتار یکسانی دارند. برای پشتیبانی از این حالت، نسخه را روی Symbol `VERSION_NEUTRAL` تنظیم کنید.

یک Request ورودی صرف‌نظر از نسخهٔ مشخص‌شده، از جمله زمانی که Request اصلاً هیچ نسخه‌ای نداشته باشد، به Controller یا Route دارای `VERSION_NEUTRAL` نگاشت می‌شود.

> warning **توجه** در URI Versioning، یک منبع `VERSION_NEUTRAL` نسخه را در URI خود ندارد.

برای افزودن یک Controller یا Route خنثی از نظر نسخه، به‌صورت زیر عمل کنید:

```typescript
@@filename(cats.controller)
import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';

@Controller({
  version: VERSION_NEUTRAL,
})
export class CatsController {
  @Get('cats')
  findAll(): string {
    return 'This action returns all cats regardless of version';
  }
}
@@switch
import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';

@Controller({
  version: VERSION_NEUTRAL,
})
export class CatsController {
  @Get('cats')
  findAll() {
    return 'This action returns all cats regardless of version';
  }
}
```

> warning **توجه** یک Controller یا Route خنثی از نظر نسخه، یا موردی را که در نبود [نسخهٔ پیش‌فرض سراسری](/http/versioning#نسخهٔ-پیشفرض-سراسری) نسخه‌ای مشخص نمی‌کند، پس از تمام Controllerها یا Routeهای نسخه‌بندی‌شدهٔ هم‌مسیر ثبت کنید: آن را در آرایهٔ `controllers` مربوط به Module پس از آن‌ها بیاورید، در همان Controller پایین‌تر از آن‌ها تعریف کنید یا در Module دیگری قرار دهید که پس از Module آن‌ها ثبت می‌شود. Controllerهای خود یک Module پیش از Controllerهای Moduleهایی که Import می‌کند ثبت می‌شوند و Moduleهای Importشده به‌ترتیب آرایهٔ `imports` ثبت می‌شوند. با Adapterهای Express و Node و در هر نوع Versioning به‌جز URI Versioning، Routeهایی که مسیر مشترک دارند به‌ترتیب ثبت بررسی می‌شوند؛ بنابراین یک Route خنثی از نظر نسخه که زودتر ثبت شده باشد، Requestهایی را که برای Routeهای نسخه‌بندی‌شده در نظر گرفته شده‌اند نیز دریافت می‌کند.

#### نسخهٔ پیش‌فرض سراسری

اگر نمی‌خواهید برای هر Controller یا Route مجزا نسخه مشخص کنید، یا می‌خواهید نسخهٔ خاصی به‌عنوان پیش‌فرض برای هر Controller یا Route بدون نسخه عمل کند، `defaultVersion` را به‌صورت زیر تنظیم کنید:

```typescript
@@filename(main)
app.enableVersioning({
  // ...
  defaultVersion: '1',
  // or: defaultVersion: ['1', '2'],
  // or: defaultVersion: VERSION_NEUTRAL,
});
```

#### Versioning در Middleware

[Middleware](/middleware) نیز می‌تواند از Metadata مربوط به Versioning برای هدف قرار دادن نسخهٔ خاصی از یک Route استفاده کند. برای این کار، Property `version` را در شیء Route ارسال‌شده به متد `MiddlewareConsumer.forRoutes()` تنظیم کنید:

```typescript
@@filename(app.module)
import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { LoggerMiddleware } from './common/middleware/logger.middleware.js';
import { CatsModule } from './cats/cats.module.js';
import { CatsController } from './cats/cats.controller.js';

@Module({
  imports: [CatsModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: 'cats', method: RequestMethod.GET, version: '2' });
  }
}
```

در URI Versioning، کد بالا `LoggerMiddleware` را تنها روی نسخهٔ `'2'` از Endpoint `/cats` اعمال می‌کند، زیرا هر نسخه در مسیر اختصاصی خود ارائه می‌شود.

> warning **توجه** در Header، Media Type یا Custom Versioning، تمام نسخه‌های یک Endpoint مسیر واحدی را به اشتراک می‌گذارند؛ بنابراین Middleware برای Requestهای مربوط به تمام نسخه‌های `/cats` اجرا می‌شود. برای اجرای کد تنها برای یک نسخه در این انواع Versioning، به‌جای آن از یک Guard یا Interceptor روی Controller یا Route Handler همان نسخه استفاده کنید.
