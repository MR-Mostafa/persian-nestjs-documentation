### تست‌نویسی

تست‌نویسی خودکار بخش ضروری هر پروژهٔ جدی توسعهٔ نرم‌افزار است. خودکارسازی تکرار سریع تست‌های منفرد یا Test Suiteها را در طول توسعه آسان می‌کند و کمک می‌کند مطمئن شوید نسخه‌های منتشرشده به اهداف کیفیت و کارایی دست می‌یابند. این رویکرد پوشش تست را افزایش می‌دهد، حلقهٔ بازخورد سریع‌تری در اختیار توسعه‌دهندگان می‌گذارد و تضمین می‌کند که تست‌ها در نقاط حساس چرخهٔ حیات توسعه، مانند ثبت تغییرات در Source Control، یکپارچه‌سازی قابلیت‌ها و انتشار نسخه، اجرا شوند.

این تست‌ها انواع مختلفی را در بر می‌گیرند، از جمله Unit Testها، End-to-End (E2E) Testها و Integration Testها. با وجود روشن بودن مزایای این تست‌ها، راه‌اندازی آن‌ها می‌تواند خسته‌کننده باشد. Nest از بهترین شیوه‌های توسعه، از جمله تست‌نویسی مؤثر، پشتیبانی می‌کند و ویژگی‌های زیر را برای کمک به توسعه‌دهندگان و تیم‌ها در ساخت و خودکارسازی تست‌ها ارائه می‌دهد. Nest:

