### Authorization

پکیج `@nestjs/authorization` مجوزها را به‌صورت **Policyها** بیان می‌کند: کلاس‌هایی که متد‌های آن‌ها به پرسش «آیا این کاربر مجاز به انجام این کار است؟» پاسخ می‌دهند. هر Policy یک Provider معمولی است؛ بنابراین می‌تواند Serviceها را تزریق کند و هر بررسی در برابر متد Policy فراخوانی‌شده به‌صورت ایستا Type-Check می‌شود. Policyها با هر ساختار داده‌ای، از جمله اشیای ساده‌ای که Prisma، Drizzle و Kysely برمی‌گردانند، کار می‌کنند.

> info **نکته** برای دیدن Policyها در برنامه‌های کامل، راهنمای [ساخت Backend فروشگاه آنلاین در Node.js](/tutorials/ecommerce-backend) را دنبال کنید که در آن تنها کارکنان کاتالوگ را ویرایش می‌کنند، یا [ساخت API مدیریت پروژه در Node.js](/tutorials/project-management-api) که در آن مجوزها Record به Record بررسی می‌شوند.

در این آموزش، مجوزها را به API یک فروشگاه آنلاین غذا و لوازم گربه اضافه می‌کنید:

- مهمان‌ها و مشتریان محصولات منتشرشده را مرور می‌کنند. کارکنان پیش‌نویس‌ها را نیز می‌بینند و تنها کارکنان کاتالوگ را ویرایش می‌کنند.
- مشتریان تنها سفارش‌های خود را می‌بینند. کارکنان همهٔ سفارش‌ها را می‌بینند.
- تنها کارکنان می‌توانند سفارش‌ها را بازپرداخت کنند، آن هم فقط سفارش‌های پرداخت‌شده و تا سقفی که بخش مالی برای هر فرد تعیین کرده است. هیچ‌کس نمی‌تواند سفارشی را که ارسال شده بازپرداخت کند.
- مدیران سیستم کاتالوگ را بدون محدودیت مدیریت می‌کنند.

در این آموزش می‌بینید که هر نوع بررسی را کجا باید انجام دهید (روی Route یا در Service)، در صورت رد دسترسی چه زمانی کد 401 و چه زمانی کد 403 برگردانده می‌شود و چگونه می‌توانید Policyها را تست کنید.

#### پیش‌نیازها

این آموزش ادامهٔ آموزش [Authentication](/security/authentication) است: فروشگاه کاربران خود را با `@nestjs/authentication` وارد می‌کند و در این صفحه مشخص می‌کنید که کاربران مجاز به انجام چه کارهایی هستند. پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/authorization
```

اگر از ابتدا شروع می‌کنید، فایل‌های زیر حاوی کد ورود مورد نیاز این آموزش هستند. این کد از برنامهٔ آموزش Authentication پس از مرحلهٔ [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) گرفته شده و فقط بخش ورود به اپلیکیشن موبایل (دریافت Bearer Token در ازای رمز عبور) در آن باقی مانده است. کاربر همچنان یک شیء ساده است، درست مانند آنچه ORM شما برمی‌گرداند:

```typescript
@@filename(src/users/user)
export type Role = 'customer' | 'staff' | 'admin';

export interface User {
  id: string;
  email: string;
  /** Whether the owner proved the address to us, e.g. by using a magic link. */
  emailVerified: boolean;
  roles: Role[];
}
```

چهار حساب نمایشی جایگزین جدول کاربران می‌شوند: دو مشتری (Alice و Bob)، یک کارمند (Sam) و Ada که هم کارمند و هم مدیر سیستم است. شناسه‌های آن‌ها ثابت هستند تا سفارش‌های نمایشی و تست‌ها بتوانند به آن‌ها ارجاع دهند:

```typescript
@@filename(src/users/demo-users)
import type { User } from './user.js';

/**
 * The demo accounts. They all sign in with the password "catnip4all", and the
 * seeded orders refer to their ids.
 */
export const alice: User = {
  id: '1f794c55-472e-42b9-8913-4114964ed6fb',
  email: 'alice@example.com',
  emailVerified: true,
  roles: ['customer'],
};

export const bob: User = {
  id: 'fc27b5c1-62b5-494e-9924-28a66d387fd1',
  email: 'bob@example.com',
  emailVerified: true,
  roles: ['customer'],
};

export const sam: User = {
  id: '208a223b-3503-4255-83e7-22d290e331c3',
  email: 'sam@example.com',
  emailVerified: true,
  roles: ['staff'],
};

export const ada: User = {
  id: 'ae34ca97-f82b-49ab-b332-8808f3b0e240',
  email: 'ada@example.com',
  emailVerified: true,
  roles: ['staff', 'admin'],
};

export const demoUsers = [alice, bob, sam, ada];
```

`UsersRepository` همان نسخهٔ آموزش Authentication با دو متد مورد نیاز این صفحه است. این کلاس حساب‌های نمایشی را هنگام راه‌اندازی Seed می‌کند و تنها اشیای `User` از آن خارج می‌شوند: Hashهای رمز عبور درون آن باقی می‌مانند.

```typescript
@@filename(src/users/users.repository)
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { demoUsers } from './demo-users.js';
import type { User } from './user.js';

interface UserRow extends User {
  passwordHash: string | null;
}

/**
 * In-memory stand-in for your data layer (Prisma, Drizzle, TypeORM, ...).
 * Only `User` objects leave this class: password hashes stay inside.
 */
@Injectable()
export class UsersRepository implements OnModuleInit {
  private readonly rows = new Map<string, UserRow>();

  constructor(private readonly passwordHasher: PasswordHasher) {}

  async onModuleInit() {
    // Seeds the demo accounts, all with the password "catnip4all".
    const passwordHash = await this.passwordHasher.hash('catnip4all');
    for (const user of demoUsers) {
      this.rows.set(user.id, { ...user, passwordHash });
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = this.rows.get(id);
    return row ? toUser(row) : null;
  }

  /** For password sign-in only. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
    const row = this.findRow(email);
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  private findRow(email: string) {
    const normalized = normalize(email);
    return [...this.rows.values()].find((row) => row.email === normalized);
  }
}

const normalize = (email: string) => email.trim().toLowerCase();
const toUser = ({ id, email, emailVerified, roles }: UserRow): User => ({ id, email, emailVerified, roles: [...roles] });
```

```typescript
@@filename(src/users/users.module)
import { Module } from '@nestjs/common';
import { UsersRepository } from './users.repository.js';

@Module({
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
```

Tokenها همان‌هایی هستند که آموزش Authentication برای اپلیکیشن موبایل خود صادر می‌کند: JWT Access Tokenهای کوتاه‌مدتی که یک بار در گزینه‌های `accessToken` ارسالی از Module ریشه به `AuthenticationModule` در زیر تعریف شده‌اند. Secret امضا همان `JWT_SECRET` از فایل `.env` آموزش Authentication با دست‌کم 32 بایت است:

```bash
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

> info **نکته** این آموزش برای کوتاه ماندن، مستقیماً `process.env` را می‌خواند. در یک برنامهٔ واقعی، متغیرهای محیطی را از طریق [`@nestjs/config`](/application/configuration) با یک Validation Schema بارگذاری کنید تا نبود یک Secret برنامه را در زمان راه‌اندازی متوقف کند، و آن را از `ConfigService` بخوانید.

`JwtAuth` مقدار Bearer Token را با گزینه‌های `accessToken` اعتبارسنجی می‌کند و کاربر Token را بارگذاری می‌کند. این کلاس از درون سازندهٔ خود در `AuthenticationRegistry` ثبت می‌شود که راه مطلع شدن Guard از آن است:

```typescript
@@filename(src/auth/jwt-auth.provider)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    // The key, issuer and audience come from the `accessToken` options.
    super({ realm: 'store' });
    // Adds this provider to the chain the guard runs for every request.
    registry.registerProvider(this);
  }

  // Called after the signature and claims checked out.
  // Returning null (the user was deleted) rejects the token.
  validate({ sub }: JwtClaims) {
    return sub ? this.usersRepository.findById(sub) : null;
  }
}
```

`CredentialsService` رمز عبور را با استفاده از `PasswordHasher` این پکیج با Hash ذخیره‌شده مقایسه می‌کند و چه ایمیل ثبت نشده باشد و چه رمز عبور نادرست باشد، در مدت‌زمان یکسان `null` برمی‌گرداند:

```typescript
@@filename(src/auth/credentials.service)
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** The user, or `null` when the email or the password is wrong. */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(email);
    // With no account (or no password), verify() checks a dummy hash, so the
    // response time does not reveal which emails are registered.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found?.passwordHash) {
      return null;
    }
    return found.user;
  }
}
```

`TokensController` ایمیل و رمز عبور را با Tokenها مبادله می‌کند. Body مربوط به Request آن با هر ابزاری که برنامهٔ شما از قبل استفاده می‌کند اعتبارسنجی می‌شود. هر DTO در این صفحه به دو شکل، به‌صورت کلاس همراه با Decoratorها و به‌صورت Zod Schema، آمده است؛ بنابراین سبکی را که دارید انتخاب کنید و از نمونه کد دیگر بگذرید:

```typescript
@@filename(src/auth/auth.dto)
import { IsEmail, IsString } from 'class-validator';

export class SignInDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
import { z } from 'zod';

export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});
export type SignInDto = z.infer<typeof signInSchema>;
```

`TokenService.issue()` یک Access Token با همان گزینه‌های `accessToken` امضا می‌کند و آن را همراه با یک Refresh Token برمی‌گرداند:

```typescript
@@filename(src/auth/tokens.controller)
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { SignInDto } from './auth.dto.js';
import { CredentialsService } from './credentials.service.js';

