### ساخت سرویس آپلود فایل در Node.js

یک سرویس آپلود فایل در Node.js با NestJS بسازید: آپلود فایل‌ها به‌صورت Stream همراه با بررسی نوع و اندازه، ذخیره‌سازی S3، سهمیهٔ ذخیره‌سازی به ازای هر کاربر و لینک‌های دانلود دارای انقضا.

کاربران می‌توانند تصاویر و اسناد PDF را آپلود کنند، از طریق API یا لینک‌هایی که پس از پنج دقیقه منقضی می‌شوند آن‌ها را دانلود کنند و فایل‌ها را حذف کنند. هر کاربر سهمیهٔ ذخیره‌سازی خودش را دارد. آپلود یک فایل در ظاهر یک خط کد است، اما بیشتر مشکلات پیرامون آن رخ می‌دهد: فایلی که ادعا می‌کند PNG است اما یک صفحهٔ HTML است، نگه داشتن یک فایل 2 GB در حافظه هنگام آپلود، دو آپلود که هر یک به‌تنهایی در آخرین مگابایت آزاد جا می‌شود، و بایت‌هایی که روی Disk باقی می‌مانند بدون اینکه چیزی به آن‌ها اشاره کند. این آموزش هر یک از این موارد را با همان کد، هم روی یک پوشه در لپ‌تاپ و هم روی S3، مدیریت می‌کند.

در پایان، این API کارهای زیر را انجام می‌دهد:

- هر آپلود را پس از بررسی نوع آن از روی نخستین بایت‌ها و هم‌زمان با محاسبهٔ اندازهٔ آن، مستقیماً با [`@nestjs/storage`](/application/file-storage) روی فضای ذخیره‌سازی Stream می‌کند؛ به‌طوری‌که هیچ داده‌ای در حافظه Buffer نمی‌شود و چیزی در فایل موقت نوشته نمی‌شود.
- فایل‌ها را تنها از طریق پیکربندی، در محیط توسعه در یک پوشهٔ محلی و در محیط Production در S3، R2 یا MinIO نگه می‌دارد.
- هر فایل را در PostgreSQL ثبت می‌کند، به‌طوری‌که فقط مالک آن بتواند فایل را ببیند.
- هر کاربر را با یک `UPDATE` شرطی در محدودهٔ سهمیهٔ ذخیره‌سازی نگه می‌دارد، به‌طوری‌که آپلودهای هم‌زمان نتوانند از آن فراتر روند.
- دانلودها را با `Content-Type` و `Content-Disposition` درست Stream می‌کند و لینک‌های امضاشده‌ای صادر می‌کند که پس از پنج دقیقه منقضی می‌شوند.
- ردیف فایل را پیش از بایت‌های آن حذف می‌کند، تا هیچ ردیفی هرگز به فایلی اشاره نکند که دیگر وجود ندارد.

این آموزش از API بخش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که ورود کاربران را با Access Token و Refresh Token انجام می‌دهد، Requestها را با Zod اعتبارسنجی می‌کند و داده‌های خود را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/file-uploads#شروع-از-jwt-api) |
| `POST /files`, `GET /files`, `GET /files/:id` | [پذیرش آپلودها](/tutorials/file-uploads#پذیرش-آپلودها) |
| `GET /me/storage` | [باقی ماندن در محدودهٔ سهمیه](/tutorials/file-uploads#باقی-ماندن-در-محدودهٔ-سهمیه) |
| `GET /files/:id/content`, `GET /files/:id/link`, `GET /downloads` | [دانلود فایل‌ها](/tutorials/file-uploads#دانلود-فایلها) |
| `DELETE /files/:id` | [حذف فایل‌ها](/tutorials/file-uploads#حذف-فایلها) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-file-uploads](https://github.com/nestjs/example-file-uploads) قرار دارد.

#### شروع از JWT API

پروژه را ایجاد کنید و هر آنچه در این آموزش استفاده می‌شود نصب کنید. این‌ها پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/storage` هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new files-api --minimal
$ cd files-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/storage @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را عیناً از [آموزش تکمیل‌شدهٔ JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/main.ts` و `drizzle.config.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

`src/notes/` و پوشهٔ `drizzle/` مربوط به آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از Schema اختصاصی خودش در بخش بعدی ساخته می‌شود. هر جا نام notes آمده است آن را به files تغییر دهید: مقدار `realm` در `JwtAuth` (`'files'`) و عنوان سند OpenAPI در `main.ts`. فایل‌های `src/config.ts`، `src/app.module.ts` و `vitest.config.e2e.ts` در این آموزش تغییر می‌کنند و در ادامه به‌طور کامل نمایش داده شده‌اند. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

در پایان، مانند آموزش JWT، آدرس پایگاه‌داده و یک `JWT_SECRET` را به `.env` اضافه کنید و برای این برنامه یک پایگاه‌دادهٔ اختصاصی بسازید:

```bash
$ docker run -d --name files-db -e POSTGRES_PASSWORD=files -e POSTGRES_DB=files -p 5432:5432 postgres:17
```

آدرس آن کنار Signing Secret در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:files@localhost:5432/files
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

این برنامه از طریق Interceptorهای آپلود در `@nestjs/platform-node` از multer استفاده می‌کند. ازآنجاکه multer از وابستگی‌های این پکیج است، نیازی نیست چیز دیگری نصب کنید. به `@types/multer` هم نیازی نیست: Type فایل آپلودشده از `@nestjs/storage` می‌آید.

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول Refresh Tokenها همان نسخهٔ آموزش JWT است. به جدول کاربران دو ستون اضافه می‌شود و یک جدول هم فایل‌ها را ثبت می‌کند:

```typescript
@@filename(src/database/schema)
import { sql } from 'drizzle-orm';
import { bigint, boolean, check, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
// Byte counts: a 32-bit integer stops at 2 GiB.
const bytes = (name: string) => bigint(name, { mode: 'number' });

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    // What the user's files take up, and how much they may store: 100 MiB unless changed.
    storageUsed: bytes('storage_used').notNull().default(0),
    storageQuota: bytes('storage_quota')
      .notNull()
      .default(100 * 1024 * 1024),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [check('users_storage_used_not_negative', sql`${table.storageUsed} >= 0`)],
);

export const files = pgTable(
  'files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // Where the bytes are on the disk. The server picks it, never the client.
    key: text('key').notNull().unique(),
    // The client's file name, for downloads only.
    name: text('name').notNull(),
    // Detected from the bytes, not taken from the client.
    contentType: text('content_type').notNull(),
    size: bytes('size').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('files_owner_id_created_at_idx').on(table.ownerId, table.createdAt)],
);

// What @nestjs/authentication keeps for refresh tokens, stored by their SHA-256.
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: text('id').primaryKey(),
    familyId: text('family_id').notNull(),
    userId: text('user_id').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    familyExpiresAt: at('family_expires_at').notNull(),
    usedAt: at('used_at'),
    // A family is revoked when any of its tokens is.
    revoked: boolean('revoked').notNull().default(false),
    claims: jsonb('claims').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('refresh_tokens_family_id_idx').on(table.familyId),
    index('refresh_tokens_user_id_idx').on(table.userId),
    index('refresh_tokens_family_expires_at_idx').on(table.familyExpiresAt),
  ],
);

export type StoredFile = typeof files.$inferSelect;
```

- **بایت‌ها روی Disk ذخیره می‌شوند؛ ردیف جدول مشخص می‌کند متعلق به چه کسی هستند.** `key` محل قرارگیری فایل روی Disk است و هیچ درخواستی بدون عبور از ردیفی با `owner_id` درست به آن نمی‌رسد. Clientها هرگز این کلید را نمی‌بینند.
- **شمارنده‌های بایت از نوع `bigint` هستند.** نوع `integer` در PostgreSQL تا 2 GiB ظرفیت دارد که فایل‌های یک کاربر به‌راحتی از آن عبور می‌کنند. گزینهٔ `mode: 'number'` آن‌ها را به‌صورت عدد JavaScript برمی‌گرداند که تا 8 PiB دقیق است.
- **سهمیه یک ستون است، نه یک مقدار ثابت.** کاربری با Plan بزرگ‌تر عدد بزرگ‌تری دریافت می‌کند و Testها هم مقدار کوچکی برای آن تنظیم می‌کنند.
- **`storage_used` نمی‌تواند زیر صفر برود.** Service هرگز چنین تلاشی نمی‌کند، اما اگر تغییری در آینده حجم یک فایل را دو بار کم کند، PostgreSQL به‌جای ذخیرهٔ مقدار منفی، نوشتن را رد می‌کند.
- **`content_type` بیانگر نوع واقعی بایت‌هاست** که هنگام آپلود تشخیص داده می‌شود. ادعای Client اصلاً ذخیره نمی‌شود.

Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=files
$ npx drizzle-kit migrate
```

#### پیکربندی فضای ذخیره‌سازی

[`@nestjs/storage`](/application/file-storage) فایل‌ها را روی **Disk**های نام‌گذاری‌شده نگه می‌دارد و برای همهٔ آن‌ها یک API واحد دارد: `put()`، `get()`، `delete()`، `signedUrl()` و بقیه. این برنامه یک Disk به نام `files` دارد. در محیط توسعه یک پوشه است؛ در محیط Production یک Bucket است، زیرا Containerها در هر Deploy فایل‌سیستم خود را از دست می‌دهند و Instanceهای یک API فایل‌سیستم مشترک ندارند.

پیکربندی مشخص می‌کند کدام‌یک استفاده شود و نیازمندی‌های هر کدام را اعتبارسنجی می‌کند. Disk محلی لینک‌های دانلود خودش را امضا می‌کند، بنابراین به یک کلید امضا نیاز دارد؛ S3 Disk هم به یک Bucket نیاز دارد:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(3000),
    DATABASE_URL: z.url(),
    // Signs the access tokens: at least 32 bytes.
    JWT_SECRET: z.string().min(32),
    // The browser origins allowed to call the API, comma-separated. None by default.
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
      .pipe(z.array(z.url())),
    // Where clients reach the API: local download links point here.
    APP_URL: z.url().default('http://localhost:3000'),
    // 'local' in development, 's3' in production (AWS S3, Cloudflare R2, MinIO...).
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_ROOT: z.string().default('storage'),
    // Signs the local disk's download links: at least 32 characters.
    STORAGE_SIGNING_KEY: z.string().min(32).optional(),
    S3_BUCKET: z.string().min(1).optional(),
    S3_REGION: z.string().min(1).optional(),
    // For S3-compatible stores only; AWS S3 needs none.
    S3_ENDPOINT: z.url().optional(),
    S3_FORCE_PATH_STYLE: z.stringbool().default(false),
  })
  .refine((env) => env.STORAGE_DRIVER !== 'local' || env.STORAGE_SIGNING_KEY, {
    path: ['STORAGE_SIGNING_KEY'],
    message: 'Required when STORAGE_DRIVER is local',
  })
  .refine((env) => env.STORAGE_DRIVER !== 's3' || env.S3_BUCKET, {
    path: ['S3_BUCKET'],
    message: 'Required when STORAGE_DRIVER is s3',
  });

