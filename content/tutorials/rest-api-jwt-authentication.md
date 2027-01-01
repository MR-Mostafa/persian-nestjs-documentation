### ساخت REST API با Authentication مبتنی بر JWT در Node.js

یک REST API آمادهٔ Production با Authentication مبتنی بر JWT در Node.js و TypeScript با NestJS و PostgreSQL بسازید؛ از یک فایل تا برنامه‌ای قابل Deploy.

این API یادداشت‌های شخصی را ذخیره می‌کند. کاربران با ایمیل و رمز عبور ثبت‌نام می‌کنند، یک JWT Access Token کوتاه‌عمر و یک Refresh Token چرخشی دریافت می‌کنند و تنها یادداشت‌های خودشان را می‌خوانند و می‌نویسند. هر جزء سازنده فصل اختصاصی خود را در این مستندات دارد؛ این آموزش آن‌ها را به ترتیبی کنار هم می‌گذارد که یک پروژهٔ واقعی به آن‌ها نیاز دارد و هر جا به جزئیات نیاز داشتید به فصل مربوط لینک می‌دهد.

در پایان، این API کارهای زیر را انجام می‌دهد:

- هر بدنهٔ Request، Query String و Route Parameter را با Schemaهای [Zod](https://zod.dev/) اعتبارسنجی می‌کند که در عین حال Type مربوط به Handlerها را نیز تعیین می‌کنند.
- ورود کاربران را با [`@nestjs/authentication`](/security/authentication) انجام می‌دهد: رمزهای عبور Hash شده با scrypt، Access Tokenهای HS256 و Refresh Tokenهایی که در هر بار استفاده Rotate می‌شوند و در صورت استفادهٔ مجدد، کل خانوادهٔ خود را لغو می‌کنند.
- کاربران، یادداشت‌ها و Refresh Tokenها را از طریق [Drizzle](/data/drizzle) در PostgreSQL نگه می‌دارد.
- وقتی پیکربندی آن ناقص یا دارای قالب نادرست باشد از راه‌اندازی خودداری می‌کند.
- سرعت حدس زدن رمزهای عبور را محدود می‌کند.
- با هر Response، Headerهای امنیتی ارسال می‌کند و Requestهای مرورگر را تنها از Originهای فهرست‌شده می‌پذیرد.
- خود را در یک سند OpenAPI همراه با Swagger UI توصیف می‌کند.
- به بررسی‌های Liveness و Readiness پاسخ می‌دهد و با دریافت `SIGTERM` به‌درستی متوقف می‌شود.
- Logهای خود را در محیط Production به‌صورت JSON و با پوشاندن رمزهای عبور و Tokenها می‌نویسد.
- End-to-End Testها را بدون نیاز به Server پایگاه‌داده اجرا می‌کند.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `GET /notes`, `GET /notes/:id`, `POST /notes`, `PATCH /notes/:id`, `DELETE /notes/:id` | [شروع با یک فایل](/tutorials/rest-api-jwt-authentication#شروع-با-یک-فایل) |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me` | [ورود کاربران با JWTها](/tutorials/rest-api-jwt-authentication#ورود-کاربران-با-jwtها) |
| `GET /docs` | [توصیف API با OpenAPI](/tutorials/rest-api-jwt-authentication#توصیف-api-با-openapi) |
| `GET /health/live`, `GET /health/ready` | [افزودن Health Checkها](/tutorials/rest-api-jwt-authentication#افزودن-health-checkها) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-rest-api-jwt-authentication](https://github.com/nestjs/example-rest-api-jwt-authentication) قرار دارد.

به Node.js نسخهٔ 22 یا بالاتر و از بخش دوم به بعد به یک PostgreSQL Server نیاز دارید.

#### شروع با یک فایل

پروژه را با [Nest CLI](/cli/overview) ایجاد کنید. گزینهٔ `--minimal` برنامه‌ای تولید می‌کند که کل کد آن یک فایل یعنی `src/main.ts` است (بخش [پروژه‌های تک‌فایلی](/cli/usages#one-file-projects) را ببینید). همچنین [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را نصب و به آن فایل متصل می‌کند؛ در فایل‌های خود برنامه هم این تنظیمات را حفظ می‌کنیم:

```bash
$ npm i -g @nestjs/cli
$ nest new notes-api --minimal
$ cd notes-api
```

[Node Adapter](/http/performance#node-adapter) و Zod را نصب کنید؛ Node Adapter، Nest را مستقیماً روی `node:http` اجرا می‌کند و سریع‌ترین در میان هر سه Adapter است. دیگر به Express Adapter نصب‌شده توسط CLI نیازی نیست:

```bash
$ npm i --save @nestjs/platform-node zod
$ npm uninstall @nestjs/platform-express @types/express
```

فایل `src/main.ts` را با نخستین نسخهٔ API جایگزین کنید. این نسخه فعلاً یادداشت‌ها را در حافظه نگه می‌دارد:

```typescript
@@filename(src/main)
import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  Patch,
  Post,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { NodeAdapter } from '@nestjs/platform-node';
import { z } from 'zod';

const { ObserveModule, ObserveInstrument } = createObserveModule();

const title = z.string().trim().min(1).max(200);
const body = z.string().max(10_000);

const createNoteSchema = z.object({ title, body: body.default('') });
type CreateNoteDto = z.infer<typeof createNoteSchema>;

// Every field optional, none nullable: a null title is a 400.
const updateNoteSchema = z.object({ title, body }).partial();
type UpdateNoteDto = z.infer<typeof updateNoteSchema>;

interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
class NotesService {
  private readonly notes = new Map<string, Note>();

  findAll(): Note[] {
    return [...this.notes.values()];
  }

  findOne(id: string): Note {
    const note = this.notes.get(id);
    if (!note) {
      throw new NotFoundException();
    }
    return note;
  }

  create(dto: CreateNoteDto): Note {
    const now = new Date();
    const note: Note = { id: randomUUID(), ...dto, createdAt: now, updatedAt: now };
    this.notes.set(note.id, note);
    return note;
  }

  update(id: string, dto: UpdateNoteDto): Note {
    const note = this.findOne(id);
    Object.assign(note, dto, { updatedAt: new Date() });
    return note;
  }

  remove(id: string): void {
    if (!this.notes.delete(id)) {
      throw new NotFoundException();
    }
  }
}

const noteId = { schema: z.uuid() };

@Controller('notes')
class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  findAll() {
    return this.notesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', noteId) id: string) {
    return this.notesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createNoteSchema }) dto: CreateNoteDto) {
    return this.notesService.create(dto);
  }

  @Patch(':id')
  update(@Param('id', noteId) id: string, @Body({ schema: updateNoteSchema }) dto: UpdateNoteDto) {
    return this.notesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', noteId) id: string) {
    this.notesService.remove(id);
  }
}

const app = await NestFactory.create(
  {
    imports: [
      ObserveModule.forRoot({
        // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
        appKey: process.env.OBSERVE_APP_KEY ?? '',
        appSecret: process.env.OBSERVE_APP_SECRET ?? '',
        serviceId: 'notes-api',
      }),
    ],
    controllers: [NotesController],
    providers: [NotesService],
  },
  new NodeAdapter(),
  { instrument: ObserveInstrument },
);
app.useGlobalPipes(new StandardSchemaValidationPipe());
await app.listen(process.env.PORT ?? 3000);
```

- برای Module کلاسی تعریف نشده است: `NestFactory.create()` فرادادهٔ Root Module را مستقیماً می‌گیرد (بخش [ساخت Root Module از فراداده](/modules#root-module-from-metadata) را ببینید). در بخش بعدی، وقتی لازم است برنامه Moduleهای خودش را Import کند، دوباره این کلاس را تعریف می‌کنیم. هنگام استفاده از Adapter، گزینه‌های برنامه، از جمله `instrument`، آرگومان سوم هستند.
- `StandardSchemaValidationPipe` هر Parameter دارای `schema` را با Zod یا سایر کتابخانه‌های [Standard Schema](https://standardschema.dev/) اعتبارسنجی می‌کند و خروجی Schema را به Handler تحویل می‌دهد، بنابراین `body` به‌طور پیش‌فرض رشتهٔ خالی و `title` بدون فاصلهٔ اضافی به Handler می‌رسد. Type استنتاج‌شدهٔ هر Schema همان Type مربوط به Parameter است، بنابراین نیازی به هماهنگ نگه داشتن کلاس‌های DTO نیست. بخش [اعتبارسنجی مبتنی بر Schema](/application/validation#اعتبارسنجی-مبتنی-بر-schema) را ببینید.
- `updateNoteSchema` از همان Schemaهای Field ساخته شده است، نه با `createNoteSchema.partial()`. Zod همچنان مقدار پیش‌فرض را درون `partial()` اعمال می‌کند، بنابراین اگر از این روش استفاده می‌کردیم، یک `PATCH` که فقط عنوان یادداشت را تغییر می‌دهد، بدنهٔ آن را هم به رشتهٔ خالی بازمی‌گرداند.
- Fieldهای اختیاری Nullable نیستند. یک `PATCH` با عنوان `null` به‌جای برخورد با قید `NOT NULL` پایگاه‌داده و دریافت 500، پاسخ 400 می‌گیرد.

برنامه را اجرا کنید و از Terminal دیگری آن را امتحان کنید (`--json` در curl نسخهٔ 7.82 و بالاتر یک `POST` با بدنهٔ JSON ارسال می‌کند):

```bash
$ npm run start:dev
```

یک یادداشت ایجاد کنید، سپس چند Request را امتحان کنید که در اعتبارسنجی رد می‌شوند:

```bash
$ curl localhost:3000/notes --json '{"title":"Buy milk"}'
{"id":"d90a31d3-2df2-447d-8d5e-c2b2e241a8eb","title":"Buy milk","body":"","createdAt":"2026-11-19T19:42:46.765Z","updatedAt":"2026-11-19T19:42:46.765Z"}
$ curl localhost:3000/notes --json '{"title":""}'
{"message":["title: Too small: expected string to have >=1 characters"],"error":"Bad Request","statusCode":400}
$ curl -X PATCH localhost:3000/notes/d90a31d3-2df2-447d-8d5e-c2b2e241a8eb --json '{"title":null}'
{"message":["title: Invalid input: expected string, received null"],"error":"Bad Request","statusCode":400}
$ curl localhost:3000/notes/not-a-uuid
{"message":["Invalid UUID"],"error":"Bad Request","statusCode":400}
```

#### ذخیرهٔ یادداشت‌ها در PostgreSQL

یادداشت‌ها در هر راه‌اندازی مجدد از بین می‌روند. آن‌ها را از طریق [`@nestjs/drizzle`](/data/drizzle) به PostgreSQL منتقل کنید و URL پایگاه‌داده را با [`@nestjs/config`](/application/configuration) از محیط بخوانید:

```bash
$ npm i --save @nestjs/config @nestjs/drizzle drizzle-orm@rc pg
$ npm i --save-dev drizzle-kit@rc @types/pg
```

برای پایگاه‌دادهٔ محلی، یک Container کافی است:

```bash
$ docker run -d --name notes-db -e POSTGRES_PASSWORD=notes -e POSTGRES_DB=notes -p 5432:5432 postgres:17
```

URL آن را به یک فایل `.env` در پوشهٔ ریشهٔ پروژه اضافه کنید. `ConfigModule` هنگام راه‌اندازی فایل را بارگذاری می‌کند و `drizzle-kit` نیز آن را می‌خواند:

```bash
DATABASE_URL=postgres://postgres:notes@localhost:5432/notes
```

این فایل در حال طولانی شدن است، بنابراین زمان مناسبی برای ساختاردهی به آن است. هر بخش به یک فایل اختصاصی زیر `src/` منتقل می‌شود و Root Module دوباره به یک کلاس تبدیل می‌شود، زیرا اکنون Moduleهای دیگر را Import می‌کند:

<div class="file-tree">
  <div class="item">src</div>
  <div class="children">
    <div class="item">database</div>
    <div class="children">
      <div class="item">schema.ts</div>
    </div>
    <div class="item">notes</div>
    <div class="children">
      <div class="item">notes.controller.ts</div>
      <div class="item">notes.module.ts</div>
      <div class="item">notes.schemas.ts</div>
      <div class="item">notes.service.ts</div>
    </div>
    <div class="item">app.module.ts</div>
    <div class="item">config.ts</div>
    <div class="item">main.ts</div>
  </div>
</div>

پیکربندی نیز یک Zod Schema است. `ConfigModule` هنگام راه‌اندازی، محیط را بر اساس آن اعتبارسنجی می‌کند و مقادیر برگردانده‌شده از Schema را ارائه می‌دهد، بنابراین `PORT` یک عدد است:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
});

export type Env = z.infer<typeof envSchema>;
```

جدول به زبان Schema در Drizzle:

```typescript
@@filename(src/database/schema)
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const notes = pgTable('notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export type Note = typeof notes.$inferSelect;
```

Schemaها به فایل اختصاصی خود منتقل می‌شوند. اکنون هنگام دریافت فهرست، اندازهٔ صفحه و Offset را مشخص می‌کنید. برای اندازهٔ صفحه سقفی تعیین شده است تا نتوان با یک Request کل جدول را خواند:

```typescript
@@filename(src/notes/notes.schemas)
import { z } from 'zod';

const title = z.string().trim().min(1).max(200);
const body = z.string().max(10_000);

export const createNoteSchema = z.object({ title, body: body.default('') });
export type CreateNoteDto = z.infer<typeof createNoteSchema>;

// Every field optional, none nullable: a null title is a 400.
// Not createNoteSchema.partial(): the default would reset `body` on every update.
export const updateNoteSchema = z.object({ title, body }).partial();
export type UpdateNoteDto = z.infer<typeof updateNoteSchema>;

export const listNotesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListNotesQuery = z.infer<typeof listNotesQuerySchema>;
```

Service روی پایگاه‌داده‌ای که `@InjectDrizzle()` تزریق می‌کند Query می‌زند:

```typescript
@@filename(src/notes/notes.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { notes, type Note } from '../database/schema.js';
import type { CreateNoteDto, ListNotesQuery, UpdateNoteDto } from './notes.schemas.js';

@Injectable()
export class NotesService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll({ limit, offset }: ListNotesQuery): Promise<Note[]> {
    return this.db
      .select()
      .from(notes)
      .orderBy(desc(notes.createdAt), desc(notes.id))
      .limit(limit)
      .offset(offset);
  }

  async findOne(id: string): Promise<Note> {
    const [note] = await this.db.select().from(notes).where(eq(notes.id, id));
    return note ?? notFound();
  }

  async create(dto: CreateNoteDto): Promise<Note> {
    const [note] = await this.db.insert(notes).values(dto).returning();
    return note;
  }

  async update(id: string, dto: UpdateNoteDto): Promise<Note> {
    // One statement, no read before the write: a concurrent DELETE can't be undone.
    const [note] = await this.db
      .update(notes)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(notes.id, id))
      .returning();
    return note ?? notFound();
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.db.delete(notes).where(eq(notes.id, id)).returning({ id: notes.id });
    if (deleted.length === 0) {
      notFound();
    }
  }
}

function notFound(): never {
  throw new NotFoundException('Note not found');
}
```

متد‌های `update()` و `remove()` از روی نتیجهٔ اجرای دستور تشخیص می‌دهند که یادداشت وجود دارد یا خیر. اگر Service ابتدا ردیف را بخواند و سپس ذخیره کند، میان این دو مرحله شکافی وجود دارد که در آن Request دیگری می‌تواند یادداشت را حذف کند و سپس عملیات ذخیره دوباره آن را در پایگاه‌داده می‌نویسد.

```typescript
@@filename(src/notes/notes.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  createNoteSchema,
  listNotesQuerySchema,
  updateNoteSchema,
  type CreateNoteDto,
  type ListNotesQuery,
  type UpdateNoteDto,
} from './notes.schemas.js';
import { NotesService } from './notes.service.js';

const noteId = { schema: z.uuid() };

@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  findAll(@Query({ schema: listNotesQuerySchema }) query: ListNotesQuery) {
    return this.notesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', noteId) id: string) {
    return this.notesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createNoteSchema }) dto: CreateNoteDto) {
    return this.notesService.create(dto);
  }

  @Patch(':id')
  update(@Param('id', noteId) id: string, @Body({ schema: updateNoteSchema }) dto: UpdateNoteDto) {
    return this.notesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', noteId) id: string) {
    return this.notesService.remove(id);
  }
}
```

Notes Module وظیفهٔ ثبت Controller و Service را دارد:

```typescript
@@filename(src/notes/notes.module)
import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

@Module({
  controllers: [NotesController],
  providers: [NotesService],
})
export class NotesModule {}
```

Root Module پیکربندی، پایگاه‌داده و Validation Pipe را ثبت می‌کند. `DrizzleModule.forRootAsync()`، URL را از `ConfigService` می‌خواند، یک Pool از `pg` باز می‌کند و هنگام توقف برنامه آن را می‌بندد:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { drizzle } from 'drizzle-orm/node-postgres';
import { envSchema, type Env } from './config.js';
import { NotesModule } from './notes/notes.module.js';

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
    NotesModule,
  ],
  providers: [{ provide: APP_PIPE, useClass: StandardSchemaValidationPipe }],
})
export class AppModule {}
```

- در `imports`، **`ObserveModule` اول می‌آید**، همانند [شروع سریع SDK](/observability/sdk#quick-start): Moduleها به ترتیب معکوس متوقف می‌شوند، بنابراین آخرین موردی است که متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [توقف](/observability/sdk#shutdown) را ببینید). `createObserveModule()` آن را همراه با `ObserveInstrument` برمی‌گرداند که `main.ts` به Nest ارسال می‌کند.
- **تا زمانی که پروژه را متصل نکنید، جفت کلید خالی است.** بدون آن، SDK چیزی ارسال نمی‌کند و هنگام راه‌اندازی این موضوع را اعلام می‌کند. دستور `npx @nestjs/observe link` مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` می‌نویسد و `--env-file .env` را به Scriptهای `start` اضافه می‌کند تا پیش از Import شدن `AppModule` و زمانی که SDK آن‌ها را می‌خواند در محیط موجود باشند: `ConfigModule` فایل را دیرتر از این زمان بارگذاری می‌کند (بخش [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) را ببینید). با مقدار خالی نیز، همانند Placeholderهایی که `nest new` می‌نویسد، مقدار از محیط خوانده می‌شود (بخش [خواندن جفت کلید از محیط](/observability/sdk#خواندن-جفت-کلید-از-محیط) را ببینید).

Pipe از `main.ts` به یک Provider از نوع `APP_PIPE` منتقل شد. همچنان روی همهٔ Routeها اعمال می‌شود و اکنون بخشی از `AppModule` است، بنابراین End-to-End Testهای پایان این آموزش نیز بدون تکرار تنظیمات `main.ts` آن را دریافت می‌کنند. `main.ts`، `ObserveInstrument` را از Root Module Import می‌کند و آن را در گزینه‌های برنامه ارسال می‌کند:

```typescript
@@filename(src/main)
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';

const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
});
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
await app.listen(config.get('PORT', { infer: true }));
```

`enableShutdownHooks()` باعث می‌شود برنامه با دریافت `SIGTERM`، که یک پلتفرم Container در هر Deploy ارسال می‌کند، بسته شود: HTTP Server پذیرش اتصال‌های جدید را متوقف می‌کند و Pool بسته می‌شود. بدون آن، فرایند صرفاً خاتمه می‌یابد.

یک فایل `drizzle.config.ts` به پوشهٔ ریشهٔ پروژه اضافه کنید:

```typescript
@@filename(drizzle.config)
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

نخستین Migration را از روی Schema بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=notes
$ npx drizzle-kit migrate
```

برنامه را دوباره راه‌اندازی کنید. یادداشت‌ها اکنون پس از راه‌اندازی مجدد باقی می‌مانند و در صورت وجود خطا در پیکربندی، برنامه پیش از پاسخ‌گویی به اولین Request متوقف می‌شود:

```bash
$ DATABASE_URL=not-a-url npm run start
ERROR [ExceptionHandler] Error: Config validation error: DATABASE_URL: Invalid URL
```

#### ورود کاربران با JWTها

هر کسی می‌تواند همهٔ یادداشت‌ها را بخواند و تغییر دهد. در گام بعد، کاربران ثبت‌نام می‌کنند، برای دریافت Token وارد می‌شوند و تنها یادداشت‌های خودشان را می‌بینند. [`@nestjs/authentication`](/security/authentication) بخش‌های حساس امنیتی را انجام می‌دهد: Hash کردن رمزهای عبور، امضا و اعتبارسنجی Tokenها و Rotate کردن Refresh Tokenها. همچنین یک Global Guard ثبت می‌کند، بنابراین هر Route به یک کاربر واردشده نیاز دارد مگر اینکه آن را عمومی علامت‌گذاری کنید:

```bash
$ npm i --save @nestjs/authentication
```

یک Signing Secret به `.env` اضافه کنید. باید دست‌کم 32 بایت باشد:

```bash
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

Schema پیکربندی وجود آن را الزامی می‌کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  // Signs the access tokens: at least 32 bytes.
  JWT_SECRET: z.string().min(32),
});

export type Env = z.infer<typeof envSchema>;
```

سه جدول را در Schema تعریف می‌کنیم: جدول کاربران، جدول `refresh_tokens` برای Refresh Tokenهای این پکیج و جدول یادداشت‌ها که اکنون برای هر یادداشت یک مالک دارد:

```typescript
@@filename(src/database/schema)
import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const notes = pgTable(
  'notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [index('notes_owner_id_created_at_idx').on(table.ownerId, table.createdAt)],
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

export type Note = typeof notes.$inferSelect;
```

Migration را بسازید و اعمال کنید. ستون `owner_id` الزامی است و یادداشت‌هایی که در بخش قبلی ساختید مالکی ندارند، بنابراین ابتدا جدول را خالی کنید (در محیط توسعه):

```bash
$ docker exec notes-db psql -U postgres -d notes -c "TRUNCATE notes"
$ npx drizzle-kit generate --name=users
$ npx drizzle-kit migrate
```

##### کاربران

این پکیج هرگز جدول کاربران شما را نمی‌خواند. برای دریافت اطلاعات کاربر به کد شما رجوع می‌کند و تعریف کاربر هم بر عهدهٔ کد شماست:

```typescript
@@filename(src/users/user)
export interface User {
  id: string;
  email: string;
  createdAt: Date;
}
```

Repository تنها کدی است که Hashهای رمز عبور را می‌بیند. هر آنچه برمی‌گرداند یک `User` بدون Hash است، بنابراین یک کاربر می‌تواند از یک Route برگردانده شود یا Log شود بدون اینکه Hash نشت کند:

```typescript
@@filename(src/users/users.repository)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users } from '../database/schema.js';
import type { User } from './user.js';

const columns = { id: users.id, email: users.email, createdAt: users.createdAt };

/** Only `User` objects leave this class: password hashes stay inside. */
@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** The new user, or `null` when the email is taken. */
  async create(email: string, passwordHash: string): Promise<User | null> {
    // One statement: two sign-ups with the same email can't both succeed.
    const [user] = await this.db
      .insert(users)
      .values({ email: normalize(email), passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning(columns);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db.select(columns).from(users).where(eq(users.id, id));
    return user ?? null;
  }

  /** For password sign-in only. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, normalize(email)));
    if (!row) {
      return null;
    }
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}

const normalize = (email: string) => email.trim().normalize('NFC').toLowerCase();
```

مسیر `GET /me` کاربر واردشده را برمی‌گرداند. `@CurrentUser()` کاربری را تزریق می‌کند که Authentication Guard برای Request بارگذاری کرده است:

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

Users Module وظیفهٔ ثبت Controller و Repository را دارد و Repository را برای کد Authentication Export می‌کند:

```typescript
@@filename(src/users/users.module)
import { Module } from '@nestjs/common';
import { MeController } from './me.controller.js';
import { UsersRepository } from './users.repository.js';

@Module({
  controllers: [MeController],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
```

یک بار User Type خود را به پکیج معرفی کنید تا `@CurrentUser('id')` تنها کلیدهای `User` را بپذیرد:

```typescript
@@filename(src/auth/auth-types)
import type { User } from '../users/user.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}
```

##### رمزهای عبور و Tokenها

`PasswordHasher` رمزهای عبور را با scrypt از `node:crypto` با Parameterهای پیشنهادی OWASP و روی Thread Pool متعلق به libuv Hash می‌کند. یک Service دو کاری را که Controller نیاز دارد Wrap می‌کند:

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
    const user = await this.usersRepository.create(email, await this.passwordHasher.hash(password));
    if (!user) {
      throw new ConflictException('Email already registered');
    }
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

`verify()` همیشه `passwordHasher.verify()` را فراخوانی می‌کند، حتی وقتی چنین کاربری وجود نداشته باشد. اگر برای ایمیل ناشناس بلافاصله از متد خارج می‌شدیم، پاسخ ظرف چند میلی‌ثانیه آماده می‌شد، در حالی که بررسی رمز عبور اشتباه چند صد میلی‌ثانیه طول می‌کشد. در این صورت هر کسی می‌توانست از روی زمان پاسخ تشخیص دهد کدام ایمیل‌ها حساب کاربری دارند.

یک **Credential Provider** یک Request را به یک کاربر تبدیل می‌کند. `JwtBearerProvider`، Header `Authorization` را می‌خواند، امضا، `exp`، `iss` و `aud` مربوط به Token را بررسی می‌کند و Claimهای اعتبارسنجی‌شده را به `validate()` شما می‌دهد تا کاربر را بارگذاری کند:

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
    super({ realm: 'notes' });
    registry.registerProvider(this);
  }

  // Called once the signature, `exp`, `iss` and `aud` checked out.
  // Returning null (the user was deleted) rejects the token.
  validate({ sub }: JwtClaims) {
    return sub ? this.usersRepository.findById(sub) : null;
  }
}
```

بدنه‌های Request مربوط به Routeهای ورود:

```typescript
@@filename(src/auth/auth.schemas)
import { z } from 'zod';

export const signUpSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
});
export type SignUpDto = z.infer<typeof signUpSchema>;

// No minimum here: a password set under an older rule still signs in.
export const signInSchema = z.object({
  email: z.email(),
  password: z.string().max(128),
});
export type SignInDto = z.infer<typeof signInSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
```

Controller، Tokenها را با `TokenService` صادر می‌کند:

```typescript
@@filename(src/auth/auth.controller)
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';
import {
  refreshTokenSchema,
  signInSchema,
  signUpSchema,
  type RefreshTokenDto,
  type SignInDto,
  type SignUpDto,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly tokenService: TokenService,
  ) {}

  @Post('sign-up')
  async signUp(@Body({ schema: signUpSchema }) body: SignUpDto) {
    const user = await this.credentialsService.register(body.email, body.password);
    return this.tokenService.issue(user.id, { method: 'password', claims: { amr: ['pwd'] } });
  }

  @Post('token')
  @HttpCode(200)
  async token(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentialsService.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokenService.issue(user.id, { method: 'password', claims: { amr: ['pwd'] } });
  }

  // An unknown, expired or reused refresh token gets a 401.
  @Post('token/refresh')
  @HttpCode(200)
  refresh(@Body({ schema: refreshTokenSchema }) body: RefreshTokenDto) {
    return this.tokenService.refresh(body.refreshToken);
  }

  // Signs this device out. Unknown tokens get the same answer, as in RFC 7009.
  @Post('token/revoke')
  @HttpCode(204)
  async revoke(@Body({ schema: refreshTokenSchema }) body: RefreshTokenDto) {
    await this.tokenService.revoke(body.refreshToken);
  }
}
```

- قرار دادن `@Public()` روی کلاس، Authentication را برای این چهار Route کنار می‌گذارد. هر Route دیگری در برنامه به یک Access Token معتبر نیاز دارد.
- Routeهای `POST` به‌طور پیش‌فرض `201 Created` پاسخ می‌دهند. صدور Token برای یک حساب موجود چیزی ایجاد نمی‌کند، بنابراین `token` و `refresh` مقدار `@HttpCode(200)` را تنظیم می‌کنند.
- `issue()` یک Access Token امضاشده با گزینه‌های `accessToken` در گام بعدی، یک Refresh Token و `expiresIn` یعنی طول عمر Access Token بر حسب ثانیه را برمی‌گرداند. `refresh()` یک Refresh Token را مصرف می‌کند و جانشین آن را همراه با یک Access Token جدید برمی‌گرداند. اگر یک Refresh Token مصرف‌شده دوباره برگردد، دو طرف آن را در اختیار دارند، یعنی یک سارق و Client، بنابراین پکیج کل خانواده را لغو می‌کند و هر دو باید دوباره وارد شوند. بخش [صدور Token برای برنامهٔ موبایل](/security/authentication#issue-tokens-to-the-mobile-app) را ببینید.

##### ذخیرهٔ Refresh Tokenها

Refresh Tokenها بخشی از State برنامه‌اند و این پکیج State را در Storeهایی نگه می‌دارد که شما ثبت می‌کنید. اگر Store ثبت نکنید، Tokenها در حافظه نگهداری می‌شوند، با راه‌اندازی مجدد از بین می‌روند و بین Instanceها به اشتراک گذاشته نمی‌شوند. اگر `NODE_ENV` روی `production` تنظیم شده باشد، پکیج بدون Store راه‌اندازی نمی‌شود. این Store، `RefreshTokenStore` را با Drizzle پیاده‌سازی می‌کند و خودش را در Constructor ثبت می‌کند:

```typescript
@@filename(src/auth/drizzle-refresh-token.store)
import { Injectable } from '@nestjs/common';
import { AuthenticationStorage, type RefreshTokenRecord, type RefreshTokenStore } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray, isNull, lte, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { refreshTokens } from '../database/schema.js';

/** Refresh tokens in PostgreSQL, shared by every instance of the API. */
@Injectable()
export class DrizzleRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db.select().from(refreshTokens).where(eq(refreshTokens.id, id));
    if (!row) {
      return undefined;
    }
    const { revoked: _, usedAt, claims, ...token } = row;
    return { ...token, usedAt: usedAt ?? undefined, claims: claims ?? undefined };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.db.insert(refreshTokens).values(record);
    // Families past their absolute lifetime can go.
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
}
```

`markRefreshTokenUsed()` مهم‌ترین متد است. این متد یک `UPDATE` شرطی واحد است، بنابراین وقتی یک سارق و Client هم‌زمان با یک Token واحد تازه‌سازی انجام دهند، دقیقاً یکی برنده می‌شود و تلاش دیگری خانواده را لغو می‌کند. اگر یک Store ابتدا ردیف را بخواند، `usedAt` را بررسی کند و سپس بنویسد، به هر دو اجازهٔ عبور می‌دهد. بخش [قرارداد Store](/security/authentication#قرارداد-store) قاعدهٔ هر متد را فهرست می‌کند و [Testهای](/tutorials/rest-api-jwt-authentication#test-it) پایان این آموزش آن‌ها را بررسی می‌کنند.

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleRefreshTokenStore } from './drizzle-refresh-token.store.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [JwtAuth, CredentialsService, DrizzleRefreshTokenStore],
})
export class AuthModule {}
```

##### ثبت Module

`AuthenticationModule` را با کلید، Issuer، Audience و طول عمر Access Tokenها و طول عمرهای Refresh Tokenها در Root Module ثبت کنید:

```typescript
@@filename(src/app.module)
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
// ...

@Module({
  imports: [
    ObserveModule.forRoot({
      // ...
    }),
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      // ...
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
    UsersModule,
    AuthModule,
    NotesModule,
  ],
  providers: [{ provide: APP_PIPE, useClass: StandardSchemaValidationPipe }],
})
export class AppModule {}
```

با یک Secret به‌عنوان کلید، Tokenها با HS256 امضا می‌شوند. عمر یک Access Token برابر 15 دقیقه، یک Refresh Token برابر 30 روز و یک خانواده از Refresh Tokenها حداکثر 90 روز است، صرف‌نظر از اینکه چند بار Rotate شود. طول عمرها بر حسب میلی‌ثانیه یا رشته‌هایی مانند `'15m'` هستند؛ برخلاف `@nestjs/jwt`، یک عدد ساده به معنای ثانیه نیست.

##### یادداشت‌ها متعلق به مالک خود هستند

اکنون هر Query یادداشت شامل مالک است. Service شناسهٔ کاربر را به‌عنوان نخستین آرگومان می‌گیرد:

```typescript
@@filename(src/notes/notes.service)
import { and, desc, eq } from 'drizzle-orm';
// ...

@Injectable()
export class NotesService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll(ownerId: string, { limit, offset }: ListNotesQuery): Promise<Note[]> {
    return this.db
      .select()
      .from(notes)
      .where(eq(notes.ownerId, ownerId))
      .orderBy(desc(notes.createdAt), desc(notes.id))
      .limit(limit)
      .offset(offset);
  }

  async findOne(ownerId: string, id: string): Promise<Note> {
    const [note] = await this.db.select().from(notes).where(this.owned(ownerId, id));
    return note ?? notFound();
  }

  async create(ownerId: string, dto: CreateNoteDto): Promise<Note> {
    const [note] = await this.db
      .insert(notes)
      .values({ ...dto, ownerId })
      .returning();
    return note;
  }

  async update(ownerId: string, id: string, dto: UpdateNoteDto): Promise<Note> {
    // One conditional statement: no read-then-write window, and another
    // user's note is as missing as one that doesn't exist.
    const [note] = await this.db
      .update(notes)
      .set({ ...dto, updatedAt: new Date() })
      .where(this.owned(ownerId, id))
      .returning();
    return note ?? notFound();
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const deleted = await this.db.delete(notes).where(this.owned(ownerId, id)).returning({ id: notes.id });
    if (deleted.length === 0) {
      notFound();
    }
  }

  private owned(ownerId: string, id: string) {
    return and(eq(notes.id, id), eq(notes.ownerId, ownerId));
  }
}
```

مالکیت یادداشت در بند `WHERE` هر دستور بررسی می‌شود. به این ترتیب، بررسی جداگانه‌ای پس از خواندن وجود ندارد که فراموش شود و بین بررسی و نوشتن هم فاصله‌ای نمی‌افتد. برای یادداشت کاربری دیگر همان پاسخ 404 برگردانده می‌شود که برای یادداشت ناموجود برمی‌گردد. در نتیجه مشخص نمی‌شود کدام شناسه‌ها در حال استفاده‌اند.

Controller شناسهٔ کاربر واردشده را با `@CurrentUser('id')` ارسال می‌کند:

```typescript
@@filename(src/notes/notes.controller)
import { CurrentUser } from '@nestjs/authentication';
// ...

@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  findAll(@CurrentUser('id') userId: string, @Query({ schema: listNotesQuerySchema }) query: ListNotesQuery) {
    return this.notesService.findAll(userId, query);
  }

  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', noteId) id: string) {
    return this.notesService.findOne(userId, id);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createNoteSchema }) dto: CreateNoteDto) {
    return this.notesService.create(userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', noteId) id: string,
    @Body({ schema: updateNoteSchema }) dto: UpdateNoteDto,
  ) {
    return this.notesService.update(userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser('id') userId: string, @Param('id', noteId) id: string) {
    return this.notesService.remove(userId, id);
  }
}
```

برنامه را دوباره راه‌اندازی کنید. هنگام راه‌اندازی، Module زنجیرهٔ Providerها و محل نگهداری Refresh Tokenها را Log می‌کند:

```bash
LOG [AuthenticationModule] AuthenticationRegistry: providers JwtAuth
LOG [AuthenticationModule] AuthenticationStorage: DrizzleRefreshTokenStore (refreshTokens)
```

Requestهای بدون Token پاسخ 401 می‌گیرند که مشخص می‌کند API چه چیزی می‌پذیرد:

```bash
$ curl -i localhost:3000/notes
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="notes"
{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}
```

ثبت‌نام کنید. Response حاوی Tokenها است (اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"6fUCXRhy1e5O-3wb...","expiresIn":900}
```

از Access Token برای یادداشت‌ها استفاده کنید:

```bash
$ TOKEN=eyJhbGciOiJIUzI1NiIs...
$ curl localhost:3000/notes -H "Authorization: Bearer $TOKEN" --json '{"title":"Ship the guide"}'
{"id":"30694f2b-551c-40ab-b0ed-f789acd6381b","ownerId":"43bec047-ad99-4c34-b3e7-3f415127213d","title":"Ship the guide","body":"","createdAt":"2026-11-19T19:57:21.213Z","updatedAt":"2026-11-19T19:57:21.213Z"}
$ curl localhost:3000/me -H "Authorization: Bearer $TOKEN"
{"id":"43bec047-ad99-4c34-b3e7-3f415127213d","email":"ada@example.com","createdAt":"2026-11-19T19:57:21.095Z"}
```

کاربر دومی که ثبت‌نام می‌کند، هنگام درخواست یادداشت Ada پاسخ 404 می‌گیرد و هنگام دریافت فهرست یادداشت‌ها، فهرستی خالی می‌بیند. وقتی Access Token منقضی شود، Client، Refresh Token را با Tokenهای جدید مبادله می‌کند. دو بار استفاده از یک Refresh Token خانوادهٔ آن را لغو می‌کند، بنابراین حتی جانشین آن نیز از کار می‌افتد:

```bash
$ curl localhost:3000/auth/token/refresh --json '{"refreshToken":"6fUCXRhy1e5O-3wb..."}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"6CnPc_hiBJUwDubp...","expiresIn":900}
$ curl localhost:3000/auth/token/refresh --json '{"refreshToken":"6fUCXRhy1e5O-3wb..."}'
{"message":"Refresh token reused","error":"Unauthorized","statusCode":401}
$ curl localhost:3000/auth/token/refresh --json '{"refreshToken":"6CnPc_hiBJUwDubp..."}'
{"message":"Refresh token invalid","error":"Unauthorized","statusCode":401}
```

یک Access Token دست‌کاری‌شده یا منقضی‌شده پاسخ 401 می‌گیرد که دلیل آن را، مطابق RFC 6750، به Client می‌گوید:

```bash
WWW-Authenticate: Bearer realm="notes", error="invalid_token", error_description="invalid signature"
```

#### اعمال Rate Limit برای ورود

در حال حاضر یک Script می‌تواند با همان سرعتی که Server پاسخ می‌دهد، رمزهای عبور مختلف را امتحان کند. [`@nestjs/throttler`](/security/rate-limiting) نرخ Requestها را محدود می‌کند:

```bash
$ npm i --save @nestjs/throttler
```

محدودیت صرفاً بر اساس نشانی IP برای ورود بیش از حد کلی است: کاربرانی که از طریق یک نشانی IP مشترک در محل کار یا شبکهٔ اپراتور متصل می‌شوند، همگی مشمول یک محدودیت‌اند. از دو [تعریف Throttler](/security/rate-limiting#multiple-throttler-definitions) استفاده کنید، همان‌طور که در [فصل Authentication](/security/authentication#rate-limit-sign-in) انجام شده است. `default` به ازای هر نشانی IP روی همهٔ Routeها شمارش می‌کند و `account` در هر Request که حساب کاربری در بدنهٔ آن مشخص شده باشد، به ازای هر ترکیب ایمیل و نشانی IP شمارش می‌کند:

```typescript
@@filename(src/auth/account-email)
/** The address the request body names, trimmed, lowercased and in Unicode NFC, or `''`. */
export function accountEmail(req: { body?: { email?: unknown } }): string {
  const email = req.body?.email;
  return typeof email === 'string' ? email.trim().normalize('NFC').toLowerCase() : '';
}
```

هر دو تعریف را همراه با `ThrottlerGuard` به‌عنوان یک Global Guard در Root Module ثبت کنید:

```typescript
@@filename(src/app.module)
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { accountEmail } from './auth/account-email.js';
// ...

@Module({
  imports: [
    // ...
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
    NotesModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
```

Guard مربوط به Throttler در Root Module ثبت شده است، بنابراین پیش از Authentication Guard اجرا می‌شود و Requestهای دارای Tokenهای حدس‌زده‌شده نیز در محدودیت شمرده می‌شوند. Routeهای ورود را سخت‌گیرانه‌تر کنید:

```typescript
@@filename(src/auth/auth.controller)
import { SkipThrottle, Throttle, hours, minutes } from '@nestjs/throttler';
// ...

@SkipThrottle({ account: true })
@Throttle({ default: { limit: 10, ttl: hours(1) } })
@Post('sign-up')
// ...

@Throttle({
  default: { limit: 30, ttl: minutes(15) },
  account: { limit: 5, ttl: minutes(15) },
})
@Post('token')
// ...
```

در هر ثبت‌نام یک نشانی ایمیل جدید وارد می‌شود، بنابراین محدودیت `account` برای ثبت‌نام اعمال نمی‌شود و محدودیت بر اساس نشانی IP است. پس از پنج رمز عبور اشتباه برای یک حساب، ششمین تلاش پاسخ 429 می‌گیرد، در حالی که سایر حساب‌ها همچنان می‌توانند از همان نشانی وارد شوند:

```bash
$ curl -i localhost:3000/auth/token --json '{"email":"dave@example.com","password":"guess 6"}'
HTTP/1.1 429 Too Many Requests
Retry-After-account: 900
{"statusCode":429,"message":"ThrottlerException: Too Many Requests"}
```

> info **نکته** Throttler به‌طور پیش‌فرض در حافظه شمارش می‌کند، بنابراین هر Instance جداگانه شمارش می‌کند. با بیش از یک Instance، از یک [فضای ذخیره‌سازی](/security/rate-limiting#storages) مشترک مانند Redis استفاده کنید. پشت یک Load Balancer، گزینهٔ `trustProxy` را به `NodeAdapter` ارسال کنید (بخش [گزینه‌های Node Adapter](/http/performance#node-adapter-options) را ببینید) تا Tracker نشانی Client را ببیند نه نشانی Proxy را.

#### تنظیم Headerهای امنیتی و CORS

هر API که مرورگرها آن را فراخوانی می‌کنند، در نقطهٔ ارتباط با مرورگر به دو تنظیم دیگر نیاز دارد. Headerهای امنیتی به مرورگرها می‌گویند چه تمهیداتی را برای محافظت از کاربر فعال کنند، مثلاً اجازه ندهند صفحه در یک Frame نمایش داده شود یا از حدس زدن Content Type یک Response خودداری کنند. CORS تصمیم می‌گیرد Scriptهای کدام وب‌سایت‌ها می‌توانند از مرورگر بازدیدکننده API را فراخوانی کنند و پاسخ‌ها را بخوانند.

`app.useSecurityHeaders()`، که از Nest نسخهٔ 12.1 به‌صورت داخلی وجود دارد، همان Headerهایی را که [Helmet](https://helmetjs.github.io/) با پیش‌فرض‌های خود ارسال می‌کند بدون نیاز به پکیج جداگانه می‌فرستد (بخش [Headerهای امنیتی](/security/helmet) را ببینید). آن را بلافاصله پس از ایجاد برنامه فراخوانی کنید تا Headerهای آن روی هر Response، از جمله خطاها، قرار گیرند. CORS، Originها را از پیکربندی می‌گیرد:

```typescript
@@filename(src/main)
// ...

const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
});
app.useSecurityHeaders();
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });

await app.listen(config.get('PORT', { infer: true }));
```

Originها را در یک متغیر با ویرگول از هم جدا می‌کنید. Schema پیکربندی هنگام راه‌اندازی مقدار این متغیر را به فهرستی از URLها تبدیل می‌کند و اگر یکی از مقادیر URL نباشد، پیکربندی را رد می‌کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

export const envSchema = z.object({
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
});

export type Env = z.infer<typeof envSchema>;
```

Originهای برنامهٔ وب خود را در `.env` فهرست کنید:

```bash
CORS_ORIGINS=https://app.example.com
```

- **در پیکربندی پیش‌فرض این برنامه، فهرست Originهای مجاز خالی است.** فراخوانی `enableCors()` بدون `origin` به هر وب‌سایتی با `Access-Control-Allow-Origin: *` پاسخ می‌دهد، بنابراین هر صفحه‌ای که یک کاربر واردشده از آن بازدید کند می‌تواند از مرورگر او API را فراخوانی کند و پاسخ‌ها را بخواند (بخش [Originهای مجاز پیش‌فرض](/security/cors#originهای-مجاز-پیشفرض) را ببینید). با فهرست خالی، هیچ وب‌سایتی چنین دسترسی‌ای ندارد. `curl`، برنامه‌های موبایل و سایر Serverها تحت تأثیر قرار نمی‌گیرند، زیرا CORS توسط مرورگرها اعمال می‌شود.
- **بدون گزینهٔ `credentials`.** این API با یک Bearer Token احراز هویت می‌کند که برنامهٔ وب خودش آن را در Header `Authorization` ارسال می‌کند. Cookieها و گزینهٔ `credentials: true` همراه آن‌ها در میان نیستند.
- **Swagger UI همچنان کار می‌کند.** Scriptها و Stylesheetهای خود را از خود برنامه بارگذاری می‌کند که `Content-Security-Policy` پیش‌فرض اجازهٔ آن را می‌دهد. با این حال، اگر از هر جایی جز `localhost` روی HTTP ساده ارائه شود، Assetهای آن به HTTPS ارتقا می‌یابند و بارگذاری نمی‌شوند؛ بخش [Swagger UI و GraphQL IDEها](/security/helmet#swagger-ui-and-graphql-ides) را ببینید.

اکنون هر Response این Headerها را همراه دارد (برخی اینجا حذف شده‌اند):

```bash
$ curl -i localhost:3000/health/live
HTTP/1.1 200 OK
Content-Security-Policy: default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self' https: 'unsafe-inline';upgrade-insecure-requests
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
Referrer-Policy: no-referrer
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
...
```

مرورگر پیش از ارسال یک `PATCH` از نوع Cross-Origin همراه با Header `Authorization` از Server اجازه می‌گیرد. اگر Origin در فهرست باشد، پاسخ مثبت می‌گیرد:

```bash
$ curl -i -X OPTIONS localhost:3000/notes -H "Origin: https://app.example.com" -H "Access-Control-Request-Method: PATCH" -H "Access-Control-Request-Headers: authorization,content-type"
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.example.com
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
```

هر Origin دیگری Header `Access-Control-Allow-Origin` را دریافت نمی‌کند، بنابراین مرورگر آن از ارسال Request خودداری می‌کند:

```bash
$ curl -i -X OPTIONS localhost:3000/notes -H "Origin: https://evil.example" -H "Access-Control-Request-Method: PATCH" -H "Access-Control-Request-Headers: authorization"
HTTP/1.1 204 No Content
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
```

#### توصیف API با OpenAPI

[`@nestjs/swagger`](/openapi/introduction) از روی Controllerها یک سند OpenAPI تولید می‌کند. Zod نسخهٔ 4.2 و بالاتر خودش JSON Schema ارائه می‌دهد، بنابراین بدنه‌های Request و Query Parameterها بدون نیاز به پیکربندی اضافی از همان Schemaهایی می‌آیند که آن‌ها را اعتبارسنجی می‌کنند (بخش [Standard Schema](/openapi/introduction#standard-schema-zod-valibot) را ببینید):

```bash
$ npm i --save @nestjs/swagger
```

سند را بسازید و Swagger UI را از `main.ts` ارائه دهید. `addSecurityRequirements('bearer')` اعلام می‌کند هر Operation به Bearer Token نیاز دارد که دقیقاً رفتار API است: Authentication Guard سراسری است و تنها Routeهای دارای `@Public()` از آن صرف‌نظر می‌کنند:

```typescript
@@filename(src/main)
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
// ...

const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
});
app.useSecurityHeaders();
// ...

const document = new DocumentBuilder()
  .setTitle('Notes API')
  .setVersion('1.0')
  .addBearerAuth()
  .addSecurityRequirements('bearer')
  .build();
SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));
```

Swagger از `@Public()` اطلاعی ندارد، بنابراین Routeهای عمومی را برای آن نیز علامت‌گذاری کنید. `@ApiSecurity()` با یک الزام خالی به OpenAPI می‌گوید آن Operation نیازی به Authentication ندارد و Swagger UI قفلی کنار آن نشان نمی‌دهد:

```typescript
@@filename(src/auth/auth.controller)
import { ApiSecurity } from '@nestjs/swagger';
// ...

@Public()
@ApiSecurity({})
@Controller('auth')
export class AuthController {
  // ...
}
```

Swagger UI در `http://localhost:3000/docs` و سند در `http://localhost:3000/docs-json` قرار دارند. یک Token زیر **Authorize** وارد کنید تا Swagger UI آن را با هر Request نیازمند Token ارسال کند. بدنهٔ `POST /notes` در آنجا همان Zod Schema تبدیل‌شده است:

```json
{
  "type": "object",
  "properties": {
    "title": { "type": "string", "minLength": 1, "maxLength": 200 },
    "body": { "default": "", "type": "string", "maxLength": 10000 }
  },
  "required": ["title"]
}
```

#### افزودن Health Checkها

یک پلتفرم Container دو پرسش مطرح می‌کند: آیا فرایند زنده است و آیا هم‌اکنون می‌تواند به Requestها پاسخ دهد؟ [`@nestjs/terminus`](/reliability/terminus) به هر دو پاسخ می‌دهد:

```bash
$ npm i --save @nestjs/terminus
```

Terminus فاقد Indicator برای Drizzle است، بنابراین بررسی Readiness از طریق یک [Indicator سفارشی](/reliability/terminus#custom-health-indicator) یک Query اجرا می‌کند:

```typescript
@@filename(src/health/database.health)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @InjectDrizzle() private readonly db: NodePgDatabase,
  ) {}

  isHealthy(key: string) {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        await this.db.execute(sql`select 1`);
      })
      .withTimeout('1s');
  }
}
```

Controller هر دو بررسی را به‌صورت عمومی و خارج از Rate Limit ارائه می‌دهد:

```typescript
@@filename(src/health/health.controller)
import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiSecurity } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { DatabaseHealthIndicator } from './database.health.js';

@Public()
@ApiSecurity({})
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
```

Health Module، Terminus را Import می‌کند و Indicator را فراهم می‌کند:

```typescript
@@filename(src/health/health.module)
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [DatabaseHealthIndicator],
})
export class HealthModule {}
```

`HealthModule` را به بخش imports در `AppModule` اضافه کنید. این بررسی‌ها عمومی هستند و از Rate Limit صرف‌نظر می‌کنند، زیرا پلتفرم هر چند ثانیه یک بار آن‌ها را فراخوانی می‌کند. وضعیت پایگاه‌داده در بررسی Liveness نقشی ندارد، زیرا راه‌اندازی مجدد برنامه مشکل پایگاه‌داده را برطرف نمی‌کند. وقتی پایگاه‌داده دیگر پاسخ ندهد، بررسی Readiness ظرف Timeout یک‌ثانیه‌ای خود شکست می‌خورد و پلتفرم تا زمانی که دوباره موفق شود ارسال ترافیک به این Instance را متوقف می‌کند:

```bash
$ curl localhost:3000/health/ready
{"status":"ok","info":{"database":{"responseTime":2,"status":"up"}},"error":{},"details":{"database":{"responseTime":2,"status":"up"}}}
$ docker pause notes-db
$ curl -i localhost:3000/health/ready
HTTP/1.1 503 Service Unavailable
{"status":"error","info":{},"error":{"database":{"message":"timeout of 1000ms exceeded","responseTime":1001,"status":"down"}},"details":{"database":{"message":"timeout of 1000ms exceeded","responseTime":1001,"status":"down"}}}
$ docker unpause notes-db
```

#### ثبت Log در قالب JSON

در محیط توسعه، Logger متعلق به Nest خط‌های خوانا می‌نویسد. در محیط Production، پلتفرم آنچه را فرایند روی stdout می‌نویسد جمع‌آوری می‌کند و جست‌وجو در Logها وقتی هر خط یک JSON Object قابل فیلتر بر اساس سطح، Context یا هر Field باشد بسیار کارآمدتر است. `ConsoleLogger` در Nest خودش JSON می‌نویسد (بخش [ثبت Log در قالب JSON](/application/logger#ثبت-log-در-قالب-json) را ببینید):

```typescript
@@filename(src/main)
import { ConsoleLogger } from '@nestjs/common';
// ...

const production = process.env.NODE_ENV === 'production';
const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  logger: new ConsoleLogger({
    // One JSON object per line in production; readable text in development.
    json: production,
    // Masks these properties wherever they appear in a logged object.
    redact: ['password', 'authorization', 'accessToken', 'refreshToken'],
  }),
});
app.useSecurityHeaders();
// ...
```

- **Logger پیش از خواندن `.env` توسط `ConfigModule` ساخته می‌شود**، بنابراین `NODE_ENV` را از محیط فرایند می‌خواند، جایی که پلتفرم شما آن را در محیط Production تنظیم می‌کند.
- **`redact` یک لایهٔ محافظتی است.** هر جا یک Property با یکی از این نام‌ها در یک Object ثبت‌شده در Log، در هر عمقی و صرف‌نظر از بزرگی یا کوچکی حروف ظاهر شود، مقدار آن به‌صورت `"[REDACTED]"` نوشته می‌شود. حتی اگر کسی حین اشکال‌زدایی کل بدنهٔ یک Request یا Headerها را Log کند، رمز عبور و Tokenها در Logها ثبت نمی‌شوند. این قابلیت Objectها را پوشش می‌دهد نه رشته‌ها را: خود پیام همان‌گونه که هست چاپ می‌شود، بنابراین هرگز یک Secret را درون آن قرار ندهید (بخش [پوشاندن مقادیر حساس](/application/logger#پوشاندن-مقادیر-حساس) را ببینید).

یک خط Log ارزشمند: یک ورود ناموفق، با نشانی ایمیل به‌صورت یک Parameter ساختاریافته و نه درون پیام:

```typescript
@@filename(src/auth/auth.controller)
import { Body, Controller, HttpCode, Logger, Post, UnauthorizedException } from '@nestjs/common';
// ...

export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  // ...
  async token(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentialsService.verify(body.email, body.password);
    if (!user) {
      this.logger.warn('Sign-in failed', { email: body.email });
      throw new UnauthorizedException('Invalid email or password');
    }
    // ...
  }
}
```

یک رمز عبور اشتباه در محیط توسعه:

```bash
WARN [AuthController] Sign-in failed { email: 'ada@example.com' }
```

همان مورد در محیط Production، با `NODE_ENV=production`:

```json
{"level":"warn","pid":19998,"timestamp":1795163181664,"message":"Sign-in failed","context":"AuthController","params":{"email":"ada@example.com"}}
```

اکنون با جست‌وجو در Logها می‌توانید تعداد ورودهای ناموفق را به ازای هر نشانی ایمیل بشمارید. به این ترتیب متوجه می‌شوید که کسی با وجود Rate Limit در تلاش است رمز عبور یک حساب را حدس بزند. با نصب [NestJS Observe](/observability/overview)، هر خط نوشته‌شده در طول یک Request، شناسهٔ Trace آن Request را نیز همراه دارد (بخش [Log گرفتن در Production](/application/logger#logging-in-production) را ببینید).

#### Test کردن

End-to-End Testها `AppModule` واقعی را با دو تغییر راه‌اندازی می‌کنند. پایگاه‌داده [PGlite](https://pglite.dev) یعنی PostgreSQL کامپایل‌شده به WebAssembly همراه با Migrationهای واقعی اعمال‌شده است، بنابراین Testها به Server نیازی ندارند. همچنین `PasswordHasher` از هزینهٔ scrypt کمتری استفاده می‌کند، زیرا هزینهٔ پیش‌فرض عمداً چند صد میلی‌ثانیه و 128 MiB حافظه به ازای هر Hash مصرف می‌کند. Testها از تنظیمات Vitest یک پروژهٔ استاندارد Nest استفاده می‌کنند و Requestها را با `app.inject()`، که Node Adapter فراهم می‌کند، ارسال می‌کنند تا نیازی به یک Server در حال Listen نیز نداشته باشند:

```bash
$ npm i --save-dev @nestjs/testing vitest vite @electric-sql/pglite
```

پیکربندی Test محیطی را که برنامه هنگام راه‌اندازی اعتبارسنجی می‌کند در اختیار آن می‌گذارد:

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
    },
  },
});
```

Testها Request بدون Token، یادداشت‌هایی که تنها مالکشان می‌بیند و Rotate شدن Refresh Token را پوشش می‌دهند:

```typescript
@@filename(test/notes.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { AppModule } from '../src/app.module.js';

describe('Notes API (e2e)', () => {
  const pglite = new PGlite(); // PostgreSQL in-process: no server to start
  let app: NestNodeApplication;

  beforeAll(async () => {
    const db = drizzle({ client: pglite });
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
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
    await app.close();
    await pglite.close();
  });

  async function signUp(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email, password: 'correct horse battery' },
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ accessToken: string; refreshToken: string }>();
  }

  it('rejects requests without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/notes' });
    expect(res.statusCode).toBe(401);
  });

  it('creates, updates and lists notes for their owner only', async () => {
    const ada = await signUp('ada@example.com');
    const bob = await signUp('bob@example.com');
    const asAda = { authorization: `Bearer ${ada.accessToken}` };
    const asBob = { authorization: `Bearer ${bob.accessToken}` };

    const created = await app.inject({
      method: 'POST',
      url: '/notes',
      headers: asAda,
      payload: { title: 'Buy milk', body: '2 litres' },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<{ id: string }>();

    const nulled = await app.inject({ method: 'PATCH', url: `/notes/${id}`, headers: asAda, payload: { title: null } });
    expect(nulled.statusCode).toBe(400);

    const renamed = await app.inject({ method: 'PATCH', url: `/notes/${id}`, headers: asAda, payload: { title: 'Buy oat milk' } });
    expect(renamed.json()).toMatchObject({ title: 'Buy oat milk', body: '2 litres' });

    const stolen = await app.inject({ method: 'GET', url: `/notes/${id}`, headers: asBob });
    expect(stolen.statusCode).toBe(404);
    const bobsList = await app.inject({ method: 'GET', url: '/notes', headers: asBob });
    expect(bobsList.json()).toEqual([]);
  });

  it('rotates refresh tokens and revokes the family on reuse', async () => {
    const { refreshToken } = await signUp('carol@example.com');
    const refresh = (token: string) =>
      app.inject({ method: 'POST', url: '/auth/token/refresh', payload: { refreshToken: token } });

    const first = await refresh(refreshToken);
    expect(first.statusCode).toBe(200);
    const successor = first.json<{ refreshToken: string }>().refreshToken;

    expect((await refresh(refreshToken)).statusCode).toBe(401); // reused: the family is revoked
    expect((await refresh(successor)).statusCode).toBe(401);
  });
});
```

PGlite تنها یک اتصال دارد، بنابراین دو Request هرگز واقعاً آنجا با هم رقابت نمی‌کنند. تضمین‌های Refresh Token Store مربوط به Race Conditionها هستند، بنابراین خود Store را روی یک PostgreSQL Server واقعی همراه با Connection Pool و در برابر حالت‌هایی که `@nestjs/authentication/testing` فراهم می‌کند آزمایش کنید. گزینهٔ `concurrent: true` یک حالت آزمایشی برای تازه‌سازی موازی با یک Token واحد اضافه می‌کند. اگر Store خواندن و نوشتن را در دو مرحلهٔ جداگانه انجام دهد، این Test شکست می‌خورد:

```typescript
@@filename(test/refresh-token.store.e2e-spec)
import { fileURLToPath } from 'node:url';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { DrizzleRefreshTokenStore } from '../src/auth/drizzle-refresh-token.store.js';

// A real PostgreSQL with a pool, where parallel calls really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('DrizzleRefreshTokenStore', () => {
  const pool = new Pool({ connectionString: url });
  const db = drizzle({ client: pool });

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  });
  afterAll(() => pool.end());

  /** The store on an empty table, registered nowhere: the suite builds its own registry. */
  async function emptyStore() {
    await pool.query('TRUNCATE refresh_tokens');
    return { refreshTokens: new DrizzleRefreshTokenStore(db, new AuthenticationStorage()) };
  }

  for (const c of authenticationStoreContract(emptyStore, { contracts: ['refreshTokens'], concurrent: true })) {
    it(c.name, c.run);
  }
});
```

یک Script به `package.json` اضافه کنید و هر دو را روی یک پایگاه‌دادهٔ اختصاصی اجرا کنید (Test مربوط به Store جدول خود را خالی می‌کند):

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

یک بار پایگاه‌دادهٔ Test را بسازید، سپس هر دو فایل را اجرا کنید:

```bash
$ docker exec notes-db psql -U postgres -c "CREATE DATABASE notes_test"
$ TEST_DATABASE_URL=postgres://postgres:notes@localhost:5432/notes_test npm run test:e2e

 Test Files  2 passed (2)
      Tests  8 passed (8)
```

#### چک‌لیست Production

- **مقدار `NODE_ENV` را روی `production` تنظیم کنید.** در این حالت Authentication Module تا زمانی که یکی از قابلیت‌های مورد استفاده‌اش Store نداشته باشد، به‌جای نگهداری Tokenها در حافظهٔ یک فرایند، از راه‌اندازی خودداری می‌کند.
- **`JWT_SECRET` را در Secret Store پلتفرم خود نگه دارید** تا در زمان اجرا تزریق شود، نه در یک Image یا یک فایل `.env` که Commit شده است. هر کسی آن را داشته باشد می‌تواند برای هر کاربری Token امضا کند.
- **`drizzle-kit migrate` را به‌عنوان یک مرحلهٔ انتشار اجرا کنید**، پیش از شروع نسخهٔ جدید و نه از سوی هر Instance هنگام راه‌اندازی.
- **`CORS_ORIGINS` را روی Originهای برنامهٔ وب خود تنظیم کنید**، همراه با Scheme (`https://`) و بدون مسیر. اگر هیچ مرورگری API را فراخوانی نمی‌کند آن را خالی بگذارید.
- با Log Driver پلتفرم خود، **Logهای JSON را از stdout جمع‌آوری کنید**، به‌جای نوشتن فایل از داخل فرایند.
- به‌محض اجرای بیش از یک Instance، **از فضای ذخیره‌سازی مشترک برای Throttler استفاده کنید** و پشت Load Balancer گزینهٔ `trustProxy` را به `NodeAdapter` ارسال کنید.
- **ظرفیت Serverها را متناسب با scrypt تنظیم کنید.** هر Hash با هزینهٔ پیش‌فرض 128 MiB روی Thread Pool متعلق به libuv مصرف می‌کند (چهار Thread مگر اینکه `UV_THREADPOOL_SIZE` را تنظیم کنید). موج‌های ورود پشت سر هم در صف قرار می‌گیرند؛ Throttler آن‌ها را محدود می‌کند.
- **Probeهای پلتفرم را به سمت Health Checkها تنظیم کنید**: Liveness روی `/health/live` و Readiness روی `/health/ready`. Shutdown Hookها فعال هستند، بنابراین `SIGTERM` مربوط به Deploy پیش از خروج فرایند، Server و Pool را می‌بندد.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) برای هر Route، Requestها را همراه با Latency و نرخ شکست ثبت می‌کند. برای هر Request هم یک Trace شامل SQL Queryهای آن ثبت می‌کند. خطاهای مدیریت‌نشده را در قالب Defectها گروه‌بندی می‌کند و هر بار که Defect جدیدی ظاهر شود، ایمیل می‌فرستد (بخش [پایش خطا](/observability/error-monitoring) را ببینید). Shutdown Hookها فعال هستند، بنابراین SDK هنگام `SIGTERM` در Deploy آخرین دستهٔ خود را ارسال می‌کند.
- **تصمیم بگیرید بازنشانی رمز عبور یا سرقت یک دستگاه به چه چیزهایی پایان دهد.** `TokenService.revokeAll()` همهٔ Refresh Tokenهای یک کاربر را لغو می‌کند و Access Tokenهایی که از قبل صادر شده‌اند ظرف 15 دقیقه منقضی می‌شوند.

[چک‌لیست فصل Authentication](/security/authentication#production-checklist) بقیهٔ موارد را پوشش می‌دهد، برای زمانی که API، Sessionهای یک برنامهٔ وب، تأیید ایمیل یا Two-Factor Authentication را اضافه کند.

#### گام‌های بعدی

این API بخش‌هایی را دارد که بیشتر APIهای Production به آن‌ها نیاز دارند و می‌توانید هر بخش را با کمک فصل مربوط به آن گسترش دهید:

- به کاربران اجازه دهید رمز عبور فراموش‌شده را بازنشانی کنند و نشانی ایمیل خود را تأیید کنند: [Authentication](/security/authentication#authentication).
- یادداشت‌ها را با بررسی مجوز به ازای هر Record به اشتراک بگذارید: [Authorization](/security/authorization).
- ایمیل ارسال کنید یا کارها را در پس‌زمینه اجرا کنید: [ایمیل](/application/mail) و [Queueها](/application/queues).
- ببینید در محیط Production چه کاری انجام می‌دهد، Request به Request: [Observability](/observability/overview).
- روی همین پایه بسازید: یک [Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend)، یک [Backend از نوع Multi-Tenant SaaS](/tutorials/multi-tenant-saas)، یک [API مدیریت پروژه](/tutorials/project-management-api)، یک [Backend چت بلادرنگ](/tutorials/realtime-chat)، یک [سیستم رزرو](/tutorials/booking-system)، [ایمیل‌ها و Jobهای پس‌زمینه](/tutorials/background-jobs)، یک [سرویس آپلود فایل](/tutorials/file-uploads) یا یک [Backend چت هوش مصنوعی](/tutorials/ai-chat-backend).
