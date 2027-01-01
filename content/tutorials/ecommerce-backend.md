### ساخت یک Backend فروشگاه اینترنتی در Node.js

یک Backend فروشگاه اینترنتی در Node.js با NestJS و PostgreSQL بسازید: کاتالوگ محصولات، سبدهای خرید و فرایند تسویه‌ای که هرگز بیش از موجودی انبار نمی‌فروشد.

این فروشگاه دارای یک کاتالوگ محصولات با مدیریت کارکنان، یک سبد خرید برای هر مشتری و یک فرایند تسویه است که سبد خرید را بدون فروش بیشتر از موجودی به سفارش تبدیل می‌کند. بخش عمدهٔ Backend فروشگاه اینترنتی به عملیات معمول CRUD اختصاص دارد. آنچه فراتر از CRUD است به جابه‌جایی پول و موجودی مربوط می‌شود و تمرکز این آموزش هم بر همین بخش‌هاست: قیمت‌ها به‌صورت عدد صحیح برحسب سنت، تثبیت قیمت در هر سفارش، کسر موجودی در همان دستوری که آن را بررسی می‌کند و تسویه‌هایی که هنگام دو بار کلیک کردن مشتری یا هجوم هزار مشتری برای آخرین کالا همچنان ایمن می‌مانند.

در پایان، این API قابلیت‌های زیر را خواهد داشت:

- اجازه دادن به همه برای مرور و جست‌وجوی کاتالوگ، و محدود کردن ایجاد و ویرایش محصولات به کارکنان با [`@nestjs/authorization`](/security/authorization)، که هر Route را در صورت مشخص نکردن افراد مجاز به فراخوانی آن رد می‌کند.
- نگهداری یک سبد خرید به‌ازای هر مشتری با قیمت‌های روز و نمایش اقلامی که در حال حاضر قابل خرید نیستند.
- انجام تسویه در یک Transaction پایگاه‌داده: یا اقلام سبد خرید برداشته، موجودی کسر و قیمت‌ها ثبت می‌شوند، یا هیچ تغییری اعمال نمی‌شود.
- امکان لغو سفارش‌های ارسال‌نشده توسط مشتریان (که موجودی را برمی‌گرداند) و امکان ارسال آن‌ها توسط کارکنان.
- اثبات این نکته در یک Test روی PostgreSQL که وقتی ده مشتری برای خرید آخرین واحد کالا رقابت می‌کنند، دقیقاً یک سفارش ثبت می‌شود.

