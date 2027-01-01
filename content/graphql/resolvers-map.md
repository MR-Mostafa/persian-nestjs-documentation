### Resolverها

Resolverها دستورالعمل‌هایی برای تبدیل یک Operation در [GraphQL](https://graphql.org/) (یک Query، Mutation یا Subscription) به داده ارائه می‌دهند. آن‌ها یا داده را به‌صورت Sync و با ساختار مشخص‌شده در Schema برمی‌گردانند یا یک Promise برمی‌گردانند که پس از Resolve شدن، نتیجه‌ای با همان ساختار در اختیار می‌گذارد. به‌طور معمول، یک **Resolver Map** را به‌صورت دستی می‌سازید. در مقابل، پکیج `@nestjs/graphql` به‌طور خودکار Resolver Map را از روی Metadata ارائه‌شده توسط Decoratorهایی تولید می‌کند که برای نشانه‌گذاری کلاس‌ها به کار می‌برید. برای نشان دادن نحوهٔ ساخت یک GraphQL API با این پکیج، یک API ساده برای نویسندگان می‌سازیم.

#### Code First

در رویکرد Code First، GraphQL Schema را به‌صورت دستی در SDL نمی‌نویسید. در عوض، از Decoratorهای TypeScript برای تولید SDL از روی تعریف‌های کلاس در TypeScript استفاده می‌کنید. پکیج `@nestjs/graphql`، Metadata تعریف‌شده از طریق Decoratorها را می‌خواند و Schema را برای شما تولید می‌کند.

#### Object Typeها

بیشتر تعریف‌ها در یک GraphQL Schema از نوع **Object Type** هستند. بهتر است هر Object Type که تعریف می‌کنید، نمایندهٔ یکی از Domain Objectهایی باشد که Client برنامه ممکن است به تعامل با آن‌ها نیاز داشته باشد. برای مثال، API نمونهٔ ما باید فهرستی از نویسندگان و پست‌های آن‌ها را واکشی کند؛ بنابراین یک Type `Author` و یک Type `Post` تعریف می‌کنیم.

در رویکرد Schema First، Type `Author` را در SDL به این شکل تعریف می‌کردید:

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post!]!
}
```

در رویکرد Code First، Schema را با کلاس‌های TypeScript تعریف می‌کنید و Fieldهای آن‌ها را با Decoratorهای TypeScript نشانه‌گذاری می‌کنید. معادل SDL بالا در رویکرد Code First به شکل زیر است:

```typescript
@@filename(authors/models/author.model)
import { Field, Int, ObjectType } from '@nestjs/graphql';
import { Post } from '../../posts/models/post.model.js';

@ObjectType()
export class Author {
  @Field(type => Int)
  id: number;

  @Field({ nullable: true })
  firstName?: string;

  @Field({ nullable: true })
  lastName?: string;

  @Field(type => [Post])
  posts: Post[];
}
```

> info **نکته** سیستم Metadata Reflection در TypeScript محدودیت‌هایی دارد. برای مثال، نمی‌تواند تشخیص دهد یک کلاس از چه Propertyهایی تشکیل شده است یا اینکه یک Property مشخص اختیاری است یا الزامی. به دلیل این محدودیت‌ها، باید یا در کلاس‌های تعریف Schema خود از Decorator `@Field()` برای ارائهٔ Metadata دربارهٔ GraphQL Type و اختیاری بودن هر Field استفاده کنید، یا از [CLI Plugin](/graphql/cli-plugin) برای تولید خودکار این Metadata کمک بگیرید.

Object Type `Author` مانند هر کلاس دیگری از مجموعه‌ای از Fieldها تشکیل شده است که هر یک Type خود را اعلام می‌کنند. Type یک Field متناظر با یک [GraphQL Type](https://graphql.org/learn/schema/) است که می‌تواند یک Object Type دیگر یا یک Scalar Type باشد. یک GraphQL Scalar Type نوعی Primitive (مانند `ID`، `String`، `Boolean` یا `Int`) است که به یک مقدار واحد Resolve می‌شود.

> info **نکته** علاوه بر Scalar Typeهای داخلی GraphQL، می‌توانید [Scalar Typeهای سفارشی](/graphql/scalars) نیز تعریف کنید.

تعریف Object Type `Author` در بالا باعث می‌شود Nest همان SDL نمایش‌داده‌شده در بالا را **تولید** کند:

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post!]!
}
```

Decorator `@Field()` یک Type Function اختیاری (برای مثال، `type => Int`) و به‌صورت اختیاری یک Object از گزینه‌ها را می‌پذیرد.

