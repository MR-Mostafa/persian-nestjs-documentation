### Federation

Federation به شما اجازه می‌دهد یک GraphQL Server از نوع Monolithic را به Microserviceهای مستقل تقسیم کنید. این معماری از دو جزء تشکیل شده است: یک Gateway و یک یا چند Microservice مبتنی بر Federation. هر Microservice بخشی از Schema را نگه می‌دارد و Gateway این Schemaها را در یک Schema واحد ادغام می‌کند که Clientها از آن استفاده می‌کنند.

همان‌طور که در [معرفی Federation توسط Apollo](https://blog.apollographql.com/apollo-federation-f260cf525d21) توضیح داده شده است، Federation بر پایهٔ اصول کلیدی زیر طراحی شده است:

- ساخت یک Graph باید **Declarative** باشد. با Federation، یک Graph را به‌جای نوشتن کد Imperative برای Schema Stitching، به‌صورت Declarative از درون Schema خود ترکیب می‌کنید.
- کد باید بر اساس **Concern** تفکیک شود، نه بر اساس Typeها. اغلب هیچ تیمی به‌تنهایی همهٔ جنبه‌های یک Type مهم مانند User یا Product را کنترل نمی‌کند؛ بنابراین تعریف این Typeها باید به‌جای متمرکز شدن، میان تیم‌ها و Codebaseها توزیع شود.
- استفاده از Graph باید برای Clientها ساده باشد. Serviceهای مبتنی بر Federation در کنار هم می‌توانند یک Graph کامل و محصول‌محور تشکیل دهند که دقیقاً نحوهٔ مصرف آن در سمت Client را بازتاب می‌دهد.
- این صرفاً **GraphQL** است و تنها از ویژگی‌های مطابق با مشخصات این زبان استفاده می‌کند. هر زبانی، نه فقط JavaScript، می‌تواند Federation را پیاده‌سازی کند.

> info **نکته** Subgraphهایی که با `ApolloFederationDriver` یا `MercuriusFederationDriver` ساخته شده‌اند از Subscriptionها پشتیبانی می‌کنند (با گزینهٔ `subscriptions` برای Apollo، یا `subscription: true` برای Mercurius). Apollo Gateway (`ApolloGatewayDriver`)، Subscriptionها را به Subgraphها Forward نمی‌کند؛ بنابراین برای ارائهٔ آن‌ها از طریق یک Endpoint واحد مبتنی بر Federation، از یک Router دارای پشتیبانی از Federated Subscriptionها مانند Apollo Router یا از Mercurius Gateway (با تنظیم `subscription: true` روی Gateway و `wsUrl` برای هر Service) استفاده کنید.

در بخش‌های زیر، یک برنامهٔ نمونه راه‌اندازی می‌کنیم که از یک Gateway و دو Endpoint مبتنی بر Federation تشکیل شده است: یک Users Service و یک Posts Service.

#### Federation با Apollo

با نصب وابستگی‌های مورد نیاز شروع کنید:

```bash
$ npm install --save @apollo/subgraph
```

#### Schema First

Users Service یک Schema ساده ارائه می‌دهد. Directive `@key` به Query Planner در Apollo می‌گوید که یک Instance مشخص از `User` را می‌توان با `id` آن واکشی کرد. همچنین توجه کنید که این Schema، Type `Query` را گسترش می‌دهد.

```graphql
type User @key(fields: "id") {
  id: ID!
  name: String!
}

extend type Query {
  getUser(id: ID!): User
}
```

Resolver یک متد اضافی به نام `resolveReference()` فراهم می‌کند. Apollo Gateway هر زمان که یک منبع مرتبط به یک Instance از `User` نیاز داشته باشد این متد را فراخوانی می‌کند. مثالی از این مورد را در ادامه در Posts Service خواهید دید. این متد باید با Decorator `@ResolveReference()` نشانه‌گذاری شود.

```typescript
import { Args, Query, Resolver, ResolveReference } from '@nestjs/graphql';
import { UsersService } from './users.service.js';

@Resolver('User')
export class UsersResolver {
  constructor(private usersService: UsersService) {}

  @Query()
  getUser(@Args('id') id: string) {
    return this.usersService.findById(id);
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.usersService.findById(reference.id);
  }
}
```

در پایان، همه‌چیز را با ثبت `GraphQLModule` همراه با Driver `ApolloFederationDriver` در Object پیکربندی به هم متصل کنید:

```typescript
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { UsersResolver } from './users.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      typePaths: ['**/*.graphql'],
    }),
  ],
  providers: [UsersResolver],
})
export class AppModule {}
```

#### Code First

با افزودن چند Decorator اضافی به Entity `User` شروع کنید:

```ts
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id: number;

  @Field()
  name: string;
}
```

Resolver یک متد اضافی به نام `resolveReference()` فراهم می‌کند. Apollo Gateway هر زمان که یک منبع مرتبط به یک Instance از `User` نیاز داشته باشد این متد را فراخوانی می‌کند. مثالی از این مورد را در ادامه در Posts Service خواهید دید. این متد باید با Decorator `@ResolveReference()` نشانه‌گذاری شود.

```ts
import { Args, Query, Resolver, ResolveReference } from '@nestjs/graphql';
import { User } from './user.entity.js';
import { UsersService } from './users.service.js';

@Resolver(() => User)
export class UsersResolver {
  constructor(private usersService: UsersService) {}

  @Query(() => User)
  getUser(@Args('id') id: number): User {
    return this.usersService.findById(id);
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: number }): User {
    return this.usersService.findById(reference.id);
  }
}
```

در پایان، همه‌چیز را با ثبت `GraphQLModule` همراه با Driver `ApolloFederationDriver` در Object پیکربندی به هم متصل کنید:

```typescript
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { UsersResolver } from './users.resolver.js';
import { UsersService } from './users.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: true,
    }),
  ],
  providers: [UsersResolver, UsersService],
})
export class AppModule {}
```

مثال‌های اجرایی برای هر دو رویکرد [Code First](https://github.com/nestjs/nest/tree/master/sample/31-graphql-federation-code-first/users-application) و [Schema First](https://github.com/nestjs/nest/tree/master/sample/32-graphql-federation-schema-first/users-application) در دسترس هستند.

#### مثال Federation: پست‌ها

Posts Service پست‌های تجمیع‌شده را از طریق Query `getPosts` ارائه می‌دهد و همچنین Type `User` را با Field `user.posts` گسترش می‌دهد.

#### Schema First

Posts Service در Schema خود، با علامت‌گذاری Type `User` به‌وسیلهٔ کلیدواژهٔ `extend` به آن ارجاع می‌دهد. همچنین یک Field اضافی روی Type `User` تعریف می‌کند (`posts`). به Directive `@key`، که برای تطبیق Instanceهای `User` به کار می‌رود، و Directive `@external`، که نشان می‌دهد Field `id` در جای دیگری مدیریت می‌شود، توجه کنید.

```graphql
type Post @key(fields: "id") {
  id: ID!
  title: String!
  body: String!
  user: User
}

extend type User @key(fields: "id") {
  id: ID! @external
  posts: [Post]
}

extend type Query {
  getPosts: [Post]
}
```

در مثال زیر، `PostsResolver` یک متد به نام `getUser()` فراهم می‌کند که یک مرجع شامل `__typename` به‌علاوهٔ هر Property اضافی مورد نیاز برنامه برای Resolve کردن مرجع (در اینجا `id`) برمی‌گرداند. Gateway از `__typename` استفاده می‌کند تا Microservice مسئول Type `User` را شناسایی و Instance متناظر را بازیابی کند. برای Resolve کردن مرجع، Gateway یک Request به Users Service که پیش‌تر معرفی کردیم می‌فرستد. این Service متد `resolveReference()` خود را اجرا می‌کند.

```typescript
import { Query, Resolver, Parent, ResolveField } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import type { Post } from './posts.interfaces.js';

@Resolver('Post')
export class PostsResolver {
  constructor(private postsService: PostsService) {}

  @Query('getPosts')
  getPosts() {
    return this.postsService.findAll();
  }

  @ResolveField('user')
  getUser(@Parent() post: Post) {
    return { __typename: 'User', id: post.userId };
  }
}
```

در پایان، همانند Users Service، `GraphQLModule` را ثبت کنید.

```typescript
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { PostsResolver } from './posts.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      typePaths: ['**/*.graphql'],
    }),
  ],
  providers: [PostsResolver],
})
export class AppModule {}
```

#### Code First

ابتدا یک کلاس به‌عنوان نمایندهٔ Entity `User` تعریف کنید. اگرچه خود Entity در یک Service دیگر قرار دارد، این Service از آن استفاده می‌کند (و تعریف آن را گسترش می‌دهد). به Directiveهای `@extends` و `@external` توجه کنید.

```ts
import { Directive, ObjectType, Field, ID } from '@nestjs/graphql';
import { Post } from './post.entity.js';

@ObjectType()
@Directive('@extends')
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  @Directive('@external')
  id: number;

  @Field(() => [Post])
  posts?: Post[];
}
```

سپس Resolver مربوط به گسترش Entity `User` را ایجاد کنید:

```ts
import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import { Post } from './post.entity.js';
import { User } from './user.entity.js';

@Resolver(() => User)
export class UsersResolver {
  constructor(private readonly postsService: PostsService) {}

  @ResolveField(() => [Post])
  public posts(@Parent() user: User): Post[] {
    return this.postsService.forAuthor(user.id);
  }
}
```

پس از آن، کلاس مربوط به Entity `Post` را تعریف کنید:

```ts
import { Directive, Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { User } from './user.entity.js';

@ObjectType()
@Directive('@key(fields: "id")')
export class Post {
  @Field(() => ID)
  id: number;

  @Field()
  title: string;

  @Field(() => Int)
  authorId: number;

  @Field(() => User)
  user?: User;
}
```

و Resolver آن:

```ts
import { Query, Args, ResolveField, Resolver, Parent } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import { Post } from './post.entity.js';
import { User } from './user.entity.js';

@Resolver(() => Post)
export class PostsResolver {
  constructor(private readonly postsService: PostsService) {}

  @Query(() => Post)
  findPost(@Args('id') id: number): Post {
    return this.postsService.findOne(id);
  }

  @Query(() => [Post])
  getPosts(): Post[] {
    return this.postsService.all();
  }

  @ResolveField(() => User)
  user(@Parent() post: Post): any {
    return { __typename: 'User', id: post.authorId };
  }
}
```

در پایان، همه‌چیز را در یک Module به هم متصل کنید. به گزینه‌های ساخت Schema توجه کنید که مشخص می‌کنند `User` یک Orphaned Type (خارجی) است.

```ts
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { User } from './user.entity.js';
import { PostsResolver } from './posts.resolver.js';
import { UsersResolver } from './users.resolver.js';
import { PostsService } from './posts.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: true,
      buildSchemaOptions: {
        orphanedTypes: [User],
      },
    }),
  ],
  providers: [PostsResolver, UsersResolver, PostsService],
})
export class AppModule {}
```

مثال‌های اجرایی برای هر دو رویکرد [Code First](https://github.com/nestjs/nest/tree/master/sample/31-graphql-federation-code-first/posts-application) و [Schema First](https://github.com/nestjs/nest/tree/master/sample/32-graphql-federation-schema-first/posts-application) در دسترس هستند.

#### مثال Federation: Gateway

با نصب وابستگی مورد نیاز شروع کنید:

```bash
$ npm install --save @apollo/gateway
```

Gateway به فهرستی از Endpointها نیاز دارد و Schemaهای متناظر را به‌طور خودکار کشف می‌کند. بنابراین پیاده‌سازی Gateway برای هر دو رویکرد Code First و Schema First یکسان است.

```typescript
import { IntrospectAndCompose } from '@apollo/gateway';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      server: {
        // ... Apollo Server options
      },
      gateway: {
        supergraphSdl: new IntrospectAndCompose({
          subgraphs: [
            { name: 'users', url: 'http://user-service/graphql' },
            { name: 'posts', url: 'http://post-service/graphql' },
          ],
        }),
      },
    }),
  ],
})
export class AppModule {}
```

مثال‌های اجرایی برای هر دو رویکرد [Code First](https://github.com/nestjs/nest/tree/master/sample/31-graphql-federation-code-first/gateway) و [Schema First](https://github.com/nestjs/nest/tree/master/sample/32-graphql-federation-schema-first/gateway) در دسترس هستند.

#### Federation با Mercurius

با نصب وابستگی‌های مورد نیاز شروع کنید:

```bash
$ npm install --save @apollo/subgraph @nestjs/mercurius
```

> info **نکته** پکیج `@apollo/subgraph` برای ساخت یک Subgraph Schema (Functionهای `buildSubgraphSchema` و `printSubgraphSchema`) الزامی است.

#### Schema First

Users Service یک Schema ساده ارائه می‌دهد. Directive `@key` به Query Planner در Mercurius می‌گوید که یک Instance مشخص از `User` را می‌توان با `id` آن واکشی کرد. همچنین توجه کنید که این Schema، Type `Query` را گسترش می‌دهد.

```graphql
type User @key(fields: "id") {
  id: ID!
  name: String!
}

extend type Query {
  getUser(id: ID!): User
}
```

Resolver یک متد اضافی به نام `resolveReference()` فراهم می‌کند. Mercurius Gateway هر زمان که یک منبع مرتبط به یک Instance از `User` نیاز داشته باشد این متد را فراخوانی می‌کند. مثالی از این مورد را در ادامه در Posts Service خواهید دید. این متد باید با Decorator `@ResolveReference()` نشانه‌گذاری شود.

```typescript
import { Args, Query, Resolver, ResolveReference } from '@nestjs/graphql';
import { UsersService } from './users.service.js';

@Resolver('User')
export class UsersResolver {
  constructor(private usersService: UsersService) {}

  @Query()
  getUser(@Args('id') id: string) {
    return this.usersService.findById(id);
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: string }) {
    return this.usersService.findById(reference.id);
  }
}
```

در پایان، همه‌چیز را با ثبت `GraphQLModule` همراه با Driver `MercuriusFederationDriver` در Object پیکربندی به هم متصل کنید:

```typescript
import {
  MercuriusFederationDriver,
  MercuriusFederationDriverConfig,
} from '@nestjs/mercurius';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { UsersResolver } from './users.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusFederationDriverConfig>({
      driver: MercuriusFederationDriver,
      typePaths: ['**/*.graphql'],
    }),
  ],
  providers: [UsersResolver],
})
export class AppModule {}
```

#### Code First

با افزودن چند Decorator اضافی به Entity `User` شروع کنید:

```ts
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id: number;

  @Field()
  name: string;
}
```

Resolver یک متد اضافی به نام `resolveReference()` فراهم می‌کند. Mercurius Gateway هر زمان که یک منبع مرتبط به یک Instance از `User` نیاز داشته باشد این متد را فراخوانی می‌کند. مثالی از این مورد را در ادامه در Posts Service خواهید دید. این متد باید با Decorator `@ResolveReference()` نشانه‌گذاری شود.

```ts
import { Args, Query, Resolver, ResolveReference } from '@nestjs/graphql';
import { User } from './user.entity.js';
import { UsersService } from './users.service.js';

@Resolver(() => User)
export class UsersResolver {
  constructor(private usersService: UsersService) {}

  @Query(() => User)
  getUser(@Args('id') id: number): User {
    return this.usersService.findById(id);
  }

  @ResolveReference()
  resolveReference(reference: { __typename: string; id: number }): User {
    return this.usersService.findById(reference.id);
  }
}
```

در پایان، همه‌چیز را با ثبت `GraphQLModule` همراه با Driver `MercuriusFederationDriver` در Object پیکربندی به هم متصل کنید:

```typescript
import {
  MercuriusFederationDriver,
  MercuriusFederationDriverConfig,
} from '@nestjs/mercurius';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { UsersResolver } from './users.resolver.js';
import { UsersService } from './users.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusFederationDriverConfig>({
      driver: MercuriusFederationDriver,
      autoSchemaFile: true,
    }),
  ],
  providers: [UsersResolver, UsersService],
})
export class AppModule {}
```

#### مثال Federation: پست‌ها

Posts Service پست‌های تجمیع‌شده را از طریق Query `getPosts` ارائه می‌دهد و همچنین Type `User` را با Field `user.posts` گسترش می‌دهد.

#### Schema First

Posts Service در Schema خود، با علامت‌گذاری Type `User` به‌وسیلهٔ کلیدواژهٔ `extend` به آن ارجاع می‌دهد. همچنین یک Field اضافی روی Type `User` تعریف می‌کند (`posts`). به Directive `@key`، که برای تطبیق Instanceهای `User` به کار می‌رود، و Directive `@external`، که نشان می‌دهد Field `id` در جای دیگری مدیریت می‌شود، توجه کنید.

```graphql
type Post @key(fields: "id") {
  id: ID!
  title: String!
  body: String!
  user: User
}

extend type User @key(fields: "id") {
  id: ID! @external
  posts: [Post]
}

extend type Query {
  getPosts: [Post]
}
```

در مثال زیر، `PostsResolver` یک متد به نام `getUser()` فراهم می‌کند که یک مرجع شامل `__typename` به‌علاوهٔ هر Property اضافی مورد نیاز برنامه برای Resolve کردن مرجع (در اینجا `id`) برمی‌گرداند. Gateway از `__typename` استفاده می‌کند تا Microservice مسئول Type `User` را شناسایی و Instance متناظر را بازیابی کند. برای Resolve کردن مرجع، Gateway یک Request به Users Service که پیش‌تر معرفی کردیم می‌فرستد. این Service متد `resolveReference()` خود را اجرا می‌کند.

```typescript
import { Query, Resolver, Parent, ResolveField } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import type { Post } from './posts.interfaces.js';

@Resolver('Post')
export class PostsResolver {
  constructor(private postsService: PostsService) {}

  @Query('getPosts')
  getPosts() {
    return this.postsService.findAll();
  }

  @ResolveField('user')
  getUser(@Parent() post: Post) {
    return { __typename: 'User', id: post.userId };
  }
}
```

در پایان، همانند Users Service، `GraphQLModule` را ثبت کنید.

```typescript
import {
  MercuriusFederationDriver,
  MercuriusFederationDriverConfig,
} from '@nestjs/mercurius';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { PostsResolver } from './posts.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusFederationDriverConfig>({
      driver: MercuriusFederationDriver,
      typePaths: ['**/*.graphql'],
    }),
  ],
  providers: [PostsResolver],
})
export class AppModule {}
```

#### Code First

ابتدا یک کلاس به‌عنوان نمایندهٔ Entity `User` تعریف کنید. اگرچه خود Entity در یک Service دیگر قرار دارد، این Service از آن استفاده می‌کند (و تعریف آن را گسترش می‌دهد). به Directiveهای `@extends` و `@external` توجه کنید.

```ts
import { Directive, ObjectType, Field, ID } from '@nestjs/graphql';
import { Post } from './post.entity.js';

@ObjectType()
@Directive('@extends')
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  @Directive('@external')
  id: number;

  @Field(() => [Post])
  posts?: Post[];
}
```

سپس Resolver مربوط به گسترش Entity `User` را ایجاد کنید:

```ts
import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import { Post } from './post.entity.js';
import { User } from './user.entity.js';

@Resolver(() => User)
export class UsersResolver {
  constructor(private readonly postsService: PostsService) {}

  @ResolveField(() => [Post])
  public posts(@Parent() user: User): Post[] {
    return this.postsService.forAuthor(user.id);
  }
}
```

پس از آن، کلاس مربوط به Entity `Post` را تعریف کنید:

```ts
import { Directive, Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { User } from './user.entity.js';

@ObjectType()
@Directive('@key(fields: "id")')
export class Post {
  @Field(() => ID)
  id: number;

  @Field()
  title: string;

  @Field(() => Int)
  authorId: number;

  @Field(() => User)
  user?: User;
}
```

و Resolver آن:

```ts
import { Query, Args, ResolveField, Resolver, Parent } from '@nestjs/graphql';
import { PostsService } from './posts.service.js';
import { Post } from './post.entity.js';
import { User } from './user.entity.js';

@Resolver(() => Post)
export class PostsResolver {
  constructor(private readonly postsService: PostsService) {}

  @Query(() => Post)
  findPost(@Args('id') id: number): Post {
    return this.postsService.findOne(id);
  }

  @Query(() => [Post])
  getPosts(): Post[] {
    return this.postsService.all();
  }

  @ResolveField(() => User)
  user(@Parent() post: Post): any {
    return { __typename: 'User', id: post.authorId };
  }
}
```

در پایان، همه‌چیز را در یک Module به هم متصل کنید. به گزینه‌های ساخت Schema توجه کنید که مشخص می‌کنند `User` یک Orphaned Type (خارجی) است.

```ts
import {
  MercuriusFederationDriver,
  MercuriusFederationDriverConfig,
} from '@nestjs/mercurius';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { User } from './user.entity.js';
import { PostsResolver } from './posts.resolver.js';
import { UsersResolver } from './users.resolver.js';
import { PostsService } from './posts.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusFederationDriverConfig>({
      driver: MercuriusFederationDriver,
      autoSchemaFile: true,
      buildSchemaOptions: {
        orphanedTypes: [User],
      },
    }),
  ],
  providers: [PostsResolver, UsersResolver, PostsService],
})
export class AppModule {}
```

#### مثال Federation: Gateway

با نصب وابستگی مورد نیاز شروع کنید:

```bash
$ npm install --save @mercuriusjs/gateway
```

Gateway به فهرستی از Endpointها نیاز دارد و Schemaهای متناظر را به‌طور خودکار کشف می‌کند. بنابراین پیاده‌سازی Gateway برای هر دو رویکرد Code First و Schema First یکسان است.

```typescript
import {
  MercuriusGatewayDriver,
  MercuriusGatewayDriverConfig,
} from '@nestjs/mercurius';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';

@Module({
  imports: [
    GraphQLModule.forRoot<MercuriusGatewayDriverConfig>({
      driver: MercuriusGatewayDriver,
      gateway: {
        services: [
          { name: 'users', url: 'http://user-service/graphql' },
          { name: 'posts', url: 'http://post-service/graphql' },
        ],
      },
    }),
  ],
})
export class AppModule {}
```

### Federation 2

بر اساس [مستندات Apollo](https://www.apollographql.com/docs/federation/federation-2/new-in-federation-2)، Federation 2 تجربهٔ توسعه‌دهنده را نسبت به Apollo Federation اولیه (که در این بخش Federation 1 نامیده می‌شود) بهبود می‌بخشد و با بیشتر Supergraphهای اولیه Backward Compatible است.

> warning **هشدار** Mercurius به‌طور کامل از Federation 2 پشتیبانی نمی‌کند. فهرست Apollo از [کتابخانه‌های Subgraph که از Federation 2 پشتیبانی می‌کنند](https://www.apollographql.com/docs/federation/supported-subgraphs#javascript--typescript) را ببینید.

در بخش‌های زیر، مثال قبلی را به Federation 2 ارتقا می‌دهیم.

#### مثال Federation: کاربران

در Federation 2، Entityها هیچ Subgraph مبدأیی ندارند؛ بنابراین دیگر نیازی به گسترش `Query` ندارید. برای جزئیات بیشتر، [بخش Entityها](https://www.apollographql.com/docs/federation/federation-2/new-in-federation-2#entities) را در مستندات Apollo Federation 2 ببینید.

#### Schema First

کلیدواژهٔ `extend` را از Schema حذف کنید. برای فعال کردن Federation 2، Schema باید Directiveهای Federation مورد استفادهٔ خود را نیز با Directive `@link` Import کند:

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key"])

type User @key(fields: "id") {
  id: ID!
  name: String!
}

type Query {
  getUser(id: ID!): User
}
```

#### Code First

برای استفاده از Federation 2، نسخهٔ Federation را در گزینهٔ `autoSchemaFile` مشخص کنید. در این صورت Nest، Directive `@link` را برای شما به Schema تولیدشده اضافه می‌کند.

```ts
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { UsersResolver } from './users.resolver.js';
import { UsersService } from './users.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: {
        federation: 2,
      },
    }),
  ],
  providers: [UsersResolver, UsersService],
})
export class AppModule {}
```

#### مثال Federation: پست‌ها

به همین دلیل، دیگر نیازی به گسترش `User` و `Query` ندارید.

#### Schema First

کلیدواژهٔ `extend` و Directive `@external` را از Schema حذف کنید و Directive `@link` را اضافه کنید:

```graphql
extend schema @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key"])

type Post @key(fields: "id") {
  id: ID!
  title: String!
  body: String!
  user: User
}

type User @key(fields: "id") {
  id: ID!
  posts: [Post]
}

type Query {
  getPosts: [Post]
}
```

#### Code First

از آنجا که Entity `User` دیگر گسترش داده نمی‌شود، Directiveهای `@extends` و `@external` را از `User` حذف کنید:

```ts
import { Directive, ObjectType, Field, ID } from '@nestjs/graphql';
import { Post } from './post.entity.js';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id: number;

  @Field(() => [Post])
  posts?: Post[];
}
```

همانند Users Service، `GraphQLModule` را برای استفاده از Federation 2 پیکربندی کنید:

```ts
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { User } from './user.entity.js';
import { PostsResolver } from './posts.resolver.js';
import { UsersResolver } from './users.resolver.js';
import { PostsService } from './posts.service.js'; // Not included in this example

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: {
        federation: 2,
      },
      buildSchemaOptions: {
        orphanedTypes: [User],
      },
    }),
  ],
  providers: [PostsResolver, UsersResolver, PostsService],
})
export class AppModule {}
```

#### پنهان کردن Operationها از Supergraph

برای خارج نگه داشتن یک Query، Mutation یا Field از Supergraph API عمومی، درحالی‌که Subgraph همچنان آن را ارائه می‌دهد، آن را با Directive `@inaccessible` در Federation 2 علامت‌گذاری کنید. در رویکرد Code First از Decorator `@Directive()` استفاده کنید:

```typescript
@Query(() => Int)
@Directive('@inaccessible')
internalStats() {
  return this.statsService.count();
}
```

این Operation روی Subgraph قابل‌اجرا باقی می‌ماند و در `_service {{ '{' }} sdl {{ '}' }}` آن فهرست می‌شود، اما Composition آن را از Supergraph Schema قابل‌مشاهده برای Clientها کنار می‌گذارد.
