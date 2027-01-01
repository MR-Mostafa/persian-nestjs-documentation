### ساخت یک Backend چت هوش مصنوعی در Node.js با Streaming پاسخ‌ها

یک Backend چت‌بات هوش مصنوعی در Node.js با NestJS بسازید: Toolهایی که تنها داده‌های خود کاربر را می‌خوانند، پاسخ‌هایی که به مرورگر Stream می‌شوند و مکالمات ذخیره‌شده.

این دستیار با API یادداشت‌ها کار می‌کند: یک کاربر واردشده دربارهٔ یادداشت‌های خود سؤال می‌پرسد، Model آن‌ها را با Toolهایی جست‌وجو می‌کند که با هویت همان کاربر اجرا می‌شوند و پاسخ هم‌زمان با تولید آن توسط Model به مرورگر Stream می‌شود. فراخوانی یک Model تنها چند خط کد است. کار اصلی در بخش‌های پیرامون این فراخوانی است: Model هرگز نباید یادداشت‌های کاربر دیگری را بخواند، اگر مرورگر در میانهٔ پاسخ بسته شود، فراخوانی هزینه‌بر Model باید متوقف شود، تاریخچهٔ ارسالی به Model باید در محدودهٔ بودجه بماند و با دو بار کلیک روی دکمهٔ ارسال نباید تولید دو پاسخ هم‌زمان آغاز شود. تمرکز این آموزش بر همین بخش‌ها است.

در پایان، این API کارهای زیر را انجام می‌دهد:

- فراخوانی یک Model که یک بار از طریق Environment Variableها با [`@nestjs/ai`](/ai/overview) پیکربندی شده است: همراه با Timeout، تلاش مجدد، سقف Tokenهای خروجی برای هر فراخوانی Model و یک بودجهٔ Token برای هر پاسخ.
- ارائهٔ سه Tool برای کار با یادداشت‌ها به Model؛ این Toolها با هویت کاربر واردشده اجرا می‌شوند و به یادداشت‌های هیچ‌کس دیگری دسترسی ندارند.
- Stream کردن هر پاسخ به‌صورت Server-Sent Events با پروتکل UI Message Stream در AI SDK (که `useChat()` آن را می‌خواند) و Abort کردن فراخوانی Model هنگام قطع اتصال مرورگر.
- نگهداری مکالمات در PostgreSQL، پاسخ‌گویی به یک پیام در هر لحظه به‌ازای هر مکالمه و ارسال جدیدترین تاریخچه‌ای که در بودجه جا بگیرد به Model.
- محدود کردن تعداد پیام‌هایی که هر کاربر در هر ساعت ارسال می‌کند.
- اجرای End-to-End Testها و یک Server توسعه با یک Fake Model به‌جای سرویس‌دهندهٔ واقعی، به‌طوری‌که هیچ‌کدام به API Key نیاز نداشته باشند.

این آموزش از API ساخته‌شده در [ساخت یک REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که کاربران را با Access Token و Refresh Token وارد می‌کند، Requestها را با Zod اعتبارسنجی می‌کند و یادداشت‌ها را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

Endpointها و بخشی که هر کدام را اضافه می‌کند به این شرح است:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /notes`, `GET /notes/:id`, `POST /notes`, `PATCH /notes/:id`, `DELETE /notes/:id`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/ai-chat-backend#شروع-از-jwt-api) |
| `POST /conversations`, `GET /conversations`, `GET /conversations/:id`, `DELETE /conversations/:id` | [ذخیرهٔ مکالمات](/tutorials/ai-chat-backend#ذخیرهٔ-مکالمات) |
| `POST /conversations/:id/messages` | [Stream کردن پاسخ](/tutorials/ai-chat-backend#stream-کردن-پاسخ) |

> info **نکته** برنامهٔ نهایی به همراه Testها و یک Workflow برای CI در GitHub با نام [nestjs/example-ai-chat-backend](https://github.com/nestjs/example-ai-chat-backend) قرار دارد.

به Node.js نسخهٔ 22 یا بالاتر و یک PostgreSQL Server نیاز دارید. برای پاسخ‌های واقعی به API Key یکی از سرویس‌دهندگان Model نیز نیاز است؛ این آموزش مانند [فصل AI](/ai/overview) از Anthropic استفاده می‌کند. تمام پاسخ‌های Model در این صفحه از `FakeModel`، یعنی Model ازپیش‌تنظیم‌شدهٔ `@nestjs/ai/testing` می‌آیند: یک Model واقعی متن متفاوتی می‌نویسد و خودش تصمیم می‌گیرد کدام Toolها را فراخوانی کند، اما Toolها، Stream، تاریخچه و محدودیت‌های پیرامون آن‌ها دقیقاً همان کد را اجرا می‌کنند.

#### شروع از JWT API

پروژه را بسازید و هر آنچه را در این آموزش استفاده می‌شود نصب کنید. این‌ها همان پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/ai`، `@nestjs/resilience` (که فراخوانی‌های Model روی Policyهای آن اجرا می‌شوند)، [AI SDK](https://ai-sdk.dev) (`ai`) و Provider آن برای Anthropic هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new notes-assistant --minimal
$ cd notes-assistant
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/throttler @nestjs/swagger @nestjs/terminus @nestjs/ai @nestjs/resilience ai @ai-sdk/anthropic
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را بدون تغییر از [آموزش کامل JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/main.ts`، `src/database/schema.ts` و `drizzle.config.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/`، `src/health/` و `src/notes/`
- `test/refresh-token.store.e2e-spec.ts`

پوشهٔ `drizzle/` آموزش JWT (زیرا نخستین Migration این برنامه از روی Schema خودش ساخته می‌شود) و همچنین `test/notes.e2e-spec.ts` را که روی PGlite اجرا می‌شود کنار بگذارید: Testهای این آموزش به یک PostgreSQL Server نیاز دارند. فایل‌های `src/config.ts`، `src/app.module.ts` و `vitest.config.e2e.ts` به‌طور کامل در پایین نشان داده شده‌اند. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

یک پایگاه‌داده راه‌اندازی کنید و URL آن و یک `JWT_SECRET` را مانند آموزش JWT در `.env` بگذارید. بدون API Key، مقدار `AI_MODEL=fake` را تنظیم کنید که در بخش بعد توضیح داده می‌شود:

```bash
$ docker run -d --name assistant-db -e POSTGRES_PASSWORD=assistant -e POSTGRES_DB=assistant -p 5432:5432 postgres:17
```

URL آن همراه با کلید امضا و تنظیم Model در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:assistant@localhost:5432/assistant
# Generate with: openssl rand -base64 32
JWT_SECRET=
# Either your Anthropic API key...
# ANTHROPIC_API_KEY=
# ...or the scripted model, which needs none (development only).
AI_MODEL=fake
```

#### پیکربندی Model

`@nestjs/ai` Modelها را بر اساس نام ثبت می‌کند و هر فراخوانی از طریق `AiService` تحت Timeoutها، تلاش‌های مجدد و محدودیت‌های Model خود و Module اجرا می‌شود (بخش [Modelها](/ai/models) را ببینید). Model را یک بار از طریق Environment Variableها پیکربندی کنید. سه متغیر به Schema پیکربندی اضافه می‌شود:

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
    // An Anthropic model id, or `fake` for a scripted model that needs no API key.
    AI_MODEL: z.string().min(1).default('claude-opus-5-5'),
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
    // The most output tokens of one model call: an answer makes up to `maxSteps` of them.
    AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1).max(8_000).default(1_000),
  })
  .superRefine((env, ctx) => {
    if (env.AI_MODEL === 'fake' && env.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['AI_MODEL'], message: 'The fake model is for development and tests' });
    }
    if (env.AI_MODEL !== 'fake' && !env.ANTHROPIC_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['ANTHROPIC_API_KEY'], message: `Required for the model ${env.AI_MODEL}` });
    }
  });

