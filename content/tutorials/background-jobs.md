### ارسال ایمیل و اجرای Background Jobها در Node.js

ارسال ایمیل و اجرای Background Jobها در Node.js با NestJS و BullMQ: تلاش‌های مجدد، ایمیل‌هایی که هرگز دو بار ارسال نمی‌شوند، Jobهای زمان‌بندی‌شده و Graceful Shutdown.

این آموزش قابلیت ارسال ایمیل را به API یادداشت‌های آموزش JWT اضافه می‌کند: یک ایمیل خوش‌آمدگویی پس از ثبت‌نام و یک خلاصهٔ عصرگاهی از یادداشت‌هایی که هر کاربر در آن روز تغییر داده است؛ هر دو از طریق یک BullMQ Queue ارسال می‌شوند تا هیچ‌یک از Requestها منتظر Mail Server نمانند. ارسال یک ایمیل تنها یک فراخوانی است. ارسال قابل‌اعتماد آن در پس‌زمینه بخش اصلی کار است: Job نباید میان پایگاه‌داده و Queue گم شود، اگر یک Job دو بار اجرا شود نباید دو بار ایمیل بفرستد، یک Job زمان‌بندی‌شده باید صرف‌نظر از تعداد Instanceهای API تنها یک بار اجرا شود و یک Deploy نباید ارسال را نیمه‌کاره قطع کند.

در پایان، این API کارهای زیر را انجام می‌دهد:

- ارسال ایمیل با [`@nestjs/mail`](/application/mail): کلاس‌های ایمیل، HTML با نویسه‌های Escape شده تولید می‌کنند. ایمیل‌ها در محیط توسعه در کنسول چاپ و در Production از طریق SMTP ارسال می‌شوند.
- ارسال هر ایمیل از طریق یک Queue در [BullMQ](/application/queues)، همراه با تلاش‌های مجدد و Backoff نمایی و حذف Jobهای تمام‌شده طبق زمان‌بندی دلخواه شما.
- سپردن ایمیل خوش‌آمدگویی از Transaction ثبت‌نام به Queue از طریق [Transactional Outbox](/reliability/outbox)، تا از کار افتادن برنامه یا قطعی Redis نتواند آن را از بین ببرد و ثبت‌نام هنگام از دسترس خارج شدن Redis شکست نخورد.
- ارسال هر ایمیل تنها یک بار، حتی اگر Job آن دو بار در یک لحظه اجرا شود.
- قرار دادن خلاصهٔ عصرگاهی در Queue با [`@nestjs/schedule`](/application/task-scheduling) روی یک Instance از برنامه با [`@nestjs/locks`](/reliability/locks).
- به پایان رساندن ایمیل در حال ارسال هنگام متوقف شدن Process در یک Deploy، و اجرای Workerها در یک Process اختصاصی در صورت نیاز.
- اثبات همهٔ این موارد در Testها روی PostgreSQL و Redis.

