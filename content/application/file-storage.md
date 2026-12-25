### ذخیره‌سازی فایل

پکیج `@nestjs/storage` فایل‌ها را روی Diskهای نام‌گذاری‌شده (یک پوشهٔ محلی، S3 یا یک Object Store سازگار با S3 مانند R2) پشت یک API واحد و همراه با Public URL و Signed URL نگهداری می‌کند.

> info **نکته** برای ساخت یک Service کامل آپلود مبتنی بر این پکیج، راهنمای [ساخت Service آپلود فایل در Node.js](/tutorials/file-uploads) را دنبال کنید.

یک فروشگاه آنلاین غذا و لوازم گربه سه نوع فایل نگهداری می‌کند. عکس‌های محصولات توسط کارکنان آپلود می‌شوند و برای همه قابل مشاهده‌اند. فاکتورها فایل‌های PDF هستند که فقط مشتری پرداخت‌کننده باید بتواند آن‌ها را دانلود کند. تیم انبار نیز با اپلیکیشن موبایل فروشگاه از محصولات عکاسی می‌کند؛ برای آپلود عکس‌های حجیم از طریق این اپلیکیشن، نباید نیازی به عبور آن‌ها از API سفارش‌ها باشد.

در محیط توسعه، تمام این موارد باید روی یک پوشه در لپ‌تاپ کار کنند. در محیط Production، فایل‌ها به S3 یا Cloudflare R2 می‌روند، زیرا API روی چند Instance اجرا می‌شود و هیچ‌کدام Disk ماندگاری ندارند. کدی که فایل‌ها را ذخیره و ارائه می‌کند باید در هر دو محیط یکسان باشد.

پکیج `@nestjs/storage` به هر محل نگهداری فایل یک نام، یعنی یک **Disk**، و یک API واحد برای همهٔ آن‌ها می‌دهد: `put()`، `get()`، `list()`، `delete()`، Public URL و Signed URL. این پکیج یک Disk محلی، یک S3 Disk سازگار با AWS S3 و Object Storeهای سازگار با S3 (مانند Cloudflare R2، MinIO و Backblaze B2) و یک Disk درون‌حافظه‌ای برای تست ارائه می‌دهد. ارتباط آن با S3 از طریق `fetch` و بدون AWS SDK انجام می‌شود و تنها به `@nestjs/common` و `@nestjs/core` وابسته است.

این پکیج وظیفهٔ تجزیهٔ آپلودها را بر عهده ندارد. در Express کتابخانه multer و در Fastify پکیج `@nestjs/platform-fastify/multipart` همچنان با `FileInterceptor()` این کار را انجام می‌دهند. این پکیج مقصد نهایی فایل‌ها است و یک Storage Engine ارائه می‌دهد که هر آپلود را مستقیماً به‌صورت Stream روی یک Disk می‌نویسد.

در این آموزش موارد زیر را انجام می‌دهید:

- پیکربندی یک Disk عمومی برای عکس‌ها و یک Disk خصوصی برای سایر فایل‌ها،
- ارسال Stream آپلود عکس‌ها روی Disk عکس‌ها با بررسی نوع و حجم فایل پیش از نوشتن هر بایت،
- ذخیرهٔ خصوصی فاکتورها و ارائهٔ لینک‌های دانلود که پس از 5 دقیقه منقضی می‌شوند،
- امکان آپلود مستقیم عکس‌ها از اپلیکیشن موبایل به فضای ذخیره‌سازی با Signed Upload URL،
- جابه‌جایی از Diskهای محلی به S3 یا R2 تنها از طریق پیکربندی،
- آپلود بخش‌بخش ویدیوهای حجیم به S3 به‌گونه‌ای که با قطع اتصال، بخش‌های ارسال‌شده از دست نروند،
- تست تمام این بخش‌ها با Diskهای درون‌حافظه‌ای.

#### نصب

برای شروع، وابستگی‌های مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/storage @nestjs/config
```

#### پیکربندی Diskها

برنامه به دو Disk نیاز دارد. `photos` عکس‌های محصولات را نگه می‌دارد که هر کسی می‌تواند آن‌ها را ببیند، بنابراین Public URL دارد. `private` فاکتورها و آپلودهایی را نگه می‌دارد که هنوز بررسی نشده‌اند و فقط از طریق Signed URL در دسترس است. نگهداری فایل‌های عمومی و خصوصی روی Diskهای جداگانه (و در Production روی Bucketهای جداگانه) باعث می‌شود هیچ فایلی به‌طور تصادفی عمومی نشود.

کار را با پیکربندی آغاز کنید؛ یک [فایل پیکربندی سفارشی](/application/configuration#custom-configuration-files) برای `@nestjs/config`. متغیر `STORAGE_DRIVER` در محیط [Production](/application/file-storage#use-s3-or-r2-in-production) بین Diskهای محلی یا S3 انتخاب می‌کند؛ تا پیش از آن، همه‌چیز محلی است:

```typescript
@@filename(config/configuration)
export default () => ({
  appUrl: process.env.APP_URL ?? 'http://localhost:3000',
  storage: {
    // 'local' in development, 's3' in production (AWS S3, Cloudflare R2, MinIO...)
    driver: process.env.STORAGE_DRIVER ?? 'local',
    root: process.env.STORAGE_ROOT ?? 'storage',
    signingKey: process.env.STORAGE_SIGNING_KEY,
    s3: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? 'auto',
      photosBucket: process.env.S3_PHOTOS_BUCKET ?? 'store-photos',
      privateBucket: process.env.S3_PRIVATE_BUCKET ?? 'store-private',
      photosUrl: process.env.PHOTOS_CDN_URL,
    },
  },
});
```

Diskها توسط یک تابع Factory از روی این پیکربندی ساخته می‌شوند:

```typescript
@@filename(storage/storage.config)
import { ConfigService } from '@nestjs/config';
import { LocalDisk, type StorageModuleOptions } from '@nestjs/storage';

export function createStorageOptions(config: ConfigService): StorageModuleOptions {
  const appUrl = config.getOrThrow<string>('appUrl');
  const root = config.getOrThrow<string>('storage.root');
  return {
    default: 'private',
    disks: {
      // Product photos: public, served by the app in development
      photos: new LocalDisk({ root: `${root}/photos`, publicUrl: `${appUrl}/photos` }),
      // Invoices and uploads in progress: only reachable through signed URLs
      private: new LocalDisk({
        root: `${root}/private`,
        signedUrls: {
          baseUrl: `${appUrl}/files`,
          keys: [config.getOrThrow<string>('storage.signingKey')],
        },
      }),
    },
  };
}
```

`LocalDisk` فایل‌ها را در یک دایرکتوری نگه می‌دارد و آن را هنگام راه‌اندازی ایجاد می‌کند. `publicUrl` نشانی عمومی دریافت فایل‌ها است: متد `url(key)` در Disk عکس‌ها، URLهایی زیر این نشانی برمی‌گرداند. در محیط توسعه، خود برنامه این مسیر را ارائه می‌کند (بخش [آپلود عکس‌های محصولات](/application/file-storage#آپلود-عکسهای-محصولات) را ببینید) و در محیط Production، این کار بر عهدهٔ CDN است.

یک دایرکتوری محلی نمی‌تواند مانند S3، Signed URL تولید کند؛ بنابراین Disk خصوصی لینک‌های خود را امضا می‌کند: با تنظیم `signedUrls`، متد `signedUrl()` لینک‌هایی زیر `baseUrl` و امضاشده با HMAC-SHA256 برمی‌گرداند که برنامه آن‌ها را اعتبارسنجی و ارائه می‌کند (بخش [ارائهٔ Signed URLها در محیط توسعه](/application/file-storage#ارائهٔ-signed-urlها-در-محیط-توسعه) را ببینید). گزینهٔ `keys` یک یا چند کلید می‌گیرد. کلید اول برای امضا و تمام کلیدها برای اعتبارسنجی استفاده می‌شوند؛ بنابراین می‌توانید با قرار دادن کلید جدید در جایگاه اول و حذف کلید قدیمی پس از انقضای لینک‌های امضاشده با آن، کلید را بچرخانید. هر کلید باید دست‌کم 32 نویسه داشته باشد.

Module را با `forRootAsync()` ثبت کنید تا Factory بتواند از `ConfigService` بخواند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StorageModule } from '@nestjs/storage';
import configuration from './config/configuration.js';
import { createStorageOptions } from './storage/storage.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
  ],
})
export class AppModule {}
```

`StorageModule` سراسری است. Serviceها به یکی از سه روش زیر یک Disk را تزریق می‌کنند:

| تزریق | خروجی |
| --- | --- |
| `private readonly files: StorageDisk` | Disk پیش‌فرض، در اینجا `private` |
| `@InjectDisk('photos') private readonly photos: StorageDisk` | Disk با نام `photos` |
| `private readonly storage: Storage` | تمام Diskها: `storage.disk('photos')` برای کدی که Disk را در Runtime انتخاب می‌کند |

خطاهای پیکربندی، برنامه را در زمان راه‌اندازی متوقف می‌کنند. بدون `STORAGE_SIGNING_KEY`، متد `getOrThrow()` کلید ناموجود را گزارش می‌دهد؛ با یک کلید کوتاه، خطا اعلام می‌کند که کلید امضا باید دست‌کم 32 نویسه داشته باشد. همین موضوع دربارهٔ تنظیم `default` به نامی که به هیچ Disk معتبری اشاره نمی‌کند، و یک کلاس که نام Disk تعریف‌نشده‌ای را تزریق می‌کند نیز برقرار است:

```text
PhotosService injects the disk "photos" (@InjectDisk('photos')), but StorageModule has no disk by that name. Configured disks: private.
```

#### آپلود عکس‌های محصولات