export type Env = z.infer<typeof envSchema>;
```

- `AI_MODEL` شناسهٔ Model در Anthropic است و به‌صورت پیش‌فرض روی `claude-opus-5-5` تنظیم می‌شود، مگر اینکه مقدار دیگری تعیین کنید. مقدار `fake` یک Model ازپیش‌تنظیم‌شده را برای توسعه و Test انتخاب می‌کند و Schema آن را در محیط Production رد می‌کند.
- `ANTHROPIC_API_KEY` برای هر Model دیگر الزامی است، بنابراین نبود کلید، برنامه را به‌جای زمان نخستین پرسش، همان هنگام راه‌اندازی متوقف می‌کند.
- `AI_MAX_OUTPUT_TOKENS` خروجی هر فراخوانی Model را محدود می‌کند. هر پاسخ حداکثر پنج فراخوانی انجام می‌دهد (`maxSteps` در پایین)، بنابراین حداکثر پنج برابر این مقدار می‌نویسد.

Root Module این Model را در یک Factory از روی `ConfigService` می‌سازد، همان‌طور که در [پیکربندی Async](/ai/overview#async-configuration) توضیح داده شده است. با افزودن Moduleهای این آموزش، ساختار آن به این شکل است:

```typescript
@@filename(src/app.module)
import { createAnthropic } from '@ai-sdk/anthropic';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AiModule } from '@nestjs/ai';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule, hours, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { ChatModule } from './chat/chat.module.js';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { NotesModule } from './notes/notes.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'notes-assistant',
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
    AiModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (config: ConfigService<Env, true>) => {
        const modelId = config.get('AI_MODEL', { infer: true });
        const model =
          modelId === 'fake'
            ? // Loaded only when configured: production never imports the testing entry point.
              (await import('./chat/fake-model.js')).createFakeModel()
            : createAnthropic({ apiKey: config.get('ANTHROPIC_API_KEY', { infer: true }) })(modelId);
        return {
          models: {
            default: { model, maxOutputTokens: config.get('AI_MAX_OUTPUT_TOKENS', { infer: true }) },
          },
          defaults: {
            timeout: '30s',
            retry: { attempts: 3 },
            // Model calls per answer: the tools' results each take one more.
            maxSteps: 5,
            // Input and output tokens over all the model calls of one answer.
            budget: { maxTokens: 60_000 },
          },
        };
      },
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
      // Per user, on the chat route: counted by ChatThrottlerGuard, once the user is known.
      {
        name: 'chat',
        ttl: hours(1),
        limit: 30,
        skipIf: (context) => !context.switchToHttp().getRequest().user,
        getTracker: (req) => req.user.id,
      },
    ]),
    UsersModule,
    AuthModule,
    NotesModule,
    ChatModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

