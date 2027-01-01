### Complexity

> warning **هشدار** این فصل تنها برای رویکرد Code First کاربرد دارد.

Query Complexity به شما اجازه می‌دهد Complexity برخی Fieldها را مشخص کنید و برای Queryها **حداکثر Complexity** تعیین کنید. ایده این است که Complexity هر Field را به‌صورت یک عدد بیان کنید. یک مقدار پیش‌فرض رایج، اختصاص Complexity برابر با `1` به هر Field است. همچنین می‌توانید نحوهٔ محاسبهٔ Complexity یک Query در GraphQL را با Complexity Estimatorها سفارشی‌سازی کنید. Complexity Estimator یک Function برای محاسبهٔ Complexity یک Field است. می‌توانید هر تعداد Estimator به این قاعده اضافه کنید و آن‌ها یکی پس از دیگری اجرا می‌شوند. نخستین Estimator که مقداری عددی برگرداند، Complexity آن Field را تعیین می‌کند.

پکیج `@nestjs/graphql` با ابزارهایی مانند [graphql-query-complexity](https://github.com/slicknode/graphql-query-complexity) یکپارچه می‌شود که راه‌حلی مبتنی بر تحلیل هزینه ارائه می‌دهد. با این کتابخانه می‌توانید Queryهایی را که اجرای آن‌ها بیش از حد پرهزینه است رد کنید.

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm install --save graphql-query-complexity
```

#### شروع به کار

پس از اتمام نصب، کلاس `ComplexityPlugin` را تعریف کنید:

```typescript
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { Plugin } from '@nestjs/apollo';
import {
  ApolloServerPlugin,
  BaseContext,
  GraphQLRequestListener,
} from '@apollo/server';
import { GraphQLError } from 'graphql';
import {
  fieldExtensionsEstimator,
  getComplexity,
  simpleEstimator,
} from 'graphql-query-complexity';

@Plugin()
export class ComplexityPlugin implements ApolloServerPlugin {
  constructor(private gqlSchemaHost: GraphQLSchemaHost) {}

  async requestDidStart(): Promise<GraphQLRequestListener<BaseContext>> {
    const maxComplexity = 20;
    const { schema } = this.gqlSchemaHost;

    return {
      async didResolveOperation({ request, document }) {
        const complexity = getComplexity({
          schema,
          operationName: request.operationName,
          query: document,
          variables: request.variables,
          estimators: [
            fieldExtensionsEstimator(),
            simpleEstimator({ defaultComplexity: 1 }),
          ],
        });
        if (complexity > maxComplexity) {
          throw new GraphQLError(
            `Query is too complex: ${complexity}. Maximum allowed complexity: ${maxComplexity}`,
          );
        }
        console.log('Query Complexity:', complexity);
      },
    };
  }
}
```

برای نمونه، حداکثر Complexity مجاز روی `20` تنظیم شده است. مثال بالا از دو Estimator یعنی `fieldExtensionsEstimator` و `simpleEstimator` استفاده می‌کند:

- `fieldExtensionsEstimator`: مقدار Complexity تعریف‌شده برای هر Field در Schema شما را (از طریق `extensions` مربوط به Field) استخراج می‌کند
- `simpleEstimator`: یک Complexity ثابت برای هر Field برمی‌گرداند (به‌عنوان جایگزین برای Fieldهایی که Complexity تعریف‌شده ندارند استفاده می‌شود)

> info **نکته** به یاد داشته باشید که این کلاس را به آرایهٔ `providers` یکی از Moduleها اضافه کنید.

#### Complexity در سطح Field

پس از افزودن این Plugin، می‌توانید Complexity هر Field را با مشخص کردن Property `complexity` در Object گزینه‌های ارسالی به Decorator `@Field()` تعریف کنید:

```typescript
@Field({ complexity: 3 })
title: string;
```

به‌عنوان جایگزین، می‌توانید یک Estimator Function تعریف کنید:

```typescript
@Field({ complexity: (options: ComplexityEstimatorArgs) => ... })
title: string;
```

#### Complexity در سطح Query/Mutation

Decoratorهای `@Query()` و `@Mutation()` نیز Property `complexity` را در Object گزینه‌های خود می‌پذیرند:

```typescript
@Query(() => [Item], {
  complexity: (options: ComplexityEstimatorArgs) =>
    options.args.count * options.childComplexity,
})
items(@Args('count') count: number) {
  return this.itemsService.getItems({ count });
}
```