این آموزش از API ساخته‌شده در [ساخت یک REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که امکان ورود کاربران را فراهم می‌کند و یادداشت‌هایشان را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد و هیچ Endpoint جدیدی اضافه نمی‌کند؛ ایمیل‌ها و بخشی که هرکدام را اضافه می‌کند به این شرح است:

| ایمیل | زمان ارسال | بخش |
| --- | --- | --- |
| خوش‌آمدگویی | هنگام Commit شدن `POST /auth/sign-up` | [سپردن ایمیل خوش‌آمدگویی به Queue](/tutorials/background-jobs#سپردن-ایمیل-خوشآمدگویی-به-queue) |
| خلاصهٔ روزانه | هر عصر ساعت 18:00 UTC برای هر کاربری که آن روز یادداشتی تغییر داده است | [ارسال خلاصهٔ روزانه از یک Instance](/tutorials/background-jobs#ارسال-خلاصهٔ-روزانه-از-یک-instance) |

> info **نکته** برنامهٔ نهایی به همراه Testها و یک Workflow برای CI در GitHub با نام [nestjs/example-background-jobs](https://github.com/nestjs/example-background-jobs) قرار دارد.

#### شروع از JWT API

پروژه را بسازید و پکیج‌های آموزش JWT به‌علاوهٔ پنج پکیج جدید این آموزش را نصب کنید: Mailer، BullMQ به همراه Nest Module و Redis Client آن، Outbox، Scheduler و Lockها:

```bash
$ npm i -g @nestjs/cli
$ nest new notes-api --minimal
$ cd notes-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save @nestjs/mail @nestjs/bullmq bullmq ioredis @nestjs/outbox @nestjs/schedule @nestjs/locks
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را بدون تغییر از [آموزش کامل JWT](/tutorials/rest-api-jwt-authentication#test-it) بردارید:

- `src/main.ts` و `drizzle.config.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/`، `src/notes/` و `src/health/` و همچنین `src/database/schema.ts`
- `test/refresh-token.store.e2e-spec.ts`

پوشهٔ `drizzle/` آموزش JWT (زیرا گام‌های بعدی Schema را تغییر می‌دهند و یک Migration واحد برای همهٔ آن تولید می‌کنند) و همچنین `test/notes.e2e-spec.ts` را که برنامه را روی PGlite اجرا می‌کند کنار بگذارید: از این پس برنامه به Redis نیز نیاز دارد و Testهای پایان این آموزش آن را روی هر دو Server اجرا می‌کنند. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

BullMQ، Jobهای خود را در [Redis](https://redis.io) نگه می‌دارد. یک Instance از آن را کنار Container مربوط به PostgreSQL آموزش JWT اجرا کنید:

```bash
$ docker run -d --name notes-redis -p 6379:6379 redis:7
```

URL آن را در `.env` کنار `DATABASE_URL` و `JWT_SECRET` اضافه کنید:

```bash
REDIS_URL=redis://localhost:6379
```

URL مربوط به Redis و تنظیمات ایمیل به Schema پیکربندی اضافه می‌شوند. اگر `SMTP_URL` لازم باشد و تنظیم نشده باشد، برنامه هنگام راه‌اندازی متوقف می‌شود تا خطا به زمان ارسال نخستین ایمیل موکول نشود:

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
    // The queue's jobs and the locks. A database number in the path: redis://host:6379/1
    REDIS_URL: z.url(),
    // `log` writes each mail to the console instead of sending it.
    MAIL_TRANSPORT: z.enum(['log', 'smtp']).default('log'),
    SMTP_URL: z.url().optional(),
    MAIL_FROM: z.string().default('Notes <notes@example.com>'),
  })
  .refine((env) => env.MAIL_TRANSPORT !== 'smtp' || env.SMTP_URL, {
    message: 'SMTP_URL is required when MAIL_TRANSPORT is "smtp"',
    path: ['SMTP_URL'],
  });

export type Env = z.infer<typeof envSchema>;
```

یک جدول پس از `notes` به Schema اضافه می‌شود. هر ردیف نمایندهٔ ایمیلی است که Workerها ارسال می‌کنند و کلید آن بر اساس ویژگی‌هایی تعیین می‌شود که آن ایمیل را از بقیه متمایز می‌کنند. در بخش‌های بعدی، ستون‌های جدول را توضیح می‌دهیم:

```typescript
@@filename(src/database/schema)
// ...

// One row per email the workers send, keyed by what makes it unique:
// `welcome-<user id>`, or `digest-<user id>-<day>`.
export const sentEmails = pgTable('sent_emails', {
  key: text('key').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  // When a worker took the email on; another one may take it over 5 minutes later.
  claimedAt: at('claimed_at').notNull().defaultNow(),
  // Null until the mail server accepted it.
  sentAt: at('sent_at'),
});
```

Migration را مانند آموزش JWT تولید و اعمال کنید:

```bash
$ npx drizzle-kit generate --name=notes
$ npx drizzle-kit migrate
```

Root Module هر آنچه را این آموزش اضافه می‌کند ثبت می‌کند. هر بخش در قسمت مربوط به خود توضیح داده می‌شود:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { BullModule } from '@nestjs/bullmq';
import { DrizzleModule, getDrizzleToken } from '@nestjs/drizzle';
import { LocksModule } from '@nestjs/locks';
import { MailModule } from '@nestjs/mail';
import { createObserveModule } from '@nestjs/observe';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { EmailsModule } from './emails/emails.module.js';
import { mailTransport } from './emails/mail-transport.js';
import { HealthModule } from './health/health.module.js';
import { NotesModule } from './notes/notes.module.js';
import { RedisLockStore } from './redis/redis-lock.store.js';
import { RedisModule } from './redis/redis.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'notes-api',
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
          issuer: 'notes-api',
          audience: 'notes-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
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
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        transport: mailTransport(config.get('MAIL_TRANSPORT', { infer: true }), config.get('SMTP_URL', { infer: true })),
        from: config.get('MAIL_FROM', { infer: true }),
      }),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        connection: { url: config.get('REDIS_URL', { infer: true }) },
      }),
    }),
    OutboxModule.forRoot(),
    ScheduleModule.forRoot(),
    LocksModule.forRoot(),
    RedisModule,
    UsersModule,
    AuthModule,
    NotesModule,
    EmailsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    {
      // The outbox's messages, in the application's database, in a schema of their own (nest_outbox).
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: NodePgDatabase, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
    // The locks of @OnOneInstance(), in Redis.
    RedisLockStore,
  ],
})
export class AppModule {}
```

- `MailModule` ایمیل‌ها را ارسال می‌کند ([نوشتن ایمیل‌ها](/tutorials/background-jobs#نوشتن-ایمیلها)).
- `BullModule.forRootAsync()`، BullMQ را از روی `REDIS_URL` به Redis متصل می‌کند. شمارهٔ پایگاه‌داده در مسیر URL (مانند `redis://localhost:6379/1`) Jobها را از هر چیز دیگری روی Server جدا نگه می‌دارد.
- `OutboxModule` و `PostgresOutboxStore` ایمیل خوش‌آمدگویی را از Transaction ثبت‌نام به Queue می‌سپارند ([سپردن ایمیل خوش‌آمدگویی به Queue](/tutorials/background-jobs#سپردن-ایمیل-خوشآمدگویی-به-queue)).
- `ScheduleModule`، `LocksModule`، `RedisModule` و `RedisLockStore` خلاصهٔ روزانه را روی یک Instance اجرا می‌کنند ([ارسال خلاصهٔ روزانه از یک Instance](/tutorials/background-jobs#ارسال-خلاصهٔ-روزانه-از-یک-instance)).

#### نوشتن ایمیل‌ها

`MailModule` یک **Transport** (شیوهٔ خروج ایمیل از برنامه) و یک فرستندهٔ پیش‌فرض می‌پذیرد. Transport را از محیط انتخاب کنید تا همان Build همه‌جا اجرا شود:

```typescript
@@filename(src/emails/mail-transport)
import { LogMailTransport, SmtpTransport, type MailTransport } from '@nestjs/mail';

/** `log` in development: every mail goes to the console. `smtp` in production. */
export function mailTransport(kind: 'log' | 'smtp', smtpUrl?: string): MailTransport {
  return kind === 'smtp'
    ? new SmtpTransport({ url: smtpUrl!, pool: true }) // smtp://user:password@smtp.example.com:587
    : new LogMailTransport();
}
```

`LogMailTransport` هر ایمیل را در کنسول می‌نویسد (گیرندگان و موضوع را در سطح `log` و متن را در سطح `debug`) و هیچ ایمیلی ارسال نمی‌کند، که دقیقاً همان چیزی است که در محیط توسعه می‌خواهید. `SmtpTransport` خودش با SMTP ارتباط برقرار می‌کند، روی پورت 587 به STARTTLS نیاز دارد و با `pool: true` از اتصال‌هایش دوباره استفاده می‌کند. بخش [ارسال در Production](/application/mail#send-in-production) گزینه‌های آن و Transportهای سرویس‌دهندگان HTTP (مانند Resend، Postmark، SendGrid و SES) را پوشش می‌دهد که هرکدام می‌توانند اینجا جایگزین شوند.

هر ایمیل یک **کلاس ایمیل** است: یک Provider که `render()` آن داده‌های دارای نوع را به موضوع و بدنه تبدیل می‌کند. ایمیل خوش‌آمدگویی کاربر را دریافت می‌کند:

```typescript
@@filename(src/emails/welcome.mail)
import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';
import type { User } from '../users/user.js';

@Injectable()
export class WelcomeMail implements Mailable<User> {
  render(user: User) {
    return {
      subject: 'Welcome to Notes',
      // `html` escapes every value it inserts.
      html: html`
        <p>Hi ${user.email},</p>
        <p>your account is ready. On the days you change notes, we'll send you a digest of them in the evening.</p>
      `,
    };
  }
}
```

خلاصهٔ روزانه، تاریخ روز و عنوان یادداشت‌های تغییریافته در آن روز را دریافت می‌کند:

```typescript
@@filename(src/emails/digest.mail)
import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';

export interface Digest {
  /** The UTC day, as YYYY-MM-DD. */
  day: string;
  titles: string[];
}

@Injectable()
export class DigestMail implements Mailable<Digest> {
  render({ day, titles }: Digest) {
    return {
      subject: `Your notes on ${day}`,
      // Titles are user input: `html` escapes them, so a title can't inject markup.
      html: html`
        <p>You changed ${titles.length} ${titles.length === 1 ? 'note' : 'notes'} today:</p>
        <ul>
          ${titles.map((title) => html`<li>${title}</li>`)}
        </ul>
      `,
    };
  }
}
```

Tagged Template به نام `html` هر مقداری را که درج می‌کند Escape می‌کند، بنابراین یادداشتی با عنوان `<script>` به‌صورت `&lt;script&gt;` به ایمیل می‌رسد و آرایه‌های قالب‌های `html` تودرتو (مانند آیتم‌های فهرست) همان‌طور که هستند درج می‌شوند. Mailer بخش متنی ساده را از روی HTML استخراج می‌کند. ایمیل‌های طولانی‌تر می‌توانند در فایل‌های قالب قرار بگیرند که توسط `FileTemplateEngine` در یک چیدمان مشترک میان همهٔ ایمیل‌ها Render می‌شوند: بخش [نوشتن ایمیل تأیید سفارش](/application/mail#نوشتن-ایمیل-تأیید-سفارش) را ببینید.

#### قرار دادن ایمیل‌ها در Queue

پذیرش یک پیام توسط Mail Server صدها میلی‌ثانیه و گاهی چند ثانیه طول می‌کشد و گاهی نیز Server از دسترس خارج است. هیچ‌یک از این‌ها جایگاهی درون یک Request ندارد. در عوض API یک **Job** به Queue اضافه می‌کند و یک **Worker** ایمیل را در پس‌زمینه ارسال و هنگام خطای Server دوباره تلاش می‌کند.

Producer یک Provider کوچک است. هر Job به‌جای نشانی ایمیل، شناسه‌ها را در بر دارد؛ بنابراین Worker هنگام اجرا اطلاعات کاربر را می‌خواند و همیشه به نشانی فعلی او ارسال می‌کند:

```typescript
@@filename(src/emails/email.jobs)
import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { JobsOptions, Queue } from 'bullmq';

export const EMAILS_QUEUE = 'emails';

// What each kind of job carries: ids, not the user's email address, which may change before the job runs.
export interface WelcomeJob {
  userId: string;
}
export interface DigestJob {
  userId: string;
  /** The UTC day, as YYYY-MM-DD. */
  day: string;
}

/** What makes an email unique: its job id, its row in `sent_emails`, and its idempotency key. */
export const welcomeKey = (userId: string) => `welcome-${userId}`;
export const digestKey = (userId: string, day: string) => `digest-${userId}-${day}`;

const jobOptions = {
  // 10 attempts, 2 s apart and doubling: the last one runs about 17 minutes after the first.
  attempts: 10,
  backoff: { type: 'exponential', delay: 2_000 },
  // Finished jobs stay for inspection, for a day if they completed and a week if they failed.
  // Without these, Redis keeps every job forever.
  removeOnComplete: { age: 24 * 3600, count: 10_000 },
  removeOnFail: { age: 7 * 24 * 3600 },
} satisfies JobsOptions;

@Injectable()
export class EmailJobs {
  constructor(@InjectQueue(EMAILS_QUEUE) private readonly queue: Queue) {}

  async welcome(userId: string): Promise<void> {
    const data: WelcomeJob = { userId };
    // A job whose id exists already isn't added again.
    await this.queue.add('welcome', data, { ...jobOptions, jobId: welcomeKey(userId) });
  }

  async digests(day: string, userIds: string[]): Promise<void> {
    await this.queue.addBulk(
      userIds.map((userId) => ({
        name: 'digest',
        data: { userId, day } satisfies DigestJob,
        opts: { ...jobOptions, jobId: digestKey(userId, day) },
      })),
    );
  }
}
```

- **`attempts` و `backoff`.** یک Job وقتی Worker خطا پرتاب کند شکست می‌خورد و BullMQ پس از Backoff دوباره آن را اجرا می‌کند: 2 ثانیه، سپس 4، 8 و به همین ترتیب؛ ده تلاش در طول حدود 17 دقیقه. آن را متناسب با قطعی‌های مورد انتظار از سرویس‌دهندهٔ ایمیل خود تنظیم کنید. پس از آخرین تلاش، Job به مجموعهٔ Failed منتقل می‌شود.
- **`removeOnComplete` و `removeOnFail`.** به‌صورت پیش‌فرض BullMQ تمام Jobهای تمام‌شده را برای همیشه در Redis نگه می‌دارد. در اینجا Jobهای تکمیل‌شده پس از یک روز (یا وقتی دیگر جزو 10,000 مورد اخیر نباشند) و موارد ناموفق پس از یک هفته (به اندازهٔ کافی برای بررسی آن‌ها) حذف می‌شوند. مدت‌ها برحسب ثانیه هستند.
- **`jobId`.** هر ایمیل یک کلید دارد، مانند `welcome-<user id>`. استفاده از آن به‌عنوان شناسهٔ Job باعث می‌شود افزودن دوبارهٔ همان ایمیل تا زمانی که نخستین Job هنوز در Redis است بی‌اثر باشد. پس از آنکه `removeOnComplete` آن را حذف کرد، همان شناسه دوباره قابل افزودن است؛ بنابراین شناسهٔ Job به‌تنهایی ایمیل را یکتا نمی‌کند و جدول `sent_emails` در بخش [ارسال یک‌بارهٔ هر ایمیل](/tutorials/background-jobs#ارسال-یکبارهٔ-هر-ایمیل) این کار را انجام می‌دهد. BullMQ شناسه‌های عددی صحیح و بیشتر شناسه‌های دارای `:` را رد می‌کند، به همین دلیل از خط تیره استفاده شده است.

این گزینه‌ها به‌جای پیش‌فرض‌های Queue، در هر فراخوانی `add()` ارسال می‌شوند تا کنار Jobهایی قرار بگیرند که روی آن‌ها اعمال می‌شوند. بخش [گزینه‌های Job](/application/queues#گزینههای-job) سایر گزینه‌ها مانند `delay` و `priority` را فهرست می‌کند.

Feature Module این Queue و Providerهای بخش‌های بعدی را ثبت می‌کند:

```typescript
@@filename(src/emails/emails.module)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { UsersModule } from '../users/users.module.js';
import { DigestMail } from './digest.mail.js';
import { DigestRepository } from './digest.repository.js';
import { DigestScheduler } from './digest.scheduler.js';
import { EMAILS_QUEUE, EmailJobs } from './email.jobs.js';
import { EmailProcessor } from './email.processor.js';
import { SentEmailsRepository } from './sent-emails.repository.js';
import { WelcomeMail } from './welcome.mail.js';
import { WelcomeMailHandler } from './welcome-mail.handler.js';

@Module({
  imports: [BullModule.registerQueue({ name: EMAILS_QUEUE }), UsersModule],
  providers: [
    EmailJobs,
    // With MAIL_WORKER=off, this process adds jobs and leaves running them to others.
    ...(process.env.MAIL_WORKER === 'off' ? [] : [EmailProcessor]),
    WelcomeMail,
    DigestMail,
    DigestRepository,
    SentEmailsRepository,
    DigestScheduler,
    WelcomeMailHandler,
  ],
  exports: [EmailJobs],
})
export class EmailsModule {}
```

#### سپردن ایمیل خوش‌آمدگویی به Queue

هنگام ثبت‌نام، اطلاعات کاربر درج می‌شود. Job خوش‌آمدگویی را در کدام مرحله باید اضافه کرد؟

- **درون Transaction پایگاه‌داده، پیش از Commit شدن آن:** Redis بخشی از Transaction نیست. Worker می‌تواند پیش از Commit شدن، Job را بردارد و هیچ کاربری پیدا نکند. یا ممکن است Transaction پس از افزوده شدن Job، Rollback شود و فردی برای حسابی که وجود ندارد ایمیل خوش‌آمدگویی دریافت کند.
- **پس از Commit:** Job همیشه کاربر را پیدا می‌کند. اما این دو عملیات نوشتن همچنان در دو سیستم جداگانه انجام می‌شوند و هیچ‌چیز آن‌ها را به هم پیوند نمی‌دهد. اگر بین Commit و `queue.add()` برنامه از کار بیفتد یا Deploy شود، ایمیل از دست می‌رود و تا زمانی که Redis از دسترس خارج باشد، ثبت‌نام برای حسابی که ایجاد شده با خطای 500 شکست می‌خورد و کاربر ممکن است دوباره تلاش کند.

برای یک ایمیل خوش‌آمدگویی، شاید گزینهٔ دوم با گرفتن و Log کردن خطا کافی باشد. اما وقتی Job نباید از دست برود، از [Transactional Outbox](/reliability/outbox) استفاده کنید. `outbox.add()` پیامی را در جدولی از همان پایگاه‌داده و **در همان Transaction** کاربر می‌نویسد؛ بنابراین یا هر دو Commit می‌شوند یا هیچ‌کدام. سپس یک Relay پیام‌هایی را که Commit شده‌اند به یک Handler می‌سپارد و تا زمان موفقیت با Backoff دوباره تلاش می‌کند:

```typescript
@@filename(src/auth/credentials.service)
import { ConflictException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Outbox } from '@nestjs/outbox';
import type { NodePgDatabase, NodePgTransaction } from 'drizzle-orm/node-postgres';
import type { UserSignedUp } from '../emails/welcome-mail.handler.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly outbox: Outbox<NodePgTransaction<{}>>,
  ) {}

  async register(email: string, password: string): Promise<User> {
    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.db.transaction(async (tx) => {
      const user = await this.usersRepository.create(email, passwordHash, tx);
      if (!user) {
        throw new ConflictException('Email already registered');
      }
      // Same transaction: the message commits with the user, or neither does.
      await this.outbox.add<UserSignedUp>(tx, { topic: 'user.signed-up', payload: { userId: user.id } });
      return user;
    });
    this.outbox.notify(); // hand it to the queue now, not at the next poll
    return user;
  }

  /** The user, or `null` when the email or the password is wrong. */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.usersRepository.findCredentials(email);
    // With no account, verify() checks a dummy hash, so the response
    // time doesn't reveal which emails are registered.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) {
      return null;
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.usersRepository.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }
}
```

`UsersRepository.create()` شیء Transaction را دریافت می‌کند تا Insert درون آن اجرا شود:

```typescript
@@filename(src/users/users.repository)
// ...
  /** The new user, or `null` when the email is taken. Pass a transaction as `db` to insert in it. */
  async create(email: string, passwordHash: string, db: Pick<NodePgDatabase, 'insert'> = this.db): Promise<User | null> {
    // One statement: two sign-ups with the same email can't both succeed.
    const [user] = await db
      .insert(users)
      .values({ email: normalize(email), passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning(columns);
    return user ?? null;
  }
```

Handler پس از Commit اجرا می‌شود و Job را اضافه می‌کند:

```typescript
@@filename(src/emails/welcome-mail.handler)
import { Injectable } from '@nestjs/common';
import { OnOutboxMessage } from '@nestjs/outbox';
import { EmailJobs } from './email.jobs.js';

export interface UserSignedUp {
  userId: string;
}

@Injectable()
export class WelcomeMailHandler {
  constructor(private readonly emailJobs: EmailJobs) {}

  // Runs once the sign-up committed. If Redis is down, the outbox retries with backoff.
  @OnOutboxMessage('user.signed-up', { consumer: 'welcome-mail' })
  async queueWelcome({ userId }: UserSignedUp) {
    await this.emailJobs.welcome(userId);
  }
}
```

- **نیازی به ایجاد چیزی نیست.** `PostgresOutboxStore` ثبت‌شده در Root Module پیام‌های خود را در یک Schema اختصاصی به نام `nest_outbox` نگه می‌دارد و بیرون از محیط Production هنگام راه‌اندازی آن را می‌سازد و Migrate می‌کند. در Production، Migrationهای آن را در مرحلهٔ انتشار با `npx @nestjs/outbox migrate` کنار `npx drizzle-kit migrate` اعمال کنید (بخش [نگهداری پیام‌ها در پایگاه‌داده](/reliability/outbox#نگهداری-پیامها-در-پایگاهداده) را ببینید).
- **Transaction را ارسال کنید، هرگز خود پایگاه‌داده را ارسال نکنید.** `outbox.add()` خود پایگاه‌داده را (که نوشتن‌هایش مستقل Commit می‌شوند) رد می‌کند.
- **`notify()`** بلافاصله پس از Commit، Relay را بیدار می‌کند. بدون آن، پیام در Poll بعدی، یک ثانیه بعد، ارسال می‌شود.
- **قطعی Redis فقط باعث تأخیر می‌شود و خطایی برای کاربر ایجاد نمی‌کند.** تا زمانی که `queue.add()` شکست بخورد یا معلق بماند، Relay هر تلاش را ناموفق می‌شمارد و با Backoff (به‌صورت پیش‌فرض 20 بار در طول 30 تا 60 دقیقه) دوباره تلاش می‌کند. ثبت‌نام از پیش پاسخ 201 داده است. پیامی که هرگز موفق نشود به Dead Letterهای Outbox منتقل می‌شود (بخش [تلاش‌های مجدد و Dead Letter Queue](/reliability/outbox#retries-and-the-dead-letter-queue) را ببینید).
- **دو بار اجرا شدن بی‌خطر است.** Relay دست‌کم یک بار تحویل می‌دهد و Inbox مربوط به Handler (`consumer`) از بیشتر تکرارها صرف‌نظر می‌کند. موردی که عبور کند، یک Job با شناسهٔ تکراری اضافه می‌کند و BullMQ آن را نادیده می‌گیرد.

#### ارسال یک‌بارهٔ هر ایمیل

یک Job ممکن است بیش از یک بار اجرا شود. BullMQ برای Job ناموفق دوباره تلاش می‌کند، حتی وقتی ایمیل آن پیش از خطا ارسال شده باشد، و اگر Worker به‌دلیل از کار افتادن یا توقف طولانی Event Loop دیگر Lock مربوط به Job را تمدید نکند، BullMQ آن Job را دوباره اجرا می‌کند. Producer نیز می‌تواند همان ایمیل را دو بار اضافه کند: Outbox دست‌کم یک بار تحویل می‌دهد و خلاصهٔ روزانه ممکن است پس از حذف شدن Job خود دوباره در Queue گذاشته شود. هیچ‌یک از این موارد نباید به‌صورت ایمیل دوم به کاربر برسد.

جدول `sent_emails` هر ایمیل را با کلید آن ثبت می‌کند. پیش از آنکه Worker ایمیلی بفرستد، آن را با یک دستور شرطی واحد **Claim** می‌کند و پس از پذیرش توسط Mail Server، آن را به‌عنوان ارسال‌شده ثبت می‌کند:

```typescript
@@filename(src/emails/sent-emails.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sentEmails } from '../database/schema.js';

export class EmailInProgressError extends Error {}

@Injectable()
export class SentEmailsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /**
   * Runs `send` unless the email with this key was sent already. Of two workers that run the
   * same email at once, one sends it; the other throws EmailInProgressError, and its retry
   * finds it sent.
   */
  async sendOnce(key: string, userId: string, send: () => Promise<unknown>): Promise<'sent' | 'already sent'> {
    if (!(await this.claim(key, userId))) {
      const [row] = await this.db.select({ sentAt: sentEmails.sentAt }).from(sentEmails).where(eq(sentEmails.key, key));
      if (row?.sentAt) {
        return 'already sent';
      }
      throw new EmailInProgressError(`Email ${key} is being sent by another worker`);
    }
    try {
      await send();
    } catch (error) {
      // Give the claim back, so the job's retry can take it again.
      await this.db.delete(sentEmails).where(and(eq(sentEmails.key, key), isNull(sentEmails.sentAt)));
      throw error;
    }
    await this.db.update(sentEmails).set({ sentAt: sql`now()` }).where(eq(sentEmails.key, key));
    return 'sent';
  }

  /** One statement: inserts the claim, or takes over one that a crashed worker left behind. */
  private async claim(key: string, userId: string): Promise<boolean> {
    const claimed = await this.db
      .insert(sentEmails)
      .values({ key, userId })
      .onConflictDoUpdate({
        target: sentEmails.key,
        set: { claimedAt: sql`now()` },
        setWhere: sql`${sentEmails.sentAt} is null and ${sentEmails.claimedAt} < now() - interval '5 minutes'`,
      })
      .returning({ key: sentEmails.key });
    return claimed.length === 1;
  }
}
```

- **Claim یک دستور واحد است.** دستور `INSERT ... ON CONFLICT DO UPDATE ... WHERE` ردیف را درج می‌کند یا Claim ناتمامی را که ظرف 5 دقیقه تکمیل نشده تصاحب می‌کند. از میان دو Worker که برای یک ایمیل رقابت می‌کنند، PostgreSQL به یکی اجازهٔ درج ردیف را می‌دهد؛ دستور دیگری منتظر Commit شدن آن Insert می‌ماند و سپس هیچ تغییری نمی‌دهد. یک `SELECT` برای بررسی وجود ردیف و به دنبال آن یک `INSERT` اجازهٔ عبور به هر دو را می‌داد: Test پایان این آموزش آن را نشان می‌دهد.
- **Worker بازندهٔ رقابت ایمیلی نمی‌فرستد.** اگر ایمیل ارسال‌شده علامت‌گذاری شده باشد، Job آن با وضعیت `already sent` تکمیل می‌شود. اگر هنوز در حال ارسال باشد، Job خطا پرتاب می‌کند و تلاش مجدد BullMQ چند ثانیه بعد آن را ارسال‌شده می‌بیند.
- **ارسال ناموفق، Claim را پس می‌دهد.** تلاش بعدی Job دوباره آن را Claim می‌کند. بدون این کار، اگر یک Mail Server نخستین تلاش را رد کرده باشد، یک Claim بر جا می‌گذارد که تمام تلاش‌های مجدد را به مدت 5 دقیقه مسدود می‌کند.
- **در حین ارسال، هیچ‌یک از Transactionها باز نگه داشته نمی‌شوند.** Claim به‌طور مستقل Commit می‌شود، بنابراین در مدت انتظار برای پاسخ Mail Server، ارسال ایمیل هیچ‌یک از اتصال‌های پایگاه‌داده یا Row Lockها را در اختیار نمی‌گیرد.
- **یک پنجرهٔ زمانی باقی می‌ماند.** اگر Worker پس از پذیرش ایمیل توسط Mail Server اما پیش از `UPDATE` از کار بیفتد، یک Claim بدون `sent_at` باقی می‌گذارد. پنج دقیقه بعد یک تلاش مجدد آن را دوباره با همان `idempotencyKey` (در پایین) می‌فرستد، بنابراین نسخهٔ تکراری همان Header `Message-ID` را دارد که Gmail و سایر گیرندگان از آن برای کنار گذاشتن پیام تکراری استفاده می‌کنند. روی Resend، این کلید یک Idempotency Key است که خود سرویس‌دهنده آن را اعمال می‌کند. این نزدیک‌ترین حالت ممکن به ارسال دقیقاً یک‌بارهٔ ایمیل است.

Worker یک **Processor** است: یک Provider که از `WorkerHost` ارث می‌برد و BullMQ برای هر Job، متد `process()` آن را فراخوانی می‌کند (بخش [Consumerها](/application/queues#consumerها) را ببینید):

```typescript
@@filename(src/emails/email.processor)
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { MailError, Mailer } from '@nestjs/mail';
import { UnrecoverableError, type Job } from 'bullmq';
import { UsersRepository } from '../users/users.repository.js';
import { DigestMail } from './digest.mail.js';
import { DigestRepository } from './digest.repository.js';
import { digestKey, EMAILS_QUEUE, welcomeKey, type DigestJob, type WelcomeJob } from './email.jobs.js';
import { SentEmailsRepository } from './sent-emails.repository.js';
import { WelcomeMail } from './welcome.mail.js';

const sendOptions = (key: string) => ({
  // BullMQ retries the job: one attempt per run.
  retry: false as const,
  // A resend of the same email keeps its Message-ID.
  idempotencyKey: key,
  // Well under the 5-minute claim, so no send outlives it.
  signal: AbortSignal.timeout(60_000),
});

// Up to 5 jobs at once, in each process that runs the worker.
@Processor(EMAILS_QUEUE, { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  constructor(
    private readonly mailer: Mailer,
    private readonly usersRepository: UsersRepository,
    private readonly digestRepository: DigestRepository,
    private readonly sentEmails: SentEmailsRepository,
  ) {
    super();
  }

  async process(job: Job): Promise<string> {
    try {
      switch (job.name) {
        case 'welcome':
          return await this.welcome(job.data);
        case 'digest':
          return await this.digest(job.data);
        default:
          throw new UnrecoverableError(`Unknown job ${job.name}`);
      }
    } catch (error) {
      // A refused address won't be accepted on the next attempt: fail the job now.
      if (error instanceof MailError && error.permanent) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }

  private async welcome({ userId }: WelcomeJob) {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      return 'user deleted';
    }
    const key = welcomeKey(userId);
    return this.sentEmails.sendOnce(key, userId, () =>
      this.mailer.send(WelcomeMail, { to: user.email, data: user, ...sendOptions(key) }),
    );
  }

  private async digest({ userId, day }: DigestJob) {
    const user = await this.usersRepository.findById(userId);
    const titles = await this.digestRepository.titlesOn(userId, day);
    if (!user || titles.length === 0) {
      return 'nothing to send';
    }
    const key = digestKey(userId, day);
    return this.sentEmails.sendOnce(key, userId, () =>
      this.mailer.send(DigestMail, { to: user.email, data: { day, titles }, ...sendOptions(key) }),
    );
  }
}
```

- **`retry: false`.** Mailer به‌صورت پیش‌فرض در صورت بروز خطای گذرا سه بار دیگر برای ارسال ایمیل تلاش می‌کند. خود BullMQ نیز اجرای Job را در بازه‌ای چنددقیقه‌ای (به‌جای چندثانیه‌ای) تکرار می‌کند. اگر هر دو لایه دوباره تلاش کنند، تعداد تلاش‌های دو لایه در هم ضرب می‌شود.
- **`idempotencyKey`** کلید ایمیل است. Mailer مقدار Header `Message-ID` را از آن استخراج می‌کند تا ارسال مجدد همان ایمیل، همان مقدار را داشته باشد.
- **`signal`** ارسالی را که بیش از یک دقیقه طول بکشد Abort می‌کند و Job در تلاش مجدد دوباره آن را اجرا می‌کند. Claim به مدت 5 دقیقه دوام می‌آورد، بنابراین باید از طولانی‌ترین ارسال بیشتر باشد: در غیر این صورت یک تبادل SMTP می‌تواند تنها برای دادهٔ پیام تا 5 دقیقه طول بکشد و Worker دومی درحالی‌که اولی هنوز در حال ارسال است، Claim را تصاحب می‌کند.
- **`UnrecoverableError`** متعلق به BullMQ است: اگر یک Job آن را پرتاب کند، بلافاصله و بدون مصرف تلاش‌های باقی‌مانده شکست می‌خورد. اگر پرچم `permanent` برای خطای ارسال ایمیل فعال باشد (برای نمونه، در پاسخ SMTP از نوع 5xx مثل `550 User unknown`)، تلاش بعدی هم شکست خواهد خورد. در صورت بروز هر خطای دیگری مانند پاسخ 4xx، Timeout یا قطع اتصال، ارسال با Backoff تکرار می‌شود.
- **`concurrency: 5`** به یک Process اجازه می‌دهد پنج ایمیل را هم‌زمان ارسال کند. هر یک از Processهایی که Worker را اجرا می‌کنند پنج مورد دیگر اضافه می‌کند.
- **اطلاعات کاربر هنگام اجرای Job خوانده می‌شود.** کاربری که در این میان حذف شده باشد چیزی دریافت نمی‌کند و کاربری که نشانی خود را تغییر داده ایمیل را در نشانی جدید دریافت می‌کند.

#### ارسال خلاصهٔ روزانه از یک Instance

هر عصر ساعت 18:00 UTC، هر کاربری که آن روز یادداشت‌هایی را تغییر داده باشد، خلاصه‌ای از همان یادداشت‌ها دریافت می‌کند. دو Query وجود دارد، یکی برای اینکه چه کسانی خلاصه دریافت می‌کنند و دیگری برای محتوای آن:

```typescript
@@filename(src/emails/digest.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gte, lt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { notes } from '../database/schema.js';

/** The UTC day of `date`, as YYYY-MM-DD. */
export const utcDay = (date: Date) => date.toISOString().slice(0, 10);

@Injectable()
export class DigestRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** The users who changed a note on `day`. */
  async authorsOn(day: string): Promise<string[]> {
    const rows = await this.db.selectDistinct({ ownerId: notes.ownerId }).from(notes).where(changedOn(day));
    return rows.map((row) => row.ownerId);
  }

  /** The titles of the notes a user changed on `day`, oldest first. */
  async titlesOn(userId: string, day: string): Promise<string[]> {
    const rows = await this.db
      .select({ title: notes.title })
      .from(notes)
      .where(and(eq(notes.ownerId, userId), changedOn(day)))
      .orderBy(asc(notes.updatedAt))
      .limit(50);
    return rows.map((row) => row.title);
  }
}

function changedOn(day: string) {
  const start = new Date(`${day}T00:00:00Z`);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return and(gte(notes.updatedAt, start), lt(notes.updatedAt, end));
}
```

یک Job زمان‌بندی‌شده به‌ازای هر کاربر یک Job ایمیل در Queue می‌گذارد. قرار دادن در Queue سریع است و در این صورت هر خلاصه تلاش‌های مجدد خودش را دارد: اگر یک Mail Server نشانی کاربری را رد کند، خلاصهٔ هیچ‌کس دیگری به تأخیر نمی‌افتد:

```typescript
@@filename(src/emails/digest.scheduler)
import { Injectable, Logger } from '@nestjs/common';
import { OnOneInstance } from '@nestjs/locks';
import { Cron } from '@nestjs/schedule';
import { DigestRepository, utcDay } from './digest.repository.js';
import { EmailJobs } from './email.jobs.js';

@Injectable()
export class DigestScheduler {
  private readonly logger = new Logger(DigestScheduler.name);

  constructor(
    private readonly digestRepository: DigestRepository,
    private readonly emailJobs: EmailJobs,
  ) {}

  // Every evening at 18:00 UTC, on one instance of the application.
  @Cron(process.env.DIGEST_CRON ?? '0 18 * * *', { name: 'daily-digest', timeZone: 'UTC' })
  @OnOneInstance({ key: 'mail:daily-digest' })
  async enqueueDigests(): Promise<number> {
    const day = utcDay(new Date());
    const userIds = await this.digestRepository.authorsOn(day);
    // One job per user: a slow or failing send delays nobody else's digest.
    await this.emailJobs.digests(day, userIds);
    this.logger.log(`Digests of ${day}: ${userIds.length} queued`);
    return userIds.length;
  }
}
```

`@nestjs/schedule` این متد را روی هر Instance از برنامه اجرا می‌کند. اگر سه Instance داشته باشیم، هر سه برای خواندن یادداشت‌ها Query اجرا می‌کنند و Jobهای یکسانی را در Queue می‌گذارند. شناسه‌های Job از اجرای Jobهای تکراری جلوگیری می‌کنند، اما کار زمان‌بندی همچنان سه بار انجام می‌شود و هر Job بدون کلید طبیعی (مانند فراخوانی یک Service دیگر) آن کار را سه بار انجام می‌دهد. `@OnOneInstance()` این متد را روی یک Instance اجرا می‌کند: وقتی Scheduler برای نخستین بار روی یکی از Instanceها فعال شود، آن Instance یک Lease روی Job می‌گیرد، تا زمانی که فعال است آن را تمدید می‌کند و هر Tick را اجرا می‌کند، و بقیه از Tickهای خود صرف‌نظر می‌کنند. اگر مالک از کار بیفتد، Instance دیگری در نخستین Tick پس از انقضای Lease (30 ثانیه بعد) کار را تحویل می‌گیرد. بخش [اجرای هر Job روی یک Instance](/reliability/locks#run-each-job-on-one-instance) نحوهٔ کار Lease و دلیل جبران نشدن Tickها را توضیح می‌دهد.

عبارت Cron از `process.env.DIGEST_CRON` می‌آید که هنگام بارگذاری فایل، یعنی پیش از خواندن `.env` توسط `ConfigModule`، خوانده می‌شود. آن را مانند بخش [امتحان کنید](/tutorials/background-jobs#امتحان-کنید) در محیط Process تنظیم کنید تا بدون انتظار تا عصر یک خلاصه را ببینید.

Instanceها از طریق یک **Lock Store** مشترک بر سر مالک Lease توافق می‌کنند. `@nestjs/locks` قرارداد `LockStore` را تعریف می‌کند و تا زمانی که یک Store ثبت نکنید Lockها را در حافظه نگه می‌دارد که تنها از هم‌زمانی فراخوانی‌کنندگان درون همان Process جلوگیری می‌کند: با تنظیم `NODE_ENV` روی `production`، از راه‌اندازی به آن شکل سر باز می‌زند. API از پیش Redis دارد، بنابراین Store همان نمونهٔ بخش [پیاده‌سازی Store روی Redis](/reliability/locks#پیادهسازی-store-روی-redis) روی ioredis Client اختصاصی خودش است:

```typescript
@@filename(src/redis/redis.module)
import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import type { Env } from '../config.js';

export const REDIS = Symbol('REDIS');

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => new Redis(config.get('REDIS_URL', { infer: true })),
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  // After onModuleDestroy(), where running jobs finish and hand their locks back.
  async onApplicationShutdown() {
    await this.redis.quit();
  }
}
```

Lock Store، Interface `LockStore` را روی همان Client پیاده‌سازی می‌کند:

```typescript
@@filename(src/redis/redis-lock.store)
import { Inject, Injectable } from '@nestjs/common';
import { LocksStorage, type LockAcquireResult, type LockStore } from '@nestjs/locks';
import type { Redis } from 'ioredis';
import { REDIS } from './redis.module.js';

// Takes the lock if nobody holds it, expiring on Redis's clock, and draws a fencing token
// from a counter that never goes back. Returns the token, or 0.
const ACQUIRE = `
if redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then
  return redis.call('INCR', KEYS[2])
end
return 0
`;

// Renews the lock, if it is still ours.
const RENEW = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('PEXPIRE', KEYS[1], ARGV[2])
end
return 0
`;

// Deletes the lock, if it is still ours.
const RELEASE = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

/** Where the fencing counter lives; no lock key can be named like it. */
const FENCING_COUNTER = 'locks:fencing-token';

@Injectable()
export class RedisLockStore implements LockStore {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    storage: LocksStorage,
  ) {
    storage.registerSource(this);
  }

  async acquire(key: string, owner: string, ttl: number): Promise<LockAcquireResult> {
    const token = Number(await this.redis.eval(ACQUIRE, 2, this.key(key), FENCING_COUNTER, owner, ttl));
    return token > 0 ? { acquired: true, fencingToken: token } : { acquired: false };
  }

  async renew(key: string, owner: string, ttl: number): Promise<boolean> {
    return (await this.redis.eval(RENEW, 1, this.key(key), owner, ttl)) === 1;
  }

  async release(key: string, owner: string): Promise<boolean> {
    return (await this.redis.eval(RELEASE, 1, this.key(key), owner)) === 1;
  }

  private key(key: string) {
    return `locks:key:${key}`;
  }
}
```

هر متد یک Lua Script است که Redis آن را به‌صورت Atomic اجرا می‌کند: اگر چند Instance هم‌زمان برای گرفتن Lease تلاش کنند، فقط یکی از آن‌ها موفق می‌شود. برای آن Redis، قابلیت Persistence و `maxmemory-policy noeviction` را تنظیم کنید: اگر یک Lock، Evict شود از دست رفته است و شمارندهٔ Fencing هرگز نباید به عقب برگردد. `RedisLockStore` در Root Module کنار Outbox Store ثبت می‌شود.

#### خاموش شدن بدون از دست دادن ایمیل

یک Deploy هر Instance قدیمی را با `SIGTERM` متوقف می‌کند. `main.ts` از آموزش JWT از پیش `app.enableShutdownHooks()` را فراخوانی می‌کند و هر بخش این آموزش از Hookهایی که این فراخوانی فعال می‌کند بهره می‌برد:

1. در فاز اول، Workerهای BullMQ بسته می‌شوند: هیچ Job جدیدی نمی‌پذیرند و منتظر پایان Jobهایی می‌مانند که در حال اجرای آن‌ها هستند. Lease خلاصهٔ روزانه پس داده می‌شود تا Tick بعدی Instance دیگر بدون 30 ثانیه انتظار آن را بگیرد، و Outbox Relay آنچه را در حال انتشار است تمام می‌کند.
2. در فاز آخر، Queueها اتصال‌های Redis خود را می‌بندند، Client مربوط به Lock Store اتصال خود را می‌بندد و Pool پایگاه‌داده بسته می‌شود. تا پایان اجرای هر Job، تمام منابع مورد نیاز آن باز می‌مانند.

پلتفرم منتظر این روند می‌ماند، اما نه برای همیشه: Kubernetes به‌صورت پیش‌فرض 30 ثانیه پس از `SIGTERM`، Signal `SIGKILL` را می‌فرستد (`terminationGracePeriodSeconds`). این مدت را بیشتر از طولانی‌ترین Job خود نگه دارید. اگر یک Process در میانهٔ اجرای یک Job کشته شود، چیزی از دست نمی‌رود: BullMQ متوجه انقضای Lock مربوط به Job می‌شود و آن را روی Worker دیگری دوباره اجرا می‌کند (بخش [Stalled Jobs](https://docs.bullmq.io/guide/workers/stalled-jobs) را در مستندات BullMQ ببینید). در این مرحله، `sent_emails` وضعیت ایمیلی را که ممکن است قبلاً ارسال شده باشد بررسی می‌کند.

##### اجرای Workerها در یک Process اختصاصی

تا اینجا همه چیز در یک Process اجرا می‌شود: API، Workerها، Relay و Scheduler. این شروع خوبی است. به‌محض اینکه ارسال ایمیل با Requestها بر سر CPU رقابت کند یا بخواهید این دو را جداگانه Scale کنید، Workerها را در Processهای اختصاصی خودشان اجرا کنید. Application Context همان Moduleها را بدون HTTP Server اجرا می‌کند:

```typescript
@@filename(src/worker)
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';

// The same application without the HTTP server: it runs the email jobs, the outbox relay and the digest.
const app = await NestFactory.createApplicationContext(AppModule, { instrument: ObserveInstrument });
app.enableShutdownHooks();
```

یک Script برای آن به `package.json` اضافه کنید:

```json
"start:worker": "node dist/worker"
```

سپس Instanceهای API را با `MAIL_WORKER=off` (که `EmailProcessor` را از `EmailsModule` کنار می‌گذارد؛ مانند `DIGEST_CRON` هنگام بارگذاری فایل Module خوانده می‌شود، پس آن را در محیط تنظیم کنید) و Workerها را با `npm run start:worker` راه‌اندازی کنید. Instanceهای API، Jobها را به Queue اضافه می‌کنند و Processهای Worker ایمیل‌ها را می‌فرستند. Outbox Relay و Scheduler خلاصهٔ روزانه می‌توانند در هر دو نوع Process اجرا شوند: Relay کار خود را از طریق Leaseها در PostgreSQL تقسیم می‌کند و خلاصهٔ روزانه هر کجا باشد روی یک Instance اجرا می‌شود.

#### امتحان کنید

برنامه را Build کنید و آن را به‌گونه‌ای راه‌اندازی کنید که خلاصهٔ روزانه به‌جای هر عصر، هر ده ثانیه اجرا شود (عبارت شش‌بخشی با ثانیه شروع می‌شود):

```bash
$ npm run build
$ DIGEST_CRON='*/10 * * * * *' npm run start:prod
```

هنگام راه‌اندازی، Outbox و Lockها نام Storeهای خود را Log می‌کنند و در نخستین اجرا، Outbox Store، Schema خود را می‌سازد:

```bash
LOG [OutboxModule] OutboxStorage: PostgresOutboxStore
LOG [LocksModule] LocksStorage: RedisLockStore
LOG [OutboxModule] PostgresOutboxStore: migrated schema "nest_outbox" to version 1.
```

ثبت‌نام کنید. پاسخ پیش از ارسال هر ایمیلی برمی‌گردد (Tokenها کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
```

لحظه‌ای بعد Worker ایمیل خوش‌آمدگویی را ارسال می‌کند که Log Transport آن را در کنسول چاپ می‌کند:

```bash
LOG [LogMailTransport] "Welcome to Notes" to ada@example.com
DEBUG [LogMailTransport] Hi ada@example.com,

your account is ready. On the days you change notes, we'll send you a digest of them in the evening.
```

دو یادداشت اضافه کنید، یکی از آن‌ها با Markup در عنوانش:

```bash
$ TOKEN=eyJhbGciOiJIUzI1NiIs...
$ curl localhost:3000/notes -H "Authorization: Bearer $TOKEN" --json '{"title":"Plan the trip"}'
$ curl localhost:3000/notes -H "Authorization: Bearer $TOKEN" --json '{"title":"Fix the <script> tag"}'
```

در Tick بعدی، Instance Lease خلاصهٔ روزانه را می‌گیرد و خلاصهٔ Ada را در Queue می‌گذارد. بخش متنی عنوان را همان‌طور که Ada نوشته نشان می‌دهد؛ در بخش HTML، Escape شده است:

```bash
LOG [Locks] DigestScheduler.enqueueDigests runs on this instance (lease "mail:daily-digest:owner", fencing token 1)
LOG [DigestScheduler] Digests of 2026-11-19: 1 queued
LOG [LogMailTransport] "Your notes on 2026-11-19" to ada@example.com
DEBUG [LogMailTransport] You changed 2 notes today:

- Plan the trip
- Fix the <script> tag
```

Instance دوم را در یک Terminal دیگر راه‌اندازی کنید. از Tickهای آن صرف‌نظر می‌شود، زیرا Instance اول Lease را در اختیار دارد:

```bash
$ PORT=3001 DIGEST_CRON='*/10 * * * * *' npm run start:prod
DEBUG [Locks] Skipped DigestScheduler.enqueueDigests: it runs on another instance
DEBUG [Locks] Skipped DigestScheduler.enqueueDigests: it runs on another instance
```

Instance اول هر ده ثانیه خلاصهٔ Ada را در Queue می‌گذارد و هیچ خلاصهٔ دومی ارسال نمی‌شود: شناسهٔ Job هنوز در Redis است، بنابراین BullMQ آن را دوباره اضافه نمی‌کند و Job یک بار اجرا شده است. هر ایمیل یک بار ارسال شده است:

```bash
$ docker exec notes-db psql -U postgres -d notes -c "SELECT key, sent_at FROM sent_emails"
                          key                           |            sent_at
--------------------------------------------------------+-------------------------------
 welcome-43a07bfa-3964-429c-b940-1d592c4d0f6a           | 2026-11-19 22:15:13.292295+00
 digest-43a07bfa-3964-429c-b940-1d592c4d0f6a-2026-11-19 | 2026-11-19 22:15:20.026325+00
```

در نهایت، Redis را متوقف کنید و دوباره ثبت‌نام کنید. ثبت‌نام همچنان به سرعت قبل موفق می‌شود:

```bash
$ docker stop notes-redis
$ curl -s -o /dev/null -w '%{http_code} in %{time_total}s\n' localhost:3000/auth/sign-up --json '{"email":"grace@example.com","password":"correct horse battery"}'
201 in 0.434314s
```

Outbox نمی‌تواند پیام را به Queue بسپارد و دوباره تلاش می‌کند. Tickهای خلاصهٔ روزانه نیز شکست می‌خورند، زیرا Lock Store پاسخ نمی‌دهد، و از آن‌ها صرف‌نظر می‌شود؛ ioredis نیز اتصال‌های ردشده را Log می‌کند. Redis را دوباره راه‌اندازی کنید تا ایمیل خوش‌آمدگویی ارسال شود:

```bash
WARN [OutboxRelay] Retrying user.signed-up 01a1f5e1-0d77-7110-8846-f7efc7ed9ad8 in 772ms (attempt 1 of 20 failed): OutboxPublishTimeoutError: Publish did not settle within 10000ms
ERROR [Scheduler] Error: DigestScheduler.enqueueDigests did not run: the lock store failed (RedisLockStore.acquire() for the lock "mail:daily-digest:owner" did not answer within 10000ms (storeTimeout))
$ docker start notes-redis
LOG [LogMailTransport] "Welcome to Notes" to grace@example.com
```

#### Test کردن

Testها برنامهٔ واقعی را روی یک PostgreSQL Server واقعی از طریق Pool (جایی که دو اجرای یک Job واقعاً رقابت می‌کنند) و یک Redis واقعی (جایی که BullMQ، Jobها را اجرا می‌کند) اجرا می‌کنند. تنها تحویل ایمیل جایگزین می‌شود: `InMemoryMailTransport` از `@nestjs/mail` هر ایمیلی را که دریافت کند همراه با Helperهایی برای یافتن آن نگه می‌دارد، و `failNext()` ارسال بعدی را به شکست می‌کشاند (بخش [Test کردن](/application/mail#testing) را ببینید). یک زیرکلاس کوچک نیز می‌تواند ارسال بعدی را مانند یک Mail Server با سرعت پایین باز نگه دارد.

پیکربندی Vitest برنامه را به پایگاه‌دادهٔ Redis اختصاصی Testها هدایت می‌کند و زمان‌بندی خلاصهٔ روزانه را به تاریخی منتقل می‌کند که در طول اجرای Test هرگز نمی‌رسد، زیرا Testها خودشان آن را فراخوانی می‌کنند:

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
      // A Redis database of the tests' own: they empty it.
      REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/15',
      // February 29th, 3 AM: the tests run the digest themselves.
      DIGEST_CRON: '0 3 29 2 *',
    },
  },
});
```

Testها ایمیل خوش‌آمدگویی، سه بار اجرای هم‌زمان یک Job، تلاش‌های مجدد و رد شدن‌ها، خلاصهٔ روزانه روی دو Instance و خاموش شدن را بررسی می‌کنند:

```typescript
@@filename(test/emails.e2e-spec)
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getQueueToken } from '@nestjs/bullmq';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailSmtpError, MailTransport, type MailMessage } from '@nestjs/mail';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Redis } from 'ioredis';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { sentEmails, users } from '../src/database/schema.js';
import { DigestMail } from '../src/emails/digest.mail.js';
import { DigestScheduler } from '../src/emails/digest.scheduler.js';
import { EMAILS_QUEUE, EmailJobs, welcomeKey } from '../src/emails/email.jobs.js';
import { WelcomeMail } from '../src/emails/welcome.mail.js';

/** Keeps the mails, and can hold the next send open, as a slow mail server would. */
class Mailbox extends InMemoryMailTransport {
  private gate?: { started: () => void; released: Promise<void> };

  holdNext() {
    let started!: () => void;
    let release!: () => void;
    const sending = new Promise<void>((resolve) => (started = resolve));
    this.gate = { started, released: new Promise((resolve) => (release = resolve)) };
    return { sending, release };
  }

  override async send(message: MailMessage) {
    const gate = this.gate;
    this.gate = undefined;
    gate?.started();
    await gate?.released;
    return super.send(message);
  }
}

// A real PostgreSQL with a pool, so two runs of one job really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Emails (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  const mailbox = new Mailbox();
  let app: NestNodeApplication;
  let queue: Queue;

  /** An instance of the application, on a pool of its own. Several share the queue and the locks. */
  async function start() {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(drizzle({ client: new Pool({ connectionString: url }) }))
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();
    const instance = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await instance.init();
    return instance;
  }

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, refresh_tokens CASCADE`);
    await db.execute(sql`DROP SCHEMA IF EXISTS nest_outbox CASCADE`); // the store creates it again
    // Jobs and locks left over from an earlier run would be processed at startup.
    const redis = new Redis(process.env.REDIS_URL!);
    await redis.flushdb();
    await redis.quit();
    app = await start();
    queue = app.get<Queue>(getQueueToken(EMAILS_QUEUE));
  });

  afterAll(() => db.$client.end());
  beforeEach(() => mailbox.clear());

  let clients = 0;

  async function signUp(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      remoteAddress: `10.0.0.${++clients}`, // sign-up is rate-limited per IP address
    });
    expect(res.statusCode).toBe(201);
    return { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
  }

  /** A user inserted directly, so no welcome job is queued for them. */
  async function createUser(email: string) {
    const [user] = await db.insert(users).values({ email, passwordHash: 'unused' }).returning();
    return user.id;
  }

  /** Waits for a job to finish, and returns it. */
  function finished(id: string) {
    return vi.waitUntil(
      async () => {
        const job = await queue.getJob(id);
        return job?.finishedOn ? job : undefined;
      },
      { timeout: 10_000 },
    );
  }

  it('sends a welcome email after sign-up, outside the request', async () => {
    await signUp('ada@example.com');

    const mail = await vi.waitUntil(() => mailbox.find({ to: 'ada@example.com', mail: WelcomeMail }));
    expect(mail.subject).toBe('Welcome to Notes');
  });

  it('sends one email, however many times its job runs at once', async () => {
    const userId = await createUser('bob@example.com');
    const { sending, release } = mailbox.holdNext(); // the first send takes a moment
    const options = { attempts: 3, backoff: { type: 'fixed', delay: 500 } };

    // Three copies of the job: a redelivery, or a job added again after the first was removed.
    const jobs = await Promise.all([1, 2, 3].map(() => queue.add('welcome', { userId }, options)));
    await sending;
    await sleep(200); // the other two copies run meanwhile
    release();
    const results = await Promise.all(jobs.map((job) => finished(job.id!)));

    expect(results.map((job) => job.returnvalue).sort()).toEqual(['already sent', 'already sent', 'sent']);
    expect(results.map((job) => job.attemptsMade).sort()).toEqual([1, 2, 2]); // the copies waited for the first
    expect(mailbox.filter({ to: 'bob@example.com' })).toHaveLength(1);
  });

  it('retries a send that failed', async () => {
    mailbox.failNext(new MailSmtpError('DATA', { code: 451, text: 'Try again later' }));
    const userId = await createUser('carol@example.com');

    await app.get(EmailJobs).welcome(userId);
    const job = await finished(welcomeKey(userId));

    expect(job.attemptsMade).toBe(2); // the second attempt, 2 seconds later, sent it
    mailbox.assertSent({ to: 'carol@example.com', mail: WelcomeMail });
  });

  it('fails a send that the mail server refuses, without retrying', async () => {
    mailbox.failNext(new MailSmtpError('RCPT TO', { code: 550, text: 'User unknown' }));
    const userId = await createUser('nobody@example.com');

    await app.get(EmailJobs).welcome(userId);
    const job = await finished(welcomeKey(userId));

    expect(await job.getState()).toBe('failed');
    expect(job.attemptsMade).toBe(1);
    const claims = await db.select().from(sentEmails).where(eq(sentEmails.userId, userId));
    expect(claims).toEqual([]); // released: sending it again later is possible
  });

  it('queues the digests on one instance, and escapes what users wrote', async () => {
    const dave = await signUp('dave@example.com');
    await app.inject({ method: 'POST', url: '/notes', headers: dave, payload: { title: 'Fix <script> tag' } });
    const other = await start();

    // Both instances' schedulers fire at the same moment.
    const runs = await Promise.all([app, other].map((instance) => instance.get(DigestScheduler).enqueueDigests()));
    await other.close();

    expect(runs.filter((run) => run !== undefined)).toEqual([1]); // the other instance skipped it
    const mail = await vi.waitUntil(() => mailbox.find({ to: 'dave@example.com', mail: DigestMail }));
    expect(mail.html).toContain('<li>Fix &lt;script&gt; tag</li>');
  });

  it('finishes the email in flight before it shuts down', async () => {
    const { sending, release } = mailbox.holdNext();
    const userId = await createUser('erin@example.com');
    await app.get(EmailJobs).welcome(userId);
    await sending;

    let closed = false;
    const closing = app.close().then(() => (closed = true));
    await sleep(500);
    expect(closed).toBe(false); // waiting for the worker's job
    release();
    await closing;

    mailbox.assertSent({ to: 'erin@example.com' });
    const [claim] = await db.select().from(sentEmails).where(eq(sentEmails.userId, userId));
    expect(claim.sentAt).not.toBeNull();
  });
});
```

- **نسخه‌های یک Job رقابت می‌کنند.** ارسال نسخهٔ اول باز نگه داشته می‌شود تا دو مورد دیگر در حین ارسال آن اجرا شوند: Claim را پیدا می‌کنند، نخستین تلاششان شکست می‌خورد و تلاش‌های مجددشان ایمیل را ارسال‌شده می‌یابند. `attemptsMade` نشان می‌دهد رقابت رخ داده است.
- **Test تلاش مجدد از گزینه‌های Job خود برنامه استفاده می‌کند.** پاسخ 451 گذرا است، بنابراین Job پس از 2 ثانیه Backoff دوباره اجرا می‌شود و تلاش دوم ایمیل را ارسال می‌کند.
- **دو Instance، یک اجرای خلاصهٔ روزانه.** Scheduler هر دو Instance هم‌زمان فعال می‌شود و تنها یکی از فراخوانی‌ها اجرا می‌شود؛ دیگری بدون اجرا به نتیجه می‌رسد.
- **خاموش شدن منتظر Job در حال اجرا می‌ماند** و ردیف ایمیل پیش از به نتیجه رسیدن `close()` به‌عنوان ارسال‌شده علامت‌گذاری می‌شود.

پایگاه‌دادهٔ Test را بسازید و Testها را با شمارهٔ پایگاه‌دادهٔ Redis اختصاصی اجرا کنید، زیرا آن را خالی می‌کنند. هر دو فایل Test از یک پایگاه‌داده استفاده می‌کنند، بنابراین یکی پس از دیگری اجرا می‌شوند:

```bash
$ docker exec notes-db psql -U postgres -c "CREATE DATABASE notes_test"
$ TEST_DATABASE_URL=postgres://postgres:notes@localhost:5432/notes_test TEST_REDIS_URL=redis://localhost:6379/1 npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  11 passed (11)
```

Claim در `sendOnce()` را با یک `SELECT` برای ردیف و یک `INSERT` پس از ارسال جایگزین کنید تا ببینید مورد «sends one email, however many times its job runs at once» شکست می‌خورد: دو مورد از سه نسخه ایمیل را ارسال می‌کنند.

#### چک‌لیست Production

تمام موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا نیز صدق می‌کند. به‌طور خاص برای ایمیل‌ها و Jobها:

- **از طریق یک Transport واقعی ارسال کنید.** `MAIL_TRANSPORT=smtp` و `SMTP_URL` را تنظیم کنید یا Transport یک سرویس‌دهندهٔ HTTP را جایگزین کنید. با `NODE_ENV=production`، Mail Module هنگام راه‌اندازی هشدار می‌دهد که `LogMailTransport` ایمیل تحویل نمی‌دهد. SPF، DKIM و DMARC را برای دامنهٔ ارسال پیکربندی کنید؛ [چک‌لیست فصل ایمیل](/application/mail#production-checklist) بقیهٔ موارد را پوشش می‌دهد.
- **برای Redis، قابلیت Persistence و `maxmemory-policy noeviction` تنظیم کنید.** Jobهای Queue و Lockها آنجا هستند. اگر Redis یک Job را از حافظه حذف کند، ایمیل آن هرگز ارسال نمی‌شود. اگر یک Lock را از حافظه حذف کند، Instance دوم هم می‌تواند Job خلاصهٔ روزانه را اجرا کند.
- **Migrationهای Outbox را هنگام Deploy اعمال کنید**، با `npx @nestjs/outbox migrate` در کنار `npx drizzle-kit migrate`. با `NODE_ENV=production`، Store هنگام راه‌اندازی Migrate نمی‌کند و تا زمانی که Schema عقب باشد از راه‌اندازی سر باز می‌زند. `npx @nestjs/outbox status` آن را در CI بررسی می‌کند.
- **Grace Period را طولانی‌تر از طولانی‌ترین Job نگه دارید** تا `SIGTERM` هنگام Deploy اجازه دهد ایمیل در حال ارسال تمام شود.
- **مجموعهٔ Failed و Dead Letterها را پایش کنید.** Jobهایی که تلاش‌هایشان تمام شده به مدت یک هفته در مجموعهٔ Failed در BullMQ می‌مانند و پیامی که Outbox نتواند تحویل دهد به Dead Letterهای آن می‌رود. روی هر دو هشدار تعریف کنید.
- **جدول‌هایی را که مدام بزرگ‌تر می‌شوند پاک‌سازی کنید.** `sent_emails` به‌ازای هر ایمیل یک ردیف و Inbox مربوط به Outbox به‌ازای هر پیام یک ردیف اضافه می‌کند: ردیف‌های قدیمی را با یک Job زمان‌بندی‌شده حذف کنید و مدت نگهداری ردیف‌ها را طولانی‌تر از همهٔ بازه‌های تحویل مجدد در نظر بگیرید. وقتی یادداشت‌ها زیاد شدند، `notes.updated_at` را برای Query خلاصهٔ روزانه Index کنید.
- **با نرخی ارسال کنید که سرویس‌دهندهٔ شما مجاز می‌داند.** Worker در BullMQ می‌تواند Rate Limit بپذیرد (بخش [Rate Limiting](https://docs.bullmq.io/guide/rate-limiting) را در مستندات BullMQ ببینید)؛ `concurrency` به‌تنهایی ارسال‌های موازی را محدود می‌کند، نه تعداد ارسال در ثانیه را.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط Processهای API و Worker به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` و `start:worker` فایل `.env` را بارگذاری نمی‌کنند. در این صورت [NestJS Observe](/observability/dashboard)، Jobهای ایمیل و اجراهای Cron خلاصهٔ روزانه را به‌عنوان Job، همراه با زمان انتظار در Queue، شمارهٔ تلاش و دلیل شکست در کنار مدت اجرا ثبت می‌کند، و یک قاعدهٔ **Job Silence** هنگامی که یک Job نام‌گذاری‌شده (مانند خلاصهٔ روزانه) بیش از حد مجاز گزارش ندهد هشدار می‌دهد. `ObserveModule` در `imports` پیش از `BullModule` قرار می‌گیرد تا Jobهایی که هنگام `SIGTERM` در Deploy هنوز در حال اجرا هستند نیز گزارش شوند (بخش [خاموش شدن](/observability/sdk#خاموش-شدن) را ببینید).

#### گام‌های بعدی

- تأیید نشانی‌های ایمیل و بازنشانی رمز عبور با سرویس ایمیلی که در این آموزش راه‌اندازی کردید: [Authentication](/security/authentication#authentication).
- ترجمهٔ ایمیل‌ها به زبان هر کاربر: [ارسال به زبان مشتری](/application/mail#ارسال-به-زبان-مشتری).
- اجرای Jobها روی PostgreSQL به‌جای Redis: [Backendهای قابل‌جایگزینی](/application/queues#pluggable-backends-postgresql).
- آشنایی با تضمین‌های Outbox و نحوهٔ تقسیم کار Relay میان Instanceها: [Outbox](/reliability/outbox#outbox).
- جلوگیری از هم‌پوشانی یک Job زمان‌بندی‌شدهٔ طولانی با خودش و Fence کردن نوشتن‌های آن: [Distributed Lockها](/reliability/locks#distributed-lockها).
