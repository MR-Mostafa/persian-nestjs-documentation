### تولید SDL

> warning **هشدار** این فصل فقط برای رویکرد Code First کاربرد دارد.

برای تولید دستی یک GraphQL SDL Schema (یعنی بدون اجرای برنامه، اتصال به پایگاه‌داده، متصل کردن Resolverها و غیره)، از `GraphQLSchemaBuilderModule` استفاده کنید:

```typescript
async function generateSchema() {
  const app = await NestFactory.create(GraphQLSchemaBuilderModule);
  await app.init();

  const gqlSchemaFactory = app.get(GraphQLSchemaFactory);
  const schema = await gqlSchemaFactory.create([RecipesResolver]);
  console.log(printSchema(schema));
}
```

> info **نکته** `GraphQLSchemaBuilderModule` و `GraphQLSchemaFactory` از پکیج `@nestjs/graphql` Import می‌شوند. Function `printSchema` از پکیج `graphql` Import می‌شود.

#### کاربرد

متد `gqlSchemaFactory.create()` آرایه‌ای از ارجاع‌ها به کلاس‌های Resolver را می‌پذیرد. برای مثال:

```typescript
const schema = await gqlSchemaFactory.create([
  RecipesResolver,
  AuthorsResolver,
  PostsResolver,
]);
```

این متد همچنین به‌عنوان آرگومان دوم اختیاری، آرایه‌ای از کلاس‌های Scalar را می‌پذیرد:

```typescript
const schema = await gqlSchemaFactory.create(
  [RecipesResolver, AuthorsResolver, PostsResolver],
  [DurationScalar, DateScalar],
);
```

در نهایت، می‌توانید یک Object حاوی گزینه‌ها (همان `BuildSchemaOptions` پذیرفته‌شده در Property `buildSchemaOptions` پیکربندی `GraphQLModule`) ارسال کنید:

```typescript
const schema = await gqlSchemaFactory.create([RecipesResolver], {
  skipCheck: true,
  orphanedTypes: [],
});
```

- `skipCheck`: صرف‌نظر کردن از اعتبارسنجی Schema؛ از نوع boolean، مقدار پیش‌فرض `false`
- `orphanedTypes`: آرایه‌ای از کلاس‌هایی که حتی اگر به‌صورت صریح به آن‌ها ارجاع داده نشده باشد (یعنی بخشی از Object Graph نباشند) تولید می‌شوند. به‌طور معمول، اگر یک کلاس اعلان شده باشد اما در هیچ کجای گراف به آن ارجاع داده نشده باشد، حذف می‌شود.

#### Federation

`GraphQLSchemaFactory` یک GraphQL Schema ساده می‌سازد و هیچ اطلاعی از Apollo Federation ندارد. برای به دست آوردن SDL مربوط به یک Subgraph [مبتنی بر Federation](/graphql/federation) در رویکرد Code First (برای مثال، برای ارسال آن به `rover subgraph check` یا `rover supergraph compose`)، آن را به‌جای `printSchema` با `printSubgraphSchema` از `@apollo/subgraph` چاپ کنید تا Directiveهایی مانند `@key`، `@shareable` یا `@external` حفظ شوند:

```typescript
import { printSubgraphSchema } from '@apollo/subgraph';

async function generateSchema() {
  const app = await NestFactory.create(GraphQLSchemaBuilderModule);
  await app.init();

  const gqlSchemaFactory = app.get(GraphQLSchemaFactory);
  const schema = await gqlSchemaFactory.create([UsersResolver], {
    orphanedTypes: [User],
  });
  console.log(printSubgraphSchema(schema));
}
```

برای Federation 2، SDL چاپ‌شده باید به مشخصات Federation نیز پیوند داده شود؛ در غیر این صورت به‌عنوان یک Subgraph از Federation 1 در نظر گرفته می‌شود. `@link` را خودتان در ابتدا اضافه کنید و تمام Directiveهای Federation را که Typeهای شما از آن‌ها استفاده می‌کنند Import کنید:

```typescript
const sdl = `extend schema @link(url: "https://specs.apollo.dev/federation/v2.14", import: ["@key", "@shareable", "@external"])

${printSubgraphSchema(schema)}`;
```

> info **نکته** Entity Typeهایی که فقط از طریق `_entities` به آن‌ها ارجاع داده می‌شود (برای مثال، Stubهای `@extends` که با `@ResolveReference()` Resolve می‌شوند) از Root Typeها قابل دسترس نیستند؛ بنابراین آن‌ها را در `orphanedTypes` ارسال کنید. در غیر این صورت، Schema بدون آن‌ها تولید می‌شود.
