### Interceptorها

یک Interceptor، یک Class است که Decorator `@Injectable()` روی آن قرار گرفته و Interface `NestInterceptor` را پیاده‌سازی می‌کند.

<figure><img class="illustrative-image" src="/assets/Interceptors_1.png" /></figure>

Interceptorها مجموعه‌ای از قابلیت‌های الهام‌گرفته از تکنیک [Aspect Oriented Programming](https://en.wikipedia.org/wiki/Aspect-oriented_programming) (AOP) را ارائه می‌دهند و این امکان را فراهم می‌کنند که:

- منطق اضافه‌ای را پیش یا پس از اجرای یک Method متصل کنید
- نتیجهٔ بازگشتی از یک تابع را تبدیل کنید
- Exception پرتاب‌شده از یک تابع را تبدیل کنید
- رفتار پایهٔ یک تابع را گسترش دهید
- بسته به شرایط خاص (برای نمونه، برای Cache کردن)، یک تابع را به‌طور کامل Override کنید

#### مبانی

هر Interceptor، Method `intercept()` را پیاده‌سازی می‌کند که دو آرگومان می‌گیرد. آرگومان اول، Instance مربوط به `ExecutionContext` است (دقیقاً همان شیء موجود در [Guardها](/guards)). `ExecutionContext` از `ArgumentsHost` ارث‌بری می‌کند که پیش‌تر در فصل Exception Filterها آن را بررسی کردیم. در آنجا دیدیم که این شیء یک Wrapper روی آرگومان‌های ارسال‌شده به Handler اصلی است و بسته به نوع برنامه، آرایه‌های آرگومان متفاوتی را در بر می‌گیرد. برای اطلاعات بیشتر دربارهٔ این موضوع، به فصل [Exception Filterها](/exception-filters#arguments-host) مراجعه کنید.

#### Execution Context

`ExecutionContext` با ارث‌بری از `ArgumentsHost` چندین Method کمکی اضافه می‌کند که جزئیات بیشتری دربارهٔ فرایند اجرای فعلی فراهم می‌کنند. این جزئیات به شما کمک می‌کنند Interceptorهای عمومی‌تری بسازید که در مجموعهٔ گسترده‌ای از Controllerها، Methodها و Execution Contextها کار کنند. برای آشنایی بیشتر با `ExecutionContext`، به فصل [Execution Context](/fundamentals/execution-context) مراجعه کنید.

#### Call Handler

آرگومان دوم یک `CallHandler` است. Interface `CallHandler` یک Method به نام `handle()` ارائه می‌دهد که از آن برای فراخوانی Method مربوط به Route Handler در نقطه‌ای از Interceptor خود استفاده می‌کنید. اگر در پیاده‌سازی Method `intercept()` خود، `handle()` را فراخوانی نکنید، Method مربوط به Route Handler اصلاً اجرا نخواهد شد.

این به این معنا است که Method `intercept()` در عمل Stream مربوط به Request/Response را **Wrap می‌کند**. در نتیجه، می‌توانید منطق سفارشی را **هم پیش و هم پس از** اجرای Route Handler نهایی پیاده‌سازی کنید. اجرای کد **پیش از** Handler سرراست است: آن را پیش از فراخوانی `handle()` قرار دهید. برای اعمال منطق روی آنچه پس از آن رخ می‌دهد، از `Observable` بازگشتی از `handle()` استفاده کنید: می‌توانید Operatorهای [RxJS](https://github.com/ReactiveX/rxjs) را روی آن اعمال کنید تا Response را بیشتر دست‌کاری کنید. در اصطلاحات Aspect Oriented Programming، فراخوانی Route Handler (یعنی فراخوانی `handle()`) یک [Pointcut](https://en.wikipedia.org/wiki/Pointcut) نامیده می‌شود که نشان می‌دهد نقطهٔ درج منطق اضافی ما همان‌جا است.

برای نمونه، یک Request ورودی `POST /cats` را در نظر بگیرید. این Request به سمت Handler `create()` تعریف‌شده در `CatsController` هدایت می‌شود. اگر در هر نقطه‌ای از مسیر، یک Interceptor فراخوانی شود که `handle()` را صدا نزند، Method `create()` اجرا نخواهد شد. به‌محض اینکه `handle()` فراخوانی شود و به `Observable` بازگشتی از آن Subscribe شود (Nest به Stream بازگشتی از Method `intercept()` شما Subscribe می‌کند)، Handler `create()` اجرا می‌شود. هم‌زمان با عبور نتیجهٔ Handler از این Stream، می‌توانید پیش از بازگرداندن نتیجهٔ نهایی به فراخوانی‌کننده، عملیات اضافی را روی آن اعمال کنید.

<app-banner-observe></app-banner-observe>

#### Aspect Interception

نخستین کاربردی که بررسی می‌کنیم، استفاده از یک Interceptor برای ثبت تعامل کاربر در Log است (برای نمونه، ذخیرهٔ فراخوانی‌های کاربر، ارسال Asynchronous رویدادها یا محاسبهٔ یک Timestamp). مثال زیر یک `LoggingInterceptor` ساده را نشان می‌دهد:

```typescript
@@filename(logging.interceptor)
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    console.log('Before...');

    const now = Date.now();
    return next
      .handle()
      .pipe(
        tap(() => console.log(`After... ${Date.now() - now}ms`)),
      );
  }
}
@@switch
import { Injectable } from '@nestjs/common';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor {
  intercept(context, next) {
    console.log('Before...');

    const now = Date.now();
    return next
      .handle()
      .pipe(
        tap(() => console.log(`After... ${Date.now() - now}ms`)),
      );
  }
}
```

> info **نکته** `NestInterceptor<T, R>` یک Generic Interface است که در آن `T` نوع مقادیر Emit شده توسط `Observable<T>` بازگشتی از `next.handle()` (یعنی Response Stream) و `R` نوع مقادیر Emit شده توسط `Observable<R>` بازگشتی از `intercept()` است.

> warning **توجه** Interceptorها نیز مانند Controllerها، Providerها، Guardها و غیره می‌توانند از طریق `constructor` خود **وابستگی‌ها را تزریق کنند**.

از آنجا که `handle()` یک `Observable` از RxJS برمی‌گرداند، می‌توانید از طیف گسترده‌ای از Operatorها برای دست‌کاری Stream استفاده کنید. مثال بالا از Operator `tap()` استفاده می‌کند که هنگام Emit شدن نتیجهٔ Route Handler در Stream، بدون ایجاد مداخلهٔ دیگری در چرخهٔ Response، تابع Log ما را فراخوانی می‌کند. توجه داشته باشید که اگر Route Handler خطا پرتاب کند، این تابع فراخوانی نمی‌شود؛ برای اجرای منطق در آن حالت نیز، یک شیء Observer دارای Callback `error` به `tap()` بدهید یا از Operator `finalize()` استفاده کنید.

> info **نکته** زمان‌سنجی دستی یک Handler به شیوهٔ بالا، نسخهٔ حداقلی کاری است که یک APM انجام می‌دهد. [NestJS Observe](https://www.observe.nestjs.com/ 'NestJS Observe') همین اندازه‌گیری را برای تمام Controllerها، Providerها و Queue Consumerها بدون نیاز به نوشتن یا اتصال Interceptor ثبت می‌کند. همچنین زمانی را که هر یک به‌تنهایی صرف کرده است (با کسر زمان تمام مواردی که await کرده است) ثبت می‌کند. به فصل [Observability](/observability/overview) مراجعه کنید.

#### اتصال Interceptorها

برای تنظیم Interceptor، از Decorator `@UseInterceptors()` استفاده کنید. Interceptorها نیز مانند [Pipeها](/pipes) و [Guardها](/guards) می‌توانند Controller-scoped، Method-scoped یا Global-scoped باشند.

```typescript
@@filename(cats.controller)
@UseInterceptors(LoggingInterceptor)
export class CatsController {}
```

> info **نکته** Decorator `@UseInterceptors()` از Package `@nestjs/common` Import می‌شود.

با ساختار بالا، هر Route Handler تعریف‌شده در `CatsController` از `LoggingInterceptor` استفاده می‌کند. هنگامی که Client، Endpoint `GET /cats` را فراخوانی می‌کند، متن زیر را در خروجی استاندارد خواهید دید:

```typescript
Before...
After... 1ms
```

توجه کنید که Class `LoggingInterceptor` را (به‌جای یک Instance) ارسال کردیم و مسئولیت نمونه‌سازی را بر عهدهٔ Framework گذاشتیم تا استفاده از Dependency Injection ممکن شود. درست مانند Pipeها، Guardها و Exception Filterها، می‌توانید به‌طور مستقیم یک Instance ایجاد و ارسال کنید:

```typescript
@@filename(cats.controller)
@UseInterceptors(new LoggingInterceptor())
export class CatsController {}
```

ساختار بالا، Interceptor را به تمام Handlerهای تعریف‌شده در این Controller متصل می‌کند. برای محدود کردن Interceptor به یک Method مشخص، Decorator را در **سطح Method** اعمال کنید.

برای تنظیم یک Interceptor سراسری، از Method `useGlobalInterceptors()` روی Instance برنامهٔ Nest استفاده کنید:

```typescript
const app = await NestFactory.create(AppModule);
app.useGlobalInterceptors(new LoggingInterceptor());
```

Interceptorهای سراسری برای تمام Controllerها و همهٔ Route Handlerهای برنامه اعمال می‌شوند. با این حال، یک Interceptor سراسری که بیرون از هر Module ثبت شود (مانند مثال بالا با `useGlobalInterceptors()`) نمی‌تواند وابستگی‌ها را تزریق کند، زیرا ثبت آن خارج از Context هرگونه Module انجام می‌شود. برای حل این مسئله، Interceptor را **مستقیماً از درون هر Module** با استفاده از ساختار زیر ثبت کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
```

> info **نکته** هنگامی که از این رویکرد برای انجام Dependency Injection در Interceptor استفاده می‌کنید، صرف‌نظر از اینکه آن را در کدام Module ثبت کرده باشید، Interceptor سراسری خواهد بود. توصیه می‌کنیم آن را در همان Module محل تعریف Interceptor (`LoggingInterceptor` در مثال بالا) ثبت کنید. همچنین `useClass` تنها راه ثبت یک Provider سفارشی نیست. برای اطلاعات بیشتر به [Providerهای سفارشی](/fundamentals/custom-providers) مراجعه کنید.

#### نگاشت Response

Stream بازگشتی از `handle()` شامل مقداری است که از Route Handler **برگردانده** شده است؛ بنابراین می‌توانید آن را با Operator `map()` در RxJS تبدیل کنید.

> warning **هشدار** نگاشت Response با رویکرد Response اختصاصی Library کار نمی‌کند؛ یعنی زمانی که یک Route Handler شیء Response را با `@Res()` تزریق می‌کند و پاسخ را خودش ارسال می‌کند. برای ترکیب این دو، گزینهٔ `passthrough` را فعال کنید (به [رویکرد اختصاصی Library](/controllers#library-specific-approach) مراجعه کنید).

بیایید یک `TransformInterceptor` بسازیم که برای نمایش این فرایند، هر Response را به شکل ساده‌ای تغییر دهد. این Interceptor از Operator `map()` در RxJS استفاده می‌کند تا شیء Response را به Property `data` در یک شیء تازه ساخته‌شده نسبت دهد و شیء جدید را به Client برگرداند.

```typescript
@@filename(transform.interceptor)
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  data: T;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(map(data => ({ data })));
  }
}
@@switch
import { Injectable } from '@nestjs/common';
import { map } from 'rxjs/operators';

@Injectable()
export class TransformInterceptor {
  intercept(context, next) {
    return next.handle().pipe(map(data => ({ data })));
  }
}
```

> info **نکته** Method `intercept()` می‌تواند Synchronous یا Asynchronous باشد. اگر پیش از بازگرداندن Stream نیاز دارید منتظر چیزی بمانید، آن را با `async` تعریف کنید.

با اتصال این Interceptor، یک Request از نوع `GET /cats` که Route Handler آن آرایهٔ خالی `[]` برمی‌گرداند، Response زیر را تولید می‌کند:

```json
{
  "data": []
}
```

Interceptorها برای ساخت راه‌حل‌های قابل استفادهٔ مجدد برای نیازمندی‌هایی که کل برنامه را در بر می‌گیرند، بسیار مناسب هستند. برای نمونه، فرض کنید باید هر مقدار `null` در Response را با یک رشتهٔ خالی `''` جایگزین کنید. می‌توانید این کار را با یک خط کد انجام دهید و Interceptor را به‌صورت سراسری متصل کنید تا هر Handler ثبت‌شده به‌طور خودکار از آن استفاده کند.

```typescript
@@filename()
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ExcludeNullInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next
      .handle()
      .pipe(map(value => value === null ? '' : value ));
  }
}
@@switch
import { Injectable } from '@nestjs/common';
import { map } from 'rxjs/operators';