این آموزش از API ساخته‌شده در [ساخت یک REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که امکان ورود کاربران را با Access Token و Refresh Token فراهم می‌کند، Requestها را با Zod اعتبارسنجی می‌کند و داده‌ها را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

Endpointها و بخشی که هرکدام را اضافه می‌کند به این شرح است:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/ecommerce-backend#شروع-از-jwt-api) |
| `GET /products`, `GET /products/:id`, `POST /products`, `PATCH /products/:id` | [مدیریت کاتالوگ توسط کارکنان](/tutorials/ecommerce-backend#مدیریت-کاتالوگ-توسط-کارکنان) |
| `GET /cart`, `PUT /cart/items/:productId`, `DELETE /cart/items/:productId` | [نگهداری سبد خرید](/tutorials/ecommerce-backend#نگهداری-سبد-خرید) |
| `POST /orders`, `GET /orders`, `GET /orders/:id` | [تسویه بدون فروش بیش از موجودی](/tutorials/ecommerce-backend#تسویه-بدون-فروش-بیش-از-موجودی) |
| `POST /orders/:id/cancel`, `POST /orders/:id/ship` | [لغو و ارسال سفارش‌ها](/tutorials/ecommerce-backend#لغو-و-ارسال-سفارشها) |

> info **نکته** برنامهٔ نهایی به همراه Testها و یک Workflow برای CI در GitHub با نام [nestjs/example-ecommerce-backend](https://github.com/nestjs/example-ecommerce-backend) قرار دارد.

#### شروع از JWT API

پروژه را بسازید و هر آنچه را در این آموزش استفاده می‌شود نصب کنید. این‌ها همان پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/authorization` هستند. دستور `nest new` همچنین [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را نصب و متصل می‌کند؛ فایل‌های خود برنامه آن را حفظ می‌کنند:

```bash
$ npm i -g @nestjs/cli
$ nest new shop-api --minimal
$ cd shop-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/authorization @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را بدون تغییر از [آموزش کامل JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/config.ts`، `src/main.ts`، `drizzle.config.ts` و `vitest.config.e2e.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

پوشهٔ `src/notes/` و پوشهٔ `drizzle/` آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از روی Schema خودش در بخش بعدی ساخته می‌شود. هر جا نام سامانهٔ یادداشت‌ها آمده است، آن را به فروشگاه تغییر دهید: مقدار `realm` در `JwtAuth` و عنوان سند OpenAPI در `main.ts`. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

در نهایت، یک پایگاه‌دادهٔ اختصاصی برای فروشگاه در نظر بگیرید و مانند آموزش JWT، آدرس آن و یک `JWT_SECRET` را در `.env` قرار دهید:

```bash
$ docker run -d --name shop-db -e POSTGRES_PASSWORD=shop -e POSTGRES_DB=shop -p 5432:5432 postgres:17
```

URL آن کنار کلید امضا در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:shop@localhost:5432/shop
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

مشتریان و کارکنان از یک فرایند ورود مشترک استفاده می‌کنند، بنابراین اکنون هر کاربر یک نقش دارد:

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

این نقش در Access Token قرار ندارد. `JwtAuth.validate()` کاربر را در هر Request بارگذاری می‌کند، بنابراین ارتقای یک کاربر به کارمند یا تنزل نقش او در Request بعدی‌اش اعمال می‌شود، نه هنگام انقضای Token.

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول‌های کاربران و Refresh Tokenها همان جدول‌های آموزش JWT با افزودن ستون نقش هستند:

```typescript
@@filename(src/database/schema)
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['customer', 'staff'] }).notNull().default('customer'),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    // Money in integer cents: no floating-point rounding.
    price: integer('price').notNull(),
    stock: integer('stock').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    check('products_price_positive', sql`${table.price} > 0`),
    // The last line of defense against overselling.
    check('products_stock_not_negative', sql`${table.stock} >= 0`),
  ],
);

export const cartItems = pgTable(
  'cart_items',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.productId] })],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    status: text('status', { enum: ['placed', 'shipped', 'cancelled'] }).notNull(),
    total: integer('total').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('orders_user_id_created_at_idx').on(table.userId, table.createdAt)],
);

// What was bought, at the price it was bought at: later price changes don't rewrite past orders.
export const orderItems = pgTable(
  'order_items',
  {
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    name: text('name').notNull(),
    unitPrice: integer('unit_price').notNull(),
    quantity: integer('quantity').notNull(),
  },
  (table) => [primaryKey({ columns: [table.orderId, table.productId] })],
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

export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
```

- **قیمت‌ها عدد صحیح و برحسب سنت هستند.** عدد `19.99` را نمی‌توان به‌طور دقیق به‌صورت عدد ممیز شناور ذخیره کرد و در جمع تعداد زیادی از این اعداد، خطا روی هم انباشته می‌شود، اما `1999` دقیق ذخیره می‌شود.
- **در هر قلم سفارش، یک کپی از نام و قیمت محصول ذخیره می‌شود.** وقتی کارکنان قیمت را تغییر دهند یا نام محصولی را عوض کنند، سفارش‌های گذشته همان چیزی را حفظ می‌کنند که مشتری بابتش پرداخت کرده است.
- **سبد خرید جدولی است که کلید آن ترکیب شناسهٔ کاربر و شناسهٔ محصول است.** تنظیم تعداد هر ردیف، یک Upsert واحد است و یک محصول نمی‌تواند دو بار ظاهر شود.
- **محصولات به‌جای حذف شدن، غیرفعال می‌شوند.** اقلام سفارش همچنان به آن‌ها ارجاع می‌دهند.
- **`stock` نمی‌تواند به زیر صفر برود.** فرایند تسویه هرگز چنین تلاشی نمی‌کند، اما اگر تغییری در آینده دچار خطا شود، PostgreSQL به‌جای ذخیرهٔ موجودی منفی، نوشتن را رد می‌کند.

Migration را تولید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=shop
$ npx drizzle-kit migrate
```

#### مدیریت کاتالوگ توسط کارکنان

[`@nestjs/authorization`](/security/authorization) دسترسی‌ها را به‌صورت **Policyها** بیان می‌کند؛ کلاس‌هایی که متد‌های آن‌ها به پرسش «آیا این کاربر مجاز به انجام این کار است؟» پاسخ می‌دهند. Module آن را درست پس از `AuthenticationModule` ثبت کنید: هر دو یک Global Guard ثبت می‌کنند و Guard مربوط به Authorization به کاربری نیاز دارد که Authentication آن را مشخص می‌کند. با Feature Moduleهای فروشگاه، Root Module به این شکل است:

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
import { envSchema, type Env } from './config.js';
import { CartModule } from './cart/cart.module.js';
import { HealthModule } from './health/health.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { ProductsModule } from './products/products.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'shop-api',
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
          issuer: 'shop-api',
          audience: 'shop-api',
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
    ProductsModule,
    CartModule,
    OrdersModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

- **`ObserveModule` در ابتدای `imports` می‌آید**، همان‌طور که در [شروع سریع SDK](/observability/sdk#quick-start) آمده است: Moduleها به ترتیب معکوس خاموش می‌شوند، بنابراین این Module آخر از همه متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [خاموش شدن](/observability/sdk#خاموش-شدن) را ببینید). فایل `main.ts` از آموزش JWT، `ObserveInstrument` را به Nest ارسال می‌کند.
- **جفت کلید تا زمان متصل کردن پروژه خالی است.** بدون آن، SDK هیچ چیزی ارسال نمی‌کند و هنگام راه‌اندازی همین را اعلام می‌کند. دستور `npx @nestjs/observe link` مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` می‌نویسد و `--env-file .env` را به Scriptهای `start` اضافه می‌کند تا پیش از Import شدن `AppModule` (زمانی که SDK آن‌ها را می‌خواند) در محیط موجود باشند (بخش [اتصال از طریق Terminal](/observability/sdk#linking-from-the-terminal) را ببینید).

Guard مربوط به Authorization **به‌صورت پیش‌فرض دسترسی را رد می‌کند**: یک Route تنها زمانی اجرا می‌شود که اعلام کند چه کسی مجاز به فراخوانی آن است؛ با `@Can()` برای بررسی Policy، `@Can.Anyone()` برای هر فراخوانی‌کننده‌ای که از Authentication عبور کرده است، یا `@Public()`، که معادل `@Can.Anyone()` محسوب می‌شود. Routeهایی که اعلام دسترسی آن‌ها فراموش شده باشد بسته هستند، نه باز؛ و Module هنگام راه‌اندازی تمام این Routeها را Log می‌کند. Routeهای آموزش JWT زیر `/auth` و `/health` از پیش `@Public()` هستند. `GET /me` برای هر کاربر واردشده است:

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

Policy کاتالوگ یک توانایی دارد: مدیریت محصولات. Parameter مربوط به کاربر مقدار `null` (مهمان) را می‌پذیرد تا Guard بتواند آن را روی هر Route فراخوانی کند:

```typescript
@@filename(src/products/product.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class ProductPolicy {
  // `null` is a guest.
  manage(user: User | null) {
    return user?.role === 'staff';
  }
}
```

Schemaهای Request. قیمت‌ها به‌صورت اعداد صحیح برحسب سنت اعتبارسنجی می‌شوند، بنابراین اگر `19.99` بفرستید، به‌جای اینکه برنامه این عدد را گرد کند، پاسخ 400 می‌گیرید:

```typescript
@@filename(src/products/products.schemas)
import { z } from 'zod';

const name = z.string().trim().min(1).max(200);
const description = z.string().max(5_000);
// In cents: 1999 is 19.99.
const price = z.number().int().positive().max(10_000_000);
const stock = z.number().int().min(0);

export const createProductSchema = z.object({ name, description: description.default(''), price, stock });
export type CreateProductDto = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({ name, description, price, stock, active: z.boolean() }).partial();
export type UpdateProductDto = z.infer<typeof updateProductSchema>;

export const listProductsQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
```

مانند آموزش JWT، Schema به‌روزرسانی با `partial()` از Schema مربوط به ایجاد ساخته نمی‌شود، زیرا این کار پیش‌فرض `description` را نگه می‌دارد و در هر به‌روزرسانی توضیح را پاک می‌کند.

```typescript
@@filename(src/products/products.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, ilike } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { products, type Product } from '../database/schema.js';
import type { CreateProductDto, ListProductsQuery, UpdateProductDto } from './products.schemas.js';

@Injectable()
export class ProductsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll({ q, limit, offset }: ListProductsQuery): Promise<Product[]> {
    return this.db
      .select()
      .from(products)
      .where(and(eq(products.active, true), q ? ilike(products.name, `%${escapeLike(q)}%`) : undefined))
      .orderBy(asc(products.name), asc(products.id))
      .limit(limit)
      .offset(offset);
  }

  async findOne(id: string): Promise<Product> {
    const [product] = await this.db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.active, true)));
    return product ?? notFound();
  }

  async create(dto: CreateProductDto): Promise<Product> {
    const [product] = await this.db.insert(products).values(dto).returning();
    return product;
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    const [product] = await this.db.update(products).set(dto).where(eq(products.id, id)).returning();
    return product ?? notFound();
  }
}

function notFound(): never {
  throw new NotFoundException('Product not found');
}

/** `%` and `_` in the search are literal characters, not wildcards. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);
```

جست‌وجو از طریق `ilike()` در Drizzle انجام می‌شود، که الگو را به‌عنوان Parameter ارسال می‌کند، بنابراین امکان تزریق SQL وجود ندارد. Escape کردن `%` و `_` مانع می‌شود جست‌وجو برای `100%` با همه چیز تطبیق یابد.

Routeهای خواندن `@Public()` هستند و Routeهای نوشتن پیش از اجرای Handler، Policy را بررسی می‌کنند. یک مهمان پاسخ 401 می‌گیرد (که از او می‌خواهد وارد شود) و یک مشتری واردشده پاسخ 403 می‌گیرد (که نشان می‌دهد ورود کمکی نمی‌کند):

```typescript
@@filename(src/products/products.controller)
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiSecurity } from '@nestjs/swagger';
import { z } from 'zod';
import { ProductPolicy } from './product.policy.js';
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
  type CreateProductDto,
  type ListProductsQuery,
  type UpdateProductDto,
} from './products.schemas.js';
import { ProductsService } from './products.service.js';

const productId = { schema: z.uuid() };

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Public()
  @ApiSecurity({})
  @Get()
  findAll(@Query({ schema: listProductsQuerySchema }) query: ListProductsQuery) {
    return this.productsService.findAll(query);
  }

  @Public()
  @ApiSecurity({})
  @Get(':id')
  findOne(@Param('id', productId) id: string) {
    return this.productsService.findOne(id);
  }

  @Can(ProductPolicy, 'manage')
  @Post()
  create(@Body({ schema: createProductSchema }) dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Can(ProductPolicy, 'manage')
  @Patch(':id')
  update(@Param('id', productId) id: string, @Body({ schema: updateProductSchema }) dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }
}
```

`@Can()` نسبت به Policy از نظر Type بررسی می‌شود، بنابراین اگر نام یک توانایی اشتباه نوشته شود، کد Compile نمی‌شود. Policy را به‌عنوان Provider در Module آن ثبت کنید؛ Authorization Module آن را آنجا پیدا می‌کند:

```typescript
@@filename(src/products/products.module)
import { Module } from '@nestjs/common';
import { ProductPolicy } from './product.policy.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService, ProductPolicy],
})
export class ProductsModule {}
```

فرایند ثبت‌نام، کاربرانی با نقش مشتری می‌سازد. برای تعیین نخستین کارمند، نقش کاربر مورد نظر را در پایگاه‌داده به کارمند تغییر دهید (از آن پس یک صفحهٔ مدیریتی اختصاصی می‌تواند این کار را انجام دهد):

```bash
$ docker exec shop-db psql -U postgres -d shop -c "UPDATE users SET role = 'staff' WHERE email = 'sam@example.com'"
```

#### نگهداری سبد خرید

هر ردیف سبد خرید، محصول و تعداد آن را مشخص می‌کند. تنظیم تعداد، یک Upsert روی Primary Key جدول است، بنابراین تکرار یک Request همان سبد خرید را بدون تغییر نگه می‌دارد:

```typescript
@@filename(src/cart/cart.schemas)
import { z } from 'zod';

export const setQuantitySchema = z.object({
  quantity: z.number().int().min(1).max(100),
});
export type SetQuantityDto = z.infer<typeof setQuantitySchema>;
```

این Service سبد خرید را با قیمت‌های روز می‌خواند و یک ردیف را با همان Upsert تنظیم می‌کند:

```typescript
@@filename(src/cart/cart.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { cartItems, products } from '../database/schema.js';

export interface CartLine {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  /** Whether checkout can take this line right now. */
  available: boolean;
}

export interface Cart {
  items: CartLine[];
  /** In cents, at today's prices. */
  total: number;
}

@Injectable()
export class CartService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async get(userId: string): Promise<Cart> {
    const rows = await this.db
      .select({
        productId: cartItems.productId,
        name: products.name,
        unitPrice: products.price,
        quantity: cartItems.quantity,
        active: products.active,
        stock: products.stock,
      })
      .from(cartItems)
      .innerJoin(products, eq(products.id, cartItems.productId))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(products.name));
    const items = rows.map(({ active, stock, ...line }) => ({ ...line, available: active && stock >= line.quantity }));
    const total = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
    return { items, total };
  }

  async setQuantity(userId: string, productId: string, quantity: number): Promise<Cart> {
    const [product] = await this.db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.active, true)));
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    // Stock isn't reserved here: checkout checks it, in the same statement that takes it.
    await this.db
      .insert(cartItems)
      .values({ userId, productId, quantity })
      .onConflictDoUpdate({ target: [cartItems.userId, cartItems.productId], set: { quantity } });
    return this.get(userId);
  }

  async remove(userId: string, productId: string): Promise<Cart> {
    await this.db.delete(cartItems).where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
    return this.get(userId);
  }
}
```

سبد خرید موجودی را رزرو نمی‌کند. رزرو کردن هنگام افزودن کالا توسط مشتری باعث می‌شد سبدهای رهاشده کل موجودی انبار را مسدود کنند؛ سبد خرید برای ردیفی که در حال حاضر قابل خرید نباشد `available: false` نشان می‌دهد و کسر واقعی موجودی در مرحلهٔ تسویه انجام می‌شود. سبد خرید با قیمت‌های روز و سفارش با قیمت‌های لحظهٔ تسویه محاسبه می‌شود.

هر کاربر واردشده یک سبد خرید دارد، بنابراین Controller از `@Can.Anyone()` استفاده می‌کند و هر Query به کاربر موجود در Token محدود می‌شود:

```typescript
@@filename(src/cart/cart.controller)
import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { setQuantitySchema, type SetQuantityDto } from './cart.schemas.js';
import { CartService } from './cart.service.js';

const productId = { schema: z.uuid() };

// Every signed-in customer has a cart, and only sees their own.
@Can.Anyone()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  get(@CurrentUser('id') userId: string) {
    return this.cartService.get(userId);
  }

  @Put('items/:productId')
  setQuantity(
    @CurrentUser('id') userId: string,
    @Param('productId', productId) id: string,
    @Body({ schema: setQuantitySchema }) { quantity }: SetQuantityDto,
  ) {
    return this.cartService.setQuantity(userId, id, quantity);
  }

  @Delete('items/:productId')
  remove(@CurrentUser('id') userId: string, @Param('productId', productId) id: string) {
    return this.cartService.remove(userId, id);
  }
}
```

Controller و Service در Cart Module ثبت می‌شوند:

```typescript
@@filename(src/cart/cart.module)
import { Module } from '@nestjs/common';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';

@Module({
  controllers: [CartController],
  providers: [CartService],
})
export class CartModule {}
```

#### تسویه بدون فروش بیش از موجودی

تسویه جایی است که یک Backend فروشگاه اینترنتی معمولاً دچار خطا می‌شود. در ساده‌ترین پیاده‌سازی، برنامه اطلاعات محصول را می‌خواند، بررسی می‌کند که `stock` کافی باشد و موجودی جدید را می‌نویسد. دو مشتری که هم‌زمان تسویه کنند هر دو موجودی 1 را می‌خوانند، هر دو از بررسی عبور می‌کنند و هر دو برای آخرین واحد کالا سفارش ثبت می‌کنند. در پایان این آموزش، یک Test همین وضعیت را برای ده مشتری روی PostgreSQL شبیه‌سازی می‌کند: آن نسخه در هر اجرا چند سفارش برای همان یک واحد پذیرفت.

در پیاده‌سازی زیر، فرایند تسویه هر آنچه را نیاز دارد با دستورهای شرطی درون یک Transaction دریافت می‌کند:

```typescript
@@filename(src/orders/orders.service)
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { cartItems, orderItems, orders, products, type Order, type OrderItem } from '../database/schema.js';

export type OrderWithItems = Order & { items: Omit<OrderItem, 'orderId'>[] };

@Injectable()
export class OrdersService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Turns the user's cart into an order, or throws without changing anything. */
  checkout(userId: string): Promise<OrderWithItems> {
    return this.db.transaction(async (tx) => {
      // Taking the cart is the first statement. A second checkout of the same
      // cart waits for this transaction, then finds it empty.
      const taken = await tx.delete(cartItems).where(eq(cartItems.userId, userId)).returning();
      if (taken.length === 0) {
        throw new ConflictException('Your cart is empty');
      }
      // Lock products in one order across all checkouts, so two of them never deadlock.
      taken.sort((a, b) => a.productId.localeCompare(b.productId));

      const items: Omit<OrderItem, 'orderId'>[] = [];
      for (const { productId, quantity } of taken) {
        // Checks and takes the stock in one statement: no read-then-write window.
        const [product] = await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${quantity}` })
          .where(and(eq(products.id, productId), eq(products.active, true), gte(products.stock, quantity)))
          .returning({ name: products.name, price: products.price });
        if (!product) {
          // Rolls back the whole transaction: the cart and the other products are untouched.
          throw new ConflictException(`Not enough stock for product ${productId}`);
        }
        items.push({ productId, name: product.name, unitPrice: product.price, quantity });
      }

      const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const [order] = await tx.insert(orders).values({ userId, status: 'placed', total }).returning();
      await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId: order.id })));
      return { ...order, items };
    });
  }

  // findMine(), findOne(), cancel() and ship() follow in the next section.
}
```

- **موجودی با یک `UPDATE` واحد بررسی و کسر می‌شود** که بند `WHERE` آن کافی بودن موجودی را بررسی می‌کند. PostgreSQL هنگام به‌روزرسانی ردیف آن را قفل می‌کند، بنابراین `UPDATE` تسویهٔ دوم منتظر Transaction اول می‌ماند و سپس موجودی باقی‌ماندهٔ آن را می‌بیند. وقتی موجودی کافی نباشد، دستور هیچ ردیفی را تغییر نمی‌دهد و چیزی برنمی‌گرداند، و تسویه خطا پرتاب می‌کند.
- **پرتاب خطا همه چیز را Rollback می‌کند.** `transaction()` در [Drizzle](/data/drizzle#drizzle) وقتی Callback آن خطا پرتاب کند، Transaction را Rollback می‌کند؛ بنابراین تسویه‌ای که روی محصول سوم شکست بخورد، موجودی دو محصول اول و کل سبد خرید را به حالت قبل برمی‌گرداند. Nest خطای `ConflictException` را به 409 تبدیل می‌کند.
- **ابتدا `DELETE ... RETURNING` ردیف‌های سبد خرید را حذف و محتوای آن‌ها را برمی‌گرداند.** همین ویژگی فرایند تسویه را در برابر دو بار کلیک کردن ایمن می‌کند: `DELETE` در Request دوم منتظر آزاد شدن Lock روی همان ردیف‌ها از سوی Transaction اول می‌ماند و پس از Commit شدن اولی، سبد خرید را خالی می‌بیند و پاسخ 409 می‌دهد. یک کلیک، یک سفارش، بدون نیاز به مدیریت Idempotency Key.
- **محصولات در هر تسویه با ترتیب یکسانی قفل می‌شوند.** اگر دو سبد خرید حاوی دو محصول یکسان باشند و دو فرایند تسویه محصولات را به ترتیب معکوس یکدیگر قفل کنند، هر Transaction یک ردیف را قفل می‌کند و منتظر آزاد شدن ردیف دیگر می‌ماند. در این صورت PostgreSQL یکی از آن‌ها را به‌دلیل Deadlock متوقف می‌کند. مرتب‌سازی بر اساس شناسهٔ محصول این احتمال را از بین می‌برد. متد `cancel()` در بخش بعد موجودی را به همان ترتیب برمی‌گرداند.
- **قیمت‌ها از `RETURNING` دستور `UPDATE` می‌آیند** تا سفارش قیمت لحظهٔ کسر موجودی را ثبت کند، نه قیمتی را که سبد خرید پیش‌تر نمایش داده بود.
- **هر Query از طریق `tx` اجرا می‌شود.** اگر به‌جای آن، Query روی پایگاه‌دادهٔ تزریق‌شده اجرا شود، از اتصال دیگری در Pool و بیرون از Transaction استفاده می‌کند.

#### لغو و ارسال سفارش‌ها

یک سفارش از `placed` یا توسط مشتری به `cancelled` و یا توسط کارکنان به `shipped` منتقل می‌شود. هر دو به‌روزرسانی شرطی روی وضعیت فعلی هستند، بنابراین اگر مشتری دقیقاً در لحظه‌ای که کارمند سفارش را ارسال می‌کند آن را لغو کند، دقیقاً یکی از آن‌ها موفق می‌شود و دیگری 409 می‌گیرد. لغو سفارش همچنین موجودی را در همان Transaction برمی‌گرداند. ادامهٔ `OrdersService`:

```typescript
@@filename(src/orders/orders.service)
  findMine(userId: string): Promise<Order[]> {
    return this.db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)).limit(100);
  }

  async findOne(userId: string, id: string): Promise<OrderWithItems> {
    const [order] = await this.db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.userId, userId)));
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return { ...order, items: await this.items(this.db, order.id) };
  }

  /** The owner cancels an order that hasn't shipped, and its stock goes back. */
  cancel(userId: string, id: string): Promise<Order> {
    return this.db.transaction(async (tx) => {
      // Conditional: of a cancel and a ship racing for the same order, one wins.
      const [order] = await tx
        .update(orders)
        .set({ status: 'cancelled' })
        .where(and(eq(orders.id, id), eq(orders.userId, userId), eq(orders.status, 'placed')))
        .returning();
      if (!order) {
        return this.refuse(tx, id, userId);
      }
      for (const { productId, quantity } of await this.items(tx, order.id)) {
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${quantity}` })
          .where(eq(products.id, productId));
      }
      return order;
    });
  }

  /** Staff mark a placed order as shipped. */
  async ship(id: string): Promise<Order> {
    const [order] = await this.db
      .update(orders)
      .set({ status: 'shipped' })
      .where(and(eq(orders.id, id), eq(orders.status, 'placed')))
      .returning();
    return order ?? this.refuse(this.db, id);
  }

  private items(db: Pick<NodePgDatabase, 'select'>, orderId: string) {
    return db
      .select({
        productId: orderItems.productId,
        name: orderItems.name,
        unitPrice: orderItems.unitPrice,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      // The order a checkout locks products in, so a cancel never deadlocks with one.
      .orderBy(asc(orderItems.productId));
  }

  /** Why a conditional update changed nothing: 404 if the order isn't there (or isn't theirs), 409 otherwise. */
  private async refuse(db: Pick<NodePgDatabase, 'select'>, id: string, userId?: string): Promise<never> {
    const [order] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(and(eq(orders.id, id), userId ? eq(orders.userId, userId) : undefined));
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    throw new ConflictException(`Order is already ${order.status}`);
  }
}
```

سفارش مشتری دیگر پاسخ 404 می‌گیرد، مانند سفارشی که وجود ندارد. ارسال سفارش به یک Policy دوم نیاز دارد:

```typescript
@@filename(src/orders/order.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class OrderPolicy {
  ship(user: User | null) {
    return user?.role === 'staff';
  }
}
```

Controller آن Policy را روی Route ارسال بررسی می‌کند. سایر Routeها برای هر مشتری واردشده هستند و Queryهای آن‌ها به خود او محدود می‌شوند:

```typescript
@@filename(src/orders/orders.controller)
import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { OrderPolicy } from './order.policy.js';
import { OrdersService } from './orders.service.js';

const orderId = { schema: z.uuid() };

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // Checkout: the cart becomes an order.
  @Can.Anyone()
  @Post()
  checkout(@CurrentUser('id') userId: string) {
    return this.ordersService.checkout(userId);
  }

  @Can.Anyone()
  @Get()
  findMine(@CurrentUser('id') userId: string) {
    return this.ordersService.findMine(userId);
  }

  @Can.Anyone()
  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', orderId) id: string) {
    return this.ordersService.findOne(userId, id);
  }

  @Can.Anyone()
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser('id') userId: string, @Param('id', orderId) id: string) {
    return this.ordersService.cancel(userId, id);
  }

  @Can(OrderPolicy, 'ship')
  @Post(':id/ship')
  @HttpCode(200)
  ship(@Param('id', orderId) id: string) {
    return this.ordersService.ship(id);
  }
}
```

`POST /orders` یک سفارش ایجاد می‌کند و پاسخ 201 می‌دهد. لغو و ارسال، یک سفارش موجود را تغییر می‌دهند، بنابراین پاسخ 200 برمی‌گردانند.

```typescript
@@filename(src/orders/orders.module)
import { Module } from '@nestjs/common';
import { OrderPolicy } from './order.policy.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrderPolicy],
})
export class OrdersModule {}
```

#### امتحان کنید

برنامه را راه‌اندازی کنید:

```bash
$ npm run start:dev
```

یک مشتری و یک کارمند ثبت‌نام کنید و کارمند را مطابق بالا ارتقا دهید. Tokenهای آن‌ها پس از ارتقا همچنان کار می‌کنند، زیرا نقش در هر Request خوانده می‌شود (Tokenها و بدنه‌های Response اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ SAM="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

تنها کارکنان محصول اضافه می‌کنند:

```bash
$ curl localhost:3000/products -H "$ADA" --json '{"name":"Mechanical keyboard","price":12900,"stock":5}'
{"message":"Forbidden","statusCode":403}
$ curl localhost:3000/products -H "$SAM" --json '{"name":"Mechanical keyboard","description":"Hot-swappable switches","price":12900,"stock":5}'
{"id":"afffc03b-9142-4761-be96-84e6da07f8d4","name":"Mechanical keyboard","description":"Hot-swappable switches","price":12900,"stock":5,"active":true,"createdAt":"2026-11-19T20:04:12.673Z"}
$ curl localhost:3000/products -H "$SAM" --json '{"name":"Wrist rest","price":19.99,"stock":1}'
{"message":["price: Invalid input: expected int, received number"],"error":"Bad Request","statusCode":400}
```

سبد خرید را پر و تسویه کنید (همراه با یک تکیه‌گاه مچ دست که به همین روش با قیمت 1999 سنت اضافه شده است):

```bash
$ curl -X PUT localhost:3000/cart/items/afffc03b-9142-4761-be96-84e6da07f8d4 -H "$ADA" --json '{"quantity":2}'
{"items":[{"productId":"afffc03b-9142-4761-be96-84e6da07f8d4","name":"Mechanical keyboard","unitPrice":12900,"quantity":2,"available":true}],"total":25800}
$ curl -X POST localhost:3000/orders -H "$ADA"
{"id":"02ebc117-957f-4566-a2bb-e343afb01854","userId":"ed17ba4e-4d43-4aa4-9116-c6eda67ec2a7","status":"placed","total":27799,"createdAt":"2026-11-19T20:04:25.979Z","items":[{"productId":"afffc03b-...","name":"Mechanical keyboard","unitPrice":12900,"quantity":2},{"productId":"dc51c8f1-...","name":"Wrist rest","unitPrice":1999,"quantity":1}]}
$ curl -X POST localhost:3000/orders -H "$ADA"
{"message":"Your cart is empty","error":"Conflict","statusCode":409}
```

سه کیبورد باقی مانده است. سبد خریدی که چهار عدد بخواهد قابل تسویه نیست و ردیف خود را نگه می‌دارد:

```bash
$ curl -X PUT localhost:3000/cart/items/afffc03b-9142-4761-be96-84e6da07f8d4 -H "$ADA" --json '{"quantity":4}'
$ curl -X POST localhost:3000/orders -H "$ADA"
{"message":"Not enough stock for product afffc03b-9142-4761-be96-84e6da07f8d4","error":"Conflict","statusCode":409}
$ curl localhost:3000/cart -H "$ADA"
{"items":[{"productId":"afffc03b-9142-4761-be96-84e6da07f8d4","name":"Mechanical keyboard","unitPrice":12900,"quantity":4,"available":false}],"total":51600}
```

کارکنان قیمت را افزایش می‌دهند. سفارش همان قیمتی را که هنگام ثبت داشته حفظ می‌کند. لغو آن موجودی‌اش را برمی‌گرداند و تنها یک بار قابل لغو است:

```bash
$ curl -X PATCH localhost:3000/products/afffc03b-9142-4761-be96-84e6da07f8d4 -H "$SAM" --json '{"price":14900}'
$ curl localhost:3000/orders/02ebc117-957f-4566-a2bb-e343afb01854 -H "$ADA"
{"id":"02ebc117-...","status":"placed","total":27799,...,"items":[{"productId":"afffc03b-...","name":"Mechanical keyboard","unitPrice":12900,"quantity":2},...]}
$ curl -X POST localhost:3000/orders/02ebc117-957f-4566-a2bb-e343afb01854/cancel -H "$ADA"
{"id":"02ebc117-957f-4566-a2bb-e343afb01854","userId":"ed17ba4e-4d43-4aa4-9116-c6eda67ec2a7","status":"cancelled","total":27799,"createdAt":"2026-11-19T20:04:25.979Z"}
$ curl -X POST localhost:3000/orders/02ebc117-957f-4566-a2bb-e343afb01854/cancel -H "$ADA"
{"message":"Order is already cancelled","error":"Conflict","statusCode":409}
```

یک مشتری نمی‌تواند سفارشی را ارسال کند (403)، کارکنان نمی‌توانند سفارش لغوشده را ارسال کنند (409) و مشتری دیگر برای آن پاسخ 404 می‌گیرد.

#### Test کردن

تضمین‌های مهم در اینجا به Concurrency مربوط می‌شوند و یک پایگاه‌دادهٔ درون‌پردازشی مانند PGlite تنها یک اتصال دارد که در آن Requestها هرگز واقعاً رقابت نمی‌کنند. بنابراین این Testها روی یک PostgreSQL Server واقعی از طریق Connection Pool اجرا می‌شوند، درحالی‌که `app.inject()` Requestها را هم‌زمان ارسال می‌کند. یک پایگاه‌دادهٔ اختصاصی برای آن‌ها بسازید، زیرا Testها جدول‌ها را Truncate می‌کنند:

```typescript
@@filename(test/checkout.e2e-spec)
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
import { products, users } from '../src/database/schema.js';
import type { Role } from '../src/users/user.js';

// A real PostgreSQL with a pool, so concurrent checkouts really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Shop API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  let app: NestNodeApplication;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, products, refresh_tokens CASCADE`);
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

  async function createProduct(stock: number) {
    const res = await app.inject({
      method: 'POST',
      url: '/products',
      headers: await signUp(`staff-${crypto.randomUUID()}@example.com`, 'staff'),
      payload: { name: 'Limited edition keycaps', price: 9900, stock },
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ id: string }>().id;
  }

  it('lets only staff edit the catalog', async () => {
    const payload = { name: 'Desk mat', price: 2500, stock: 10 };
    const customer = await signUp('customer@example.com');
    expect((await app.inject({ method: 'POST', url: '/products', payload })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/products', headers: customer, payload })).statusCode).toBe(403);
  });

  it('sells the last unit exactly once', async () => {
    const productId = await createProduct(1);
    const buyers = await Promise.all(Array.from({ length: 10 }, (_, i) => signUp(`buyer${i}@example.com`)));
    for (const headers of buyers) {
      await app.inject({ method: 'PUT', url: `/cart/items/${productId}`, headers, payload: { quantity: 1 } });
    }

    const results = await Promise.all(buyers.map((headers) => app.inject({ method: 'POST', url: '/orders', headers })));

    expect(results.map((res) => res.statusCode).sort()).toEqual([201, ...Array(9).fill(409)]);
    const [{ stock }] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, productId));
    expect(stock).toBe(0);
  });

  it('places one order when the same cart is checked out twice at once', async () => {
    const productId = await createProduct(10);
    const headers = await signUp('double-click@example.com');
    await app.inject({ method: 'PUT', url: `/cart/items/${productId}`, headers, payload: { quantity: 2 } });

    const results = await Promise.all([1, 2].map(() => app.inject({ method: 'POST', url: '/orders', headers })));

    expect(results.map((res) => res.statusCode).sort()).toEqual([201, 409]);
    const orders = await app.inject({ method: 'GET', url: '/orders', headers });
    expect(orders.json()).toHaveLength(1);
  });

  it('puts the stock back when an order is cancelled', async () => {
    const productId = await createProduct(3);
    const headers = await signUp('cancel@example.com');
    await app.inject({ method: 'PUT', url: `/cart/items/${productId}`, headers, payload: { quantity: 3 } });
    const order = (await app.inject({ method: 'POST', url: '/orders', headers })).json<{ id: string }>();

    const cancelled = await app.inject({ method: 'POST', url: `/orders/${order.id}/cancel`, headers });
    expect(cancelled.json()).toMatchObject({ status: 'cancelled' });
    const product = await app.inject({ method: 'GET', url: `/products/${productId}` });
    expect(product.json()).toMatchObject({ stock: 3 });
    expect((await app.inject({ method: 'POST', url: `/orders/${order.id}/cancel`, headers })).statusCode).toBe(409);
  });
});
```

پایگاه‌دادهٔ Test را یک بار بسازید و سپس مجموعهٔ Test را اجرا کنید:

```bash
$ docker exec shop-db psql -U postgres -c "CREATE DATABASE shop_test"
$ TEST_DATABASE_URL=postgres://postgres:shop@localhost:5432/shop_test npm run test:e2e

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

`UPDATE` موجودی در `checkout()` را با خواندن، بررسی در JavaScript و نوشتن جایگزین کنید تا ببینید مورد «sells the last unit exactly once» شکست می‌خورد: برای چند نفر از ده مشتری سفارش ثبت می‌شود.

[Test مربوط به Refresh Token Store](/tutorials/rest-api-jwt-authentication#test-it) در آموزش JWT، اینجا بدون تغییر قابل استفاده است. هر دو فایل Test جدول‌های همان پایگاه‌داده را Truncate می‌کنند، بنابراین آن‌ها را یکی پس از دیگری با `npm run test:e2e -- --no-file-parallelism` اجرا کنید.

#### چک‌لیست Production

تمام موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا نیز صدق می‌کند. به‌طور خاص برای فروشگاه:

- **اندازهٔ Connection Pool را برای تسویه تنظیم کنید.** هر تسویه در طول Transaction خود یک اتصال نگه می‌دارد و تسویه‌های یک محصول پرطرفدار روی Row Lock آن صف می‌کشند. Transactionها را کوتاه نگه دارید: در `checkout()` تنها انتظار برای پاسخ پایگاه‌داده است و بهتر است همین‌طور بماند. سرویس‌دهندهٔ پرداخت را پیش از Transaction یا پس از آن فراخوانی کنید و هرگز این کار را درون Transaction انجام ندهید.
- **پرداخت را با یک Idempotency Key انجام دهید.** تکرار یک تسویه ایمن است زیرا سبد خرید پس از بار اول خالی شده است. اما تکرار درخواست پرداخت باعث می‌شود مبلغ دو بار از حساب مشتری کسر شود. API سرویس‌دهنده یک کلید می‌پذیرد؛ شناسهٔ سفارش را ارسال کنید. برای ایمن کردن Endpoint پرداخت خودتان در برابر تلاش مجدد، بخش [Idempotency Keyها](/reliability/idempotency) را ببینید.
- **هرگز به قیمتی که از Client می‌آید اعتماد نکنید.** قیمت‌های سفارش در لحظهٔ تسویه از جدول `products` می‌آیند. این پیاده‌سازی طوری طراحی شده است که اگر Client قیمت یا جمع کل را بفرستد، آن را نادیده بگیرد؛ هنگام افزودن تخفیف‌ها نیز همین رویکرد را حفظ کنید.
- **همچنان به‌جای حذف محصولات، آن‌ها را غیرفعال کنید.** اقلام سفارش به آن‌ها ارجاع می‌دهند.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. سپس تسویه را زیر نظر بگیرید: انتظارهای Lock روی یک محصول پرطرفدار به‌صورت تسویه‌های کند دیده می‌شوند نه خطا. [NestJS Observe](/observability/overview) هر Request را با Trace مربوط به Spanهای آن (از جمله دستورهای SQL) و p95 Latency به‌ازای هر Route ثبت می‌کند، بنابراین کند شدن تسویه در زمان فروش ویژه پیش از شکایت مشتریان قابل مشاهده است.
- **برای حساب‌های کارکنان Two-Factor Authentication فعال کنید.** Token یک کارمند می‌تواند قیمت‌های کاتالوگ را بازنویسی کند. بخش [افزودن Two-Factor Authentication](/security/authentication#افزودن-two-factor-authentication) را ببینید و آن را با `@Authenticate()` روی Routeهای کارکنان الزامی کنید.

#### گام‌های بعدی

- دریافت پرداخت‌ها و علامت‌گذاری سفارش‌ها به‌عنوان پرداخت‌شده از طریق Webhook سرویس‌دهنده: [پذیرش پرداخت‌ها با Webhookها](/tutorials/payments-webhooks).
- ارسال تأییدیهٔ سفارش‌ها بیرون از Request: [ایمیل](/application/mail) و [Queueها](/application/queues). برای ارسال یک رویداد تنها پس از Commit شدن Transaction سفارش، از [Transactional Outbox](/reliability/outbox) استفاده کنید.
- امکان مشاهدهٔ دسترسی‌های هر سفارش توسط مشتریان یا دادن نقش‌های دقیق‌تر به کارکنان: [Authorization](/security/authorization).
- مشاهدهٔ تسویه‌های کند و انتظارهای Lock در Production، Request به Request: [Observability](/observability/overview).
