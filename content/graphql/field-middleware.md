### Field Middleware

> warning **هشدار** این فصل تنها برای رویکرد Code First کاربرد دارد.

Field Middleware به شما اجازه می‌دهد کد دلخواهی را **پیش یا پس از** Resolve شدن یک Field اجرا کنید. می‌توانید از Field Middleware برای تبدیل نتیجهٔ یک Field، اعتبارسنجی آرگومان‌های یک Field یا بررسی نقش‌های سطح Field (برای مثال، نقش‌های مورد نیاز برای دسترسی به Field هدف که Middleware برای آن اجرا می‌شود) استفاده کنید.

می‌توانید چند Middleware Function را به یک Field متصل کنید. در این حالت، آن‌ها به‌صورت ترتیبی در طول یک زنجیره فراخوانی می‌شوند و هر Middleware تصمیم می‌گیرد که آیا بعدی را فراخوانی کند یا نه. ترتیب Functionها در آرایهٔ `middleware` اهمیت دارد. نخستین مورد بیرونی‌ترین لایه است، بنابراین اول اجرا می‌شود و آخر از همه به پایان می‌رسد (مشابه پکیج `graphql-middleware`). دومین مورد لایهٔ داخلی بعدی است، بنابراین دوم اجرا می‌شود و یکی مانده به آخر به پایان می‌رسد.

#### شروع به کار

بیایید با ساخت یک Middleware ساده شروع کنیم که مقدار یک Field را پیش از ارسال به Client در خروجی Log می‌کند:

```typescript
import { FieldMiddleware, MiddlewareContext, NextFn } from '@nestjs/graphql';

const loggerMiddleware: FieldMiddleware = async (
  ctx: MiddlewareContext,
  next: NextFn,
) => {
  const value = await next();
  console.log(value);
  return value;
};
```

> info **نکته** `MiddlewareContext` یک Object است که از همان آرگومان‌هایی تشکیل شده که GraphQL Resolver Function به‌طور معمول دریافت می‌کند (`{{ '{' }} source, args, context, info {{ '}' }}`)، درحالی‌که `NextFn` یک Function است که Middleware بعدی در Stack (متصل به این Field) یا خود Field Resolver اصلی را اجرا می‌کند.

> warning **هشدار** Field Middleware Functionها نمی‌توانند وابستگی تزریق کنند یا به DI Container متعلق به Nest دسترسی داشته باشند. آن‌ها به‌گونه‌ای طراحی شده‌اند که سبک باشند و نباید عملیات بالقوه زمان‌بر (مانند بازیابی داده از پایگاه‌داده) انجام دهند. اگر نیاز به فراخوانی Serviceهای خارجی یا اجرای Query روی یک منبع داده دارید، این کار را در یک Guard یا Interceptor متصل به Handler یک Query یا Mutation در سطح ریشه انجام دهید و نتیجه را در Object `context` قرار دهید. سپس می‌توانید از درون Field Middleware (از طریق Object `MiddlewareContext`) به آن دسترسی داشته باشید.

Field Middleware باید با Interface `FieldMiddleware` مطابقت داشته باشد. در مثال بالا، ابتدا Function `next()` را فراخوانی می‌کنیم (که Field Resolver اصلی را اجرا می‌کند و مقدار Field را برمی‌گرداند) و سپس این مقدار را در Terminal، Log می‌کنیم. مقداری که از Middleware Function برگردانده می‌شود، جایگزین مقدار Field می‌شود (اگر Middleware مقدار `undefined` برگرداند، از مقدار برگردانده‌شده توسط `next()` استفاده می‌شود). از آنجا که نمی‌خواهیم چیزی را تغییر دهیم، مقدار اصلی را برمی‌گردانیم.

پس از تعریف آن، Middleware را مستقیماً در Decorator `@Field()` ثبت کنید:

```typescript
@ObjectType()
export class Recipe {
  @Field({ middleware: [loggerMiddleware] })
  title: string;
}
```

اکنون هر زمان Field `title` از Object Type `Recipe` را درخواست کنید، مقدار اصلی Field در Console، Log می‌شود.

