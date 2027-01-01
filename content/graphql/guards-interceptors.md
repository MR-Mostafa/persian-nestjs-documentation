### سایر قابلیت‌ها

در دنیای GraphQL، بحث‌های زیادی دربارهٔ مدیریت دغدغه‌هایی مانند **Authentication** یا **اثرات جانبی** Operationها وجود دارد. برخی آن‌ها را درون منطق کسب‌وکار مدیریت می‌کنند، برخی از Higher-Order Functionها برای افزودن منطق Authorization به Queryها و Mutationها استفاده می‌کنند و برخی دیگر از [Schema Directiveها](https://www.apollographql.com/docs/apollo-server/schema/directives/) بهره می‌برند. هیچ پاسخ یکسانی برای همهٔ موارد وجود ندارد.

Nest با قابلیت‌های چندپلتفرمی خود مانند [Guardها](/guards) و [Interceptorها](/interceptors) به مدیریت این دغدغه‌ها کمک می‌کند. هدف، کاهش تکرار و ارائهٔ ابزارهایی است که به شما کمک می‌کند برنامه‌هایی با ساختار مناسب، خوانا و منسجم بسازید.

#### نمای کلی

می‌توانید از [Guardها](/guards)، [Interceptorها](/interceptors)، [Filterها](/exception-filters) و [Pipeهای](/pipes) استاندارد در GraphQL دقیقاً به همان شیوه‌ای استفاده کنید که در هر برنامهٔ RESTful استفاده می‌کنید. همچنین می‌توانید با قابلیت [Decoratorهای سفارشی](/custom-decorators)، Decoratorهای اختصاصی خود را بسازید. GraphQL Query Handler زیر را در نظر بگیرید:

```typescript
@Query('author')
@UseGuards(AuthGuard)
async getAuthor(@Args('id', ParseIntPipe) id: number) {
  return this.authorsService.findOneById(id);
}
```

GraphQL با Guardها و Pipeها دقیقاً به همان شیوهٔ HTTP REST Handlerها کار می‌کند. این به این معناست که می‌توانید منطق Authentication خود را به یک Guard منتقل کنید و حتی از همان کلاس Guard به‌صورت مشترک در یک REST API و یک GraphQL API استفاده کنید. Interceptorها نیز در هر دو نوع برنامه به همین شکل کار می‌کنند:

```typescript
@Mutation()
@UseInterceptors(EventsInterceptor)
async upvotePost(@Args('postId') postId: number) {
  return this.postsService.upvoteById({ id: postId });
}
```

#### Execution Context

از آنجا که GraphQL نوع متفاوتی از داده را در Request ورودی دریافت می‌کند، [Execution Context](/fundamentals/execution-context) دریافتی Guardها و Interceptorها در GraphQL با REST متفاوت است. GraphQL Resolverها مجموعهٔ متمایزی از آرگومان‌ها دارند: `root`، `args`، `context` و `info`. بنابراین، Guardها و Interceptorها باید `ExecutionContext` عمومی را به یک `GqlExecutionContext` تبدیل کنند:

```typescript
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    return true;
  }
}
```

Object بازگشتی از `GqlExecutionContext.create()` برای هر آرگومان GraphQL Resolver یک متد از نوع **get** ارائه می‌دهد (برای مثال، `getArgs()`، `getContext()` و غیره). پس از تبدیل Context، می‌توانید هر آرگومان GraphQL را برای Request جاری استخراج کنید.

#### Exception Filterها

[Exception Filterهای](/exception-filters) استاندارد Nest با برنامه‌های GraphQL نیز سازگار هستند. همانند `ExecutionContext`، توصیه می‌شود برنامه‌های GraphQL، Object `ArgumentsHost` را به یک Object `GqlArgumentsHost` تبدیل کنند:

```typescript
@Catch(HttpException)
export class HttpExceptionFilter implements GqlExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const gqlHost = GqlArgumentsHost.create(host);
    return exception;
  }
}
```

> info **نکته** `GqlExceptionFilter` و `GqlArgumentsHost` هر دو از پکیج `@nestjs/graphql` Import می‌شوند.

برخلاف حالت REST، برای تولید Response از Object بومی `response` استفاده نمی‌کنید.

#### Decoratorهای سفارشی

همان‌طور که اشاره شد، قابلیت [Decoratorهای سفارشی](/custom-decorators) مطابق انتظار با GraphQL Resolverها کار می‌کند:

```typescript
export const User = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) =>
    GqlExecutionContext.create(ctx).getContext().user,
);
```

از Decorator سفارشی `@User()` به شکل زیر استفاده کنید:

```typescript
@Mutation()
async upvotePost(
  @User() user: UserEntity,
  @Args('postId') postId: number,
) {}
```

> info **نکته** مثال بالا فرض می‌کند که Object `user` به Context برنامهٔ GraphQL شما اختصاص داده شده است.

#### اجرای Enhancerها در سطح Field Resolver

در بافت GraphQL، Nest به‌طور پیش‌فرض **Enhancerها** (نام کلی برای Interceptorها، Guardها و Filterها) را در سطح Field اجرا نمی‌کند ([این Issue در GitHub](https://github.com/nestjs/graphql/issues/320#issuecomment-511193229) را ببینید): آن‌ها تنها برای متد سطح بالای `@Query()`/`@Mutation()` اجرا می‌شوند. برای اینکه Nest در متدهای نشانه‌گذاری‌شده با `@ResolveField()`، Interceptorها، Guardها یا Filterها را اجرا کند، گزینهٔ `fieldResolverEnhancers` را در `GqlModuleOptions` تنظیم کنید. برحسب نیاز، فهرستی از `'interceptors'`، `'guards'` و/یا `'filters'` را به آن ارسال کنید:

```typescript
GraphQLModule.forRoot({
  fieldResolverEnhancers: ['interceptors']
}),
```

> warning **هشدار** فعال کردن Enhancerها برای Field Resolverها می‌تواند وقتی تعداد زیادی Record برمی‌گردانید و Field Resolver شما هزاران بار اجرا می‌شود، مشکلات کارایی ایجاد کند. به همین دلیل، وقتی `fieldResolverEnhancers` را فعال می‌کنید، از Enhancerهایی که برای Field Resolverها کاملاً ضروری نیستند صرف‌نظر کنید. می‌توانید این کار را با Helper Function زیر انجام دهید:

```typescript
export function isResolvingGraphQLField(context: ExecutionContext): boolean {
  if (context.getType<GqlContextType>() === 'graphql') {
    const gqlContext = GqlExecutionContext.create(context);
    const info = gqlContext.getInfo();
    const parentType = info.parentType.name;
    return parentType !== 'Query' && parentType !== 'Mutation';
  }
  return false;
}
```

#### ایجاد یک Driver سفارشی

Nest به‌صورت آماده دو Driver رسمی، یعنی `@nestjs/apollo` و `@nestjs/mercurius`، و همچنین یک API برای ساخت **Driverهای سفارشی** جدید ارائه می‌دهد. با یک Driver سفارشی می‌توانید هر کتابخانهٔ مرتبط با GraphQL را یکپارچه کنید یا یک یکپارچه‌سازی موجود را با قابلیت‌های اضافی گسترش دهید.

به‌عنوان مثال، برای یکپارچه‌سازی پکیج [`graphql-http`](https://github.com/graphql/graphql-http)، می‌توانید کلاس Driver زیر را ایجاد کنید. وقتی `start()` فراخوانی می‌شود، Nest از قبل Schema را تولید کرده و آن را در Property `schema` از Object گزینه‌ها ارسال کرده است:

```typescript
import { AbstractGraphQLDriver, GqlModuleOptions } from '@nestjs/graphql';
import { createHandler } from 'graphql-http/lib/use/express';

class ExpressGraphQLDriver extends AbstractGraphQLDriver {
  async start(options: GqlModuleOptions<any>): Promise<void> {
    const { httpAdapter } = this.httpAdapterHost;
    httpAdapter.use('/graphql', createHandler({ schema: options.schema! }));
  }

  async stop() {}
}
```

و سپس به شکل زیر از آن استفاده کنید:

```typescript
GraphQLModule.forRoot({
  driver: ExpressGraphQLDriver,
});
```
