### Extensionها

> warning **هشدار** این فصل تنها برای رویکرد Code First کاربرد دارد.

Extensionها یک **قابلیت پیشرفته و سطح‌پایین** هستند که به شما اجازه می‌دهند داده‌های دلخواه را در پیکربندی Typeها تعریف کنید. متصل کردن Metadata سفارشی به برخی Fieldها به شما امکان می‌دهد راه‌حل‌های پیشرفته‌تر و عمومی‌تری بسازید. برای مثال، با Extensionها می‌توانید نقش‌های مورد نیاز برای دسترسی به Fieldهای مشخص را تعریف کنید. کد شما می‌تواند این نقش‌ها را در Runtime بخواند تا تشخیص دهد آیا فراخوانی‌کننده برای بازیابی یک Field خاص مجوز کافی دارد یا نه.

#### افزودن Metadata سفارشی

برای متصل کردن Metadata سفارشی به یک Field، از Decorator `@Extensions()`، که از پکیج `@nestjs/graphql` Export شده است، استفاده کنید:

```typescript
@Field()
@Extensions({ role: Role.ADMIN })
password: string;
```

در مثال بالا، مقدار `Role.ADMIN` را به Property `role` در Metadata اختصاص دادیم. `Role` یک Enum در TypeScript است که همهٔ نقش‌های کاربری موجود در سیستم ما را گروه‌بندی می‌کند.

علاوه بر Fieldها، می‌توانید از Decorator `@Extensions()` در سطح کلاس و در سطح متد (برای مثال، روی یک Query Handler) نیز استفاده کنید.

#### استفاده از Metadata سفارشی

منطقی که از Metadata سفارشی استفاده می‌کند می‌تواند به هر اندازه که نیاز است پیچیده باشد. برای مثال، می‌توانید یک Interceptor بسازید که رویدادها را به‌ازای هر بار فراخوانی متد ذخیره یا Log کند، یا یک [Field Middleware](/graphql/field-middleware) بسازید که نقش‌های مورد نیاز برای بازیابی یک Field را با مجوزهای فراخوانی‌کننده تطبیق دهد (یک سیستم مجوزدهی در سطح Field).

برای نمونه، `checkRoleMiddleware` را تعریف می‌کنیم که نقش یک کاربر (که اینجا به‌صورت ثابت مقداردهی شده است) را با نقش مورد نیاز برای دسترسی به یک Field هدف مقایسه می‌کند:

```typescript
export const checkRoleMiddleware: FieldMiddleware = async (
  ctx: MiddlewareContext,
  next: NextFn,
) => {
  const info = ctx.info!;
  const { extensions } = info.parentType.getFields()[info.fieldName];

  /**
   * In a real-world application, the "userRole" variable
   * should represent the caller's (user) role (e.g., read from "ctx.context").
   */
  const userRole = Role.USER;
  if (userRole !== extensions.role) {
    // or "return null" to hide the value instead
    throw new ForbiddenException(
      `User does not have sufficient permissions to access "${info.fieldName}" field.`,
    );
  }
  return next();
};
```

پس از تعریف آن، Middleware را برای Field `password` ثبت کنید:

```typescript
@Field({ middleware: [checkRoleMiddleware] })
@Extensions({ role: Role.ADMIN })
password: string;
```
