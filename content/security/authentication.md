### Authentication

پکیج `@nestjs/authentication` کاربران را وارد سیستم می‌کند و به سایر بخش‌های برنامه اعلام می‌کند که آن‌ها چه کسانی هستند. این پکیج یک Guard سراسری ثبت می‌کند، Decoratorها و یک Context قابل تزریق برای خواندن کاربر فعلی در اختیار شما قرار می‌دهد و اجزای مورد نیاز هر جریان ورود را ارائه می‌کند: Sessionهای سمت Server، Hashing رمز عبور، لینک‌های تأیید ایمیل و بازنشانی رمز عبور، Two-Factor Authentication مبتنی بر TOTP، Magic Linkها، OpenID Connect، Access Tokenها و Refresh Tokenها و API Keyها. تمام این اجزا بر پایهٔ قابلیت‌های داخلی Node.js ساخته شده‌اند و وضعیت خود را از طریق یک Store که شما بر اساس Interfaceهای مستندشده پیاده‌سازی می‌کنید در پایگاه‌دادهٔ شما نگه می‌دارند. برای بررسی پیاده‌سازی Store می‌توانید از تست‌های خود پکیج استفاده کنید. شما بخش‌هایی را می‌نویسید که مختص برنامهٔ شماست: نحوهٔ بارگذاری کاربر، اینکه کدام Routeها عمومی هستند و Endpointهای جریان‌های ورود.

> info **نکته** برای ساخت یک API کامل مبتنی بر ورود با Token، از یک پروژهٔ خالی تا Production، راهنمای [ساخت یک REST API با JWT Authentication در Node.js](/tutorials/rest-api-jwt-authentication) را دنبال کنید.

در این آموزش، قابلیت ورود را به API یک فروشگاه آنلاین غذا و لوازم گربه اضافه می‌کنید. در پایان، برنامه کارهای زیر را انجام خواهد داد:

- ورود مشتریان با رمز عبور، با Google یا با لینکی که به ایمیل ارسال می‌شود، و حفظ وضعیت ورود در برنامهٔ وب با یک Session Cookie.
- تأیید نشانی ایمیل مشتریان و فراهم کردن امکان بازنشانی رمز عبور فراموش‌شده.
- صدور Bearer Tokenهای کوتاه‌مدت و Refresh Tokenهای چرخشی برای اپلیکیشن موبایل.
- ارائهٔ Two-Factor Authentication با یک اپلیکیشن Authenticator و الزامی کردن آن برای تغییر نشانی ایمیل حساب.
- نمایش محل‌های ورود مشتریان و امکان خروج از همهٔ دستگاه‌ها.
- محدود کردن سرعت حدس زدن رمزهای عبور.
- نگهداری Sessionها، Tokenها و لینک‌های در انتظار در PostgreSQL از طریق Drizzle (یا TypeORM).
- فراهم کردن امکان فراخوانی API برای سیستم‌های شرکای تجاری و Scriptهای مشتریان با کلیدهایی که خود مشتریان ایجاد و ابطال می‌کنند.

Endpointهایی که می‌سازید و بخشی که هر یک را اضافه می‌کند در جدول زیر آمده است:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/sign-in` | [افزودن ثبت‌نام و ورود](/security/authentication#افزودن-ثبتنام-و-ورود) |
| `POST /auth/email/verify`, `POST /auth/email/verification` | [تأیید نشانی‌های ایمیل](/security/authentication#تأیید-نشانیهای-ایمیل) |
| `POST /auth/password/forgot`, `POST /auth/password/reset` | [بازنشانی رمزهای عبور فراموش‌شده](/security/authentication#بازنشانی-رمزهای-عبور-فراموششده) |
| `GET /me`, `GET /orders`, `POST /orders` | [خواندن کاربر فعلی](/security/authentication#خواندن-کاربر-فعلی) |
| `POST /auth/token`, `POST /auth/token/refresh` | [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) |
| `POST /auth/mfa/enroll`, `POST /auth/mfa/replace`, `POST /auth/mfa/confirm`, `POST /auth/mfa/verify`, `PATCH /me/email` | [افزودن Two-Factor Authentication](/security/authentication#افزودن-two-factor-authentication) |
| `GET /auth/oidc/google/login`, `GET /auth/oidc/google/callback` | [افزودن «ورود با Google»](/security/authentication#افزودن-«ورود-با-google») |
| `POST /auth/passkeys/registration/options`, `POST /auth/passkeys/registration`, `POST /auth/passkeys/authentication/options`, `POST /auth/passkeys/authentication`, `GET /auth/passkeys`, `DELETE /auth/passkeys/:id` | [افزودن ورود با Passkey](/security/authentication#افزودن-ورود-با-passkey) |
| `POST /auth/magic-link`, `POST /auth/magic-link/consume` | [افزودن ورود با Magic Link](/security/authentication#افزودن-ورود-با-magic-link) |
| `POST /auth/magic-link/code`, `POST /auth/token/code` | [افزودن کد ورود به ایمیل Magic Link](/security/authentication#افزودن-کد-ورود-به-ایمیل-magic-link) |
| `POST /auth/magic-link/hand-off`, `POST /auth/token/handoff` | [تحویل Magic Link به اپلیکیشن موبایل](/security/authentication#تحویل-magic-link-به-اپلیکیشن-موبایل) |
| `POST /auth/password/reset/code` | [افزودن کد به ایمیل بازنشانی رمز عبور](/security/authentication#افزودن-کد-به-ایمیل-بازنشانی-رمز-عبور) |
| `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `POST /auth/sign-out`, `POST /auth/sign-out-everywhere`, `POST /auth/token/revoke` | [امکان مدیریت Sessionها توسط مشتریان](/security/authentication#امکان-مدیریت-sessionها-توسط-مشتریان) |
| `POST /auth/api-keys`, `GET /auth/api-keys`, `DELETE /auth/api-keys/:id` | [صدور API Key برای شرکای تجاری](/security/authentication#صدور-api-key-برای-شرکای-تجاری) |

#### نصب

پکیج را نصب کنید:

```bash
$ npm i --save @nestjs/authentication
```

Body مربوط به Requestها با همان ابزاری که برنامهٔ شما از قبل به کار می‌برد اعتبارسنجی می‌شود. هر DTO در این صفحه به دو شکل، یک بار به‌صورت کلاس همراه با Decoratorها و یک بار به‌صورت Zod Schema، آمده است؛ بنابراین سبک مورد استفاده در برنامهٔ خود را انتخاب کنید و از نمونه‌کد دیگر بگذرید.

در این آموزش، کلاس `UsersRepository` اطلاعات کاربران را در حافظه نگه می‌دارد. بدنهٔ متد‌های آن را با Prisma، Drizzle، TypeORM یا هر ابزار دیگری که برنامهٔ شما از آن استفاده می‌کند جایگزین کنید؛ بقیهٔ کد تنها اشیای سادهٔ `User` را می‌بیند. وضعیت Authentication (شامل Sessionها، Tokenها، Authenticatorها و لینک‌های در انتظار) در بخش [نگهداری Sessionها و Tokenها در پایگاه‌داده](/security/authentication#نگهداری-sessionها-و-tokenها-در-پایگاهداده) به PostgreSQL منتقل می‌شود.

از بخش تأیید ایمیل به بعد، برنامه تنظیمات و Secretها را از متغیرهای محیطی می‌خواند. در محیط توسعه آن‌ها را در یک فایل `.env` نگه دارید و برنامه را با آن اجرا کنید:

```bash
$ npm run start:dev -- --env-file .env
```

#### ثبت Authentication Module

این پکیج هرگز جدول کاربران شما را نمی‌خواند. بلکه از کد شما کاربر را بر اساس شناسه درخواست می‌کند و کد شما تصمیم می‌گیرد کاربر چه ساختاری دارد. ساختار کاربر فروشگاه در ادامه آمده است. فیلد `emailVerified` ثبت می‌کند که آیا مشتری مالکیت نشانی را اثبات کرده است یا نه؛ تأیید ایمیل آن را تنظیم می‌کند و ثبت سفارش، ورود با Google و Magic Linkها به آن وابسته‌اند:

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

Repository مقدار Hash رمزهای عبور را نزد خود نگه می‌دارد. هر چیزی که برمی‌گرداند یک `User` بدون Hash است؛ بنابراین می‌توان یک کاربر را از یک Route برگرداند یا در Log نوشت بدون آنکه Hash نشت کند:

```typescript
@@filename(src/users/users.repository)
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { User } from './user.js';

interface UserRow extends User {
  passwordHash: string | null;
}

/**
 * In-memory stand-in for your data layer (Prisma, Drizzle, TypeORM, ...).
 * Only `User` objects leave this class: password hashes stay inside.
 */
@Injectable()
export class UsersRepository {
  private readonly rows = new Map<string, UserRow>();

  async create(
    email: string,
    { passwordHash = null, emailVerified = false }: { passwordHash?: string | null; emailVerified?: boolean } = {},
  ): Promise<User> {
    const row: UserRow = { id: randomUUID(), email: normalize(email), emailVerified, roles: ['customer'], passwordHash };
    this.rows.set(row.id, row);
    return toUser(row);
  }

  async findById(id: string): Promise<User | null> {
    const row = this.rows.get(id);
    return row ? toUser(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = this.findRow(email);
    return row ? toUser(row) : null;
  }

  /** For password sign-in only. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
    const row = this.findRow(email);
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const row = this.rows.get(id);
    if (row) {
      row.passwordHash = passwordHash;
    }
  }

  async updateEmail(id: string, email: string): Promise<User | null> {
    const row = this.rows.get(id);
    if (!row) {
      return null;
    }
    row.email = normalize(email);
    row.emailVerified = false; // nobody has proven the new address yet
    return toUser(row);
  }

  private findRow(email: string) {
    const normalized = normalize(email);
    return [...this.rows.values()].find((row) => row.email === normalized);
  }
}

// As the package passes addresses to handlers: an accent typed as two code points matches the stored one.
const normalize = (email: string) => email.trim().normalize('NFC').toLowerCase();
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

در مرحلهٔ بعد نوبت به یک **Credential Provider** می‌رسد. هر Provider، Request ورودی را بررسی می‌کند و کاربری را برمی‌گرداند که هویتش با اطلاعات آن Request تأیید می‌شود. اگر Request حاوی هیچ Credential قابل تشخیصی برای آن Provider نباشد، مقدار `null` برمی‌گرداند. `SessionCookieProvider` مقدار Session Cookie را می‌خواند، Session را بارگذاری می‌کند و آن را به متد `validate()` شما ارسال می‌کند تا کاربر را بارگذاری کند:

```typescript
@@filename(src/auth/session-auth.provider)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    // Adds this provider to the chain the guard runs for every request.
    registry.registerProvider(this);
  }

  // Called for every request with a live session cookie.
  // Returning null (the user was deleted) ends the session.
  validate(session: SessionRecord) {
    return this.usersRepository.findById(session.userId);
  }
}
```

Providerها کلاس‌های معمولی `@Injectable()` هستند؛ بنابراین هر وابستگی را که نیاز دارند تزریق می‌کنند و خودشان را ثبت می‌کنند: سازنده مقدار `this` را به `AuthenticationRegistry`، یعنی فهرست Providerهای پکیج که Guard به آن مراجعه می‌کند، تحویل می‌دهد. کلاس پایه، `SessionService` را از طریق Property Injection دریافت می‌کند و به همین دلیل سازنده تنها `UsersRepository` و Registry را فهرست می‌کند. از آنجا که `validate()` روی هر Request احراز هویت‌شده اجرا می‌شود، یک کاربر حذف‌شده بلافاصله دسترسی خود را از دست می‌دهد، نه هنگام انقضای Session. هنگامی که کاربران در همان پایگاه‌دادهٔ Sessionها قرار دارند، Store می‌تواند کاربر را در همان Query بخواند و به‌عنوان `session.extra` به `validate()` بدهد تا برای هر Request، به‌جای دو بار، فقط یک بار داده‌ها از پایگاه‌داده خوانده شوند؛ بخش [نگهداری Sessionها و Tokenها در پایگاه‌داده](/security/authentication#نگهداری-sessionها-و-tokenها-در-پایگاهداده) نحوهٔ این کار را نشان می‌دهد.

آن را در یک Module اختصاصی خودتان ارائه دهید. `AuthModule` تمام بخش‌هایی را که این آموزش اضافه می‌کند زیر `src/auth` نگه می‌دارد:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { SessionAuth } from './session-auth.provider.js';

@Module({
  imports: [UsersModule],
  providers: [SessionAuth],
})
export class AuthModule {}
```

اکنون `AuthenticationModule` را در Module ریشه، کنار `AuthModule` ثبت کنید:

```typescript
@@filename(src/app.module)
import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    AuthenticationModule.forRoot({
      session: {
        absoluteTtl: '14d', // signed out after 14 days, however active
        idleTtl: '3d', // or after 3 days without a request
      },
    }),
    UsersModule,
    AuthModule,
  ],
})
export class AppModule {}
```

`forRoot()` تنها مقادیر را می‌پذیرد: طول عمرها، Secretها، Client IDها و صفحاتی که ایمیل‌های شما به آن‌ها لینک می‌دهند. هیچ کلاسی در گزینه‌ها قرار نمی‌گیرد. Credential Providerها، Handlerهایی که بخش‌های بعدی اضافه می‌کنند و [Store پایگاه‌داده](/security/authentication#keep-sessions-and-tokens-in-your-database) همگی Providerهای Moduleهای خودتان هستند و هر یک از درون سازندهٔ خود ثبت می‌شود؛ در نتیجه در کنار وابستگی‌هایی که تزریق می‌کند قرار می‌گیرد و گزینه‌های Module داده‌های ساده باقی می‌مانند. طول عمرها به میلی‌ثانیه یا رشته‌هایی مانند `'15m'` و `'14d'` و حداکثر تا 100 سال هستند. `@nestjs/jwt` به‌جای میلی‌ثانیه، ثانیه را شمارش می‌کند؛ بنابراین یک طول عمر عددی کمتر از یک دقیقه هنگام راه‌اندازی هشدار ثبت می‌کند: مقدار `3600` در اینجا 3.6 ثانیه است، نه یک ساعت.

در زمان راه‌اندازی، پس از اجرای سازندهٔ تمام Providerها، Registry قفل می‌شود و زنجیره‌ای را که امتحان خواهد کرد در Log ثبت می‌کند:

```bash
LOG [AuthenticationModule] AuthenticationRegistry: providers SessionAuth
```

این Module یک Guard سراسری نیز ثبت می‌کند. از این پس، **هر Route نیازمند یک کاربر واردشده است** و به هر کس دیگری پاسخ `401 Unauthorized` می‌دهد. اگر برنامهٔ شما از قبل Routeهایی دارد که باید باز بمانند، مانند Health Check یا کاتالوگ محصولات، آن‌ها را با `@Public()` علامت‌گذاری کنید که بخش بعدی آن را معرفی می‌کند.

> info **نکته** Sessionها تا زمانی که یک Provider، Store را ثبت نکند در حافظه ذخیره می‌شوند و با تنظیم `NODE_ENV` روی `production`، Module از راه‌اندازی به این شکل خودداری می‌کند. یک [بخش بعدی](/security/authentication#keep-sessions-and-tokens-in-your-database) آن‌ها را به پایگاه‌دادهٔ شما منتقل می‌کند.

#### افزودن ثبت‌نام و ورود

ابتدا Body مربوط به Requestها را اعتبارسنجی کنید. ثبت‌نام حداقل طول رمز عبور را الزامی می‌کند؛ ورود این کار را نمی‌کند تا رمز عبوری که تحت یک قاعدهٔ قدیمی‌تر تنظیم شده همچنان کار کند:

```typescript
@@filename(src/auth/auth.dto)
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class SignUpDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}

export class SignInDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}
```

همان قواعد به‌صورت Zod Schema که Typeهای استنتاج‌شدهٔ آن‌ها جایگزین کلاس‌ها می‌شوند. Nest 12.1 هر شیء [Standard Schema](https://standardschema.dev/) از Zod، Valibot یا ArkType را از طریق `StandardSchemaValidationPipe` اعتبارسنجی می‌کند:

```typescript
@@filename(src/auth/auth.schemas)
import { z } from 'zod';

export const signUpSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
});
export type SignUpDto = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});
export type SignInDto = z.infer<typeof signInSchema>;
```

`PasswordHasher` رمزهای عبور را با scrypt (`crypto.scrypt`، روی Thread Pool مربوط به libuv تا Event Loop مسدود نشود) و به‌صورت پیش‌فرض با پارامترهای توصیه‌شدهٔ OWASP Hash می‌کند. یک Service دو کاری را که Controller نیاز دارد در بر می‌گیرد:

```typescript
@@filename(src/auth/credentials.service)
import { ConflictException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(email: string, password: string): Promise<User> {
    if (await this.usersRepository.findByEmail(email)) {
      throw new ConflictException('Email already registered');
    }
    // The address is unverified: anyone can type any email into a sign-up form.
    return this.usersRepository.create(email, { passwordHash: await this.passwordHasher.hash(password) });
  }

  /** The user, or `null` when the email or the password is wrong. */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(email);
    // With no account (or no password), verify() checks a dummy hash, so the
    // response time does not reveal which emails are registered.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found?.passwordHash) {
      return null;
    }
    // The cost settings changed since this hash was stored: upgrade it now,
    // while we have the plaintext.
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.usersRepository.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }
}
```

- `verify()` بدون Hash ذخیره‌شده، رمز عبور را در برابر یک Hash ساختگی بررسی می‌کند. یک ایمیل ناشناس و یک رمز عبور نادرست زمان یکسانی می‌برند و پاسخ یکسانی تولید می‌کنند؛ بنابراین هیچ‌کدام فاش نمی‌کند کدام ایمیل‌ها حساب کاربری دارند.
- رمزهای عبور با scrypt از `node:crypto` و با پارامترهای توصیه‌شدهٔ OWASP (N=2^17، r=8، p=1: حدود 128 MiB حافظه به‌ازای هر Hash) روی Thread Pool مربوط به libuv Hash می‌شوند. برخلاف bcrypt، تابع scrypt از نوع Memory-Hard است و به هیچ وابستگی Native نیاز ندارد. هر Hash پارامترهایی را که با آن‌ها ساخته شده ثبت می‌کند (`$scrypt$ln=17,r=8,p=1$...`). هنگامی که هزینه را با گزینهٔ `password` افزایش می‌دهید، `needsRehash()` مشخص می‌کند کدام Hashهای ذخیره‌شده باید ارتقا یابند و تنها لحظه‌ای که می‌توانید این کار را انجام دهید هنگام ورود کاربر است. تا آن زمان، `verify()` هنگام بررسی Hashهای قدیمی‌تر و کم‌هزینه‌تر، محاسبات تکمیلی انجام می‌دهد تا حجم کل محاسبات به اندازهٔ لازم برای پارامترهای جدید برسد. به این ترتیب، مدت‌زمان بررسی همچنان با حالت ثبت‌نشده بودن نشانی ایمیل یکسان است. کاهش هزینه را نمی‌توان به این شکل پنهان کرد: بررسی Hash ساخته‌شده با پارامترهای پرهزینه‌تر تا وقتی که به‌روز نشود، بیشتر طول می‌کشد. سقف مصرف حافظه برای هر Hash برابر با 1 GiB و سقف حجم محاسبات 16 برابر مقدار پیش‌فرض است. بنابراین اگر `r` برابر با 8 باشد، حداکثر مقدار `logN` برابر با 20 است. اگر پارامترها از این حدود فراتر بروند، هنگام راه‌اندازی خطا رخ می‌دهد و Hash ذخیره‌شده‌ای که با این پارامترها ساخته شده باشد هرگز تأیید نمی‌شود.
- `register()` نشانی را تأییدنشده باقی می‌گذارد. تایپ کردن یک ایمیل در فرم ثبت‌نام مالکیت آن را اثبات نمی‌کند.

Controller یک رمز عبور تأییدشده را به یک Session تبدیل می‌کند:

```typescript
@@filename(src/auth/auth.controller)
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';
import { SignInDto, SignUpDto } from './auth.dto.js';
import { CredentialsService } from './credentials.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly signInService: SignInService,
  ) {}

  @Post('sign-up')
  async signUp(@Body() body: SignUpDto) {
    const user = await this.credentialsService.register(body.email, body.password);
    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }

  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body() body: SignInDto) {
    const user = await this.credentialsService.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const { session } = await this.signInService.signIn(user.id, { method: 'password' });
    return { mfaRequired: session.mfa === 'pending' };
  }
}
```

با قرار دادن `@Public()` روی کلاس، بررسی Authentication برای هیچ‌یک از دو Route انجام نمی‌شود. `SignInService.signIn()` تنها محلی است که در آن یک عامل نخست به Session تبدیل می‌شود: در این مرحله، این متد را پس از بررسی رمز عبور فراخوانی می‌کنیم. برای ورود با Google و Magic Link نیز از همین متد استفاده می‌شود. این متد Session را می‌سازد و Session Cookie را مستقیماً روی Response، هم در Express و هم در Fastify، تنظیم می‌کند؛ بنابراین Controller نه به `@Req()` نیاز دارد و نه به `@Res()`:

- Cookie با نام `__Host-sid` حاوی یک Token تصادفی 256 بیتی است و ویژگی‌های `HttpOnly`، `Secure` و `SameSite=Lax` دارد. پیشوند `__Host-` به مرورگرها می‌گوید آن را تنها از همین Host بپذیرند؛ بنابراین صفحه‌ای روی یک زیردامنهٔ دیگر نمی‌تواند Session Cookie دلخواه خود را برای این Host تنظیم کند. تنها Hash از نوع SHA-256 مربوط به Token ذخیره می‌شود؛ بنابراین نشت Store مربوط به Sessionها امکان بازپخش آن‌ها را به‌عنوان Cookie نمی‌دهد.
- Session قبلی این مرورگر را حذف می‌کند که در برابر Session Fixation محافظت ایجاد می‌کند.
- درخواست ورود را که از صفحهٔ یک وب‌سایت دیگر ارسال شده باشد با کد 403 رد می‌کند. در غیر این صورت آن صفحه می‌توانست مرورگر مشتری را وارد حساب مورد نظر مهاجم کند (Login CSRF).
- مقدار `method` در Audit Trail ثبت می‌شود که بخش [امکان مدیریت Sessionها توسط مشتریان](/security/authentication#امکان-مدیریت-sessionها-توسط-مشتریان) به آن اشاره می‌کند.
- مقدار `mfaRequired` تا زمانی که [عامل دوم را اضافه کنید](/security/authentication#add-two-factor-authentication) برابر `false` باقی می‌ماند.

با Zod Schemaها، پارامترهای Body به‌جای کلاس، Schema خود را اعلام می‌کنند:

```typescript
@@filename(src/auth/auth.controller)
import { signInSchema, signUpSchema, type SignInDto, type SignUpDto } from './auth.schemas.js';
// ...
@Post('sign-up')
async signUp(@Body({ schema: signUpSchema }) body: SignUpDto) {
  // ...
}

@Post('sign-in')
@HttpCode(200)
async signIn(@Body({ schema: signInSchema }) body: SignInDto) {
  // ...
}
```

Controller را در `AuthModule` ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { SessionAuth } from './session-auth.provider.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [SessionAuth, CredentialsService],
})
export class AuthModule {}
```

> info **نکته** DTOها تنها توسط یک Validation Pipe اعمال می‌شوند: `ValidationPipe` را به‌صورت سراسری، به‌عنوان یک Provider از نوع `APP_PIPE` در `AppModule` یا با `useGlobalPipes()` در `main.ts` متصل کنید. با Zod Schemaها، به‌جای آن `StandardSchemaValidationPipe` را به همین شکل متصل کنید: هر برنامه از یکی از این دو استفاده می‌کند. صفحهٔ [اعتبارسنجی](/application/validation) گزینه‌های هر یک را دارد.

> info **نکته** Chrome، Firefox و curl نشانی `http://localhost` را به‌عنوان یک Origin امن در نظر می‌گیرند و Cookieهای `Secure` و `__Host-` را از آن می‌پذیرند؛ بنابراین در محیط توسعه نیازی به HTTPS ندارید. روی یک Host دیگر با HTTP ساده مانند یک نشانی LAN، در آنجا `cookie.secure` را در گزینه‌های `session` روی `false` تنظیم کنید؛ در این حالت نام Cookie برابر `sid` خواهد بود.

Session Cookie همچنین در برابر Cross-Site Request Forgery محافظت می‌شود. علاوه‌بر `SameSite=Lax`، Module این Cookie را روی Requestهای `POST`، `PUT`، `PATCH` و `DELETE` و همچنین Handshakeهای WebSocket که از Origin دیگری می‌آیند (بر اساس Headerهای `Sec-Fetch-Site`، `Origin` و `Host`) نادیده می‌گیرد؛ بنابراین آن Requestها ناشناس محسوب می‌شوند. Clientهایی که نه `Sec-Fetch-Site` و نه `Origin` ارسال می‌کنند، مانند curl و اپلیکیشن موبایل شما، تحت تأثیر قرار نمی‌گیرند. اگر برنامهٔ وب شما روی Origin متفاوتی نسبت به API اجرا می‌شود، آن را در `session.trustedOrigins` فهرست کنید.

در Nest 12.1 یا بالاتر، همچنین `app.enableCsrfProtection()` را در `main.ts` فراخوانی کنید. این متد همین تصمیم را با کد 403 برای تمام Routeها، از جمله Routeهای عمومی که هنوز Session برای محافظت ندارند، اعمال می‌کند. همان `trustedOrigins` موجود در گزینه‌های `session` را به آن ارسال کنید.

#### تأیید نشانی‌های ایمیل

هر کسی می‌تواند هر نشانی‌ای را در فرم ثبت‌نام وارد کند. تا زمانی که مشتری با باز کردن لینک ارسال‌شده به آن نشانی اثبات نکند که ایمیل متعلق به او است، فروشگاه آن را تأییدنشده در نظر می‌گیرد: سفارشی را که رسیدش به آن نشانی می‌رود نمی‌پذیرد و اجازه نمی‌دهد یک حساب Google یا یک Magic Link وارد آن حساب شود، همان‌طور که بخش‌های بعدی نشان می‌دهند. این پکیج لینک‌ها را می‌سازد و بررسی می‌کند. ارسال آن‌ها بر عهدهٔ برنامهٔ شما با کتابخانهٔ ایمیل دلخواهتان است؛ فروشگاه از `@nestjs/mail` استفاده می‌کند:

```bash
$ npm i --save @nestjs/mail
```

از این مرحله به بعد، برنامه تنظیمات را از متغیرهای محیطی می‌خواند. Public URL برنامه را به `.env` اضافه کنید. لینک‌های موجود در ایمیل‌ها به صفحات برنامهٔ وب در آن نشانی اشاره می‌کنند:

```bash
APP_URL=http://localhost:3000
```

> info **نکته** این آموزش برای کوتاه ماندن، مستقیماً `process.env` را می‌خواند. در یک برنامهٔ واقعی، متغیرهای محیطی را از طریق [`@nestjs/config`](/application/configuration) با یک Validation Schema بارگذاری کنید تا یک متغیر ناموجود یا نامعتبر برنامه را در زمان راه‌اندازی متوقف کند نه در نخستین Request، و مقادیر را از `ConfigService` بخوانید.

`MailModule` را در `AppModule` ثبت کنید. اکنون هر دو Module متغیرهای محیطی را می‌خوانند؛ بنابراین `AuthenticationModule` به `forRootAsync()` تغییر می‌کند: Factory آن در زمان راه‌اندازی اجرا می‌شود، در حالی که آرگومان `forRoot()` هنگام وارد شدن فایل ارزیابی می‌شود که تا زمانی که تمام مقادیر ثابت بودند مشکلی نداشت. با `@nestjs/config`، گزینهٔ `inject: [ConfigService]` را اضافه کنید و مقادیر را از Service تزریق‌شده بخوانید. در محیط توسعه، `LogMailTransport` هر ایمیل را در Log برنامه چاپ می‌کند تا بتوانید لینک‌ها را دنبال کنید؛ برای ارسال ایمیل واقعی، `SMTP_URL` را تنظیم کنید. `FileTemplateEngine` بدنهٔ ایمیل‌ها را از فایل‌های HTML در `src/mail/templates` (یک فایل به‌ازای هر ایمیل) رندر می‌کند:

```typescript
@@filename(src/app.module)
import { FileTemplateEngine, LogMailTransport, MailModule, SmtpTransport } from '@nestjs/mail';
// ...
import { join } from 'node:path';
// ...

@Module({
  imports: [
    MailModule.forRootAsync({
      useFactory: () => ({
        // Your provider in production. In development, each email (links
        // included) is printed to the log.
        transport: process.env.SMTP_URL ? new SmtpTransport({ url: process.env.SMTP_URL }) : new LogMailTransport(),
        // The emails' HTML: the templates in mail/templates, next to this file
        templates: new FileTemplateEngine({ dir: join(import.meta.dirname, 'mail/templates') }),
        from: 'Accounts <accounts@example.com>',
      }),
    }),
    AuthenticationModule.forRootAsync({
      // ...
```

TypeScript Compiler فایل‌های HTML را به `dist` منتقل نمی‌کند: قالب‌ها را به Assetها در `nest-cli.json` اضافه کنید، همان‌طور که در آموزش [Mail](/application/mail#register-the-mail-module) نشان داده شده است؛ آن آموزش Syntax قالب‌ها را نیز پوشش می‌دهد.

ایمیل تأیید یک قالب است. لینک میان دو جفت آکولاد قرار می‌گیرد که آن را Escape می‌کنند:

```html
@@filename(src/mail/templates/verify-email.html)
<p>Confirm the email address of your store account:</p>
<p><a href="{{ '{' }}{{ '{' }} url {{ '}' }}{{ '}' }}">Confirm my address</a></p>
<p>If you didn't create an account, ignore this email.</p>
```

یک کلاس Mail ایمیل را از روی قالب با لینک به‌عنوان Context رندر می‌کند، و یک `EmailVerificationHandler`، پکیج را به آن متصل می‌کند: `send()` لینک را ارسال می‌کند و `markVerified()` نشانی تأییدشده را در جدول کاربران شما ثبت می‌کند. مانند یک Credential Provider، هر Handler خود را با نام قابلیتی که به آن سرویس می‌دهد ثبت می‌کند:

```typescript
@@filename(src/auth/email-verification.mailer)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, EmailVerificationHandler, type EmailVerificationLink } from '@nestjs/authentication';
import { Mailer, type Mailable } from '@nestjs/mail';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class VerifyEmailMail implements Mailable<EmailVerificationLink> {
  render({ url }: EmailVerificationLink) {
    return {
      subject: 'Confirm your email address',
      template: 'verify-email',
      context: { url },
    };
  }
}

@Injectable()
export class EmailVerificationMailer extends EmailVerificationHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink) {
    await this.mailer.send(VerifyEmailMail, { to: link.email, data: link });
  }

  // Runs when the link is used. It verifies nothing if the address changed since.
  markVerified(userId: string, email: string) {
    return this.usersRepository.markEmailVerified(userId, email);
  }
}
```

`markVerified()` تنها نشانی‌ای را علامت‌گذاری می‌کند که لینک به آن ارسال شده است. اگر مشتری از آن زمان نشانی خود را تغییر داده باشد، لینک هیچ چیزی را تأیید نمی‌کند. Repository سطر را تنها تا زمانی به‌روزرسانی می‌کند که نشانی مطابقت داشته باشد، که در SQL یک به‌روزرسانی شرطی است (`UPDATE users SET email_verified = true WHERE id = $1 AND email = $2`):

```typescript
@@filename(src/users/users.repository)
/** Only if `email` is still the user's address: a link sent to an old one verifies nothing. */
async markEmailVerified(id: string, email: string): Promise<boolean> {
  const row = this.rows.get(id);
  if (!row || row.email !== normalize(email)) {
    return false;
  }
  row.emailVerified = true;
  return true;
}
```

هر قابلیت از دو بخش تشکیل می‌شود، یک Handler و یک گزینهٔ پیکربندی. Handler را در `AuthModule` ارائه دهید و صفحه‌ای را که لینک‌ها باز می‌کنند پیکربندی کنید. اگر فقط یکی از این دو را مشخص کنید، برنامه هنگام راه‌اندازی خطا می‌دهد و در پیام خطا مشخص می‌کند کدام بخش تعریف نشده است:

```typescript
@@filename(src/auth/auth.module)
providers: [
  SessionAuth,
  CredentialsService,
  EmailVerificationMailer,
],
```

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    session: {
      // ...
    },
    emailVerification: { url: `${process.env.APP_URL}/verify-email` },
  }),
}),
```

هنگام ثبت‌نام مشتری، لینک را ارسال کنید:

```typescript
@@filename(src/auth/auth.controller)
import { EmailVerificationService, Public, SignInService } from '@nestjs/authentication';
// ...
constructor(
  private readonly credentialsService: CredentialsService,
  private readonly signInService: SignInService,
  private readonly emailVerificationService: EmailVerificationService,
) {}

@Post('sign-up')
async signUp(@Body() body: SignUpDto) {
  const user = await this.credentialsService.register(body.email, body.password);
  await this.signInService.signIn(user.id, { method: 'password' });
  // The link in this email proves the customer owns the address.
  await this.emailVerificationService.send(user);
  return user;
}
```

سپس Endpointها را اضافه کنید. لینک صفحه‌ای از برنامهٔ وب را باز می‌کند که Token موجود در URL خود را با POST به API برمی‌گرداند: اسکنرهای ایمیل و پیش‌نمایش‌های لینک، لینک‌های داخل ایمیل را با Requestهای GET دنبال می‌کنند و پیش از کلیک مشتری آن را مصرف می‌کردند.

```typescript
@@filename(src/auth/email-verification.controller)
import { BadRequestException, Body, ConflictException, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, EmailVerificationService, Public } from '@nestjs/authentication';
import type { User } from '../users/user.js';

@Controller('auth/email')
export class EmailVerificationController {
  constructor(private readonly emailVerificationService: EmailVerificationService) {}

  // Called by the page the link opens, which POSTs the token from its URL.
  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(@Body('token') token: string) {
    const verified = await this.emailVerificationService.verify(token);
    if (!verified) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { email: verified.email, emailVerified: true };
  }

  // "Send the link again", to the signed-in customer's current address.
  @Post('verification')
  @HttpCode(202)
  async resend(@CurrentUser() user: User) {
    if (user.emailVerified) {
      throw new ConflictException('Email address already verified');
    }
    await this.emailVerificationService.send(user);
  }
}
```

- `EmailVerificationService.send()` مقدار SHA-256 Hash یک Token تصادفی 256 بیتی را همراه با شناسهٔ مشتری و نشانی ذخیره می‌کند و لینک را به Handler شما ارسال می‌کند. خود Token تنها در ایمیل وجود دارد.
- یک لینک یک بار، به مدت 24 ساعت (`emailVerification.ttl`) و تنها برای نشانی‌ای که به آن ارسال شده کار می‌کند. `verify()` برای Token ناشناس، مصرف‌شده یا منقضی‌شده و همچنین برای نشانی‌ای که پس از آن تغییر کرده `null` برمی‌گرداند و Route پاسخ 400 می‌دهد.
- `resend` دارای `@Public()` نیست: تنها یک مشتری واردشده می‌تواند لینک جدید درخواست کند و آن هم فقط به نشانی خودش؛ بنابراین Route هیچ اطلاعاتی دربارهٔ سایر حساب‌ها فاش نمی‌کند.

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  AuthController,
  EmailVerificationController,
],
```

این پکیج همچنین می‌تواند نشانی تأییدشده را روی یک Route الزامی کند: `@Authenticate()` با `verifiedEmail: true` به مشتری واردشده‌ای که نشانی‌اش تأیید نشده با کد 403 پاسخ می‌دهد. بخش [خواندن کاربر فعلی](/security/authentication#خواندن-کاربر-فعلی) از آن برای ثبت سفارش استفاده می‌کند.

> info **نکته** `LogMailTransport` متن هر ایمیل را در سطح `debug`، از جمله لینک‌ها، در Log ثبت می‌کند؛ بنابراین هرگز در محیط‌هایی که Logها به سامانهٔ دیگری ارسال می‌شوند از آن استفاده نکنید. در محیط Production، `SMTP_URL` را تنظیم کنید یا Transport دیگری مانند `ResendTransport` ارسال کنید. آموزش [Mail](/application/mail) گزینه‌ها را پوشش می‌دهد.

#### بازنشانی رمزهای عبور فراموش‌شده

مشتری‌ای که رمز عبور خود را فراموش کرده است درخواست لینک می‌دهد و در صفحه‌ای که لینک باز می‌کند رمز عبور جدیدی انتخاب می‌کند. ایمیل ارسال‌کنندهٔ لینک قالب دیگری است:

```html
@@filename(src/mail/templates/password-reset.html)
<p>Someone asked to reset the password of your store account.</p>
<p><a href="{{ '{' }}{{ '{' }} url {{ '}' }}{{ '}' }}">Choose a new password</a></p>
<p>The link works once, for an hour. If it wasn't you, ignore this email: your password stays as it is.</p>
```

این پکیج مالکیت Tokenها را بر عهده دارد؛ یک `PasswordResetHandler` حساب‌ها را پیدا می‌کند، ایمیل را ارسال می‌کند و Hash رمز عبور جدید را ذخیره می‌کند:

```typescript
@@filename(src/auth/password-reset.mailer)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, PasswordResetHandler, type PasswordResetLink } from '@nestjs/authentication';
import { Mailer, type Mailable } from '@nestjs/mail';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetLink> {
  render({ url }: PasswordResetLink) {
    return {
      subject: 'Reset your password',
      template: 'password-reset',
      context: { url },
    };
  }
}

@Injectable()
export class PasswordResetMailer extends PasswordResetHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  // The link goes to the address the account has stored, and works only while
  // the account keeps that address and this hash: any change invalidates it.
  async findUser(email: string) {
    const found = await this.usersRepository.findCredentials(email);
    return found && { id: found.user.id, email: found.user.email, passwordHash: found.passwordHash };
  }

  async send(link: PasswordResetLink) {
    await this.mailer.send(PasswordResetMail, { to: link.email, data: link });
  }

  updatePassword(userId: string, passwordHash: string) {
    return this.usersRepository.updatePasswordHash(userId, passwordHash);
  }
}
```

`findUser()` شناسهٔ حساب، نشانی ذخیره‌شده و Hash ذخیره‌شدهٔ رمز عبور را برمی‌گرداند. برای حسابی که رمز عبور ندارد، مقدار Hash برابر `null` است. لینک به همان نشانی ذخیره‌شده می‌رود و هرگز به نشانی تایپ‌شده در فرم ارسال نمی‌شود: جست‌وجویی که نشانه‌های اکسنت یا نقطه‌ها را نادیده بگیرد، مانند Collation پیش‌فرض MySQL، در غیر این صورت لینک یک مشتری را برای کسی که نشانی مشابهی تایپ کرده ارسال می‌کرد. یک لینک تنها تا زمانی کار می‌کند که نشانی و Hash بدون تغییر مانده باشند؛ بنابراین تغییر رمز عبور از هر مسیری، لینک‌های ارسال‌شدهٔ پیش از آن را باطل می‌کند. خالی گذاشتن نشانی یا Hash خطا محسوب می‌شود و پکیج به‌جای ارسال لینک آن را در Log ثبت می‌کند.

اگر برنامهٔ شما رمزهای عبور را با ابزاری غیر از `PasswordHasher` مانند Argon2 یا bcrypt Hash می‌کند، متد `hashPassword()` را به Handler بدهید. در این صورت `reset()` به‌جای Hash از نوع scrypt، Hash برگشتی آن را ذخیره می‌کند تا رمز عبور جدید در قالبی باشد که ورود شما بررسی می‌کند:

```typescript
@@filename(src/auth/password-reset.mailer)
import * as argon2 from 'argon2';
// ...
hashPassword(password: string) {
  return argon2.hash(password);
}
```

این متد رمز عبور را دقیقاً همان‌طور که مشتری تایپ کرده، پس از پذیرش توسط `reset()`، دریافت می‌کند: غیرخالی و حداکثر 4 KiB. هر محدودیت سخت‌گیرانه‌تر Hasher شما، مانند محدودیت 72 بایتی bcrypt، بر عهدهٔ خودتان است که پیش از فراخوانی `reset()` بررسی کنید. اگر `hashPassword()` خطا پرتاب کند، رمز عبور و وضعیت ورودها همان‌طور که بودند باقی می‌مانند و لینک دوباره کار می‌کند.

بازنشانی رمز عبور را کنار تأیید ایمیل فعال کنید؛ Handler در `AuthModule` و صفحه در گزینه‌ها:

```typescript
@@filename(src/auth/auth.module)
providers: [
  SessionAuth,
  CredentialsService,
  EmailVerificationMailer,
  PasswordResetMailer,
],
```

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    emailVerification: { url: `${process.env.APP_URL}/verify-email` },
    passwordReset: { url: `${process.env.APP_URL}/reset-password` },
  }),
}),
```

یک Endpoint نشانی را می‌گیرد و دیگری Token و رمز عبور جدید را که از قواعد ثبت‌نام پیروی می‌کند:

```typescript
@@filename(src/auth/auth.dto)
// ...

