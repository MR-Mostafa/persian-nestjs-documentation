### Pluginها با Apollo

Pluginها به شما اجازه می‌دهند عملکرد اصلی Apollo Server را با انجام عملیات سفارشی در پاسخ به برخی رویدادها گسترش دهید. این رویدادها متناظر با فازهای مختلف چرخهٔ حیات یک GraphQL Request و همچنین راه‌اندازی خود Apollo Server هستند (بخش [Pluginها](https://www.apollographql.com/docs/apollo-server/integrations/plugins/) را در مستندات Apollo ببینید). برای مثال، یک Plugin سادهٔ Logging ممکن است رشتهٔ GraphQL Query هر Request ارسالی به Apollo Server را Log کند.

#### Pluginهای سفارشی

برای ایجاد یک Plugin، یک کلاس تعریف کنید و آن را با Decorator `@Plugin()`، که از پکیج `@nestjs/apollo` Export شده است، نشانه‌گذاری کنید. برای تکمیل خودکار بهتر کد، Interface `ApolloServerPlugin` را نیز از پکیج `@apollo/server` پیاده‌سازی کنید.

```typescript
import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import { Plugin } from '@nestjs/apollo';

@Plugin()
export class LoggingPlugin implements ApolloServerPlugin {
  async requestDidStart(): Promise<GraphQLRequestListener<any>> {
    console.log('Request started');
    return {
      async willSendResponse() {
        console.log('Will send response');
      },
    };
  }
}
```

پس از تعریف آن، `LoggingPlugin` را به‌عنوان یک Provider ثبت کنید:

```typescript
@Module({
  providers: [LoggingPlugin],
})
export class CommonModule {}
```

Nest به‌طور خودکار از این Plugin نمونه می‌سازد و آن را روی Apollo Server اعمال می‌کند.

#### استفاده از Pluginهای خارجی

Apollo Server به‌صورت آماده چند Plugin ارائه می‌دهد. برای استفاده از یک Plugin موجود، آن را Import کنید و به آرایهٔ `plugins` اضافه کنید:

```typescript
import { ApolloServerPluginCacheControl } from '@apollo/server/plugin/cacheControl';

GraphQLModule.forRoot({
  // ...
  plugins: [ApolloServerPluginCacheControl({ defaultMaxAge: 5 })],
}),
```

> info **نکته** Plugin `ApolloServerPluginCacheControl` از Entry Point `@apollo/server/plugin/cacheControl` در پکیج `@apollo/server` Export می‌شود.

#### Pluginها با Mercurius

برخی از Fastify Pluginهای اختصاصی Mercurius باید پس از Plugin مربوط به Mercurius در درخت Pluginها بارگذاری شوند (بخش [Pluginها](https://mercurius.dev/#/docs/plugins) را در مستندات Mercurius ببینید).

> warning **هشدار** [mercurius-upload](https://github.com/mercurius-js/mercurius-upload) یک استثنا است: آن را در فایل اصلی ثبت کنید.

برای این کار، `MercuriusDriver` یک گزینهٔ پیکربندی اختیاری به نام `plugins` ارائه می‌دهد. این گزینه آرایه‌ای از Objectها می‌پذیرد که هرکدام دو Property دارند: `plugin` و `options` آن. برای مثال، ثبت [Cache Plugin](https://github.com/mercurius-js/cache) به شکل زیر است:

```typescript
GraphQLModule.forRoot({
  driver: MercuriusDriver,
  // ...
  plugins: [
    {
      plugin: cache,
      options: {
        ttl: 10,
        policy: {
          Query: {
            add: true
          }
        }
      },
    }
  ]
}),
```