عکس‌ها می‌توانند تصاویر JPEG، PNG یا WebP تا حداکثر 5 MiB باشند. این قواعد میان Endpoint آپلود زیر و [آپلودهای موبایل](/application/file-storage#upload-straight-to-storage-from-the-mobile-app) در ادامه مشترک هستند:

```typescript
@@filename(products/photo-rules)
/** What a product photo may be, wherever it is uploaded from. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MiB
/** Every photo gets a new key, so browsers and the CDN may cache it forever. */
export const PHOTO_CACHE_CONTROL = 'public, max-age=31536000, immutable';
```

Endpoint آپلود مانند هر آپلود دیگری از `FileInterceptor()` پکیج `@nestjs/platform-express` استفاده می‌کند. تفاوت در گزینهٔ `storage` است: `uploadToDisk()` یک Storage Engine برای multer است که فایل را به‌جای حافظه یا پوشهٔ موقت، مستقیماً به‌صورت Stream روی Disk می‌نویسد:

```typescript
@@filename(products/photos.controller)
import { BadRequestException, Controller, Get, Param, Post, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InjectDisk, serveFile, StorageDisk, uploadToDisk, type StoredUpload } from '@nestjs/storage';
import type { Request, Response } from 'express';
import { MAX_PHOTO_SIZE, PHOTO_CACHE_CONTROL, PHOTO_TYPES } from './photo-rules.js';
import { PhotosService } from './photos.service.js';

@Controller()
export class PhotosController {
  constructor(
    private readonly photosService: PhotosService,
    @InjectDisk('photos') private readonly photos: StorageDisk,
  ) {}

  @Post('products/:id/photo')
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: uploadToDisk({ disk: 'photos', contentTypes: PHOTO_TYPES, cacheControl: PHOTO_CACHE_CONTROL }),
      limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
    }),
  )
  upload(@Param('id') id: string, @UploadedFile() file: StoredUpload | undefined) {
    if (!file) {
      throw new BadRequestException('Attach the image as the "photo" field');
    }
    return this.photosService.replace(id, file.key);
  }

  // Development only: in production a CDN serves the photos bucket at `publicUrl`
  @Get('photos/:file')
  serve(@Param('file') file: string, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return serveFile(this.photos, file, { req, res, disposition: 'inline' });
  }
}
```

زمانی که Handler اجرا می‌شود، عکس از قبل ذخیره شده است. `uploadToDisk()` در این مسیر سه کار انجام داده است:

- **نوع واقعی فایل را بررسی کرده است، نه ادعای Client را.** مرورگر نوعی را می‌فرستد که از روی نام فایل حدس زده است و یک اسکریپت می‌تواند هر مقداری ارسال کند؛ بنابراین فایلی که با `image/png` اعلام شده ممکن است یک صفحهٔ HTML یا یک SVG حاوی اسکریپت باشد. این Storage Engine بایت‌های ابتدایی Stream را می‌خواند، نوع فایل را از روی Signature آن‌ها تشخیص می‌دهد (JPEG، PNG، GIF، WebP، AVIF، HEIC و PDF به‌صورت داخلی پشتیبانی می‌شوند؛ [فرمت‌های دیگر](/application/file-storage#accept-csv-and-other-text-formats) به یک تشخیص‌دهندهٔ سفارشی نیاز دارند) و هر فایلی را که نوع آن در `contentTypes` نباشد پیش از نوشتن حتی یک بایت با کد `415` رد می‌کند. Content Type ذخیره‌شده، نوع تشخیص‌داده‌شده است و هرگز مقدار ارسالی Client نیست.
- **محدودیت حجم را بدون به‌جا گذاشتن فایل ناقص اعمال کرده است.** multer خواندن را در `limits.fileSize` متوقف می‌کند. سپس Storage Engine از نهایی کردن داده‌های دریافتی خودداری می‌کند: Request با خطای `413 File too large` شکست می‌خورد، چیزی ذخیره نمی‌شود و هیچ فایلی جایگزین نمی‌شود.
- **Key را انتخاب کرده است.** به‌صورت پیش‌فرض، یک UUID تصادفی همراه با پسوند نوع تشخیص‌داده‌شده، مانند `2f1c0d6e-….png`. یکتا بودن Keyها اهمیت دارد: هیچ آپلودی روی دیگری بازنویسی نمی‌شود و عکس‌های Cache شده هرگز کهنه نمی‌شوند.

`@UploadedFile()` یک شیء `StoredUpload` برمی‌گرداند: فیلدهای معمول multer (`fieldname`، `originalname`، `mimetype`، `size`) به‌همراه `key`، `disk`، `contentType` و `etag`. فیلد `mimetype` همچنان ادعای Client است؛ از `contentType` استفاده کنید.

> info **نکته** `ParseFilePipe` و Validatorهای آن پس از Interceptor اجرا می‌شوند، یعنی زمانی که فایل Stream شده از قبل ذخیره شده است، و `FileTypeValidator` برای بررسی بایت‌ها به حضور فایل در حافظه نیاز دارد. با `uploadToDisk()`، نوع و حجم را همان‌طور که در بالا آمد در خود Storage Engine بررسی کنید. در Fastify، `FileInterceptor` را از `@nestjs/platform-fastify/multipart` وارد و `@fastify/multipart` را ثبت کنید؛ `uploadToDisk()` در هر دو به شکل یکسان کار می‌کند.

محصولات ساختار زیر را دارند و `ProductsService` برنامه دارای متد `findOne(id)` است که برای شناسهٔ ناشناس `NotFoundException` پرتاب می‌کند، و متد `setPhoto(id, key)`:

```typescript
@@filename(products/product)
export interface Product {
  id: string;
  name: string;
  /** Price in cents */
  price: number;
  /** Where the photo lives on the `photos` disk */
  photoKey?: string;
}
```

این Service عکس جدید را ثبت و عکس قبلی را حذف می‌کند:

```typescript
@@filename(products/photos.service)
import { Injectable } from '@nestjs/common';
import { InjectDisk, StorageDisk } from '@nestjs/storage';
import { ProductsService } from './products.service.js';

@Injectable()
export class PhotosService {
  constructor(
    private readonly productsService: ProductsService,
    @InjectDisk('photos') private readonly photos: StorageDisk,
  ) {}

  async replace(productId: string, key: string): Promise<{ id: string; photoUrl: string }> {
    let previous: string | undefined;
    try {
      previous = this.productsService.findOne(productId).photoKey;
      this.productsService.setPhoto(productId, key);
    } catch (error) {
      // The upload is already stored: don't leave it behind for a product that doesn't exist
      await this.photos.delete(key);
      throw error;
    }
    if (previous) {
      await this.photos.delete(previous);
    }
    return { id: productId, photoUrl: this.photos.url(key) };
  }
}
```

Interceptor پیش از Handler اجرا می‌شود؛ بنابراین حتی زمانی که مشخص شود محصول وجود ندارد، فایل از قبل ذخیره شده است. Service در این حالت آن را حذف می‌کند تا یک شناسهٔ اشتباه باعث به‌جا ماندن فایل‌های بدون ارجاع نشود. `url(key)` نشانی Public URL را از روی `publicUrl` تعریف‌شده روی Disk می‌سازد.

مسیر `GET photos/:file` عکس‌ها را در محیط توسعه ارائه می‌کند. `serveFile()` فایل را از Disk به‌عنوان Response به‌صورت Stream ارسال می‌کند؛ همراه با Headerهای `Content-Type`، `Content-Length`، `ETag`، `Last-Modified`، مقدار `Cache-Control` ذخیره‌شده همراه فایل (یا `private` در صورت نبود آن، تا یک Cache اشتراکی هرگز فایلی را که ممکن است متعلق به یک کاربر باشد نگه ندارد) و `X-Content-Type-Options: nosniff` تا مرورگر نوع فایل را حدس نزند. مقدار `disposition: 'inline'` به مرورگر اجازه می‌دهد تصویر را نمایش دهد؛ برای انواعی که می‌توانند در Origin شما اسکریپت اجرا کنند مانند HTML یا SVG، تابع `serveFile()` در هر حال `Content-Disposition: attachment` ارسال می‌کند. همچنین به Requestهای `Range` با `206`، به `If-None-Match` با `304` و به فایل ناموجود با `404` پاسخ می‌دهد.

Feature Module را ثبت کنید و `ProductsModule` را در `AppModule` وارد کنید:

```typescript
@@filename(products/products.module)
import { Module } from '@nestjs/common';
import { PhotosController } from './photos.controller.js';
import { PhotosService } from './photos.service.js';
import { ProductsService } from './products.service.js';

@Module({
  controllers: [PhotosController],
  providers: [ProductsService, PhotosService],
})
export class ProductsModule {}
```

##### پذیرش CSV و سایر فرمت‌های متنی

تشخیص داخلی، فرمت‌ها را از روی بایت‌های ثابت ابتدای آن‌ها شناسایی می‌کند. فایل CSV چنین مشخصه‌ای ندارد، بنابراین `contentTypes: ['text/csv']` به‌تنهایی تمام فایل‌های CSV را با کد `415` رد می‌کند. برای چنین فرمتی، گزینهٔ `detectContentType` را ارسال کنید: تابعی که ابتدای فایل را دریافت می‌کند و نوع آن را برمی‌گرداند، یا در صورت نشناختن، `undefined` برمی‌گرداند.

کارکنان قیمت‌ها را با آپلود خروجی صفحه‌گسترده به‌روزرسانی می‌کنند. برنامه این فایل را از روی سطر سرآیند آن تشخیص می‌دهد:

```typescript
@@filename(products/price-list)
/** The header row of a price list exported from the spreadsheet */
const PRICE_LIST_HEADER = 'sku,price';

/** Recognizes a price list by its first line. It doesn't check the rows. */
export function detectPriceList(bytes: Buffer): string | undefined {
  // Spreadsheet apps often start a UTF-8 export with a byte order mark: TextDecoder drops it
  const text = new TextDecoder().decode(bytes);
  const header = text.split(/\r?\n/, 1)[0];
  return header === PRICE_LIST_HEADER ? 'text/csv; charset=utf-8' : undefined;
}
```

Endpoint آپلود، مقدار `text/csv` را مجاز می‌کند و این تابع را به `uploadToDisk()` ارسال می‌کند. فهرست‌های قیمت به Disk خصوصی می‌روند، زیرا هنوز کسی سطرهای آن‌ها را بررسی نکرده است:

```typescript
@@filename(products/price-lists.controller)
@Post('products/price-lists')
@UseInterceptors(
  FileInterceptor('prices', {
    storage: uploadToDisk({
      disk: 'private',
      key: (file) => `price-lists/${randomUUID()}${file.extension}`,
      contentTypes: ['text/csv'],
      detectContentType: detectPriceList,
    }),
    limits: { fileSize: 1024 * 1024, files: 1 },
  }),
)
importPrices(@UploadedFile() file: StoredUpload | undefined) {
  if (!file) {
    throw new BadRequestException('Attach the price list as the "prices" field');
  }
  return this.priceListsService.import(file.key);
}
```

- **تشخیص داخلی در اولویت است.** این تابع فقط زمانی اجرا می‌شود که فایل جزو فرمت‌های داخلی نباشد. یک فایل PNG که به `prices.csv` تغییر نام داده شده همچنان به‌عنوان PNG تشخیص داده و رد می‌شود. ارسال تابع کمکی Export شدهٔ `detectContentType()` به‌عنوان این گزینه اثری ندارد، زیرا همان بررسی قبلاً انجام شده است.
- **ابتدای فایل را می‌بیند.** پارامتر `bytes` حاوی 4 KiB اول فایل یا کل فایل در صورت کوچک‌تر بودن است. برای تغییر این مقدار، `contentTypeSampleBytes` را روی یک عدد صحیح بین 1 بایت تا 64 KiB تنظیم کنید (نیازمند `detectContentType` است). آرگومان دوم دارای `originalname` و `mimetype` است، اما این مقادیر ادعای Client هستند؛ بنابراین بر اساس بایت‌ها تصمیم بگیرید.
- **خروجی آن با `contentTypes` تطبیق داده می‌شود.** انواع فایل بدون پارامترهایشان مقایسه می‌شوند: وجود `text/csv` در فهرست، مقدار `text/csv; charset=utf-8` را مجاز می‌کند. اگر تابع `undefined` یا نوعی خارج از فهرست برگرداند، آپلود پیش از نوشتن هر بایت با `415` رد می‌شود. بدون `contentTypes`، هر نوع بازگشتی پذیرفته می‌شود و فایل ناشناخته با `application/octet-stream` ذخیره می‌شود.
- **نوع بازگشتی همان نوعی است که فایل با آن ذخیره و ارائه می‌شود.** برای فرمت‌های متنی، Charset را ذکر کنید. نوع بازگشتی پسوند را نیز تعیین می‌کند: `file.extension` در تابع `key()` بالا برابر `.csv` است و Key پیش‌فرض نیز به همین پسوند ختم می‌شود.
- **می‌تواند ناهمزمان باشد.** Storage Engine تا مشخص شدن وضعیت Promise، Request را نگه می‌دارد. بنابراین وضعیت Promise باید به‌سرعت مشخص شود. برای فایل ناشناخته به‌جای پرتاب خطا، `undefined` برگردانید: بروز خطا در این مرحله، مانند هر مرحلهٔ دیگر پردازش Request، باعث شکست آپلود می‌شود و هر خطایی به‌جز `HttpException` به‌جای `415` به `500` تبدیل می‌شود. بازگرداندن هر مقداری غیر از رشته یا `undefined` نیز همین نتیجه را دارد.

> warning **هشدار** این تابع فقط ابتدای فایل را دسته‌بندی می‌کند و فایل را اعتبارسنجی نمی‌کند: یک فهرست قیمت با سطر سرآیند درست می‌تواند پس از آن هر محتوایی داشته باشد. `PriceListsService.import()` باید کل فایل را بخواند، تمام سطرها را بررسی کند و هنگام رد کردن فهرست، `file.key` را حذف کند؛ مانند هر بررسی دیگری که پس از Interceptor اجرا می‌شود.

#### خصوصی نگه داشتن فاکتورها

فاکتور نخستین باری که مشتری آن را درخواست کند تولید و روی Disk خصوصی ذخیره می‌شود. یک برنامهٔ واقعی PDF را با یک کتابخانه یا Service رندر تولید می‌کند؛ این نمونهٔ جایگزین برای دنبال کردن جریان کار کافی است:

```typescript
@@filename(invoices/render-invoice)
import type { Order } from '../orders/order.interface.js';

const usd = (cents: number) => (cents / 100).toFixed(2);

/** A stand-in for a real PDF renderer (pdfkit, a headless browser, a rendering service). */
export function renderInvoice(order: Order): Buffer {
  const lines = order.items.map((item) => `% ${item.quantity} x ${item.name}  ${usd(item.price)}`);
  return Buffer.from(
    ['%PDF-1.7', `% Invoice for ${order.id}`, ...lines, `% Total ${usd(order.total)} USD`, '%%EOF', ''].join('\n'),
  );
}
```

این Service سفارش را با `OrdersService` برنامه می‌خواند (که در آن سفارش `ord_1000` پرداخت شده و `ord_1001` هنوز پرداخت نشده است)، فاکتور را یک بار ذخیره می‌کند و یک Signed URL به آن برمی‌گرداند:

```typescript
@@filename(invoices/invoices.service)
import { ConflictException, Injectable } from '@nestjs/common';
import { StorageDisk } from '@nestjs/storage';
import { OrdersService } from '../orders/orders.service.js';
import { renderInvoice } from './render-invoice.js';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly ordersService: OrdersService,
    // No name: the default disk, `private`
    private readonly storageDisk: StorageDisk,
  ) {}

  async downloadUrl(orderId: string) {
    const order = this.ordersService.findOne(orderId);
    if (order.status === 'pending') {
      throw new ConflictException(`Order ${orderId} has not been paid yet`);
    }
    const key = `invoices/${order.id}.pdf`;
    if (!(await this.storageDisk.exists(key))) {
      await this.storageDisk.put(key, renderInvoice(order), {
        contentType: 'application/pdf',
        metadata: { orderId: order.id },
      });
    }
    const url = await this.storageDisk.signedUrl(key, {
      expiresIn: '5m',
      filename: `invoice-${order.id}.pdf`,
    });
    return { url };
  }
}
```

متد `put()` یک `Buffer`، رشته، `Uint8Array`، Node stream، یک `ReadableStream` وب یا هر Async Iterable از بایت‌ها را می‌پذیرد. روی هر Disk، عملیات نوشتن به‌صورت Atomic انجام می‌شود: خواننده یا فایل قدیمی را می‌بیند یا فایل جدید را، هرگز نیمی از یک فایل را نمی‌بیند و نوشتن ناموفق هیچ اثری به‌جا نمی‌گذارد. گزینهٔ `metadata` مقادیر رشته‌ای دلخواه شما را همراه فایل ذخیره می‌کند و `stat()` و `get()` آن‌ها را برمی‌گردانند.

در `LocalDisk`، شکست در نوشتن روی سیستم فایل باعث حذف فایل موقت و حفظ فایل موجود می‌شود. اگر نوشتن پیشرفتی نداشته باشد یا اندازهٔ ذخیره‌شده با بایت‌های نوشته‌شده متفاوت باشد، `put()` با خطای `StorageError` رد می‌شود.

متد `signedUrl()` لینکی برمی‌گرداند که تا زمان انقضا بدون نیاز به هیچ Credentials دیگری کار می‌کند. `expiresIn` یک بازهٔ زمانی است: `'5m'`، `'1h'` یا میلی‌ثانیه؛ به‌صورت پیش‌فرض 15 دقیقه و حداکثر 7 روز که محدودیت S3 است. `filename` نامی را تعیین می‌کند که مرورگر فایل را با آن ذخیره می‌کند.

Endpoint به‌جای خود فایل، لینک آن را برمی‌گرداند تا یک صفحهٔ وب یا اپلیکیشن موبایل بتواند مستقیماً آن را باز کند:

```typescript
@@filename(orders/orders.controller)
import { Controller, Get, Param } from '@nestjs/common';
import { InvoicesService } from '../invoices/invoices.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get(':id/invoice')
  invoice(@Param('id') id: string) {
    return this.invoicesService.downloadUrl(id);
  }
}
```

`OrdersController`، `OrdersService` و `InvoicesService` را در یک `OrdersModule` ثبت کنید. در یک برنامهٔ واقعی، این Endpoint همچنین بررسی می‌کند که فاکتور متعلق به مشتری واردشده باشد؛ برای نمونه با یک Policy از آموزش [Authorization](/security/authorization). خود لینک نیازی به بررسی ندارد: هر کسی آن را در اختیار داشته باشد می‌تواند تا زمان انقضا همان یک فایل را دانلود کند.

#### ارائهٔ Signed URLها در محیط توسعه

با یک Disk محلی، Signed URL به خود برنامه اشاره می‌کند، یعنی `http://localhost:3000/files?key=…&expires=…&signature=…`؛ بنابراین برنامه به یک Route برای اعتبارسنجی و ارائهٔ آن نیاز دارد:

```typescript
@@filename(files/files.controller)
import { Controller, Get, Req, Res } from '@nestjs/common';
import { serveSignedUrl, StorageDisk } from '@nestjs/storage';
import type { Request, Response } from 'express';

/**
 * Serves the private disk's signed URLs when it is a local disk. With S3, the URLs point at
 * the bucket and this route answers 404.
 */
@Controller('files')
export class FilesController {
  constructor(private readonly storageDisk: StorageDisk) {}

  @Get()
  download(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return serveSignedUrl(this.storageDisk, { req, res });
  }
}
```

تابع `serveSignedUrl()` امضا، زمان انقضا و متد را بررسی می‌کند و سپس مانند `serveFile()` با همان نام فایلی که لینک با آن امضا شده پاسخ می‌دهد. امضا شامل Route (`baseUrl`)، Key، زمان انقضا و نام فایل است؛ بنابراین تغییر هر یک از آن‌ها به خطای `403 Invalid signed URL` منجر می‌شود، لینک منقضی‌شده خطای `403 The signed URL has expired` می‌دهد و لینکی که برای Route یک Disk صادر شده توسط Route یک Disk دیگر رد می‌شود، حتی اگر هر دو از یک کلید امضا استفاده کنند. ابزارهای مدیریت دانلود می‌توانند دریافت فایل‌های حجیم را با Requestهای `Range` ادامه دهند.

این Controller را در یک `FilesModule` ثبت کنید و این Module را همراه سایر Feature Moduleها در `AppModule` Import کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StorageModule } from '@nestjs/storage';
import configuration from './config/configuration.js';
import { FilesModule } from './files/files.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { ProductsModule } from './products/products.module.js';
import { createStorageOptions } from './storage/storage.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
    ProductsModule,
    OrdersModule,
    FilesModule,
  ],
})
export class AppModule {}
```

این Route در محیط Production نیز در برنامه باقی می‌ماند. در آنجا Disk خصوصی یک S3 Disk است که Signed URLهای آن به Bucket اشاره می‌کنند؛ بنابراین `serveSignedUrl()` چیزی برای ارائه ندارد و با `404` پاسخ می‌دهد.

#### آپلود مستقیم به فضای ذخیره‌سازی از اپلیکیشن موبایل

تیم انبار با اپلیکیشن موبایل از محصولات عکاسی می‌کند. عکس‌ها حجیم هستند و تلفن‌ها اغلب روی اتصال‌های کند قرار دارند؛ بنابراین آپلود از طریق API یک اتصال و یک Request را تا پایان انتقال مشغول نگه می‌دارد. در عوض، اپلیکیشن یک URL آپلود از API می‌گیرد، عکس را مستقیماً به فضای ذخیره‌سازی ارسال می‌کند و سپس پایان کار را به API اطلاع می‌دهد:

1. `POST /products/:id/photo/uploads` با نوع و حجم عکس، یک Signed Upload URL برمی‌گرداند.
2. اپلیکیشن عکس را با `PUT` به آن URL ارسال می‌کند.
3. `PUT /products/:id/photo` با دریافت Key فایل آپلودشده، آن فایل را به‌عنوان عکس محصول ثبت می‌کند.

آپلود به Disk خصوصی و زیر `incoming/` می‌رود، زیرا API هنوز آن را بررسی نکرده است. API تنها پس از بررسی فایل، آن را روی Disk عکس‌ها کپی می‌کند:

```typescript
@@filename(products/photos.service)
@Injectable()
export class PhotosService {
  constructor(
    private readonly productsService: ProductsService,
    @InjectDisk('photos') private readonly photos: StorageDisk,
    @InjectDisk('private') private readonly uploads: StorageDisk,
  ) {}

