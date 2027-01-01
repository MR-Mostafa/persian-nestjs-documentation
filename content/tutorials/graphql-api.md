### ساخت یک GraphQL API در Node.js

یک GraphQL API در Node.js و TypeScript با NestJS، Apollo و PostgreSQL بسازید: Resolverهای دسته‌ای، ورود کاربران، کدهای خطا و Subscriptionها.

این API برای یک وبلاگ طراحی شده است: کاربران پست می‌نویسند، آن‌ها را تا زمان انتشار به‌صورت پیش‌نویس نگه می‌دارند و روی پست‌های یکدیگر نظر می‌گذارند. راه‌اندازی یک GraphQL Server برای چنین کاری چند دقیقه بیشتر طول نمی‌کشد و بیشتر مثال‌ها در همین نقطه متوقف می‌شوند. این آموزش به مواردی می‌پردازد که در آن مثال‌ها نادیده گرفته می‌شوند: Queryهای N+1 ناشی از Fieldهای تودرتو، پیش‌نویسی که از طریق یک Field پیش‌بینی‌نشده نشت می‌کند، خطاهایی که Client نمی‌تواند آن‌ها را از هم تفکیک کند، و اتصال WebSocket بدون عبور از بررسی‌های اعمال‌شده روی هر HTTP Request.

در پایان، این API کارهای زیر را انجام می‌دهد:

- Schema خود را از کلاس‌های TypeScript می‌سازد ([Code First](/graphql/quick-start#code-first)) و آن را از طریق Apollo Server روی Node Adapter ارائه می‌دهد.
- کاربران، پست‌ها و نظرها را از طریق [Drizzle](/data/drizzle) در PostgreSQL نگه می‌دارد و پست‌ها را با Cursor صفحه‌بندی می‌کند.
- Fieldهای تودرتو را به‌صورت دسته‌ای بارگذاری می‌کند تا تعداد SQL Queryها با بزرگ شدن فهرست افزایش نیابد.
- ورود کاربران را با Mutationها و [`@nestjs/authentication`](/security/authentication) انجام می‌دهد: Access Tokenها، و Refresh Tokenهایی که Rotate می‌شوند.
- هر پیش‌نویس را از تمام مسیرها فقط به نویسندهٔ آن و هر نشانی ایمیل را فقط به مالکش نمایش می‌دهد.
- با کدهایی پاسخ می‌دهد که Client می‌تواند بر اساس آن‌ها اقدام کند (`UNAUTHENTICATED`، `FORBIDDEN`، `BAD_USER_INPUT`، `NOT_FOUND`) و خطاهای غیرمنتظره را در محیط Production پنهان می‌کند.
- نظرهای جدید را از طریق `graphql-ws` برای Subscriberهای واردشده ارسال می‌کند.
- همهٔ این موارد را در Testها روی PostgreSQL، از طریق HTTP و یک WebSocket واقعی اثبات می‌کند.

در ادامه، Operationها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Operation | بخش |
| --- | --- |
| `posts`, `post`, `createPost`, `updatePost`, `publishPost`, `addComment` | [خواندن و نوشتن پست‌ها](/tutorials/graphql-api#خواندن-و-نوشتن-پستها) |
| `Post.author`, `Post.comments`, `User.posts`, `User.email`, `me` | [بارگذاری دسته‌ای Fieldهای تودرتو با DataLoader](/tutorials/graphql-api#بارگذاری-دستهای-fieldهای-تودرتو-با-dataloader) |
| `signUp`, `signIn`, `refreshToken` | [ورود کاربران با Mutationها](/tutorials/graphql-api#ورود-کاربران-با-mutationها) |
| `commentAdded` | [ارسال نظرهای جدید با Subscriptionها](/tutorials/graphql-api#ارسال-نظرهای-جدید-با-subscriptionها) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-graphql-api](https://github.com/nestjs/example-graphql-api) قرار دارد.

به Node.js نسخهٔ 22.18 یا بالاتر که کد TypeScript در Script مربوط به Subscription را مستقیماً اجرا می‌کند و یک WebSocket Client داخلی دارد، و همچنین به Docker برای اجرای محلی PostgreSQL نیاز دارید.

#### ایجاد پروژه

پروژه را با [Nest CLI](/cli/overview) ایجاد کنید. گزینهٔ `--minimal` برنامه‌ای تولید می‌کند که کل کد آن یک فایل است و این آموزش آن را جایگزین می‌کند. همچنین [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را نصب و به آن فایل متصل می‌کند؛ فایل‌های اختصاصی خود برنامه آن را حفظ می‌کنند:

```bash
$ npm i -g @nestjs/cli
$ nest new blog-api --minimal
$ cd blog-api
```

[Node Adapter](/http/performance#node-adapter) را به‌جای Express، همراه با پکیج‌های GraphQL، DataLoader، class-validator و پکیج‌های مربوط به پیکربندی، پایگاه‌داده، ورود کاربران و Rate Limiting نصب کنید:

```bash
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node @nestjs/graphql @nestjs/apollo @apollo/server @as-integrations/express5 graphql graphql-ws graphql-subscriptions dataloader class-validator class-transformer zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/throttler
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

Apollo Driver روی Node Adapter هم از قابلیت یکپارچه‌سازی Apollo Server با Express برای ارائهٔ GraphQL استفاده می‌کند، چون Requestها و Responseهای Node Adapter از API مربوط به Express پشتیبانی می‌کنند: بدون `@as-integrations/express5`، برنامه هنگام راه‌اندازی با خطای `The "@as-integrations/express5" package is missing` متوقف می‌شود. `@nestjs/graphql` از قبل به `graphql-ws` وابسته است؛ Testها و یک Script، Client آن را Import می‌کنند.

فایل `src/main.ts` را حذف کنید: بخش [یکپارچه‌سازی اجزای برنامه](/tutorials/graphql-api#یکپارچهسازی-اجزای-برنامه) نسخهٔ جدیدی می‌نویسد. PostgreSQL را در یک Container اجرا کنید:

```bash
$ docker run -d --name blog-db -e POSTGRES_PASSWORD=blog -e POSTGRES_DB=blog -p 5432:5432 postgres:17
```

یک فایل `.env` در پوشهٔ ریشهٔ پروژه بسازید تا `ConfigModule` و `drizzle-kit` آن را بخوانند:

```bash
DATABASE_URL=postgres://postgres:blog@localhost:5432/blog
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

پیکربندی یک Zod Schema است که `ConfigModule` هنگام راه‌اندازی آن را اعتبارسنجی می‌کند، همانند [سایر آموزش‌ها](/tutorials/rest-api-jwt-authentication#store-notes-in-postgresql). وقتی متغیری وجود نداشته باشد یا قالب نادرستی داشته باشد، برنامه از راه‌اندازی خودداری می‌کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  // Signs the access tokens: at least 32 bytes.
  JWT_SECRET: z.string().min(32),
  // The browser origins allowed to call the API, comma-separated. None by default.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.url())),
});

export type Env = z.infer<typeof envSchema>;
```

#### ذخیرهٔ وبلاگ در PostgreSQL

جدول‌ها به زبان Schema در Drizzle نوشته شده‌اند. `refresh_tokens` همان جدولی است که `@nestjs/authentication` برای Refresh Tokenها نگه می‌دارد، مانند [آموزش 1](/tutorials/rest-api-jwt-authentication#store-the-refresh-tokens):

```typescript
@@filename(src/database/schema)
import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Milliseconds, like a JavaScript Date: a cursor holds the exact value it compares with.
const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date', precision: 3 });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const posts = pgTable(
  'posts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    // Null while the post is a draft.
    publishedAt: at('published_at'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [
    // The published list, newest first, with the id as the tiebreaker.
    index('posts_published_at_id_idx').on(table.publishedAt.desc(), table.id.desc()),
    index('posts_author_id_created_at_idx').on(table.authorId, table.createdAt),
  ],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    postId: uuid('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('comments_post_id_created_at_idx').on(table.postId, table.createdAt)],
);

// What @nestjs/authentication keeps for refresh tokens, stored by their SHA-256.
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: text('id').primaryKey(),
    familyId: text('family_id').notNull(),
    userId: text('user_id').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    familyExpiresAt: at('family_expires_at').notNull(),
    usedAt: at('used_at'),
    // A family is revoked when any of its tokens is.
    revoked: boolean('revoked').notNull().default(false),
    claims: jsonb('claims').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('refresh_tokens_family_id_idx').on(table.familyId),
    index('refresh_tokens_user_id_idx').on(table.userId),
    index('refresh_tokens_family_expires_at_idx').on(table.familyExpiresAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type PostRow = typeof posts.$inferSelect;
export type CommentRow = typeof comments.$inferSelect;
```

پیش‌نویس، پستی بدون `publishedAt` است. PostgreSQL به‌طور پیش‌فرض زمان را با دقت میکروثانیه ذخیره می‌کند و `Date` در JavaScript با دقت میلی‌ثانیه. به همین دلیل دقت Timestampها را روی 3 تنظیم می‌کنیم تا Cursor دقیقاً همان مقداری را نگه دارد که با آن مقایسه می‌شود. یک فایل `drizzle.config.ts` به پوشهٔ ریشهٔ پروژه اضافه کنید:

```typescript
@@filename(drizzle.config)
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

نخستین Migration را از روی Schema بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=init
$ npx drizzle-kit migrate
```

#### تعریف Schema در TypeScript

در رویکرد Code First، Nest، Schema مربوط به GraphQL را از کلاس‌ها و Decoratorهای آن‌ها می‌سازد (بخش [Object Typeها](/graphql/resolvers#object-types) را ببینید). یک کاربر:

```typescript
@@filename(src/users/user.model)
import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class User {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  // Not a @Field: UsersResolver adds it to the schema, for the user themselves only.
  email: string;

  @Field()
  createdAt: Date;
}
```

`email` یک Property است، اما Field نیست: تنها Field Resolver مسئول بررسی درخواست‌کننده، [آن را در Schema قرار می‌دهد](/tutorials/graphql-api#batch-nested-fields-with-dataloader). یک پست، و Connection مورد استفاده برای فهرست پست‌ها، همان ساختاری که Relay و بیشتر Clientها با آن صفحه‌بندی می‌کنند:

```typescript
@@filename(src/posts/post.model)
import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Post {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;

  @Field()
  body: string;

  @Field(() => Date, { nullable: true, description: 'Null while the post is a draft.' })
  publishedAt: Date | null;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;

  // Resolved by PostsResolver as `author`.
  authorId: string;
}

@ObjectType()
export class PostEdge {
  @Field()
  cursor: string;

  @Field(() => Post)
  node: Post;
}

@ObjectType()
export class PageInfo {
  @Field()
  hasNextPage: boolean;

  @Field(() => String, { nullable: true })
  endCursor: string | null;
}

@ObjectType()
export class PostConnection {
  @Field(() => [PostEdge])
  edges: PostEdge[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
```

یک نظر:

```typescript
@@filename(src/posts/comment.model)
import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Comment {
  @Field(() => ID)
  id: string;

  @Field()
  body: string;

  @Field()
  createdAt: Date;

  postId: string;
  // Resolved by CommentsResolver as `author`.
  authorId: string;
}
```

نویسنده و نظرهای یک پست جزو Propertyهای این کلاس‌ها نیستند: آن‌ها Fieldهایی با Resolverهای اختصاصی خودشان هستند که آن‌ها را به‌صورت دسته‌ای بارگذاری می‌کنند.

##### اعتبارسنجی آرگومان‌ها با class-validator

آرگومان‌ها کلاس‌های `@ArgsType()` و `@InputType()` همراه با قواعد class-validator هستند که `ValidationPipe` سراسری پیش از اجرای Resolver آن‌ها را بررسی می‌کند (بخش [اعتبارسنجی](/application/validation) را ببینید). یک کلاس هم GraphQL Type و هم قواعد آن را تعریف می‌کند، بنابراین این دو نمی‌توانند از هم فاصله بگیرند. GraphQL مقداری با Type نادرست را رد می‌کند؛ قواعد هم بقیهٔ موارد، مانند قالب یک UUID یا طول یک عنوان را بررسی می‌کنند:

```typescript
@@filename(src/posts/posts.inputs)
import { ArgsType, Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';

// Optional, but never null: @IsOptional() would let a null through to a NOT NULL column.
const ifSent = ValidateIf((_object, value) => value !== undefined);

@ArgsType()
export class PostArgs {
  @Field(() => ID)
  @IsUUID()
  id: string;
}

/** The size of a list, such as a post's comments. */
@ArgsType()
export class FirstArgs {
  @Field(() => Int, { defaultValue: 10 })
  @Min(1)
  @Max(50)
  first: number;
}

@ArgsType()
export class PostsArgs extends FirstArgs {
  @Field(() => String, { nullable: true, description: 'The endCursor of the previous page.' })
  @IsOptional()
  @MaxLength(100)
  after?: string | null;
}

@InputType()
export class CreatePostInput {
  @Field()
  @Length(1, 200)
  title: string;

  @Field()
  @MaxLength(50_000)
  body: string;
}

@InputType()
export class UpdatePostInput {
  @Field(() => ID)
  @IsUUID()
  id: string;

  @Field(() => String, { nullable: true })
  @ifSent
  @IsString()
  @Length(1, 200)
  title?: string;

  @Field(() => String, { nullable: true })
  @ifSent
  @IsString()
  @MaxLength(50_000)
  body?: string;
}

@InputType()
export class AddCommentInput {
  @Field(() => ID)
  @IsUUID()
  postId: string;

  @Field()
  @Length(1, 5_000)
  body: string;
}

@ArgsType()
export class CommentAddedArgs {
  @Field(() => ID)
  @IsUUID()
  postId: string;
}
```

- **ارسال مقدار اختیاری است، اما null مجاز نیست.** Client می‌تواند برای هر آرگومان Nullable مقدار `null` ارسال کند. `@IsOptional()` قواعد را برای `null` نیز نادیده می‌گیرد، بنابراین در صورت استفاده از آن، `title: null` به ستون `NOT NULL` می‌رسید و آنجا خطای داخلی ایجاد می‌کرد. `ifSent` آن‌ها را فقط زمانی نادیده می‌گیرد که Field اصلاً ارسال نشده باشد.
- **تعداد اعضای هر فهرست سقف مشخصی دارد** و شناسه‌ها باید UUID باشند: PostgreSQL هر رشتهٔ دیگری را با خطای اختصاصی خودش رد می‌کند.

#### خواندن و نوشتن پست‌ها

هر Query برای خواندن پست‌ها یک شرط اضافه می‌کند تا منطق تعیین دسترسی به پیش‌نویس‌ها در یک جا باشد:

```typescript
@@filename(src/posts/visibility)
import { eq, isNotNull, or, type SQL } from 'drizzle-orm';
import { posts } from '../database/schema.js';

/** The posts a viewer may see: every published post, and their own drafts. Every query that reads posts uses it. */
export function visibleTo(viewerId: string | null): SQL {
  const published = isNotNull(posts.publishedAt);
  return viewerId ? or(published, eq(posts.authorId, viewerId))! : published;
}
```

GraphQL Driver در Nest، یک `HttpException` را به خطایی دارای کد تبدیل می‌کند: 400 به `BAD_REQUEST`، 401 به `UNAUTHENTICATED`، 403 به `FORBIDDEN`، 422 به `BAD_USER_INPUT` و هر وضعیت دیگری، از جمله 404 و 409، به `INTERNAL_SERVER_ERROR` تبدیل می‌شود که هیچ اطلاعاتی به Client نمی‌دهد. سایر پاسخ‌ها از نوع `GraphQLError` با کد اختصاصی خودشان هستند:

```typescript
@@filename(src/graphql/errors)
import { Catch, type ValidationError } from '@nestjs/common';
import type { GqlExceptionFilter } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';

export function notFound(what: string): never {
  throw new GraphQLError(`${what} not found`, { extensions: { code: 'NOT_FOUND' } });
}

/** The validation pipe's errors: BAD_USER_INPUT, with every message, by field. */
export function badUserInput(errors: ValidationError[]): GraphQLError {
  const fields = Object.fromEntries(errors.map((error) => [error.property, Object.values(error.constraints ?? {})]));
  return new GraphQLError(Object.values(fields).flat().join('; '), {
    extensions: { code: 'BAD_USER_INPUT', fields },
  });
}

/** A GraphQLError is an answer the code chose: pass it on. Nest would log it as an unexpected error. */
@Catch(GraphQLError)
export class GraphQLErrorFilter implements GqlExceptionFilter {
  catch(error: GraphQLError) {
    return error;
  }
}
```

- **`badUserInput()`** جایگزین Exception پیش‌فرض `ValidationPipe` یعنی 400 می‌شود که Driver آن را به‌صورت `BAD_REQUEST` همراه با پیام‌ها در `extensions.originalError` گزارش می‌دهد.
- **`GraphQLErrorFilter`** یک [Exception Filter](/graphql/other-features#exception-filters) است. Nest هر خطایی را که `HttpException` نباشد به‌عنوان خطای غیرمنتظره همراه با Stack Trace آن Log می‌کند: بدون این Filter، هر `NOT_FOUND` نیز چنین خطایی محسوب می‌شد.

Service پست‌ها و نظرها را می‌خواند و می‌نویسد:

```typescript
@@filename(src/posts/posts.service)
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { isUUID } from 'class-validator';
import { and, desc, eq, isNotNull, lt, or, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { GraphQLError } from 'graphql';
import { PubSub } from 'graphql-subscriptions';
import { comments, posts, type CommentRow, type PostRow } from '../database/schema.js';
import { notFound } from '../graphql/errors.js';
import type { AddCommentInput, CreatePostInput, PostsArgs, UpdatePostInput } from './posts.inputs.js';
import { visibleTo } from './visibility.js';

export const PUB_SUB = Symbol('PUB_SUB');
// One topic per post: a comment wakes the subscribers of its own post only.
export const commentAddedTopic = (postId: string) => `commentAdded.${postId}`;

@Injectable()
export class PostsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    @Inject(PUB_SUB) private readonly pubSub: PubSub,
  ) {}

  /** Published posts, newest first, one page at a time. */
  async list({ first, after }: PostsArgs) {
    const cursor = after ? decodeCursor(after) : undefined;
    const rows = await this.db
      .select()
      .from(posts)
      .where(
        and(
          isNotNull(posts.publishedAt),
          // After the cursor: published earlier, or in the same millisecond with a smaller id.
          cursor &&
            or(
              lt(posts.publishedAt, cursor.publishedAt),
              and(eq(posts.publishedAt, cursor.publishedAt), lt(posts.id, cursor.id)),
            ),
        ),
      )
      .orderBy(desc(posts.publishedAt), desc(posts.id))
      // One more than a page: if it comes back, there's a next page.
      .limit(first + 1);
    const edges = rows.slice(0, first).map((node) => ({ node, cursor: encodeCursor(node) }));
    return { edges, pageInfo: { hasNextPage: rows.length > first, endCursor: edges.at(-1)?.cursor ?? null } };
  }

  /** The post, if the viewer may see it: someone else's draft is as missing as an unknown id. */
  async findVisible(id: string, viewerId: string | null): Promise<PostRow | null> {
    const [post] = await this.db
      .select()
      .from(posts)
      .where(and(eq(posts.id, id), visibleTo(viewerId)));
    return post ?? null;
  }

  async create(authorId: string, input: CreatePostInput): Promise<PostRow> {
    const [post] = await this.db
      .insert(posts)
      .values({ ...input, authorId })
      .returning();
    return post;
  }

  async update(authorId: string, { id, ...changes }: UpdatePostInput): Promise<PostRow> {
    // The author is part of the statement: no window between a check and the write.
    const [post] = await this.db
      .update(posts)
      .set({ ...changes, updatedAt: new Date() })
      .where(and(eq(posts.id, id), eq(posts.authorId, authorId)))
      .returning();
    return post ?? this.refuse(id, authorId);
  }

  async publish(authorId: string, id: string): Promise<PostRow> {
    // coalesce(): publishing a published post again keeps its date.
    const [post] = await this.db
      .update(posts)
      .set({ publishedAt: sql`coalesce(${posts.publishedAt}, now())` })
      .where(and(eq(posts.id, id), eq(posts.authorId, authorId)))
      .returning();
    return post ?? this.refuse(id, authorId);
  }

  async addComment(authorId: string, { postId, body }: AddCommentInput): Promise<CommentRow> {
    // Published posts only: to anyone, the author included, a draft takes no comments.
    if (!(await this.findVisible(postId, null))) {
      notFound('Post');
    }
    const [comment] = await this.db.insert(comments).values({ postId, authorId, body }).returning();
    await this.pubSub.publish(commentAddedTopic(postId), { commentAdded: comment });
    return comment;
  }

  /** Why a write matched nothing: someone else's post is FORBIDDEN, if the user may see it. */
  private async refuse(id: string, userId: string): Promise<never> {
    if (await this.findVisible(id, userId)) {
      throw new ForbiddenException('Only the author can change this post');
    }
    notFound('Post');
  }
}

// The cursor is the last post's publication time and id: opaque to clients,
// but client input all the same, checked before it reaches a query.
function encodeCursor(post: PostRow): string {
  return Buffer.from(`${post.publishedAt!.getTime()}:${post.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { publishedAt: Date; id: string } {
  const [, time, id] = /^(\d{1,15}):([0-9a-f-]{36})$/.exec(Buffer.from(cursor, 'base64url').toString()) ?? [];
  if (!time || !isUUID(id)) {
    throw new GraphQLError('Invalid cursor', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return { publishedAt: new Date(Number(time)), id };
}
```

- **فهرست با Cursor صفحه‌بندی می‌شود**: Cursor شامل زمان انتشار و شناسهٔ آخرین پست است. اگر زمان انتشار یکسان باشد، شناسه در مرتب‌سازی، Index و شرط، ترتیب را تعیین می‌کند. برخلاف Offset، وقتی کسی در حال خواندن صفحهٔ 1 است و پست جدیدی منتشر می‌شود، Cursor جابه‌جا نمی‌شود. با این حال، Cursor همچنان ورودی Client است و پیش از رسیدن به Query بررسی می‌شود.
- **هر عملیات نوشتن با یک دستور انجام می‌شود که شرط مربوط به نویسنده را در بند `WHERE` دارد.** وقتی هیچ ردیفی تطابق نداشته باشد، `refuse()` دلیل آن را پیدا می‌کند: پستی که کاربر می‌تواند ببیند اما متعلق به فرد دیگری است، `FORBIDDEN` است. هر چیز دیگری، از جمله پیش‌نویس کاربر دیگر، `NOT_FOUND` است؛ دقیقاً مانند شناسه‌ای که وجود ندارد.

Resolver، Queryها، Mutationها و Fieldهای `Post` را به Service نگاشت می‌کند (بخش‌های [Resolverها](/graphql/resolvers) و [Mutationها](/graphql/mutations) را ببینید):

```typescript
@@filename(src/posts/posts.resolver)
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { User } from '../users/user.model.js';
import { UsersLoader } from '../users/users.loader.js';
import { CommentsLoader } from './comments.loader.js';
import { Comment } from './comment.model.js';
import { Post, PostConnection } from './post.model.js';
import { CreatePostInput, FirstArgs, PostArgs, PostsArgs, UpdatePostInput } from './posts.inputs.js';
import { PostsService } from './posts.service.js';

// Anyone may read; a signed-in viewer also sees their own drafts.
@Authenticate({ optional: true })
@Resolver(() => Post)
export class PostsResolver {
  constructor(
    private readonly postsService: PostsService,
    private readonly usersLoader: UsersLoader,
    private readonly commentsLoader: CommentsLoader,
  ) {}

  @Query(() => PostConnection)
  posts(@Args() args: PostsArgs) {
    return this.postsService.list(args);
  }

  @Query(() => Post, { nullable: true })
  post(@Args() { id }: PostArgs, @CurrentUser('id') viewerId: string | null) {
    return this.postsService.findVisible(id, viewerId ?? null);
  }

  @ResolveField(() => User)
  author(@Parent() post: Post) {
    return this.usersLoader.load(post.authorId);
  }

  @ResolveField(() => [Comment])
  comments(@Parent() post: Post, @Args() { first }: FirstArgs) {
    return this.commentsLoader.load(post.id, first);
  }

  @Authenticate({ optional: false })
  @Mutation(() => Post)
  createPost(@CurrentUser('id') userId: string, @Args('input') input: CreatePostInput) {
    return this.postsService.create(userId, input);
  }

  @Authenticate({ optional: false })
  @Mutation(() => Post)
  updatePost(@CurrentUser('id') userId: string, @Args('input') input: UpdatePostInput) {
    return this.postsService.update(userId, input);
  }

  @Authenticate({ optional: false })
  @Mutation(() => Post)
  publishPost(@CurrentUser('id') userId: string, @Args() { id }: PostArgs) {
    return this.postsService.publish(userId, id);
  }
}
```

- **عملیات خواندن برای همه باز هستند.** Global Guard متعلق به `@nestjs/authentication` در هر Operation وجود کاربر را الزامی می‌داند، مگر اینکه خلاف آن مشخص شده باشد. با `optional`، خوانندگان ناشناس عبور می‌کنند و وقتی Request دارای Token معتبر باشد، `@CurrentUser()` همچنان کاربر را دریافت می‌کند تا نویسندگان پیش‌نویس‌های خود را ببینند. یک Operation با `@Public()` هیچ Authentication انجام نمی‌دهد و `@CurrentUser()` در آنجا همیشه `null` است.
- با تنظیم `optional` روی `false`، **ورود کاربر برای اجرای Mutationها دوباره الزامی می‌شود**. هنگام ادغام گزینه‌های متد و کلاس، گزینه‌های متد اولویت دارند.
- **`author` و `comments` به‌ترتیب از طریق `UsersLoader` و `CommentsLoader` بارگذاری می‌شوند** که در بخش بعدی آن‌ها را پیاده‌سازی می‌کنیم.

#### بارگذاری دسته‌ای Fieldهای تودرتو با DataLoader

یک Query برای 50 پست همراه با نویسندگانشان، Resolver مربوط به `author` را 50 بار اجرا می‌کند و اگر هر کدام Query اختصاصی خودش را بفرستد، Request در مجموع 51 Query ارسال می‌کند: مشکل N+1. [DataLoader](https://github.com/graphql/dataloader)، کتابخانهٔ کوچکی از پروژهٔ GraphQL، که این مستندات در جای دیگری آن را پوشش نمی‌دهد، کلیدهایی را که Resolverها در یک Tick درخواست می‌کنند جمع‌آوری می‌کند و آن‌ها را با یک بار فراخوانی یک Batch Function بارگذاری می‌کند. هر جدول Loader اختصاصی خودش را در پوشهٔ Feature مربوط به خود دارد: برای هر Field جدید، به‌جای افزودن متد به یک کلاس مشترک، آن را به Loader جدولی اضافه می‌کنید که داده‌های Field از آن خوانده می‌شود. کاربران بر اساس شناسه:

```typescript
@@filename(src/users/users.loader)
import { Injectable, Scope } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import DataLoader from 'dataloader';
import { getColumns, inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users } from '../database/schema.js';
import type { User } from './user.model.js';

const { passwordHash: _, ...columns } = getColumns(users);

/** Users by id, for one request. */
@Injectable({ scope: Scope.REQUEST })
export class UsersLoader {
  // Batching without a cache: a subscription is one request for as long as it runs,
  // and each of its events must see the rows as they are now.
  private readonly byId = new DataLoader<string, User | undefined>(
    async (ids) => {
      const rows = await this.db.select(columns).from(users).where(inArray(users.id, [...ids]));
      return ids.map((id) => rows.find((row) => row.id === id));
    },
    { cache: false },
  );

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  load(id: string): Promise<User | undefined> {
    return this.byId.load(id);
  }
}
```

- **Request-Scoped.** Nest برای هر Request یک Instance جدید می‌سازد (بخش [Injection Scopeها](/fundamentals/injection-scopes) را ببینید)، بنابراین دسته‌های یک Request هرگز با دسته‌های مربوط به بیننده‌ای دیگر مخلوط نمی‌شوند و داده‌های بارگذاری‌شده پس از پایان Request باقی نمی‌مانند. این Scope به بالا سرایت می‌کند: Resolverهایی که یک Loader را تزریق می‌کنند نیز Request-Scoped هستند. در GraphQL، یک Request برابر یک Operation است و یک Subscription تا زمانی که در حال اجراست، یک Request محسوب می‌شود، صرف‌نظر از اینکه Socket آن چه چیزهای دیگری را جابه‌جا می‌کند.
- **بدون Cache.** با فعال بودن Cache در DataLoader، رویدادهای بعدی Subscription همان ردیف‌هایی را دریافت می‌کردند که رویداد اول بارگذاری کرده بود: نظری که پس از انتشار یک پست جدید توسط نویسنده می‌رسید، همچنان پست‌های نویسنده را مانند قبل فهرست می‌کرد.

نخستین نظرهای هر پست: `row_number()` نظرهای هر پست را جداگانه شماره‌گذاری می‌کند، در حالی که `LIMIT` همهٔ آن‌ها را با هم می‌شمرد، و هر مقدار `first`، DataLoader اختصاصی خودش را می‌گیرد، زیرا Query را تغییر می‌دهد:

```typescript
@@filename(src/posts/comments.loader)
import { Injectable, Scope } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import DataLoader from 'dataloader';
import { getColumns, inArray, lte, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { comments, type CommentRow } from '../database/schema.js';

/** The first comments of each post, oldest first, for one request. */
@Injectable({ scope: Scope.REQUEST })
export class CommentsLoader {
  // One DataLoader per `first`.
  private readonly byFirst = new Map<number, DataLoader<string, CommentRow[]>>();

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  load(postId: string, first: number): Promise<CommentRow[]> {
    let loader = this.byFirst.get(first);
    if (!loader) {
      // No cache, as in UsersLoader.
      loader = new DataLoader((postIds) => this.firstOfEach([...postIds], first), { cache: false });
      this.byFirst.set(first, loader);
    }
    return loader.load(postId);
  }

  private async firstOfEach(postIds: string[], first: number): Promise<CommentRow[][]> {
    const ranked = this.db
      .select({
        ...getColumns(comments),
        rank: sql<number>`row_number() over (partition by ${comments.postId} order by ${comments.createdAt}, ${comments.id})`.as('rank'),
      })
      .from(comments)
      .where(inArray(comments.postId, postIds))
      .as('ranked');
    const rows = await this.db.select().from(ranked).where(lte(ranked.rank, first)).orderBy(ranked.rank);
    return postIds.map((id) => rows.filter((row) => row.postId === id));
  }
}
```

جدیدترین پست‌های هر نویسنده که بیننده مجاز به دیدن آن‌هاست. هر Request یک بیننده دارد، بنابراین کلید شامل آن نمی‌شود؛ یک Singleton نخستین بیننده‌ای را که دیده نگه می‌داشت:

```typescript
@@filename(src/posts/posts.loader)
import { Injectable, Scope } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import DataLoader from 'dataloader';
import { and, getColumns, inArray, lte, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { posts, type PostRow } from '../database/schema.js';
import { visibleTo } from './visibility.js';

/** The latest posts of each author that the viewer may see, for one request. */
@Injectable({ scope: Scope.REQUEST })
export class PostsLoader {
  // One DataLoader per `first`; a request has one viewer.
  private readonly byFirst = new Map<number, DataLoader<string, PostRow[]>>();

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  load(authorId: string, first: number, viewerId: string | null): Promise<PostRow[]> {
    let loader = this.byFirst.get(first);
    if (!loader) {
      // No cache, as in UsersLoader.
      loader = new DataLoader((authorIds) => this.latestOfEach([...authorIds], first, viewerId), { cache: false });
      this.byFirst.set(first, loader);
    }
    return loader.load(authorId);
  }

  private async latestOfEach(authorIds: string[], first: number, viewerId: string | null): Promise<PostRow[][]> {
    const ranked = this.db
      .select({
        ...getColumns(posts),
        rank: sql<number>`row_number() over (partition by ${posts.authorId} order by ${posts.publishedAt} desc nulls first, ${posts.id} desc)`.as('rank'),
      })
      .from(posts)
      .where(and(inArray(posts.authorId, authorIds), visibleTo(viewerId)))
      .as('ranked');
    const rows = await this.db.select().from(ranked).where(lte(ranked.rank, first)).orderBy(ranked.rank);
    return authorIds.map((id) => rows.filter((row) => row.authorId === id));
  }
}
```

`User.posts` پست‌ها را می‌خواند، بنابراین Resolver آن در پوشهٔ پست‌ها قرار دارد: `PostsModule` برای `UsersLoader`، `UsersModule` را Import می‌کند و عکس این اتفاق نمی‌افتد. به این ترتیب، دو Module یکدیگر را به‌صورت متقابل Import نمی‌کنند:

```typescript
@@filename(src/posts/user-posts.resolver)
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Args, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { User } from '../users/user.model.js';
import { Post } from './post.model.js';
import { FirstArgs } from './posts.inputs.js';
import { PostsLoader } from './posts.loader.js';

// A field of User, resolved here, in the posts feature: PostsModule imports UsersModule, never the reverse.
@Authenticate({ optional: true })
@Resolver(() => User)
export class UserPostsResolver {
  constructor(private readonly postsLoader: PostsLoader) {}

  @ResolveField(() => [Post])
  posts(@Parent() user: User, @Args() { first }: FirstArgs, @CurrentUser('id') viewerId: string | null) {
    return this.postsLoader.load(user.id, first, viewerId ?? null);
  }
}
```

User Resolver دارای `me` و `email` است:

```typescript
@@filename(src/users/users.resolver)
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { User } from './user.model.js';

@Authenticate({ optional: true })
@Resolver(() => User)
export class UsersResolver {
  @Authenticate({ optional: false })
  @Query(() => User)
  me(@CurrentUser() user: User) {
    return user;
  }

  // Only the user themselves sees their address; anyone else gets null.
  @ResolveField(() => String, { nullable: true })
  email(@Parent() user: User, @CurrentUser('id') viewerId: string | null) {
    return user.id === viewerId ? user.email : null;
  }
}
```

`email` یک Field Resolver است، نه یک [Field Middleware](/graphql/field-middleware): Middleware فقط Context را دارد که `req.user` آن در `graphql-ws` متعلق به آخرین Operation احراز هویت‌شدهٔ Socket است (بخش [GraphQL و WebSocketها](/security/authentication#graphql-و-websocketها) را ببینید)، اما `@CurrentUser()` متعلق به همین Operation است.

#### ورود کاربران با Mutationها

ثبت‌نام، ورود و تازه‌سازی Token مانند [آموزش 1](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) کار می‌کنند: یک Access Token با عمر 15 دقیقه و یک Refresh Token که با هر بار استفاده Rotate می‌شود. در اینجا آن‌ها Mutation هستند و سه فایل با آموزش 1 تفاوت دارند: کاربران نام دارند، User Type همان GraphQL Model است و Realm متعلق به وبلاگ است. Users Repository تنها کدی است که Hashهای رمز عبور را می‌بیند:

```typescript
@@filename(src/users/users.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users } from '../database/schema.js';
import type { User } from './user.model.js';

const columns = { id: users.id, email: users.email, name: users.name, createdAt: users.createdAt };

/** Only `User` objects leave this class: password hashes stay inside. */
@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** The new user, or `null` when the email is taken. */
  async create(email: string, name: string, passwordHash: string): Promise<User | null> {
    // One statement: two sign-ups with the same email can't both succeed.
    const [user] = await this.db
      .insert(users)
      .values({ email: normalize(email), name, passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning(columns);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db.select(columns).from(users).where(eq(users.id, id));
    return user ?? null;
  }

  /** For password sign-in only. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, normalize(email)));
    if (!row) {
      return null;
    }
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }
}

export const normalize = (email: string) => email.trim().normalize('NFC').toLowerCase();
```

Users Module آن را در اختیار کد Authentication و `UsersLoader` را در اختیار بخش پست‌ها قرار می‌دهد:

```typescript
@@filename(src/users/users.module)
import { Module } from '@nestjs/common';
import { UsersLoader } from './users.loader.js';
import { UsersRepository } from './users.repository.js';
import { UsersResolver } from './users.resolver.js';

@Module({
  providers: [UsersRepository, UsersLoader, UsersResolver],
  exports: [UsersRepository, UsersLoader],
})
export class UsersModule {}
```

`PasswordHasher` رمزهای عبور را با scrypt، Hash می‌کند. وقتی چنین حسابی وجود نداشته باشد، `verify()` یک Hash ساختگی را بررسی می‌کند تا زمان پاسخ آشکار نکند کدام ایمیل‌ها ثبت شده‌اند:

```typescript
@@filename(src/auth/credentials.service)
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { GraphQLError } from 'graphql';
import type { User } from '../users/user.model.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(email: string, name: string, password: string): Promise<User> {
    const user = await this.usersRepository.create(email, name, await this.passwordHasher.hash(password));
    if (!user) {
      throw new GraphQLError('Email already registered', { extensions: { code: 'EMAIL_TAKEN' } });
    }
    return user;
  }

  /** The user, or `null` when the email or the password is wrong. */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(email);
    // With no account, verify() checks a dummy hash, so the response
    // time doesn't reveal which emails are registered.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    return valid && found ? found.user : null;
  }
}
```

`JwtBearerProvider` Header `Authorization` را می‌خواند، امضا، انقضا، Issuer و Audience را در Token بررسی می‌کند و Claimهای آن را به `validate()` ارسال می‌کند:

```typescript
@@filename(src/auth/jwt-auth.provider)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { User } from '../users/user.model.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    // The key, issuer and audience come from the `accessToken` options.
    super({ realm: 'blog' });
    registry.registerProvider(this);
  }

  // Called once the signature, `exp`, `iss` and `aud` checked out.
  // Returning null (the user was deleted) rejects the token.
  validate({ sub }: JwtClaims) {
    return sub ? this.usersRepository.findById(sub) : null;
  }
}
```

دو فایل از آموزش 1 گرفته شده‌اند. `src/auth/drizzle-refresh-token.store.ts` را عیناً از [ذخیرهٔ Refresh Tokenها](/tutorials/rest-api-jwt-authentication#ذخیرهٔ-refresh-tokenها) بردارید: این فایل Refresh Tokenها را در PostgreSQL نگه می‌دارد و `UPDATE` شرطی آن باعث می‌شود از میان دو درخواست تازه‌سازی با یک Token یکسان، دقیقاً یکی برنده شود. `src/auth/auth-types.ts` را از [کاربران](/tutorials/rest-api-jwt-authentication#کاربران) بردارید، با این تفاوت که `User` به‌جای `../users/user.js` از `../users/user.model.js` Import شود تا `@CurrentUser('id')` تنها کلیدهای `User` را بپذیرد.

ورودی‌های Mutationها و آنچه برمی‌گردانند:

```typescript
@@filename(src/auth/auth.inputs)
import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, Length, MaxLength } from 'class-validator';

@InputType()
export class SignUpInput {
  @Field()
  @IsEmail()
  email: string;

  @Field()
  @Length(1, 100)
  name: string;

  @Field()
  @Length(12, 128)
  password: string;
}

@InputType()
export class SignInInput {
  @Field()
  @IsEmail()
  email: string;

  // No minimum here: a password set under an older rule still signs in.
  @Field()
  @MaxLength(128)
  password: string;
}

@InputType()
export class RefreshTokenInput {
  @Field()
  @IsNotEmpty()
  refreshToken: string;
}

@ObjectType()
export class AuthPayload {
  @Field()
  accessToken: string;

  @Field()
  refreshToken: string;

  @Field(() => Int, { description: "The access token's lifetime, in seconds." })
  expiresIn: number;
}
```

Resolver، Tokenها را با `TokenService` صادر می‌کند. استفادهٔ مجدد از یک Refresh Token به معنای آن است که دو طرف آن را در اختیار دارند، بنابراین `TokenService` خانوادهٔ آن را لغو می‌کند و یک `AuthenticationError` پرتاب می‌کند که Client آن را به‌صورت `UNAUTHENTICATED` دریافت می‌کند (بخش [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) را ببینید):

```typescript
@@filename(src/auth/auth.resolver)
import { Logger, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { SkipThrottle, Throttle, hours, minutes } from '@nestjs/throttler';
import { AuthPayload, RefreshTokenInput, SignInInput, SignUpInput } from './auth.inputs.js';
import { CredentialsService } from './credentials.service.js';
import { GqlThrottlerGuard } from './gql-throttler.guard.js';

@Public()
@UseGuards(GqlThrottlerGuard)
@Resolver()
export class AuthResolver {
  private readonly logger = new Logger(AuthResolver.name);

  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly tokenService: TokenService,
  ) {}

  @SkipThrottle({ account: true })
  @Throttle({ default: { limit: 10, ttl: hours(1) } })
  @Mutation(() => AuthPayload)
  async signUp(@Args('input') { email, name, password }: SignUpInput) {
    const user = await this.credentialsService.register(email, name, password);
    return this.tokenService.issue(user.id, { method: 'password', claims: { amr: ['pwd'] } });
  }

  @Throttle({
    default: { limit: 30, ttl: minutes(15) },
    account: { limit: 5, ttl: minutes(15) },
  })
  @Mutation(() => AuthPayload)
  async signIn(@Args('input') { email, password }: SignInInput) {
    const user = await this.credentialsService.verify(email, password);
    if (!user) {
      this.logger.warn('Sign-in failed', { email });
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokenService.issue(user.id, { method: 'password', claims: { amr: ['pwd'] } });
  }

  // An unknown, expired or reused refresh token is UNAUTHENTICATED; reuse revokes the family.
  @Mutation(() => AuthPayload)
  refreshToken(@Args('input') { refreshToken }: RefreshTokenInput) {
    return this.tokenService.refresh(refreshToken);
  }
}
```

Auth Module:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthResolver } from './auth.resolver.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleRefreshTokenStore } from './drizzle-refresh-token.store.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [UsersModule],
  providers: [AuthResolver, JwtAuth, CredentialsService, DrizzleRefreshTokenStore],
})
export class AuthModule {}
```

##### اعمال Rate Limit برای ورود

محدودیت‌ها همان محدودیت‌های [آموزش 1](/tutorials/rest-api-jwt-authentication#rate-limit-sign-in) هستند. `GqlThrottlerGuard` در `src/auth/gql-throttler.guard.ts` همان Guard بخش [GraphQL](/security/rate-limiting#graphql) است که تنها روی `AuthResolver` اعمال می‌شود، زیرا با `fieldResolverEnhancers` یک Global Guard هر بار Resolve شدن یک Field را شمارش می‌کرد. این Guard همچنین `throwThrottlingException()` را بازنویسی می‌کند تا یک `GraphQLError` با کد `TOO_MANY_REQUESTS` و `retryAfter` یعنی ثانیه‌های باقی‌مانده تا رفع مسدودیت (`timeToBlockExpire`) پرتاب کند: یک 429 به‌صورت `INTERNAL_SERVER_ERROR` به Client می‌رسید. بخش اختصاصی این برنامه، Tracker `account` است که `AppModule` آن را پیکربندی می‌کند و ایمیل را به‌جای بدنهٔ Request از آرگومان‌های Mutation می‌خواند و با `normalize()` در Users Repository یکسان‌سازی می‌کند. همین فایل آن را Export می‌کند:

```typescript
@@filename(src/auth/gql-throttler.guard)
// ...

/** The address the mutation's `input` names, normalized as the users table stores it, or `''`. */
export function accountEmail(context: ExecutionContext): string {
  const email = GqlExecutionContext.create(context).getArgs<{ input?: { email?: unknown } }>().input?.email;
  return typeof email === 'string' ? normalize(email) : '';
}
```

#### پیکربندی GraphQL Module

گزینه‌های GraphQL Module از یک کلاس می‌آیند که Nest آن را با وابستگی‌هایش می‌سازد (بخش [پیکربندی Async](/graphql/quick-start#async-configuration) را ببینید):

```typescript
@@filename(src/graphql/graphql.config)
import type { IncomingMessage } from 'node:http';
import type { ApolloDriverConfig } from '@nestjs/apollo';
import { Injectable } from '@nestjs/common';
import { WsAuthenticator } from '@nestjs/authentication';
import type { GqlOptionsFactory } from '@nestjs/graphql';
import { GraphQLError, getOperationAST, parse } from 'graphql';
import type { Context, SubscribePayload } from 'graphql-ws';
import type { Extra } from 'graphql-ws/use/ws';

type SocketContext = Context<Record<string, unknown> | undefined, Extra>;

@Injectable()
export class GraphqlConfig implements GqlOptionsFactory<ApolloDriverConfig> {
  constructor(private readonly wsAuthenticator: WsAuthenticator) {}

  createGqlOptions(): ApolloDriverConfig {
    const production = process.env.NODE_ENV === 'production';
    return {
      autoSchemaFile: true,
      sortSchema: true,
      subscriptions: {
        'graphql-ws': {
          onConnect: (context) => this.authenticateSocket(context as SocketContext),
          onSubscribe: (_context, _id, payload) => this.checkSocketOperation(payload),
        },
      },
      // Called for every operation. Over graphql-ws, the socket's upgrade request stands in for `req`.
      context: ({ req, res, extra }: { req?: IncomingMessage; res?: unknown; extra?: Extra }) => ({
        req: req ?? extra?.request,
        res,
      }),
      fieldResolverEnhancers: ['guards', 'interceptors', 'filters'],
      formatError: (error) =>
        // In production, an error nobody threw on purpose tells the client nothing.
        production && error.extensions?.code === 'INTERNAL_SERVER_ERROR'
          ? { message: 'Internal server error', path: error.path, extensions: { code: 'INTERNAL_SERVER_ERROR' } }
          : error,
    };
  }

  /** Runs once per socket: `false` closes it with 4403 Forbidden. */
  private async authenticateSocket({ connectionParams, extra }: SocketContext) {
    // Browsers can't set headers on a WebSocket: the token comes in connectionParams,
    // and goes on the upgrade request, where the guard reads it for every operation.
    if (typeof connectionParams?.authorization === 'string') {
      extra.request.headers.authorization = connectionParams.authorization;
    }
    const result = await this.wsAuthenticator.authenticateConnection(extra.socket, extra.request, { required: false });
    return result !== null;
  }

  /**
   * graphql-ws runs operations outside Apollo Server, whose plugins don't apply to them.
   * The socket serves subscriptions only; queries and mutations go over HTTP.
   */
  private checkSocketOperation({ query, operationName }: SubscribePayload) {
    let document;
    try {
      document = parse(query);
    } catch (error) {
      return [error as GraphQLError];
    }
    if (getOperationAST(document, operationName)?.operation !== 'subscription') {
      return [new GraphQLError('Only subscriptions are served over WebSocket: send queries and mutations over HTTP')];
    }
    return undefined;
  }
}
```

- **`context` یک Function است**، همان‌طور که بخش [GraphQL و WebSocketها](/security/authentication#graphql-و-websocketها) ایجاب می‌کند: Guard، Headerهای `req` موجود در Context را می‌خواند.
- **`fieldResolverEnhancers`** باعث می‌شود Nest، Guardها، Interceptorها و Filterها را روی Field Resolverها نیز اجرا کند (بخش [اجرای Enhancerها در سطح Field Resolver](/graphql/other-features#execute-enhancers-at-the-field-resolver-level) را ببینید). Guard، `@CurrentUser()` را به آن‌ها می‌دهد. Filterها خطاهایی را که این Resolverها پرتاب می‌کنند Log می‌کنند: بدون آن‌ها، یک خطا در `Post.author` بدون حتی یک خط در Logها به Client می‌رسد.
- **`formatError` خطاهای غیرمنتظره را در محیط Production پنهان می‌کند.** Apollo Server در آنجا Stack Trace را حذف می‌کند، اما پیام را نگه می‌دارد، مانند یک خطای پایگاه‌داده که نام Host را ذکر می‌کند.
- **Socket یک بار، هنگام باز شدن، احراز هویت می‌شود.** مرورگر نمی‌تواند روی WebSocket، Header تنظیم کند، بنابراین Clientها Token را در `connectionParams` می‌فرستند. `authenticateSocket()` آن را در Upgrade Request قرار می‌دهد و با `WsAuthenticator` بررسی می‌کند که Providerهای Guard را اجرا می‌کند. مقدار `false`، Socket را پیش از هر Operation با کد 4403 می‌بندد.
- **Socket فقط Subscriptionها را ارائه می‌دهد.** `graphql-ws` آنچه را دریافت می‌کند خودش و خارج از Apollo Server اجرا می‌کند، بنابراین Pluginهای Apollo Server هرگز آن را نمی‌بینند. اجرای Query یا Mutation هم برای این کتابخانه به‌اندازهٔ اجرای Subscription ساده است. Apollo Driver از `@nestjs/apollo` نسخهٔ 14.2.2 به بعد تنظیم `introspection` را روی Socket نیز اعمال می‌کند؛ پیش از آن، یک Introspection Query حتی در محیط Production از طریق Socket، Schema را دریافت می‌کرد. `checkSocketOperation()` هر چیزی جز Subscriptionها را رد می‌کند، بنابراین تنها راه ارسال یک Query یا Mutation، HTTP همراه با بررسی‌های Apollo Server است.

#### ارسال نظرهای جدید با Subscriptionها

دو Resolver نظرها را مدیریت می‌کنند: یکی برای Field `author`، که `UsersLoader` را تزریق می‌کند، و یکی برای Mutation `addComment` و Subscription `commentAdded` (بخش [Subscriptionها](/graphql/subscriptions) را ببینید). Nest ایجاب می‌کند Resolver دارای `@Subscription()` یک Singleton باشد، بنابراین نمی‌تواند یک Provider از نوع Request-Scoped را تزریق کند:

```typescript
@@filename(src/posts/comments.resolver)
import { Inject } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Args, Mutation, Parent, ResolveField, Resolver, Subscription } from '@nestjs/graphql';
import { PubSub } from 'graphql-subscriptions';
import { notFound } from '../graphql/errors.js';
import { User } from '../users/user.model.js';
import { UsersLoader } from '../users/users.loader.js';
import { Comment } from './comment.model.js';
import { AddCommentInput, CommentAddedArgs } from './posts.inputs.js';
import { PostsService, PUB_SUB, commentAddedTopic } from './posts.service.js';

// Request-scoped, since it injects UsersLoader.
@Authenticate({ optional: true })
@Resolver(() => Comment)
export class CommentAuthorResolver {
  constructor(private readonly usersLoader: UsersLoader) {}

  @ResolveField(() => User)
  author(@Parent() comment: Comment) {
    return this.usersLoader.load(comment.authorId);
  }
}

// A singleton: Nest requires one for a resolver with a @Subscription().
@Resolver(() => Comment)
export class CommentsResolver {
  constructor(
    private readonly postsService: PostsService,
    @Inject(PUB_SUB) private readonly pubSub: PubSub,
  ) {}

  @Mutation(() => Comment)
  addComment(@CurrentUser('id') userId: string, @Args('input') input: AddCommentInput) {
    return this.postsService.addComment(userId, input);
  }

  @Subscription(() => Comment)
  async commentAdded(@Args() { postId }: CommentAddedArgs, @CurrentUser('id') userId: string) {
    // Subscribing to someone else's draft is the same as to a post that doesn't exist.
    if (!(await this.postsService.findVisible(postId, userId))) {
      notFound('Post');
    }
    // One topic per post: a comment wakes only the subscribers of its own post.
    return this.pubSub.asyncIterableIterator(commentAddedTopic(postId));
  }
}
```

- **Authentication در سطح هر Operation.** Guard برای Subscription با همان Token زمان باز شدن Socket اجرا می‌شود.
- **پیش‌نویس فرد دیگر `NOT_FOUND` است.** پیش‌نویس‌ها نظری نمی‌پذیرند، اما هر پاسخ دیگری به Client می‌گوید که آن پیش‌نویس وجود دارد.
- **یک Topic به ازای هر پست**، به‌جای یک Topic واحد و گزینهٔ [`filter`](/graphql/subscriptions#filtering-subscriptions) که با هر نظر برای همهٔ Subscriberهای همهٔ پست‌ها اجرا می‌شد.

Posts Module چهار Resolver، Service، دو Loader و `PubSub` را فراهم می‌کند:

```typescript
@@filename(src/posts/posts.module)
import { Module } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { UsersModule } from '../users/users.module.js';
import { CommentAuthorResolver, CommentsResolver } from './comments.resolver.js';
import { CommentsLoader } from './comments.loader.js';
import { PostsLoader } from './posts.loader.js';
import { PostsResolver } from './posts.resolver.js';
import { PostsService, PUB_SUB } from './posts.service.js';
import { UserPostsResolver } from './user-posts.resolver.js';

@Module({
  // For UsersLoader. UsersModule imports nothing of the posts feature.
  imports: [UsersModule],
  providers: [
    PostsResolver,
    CommentsResolver,
    CommentAuthorResolver,
    UserPostsResolver,
    PostsService,
    PostsLoader,
    CommentsLoader,
    // In memory, in this process: see the production checklist.
    { provide: PUB_SUB, useValue: new PubSub() },
  ],
  exports: [PostsLoader, CommentsLoader],
})
export class PostsModule {}
```

#### یکپارچه‌سازی اجزای برنامه

Root Module پیکربندی، پایگاه‌داده، Authentication، GraphQL و Rate Limitها را ثبت می‌کند. Pipe و Filter را هم که روی هر Operation اعمال می‌شوند ثبت می‌کند:

```typescript
@@filename(src/app.module)
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { GraphQLModule } from '@nestjs/graphql';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AuthModule } from './auth/auth.module.js';
import { accountEmail } from './auth/gql-throttler.guard.js';
import { envSchema, type Env } from './config.js';
import { badUserInput, GraphQLErrorFilter } from './graphql/errors.js';
import { GraphqlConfig } from './graphql/graphql.config.js';
import { PostsModule } from './posts/posts.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'blog-api',
    }),
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          issuer: 'blog-api',
          audience: 'blog-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      useClass: GraphqlConfig,
    }),
    ThrottlerModule.forRoot([
      // Per IP address, on the mutations that sign users in.
      { name: 'default', ttl: minutes(1), limit: 100 },
      // Per email and IP address, wherever the mutation's input names an account.
      {
        name: 'account',
        ttl: minutes(15),
        limit: 5,
        skipIf: (context) => !accountEmail(context),
        getTracker: (req, context) => `${accountEmail(context)}|${normalizeIp(req.ip)}`,
      },
    ]),
    UsersModule,
    AuthModule,
    PostsModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ transform: true, exceptionFactory: badUserInput }) },
    { provide: APP_FILTER, useClass: GraphQLErrorFilter },
  ],
})
export class AppModule {}
```

- **`ObserveModule` در `imports` اول می‌آید**، همانند [شروع سریع SDK](/observability/sdk#quick-start): Moduleها به ترتیب معکوس متوقف می‌شوند، بنابراین آخرین موردی است که متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [توقف](/observability/sdk#shutdown) را ببینید). `createObserveModule()` آن را همراه با `ObserveInstrument` برمی‌گرداند که `main.ts` به Nest ارسال می‌کند.
- **تا زمانی که پروژه را متصل نکنید، جفت کلید خالی است.** بدون آن، SDK چیزی ارسال نمی‌کند و هنگام راه‌اندازی این موضوع را اعلام می‌کند. دستور `npx @nestjs/observe link` مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` می‌نویسد و `--env-file .env` را به Script `start` اضافه می‌کند تا پیش از Import شدن `AppModule` و زمانی که SDK آن‌ها را می‌خواند در محیط موجود باشند (بخش [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) را ببینید).
- **`transform: true`** هر آرگومان را به یک Instance از کلاس مربوط به آن تبدیل می‌کند. این کار برای class-validator ضروری است. Pipe و Filter جزو Providerهای `AppModule` هستند، بنابراین Testها نیز آن‌ها را دریافت می‌کنند.

`main.ts` برنامه را روی Node Adapter می‌سازد و گزینه‌ها را که شامل `instrument` هم می‌شوند، به‌عنوان آرگومان سوم می‌فرستد:

```typescript
@@filename(src/main)
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';

const production = process.env.NODE_ENV === 'production';
const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  logger: new ConsoleLogger({
    // One JSON object per line in production; readable text in development.
    json: production,
    // Masks these properties wherever they appear in a logged object.
    redact: ['password', 'authorization', 'accessToken', 'refreshToken'],
  }),
});
app.useSecurityHeaders({
  // GraphiQL, served outside production only, loads its scripts from unpkg.com.
  contentSecurityPolicy: production
    ? true
    : { directives: { scriptSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'] } },
});
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });

await app.listen(config.get('PORT', { infer: true }));
```

Logها در محیط Production به‌صورت JSON هستند و رمزهای عبور و Tokenها پوشانده می‌شوند (بخش [ثبت Log با قالب JSON](/application/logger#json-logging) را ببینید). سیاست امنیتی خارج از محیط Production برای GraphiQL، که Scriptهای خود را از `unpkg.com` بارگذاری می‌کند، آسان‌گیرانه‌تر تنظیم شده است (بخش [Swagger UI و GraphQL IDEها](/security/helmet#swagger-ui-and-graphql-ides) را ببینید). CORS تنها `CORS_ORIGINS` را مجاز می‌داند (بخش [Originهای مجاز پیش‌فرض](/security/cors#originهای-مجاز-پیشفرض) را ببینید).

#### Seed کردن پایگاه‌داده

یک Script دو کاربر، دوازده پست منتشرشده، یک پیش‌نویس برای هر کاربر و چند نظر در وبلاگ ایجاد می‌کند:

```typescript
@@filename(src/database/seed)
import { PasswordHasher } from '@nestjs/authentication';
import { drizzle } from 'drizzle-orm/node-postgres';
import { envSchema } from '../config.js';
import { comments, posts, users } from './schema.js';

// Development data: empties the tables, then adds two users, their posts and comments.
const { NODE_ENV, DATABASE_URL } = envSchema.parse(process.env);
if (NODE_ENV === 'production') {
  throw new Error('Refusing to seed a production database');
}
const db = drizzle(DATABASE_URL);
const passwordHash = await new PasswordHasher().hash('correct horse battery');
await db.execute('TRUNCATE users, posts, comments, refresh_tokens');

const [ada, bob] = await db
  .insert(users)
  .values([
    { email: 'ada@example.com', name: 'Ada', passwordHash },
    { email: 'bob@example.com', name: 'Bob', passwordHash },
  ])
  .returning();
// Twelve published posts, an hour apart, by Ada and Bob in turn, and a draft each.
const published = await db
  .insert(posts)
  .values(
    Array.from({ length: 12 }, (_, i) => ({
      authorId: [ada, bob][i % 2].id,
      title: `Post ${i + 1}`,
      body: `The body of post ${i + 1}.`,
      publishedAt: new Date(Date.now() - (12 - i) * 3_600_000),
    })),
  )
  .returning();
await db.insert(posts).values([
  { authorId: ada.id, title: "Ada's draft", body: 'Not ready yet.' },
  { authorId: bob.id, title: "Bob's draft", body: 'Not ready either.' },
]);
// A comment on each post, by the other user.
await db
  .insert(comments)
  .values(published.map((post) => ({ postId: post.id, authorId: post.authorId === ada.id ? bob.id : ada.id, body: `About ${post.title}` })));

console.log(`Seeded 2 users, ${published.length} published posts and 2 drafts`);
await db.$client.end();
```

یک Script به `package.json` اضافه کنید:

```json
"db:seed": "node --env-file-if-exists=.env dist/database/seed.js"
```

برنامه را Build و Seed کنید:

```bash
$ npm run build
$ npm run db:seed
...
Seeded 2 users, 12 published posts and 2 drafts
```

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start
```

در محیط توسعه، GraphiQL در `http://localhost:3000/graphql` یعنی همان URL خود API در دسترس است: برای اجرای Operationها به‌عنوان یک کاربر، یک Header `Authorization` در ویرایشگر Headerهای آن اضافه کنید. با curl به‌عنوان Ada و Bob وارد شوید و Access Tokenهای آن‌ها را نگه دارید:

```bash
$ curl localhost:3000/graphql --json '{"query":"mutation ($input: SignInInput!) { signIn(input: $input) { accessToken refreshToken expiresIn } }","variables":{"input":{"email":"ada@example.com","password":"correct horse battery"}}}'
{"data":{"signIn":{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"I-NorWBT--e6Jkit...","expiresIn":900}}}
$ ADA=eyJhbGciOiJIUzI1NiIs...
$ BOB=eyJhbGciOiJIUzI1NiIs... # the same, with bob@example.com
```

صفحهٔ اول پست‌های منتشرشده، سپس صفحهٔ بعدی که پس از `endCursor` شروع می‌شود:

```bash
$ curl localhost:3000/graphql --json '{"query":"{ posts(first: 2) { edges { node { title author { name email } comments(first: 1) { body } } } pageInfo { hasNextPage endCursor } } }"}'
{"data":{"posts":{"edges":[{"node":{"title":"Post 12","author":{"name":"Bob","email":null},"comments":[{"body":"About Post 12"}]}},...],"pageInfo":{"hasNextPage":true,"endCursor":"MTc5NTY3Njg0NzQzMTo3NTYwM2RiNC0xZjJlLTQ1MDYtOTVjNy0wNzM3MmY0NjdiMzc"}}}}
$ curl localhost:3000/graphql --json '{"query":"query ($after: String) { posts(first: 2, after: $after) { edges { node { title } } } }","variables":{"after":"MTc5NTY3Njg0NzQzMTo3NTYwM2RiNC0xZjJlLTQ1MDYtOTVjNy0wNzM3MmY0NjdiMzc"}}'
{"data":{"posts":{"edges":[{"node":{"title":"Post 10"}},{"node":{"title":"Post 9"}}]}}}
```

فهرست خود Ada با پیش‌نویس او شروع می‌شود. Bob برای آن `null` می‌گیرد، همانند شناسه‌ای که وجود ندارد:

```bash
$ curl localhost:3000/graphql -H "Authorization: Bearer $ADA" --json '{"query":"{ me { posts(first: 2) { id title publishedAt } } }"}'
{"data":{"me":{"posts":[{"id":"5761230b-00cd-4fbd-aedc-7a751770daa9","title":"Ada's draft","publishedAt":null},{"id":"75603db4-1f2e-4506-95c7-07372f467b37","title":"Post 11",...}]}}}
$ curl localhost:3000/graphql -H "Authorization: Bearer $BOB" --json '{"query":"query ($id: ID!) { post(id: $id) { title } }","variables":{"id":"5761230b-00cd-4fbd-aedc-7a751770daa9"}}'
{"data":{"post":null}}
```

خطاها دارای کد هستند: Bob نمی‌تواند پست Ada را تغییر دهد و عنوان نمی‌تواند `null` باشد. در محیط توسعه، `extensions` دارای Stack Trace نیز هست:

```bash
$ curl localhost:3000/graphql -H "Authorization: Bearer $BOB" --json '{"query":"mutation ($id: ID!) { updatePost(input: { id: $id, title: \"Mine now\" }) { title } }","variables":{"id":"75603db4-1f2e-4506-95c7-07372f467b37"}}'
{"errors":[{"message":"Only the author can change this post",...,"extensions":{"code":"FORBIDDEN",...}}],"data":null}
$ curl localhost:3000/graphql -H "Authorization: Bearer $ADA" --json '{"query":"mutation ($id: ID!) { updatePost(input: { id: $id, title: null }) { title } }","variables":{"id":"75603db4-1f2e-4506-95c7-07372f467b37"}}'
{"errors":[{"message":"title must be longer than or equal to 1 characters; title must be a string",...,"extensions":{"code":"BAD_USER_INPUT","fields":{"title":[...]},...}}],"data":null}
```

یک Script کوتاه با Token ورودی شما، نظرهای یک پست را رصد می‌کند:

```typescript
@@filename(scripts/watch-comments)
// Prints the comments added to a post as they arrive: node scripts/watch-comments.ts <postId> <accessToken>
import { createClient } from 'graphql-ws';

const [postId, accessToken] = process.argv.slice(2);
const client = createClient({
  url: process.env.WS_URL ?? 'ws://localhost:3000/graphql',
  // Sent once, when the socket opens. Node.js 22 has a WebSocket client built in, as browsers do.
  connectionParams: { authorization: `Bearer ${accessToken}` },
  retryAttempts: 0,
});

try {
  const comments = client.iterate({
    query: 'subscription ($postId: ID!) { commentAdded(postId: $postId) { body author { name } } }',
    variables: { postId },
  });
  for await (const result of comments) {
    console.log(JSON.stringify(result));
  }
} catch (error) {
  // The server closed the socket: 4403 when it refused the token.
  const { code, reason } = error as CloseEvent;
  console.error(`Closed: ${code} ${reason}`);
}
```

آن را در یک Terminal دوم با شناسهٔ `Post 11` متعلق به Ada و Token مربوط به Bob اجرا کنید و در Terminal اول به‌عنوان Ada یک نظر اضافه کنید. Script آن را چاپ می‌کند و با یک Token نادرست، Server پیش از هر Subscription، Socket را می‌بندد:

```bash
$ node scripts/watch-comments.ts 75603db4-1f2e-4506-95c7-07372f467b37 $BOB
{"data":{"commentAdded":{"body":"Thanks for reading!","author":{"name":"Ada"}}}}
$ node scripts/watch-comments.ts 75603db4-1f2e-4506-95c7-07372f467b37 not-a-token
Closed: 4403 Forbidden
```

نظر اضافه‌شده به‌عنوان Ada از Terminal اول:

```bash
$ curl localhost:3000/graphql -H "Authorization: Bearer $ADA" --json '{"query":"mutation ($input: AddCommentInput!) { addComment(input: $input) { id } }","variables":{"input":{"postId":"75603db4-1f2e-4506-95c7-07372f467b37","body":"Thanks for reading!"}}}'
{"data":{"addComment":{"id":"c7ca2df6-811b-4292-9b9b-067281eab611"}}}
```

#### Test کردن

Testها `AppModule` واقعی را روی یک پایگاه‌دادهٔ Test از نوع PostgreSQL راه‌اندازی می‌کنند. در Testها، اتصال به پایگاه‌داده تعداد دستورهای SQL ارسالی را می‌شمارد و هزینهٔ محاسباتی scrypt هم کمتر تنظیم می‌شود. بیشتر آن‌ها Operationها را با `app.inject()` که Node Adapter فراهم می‌کند ارسال می‌کنند؛ Testهای WebSocket روی یک Port گوش می‌دهند:

```typescript
@@filename(test/test-app)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

export interface TestApp {
  app: NestNodeApplication;
  /** How many SQL statements the application has sent so far. */
  sqlCount: () => number;
  close: () => Promise<void>;
}

/** The real AppModule on the database in TEST_DATABASE_URL, emptied first. */
export async function createTestApp(): Promise<TestApp> {
  // Imported here, so a test file can set NODE_ENV before the module reads it.
  const { AppModule } = await import('../src/app.module.js');
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  let count = 0;
  const db = drizzle({ client: pool, logger: { logQuery: () => void count++ } });
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  await db.execute(sql`TRUNCATE users, posts, comments, refresh_tokens CASCADE`);

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(db)
    // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  const app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
  await app.init();
  return {
    app,
    sqlCount: () => count,
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
}

export interface GqlResult {
  data?: any;
  errors?: { message: string; path?: string[]; extensions: { code: string; [key: string]: unknown } }[];
}

let clients = 0;

/** Sends an operation with app.inject(), from an address of its own. */
export async function gql(
  app: NestNodeApplication,
  query: string,
  { variables, token }: { variables?: Record<string, unknown>; token?: string } = {},
): Promise<GqlResult> {
  const res = await app.inject({
    method: 'POST',
    url: '/graphql',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: { query, variables },
    // Sign-up is limited per IP address: each test client gets an address of its own.
    remoteAddress: `10.0.0.${++clients}`,
  });
  return res.json();
}

export async function signUp(app: NestNodeApplication, name: string): Promise<{ accessToken: string; refreshToken: string }> {
  const { data } = await gql(app, 'mutation ($input: SignUpInput!) { signUp(input: $input) { accessToken refreshToken } }', {
    variables: { input: { email: `${name.toLowerCase()}@example.com`, name, password: 'correct horse battery' } },
  });
  return data.signUp;
}

/** Creates a post, and publishes it unless it's to stay a draft. */
export async function createPost(app: NestNodeApplication, token: string, title: string, publish = true): Promise<string> {
  const create = 'mutation ($input: CreatePostInput!) { createPost(input: $input) { id } }';
  const { id } = (await gql(app, create, { token, variables: { input: { title, body: '' } } })).data.createPost;
  if (publish) {
    await gql(app, 'mutation ($id: ID!) { publishPost(id: $id) { id } }', { token, variables: { id } });
  }
  return id;
}
```

پیکربندی Test محیط برنامه را تأمین می‌کند و فایل‌ها را یکی پس از دیگری اجرا می‌کند، زیرا پایگاه‌دادهٔ مشترک دارند:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Node.js loads graphql's CommonJS build for @nestjs/graphql and Apollo Server; without this,
    // Vite would give the tested code its ES module build, a second copy that rejects the schema.
    alias: [{ find: /^graphql$/, replacement: 'graphql/index.js' }],
  },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // The files share one test database, which each one empties first.
    fileParallelism: false,
    env: {
      // Validated at startup; the tests replace the connection with their own.
      DATABASE_URL: 'postgres://unused-in-tests',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
    },
  },
});
```

Vite، پکیج `graphql` را به نسخهٔ ES Module آن Resolve می‌کند، در حالی که Node.js نسخهٔ CommonJS را در اختیار `@nestjs/graphql` و Apollo Server قرار می‌دهد: دو نسخهٔ مجزا، و `graphql-ws` با خطای «Cannot use GraphQLSchema ... from another module or realm» شکست می‌خورد. Alias نسخهٔ CommonJS را در اختیار کد Testها نیز قرار می‌دهد. سه Test به‌طور کامل: پیش‌نویسی که در تمام مسیرها پنهان است، ثابت ماندن تعداد دستورهای SQL با افزایش تعداد پست‌ها، و رد شدن WebSocket بدون Token معتبر:

```typescript
@@filename(test/blog.e2e-spec)
import type { AddressInfo } from 'node:net';
import { createClient } from 'graphql-ws';
import { createPost, createTestApp, gql, signUp, type GqlResult, type TestApp } from './test-app.js';

