### CLI Plugin

> warning **هشدار** این فصل تنها برای رویکرد Code First کاربرد دارد.

سیستم Metadata Reflection در TypeScript محدودیت‌هایی دارد که برای مثال، باعث می‌شود نتوان تشخیص داد یک کلاس چه Propertyهایی دارد یا یک Property مشخص اختیاری است یا الزامی. با این حال، برخی از این محدودیت‌ها در زمان Compile قابل رفع هستند. Nest یک Plugin فراهم می‌کند که فرایند Compile کردن TypeScript را بهبود می‌بخشد تا حجم کد تکراری مورد نیاز کاهش یابد.

> info **نکته** این Plugin به‌صورت **Opt-In** است. در صورت تمایل، می‌توانید همهٔ Decoratorها را به‌صورت دستی تعریف کنید یا تنها Decoratorهای مشخصی را در جاهایی که نیاز دارید قرار دهید.

#### نمای کلی

GraphQL Plugin به‌طور خودکار کارهای زیر را انجام می‌دهد:

- همهٔ Propertyهای کلاس‌های Input Object، Object Type و Args را با `@Field` نشانه‌گذاری می‌کند، مگر اینکه از `@HideField` استفاده شده باشد
- Property `nullable` را بر اساس علامت سؤال تنظیم می‌کند (برای مثال، `name?: string` مقدار `nullable: true` را تنظیم می‌کند)
- Property `type` را بر اساس Type تنظیم می‌کند (آرایه‌ها نیز پشتیبانی می‌شوند)
- بر اساس Commentها برای Propertyها توضیحات تولید می‌کند (اگر `introspectComments` روی `true` تنظیم شده باشد)

برای اینکه Plugin فایل‌ها را تحلیل کند، نام هر فایل **باید** یکی از پسوندهای زیر را داشته باشد: `['.input.ts', '.args.ts', '.entity.ts', '.model.ts']` (برای مثال، `author.entity.ts`). اگر از پسوند دیگری استفاده می‌کنید، رفتار Plugin را با گزینهٔ `typeFileNameSuffix` تنظیم کنید (در ادامه ببینید).

با آنچه تا اینجا بررسی کردیم، باید کد زیادی را تکرار کنید تا به پکیج بگویید Type شما چگونه باید در GraphQL تعریف شود. برای مثال، می‌توانید کلاس `Author` را به شکل زیر تعریف کنید:

```typescript
@@filename(authors/models/author.model)
@ObjectType()
export class Author {
  @Field(type => ID)
  id: number;

  @Field({ nullable: true })
  firstName?: string;

  @Field({ nullable: true })
  lastName?: string;

  @Field(type => [Post])
  posts: Post[];
}
```

اگرچه این موضوع در پروژه‌های متوسط مشکل بزرگی نیست، وقتی تعداد کلاس‌ها زیاد می‌شود، کد پرحجم می‌شود و نگهداری آن دشوار خواهد شد.

با فعال بودن GraphQL Plugin، تعریف کلاس بالا را می‌توان به شکل زیر نوشت:

```typescript
@@filename(authors/models/author.model)
@ObjectType()
export class Author {
  @Field(type => ID)
  id: number;
  firstName?: string;
  lastName?: string;
  posts: Post[];
}
```

این Plugin بر اساس **Abstract Syntax Tree** هنگام Compile Decoratorهای مناسب را اضافه می‌کند، بنابراین دیگر نیازی نیست Decoratorهای `@Field` را در سراسر کد پراکنده کنید.

> info **نکته** این Plugin به‌طور خودکار هر Property تعریف‌نشدهٔ GraphQL را تولید می‌کند. اگر نیاز به بازنویسی آن‌ها دارید، آن‌ها را به‌صورت صریح با `@Field()` تنظیم کنید.

#### Introspection روی Commentها

با فعال بودن قابلیت Introspection روی Commentها، CLI Plugin بر اساس Commentها برای Fieldها توضیحات تولید می‌کند.

برای مثال، Property `roles` را در نظر بگیرید:

```typescript
/**
 * A list of user's roles
 */
@Field(() => [String], {
  description: `A list of user's roles`
})
roles: string[];
```

در اینجا باید توضیحات را دو بار بنویسید. با فعال بودن `introspectComments`، CLI Plugin این Commentها را استخراج می‌کند و به‌طور خودکار برای Propertyها توضیحات فراهم می‌کند. در این صورت Field بالا را می‌توان به شکل زیر تعریف کرد:

```typescript
/**
 * A list of user's roles
 */
roles: string[];
```

#### استفاده از CLI Plugin

برای فعال کردن Plugin، فایل `nest-cli.json` را باز کنید (اگر از [Nest CLI](/cli/overview) استفاده می‌کنید) و پیکربندی `plugins` زیر را اضافه کنید:

```javascript
{
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "plugins": ["@nestjs/graphql"]
  }
}
```

برای سفارشی‌سازی رفتار Plugin از Property `options` استفاده کنید:

```javascript
{
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "plugins": [
      {
        "name": "@nestjs/graphql",
        "options": {
          "typeFileNameSuffix": [".input.ts", ".args.ts"],
          "introspectComments": true
        }
      }
    ]
  }
}

