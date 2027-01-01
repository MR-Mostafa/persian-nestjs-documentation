### افزودن ورود با Google به یک Node.js API

قابلیت Sign in with Google را با NestJS به یک Node.js API در TypeScript اضافه کنید: اعتبارسنجی Google ID Tokenها، اتصال امن حساب‌ها و صدور JWTهای اختصاصی API.

Notes API در آموزش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) ورود کاربران را با رمز عبور انجام می‌دهد. این آموزش ورود با Google را به آن اضافه می‌کند: اپلیکیشن وب یا موبایل یک **ID Token** از کتابخانهٔ ورود Google دریافت می‌کند و API آن را اعتبارسنجی می‌کند و با همان Access Token و Refresh Token مربوط به ورود با رمز عبور پاسخ می‌دهد. اعتبارسنجی بخش سادهٔ کار است. بخش دشوار، تصمیم‌گیری دربارهٔ این است که یک ورود با Google به کدام حساب تعلق دارد.

در پایان، این API کارهای زیر را انجام می‌دهد:

- Google ID Tokenها را با `JwtVerifier` از [`@nestjs/authentication`](/security/authentication) اعتبارسنجی می‌کند: امضا در برابر کلیدهای منتشرشدهٔ Google، Issuer، Audience و زمان انقضا.
- در نخستین ورود، یک حساب ایجاد می‌کند که در ورودهای بعدی از طریق شناسهٔ Google آن حساب پیدا می‌شود و هرگز بر اساس ایمیل آن جست‌وجو نمی‌شود.
- هرگز یک حساب دارای رمز عبور را در اختیار کسی نمی‌گذارد که با همان نشانی ایمیل از طریق Google وارد شود، و در عوض به مالک آن اجازه می‌دهد Google را به حساب خود متصل کند.
- هرگز آخرین روش ورود به یک حساب را قطع نمی‌کند.
- با استفاده از PostgreSQL و یک شبیه‌ساز Google ثابت می‌کند که ده درخواست هم‌زمان برای نخستین ورود، فقط یک حساب ایجاد می‌کنند.

در ادامه، Endpointهایی را که این آموزش اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/google` | [ورود با یک Google ID Token](/tutorials/google-login#ورود-با-یک-google-id-token) |
| `GET /me/identities`, `POST /me/identities/google`, `DELETE /me/identities/google` | [اتصال Google به یک حساب موجود](/tutorials/google-login#اتصال-google-به-یک-حساب-موجود) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-google-login](https://github.com/nestjs/example-google-login) قرار دارد.

#### شروع از Notes API

این آموزش ادامهٔ برنامهٔ تکمیل‌شدهٔ آموزش JWT (از جمله بخش یادداشت‌ها) است: کاربران برای دسترسی به آن‌ها وارد می‌شوند. اگر آن را ساخته‌اید، در همان پروژه و پایگاه‌دادهٔ آن ادامه دهید. در غیر این صورت، پروژه را با پکیج‌های آموزش JWT ایجاد کنید:

```bash
$ npm i -g @nestjs/cli
$ nest new notes-api --minimal
$ cd notes-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite @electric-sql/pglite
```

سپس این موارد را عیناً از [آموزش تکمیل‌شدهٔ JWT](/tutorials/rest-api-jwt-authentication) بردارید:

- کل `src/` (از جمله `src/notes/`) و کل `test/`
- پوشهٔ `drizzle/` همراه با دو Migration آن، `drizzle.config.ts` و `vitest.config.e2e.ts`
- Script مربوط به `test:e2e` در `package.json` و فایل `.env` همراه با `DATABASE_URL` و `JWT_SECRET` آن برای Container پایگاه‌دادهٔ PostgreSQL در آموزش JWT

Migrationها را نگه دارید: این آموزش سومین Migration را به همان پایگاه‌داده اضافه می‌کند. روی یک پایگاه‌دادهٔ جدید، ابتدا آن‌ها را اعمال کنید. اگر `drizzle-kit` پاسخ داد که یک `snapshot.json` «is not of the latest version» است، یعنی Migrationها با یکی از Release Candidateهای قدیمی‌تر این ابزار ساخته شده‌اند: دستور `drizzle-kit up` آن‌ها را ارتقا می‌دهد.

```bash
$ npx drizzle-kit up
$ npx drizzle-kit migrate
```

#### نحوهٔ کارکرد ورود با Google برای یک API

کتابخانه‌های Google ورود کاربر را در سمت Client انجام می‌دهند: [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/overview) در وب، [Credential Manager](https://developer.android.com/identity/sign-in/credential-manager-siwg) در Android و Google Sign-In در iOS. آن‌ها یک ID Token به Client تحویل می‌دهند: یک JWT امضاشده توسط Google، که حساب Google (`sub`)، ایمیل آن، وضعیت تأیید ایمیل از سوی Google (`email_verified`) و OAuth Client مقصد آن (`aud`) را مشخص می‌کند. Client آن را یک بار به API ارسال می‌کند و پس از آن از Tokenهای خود API استفاده می‌کند. API فقط کلیدهای عمومی Google را دریافت می‌کند و به هیچ Client Secret نیازی ندارد.

> info **نکته** اگر یک وب‌اپلیکیشن Server-Rendered وضعیت ورود کاربران را در یک Session Cookie نگه می‌دارد، [فرایند Redirect](/security/authentication#add-sign-in-with-google) در فصل Authentication گزینهٔ بهتری است؛ در این فرایند، مرورگر به Google می‌رود و برمی‌گردد. آن روش همیشه ورود را از طریق Session انجام می‌دهد و به همین دلیل این API مبتنی بر Bearer Token از آن استفاده نمی‌کند.

#### راه‌اندازی یک Google OAuth Client

ID Tokenها برای یکی از OAuth Clientهای شما در [Google Cloud console](https://console.cloud.google.com/) صادر می‌شوند:

1. در **Google Auth Platform**، صفحهٔ **Branding** را پر کنید: نام اپلیکیشن، یک ایمیل پشتیبانی، صفحهٔ اصلی و سیاست حفظ حریم خصوصی.
2. در صفحهٔ **Clients**، یک Client از نوع **Web application** ایجاد کنید.
3. زیر **Authorized JavaScript origins**، Originهای وب‌اپلیکیشنی را که دکمه را نمایش می‌دهد اضافه کنید، مانند `https://app.example.com`. برای توسعهٔ محلی، هر دو مقدار `http://localhost` و `http://localhost:5173` را با Port وب‌اپلیکیشن خود اضافه کنید. دکمه از طریق Callback در JavaScript پاسخ را برمی‌گرداند، بنابراین به هیچ Redirect URI نیازی ندارد.
4. Client ID را که به `.apps.googleusercontent.com` ختم می‌شود کپی کنید. API به Secret نیازی ندارد.

