### ساخت سامانهٔ رزرواسیون در Node.js بدون هم‌پوشانی رزروها

یک سامانهٔ رزرواسیون در Node.js با NestJS و PostgreSQL بسازید که هرگز برای یک منبع رزروهای هم‌پوشان ثبت نمی‌کند، همراه با بازه‌های آزاد، منطقه‌های زمانی و لغو رزرو.

این سامانه منابعی مانند اتاق‌های جلسه (با مدیریت کارکنان)، فهرستی از بازه‌های آزاد هر روز و رزروهایی را در بر می‌گیرد که کاربران ثبت و لغو می‌کنند؛ با این تضمین که هیچ دو رزروی برای یک منبع هرگز هم‌پوشانی نداشته باشند. این تضمین ناشی از کد برنامه‌ای نیست که پیش از Insert به دنبال تداخل می‌گردد (و دو Request هم‌زمان هر دو از آن عبور می‌کنند)؛ بلکه از خود PostgreSQL می‌آید: یک Exclusion Constraint دومین مورد از دو رزرو هم‌پوشان را فارغ از نحوهٔ رسیدن آن‌ها رد می‌کند و API آن رد شدن را به `409 Conflict` تبدیل می‌کند.

در پایان، این API کارهای زیر را انجام می‌دهد:

- اجازه دادن به همه برای مشاهدهٔ فهرست منابع و بازه‌های آزاد یک روز، و محدود کردن ایجاد و ویرایش منابع به کارکنان با [`@nestjs/authorization`](/security/authorization).
- پذیرش زمان‌ها به‌صورت رشته‌های ISO 8601 همراه با Offset، ذخیرهٔ آن‌ها به‌عنوان لحظه‌های زمانی در UTC و برگرداندن آن‌ها در UTC.
- رد کردن رزروی که با رزرو دیگری هم‌پوشانی دارد از طریق یک Exclusion Constraint در PostgreSQL (که فارغ از عملکرد برنامه برقرار است) و برگرداندن پاسخ 409.
- امکان لغو رزرو توسط کاربران تا 24 ساعت پیش از شروع آن با یک Update شرطی واحد.
- اثبات این نکته در یک Test روی PostgreSQL که وقتی ده کاربر برای رزرو یک بازه رقابت می‌کنند، دقیقاً یک رزرو ثبت می‌شود.

