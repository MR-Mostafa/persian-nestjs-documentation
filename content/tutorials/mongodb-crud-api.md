### ساخت یک CRUD REST API با Node.js و MongoDB

یک CRUD REST API با Node.js و MongoDB در TypeScript، با NestJS و Mongoose بسازید: ورودی اعتبارسنجی‌شده، Pagination و به‌روزرسانی‌هایی که هرگز از دست نمی‌روند.

این API یک کاتالوگ محصول را مدیریت می‌کند: ایجاد یک محصول، نمایش صفحه‌به‌صفحهٔ کاتالوگ، خواندن یک محصول، تغییر برخی Fieldهای آن و حذف آن. پیاده‌سازی بیشتر این عملیات کد کمی می‌خواهد. تمرکز این آموزش بر مواردی است که معمولاً مشکل‌ساز می‌شوند: شناسه‌ای با قالب نادرست که باعث خطای 500 می‌شود، یک SKU تکراری که همین نتیجه را می‌دهد، تزریق Query Operator به Filter، فهرستی که محصولات را میان صفحات تکرار یا جا می‌اندازد، و دو نفری که هم‌زمان یک محصول را ویرایش می‌کنند و تغییرات یکدیگر را بازنویسی می‌کنند.

در پایان، این API کارهای زیر را انجام می‌دهد:

- محصولات را از طریق [`@nestjs/mongoose`](/data/mongodb) در MongoDB ذخیره می‌کند، با `id` به‌جای `_id` و بدون `__v` در هر Response.
- هر بدنهٔ Request، Query String و Route Parameter را با Schemaهای [Zod](https://zod.dev/) اعتبارسنجی می‌کند و در عین حال Query Operatorهایی مانند `$gt` را در هر جایی که انتظار مقدار می‌رود رد می‌کند.
- برای ObjectId با قالب نادرست پاسخ 400، برای ObjectId ناشناس پاسخ 404 و برای SKU تکراری پاسخ 409 می‌دهد.
- تنها Fieldهایی را که Request ارسال کرده به‌روزرسانی می‌کند و با بررسی شمارهٔ نسخه، به‌روزرسانی‌های مبتنی بر نسخهٔ قدیمی را رد می‌کند.
- کاتالوگ را با Cursor، با فیلتر بر اساس دسته‌بندی، قیمت و موجودی و با یکی از ترتیب‌هایی که برایش Index دارد، صفحه‌بندی می‌کند.
- وقتی پیکربندی نامعتبر باشد، یا Unique Index مورد نیازش وجود نداشته باشد یا قابل ساخت نباشد، از راه‌اندازی خودداری می‌کند.
- Headerهای امنیتی ارسال می‌کند، Requestهای مرورگر را تنها از Originهای فهرست‌شده می‌پذیرد، خود را در یک سند OpenAPI توصیف می‌کند، به Health Checkها پاسخ می‌دهد و در محیط Production، Logهای JSON می‌نویسد.
- تضمین‌های هم‌زمانی را در Testها روی یک MongoDB Server واقعی اثبات می‌کند.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /products`, `GET /products/:id`, `PATCH /products/:id`, `DELETE /products/:id` | [ساخت Endpointهای CRUD](/tutorials/mongodb-crud-api#ساخت-endpointهای-crud) |
| `GET /products` | [صفحه‌بندی، فیلتر کردن و مرتب‌سازی فهرست](/tutorials/mongodb-crud-api#صفحهبندی،-فیلتر-کردن-و-مرتبسازی-فهرست) |
| `GET /health/live`, `GET /health/ready` | [افزودن Health Checkها](/tutorials/mongodb-crud-api#افزودن-health-checkها) |
| `GET /docs` | [یکپارچه‌سازی اجزای برنامه](/tutorials/mongodb-crud-api#یکپارچهسازی-اجزای-برنامه) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-mongodb-crud-api](https://github.com/nestjs/example-mongodb-crud-api) قرار دارد.

به Node.js نسخهٔ 22 یا بالاتر و Docker برای اجرای محلی MongoDB نیاز دارید. این API ورود کاربر ندارد تا تمرکز روی بخش‌های MongoDB باقی بماند؛ بخش [گام‌های بعدی](/tutorials/mongodb-crud-api#گامهای-بعدی) به آموزشی پیوند می‌دهد که آن را اضافه می‌کند.

#### ایجاد پروژه

پروژه را با [Nest CLI](/cli/overview) ایجاد کنید. گزینهٔ `--minimal` برنامه‌ای تولید می‌کند که کل کد آن یک فایل است و این آموزش آن را جایگزین می‌کند. همچنین [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را نصب و به آن فایل متصل می‌کند؛ فایل‌های اختصاصی خود برنامه آن را حفظ می‌کنند:

```bash
$ npm i -g @nestjs/cli
$ nest new products-api --minimal
$ cd products-api
```

[Node Adapter](/http/performance#node-adapter)، که Nest را مستقیماً روی `node:http` اجرا می‌کند، همراه با Zod، [`@nestjs/config`](/application/configuration)، Mongoose با [`@nestjs/mongoose`](/data/mongodb) و پکیج‌های مربوط به سند OpenAPI و Health Checkها را نصب کنید. دیگر به Express Adapter نصب‌شده توسط CLI نیازی نیست:

```bash
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/mongoose mongoose @nestjs/swagger @nestjs/terminus
$ npm i --save-dev @nestjs/testing vitest vite
```

MongoDB را در یک Container اجرا کنید:

```bash
$ docker run -d --name catalog-db -p 27017:27017 mongo:8
```

URI آن را به یک فایل `.env` در پوشهٔ ریشهٔ پروژه اضافه کنید. `ConfigModule` هنگام راه‌اندازی فایل را بارگذاری می‌کند:

```bash
MONGODB_URI=mongodb://localhost:27017/catalog
```

پیکربندی یک Zod Schema است. `ConfigModule` هنگام راه‌اندازی، محیط را بر اساس آن اعتبارسنجی می‌کند و وقتی متغیری وجود نداشته باشد یا قالب نادرستی داشته باشد، برنامه از راه‌اندازی خودداری می‌کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  // Not z.url(): a replica set's URI lists several hosts, which isn't a valid URL.
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\/.+/, 'Expected a mongodb:// or mongodb+srv:// URI'),
  // The browser origins allowed to call the API, comma-separated. None by default.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.url())),
});

export type Env = z.infer<typeof envSchema>;
```

مقدار `MONGODB_URI` با `z.url()` بررسی نمی‌شود: رشتهٔ اتصال یک Replica Set، Hostهای خود را با ویرگول جدا می‌کند، مانند `mongodb://db1:27017,db2:27017/catalog` که `z.url()` آن را رد می‌کند.

برنامه این فایل‌ها را خواهد داشت:

<div class="file-tree">
  <div class="item">src</div>
  <div class="children">
    <div class="item">common</div>
    <div class="children">
      <div class="item">duplicate-key.filter.ts</div>
    </div>
    <div class="item">health</div>
    <div class="children">
      <div class="item">health.controller.ts</div>
      <div class="item">health.module.ts</div>
    </div>
    <div class="item">products</div>
    <div class="children">
      <div class="item">product.schema.ts</div>
      <div class="item">products.controller.ts</div>
      <div class="item">products.module.ts</div>
      <div class="item">products.schemas.ts</div>
      <div class="item">products.service.ts</div>
    </div>
    <div class="item">app.module.ts</div>
    <div class="item">config.ts</div>
    <div class="item">create-indexes.ts</div>
    <div class="item">main.ts</div>
  </div>
</div>

#### مدل‌سازی محصولات با Mongoose

در Mongoose، یک Schema، Documentهای یک Collection را توصیف می‌کند و یک Model آن‌ها را می‌خواند و می‌نویسد. `@nestjs/mongoose`، Schema را از روی یک کلاس دارای Decorator می‌سازد (بخش [تزریق Model](/data/mongodb#model-injection) را ببینید):

```typescript
@@filename(src/products/product.schema)
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({
  timestamps: true, // createdAt and updatedAt, set by Mongoose on every write
  versionKey: false, // no __v: `version` below is the one clients see
  toJSON: {
    virtuals: true, // adds `id`, the ObjectId as a string
    transform: (_doc, ret: Record<string, unknown>) => {
      delete ret._id;
      return ret;
    },
  },
})
export class Product {
  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  name: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true })
  category: string;

  // Money in integer cents: no floating-point rounding.
  @Prop({ required: true, min: 1 })
  price: number;

  @Prop({ required: true, min: 0 })
  stock: number;

  // Incremented by every update; a client sends back the one it read.
  @Prop({ required: true, default: 1 })
  version: number;

  createdAt: Date;
  updatedAt: Date;
}

export type ProductDocument = HydratedDocument<Product>;

export const ProductSchema = SchemaFactory.createForClass(Product);

// Two products can't share a SKU, however many requests race to create one.
ProductSchema.index({ sku: 1 }, { unique: true });
// One index per filter and sort the list allows, with _id last as the tiebreaker.
ProductSchema.index({ createdAt: -1, _id: -1 });
ProductSchema.index({ price: 1, _id: 1 });
ProductSchema.index({ category: 1, createdAt: -1, _id: -1 });
ProductSchema.index({ category: 1, price: 1, _id: 1 });
```

- **`id`، نه `_id`.** گزینه‌های `toJSON`، Field مجازی `id` (یعنی ObjectId به‌صورت یک رشتهٔ 24 نویسه‌ای) را اضافه می‌کنند و `_id` را حذف می‌کنند. Nest یک Document برگردانده‌شده را با `JSON.stringify()` Serialize می‌کند که `toJSON()` آن را فراخوانی می‌کند، بنابراین هر Response شامل یک محصول دارای `id` است.
- **بدون `__v`.** کلید نسخهٔ خود Mongoose تنها در `save()` و به‌طور پیش‌فرض تنها هنگام تغییر یک آرایه عوض می‌شود. این API به نسخه‌ای نیاز دارد که در هر به‌روزرسانی و در همان دستور تغییر کند، بنابراین Field `version` اختصاصی خود را نگه می‌دارد و `__v` را خاموش می‌کند.
- **قیمت‌ها عدد صحیح و بر حسب سنت هستند.** مقدار `19.99` به‌طور دقیق به‌صورت عدد ممیز شناور قابل ذخیره نیست؛ `1999` قابل ذخیره است.
- **Indexها در Schema اعلان شده‌اند.** Unique Index روی `sku` همان چیزی است که SKU تکراری را ناممکن می‌کند: یک بررسی در کد شما نمی‌تواند این تضمین را بدهد، زیرا ممکن است هر دو Request پیش از آنکه هیچ‌کدام داده‌ای بنویسد، بررسی را انجام دهند. چهار مورد دیگر برای [فهرست](/tutorials/mongodb-crud-api#paginate-filter-and-sort-the-list) به کار می‌روند. Mongoose آن‌ها را هنگام راه‌اندازی برنامه می‌سازد، مگر اینکه گزینهٔ `autoIndex` آن خاموش باشد، همان‌طور که برای محیط Production توصیه می‌شود (بخش [ساخت Indexها در Production](/tutorials/mongodb-crud-api#ساخت-indexها-در-production) را ببینید).

#### اعتبارسنجی Requestها با Zod

هر مقداری که از سمت Client می‌آید پیش از رسیدن به Mongoose از یک Schema عبور می‌کند. Schemaهای Request:

```typescript
@@filename(src/products/products.schemas)
import { z } from 'zod';

// 24 hex characters: anything else would make Mongoose throw a CastError, a 500.
export const objectId = z.string().regex(/^[0-9a-f]{24}$/, 'Invalid ObjectId');

// Upper-cased, so `kb-001` and `KB-001` are the same SKU to the unique index.
const sku = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{3,32}$/, 'Expected 3 to 32 letters, digits or dashes')
  .toUpperCase();
const name = z.string().trim().min(1).max(200);
const description = z.string().max(5_000);
const category = z.string().trim().toLowerCase().min(1).max(50);
// In cents: 1999 is 19.99.
const price = z.number().int().positive().max(10_000_000);
const stock = z.number().int().min(0);

export const createProductSchema = z.object({
  sku,
  name,
  description: description.default(''),
  category,
  price,
  stock,
});
export type CreateProductDto = z.infer<typeof createProductSchema>;

// Every field optional, none nullable, plus the version the client read.
// Built from the field schemas: createProductSchema.partial() would keep
// the description's default, and clear it on every update.
export const updateProductSchema = z
  .object({ sku, name, description, category, price, stock })
  .partial()
  .extend({ version: z.number().int().positive() })
  .refine((dto) => Object.keys(dto).length > 1, 'Nothing to update');
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
```

`StandardSchemaValidationPipe`، که در ادامه به‌صورت سراسری ثبت می‌شود، هر Parameter دارای `schema` را اعتبارسنجی می‌کند و خروجی Schema را به Handler تحویل می‌دهد: رشته‌های بدون فاصلهٔ اضافی، SKU با حروف بزرگ، دسته‌بندی با حروف کوچک و مقدار پیش‌فرض توضیحات. Type استنتاج‌شدهٔ هر Schema همان Type مربوط به Parameter است، بنابراین از کلاس‌های DTO استفاده نمی‌شود (بخش [اعتبارسنجی مبتنی بر Schema](/application/validation#اعتبارسنجی-مبتنی-بر-schema) را ببینید).

##### اعتبارسنجی ObjectIdهای MongoDB

Mongoose هنگام ساخت Query شناسهٔ Route را به یک ObjectId تبدیل می‌کند و وقتی رشته یک ObjectId معتبر نباشد، یک `CastError` پرتاب می‌کند که به‌صورت 500 Internal Server Error به Client می‌رسد: یعنی می‌گوید Server خراب است، در حالی که Request اشتباه بوده است. در عوض، Schema `objectId` پیش از اجرای هر Query پاسخ 400 Bad Request می‌دهد. یک شناسهٔ معتبر که با هیچ محصولی تطابق ندارد 404 Not Found است: Request درست بوده اما محصول وجود ندارد.

> info **نکته** `@nestjs/mongoose` همچنین `ParseObjectIdPipe` و `IsObjectIdPipe` را Export می‌کند که برای شناسهٔ نامعتبر پاسخ 400 می‌دهند. Schema همهٔ Parameterها را روی یک سازوکار واحد نگه می‌دارد و الگوی شناسه را در سند OpenAPI مستند می‌کند.

##### رد کردن تزریق NoSQL Operator

Queryهای MongoDB از نوع Object هستند و یک بدنهٔ JSON می‌تواند شامل Object باشد. اگر `version` بدنه همان‌گونه که رسیده به Filter به‌روزرسانی برسد، یک Client می‌تواند چنین چیزی بفرستد:

```json
{ "stock": 0, "version": { "$gte": 0 } }
```

در این صورت Filter با هر نسخه‌ای تطابق می‌یابد و بررسی‌ای که از [به‌روزرسانی‌های ازدست‌رفته](/tutorials/mongodb-crud-api#prevent-lost-updates-with-a-version) جلوگیری می‌کند جلوی ثبت تغییرات مبتنی بر نسخهٔ قدیمی را نمی‌گیرد. Schemaها خط دفاع هستند: `version` باید عدد و `name` باید رشته باشد، بنابراین ارسال یک Object در جایی که مقدار لازم است پیش از ساخت هر Query پاسخ 400 می‌گیرد. Propertyهای ناشناس، مانند `$where` در سطح بالا، توسط `z.object()` حذف می‌شوند (بخش [Propertyهای ناشناس](/application/validation#unknown-properties) را ببینید). همچنین Service هر Filter را خودش، Field به Field، از مقادیر اعتبارسنجی‌شده می‌سازد: هرگز بدنهٔ Request یا Object مربوط به Query را به Mongoose نمی‌دهد.

> info **نکته** گزینهٔ `sanitizeFilter` در Mongoose دومین خط دفاع است: هر Object موجود در Filter را که کلیدی با پیشوند `$` دارد، درون `$eq` قرار می‌دهد تا خود مقدار برای تطبیق به کار رود. در آن صورت Operatorهای خودتان باید با `mongoose.trusted()` علامت‌گذاری شوند. با اعتبارسنجی هر مقدار توسط یک Schema، این آموزش به آن نیازی ندارد.

#### ساخت Endpointهای CRUD

Service عملیات خواندن و نوشتن را با Model تزریق‌شده توسط `@InjectModel()` انجام می‌دهد:

```typescript
@@filename(src/products/products.service)
import { ConflictException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Product, type ProductDocument } from './product.schema.js';
import type { CreateProductDto, UpdateProductDto } from './products.schemas.js';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(@InjectModel(Product.name) private readonly productModel: Model<Product>) {}

  async onModuleInit() {
    // In development and tests, the model arrives with its indexes built (waitForModelInit in AppModule).
    // With autoIndex off (production), a release step builds them: refuse to start if it didn't.
    const { toCreate } = await this.productModel.diffIndexes();
    if (toCreate.length > 0) {
      throw new Error(`Missing indexes on products: ${JSON.stringify(toCreate)}. Run npm run db:indexes.`);
    }
  }

  create(dto: CreateProductDto): Promise<ProductDocument> {
    return this.productModel.create(dto);
  }

  async findOne(id: string): Promise<ProductDocument> {
    return (await this.productModel.findById(id)) ?? notFound();
  }

  async update(id: string, { version, ...changes }: UpdateProductDto): Promise<ProductDocument> {
    // One conditional statement: it matches only while the product is still at the
    // version the client read, and $set writes only the fields the client sent.
    const product = await this.productModel.findOneAndUpdate(
      { _id: id, version },
      { $set: changes, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true },
    );
    if (product) {
      return product;
    }
    // Nothing matched: either there's no such product, or someone changed it first.
    if (!(await this.productModel.exists({ _id: id }))) {
      notFound();
    }
    throw new ConflictException(`Product has changed since version ${version}`, { errorCode: 'VERSION_CONFLICT' });
  }

  async remove(id: string): Promise<void> {
    const { deletedCount } = await this.productModel.deleteOne({ _id: id });
    if (deletedCount === 0) {
      notFound();
    }
  }

  // list() follows in the next section.
}

function notFound(): never {
  throw new NotFoundException('Product not found');
}
```

- **`onModuleInit()`، Indexها را بررسی می‌کند.** `diffIndexes()` Indexهای Schema را با Indexهای Collection مقایسه می‌کند و اگر یکی وجود نداشته باشد برنامه از راه‌اندازی خودداری می‌کند. این موضوع در محیط Production اهمیت دارد، جایی که Mongoose ساخت Indexها را بر عهده ندارد و [یک مرحلهٔ انتشار](/tutorials/mongodb-crud-api#create-indexes-in-production) آن را انجام می‌دهد. در سایر محیط‌ها، Mongoose پیش از ایجاد Service آن‌ها را ساخته است، زیرا گزینهٔ `waitForModelInit` روی اتصال منتظر ساخت آن‌ها می‌ماند (بخش [یکپارچه‌سازی اجزای برنامه](/tutorials/mongodb-crud-api#یکپارچهسازی-اجزای-برنامه) را ببینید).
- وقتی `findById()` چیزی پیدا نکند، **`findOne()` پاسخ 404 می‌دهد**. شناسه از قبل اعتبارسنجی شده است، بنابراین این حالت «معتبر اما ناشناس» است.
- **`remove()` مقدار `deletedCount` را بررسی می‌کند**. این مقدار از همان دستور حذف به دست می‌آید و نیازی نیست ابتدا محصول خوانده شود.

##### به‌روزرسانی تنها Fieldهای ارسالی Client

`update()` یک `findOneAndUpdate()` همراه با `$set` ارسال می‌کند. Zod، Fieldهایی را که Client ارسال نکرده کنار می‌گذارد، بنابراین `$set` تنها Fieldهای ارسالی را می‌نویسد و نه هیچ چیز دیگر: یک `PATCH` که قیمت را تغییر می‌دهد، نام، توضیحات و موجودی را به همان صورت باقی می‌گذارد، هر طور که در این میان تغییر کرده باشند. سه مورد می‌توانند این رفتار را مختل کنند:

- **ذخیرهٔ کل یک Document.** خواندن محصول، ادغام بدنه در آن و فراخوانی `save()` یا `replaceOne()` هر Field خوانده‌شده را دوباره می‌نویسد، از جمله مواردی که یک Request دیگر در این میان تغییر داده است.
- **مقدار پیش‌فرض در Schema به‌روزرسانی.** `createProductSchema.partial()` مقدار `.default('')` مربوط به `description` را حفظ می‌کرد و توضیحات را در هر `PATCH` بدون توضیحات پاک می‌کرد.
- **یک Object تودرتو در `$set`.** `$set` کل مقدار یک Field را جایگزین می‌کند: برای یک Object به نام `dimensions`، یک `PATCH` تنها با `width` مقدار `height` آن را حذف می‌کرد. یک Property از یک Object تودرتو را با مسیر نقطه‌دار یعنی `'dimensions.width'` تنظیم کنید.

اگر مقدار یک Field برابر `null` باشد، API به‌جای ذخیرهٔ `null` پاسخ 400 می‌دهد. اگر فهرست Fieldهای ارسالی برای به‌روزرسانی خالی باشد نیز همین پاسخ را می‌دهد. `runValidators: true` باعث می‌شود Mongoose قواعد خود Schema، مانند `min: 0` روی `stock`، را روی به‌روزرسانی‌ها نیز اعمال کند؛ بدون آن، آن‌ها را تنها روی `create()` و `save()` بررسی می‌کند.

##### جلوگیری از به‌روزرسانی‌های ازدست‌رفته با شمارهٔ نسخه

Ada و Bob هر دو فرم ویرایش صفحه‌کلید را در نسخهٔ 1 باز می‌کنند. Ada قیمت را تغییر می‌دهد؛ یک دقیقه بعد، Bob نسخه‌ای را که هنوز باز دارد ذخیره می‌کند. بدون شمارهٔ نسخه، هر دو Request موفق می‌شوند و اگر فرم Bob همهٔ Fieldها را ارسال کند، تغییر قیمت Ada از بین می‌رود. بنابراین هر به‌روزرسانی مشخص می‌کند از روی کدام نسخه ساخته شده است. Filter به‌روزرسانی با `_id` محصول و `version` ارسالی Client تطابق می‌یابد و همان دستور `version` را یکی افزایش می‌دهد. MongoDB، Filter و به‌روزرسانی را به‌صورت Atomic روی یک Document اعمال می‌کند، بنابراین از میان دو به‌روزرسانی از روی نسخهٔ 1، دقیقاً یکی محصول را در نسخهٔ 1 پیدا می‌کند. دیگری چیزی را تغییر نمی‌دهد و Service پاسخ 409 Conflict می‌دهد که به Client می‌گوید محصول را دوباره بخواند و تصمیم را به کاربر بسپارد. یک Query دوم این حالت را از محصولی که وجود ندارد (404) متمایز می‌کند. پاسخ 409 یک `errorCode` دارد تا Client بدون تجزیهٔ پیام بتواند آن را از SKU تکراری تشخیص دهد (بخش [کدهای خطای قابل‌خواندن توسط ماشین](/exception-filters#machine-readable-error-codes) را ببینید).

این Optimistic Concurrency است: هنگام نگاه کردن کاربر به فرم هیچ چیز قفل نمی‌شود. گزینهٔ Schema `optimisticConcurrency` در Mongoose همین کار را تنها برای `save()` انجام می‌دهد. در این حالت، خواندن و سپس نوشتن Document در مجموع به دو رفت‌وبرگشت نیاز دارد. برای به‌روزرسانی شرطی یک رفت‌وبرگشت کافی است. [Test](/tutorials/mongodb-crud-api#test-it) پایان این آموزش ده به‌روزرسانی با یک نسخهٔ واحد را هم‌زمان ارسال می‌کند و بررسی می‌کند که دقیقاً یکی اعمال شود.

#### صفحه‌بندی، فیلتر کردن و مرتب‌سازی فهرست

`GET /products` یک صفحه از کاتالوگ را با اندازهٔ صفحهٔ پیش‌فرض و یک سقف برمی‌گرداند تا با یک Request کل Collection خوانده نشود. بقیهٔ Schemaهای Request:

```typescript
@@filename(src/products/products.schemas)
// ...

// The cursor is opaque to the client, but it's client input all the same: it's
// decoded and validated like the rest of the query, before it reaches a filter.
const cursor = z
  .base64url()
  .max(200)
  .transform((value, ctx) => {
    try {
      return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Invalid cursor' });
      return z.NEVER;
    }
  })
  // The sort value (a price, or a creation time in milliseconds) and the _id of the page's last product.
  // Bounded: 1e300 is a number, but not a date MongoDB can compare with.
  .pipe(z.tuple([z.number().int().min(0).max(8.64e15), objectId]));

// Strict: an unknown or misspelled parameter is a 400, not an unfiltered list.
export const listProductsQuerySchema = z.strictObject({
  category: category.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z.stringbool().optional(),
  // Only the sorts that have an index: see the schema.
  sort: z.enum(['-createdAt', 'price', '-price']).default('-createdAt'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: cursor.optional(),
});
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
```

فهرست با **Cursor** صفحه‌بندی می‌شود، نه با `page` و `skip()`. دستور `skip(n)` پیش از برگرداندن هر نتیجه‌ای از روی `n` محصول عبور می‌کند، بنابراین صفحات عمیق‌تر کندتر می‌شوند و محصولی که هنگام خواندن صفحهٔ 1 ساخته شود همهٔ محصولات بعدی را جابه‌جا می‌کند و در نتیجه صفحهٔ 2 یک محصول را تکرار می‌کند. Cursor آخرین محصول صفحه را مشخص می‌کند و صفحهٔ بعد پس از آن شروع می‌شود. Client مقدار `nextCursor` هر صفحه را به‌عنوان `cursor` برمی‌گرداند و وقتی `null` شد متوقف می‌شود.

- **فقط ترتیب‌های موجود در Whitelist مجازند.** هر ترتیب مجاز روی Field خود یک Index و برای فهرست فیلترشده یکی با `category` در ابتدا دارد، بنابراین MongoDB صرف‌نظر از عمق صفحه تنها یک صفحه از ورودی‌های Index را می‌خواند. مرتب‌سازی روی هر Field دیگر، پیش از برگرداندن نخستین مورد، همهٔ محصولات منطبق را می‌خواند و مرتب می‌کرد. برای افزودن یک مرتب‌سازی، ابتدا Index آن را اضافه کنید.
- **هر مرتب‌سازی به `_id` ختم می‌شود.** بسیاری از محصولات هم‌قیمت‌اند. بدون یک معیار دوم برای مرتب‌سازی، ترتیب این محصولات مشخص نیست و ممکن است محصولی هنگام صفحه‌بندی تکرار شود یا جا بیفتد. `_id` یکتاست، بنابراین قیمت و `_id` با هم یک ترتیب کامل تشکیل می‌دهند و Cursor هر دو را نگه می‌دارد.
- **Cursor ورودی Client است.** این مقدار یک JSON کدگذاری‌شده با base64url است و هیچ چیز جلوی Client را از ارسال مقدار خودش نمی‌گیرد. Schema آن را Decode و اعتبارسنجی می‌کند، بنابراین یک Cursor دست‌کاری‌شده با یک Operator Object در جای قیمت پاسخ 400 می‌گیرد.
- **Query Schema سخت‌گیرانه است.** `z.strictObject()` Parameterهایی را که اعلان نکرده رد می‌کند، بنابراین یک `?catgory=mice` با املای اشتباه به‌جای کاتالوگ فیلترنشده پاسخ 400 می‌گیرد. Query Parser متعلق به Node Adapter مقدار `?category[$ne]=x` را به‌صورت یک Parameter با نام `category[$ne]` نگه می‌دارد که به همان دلیل رد می‌شود؛ با یک Parser سازندهٔ Objectهای تودرتو، مانند `qs`، تبدیل به یک Object می‌شد که String Schema آن را رد می‌کند.

متد `list()` در Service، Query را به یک Filter و یک Sort تبدیل می‌کند:

```typescript
@@filename(src/products/products.service)
import type { Model, QueryFilter } from 'mongoose';
import { Product, type ProductDocument } from './product.schema.js';
import type { CreateProductDto, ListProductsQuery, UpdateProductDto } from './products.schemas.js';

export interface ProductPage {
  items: ProductDocument[];
  /** Pass it back as `cursor` for the next page; `null` on the last one. */
  nextCursor: string | null;
}

// Each sort orders by _id last, so products with the same price keep a fixed order.
const sorts = {
  '-createdAt': { field: 'createdAt', direction: -1 },
  price: { field: 'price', direction: 1 },
  '-price': { field: 'price', direction: -1 },
} as const satisfies Record<ListProductsQuery['sort'], unknown>;

@Injectable()
export class ProductsService implements OnModuleInit {
  // ...

  async list({ category, minPrice, maxPrice, inStock, sort, limit, cursor }: ListProductsQuery): Promise<ProductPage> {
    const { field, direction } = sorts[sort];
    // Built field by field from validated values: no request object is ever spread into a filter.
    const filter: QueryFilter<Product> = {};
    if (category !== undefined) {
      filter.category = category;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = { $gte: minPrice ?? 0, $lte: maxPrice ?? Number.MAX_SAFE_INTEGER };
    }
    if (inStock !== undefined) {
      filter.stock = inStock ? { $gt: 0 } : 0;
    }
    if (cursor) {
      // The products after the cursor in sort order: a later sort value, or the same one and a later _id.
      const [lastValue, lastId] = cursor;
      const value = field === 'createdAt' ? new Date(lastValue) : lastValue;
      const after = direction === 1 ? '$gt' : '$lt';
      filter.$and = [
        { [field]: { [direction === 1 ? '$gte' : '$lte']: value } },
        { $or: [{ [field]: { [after]: value } }, { _id: { [after]: lastId } }] },
      ];
    }

    // One more than a page: if it comes back, there's a next page.
    const found = await this.productModel
      .find(filter)
      .sort({ [field]: direction, _id: direction })
      .limit(limit + 1);
    const items = found.slice(0, limit);
    const last = items.at(-1);
    const nextCursor =
      found.length > limit && last
        ? Buffer.from(JSON.stringify([+last[field], last.id])).toString('base64url')
        : null;
    return { items, nextCursor };
  }
}
```

برای `sort=-price`، شرط Cursor این‌گونه خوانده می‌شود: «قیمتی کمتر، یا همان قیمت و `_id` کمتر». شرط بیرونی `$lte` روی قیمت به MongoDB اجازه می‌دهد اسکن Index خود را از Cursor شروع کند. اجرای `explain()` روی یک صفحهٔ بعدی `?category=mice&sort=-price&limit=5`، Index `category_1_price_1__id_1`، نبود مرحلهٔ `SORT` و بررسی 6 Document را نشان می‌دهد: صفحهٔ جاری و یک محصول اضافی که به `list()` می‌گوید صفحهٔ بعدی وجود دارد.

Controller پنج Route را همراه با Schemaها روی Parameterهای آن‌ها به Service نگاشت می‌کند:

```typescript
@@filename(src/products/products.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createProductSchema,
  listProductsQuerySchema,
  objectId,
  updateProductSchema,
  type CreateProductDto,
  type ListProductsQuery,
  type UpdateProductDto,
} from './products.schemas.js';
import { ProductsService } from './products.service.js';

const productId = { schema: objectId };

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  list(@Query({ schema: listProductsQuerySchema }) query: ListProductsQuery) {
    return this.productsService.list(query);
  }

  @Get(':id')
  findOne(@Param('id', productId) id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createProductSchema }) dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Patch(':id')
  update(@Param('id', productId) id: string, @Body({ schema: updateProductSchema }) dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', productId) id: string) {
    return this.productsService.remove(id);
  }
}
```

`POST` به‌طور پیش‌فرض `201 Created` پاسخ می‌دهد و `DELETE` مقدار `204 No Content` را تنظیم می‌کند، زیرا چیزی برای برگرداندن وجود ندارد. Products Module مسئول ثبت Model، Controller و Service است:

```typescript
@@filename(src/products/products.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Product, ProductSchema } from './product.schema.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }])],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
```

`MongooseModule.forFeature()`، Model را روی اتصالی ثبت می‌کند که `MongooseModule.forRootAsync()` در Root Module باز می‌کند و آن را با `@InjectModel(Product.name)` قابل تزریق می‌سازد.

#### پاسخ 409 برای کلیدهای تکراری

وقتی یک درج یا به‌روزرسانی به دو محصول SKU یکسان بدهد، MongoDB آن را با یک `MongoServerError` دارای `code` برابر `11000` رد می‌کند. Nest این خطا را نمی‌شناسد، بنابراین Client پاسخ 500 می‌گیرد که بر اساس آن نمی‌تواند تشخیص دهد چه اقدامی لازم است. این یک تعارض با داده‌های موجود یعنی 409 است و یک [Exception Filter](/exception-filters#inheritance) می‌تواند برای همهٔ Collectionها یکجا این را اعلام کند:

```typescript
@@filename(src/common/duplicate-key.filter)
import { ConflictException, Catch, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { mongo } from 'mongoose';

const DUPLICATE_KEY = 11000;

/** A unique index refused the write: a 409 that names the field, rather than a 500. */
@Catch(mongo.MongoServerError)
export class DuplicateKeyFilter extends BaseExceptionFilter {
  catch(error: mongo.MongoServerError, host: ArgumentsHost) {
    if (error.code !== DUPLICATE_KEY) {
      // Any other database error is still a 500, and logged as one.
      return super.catch(error, host);
    }
    // keyValue holds the values the index refused, e.g. { sku: 'KB-001' }.
    const fields = Object.keys(error.keyValue ?? {});
    const message = `This ${fields.join(', ') || 'key'} is already taken`;
    super.catch(new ConflictException(message, { errorCode: 'DUPLICATE_KEY' }), host);
  }
}
```

- **`MongoServerError` متعلق به نسخهٔ Driver خود Mongoose را می‌گیرد**، یعنی `mongo` از `mongoose`، تا کلاس خطا دقیقاً با کلاس خطایی که Mongoose پرتاب می‌کند یکسان باشد.
- **هر خطای دیگر Server به `BaseExceptionFilter` می‌رود** که مانند حالت بدون Filter پاسخ 500 می‌دهد و آن را Log می‌کند. اگر یک Filter برای هر خطایی از MongoDB پاسخ 409 بدهد، خطاهای واقعی را پنهان می‌کند.
- **پیام نام Field را ذکر می‌کند، نه مقدار آن را** که `keyValue` نیز نگه می‌دارد: پیامی که مقادیر را بازتاب دهد روزی مقداری را بازتاب می‌دهد که نباید.

Root Module آن را در بخش بعدی با `APP_FILTER` ثبت می‌کند.

> info **نکته** یک بررسی پیش از درج مانند «آیا این SKU قبلاً ثبت شده است؟» جایگزین Index نمی‌شود. ممکن است هر دو Request پیش از آنکه هیچ‌کدام محصولی درج کند، بررسی را انجام دهند و سپس هر دو درج موفق شوند. Test پایان این آموزش ده درخواست ایجاد با یک SKU یکسان را هم‌زمان ارسال می‌کند: Index تنها به یکی اجازهٔ عبور می‌دهد.

#### افزودن Health Checkها

یک پلتفرم Container دو پرسش مطرح می‌کند: آیا فرایند زنده است و آیا هم‌اکنون می‌تواند به Requestها پاسخ دهد؟ [`@nestjs/terminus`](/reliability/terminus) به هر دو پاسخ می‌دهد و یک Indicator برای Mongoose دارد که اتصال بازشده توسط `@nestjs/mongoose` را Ping می‌کند (بخش [سایر Indicatorهای پایگاه‌داده](/reliability/terminus#سایر-indicatorهای-پایگاهداده) را ببینید):

```typescript
@@filename(src/health/health.controller)
import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, MongooseHealthIndicator } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly mongoose: MongooseHealthIndicator,
  ) {}

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.mongoose.pingCheck('mongodb').withTimeout('1s')]);
  }
}
```

Health Module، Terminus را Import می‌کند که `HealthCheckService` و `MongooseHealthIndicator` را فراهم می‌کند:

```typescript
@@filename(src/health/health.module)
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller.js';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}
```

در بررسی Liveness وضعیت پایگاه‌داده اهمیتی ندارد: راه‌اندازی مجدد مشکل آن را برطرف نمی‌کند. بررسی Readiness زمانی شکست می‌خورد که MongoDB ظرف یک ثانیه به Ping پاسخ ندهد و پلتفرم تا موفقیت مجدد بررسی Readiness، ترافیکی به این Instance نمی‌فرستد.

#### یکپارچه‌سازی اجزای برنامه

Root Module اتصال را با URI موجود در پیکربندی باز می‌کند و Validation Pipe و Filter را برای هر Route ثبت می‌کند:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { createObserveModule } from '@nestjs/observe';
import { DuplicateKeyFilter } from './common/duplicate-key.filter.js';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { ProductsModule } from './products/products.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'products-api',
    }),
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        uri: config.get('MONGODB_URI', { infer: true }),
        // How long a query waits for a reachable server before it fails (the driver's default is 30s).
        serverSelectionTimeoutMS: 5_000,
        // Builds the schemas' indexes at startup. Production builds them in a release step instead.
        autoIndex: config.get('NODE_ENV', { infer: true }) !== 'production',
        // Every model waits for its collection and indexes before it's injected.
        waitForModelInit: true,
      }),
    }),
    ProductsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_FILTER, useClass: DuplicateKeyFilter },
  ],
})
export class AppModule {}
```

- **`forRootAsync()`** پس از اعتبارسنجی توسط `ConfigModule`، URI را از `ConfigService` می‌خواند و هنگام توقف برنامه اتصال را می‌بندد (بخش [پیکربندی Async](/data/mongodb#async-configuration) را ببینید).
- **`serverSelectionTimeoutMS`** مدت‌زمانی است که یک عملیات منتظر یک MongoDB Server در دسترس می‌ماند. با مقدار پیش‌فرض 30 ثانیه‌ای Driver، هنگام قطعی، Request پیش از دریافت پاسخ 500 به همین مدت معطل می‌ماند. اگر این مقدار را روی پنج ثانیه تنظیم کنید، پاسخ 500 پس از پنج ثانیه می‌رسد.
- **`autoIndex`** به‌جز در محیط Production روشن است، جایی که [یک مرحلهٔ انتشار](/tutorials/mongodb-crud-api#create-indexes-in-production) Indexها را می‌سازد.
- **`waitForModelInit`** باعث می‌شود هر Model پیش از تزریق شدن، منتظر `model.init()` بماند که Collection را می‌سازد و Indexها را ایجاد می‌کند. بدون آن، Mongoose آن‌ها را در پس‌زمینه می‌سازد: برنامه می‌تواند پیش از وجود Unique Index روی `sku` به Requestها پاسخ دهد، و اگر Collection از قبل دارای SKU تکراری باشد، ساخت آن بدون حتی یک خط Log شکست می‌خورد و برنامه از آن پس مقادیر تکراری را می‌پذیرد. با فعال بودن آن، ساخت ناموفق Index باعث می‌شود راه‌اندازی با خطای MongoDB متوقف شود. این گزینه به `@nestjs/mongoose` نسخهٔ 12.0.2 یا بالاتر نیاز دارد (بخش [انتظار برای Indexها](/data/mongodb#wait-for-indexes) را ببینید).
- **Pipe و Filter جزو Providerهای `AppModule` هستند**، به‌جای فراخوانی در `main.ts`، تا Testها که `AppModule` را بدون `main.ts` راه‌اندازی می‌کنند نیز آن‌ها را دریافت کنند.
- **`ObserveModule` در `imports` اول می‌آید**، همانند [شروع سریع SDK](/observability/sdk#quick-start): Moduleها به ترتیب معکوس متوقف می‌شوند، بنابراین آخرین موردی است که متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [توقف](/observability/sdk#shutdown) را ببینید). `createObserveModule()` آن را همراه با `ObserveInstrument` برمی‌گرداند که `main.ts` به Nest ارسال می‌کند.
- **تا زمانی که پروژه را متصل نکنید، جفت کلید خالی است.** بدون آن، SDK چیزی ارسال نمی‌کند و هنگام راه‌اندازی این موضوع را اعلام می‌کند. دستور `npx @nestjs/observe link` مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` می‌نویسد و `--env-file .env` را به Script `start` اضافه می‌کند تا پیش از Import شدن `AppModule` و زمانی که SDK آن‌ها را می‌خواند در محیط موجود باشند (بخش [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) را ببینید).

`main.ts` برنامه را روی Node Adapter می‌سازد و آنچه را به لبهٔ هر API تعلق دارد اضافه می‌کند. هنگام استفاده از Adapter، گزینه‌های برنامه، از جمله `instrument`، آرگومان سوم هستند:

```typescript
@@filename(src/main)
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';

const production = process.env.NODE_ENV === 'production';
const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  // One JSON object per line in production; readable text in development.
  logger: new ConsoleLogger({ json: production }),
});
app.useSecurityHeaders();
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });

const document = new DocumentBuilder().setTitle('Products API').setVersion('1.0').build();
SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));

await app.listen(config.get('PORT', { infer: true }));
```

- **Logهای JSON در محیط Production.** وقتی `NODE_ENV` برابر `production` باشد `ConsoleLogger` یک JSON Object در هر خط می‌نویسد و در غیر این صورت متن خوانا (بخش [ثبت Log در قالب JSON](/application/logger#ثبت-log-در-قالب-json) را ببینید). این Logger پیش از خواندن `.env` توسط `ConfigModule` ساخته می‌شود، بنابراین `NODE_ENV` را از محیط فرایند می‌خواند، جایی که پلتفرم شما آن را تنظیم می‌کند.
- **Headerهای امنیتی.** `app.useSecurityHeaders()` همان Headerهایی را که [Helmet](https://helmetjs.github.io/) با پیش‌فرض‌های خود ارسال می‌کند روی هر Response، از جمله خطاها، می‌فرستد (بخش [Headerهای امنیتی](/security/helmet) را ببینید).
- **Shutdown Hookها.** `enableShutdownHooks()` باعث می‌شود برنامه با دریافت `SIGTERM`، که یک پلتفرم Container در هر Deploy ارسال می‌کند، بسته شود: Server پذیرش اتصال‌های جدید را متوقف می‌کند و `@nestjs/mongoose` اتصال MongoDB را می‌بندد.
- **CORS از روی پیکربندی.** هیچ Origin مرورگری مجاز نیست مگر اینکه `CORS_ORIGINS` آن را فهرست کرده باشد. فراخوانی `enableCors()` بدون `origin` به هر وب‌سایتی با `Access-Control-Allow-Origin: *` پاسخ می‌داد (بخش [Originهای مجاز پیش‌فرض](/security/cors#originهای-مجاز-پیشفرض) را ببینید).
- **یک سند OpenAPI.** [`@nestjs/swagger`](/openapi/introduction) آن را از روی Controllerها می‌سازد و بدنه‌های Request، Query Parameterها و Route Parameterها را از همان Zod Schemaهایی می‌گیرد که آن‌ها را اعتبارسنجی می‌کنند (بخش [Standard Schema](/openapi/introduction#standard-schema-zod-valibot) را ببینید). Swagger UI در `http://localhost:3000/docs` و سند در `http://localhost:3000/docs-json` قرار دارند.

Parameter شناسه در سند OpenAPI، برگرفته از `objectId`:

```json
{
  "name": "id",
  "required": true,
  "in": "path",
  "schema": {
    "type": "string",
    "pattern": "^[0-9a-f]{24}$"
  }
}
```

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start
```

یک محصول ایجاد کنید. Response دارای `id` و `version` است و هیچ `_id` یا `__v` ندارد:

```bash
$ curl localhost:3000/products --json '{"sku":"kb-001","name":"Mechanical keyboard","description":"Hot-swappable switches","category":"Keyboards","price":12900,"stock":5}'
{"sku":"KB-001","name":"Mechanical keyboard","description":"Hot-swappable switches","category":"keyboards","price":12900,"stock":5,"version":1,"createdAt":"2026-11-23T18:54:18.607Z","updatedAt":"2026-11-23T18:54:18.607Z","id":"6b048bda3718dc2b670713ac"}
```

تغییر حروف SKU به حروف کوچک، آن را به یک SKU متفاوت تبدیل نمی‌کند و Unique Index آن را رد می‌کند. مقداری که Object باشد، مانند آنچه تزریق Operator ارسال می‌کند، هرگز به MongoDB نمی‌رسد:

```bash
$ curl localhost:3000/products --json '{"sku":"KB-001","name":"Compact keyboard","category":"keyboards","price":8900,"stock":3}'
{"message":"This sku is already taken","error":"Conflict","statusCode":409,"errorCode":"DUPLICATE_KEY"}
$ curl localhost:3000/products --json '{"sku":"KB-002","name":{"$gt":""},"category":"keyboards","price":8900,"stock":3}'
{"message":["name: Invalid input: expected string, received object"],"error":"Bad Request","statusCode":400}
```

شناسه‌ای که قالب نادرستی دارد نشان‌دهندهٔ اشتباه Client است. اگر قالب شناسه درست باشد اما با هیچ محصولی تطابق نداشته باشد، یعنی محصول وجود ندارد:

```bash
$ curl localhost:3000/products/not-an-id
{"message":["Invalid ObjectId"],"error":"Bad Request","statusCode":400}
$ curl localhost:3000/products/507f1f77bcf86cd799439011
{"message":"Product not found","error":"Not Found","statusCode":404}
```

قیمت را از نسخهٔ 1 تغییر دهید. تغییر دوم از همان نسخهٔ 1 توسط یک Client بی‌خبر از تغییر اول رد می‌شود، و نسخه‌ای که یک Operator باشد نیز همین‌طور:

```bash
$ curl -X PATCH localhost:3000/products/6b048bda3718dc2b670713ac --json '{"price":13900,"version":1}'
{"sku":"KB-001","name":"Mechanical keyboard","description":"Hot-swappable switches","category":"keyboards","price":13900,"stock":5,"version":2,"createdAt":"2026-11-23T18:54:18.607Z","updatedAt":"2026-11-23T18:54:29.338Z","id":"6b048bda3718dc2b670713ac"}
$ curl -X PATCH localhost:3000/products/6b048bda3718dc2b670713ac --json '{"stock":4,"version":1}'
{"message":"Product has changed since version 1","error":"Conflict","statusCode":409,"errorCode":"VERSION_CONFLICT"}
$ curl -X PATCH localhost:3000/products/6b048bda3718dc2b670713ac --json '{"stock":4,"version":{"$gte":0}}'
{"message":["version: Invalid input: expected number, received object"],"error":"Bad Request","statusCode":400}
```

چهار ماوس را به همین شکل اضافه کنید، دو مورد از آن‌ها با قیمت یکسان، و آن‌ها را بر اساس قیمت، دو به دو، صفحه‌بندی کنید. صفحهٔ دوم پس از Cursor شروع می‌شود که قیمت و `_id` آخرین محصول را نگه می‌دارد. Filterها با هم ترکیب می‌شوند و یک Sort یا Parameter اعلان‌نشده در Schema پاسخ 400 می‌گیرد (`-g` مانع از خواندن کروشه‌ها به‌عنوان الگو توسط curl می‌شود):

```bash
$ curl 'localhost:3000/products?category=mice&sort=price&limit=2'
{"items":[{"sku":"MS-001","name":"Wired mouse",...,"price":1900,"stock":12,...,"id":"6b048bef3718dc2b670713ae"},{"sku":"MS-002","name":"Wireless mouse",...,"price":2900,"stock":0,...,"id":"6b048bef3718dc2b670713af"}],"nextCursor":"WzI5MDAsIjZiMDQ4YmVmMzcxOGRjMmI2NzA3MTNhZiJd"}
$ curl 'localhost:3000/products?category=mice&sort=price&limit=2&cursor=WzI5MDAsIjZiMDQ4YmVmMzcxOGRjMmI2NzA3MTNhZiJd'
{"items":[{"sku":"MS-003","name":"Vertical mouse",...,"price":2900,"stock":4,...,"id":"6b048bef3718dc2b670713b0"},{"sku":"MS-004","name":"Trackball",...,"price":4900,"stock":2,...,"id":"6b048bfc3718dc2b670713b1"}],"nextCursor":null}
$ curl 'localhost:3000/products?category=mice&inStock=true&maxPrice=3000'
{"items":[{"sku":"MS-003","name":"Vertical mouse",...,"price":2900,"stock":4,...},{"sku":"MS-001","name":"Wired mouse",...,"price":1900,"stock":12,...}],"nextCursor":null}
$ curl 'localhost:3000/products?sort=stock'
{"message":["sort: Invalid option: expected one of \"-createdAt\"|\"price\"|\"-price\""],"error":"Bad Request","statusCode":400}
$ curl -g 'localhost:3000/products?category[$ne]=mice'
{"message":["Unrecognized key: \"category[$ne]\""],"error":"Bad Request","statusCode":400}
```

محصول را حذف کنید. حذف دوم چیزی پیدا نمی‌کند:

```bash
$ curl -i -X DELETE localhost:3000/products/6b048bda3718dc2b670713ac
HTTP/1.1 204 No Content
...
$ curl -X DELETE localhost:3000/products/6b048bda3718dc2b670713ac
{"message":"Product not found","error":"Not Found","statusCode":404}
```

وقتی MongoDB دیگر پاسخ ندهد، بررسی Readiness ظرف Timeout یک‌ثانیه‌ای خود شکست می‌خورد، در حالی که بررسی Liveness همچنان موفق است:

```bash
$ curl localhost:3000/health/ready
{"status":"ok","info":{"mongodb":{"responseTime":5,"status":"up"}},"error":{},"details":{"mongodb":{"responseTime":5,"status":"up"}}}
$ docker pause catalog-db
$ curl -i localhost:3000/health/ready
HTTP/1.1 503 Service Unavailable
...
{"status":"error","info":{},"error":{"mongodb":{"message":"timeout of 1000ms exceeded","responseTime":1001,"status":"down"}},"details":{"mongodb":{"message":"timeout of 1000ms exceeded","responseTime":1001,"status":"down"}}}
$ curl localhost:3000/health/live
{"status":"ok","info":{},"error":{},"details":{}}
$ docker unpause catalog-db
```

#### Test کردن

تضمین‌هایی که اینجا اهمیت دارند مربوط به هم‌زمانی هستند، بنابراین Testها روی یک MongoDB Server واقعی اجرا می‌شوند و Requestهای هم‌زمان را با `app.inject()`، که Node Adapter فراهم می‌کند، ارسال می‌کنند تا نیازی نباشد Server روی پورتی به اتصال‌های ورودی گوش دهد. آن‌ها `AppModule` واقعی را با یک تغییر راه‌اندازی می‌کنند: اتصال با اتصالی به یک پایگاه‌دادهٔ اختصاصی برای همان فایل Test جایگزین می‌شود که `createTestApp()` ابتدا آن را خالی می‌کند:

```typescript
@@filename(test/test-app)
import { getConnectionToken } from '@nestjs/mongoose';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mongoose';
import { AppModule } from '../src/app.module.js';

/**
 * The real AppModule, on a database of its own: `<database in TEST_MONGODB_URI>_<name>`,
 * emptied first. Each test file passes its own name, so files run in parallel.
 */
export async function createTestApp(name: string): Promise<NestNodeApplication> {
  const server = await createConnection(process.env.TEST_MONGODB_URI!).asPromise();
  const connection = server.useDb(`${server.name}_${name}`);
  await connection.dropDatabase();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getConnectionToken())
    .useValue(connection)
    .compile();
  const app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
  // Closing the application closes the connection too.
  return app.init();
}
```

`useDb()` از Pool اتصال اول به‌صورت مشترک استفاده می‌کند و بستن برنامه هر دو را می‌بندد. از آنجا که هر فایل پایگاه‌دادهٔ اختصاصی خودش را دارد، Vitest می‌تواند فایل‌ها را به‌صورت موازی اجرا کند. پیکربندی Test محیطی را که برنامه هنگام راه‌اندازی اعتبارسنجی می‌کند در اختیار آن می‌گذارد؛ این URI هرگز استفاده نمی‌شود:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    env: {
      // Validated at startup; the tests replace the connection with their own.
      MONGODB_URI: 'mongodb://unused-in-tests',
    },
  },
});
```

فایل اول Routeهای CRUD و مواردی را که رد می‌کنند پوشش می‌دهد:

```typescript
@@filename(test/products.e2e-spec)
import type { NestNodeApplication } from '@nestjs/platform-node';
import { createTestApp } from './test-app.js';

const url = process.env.TEST_MONGODB_URI;

describe.skipIf(!url)('Products API (e2e)', () => {
  let app: NestNodeApplication;

  beforeAll(async () => {
    app = await createTestApp('products');
  });
  afterAll(() => app.close());

  const keyboard = {
    sku: 'kb-001',
    name: 'Mechanical keyboard',
    description: 'Hot-swappable switches',
    category: 'Keyboards',
    price: 12900,
    stock: 5,
  };

  async function create(payload: object) {
    const res = await app.inject({ method: 'POST', url: '/products', payload });
    expect(res.statusCode).toBe(201);
    return res.json<{ id: string; version: number }>();
  }

  it('creates, reads, updates and deletes a product, with `id` and no `_id` or `__v`', async () => {
    const created = await create(keyboard);
    expect(created).toMatchObject({ sku: 'KB-001', category: 'keyboards', version: 1 });
    expect(created).not.toHaveProperty('_id');
    expect(created).not.toHaveProperty('__v');

    const found = await app.inject({ method: 'GET', url: `/products/${created.id}` });
    expect(found.json()).toEqual(created);

    const updated = await app.inject({
      method: 'PATCH',
      url: `/products/${created.id}`,
      payload: { price: 13900, version: 1 },
    });
    expect(updated.statusCode).toBe(200);
    // Only the price changed: the fields the client didn't send are untouched.
    expect(updated.json()).toMatchObject({ ...created, price: 13900, version: 2, updatedAt: expect.any(String) });

    expect((await app.inject({ method: 'DELETE', url: `/products/${created.id}` })).statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: `/products/${created.id}` })).statusCode).toBe(404);
  });

  it('answers 400 for a malformed id and 404 for an unknown one', async () => {
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const res = await app.inject({ method, url: '/products/not-an-id', payload: { stock: 1, version: 1 } });
      expect(res.statusCode).toBe(400);
    }
    const unknown = await app.inject({ method: 'GET', url: '/products/507f1f77bcf86cd799439011' });
    expect(unknown.statusCode).toBe(404);
    const unknownUpdate = await app.inject({
      method: 'PATCH',
      url: '/products/507f1f77bcf86cd799439011',
      payload: { stock: 1, version: 1 },
    });
    expect(unknownUpdate.statusCode).toBe(404);
  });

  it('answers 409 for a duplicate SKU, in any letter case, on create and on update', async () => {
    await create({ ...keyboard, sku: 'MS-001', name: 'Mouse' });
    const duplicate = await app.inject({ method: 'POST', url: '/products', payload: { ...keyboard, sku: 'ms-001' } });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ errorCode: 'DUPLICATE_KEY' });

    const other = await create({ ...keyboard, sku: 'MS-002', name: 'Mouse 2' });
    const renamed = await app.inject({
      method: 'PATCH',
      url: `/products/${other.id}`,
      payload: { sku: 'MS-001', version: other.version },
    });
    expect(renamed.statusCode).toBe(409);
  });

  it('refuses query operators wherever a value is expected', async () => {
    const { id } = await create({ ...keyboard, sku: 'OP-001' });
    const attempts = [
      { method: 'POST', url: '/products', payload: { ...keyboard, sku: 'OP-002', name: { $gt: '' } } },
      // A version of { $gte: 0 } would match any version, and skip the stale-write check.
      { method: 'PATCH', url: `/products/${id}`, payload: { stock: 0, version: { $gte: 0 } } },
      { method: 'GET', url: '/products?category[$ne]=keyboards' },
      { method: 'GET', url: '/products?category=a&category=b' },
      { method: 'GET', url: `/products?cursor=${encode([{ $gt: 0 }, id])}` },
      { method: 'GET', url: `/products?cursor=${encode([1e300, id])}` },
      { method: 'GET', url: '/products?sort=stock' },
    ] as const;
    for (const attempt of attempts) {
      expect((await app.inject(attempt)).statusCode).toBe(400);
    }
    const product = await app.inject({ method: 'GET', url: `/products/${id}` });
    expect(product.json()).toMatchObject({ name: 'Mechanical keyboard', stock: 5, version: 1 });
  });

  it('refuses an update with nothing to update, or with a null field', async () => {
    const { id } = await create({ ...keyboard, sku: 'NU-001' });
    for (const payload of [{ version: 1 }, { name: null, version: 1 }, { price: 19.99, version: 1 }]) {
      expect((await app.inject({ method: 'PATCH', url: `/products/${id}`, payload })).statusCode).toBe(400);
    }
  });

  it('pages through a filtered list in every sort, without repeating or skipping a product', async () => {
    // Twelve mice at four prices: ties that only the _id tiebreaker orders.
    const ids = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const { id } = await create({ sku: `PG-${i}`, name: `Mouse ${i}`, category: 'mice', price: 1000 + (i % 4) * 500, stock: i % 3 });
      ids.add(id);
    }

    type Item = { id: string; price: number; createdAt: string };
    for (const [sort, key, sign] of [['-createdAt', 'createdAt', -1], ['price', 'price', 1], ['-price', 'price', -1]] as const) {
      const seen: Item[] = [];
      let cursor: string | null = null;
      do {
        const res = await app.inject({
          method: 'GET',
          url: `/products?category=mice&sort=${sort}&limit=5${cursor ? `&cursor=${cursor}` : ''}`,
        });
        expect(res.statusCode).toBe(200);
        const page: { items: Item[]; nextCursor: string | null } = res.json();
        seen.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);

      expect(seen.map((p) => p.id).sort()).toEqual([...ids].sort());
      expect(seen.every((p) => !('_id' in p))).toBe(true);
      const values = seen.map((p) => (key === 'price' ? p.price : Date.parse(p.createdAt)));
      expect(values).toEqual([...values].sort((a, b) => sign * (a - b)));
    }

    const inStock = await app.inject({ method: 'GET', url: '/products?category=mice&inStock=true&maxPrice=1500' });
    const items = inStock.json<{ items: { price: number; stock: number }[] }>().items;
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((p) => p.stock > 0 && p.price <= 1500)).toBe(true);
  });
});

function encode(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
```

فایل دوم چند Request را برای نوشتن داده‌ها به‌طور هم‌زمان ارسال می‌کند. ده به‌روزرسانی از روی یک نسخهٔ واحد باید دقیقاً یک تغییر ایجاد کنند و ده درخواست ایجاد با یک SKU یکسان باید دقیقاً یک محصول بسازند:

```typescript
@@filename(test/concurrency.e2e-spec)
import type { NestNodeApplication } from '@nestjs/platform-node';
import { createTestApp } from './test-app.js';

const url = process.env.TEST_MONGODB_URI;

describe.skipIf(!url)('Concurrent writes (e2e)', () => {
  let app: NestNodeApplication;

  beforeAll(async () => {
    app = await createTestApp('concurrency');
  });
  afterAll(() => app.close());

  it('applies one of ten concurrent updates of the same version, and refuses the rest', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/products',
      payload: { sku: 'RACE-1', name: 'Desk mat', category: 'desk', price: 2500, stock: 10 },
    });
    const { id } = created.json<{ id: string }>();

    // Ten clients read version 1, and each sets a stock of its own.
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        app.inject({ method: 'PATCH', url: `/products/${id}`, payload: { stock: i, version: 1 } }),
      ),
    );

    const statuses = results.map((res) => res.statusCode);
    expect(statuses.sort()).toEqual([200, ...Array(9).fill(409)]);
    const winner = results.find((res) => res.statusCode === 200)!.json<{ stock: number }>();
    const product = (await app.inject({ method: 'GET', url: `/products/${id}` })).json();
    expect(product).toMatchObject({ version: 2, stock: winner.stock });
  });

  it('creates one of ten concurrent products with the same SKU', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        app.inject({
          method: 'POST',
          url: '/products',
          payload: { sku: 'race-2', name: `Lamp ${i}`, category: 'desk', price: 4900, stock: 1 },
        }),
      ),
    );
    expect(results.map((res) => res.statusCode).sort()).toEqual([201, ...Array(9).fill(409)]);
  });
});
```

یک Script به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

هر دو فایل را روی Container مربوط به MongoDB اجرا کنید. نام پایگاه‌داده‌های آن‌ها بر اساس نام پایگاه‌دادهٔ موجود در URI ساخته می‌شود، اینجا `catalog_test_products` و `catalog_test_concurrency`:

```bash
$ TEST_MONGODB_URI=mongodb://localhost:27017/catalog_test npm run test:e2e

 Test Files  2 passed (2)
      Tests  8 passed (8)
```

مقدار `version` را از Filter مربوط به `findOneAndUpdate()` در `update()` حذف کنید؛ نخستین Test هم‌زمانی شکست می‌خورد: هر ده به‌روزرسانی موفق می‌شوند و هر کدام تغییر قبلی را بازنویسی می‌کند. `_id` را از شرط Cursor در `list()` حذف کنید؛ Test مربوط به Pagination شکست می‌خورد: محصولاتی که در مرز صفحه قیمت یکسان دارند جا می‌افتند. `waitForModelInit` را از `AppModule` حذف کنید؛ `onModuleInit()` ممکن است در حالی که Mongoose هنوز در حال ساخت Indexها است آن‌ها را بررسی کند: برنامه از راه‌اندازی خودداری می‌کند و هر دو فایل پیش از نخستین Test خود شکست می‌خورند.

#### ساخت Indexها در Production

ساخت یک Index کل Collection را می‌خواند و در حین اجرا هر Request دیگری را کند می‌کند. مستندات Mongoose به همین دلیل خاموش کردن `autoIndex` را در محیط Production توصیه می‌کند که `AppModule` وقتی `NODE_ENV` برابر `production` باشد همین کار را انجام می‌دهد. در عوض یک مرحلهٔ انتشار، یک بار به ازای هر انتشار و پیش از شروع نسخهٔ جدید، Indexها را می‌سازد:

```typescript
@@filename(src/create-indexes)
import { createConnection } from 'mongoose';
import { envSchema } from './config.js';
import { Product, ProductSchema } from './products/product.schema.js';

// A release step: builds the indexes the schemas declare, before the new version starts.
const { MONGODB_URI } = envSchema.parse(process.env);
const connection = await createConnection(MONGODB_URI, { autoIndex: false }).asPromise();
try {
  // Creates the missing indexes and changes nothing else: unlike syncIndexes(), it never drops one.
  await connection.model(Product.name, ProductSchema).createIndexes();
  console.log('Indexes of products:', (await connection.collection('products').indexes()).map((index) => index.name));
} finally {
  await connection.close();
}
```

این یک Script سادهٔ Mongoose است، زیرا `AppModule` بدون همان Indexهایی که این Script می‌سازد از راه‌اندازی خودداری می‌کرد. `createIndexes()` Indexهایی را که وجود ندارند اضافه می‌کند؛ `syncIndexes()` Indexهایی را که Schema اعلان نکرده، از جمله هر Index اضافه‌شده به‌صورت دستی به دلیلی خاص، نیز حذف می‌کرد.

یک Script به `package.json` اضافه کنید. گزینهٔ `--env-file-if-exists` (در Node.js نسخهٔ 22.9 یا بالاتر) در محیط توسعه `.env` را می‌خواند و در جایی که پلتفرم محیط را تنظیم می‌کند تغییری ایجاد نمی‌کند:

```json
"db:indexes": "node --env-file-if-exists=.env dist/create-indexes.js"
```

اگر برنامه را پیش از مرحلهٔ انتشار در محیط Production اجرا کنید، راه‌اندازی متوقف می‌شود تا در نبود Unique Index، SKUهای تکراری پذیرفته نشوند (Stack Trace کوتاه شده است):

```bash
$ npm run build
$ NODE_ENV=production npm run start:prod
...
Error: Missing indexes on products: [{"sku":1},{"createdAt":-1,"_id":-1},{"price":1,"_id":1},{"category":1,"createdAt":-1,"_id":-1},{"category":1,"price":1,"_id":1}]. Run npm run db:indexes.
```

پس از مرحلهٔ انتشار، اجرا می‌شود و Logها را در قالب JSON می‌نویسد:

```bash
$ npm run db:indexes
Indexes of products: [
  '_id_',
  'sku_1',
  'createdAt_-1__id_-1',
  'price_1__id_1',
  'category_1_createdAt_-1__id_-1',
  'category_1_price_1__id_1'
]
$ NODE_ENV=production npm run start:prod
...
{"level":"log","pid":2641,"timestamp":1795460206229,"message":"Nest application successfully started","context":"NestApplication"}
```

#### چک‌لیست Production

- **مقدار `NODE_ENV` را روی `production` تنظیم کنید** و `npm run build` و `npm run db:indexes` را به‌عنوان یک مرحلهٔ انتشار، پیش از شروع نسخهٔ جدید، اجرا کنید. ساخت یک Index جدید روی یک Collection بزرگ مدتی طول می‌کشد: آن را در یک انتشار جداگانه، پیش از انتشاری که Queryهای آن به این Index نیاز دارند، اضافه کنید.
- **MongoDB را به‌صورت یک Replica Set اجرا کنید**، همان‌گونه که هر سرویس مدیریت‌شدهٔ MongoDB انجام می‌دهد. یک Server تکی نقطهٔ شکست واحد است و Transactionهای Multi-Document، که این API به آن‌ها نیازی ندارد، به Replica Set نیاز دارند. URI نوع `mongodb+srv://` در یک سرویس مدیریت‌شده از بررسی پیکربندی عبور می‌کند.
- **کاربر پایگاه‌دادهٔ برنامه را با نقش `readWrite` فقط روی پایگاه‌دادهٔ همان برنامه بسازید** و اعتبارنامه‌های آن را در Secret Store پلتفرم خود قرار دهید تا در زمان اجرا به‌صورت `MONGODB_URI` تزریق شوند، نه در یک Image یا یک فایل `.env` که Commit شده است.
- **`CORS_ORIGINS` را روی Originهای وب‌اپلیکیشن خود تنظیم کنید**، همراه با Scheme و بدون مسیر، یا اگر هیچ مرورگری API را فراخوانی نمی‌کند آن را خالی بگذارید.
- **Probeهای پلتفرم را برای فراخوانی Health Checkها تنظیم کنید**: Liveness روی `/health/live` و Readiness روی `/health/ready`. اگر MongoDB هنگام راه‌اندازی در دسترس نباشد، `@nestjs/mongoose` نه بار با فاصلهٔ سه ثانیه تلاش می‌کند که هر تلاش به اندازهٔ `serverSelectionTimeoutMS` منتظر می‌ماند، و فرایند حدود 70 ثانیه پس از شروع با خطا خارج می‌شود.
- با Log Driver پلتفرم خود، **Logهای JSON را از stdout جمع‌آوری کنید**.
- **پیش از رسیدن هر مقدار به Filter، آن را با یک Schema اعتبارسنجی کنید**. این قاعده را در هر Route، Cursor و Header جدید رعایت کنید تا جلوی تزریق Operator گرفته شود.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) همهٔ Requestها، Latency و نرخ خطا به تفکیک Route و یک Trace برای هر Request را ثبت می‌کند. در هر Trace، Queryهای MongoDB بدون مقادیرشان زیر متدی نمایش داده می‌شوند که آن‌ها را اجرا کرده است (بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید). یک Query فهرست که Index خود را از دست داده، پیش از شکایت کاربران به‌صورت یک Route کند ظاهر می‌شود.

#### گام‌های بعدی

- به کاربران اجازه دهید با Access Token و Refresh Token مبتنی بر JWT ثبت‌نام کنند و وارد شوند و برای هر محصول مالکی تعیین کنید: آموزش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) ورود کاربران را گام‌به‌گام به یک API مانند این اضافه می‌کند.
- تعیین کنید چه کسی می‌تواند کاتالوگ را ویرایش کند: [Authorization](/security/authorization)، همان‌طور که [آموزش فروشگاه اینترنتی](/tutorials/ecommerce-backend#let-staff-manage-the-catalog) برای کارکنان انجام می‌دهد.
- سرعت فراخوانی API توسط Clientها را محدود کنید: [Rate Limiting](/security/rate-limiting).
- Responseها را به‌جای `toJSON` با یک Schema شکل دهید: [Serialization مبتنی بر Schema](/application/serialization#serialization-مبتنی-بر-schema).
- امکانات بیشتر Mongoose در Nest، از Subdocumentها تا چند پایگاه‌داده: [MongoDB](/data/mongodb).