اپلیکیشن‌های موبایل در همان پروژه Clientهای اختصاصی خودشان را می‌گیرند، همان‌طور که راهنمای Google برای هر پلتفرم توضیح می‌دهد. Credential Manager در Android، Tokenها را برای Client ID **وب** (`setServerClientId()`) درخواست می‌کند، بنابراین آن‌ها Client وب را به‌عنوان Audience خود مشخص می‌کنند. هر Client ID دیگری را که Tokenهای اپلیکیشن‌های شما برای آن صادر می‌شوند در کنار Client وب فهرست کنید.

> warning **هشدار** این آموزش بدون ورود واقعی با Google نوشته و آزمایش شده است. هر ID Token در ادامه توسط یک شبیه‌ساز برای Google و با Claimهای Google امضا شده است، مانند بخش [Test کردن](/tutorials/google-login#test-کردن). مراحل کنسول مطابق با مستندات Google در زمان نگارش است. Verifier در برابر مجموعهٔ کلیدهای واقعی Google نیز اجرا شد و Tokenهای شبیه‌ساز را رد کرد.

Client IDها با جداکنندهٔ ویرگول در `.env` قرار می‌گیرند:

```bash
# Every OAuth client whose ID tokens the API accepts: the web client, then any mobile ones.
GOOGLE_CLIENT_IDS=1234567890-web.apps.googleusercontent.com
```

Schema پیکربندی دست‌کم یک مورد را الزامی می‌داند، بنابراین نبود ID، برنامه را هنگام راه‌اندازی متوقف می‌کند. URL کلیدهای Google مقدار پیش‌فرض دارد که فقط Testها آن را تغییر می‌دهند:

```typescript
@@filename(src/config)
// ...
export const envSchema = z.object({
  // ...
  // The OAuth client IDs whose Google ID tokens the API accepts, comma-separated.
  GOOGLE_CLIENT_IDS: z
    .string()
    .transform((value) => value.split(',').map((id) => id.trim()).filter(Boolean))
    .pipe(z.array(z.string()).min(1)),
  // Google's signing keys. The tests serve their own.
  GOOGLE_JWKS_URL: z.url().default('https://www.googleapis.com/oauth2/v3/certs'),
});
// ...
```

#### ذخیرهٔ هویت‌ها، نه ایمیل‌ها

Google هر حساب را با Claim `sub` شناسایی می‌کند و هرگز همان شناسه را به حساب دیگری اختصاص نمی‌دهد. ایمیل یک حساب می‌تواند تغییر کند و یک نشانی می‌تواند بعدها متعلق به حساب Google دیگری شود. بنابراین پیوند میان یک حساب Google و یک کاربر، در ردیفی جداگانه ذخیره می‌شود. کلید این ردیف از Provider و شناسه‌ای تشکیل می‌شود که Provider به آن حساب اختصاص داده است. کاربری که از طریق Google ساخته می‌شود هیچ رمز عبوری ندارد:

```typescript
@@filename(src/database/schema)
import { boolean, index, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  // Null for an account created by signing in with Google.
  passwordHash: text('password_hash'),
  createdAt: at('created_at').notNull().defaultNow(),
});

// The accounts at other providers that sign a user in, found by the provider's id for them.
export const identities = pgTable(
  'identities',
  {
    provider: text('provider').notNull(),
    // Google's `sub`: stable for the life of the Google account, unlike its email.
    subject: text('subject').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // The address the provider reported, for display only.
    email: text('email'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    // One user per provider account: two first sign-ins can't create two users.
    primaryKey({ columns: [table.provider, table.subject] }),
    // One account per provider for each user.
    unique('identities_user_id_provider_key').on(table.userId, table.provider),
  ],
);

// ...
export type Note = typeof notes.$inferSelect;
export type Identity = typeof identities.$inferSelect;
```

Primary Key تضمین می‌کند که PostgreSQL صرف‌نظر از عملکرد کد، هرگز اجازه ندهد با یک حساب Google به دو حساب کاربری وارد شوید. قید یکتا به هر کاربر حداکثر یک حساب Google می‌دهد، بنابراین `DELETE /me/identities/google` دقیقاً یک پیوند را مشخص می‌کند. ایمیل موجود در `identities` فقط به کاربر نشان می‌دهد کدام حساب متصل است؛ هیچ جست‌وجویی بر اساس آن انجام نمی‌شود.

Migration را بسازید و اعمال کنید. این Migration ستون `password_hash` را Nullable می‌کند و جدول را می‌سازد؛ کاربران موجود رمز عبور خود را حفظ می‌کنند:

```bash
$ npx drizzle-kit generate --name=identities
$ npx drizzle-kit migrate
```

Users Repository یک کاربر را بر اساس هویت پیدا می‌کند و یک کاربر Google را همراه با هویتش در یک Transaction ایجاد می‌کند:

```typescript
@@filename(src/users/users.repository)
import { and, eq } from 'drizzle-orm';
import { identities, users } from '../database/schema.js';
// ...

  /** For password sign-in only. `passwordHash` is null for an account created with Google. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
    // ...
  }

  /** The user that a provider's account signs in. */
  async findByIdentity(provider: string, subject: string): Promise<User | null> {
    const [user] = await this.db
      .select(columns)
      .from(identities)
      .innerJoin(users, eq(users.id, identities.userId))
      .where(and(eq(identities.provider, provider), eq(identities.subject, subject)));
    return user ?? null;
  }

  /** A new user without a password, linked to a provider's account, or `null` when the email is taken. */
  createWithIdentity(email: string, provider: string, subject: string): Promise<User | null> {
    return this.db.transaction(async (tx) => {
      // A concurrent insert of the same email makes this wait for its transaction,
      // and then insert nothing if that one committed.
      const [user] = await tx
        .insert(users)
        .values({ email: normalize(email) })
        .onConflictDoNothing({ target: users.email })
        .returning(columns);
      if (!user) {
        return null;
      }
      await tx.insert(identities).values({ provider, subject, userId: user.id, email });
      return user;
    });
  }
```

در صورت تکراری بودن ایمیل، `ON CONFLICT DO NOTHING` هیچ ردیفی برنمی‌گرداند و فراخوانی‌کننده تصمیم می‌گیرد این موضوع چه معنایی دارد. در مقابل، یک خطای Unique Violation، Transaction را لغو می‌کرد و پاسخ 500 می‌داد.

کاربری که رمز عبور ندارد هرگز نباید بتواند با رمز عبور وارد شود. `PasswordHasher.verify()` از قبل نبود Hash را مدیریت می‌کند: یک Hash ساختگی را بررسی می‌کند و مانند ایمیل ناشناس `false` برمی‌گرداند. `CredentialsService.verify()` فقط به بررسی‌ای نیاز دارد که اکنون TypeScript می‌خواهد:

```typescript
@@filename(src/auth/credentials.service)
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(email);
    // With no account, verify() checks a dummy hash, so the response
    // time doesn't reveal which emails are registered.
    // The same goes for an account created with Google, which has no password.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found?.passwordHash) {
      return null;
    }
    // ...
  }
```

ورود با رمز عبور به یک حساب Google همان پاسخ 401 را، در همان مدت‌زمان، دریافت می‌کند که برای یک نشانی ثبت‌نشده برگردانده می‌شود.

#### اعتبارسنجی یک Google ID Token

Google کلیدهای امضای خود را به‌صورت JSON Web Key Set (JWKS) منتشر می‌کند. `JwksClient` آن را دریافت و Cache می‌کند و هنگامی که یک Token به کلیدی اشاره کند که نمی‌شناسد، دوباره آن را دریافت می‌کند (Google کلیدهای خود را Rotate می‌کند). `JwtVerifier` امضا را در برابر آن و همچنین Issuer، Audience و زمان انقضا بررسی می‌کند. این همان Verifier مورد استفادهٔ `JwtBearerProvider` برای Tokenهای یک Issuer دیگر است (بخش [صدور Token برای اپلیکیشن موبایل](/security/authentication#صدور-token-برای-اپلیکیشن-موبایل) را ببینید):

```typescript
@@filename(src/auth/google-id-token.verifier)
import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwksClient, JwtError, JwtVerifier } from '@nestjs/authentication';
import type { Env } from '../config.js';

/** What the API takes from a verified Google ID token. */
export interface GoogleAccount {
  /** Google's id for the account: stable, never reused. */
  subject: string;
  email?: string;
  /** Whether Google verified that the account owns `email`. */
  emailVerified: boolean;
}

// Google documents both values of `iss` for its ID tokens.
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

@Injectable()
export class GoogleIdTokenVerifier {
  private readonly logger = new Logger(GoogleIdTokenVerifier.name);
  private readonly verifier: JwtVerifier;

  constructor(config: ConfigService<Env, true>) {
    this.verifier = new JwtVerifier({
      jwks: new JwksClient(config.get('GOOGLE_JWKS_URL', { infer: true })),
      // A token must name one of them.
      issuer: GOOGLE_ISSUERS,
      // Tokens issued to any other client of Google's are refused.
      audience: config.get('GOOGLE_CLIENT_IDS', { infer: true }),
      required: ['exp', 'sub'],
      // Google's clock and this server's are never quite the same.
      clockTolerance: '30s',
    });
  }

  async verify(idToken: string): Promise<GoogleAccount> {
    try {
      const claims = await this.verifier.verify(idToken);
      return {
        subject: claims.sub!,
        email: typeof claims.email === 'string' ? claims.email : undefined,
        emailVerified: claims.email_verified === true,
      };
    } catch (error) {
      if (error instanceof JwtError) {
        throw new UnauthorizedException(`Invalid Google ID token: ${error.message}`);
      }
      // Google's keys couldn't be fetched: not the client's fault, and worth retrying.
      this.logger.error('Google ID token verification failed', error);
      throw new ServiceUnavailableException('Google sign-in is unavailable');
    }
  }
}
```

- **Audience همان Client IDهای شماست.** Google، ID Tokenهای همهٔ برنامه‌ها را با همان کلیدها امضا می‌کند. بدون این بررسی، Token ارسالی مرورگر کاربر به سایت دیگری او را اینجا وارد می‌کرد؛ به همین دلیل `JwtVerifier` یک `jwks` بدون `audience` را رد می‌کند.
- **هر دو Issuer متعلق به Google.** Google هر دو مقدار `https://accounts.google.com` و `accounts.google.com` را به‌عنوان `iss` یک ID Token مستند کرده است. گزینهٔ `issuer` فهرستی از مقادیر مجاز را می‌پذیرد (در `@nestjs/authentication` نسخهٔ 0.1.8 و بالاتر) و هر Token با Issuer دیگر رد می‌شود.
- **برای Token نامعتبر پاسخ 401 و برای قطعی سرویس پاسخ 503 برمی‌گردد.** یک `JwtError` مشخص می‌کند چرا اعتبارسنجی Token ناموفق بوده است. وقتی کلیدهای Google قابل دریافت نیستند، بهتر است Client به‌جای خارج کردن کاربر از حساب، بعداً دوباره تلاش کند.

> info **نکته** یک ID Token حدود یک ساعت معتبر است و هر کسی که از آن کپی بگیرد، تا پایان این مدت می‌تواند آن را اینجا مبادله کند. کتابخانه‌های Google مقدار `nonce` را که شما تعیین می‌کنید، در Token قرار می‌دهند (گزینهٔ `nonce` در فراخوانی وب `initialize()` و `setNonce()` در Android). اگر API به ازای هر ورود یک Nonce تصادفی صادر کند و هر کدام را تنها یک بار بپذیرد، جلوی Replay را می‌گیرد؛ `verify()` همهٔ Claimها را برمی‌گرداند، بنابراین برای این بررسی کافی است مقدار `claims.nonce` را مقایسه کنید. این کار به یک Endpoint و جدول اختصاصی نیاز دارد؛ ازاین‌رو این آموزش آن را کنار گذاشته است.

#### ورود با یک Google ID Token

یک Token اعتبارسنجی‌شده به یکی از سه حالت منجر می‌شود: حساب Google از قبل به یک کاربر متصل است، متصل نیست و نشانی ایمیل آن آزاد است، یا متصل نیست و نشانی متعلق به یک حساب است:

```typescript
@@filename(src/auth/google-sign-in.service)
import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import type { GoogleAccount } from './google-id-token.verifier.js';

@Injectable()
export class GoogleSignInService {
  constructor(private readonly usersRepository: UsersRepository) {}

  /** The user a Google account signs in, created on its first sign-in. */
  async signIn(google: GoogleAccount): Promise<User> {
    const linked = await this.usersRepository.findByIdentity('google', google.subject);
    if (linked) {
      return linked;
    }
    // A first sign-in. The email becomes the account's, so it must be one Google verified.
    if (!google.email || !google.emailVerified) {
      throw new ForbiddenException('Google has not verified the email address of this account');
    }
    const created = await this.usersRepository.createWithIdentity(google.email, 'google', google.subject);
    if (created) {
      return created;
    }
    // The email is taken. A concurrent first sign-in with this Google account may have
    // just taken it, and then that user is this one.
    const raced = await this.usersRepository.findByIdentity('google', google.subject);
    if (raced) {
      return raced;
    }
    // Someone signed up with this email and a password. Linking now would let them in too.
    throw new ConflictException({
      message: 'An account with this email exists: sign in with its password, then connect Google',
      error: 'Conflict',
      statusCode: 409,
      errorCode: 'link_required',
    });
  }
}
```

اگر کاربر قبلاً با آن حساب Google وارد شده باشد، صرف‌نظر از ایمیل فعلی حساب Google، به همان حساب کاربری قبلی وارد می‌شود. در نخستین ورود، فقط در صورتی حساب کاربری ساخته می‌شود که Google نشانی ایمیل را تأیید کرده باشد. نشانی تأییدنشده ممکن است متعلق به فرد دیگری باشد، بنابراین API در این حالت پاسخ 403 می‌دهد.

##### جلوگیری از Account Pre-Hijacking

اتصال بر اساس نشانی ایمیل، در اینجا حساب‌ها را در اختیار مهاجمان قرار می‌دهد، زیرا آموزش JWT هرگز بررسی نمی‌کند که کاربران واقعاً مالک نشانی‌ای هستند که با آن ثبت‌نام می‌کنند. فردی ابتدا با `ada@gmail.com` و رمز عبور دلخواه خود ثبت‌نام می‌کند. وقتی Ada بعدها با Google وارد شود، وارد همان حساب می‌شود، یادداشت‌هایش را در آن نگه می‌دارد و مهاجم همچنان رمز عبور را خواهد داشت. این همان Account Pre-Hijacking است.

بنابراین API در پاسخ به چنین درخواستی کد 409 را با `errorCode` برابر `link_required` برمی‌گرداند: Client از کاربر می‌خواهد با رمز عبور خود وارد شود و سپس Google را متصل کند. این پاسخ آشکار می‌کند که آن نشانی یک حساب دارد، اما فقط برای کسی که Google مالکیت آن نشانی را برایش تأیید کرده است. اگر مالک هرگز آن رمز عبور را تنظیم نکرده باشد، فرد دیگری این کار را کرده و [بازنشانی رمز عبور](/security/authentication#reset-forgotten-passwords) حساب را به مالک نشانی برمی‌گرداند. اگر API [نشانی‌های ایمیل را تأیید کند](/security/authentication#verify-email-addresses)، می‌تواند حساب‌هایی را که هر دو طرف نشانی آن‌ها را تأیید کرده‌اند به هم متصل کند، همان‌طور که در فصل Authentication انجام شده است.

##### دو درخواست هم‌زمان برای نخستین ورود

با دوبار کلیک، دو Request برای نخستین ورود با یک حساب Google ارسال می‌شود. هیچ‌یک از دو Request هویتی پیدا نمی‌کند و هر دو سعی می‌کنند کاربری با همان ایمیل درج کنند. PostgreSQL اجرای دستور درج دوم را تا پایان Transaction اول به تعویق می‌اندازد و سپس چیزی درج نمی‌کند. Request دوم دوباره هویت را می‌خواند و وارد حساب کاربری‌ای می‌شود که Request اول ساخته است. اگر هویت دوباره خوانده نمی‌شد، API پاسخ 409 می‌داد، گویی فرد غریبه‌ای مالک آن نشانی است.

##### Route

در بدنهٔ Request، ID Token با نام `credential` ارسال می‌شود؛ همان نامی که کتابخانهٔ وب Google به کار می‌برد:

```typescript
@@filename(src/auth/auth.schemas)
// ...
// What Google's sign-in libraries hand the client: a signed JWT, a little over 1 KB.
const credential = z.string().min(1).max(4096);

export const googleSignInSchema = z.object({ credential });
export type GoogleSignInDto = z.infer<typeof googleSignInSchema>;

export const connectGoogleSchema = z.object({ credential, password: z.string().max(128) });
export type ConnectGoogleDto = z.infer<typeof connectGoogleSchema>;
```

Controller، Token را اعتبارسنجی می‌کند، کاربر را پیدا می‌کند و با `TokenService`، Tokenها را صادر می‌کند، همان‌طور که `POST /auth/token` انجام می‌دهد:

```typescript
@@filename(src/auth/google-auth.controller)
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import { ApiSecurity } from '@nestjs/swagger';
import { Throttle, minutes } from '@nestjs/throttler';
import { googleSignInSchema, type GoogleSignInDto } from './auth.schemas.js';
import { GoogleIdTokenVerifier } from './google-id-token.verifier.js';
import { GoogleSignInService } from './google-sign-in.service.js';

@Public()
@ApiSecurity({})
@Controller('auth/google')
export class GoogleAuthController {
  constructor(
    private readonly googleIdTokenVerifier: GoogleIdTokenVerifier,
    private readonly googleSignInService: GoogleSignInService,
    private readonly tokenService: TokenService,
  ) {}

  // The same tokens as POST /auth/token, for a Google ID token.
  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  @Post()
  @HttpCode(200)
  async signIn(@Body({ schema: googleSignInSchema }) body: GoogleSignInDto) {
    const google = await this.googleIdTokenVerifier.verify(body.credential);
    const user = await this.googleSignInService.signIn(google);
    return this.tokenService.issue(user.id, { method: 'oidc:google' });
  }
}
```

Tokenها متعلق به خود API هستند، بنابراین برای Routeهای یادداشت‌ها و `POST /auth/token/refresh` تفاوتی ندارد که کاربر چگونه وارد شده است. این Route، Rate Limit اختصاصی خودش را دارد، زیرا برای اعمال محدودیت `account`، تعداد Requestها به ازای هر ایمیل موجود در بدنهٔ Request شمرده می‌شود و این بدنه هیچ ایمیلی ندارد. یک ID Token نوعی Credential است، پس `credential` را به فهرست `redact` مربوط به Logger در `main.ts` اضافه کنید:

```typescript
@@filename(src/main)
// ...
  logger: new ConsoleLogger({
    // ...
    redact: ['password', 'authorization', 'accessToken', 'refreshToken', 'credential'],
  }),
// ...
```

در بخش بعدی می‌بینید چه مواردی را باید در Module ثبت کنید.

#### اتصال Google به یک حساب موجود

کاربر واردشده، Google را از صفحهٔ حساب خود متصل می‌کند: وب‌اپلیکیشن همان دکمه را نمایش می‌دهد و ID Token را به `POST /me/identities/google` می‌فرستد. نیازی به تطابق ایمیل نیست، زیرا Access Token مالکیت حساب و ID Token مالکیت حساب Google را اثبات می‌کنند. اما رمز عبور لازم است: اتصال، یک راه ورود ماندگار اضافه می‌کند و یک Access Token سرقت‌شده با اعتبار 15 دقیقه‌ای نباید برای افزودن حساب Google مهاجم کافی باشد. Repository فهرست هویت‌ها را برمی‌گرداند و اتصال آن‌ها به حساب کاربری یا قطع این اتصال را انجام می‌دهد:

```typescript
@@filename(src/users/identities.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, exists, isNotNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { identities, users, type Identity } from '../database/schema.js';

export type ConnectedAccount = Pick<Identity, 'provider' | 'email' | 'createdAt'>;

const columns = { provider: identities.provider, email: identities.email, createdAt: identities.createdAt };

/** The provider accounts connected to a user. */
@Injectable()
export class IdentitiesRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  list(userId: string): Promise<ConnectedAccount[]> {
    return this.db.select(columns).from(identities).where(eq(identities.userId, userId)).orderBy(asc(identities.provider));
  }

  /** Whose the provider account is: the user it is linked to, or `undefined`. */
  async ownerOf(provider: string, subject: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ userId: identities.userId })
      .from(identities)
      .where(and(eq(identities.provider, provider), eq(identities.subject, subject)));
    return row?.userId;
  }

  /** Whether the link was made: not when the provider account, or the user's account at the provider, is linked already. */
  async link(userId: string, provider: string, subject: string, email?: string): Promise<boolean> {
    // The constraints decide, so of two concurrent links of one account, one succeeds.
    const linked = await this.db
      .insert(identities)
      .values({ userId, provider, subject, email })
      .onConflictDoNothing()
      .returning({ provider: identities.provider });
    return linked.length > 0;
  }

  /** Whether the link was removed. Never the user's last way to sign in: a user without a password keeps it. */
  async unlink(userId: string, provider: string): Promise<boolean> {
    const hasPassword = this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), isNotNull(users.passwordHash)));
    // One statement: the check and the delete can't be separated by another request.
    const removed = await this.db
      .delete(identities)
      .where(and(eq(identities.userId, userId), eq(identities.provider, provider), exists(hasPassword)))
      .returning({ provider: identities.provider });
    return removed.length > 0;
  }
}
```

`UsersModule` آن را فراهم می‌کند و همراه با `UsersRepository` Export می‌کند:

```typescript
@@filename(src/users/users.module)
import { Module } from '@nestjs/common';
import { IdentitiesRepository } from './identities.repository.js';
import { MeController } from './me.controller.js';
import { UsersRepository } from './users.repository.js';

@Module({
  controllers: [MeController],
  providers: [UsersRepository, IdentitiesRepository],
  exports: [UsersRepository, IdentitiesRepository],
})
export class UsersModule {}
```

Service رمز عبور را بررسی می‌کند و نتیجهٔ تغییرات دستورها را به پاسخ تبدیل می‌کند:

```typescript
@@filename(src/auth/identities.service)
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '../users/user.js';
import { IdentitiesRepository } from '../users/identities.repository.js';
import { CredentialsService } from './credentials.service.js';
import type { GoogleAccount } from './google-id-token.verifier.js';

@Injectable()
export class IdentitiesService {
  constructor(
    private readonly identitiesRepository: IdentitiesRepository,
    private readonly credentialsService: CredentialsService,
  ) {}

  /** Links a Google account to a signed-in user who confirmed their password. */
  async connectGoogle(user: User, password: string, google: GoogleAccount): Promise<void> {
    if (!(await this.credentialsService.verify(user.email, password))) {
      throw new ForbiddenException('Wrong password');
    }
    if (await this.identitiesRepository.link(user.id, 'google', google.subject, google.email)) {
      return;
    }
    // Not linked: the Google account is this user's already (a retry), someone else's,
    // or this user has another one.
    const owner = await this.identitiesRepository.ownerOf('google', google.subject);
    if (owner !== user.id) {
      throw new ConflictException(
        owner ? 'This Google account is connected to another account' : 'Disconnect your other Google account first',
      );
    }
  }

  async disconnectGoogle(userId: string): Promise<void> {
    if (await this.identitiesRepository.unlink(userId, 'google')) {
      return;
    }
    const accounts = await this.identitiesRepository.list(userId);
    if (!accounts.some(({ provider }) => provider === 'google')) {
      throw new NotFoundException('Google is not connected');
    }
    throw new ConflictException('Google is the only way to sign in to this account');
  }
}
```

- **نتیجه را عملیات درج تعیین می‌کند.** اگر ابتدا داده‌ها را می‌خواندیم و بعد بررسی می‌کردیم، دو کاربری که هم‌زمان یک حساب Google را متصل می‌کنند هر دو از این بررسی عبور می‌کردند. اما به‌دلیل وجود Primary Key فقط یکی از دو عملیات درج موفق می‌شود. پس از رد شدن درج، داده‌ها را فقط برای تعیین پاسخ مناسب می‌خوانیم.
- **رمز عبور اشتباه 403 است.** پاسخ 401 به Client می‌گوید که Access Token آن نامعتبر است و باید کاربر را خارج کند.
- **آخرین راه ورود باقی می‌ماند.** قطع کردن اتصال Google از کاربری که رمز عبور ندارد، دسترسی او را به یادداشت‌هایش مسدود می‌کند. این شرط بخشی از `DELETE` است تا هیچ چیز در میانه تغییر نکند و چنین کاربری پاسخ 409 می‌گیرد.

Controller مانند `GET /me` پشت Global Authentication Guard قرار دارد:

```typescript
@@filename(src/auth/identities.controller)
import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import type { User } from '../users/user.js';
import { IdentitiesRepository } from '../users/identities.repository.js';
import { connectGoogleSchema, type ConnectGoogleDto } from './auth.schemas.js';
import { GoogleIdTokenVerifier } from './google-id-token.verifier.js';
import { IdentitiesService } from './identities.service.js';

@Controller('me/identities')
export class IdentitiesController {
  constructor(
    private readonly identitiesRepository: IdentitiesRepository,
    private readonly googleIdTokenVerifier: GoogleIdTokenVerifier,
    private readonly identitiesService: IdentitiesService,
  ) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.identitiesRepository.list(userId);
  }

  // It checks a password, so it's limited like sign-in.
  @Throttle({ default: { limit: 5, ttl: minutes(15) } })
  @Post('google')
  @HttpCode(204)
  async connect(@CurrentUser() user: User, @Body({ schema: connectGoogleSchema }) body: ConnectGoogleDto) {
    const google = await this.googleIdTokenVerifier.verify(body.credential);
    await this.identitiesService.connectGoogle(user, body.password, google);
  }

  @Delete('google')
  @HttpCode(204)
  disconnect(@CurrentUser('id') userId: string) {
    return this.identitiesService.disconnectGoogle(userId);
  }
}
```

هر دو Controller و Providerهای جدید را در `AuthModule` ثبت کنید:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleRefreshTokenStore } from './drizzle-refresh-token.store.js';
import { GoogleAuthController } from './google-auth.controller.js';
import { GoogleIdTokenVerifier } from './google-id-token.verifier.js';
import { GoogleSignInService } from './google-sign-in.service.js';
import { IdentitiesController } from './identities.controller.js';
import { IdentitiesService } from './identities.service.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController, GoogleAuthController, IdentitiesController],
  providers: [
    JwtAuth,
    CredentialsService,
    DrizzleRefreshTokenStore,
    GoogleIdTokenVerifier,
    GoogleSignInService,
    IdentitiesService,
  ],
})
export class AuthModule {}
```

#### افزودن دکمهٔ Sign in with Google

در وب، Google Identity Services دکمه را Render می‌کند، ورود کاربر را انجام می‌دهد و Function شما را با ID Token فراخوانی می‌کند. یک صفحهٔ حداقلی از وب‌اپلیکیشن آن را به API ارسال می‌کند:

```html
@@filename(web/index.html)
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Notes: sign in</title>
    <script src="https://accounts.google.com/gsi/client" async></script>
  </head>
  <body>
    <div id="google-button"></div>
    <p id="status"></p>
    <script>
      const API_URL = 'http://localhost:3000';
      const GOOGLE_CLIENT_ID = 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';
      const status = document.getElementById('status');

      // Google calls this with the ID token, as `credential`, once the user picks an account.
      async function signIn({ credential }) {
        const res = await fetch(`${API_URL}/auth/google`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ credential }),
        });
        const body = await res.json();
        if (!res.ok) {
          // 409 with errorCode "link_required": show the password form, then connect Google.
          status.textContent = body.message;
          return;
        }
        // Keep the tokens in memory, and send the access token as a bearer token.
        const me = await fetch(`${API_URL}/me`, { headers: { authorization: `Bearer ${body.accessToken}` } });
        status.textContent = `Signed in as ${(await me.json()).email}`;
      }

      window.onload = () => {
        google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: signIn });
        google.accounts.id.renderButton(document.getElementById('google-button'), { theme: 'outline', size: 'large' });
      };
    </script>
  </body>