  // ...

  async createUpload(productId: string, contentType: string, size: number) {
    this.productsService.findOne(productId);
    if (!PHOTO_TYPES.includes(contentType)) {
      throw new UnsupportedMediaTypeException(`A photo must be one of: ${PHOTO_TYPES.join(', ')}`);
    }
    if (!Number.isSafeInteger(size) || size < 1 || size > MAX_PHOTO_SIZE) {
      throw new BadRequestException(`size must be between 1 and ${MAX_PHOTO_SIZE} bytes`);
    }
    // Private until checked; the product id in the key ties the upload to this product
    const key = `incoming/${productId}/${randomUUID()}`;
    const upload = await this.uploads.signedUpload(key, { contentType, contentLength: size, expiresIn: '10m' });
    return { key, ...upload };
  }

  async completeUpload(productId: string, key: string) {
    this.productsService.findOne(productId);
    // Only keys this endpoint handed out for this product: never copy an arbitrary private
    // file (an invoice) to the public photos disk.
    const prefix = `incoming/${productId}/`;
    if (typeof key !== 'string' || !key.startsWith(prefix) || !/^[0-9a-f-]{36}$/.test(key.slice(prefix.length))) {
      throw new BadRequestException('Unknown upload');
    }
    const file = await this.uploads.stat(key).catch((error: unknown) => {
      if (error instanceof StorageFileNotFoundError) {
        throw new BadRequestException('Upload the file first');
      }
      throw error;
    });
    if (file.size > MAX_PHOTO_SIZE) {
      await this.uploads.delete(key);
      throw new PayloadTooLargeException('File too large');
    }
    // The client chose the Content-Type: check what the bytes are
    const head = await this.uploads.get(key, { range: { start: 0, end: 15 } });
    const type = detectContentType(await buffer(head.body));
    if (!type || !PHOTO_TYPES.includes(type)) {
      await this.uploads.delete(key);
      throw new UnsupportedMediaTypeException(`A photo must be one of: ${PHOTO_TYPES.join(', ')}`);
    }
    // Stream it from the private disk to the public one
    const photoKey = `${randomUUID()}${EXTENSIONS[type]}`;
    const { body } = await this.uploads.get(key);
    await this.photos.put(photoKey, body, {
      contentType: type,
      contentLength: file.size,
      cacheControl: PHOTO_CACHE_CONTROL,
    });
    await this.uploads.delete(key);
    return this.replace(productId, photoKey);
  }
}
```

متد `signedUpload()` نشانی URL، متد (`PUT`)، Headerهایی که Client باید ارسال کند و زمان انقضای URL را برمی‌گرداند. این URL دقیقاً برای Content Type و حجم اعلام‌شده امضا می‌شود: یک `Content-Type` متفاوت یا Body با طولی دیگر توسط فضای ذخیره‌سازی رد می‌شود (`403`)؛ بنابراین اپلیکیشن نمی‌تواند به‌جای یک عکس 2 MB اعلام‌شده، یک ویدیوی 2 GB ارسال کند.

نوع اعلام‌شده همچنان ادعای Client است. بنابراین `completeUpload()` با آپلود به‌عنوان دادهٔ غیرقابل‌اعتماد برخورد می‌کند:

- **Key باید از همان مواردی باشد که برای این محصول صادر شده است.** بدون این بررسی، یک Client می‌تواند `invoices/ord_1000.pdf` را ارسال کند و باعث شود API فاکتور فرد دیگری را به Disk عمومی عکس‌ها کپی کند.
- **حجم دوباره بررسی می‌شود** با متد `stat()` که Metadata فایل را بدون Body آن برمی‌گرداند.
- **بایت‌ها بررسی می‌شوند** با خواندن تنها 16 بایت اول از طریق `get()` بازه‌ای و ارسال آن‌ها به `detectContentType()` که JPEG، PNG، GIF، WebP، AVIF، HEIC و PDF را تشخیص می‌دهد.

تنها پس از این مرحله عکس به‌صورت Stream از یک Disk به Disk دیگر منتقل می‌شود: `get()` مقدار Body را به‌صورت Node stream برمی‌گرداند و `put()` آن را می‌پذیرد، بنابراین کل فایل هرگز یکجا در حافظه قرار نمی‌گیرد. روی S3، این عملیات شامل یک دانلود و یک آپلود از طریق Instance مربوط به API است که برای عکس‌ها مناسب است؛ برای فایل‌های بسیار حجیم بهتر است آن‌ها را در همان محل، برای نمونه با یک Job، پردازش کنید.

دو Route در Controller این Request را به Service می‌سپارند:

```typescript
@@filename(products/photos.controller)
// The mobile app asks for an upload URL, sends the photo there, then submits its key
@Post('products/:id/photo/uploads')
createUpload(@Param('id') id: string, @Body() body: { contentType: string; size: number }) {
  return this.photosService.createUpload(id, body.contentType, body.size);
}