export type Env = z.infer<typeof envSchema>;
```

کلید را به `.env` اضافه کنید:

```bash
# Generate with: openssl rand -hex 32
STORAGE_SIGNING_KEY=
```

یک Factory از روی پیکربندی، Disk را می‌سازد:

```typescript
@@filename(src/storage/storage.config)
import type { ConfigService } from '@nestjs/config';
import { LocalDisk, S3Disk, type StorageModuleOptions } from '@nestjs/storage';
import type { Env } from '../config.js';

/** One private disk, `files`: a local folder in development, a bucket in production. */
export function createStorageOptions(config: ConfigService<Env, true>): StorageModuleOptions {
  if (config.get('STORAGE_DRIVER', { infer: true }) === 's3') {
    return {
      disks: {
        // Credentials come from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
        files: new S3Disk({
          bucket: config.get('S3_BUCKET', { infer: true })!,
          region: config.get('S3_REGION', { infer: true }),
          endpoint: config.get('S3_ENDPOINT', { infer: true }),
          forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
        }),
      },
    };
  }
  return {
    disks: {
      files: new LocalDisk({
        root: config.get('STORAGE_ROOT', { infer: true }),
        // A folder can't sign URLs the way S3 does: the app signs them, and serves them at /downloads.
        signedUrls: {
          baseUrl: `${config.get('APP_URL', { infer: true })}/downloads`,
          keys: [config.get('STORAGE_SIGNING_KEY', { infer: true })!],
        },
      }),
    },
  };
}
```

- **Disk محلی فایل‌ها را زیر `STORAGE_ROOT` نگه می‌دارد** که پوشهٔ `storage/` در مسیر پروژه است و هنگام راه‌اندازی آن را می‌سازد. آن را به `.gitignore` اضافه کنید.
- **یک پوشه نمی‌تواند مانند S3 آدرس‌ها را Presign کند**، بنابراین با `signedUrls`، Disk محلی لینک‌های خودش را با HMAC-SHA256 و زیر `baseUrl` امضا می‌کند. برنامه آن‌ها را در مسیر `/downloads` در بخش [دانلود فایل‌ها](/tutorials/file-uploads#دانلود-فایلها) ارائه می‌دهد.
- **کلاس S3 Disk برای AWS S3، Cloudflare R2 و MinIO یکسان است.** بخش [استفاده از S3 در Production](/tutorials/file-uploads#استفاده-از-s3-در-production) راه‌اندازی آن را نشان می‌دهد.

`StorageModule` را همراه با Factory در Root Module ثبت کنید. این Module سراسری است، بنابراین هر Provider می‌تواند Disk را تزریق کند. همراه با Module فایل‌ها در بخش‌های بعدی، Root Module به شکل زیر خواهد بود:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { StorageModule } from '@nestjs/storage';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { FilesModule } from './files/files.module.js';
import { HealthModule } from './health/health.module.js';
import { createStorageOptions } from './storage/storage.config.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'files-api',
    }),
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          issuer: 'files-api',
          audience: 'files-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
    ThrottlerModule.forRoot([
      // Per IP address, on every route.
      { name: 'default', ttl: minutes(1), limit: 100 },
      // Per email and IP address, wherever the request body names an account.
      {
        name: 'account',
        ttl: minutes(15),
        limit: 5,
        skipIf: (context) => !accountEmail(context.switchToHttp().getRequest()),
        getTracker: (req) => `${accountEmail(req)}|${normalizeIp(req.ip)}`,
      },
    ]),
    UsersModule,
    AuthModule,
    FilesModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

#### پذیرش آپلودها

کاربران می‌توانند تصاویر JPEG، PNG، WebP و GIF و اسناد PDF را تا حداکثر 10 MiB برای هر فایل آپلود کنند:

```typescript
@@filename(src/files/file-rules)
/** What users may upload: images and PDF documents, recognized by their bytes. */
export const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MiB
```

Route آپلود، مانند هر آپلود دیگری در Nest، از `FileInterceptor()` استفاده می‌کند. در Node Adapter، این Interceptor را `@nestjs/platform-node` ارائه می‌دهد (بخش [سایر پکیج‌ها](/http/performance#سایر-پکیجها) را ببینید). نکتهٔ خاص، گزینهٔ `storage` آن است: `uploadToDisk()` یک Storage Engine برای multer است که فایل را به‌جای ذخیره در حافظه (رفتار پیش‌فرض multer) یا یک پوشهٔ موقت، هم‌زمان با دریافت روی Disk Stream می‌کند. این Controller همهٔ Routeهای این آموزش را دارد؛ بخش‌های بعدی Routeهای پس از `findOne()` را توضیح می‌دهند:

```typescript
@@filename(src/files/files.controller)
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { FileInterceptor, type NodeRequest, type NodeResponse } from '@nestjs/platform-node';
import { uploadToDisk, type StoredUpload } from '@nestjs/storage';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { FILE_TYPES, MAX_FILE_SIZE } from './file-rules.js';
import { listFilesQuerySchema, type ListFilesQuery } from './files.schemas.js';
import { FilesService } from './files.service.js';