- ساختار اولیهٔ Unit Testهای پیش‌فرض را برای Componentها و E2E Testها را برای برنامه‌ها به‌طور خودکار ایجاد می‌کند
- ابزارهای پیش‌فرض فراهم می‌کند (مانند یک Test Runner که یک Loader ایزوله برای Module یا برنامه می‌سازد)
- یکپارچه‌سازی با [Vitest](https://vitest.dev/) و [Supertest](https://github.com/visionmedia/supertest) را ارائه می‌دهد و در عین حال به ابزار تست خاصی وابسته نمی‌ماند
- سیستم Dependency Injection خود را در محیط تست در دسترس قرار می‌دهد تا بتوانید بدون پیکربندی اضافی Componentها را Mock کنید

می‌توانید از هر **Testing Framework** دلخواهی استفاده کنید، زیرا Nest شما را به هیچ ابزار خاصی محدود نمی‌کند. بخش‌های مورد نیاز خود (مانند Test Runner) را جایگزین کنید و همچنان از امکانات آمادهٔ تست Nest بهره‌مند شوید.

> info **نکته** پروژه‌های تازه ایجادشده به‌صورت پیش‌فرض از Vitest استفاده می‌کنند. APIهای تست ارائه‌شده توسط Nest به یک Test Runner خاص وابسته نیستند، بنابراین همین الگوها با ابزارهای دیگر نیز کار می‌کنند.

#### نصب

برای شروع، پکیج مورد نیاز را نصب کنید:

```bash
$ npm i --save-dev @nestjs/testing
```

#### Unit Testing

مثال زیر دو کلاس `CatsController` و `CatsService` را با [Vitest](https://vitest.dev/) تست می‌کند. Vitest نقش Test Runner را بر عهده دارد و همچنین توابع Assertion و ابزارهای Test Double را برای Mocking، Spying و Stubbing فراهم می‌کند. این تست ساده، نمونه‌های کلاس‌ها را به‌صورت دستی ایجاد می‌کند و بررسی می‌کند که Controller و Service قرارداد API خود را رعایت می‌کنند.

```typescript
@@filename(cats.controller.spec)
import { vi } from 'vitest';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

describe('CatsController', () => {
  let catsController: CatsController;
  let catsService: CatsService;

  beforeEach(() => {
    catsService = new CatsService();
    catsController = new CatsController(catsService);
  });

  describe('findAll', () => {
    it('should return an array of cats', async () => {
      const result = ['test'];
      vi.spyOn(catsService, 'findAll').mockImplementation(() => result);

      expect(await catsController.findAll()).toBe(result);
    });
  });
});
@@switch
import { vi } from 'vitest';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

describe('CatsController', () => {
  let catsController;
  let catsService;

  beforeEach(() => {
    catsService = new CatsService();
    catsController = new CatsController(catsService);
  });

  describe('findAll', () => {
    it('should return an array of cats', async () => {
      const result = ['test'];
      vi.spyOn(catsService, 'findAll').mockImplementation(() => result);

      expect(await catsController.findAll()).toBe(result);
    });
  });
});
```

> info **نکته** فایل‌های تست را در کنار کلاس‌هایی که تست می‌کنند نگه دارید. بهتر است فایل‌های تست پسوند `.spec` یا `.test` داشته باشند.

از آنجا که مثال بالا بسیار ساده است، هیچ ویژگی خاص Nest را تست نمی‌کند. حتی از Dependency Injection هم استفاده نمی‌کند (یک نمونه از `CatsService` را مستقیماً به `catsController` پاس می‌دهد). این شیوهٔ تست، که در آن نمونه‌های کلاس‌های تحت تست را به‌صورت دستی ایجاد می‌کنید، اغلب **Isolated Testing** نامیده می‌شود، زیرا مستقل از Framework است. بخش‌های بعدی قابلیت‌های پیشرفته‌تری را معرفی می‌کنند تا بتوانید برنامه‌هایی را که استفادهٔ گسترده‌تری از امکانات Nest دارند تست کنید.

#### ابزارهای کمکی تست

پکیج `@nestjs/testing` مجموعه‌ای از ابزارهای کمکی را برای فرایند تست قدرتمندتر فراهم می‌کند. در ادامه مثال قبلی را با استفاده از کلاس توکار `Test` بازنویسی می‌کنیم:

```typescript
@@filename(cats.controller.spec)
import { vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

describe('CatsController', () => {
  let catsController: CatsController;
  let catsService: CatsService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
        controllers: [CatsController],
        providers: [CatsService],
      }).compile();

    catsService = moduleRef.get(CatsService);
    catsController = moduleRef.get(CatsController);
  });

  describe('findAll', () => {
    it('should return an array of cats', async () => {
      const result = ['test'];
      vi.spyOn(catsService, 'findAll').mockImplementation(() => result);

      expect(await catsController.findAll()).toBe(result);
    });
  });
});
@@switch
import { vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';

describe('CatsController', () => {
  let catsController;
  let catsService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
        controllers: [CatsController],
        providers: [CatsService],
      }).compile();

    catsService = moduleRef.get(CatsService);
    catsController = moduleRef.get(CatsController);
  });

  describe('findAll', () => {
    it('should return an array of cats', async () => {
      const result = ['test'];
      vi.spyOn(catsService, 'findAll').mockImplementation(() => result);

      expect(await catsController.findAll()).toBe(result);
    });
  });
});
```

کلاس `Test` یک Execution Context برای برنامه فراهم می‌کند که در عمل Runtime کامل Nest را شبیه‌سازی می‌کند، اما Hookهایی برای مدیریت نمونه‌های کلاس، از جمله Mock کردن و جایگزینی آن‌ها، در اختیارتان می‌گذارد. متد `createTestingModule()` آن یک شیء Metadata مربوط به Module را به‌عنوان آرگومان می‌پذیرد (همان شیئی که به Decorator `@Module()` پاس می‌دهید) و یک نمونهٔ `TestingModuleBuilder` برمی‌گرداند که خود چند متد ارائه می‌دهد. برای Unit Testها، مهم‌ترین آن‌ها `compile()` است. این متد یک Module را به همراه وابستگی‌هایش راه‌اندازی می‌کند (مشابه روشی که برنامه در فایل متعارف `main.ts` با استفاده از `NestFactory.create()` راه‌اندازی می‌شود) و یک `TestingModule` آماده برای تست برمی‌گرداند.

> info **نکته** متد `compile()` **ناهمگام** است، بنابراین باید آن را await کنید. پس از Compile شدن Module، می‌توانید هر نمونهٔ **ایستای** تعریف‌شده در آن (Controllerها و Providerها) را با استفاده از متد `get()` بازیابی کنید.

`TestingModule` همان API بازیابی نمونهٔ کلاس [Module Reference](/fundamentals/module-ref) را ارائه می‌دهد، از جمله امکان Resolve کردن پویا برای Providerهای Scoped (از نوع Transient یا Request-scoped). برای این کار از متد `resolve()` استفاده کنید (متد `get()` فقط می‌تواند نمونه‌های ایستا را بازیابی کند).

```typescript
const moduleRef = await Test.createTestingModule({
  controllers: [CatsController],
  providers: [CatsService],
}).compile();

catsService = await moduleRef.resolve(CatsService);
```

> warning **هشدار** متد `resolve()` یک نمونهٔ یکتا از Provider را از **DI Container Sub-tree** اختصاصی خود برمی‌گرداند. هر Sub-tree یک شناسهٔ Context یکتا دارد. اگر این متد را بیش از یک بار فراخوانی کنید و ارجاع نمونه‌ها را مقایسه کنید، خواهید دید که با یکدیگر برابر نیستند.

> info **نکته** برای آشنایی بیشتر با قابلیت‌های آن، فصل [Module Reference](/fundamentals/module-ref) را مطالعه کنید.

به‌جای استفاده از نسخهٔ Production یک Provider، می‌توانید آن را برای اهداف تست با یک [Custom Provider](/fundamentals/custom-providers) جایگزین کنید. برای مثال، می‌توانید به‌جای اتصال به یک پایگاه دادهٔ واقعی، یک Service پایگاه داده را Mock کنید. روش‌های جایگزینی در بخش [End-to-End Testing](/fundamentals/testing#end-to-end-testing) توضیح داده شده‌اند، اما برای Unit Testها نیز در دسترس هستند.

<app-banner-courses></app-banner-courses>

#### Auto Mocking

Nest همچنین به شما امکان می‌دهد یک Mock Factory تعریف کنید تا روی تمام وابستگی‌های تعریف‌نشده اعمال شود. این قابلیت زمانی کاربردی است که یک کلاس وابستگی‌های زیادی داشته باشد و Mock کردن همهٔ آن‌ها زمان و پیکربندی زیادی بطلبد. برای استفاده از این ویژگی، متد `useMocker()` را به‌صورت زنجیره‌ای پس از `createTestingModule()` فراخوانی کنید و یک Factory برای Mock کردن وابستگی‌های خود به آن پاس دهید. این Factory یک Token اختیاری دریافت می‌کند (هر Token معتبری برای یک Provider در Nest) و یک پیاده‌سازی Mock برمی‌گرداند. مثال زیر یک Mock مشخص برای `CatsService` با استفاده از `vi.fn()` ایجاد می‌کند.

```typescript
import { vi } from 'vitest';

describe('CatsController', () => {
  let controller: CatsController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CatsController],
    })
      .useMocker((token) => {
        const results = ['test1', 'test2'];
        if (token === CatsService) {
          return { findAll: vi.fn().mockResolvedValue(results) };
        }
      })
      .compile();

    controller = moduleRef.get(CatsController);
  });
});
```

می‌توانید این Mockها را مانند Custom Providerها از Container تست بازیابی کنید؛ برای مثال `moduleRef.get(CatsService)`.

> info **نکته** همچنین می‌توانید یک تابع کمکی Mock Factory قابل‌استفادهٔ مجدد را مستقیماً به `useMocker()` پاس دهید تا Test Doubleها را میان Test Suiteها به اشتراک بگذارید.

> info **نکته** نمی‌توان Providerهای `REQUEST` و `INQUIRER` را به‌طور خودکار Mock کرد، زیرا از قبل در Context تعریف شده‌اند. با این حال، می‌توانید آن‌ها را با استفاده از Syntax مربوط به Custom Provider یا متد `overrideProvider()` _بازنویسی_ کنید.

#### End-to-End Testing

برخلاف Unit Testing که بر Moduleها و کلاس‌های منفرد تمرکز دارد، End-to-End (E2E) Testing تعامل کلاس‌ها و Moduleها را در سطحی جامع‌تر پوشش می‌دهد که به نوع تعامل کاربران نهایی با سیستم Production نزدیک‌تر است. با رشد برنامه، تست دستی رفتار سرتاسری هر Endpoint در API دشوار می‌شود. E2E Testهای خودکار کمک می‌کنند مطمئن شوید رفتار کلی سیستم صحیح است و نیازمندی‌های پروژه را برآورده می‌کند. E2E Testها از پیکربندی‌ای مشابه آنچه در **Unit Testing** بررسی شد استفاده می‌کنند. علاوه بر این، Nest استفاده از کتابخانهٔ [Supertest](https://github.com/visionmedia/supertest) را برای شبیه‌سازی درخواست‌های HTTP ساده می‌کند.

```typescript
@@filename(cats.e2e-spec)
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { CatsModule } from '../../src/cats/cats.module.js';
import { CatsService } from '../../src/cats/cats.service.js';
import { INestApplication } from '@nestjs/common';

describe('Cats', () => {
  let app: INestApplication;
  let catsService = { findAll: () => ['test'] };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CatsModule],
    })
      .overrideProvider(CatsService)
      .useValue(catsService)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  it(`/GET cats`, () => {
    return request(app.getHttpServer())
      .get('/cats')
      .expect(200)
      .expect({
        data: catsService.findAll(),
      });
  });

  afterAll(async () => {
    await app.close();
  });
});
@@switch
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { CatsModule } from '../../src/cats/cats.module.js';
import { CatsService } from '../../src/cats/cats.service.js';

describe('Cats', () => {
  let app;
  let catsService = { findAll: () => ['test'] };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CatsModule],
    })
      .overrideProvider(CatsService)
      .useValue(catsService)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  it(`/GET cats`, () => {
    return request(app.getHttpServer())
      .get('/cats')
      .expect(200)
      .expect({
        data: catsService.findAll(),
      });
  });

  afterAll(async () => {
    await app.close();
  });
});
```

> info **نکته** اگر برنامهٔ شما روی [Node Adapter](/http/performance#node-adapter) اجرا می‌شود، یک نمونهٔ `NodeAdapter` نیز به `createNestApplication()` پاس دهید. بدون Adapter، Module تست یک برنامهٔ Express ایجاد می‌کند؛ در نتیجه تست‌ها روی Adapter مورد استفادهٔ برنامهٔ شما اجرا نمی‌شوند و اگر پکیج `@nestjs/platform-express` نصب نباشد، با خطا مواجه می‌شوند:
>
> ```ts
> app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
> ```
>
> Node Adapter همان متد `app.inject()` را دارد که در Fastify Adapter زیر نشان داده شده است، بنابراین تست‌ها می‌توانند بدون نیاز به سروری که روی پورت گوش دهد، درخواست ارسال کنند.

> info **نکته** اگر از [Fastify](/http/performance#fastify-adapter) به‌عنوان HTTP Adapter خود استفاده می‌کنید، به پیکربندی کمی متفاوت نیاز دارد و قابلیت‌های تست توکار نیز دارد:
>
> ```ts
> let app: NestFastifyApplication;
>
> beforeAll(async () => {
>   app = moduleRef.createNestApplication<NestFastifyApplication>(
>     new FastifyAdapter(),
>   );
>
>   await app.init();
>   await app.getHttpAdapter().getInstance().ready();
> });
>
> it(`/GET cats`, () => {
>   return app
>     .inject({
>       method: 'GET',
>       url: '/cats',
>     })
>     .then((result) => {
>       expect(result.statusCode).toEqual(200);
>       expect(result.payload).toEqual(/* expectedPayload */);
>     });
> });
>
> afterAll(async () => {
>   await app.close();
> });
> ```

این مثال بر پایهٔ مفاهیم توضیح‌داده‌شده در بخش‌های قبلی ساخته شده است. علاوه بر متد `compile()`، از متد `createNestApplication()` برای ایجاد یک محیط Runtime کامل Nest استفاده می‌کند.

یک نکتهٔ مهم: هنگامی که برنامهٔ شما با متد `compile()` Compile می‌شود، مقدار `HttpAdapterHost#httpAdapter` همچنان undefined است، زیرا در مرحلهٔ Compile هیچ HTTP Adapter یا سروری ایجاد نشده است. اگر تست شما به `httpAdapter` نیاز دارد، از متد `createNestApplication()` برای ایجاد نمونهٔ برنامه استفاده کنید، یا پروژهٔ خود را به‌گونه‌ای Refactor کنید که در زمان مقداردهی اولیهٔ گراف وابستگی‌ها به این وابستگی نیازی نباشد.

حالا این مثال را بخش‌به‌بخش بررسی می‌کنیم.

تست ارجاعی به برنامهٔ در حال اجرا را در متغیر `app` ذخیره می‌کند تا بتواند از آن برای شبیه‌سازی درخواست‌های HTTP استفاده کند.

درخواست‌های HTTP با تابع `request()` از Supertest شبیه‌سازی می‌شوند. برای مسیریابی این درخواست‌ها به برنامهٔ در حال اجرای Nest، تست ارجاعی به HTTP Listener زیربنایی Nest (که خود ممکن است توسط پلتفرم Express فراهم شده باشد) به `request()` پاس می‌دهد. از این رو ساختار `request(app.getHttpServer())` شکل می‌گیرد. فراخوانی `request()` یک سرور HTTP Wrap‌شده و متصل به برنامهٔ Nest برمی‌گرداند که متدهایی برای شبیه‌سازی یک درخواست واقعی HTTP ارائه می‌دهد. برای مثال، `request(...).get('/cats')` درخواستی را به برنامهٔ Nest ارسال می‌کند که دقیقاً مشابه یک درخواست **واقعی** `GET /cats` است که از طریق شبکه وارد می‌شود.

این مثال همچنین یک پیاده‌سازی جایگزین (Test Double) برای `CatsService` فراهم می‌کند که مقدار ثابتی برمی‌گرداند تا تست بتواند آن را بررسی کند. برای ارائهٔ چنین پیاده‌سازی جایگزینی از `overrideProvider()` استفاده کنید. به‌طور مشابه، Nest متدهای `overrideModule()`، `overrideGuard()`، `overrideInterceptor()`، `overrideFilter()` و `overridePipe()` را به‌ترتیب برای جایگزینی Moduleها، Guardها، Interceptorها، Filterها و Pipeها فراهم می‌کند.

هر یک از متدهای جایگزینی (به‌جز `overrideModule()`) شیئی با سه متد برمی‌گرداند که مشابه متدهای توضیح‌داده‌شده در [Custom Providerها](/fundamentals/custom-providers) هستند:

- `useClass`: کلاسی را ارائه می‌دهید که از آن نمونه‌سازی می‌شود تا نمونهٔ جایگزین شیء مورد نظر (Provider، Guard و غیره) را فراهم کند.
- `useValue`: نمونه‌ای را ارائه می‌دهید که جایگزین شیء مورد نظر می‌شود.
- `useFactory`: شیئی ارائه می‌دهید شامل یک تابع `factory` که نمونهٔ جایگزین شیء مورد نظر را برمی‌گرداند، و یک آرایهٔ اختیاری `inject` که فهرست Providerهایی را که باید به آن تابع پاس داده شوند مشخص می‌کند.

در مقابل، `overrideModule()` شیئی با متد `useModule()` برمی‌گرداند که با استفاده از آن Module جایگزین Module اصلی را معرفی می‌کنید:

```typescript
const moduleRef = await Test.createTestingModule({
  imports: [AppModule],
})
  .overrideModule(CatsModule)
  .useModule(AlternateCatsModule)
  .compile();
```

تطبیق Moduleها بر اساس **ارجاع** انجام می‌شود؛ بنابراین هنگام جایگزینی یک [Dynamic Module](/fundamentals/dynamic-modules)، همان شیئی را که نمایانگر Dynamic Module ثبت‌شده در برنامه است به `overrideModule()` پاس دهید. فراخوانی مجدد متد Factory مربوط به Module شیء متفاوتی تولید می‌کند و جایگزینی بدون نمایش خطا، بی‌اثر خواهد ماند:

```typescript
export const dynamicCatsModule = CatsModule.register({ folder: './cats' });

@Module({
  imports: [dynamicCatsModule],
})
export class AppModule {}
```

```typescript
const moduleRef = await Test.createTestingModule({
  imports: [AppModule],
})
  .overrideModule(dynamicCatsModule)
  .useModule(AlternateCatsModule)
  .compile();
```

هر یک از این متدها به نوبهٔ خود نمونهٔ `TestingModuleBuilder` را برمی‌گرداند، بنابراین می‌توانید آن‌ها را به سبک [Fluent](https://en.wikipedia.org/wiki/Fluent_interface) به‌صورت زنجیره‌ای با سایر متدها فراخوانی کنید. در پایان زنجیره، `compile()` را فراخوانی کنید تا Nest نمونه‌سازی و مقداردهی اولیهٔ Module را انجام دهد.

ممکن است بخواهید هنگام اجرای تست‌ها (برای مثال روی یک سرور CI) یک Logger سفارشی نیز فراهم کنید. از متد `setLogger()` استفاده کنید و شیئی را که Interface `LoggerService` را پیاده‌سازی می‌کند به آن پاس دهید تا به `TestingModuleBuilder` بگویید در طول تست‌ها چگونه Log ثبت کند (به‌صورت پیش‌فرض، فقط Logهای سطح «error» در Console چاپ می‌شوند). برای اعمال Assertion روی Logهای ثبت‌شده، از [`CapturingLogger`](/fundamentals/testing#asserting-on-logs) استفاده کنید.

Module Compile‌شده چند متد کاربردی دارد که در جدول زیر توضیح داده شده‌اند:

<table>
  <tr>
    <td>
      <code>createNestApplication()</code>
    </td>
    <td>
      یک برنامهٔ Nest (نمونهٔ <code>INestApplication</code>) بر اساس Module داده‌شده ایجاد می‌کند و برمی‌گرداند.
      توجه داشته باشید که باید برنامه را به‌صورت دستی با متد <code>init()</code> مقداردهی اولیه کنید.
    </td>
  </tr>
  <tr>
    <td>
      <code>createNestMicroservice()</code>
    </td>
    <td>
      یک Microservice در Nest (نمونهٔ <code>INestMicroservice</code>) بر اساس Module داده‌شده ایجاد می‌کند و برمی‌گرداند.
    </td>
  </tr>
  <tr>
    <td>
      <code>get()</code>
    </td>
    <td>
      یک نمونهٔ ایستای Controller یا Provider (از جمله Guardها، Filterها و غیره) موجود در Context برنامه را بازیابی می‌کند. عملکرد آن مشابه همین متد در کلاس <a href="/fundamentals/module-ref">Module Reference</a> است.
    </td>
  </tr>
  <tr>
     <td>
      <code>resolve()</code>
    </td>
    <td>
      یک نمونهٔ Scoped که به‌صورت پویا (Request یا Transient) از Controller یا Provider (از جمله Guardها، Filterها و غیره) موجود در Context برنامه ایجاد شده است بازیابی می‌کند. عملکرد آن مشابه همین متد در کلاس <a href="/fundamentals/module-ref">Module Reference</a> است.
    </td>
  </tr>
  <tr>
    <td>
      <code>select()</code>
    </td>
    <td>
      در گراف وابستگی‌های Module پیمایش می‌کند؛ می‌تواند برای بازیابی یک نمونهٔ مشخص از Module انتخاب‌شده به کار رود (همراه با حالت Strict (<code>strict: true</code>) در متد <code>get()</code> استفاده می‌شود).
    </td>
  </tr>
</table>

> info **نکته** فایل‌های E2E Test را درون دایرکتوری `test` نگه دارید. بهتر است فایل‌های تست پسوند `.e2e-spec` داشته باشند.

#### تست یک Microservice

برای تست مسیریابی پیام در کنار خود Handler، Microservice را با `createNestMicroservice()` راه‌اندازی کنید و یک درخواست واقعی از طریق Transport آن ارسال کنید. برخلاف فراخوانی مستقیم متد Controller، این روش نگاشت Message Pattern به Controller را نیز تست می‌کند.

این مثال از Transport توکار TCP در `@nestjs/microservices` استفاده می‌کند، بنابراین به Broker خارجی نیازی ندارد. پورت سرور را روی `0` تنظیم کنید تا سیستم‌عامل یک پورت آزاد انتخاب کند، سپس پس از تکمیل `listen()` آن پورت را از سرور TCP بخوانید.

```typescript
@@filename(math.e2e-spec)
import { Controller } from '@nestjs/common';
import {
  ClientProxyFactory,
  MessagePattern,
  Transport,
} from '@nestjs/microservices';
import { Test } from '@nestjs/testing';
import type { AddressInfo, Server } from 'node:net';
import { firstValueFrom } from 'rxjs';

@Controller()
class MathController {
  @MessagePattern('sum')
  sum(values: number[]) {
    return values.reduce((total, value) => total + value, 0);
  }
}

it('routes a TCP message to the sum handler', async () => {
  const moduleRef = await Test.createTestingModule({
    controllers: [MathController],
  }).compile();
  const app = moduleRef.createNestMicroservice({
    transport: Transport.TCP,
    options: { port: 0 },
  });
  await app.listen();

  const { port } = app.unwrap<Server>().address() as AddressInfo;
  const client = ClientProxyFactory.create({
    transport: Transport.TCP,
    options: { port },
  });
  expect(await firstValueFrom(client.send('sum', [2, 3]))).toBe(5);

  await client.close();
  await app.close();
});
```

#### Assertion روی Logها

برای بررسی آنچه کد شما Log می‌کند، یک نمونهٔ `CapturingLogger` (که از `@nestjs/testing` Export شده است) را به `setLogger()` پاس دهید. این کلاس هر فراخوانی Log را، چه از سوی Framework و چه از هر نمونهٔ `Logger`، به‌جای چاپ کردن، به‌صورت دادهٔ ساختاریافته ثبت می‌کند:

```typescript
import { CapturingLogger, Test } from '@nestjs/testing';

const logger = new CapturingLogger();
const moduleRef = await Test.createTestingModule({
  providers: [PaymentsService],
})
  .setLogger(logger)
  .compile();

await moduleRef.get(PaymentsService).charge(order);

logger.assertLogged({ level: 'warn', context: 'PaymentsService', message: /retrying/ });
logger.assertNotLogged({ level: 'error' });
```

متد `assertLogged()` اولین رکورد منطبق را برمی‌گرداند و `assertNotLogged()` در صورت انطباق هر رکورد خطا پرتاب می‌کند. هر دو یک `Error` ساده پرتاب می‌کنند که فهرست رکوردها را نشان می‌دهد (رکوردهای ثبت‌شده برای `assertLogged()` و رکوردهای منطبق برای `assertNotLogged()`)، بنابراین با هر Test Runner کار می‌کنند. برای جست‌وجوی مستقیم رکوردها از `entries`، `find()` و `filter()` استفاده کنید و برای بازنشانی Logger بین تست‌ها `clear()` را فراخوانی کنید.

یک Matcher می‌تواند یا یک تابع Predicate باشد یا شیئی که تمام معیارهای آن باید منطبق شوند:

- `level`: سطح Log.
- `context`: یک رشته باید دقیقاً با Context برابر باشد، و یک `RegExp` روی آن آزمایش می‌شود.
- `message`: یک رشته زمانی منطبق است که پیام شامل آن باشد، و یک `RegExp` روی آن آزمایش می‌شود. فقط پیام‌های رشته‌ای منطبق می‌شوند (یک `Error` که به‌عنوان پیام Log شده باشد نیز از طریق پیام خودش لحاظ می‌شود).
- `params`: زمانی منطبق است که هر کلید فهرست‌شده به‌صورت عمیق با کلید متناظر در شیء پاس‌داده‌شده به Logger برابر باشد.

هر رکورد دارای `level`، `message`، `context`، `params`، شیء `error` پاس‌داده‌شده به فراخوانی (در صورت وجود)، `stack` و `args` خام است.

این Logger صرف‌نظر از متغیر محیطی `NEST_LOG_LEVEL` تمام سطوح را ثبت می‌کند. برای ثبت سطوح کمتر، گزینهٔ `logLevels` را تنظیم کنید. برای اینکه هنگام Debug کردن تست، Logها چاپ نیز بشوند، گزینهٔ `print: true` را پاس دهید؛ در این حالت سایر گزینه‌های `ConsoleLogger` (مانند `json`) نیز روی خروجی اعمال می‌شوند.

> info **نکته** همچنین می‌توانید این Logger را با `app.useLogger(logger)` نصب کنید. در این صورت، Logهایی که پیش از این فراخوانی ثبت شده‌اند (برای مثال توسط `InstanceLoader` در طول `compile()`) ضبط نمی‌شوند.

#### جایگزینی Enhancerهای ثبت‌شده به‌صورت سراسری

اگر یک Guard (یا Pipe، Interceptor یا Filter) ثبت‌شده به‌صورت سراسری دارید، برای جایگزینی آن Enhancer باید چند گام اضافی بردارید. برای یادآوری، ثبت اولیه به شکل زیر است:

```typescript
providers: [
  {
    provide: APP_GUARD,
    useClass: JwtAuthGuard,
  },
],
```

این کار Guard را از طریق Token `APP_*` به‌عنوان یک Provider «multi» ثبت می‌کند. برای اینکه بتوانید `JwtAuthGuard` را در اینجا جایگزین کنید، هنگام ثبت در این بخش باید از یک Provider موجود استفاده کنید:

```typescript
providers: [
  {
    provide: APP_GUARD,
    useExisting: JwtAuthGuard,
    // ^^^^^^^^ notice the use of 'useExisting' instead of 'useClass'
  },
  JwtAuthGuard,
],
```

> info **نکته** `useClass` را به `useExisting` تغییر دهید تا به‌جای اینکه Nest زیر این Token از کلاس نمونه‌سازی کند، به یک Provider ثبت‌شده ارجاع دهید.

اکنون `JwtAuthGuard` برای Nest به‌عنوان یک Provider عادی قابل‌مشاهده است و می‌توان آن را هنگام ایجاد `TestingModule` جایگزین کرد:

```typescript
const moduleRef = await Test.createTestingModule({
  imports: [AppModule],
})
  .overrideProvider(JwtAuthGuard)
  .useClass(MockAuthGuard)
  .compile();
```

اکنون تمام تست‌های شما در هر درخواست از `MockAuthGuard` استفاده می‌کنند.

#### تست نمونه‌های Request-scoped

Providerهای [Request-scoped](/fundamentals/injection-scopes) به‌طور اختصاصی برای هر **درخواست** ورودی ایجاد می‌شوند و پس از پردازش درخواست، نمونه توسط Garbage Collector آزاد می‌شود. این موضوع مشکلی ایجاد می‌کند، زیرا نمی‌توانید به Dependency Injection Sub-tree که به‌طور خاص برای یک درخواست تست‌شده ایجاد شده است دسترسی داشته باشید.

همان‌طور که در بخش‌های بالا نشان داده شد، متد `resolve()` نمونه‌ای از کلاس را که به‌صورت پویا ایجاد شده بازیابی می‌کند. همچنین، همان‌طور که در [Resolve کردن Providerهای Scoped](/fundamentals/module-ref#resolving-scoped-providers) توضیح داده شده است، می‌توانید یک شناسهٔ Context یکتا پاس دهید تا چرخهٔ حیات یک DI Container Sub-tree را کنترل کنید. می‌توانید این دو را در بافت تست با یکدیگر ترکیب کنید.

راهبرد این است که از قبل یک شناسهٔ Context تولید کنید و Nest را وادار کنید برای ایجاد Sub-tree تمام درخواست‌های ورودی از همین شناسهٔ مشخص استفاده کند. به این ترتیب می‌توانید نمونه‌های ایجادشده برای یک درخواست تست‌شده را بازیابی کنید.

برای انجام این کار، از `vi.spyOn()` روی `ContextIdFactory` استفاده کنید:

```typescript
const contextId = ContextIdFactory.create();
vi
  .spyOn(ContextIdFactory, 'getByRequest')
  .mockImplementation(() => contextId);
```

اکنون می‌توانید از `contextId` برای دسترسی به DI Container Sub-tree واحدی که برای هر درخواست بعدی ایجاد می‌شود استفاده کنید.

```typescript
catsService = await moduleRef.resolve(CatsService, contextId);
```
