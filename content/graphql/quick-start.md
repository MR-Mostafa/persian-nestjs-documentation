## بهره‌گیری از قدرت TypeScript و GraphQL

[GraphQL](https://graphql.org/) یک زبان Query برای APIها و یک Runtime برای پاسخ‌گویی به آن Queryها با داده‌های موجود شما است. این فناوری بسیاری از مشکلاتی را که معمولاً در REST APIها دیده می‌شود حل می‌کند. برای آشنایی بیشتر، این [مقایسهٔ GraphQL و REST](https://www.apollographql.com/blog/graphql-vs-rest) را ببینید. GraphQL در ترکیب با [TypeScript](https://www.typescriptlang.org/)، Type Safety بهتری برای Queryهای شما و Typing سرتاسری در اختیار شما قرار می‌دهد.

این فصل فرض را بر آشنایی اولیه با GraphQL می‌گذارد و بر کار با Module داخلی `@nestjs/graphql` تمرکز دارد. `GraphQLModule` را می‌توان برای استفاده از [Apollo](https://www.apollographql.com/) Server (با Driver `@nestjs/apollo`) یا [Mercurius](https://github.com/mercurius-js/mercurius) (با Driver `@nestjs/mercurius`) پیکربندی کرد. Nest برای هر دو پکیج یکپارچه‌سازی رسمی ارائه می‌دهد (همچنین بخش [یکپارچه‌سازی‌های شخص ثالث](/graphql/quick-start#یکپارچهسازیهای-شخص-ثالث) در ادامه را ببینید).

همچنین می‌توانید Driver اختصاصی خود را بسازید (بخش [ایجاد یک Driver سفارشی](/graphql/other-features#ایجاد-یک-driver-سفارشی) را ببینید).

> info **نکته** برای ساخت گام‌به‌گام یک GraphQL API کامل همراه با Authentication، بارگذاری دسته‌ای Fieldهای تودرتو، Authorization در سطح هر Field و Subscriptionها، آموزش [ساخت یک GraphQL API در Node.js](/tutorials/graphql-api) را دنبال کنید.

#### نصب

با نصب پکیج‌های مورد نیاز شروع کنید:

```bash
# For Express and Apollo (default)
$ npm i @nestjs/graphql @nestjs/apollo @apollo/server @as-integrations/express5 graphql

# For Fastify and Apollo
# npm i @nestjs/graphql @nestjs/apollo @apollo/server @as-integrations/fastify graphql

# For Fastify and Mercurius
# npm i @nestjs/graphql @nestjs/mercurius graphql mercurius
```

> warning **هشدار** `@nestjs/apollo` نسخهٔ 14 به **Apollo Server نسخهٔ 5** (پکیج `@apollo/server`) نیاز دارد. اگر در حال ارتقا از نسخهٔ قدیمی‌تر Apollo Server هستید، [راهنمای مهاجرت Apollo Server](https://www.apollographql.com/docs/apollo-server/migration/) را ببینید.

#### نمای کلی

Nest دو روش برای ساخت برنامه‌های GraphQL ارائه می‌دهد: **Code First** و **Schema First**. روشی را انتخاب کنید که بیشتر با نیاز شما سازگار است. بیشتر فصل‌های بخش GraphQL به دو قسمت تقسیم شده‌اند: یکی برای رویکرد **Code First** و یکی برای رویکرد **Schema First**.

در رویکرد **Code First**، از Decoratorها و کلاس‌های TypeScript برای تولید GraphQL Schema متناظر استفاده می‌کنید. این رویکرد زمانی مناسب است که ترجیح می‌دهید به‌طور انحصاری در TypeScript کار کنید و از جابه‌جایی میان Syntaxهای زبان‌های مختلف پرهیز کنید.

در رویکرد **Schema First**، مجموعه‌ای از فایل‌های GraphQL SDL (Schema Definition Language) مرجع اصلی تعریف Schema است. SDL روشی مستقل از زبان برای اشتراک‌گذاری فایل‌های Schema میان پلتفرم‌ها است. Nest تعریف‌های TypeScript شما (به‌صورت کلاس یا Interface) را از روی GraphQL Schemaها تولید می‌کند تا نیازی به نوشتن کدهای تکراری اضافی نداشته باشید.

<app-banner-courses-graphql-cf></app-banner-courses-graphql-cf>

#### شروع به کار با GraphQL و TypeScript

> info **نکته** فصل‌های بعدی از پکیج `@nestjs/apollo` استفاده می‌کنند. برای استفاده از Mercurius به‌جای آن، بخش [یکپارچه‌سازی Mercurius](/graphql/quick-start#یکپارچهسازی-mercurius) را ببینید.

پس از نصب پکیج‌ها، `GraphQLModule` را Import کنید و آن را با متد Static `forRoot()` پیکربندی کنید.

```typescript
@@filename()
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
    }),
  ],
})
export class AppModule {}
```

> info **نکته** برای یکپارچه‌سازی Mercurius، به‌جای آن از `MercuriusDriver` و `MercuriusDriverConfig` استفاده کنید. هر دو از پکیج `@nestjs/mercurius` Export می‌شوند.

متد `forRoot()` یک Object حاوی گزینه‌ها می‌گیرد و آن را به Instance مربوط به Driver می‌فرستد (تنظیمات موجود برای [Apollo](https://www.apollographql.com/docs/apollo-server/api/apollo-server) و [Mercurius](https://github.com/mercurius-js/mercurius/blob/master/docs/api/options.md#plugin-options) را ببینید). برای مثال، برای غیرفعال کردن GraphQL IDE، گزینه‌های زیر را ارسال کنید:

```typescript
@@filename()
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      graphiql: false,
    }),
  ],
})
export class AppModule {}
```

> warning **هشدار** IDE `graphql-playground` در `@nestjs/graphql` نسخهٔ 14 حذف شده است. گزینهٔ `playground` تنها به‌عنوان یک **نام مستعار Boolean منسوخ‌شده برای GraphiQL** باقی مانده است: `playground: false` صفحهٔ فرود را غیرفعال و `playground: true`، GraphiQL را فعال می‌کند. در کدهای جدید از `graphiql` استفاده کنید.

در Apollo Driver، این گزینه‌ها به Constructor `ApolloServer` Forward می‌شوند.

#### دسترسی به Objectهای Request و Response

گزینهٔ `context` یک Factory است که GraphQL Execution Context را برای هر Request می‌سازد. از آن استفاده کنید تا Objectهای زیرین Request و Response را در اختیار Resolverهای خود قرار دهید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  context: ({ req, res }) => ({ req, res }),
}),
```

سپس می‌توانید آن‌ها را در یک Resolver با Decorator `@Context()` بخوانید:

```typescript
@Query(() => String)
userAgent(@Context('req') req: Request): string {
  return req.headers['user-agent'] ?? '';
}
```

> info **نکته** Guardها، Interceptorها و سایر Enhancerهایی که در بافت GraphQL اجرا می‌شوند، می‌توانند از طریق `GqlExecutionContext.create(context).getContext()` به همان Object دسترسی پیدا کنند (بخش [سایر قابلیت‌ها](/graphql/other-features) را ببینید).

#### GraphQL IDE

[GraphiQL](https://github.com/graphql/graphiql) یک GraphQL IDE گرافیکی، تعاملی و درون‌مرورگری است که به‌طور پیش‌فرض ارائه می‌شود. این ابزار روی همان URL خود GraphQL Server ارائه می‌شود، بنابراین برای دسترسی به آن به یک GraphQL Server پایه نیاز دارید که پیکربندی شده و در حال اجرا باشد. برای امتحان فوری آن، [برنامهٔ نمونهٔ Code First](https://github.com/nestjs/nest/tree/master/sample/23-graphql-code-first) را نصب و Build کنید. اگر همراه با این نمونه‌کدها پیش می‌روید، GraphiQL پس از تکمیل مراحل فصل [Resolverها](/graphql/resolvers) در دسترس قرار می‌گیرد.

درحالی‌که برنامهٔ شما در حال اجرا است، مرورگر را باز کنید و به نشانی `http://localhost:3000/graphql` بروید (Host و Port ممکن است بسته به پیکربندی شما متفاوت باشند). GraphiQL را مانند تصویر زیر خواهید دید.

<figure>
  <img src="/assets/playground.png" alt="" />
</figure>

> info **نکته** یکپارچه‌سازی `@nestjs/mercurius` نیز از [GraphiQL](https://github.com/graphql/graphiql) استفاده می‌کند.

##### فعال و غیرفعال کردن GraphiQL

از `@nestjs/graphql` نسخهٔ 14 به بعد، GraphiQL تنها GraphQL IDE داخلی است و `graphql-playground` قدیمی حذف شده است. با Apollo Driver، هر زمان `NODE_ENV` برابر `production` نباشد، GraphiQL به‌طور خودکار فعال است. در محیط توسعه بدون هیچ پیکربندی‌ای کار می‌کند و در محیط Production صفحهٔ فرود به‌طور پیش‌فرض غیرفعال است.

برای کنترل صریح آن، از گزینهٔ `graphiql` استفاده کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  graphiql: true, // force it on, including in production
}),
```

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  graphiql: false, // disable the landing page entirely
}),
```

> warning **هشدار** گزینهٔ `playground` همچنان وجود دارد، اما تنها به‌عنوان یک **نام مستعار Boolean منسوخ‌شده** برای `graphiql`. اگر هر دو تنظیم شوند، `graphiql` اولویت دارد. مقدار `playground: false` را به `graphiql: false` و `playground: true` را به `graphiql: true` تغییر دهید.

##### پیکربندی GraphiQL

برای فعال کردن و پیکربندی هم‌زمان GraphiQL، به‌جای مقدار Boolean یک Object ارسال کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  graphiql: {
    url: '/graphql',
    headers: {
      authorization: 'Bearer <token>',
    },
    shouldPersistHeaders: true,
    isHeadersEditorEnabled: true,
    inputValueDeprecation: false,
  },
}),
```

گزینه‌های موجود عبارت‌اند از:

<table>
  <tr>
    <td><code>url</code></td>
    <td>این Endpoint مقصد Operationهایی است که IDE ارسال می‌کند. مقدار پیش‌فرض آن همان مقدار گزینهٔ <code>path</code> در Driver است. فقط زمانی آن را تنظیم کنید که URL مقصد Operationها با URL خود IDE متفاوت باشد.</td>
  </tr>
  <tr>
    <td><code>headers</code></td>
    <td>Headerهایی که روی هر Request اعمال می‌شوند، برای مثال یک Header <code>authorization</code> از پیش پیکربندی‌شده در محیط توسعه. اگر ویرایشگر Headerها فعال باشد و کاربر همان Header را تنظیم کند، مقدار کاربر اولویت دارد.</td>
  </tr>
  <tr>
    <td><code>shouldPersistHeaders</code></td>
    <td>مشخص می‌کند آیا محتوای ویرایشگر Headerها در فضای ذخیره‌سازی مرورگر باقی بماند یا نه. پیش‌فرض: <code>true</code>.</td>
  </tr>
  <tr>
    <td><code>isHeadersEditorEnabled</code></td>
    <td>مشخص می‌کند آیا ویرایشگر Headerها درون ابزارهای ویرایشگر نمایش داده شود یا نه. برای جلوگیری از ویرایش Headerها توسط کاربران، آن را روی <code>false</code> تنظیم کنید. پیش‌فرض: <code>true</code>.</td>
  </tr>
  <tr>
    <td><code>inputValueDeprecation</code></td>
    <td>اگر <code>true</code> باشد، مستندات Schema شامل Input Fieldهای منسوخ‌شده و مقادیر منسوخ‌شدهٔ آرگومان‌ها نیز می‌شود و Introspection آن‌ها را برمی‌گرداند. پیش‌فرض: <code>false</code>.</td>
  </tr>
</table>

> info **نکته** ازآنجاکه GraphiQL خارج از محیط Production به‌طور پیش‌فرض فعال است، یک الگوی رایج این است که مقدار پیش‌فرض را دست‌نخورده بگذارید و `graphiql: false` را فقط برای محیط‌هایی غیر از Production تنظیم کنید که دسترسی عمومی دارند و نباید IDE را در دسترس عموم قرار دهند.

##### Subscriptionها در IDE

اگر برنامهٔ شما از [Subscriptionها](/graphql/subscriptions) استفاده می‌کند، از `graphql-ws` استفاده کنید. پشتیبانی از `subscriptions-transport-ws` **حذف شده است**: دیگر به‌عنوان کلیدی در `subscriptions` پذیرفته نمی‌شود و این پکیج دیگر جزو وابستگی‌ها نیست.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  subscriptions: {
    'graphql-ws': true,
  },
}),
```

پس از آن، GraphiQL می‌تواند Operationهای Subscription را مستقیماً روی Server شما اجرا کند.

#### Code First

در رویکرد **Code First**، از Decoratorها و کلاس‌های TypeScript برای تولید GraphQL Schema متناظر استفاده می‌کنید.

برای استفاده از رویکرد Code First، ابتدا Property `autoSchemaFile` را به Object گزینه‌ها اضافه کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
}),
```

مقدار Property `autoSchemaFile` مسیری است که Schema تولیدشده به‌صورت خودکار در آن نوشته می‌شود. به‌عنوان جایگزین، می‌توان Schema را به‌صورت پویا در حافظه تولید کرد. برای این کار، Property `autoSchemaFile` را روی `true` تنظیم کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: true,
}),
```

به‌طور پیش‌فرض، Typeها در Schema تولیدشده به همان ترتیبی ظاهر می‌شوند که در Moduleهای گنجانده‌شده تعریف شده‌اند. برای مرتب‌سازی Schema به ترتیب واژه‌نامه‌ای، Property `sortSchema` را روی `true` تنظیم کنید:

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
  sortSchema: true,
}),
```

#### مثال

یک [نمونهٔ کامل و اجرایی Code First](https://github.com/nestjs/nest/tree/master/sample/23-graphql-code-first) در مخزن NestJS موجود است.

#### Schema First

برای استفاده از رویکرد Schema First، ابتدا Property `typePaths` را به Object گزینه‌ها اضافه کنید. Property `typePaths` به `GraphQLModule` می‌گوید کجا به دنبال فایل‌های تعریف Schema به زبان GraphQL SDL که می‌نویسید بگردد. این فایل‌ها در حافظه ترکیب می‌شوند، بنابراین می‌توانید Schema خود را به چند فایل تقسیم کنید و آن‌ها را کنار Resolverهای مرتبط نگه دارید.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  typePaths: ['./**/*.graphql'],
}),
```