</html>
```

این صفحه متعلق به وب‌اپلیکیشن و روی Origin اختصاصی خودش است: [Headerهای امنیتی](/tutorials/rest-api-jwt-authentication#set-security-headers-and-cors) API تنها به Scriptهای خود API اجازه می‌دهند و نه Script و نه Popup متعلق به Google جزو آن‌ها نیستند. آن را روی یکی از Originهایی که Google Client فهرست کرده است، با هر Static File Server ارائه دهید:

```bash
$ python3 -m http.server 5173 -d web
```

API تنها Requestهای مرورگر از `CORS_ORIGINS` را می‌پذیرد، پس آن Origin را به `.env` اضافه کنید:

```bash
CORS_ORIGINS=http://localhost:5173
```

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start
```

ID Tokenهای این نشست توسط یک Script کوچک تولید شده‌اند که همان کار Testها را انجام می‌دهد: مجموعهٔ کلیدهای خود را روی یک Port محلی که `GOOGLE_JWKS_URL` به آن اشاره داشت ارائه کرد و Tokenهایی با Claimهای Google امضا کرد که برخی از آن‌ها عمداً اشتباه بودند. با یک Client واقعی، `credential` را در Callback دکمه Log کنید. نخستین ورود حساب را می‌سازد و با Tokenهای API پاسخ می‌دهد (اینجا و در ادامه کوتاه شده‌اند):