export class EmailDto {
  @IsEmail()
  email: string;
}

/** The token from the reset link, and the new password, under the sign-up rules. */
export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
export const emailSchema = z.object({
  email: z.email(),
});
export type EmailDto = z.infer<typeof emailSchema>;

/** The token from the reset link, and the new password, under the sign-up rules. */
export const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(12).max(128),
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
```

```typescript
@@filename(src/auth/password-reset.controller)
import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { PasswordResetService, Public } from '@nestjs/authentication';
import { EmailDto, ResetPasswordDto } from './auth.dto.js';

@Public()
@Controller('auth/password')
export class PasswordResetController {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  // The same answer, as fast, whether or not the address has an account:
  // request() returns before it looks the address up.
  @Post('forgot')
  @HttpCode(202)
  forgot(@Body() body: EmailDto) {
    this.passwordResetService.request(body.email);
  }

  // Called by the page the link opens, with the token from its URL and the new password.
  @Post('reset')
  @HttpCode(200)
  async reset(@Body() body: ResetPasswordDto) {
    const result = await this.passwordResetService.reset(body.token, body.password, { signIn: true });
    if (!result) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { mfaRequired: result.signedIn?.session.mfa === 'pending' };
  }
}
```

- `request()` پیش از جست‌وجوی نشانی برمی‌گردد. یافتن حساب، ذخیرهٔ Token و ارسال ایمیل پس از ارسال Response انجام می‌شوند؛ بنابراین چه نشانی ثبت شده باشد و چه نشده باشد، Route در مدت‌زمان یکسان همان پاسخ 202 را برمی‌گرداند. به این ترتیب، از روی پاسخ Route نمی‌توان فهمید چه کسی حساب دارد. به همین دلیل `forgot` چیزی را `await` نمی‌کند. هر خطایی پس از Response، مانند از کار افتادن Mail Server، در Log ثبت می‌شود.
- یک لینک یک بار، به مدت یک ساعت (`passwordReset.ttl`) و تنها تا زمانی کار می‌کند که حساب همچنان همان نشانی و رمز عبوری را داشته باشد که هنگام ارسال لینک داشت.
- `reset()` مقدار Hash رمز عبور جدید را ذخیره می‌کند، سایر لینک‌های بازنشانی مشتری را باطل می‌کند و تمام Sessionهای حساب و همچنین تمام Refresh Tokenها را (پس از آنکه برنامه [آن‌ها را صادر کند](/security/authentication#issue-tokens-to-the-mobile-app)) پایان می‌دهد تا هر کسی که رمز عبور قدیمی را می‌دانست از همه‌جا خارج شود. [API Keyها](/security/authentication#api-keyها) در جدول خود شما نگهداری می‌شوند و معتبر باقی می‌مانند: برای لغو اعتبار آن‌ها نیز هنگام وقوع Event `password-reset` آن‌ها را باطل کنید. اگر رمز عبور خالی باشد یا بیش از 4 KiB حجم داشته باشد، این متد بدون مصرف لینک `null` برمی‌گرداند تا مشتری بتواند دوباره تلاش کند. با تنظیم `signIn: true`، این متد پس از بازنشانی رمز عبور، مشتری را از طریق `SignInService` در همین مرورگر وارد می‌کند؛ بنابراین مشتری دارای [Two-Factor Authentication](/security/authentication#add-two-factor-authentication) همچنان باید کد وارد کند.
- لینک نشانی را نیز اثبات می‌کند؛ بنابراین `reset()` آن را از طریق `markVerified()` شما به‌عنوان تأییدشده علامت‌گذاری می‌کند. این کار حسابی را نیز که شخص دیگری با نشانی مشتری ثبت‌نام کرده نجات می‌دهد: بازنشانی، رمز عبور فرد غریبه را جایگزین و او را خارج می‌کند.
- برای مشتری‌ای که ایمیل را روی دستگاه دیگری می‌خواند یا Client بدون صفحه برای لینک، ایمیل می‌تواند یک کد کوتاه نیز داشته باشد: بخش [افزودن کد به ایمیل بازنشانی رمز عبور](/security/authentication#افزودن-کد-به-ایمیل-بازنشانی-رمز-عبور) را ببینید.

با Zod Schemaها:

```typescript
@@filename(src/auth/password-reset.controller)
import { emailSchema, resetPasswordSchema, type EmailDto, type ResetPasswordDto } from './auth.schemas.js';
// ...
@Post('forgot')
@HttpCode(202)
forgot(@Body({ schema: emailSchema }) body: EmailDto) {
  this.passwordResetService.request(body.email);
}

@Post('reset')
@HttpCode(200)
async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
  // ...
}
```

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  AuthController,
  EmailVerificationController,
  PasswordResetController,
],
```

#### خواندن کاربر فعلی

`@CurrentUser()` کاربری را که `validate()` بارگذاری کرده تزریق می‌کند:

```typescript
@@filename(src/users/me.controller)
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { User } from './user.js';

@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: User) {
    return user;
  }
}
```

`@CurrentUser('id')` تنها یک ویژگی را تزریق می‌کند. `@CurrentSession()` آنچه را که Provider به‌عنوان Session در نظر می‌گیرد تزریق می‌کند: در اینجا، Record ذخیره‌شدهٔ Session.

> info **نکته** اختیاری: Type کاربر خود را یک بار به پکیج معرفی کنید تا Typeهای آن نیز هماهنگ شوند. Interface `AuthenticationTypes` از `@nestjs/authentication` را در یک بلوک `declare module` با `user: User` گسترش دهید (در این آموزش در `src/auth/auth-types.ts` نگهداری می‌شود). از آن پس `@CurrentUser('key')` تنها کلیدهای `User` را می‌پذیرد و Type مقدار بازگشتی آن همان Type ویژگی انتخاب‌شده است. همچنین `AuthenticationContext.user` و `.session` نیز دارای Type می‌شوند. یک کلید `sessionExtra` نوع `SessionRecord.extra` را تعیین می‌کند، یعنی آنچه یک Session Store همراه هر Session می‌خواند (به‌صورت `SessionExtra` Export شده و بدون این کلید `unknown` است). این کار نوع خود پارامتر را مشخص نمی‌کند: یک Parameter Decorator کنترلی بر Annotation ندارد، بنابراین `user: User` روی پارامتر باقی می‌ماند. همچنین این یک Type کاربر برای کل برنامه است؛ بنابراین برنامه‌ای با دو نوع Principal همچنان Annotationها را نگه می‌دارد. همین Interface گزینهٔ `refreshTokens: false` را برای برنامه‌ای که [Refresh Tokenها را غیرفعال می‌کند](/security/authentication#issue-tokens-to-the-mobile-app) می‌پذیرد.

```typescript
@@filename(src/users/users.module)
@Module({
  controllers: [MeController],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
```

علاوه بر Controllerها، بخش‌های دیگری از برنامه هم به اطلاعات کاربر نیاز دارند. سفارش‌ها متعلق به مشتری ثبت‌کنندهٔ آن‌ها هستند و `OrdersService` آن مشتری را از `AuthenticationContext` می‌خواند تا Controller نیازی به ارسال کاربر به لایه‌های پایین‌تر نداشته باشد:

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

```typescript
@@filename(src/orders/orders.service)
import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import type { Order, OrderItem } from './order.js';

// Stand-in for the products table: product id → price in cents.
const PRICES = new Map([
  ['salmon-kibble-2kg', 2499],
  ['clumping-litter-10l', 1599],
]);

@Injectable()
export class OrdersService {
  private readonly orders: Order[] = [];

  constructor(private readonly authenticationContext: AuthenticationContext) {}

  findMine(): Order[] {
    const { id } = this.authenticationContext.requireUser();
    return this.orders.filter((order) => order.userId === id);
  }

  place(items: OrderItem[]): Order {
    const { id: userId } = this.authenticationContext.requireUser();
    const total = items.reduce((sum, item) => sum + this.price(item.productId) * item.quantity, 0);
    const order: Order = { id: randomUUID(), userId, items, total, status: 'pending' };
    this.orders.push(order);
    return order;
  }

  private price(productId: string): number {
    const price = PRICES.get(productId);
    if (price === undefined) {
      throw new BadRequestException(`Unknown product ${productId}`);
    }
    return price;
  }
}
```

```typescript
@@filename(src/orders/orders.controller)
import { Body, Controller, Get, Post } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import type { OrderItem } from './order.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findMine() {
    return this.ordersService.findMine();
  }

  // Receipts and shipping updates go to the customer's email address,
  // so it must be one they proved.
  @Authenticate({ verifiedEmail: true })
  @Post()
  place(@Body('items') items: OrderItem[]) {
    return this.ordersService.place(items);
  }
}
```

`@Authenticate()` با `verifiedEmail: true` تنها به مشتریانی با نشانی تأییدشده اجازهٔ ثبت سفارش می‌دهد. هر کاربر واردشدهٔ دیگری کد 403 با `error` برابر `email_unverified` دریافت می‌کند که به برنامهٔ وب می‌گوید از مشتری بخواهد [لینک تأیید](/security/authentication#verify-email-addresses) را باز کند یا خود برنامه لینک را دوباره بفرستد. این کد 403 است نه 401: ورود مجدد کمکی نمی‌کند. `GET /orders` چنین الزامی ندارد. به‌صورت پیش‌فرض Guard ویژگی `emailVerified` را از کاربری که `validate()` بارگذاری کرده می‌خواند؛ `EmailVerificationHandler` شما می‌تواند در صورتی که Type کاربر شما آن را به شکل دیگری ذخیره می‌کند، `isVerified(user)` را بازنویسی کند.

```typescript
@@filename(src/orders/orders.module)
import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
```

`OrdersModule` را به `imports` در `AppModule` اضافه کنید:

```typescript
@@filename(src/app.module)
UsersModule,
AuthModule,
OrdersModule,
```

`AuthenticationContext` یک Singleton است. این Service کاربر Request فعلی را از یک `AsyncLocalStorage` می‌خواند که Module پیرامون هر Handler باز می‌کند؛ بنابراین در هر چیزی که Handler فراخوانی یا await می‌کند، صرف‌نظر از تعداد Requestهای هم‌زمان، دقیق است. `requireUser()` کاربر را برمی‌گرداند یا یک `AuthenticationError` پرتاب می‌کند که Module روی هر Transport با کد 401 به آن پاسخ می‌دهد. خارج از یک Request، در یک Queue Consumer یا Cron Job، `AuthenticationContext` خالی است و متد `run()` آن یک تابع را در نقش کاربر مشخصی اجرا می‌کند. همچنین در Middleware، Guardها و Exception Filterها که خارج از Handler اجرا می‌شوند خالی است.

#### صدور Token برای اپلیکیشن موبایل

اپلیکیشن موبایل فروشگاه به‌جای Cookie، با Bearer Token احراز هویت می‌کند. این اپلیکیشن یک JWT Access Token کوتاه‌مدت در Header `Authorization` ارسال می‌کند و آن را با یک Refresh Token بلندمدت تمدید می‌کند.

یک Secret امضا به `.env` اضافه کنید. این مقدار باید دست‌کم 32 بایت باشد. بدون آن، برنامه از راه‌اندازی خودداری می‌کند و نام گزینه را اعلام می‌کند: `accessToken.key` الزامی است.

```bash
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

برنامه هم Access Tokenها را صادر و هم اعتبارسنجی می‌کند؛ بنابراین آن‌ها را یک بار با گزینه‌های `accessToken` توصیف کنید. کلید آن‌ها را امضا می‌کند و Issuer، Audience و طول عمر در هر Token قرار می‌گیرند و در هر Request بررسی می‌شوند:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    session: {
      // ...
    },
    accessToken: {
      key: process.env.JWT_SECRET!,
      issuer: 'https://api.example.com',
      audience: 'mobile-app',
      ttl: '15m',
    },
  }),
}),
```

با یک Secret به‌عنوان کلید، Tokenها با HS256 امضا می‌شوند. دومین Credential Provider آن‌ها را اعتبارسنجی می‌کند. `JwtBearerProvider` Header `Authorization` را می‌خواند، امضا را در برابر کلید `accessToken` و همچنین `exp`، `iss` و `aud` را بررسی می‌کند و Claimهای تأییدشده را به `validate()` شما ارسال می‌کند:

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
    // Second in the chain, after SessionAuth (order 0).
    registry.registerProvider(this, { order: 1 });
  }

  // Called after the signature and claims checked out.
  // Returning null (the user was deleted) rejects the token.
  validate({ sub }: JwtClaims) {
    return sub ? this.usersRepository.findById(sub) : null;
  }
}
```

> info **نکته** HS256 با یک Secret مشترک برای APIهایی که هم Tokenهای خود را صادر و هم اعتبارسنجی می‌کنند مناسب است. اگر Serviceهای دیگری نیز آن‌ها را اعتبارسنجی می‌کنند، کلید `accessToken` را یک Private Key از نوع ES256 قرار دهید: در این صورت `JwtAuth` با کلید عمومی متناظر، Tokenها را اعتبارسنجی می‌کند و سایر Serviceها نیز می‌توانند همین کار را انجام دهند. برای پذیرش Token از یک Issuer دیگر، URL مربوط به `jwks` آن را که باید https باشد (http ساده تنها روی localhost مجاز است) یا `key` عمومی آن را به‌همراه `issuer` و `audience` به `super()` ارسال کنید: هر دو الزامی هستند، زیرا یک Identity Provider تمام Tokenهای Clientها را با همان کلیدها امضا می‌کند. برای Tokenهای بدون Audience، `audience: false` ارسال کنید و Claim مشخص‌کنندهٔ Client خود را در `validate()` بررسی کنید. برای اختلاف ساعت Issuer دیگر `clockTolerance: '30s'` و برای رد Tokenهای قدیمی‌تر `maxAge: '1h'` اضافه کنید. `jwks` به‌صورت پیش‌فرض `RS256` و `ES256` را می‌پذیرد: اگر Issuer شما با الگوریتم دیگری امضا می‌کند، آن را در `algorithms` مانند `['PS256']` فهرست کنید. الگوریتم‌های `HS` با `jwks` رد می‌شوند. برای اشتراک‌گذاری یک مجموعه کلید میان چند Provider، به‌جای URL یک `JwksClient` به‌عنوان `jwks` ارسال کنید که `cacheTtl` (پیش‌فرض `'10m'`)، `cooldown` (پیش‌فرض `'30s'`) و `timeout` (پیش‌فرض `'5s'`) می‌پذیرد. کلیدها متن PEM یا یک `KeyObject` هستند؛ یک JWK را با `createPublicKey()` از `node:crypto` با ارسال JWK به‌عنوان `key` و `'jwk'` به‌عنوان `format` وارد کنید. یک `key` یا `jwks` خالی، مانند متغیر محیطی تنظیم‌نشده، به‌جای بازگشت به گزینه‌های `accessToken` در زمان راه‌اندازی شکست می‌خورد. هر Service مستقلی که تنها Tokenها را اعتبارسنجی می‌کند می‌تواند `accessToken` را به‌کلی حذف کند و آنچه با آن اعتبارسنجی می‌کند، یعنی `key` مشترک یا `jwks` همراه `issuer` و `audience`، را به `super()` بدهد.

آن را در `AuthModule` ارائه دهید:

```typescript
@@filename(src/auth/auth.module)
providers: [
  SessionAuth,
  JwtAuth,
  CredentialsService,
],
```

برای هر Request، Guard به ترتیب صعودی `order` از Providerها می‌پرسد و نخستین Provider برگردانندهٔ کاربر برنده می‌شود. `SessionAuth` با ترتیب پیش‌فرض `0` ثبت شده و `JwtAuth` ترتیب `1` را خواسته است؛ بنابراین Request دارای Session Cookie توسط `SessionAuth` وارد می‌شود و Request دارای Bearer Token که Cookie ندارد از `SessionAuth` مقدار `null` می‌گیرد و توسط `JwtAuth` پردازش می‌شود. ترتیب هنگام ثبت مشخص می‌شود و به ترتیب ساخت Providerها توسط Nest سپرده نمی‌شود: آن ترتیب از گراف Module پیروی می‌کند و با جابه‌جا شدن یک Provider به Module دیگر یا افزودن یک Import تغییر می‌کند. دو Provider با order یکسان هنگام راه‌اندازی با ذکر نام هر دو شکست می‌خورند. Request بدون هیچ‌کدام کد 401 با `errorCode` برابر `missing_credentials` می‌گیرد؛ Header `WWW-Authenticate` آن فهرست موارد پذیرفته‌شده توسط Providerها را نمایش می‌دهد: `Bearer realm="store"`. هر Token که در اعتبارسنجی شکست بخورد کد 401 می‌گیرد که دلیل آن را طبق RFC 6750 بیان می‌کند، برای نمونه `error="invalid_token", error_description="token expired"`. این پیام به اپلیکیشن موبایل می‌گوید تمدید انجام دهد.

اکنون Endpointهایی که Token صادر می‌کنند:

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

  // An unknown, expired or reused refresh token gets a 401.
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.tokenService.refresh(refreshToken);
  }
}
```

`TokenService.issue()` یک Access Token با گزینه‌های `accessToken` امضا می‌کند، یک Refresh Token صادر می‌کند و هر دو را همراه با `expiresIn` (طول عمر Access Token به ثانیه) برمی‌گرداند. Refresh Tokenها Opaque هستند و به‌صورت Hash ذخیره می‌شوند. هر یک تنها یک بار کار می‌کند: `refresh()` آن را مصرف می‌کند و جانشین آن را همراه با یک Access Token جدید برمی‌گرداند. جانشین‌های یک ورود یک Family تشکیل می‌دهند. اگر یک Token مصرف‌شده بازگردد، دو طرف آن را در اختیار دارند، یک سارق و اپلیکیشن؛ بنابراین Service کل Family را ابطال می‌کند و هر دو باید دوباره وارد شوند. یک Refresh Token ناشناس، منقضی‌شده یا استفاده‌شدهٔ مجدد خطای `RefreshTokenError` (از نوع `AuthenticationError`) پرتاب می‌کند که Module به آن با 401 پاسخ می‌دهد؛ بنابراین `refresh` به مدیریت خطای جداگانه نیاز ندارد.

Claim `amr` نحوهٔ ورود کاربر را ثبت می‌کند و [Two-Factor Authentication](/security/authentication#add-two-factor-authentication) به آن متکی است. `issue()` مقادیر `claims` را همراه Refresh Token Family ذخیره می‌کند و `refresh()` آن‌ها را در هر Access Token جدید قرار می‌دهد تا Tokenهای تمدیدشده همان ورود را توصیف کنند. اطلاعاتی را که ممکن است تغییر کنند، مانند Roleها، در `claims` قرار ندهید، زیرا آن‌ها تا پایان عمر Family در Tokenها باقی می‌مانند. در عوض `validate()` کاربر فعلی را در هر Request بارگذاری می‌کند.

برخی Claimها به‌جای کاربر، Session را توصیف می‌کنند، مانند Workspace فعلی یک برنامهٔ Multi-Tenant. برای تغییر یکی از آن‌ها، یک تابع `claims` به `refresh()` ارسال کنید. این تابع نسخه‌ای از Claimهای Family و شناسهٔ کاربر را دریافت می‌کند و Claimهای Access Token جدید و تمام تمدیدهای بعدی Family را برمی‌گرداند. می‌تواند async باشد و برای رد تغییر خطا پرتاب کند که در این صورت Refresh Token مصرف‌نشده باقی می‌ماند:

```typescript
@Post('workspace')
@HttpCode(200)
switchWorkspace(@Body() { refreshToken, workspaceId }: SwitchWorkspaceDto) {
  return this.tokenService.refresh(refreshToken, {
    claims: async (claims, userId) => {
      if (!(await this.workspacesService.isMember(userId, workspaceId))) {
        throw new ForbiddenException();
      }
      return { ...claims, workspace: workspaceId };
    },
  });
}
```

Service مقادیر `amr`، `auth_time` و Claimهای ثبت‌شدهٔ JWT (`sub`، `iss`، `exp` و بقیه) را در خروجی تابع نادیده می‌گیرد: `amr` و `auth_time` مقادیر خود از زمان ورود را حفظ می‌کنند و Service بقیه را مانند هر تمدید دیگری تنظیم می‌کند؛ بنابراین یک تغییر نمی‌تواند کاربر را عوض کند یا عامل دوم اضافه کند. مانند دو تمدید هم‌زمان روی یک Token، ارسال هم‌زمان یک تغییر و یک تمدید به‌عنوان استفادهٔ مجدد محسوب می‌شود؛ بنابراین Client باید پیش از شروع بعدی منتظر پایان اولی بماند.

یک Service که Access Tokenهای کوتاه‌مدت امضا می‌کند و از Clientهایش می‌خواهد دوباره وارد شوند می‌تواند Refresh Tokenها را خاموش کند. با تنظیم `refreshToken` روی `false`، متد `issue()` تنها `accessToken` و `expiresIn` برمی‌گرداند و چیزی ذخیره نمی‌کند؛ بنابراین برنامه به `RefreshTokenStore` نیاز ندارد. Response مربوط به Endpoint صدور Token هیچ Refresh Token ندارد: Clientها هنگام انقضای Access Token دوباره وارد می‌شوند. `refresh()` و `revoke()` خطا پرتاب می‌کنند و اعلام می‌کنند Refresh Tokenها غیرفعال هستند، و `revokeAll()` کاری انجام نمی‌دهد. عامل دوم و Claim `amr` مانند قبل کار می‌کنند. مقدار `refreshTokens: false` را روی `AuthenticationTypes` نیز اعلام کنید تا `issue()` به‌جای `TokenPair` دارای نوع `AccessTokenResult` باشد:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    accessToken: {
      key: process.env.JWT_SECRET!,
      // ...
    },
    refreshToken: false,
  }),
}),
```

```typescript
@@filename(src/auth/auth-types)
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    // ...
    refreshTokens: false;
  }
}
```

گزینه، رفتار برنامه را در Runtime تعیین می‌کند و اعلان فقط به Compiler اطلاع می‌دهد. اگر گزینه را بدون اعلان تنظیم کنید، برنامه هیچ Refresh Token دریافت نمی‌کند، هرچند از دید Compiler نوع آن رشته است. در این حالت فراخوانی `refresh()` خطا پرتاب می‌کند. تنظیم `refreshToken` روی `false` بدون `accessToken` چیزی را تغییر نمی‌دهد و هنگام راه‌اندازی هشدار ثبت می‌کند.

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  AuthController,
  EmailVerificationController,
  PasswordResetController,
  TokensController,
],
```

#### افزودن Two-Factor Authentication

مشتریان می‌توانند از حساب‌های خود با یک اپلیکیشن Authenticator (رمزهای یک‌بارمصرف مبتنی بر زمان یا TOTP) محافظت کنند. `mfa` را در `AppModule` پیکربندی کنید:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    mfa: {
      issuer: 'example.com',
      encryption: { keys: [process.env.TOTP_ENCRYPTION_KEY!] },
    },
  }),
}),
```

Server برای بررسی کدها باید TOTP Secret را دوباره بخواند؛ بنابراین برخلاف رمز عبور، نمی‌توان آن را Hash کرد. `MfaService` هر Secret را پیش از رسیدن به فضای ذخیره‌سازی با AES-256-GCM و مقید به کاربرش رمزنگاری می‌کند و تنها برای بررسی کد رمزگشایی می‌کند. هر کسی نسخه‌ای از پایگاه‌دادهٔ شما را داشته باشد اما کلید را نه، نمی‌تواند کد تولید کند. کلید الزامی است: پیکربندی `mfa` بدون `encryption` هنگام راه‌اندازی خطا پرتاب می‌کند. (`encryption: false` به‌طور عمدی برای تست‌ها Secret را به‌صورت Plaintext ذخیره می‌کند.) Secret کوتاه‌تر از 128 بیت هرگز تأیید نمی‌شود: `enroll()` یک Secret با طول 160 بیت می‌سازد، اما Secretهای واردشده از سیستم دیگری ممکن است کوتاه‌تر باشند و کاربران آن‌ها باید دوباره Authenticator ثبت کنند.

کلید را به `.env` اضافه کنید. یک کلید رشته‌ای باید دست‌کم 32 نویسه دادهٔ تصادفی داشته باشد:

```bash
# Generate with: openssl rand -base64 32
TOTP_ENCRYPTION_KEY=
```

> info **نکته** برای چرخاندن کلید، کلید جدید را در جایگاه اول `keys` قرار دهید و کلید قدیمی را پس از آن نگه دارید. کلید اول رمزنگاری می‌کند، تمام کلیدهای فهرست رمزگشایی می‌کنند و Secretها هنگام استفاده با کلید جدید دوباره رمزنگاری می‌شوند. پس از آنکه هیچ Secret از کلید قدیمی استفاده نکرد آن را حذف کنید. کلیدها نیازی به نام ندارند: هر Secret رمزنگاری‌شده شناسه‌ای مشتق از کلید خود ثبت می‌کند.

تا زمانی که `mfa` پیکربندی نشود، Two-Factor Authentication خاموش است. بدون آن، `MfaService.isEnrolled()` بدون خواندن Store مقدار `false` برمی‌گرداند. در نتیجه هنگام ورود هرگز از کاربر کد خواسته نمی‌شود و سایر متد‌های `MfaService` پیش از دسترسی به ذخیره‌سازی خطای `MFA is not configured` پرتاب می‌کنند. حذف `mfa` از گزینه‌ها، Two-Factor Authentication را برای تمام مشتریان، از جمله آن‌هایی که پیش‌تر Authenticator ثبت کرده‌اند، خاموش می‌کند.

Endpointهای MFA یک Authenticator را ثبت، تأیید و ورود را تکمیل می‌کنند:

```typescript
@@filename(src/auth/mfa.controller)
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Authenticate, CurrentUser, MfaService, Public, SignInService } from '@nestjs/authentication';
import type { User } from '../users/user.js';

@Controller('auth/mfa')
export class MfaController {
  constructor(
    private readonly mfaService: MfaService,
    private readonly signInService: SignInService,
  ) {}

  // Returns the otpauth:// URI for the web app to show as a QR code,
  // and the secret for people who type it in instead.
  @Post('enroll')
  enroll(@CurrentUser() user: User) {
    return this.mfaService.enroll(user.id, user.email);
  }

  // A new phone. The current authenticator keeps working until /confirm
  // receives a code from the new one.
  @Authenticate({ mfa: true })
  @Post('replace')
  replace(@CurrentUser() user: User) {
    return this.mfaService.enroll(user.id, user.email, { replace: true });
  }

  // The first code proves the authenticator works, and that this browser has
  // it: the session passes the second factor from here on, under a new cookie.
  // Recovery codes are shown once.
  @Post('confirm')
  @HttpCode(200)
  async confirm(@CurrentUser('id') userId: string, @Body('code') code: string) {
    if (!(await this.signInService.confirmMfa(userId, code))) {
      throw new UnauthorizedException('Invalid code');
    }
    return { recoveryCodes: await this.mfaService.generateRecoveryCodes(userId) };
  }

  // Second step of signing in. A pending session counts as signed in
  // nowhere, so the route is public: completeMfa() reads the session cookie.
  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(@Body('code') code: string | undefined, @Body('recoveryCode') recoveryCode: string | undefined) {
    const issued = await this.signInService.completeMfa({ code, recoveryCode });
    if (!issued) {
      throw new UnauthorizedException('Invalid code');
    }
    return { mfa: issued.session.mfa };
  }
}
```

- `enroll()` یک Secret جدید و تأییدنشده ذخیره می‌کند و آن را همراه با یک URI از نوع `otpauth://` برمی‌گرداند که برنامهٔ وب به‌صورت QR Code نمایش می‌دهد. پس از تأیید یک Authenticator، `enroll()` از بازنویسی آن خودداری می‌کند و `MfaAlreadyEnrolledError` پرتاب می‌کند که Module با کد 409 و `Authenticator already enrolled` به آن پاسخ می‌دهد. بازنویسی آن تا زمان تأیید مورد جدید، Two-Factor Authentication را خاموش می‌کرد.
- `replace` وضعیت تعویض گوشی را مدیریت می‌کند. `enroll()` با `replace: true` یک Secret دوم را آماده می‌کند و Authenticator فعلی تا زمانی که `confirm()` کدی از مورد جدید دریافت کند به کار خود ادامه می‌دهد. `@Authenticate()` با `mfa: true` این Route را نیازمند عامل دوم تأییدشده می‌کند تا یک رمز عبور سرقت‌شده به‌تنهایی نتواند Authenticator فرد دیگری را جایگزین کند.
- `SignInService.confirmMfa()` پس از تولید یک کد معتبر، Authenticator را فعال می‌کند تا اشتباه در وارد کردن Secret باعث از دست رفتن دسترسی کاربر نشود. آن کد همچنین اثبات می‌کند این مرورگر Authenticator را در اختیار دارد؛ بنابراین Session تأیید و Cookie جدیدی برای آن تنظیم می‌شود و مشتری می‌تواند بلافاصله بدون ورود مجدد از Routeهای نیازمند عامل دوم استفاده کند. تأییدیه‌ای که با Bearer Token ارسال شود، چون Session ندارد، تنها Authenticator را فعال می‌کند. ده Recovery Code برگشتی Route تنها همین یک بار نمایش داده می‌شوند و با یک Hash کند که با شناسهٔ مشتری Salt شده ذخیره می‌شوند تا نسخه‌ای از پایگاه‌داده آن‌ها را فاش نکند.
- پس از تأیید یک Authenticator، `SignInService.signIn()` برای آن کاربر Sessionهای **در انتظار** ایجاد می‌کند. یک Session در انتظار هیچ‌جا واردشده محسوب نمی‌شود: Routeهای نیازمند کاربر با کد 401 و `"errorCode": "mfa_required"` پاسخ می‌دهند که به برنامهٔ وب می‌گوید کد بخواهد. به همین دلیل `verify` دارای `@Public()` است. `completeMfa()` Session را از Cookie این مرورگر می‌خواند، کد یا Recovery Code را بررسی می‌کند، شناسهٔ Session را تغییر می‌دهد، وضعیت آن را روی `mfa: 'verified'` می‌گذارد و Cookie جدید را تنظیم می‌کند. یک Session در انتظار پس از 10 دقیقه (`mfa.pendingTtl`) منقضی می‌شود، نه پس از 14 روز `session.absoluteTtl`: یک Cookie در انتظار تنها نیمی از Credential است. تأیید کد طول عمر کامل Session را به آن می‌دهد.
- `completeMfa()` تنها روی Session Cookie عمل می‌کند. Request با Bearer Token و بدون Cookie کد 401 می‌گیرد.
- کدها تا 30 ثانیه پیش و پس از زمان حال پذیرفته می‌شوند و هر کد یک بار کار می‌کند. پس از 5 کد اشتباه در 15 دقیقه، حساب تمام کدها، حتی کدهای درست، را تا پایان بازه رد می‌کند. هر تلاش پیش از بررسی شمارش می‌شود؛ بنابراین ارسال حدس‌های موازی محدودیت را دور نمی‌زند.