describe.skipIf(!process.env.TEST_DATABASE_URL)('Blog API (e2e)', () => {
  let t: TestApp;
  let wsUrl: string;
  let ada: string;
  let bob: string;

  beforeAll(async () => {
    t = await createTestApp();
    // Port 0: the OS picks a free one.
    await t.app.listen(Number(process.env.TEST_PORT ?? 0), '127.0.0.1');
    wsUrl = `ws://127.0.0.1:${(t.app.getHttpServer().address() as AddressInfo).port}/graphql`;
    ada = (await signUp(t.app, 'Ada')).accessToken;
    bob = (await signUp(t.app, 'Bob')).accessToken;
  });
  afterAll(() => t.close());

  const post = (token: string, title: string, publish?: boolean) => createPost(t.app, token, title, publish);
  const code = (result: GqlResult) => result.errors?.[0].extensions.code;
  const ids = (list: { id: string }[]) => list.map((item) => item.id);

  it('hides a draft from everyone but its author, through every path', async () => {
    const draft = await post(ada, 'Draft', false);
    const published = await post(ada, 'Published');
    const byId = 'query ($id: ID!) { post(id: $id) { id author { posts(first: 50) { id } } } }';
    expect((await gql(t.app, byId, { token: ada, variables: { id: draft } })).data.post.id).toBe(draft);

    for (const token of [bob, undefined]) {
      expect((await gql(t.app, byId, { token, variables: { id: draft } })).data.post).toBeNull();
      const list = await gql(t.app, '{ posts(first: 50) { edges { node { id } } } }', { token });
      expect(list.data.posts.edges.map((edge: any) => edge.node.id)).not.toContain(draft);
      const viaAuthor = await gql(t.app, byId, { token, variables: { id: published } });
      expect(ids(viaAuthor.data.post.author.posts)).toContain(published);
      expect(ids(viaAuthor.data.post.author.posts)).not.toContain(draft);
    }
    // Writes answer NOT_FOUND, as for an unknown id: nobody learns the draft exists.
    for (const mutation of [
      'mutation ($id: ID!) { updatePost(input: { id: $id, title: "Mine now" }) { id } }',
      'mutation ($id: ID!) { publishPost(id: $id) { id } }',
      'mutation ($id: ID!) { addComment(input: { postId: $id, body: "First!" }) { id } }',
    ]) {
      expect(code(await gql(t.app, mutation, { token: bob, variables: { id: draft } }))).toBe('NOT_FOUND');
    }
    expect(ids((await gql(t.app, '{ me { posts(first: 50) { id } } }', { token: ada })).data.me.posts)).toContain(draft);
  });

  it('batches nested fields: the number of SQL queries stays flat as the posts grow', async () => {
    const queriesFor = async () => {
      const before = t.sqlCount();
      const query = '{ posts(first: 50) { edges { node { author { name posts(first: 2) { id } } comments(first: 5) { author { name } } } } } }';
      const { data } = await gql(t.app, query);
      return { posts: data.posts.edges.length, queries: t.sqlCount() - before };
    };
    const addPosts = async (count: number) => {
      for (let i = 0; i < count; i++) {
        const postId = await post(i % 2 ? ada : bob, `Post ${i}`);
        await gql(t.app, 'mutation ($postId: ID!) { addComment(input: { postId: $postId, body: "Nice" }) { id } }', {
          token: i % 2 ? bob : ada,
          variables: { postId },
        });
      }
    };
    await addPosts(3);
    const few = await queriesFor();
    await addPosts(20);
    const many = await queriesFor();

    expect(many.posts).toBe(few.posts + 20);
    expect(many.queries).toBe(few.queries);
    // At most the posts, their authors, the authors' posts, the comments and their authors.
    expect(many.queries).toBeLessThanOrEqual(5);
  });

  it('refuses a WebSocket without a valid token, before any operation', async () => {
    const postId = await post(ada, 'Guarded');
    for (const token of [undefined, 'not-a-jwt', `${ada}x`]) {
      const client = createClient({ url: wsUrl, connectionParams: { authorization: `Bearer ${token}` }, retryAttempts: 0 });
      const comments = client.iterate({ query: 'subscription ($postId: ID!) { commentAdded(postId: $postId) { body } }', variables: { postId } });
      // The client rejects with the CloseEvent: 4403 Forbidden.
      await expect(comments.next()).rejects.toMatchObject({ code: 4403 });
    }
  });
});
```

سه فایل دیگر که همراه با بقیهٔ برنامه در [مخزن مثال](https://github.com/nestjs/example-graphql-api) قرار دارند، سایر تضمین‌ها را اثبات می‌کنند:

- `test/errors.e2e-spec.ts`: اجرای Mutation توسط کاربر ناشناس خطای `UNAUTHENTICATED` و به‌روزرسانی پست توسط کسی غیر از نویسنده خطای `FORBIDDEN` می‌دهد. ایمیل فقط به مالک آن نمایش داده می‌شود. آرگومان‌های نامعتبر خطای `BAD_USER_INPUT` با پیام‌های خوانا ایجاد می‌کنند. اگر یک Refresh Token دوباره استفاده شود، هم آن Token و هم جانشینش رد می‌شوند.
- `test/subscriptions.e2e-spec.ts`: هر Subscriber فقط نظرهای پستی را دریافت می‌کند که مشترک آن شده است، پیش‌نویس کاربر دیگر `NOT_FOUND` است و Socket، Introspection و Mutationها را رد می‌کند.
- `test/production.e2e-spec.ts`: با تنظیم `NODE_ENV` روی `production` پیش از Import شدن `AppModule`، یک خطای غیرمنتظره پوشانده می‌شود و خطایی که به‌عمد پرتاب شده پیام خود را بدون Stack Trace حفظ می‌کند.

یک Script به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

یک بار پایگاه‌دادهٔ Test را بسازید، سپس فایل‌ها را روی آن اجرا کنید:

```bash
$ docker exec blog-db psql -U postgres -c "CREATE DATABASE blog_test"
$ TEST_DATABASE_URL=postgres://postgres:blog@localhost:5432/blog_test npm run test:e2e

 Test Files  4 passed (4)
      Tests  12 passed (12)