- `isGlobal: true` به Chat Module اجازه می‌دهد `AiService` را تزریق کند.
- `maxOutputTokens` در تعریف Model `default` همراه با هر فراخوانی به آن ارسال می‌شود. هر فراخوانی Model که به این سقف برسد همان‌جا با دلیل پایان `'length'` متوقف می‌شود.
- `defaults` روی همهٔ فراخوانی‌ها اعمال می‌شود. هر تلاش حداکثر 30 ثانیه فرصت دارد. برای پاسخ‌های Stream شده، این مهلت تا دریافت نخستین Chunk است. در مواردی که سرویس‌دهنده اجازهٔ تلاش مجدد می‌دهد (پاسخ‌های 408، 409، 429 و 5xx و اتصال‌های ناموفق)، در مجموع حداکثر سه بار تلاش می‌شود و فاصلهٔ بین تلاش‌ها را Backoff تعیین می‌کند (بخش [تلاش مجدد، Timeout و Fallback](/ai/models#retries-timeouts-and-fallback) را ببینید). `maxSteps` تعداد فراخوانی‌های Model در یک پاسخ را محدود می‌کند: هر دور خواندن نتایج Tool توسط Model یک فراخوانی دیگر مصرف می‌کند. `budget` هنگامی که فراخوانی‌های Model یک پاسخ در مجموع 60,000 Token ورودی و خروجی مصرف کرده باشند، پاسخ را پیش از فراخوانی بعدی متوقف می‌کند. این بودجه پیش از هر فراخوانی بررسی می‌شود، بنابراین آخرین فراخوانی ممکن است مجموع مصرف پاسخ را کمی از آن فراتر ببرد (بخش [مصرف، هزینه و بودجه‌ها](/ai/models#usage-cost-and-budgets) را ببینید).
- Fake Model تنها زمانی Import می‌شود که `AI_MODEL` برابر `fake` باشد، بنابراین یک Process در Production هرگز `@nestjs/ai/testing` را بارگذاری نمی‌کند.
- تعریف `chat` در Throttler در بخش [محدود کردن هر کاربر](/tutorials/ai-chat-backend#محدود-کردن-هر-کاربر) و `ChatModule` در بخش‌های پیش از آن توضیح داده شده‌اند.

پیکربندی نامعتبر برنامه را پیش از پاسخ‌دهی به هر Request متوقف می‌کند:

```bash
$ NODE_ENV=production AI_MODEL=fake npm run start
ERROR [ExceptionHandler] Error: Config validation error: AI_MODEL: The fake model is for development and tests
$ AI_MODEL=claude-opus-5-5 npm run start
ERROR [ExceptionHandler] Error: Config validation error: ANTHROPIC_API_KEY: Required for the model claude-opus-5-5
```

##### توسعه بدون API Key

`FakeModel` به هر فراخوانی با آنچه شما تعریف کرده‌اید پاسخ می‌دهد و فراخوانی‌های دریافتی را ثبت می‌کند (بخش [Fake Model](/ai/testing#the-fake-model) را ببینید). این شیء برای AI SDK یک Language Model واقعی است، بنابراین برنامه با آن دقیقاً مانند یک سرویس‌دهندهٔ واقعی اجرا می‌شود: Tool Callهای Model، Toolهای واقعی را با هویت کاربر واردشده اجرا می‌کنند و پاسخ در Chunkهایی به اندازهٔ کلمه Stream می‌شود. این نمونه آخرین کلمهٔ پرسش را در یادداشت‌ها جست‌وجو می‌کند و سپس نام یادداشت‌های یافت‌شده را اعلام می‌کند:

```typescript
@@filename(src/chat/fake-model)
import { FakeModel } from '@nestjs/ai/testing';

/**
 * A scripted model, for development without an API key: it searches the notes for the last word
 * of the question, with the real search-notes tool, then streams the titles it found.
 */
export function createFakeModel() {
  return new FakeModel((call) => {
    if (call.toolResults.length === 0) {
      const words = call.lastUserMessage?.match(/[\p{L}\p{N}]+/gu) ?? ['note'];
      return { toolCalls: [{ name: 'search-notes', input: { query: words[words.length - 1] } }] };
    }
    const found = call.toolResults[0].output;
    if (!Array.isArray(found)) {
      return `The search failed: ${String(found)}`;
    }
    const titles = found.map((note: { title: string }) => `"${note.title}"`).join(', ');
    const text = found.length === 0 ? 'None of your notes mention that.' : `Your notes mention it in ${titles}.`;
    return { text, chunkDelay: 40 };
  });
}
```

در نتیجه Server توسعه، Frontend و Testها به هیچ API Key نیاز ندارند و هزینه‌ای ایجاد نمی‌کنند.

#### ذخیرهٔ مکالمات

مرورگر می‌توانست کل مکالمه را همراه با هر پیام بفرستد، همان‌طور که [Route چت](/ai/agents#streaming-to-the-browser) در فصل AI این کار را انجام می‌دهد. اما در آن صورت Client تصمیم می‌گرفت Model چه چیزی (از جمله نتایج Toolها) را بخواند و می‌توانست آن‌ها را جعل کند. در اینجا Server هر مکالمه را نگه می‌دارد و Client تنها پیام جدید خود را ارسال می‌کند.

دو جدول به Schema آموزش JWT اضافه می‌شوند که به `bigint` و `integer` در Importهای خود نیاز دارد:

```typescript
@@filename(src/database/schema)
import type { ModelMessage } from 'ai';
import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
// ...

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    // Set while an answer is being written: one answer at a time per conversation.
    answeringUntil: at('answering_until'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [index('conversations_owner_id_updated_at_idx').on(table.ownerId, table.updatedAt)],
);

export const messages = pgTable(
  'messages',
  {
    // Increasing, so the messages of a turn keep the order they were inserted in.
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    // A message as the model reads it: the user's text, the model's answer and tool calls, or the tools' results.
    content: jsonb('content').$type<ModelMessage>().notNull(),
    // An estimate of its size in tokens, which the history is trimmed by.
    tokens: integer('tokens').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('messages_conversation_id_id_idx').on(table.conversationId, table.id)],
);

// ...

export type Note = typeof notes.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
```

- **هر پیام به همان شکلی ذخیره می‌شود که Model آن را می‌خواند**: یک `ModelMessage` از AI SDK در ستون `jsonb`. پرسش کاربر، پاسخ‌ها و Tool Callهای Model و نتایج Toolها همگی به همین شکل ذخیره می‌شوند. بنابراین برای ارسال تاریخچه کافی است این ردیف‌ها را دوباره بخوانید.
- **ستون `id` یک Identity Column است.** پیام‌های یک نوبت با یک دستور درج می‌شوند، بنابراین `created_at` یکسانی دارند؛ شناسه‌های آن‌ها ترتیب را حفظ می‌کنند.
- **`tokens` برآوردی از اندازهٔ هر پیام است** که بر مبنای حدود چهار نویسه به‌ازای هر Token محاسبه می‌شود. برای محاسبهٔ بودجهٔ تاریخچه، این برآوردها با هم جمع می‌شوند. شمارش دقیق بر عهدهٔ سرویس‌دهنده است و بسته به Model تفاوت دارد؛ بودجه حاشیه‌ای برای این اختلاف در نظر می‌گیرد.
- **`answering_until` هنگام نوشته شدن پاسخ تنظیم می‌شود** تا هر مکالمه در هر لحظه تنها به یک پیام پاسخ دهد.

Migration را تولید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=chat
$ npx drizzle-kit migrate
```

ساختار بدنهٔ Requestها:

```typescript
@@filename(src/chat/chat.schemas)
import { z } from 'zod';

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(200).default('New conversation'),
});
export type CreateConversationDto = z.infer<typeof createConversationSchema>;

export const sendMessageSchema = z.object({
  text: z.string().trim().min(1).max(4_000),
});
export type SendMessageDto = z.infer<typeof sendMessageSchema>;
```

`ConversationsService` هنگام خواندن و نوشتن مکالمات، همیشه شناسهٔ مالک را در دستور می‌گنجاند، درست همان‌طور که `NotesService` برای یادداشت‌ها عمل می‌کند:

```typescript
@@filename(src/chat/conversations.service)
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { ModelMessage } from 'ai';
import { and, asc, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { conversations, messages, type Conversation } from '../database/schema.js';

/** The most an answer may take, tools included: then its call is aborted, and the conversation freed. */
export const ANSWER_TIMEOUT_MS = 120_000;
/** A claim outlives its answer, so only a process that died mid-answer leaves one behind. */
const CLAIM_SECONDS = ANSWER_TIMEOUT_MS / 1000 + 30;
/** The history sent to the model, at most, in estimated tokens. */
const HISTORY_BUDGET = 8_000;

/** About four characters per token, for English text and JSON: an estimate, not the model's count. */
const estimateTokens = (message: ModelMessage) => Math.ceil(JSON.stringify(message.content).length / 4);

@Injectable()
export class ConversationsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async create(ownerId: string, title: string): Promise<Conversation> {
    const [conversation] = await this.db.insert(conversations).values({ ownerId, title }).returning();
    return conversation;
  }

  findAll(ownerId: string): Promise<Conversation[]> {
    return this.db
      .select()
      .from(conversations)
      .where(eq(conversations.ownerId, ownerId))
      .orderBy(desc(conversations.updatedAt))
      .limit(100);
  }

  async findOne(ownerId: string, id: string) {
    const [conversation] = await this.db.select().from(conversations).where(this.owned(ownerId, id));
    if (!conversation) {
      notFound();
    }
    const rows = await this.db
      .select({ content: messages.content, createdAt: messages.createdAt })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.id));
    return { ...conversation, messages: rows.map(({ content, createdAt }) => ({ ...content, createdAt })) };
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(conversations)
      .where(this.owned(ownerId, id))
      .returning({ id: conversations.id });
    if (deleted.length === 0) {
      notFound();
    }
  }

  /** Marks the conversation as answering, or throws: 404 if it isn't the owner's, 409 while another answer runs. */
  async claim(ownerId: string, id: string): Promise<void> {
    // One conditional statement: of two messages sent at once, one claims the conversation.
    const claimed = await this.db
      .update(conversations)
      .set({ answeringUntil: sql`now() + make_interval(secs => ${CLAIM_SECONDS})` })
      .where(
        and(
          this.owned(ownerId, id),
          // A claim past its time was left by a process that died mid-answer.
          or(isNull(conversations.answeringUntil), lt(conversations.answeringUntil, sql`now()`)),
        ),
      )
      .returning({ id: conversations.id });
    if (claimed.length === 0) {
      const [exists] = await this.db.select({ id: conversations.id }).from(conversations).where(this.owned(ownerId, id));
      if (!exists) {
        notFound();
      }
      throw new ConflictException('The assistant is still answering in this conversation');
    }
  }

  /** The latest messages that fit the budget, starting at a question of the user. */
  async history(id: string): Promise<ModelMessage[]> {
    const rows = await this.db
      .select({ content: messages.content, tokens: messages.tokens })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(desc(messages.id))
      .limit(200);
    const kept: ModelMessage[] = [];
    let total = 0;
    for (const { content, tokens } of rows) {
      if (total + tokens > HISTORY_BUDGET) {
        break;
      }
      total += tokens;
      kept.push(content);
    }
    // Cut at a user message: a tool result whose tool call was trimmed away is refused by providers.
    while (kept.length > 0 && kept[kept.length - 1].role !== 'user') {
      kept.pop();
    }
    return kept.reverse();
  }

  /** Saves a whole turn, the question and everything the call added, and frees the conversation. */
  async saveTurn(id: string, turn: ModelMessage[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      // One statement for the turn: its messages are stored together, in order, or not at all.
      await tx
        .insert(messages)
        .values(turn.map((content) => ({ conversationId: id, content, tokens: estimateTokens(content) })));
      await tx
        .update(conversations)
        .set({ answeringUntil: null, updatedAt: new Date() })
        .where(eq(conversations.id, id));
    });
  }

  /** Frees the conversation after an answer that failed or was cancelled. Nothing of the turn is kept. */
  async release(id: string): Promise<void> {
    await this.db.update(conversations).set({ answeringUntil: null }).where(eq(conversations.id, id));
  }

  private owned(ownerId: string, id: string) {
    return and(eq(conversations.id, id), eq(conversations.ownerId, ownerId));
  }
}

function notFound(): never {
  throw new NotFoundException('Conversation not found');
}
```

- **`claim()` یک دستور `UPDATE` شرطی واحد است.** با دو بار کلیک روی دکمهٔ ارسال یا ارسال هم‌زمان از تب دوم، دو پیام در یک لحظه به یک مکالمه می‌رسند. بدون این سازوکار، هر دو Request تاریخچهٔ یکسانی را می‌خواندند و هر کدام یک فراخوانی هزینه‌بر Model را آغاز می‌کردند، بی‌آنکه پاسخ دوم از پاسخ اول خبر داشته باشد. PostgreSQL هنگام به‌روزرسانی ردیف آن را قفل می‌کند، بنابراین از میان دو Claim هم‌زمان، دومی منتظر اولی می‌ماند، سپس می‌بیند `answering_until` تنظیم شده است، هیچ تغییری نمی‌دهد و پاسخ 409 می‌دهد. هر پاسخ پس از `ANSWER_TIMEOUT_MS` (همان‌طور که بخش بعد نشان می‌دهد) Abort می‌شود و هر Claim 30 ثانیه بیشتر دوام می‌آورد؛ بنابراین اگر Claim منقضی شده باشد، یعنی یک Process در میانهٔ پاسخ از کار افتاده است و اکنون می‌توان Claim را در اختیار گرفت. یک [Test](/tutorials/ai-chat-backend#test-it) ده پیام را هم‌زمان ارسال می‌کند؛ در نسخه‌ای که برای Claim کردن ابتدا ردیف خوانده، سپس در JavaScript بررسی و در پایان نوشته می‌شد، در هر اجرای Test پنج یا شش پیام از این مرحله عبور کردند.
- **`history()` از جدیدترین پیام به عقب حرکت می‌کند** تا بودجه تمام شود، سپس پیام‌ها را از سمت قدیمی‌ترین پیام‌ها حذف می‌کند تا تاریخچه با یک پرسش شروع شود. تاریخچه‌ای که با نتیجهٔ یک Tool شروع شود (درحالی‌که Tool Call آن به‌دلیل سقف بودجه حذف شده باشد) توسط سرویس‌دهندگان رد می‌شود.
- **`saveTurn()` کل نوبت را با یک دستور درج می‌کند** و مکالمه را در همان Transaction آزاد می‌کند. هر نوبت یا به‌طور کامل ذخیره می‌شود یا اصلاً ذخیره نمی‌شود، بنابراین تاریخچه هرگز پرسشی بدون پاسخ یا یک Tool Call بدون نتیجه ندارد.

#### دادن Toolها به Model

Agent Function متدی از یکی از Providerهای شماست که Model می‌تواند آرگومان‌هایش را تعیین و آن را فراخوانی کند (بخش [Toolها](/ai/tools) را ببینید). دستیار سه Tool روی `NotesService` در اختیار دارد که برای اولی به قابلیت جست‌وجو نیاز دارد:

```typescript
@@filename(src/notes/notes.service)
import { and, desc, eq, ilike, or } from 'drizzle-orm';
// ...

@Injectable()
export class NotesService {
  // ...

  /** The owner's notes whose title or body contains `query`, newest first. */
  search(ownerId: string, query: string, limit = 10): Promise<Note[]> {
    const pattern = `%${escapeLike(query)}%`;
    return this.db
      .select()
      .from(notes)
      .where(and(eq(notes.ownerId, ownerId), or(ilike(notes.title, pattern), ilike(notes.body, pattern))))
      .orderBy(desc(notes.updatedAt), desc(notes.id))
      .limit(limit);
  }

  // ...
}

// ...

/** `%` and `_` in the search are literal characters, not wildcards. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);
```

Model یک Tool را بر اساس نام و توضیح آن انتخاب می‌کند و آرگومان‌ها را از روی متن‌های `.describe()` آن‌ها پر می‌کند:

```typescript
@@filename(src/notes/notes.tools)
import { Injectable } from '@nestjs/common';
import { AgentFunction, type AgentFunctionContext } from '@nestjs/ai';
import { CurrentUser } from '@nestjs/authentication';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import type { Note } from '../database/schema.js';
import { createNoteSchema, type CreateNoteDto } from './notes.schemas.js';
import { NotesService } from './notes.service.js';

/** What the model reads about a note: no owner, no internal columns. */
const view = ({ id, title, body, updatedAt }: Note) => ({ id, title, body, updatedAt });

// Global guards run on agent function calls too, and the throttler's would count
// every call of every user as one client: the chat route is limited instead.
@SkipThrottle({ default: true, account: true, chat: true })
@Injectable()
export class NotesTools {
  constructor(private readonly notesService: NotesService) {}

  @AgentFunction({
    name: 'search-notes',
    description: "Search the user's notes for a word or phrase, in titles and bodies. Returns up to 10, newest first.",
    inputSchema: z.object({
      query: z.string().trim().min(1).max(100).describe('A word or phrase to look for, such as "dentist"'),
    }),
  })
  async search({ query }: { query: string }, _ctx: AgentFunctionContext, @CurrentUser('id') userId: string) {
    const found = await this.notesService.search(userId, query);
    return found.map(view);
  }

  @AgentFunction({
    name: 'read-note',
    description: "Read one of the user's notes in full, by its id.",
    inputSchema: z.object({ noteId: z.uuid().describe('The id of a note, from search-notes') }),
  })
  async read({ noteId }: { noteId: string }, _ctx: AgentFunctionContext, @CurrentUser('id') userId: string) {
    // Someone else's note is "Note not found", as on GET /notes/:id.
    return view(await this.notesService.findOne(userId, noteId));
  }

  @AgentFunction({
    name: 'create-note',
    description: 'Save a new note for the user, when they ask you to remember or write something down.',
    inputSchema: createNoteSchema,
  })
  async create(dto: CreateNoteDto, _ctx: AgentFunctionContext, @CurrentUser('id') userId: string) {
    return view(await this.notesService.create(userId, dto));
  }
}
```

Toolها را در Notes Module در کنار همان Service که فراخوانی می‌کنند ثبت کنید:

```typescript
@@filename(src/notes/notes.module)
import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';
import { NotesTools } from './notes.tools.js';

@Module({
  controllers: [NotesController],
  providers: [NotesService, NotesTools],
})
export class NotesModule {}
```

- **مالک هرگز از Model نمی‌آید.** هیچ‌یک از Input Schemaها شناسهٔ کاربر ندارند. `@CurrentUser('id')` کاربری را می‌خواند که Authentication Guard برای Request جاری بارگذاری کرده است (بخش [همراه با @nestjs/authentication و @nestjs/authorization](/ai/tools#with-nestjsauthentication-and-nestjsauthorization) را ببینید) و `NotesService` آن را مانند Routeها در بند `WHERE` هر دستور قرار می‌دهد. هر شناسه‌ای که Model ارسال کند، تنها به یادداشت‌های خود کاربر می‌رسد: درخواست یادداشت فرد دیگری به خطای `Note not found` منجر می‌شود که Model آن را به‌عنوان خطای Tool می‌خواند. یادداشتی که متنش به Model دستور انجام کاری بدهد ممکن است آن را به فراخوانی یک Tool وادارد، اما همچنان تنها با هویت همان کاربر.
- **Global Guardها روی فراخوانی‌های Agent Function نیز اجرا می‌شوند.** Authentication به همین ترتیب روی این فراخوانی‌ها اعمال می‌شود. به همین دلیل این کلاس هر سه تعریف Throttler را نادیده می‌گیرد. `ThrottlerGuard` سراسری به‌دنبال HTTP Request می‌گردد که در Tool Call وجود ندارد و تمام Tool Callهای همهٔ کاربران را به حساب یک Client می‌گذارد. اگر کلاس این تعریف‌ها را نادیده نگیرد، پس از مجموعاً 100 Tool Call در یک دقیقه از سوی همهٔ کاربران، هر Tool با `ThrottlerException: Too Many Requests` شکست می‌خورد. در عوض Route چت به‌ازای هر کاربر محدود می‌شود.
- **Model خروجی متد‌ها را به‌صورت JSON می‌خواند.** `view()` شناسهٔ مالک را حذف می‌کند، زیرا Model نیازی به آن ندارد.
- **`create-note` از Schema خود Route استفادهٔ مجدد می‌کند.** آرگومان‌هایی که Schema رد کند هرگز به متد نمی‌رسند: به Model گفته می‌شود چه چیزی نادرست است و می‌تواند دوباره تلاش کند.

`AiModule` Agent Functionهای تمام Moduleهای برنامه را پیدا می‌کند، بنابراین ثبت `NotesTools` به‌عنوان Provider در `NotesModule` کافی است.

#### Stream کردن پاسخ

`ChatService` مکالمه را Claim می‌کند، تاریخچه و پرسش جدید را به Model می‌فرستد و پاسخ را به‌صورت یک Stream برمی‌گرداند:

```typescript
@@filename(src/chat/chat.service)
import { Injectable, Logger } from '@nestjs/common';
import { AiModelError, AiService } from '@nestjs/ai';
import type { ModelMessage } from 'ai';
import { NotesTools } from '../notes/notes.tools.js';
import { ANSWER_TIMEOUT_MS, ConversationsService } from './conversations.service.js';

const instructions =
  "You are the assistant of a notes app. Answer from the user's notes: search them before you answer " +
  'a question about them, and say so when nothing matches. Save a note only when the user asks you to. ' +
  'Keep answers short.';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly ai: AiService,
    private readonly conversationsService: ConversationsService,
  ) {}

  /** Streams the answer to `text` as the AI SDK's UI message stream, and saves the turn once it's complete. */
  async answer(userId: string, conversationId: string, text: string, request: unknown): Promise<Response> {
    await this.conversationsService.claim(userId, conversationId);
    try {
      return await this.stream(conversationId, text, request);
    } catch (error) {
      await this.conversationsService.release(conversationId);
      throw error;
    }
  }

  private async stream(conversationId: string, text: string, request: unknown): Promise<Response> {
    const question: ModelMessage = { role: 'user', content: text };
    const history = await this.conversationsService.history(conversationId);
    const answer = this.ai.streamText({
      label: 'chat',
      instructions,
      messages: [...history, question],
      tools: [NotesTools],
      // The agent functions run as the user who sent the request.
      caller: { request },
      abortSignal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    });

    // When the call ends, the whole turn is saved; when it fails or is cancelled, none of it is.
    const settled = answer.responseMessages
      .then(
        (added) => this.conversationsService.saveTurn(conversationId, [question, ...added]),
        () => this.conversationsService.release(conversationId),
      )
      .catch((error: unknown) => this.logger.error(`Could not save the turn of ${conversationId}`, error));

    const response = answer.toUIMessageStreamResponse({
      errorText: (error) =>
        error instanceof AiModelError ? 'The assistant is unavailable. Try again in a minute.' : 'Something went wrong.',
    });
    // The stream ends once the turn is saved, so the client's next message finds it in the history.
    const body = response.body!.pipeThrough(new TransformStream({ flush: () => settled }));
    return new Response(body, response);
  }
}
```

- **`streamText()` فراخوانی را شروع می‌کند و بلافاصله برمی‌گردد.** `tools` تمام Agent Functionهای `NotesTools` را در اختیار Model می‌گذارد و `caller` شیء Request را ارسال می‌کند تا Agent Functionها کاربر را بشناسند.
- **`abortSignal` پاسخی را که بیش از `ANSWER_TIMEOUT_MS` (با احتساب Toolها) طول بکشد متوقف می‌کند.** همین باعث می‌شود تصاحب یک Claim قدیمی‌تر از آن ایمن باشد.
- **`toUIMessageStreamResponse()` پاسخ را به‌صورت یک `Response` استاندارد وب** از نوع Server-Sent Events با پروتکل UI Message Stream در AI SDK و همراه با Header `x-accel-buffering: no` (که به nginx می‌گوید آن را Buffer نکند) برمی‌گرداند. پس از 15 ثانیه بدون Chunk (مانند زمانی که یک Tool در حال کار است)، یک Comment به شکل `: keep-alive` می‌فرستد تا Proxyها اتصال را به‌عنوان اتصال Idle نبندند.
- **هنگام پایان فراخوانی، نوبت از روی `responseMessages` ذخیره می‌شود.** هنگام شکست یا لغو، مکالمه آزاد می‌شود و هیچ بخشی از نوبت نگه داشته نمی‌شود: مرورگر همچنان پرسش را نمایش می‌دهد و می‌تواند دوباره آن را بفرستد.
- **Stream پس از انجام این کار پایان می‌یابد.** متد `flush()` در `TransformStream` پایان Stream را تا ذخیره شدن نوبت به تعویق می‌اندازد. بدون آن، Stream به‌محض پایان کار Model، لحظه‌ای پیش از ذخیره، تمام می‌شود و اگر Client بلافاصله پیام بعدی را بفرستد ممکن است 409 یا تاریخچه‌ای بدون آخرین نوبت دریافت کند.

Handler شیء `Response` را برمی‌گرداند و Nest پاسخ را هم‌زمان با تولید آن توسط Model ارسال می‌کند (بخش [پاسخ‌های Streaming](/http/streaming-responses) را ببینید). وقتی مرورگر ارتباط را قطع کند، Nest بدنهٔ پاسخ را لغو می‌کند. این لغو از طریق `pipeThrough()` به Stream مربوط به `streamText()` می‌رسد و لغو آن، فراخوانی Model و `signal` هر Agent Function در حال اجرا را Abort می‌کند تا کسی بابت پاسخی که هیچ‌کس نمی‌خواند هزینه نپردازد (بخش [قطع اتصال Client](/http/streaming-responses#قطع-اتصال-client) را ببینید).

وضعیت پاسخ یعنی 200 هنگام شروع Stream ارسال می‌شود، بنابراین اگر فراخوانی Model شکست بخورد، خطا از طریق همان Stream به مرورگر می‌رسد: یک Chunk از نوع `error` با متنی که `errorText` به آن می‌دهد. `AiModelError` به معنای شکست همهٔ تلاش‌ها است (زیرا سرویس‌دهنده از دسترس خارج است، حتی پس از پایان تلاش‌های مجدد همچنان زیر بار سنگین است یا API Key را رد می‌کند)، بنابراین از کاربر خواسته می‌شود دوباره تلاش کند. هر خطای دیگری (مانند پاسخی که بودجه‌اش تمام شده) پیامی می‌گیرد که هیچ اطلاعاتی دربارهٔ Server فاش نمی‌کند. متد `pipeUIMessageStreamToResponse()` در فصل AI به‌جای این کار منتظر نخستین Chunk می‌ماند تا Exception Filterها بتوانند به یک شکست زودهنگام با کد خطا پاسخ دهند، اما خودش پاسخ را می‌بندد و جایی برای ذخیرهٔ نوبت پیش از پایان باقی نمی‌گذارد.

Controller به این شکل است:

```typescript
@@filename(src/chat/chat.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { NodeRequest } from '@nestjs/platform-node';
import { z } from 'zod';
import { ChatThrottlerGuard } from './chat-throttler.guard.js';
import {
  createConversationSchema,
  sendMessageSchema,
  type CreateConversationDto,
  type SendMessageDto,
} from './chat.schemas.js';
import { ChatService } from './chat.service.js';
import { ConversationsService } from './conversations.service.js';

const conversationId = { schema: z.uuid() };

@Controller('conversations')
export class ChatController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly chatService: ChatService,
  ) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createConversationSchema }) dto: CreateConversationDto) {
    return this.conversationsService.create(userId, dto.title);
  }

  @Get()
  findAll(@CurrentUser('id') userId: string) {
    return this.conversationsService.findAll(userId);
  }

  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', conversationId) id: string) {
    return this.conversationsService.findOne(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser('id') userId: string, @Param('id', conversationId) id: string) {
    return this.conversationsService.remove(userId, id);
  }

  // Answers with a stream of server-sent events, which Nest sends as the model writes them.
  @Post(':id/messages')
  @UseGuards(ChatThrottlerGuard)
  send(
    @CurrentUser('id') userId: string,
    @Param('id', conversationId) id: string,
    @Body({ schema: sendMessageSchema }) { text }: SendMessageDto,
    @Req() request: NodeRequest,
  ) {
    return this.chatService.answer(userId, id, text, request);
  }
}
```

Chat Module این Controller و Serviceهایی را ثبت می‌کند که مکالمات را نگه می‌دارند و Agent را اجرا می‌کنند:

```typescript
@@filename(src/chat/chat.module)
import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { ConversationsService } from './conversations.service.js';