یک عامل دوم تأییدشده می‌تواند برای Routeهای خاص نیز الزامی شود که به آن Step-Up Authentication می‌گویند. فروشگاه آن را برای تغییر نشانی ایمیل الزامی می‌کند، زیرا بازیابی حساب از این طریق انجام می‌شود. نشانی جدید در `EmailDto` بخش [بازنشانی رمزهای عبور فراموش‌شده](/security/authentication#بازنشانی-رمزهای-عبور-فراموششده) ارسال می‌شود. Route را با `@Authenticate()` اضافه کنید:

```typescript
@@filename(src/users/me.controller)
import { Body, ConflictException, Controller, Get, Patch } from '@nestjs/common';
import { Authenticate, CurrentUser, EmailVerificationService } from '@nestjs/authentication';
import { EmailDto } from '../auth/auth.dto.js';
import type { User } from './user.js';
import { UsersRepository } from './users.repository.js';

@Controller('me')
export class MeController {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly emailVerificationService: EmailVerificationService,
  ) {}

  @Get()
  me(@CurrentUser() user: User) {
    return user;
  }

  // The email address is how an account is recovered: changing it needs a
  // session (or token) that passed the second factor.
  @Authenticate({ mfa: true })
  @Patch('email')
  async changeEmail(@CurrentUser('id') userId: string, @Body() body: EmailDto) {
    if (await this.usersRepository.findByEmail(body.email)) {
      throw new ConflictException('Email already registered');
    }
    const user = await this.usersRepository.updateEmail(userId, body.email);
    if (user) {
      // The new address is unverified until the customer uses this link.
      await this.emailVerificationService.send(user);
    }
    return user;
  }
}
```

با Zod Schema:

```typescript
@@filename(src/users/me.controller)
import { emailSchema, type EmailDto } from '../auth/auth.schemas.js';
// ...
@Authenticate({ mfa: true })
@Patch('email')
async changeEmail(@CurrentUser('id') userId: string, @Body({ schema: emailSchema }) body: EmailDto) {
  // ...
}
```

هر Route از قبل نیازمند یک کاربر واردشده است؛ `@Authenticate()` نحوهٔ آن را تنظیم می‌کند. با `mfa: true`، Session مبتنی بر Cookie فقط پس از تأیید پذیرفته می‌شود. مشتری‌ای که Authenticator ثبت نکرده نمی‌تواند از آن عبور کند؛ بنابراین برنامهٔ وب از او می‌خواهد ابتدا Authenticator ثبت کند.

نشانی جدید تأییدنشده است؛ بنابراین Route یک لینک تأیید به آن ارسال می‌کند و مشتری تا زمانی که از آن استفاده نکند نمی‌تواند سفارش ثبت کند. لینک‌های ارسال‌شده به نشانی قدیمی از کار می‌افتند: آن‌ها تنها نشانی‌ای را تأیید می‌کنند که به آن ارسال شده‌اند.

اپلیکیشن موبایل نباید راهی برای دور زدن عامل دوم باشد و نمی‌تواند هم باشد: مانند `signIn()`، متد `TokenService.issue()` به مشتری دارای Authenticator تأییدشده بدون کد هیچ Token نمی‌دهد. با کد 401 و `"errorCode": "mfa_required"` پاسخ می‌دهد که به اپلیکیشن می‌گوید کد بخواهد. اپلیکیشن سپس رمز عبور را دوباره همراه با کد ارسال می‌کند. کد را به Body اضافه کنید:

```typescript
@@filename(src/auth/auth.dto)
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

// ...

/** The mobile app's sign-in: a password, and a code once the customer has an authenticator. */
export class TokenRequestDto extends SignInDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  recoveryCode?: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
/** The mobile app's sign-in: a password, and a code once the customer has an authenticator. */
export const tokenRequestSchema = signInSchema.extend({
  code: z.string().optional(),
  recoveryCode: z.string().optional(),
});
export type TokenRequestDto = z.infer<typeof tokenRequestSchema>;
```

و آن را به‌عنوان `secondFactor` ارسال کنید:

```typescript
@@filename(src/auth/tokens.controller)
@Post()
@HttpCode(200)
async issue(@Body() body: TokenRequestDto) {
  const user = await this.credentialsService.verify(body.email, body.password);
  if (!user) {
    throw new UnauthorizedException('Invalid email or password');
  }
  return this.tokenService.issue(user.id, {
    method: 'password',
    // `amr` goes into this access token and into every refreshed one.
    claims: { amr: ['pwd'] },
    // Checked only for customers with an authenticator.
    secondFactor: { code: body.code, recoveryCode: body.recoveryCode },
  });
}
```

```typescript
@@filename(src/auth/tokens.controller)
import { tokenRequestSchema, type TokenRequestDto } from './auth.schemas.js';
// ...
@Post()
@HttpCode(200)
async issue(@Body({ schema: tokenRequestSchema }) body: TokenRequestDto) {
  // ...
}
```

Request بدون کد به‌عنوان تلاش ناموفق شمارش نمی‌شود تا اپلیکیشن بتواند بفهمد آیا به آن نیاز دارد یا نه. یک کد تأییدشده مقدار `mfa` را به Claim `amr` اضافه می‌کند. `JwtBearerProvider` هر Token را که `amr` آن شامل `mfa`، `otp` یا `hwk` باشد تأییدشده در نظر می‌گیرد؛ بنابراین از Routeهای `mfa: true` عبور می‌کند. Tokenهای تمدیدشده همان `amr` ورود آغازگر Family خود را دارند؛ بنابراین اپلیکیشن موبایلی که با کد وارد شده تا زمان انقضا یا ابطال Refresh Tokenهایش تأییدشده باقی می‌ماند. `issue()` هرگز این سه مقدار را از `claims` خود شما نمی‌پذیرد: آن‌ها را با یک هشدار در Log حذف می‌کند و `mfa` را تنها پس از تأیید یک کد اضافه می‌کند تا برنامه نتواند به‌طور تصادفی یک Token تأییدشده صادر کند.

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  // ...
  TokensController,
  MfaController,
],
```

##### غیرفعال کردن Two-Factor Authentication

`MfaService.disable()` Authenticator مشتری و Recovery Codeهای او را حذف می‌کند و Event `mfa-disabled` را منتشر می‌کند. یک Route به `MfaController` اضافه کنید و `SessionService` و `TokenService` را در سازندهٔ آن تزریق کنید:

```typescript
@@filename(src/auth/mfa.controller)
// Takes a verified session and a fresh code: a session left signed in on a
// shared computer isn't enough.
@Authenticate({ mfa: true })
@Post('disable')
@HttpCode(204)
async disable(
  @CurrentUser('id') userId: string,
  @CurrentSession() current: SessionRecord,
  @Body('code') code: string,
) {
  if (!(await this.mfaService.verifyTotp(userId, code))) {
    throw new UnauthorizedException('Invalid code');
  }
  await this.mfaService.disable(userId);
  // The other sessions and refresh tokens passed the second factor, and still would.
  await this.sessionService.revokeAll(userId, { except: current.id });
  await this.tokenService.revokeAll(userId);
}
```

- `@Authenticate()` با `mfa: true` حداقل الزام است: بدون آن، یک رمز عبور سرقت‌شده به‌تنهایی می‌توانست عامل دوم را خاموش کند. یک API Key هرگز از آن عبور نمی‌کند. با این حال این اثبات نمی‌کند مشتری همین لحظه پشت صفحه‌کلید است: یک Session در تمام طول عمرش تأییدشده باقی می‌ماند. بنابراین Route یک کد نیز می‌خواهد. `verifyTotp()` برای کد نادرست به `false` Resolve می‌شود و این تلاش ناموفق در همان محدودیتی محاسبه می‌شود که هنگام ورود برای قفل شدن حساب اعمال می‌شود. هر کد فقط یک بار قابل استفاده است.
- `disable()` تمام Recovery Codeها را همراه با Authenticator حذف می‌کند و جایگزینی را که توسط `replace` آماده شده ولی هرگز تأیید نشده دور می‌ریزد. ثبت مجدد Authenticator از صفر و با یک دستهٔ جدید از Recovery Codeها آغاز می‌شود.
- `disable()` به Sessionها و Tokenها دست نمی‌زند. سایر Sessionهای تأییدشدهٔ مشتری همچنان از Routeهای `mfa: true` عبور می‌کردند و Refresh Token Familyهای او نیز، که `amr` آن‌ها در هر تمدید `mfa` را نگه می‌دارد، همین‌طور. Route با نگه داشتن Session همین مرورگر، آن‌ها را پایان می‌دهد. Access Tokenهایی که از قبل صادر شده‌اند تا زمان انقضا معتبر می‌مانند. در صورت ارسال با Bearer Token، Request شناسهٔ Session برای نگه داشتن ندارد: تمام Sessionها پایان می‌یابند و `TokenService.revokeAll()` آن Client را نیز خارج می‌کند.
- یک Session که همچنان در انتظار عامل دوم است نمی‌تواند آن را تکمیل کند، زیرا دیگر Authenticator برای بررسی کد باقی نمانده است. `revokeAll()` آن را همراه بقیه پایان می‌دهد.
- مشتری‌ای که ثبت Authenticator او هرگز تأیید نشده Session تأییدشده‌ای ندارد؛ بنابراین این Route او را رد می‌کند. برای لغو چنین ثبتی، هنگامی که `isEnrolled()` برابر `false` است، `disable()` را از مسیری که به تأیید عامل دوم نیاز ندارد فراخوانی کنید یا `enroll()` را دوباره صدا بزنید.

#### افزودن «ورود با Google»

> info **نکته** این بخش یک مرورگر را با Session Cookie وارد می‌کند. برای یک API با Bearer Token، که در آن برنامهٔ وب یا موبایل یک ID Token از کتابخانهٔ ورود خود Google می‌گیرد و API آن را با JWTهای خودش مبادله می‌کند، راهنمای [افزودن ورود با Google به یک API در Node.js](/tutorials/google-login) را دنبال کنید.

در کنسول Google Cloud، یک OAuth Client ID از نوع **Web application** بسازید و این Authorized Redirect URI را (و هنگام Deployment، نشانی Production را) اضافه کنید:

```bash
http://localhost:3000/auth/oidc/google/callback
```

Credentials مربوط به Client را در `.env`، کنار `APP_URL` اضافه کنید:

```bash
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

نخستین باری که فردی با Google وارد می‌شود، برنامهٔ شما باید تصمیم بگیرد آن حساب Google متعلق به کدام حساب محلی است. پیوند را به‌صورت یک جفت (provider، subject) ذخیره کنید که در آن subject شناسهٔ پایدار Google برای آن حساب است. ایمیل‌ها تغییر می‌کنند، اما subjectها نه. یک جدول identities به Repository اضافه کنید:

```typescript
@@filename(src/users/users.repository)
@Injectable()
export class UsersRepository {
  private readonly rows = new Map<string, UserRow>();
  /** `provider:subject` → user id, e.g. `google:1098...` */
  private readonly identities = new Map<string, string>();

  // ...

  async findByIdentity(provider: string, subject: string): Promise<User | null> {
    const id = this.identities.get(`${provider}:${subject}`);
    return id ? this.findById(id) : null;
  }

  async linkIdentity(id: string, provider: string, subject: string): Promise<User | null> {
    this.identities.set(`${provider}:${subject}`, id);
    return this.findById(id);
  }
```

این پکیج برای آن تصمیم از یک `OidcAccountResolver` می‌پرسد:

```typescript
@@filename(src/auth/account-linker)
import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class AccountLinker extends OidcAccountResolver {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(profile: OidcProfile, _tokens: OAuthTokens, { linkTo }: OidcResolveContext) {
    const linked = await this.usersRepository.findByIdentity(profile.provider, profile.subject);

    // "Connect Google" from the account page: link to the signed-in customer.
    if (linkTo) {
      if (linked && linked.id !== linkTo.id) {
        throw new ConflictException('This Google account belongs to another customer');
      }
      return this.usersRepository.linkIdentity(linkTo.id, profile.provider, profile.subject);
    }

    // A returning Google account: sign in the user it is linked to.
    if (linked) {
      return linked;
    }

    // First visit. Trust only an address Google verified, or anyone could
    // claim any account.
    if (!profile.email || !profile.emailVerified) {
      return null; // 403
    }
    const existing = await this.usersRepository.findByEmail(profile.email);
    if (!existing) {
      const user = await this.usersRepository.create(profile.email, { emailVerified: true });
      return this.usersRepository.linkIdentity(user.id, profile.provider, profile.subject);
    }
    // Link by email only if the account's owner proved the address to us too.
    // Otherwise whoever signed up with it, with a password of their choosing,
    // would share the account with the customer.
    if (!existing.emailVerified) {
      throw new ForbiddenException('Sign in with your password, then connect Google from your account');
    }
    return this.usersRepository.linkIdentity(existing.id, profile.provider, profile.subject);
  }
}
```

اتصال بر اساس ایمیل مستلزم آن است که هر دو طرف نشانی را تأیید کرده باشند:

- **Google باید آن را تأیید کرده باشد** (`profile.emailVerified`). در غیر این صورت هر کسی می‌توانست یک حساب Google با نشانی مشتری بسازد و حساب او در فروشگاه را تصاحب کند. بازگرداندن `null` ورود را با کد 403 رد می‌کند.
- **حساب فروشگاه نیز باید آن را تأیید کرده باشد** (`existing.emailVerified`). در غیر این صورت فردی می‌توانست ابتدا با نشانی مشتری و رمز عبور دلخواه خود ثبت‌نام کند و پس از ورود مشتری با Google همچنان دسترسی داشته باشد. به این حمله Account Pre-Hijacking می‌گویند. حسابی که با رمز عبور ساخته شده تا زمانی که مالکش [لینک تأیید](/security/authentication#verify-email-addresses) را باز نکند یا [رمز عبور را بازنشانی نکند](/security/authentication#reset-forgotten-passwords) تأییدنشده است. تا آن زمان، کد 403 دریافت می‌کند که از مشتری می‌خواهد با رمز عبور خود وارد شود و Google را از درون حساب خود متصل کند.

اتصال Google به حسابی که مشتری از قبل وارد آن شده نیازی به تطابق ایمیل ندارد. این پکیج به آن Link Flow می‌گوید: دکمهٔ «Connect Google» در برنامهٔ وب به `GET /auth/oidc/google/login?link=true` اشاره می‌کند. پکیج آن را تنها برای یک Session کاملاً واردشده آغاز می‌کند و نه از صفحهٔ سایت دیگری (که کد 403 می‌گیرد): این پیوند هر حساب Google را که در این مرورگر وارد شده متصل می‌کند. در Callback بررسی می‌کند که همان Session همچنان زنده باشد، سپس `resolveUser()` را با `linkTo` (کاربر واردشده) فراخوانی می‌کند. Resolver حساب Google را به او متصل می‌کند، مگر آنکه از قبل متعلق به مشتری دیگری باشد. Session همان‌طور که هست باقی می‌ماند و مرورگر به `redirectTo` هدایت می‌شود.

OpenID Connect را با Preset `google()` و نشانی‌ای که Google مرورگر را به آن برمی‌گرداند فعال کنید. `:provider` نمایندهٔ نام Provider است؛ بنابراین یک Route برای Callback تمام Providerهایی را که اضافه می‌کنید پوشش می‌دهد:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    oidc: {
      // The callback route of OidcController, registered with Google.
      callbackUrl: `${process.env.APP_URL}/auth/oidc/:provider/callback`,
      providers: {
        google: google({
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
      },
    },
  }),
}),
```

Routeها متعلق به خودتان هستند؛ بنابراین در کنار سایر Routeهای شما و زیر Prefixها، نسخه‌ها و Throttling شما قرار می‌گیرند. `OidcService.start()` هدایت به Google را می‌سازد و `finish()` Callback را مدیریت می‌کند؛ یک Controller این دو را در دسترس قرار می‌دهد:

```typescript
@@filename(src/auth/oidc.controller)
import { Controller, Get, Param, Query, Redirect } from '@nestjs/common';
import { OidcService, Public } from '@nestjs/authentication';

@Public()
@Controller('auth/oidc')
export class OidcController {
  constructor(private readonly oidcService: OidcService) {}

  // "Sign in with Google" links here. With ?link=true, "Connect Google"
  // links the Google account to the signed-in customer instead.
  @Get(':provider/login')
  @Redirect()
  login(@Param('provider') provider: string, @Query('redirectTo') redirectTo?: string, @Query('link') link?: string) {
    return this.oidcService.start(provider, { redirectTo, link: link === 'true' });
  }

  // Where Google sends the browser back.
  @Get(':provider/callback')
  @Redirect()
  callback(@Param('provider') provider: string, @Query() query: Record<string, string>) {
    return this.oidcService.finish(provider, query);
  }
}
```

- `GET /auth/oidc/google/login?redirectTo=/orders` مرورگر را به Google هدایت می‌کند. دکمهٔ «Sign in with Google» در برنامهٔ وب یک لینک ساده به آن است. `start()` از Authorization Code Flow با PKCE، یک `state` و یک `nonce` استفاده می‌کند. تراکنش ورود در سمت Server زیر `state` ذخیره می‌شود و مرورگر یک Secret می‌گیرد که SHA-256 Hash آن همان `state` است، درون یک Cookie از نوع `HttpOnly` به نام `__Host-oidc_tx` به مدت 10 دقیقه.
- `GET /auth/oidc/google/callback` جایی است که Google مرورگر را به آن برمی‌گرداند. `finish()` بررسی می‌کند که `state` موجود در Query برابر Hash مقدار Secret در Cookie مرورگر باشد (تا هیچ‌کس نتواند فرایند ورود را بدون اینکه در همین مرورگر آغاز کرده باشد، تکمیل کند، حتی با یک Callback URL خوانده‌شده از Log یا تاریخچهٔ مرورگر)، کد را مبادله می‌کند، امضای ID Token را در برابر کلیدهای منتشرشدهٔ Google اعتبارسنجی می‌کند و Issuer، Audience، انقضا و Nonce آن را بررسی می‌کند. اگر Google در دسترس نباشد یا با یک Endpoint غیر از https پاسخ دهد، پاسخ 502 است نه 401. سپس `resolveUser()` را فراخوانی می‌کند، کاربر را از طریق `SignInService` وارد می‌کند (بنابراین مشتری دارای Authenticator یک Session در انتظار می‌گیرد) و هدایت به `redirectTo` یا `/` را برمی‌گرداند. تنها مسیرهای نسبی به‌عنوان `redirectTo` پذیرفته می‌شوند تا ورود به یک Open Redirect تبدیل نشود.
- هر دو، Request را از طریق HTTP Adapter در Nest می‌خوانند و Cookieهای خود را تنظیم می‌کنند و آنچه را که `@Redirect()` انتظار دارد برمی‌گردانند؛ بنابراین Controller در Express و Fastify به‌طور یکسان و بدون `@Req()` یا `@Res()` کار می‌کند.

Controller و Resolver را در `AuthModule` ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  // ...
  MfaController,
  OidcController,
],
providers: [
  // ...
  PasswordResetMailer,
  AccountLinker,
],
```

Preset `github()` به همین شکل کار می‌کند. `microsoft()` علاوه‌بر `clientId` و `clientSecret`، شناسهٔ Tenant در Directory شما را به‌عنوان گزینهٔ `tenant` می‌پذیرد: یک GUID از صفحهٔ Overview مرکز مدیریت Microsoft Entra، مانند `process.env.ENTRA_TENANT_ID`. نام دامنه یا مقادیر Multi-Tenant یعنی `common`، `organizations` و `consumers` در زمان راه‌اندازی شکست می‌خورند: برای آن‌ها، Microsoft یک Issuer متفاوت از مقدار درخواستی منتشر می‌کند و تمام ورودها شکست می‌خوردند. آن‌ها را کنار `google` در `providers` اضافه کنید و Callback URL را با نام هر یک به‌جای `google` در سرویس متناظر ثبت کنید.

برنامه‌ای که روی چند دامنه ارائه می‌شود، مانند یک دامنه به‌ازای هر مشتری، نمی‌تواند یک Callback URL ثابت داشته باشد. اگر فرایند ورود روی دامنه‌ای آغاز شود، مرورگر باید به همان دامنه برگردد. در عوض، تابعی را که Request می‌گیرد به‌عنوان `callbackUrl` ارسال کنید. `start()` آن را هنگام ورود و `finish()` آن را دوباره هنگام Callback فراخوانی می‌کند؛ بنابراین باید برای هر دو همان URL را برگرداند. به‌جای اعتماد به Header، Host را با فهرست دامنه‌های خود مقایسه کنید و هر نشانی URL را که ممکن است برگرداند در هر Provider ثبت کنید:

```typescript
@@filename(src/app.module)
oidc: {
  callbackUrl: ({ headers }) => {
    const host = CUSTOMER_DOMAINS.find((domain) => domain === headers.host);
    if (!host) {
      throw new NotFoundException();
    }
    return `https://${host}/auth/oidc/:provider/callback`;
  },
  providers: {
    // ...
  },
},
```

این تابع می‌تواند `async` نیز باشد تا دامنه‌ها را از پایگاه‌دادهٔ شما جست‌وجو کند. هر خطایی که پرتاب کند پاسخ ورود خواهد بود، مانند 404 بالا برای دامنه‌ای که برنامه به آن سرویس نمی‌دهد، و یک URL غیرمطلق باعث شکست ورود با خطایی که نام تابع را ذکر می‌کند می‌شود. Cookie `__Host-oidc_tx` متعلق به دامنه‌ای است که آن را تنظیم کرده؛ بنابراین ورود روی همان دامنه‌ای که آغاز شده پایان می‌یابد. اگر تابع در Callback URL دیگری برگرداند، Provider کد را رد می‌کند و Callback کد 401 می‌گیرد. پشت یک Proxy که Host را بازنویسی می‌کند، به‌جای آن Header ارسالی Proxy مانند `X-Forwarded-Host` را بخوانید و آن را تنها از Proxy مورد اعتماد خود بپذیرید.

برخی برنامه‌ها Providerهای خود را تنها در Runtime می‌شناسند. برنامه‌ای که به کسب‌وکارها سرویس می‌دهد ممکن است به هر مشتری OIDC Client اختصاصی خودش را بدهد یا به آن‌ها اجازه دهد Identity Provider خودشان را بیاورند که از صفحهٔ مدیریت تنظیم و در پایگاه‌داده ذخیره می‌شود. در عوض تابعی از نام Provider به‌عنوان `providers` ارسال کنید. `start()` آن را هنگام ورود و `finish()` آن را دوباره هنگام Callback فراخوانی می‌کند. پیکربندی Provider را برگردانید، یا برای نامی که به آن سرویس نمی‌دهید `undefined` برگردانید که کد 404 می‌گیرد:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  imports: [TenantsModule],
  inject: [TenantsRepository],
  useFactory: (tenantsRepository: TenantsRepository) => ({
    // ...
    oidc: {
      callbackUrl: `${process.env.APP_URL}/auth/oidc/:provider/callback`,
      // GET /auth/oidc/acme/login signs in through Acme's own client.
      providers: async (name) => {
        const tenant = await tenantsRepository.findByKey(name);
        return tenant ? { issuer: tenant.issuer, clientId: tenant.clientId, clientSecret: tenant.clientSecret } : undefined;
      },
    },
  }),
}),
```

پیکربندی همراه با اطلاعات ورود ذخیره نمی‌شود و هنگام Callback دوباره خوانده می‌شود. بنابراین اگر Secret را در پایگاه‌داده تغییر دهید، از فراخوانی بعدی به بعد، حتی در فرایندهای ورود در حال اجرا، از Secret جدید استفاده می‌شود. هر پیکربندی که تابع برمی‌گرداند، مانند پیکربندی ارائه‌شده به‌صورت شیء در زمان راه‌اندازی بررسی می‌شود: پیکربندی بدون `clientId` یا بدون `clientSecret` (مگر آنکه `tokenEndpointAuthMethod` آن `'none'` باشد) باعث شکست ورود با خطایی که نام تابع را ذکر می‌کند می‌شود. این تابع در هر ورود و Callback اجرا می‌شود؛ بنابراین اگر جست‌وجو کند است آن را Cache کنید. پکیج سند Discovery و کلیدهای هر Provider را بر اساس Issuer Cache می‌کند؛ بنابراین مشتریانی که از طریق یک Provider واحد وارد می‌شوند آن‌ها را به اشتراک می‌گذارند.

هویت‌ها با جفت (provider، subject) پیوند داده می‌شوند و provider همان نام است؛ بنابراین هر نام باید نمایندهٔ یک Client از یک Provider باشد. نام مشتری را در آن قرار دهید، مانند `acme` بالا، به‌جای آنکه از یک نام مانند `okta` برای Provider تمام مشتریان استفاده کنید: Providerهای دو مشتری می‌توانند subject یکسانی صادر کنند. هنگامی که مشتریان Identity Provider خودشان را می‌آورند، دو نکتهٔ دیگر نیز تغییر می‌کند:

- **Provider آن‌ها هر نشانی‌ای را که بخواهد تضمین می‌کند.** می‌تواند هر نشانی، از جمله نشانی کاربر مشتری دیگری را تأییدشده علامت‌گذاری کند. Resolver بالا حساب‌ها را بر اساس ایمیل تأییدشده پیوند می‌دهد. با Providerهایی که مشتریان شما کنترل می‌کنند، پیوند بر اساس ایمیل را تنها به حساب‌های خود همان مشتری محدود کنید یا اصلاً انجام ندهید.
- **Issuer ورودی کاربر است.** پکیج سند Discovery، کلیدها و Tokenها را از URLهایی که پیکربندی نام می‌برد واکشی می‌کند و چیزی مانع ارسال این Requestها به شبکهٔ داخلی شما نمی‌شود. پیش از ذخیره کردن Issuer واردشده توسط مشتری، آن را با Providerهای تحت پشتیبانی خود تطبیق دهید.

#### افزودن ورود با Passkey

با Passkey، مشتری از طریق اثر انگشت، تشخیص چهره یا PIN دستگاه خود وارد می‌شود. نیازی به حفظ رمز عبور ندارد و رمز عبوری هم در کار نیست که با Phishing به سرقت برود. مرورگر از هر Passkey فقط در سایتی استفاده می‌کند که Passkey برای آن ساخته شده است. این پکیج استاندارد WebAuthn را بر پایهٔ قابلیت‌های داخلی Node.js پیاده‌سازی می‌کند. `PasskeyService` گزینه‌های مورد نیاز مرورگر را می‌سازد و آنچه مرورگر برمی‌گرداند بررسی می‌کند؛ Routeهای شما این دو را جابه‌جا می‌کنند.

Passkeyها را با سایتی که به آن تعلق دارند فعال کنید:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    passkey: {
      // The site's domain: passkeys work on it and on its subdomains.
      rpId: 'example.com',
      // The name the device shows when it asks for the fingerprint.
      rpName: 'Cat Store',
      // The pages that may register passkeys and sign in with them.
      origins: [process.env.APP_URL!],
    },
  }),
}),
```

مشتری هنگامی که وارد شده یک Passkey اضافه می‌کند و بعداً با آن وارد می‌شود. هر یک از این دو یک جفت Route دارد: یکی گزینه‌ها را همراه با یک Challenge تازه برمی‌گرداند و دیگری آنچه را دستگاه امضا کرده دریافت می‌کند.

```typescript
@@filename(src/auth/passkey.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, UnauthorizedException } from '@nestjs/common';
import {
  CurrentUser,
  PasskeyService,
  Public,
  type PasskeyAuthenticationResponse,
  type PasskeyRegistrationResponse,
} from '@nestjs/authentication';
import type { User } from '../users/user.js';

@Controller('auth/passkeys')
export class PasskeyController {
  constructor(private readonly passkeyService: PasskeyService) {}

  // A signed-in customer adds a passkey to their account.
  @Post('registration/options')
  @HttpCode(200)
  registrationOptions(@CurrentUser() user: User) {
    return this.passkeyService.registrationOptions({ id: user.id, name: user.email });
  }

  // A registration the service refuses throws PasskeyError, which the module answers with a 401.
  @Post('registration')
  async register(@CurrentUser() user: User, @Body() body: PasskeyRegistrationResponse) {
    const passkey = await this.passkeyService.verifyRegistration(user.id, body);
    return { id: passkey.id, createdAt: passkey.createdAt };
  }

  @Get()
  async list(@CurrentUser() user: User) {
    const passkeys = await this.passkeyService.listPasskeys(user.id);
    return passkeys.map(({ id, createdAt, lastUsedAt }) => ({ id, createdAt, lastUsedAt }));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    await this.passkeyService.removePasskey(user.id, id);
  }

  // Anyone can ask to sign in: the browser offers the passkeys it holds for the site.
  @Public()
  @Post('authentication/options')
  @HttpCode(200)
  authenticationOptions() {
    return this.passkeyService.authenticationOptions();
  }

  @Public()
  @Post('authentication')
  @HttpCode(200)
  async authenticate(@Body() body: PasskeyAuthenticationResponse) {
    const result = await this.passkeyService.authenticate(body);
    if (!result) {
      throw new UnauthorizedException('Passkey refused');
    }
    return { mfaRequired: result.session.mfa === 'pending' };
  }
}
```

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  // ...
  OidcController,
  PasskeyController,
],
```

گزینه‌ها و پاسخ‌ها به‌صورت JSON و دقیقاً در قالبی که مرورگرها خودشان می‌خوانند و می‌نویسند مبادله می‌شوند. برنامهٔ وب به هیچ کتابخانه‌ای نیاز ندارد:

```typescript
@@filename(passkeys)
const post = (path: string, body?: unknown) =>
  fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  }).then((res) => res.json());

// "Add a passkey", for a signed-in customer.
export async function addPasskey() {
  const options = await post('/auth/passkeys/registration/options');
  const credential = await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
  });
  return post('/auth/passkeys/registration', (credential as PublicKeyCredential).toJSON());
}

// "Sign in with a passkey".
export async function signInWithPasskey() {
  const options = await post('/auth/passkeys/authentication/options');
  const assertion = await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
  });
  return post('/auth/passkeys/authentication', (assertion as PublicKeyCredential).toJSON());
}
```

- هنگام **ثبت**، از دستگاه یک Discoverable Credential درخواست می‌شود تا در ورودهای بعدی لازم نباشد مشتری ابتدا نشانی ایمیلش را وارد کند. `registrationOptions()` Passkeyهای موجود مشتری را به‌عنوان مستثنا فهرست می‌کند تا دستگاهی که از قبل یکی دارد به‌جای افزودن دومی این را اعلام کند. `verifyRegistration()` Challenge، Origin و سایت را بررسی می‌کند، کلیدهای ES256، RS256 و EdDSA را می‌پذیرد و Passkey را برای کاربری که ارسال می‌کنید ذخیره می‌کند که باید همان کاربری باشد که گزینه‌ها برای او ساخته شده است. هیچ Attestation نمی‌خواهد: فروشگاه هیچ اطلاعی دربارهٔ سازندهٔ دستگاه به دست نمی‌آورد.
- **ورود** مانند هر عامل نخست دیگری از طریق `SignInService` انجام می‌شود، با `passkey` به‌عنوان `method` در Event `sign-in`. مشتری دارای اپلیکیشن Authenticator همچنان یک Session در انتظار می‌گیرد: Passkey بخش [Two-Factor Authentication](/security/authentication#add-two-factor-authentication) را دور نمی‌زند.
- **هر Challenge یک بار کار می‌کند**، به مدت 5 دقیقه (گزینهٔ `timeout`). Service پیش از هر بررسی دیگری آن را در یک گام از Store برمی‌دارد؛ بنابراین ارسال مجدد همان پاسخ بار دوم رد می‌شود.
- **دستگاه باید مشتری را تأیید کند**، با اثر انگشت، چهره یا PIN: مقدار `userVerification` به‌صورت پیش‌فرض `'required'` است و پاسخ بدون آن رد می‌شود. با `'preferred'`، دستگاهی که تنها حضور فردی را بررسی کرده نیز پذیرفته می‌شود و Passkey به‌تنهایی دیگر اثبات نمی‌کند چه کسی از آن استفاده کرده است.
- **ورود تنها در مرورگری کار می‌کند که گزینه‌هایش را درخواست کرده است.** `authenticationOptions()` یک Transaction Cookie با نام `__Host-passkey_tx` تنظیم می‌کند و Request ارسال‌شده از صفحهٔ سایت دیگر را مانند ورود با کد 403 رد می‌کند. بدون Cookie، `authenticate()` پاسخ را پیش از مصرف Challenge رد می‌کند. با `bindToBrowser: false` هیچ Cookie تنظیم نمی‌شود، که برای فراخوانی‌کنندهٔ خارج از HTTP مناسب است.
- **یک پاسخ واحد برای تمام ردها.** `authenticate()` برای Passkey ناشناس، امضای نادرست، Challenge مصرف‌شده یا منقضی‌شده و بقیه `null` برمی‌گرداند و تنها Event `passkey-refused` در `reason` خود دلیل آن را اعلام می‌کند.
- **Passkeyهای همگام‌سازی‌شده میان دستگاه‌ها Signature Counter برابر 0 گزارش می‌دهند** و شمارنده‌ای که 0 باقی بماند پذیرفته می‌شود. شمارنده‌ای که یک Authenticator واقعاً نگه می‌دارد باید با هر ورود افزایش یابد، وگرنه پاسخ به‌عنوان احتمال تکثیر رد می‌شود.

هنگام ورود با Passkey، منطق ورود اختصاصی برنامهٔ شما اجرا نمی‌شود. در نتیجه، هنوز بررسی نشده است که آیا حساب کاربر همچنان مجاز به ورود است یا خیر. برای رد یک حساب بسته یا معلق، یک `PasskeyHandler` ثبت کنید. این Handler اختیاری است و `authenticate()` پیش از ورود کاربر از آن می‌پرسد:

```typescript
@@filename(src/auth/passkey-accounts)
import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, PasskeyHandler } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class PasskeyAccounts extends PasskeyHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passkey', this);
  }

  // Return null to refuse: an account that was closed since the passkey was added.
  resolveUser(userId: string) {
    return this.usersRepository.findById(userId);
  }
}
```

آن را به Providerهای `AuthModule` اضافه کنید. هر رد به‌صورت یک Event `passkey-refused` با دلیل `refused` ثبت می‌شود.

Passkey می‌تواند پیش از یک عملیات حساس، بدون شروع Session جدید، تأیید کند که مشتری واردشده همان فرد پشت صفحه‌کلید است. شناسهٔ مشتری را به هر دو فراخوانی ارسال کنید: `authenticationOptions({{ '{' }} userId {{ '}' }})` تنها Passkeyهای او را پیشنهاد می‌دهد و `verifyAuthentication()` Passkey هر کس دیگری را رد می‌کند:

```typescript
@Post('confirm')
@HttpCode(200)
async confirm(@CurrentUser() user: User, @Body() body: PasskeyAuthenticationResponse) {
  const proof = await this.passkeyService.verifyAuthentication(body, { userId: user.id });
  if (!proof) {
    throw new UnauthorizedException('Passkey refused');
  }
  // proof.userVerified says whether the device checked the customer, not only that someone was there.
}
```

Passkeyها و Challengeهایشان مانند هر چیز دیگری در این صفحه تا زمانی که Store نداشته باشند در حافظه نگهداری می‌شوند. آن‌ها توسط قرارداد `passkeys` نگهداری می‌شوند که تنها برنامه‌های پیکربندی‌کنندهٔ `passkey` به آن نیاز دارند. پس از آنکه [Sessionها و Tokenها را در پایگاه‌داده نگه داشتید](/security/authentication#keep-sessions-and-tokens-in-your-database)، دو جدول به Schema آن اضافه کنید:

```typescript
@@filename(src/database/schema)
import { bigint } from 'drizzle-orm/pg-core';
// ...
export const passkeys = pgTable(
  'passkeys',
  {
    // The credential id the device chose: unique across users.
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    // Random, and the same for all of a user's passkeys.
    userHandle: text('user_handle').notNull(),
    publicKey: text('public_key').notNull(),
    algorithm: text('algorithm', { enum: ['ES256', 'RS256', 'EdDSA'] }).notNull(),
    // An unsigned 32-bit counter doesn't fit an `integer`.
    counter: bigint('counter', { mode: 'number' }).notNull(),
    transports: text('transports').array(),
    createdAt: at('created_at').notNull(),
    lastUsedAt: at('last_used_at'),
  },
  (table) => [index('passkeys_user_id_idx').on(table.userId)],
);

export const passkeyChallenges = pgTable(
  'passkey_challenges',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: ['registration', 'authentication'] }).notNull(),
    userId: text('user_id'),
    userHandle: text('user_handle'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('passkey_challenges_expires_at_idx').on(table.expiresAt)],
);
```

سپس `PasskeyStore` را در Store پیاده‌سازی کنید و آن را به‌عنوان `passkeys` کنار سایر قراردادها ثبت کنید:

```typescript
@@filename(src/auth/drizzle-authentication.store)
import { and, eq, lt } from 'drizzle-orm';
import { type PasskeyChallengeRecord, type PasskeyRecord, type PasskeyStore } from '@nestjs/authentication';
import { passkeyChallenges, passkeys } from '../database/schema.js';
// ...
export class DrizzleAuthenticationStore
  implements SessionStore, RefreshTokenStore, MfaStore, MagicLinkStore, OidcStateStore, EmailTokenStore, PasskeyStore
{
  constructor(/* ... */) {
    storage.registerSource({
      // ...
      passkeys: this,
    });
  }

  async savePasskeyChallenge(record: PasskeyChallengeRecord): Promise<void> {
    await this.db.insert(passkeyChallenges).values(record);
    await this.trim(passkeyChallenges, record.createdAt);
  }

  async consumePasskeyChallenge(id: string): Promise<PasskeyChallengeRecord | undefined> {
    // DELETE ... RETURNING: of two answers to the same challenge, one gets the row.
    const [row] = await this.db.delete(passkeyChallenges).where(eq(passkeyChallenges.id, id)).returning();
    return row && withoutNulls(row);
  }

  async savePasskey(record: PasskeyRecord): Promise<void> {
    // The primary key rejects a credential id that is taken.
    await this.db.insert(passkeys).values(record);
  }

  async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const [row] = await this.db.select().from(passkeys).where(eq(passkeys.id, id));
    return row && (withoutNulls(row) as PasskeyRecord);
  }

  async listUserPasskeys(userId: string): Promise<PasskeyRecord[]> {
    const rows = await this.db.select().from(passkeys).where(eq(passkeys.userId, userId)).orderBy(passkeys.createdAt);
    return rows.map((row) => withoutNulls(row) as PasskeyRecord);
  }

  async touchPasskey(id: string, counter: number, usedAt: Date): Promise<boolean> {
    // One conditional write: the counter must go up, or both be 0 (a synced passkey).
    const written = await this.db
      .update(passkeys)
      .set({ counter, lastUsedAt: usedAt })
      .where(and(eq(passkeys.id, id), counter === 0 ? eq(passkeys.counter, 0) : lt(passkeys.counter, counter)))
      .returning({ id: passkeys.id });
    return written.length > 0;
  }

  async deletePasskey(id: string, userId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(passkeys)
      .where(and(eq(passkeys.id, id), eq(passkeys.userId, userId)))
      .returning({ id: passkeys.id });
    return deleted.length > 0;
  }
}
```

`typeof passkeyChallenges` را به جدول‌های پذیرفته‌شده توسط `trim()` اضافه کنید تا Challengeهایی که کسی به آن‌ها پاسخ نداده مانند لینک‌های منقضی‌شده حذف شوند. دو مورد از متد‌ها مانع بازپخش Passkey می‌شوند و هر یک یک دستور واحد است: `consumePasskeyChallenge()` هر Challenge را تنها یک بار تحویل می‌دهد و `touchPasskey()` شمارنده را تنها زمانی می‌نویسد که افزایش یافته باشد؛ بنابراین از میان دو پاسخ با شمارنده‌های 6 و 5، صرف‌نظر از ترتیب رسیدن، عدد کمتر شکست می‌خورد. در TypeORM، اولی یک `DELETE ... RETURNING` مانند `consumeMagicLink()` و دومی یک `update()` با همان شرط در `where` همراه با شمارش سطرهای متأثر است.

مجموعهٔ تست قرارداد، قرارداد `passkeys` را تنها زمانی بررسی می‌کند که آن را فهرست کنید؛ بنابراین Store نوشته‌شده پیش از Passkeyها همچنان با موفقیت می‌گذرد. Store را به‌عنوان `passkeys` از `emptyStore()` برگردانید، دو جدول را به فهرست Truncate آن اضافه کنید و نام قرارداد را ذکر کنید:

```typescript
@@filename(test/drizzle-authentication.store.e2e-spec)
for (const c of authenticationStoreContract(() => emptyStore(db), { contracts: ['passkeys'], concurrent: true, maxPending: 3 })) {
  it(c.name, c.run);
}
```

#### افزودن ورود با Magic Link

Magic Link مشتری را از صندوق ایمیلش و بدون رمز عبور وارد می‌کند. این پکیج لینک‌ها را می‌سازد و بررسی می‌کند؛ تحویل آن‌ها از طریق یک `MagicLinkHandler` بر عهدهٔ شما است. فروشگاه آن‌ها را مانند لینک‌های تأیید، با قالب و کلاس Mail اختصاصی خودشان ایمیل می‌کند:

```html
@@filename(src/mail/templates/magic-link.html)
<p><a href="{{ '{' }}{{ '{' }} url {{ '}' }}{{ '}' }}">Sign in to the store</a></p>
<p>The link works once, for 15 minutes. If you didn't ask for it, ignore this email.</p>
```

```typescript
@@filename(src/auth/magic-link.mailer)
import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticationRegistry, MagicLinkHandler, type MagicLink } from '@nestjs/authentication';
import { Mailer, type Mailable } from '@nestjs/mail';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class MagicLinkMail implements Mailable<MagicLink> {
  render({ url }: MagicLink) {
    return {
      subject: 'Your sign-in link',
      template: 'magic-link',
      context: { url },
    };
  }
}

@Injectable()
export class MagicLinkMailer extends MagicLinkHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('magicLink', this);
  }

  async send(link: MagicLink) {
    await this.mailer.send(MagicLinkMail, { to: link.email, data: link });
  }

  // Runs when the link is used, which proves the address. The account returned
  // carries its stored `email`, and signs in only if the link went to that address.
  async resolveUser(email: string) {
    const user = await this.usersRepository.findByEmail(email);
    if (!user) {
      // Passwordless sign-up. Return null instead to refuse unknown addresses.
      return this.usersRepository.create(email, { emailVerified: true });
    }
    // A password account whose address nobody confirmed: whoever chose that
    // password may not own the address. Resetting the password proves both.
    if (!user.emailVerified) {
      throw new ForbiddenException('Sign in with your password, or reset it');
    }
    return user;
  }
}
```

Magic Linkها را فعال کنید: Handler در `AuthModule` و URL مقصد لینک‌ها در گزینه‌ها:

```typescript
@@filename(src/auth/auth.module)
providers: [
  // ...
  AccountLinker,
  MagicLinkMailer,
],
```

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    magicLink: { url: `${process.env.APP_URL}/sign-in/magic` },
  }),
}),
```

`MagicLinkService.create()` یک Token تصادفی 256 بیتی، معتبر به مدت 15 دقیقه و یک‌بارمصرف می‌سازد و لینک را به Handler شما ارسال می‌کند. این متد Token را با Secret موجود در Transaction Cookie همین مرورگر ترکیب می‌کند و Hash حاصل از اعمال SHA-256 بر این ترکیب را ذخیره می‌کند. این Secret فقط در همان Cookie وجود دارد (ادامه را ببینید). در نتیجه با لینک خوانده‌شده از Log یا لینکی که برای شخص دیگری فرستاده شده باشد، حتی با یک Cookie جعلی هم چیزی پیدا نمی‌شود. با `bindToBrowser: false`، تنها Hash خود Token ذخیره می‌شود. Token به‌صورت پارامتر Query به نام `token` به URL اضافه می‌شود و کد شما هرگز آن را به شکل دیگری نمی‌بیند.

لینک را به صفحه‌ای از برنامهٔ وب خود اشاره دهید، نه به API. صفحه Token را از URL خود می‌خواند و با POST برمی‌گرداند. اسکنرهای ایمیل و پیش‌نمایش‌های لینک، لینک‌های داخل ایمیل را با Requestهای GET دنبال می‌کنند و پیش از کلیک مشتری Token را مصرف می‌کردند. صفحه باید روی همان سایت API باشد: درخواست لینک یک Cookie تنظیم می‌کند که مرورگر همراه Token برمی‌گرداند.

```typescript
@@filename(src/auth/magic-link.controller)
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { MagicLinkService, Public } from '@nestjs/authentication';
import { EmailDto } from './auth.dto.js';

