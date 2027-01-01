### Mapped Typeها

> warning **هشدار** این فصل تنها برای رویکرد Code First کاربرد دارد.

هنگام ساخت قابلیت‌هایی مانند CRUD (Create/Read/Update/Delete)، اغلب مفید است که نسخه‌های مختلفی از یک Entity Type پایه بسازید. Nest چند Utility Function فراهم می‌کند که تبدیل‌های Type را انجام می‌دهند تا این کار ساده‌تر شود.

#### Partial

هنگام ساخت Typeهای اعتبارسنجی ورودی (که Data Transfer Object یا DTO نیز نامیده می‌شوند)، اغلب مفید است که نسخه‌های **create** و **update** را روی یک Type واحد بسازید. برای مثال، نسخهٔ **create** ممکن است به همهٔ Fieldها نیاز داشته باشد، درحالی‌که نسخهٔ **update** ممکن است همهٔ Fieldها را اختیاری کند.

Nest برای ساده‌تر کردن این کار و به حداقل رساندن کدهای تکراری، Utility Function `PartialType()` را فراهم می‌کند.

Function `PartialType()` یک Type (کلاس) برمی‌گرداند که در آن همهٔ Propertyهای Type ورودی اختیاری‌اند. برای مثال، فرض کنید یک Type **create** به شکل زیر داریم:

```typescript
@InputType()
class CreateUserInput {
  @Field()
  email: string;

  @Field()
  password: string;

  @Field()
  firstName: string;
}
```

به‌طور پیش‌فرض، همهٔ این Fieldها الزامی هستند. برای ساخت یک Type با همان Fieldها به‌گونه‌ای که هر کدام اختیاری باشند، از `PartialType()` استفاده کنید و مرجع کلاس (`CreateUserInput`) را به‌عنوان آرگومان ارسال کنید:

```typescript
@InputType()
export class UpdateUserInput extends PartialType(CreateUserInput) {}
```

> info **نکته** Function `PartialType()` از پکیج `@nestjs/graphql` Import می‌شود.

Function `PartialType()` یک آرگومان دوم اختیاری نیز می‌پذیرد: مرجعی به یک Decorator Factory. از آن برای تغییر Decorator اعمال‌شده روی کلاس حاصل (فرزند) استفاده کنید. اگر آن را مشخص نکنید، کلاس فرزند در عمل از همان Decorator متعلق به کلاس **والد** (کلاس ارجاع‌شده در آرگومان اول) استفاده می‌کند. در مثال بالا، از `CreateUserInput` ارث‌بری می‌کنیم که با Decorator `@InputType()` نشانه‌گذاری شده است. ازآنجاکه می‌خواهیم با `UpdateUserInput` طوری رفتار شود که گویی آن نیز با `@InputType()` نشانه‌گذاری شده است، نیازی به ارسال `InputType` به‌عنوان آرگومان دوم نداشتیم. اگر Typeهای والد و فرزند متفاوت باشند (برای مثال، والد با `@ObjectType()` نشانه‌گذاری شده باشد)، `InputType` را به‌عنوان آرگومان دوم ارسال کنید:

```typescript
@InputType()
export class UpdateUserInput extends PartialType(User, InputType) {}
```

به‌جای یک Decorator Factory، می‌توانید یک Object از گزینه‌ها را به‌عنوان آرگومان دوم ارسال کنید. این Object، Property `decorator`، گزینهٔ `omitDefaultValues` (برای حذف مقادیر پیش‌فرض به‌ارث‌رسیده از Fieldهای والد، آن را روی `true` تنظیم کنید) و `skipNullProperties` (به‌طور پیش‌فرض `true` است؛ آن را روی `false` تنظیم کنید تا تنها از اعتبارسنجی مقادیر `undefined` صرف‌نظر شود و مقادیر `null` همچنان اعتبارسنجی شوند) را می‌پذیرد.

#### Pick

Function `PickType()` یک Type (کلاس) جدید را با انتخاب مجموعه‌ای از Propertyها از یک Type ورودی می‌سازد. برای مثال، فرض کنید با یک Type به شکل زیر شروع می‌کنیم:

```typescript
@InputType()
class CreateUserInput {
  @Field()
  email: string;

  @Field()
  password: string;

  @Field()
  firstName: string;
}
```

می‌توانید مجموعه‌ای از Propertyها را از این کلاس با استفاده از Utility Function `PickType()` انتخاب کنید:

```typescript
@InputType()
export class UpdateEmailInput extends PickType(CreateUserInput, [
  'email',
] as const) {}
```

> info **نکته** Function `PickType()` از پکیج `@nestjs/graphql` Import می‌شود.

#### Omit

Function `OmitType()` یک Type را با انتخاب همهٔ Propertyهای یک Type ورودی و سپس حذف مجموعهٔ مشخصی از کلیدها می‌سازد. برای مثال، فرض کنید با یک Type به شکل زیر شروع می‌کنیم:

```typescript
@InputType()
class CreateUserInput {
  @Field()
  email: string;

  @Field()
  password: string;

  @Field()
  firstName: string;
}
```

همان‌طور که در زیر نشان داده شده است، می‌توانید یک Type مشتق‌شده تولید کنید که همهٔ Propertyها **به‌جز** `email` را دارد. در اینجا، آرگومان دوم `OmitType()` آرایه‌ای از نام‌های Property است.

```typescript
@InputType()
export class UpdateUserInput extends OmitType(CreateUserInput, [
  'email',
] as const) {}
```

> info **نکته** Function `OmitType()` از پکیج `@nestjs/graphql` Import می‌شود.

#### Intersection

Function `IntersectionType()` دو Type را در یک Type (کلاس) جدید ترکیب می‌کند. برای مثال، فرض کنید با دو Type به شکل زیر شروع می‌کنیم:

```typescript
@InputType()
class CreateUserInput {
  @Field()
  email: string;

  @Field()
  password: string;
}

@ObjectType()
export class AdditionalUserInfo {
  @Field()
  firstName: string;

  @Field()
  lastName: string;
}
```

می‌توانید یک Type جدید تولید کنید که همهٔ Propertyهای هر دو Type را ترکیب می‌کند:

```typescript
@InputType()
export class UpdateUserInput extends IntersectionType(
  CreateUserInput,
  AdditionalUserInfo,
) {}
```

> info **نکته** Function `IntersectionType()` از پکیج `@nestjs/graphql` Import می‌شود.

#### Composition

Utility Functionهای نگاشت Type قابل ترکیب هستند. برای مثال، کد زیر یک Type (کلاس) تولید می‌کند که همهٔ Propertyهای Type `CreateUserInput` به‌جز `email` را دارد و همهٔ آن‌ها اختیاری‌اند:

```typescript
@InputType()
export class UpdateUserInput extends PartialType(
  OmitType(CreateUserInput, ['email'] as const),
) {}
```

#### ساخت Mapped Type اختصاصی

Mapped Typeهای داخلی بر پایهٔ Function `getFieldsAndDecoratorForType()` ساخته شده‌اند و می‌توانید از آن برای نوشتن نسخهٔ اختصاصی خودتان استفاده کنید. این Function، Fieldهای یک کلاس نشانه‌گذاری‌شده با `@ObjectType()`، `@InputType()`، `@InterfaceType()` یا `@ArgsType()` (از جمله Fieldهای به‌ارث‌رسیده) را همراه با Decorator کلاس متناسب با نوع آن برمی‌گرداند. برای مثال، Helper زیر هر Field از یک Type را به یک List اختیاری تبدیل می‌کند که برای Inputهای فیلتر کاربردی است:

```typescript
import { Type } from '@nestjs/common';
import { Field, getFieldsAndDecoratorForType, InputType } from '@nestjs/graphql';

export function FilterType<T>(classRef: Type<T>) {
  const { fields } = getFieldsAndDecoratorForType(classRef);

  @InputType({ isAbstract: true })
  abstract class FilterInput {}

  for (const field of fields) {
    const type = field.typeFn();
    Field(() => [type], { nullable: true })(FilterInput.prototype, field.name);
  }
  return FilterInput as Type<{ [K in keyof T]?: T[K][] }>;
}

@InputType()
export class RecipeFilter extends FilterType(Recipe) {}
```

> warning **هشدار** Metadata بازگشتی Field با Schema Builder به اشتراک گذاشته می‌شود. با آن به‌صورت فقط‌خواندنی رفتار کنید و کپی‌هایی از گزینه‌ها (برای مثال، `{{ '{' }} ...field.options {{ '}' }}`) را به `@Field()` ارسال کنید. یک کلاس بدون GraphQL Type Decorator باعث می‌شود `getFieldsAndDecoratorForType()` خطای `UnableToFindFieldsError` پرتاب کند.