const fileId = { schema: z.uuid() };

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(
    FileInterceptor('file', {
      // Streams the file onto the disk as it arrives, after checking its first bytes.
      storage: uploadToDisk({
        contentTypes: FILE_TYPES,
        // The authentication guard has run: the key starts with the owner's id.
        key: (file, req: { user: User }) => `${req.user.id}/${randomUUID()}${file.extension}`,
      }),
      limits: { fileSize: MAX_FILE_SIZE, files: 1 },
      // File names in UTF-8, as browsers send them, rather than multer's default latin1.
      defParamCharset: 'utf8',
    }),
  )
  upload(@CurrentUser('id') userId: string, @UploadedFile() file: StoredUpload | undefined) {
    if (!file) {
      throw new BadRequestException('Attach the file as the "file" field');
    }
    return this.filesService.create(userId, file);
  }

  @Get()
  findAll(@CurrentUser('id') userId: string, @Query({ schema: listFilesQuerySchema }) query: ListFilesQuery) {
    return this.filesService.findAll(userId, query);
  }

  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', fileId) id: string) {
    return this.filesService.findOne(userId, id);
  }

  @Get(':id/content')
  content(
    @CurrentUser('id') userId: string,
    @Param('id', fileId) id: string,
    @Req() req: NodeRequest,
    @Res({ passthrough: true }) res: NodeResponse,
  ) {
    return this.filesService.content(userId, id, req, res);
  }

  @Get(':id/link')
  link(@CurrentUser('id') userId: string, @Param('id', fileId) id: string) {
    return this.filesService.link(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser('id') userId: string, @Param('id', fileId) id: string) {
    return this.filesService.remove(userId, id);
  }
}
```

وقتی نوبت به اجرای `upload()` می‌رسد، فایل روی Disk قرار گرفته و این بررسی‌ها با موفقیت انجام شده‌اند:

- **Guardها پیش از هر چیز اجرا شده‌اند.** یک Request بدون Token معتبر، پیش از خوانده شدن حتی یک بایت از بدنه، پاسخ 401 می‌گیرد؛ بنابراین هنگام ساخت کلید توسط `key()`، مقدار `req.user` تنظیم شده است و کلید با شناسهٔ مالک شروع می‌شود.
- **نوع فایل همان چیزی است که بایت‌ها نشان می‌دهند، نه آنچه Client ادعا می‌کند.** مرورگر نوعی را می‌فرستد که از نام فایل حدس می‌زند و یک Script می‌تواند هر چیزی بفرستد. `uploadToDisk()` نخستین بایت‌های فایل را می‌خواند، نوع آن را از Signature آن‌ها تشخیص می‌دهد و هر چیزی را که در `FILE_TYPES` نباشد پیش از نوشتن حتی یک بایت، با `415 Unsupported Media Type` رد می‌کند. بنابراین یک فایل متنی که با عنوان `image/png` ارسال شده رد می‌شود و یک سند PDF با نام تغییریافته به `.png` به‌عنوان PDF ذخیره می‌شود.
- **اندازهٔ فایل هم‌زمان با Stream شدن آن محاسبه می‌شود.** multer خواندن را در `limits.fileSize` متوقف می‌کند و `uploadToDisk()` از نگهداری آنچه دریافت کرده خودداری می‌کند: Client پاسخ `413 Payload Too Large` می‌گیرد، همان‌طور که در [محدودیت اندازهٔ فایل](/http/file-upload#file-size-limit) توضیح داده شده است، و چیزی ذخیره نمی‌شود. گزینهٔ `files: 1` فایل دوم در همان Request را با `400 Too many files` رد می‌کند و فایل اول هم نگه داشته نمی‌شود.
- **Server کلید را می‌سازد.** این کلید از شناسهٔ مالک، یک UUID تصادفی و پسوند متناظر با نوع تشخیص‌داده‌شده تشکیل می‌شود. نام فایل ارسال‌شده از سوی Client هرگز بخشی از مسیر نمی‌شود.

`ParseFilePipe` و Validatorهای آن که در [فصل آپلود فایل](/http/file-upload#file-validation) توضیح داده شده‌اند، پس از Interceptor و زمانی اجرا می‌شوند که فایل از طریق Stream روی Disk ذخیره شده است؛ علاوه بر این، `FileTypeValidator` به وجود فایل در حافظه نیاز دارد. با `uploadToDisk()`، خود Engine هر دو بررسی را انجام می‌دهد. سپس `@UploadedFile()` یک `StoredUpload` برمی‌گرداند: `key`، `size` و `contentType` که نوع تشخیص‌داده‌شده است، همراه با `originalname` و `mimetype` از multer، که ادعاهای Client هستند.

گزینهٔ `defParamCharset: 'utf8'` برای نام‌هایی اهمیت دارد که ASCII ساده نیستند، مانند نام یک فاکتور آلمانی دارای umlaut. مرورگرها و curl نام فایل‌ها را با UTF-8 می‌فرستند و multer به‌طور پیش‌فرض آن‌ها را به‌صورت Latin-1 Decode می‌کند؛ بنابراین هر نویسهٔ غیر ASCII به‌صورت دو نویسهٔ اشتباه ذخیره می‌شود.

#### باقی ماندن در محدودهٔ سهمیه

فایل ذخیره شده است؛ ثبت آن وظیفهٔ Service است و مدیریت سهمیه نیز همین‌طور. نسخهٔ سرراست میزان مصرف کاربر را می‌خواند، بررسی می‌کند که فایل جدید جا می‌شود یا نه، و مصرف جدید را می‌نویسد. دو آپلودی که هم‌زمان می‌رسند هر دو همان میزان مصرف را می‌خوانند، هر دو از بررسی عبور می‌کنند و هر دو ثبت می‌شوند. یک Test در پایان این آموزش پنج آپلود 3,000 بایتی را هم‌زمان در برابر سهمیهٔ 10,000 بایتی ارسال می‌کند: آن نسخه در هر بار اجرا هر پنج مورد را می‌پذیرفت.

Service زیر بررسی و کسر سهمیه را در یک دستور واحد انجام می‌دهد:

```typescript
@@filename(src/files/files.service)
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { StorageDisk, type StoredUpload } from '@nestjs/storage';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { files, users } from '../database/schema.js';
import type { ListFilesQuery } from './files.schemas.js';

// What the API returns: everything but the storage key.
const columns = {
  id: files.id,
  name: files.name,
  contentType: files.contentType,
  size: files.size,
  createdAt: files.createdAt,
};