@Public()
@Controller('auth/magic-link')
export class MagicLinkController {
  constructor(private readonly magicLinkService: MagicLinkService) {}

  @Post()
  @HttpCode(202)
  async request(@Body() body: EmailDto, @Body('redirectTo') redirectTo?: string) {
    await this.magicLinkService.create(body.email, { redirectTo });
  }

  // Called by the page the link opens, which POSTs the token from its URL.
  @Post('consume')
  @HttpCode(200)
  async consume(@Body('token') token: string) {
    // A link opened in another browser throws MagicLinkError, which the module
    // answers: a 401 telling the customer to open it where they asked for it.
    const result = await this.magicLinkService.consume(token);
    if (!result) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    return { redirectTo: result.redirectTo ?? '/', mfaRequired: result.session.mfa === 'pending' };
  }
}
```

- Route درخواست، صرف‌نظر از اینکه نشانی حساب دارد یا نه، با 202 پاسخ می‌دهد و حساب تنها هنگام استفاده از لینک ساخته می‌شود. Request ارسال‌شده از صفحهٔ سایت دیگر مانند ورود کد 403 می‌گیرد: آن صفحه در غیر این صورت می‌توانست Transaction Cookie این مرورگر را برای لینکی به نشانی نویسندهٔ خودش تنظیم کند و سپس مشتری را به باز کردن آن وادار کند (Login CSRF).
- `consume()` Token را مصرف می‌کند، `resolveUser()` را فراخوانی می‌کند و کاربر را از طریق `SignInService` وارد می‌کند که Cookie را تنظیم می‌کند؛ بنابراین Two-Factor Authentication همچنان اعمال می‌شود. `resolveUser()` حساب را همراه با `email` ذخیره‌شدهٔ آن برمی‌گرداند و لینک تنها در صورتی حساب را وارد می‌کند که همان نشانی‌ای باشد که لینک به آن ارسال شده (مقایسه‌شده پس از حذف فاصله‌های ابتدا و انتها، تبدیل به حروف کوچک و نرمال‌سازی Unicode NFC). جست‌وجویی که نشانه‌های اکسنت یا نقطه‌ها را نادیده بگیرد، مانند Collation پیش‌فرض MySQL، نمی‌تواند حساب مشتری دیگری را به یک صندوق ایمیل تحویل دهد: در عوض `consume()` مقدار `null` برمی‌گرداند.
- هر لینک تنها در مرورگری کار می‌کند که آن را درخواست کرده است. `create()` یک Transaction Cookie با نام `__Host-magic_link_tx` تنظیم می‌کند و `consume()` بدون آن، پیش از هر جست‌وجویی، Token را رد می‌کند: خطای `MagicLinkError` پرتاب می‌کند و Module با کد 401 و `error` برابر `not_this_browser` پاسخ می‌دهد که پیام آن به مشتری می‌گوید آخرین لینک را در همان مرورگری که درخواست کرده باز کند یا لینک جدیدی اینجا بخواهد. در غیر این صورت هر کسی می‌توانست برای نشانی خودش لینک بخواهد و مشتری را به باز کردن آن وادار کند که مرورگر مشتری را وارد حساب مهاجم می‌کرد (Login CSRF). لینک ردشده در مرورگر درخواست‌کننده معتبر باقی می‌ماند و پاسخ چیزی دربارهٔ Token فاش نمی‌کند، زیرا یک Token ساختگی نیز همین پاسخ را می‌گیرد. Cookie پنج لینک آخر درخواستی این مرورگر را نگه می‌دارد؛ بنابراین مشتری‌ای که روی «Resend» کلیک کند و سپس ایمیل اول را باز کند همچنان وارد می‌شود؛ لینک قدیمی‌تر از آن پنج مورد همان 401 را می‌گیرد. در نتیجه به مشتری‌ای که روی لپ‌تاپ لینک خواسته و ایمیل را روی گوشی باز می‌کند گفته می‌شود آن را روی لپ‌تاپ باز کند یا روی گوشی لینک جدید بخواهد تا آنجا کار کند؛ برنامه‌ای که ترجیح می‌دهد خود لینک روی گوشی نیز کار کند، `bindToBrowser: false` را در گزینه‌های `magicLink` تنظیم می‌کند. لینک‌های ناشناس، مصرف‌شده و منقضی‌شده و نشانی‌هایی که Handler رد می‌کند همگی همان پاسخ عمومی Controller را می‌گیرند: `consume()` برای همهٔ آن‌ها `null` برمی‌گرداند و تنها Event `magic-link-refused` دلیل آن را اعلام می‌کند.
- استفاده از لینک نشانی را اثبات می‌کند؛ بنابراین حساب‌های ساخته‌شده با لینک تأییدشده هستند. حساب ساخته‌شده با رمز عبور تا زمانی که نشانی‌اش تأییدنشده باشد متفاوت است: لینک اثبات می‌کند اکنون چه کسی مالک نشانی است، نه اینکه چه کسی رمز عبور را انتخاب کرده؛ بنابراین Handler به‌جای تحویل یک حساب پیش‌تصاحب‌شده به مالکش، آن را با کد 403 رد می‌کند. پس از آنکه مالک از [لینک تأیید](/security/authentication#verify-email-addresses) استفاده کند یا [رمز عبور را بازنشانی کند](/security/authentication#reset-forgotten-passwords)، Magic Linkها برای آن حساب نیز کار می‌کنند.
- مقدار `redirectTo` تنها در صورتی در طول رفت‌وبرگشت حفظ می‌شود که یک مسیر نسبی مانند `/orders` باشد.

با Zod Schema:

```typescript
@@filename(src/auth/magic-link.controller)
import { emailSchema, type EmailDto } from './auth.schemas.js';
// ...
@Post()
@HttpCode(202)
async request(@Body({ schema: emailSchema }) body: EmailDto, @Body('redirectTo') redirectTo?: string) {
  // ...
}
```

Controller را ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
controllers: [
  // ...
  OidcController,
  MagicLinkController,
],
```

#### افزودن کد ورود به ایمیل Magic Link

لینک تنها به مشتری‌ای کمک می‌کند که بتواند آن را در همان جایی که درخواست کرده باز کند. یک کد کوتاه که مشتری در صفحهٔ شروع تایپ می‌کند بقیهٔ حالت‌ها را پوشش می‌دهد: خواندن ایمیل روی گوشی پس از شروع فرایند ورود روی لپ‌تاپ، اپلیکیشن موبایل، و API بدون صفحه برای باز کردن لینک. با تنظیم `code`، هر ایمیل Magic Link هر دو را همراه دارد:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    magicLink: { url: `${process.env.APP_URL}/sign-in/magic`, code: true },
  }),
}),
```

اکنون متد `send()` در Handler، کد را همراه با لینک دریافت می‌کند. برای آن قالب اختصاصی در نظر بگیرید و بر اساس وجود یا نبود کد قالب را انتخاب کنید: نشانی‌ای که از قبل سه کد در انتظار دارد تنها لینک را دریافت می‌کند (ادامه را ببینید).

```html
@@filename(src/mail/templates/magic-link-code.html)
<p>Your sign-in code is <strong>{{ '{' }}{{ '{' }} code {{ '}' }}{{ '}' }}</strong>.</p>
<p>Or <a href="{{ '{' }}{{ '{' }} url {{ '}' }}{{ '}' }}">sign in with this link</a>.</p>
<p>Both work once, for 15 minutes. If you didn't ask for them, ignore this email.</p>
```

```typescript
@@filename(src/auth/magic-link.mailer)
@Injectable()
export class MagicLinkMail implements Mailable<MagicLink> {
  render({ url, code }: MagicLink) {
    return {
      subject: code ? `${code} is your sign-in code` : 'Your sign-in link',
      template: code ? 'magic-link-code' : 'magic-link',
      context: { url, code },
    };
  }
}
```

برنامهٔ وب پس از درخواست ایمیل، فیلدی برای کد نمایش می‌دهد و آنچه مشتری تایپ می‌کند همراه با نشانی درخواستی POST می‌کند:

```typescript
@@filename(src/auth/auth.dto)
export class SignInCodeDto {
  @IsEmail()
  email: string;

  @IsString()
  code: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
export const signInCodeSchema = z.object({ email: z.email(), code: z.string() });
export type SignInCodeDto = z.infer<typeof signInCodeSchema>;
```

```typescript
@@filename(src/auth/magic-link.controller)
// The code from the email, typed in the browser that asked for it.
@Post('code')
@HttpCode(200)
async code(@Body() body: SignInCodeDto) {
  const result = await this.magicLinkService.consumeCode(body.email, body.code);
  if (!result) {
    throw new UnauthorizedException('Invalid or expired code');
  }
  return { redirectTo: result.redirectTo ?? '/', mfaRequired: result.session.mfa === 'pending' };
}
```

`consumeCode()` مانند `consume()` پاسخ می‌دهد: یک Session از طریق `SignInService` تا Two-Factor Authentication همچنان اعمال شود، یا `null` همراه با Event `magic-link-refused` که دلیل آن را بیان می‌کند. تفاوت‌ها ناشی از کوتاه بودن کد هستند:

- **با هر ایمیل فقط یک بار می‌توان وارد شد.** از کد و لینک، هرکدام زودتر استفاده شود، دیگری از اعتبار می‌افتد. حتی اگر کد و لینک هم‌زمان برسند، ورود فقط یک بار انجام می‌شود.
- **برای وارد کردن هر کد حداکثر پنج بار می‌توان تلاش کرد**. هر تلاش، چه درست و چه غلط، پیش از بررسی کد شمرده می‌شود. بنابراین حتی اگر تعداد زیادی تلاش به‌صورت موازی انجام شود، فقط پنج مورد بررسی می‌شوند. پس از آن کد با وضعیت `locked` رد می‌شود، در حالی که لینک موجود در همان ایمیل همچنان کار می‌کند. فاصله‌ها و خط تیره‌ها در ورودی مشتری نادیده گرفته می‌شوند و مقداری که اصلاً نتواند کد باشد شمارش نمی‌شود.
- **یک نشانی حداکثر سه کد در انتظار دارد.** با هر کد جدید پنج فرصت دیگر برای حدس زدن کد فراهم می‌شود. به همین دلیل، پس از سه کد، `create()` فقط لینک را می‌فرستد تا یکی از کدها منقضی شود یا مشتری با آن وارد شود. اگر تعداد تلاش‌های مجاز برای کدی به پایان برسد، آن کد تا زمان انقضا همچنان جزو سه کد محسوب می‌شود. با تنظیمات پیش‌فرض، برای هر نشانی در هر 15 دقیقه 15 فرصت برای حدس زدن کد شش‌رقمی وجود دارد. `code` یک شیء به شکل `{{ '{' }} length, maxAttempts, maxPerEmail {{ '}' }}` نیز برای تغییر این سه عدد می‌پذیرد.
- **کد تنها در مرورگری کار می‌کند که آن را درخواست کرده است**، مانند لینکش: `consumeCode()` همان Transaction Cookie را می‌خواند و بدون آن خطای `MagicLinkError` پرتاب می‌کند که Module به آن با `not_this_browser` پاسخ می‌دهد. به این ترتیب، اگر کسی با نگاه کردن به صفحهٔ مشتری کد را ببیند یا او را ترغیب کند که کد را با صدای بلند بخواند، نمی‌تواند از آن استفاده کند. با این حال، این سازوکار مانع حدس زدن کد نمی‌شود: هر کسی می‌تواند برای نشانی فرد دیگری کد بخواهد و از مرورگر خودش حدس بزند، که دو محدودیت بالا برای همین است.
- **Throttler محدودیت‌های خودش را اضافه می‌کند.** با فعال بودن [محدودسازی نرخ ورود](/security/authentication#محدودسازی-نرخ-ورود)، Route درخواست 3 Request در هر 15 دقیقه برای یک نشانی از یک نشانی IP می‌پذیرد و Routeهای بررسی کد زیر محدودیت `account` قرار می‌گیرند، مانند تمام Routeهایی که Body آن‌ها `email` دارد: 5 Request در هر 15 دقیقه. این‌ها یک Client را کند می‌کنند. دو محدودیت پکیج صرف‌نظر از نشانی IP برقرارند. از چند نشانی IP، فردی همچنان می‌تواند نشانی مشتری را روی سه کد در انتظار نگه دارد که در آن صورت ایمیل مشتری تنها لینک را همراه دارد.

اپلیکیشن موبایل برای ورود مشتری از Session مبتنی بر Cookie استفاده نمی‌کند. در عوض کد را با Tokenها مبادله می‌کند و عامل دوم را در همان Request ارسال می‌کند:

```typescript
@@filename(src/auth/auth.dto)
export class CodeTokenRequestDto extends SignInCodeDto {
  @IsOptional()
  @IsString()
  totp?: string;

  @IsOptional()
  @IsString()
  recoveryCode?: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
export const codeTokenRequestSchema = signInCodeSchema.extend({
  totp: z.string().optional(),
  recoveryCode: z.string().optional(),
});
export type CodeTokenRequestDto = z.infer<typeof codeTokenRequestSchema>;
```

```typescript
@@filename(src/auth/tokens.controller)
import { MagicLinkService, TokenService } from '@nestjs/authentication';
// ...
constructor(
  // ...
  private readonly magicLinkService: MagicLinkService,
) {}

// The mobile app: the code from the email, and the customer's second factor if they have one.
@Post('code')
@HttpCode(200)
async code(@Body() body: CodeTokenRequestDto) {
  const tokens = await this.magicLinkService.exchangeCode(body.email, body.code, {
    secondFactor: { code: body.totp, recoveryCode: body.recoveryCode },
  });
  if (!tokens) {
    throw new UnauthorizedException('Invalid or expired code');
  }
  return tokens;
}
```

- `exchangeCode()` همان `TokenService.issue()` با کد ایمیل‌شده به‌عنوان عامل نخست و `email-code` به‌عنوان `method` در Event `sign-in` است. برای مشتری دارای Authenticator، Request بدون `totp` همان 401 با `mfa_required` را مانند [Route رمز عبور](/security/authentication#add-two-factor-authentication) می‌گیرد و اپلیکیشن کد را از Authenticator می‌خواهد و Request را دوباره می‌فرستد.
- **کد ایمیل‌شده تنها هنگام صدور Tokenها مصرف می‌شود**؛ بنابراین برای آن Request دوم همچنان معتبر است. با این حال هر Request به‌عنوان یکی از پنج حدس آن شمارش می‌شود، از جمله درخواستی که تنها فاقد عامل دوم بود.
- **اپلیکیشن Transaction Cookie را برمی‌گرداند** که Route درخواست هنگام تقاضای ایمیل تنظیم کرده بود. یک HTTP Client که Cookieها را نگه می‌دارد این کار را خودکار انجام می‌دهد؛ اما Client فاقد این قابلیت می‌تواند مقدار `Set-Cookie` دریافتی را به‌عنوان Header `Cookie` ارسال کند. برنامه‌ای که Clientهایش هیچ‌کدام را نمی‌توانند انجام دهند `bindToBrowser: false` را تنظیم می‌کند که باعث می‌شود لینک‌ها روی دستگاه دیگر نیز باز شوند.

کدها تا زمانی که Store نداشته باشند در حافظه می‌مانند و توسط قرارداد `magicLinkCodes` نگهداری می‌شوند که تنها برنامه‌های تنظیم‌کنندهٔ `code` به آن نیاز دارند. پس از آنکه [Sessionها و Tokenها را در پایگاه‌داده نگه داشتید](/security/authentication#keep-sessions-and-tokens-in-your-database)، یک جدول اضافه کنید:

```typescript
@@filename(src/database/schema)
// The codes emailed with magic links: found by `key`, capped per `email`.
export const magicLinkCodes = pgTable(
  'magic_link_codes',
  {
    id: text('id').primaryKey(),
    key: text('key').notNull(),
    hash: text('hash').notNull(),
    linkId: text('link_id').notNull(),
    email: text('email').notNull(),
    attempts: integer('attempts').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    index('magic_link_codes_key_idx').on(table.key),
    index('magic_link_codes_email_idx').on(table.email),
    index('magic_link_codes_expires_at_idx').on(table.expiresAt),
  ],
);
```

سپس `MagicLinkCodeStore` را در Store پیاده‌سازی کنید و آن را به‌عنوان `magicLinkCodes` کنار سایر قراردادها ثبت کنید:

```typescript
@@filename(src/auth/drizzle-authentication.store)
import { type MagicLinkCodeRecord, type MagicLinkCodeStore } from '@nestjs/authentication';
import { magicLinkCodes } from '../database/schema.js';
// ...
async saveMagicLinkCode(record: MagicLinkCodeRecord, maxPerEmail: number): Promise<boolean> {
  // Insert, then count, each committed on its own (no transaction): every code counts itself
  // and all those saved before it, so parallel requests can't all slip under the cap.
  await this.db.insert(magicLinkCodes).values(record);
  await this.trim(magicLinkCodes, record.createdAt);
  const [{ count }] = await this.db
    .select({ count: sql<number>`count(*)::int` })
    .from(magicLinkCodes)
    .where(eq(magicLinkCodes.email, record.email));
  if (count <= maxPerEmail) return true;
  await this.db.delete(magicLinkCodes).where(eq(magicLinkCodes.id, record.id));
  return false;
}

attemptMagicLinkCodes(key: string): Promise<MagicLinkCodeRecord[]> {
  // UPDATE ... RETURNING: each of several parallel guesses gets its own count.
  return this.db
    .update(magicLinkCodes)
    .set({ attempts: sql`${magicLinkCodes.attempts} + 1` })
    .where(eq(magicLinkCodes.key, key))
    .returning();
}

async deleteMagicLinkCode(id: string): Promise<void> {
  await this.db.delete(magicLinkCodes).where(eq(magicLinkCodes.id, id));
}
```

`typeof magicLinkCodes` را به جدول‌های پذیرفته‌شده توسط `trim()` اضافه کنید. دو متد اول همان‌هایی هستند که مانع حدس زدن کد کوتاه می‌شوند. `saveMagicLinkCode()` مانند `recordMfaFailure()` ابتدا درج و سپس شمارش می‌کند، و `attemptMagicLinkCodes()` حدس را در همان دستوری اضافه می‌کند که کد را برمی‌گرداند، نه به‌صورت خواندن و سپس نوشتن. در TypeORM، اولی یک `insert()`، یک `countBy()` و یک `delete()` هر یک به‌طور مستقل است، و دومی یک `update()` در Query Builder با `set({{ '{' }} attempts: () => 'attempts + 1' {{ '}' }})` و `returning('*')`.

Store یک Hash از هر کد نگهداری می‌کند که با Secret موجود در Transaction Cookie مرورگر ساخته شده است؛ بنابراین صرفاً با دسترسی به جدول نمی‌توان درستی حدس‌ها دربارهٔ کد شش‌رقمی را بررسی کرد. با `bindToBrowser: false` چنین Secretی وجود ندارد و هر کس جدول را بخواند می‌تواند پیش از انقضا کد را کشف کند.

مجموعهٔ تست قرارداد، قرارداد `magicLinkCodes` را تنها زمانی بررسی می‌کند که آن را فهرست کنید. Store را به‌عنوان `magicLinkCodes` از `emptyStore()` برگردانید، جدول را به فهرست Truncate آن اضافه کنید و نام قرارداد را ذکر کنید:

```typescript
@@filename(test/drizzle-authentication.store.e2e-spec)
for (const c of authenticationStoreContract(() => emptyStore(db), { contracts: ['magicLinkCodes'], concurrent: true, maxPending: 3 })) {
  it(c.name, c.run);
}
```

#### تحویل Magic Link به اپلیکیشن موبایل

مشتری اپلیکیشن موبایل که روی لینک داخل ایمیل ضربه می‌زند وارد مرورگر می‌شود نه اپلیکیشن، و Session Cookie مرورگر به کار اپلیکیشن نمی‌آید. یک Handoff ورود را به شیوهٔ ورود اپلیکیشن‌های بومی با OAuth (RFC 8252) و با PKCE به اپلیکیشن برمی‌گرداند:

1. اپلیکیشن یک `code_verifier` تصادفی می‌سازد، آن را نگه می‌دارد و لینک را همراه با Callback URL خود و SHA-256 Hash مربوط به Verifier (یعنی Challenge) درخواست می‌کند.
2. لینک مانند قبل صفحهٔ وب را باز می‌کند. صفحه آنچه را لینک همراه دارد POST می‌کند و API پاسخ می‌دهد مرورگر را به کجا بفرستد: Callback URL اپلیکیشن همراه با یک کد یک‌بارمصرف.
3. اپلیکیشن کد، Verifier خود و عامل دوم مشتری را با Tokenها مبادله می‌کند.

آن را با Callback URLهای Clientهای خود فعال کنید. به `accessToken` نیاز دارد که در [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) پیکربندی شد:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    handoff: {
      // An https link the app has claimed (a universal link, an app link).
      redirectUris: ['https://app.example.com/signed-in'],
    },
  }),
}),
```

Route درخواست آنچه را اپلیکیشن ارسال کرده منتقل می‌کند و Route دوم به صفحه سرویس می‌دهد:

```typescript
@@filename(src/auth/magic-link.controller)
import { MagicLinkService, Public, type HandoffRequest } from '@nestjs/authentication';
// ...
@Post()
@HttpCode(202)
async request(
  @Body() body: EmailDto,
  @Body('redirectTo') redirectTo?: string,
  // From the mobile app: { redirectUri, codeChallenge, state }.
  @Body('handoff') handoff?: HandoffRequest,
) {
  await this.magicLinkService.create(body.email, { redirectTo, handoff });
}

// Called by the page that a link made for the app opens, with what the link's URL carries.
@Post('hand-off')
@HttpCode(200)
async handOff(@Body('token') token: string, @Body('handoff') handoff: HandoffRequest) {
  const result = await this.magicLinkService.handOff(token, handoff);
  if (!result) {
    throw new UnauthorizedException('Invalid or expired link');
  }
  return { redirectTo: result.redirectUri };
}
```

لینکی که برای اپلیکیشن ساخته شده سه پارامتر Query بیشتر از `token` دارد: `redirect_uri`، `code_challenge` و در صورت ارسال توسط اپلیکیشن، `state`. صفحه دو نوع لینک را از روی آن‌ها از هم تشخیص می‌دهد و همان‌طور که یافته POST می‌کند:

```typescript
@@filename(magic)
const params = new URLSearchParams(location.search);
const token = params.get('token');
const redirectUri = params.get('redirect_uri');

if (redirectUri) {
  // A link the mobile app asked for: hand the sign-in back to it.
  const handoff = {
    redirectUri,
    codeChallenge: params.get('code_challenge'),
    state: params.get('state') ?? undefined,
  };
  const { redirectTo } = await post('/auth/magic-link/hand-off', { token, handoff });
  location.href = redirectTo;
} else {
  const { redirectTo } = await post('/auth/magic-link/consume', { token });
  location.href = redirectTo;
}
```

اپلیکیشن با `?code=...&state=...` باز می‌شود و کد را مبادله می‌کند:

```typescript
@@filename(src/auth/auth.dto)
export class HandoffTokenRequestDto {
  @IsString()
  code: string;

  @IsString()
  codeVerifier: string;

  @IsOptional()
  @IsString()
  totp?: string;

  @IsOptional()
  @IsString()
  recoveryCode?: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
export const handoffTokenRequestSchema = z.object({
  code: z.string(),
  codeVerifier: z.string(),
  totp: z.string().optional(),
  recoveryCode: z.string().optional(),
});
export type HandoffTokenRequestDto = z.infer<typeof handoffTokenRequestSchema>;
```

```typescript
@@filename(src/auth/tokens.controller)
import { HandoffService, TokenService } from '@nestjs/authentication';
// ...
constructor(
  // ...
  private readonly handoffService: HandoffService,
) {}

// The mobile app: the code it was opened with, the verifier it kept, and the second factor.
@Post('handoff')
@HttpCode(200)
async handoff(@Body() body: HandoffTokenRequestDto) {
  const tokens = await this.handoffService.exchange(body.code, body.codeVerifier, {
    secondFactor: { code: body.totp, recoveryCode: body.recoveryCode },
  });
  if (!tokens) {
    throw new UnauthorizedException('Invalid or expired code');
  }
  return tokens;
}
```

در سمت اپلیکیشن، Verifier برابر 32 بایت تصادفی در قالب base64url است و Challenge برابر SHA-256 Hash آن متن در قالب base64url است. API هیچ نوع Challenge دیگری نمی‌پذیرد:

```typescript
const base64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const codeVerifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
const codeChallenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier)));

await post('/auth/magic-link', {
  email,
  handoff: { redirectUri: 'https://app.example.com/signed-in', codeChallenge, state },
});
```

- **Callback URL باید دقیقاً در فهرست باشد.** یک `redirectUri` که نویسه به نویسه یکی از مقادیر `handoff.redirectUris` نباشد، هنگام درخواست اپلیکیشن و دوباره هنگام POST صفحه، پیش از بررسی لینک، کد 400 می‌گیرد. هیچ پیشوند یا Wildcard وجود ندارد و Port نیز مهم است؛ بنابراین یک ابزار خط فرمان روی یک Port ثابت گوش می‌دهد.
- **با لینک مخصوص اپلیکیشن نمی‌توان Session مبتنی بر Cookie ایجاد کرد و با لینک مخصوص چنین Sessionی هم نمی‌توان وارد اپلیکیشن شد.** این لینک زیر Token خود همراه با Callback URL، Challenge و State ذخیره می‌شود؛ بنابراین `handOff()` آن را تنها با همان مقادیری که اپلیکیشن درخواست کرده می‌یابد و `consume()` هرگز آن را پیدا نمی‌کند. یک صفحه نمی‌تواند کد را به جای دیگری بفرستد و فراخوانی متد اشتباه از میان این دو چیزی را مصرف نمی‌کند.
- **چنین لینکی در هر مرورگری باز می‌شود.** هیچ Transaction Cookie تنظیم نمی‌کند: ایمیل هرجا که مشتری آن را بخواند باز می‌شود و Verifier اپلیکیشن همان چیزی است که ورود را به اپلیکیشن درخواست‌کننده پیوند می‌دهد.
- **کد بدون Verifier ارزشی ندارد.** `exchange()` Verifier را Hash می‌کند و با Challenge شروع ورود مقایسه می‌کند. کدی که با Verifier دیگری ارائه شود از بین می‌رود، زیرا ارسال‌کننده همان اپلیکیشنی نیست که کد برایش ساخته شده است. اگر کد چند بار هم‌زمان ارسال شود، Tokenها فقط یک بار صادر می‌شوند.
- **عامل دوم در همان Request ارسال می‌شود.** برای مشتری دارای Authenticator، مبادله بدون `totp` کد 401 با `mfa_required` می‌گیرد و همان کد دوباره همراه با آن کار می‌کند. هر کد 5 دقیقه (`handoff.ttl`) دوام می‌آورد که برای تایپ آن کافی است.
- **تا پیش از مبادله هیچ‌کس وارد نشده است.** `handOff()` هیچ Session نمی‌سازد و هیچ Cookie تنظیم نمی‌کند. Event `sign-in` از `exchange()` با `magic-link` به‌عنوان `method` می‌آید و مبادلهٔ ردشده یک Event `handoff-refused` با دلیل `unknown`، `expired` یا `verifier` است.

اگر خود اپلیکیشن فرایند ورود را آغاز کرده باشد، PKCE از این فرایند محافظت می‌کند. هنگامی که فرد دیگری درخواست لینک کرده باشد کمکی نمی‌کند: هر کس برای نشانی مشتری لینک بخواهد Verifier را دارد و اگر مشتری آن لینک را باز کند، تنها Callback URL تعیین می‌کند چه کسی کد را بگیرد. بنابراین آنچه در `redirectUris` فهرست می‌کنید اهمیت دارد. یک لینک `https:` که اپلیکیشن شما مالکیتش را ثبت کرده تنها به اپلیکیشن شما می‌رسد. یک Scheme اختصاصی مانند `com.example.app:/signed-in` می‌تواند توسط هر اپلیکیشنی روی دستگاه ثبت شود، و یک نشانی Loopback مانند `http://127.0.0.1:8123/callback` برای یک ابزار خط فرمان توسط هر فرایندی که آنجا گوش دهد پاسخ داده می‌شود. هر دو پذیرفته می‌شوند؛ `http:` ساده در هر جای دیگر، Fragment و Schemeهایی مانند `javascript:` در زمان راه‌اندازی شکست می‌خورند.

با تنظیم هم‌زمان [`magicLink.code`](/security/authentication#add-a-sign-in-code-to-the-magic-link-email)، همان ایمیل حاوی یک کد هم خواهد بود. مشتری در صورت تمایل می‌تواند به‌جای باز کردن لینک، کد را در اپلیکیشن وارد کند. همچنان با استفاده از هرکدام، دیگری از اعتبار می‌افتد.

`HandoffService` به Magic Linkها محدود نیست. `start(userId, handoff)` کد را برای کاربری می‌سازد که عامل نخست او را خودتان بررسی کرده‌اید، مانند رمز عبور واردشده در صفحه‌ای در مرورگر سیستم، و Callback URL برای هدایت مرورگر را برمی‌گرداند. `check(handoff)` پیش از شروع، آنچه را Client ارسال کرده اعتبارسنجی می‌کند.

کدهای Handoff تا زمانی که Store نداشته باشند در حافظه می‌مانند و توسط قرارداد `handoffs` نگهداری می‌شوند که تنها برنامه‌های پیکربندی‌کنندهٔ `handoff` به آن نیاز دارند. پس از آنکه [Sessionها و Tokenها را در پایگاه‌داده نگه داشتید](/security/authentication#keep-sessions-and-tokens-in-your-database)، یک جدول اضافه کنید:

```typescript
@@filename(src/database/schema)
// Sign-ins being handed to a token client, by the SHA-256 of the code.
export const handoffs = pgTable(
  'handoffs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    codeChallenge: text('code_challenge').notNull(),
    method: text('method'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('handoffs_expires_at_idx').on(table.expiresAt)],
);
```

سپس `HandoffStore` را در Store پیاده‌سازی کنید و آن را به‌عنوان `handoffs` کنار سایر قراردادها ثبت کنید:

```typescript
@@filename(src/auth/drizzle-authentication.store)
import { type HandoffRecord, type HandoffStore } from '@nestjs/authentication';
import { handoffs } from '../database/schema.js';
// ...
async saveHandoff(record: HandoffRecord): Promise<void> {
  await this.db.insert(handoffs).values(record);
  await this.trim(handoffs, record.createdAt);
}

// Reads without taking: an exchange that lacks its second factor leaves the code for the next request.
async getHandoff(id: string): Promise<HandoffRecord | undefined> {
  const [row] = await this.db.select().from(handoffs).where(eq(handoffs.id, id));
  return row && withoutNulls(row);
}

async consumeHandoff(id: string): Promise<HandoffRecord | undefined> {
  // DELETE ... RETURNING: of two requests with the same code, one gets the row.
  const [row] = await this.db.delete(handoffs).where(eq(handoffs.id, id)).returning();
  return row && withoutNulls(row);
}
```

`typeof handoffs` را به جدول‌های پذیرفته‌شده توسط `trim()` اضافه کنید. در TypeORM، این سه متد یک `insert()`، یک `findOneBy()` و همان `DELETE ... RETURNING` مشابه `consumeMagicLink()` هستند. مجموعهٔ تست قرارداد، قرارداد `handoffs` را مانند `magicLinkCodes` تنها زمانی بررسی می‌کند که آن را فهرست کنید: Store را به‌عنوان `handoffs` از `emptyStore()` برگردانید، جدول را به فهرست Truncate آن اضافه کنید و نام قرارداد را ذکر کنید.

#### افزودن کد به ایمیل بازنشانی رمز عبور

لینک بازنشانی هم همان محدودیت Magic Link را دارد: ایمیل روی گوشی خوانده می‌شود در حالی که مشتری پای لپ‌تاپ منتظر است، یا اپلیکیشن موبایل صفحه‌ای برای باز کردن لینک ندارد. با تنظیم `code`، هر ایمیل بازنشانی یک کد کوتاه نیز همراه دارد که مشتری آن را در همان جایی که درخواست بازنشانی داده، همراه با رمز عبور جدید تایپ می‌کند:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    // ...
    passwordReset: { url: `${process.env.APP_URL}/reset-password`, code: true },
  }),
}),
```

اکنون متد `send()` در Handler کد را همراه با لینک دریافت می‌کند. مانند کدهای ورود، بر اساس وجود یا نبود کد قالب را انتخاب کنید: نشانی‌ای که از قبل سه کد بازنشانی در انتظار دارد تنها لینک را دریافت می‌کند.

```html
@@filename(src/mail/templates/password-reset-code.html)
<p>Your password reset code is <strong>{{ '{' }}{{ '{' }} code {{ '}' }}{{ '}' }}</strong>.</p>
<p>Or <a href="{{ '{' }}{{ '{' }} url {{ '}' }}{{ '}' }}">choose a new password with this link</a>.</p>
<p>One of them works, once, within an hour. If it wasn't you, ignore this email: your password stays as it is.</p>
```

```typescript
@@filename(src/auth/password-reset.mailer)
@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetLink> {
  render({ url, code }: PasswordResetLink) {
    return {
      subject: code ? `${code} is your password reset code` : 'Reset your password',
      template: code ? 'password-reset-code' : 'password-reset',
      context: { url, code },
    };
  }
}
```

Route طبق قواعد ثبت‌نام، نشانی ایمیلی که مشتری با آن درخواست بازنشانی داده است، کد و رمز عبور جدید را دریافت می‌کند:

```typescript
@@filename(src/auth/auth.dto)
export class ResetPasswordWithCodeDto extends EmailDto {
  @IsString()
  code: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}