Type Function زمانی الزامی است که نگاشت میان سیستم Type در TypeScript و سیستم Type در GraphQL مبهم باشد. به‌طور خاص، برای Typeهای `string` و `boolean` الزامی **نیست**، اما برای `number` الزامی **است**؛ زیرا می‌تواند به `Int` یا `Float` در GraphQL نگاشت شود (بدون Type Function، `number` به‌طور پیش‌فرض به `Float` نگاشت می‌شود). Type Function، GraphQL Type مورد نظر را برمی‌گرداند، همان‌طور که در مثال‌های این فصل‌ها نشان داده شده است.

Object گزینه‌ها می‌تواند هر یک از جفت‌های کلید/مقدار زیر را داشته باشد:

- `nullable`: مشخص می‌کند آیا Field می‌تواند Nullable باشد یا نه (در `@nestjs/graphql` هر Field به‌طور پیش‌فرض Non-Nullable است)؛ `boolean`
- `description`: توضیحات Field؛ `string`
- `deprecationReason`: Field را به‌عنوان منسوخ‌شده علامت‌گذاری می‌کند؛ `string`

برای مثال:

```typescript
@Field({ description: `Book title`, deprecationReason: 'Not useful in v2 schema' })
title: string;
```

> info **نکته** همچنین می‌توانید به کل Object Type توضیحات اضافه کنید یا آن را منسوخ کنید: `@ObjectType({{ '{' }} description: 'Author model' {{ '}' }})`. به‌طور مشابه، اگر برنامهٔ شما [چند Endpoint در GraphQL](/graphql/quick-start#endpointهای-متعدد) ارائه می‌دهد، می‌توانید دامنهٔ یک Type را به یک Module مشخص محدود کنید: `@ObjectType({{ '{' }} registerIn: () => AuthorsModule {{ '}' }})`.

هنگامی که Field یک آرایه است، باید به شکل زیر Type آرایه را در Type Function متعلق به Decorator `@Field()` مشخص کنید:

```typescript
@Field(type => [Post])
posts: Post[];
```

> info **نکته** نشانه‌گذاری کروشهٔ آرایه (`[ ]`) عمق آرایه را مشخص می‌کند. برای مثال، `[[Int]]` نمایندهٔ یک ماتریس از اعداد صحیح است.

برای اعلام اینکه عناصر یک آرایه (و نه خود آرایه) می‌توانند Nullable باشند، Property `nullable` را به شکل زیر روی `'items'` تنظیم کنید:

```typescript
@Field(type => [Post], { nullable: 'items' })
posts: Post[];
```

> info **نکته** اگر هم آرایه و هم عناصر آن Nullable هستند، به‌جای آن `nullable` را روی `'itemsAndList'` تنظیم کنید.

پس از تعریف Object Type `Author`، بیایید Object Type `Post` را تعریف کنیم.

```typescript
@@filename(posts/models/post.model)
import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Post {
  @Field(type => Int)
  id: number;

  @Field()
  title: string;

  @Field(type => Int, { nullable: true })
  votes?: number;
}
```

Object Type `Post` بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Post {
  id: Int!
  title: String!
  votes: Int
}
```

#### Resolver در Code First

تا اینجا، Objectهایی (Type Definitionهایی) را که می‌توانند در گراف دادهٔ ما وجود داشته باشند تعریف کرده‌ایم، اما Clientها هنوز راهی برای تعامل با آن‌ها ندارند. برای رفع این موضوع، به یک کلاس Resolver نیاز داریم. در رویکرد Code First، یک کلاس Resolver هم Resolver Functionها را تعریف می‌کند **و هم** **Query Type** را تولید می‌کند. مثال زیر نحوهٔ انجام آن را نشان می‌دهد:

```typescript
@@filename(authors/authors.resolver)
@Resolver(() => Author)
export class AuthorsResolver {
  constructor(
    private authorsService: AuthorsService,
    private postsService: PostsService,
  ) {}

  @Query(() => Author)
  async author(@Args('id', { type: () => Int }) id: number) {
    return this.authorsService.findOneById(id);
  }

  @ResolveField()
  async posts(@Parent() author: Author) {
    const { id } = author;
    return this.postsService.findAll({ authorId: id });
  }
}
```

> info **نکته** همهٔ Decoratorها (برای مثال، `@Resolver`، `@ResolveField`، `@Args` و غیره) از پکیج `@nestjs/graphql` Export می‌شوند.

می‌توانید چند کلاس Resolver تعریف کنید و Nest آن‌ها را در Runtime با هم ترکیب می‌کند. برای اطلاعات بیشتر دربارهٔ سازمان‌دهی کد، بخش [Module](/graphql/resolvers#module) را در ادامه ببینید.

> warning **توجه** منطق درون کلاس‌های `AuthorsService` و `PostsService` می‌تواند به هر اندازه که نیاز است ساده یا پیچیده باشد. هدف این مثال، نشان دادن نحوهٔ ساخت Resolverها و نحوهٔ تعامل آن‌ها با سایر Providerها است.

`AuthorsResolver` بالا یک Query Resolver Function و یک Field Resolver Function تعریف می‌کند. برای ایجاد یک Resolver، یک کلاس بسازید که Resolver Functionها متدهای آن باشند و کلاس را با Decorator `@Resolver()` نشانه‌گذاری کنید.

متد `author()` یک Query Handler است که Object نویسنده را برای `id` ارسالی در Request برمی‌گرداند. برای علامت‌گذاری یک متد به‌عنوان Query Handler، از Decorator `@Query()` استفاده کنید.

آرگومان ارسالی به Decorator `@Resolver()` اختیاری است، اما زمانی که گراف شما پیچیده‌تر شود به کار می‌آید: این آرگومان Parent Object مورد استفادهٔ Field Resolver Functionها را هنگام پیمایش به سمت پایین یک Object Graph تأمین می‌کند.

ازآنجاکه این کلاس شامل یک **Field Resolver** Function (برای Property `posts` از Object Type `Author`) است، **باید** به Decorator `@Resolver()` مقداری ارسال کنید که Parent Type (یعنی کلاس متناظر `ObjectType`) را برای همهٔ Field Resolverهای تعریف‌شده درون این کلاس مشخص کند. هر Field Resolver باید به Parent Object (یعنی همان Object که این Field به آن تعلق دارد) دسترسی داشته باشد. در اینجا، Field Resolver آرایهٔ `posts` یک نویسنده را با فراخوانی یک Service با `id` نویسنده پر می‌کند؛ به همین دلیل Parent Object باید در Decorator `@Resolver()` مشخص شود. سپس در Field Resolver، با استفاده از Decorator `@Parent()` روی پارامتر متد، مرجعی به همان Parent Object به دست می‌آید.

می‌توانید چند Resolver Function دارای `@Query()` (هم درون این کلاس و هم در سایر کلاس‌های Resolver) تعریف کنید. این Resolverها در قالب یک تعریف واحد برای **Query Type** در SDL تولیدشده تجمیع می‌شوند و مدخل‌های متناظر آن‌ها در Resolver Map قرار می‌گیرند. این ویژگی به شما اجازه می‌دهد Queryها را نزدیک به Modelها و Serviceهایی که از آن‌ها استفاده می‌کنند تعریف کنید و آن‌ها را به‌خوبی در Moduleها سازمان‌دهی کنید.

> info **نکته** Nest CLI یک Generator (Schematic) فراهم می‌کند که **کل کد تکراری** را برای شما تولید می‌کند. برای جزئیات، دستورالعمل [CRUD Generator](/recipes/crud-generator) را ببینید.

#### نام‌های Query Type

در مثال‌های بالا، Decorator `@Query()` نام GraphQL Query را از نام متد استخراج می‌کند. برای مثال، ساختار زیر را از مثال بالا در نظر بگیرید:

```typescript
@Query(() => Author)
async author(@Args('id', { type: () => Int }) id: number) {
  return this.authorsService.findOneById(id);
}
```

این کار مدخل زیر را برای Query نویسنده در Schema تولید می‌کند (Query از همان نام متد استفاده می‌کند):

```graphql
type Query {
  author(id: Int!): Author!
}
```

> info **نکته** دربارهٔ [GraphQL Queryها](https://graphql.org/learn/queries/) بیشتر بخوانید.

معمولاً نام متد و نام Query را مستقل از هم انتخاب می‌کنند. برای مثال، ممکن است نام متد Query Handler را `getAuthor()` بگذارید اما همچنان Query را با نام `author` ارائه دهید. همین موضوع برای Field Resolverها نیز صدق می‌کند. برای این کار، نام‌های نگاشت را به شکل زیر به‌عنوان آرگومان به Decoratorهای `@Query()` و `@ResolveField()` ارسال کنید:

```typescript
@@filename(authors/authors.resolver)
@Resolver(() => Author)
export class AuthorsResolver {
  constructor(
    private authorsService: AuthorsService,
    private postsService: PostsService,
  ) {}

  @Query(() => Author, { name: 'author' })
  async getAuthor(@Args('id', { type: () => Int }) id: number) {
    return this.authorsService.findOneById(id);
  }

  @ResolveField('posts', () => [Post])
  async getPosts(@Parent() author: Author) {
    const { id } = author;
    return this.postsService.findAll({ authorId: id });
  }
}
```

متد Handler `getAuthor()` در بالا بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Query {
  author(id: Int!): Author!
}
```

#### گزینه‌های Query Decorator

Object گزینه‌های Decorator `@Query()` (جایی که در بالا `{{ '{' }}name: 'author'{{ '}' }}` را ارسال کردیم) چند جفت کلید/مقدار را می‌پذیرد:

- `name`: نام Query؛ یک `string`
- `description`: توضیحاتی که برای تولید مستندات GraphQL Schema (برای مثال در GraphiQL) استفاده می‌شود؛ یک `string`
- `deprecationReason`: Query را در Metadata مربوط به Schema به‌عنوان منسوخ‌شده علامت‌گذاری می‌کند (برای مثال در GraphiQL نمایش داده می‌شود)؛ یک `string`
- `nullable`: مشخص می‌کند آیا Query می‌تواند یک Response با دادهٔ null برگرداند یا نه؛ `boolean`، `'items'` یا `'itemsAndList'` (برای جزئیات `'items'` و `'itemsAndList'` بخش بالا را ببینید)

#### گزینه‌های Args Decorator

با Decorator `@Args()` آرگومان‌ها را از Request استخراج کنید تا در متد Handler به کار ببرید. این کار بسیار شبیه [استخراج Route Parameterها در REST](/controllers#route-parameterها) است.

معمولاً Decorator `@Args()` نیازی به Object گزینه‌ها ندارد. برای مثال، اگر یک شناسه از نوع رشته باشد، ساختار زیر کافی است: Field مشخص‌شده با این نام را از GraphQL Request ورودی برای استفاده به‌عنوان آرگومان متد استخراج می‌کند.

```typescript
@Args('id') id: string
```

متد `getAuthor()` از Type `number` استفاده می‌کند که یک چالش ایجاد می‌کند: Type `number` در TypeScript اطلاعات کافی دربارهٔ نمایش مورد انتظار در GraphQL (برای مثال، `Int` در برابر `Float`) ندارد. بنابراین باید مرجع Type را **به‌صورت صریح** در یک Object از گزینه‌ها به‌عنوان آرگومان دوم به Decorator `@Args()` ارسال کنید:

```typescript
@Query(() => Author, { name: 'author' })
async getAuthor(@Args('id', { type: () => Int }) id: number) {
  return this.authorsService.findOneById(id);
}
```

Object گزینه‌ها جفت‌های کلید/مقدار اختیاری زیر را می‌پذیرد:

- `type`: یک Function برای برگرداندن GraphQL Type
- `defaultValue`: مقدار پیش‌فرض؛ `any`
- `description`: Metadata توضیحات؛ `string`
- `deprecationReason`: برای منسوخ کردن یک Field و ارائهٔ Metadata توضیح‌دهندهٔ دلیل آن؛ `string`
- `nullable`: مشخص می‌کند آیا Field می‌تواند Nullable باشد یا نه

متدهای Query Handler می‌توانند چند آرگومان دریافت کنند. برای مثال، برای واکشی یک نویسنده بر اساس `firstName` و `lastName`، `@Args()` را دو بار فراخوانی کنید:

```typescript
getAuthor(
  @Args('firstName', { nullable: true }) firstName?: string,
  @Args('lastName', { defaultValue: '' }) lastName?: string,
) {}
```

> info **نکته** برای یک Field از نوع Nullable در GraphQL مانند `firstName`، نیازی نیست `null` یا `undefined` را به TypeScript Type آن Field اضافه کنید. با این حال توجه داشته باشید که یک Field از نوع Nullable اجازهٔ عبور این مقادیر را به Resolver شما می‌دهد؛ بنابراین باید در Resolver خود این مقادیر را بررسی و مدیریت کنید.

#### کلاس اختصاصی آرگومان‌ها

با فراخوانی‌های Inline مربوط به `@Args()`، کدی مانند مثال بالا به‌سرعت حجیم می‌شود. در عوض، می‌توانید یک کلاس اختصاصی آرگومان‌ها به نام `GetAuthorArgs` بسازید و در متد Handler به شکل زیر به آن دسترسی داشته باشید:

```typescript
@Args() args: GetAuthorArgs
```

کلاس `GetAuthorArgs` را با استفاده از `@ArgsType()` همان‌طور که در زیر نشان داده شده است ایجاد کنید:

```typescript
@@filename(authors/dto/get-author.args)
import { MinLength } from 'class-validator';
import { Field, ArgsType } from '@nestjs/graphql';

@ArgsType()
export class GetAuthorArgs {
  @Field({ nullable: true })
  firstName?: string;

  @Field({ defaultValue: '' })
  @MinLength(3)
  lastName: string;
}
```

> info **نکته** باز هم به دلیل محدودیت‌های سیستم Metadata Reflection در TypeScript، یا باید از Decorator `@Field()` برای مشخص کردن Type و اختیاری بودن استفاده کنید، یا از [CLI Plugin](/graphql/cli-plugin) کمک بگیرید. مانند قبل، نیازی نیست `null` یا `undefined` را به Type مربوط به Nullable Field `firstName` اضافه کنید، اما باید در Resolverهای خود این مقادیر را بررسی و مدیریت کنید.

این کار بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Query {
  author(firstName: String, lastName: String! = ""): Author!
}
```

> info **نکته** کلاس‌های آرگومان مانند `GetAuthorArgs` به‌خوبی با `ValidationPipe` کار می‌کنند (بخش [اعتبارسنجی](/application/validation) را ببینید).

#### ارث‌بری کلاس‌ها

می‌توانید از ارث‌بری استاندارد کلاس‌ها در TypeScript برای ساخت کلاس‌های پایهٔ قابل گسترش با قابلیت‌های کاربردی عمومی (Fieldها و Propertyهای Field، اعتبارسنجی‌ها و غیره) استفاده کنید. برای مثال، ممکن است مجموعه‌ای از آرگومان‌های مربوط به Pagination داشته باشید که همیشه شامل Fieldهای استاندارد `offset` و `limit` به‌علاوهٔ سایر Fieldهای Index اختصاصی هر Type هستند. می‌توانید سلسله‌مراتب کلاس‌ها را همان‌طور که در زیر نشان داده شده است تنظیم کنید.

کلاس پایهٔ `@ArgsType()`:

```typescript
@ArgsType()
class PaginationArgs {
  @Field(() => Int)
  offset: number = 0;

  @Field(() => Int)
  limit: number = 10;
}
```

Subclass اختصاصی هر Type از کلاس پایهٔ `@ArgsType()`:

```typescript
@ArgsType()
class GetAuthorArgs extends PaginationArgs {
  @Field({ nullable: true })
  firstName?: string;

  @Field({ defaultValue: '' })
  @MinLength(3)
  lastName: string;
}
```

همین رویکرد را می‌توان با Objectهای `@ObjectType()` نیز به کار برد. Propertyهای عمومی را روی کلاس پایه تعریف کنید:

```typescript
@ObjectType()
class Character {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;
}
```

Propertyهای اختصاصی هر Type را روی Subclassها اضافه کنید:

```typescript
@ObjectType()
class Warrior extends Character {
  @Field()
  level: number;
}
```

می‌توانید از ارث‌بری همراه با Resolverها نیز استفاده کنید و آن را با Genericهای TypeScript ترکیب کنید تا Type Safety حفظ شود. برای مثال، برای ساخت یک کلاس پایه با یک Generic Query به نام `findAll`، از ساختاری مانند زیر استفاده کنید:

```typescript
function BaseResolver<T extends Type<unknown>>(classRef: T): any {
  @Resolver({ isAbstract: true })
  abstract class BaseResolverHost {
    @Query(() => [classRef], { name: `findAll${classRef.name}` })
    async findAll(): Promise<T[]> {
      return [];
    }
  }
  return BaseResolverHost;
}
```

به نکات زیر توجه کنید:

- یک Return Type صریح (`any` در بالا) الزامی است؛ در غیر این صورت، TypeScript دربارهٔ استفاده از یک تعریف کلاس خصوصی خطا می‌دهد. توصیه می‌کنیم به‌جای استفاده از `any` یک Interface تعریف کنید.
- `Type` از پکیج `@nestjs/common` Import می‌شود.
- Property `isAbstract: true` نشان می‌دهد که نباید برای این کلاس، SDL (دستورهای Schema Definition Language) تولید شود. می‌توانید این Property را روی سایر Typeها نیز تنظیم کنید تا از تولید SDL جلوگیری شود.

در ادامه نحوهٔ ایجاد یک Concrete Subclass از `BaseResolver` نشان داده شده است:

```typescript
@Resolver(() => Recipe)
export class RecipesResolver extends BaseResolver(Recipe) {
  constructor(private recipesService: RecipesService) {
    super();
  }
}
```

این ساختار، SDL زیر را تولید می‌کند:

```graphql
type Query {
  findAllRecipe: [Recipe!]!
}
```

#### Genericها

در بالا یک کاربرد از Genericها را دیدیم. Genericها به شما اجازه می‌دهند انتزاع‌های قابل استفادهٔ مجدد بسازید. برای مثال، در اینجا یک پیاده‌سازی Pagination مبتنی بر Cursor بر اساس [راهنمای Pagination در GraphQL](https://graphql.org/learn/pagination/#pagination-and-edges) آمده است:

```typescript
import { Field, ObjectType, Int } from '@nestjs/graphql';
import { Type } from '@nestjs/common';

interface IEdgeType<T> {
  cursor: string;
  node: T;
}

export interface IPaginatedType<T> {
  edges: IEdgeType<T>[];
  nodes: T[];
  totalCount: number;
  hasNextPage: boolean;
}

export function Paginated<T>(classRef: Type<T>): Type<IPaginatedType<T>> {
  @ObjectType(`${classRef.name}Edge`)
  abstract class EdgeType {
    @Field(() => String)
    cursor: string;

    @Field(() => classRef)
    node: T;
  }

  @ObjectType({ isAbstract: true })
  abstract class PaginatedType implements IPaginatedType<T> {
    @Field(() => [EdgeType], { nullable: true })
    edges: EdgeType[];

    @Field(() => [classRef], { nullable: true })
    nodes: T[];

    @Field(() => Int)
    totalCount: number;

    @Field()
    hasNextPage: boolean;
  }
  return PaginatedType as Type<IPaginatedType<T>>;
}
```

با تعریف این کلاس پایه، می‌توانید Typeهای اختصاصی بسازید که رفتار آن را به ارث می‌برند. برای مثال:

```typescript
@ObjectType()
class PaginatedAuthor extends Paginated(Author) {}
```

#### Schema First

همان‌طور که در فصل [شروع سریع](/graphql/quick-start) اشاره شد، در رویکرد Schema First با تعریف دستی Typeهای Schema در SDL شروع می‌کنید (بخش [زبان Type در GraphQL](https://graphql.org/learn/schema/#type-language) را ببینید). Type Definitionهای SDL زیر را در نظر بگیرید.

> info **نکته** برای سادگی، این فصل همهٔ SDL را در یک جا (برای مثال، یک فایل `.graphql`، همان‌طور که در زیر نشان داده شده است) نگه می‌دارد. در عمل، ممکن است سازمان‌دهی Modular را ترجیح دهید. برای مثال، می‌توانید فایل‌های SDL جداگانه‌ای با Type Definitionهای هر Domain Entity بسازید و آن‌ها را همراه با Serviceهای مرتبط، کد Resolver و کلاس Module مربوط به Nest در پوشهٔ اختصاصی آن Entity نگه دارید. Nest همهٔ Type Definitionهای جداگانهٔ Schema را در Runtime تجمیع می‌کند.

```graphql
type Author {
  id: Int!
  firstName: String
  lastName: String
  posts: [Post]
}

type Post {
  id: Int!
  title: String!
  votes: Int
}

type Query {
  author(id: Int!): Author
}
```

#### Resolver در Schema First

Schema بالا یک Query واحد ارائه می‌دهد: `author(id: Int!): Author`.

> info **نکته** دربارهٔ [GraphQL Queryها](https://graphql.org/learn/queries/) بیشتر بخوانید.

اکنون یک کلاس `AuthorsResolver` بسازید که Queryهای نویسنده را Resolve می‌کند:

```typescript
@@filename(authors/authors.resolver)
@Resolver('Author')
export class AuthorsResolver {
  constructor(
    private authorsService: AuthorsService,
    private postsService: PostsService,
  ) {}

  @Query()
  async author(@Args('id') id: number) {
    return this.authorsService.findOneById(id);
  }

  @ResolveField()
  async posts(@Parent() author) {
    const { id } = author;
    return this.postsService.findAll({ authorId: id });
  }
}
```

> info **نکته** همهٔ Decoratorها (برای مثال، `@Resolver`، `@ResolveField`، `@Args` و غیره) از پکیج `@nestjs/graphql` Export می‌شوند.

> warning **توجه** منطق درون کلاس‌های `AuthorsService` و `PostsService` می‌تواند به هر اندازه که نیاز است ساده یا پیچیده باشد. هدف این مثال، نشان دادن نحوهٔ ساخت Resolverها و نحوهٔ تعامل آن‌ها با سایر Providerها است.

Decorator `@Resolver()` الزامی است. این Decorator یک آرگومان رشته‌ای اختیاری با نام یک Type می‌پذیرد. این نام هر زمان که کلاس شامل Decoratorهای `@ResolveField()` باشد الزامی است تا به Nest بگوید متدهای نشانه‌گذاری‌شده به کدام Parent Type مرتبط هستند (در این مثال Type `Author`). همچنین می‌توانید `@Resolver()` را به‌جای کلاس، روی هر متد اعمال کنید:

```typescript
@Resolver('Author')
@ResolveField()
async posts(@Parent() author) {
  const { id } = author;
  return this.postsService.findAll({ authorId: id });
}
```

در این حالت (`@Resolver()` در سطح متد)، اگر یک کلاس چند متد دارای `@ResolveField()` داشته باشد، باید `@Resolver()` را به هر یک از آن‌ها اضافه کنید. این کار بهترین رویه محسوب نمی‌شود، زیرا سربار اضافه می‌کند.

> info **نکته** آرگومان نام کلاس ارسالی به `@Resolver()` بر Queryها (Decorator `@Query()`) یا Mutationها (Decorator `@Mutation()`) تأثیری **ندارد**.

> warning **هشدار** استفاده از Decorator `@Resolver` در سطح متد در رویکرد **Code First** پشتیبانی نمی‌شود.

در مثال‌های بالا، Decoratorهای `@Query()` و `@ResolveField()` بر اساس نام متد به Fieldهای GraphQL Schema مرتبط می‌شوند. برای مثال، ساختار زیر را از مثال بالا در نظر بگیرید:

```typescript
@Query()
async author(@Args('id') id: number) {
  return this.authorsService.findOneById(id);
}
```

این کار مدخل زیر را برای Query نویسنده در Schema تولید می‌کند (Query از همان نام متد استفاده می‌کند):

```graphql
type Query {
  author(id: Int!): Author
}
```

معمولاً نام متد و نام Field متناظر در Schema را مستقل از هم انتخاب می‌کنند و برای متدهای Resolver از نام‌هایی مانند `getAuthor()` یا `getPosts()` استفاده می‌کنند. برای این کار، نام نگاشت را به شکل زیر به‌عنوان آرگومان به Decorator ارسال کنید:

```typescript
@@filename(authors/authors.resolver)
@Resolver('Author')
export class AuthorsResolver {
  constructor(
    private authorsService: AuthorsService,
    private postsService: PostsService,
  ) {}

  @Query('author')
  async getAuthor(@Args('id') id: number) {
    return this.authorsService.findOneById(id);
  }

  @ResolveField('posts')
  async getPosts(@Parent() author) {
    const { id } = author;
    return this.postsService.findAll({ authorId: id });
  }
}
```

> info **نکته** Nest CLI یک Generator (Schematic) فراهم می‌کند که **کل کد تکراری** را برای شما تولید می‌کند. برای جزئیات، دستورالعمل [CRUD Generator](/recipes/crud-generator) را ببینید.

#### تولید Typeها

اگر از رویکرد Schema First استفاده می‌کنید و تولید Typingها را فعال کرده‌اید (با `outputAs: 'class'`، همان‌طور که در فصل [شروع سریع](/graphql/quick-start) نشان داده شده است)، اجرای برنامه فایل زیر را در مکانی که در متد `GraphQLModule.forRoot()` مشخص کرده‌اید، برای مثال `src/graphql.ts`، تولید می‌کند:

```typescript
@@filename(graphql)
export class Author {
  id: number;
  firstName?: string;
  lastName?: string;
  posts?: Post[];
}
export class Post {
  id: number;
  title: string;
  votes?: number;
}

export abstract class IQuery {
  abstract author(id: number): Author | Promise<Author>;
}
```

تولید کلاس‌ها (به‌جای Interfaceهای پیش‌فرض) به شما اجازه می‌دهد **Decoratorهای** اعتبارسنجی Declarative را با رویکرد Schema First ترکیب کنید (بخش [اعتبارسنجی](/application/validation) را ببینید). برای مثال، همان‌طور که در زیر نشان داده شده است، می‌توانید Decoratorهای `class-validator` را به یک کلاس تولیدشدهٔ `CreatePostInput` اضافه کنید تا حداقل و حداکثر طول رشته را روی Field `title` اعمال کنید:

```typescript
import { MinLength, MaxLength } from 'class-validator';

export class CreatePostInput {
  @MinLength(3)
  @MaxLength(50)
  title: string;
}
```

> warning **توجه** برای فعال کردن اعتبارسنجی خودکار ورودی‌ها (و Parameterها)، از `ValidationPipe` استفاده کنید. در فصل‌های [اعتبارسنجی](/application/validation) و [Pipeها](/pipes) بیشتر بخوانید.

با این حال، Decoratorهایی که مستقیماً به فایل تولیدشده اضافه می‌شوند، هر بار که فایل دوباره تولید شود **بازنویسی** می‌شوند. در عوض، یک فایل جداگانه بسازید و از کلاس تولیدشده ارث‌بری کنید.

```typescript
import { MinLength, MaxLength } from 'class-validator';
import { Post } from '../../graphql.js';

export class CreatePostInput extends Post {
  @MinLength(3)
  @MaxLength(50)
  title: string;
}
```

#### Decoratorهای آرگومان GraphQL

می‌توانید به آرگومان‌های استاندارد GraphQL Resolver با Decoratorهای اختصاصی دسترسی داشته باشید. جدول زیر Decoratorهای Nest را به Parameterهای سادهٔ معادل آن‌ها در Apollo نگاشت می‌کند.

<table>
  <tbody>
    <tr>
      <td><code>@Root()</code> و <code>@Parent()</code></td>
      <td><code>root</code>/<code>parent</code></td>
    </tr>
    <tr>
      <td><code>@Context(param?: string)</code></td>
      <td><code>context</code> / <code>context[param]</code></td>
    </tr>
    <tr>
      <td><code>@Info(param?: string)</code></td>
      <td><code>info</code> / <code>info[param]</code></td>
    </tr>
    <tr>
      <td><code>@Args(param?: string)</code></td>
      <td><code>args</code> / <code>args[param]</code></td>
    </tr>
  </tbody>
</table>

این آرگومان‌ها معانی زیر را دارند:

- `root`: یک Object حاوی نتیجهٔ بازگشتی از Resolver روی Parent Field، یا در مورد یک Field سطح بالای `Query`، مقدار `rootValue` ارسال‌شده از پیکربندی Server.
- `context`: یک Object مشترک میان همهٔ Resolverها در یک Query مشخص؛ معمولاً برای نگهداری State به ازای هر Request استفاده می‌شود.
- `info`: یک Object حاوی اطلاعاتی دربارهٔ وضعیت اجرای Query.
- `args`: یک Object حاوی آرگومان‌های ارسال‌شده به Field در Query.

<app-banner-observe></app-banner-observe>

#### Module

با مراحل بالا، تمام اطلاعاتی را که `GraphQLModule` برای تولید یک Resolver Map نیاز دارد به‌صورت Declarative مشخص کرده‌ایم. `GraphQLModule` از Reflection برای بررسی Metadata ارائه‌شده از طریق Decoratorها استفاده می‌کند و کلاس‌ها را به‌طور خودکار به Resolver Map درست تبدیل می‌کند.

تنها کار دیگری که باید انجام دهید این است که کلاس Resolver (`AuthorsResolver`) را **به‌عنوان Provider ثبت کنید**، یعنی آن را در فهرست Providerهای یک Module قرار دهید و آن Module (`AuthorsModule`) را در جایی Import کنید تا Nest بتواند از آن استفاده کند.

برای مثال، می‌توانید این کار را در یک `AuthorsModule` انجام دهید که می‌تواند Serviceهای دیگر مورد نیاز در این بافت را نیز فراهم کند. مطمئن شوید که `AuthorsModule` را در جایی Import می‌کنید (برای مثال، در Root Module یا در Module دیگری که توسط Root Module Import شده است).

```typescript
@@filename(authors/authors.module)
@Module({
  imports: [PostsModule],
  providers: [AuthorsService, AuthorsResolver],
})
export class AuthorsModule {}
```

> info **نکته** سازمان‌دهی کد بر اساس **Domain Model** (مشابه نحوهٔ سازمان‌دهی Entry Pointها در یک REST API) مفید است. در این رویکرد، Modelها (کلاس‌های `ObjectType`)، Resolverها و Serviceهای خود را در کنار هم درون یک Nest Module نمایندهٔ Domain Model و در یک پوشهٔ واحد به ازای هر Module نگه دارید. وقتی این کار را انجام می‌دهید و از [Nest CLI](/cli/overview) برای تولید هر عنصر استفاده می‌کنید، CLI این بخش‌ها را برای شما به هم متصل می‌کند (قرار دادن فایل‌ها در پوشه‌های مناسب، افزودن مدخل‌ها به آرایه‌های `providers` و `imports` و غیره).