@Module({
  controllers: [ChatController],
  providers: [ConversationsService, ChatService],
})
export class ChatModule {}
```

> info **نکته** برگرداندن یک `Response` از یک Handler به `@nestjs/core` نسخهٔ 12.4.0 یا بالاتر نیاز دارد. کد وضعیت آن همیشه کد وضعیت خود `Response` است، بنابراین Route از نوع `POST` به‌جای 201 پاسخ 200 می‌دهد و `@HttpCode()` هیچ اثری روی آن ندارد.

##### در مرورگر

`useChat()` از `@ai-sdk/react` این Stream را همان‌طور می‌خواند که Stream فصل AI را می‌خواند (بخش [Streaming به مرورگر](/ai/agents#streaming-to-the-browser) را ببینید). به‌صورت پیش‌فرض کل مکالمه را ارسال می‌کند. این Server مکالمه را نگه می‌دارد، بنابراین به `useChat()` یک Transport بدهید که تنها متن پیام جدید را ارسال کند:

```typescript
import { DefaultChatTransport } from 'ai';

const transport = new DefaultChatTransport({
  api: `/conversations/${conversationId}/messages`,
  headers: { Authorization: `Bearer ${accessToken}` },
  // The server keeps the history: send the new message's text alone.
  prepareSendMessagesRequest: ({ messages }) => ({
    body: {
      text: messages
        .at(-1)!
        .parts.filter((part) => part.type === 'text')
        .map((part) => part.text)
        .join(''),
    },
  }),
});
```

پاسخ به‌صورت یک پیام می‌رسد که `parts` آن شامل متن پاسخ و Tool Callهای آن به‌صورت بخش‌های `tool-search-notes` همراه با `input` و `output` آن‌ها است. برای نمایش یک مکالمهٔ گذشته، آن را از `GET /conversations/:id` بخوانید.

#### محدود کردن هر کاربر

هر پیام هزینهٔ فراخوانی Model دارد، بنابراین تعداد پیام‌های ارسالی هر کاربر را محدود کنید. محدودیت بر اساس نشانی IP (مانند Routeهای ورود) یک سهمیه را میان تمام افراد پشت نشانی IP یک دفتر به اشتراک می‌گذارد و به یک کاربر اجازه می‌دهد همهٔ آن را مصرف کند. [تعریف Throttler](/security/rate-limiting#multiple-throttler-definitions) به نام `chat` در `AppModule` به‌ازای هر کاربر، 30 پیام در ساعت را با شناسهٔ کاربر به‌عنوان Tracker می‌شمارد.

`ThrottlerGuard` سراسری پیش از Authentication Guard اجرا می‌شود. به همین دلیل می‌تواند Requestهای دارای Token حدسی را هم بشمارد، اما هنگام اجرای آن هنوز کاربر مشخص نیست. بنابراین از `chat` (که `skipIf` آن هیچ کاربری پیدا نمی‌کند) صرف‌نظر می‌کند و یک Guard متصل به Route چت آن را پس از Authentication می‌شمارد:

```typescript
@@filename(src/chat/chat-throttler.guard)
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';