```

```typescript
@@filename(src/auth/auth.schemas)
export const resetPasswordWithCodeSchema = emailSchema.extend({
  code: z.string(),
  password: z.string().min(12).max(128),
});
export type ResetPasswordWithCodeDto = z.infer<typeof resetPasswordWithCodeSchema>;
```

```typescript
@@filename(src/auth/password-reset.controller)
// The code from the email, typed in the browser that asked for it, and the new password.
@Post('reset/code')
@HttpCode(200)
async resetWithCode(@Body() body: ResetPasswordWithCodeDto) {
  const result = await this.passwordResetService.resetWithCode(body.email, body.code, body.password, { signIn: true });
  if (!result) {
    throw new BadRequestException('Invalid or expired code');
  }
  return { mfaRequired: result.signedIn?.session.mfa === 'pending' };
}
```

`resetWithCode()` پس از دریافت کد درست، تمام کارهای [`reset()`](/security/authentication#reset-forgotten-passwords) را انجام می‌دهد: Sessionها و Refresh Tokenهای حساب را پایان می‌دهد، سایر لینک‌های بازنشانی آن را باطل می‌کند و نشانی را تأییدشده علامت‌گذاری می‌کند. برای کدی که رد شود، به `null` Resolve می‌شود همراه با Event `password-reset-refused` که دلیل آن را بیان می‌کند. کد Route `forgot` بدون تغییر باقی می‌ماند.

- **با هر ایمیل فقط یک بار می‌توان رمز عبور را بازنشانی کرد.** استفاده از کد، لینک را باطل می‌کند و برعکس. هنگامی که مرحله‌ای پیش از ذخیرهٔ رمز عبور جدید شکست بخورد، مانند `validateNewPassword()` در Handler شما که رمز عبور را رد کند، هر دو دوباره کار می‌کنند و این تلاش شمرده نمی‌شود.
- **محدودیت‌ها همان محدودیت‌های [کدهای ورود](/security/authentication#add-a-sign-in-code-to-the-magic-link-email) هستند**: پنج حدس به‌ازای هر کد و سه کد در انتظار به‌ازای هر نشانی که جدا از کدهای ورود آن شمارش می‌شوند. مدت اعتبار کد بازنشانی با مدت اعتبار لینک آن یکسان است. با تنظیمات پیش‌فرض، برای هر نشانی در هر ساعت 15 فرصت برای حدس زدن کد شش‌رقمی وجود دارد. `code` همان شیء `{{ '{' }} length, maxAttempts, maxPerEmail {{ '}' }}` را می‌پذیرد.
- **کد تنها در مرورگری کار می‌کند که آن را درخواست کرده است.** `request()` یک Transaction Cookie با نام `__Host-password_reset_tx` برای هر نشانی تنظیم می‌کند تا Cookie فاش نکند چه کسی حساب دارد. بدون آن Cookie، `resetWithCode()` خطای `PasswordResetError` پرتاب می‌کند که Module به آن با 401 و `not_this_browser` پاسخ می‌دهد. لینک مقید نیست و همچنان همه‌جا باز می‌شود. `bindToBrowser: false` اجازه می‌دهد کد نیز روی هر دستگاهی کار کند.
- **`forgot` اکنون سایر Originها را رد می‌کند.** تا زمانی که کدها به مرورگر مقید هستند، `request()` صرف‌نظر از نشانی ایمیل، به Requestهایی که Origin آن‌ها با Origin خود API متفاوت است و در `session.trustedOrigins` هم نیامده است، پاسخ 403 می‌دهد تا صفحهٔ سایت دیگر نتواند Cookie مشتری را با بازنشانی‌های خودش پر کند.
- **فرد دیگری می‌تواند سهمیهٔ کدهای یک نشانی را تمام کند.** با درخواست‌های بازنشانی برای نشانی مشتری از مرورگری دیگر می‌توان تعداد کدهای در انتظار آن نشانی را در سقف سه کد نگه داشت. در این صورت ایمیلی که مشتری دریافت می‌کند فقط حاوی لینک است و آن لینک همچنان کار می‌کند.

اپلیکیشن موبایل ایمیل را با همان Route `forgot` درخواست می‌کند و Transaction Cookie را مانند [کدهای ورود](/security/authentication#add-a-sign-in-code-to-the-magic-link-email) همراه کد برمی‌گرداند. نیازی به Session Cookie ندارد؛ بنابراین Route اختصاصی برایش بگذارید که `signIn` را حذف کند و از آن بخواهید با رمز عبور جدید [درخواست Token کند](/security/authentication#issue-tokens-to-the-mobile-app).

خارج از یک HTTP Handler، مانند یک WebSocket Gateway یا یک Job در Queue، متد `request()` هیچ Response برای تنظیم Cookie ندارد: یک هشدار در Log ثبت می‌کند و ایمیل تنها لینک را همراه دارد. اگر بازنشانی‌های شما از آنجا شروع می‌شوند، `bindToBrowser: false` را تنظیم کنید.

کدهای بازنشانی هم مانند کدهای ورود با قرارداد `magicLinkCodes` ذخیره می‌شوند، با این تفاوت که مقدار `purpose` برای آن‌ها `password-reset` است. اگر Store شما هنوز آن را پیاده‌سازی نکرده، ابتدا [جدول و سه متد](/security/authentication#add-a-sign-in-code-to-the-magic-link-email) را اضافه کنید. سپس یک ستون `purpose` با قابلیت null به جدول بدهید و Migration آن را بسازید:

```typescript
@@filename(src/database/schema)
export const magicLinkCodes = pgTable(
  'magic_link_codes',
  {
    // ...
    // NULL for a sign-in code.
    purpose: text('purpose', { enum: ['password-reset'] }),
  },
  (table) => [
    index('magic_link_codes_key_idx').on(table.key),
    // Replaces magic_link_codes_email_idx.
    index('magic_link_codes_email_purpose_idx').on(table.email, table.purpose),
    index('magic_link_codes_expires_at_idx').on(table.expiresAt),
  ],
);
```

در Store، فقط کدهایی را بشمارید که purpose یکسانی دارند و فیلدهایی را که مقدارشان NULL است در Recordها نیاورید:

```typescript
@@filename(src/auth/drizzle-authentication.store)
async saveMagicLinkCode(record: MagicLinkCodeRecord, maxPerEmail: number): Promise<boolean> {
  await this.db.insert(magicLinkCodes).values(record);
  await this.trim(magicLinkCodes, record.createdAt);
  // A sign-in code has no purpose, and `= NULL` matches nothing.
  const samePurpose = record.purpose ? eq(magicLinkCodes.purpose, record.purpose) : isNull(magicLinkCodes.purpose);
  const [{ count }] = await this.db
    .select({ count: sql<number>`count(*)::int` })
    .from(magicLinkCodes)
    .where(and(eq(magicLinkCodes.email, record.email), samePurpose));
  if (count <= maxPerEmail) return true;
  await this.db.delete(magicLinkCodes).where(eq(magicLinkCodes.id, record.id));
  return false;
}

async attemptMagicLinkCodes(key: string): Promise<MagicLinkCodeRecord[]> {
  const rows = await this.db
    .update(magicLinkCodes)
    .set({ attempts: sql`${magicLinkCodes.attempts} + 1` })
    .where(eq(magicLinkCodes.key, key))
    .returning();
  return rows.map(withoutNulls);
}
```

در TypeORM، با `purpose: record.purpose ?? IsNull()` بشمارید: شرط `undefined` به‌صورت پیش‌فرض خطا پرتاب می‌کند و در جایی که TypeORM برای نادیده گرفتنش تنظیم شده تمام کدهای نشانی را می‌شمارد. در اینجا هم اگر مقدار `purpose` برابر null بود، این فیلد را در Recordها نیاورید. یک Store بدون نگهداری `purpose` همچنان کار می‌کند و هیچ‌یک از دو نوع کد به‌جای دیگری پذیرفته نمی‌شود، اما کدهای ورود و بازنشانی یک نشانی سقف مشترکی خواهند داشت.

گزینهٔ `codePurposes: true` موارد مربوط به آن را به مجموعهٔ تست قرارداد اضافه می‌کند:

```typescript
@@filename(test/drizzle-authentication.store.e2e-spec)
for (const c of authenticationStoreContract(() => emptyStore(db), { contracts: ['magicLinkCodes'], codePurposes: true, concurrent: true, maxPending: 3 })) {
  it(c.name, c.run);
}
```

#### امکان مدیریت Sessionها توسط مشتریان

Sessionها روی Server ذخیره می‌شوند؛ بنابراین مشتریان می‌توانند ببینند کجا وارد شده‌اند و هر یک از آن Sessionها را پایان دهند. برای تفکیک آن Sessionها، مرورگری را که هر یک به آن تعلق دارد ثبت کنید. `session.metadata` هر زمان مشتری با رمز عبور، Google یا Magic Link وارد شود اجرا می‌شود و خروجی آن همراه Session جدید ذخیره می‌شود:

```typescript
@@filename(src/app.module)
AuthenticationModule.forRootAsync({
  useFactory: () => ({
    session: {
      absoluteTtl: '14d', // signed out after 14 days, however active
      idleTtl: '3d', // or after 3 days without a request
      // Stored with every new session, whichever way the customer signed in.
      metadata: (request) => ({ userAgent: request.headers['user-agent'] }),
    },
    // ...
  }),
}),
```

سپس Sessionها را فهرست کنید و آن‌ها را پایان دهید:

```typescript
@@filename(src/auth/sessions.controller)
import { Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, UnauthorizedException } from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  Public,
  SessionService,
  SignInService,
  type SessionRecord,
} from '@nestjs/authentication';

@Controller('auth')
export class SessionsController {
  constructor(
    private readonly sessionService: SessionService,
    private readonly signInService: SignInService,
  ) {}

  @Get('sessions')
  async list(@CurrentUser('id') userId: string, @CurrentSession() current: SessionRecord) {
    const sessions = await this.sessionService.list(userId);
    return sessions.map(({ id, createdAt, lastActiveAt, metadata }) => ({
      id,
      createdAt,
      lastActiveAt,
      userAgent: metadata?.userAgent ?? null,
      current: id === current.id,
    }));
  }

  // revoke() only ends a session of this user: another customer's id is a 404.
  @Delete('sessions/:id')
  @HttpCode(204)
  async revoke(@CurrentUser('id') userId: string, @Param('id') id: string) {
    if (!(await this.sessionService.revoke(id, { userId }))) {
      throw new NotFoundException();
    }
  }

  // Public, so that a session still waiting for its second factor can sign
  // out too. signOut() ends the session in this browser's cookie.
  @Public()
  @Post('sign-out')
  @HttpCode(204)
  async signOut() {
    if (!(await this.signInService.signOut())) {
      throw new UnauthorizedException(); // no session cookie, e.g. a bearer token
    }
  }

  @Post('sign-out-everywhere')
  @HttpCode(204)
  async signOutEverywhere(@CurrentUser('id') userId: string) {
    await this.signInService.signOutEverywhere(userId);
  }
}
```

- شناسه‌های Session همان SHA-256 Hash مربوط به Tokenهای Cookie هستند. نمایش آن‌ها به مالکشان امن است، زیرا نمی‌توان Cookie را از روی آن‌ها استخراج کرد. `revoke()` علاوه‌بر شناسه، کاربر را نیز می‌گیرد و تنها Session متعلق به او را پایان می‌دهد تا یک شناسه از URL نتواند Session مشتری دیگری را پایان دهد.
- `sign-out` مانند `verify` در [Two-Factor Authentication](/security/authentication#add-two-factor-authentication) دارای `@Public()` است تا مشتری‌ای که هرگز عامل دوم را تکمیل نمی‌کند همچنان بتواند خارج شود. `signOut()` Session موجود در Cookie این مرورگر را پایان می‌دهد و Cookie را پاک می‌کند. هنگامی که هیچ Session وجود نداشته باشد `false` برمی‌گرداند و Route پاسخ 401 می‌دهد: ارسال Bearer Token به این Route باعث پایان هیچ Sessionی نمی‌شود.
- `signOutEverywhere()` تمام Sessionها و در صورت صدور توسط برنامه، تمام Refresh Tokenهای کاربر را پایان می‌دهد و Cookie این مرورگر را پاک می‌کند. Access Tokenهایی که از قبل صادر شده‌اند تا زمان انقضا معتبر می‌مانند و به همین دلیل تنها 15 دقیقه دوام دارند.

اپلیکیشن موبایل با ابطال Refresh Token خود از یک دستگاه خارج می‌شود. یک Route به `TokensController` اضافه کنید. `TokenService.revoke()` Family آن Token شامل خود Token، پیشینیان و جانشینانش را پایان می‌دهد:

```typescript
@@filename(src/auth/tokens.controller)
// Signs the mobile app out on this device. Unknown tokens get the same
// answer, as in RFC 7009.
@Post('revoke')
@HttpCode(204)
async revoke(@Body('refreshToken') refreshToken: string) {
  await this.tokenService.revoke(refreshToken);
}
```

Controller را ثبت کنید. این Module نهایی همراه با تمام Credential Providerها و Handlerهای این آموزش است:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AccountLinker } from './account-linker.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { EmailVerificationController } from './email-verification.controller.js';
import { EmailVerificationMailer } from './email-verification.mailer.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { MagicLinkController } from './magic-link.controller.js';
import { MagicLinkMailer } from './magic-link.mailer.js';
import { MfaController } from './mfa.controller.js';
import { OidcController } from './oidc.controller.js';
import { PasswordResetController } from './password-reset.controller.js';
import { PasswordResetMailer } from './password-reset.mailer.js';
import { SessionAuth } from './session-auth.provider.js';
import { SessionsController } from './sessions.controller.js';
import { TokensController } from './tokens.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [
    AuthController,
    EmailVerificationController,
    PasswordResetController,
    TokensController,
    MfaController,
    OidcController,
    MagicLinkController,
    SessionsController,
  ],
  providers: [
    SessionAuth,
    JwtAuth,
    CredentialsService,
    EmailVerificationMailer,
    PasswordResetMailer,
    AccountLinker,
    MagicLinkMailer,
  ],
})
export class AuthModule {}
```

هر زمان سطح دسترسی‌ها تغییر کرد، برای نمونه پس از تغییر رمز عبور یا زمانی که یک مشتری به کارمند تبدیل می‌شود، شناسهٔ Session را تغییر دهید: `SignInService.rotateSession()` به Session این مرورگر شناسهٔ جدیدی می‌دهد و Cookie جدید را تنظیم می‌کند؛ `completeMfa()` از قبل این کار را انجام می‌دهد. هنگامی که مرورگر هیچ Session نداشته باشد یا در این میان آن را از دست داده باشد (خروج از همه‌جا، بازنشانی رمز عبور یا Request دیگری که زودتر شناسهٔ آن را تغییر داده است)، به `null` Resolve می‌شود و هیچ Cookie تنظیم نمی‌کند. Session جدید Metadata قبلی را حفظ می‌کند. `rotateSession({{ '{' }} metadata {{ '}' }})` مقدار `metadata` را به‌جای آن ذخیره می‌کند، برای نمونه یک نسخهٔ Credential که `validate()` بررسی می‌کند. برای حفظ بقیه مانند User Agent، `metadata` فعلی Session را از `@CurrentSession()` در آن Spread کنید.

#### محدودسازی نرخ ورود

`@nestjs/authentication` نرخ Requestها را محدود نمی‌کند. این وظیفهٔ `@nestjs/throttler` است که یک پکیج جداگانه است:

```bash
$ npm i --save @nestjs/throttler
```

محدودیت به‌ازای نشانی IP به‌تنهایی برای ورود بیش از حد کلی است. مشتریان پشت یک نشانی شبکه آن را به اشتراک می‌گذارند؛ بنابراین نمی‌توان آن را آن‌قدر پایین آورد که جلوی تلاش یک Client برای حدس زدن رمز عبور یک حساب را بگیرد. از دو [تعریف Throttler](/security/rate-limiting#multiple-throttler-definitions) استفاده کنید؛ هر Request در هر دو شمارنده محاسبه می‌شود. `default` در تمام Routeها تعداد Requestها را به‌ازای هر نشانی IP می‌شمارد. اگر در Body یک Request حسابی مشخص شده باشد، `account` برای هر ترکیب نشانی ایمیل و IP شمارندهٔ جداگانه‌ای دارد:

```typescript
@@filename(src/auth/account-email)
/** The address the request body names, trimmed, lowercased and in Unicode NFC, or `''`. */
export function accountEmail(req: { body?: { email?: unknown } }): string {
  const email = req.body?.email;
  return typeof email === 'string' ? email.trim().normalize('NFC').toLowerCase() : '';
}
```

`ThrottlerModule` را با هر دو تعریف و `ThrottlerGuard` را به‌عنوان Guard سراسری ثبت کنید:

```typescript
@@filename(src/app.module)
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { accountEmail } from './auth/account-email.js';
// ...

@Module({
  imports: [
    ThrottlerModule.forRoot([
      // Per IP address, on every route: 100 requests a minute.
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
    // ...
  ],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

Guard پیش از اعتبارسنجی اجرا می‌شود؛ بنابراین `accountEmail()` بررسی می‌کند که `email` رشته باشد. `normalizeIp()` نشانی‌های IPv6 را مانند Tracker خود Throttler بر اساس پیشوند `/64` گروه‌بندی می‌کند تا یک Client نتواند برای هر نشانی در زیرشبکهٔ خود شمارندهٔ جدیدی بگیرد.

Guard در Module ریشه ثبت شده است؛ بنابراین پیش از Guard مربوط به Authentication اجرا می‌شود. Guardهای سراسری به ترتیب Moduleها اجرا می‌شوند و Module ریشه در اولویت است. این یعنی Bearer Tokenهای حدسی نیز به‌جای آنکه صرفاً با 401 رد شوند، در محدودیت شمارش می‌شوند.

در نهایت، محدودیت‌ها را روی Routeهایی که رمز عبور بررسی می‌کنند یا ایمیل می‌فرستند سخت‌گیرانه‌تر کنید. هر `@Throttle()` به‌ازای هر Route می‌شمارد و هر دو محدودیت (به‌ازای نشانی IP و به‌ازای حساب) را تنظیم می‌کند:

```typescript
@@filename(src/auth/auth.controller)
@Throttle({
  default: { limit: 30, ttl: minutes(15) },
  account: { limit: 5, ttl: minutes(15) },
})
@Post('sign-in')
// ...

@SkipThrottle({ account: true })
@Throttle({ default: { limit: 10, ttl: hours(1) } })
@Post('sign-up')
```

```typescript
@@filename(src/auth/tokens.controller)
@Throttle({
  default: { limit: 30, ttl: minutes(15) },
  account: { limit: 5, ttl: minutes(15) },
})
@Post()
```

```typescript
@@filename(src/auth/magic-link.controller)
@Throttle({
  default: { limit: 10, ttl: minutes(15) },
  account: { limit: 3, ttl: minutes(15) },
})
@Post()
```

```typescript
@@filename(src/auth/password-reset.controller)
import { accountEmail } from './account-email.js';
// ...

@Throttle({
  default: { limit: 10, ttl: minutes(15) },
  // Per address, from any IP address.
  account: { limit: 3, ttl: minutes(15), getTracker: accountEmail },
})
@Post('forgot')
```

`Throttle`، `SkipThrottle`، `minutes` و `hours` از `@nestjs/throttler` وارد می‌شوند. تعیین سقف Requestها برای هر نشانی IP به شرایط بستگی دارد، زیرا دفاتر و اپراتورهای موبایل بسیاری از مشتریان را پشت یک نشانی قرار می‌دهند. محدودیت `account` روی تمام Routeهایی که Body آن‌ها `email` دارد با 5 Request در 15 دقیقه اعمال می‌شود مگر آنکه Route مقدار خود را تنظیم کند؛ `@SkipThrottle({{ '{' }} account: true {{ '}' }})` یک Route را مستثنا می‌کند.

- `forgot` صرف‌نظر از نشانی IP به‌ازای نشانی ایمیل می‌شمارد تا هیچ‌کس نتواند صندوق ایمیل مشتری را از یک یا چند نشانی IP با لینک‌های بازنشانی پر کند. کسی که این محدودیت را تمام کند تنها Request خود مشتری را به تأخیر می‌اندازد: لینک‌هایی که ایجاد کرده به خود مشتری رفته‌اند و هر یک از آن‌ها کار می‌کند.
- برای درخواست Magic Link، محدودیت بر اساس ترکیب نشانی ایمیل و IP اعمال می‌شود. هر لینک تنها در مرورگر درخواست‌کننده کار می‌کند؛ بنابراین محدودیت به‌ازای نشانی به‌تنهایی به هر کسی اجازه می‌داد از مرورگر خودش سهمیهٔ لینک‌های مشتری را تمام کند و مانع ورود مشتری شود.
- در هر ثبت‌نام، یک نشانی جدید ارائه می‌شود. بنابراین محدودیت `account` برای ثبت‌نام اعمال نمی‌شود و تنها محدودیت مبتنی بر نشانی IP ملاک است. در غیر این صورت مشتری‌ای که رمز عبورش چند بار قواعد ثبت‌نام را نقض کند رد می‌شد.

کدهای دومرحله‌ای به Throttle جداگانه نیاز ندارند: پکیج کدهای یک حساب را پس از 5 شکست از هر نشانی IP، Route یا Transport قفل می‌کند. `POST /auth/password/reset` نیز نیازی ندارد: یک Token حدسی تنها یک جست‌وجو هزینه دارد و 2^256 حالت از آن‌ها وجود دارد.

> info **نکته** پشت یک Load Balancer یا Reverse Proxy، به نظر می‌رسد تمام Requestها از Proxy می‌آیند. `trust proxy` را همان‌طور که در بخش [Proxyها](/security/rate-limiting#proxyها) در Throttler توضیح داده شده است فعال کنید تا Tracker نشانی Clientها را ببیند.

#### نگهداری Sessionها و Tokenها در پایگاه‌داده

هر آنچه این پکیج ذخیره می‌کند تا این لحظه در حافظه بوده است: Sessionها، Refresh Tokenها، Authenticatorها و Recovery Codeها، و لینک‌ها و ورودهای در انتظار. با راه‌اندازی مجدد از بین می‌رود و یک Instance دوم از API آن را نمی‌بیند. خود پکیج مستقیماً با پایگاه‌دادهٔ شما ارتباط برقرار نمی‌کند. داده‌هایی را که ذخیره می‌کند در قالب شش Interface توصیف می‌کند، یعنی `SessionStore`، `RefreshTokenStore`، `MfaStore`، `MagicLinkStore`، `OidcStateStore` و `EmailTokenStore`، و برنامهٔ شما آن‌ها را با دسترسی به پایگاه‌داده‌ای که از قبل دارد پیاده‌سازی و سپس پیاده‌سازی را ثبت می‌کند.

این مرحله آن پیاده‌سازی را دو بار، برای دو ORM مورد استفاده در آموزش‌های این مجموعه نشان می‌دهد: نخست با Drizzle که مسیر این آموزش است، و سپس در بخش «با TypeORM» در انتهای این مرحله، همان Store برای برنامه‌ای که ORM آن TypeORM است. یکی از این دو را انتخاب کنید.

این Store از PostgreSQL با Drizzle و از طریق [`@nestjs/drizzle`](/data/drizzle) استفاده می‌کند و این مرحله فرض می‌کند برنامهٔ شما از قبل آن را دارد. `DrizzleModule` یک Pool از `pg` از روی URL پایگاه‌داده باز می‌کند و پایگاه‌دادهٔ Drizzle را ارائه می‌دهد و هنگام خاموش شدن برنامه، پس از آنکه پکیج کارهای در حال اجرای خود (برای نمونه یک لینک بازنشانی در حال ارسال) را به پایان رساند، Pool را می‌بندد. URL را به `.env` اضافه کنید و Module را در `AppModule` ثبت کنید:

```bash
DATABASE_URL=postgres://localhost:5432/store
```

```typescript
@@filename(src/app.module)
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
// ...
@Module({
  imports: [
    // The Drizzle database, on a pg pool the module closes when the application shuts down.
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL! }),
    }),
    // ...
  ],
})
export class AppModule {}
```

با جدول‌ها شروع کنید. این‌ها جدول‌های معمولی Drizzle در Schema برنامه، کنار جدول‌های خودتان هستند:

```typescript
@@filename(src/database/schema)
// The store's Drizzle tables. drizzle-kit generates the migrations from this file.
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

// Authentication state: what DrizzleAuthenticationStore (src/auth) keeps for @nestjs/authentication.
// Tokens, links and sessions are stored by their SHA-256; TOTP secrets arrive encrypted.

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    lastActiveAt: at('last_active_at').notNull(),
    mfa: text('mfa', { enum: ['pending', 'verified'] }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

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
    // A family is revoked when any of its tokens is: that covers a successor saved after the revocation.
    revoked: boolean('revoked').notNull().default(false),
    claims: jsonb('claims').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('refresh_tokens_family_id_idx').on(table.familyId),
    index('refresh_tokens_user_id_idx').on(table.userId),
    index('refresh_tokens_family_expires_at_idx').on(table.familyExpiresAt),
  ],
);

export const mfaAuthenticators = pgTable('mfa_authenticators', {
  userId: text('user_id').primaryKey(),
  secret: text('secret').notNull(),
  confirmed: boolean('confirmed').notNull(),
  pendingSecret: text('pending_secret'),
  lastUsedStep: integer('last_used_step'),
});

export const mfaRecoveryCodes = pgTable(
  'mfa_recovery_codes',
  {
    userId: text('user_id').notNull(),
    codeHash: text('code_hash').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.codeHash] })],
);

export const mfaFailures = pgTable(
  'mfa_failures',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: text('user_id').notNull(),
    failedAt: at('failed_at').notNull(),
  },
  (table) => [
    index('mfa_failures_user_id_failed_at_idx').on(table.userId, table.failedAt),
    index('mfa_failures_failed_at_idx').on(table.failedAt),
  ],
);

export const magicLinks = pgTable(
  'magic_links',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    redirectTo: text('redirect_to'),
  },
  (table) => [index('magic_links_expires_at_idx').on(table.expiresAt)],
);

export const oidcLogins = pgTable(
  'oidc_logins',
  {
    state: text('state').primaryKey(),
    provider: text('provider').notNull(),
    codeVerifier: text('code_verifier').notNull(),
    nonce: text('nonce'),
    redirectTo: text('redirect_to'),
    // Set for "connect your Google account" from a signed-in session.
    linkUserId: text('link_user_id'),
    linkSessionId: text('link_session_id'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('oidc_logins_expires_at_idx').on(table.expiresAt)],
);

export const emailTokens = pgTable(
  'email_tokens',
  {
    id: text('id').primaryKey(),
    purpose: text('purpose', { enum: ['password-reset', 'email-verification'] }).notNull(),
    userId: text('user_id').notNull(),
    email: text('email').notNull(),
    fingerprint: text('fingerprint'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    index('email_tokens_user_id_purpose_idx').on(table.userId, table.purpose),
    index('email_tokens_expires_at_idx').on(table.expiresAt),
  ],
);
```

- Sessionها، Tokenها و لینک‌ها به‌صورت SHA-256 Hash مقادیر موجود در Cookieها و ایمیل‌ها ذخیره می‌شوند، TOTP Secretها رمزنگاری‌شده با کلید شما می‌رسند (بخش [Two-Factor Authentication](/security/authentication#add-two-factor-authentication) را ببینید) و Recovery Codeها با scrypt Hash شده می‌رسند. هیچ چیزی در این جدول‌ها قابل بازپخش نیست.
- فیلد `revoked` به‌جای جدول Familyها روی هر Refresh Token قرار دارد: اگر حتی یکی از Tokenهای یک Family باطل شود، کل Family باطل محسوب می‌شود. این قاعده شامل Tokenهایی هم می‌شود که در اثر اجرای هم‌زمان عملیات تمدید و ابطال، پس از ابطال ذخیره شده‌اند.

Migration را از روی Schema تولید و اعمال کنید:

```bash
$ npx drizzle-kit generate --name=authentication
No config path provided, using default 'drizzle.config.ts'
Reading config file '/store/drizzle.config.ts'
8 tables
email_tokens 7 columns 2 indexes 0 fks
magic_links 5 columns 1 indexes 0 fks
mfa_authenticators 5 columns 0 indexes 0 fks
mfa_failures 3 columns 2 indexes 0 fks
mfa_recovery_codes 2 columns 0 indexes 0 fks
oidc_logins 9 columns 1 indexes 0 fks
refresh_tokens 9 columns 3 indexes 0 fks
sessions 7 columns 2 indexes 0 fks

[✓] Your SQL migration file ➜ drizzle/0000_authentication.sql 🚀
$ npx drizzle-kit migrate
No config path provided, using default 'drizzle.config.ts'
Reading config file '/store/drizzle.config.ts'
Using 'pg' driver for database querying
[✓] migrations applied successfully!
```

اکنون نوبت Store است. Store هم مانند سایر Providerهاست: پایگاه‌دادهٔ Drizzle را تزریق می‌کند، شش Interface را با Query Builder در Drizzle پیاده‌سازی می‌کند و از درون سازندهٔ خود در `AuthenticationStorage` مربوط به پکیج ثبت می‌شود:

```typescript
@@filename(src/auth/drizzle-authentication.store)
import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type MagicLinkRecord,
  type MagicLinkStore,
  type MfaStore,
  type OidcStateStore,
  type OidcTransaction,
  type RefreshTokenRecord,
  type RefreshTokenStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gt, inArray, isNull, lt, lte, or, sql, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  emailTokens,
  magicLinks,
  mfaAuthenticators,
  mfaFailures,
  mfaRecoveryCodes,
  oidcLogins,
  refreshTokens,
  sessions,
} from '../database/schema.js';

/**
 * Keeps sessions, refresh tokens, authenticators and pending links in
 * PostgreSQL, through Drizzle. Every method that decides whether something
 * works once is a single conditional statement, so the guarantees hold with
 * any number of API instances.
 */
@Injectable()
export class DrizzleAuthenticationStore
  implements SessionStore, RefreshTokenStore, MfaStore, MagicLinkStore, OidcStateStore, EmailTokenStore
{
  /** Pending links and logins kept per table: anyone can create them. */
  protected readonly maxPending: number = 100_000;

  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({
      sessions: this,
      refreshTokens: this,
      mfa: this,
      magicLinks: this,
      oidcStates: this,
      emailTokens: this,
    });
  }

  // Sessions

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db.select().from(sessions).where(eq(sessions.id, id));
    return row && withoutNulls(row);
  }

  async createSession(record: SessionRecord): Promise<void> {
    await this.db.insert(sessions).values(record);
    await this.db.delete(sessions).where(lte(sessions.expiresAt, record.createdAt));
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // Conditional: a session deleted by a sign-out stays deleted.
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  // Whether this call deleted it: of two rotations of a session, or a rotation and a sign-out, one wins.
  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db.delete(sessions).where(eq(sessions.id, id)).returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db.select().from(sessions).where(eq(sessions.userId, userId));
    return rows.map(withoutNulls);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }

  // Refresh tokens

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db.select().from(refreshTokens).where(eq(refreshTokens.id, id));
    if (!row) {
      return undefined;
    }
    const { revoked: _, ...token } = row;
    return withoutNulls(token);
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.db.insert(refreshTokens).values(record);
    // Locked in id order, like the revocations: otherwise revoking an expired family, which
    // this deletes, can deadlock with it.
    const expired = this.db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(lte(refreshTokens.familyExpiresAt, record.createdAt))
      .orderBy(refreshTokens.id)
      .for('update');
    await this.db.delete(refreshTokens).where(inArray(refreshTokens.id, expired));
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // Conditional: of two refreshes with the same token, one updates the row.
    const updated = await this.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt)))
      .returning({ id: refreshTokens.id });
    return updated.length === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revokeRefreshTokens(eq(refreshTokens.familyId, familyId));
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const revoked = await this.db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(and(eq(refreshTokens.familyId, familyId), eq(refreshTokens.revoked, true)))
      .limit(1);
    return revoked.length > 0;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.revokeRefreshTokens(eq(refreshTokens.userId, userId));
  }

  /**
   * Locks the rows in id order before updating them. Parallel refreshes of a reused token each
   * revoke the family, and two multi-row UPDATEs that lock the same rows in different orders
   * deadlock: the loser would answer with a 500 instead of a 401.
   */
  private async revokeRefreshTokens(rows: SQL): Promise<void> {
    const locked = this.db.select({ id: refreshTokens.id }).from(refreshTokens).where(rows).orderBy(refreshTokens.id).for('update');
    await this.db.update(refreshTokens).set({ revoked: true }).where(inArray(refreshTokens.id, locked));
  }

  // Authenticators, recovery codes and failed attempts

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const [row] = await this.db.select().from(mfaAuthenticators).where(eq(mfaAuthenticators.userId, userId));
    if (!row) {
      return undefined;
    }
    const { userId: _, ...totp } = row;
    return withoutNulls(totp);
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (!record) {
      await this.db.delete(mfaAuthenticators).where(eq(mfaAuthenticators.userId, userId));
      return;
    }
    const values = { secret: record.secret, confirmed: record.confirmed, pendingSecret: record.pendingSecret ?? null };
    await this.db
      .insert(mfaAuthenticators)
      .values({ userId, ...values, lastUsedStep: record.lastUsedStep })
      .onConflictDoUpdate({
        target: mfaAuthenticators.userId,
        // Never lower the claimed step: the record may have been read before a claim.
        set: { ...values, lastUsedStep: sql`greatest(${mfaAuthenticators.lastUsedStep}, excluded.last_used_step)` },
      });
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // Conditional: a code's time step is accepted once.
    const claimed = await this.db
      .update(mfaAuthenticators)
      .set({ lastUsedStep: step })
      .where(
        and(
          eq(mfaAuthenticators.userId, userId),
          or(isNull(mfaAuthenticators.lastUsedStep), lt(mfaAuthenticators.lastUsedStep, step)),
        ),
      )
      .returning({ userId: mfaAuthenticators.userId });
    return claimed.length === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
      if (hashes.length > 0) {
        await tx.insert(mfaRecoveryCodes).values([...new Set(hashes)].map((codeHash) => ({ userId, codeHash })));
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    // Conditional: of two requests with the same code, one deletes the row.
    const consumed = await this.db
      .delete(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.userId, userId), eq(mfaRecoveryCodes.codeHash, hash)))
      .returning({ userId: mfaRecoveryCodes.userId });
    return consumed.length === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.db.$count(mfaRecoveryCodes, eq(mfaRecoveryCodes.userId, userId));
  }

  async recordMfaFailure(userId: string, windowMs: number, now: number): Promise<number> {
    // Insert, then count, each committed on its own (no transaction): every attempt
    // counts itself and all those recorded before it.
    await this.db.insert(mfaFailures).values({ userId, failedAt: new Date(now) });
    const failures = await this.countMfaFailures(userId, windowMs, now);
    await this.db.delete(mfaFailures).where(lte(mfaFailures.failedAt, new Date(now - windowMs)));
    return failures;
  }

  countMfaFailures(userId: string, windowMs: number, now: number): Promise<number> {
    return this.db.$count(
      mfaFailures,
      and(eq(mfaFailures.userId, userId), gt(mfaFailures.failedAt, new Date(now - windowMs))),
    );
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.db.delete(mfaFailures).where(eq(mfaFailures.userId, userId));
  }

  // Magic links

  async saveMagicLink(record: MagicLinkRecord): Promise<void> {
    await this.db.insert(magicLinks).values(record);
    await this.trim(magicLinks, record.createdAt);
  }

  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    // DELETE … RETURNING: of two requests with the same link, one gets the row.
    const [row] = await this.db.delete(magicLinks).where(eq(magicLinks.id, id)).returning();
    return row && withoutNulls(row);
  }

  // Sign-ins with Google in progress

  async saveOidcState({ link, ...login }: OidcTransaction): Promise<void> {
    await this.db.insert(oidcLogins).values({ ...login, linkUserId: link?.userId, linkSessionId: link?.sessionId });
    await this.trim(oidcLogins, login.createdAt);
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const [row] = await this.db.delete(oidcLogins).where(eq(oidcLogins.state, state)).returning();
    if (!row) {
      return undefined;
    }
    const { linkUserId, linkSessionId, ...login } = withoutNulls(row);
    return linkUserId && linkSessionId ? { ...login, link: { userId: linkUserId, sessionId: linkSessionId } } : login;
  }

  // Password reset and email verification links

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.db.insert(emailTokens).values(record);
    await this.trim(emailTokens, record.createdAt);
  }

  async consumeEmailToken(id: string, purpose: EmailTokenPurpose): Promise<EmailTokenRecord | undefined> {
    const [row] = await this.db
      .delete(emailTokens)
      .where(and(eq(emailTokens.id, id), eq(emailTokens.purpose, purpose)))
      .returning();
    return row && withoutNulls(row);
  }

  async deleteUserEmailTokens(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.db.delete(emailTokens).where(and(eq(emailTokens.userId, userId), eq(emailTokens.purpose, purpose)));
  }

  /** Deletes what expired, and past `maxPending`, what expires first. */
  private async trim(table: typeof magicLinks | typeof oidcLogins | typeof emailTokens, now: Date) {
    await this.db.delete(table).where(lte(table.expiresAt, now));
    const [cutoff] = await this.db
      .select({ expiresAt: table.expiresAt })
      .from(table)
      .orderBy(desc(table.expiresAt))
      .limit(1)
      .offset(this.maxPending);
    if (cutoff) {
      await this.db.delete(table).where(lte(table.expiresAt, cutoff.expiresAt));
    }
  }
}