@Injectable()
export class ExcludeNullInterceptor {
  intercept(context, next) {
    return next
      .handle()
      .pipe(map(value => value === null ? '' : value ));
  }
}
```

#### نگاشت Exception

کاربرد دیگر، Override کردن Exceptionهای پرتاب‌شده با استفاده از Operator `catchError()` در RxJS است:

```typescript
@@filename(errors.interceptor)
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  BadGatewayException,
  CallHandler,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable()
export class ErrorsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next
      .handle()
      .pipe(
        catchError(err => throwError(() => new BadGatewayException())),
      );
  }
}
@@switch
import { Injectable, BadGatewayException } from '@nestjs/common';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable()
export class ErrorsInterceptor {
  intercept(context, next) {
    return next
      .handle()
      .pipe(
        catchError(err => throwError(() => new BadGatewayException())),
      );
  }
}
```

#### Override کردن Stream

گاهی اوقات ممکن است بخواهید از فراخوانی Handler به‌طور کامل صرف‌نظر کنید و به‌جای آن مقدار دیگری برگردانید. یک مثال رایج، Cache است که زمان پاسخ‌دهی را بهبود می‌بخشد. در ادامه یک **Cache Interceptor** ساده را بررسی می‌کنیم که پاسخ خود را از Cache برمی‌گرداند. یک پیاده‌سازی واقعی باید عواملی مانند TTL، Cache Invalidation و اندازهٔ Cache را نیز در نظر بگیرد که خارج از دامنهٔ این بحث است. مثال پایهٔ زیر مفهوم اصلی را نشان می‌دهد.

```typescript
@@filename(cache.interceptor)
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable, of } from 'rxjs';

