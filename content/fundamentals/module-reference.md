### Module Reference

Nest با ارائهٔ Class `ModuleRef` این امکان را فراهم می‌کند که فهرست داخلی Providerها را پیمایش کنید و با استفاده از Injection Token هر Provider به‌عنوان کلید جست‌وجو، ارجاعی به آن به دست آورید. همچنین با `ModuleRef` می‌توانید هم Providerهای Static و هم Providerهای Scoped را به‌صورت پویا نمونه‌سازی کنید. `ModuleRef` را مانند هر وابستگی دیگری به یک Class تزریق کنید:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService {
  constructor(private moduleRef: ModuleRef) {}
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }
}
```

> info **نکته** Class `ModuleRef` از Package `@nestjs/core` Import می‌شود.

#### بازیابی Instanceها

Instance مربوط به `ModuleRef` (که از این پس به آن **Module Reference** می‌گوییم) یک Method به نام `get()` دارد. به‌صورت پیش‌فرض، این Method با استفاده از یک Injection Token یا نام Class، یک Provider، Controller یا Injectable (برای نمونه یک Guard یا Interceptor) را برمی‌گرداند که در *Module فعلی* ثبت و نمونه‌سازی شده باشد. اگر Instance پیدا نشود، یک Exception پرتاب می‌شود.

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService implements OnModuleInit {
  private service: Service;
  constructor(private moduleRef: ModuleRef) {}

  onModuleInit() {
    this.service = this.moduleRef.get(Service);
  }
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }

  onModuleInit() {
    this.service = this.moduleRef.get(Service);
  }
}
```

> warning **هشدار** نمی‌توانید Providerهای Scoped (Transient یا Request-scoped، از جمله Providerهایی که به‌طور ضمنی از طریق وابستگی‌هایشان Request-scoped شده‌اند) را با Method `get()` بازیابی کنید. به‌جای آن، از تکنیکی استفاده کنید که در ادامه، در بخش <a href="/fundamentals/module-ref#resolving-scoped-providers">Resolve کردن Providerهای Scoped</a> توضیح داده شده است. نحوهٔ کنترل Scopeها را در فصل [Injection Scopeها](/fundamentals/injection-scopes) ببینید.

برای بازیابی یک Provider از Context سراسری (برای نمونه، اگر Provider در Module دیگری ثبت شده باشد)، گزینهٔ `{{ '{' }} strict: false {{ '}' }}` را به‌عنوان آرگومان دوم به `get()` ارسال کنید.

```typescript
this.moduleRef.get(Service, { strict: false });
```

#### Resolve کردن Providerهای Scoped

برای اینکه یک Scoped Provider (Transient یا Request-scoped) را به‌صورت پویا Resolve کنید، از Method `resolve()` استفاده کنید و Injection Token آن Provider را به‌عنوان آرگومان ارسال کنید.

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService implements OnModuleInit {
  private transientService: TransientService;
  constructor(private moduleRef: ModuleRef) {}

  async onModuleInit() {
    this.transientService = await this.moduleRef.resolve(TransientService);
  }
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }

  async onModuleInit() {
    this.transientService = await this.moduleRef.resolve(TransientService);
  }
}
```

Method `resolve()` یک Instance یکتا از Provider را از **DI Container Sub-tree** اختصاصی خودش برمی‌گرداند. هر Sub-tree یک **شناسهٔ Context** یکتا دارد؛ بنابراین اگر این Method را بیش از یک بار فراخوانی کنید و ارجاع Instanceها را مقایسه کنید، می‌بینید که با یکدیگر برابر نیستند.

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService implements OnModuleInit {
  constructor(private moduleRef: ModuleRef) {}

  async onModuleInit() {
    const transientServices = await Promise.all([
      this.moduleRef.resolve(TransientService),
      this.moduleRef.resolve(TransientService),
    ]);
    console.log(transientServices[0] === transientServices[1]); // false
  }
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }

  async onModuleInit() {
    const transientServices = await Promise.all([
      this.moduleRef.resolve(TransientService),
      this.moduleRef.resolve(TransientService),
    ]);
    console.log(transientServices[0] === transientServices[1]); // false
  }
}
```