/** A row without its NULL columns: the package's records leave optional fields out. */
type WithoutNulls<T> = { [K in keyof T as null extends T[K] ? never : K]: T[K] } & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as WithoutNulls<T>;
}
```

آن را مانند Credential Providerها و Handlerها به Providerهای `AuthModule` اضافه کنید. ثبت در سازنده تمام چیزی است که نیاز است: Nest پیش از نخستین Request، هنگام راه‌اندازی، Provider را می‌سازد.

```typescript
@@filename(src/auth/auth.module)
import { DrizzleAuthenticationStore } from './drizzle-authentication.store.js';
// ...
providers: [
  // ...
  MagicLinkMailer,
  DrizzleAuthenticationStore,
],
```

در زمان راه‌اندازی، پس از زنجیرهٔ Providerها و Handlerها، Module محل نگهداری هر نوع وضعیت را در Log ثبت می‌کند:

```bash
LOG [AuthenticationModule] AuthenticationRegistry: providers SessionAuth, JwtAuth; handlers EmailVerificationMailer (emailVerification), PasswordResetMailer (passwordReset), MagicLinkMailer (magicLink), AccountLinker (oidc)
LOG [AuthenticationModule] AuthenticationStorage: DrizzleAuthenticationStore
```

- **یک Provider یا چند Provider.** `registerSource()` نام Interfaceها را می‌گیرد؛ بنابراین یک کلاس می‌تواند مانند اینجا هر شش مورد را پیاده‌سازی کند، یا چند کلاس آن‌ها را تقسیم کنند: یک `RedisSessionStore` که `sessions` را ثبت کند و این کلاس پنج مورد دیگر را ثبت کند. Store دوم برای همان نام هنگام راه‌اندازی با ذکر نام هر دو کلاس شکست می‌خورد.
- **برخی متد‌ها باید با یک دستور واحد پیاده‌سازی شوند.** هر عملیاتی که یک‌بارمصرف بودن چیزی را تضمین می‌کند باید در یک دستور شرطی واحد انجام شود. اجرای دو دستور جداگانه برای خواندن و سپس نوشتن مجاز نیست. `touchSession()` تنها یک Session موجود را به‌روزرسانی می‌کند تا یک Request در رقابت با خروج نتواند Session را بازگرداند. `deleteSession()` مشخص می‌کند آیا سطر را حذف کرده است یا نه؛ بنابراین اگر دو عملیات تغییر شناسهٔ یک Session یا یک عملیات تغییر شناسه و یک عملیات خروج هم‌زمان انجام شوند، دقیقاً یکی از آن‌ها موفق می‌شود. `markRefreshTokenUsed()`، `claimTotpStep()` و `consumeRecoveryCode()` تعداد سطرهای تغییریافته را می‌شمارند و هر یک از سه متد `consume` یک دستور `DELETE … RETURNING` اجرا می‌کند. `saveTotp()` گام زمانی بزرگ‌تر را با `greatest()` نگه می‌دارد که تنها جایی است که Store به‌صورت دستی SQL می‌نویسد. `recordMfaFailure()` ابتدا درج و سپس شمارش می‌کند، خارج از یک Transaction، تا در صورت انجام چندین تلاش موازی، همهٔ آن‌ها مقدار پایینی برای شمارنده نبینند. در Interfaceهای Store، مستندات هر متد در Doc Comment مشخص می‌کند که آن متد از چه قاعده‌ای پیروی می‌کند و جلوی چه نوع Race Condition را می‌گیرد.
- **ثبت فعالیت به شکل Best-Effort است.** اگر `touchSession()` شکست بخورد (یک Lock Timeout یا یک Replica فقط‌خواندنی)، Request و خروج‌ها همچنان موفق می‌شوند. Session حفظ می‌شود، `lastActiveAt` جابه‌جا نمی‌شود و Session در مهلت قبلی خود غیرفعال می‌شود مگر آنکه Request بعدی فعالیت را ثبت کند. هر شکست یک Event `session-touch-failed` منتشر می‌کند؛ Log هنگام شروع شکست‌ها یک هشدار ثبت می‌کند، در طول ادامهٔ آن‌ها چیزی نمی‌نویسد و در نخستین Touch موفق بعدی یک سطر با تعداد آن‌ها ثبت می‌کند.
- **جدول‌ها محدود باقی می‌مانند.** هر کسی می‌تواند Magic Link یا لینک بازنشانی درخواست کند؛ بنابراین هر ذخیره موارد منقضی‌شده و پس از عبور از 100,000 سطر در انتظار در یک جدول، مواردی را که زودتر منقضی می‌شوند حذف می‌کند. Sessionها و Refresh Token Familyهای منقضی‌شده با نوشته شدن موارد جدید حذف می‌شوند.
- **بازنشانی رمز عبور و تأیید ایمیل بدون تغییر به کار ادامه می‌دهند.** لینک‌های آن‌ها اکنون سطرهایی در `email_tokens` هستند و Mailerهایشان همچنان آن‌ها را از طریق `@nestjs/mail` ارسال می‌کنند.
- **در محیط Production ذخیره‌سازی در حافظه به‌صورت پیش‌فرض مجاز نیست.** با تنظیم `NODE_ENV` روی `production`، تا زمانی که Store مورد استفادهٔ یک قابلیت پیکربندی‌شده ثبت نشده باشد Module راه‌اندازی نمی‌شود و نام Interfaceهایی را که باید پیاده‌سازی شوند اعلام می‌کند. هر قابلیت تنها به Storeهای مورد استفادهٔ خود نیاز دارد: `MfaStore` تنها با `mfa` و `RefreshTokenStore` تنها با `accessToken` در حالی که Refresh Tokenها روشن باشند. بخش [قرارداد Store](/security/authentication#قرارداد-store) آن‌ها را فهرست می‌کند. هر Store که هیچ‌یک از قابلیت‌های پیکربندی‌شدهٔ شما از آن استفاده نمی‌کنند در نخستین تلاش برای خواندن داده‌ها خطا می‌دهد. با تنظیم `allowInMemoryStorage: true` در گزینه‌های Module همچنان می‌توانید از حافظه استفاده کنید. در این حالت با هر راه‌اندازی مجدد یا Deployment، همهٔ کاربران از حساب خود خارج می‌شوند و اطلاعات Authenticatorهای ثبت‌شده از بین می‌رود. این داده‌ها بین Instanceها به اشتراک گذاشته نمی‌شوند.

اگر اطلاعات کاربران در همان پایگاه‌داده ذخیره می‌شود، `getSession()` می‌تواند کاربر هر Session را در همان Query بخواند و به‌عنوان `extra` منتقل کند تا `validate()` در `SessionAuth` آن را دریافت کند: به این ترتیب، برای هر Request به‌جای دو بار، فقط یک بار داده‌ها خوانده می‌شوند. نوع آن را با کلید `sessionExtra` کنار `user` مشخص کنید (`users` و `toUser()` نمایندهٔ جدول خودتان و نگاشتی هستند که Hash رمز عبور را حذف می‌کند):

```typescript
@@filename(src/auth/auth-types)
import type { User } from '../users/user.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    sessionExtra: { user: User };
  }
}
```

```typescript
@@filename(src/auth/drizzle-authentication.store)
async getSession(id: string): Promise<SessionRecord | undefined> {
  // Joined fresh on every read. A session whose user is gone reads as unknown.
  const [row] = await this.db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id));
  return row && { ...withoutNulls(row.session), extra: { user: toUser(row.user) } };
}
```

```typescript
@@filename(src/auth/session-auth.provider)
validate(session: SessionRecord) {
  return session.extra?.user ?? null;
}
```

`extra` هرگز ذخیره نمی‌شود: `createSession()` هرگز آن را دریافت نمی‌کند، چرخش آن را حذف می‌کند و `listUserSessions()` نباید آن را تنظیم کند. همچنین در معرض نمایش قرار نمی‌گیرد: `@CurrentSession()`، `request.session` و `AuthenticationContext.session` Session را بدون آن حمل می‌کنند؛ بنابراین هر چیزی که Handlerها نیاز دارند در کاربری قرار می‌گیرد که `validate()` برمی‌گرداند. کاربر را به‌جای Join کردن، روی سطر Session تکرار نکنید: هنگام تغییر کاربر، آن نسخه کهنه می‌شود.

این پکیج قواعد خود را به‌صورت تست ارائه می‌دهد. `authenticationStoreContract()` از `@nestjs/authentication/testing` مجموعه‌ای از تست‌ها را برمی‌گرداند که با هر Test Runner کار می‌کنند. با تنظیم `concurrent: true`، تست‌های Race Condition هم اضافه می‌شوند. این تست‌ها تمدید موازی یک Token، استفادهٔ موازی از یک کد یا لینک، ارسال تعداد زیادی کد نادرست در مدت کوتاه، خروج هم‌زمان با یک Request، حذف موازی یک Session و تغییر شناسهٔ Session هم‌زمان با خروج یا تغییر دیگری در همان شناسه را بررسی می‌کنند. تست‌ها را هم روی PGlite و هم روی PostgreSQL اجرا کنید. در PostgreSQL فراخوانی‌ها واقعاً با هم رقابت می‌کنند:

```typescript
@@filename(test/drizzle-authentication.store.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { sql } from 'drizzle-orm';
import { drizzle as nodePostgres, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePostgres } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as pglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';
import { DrizzleAuthenticationStore } from '../src/auth/drizzle-authentication.store.js';
import { startPostgres } from './support/postgres.js';

type Database = NodePgDatabase;

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

/** The store with a cap of 3 pending entries per table, so the suite can check it. */
class CappedStore extends DrizzleAuthenticationStore {
  protected override readonly maxPending = 3;
}

/** The store on empty tables, registered nowhere: the suite builds its own registry. */
async function emptyStore(db: Database) {
  await db.execute(
    sql`TRUNCATE sessions, refresh_tokens, mfa_authenticators, mfa_recovery_codes, mfa_failures, magic_links, oidc_logins, email_tokens`,
  );
  const store = new CappedStore(db, new AuthenticationStorage());
  return { sessions: store, refreshTokens: store, mfa: store, magicLinks: store, oidcStates: store, emailTokens: store };
}

describe('DrizzleAuthenticationStore on PGlite', () => {
  const client = new PGlite();
  const db = pglite({ client }) as unknown as Database;
  beforeAll(() => migratePglite(pglite({ client }), { migrationsFolder }));
  afterAll(() => client.close());

  for (const c of authenticationStoreContract(() => emptyStore(db), { concurrent: true, maxPending: 3 })) {
    it(c.name, c.run);
  }
});

// PostgreSQL on a pool of connections: the concurrency cases race for real.
const { postgres, reason } = await startPostgres();

describe.skipIf(!postgres)(`DrizzleAuthenticationStore on PostgreSQL${reason ? ` (skipped: ${reason})` : ''}`, () => {
  let pool: Pool;
  let db: Database;
  beforeAll(async () => {
    pool = new Pool({ connectionString: await postgres!.createDatabase('authentication_tutorial_store'), max: 10 });
    db = nodePostgres({ client: pool });
    await migrateNodePostgres(db, { migrationsFolder });
  });
  afterAll(async () => {
    await pool?.end();
    postgres!.stop();
  });

  for (const c of authenticationStoreContract(() => emptyStore(db), { concurrent: true, maxPending: 3 })) {
    it(c.name, c.run);
  }
});
```

`CappedStore` سقف سطرهای در انتظار را پایین می‌آورد تا `maxPending: 3` بتواند آن را بررسی کند. `startPostgres()` یک ابزار کمکی تست است که یک پایگاه‌دادهٔ یک‌بارمصرف روی یک PostgreSQL Server می‌سازد یا بدون آن از موارد PostgreSQL می‌گذرد. هر Store پیاده‌سازی‌شده‌ای که یک سطر را بخواند و سپس آن را بازنویسی کند، سایر تست‌ها را با موفقیت می‌گذراند اما در این موارد شکست می‌خورد.

**با TypeORM.** همان Store برای برنامه‌ای که ORM آن TypeORM است، روی همان هشت جدول. Drizzle همچنان مسیر این آموزش باقی می‌ماند: این Store را به‌جای مورد بالا انتخاب کنید، نه کنار آن. جدول‌ها Entity هستند و هر ستون نوع خود را بیان می‌کند تا TypeORM CLI که آن‌ها را بدون Decorator Metadata بارگذاری می‌کند همان Schema برنامه را ببیند:

```typescript
@@filename(src/typeorm/authentication.entities)
import type { EmailTokenPurpose, MfaState } from '@nestjs/authentication';
import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

// The authentication tables, read and written by TypeOrmAuthenticationStore: the same
// tables as the Drizzle schema in src/database/schema.ts. Every column states its type, so
// the entities load the same with or without emitted decorator metadata (the TypeORM CLI
// runs them through tsx, which emits none). Tokens, links and sessions are stored by their
// SHA-256; TOTP secrets arrive encrypted.

/** What a `jsonb` column holds: a column typed `unknown` doesn't fit TypeORM's insert types. */
export type Json = object | string | number | boolean | null;

@Entity('sessions')
@Index('sessions_user_id_idx', ['userId'])
@Index('sessions_expires_at_idx', ['expiresAt'])
export class SessionEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', name: 'last_active_at' })
  lastActiveAt: Date;

  @Column({ type: 'text', nullable: true })
  mfa: MfaState | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, Json> | null;
}

@Entity('refresh_tokens')
@Index('refresh_tokens_family_id_idx', ['familyId'])
@Index('refresh_tokens_user_id_idx', ['userId'])
@Index('refresh_tokens_family_expires_at_idx', ['familyExpiresAt'])
export class RefreshTokenEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text', name: 'family_id' })
  familyId: string;

  @Column({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', name: 'family_expires_at' })
  familyExpiresAt: Date;

  @Column({ type: 'timestamptz', name: 'used_at', nullable: true })
  usedAt: Date | null;

  // A family is revoked when any of its tokens is: that covers a successor saved after the revocation.
  @Column({ type: 'boolean', default: false })
  revoked: boolean;

  @Column({ type: 'jsonb', nullable: true })
  claims: Record<string, Json> | null;
}

@Entity('mfa_authenticators')
export class MfaAuthenticatorEntity {
  @PrimaryColumn({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'text' })
  secret: string;

  @Column({ type: 'boolean' })
  confirmed: boolean;

  @Column({ type: 'text', name: 'pending_secret', nullable: true })
  pendingSecret: string | null;

  @Column({ type: 'integer', name: 'last_used_step', nullable: true })
  lastUsedStep: number | null;
}

@Entity('mfa_recovery_codes')
export class MfaRecoveryCodeEntity {
  @PrimaryColumn({ type: 'text', name: 'user_id' })
  userId: string;

  @PrimaryColumn({ type: 'text', name: 'code_hash' })
  codeHash: string;
}

@Entity('mfa_failures')
@Index('mfa_failures_user_id_failed_at_idx', ['userId', 'failedAt'])
@Index('mfa_failures_failed_at_idx', ['failedAt'])
export class MfaFailureEntity {
  @PrimaryGeneratedColumn('identity', { type: 'integer', generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'timestamptz', name: 'failed_at' })
  failedAt: Date;
}

@Entity('magic_links')
@Index('magic_links_expires_at_idx', ['expiresAt'])
export class MagicLinkEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @Column({ type: 'text', name: 'redirect_to', nullable: true })
  redirectTo: string | null;
}

@Entity('oidc_logins')
@Index('oidc_logins_expires_at_idx', ['expiresAt'])
export class OidcLoginEntity {
  @PrimaryColumn({ type: 'text' })
  state: string;

  @Column({ type: 'text' })
  provider: string;

  @Column({ type: 'text', name: 'code_verifier' })
  codeVerifier: string;

  @Column({ type: 'text', nullable: true })
  nonce: string | null;

  @Column({ type: 'text', name: 'redirect_to', nullable: true })
  redirectTo: string | null;

  // Set for "connect your Google account" from a signed-in session.
  @Column({ type: 'text', name: 'link_user_id', nullable: true })
  linkUserId: string | null;

  @Column({ type: 'text', name: 'link_session_id', nullable: true })
  linkSessionId: string | null;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;
}

@Entity('email_tokens')
@Index('email_tokens_user_id_purpose_idx', ['userId', 'purpose'])
@Index('email_tokens_expires_at_idx', ['expiresAt'])
export class EmailTokenEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text' })
  purpose: EmailTokenPurpose;

  @Column({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'text', nullable: true })
  fingerprint: string | null;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;
}
```

TypeORM CLI و `TypeOrmModule` یک مجموعه گزینهٔ مشترک در یک فایل Data Source دارند:

```typescript
@@filename(src/typeorm/data-source)
import { DataSource, type DataSourceOptions } from 'typeorm';
import {
  EmailTokenEntity,
  MagicLinkEntity,
  MfaAuthenticatorEntity,
  MfaFailureEntity,
  MfaRecoveryCodeEntity,
  OidcLoginEntity,
  RefreshTokenEntity,
  SessionEntity,
} from './authentication.entities.js';
import { Authentication1790235914534 } from './migrations/1790235914534-Authentication.js';

/** What the application's TypeOrmModule and the TypeORM CLI share. */
export const dataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [
    SessionEntity,
    RefreshTokenEntity,
    MfaAuthenticatorEntity,
    MfaRecoveryCodeEntity,
    MfaFailureEntity,
    MagicLinkEntity,
    OidcLoginEntity,
    EmailTokenEntity,
  ],
  migrations: [Authentication1790235914534],
} satisfies DataSourceOptions;

// The TypeORM CLI's data source: `migration:generate` compares the entities with this database.
export default new DataSource(dataSourceOptions);
```

Migration را از روی Entityها در برابر پایگاه‌داده‌ای که Migrationهای قبلی شما رویش اعمال شده تولید کنید، آن را اعمال کنید و بررسی کنید Entityها و پایگاه‌داده همخوانی دارند. CLI برای فایل Data Source به یک TypeScript Loader نیاز دارد؛ اینجا از `tsx` استفاده می‌شود:

```bash
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Authentication -d src/typeorm/data-source.ts --pretty
Migration /store/src/typeorm/migrations/1790235914534-Authentication.ts has been generated successfully.
$ npx tsx ./node_modules/typeorm/cli.js migration:run -d src/typeorm/data-source.ts
$ npx tsx ./node_modules/typeorm/cli.js migration:generate src/typeorm/migrations/Check -d src/typeorm/data-source.ts --check
No changes in database schema were found
```

Migration نوشته‌شده یعنی `1790235914534-Authentication.ts` شامل دستورهای `CREATE TABLE` و `CREATE INDEX` هشت جدول بالا است و `migrations` در Data Source آن را فهرست می‌کند. اکنون Store، تحت همان قواعد نسخهٔ Drizzle:

```typescript
@@filename(src/typeorm/typeorm-authentication.store)
import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type MagicLinkRecord,
  type MagicLinkStore,
  type MfaStore,
  type OidcStateStore,
  type OidcTransaction,
  type RefreshTokenRecord,
  type RefreshTokenStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';
import {
  DataSource,
  IsNull,
  LessThan,
  LessThanOrEqual,
  MoreThan,
  Or,
  type EntityTarget,
  type FindOptionsWhere,
  type ObjectLiteral,
} from 'typeorm';
import {
  EmailTokenEntity,
  MagicLinkEntity,
  MfaAuthenticatorEntity,
  MfaFailureEntity,
  MfaRecoveryCodeEntity,
  OidcLoginEntity,
  RefreshTokenEntity,
  SessionEntity,
  type Json,
} from './authentication.entities.js';

/**
 * Keeps sessions, refresh tokens, authenticators and pending links in
 * PostgreSQL, through TypeORM: the Drizzle store above, on the same
 * tables. Every method that decides whether something works once is a
 * single conditional statement, so the guarantees hold with any number of
 * API instances.
 */
@Injectable()
export class TypeOrmAuthenticationStore
  implements SessionStore, RefreshTokenStore, MfaStore, MagicLinkStore, OidcStateStore, EmailTokenStore
{
  /** Pending links and logins kept per table: anyone can create them. */
  protected readonly maxPending: number = 100_000;

  constructor(
    private readonly dataSource: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({
      sessions: this,
      refreshTokens: this,
      mfa: this,
      magicLinks: this,
      oidcStates: this,
      emailTokens: this,
    });
  }

  private get manager() {
    return this.dataSource.manager;
  }

  // Sessions

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.manager.findOneBy(SessionEntity, { id });
    return row ? withoutNulls(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // JSON-safe: the package stores what `session.metadata` returned, as JSON.
    const metadata = (record.metadata ?? null) as Record<string, Json> | null;
    await this.manager.insert(SessionEntity, { ...record, mfa: record.mfa ?? null, metadata });
    await this.manager.delete(SessionEntity, { expiresAt: LessThanOrEqual(record.createdAt) });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // Conditional: a session deleted by a sign-out stays deleted.
    await this.manager.update(SessionEntity, { id, lastActiveAt: LessThan(lastActiveAt) }, { lastActiveAt });
  }

  // Whether this call deleted it: of two rotations of a session, or a rotation and a sign-out, one wins.
  async deleteSession(id: string): Promise<boolean> {
    const { affected } = await this.manager.delete(SessionEntity, { id });
    return (affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.manager.findBy(SessionEntity, { userId });
    return rows.map(withoutNulls);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.manager.delete(SessionEntity, { userId });
  }

  // Refresh tokens

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.manager.findOneBy(RefreshTokenEntity, { id });
    if (!row) {
      return undefined;
    }
    const { revoked: _, ...token } = row;
    return withoutNulls(token);
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const claims = (record.claims ?? null) as Record<string, Json> | null;
    await this.manager.insert(RefreshTokenEntity, { ...record, usedAt: record.usedAt ?? null, claims });
    // Locked in id order, like the revocations: otherwise revoking an expired family, which
    // this deletes, can deadlock with it.
    const expired = this.manager
      .createQueryBuilder(RefreshTokenEntity, 'expired')
      .select('expired.id')
      .where('expired.familyExpiresAt <= :at', { at: record.createdAt })
      .orderBy('expired.id')
      .setLock('pessimistic_write');
    await this.manager
      .createQueryBuilder()
      .delete()
      .from(RefreshTokenEntity)
      .where(`id IN (${expired.getQuery()})`, expired.getParameters())
      .execute();
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // Conditional: of two refreshes with the same token, one updates the row.
    const { affected } = await this.manager.update(RefreshTokenEntity, { id, usedAt: IsNull() }, { usedAt: at });
    return affected === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revokeRefreshTokens('familyId', familyId);
  }

  isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return this.manager.existsBy(RefreshTokenEntity, { familyId, revoked: true });
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.revokeRefreshTokens('userId', userId);
  }

  /**
   * Locks the rows in id order before updating them. Parallel refreshes of a reused token each
   * revoke the family, and two multi-row UPDATEs that lock the same rows in different orders
   * deadlock: the loser would answer with a 500 instead of a 401.
   */
  private async revokeRefreshTokens(column: 'familyId' | 'userId', value: string): Promise<void> {
    const locked = this.manager
      .createQueryBuilder(RefreshTokenEntity, 'locked')
      .select('locked.id')
      .where(`locked.${column} = :value`, { value })
      .orderBy('locked.id')
      .setLock('pessimistic_write');
    await this.manager
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ revoked: true })
      .where(`id IN (${locked.getQuery()})`, locked.getParameters())
      .execute();
  }

  // Authenticators, recovery codes and failed attempts

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const row = await this.manager.findOneBy(MfaAuthenticatorEntity, { userId });
    if (!row) {
      return undefined;
    }
    const { userId: _, ...totp } = row;
    return withoutNulls(totp);
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (!record) {
      await this.manager.delete(MfaAuthenticatorEntity, { userId });
      return;
    }
    // An upsert that never lowers the claimed step: the record may have been read before a
    // claim. GREATEST() over the conflicting row is beyond the upsert API, so this one is SQL.
    await this.manager.query(
      `INSERT INTO mfa_authenticators (user_id, secret, confirmed, pending_secret, last_used_step)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         secret = EXCLUDED.secret,
         confirmed = EXCLUDED.confirmed,
         pending_secret = EXCLUDED.pending_secret,
         last_used_step = GREATEST(mfa_authenticators.last_used_step, EXCLUDED.last_used_step)`,
      [userId, record.secret, record.confirmed, record.pendingSecret ?? null, record.lastUsedStep ?? null],
    );
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // Conditional: a code's time step is accepted once.
    const { affected } = await this.manager.update(
      MfaAuthenticatorEntity,
      { userId, lastUsedStep: Or(IsNull(), LessThan(step)) },
      { lastUsedStep: step },
    );
    return affected === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(MfaRecoveryCodeEntity, { userId });
      if (hashes.length > 0) {
        await manager.insert(MfaRecoveryCodeEntity, [...new Set(hashes)].map((codeHash) => ({ userId, codeHash })));
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    // Conditional: of two requests with the same code, one deletes the row.
    const { affected } = await this.manager.delete(MfaRecoveryCodeEntity, { userId, codeHash: hash });
    return affected === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.manager.countBy(MfaRecoveryCodeEntity, { userId });
  }

  async recordMfaFailure(userId: string, windowMs: number, now: number): Promise<number> {
    // Insert, then count, each committed on its own (no transaction): every attempt
    // counts itself and all those recorded before it.
    await this.manager.insert(MfaFailureEntity, { userId, failedAt: new Date(now) });
    const failures = await this.countMfaFailures(userId, windowMs, now);
    await this.manager.delete(MfaFailureEntity, { failedAt: LessThanOrEqual(new Date(now - windowMs)) });
    return failures;
  }

  countMfaFailures(userId: string, windowMs: number, now: number): Promise<number> {
    return this.manager.countBy(MfaFailureEntity, { userId, failedAt: MoreThan(new Date(now - windowMs)) });
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.manager.delete(MfaFailureEntity, { userId });
  }

  // Magic links

  async saveMagicLink(record: MagicLinkRecord): Promise<void> {
    await this.manager.insert(MagicLinkEntity, { ...record, redirectTo: record.redirectTo ?? null });
    await this.trim(MagicLinkEntity, record.createdAt);
  }

  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    // DELETE … RETURNING: of two requests with the same link, one gets the row.
    const [row] = await this.deleteReturning(MagicLinkEntity, { id });
    return row && withoutNulls(row);
  }

  // Sign-ins with Google in progress

  async saveOidcState({ link, ...login }: OidcTransaction): Promise<void> {
    await this.manager.insert(OidcLoginEntity, {
      ...login,
      nonce: login.nonce ?? null,
      redirectTo: login.redirectTo ?? null,
      linkUserId: link?.userId ?? null,
      linkSessionId: link?.sessionId ?? null,
    });
    await this.trim(OidcLoginEntity, login.createdAt);
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const [row] = await this.deleteReturning(OidcLoginEntity, { state });
    if (!row) {
      return undefined;
    }
    const { linkUserId, linkSessionId, ...login } = withoutNulls(row);
    return linkUserId && linkSessionId ? { ...login, link: { userId: linkUserId, sessionId: linkSessionId } } : login;
  }

  // Password reset and email verification links

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.manager.insert(EmailTokenEntity, { ...record, fingerprint: record.fingerprint ?? null });
    await this.trim(EmailTokenEntity, record.createdAt);
  }

  async consumeEmailToken(id: string, purpose: EmailTokenPurpose): Promise<EmailTokenRecord | undefined> {
    const [row] = await this.deleteReturning(EmailTokenEntity, { id, purpose });
    return row && withoutNulls(row);
  }

  async deleteUserEmailTokens(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.manager.delete(EmailTokenEntity, { userId, purpose });
  }

  /** `DELETE … RETURNING *`, as rows of the entity: the query builder returns raw column names. */
  private async deleteReturning<T extends ObjectLiteral>(entity: EntityTarget<T>, where: FindOptionsWhere<T>): Promise<T[]> {
    const { raw } = await this.manager.createQueryBuilder().delete().from(entity).where(where).returning('*').execute();
    const columns = this.dataSource.getMetadata(entity).columns;
    return (raw as Record<string, unknown>[]).map(
      (row) => Object.fromEntries(columns.map((column) => [column.propertyName, row[column.databaseName]])) as T,
    );
  }

  /** Deletes what expired, and past `maxPending`, what expires first. */
  private async trim<T extends { expiresAt: Date }>(entity: EntityTarget<T>, now: Date) {
    await this.manager.delete(entity, { expiresAt: LessThanOrEqual(now) } as FindOptionsWhere<T>);
    const [cutoff] = await this.manager.find(entity, {
      select: { expiresAt: true } as never,
      order: { expiresAt: 'DESC' } as never,
      skip: this.maxPending,
      take: 1,
    });
    if (cutoff) {
      await this.manager.delete(entity, { expiresAt: LessThanOrEqual(cutoff.expiresAt) } as FindOptionsWhere<T>);
    }
  }
}

/** A row without its NULL columns: the package's records leave optional fields out. */
type WithoutNulls<T> = { [K in keyof T as null extends T[K] ? never : K]: T[K] } & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as WithoutNulls<T>;
}
```

- **به‌روزرسانی‌ها و حذف‌های شرطی** شرط را در معیار `update()` و `delete()` با `LessThan()`، `IsNull()` و `Or()` قرار می‌دهند و `affected` را می‌خوانند. هرگز از `save()` استفاده نکنید: این متد Sessionی را که هنگام خروج کاربر به‌تازگی حذف شده است دوباره ذخیره می‌کند.
- **`saveTotp()`** گام زمانی بزرگ‌تر را با `GREATEST()` روی سطر متعارض نگه می‌دارد که Upsert API نمی‌تواند آن را بیان کند؛ بنابراین تنها دستوری است که به‌صورت SQL و از طریق `manager.query()` نوشته می‌شود.
- **متد‌های `consume`** همان Delete Query Builder با `returning('*')` هستند. این دستور سطرهای خام را با نام ستون‌های پایگاه‌داده برمی‌گرداند؛ بنابراین `deleteReturning()` آن‌ها را از طریق Entity Metadata دوباره به ویژگی‌های Entity نگاشت می‌کند.
- **`recordMfaFailure()`** دو دستور روی `dataSource.manager` است که هر یک به‌طور مستقل Commit می‌شوند، و `saveRecoveryCodes()` تنها متد درون `dataSource.transaction()` است.
- **از آن استفاده کنید** به‌جای Store مربوط به Drizzle: در `AppModule` به‌جای `DrizzleModule` از `TypeOrmModule.forRoot(dataSourceOptions)` و در Providerهای `AuthModule` به‌جای `DrizzleAuthenticationStore` از `TypeOrmAuthenticationStore` استفاده کنید. این کلاس `DataSource` ارائه‌شده توسط `TypeOrmModule` را تزریق می‌کند.

مجموعهٔ تست قرارداد بدون تغییر روی آن اجرا می‌شود. TypeORM از طریق `pg` متصل می‌شود؛ بنابراین مجموعه به یک PostgreSQL Server نیاز دارد و بدون آن از اجرای آن صرف‌نظر می‌شود. دو مورد دیگر بررسی می‌کنند که Entityها و Migration همخوانی دارند (همان چیزی که `migration:generate --check` بررسی می‌کند) و اینکه Store هنگام ارائه در یک Module برای هر شش قرارداد ثبت می‌شود:

```typescript
@@filename(test/typeorm-authentication.store.e2e-spec)
/**
 * TypeOrmAuthenticationStore against the package's contract suite
 * (`@nestjs/authentication/testing`), on PostgreSQL (the server in
 * SQL_TEST_PG_URL, else a throwaway local cluster; see test/support/postgres.ts),
 * with the migration the TypeORM CLI generated. A pool, so the concurrency
 * cases race for real. Skipped, with the reason, without a server.
 */
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthenticationModule, AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../src/typeorm/data-source.js';
import { TypeOrmAuthenticationStore } from '../src/typeorm/typeorm-authentication.store.js';
import { startPostgres } from './support/postgres.js';

/** The store with a cap of 3 pending entries per table, so the suite can check it. */
class CappedStore extends TypeOrmAuthenticationStore {
  protected override readonly maxPending = 3;
}

const { postgres, reason } = await startPostgres();

describe.skipIf(!postgres)(`TypeOrmAuthenticationStore on PostgreSQL${reason ? ` (skipped: ${reason})` : ''}`, () => {
  let dataSource: DataSource;
  let url: string;

  beforeAll(async () => {
    url = await postgres!.createDatabase('authentication_tutorial_typeorm_store');
    dataSource = await new DataSource({ ...dataSourceOptions, url, poolSize: 10 }).initialize();
    await dataSource.runMigrations();
  });
  afterAll(async () => {
    await dataSource?.destroy();
    postgres!.stop();
  });

  /** The store on empty tables, registered nowhere: the suite builds its own registry. */
  async function emptyStore() {
    await dataSource.query(
      'TRUNCATE sessions, refresh_tokens, mfa_authenticators, mfa_recovery_codes, mfa_failures, magic_links, oidc_logins, email_tokens',
    );
    const store = new CappedStore(dataSource, new AuthenticationStorage());
    return { sessions: store, refreshTokens: store, mfa: store, magicLinks: store, oidcStates: store, emailTokens: store };
  }

  for (const c of authenticationStoreContract(emptyStore, { concurrent: true, maxPending: 3 })) {
    it(c.name, c.run);
  }

  it('has a migration that matches the entities (what `migration:generate --check` checks)', async () => {
    const { upQueries } = await dataSource.driver.createSchemaBuilder().log();
    expect(upQueries.map((query) => query.query)).toEqual([]);
  });

  it('registers itself for every contract when provided in a module', async () => {
    const log = vi.spyOn(Logger.prototype, 'log');
    const app = await Test.createTestingModule({
      imports: [TypeOrmModule.forRoot({ ...dataSourceOptions, url }), AuthenticationModule.forRoot()],
      providers: [TypeOrmAuthenticationStore],
    }).compile();
    await app.init();
    const storage = app.get(AuthenticationStorage);
    const store = app.get(TypeOrmAuthenticationStore);
    expect([storage.sessions, storage.refreshTokens, storage.mfa, storage.magicLinks, storage.oidcStates, storage.emailTokens]).toEqual(
      Array(6).fill(store),
    );
    expect(log).toHaveBeenCalledWith('AuthenticationStorage: TypeOrmAuthenticationStore');
    log.mockRestore();
    await app.close();
  });
});
```

> info **نکته** از Prisma استفاده می‌کنید؟ بخش [قرارداد Store](/security/authentication#قرارداد-store) در ادامهٔ آموزش فهرست می‌کند که هر قرارداد چه چیزی را باید تضمین کند و Prisma چگونه متد‌های Atomic را بیان می‌کند. Store خود را در برابر همان موارد تست کنید.

#### صدور API Key برای شرکای تجاری

پناهگاه‌های گربه و فروشگاه‌های حیوانات خانگی از طریق سیستم‌های انبارداری خود به‌صورت عمده خرید می‌کنند و برخی مشتریان با یک Script دوباره سفارش می‌دهند. یک Script نمی‌تواند فرم ورود پر کند و یک Refresh Token چرخشی که با هر بار استفاده تغییر می‌کند گزینهٔ مناسبی برای یک Job شبانه نیست. در عوض به آن‌ها API Key بدهید: Secretهای بلندمدتی که مشتری در برنامهٔ وب می‌سازد و هرگاه دیگر نیازی نبود ابطال می‌کند. Script کلید خود را به‌عنوان Bearer Token ارسال می‌کند و در نقش مشتری سازندهٔ آن عمل می‌کند.

این پکیج کلیدها را بررسی می‌کند و پایگاه‌دادهٔ شما آن‌ها را نگه می‌دارد. یک جدول به Schema اضافه کنید:

```typescript
@@filename(src/database/schema)
// API keys (src/auth/api-key-auth.provider.ts): the SHA-256 of each key, never the key.
export const apiKeys = pgTable(
  'api_keys',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    hash: text('hash').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('api_keys_user_id_idx').on(table.userId)],
);
```

Migration آن را تولید و اعمال کنید (خروجی خلاصه شده است):

```bash
$ npx drizzle-kit generate --name=api_keys
...
9 tables
api_keys 5 columns 1 indexes 0 fks
...
[✓] Your SQL migration file ➜ drizzle/0001_api_keys.sql 🚀
$ npx drizzle-kit migrate
...
[✓] migrations applied successfully!
```

سومین Credential Provider از `ApiKeyProvider` ارث‌بری می‌کند و یک کار انجام می‌دهد: کلید را بر اساس شناسه‌اش پیدا می‌کند.

```typescript
@@filename(src/auth/api-key-auth.provider)
import { Injectable } from '@nestjs/common';
import { ApiKeyProvider, AuthenticationRegistry } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { apiKeys } from '../database/schema.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class ApiKeyAuth extends ApiKeyProvider<User> {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    // Keys look like cat_<id>_<secret>. The prefix tells secret scanners what they found.
    super({ prefix: 'cat', realm: 'store' });
    // Third in the chain, after SessionAuth and JwtAuth.
    registry.registerProvider(this, { order: 2 });
  }

  // Called with the id part of a key; the provider then checks the hash and the expiry.
  // Returning null (no such key, or its owner was deleted) rejects the key.
  async findKey(id: string) {
    const [key] = await this.db.select().from(apiKeys).where(eq(apiKeys.id, id));
    const user = key && (await this.usersRepository.findById(key.userId));
    return user ? { hash: key.hash, user, expiresAt: key.expiresAt } : null;
  }
}
```

قالب هر کلید `cat_<id>_<secret>` است: پیشوند، یک شناسهٔ عمومی شامل 16 نویسهٔ هگزادسیمال و یک Secret تصادفی 256 بیتی. `findKey()` شناسه را جست‌وجو می‌کند و بقیهٔ کار را Provider انجام می‌دهد. این Provider مقدار SHA-256 کل کلید را با `hash` ذخیره‌شده در زمان ثابت مقایسه می‌کند و حتی اگر شناسه وجود نداشته باشد، همان مقدار محاسبه را انجام می‌دهد. از `expiresAt` به بعد، Provider کلید را رد می‌کند. استفاده از یک تابع Hash کند مانند scrypt که برای رمزهای عبور به کار می‌رود، در اینجا مزیتی ندارد و هر Request را کند می‌کند، زیرا هیچ‌کس نمی‌تواند 256 بیت تصادفی را حدس بزند. کلید نادرست، منقضی‌شده یا ابطال‌شده مانند یک Access Token نامعتبر، کد 401 با `error="invalid_token"` می‌گیرد.

`JwtAuth` همان Header `Authorization` را می‌خواند. یک JWT همیشه دو نقطه دارد و یک کلید هیچ نقطه‌ای ندارد؛ بنابراین `JwtAuth` کلیدها را به `ApiKeyAuth` واگذار می‌کند، صرف‌نظر از اینکه کدام‌یک زودتر اجرا شود. Request بدون Credentials همچنان یک Challenge واحد (`Bearer realm="store"`) می‌گیرد، زیرا هر دو Provider از یک Realm استفاده می‌کنند.

اکنون Endpointهایی که کلیدها را می‌سازند، فهرست و ابطال می‌کنند:

```typescript
@@filename(src/auth/api-keys.controller)
import { Controller, Delete, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { apiKeys } from '../database/schema.js';
import { ApiKeyAuth } from './api-key-auth.provider.js';
import { SessionAuth } from './session-auth.provider.js';

const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

// Managed from the web app, signed in with a session: a key can't create or revoke keys.
@Authenticate({ providers: [SessionAuth] })
@Controller('auth/api-keys')
export class ApiKeysController {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly apiKeyAuth: ApiKeyAuth,
  ) {}

  // The only response that contains the key: the table keeps its hash.
  @Post()
  async create(@CurrentUser('id') userId: string) {
    const { key, id, hash } = this.apiKeyAuth.generate();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + ONE_YEAR);
    await this.db.insert(apiKeys).values({ id, userId, hash, createdAt, expiresAt });
    return { id, key, createdAt, expiresAt };
  }

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.db
      .select({ id: apiKeys.id, createdAt: apiKeys.createdAt, expiresAt: apiKeys.expiresAt })
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId));
  }

  // Revoked from the next request on. Another customer's key is a 404.
  @Delete(':id')
  @HttpCode(204)
  async revoke(@CurrentUser('id') userId: string, @Param('id') id: string) {
    const revoked = await this.db
      .delete(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)))
      .returning();
    if (revoked.length === 0) {
      throw new NotFoundException();
    }
  }
}
```

- `generate()` کلید، شناسه و Hash آن را برمی‌گرداند. جدول تنها شناسه و Hash را ذخیره می‌کند؛ بنابراین `create` تنها زمانی است که کسی کلید را می‌بیند. مشتری‌ای که کلیدی را گم کند آن را ابطال و کلید دیگری ایجاد می‌کند.
- Controller تنها `SessionAuth` را می‌پذیرد تا کلیدها از طریق برنامهٔ وب مدیریت شوند. با تنظیم `providers`، Credentials هر Provider دیگری به‌عنوان نداشتن Credential محسوب می‌شود: یک کلید نشت‌کرده نمی‌تواند کلیدهای بیشتری بسازد یا کلیدهای مالکش را ابطال کند.
- کلیدها پس از یک سال منقضی می‌شوند تا یک کلید فراموش‌شده برای همیشه کار نکند. حذف سطر کلید آن را از Request بعدی به بعد ابطال می‌کند.

هر دو را در `AuthModule` ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
import { ApiKeyAuth } from './api-key-auth.provider.js';
import { ApiKeysController } from './api-keys.controller.js';
// ...
controllers: [
  // ...
  SessionsController,
  ApiKeysController,
],
providers: [
  // ...
  DrizzleAuthenticationStore,
  ApiKeyAuth,
],
```

