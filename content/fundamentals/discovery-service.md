### Discovery Service

`DiscoveryService` که در پکیج `@nestjs/core` ارائه می‌شود، به شما امکان می‌دهد Providerها، Controllerها و Metadata آن‌ها را به‌صورت پویا درون یک برنامهٔ NestJS بررسی و بازیابی کنید. این قابلیت به‌ویژه هنگام ساخت Pluginها، Decoratorها یا قابلیت‌های پیشرفته‌ای که بر Introspection در Runtime متکی هستند، کاربردی است و امکان ساخت معماری‌های انعطاف‌پذیرتر و ماژولارتر با رفتار خودکار و پویا را فراهم می‌کند.

#### شروع کار

در هر Module که می‌خواهید از `DiscoveryService` استفاده کنید، ابتدا `DiscoveryModule` را Import کنید. این کار Service را برای Dependency Injection در دسترس قرار می‌دهد:

```typescript
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { ExampleService } from './example.service.js';

@Module({
  imports: [DiscoveryModule],
  providers: [ExampleService],
})
export class ExampleModule {}
```

پس از تنظیم Module، می‌توانید `DiscoveryService` را به هر یک از Providerهایی که به کشف پویا نیاز دارند، تزریق کنید:

```typescript
@@filename(example.service)
@Injectable()
export class ExampleService {
  constructor(private readonly discoveryService: DiscoveryService) {}
}
@@switch
@Injectable()
@Dependencies(DiscoveryService)
export class ExampleService {
  constructor(discoveryService) {
    this.discoveryService = discoveryService;
  }
}
```

#### کشف Providerها و Controllerها

یکی از قابلیت‌های کلیدی `DiscoveryService` بازیابی تمام Providerهای ثبت‌شده در برنامه است که برای پردازش پویای Providerها بر اساس شرایط خاص مفید است. قطعهٔ کد زیر تمام Providerها را بازیابی می‌کند:

```typescript
const providers = this.discoveryService.getProviders();
console.log(providers);
```

هر شیء بازگشتی یک `InstanceWrapper` است که اطلاعاتی مانند Instance، Token و کلاس (`metatype`) مربوط به Provider را در بر دارد. به‌طور مشابه، برای بازیابی تمام Controllerهای ثبت‌شده در برنامه از کد زیر استفاده کنید:

```typescript
const controllers = this.discoveryService.getControllers();
console.log(controllers);
```

این کار زمانی مفید است که Controllerها باید به‌صورت پویا پردازش شوند؛ برای نمونه، در ردیابی Analytics یا سازوکارهای ثبت خودکار.

هر دو متد یک شیء اختیاری حاوی گزینه‌ها می‌پذیرند. برای محدود کردن کشف به Moduleهای مشخص، آرایهٔ `include` شامل کلاس‌های آن Moduleها را ارسال کنید:

```typescript
const providers = this.discoveryService.getProviders({
  include: [CatsModule],
});
```

#### استخراج Metadata

علاوه بر کشف Providerها و Controllerها، `DiscoveryService`، Metadata پیوست‌شده به این Componentها را نیز بازیابی می‌کند. این قابلیت به‌ویژه هنگام کار با Decoratorهای سفارشی که Metadata را در Runtime ذخیره می‌کنند، ارزشمند است.

برای نمونه، یک Decorator سفارشی را در نظر بگیرید که برای برچسب‌گذاری Providerها با Metadata خاص به کار می‌رود:

```typescript
import { DiscoveryService } from '@nestjs/core';

export const FeatureFlag = DiscoveryService.createDecorator();
```

اعمال این Decorator روی یک Service، Metadata را ذخیره می‌کند تا بعداً بتوان آن را Query کرد:

```typescript
import { Injectable } from '@nestjs/common';
import { FeatureFlag } from './custom-metadata.decorator.js';

@Injectable()
@FeatureFlag('experimental')
export class CustomService {}
```

پس از آنکه Metadata به این شیوه به Providerها پیوست شد، می‌توانید از `DiscoveryService` برای فیلتر کردن Providerها بر اساس Metadata اختصاص‌یافته استفاده کنید. قطعهٔ کد زیر یک Provider را که با مقدار Metadata مشخصی برچسب‌گذاری شده است، بازیابی می‌کند:

```typescript
const providers = this.discoveryService.getProviders();

const [provider] = providers.filter(
  (item) =>
    this.discoveryService.getMetadataByDecorator(FeatureFlag, item) ===
    'experimental',
);

console.log(
  'Providers with the "experimental" feature flag metadata:',
  provider,
);
```

Decoratorهایی که با `DiscoveryService.createDecorator()` ساخته می‌شوند، Classهایی را که روی آن‌ها اعمال می‌شوند نیز ثبت می‌کنند؛ بنابراین می‌توانید به‌جای فیلتر کردن دستی تمام Providerها، با ارسال `KEY` آن Decorator به‌عنوان گزینهٔ `metadataKey`، تنها همان کلاس‌ها را بازیابی کنید:

```typescript
const providers = this.discoveryService.getProviders({
  metadataKey: FeatureFlag.KEY,
});
```

همین Decorator را می‌توان روی متد‌ها نیز اعمال کرد. برای خواندن Metadata در سطح متد، نام متد را به‌عنوان آرگومان سوم به `getMetadataByDecorator()` ارسال کنید.

#### جمع‌بندی

`DiscoveryService` در برنامه‌های NestJS، امکان Introspection در Runtime را فراهم می‌کند. این Service با کشف پویای Providerها، Controllerها و Metadata آن‌ها، یکی از اجزای سازندهٔ Frameworkهای توسعه‌پذیر، Pluginها و قابلیت‌های مبتنی بر خودکارسازی است؛ چه به اسکن و پردازش Providerها نیاز داشته باشید، چه به استخراج Metadata برای پردازش‌های بعدی و چه به ساخت معماری‌های ماژولار.