```bash
$ ADA_ID_TOKEN=eyJhbGciOiJSUzI1NiIs...
$ curl localhost:3000/auth/google --json "{\"credential\":\"$ADA_ID_TOKEN\"}"
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"0-dGAu7qrLSPwU-J...","expiresIn":900}
```

این Access Token درست مثل Access Token حاصل از ورود با رمز عبور کار می‌کند. حساب رمز عبور ندارد و نمی‌توان اتصال Google را به آن قطع کرد:

```bash
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ curl localhost:3000/notes -H "$ADA" --json '{"title":"Signed in with Google"}'
{"id":"b17693fc-a303-4e64-9367-76fa453ad921","ownerId":"8fe2d2a6-8f15-4398-8356-e6360603446d","title":"Signed in with Google","body":"","createdAt":"2026-11-23T18:50:09.352Z","updatedAt":"2026-11-23T18:50:09.352Z"}
$ curl localhost:3000/me/identities -H "$ADA"
[{"provider":"google","email":"ada@gmail.com","createdAt":"2026-11-23T18:50:09.289Z"}]
$ curl localhost:3000/auth/token --json '{"email":"ada@gmail.com","password":"correct horse battery"}'
{"message":"Invalid email or password","error":"Unauthorized","statusCode":401}
$ curl -X DELETE localhost:3000/me/identities/google -H "$ADA"
{"message":"Google is the only way to sign in to this account","error":"Conflict","statusCode":409}
```