@Public()
@Controller('auth/token')
export class TokensController {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly tokenService: TokenService,
  ) {}

  @Post()
  @HttpCode(200)
  async issue(@Body() body: SignInDto) {
    const user = await this.credentialsService.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokenService.issue(user.id, {
      method: 'password',
      // `amr` goes into this access token and into every refreshed one.
      claims: { amr: ['pwd'] },
    });
  }
}
```

با Zod Schema، پارامتر Body به‌جای کلاس، Schema خود را اعلام می‌کند:

```typescript
@@filename(src/auth/tokens.controller)
import { signInSchema, type SignInDto } from './auth.schemas.js';
// ...
@Post()
@HttpCode(200)
async issue(@Body({ schema: signInSchema }) body: SignInDto) {
  // ...
}
```

> info **نکته** DTOها تنها توسط یک Validation Pipe اعمال می‌شوند: `ValidationPipe` را به‌صورت سراسری، به‌عنوان یک Provider از نوع `APP_PIPE` در `AppModule` یا با `useGlobalPipes()` در `main.ts` متصل کنید. با Zod Schemaها، به‌جای آن `StandardSchemaValidationPipe` را به همین شکل متصل کنید. هر برنامه از یکی از این دو استفاده می‌کند. صفحهٔ [اعتبارسنجی](/application/validation) گزینه‌های هر یک را دارد.

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { TokensController } from './tokens.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [TokensController],
  providers: [JwtAuth, CredentialsService],
})
export class AuthModule {}
```

Authentication شیء `User` واردشده را روی `request.user` قرار می‌دهد و `@CurrentUser()` آن را در یک Handler تزریق می‌کند. این تمام چیزی است که Authorization از آن نیاز دارد.

#### ثبت Authorization Module

`AuthorizationModule` را کنار `AuthenticationModule` در Module ریشه وارد کنید. `AuthenticationModule` همانند آموزش Authentication با گزینه‌های `accessToken` ثبت می‌شود؛ `JwtAuth` یک Provider در `AuthModule` است:

```typescript
@@filename(src/app.module)
import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    // Authentication first: its guard sets request.user, which authorization reads.
    AuthenticationModule.forRootAsync({
      useFactory: () => ({
        accessToken: {
          key: process.env.JWT_SECRET!,
          issuer: 'https://api.example.com',
          audience: 'mobile-app',
          ttl: '15m',
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    AuthModule,
  ],
})
export class AppModule {}
```

`forRoot()` این Module را به‌صورت سراسری ثبت می‌کند و سه کار انجام می‌دهد:

- `AuthorizationService` را ارائه می‌دهد که هرجا کد مجوزی را بررسی می‌کند آن را تزریق می‌کنید.
- `AuthorizationGuard` را به‌عنوان Guard سراسری ثبت می‌کند. این Guard، Decorator `@Can()` را که در مرحلهٔ بعد اضافه می‌کنید اعمال می‌کند و **به‌صورت پیش‌فرض دسترسی را رد می‌کند**: یک Handler تنها زمانی اجرا می‌شود که بررسی‌ای اعلام کند؛ با `@Can()`، با `@Can.Anyone()` یا با `@Public()` از `@nestjs/authentication` که معادل `@Can.Anyone()` محسوب می‌شود. `POST /auth/token` دارای `@Public()` است؛ بنابراین همچنان کار می‌کند.
- هر رد دسترسی گزارش‌شده توسط یک Service را به کد 401 یا 403 تبدیل می‌کند، همان‌طور که بخش [تفکیک مهمان‌ها از کاربران فاقد مجوز و نمایش مجوزها](/security/authorization#تفکیک-مهمانها-از-کاربران-فاقد-مجوز-و-نمایش-مجوزها) توضیح می‌دهد.

بنابراین اگر `@Can()` روی یک Route فراموش شود، آن Route بسته است نه باز. در زمان راه‌اندازی، Module تمام Handlerهایی را که به این شکل رد خواهد کرد در Log ثبت می‌کند تا آن فهرست نقطهٔ شروع مهاجرت باشد. بخش [مرجع](/security/authorization#مرجع) قواعد کامل را دارد.

هر دو پکیج یک Guard سراسری ثبت می‌کنند و **ترتیب Import اهمیت دارد**. Nest Guardهای سراسری را به ترتیبی اجرا می‌کند که Moduleها را پیمایش می‌کند؛ بنابراین `AuthenticationModule` باید اول بیاید. در ترتیب برعکس، Authorization Guard پیش از آنکه چیزی `request.user` را تنظیم کند اجرا می‌شود؛ در نتیجه هر بررسی `@Can()` یک مهمان می‌بیند و یک کارمند واردشده روی Route مخصوص کارکنان کد 401 می‌گیرد. `AuthorizationModule` این ترتیب را در زمان راه‌اندازی بررسی می‌کند: `AuthenticationGuard` را از روی علامتی که در Guard وجود دارد تشخیص می‌دهد و اگر آن Guard دوم بیاید، برنامه از راه‌اندازی خودداری می‌کند و خطایی با نام هر دو Guard و راه‌حل آن نمایش می‌دهد.

> warning **هشدار** سایر Guardهای Authentication، مانند زیرکلاس `AuthGuard()` در Passport، چنین علامتی ندارند؛ بنابراین بررسی تنها از روی نام کلاس آن‌ها انجام می‌شود. اگر ترتیب ثبت Guardها اشتباه باشد، خطایی در Log ثبت می‌شود، برنامه راه‌اندازی می‌شود و هر بررسی `@Can()` با کاربران واردشده مانند مهمان برخورد می‌کند. این نوع Guard را با `APP_GUARD` ثبت کنید، نه با `app.useGlobalGuards()`: Nest ابتدا تمام `APP_GUARD`ها و سپس Guardهایی را اجرا می‌کند که با این متد ثبت شده‌اند. در نتیجه این Guardها همیشه پس از Authorization Guard اجرا می‌شوند و هنگام بررسی ترتیب Guardها قابل شناسایی نیستند.

> info **نکته** Guard کاربر را از `request.user` و از محل‌های متناظر برای WebSocketها، Microserviceها و GraphQL می‌خواند. با `@nestjs/authentication`، روی یک WebSocket یا Socket مربوط به `graphql-ws`، Guard کاربر هر پیام یا عملیات را جداگانه می‌خواند، نه کاربر کل Socket را، همان‌طور که بخش [مرجع](/security/authorization#مرجع) توضیح می‌دهد. اگر Authentication شما کاربر را جای دیگری ذخیره می‌کند، یک تابع `getUser` به `forRoot()` ارسال کنید یا در صورتی که به یک Provider نیاز دارد آن را از Factory مربوط به `forRootAsync()` برگردانید. اگر به‌جای Guard سراسری با `@UseGuards()` احراز هویت می‌کنید، `globalGuard: false` ارسال کنید و `AuthorizationGuard` را پس از Authentication Guard خود فهرست کنید.

#### نوشتن یک Policy برای محصولات

محصولات نیز همانند آموزش Authentication اشیای ساده‌ای هستند که با یک Slug شناسایی می‌شوند و قیمت آن‌ها به سنت است:

```typescript
@@filename(src/products/product)
export interface Product {
  /** A slug, such as `salmon-kibble-2kg`. */
  id: string;
  name: string;
  /** In cents. */
  price: number;
  published: boolean;
}

export type ProductInput = Omit<Product, 'id'>;
```

یک Policy کلاسی است که Decorator `@Policy()` روی آن قرار گرفته است. هر متدی که پارامتر اول آن کاربر باشد و `boolean` یا `Promise<boolean>` برگرداند یک **Ability** است. تنها مقدار صریح `true` اجازهٔ عبور می‌دهد. هر مقدار دیگری، حتی یک مقدار Truthy، دسترسی را رد می‌کند.

```typescript
@@filename(src/products/product.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Product } from './product.js';

const isStaff = (user: User | null) => !!user?.roles.includes('staff');

@Policy()
export class ProductPolicy {
  // `null` is a guest. Everyone sees published products; staff also see drafts.
  view(user: User | null, product: Product) {
    return product.published || isStaff(user);
  }

  viewDrafts(user: User | null) {
    return isStaff(user);
  }

  create(user: User | null) {
    return isStaff(user);
  }

  update(user: User | null) {
    return isStaff(user);
  }
}
```

نوع پارامتر کاربر یک تصمیم طراحی است. `User | null` یعنی این Ability برای مهمان‌ها نیز که با مقدار `null` وارد می‌شوند اجرا می‌شود. مهمان‌ها می‌توانند کاتالوگ را مرور کنند؛ بنابراین تمام Abilityها در اینجا `null` را می‌پذیرند و `view` و `viewDrafts` به مهمان‌ها پاسخ واقعی می‌دهند.

`ProductsService` به دو شکل از Policy استفاده می‌کند. `can()` به `true` یا `false` Resolve می‌شود؛ اینجا تعیین می‌کند آیا فهرست شامل پیش‌نویس‌ها نیز باشد یا نه. وقتی Ability دسترسی را رد می‌کند، `authorize()` خطا پرتاب می‌کند. به همین دلیل `findOne()` هرگز یک پیش‌نویس را به کسی که مجاز به دیدنش نیست برنگرداند.

```typescript
@@filename(src/products/products.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Product, ProductInput } from './product.js';
import { ProductPolicy } from './product.policy.js';

@Injectable()
export class ProductsService {
  // Stands in for your products table.
  private readonly products: Product[] = [
    { id: 'salmon-kibble-2kg', name: 'Salmon kibble, 2 kg', price: 2499, published: true },
    { id: 'clumping-litter-10l', name: 'Clumping litter, 10 l', price: 1599, published: true },
    { id: 'heated-cat-bed', name: 'Heated cat bed', price: 5499, published: false },
  ];

  constructor(private readonly authorizationService: AuthorizationService) {}

  async findAll(user: User | null) {
    const withDrafts = await this.authorizationService.can(ProductPolicy, 'viewDrafts', user);
    return withDrafts ? this.products : this.products.filter((product) => product.published);
  }

  async findOne(user: User | null, id: string) {
    const product = this.find(id);
    await this.authorizationService.authorize(ProductPolicy, 'view', user, product);
    return product;
  }

  create(input: ProductInput) {
    const product = { ...input, id: slug(input.name) };
    this.products.push(product);
    return product;
  }

  update(id: string, changes: Partial<ProductInput>) {
    return Object.assign(this.find(id), changes);
  }

  remove(id: string) {
    this.products.splice(this.products.indexOf(this.find(id)), 1);
  }

  private find(id: string) {
    const product = this.products.find((product) => product.id === id);
    if (!product) {
      throw new NotFoundException();
    }
    return product;
  }
}

/** `Sisal scratching post` → `sisal-scratching-post`. */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
```

ساخت و به‌روزرسانی محصولات به یک Record خاص وابسته نیست؛ بنابراین آن بررسی‌ها روی Route قرار می‌گیرند. Body آن Routeها DTOهایی به‌صورت کلاس یا Zod Schema هستند؛ یک به‌روزرسانی هر زیرمجموعه‌ای از فیلدهای یک محصول جدید را می‌پذیرد:

```typescript
@@filename(src/products/products.dto)
import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsPositive, IsString, MinLength } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsPositive()
  price: number;

  @IsBoolean()
  published: boolean;
}

/** Any subset of the fields above. */
export class UpdateProductDto extends PartialType(CreateProductDto) {}
```

```typescript
@@filename(src/products/products.schemas)
import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().min(1),
  price: z.number().positive(),
  published: z.boolean(),
});
export type CreateProductDto = z.infer<typeof createProductSchema>;

/** Any subset of the fields above. */
export const updateProductSchema = createProductSchema.partial();
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
```

`@Can(ProductPolicy, 'create')` باعث می‌شود Guard پیش از اجرای Handler متد `create(user)` را فراخوانی کند:

```typescript
@@filename(src/products/products.controller)
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import { ProductPolicy } from './product.policy.js';
import { CreateProductDto, UpdateProductDto } from './products.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Authenticate({ optional: true })
  @Can.Anyone()
  findAll(@CurrentUser() user: User | null) {
    return this.productsService.findAll(user);
  }

  @Get(':id')
  @Authenticate({ optional: true })
  @Can.Anyone()
  findOne(@CurrentUser() user: User | null, @Param('id') id: string) {
    return this.productsService.findOne(user, id);
  }

  @Post()
  @Can(ProductPolicy, 'create')
  create(@Body() input: CreateProductDto) {
    return this.productsService.create(input);
  }

  @Patch(':id')
  @Can(ProductPolicy, 'update')
  update(@Param('id') id: string, @Body() changes: UpdateProductDto) {
    return this.productsService.update(id, changes);
  }
}
```

با Zod Schemaها، پارامترهای Body به‌جای کلاس، Schema خود را اعلام می‌کنند:

```typescript
@@filename(src/products/products.controller)
import { createProductSchema, updateProductSchema, type CreateProductDto, type UpdateProductDto } from './products.schemas.js';
// ...
@Post()
@Can(ProductPolicy, 'create')
create(@Body({ schema: createProductSchema }) input: CreateProductDto) {
  return this.productsService.create(input);
}

@Patch(':id')
@Can(ProductPolicy, 'update')
update(@Param('id') id: string, @Body({ schema: updateProductSchema }) changes: UpdateProductDto) {
  return this.productsService.update(id, changes);
}
```

اینکه آیا یک Route مهمان‌ها را می‌پذیرد تصمیم Authentication است، نه Policy. Routeهای خواندن از `@Authenticate()` با `optional: true` استفاده می‌کنند: Request دارای Token معتبر کاربر خود را می‌گیرد و Request بدون Token با `null` ادامه می‌دهد که `@CurrentUser()` آن را تزریق می‌کند. بدون این Decorator، مهمان‌ها پیش از اجرای هر Policy کد 401 می‌گرفتند. در عوض با `@Public()`، Authentication به‌کلی Token را نادیده می‌گرفت و Sam به‌عنوان مهمان مرور می‌کرد و هرگز پیش‌نویس‌ها را نمی‌دید.

Routeهای خواندن بررسی را در Service انجام می‌دهند؛ بنابراین `@Can.Anyone()` اعلام می‌کنند: هر کسی که Authentication به او اجازهٔ عبور دهد می‌تواند آن‌ها را فراخوانی کند و `ProductsService` تصمیم می‌گیرد هر فراخوانی‌کننده چه چیزی ببیند. بدون آن، Guard آن‌ها را رد می‌کرد.

`@Can()` به‌صورت ایستا Type-Check می‌شود. یک Ability با املای نادرست Compile نمی‌شود:

```typescript
@Post()
@Can(ProductPolicy, 'craete')
// error TS2345: Argument of type '"craete"' is not assignable to parameter of type '"create" | "update" | "view" | "viewDrafts"'.
create(@Body() input: CreateProductDto) {}
```

خطا Abilityهایی را فهرست می‌کند که روی یک Route کار می‌کنند: آن‌هایی که پارامتر کاربرشان `null` را می‌پذیرد، زیرا Guard نمی‌تواند بداند آیا یک Route کاربر دارد یا نه. `view` یکی از آن‌ها است، اما `@Can(ProductPolicy, 'view')` همچنان Compile نمی‌شود (`Expected 3 arguments, but got 2`): متد `view` محصول را نیز می‌گیرد و Guard محصولی برای ارسال ندارد. بررسی‌هایی که به یک Record نیاز دارند به Service تعلق دارند، مانند `findOne()`. بررسی‌ای که تنها به یک شناسه از URL نیاز دارد می‌تواند روی Route بماند، همان‌طور که بخش [بررسی یک پارامتر Route](/security/authorization#بررسی-یک-پارامتر-route) نشان می‌دهد.

در نهایت، Policy را به‌عنوان یک Provider در Feature Module خودش ثبت کنید:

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

`ProductsModule` را به `imports` در `AppModule` اضافه کنید. `@Policy()` کلاس را قابل تزریق نیز می‌کند و Authorization Module تمام Policy Providerهای برنامه را، هرجا که ثبت شده باشند، کشف می‌کند. به‌عنوان جایگزین، Policyها را در گزینهٔ `policies` در `AuthorizationModule.forRoot()` فهرست کنید.

> info **نکته** اگر یک `@Can()` به Policy ثبت‌نشده‌ای اشاره کند، برنامه از راه‌اندازی خودداری می‌کند و خطا نام Handler را اعلام می‌کند.

#### بررسی سفارش‌ها Record به Record

سفارش همان نسخهٔ آموزش Authentication است: از طریق `userId` به یک مشتری تعلق دارد و چند وضعیت را طی می‌کند:

```typescript
@@filename(src/orders/order)
export interface OrderItem {
  productId: string;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  /** In cents. */
  total: number;
  status: 'pending' | 'paid' | 'shipped' | 'refunded';
}
```

اینکه آیا Alice مجاز به دیدن یکی از سفارش‌های Bob است به همان سفارش وابسته است؛ بنابراین این Abilityها سفارش را به‌عنوان آرگومان دوم دریافت می‌کنند:

```typescript
@@filename(src/orders/order.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Order } from './order.js';

@Policy()
export class OrderPolicy {
  viewAll(user: User) {
    return user.roles.includes('staff');
  }

  // Customers see their own orders; staff see everyone's.
  view(user: User, order: Order) {
    return order.userId === user.id || user.roles.includes('staff');
  }

  // Staff refund paid orders. Pending, shipped and refunded orders
  // can't be refunded by anyone.
  refund(user: User, order: Order) {
    return user.roles.includes('staff') && order.status === 'paid';
  }
}
```

این Abilityها `User` می‌گیرند، نه `User | null`. تمام Routeهای سفارش‌ها نیازمند یک کاربر واردشده هستند و Abilityهایی که تنها Serviceها آن‌ها را فراخوانی می‌کنند می‌توانند این را اعلام کنند. در این صورت Compiler فراخوانی‌کنندگان را ملزم می‌کند پیش از بررسی، احتمال نبود کاربر را منتفی کنند.

چهار سفارش نمایشی جایگزین جدول سفارش‌ها می‌شوند، با شناسه‌های ثابت مانند حساب‌های نمایشی: Alice یک سفارش پرداخت‌شده و یک سفارش ارسال‌شده دارد، و Bob یک سفارش پرداخت‌شده شامل پنج کیسه غذای خشک با طعم سالمون (124.95، که در بخش [تزریق یک Service در یک Policy](/security/authorization#تزریق-یک-service-در-یک-policy) اهمیت دارد) و یک سفارش در انتظار دارد:

```typescript
@@filename(src/orders/demo-orders)
import { alice, bob } from '../users/demo-users.js';
import type { Order } from './order.js';

/** The demo orders: Alice has a paid and a shipped one, Bob a paid and a pending one. */
export const alicePaid: Order = {
  id: 'b69f25e7-db50-4abe-86d3-2ef2bd148009',
  userId: alice.id,
  items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }],
  total: 2499,
  status: 'paid',
};

export const aliceShipped: Order = {
  id: 'd626a0c1-4122-4f83-ab7a-b009c26f35c7',
  userId: alice.id,
  items: [{ productId: 'clumping-litter-10l', quantity: 1 }],
  total: 1599,
  status: 'shipped',
};

export const bobPaid: Order = {
  id: '0ea8343b-879d-4b83-884b-6d5bb02f802f',
  userId: bob.id,
  items: [{ productId: 'salmon-kibble-2kg', quantity: 5 }],
  total: 12495,
  status: 'paid',
};

export const bobPending: Order = {
  id: '7e7023d3-cb2a-48d2-8c4e-20c07e6b8c06',
  userId: bob.id,
  items: [{ productId: 'clumping-litter-10l', quantity: 1 }],
  total: 1599,
  status: 'pending',
};

export const demoOrders = [alicePaid, aliceShipped, bobPaid, bobPending];
```

`OrdersService` سفارش را بارگذاری می‌کند و سپس دسترسی روی آن را بررسی می‌کند:

```typescript
@@filename(src/orders/orders.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import { demoOrders } from './demo-orders.js';
import type { Order } from './order.js';
import { OrderPolicy } from './order.policy.js';

@Injectable()
export class OrdersService {
  // Stands in for your orders table: copies, since a refund changes an order's status.
  private readonly orders: Order[] = demoOrders.map((order) => ({ ...order }));

  constructor(private readonly authorizationService: AuthorizationService) {}

  async findAll(user: User) {
    // Filter lists in the query; policies check one record at a time.
    return (await this.authorizationService.can(OrderPolicy, 'viewAll', user))
      ? this.orders
      : this.orders.filter((order) => order.userId === user.id);
  }

  async findOne(user: User, id: string) {
    const order = this.find(id);
    await this.authorizationService.authorize(OrderPolicy, 'view', user, order);
    return order;
  }

  async refund(user: User, id: string) {
    const order = this.find(id);
    await this.authorizationService.authorize(OrderPolicy, 'refund', user, order);
    // Refund the payment through the payment provider here, then record it.
    order.status = 'refunded';
    return order;
  }

  private find(id: string) {
    const order = this.orders.find((order) => order.id === id);
    if (!order) {
      throw new NotFoundException();
    }
    return order;
  }
}
```

Type تمام آرگومان‌های بعد از کلاس Policy از روی Signature مربوط به Ability تعیین می‌شود: نام Ability، کاربر و سفارش. یک Ability با املای نادرست، نبود آرگومان سفارش یا شیئی که `Order` نباشد Compile نمی‌شود، و کاربری که ممکن است `null` باشد نیز همین‌طور:

```typescript
async show(user: User | null, order: Order) {
  await this.authorizationService.authorize(OrderPolicy, 'view', user, order);
  // error TS2345: Argument of type 'User | null' is not assignable to parameter of type 'User'.
}
```

برای تهیهٔ فهرست، Service سفارش‌ها را تک‌تک بررسی نمی‌کند. در عوض، پرسشی مطرح می‌کند که Query می‌تواند از پاسخ آن استفاده کند (آیا این کاربر مجاز به دیدن همهٔ سفارش‌هاست؟) و سفارش‌ها را در پایگاه‌داده فیلتر می‌کند. بارگذاری همهٔ سطرها و سپس بررسی تک‌تک آن‌ها باعث می‌شود داده‌های بیش از حد لازم واکشی شوند و صفحه‌بندی به‌درستی کار نکند.

انجام بررسی در Service به‌جای Controller به این معنا است که تمام فراخوانی‌کنندگان قواعد یکسانی می‌گیرند: یک Controller، یک Resolver در GraphQL یا یک Queue Worker برای پردازش درخواست‌های بازپرداخت.

Controller کاربر واردشده را منتقل می‌کند. `OrdersService` در آموزش Authentication به‌جای آن کاربر را از `AuthenticationContext` می‌خواند؛ اینجا کاربر یک پارامتر است تا Signature مربوط به Service مشخص کند بررسی دربارهٔ مجوزهای چه کسی است و یک Queue Worker بتواند آن را برای کاربر مشخصی فراخوانی کند. تمام Routeها بررسی را در Service انجام می‌دهند؛ بنابراین هر یک `@Can.Anyone()` اعلام می‌کند:

```typescript
@@filename(src/orders/orders.controller)
import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Can.Anyone()
  findAll(@CurrentUser() user: User) {
    return this.ordersService.findAll(user);
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.findOne(user, id);
  }

  @Post(':id/refund')
  @HttpCode(200)
  @Can.Anyone()
  refund(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.refund(user, id);
  }
}
```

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

`OrdersModule` را به `imports` در `AppModule` اضافه کنید. اکنون Alice دو سفارش خودش را از `GET /orders` و کد 403 را از `GET /orders/:id` برای یکی از سفارش‌های Bob می‌گیرد.

> info **نکته** کد 403 وجود داشتن سفارش را تأیید می‌کند. اگر این موضوع اهمیت دارد، برای نمونه هنگامی که شناسه‌ها ترتیبی و قابل حدس هستند، با `can()` بررسی کنید و به‌جای آن یک `NotFoundException` پرتاب کنید.

#### بررسی یک پارامتر Route

برخی بررسی‌ها به یک آرگومان نیاز دارند نه یک Record. کارکنان سفارش‌های یک مشتری را در `GET /customers/:customerId/orders` جست‌وجو می‌کنند و مشتریان نیز می‌توانند سفارش‌های خودشان را آنجا فهرست کنند. اینکه آیا Alice می‌تواند آن را فراخوانی کند تنها به شناسهٔ موجود در URL بستگی دارد؛ بنابراین پیش از بررسی چیزی برای بارگذاری وجود ندارد. یک Ability برای آن به `OrderPolicy` اضافه کنید:

```typescript
@@filename(src/orders/order.policy)
// Customers list their own orders; staff list anyone's. A guest is denied.
viewOrdersOf(user: User | null, customerId: string) {
  return !!user && (user.id === customerId || user.roles.includes('staff'));
}
```

برخلاف سایر Abilityهای `OrderPolicy`، این یکی `User | null` می‌گیرد، زیرا یک Ability روی Route باید مهمان را بپذیرد. Route آن را با `@Can()` بررسی می‌کند که آرگومان سوم آن آرگومان‌های پس از کاربر را از فراخوانی می‌خواند:

```typescript
@@filename(src/orders/customer-orders.controller)
import { Controller, Get, Param } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { OrderPolicy } from './order.policy.js';
import { OrdersService } from './orders.service.js';

@Controller('customers/:customerId/orders')
export class CustomerOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Can(OrderPolicy, 'viewOrdersOf', (context) => [context.switchToHttp().getRequest().params.customerId])
  findAll(@Param('customerId') customerId: string) {
    return this.ordersService.findByCustomer(customerId);
  }
}
```

`OrdersService` متدی می‌گیرد که بر اساس مشتری فیلتر می‌کند، بدون بررسی اختصاصی خودش، زیرا Route آن را انجام داده است:

```typescript
@@filename(src/orders/orders.service)
findByCustomer(customerId: string) {
  return this.orders.filter((order) => order.userId === customerId);
}
```

Controller را به `controllers` در `OrdersModule` اضافه کنید. اکنون Alice سفارش‌های خود را از `GET /customers/<Alice's id>/orders` دریافت می‌کند و برای سفارش‌های Bob کد 403 می‌گیرد. Sam می‌تواند سفارش‌های هر یک از این دو مشتری را دریافت کند و مهمان کد 401 می‌گیرد.

این تابع بر اساس پارامترهای خود Ability دارای Type است. حذف آن هنگامی که Ability علاوه‌بر کاربر پارامتر دیگری می‌گیرد Compile نمی‌شود، و برگرداندن Typeهای نادرست نیز همین‌طور:

```typescript
@Get()
@Can(OrderPolicy, 'viewOrdersOf')
// error TS2554: Expected 3 arguments, but got 2.
findAll() {}

@Get()
@Can(OrderPolicy, 'viewOrdersOf', () => [42])
// error TS2322: Type 'number' is not assignable to type 'string'.
findAll() {}
```

این تابع در Guard و پیش از هر Pipe اجرا می‌شود؛ بنابراین مقادیر را همان‌طور که Transport تحویل داده دریافت می‌کند: پارامترهای Route رشته هستند و هنوز چیزی اعتبارسنجی نشده است. یک `ParseUUIDPipe` روی `customerId` پس از بررسی اجرا می‌شود و شناسه‌ای که کاربر مجاز به دیدنش نیست کد 403 می‌گیرد نه 400. خطایی که این تابع پرتاب کند، مانند `BadRequestException` برای پارامتر ناموجود، عیناً به یک HTTP Client می‌رسد. در WebSocketها و Microserviceها، Nest هر `HttpException` از هر Guard از جمله این تابع را به‌عنوان خطای داخلی گزارش می‌کند؛ بنابراین آنجا `WsException` یا `RpcException` پرتاب کنید. یک Event رد دسترسی آنچه را تابع خوانده در `args` خود حمل می‌کند.

شناسه‌ها و Scopeها را ارسال کنید، نه Recordها را. بارگذاری سفارش در Guard باعث می‌شود دو بار، یک بار برای بررسی و یک بار در Handler، بارگذاری شود و پیش از آنکه Handler بتواند 404 بدهد، 403 پاسخ دهد. به همین دلیل `GET /orders/:id` به‌جای آن در Service بررسی می‌کند.

تابعی که به‌طور مستقل تعریف شود به‌جای Tuple توصیف‌شده توسط پارامترهای Ability یک آرایه برمی‌گرداند؛ بنابراین آن را با `as const` تمام کنید. این کار یک تابع کمکی کوچک را میان Routeها قابل استفادهٔ مجدد می‌کند:

```typescript
@@filename(src/common/param)
import type { ExecutionContext } from '@nestjs/common';

/** Reads one route param for `@Can()`. */
export const param = (name: string) => (context: ExecutionContext) =>
  [context.switchToHttp().getRequest().params[name] as string] as const;
```

```typescript
@Can(OrderPolicy, 'viewOrdersOf', param('customerId'))
```

در سایر Transportها، آرگومان‌ها را از Context خودشان بخوانید: `GqlExecutionContext.create(context).getArgs()` برای آرگومان‌های یک عملیات GraphQL، `context.switchToWs().getData()` برای پیام WebSocket و `context.switchToRpc().getData()` برای پیام Microservice.

#### عبور دادن مدیران سیستم با `before()`

مدیران سیستم می‌توانند هر کاری با کاتالوگ انجام دهند، از جمله حذف محصولات که هیچ‌کس دیگری مجاز به انجام آن نیست. به‌جای افزودن بررسی مدیر سیستم به تک‌تک Abilityها، به Policy یک Hook به نام `before()` بدهید:

```typescript
@@filename(src/products/product.policy)
import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Product } from './product.js';

const isStaff = (user: User | null) => !!user?.roles.includes('staff');

@Policy()
export class ProductPolicy implements PolicyBefore<User> {
  // Admins pass every check below, including abilities added later.
  before(user: User | null) {
    if (user?.roles.includes('admin')) {
      return true;
    }
  }

  // `null` is a guest. Everyone sees published products; staff also see drafts.
  view(user: User | null, product: Product) {
    return product.published || isStaff(user);
  }

  viewDrafts(user: User | null) {
    return isStaff(user);
  }

  create(user: User | null) {
    return isStaff(user);
  }

  update(user: User | null) {
    return isStaff(user);
  }

  // Nobody but admins, who get through in before().
  delete(_user: User | null) {
    return false;
  }
}
```

`before()` پیش از تمام Abilityهای Policy خود، هم برای بررسی‌های Route و هم برای بررسی‌های Service، اجرا می‌شود. این متد کاربر، نام Ability و آرگومان‌های Ability را دریافت می‌کند. برای اجازه دادن `true` و برای رد کردن `false` برگردانید، یا برای سپردن تصمیم به Ability هیچ مقداری برنگردانید. مهمان‌ها نیز به `before()` می‌رسند؛ بنابراین پارامتر کاربر آن باید `null` را بپذیرد. `before(user: User)` صرف‌نظر از اینکه کلاس `PolicyBefore<User>` را پیاده‌سازی کرده باشد یا نه، Compile نمی‌شود.

Route استفاده‌کننده از Ability جدید را به `ProductsController` اضافه کنید و `Delete` و `HttpCode` را از `@nestjs/common` وارد کنید:

```typescript
@@filename(src/products/products.controller)
@Delete(':id')
@HttpCode(204)
@Can(ProductPolicy, 'delete')
remove(@Param('id') id: string) {
  this.productsService.remove(id);
}
```

اکنون Sam از `DELETE /products/clumping-litter-10l` کد 403 و Ada کد 204 دریافت می‌کنند.

> warning **هشدار** `before()` تمام Abilityهای Policy خود را دور می‌زند، از جمله قواعدی که باید برای همه الزام‌آور باشند. به همین دلیل در `OrderPolicy` حتی مدیران سیستم هم از بررسی‌ها مستثنا نیستند. قاعدهٔ «هیچ‌کس سفارش ارسال‌شده را بازپرداخت نمی‌کند» باید برای Ada نیز برقرار باشد. اگر یک Policy به هر دو نیاز دارد، نام Ability دریافتی `before()` را بررسی کنید و برای Abilityهایی که نباید دور زده شوند چیزی برنگردانید. `PolicyBefore<User, Ability<OrderPolicy>>` را پیاده‌سازی و Type پارامتر نام را `Ability<OrderPolicy>` تعیین کنید تا یک استثنای با املای نادرست Compile نشود.

#### تزریق یک Service در یک Policy

بخش مالی سقفی برای مبلغی که هر کارمند می‌تواند به‌تنهایی بازپرداخت کند تعیین می‌کند: به‌صورت پیش‌فرض 100.00 و برای برخی افراد بیشتر. این سقف‌ها بیرون از Policy، در یک Service نگهداری می‌شوند که می‌تواند آن‌ها را از یک جدول یا یک Service پیکربندی بخواند:

```typescript
@@filename(src/orders/refund-limits.service)
import { Injectable } from '@nestjs/common';
import { ada } from '../users/demo-users.js';
import type { User } from '../users/user.js';

@Injectable()
export class RefundLimitsService {
  // Per-person limits set by finance, in cents, by user id. Stands in for a table or a config service.
  private readonly limits = new Map<string, number>([[ada.id, 100_000]]);

  async maxRefundFor(user: User): Promise<number> {
    return this.limits.get(user.id) ?? 10_000;
  }
}
```

از آنجا که Policy یک Provider است، Service را از طریق سازندهٔ خود تزریق می‌کند. Ability مربوط به `refund` به `async` تبدیل می‌شود:

```typescript
@@filename(src/orders/order.policy)
import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Order } from './order.js';
import { RefundLimitsService } from './refund-limits.service.js';

@Policy()
export class OrderPolicy {
  constructor(private readonly refundLimitsService: RefundLimitsService) {}

  viewAll(user: User) {
    return user.roles.includes('staff');
  }

  // Customers see their own orders; staff see everyone's.
  view(user: User, order: Order) {
    return order.userId === user.id || user.roles.includes('staff');
  }

  // Customers list their own orders; staff list anyone's. A guest is denied.
  viewOrdersOf(user: User | null, customerId: string) {
    return !!user && (user.id === customerId || user.roles.includes('staff'));
  }

  // Staff refund paid orders up to their limit. Pending, shipped and
  // refunded orders can't be refunded by anyone.
  async refund(user: User, order: Order) {
    if (!user.roles.includes('staff') || order.status !== 'paid') {
      return false;
    }
    return order.total <= (await this.refundLimitsService.maxRefundFor(user));
  }
}
```

`authorize()`، `can()` و Guard همگی Abilityهای async را await می‌کنند؛ بنابراین `OrdersService` تغییری نمی‌کند. Service را کنار Policy ثبت کنید:

```typescript
@@filename(src/orders/orders.module)
import { Module } from '@nestjs/common';
import { CustomerOrdersController } from './customer-orders.controller.js';
import { OrderPolicy } from './order.policy.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { RefundLimitsService } from './refund-limits.service.js';

@Module({
  controllers: [OrdersController, CustomerOrdersController],
  providers: [OrdersService, OrderPolicy, RefundLimitsService],
})
export class OrdersModule {}
```

از آنجا که `OrderPolicy` در `OrdersModule` ثبت شده است، می‌تواند Providerهای آن Module را تزریق کند. Policy فهرست‌شده در گزینهٔ `policies` در `forRoot()` در عوض درون Authorization Module قرار می‌گیرد و برای دسترسی به وابستگی‌هایش به گزینهٔ `imports` نیاز دارد.

مبلغ سفارش پرداخت‌شدهٔ Bob برابر 124.95 است. اکنون Sam (با سقف 100.00) هنگام تلاش برای بازپرداخت آن کد 403 می‌گیرد و Ada (با سقف 1,000.00) موفق می‌شود.

> warning **هشدار** Policyها باید Singleton باشند. یک Policy از نوع Request-Scoped یا Transient، یا Policy وابسته به یک Provider از نوع Request-Scoped، در زمان راه‌اندازی خطا پرتاب می‌کند. وضعیت مخصوص هر Request را بیرون از Policyها نگه دارید و آنچه را یک Ability نیاز دارد به‌عنوان آرگومان ارسال کنید.

#### تفکیک مهمان‌ها از کاربران فاقد مجوز و نمایش مجوزها

یک Request ردشده، بسته به اینکه چه کسی و کجا درخواست می‌دهد، کد 401 یا 403 می‌گیرد:

| فراخوانی‌کننده | Route | وضعیت | منشأ |
| -------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------- |
| مهمان | نیازمند ورود (پیش‌فرض)، مانند `POST /products` یا `GET /orders` | 401، همراه با `WWW-Authenticate: Bearer realm="store"` | Authentication، پیش از اجرای هر Policy |
| مهمان | Authentication اختیاری، و Policy مقدار `null` را رد می‌کند، مانند یک محصول پیش‌نویس | 401 | Authorization |
| کاربر واردشده | Policy رد می‌کند، مانند Alice روی `POST /products` یا روی یکی از سفارش‌های Bob | 403 | Authorization |

Authorization هرگز تصمیم نمی‌گیرد آیا یک Route به کاربر نیاز دارد یا نه؛ این وظیفهٔ Authentication است. هنگامی که یک Policy یک مهمان را رد می‌کند، پکیج به‌جای 403 («هرگز») با 401 («وارد شوید و دوباره تلاش کنید») پاسخ می‌دهد، زیرا ورود ممکن است پاسخ را تغییر دهد.

خود `authorize()` یک `AuthorizationError` پرتاب می‌کند که `reason` آن برابر `unauthenticated` یا `forbidden` و `status` آن کد متناظر 401 یا 403 است. این خطا یک HTTP Exception نیست، زیرا همان Service در Queue Workerها و Gatewayهای WebSocket نیز اجرا می‌شود. هنگامی که خطا از یک Handler خارج می‌شود، `AuthorizationModule` آن را به همان خطای `UnauthorizedException` یا `ForbiddenException` تبدیل می‌کند که Guard با همان Bodyها پرتاب می‌کند تا Exception Filterها و Clientها هر دو را مانند هر خطای HTTP دیگری مدیریت کنند. در Gatewayهای WebSocket و Handlerهای Microservice، به `WsException` یا `RpcException` تبدیل می‌شود. Body کد 403 نام Ability را فاش نمی‌کند.

`can()` هرگز هنگام رد دسترسی خطا پرتاب نمی‌کند. برای مهمان‌ها و کاربران فاقد مجوز به یک شکل به `false` Resolve می‌شود که آن را به ابزار مناسبی برای شکل دادن به Responseها تبدیل می‌کند. به هر سفارش یک Flag `canRefund` بدهید تا Frontend دکمهٔ بازپرداخت را بدون تکرار قواعد نمایش دهد:

```typescript
@@filename(src/orders/orders.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import { demoOrders } from './demo-orders.js';
import type { Order } from './order.js';
import { OrderPolicy } from './order.policy.js';

export type OrderView = Order & { canRefund: boolean };

@Injectable()
export class OrdersService {
  // Stands in for your orders table: copies, since a refund changes an order's status.
  private readonly orders: Order[] = demoOrders.map((order) => ({ ...order }));

  constructor(private readonly authorizationService: AuthorizationService) {}

  async findAll(user: User): Promise<OrderView[]> {
    // Filter lists in the query; policies check one record at a time.
    const orders = (await this.authorizationService.can(OrderPolicy, 'viewAll', user))
      ? this.orders
      : this.orders.filter((order) => order.userId === user.id);
    return Promise.all(orders.map((order) => this.toView(user, order)));
  }

  async findOne(user: User, id: string): Promise<OrderView> {
    const order = this.find(id);
    await this.authorizationService.authorize(OrderPolicy, 'view', user, order);
    return this.toView(user, order);
  }

  async refund(user: User, id: string): Promise<OrderView> {
    const order = this.find(id);
    await this.authorizationService.authorize(OrderPolicy, 'refund', user, order);
    // Refund the payment through the payment provider here, then record it.
    order.status = 'refunded';
    return this.toView(user, order);
  }

  private async toView(user: User, order: Order): Promise<OrderView> {
    return { ...order, canRefund: await this.authorizationService.can(OrderPolicy, 'refund', user, order) };
  }

  private find(id: string) {
    const order = this.orders.find((order) => order.id === id);
    if (!order) {
      throw new NotFoundException();
    }
    return order;
  }
}
```

این Flag از همان Ability `refund` می‌آید که `POST /orders/:id/refund` اعمال می‌کند؛ بنابراین دکمه و Endpoint هرگز با هم ناسازگار نمی‌شوند. Sam روی سفارش پرداخت‌شدهٔ Alice مقدار `canRefund: true` و روی سفارش Bob (که بالاتر از سقف او است) `false` می‌بیند. Ada روی هر دو `true` می‌بیند.

#### آزمودن

برنامه را با فایل `.env` حاوی Secret امضا اجرا کنید:

```bash
$ npm run start:dev -- --env-file .env
```

در یک Terminal دیگر، به‌عنوان Alice، Sam و Ada وارد شوید. `--json` (curl 7.82 یا بالاتر) یک `POST` با JSON Body ارسال می‌کند و ابزار کمکی `token` از [jq](https://jqlang.org/) برای استخراج Access Token استفاده می‌کند:

```bash
$ token() { curl -s localhost:3000/auth/token --json "{\"email\":\"$1@example.com\",\"password\":\"catnip4all\"}" | jq -r .accessToken; }
$ ALICE=$(token alice) SAM=$(token sam) ADA=$(token ada)
```

مهمان‌ها محصولات منتشرشده را می‌بینند. کارکنان پیش‌نویس را نیز می‌بینند:

```bash
$ curl localhost:3000/products
[{"id":"salmon-kibble-2kg","name":"Salmon kibble, 2 kg","price":2499,"published":true},{"id":"clumping-litter-10l","name":"Clumping litter, 10 l","price":1599,"published":true}]

$ curl -s localhost:3000/products -H "Authorization: Bearer $SAM" | jq -c '.[] | {id, published}'
{"id":"salmon-kibble-2kg","published":true}
{"id":"clumping-litter-10l","published":true}
{"id":"heated-cat-bed","published":false}
```

خود پیش‌نویس برای مهمان 401 و برای مشتری 403 است. Headerهای Response در اینجا و ادامه خلاصه شده‌اند:

```bash
$ curl -i localhost:3000/products/heated-cat-bed
HTTP/1.1 401 Unauthorized
{"message":"Unauthorized","statusCode":401}

$ curl -i localhost:3000/products/heated-cat-bed -H "Authorization: Bearer $ALICE"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}
```

تنها کارکنان محصول اضافه می‌کنند. Authentication جلوی مهمان را می‌گیرد و `@Can()` جلوی Alice را:

```bash
$ curl -i localhost:3000/products --json '{"name":"Sisal scratching post","price":3999,"published":false}'
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="store"
{"message":"Unauthorized","statusCode":401}

$ curl -i localhost:3000/products -H "Authorization: Bearer $ALICE" --json '{"name":"Sisal scratching post","price":3999,"published":false}'
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}

$ curl localhost:3000/products -H "Authorization: Bearer $SAM" --json '{"name":"Sisal scratching post","price":3999,"published":false}'
{"name":"Sisal scratching post","price":3999,"published":false,"id":"sisal-scratching-post"}
```

Alice سفارش‌های خودش را می‌بیند و نمی‌تواند هیچ‌یک را بازپرداخت کند. Sam تمام سفارش‌ها را همراه با Flagهای `canRefund` خودش می‌بیند. سفارش پرداخت‌شدهٔ Bob خارج از دسترس Alice است:

```bash
$ curl -s localhost:3000/orders -H "Authorization: Bearer $ALICE" | jq -c '.[] | {id, status, canRefund}'
{"id":"b69f25e7-db50-4abe-86d3-2ef2bd148009","status":"paid","canRefund":false}
{"id":"d626a0c1-4122-4f83-ab7a-b009c26f35c7","status":"shipped","canRefund":false}

$ curl -s localhost:3000/orders -H "Authorization: Bearer $SAM" | jq -c '.[] | {id, status, total, canRefund}'
{"id":"b69f25e7-db50-4abe-86d3-2ef2bd148009","status":"paid","total":2499,"canRefund":true}
{"id":"d626a0c1-4122-4f83-ab7a-b009c26f35c7","status":"shipped","total":1599,"canRefund":false}
{"id":"0ea8343b-879d-4b83-884b-6d5bb02f802f","status":"paid","total":12495,"canRefund":false}
{"id":"7e7023d3-cb2a-48d2-8c4e-20c07e6b8c06","status":"pending","total":1599,"canRefund":false}

$ curl -i localhost:3000/orders/0ea8343b-879d-4b83-884b-6d5bb02f802f -H "Authorization: Bearer $ALICE"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}
```

Sam سفارش پرداخت‌شدهٔ Alice را بازپرداخت می‌کند، اما نه سفارش ارسال‌شدهٔ او و نه سفارش Bob را که بالاتر از سقفش است. Ada نیز نمی‌تواند سفارش ارسال‌شده را بازپرداخت کند، اما سفارش Bob درون سقف او است:

```bash
$ curl -s -X POST localhost:3000/orders/b69f25e7-db50-4abe-86d3-2ef2bd148009/refund -H "Authorization: Bearer $SAM" | jq -c '{id, status, canRefund}'
{"id":"b69f25e7-db50-4abe-86d3-2ef2bd148009","status":"refunded","canRefund":false}

$ curl -i -X POST localhost:3000/orders/d626a0c1-4122-4f83-ab7a-b009c26f35c7/refund -H "Authorization: Bearer $SAM"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}

$ curl -i -X POST localhost:3000/orders/0ea8343b-879d-4b83-884b-6d5bb02f802f/refund -H "Authorization: Bearer $SAM"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}

$ curl -i -X POST localhost:3000/orders/d626a0c1-4122-4f83-ab7a-b009c26f35c7/refund -H "Authorization: Bearer $ADA"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}

$ curl -s -X POST localhost:3000/orders/0ea8343b-879d-4b83-884b-6d5bb02f802f/refund -H "Authorization: Bearer $ADA" | jq -c '{id, status, canRefund}'
{"id":"0ea8343b-879d-4b83-884b-6d5bb02f802f","status":"refunded","canRefund":false}
```

تنها مدیر سیستم یک محصول را حذف می‌کند:

```bash
$ curl -i -X DELETE localhost:3000/products/clumping-litter-10l -H "Authorization: Bearer $SAM"
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}

$ curl -i -X DELETE localhost:3000/products/clumping-litter-10l -H "Authorization: Bearer $ADA"
HTTP/1.1 204 No Content
```

#### تست

یک End-to-End Test کل برنامه را راه‌اندازی می‌کند، از طریق Endpoint واقعی وارد می‌شود و قواعد را روی HTTP بررسی می‌کند. همانند آموزش Authentication، scrypt عمداً کند است؛ بنابراین تست `PasswordHasher` را با نمونه‌ای با هزینهٔ محاسباتی کمتر جایگزین می‌کند و برنامه هنگام راه‌اندازی `JWT_SECRET` را می‌خواند؛ بنابراین پیکربندی تست مقداری برای آن فراهم می‌کند:

```typescript
@@filename(vitest.config)
export default defineConfig({
  // ...
  test: {
    // ...
    env: {
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
    },
  },
});
```

```typescript
@@filename(test/orders.e2e-spec)
import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { alicePaid, aliceShipped, bobPaid } from '../src/orders/demo-orders.js';

describe('Orders (e2e)', () => {
  let app: INestApplication;

  const signIn = async (email: string) => {
    const { body } = await request(app.getHttpServer())
      .post('/auth/token')
      .send({ email, password: 'catnip4all' })
      .expect(200);
    return `Bearer ${body.accessToken}`;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // scrypt is slow on purpose; the tests don't need it to be.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 11 }))
      .compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
  });

  afterAll(() => app.close());

  it('asks guests to sign in', async () => {
    await request(app.getHttpServer()).get('/orders').expect(401);
  });

  it('shows customers only their own orders', async () => {
    const alice = await signIn('alice@example.com');
    const { body } = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', alice)
      .expect(200);
    expect(body.map((order: { id: string }) => order.id)).toEqual([alicePaid.id, aliceShipped.id]);

    await request(app.getHttpServer()).get(`/orders/${bobPaid.id}`).set('Authorization', alice).expect(403);
  });

  it('lets staff refund a paid order once, within their limit', async () => {
    const sam = await signIn('sam@example.com');
    const refund = (id: string) =>
      request(app.getHttpServer()).post(`/orders/${id}/refund`).set('Authorization', sam);

    await refund(alicePaid.id).expect(200);
    await refund(alicePaid.id).expect(403); // already refunded
    await refund(aliceShipped.id).expect(403); // shipped
    await refund(bobPaid.id).expect(403); // over Sam's limit
  });
});
```

یک Policy کلاس ساده‌ای است؛ بنابراین قواعد آن بدون Nest به‌سادگی قابل Unit Test هستند. خودتان Policy را بسازید و وابستگی‌هایش را کنترل کنید؛ حساب‌ها و سفارش‌های نمایشی نقش Fixture را نیز ایفا می‌کنند:

```typescript
@@filename(src/orders/order.policy.spec)
import { vi } from 'vitest';
import { alice, sam } from '../users/demo-users.js';
import { alicePaid, bobPaid } from './demo-orders.js';
import { OrderPolicy } from './order.policy.js';
import { RefundLimitsService } from './refund-limits.service.js';

describe('OrderPolicy', () => {
  // No Nest here: a policy is a class, so construct it yourself.
  const refundLimits = new RefundLimitsService();
  const policy = new OrderPolicy(refundLimits);

  it('shows customers only their own orders', () => {
    expect(policy.view(alice, alicePaid)).toBe(true);
    expect(policy.view(alice, bobPaid)).toBe(false);
    expect(policy.view(sam, bobPaid)).toBe(true);
  });

  it('lets staff refund paid orders up to their limit', async () => {
    vi.spyOn(refundLimits, 'maxRefundFor').mockResolvedValue(5000);

    expect(await policy.refund(sam, { ...alicePaid, total: 5000 })).toBe(true);
    expect(await policy.refund(sam, { ...alicePaid, total: 5001 })).toBe(false);
    expect(await policy.refund(alice, alicePaid)).toBe(false);
  });

  it('refuses refunds on orders that are not paid', async () => {
    for (const status of ['pending', 'shipped', 'refunded'] as const) {
      expect(await policy.refund(sam, { ...alicePaid, status })).toBe(false);
    }
  });
});
```

فراخوانی مستقیم یک Ability، Hook `before()` را دور می‌زند. این Hook تنها یک متد دیگر است؛ بنابراین آن را به همین شکل تست کنید، برای نمونه `expect(new ProductPolicy().before(ada)).toBe(true)`. برای تست هم‌زمان Hook و Ability، از طریق `AuthorizationService` اقدام کنید و برای تست نگاشت 401/403 نیز، مانند End-to-End Test، از طریق HTTP پیش بروید.

تست Service در میانهٔ این دو قرار می‌گیرد: Policy واقعی و `AuthorizationModule`، بدون HTTP یا ورود. خارج از یک Handler، هر رد دسترسی همچنان یک `AuthorizationError` باقی می‌ماند:

```typescript
@@filename(src/orders/orders.service.spec)
import { Test } from '@nestjs/testing';
import { AuthorizationError, AuthorizationModule } from '@nestjs/authorization';
import { alice, sam } from '../users/demo-users.js';
import { alicePaid, bobPaid } from './demo-orders.js';
import { OrderPolicy } from './order.policy.js';
import { OrdersService } from './orders.service.js';
import { RefundLimitsService } from './refund-limits.service.js';

describe('OrdersService', () => {
  let orders: OrdersService;

  beforeEach(async () => {
    // The real policy and module, no HTTP and no sign-in.
    const moduleRef = await Test.createTestingModule({
      imports: [AuthorizationModule.forRoot()],
      providers: [OrdersService, OrderPolicy, RefundLimitsService],
    }).compile();
    orders = moduleRef.get(OrdersService);
  });

  it("keeps Bob's order from Alice", async () => {
    await expect(orders.findOne(alice, bobPaid.id)).rejects.toThrow(AuthorizationError);
  });

  it('refunds within the limit only', async () => {
    await expect(orders.refund(sam, bobPaid.id)).rejects.toMatchObject({ reason: 'forbidden', ability: 'refund' });
    expect((await orders.refund(sam, alicePaid.id)).status).toBe('refunded');
  });
});
```

برای جایگزینی یک Policy در تستی بزرگ‌تر، آن را مانند هر Provider دیگری بازنویسی کنید، برای نمونه `.overrideProvider(OrderPolicy).useValue(...)`: تمام بررسی‌ها، هم روی Routeها و هم در Serviceها، در برابر نسخهٔ جایگزین اجرا می‌شوند.

#### چک‌لیست Production

- **Authentication را پیش از Authorization نگه دارید.** با `AuthenticationModule`، ترتیب اشتباه Import برنامه را هنگام راه‌اندازی متوقف می‌کند. با هر Authentication Guard دیگری، تنها یک خطا در Log ثبت می‌شود؛ بنابراین یک End-to-End Test داشته باشید که وارد شود و یک Route دارای `@Can()` را فراخوانی کند. دو ثبت همیشه پس از Authorization Guard اجرا می‌شوند، صرف‌نظر از ترتیب Import: یک `APP_GUARD` از نوع Request-Scoped (بررسی راه‌اندازی این را اعلام می‌کند) و `app.useGlobalGuards()` (که بررسی راه‌اندازی نمی‌تواند آن را تشخیص دهد). Authentication را به‌صورت یک `APP_GUARD` از نوع Singleton ثبت کنید.
- **تمام `@Can.Anyone()`ها را بازبینی کنید.** Guard هر Handler بدون بررسی اعلام‌شده را رد و هنگام راه‌اندازی هر یک را در Log ثبت می‌کند؛ بنابراین یک `@Can()` فراموش‌شده Route را می‌بندد. `@Can.Anyone()` آن را برای هر کسی که Authentication اجازهٔ عبور داده باز می‌کند: بررسی کنید که Service آن دسترسی را بررسی می‌کند یا Route به مجوزی نیاز ندارد. بررسی روی یک شناسه در URL می‌تواند با آرگومان سوم `@Can()` روی Route قرار گیرد تا ویرایش بعدی Handler نتواند آن را حذف کند.
- **Microserviceها را با `inheritAppConfig: true` متصل کنید.** در یک برنامهٔ ترکیبی، Nest تنها زمانی Guardها و Interceptorهای سراسری برنامه را روی Message Handlerها اجرا می‌کند که `connectMicroservice()` آن گزینه را بگیرد. بدون آن، `@Can()` روی Message Handler اعمال نمی‌شود و رد دسترسی از `authorize()` به‌جای 401 یا 403 به‌عنوان خطای داخلی به Client می‌رسد.
- پس از بارگذاری Record، **بررسی‌های مربوط به آن را در Serviceها انجام دهید** تا Controllerها، Resolverها و Queue Workerها آن‌ها را به اشتراک بگذارند.
- **Responseها را بر اساس URL روی Routeهایی که Recordها را بررسی می‌کنند Cache نکنید.** یک Cache مانند `CacheInterceptor` در Nest پیش از اجرای Handler پاسخ می‌دهد؛ بنابراین ممکن است سفارش Bob را بدون بررسی `OrderPolicy` به Alice نشان دهد. Responseها را پس از بررسی مجوز یا برای هر کاربر به‌طور جداگانه Cache کنید.
- به‌جای بارگذاری همهٔ سطرها و بررسی تک‌تک آن‌ها، بر اساس پاسخ پرسشی مانند `viewAll` که Query می‌تواند از آن استفاده کند، **فهرست‌ها را در Query فیلتر کنید**.
- **هنگام نوشتن، وضعیت را دوباره بررسی کنید.** Authorization سفارش را پیش از بازپرداخت می‌خواند و دو Request هم‌زمان ممکن است هر دو `paid` ببینند. نوشتن را شرطی کنید (وضعیت را تنها در جایی به‌روزرسانی کنید که همچنان `paid` باشد) و یک کلید Idempotency به درگاه پرداخت ارسال کنید تا تلاش مجدد هرگز دو بار بازپرداخت نکند.
- برای Recordهایی که حتی اطلاع از وجودشان حساس است، **میان 403 و 404 انتخاب کنید**. نمونهٔ این Recordها سفارش‌های سایر مشتریان در حالتی است که شناسه‌ها ترتیبی هستند.
- **Policyها را Stateless نگه دارید.** آن‌ها Singletonهایی هستند که میان تمام Requestها به اشتراک گذاشته می‌شوند.
- **مراقب هزینهٔ Flagهای `can()` باشید.** برای هر Flag، یک بار به‌ازای هر سطر، Ability همراه با تمام عملیات async آن اجرا می‌شود. جست‌وجوهای کند مانند سقف‌های بازپرداخت را Cache کنید یا یک بار به‌ازای هر Request بارگذاری کنید.
- **Secretها را از پیکربندی بارگذاری کنید.** JWT Secret (دست‌کم 32 بایت) را از یک Secret Manager یا `ConfigService` بخوانید، نه از درون کد.
- **در Guardها و Middleware خودتان با `can()` بررسی کنید.** آن‌ها پیش از هر Handler اجرا می‌شوند؛ بنابراین یک `AuthorizationError` پرتاب‌شده در آنجا به 401 یا 403 تبدیل نمی‌شود و به 500 تبدیل می‌شود.
- **رد دسترسی‌ها را Audit کنید.** Responseها نمی‌گویند کدام بررسی فراخوانی‌کننده را رد کرده است. در `AuthorizationEvents` مشترک شوید تا Policy، Ability و شناسهٔ کاربر را برای هر رد دسترسی در Log ثبت کنید. هر Event کاربر و Record را همان‌طور که Policy دیده حمل می‌کند؛ بنابراین به‌جای کل Event، تنها فیلدهایی را که نیاز دارید در Log ثبت کنید.

#### مرجع

##### گزینه‌های Module

`AuthorizationModule.forRoot()` این گزینه‌ها را می‌پذیرد. `forRootAsync()` گزینه‌های `policies`، `imports`، `globalGuard` و `isGlobal` را در سطح بالا، کنار `useFactory` می‌پذیرد و Factory آن `getUser` را برمی‌گرداند.

| گزینه | پیش‌فرض | توضیح |
| --- | --- | --- |
| `getUser` | `defaultGetUser` | تابعی که `ExecutionContext` را دریافت می‌کند و کاربر فعلی یا یک Promise از آن را برمی‌گرداند. بخش [ثبت Authorization Module](/security/authorization#ثبت-authorization-module) را ببینید. |
| `policies` | ندارد | Policyهایی که درون خود Authorization Module ثبت می‌شوند. هر `@Policy()` Provider در هر Module بدون فهرست شدن پیدا می‌شود. |
| `imports` | ندارد | Moduleهایی که `policies`، Providerهای Exportشدهٔ آن‌ها را تزریق می‌کنند. |
| `globalGuard` | `true` | `AuthorizationGuard` را به‌عنوان Guard سراسری ثبت می‌کند. با `false`، آن را با `@UseGuards()` پس از Authentication Guard خود اعمال کنید. |
| `isGlobal` | `true` | Module را به‌صورت سراسری ثبت می‌کند. |

`defaultGetUser` کاربر را از محل‌های زیر می‌خواند. مقادیر `null`، `undefined` و `false` همگی به معنای مهمان هستند.

| Context | منبع |
| --- | --- |
| HTTP | `request.user` |
| GraphQL | کاربری که Authentication برای این عملیات ثبت کرده است، در غیر این صورت `req.user` روی Context مربوط به GraphQL |
| WebSockets | کاربری که Authentication برای این پیام ثبت کرده است، در غیر این صورت `client.user` و سپس `client.data.user` |
| Microservices | ویژگی `user` در Transport Context. کاربر هرگز از Payload پیام خوانده نمی‌شود. |

یک WebSocket Client همان اتصال است نه پیام، و روی `graphql-ws` مقدار `req` روی Context مربوط به GraphQL همان Upgrade Request مربوط به Socket است که تمام عملیات روی Socket آن را به اشتراک می‌گذارند. بنابراین `client.user` و `req.user` کاربر آخرین پیام یا عملیاتی را نگه می‌دارند که احراز هویت شده است. `@nestjs/authentication` همچنین تابعی روی Client و روی `req` با کلید `Symbol.for('nestjs.authentication.userOf')` قرار می‌دهد که `ExecutionContext` را می‌گیرد و کاربر همان پیام یا عملیات را برمی‌گرداند: `null` برای یک مورد ناشناس (مانند تمام موارد `@Public()`) یا `undefined` وقتی پاسخی ندارد. `defaultGetUser` ابتدا از آن می‌پرسد. بنابراین یک پیام یا عملیات `@Public()` برای `@Can()` مهمان محسوب می‌شود، حتی اگر کاربر هنگام Handshake همان Socket وارد شده باشد. Sessionهایی هم که با خروج از همهٔ دستگاه‌ها باطل شده‌اند دیگر معتبر نیستند. اگر تابع `getUser` اختصاصی شما روی این Transportها از `client.user` یا `req.user` بخواند، در عوض آخرین کاربر Socket را می‌بیند؛ سایر پکیج‌های Authentication نیز می‌توانند چنین تابعی را برای همین منظور در اختیار Guard قرار دهند.

##### آنچه یک Route اعلام می‌کند

Guard بر اساس آنچه Handler و کلاس آن اعلام می‌کنند تصمیم می‌گیرد:

| اعلان | عملکرد Guard |
| --- | --- |
| `@Can()` | تمام الزامات کلاس و سپس متد را اجرا می‌کند. همه باید موفق شوند. |
| `@Can.Anyone()` | به هر کسی که Authentication اجازهٔ عبور دهد اجازهٔ عبور می‌دهد. |
| `@Public()` از `@nestjs/authentication` (نسخهٔ 0.1.0 یا بالاتر) | همانند `@Can.Anyone()`. |
| هیچ‌کدام | دسترسی را رد می‌کند: 403 برای کاربر، 401 برای مهمان. Log راه‌اندازی نام Handler را ذکر می‌کند. |

روی یک متد، `@Can.Anyone()` یا `@Public()`، Decorator `@Can()` سطح کلاس را برمی‌دارد، همان‌طور که `@Public()`، Authentication سطح کلاس را برمی‌دارد. یک `@Can()` روی خود متد همچنان اعمال می‌شود؛ بنابراین متد `@Public()` دارای `@Can()` بررسی را برای یک مهمان اجرا می‌کند. روی یک کلاس، هیچ‌یک `@Can()` یک متد را برنمی‌دارد. متدی که `@Authenticate()` آن را درون یک کلاس `@Public()` دوباره زیر Authentication می‌برد عمومی نیست و به اعلان اختصاصی خود نیاز دارد.

هرجا Nest هیچ Guard سراسری اجرا نکند، چیزی رد نمی‌شود: روی Field Resolverهای GraphQL مگر آنکه `fieldResolverEnhancers` شامل `'guards'` باشد، و روی Message Handlerهای یک برنامهٔ ترکیبی که بدون `inheritAppConfig: true` متصل شده باشد. با این Enhancer، هر `@ResolveField()` نیز به یک اعلان نیاز دارد که یک اعلان در سطح کلاس آن‌ها را پوشش می‌دهد.

##### Eventها

`AuthorizationEvents` هر رد دسترسی را روی Observable `events$` خود ارائه می‌دهد و آن را روی یک کانال Diagnostics منتشر می‌کند. Resolve شدن `can()` به `false` رد دسترسی محسوب نمی‌شود و چیزی منتشر نمی‌کند.

| نوع Event | کانال | زمان رخداد |
| --- | --- | --- |
| `denied` | `nestjs:authorization:denied` | `@Can()` یا `authorize()` یک فراخوانی‌کننده را رد کرد |

Payload مربوط به `AuthorizationDeniedEvent` فیلدهای زیر را دارد:

- `type`: `'denied'`.
- `policy` و `ability`: نام کلاس Policy و Ability ردکننده، مانند `OrderPolicy` و `refund`. هنگامی که Guard یک Handler بدون بررسی اعلام‌شده را رد کند، هر دو `null` هستند.
- `reason`: `'unauthenticated'` برای مهمان، `'forbidden'` برای کاربر واردشده.
- `user`: کاربری که Policy دیده است، `null` برای مهمان.
- `args`: آرگومان‌های Ability پس از کاربر، مانند Record. برای `@Can()`، این فیلد شامل مقادیری است که آرگومان سوم آن می‌خواند. اگر آرگومان سومی وجود نداشته باشد، فیلد خالی است.
- `handler`: Handler محافظت‌شده توسط `@Can()`، مانند `ProductsController.create`. برای `authorize()` وجود ندارد.

##### خطاها

`authorize()` یک `AuthorizationError` همراه با `reason`، `status`، `policy` و `ability` پرتاب می‌کند. رد دسترسی Guard برای یک Handler بدون بررسی اعلام‌شده همان خطا را با `policy` و `ability` برابر `null` حمل می‌کند. هنگامی که از یک Handler خارج شود یا زمانی که `@Can()` دسترسی را رد کند، فراخوانی‌کننده خطای خود Transport را دریافت می‌کند که Body آن هرگز نام Policy یا Ability را نمی‌برد. بخش [تفکیک مهمان‌ها از کاربران فاقد مجوز و نمایش مجوزها](/security/authorization#تفکیک-مهمانها-از-کاربران-فاقد-مجوز-و-نمایش-مجوزها) را ببینید.

| `reason` | `status` | HTTP | GraphQL `extensions.code` | WebSocketها و Microserviceها |
| --- | --- | --- | --- | --- |
| `unauthenticated` | 401 | `UnauthorizedException` | `UNAUTHENTICATED` | `WsException` یا `RpcException` با `statusCode: 401` |
| `forbidden` | 403 | `ForbiddenException` | `FORBIDDEN` | `WsException` یا `RpcException` با `statusCode: 403` |

روی `graphql-ws`، Client پیام خطا یعنی `Unauthorized` یا `Forbidden` را بدون `extensions.code` دریافت می‌کند: Apollo Driver کدها را در قالب‌بندی خطای خود اضافه می‌کند که روی آن Transport اجرا نمی‌شود.

یک `AuthorizationError` پرتاب‌شده بیرون از یک Handler، مانند Guard یا Middleware خودتان، نگاشت نمی‌شود و به 500 تبدیل می‌شود.
