### ساخت یک API مدیریت پروژه در Node.js

یک API مدیریت پروژه در Node.js با NestJS بسازید: پروژه‌ها، وظیفه‌ها و نظرها، مجوزهای سطح Record، به‌روزرسانی‌های زنده از طریق SSE و یادآورهای سررسید.

این API به یک ابزار مدیریت پروژهٔ تیمی سرویس می‌دهد: پروژه‌هایی با اعضا، وظیفه‌هایی با وضعیت، مسئول انجام و تاریخ سررسید، نظرها، به‌روزرسانی‌های زنده در مرورگر و یادآورها پیش از سررسید وظیفه‌ها. بیشتر آن CRUD است. بخش‌هایی که CRUD نیستند همان جاهایی هستند که چند نفر هم‌زمان روی Recordهای یکسان کار می‌کنند، بنابراین این آموزش بر آن‌ها تمرکز دارد: مجوزهایی که برای هر Record بررسی می‌شوند، تغییرات وضعیتی که نمی‌توانند یکدیگر را بازنویسی کنند، فهرست وظیفه‌ها که حین تغییر به‌درستی صفحه‌بندی می‌شود، و یک Stream محدود به پروژه‌های خود کاربر.

در پایان، این API کارهای زیر را انجام می‌دهد:

- هر Request را با Policyهای [`@nestjs/authorization`](/security/authorization) بر اساس Record مرتبط با آن بررسی می‌کند: اعضای پروژه مجوز خواندن دارند، مسئول وظیفه یا یک Admin پروژه وظیفه را تغییر می‌دهد و یک نظر را تنها نویسندهٔ آن ویرایش می‌کند. هر فرد خارج از پروژه برای همهٔ بخش‌های آن پاسخ 404 می‌گیرد.
- وظیفه‌ها را با به‌روزرسانی‌های شرطی میان `todo`، `in_progress` و `done` جابه‌جا می‌کند تا اگر دو نفر هم‌زمان یک کارت را جابه‌جا کنند، فقط یکی از دو تغییر اعمال شود.
- وظیفه‌های یک پروژه را با فیلتر بر اساس وضعیت، مسئول و تاریخ سررسید، همراه با Keyset Pagination و یک Index برای هر روش خواندن فهرست، برمی‌گرداند.
- هر تغییر را از طریق [Server-Sent Events](/http/server-sent-events) با تکیه بر [`@nestjs/event-emitter`](/application/events) به اعضای پروژه ارسال می‌کند.
- وظیفه‌هایی را که ظرف یک روز آینده سررسید دارند از طریق یک Job زمان‌بندی‌شده که تنها روی یک Instance با [`@nestjs/locks`](/reliability/locks) اجرا می‌شود، به مسئولانشان یادآوری می‌کند.
- با اجرای Testها روی PostgreSQL نشان می‌دهد که API در شرایط رقابت درست عمل می‌کند و Stream و یادآورها هم درست کار می‌کنند.