Bob با یک رمز عبور ثبت‌نام کرده است. وقتی برای نخستین بار با Google و همان نشانی ایمیل وارد می‌شود، حساب Google او به حساب کاربری‌اش متصل نمی‌شود. پس از ورود با رمز عبور، Google را به حسابش متصل می‌کند و از آن پس می‌تواند با Google وارد شود:

```bash
$ BOB_ID_TOKEN=eyJhbGciOiJSUzI1NiIs...
$ curl -i localhost:3000/auth/google --json "{\"credential\":\"$BOB_ID_TOKEN\"}"
HTTP/1.1 409 Conflict
{"message":"An account with this email exists: sign in with its password, then connect Google","error":"Conflict","statusCode":409,"errorCode":"link_required"}
$ BOB="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ curl localhost:3000/me/identities/google -H "$BOB" --json "{\"credential\":\"$BOB_ID_TOKEN\",\"password\":\"wrong\"}"
{"message":"Wrong password","error":"Forbidden","statusCode":403}
$ curl -i localhost:3000/me/identities/google -H "$BOB" --json "{\"credential\":\"$BOB_ID_TOKEN\",\"password\":\"correct horse battery\"}"
HTTP/1.1 204 No Content
$ curl localhost:3000/auth/google --json "{\"credential\":\"$BOB_ID_TOKEN\"}"
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"i0yexhWtKTqHsjxJ...","expiresIn":900}
```

