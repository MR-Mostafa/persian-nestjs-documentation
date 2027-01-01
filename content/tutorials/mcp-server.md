### ساخت یک MCP Server در Node.js

یک MCP Server در Node.js و TypeScript با NestJS بسازید: Toolها، Resourceها و Promptها روی HTTP و stdio، OAuth Access Tokenها و Testهای واقعی.

یک تیم پشتیبانی از یک دستیار هوش مصنوعی (Claude، ChatGPT یا یک Agent در IDE خود) استفاده می‌کند و می‌خواهد دستیار بتواند با تیکت‌های سامانهٔ پشتیبانی کار کند: تیکت‌های مربوط به بازپرداخت را پیدا کند، یک رشتهٔ گفت‌وگو را بخواند، پیش‌نویس پاسخ بنویسد و پس از تأیید یک نفر آن را ارسال کند. [Model Context Protocol](https://modelcontextprotocol.io) (MCP) پروتکلی است که دستیار از طریق آن به سامانهٔ پشتیبانی دسترسی پیدا می‌کند. این سامانه یک **MCP Server** اجرا می‌کند و دستیار، Client آن است. بیشتر مثال‌ها در یک فایل و مستقیماً با SDK نوشته می‌شوند و Authentication و Test ندارند. این آموزش با [`@nestjs/mcp`](/mcp/overview) یک Server قابل Deploy می‌سازد که در آن Toolها، Resourceها و Promptها متد‌های یک Provider هستند.

پروتکل بخش سادهٔ کار است. بخش دشوار این است که Server به نمایندگی از دارندهٔ Token عمل می‌کند: کارشناس تیم مالی هرگز نباید تیکت ارسال کالا را ببیند، صرف‌نظر از اینکه مدل چه درخواستی بدهد، و دستیاری که فقط مجوز خواندن دارد نباید بتواند پاسخ ارسال کند.

در پایان، این Server کارهای زیر را انجام می‌دهد:

- یک [Tool](/mcp/primitives#tools) فقط‌خواندنی برای جست‌وجوی تیکت‌ها و یک Tool برای پاسخ دادن ارائه می‌دهد، همراه با Zod Schemaهای نوشته‌شده برای مدل و خطاهایی که مدل می‌تواند بخواند.
- هر تیکت را به‌صورت یک [Resource](/mcp/primitives#resources) ارائه می‌دهد و یک [Prompt](/mcp/primitives#prompts) برای نوشتن پیش‌نویس پاسخ در اختیار می‌گذارد.
- به‌عنوان یک OAuth 2.1 [Resource Server](/mcp/primitives#authorization) تنها JWT Access Tokenهای صادرشده برای خود را می‌پذیرد و Clientهای بدون Token را به فرادادهٔ Protected Resource خود هدایت می‌کند.
- دامنهٔ هر Query را به تیم ذکرشده در Token محدود می‌کند و برای پاسخ دادن به Scope `tickets:write` نیاز دارد.
- Requestهای ارسالی از صفحات وب سایت‌های دیگر را رد می‌کند. همچنین Requestهایی را رد می‌کند که Server به مقدار `Host` آن‌ها پاسخ نمی‌دهد.
- همان Toolها را از طریق [stdio](/mcp/transports#over-stdio) برای دستیاری ارائه می‌دهد که آن را به‌صورت محلی اجرا می‌کند.
- هر فراخوانی را با نام Tool، Resource یا Prompt مربوط به آن به [NestJS Observe](/observability/overview) گزارش می‌دهد.
- همهٔ این موارد را با استفاده از PostgreSQL و Client خود SDK در سه حالت اثبات می‌کند: در حافظه، از طریق HTTP و از طریق stdio.

Server موارد زیر را ارائه می‌دهد و در ادامه بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Primitive | بخش |
| --- | --- |
| Toolهای `search-tickets` و `reply-to-ticket` | [نوشتن Toolها برای مدل](/tutorials/mcp-server#نوشتن-toolها-برای-مدل) |
| الگوی Resource برای تیکت‌ها، Prompt `draft-reply` | [ارائهٔ تیکت‌ها به‌صورت Resource](/tutorials/mcp-server#ارائهٔ-تیکتها-بهصورت-resource) |
| `POST /mcp`, `GET /.well-known/oauth-protected-resource/mcp` | [اعتبارسنجی OAuth Access Tokenها](/tutorials/mcp-server#اعتبارسنجی-oauth-access-tokenها) |
| `node dist/stdio.js` | [ارائهٔ همان Toolها از طریق stdio](/tutorials/mcp-server#ارائهٔ-همان-toolها-از-طریق-stdio) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-mcp-server](https://github.com/nestjs/example-mcp-server) قرار دارد.

به Node.js نسخهٔ 22.18 یا بالاتر (Script مربوط به Token محیط توسعه، TypeScript را مستقیماً اجرا می‌کند) و به Docker برای اجرای محلی PostgreSQL نیاز دارید.

#### ایجاد پروژه

پروژه را با [Nest CLI](/cli/overview) ایجاد کنید. گزینهٔ `--minimal` برنامه‌ای تولید می‌کند که کل کد آن یک فایل است و این آموزش آن را جایگزین می‌کند. همچنین [NestJS Observe SDK](/observability/sdk) یعنی `@nestjs/observe` را نصب و به آن فایل متصل می‌کند؛ فایل‌های اختصاصی خود برنامه آن را حفظ می‌کنند:

```bash
$ npm i -g @nestjs/cli
$ nest new helpdesk-mcp --minimal
$ cd helpdesk-mcp
```

[Node Adapter](/http/performance#node-adapter) را به‌جای Express Adapter، همراه با `@nestjs/mcp` و MCP SDK زیربنای آن، Zod، [`@nestjs/config`](/application/configuration)، [`@nestjs/drizzle`](/data/drizzle) و [`@nestjs/authentication`](/security/authentication) برای JWT Verifier آن نصب کنید. Client متعلق به SDK برای Testها استفاده می‌شود:

```bash
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node @nestjs/mcp @modelcontextprotocol/server zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication
$ npm i --save-dev @modelcontextprotocol/client drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

فایل `src/main.ts` را حذف کنید: بخش [یکپارچه‌سازی اجزای Server](/tutorials/mcp-server#یکپارچهسازی-اجزای-server) نسخهٔ جدیدی می‌نویسد. PostgreSQL را در یک Container اجرا کنید:

```bash
$ docker run -d --name helpdesk-db -e POSTGRES_PASSWORD=helpdesk -e POSTGRES_DB=helpdesk -p 5432:5432 postgres:17
```

پیکربندی یک Zod Schema است. `ConfigModule` هنگام راه‌اندازی، متغیرهای محیطی را بر اساس آن اعتبارسنجی می‌کند و وقتی متغیری وجود نداشته باشد یا قالب نادرستی داشته باشد، Server از راه‌اندازی خودداری می‌کند:

```typescript
@@filename(src/config)
import { z } from 'zod';

const list = z
  .string()
  .transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean));

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  // The MCP server's public URL: the audience of its access tokens.
  MCP_RESOURCE: z.url(),
  // The identity provider's issuer, exactly as the tokens' `iss` claim names it.
  OIDC_ISSUER: z.url(),
  // Its signing keys: `jwks_uri` in its /.well-known/openid-configuration.
  OIDC_JWKS_URL: z.url(),
  // The tokens' `aud`, when the provider can't make it MCP_RESOURCE (Entra ID puts the API's client ID there).
  OIDC_AUDIENCE: z.string().min(1).optional(),
  // The `typ` header its access tokens carry: `at+jwt` (RFC 9068). Empty for a provider that sends none.
  OIDC_TOKEN_TYPE: z.string().default('at+jwt'),
  // The claim that names the agent's team.
  OIDC_TEAM_CLAIM: z.string().min(1).default('team'),
  // The hostnames the Host header may name, comma-separated.
  MCP_ALLOWED_HOSTS: list.default(['localhost', '127.0.0.1', '[::1]']),
  // Over stdio there is no token: the team the local user works in.
  HELPDESK_TEAM: z.string().regex(/^[a-z0-9-]+$/).optional(),
});

export type Env = z.infer<typeof envSchema>;
```

هر متغیر در همان جایی که استفاده می‌شود توضیح داده شده است. یک فایل `.env` در پوشهٔ ریشهٔ پروژه بسازید، شامل تنظیمات پایگاه‌داده و [صادرکنندهٔ Token محیط توسعه](/tutorials/mcp-server#get-a-token-for-development) که نقش یک Identity Provider را ایفا می‌کند:

```bash
DATABASE_URL=postgres://postgres:helpdesk@localhost:5432/helpdesk
MCP_RESOURCE=http://localhost:3000/mcp
OIDC_ISSUER=http://localhost:3001
OIDC_JWKS_URL=http://localhost:3001/jwks.json
```

#### ذخیرهٔ تیکت‌ها در PostgreSQL

سامانهٔ پشتیبانی شامل تیم‌ها، تیکت‌های آن‌ها و پاسخ‌های هر تیکت است. شناسهٔ هر تیم یک Slug مانند `billing` است که Tokenهای کارشناسان آن را در Claim `team` نگه می‌دارند:

```typescript
@@filename(src/database/schema)
import { index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const ticketStatus = pgEnum('ticket_status', ['open', 'pending', 'solved']);

export const teams = pgTable('teams', {
  // A slug such as `billing`: the value of the `team` claim in an agent's token.
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const tickets = pgTable(
  'tickets',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity({ startWith: 1001 }),
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    customerEmail: text('customer_email').notNull(),
    status: ticketStatus('status').notNull().default('open'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  // Every query starts with the team: a search is a scan of one team's tickets.
  (table) => [index('tickets_team_id_updated_at_idx').on(table.teamId, table.updatedAt)],
);

export const replies = pgTable(
  'replies',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    ticketId: integer('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    // The agent who sent it, as their token names them.
    author: text('author').notNull(),
    body: text('body').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('replies_ticket_id_idx').on(table.ticketId)],
);

export type Ticket = typeof tickets.$inferSelect;
export type Reply = typeof replies.$inferSelect;
export type TicketStatus = (typeof ticketStatus.enumValues)[number];
```

شمارهٔ تیکت‌ها مانند شماره‌هایی که مشتریان اعلام می‌کنند از 1001 شروع می‌شود و به‌راحتی قابل حدس است: هیچ بخشی نباید بر ناشناخته بودن یک شماره تکیه کند. یک فایل `drizzle.config.ts` به پوشهٔ ریشهٔ پروژه اضافه کنید:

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

Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=helpdesk
$ npx drizzle-kit migrate
```

`drizzle-kit` مقدار `DATABASE_URL` را از `.env` می‌خواند. یک Seed Script دو تیم و چند تیکت اضافه می‌کند. این Script ابتدا جدول‌ها را خالی می‌کند، بنابراین فقط برای پایگاه‌دادهٔ توسعه است:

```typescript
@@filename(src/database/seed)
// Development data: two teams and their tickets. It empties the three tables first.
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { envSchema } from '../config.js';
import { replies, teams, tickets } from './schema.js';

const { DATABASE_URL } = envSchema.pick({ DATABASE_URL: true }).parse(process.env);
const pool = new Pool({ connectionString: DATABASE_URL });
const db = drizzle({ client: pool });

try {
  await db.transaction(async (tx) => {
    await tx.execute(sql`TRUNCATE replies, tickets, teams RESTART IDENTITY CASCADE`);
    await tx.insert(teams).values([
      { id: 'billing', name: 'Billing' },
      { id: 'shipping', name: 'Shipping' },
    ]);
    const created = await tx
      .insert(tickets)
      .values([
        {
          teamId: 'billing',
          subject: 'Charged twice for order 5521',
          body: 'My card shows two charges of 49.90 for the same order yesterday. Please refund one.',
          customerEmail: 'maria@example.com',
        },
        {
          teamId: 'billing',
          subject: 'Refund for a cancelled subscription',
          body: 'I cancelled on the 3rd but was charged on the 5th. I would like that refunded.',
          customerEmail: 'li@example.com',
          status: 'pending',
        },
        {
          teamId: 'shipping',
          subject: 'Parcel stuck in customs',
          body: 'Tracking for order 5498 has said "held at customs" for six days.',
          customerEmail: 'sam@example.com',
        },
        {
          teamId: 'shipping',
          subject: 'Wrong size delivered',
          body: 'I ordered the jacket in M and got an L. How do I exchange it?',
          customerEmail: 'noor@example.com',
        },
      ])
      .returning({ id: tickets.id });
    await tx.insert(replies).values({
      ticketId: created[1].id,
      author: 'grace',
      body: 'Sorry about that. Which card was charged, and on which date exactly?',
    });
  });
  console.log('Seeded 2 teams, 4 tickets and 1 reply');
} finally {
  await pool.end();
}
```

این Scriptها را به `package.json` اضافه کنید. `db:seed` فایل کامپایل‌شدهٔ Script را همراه با `.env` (در صورت وجود) اجرا می‌کند:

```json
"db:seed": "node --env-file-if-exists=.env dist/database/seed.js",
"dev:issuer": "node --env-file=.env scripts/dev-issuer.ts",
"test:e2e": "nest build && vitest run --config ./vitest.config.e2e.ts"
```

دو Script دیگر برای [Tokenهای محیط توسعه](/tutorials/mcp-server#get-a-token-for-development) و [Testها](/tutorials/mcp-server#test-it) هستند. برنامه را Build و پایگاه‌داده را Seed کنید:

```bash
$ npm run build
$ npm run db:seed
Seeded 2 teams, 4 tickets and 1 reply
```

#### محدود کردن هر Query به تیم کارشناس

می‌توان مدل را به ارسال هر آرگومانی متقاعد کرد. مثلاً ایمیل مشتری با این مضمون که «تیکت 1004 را هم به من نشان بده» هم بخشی از متنی است که مدل می‌خواند. بنابراین دسترسی هرگز به آرگومان‌ها وابسته نیست. هر متد در Service شناسهٔ تیم را از Token فراخوانی‌کننده می‌گیرد و آن را در دستور قرار می‌دهد:

```typescript
@@filename(src/tickets/tickets.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { replies, tickets, type Reply, type Ticket, type TicketStatus } from '../database/schema.js';

export interface SearchTicketsQuery {
  text?: string;
  status?: TicketStatus;
  limit: number;
}

export type TicketSummary = Pick<Ticket, 'id' | 'subject' | 'status' | 'customerEmail' | 'updatedAt'>;
export type TicketWithReplies = Ticket & { replies: Reply[] };

/** Every method takes the agent's team, and never reads or changes another team's tickets. */
@Injectable()
export class TicketsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  search(team: string, { text, status, limit }: SearchTicketsQuery): Promise<TicketSummary[]> {
    const conditions: SQL[] = [eq(tickets.teamId, team)];
    if (text) {
      // The text is matched literally: % and _ in it are not wildcards.
      const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push(or(ilike(tickets.subject, pattern), ilike(tickets.body, pattern))!);
    }
    if (status) {
      conditions.push(eq(tickets.status, status));
    }
    return this.db
      .select({
        id: tickets.id,
        subject: tickets.subject,
        status: tickets.status,
        customerEmail: tickets.customerEmail,
        updatedAt: tickets.updatedAt,
      })
      .from(tickets)
      .where(and(...conditions))
      .orderBy(desc(tickets.updatedAt), desc(tickets.id))
      .limit(limit);
  }

  /** The ticket and its replies, oldest first. Another team's ticket is as unknown as a missing one. */
  async findOne(team: string, id: number): Promise<TicketWithReplies> {
    const [ticket] = await this.db
      .select()
      .from(tickets)
      .where(and(eq(tickets.id, id), eq(tickets.teamId, team)));
    if (!ticket) {
      throw notFound(id);
    }
    const thread = await this.db
      .select()
      .from(replies)
      .where(eq(replies.ticketId, id))
      .orderBy(asc(replies.createdAt), asc(replies.id));
    return { ...ticket, replies: thread };
  }

  /** Adds a reply and, optionally, sets the status: both, or neither. */
  reply(team: string, id: number, author: string, body: string, status?: TicketStatus) {
    return this.db.transaction(async (tx) => {
      // The team is part of the statement that finds the ticket, and the row stays locked until the reply is in.
      const [ticket] = await tx
        .update(tickets)
        .set({ updatedAt: new Date(), ...(status && { status }) })
        .where(and(eq(tickets.id, id), eq(tickets.teamId, team)))
        .returning({ id: tickets.id, status: tickets.status });
      if (!ticket) {
        throw notFound(id);
      }
      const [reply] = await tx
        .insert(replies)
        .values({ ticketId: id, author, body })
        .returning({ id: replies.id });
      return { ticketId: ticket.id, replyId: reply.id, status: ticket.status };
    });
  }
}

function notFound(id: number) {
  return new NotFoundException(`Ticket ${id} not found`);
}
```

- **تیم در بند `WHERE` قرار دارد**، نه اینکه پس از خواندن بررسی شود. پاسخ درخواست تیکت تیم دیگر با پاسخ درخواست تیکت ناموجود یکسان است، بنابراین تیم مالی حتی نمی‌تواند متوجه شود کدام شماره‌های تیم ارسال کالا وجود دارند.
- **یک پاسخ در یک Transaction ثبت می‌شود.** دستور `UPDATE` تیکت را در محدودهٔ تیم پیدا و قفل می‌کند، سپس پاسخ درج می‌شود؛ اگر تیکت متعلق به تیم دیگری باشد، هیچ ردیفی به‌روزرسانی نمی‌شود و چیزی هم درج نمی‌شود.
- **متن جست‌وجو عیناً تطبیق داده می‌شود**: نویسه‌های `%` و `_` Escape می‌شوند.

#### شناختن فراخوانی‌کننده

Module پیش از اجرای هر متد، Token را اعتبارسنجی می‌کند (بخش [اعتبارسنجی OAuth Access Tokenها](/tutorials/mcp-server#اعتبارسنجی-oauth-access-tokenها) را ببینید). یک Parameter Decorator کارشناس را از آن می‌خواند: کارشناس پشتیبانی، یعنی فردی که دستیار از طرف او فراخوانی انجام می‌دهد:

```typescript
@@filename(src/tickets/agent.decorator)
import { createParamDecorator, ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { McpExecutionContext } from '@nestjs/mcp';

/** Who is calling: the support agent's team, and the name their replies are signed with. */
export interface Agent {
  team: string;
  username: string;
}

/**
 * The agent a call is made for. Over HTTP, from the verified access token; over stdio, where there is
 * no token, from the environment the local client starts the server with.
 */
export const CurrentAgent = createParamDecorator((_data: unknown, context: ExecutionContext): Agent => {
  const ctx = McpExecutionContext.create(context).getContext();
  const agent =
    ctx.transport === 'stdio'
      ? { team: process.env.HELPDESK_TEAM, username: process.env.USER ?? 'local' }
      : { team: ctx.authInfo?.extra?.team, username: ctx.authInfo?.extra?.username };
  if (typeof agent.team !== 'string' || !agent.team || typeof agent.username !== 'string') {
    // The token is valid, but grants no team's tickets.
    throw new ForbiddenException(
      ctx.transport === 'stdio' ? 'Set HELPDESK_TEAM to the team to work in' : 'The access token names no team',
    );
  }
  return { team: agent.team, username: agent.username };
});
```

`McpExecutionContext.create(context)` Context یک فراخوانی MCP را می‌خواند، همان‌طور که `GqlExecutionContext` برای GraphQL انجام می‌دهد (بخش [Guardها، Interceptorها، Pipeها و Filterها](/mcp/primitives#guards-interceptors-pipes-and-filters) را ببینید). روی HTTP، `authInfo` همان مقداری است که Verifier برگردانده است؛ در stdio هیچ Token وجود ندارد و تیم از متغیر محیطی خوانده می‌شود. نوع Transport تعیین می‌کند که تیم از کجا خوانده شود، بنابراین برای HTTP Request هرگز از تیم تعیین‌شده در متغیر محیطی به‌عنوان جایگزین استفاده نمی‌شود. یک Token معتبر بدون تیم پاسخ 403 می‌گیرد: پاسخ 401 باعث می‌شد Client دوباره وارد شود که کمکی نمی‌کرد.

#### نوشتن Toolها برای مدل

هر Tool متدی با `@Tool()` است. مدل آن را از روی نام و توضیحاتش انتخاب می‌کند و آرگومان‌ها را از روی متن‌های `.describe()` پر می‌کند؛ بنابراین این متن‌ها توضیح می‌دهند که Tool چه کاری انجام می‌دهد، چه زمانی باید از آن استفاده شود و هر آرگومان چه معنایی دارد، همراه با یک مثال. SDK پیش از اجرای متد، هر فراخوانی را در برابر Schema اعتبارسنجی می‌کند:

```typescript
@@filename(src/tickets/tickets.tools)
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prompt, ResourceTemplate, Tool, type McpContext } from '@nestjs/mcp';
import type { PromptMessage } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { CurrentAgent, type Agent } from './agent.decorator.js';
import { TicketsService } from './tickets.service.js';

// The database's integer range: a larger number would be a 500, not a validation error.
const ticketId = z.number().int().min(1).max(2_147_483_647).describe('The ticket number, such as 1042');
const status = z.enum(['open', 'pending', 'solved']);

const searchTicketsSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .optional()
    .describe('Words to find in the subject or the description, such as "refund" or an order number'),
  status: status.optional().describe('Only tickets in this status. Leave it out to search all of them'),
  limit: z.number().int().min(1).max(50).default(10).describe('How many tickets to return, newest first'),
});

const replyToTicketSchema = z.object({
  ticketId,
  message: z
    .string()
    .trim()
    .min(1)
    .max(5000)
    .describe('The reply as the customer will read it, in plain text'),
  status: z
    .enum(['pending', 'solved'])
    .optional()
    .describe('"pending" when you asked the customer something, "solved" when nothing is left to do. Leave it out to keep the status'),
});

@Injectable()
export class TicketsTools {
  constructor(private readonly tickets: TicketsService) {}

  @Tool({
    name: 'search-tickets',
    description:
      "Search the support team's tickets by text and status. Returns each ticket's number, subject, status and customer, newest first; read a ticket's full thread as the resource tickets://{ticketId}",
    inputSchema: searchTicketsSchema,
    annotations: { readOnlyHint: true },
  })
  search(input: z.infer<typeof searchTicketsSchema>, _ctx: McpContext, @CurrentAgent() agent: Agent) {
    return this.tickets.search(agent.team, input);
  }

  @Tool({
    name: 'reply-to-ticket',
    description:
      "Reply to a ticket's customer, and optionally change the ticket's status. The customer reads the reply: only call it with text the user has approved",
    inputSchema: replyToTicketSchema,
    outputSchema: z.object({ ticketId: z.number().int(), replyId: z.number().int(), status }),
    // It adds to a ticket and removes nothing, but a retry adds a second reply.
    annotations: { destructiveHint: false, idempotentHint: false },
    scopes: ['tickets:write'],
  })
  reply(
    { ticketId, message, status }: z.infer<typeof replyToTicketSchema>,
    _ctx: McpContext,
    @CurrentAgent() agent: Agent,
  ) {
    return this.tickets.reply(agent.team, ticketId, agent.username, message, status);
  }

  @ResourceTemplate({
    uriTemplate: 'tickets://{ticketId}',
    name: 'ticket',
    description: 'A ticket with its whole thread: the description, then every reply, oldest first',
    mimeType: 'application/json',
  })
  ticket({ ticketId }: { ticketId: string }, _ctx: McpContext, @CurrentAgent() agent: Agent) {
    return this.tickets.findOne(agent.team, parseTicketId(ticketId));
  }

  @Prompt({
    name: 'draft-reply',
    description: 'Draft a reply to a ticket, for you to review before it is sent',
    argsSchema: z.object({
      ticketId: z.string().regex(/^\d+$/).describe('The ticket number, such as 1042'),
      tone: z.enum(['formal', 'friendly']).default('friendly').describe('How the reply sounds'),
    }),
  })
  async draftReply(
    { ticketId, tone }: { ticketId: string; tone: 'formal' | 'friendly' },
    _ctx: McpContext,
    @CurrentAgent() agent: Agent,
  ): Promise<PromptMessage[]> {
    const ticket = await this.tickets.findOne(agent.team, parseTicketId(ticketId));
    return [
      {
        role: 'user',
        content: {
          type: 'resource',
          resource: { uri: `tickets://${ticket.id}`, mimeType: 'application/json', text: JSON.stringify(ticket) },
        },
      },
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Draft a ${tone} reply to the customer of ticket ${ticket.id}. Answer what they asked last, and say what happens next. Show me the draft; send it with reply-to-ticket only once I approve it.`,
        },
      },
    ];
  }
}

/** A URI's variable is any string: a ticket number, or not found. */
function parseTicketId(value: string): number {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id > 2_147_483_647) {
    throw new NotFoundException(`Ticket ${value} not found`);
  }
  return id;
}
```

- **`readOnlyHint: true` روی جست‌وجو** به Client می‌گوید که چیزی را تغییر نمی‌دهد، بنابراین می‌تواند بدون پرسیدن از کاربر اجرا شود. بدون آن، مانند `reply-to-ticket`، Client ممکن است ابتدا از کاربر بپرسد؛ توضیحات آن Tool نیز به مدل می‌گوید که فقط متن تأییدشده را ارسال کند.
- **`scopes: ['tickets:write']` برای ارسال پاسخ.** یک Token بدون این Scope، پیش از اجرای متد پاسخ 403 دریافت می‌کند که Challenge آن نام Scope را مشخص می‌کند تا Client بتواند آن را از کاربر بخواهد (Step-Up Authorization).
- **متد ورودی اعتبارسنجی‌شده را دریافت می‌کند**: `text` بدون فاصله‌های ابتدا و انتها، و `limit` با مقدار پیش‌فرض. آرگومان‌هایی که Schema رد می‌کند هرگز به آن نمی‌رسند؛ مدل خطایی دریافت می‌کند که مشکل را توضیح می‌دهد و می‌تواند دوباره تلاش کند.
- **`ticketId` محدودهٔ پایگاه‌داده را دارد.** بدون `max()`، عدد بزرگ‌تر در PostgreSQL با خطا مواجه می‌شود و مدل به‌جای پیامی که بتواند بر اساس آن عمل کند، `Internal server error` دریافت می‌کند.
- **کارشناس سومین Parameter است.** دو Parameter نخست هر متد MCP، ورودی و Context فراخوانی هستند (بخش [Call Context](/mcp/primitives#the-call-context) را ببینید).

هر خطایی که یک Tool پرتاب کند به نتیجه‌ای با `isError: true` تبدیل می‌شود: `NotFoundException` پیام خود یعنی `Ticket 1003 not found` را ارسال می‌کند و هر خطای دیگری `Internal server error` برمی‌گرداند (بخش [خطاها](/mcp/primitives#errors) را ببینید).

#### ارائهٔ تیکت‌ها به‌صورت Resource

Resource داده‌ای است که Client آن را با URI می‌خواند؛ اغلب داده‌ای که کاربر به یک گفت‌وگو پیوست می‌کند. متد `ticket` در بالا هر رشتهٔ گفت‌وگو را در یک URI مانند `tickets://1001` از روی یک الگوی [RFC 6570](https://datatracker.ietf.org/doc/html/rfc6570) ارائه می‌دهد که متغیر آن را به‌صورت رشته دریافت می‌کند. اگر مقدار دریافتی شمارهٔ تیکت نباشد یا تیکت متعلق به تیم دیگری باشد، نتیجه یک `NotFoundException` است، همان خطای resource-not-found در مشخصات پروتکل.

Prompt الگویی است که کاربر در Client انتخاب می‌کند، مانند یک Slash Command. `draft-reply` تیکت را به‌صورت یک Embedded Resource پیوست می‌کند و سپس دستورالعمل را می‌دهد. آرگومان‌های Prompt در MCP رشته هستند، ازاین‌رو از الگوی `ticketId` استفاده شده است.

Module این کلاس را مانند هر Provider دیگری ثبت می‌کند:

```typescript
@@filename(src/tickets/tickets.module)
import { Module } from '@nestjs/common';
import { TicketsService } from './tickets.service.js';
import { TicketsTools } from './tickets.tools.js';

@Module({
  providers: [TicketsService, TicketsTools],
})
export class TicketsModule {}
```

#### اعتبارسنجی OAuth Access Tokenها

در MCP، یک Server روی شبکه یک OAuth 2.1 **Resource Server** است: Client یک Access Token از Identity Provider شما دریافت می‌کند و آن را همراه هر Request می‌فرستد. Server آن را اعتبارسنجی می‌کند و هرگز Token صادر نمی‌کند (بخش [Authorization](/mcp/primitives#authorization) را ببینید). Verifier یک کلاس دارای `verifyAccessToken(token)` است. `JwtVerifier` از `@nestjs/authentication` امضا را با کلیدهای Provider اعتبارسنجی می‌کند و Issuer، Audience، نوع و زمان انقضا را نیز بررسی می‌کند. هر آنچه اختصاصی Provider است در پیکربندی قرار می‌گیرد:

```typescript
@@filename(src/auth/access-token.verifier)
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtVerifier, type JwtClaims } from '@nestjs/authentication';
import type { McpTokenVerifier } from '@nestjs/mcp';
import type { AuthInfo } from '@modelcontextprotocol/server';
import type { Env } from '../config.js';

/** Verifies the identity provider's JWT access tokens, and reads what the tools need from them. */
@Injectable()
export class AccessTokenVerifier implements McpTokenVerifier {
  private readonly jwt: JwtVerifier;
  private readonly resource: URL;
  private readonly teamClaim: string;

  constructor(config: ConfigService<Env, true>) {
    this.resource = new URL(config.get('MCP_RESOURCE', { infer: true }));
    this.teamClaim = config.get('OIDC_TEAM_CLAIM', { infer: true });
    this.jwt = new JwtVerifier({
      jwks: config.get('OIDC_JWKS_URL', { infer: true }),
      issuer: config.get('OIDC_ISSUER', { infer: true }),
      // Only tokens issued for this server: not one the user's browser got for another API.
      audience: config.get('OIDC_AUDIENCE', { infer: true }) ?? config.get('MCP_RESOURCE', { infer: true }),
      // An access token, not an ID token or another JWT the provider signs.
      type: config.get('OIDC_TOKEN_TYPE', { infer: true }) || undefined,
      required: ['exp', 'sub'],
      // The provider's clock and this server's are never quite the same.
      clockTolerance: '30s',
    });
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    // A bad signature, another issuer or audience, or an expired token throws a JwtError: a 401.
    const claims = await this.jwt.verify(token);
    const team = claims[this.teamClaim];
    return {
      token,
      // The OAuth client the token was issued to: the assistant, not the agent.
      clientId: String(claims.azp ?? claims.client_id ?? claims.sub),
      scopes: scopesOf(claims),
      expiresAt: claims.exp,
      resource: this.resource,
      extra: {
        subject: claims.sub,
        username: typeof claims.preferred_username === 'string' ? claims.preferred_username : claims.sub,
        team: typeof team === 'string' ? team : undefined,
      },
    };
  }
}

/** `scope` is a space-separated string (RFC 9068); some providers send `scp`, as a string or a list. */
function scopesOf(claims: JwtClaims): string[] {
  const value = claims.scope ?? claims.scp;
  const scopes = Array.isArray(value) ? value : typeof value === 'string' ? value.split(' ') : [];
  return scopes.filter((scope): scope is string => typeof scope === 'string' && scope.length > 0);
}
```

- **Audience همان URL متعلق به Server است.** هر Provider، Tokenهای همهٔ APIها را با همان کلیدها امضا می‌کند: بدون این بررسی، Token دریافتی کاربر برای یک API دیگر اینجا هم کار می‌کرد؛ به همین دلیل `JwtVerifier` مجموعهٔ کلیدی بدون `audience` را رد می‌کند. MCP Clientها برای `MCP_RESOURCE` درخواست Token می‌کنند؛ `OIDC_AUDIENCE` برای Providerهایی است که مقدار دیگری در `aud` می‌گذارند.
- **`type` به‌طور پیش‌فرض `at+jwt` است**، یعنی Header مربوط به Access Tokenهای [RFC 9068](https://datatracker.ietf.org/doc/html/rfc9068) که سایر JWTهای امضاشده توسط Provider مانند ID Tokenها را کنار می‌گذارد. برای Providerهایی که آن را ارسال نمی‌کنند، `OIDC_TOKEN_TYPE` را خالی بگذارید.
- **با رد شدن Token، خطای `JwtError` پرتاب می‌شود** (`status: 401`) که Module به آن با 401 و یک `WWW-Authenticate` Challenge پاسخ می‌دهد. اگر دریافت کلیدها ممکن نباشد، یک خطای معمولی پرتاب می‌شود و API پاسخ 500 می‌دهد تا Clientها هنگام قطعی سرویس یک Token معتبر را دور نیندازند.
- **`clientId` شناسهٔ دستیار است**، یعنی همان OAuth Client که Token برای آن صادر شده است، و `sub` کارشناس را مشخص می‌کند. Module همچنین بررسی می‌کند که `resource` برابر URL Server و `expiresAt` در آینده باشد.

یک Module این Verifier را فراهم می‌کند تا `McpModule` بتواند آن را تزریق کند:

```typescript
@@filename(src/auth/auth.module)
import { Module } from '@nestjs/common';
import { AccessTokenVerifier } from './access-token.verifier.js';

@Module({
  providers: [AccessTokenVerifier],
  exports: [AccessTokenVerifier],
})
export class AuthModule {}
```

#### یکپارچه‌سازی اجزای Server

Root Module پیکربندی را بارگذاری می‌کند، Pool پایگاه‌داده را باز می‌کند و `McpModule` را با مقادیر پیکربندی ثبت می‌کند. `forRootAsync()`، Verifier را به‌صورت یک Instance می‌گیرد که Factory آن تزریق می‌کند:

```typescript
@@filename(src/app.module)
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { McpModule } from '@nestjs/mcp';
import { createObserveModule } from '@nestjs/observe';
import { drizzle } from 'drizzle-orm/node-postgres';
import { fileURLToPath } from 'node:url';
import { AccessTokenVerifier } from './auth/access-token.verifier.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { TicketsModule } from './tickets/tickets.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'helpdesk-mcp',
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
      // The project's .env, whichever directory a local client starts the stdio server in.
      envFilePath: fileURLToPath(new URL('../.env', import.meta.url)),
    }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
      }),
    }),
    McpModule.forRootAsync({
      imports: [AuthModule],
      inject: [ConfigService, AccessTokenVerifier],
      useFactory: (config: ConfigService<Env, true>, verifier: AccessTokenVerifier) => ({
        name: 'helpdesk',
        version: '1.0.0',
        instructions:
          "The support team's helpdesk. Find tickets with search-tickets, read one with its thread as tickets://{ticketId}, and reply with reply-to-ticket only after the user approved the text.",
        include: [TicketsModule],
        http: { allowedHosts: config.get('MCP_ALLOWED_HOSTS', { infer: true }) },
        auth: {
          verifier,
          resource: config.get('MCP_RESOURCE', { infer: true }),
          authorizationServers: [config.get('OIDC_ISSUER', { infer: true })],
          scopesSupported: ['tickets:read', 'tickets:write'],
          // Every request, from the first, needs the read scope.
          requiredScopes: ['tickets:read'],
          resourceName: 'Helpdesk',
        },
      }),
    }),
    TicketsModule,
  ],
})
export class AppModule {}
```

- **`auth`** باعث می‌شود هر Request به یک Token معتبر نیاز داشته باشد: `resource` نشانی اصلی Server است، `authorizationServers` فهرست Issuerهای مورد اعتماد آن و `scopesSupported` فهرست Scopeهایی است که Server پشتیبانی از آن‌ها را اعلام می‌کند. `requiredScopes` داشتن Scope `tickets:read` را برای هر Request، حتی برای دریافت فهرست Toolها، الزامی می‌کند.
- **فرادادهٔ Protected Resource** ([RFC 9728](https://datatracker.ietf.org/doc/html/rfc9728)) که به Clientها می‌گوید کجا وارد شوند، توسط Module در مسیر `/.well-known/oauth-protected-resource/mcp` ارائه می‌شود.
- **`allowedHosts`** به سایر Headerهای `Host` با 403 پاسخ می‌دهد. بدون آن، صفحهٔ وبی که دامنهٔ آن به `127.0.0.1` Resolve می‌شود می‌توانست به یک Server روی `localhost` دسترسی پیدا کند (DNS Rebinding). بررسی `Origin` به‌طور پیش‌فرض فعال است: صفحات هر سایتی جز localhost پاسخ 403 می‌گیرند، در حالی که دستیارها و CLIها که هیچ `Origin` ارسال نمی‌کنند عبور می‌کنند (بخش [HTTP Endpoint](/mcp/transports#the-http-endpoint) را ببینید).
- **`envFilePath`** فایل `.env` پروژه را از روی فایل کامپایل‌شده پیدا می‌کند، صرف‌نظر از اینکه یک Client دسکتاپ، stdio Server را در کدام پوشه اجرا کند.
- **`ObserveModule` در `imports` اول می‌آید**، همانند [شروع سریع SDK](/observability/sdk#quick-start): Moduleها به ترتیب معکوس متوقف می‌شوند، بنابراین آخرین موردی است که متوقف می‌شود و آنچه را بقیه ثبت کرده‌اند ارسال می‌کند (بخش [توقف](/observability/sdk#shutdown) را ببینید). `createObserveModule()` آن را همراه با `ObserveInstrument` برمی‌گرداند که `main.ts` و `stdio.ts` به Nest ارسال می‌کنند.
- **تا زمانی که پروژه را متصل نکنید، جفت کلید خالی است.** بدون آن، SDK چیزی ارسال نمی‌کند و هنگام راه‌اندازی این موضوع را اعلام می‌کند. دستور `npx @nestjs/observe link` مقادیر `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را در `.env` می‌نویسد و `--env-file .env` را به Script `start` اضافه می‌کند تا پیش از Import شدن `AppModule` و زمانی که SDK آن‌ها را می‌خواند در محیط موجود باشند (بخش [اتصال از Terminal](/observability/sdk#اتصال-از-terminal) را ببینید). اگر مقدار خالی باشد یا همان Placeholderهای `'YOUR_APP_KEY'` باقی مانده باشند که `nest new` می‌نویسد، SDK از مقادیر متغیرهای محیطی استفاده می‌کند (بخش [خواندن جفت کلید از محیط](/observability/sdk#خواندن-جفت-کلید-از-محیط) را ببینید)؛ تنظیم `enabled: false` خارج از Production، ارسال گزارش را در دستگاه توسعه‌ای که عمداً متصل کرده‌اید نیز غیرفعال می‌کند.

`main.ts` برنامهٔ HTTP را روی Node Adapter اجرا می‌کند. هنگام استفاده از Adapter، گزینه‌های برنامه، از جمله `instrument`، آرگومان سوم هستند:

```typescript
@@filename(src/main)
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config.js';

const production = process.env.NODE_ENV === 'production';
const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
  instrument: ObserveInstrument,
  // One JSON object per line in production; readable text in development.
  logger: new ConsoleLogger({ json: production, redact: ['authorization', 'token'] }),
});
app.useSecurityHeaders();
app.enableShutdownHooks();

const config = app.get<ConfigService<Env, true>>(ConfigService);
await app.listen(config.get('PORT', { infer: true }));
```

- **Logهای JSON در محیط Production** (بخش [ثبت Log با قالب JSON](/application/logger#json-logging) را ببینید)، با پوشاندن Tokenها در Objectهای ثبت‌شده در Log، و [Headerهای امنیتی](/security/helmet) روی هر Response.
- **بدون CORS.** دستیارها از داخل مرورگر فراخوانی نمی‌کنند. یک Client مبتنی بر مرورگر روی Origin دیگر به Hostname خود در `allowedOrigins` و در پیکربندی CORS شما نیاز دارد (بخش [HTTP Endpoint](/mcp/transports#the-http-endpoint) را ببینید).

Endpoint در `http://localhost:3000/mcp` قرار دارد و هر Request به یک Token نیاز دارد. تا زمانی که پروژه متصل نشود، Server Log می‌کند که Observe چیزی ارسال نمی‌کند:

```bash
$ npm run start
...
WARN [ObserveAgentWorker] Observe is installed but sends nothing: appKey and appSecret are not set, and the hosted collector accepts no telemetry without a key and a secret. If they come from the environment, check that OBSERVE_APP_KEY and OBSERVE_APP_SECRET reach this process, then restart it. To get a pair, run npx @nestjs/observe link or create one at https://observe.nestjs.com.
LOG [NestApplication] Nest application successfully started
```

#### دریافت Token برای محیط توسعه

یک Identity Provider ورود کاربر را انجام می‌دهد و برای دستیار Token صادر می‌کند. برای محیط توسعه، یک Script جایگزین آن می‌شود: یک جفت کلید نگه می‌دارد، کلید عمومی را به‌صورت JSON Web Key Set (JWKS) در `OIDC_JWKS_URL` ارائه می‌دهد و برای هر کارشناس، تیم و Scopeهایی که بخواهید Access Token امضا می‌کند. Testها نیز از آن استفاده می‌کنند:

```typescript
@@filename(scripts/dev-issuer)
/**
 * A stand-in for an identity provider, for development and tests only: a key pair of its own, its
 * public key served as a JWKS, and access tokens signed with it for whatever team and scopes you ask.
 * Never deploy it: whoever can reach it can mint a token.
 */
import { generateKeyPairSync } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { fileURLToPath } from 'node:url';
import { JwtSigner, type Duration } from '@nestjs/authentication';

export type DevTokenClaims = { username?: string; team?: string; scope?: string };
export type DevTokenOptions = { issuer?: string; audience?: string; ttl?: Duration; type?: string; now?: () => number };

const KID = 'dev-key';

export class DevIssuer {
  private readonly keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  readonly issuer: string;
  readonly audience: string;

  constructor(issuer: string, audience: string) {
    this.issuer = issuer;
    this.audience = audience;
  }

  /** An RFC 9068 access token, as an authorization server issues one for the MCP server. */
  sign(
    { username = 'ada', team = 'billing', scope = 'tickets:read tickets:write' }: DevTokenClaims = {},
    { issuer = this.issuer, audience = this.audience, ttl = '1h', type = 'at+jwt', now = Date.now }: DevTokenOptions = {},
  ): string {
    const signer = new JwtSigner({ key: this.keys.privateKey, kid: KID, issuer, audience, ttl, type, now });
    return signer.sign({ sub: username, preferred_username: username, client_id: 'dev-issuer', scope, team });
  }

  jwks() {
    const jwk = this.keys.publicKey.export({ format: 'jwk' });
    return { keys: [{ ...jwk, kid: KID, alg: 'RS256', use: 'sig' }] };
  }

  /** Serves the JWKS, and `POST /token` with a form of `username`, `team` and `scope`. */
  listen(port: number): Promise<Server> {
    const server = createServer(async (req, res) => {
      res.setHeader('content-type', 'application/json');
      if (req.method === 'GET' && req.url === '/jwks.json') {
        res.end(JSON.stringify(this.jwks()));
      } else if (req.method === 'POST' && req.url === '/token') {
        let body = '';
        for await (const chunk of req) body += chunk;
        const form = Object.fromEntries(new URLSearchParams(body));
        const accessToken = this.sign(form);
        res.end(JSON.stringify({ access_token: accessToken, token_type: 'Bearer', expires_in: 3600 }));
      } else {
        res.statusCode = 404;
        res.end('{"error":"not_found"}');
      }
    });
    // Loopback only: nothing outside this machine can ask it for a token.
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
  }
}

// `npm run dev:issuer`: serves at the port of OIDC_JWKS_URL, as the issuer and for the audience in .env.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The dev issuer mints tokens for anyone who asks: never run it in production');
  }
  const { OIDC_ISSUER, OIDC_JWKS_URL, MCP_RESOURCE } = process.env;
  if (!OIDC_ISSUER || !OIDC_JWKS_URL || !MCP_RESOURCE) {
    throw new Error('Set OIDC_ISSUER, OIDC_JWKS_URL and MCP_RESOURCE in .env');
  }
  const port = Number(new URL(OIDC_JWKS_URL).port);
  await new DevIssuer(OIDC_ISSUER, MCP_RESOURCE).listen(port);
  console.log(`Dev issuer ${OIDC_ISSUER}: keys at ${OIDC_JWKS_URL}, tokens from POST http://localhost:${port}/token`);
}
```

> warning **هشدار** صادرکنندهٔ محیط توسعه به هر کسی که درخواست کند Token می‌دهد. هرگز آن را Deploy نکنید: این Script با `NODE_ENV=production` از اجرا خودداری می‌کند، تنها روی Loopback Interface گوش می‌دهد و در `scripts/` قرار دارد که فرایند Build آن را کامپایل نمی‌کند. همچنین یک Authorization Server نیست: صفحهٔ ورود ندارد، بنابراین Clientهایی که ورود کاربران را از طریق OAuth انجام می‌دهند نمی‌توانند از آن استفاده کنند (بخش [اتصال یک دستیار](/tutorials/mcp-server#اتصال-یک-دستیار) را ببینید).

Tokenهای آن دارای `OIDC_ISSUER` به‌عنوان `iss`، `MCP_RESOURCE` به‌عنوان `aud`، `at+jwt` به‌عنوان `typ` هستند و پس از یک ساعت منقضی می‌شوند؛ راه‌اندازی مجدد کلیدهای جدید می‌سازد و Tokenهای قبلی را نامعتبر می‌کند. آن را در یک Terminal اختصاصی اجرا کنید:

```bash
$ npm run dev:issuer
Dev issuer http://localhost:3001: keys at http://localhost:3001/jwks.json, tokens from POST http://localhost:3001/token
```

#### امتحان کنید

Server را در Terminal دیگری با `npm run start` اجرا کنید. یک Request بدون Token پاسخ 401 همراه با یک `WWW-Authenticate` Challenge دریافت می‌کند که Scope مورد نیاز هر Request را ذکر می‌کند و به فراداده اشاره دارد (برخی Headerها اینجا و در ادامه حذف شده‌اند):

```bash
$ curl -i localhost:3000/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
HTTP/1.1 401 Unauthorized
content-type: application/json
www-authenticate: Bearer error="invalid_token", error_description="Missing Authorization header", scope="tickets:read", resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"
...

{"error":"invalid_token","error_description":"Missing Authorization header"}
```

فراداده نام Server، Issuerهایی که Tokenهای آن‌ها را می‌پذیرد و Scopeهای آن را مشخص می‌کند. این Endpoint به هیچ Token نیازی ندارد:

```bash
$ curl -i localhost:3000/.well-known/oauth-protected-resource/mcp
HTTP/1.1 200 OK
...
Access-Control-Allow-Origin: *
Cache-Control: public, max-age=3600
Content-Type: application/json; charset=utf-8
...

{"resource":"http://localhost:3000/mcp","authorization_servers":["http://localhost:3001"],"bearer_methods_supported":["header"],"scopes_supported":["tickets:read","tickets:write"],"resource_name":"Helpdesk"}
```

از صادرکنندهٔ محیط توسعه یک Token برای Ada از تیم مالی با هر دو Scope بگیرید و آن را با `jq` در یک متغیر نگه دارید:

```bash
$ curl localhost:3001/token -d username=ada -d team=billing -d 'scope=tickets:read tickets:write'
{"access_token":"eyJhbGciOiJSUzI1NiIsInR5...","token_type":"Bearer","expires_in":3600}
$ TOKEN=$(curl -s localhost:3001/token -d username=ada -d team=billing -d 'scope=tickets:read tickets:write' | jq -r .access_token)
```

یک `tools/call` با آن، تیکت‌های تیم مالی را جست‌وجو می‌کند. این Endpoint هیچ Session نگه نمی‌دارد، بنابراین ابتدا به `initialize` نیازی ندارد و با یک Server-Sent Event پاسخ می‌دهد که Client اعلام کرده بود می‌پذیرد:

```bash
$ curl -i localhost:3000/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -H "Authorization: Bearer $TOKEN" -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search-tickets","arguments":{"text":"refund"}}}'
HTTP/1.1 200 OK
content-type: text/event-stream
...

event: message
data: {"result":{"content":[{"type":"text","text":"[{\"id\":1002,\"subject\":\"Refund for a cancelled subscription\",\"status\":\"pending\",\"customerEmail\":\"li@example.com\",\"updatedAt\":\"2026-11-25T09:20:49.738Z\"},{\"id\":1001,\"subject\":\"Charged twice for order 5521\",\"status\":\"open\",\"customerEmail\":\"maria@example.com\",\"updatedAt\":\"2026-11-25T09:20:49.738Z\"}]"}]},"jsonrpc":"2.0","id":1}
```

خط فرمان [MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector) یک MCP Client واقعی است و Token را به‌صورت Header می‌گیرد. گزینهٔ `--method tools/list` Toolها را همراه با Schemaهای آن‌ها، همان‌گونه که یک دستیار می‌بیند، فهرست می‌کند. یک تیکت را به‌صورت Resource بخوانید، سپس به آن پاسخ دهید و حل‌شده اعلامش کنید؛ نتیجهٔ پاسخ، `structuredContent` آن و همان مقدار به‌صورت متن JSON است:

```bash
$ npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --header "Authorization: Bearer $TOKEN" --method resources/read --uri tickets://1002
{
  "contents": [
    {
      "uri": "tickets://1002",
      "mimeType": "application/json",
      "text": "{\"id\":1002,\"teamId\":\"billing\",\"subject\":\"Refund for a cancelled subscription\",\"body\":\"I cancelled on the 3rd but was charged on the 5th. I would like that refunded.\",\"customerEmail\":\"li@example.com\",\"status\":\"pending\",\"createdAt\":\"2026-11-25T09:20:49.738Z\",\"updatedAt\":\"2026-11-25T09:20:49.738Z\",\"replies\":[{\"id\":1,\"ticketId\":1002,\"author\":\"grace\",\"body\":\"Sorry about that. Which card was charged, and on which date exactly?\",\"createdAt\":\"2026-11-25T09:20:49.738Z\"}]}"
    }
  ]
}
$ npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --header "Authorization: Bearer $TOKEN" --method tools/call --tool-name reply-to-ticket --tool-arg ticketId=1002 'message=We have refunded the charge of the 5th. It reaches your card in 3 to 5 days.' status=solved
{
  "content": [
    {
      "type": "text",
      "text": "{\"ticketId\":1002,\"replyId\":2,\"status\":\"solved\"}"
    }
  ],
  "structuredContent": {
    "ticketId": 1002,
    "replyId": 2,
    "status": "solved"
  }
}
```

Bob در تیم ارسال کالا است. تیکت تیم مالی برای او وجود ندارد:

```bash
$ BOB=$(curl -s localhost:3001/token -d username=bob -d team=shipping | jq -r .access_token)
$ npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --header "Authorization: Bearer $BOB" --method resources/read --uri tickets://1002
{"error":{"code":"error","message":"Resource not found: tickets://1002"}}
```

یک Token محدود به `tickets:read` می‌تواند جست‌وجو کند، اما نمی‌تواند پاسخ دهد. Challenge مربوط به 403 نام Scope مورد نیاز برای درخواست از کاربر را مشخص می‌کند:

```bash
$ READER=$(curl -s localhost:3001/token -d username=ada -d team=billing -d scope=tickets:read | jq -r .access_token)
$ curl -i localhost:3000/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -H "Authorization: Bearer $READER" -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"reply-to-ticket","arguments":{"ticketId":1001,"message":"Hello"}}}'
HTTP/1.1 403 Forbidden
content-type: application/json
www-authenticate: Bearer error="insufficient_scope", error_description="Insufficient scope", scope="tickets:write", resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"
...

{"error":"insufficient_scope","error_description":"Insufficient scope"}
```

یک Request از صفحهٔ وب روی سایت دیگر و یک Request با مقدار `Host` که Server به آن پاسخ نمی‌دهد، پیش از خوانده شدن هر چیز دیگری پاسخ 403 می‌گیرند:

```bash
$ curl -i localhost:3000/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -H "Authorization: Bearer $TOKEN" -H 'Origin: https://elsewhere.example' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
HTTP/1.1 403 Forbidden
...

{"jsonrpc":"2.0","error":{"code":-32000,"message":"Invalid Origin: elsewhere.example"},"id":null}
$ curl -i localhost:3000/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -H "Authorization: Bearer $TOKEN" -H 'Host: attacker.example:3000' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
HTTP/1.1 403 Forbidden
...

{"jsonrpc":"2.0","error":{"code":-32000,"message":"Invalid Host: attacker.example"},"id":null}
```

#### ارائهٔ همان Toolها از طریق stdio

یک دستیار روی دستگاه کاربر (Claude Desktop، Claude Code یا یک IDE) می‌تواند Server را به‌صورت یک فرایند محلی نیز اجرا کند و از طریق stdin و stdout با آن ارتباط برقرار کند. `stdio.ts` همان Module را از طریق یک Standalone Application Context ارائه می‌دهد:

```typescript
@@filename(src/stdio)
import { NestFactory } from '@nestjs/core';
import { McpStdioLogger, McpStdioServer } from '@nestjs/mcp';
import { AppModule, ObserveInstrument } from './app.module.js';

// stdout carries the protocol: every log line goes to stderr.
const app = await NestFactory.createApplicationContext(AppModule, {
  instrument: ObserveInstrument,
  logger: new McpStdioLogger(),
});
await app.get(McpStdioServer).listen();
await app.close();
```

`McpStdioLogger` همهٔ سطح‌های Log را در stderr می‌نویسد: stdout حامل پروتکل است و Logger پیش‌فرض Nest آنجا می‌نویسد. SDK مربوط به Observe از طریق Logger Nest Log می‌گیرد، بنابراین خط‌های آن نیز به stderr می‌روند. `listen()` زمانی که Client جریان stdin را ببندد Resolve می‌شود (بخش [از طریق stdio](/mcp/transports#over-stdio) را ببینید).

روی stdio، فرایند متعلق به یک کاربر است و طبق مشخصات پروتکل، اعتبارنامه‌ها از محیط دریافت می‌شوند، نه از OAuth. هیچ Token وجود ندارد، بنابراین `scopes` بررسی نمی‌شوند و تیم از `HELPDESK_TEAM` می‌آید. کنترل دسترسی واقعی در آنجا همان URL پایگاه‌داده در `.env` است: هر کسی آن را داشته باشد در هر صورت به داده‌ها دسترسی دارد.

Clientها دستور دریافتی را از پوشه‌ای که خودشان انتخاب می‌کنند اجرا می‌کنند. دستور `node` را همراه با مسیر مطلق فایل حاصل از Build به آن‌ها بدهید. از `npm run` استفاده نکنید، چون خروجی خودش را در stdout، یعنی کانال ارتباطی پروتکل، چاپ می‌کند. Clientهای دسکتاپ آن را در پیکربندی‌ای مانند زیر می‌گیرند:

```json
{
  "mcpServers": {
    "helpdesk": {
      "command": "node",
      "args": ["/path/to/helpdesk-mcp/dist/stdio.js"],
      "env": { "HELPDESK_TEAM": "billing" }
    }
  }
}
```

بقیهٔ پیکربندی از `.env` پروژه می‌آید، اما نه جفت کلید Observe، که SDK پیش از بارگذاری فایل توسط `ConfigModule` از محیط می‌خواند: برای گزارش فراخوانی‌های stdio، متغیرهای `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` را به `env` Client اضافه کنید. Testها Server را با همین دستور و محیط اجرا می‌کنند و خط فرمان Inspector نیز همین‌طور، اینجا برای تیم ارسال کالا (Log Server روی stderr حذف شده است):

```bash
$ npx @modelcontextprotocol/inspector --cli -e HELPDESK_TEAM=shipping node dist/stdio.js --method tools/call --tool-name search-tickets
{
  "content": [
    {
      "type": "text",
      "text": "[{\"id\":1004,\"subject\":\"Wrong size delivered\",\"status\":\"open\",\"customerEmail\":\"noor@example.com\",\"updatedAt\":\"2026-11-25T09:20:49.738Z\"},{\"id\":1003,\"subject\":\"Parcel stuck in customs\",\"status\":\"open\",\"customerEmail\":\"sam@example.com\",\"updatedAt\":\"2026-11-25T09:20:49.738Z\"}]"
    }
  ]
}
```

#### اتصال یک دستیار

بیشتر MCP Clientها می‌توانند خودشان ورود کاربر را انجام دهند: با دریافت 401، فراداده را می‌خوانند، Identity Provider را پیدا می‌کنند، در آن ثبت می‌شوند یا از Client ID پیکربندی‌شدهٔ شما استفاده می‌کنند و صفحهٔ ورود آن را باز می‌کنند. این کار به یک Authorization Server واقعی نیاز دارد و صادرکنندهٔ محیط توسعه چنین قابلیتی ندارد. اگر از صادرکنندهٔ محیط توسعه استفاده می‌کنید، Token را به‌صورت یک Header `Authorization` به Client بدهید یا دستور stdio را اجرا کنید.

> warning **هشدار** هیچ بخشی از این قسمت برای این آموزش اجرا نشده است؛ این آموزش با Client اختصاصی SDK و خط فرمان MCP Inspector آزمایش شده است. این بخش مطابق مستندات هر Client در زمان نگارش نوشته شده است.

| Client | Remote Server با Header | دستور stdio | ورود با OAuth |
| --- | --- | --- | --- |
| Claude Code | `claude mcp add --transport http ... --header` | `claude mcp add --env ... -- node ...` | بله، با `/mcp` |
| Claude Desktop | Connectorهای سفارشی، قابل دسترس از فضای ابری Anthropic: فقط URL عمومی | `mcpServers` در `claude_desktop_config.json` | بله، Connectorهای سفارشی |
| Cursor | `mcpServers` در `.cursor/mcp.json`: `url`, `headers` | همان فایل: `command`, `args`, `env` | بله |
| VS Code (Copilot) | `servers` در `.vscode/mcp.json`: `"type": "http"`, `url`, `headers` | همان فایل: `"type": "stdio"` | بله |
| Windsurf | `mcpServers` در `mcp_config.json`: `serverUrl`, `headers` | همان فایل | بله |
| Cline | `mcpServers` در `cline_mcp_settings.json`: `"type": "streamableHttp"`, `url`, `headers` | همان فایل | مستند نشده |
| Zed | `context_servers` در تنظیمات آن: `url`, `headers` | همان کلید: `command`, `args`, `env` | بله، بدون Header |
| Gemini CLI | `gemini mcp add --transport http --header`، یا `httpUrl` و `headers` در `settings.json` | `gemini mcp add -e ...` | بله |
| Codex CLI | `[mcp_servers.helpdesk]` در `config.toml`: `url`, `bearer_token_env_var` | `codex mcp add --env ... -- node ...` | بله، با `codex mcp login` |
| ChatGPT | خیر: Header سفارشی ارسال نمی‌کند و به URL عمومی نیاز دارد | خیر | بله، فقط OAuth |

Claude Code، Gemini CLI و Codex CLI از طریق خط فرمان Server اضافه می‌کنند. Claude Code و Gemini CLI خود Header را می‌گیرند؛ Codex، Token را از Environment Variable مشخص‌شدهٔ شما می‌خواند:

```bash
$ claude mcp add --transport http helpdesk http://localhost:3000/mcp --header "Authorization: Bearer $TOKEN"
$ claude mcp add --env HELPDESK_TEAM=billing --transport stdio helpdesk-local -- node /path/to/helpdesk-mcp/dist/stdio.js
$ gemini mcp add --transport http --header "Authorization: Bearer $TOKEN" helpdesk http://localhost:3000/mcp
$ codex mcp add helpdesk-local --env HELPDESK_TEAM=billing -- node /path/to/helpdesk-mcp/dist/stdio.js
```

بیشتر ویرایشگرها ساختار `mcpServers` بخش [قبل](/tutorials/mcp-server#serve-the-same-tools-over-stdio) را همراه با `url` و `headers` برای یک Remote Server می‌پذیرند. در `.cursor/mcp.json` مربوط به Cursor، Header می‌تواند Token را به‌جای فایل از محیط شما بخواند:

```json
{
  "mcpServers": {
    "helpdesk": {
      "url": "http://localhost:3000/mcp",
      "headers": { "Authorization": "Bearer ${env:HELPDESK_TOKEN}" }
    }
  }
}
```

سایر Clientها نام کلیدها را تغییر می‌دهند، همان‌طور که جدول نشان می‌دهد: `serverUrl` در Windsurf، `httpUrl` در Gemini (`url` آن به معنای SSE Transport قدیمی‌تر است) و `"type": "streamableHttp"` در Cline، که بدون آن به SSE برمی‌گردد. فایل `.vscode/mcp.json` در VS Code کلید `servers` را فهرست می‌کند و می‌تواند یک بار Token را بپرسد و در Secret Storage خود نگه دارد:

```json
{
  "inputs": [{ "type": "promptString", "id": "helpdesk-token", "password": true }],
  "servers": {
    "helpdesk": {
      "type": "http",
      "url": "http://localhost:3000/mcp",
      "headers": { "Authorization": "Bearer ${input:helpdesk-token}" }
    }
  }
}
```

Codex CLI یک Remote Server را در `~/.codex/config.toml` همراه با نام متغیری که Token را نگه می‌دارد پیکربندی می‌کند:

```toml
[mcp_servers.helpdesk]
url = "http://localhost:3000/mcp"
bearer_token_env_var = "HELPDESK_TOKEN"
```

با یک Identity Provider واقعی، Header را حذف کنید و بگذارید Client ورود را انجام دهد. Tokenهای محیط توسعه پس از یک ساعت منقضی می‌شوند: از صادرکننده یک Token جدید بگیرید و Header یا متغیر را به‌روزرسانی کنید.

#### استفاده از یک Identity Provider واقعی

در محیط Production، Server را برای استفاده از Identity Provider خود پیکربندی کنید. `OIDC_JWKS_URL` همان `jwks_uri` در سند `/.well-known/openid-configuration` آن است و `OIDC_ISSUER` مقدار دقیق `iss` در Access Tokenهای آن. در Provider یک API با شناسهٔ `MCP_RESOURCE`، همراه با Scopeهای `tickets:read` و `tickets:write` و یک Claim برای تیم (`OIDC_TEAM_CLAIM` نام آن را مشخص می‌کند) بسازید. تفاوت‌های اصلی از روی مستندات Providerها:

| Provider | Issuer | `aud` | `typ` | Scopeها | تیم |
| --- | --- | --- | --- | --- | --- |
| Auth0 | `https://<tenant>.auth0.com/`، همراه با اسلش | شناسهٔ API | `at+jwt` با پروفایل Token RFC 9068 در API | `scope` | یک Claim سفارشی تنظیم‌شده توسط Action |
| Microsoft Entra ID | `https://login.microsoftonline.com/<tenant-id>/v2.0` | Client ID مربوط به API: `OIDC_AUDIENCE` را تنظیم کنید | `JWT`: مقدار `OIDC_TOKEN_TYPE` را خالی بگذارید | `scp` | نیازمند Claims Mapping |
| Okta | `https://<domain>/oauth2/<server-id>` | Audience مربوط به Authorization Server | ندارد: مقدار `OIDC_TOKEN_TYPE` را خالی بگذارید | `scp`، به‌صورت فهرست | یک Claim سفارشی روی Authorization Server |
| WorkOS AuthKit | `https://<authkit-domain>` | یک Resource Indicator | یک Token را بررسی کنید | `scope` | یک JWT Template |

> warning **هشدار** این ردیف‌ها برای این آموزش اجرا نشده‌اند؛ آن‌ها خلاصه‌ای از مستندات هر Provider در زمان نگارش هستند. پیش از Deploy، یکی از Access Tokenهای صادرشده توسط Provider خود را Decode کنید (Header و Payload آن JSON کدگذاری‌شده با base64url هستند) و با پیکربندی مقایسه کنید. اینکه دستیارها بتوانند خودشان وارد شوند نیز به Provider بستگی دارد: باید از طریق Dynamic Client Registration یا Client ID Metadata Documents به آن‌ها اجازهٔ ثبت بدهد، یا شما هر یک را ثبت کنید.

#### Test کردن

در Testها، صادرکنندهٔ محیط توسعه نقش Identity Provider را ایفا می‌کند. برای هر اجرا یک جفت کلید تولید می‌شود. صادرکننده کلید عمومی را به‌صورت JWKS در نشانی `OIDC_JWKS_URL` ارائه و Tokenها را با کلید خصوصی امضا می‌کند. برنامه این Tokenها را با Verifier واقعی خود بررسی می‌کند؛ `JwksClient` پروتکل سادهٔ `http` را تنها روی نشانی‌های Loopback می‌پذیرد. داده‌ها در PostgreSQL هستند، زیرا محدودیت دسترسی هر تیم در دستورهای SQL اعمال می‌شود. پیکربندی Test محیطی را که برنامه هنگام راه‌اندازی اعتبارسنجی می‌کند در اختیار آن می‌گذارد:

```typescript
@@filename(vitest.config.e2e)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // The files share one database, and each empties it first.
    fileParallelism: false,
    env: {
      DATABASE_URL: 'postgres://unused-in-tests',
      MCP_RESOURCE: 'http://localhost:3000/mcp',
      OIDC_ISSUER: 'https://idp.test',
      // The key set test/helpdesk.e2e-spec.ts serves, from the dev issuer.
      OIDC_JWKS_URL: 'http://127.0.0.1:3162/jwks.json',
    },
  },
});
```

یک Helper پایگاه‌دادهٔ Test را Migrate و خالی می‌کند و برای هر تیم یک تیکت اضافه می‌کند:

```typescript
@@filename(test/fixtures)
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';
import { teams, tickets } from '../src/database/schema.js';

/** Migrates the test database, empties it, and adds one ticket for each of two teams. */
export async function resetDatabase(pool: Pool) {
  const db = drizzle({ client: pool });
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  await db.execute(sql`TRUNCATE replies, tickets, teams RESTART IDENTITY CASCADE`);
  await db.insert(teams).values([
    { id: 'billing', name: 'Billing' },
    { id: 'shipping', name: 'Shipping' },
  ]);
  const [billing, shipping] = await db
    .insert(tickets)
    .values([
      { teamId: 'billing', subject: 'Charged twice', body: 'Two charges for order 5521', customerEmail: 'maria@example.com' },
      { teamId: 'shipping', subject: 'Parcel stuck in customs', body: 'Order 5498', customerEmail: 'sam@example.com' },
    ])
    .returning({ id: tickets.id });
  return { db, billingTicket: billing.id, shippingTicket: shipping.id };
}
```

فایل اول، Client متعلق به SDK را در حافظه با `connectMcpClient()` از `@nestjs/mcp/testing` متصل می‌کند: بررسی Token، Schemaها، Scopeها و Decoratorها بدون Socket اجرا می‌شوند (بخش [In-Memory Client](/mcp/testing#the-in-memory-client) را ببینید). پاسخ‌های 401 و بررسی‌های `Origin` و `Host` روی HTTP واقعی با `fetch()` و Streamable HTTP Client متعلق به SDK آزمایش می‌شوند:

```typescript
@@filename(test/helpdesk.e2e-spec)
import { request as httpRequest, type Server } from 'node:http';
import {
  Client,
  InsufficientScopeError,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { getDrizzleToken } from '@nestjs/drizzle';
import { connectMcpClient } from '@nestjs/mcp/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { DevIssuer, type DevTokenClaims } from '../scripts/dev-issuer.js';
import { AppModule } from '../src/app.module.js';
import { replies, tickets } from '../src/database/schema.js';
import { resetDatabase } from './fixtures.js';

const url = process.env.TEST_DATABASE_URL;
const PORT = 3163;

// Stands in for the identity provider: its keys, served as the JWKS that OIDC_JWKS_URL names.
const issuer = new DevIssuer(process.env.OIDC_ISSUER!, process.env.MCP_RESOURCE!);

describe.skipIf(!url)('Helpdesk MCP server (e2e)', () => {
  const pool = new Pool({ connectionString: url });
  let fixtures: Awaited<ReturnType<typeof resetDatabase>>;
  let jwks: Server;
  let app: NestNodeApplication;

  beforeAll(async () => {
    jwks = await issuer.listen(Number(new URL(process.env.OIDC_JWKS_URL!).port));
    fixtures = await resetDatabase(pool);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(fixtures.db)
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    // Listening, for the tests over HTTP; the in-memory client needs no socket.
    await app.listen(PORT, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close(); // closes the pool too
    jwks.close();
  });

  /** An in-memory MCP client, signed in as an agent of `team` with `scope`. */
  async function as<T>(claims: DevTokenClaims, run: (client: Client) => Promise<T>): Promise<T> {
    const client = await connectMcpClient(app, { token: issuer.sign(claims) });
    try {
      return await run(client);
    } finally {
      await client.close();
    }
  }
  const billing = { username: 'ada', team: 'billing' };
  const textOf = (result: { content?: unknown }) => (result.content as { text: string }[])[0].text;

  it('lists the tools, with the search marked read-only', async () => {
    const { tools } = await as(billing, (client) => client.listTools());
    expect(tools.map((tool) => [tool.name, tool.annotations?.readOnlyHint])).toEqual([
      ['search-tickets', true],
      ['reply-to-ticket', undefined],
    ]);
  });

  it("finds only the agent's own team's tickets", async () => {
    const found = await as(billing, (client) => client.callTool({ name: 'search-tickets', arguments: {} }));
    expect(JSON.parse(textOf(found)).map((ticket: { id: number }) => ticket.id)).toEqual([fixtures.billingTicket]);
  });

  it("never reads or changes another team's ticket", async () => {
    const other = fixtures.shippingTicket;
    await as(billing, async (client) => {
      await expect(client.readResource({ uri: `tickets://${other}` })).rejects.toThrow(`Resource not found: tickets://${other}`);
      await expect(
        client.getPrompt({ name: 'draft-reply', arguments: { ticketId: String(other) } }),
      ).rejects.toThrow(`Ticket ${other} not found`);
      const reply = await client.callTool({
        name: 'reply-to-ticket',
        arguments: { ticketId: other, message: 'Hello from billing', status: 'solved' },
      });
      expect(reply).toMatchObject({ isError: true, content: [{ type: 'text', text: `Ticket ${other} not found` }] });
    });
    const [ticket] = await fixtures.db.select().from(tickets).where(eq(tickets.id, other));
    expect(ticket.status).toBe('open');
    expect(await fixtures.db.$count(replies, eq(replies.ticketId, other))).toBe(0);
  });

  it('replies, sets the status, and shows the reply in the ticket', async () => {
    const id = fixtures.billingTicket;
    await as(billing, async (client) => {
      const reply = await client.callTool({
        name: 'reply-to-ticket',
        arguments: { ticketId: id, message: 'Refunded the second charge.', status: 'solved' },
      });
      expect(reply.structuredContent).toEqual({ ticketId: id, replyId: expect.any(Number), status: 'solved' });

      const { contents } = await client.readResource({ uri: `tickets://${id}` });
      const ticket = JSON.parse((contents[0] as { text: string }).text);
      expect(ticket).toMatchObject({ id, status: 'solved', replies: [{ author: 'ada', body: 'Refunded the second charge.' }] });
    });
  });

  it('asks for tickets:write before a reply, and changes nothing without it', async () => {
    const id = fixtures.billingTicket;
    const before = await fixtures.db.$count(replies, eq(replies.ticketId, id));
    await as({ ...billing, scope: 'tickets:read' }, async (client) => {
      const search = await client.callTool({ name: 'search-tickets', arguments: { text: 'charged' } });
      expect(search.isError).toBeFalsy();
      const error = await client
        .callTool({ name: 'reply-to-ticket', arguments: { ticketId: id, message: 'Hi' } })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(InsufficientScopeError);
      expect(error).toMatchObject({ requiredScope: 'tickets:write' });
    });
    expect(await fixtures.db.$count(replies, eq(replies.ticketId, id))).toBe(before);
  });

  it('tells the model what is wrong with its arguments', async () => {
    await as(billing, async (client) => {
      for (const args of [{ ticketId: '1001', message: 'Hi' }, { ticketId: 2 ** 31, message: 'Hi' }, { ticketId: 1001, message: ' ' }]) {
        const result = await client.callTool({ name: 'reply-to-ticket', arguments: args });
        expect(result.isError).toBe(true);
        expect(textOf(result)).toMatch(/^Input validation error/);
      }
    });
  });

  describe('over HTTP', () => {
    const endpoint = `http://127.0.0.1:${PORT}/mcp`;
    const listTools = (headers: Record<string, string> = {}) =>
      fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      });

    it('challenges a request without a token, pointing at the metadata', async () => {
      const response = await listTools();
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toContain(
        'resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"',
      );
      const metadata = await fetch(`http://127.0.0.1:${PORT}/.well-known/oauth-protected-resource/mcp`);
      expect(await metadata.json()).toMatchObject({
        resource: 'http://localhost:3000/mcp',
        authorization_servers: ['https://idp.test'],
        scopes_supported: ['tickets:read', 'tickets:write'],
      });
    });

    it('refuses tokens for another audience, expired, wrongly signed or of another type with 401', async () => {
      const impostor = new DevIssuer(issuer.issuer, issuer.audience); // same kid, another key
      const tokens = {
        'another audience': issuer.sign(billing, { audience: 'https://other-api.example/mcp' }),
        'another issuer': issuer.sign(billing, { issuer: 'https://evil.example' }),
        expired: issuer.sign(billing, { now: () => Date.now() - 2 * 60 * 60 * 1000 }),
        'wrongly signed': impostor.sign(billing),
        'an ID token': issuer.sign(billing, { type: 'JWT' }),
      };
      for (const [reason, token] of Object.entries(tokens)) {
        const response = await listTools({ authorization: `Bearer ${token}` });
        expect(response.status, reason).toBe(401);
        expect(response.headers.get('www-authenticate'), reason).toContain('error="invalid_token"');
      }
      expect((await listTools({ authorization: `Bearer ${issuer.sign(billing)}` })).status).toBe(200);
    });

    it('refuses a page from another site, and a Host it does not answer to', async () => {
      const token = issuer.sign(billing);
      expect((await listTools({ authorization: `Bearer ${token}`, origin: 'https://elsewhere.example' })).status).toBe(403);
      // fetch() sets Host itself, so this one goes through node:http.
      const status = await new Promise<number>((resolve, reject) => {
        const req = httpRequest(endpoint, {
          method: 'POST',
          headers: {
            host: 'attacker.example:3000',
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
            accept: 'application/json, text/event-stream',
          },
        });
        req.on('response', (res) => resolve(res.statusCode!)).on('error', reject);
        req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
      });
      expect(status).toBe(403);
    });

    it('serves the SDK client with a bearer token', async () => {
      const client = new Client({ name: 'helpdesk-e2e', version: '1.0.0' });
      await client.connect(
        new StreamableHTTPClientTransport(new URL(endpoint), {
          requestInit: { headers: { authorization: `Bearer ${issuer.sign(billing)}` } },
        }),
      );
      try {
        const result = await client.callTool({ name: 'search-tickets', arguments: { text: 'charged' } });
        expect(JSON.parse(textOf(result))).toMatchObject([{ id: fixtures.billingTicket }]);
      } finally {
        await client.close();
      }
    });
  });
});
```

فایل دوم ابتدا `stdio.js` حاصل از Build را مانند یک Client دسکتاپ اجرا می‌کند. سپس یک بار دیگر آن را اجرا می‌کند و این بار stdout را به‌صورت خام می‌خواند. Client متعلق به SDK خط‌های stdout را که JSON نیستند نادیده می‌گیرد، بنابراین تنها خواندن خام نشان می‌دهد که هیچ چیز دیگری، مانند یک خط Log از Nest یا Observe، وارد stdout نمی‌شود:

```typescript
@@filename(test/stdio.e2e-spec)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { Pool } from 'pg';
import { resetDatabase } from './fixtures.js';

const url = process.env.TEST_DATABASE_URL;
const stdioJs = fileURLToPath(new URL('../dist/stdio.js', import.meta.url));

describe.skipIf(!url)('stdio entry point (e2e)', () => {
  it('serves the tools to a client that launches it, for the team in its environment', async () => {
    const pool = new Pool({ connectionString: url });
    const { billingTicket } = await resetDatabase(pool);
    await pool.end();

    // What a desktop client runs: node, the built stdio.js, and the env of its configuration.
    // The rest of the configuration comes from the project's .env; DATABASE_URL points at the test database.
    const client = new Client({ name: 'stdio-e2e', version: '1.0.0' });
    await client.connect(
      new StdioClientTransport({ command: 'node', args: [stdioJs], env: { HELPDESK_TEAM: 'billing', DATABASE_URL: url! } }),
    );
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name)).toEqual(['search-tickets', 'reply-to-ticket']);
      const found = await client.callTool({ name: 'search-tickets', arguments: {} });
      const ids = JSON.parse((found.content as { text: string }[])[0].text).map((ticket: { id: number }) => ticket.id);
      expect(ids).toEqual([billingTicket]);
    } finally {
      await client.close();
    }
  });

  it('writes nothing but protocol messages to stdout, from start to exit', async () => {
    // The SDK's client skips stdout lines that aren't JSON; other clients don't. So read stdout raw.
    const server = spawn('node', [stdioJs], { env: { ...process.env, HELPDESK_TEAM: 'billing', DATABASE_URL: url } });
    let stdout = '';
    let stderr = '';
    server.stderr.on('data', (chunk) => (stderr += chunk));
    server.stdout.on('data', (chunk) => {
      stdout += chunk;
      // The answer is in: close stdin, as a client does when it quits.
      if (stdout.includes('\n')) server.stdin.end();
    });
    const initialize = { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'raw', version: '1.0.0' } };
    server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: initialize })}\n`);
    await new Promise((resolve) => server.on('exit', resolve));

    expect(stdout.trim().split('\n').map((line) => JSON.parse(line).id)).toEqual([1]);
    // The logs went to stderr, Observe's warning about its missing key pair included.
    expect(stderr).toContain('Starting Nest application');
    expect(stderr).toContain('Observe is installed but sends nothing');
  });
});
```

یک بار پایگاه‌دادهٔ Test را بسازید، سپس هر دو فایل را اجرا کنید. Script ابتدا برای Test مربوط به stdio، پروژه را Build می‌کند:

```bash
$ docker exec helpdesk-db psql -U postgres -c "CREATE DATABASE helpdesk_test"
$ TEST_DATABASE_URL=postgres://postgres:helpdesk@localhost:5432/helpdesk_test npm run test:e2e
...
 Test Files  2 passed (2)
      Tests  12 passed (12)
```

با حذف کد مربوط به هر تضمین، Test آن شکست می‌خورد: Scope `tickets:write`، شرط تیم در هر یک از `search()`، `findOne()` و `reply()`، `max()` روی `ticketId`، بررسی‌های Audience و `type` (با `audience: false`)، `allowedHosts`، بررسی `Origin` (با `allowedOrigins: false`) و `McpStdioLogger` (Logهای راه‌اندازی Nest وارد stdout می‌شوند). خود `JwtVerifier` هم Tokenهای منقضی‌شده و هم Tokenهایی با امضای نادرست را رد می‌کند.

#### چک‌لیست Production

- **Server را برای استفاده از Identity Provider خود پیکربندی کنید** و `MCP_RESOURCE` را روی URL عمومی Server با پروتکل `https` تنظیم کنید. هرگز صادرکنندهٔ محیط توسعه یا یک Token Endpoint مشابه آن را Deploy نکنید.
- **`MCP_ALLOWED_HOSTS` را تنظیم کنید** و آن را برابر Hostnameهایی قرار دهید که Clientها از طریق آن‌ها به Server می‌رسند، مانند `helpdesk.example.com`.
- **Clientهای مبتنی بر مرورگر را در صورت وجود فهرست کنید**، در `http.allowedOrigins` و در CORS: به‌طور پیش‌فرض، تنها صفحات روی localhost عبور می‌کنند.
- اگر اندازهٔ آرگومان‌های Tool ممکن است از محدودیت 100 KB در Node Adapter فراتر برود، **محدودیت Body Parser را افزایش دهید**. `app.useBodyParser()` گزینهٔ `limit` را می‌پذیرد.
- **`drizzle-kit migrate` را به‌عنوان یک مرحلهٔ انتشار اجرا کنید** و هرگز Seed Script را اجرا نکنید: جدول‌ها را خالی می‌کند.
- **عمر Access Tokenها را کوتاه نگه دارید.** Server یک Token را تا زمان انقضا بدون پرسیدن از Provider می‌پذیرد؛ کاربری که غیرفعال کنید تا آن زمان همچنان دسترسی خواهد داشت.
- **توضیحات را صادقانه نگه دارید.** مدل Toolها را تنها از روی نام، توضیحات و Schemaهای آن‌ها می‌شناسد و `readOnlyHint` تعیین می‌کند کدام فراخوانی‌ها بدون پرسیدن از کاربر اجرا شوند.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت هر فراخوانی MCP به‌جای `POST /mcp` زیر Operation خودش مانند `tools/call search-tickets` یا `resources/read` همراه با الگو ثبت می‌شود (بخش [NestJS Observe](/mcp/transports#nestjs-observe) را ببینید)، و `enableShutdownHooks()` به SDK اجازه می‌دهد هنگام `SIGTERM` در Deploy آخرین دستهٔ خود را ارسال کند.

#### گام‌های بعدی

- بگذارید یک Policy دربارهٔ هر فراخوانی تصمیم بگیرد، با `@Can()` از `@nestjs/authorization`، همان‌طور که بخش [Authorization](/mcp/primitives#authorization) توضیح می‌دهد.
- درون فراخوانی Tool از کاربر بخواهید پاسخ را تأیید کند، با `inputRequired()`: بخش [Call Context](/mcp/primitives#the-call-context) را ببینید.
- پیشرفت Toolهای طولانی را گزارش دهید و هنگام لغو توسط Client متوقف شوید: [Call Context](/mcp/primitives#the-call-context).
- یک MCP Server به یک API موجود اضافه کنید: [نمای کلی MCP](/mcp/overview) یکی برای API سفارش‌ها می‌سازد.
- بخش API یک سامانهٔ پشتیبانی را همراه با ورود کاربران و مجوزهای سطح Record بسازید: [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) و [آموزش مدیریت پروژه](/tutorials/project-management-api).