> info **نکته** برای یادگیری نحوهٔ پیاده‌سازی یک سیستم مجوزدهی در سطح Field با قابلیت [Extensionها](/graphql/extensions)، بخش [استفاده از Metadata سفارشی](/graphql/extensions#استفاده-از-metadata-سفارشی) را ببینید.

> warning **هشدار** Field Middleware تنها می‌تواند روی کلاس‌های `ObjectType` اعمال شود. برای جزئیات بیشتر، [این Issue در GitHub](https://github.com/nestjs/graphql/issues/2446) را ببینید.

همان‌طور که در بالا اشاره شد، می‌توانید مقدار Field را از درون Middleware Function کنترل کنید. برای نمونه، عنوان یک دستور پخت را (در صورت وجود) به حروف بزرگ تبدیل می‌کنیم:

```typescript
const value = await next();
return value?.toUpperCase();
```

در این حالت، هر عنوان هنگام درخواست به‌طور خودکار به حروف بزرگ تبدیل می‌شود.

به‌طور مشابه، می‌توانید Field Middleware را به یک Field Resolver سفارشی (یک متد نشانه‌گذاری‌شده با Decorator `@ResolveField()`) متصل کنید:

```typescript
@ResolveField(() => String, { middleware: [loggerMiddleware] })
title() {
  return 'Placeholder';
}
```

> warning **هشدار** اگر Enhancerها در سطح Field Resolver فعال باشند (بخش [اجرای Enhancerها در سطح Field Resolver](/graphql/other-features#اجرای-enhancerها-در-سطح-field-resolver) را ببینید)، Field Middleware Functionها پیش از هرگونه Interceptor، Guard و موارد مشابه **متصل به متد** اجرا می‌شوند (اما پس از Enhancerهای سطح ریشه که برای Handlerهای Query یا Mutation ثبت شده‌اند).

#### اعمال Middleware با یک Decorator

به‌عنوان جایگزین، Field Middleware را با Decorator `@UseFieldMiddleware()` اعمال کنید. این Decorator هم روی Fieldها و هم روی Field Resolverها کار می‌کند و می‌توان آن را بالاتر یا پایین‌تر از Decorator `@Field()` یا `@ResolveField()` قرار داد:

```typescript
@ObjectType()
export class Recipe {
  @Field()
  @UseFieldMiddleware(loggerMiddleware)
  title: string;
}

@ResolveField(() => String)
@UseFieldMiddleware(loggerMiddleware)
description() {
  return 'Placeholder';
}
```

از آنجا که این یک Decorator جداگانه است، می‌توانید آن را با سایر Decoratorها در یک Decorator ترکیبی ادغام کنید:

```typescript
export function Auth(...roles: Role[]) {
  return applyDecorators(
    Extensions({ roles }),
    UseFieldMiddleware(checkRoleMiddleware),
  );
}
```

#### Field Middleware سراسری

علاوه بر متصل کردن مستقیم Middleware به یک Field خاص، می‌توانید یک یا چند Middleware Function را به‌صورت سراسری ثبت کنید. Middleware سراسری به‌طور خودکار به همهٔ Fieldهای Object Typeهای شما متصل می‌شود.

```typescript
GraphQLModule.forRoot({
  autoSchemaFile: 'schema.gql',
  buildSchemaOptions: {
    fieldMiddleware: [loggerMiddleware],
  },
}),
```

> info **نکته** Field Middleware Functionهای ثبت‌شده به‌صورت سراسری، **پیش از** موارد ثبت‌شده به‌صورت محلی اجرا می‌شوند. Middleware محلی ارسال‌شده از طریق گزینهٔ `middleware` در `@Field()` یا `@ResolveField()` پیش از Middleware اعمال‌شده با `@UseFieldMiddleware()` اجرا می‌شود. Middlewareهای ثبت‌شده با این Decorator به ترتیب مشخص‌شده اجرا می‌شوند (اگر چند بار از این Decorator استفاده کنید، مانند `@UseGuards()`، ابتدا Middleware مربوط به پایین‌ترین Decorator اجرا می‌شود).