این آموزش از API ساخته‌شده در [ساخت یک REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که ورود کاربران را با Access Token و Refresh Token انجام می‌دهد، Requestها را با Zod اعتبارسنجی می‌کند و داده‌ها را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

Endpointها و بخشی که هرکدام را اضافه می‌کند به این شرح است:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/booking-system#شروع-از-jwt-api) |
| `GET /resources`, `GET /resources/:id`, `POST /resources`, `PATCH /resources/:id` | [مدیریت منابع توسط کارکنان](/tutorials/booking-system#مدیریت-منابع-توسط-کارکنان) |
| `POST /bookings`, `GET /bookings`, `GET /bookings/:id` | [ثبت رزرو بدون هم‌پوشانی](/tutorials/booking-system#ثبت-رزرو-بدون-همپوشانی) |
| `GET /resources/:id/availability` | [فهرست بازه‌های آزاد یک روز](/tutorials/booking-system#فهرست-بازههای-آزاد-یک-روز) |
| `POST /bookings/:id/cancel` | [لغو پیش از پایان مهلت مجاز](/tutorials/booking-system#لغو-پیش-از-پایان-مهلت-مجاز) |

> info **نکته** برنامهٔ نهایی به همراه Testها و یک Workflow برای CI در GitHub با نام [nestjs/example-booking-system](https://github.com/nestjs/example-booking-system) قرار دارد.

#### شروع از JWT API

پروژه را بسازید و هر آنچه را در این آموزش استفاده می‌شود نصب کنید. این‌ها همان پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/authorization` هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new booking-api --minimal
$ cd booking-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/authorization @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را بدون تغییر از [آموزش کامل JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/config.ts`، `src/main.ts`، `drizzle.config.ts` و `vitest.config.e2e.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

پوشهٔ `src/notes/` و پوشهٔ `drizzle/` آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از روی Schema خودش در بخش بعدی ساخته می‌شود. هر جا نام سامانهٔ یادداشت‌ها آمده است، آن را به سامانهٔ رزرواسیون تغییر دهید: مقدار `realm` در `JwtAuth` و عنوان سند OpenAPI در `main.ts`. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

در نهایت، یک پایگاه‌دادهٔ اختصاصی برای سامانهٔ رزرواسیون در نظر بگیرید و مانند آموزش JWT، آدرس آن و یک `JWT_SECRET` را در `.env` قرار دهید:

```bash
$ docker run -d --name booking-db -e POSTGRES_PASSWORD=booking -e POSTGRES_DB=booking -p 5432:5432 postgres:17
```

URL آن کنار کلید امضا در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:booking@localhost:5432/booking
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

کارکنان و افرادی که رزرو انجام می‌دهند از یک فرایند ورود مشترک استفاده می‌کنند، بنابراین اکنون هر کاربر یک نقش دارد:

```typescript
@@filename(src/users/user)
export type Role = 'customer' | 'staff';

export interface User {
  id: string;
  email: string;
  role: Role;
  createdAt: Date;
}
```

`UsersRepository` آن را همراه با سایر ستون‌ها برمی‌گرداند:

```typescript
@@filename(src/users/users.repository)
// ...
const columns = { id: users.id, email: users.email, role: users.role, createdAt: users.createdAt };
```

این نقش در Access Token قرار ندارد. `JwtAuth.validate()` کاربر را در هر Request بارگذاری می‌کند، بنابراین ارتقای یک کاربر به کارمند یا تنزل نقش او در Request بعدی‌اش اعمال می‌شود.

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول‌های کاربران و Refresh Tokenها همان جدول‌های آموزش JWT با افزودن ستون نقش هستند:

```typescript
@@filename(src/database/schema)
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';

// timestamptz: an instant, stored in UTC, whatever offset the client sent.
const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['customer', 'staff'] }).notNull().default('customer'),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const resources = pgTable(
  'resources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    // The IANA time zone of the opening hours, such as Europe/Warsaw.
    timeZone: text('time_zone').notNull(),
    // Local times of day, in `timeZone`.
    opensAt: time('opens_at').notNull(),
    closesAt: time('closes_at').notNull(),
    // The length of the slots that availability lists.
    slotMinutes: integer('slot_minutes').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [check('resources_opens_before_closes', sql`${table.opensAt} < ${table.closesAt}`)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // The booking is the half-open range [startsAt, endsAt).
    startsAt: at('starts_at').notNull(),
    endsAt: at('ends_at').notNull(),
    status: text('status', { enum: ['confirmed', 'cancelled'] }).notNull().default('confirmed'),
    createdAt: at('created_at').notNull().defaultNow(),
    cancelledAt: at('cancelled_at'),
  },
  (table) => [
    check('bookings_ends_after_starts', sql`${table.endsAt} > ${table.startsAt}`),
    index('bookings_user_id_starts_at_idx').on(table.userId, table.startsAt),
    // The exclusion constraint that prevents double bookings is in a custom migration.
  ],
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

export type Resource = typeof resources.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
```

- **زمان‌ها در ستون‌هایی از نوع `timestamptz` ذخیره می‌شوند.** با وجود نامش، `timestamp with time zone` منطقهٔ زمانی ذخیره نمی‌کند: زمان را با توجه به Offset ارسالی Client به UTC تبدیل و همان لحظه را ذخیره می‌کند. یک `timestamp` ساده مقدار `10:00` را بدون مشخص کردن منطقهٔ زمانی ذخیره می‌کند. دو Client در دو منطقهٔ زمانی متفاوت این مقدار را دو لحظهٔ متفاوت در نظر می‌گیرند.
- **هر رزرو بازهٔ نیمه‌باز از `startsAt` تا `endsAt` است**: شروع خود را شامل می‌شود و پایان خود را شامل نمی‌شود. یک رزرو از 10:00 تا 11:00 و یک رزرو از 11:00 تا 12:00 هم‌پوشانی ندارند، یعنی همان چیزی که به آن رزرو پشت سر هم می‌گویند.
- **هر منبع ساعت‌های کاری خود را به‌صورت زمان محلی همراه با منطقهٔ زمانی آن نگه می‌دارد.** اتاقی در ورشو در تمام سال ساعت 09:00 به وقت ورشو باز می‌شود، که در زمستان 08:00 UTC و در تابستان 07:00 UTC است. ذخیره کردن `08:00 UTC` در نیمی از سال اشتباه خواهد بود.
- **رزروهای لغوشده در جدول باقی می‌مانند**، همراه با یک وضعیت. تاریخچه حفظ می‌شود و Constraint بخش بعدی آن‌ها را نادیده می‌گیرد.
- **`ends_at` باید پس از `starts_at` باشد.** PostgreSQL بازه‌ای را که پایان آن پیش از شروعش باشد رد می‌کند و رزروی با طول صفر با هیچ چیز هم‌پوشانی ندارد.

Migration را تولید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=booking
$ npx drizzle-kit migrate
```

#### جلوگیری قطعی از هم‌پوشانی رزروها

اولین راهی که برای جلوگیری از هم‌پوشانی رزروها به ذهن می‌رسد، بررسی در Service است. برای آن منبع به دنبال رزرو تأییدشده‌ای بگردید که با رزرو جدید هم‌پوشانی داشته باشد و تنها در صورتی رزرو جدید را درج کنید که چنین موردی پیدا نشود. اگر دو Request برای یک بازه هم‌زمان برسند، هر دو بررسی را انجام می‌دهند، هیچ‌کدام تداخلی پیدا نمی‌کنند و هر دو رزرو را درج می‌کنند. یک Test در پایان این آموزش ده Request از این دست را روی PostgreSQL اجرا می‌کند: آن نسخه در هر یک از پنج اجرا، بین پنج تا ده رزرو برای همان یک بازه پذیرفت.

PostgreSQL خودش می‌تواند این قاعده را با یک **Exclusion Constraint** اعمال کند. یک Unique Constraint می‌گوید هیچ دو ردیفی مقادیر مساوی ندارند؛ یک Exclusion Constraint آن را به هر عملگری تعمیم می‌دهد: هیچ دو ردیفی از یک منبع نمی‌توانند بازه‌های زمانی هم‌پوشان داشته باشند. PostgreSQL آن را در هر Insert و Update، فارغ از کدی که آن‌ها را بفرستد (از جمله موارد هم‌زمان)، بررسی می‌کند و دستوری را که آن را نقض کند با خطا متوقف می‌کند.

زبان Schema در Drizzle فاقد Exclusion Constraint است، بنابراین `drizzle-kit generate` نمی‌تواند آن را تولید کند. آن را به‌صورت دستی در یک Migration سفارشی بنویسید. گزینهٔ `--custom` یک Migration خالی می‌سازد که به ترتیب کنار Migrationهای تولیدشده اجرا می‌شود:

```bash
$ npx drizzle-kit generate --custom --name=no_double_bookings
```

محتوای فایل جدید `drizzle/<timestamp>_no_double_bookings/migration.sql` را با متن زیر جایگزین کنید:

```sql
-- btree_gist lets a GiST index compare uuid columns with =.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
-- No two confirmed bookings of one resource may overlap. tstzrange() builds
-- half-open ranges, [starts_at, ends_at), so back-to-back bookings don't.
ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (resource_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
  WHERE (status = 'confirmed');
```

- **`resource_id WITH =, tstzrange(starts_at, ends_at) WITH &&`** به این معنا است: دو ردیف زمانی تداخل دارند که منابع آن‌ها برابر و بازه‌های زمانی آن‌ها هم‌پوشان (`&&`) باشند. رزروهای منابع مختلف هرگز تداخل ندارند.
- **`tstzrange(starts_at, ends_at)`** بازه را از روی دو ستون می‌سازد تا جدول و کد همچنان با Timestampهای ساده کار کنند. کران‌های پیش‌فرض آن `[)`، یعنی بازهٔ نیمه‌باز است: رزروهای پشت سر هم مجاز هستند.
- **`WHERE (status = 'confirmed')`** این Constraint را به رزروهای تأییدشده محدود می‌کند. رزرو لغوشده دیگر بازهٔ خود را اشغال نمی‌کند و رزرو جدید می‌تواند با آن هم‌پوشانی داشته باشد.
- **`btree_gist`** لازم است زیرا این Constraint توسط یک GiST Index اعمال می‌شود و GiST بدون آن نمی‌تواند مقادیر `uuid` را با `=` مقایسه کند. این Extension همراه PostgreSQL عرضه می‌شود. Index این Constraint برای Query یافتن بازه‌های آزاد که در یکی از بخش‌های بعدی می‌آید نیز به کار می‌رود.
- **Comment مربوط به `statement-breakpoint`** دو دستور را از هم جدا می‌کند، دقیقاً مانند Migrationهایی که `drizzle-kit` تولید می‌کند.

آن را اعمال کنید. `drizzle-kit` Migrationهای سفارشی را نمی‌خواند، بنابراین از این Constraint بی‌خبر است و Migration جدیدی برای حذف آن تولید نخواهد کرد:

```bash
$ npx drizzle-kit migrate
$ npx drizzle-kit generate
No schema changes, nothing to migrate
```

#### مدیریت منابع توسط کارکنان

[`@nestjs/authorization`](/security/authorization) دسترسی‌ها را به‌صورت **Policyها** بیان می‌کند؛ کلاس‌هایی که متد‌های آن‌ها به پرسش «آیا این کاربر مجاز به انجام این کار است؟» پاسخ می‌دهند. Module آن را درست پس از `AuthenticationModule` ثبت کنید: هر دو یک Global Guard ثبت می‌کنند و Guard مربوط به Authorization به کاربری نیاز دارد که Authentication آن را مشخص می‌کند. با Feature Moduleهای سامانهٔ رزرواسیون، Root Module به این شکل است:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { ResourcesModule } from './resources/resources.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'booking-api',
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
          issuer: 'booking-api',
          audience: 'booking-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    // After AuthenticationModule: its guard reads the user that authentication sets.
    AuthorizationModule.forRoot(),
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
    ResourcesModule,
    BookingsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

Guard مربوط به Authorization **به‌صورت پیش‌فرض دسترسی را رد می‌کند**: یک Route تنها زمانی اجرا می‌شود که اعلام کند چه کسی مجاز به فراخوانی آن است؛ با `@Can()` برای بررسی Policy، `@Can.Anyone()` برای هر فراخوانی‌کننده‌ای که از Authentication عبور کرده است، یا `@Public()` که معادل `@Can.Anyone()` محسوب می‌شود. Routeهای آموزش JWT زیر `/auth` و `/health` از پیش `@Public()` هستند. `GET /me` برای هر کاربر واردشده است:

```typescript
@@filename(src/users/me.controller)
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { User } from './user.js';

@Can.Anyone()
@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: User) {
    return user;
  }
}
```

Policy منابع یک توانایی دارد: مدیریت آن‌ها. Parameter مربوط به کاربر مقدار `null` (مهمان) را می‌پذیرد تا Guard بتواند آن را روی هر Route فراخوانی کند:

```typescript
@@filename(src/resources/resource.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class ResourcePolicy {
  // `null` is a guest.
  manage(user: User | null) {
    return user?.role === 'staff';
  }
}
```

Schemaهای Request، از جمله Query String مربوط به Route نمایش بازه‌های آزاد که در یکی از بخش‌های بعدی اضافه می‌شود:

```typescript
@@filename(src/resources/resources.schemas)
import { z } from 'zod';

const name = z.string().trim().min(1).max(200);
// Any IANA time zone the runtime knows, such as Europe/Warsaw.
const timeZone = z.string().refine(isTimeZone, 'Unknown time zone');
// A local time of day, HH:MM.
const timeOfDay = z.iso.time({ precision: -1 });
const slotMinutes = z.number().int().min(5).max(480);

export const createResourceSchema = z
  .object({ name, timeZone, opensAt: timeOfDay, closesAt: timeOfDay, slotMinutes })
  .refine((r) => r.opensAt < r.closesAt, { message: 'Must be after opensAt', path: ['closesAt'] });
export type CreateResourceDto = z.infer<typeof createResourceSchema>;

// The time zone and opening hours stay as created: changing them would leave
// existing bookings outside the hours.
export const updateResourceSchema = z.object({ name, slotMinutes, active: z.boolean() }).partial();
export type UpdateResourceDto = z.infer<typeof updateResourceSchema>;

export const availabilityQuerySchema = z.object({
  // A day in the resource's time zone.
  date: z.iso.date(),
});
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

function isTimeZone(value: string): boolean {
  // Names only: PostgreSQL reads an offset such as +01:00 the POSIX way, with the sign flipped.
  if (/^[+-]/.test(value)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
```

`isTimeZone()` از پایگاه‌دادهٔ منطقهٔ زمانی Runtime استعلام می‌گیرد که نام‌های IANA، نام‌های مستعار آن‌ها و `UTC` را می‌پذیرد. `Intl.supportedValuesOf('timeZone')` فهرست بدیهی برای بررسی به نظر می‌رسد، اما تنها نام‌های Canonical را نگه می‌دارد و `UTC` را جا می‌اندازد. Runtime همچنین مقدارهای Offset مانند `+01:00` را می‌پذیرد که `AT TIME ZONE` در PostgreSQL آن‌ها را به‌عنوان یک POSIX Offset با شرق و غرب جابه‌جا می‌خواند: اتاقی که با `+01:00` ساخته شود بدون هیچ خطایی با دو ساعت اختلاف باز می‌شود، بنابراین Offsetها رد می‌شوند.

```typescript
@@filename(src/resources/resources.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { resources, type Resource } from '../database/schema.js';
import type { CreateResourceDto, UpdateResourceDto } from './resources.schemas.js';

@Injectable()
export class ResourcesService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll(): Promise<Resource[]> {
    return this.db.select().from(resources).where(eq(resources.active, true)).orderBy(asc(resources.name)).limit(100);
  }

  async findOne(id: string): Promise<Resource> {
    const [resource] = await this.db
      .select()
      .from(resources)
      .where(and(eq(resources.id, id), eq(resources.active, true)));
    return resource ?? notFound();
  }

  async create(dto: CreateResourceDto): Promise<Resource> {
    const [resource] = await this.db.insert(resources).values(dto).returning();
    return resource;
  }

  async update(id: string, dto: UpdateResourceDto): Promise<Resource> {
    const [resource] = await this.db.update(resources).set(dto).where(eq(resources.id, id)).returning();
    return resource ?? notFound();
  }
}

function notFound(): never {
  throw new NotFoundException('Resource not found');
}
```

منابع به‌جای حذف شدن، غیرفعال می‌شوند زیرا رزروها به آن‌ها ارجاع می‌دهند. Routeهای خواندن `@Public()` هستند و Routeهای نوشتن پیش از اجرای Handler، Policy را بررسی می‌کنند. یک مهمان 401 می‌گیرد (که از او می‌خواهد وارد شود) و کاربر واردشده‌ای که کارمند نیست 403 می‌گیرد (که می‌گوید ورود کمکی نمی‌کند):

```typescript
@@filename(src/resources/resources.controller)
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiSecurity } from '@nestjs/swagger';
import { z } from 'zod';
import { ResourcePolicy } from './resource.policy.js';
import {
  createResourceSchema,
  updateResourceSchema,
  type CreateResourceDto,
  type UpdateResourceDto,
} from './resources.schemas.js';
import { ResourcesService } from './resources.service.js';

const resourceId = { schema: z.uuid() };

@Controller('resources')
export class ResourcesController {
  constructor(private readonly resourcesService: ResourcesService) {}

  @Public()
  @ApiSecurity({})
  @Get()
  findAll() {
    return this.resourcesService.findAll();
  }

  @Public()
  @ApiSecurity({})
  @Get(':id')
  findOne(@Param('id', resourceId) id: string) {
    return this.resourcesService.findOne(id);
  }

  @Can(ResourcePolicy, 'manage')
  @Post()
  create(@Body({ schema: createResourceSchema }) dto: CreateResourceDto) {
    return this.resourcesService.create(dto);
  }

  @Can(ResourcePolicy, 'manage')
  @Patch(':id')
  update(@Param('id', resourceId) id: string, @Body({ schema: updateResourceSchema }) dto: UpdateResourceDto) {
    return this.resourcesService.update(id, dto);
  }
}
```

Policy را به‌عنوان Provider در Module آن ثبت کنید؛ Authorization Module آن را آنجا پیدا می‌کند:

```typescript
@@filename(src/resources/resources.module)
import { Module } from '@nestjs/common';
import { ResourcePolicy } from './resource.policy.js';
import { ResourcesController } from './resources.controller.js';
import { ResourcesService } from './resources.service.js';

@Module({
  controllers: [ResourcesController],
  providers: [ResourcesService, ResourcePolicy],
})
export class ResourcesModule {}
```

فرایند ثبت‌نام، کاربرانی با نقش مشتری می‌سازد. برای تعیین نخستین کارمند، نقش کاربر مورد نظر را در پایگاه‌داده به کارمند تغییر دهید (از آن پس یک صفحهٔ مدیریتی اختصاصی می‌تواند این کار را انجام دهد):

```bash
$ docker exec booking-db psql -U postgres -d booking -c "UPDATE users SET role = 'staff' WHERE email = 'sam@example.com'"
```

#### ثبت رزرو بدون هم‌پوشانی

یک Request رزرو، منبع مورد نظر و دو لحظهٔ زمانی را مشخص می‌کند. هر لحظه باید یک Offset مانند `Z` برای UTC یا مقداری مانند `+01:00` داشته باشد. زمانی بدون Offset (مانند `2026-12-01T10:00:00`) در هر منطقهٔ زمانی به لحظهٔ متفاوتی اشاره دارد، بنابراین به‌جای حدس زدن، پاسخ 400 می‌گیرد:

```typescript
@@filename(src/bookings/bookings.schemas)
import { z } from 'zod';

// An instant with an explicit offset, such as 2026-12-01T10:00:00+01:00 or ...Z.
// A local time without one ("10:00 where?") is a 400.
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const createBookingSchema = z
  .object({ resourceId: z.uuid(), startsAt: instant, endsAt: instant })
  .refine((b) => b.endsAt > b.startsAt, { message: 'Must be after startsAt', path: ['endsAt'] });
export type CreateBookingDto = z.infer<typeof createBookingSchema>;
```

Handler اشیای `Date` (خروجی Schema) را دریافت می‌کند. سند OpenAPI ورودی یعنی رشته‌هایی با قالب `date-time` را توصیف می‌کند.

وقتی یک Insert این Constraint را نقض کند، PostgreSQL آن را با خطای SQLSTATE `23P01` (`exclusion_violation`) متوقف و نام Constraint را اعلام می‌کند. Drizzle خطای Driver را در یک `DrizzleQueryError` (که پیام آن Query ناموفق است) Wrap می‌کند و `DatabaseError` مربوط به Driver را در `cause` آن نگه می‌دارد:

```typescript
@@filename(src/database/errors)
import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';

/** Whether a query failed because it would have violated the named exclusion constraint. */
export function isExclusionViolation(error: unknown, constraint: string): boolean {
  // Drizzle wraps the driver's error: the PostgreSQL error is its `cause`.
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  // 23P01 is exclusion_violation.
  return cause instanceof DatabaseError && cause.code === '23P01' && cause.constraint === constraint;
}
```

Service رزرو را درج می‌کند و تنها همین یک خطا را به 409 تبدیل می‌کند:

```typescript
@@filename(src/bookings/bookings.service)
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { isExclusionViolation } from '../database/errors.js';
import { bookings, resources, type Booking } from '../database/schema.js';
import type { CreateBookingDto } from './bookings.schemas.js';

@Injectable()
export class BookingsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async create(userId: string, { resourceId, startsAt, endsAt }: CreateBookingDto): Promise<Booking> {
    // A time of day in the resource's time zone.
    const local = (instant: Date) => sql`(${instant}::timestamptz AT TIME ZONE ${resources.timeZone})`;
    try {
      // One statement: inserts the booking only if the resource is active and the
      // booking fits its opening hours. The exclusion constraint does the rest.
      const [booking] = await this.db
        .insert(bookings)
        .select((qb) =>
          qb
            .select({
              resourceId: resources.id,
              userId: sql`${userId}::uuid`.as('user_id'),
              startsAt: sql`${startsAt}::timestamptz`.as('starts_at'),
              endsAt: sql`${endsAt}::timestamptz`.as('ends_at'),
            })
            .from(resources)
            .where(
              and(
                eq(resources.id, resourceId),
                eq(resources.active, true),
                sql`${startsAt}::timestamptz > now()`,
                sql`${local(startsAt)}::date = ${local(endsAt)}::date`,
                sql`${local(startsAt)}::time >= ${resources.opensAt}`,
                sql`${local(endsAt)}::time <= ${resources.closesAt}`,
              ),
            )
            // Locks the resource's row: bookings of one resource take turns.
            .for('no key update'),
        )
        .returning();
      return booking ?? (await this.refuseBooking(resourceId));
    } catch (error) {
      if (isExclusionViolation(error, 'bookings_no_overlap')) {
        throw new ConflictException('The resource is already booked at that time');
      }
      throw error;
    }
  }

  findUpcoming(userId: string): Promise<Booking[]> {
    return this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.userId, userId), gt(bookings.endsAt, sql`now()`)))
      .orderBy(asc(bookings.startsAt))
      .limit(100);
  }

  async findOne(userId: string, id: string): Promise<Booking> {
    const [booking] = await this.db.select().from(bookings).where(this.owned(userId, id));
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  private owned(userId: string, id: string) {
    return and(eq(bookings.id, id), eq(bookings.userId, userId));
  }

  /** Why the insert added no row: 404 for an unknown resource, 422 for times that don't fit. */
  private async refuseBooking(resourceId: string): Promise<never> {
    const [resource] = await this.db
      .select({ id: resources.id })
      .from(resources)
      .where(and(eq(resources.id, resourceId), eq(resources.active, true)));
    if (!resource) {
      throw new NotFoundException('Resource not found');
    }
    throw new UnprocessableEntityException('A booking must start in the future, within the opening hours of one day');
  }
}
```

- **در کد هیچ بررسی‌ای برای هم‌پوشانی رزروها وجود ندارد.** Insert یا Commit می‌شود یا روی Constraint شکست می‌خورد و `catch` آن شکست را به 409 تبدیل می‌کند که به Client می‌گوید این بازه گرفته شده و بازهٔ دیگری ممکن است همچنان آزاد باشد. هر خطای پایگاه‌دادهٔ دیگری 500 باقی می‌ماند.
- **Insert یک دستور `INSERT ... SELECT` از ردیف منبع است.** تنها زمانی رزرو را درج می‌کند که منبع فعال باشد و رزرو در آینده شروع شود و در ساعت‌های کاری یک روز محلی جا بگیرد، بنابراین هیچ خواندنی پیش از نوشتن انجام نمی‌شود. `AT TIME ZONE` هر لحظه را با Offset معتبر همان تاریخ به زمان محلی منبع تبدیل می‌کند تا ساعت‌ها در تابستان و زمستان معنای یکسانی داشته باشند.
- **دستور `SELECT` ردیف منبع را قفل می‌کند** (`FOR NO KEY UPDATE`) تا رزروهای یک منبع به‌نوبت انجام شوند؛ رزروهای منابع مختلف منتظر یکدیگر نمی‌مانند. Constraint به‌تنهایی داده‌ها را درست نگه می‌دارد، اما دو Insert هم‌زمان می‌توانند هرکدام منتظر بررسی دیگری بمانند که PostgreSQL پس از Timeout مربوط به Deadlock (به‌صورت پیش‌فرض یک ثانیه) با Abort کردن یکی از آن‌ها با خطای `40P01` (`deadlock detected`) آن را حل می‌کند. بدون این Lock، این اتفاق در 4 مورد از 100 اجرای Test ده‌کاربره به‌صورت 500 رخ داد. با آن، رزرو دوم منتظر Commit شدن اولی می‌ماند و سپس بلافاصله روی Constraint شکست می‌خورد. این Lock تنها برای یک دستور نگه داشته می‌شود.
- **درج نشدن هیچ ردیفی به معنای 404 یا 422 است.** `refuseBooking()` منبع ناشناخته یا غیرفعال (404) را از زمان‌هایی که در بازه جا نمی‌گیرند (422، یک Request معتبر که Server نمی‌تواند آن را اجرا کند) تفکیک می‌کند.

هر کاربر واردشده می‌تواند رزرو کند و تنها رزروهای خود را می‌بیند:

```typescript
@@filename(src/bookings/bookings.controller)
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { createBookingSchema, type CreateBookingDto } from './bookings.schemas.js';
import { BookingsService } from './bookings.service.js';

const bookingId = { schema: z.uuid() };

// Any signed-in user books, and sees only their own bookings.
@Can.Anyone()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createBookingSchema }) dto: CreateBookingDto) {
    return this.bookingsService.create(userId, dto);
  }

  @Get()
  findUpcoming(@CurrentUser('id') userId: string) {
    return this.bookingsService.findUpcoming(userId);
  }

  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', bookingId) id: string) {
    return this.bookingsService.findOne(userId, id);
  }
}
```

Controller و Service در Bookings Module ثبت می‌شوند:

```typescript
@@filename(src/bookings/bookings.module)
import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
```

#### فهرست بازه‌های آزاد یک روز

پیش از رزرو، کاربر می‌خواهد ببیند کدام بازه‌ها آزادند. برای تعیین بازه‌های روزانهٔ یک منبع، ساعت‌های کاری آن روز را به بازه‌های `slotMinutes` دقیقه‌ای تقسیم می‌کنیم. هر بازه در صورتی آزاد است که هیچ رزرو تأییدشده‌ای با آن هم‌پوشانی نداشته باشد. PostgreSQL کل فهرست را در یک Query محاسبه می‌کند: `generate_series()` بازه‌ها را تولید می‌کند و `NOT EXISTS` مواردی را که با یک رزرو هم‌پوشانی دارند با همان شرط هم‌پوشانی Constraint حذف می‌کند. این متد را به `ResourcesService` اضافه کنید:

```typescript
@@filename(src/resources/resources.service)
import { and, asc, eq, sql } from 'drizzle-orm';
import { bookings, resources, type Resource } from '../database/schema.js';
// ...

export interface Slot {
  startsAt: Date;
  endsAt: Date;
}

@Injectable()
export class ResourcesService {
  // ...

  /** The free slots of one day, in the resource's time zone, that haven't started yet. */
  async availability(id: string, date: string): Promise<Slot[]> {
    const { timeZone, opensAt, closesAt, slotMinutes } = await this.findOne(id);
    const length = sql`make_interval(mins => ${slotMinutes})`;
    // The day's opening and closing times, as instants. AT TIME ZONE applies the
    // offset that is valid on that date, so a day with a DST change is right too.
    const opens = sql`(${date}::date + ${opensAt}::time) AT TIME ZONE ${timeZone}`;
    const closes = sql`(${date}::date + ${closesAt}::time) AT TIME ZONE ${timeZone}`;
    const slot = sql`slot`;

    return this.db
      .select({
        startsAt: sql`${slot}`.mapWith(bookings.startsAt),
        endsAt: sql`${slot} + ${length}`.mapWith(bookings.endsAt),
      })
      .from(sql`generate_series(${opens}, ${closes} - ${length}, ${length}) AS slot`)
      .where(
        and(
          sql`${slot} > now()`,
          // The same rule as the exclusion constraint: confirmed bookings, half-open ranges.
          sql`NOT EXISTS (
            SELECT 1 FROM ${bookings}
            WHERE ${bookings.resourceId} = ${id}
              AND ${bookings.status} = 'confirmed'
              AND tstzrange(${bookings.startsAt}, ${bookings.endsAt}) && tstzrange(${slot}, ${slot} + ${length})
          )`,
        ),
      )
      .orderBy(slot);
  }
}
```

- **مبنای تعیین روز، منطقهٔ زمانی منبع است.** `2026-12-01` به‌علاوهٔ `09:00` در `Europe/Warsaw` برابر 08:00 UTC است؛ در ماه ژوئیه نتیجهٔ همان عبارت 07:00 UTC است. در روزی که ساعت‌ها تغییر می‌کنند، این سری همچنان از زمان باز شدن تا بسته شدن اجرا می‌شود.
- **`mapWith(bookings.startsAt)`** ستون‌های محاسبه‌شده را به همان شکلی Decode می‌کند که Drizzle یک ستون `timestamptz` را Decode می‌کند؛ بنابراین بازه‌ها اشیای `Date` هستند، مانند هر زمان دیگری که API برمی‌گرداند.
- **Query می‌تواند از Index مربوط به Constraint استفاده کند.** بر اساس همان منبع، وضعیت و عبارت بازه در `bookings_no_overlap` فیلتر می‌کند، بنابراین PostgreSQL می‌تواند رزروها را در همان Index جست‌وجو کند.
- **یک بازهٔ آزاد تنها یک راهنما است، نه رزرو قطعی.** میان مشاهدهٔ فهرست و ثبت رزرو، ممکن است فرد دیگری آن را رزرو کند و درخواست رزرو پاسخ 409 بگیرد. این Constraint است که کار خود را انجام می‌دهد؛ Client دوباره فهرست بازه‌ها را دریافت می‌کند.

این Route نیز مانند بقیهٔ کاتالوگ، عمومی است:

```typescript
@@filename(src/resources/resources.controller)
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
// ...
import {
  availabilityQuerySchema,
  createResourceSchema,
  updateResourceSchema,
  type AvailabilityQuery,
  type CreateResourceDto,
  type UpdateResourceDto,
} from './resources.schemas.js';
// ...

  @Public()
  @ApiSecurity({})
  @Get(':id/availability')
  async availability(
    @Param('id', resourceId) id: string,
    @Query({ schema: availabilityQuerySchema }) { date }: AvailabilityQuery,
  ) {
    return { date, slots: await this.resourcesService.availability(id, date) };
  }
```

#### لغو پیش از پایان مهلت مجاز

کاربران می‌توانند یک رزرو را تا 24 ساعت پیش از شروع آن لغو کنند. مانند هر تغییر وضعیت دیگری در این برنامه، لغو رزرو هم با یک دستور `UPDATE` شرطی انجام می‌شود. این دستور فقط در صورتی رزرو را تغییر می‌دهد که متعلق به کاربر باشد، همچنان تأییدشده باشد و بیش از 24 ساعت پس از زمان فعلی (بر اساس ساعت پایگاه‌داده) شروع شود. به `BookingsService` اضافه کنید:

```typescript
@@filename(src/bookings/bookings.service)
// ...

/** How long before its start a booking can still be cancelled. */
const CANCELLATION_CUTOFF = '24 hours';

@Injectable()
export class BookingsService {
  // ...

  /** The owner cancels a confirmed booking, up to the cutoff before it starts. */
  async cancel(userId: string, id: string): Promise<Booking> {
    // Conditional, and on the database's clock: of two cancellations, or one at
    // the moment of the cutoff, the WHERE clause decides.
    const [booking] = await this.db
      .update(bookings)
      .set({ status: 'cancelled', cancelledAt: sql`now()` })
      .where(
        and(
          this.owned(userId, id),
          eq(bookings.status, 'confirmed'),
          sql`${bookings.startsAt} > now() + ${CANCELLATION_CUTOFF}::interval`,
        ),
      )
      .returning();
    return booking ?? (await this.refuseCancel(userId, id));
  }

  // ...

  /** Why the cancellation changed nothing: 404 if the booking isn't theirs, 409 otherwise. */
  private async refuseCancel(userId: string, id: string): Promise<never> {
    const { status } = await this.findOne(userId, id);
    if (status === 'cancelled') {
      throw new ConflictException('Booking is already cancelled');
    }
    throw new ConflictException(`Bookings can't be cancelled less than ${CANCELLATION_CUTOFF} before they start`);
  }
}
```

اگر Service رزرو را بخواند، وضعیت و زمان شروع آن را در JavaScript بررسی کند و سپس ذخیره کند، میان بررسی و نوشتن یک شکاف وجود خواهد داشت. در اینجا بند `WHERE` همان بررسی است. به‌محض اینکه وضعیت `cancelled` شود، Constraint دیگر این رزرو را در نظر نمی‌گیرد، بنابراین بازهٔ آن در همان لحظه برای فرد دیگری آزاد می‌شود.

عمل لغو، یک رزرو موجود را تغییر می‌دهد، بنابراین پاسخ 200 برمی‌گرداند نه 201:

```typescript
@@filename(src/bookings/bookings.controller)
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
// ...

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser('id') userId: string, @Param('id', bookingId) id: string) {
    return this.bookingsService.cancel(userId, id);
  }
```

#### امتحان کنید

برنامه را راه‌اندازی کنید:

```bash
$ npm run start:dev
```

تاریخ‌های زیر هنگام ضبط این جلسه در آینده بوده‌اند؛ از تاریخ‌های پس از امروز و برای مثال آخر از فردا استفاده کنید. یک کاربر و یک کارمند ثبت‌نام کنید و کارمند را مطابق بالا ارتقا دهید. Tokenهای آن‌ها پس از ارتقا همچنان کار می‌کنند، زیرا نقش در هر Request خوانده می‌شود (Tokenها و بدنه‌های پاسخ اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ SAM="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

تنها کارکنان منبع اضافه می‌کنند. این اتاق در ورشو است، از ساعت 09:00 تا 17:00 به وقت محلی و در بازه‌های یک‌ساعته باز است:

```bash
$ curl localhost:3000/resources -H "$ADA" --json '{"name":"Room A","timeZone":"Europe/Warsaw","opensAt":"09:00","closesAt":"17:00","slotMinutes":60}'
{"message":"Forbidden","statusCode":403}
$ curl localhost:3000/resources -H "$SAM" --json '{"name":"Room A","timeZone":"Europe/Warsaw","opensAt":"09:00","closesAt":"17:00","slotMinutes":60}'
{"id":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","name":"Room A","timeZone":"Europe/Warsaw","opensAt":"09:00:00","closesAt":"17:00:00","slotMinutes":60,"active":true,"createdAt":"2026-11-19T22:06:06.275Z"}
```

روز 1 دسامبر در ورشو زمستان است و ساعت محلی یک ساعت از UTC جلوتر است. بنابراین هشت بازهٔ اتاق از 08:00 تا 16:00 UTC را پوشش می‌دهند:

```bash
$ curl "localhost:3000/resources/8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8/availability?date=2026-12-01"
{"date":"2026-12-01","slots":[{"startsAt":"2026-12-01T08:00:00.000Z","endsAt":"2026-12-01T09:00:00.000Z"},{"startsAt":"2026-12-01T09:00:00.000Z","endsAt":"2026-12-01T10:00:00.000Z"},...,{"startsAt":"2026-12-01T15:00:00.000Z","endsAt":"2026-12-01T16:00:00.000Z"}]}
```

Ada ساعت 10:00 تا 11:00 به وقت ورشو را همراه با Offset رزرو می‌کند. پاسخ همان لحظه را در UTC برمی‌گرداند:

```bash
$ curl localhost:3000/bookings -H "$ADA" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T10:00:00+01:00","endsAt":"2026-12-01T11:00:00+01:00"}'
{"id":"f30a70ac-eec9-4f60-920d-2bd86f603e31","resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","userId":"d0276247-b9ac-4830-a774-fdb5f452f03c","startsAt":"2026-12-01T09:00:00.000Z","endsAt":"2026-12-01T10:00:00.000Z","status":"confirmed","createdAt":"2026-11-19T22:06:46.343Z","cancelledAt":null}
```

Sam نمی‌تواند بازه‌ای را رزرو کند که نیم ساعت پس از شروع رزرو Ada آغاز می‌شود، اما می‌تواند ساعت بعدی را رزرو کند که دقیقاً از زمان پایان رزرو Ada شروع می‌شود. زمانی بدون Offset پاسخ 400 و رزروی که پیش از باز شدن اتاق شروع شود پاسخ 422 می‌گیرد:

```bash
$ curl localhost:3000/bookings -H "$SAM" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T09:30:00Z","endsAt":"2026-12-01T10:30:00Z"}'
{"message":"The resource is already booked at that time","error":"Conflict","statusCode":409}
$ curl localhost:3000/bookings -H "$SAM" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T10:00:00Z","endsAt":"2026-12-01T11:00:00Z"}'
{"id":"db5a86fc-3015-4f22-8106-33b0f013dfce",...,"startsAt":"2026-12-01T10:00:00.000Z","endsAt":"2026-12-01T11:00:00.000Z","status":"confirmed",...}
$ curl localhost:3000/bookings -H "$SAM" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T12:00:00","endsAt":"2026-12-01T13:00:00"}'
{"message":["startsAt: Invalid ISO datetime","endsAt: Invalid ISO datetime"],"error":"Bad Request","statusCode":400}
$ curl localhost:3000/bookings -H "$SAM" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T07:00:00Z","endsAt":"2026-12-01T09:00:00Z"}'
{"message":"A booking must start in the future, within the opening hours of one day","error":"Unprocessable Entity","statusCode":422}
```

دو ساعت رزروشده از بازه‌های آزاد حذف شده‌اند. در 28 مارس 2027، روزی که لهستان ساعت‌های خود را جلو می‌کشد، همان اتاق ساعت 07:00 UTC باز می‌شود:

```bash
$ curl "localhost:3000/resources/8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8/availability?date=2026-12-01"
{"date":"2026-12-01","slots":[{"startsAt":"2026-12-01T08:00:00.000Z","endsAt":"2026-12-01T09:00:00.000Z"},{"startsAt":"2026-12-01T11:00:00.000Z","endsAt":"2026-12-01T12:00:00.000Z"},...]}
$ curl "localhost:3000/resources/8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8/availability?date=2027-03-28"
{"date":"2027-03-28","slots":[{"startsAt":"2027-03-28T07:00:00.000Z","endsAt":"2027-03-28T08:00:00.000Z"},...,{"startsAt":"2027-03-28T14:00:00.000Z","endsAt":"2027-03-28T15:00:00.000Z"}]}
```

Ada رزرو خود را لغو می‌کند. Sam برای آن پاسخ 404 می‌گیرد (مانند رزروی که وجود ندارد) و این رزرو را فقط یک بار می‌توان لغو کرد. بازهٔ یک‌ساعتهٔ آن بلافاصله دوباره آزاد می‌شود:

```bash
$ curl -X POST localhost:3000/bookings/f30a70ac-eec9-4f60-920d-2bd86f603e31/cancel -H "$SAM"
{"message":"Booking not found","error":"Not Found","statusCode":404}
$ curl -X POST localhost:3000/bookings/f30a70ac-eec9-4f60-920d-2bd86f603e31/cancel -H "$ADA"
{"id":"f30a70ac-eec9-4f60-920d-2bd86f603e31",...,"status":"cancelled","createdAt":"2026-11-19T22:06:46.343Z","cancelledAt":"2026-11-19T22:07:12.645Z"}
$ curl -X POST localhost:3000/bookings/f30a70ac-eec9-4f60-920d-2bd86f603e31/cancel -H "$ADA"
{"message":"Booking is already cancelled","error":"Conflict","statusCode":409}
$ curl localhost:3000/bookings -H "$SAM" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-12-01T09:30:00Z","endsAt":"2026-12-01T10:00:00Z"}'
{"id":"32d1c620-05b3-4239-82b5-e0b4cbf45b99",...,"startsAt":"2026-12-01T09:30:00.000Z","endsAt":"2026-12-01T10:00:00.000Z","status":"confirmed",...}
```

رزرو برای فردا صبح به‌محض ثبت شدن از مهلت لغو گذشته است:

```bash
$ curl localhost:3000/bookings -H "$ADA" --json '{"resourceId":"8bc932f4-1aa4-4ba1-a16d-0dca819ef5c8","startsAt":"2026-11-20T10:00:00+01:00","endsAt":"2026-11-20T11:00:00+01:00"}'
{"id":"dc96c803-b64d-4c17-acf2-385b4c860a9c",...,"startsAt":"2026-11-20T09:00:00.000Z","endsAt":"2026-11-20T10:00:00.000Z","status":"confirmed",...}
$ curl -X POST localhost:3000/bookings/dc96c803-b64d-4c17-acf2-385b4c860a9c/cancel -H "$ADA"
{"message":"Bookings can't be cancelled less than 24 hours before they start","error":"Conflict","statusCode":409}
```

#### Test کردن

تضمین‌های مهم در اینجا به Concurrency مربوط می‌شوند و یک پایگاه‌دادهٔ درون‌پردازشی مانند PGlite تنها یک اتصال دارد که در آن Requestها هرگز واقعاً رقابت نمی‌کنند. بنابراین این Testها روی یک PostgreSQL Server واقعی از طریق Connection Pool اجرا می‌شوند، درحالی‌که `app.inject()` Requestها را هم‌زمان ارسال می‌کند. Migrationها (از جمله Migration سفارشی) پایگاه‌داده را آماده می‌کنند:

```typescript
@@filename(test/bookings.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { bookings, users } from '../src/database/schema.js';
import type { Role } from '../src/users/user.js';

// A real PostgreSQL with a pool, so concurrent bookings really race.
const url = process.env.TEST_DATABASE_URL;

// Three days from now, in UTC: in the future, and past the cancellation cutoff.
const day = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const at = (time: string) => `${day}T${time}:00Z`;

describe.skipIf(!url)('Booking API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  let app: NestNodeApplication;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, resources, bookings, refresh_tokens CASCADE`);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  afterAll(() => app.close()); // closes the pool too

  let clients = 0;

  /** Signs a user up, and returns the headers that authenticate as them. */
  async function signUp(email: string, role: Role = 'customer') {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      // Each user signs up from an address of their own, as they would in
      // production: sign-up is rate-limited per IP address.
      remoteAddress: `10.0.0.${++clients}`,
    });
    await db.update(users).set({ role }).where(eq(users.email, email));
    return { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
  }

  /** A room open 08:00 to 18:00 UTC, with one-hour slots. */
  async function createRoom() {
    const res = await app.inject({
      method: 'POST',
      url: '/resources',
      headers: await signUp(`staff-${crypto.randomUUID()}@example.com`, 'staff'),
      payload: { name: 'Room', timeZone: 'UTC', opensAt: '08:00', closesAt: '18:00', slotMinutes: 60 },
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ id: string }>().id;
  }

  function book(headers: Record<string, string>, resourceId: string, startsAt: string, endsAt: string) {
    return app.inject({ method: 'POST', url: '/bookings', headers, payload: { resourceId, startsAt, endsAt } });
  }

  function cancel(headers: Record<string, string>, bookingId: string) {
    return app.inject({ method: 'POST', url: `/bookings/${bookingId}/cancel`, headers });
  }

  it('lets only staff create resources', async () => {
    const payload = { name: 'Room', timeZone: 'UTC', opensAt: '08:00', closesAt: '18:00', slotMinutes: 60 };
    const customer = await signUp('customer@example.com');
    expect((await app.inject({ method: 'POST', url: '/resources', payload })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/resources', headers: customer, payload })).statusCode).toBe(403);
  });

  it('books a slot exactly once when ten users race for it', async () => {
    const roomId = await createRoom();
    const racers = await Promise.all(Array.from({ length: 10 }, (_, i) => signUp(`racer${i}@example.com`)));

    const results = await Promise.all(racers.map((headers) => book(headers, roomId, at('10:00'), at('11:00'))));

    expect(results.map((res) => res.statusCode).sort()).toEqual([201, ...Array(9).fill(409)]);
    const rows = await db.select().from(bookings).where(eq(bookings.resourceId, roomId));
    expect(rows).toHaveLength(1);
  });

  it('accepts back-to-back bookings, and refuses overlapping ones', async () => {
    const roomId = await createRoom();
    const headers = await signUp('back-to-back@example.com');

    expect((await book(headers, roomId, at('10:00'), at('11:00'))).statusCode).toBe(201);
    // Ends exactly when the next one starts: the ranges are half-open.
    expect((await book(headers, roomId, at('11:00'), at('12:00'))).statusCode).toBe(201);
    expect((await book(headers, roomId, at('09:00'), at('10:00'))).statusCode).toBe(201);
    // Any overlap, even one minute, is refused.
    expect((await book(headers, roomId, at('11:59'), at('13:00'))).statusCode).toBe(409);

    const availability = await app.inject({ method: 'GET', url: `/resources/${roomId}/availability?date=${day}` });
    const { slots } = availability.json<{ slots: { startsAt: string }[] }>();
    const starts = slots.map((slot) => slot.startsAt.slice(11, 16));
    expect(starts).toEqual(['08:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00']);
  });

  it('frees the slot when a booking is cancelled', async () => {
    const roomId = await createRoom();
    const ada = await signUp('ada@example.com');
    const bob = await signUp('bob@example.com');
    const booking = (await book(ada, roomId, at('14:00'), at('15:00'))).json<{ id: string }>();

    // Someone else's booking is a 404, as if it didn't exist.
    expect((await cancel(bob, booking.id)).statusCode).toBe(404);
    expect((await cancel(ada, booking.id)).json()).toMatchObject({ status: 'cancelled' });
    expect((await cancel(ada, booking.id)).statusCode).toBe(409);

    // The cancelled booking still overlaps, but the constraint only counts confirmed ones.
    expect((await book(bob, roomId, at('14:30'), at('15:30'))).statusCode).toBe(201);
  });

  it('refuses to cancel a booking that starts within the cutoff', async () => {
    const roomId = await createRoom();
    const headers = await signUp('late@example.com');
    const [{ id: userId }] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'late@example.com'));
    // Inserted directly: it starts in an hour, whatever the room's opening hours.
    const [booking] = await db
      .insert(bookings)
      .values({
        resourceId: roomId,
        userId,
        startsAt: new Date(Date.now() + 60 * 60 * 1000),
        endsAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      })
      .returning();

    expect((await cancel(headers, booking.id)).statusCode).toBe(409);
    const [row] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(row.status).toBe('confirmed');
  });
});
```

- **«books a slot exactly once»** ده رزرو برای یک ساعت را هم‌زمان از ده کاربر ارسال می‌کند. یکی 201 و نه مورد دیگر 409 می‌گیرند و جدول یک رزرو نگه می‌دارد.
- **«back-to-back»** ساعت 10:00 تا 11:00 و سپس 11:00 تا 12:00 و 09:00 تا 10:00 را رزرو می‌کند (که بدون هم‌پوشانی مماس هستند) و سپس رزروی با یک دقیقه هم‌پوشانی ارسال می‌کند. بازه‌های آزاد باقی‌مانده همان‌هایی هستند که رزروها خالی گذاشته‌اند.
- **«frees the slot»** بررسی می‌کند که بند `WHERE` مربوط به Constraint کار می‌کند: پس از لغو یک رزرو، یک رزرو هم‌پوشان موفق می‌شود.
- **«within the cutoff»** رزروی را که یک ساعت دیگر شروع می‌شود مستقیماً در جدول درج می‌کند (زیرا پذیرش آن توسط API به ساعت اجرای Test بستگی دارد) و سپس بررسی می‌کند که درخواست لغو این رزرو رد می‌شود.

یک پایگاه‌دادهٔ اختصاصی برای آن‌ها بسازید (زیرا Testها جدول‌ها را Truncate می‌کنند) و آن‌ها را اجرا کنید:

```bash
$ docker exec booking-db psql -U postgres -c "CREATE DATABASE booking_test"
$ TEST_DATABASE_URL=postgres://postgres:booking@localhost:5432/booking_test npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  10 passed (10)
```

Test مربوط به Refresh Token Store آموزش JWT نیز اجرا می‌شود. هر دو فایل Test جدول‌های همان پایگاه‌داده را Truncate می‌کنند، بنابراین `--no-file-parallelism` آن‌ها را یکی پس از دیگری اجرا می‌کند.

Constraint را از پایگاه‌دادهٔ Test حذف کنید (`ALTER TABLE bookings DROP CONSTRAINT bookings_no_overlap`) و Testها را دوباره اجرا کنید: هر ده کاربر رقیب 201 می‌گیرند و رزرو هم‌پوشان در Test رزروهای پشت سر هم نیز پذیرفته می‌شود.

#### چک‌لیست Production

تمام موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا نیز صدق می‌کند. به‌طور خاص برای رزرواسیون:

- **Migration سفارشی را مانند سایر Migrationها منتشر کنید.** `drizzle-kit migrate` آن را به ترتیب در مرحلهٔ انتشار اجرا می‌کند. نخستین دستور آن `btree_gist` را ایجاد می‌کند؛ اگر نقشی که Migrationها را اجرا می‌کند مجاز به ایجاد Extension روی پایگاه‌دادهٔ شما نیست، از مدیر پایگاه‌داده بخواهید یک بار آن را ایجاد کند.
- **پیش از افزودن Constraint به یک جدول موجود، هم‌پوشانی‌ها را پاک‌سازی کنید.** اگر از پیش رزروهای تأییدشدهٔ هم‌پوشان وجود داشته باشد، `ALTER TABLE ... ADD CONSTRAINT` با مشخص کردن دو ردیف متداخل شکست می‌خورد.
- **زمان‌ها را سرتاسری در UTC نگه دارید.** `timestamptz` ذخیره کنید، ISO 8601 با `Z` برگردانید و تنها برای نمایش در Client به زمان محلی تبدیل کنید. منطقه‌های زمانی را با نام‌های IANA نگه دارید، هرگز به‌صورت Offsetهای ثابت مانند `+01:00` که در نیمی از سال اشتباه هستند.
- **تنها نقض Constraint خودتان را به 409 نگاشت کنید.** هر خطای پایگاه‌دادهٔ دیگری یک نقص است و باید 500 باقی بماند تا به‌عنوان خطا گزارش شود.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید و بدانید پاسخ 409 در این محیط چه معنایی دارد.** جفت کلید را در صفحهٔ **API Keys** پروژه بسازید و به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` در محیط پلتفرم تنظیم کنید: `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/error-monitoring) تمام Requestهای ناموفق را در نمای Errors فهرست می‌کند، اما Exceptionهایی که کد شما به‌عمد پرتاب می‌کند (مانند این `ConflictException`) به‌عنوان نقص جدید شمرده نمی‌شوند و پاسخ‌های 4xx در نرخ خطا محاسبه نمی‌شوند. یک بازهٔ شلوغ که بسیاری از کاربران برای رزرو آن تلاش می‌کنند به‌صورت پاسخ‌های 409 دیده می‌شود، نه به‌عنوان هشدار؛ اما یک `23P01` نگاشت‌نشده یا یک Deadlock از نوع `40P01` برابر 500 است و هشدار ایجاد می‌کند.
- **Lock را زیر بار پایش کنید.** رزروهای یک منبع پرطرفدار به اندازهٔ زمان یک `INSERT` روی ردیف آن منتظر یکدیگر می‌مانند. Observe میانگین و p95 مربوط به Latency هر Route را ثبت می‌کند، بنابراین کند شدن `POST /bookings` هنگام هجوم کاربران قابل مشاهده است.

#### گام‌های بعدی

- نگه داشتن یک بازه هنگام پرداخت کاربر: رزروی با وضعیت `held` و ستون `expires_at`. بند `WHERE` مربوط به Constraint نمی‌تواند با `now()` مقایسه کند (زیرا Predicate یک Index باید هر بار پاسخ یکسانی بدهد)، بنابراین یک رزرو موقت منقضی‌شده تا زمانی که دستوری آن را آزاد کند بازه‌اش را مسدود نگه می‌دارد. رزروهای موقت منقضی‌شدهٔ همان منبع را در دستور یا Transaction خود رزرو، یا از طریق یک [Job زمان‌بندی‌شده](/application/task-scheduling) آزاد کنید.
- ارسال تأییدیه و یادآور پیش از هر رزرو، بیرون از Request: [ایمیل](/application/mail) و [Queueها](/application/queues).
- نمایش تمام رزروهای یک منبع به کارکنان و امکان لغو هرکدام توسط آن‌ها با یک [Policy](/security/authorization) دیگر.
- مشاهدهٔ رزروهای کند و SQL آن‌ها در Production، Request به Request: [Observability](/observability/overview).