معمولاً به تعریف‌های TypeScript متناظر با Typeهای GraphQL SDL (به‌صورت کلاس و Interface) نیز نیاز خواهید داشت. نوشتن دستی آن‌ها تکراری و خسته‌کننده است و باعث می‌شود مرجع واحدی برای تعریف Typeها نداشته باشید. با هر تغییر در SDL، باید تعریف‌های TypeScript را نیز به‌روزرسانی کنید. برای حل این مشکل، پکیج `@nestjs/graphql` می‌تواند به‌طور **خودکار** تعریف‌های TypeScript را از روی Abstract Syntax Tree ([AST](https://en.wikipedia.org/wiki/Abstract_syntax_tree)) تولید کند. برای فعال کردن این قابلیت، Property `definitions` را هنگام پیکربندی `GraphQLModule` اضافه کنید.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  typePaths: ['./**/*.graphql'],
  definitions: {
    path: join(process.cwd(), 'src/graphql.ts'),
  },
}),
```

Property `path` در Object `definitions` مشخص می‌کند خروجی تولیدشدهٔ TypeScript کجا ذخیره شود. به‌طور پیش‌فرض، همهٔ Typeهای تولیدشدهٔ TypeScript به‌صورت Interface هستند. برای تولید کلاس به‌جای آن، Property `outputAs` را روی `'class'` تنظیم کنید.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  typePaths: ['./**/*.graphql'],
  definitions: {
    path: join(process.cwd(), 'src/graphql.ts'),
    outputAs: 'class',
  },
}),
```