یک Token صادرشده برای Client دیگر، یک Token جعلی و یک Token با نشانی ایمیلی که Google تأیید نکرده است:

```bash
$ curl localhost:3000/auth/google --json "{\"credential\":\"$OTHER_CLIENTS_ID_TOKEN\"}"
{"message":"Invalid Google ID token: unexpected audience","error":"Unauthorized","statusCode":401}
$ curl localhost:3000/auth/google --json "{\"credential\":\"$FORGED_ID_TOKEN\"}"
{"message":"Invalid Google ID token: invalid signature","error":"Unauthorized","statusCode":401}
$ curl localhost:3000/auth/google --json "{\"credential\":\"$UNVERIFIED_EMAIL_ID_TOKEN\"}"
{"message":"Google has not verified the email address of this account","error":"Forbidden","statusCode":403}
```

پس از راه‌اندازی مجدد با مقدار پیش‌فرض `GOOGLE_JWKS_URL` (مجموعهٔ کلیدهای واقعی Google)، API، Token شبیه‌ساز را که به کلیدی اشاره دارد که Google ندارد رد می‌کند:

```bash
$ curl localhost:3000/auth/google --json "{\"credential\":\"$ADA_ID_TOKEN\"}"
{"message":"Invalid Google ID token: no matching key","error":"Unauthorized","statusCode":401}
```