@Injectable()
export class FilesService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    // The default disk: the only one, `files`.
    private readonly disk: StorageDisk,
  ) {}

  /** Records an upload that `uploadToDisk()` has already stored, if it fits in the owner's quota. */
  async create(ownerId: string, upload: StoredUpload) {
    try {
      return await this.db.transaction(async (tx) => {
        // Checks and takes the quota in one statement: two uploads can't both fit in the last free bytes.
        const [owner] = await tx
          .update(users)
          .set({ storageUsed: sql`${users.storageUsed} + ${upload.size}` })
          .where(and(eq(users.id, ownerId), sql`${users.storageUsed} + ${upload.size} <= ${users.storageQuota}`))
          .returning({ id: users.id });
        if (!owner) {
          throw new ConflictException('Storage quota exceeded');
        }
        const [file] = await tx
          .insert(files)
          .values({
            ownerId,
            key: upload.key,
            name: displayName(upload.originalname),
            // Detected from the bytes: `upload.mimetype` is only what the client claimed.
            contentType: upload.contentType,
            size: upload.size,
          })
          .returning(columns);
        return file;
      });
    } catch (error) {
      // The bytes are stored already: don't leave them behind for a file that doesn't exist.
      await this.disk.delete(upload.key);
      throw error;
    }
  }

  findAll(ownerId: string, { limit, offset }: ListFilesQuery) {
    return this.db
      .select(columns)
      .from(files)
      .where(eq(files.ownerId, ownerId))
      .orderBy(desc(files.createdAt), desc(files.id))
      .limit(limit)
      .offset(offset);
  }

  async findOne(ownerId: string, id: string) {
    const [file] = await this.db.select(columns).from(files).where(this.owned(ownerId, id));
    return file ?? notFound();
  }

  async usage(ownerId: string) {
    const [usage] = await this.db
      .select({ used: users.storageUsed, quota: users.storageQuota })
      .from(users)
      .where(eq(users.id, ownerId));
    return usage;
  }

  // content(), link() and remove() follow in the next sections.

  private owned(ownerId: string, id: string) {
    return and(eq(files.id, id), eq(files.ownerId, ownerId));
  }
}

function notFound(): never {
  throw new NotFoundException('File not found');
}

/** The client's file name, without control characters, at most 255 characters. */
function displayName(originalname: string): string {
  const name = originalname.replace(/[\x00-\x1f\x7f]/g, '').trim();
  return name.slice(0, 255) || 'file';
}
```

- **دستور `UPDATE` اندازهٔ فایل را تنها جایی اضافه می‌کند که مجموع در محدودهٔ سهمیه باقی بماند.** PostgreSQL هنگام به‌روزرسانی، ردیف کاربر را قفل می‌کند؛ بنابراین `UPDATE` مربوط به آپلود دوم منتظر پایان Transaction اول می‌ماند و سپس میزان مصرف ثبت‌شده توسط آن را می‌بیند. وقتی فایل جا نمی‌شود، دستور هیچ ردیفی را تغییر نمی‌دهد و چیزی برنمی‌گرداند و Service خطا پرتاب می‌کند.
- **ردیف فایل و میزان مصرف با هم تغییر می‌کنند.** درج در همان [Transaction](/data/drizzle#drizzle-transactions) و از طریق `tx` اجرا می‌شود، بنابراین اگر درج با خطا مواجه شود، سهمیه برگردانده می‌شود.
- **بایت‌های یک آپلود ردشده حذف می‌شوند.** `uploadToDisk()` پیش از اجرای Handler آن‌ها را ذخیره کرده است. هر خطایی پس از آن رخ دهد، چه به‌دلیل کمبود سهمیه و چه به‌دلیل خطای پایگاه‌داده، بلوک `catch` آن‌ها را حذف می‌کند تا یک آپلود ردشده فضایی را اشغال نکند که در هیچ سهمیه‌ای شمرده نمی‌شود.
- **پاسخ سهمیه 409 است، نه 413.** کد `413` به Client می‌گوید که این فایل در هر شرایطی برای پذیرفته شدن بیش از حد بزرگ است. کد `409 Conflict` به آن می‌گوید که Request درست است اما وضعیت حساب آن را رد می‌کند: چند فایل را حذف کنید تا همان آپلود موفق شود.
- **اندازه و نوع از خود آپلود می‌آیند**، همان‌گونه که ذخیره شده است: `upload.size` تعداد بایت‌های نوشته‌شده و `upload.contentType` نوع تشخیص‌داده‌شده است.

فهرست فایل‌ها مانند یادداشت‌ها در آموزش JWT یک اندازهٔ صفحه و یک Offset دریافت می‌کند:

```typescript
@@filename(src/files/files.schemas)
import { z } from 'zod';

export const listFilesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListFilesQuery = z.infer<typeof listFilesQuerySchema>;
```

اگر Client میزان مصرف را بداند، می‌تواند پیش از رد شدن آپلود هشدار دهد:

```typescript
@@filename(src/files/storage-usage.controller)
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { FilesService } from './files.service.js';

@Controller('me/storage')
export class StorageUsageController {
  constructor(private readonly filesService: FilesService) {}

  // Bytes used and allowed, so a client can warn before an upload is refused.
  @Get()
  usage(@CurrentUser('id') userId: string) {
    return this.filesService.usage(userId);
  }
}
```

#### دانلود فایل‌ها

دانلودها از طریق Service انجام می‌شوند که فایل را با شناسه و مالکش پیدا می‌کند؛ بنابراین اگر فایل متعلق به شخص دیگری باشد، API همان پاسخ 404 را برمی‌گرداند که برای فایل ناموجود می‌دهد. دو راه برای تحویل فایل وجود دارد:

```typescript
@@filename(src/files/files.service)
import type { NodeRequest, NodeResponse } from '@nestjs/platform-node';
import { serveFile, StorageDisk, type StoredUpload } from '@nestjs/storage';
// ...

  /** Streams the file as the response, with its type, length and name. */
  async content(ownerId: string, id: string, req: NodeRequest, res: NodeResponse) {
    const { key, name } = await this.stored(ownerId, id);
    return serveFile(this.disk, key, { req, res, filename: name });
  }

  /** A link that downloads the file without a token, for the next five minutes. */
  async link(ownerId: string, id: string) {
    const { key, name } = await this.stored(ownerId, id);
    const url = await this.disk.signedUrl(key, { expiresIn: '5m', filename: name });
    return { url, expiresIn: 300 };
  }
  // ...

  private async stored(ownerId: string, id: string) {
    const [file] = await this.db
      .select({ key: files.key, name: files.name })
      .from(files)
      .where(this.owned(ownerId, id));
    return file ?? notFound();
  }
  // ...
}
```

- **`content()` فایل را از طریق API Stream می‌کند.** `serveFile()` یک `StreamableFile` از Stream روی Disk برمی‌گرداند، بنابراین کل فایل هرگز یکجا در حافظه قرار نمی‌گیرد. Headerهای Response عبارت‌اند از `Content-Type` (نوع تشخیص‌داده‌شده)، `Content-Length`، `Content-Disposition: attachment` با نام اصلی فایل، `ETag`، `Cache-Control: private` تا هیچ Cache مشترکی فایل یک کاربر را نگه ندارد، و `X-Content-Type-Options: nosniff` تا مرورگر هرگز نوع فایل را حدس نزند. این متد به Requestهای `Range` با کد `206` پاسخ می‌دهد که امکان ادامه دادن دانلود را فراهم می‌کند. برای جزئیات بخش [ذخیره‌سازی فایل](/application/file-storage#ذخیرهسازی-فایل) و برای خود `StreamableFile` بخش [Headerهای Response](/http/file-upload#headerهای-response) را ببینید.
- **`link()` یک Signed URL برمی‌گرداند** که تا پنج دقیقه می‌توان با آن فایل را بدون Token دانلود کرد. یک صفحهٔ وب می‌تواند آن را در یک لینک یا تگ `<img>` قرار دهد که نمی‌تواند Header `Authorization` ارسال کند، و با S3 دانلود اصلاً از API عبور نمی‌کند. هر کسی که لینک را در اختیار داشته باشد تا زمان انقضا می‌تواند از آن استفاده کند. چون نمی‌توان لینک را لغو کرد، عمر آن را کوتاه نگه دارید. مالکیت فایل هنگام صدور لینک بررسی می‌شود و هنگام استفاده از لینک نیازی به بررسی دوبارهٔ مالکیت نیست.
- **نام اصلی را Client می‌فرستد** و همان‌گونه که رسیده، بدون نویسه‌های کنترلی، ذخیره می‌شود. این نام فقط به‌عنوان نام دانلود برگردانده می‌شود: `serveFile()` آن را همراه با یک جایگزین ASCII و `filename*` برای نمایش کامل نام در `Content-Disposition` قرار می‌دهد.

با S3، لینک‌های امضاشده به Bucket اشاره می‌کنند و خود Bucket آن‌ها را اعتبارسنجی می‌کند. با Disk محلی، این لینک‌ها به برنامه اشاره می‌کنند و برنامه به یک Route نیاز دارد که آن‌ها را اعتبارسنجی کند و فایل را تحویل دهد:

```typescript
@@filename(src/files/downloads.controller)
import { Controller, Get, Req, Res } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import type { NodeRequest, NodeResponse } from '@nestjs/platform-node';
import { serveSignedUrl, StorageDisk } from '@nestjs/storage';
import { ApiSecurity } from '@nestjs/swagger';

