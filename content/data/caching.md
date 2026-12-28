### Caching

Caching یک **تکنیک** ساده و کارآمد برای بهبود عملکرد برنامه است. Cache به‌عنوان یک لایهٔ ذخیره‌سازی موقت عمل می‌کند که دسترسی سریع به داده‌های پرکاربرد را فراهم می‌آورد تا نیازی به واکشی یا محاسبهٔ مکرر اطلاعات یکسان نباشد. در نتیجه، برنامه سریع‌تر پاسخ می‌دهد و کارایی کلی آن افزایش می‌یابد.

#### نصب

برای شروع کار با Caching در Nest، پکیج `@nestjs/cache-manager` را به‌همراه پکیج `cache-manager` نصب کنید:

```bash
$ npm install @nestjs/cache-manager cache-manager
```

به‌صورت پیش‌فرض، همه‌چیز در حافظه ذخیره می‌شود. از آنجا که `cache-manager` در زیرساخت خود از [Keyv](https://keyv.org/docs/) استفاده می‌کند، می‌توانید با نصب پکیج مناسب از یک راهکار ذخیره‌سازی دیگر مانند Redis استفاده کنید. بخش [استفاده از Cache Storeهای جایگزین](/data/caching#استفاده-از-cache-storeهای-جایگزین) را در ادامه ببینید.

#### Cache درون‌حافظه‌ای

برای فعال‌سازی Caching در برنامه، `CacheModule` را Import کرده و با متد `register()` پیکربندی کنید:

```typescript
import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { AppController } from './app.controller.js';

@Module({
  imports: [CacheModule.register()],
  controllers: [AppController],
})
export class AppModule {}
```

این پیکربندی، Caching درون‌حافظه‌ای را با تنظیمات پیش‌فرض راه‌اندازی می‌کند تا بتوانید بلافاصله ذخیرهٔ داده‌ها در Cache را آغاز کنید.

#### تعامل با Cache Store

برای تعامل با Instance مربوط به Cache Manager، آن را با استفاده از Token `CACHE_MANAGER` به شکل زیر به کلاس خود تزریق کنید:

```typescript
constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}
```

> info **نکته** کلاس `Cache` و Token `CACHE_MANAGER` هر دو از پکیج `@nestjs/cache-manager` Import می‌شوند.

برای بازیابی داده‌ها از Cache، متد `get()` را روی Instance مربوط به `Cache` (از پکیج `cache-manager`) فراخوانی کنید. اگر مورد درخواستی در Cache وجود نداشته باشد، `get()` مقدار `undefined` برمی‌گرداند (پکیج `cache-manager` در نسخهٔ v6 به‌جای آن `null` برمی‌گرداند). هنگام مهاجرت، هر دو را به‌عنوان Cache Miss در نظر بگیرید.

```typescript
const value = await this.cacheManager.get('key');
```

برای افزودن یک مورد به Cache، از متد `set()` استفاده کنید:

```typescript
await this.cacheManager.set('key', 'value');
```

> warning **توجه** Cache Store درون‌حافظه‌ای پیش‌فرض، به‌جای کپی کردن مقدار، ارجاعی به آن را نگه می‌دارد. متد `get()` همان شیئی را برمی‌گرداند که به `set()` ارسال شده است. اگر بعداً آن شیء را تغییر دهید، مقدار ذخیره‌شده در Cache نیز تغییر می‌کند. مقادیر ذخیره‌شده در Cache را فقط بخوانید یا پیش از تغییر از آن‌ها کپی بگیرید. در مقابل، Storeهای Keyv در بخش [استفاده از Cache Storeهای جایگزین](/data/caching#استفاده-از-cache-storeهای-جایگزین) مقادیر را به JSON Serialize می‌کنند. در نتیجه، Instanceهای کلاس‌ها به‌صورت اشیای ساده و اشیای `Date` به‌صورت رشته بازمی‌گردند.

می‌توانید برای یک کلید مشخص، مقدار TTL (زمان انقضا به میلی‌ثانیه) را به شکل زیر تعیین کنید:

```typescript
await this.cacheManager.set('key', 'value', 1000);
```

در اینجا، مورد ذخیره‌شده در Cache پس از یک ثانیه منقضی می‌شود.

برای ذخیرهٔ موردی که هرگز منقضی نشود، برای TTL مقدار `0` را ارسال کنید:

```typescript
await this.cacheManager.set('key', 'value', 0);
```

برای حذف یک مورد از Cache، از متد `del()` استفاده کنید:

```typescript
await this.cacheManager.del('key');
```

برای پاک کردن کل Cache، از متد `clear()` استفاده کنید:

```typescript
await this.cacheManager.clear();
```

#### Cache کردن خودکار Responseها

> warning **هشدار** در برنامه‌های [GraphQL](/graphql/quick-start)، Interceptorها برای هر Field Resolver به‌صورت جداگانه اجرا می‌شوند. در نتیجه، `CacheModule` (که از Interceptorها برای Cache کردن Responseها استفاده می‌کند) در آنجا به‌درستی کار نمی‌کند.

برای Cache کردن خودکار Responseها، `CacheInterceptor` را در محلی که می‌خواهید داده‌ها Cache شوند متصل کنید:

```typescript
@Controller()
@UseInterceptors(CacheInterceptor)
export class AppController {
  @Get()
  findAll(): string[] {
    return [];
  }
}
```

> warning **هشدار** به‌صورت پیش‌فرض فقط Endpointهای `GET` در Cache ذخیره می‌شوند (قرار دادن صریح `@CacheKey()` روی یک Route Handler این بررسی را دور می‌زند). همچنین آن دسته از Routeهای HTTP که شیء Response بومی (`@Res()`) را تزریق می‌کنند، نمی‌توانند از `CacheInterceptor` استفاده کنند. برای جزئیات بیشتر بخش [نگاشت Response](/interceptors#نگاشت-response) را ببینید.

برای کاهش Boilerplate، می‌توانید `CacheInterceptor` را به‌صورت سراسری به تمام Endpointها متصل کنید:

```typescript
import { Module } from '@nestjs/common';
import { CacheModule, CacheInterceptor } from '@nestjs/cache-manager';
import { AppController } from './app.controller.js';
import { APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  imports: [CacheModule.register()],
  controllers: [AppController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: CacheInterceptor,
    },
  ],
})
export class AppModule {}
```

#### زمان ماندگاری (TTL)

به‌صورت پیش‌فرض `ttl` تنظیم نشده است؛ بنابراین ورودی‌های Cache هرگز منقضی نمی‌شوند (مشابه تنظیم آن روی `0`). برای تعیین یک [TTL](https://en.wikipedia.org/wiki/Time_to_live) سفارشی، گزینهٔ `ttl` را به متد `register()` ارسال کنید:

```typescript
CacheModule.register({
  ttl: 5000, // milliseconds
});
```

#### استفادهٔ سراسری از Module

برای استفاده از `CacheModule` در سایر Moduleها، باید آن را Import کنید (مانند هر Nest Module دیگری). به‌عنوان جایگزین، با تنظیم Property `isGlobal` در شیء گزینه‌ها روی `true`، همان‌طور که در زیر نشان داده شده است، آن را به‌عنوان یک [Module سراسری](/modules#global-modules) تعریف کنید. در این حالت، پس از بارگذاری `CacheModule` در Module ریشه (برای نمونه `AppModule`)، نیازی به Import کردن آن در سایر Moduleها نیست.

```typescript
CacheModule.register({
  isGlobal: true,
});
```

#### بازنویسی تنظیمات Cache سراسری

هنگامی که `CacheInterceptor` به‌صورت سراسری متصل است، ورودی‌های Cache با کلیدی ذخیره می‌شوند که به‌طور خودکار از URL مربوط به Request تولید می‌شود. می‌توانید برخی تنظیمات Cache (`@CacheKey()` و `@CacheTTL()`) را در سطح هر متد بازنویسی کنید تا راهبرد Caching را برای متد‌های خاص Controller سفارشی کنید. این کار بیش از همه هنگام استفاده از [Cache Storeهای مختلف](/data/caching#using-alternative-cache-stores) کاربرد دارد.

همچنین می‌توانید Decorator `@CacheTTL()` را روی یک Controller اعمال کنید تا TTL تمام Routeهای آن را تنظیم کنید. هنگامی که هر دو تنظیم TTL در سطح Controller و سطح متد تعریف شده باشند، تنظیم سطح متد اولویت دارد.

```typescript
@Controller()
@CacheTTL(5000)
export class AppController {
  @CacheKey('custom_key')
  @CacheTTL(2000)
  findAll(): string[] {
    return [];
  }
}
```

> info **نکته** Decoratorهای `@CacheKey()` و `@CacheTTL()` از پکیج `@nestjs/cache-manager` Import می‌شوند.

می‌توانید از Decorator `@CacheKey()` با یا بدون `@CacheTTL()` متناظر و بالعکس استفاده کنید تا فقط کلید یا فقط TTL را بازنویسی کنید. تنظیماتی که با Decorator بازنویسی نشده باشند از مقادیر پیش‌فرض ثبت‌شده در Module استفاده می‌کنند (بخش [زمان ماندگاری (TTL)](/data/caching#زمان-ماندگاری-ttl) را ببینید).

#### WebSocketها و Microserviceها

می‌توانید `CacheInterceptor` را روی Subscriberهای WebSocket و الگوهای Microservice نیز (صرف‌نظر از Transport مورد استفاده) اعمال کنید.

```typescript
@@filename()
@CacheKey('events')
@UseInterceptors(CacheInterceptor)
@SubscribeMessage('events')
handleEvent(client: Client, data: string[]): string[] {
  return [];
}
@@switch
@CacheKey('events')
@UseInterceptors(CacheInterceptor)
@SubscribeMessage('events')
handleEvent(client, data) {
  return [];
}
```

در این موارد، استفاده از Decorator `@CacheKey()` الزامی است، زیرا کلید ذخیره و بازیابی داده‌ها در Cache را مشخص می‌کند. بدون آن، Responseها Cache نمی‌شوند. همچنین به یاد داشته باشید که **نباید همه‌چیز را Cache کنید**. اگر عملیاتی فراتر از خواندن داده‌ها می‌رود و منطق کسب‌وکار را اجرا می‌کند، هرگز آن را Cache نکنید.

همچنین می‌توانید زمان انقضای Cache (TTL) را با Decorator `@CacheTTL()` مشخص کنید که TTL پیش‌فرض را بازنویسی می‌کند:

```typescript
@@filename()
@CacheKey('events')
@CacheTTL(1000)
@UseInterceptors(CacheInterceptor)
@SubscribeMessage('events')
handleEvent(client: Client, data: string[]): string[] {
  return [];
}
@@switch
@CacheKey('events')
@CacheTTL(1000)
@UseInterceptors(CacheInterceptor)
@SubscribeMessage('events')
handleEvent(client, data) {
  return [];
}
```

> info **نکته** در برنامه‌های HTTP، Decorator `@CacheTTL()` با یا بدون `@CacheKey()` متناظر کار می‌کند. در بافت‌های WebSocket و Microservice، بدون `@CacheKey()` هیچ اثری ندارد، زیرا بدون کلید چیزی Cache نمی‌شود.

#### تنظیم ردیابی

به‌صورت پیش‌فرض، Nest از URL مربوط به Request (در برنامه‌های HTTP) یا کلید Cache تنظیم‌شده از طریق Decorator `@CacheKey()` (در برنامه‌های WebSocket و Microservice) برای مرتبط کردن ورودی‌های Cache با Endpointهای شما استفاده می‌کند. گاهی ممکن است بخواهید ورودی‌ها را بر اساس عوامل دیگری مانند Headerهای HTTP (برای نمونه `Authorization` برای شناسایی دقیق Endpointهای `profile`) ردیابی کنید.

برای این کار، یک Subclass از `CacheInterceptor` بسازید و متد `trackBy()` را بازنویسی کنید:

```typescript
@Injectable()
class HttpCacheInterceptor extends CacheInterceptor {
  trackBy(context: ExecutionContext): string | undefined {
    return 'key';
  }
}
```

#### استفاده از Cache Storeهای جایگزین

برای تغییر به یک Cache Store دیگر، ابتدا پکیج مناسب آن را نصب کنید. برای نمونه، برای استفاده از Redis، پکیج `@keyv/redis` را نصب کنید. مثال زیر همچنین از Store درون‌حافظه‌ای پکیج `cacheable` استفاده می‌کند:

```bash
$ npm install @keyv/redis cacheable
```

پس از نصب، می‌توانید `CacheModule` را به شکل زیر با چند Store ثبت کنید:

```typescript
import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { AppController } from './app.controller.js';
import { createKeyv } from '@keyv/redis';
import { Keyv } from 'keyv';
import { KeyvCacheableMemory } from 'cacheable';

@Module({
  imports: [
    CacheModule.registerAsync({
      useFactory: async () => {
        const redisStore = createKeyv('redis://localhost:6379');
        redisStore.on('error', (err) => console.error('Redis error:', err));

        return {
          stores: [
            new Keyv({
              store: new KeyvCacheableMemory({ ttl: 60000, lruSize: 5000 }),
            }),
            redisStore,
          ],
        };
      },
    }),
  ],
  controllers: [AppController],
})
export class AppModule {}
```

این مثال دو Store ثبت می‌کند: `CacheableMemory` و یک Store مبتنی بر Redis. `CacheableMemory` یک Store درون‌حافظه‌ای است که با Adapter ذخیره‌سازی `KeyvCacheableMemory` ساخته می‌شود، در حالی که Store مربوط به Redis با تابع کمکی `createKeyv()` از `@keyv/redis` ساخته می‌شود. آرایهٔ `stores` مشخص می‌کند از کدام Storeها می‌خواهید استفاده کنید. نخستین Store در آرایه، Store پیش‌فرض است و بقیه Fallback Store هستند.

> warning **هشدار** همواره یک Listener برای Event `'error'` به Store مربوط به Redis متصل کنید، همان‌طور که در بالا نشان داده شده است. هنگامی که اتصال Redis قطع شود، Store یک Event `'error'` منتشر می‌کند و اگر هیچ Listenerی برای این Event ثبت نشده باشد، Keyv خطایی پرتاب می‌کند که می‌تواند باعث Crash شدن برنامه شود.

برای اطلاعات بیشتر دربارهٔ Storeهای موجود، [مستندات Keyv](https://keyv.org/docs/) را ببینید.

#### پیکربندی ناهمزمان

ممکن است بخواهید گزینه‌های Module را به‌جای حالت ایستا در Compile Time، به‌صورت ناهمزمان ارسال کنید. در این حالت از متد `registerAsync()` استفاده کنید که چند روش برای مدیریت پیکربندی ناهمزمان فراهم می‌کند.

یک روش، استفاده از تابع Factory است:

```typescript
CacheModule.registerAsync({
  useFactory: () => ({
    ttl: 5000,
  }),
});
```

این Factory مانند سایر Factoryهای ناهمزمان Module رفتار می‌کند: می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند.

```typescript
CacheModule.registerAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    ttl: configService.get('CACHE_TTL'),
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید از ساختار `useClass` استفاده کنید:

```typescript
CacheModule.registerAsync({
  useClass: CacheConfigService,
});
```

این ساختار، `CacheConfigService` را درون `CacheModule` نمونه‌سازی می‌کند و از آن برای دریافت شیء گزینه‌ها استفاده می‌کند. `CacheConfigService` باید Interface `CacheOptionsFactory` را برای ارائهٔ گزینه‌های پیکربندی پیاده‌سازی کند:

```typescript
@Injectable()
class CacheConfigService implements CacheOptionsFactory {
  createCacheOptions(): CacheModuleOptions {
    return {
      ttl: 5000,
    };
  }
}
```

برای استفاده از یک Provider پیکربندی موجود که از Module دیگری Import شده است، از ساختار `useExisting` استفاده کنید:

```typescript
CacheModule.registerAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

این روش همانند `useClass` عمل می‌کند، با یک تفاوت کلیدی: `CacheModule` در Moduleهای Import شده جست‌وجو می‌کند تا به‌جای ساخت Instance اختصاصی خود، از همان `ConfigService` ساخته‌شدهٔ قبلی دوباره استفاده کند.

> info **نکته** `CacheModule#register`، `CacheModule#registerAsync` و `CacheOptionsFactory` یک Generic (آرگومان نوع) اختیاری می‌پذیرند که گزینه‌های پیکربندی مخصوص هر Store را محدود و Type-Safe می‌کند.

همچنین می‌توانید `extraProviders` را به متد `registerAsync()` ارسال کنید. این Providerها با Providerهای Module ادغام می‌شوند:

```typescript
CacheModule.registerAsync({
  imports: [ConfigModule],
  useClass: ConfigService,
  extraProviders: [MyAdditionalProvider],
});
```

این ویژگی زمانی مفید است که می‌خواهید وابستگی‌های اضافی را در اختیار تابع Factory یا Constructor کلاس قرار دهید.

#### مثال

یک مثال اجرایی در [نمونهٔ Cache](https://github.com/nestjs/nest/tree/master/sample/20-cache) در دسترس است.
