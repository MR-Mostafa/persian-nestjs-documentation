### Scalarها

یک Object Type در GraphQL دارای نام و Fieldهایی است، اما در نهایت این Fieldها باید به داده‌های عینی Resolve شوند. Scalar Typeها این داده را فراهم می‌کنند: آن‌ها برگ‌های Query را نمایش می‌دهند (بخش [Scalar Typeها](https://graphql.org/learn/schema/#scalar-types) را در مستندات GraphQL ببینید). GraphQL شامل Scalar Typeهای داخلی زیر است: `Int`، `Float`، `String`، `Boolean` و `ID`. علاوه بر این موارد، ممکن است نیاز به پشتیبانی از Typeهای دادهٔ اتمی سفارشی (برای مثال، `Date`) داشته باشید.

#### Code First

رویکرد Code First همراه با پنج Scalar عرضه می‌شود که سه مورد از آن‌ها Aliasهایی برای Typeهای موجود GraphQL هستند:

- `ID` (Alias برای `GraphQLID`): یک شناسهٔ یکتا که اغلب برای واکشی مجدد یک Object یا به‌عنوان کلید Cache استفاده می‌شود
- `Int` (Alias برای `GraphQLInt`): یک عدد صحیح 32 بیتی علامت‌دار
- `Float` (Alias برای `GraphQLFloat`): یک مقدار ممیز شناور علامت‌دار با دقت مضاعف
- `GraphQLISODateTime`: یک رشتهٔ تاریخ و زمان در UTC (به‌طور پیش‌فرض برای نمایش Type `Date` استفاده می‌شود)
- `GraphQLTimestamp`: یک عدد صحیح علامت‌دار که تاریخ و زمان را به‌صورت تعداد میلی‌ثانیه‌های گذشته از آغاز Unix Epoch نمایش می‌دهد

به‌طور پیش‌فرض، `GraphQLISODateTime` (برای مثال، `2019-12-03T09:54:33Z`) نمایندهٔ Type `Date` است. برای استفاده از `GraphQLTimestamp` به‌جای آن، Property `dateScalarMode` در Object `buildSchemaOptions` را روی `'timestamp'` تنظیم کنید:

```typescript
GraphQLModule.forRoot({
  buildSchemaOptions: {
    dateScalarMode: 'timestamp',
  }
}),
```

به همین ترتیب، `GraphQLFloat` به‌طور پیش‌فرض نمایندهٔ Type `number` است. برای استفاده از `GraphQLInt` به‌جای آن، Property `numberScalarMode` در Object `buildSchemaOptions` را روی `'integer'` تنظیم کنید:

```typescript
GraphQLModule.forRoot({
  buildSchemaOptions: {
    numberScalarMode: 'integer',
  }
}),
```

همچنین می‌توانید Scalarهای سفارشی بسازید.

#### بازنویسی یک Scalar پیش‌فرض

برای ایجاد یک پیاده‌سازی سفارشی از Scalar `Date`، یک کلاس جدید بسازید:

```typescript
import { Scalar, CustomScalar } from '@nestjs/graphql';
import { Kind, ValueNode } from 'graphql';

@Scalar('Date', () => Date)
export class DateScalar implements CustomScalar<number, Date> {
  description = 'Date custom scalar type';

  parseValue(value: unknown): Date {
    return new Date(value as number); // value from the client
  }

  serialize(value: unknown): number {
    return (value as Date).getTime(); // value sent to the client
  }

  parseLiteral(ast: ValueNode): Date | null {
    if (ast.kind === Kind.INT) {
      return new Date(parseInt(ast.value, 10));
    }
    return null;
  }
}
```

پس از آماده‌سازی این کلاس، `DateScalar` را به‌عنوان یک Provider ثبت کنید:

```typescript
@Module({
  providers: [DateScalar],
})
export class CommonModule {}
```

اکنون می‌توانید از Type `Date` در کلاس‌های خود استفاده کنید:

```typescript
@Field()
creationDate: Date;
```

#### Import کردن یک Scalar سفارشی

برای استفاده از یک Scalar سفارشی، آن را Import کنید و به‌عنوان یک Resolver ثبت کنید. برای نمایش این موضوع، از پکیج `graphql-type-json` استفاده می‌کنیم که یک GraphQL Scalar Type به نام `JSON` تعریف می‌کند.

ابتدا این پکیج را نصب کنید:

```bash
$ npm i --save graphql-type-json
```

پس از نصب پکیج، یک Resolver سفارشی به متد `forRoot()` ارسال کنید:

```typescript
import GraphQLJSON from 'graphql-type-json';

@Module({
  imports: [
    GraphQLModule.forRoot({
      resolvers: { JSON: GraphQLJSON },
    }),
  ],
})
export class AppModule {}
```

اکنون می‌توانید از Type `JSON` در کلاس‌های خود استفاده کنید:

```typescript
@Field(() => GraphQLJSON)
info: JSON;
```

برای دسترسی به مجموعه‌ای از Scalarهای آماده، پکیج [graphql-scalars](https://www.npmjs.com/package/graphql-scalars) را ببینید.

#### ساخت یک Scalar سفارشی

برای تعریف یک Scalar سفارشی، یک نمونهٔ جدید از `GraphQLScalarType` بسازید. مثال زیر یک Scalar سفارشی `UUID` می‌سازد:

```typescript
import { GraphQLScalarType, Kind } from 'graphql';

const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validate(uuid: unknown): string | never {
  if (typeof uuid !== 'string' || !regex.test(uuid)) {
    throw new Error('invalid uuid');
  }
  return uuid;
}

export const CustomUuidScalar = new GraphQLScalarType({
  name: 'UUID',
  description: 'A simple UUID parser',
  serialize: (value) => validate(value),
  parseValue: (value) => validate(value),
  parseLiteral: (ast) =>
    validate(ast.kind === Kind.STRING ? ast.value : undefined),
});
```

سپس یک Resolver سفارشی به متد `forRoot()` ارسال کنید:

```typescript
@Module({
  imports: [
    GraphQLModule.forRoot({
      resolvers: { UUID: CustomUuidScalar },
    }),
  ],
})
export class AppModule {}
```

اکنون می‌توانید از Type `UUID` در کلاس‌های خود استفاده کنید:

```typescript
@Field(() => CustomUuidScalar)
uuid: string;
```

#### Schema First

برای تعریف یک Scalar سفارشی (بخش [Scalarهای سفارشی](https://www.apollographql.com/docs/graphql-tools/scalars.html) را در مستندات GraphQL Tools ببینید)، یک Type Definition و یک Resolver اختصاصی بسازید. همانند مستندات رسمی، از پکیج `graphql-type-json` استفاده می‌کنیم که یک GraphQL Scalar Type به نام `JSON` تعریف می‌کند.

ابتدا این پکیج را نصب کنید:

```bash
$ npm i --save graphql-type-json
```

پس از نصب پکیج، یک Resolver سفارشی به متد `forRoot()` ارسال کنید:

```typescript
import GraphQLJSON from 'graphql-type-json';

@Module({
  imports: [
    GraphQLModule.forRoot({
      typePaths: ['./**/*.graphql'],
      resolvers: { JSON: GraphQLJSON },
    }),
  ],
})
export class AppModule {}
```

اکنون می‌توانیم از Scalar `JSON` در Type Definitionهای خود استفاده کنیم:

```graphql
scalar JSON

type Foo {
  field: JSON
}
```

روش دیگر برای تعریف یک Scalar Type، ساخت یک کلاس است. فرض کنید می‌خواهید یک Type `Date` به Schema خود اضافه کنید:

```typescript
import { Scalar, CustomScalar } from '@nestjs/graphql';
import { Kind, ValueNode } from 'graphql';

@Scalar('Date')
export class DateScalar implements CustomScalar<number, Date> {
  description = 'Date custom scalar type';

  parseValue(value: unknown): Date {
    return new Date(value as number); // value from the client
  }

  serialize(value: unknown): number {
    return (value as Date).getTime(); // value sent to the client
  }

  parseLiteral(ast: ValueNode): Date | null {
    if (ast.kind === Kind.INT) {
      return new Date(parseInt(ast.value, 10));
    }
    return null;
  }
}
```

پس از آماده‌سازی این کلاس، `DateScalar` را به‌عنوان یک Provider ثبت کنید:

```typescript
@Module({
  providers: [DateScalar],
})
export class CommonModule {}
```

اکنون می‌توانید از Scalar `Date` در Type Definitionهای خود استفاده کنید:

```graphql
scalar Date
```

به‌طور پیش‌فرض، تعریف TypeScript تولیدشده برای هر Scalar سفارشی `any` است که Type Safety ندارد. هنگام مشخص کردن نحوهٔ تولید Typeها، می‌توانید نحوهٔ تولید Typingها برای Scalarهای سفارشی خود را در Nest پیکربندی کنید:

```typescript
import { GraphQLDefinitionsFactory } from '@nestjs/graphql';
import { join } from 'node:path';

const definitionsFactory = new GraphQLDefinitionsFactory();

definitionsFactory.generate({
  typePaths: ['./src/**/*.graphql'],
  path: join(process.cwd(), 'src/graphql.ts'),
  outputAs: 'class',
  defaultScalarType: 'unknown',
  customScalarTypeMapping: {
    DateTime: 'Date',
    BigNumber: '_BigNumber',
  },
  additionalHeader: "import _BigNumber from 'bignumber.js'",
});
```

> info **نکته** به‌عنوان جایگزین، می‌توانید از یک Type Reference استفاده کنید؛ برای مثال، `DateTime: Date`. در این حالت، `GraphQLDefinitionsFactory` از Property `name` متعلق به Type مشخص‌شده (`Date.name`) برای تولید تعریف‌های TypeScript استفاده می‌کند. برای Typeهای سفارشی (غیرداخلی)، باید یک Import Statement نیز اضافه کنید.

اکنون با داشتن Scalar Typeهای سفارشی GraphQL زیر:

```graphql
scalar DateTime
scalar BigNumber
scalar Payload
```

Nest تعریف‌های TypeScript زیر را در `src/graphql.ts` تولید می‌کند:

```typescript
import _BigNumber from 'bignumber.js';

export type DateTime = Date;
export type BigNumber = _BigNumber;
export type Payload = unknown;
```

در اینجا، Property `customScalarTypeMapping` هر Scalar سفارشی را به Type متناظر TypeScript برای اعلان آن نگاشت می‌کند. Property `additionalHeader` هر Import مورد نیاز این Type Definitionها را اضافه می‌کند. در نهایت، تنظیم `defaultScalarType` روی `'unknown'` هر Scalar سفارشی را که در `customScalarTypeMapping` فهرست نشده است به‌جای `any` به `unknown` Alias می‌کند؛ کاری که [TypeScript از نسخهٔ 3.0](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-0.html#new-unknown-top-type) به بعد برای افزایش Type Safety توصیه می‌کند.

> info **نکته** در این مثال، `_BigNumber` با یک Alias از `bignumber.js` Import می‌شود تا از [Type Referenceهای چرخه‌ای](https://github.com/Microsoft/TypeScript/issues/12525#issuecomment-263166239) جلوگیری شود.