یک کلید مالک خود را در تمام Routeهایی که Providerهای خود را نام نبرده‌اند، از جمله `POST /orders`، وارد می‌کند. این کلید هرگز به‌عنوان عامل دوم محسوب نمی‌شود: `PATCH /me/email` مانند Sessionی که هنوز با کد تأیید نشده است، به آن با `mfa_required` پاسخ می‌دهد. برای اینکه یک Route فقط کلیدها را بپذیرد یا اصلاً کلیدی نپذیرد، Providerهای مجاز Route را در `@Authenticate()` فهرست کنید. در یک Handler، `@CurrentSession()` مقدار `keyId` کلید را با `method` برابر `api-key` نگه می‌دارد تا یک Audit Log بتواند ثبت کند کدام کلید سفارشی را ثبت کرده است. کلیدهایی که تنها اجازهٔ خواندن یا تنها اجازهٔ ثبت سفارش دارند بحث مجوزها هستند که [`@nestjs/authorization`](/security/authorization) برای آن ساخته شده است.

**با TypeORM.** جدول یک Entity کنار Entityهای Store است:

```typescript
@@filename(src/typeorm/api-key.entity)
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

// The api_keys table of src/database/schema.ts, for an application on TypeORM.
@Entity('api_keys')
@Index('api_keys_user_id_idx', ['userId'])
export class ApiKeyEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text', name: 'user_id' })
  userId: string;

  @Column({ type: 'text' })
  hash: string;

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;
}
```

آن را در `entities` مربوط به Data Source و Migration آن را که مشابه جدول‌های Store تولید شده در `migrations` فهرست کنید. `findKey()` سطر را از طریق Repository مربوط به Entity با `findOneBy()` می‌خواند و Controller آن را با `insert()` و `delete()` می‌نویسد.

#### آزمودن