@Put('products/:id/photo')
completeUpload(@Param('id') id: string, @Body('key') key: string) {
  return this.photosService.completeUpload(id, key);
}
```

با یک Disk محلی، URL آپلود باز هم به خود برنامه اشاره می‌کند، بنابراین `FilesController` این Request نوع `PUT` را نیز دریافت می‌کند. `receiveSignedUpload()` همان کاری را انجام می‌دهد که S3 با Presigned URL انجام می‌دهد: امضا، زمان انقضا، Content Type و طول را بررسی می‌کند و Body را به‌صورت Stream روی Disk می‌نویسد:

```typescript
@@filename(files/files.controller)
import { Controller, Get, Put, Req, Res } from '@nestjs/common';
import { receiveSignedUpload, serveSignedUrl, StorageDisk } from '@nestjs/storage';
import type { Request, Response } from 'express';

/**
 * Serves the private disk's signed URLs when it is a local disk. With S3, the URLs point at
 * the bucket and this route answers 404.
 */
@Controller('files')
export class FilesController {
  constructor(private readonly storageDisk: StorageDisk) {}

  @Get()
  download(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return serveSignedUrl(this.storageDisk, { req, res });
  }

  @Put()
  upload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return receiveSignedUpload(this.storageDisk, { req, res });
  }
}
```

> info **نکته** در Fastify، Body آپلود باید خوانده‌نشده به Handler برسد. Fastify به‌صورت پیش‌فرض فقط JSON و متن ساده را Parse می‌کند و به سایر Content Typeها Response `415` می‌دهد؛ بنابراین یک Parser فراگیر ثبت کنید که Body را دست‌نخورده بگذارد: `app.getHttpAdapter().getInstance().addContentTypeParser('*', (req, payload, done) => done(null))`.

آپلودهایی که هرگز تکمیل نمی‌شوند زیر `incoming/` باقی می‌مانند. روی S3، یک Lifecycle Rule آن‌ها را پس از یک روز حذف می‌کند (چک‌لیست Production را ببینید).

#### استفاده از S3 یا R2 در Production

در محیط Production، هر دو Disk به S3 Disk تبدیل می‌شوند. Disk محلی در آنجا کارایی ندارد: سیستم فایل یک Container هنگام جایگزینی Task (در پی Deployment، کاهش مقیاس یا خرابی Node) از بین می‌رود و فایل‌ها را نیز با خود می‌برد، و سایر Instanceها نمی‌توانند آن‌ها را بخوانند. تنها تابع Factory تغییر می‌کند و تمام Serviceها، Controllerها و Signed URLها بدون تغییر به کار خود ادامه می‌دهند:

```typescript
@@filename(storage/storage.config)
import { ConfigService } from '@nestjs/config';
import { LocalDisk, S3Disk, type StorageModuleOptions } from '@nestjs/storage';

