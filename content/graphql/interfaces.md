### Interfaceها

GraphQL نیز مانند بسیاری از سیستم‌های Type، از Interfaceها پشتیبانی می‌کند. **Interface** یک Type انتزاعی است که مجموعه‌ای از Fieldها را تعریف می‌کند؛ هر Type برای پیاده‌سازی آن Interface باید شامل این Fieldها باشد (بخش [Interfaceها](https://graphql.org/learn/schema/#interfaces) را در مستندات GraphQL ببینید).

#### Code First

در رویکرد Code First، برای تعریف یک GraphQL Interface، یک کلاس انتزاعی ایجاد می‌کنید و آن را با Decorator `@InterfaceType()`، که از پکیج `@nestjs/graphql` Export شده است، نشانه‌گذاری می‌کنید.

```typescript
import { Field, ID, InterfaceType } from '@nestjs/graphql';

@InterfaceType()
export abstract class Character {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;
}
```

> warning **هشدار** نمی‌توان از Interfaceهای TypeScript برای تعریف Interfaceهای GraphQL استفاده کرد.

این کار بخش زیر از GraphQL Schema را در SDL تولید می‌کند:

```graphql
interface Character {
  id: ID!
  name: String!
}
```

برای پیاده‌سازی Interface `Character`، از کلید `implements` استفاده کنید:

```typescript
@ObjectType({
  implements: () => [Character],
})
export class Human implements Character {
  id: string;
  name: string;
}
```

> info **نکته** Decorator `@ObjectType()` از پکیج `@nestjs/graphql` Export می‌شود.

کتابخانه به‌طور پیش‌فرض Function `resolveType()` را تولید می‌کند. این Function، Type را بر اساس مقدار بازگشتی متد Resolver تعیین می‌کند. بنابراین باید نمونه‌های کلاس را برگردانید، نه Object Literalهای سادهٔ JavaScript را.

برای ارائهٔ یک Function سفارشی `resolveType()`، Property `resolveType` را از طریق Object گزینه‌های Decorator `@InterfaceType()` ارسال کنید:

```typescript
@InterfaceType({
  resolveType(book) {
    if (book.colors) {
      return ColoringBook;
    }
    return TextBook;
  },
})
export abstract class Book {
  @Field(() => ID)
  id: string;

  @Field()
  title: string;
}
```

#### Interface Resolverها

تا اینجا، Interfaceها تنها به شما اجازه داده‌اند تعریف‌های Field را میان Objectهای خود به اشتراک بگذارید. برای به اشتراک گذاشتن پیاده‌سازی‌های Field Resolver نیز، یک Interface Resolver اختصاصی بسازید:

```typescript
import { Args, Info, Parent, ResolveField, Resolver } from '@nestjs/graphql';

@Resolver((type) => Character) // Reminder: Character is an interface
export class CharacterInterfaceResolver {
  @ResolveField(() => [Character])
  friends(
    @Parent() character, // Resolved object that implements Character
    @Info() { parentType }, // Type of the object that implements Character
    @Args('search', { type: () => String }) searchTerm: string,
  ) {
    // Get character's friends
    return [];
  }
}
```

اکنون Field Resolver مربوط به `friends` به‌طور خودکار برای همهٔ Object Typeهایی ثبت می‌شود که Interface `Character` را پیاده‌سازی می‌کنند.

> warning **هشدار** این کار نیازمند تنظیم Property `inheritResolversFromInterfaces` روی `true` در پیکربندی `GraphQLModule` است.

#### Schema First

برای تعریف یک Interface در رویکرد Schema First، یک GraphQL Interface با SDL بسازید:

```graphql
interface Character {
  id: ID!
  name: String!
}
```

سپس می‌توانید از قابلیت تولید Typingها (همان‌طور که در فصل [شروع سریع GraphQL](/graphql/quick-start) نشان داده شده است) برای تولید تعریف‌های متناظر TypeScript استفاده کنید:

```typescript
export interface Character {
  id: string;
  name: string;
}
```

Interfaceها به یک Field اضافی به نام `__resolveType` در Resolver Map نیاز دارند تا مشخص شود Interface به کدام Type Resolve می‌شود. یک کلاس `CharactersResolver` بسازید و متد `__resolveType` را تعریف کنید که نام Concrete Type را برمی‌گرداند:

```typescript
@Resolver('Character')
export class CharactersResolver {
  @ResolveField()
  __resolveType(value) {
    if ('age' in value) {
      return 'Person';
    }
    return null;
  }
}
```

> info **نکته** همهٔ Decoratorها از پکیج `@nestjs/graphql` Export می‌شوند.