این آموزش از API بخش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که ورود کاربران را با Access Token و Refresh Token انجام می‌دهد، Requestها را با Zod اعتبارسنجی می‌کند و داده‌های خود را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/project-management-api#شروع-از-jwt-api) |
| `POST /projects`, `GET /projects`, `GET /projects/:projectId/members`, `POST /projects/:projectId/members` | [اشتراک‌گذاری پروژه‌ها با اعضای آن‌ها](/tutorials/project-management-api#اشتراکگذاری-پروژهها-با-اعضای-آنها) |
| `POST /projects/:projectId/tasks`, `GET /projects/:projectId/tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `POST /tasks/:id/status` | [افزودن وظیفه‌ها](/tutorials/project-management-api#افزودن-وظیفهها) |
| `GET /tasks/:taskId/comments`, `POST /tasks/:taskId/comments`, `PATCH /comments/:id` | [ثبت نظر روی وظیفه‌ها](/tutorials/project-management-api#ثبت-نظر-روی-وظیفهها) |
| `GET /projects/:projectId/events` | [Stream کردن تغییرات با Server-Sent Events](/tutorials/project-management-api#stream-کردن-تغییرات-با-server-sent-events) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-project-management-api](https://github.com/nestjs/example-project-management-api) قرار دارد.

#### شروع از JWT API

پروژه را ایجاد کنید و هر آنچه در این آموزش استفاده می‌شود نصب کنید. این‌ها پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/authorization`، `@nestjs/event-emitter`، `@nestjs/schedule` و `@nestjs/locks` هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new projects-api --minimal
$ cd projects-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/authorization @nestjs/event-emitter @nestjs/schedule @nestjs/locks @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را عیناً از [آموزش تکمیل‌شدهٔ JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/config.ts`، `src/main.ts`، `drizzle.config.ts` و `vitest.config.e2e.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

`src/notes/` و پوشهٔ `drizzle/` مربوط به آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از Schema اختصاصی خودش در بخش بعدی ساخته می‌شود. هر جا نام notes آمده است آن را به projects تغییر دهید: مقدار `realm` در `JwtAuth` و عنوان سند OpenAPI در `main.ts`. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

در پایان، مانند آموزش JWT، URL پایگاه‌داده و یک `JWT_SECRET` را به `.env` اضافه کنید و برای این برنامه یک پایگاه‌دادهٔ اختصاصی بسازید:

```bash
$ docker run -d --name projects-db -e POSTGRES_PASSWORD=projects -e POSTGRES_DB=projects -p 5432:5432 postgres:17
```

URL آن کنار Signing Secret در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:projects@localhost:5432/projects
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

افزودن عضو به یک پروژه بر اساس ایمیل انجام می‌شود، بنابراین به `UsersRepository` متدی اضافه می‌کنیم که کاربر را از روی نشانی ایمیلش پیدا می‌کند:

```typescript
@@filename(src/users/users.repository)
// ...
  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db.select(columns).from(users).where(eq(users.email, normalize(email)));
    return user ?? null;
  }
```

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول‌های کاربران و Refresh Tokenها همان نسخهٔ آموزش JWT هستند:

```typescript
@@filename(src/database/schema)
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  foreignKey,
  index,
  jsonb,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const ms = (name: string) => timestamp(name, { withTimezone: true, mode: 'date', precision: 3 });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['admin', 'member'] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    // "My projects" looks memberships up by user.
    index('project_members_user_id_idx').on(table.userId),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    status: text('status', { enum: ['todo', 'in_progress', 'done'] }).notNull().default('todo'),
    assigneeId: uuid('assignee_id'),
    dueAt: at('due_at'),
    remindedAt: at('reminded_at'),
    // To the millisecond, like a JavaScript Date, so a page cursor round-trips exactly.
    createdAt: ms('created_at').notNull().defaultNow(),
    updatedAt: ms('updated_at').notNull().defaultNow(),
  },
  (table) => [
    // The assignee is a member of the task's project, whatever the application does.
    foreignKey({
      name: 'tasks_assignee_is_member_fk',
      columns: [table.projectId, table.assigneeId],
      foreignColumns: [projectMembers.projectId, projectMembers.userId],
    }),
    // One index per way the list is read: all tasks, by status, by assignee.
    index('tasks_project_id_created_at_idx').on(table.projectId, table.createdAt, table.id),
    index('tasks_project_id_status_created_at_idx').on(table.projectId, table.status, table.createdAt, table.id),
    index('tasks_project_id_assignee_id_created_at_idx').on(
      table.projectId,
      table.assigneeId,
      table.createdAt,
      table.id,
    ),
    // The reminder job's scan: open tasks that haven't been reminded yet.
    index('tasks_due_at_unreminded_idx')
      .on(table.dueAt)
      .where(sql`${table.remindedAt} is null and ${table.status} <> 'done'`),
  ],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [index('comments_task_id_created_at_idx').on(table.taskId, table.createdAt)],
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

// What @nestjs/locks keeps, through DrizzleLockStore: one row per lock key.
export const locks = pgTable('locks', {
  key: text('key').primaryKey(),
  /** The holder's id; null once released. */
  owner: text('owner'),
  fencingToken: bigint('fencing_token', { mode: 'number' }).notNull(),
  /** On the database's clock: every instance agrees on it. */
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/** Fencing tokens for every key: a sequence never goes back, so they only grow. */
export const locksFencingTokenSeq = pgSequence('locks_fencing_token_seq');

export type Project = typeof projects.$inferSelect;
export type Membership = typeof projectMembers.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Comment = typeof comments.$inferSelect;
```

- **عضویت، ردیفی از `project_members` است** که با پروژه و کاربر کلیدگذاری شده و نقش کاربر در آن پروژه یعنی `admin` یا `member` را نگه می‌دارد. نقش‌ها به عضویت تعلق دارند، نه به کاربر، بنابراین Ada می‌تواند یک پروژه را مدیریت کند و عضو پروژهٔ دیگری باشد.
- **یک Foreign Key تضمین می‌کند که مسئول انجام وظیفه عضو پروژه باشد.** قید `tasks_assignee_is_member_fk` زوج `(project_id, assignee_id)` را به `project_members` ارجاع می‌دهد، بنابراین PostgreSQL واگذاری یک وظیفه به فردی خارج از پروژه را رد می‌کند، صرف‌نظر از اینکه کد چه کار می‌کند. وقتی `assignee_id` برابر null باشد، کلید بررسی نمی‌شود و وظیفه بدون مسئول است.
- **ستون `created_at` هر وظیفه با دقت میلی‌ثانیه ذخیره می‌شود.** Cursor صفحه‌بندی فهرست آن را در خود نگه می‌دارد و دقت `Date` در JavaScript میلی‌ثانیه است، در حالی که دقت پیش‌فرض PostgreSQL میکروثانیه است. اگر یک Cursor میکروثانیه‌ها را حذف کند، وظیفه‌های ساخته‌شده در همان میلی‌ثانیه را جا می‌اندازد؛ بخش [صفحه‌بندی فهرست](/tutorials/project-management-api#صفحهبندی-فهرست) آن را توضیح می‌دهد.
- **هر روش خواندن فهرست وظیفه‌ها یک Index دارد**: همهٔ وظیفه‌های یک پروژه، وظیفه‌های دارای یک وضعیت مشخص و وظیفه‌های یک مسئول، هر کدام به همان ترتیبی که فهرست آن‌ها را صفحه‌بندی می‌کند. Job یادآوری نیز یک Partial Index اختصاصی دارد که تنها شامل وظیفه‌هایی است که هنوز بازند و برایشان یادآوری ارسال نشده است، بنابراین صرف‌نظر از تعداد وظیفه‌های انجام‌شده کوچک باقی می‌ماند.
- **جدول `locks` و Sequence آن برای `@nestjs/locks` هستند** که Leaseهای خود را در پایگاه‌دادهٔ برنامه نگه می‌دارد. این‌ها جدول‌های بخش [نگهداری Lockها در پایگاه‌دادهٔ خودتان](/reliability/locks#keep-locks-in-your-database) هستند.

Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=projects
$ npx drizzle-kit migrate
```

#### اشتراک‌گذاری پروژه‌ها با اعضای آن‌ها

Moduleهای جدید این آموزش را همراه با Feature Moduleهای بخش‌های بعدی در Root Module ثبت کنید:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { DrizzleModule } from '@nestjs/drizzle';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LocksModule } from '@nestjs/locks';
import { createObserveModule } from '@nestjs/observe';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { ActivityModule } from './activity/activity.module.js';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { DrizzleLockStore } from './database/drizzle-lock.store.js';
import { HealthModule } from './health/health.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'projects-api',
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
          issuer: 'projects-api',
          audience: 'projects-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    // After AuthenticationModule: its guard reads the user that authentication sets.
    AuthorizationModule.forRoot(),
    // `task.*` and `comment.*` listeners need wildcards.
    EventEmitterModule.forRoot({ wildcard: true }),
    ScheduleModule.forRoot(),
    LocksModule.forRoot(),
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
    ProjectsModule,
    TasksModule,
    ActivityModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    DrizzleLockStore,
  ],
})
export class AppModule {}
```

- `AuthorizationModule` بلافاصله پس از `AuthenticationModule` می‌آید. هر دو یک Global Guard ثبت می‌کنند و Guard مربوط به Authorization به کاربری نیاز دارد که Authentication تنظیم می‌کند. این Guard **به‌طور پیش‌فرض دسترسی را رد می‌کند**: یک Route تنها در صورتی اجرا می‌شود که با `@Can()`، `@Can.Anyone()` یا `@Public()` اعلام کند چه کسی مجاز به فراخوانی آن است. Routeهای آموزش JWT زیر `/auth` و `/health` از قبل `@Public()` هستند.
- قابلیت Wildcard در `EventEmitterModule` برای Listenerهای Stream فعال است. `ScheduleModule` و `LocksModule`، Job یادآوری را اجرا می‌کنند و `DrizzleLockStore`، Lease این Job را در PostgreSQL نگه می‌دارد. این موارد در بخش‌های اختصاصی خود در ادامه بررسی می‌شوند.

مسیر `GET /me` برای هر کاربر واردشده است:

```typescript
@@filename(src/users/me.controller)
import { Can } from '@nestjs/authorization';
// ...

@Can.Anyone()
@Controller('me')
export class MeController {
  // ...
}
```

##### Policyها روی عضویت‌ها

اینکه چه کسی در یک پروژه چه کاری می‌تواند انجام دهد به عضویت کاربر در آن بستگی دارد، بنابراین Policy پروژه عضویت را به‌عنوان Record خود می‌گیرد:

```typescript
@@filename(src/projects/project.policy)
import { Policy } from '@nestjs/authorization';
import type { Membership } from '../database/schema.js';
import type { User } from '../users/user.js';

/** `membership` is the user's membership of the project, or `null` if they have none. */
@Policy()
export class ProjectPolicy {
  // Members see the project, its tasks and their comments.
  view(user: User, membership: Membership | null) {
    return membership?.userId === user.id;
  }

  // Admins add members.
  manage(user: User, membership: Membership | null) {
    return membership?.userId === user.id && membership.role === 'admin';
  }
}
```

Abilityها `User` را می‌گیرند نه `User | null`: هر Route این API به یک کاربر واردشده نیاز دارد. Serviceها آن‌ها را پس از بارگذاری عضویت فراخوانی می‌کنند، همان‌طور که فصل Authorization با [سفارش‌ها Record به Record](/security/authorization#check-orders-record-by-record) انجام می‌دهد. `MembershipsService` عضویت کاربر را برای هر Service فعال در یک پروژه بارگذاری و بررسی می‌کند:

```typescript
@@filename(src/projects/memberships.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { projectMembers, type Membership } from '../database/schema.js';
import type { User } from '../users/user.js';
import { ProjectPolicy } from './project.policy.js';

@Injectable()
export class MembershipsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly authorizationService: AuthorizationService,
  ) {}

  /** The user's membership of the project. A project they may not see is a 404, as if it didn't exist. */
  async access(user: User, projectId: string): Promise<Membership | null> {
    const [membership = null] = await this.db
      .select()
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, user.id)));
    await this.check(user, membership, 'Project not found');
    return membership;
  }

  /** Throws a 404 with `message` unless `membership` lets the user see its project. */
  async check(user: User, membership: Membership | null, message: string): Promise<void> {
    if (!(await this.authorizationService.can(ProjectPolicy, 'view', user, membership))) {
      throw new NotFoundException(message);
    }
  }
}
```

کاربری که عضو یک پروژه نیست برای آن پاسخ 404 می‌گیرد، دقیقاً همان پاسخی که برای پروژه‌ای ناموجود داده می‌شود؛ پاسخ 403 وجود آن را تأیید می‌کرد. `can()` در صورت رد شدن به‌جای پرتاب خطا به `false` Resolve می‌شود، بنابراین Service خودش 404 پرتاب می‌کند. اعضایی که مجاز به انجام کاری نیستند از `authorize()` پاسخ 403 می‌گیرند که [Authorization Module آن را به یک `ForbiddenException` تبدیل می‌کند](/security/authorization#tell-guests-from-forbidden-users-and-expose-permissions): آن‌ها می‌دانند پروژه وجود دارد و ورود مجدد کمکی نمی‌کند.

##### پروژه‌ها و اعضا

یک پروژه نام دارد و هر عضو با ایمیل، به‌عنوان Admin یا Member اضافه می‌شود:

```typescript
@@filename(src/projects/projects.schemas)
import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
});
export type CreateProjectDto = z.infer<typeof createProjectSchema>;

export const addMemberSchema = z.object({
  email: z.email(),
  role: z.enum(['admin', 'member']).default('member'),
});
export type AddMemberDto = z.infer<typeof addMemberSchema>;
```

Service پروژه‌ها را می‌سازد و اعضای آن‌ها را فهرست می‌کند، و پیش از افزودن عضو Policy پروژه را بررسی می‌کند:

```typescript
@@filename(src/projects/projects.service)
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { projectMembers, projects, users } from '../database/schema.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { MembershipsService } from './memberships.service.js';
import { ProjectPolicy } from './project.policy.js';
import type { AddMemberDto, CreateProjectDto } from './projects.schemas.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly memberships: MembershipsService,
    private readonly authorizationService: AuthorizationService,
    private readonly usersRepository: UsersRepository,
  ) {}

  /** Creates the project with its creator as its first admin, or neither. */
  create(user: User, dto: CreateProjectDto) {
    return this.db.transaction(async (tx) => {
      const [project] = await tx.insert(projects).values(dto).returning();
      await tx.insert(projectMembers).values({ projectId: project.id, userId: user.id, role: 'admin' });
      return { ...project, role: 'admin' as const };
    });
  }

  /** The projects the user is a member of, with their role in each. */
  findMine(user: User) {
    return this.db
      .select({ id: projects.id, name: projects.name, createdAt: projects.createdAt, role: projectMembers.role })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .where(eq(projectMembers.userId, user.id))
      .orderBy(asc(projects.name));
  }

  async members(user: User, projectId: string) {
    await this.memberships.access(user, projectId);
    return this.db
      .select({ userId: users.id, email: users.email, role: projectMembers.role })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, projectId))
      .orderBy(asc(users.email));
  }

  async addMember(user: User, projectId: string, { email, role }: AddMemberDto) {
    const membership = await this.memberships.access(user, projectId);
    await this.authorizationService.authorize(ProjectPolicy, 'manage', user, membership);
    const member = await this.usersRepository.findByEmail(email);
    if (!member) {
      throw new NotFoundException('No user with this email');
    }
    const [added] = await this.db
      .insert(projectMembers)
      .values({ projectId, userId: member.id, role })
      .onConflictDoNothing()
      .returning();
    if (!added) {
      throw new ConflictException('Already a member');
    }
    return { userId: member.id, email: member.email, role: added.role };
  }
}
```

- **یک پروژه و نخستین Admin آن در یک Transaction واحد ساخته می‌شوند.** پروژه‌ای بدون عضو برای هیچ‌کس قابل‌مشاهده نبود و هیچ‌کس هرگز نمی‌توانست عضوی به آن اضافه کند.
- **`addMember()` مجوز `manage` را بر اساس عضویت خود فراخوانی‌کننده بررسی می‌کند**: آن را با `access()` بارگذاری می‌کند که به غیرعضوها نیز 404 پاسخ می‌دهد، سپس از Policy می‌پرسد آیا آن عضویت متعلق به یک Admin است یا نه.
- **دو بار افزودن یک فرد پاسخ 409 می‌گیرد**، به لطف `onConflictDoNothing()` روی Primary Key عضویت: اگر دو Admin هم‌زمان یک کاربر را اضافه کنند، یکی او را اضافه می‌کند و دیگری متوجه می‌شود که از قبل عضو است. تغییر نقش در این آموزش نیامده است، زیرا مستلزم رعایت قاعدهٔ دیگری است: هر پروژه باید همیشه حداقل یک Admin داشته باشد.

هر Route مجوزها را در Service بررسی می‌کند، بنابراین Controller، `@Can.Anyone()` را اعلام می‌کند. بدون آن، Authorization Guard همهٔ آن‌ها را رد می‌کرد:

```typescript
@@filename(src/projects/projects.controller)
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { addMemberSchema, createProjectSchema, type AddMemberDto, type CreateProjectDto } from './projects.schemas.js';
import { ProjectsService } from './projects.service.js';

const projectId = { schema: z.uuid() };

// Every route checks the caller's membership in the service.
@Can.Anyone()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(@CurrentUser() user: User, @Body({ schema: createProjectSchema }) dto: CreateProjectDto) {
    return this.projectsService.create(user, dto);
  }

  @Get()
  findMine(@CurrentUser() user: User) {
    return this.projectsService.findMine(user);
  }

  @Get(':projectId/members')
  members(@CurrentUser() user: User, @Param('projectId', projectId) id: string) {
    return this.projectsService.members(user, id);
  }

  @Post(':projectId/members')
  addMember(
    @CurrentUser() user: User,
    @Param('projectId', projectId) id: string,
    @Body({ schema: addMemberSchema }) dto: AddMemberDto,
  ) {
    return this.projectsService.addMember(user, id, dto);
  }
}
```

Projects Module وظیفهٔ ثبت Controller، Serviceها و Policy را دارد و Service عضویت‌ها را برای سایر Moduleها Export می‌کند:

```typescript
@@filename(src/projects/projects.module)
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { MembershipsService } from './memberships.service.js';
import { ProjectPolicy } from './project.policy.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [UsersModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, MembershipsService, ProjectPolicy],
  exports: [MembershipsService],
})
export class ProjectsModule {}
```

`ProjectsModule`، `MembershipsService` را برای وظیفه‌ها، نظرها و Stream Export می‌کند.

#### افزودن وظیفه‌ها

Schemaهای Request:

```typescript
@@filename(src/tasks/tasks.schemas)
import { z } from 'zod';

const title = z.string().trim().min(1).max(200);
const description = z.string().max(10_000);
const status = z.enum(['todo', 'in_progress', 'done']);
// An instant with its offset, such as 2026-12-01T17:00:00Z.
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const createTaskSchema = z.object({
  title,
  description: description.default(''),
  assigneeId: z.uuid().optional(),
  dueAt: instant.optional(),
});
export type CreateTaskDto = z.infer<typeof createTaskSchema>;

// `null` unassigns a task or clears its due date. Strict: a `status` here is a 400, not ignored.
export const updateTaskSchema = z
  .strictObject({ title, description, assigneeId: z.uuid().nullable(), dueAt: instant.nullable() })
  .partial();
export type UpdateTaskDto = z.infer<typeof updateTaskSchema>;

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(5_000),
});
export type CommentDto = z.infer<typeof commentSchema>;

// The client says which status it moves the task from: the status it showed the user.
export const moveTaskSchema = z
  .object({ from: status, to: status })
  .refine(({ from, to }) => from !== to, { message: 'from and to must differ', path: ['to'] });
export type MoveTaskDto = z.infer<typeof moveTaskSchema>;

export interface TaskCursor {
  createdAt: string;
  id: string;
}

const cursorSchema = z.tuple([z.iso.datetime(), z.uuid()]);

/** The position after the last task of a page, opaque to the client. */
export const encodeCursor = ({ createdAt, id }: { createdAt: Date; id: string }) =>
  Buffer.from(JSON.stringify([createdAt.toISOString(), id])).toString('base64url');

const cursor = z.string().max(200).transform((value, ctx): TaskCursor => {
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(value, 'base64url').toString());
  } catch {}
  const parsed = cursorSchema.safeParse(decoded);
  if (!parsed.success) {
    ctx.addIssue({ code: 'custom', message: 'Invalid cursor' });
    return z.NEVER;
  }
  const [createdAt, id] = parsed.data;
  return { createdAt, id };
});

export const listTasksQuerySchema = z.object({
  status: status.optional(),
  assigneeId: z.uuid().optional(),
  dueBefore: instant.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  after: cursor.optional(),
});
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
```

- **`assigneeId` و `dueAt` در به‌روزرسانی مقدار `null` می‌پذیرند** که مسئول وظیفه یا تاریخ سررسید آن را پاک می‌کند. سایر Fieldها Nullable نیستند: عنوان `null` پاسخ 400 می‌گیرد.
- **Schema به‌روزرسانی سخت‌گیرانه است.** `z.strictObject()` کلیدهای ناشناس را رد می‌کند، بنابراین یک `PATCH` همراه با `status` به‌جای پاسخ 200 که بدون خطا آن را نادیده بگیرد، پاسخ 400 همراه با نام کلید می‌دهد. تغییرات وضعیت Endpoint اختصاصی خود را دارند.
- **لحظه‌های زمانی Offset خود را همراه دارند.** `z.iso.datetime()` با گزینهٔ `offset` مقادیر `2026-12-01T17:00:00+01:00` و `2026-12-01T16:00:00Z` را می‌پذیرد و تاریخ بدون ساعت را که منطقهٔ زمانی آن حدسی خواهد بود رد می‌کند.
- **ساختار داخلی Cursor از دید Client پنهان است**. Cursor رشته‌ای با کدگذاری base64url است و مانند هر ورودی دیگری اعتبارسنجی می‌شود. اگر با Decode کردن آن یک Timestamp و یک شناسه به دست نیاید، API پاسخ 400 می‌دهد.

##### چه کسی می‌تواند یک وظیفه را تغییر دهد

هر عضوی می‌تواند وظیفه و نظر اضافه کند. فقط مسئول وظیفه و Adminهای پروژه می‌توانند آن وظیفه را تغییر دهند. بررسی این مجوز هم به وظیفه و هم به عضویت کاربر در پروژه بستگی دارد، بنابراین Ability هر دو را می‌گیرد:

```typescript
@@filename(src/tasks/task.policy)
import { Policy } from '@nestjs/authorization';
import type { Membership, Task } from '../database/schema.js';
import type { User } from '../users/user.js';

@Policy()
export class TaskPolicy {
  // The assignee or a project admin changes a task. `membership` is the user's, in the task's project.
  update(user: User, task: Task, membership: Membership | null) {
    if (membership?.userId !== user.id || membership.projectId !== task.projectId) {
      return false;
    }
    return membership.role === 'admin' || task.assigneeId === user.id;
  }
}
```

Service هر وظیفه را همراه با عضویت کاربر در پروژهٔ آن در یک Query واحد بارگذاری می‌کند و Policyها را بر اساس آنچه بارگذاری کرده بررسی می‌کند:

```typescript
@@filename(src/tasks/tasks.service)
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DatabaseError } from 'pg';
import type { ProjectActivity } from '../activity/project-activity.js';
import { projectMembers, tasks, type Task } from '../database/schema.js';
import { MembershipsService } from '../projects/memberships.service.js';
import type { User } from '../users/user.js';
import { TaskPolicy } from './task.policy.js';
import {
  encodeCursor,
  type CreateTaskDto,
  type ListTasksQuery,
  type MoveTaskDto,
  type UpdateTaskDto,
} from './tasks.schemas.js';

@Injectable()
export class TasksService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly memberships: MembershipsService,
    private readonly authorizationService: AuthorizationService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** Any member adds a task to the project. */
  async create(user: User, projectId: string, dto: CreateTaskDto): Promise<Task> {
    await this.memberships.access(user, projectId);
    const [task] = await this.db
      .insert(tasks)
      .values({ ...dto, projectId })
      .returning()
      .catch(assigneeNotMember);
    this.emit({ type: 'task.created', projectId, data: task });
    return task;
  }

  /** A page of the project's tasks, newest first. */
  async list(user: User, projectId: string, { status, assigneeId, dueBefore, limit, after }: ListTasksQuery) {
    await this.memberships.access(user, projectId);
    const rows = await this.db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.projectId, projectId),
          status ? eq(tasks.status, status) : undefined,
          assigneeId ? eq(tasks.assigneeId, assigneeId) : undefined,
          dueBefore ? lt(tasks.dueAt, dueBefore) : undefined,
          // Keyset pagination: the tasks after the cursor's, in the index's order.
          after
            ? sql`(${tasks.createdAt}, ${tasks.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(tasks.createdAt), desc(tasks.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? encodeCursor(items[items.length - 1]) : null };
  }

  async findOne(user: User, id: string): Promise<Task> {
    return (await this.load(user, id)).task;
  }

  /** The assignee or an admin changes the task's fields. */
  async update(user: User, id: string, dto: UpdateTaskDto): Promise<Task> {
    const { task, membership } = await this.load(user, id);
    await this.authorizationService.authorize(TaskPolicy, 'update', user, task, membership);
    const [updated] = await this.db
      .update(tasks)
      // A new due date gets a new reminder.
      .set({ ...dto, remindedAt: dto.dueAt === undefined ? undefined : null, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning()
      .catch(assigneeNotMember);
    if (!updated) {
      throw new NotFoundException('Task not found');
    }
    this.emit({ type: 'task.updated', projectId: updated.projectId, data: updated });
    return updated;
  }

  /** Moves the task from the status the client saw to another, or answers 409 if it has moved since. */
  async move(user: User, id: string, { from, to }: MoveTaskDto): Promise<Task> {
    const { task, membership } = await this.load(user, id);
    await this.authorizationService.authorize(TaskPolicy, 'update', user, task, membership);
    // Conditional: of two moves from the same status, one wins.
    const [moved] = await this.db
      .update(tasks)
      .set({ status: to, updatedAt: new Date() })
      .where(and(eq(tasks.id, id), eq(tasks.status, from)))
      .returning();
    if (!moved) {
      throw new ConflictException(`Task is no longer ${from}`);
    }
    this.emit({ type: 'task.updated', projectId: moved.projectId, data: moved });
    return moved;
  }

  /** The task with the user's membership of its project, in one query. */
  async load(user: User, id: string) {
    const [row] = await this.db
      .select({ task: tasks, membership: projectMembers })
      .from(tasks)
      .leftJoin(projectMembers, and(eq(projectMembers.projectId, tasks.projectId), eq(projectMembers.userId, user.id)))
      .where(eq(tasks.id, id));
    if (!row) {
      throw new NotFoundException('Task not found');
    }
    // A task in a project the user isn't in is as missing as one that doesn't exist.
    await this.memberships.check(user, row.membership, 'Task not found');
    return row;
  }

  private emit(activity: ProjectActivity) {
    this.eventEmitter.emit(activity.type, activity);
  }
}

/** The assignee foreign key's violation as a 400, rather than a 500. */
function assigneeNotMember(error: unknown): never {
  const cause = error instanceof Error ? error.cause : undefined;
  if (cause instanceof DatabaseError && cause.constraint === 'tasks_assignee_is_member_fk') {
    throw new BadRequestException('The assignee is not a member of this project');
  }
  throw error;
}
```

- **`load()` یک Query واحد است**: وظیفه‌ای که با ردیف فراخوانی‌کننده در `project_members` به‌صورت Left Join ترکیب شده است. هم برای وظیفه‌ای که وجود ندارد و هم برای وظیفه‌ای در پروژه‌ای که کاربر عضوش نیست، پاسخ 404 برمی‌گردد.
- **Emitter پس از اتمام عملیات نوشتن فراخوانی می‌شود** تا هیچ چیز تغییری را که پایگاه‌داده رد کرده اعلام نکند. Stream شنونده در [بخش اختصاصی خودش](/tutorials/project-management-api#stream-changes-with-server-sent-events) می‌آید.
- **واگذاری وظیفه به فردی خارج از پروژه باعث می‌شود API پاسخ 400 بدهد.** Foreign Key نوشتن را رد می‌کند و `assigneeNotMember()` نقض همان یک قید را به یک `BadRequestException` تبدیل می‌کند. Drizzle خطای Driver را Wrap می‌کند، بنابراین نام قید روی `cause` آن قرار دارد. هر خطای دیگر پایگاه‌داده همچنان همان‌طور که باید با 500 به Client می‌رسد.
- **تاریخ سررسید جدید، `reminded_at` را پاک می‌کند** تا تاریخ جدید نیز به مسئول یادآوری شود.

##### جابه‌جایی وظیفه بدون از دست دادن تغییر

دو نفر به یک بورد واحد نگاه می‌کنند. Bob وظیفه‌ای را از `todo` به `in_progress` می‌کشد و در همان لحظه، Ada آن را از `todo` به `done` می‌کشد. اگر دستور `UPDATE` تنها وضعیت را تنظیم کند، هر دو Request موفق می‌شوند، آخرین تغییر باقی می‌ماند و یکی از دو نفر بی‌آنکه بداند، وضعیت نادرست را روی بورد می‌بیند.

بنابراین Client مشخص می‌کند وظیفه را **از** کدام وضعیت جابه‌جا می‌کند: همان وضعیتی که به کاربر نشان داده است. `move()` آن را شرط `UPDATE` خود قرار می‌دهد و وقتی وظیفه در این میان از آن وضعیت خارج شده باشد، دستور چیزی را تغییر نمی‌دهد و Client پاسخ 409 می‌گیرد که به آن می‌گوید وظیفه را دوباره بارگذاری کند و تصمیم را دوباره به کاربر بسپارد. وضعیت در همان دستور به‌روزرسانی بررسی می‌شود، نه هنگام خواندن داده‌ها در مرحلهٔ قبلی برای بررسی Policy: PostgreSQL ردیف را برای به‌روزرسانی Lock می‌کند، بنابراین از میان ده جابه‌جایی هم‌زمان از `todo`، دقیقاً یکی وظیفه را همچنان در `todo` پیدا می‌کند. [Test](/tutorials/project-management-api#test-it) پایان این آموزش همین ده مورد را اجرا می‌کند.

##### صفحه‌بندی فهرست

`list()` یک صفحه از وظیفه‌های یک پروژه را، از جدیدترین به قدیمی‌ترین، با هر یک از فیلترها می‌خواند. این متد به‌جای Offset با **Cursor** صفحه‌بندی می‌کند. با `offset=20`، وظیفه‌ای که هنگام خواندن صفحهٔ اول ساخته شود هر وظیفه را یکی پایین می‌برد، بنابراین صفحهٔ دوم یکی را تکرار می‌کند؛ همچنین PostgreSQL باید هر ردیف پیش از Offset را بخواند و دور بریزد، پس صفحات عمیق‌تر کندتر می‌شوند. در عوض Cursor آخرین وظیفهٔ صفحه را با `created_at` و شناسهٔ آن مشخص می‌کند و صفحهٔ بعدی شامل وظیفه‌هایی است که در ترتیب مرتب‌سازی پس از آن قرار می‌گیرند:

```sql
(created_at, id) < ($1, $2)  -- ORDER BY created_at DESC, id DESC
```

شناسه در Cursor قرار دارد زیرا `created_at` به‌تنهایی یکتا نیست: وظیفه‌های درج‌شده با یک دستور واحد مقدار یکسانی دارند. همچنین `created_at` در Cursor باید دقیقاً همان مقدار ذخیره‌شده باشد، به همین دلیل ستون با دقت میلی‌ثانیه ذخیره می‌شود. با دقت پیش‌فرض PostgreSQL، وظیفه‌ای که در `21:54:53.387412` ساخته شده Cursor `21:54:53.387` می‌گرفت و وظیفه‌های آن میلی‌ثانیه که پس از آن مرتب می‌شدند هرگز در هیچ صفحه‌ای ظاهر نمی‌شدند.

بندهای `WHERE` و `ORDER BY` این Query با یک Index تطابق دارند، بنابراین PostgreSQL صرف‌نظر از عمق صفحه، با قرار گرفتن Cursor در شرط Index، تنها یک صفحه از مدخل‌های Index را می‌خواند. با 100,000 وظیفه در 50 پروژه، `EXPLAIN` نشان می‌دهد هر فهرست Index اختصاصی خود را به‌صورت معکوس می‌خواند: `tasks_project_id_status_created_at_idx` برای ستون `todo` در بورد، `tasks_project_id_assignee_id_created_at_idx` برای وظیفه‌های یک مسئول، و `tasks_project_id_created_at_idx` برای صفحهٔ بعدی کل فهرست. اسکن Job یادآوری از `tasks_due_at_unreminded_idx` استفاده می‌کند.

`dueBefore` به‌جای اینکه Index اختصاصی خودش را داشته باشد، ردیف‌های برگردانده‌شده توسط هر Index را فیلتر می‌کند: این فیلتر فهرست را محدود می‌کند، اما فهرستی که بر اساس تاریخ سررسید مرتب شود به Cursor روی ستونی نیاز دارد که می‌تواند null باشد. فهرستی که بر اساس تاریخ سررسید صفحه‌بندی شود از همان تکنیک با `(due_at, id)` و یک Index منطبق استفاده می‌کند.

```typescript
@@filename(src/tasks/tasks.controller)
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import type { User } from '../users/user.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  moveTaskSchema,
  updateTaskSchema,
  type CreateTaskDto,
  type ListTasksQuery,
  type MoveTaskDto,
  type UpdateTaskDto,
} from './tasks.schemas.js';
import { TasksService } from './tasks.service.js';

const uuid = { schema: z.uuid() };

// Every route checks the caller's permissions in the service, against the task.
@Can.Anyone()
@Controller()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post('projects/:projectId/tasks')
  create(
    @CurrentUser() user: User,
    @Param('projectId', uuid) projectId: string,
    @Body({ schema: createTaskSchema }) dto: CreateTaskDto,
  ) {
    return this.tasksService.create(user, projectId, dto);
  }

  @Get('projects/:projectId/tasks')
  list(
    @CurrentUser() user: User,
    @Param('projectId', uuid) projectId: string,
    @Query({ schema: listTasksQuerySchema }) query: ListTasksQuery,
  ) {
    return this.tasksService.list(user, projectId, query);
  }

  @Get('tasks/:id')
  findOne(@CurrentUser() user: User, @Param('id', uuid) id: string) {
    return this.tasksService.findOne(user, id);
  }

  @Patch('tasks/:id')
  update(@CurrentUser() user: User, @Param('id', uuid) id: string, @Body({ schema: updateTaskSchema }) dto: UpdateTaskDto) {
    return this.tasksService.update(user, id, dto);
  }

  @Post('tasks/:id/status')
  @HttpCode(200)
  move(@CurrentUser() user: User, @Param('id', uuid) id: string, @Body({ schema: moveTaskSchema }) dto: MoveTaskDto) {
    return this.tasksService.move(user, id, dto);
  }
}
```

مسیر `POST /tasks/:id/status` یک وظیفهٔ موجود را تغییر می‌دهد، بنابراین به‌جای 201 پاسخ 200 می‌دهد.

#### ثبت نظر روی وظیفه‌ها

یک نظر را تنها نویسندهٔ آن ویرایش می‌کند. خود Record برای این کار کافی است، بنابراین Ability تنها نظر را می‌گیرد:

```typescript
@@filename(src/tasks/comment.policy)
import { Policy } from '@nestjs/authorization';
import type { Comment } from '../database/schema.js';
import type { User } from '../users/user.js';

@Policy()
export class CommentPolicy {
  // Only its author edits a comment: an admin can't edit someone else's either.
  edit(user: User, comment: Comment) {
    return comment.authorId === user.id;
  }
}
```

Schema بدنهٔ آن یعنی `commentSchema` در `tasks.schemas.ts` در بالا قرار دارد. Service:

```typescript
@@filename(src/tasks/comments.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { ProjectActivity } from '../activity/project-activity.js';
import { comments, projectMembers, tasks, type Comment } from '../database/schema.js';
import { MembershipsService } from '../projects/memberships.service.js';
import type { User } from '../users/user.js';
import { CommentPolicy } from './comment.policy.js';
import type { CommentDto } from './tasks.schemas.js';
import { TasksService } from './tasks.service.js';

@Injectable()
export class CommentsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly tasksService: TasksService,
    private readonly memberships: MembershipsService,
    private readonly authorizationService: AuthorizationService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** The task's comments, oldest first, for members of its project. */
  async list(user: User, taskId: string): Promise<Comment[]> {
    await this.tasksService.load(user, taskId);
    return this.db.select().from(comments).where(eq(comments.taskId, taskId)).orderBy(asc(comments.createdAt)).limit(200);
  }

  /** Any member comments on a task. */
  async create(user: User, taskId: string, { body }: CommentDto): Promise<Comment> {
    const { task } = await this.tasksService.load(user, taskId);
    const [comment] = await this.db.insert(comments).values({ taskId, authorId: user.id, body }).returning();
    this.emit({ type: 'comment.created', projectId: task.projectId, data: comment });
    return comment;
  }

  /** Only the author edits a comment. */
  async update(user: User, id: string, { body }: CommentDto): Promise<Comment> {
    const [row] = await this.db
      .select({ comment: comments, projectId: tasks.projectId, membership: projectMembers })
      .from(comments)
      .innerJoin(tasks, eq(tasks.id, comments.taskId))
      .leftJoin(projectMembers, and(eq(projectMembers.projectId, tasks.projectId), eq(projectMembers.userId, user.id)))
      .where(eq(comments.id, id));
    if (!row) {
      throw new NotFoundException('Comment not found');
    }
    await this.memberships.check(user, row.membership, 'Comment not found');
    await this.authorizationService.authorize(CommentPolicy, 'edit', user, row.comment);
    const [updated] = await this.db
      .update(comments)
      .set({ body, updatedAt: new Date() })
      .where(and(eq(comments.id, id), eq(comments.authorId, user.id)))
      .returning();
    if (!updated) {
      throw new NotFoundException('Comment not found');
    }
    this.emit({ type: 'comment.updated', projectId: row.projectId, data: updated });
    return updated;
  }

  private emit(activity: ProjectActivity) {
    this.eventEmitter.emit(activity.type, activity);
  }
}
```

ترتیب بررسی‌ها در `update()` مقدار Status Code را تعیین می‌کند: فردی که عضو پروژه نیست، در اینجا هم مانند درخواست سایر Recordهای پروژه پاسخ 404 می‌گیرد و عضوی که نویسنده نباشد پاسخ 403. نویسنده در بند `WHERE` دستور `UPDATE` نیز قرار دارد تا دستور نتواند نظر فرد دیگری را تغییر دهد، صرف‌نظر از آنچه پیش از آن رخ داده است.

```typescript
@@filename(src/tasks/comments.controller)
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { commentSchema, type CommentDto } from './tasks.schemas.js';
import { CommentsService } from './comments.service.js';

const uuid = { schema: z.uuid() };

@Can.Anyone()
@Controller()
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get('tasks/:taskId/comments')
  list(@CurrentUser() user: User, @Param('taskId', uuid) taskId: string) {
    return this.commentsService.list(user, taskId);
  }

  @Post('tasks/:taskId/comments')
  create(@CurrentUser() user: User, @Param('taskId', uuid) taskId: string, @Body({ schema: commentSchema }) dto: CommentDto) {
    return this.commentsService.create(user, taskId, dto);
  }

  @Patch('comments/:id')
  update(@CurrentUser() user: User, @Param('id', uuid) id: string, @Body({ schema: commentSchema }) dto: CommentDto) {
    return this.commentsService.update(user, id, dto);
  }
}
```

`TasksModule` وظیفه‌ها، نظرها، Policyهای آن‌ها و Job یادآوری یکی از بخش‌های بعدی را ثبت می‌کند:

```typescript
@@filename(src/tasks/tasks.module)
import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { CommentPolicy } from './comment.policy.js';
import { CommentsController } from './comments.controller.js';
import { CommentsService } from './comments.service.js';
import { RemindersJob } from './reminders.job.js';
import { TaskPolicy } from './task.policy.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [TasksController, CommentsController],
  providers: [TasksService, CommentsService, TaskPolicy, CommentPolicy, RemindersJob],
})
export class TasksModule {}
```

#### Stream کردن تغییرات با Server-Sent Events

بوردی که خودش را به‌روزرسانی نکند، تغییرات را تنها با بارگذاری مجدد صفحه نشان می‌دهد. [Server-Sent Events](/http/server-sent-events) آن‌ها را ارسال می‌کنند: مرورگر یک HTTP Response را باز نگه می‌دارد و Server برای هر تغییر یک Event در آن می‌نویسد. Serviceها از قبل برای هر تغییر از طریق `EventEmitter2` یک Event Emit می‌کنند؛ Stream به آن‌ها گوش می‌دهد.

یک Event می‌گوید چه چیزی در کدام پروژه تغییر کرده و Record را همان‌گونه که پایگاه‌داده برگردانده همراه دارد:

```typescript
@@filename(src/activity/project-activity)
import type { Comment, Task } from '../database/schema.js';

/** Something that changed in a project, emitted after the change was written. */
export type ProjectActivity =
  | { type: 'task.created' | 'task.updated'; projectId: string; data: Task }
  | { type: 'comment.created' | 'comment.updated'; projectId: string; data: Comment };
```

Activity Service به آن Eventها گوش می‌دهد و به Stream هر پروژه تنها Eventهای خودش را می‌دهد:

```typescript
@@filename(src/activity/activity.service)
import { Injectable, type MessageEvent } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { filter, interval, map, merge, of, Subject, type Observable } from 'rxjs';
import type { ProjectActivity } from './project-activity.js';

@Injectable()
export class ActivityService {
  // One listener for the whole application; each stream filters it.
  private readonly activity$ = new Subject<ProjectActivity>();

  @OnEvent('task.*')
  onTask(activity: ProjectActivity) {
    this.activity$.next(activity);
  }

  @OnEvent('comment.*')
  onComment(activity: ProjectActivity) {
    this.activity$.next(activity);
  }

  /** The project's activity as server-sent events. */
  stream(projectId: string): Observable<MessageEvent> {
    return merge(
      // Tells the client the stream is open: changes from here on reach it.
      of({ comment: 'connected' }),
      this.activity$.pipe(
        filter((activity) => activity.projectId === projectId),
        map(({ type, data }) => ({ type, data })),
      ),
      // Proxies close connections that stay silent; a comment every 20 seconds keeps it open.
      interval(20_000).pipe(map(() => ({ comment: 'keep-alive' }))),
    );
  }
}
```

- **برای کل برنامه تنها یک Listener وجود دارد.** `@OnEvent()` متد‌های `onTask()` و `onComment()` را یک بار هنگام راه‌اندازی ثبت می‌کند و آن‌ها هر Event را به یک `Subject` می‌فرستند؛ هر Stream باز در آن Subscribe می‌شود و تنها Eventهای پروژهٔ خودش را نگه می‌دارد. در عوض، افزودن یک Listener به Emitter به ازای هر اتصال، با باز شدن یازدهمین تب مرورگر از `maxListeners` (به‌طور پیش‌فرض ده) عبور می‌کرد و EventEmitter2 دربارهٔ نشت حافظه هشدار می‌داد.
- **`type` به نام Event تبدیل می‌شود**، بنابراین مرورگر با `addEventListener('task.updated', ...)` گوش می‌دهد و `data` به‌صورت JSON ارسال می‌شود (بخش [کاربرد](/http/server-sent-events#usage) را ببینید).
- **نخستین پیام یک Comment یعنی `: connected` است.** این پیام به Client و به Test پایان آموزش می‌گوید که Stream Subscribe شده است: تغییرات از آن لحظه به بعد به آن می‌رسند. Commentها توسط `EventSource` نادیده گرفته می‌شوند.
- **ارسال یک Comment هر 20 ثانیه اتصال را باز نگه می‌دارد**، حتی اگر Proxy در صورت دریافت نکردن داده، Response را ببندد. وقتی Client اتصال را قطع کند، Nest از `Observable` Unsubscribe می‌کند که هم ارسال دوره‌ای Commentها را متوقف می‌کند و هم اشتراک در `Subject` را لغو می‌کند ([قطع اتصال Client](/http/server-sent-events#قطع-اتصال-client)).

Stream تنها برای اعضای پروژه است. جای سرراست برای این بررسی مانند سایر Controllerها درون Handler است، اما یک Route با `@Sse()` به‌محض فراخوانی Handler، Headerهای خود را ارسال می‌کند: وقتی یک Async Handler پس از آن یک `NotFoundException` پرتاب کند، Client پاسخ `200` و یک Stream می‌گیرد که تنها Event آن `event: error` با `data: Project not found` است. یک Guard پیش از آن اجرا می‌شود، بنابراین Exception آن یک 404 واقعی است:

```typescript
@@filename(src/activity/project-member.guard)
import { Injectable, NotFoundException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { z } from 'zod';
import { MembershipsService } from '../projects/memberships.service.js';
import type { User } from '../users/user.js';

/**
 * Checks that the user is a member of the route's project before the handler runs.
 * An `@Sse()` route sends its headers before an async handler settles, so a 404
 * thrown there would reach the client as an `error` event on a 200 stream.
 */
@Injectable()
export class ProjectMemberGuard implements CanActivate {
  constructor(private readonly memberships: MembershipsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user, params } = context.switchToHttp().getRequest<{ user: User; params: { projectId: string } }>();
    // Guards run before pipes, so the id isn't validated yet.
    if (!z.uuid().safeParse(params.projectId).success) {
      throw new NotFoundException('Project not found');
    }
    await this.memberships.access(user, params.projectId);
    return true;
  }
}
```

Controller این Guard را پیش از Stream قرار می‌دهد:

```typescript
@@filename(src/activity/activity.controller)
import { Controller, Param, Sse, UseGuards, type MessageEvent } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import type { Observable } from 'rxjs';
import { ActivityService } from './activity.service.js';
import { ProjectMemberGuard } from './project-member.guard.js';

@Can.Anyone()
@UseGuards(ProjectMemberGuard)
@Controller('projects/:projectId/events')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  // Only members get here: ProjectMemberGuard checked the project before the stream started.
  @Sse()
  stream(@Param('projectId') projectId: string): Observable<MessageEvent> {
    return this.activityService.stream(projectId);
  }
}
```

Activity Module وظیفهٔ ثبت Controller و Service را دارد و Projects Module را Import می‌کند تا Guard بتواند عضویت کاربر را بررسی کند:

```typescript
@@filename(src/activity/activity.module)
import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { ActivityController } from './activity.controller.js';
import { ActivityService } from './activity.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [ActivityController],
  providers: [ActivityService],
})
export class ActivityModule {}
```

`ProjectMemberGuard` پس از Global Guardها اجرا می‌شود، بنابراین کاربر تا آن زمان وارد شده است. این Guard از `MembershipsService.access()` استفادهٔ مجدد می‌کند تا Stream و بقیهٔ API پاسخ یکسانی به غیرعضوها بدهند. خود Handler تنها `Observable` را برمی‌گرداند.

> info **نکته** `EventSource` مرورگر نمی‌تواند Header `Authorization` ارسال کند و این API Access Tokenهای خود را از آن Header می‌گیرد. در مرورگر، Stream را با `fetch()` بخوانید که Header را می‌فرستد و بدنه را به‌صورت Stream برمی‌گرداند (همان‌طور که Test پایان آموزش انجام می‌دهد)، یا از کتابخانه‌ای استفاده کنید که آن را Wrap می‌کند.

#### یادآوری به مسئولان پیش از سررسید وظیفه‌ها

یک بار در دقیقه، یک Job به مسئول هر وظیفهٔ باز که ظرف یک روز آینده سررسید دارد یادآوری می‌کند. [`@nestjs/schedule`](/application/task-scheduling) آن را اجرا می‌کند و با بیش از یک Instance از API، روی هر Instance اجرا می‌شود: [`@OnOneInstance()`](/application/task-scheduling#running-on-several-instances) از `@nestjs/locks` آن را روی یک Instance نگه می‌دارد. Instanceها از طریق یک Lock Store مشترک توافق می‌کنند کدام یک Job را اجرا کند، و این پکیج قرارداد Store را تعریف می‌کند و پیاده‌سازی Store را به برنامه می‌سپارد. `DrizzleLockStore` نسخهٔ Drizzle را از بخش [نگهداری Lockها در پایگاه‌دادهٔ خودتان](/reliability/locks#keep-locks-in-your-database) بردارید و با نام `src/database/drizzle-lock.store.ts` ذخیره کنید. این Store روی جدول `locks` و Sequence موجود در Schema بالا کار می‌کند. یک تغییر بدهید: برنامهٔ آن فصل یک Type `Database` اختصاصی از `./drizzle.js` دارد، بنابراین به‌جای آن `NodePgDatabase` را از `drizzle-orm/node-postgres` Import کنید و Type مربوط به Parameter `db` در Constructor را با آن مشخص کنید.

هر یک از متد‌های Store یک دستور شرطی است، بنابراین از میان هر تعداد Instance رقیب برای یک Lock، دقیقاً یکی آن را می‌گیرد؛ آن فصل هر یک را توضیح می‌دهد. Store خودش را در Constructor ثبت می‌کند و `AppModule` آن را به‌عنوان یک Provider فهرست می‌کند. هنگام راه‌اندازی، Locks Module نام Store مورد استفادهٔ خود را Log می‌کند:

```bash
LOG [LocksModule] LocksStorage: DrizzleLockStore
```

Job:

```typescript
@@filename(src/tasks/reminders.job)
import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { OnOneInstance } from '@nestjs/locks';
import { Cron, CronExpression } from '@nestjs/schedule';
import { and, eq, isNull, lte, ne, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { tasks, users } from '../database/schema.js';

@Injectable()
export class RemindersJob {
  private readonly logger = new Logger(RemindersJob.name);

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Reminds assignees of open tasks due within a day, once per task. Returns how many it sent. */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'task-reminders' })
  @OnOneInstance({ key: 'tasks:due-reminders' })
  async sendReminders(): Promise<number> {
    // Claims the tasks in the statement that finds them: of two runs at once, each task goes to one.
    const due = await this.db
      .update(tasks)
      .set({ remindedAt: new Date() })
      .from(users)
      .where(
        and(
          eq(users.id, tasks.assigneeId),
          isNull(tasks.remindedAt),
          ne(tasks.status, 'done'),
          lte(tasks.dueAt, sql`now() + interval '1 day'`),
        ),
      )
      .returning({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, email: users.email });
    for (const task of due) {
      // Send the email here, for example with @nestjs/mail.
      this.logger.log(`Reminder to ${task.email}: "${task.title}" is due ${task.dueAt?.toISOString()}`);
    }
    return due.length;
  }
}
```

- **Job وظیفه‌ها را در همان دستوری Claim می‌کند که آن‌ها را پیدا می‌کند.** دستور `UPDATE ... SET reminded_at = now() WHERE reminded_at IS NULL ... RETURNING` هم وظیفه‌هایی را که زمان یادآوری آن‌ها رسیده است، انتخاب می‌کند و هم آن‌ها را علامت می‌زند، بنابراین از میان دو اجرای هم‌پوشان، هر وظیفه تنها به یکی از آن‌ها برگردانده می‌شود. یک `SELECT` و به دنبال آن `UPDATE` همان وظیفه‌ها را به هر دو می‌داد، و Test پایان آموزش آن را نشان می‌دهد: سه اجرای هم‌پوشان از آن نسخه سه یادآوری برای یک وظیفه ارسال کردند.
- **`@OnOneInstance()` اسکن را روی یک Instance نگه می‌دارد.** نخستین مورد از Instanceها که Scheduler آن Job را اجرا کند، Lease آن را می‌گیرد و بقیه از Tickهای خود صرف‌نظر می‌کنند. وقتی آن Instance متوقف شود، Instance دیگری در Tick بعدی کار را تحویل می‌گیرد (بخش [اجرای هر Job روی یک Instance](/reliability/locks#run-each-job-on-one-instance) را ببینید). خود Claim به‌تنهایی تکرار را ناممکن می‌کند؛ Lease سایر Instanceها را از انجام کار بی‌نیاز می‌کند و اجراها و Logهای Job را در یک جا نگه می‌دارد.
- **یک یادآوری پیش از ارسال Claim می‌شود.** اگر ارسال با خطا مواجه شود، آن یادآوری به‌جای ارسال دو بار از دست می‌رود. برای ایمیل، آن را با [`@nestjs/mail`](/application/mail) و از یک [Queue](/application/queues) با تلاش مجدد ارسال کنید.
- **Tickهای ازدست‌رفته خودبه‌خود جبران می‌شوند.** Job همهٔ وظیفه‌هایی را که زمان یادآوری آن‌ها رسیده است برمی‌دارد، نه فقط وظیفه‌های «دقیقهٔ گذشته» را، بنابراین یک Tick اجرانشده توسط Tick بعدی پوشش داده می‌شود.

[آخرین گام بخش امتحان کنید](/tutorials/project-management-api#try-it) ارسال شدن یک یادآوری را نشان می‌دهد.

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start:dev
```