export function createStorageOptions(config: ConfigService): StorageModuleOptions {
  if (config.get('storage.driver') === 's3') {
    const s3 = {
      endpoint: config.get<string>('storage.s3.endpoint'),
      region: config.getOrThrow<string>('storage.s3.region'),
    };
    return {
      default: 'private',
      disks: {
        photos: new S3Disk({
          ...s3,
          bucket: config.getOrThrow<string>('storage.s3.photosBucket'),
          publicUrl: config.getOrThrow<string>('storage.s3.photosUrl'),
        }),
        private: new S3Disk({
          ...s3,
          bucket: config.getOrThrow<string>('storage.s3.privateBucket'),
        }),
      },
    };
  }

  // ... the local disks from before
}
```

`S3Disk` مقدار Credentials را از متغیرهای استاندارد `AWS_ACCESS_KEY_ID`، `AWS_SECRET_ACCESS_KEY` و `AWS_SESSION_TOKEN` می‌خواند، مگر اینکه گزینهٔ `credentials` را به‌صورت یک شیء یا تابعی که آن‌ها را برمی‌گرداند ارسال کنید (این تابع پیش از هر Request فراخوانی می‌شود و برای Credentials که به‌صورت دوره‌ای عوض می‌شوند کاربرد دارد). بدون Credentials، برنامه راه‌اندازی نمی‌شود. همین کلاس چندین Service را پوشش می‌دهد:

| Service | تنظیمات |
| --- | --- |
| AWS S3 | `region`، مانند `eu-central-1`. بدون `endpoint` |
| Cloudflare R2 | `endpoint: 'https://<account id>.r2.cloudflarestorage.com'`، `region: 'auto'` |
| MinIO | `endpoint: 'http://minio:9000'`، `forcePathStyle: true` |
| Backblaze B2 | `endpoint: 'https://s3.<region>.backblazeb2.com'`، `region` |
| Google Cloud Storage | `endpoint: 'https://storage.googleapis.com'`، کلیدهای HMAC به‌عنوان Credentials، `batchDelete: false` |

در S3، متد‌های `signedUrl()` و `signedUpload()`، Presigned URLهایی امضاشده با Credentials برمی‌گردانند که خود Bucket آن‌ها را اعتبارسنجی می‌کند و Route مربوط به `/files` در برنامه درگیر نمی‌شود. متد `url()` نشانی‌هایی زیر `publicUrl` برمی‌گرداند که معمولاً یک CDN یا دامنهٔ عمومی Bucket در R2 جلوی Bucket عکس‌ها است.

آپلودها به S3 نیز به‌صورت Stream انجام می‌شوند. فایلی تا 8 MiB در یک Request ارسال می‌شود؛ فایل بزرگ‌تر یا یک Stream با طول نامشخص، به‌صورت Multipart Upload ارسال می‌شود. در هر نوبت چهار بخش 8 MiB هم‌زمان ارسال می‌شوند و در صورت بروز هر خطا، آپلود لغو می‌شود تا آپلود ناموفق هرگز به فایل تبدیل نشود. Requestهایی که با خطای شبکه، Timeout، Throttling (`429`، `SlowDown`) یا خطای `5xx` شکست می‌خورند، با Backoff و تا مجموع 3 تلاش مجدداً اجرا می‌شوند. گزینه‌های `multipart`، `retry` و `timeout` این رفتار را برای هر Disk تنظیم می‌کنند. گزینهٔ `retry` می‌تواند تعداد تلاش‌ها، `false` برای یک تلاش، یا یک شیء شامل `attempts`، `backoff` (شامل `delay`، `factor`، `maxDelay` و `jitter` یا تابعی از شمارهٔ تلاش و خطا که زمان انتظار را برمی‌گرداند) و `retryIf(error, attempt)` باشد که با برگرداندن `false` تلاش مجدد را متوقف می‌کند.

> info **نکته** هر Request به S3 با Signature Version 4 و بر پایهٔ `node:crypto` امضا می‌شود. این پیاده‌سازی در برابر مجموعه تست AWS Signature Version 4 و مثال‌های مرجع API Service Amazon S3 بررسی شده است، بنابراین نیازی به نصب AWS SDK نیست.

#### آپلود بخش‌بخش ویدیوهای حجیم

تیم انبار همچنین ویدیوهای کوتاه از محصولات ضبط می‌کند که اغلب چند صد مگابایت حجم دارند. یک Signed Upload ساده می‌تواند آن‌ها را دریافت کند، اما تلفنی که در میانهٔ کار اتصالش قطع شود ناچار است کل ویدیو را دوباره ارسال کند. در عوض، یک **Multipart Upload** ویدیو را در چند بخش ارسال می‌کند: بخشی که با شکست مواجه شود به‌تنهایی دوباره ارسال می‌شود و اپلیکیشنی که در میانهٔ آپلود بسته شده باشد می‌پرسد کدام بخش‌ها رسیده‌اند و از همان‌جا ادامه می‌دهد.

Multipart Upload ویژهٔ S3 است، بنابراین این متد‌ها فقط روی `S3Disk` وجود دارند. Disk محلی چنین قابلیتی ندارد؛ برای آزمودن این بخش در محیط توسعه، MinIO را اجرا و برنامه را با `STORAGE_DRIVER=s3` و `S3_ENDPOINT` متصل به آن راه‌اندازی کنید.

قواعد ویدیو در کنار قواعد عکس قرار می‌گیرند. تمام بخش‌ها به‌جز بخش آخر اندازهٔ یکسانی دارند: S3 برای هر یک از آن‌ها دست‌کم 5 MiB می‌خواهد و Cloudflare R2 نیز یکسان بودن اندازهٔ آن‌ها را الزامی می‌داند:

```typescript
@@filename(products/video-rules)
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
/** The size of every part but the last, which may be smaller. */
export const VIDEO_PART_SIZE = 16 * 1024 * 1024; // 16 MiB
/** 128 parts of 16 MiB: a video of up to 2 GiB. */
export const MAX_VIDEO_PARTS = 128;
```

آپلود از طریق پنج Endpoint انجام می‌شود. اپلیکیشن آپلود را آغاز می‌کند، برای هر بخش یک Signed URL می‌گیرد و بخش را به آنجا می‌فرستد، سپس آپلود را با `ETag` دریافتی هر بخش تکمیل می‌کند. اپلیکیشنی که آپلود را از سر می‌گیرد فهرست بخش‌های رسیده را می‌گیرد و فقط بقیه را می‌فرستد؛ و اپلیکیشنی که منصرف می‌شود آن را لغو می‌کند:

```typescript
@@filename(products/videos.service)
import { BadRequestException, HttpException, Injectable, NotImplementedException, UnsupportedMediaTypeException } from '@nestjs/common';
import { InjectDisk, S3Disk, StorageDisk, StorageMultipartUploadError, type StorageUploadedPart } from '@nestjs/storage';
import { randomUUID } from 'node:crypto';
import { ProductsService } from './products.service.js';
import { MAX_VIDEO_PARTS, VIDEO_PART_SIZE, VIDEO_TYPES } from './video-rules.js';

@Injectable()
export class VideosService {
  constructor(
    private readonly productsService: ProductsService,
    @InjectDisk('private') private readonly uploads: StorageDisk,
  ) {}

  async createUpload(productId: string, contentType: string) {
    this.productsService.findOne(productId);
    if (!VIDEO_TYPES.includes(contentType)) {
      throw new UnsupportedMediaTypeException(`A video must be one of: ${VIDEO_TYPES.join(', ')}`);
    }
    const key = `videos/${productId}/${randomUUID()}`;
    const { uploadId } = await this.s3().createMultipartUpload(key, { contentType });
    return { key, uploadId, partSize: VIDEO_PART_SIZE };
  }

  signPart(productId: string, key: string, uploadId: string, partNumber: number, size: number) {
    this.checkUpload(productId, key);
    if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > MAX_VIDEO_PARTS) {
      throw new BadRequestException(`partNumber must be between 1 and ${MAX_VIDEO_PARTS}`);
    }
    if (!Number.isSafeInteger(size) || size < 1 || size > VIDEO_PART_SIZE) {
      throw new BadRequestException(`size must be between 1 and ${VIDEO_PART_SIZE} bytes`);
    }
    return this.s3().signedUploadPart(key, uploadId, partNumber, { contentLength: size, expiresIn: '15m' });
  }

  uploadedParts(productId: string, key: string, uploadId: string) {
    this.checkUpload(productId, key);
    return this.s3().listUploadedParts(key, uploadId).catch(toHttpError);
  }

  async completeUpload(productId: string, key: string, uploadId: string, parts: StorageUploadedPart[]) {
    const previous = this.checkUpload(productId, key).videoKey;
    const video = await this.s3().completeMultipartUpload(key, uploadId, parts).catch(toHttpError);
    this.productsService.setVideo(productId, key);
    if (previous) {
      await this.uploads.delete(previous);
    }
    return { id: productId, videoKey: key, size: video.size };
  }

  async abortUpload(productId: string, key: string, uploadId: string) {
    this.checkUpload(productId, key);
    await this.s3().abortMultipartUpload(key, uploadId).catch(toHttpError);
  }

  /** Only keys createUpload() handed out for this product. */
  private checkUpload(productId: string, key: string) {
    const product = this.productsService.findOne(productId);
    const prefix = `videos/${productId}/`;
    if (typeof key !== 'string' || !key.startsWith(prefix) || !/^[0-9a-f-]{36}$/.test(key.slice(prefix.length))) {
      throw new BadRequestException('Unknown upload');
    }
    return product;
  }

  /** The local disks of development have no multipart uploads. */
  private s3(): S3Disk {
    if (!(this.uploads instanceof S3Disk)) {
      throw new NotImplementedException('Video uploads need the S3 disks (STORAGE_DRIVER=s3)');
    }
    return this.uploads;
  }
}