با مجموعهٔ کلیدهایی که قابل دریافت نیستند (در اینجا یک `GOOGLE_JWKS_URL` با Port بدون سرویس شنونده)، پاسخ 503 است:

```bash
$ curl localhost:3000/auth/google --json "{\"credential\":\"$ADA_ID_TOKEN\"}"
{"message":"Google sign-in is unavailable","error":"Service Unavailable","statusCode":503}
```

API هم‌زمان دلیل آن را Log می‌کند:

```bash
ERROR [GoogleIdTokenVerifier] Google ID token verification failed
ERROR [GoogleIdTokenVerifier] Error: JWKS http://127.0.0.1:3359/certs is unavailable: fetch failed
```

#### Test کردن

Testها جای Google را می‌گیرند: یک جفت کلید RSA تولید می‌کنند، بخش عمومی آن را به‌صورت JWKS از یک HTTP Server محلی ارائه می‌دهند و ID Tokenهایی با Issuer و Claimهای Google و با استفاده از `JwtSigner` از `@nestjs/authentication` امضا می‌کنند. برنامه Verifier واقعی خود را در برابر آن مجموعهٔ کلیدها اجرا می‌کند؛ `JwksClient` پروتکل سادهٔ `http` را تنها روی نشانی‌های Loopback می‌پذیرد. تنظیمات را به محیط Test اضافه کنید که Testهای PGlite هم به آن‌ها نیاز دارند:

```typescript
@@filename(vitest.config.e2e)
// ...
    env: {
      DATABASE_URL: 'postgres://unused-in-tests',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-bytes',
      GOOGLE_CLIENT_IDS: 'web-client.apps.googleusercontent.com,mobile-client.apps.googleusercontent.com',
      // The key set test/google-login.e2e-spec.ts serves.
      GOOGLE_JWKS_URL: 'http://127.0.0.1:3351/certs',
    },
// ...
```

Test مربوط به Race به یک Server واقعی PostgreSQL و یک Pool نیاز دارد، همانند [آموزش فروشگاه اینترنتی](/tutorials/ecommerce-backend#test-it):

```typescript
@@filename(test/google-login.e2e-spec)
import { generateKeyPairSync, type KeyObject } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { JwtSigner, PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { identities, users } from '../src/database/schema.js';

// A real PostgreSQL with a pool, so concurrent sign-ins really race.
const url = process.env.TEST_DATABASE_URL;

// Stands in for Google: a key pair, and its public half served as a JWKS.
const google = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'test-key';

/** An ID token shaped like Google's, signed with the test key unless `key` says otherwise. */
function idToken(
  claims: { sub: string; email?: string; email_verified?: boolean },
  { key = google.privateKey as KeyObject, issuer = 'https://accounts.google.com', audience = 'web-client.apps.googleusercontent.com', now = Date.now } = {},
) {
  return new JwtSigner({ key, kid: KID, issuer, audience, ttl: '1h', now }).sign({ email_verified: true, ...claims });
}

describe.skipIf(!url)('Google login (e2e)', () => {
  const pool = new Pool({ connectionString: url, max: 20 });
  const db = drizzle({ client: pool });
  const jwks = createServer((_req, res) => {
    const jwk = google.publicKey.export({ format: 'jwk' });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ keys: [{ ...jwk, kid: KID, alg: 'RS256', use: 'sig' }] }));
  });
  let app: NestNodeApplication;

  beforeAll(async () => {
    await new Promise<void>((resolve) => jwks.listen(3351, '127.0.0.1', resolve));
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, identities, refresh_tokens CASCADE`);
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

  afterAll(async () => {
    await app.close(); // closes the pool too
    jwks.close();
  });

  let clients = 0;
  // Each request from an address of its own: sign-in and sign-up are rate-limited per IP address.
  const from = () => `10.0.0.${++clients}`;

  const signInWithGoogle = (credential: string) =>
    app.inject({ method: 'POST', url: '/auth/google', payload: { credential }, remoteAddress: from() });

  /** The user that a sign-in's access token belongs to. */
  async function me(signIn: { json<T>(): T }) {
    const { accessToken } = signIn.json<{ accessToken: string }>();
    const res = await app.inject({ method: 'GET', url: '/me', headers: { authorization: `Bearer ${accessToken}` } });
    return res.json<{ id: string; email: string }>();
  }

  it('signs a new Google user up, then back in', async () => {
    const first = await signInWithGoogle(idToken({ sub: 'google-ada', email: 'Ada@gmail.com' }));
    expect(first.statusCode).toBe(200);
    const ada = await me(first);
    expect(ada.email).toBe('ada@gmail.com');

    // The other documented issuer, and another of the API's client IDs, work too.
    const again = await signInWithGoogle(
      idToken({ sub: 'google-ada' }, { issuer: 'accounts.google.com', audience: 'mobile-client.apps.googleusercontent.com' }),
    );
    expect(await me(again)).toEqual(ada);
  });

  it('refuses ID tokens that are not for this API', async () => {
    const tokens = {
      'unexpected audience': idToken({ sub: 'google-eve' }, { audience: 'someone-elses.apps.googleusercontent.com' }),
      'unexpected issuer': idToken({ sub: 'google-eve' }, { issuer: 'https://accounts.example.com' }),
      'token expired': idToken({ sub: 'google-eve' }, { now: () => Date.now() - 2 * 60 * 60 * 1000 }),
      'invalid signature': idToken({ sub: 'google-eve' }, { key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey }),
    };
    for (const [reason, token] of Object.entries(tokens)) {
      const res = await signInWithGoogle(token);
      expect(res.json()).toMatchObject({ statusCode: 401, message: `Invalid Google ID token: ${reason}` });
    }
    const unverified = idToken({ sub: 'google-eve', email: 'mallory@example.com', email_verified: false });
    expect((await signInWithGoogle(unverified)).statusCode).toBe(403);
  });

  /** Signs up with a password, and returns the headers that authenticate as the new user. */
  async function signUp(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      remoteAddress: from(),
    });
    return { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
  }

  it('never links a Google account to a password account by email', async () => {
    const headers = await signUp('bob@gmail.com');
    const credential = idToken({ sub: 'google-bob', email: 'bob@gmail.com' });

    const refused = await signInWithGoogle(credential);
    expect(refused.json()).toMatchObject({ statusCode: 409, errorCode: 'link_required' });

    const connect = (as: Record<string, string>, token: string, password = 'correct horse battery') =>
      app.inject({ method: 'POST', url: '/me/identities/google', headers: as, payload: { credential: token, password }, remoteAddress: from() });
    expect((await connect(headers, credential, 'a wrong guess')).statusCode).toBe(403);
    expect((await connect(headers, credential)).statusCode).toBe(204);
    expect((await connect(headers, credential)).statusCode).toBe(204); // a retry
    expect((await me(await signInWithGoogle(credential))).email).toBe('bob@gmail.com');

    // Bob's Google account is his, and he has one already.
    const taken = await connect(await signUp('dan@gmail.com'), credential);
    expect(taken.json().message).toBe('This Google account is connected to another account');
    const second = await connect(headers, idToken({ sub: 'google-bob-2' }));
    expect(second.json().message).toBe('Disconnect your other Google account first');

    // Bob has a password, so Google can go, once. Ada has nothing else.
    const disconnect = (as: Record<string, string>) => app.inject({ method: 'DELETE', url: '/me/identities/google', headers: as });
    expect((await disconnect(headers)).statusCode).toBe(204);
    expect((await disconnect(headers)).statusCode).toBe(404);
    const ada = await signInWithGoogle(idToken({ sub: 'google-ada' }));
    const asAda = { authorization: `Bearer ${ada.json<{ accessToken: string }>().accessToken}` };
    expect((await disconnect(asAda)).statusCode).toBe(409);
  });

  it('refuses a password sign-in to an account created with Google', async () => {
    const signIn = (email: string) =>
      app.inject({ method: 'POST', url: '/auth/token', payload: { email, password: 'any password at all' }, remoteAddress: from() });
    const created = await signIn('ada@gmail.com');
    expect(created.statusCode).toBe(401);
    expect(created.json()).toEqual((await signIn('nobody@gmail.com')).json());
  });

  it('creates one user when the same Google account signs in twice at once', async () => {
    const credential = idToken({ sub: 'google-carol', email: 'carol@gmail.com' });
    // Opens the pool's connections first, or the first request finishes while the others wait for theirs.
    await Promise.all(Array.from({ length: 10 }, () => pool.query('SELECT 1')));

    const results = await Promise.all(Array.from({ length: 10 }, () => signInWithGoogle(credential)));

    expect(results.map((res) => res.statusCode)).toEqual(Array(10).fill(200));
    const ids = new Set((await Promise.all(results.map(me))).map(({ id }) => id));
    expect(ids.size).toBe(1);
    expect(await db.$count(users, eq(users.email, 'carol@gmail.com'))).toBe(1);
    expect(await db.$count(identities, eq(identities.subject, 'google-carol'))).toBe(1);
  });
});
```

Test مربوط به Race، عمداً ابتدا اتصال‌های Pool را باز می‌کند. بدون این کار، نخستین Request تنها اتصال باز را می‌گیرد و پیش از آنکه بقیه متصل شوند تمام می‌شود، بنابراین هیچ رقابتی رخ نمی‌دهد: Test با حذف خواندن دوم از `signIn()` نیز موفق می‌شد. وقتی اتصال‌ها از پیش باز باشند، هیچ‌یک از ده Request هویتی پیدا نمی‌کند و با حذف خواندن دوم، API به نه مورد از آن‌ها پاسخ 409 می‌دهد.

یک بار پایگاه‌دادهٔ Test را بسازید، سپس فایل‌های Test را یکی پس از دیگری اجرا کنید، زیرا دو فایل از آن‌ها جدول‌های یک پایگاه‌دادهٔ واحد را خالی می‌کنند:

```bash
$ docker exec notes-db psql -U postgres -c "CREATE DATABASE notes_test"
$ TEST_DATABASE_URL=postgres://postgres:notes@localhost:5432/notes_test npm run test:e2e -- --no-file-parallelism

 Test Files  3 passed (3)
      Tests  13 passed (13)