برای دریافت یک Instance واحد در چندین فراخوانی `resolve()` و اطمینان از اینکه همگی از همان DI Container Sub-tree تولیدشده به‌طور مشترک استفاده می‌کنند، یک شناسهٔ Context به Method `resolve()` ارسال کنید. برای تولید یک شناسهٔ Context از Class `ContextIdFactory` استفاده کنید: Method `create()` این Class یک شناسهٔ یکتای جدید برمی‌گرداند.

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService implements OnModuleInit {
  constructor(private moduleRef: ModuleRef) {}

  async onModuleInit() {
    const contextId = ContextIdFactory.create();
    const transientServices = await Promise.all([
      this.moduleRef.resolve(TransientService, contextId),
      this.moduleRef.resolve(TransientService, contextId),
    ]);
    console.log(transientServices[0] === transientServices[1]); // true
  }
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }

  async onModuleInit() {
    const contextId = ContextIdFactory.create();
    const transientServices = await Promise.all([
      this.moduleRef.resolve(TransientService, contextId),
      this.moduleRef.resolve(TransientService, contextId),
    ]);
    console.log(transientServices[0] === transientServices[1]); // true
  }
}
```

> info **نکته** Class `ContextIdFactory` از Package `@nestjs/core` Import می‌شود.

#### ثبت Provider مربوط به `REQUEST`

شناسه‌های Context که به‌صورت دستی (با `ContextIdFactory.create()`) تولید شده‌اند، بیانگر DI Sub-treeهایی هستند که در آن‌ها Provider مربوط به `REQUEST` برابر با `undefined` است؛ زیرا سیستم Dependency Injection در Nest این Sub-treeها را نمونه‌سازی و مدیریت نمی‌کند.

برای ثبت یک شیء `REQUEST` سفارشی در یک DI Sub-tree که به‌صورت دستی ساخته شده است، از Method `ModuleRef#registerRequestByContextId()` استفاده کنید:

```typescript
const contextId = ContextIdFactory.create();
this.moduleRef.registerRequestByContextId(/* YOUR_REQUEST_OBJECT */, contextId);
```

#### دریافت Sub-tree فعلی

گاهی ممکن است بخواهید درون یک **Request Context**، یک Instance از یک Request-scoped Provider را Resolve کنید. فرض کنید `CatsService` به‌صورت Request-scoped است و می‌خواهید Instance مربوط به `CatsRepository` را، که آن هم یک Request-scoped Provider است، Resolve کنید. برای استفادهٔ مشترک از همان DI Container Sub-tree، باید به‌جای تولید یک شناسهٔ جدید (برای نمونه با Method `ContextIdFactory.create()`، همان‌طور که در بالا نشان داده شد)، شناسهٔ Context فعلی را دریافت کنید. برای دریافت شناسهٔ Context فعلی، ابتدا شیء Request را با Decorator `@Inject()` تزریق کنید:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService {
  constructor(
    @Inject(REQUEST) private request: Record<string, unknown>,
  ) {}
}
@@switch
@Injectable()
@Dependencies(REQUEST)
export class CatsService {
  constructor(request) {
    this.request = request;
  }
}
```

> info **نکته** دربارهٔ Request Provider در بخش [Request Provider](/fundamentals/injection-scopes#request-provider) از فصل Injection Scopeها بیشتر بخوانید.

اکنون از Method `getByRequest()` در Class `ContextIdFactory` برای دریافت شناسهٔ Context مرتبط با شیء Request استفاده کنید و آن را به فراخوانی `resolve()` ارسال کنید:

```typescript
const contextId = ContextIdFactory.getByRequest(this.request);
const catsRepository = await this.moduleRef.resolve(CatsRepository, contextId);
```

#### نمونه‌سازی پویا از Classهای سفارشی

برای نمونه‌سازی پویا از Classهایی که **پیش‌تر به‌عنوان Provider ثبت نشده‌اند**، از Method `create()` در Module Reference استفاده کنید:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService implements OnModuleInit {
  private catsFactory: CatsFactory;
  constructor(private moduleRef: ModuleRef) {}

  async onModuleInit() {
    this.catsFactory = await this.moduleRef.create(CatsFactory);
  }
}
@@switch
@Injectable()
@Dependencies(ModuleRef)
export class CatsService {
  constructor(moduleRef) {
    this.moduleRef = moduleRef;
  }

  async onModuleInit() {
    this.catsFactory = await this.moduleRef.create(CatsFactory);
  }
}
```

این تکنیک به شما امکان می‌دهد Classهای مختلف را به‌صورت شرطی و خارج از Container خود Framework نمونه‌سازی کنید.

<app-banner-observe></app-banner-observe>