/** An upload that is gone, or parts that don't match the uploaded ones, are the client's mistake. */
function toHttpError(error: unknown): never {
  if (error instanceof StorageMultipartUploadError) {
    throw new HttpException(error.message, error.status);
  }
  throw error;
}
```

اشتباهات Client به‌صورت `StorageMultipartUploadError` همراه با یک `status` بازمی‌گردند: `404` برای آپلودی که دیگر وجود ندارد (تکمیل‌شده، لغوشده یا منقضی‌شده)، و `400` برای بخشی که ناموجود است، با `ETag` نادرست فهرست شده یا بیش از حد کوچک است. تابع `toHttpError()` آن را به `HttpException` متناظر تبدیل می‌کند؛ هر خطای دیگری مشکل ذخیره‌ساز یا پیکربندی است و به‌صورت `500` باقی می‌ماند.

پس از آنکه S3 بخش‌ها را به یکدیگر متصل کرد، `completeMultipartUpload()` اندازه و نوع فایل را با یک Request دیگر می‌خواند. اگر آن Request شکست بخورد، فراخوانی با یک `StorageError` ساده که `cause` آن همان خطا است رد می‌شود: فایل نوشته شده است، بنابراین آپلود را دوباره تکمیل نکنید.

> warning **هشدار** Content Type همان مقداری است که اپلیکیشن هنگام شروع آپلود اعلام کرده است. برخلاف عکس، بایت‌های ویدیو بررسی نمی‌شوند؛ بنابراین ویدیو روی Disk خصوصی باقی می‌ماند: پیش از نمایش آن به دیگران، آن را Transcode یا بررسی کنید.

Controller این Requestها را به Service منتقل می‌کند. به `Product` یک `videoKey` اضافه می‌شود و `ProductsService` مانند `setPhoto()` یک متد `setVideo(id, key)` می‌گیرد:

```typescript
@@filename(products/videos.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import type { StorageUploadedPart } from '@nestjs/storage';
import { VideosService } from './videos.service.js';

@Controller('products/:id/video')
export class VideosController {
  constructor(private readonly videosService: VideosService) {}

  @Post('uploads')
  createUpload(@Param('id') id: string, @Body('contentType') contentType: string) {
    return this.videosService.createUpload(id, contentType);
  }

  @Post('uploads/parts')
  signPart(@Param('id') id: string, @Body() body: { key: string; uploadId: string; partNumber: number; size: number }) {
    return this.videosService.signPart(id, body.key, body.uploadId, body.partNumber, body.size);
  }

  @Get('uploads/parts')
  uploadedParts(@Param('id') id: string, @Query('key') key: string, @Query('uploadId') uploadId: string) {
    return this.videosService.uploadedParts(id, key, uploadId);
  }

  @Put()
  completeUpload(
    @Param('id') id: string,
    @Body() body: { key: string; uploadId: string; parts: StorageUploadedPart[] },
  ) {
    return this.videosService.completeUpload(id, body.key, body.uploadId, body.parts);
  }

  @Delete('uploads')
  @HttpCode(204)
  abortUpload(@Param('id') id: string, @Query('key') key: string, @Query('uploadId') uploadId: string) {
    return this.videosService.abortUpload(id, key, uploadId);
  }
}
```

متد `completeMultipartUpload()` فهرست `parts` ارسالی را بررسی می‌کند و برای فهرست خالی، تکرار یک بخش یا نبود `ETag` خطای `TypeError` پرتاب می‌کند. از آنجا که این فهرست از سوی Client می‌آید، پیش از رسیدن به این متد Body را اعتبارسنجی کنید؛ برای نمونه با یک DTO و [`ValidationPipe`](/application/validation).

آپلودی که کسی آن را تکمیل یا لغو نکند، بخش‌هایش را در Bucket نگه می‌دارد و S3 هزینهٔ آن‌ها را محاسبه می‌کند، هرچند هرگز در `list()` ظاهر نمی‌شوند. Lifecycle Rule موجود در [چک‌لیست Production](/application/file-storage#چکلیست-production) آن‌ها را پس از یک روز لغو می‌کند.

> info **نکته** Plugin `@uppy/aws-s3` در Uppy از نسخهٔ 6 به بعد هر Request مربوط به Multipart را مستقیماً به خود S3 ارسال می‌کند، با URLهایی که Server برای هر یک از آن‌ها پیش‌امضا می‌کند. Endpointهای بالا به‌جای آن آپلود را روی Server مدیریت می‌کنند و فقط بخش‌ها را پیش‌امضا می‌کنند، بنابراین نمی‌توان این Endpointها را مستقیماً با این Plugin به کار برد.

#### آزمودن

برنامه را با یک کلید امضا در دایرکتوری‌ای شامل فایل‌های `kibble.png`، `scratching-post.jpg` و `notes.txt` اجرا کنید:

```bash
$ export STORAGE_SIGNING_KEY=$(openssl rand -hex 32)
$ npm run start
```

یک عکس آپلود کنید. سپس یک فایل متنی را با اعلام نوع تصویر امتحان کنید که برنامه بدون ذخیره کردن آن را رد می‌کند:

```bash
$ curl -F photo=@kibble.png localhost:3000/products/salmon-kibble-2kg/photo
{"id":"salmon-kibble-2kg","photoUrl":"http://localhost:3000/photos/b098be38-74b4-427a-8239-0ab3dc3a31d2.png"}

$ curl -F 'photo=@notes.txt;type=image/png' localhost:3000/products/salmon-kibble-2kg/photo
{"message":"File type not allowed. Allowed types: image/jpeg, image/png, image/webp","error":"Unsupported Media Type","statusCode":415}
```

Headerهای یک عکس را دریافت کنید:

```bash
$ PHOTO=$(curl -s -F photo=@kibble.png localhost:3000/products/salmon-kibble-2kg/photo | jq -r .photoUrl)
$ curl -sI "$PHOTO" | grep -iE '^(content-|cache-control|x-content)'
X-Content-Type-Options: nosniff
Cache-Control: public, max-age=31536000, immutable
Content-Type: image/png
Content-Disposition: inline; filename="fc54756b-b451-41a8-82c9-2b979f99849a.png"
Content-Length: 70
```

یک Signed URL برای فاکتور بگیرید، آن را دانلود کنید و همان لینک را برای سفارش دیگری امتحان کنید:

```bash
$ curl localhost:3000/orders/ord_1000/invoice
{"url":"http://localhost:3000/files?key=invoices%2Ford_1000.pdf&expires=1790319338&disposition=attachment%3B+filename%3D%22invoice-ord_1000.pdf%22&signature=w1O_KuRThM1epUeyqpsbXNGfECkQ9605tZzNjVFMsy8"}

$ INVOICE=$(curl -s localhost:3000/orders/ord_1000/invoice | jq -r .url)
$ curl -sOJ "$INVOICE"
$ head -c 8 invoice-ord_1000.pdf
%PDF-1.7

$ curl "${INVOICE/ord_1000/ord_1001}"
{"message":"Invalid signed URL","error":"Forbidden","statusCode":403}
```

در نهایت، یک عکس را به شیوهٔ اپلیکیشن موبایل آپلود کنید. یک URL آپلود بگیرید، فایل را به آنجا بفرستید و Key آن را ثبت کنید:

```bash
$ curl -s localhost:3000/products/sisal-scratching-post/photo/uploads --json "{\"contentType\":\"image/jpeg\",\"size\":$(wc -c < scratching-post.jpg)}" | tee upload.json | jq
{
  "key": "incoming/sisal-scratching-post/7fe80da3-4710-4940-a904-4a1756280440",
  "url": "http://localhost:3000/files?key=incoming%2Fsisal-scratching-post%2F7fe80da3-4710-4940-a904-4a1756280440&expires=1790319638&method=PUT&type=image%2Fjpeg&length=2011&signature=vx-LwzqLUUeTQevHKTDjguRTM3c_FWOjCbik1Uo6Ojg",
  "method": "PUT",
  "headers": {
    "content-type": "image/jpeg"
  },
  "expiresAt": "2026-09-25T07:00:38.736Z"
}

$ curl -T scratching-post.jpg -H 'content-type: image/jpeg' "$(jq -r .url upload.json)"
{"key":"incoming/sisal-scratching-post/7fe80da3-4710-4940-a904-4a1756280440","size":2011,"contentType":"image/jpeg","etag":"\"7db-65c4922577c58\""}

$ curl -X PUT localhost:3000/products/sisal-scratching-post/photo --json "$(jq -c '{key}' upload.json)"
{"id":"sisal-scratching-post","photoUrl":"http://localhost:3000/photos/5329e44d-7a45-49a5-96eb-6ea0016da7eb.jpg"}
```

فایل‌ها به‌صورت فایل‌های معمولی در `storage/photos` و `storage/private` قرار دارند: فایل `storage/private/invoices/ord_1000.pdf` همان فاکتور است. پوشهٔ `.nest-storage` در هر یک از آن‌ها فایل‌های موقت هنگام نوشتن و Metadataهایی را نگه می‌دارد که نام فایل نمی‌تواند در خود جای دهد.

#### تست

`InMemoryDisk` فایل‌ها را در حافظه نگه می‌دارد و مانند سایر Diskها رفتار می‌کند: همان قواعد Key، بازه‌ها، فهرست‌گیری‌ها، Metadata و Signed URLها. مانند S3 می‌تواند هر دو Key `a` و `a/b` را نگه دارد، در حالی که Disk محلی این حالت را با `StorageKeyConflictError` رد می‌کند. در یک End-to-End Test، Diskها را با بازنویسی `STORAGE_MODULE_OPTIONS`، یعنی همان گزینه‌هایی که Factory برمی‌گرداند، جایگزین کنید:

```typescript
@@filename(test/photos.e2e-spec)
import type { INestApplication } from '@nestjs/common';
import { InMemoryDisk, STORAGE_MODULE_OPTIONS } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

describe('Product photos', () => {
  let app: INestApplication;
  const photos = new InMemoryDisk({ publicUrl: 'https://photos.example.com' });
  const files = new InMemoryDisk({
    signedUrls: { baseUrl: 'https://api.example.com/files', keys: ['test-signing-key-0123456789abcdef'] },
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(STORAGE_MODULE_OPTIONS)
      .useValue({ default: 'private', disks: { photos, private: files } })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => photos.clear());

  it('stores the photo and returns its public URL', async () => {
    const res = await request(app.getHttpServer())
      .post('/products/salmon-kibble-2kg/photo')
      .attach('photo', PNG, 'photo.png')
      .expect(201);

    const [key] = photos.keys();
    expect(res.body.photoUrl).toBe(`https://photos.example.com/${key}`);
    expect(await photos.getBuffer(key)).toEqual(PNG);
  });

  it('refuses a file that is not an image', async () => {
    await request(app.getHttpServer())
      .post('/products/salmon-kibble-2kg/photo')
      .attach('photo', Buffer.from('<html></html>'), 'photo.png')
      .expect(415);

    expect(photos.keys()).toEqual([]);
  });
});
```

گزینه‌های بازنویسی‌شده جایگزین نتیجهٔ Factory می‌شوند؛ بنابراین تست به کلید امضا نیازی ندارد و به سیستم فایل دست نمی‌زند. `keys()` فهرست Keyهای موجود روی Disk را برمی‌گرداند و `clear()` آن را خالی می‌کند. آپلود مانند محیط Production از multer و `uploadToDisk()` عبور می‌کند و تنها محل ذخیرهٔ بایت‌ها متفاوت است.

برای تست آنچه به یک سیستم فایل واقعی می‌رسد، به‌جای آن از `LocalDisk` روی یک دایرکتوری موقت استفاده کنید. برای رفتارهای ویژهٔ S3 مانند Presigned URLها یا Multipart Uploadها، یک `S3Disk` را به MinIO یا یک Server سازگار با S3 در حال اجرا روی سیستم محلی متصل کنید.

#### چک‌لیست Production

- **فایل‌های عمومی و خصوصی را در Bucketهای جداگانه نگه دارید.** به Bucket عکس‌ها دسترسی خواندن عمومی بدهید، یا یک CDN جلوی آن قرار دهید و `publicUrl` را روی نشانی CDN تنظیم کنید. Bucket خصوصی را کاملاً خصوصی نگه دارید: فاکتورها و آپلودها فقط از طریق Signed URL در دسترس هستند. برای عمومی کردن تک‌تک فایل‌ها Flag جداگانه‌ای وجود ندارد، زیرا Bucketهای جدید S3 قابلیت Object ACL را غیرفعال کرده‌اند و هنگام تنظیم Flag برای هر فایل به‌راحتی ممکن است اشتباه کنید.
- **آپلودهای رهاشده را منقضی کنید.** یک Lifecycle Rule به Bucket خصوصی اضافه کنید که اشیای زیر `incoming/` را پس از یک روز حذف کند، و قاعدهٔ دیگری که Multipart Uploadهای ناتمام را پس از یک روز لغو کند.
- **آپلود مستقیم از مرورگرها را با CORS مجاز کنید.** اپلیکیشن موبایل به آن نیازی ندارد، اما صفحهٔ وبی که `PUT` را به یک Presigned URL می‌فرستد به آن نیاز دارد: متد `PUT` را از Origin سایت خود همراه با Header `Content-Type` مجاز کنید. برای [Multipart Uploadها](/application/file-storage#upload-large-videos-in-parts)، همچنین `ETag` را در `ExposeHeaders` فهرست کنید: بدون آن، صفحه نمی‌تواند `ETag` بخش‌های ارسالی را بخواند و نمی‌تواند آپلود را تکمیل کند.
- **به برنامه فقط دسترسی‌هایی بدهید که استفاده می‌کند.** یک IAM Policy با دسترسی‌های `s3:GetObject`، `s3:PutObject`، `s3:DeleteObject`، `s3:ListBucket` و `s3:AbortMultipartUpload` روی دو Bucket کافی است، به‌علاوهٔ `s3:ListMultipartUploadParts` برای `listUploadedParts()`. دسترسی `s3:ListBucket` را حفظ کنید: بدون آن، S3 به Request برای یک فایل ناموجود به‌جای `404` Response `403` می‌دهد و `exists()` به‌جای برگرداندن `false` با خطا شکست می‌خورد. برای Credentials کوتاه‌مدت، یک تابع `credentials` ارسال کنید که آن‌ها را برگرداند.
- **داده‌ها را در حالت سکون رمزنگاری کنید.** S3 اشیای جدید را به‌صورت پیش‌فرض رمزنگاری می‌کند؛ برای استفاده از کلید KMS اختصاصی خود، `serverSideEncryption: 'aws:kms'` و `kmsKeyId` را روی Disk تنظیم کنید. R2 همیشه رمزنگاری انجام می‌دهد.
- **لینک‌ها را کوتاه‌مدت نگه دارید.** 5 دقیقه برای لینکی که کاربر بلافاصله روی آن کلیک می‌کند کاملاً کافی است. یک Signed URL قابل ابطال نیست: تا زمان انقضا معتبر می‌ماند (یا در S3، تا زمانی که Credentials امضاکننده منقضی شوند یا دسترسی خود را از دست بدهند)، بنابراین هر کسی که لینک به دستش برسد تا آن زمان می‌تواند از آن استفاده کند.
- برای Diskهای محلی (توسعه و CI)، **برای هر محیط یک کلید امضا تنظیم کنید**. این کلید را از یک Secret بگیرید و مطمئن شوید دست‌کم 32 نویسه دارد. برای تعویض کلید، کلید جدید را در ابتدای `keys` قرار دهید.
- **در Production از Disk محلی استفاده نکنید.** فایل‌های نوشته‌شده روی Disk یک Container با جایگزینی Task از بین می‌روند و سایر Instanceها نمی‌توانند آن‌ها را بخوانند. از S3، R2 یا یک Object Store دیگر استفاده کنید (بخش [استفاده از S3 یا R2 در Production](/application/file-storage#استفاده-از-s3-یا-r2-در-production) را ببینید)؛ Diskهای محلی برای توسعه و تست هستند و Module هنگام راه‌اندازی با `NODE_ENV=production` در صورت وجود Disk محلی هشدار ثبت می‌کند.
- **با هر Key ساخته‌شده از ورودی کاربر با احتیاط برخورد کنید.** Keyها روی تمام Diskها اعتبارسنجی می‌شوند (بدون `..`، بدون مسیر مطلق و بدون نویسه‌های کنترلی)، بنابراین ورودی کاربر نمی‌تواند از Disk خارج شود، اما همچنان می‌تواند به هر فایلی روی آن اشاره کند. Keyها را از شناسه‌هایی بسازید که خودتان کنترل می‌کنید، همان‌طور که Endpointهای آپلود بالا انجام می‌دهند.

#### مرجع

##### گزینه‌های Module

متد `StorageModule.forRoot()` این گزینه‌ها را می‌پذیرد و Factory مربوط به `forRootAsync()` مقدار `default` و Instanceهای Disk را برمی‌گرداند. کلاس‌های Disk، گزینهٔ `imports` و `isGlobal` در کنار `useFactory`، `useClass` یا `useExisting` قرار می‌گیرند. این گزینه‌ها با توکن `STORAGE_MODULE_OPTIONS` ارائه می‌شوند.

| گزینه | پیش‌فرض | توضیح |
| --- | --- | --- |
| `disks` | ندارد (الزامی) | Diskها بر اساس نام: Instanceها یا کلاس‌های `StorageDisk` که Nest نمونه‌سازی می‌کند و می‌توانند تزریق انجام دهند. بخش [پیکربندی Diskها](/application/file-storage#پیکربندی-diskها) را ببینید. |
| `default` | تنها Disk موجود | Disk پیش‌فرضی که `StorageDisk` و `storage.disk()` به آن Resolve می‌شوند. در صورت وجود بیش از یک Disk الزامی است. |
| `imports` | ندارد | Moduleهایی که کلاس‌های Disk از Exportهای آن‌ها تزریق می‌کنند. |
| `isGlobal` | `true` | `Storage`، `StorageDisk` و Diskهای نام‌گذاری‌شده را به‌صورت سراسری ثبت می‌کند. |

##### متد‌های Disk

تمام Diskها متد‌ها، قواعد Key و خطاهای یکسانی دارند. هر متد که عملیات I/O انجام می‌دهد یک گزینهٔ اختیاری `signal` از نوع `AbortSignal` می‌پذیرد: فراخوانی با دلیل آن رد می‌شود و `S3Disk` تلاش مجدد را متوقف می‌کند. لغو پس از Resolve شدن `get()`، Stream مربوط به `body` را با همان دلیل پایان می‌دهد. یک Key مسیری نسبی با جداکنندهٔ `/` و حداکثر 1024 بایت UTF-8 است؛ بدون بخش‌های خالی، `.` یا `..`، بک‌اسلش یا نویسه‌های کنترلی.

| متد | توضیح |
| --- | --- |
| `put(key, body, options)` | فایلی را به‌صورت Atomic می‌نویسد. گزینه‌ها: `contentType` (به‌صورت پیش‌فرض از پسوند استنتاج می‌شود)، `cacheControl`، `contentDisposition`، `metadata` (مقادیر رشته‌ای، مجموعاً 2 KB)، `contentLength`، `signal`. به `key`، `size`، `contentType` و `etag` Resolve می‌شود. |
| `get(key, options)` | Metadata فایل و `body` آن به‌صورت Node Stream. گزینهٔ `range` مقادیر `start` و `end` (با احتساب بایت انتهایی) یا `suffix` را می‌پذیرد. همچنین `signal`. |
| `getBuffer(key, options)`، `getText(key, options)` | کل فایل. گزینه: `signal`. |
| `stat(key, options)`، `exists(key, options)` | Metadata بدون Body، یا بررسی وجود فایل. گزینه: `signal`. |
| `delete(keys, options)` | یک Key یا آرایه‌ای از آن‌ها. Keyهای ناموجود نادیده گرفته می‌شوند. گزینه: `signal`؛ در صورت لغو، عملیات حذف بین دو Key متوقف می‌شود و حذف‌های قبلی به قوت خود باقی می‌مانند. |
| `list(options)`، `listAll(options)` | یک صفحه از `key`، `size`، `lastModified` و `etag` به ترتیب بایت‌های UTF-8 همراه با یک `cursor`. گزینه‌ها: `prefix`، `cursor`، `limit` (حداکثر 1000 که مقدار پیش‌فرض است)، `signal`. متد `listAll()` تمام صفحات را پیمایش می‌کند. |
| `copy(from, to, options)`، `move(from, to, options)` | درون همان Disk، شامل Metadata. گزینه: `signal`؛ لغو تنها پیش از اعمال هر تغییری عملیات را متوقف می‌کند. |
| `url(key)` | Public URL زیر `publicUrl`. بدون وجود آن خطا پرتاب می‌کند. |
| `signedUrl(key, options)` | لینک دانلود. گزینه‌ها: `expiresIn` (پیش‌فرض 15 دقیقه، حداکثر 7 روز)، `filename`، `disposition`. بخش [خصوصی نگه داشتن فاکتورها](/application/file-storage#خصوصی-نگه-داشتن-فاکتورها) را ببینید. |
| `signedUpload(key, options)` | `url`، `method` (`PUT`)، `headers` و `expiresAt` برای آپلود مستقیم. گزینه‌ها: `contentType` (الزامی)، `contentLength`، `expiresIn`. بخش [آپلود مستقیم به فضای ذخیره‌سازی از اپلیکیشن موبایل](/application/file-storage#آپلود-مستقیم-به-فضای-ذخیرهسازی-از-اپلیکیشن-موبایل) را ببینید. |

##### Diskها

| Disk | گزینه‌ها |
| --- | --- |
| `LocalDisk` | `root` (الزامی، هنگام راه‌اندازی ایجاد می‌شود)، `publicUrl`، `signedUrls`. برای توسعه و تست. `path(key)` مسیر مطلق فایل را برمی‌گرداند. |
| `S3Disk` | `bucket` (الزامی)، `region`، `endpoint`، `forcePathStyle`، `credentials`، `prefix`، `serverSideEncryption`، `kmsKeyId`، `multipart`، `retry`، `timeout`، `batchDelete`، `fetch`، `publicUrl`. بخش [استفاده از S3 یا R2 در Production](/application/file-storage#استفاده-از-s3-یا-r2-در-production) را ببینید. |
| `InMemoryDisk` | `publicUrl`، `signedUrls`. برای تست، همراه با `keys()` و `clear()`. بخش [تست](/application/file-storage#تست) را ببینید. |

گزینهٔ `signedUrls` مقادیر `baseUrl` (مسیر ارائه‌دهندهٔ URLها) و `keys` (کلیدهای امضا با دست‌کم 32 نویسه) را می‌پذیرد. کلید اول امضا می‌کند و همهٔ آن‌ها اعتبارسنجی می‌کنند. پیش‌فرض‌های `S3Disk`: `region` از `AWS_REGION`، سپس `AWS_DEFAULT_REGION` و سپس `us-east-1`؛ Credentials از `AWS_ACCESS_KEY_ID`، `AWS_SECRET_ACCESS_KEY` و `AWS_SESSION_TOKEN`؛ `multipart` با `partSize` برابر 8 MiB و `concurrency` برابر 4؛ `retry: 3` با Backoff از 100 ms که تا 20 ثانیه دو برابر می‌شود همراه با Full Jitter؛ بدون `timeout`؛ و `batchDelete: true`.

##### Multipart Uploadهای S3

`S3Disk` همچنین این متد‌ها را برای آپلودهایی دارد که Client به‌صورت بخش‌بخش ارسال می‌کند. سایر Diskها آن‌ها را ندارند. هر متد که عملیات I/O انجام می‌دهد یک گزینهٔ اختیاری `signal` می‌پذیرد. بخش [آپلود بخش‌بخش ویدیوهای حجیم](/application/file-storage#آپلود-بخشبخش-ویدیوهای-حجیم) را ببینید.

| متد | توضیح |
| --- | --- |
| `createMultipartUpload(key, options)` | یک آپلود را آغاز می‌کند و به `key` و `uploadId` Resolve می‌شود. گزینه‌ها: `contentType`، `cacheControl`، `contentDisposition`، `metadata` و `signal` که هنگام تکمیل آپلود روی فایل اعمال می‌شوند. |
| `signedUploadPart(key, uploadId, partNumber, options)` | `url`، `method` (`PUT`)، `headers` و `expiresAt` برای یک بخش، با شمارهٔ 1 تا 10,000. گزینه‌ها: `contentLength` (از 1 بایت تا 5 GiB؛ بدون آن، اندازهٔ بخش محدود نمی‌شود)، `expiresIn`. بدون ارسال Request انجام می‌شود. |
| `listUploadedParts(key, uploadId, options)` | بخش‌های آپلودشده تا این لحظه به ترتیب: `partNumber`، `etag` و `size`. |
| `completeMultipartUpload(key, uploadId, parts, options)` | بخش‌ها را که به‌صورت `partNumber` و `etag` با هر ترتیبی ارائه شده‌اند، به یکدیگر متصل کرده و فایل نهایی را در `key` می‌سازد. مانند `put()` Resolve می‌شود. |
| `abortMultipartUpload(key, uploadId, options)` | آپلود و بخش‌های آن را دور می‌ریزد. اگر آپلود دیگر وجود نداشته باشد، خطایی رخ نمی‌دهد. |

##### توابع کمکی HTTP

| تابع کمکی | گزینه‌ها | توضیح |
| --- | --- | --- |
| `uploadToDisk(options)` | `disk` (یک نام یا Instance، پیش‌فرض همان Disk پیش‌فرض)، `contentTypes`، `detectContentType`، `contentTypeSampleBytes` (پیش‌فرض 4 KiB، از 1 بایت تا 64 KiB، نیازمند `detectContentType`)، `cacheControl`، `key`، `metadata` | یک Storage Engine برای `FileInterceptor()`. `key` و `metadata` توابعی هستند که فایل و Request را به‌عنوان ورودی می‌گیرند. `detectContentType(bytes, file)` نوع فایلی را که تشخیص داخلی نمی‌شناسد یا `undefined` برمی‌گرداند و می‌تواند Promise برگرداند. بخش‌های [آپلود عکس‌های محصولات](/application/file-storage#آپلود-عکسهای-محصولات) و [پذیرش CSV و سایر فرمت‌های متنی](/application/file-storage#پذیرش-csv-و-سایر-فرمتهای-متنی) را ببینید. |
| `serveFile(disk, key, options)` | `res` (الزامی)، `req`، `disposition` (پیش‌فرض `attachment`)، `filename`، `cacheControl` | فایل را به‌عنوان Response به‌صورت Stream ارسال می‌کند، با پشتیبانی از `Range` و `If-None-Match` در صورت ارسال `req`. |
| `serveSignedUrl(disk, options)` | `req`، `res`، `cacheControl` | یک Signed Download URL ارائه‌شده توسط برنامه را اعتبارسنجی و ارائه می‌کند. بخش [ارائهٔ Signed URLها در محیط توسعه](/application/file-storage#ارائهٔ-signed-urlها-در-محیط-توسعه) را ببینید. |
| `receiveSignedUpload(disk, options)` | `req`، `res`، `maxSize` | یک Signed Upload URL ارائه‌شده توسط برنامه را اعتبارسنجی و Body مربوط به `PUT` را به‌صورت Stream روی Disk می‌نویسد. `maxSize` آپلودهای امضاشده بدون `contentLength` را محدود می‌کند. |
| `detectContentType(bytes)` | ندارد | نوع فایل را از روی 16 بایت اول آن تشخیص می‌دهد: JPEG، PNG، GIF، WebP، AVIF، HEIC یا PDF، در غیر این صورت `undefined`. از همان سازوکار تشخیص داخلی استفاده می‌کند که `uploadToDisk()` اجرا می‌کند و از گزینهٔ `detectContentType` اطلاعی ندارد. |

##### خطاها

تمام خطاها از `StorageError` ارث‌بری می‌کنند. خارج از توابع کمکی HTTP، این خطاها از نوع `HttpException` نیستند؛ بنابراین در کد خود، هرجا برای API شما معنا دارند آن‌ها را نگاشت کنید.

| خطا | `status` | زمان رخداد |
| --- | --- | --- |
| `StorageFileNotFoundError` | 404 | `get()`، `stat()`، `copy()` یا `move()` روی یک Key ناموجود. دارای `key`. |
| `StorageInvalidKeyError` | 400 | Key نامعتبری که قواعد Key را نقض می‌کند. دارای `reason`. |
| `StorageBodyLengthError` | 400 | Body با `contentLength` مطابقت نداشت. دارای `expected` و `received`. |
| `StorageRangeNotSatisfiableError` | 416 | بازه‌ای که پس از انتهای فایل شروع می‌شود. دارای `size`. |
| `StorageKeyConflictError` | 409 | Disk محلی نمی‌تواند هر دو Key `a` و `a/b` را هم‌زمان نگه دارد. |
| `StorageSignedUrlError` | 403 | اعتبارسنجی Signed URL ناموفق بود. مقدار `reason` یکی از `missing`، `invalid`، `expired` یا `method` است. |
| `StorageMultipartUploadError` | 404 یا 400 | `S3Disk` ورودی ارسالی Client برای Multipart Upload را رد کرد: 404 برای آپلودی که دیگر وجود ندارد (`NoSuchUpload`)، 400 برای بخش‌هایی که با موارد آپلودشده مطابقت ندارند (`InvalidPart`، `EntityTooSmall`). دارای `code` و `uploadId`. |
| `StorageServiceError` | ندارد | Object Store این Request را رد کرد یا با شکست مواجه شد. دارای `code` (مانند `AccessDenied` یا `SlowDown`)، `upstreamStatus`، `requestId` و `operation`. |