```

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا هم صدق می‌کند. برای ورود با Google:

- **تنها Client IDهای Production اختصاصی خود را** در `GOOGLE_CLIENT_IDS` و Originهای Production خود را همراه با `https://` در Google Client و در `CORS_ORIGINS` فهرست کنید.
- **به API اجازه دهید از طریق HTTPS به `www.googleapis.com` دسترسی داشته باشد.** کلیدها به مدت 10 دقیقه Cache می‌شوند و اگر بازخوانی با خطا مواجه شود، آخرین کلیدهای دریافت‌شده همچنان استفاده می‌شوند؛ اگر اصلاً کلیدی نباشد، Route پاسخ 503 می‌دهد.
- **پیش از انتشار، بازنشانی رمز عبور را اضافه کنید** تا مالک نشانی‌ای که فرد دیگری با آن ثبت‌نام کرده بتواند حساب را پس بگیرد و یک کاربر Google بتواند رمز عبور اضافه کند. بخش [بازنشانی رمزهای عبور فراموش‌شده](/security/authentication#بازنشانی-رمزهای-عبور-فراموششده) را ببینید.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. سپس خطاهای Route را زیر نظر بگیرید: یک نسخهٔ موبایل که از Google برای یک Client ID فهرست‌نشده در API درخواست Token کند، به‌صورت پاسخ‌های 401 روی `POST /auth/google` ظاهر می‌شود و [NestJS Observe](/observability/overview) تعداد Requestها را به تفکیک Route همراه با نرخ خطای آن‌ها ثبت می‌کند، بنابراین این افزایش قابل مشاهده است.

#### گام‌های بعدی

- با یک Nonce از Replay شدن ID Tokenها جلوگیری کنید، همان‌طور که نکتهٔ بخش [اعتبارسنجی یک Google ID Token](/tutorials/google-login#اعتبارسنجی-یک-google-id-token) توضیح می‌دهد.
- تنها به حساب‌های Google Workspace شرکت خود اجازهٔ ورود دهید: Tokenهای آن‌ها دامنه را در `hd` حمل می‌کنند که `verify()` همراه با سایر Claimها برمی‌گرداند.
- ورود یک وب‌اپلیکیشن Server-Rendered با Google را از طریق Session Cookie پیاده‌سازی کنید: [افزودن «Sign in with Google»](/security/authentication#add-sign-in-with-google).
- نشانی‌های ایمیل را هنگام ثبت‌نام تأیید کنید: [تأیید نشانی‌های ایمیل](/security/authentication#تأیید-نشانیهای-ایمیل).
- ورودها و خطاهای آن‌ها را در محیط Production ببینید: [Observability](/observability/overview).
