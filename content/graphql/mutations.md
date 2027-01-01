### Mutationها

بیشتر بحث‌های GraphQL بر واکشی داده تمرکز دارند، اما هر پلتفرم دادهٔ کامل به روشی برای تغییر داده‌های سمت Server نیز نیاز دارد. در REST، هر Request می‌تواند اثرات جانبی در سمت Server ایجاد کند، اما بهترین رویه این است که در Requestهای `GET` داده‌ای تغییر داده نشود. GraphQL نیز مشابه است: از نظر فنی، هر Query می‌تواند طوری پیاده‌سازی شود که داده بنویسد. با این حال، همانند REST، قرارداد این است که هر عملیاتی که باعث نوشتن می‌شود به‌صورت صریح در قالب یک Mutation ارسال شود (بخش [Mutationها](https://graphql.org/learn/queries/#mutations) را در مستندات GraphQL ببینید).

[مستندات رسمی Apollo](https://www.apollographql.com/docs/graphql-tools/generate-schema.html) از مثال Mutation `upvotePost()` استفاده می‌کند که Property `votes` یک پست را یک واحد افزایش می‌دهد. برای ایجاد Mutation معادل آن در Nest، از Decorator `@Mutation()` استفاده کنید.

#### Code First

یک متد دیگر به `AuthorsResolver` از فصل [Resolverها](/graphql/resolvers) اضافه کنید.

```typescript
@Mutation(() => Post)
async upvotePost(@Args({ name: 'postId', type: () => Int }) postId: number) {
  return this.postsService.upvoteById({ id: postId });
}
```

> info **نکته** همهٔ Decoratorها (برای مثال، `@Resolver`، `@ResolveField`، `@Args` و غیره) از پکیج `@nestjs/graphql` Export می‌شوند.

این کار بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Mutation {
  upvotePost(postId: Int!): Post!
}
```

متد `upvotePost()` آرگومان `postId` (`Int`) را می‌گیرد و Entity به‌روزرسانی‌شدهٔ `Post` را برمی‌گرداند. به دلایلی که در فصل [Resolverها](/graphql/resolvers) توضیح داده شده است، باید Type مورد انتظار را به‌صورت صریح تنظیم کنید.

اگر Mutation نیاز دارد یک Object را به‌عنوان آرگومان بگیرد، یک **Input Type** بسازید. Input Type نوع خاصی از Object Type است که می‌توان آن را به‌عنوان آرگومان ارسال کرد (بخش [Input Typeها](https://graphql.org/learn/schema/#input-types) را در مستندات GraphQL ببینید). برای تعریف یک Input Type، از Decorator `@InputType()` استفاده کنید.

```typescript
import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class UpvotePostInput {
  @Field()
  postId: number;
}
```

> info **نکته** Decorator `@InputType()` یک Object از گزینه‌ها را به‌عنوان آرگومان می‌پذیرد، بنابراین می‌توانید برای مثال توضیحات Input Type را مشخص کنید. به دلیل محدودیت‌های سیستم Metadata Reflection در TypeScript، باید یا از Decorator `@Field()` برای مشخص کردن Type یا از [CLI Plugin](/graphql/cli-plugin) استفاده کنید.

سپس می‌توانید از این Type در کلاس Resolver استفاده کنید:

```typescript
@Mutation(() => Post)
async upvotePost(
  @Args('upvotePostData') upvotePostData: UpvotePostInput,
) {}
```

#### Query در Payload یک Mutation

Payload یک Mutation می‌تواند Root Type مربوط به `Query` را در دسترس قرار دهد تا Clientها بتوانند پس از یک Mutation هر داده‌ای را در یک رفت‌وبرگشت واحد دوباره واکشی کنند. در رویکرد Code First، به Root Type تولیدشده با نام آن ارجاع دهید:

```typescript
@ObjectType()
export class AddTodoPayload {
  @Field(() => Todo)
  todo: Todo;

  @Field(() => 'Query')
  query: object;
}

@Mutation(() => AddTodoPayload)
addTodo(@Args('title') title: string) {
  const todo = this.todosService.create(title);
  return { todo, query: {} };
}
```

هر مقداری به‌عنوان `query` کار می‌کند (یک Object خالی کافی است)، زیرا Root Query Resolverها به Parent خود وابسته نیستند. در رویکرد Schema First، `query: Query!` را روی Payload Type در SDL خود تعریف کنید.

#### Schema First

`AuthorsResolver` را که در فصل [Resolverها](/graphql/resolvers) تعریف کردید، گسترش دهید.

```typescript
@Mutation()
async upvotePost(@Args('postId') postId: number) {
  return this.postsService.upvoteById({ id: postId });
}
```

این مثال فرض می‌کند که منطق کسب‌وکار (واکشی پست و افزایش Property `votes` آن) در `PostsService` قرار دارد. این منطق می‌تواند به هر اندازه که نیاز است ساده یا پیچیده باشد. هدف این مثال، نشان دادن نحوهٔ تعامل Resolverها با سایر Providerها است.

آخرین گام، افزودن Mutation به Type Definitionهای موجود است.

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post]
}

type Post {
  id: Int!
  title: String
  votes: Int
}

type Query {
  author(id: Int!): Author
}

type Mutation {
  upvotePost(postId: Int!): Post
}
```

اکنون Mutation `upvotePost(postId: Int!): Post` بخشی از GraphQL API برنامه است.