```

هر Test بدون کدی که از آن محافظت می‌کند شکست می‌خورد. بدون DataLoader در هر یک از سه Loader، تعداد SQLها با تعداد پست‌ها رشد می‌کند. بدون `onConnect`، یک Socket بدون Token باز می‌شود. بدون `onSubscribe`، یک Introspection Query و یک Mutation روی Socket اجرا می‌شوند.

#### چک‌لیست Production

- **مقدار `NODE_ENV` را روی `production` تنظیم کنید.** در این حالت Authentication Module بدون یک Store برای Refresh Tokenهای خود از راه‌اندازی خودداری می‌کند، و:
  - Introspection با کد `GRAPHQL_VALIDATION_FAILED` روی HTTP توسط Apollo Server و روی Socket، که فقط Subscriptionها را ارائه می‌دهد، رد می‌شود.
  - در مسیر `/graphql`، GraphiQL در دسترس نیست. سازوکار پیشگیری از CSRF در Apollo Server به Requestهایی که صفحه‌ای در سایتی دیگر بتواند بدون Preflight بفرستد، مانند یک Request از نوع POST با `text/plain`، پاسخ 400 می‌دهد.
  - خطاها هیچ Stack Trace ندارند و `formatError` پیام خطای غیرمنتظره را با `Internal server error` جایگزین می‌کند.
- **`JWT_SECRET` را در Secret Store پلتفرم خود نگه دارید** تا در زمان اجرا تزریق شود، و `drizzle-kit migrate` را به‌عنوان یک مرحلهٔ انتشار، پیش از شروع نسخهٔ جدید، اجرا کنید.
- **پیش از اجرای Instance دوم، `PubSub` درون‌حافظه‌ای را جایگزین کنید**: نظری که روی یک Instance اضافه می‌شود هرگز به Subscriber متصل به Instance دیگر نمی‌رسد. از نسخه‌ای با پشتوانهٔ Redis یا یک Broker دیگر استفاده کنید ([پیاده‌سازی‌های `PubSub`](https://github.com/apollographql/graphql-subscriptions#pubsub-implementations) را ببینید)، به Throttler یک [فضای ذخیره‌سازی](/security/rate-limiting#storages) مشترک بدهید و مطمئن شوید Load Balancer درخواست‌های WebSocket Upgrade را روی `/graphql` Forward می‌کند.
- **پشت یک Load Balancer، گزینهٔ `trustProxy` را به `NodeAdapter` ارسال کنید** (بخش [گزینه‌های Node Adapter](/http/performance#node-adapter-options) را ببینید) تا Throttler نشانی Client را ببیند.
- **`CORS_ORIGINS` را روی Originهای وب‌اپلیکیشن خود تنظیم کنید** یا اگر هیچ مرورگری API را فراخوانی نمی‌کند آن را خالی بگذارید.
- با Log Driver پلتفرم خود، **Logهای JSON را از stdout جمع‌آوری کنید**.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview)، Requestهای GraphQL را به تفکیک Operation نمایش می‌دهد (بخش [نماهای Telemetry](/observability/dashboard#نماهای-telemetry) را ببینید)، هر Resolver را ثبت می‌کند و خطاهایی را که از هر Resolver به بیرون منتشر می‌شوند ضبط می‌کند (بخش [پایش خطا](/observability/error-monitoring) را ببینید). این قابلیت به `@nestjs/graphql` نسخهٔ 13.4.4 یا بالاتر نیاز دارد و گزینه‌های `graphql` آن Operationها را برچسب‌گذاری یا نادیده می‌گیرند، یا کاربر آن‌ها را نام‌گذاری می‌کنند (بخش [شکل‌دهی آنچه ثبت می‌شود](/observability/sdk#shaping-what-is-recorded) را ببینید).

#### گام‌های بعدی

- تعیین کنید هر کاربر بر اساس مجوزها و نه صرفاً مالکیت چه کاری می‌تواند انجام دهد: [Authorization](/security/authorization).
- Schema را میان Serviceها تقسیم کنید: [Federation](/graphql/federation).
- بگذارید فرایند Build فرادادهٔ `@Field()` را از Typeهای TypeScript اضافه کند: [CLI Plugin](/graphql/cli-plugin).
- همین نوع API را روی REST بسازید: [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication).