[Migrationها](/security/authentication#keep-sessions-and-tokens-in-your-database) را اعمال کنید و برنامه را با فایل `.env` بخش‌های قبلی اجرا کنید:

```bash
$ npm run start:dev -- --env-file .env
```

در یک Terminal دیگر ثبت‌نام کنید. Flag `-c` مقدار Session Cookie را در یک فایل ذخیره می‌کند و `-b` آن را با Requestهای بعدی ارسال می‌کند. `--json` (curl 7.82 یا بالاتر) یک `POST` با JSON Body ارسال می‌کند. Headerهای Response در اینجا و ادامه خلاصه شده‌اند:

```bash
$ curl -i localhost:3000/auth/sign-up -c ada.txt --json '{"email":"ada@example.com","password":"correct horse battery"}'
HTTP/1.1 201 Created
Set-Cookie: __Host-sid=q0L7c...; Max-Age=1209600; Path=/; HttpOnly; Secure; SameSite=Lax
{"id":"7b5d3c2e-...","email":"ada@example.com","emailVerified":false,"roles":["customer"]}
```

اکنون Session و لینک تأیید در انتظار سطرهایی در PostgreSQL هستند. شناسهٔ Session همان SHA-256 Hash مربوط به Cookie است و Token لینک اصلاً ذخیره نشده است:

```bash
$ psql "$DATABASE_URL" -c "SELECT user_id, mfa, metadata FROM sessions" -c "SELECT purpose, email FROM email_tokens"
               user_id                | mfa |          metadata
--------------------------------------+-----+-----------------------------
 7b5d3c2e-...                         |     | {"userAgent": "curl/8.7.1"}
(1 row)

      purpose       |      email
--------------------+-----------------
 email-verification | ada@example.com
(1 row)
```

ایمیل تأیید در Log برنامه ظاهر می‌شود (`LogMailTransport` متن هر ایمیل را چاپ می‌کند):

```bash
LOG [LogMailTransport] "Confirm your email address" to ada@example.com
DEBUG [LogMailTransport] Confirm the email address of your store account:

Confirm my address (http://localhost:3000/verify-email?token=Vb3x...)

If you didn't create an account, ignore this email.
```

Cookie، Ada را وارد می‌کند اما نشانی او تأیید نشده است؛ بنابراین هنوز نمی‌تواند سفارش ثبت کند. Token را همان‌طور که صفحهٔ تأیید انجام می‌دهد برگردانید تا سفارش ثبت شود. بدون Cookie، API پاسخ 401 می‌دهد:

```bash
$ curl localhost:3000/me -b ada.txt
{"id":"7b5d3c2e-...","email":"ada@example.com","emailVerified":false,"roles":["customer"]}

$ curl localhost:3000/orders -b ada.txt --json '{"items":[{"productId":"salmon-kibble-2kg","quantity":1}]}'
{"message":"Email address not verified","error":"email_unverified","statusCode":403,"errorCode":"email_unverified"}

$ curl localhost:3000/auth/email/verify --json '{"token":"Vb3x..."}'
{"email":"ada@example.com","emailVerified":true}

$ curl localhost:3000/orders -b ada.txt --json '{"items":[{"productId":"salmon-kibble-2kg","quantity":1}]}'
{"id":"f3a1...","userId":"7b5d3c2e-...","items":[{"productId":"salmon-kibble-2kg","quantity":1}],"total":2499,"status":"pending"}

$ curl -i localhost:3000/orders
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="store"
{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}
```

به‌عنوان اپلیکیشن موبایل وارد شوید و از Access Token استفاده کنید. دستورهای زیر از [jq](https://jqlang.org/) برای استخراج Tokenها استفاده می‌کنند:

```bash
$ TOKENS=$(curl -s localhost:3000/auth/token --json '{"email":"ada@example.com","password":"correct horse battery"}')
$ echo $TOKENS
{"accessToken":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...","refreshToken":"Qm4x...","expiresIn":900}
$ ACCESS=$(echo $TOKENS | jq -r .accessToken) REFRESH=$(echo $TOKENS | jq -r .refreshToken)

$ curl localhost:3000/orders -H "Authorization: Bearer $ACCESS"
[{"id":"f3a1...","userId":"7b5d3c2e-...","items":[{"productId":"salmon-kibble-2kg","quantity":1}],"total":2499,"status":"pending"}]
```

یک Refresh Token تنها یک بار کار می‌کند. تلاش دوم با همان Token به‌عنوان سرقت تلقی می‌شود و کل Family را ابطال می‌کند:

```bash
$ curl localhost:3000/auth/token/refresh --json "{\"refreshToken\":\"$REFRESH\"}"
{"accessToken":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...","refreshToken":"n8Vb...","expiresIn":900}

$ curl localhost:3000/auth/token/refresh --json "{\"refreshToken\":\"$REFRESH\"}"
{"message":"Refresh token reused","error":"Unauthorized","statusCode":401}
```

Two-Factor Authentication را روشن کنید. Secret را به یک اپلیکیشن Authenticator اضافه کنید و با کدی که نمایش می‌دهد تأیید کنید. کد اثبات می‌کند این مرورگر Authenticator را دارد؛ بنابراین Session از این پس زیر یک Cookie جدید تأییدشده است (`-c` آن را ذخیره می‌کند):

```bash
$ curl -X POST localhost:3000/auth/mfa/enroll -b ada.txt
{"secret":"MZXW6YTBOI3DGNJS...","uri":"otpauth://totp/example.com:ada%40example.com?secret=MZXW6YTBOI3DGNJS...&issuer=example.com&algorithm=SHA1&digits=6&period=30"}

$ curl -i localhost:3000/auth/mfa/confirm -b ada.txt -c ada.txt --json '{"code":"492039"}'
HTTP/1.1 200 OK
Set-Cookie: __Host-sid=Kp4w...; Max-Age=1209571; Path=/; HttpOnly; Secure; SameSite=Lax
{"recoveryCodes":["7KQ2M-XR4PB","HT9WC-3MDNA","..."]}
```

> info **نکته** در صورت نصب بودن [oath-toolkit](https://www.nongnu.org/oath-toolkit/)، اگر Secret را بعد از `oathtool --totp -b` وارد کنید، کد فعلی در Terminal چاپ می‌شود.

دوباره وارد شوید. Session جدید تا زمانی که عامل دوم را بگذراند در انتظار است و تأیید کردن آن Cookie را جایگزین می‌کند:

```bash
$ curl localhost:3000/auth/sign-in -b ada.txt -c ada.txt --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"mfaRequired":true}

$ curl localhost:3000/me -b ada.txt
{"message":"Second factor required","error":"mfa_required","statusCode":401,"errorCode":"mfa_required"}

$ curl localhost:3000/auth/mfa/verify -b ada.txt -c ada.txt --json '{"code":"815224"}'
{"mfa":"verified"}

$ curl -X PATCH localhost:3000/me/email -b ada.txt --json '{"email":"ada.lovelace@example.com"}'
{"id":"7b5d3c2e-...","email":"ada.lovelace@example.com","emailVerified":false,"roles":["customer"]}
```

نشانی جدید تأییدنشده است و یک ایمیل تأیید به آن ارسال می‌شود:

```bash
LOG [LogMailTransport] "Confirm your email address" to ada.lovelace@example.com
```

از اپلیکیشن موبایل نیز کد خواسته می‌شود:

```bash
$ curl localhost:3000/auth/token --json '{"email":"ada.lovelace@example.com","password":"correct horse battery"}'
{"message":"Second factor required","error":"mfa_required","statusCode":401,"errorCode":"mfa_required"}
```

یک ورود با Google آغاز کنید. curl هدایت را نشان می‌دهد؛ همان URL را در مرورگر باز کنید تا تکمیل شود و در حالت واردشده به `/orders` هدایت می‌شوید:

```bash
$ curl -i 'localhost:3000/auth/oidc/google/login?redirectTo=/orders'
HTTP/1.1 302 Found
Set-Cookie: __Host-oidc_tx=Zq8...; Max-Age=600; Path=/; HttpOnly; Secure; SameSite=Lax
Location: https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=...&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Foidc%2Fgoogle%2Fcallback&scope=openid+email+profile&state=pW4c...&code_challenge=...&code_challenge_method=S256&nonce=...
```

برای یک مشتری جدید به نام Grace یک Magic Link درخواست کنید. لینک تنها در مرورگر درخواست‌کننده کار می‌کند؛ بنابراین Cookie تنظیم‌شده در Response را نگه دارید. ایمیل در Log برنامه ظاهر می‌شود:

```bash
$ curl -i localhost:3000/auth/magic-link -c grace.txt --json '{"email":"grace@example.com"}'
HTTP/1.1 202 Accepted
Set-Cookie: __Host-magic_link_tx=Vn3p...; Max-Age=900; Path=/; HttpOnly; Secure; SameSite=Lax
```

```bash
LOG [LogMailTransport] "Your sign-in link" to grace@example.com
DEBUG [LogMailTransport] Sign in to the store (http://localhost:3000/sign-in/magic?token=Hq2x...)

The link works once, for 15 minutes. If you didn't ask for it, ignore this email.
```

Token را همان‌طور که صفحه انجام می‌دهد همراه آن Cookie برگردانید. Grace یک حساب با نشانی تأییدشده و یک Session دریافت می‌کند:

```bash
$ curl localhost:3000/auth/magic-link/consume -b grace.txt -c grace.txt --json '{"token":"Hq2x..."}'
{"redirectTo":"/","mfaRequired":false}

$ curl localhost:3000/me -b grace.txt
{"id":"c41e9a07-...","email":"grace@example.com","emailVerified":true,"roles":["customer"]}
```

Grace یک پناهگاه گربه اداره می‌کند که سیستم انبارداری آن دوباره خاک گربه سفارش می‌دهد. از Session او یک کلید برای آن بسازید و با کلید سفارش ثبت کنید. کلید نمی‌تواند کلید جدیدی بسازد و به محض اینکه Grace آن را ابطال کند از کار می‌افتد:

```bash
$ API_KEY=$(curl -s -X POST localhost:3000/auth/api-keys -b grace.txt)
$ echo $API_KEY
{"id":"d2cb7a64f3279c6b","key":"cat_d2cb7a64f3279c6b_QiBr...","createdAt":"2026-09-22T10:02:41.067Z","expiresAt":"2027-09-22T10:02:41.067Z"}
$ KEY=$(echo $API_KEY | jq -r .key) KEY_ID=$(echo $API_KEY | jq -r .id)

$ curl localhost:3000/orders -H "Authorization: Bearer $KEY" --json '{"items":[{"productId":"clumping-litter-10l","quantity":20}]}'
{"id":"db8a...","userId":"c41e9a07-...","items":[{"productId":"clumping-litter-10l","quantity":20}],"total":31980,"status":"pending"}

$ curl -X POST localhost:3000/auth/api-keys -H "Authorization: Bearer $KEY"
{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}

$ curl -i -X DELETE localhost:3000/auth/api-keys/$KEY_ID -b grace.txt
HTTP/1.1 204 No Content

$ curl -i localhost:3000/orders -H "Authorization: Bearer $KEY"
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="store", error="invalid_token", error_description="invalid api key"
{"message":"invalid api key","error":"Unauthorized","statusCode":401}
```

Sessionهای Ada را فهرست کنید، سپس او را از همه‌جا خارج کنید. Cookie قدیمی او از کار می‌افتد:

```bash
$ curl localhost:3000/auth/sessions -b ada.txt
[{"id":"eT0r...","createdAt":"2026-09-22T10:02:11.042Z","lastActiveAt":"2026-09-22T10:03:30.518Z","userAgent":"curl/8.7.1","current":true}]

$ curl -i -X POST localhost:3000/auth/sign-out-everywhere -b ada.txt
HTTP/1.1 204 No Content
Set-Cookie: __Host-sid=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax

$ curl localhost:3000/me -b ada.txt
{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}
```

Ada رمز عبور خود را فراموش کرده است. یک لینک بازنشانی برای نشانی او و برای نشانی‌ای که کسی ثبت نکرده درخواست کنید: هر دو همان پاسخ خالی 202 را می‌گیرند و تنها Ada ایمیل دریافت می‌کند:

```bash
$ curl -i localhost:3000/auth/password/forgot --json '{"email":"ada.lovelace@example.com"}'
HTTP/1.1 202 Accepted

$ curl -i localhost:3000/auth/password/forgot --json '{"email":"nobody@example.com"}'
HTTP/1.1 202 Accepted
```

```bash
LOG [LogMailTransport] "Reset your password" to ada.lovelace@example.com
DEBUG [LogMailTransport] Someone asked to reset the password of your store account.

Choose a new password (http://localhost:3000/reset-password?token=Rt7k...)

The link works once, for an hour. If it wasn't you, ignore this email: your password stays as it is.
```

با Token مانند صفحهٔ بازنشانی یک رمز عبور جدید انتخاب کنید. Ada دوباره در انتظار عامل دوم وارد شده است (یک Session در انتظار 10 دقیقه یعنی `mfa.pendingTtl` عمر دارد که دلیل `Max-Age` همین است) و رمز عبور قدیمی دیگر کار نمی‌کند:

```bash
$ curl -i localhost:3000/auth/password/reset -c ada.txt --json '{"token":"Rt7k...","password":"a brand new passphrase"}'
HTTP/1.1 200 OK
Set-Cookie: __Host-sid=Yb2d...; Max-Age=600; Path=/; HttpOnly; Secure; SameSite=Lax
{"mfaRequired":true}

$ curl localhost:3000/auth/sign-in --json '{"email":"ada.lovelace@example.com","password":"correct horse battery"}'
{"message":"Invalid email or password","error":"Unauthorized","statusCode":401}
```

در نهایت، رمز عبور Grace را حدس بزنید. ششمین تلاش در عرض 15 دقیقه پیش از بررسی رمز عبور رد می‌شود:

```bash
$ for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w '%{http_code} ' localhost:3000/auth/sign-in --json '{"email":"grace@example.com","password":"password123"}'; done
401 401 401 401 401 429
```

#### GraphQL و WebSocketها

Guard سراسری، `@Public()`، `@CurrentUser()` و `AuthenticationContext` در Resolverهای GraphQL و Gatewayهای WebSocket نیز کار می‌کنند. Guard مقدار Cookie و Headerها را از Request حامل آن‌ها می‌خواند.

در GraphQL، این همان `req` روی Context مربوط به GraphQL است؛ بنابراین گزینهٔ `context` باید تابعی باشد که برای هر Request یک Context بسازد. `context` به‌صورت شیء، یک شیء واحد برای تمام Requestها خواهد بود و برنامه در زمان راه‌اندازی شکست می‌خورد. Nest تنها روی Root Resolverها Guardها و Interceptorهای سراسری را اجرا می‌کند: برای محافظت از Field Resolverها نیز و در اختیار گذاشتن `AuthenticationContext` برای آن‌ها، `fieldResolverEnhancers: ['guards', 'interceptors']` را اضافه کنید.

```typescript
@@filename(src/app.module)
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: true,
  subscriptions: { 'graphql-ws': true },
  // Over graphql-ws there is no request per operation: the upgrade request stands in for it.
  context: ({ req, res, extra }) => ({ req: req ?? extra?.request, res }),
  fieldResolverEnhancers: ['guards', 'interceptors'],
}),
```

روی `graphql-ws`، تمام عملیات روی یک Socket همان Upgrade Request را به اشتراک می‌گذارند و برای هر عملیاتی که به کاربر نیاز دارد، احراز هویت با Cookie همان Upgrade Request تکرار می‌شود؛ بنابراین خروج از همه‌جا عملیات بعدی را متوقف می‌کند. `@CurrentUser()` به هر عملیات کاربر خودش را و به عملیات دارای `@Public()` مقدار `null` می‌دهد. `req.user` که Module نیز برای کد خوانندهٔ Request تنظیم می‌کند، کاربر آخرین عملیاتی را نگه می‌دارد که احراز هویت کرده است: به‌جای آن `@CurrentUser()` را بخوانید.

Nest روی `handleConnection()` یک Gateway هیچ Guard اجرا نمی‌کند؛ بنابراین Handshake را با `WsAuthenticator` احراز هویت کنید:

```typescript
@@filename(src/orders/orders.gateway)
import type { IncomingMessage } from 'node:http';
import { WebSocketGateway, type OnGatewayConnection } from '@nestjs/websockets';
import { WsAuthenticator } from '@nestjs/authentication';
import type { WebSocket } from 'ws';

@WebSocketGateway()
export class OrdersGateway implements OnGatewayConnection {
  constructor(private readonly wsAuthenticator: WsAuthenticator) {}

  async handleConnection(client: WebSocket, request: IncomingMessage) {
    await this.wsAuthenticator.authenticateConnection(client, request);
  }
}
```

این ابزار اتصالی را که کسی در آن وارد نشده با کد 1008 یا `disconnect()` در socket.io می‌بندد؛ برای نگه داشتن مهمان‌ها، آرگومان سومی با گزینهٔ `required` برابر `false` به `authenticateConnection()` ارسال کنید. در socket.io، Headerهای Handshake را می‌خواند؛ بنابراین آرگومان `request` می‌تواند حذف شود. یک Handshake از صفحهٔ سایت دیگر مانند یک [عملیات نوشتن Cross-Origin](/security/authentication#add-sign-up-and-sign-in) ناشناس است. سپس Guard هر پیام را دوباره احراز هویت می‌کند تا یک Session ابطال‌شده در میانهٔ اتصال از کار بیفتد. `@CurrentUser()` به‌ازای هر پیام است و روی پیام `@Public()` برابر `null` است. `client.user` کاربر آخرین پیامی را نگه می‌دارد که احراز هویت شده و به محض رد شدن پیامی به دلیل Credentials پاک می‌شود.

[`@nestjs/authorization`](/security/authorization) Decorator مربوط به `@Can()` را در برابر کاربر هر پیام و هر عملیات بررسی می‌کند، نه کاربر کل Socket.

#### تست

End-to-End Testها نسخهٔ واقعی `AppModule` را با سه تغییر راه‌اندازی می‌کنند. پایگاه‌داده [PGlite](https://pglite.dev)، یعنی PostgreSQL Compile شده به WebAssembly، همراه با Migrationهای واقعی شما است تا تست‌ها نیازی به Server نداشته باشند. ایمیل‌ها به `InMemoryMailTransport` می‌روند که هر ایمیل را برای خواندن در تست نگه می‌دارد. از آنجا که scrypt عمداً کند است (چند صد میلی‌ثانیه و 128 MiB حافظه به‌ازای هر Hash در هزینهٔ پیش‌فرض)، تست `PasswordHasher` را با نمونه‌ای با هزینهٔ محاسباتی کمتر جایگزین می‌کند. برنامه همچنین تنظیمات خود را هنگام راه‌اندازی می‌خواند؛ بنابراین تست‌ها به مقادیر تستی برای آن‌ها نیاز دارند:

```typescript
@@filename(vitest.config.e2e)
export default defineConfig({
  // ...
  test: {
    // ...
    env: {
      APP_URL: 'http://localhost:3000',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
      TOTP_ENCRYPTION_KEY: 'test-only-totp-key-of-at-least-32-chars',
      GOOGLE_CLIENT_ID: 'store.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-only-google-secret',
    },
  },
});
```

```typescript
@@filename(test/auth.e2e-spec)
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PGlite } from '@electric-sql/pglite';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { VerifyEmailMail } from '../src/auth/email-verification.mailer.js';
import { PasswordResetMail } from '../src/auth/password-reset.mailer.js';

describe('Authentication (e2e)', () => {
  const pglite = new PGlite(); // PostgreSQL in-process: no server to start
  const mailbox = new InMemoryMailTransport();
  let app: INestApplication;
  const ada = { email: 'ada@example.com', password: 'correct horse battery' };

  beforeAll(async () => {
    const db = drizzle({ client: pglite });
    // The app's migrations, the authentication tables included.
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken()) // the database DrizzleModule provides
      .useValue(db)
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
    await pglite.close();
  });

  it('signs up, verifies the address, then reads the profile with the session cookie', async () => {
    const res = await request(app.getHttpServer()).post('/auth/sign-up').send(ada).expect(201);
    const cookie = res.headers['set-cookie'][0].split(';')[0];

    const mail = mailbox.assertSent({ to: ada.email, mail: VerifyEmailMail });
    const token = mail.link('/verify-email').searchParams.get('token');
    await request(app.getHttpServer()).post('/auth/email/verify').send({ token }).expect(200);

    await request(app.getHttpServer())
      .get('/me')
      .set('Cookie', cookie)
      .expect(200, { id: res.body.id, email: ada.email, emailVerified: true, roles: ['customer'] });
  });

  it('issues bearer tokens to the mobile app', async () => {
    const res = await request(app.getHttpServer()).post('/auth/token').send(ada).expect(200);

    await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200, []);
  });

  it('resets a forgotten password', async () => {
    await request(app.getHttpServer()).post('/auth/password/forgot').send({ email: ada.email }).expect(202);
    // The email goes out after the response, which doesn't wait for it.
    const mail = await vi.waitFor(() => mailbox.assertSent({ to: ada.email, mail: PasswordResetMail }));
    const token = mail.link('/reset-password').searchParams.get('token');

    await request(app.getHttpServer())
      .post('/auth/password/reset')
      .send({ token, password: 'a brand new passphrase' })
      .expect(200);
    await request(app.getHttpServer()).post('/auth/sign-in').send(ada).expect(401);
  });

  it('rejects anonymous requests and wrong passwords', async () => {
    await request(app.getHttpServer()).get('/orders').expect(401);
    await request(app.getHttpServer())
      .post('/auth/sign-in')
      .send({ ...ada, password: 'not the password' })
      .expect(401);
  });
});
```

- `mailbox.assertSent()` آخرین ایمیل ارسالی به یک نشانی از یک کلاس Mail را پیدا می‌کند و `link()` نخستین لینک آن شامل مسیر را به‌صورت یک `URL` برمی‌گرداند. تمام جریان لینک‌های تأیید، بازنشانی و Magic Link همین است: ارسال، یافتن لینک، دنبال کردن آن.
- ایمیل بازنشانی پس از Response ارسال می‌شود (بخش [بازنشانی رمزهای عبور فراموش‌شده](/security/authentication#بازنشانی-رمزهای-عبور-فراموششده) را ببینید)؛ بنابراین تست با `vi.waitFor()` منتظر آن می‌ماند. سایر ایمیل‌ها پیش از پاسخ Route ارسال می‌شوند.
- `DrizzleAuthenticationStore` روی PGlite همانند PostgreSQL اجرا می‌شود. PGlite تنها یک Connection دارد؛ بنابراین دو Request هرگز واقعاً آنجا رقابت نمی‌کنند؛ [تست‌های قرارداد](/security/authentication#keep-sessions-and-tokens-in-your-database) Store روی PostgreSQL نیز اجرا می‌شوند که آنجا رقابت رخ می‌دهد.

برای ورود یک کاربر تستی بدون عبور از Route ورود، `SessionService.create()` یک Session Cookie و `TokenService.issue()` یک Bearer Token (برای کاربری بدون Authenticator) برمی‌گردانند. برای تست کدی که بدون HTTP از `AuthenticationContext` می‌خواند، آن را در نقش یک کاربر اجرا کنید: `run()` یک نتیجهٔ Authentication (کاربر و به‌صورت اختیاری Session) و تابعی برای اجرا می‌گیرد.

#### چک‌لیست Production

- **برای هر آنچه Module نگهداری می‌کند یک Store ثبت کنید**، مانند بخش [نگهداری Sessionها و Tokenها در پایگاه‌داده](/security/authentication#نگهداری-sessionها-و-tokenها-در-پایگاهداده)، و جدول‌های آن را از طریق Migrationهای خود اعمال کنید. تمام Instanceهای برنامه از آن‌ها استفاده می‌کنند؛ بنابراین راه‌اندازی مجدد هیچ‌کس را خارج نمی‌کند. تا زمانی که Store مورد استفادهٔ یک قابلیت پیکربندی‌شده ثبت نشده باشد Module از راه‌اندازی خودداری می‌کند، اما تنها زمانی که `NODE_ENV` برابر `production` باشد: آن را تنظیم کنید، وگرنه هر Deployment که آن را فراموش کرده باشد در حافظه اجرا می‌شود و تنها یک خط Log هنگام راه‌اندازی آن را اعلام می‌کند. تست‌های قرارداد پکیج را با تنظیم `concurrent: true` برای Store خود در PostgreSQL اجرا کنید: این تست‌ها هر Store را که در جایی که یک دستور شرطی واحد لازم است ابتدا می‌خواند و سپس می‌نویسد رد می‌کنند.
- **قابلیت‌های یکسانی را در تمام برنامه‌هایی که پایگاه‌دادهٔ کاربران را به اشتراک می‌گذارند پیکربندی کنید.** هر برنامه از روی گزینه‌های خودش تصمیم می‌گیرد آیا ورود عامل دوم بخواهد و آیا خروج از همه‌جا Refresh Tokenها را پایان دهد یا نه. اگر هر برنامه‌ای که کاربران را وارد می‌کند `mfa` را پیکربندی کرده باشد، تمام آن‌ها باید این کار را بکنند، وگرنه مشتری‌ای که از طریق یکی Authenticator ثبت کرده با رمز عبور به‌تنهایی وارد دیگری می‌شود. به همین ترتیب، اگر خروج از همه‌جا یا بازنشانی رمز عبور در یک برنامه باید Token Clientهای سایر برنامه‌ها را نیز خارج کند، `accessToken` را با Refresh Tokenهای فعال در همهٔ آن‌ها پیکربندی کنید.
- **ایمیل را از طریق یک Provider واقعی ارسال کنید.** `SMTP_URL` را تنظیم کنید یا Transport دیگری ارسال کنید. `LogMailTransport` تمام لینک‌ها را در Log می‌نویسد و هر کس Logها را بخواند می‌تواند به‌عنوان مشتری وارد شود.
- **برنامه را روی HTTPS ارائه دهید**، زیرا Session Cookie دارای ویژگی `Secure` است. اگر برنامهٔ وب روی Origin متفاوتی نسبت به API اجرا می‌شود، آن را در `session.trustedOrigins` فهرست کنید، وگرنه ورودها و درخواست‌های Magic Link آن رد می‌شوند و Requestهای `POST` و اتصالات WebSocket آن ناشناس خواهند بود. پشت یک Proxy که `Host` را بازنویسی می‌کند، Public Origin را نیز آنجا فهرست کنید. `cookie.secure` را روشن نگه دارید: یک Cookie از نوع `SameSite=None` بدون آن در زمان راه‌اندازی شکست می‌خورد، زیرا مرورگرها آن را دور می‌ریزند.
- **در Nest 12.1 یا بالاتر `app.enableCsrfProtection()` را فراخوانی کنید** و همان مقدار `trustedOrigins` را به آن بدهید. این کار عملیات نوشتن Cross-Origin را روی تمام Routeها، نه تنها آن‌هایی که از Session Cookie استفاده می‌کنند، رد می‌کند.
- **Secretها را در یک Secret Manager نگه دارید**: JWT Secret، کلیدهای رمزنگاری TOTP، Google Client Secret و Credentials مربوط به SMTP. کلیدهای TOTP را مطابق بخش [افزودن Two-Factor Authentication](/security/authentication#افزودن-two-factor-authentication) بچرخانید.
- **صفحات تأیید و بازنشانی را طوری بسازید که Token را POST کنند** و آن‌ها را از `APP_URL` ارائه دهید. اسکنرهای ایمیل لینک‌ها را با Requestهای GET دنبال می‌کنند؛ صفحه‌ای که Token را هنگام بارگذاری مصرف کند به آن‌ها اجازهٔ مصرف آن را می‌دهد.
- **اجازه ندهید `forgot` چیزی فاش کند.** صرف‌نظر از نتیجه، مانند [Route `forgot`](/security/authentication#reset-forgotten-passwords) پاسخ یکسان بدهید و `request()` را `await` نکنید. ثبت‌نام همچنان برای نشانی‌ای که حساب دارد کد 409 می‌دهد؛ اگر این موضوع برایتان مهم است، به ثبت‌نام نیز به همین شکل پاسخ دهید و در عوض به مالک ایمیل بزنید.
- **Redirect URI محیط Production را در Google ثبت کنید** و `APP_URL` را روی Public Origin برنامه تنظیم کنید.
- **ظرفیت Serverها را متناسب با نیاز scrypt تعیین کنید.** با هزینهٔ محاسباتی پیش‌فرض، هر Hash روی Thread Pool مربوط به libuv به 128 MiB حافظه نیاز دارد. این Pool چهار Thread دارد، مگر اینکه `UV_THREADPOOL_SIZE` را تنظیم کنید. وقتی تعداد زیادی درخواست ورود یک‌باره می‌رسد، درخواست‌ها در صف قرار می‌گیرند و Throttler تعدادشان را محدود می‌کند. جست‌وجوهای DNS، دسترسی به فایل و اتصالات جدید Postgres از همان Threadها استفاده می‌کنند؛ بنابراین افزایش ناگهانی درخواست‌های ورود این عملیات را هم به تأخیر می‌اندازد، مگر آنکه تعداد Hashهای هم‌زمان را به روشی که پس از این فهرست آمده است محدود کنید.
- **از فضای ذخیره‌سازی اشتراکی مانند Redis برای Throttler استفاده کنید.** فضای ذخیره‌سازی پیش‌فرض آن در حافظهٔ هر فرایند می‌شمارد؛ بنابراین هر Instance به‌طور جداگانه می‌شمارد و راه‌اندازی مجدد یا Deployment شمارنده‌ها را صفر می‌کند. پشت Proxy گزینهٔ `trust proxy` را فعال کنید. برای حدس رمز عبور پخش‌شده میان بسیاری از نشانی‌های IP، سومین تعریف Throttler را با Tracker مبتنی بر ایمیل به‌تنهایی اضافه کنید. برای آن سقفی بسیار بالاتر از اشتباهات تایپی یک روزهٔ مشتری قرار دهید و آن را روی Routeهایی غیر از ورود و صدور Token نادیده بگیرید: هر کسی که نشانی را بداند می‌تواند آن را پر کند و تا زمان صفر شدن مانع ورود مشتری با رمز عبور شود.
- با `SignInService.rotateSession()` **هنگام تغییر سطح دسترسی‌ها، شناسهٔ Sessionها را تغییر دهید**. پس از تغییر رمز عبور در حالت واردشده، یا زمانی که مشتری Two-Factor Authentication را روشن یا خاموش می‌کند، سایر Sessionها و Refresh Tokenهای او را نیز پایان دهید: `SessionService.revokeAll()` با Session فعلی به‌عنوان `except` و `TokenService.revokeAll()`. کسی که رمز عبور قدیمی را می‌دانست ممکن است همچنان وارد باشد. یک [بازنشانی رمز عبور](/security/authentication#reset-forgotten-passwords) این کار را برایتان انجام می‌دهد.
- **با API Keyها به‌عنوان Secret برخورد کنید.** جدول تنها Hash آن‌ها را نگه می‌دارد و هر کلید تنها یک بار هنگام ساخت نمایش داده می‌شود: نشت پایگاه‌داده هیچ کلیدی به کسی نمی‌دهد و کلید گم‌شده ابطال و جایگزین می‌شود و هرگز دوباره نمایش داده نمی‌شود. کلیدها پس از یک سال منقضی می‌شوند؛ بنابراین به مالکان یادآوری کنید پیش از انقضای کلید قدیمی، کلید بعدی را بسازند. الگوی `cat_` را به Secret Scanner خود (GitHub Secret Scanning الگوهای سفارشی می‌پذیرد) اضافه کنید تا کلیدهای Commit شده در مخازن را پیدا و ابطال کنید. Requestهای ارسال‌شده با کلید هیچ Event منتشر نمی‌کنند: هرجا نیاز دارید بدانید کدام کلید چه کاری انجام داده، `keyId` را از `@CurrentSession()` در Log ثبت کنید. بازنشانی رمز عبور یا خروج از همه‌جا به کلیدها دست نمی‌زند: اگر باید کلیدها را نیز قطع کنند، آن‌ها را روی آن Eventها ابطال کنید.
- **یک Audit Trail نگه دارید.** `AuthenticationEvents` تمام ورودها و خروج‌ها، تغییرات عامل دوم، Refresh Tokenهای استفاده‌شدهٔ مجدد، بازنشانی‌های رمز عبور و تأییدهای ایمیل را روی Stream `events$` خود و روی `node:diagnostics_channel` منتشر می‌کند. آن‌ها را جایی ذخیره کنید که تیم امنیت بتواند جست‌وجو کند. روی تکرار Eventهای `mfa-failed` با `locked: true` (فردی که رمز عبور را دارد در حال حدس زدن کد است)، روی تعداد زیاد Eventهای `password-reset-requested` بدون `userId` از یک منبع (فردی در حال کاوش حساب‌ها است) و روی Eventهای `session-touch-failed` (به معنای رد نوشتن توسط Session Store) هشدار تنظیم کنید.
- اگر `@nestjs/authorization` را اضافه می‌کنید، **`AuthenticationModule` را پیش از `AuthorizationModule` وارد کنید**. Guardهای سراسری به ترتیب Import اجرا می‌شوند و Authorization به کاربری نیاز دارد که Authentication تنظیم می‌کند. اگر ترتیب برعکس باشد، برنامه هنگام راه‌اندازی خطا می‌دهد. `@nestjs/authorization` هر Handler بدون بررسی اعلام‌شده را رد می‌کند و `@Public()` را به‌عنوان یک بررسی محسوب می‌کند؛ بنابراین یک Route عمومی به `@Can.Anyone()` نیازی ندارد.

برای آزاد نگه داشتن Threadها هنگام موج ورود، تعداد کمتری Hash هم‌زمان نسبت به تعداد Threadهای Thread Pool اجرا کنید؛ برای نمونه با [p-limit](https://github.com/sindresorhus/p-limit):

```typescript
@@filename(src/auth/limited-password-hasher)
import { PasswordHasher } from '@nestjs/authentication';
import pLimit from 'p-limit';

export class LimitedPasswordHasher extends PasswordHasher {
  private readonly hasher = new PasswordHasher();
  private readonly limit = pLimit(2);

  hash(password: string) {
    return this.limit(() => this.hasher.hash(password));
  }

  verify(password: string, encoded: string | null | undefined) {
    return this.limit(() => this.hasher.verify(password, encoded));
  }
}
```

آن را با `provide: PasswordHasher` و `useClass: LimitedPasswordHasher` در آن Module ثبت کنید که Serviceهایش `PasswordHasher` را تزریق می‌کنند. Hasher داخلی را فراخوانی کنید، نه `super`: متد `verify()` خودش را صدا می‌زند؛ بنابراین قرار دادن محدودیت دور `super.verify()` می‌تواند باعث انتظار همیشگی برای خودش شود. اگر گزینهٔ `password` را تنظیم کرده‌اید، همان مقادیر را به `super()` و Hasher داخلی ارسال کنید. بازنشانی‌های رمز عبور از Hasher خود Module استفاده می‌کنند، مگر آنکه `hashPassword()` در Handler این یکی را فراخوانی کند.

#### قرارداد Store

این آموزش [Authentication Store را با Drizzle نوشت](/security/authentication#keep-sessions-and-tokens-in-your-database). این بخش خلاصه‌ای از آنچه شش قرارداد از هر Store انتظار دارند ارائه می‌دهد تا بتوانید آن را با ORM دیگری بنویسید. هر متد در Interfaceهای Store قاعدهٔ خود و نوع Race Condition را که از آن جلوگیری می‌کند در Doc Comment خود بیان می‌کند و تست‌های قرارداد پکیج آن‌ها را بررسی می‌کنند.

**ثبت.** هر Store یک Singleton Provider معمولی است که از درون سازندهٔ خود با `registerSource()` روی `AuthenticationStorage` قابل تزریق و بر اساس نام قرارداد ثبت می‌شود: `sessions`، `refreshTokens`، `mfa`، `magicLinks`، `oidcStates` و `emailTokens`. نام متد‌ها میان قراردادها هرگز تکرار نمی‌شوند؛ بنابراین یک کلاس می‌تواند هر شش مورد را پیاده‌سازی کند یا چند کلاس آن‌ها را تقسیم کنند. Registry بلافاصله ساختار هر Store را بررسی می‌کند، Store دوم برای یک نام را مگر با `replace: true` رد می‌کند و هنگام مقداردهی اولیهٔ `AuthenticationModule` قفل می‌شود و محل نگهداری هر وضعیت را در Log ثبت می‌کند. قراردادی که Store نداشته باشد از پیش‌فرض درون‌حافظه‌ای خود استفاده می‌کند که با راه‌اندازی مجدد همه‌چیز را از دست می‌دهد و میان Instanceها مشترک نیست.

**قراردادهای اختیاری.** هر قابلیتی که تا زمان پیکربندی خاموش است قرارداد اختصاصی خود را می‌آورد که در بخش خودش توضیح داده شده است. Registry، Guard محیط Production و قواعد زیر مانند همان شش قرارداد روی آن اعمال می‌شوند و مجموعهٔ تست قرارداد آن را تنها زمانی بررسی می‌کند که نامش در `contracts` باشد.

**Guard محیط Production.** با `NODE_ENV=production`، تا زمانی که قراردادی که یک قابلیت پیکربندی‌شده از آن استفاده می‌کند Store نداشته باشد، راه‌اندازی با ذکر نام هر Interface ناموجود شکست می‌خورد:

| پیکربندی‌شده | قراردادها |
| --- | --- |
| یک `SessionCookieProvider` | `sessions` |
| `accessToken` با Refresh Tokenهای روشن | `refreshTokens` |
| `accessToken` با `refreshToken` روی `false` | هیچ‌کدام |
| `mfa` | `mfa` |
| `magicLink` | `magicLinks` |
| `magicLink` با `code` | همچنین `magicLinkCodes` |
| `handoff` | `handoffs` |
| `oidc` | `sessions`، `oidcStates` |
| `passkey` | `sessions`، `passkeys` |
| `passwordReset` | `sessions`، `emailTokens` |
| `passwordReset` با `code` | همچنین `magicLinkCodes` |
| `emailVerification` | `emailTokens` |

هر Magic Link که یک مرورگر را وارد می‌کند به Store `sessions` نیز نیاز دارد که سطر Session Provider از قبل آن را می‌خواهد؛ برنامه‌ای که تنها [کدها را با Token مبادله می‌کند](/security/authentication#add-a-sign-in-code-to-the-magic-link-email) هیچ Session Provider ثبت نمی‌کند. Two-Factor Authentication بدون `mfa` خاموش است و ورودها قرارداد `mfa` را نمی‌خوانند. Refresh Tokenها تنها با `accessToken` وجود دارند؛ بنابراین بدون آن یا با `refreshToken` روی `false`، خروج از همه‌جا و بازنشانی رمز عبور تنها Sessionها را پایان می‌دهند. قراردادی که هیچ‌یک از قابلیت‌های پیکربندی‌شدهٔ شما از آن استفاده نمی‌کنند به‌جای اجرا در حافظه، در نخستین تلاش برای خواندن داده‌ها خطا می‌دهد. با تنظیم `allowInMemoryStorage: true` در گزینه‌های Module همچنان می‌توانید از Storeهای درون‌حافظه‌ای استفاده کنید. در این حالت با هر راه‌اندازی مجدد یا Deployment، همهٔ کاربران از حساب خود خارج می‌شوند و اطلاعات Authenticatorهای ثبت‌شده از بین می‌رود. این داده‌ها بین Instanceها به اشتراک گذاشته نمی‌شوند.

**متدهایی که باید Atomic باشند.** هر عملیاتی که یک‌بارمصرف بودن چیزی را تضمین می‌کند باید در یک دستور شرطی واحد انجام شود. اجرای دو دستور جداگانه برای خواندن و سپس نوشتن مجاز نیست. سایر متد‌ها خواندن، درج و حذف ساده هستند. ابطال‌های Refresh Token و پاک‌سازی Familyهای منقضی‌شده در `saveRefreshToken()` ابتدا سطرهای خود را به ترتیب شناسه قفل می‌کنند: دو دستوری که همان سطرها را با ترتیب متفاوت قفل کنند دچار Deadlock می‌شوند. هیچ‌یک از این متد‌ها Transaction شما را به‌عنوان ورودی نمی‌پذیرند: وضعیت Authentication به‌طور مستقل نوشته می‌شود، هرگز بخشی از یک Transaction کسب‌وکار نیست.

| قرارداد | متد | باید چه باشد | چرا |
| --- | --- | --- | --- |
| `SessionStore` | `touchSession()` | یک `UPDATE` شرطی روی سطر موجود که `lastActiveAt` را تنها به جلو می‌برد | هر Request که Session را پس از خروج بازنویسی کند آن را برمی‌گرداند |
| `SessionStore` | `deleteSession()` | یک `DELETE` که از روی تعداد سطرها مشخص می‌کند آیا سطر را حذف کرده است | اگر دو عملیات تغییر شناسهٔ یک Session یا یک عملیات تغییر شناسه و یک عملیات خروج هم‌زمان انجام شوند، فقط یکی از آن‌ها مجاز است موفق شود |
| `RefreshTokenStore` | `markRefreshTokenUsed()` | یک `UPDATE ... WHERE used_at IS NULL` با شمارش سطرها | سارق و مالک در تمدید هم‌زمان نباید هر دو برنده شوند |
| `MfaStore` | `saveTotp()` | یک Upsert که `lastUsedStep` بزرگ‌تر را نگه می‌دارد | ذخیرهٔ Record نباید گامی را که هم‌اکنون تصاحب شده دوباره باز کند |
| `MfaStore` | `claimTotpStep()`، `consumeRecoveryCode()` | یک `UPDATE` شرطی، یک `DELETE`، با شمارش سطرها | کد بازپخش‌شده باید شکست بخورد |
| `MfaStore` | `recordMfaFailure()` | یک درج، سپس یک شمارش، هر یک با Commit مستقل | وقتی چند تلاش به‌صورت موازی انجام می‌شود، نباید همهٔ آن‌ها مقدار پایینی برای شمارنده ببینند |
| `MfaStore` | `saveRecoveryCodes()` | یک Transaction واحد: حذف، سپس درج | خواننده هرگز نباید نیمی از یک دسته را ببیند |
| `MagicLinkCodeStore` | `saveMagicLinkCode()` | یک درج، سپس یک شمارش، هر یک با Commit مستقل | Requestهای موازی نباید بتوانند همگی از محدودیت تعداد کدها برای هر ترکیب نشانی و Purpose عبور کنند |
| `MagicLinkCodeStore` | `attemptMagicLinkCodes()` | یک `UPDATE ... SET attempts = attempts + 1 ... RETURNING` | در تلاش‌های موازی، هر تلاش باید مقدار شمارندهٔ مربوط به خودش را دریافت کند |
| `HandoffStore` | `consumeHandoff()` | یک `DELETE ... RETURNING` | یک کد Handoff نباید دو بار Token صادر کند |
| `MagicLinkStore`، `OidcStateStore`، `EmailTokenStore` | `consumeMagicLink()`، `consumeOidcState()`، `consumeEmailToken()` | یک `DELETE ... RETURNING` | یک لینک نباید دو مرورگر را وارد کند یا دو رمز عبور تنظیم کند |
| `PasskeyStore` | `consumePasskeyChallenge()` | یک `DELETE ... RETURNING` | یک پاسخ به Challenge نباید دو بار ورود انجام دهد |
| `PasskeyStore` | `touchPasskey()` | یک `UPDATE` شرطی که شمارنده را تنها بالا می‌برد (یا 0 را روی 0 نگه می‌دارد) با شمارش سطرها | از میان دو پاسخ با شمارنده‌های 6 و 5، عدد کمتر باید ببازد، وگرنه 6 قابل بازپخش خواهد بود |

یک Family از Refresh Tokenها زمانی ابطال‌شده محسوب می‌شود که دست‌کم یکی از Tokenهایش باطل شده باشد؛ بنابراین جانشینی که پس از ابطال ذخیره شود نیز ابطال‌شده است. همچنین ورودی‌های در انتظار (Magic Linkها، ورودهای OIDC و Email Tokenها) محدود باقی می‌مانند: هر ذخیره موارد منقضی‌شده و پس از عبور از سقف، مواردی را که زودتر منقضی می‌شوند حذف می‌کند.

`touchSession()` به‌صورت Best-Effort است: در صورت شکست، Request با همان Session خوانده‌شده ادامه می‌یابد و Event `session-touch-failed` آن را گزارش می‌دهد. `getSession()` می‌تواند `extra` را روی آنچه همان Query همراه Session خوانده (معمولاً کاربر آن) برای `SessionCookieProvider.validate()` تنظیم کند. `createSession()` هرگز آن را دریافت نمی‌کند و `listUserSessions()` آن را تنظیم نمی‌کند.

**با Prisma.** این آموزش Store را با Drizzle و با TypeORM روی همان جدول‌ها دارد. یک Prisma Store از همان قواعد پیروی می‌کند:

- **به‌روزرسانی‌ها و حذف‌های شرطی** (`touchSession()`، `deleteSession()`، `markRefreshTokenUsed()`، `claimTotpStep()`، `consumeRecoveryCode()`) به‌صورت `updateMany()` یا `deleteMany()` با شرط در `where` و خواندن `count` آن‌ها هستند: `deleteSession()` مقدار `count > 0` را Resolve می‌کند. هرگز از `upsert()` برای `touchSession()` استفاده نکنید: ممکن است Session حذف‌شده را دوباره ذخیره کند.
- **ابطال‌های Refresh Token** (`revokeRefreshTokenFamily()`، `revokeUserRefreshTokens()`) و پاک‌سازی در `saveRefreshToken()` ابتدا سطرهای خود را به ترتیب شناسه قفل می‌کنند. `updateMany()` و `deleteMany()` این کار را نمی‌توانند انجام دهند؛ بنابراین به‌صورت SQL خام با `$executeRaw` نوشته می‌شوند: `... WHERE id IN (SELECT id ... ORDER BY id FOR UPDATE)`.
- **`saveTotp()`** در Upsert خود به `GREATEST(..., excluded.last_used_step)` نیاز دارد. Upsert API در Prisma عبارتی از سطر متعارض نمی‌پذیرد؛ بنابراین به‌صورت SQL خام با `$executeRaw` است.
- **متد‌های `consume`** به‌صورت `delete()` با تمام شرط‌ها در `where` (شناسه و برای `consumeEmailToken()`، مقدار Purpose) هستند که در صورت نبود تطابق خطای `P2025` پرتاب می‌کنند: آن را به `undefined` تبدیل کنید.
- **`recordMfaFailure()`** دو دستور مستقل است: یک `create()` و سپس یک `count()`. نه `prisma.$transaction([create, count])` که هر دو را در یک Transaction اجرا می‌کند و پس از شمارش Commit می‌کند.
- **`saveRecoveryCodes()`** تنها متدی است که به Transaction نیاز دارد: `$transaction()` که شکل آرایه‌ای آن اینجا مناسب است.

مانند این آموزش، با مجموعهٔ تست `@nestjs/authentication/testing` **آن را تست کنید**. `authenticationStoreContract()` موارد تستی برای هر Test Runner و برای قراردادهایی که Factory شما برمی‌گرداند تولید می‌کند. با تنظیم `concurrent: true`، تست‌های Race Condition هم اضافه می‌شوند. این تست‌ها تمدید موازی یک Token، استفادهٔ موازی از یک کد یا لینک، ارسال تعداد زیادی کد نادرست در مدت کوتاه، خروج هم‌زمان با یک Request، حذف موازی یک Session و تغییر شناسهٔ Session هم‌زمان با خروج یا تغییر دیگری در همان شناسه را بررسی می‌کنند. مجموعهٔ تست را روی PostgreSQL با Connection Pool اجرا کنید. در این حالت، اگر Store عملیات خواندن و سپس نوشتن را جداگانه انجام دهد، این تست‌ها شکست می‌خورند. `maxPending` سقف ورودی‌های در انتظار را با پیکربندی یک سقف کوچک برای تست بررسی می‌کند. مجموعهٔ تست هنگام مقایسهٔ خروجی `getSession()` فیلد `extra` را نادیده می‌گیرد تا Store پیاده‌سازی‌شده‌ای که کاربر را Join می‌کند موفق شود.

#### مرجع

##### گزینه‌های Module

`AuthenticationModule.forRoot()` این گزینه‌ها را می‌پذیرد و Factory مربوط به `forRootAsync()` آن‌ها را برمی‌گرداند، به‌جز `isGlobal` و `globalGuard` که در سطح بالا باقی می‌مانند. طول عمرها به میلی‌ثانیه یا رشته‌هایی مانند `'30s'`، `'15m'` و `'14d'` تا حداکثر 100 سال هستند؛ مقدار طولانی‌تر هنگام راه‌اندازی شکست می‌خورد. هر گروهی که ساعت دارد همچنین یک تابع `now` برگردانندهٔ میلی‌ثانیهٔ Epoch برای تست‌ها می‌پذیرد.

| گزینه | پیش‌فرض | توضیح |
| --- | --- | --- |
| `isGlobal` | `true` | Module را به‌صورت سراسری ثبت می‌کند. |
| `globalGuard` | `true` | `AuthenticationGuard` را به‌عنوان Guard سراسری ثبت می‌کند. با `false`، Routeها تا زمانی که از `@UseGuards(AuthenticationGuard)` استفاده نکنند باز می‌مانند. |
| `allowInMemoryStorage` | `false` | اجازهٔ راه‌اندازی با `NODE_ENV=production` را در حالی که قراردادی که یک قابلیت استفاده می‌کند Store ندارد می‌دهد. بخش [نگهداری Sessionها و Tokenها در پایگاه‌داده](/security/authentication#نگهداری-sessionها-و-tokenها-در-پایگاهداده) را ببینید. |
| `session.cookieName` | `__Host-sid` | Session Cookie؛ در صورتی که `cookie` پیشوند `__Host-` را ناممکن کند برابر `sid` است. |
| `session.absoluteTtl` | `'7d'` | حداکثر طول عمر یک Session، صرف‌نظر از میزان فعالیت آن. |
| `session.idleTtl` | `'1d'` | مهلت عدم فعالیت که با فعالیت تمدید می‌شود. `0` آن را خاموش می‌کند. |
| `session.touchInterval` | `'1m'` | حداقل فاصلهٔ زمانی بین دو ثبت فعالیت در Store. این فاصله باید از `idleTtl` کوتاه‌تر باشد، مگر اینکه مقدار آن گزینه `0` باشد. فاصلهٔ طولانی‌تر هنگام راه‌اندازی باعث خطا می‌شود، زیرا در این حالت کاربران فعال به‌اشتباه غیرفعال محسوب و از حسابشان خارج می‌شوند. |
| `session.cookie` | `secure: true`, `sameSite: 'lax'`, `path: '/'` | ویژگی‌های Cookie: `secure`، `sameSite`، `path` و `domain`. `HttpOnly` همیشه تنظیم می‌شود. |
| `session.trustedOrigins` | ندارد | سایر Originهایی که صفحات آن‌ها می‌توانند از Session Cookie برای نوشتن و ورود استفاده کنند. |
| `session.metadata` | ندارد | تابعی از Request ورود که خروجی آن همراه هر Session جدید ذخیره می‌شود. بخش [امکان مدیریت Sessionها توسط مشتریان](/security/authentication#امکان-مدیریت-sessionها-توسط-مشتریان) را ببینید. |
| `password.logN` | `17` | لگاریتم در مبنای 2 هزینهٔ N در scrypt، عددی صحیح از 10 تا 22. `r` (پیش‌فرض `8`، حداکثر تا 32)، `p` (پیش‌فرض `1`، حداکثر تا 16)، `keyLength` (`32`) و `saltLength` (`16`، هر دو از 16 تا 64) سایر پارامترها را تعیین می‌کنند. هر Hash می‌تواند حداکثر 1 GiB حافظه (128·N·r بایت) و 16 برابر کار پیش‌فرض (N·r·p) مصرف کند؛ بنابراین با `r` برابر 8، `logN` در 20 متوقف می‌شود. |
| `accessToken.key` | الزامی | Secret از نوع HS256 با دست‌کم 32 بایت، یا Private Key برای RS256، ES256 یا EdDSA به‌صورت متن PEM یا `KeyObject`. کلید JWK یا DER هنگام راه‌اندازی شکست می‌خورد: آن را با `createPrivateKey()` وارد کنید. بخش [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) را ببینید. |
| `accessToken.alg` | از روی کلید | الگوریتم امضا: HS256 برای Secret و الگوریتم خود کلید برای Private Key. |
| `accessToken.issuer`, `audience` | ندارد | Claimهای `iss` و `aud` که در هر Token نوشته و بررسی می‌شوند. |
| `accessToken.ttl` | `'15m'` | طول عمر Access Token. |
| `accessToken.kid`, `type` | ندارد، `JWT` | Headerهای `kid` و `typ`. |
| `refreshToken` | همراه `accessToken` روشن است | مقدار `false` تنها Access Token صادر می‌کند، بدون Refresh Token و بدون `RefreshTokenStore`. بخش [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) را ببینید. |
| `refreshToken.ttl` | `'30d'` | طول عمر یک Refresh Token. |
| `refreshToken.absoluteTtl` | `'90d'` | حداکثر طول عمر یک Refresh Token Family، صرف‌نظر از تعداد دفعات چرخش. |
| `mfa.encryption` | الزامی | `keys`، فهرستی از کلیدهای AES-256-GCM با جدیدترین در ابتدا، به‌علاوهٔ `migratePlaintext` (پیش‌فرض `false`)؛ یا `false` برای ذخیرهٔ Secretها به‌صورت متن ساده. بخش [افزودن Two-Factor Authentication](/security/authentication#افزودن-two-factor-authentication) را ببینید. |
| `mfa.issuer` | ندارد | نامی که اپلیکیشن‌های Authenticator نمایش می‌دهند. |
| `mfa.window` | `1` | تعداد گام‌های 30 ثانیه‌ای پذیرفته‌شده در دو طرف زمان حال، عددی صحیح از 0 تا 10. |
| `mfa.maxAttempts` | `5` | تعداد کدهای ناموفق مجاز در هر `lockoutWindow` پیش از رد شدن تمام کدها، عددی صحیح دست‌کم 1. |
| `mfa.lockoutWindow` | `'15m'` | بازه‌ای که کدهای ناموفق در آن شمارش می‌شوند. |
| `mfa.recoveryCodes` | `10` | تعداد Recovery Code در هر دسته، عددی صحیح دست‌کم 1. |
| `mfa.pendingTtl` | `'10m'` | مدتی که یک Session می‌تواند در انتظار عامل دوم بماند. |
| `emailVerification.url` | الزامی | صفحه‌ای که لینک‌های تأیید باز می‌کنند. `ttl` به‌صورت پیش‌فرض `'24h'` است. بخش [تأیید نشانی‌های ایمیل](/security/authentication#تأیید-نشانیهای-ایمیل) را ببینید. |
| `passwordReset.url` | الزامی | صفحه‌ای که لینک‌های بازنشانی باز می‌کنند. `ttl` به‌صورت پیش‌فرض `'1h'` است. بخش [بازنشانی رمزهای عبور فراموش‌شده](/security/authentication#بازنشانی-رمزهای-عبور-فراموششده) را ببینید. |
| `passwordReset.code` | خاموش | مقدار `true` همراه هر لینک بازنشانی یک کد ایمیل می‌کند. شکل شیئی آن `length`، `maxAttempts` و `maxPerEmail` را با همان بازه‌ها و پیش‌فرض‌های `magicLink.code` تنظیم می‌کند. بخش [افزودن کد به ایمیل بازنشانی رمز عبور](/security/authentication#افزودن-کد-به-ایمیل-بازنشانی-رمز-عبور) را ببینید. |
| `passwordReset.bindToBrowser` | `true` | با `code`، کد را تنها در مرورگر درخواست‌کننده می‌پذیرد. لینک‌ها مقید نیستند. |
| `passwordReset.cookie` | `secure: true` | ویژگی‌های Transaction Cookie به نام `__Host-password_reset_tx`. |
| `magicLink.url` | الزامی | صفحه‌ای که Magic Linkها باز می‌کنند. `ttl` به‌صورت پیش‌فرض `'15m'` است. بخش [افزودن ورود با Magic Link](/security/authentication#افزودن-ورود-با-magic-link) را ببینید. |
| `magicLink.bindToBrowser` | `true` | لینک را تنها در مرورگر درخواست‌کننده می‌پذیرد. |
| `magicLink.cookie` | `secure: true` | ویژگی‌های Transaction Cookie به نام `__Host-magic_link_tx`. |
| `magicLink.code` | خاموش | با مقدار `true`، همراه هر لینک یک کد هم از طریق ایمیل ارسال می‌شود. شکل شیئی آن `length` (`6`، از 6 تا 10 رقم)، `maxAttempts` (`5` حدس به‌ازای هر کد) و `maxPerEmail` (`3` کد در انتظار به‌ازای هر نشانی) را تنظیم می‌کند. بخش [افزودن کد ورود به ایمیل Magic Link](/security/authentication#افزودن-کد-ورود-به-ایمیل-magic-link) را ببینید. |
| `handoff.redirectUris` | الزامی | Callback URLهایی که ورود می‌تواند به آن‌ها تحویل داده شود، با تطابق دقیق: `https:`، `http:` روی نشانی Loopback، یا Scheme اپلیکیشن شما. نیازمند `accessToken` است. بخش [تحویل Magic Link به اپلیکیشن موبایل](/security/authentication#تحویل-magic-link-به-اپلیکیشن-موبایل) را ببینید. |
| `handoff.ttl` | `'5m'` | طول عمر یک کد Handoff. |
| `oidc.callbackUrl` | الزامی | Callback URL عمومی، با `:provider` به‌جای نام Provider، یا تابعی از Request که آن را برمی‌گرداند. بخش [افزودن «ورود با Google»](/security/authentication#افزودن-«ورود-با-google») را ببینید. |
| `oidc.providers` | الزامی | پیکربندی Providerها بر اساس نام، مانند `google()`، `github()` و `microsoft()` (که شناسهٔ `tenant` در Directory را نیز می‌پذیرد)، یا تابعی از نام که یکی برمی‌گرداند. بخش [افزودن «ورود با Google»](/security/authentication#افزودن-«ورود-با-google») را ببینید. |
| `oidc.redirectAfterLogin` | `/` | مقصد هدایت هنگامی که ورود هیچ `redirectTo` نداشته باشد. |
| `oidc.transactionTtl` | `'10m'` | حداکثر مدت زمان مجاز یک ورود میان هدایت و Callback. |
| `oidc.cookie` | `secure: true` | ویژگی‌های Transaction Cookie به نام `__Host-oidc_tx`. |
| `oidc.discoveryTtl`, `clockTolerance` | `'1h'`, `'30s'` | مدت اعتبار سند Discovery و اختلاف زمانی مجاز برای Claimهای زمان ID Token. |
| `passkey.rpId`, `rpName` | الزامی | دامنهٔ سایت که Passkeyها به آن مقید می‌شوند و نامی که دستگاه‌ها نمایش می‌دهند. بخش [افزودن ورود با Passkey](/security/authentication#افزودن-ورود-با-passkey) را ببینید. |
| `passkey.origins` | الزامی | Originهایی که صفحات آن‌ها می‌توانند Passkey ثبت کنند و با آن‌ها وارد شوند. |
| `passkey.timeout` | `'5m'` | مدت اعتبار یک Challenge و Timeout مرورگر. |
| `passkey.userVerification` | `'required'` | اینکه آیا دستگاه باید مشتری را تأیید کند (اثر انگشت، چهره، PIN). مقدار `'preferred'` دستگاهی را نیز می‌پذیرد که تنها حضور فردی را بررسی کرده است. |
| `passkey.bindToBrowser` | `true` | ورود را تنها در مرورگری می‌پذیرد که گزینه‌هایش را درخواست کرده است. |
| `passkey.cookie` | `secure: true` | ویژگی‌های Transaction Cookie به نام `__Host-passkey_tx`. |

قابلیت‌های `emailVerification`، `passwordReset`، `magicLink` و `oidc` به یک Handler ثبت‌شده با همان نام نیز نیاز دارند؛ وجود یکی بدون دیگری در زمان راه‌اندازی شکست می‌خورد. مقداری خارج از بازه‌های بالا، از جمله `NaN` حاصل از `Number()` روی متغیر محیطی تنظیم‌نشده نیز همین‌طور است.

##### گزینه‌های Route

`@Authenticate()` روی کلاس یا متد، گزینه‌های زیر را می‌پذیرد:

| گزینه | توضیح |
| --- | --- |
| `optional` | به فراخوانی‌کنندگان ناشناس اجازهٔ عبور با `null` به‌عنوان کاربر می‌دهد. Credentials نامعتبر همچنان کد 401 می‌گیرند. |
| `mfa` | نیازمند یک عامل دوم تأییدشده است: یک Session تأییدشده یا یک JWT که `amr` آن شامل `mfa`، `otp` یا `hwk` باشد. API Keyها هرگز آن را برآورده نمی‌کنند. بخش [افزودن Two-Factor Authentication](/security/authentication#افزودن-two-factor-authentication) را ببینید. |
| `verifiedEmail` | نیازمند نشانی ایمیل تأییدشده است، وگرنه با 403 و `email_unverified` پاسخ می‌دهد. بخش [خواندن کاربر فعلی](/security/authentication#خواندن-کاربر-فعلی) را ببینید. |
| `providers` | تنها این کلاس‌های Provider یا زیرکلاس‌های آن‌ها می‌توانند این Route را احراز هویت کنند. |

##### API Keyها

`ApiKeyProvider` گزینه‌های زیر را در `super()` می‌پذیرد. بخش [صدور API Key برای شرکای تجاری](/security/authentication#صدور-api-key-برای-شرکای-تجاری) را ببینید.

| گزینه | پیش‌فرض | توضیح |
| --- | --- | --- |
| `prefix` | الزامی | ابتدای هر کلید، مانند `cat_<id>_<secret>`: شامل 1 تا 16 حرف کوچک و رقم که با یک حرف آغاز می‌شود. |
| `realm` | `api` | مقدار Realm در Challenge مربوط به `WWW-Authenticate`. |

زیرکلاس شما `findKey(id)` را پیاده‌سازی می‌کند که `hash` ذخیره‌شدهٔ کلید، `user` و `expiresAt` آن را برمی‌گرداند، یا برای کلیدی که وجود ندارد، ابطال شده یا مالکش حذف شده `null` برمی‌گرداند. `generate()` یک کلید جدید به‌صورت `key` (نمایش‌داده‌شده یک بار) به‌همراه `id` و `hash` برای ذخیره برمی‌گرداند. برای Request ارسال‌شده با کلید، Session شامل `keyId` و `expiresAt` کلید با `method` برابر `api-key` است.

##### Eventها

`AuthenticationEvents` هر Event را روی Observable `events$` خود و روی کانال Diagnostics `nestjs:authentication:<type>` مانند `nestjs:authentication:sign-in` منتشر می‌کند.

| نوع | Payload | زمان رخداد |
| --- | --- | --- |
| `sign-in` | `userId`، `sessionId` یا `tokenFamilyId`، `method`، `mfa`، `metadata` | `SignInService.signIn()` یا `TokenService.issue()` کاربری را وارد کرد |
| `sign-out` | `userId`، `sessionId`، `tokenFamilyId` یا `everywhere` | یک Session، یک Refresh Token Family یا همهٔ آن‌ها پایان یافت |
| `mfa-verified` | `userId`، `method` (`totp` یا `recovery-code`) | یک کد پذیرفته شد |
| `mfa-failed` | `userId`، `method`، `failures`، `locked` | یک کد رد شد، از جمله در طول قفل‌شدن |
| `mfa-enabled` | `userId`، `replaced` | یک Authenticator تأیید شد |
| `mfa-disabled` | `userId` | Authenticator و Recovery Codeها حذف شدند |
| `recovery-codes-generated` | `userId`، `count` | یک دستهٔ جدید از Recovery Codeها جایگزین دستهٔ قبلی شد |
| `refresh-token-reused` | `userId`، `tokenFamilyId` | یک Refresh Token مصرف‌شده بازگشت و Family آن ابطال شد |
| `password-reset-requested` | `email`، `userId` (برای نشانی ناشناس غایب است) | کسی درخواست لینک بازنشانی داد |
| `password-reset` | `userId` | یک لینک بازنشانی یا کد ارسال‌شده همراه آن رمز عبور جدیدی تنظیم کرد |
| `password-reset-refused` | `reason` (`not-this-browser`، `unknown`، `expired`، `code`، `locked` یا `refused`)، `email` | یک کد بازنشانی هیچ رمز عبوری تنظیم نکرد. لینک ردشده Event ندارد |
| `email-verified` | `userId`، `email` | از یک لینک تأیید استفاده شد |
| `magic-link-refused` | `reason` (`not-this-browser`، `unknown`، `expired`، `refused` و برای کد همچنین `code` یا `locked`)، `email` | یک Magic Link یا کد ارسال‌شده همراه آن کسی را وارد نکرد |
| `handoff-refused` | `reason` (`unknown`، `expired` یا `verifier`)، `userId` | یک کد Handoff هیچ Token صادر نکرد |
| `session-touch-failed` | `userId`، `sessionId`، `error` | `SessionStore.touchSession()` شکست خورد؛ Request ادامه یافت و مهلت عدم فعالیت Session تغییر نکرد |
| `passkey-refused` | `reason` (`browser`، `challenge`، `origin`، `signature`، `counter`، `refused` و موارد دیگر) | یک Passkey کسی را وارد نکرد یا چیزی را اثبات نکرد |

##### خطاها

`AuthenticationError` کلاس پایهٔ خطاهای این پکیج است. این کلاس دارای `status` و به‌صورت اختیاری `code`، `details` و `challenge` (Header `WWW-Authenticate`) است. در صورت پرتاب شدن از یک Handler یا هر آنچه فراخوانی می‌کند، به HTTP Exception خود Nest، خطای `UNAUTHENTICATED` در GraphQL، یک `WsException` یا یک `RpcException` تبدیل می‌شود. فیلد `code` آن همان `errorCode` در Nest است. در HTTP و GraphQL، این مقدار روی Exception تنظیم می‌شود تا Exception Filter بتواند آن را از `exception.errorCode` بخواند. Nest آن را در Body یا برای GraphQL در `extensions.originalError` قرار می‌دهد. Payloadهای ws و rpc همان کلید `errorCode` را دارند. هر رد همراه با پیام، کد را مانند همیشه به‌عنوان `error` نیز ارسال می‌کند. `details` که یک شیء ساده است عیناً به‌عنوان `details` ارسال می‌شود؛ هیچ بخش دیگری از خطا (`cause` یا Stack) به Client نمی‌رسد. برای نمونه، `new AuthenticationError('Too many attempts', options)` با `too_many_attempts` به‌عنوان `code` و `retryAfter: 30` در `details` پاسخ زیر را می‌دهد:

```json
{"message":"Too many attempts","error":"too_many_attempts","statusCode":401,"errorCode":"too_many_attempts","details":{"retryAfter":30}}
```

| خطا | وضعیت | `errorCode` | `error` | زمان رخداد |
| --- | --- | --- | --- | --- |
| `AuthenticationError` | 401 | `code` آن در صورت وجود | در صورت وجود، همان `code` است. در غیر این صورت، اگر پیام وجود داشته باشد `Unauthorized` است و اگر پیامی نباشد، این فیلد ارسال نمی‌شود | Credentials نامعتبر یا `requireUser()` بدون کاربر (بدون پیام، بدون کد) |
| `JwtError` | 401 | ندارد | `Unauthorized` | Token بدقالب، با امضای نادرست، منقضی‌شده یا برای Issuer یا Audience دیگر |
| `RefreshTokenError` | 401 | ندارد | `Unauthorized` | Refresh Token نامعتبر، منقضی‌شده یا استفاده‌شدهٔ مجدد؛ `reason` مشخص می‌کند کدام |
| `MagicLinkError` | 401 | `not_this_browser` | `not_this_browser` | Magic Link در مرورگری غیر از مرورگر درخواست‌کننده باز شده یا کد آن در آنجا وارد شده است. همین خطا زمانی رخ می‌دهد که مرورگر درخواست‌کننده پیش از استفاده از لینک یا کد، پنج لینک جدیدتر درخواست کرده باشد |
| `PasswordResetError` | 401 | `not_this_browser` | `not_this_browser` | یک کد بازنشانی رمز عبور در مرورگری وارد شده که فاقد Transaction Cookie بازنشانی است |
| `MfaAlreadyEnrolledError` | 409 | ندارد | `Conflict` | `enroll()` بدون `replace: true` برای کاربری با Authenticator تأییدشده |
| `PasskeyError` | 401 | `passkey_refused` | `passkey_refused` | `verifyRegistration()` یک Passkey جدید را رد کرد؛ `reason` دلیل را می‌گوید |

هنگامی که هیچ Provider هیچ Credential را تشخیص ندهد، Guard با کد 401 و `missing_credentials` و بدون `error` پاسخ می‌دهد:

```json
{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}
```

این حالت شامل Request بدون Credentials، یک Session Cookie کهنه یا ناشناس (که به‌عنوان نداشتن Credential محسوب می‌شود تا Routeهای اختیاری به کار ادامه دهند) و Credentialهایی است که `providers` یک Route نمی‌پذیرد. Guard و `TokenService.issue()` همچنین هنگام نبود عامل دوم با 401 و `mfa_required` و روی Routeهای `verifiedEmail` با 403 و `email_unverified`، هر دو به‌صورت هم‌زمان در `errorCode` و `error`، پاسخ می‌دهند. Routeهای OIDC برای Callback نادرست یا جعلی کد 400، هنگام شکست اعتبارسنجی پاسخ Provider یا نبود Session واردشده در Link Flow کد 401، هنگام رد حساب توسط Resolver یا شروع Link Flow از سایت دیگر کد 403، برای نام Provider پیکربندی‌نشده کد 404، و هنگام در دسترس نبودن یا پیکربندی نادرست Provider مانند Endpoint غیر https یا مجموعه کلید غیرقابل بارگذاری کد 502 می‌دهند. `SignInService.signIn()` و `MagicLinkService.create()` به Request ارسال‌شده از Origin دیگر کد 403 می‌دهند و `PasswordResetService.request()` نیز تا زمانی که کدهای بازنشانی به مرورگر مقید باشند همین کار را می‌کند.