```

Property `options` گزینه‌های زیر را می‌پذیرد:

```typescript
export interface PluginOptions {
  typeFileNameSuffix?: string | string[];
  introspectComments?: boolean;
  esmCompatible?: boolean;
  debug?: boolean;
}
```

<table>
  <tr>
    <th>گزینه</th>
    <th>پیش‌فرض</th>
    <th>توضیحات</th>
  </tr>
  <tr>
    <td><code>typeFileNameSuffix</code></td>
    <td><code>['.input.ts', '.args.ts', '.entity.ts', '.model.ts']</code></td>
    <td>پسوند فایل‌هایی که حاوی Typeهای GraphQL هستند</td>
  </tr>
  <tr>
    <td><code>introspectComments</code></td>
    <td><code>false</code></td>
    <td>اگر روی <code>true</code> تنظیم شود، Plugin بر اساس Commentها برای Propertyها توضیحات تولید می‌کند</td>
  </tr>
  <tr>
    <td><code>esmCompatible</code></td>
    <td>استنتاج‌شده از قالب Module هر فایل</td>
    <td>اگر روی <code>true</code> تنظیم شود، Plugin کد سازگار با ESM تولید می‌کند (بدون فراخوانی‌های <code>require()</code> و با افزودن پسوند خروجی به Importهای نسبی).</td>
  </tr>
  <tr>
    <td><code>debug</code></td>
    <td><code>false</code></td>
    <td>اگر روی <code>true</code> تنظیم شود، Plugin پیام‌های عیب‌یابی را Log می‌کند (برای مثال، وقتی با یک Type مواجه شود که Export نشده است)</td>
  </tr>
</table>

اگر از CLI استفاده نمی‌کنید و به‌جای آن یک پیکربندی سفارشی `webpack` دارید، می‌توانید از این Plugin در ترکیب با `ts-loader` استفاده کنید:

```javascript
getCustomTransformers: (program) => ({
  before: [require('@nestjs/graphql/plugin').before({}, program)]
}),
```

#### SWC Builder

برای پیکربندی‌های استاندارد (غیر Monorepo)، استفاده از CLI Pluginها همراه با SWC Builder نیازمند فعال بودن Type Checking است، همان‌طور که در بخش [Type Checking در SWC](/recipes/swc#type-checking) توضیح داده شده است.

```bash
$ nest start -b swc --type-check
```

برای پیکربندی‌های Monorepo، دستورالعمل‌های بخش [Monorepo و CLI Pluginها](/recipes/swc#monorepo-and-cli-plugins) را دنبال کنید.

```bash
$ npx ts-node src/generate-metadata.ts
# OR npx ts-node apps/{YOUR_APP}/src/generate-metadata.ts
```

سپس فایل Serialized Metadata را در پیکربندی `GraphQLModule` بارگذاری کنید، همان‌طور که در زیر نشان داده شده است:

```typescript
import metadata from './metadata.js'; // <-- file auto-generated by the "PluginMetadataGenerator"

GraphQLModule.forRoot<...>({
  ..., // other options
  metadata,
}),
```

#### یکپارچه‌سازی با `ts-jest` (Testهای E2E)

هنگام اجرای Testهای E2E با فعال بودن این Plugin، ممکن است در Compile کردن Schema با مشکل مواجه شوید. برای مثال، یکی از رایج‌ترین خطاها این است:

```json
Object type <name> must define one or more fields.
```

این اتفاق به این دلیل رخ می‌دهد که پیکربندی `jest`، Plugin `@nestjs/graphql/plugin` را در هیچ جایی Import نمی‌کند.

برای رفع این مشکل، فایل زیر را در پوشهٔ Testهای E2E خود ایجاد کنید:

```javascript
const transformer = require('@nestjs/graphql/plugin');

module.exports.name = 'nestjs-graphql-transformer';
// you should change the version number anytime you change the configuration below - otherwise, jest will not detect changes
module.exports.version = 1;

module.exports.factory = (cs) => {
  return transformer.before(
    {
      // @nestjs/graphql/plugin options (can be empty)
    },
    cs.program, // "cs.tsCompiler.program" for older versions of Jest (<= v27)
  );
};
```

پس از انجام این کار، AST Transformer را در فایل پیکربندی `jest` خود Import کنید. به‌طور پیش‌فرض (در برنامهٔ اولیه)، فایل پیکربندی Testهای E2E در پوشهٔ `test` قرار دارد و `jest-e2e.json` نام دارد.

```json
{
  ... // other configuration
  "globals": {
    "ts-jest": {
      "astTransformers": {
        "before": ["<path to the file created above>"]
      }
    }
  }
}
```

اگر از `jest@^29` یا بالاتر استفاده می‌کنید، به‌جای آن از کد زیر استفاده کنید، زیرا رویکرد قبلی منسوخ شده است.

```json
{
  ... // other configuration
  "transform": {
    "^.+\\.(t|j)s$": [
      "ts-jest",
      {
        "astTransformers": {
          "before": ["<path to the file created above>"]
        }
      }
    ]
  }
}
```
