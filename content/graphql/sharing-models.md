### اشتراک‌گذاری Modelها

> warning **هشدار** این فصل فقط برای رویکرد Code First کاربرد دارد.

یکی از بزرگ‌ترین مزایای استفاده از TypeScript برای Backend پروژهٔ شما، امکان استفادهٔ مجدد از همان Modelها در یک برنامهٔ Frontend مبتنی بر TypeScript از طریق یک پکیج مشترک TypeScript است.

با این حال، برای نشانه‌گذاری Modelهایی که با رویکرد Code First ساخته می‌شوند، از تعداد زیادی Decorator مرتبط با GraphQL استفاده می‌شود. این Decoratorها در Frontend کاربردی ندارند و به کارایی آن آسیب می‌زنند.

#### استفاده از Model Shim

برای حل این مشکل، Nest یک «Shim» فراهم می‌کند که Decoratorهای اصلی را با کد بی‌اثر جایگزین می‌کند. پکیج `@nestjs/graphql` این Shim را از طریق Export Condition `browser` در دسترس قرار می‌دهد؛ بنابراین Bundlerهایی که آن شرط را برای Buildهای مرورگر Resolve می‌کنند (برای مثال، webpack با Target `web`) آن را به‌طور خودکار انتخاب می‌کنند.

اگر Bundler شما شرط `browser` را Resolve نمی‌کند، یک Alias میان پکیج `@nestjs/graphql` و این Shim پیکربندی کنید. برای مثال، با webpack:

```typescript
resolve: { // see: https://webpack.js.org/configuration/resolve/
  alias: {
      "@nestjs/graphql": path.resolve(__dirname, "../node_modules/@nestjs/graphql/dist/extra/graphql-model-shim")
  }
}
```

> info **نکته** پکیج [TypeORM](/data/typeorm) یک [Model Shim](https://github.com/typeorm/typeorm/blob/master/packages/typeorm/extra/typeorm-model-shim.js) مشابه فراهم می‌کند.