/**
 * Serves the local disk's signed links. They carry their own permission, so the route is
 * public. With S3, the links point at the bucket, and this route answers 404.
 */
@Public()
@ApiSecurity({})
@Controller('downloads')
export class DownloadsController {
  constructor(private readonly disk: StorageDisk) {}

  @Get()
  download(@Req() req: NodeRequest, @Res({ passthrough: true }) res: NodeResponse) {
    return serveSignedUrl(this.disk, { req, res });
  }
}
```

این Route با `@Public()` علامت‌گذاری شده است: در غیر این صورت Authentication Guard درخواست Token می‌کرد، در حالی که امضای لینک همان مجوز دسترسی است. `serveSignedUrl()` امضا و زمان انقضا را بررسی می‌کند و برای لینکی که تغییر کرده یا منقضی شده باشد پاسخ `403` می‌دهد.

```typescript
@@filename(src/files/files.module)
import { Module } from '@nestjs/common';
import { DownloadsController } from './downloads.controller.js';
import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';
import { StorageUsageController } from './storage-usage.controller.js';

@Module({
  controllers: [FilesController, StorageUsageController, DownloadsController],
  providers: [FilesService],
})
export class FilesModule {}
```

#### حذف فایل‌ها

یک فایل از یک ردیف و مقداری بایت تشکیل شده که در دو سیستم جداگانه قرار دارند و نمی‌توانند یک Transaction مشترک داشته باشند. یکی از آن‌ها اول حذف می‌شود و هر کدام که باشد، از کار افتادن برنامه بین این دو مرحله چیزی را باقی می‌گذارد:

- **ابتدا بایت‌ها، سپس ردیف:** از کار افتادن برنامه ردیفی باقی می‌گذارد که بایت‌هایش از بین رفته‌اند. کاربر فایل را در فهرست خود می‌بیند و دانلود آن با خطا مواجه می‌شود.
- **ابتدا ردیف، سپس بایت‌ها:** از کار افتادن برنامه بایت‌هایی باقی می‌گذارد که هیچ ردیفی به آن‌ها اشاره نمی‌کند، یعنی یک فایل **Orphan**. کاربر هیچ مشکلی نمی‌بیند؛ هزینهٔ آن فقط فضای ذخیره‌سازی است.

بنابراین ابتدا ردیف حذف می‌شود:

```typescript
@@filename(src/files/files.service)
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
// ...

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  // ...

  async remove(ownerId: string, id: string): Promise<void> {
    // The row first, and the quota with it, in one transaction.
    const { key } = await this.db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(files)
        .where(this.owned(ownerId, id))
        .returning({ key: files.key, size: files.size });
      if (!deleted) {
        notFound();
      }
      await tx
        .update(users)
        .set({ storageUsed: sql`${users.storageUsed} - ${deleted.size}` })
        .where(eq(users.id, ownerId));
      return deleted;
    });
    // Then the bytes. If this fails, they're an orphan, which the cleanup job removes;
    // the file is gone for the user either way.
    try {
      await this.disk.delete(key);
    } catch (error) {
      this.logger.warn(`Could not delete ${key}: ${String(error)}`);
    }
  }
  // ...
}
```

ردیف و میزان مصرف در یک Transaction تغییر می‌کنند و پس از Commit شدن آن، بایت‌ها حذف می‌شوند. دو Request از نوع `DELETE` برای یک فایل واحد فضای آن را دو بار آزاد نمی‌کنند: دستور `DELETE` مربوط به Request دوم منتظر می‌ماند تا Transaction اول قفل ردیف را آزاد کند. سپس ردیفی پیدا نمی‌کند و در نتیجه API پاسخ 404 می‌دهد. اگر حذف بایت‌ها با خطا مواجه شود، Request همچنان موفق است، زیرا فایل برای کاربر حذف شده است و بایت‌ها به فایل Orphan تبدیل می‌شوند.

فایل‌های Orphan به سه دلیل به وجود می‌آیند: فرایندی که بین ذخیره کردن یک آپلود و ثبت آن متوقف می‌شود، حذف ناموفق بایت‌ها، و کاربری که حسابش حذف شده و `ON DELETE CASCADE` مربوط به Foreign Key ردیف‌های او را پاک می‌کند اما نمی‌تواند بایت‌هایش را حذف کند. یک Job پاک‌سازی، آن‌ها را حذف می‌کند. روزی یک بار، فهرست Disk را با `listAll()` می‌گیرد که `key` و `lastModified` هر فایل را برمی‌گرداند، کلیدها را به‌صورت دسته‌ای در جدول `files` جست‌وجو می‌کند و فایل‌هایی را که ردیفی ندارند و بیش از یک ساعت از عمرشان گذشته حذف می‌کند. این شرط سنی مانع از حذف آپلودهایی می‌شود که ذخیره شده‌اند اما هنوز ثبت نشده‌اند. این کار را با [`@nestjs/schedule`](/application/task-scheduling) و در هر زمان فقط روی یک Instance با [`@nestjs/locks`](/reliability/locks#run-each-job-on-one-instance) اجرا کنید. وقتی کاربری حسابش را حذف می‌کند، کلیدها با شناسهٔ او شروع می‌شوند؛ بنابراین `listAll()` با آن `prefix` فایل‌های او را بلافاصله پیدا می‌کند.

#### استفاده از S3 در Production

در محیط Production، Disk یک Bucket است. فقط تنظیمات محیطی تغییر می‌کنند: همهٔ Serviceها، Controllerها و لینک‌های امضاشده همچنان کار می‌کنند. `S3Disk` اعتبارنامه‌های خود را از متغیرهای استاندارد `AWS_ACCESS_KEY_ID` و `AWS_SECRET_ACCESS_KEY` می‌خواند. برای AWS S3:

```bash
STORAGE_DRIVER=s3
S3_BUCKET=files-api-production
S3_REGION=eu-central-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```

برای یک فضای ذخیره‌سازی سازگار با S3، متغیر `S3_ENDPOINT` را اضافه کنید: مقدار `https://<account id>.r2.cloudflarestorage.com` همراه با `S3_REGION=auto` برای Cloudflare R2، یا آدرس Server مربوط به MinIO همراه با `S3_FORCE_PATH_STYLE=true`. نبود یک تنظیم، برنامه را هنگام راه‌اندازی متوقف می‌کند، پیش از آنکه هیچ آپلودی را بپذیرد:

```bash
$ STORAGE_DRIVER=s3 npm run start
ERROR [ExceptionHandler] Error: Config validation error: S3_BUCKET: Required when STORAGE_DRIVER is s3
$ STORAGE_DRIVER=s3 S3_BUCKET=files-api-production npm run start
ERROR [ExceptionHandler] TypeError: S3Disk needs credentials: pass `credentials: { accessKeyId, secretAccessKey }` (or a function returning them), or set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY
```

با S3 Disk، مسیر `GET /files/:id/link` یک Presigned URL به سمت Bucket برمی‌گرداند که پس از 300 ثانیه منقضی می‌شود و نام دانلود را در خود دارد، و Route `/downloads` برنامه پاسخ 404 می‌دهد (اینجا برای یک فضای ذخیره‌سازی در `localhost:9000`، Bucket `files-dev` و به شکل path-style):

```json
{"url":"http://localhost:9000/files-dev/d4614e84-dc0c-4539-a0af-3c7131b2a11a/dae1b7a8-0e79-429e-9c69-e572cdf20174.png?response-content-disposition=attachment%3B%20filename%3D%22avatar2.png%22&X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=...&X-Amz-Date=20261119T224101Z&X-Amz-Expires=300&X-Amz-SignedHeaders=host&X-Amz-Signature=0323f9039100...","expiresIn":300}
```

وقتی Bucket در دسترس نباشد، آپلود با خطای 500 شکست می‌خورد و چیزی ثبت نمی‌شود.