این رویکرد هر بار هنگام راه‌اندازی برنامه، تعریف‌های TypeScript را تولید می‌کند. به‌عنوان جایگزین، می‌توانید یک Script بنویسید تا آن‌ها را در صورت نیاز تولید کند. برای مثال، Script `generate-typings.ts` زیر را بسازید:

```typescript
import { GraphQLDefinitionsFactory } from '@nestjs/graphql';
import { join } from 'node:path';

const definitionsFactory = new GraphQLDefinitionsFactory();
definitionsFactory.generate({
  typePaths: ['./src/**/*.graphql'],
  path: join(process.cwd(), 'src/graphql.ts'),
  outputAs: 'class',
});
```

اکنون می‌توانید این Script را در صورت نیاز اجرا کنید:

```bash
$ ts-node generate-typings
```

> info **نکته** می‌توانید پیش از اجرا، Script را Compile کنید (برای مثال، با `tsc`) و برای اجرای آن از `node` استفاده کنید.

برای فعال کردن حالت Watch در این Script (تولید مجدد Typingها هر زمان که یک فایل `.graphql` تغییر کند)، گزینهٔ `watch` را به متد `generate()` ارسال کنید.

```typescript
definitionsFactory.generate({
  typePaths: ['./src/**/*.graphql'],
  path: join(process.cwd(), 'src/graphql.ts'),
  outputAs: 'class',
  watch: true,
});
```