@Injectable()
export class CacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const isCached = true;
    if (isCached) {
      return of([]);
    }
    return next.handle();
  }
}
@@switch
import { Injectable } from '@nestjs/common';
import { of } from 'rxjs';

@Injectable()
export class CacheInterceptor {
  intercept(context, next) {
    const isCached = true;
    if (isCached) {
      return of([]);
    }
    return next.handle();
  }
}
```

`CacheInterceptor` ما یک متغیر Hardcoded به نام `isCached` و یک پاسخ Hardcoded (`[]`) دارد. نکتهٔ کلیدی این است که این Interceptor یک Stream جدید برمی‌گرداند که با تابع `of()` در RxJS ساخته می‌شود؛ بنابراین Route Handler اصلاً **فراخوانی نخواهد شد**. هنگامی که یک Endpoint دارای `CacheInterceptor` فراخوانی می‌شود، پاسخ (یک آرایهٔ خالی Hardcoded) بلافاصله برگردانده می‌شود. برای ساخت یک راه‌حل عمومی، همان‌طور که در فصل [Guardها](/guards) توضیح داده شد، از `Reflector` همراه با یک Decorator سفارشی استفاده کنید.

#### Operatorهای بیشتر

دست‌کاری Stream با Operatorهای RxJS امکانات زیادی را فراهم می‌کند. یک کاربرد رایج دیگر را در نظر بگیرید: مدیریت **Timeoutها** روی Requestهای Route. اگر یک Endpoint ظرف بازهٔ زمانی مشخصی هیچ پاسخی برنگرداند، می‌خواهید به Request با یک پاسخ خطا خاتمه دهید. ساختار زیر این امکان را فراهم می‌کند:

```typescript
@@filename(timeout.interceptor)
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, RequestTimeoutException } from '@nestjs/common';
import { Observable, throwError, TimeoutError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      timeout(5000),
      catchError(err => {
        if (err instanceof TimeoutError) {
          return throwError(() => new RequestTimeoutException());
        }
        return throwError(() => err);
      }),
    );
  }
}
@@switch
import { Injectable, RequestTimeoutException } from '@nestjs/common';
import { throwError, TimeoutError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';

@Injectable()
export class TimeoutInterceptor {
  intercept(context, next) {
    return next.handle().pipe(
      timeout(5000),
      catchError(err => {
        if (err instanceof TimeoutError) {
          return throwError(() => new RequestTimeoutException());
        }
        return throwError(() => err);
      }),
    );
  }
}
```

اگر Route Handler ظرف 5 ثانیه نتیجه‌ای Emit نکند، `timeout()` باعث شکست Stream با یک `TimeoutError` می‌شود که Interceptor آن را به یک `RequestTimeoutException` نگاشت می‌کند. Unsubscribe کردن از Stream مربوط به Handler، کاری را که Handler از پیش آغاز کرده است (مانند یک Query پایگاه داده در حال انتظار) متوقف نمی‌کند؛ بنابراین اگر نیاز به آزادسازی منابع دارید، پیش از پرتاب `RequestTimeoutException` منطق سفارشی خود را اضافه کنید.
