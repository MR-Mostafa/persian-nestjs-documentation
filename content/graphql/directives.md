### Directiveها

یک Directive می‌تواند به یک Field یا محل درج Fragment متصل شود و اجرای Query را به هر شکلی که Server بخواهد تحت تأثیر قرار دهد (بخش [Directiveها](https://graphql.org/learn/queries/#directives) را در مستندات GraphQL ببینید). مشخصات GraphQL چند Directive پیش‌فرض ارائه می‌دهد:

- `@include(if: Boolean)`: این Field را تنها در صورتی در نتیجه می‌گنجاند که آرگومان `true` باشد
- `@skip(if: Boolean)`: اگر آرگومان `true` باشد، از این Field صرف‌نظر می‌کند
- `@deprecated(reason: String)`: این Field را همراه با یک پیام به‌عنوان منسوخ‌شده علامت‌گذاری می‌کند

Directive شناسه‌ای است که پیش از آن نویسهٔ `@` قرار می‌گیرد و به‌صورت اختیاری فهرستی از آرگومان‌های نام‌دار به دنبال آن می‌آید. Directiveها می‌توانند تقریباً پس از هر عنصری در زبان‌های Query و Schema در GraphQL ظاهر شوند.

#### Directiveهای سفارشی

برای تعریف اینکه هنگام برخورد Apollo یا Mercurius با Directive شما چه اتفاقی بیفتد، یک Transformer Function ایجاد کنید. این Function از `mapSchema` استفاده می‌کند تا بخش‌های مختلف Schema شما (Field Definitionها، Type Definitionها و غیره) را پیمایش کند و تبدیل‌های متناظر را اعمال کند.

```typescript
import { getDirective, MapperKind, mapSchema } from '@graphql-tools/utils';
import { defaultFieldResolver, GraphQLSchema } from 'graphql';

export function upperDirectiveTransformer(
  schema: GraphQLSchema,
  directiveName: string,
) {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
      const upperDirective = getDirective(
        schema,
        fieldConfig,
        directiveName,
      )?.[0];

      if (upperDirective) {
        const { resolve = defaultFieldResolver } = fieldConfig;

        // Replace the original resolver with a function that *first* calls
        // the original resolver, then converts its result to upper case
        fieldConfig.resolve = async function (source, args, context, info) {
          const result = await resolve(source, args, context, info);
          if (typeof result === 'string') {
            return result.toUpperCase();
          }
          return result;
        };
        return fieldConfig;
      }
    },
  });
}
```

سپس، Function `upperDirectiveTransformer` را در متد `GraphQLModule#forRoot()` با استفاده از گزینهٔ `transformSchema` اعمال کنید:

```typescript
GraphQLModule.forRoot({
  // ...
  transformSchema: (schema) => upperDirectiveTransformer(schema, 'upper'),
});
```

پس از ثبت، می‌توان از Directive `@upper` در Schema استفاده کرد. نحوهٔ اعمال Directive به رویکردی بستگی دارد که از آن استفاده می‌کنید (Code First یا Schema First).

#### Code First

در رویکرد Code First، برای اعمال Directive از Decorator `@Directive()` استفاده کنید:

```typescript
@Directive('@upper')
@Field()
title: string;
```

> info **نکته** Decorator `@Directive()` از پکیج `@nestjs/graphql` Export می‌شود.

Directiveها می‌توانند روی Fieldها، Field Resolverها، Input Typeها و Object Typeها، و همچنین Queryها، Mutationها و Subscriptionها اعمال شوند. مثال زیر یک Directive را در سطح Query Handler اعمال می‌کند:

```typescript
@Directive('@deprecated(reason: "This query will be removed in the next version")')
@Query(() => Author, { name: 'author' })
async getAuthor(@Args({ name: 'id', type: () => Int }) id: number) {
  return this.authorsService.findOneById(id);
}
```

> warning **هشدار** Directiveهایی که از طریق Decorator `@Directive()` اعمال می‌شوند، در فایل تولیدشدهٔ Schema Definition منعکس نمی‌شوند.

در پایان، Directiveها را در پیکربندی `GraphQLModule` تعریف کنید:

```typescript
GraphQLModule.forRoot({
  // ...,
  transformSchema: schema => upperDirectiveTransformer(schema, 'upper'),
  buildSchemaOptions: {
    directives: [
      new GraphQLDirective({
        name: 'upper',
        locations: [DirectiveLocation.FIELD_DEFINITION],
      }),
    ],
  },
}),
```

> info **نکته** `GraphQLDirective` و `DirectiveLocation` هر دو از پکیج `graphql` Export می‌شوند.

#### Schema First

در رویکرد Schema First، Directiveها را مستقیماً در SDL اعمال کنید:

```graphql
directive @upper on FIELD_DEFINITION

type Post {
  id: Int!
  title: String! @upper
  votes: Int
}
```