برای تولید یک Field اضافی `__typename` برای هر Object Type، گزینهٔ `emitTypenameField` را فعال کنید:

```typescript
definitionsFactory.generate({
  // ...
  emitTypenameField: true,
});
```

برای تولید Resolverها (Queryها، Mutationها و Subscriptionها) به‌صورت Fieldهای ساده بدون آرگومان، گزینهٔ `skipResolverArgs` را فعال کنید:

```typescript
definitionsFactory.generate({
  // ...
  skipResolverArgs: true,
});
```

برای تولید Enumها به‌صورت Union Typeهای TypeScript به‌جای Enumهای معمولی TypeScript، گزینهٔ `enumsAsTypes` را روی `true` تنظیم کنید:

```typescript
definitionsFactory.generate({
  // ...
  enumsAsTypes: true,
});
```

#### Apollo Sandbox

برای استفاده از [Apollo Sandbox](https://www.apollographql.com/blog/announcement/platform/apollo-sandbox-an-open-graphql-ide-for-local-development/) به‌جای GraphiQL به‌عنوان یک GraphQL IDE برای توسعهٔ محلی، از پیکربندی زیر استفاده کنید:

```typescript
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      graphiql: false,
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
    }),
  ],
})
export class AppModule {}
```

#### مثال

یک [نمونهٔ کامل و اجرایی Schema First](https://github.com/nestjs/nest/tree/master/sample/12-graphql-schema-first) در مخزن NestJS موجود است.

#### دسترسی به Schema تولیدشده

در برخی شرایط، ممکن است بخواهید مرجعی به Object مربوط به Schema تولیدشده داشته باشید. برای مثال، در End-to-End Testها می‌توانید Queryها را مستقیماً با پکیج `graphql` و بدون نیاز به HTTP Listener اجرا کنید.

می‌توانید به Schema تولیدشده (در هر دو رویکرد Code First و Schema First) با استفاده از کلاس `GraphQLSchemaHost` دسترسی پیدا کنید:

```typescript
const { schema } = app.get(GraphQLSchemaHost);
```

> info **نکته** باید Getter `GraphQLSchemaHost#schema` را پس از مقداردهی اولیهٔ برنامه فراخوانی کنید (پس از اجرا شدن Hook `onModuleInit` توسط یکی از متدهای `app.listen()` یا `app.init()`).

#### پیکربندی Async

هنگامی که نیاز دارید گزینه‌های Module را به‌جای حالت ایستا به‌صورت Async ارسال کنید، از متد `forRootAsync()` استفاده کنید. همانند بیشتر Dynamic Moduleها، Nest چند تکنیک برای پیکربندی Async ارائه می‌دهد.

یک تکنیک، استفاده از یک Factory Function است:

```typescript
GraphQLModule.forRootAsync<ApolloDriverConfig>({
  driver: ApolloDriver,
  useFactory: () => ({
    typePaths: ['./**/*.graphql'],
  }),
}),
```

مانند سایر [Factory Providerها](/fundamentals/custom-providers#factory-providerها-usefactory)، Factory Function می‌تواند Async باشد و وابستگی‌ها را از طریق `inject` تزریق کند.

```typescript
GraphQLModule.forRootAsync<ApolloDriverConfig>({
  driver: ApolloDriver,
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    typePaths: configService.get<string[]>('GRAPHQL_TYPE_PATHS'),
  }),
  inject: [ConfigService],
}),
```

به‌عنوان جایگزین، همان‌طور که در زیر نشان داده شده است، می‌توانید `GraphQLModule` را به‌جای Factory با استفاده از یک کلاس پیکربندی کنید:

```typescript
GraphQLModule.forRootAsync<ApolloDriverConfig>({
  driver: ApolloDriver,
  useClass: GqlConfigService,
}),
```

ساختار بالا از `GqlConfigService` درون `GraphQLModule` نمونه می‌سازد و از آن برای ایجاد Object گزینه‌ها استفاده می‌کند. همان‌طور که در زیر نشان داده شده است، `GqlConfigService` باید Interface `GqlOptionsFactory` را پیاده‌سازی کند. `GraphQLModule`، متد `createGqlOptions()` را روی Object نمونه‌سازی‌شده از کلاس ارائه‌شده فراخوانی می‌کند.

```typescript
@Injectable()
class GqlConfigService implements GqlOptionsFactory {
  createGqlOptions(): ApolloDriverConfig {
    return {
      typePaths: ['./**/*.graphql'],
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider موجود برای گزینه‌ها به‌جای ایجاد یک نسخهٔ خصوصی درون `GraphQLModule`، از Syntax `useExisting` استفاده کنید.

```typescript
GraphQLModule.forRootAsync<ApolloDriverConfig>({
  driver: ApolloDriver,
  imports: [ConfigModule],
  useExisting: ConfigService,
}),
```

#### یکپارچه‌سازی Mercurius

کاربران [Fastify](/http/performance#fastify-adapter) می‌توانند به‌جای Apollo از Driver `@nestjs/mercurius` استفاده کنند.

```typescript
@@filename()
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { MercuriusDriver, MercuriusDriverConfig } from '@nestjs/mercurius';

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusDriverConfig>({
      driver: MercuriusDriver,
      graphiql: true,
    }),
  ],
})
export class AppModule {}
```

> info **نکته** پس از اجرای برنامه، مرورگر خود را باز کنید و به نشانی `http://localhost:3000/graphiql` بروید تا [GraphiQL IDE](https://github.com/graphql/graphiql) را ببینید.