Ada، Bob و Eve را مانند آموزش JWT ثبت‌نام کنید و Access Tokenهای آن‌ها را در متغیرها نگه دارید (Tokenها و بدنه‌های طولانی اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ BOB="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ EVE="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

Ada پروژه‌ای می‌سازد و Admin آن است. Eve، که عضو آن نیست، برایش 404 می‌گیرد. Ada، Bob را اضافه می‌کند که می‌تواند اعضا را ببیند اما خودش نمی‌تواند کسی را اضافه کند:

```bash
$ curl localhost:3000/projects -H "$ADA" --json '{"name":"Website relaunch"}'
{"id":"b1dddeba-0a00-4997-9ed4-eec8e255e2fa","name":"Website relaunch","createdAt":"2026-11-19T22:15:10.624Z","role":"admin"}
$ PROJECT=b1dddeba-0a00-4997-9ed4-eec8e255e2fa
$ curl -i localhost:3000/projects/$PROJECT/tasks -H "$EVE"
HTTP/1.1 404 Not Found
{"message":"Project not found","error":"Not Found","statusCode":404}
$ curl localhost:3000/projects/$PROJECT/members -H "$ADA" --json '{"email":"bob@example.com"}'
{"userId":"c1ffc2db-5cf3-4835-b05a-1e0daf80903b","email":"bob@example.com","role":"member"}
$ curl -i localhost:3000/projects/$PROJECT/members -H "$BOB" --json '{"email":"eve@example.com"}'
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}
$ curl localhost:3000/projects/$PROJECT/members -H "$BOB"
[{"userId":"8290d579-c516-4f78-9688-7bae25ba082c","email":"ada@example.com","role":"admin"},{"userId":"c1ffc2db-5cf3-4835-b05a-1e0daf80903b","email":"bob@example.com","role":"member"}]
```

وظیفه نمی‌تواند به Eve، که عضو نیست، واگذار شود. Ada به‌جای آن وظیفه را به Bob واگذار می‌کند و خود Bob هم یک وظیفهٔ جدید اضافه می‌کند:

```bash
$ curl localhost:3000/projects/$PROJECT/tasks -H "$ADA" --json '{"title":"Write the launch post","assigneeId":"8e73d73c-58e6-419a-a717-c77d845a6b9c"}'
{"message":"The assignee is not a member of this project","error":"Bad Request","statusCode":400}
$ curl localhost:3000/projects/$PROJECT/tasks -H "$ADA" --json '{"title":"Write the launch post","assigneeId":"c1ffc2db-5cf3-4835-b05a-1e0daf80903b","dueAt":"2026-12-01T17:00:00+01:00"}'
{"id":"b9690f26-f034-4985-b635-2bd112d5b132","projectId":"b1dddeba-...","title":"Write the launch post","description":"","status":"todo","assigneeId":"c1ffc2db-...","dueAt":"2026-12-01T16:00:00.000Z","remindedAt":null,"createdAt":"2026-11-19T22:15:10.951Z","updatedAt":"2026-11-19T22:15:10.951Z"}
$ curl localhost:3000/projects/$PROJECT/tasks -H "$BOB" --json '{"title":"Fix the footer links"}'
{"id":"a77318f3-3f27-4bb0-bc4b-fe8c0c12057b",...,"title":"Fix the footer links","description":"","status":"todo","assigneeId":null,...}
```

Bob وظیفهٔ دوم را ساخته است، اما کسی مسئول آن نیست و Bob Admin نیست، بنابراین نمی‌تواند آن را تغییر دهد. وضعیت نیز جزو Fieldهای به‌روزرسانی نیست:

```bash
$ curl -i -X PATCH localhost:3000/tasks/a77318f3-3f27-4bb0-bc4b-fe8c0c12057b -H "$BOB" --json '{"title":"Fix footer links"}'
HTTP/1.1 403 Forbidden
{"message":"Forbidden","statusCode":403}
$ curl -X PATCH localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132 -H "$BOB" --json '{"status":"done"}'
{"message":["Unrecognized key: \"status\""],"error":"Bad Request","statusCode":400}
```

Bob وظیفه‌اش را شروع می‌کند. Ada، که بوردش همچنان آن را در `todo` نشان می‌داد، تلاش می‌کند آن را از همان وضعیت ببندد و به او گفته می‌شود دوباره نگاه کند:

```bash
$ curl -X POST localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132/status -H "$BOB" --json '{"from":"todo","to":"in_progress"}'
{"id":"b9690f26-f034-4985-b635-2bd112d5b132",...,"status":"in_progress",...,"updatedAt":"2026-11-19T22:15:11.149Z"}
$ curl -X POST localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132/status -H "$ADA" --json '{"from":"todo","to":"done"}'
{"message":"Task is no longer todo","error":"Conflict","statusCode":409}
```

فهرست، فیلترشده و سپس صفحه به صفحه:

```bash
$ curl "localhost:3000/projects/$PROJECT/tasks?status=in_progress&assigneeId=c1ffc2db-5cf3-4835-b05a-1e0daf80903b" -H "$ADA"
{"items":[{"id":"b9690f26-f034-4985-b635-2bd112d5b132",...,"title":"Write the launch post",...,"status":"in_progress",...}],"nextCursor":null}
$ curl "localhost:3000/projects/$PROJECT/tasks?limit=1" -H "$ADA"
{"items":[{"id":"a77318f3-3f27-4bb0-bc4b-fe8c0c12057b",...,"title":"Fix the footer links",...}],"nextCursor":"WyIyMDI2LTExLTE5VDIyOjE1OjExLjAzOVoiLCJhNzczMThmMy0zZjI3LTRiYjAtYmM0Yi1mZThjMGMxMjA1N2IiXQ"}
$ curl "localhost:3000/projects/$PROJECT/tasks?limit=1&after=WyIyMDI2LTExLTE5VDIyOjE1OjExLjAzOVoiLCJhNzczMThmMy0zZjI3LTRiYjAtYmM0Yi1mZThjMGMxMjA1N2IiXQ" -H "$ADA"
{"items":[{"id":"b9690f26-f034-4985-b635-2bd112d5b132",...,"title":"Write the launch post",...}],"nextCursor":null}
$ curl "localhost:3000/projects/$PROJECT/tasks?dueBefore=2026-12-24&after=abc" -H "$ADA"
{"message":["dueBefore: Invalid ISO datetime","after: Invalid cursor"],"error":"Bad Request","statusCode":400}
```

Bob نظر می‌گذارد. Ada Admin است، اما همچنان نمی‌تواند نظر او را ویرایش کند:

```bash
$ curl localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132/comments -H "$BOB" --json '{"body":"First draft is in the doc."}'
{"id":"022d3d18-54e4-41ec-936e-8ab377731af8","taskId":"b9690f26-...","authorId":"c1ffc2db-...","body":"First draft is in the doc.","createdAt":"2026-11-19T22:15:11.352Z","updatedAt":"2026-11-19T22:15:11.352Z"}
$ curl -X PATCH localhost:3000/comments/022d3d18-54e4-41ec-936e-8ab377731af8 -H "$ADA" --json '{"body":"Rewritten"}'
{"message":"Forbidden","statusCode":403}
```

پیش از آغاز هر Stream، به Eve یک 404 ساده و به Request بدون Token یک 401 پاسخ داده می‌شود. Ada آن را باز می‌کند (`-N` قابلیت Buffering در curl را خاموش می‌کند) و در Terminal دیگر Bob وظیفه‌اش را می‌بندد و روی آن نظر می‌گذارد:

```bash
$ curl -i localhost:3000/projects/$PROJECT/events -H "$EVE"
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
{"message":"Project not found","error":"Not Found","statusCode":404}
$ curl -N localhost:3000/projects/$PROJECT/events -H "$ADA"
: connected

event: task.updated
id: 1
data: {"id":"b9690f26-f034-4985-b635-2bd112d5b132",...,"status":"done",...,"updatedAt":"2026-11-19T22:15:12.507Z"}

event: comment.created
id: 2
data: {"id":"8970ada9-2ce4-4a7f-9144-e12069fbd9a0","taskId":"b9690f26-...","authorId":"c1ffc2db-...","body":"Published.",...}
```

هر عضوی نظرهای یک وظیفه را از قدیمی‌ترین به جدیدترین می‌خواند و Eve برای آن‌ها 404 می‌گیرد:

```bash
$ curl localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132/comments -H "$BOB"
[{"id":"022d3d18-54e4-41ec-936e-8ab377731af8",...,"body":"First draft is in the doc.",...},{"id":"8970ada9-2ce4-4a7f-9144-e12069fbd9a0",...,"body":"Published.",...}]
$ curl -i localhost:3000/tasks/b9690f26-f034-4985-b635-2bd112d5b132/comments -H "$EVE"
HTTP/1.1 404 Not Found
{"message":"Task not found","error":"Not Found","statusCode":404}
```

در آخر، وظیفه‌ای با سررسید ظرف یک روز آینده. در نخستین Tick پس از راه‌اندازی، Instance، Lease مربوط به Job را می‌گیرد و در نخستین Tick پس از ایجاد وظیفه، Job یک بار به Bob یادآوری می‌کند:

```bash
$ curl localhost:3000/projects/$PROJECT/tasks -H "$ADA" --json '{"title":"Send the newsletter","assigneeId":"c1ffc2db-5cf3-4835-b05a-1e0daf80903b","dueAt":"2026-11-20T01:00:00Z"}'
{"id":"e0b29e6d-cc14-4251-a64e-61fbe530e072",...,"title":"Send the newsletter",...,"dueAt":"2026-11-20T01:00:00.000Z","remindedAt":null,...}
```

Log گرفته شدن Lease و یادآوری را نشان می‌دهد:

```bash
LOG [Locks] RemindersJob.sendReminders runs on this instance (lease "tasks:due-reminders:owner", fencing token 1)
LOG [RemindersJob] Reminder to bob@example.com: "Send the newsletter" is due 2026-11-20T01:00:00.000Z
```

#### Test کردن

مانند آموزش فروشگاه اینترنتی، تضمین‌هایی که اینجا اهمیت دارند مربوط به هم‌زمانی هستند و یک پایگاه‌دادهٔ درون‌فرایندی مانند PGlite تنها یک اتصال دارد که در آن Requestها هرگز واقعاً با هم رقابت نمی‌کنند. بنابراین Testها روی یک PostgreSQL Server واقعی و از طریق یک Connection Pool اجرا می‌شوند. Test مربوط به Stream یک HTTP Response واقعی می‌خواند، پس برنامه روی یک Port آزاد گوش می‌دهد و سایر Testها، Requestها را با `app.inject()` ارسال می‌کنند:

```typescript
@@filename(test/projects.e2e-spec)
import { fileURLToPath } from 'node:url';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { onTestFinished } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { tasks } from '../src/database/schema.js';
import { RemindersJob } from '../src/tasks/reminders.job.js';

// A real PostgreSQL with a pool, so concurrent requests really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Project management API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  let app: NestNodeApplication;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, projects, refresh_tokens, locks CASCADE`);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    // The stream test reads a real response, so the application listens.
    await app.listen(0, '127.0.0.1');
    // The test runs the reminder job itself.
    app.get(SchedulerRegistry).getCronJob('task-reminders').stop();
  });

  afterAll(() => app.close()); // closes the pool too

  let clients = 0;

  /** Signs a user up. Each user has an address of their own: requests are rate-limited per IP address. */
  async function signUp(name: string) {
    const remoteAddress = `10.0.0.${++clients}`;
    const payload = { email: `${name}@example.com`, password: 'correct horse battery' };
    const res = await app.inject({ method: 'POST', url: '/auth/sign-up', payload, remoteAddress });
    const headers = { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
    const me = await app.inject({ method: 'GET', url: '/me', headers, remoteAddress });
    return { id: me.json<{ id: string }>().id, headers, remoteAddress };
  }
  type Client = Awaited<ReturnType<typeof signUp>>;

  const call = ({ headers, remoteAddress }: Client, method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url, headers, remoteAddress, payload });

  /** A project of `admin`'s, with `members` added. */
  async function createProject(admin: Client, ...members: string[]) {
    const { id } = (await call(admin, 'POST', '/projects', { name: 'Website relaunch' })).json<{ id: string }>();
    for (const name of members) {
      await call(admin, 'POST', `/projects/${id}/members`, { email: `${name}@example.com` });
    }
    return id;
  }

  async function createTask(client: Client, projectId: string, payload: object = {}) {
    const res = await call(client, 'POST', `/projects/${projectId}/tasks`, { title: 'Write the launch post', ...payload });
    return res.json<{ id: string }>().id;
  }

  let ada: Client, bob: Client, carol: Client, eve: Client;
  beforeAll(async () => {
    [ada, bob, carol, eve] = await Promise.all(['ada', 'bob', 'carol', 'eve'].map(signUp));
  });

  it('checks every request against the project, the task or the comment', async () => {
    const projectId = await createProject(ada, 'bob', 'carol');
    const taskId = await createTask(ada, projectId, { assigneeId: bob.id });
    const rename = (client: Client) => call(client, 'PATCH', `/tasks/${taskId}`, { title: 'Write the launch post, v2' });

    expect((await call(eve, 'GET', `/projects/${projectId}/tasks`)).statusCode).toBe(404); // not a member
    expect((await call(bob, 'POST', `/projects/${projectId}/members`, { email: 'eve@example.com' })).statusCode).toBe(403);
    expect((await rename(eve)).statusCode).toBe(404);
    expect((await rename(carol)).statusCode).toBe(403); // a member, but not the assignee
    expect((await rename(bob)).statusCode).toBe(200);
    expect((await rename(ada)).statusCode).toBe(200); // an admin
    expect((await call(ada, 'PATCH', `/tasks/${taskId}`, { assigneeId: eve.id })).statusCode).toBe(400);

    const comment = await call(carol, 'POST', `/tasks/${taskId}/comments`, { body: 'Looks good' });
    const commentUrl = `/comments/${comment.json<{ id: string }>().id}`;
    expect((await call(bob, 'GET', `/tasks/${taskId}/comments`)).json()).toHaveLength(1);
    expect((await call(eve, 'GET', `/tasks/${taskId}/comments`)).statusCode).toBe(404);
    expect((await call(ada, 'PATCH', commentUrl, { body: 'Edited by an admin' })).statusCode).toBe(403);
    expect((await call(carol, 'PATCH', commentUrl, { body: 'Looks great' })).statusCode).toBe(200);
  });

  it('moves a task once when ten moves from the same status race', async () => {
    const projectId = await createProject(ada, 'bob');
    const taskId = await createTask(ada, projectId, { assigneeId: bob.id });

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        call(i % 2 ? ada : bob, 'POST', `/tasks/${taskId}/status`, { from: 'todo', to: i % 2 ? 'in_progress' : 'done' }),
      ),
    );

    expect(results.map((res) => res.statusCode).sort()).toEqual([200, ...Array(9).fill(409)]);
  });

  it('pages through tasks created at the same instant without gaps or repeats', async () => {
    const projectId = await createProject(ada);
    // One statement: all five rows get the same created_at.
    await db.insert(tasks).values(Array.from({ length: 5 }, (_, i) => ({ projectId, title: `Task ${i}`, description: '' })));

    const seen: string[] = [];
    let after = '';
    do {
      const res = await call(ada, 'GET', `/projects/${projectId}/tasks?limit=2${after && `&after=${after}`}`);
      const page = res.json<{ items: { id: string }[]; nextCursor: string | null }>();
      seen.push(...page.items.map((task) => task.id));
      after = page.nextCursor ?? '';
    } while (after);

    expect(new Set(seen).size).toBe(5);
    expect(seen).toHaveLength(5);
  });

  it("streams a project's changes to its members, and nobody else's", async () => {
    const [projectA, projectB] = [await createProject(ada, 'bob'), await createProject(ada)];
    const [taskA, taskB] = [await createTask(ada, projectA), await createTask(ada, projectB)];

    expect((await fetch(`${await app.getUrl()}/projects/${projectA}/events`, { headers: eve.headers })).status).toBe(404);

    const stream = await openStream(bob, projectA);
    await stream.readUntil(': connected');
    // A change in a project Bob isn't in, then one in his.
    await call(ada, 'PATCH', `/tasks/${taskB}`, { title: 'Not for Bob' });
    await call(ada, 'PATCH', `/tasks/${taskA}`, { title: 'For Bob' });

    const received = await stream.readUntil(`"id":"${taskA}"`);
    expect(received).toContain('event: task.updated');
    expect(received).not.toContain(taskB);
  });

  it('reminds each assignee once, however many runs overlap', async () => {
    const job = app.get(RemindersJob);
    await job.sendReminders(); // takes the job's lease: from here on, every call on this instance runs
    const projectId = await createProject(ada, 'bob');
    const dueAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await createTask(ada, projectId, { assigneeId: bob.id, dueAt });
    const doneTask = await createTask(ada, projectId, { assigneeId: bob.id, dueAt });
    await call(bob, 'POST', `/tasks/${doneTask}/status`, { from: 'todo', to: 'done' });

    const sent = await Promise.all([1, 2, 3].map(() => job.sendReminders()));

    expect(sent.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(await job.sendReminders()).toBe(0);
  });

  /** Opens a project's event stream as `client`. */
  async function openStream(client: Client, projectId: string) {
    const controller = new AbortController();
    // Closed when the test ends, pass or fail: an open response would keep app.close() waiting.
    onTestFinished(() => controller.abort());
    const url = `${await app.getUrl()}/projects/${projectId}/events`;
    const res = await fetch(url, { headers: client.headers, signal: controller.signal });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let received = '';
    return {
      /** Reads until `text` has arrived, and returns everything received. */
      async readUntil(text: string) {
        while (!received.includes(text)) {
          const { value, done } = await reader.read();
          if (done) {
            throw new Error('The stream ended');
          }
          received += value;
        }
        return received;
      },
    };
  }
});
```

- **هر کاربر Requestهای خود را از یک نشانی اختصاصی می‌فرستد**، همانند محیط Production: ثبت‌نام به 10 بار در ساعت به ازای هر نشانی IP و هر Route به 100 بار در دقیقه محدود شده است.
- از طریق `SchedulerRegistry`، **Cron متوقف می‌شود** (بخش [Cron Jobهای پویا](/application/task-scheduling#cron-jobهای-پویا) را ببینید)، تا Test، Job را هر زمان بخواهد فراخوانی کند و یک Tick سر دقیقه نتواند وظیفه‌های Test را زودتر Claim کند. فراخوانی اول Lease مربوط به Job را می‌گیرد؛ پس از آن هر فراخوانی روی این Instance اجرا می‌شود، بنابراین سه فراخوانی واقعاً هم‌پوشانی دارند.
- **Stream در پایان Test خود بسته می‌شود**، چه موفق شود و چه شکست بخورد: یک Response باز باعث می‌شد `app.close()` منتظر آن بماند.

یک پایگاه‌داده برای Testها بسازید، زیرا جدول‌ها را خالی می‌کنند، و آن‌ها را همراه با Test مربوط به Refresh Token Store از آموزش JWT اجرا کنید. فایل‌های Test را یکی پس از دیگری اجرا کنید:

```bash
$ docker exec projects-db psql -U postgres -c "CREATE DATABASE projects_test"
$ TEST_DATABASE_URL=postgres://postgres:projects@localhost:5432/projects_test npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  10 passed (10)
```

شرط وضعیت در `move()` را با بررسی وضعیتی که `load()` خوانده جایگزین کنید؛ Test «moves a task once» شکست می‌خورد: در آزمایشی با این تغییر، سه مورد از ده جابه‌جایی موفق شدند. `created_at` را با دقت پیش‌فرض PostgreSQL ذخیره کنید؛ Test صفحه‌بندی تنها دو وظیفه از پنج وظیفه را می‌بیند.

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا هم صدق می‌کند. به‌طور خاص برای این API:

- **Eventها را میان Instanceها پخش کنید.** `EventEmitter2` درون‌فرایندی است: با دو Instance، تغییری که روی یکی ذخیره می‌شود تنها به Streamهای باز روی همان یکی می‌رسد. یک کانال مشترک میان Serviceها و Stream قرار دهید، مانند `LISTEN`/`NOTIFY` در PostgreSQL یا Redis Pub/Sub، و `Subject` را به ازای هر Instance نگه دارید.
- **پس از اتصال مجدد، Clientها باید فهرست وظیفه‌ها را دوباره بارگذاری کنند.** Eventها یک بار به Streamهای باز در آن لحظه ارسال می‌شوند و ذخیره نمی‌شوند، بنابراین اگر Client به مدت یک دقیقه قطع بوده باشد، Eventهای آن یک دقیقه را از دست داده است. `EventSource` خودش دوباره متصل می‌شود؛ هنگام اتصال مجدد، Client دوباره فهرست وظیفه‌ها را می‌گیرد.
- **Proxy پیش از Stream را بررسی کنید.** Nest مقدار `X-Accel-Buffering: no` را ارسال می‌کند و Comment نگه‌دارندهٔ اتصال در هر 20 ثانیه اتصال‌های Idle را باز نگه می‌دارد، اما یک Load Balancer با Idle Timeout کوتاه‌تر یا یکی که Responseها را Buffer کند همچنان Stream را قطع می‌کند یا به تأخیر می‌اندازد. هر Stream باز یک اتصال باز نیز هست: محدودیت‌های اتصال Proxy و Server را به اندازهٔ یک اتصال برای هر تب باز مرورگر تنظیم کنید.
- **مقدار `NODE_ENV` را روی `production` تنظیم کنید**، همان‌طور که چک‌لیست آموزش JWT می‌گوید. در این حالت `LocksModule` بدون یک Lock Store ثبت‌شده از راه‌اندازی خودداری می‌کند، همان‌طور که Authentication Module بدون Refresh Token Store خود چنین می‌کند، به‌جای اینکه هر Job را روی همهٔ Instanceها اجرا کند.
- **مجموعهٔ Contract Test مربوط به Lock Store را در CI اجرا کنید.** `lockStoreContract()` از `@nestjs/locks/testing` هر قاعدهٔ [قرارداد Store](/reliability/locks#قرارداد-store)، از جمله رقابت‌ها با `concurrent: true`، را روی نسخهٔ PostgreSQL اجرایی شما بررسی می‌کند.
- **اعضا را با احتیاط حذف کنید.** Foreign Key مربوط به مسئول انجام وظیفه تا زمانی که عضوی وظیفهٔ واگذارشده دارد از حذف عضویت او جلوگیری می‌کند. در همان Transaction که عضو را حذف می‌کنید، واگذاری وظیفه‌ها به او را لغو کنید و Streamهای باز آن عضو را ببندید، زیرا عضویت را یک بار هنگام باز شدن بررسی کرده‌اند.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) Latency هر Route، میانگین و p95 آن را گزارش می‌دهد، بنابراین ترکیب فیلتری که از Index استفاده نمی‌کند به‌صورت یک `GET /projects/:projectId/tasks` کند ظاهر می‌شود. اجراهای Cron را به‌صورت Job همراه با مدت‌زمان و نتیجهٔ آن‌ها گزارش می‌دهد و وقتی Job یادآوری دیگر گزارش ندهد یک هشدار Job Silence فعال می‌شود، چیزی که یک Scheduler ازکارافتاده هرگز خودش به شما نمی‌گوید (بخش [اطمینان از اجرای واقعی یک Cron Job](/application/task-scheduling#اطمینان-از-اجرای-واقعی-یک-cron-job) را ببینید).

#### گام‌های بعدی

- افرادی را که هنوز حساب کاربری ندارند از طریق ایمیل دعوت کنید: [ایمیل](/application/mail)، با یک Token یک‌بارمصرف.
- یادآورها را از طریق ایمیل همراه با تلاش مجدد ارسال کنید: [ایمیل](/application/mail) و [Queueها](/application/queues).
- به کاربران اجازه دهید ترتیب وظیفه‌ها را درون یک ستون عوض کنند یا آن‌ها را میان پروژه‌ها جابه‌جا کنند؛ هر دو به‌روزرسانی‌های شرطی مانند `move()` هستند.
- ببینید کدام Routeها و Jobها در محیط Production کند هستند، Request به Request: [Observability](/observability/overview).
- روی همین پایه یک Backend فروشگاه اینترنتی بسازید: [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend).