آپلودها همان‌طور که به پوشه Stream می‌شوند، به S3 نیز Stream می‌شوند: فایلی تا 8 MiB در یک Request ارسال می‌شود و فایل بزرگ‌تر، یا یک Stream با طول نامشخص در ابتدا، به‌صورت Multipart Upload ارسال می‌شود که در صورت بروز هر خطایی لغو می‌شود، بنابراین یک آپلود ناموفق هرگز به فایل تبدیل نمی‌شود. `S3Disk` با S3 از طریق `fetch` و با Signature Version 4 از `node:crypto` ارتباط برقرار می‌کند، بنابراین نیازی به نصب هیچ AWS SDK نیست. برای Retryها، Timeoutها و سایر سرویس‌ها بخش [استفاده از S3 یا R2 در Production](/application/file-storage#استفاده-از-s3-یا-r2-در-production) را ببینید.

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start
```

ثبت‌نام کنید و Access Token را نگه دارید (Tokenها و مقادیر طولانی اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

یک تصویر را از پوشه‌ای شامل `avatar.png` (و یک نسخهٔ دوم به نام `avatar2.png`)، یک PDF کوچک با نام `Rechnung März "Q1".pdf`، یک فایل `notes.txt` و یک فایل 11 MiB با نام `video.png` آپلود کنید. فایل متنی که به‌عنوان تصویر اعلام شده رد می‌شود و فایل بزرگ‌تر از 10 MiB نیز همین‌طور، و هیچ‌یک ذخیره نمی‌شوند:

```bash
$ curl localhost:3000/files -H "$ADA" -F file=@avatar.png
{"id":"e48f0fb4-2033-43e3-82d7-0070d56aac80","name":"avatar.png","contentType":"image/png","size":80,"createdAt":"2026-11-19T22:32:19.415Z"}
$ curl localhost:3000/files -H "$ADA" -F 'file=@notes.txt;type=image/png'
{"message":"File type not allowed. Allowed types: image/jpeg, image/png, image/webp, image/gif, application/pdf","error":"Unsupported Media Type","statusCode":415}
$ curl localhost:3000/files -H "$ADA" -F file=@video.png
{"message":"File too large","error":"Payload Too Large","statusCode":413}
```

یک PDF با نامی که ASCII ساده نیست آپلود کنید و فهرست فایل‌ها را به ترتیب از جدیدترین به قدیمی‌ترین بگیرید:

```bash
$ curl localhost:3000/files -H "$ADA" -F 'file=@Rechnung März "Q1".pdf'
{"id":"c45d329d-3130-47b6-bf1e-07b5a5d4cb50","name":"Rechnung März \"Q1\".pdf","contentType":"application/pdf","size":30,"createdAt":"2026-11-19T22:32:19.517Z"}
$ curl localhost:3000/files -H "$ADA"
[{"id":"c45d329d-3130-47b6-bf1e-07b5a5d4cb50","name":"Rechnung März \"Q1\".pdf",...},{"id":"e48f0fb4-2033-43e3-82d7-0070d56aac80","name":"avatar.png",...}]
```

تصویر را از طریق API دانلود کنید و به Headerها نگاه کنید. برای نام فایل PDF یک جایگزین ASCII در نظر گرفته می‌شود و نام دقیق فایل در `filename*` می‌آید. یک Range Request پاسخ `206` دریافت می‌کند:

```bash
$ curl -sD - -o avatar-copy.png localhost:3000/files/e48f0fb4-2033-43e3-82d7-0070d56aac80/content -H "$ADA" | grep -iE '^(HTTP|content-|cache-control|x-content|etag)'
HTTP/1.1 200 OK
X-Content-Type-Options: nosniff
ETag: "50-660a8b34ff823"
Cache-Control: private
Content-Type: image/png
Content-Disposition: attachment; filename="avatar.png"
Content-Length: 80
$ curl -sD - -o /dev/null localhost:3000/files/c45d329d-3130-47b6-bf1e-07b5a5d4cb50/content -H "$ADA" | grep -i content-disposition
Content-Disposition: attachment; filename="Rechnung M_rz _Q1_.pdf"; filename*=UTF-8''Rechnung%20M%C3%A4rz%20%22Q1%22.pdf
$ curl -s -o /dev/null -w '%{http_code}\n' -r 0-7 localhost:3000/files/e48f0fb4-2033-43e3-82d7-0070d56aac80/content -H "$ADA"
206
```

یک لینک امضاشده بگیرید و فایل را بدون Token با آن دانلود کنید. یک لینک دست‌کاری‌شده رد می‌شود:

```bash
$ curl localhost:3000/files/e48f0fb4-2033-43e3-82d7-0070d56aac80/link -H "$ADA"
{"url":"http://localhost:3000/downloads?key=d4614e84-dc0c-4539-a0af-3c7131b2a11a%2F8758a3d5-f18a-4cc2-a65c-970825c0de30.png&expires=1795127846&disposition=attachment%3B+filename%3D%22avatar.png%22&signature=PgRNmG5AH1hf...","expiresIn":300}
$ LINK="http://localhost:3000/downloads?key=...&signature=PgRNmG5AH1hf..."
$ curl -sD - -o /dev/null "$LINK" | grep -iE '^(HTTP|content-)'
HTTP/1.1 200 OK
Content-Type: image/png
Content-Disposition: attachment; filename="avatar.png"
Content-Length: 80
$ curl "${LINK/avatar/secret}"
{"message":"Invalid signed URL","error":"Forbidden","statusCode":403}
```

کاربر دومی که ثبت‌نام می‌کند و Token او در `BOB` قرار دارد، برای فایل Ada پاسخ 404 می‌گیرد، چه خود فایل را بخواهد، چه محتوای آن را و چه لینکی برای آن:

```bash
$ curl localhost:3000/files/e48f0fb4-2033-43e3-82d7-0070d56aac80/link -H "$BOB"
{"message":"File not found","error":"Not Found","statusCode":404}
```

به Ada سهمیه‌ای برابر 200 بایت بدهید و آن را پر کنید. حذف یک فایل فضای آن را برمی‌گرداند، اما نه به اندازهٔ 80 بایت دیگر:

```bash
$ docker exec files-db psql -U postgres -d files -c "UPDATE users SET storage_quota = 200 WHERE email = 'ada@example.com'"
$ curl localhost:3000/files -H "$ADA" -F file=@avatar2.png
{"id":"19b1b81b-7513-4dd2-b116-c1f556deb190","name":"avatar2.png","contentType":"image/png","size":80,"createdAt":"2026-11-19T22:32:36.780Z"}
$ curl localhost:3000/me/storage -H "$ADA"
{"used":190,"quota":200}
$ curl -i -X DELETE localhost:3000/files/c45d329d-3130-47b6-bf1e-07b5a5d4cb50 -H "$ADA"
HTTP/1.1 204 No Content
$ curl localhost:3000/me/storage -H "$ADA"
{"used":160,"quota":200}
$ curl localhost:3000/files -H "$ADA" -F file=@avatar2.png
{"message":"Storage quota exceeded","error":"Conflict","statusCode":409}
```

فایل‌ها در `storage/` قرار دارند، یک پوشه برای هر کاربر، زیر کلیدهایی که Server انتخاب کرده است. آپلودهای ردشده هیچ اثری باقی نگذاشته‌اند:

```bash
$ find storage -type f
storage/d4614e84-dc0c-4539-a0af-3c7131b2a11a/dae1b7a8-0e79-429e-9c69-e572cdf20174.png
storage/d4614e84-dc0c-4539-a0af-3c7131b2a11a/8758a3d5-f18a-4cc2-a65c-970825c0de30.png
```

#### Test کردن

تضمین‌هایی که اینجا اهمیت دارند مربوط به هم‌زمانی هستند و یک پایگاه‌دادهٔ درون‌فرایندی مانند PGlite تنها یک اتصال دارد که در آن Requestها هرگز واقعاً با هم رقابت نمی‌کنند. بنابراین Testها روی یک Server واقعی PostgreSQL و از طریق یک Connection Pool اجرا می‌شوند، همانند [آموزش فروشگاه اینترنتی](/tutorials/ecommerce-backend#test-it). فایل‌ها به یک `InMemoryDisk` می‌روند که مانند سایر Diskها رفتار می‌کند و به Test اجازه می‌دهد با `keys()` ببیند چه چیزهایی ذخیره شده است. با Override کردن `STORAGE_MODULE_OPTIONS`، مقدار دلخواهتان را جایگزین خروجی Factory می‌کنید (بخش [Test کردن](/application/file-storage#testing) را ببینید). پیکربندی همچنان به یک کلید امضا نیاز دارد، بنابراین یکی به محیط Test اضافه کنید:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    env: {
      DATABASE_URL: 'postgres://unused-in-tests',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
      STORAGE_SIGNING_KEY: 'test-only-signing-key-0123456789abcdef',
    },
  },
});
```

`app.inject()` بدنهٔ Request را همان‌گونه که داده شده ارسال می‌کند، بنابراین Test بدنه‌های Multipart خود را با `FormData` مربوط به پلتفرم و از طریق یک `Request` می‌سازد که آن را کدگذاری می‌کند و Boundary را انتخاب می‌کند:

```typescript
@@filename(test/files.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { InMemoryDisk, STORAGE_MODULE_OPTIONS } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { files, users } from '../src/database/schema.js';

// A real PostgreSQL with a pool, so concurrent uploads really race.
const url = process.env.TEST_DATABASE_URL;

/** A file that starts like a PNG, padded to `size` bytes. */
const png = (size: number) =>
  Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), Buffer.alloc(size - 16)]);

/** A multipart/form-data body, built by the platform's FormData. */
async function form(content: Buffer, filename: string, type = 'application/octet-stream') {
  const body = new FormData();
  body.append('file', new Blob([content], { type }), filename);
  const req = new Request('http://localhost/', { method: 'POST', body });
  return {
    payload: Buffer.from(await req.arrayBuffer()),
    headers: { 'content-type': req.headers.get('content-type')! },
  };
}

describe.skipIf(!url)('Files API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  const disk = new InMemoryDisk({
    signedUrls: { baseUrl: 'http://localhost:3000/downloads', keys: ['test-only-signing-key-0123456789abcdef'] },
  });
  let app: NestNodeApplication;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, refresh_tokens CASCADE`);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      // The files go to memory: the test checks what the disk holds with keys().
      .overrideProvider(STORAGE_MODULE_OPTIONS)
      .useValue({ disks: { files: disk } })
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  afterAll(() => app.close()); // closes the pool too
  beforeEach(() => disk.clear());

  let clients = 0;

  /** Signs a user up, and returns the headers that authenticate as them. */
  async function signUp(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      // Sign-up is rate-limited per IP address: each user gets an address of their own.
      remoteAddress: `10.0.0.${++clients}`,
    });
    return { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
  }

  async function upload(headers: Record<string, string>, content: Buffer, filename: string, type?: string) {
    const body = await form(content, filename, type);
    return app.inject({ method: 'POST', url: '/files', headers: { ...headers, ...body.headers }, payload: body.payload });
  }

  it('uploads a file and streams it back with its type and name', async () => {
    const ada = await signUp('ada@example.com');
    const content = png(2048);

    const created = await upload(ada, content, 'avatar.png', 'image/png');
    expect(created.statusCode).toBe(201);
    const file = created.json<{ id: string }>();
    expect(file).toMatchObject({ name: 'avatar.png', contentType: 'image/png', size: 2048 });

    const download = await app.inject({ method: 'GET', url: `/files/${file.id}/content`, headers: ada });
    expect(download.statusCode).toBe(200);
    expect(download.headers['content-type']).toBe('image/png');
    expect(download.headers['content-disposition']).toBe('attachment; filename="avatar.png"');
    expect(download.rawPayload).toEqual(content);
  });

  it('refuses a file of the wrong type, or too large, and stores nothing', async () => {
    const ada = await signUp('ada-refused@example.com');

    // A text file that claims to be an image: the bytes decide.
    const text = await upload(ada, Buffer.from('<script>alert(1)</script>'), 'cat.png', 'image/png');
    expect(text.statusCode).toBe(415);
    const big = await upload(ada, png(10 * 1024 * 1024 + 1), 'big.png', 'image/png');
    expect(big.statusCode).toBe(413);

    expect(disk.keys()).toEqual([]);
    const usage = await app.inject({ method: 'GET', url: '/me/storage', headers: ada });
    expect(usage.json()).toMatchObject({ used: 0 });
  });

  it('never lets concurrent uploads exceed the quota', async () => {
    const ada = await signUp('ada-quota@example.com');
    await db.update(users).set({ storageQuota: 10_000 }).where(eq(users.email, 'ada-quota@example.com'));

    // Five uploads of 3,000 bytes at once, against 10,000 bytes of quota: three fit.
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => upload(ada, png(3_000), `${i}.png`)));

    expect(results.map((res) => res.statusCode).sort()).toEqual([201, 201, 201, 409, 409]);
    const usage = await app.inject({ method: 'GET', url: '/me/storage', headers: ada });
    expect(usage.json()).toEqual({ used: 9_000, quota: 10_000 });
    // The refused uploads' bytes were deleted again.
    expect(disk.keys()).toHaveLength(3);
  });

  it("answers 404 for someone else's file", async () => {
    const ada = await signUp('ada-owner@example.com');
    const bob = await signUp('bob@example.com');
    const { id } = (await upload(ada, png(100), 'avatar.png')).json<{ id: string }>();

    for (const path of [`/files/${id}`, `/files/${id}/content`, `/files/${id}/link`]) {
      expect((await app.inject({ method: 'GET', url: path, headers: bob })).statusCode).toBe(404);
    }
    expect((await app.inject({ method: 'DELETE', url: `/files/${id}`, headers: bob })).statusCode).toBe(404);
    expect(disk.keys()).toHaveLength(1);
  });

  it('downloads through a signed link, which works without a token', async () => {
    const ada = await signUp('ada-link@example.com');
    const { id } = (await upload(ada, png(100), 'avatar.png')).json<{ id: string }>();

    const { url: link } = (await app.inject({ method: 'GET', url: `/files/${id}/link`, headers: ada })).json<{ url: string }>();
    const { pathname, search } = new URL(link);
    const download = await app.inject({ method: 'GET', url: pathname + search });
    expect(download.statusCode).toBe(200);
    expect(download.rawPayload).toEqual(png(100));

    const tampered = await app.inject({ method: 'GET', url: pathname + search.replace('avatar', 'secret') });
    expect(tampered.statusCode).toBe(403);
  });

  it('deletes the row, then the bytes, once even when asked twice at once', async () => {
    const ada = await signUp('ada-delete@example.com');
    const { id } = (await upload(ada, png(500), 'avatar.png')).json<{ id: string }>();

    const results = await Promise.all([1, 2].map(() => app.inject({ method: 'DELETE', url: `/files/${id}`, headers: ada })));

    expect(results.map((res) => res.statusCode).sort()).toEqual([204, 404]);
    const usage = await app.inject({ method: 'GET', url: '/me/storage', headers: ada });
    expect(usage.json()).toMatchObject({ used: 0 });
    expect(disk.keys()).toEqual([]);
    expect(await db.select().from(files).where(eq(files.id, id))).toEqual([]);
  });
});
```

یک پایگاه‌داده برای Testها بسازید، زیرا آن‌ها جدول‌ها را خالی می‌کنند، و هر دو فایل Test را یکی پس از دیگری اجرا کنید:

```bash
$ docker exec files-db psql -U postgres -c "CREATE DATABASE files_test"
$ TEST_DATABASE_URL=postgres://postgres:files@localhost:5432/files_test npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  11 passed (11)
```

فایل دوم همان [Test مربوط به Refresh Token Store](/tutorials/rest-api-jwt-authentication#test-it) از آموزش JWT بدون تغییر است. هر دو فایل جدول‌های یک پایگاه‌دادهٔ واحد را خالی می‌کنند، ازاین‌رو گزینهٔ `--no-file-parallelism` لازم است.

دستور `UPDATE` سهمیه در `create()` را با یک خواندن، یک بررسی در JavaScript و یک نوشتن جایگزین کنید؛ خواهید دید Test «never lets concurrent uploads exceed the quota» شکست می‌خورد: هر پنج آپلود پاسخ 201 می‌گیرند.

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا هم صدق می‌کند. به‌طور خاص برای فایل‌ها:

- **مقدار `STORAGE_DRIVER` را روی `s3` تنظیم کنید.** فایل‌های روی Disk یک Container در Deploy بعدی از بین می‌روند و سایر Instanceها نمی‌توانند آن‌ها را بخوانند. Storage Module هنگام راه‌اندازی، وقتی با `NODE_ENV=production` به یک Disk محلی برمی‌خورد، یک هشدار Log می‌کند.
- **Bucket را خصوصی نگه دارید.** هر دانلود از طریق API یا یک لینک امضاشده انجام می‌شود، بنابراین Bucket اصلاً نیازی به دسترسی عمومی ندارد. به برنامه مجوزهای `s3:GetObject`، `s3:PutObject`، `s3:DeleteObject` و `s3:ListBucket` را روی آن بدهید و نه چیز دیگری. بدون `s3:ListBucket`، S3 به Request برای یک فایل ناموجود به‌جای `404` پاسخ `403` می‌دهد.
- **Multipart Uploadهای ناتمام را لغو کنید.** یک Lifecycle Rule روی Bucket برای لغو آن‌ها پس از یک روز، بخش‌هایی را که یک آپلود متوقف‌شده باقی گذاشته حذف می‌کند. Job پاک‌سازی، فایل‌های Orphan کامل را حذف می‌کند.
- **Request Timeout را برای فایل‌های بزرگ افزایش دهید.** Node Adapter مقدار پیش‌فرض `requestTimeout` در Node یعنی 300 ثانیه را حفظ می‌کند (بخش [Timeoutهای Server](/http/performance#timeoutهای-server) را ببینید): یک آپلود 10 MiB روی اتصال موبایل کند در این بازه تکمیل می‌شود، اما یک فایل 1 GB ممکن است تکمیل نشود. یک Proxy پیش از API معمولاً خودش نیز محدودیت اندازهٔ بدنه دارد.
- **هرگز فایل‌های آپلودشده را از Origin خود API به‌صورت Inline ارائه نکنید.** `serveFile()` مقدار `attachment` را می‌فرستد مگر اینکه `inline` بخواهید، و آن هم فقط برای نوع‌هایی که نمی‌توانند Script اجرا کنند، همراه با `nosniff`. همین رویه را حفظ کنید: یک فایل HTML یا SVG آپلودشده که به‌صورت Inline نمایش داده شود، با Cookieهای سایت شما اجرا می‌شود.
- **عمر لینک‌ها را کوتاه نگه دارید.** پنج دقیقه برای لینکی که یک صفحه بلافاصله از آن استفاده می‌کند کاملاً کافی است. برای Disk محلی در محیط توسعه و CI، کلید امضا را در یک Secret نگه دارید و با قرار دادن کلید جدید در ابتدای `keys` آن را Rotate کنید.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) فراخوانی‌های خروجی `fetch` را به‌صورت Span و تودرتو زیر متد فراخوانی‌کننده، در کنار دستورهای SQL ثبت می‌کند (بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید). `S3Disk` از `fetch` استفاده می‌کند، بنابراین یک آپلود کند نشان می‌دهد که منتظر S3 بوده یا منتظر PostgreSQL.

[چک‌لیست فصل ذخیره‌سازی فایل](/application/file-storage#production-checklist) فایل‌های عمومی پشت CDN، رمزنگاری با کلید KMS اختصاصی شما و CORS برای آپلود از مرورگر را پوشش می‌دهد.

#### گام‌های بعدی

- به Clientها اجازه دهید فایل‌های بزرگ را با یک Signed Upload URL مستقیماً در Bucket آپلود کنند و سپس آن‌ها را ثبت کنند: [آپلود مستقیم به فضای ذخیره‌سازی از اپلیکیشن موبایل](/application/file-storage#آپلود-مستقیم-به-فضای-ذخیرهسازی-از-اپلیکیشن-موبایل).
- فایل‌های CSV و سایر قالب‌های بدون Signature را بپذیرید: [پذیرش CSV و سایر قالب‌های متنی](/application/file-storage#accept-csv-and-other-text-formats).
- پاک‌سازی فایل‌های Orphan را زمان‌بندی کنید و فقط روی یک Instance اجرا کنید: [زمان‌بندی وظایف](/application/task-scheduling) و [قفل‌های توزیع‌شده](/reliability/locks).
- فایل‌ها را میان کاربران به اشتراک بگذارید، با بررسی مجوز به ازای هر فایل: [Authorization](/security/authorization).
- آپلودهای کند را در محیط Production، Request به Request ببینید: [Observability](/observability/overview).