/**
 * Counts the `chat` limit per signed-in user. Bound to the chat route, it runs after the global
 * guards, authentication's included, so the user is known; the global throttler guard skips
 * `chat` (it runs before authentication), and this one counts nothing else.
 */
@Injectable()
export class ChatThrottlerGuard extends ThrottlerGuard {
  protected async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    return requestProps.throttler.name === 'chat' ? super.handleRequest(requestProps) : true;
  }
}
```

`@UseGuards(ChatThrottlerGuard)` روی Route پس از Global Guardها اجرا می‌شود. این Guard تنها `chat` را می‌شمارد، زیرا Global Guard تعاریف دیگر را از پیش شمرده است. پیام شمارهٔ 31 در یک ساعت پاسخ 429 دریافت می‌کند که Header `Retry-After-chat` آن تعداد ثانیه‌های باقی‌مانده تا اجازهٔ ارسال مجدد کاربر را نشان می‌دهد و سایر کاربران تحت تأثیر قرار نمی‌گیرند.

همراه با سقف خروجی و بودجه، این محدودیت سقف هزینهٔ یک کاربر در یک ساعت را مشخص می‌کند: 30 پاسخ، هرکدام با حداکثر پنج فراخوانی Model با حداکثر 1,000 Token خروجی، و هیچ پاسخی پس از مصرف 60,000 Token فراخوانی Model جدیدی شروع نمی‌کند.

> info **نکته** Throttler به‌صورت پیش‌فرض در حافظه می‌شمارد، بنابراین هر Instance از API به‌تنهایی اجازهٔ ارسال 30 پیام در ساعت را می‌دهد. با بیش از یک Instance، از [ذخیره‌سازی](/security/rate-limiting#storages) مشترک استفاده کنید.

#### امتحان کنید

برنامه را با `AI_MODEL=fake` در `.env` راه‌اندازی کنید. پاسخ‌های زیر متعلق به Fake Model و Tool Callها همان مواردی هستند که از پیش تعیین شده‌اند؛ بقیهٔ موارد متعلق به خود برنامه است:

```bash
$ npm run start
```

ثبت‌نام کنید و چند یادداشت بنویسید (Tokenها و بدنه‌های پاسخ اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ curl localhost:3000/notes -H "$ADA" --json '{"title":"Buy milk","body":"Oat milk, 2 litres"}'
$ curl localhost:3000/notes -H "$ADA" --json '{"title":"Dentist on Tuesday","body":"9:00, and ask about the milk teeth"}'
$ curl localhost:3000/notes -H "$ADA" --json '{"title":"Book club","body":"Finish chapter 3"}'
```