متد `forRoot()` یک Object حاوی گزینه‌ها می‌گیرد و آن را به Instance مربوط به Driver می‌فرستد. برای تنظیمات موجود، [گزینه‌های Mercurius Plugin](https://github.com/mercurius-js/mercurius/blob/master/docs/api/options.md#plugin-options) را ببینید.

> warning **هشدار** برخلاف Apollo Server، Mercurius به‌طور پیش‌فرض محافظت در برابر CSRF را فعال نمی‌کند و `FastifyAdapter` بدنه‌های `application/x-www-form-urlencoded` را Parse می‌کند، بنابراین یک فرم سادهٔ HTML در سایتی دیگر می‌تواند یک Mutation همراه با Cookieهای کاربر ارسال کند. اگر Requestهای GraphQL را با Cookie احراز هویت می‌کنید، [محافظت CSRF](/security/csrf) در Nest را فعال کنید یا گزینهٔ [`csrfPrevention`](https://github.com/mercurius-js/mercurius/blob/master/docs/security/csrf-prevention.md) در Mercurius را تنظیم کنید.

#### Endpointهای متعدد

Module `@nestjs/graphql` می‌تواند هم‌زمان چند Endpoint را نیز ارائه دهد و شما تصمیم می‌گیرید کدام Moduleها در کدام Endpoint گنجانده شوند. به‌طور پیش‌فرض، `GraphQLModule` در کل برنامه به دنبال Resolverها می‌گردد. برای محدود کردن این اسکن به زیرمجموعه‌ای از Moduleها، از Property `include` استفاده کنید.

```typescript
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  include: [CatsModule],
}),
```

در رویکرد **Code First**، گزینهٔ `include` تنها مشخص می‌کند کدام Moduleها برای یافتن Resolverها اسکن شوند. Typeهایی که با `@ObjectType()`، `@InputType()`، `@InterfaceType()`، `@ArgsType()` نشانه‌گذاری شده‌اند یا از طریق `registerEnumType()` / `createUnionType()` ثبت شده‌اند، همچنان در هر Schema تولیدشده قرار می‌گیرند. برای محدود کردن دامنهٔ یک Type به یک Module مشخص، از گزینهٔ `registerIn` استفاده کنید:

```typescript
@ObjectType({ registerIn: () => CatsModule })
export class Cat {
  @Field()
  name: string;
}
```

وقتی یک Schema با `include: [CatsModule]` ساخته می‌شود، تنها Typeهایی که به `CatsModule` اختصاص یافته‌اند بخشی از آن می‌شوند و Typeهای اختصاص‌یافته به Moduleهای دیگر کنار گذاشته می‌شوند. Typeهای بدون `registerIn` رفتار پیش‌فرض را حفظ می‌کنند و در تمام Schemaهایی که به آن‌ها ارجاع می‌دهند در دسترس هستند.

گزینهٔ `registerIn` روی `@InputType()`، `@InterfaceType()` و `@ArgsType()` و همچنین `registerEnumType()` و `createUnionType()` در دسترس است:

```typescript
@InputType({ registerIn: () => CatsModule })
export class CreateCatInput {
  @Field()
  name: string;
}

registerEnumType(CatBreed, {
  name: 'CatBreed',
  registerIn: () => CatsModule,
});

export const CatsUnion = createUnionType({
  name: 'CatsUnion',
  types: () => [Lion, Tiger] as const,
  registerIn: () => CatsModule,
});
```

> info **نکته** می‌توانید خود کلاس مربوط به Module یا یک Factory Function برای برگرداندن آن را ارسال کنید. هر زمان که Type و Module به یکدیگر ارجاع می‌دهند، شکل Factory (`() => CatsModule`) را ترجیح دهید: این کار Resolve شدن Module را به تعویق می‌اندازد و از خطاهای ناشی از Importهای چرخه‌ای جلوگیری می‌کند.

#### یکپارچه‌سازی‌های شخص ثالث

- [GraphQL Yoga](https://github.com/dotansimha/graphql-yoga)

#### مثال

یک [نمونهٔ اجرایی Mercurius](https://github.com/nestjs/nest/tree/master/sample/33-graphql-mercurius) در مخزن NestJS موجود است.
