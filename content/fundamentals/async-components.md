### Providerهای Asynchronous

گاهی باید راه‌اندازی برنامه تا تکمیل یک یا چند **عملیات Asynchronous** به تعویق بیفتد. برای نمونه، ممکن است نخواهید پیش از برقراری اتصال به پایگاه داده، پذیرش Requestها را آغاز کنید. Providerهای Asynchronous این امکان را برای شما فراهم می‌کنند.

برای ساخت این نوع Provider، از `async/await` همراه با Syntax مربوط به `useFactory` استفاده کنید. این Factory یک `Promise` برمی‌گرداند و Factory Function می‌تواند برای عملیات Asynchronous از `await` استفاده کند. Nest پیش از نمونه‌سازی از هر Class وابسته به این نوع Provider (که آن را تزریق می‌کند)، منتظر Resolve شدن Promise می‌ماند.

```typescript
{
  provide: 'ASYNC_CONNECTION',
  useFactory: async () => {
    const connection = await createConnection(options);
    return connection;
  },
}
```

> info **نکته** دربارهٔ Syntax مربوط به Providerهای سفارشی در فصل [Providerهای سفارشی](/fundamentals/custom-providers) بیشتر بخوانید.

#### تزریق

Providerهای Asynchronous نیز مانند هر Provider دیگری، از طریق Tokenهای خود به سایر Componentها تزریق می‌شوند. در مثال بالا، از `@Inject('ASYNC_CONNECTION')` استفاده می‌کنید.