یک مکالمه شروع کنید و سؤالی بپرسید. گزینهٔ `-N` قابلیت Buffering در curl را خاموش می‌کند تا رویدادها هم‌زمان با ارسال توسط Server نمایش داده شوند: Tool Call، خروجی Tool و سپس پاسخ، کلمه‌به‌کلمه:

```bash
$ curl localhost:3000/conversations -H "$ADA" --json '{"title":"Errands"}'
{"id":"a399d467-1c20-4927-9361-365e90dee98a","ownerId":"861e2960-fd51-4e00-aa97-6fa35d805417","title":"Errands","answeringUntil":null,"createdAt":"2026-11-19T22:14:15.991Z","updatedAt":"2026-11-19T22:14:15.991Z"}
$ curl -N -i localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a/messages -H "$ADA" --json '{"text":"What did I write about milk?"}'
HTTP/1.1 200 OK
X-RateLimit-Limit-chat: 30
X-RateLimit-Remaining-chat: 29
content-type: text/event-stream; charset=utf-8
x-accel-buffering: no
x-vercel-ai-ui-message-stream: v1

data: {"type":"start"}

data: {"type":"start-step"}

data: {"type":"tool-input-available","toolCallId":"call-1","toolName":"search-notes","input":{"query":"milk"}}

data: {"type":"tool-output-available","toolCallId":"call-1","output":[{"id":"def5fe96-8183-4db4-aa7e-e37a6a95dcc0","title":"Dentist on Tuesday","body":"9:00, and ask about the milk teeth","updatedAt":"2026-11-19T22:14:15.960Z"},{"id":"9e1ac526-c3b4-46b1-8941-fef441506ddc","title":"Buy milk","body":"Oat milk, 2 litres","updatedAt":"2026-11-19T22:14:15.942Z"}]}

data: {"type":"finish-step"}

data: {"type":"start-step"}

data: {"type":"text-start","id":"text-0"}

data: {"type":"text-delta","id":"text-0","delta":"Your "}

data: {"type":"text-delta","id":"text-0","delta":"notes "}

data: {"type":"text-delta","id":"text-0","delta":"mention "}

...

data: {"type":"text-delta","id":"text-0","delta":"milk\"."}

data: {"type":"text-end","id":"text-0"}

data: {"type":"finish-step"}

data: {"type":"finish","finishReason":"stop"}

data: [DONE]
```

جست‌وجو دو یادداشتی را پیدا کرد که در عنوان یا متن به milk اشاره داشتند و سومی را کنار گذاشت. دو پیامی که هم‌زمان به یک مکالمه فرستاده شوند (در اینجا از دو دستور curl هم‌زمان)، یک پاسخ و یک 409 دریافت می‌کنند:

```bash
$ curl localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a/messages -H "$ADA" --json '{"text":"And the book club?"}'
{"message":"The assistant is still answering in this conversation","error":"Conflict","statusCode":409}
```

هر پیام پاسخ‌داده‌شده به‌صورت یک نوبت ذخیره می‌شود: پرسش، Tool Call، نتیجهٔ Tool و پاسخ، به‌ترتیب:

```bash
$ curl localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a -H "$ADA"
{"id":"a399d467-...","title":"Errands","answeringUntil":null,...,"messages":[{"role":"user","content":"What did I write about milk?","createdAt":"2026-11-19T22:14:16.753Z"},{"role":"assistant","content":[{"type":"tool-call","input":{"query":"milk"},"toolName":"search-notes","toolCallId":"call-1"}],...},{"role":"tool","content":[{"type":"tool-result","output":{"type":"json","value":[...]},"toolName":"search-notes","toolCallId":"call-1"}],...},{"role":"assistant","content":[{"text":"Your notes mention it in \"Dentist on Tuesday\", \"Buy milk\".","type":"text"}],...},{"role":"user","content":"And the book club?",...},...]}
```

کاربر دیگری برای مکالمهٔ Ada (هم برای خواندن آن و هم برای ارسال پیام به آن) پاسخ 404 می‌گیرد:

```bash
$ BOB="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ curl localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a/messages -H "$BOB" --json '{"text":"Hi"}'
{"message":"Conversation not found","error":"Not Found","statusCode":404}
```

پس از 30 پیام در یک ساعت، پیام بعدی Ada پاسخ 429 دریافت می‌کند. حذف مکالمه، پیام‌های آن را نیز حذف می‌کند:

```bash
$ curl -i localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a/messages -H "$ADA" --json '{"text":"One more about milk?"}'
HTTP/1.1 429 Too Many Requests
Retry-After-chat: 3600
{"statusCode":429,"message":"ThrottlerException: Too Many Requests"}
$ curl -X DELETE localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a -H "$ADA"
$ curl localhost:3000/conversations/a399d467-1c20-4927-9361-365e90dee98a -H "$ADA"
{"message":"Conversation not found","error":"Not Found","statusCode":404}
```

#### Test کردن

