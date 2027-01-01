### Unionها

Union Typeها شبیه Interfaceها هستند، اما هیچ Field مشترکی میان Typeها مشخص نمی‌کنند (بخش [Union Typeها](https://graphql.org/learn/schema/#union-types) را در مستندات GraphQL ببینید). Unionها برای برگرداندن Typeهای دادهٔ مجزا از یک Field واحد مفید هستند.

#### Code First

برای تعریف یک GraphQL Union Type، ابتدا کلاس‌های تشکیل‌دهندهٔ Union را تعریف کنید. مطابق با [مثال Union Type](https://www.apollographql.com/docs/apollo-server/schema/unions-interfaces/#union-type) از مستندات Apollo، دو کلاس می‌سازیم. ابتدا `Book`:

```typescript
import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Book {
  @Field()
  title: string;
}
```

و سپس `Author`:

```typescript
import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Author {
  @Field()
  name: string;
}
```

پس از آماده‌سازی این کلاس‌ها، Union `ResultUnion` را با استفاده از Function `createUnionType` که از پکیج `@nestjs/graphql` Export می‌شود ثبت کنید:

```typescript
export const ResultUnion = createUnionType({
  name: 'ResultUnion',
  types: () => [Author, Book] as const,
});
```

> warning **هشدار** یک Const Assertion (`as const`) به آرایهٔ بازگشتی از Property `types` در Function `createUnionType` اضافه کنید. بدون آن، TypeScript در زمان Compile یک Declaration File نادرست تولید می‌کند و هنگام استفاده از این Union در پروژه‌ای دیگر با خطا مواجه می‌شوید.

اکنون می‌توانید در یک Query به `ResultUnion` ارجاع دهید:

```typescript
@Query(() => [ResultUnion])
search(): Array<typeof ResultUnion> {
  return [new Author(), new Book()];
}
```

این کد بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
type Author {
  name: String!
}

type Book {
  title: String!
}

union ResultUnion = Author | Book

type Query {
  search: [ResultUnion!]!
}
```

کتابخانه به‌طور پیش‌فرض Function `resolveType()` را تولید می‌کند. این Function، Type را بر اساس مقدار بازگشتی متد Resolver تعیین می‌کند. بنابراین باید نمونه‌های کلاس را برگردانید، نه Object Literalهای سادهٔ JavaScript را.

برای ارائهٔ یک Function سفارشی `resolveType()`، Property `resolveType` را در Object گزینه‌های Function `createUnionType()` ارسال کنید:

```typescript
export const ResultUnion = createUnionType({
  name: 'ResultUnion',
  types: () => [Author, Book] as const,
  resolveType(value) {
    if (value.name) {
      return Author;
    }
    if (value.title) {
      return Book;
    }
    return null;
  },
});
```

#### Schema First

برای تعریف یک Union در رویکرد Schema First، یک GraphQL Union با SDL بسازید:

```graphql
type Author {
  name: String!
}

type Book {
  title: String!
}

union ResultUnion = Author | Book
```

سپس می‌توانید از قابلیت تولید Typingها (همان‌طور که در فصل [شروع سریع GraphQL](/graphql/quick-start) نشان داده شده است) برای تولید تعریف‌های متناظر TypeScript استفاده کنید:

```typescript
export class Author {
  name: string;
}

export class Book {
  title: string;
}

export type ResultUnion = Author | Book;
```

Unionها به یک Field اضافه به نام `__resolveType` در Resolver Map نیاز دارند تا مشخص شود Union به کدام Type Resolve می‌شود. کلاس `ResultUnionResolver` را بسازید و متد `__resolveType` را تعریف کنید، که نام Concrete Type را برمی‌گرداند. فراموش نکنید `ResultUnionResolver` را به‌عنوان یک Provider در یک Module ثبت کنید.

```typescript
@Resolver('ResultUnion')
export class ResultUnionResolver {
  @ResolveField()
  __resolveType(value) {
    if (value.name) {
      return 'Author';
    }
    if (value.title) {
      return 'Book';
    }
    return null;
  }
}
```

> info **نکته** همهٔ Decoratorها از پکیج `@nestjs/graphql` Export می‌شوند.

### Enumها

Enumeration Typeها نوع خاصی از Scalar هستند که به مجموعهٔ مشخصی از مقادیر مجاز محدود می‌شوند (بخش [Enumeration Typeها](https://graphql.org/learn/schema/#enumeration-types) را در مستندات GraphQL ببینید). آن‌ها به شما امکان می‌دهند:

- اعتبارسنجی کنید که هر آرگومان از این Type یکی از مقادیر مجاز است
- از طریق Type System اعلام کنید که یک Field همیشه یکی از مقادیر یک مجموعهٔ متناهی خواهد بود

#### Code First

در رویکرد Code First، یک GraphQL Enum Type را با ساخت یک TypeScript Enum تعریف می‌کنید:

```typescript
export enum AllowedColor {
  RED,
  GREEN,
  BLUE,
}
```

پس از انجام این کار، Enum `AllowedColor` را با استفاده از Function `registerEnumType` که از پکیج `@nestjs/graphql` Export می‌شود ثبت کنید:

```typescript
registerEnumType(AllowedColor, {
  name: 'AllowedColor',
});
```

اکنون می‌توانید در Typeهای خود به `AllowedColor` ارجاع دهید:

```typescript
@Field(type => AllowedColor)
favoriteColor: AllowedColor;
```

این کد بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
enum AllowedColor {
  RED
  GREEN
  BLUE
}
```

برای ارائهٔ توضیحات مربوط به Enum، Property `description` را به Function `registerEnumType()` ارسال کنید:

```typescript
registerEnumType(AllowedColor, {
  name: 'AllowedColor',
  description: 'The supported colors.',
});
```

برای ارائهٔ توضیحات مربوط به مقادیر Enum یا علامت‌گذاری یک مقدار به‌عنوان منسوخ‌شده، Property `valuesMap` را ارسال کنید:

```typescript
registerEnumType(AllowedColor, {
  name: 'AllowedColor',
  description: 'The supported colors.',
  valuesMap: {
    RED: {
      description: 'The default color.',
    },
    BLUE: {
      deprecationReason: 'Too blue.',
    },
  },
});
```

این کد GraphQL Schema زیر را در SDL تولید می‌کند:

```graphql
"""
The supported colors.
"""
enum AllowedColor {
  """
  The default color.
  """
  RED
  GREEN
  BLUE @deprecated(reason: "Too blue.")
}
```

#### Schema First

برای تعریف یک Enum در رویکرد Schema First، یک GraphQL Enum با SDL بسازید:

```graphql
enum AllowedColor {
  RED
  GREEN
  BLUE
}
```

سپس می‌توانید از قابلیت تولید Typingها (همان‌طور که در فصل [شروع سریع GraphQL](/graphql/quick-start) نشان داده شده است) برای تولید تعریف‌های متناظر TypeScript استفاده کنید:

```typescript
export enum AllowedColor {
  RED = "RED",
  GREEN = "GREEN",
  BLUE = "BLUE"
}
```

گاهی اوقات Backend برای یک Enum از مقدار داخلی متفاوتی نسبت به مقداری که در Public API ارائه می‌شود استفاده می‌کند. در این مثال، API شامل `RED` است، اما Resolverها به‌جای آن از `#f00` استفاده می‌کنند (بخش [مقادیر داخلی](https://www.apollographql.com/docs/apollo-server/schema/scalars-enums/#internal-values) را در مستندات Apollo ببینید). برای انجام این کار، یک Resolver Object برای Enum `AllowedColor` اعلان کنید:

```typescript
export const allowedColorResolver: Partial<Record<keyof typeof AllowedColor, any>> = {
  RED: '#f00',
};
```

> info **نکته** همهٔ Decoratorها از پکیج `@nestjs/graphql` Export می‌شوند.

سپس این Resolver Object را در Property `resolvers` از متد `GraphQLModule#forRoot()` ارسال کنید:

```typescript
GraphQLModule.forRoot({
  resolvers: {
    AllowedColor: allowedColorResolver,
  },
});
```