End-to-End Testها Module واقعی `AppModule` را همراه با یک `FakeModel` به‌جای Model پیکربندی‌شده بالا می‌آورند. `overrideModels()` از `@nestjs/ai/testing` آن را بر اساس نام جایگزین می‌کند و بقیهٔ تعریف آن یعنی `maxOutputTokens`، Timeoutها و تلاش‌های مجدد را حفظ می‌کند (بخش [بازنویسی Modelها در End-to-End Testها](/ai/testing#overriding-models-in-end-to-end-tests) را ببینید). Agent Functionها به‌صورت واقعی با Guardهای خود، روی یک PostgreSQL Server واقعی از طریق Connection Pool اجرا می‌شوند، جایی که دو Claim روی یک مکالمه واقعاً با هم رقابت می‌کنند. همچنین برنامه روی یک پورت گوش می‌دهد، زیرا Testها پاسخ‌ها را هنگام Stream شدن می‌خوانند و در میانهٔ پاسخ اتصال را قطع می‌کنند، کاری که `app.inject()` (که کل پاسخ را یک‌جا برمی‌گرداند) نمی‌تواند انجام دهد.

پیکربندی Test مقدار `AI_MODEL` را روی `fake` می‌گذارد، بنابراین Testها نیز به هیچ API Key نیاز ندارند:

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
      // The tests put fake models in place of this one: no API key needed.
      AI_MODEL: 'fake',
    },
  },
});
```

Testها کاربران را ثبت‌نام می‌کنند، پاسخ‌های Fake Model را از پیش تعیین می‌کنند و Toolها، Stream، Abort، بودجهٔ تاریخچه و محدودیت‌ها را بررسی می‌کنند:

```typescript
@@filename(test/chat.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { FakeModel, overrideModels, providerError } from '@nestjs/ai/testing';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { conversations } from '../src/database/schema.js';

// A real PostgreSQL with a pool, so two messages sent at once really race.
const url = process.env.TEST_DATABASE_URL;

type Chunk = { type: string; [key: string]: any };

describe.skipIf(!url)('Chat API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 10 }) });
  const model = new FakeModel();
  let app: NestNodeApplication;
  let baseUrl: string;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, refresh_tokens CASCADE`);
    const moduleRef = await overrideModels(Test.createTestingModule({ imports: [AppModule] }), { default: model })
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    // A real server: the tests read the answer chunk by chunk, and hang up mid-answer.
    await app.listen(0);
    baseUrl = await app.getUrl();
  });

  afterAll(() => app.close()); // closes the pool too

  let clients = 0;

  /** Signs a user up, with a note, and returns the headers that authenticate as them. */
  async function signUp(email: string, note = { title: 'Buy milk', body: 'Oat milk, 2 litres' }) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
      // Sign-up is rate-limited per IP address: each user signs up from their own.
      remoteAddress: `10.0.0.${++clients}`,
    });
    const headers = { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
    const created = await app.inject({ method: 'POST', url: '/notes', headers, payload: note });
    return { headers, noteId: created.json<{ id: string }>().id };
  }

  async function startConversation(headers: Record<string, string>) {
    const res = await app.inject({ method: 'POST', url: '/conversations', headers, payload: {} });
    return res.json<{ id: string }>().id;
  }

  function send(headers: Record<string, string>, conversationId: string, text: string, signal?: AbortSignal) {
    return fetch(`${baseUrl}/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    });
  }

  /** The server-sent events of a response, as UI message chunks, read as they arrive. */
  async function* events(response: Response): AsyncGenerator<Chunk> {
    const decoder = new TextDecoder();
    let buffer = '';
    for await (const bytes of response.body!) {
      buffer += decoder.decode(bytes, { stream: true });
      let end: number;
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const event = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (event.startsWith('data: {')) {
          yield JSON.parse(event.slice('data: '.length));
        }
      }
    }
  }

  async function readAll(response: Response) {
    const chunks: Chunk[] = [];
    for await (const chunk of events(response)) {
      chunks.push(chunk);
    }
    return chunks;
  }

  const textOf = (chunks: Chunk[]) =>
    chunks
      .filter((chunk) => chunk.type === 'text-delta')
      .map((chunk) => chunk.delta)
      .join('');

  it("answers from the user's own notes, and saves the turn", async () => {
    const ada = await signUp('ada@example.com');
    await signUp('bob@example.com', { title: 'Milk for the cat', body: "Bob's note" });
    const conversationId = await startConversation(ada.headers);
    model.reply({ toolCalls: [{ name: 'search-notes', input: { query: 'milk' } }] }, (call) => {
      const notes = call.toolResults[0].output as Array<{ title: string }>;
      return `You have ${notes.length} note: ${notes[0].title}.`;
    });

    const response = await send(ada.headers, conversationId, 'What did I write about milk?');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const chunks = await readAll(response);

    // Bob's note matches too, and the tool never saw it.
    const output = chunks.find((chunk) => chunk.type === 'tool-output-available')?.output;
    expect(output).toEqual([expect.objectContaining({ title: 'Buy milk' })]);
    expect(textOf(chunks)).toBe('You have 1 note: Buy milk.');
    expect(model.lastCall?.options.maxOutputTokens).toBe(1000);

    // The stream ended once the turn was saved: a message sent right away gets the history.
    model.reply('Anything else?');
    const next = await send(ada.headers, conversationId, 'Thanks!');
    expect(next.status).toBe(200);
    await readAll(next);
    expect(model.lastCall?.options.prompt.map((message) => message.role)).toEqual([
      'system',
      'user',
      'assistant',
      'tool',
      'assistant',
      'user',
    ]);
  });

  it('runs the tools as the signed-in user only', async () => {
    const carol = await signUp('carol@example.com');
    const dave = await signUp('dave@example.com', { title: "Dave's diary", body: 'Private' });
    const conversationId = await startConversation(carol.headers);
    model.reply(
      { toolCalls: [{ name: 'read-note', input: { noteId: dave.noteId } }] },
      { toolCalls: [{ name: 'create-note', input: { title: 'Call mum' } }] },
      'Saved.',
    );

    await readAll(await send(carol.headers, conversationId, `Read note ${dave.noteId}, then remind me to call mum`));

    // Dave's note is as missing as one that doesn't exist.
    expect(model.calls.at(-2)?.toolResults).toEqual([
      expect.objectContaining({ toolName: 'read-note', output: 'Note not found' }),
    ]);
    const notes = await app.inject({ method: 'GET', url: '/notes', headers: carol.headers });
    expect(notes.json().map((note: { title: string }) => note.title)).toEqual(['Call mum', 'Buy milk']);
  });

  it('streams the answer as the model writes it', async () => {
    const { headers } = await signUp('erin@example.com');
    const conversationId = await startConversation(headers);
    model.reply({ text: 'One two three four five', chunkDelay: 100 });

    const arrivals: number[] = [];
    for await (const chunk of events(await send(headers, conversationId, 'Count to five'))) {
      if (chunk.type === 'text-delta') {
        arrivals.push(performance.now());
      }
    }

    expect(arrivals).toHaveLength(5);
    // Each word arrived on its own, about 100 ms after the one before.
    expect(arrivals[4] - arrivals[0]).toBeGreaterThan(300);
  });

  it('aborts the model call when the client goes away', async () => {
    const { headers } = await signUp('frank@example.com');
    const conversationId = await startConversation(headers);
    model.reply({ text: 'A long answer that nobody reads to its end', chunkDelay: 200 });
    const client = new AbortController();

    const response = await send(headers, conversationId, 'Tell me a long story', client.signal);
    for await (const chunk of events(response)) {
      if (chunk.type === 'text-delta') {
        break;
      }
    }
    client.abort(); // the browser tab closes
    await vi.waitFor(() => expect(model.lastCall?.options.abortSignal?.aborted).toBe(true));

    // Nothing of the turn was kept, and the conversation takes the next message.
    await vi.waitFor(async () => {
      const saved = await app.inject({ method: 'GET', url: `/conversations/${conversationId}`, headers });
      expect(saved.json()).toMatchObject({ answeringUntil: null, messages: [] });
    });
    model.reply('Here is a shorter one.');
    const next = await send(headers, conversationId, 'A shorter one, then');
    expect(textOf(await readAll(next))).toBe('Here is a shorter one.');
  });

  it('answers one message at a time per conversation', async () => {
    const { headers } = await signUp('grace@example.com');
    const conversationId = await startConversation(headers);
    // One answer: only one of the messages reaches the model.
    model.reply({ text: 'First', delay: 200 });

    // Open the pool's connections first, so no request waits for one: they all race.
    await Promise.all(Array.from({ length: 10 }, () => db.execute(sql`select pg_sleep(0.05)`)));
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        app.inject({ method: 'POST', url: `/conversations/${conversationId}/messages`, headers, payload: { text: 'Hi' } }),
      ),
    );

    expect(responses.map((res) => res.statusCode).sort()).toEqual([200, ...Array(9).fill(409)]);

    // A claim left behind by a process that died, past its time, is taken over.
    await db
      .update(conversations)
      .set({ answeringUntil: new Date(Date.now() - 1_000) })
      .where(eq(conversations.id, conversationId));
    model.reply('Back.');
    expect(textOf(await readAll(await send(headers, conversationId, 'Still there?')))).toBe('Back.');
  });

  it('sends the model the latest history that fits the budget, from a question', async () => {
    // Every search returns this note: about 2,500 tokens per turn.
    const { headers } = await signUp('heidi@example.com', { title: 'Long', body: 'x'.repeat(10_000) });
    const conversationId = await startConversation(headers);
    for (let turn = 1; turn <= 4; turn++) {
      model.reply({ toolCalls: [{ name: 'search-notes', input: { query: 'long' } }] }, 'Found it.');
      await readAll(await send(headers, conversationId, `Question ${turn}`));
    }
    model.reply('Done.');

    await readAll(await send(headers, conversationId, 'Question 5'));

    const prompt = model.lastCall!.options.prompt;
    // The first turn didn't fit, and the history starts at a question, never at a tool result.
    expect(prompt[1].role).toBe('user');
    const questions = prompt.filter((message) => message.role === 'user').map((message) => message.content);
    expect(JSON.stringify(questions)).not.toContain('Question 1');
    expect(JSON.stringify(questions)).toContain('Question 2');
  });

  it('retries an overloaded provider, and tells the user when it fails', async () => {
    const { headers } = await signUp('ivan@example.com');
    const conversationId = await startConversation(headers);
    const unavailable = { type: 'error', errorText: 'The assistant is unavailable. Try again in a minute.' };
    // Overloaded, then answers: retried.
    model.reply(providerError(529), 'Back again.');
    expect(textOf(await readAll(await send(headers, conversationId, 'Hello?')))).toBe('Back again.');

    // A revoked API key: not retried, and the stream says so.
    model.reply(providerError(401, { message: 'Invalid API key' }));
    const refused = await send(headers, conversationId, 'Are you there?');
    expect(refused.status).toBe(200);
    expect(await readAll(refused)).toContainEqual(unavailable);

    // A stream that breaks after its first words ends with the same error.
    model.reply({ text: 'Your notes say', streamError: providerError(500) });
    const broken = await readAll(await send(headers, conversationId, 'What do my notes say?'));
    expect(textOf(broken)).toBe('Your notes say');
    expect(broken.at(-1)).toEqual(unavailable);

    // Only the answered turn was kept.
    const saved = await app.inject({ method: 'GET', url: `/conversations/${conversationId}`, headers });
    expect(saved.json()).toMatchObject({ answeringUntil: null });
    expect(saved.json().messages).toHaveLength(2);
  });

  it('limits how many messages each user sends', async () => {
    const { headers } = await signUp('ken@example.com');
    const conversationId = await startConversation(headers);
    model.reply(...Array.from({ length: 30 }, () => 'OK.'));
    for (let i = 0; i < 30; i++) {
      await readAll(await send(headers, conversationId, `Message ${i}`));
    }

    const limited = await send(headers, conversationId, 'One more');
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after-chat')).toBeTruthy();

    // Another user isn't limited by Ken's messages.
    const other = await signUp('lena@example.com');
    model.reply('Hi Lena.');
    expect((await send(other.headers, await startConversation(other.headers), 'Hi')).status).toBe(200);
  });
});
```

- **یک `FakeModel` به تمام Testها سرویس می‌دهد** و هر Test پاسخ‌های مورد نیاز خود را با `reply()` در صف می‌گذارد. اگر یک Test پاسخی را مصرف‌نشده بگذارد آن را به Test بعدی تحویل می‌دهد، بنابراین Test رقابت یک پاسخ در صف می‌گذارد: تنها یکی از ده پیام آن به Model می‌رسد.
- **Test رقابت ابتدا اتصال‌های Pool را باز می‌کند.** در غیر این صورت نخستین Request اتصال باز موجود در Pool را می‌گیرد درحالی‌که بقیه منتظر اتصال‌های جدید می‌مانند و پیش از رسیدن آن‌ها مکالمه را Claim می‌کند. سپس زمان Claim را به عقب می‌برد (همان‌طور که یک Process ازکارافتاده آن را رها می‌کرد) و پیام بعدی آن را تصاحب می‌کند.
- **`model.lastCall` همان چیزی است که به Model ارسال شده است**: `options.prompt` تاریخچه و پرسش است (دقیقاً همان‌طور که سرویس‌دهنده دریافت می‌کرد) و `options.maxOutputTokens` سقف خروجی است. شکست یک Tool در `toolResults` فراخوانی بعدی قرار می‌گیرد، همان‌طور که Model آن را می‌خواند.
- **`providerError()` خطایی است که پکیج سرویس‌دهنده برای یک کد وضعیت HTTP پرتاب می‌کند** (بخش [تلاش مجدد، Timeout و Fallback](/ai/testing#retries-timeouts-and-fallback) را ببینید). برای خطای 401 تلاش مجدد انجام نمی‌شود و برای خطای 529 پس از یک Backoff تا حداکثر یک ثانیه تلاش مجدد صورت می‌گیرد، بنابراین Test به همین اندازه صبر می‌کند.

آن‌ها را روی یک پایگاه‌دادهٔ اختصاصی، هر فایل را پس از دیگری، اجرا کنید، زیرا هر دو فایل جدول‌ها را Truncate می‌کنند:

```bash
$ docker exec assistant-db psql -U postgres -c "CREATE DATABASE assistant_test"
$ TEST_DATABASE_URL=postgres://postgres:assistant@localhost:5432/assistant_test npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  13 passed (13)
```

`UPDATE` شرطی در `claim()` را با خواندن، بررسی در JavaScript و نوشتن جایگزین کنید تا ببینید مورد «answers one message at a time per conversation» شکست می‌خورد: پنج یا شش پیام از ده پیام از Claim عبور می‌کنند. `preventCancel: true` را به `pipeThrough()` بدهید تا لغو در Wrapper متوقف شود و ببینید مورد «aborts the model call when the client goes away» شکست می‌خورد: فراخوانی Model هرگز Abort نمی‌شود.

#### چک‌لیست Production

تمام موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا نیز صدق می‌کند. به‌طور خاص برای این دستیار:

- **`ANTHROPIC_API_KEY` را در Secret Store پلتفرم خود نگه دارید** تا در زمان اجرا تزریق شود و `NODE_ENV` را روی `production` بگذارید که Fake Model را رد می‌کند.
- **اجازه دهید Stream عبور کند.** هر Proxy یا Load Balancer پیش از API باید پاسخ‌های `text/event-stream` را به‌محض رسیدن عبور دهد و اتصال را تا پایان پاسخ باز نگه دارد. Header `x-accel-buffering` مشکل nginx را حل می‌کند و Commentهای Keep-Alive، Idle Timeoutهای 15 ثانیه و بیشتر را پوشش می‌دهند. Middleware مربوط به [فشرده‌سازی](/http/compression) را روی Route چت نگذارید، زیرا پاسخ را Buffer می‌کند.
- **به‌محض اجرای بیش از یک Instance، ذخیره‌سازی Throttler را مشترک کنید**، وگرنه هر Instance به هر کاربر اجازهٔ ارسال 30 پیام در ساعت را می‌دهد.
- **مصرف هر کاربر را اندازه‌گیری کنید.** به Model مقدار `pricing` بدهید و رویدادهای مصرف هر فراخوانی را به‌ازای هر کاربر با `onUsage` آن فراخوانی ثبت کنید (بخش [مصرف، هزینه و بودجه‌ها](/ai/models#usage-cost-and-budgets) را ببینید).
- **تعیین کنید مکالمات چه مدت نگهداری شوند.** هر نوبت خروجی Toolهای خود را نگه می‌دارد، بنابراین یک یادداشت حذف‌شده تا زمانی که مکالماتی که آن را خوانده‌اند نیز حذف نشوند در آن‌ها باقی می‌ماند. مکالمات را پس از دورهٔ نگهداری و همچنین هنگام درخواست کاربر حذف کنید.
- **Toolها را به کارهایی محدود کنید که کاربر در هر حال مجاز به انجام آن‌ها است.** متنی که کاربر در یک یادداشت نوشته یا از جایی Paste کرده به Model می‌رسد و می‌تواند آن را هدایت کند. Toolها با هویت کاربر اجرا می‌شوند، بنابراین بدترین کاری که می‌تواند انجام دهد همان کاری است که خود کاربر می‌توانست انجام دهد. Toolهایی را که داده‌ها را حذف یا تخریب می‌کنند کنار بگذارید یا اجرای آن‌ها را منوط به تأیید انسانی کنید، همان‌طور که [اجراهای پایدار Agent](/ai/agents#durable-agent-runs) انجام می‌دهند.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) هر فراخوانی به سرویس‌دهندهٔ Model را روی Outbound Span آن در Trace مربوط به Request، همراه با نام Model، Tokenهای ورودی، خروجی و Cache شده و برای Stream، زمان رسیدن به نخستین رویداد را ثبت می‌کند؛ Promptها و پاسخ‌ها هرگز به Observe ارسال نمی‌شوند (بخش [فراخوانی‌های Model](/observability/sdk#فراخوانیهای-model) را ببینید). یک [قاعدهٔ Production](/observability/production-rules) می‌تواند تعداد فراخوانی‌های Model را که یک Request انجام می‌دهد محدود کند.

#### گام‌های بعدی

- یافتن یادداشت‌ها بر اساس معنا و نه تنها واژگان آن‌ها: [Embeddingها](/ai/embeddings).
- ارائهٔ همان Toolها به MCP Clientها مانند یک دستیار دسکتاپ: [سرویس‌دهی هم‌زمان به MCP Clientها](/ai/tools#serving-mcp-clients-too).
- منتظر ماندن یک Agent برای تأیید انسانی در طول راه‌اندازی‌های مجدد: [اجراهای پایدار Agent](/ai/agents#durable-agent-runs).
- Test کردن مستقل Agent Functionها و خروجی ساختاریافته: [Test کردن](/ai/testing).
- مشاهدهٔ فراخوانی‌های Model هر Request در Production: [Observability](/observability/overview).
