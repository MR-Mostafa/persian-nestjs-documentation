### ساخت یک Backend از نوع Multi-Tenant SaaS در Node.js

یک Backend از نوع Multi-Tenant SaaS در Node.js با NestJS و PostgreSQL بسازید: سازمان‌ها، نقش‌ها، دعوت‌نامه‌های ایمیلی و محدودسازی هر Query به Tenant مربوط به آن.

این برنامه دارای سازمان‌هایی است که کاربران ایجاد می‌کنند و به آن‌ها می‌پیوندند، اعضایی با نقش‌های Owner، Admin و Member، و پروژه‌هایی که به یک سازمان تعلق دارند و هیچ‌کس خارج از آن نمی‌تواند آن‌ها را ببیند. یک Backend از نوع Multi-Tenant، همان CRUD معمولی است با یک قاعده که هرگز نباید شکسته شود: هر Request تنها با داده‌های Tenant خودش سروکار دارد. تمرکز این آموزش بر همین قاعده و مواردی است که برای رعایت آن‌ها یک بند `WHERE` کافی نیست: دعوت‌نامه‌ها، تغییر نقش‌ها و آخرین Owner یک سازمان.

در پایان، این API کارهای زیر را انجام می‌دهد:

- سازمان را از Route دریافت می‌کند، مانند `/orgs/:orgId/projects`، و عضویت فراخوانی‌کننده را یک بار به ازای هر Request در یک Guard بررسی می‌کند که به هر غیرعضوی پاسخ 404 می‌دهد.
- شناسهٔ سازمان را در بند `WHERE` هر Query قرار می‌دهد تا جست‌وجو با شناسهٔ متعلق به Tenant دیگر نتیجه‌ای نداشته باشد.
- افراد را از طریق ایمیل با [`@nestjs/mail`](/application/mail) و با لینک‌هایی دعوت می‌کند که تنها یک بار و تنها برای همان نشانی ایمیل مقصد کار می‌کنند.
- با دستورهای شرطی، نقش‌ها را تغییر می‌دهد و اعضا را حذف می‌کند تا یک سازمان هرگز آخرین Owner خود را از دست ندهد، حتی زمانی که دو Owner دقیقاً هم‌زمان کناره‌گیری کنند.
- هر تغییر در اعضا و دعوت‌نامه‌های یک سازمان و هر پروژهٔ حذف‌شده را در یک Audit Log و در همان Transaction مربوط به تغییر ثبت می‌کند.
- Service پروژه‌ها را یک بار به ازای هر سازمان در یک زیردرخت DI از نوع Durable می‌سازد، به‌طوری‌که شناسهٔ سازمان هنگام ساخت آن تثبیت شده باشد.
- مرز میان Tenantها و قاعدهٔ آخرین Owner را در Testها روی PostgreSQL اثبات می‌کند.

این آموزش از API بخش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که ورود کاربران را با Access Token و Refresh Token انجام می‌دهد، Requestها را با Zod اعتبارسنجی می‌کند و داده‌های خود را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

در ادامه، Endpointها و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/multi-tenant-saas#شروع-از-jwt-api) |
| `POST /orgs`, `GET /orgs`, `GET /orgs/:orgId/audit-events` | [ایجاد سازمان‌ها](/tutorials/multi-tenant-saas#ایجاد-سازمانها) |
| `GET /orgs/:orgId/projects`, `POST /orgs/:orgId/projects`, `GET /orgs/:orgId/projects/:projectId`, `DELETE /orgs/:orgId/projects/:projectId` | [محدود کردن هر Query به سازمان](/tutorials/multi-tenant-saas#محدود-کردن-هر-query-به-سازمان) |
| `GET /orgs/:orgId/members`, `PATCH /orgs/:orgId/members/:userId`, `DELETE /orgs/:orgId/members/:userId` | [هرگز آخرین Owner را از دست ندهید](/tutorials/multi-tenant-saas#هرگز-آخرین-owner-را-از-دست-ندهید) |
| `POST /orgs/:orgId/invitations`, `POST /invitations/accept` | [دعوت اعضا از طریق ایمیل](/tutorials/multi-tenant-saas#دعوت-اعضا-از-طریق-ایمیل) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-multi-tenant-saas](https://github.com/nestjs/example-multi-tenant-saas) قرار دارد.

#### شروع از JWT API

پروژه را ایجاد کنید و هر آنچه در این آموزش استفاده می‌شود نصب کنید. این‌ها پکیج‌های آموزش JWT به‌علاوهٔ `@nestjs/mail` هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new saas-api --minimal
$ cd saas-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/mail @nestjs/throttler @nestjs/swagger @nestjs/terminus
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite
```

سپس این فایل‌ها را عیناً از [آموزش تکمیل‌شدهٔ JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/main.ts`، `drizzle.config.ts` و `vitest.config.e2e.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

`src/notes/` و پوشهٔ `drizzle/` مربوط به آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از Schema اختصاصی خودش در بخش بعدی ساخته می‌شود. هر جا نام notes آمده است آن را به نام برنامهٔ جدید تغییر دهید: مقدار `realm` در `JwtAuth` و عنوان سند OpenAPI در `main.ts`. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

یک PostgreSQL Server همراه با یک پایگاه‌دادهٔ اختصاصی برای این برنامه اجرا کنید:

```bash
$ docker run -d --name saas-db -e POSTGRES_PASSWORD=saas -e POSTGRES_DB=saas -p 5432:5432 postgres:17
```

مانند آموزش JWT، URL آن و یک `JWT_SECRET` را به `.env` اضافه کنید:

```bash
DATABASE_URL=postgres://postgres:saas@localhost:5432/saas
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

ایمیل‌های دعوت به Frontend شما لینک می‌دهند، بنابراین نشانی آن نیز به پیکربندی اضافه می‌شود:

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
  // Where the frontend lives: invitation links point there.
  APP_URL: z.url().default('http://localhost:5173'),
});

export type Env = z.infer<typeof envSchema>;
```

Root Module همان نسخهٔ آموزش JWT است همراه با Feature Moduleهای این آموزش، Mail Module، که بخش [دعوت اعضا از طریق ایمیل](/tutorials/multi-tenant-saas#دعوت-اعضا-از-طریق-ایمیل) آن را توضیح می‌دهد، و یک Strategy برای Durable Providerها که بخش [اختصاص زیردرخت DI مجزا به هر سازمان](/tutorials/multi-tenant-saas#اختصاص-زیردرخت-di-مجزا-به-هر-سازمان) آن را توضیح می‌دهد:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe, type OnModuleInit } from '@nestjs/common';
import { APP_GUARD, APP_PIPE, ContextIdFactory } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { LogMailTransport, MailModule } from '@nestjs/mail';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { InvitationsModule } from './invitations/invitations.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { OrganizationContextIdStrategy } from './tenancy/organization-context-id.strategy.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'saas-api',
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
          issuer: 'saas-api',
          audience: 'saas-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    MailModule.forRoot({
      // Development: logs each mail, its links included, instead of sending it.
      transport: new LogMailTransport(),
      from: 'SaaS API <no-reply@example.com>',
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
    UsersModule,
    AuthModule,
    OrganizationsModule,
    ProjectsModule,
    InvitationsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements OnModuleInit {
  onModuleInit() {
    // Before the first request: one DI sub-tree per organization, for durable providers.
    ContextIdFactory.apply(new OrganizationContextIdStrategy());
  }
}
```

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول‌های کاربران و Refresh Tokenها همان نسخهٔ آموزش JWT هستند:

```typescript
@@filename(src/database/schema)
import { boolean, index, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

// Who belongs to which organization, and as what.
export const memberships = pgTable(
  'memberships',
  {
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'admin', 'member'] }).notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [
    // What the guard looks up on every request.
    primaryKey({ columns: [table.orgId, table.userId] }),
    // "My organizations".
    index('memberships_user_id_idx').on(table.userId),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role', { enum: ['admin', 'member'] }).notNull(),
    // The SHA-256 of the token in the link: a copy of this table invites nobody.
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: at('expires_at').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  // One open invitation per address and organization: inviting again replaces it.
  (table) => [unique('invitations_org_id_email_key').on(table.orgId, table.email)],
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (table) => [index('projects_org_id_created_at_idx').on(table.orgId, table.createdAt)],
);

// Who changed what, written in the same transaction as the change.
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (table) => [index('audit_events_org_id_created_at_idx').on(table.orgId, table.createdAt)],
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

export type Role = (typeof memberships.$inferSelect)['role'];
export type Project = typeof projects.$inferSelect;
```

- **کلید هر عضویت ترکیبی از شناسهٔ سازمان و شناسهٔ کاربر است.** Guard بخش بعدی در هر Request عضویت را با همین Primary Key جست‌وجو می‌کند. یک کاربر نمی‌تواند دو بار عضو یک سازمان باشد.
- **هر جدولی که متعلق به یک Tenant است ستون `org_id` دارد و Index آن با همین ستون شروع می‌شود.** هر Query روی آن جدول‌ها بر اساس آن فیلتر می‌کند، بنابراین هر Query می‌تواند از Index استفاده کند.
- **دعوت‌نامه‌ها Hash مربوط به Token خود را ذخیره می‌کنند**، همانند Refresh Tokenها در آموزش JWT. کسی که جدول یا یک نسخهٔ پشتیبان آن را بخواند نمی‌تواند با آنچه آنجا پیدا می‌کند دعوت‌نامه‌ای را بپذیرد.
- **Audit Log جدولی مانند سایر جدول‌هاست** و هر تغییر در همان Transaction که آن را اعمال می‌کند، در این جدول ثبت می‌شود.
- **حذف یک سازمان به‌صورت Cascade** به عضویت‌ها، پروژه‌ها، دعوت‌نامه‌ها و رویدادهای Audit آن نیز سرایت می‌کند. هیچ بخشی در این آموزش سازمانی را حذف نمی‌کند، اما وقتی این قابلیت را اضافه کنید چیزی از Tenant باقی نمی‌ماند.

Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=saas
$ npx drizzle-kit migrate
```

#### شناسایی سازمان از روی Route

هر Route متعلق به یک سازمان، شناسهٔ آن را در مسیر خود دارد: `/orgs/:orgId/projects`، `/orgs/:orgId/members`. پیش از اجرای هر یک از آن‌ها، بخشی باید به دو پرسش پاسخ دهد: آیا کاربر واردشده عضو آن سازمان هست و آیا نقش او برای این Route کافی است؟ یک [Guard](/guards) با یک Query واحد به هر دو پاسخ می‌دهد و پاسخ را روی Request برای Handler قرار می‌دهد.

Type عضویت و دو Decorator همراه Guard. `@MinRole()` کمترین نقش مجاز برای یک Route را اعلان می‌کند، همان‌طور که بخش [تنظیم نقش‌ها به ازای هر Handler](/guards#setting-roles-per-handler) توضیح می‌دهد، و `@CurrentMembership()` یک [Param Decorator](/custom-decorators#param-decorators) است که آنچه را Guard بارگذاری کرده تزریق می‌کند:

```typescript
@@filename(src/organizations/membership)
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../database/schema.js';

export type { Role };

/** The signed-in user's membership in the organization of the route. */
export interface Membership {
  orgId: string;
  userId: string;
  role: Role;
}

/** The lowest role a route accepts: `@MinRole('admin')` lets admins and owners in. */
export const MinRole = Reflector.createDecorator<Role>();

/** The membership that `OrganizationGuard` loaded for this request. */
export const CurrentMembership = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Membership => context.switchToHttp().getRequest().membership,
);
```

Guard عضویت را برای `:orgId` موجود در Route جست‌وجو می‌کند، نقش مورد نیاز Route را بررسی می‌کند و عضویت را روی Request قرار می‌دهد:

```typescript
@@filename(src/organizations/organization.guard)
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { z } from 'zod';
import { memberships } from '../database/schema.js';
import type { User } from '../users/user.js';
import { MinRole, type Membership, type Role } from './membership.js';

const rank: Record<Role, number> = { member: 1, admin: 2, owner: 3 };
const uuid = z.uuid();

/** Resolves `:orgId` to the signed-in user's membership, once per request. */
@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectDrizzle() private readonly db: NodePgDatabase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ params: { orgId?: string }; user: User; membership?: Membership }>();
    const orgId = request.params.orgId;
    // Guards run before pipes, so the id isn't validated yet.
    if (!uuid.safeParse(orgId).success) {
      throw notFound();
    }
    const [membership] = await this.db
      .select({ orgId: memberships.orgId, userId: memberships.userId, role: memberships.role })
      .from(memberships)
      .where(and(eq(memberships.orgId, orgId!), eq(memberships.userId, request.user.id)));
    // Not a member: the organization might as well not exist.
    if (!membership) {
      throw notFound();
    }
    const required = this.reflector.getAllAndOverride(MinRole, [context.getHandler(), context.getClass()]) ?? 'member';
    if (rank[membership.role] < rank[required]) {
      throw new ForbiddenException(`Requires the ${required} role`);
    }
    request.membership = membership;
    return true;
  }
}

const notFound = () => new NotFoundException('Organization not found');
```

- **Guard پس از Authentication اجرا می‌شود.** Nest ابتدا Global Guardها را اجرا می‌کند، بنابراین وقتی نوبت به اجرای `@UseGuards()` یک Controller می‌رسد، `@nestjs/authentication` پیش‌تر Token را اعتبارسنجی کرده و `request.user` را تنظیم کرده است.
- **شناسه درون Guard اعتبارسنجی می‌شود.** Guardها پیش از Pipeها اجرا می‌شوند، بنابراین گزینهٔ `schema` در `@Param()` هنوز `orgId` را بررسی نکرده است. بدون این بررسی، `/orgs/not-a-uuid/projects` به PostgreSQL می‌رسید که این رشته را برای یک ستون `uuid` رد می‌کند و Client پاسخ 500 می‌گرفت.
- **غیرعضو پاسخ 404 می‌گیرد**، همان پاسخی که برای سازمانی ناموجود داده می‌شود، مانند یادداشت‌های کاربران دیگر در آموزش JWT. پاسخ 403 تأیید می‌کرد که این شناسه متعلق به کسی است.
- **عضوی که نقشش کافی نباشد پاسخ 403 می‌گیرد.** او می‌داند سازمان وجود دارد؛ این وضعیت به او می‌گوید مشکل از نقش اوست، نه از ورودش.
- **`getAllAndOverride()` ابتدا `@MinRole()` متد و سپس مقدار مربوط به کلاس را می‌خواند.** یک Controller می‌تواند برای Routeهای خود حداقل نقش پیش‌فرض را تعیین کند و هر Route می‌تواند نقش بالاتری بخواهد. بدون هیچ‌یک از این دو، هر عضوی اجازهٔ ورود دارد.

هر Controller در ادامه این Guard را با `@UseGuards(OrganizationGuard)` اعمال می‌کند. Nest از آن در Module مربوط به Controller نمونه می‌سازد و وابستگی‌هایش را آنجا تزریق می‌کند، بنابراین نیازی به ثبت در Providerها ندارد.

> info **نکته** چرا یک Guard و نه یک Policy از [`@nestjs/authorization`](/security/authorization)؟ Global Guard آن پکیج پیش از Guardهای یک Controller اجرا می‌شود، بنابراین بررسی `@Can()` نمی‌توانست از عضویتی که این Guard بارگذاری می‌کند استفاده کند، و در جایی که غیرعضو باید 404 بگیرد پاسخ 403 می‌داد. وقتی مجوزها از یک سلسله‌مراتب ساده از نقش‌ها فراتر رفتند، یک Policy را از Serviceهای خود با ارسال عضویت به‌عنوان آرگومان فراخوانی کنید، همان‌طور که بخش [بررسی سفارش‌ها Record به Record](/security/authorization#بررسی-سفارشها-record-به-record) با یک سفارش انجام می‌دهد.

#### ایجاد سازمان‌ها

تغییرات مربوط به اینکه چه کسی و با چه نقشی به یک سازمان تعلق دارد در Audit Log آن ثبت می‌شوند و پروژه‌های حذف‌شده نیز همین‌طور. هر ورودی در همان Transaction مربوط به تغییر نوشته می‌شود: اگر تغییر Rollback شود، ورودی آن نیز Rollback می‌شود و هر تغییری که Commit شده باشد یک ورودی دارد. یک Helper این قاعده را در هر فراخوانی آشکار می‌کند:

```typescript
@@filename(src/audit/audit)
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { auditEvents } from '../database/schema.js';

export type AuditEntry = Pick<typeof auditEvents.$inferInsert, 'orgId' | 'actorId' | 'action' | 'data'>;

/** Records a change. Pass the change's transaction: the entry commits, or rolls back, with it. */
export async function audit(tx: Pick<NodePgDatabase, 'insert'>, entry: AuditEntry): Promise<void> {
  await tx.insert(auditEvents).values(entry);
}
```

برای ایجاد یک سازمان باید نام آن و برای تغییر نقش یک عضو باید نقش جدید را مشخص کنید:

```typescript
@@filename(src/organizations/organizations.schemas)
import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(100),
});
export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;

export const changeRoleSchema = z.object({
  role: z.enum(['owner', 'admin', 'member']),
});
export type ChangeRoleDto = z.infer<typeof changeRoleSchema>;
```

Service سازمان‌ها را ایجاد می‌کند، سازمان‌های کاربر واردشده را فهرست می‌کند و Audit Log یک سازمان را می‌خواند:

```typescript
@@filename(src/organizations/organizations.service)
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { audit } from '../audit/audit.js';
import { auditEvents, memberships, organizations } from '../database/schema.js';

const columns = {
  id: organizations.id,
  name: organizations.name,
  createdAt: organizations.createdAt,
  role: memberships.role,
};

@Injectable()
export class OrganizationsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Creates an organization, with its creator as the first owner. */
  create(userId: string, name: string) {
    return this.db.transaction(async (tx) => {
      const [organization] = await tx.insert(organizations).values({ name }).returning();
      await tx.insert(memberships).values({ orgId: organization.id, userId, role: 'owner' });
      await audit(tx, { orgId: organization.id, actorId: userId, action: 'organization.created', data: { name } });
      return { ...organization, role: 'owner' as const };
    });
  }

  /** The organizations the user belongs to, with their role in each. */
  findMine(userId: string) {
    return this.db
      .select(columns)
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(eq(memberships.userId, userId))
      .orderBy(asc(organizations.name));
  }

  auditLog(orgId: string) {
    return this.db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.orgId, orgId))
      .orderBy(desc(auditEvents.createdAt))
      .limit(100);
  }
}
```

- **ایجاد یک سازمان یک Transaction واحد است**: سازمان، نخستین Owner آن و ورودی Audit. اگر در میانهٔ کار خطایی رخ دهد، سازمانی بدون Owner باقی نمی‌ماند.
- **`GET /orgs` از عضویت‌های کاربر شروع می‌شود**، بنابراین بدون نیاز به Guard، سازمان‌هایی را که کاربر عضو آن‌هاست، و نه هیچ چیز دیگر، فهرست می‌کند.

```typescript
@@filename(src/organizations/organizations.controller)
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { CurrentMembership, MinRole, type Membership } from './membership.js';
import { OrganizationGuard } from './organization.guard.js';
import { createOrganizationSchema, type CreateOrganizationDto } from './organizations.schemas.js';
import { OrganizationsService } from './organizations.service.js';

@Controller('orgs')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createOrganizationSchema }) dto: CreateOrganizationDto) {
    return this.organizationsService.create(userId, dto.name);
  }

  @Get()
  findMine(@CurrentUser('id') userId: string) {
    return this.organizationsService.findMine(userId);
  }

  @UseGuards(OrganizationGuard)
  @MinRole('admin')
  @Get(':orgId/audit-events')
  auditLog(@CurrentMembership() { orgId }: Membership) {
    return this.organizationsService.auditLog(orgId);
  }
}
```

Routeهای `POST /orgs` و `GET /orgs` هیچ `:orgId` ندارند، بنابراین از این Guard استفاده نمی‌کنند: هر کاربر واردشده می‌تواند سازمانی بسازد. Route مربوط به Audit Log این Guard را دارد و مخصوص Adminها و Ownerها است.

#### محدود کردن هر Query به سازمان

پروژه‌ها به یک سازمان تعلق دارند. یک پروژهٔ جدید نام و یک توضیح اختیاری می‌گیرد:

```typescript
@@filename(src/projects/projects.schemas)
import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(5_000).default(''),
});
export type CreateProjectDto = z.infer<typeof createProjectSchema>;
```

هر Query در Service شناسهٔ سازمان را می‌گیرد و آن را در بند `WHERE` در کنار شناسهٔ پروژه قرار می‌دهد:

```typescript
@@filename(src/projects/projects.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { audit } from '../audit/audit.js';
import { projects, type Project } from '../database/schema.js';
import type { Membership } from '../organizations/membership.js';
import type { CreateProjectDto } from './projects.schemas.js';

@Injectable()
export class ProjectsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll(orgId: string): Promise<Project[]> {
    return this.db
      .select()
      .from(projects)
      .where(eq(projects.orgId, orgId))
      .orderBy(desc(projects.createdAt), desc(projects.id))
      .limit(100);
  }

  async findOne(orgId: string, id: string): Promise<Project> {
    const [project] = await this.db.select().from(projects).where(this.inOrg(orgId, id));
    return project ?? notFound();
  }

  async create(orgId: string, dto: CreateProjectDto): Promise<Project> {
    const [project] = await this.db
      .insert(projects)
      .values({ ...dto, orgId })
      .returning();
    return project;
  }

  remove({ orgId, userId }: Membership, id: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      const [project] = await tx.delete(projects).where(this.inOrg(orgId, id)).returning();
      if (!project) {
        notFound();
      }
      await audit(tx, {
        orgId,
        actorId: userId,
        action: 'project.deleted',
        data: { projectId: id, name: project.name },
      });
    });
  }

  /** The project, if it belongs to the organization: another tenant's project is as missing as one that doesn't exist. */
  private inOrg(orgId: string, id: string) {
    return and(eq(projects.id, id), eq(projects.orgId, orgId));
  }
}

function notFound(): never {
  throw new NotFoundException('Project not found');
}
```

Controller شناسهٔ سازمان را از عضویتی می‌گیرد که Guard بارگذاری کرده است:

```typescript
@@filename(src/projects/projects.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentMembership, MinRole, type Membership } from '../organizations/membership.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import { createProjectSchema, type CreateProjectDto } from './projects.schemas.js';
import { ProjectsService } from './projects.service.js';

const projectId = { schema: z.uuid() };

// Every member reads and creates projects; only admins and owners delete them.
@UseGuards(OrganizationGuard)
@Controller('orgs/:orgId/projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  findAll(@CurrentMembership() { orgId }: Membership) {
    return this.projectsService.findAll(orgId);
  }

  @Get(':projectId')
  findOne(@CurrentMembership() { orgId }: Membership, @Param('projectId', projectId) id: string) {
    return this.projectsService.findOne(orgId, id);
  }

  @Post()
  create(@CurrentMembership() { orgId }: Membership, @Body({ schema: createProjectSchema }) dto: CreateProjectDto) {
    return this.projectsService.create(orgId, dto);
  }

  @MinRole('admin')
  @Delete(':projectId')
  @HttpCode(204)
  remove(@CurrentMembership() membership: Membership, @Param('projectId', projectId) id: string) {
    return this.projectsService.remove(membership, id);
  }
}
```

Controller و Service را در Projects Module ثبت کنید:

```typescript
@@filename(src/projects/projects.module)
import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
```

این دو بررسی از چیزهای متفاوتی محافظت می‌کنند و هر یک به دیگری نیاز دارد:

- **Guard** بررسی می‌کند که کاربر به سازمان موجود در URL تعلق دارد.
- **بند `WHERE`** بررسی می‌کند که پروژه به همان سازمان تعلق دارد. بدون آن، یک عضو Acme می‌توانست پروژهٔ Globex را از طریق `/orgs/<Acme's id>/projects/<Globex's project id>` بخواند: Guard به او اجازهٔ ورود می‌داد، زیرا عضو Acme است، و Query پروژه را صرفاً با شناسه‌اش پیدا می‌کرد.

شناسهٔ سازمان از عضویتی می‌آید که Guard بارگذاری کرده است، نه از URL، تا Handlerها نتوانند از شناسه‌ای استفاده کنند که Guard بررسی نکرده است. بخش بعدی این شناسه را به درون خود Service منتقل می‌کند. درخواست پروژهٔ یک Tenant دیگر هم مانند درخواست پروژه‌ای ناموجود، پاسخ 404 می‌گیرد. حذف یک پروژه به نقش Admin نیاز دارد و یک ورودی Audit در همان Transaction مربوط به `DELETE` می‌نویسد.

#### اختصاص زیردرخت DI مجزا به هر سازمان

`ProjectsService` یک Singleton است و هر یک از متد‌های آن شناسهٔ سازمان را دریافت می‌کند. Nest می‌تواند برای هر سازمان یک Provider اختصاصی نیز بسازد که شناسه هنگام ساخت در آن تثبیت شده باشد: یک [Durable Provider](/fundamentals/injection-scopes#durable-providers). یک Provider از نوع Request-Scoped برای هر Request دوباره ساخته می‌شود. یک Durable Provider یک بار به ازای هر گروه از Requestها، در اینجا یک بار به ازای هر سازمان، ساخته می‌شود و برای Requestهای بعدی آن گروه دوباره استفاده می‌شود. یک **Context ID Strategy** به Nest می‌گوید هر Request به کدام گروه تعلق دارد:

```typescript
@@filename(src/tenancy/organization-context-id.strategy)
import { ContextIdFactory, type ContextId, type ContextIdResolver, type ContextIdStrategy } from '@nestjs/core';
import { z } from 'zod';

/** What durable providers get as `REQUEST`: only what the strategy puts here. */
export interface OrganizationPayload {
  orgId: string | null;
}

const uuid = z.uuid();

/** One DI sub-tree per organization, for the requests of `/orgs/:orgId/...`. */
export class OrganizationContextIdStrategy implements ContextIdStrategy {
  // Least recently used first.
  private readonly trees = new Map<string, { contextId: ContextId; payload: OrganizationPayload }>();

  constructor(private readonly maxTrees = 1_000) {}

  attach(contextId: ContextId, request: { params?: { orgId?: string } }): ContextIdResolver {
    // Runs before every guard, authentication included: this is still the client's input.
    const orgId = request.params?.orgId?.toLowerCase();
    if (!orgId || !uuid.safeParse(orgId).success) {
      // No organization: this request's own sub-tree, durable providers included.
      return { resolve: () => contextId, payload: { orgId: null } };
    }
    let tree = this.trees.get(orgId);
    if (tree) {
      this.trees.delete(orgId); // set again below, as the most recently used
    } else {
      tree = { contextId: ContextIdFactory.create(), payload: { orgId } };
    }
    this.trees.set(orgId, tree);
    if (this.trees.size > this.maxTrees) {
      // Forget the least recently used organization: its instances can be garbage-collected.
      this.trees.delete(this.trees.keys().next().value!);
    }
    const durable = tree.contextId;
    return { resolve: (info) => (info.isTreeDurable ? durable : contextId), payload: tree.payload };
  }
}
```

- **`attach()` مقدار `request.params.orgId` را می‌خواند.** روی Node Adapter، Parameterهای Route هنگام اجرای آن از قبل تنظیم شده‌اند: Log گرفتن از `request.params` درون `attach()`، مقدار `orgId` هر Request روی `/orgs/:orgId/projects` را نشان داد.
- **پیش از همهٔ Guardها، از جمله Authentication، اجرا می‌شود**، بنابراین شناسه همچنان ورودی Client است. تنها یک UUID درخت اختصاصی خودش را می‌گیرد. هر چیز دیگری Context ID خود Request را می‌گیرد، بنابراین هیچ چیز Durable برای آن به اشتراک گذاشته یا نگه داشته نمی‌شود.
- **تعداد درخت‌ها سقف دارد.** مثال آن فصل یک `Map` نگه می‌دارد که با هر شناسهٔ جدید رشد می‌کند و هر کسی، چه واردشده و چه واردنشده، می‌تواند UUIDهای ساختگی بفرستد. وقتی تعداد درخت‌ها از `maxTrees` فراتر برود، Strategy سازمانی را که بیشترین زمان از آخرین استفاده از درخت آن گذشته است، از Map حذف می‌کند. Nest Instanceهای یک Provider را در یک `WeakMap` با کلید Object مربوط به Context ID (`InstanceWrapper` در `@nestjs/core`) نگه می‌دارد، بنابراین پس از پایان آخرین Request سازمانی که از Map حذف شده است، Instanceهای آن می‌توانند Garbage-Collect شوند. در یک اجرا با `--expose-gc` و سقف دو، Garbage Collector حافظهٔ Instance سازمان حذف‌شده از Map را آزاد کرد و Request بعدی آن یک Instance جدید ساخت.
- **Payload همان چیزی است که Durable Providerها به‌عنوان `REQUEST` دریافت می‌کنند** و تنها آنچه را Strategy آنجا قرار داده نگه می‌دارد: شناسهٔ سازمان. کاربر واردشده در آن نیست و هیچ چیز دیگری از Request نیز در آن وجود ندارد.
- **تنها Requestهایی که به یک Controller از نوع Request-Scoped می‌رسند `attach()` را فراخوانی می‌کنند.** Routeهای زیر `/auth`، `/me` و `/orgs` (بدون شناسه) توسط Singletonها پاسخ داده می‌شوند و هرگز چنین نمی‌کنند.

Strategy را یک بار، پیش از نخستین Request، ثبت کنید. `AppModule` این کار را در `onModuleInit()` انجام می‌دهد تا Testهای End-to-End، که `main.ts` را اجرا نمی‌کنند، نیز آن را دریافت کنند:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe, type OnModuleInit } from '@nestjs/common';
import { APP_GUARD, APP_PIPE, ContextIdFactory } from '@nestjs/core';
import { OrganizationContextIdStrategy } from './tenancy/organization-context-id.strategy.js';
// ...

@Module({
  // ...
})
export class AppModule implements OnModuleInit {
  onModuleInit() {
    // Before the first request: one DI sub-tree per organization, for durable providers.
    ContextIdFactory.apply(new OrganizationContextIdStrategy());
  }
}
```

`ProjectsService` به Durable تبدیل می‌شود. `REQUEST` را تزریق می‌کند، شناسهٔ سازمان را در Constructor خود از آن می‌گیرد و خودش به هر Query اضافه می‌کند:

```typescript
@@filename(src/projects/projects.service)
import { Inject, Injectable, Logger, NotFoundException, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { audit } from '../audit/audit.js';
import { projects, type Project } from '../database/schema.js';
import type { OrganizationPayload } from '../tenancy/organization-context-id.strategy.js';
import type { CreateProjectDto } from './projects.schemas.js';

/** One instance per organization, built with its id: no caller can pass another one. */
@Injectable({ scope: Scope.REQUEST, durable: true })
export class ProjectsService {
  private readonly orgId: string;

  constructor(
    // The strategy's payload, not the HTTP request: this instance serves every request of the organization.
    @Inject(REQUEST) { orgId }: OrganizationPayload,
    @InjectDrizzle() private readonly db: NodePgDatabase,
  ) {
    // Not a valid organization id: built for this request alone, which the guard would refuse anyway.
    if (!orgId) {
      throw new NotFoundException('Organization not found');
    }
    this.orgId = orgId;
    new Logger(ProjectsService.name).log(`Created for organization ${orgId}`);
  }

  findAll(): Promise<Project[]> {
    return this.db
      .select()
      .from(projects)
      .where(eq(projects.orgId, this.orgId))
      .orderBy(desc(projects.createdAt), desc(projects.id))
      .limit(100);
  }

  async findOne(id: string): Promise<Project> {
    const [project] = await this.db.select().from(projects).where(this.inOrg(id));
    return project ?? notFound();
  }

  async create(dto: CreateProjectDto): Promise<Project> {
    const [project] = await this.db
      .insert(projects)
      .values({ ...dto, orgId: this.orgId })
      .returning();
    return project;
  }

  remove(actorId: string, id: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      const [project] = await tx.delete(projects).where(this.inOrg(id)).returning();
      if (!project) {
        notFound();
      }
      await audit(tx, {
        orgId: this.orgId,
        actorId,
        action: 'project.deleted',
        data: { projectId: id, name: project.name },
      });
    });
  }

  private inOrg(id: string) {
    return and(eq(projects.id, id), eq(projects.orgId, this.orgId));
  }
}

function notFound(): never {
  throw new NotFoundException('Project not found');
}
```

متد‌های آن دیگر شناسه را نمی‌گیرند، بنابراین Controller نیز ارسال آن را متوقف می‌کند:

```typescript
@@filename(src/projects/projects.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { MinRole } from '../organizations/membership.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import { createProjectSchema, type CreateProjectDto } from './projects.schemas.js';
import { ProjectsService } from './projects.service.js';

const projectId = { schema: z.uuid() };

// Durable too, through ProjectsService: one instance per organization.
// Every member reads and creates projects; only admins and owners delete them.
@UseGuards(OrganizationGuard)
@Controller('orgs/:orgId/projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  @Get(':projectId')
  findOne(@Param('projectId', projectId) id: string) {
    return this.projectsService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createProjectSchema }) dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @MinRole('admin')
  @Delete(':projectId')
  @HttpCode(204)
  remove(@CurrentUser('id') userId: string, @Param('projectId', projectId) id: string) {
    return this.projectsService.remove(userId, id);
  }
}
```

برنامه را دوباره راه‌اندازی کنید و پروژه‌های دو سازمان را شش بار به‌صورت یکی‌درمیان به‌عنوان عضو هر دو فهرست کنید. متغیرهای `BOB`، `ACME` و `GLOBEX` همانند بخش [امتحان کنید](/tutorials/multi-tenant-saas#امتحان-کنید) تنظیم شده‌اند:

```bash
$ for org in $ACME $ACME $GLOBEX $ACME $GLOBEX $GLOBEX; do curl -s -o /dev/null -w '%{http_code} ' localhost:3000/orgs/$org/projects -H "$BOB"; done
200 200 200 200 200 200
```

Log برنامه یک خط به ازای هر سازمان دارد، از Constructor هر Service هنگام نخستین Request آن سازمان:

```bash
LOG [ProjectsService] Created for organization dcf74914-8aff-4ea0-938f-8054466e6e4b
LOG [ProjectsService] Created for organization a679e0ce-fb7c-449e-89d9-644c25f82783
```

- **ویژگی Durable در زنجیرهٔ وابستگی‌ها به سطوح بالاتر منتقل می‌شود.** `ProjectsController` به یک Durable Provider وابسته است و به هیچ چیز Request-Scoped دیگری وابسته نیست، بنابراین خودش نیز Durable است: یک Instance به ازای هر سازمان که همراه با Service در نخستین Request آن سازمان ساخته می‌شود، همان‌طور که نکتهٔ بخش [Durable Providerها](/fundamentals/injection-scopes#durable-providers) توضیح می‌دهد. سایر Controllerها و Serviceها Singleton باقی می‌مانند. اگر یک Provider، یک Request-Scoped Provider غیر Durable را تزریق کند، هر چیزی را که به آن وابسته است به Request-Scoped تبدیل می‌کند تا برای هر Request ساخته شود.
- **هزینهٔ این رویکرد.** هر Request به Routeهای پروژه‌ها اکنون `attach()` و یک جست‌وجو در `Map` را اجرا می‌کند و نخستین Request هر سازمان، Controller و Service آن را می‌سازد. یک Service از نوع Request-Scoped هر دو را برای هر Request می‌ساخت (بخش [کارایی](/fundamentals/injection-scopes#performance) را ببینید). این آموزش این تفاوت را اندازه‌گیری نکرده است.
- **Constructor پیش از Guardها اجرا می‌شود.** Nest یک Controller از نوع Request-Scoped و وابستگی‌های آن را پیش از اجرای هر Guard می‌سازد. برای شناسه‌ای که UUID نیست، Constructor همان 404 را پرتاب می‌کند که Guard پاسخ می‌داد. برای یک شناسهٔ دارای قالب درست متعلق به سازمانی ناموجود، یا یک Request بدون Token، درخت ساخته می‌شود و سپس Guardها Request را رد می‌کنند. سقف تعداد درخت‌ها جلوی رشد بی‌رویهٔ چنین درخت‌هایی را می‌گیرد.
- **درخت یک Cache است، نه مرز Authorization.** همچنان `OrganizationGuard` از روی همان Route Parameter خوانده‌شده توسط Strategy تصمیم می‌گیرد آیا فراخوانی‌کننده مجاز به استفاده از سازمان هست یا نه. هر دو باید یک Parameter یکسان را بخوانند: اگر Strategy همهٔ سازمان‌ها را در یک درخت واحد قرار دهد، Test مربوط به Tenant در پایان این آموزش شکست می‌خورد، زیرا Bob پروژهٔ Acme را از طریق URL متعلق به Globex می‌خواند که عضویتش در Globex اجازهٔ استفاده از آن را به او می‌دهد.
- **هیچ چیز متعلق به یک کاربر یا یک Request وارد یک Durable Provider نمی‌شود.** همهٔ Requestهای سازمان از یک Instance مشترک استفاده می‌کنند، بنابراین هر Field تنظیم‌شده توسط یک Request، توسط Request بعدی خوانده می‌شود، صرف‌نظر از اینکه چه کسی آن را فرستاده است. کاربر را به‌عنوان آرگومان بگیرید، همان‌طور که `remove()` شناسهٔ کنشگر را از `@CurrentUser()` می‌گیرد که حتی در یک Durable Controller، Request در حال پردازش را می‌خواند. در یک Request-Scoped Provider غیر Durable، `REQUEST` خود HTTP Request است که Fieldهای Payload روی آن تنظیم شده‌اند، اما Constructor آن نیز پیش از Guardها اجرا می‌شود: `request.user` در Constructor هنوز خالی است، اما وقتی Handler متدی را فراخوانی می‌کند، مقدار آن از قبل تنظیم شده است.

با یک پایگاه‌دادهٔ واحد، ارسال شناسه مانند بخش قبل Queryها را به همان اندازه محدود نگه می‌دارد و همهٔ Providerها را Singleton حفظ می‌کند. استفاده از درخت Durable زمانی به‌صرفه است که هر سازمان به یک Object اختصاصی نیاز داشته باشد و بهتر باشد آن را فقط یک بار بسازید، مانند یک Connection Pool به پایگاه‌دادهٔ اختصاصی آن سازمان که در همان Constructor ساخته می‌شود.

#### هرگز آخرین Owner را از دست ندهید

Ownerها و Adminها اعضا را مدیریت می‌کنند. قواعد:

- Adminها نقش Memberها و Adminها را تغییر می‌دهند و آن‌ها را حذف می‌کنند. فقط Ownerها می‌توانند نقش Owner را به کسی بدهند، نقش یک Owner را تغییر دهند یا او را حذف کنند.
- یک سازمان همیشه دست‌کم یک Owner دارد.

قاعدهٔ دوم بخش دشوار کار است. راه ساده این است که تعداد Ownerها را بشماریم و تنها در صورتی نقش یک Owner را تنزل دهیم که سازمان دست‌کم دو Owner داشته باشد. اگر دو Owner هم‌زمان کناره‌گیری کنند، هر دو تعداد Ownerها را دو می‌بینند، هر دو تنزل مقام انجام می‌شود و سازمان بدون Owner می‌ماند. یک `UPDATE` شرطی با شمارش در بند `WHERE` آن نیز کمکی نمی‌کند: دو دستور ردیف‌های متفاوتی را به‌روزرسانی می‌کنند، بنابراین هیچ‌یک منتظر دیگری نمی‌ماند و نتیجهٔ شمارش برای هر دو همچنان دو Owner است. یک [Test](/tutorials/multi-tenant-saas#test-it) در پایان این آموزش ده رقابت این‌چنینی را اجرا می‌کند: بدون Lock زیر، نه یا ده سازمان از ده سازمان در هر اجرا بدون Owner می‌ماندند.

راه‌حل این است که پیش از دست زدن به عضویت‌های یک سازمان، Lock ردیف خود سازمان را بگیریم. در این صورت تغییرات عضویت‌های یک سازمان یکی‌یکی اجرا می‌شوند و هر کدام آنچه را قبلی Commit کرده می‌بیند:

```typescript
@@filename(src/organizations/members.service)
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, exists, ne, or, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { alias } from 'drizzle-orm/pg-core';
import { audit } from '../audit/audit.js';
import { memberships, organizations, users } from '../database/schema.js';
import type { Membership, Role } from './membership.js';

const others = alias(memberships, 'others');

@Injectable()
export class MembersService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  findAll(orgId: string) {
    return this.db
      .select({ userId: users.id, email: users.email, role: memberships.role, joinedAt: memberships.createdAt })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.orgId, orgId))
      .orderBy(asc(users.email));
  }

  changeRole(actor: Membership, userId: string, role: Role) {
    return this.db.transaction(async (tx) => {
      const manager = await this.lock(tx, actor);
      if (role === 'owner' && manager.role !== 'owner') {
        throw new ForbiddenException('Only owners can make owners');
      }
      const [member] = await tx
        .update(memberships)
        .set({ role })
        .where(
          and(
            this.manageable(manager, userId),
            // Demoting an owner needs another owner to stay.
            role === 'owner' ? undefined : this.leavesAnOwner(tx),
          ),
        )
        .returning();
      if (!member) {
        return this.refuse(tx, manager, userId);
      }
      await audit(tx, {
        orgId: actor.orgId,
        actorId: actor.userId,
        action: 'member.role_changed',
        data: { userId, role },
      });
      return member;
    });
  }

  remove(actor: Membership, userId: string) {
    return this.db.transaction(async (tx) => {
      const manager = await this.lock(tx, actor);
      const [member] = await tx
        .delete(memberships)
        .where(and(this.manageable(manager, userId), this.leavesAnOwner(tx)))
        .returning();
      if (!member) {
        return this.refuse(tx, manager, userId);
      }
      await audit(tx, { orgId: actor.orgId, actorId: actor.userId, action: 'member.removed', data: { userId } });
    });
  }

  /**
   * Locks the organization's row until the transaction ends, so changes to its
   * memberships run one at a time, each seeing the one before it. Returns the
   * actor's membership as it is now: the guard read it before the lock.
   */
  private async lock(tx: Pick<NodePgDatabase, 'select'>, actor: Membership): Promise<Membership> {
    await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.id, actor.orgId))
      .for('update');
    // A statement of its own, so it sees what committed while it waited for the lock.
    const [current] = await tx
      .select({ role: memberships.role })
      .from(memberships)
      .where(and(eq(memberships.orgId, actor.orgId), eq(memberships.userId, actor.userId)));
    if (!current) {
      throw new NotFoundException('Organization not found');
    }
    if (current.role === 'member') {
      throw new ForbiddenException('Requires the admin role');
    }
    return { ...actor, role: current.role };
  }

  /** The member's row, if the actor may change it: admins change admins and members, owners anyone. */
  private manageable(actor: Membership, userId: string) {
    return and(
      eq(memberships.orgId, actor.orgId),
      eq(memberships.userId, userId),
      actor.role === 'owner' ? undefined : ne(memberships.role, 'owner'),
    );
  }

  /** True unless the row is the organization's last owner. */
  private leavesAnOwner(tx: Pick<NodePgDatabase, 'select'>) {
    return or(
      ne(memberships.role, 'owner'),
      exists(
        tx
          .select({ one: sql`1` })
          .from(others)
          .where(
            and(eq(others.orgId, memberships.orgId), eq(others.role, 'owner'), ne(others.userId, memberships.userId)),
          ),
      ),
    );
  }

  /** Why a change matched no row: 404, 403 or 409. */
  private async refuse(tx: Pick<NodePgDatabase, 'select'>, actor: Membership, userId: string): Promise<never> {
    const [member] = await tx
      .select({ role: memberships.role })
      .from(memberships)
      .where(and(eq(memberships.orgId, actor.orgId), eq(memberships.userId, userId)));
    if (!member) {
      throw new NotFoundException('Member not found');
    }
    if (member.role === 'owner' && actor.role !== 'owner') {
      throw new ForbiddenException('Only owners can change owners');
    }
    throw new ConflictException('An organization needs at least one owner');
  }
}
```

- **`lock()` در هر تغییر عضویت اول اجرا می‌شود.** دستور `SELECT ... FOR UPDATE` روی ردیف سازمان باعث می‌شود تغییر دوم روی همان سازمان تا Commit شدن تغییر اول منتظر بماند. تنها تغییرات عضویت این Lock را می‌گیرند و آن هم تنها برای سازمان خودشان: خواندن‌ها، نوشتن‌های پروژه و سایر سازمان‌ها منتظر نمی‌مانند.
- **نقش کنشگر دوباره تحت Lock خوانده می‌شود.** Guard آن را هنگام شروع Request خوانده است و ممکن است تغییر دیگری از آن زمان نقش کنشگر را تنزل داده یا او را حذف کرده باشد. اگر به نقشی که Guard در ابتدای Request خوانده بود تکیه می‌کردیم، در سازمانی با سه Owner، Ada می‌توانست Bob را حذف کند و هم‌زمان Bob می‌توانست نقش Ada را تنزل دهد و هر دو موفق می‌شدند، هرچند هیچ‌یک از دو ترتیب اجرا چنین اجازه‌ای نمی‌دهد. در سطح Isolation پیش‌فرض PostgreSQL، هر دستور داده‌های Commit شده پیش از شروع خود را می‌بیند، بنابراین پس از گرفتن Lock، نتیجهٔ تغییر قبلی که Lock را در اختیار داشت، قابل مشاهده است. کنشگری که دیگر Admin یا Owner نیست پاسخ 403 می‌گیرد و کسی که دیگر عضو نیست پاسخ 404.
- **قواعد مربوط به هدف در بند `WHERE` دستور قرار دارند**: نقش فعلی آن و اینکه آیا Owner دیگری باقی می‌ماند یا نه. دستور `UPDATE` نیز پس از اعطای Lock شروع می‌شود، بنابراین وقتی دو Owner هم‌زمان کناره‌گیری کنند، Subquery دومی تنزل مقام اولی را می‌بیند و تنزل مقام دوم هیچ ردیفی را تغییر نمی‌دهد.
- **هیچ ردیفی تغییر نکرد: `refuse()` دلیل آن را می‌گوید** و تحت همان Lock می‌خواند: 404 وقتی کاربر عضو نباشد، 403 وقتی یک Admin بخواهد نقش یک Owner را تغییر دهد یا او را حذف کند و 409 وقتی تغییر باعث شود سازمان بدون Owner بماند.
- **ورودی Audit تنها زمانی نوشته می‌شود که ردیفی تغییر کرده باشد**، توسط همان Transaction. یک تغییر ردشده چیزی ثبت نمی‌کند و اگر نوشتن ورودی شکست بخورد، تغییر همراه با آن Rollback می‌شود.

```typescript
@@filename(src/organizations/members.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentMembership, MinRole, type Membership } from './membership.js';
import { MembersService } from './members.service.js';
import { OrganizationGuard } from './organization.guard.js';
import { changeRoleSchema, type ChangeRoleDto } from './organizations.schemas.js';

const userId = { schema: z.uuid() };

@UseGuards(OrganizationGuard)
@Controller('orgs/:orgId/members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  findAll(@CurrentMembership() { orgId }: Membership) {
    return this.membersService.findAll(orgId);
  }

  @MinRole('admin')
  @Patch(':userId')
  changeRole(
    @CurrentMembership() actor: Membership,
    @Param('userId', userId) id: string,
    @Body({ schema: changeRoleSchema }) { role }: ChangeRoleDto,
  ) {
    return this.membersService.changeRole(actor, id, role);
  }

  @MinRole('admin')
  @Delete(':userId')
  @HttpCode(204)
  remove(@CurrentMembership() actor: Membership, @Param('userId', userId) id: string) {
    return this.membersService.remove(actor, id);
  }
}
```

هر دو Controller و هر دو Service را در Organizations Module ثبت کنید:

```typescript
@@filename(src/organizations/organizations.module)
import { Module } from '@nestjs/common';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { OrganizationsService } from './organizations.service.js';

@Module({
  controllers: [OrganizationsController, MembersController],
  providers: [OrganizationsService, MembersService],
})
export class OrganizationsModule {}
```

#### دعوت اعضا از طریق ایمیل

یک Admin فردی را با نشانی ایمیل او دعوت می‌کند. ایمیل دعوت حاوی لینکی با یک Token است و دنبال کردن آن کاربر واردشده را به سازمان اضافه می‌کند. [`@nestjs/mail`](/application/mail) آن را ارسال می‌کند. Root Module، `MailModule` را با `LogMailTransport` ثبت کرده است که به‌جای ارسال، هر ایمیل را همراه با لینک‌های آن Log می‌کند. در محیط Production به SMTP یا یک API ایمیل بروید، همان‌طور که بخش [ارسال در Production](/application/mail#send-in-production) نشان می‌دهد؛ Module هنگام راه‌اندازی، وقتی `NODE_ENV` برابر `production` و Transport مخصوص توسعه باشد، هشدار می‌دهد.

یک کلاس Mail دعوت‌نامه را Render می‌کند. آن‌قدر کوچک است که بتوان آن را به‌صورت Inline با Tagged Template `html` نوشت که هر مقدار درج‌شده را Escape می‌کند، بنابراین نام سازمانی مثل `<b>Acme</b>` به‌صورت متن به دست گیرنده می‌رسد، نه Markup:

```typescript
@@filename(src/invitations/invitation.mail)
import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';

export interface InvitationMailData {
  organization: string;
  invitedBy: string;
  url: string;
}

@Injectable()
export class InvitationMail implements Mailable<InvitationMailData> {
  render({ organization, invitedBy, url }: InvitationMailData) {
    return {
      subject: `Join ${organization}`,
      // `html` escapes every value: an organization named <script> stays text.
      html: html`
        <p>${invitedBy} invited you to join ${organization}.</p>
        <p><a href="${url}">Accept the invitation</a></p>
        <p>The link works once, within 7 days.</p>
      `,
    };
  }
}
```

یک دعوت‌نامه نشانی ایمیل و نقش را مشخص می‌کند و پذیرش آن، Token را از لینک می‌گیرد:

```typescript
@@filename(src/invitations/invitations.schemas)
import { z } from 'zod';

export const createInvitationSchema = z.object({
  // Stored as users.email is, so the accepting user's address matches it.
  email: z.email().transform((email) => email.normalize('NFC').toLowerCase()),
  // Owners are made, not invited: see PATCH /orgs/:orgId/members/:userId.
  role: z.enum(['admin', 'member']).default('member'),
});
export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().min(1).max(100),
});
export type AcceptInvitationDto = z.infer<typeof acceptInvitationSchema>;
```

Service دعوت‌نامه را ایجاد و ایمیل را ارسال می‌کند، و وقتی کسی بپذیرد Token را مصرف می‌کند:

```typescript
@@filename(src/invitations/invitations.service)
import { createHash, randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Mailer } from '@nestjs/mail';
import { and, eq, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { audit } from '../audit/audit.js';
import type { Env } from '../config.js';
import { invitations, memberships, organizations } from '../database/schema.js';
import type { Membership } from '../organizations/membership.js';
import type { User } from '../users/user.js';
import { InvitationMail } from './invitation.mail.js';
import type { CreateInvitationDto } from './invitations.schemas.js';

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

const columns = {
  id: invitations.id,
  email: invitations.email,
  role: invitations.role,
  expiresAt: invitations.expiresAt,
  createdAt: invitations.createdAt,
};

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class InvitationsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async invite(actor: Membership, inviter: User, { email, role }: CreateInvitationDto) {
    const token = randomBytes(32).toString('base64url');
    const values = { role, tokenHash: hash(token), invitedBy: actor.userId, expiresAt: new Date(Date.now() + TTL_MS) };

    const { invitation, organization } = await this.db.transaction(async (tx) => {
      // Inviting the same address again replaces the token: the earlier link stops working.
      const [invitation] = await tx
        .insert(invitations)
        .values({ ...values, orgId: actor.orgId, email })
        .onConflictDoUpdate({
          target: [invitations.orgId, invitations.email],
          set: { ...values, createdAt: new Date() },
        })
        .returning(columns);
      const [organization] = await tx
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, actor.orgId));
      await audit(tx, { orgId: actor.orgId, actorId: actor.userId, action: 'invitation.sent', data: { email, role } });
      return { invitation, organization };
    });

    // After the commit, never inside the transaction: it would hold its connection
    // and locks for as long as the mail server takes to answer.
    const url = new URL('/invitations/accept', this.config.get('APP_URL', { infer: true }));
    url.searchParams.set('token', token);
    await this.mailer.send(InvitationMail, {
      to: email,
      data: { organization: organization.name, invitedBy: inviter.email, url: url.href },
    });
    return invitation;
  }

  /** Spends the token: the signed-in user joins the organization it was sent for. */
  accept(user: User, token: string) {
    return this.db.transaction(async (tx) => {
      // Taking the invitation is the first statement: of two requests with the same
      // token, one deletes the row and the other finds nothing.
      const [invitation] = await tx
        .delete(invitations)
        .where(
          and(
            eq(invitations.tokenHash, hash(token)),
            // Only for the address it was sent to, so a forwarded link is useless.
            eq(invitations.email, user.email),
            gt(invitations.expiresAt, new Date()),
          ),
        )
        .returning();
      if (!invitation) {
        throw new NotFoundException('Invitation not found or expired');
      }
      // Already a member: keep the role they have.
      const [joined] = await tx
        .insert(memberships)
        .values({ orgId: invitation.orgId, userId: user.id, role: invitation.role })
        .onConflictDoNothing()
        .returning();
      if (joined) {
        await audit(tx, {
          orgId: invitation.orgId,
          actorId: user.id,
          action: 'member.joined',
          data: { invitationId: invitation.id, role: invitation.role },
        });
      }
      const [membership] = await tx
        .select({ orgId: memberships.orgId, userId: memberships.userId, role: memberships.role })
        .from(memberships)
        .where(and(eq(memberships.orgId, invitation.orgId), eq(memberships.userId, user.id)));
      return membership;
    });
  }
}
```

- **Token برابر 32 بایت تصادفی است و تنها SHA-256 آن ذخیره می‌شود.** خود Token تنها در ایمیل وجود دارد و نه هیچ جای دیگر.
- **دعوت دوباره از همان نشانی جایگزین دعوت‌نامهٔ قبلی می‌شود**، با یک Upsert روی سازمان و نشانی. لینک قبلی دیگر کار نمی‌کند، زیرا Hash آن از بین رفته است.
- **ایمیل پس از Commit شدن Transaction ارسال می‌شود.** اگر ایمیل درون Transaction ارسال شود، تا زمان پاسخ Mail Server، این Transaction باز می‌ماند و اتصال و Lockهایش را در اختیار دارد. اگر ارسال شکست بخورد، Client خطا می‌گیرد و دعوت‌نامه وجود دارد، بنابراین دعوت دوباره یک لینک تازه ارسال می‌کند. وقتی ایمیلی هرگز نباید از دست برود، آن را از طریق Outbox ارسال کنید، همان‌طور که بخش [ارسال پس از Commit شدن سفارش](/application/mail#ارسال-پس-از-commit-شدن-سفارش) نشان می‌دهد.
- **در فرایند پذیرش، نخستین دستور یعنی `DELETE ... RETURNING` دعوت‌نامه را حذف می‌کند و برمی‌گرداند.** اگر دو Request با یک Token ارسال شوند، فقط یکی از آن‌ها می‌تواند ردیف را دریافت کند: دومی منتظر Transaction اولی می‌ماند و سپس چیزی پیدا نمی‌کند. Token دقیقاً یک بار مصرف می‌شود، بدون نیاز به علامت‌گذاری به‌عنوان استفاده‌شده.
- **دعوت‌نامه تنها برای همان نشانی است که به آن ارسال شده.** دستور `DELETE` ایمیل کاربر واردشده را نیز تطبیق می‌دهد، بنابراین یک لینک Forward شده به فرد دیگری اجازهٔ پیوستن نمی‌دهد و دعوت‌نامه را نیز مصرف نمی‌کند. دعوت‌نامه‌های منقضی‌شده با چیزی تطابق نمی‌یابند.
- **پذیرش در حالی که از قبل عضو هستید نقشتان را حفظ می‌کند.** `onConflictDoNothing()` عضویت موجود را همان‌گونه که هست نگه می‌دارد، به‌جای اینکه یک Owner را به Member تبدیل کند.

دعوت کردن به نقش Admin نیاز دارد. پذیرش برای هر کاربر واردشده باز است، بنابراین Route آن خارج از `/orgs/:orgId` قرار دارد:

```typescript
@@filename(src/invitations/invitations.controller)
import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { CurrentMembership, MinRole, type Membership } from '../organizations/membership.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import type { User } from '../users/user.js';
import {
  acceptInvitationSchema,
  createInvitationSchema,
  type AcceptInvitationDto,
  type CreateInvitationDto,
} from './invitations.schemas.js';
import { InvitationsService } from './invitations.service.js';

@Controller()
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @UseGuards(OrganizationGuard)
  @MinRole('admin')
  @Post('orgs/:orgId/invitations')
  invite(
    @CurrentMembership() actor: Membership,
    @CurrentUser() user: User,
    @Body({ schema: createInvitationSchema }) dto: CreateInvitationDto,
  ) {
    return this.invitationsService.invite(actor, user, dto);
  }

  // No :orgId and no guard: the user isn't a member yet. The token says which organization.
  @Post('invitations/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: User, @Body({ schema: acceptInvitationSchema }) { token }: AcceptInvitationDto) {
    return this.invitationsService.accept(user, token);
  }
}
```

Controller، Service و کلاس Mail را در Invitations Module ثبت کنید:

```typescript
@@filename(src/invitations/invitations.module)
import { Module } from '@nestjs/common';
import { InvitationMail } from './invitation.mail.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';

@Module({
  controllers: [InvitationsController],
  providers: [InvitationsService, InvitationMail],
})
export class InvitationsModule {}
```

بدنهٔ Request مربوط به `POST /orgs/:orgId/invitations` یک ایمیل دارد، بنابراین Throttler `account` از آموزش JWT آن را به ازای هر نشانی دعوت‌شده و نشانی IP شمارش می‌کند: یک Admin می‌تواند یک نشانی را پنج بار در 15 دقیقه دعوت کند؛ این در عین حال محدودیت معقولی برای تعداد ایمیل‌هایی است که یک صندوق ورودی از شما دریافت می‌کند.

#### امتحان کنید

برنامه را اجرا کنید:

```bash
$ npm run start
```

Ada، Bob و Carol را مانند آموزش JWT ثبت‌نام کنید و Access Tokenهای آن‌ها را نگه دارید (اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"...","expiresIn":900}
$ ADA="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ BOB="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
$ CAROL="Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

Ada سازمان Acme را ایجاد می‌کند و Bob سازمان Globex را. هر یک Owner سازمانی است که ساخته است:

```bash
$ curl localhost:3000/orgs -H "$ADA" --json '{"name":"Acme"}'
{"id":"1a01c225-98f1-405b-8603-91b4598b2862","name":"Acme","createdAt":"2026-11-19T22:02:34.959Z","role":"owner"}
$ curl localhost:3000/orgs -H "$BOB" --json '{"name":"Globex"}'
{"id":"3bde374d-da6b-496b-8ddc-5accb192b6ec","name":"Globex","createdAt":"2026-11-19T22:02:34.999Z","role":"owner"}
$ ACME=1a01c225-98f1-405b-8603-91b4598b2862
$ GLOBEX=3bde374d-da6b-496b-8ddc-5accb192b6ec
```

Ada پروژه‌ای به Acme اضافه می‌کند. برای Bob، Acme وجود ندارد و از طریق Routeهای Globex نیز نمی‌توان پروژهٔ Acme را دید:

```bash
$ curl localhost:3000/orgs/$ACME/projects -H "$ADA" --json '{"name":"Website redesign"}'
{"id":"49b827a9-2fca-403b-bb6e-d31a461fa796","orgId":"1a01c225-98f1-405b-8603-91b4598b2862","name":"Website redesign","description":"","createdAt":"2026-11-19T22:02:35.036Z","updatedAt":"2026-11-19T22:02:35.036Z"}
$ PROJECT=49b827a9-2fca-403b-bb6e-d31a461fa796
$ curl -i localhost:3000/orgs/$ACME/projects -H "$BOB"
HTTP/1.1 404 Not Found
{"message":"Organization not found","error":"Not Found","statusCode":404}
$ curl localhost:3000/orgs/$GLOBEX/projects/$PROJECT -H "$BOB"
{"message":"Project not found","error":"Not Found","statusCode":404}
$ curl localhost:3000/orgs/not-a-uuid/projects -H "$BOB"
{"message":"Organization not found","error":"Not Found","statusCode":404}
```

Ada، Bob را به‌عنوان Admin و Carol را به‌عنوان Member دعوت می‌کند. Response حاوی Token نیست؛ تنها ایمیل آن را دارد:

```bash
$ curl localhost:3000/orgs/$ACME/invitations -H "$ADA" --json '{"email":"bob@example.com","role":"admin"}'
{"id":"7645d709-4b9d-4165-b0d3-f0ebfdd46451","email":"bob@example.com","role":"admin","expiresAt":"2026-11-26T22:02:35.113Z","createdAt":"2026-11-19T22:02:35.114Z"}
$ curl localhost:3000/orgs/$ACME/invitations -H "$ADA" --json '{"email":"carol@example.com"}'
{"id":"ccf6b16b-419d-43ca-b4c0-ddf073b89ffe","email":"carol@example.com","role":"member","expiresAt":"2026-11-26T22:02:35.138Z","createdAt":"2026-11-19T22:02:35.139Z"}
```

Log برنامه هر ایمیل را همراه با بخش متنی آن در سطح `debug` نشان می‌دهد:

```bash
LOG [LogMailTransport] "Join Acme" to bob@example.com
DEBUG [LogMailTransport] ada@example.com invited you to join Acme.

Accept the invitation (http://localhost:5173/invitations/accept?token=CqkmdRyycidnm9PMyB9nxIDoepD3rn0E-b7YctKK6u4)

The link works once, within 7 days.
```

Carol نمی‌تواند از لینک Bob استفاده کند. خود Bob فقط یک بار می‌تواند از آن استفاده کند:

```bash
$ curl localhost:3000/invitations/accept -H "$CAROL" --json '{"token":"CqkmdRyycidnm9PMyB9nxIDoepD3rn0E-b7YctKK6u4"}'
{"message":"Invitation not found or expired","error":"Not Found","statusCode":404}
$ curl localhost:3000/invitations/accept -H "$BOB" --json '{"token":"CqkmdRyycidnm9PMyB9nxIDoepD3rn0E-b7YctKK6u4"}'
{"orgId":"1a01c225-98f1-405b-8603-91b4598b2862","userId":"da02b285-ec5c-419e-a6e4-9efaa8e3d87f","role":"admin"}
$ curl localhost:3000/invitations/accept -H "$BOB" --json '{"token":"CqkmdRyycidnm9PMyB9nxIDoepD3rn0E-b7YctKK6u4"}'
{"message":"Invitation not found or expired","error":"Not Found","statusCode":404}
$ curl localhost:3000/orgs -H "$BOB"
[{"id":"1a01c225-98f1-405b-8603-91b4598b2862","name":"Acme","createdAt":"2026-11-19T22:02:34.959Z","role":"admin"},{"id":"3bde374d-da6b-496b-8ddc-5accb192b6ec","name":"Globex","createdAt":"2026-11-19T22:02:34.999Z","role":"owner"}]
```

Carol دعوت‌نامهٔ خود را به همین شکل می‌پذیرد. به‌عنوان Member، اعضا را می‌بیند و نمی‌تواند کسی را دعوت کند:

```bash
$ curl localhost:3000/orgs/$ACME/members -H "$CAROL"
[{"userId":"e506ea03-5119-42d3-ad94-8c07e4a9f7c5","email":"ada@example.com","role":"owner","joinedAt":"2026-11-19T22:02:34.959Z"},{"userId":"da02b285-ec5c-419e-a6e4-9efaa8e3d87f","email":"bob@example.com","role":"admin","joinedAt":"2026-11-19T22:02:36.215Z"},{"userId":"b25e382d-62c2-47c5-8f58-3680c6af6dc1","email":"carol@example.com","role":"member","joinedAt":"2026-11-19T22:02:36.266Z"}]
$ curl localhost:3000/orgs/$ACME/invitations -H "$CAROL" --json '{"email":"dave@example.com"}'
{"message":"Requires the admin role","error":"Forbidden","statusCode":403}
$ ADA_ID=e506ea03-5119-42d3-ad94-8c07e4a9f7c5
$ BOB_ID=da02b285-ec5c-419e-a6e4-9efaa8e3d87f
$ CAROL_ID=b25e382d-62c2-47c5-8f58-3680c6af6dc1
```

Bob به‌عنوان Admin نمی‌تواند کسی را Owner کند، نقش یک Owner را تغییر دهد یا او را حذف کند. Ada به‌عنوان تنها Owner تا زمانی که Owner دیگری نباشد نمی‌تواند کناره‌گیری کند:

```bash
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$CAROL_ID -H "$BOB" --json '{"role":"owner"}'
{"message":"Only owners can make owners","error":"Forbidden","statusCode":403}
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$ADA_ID -H "$BOB" --json '{"role":"member"}'
{"message":"Only owners can change owners","error":"Forbidden","statusCode":403}
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$ADA_ID -H "$ADA" --json '{"role":"admin"}'
{"message":"An organization needs at least one owner","error":"Conflict","statusCode":409}
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$BOB_ID -H "$ADA" --json '{"role":"owner"}'
{"orgId":"1a01c225-98f1-405b-8603-91b4598b2862","userId":"da02b285-ec5c-419e-a6e4-9efaa8e3d87f","role":"owner","createdAt":"2026-11-19T22:02:36.215Z"}
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$ADA_ID -H "$ADA" --json '{"role":"admin"}'
{"orgId":"1a01c225-98f1-405b-8603-91b4598b2862","userId":"e506ea03-5119-42d3-ad94-8c07e4a9f7c5","role":"admin","createdAt":"2026-11-19T22:02:34.959Z"}
$ curl -X PATCH localhost:3000/orgs/$ACME/members/$BOB_ID -H "$BOB" --json '{"role":"admin"}'
{"message":"An organization needs at least one owner","error":"Conflict","statusCode":409}
```

Bob، که اکنون Owner است، Carol را حذف می‌کند و Ada به‌عنوان Admin پروژه را حذف می‌کند (هر دو پاسخ `204 No Content` می‌دهند). Audit Log همهٔ تغییرات را به ترتیب از جدیدترین به قدیمی‌ترین دارد و هیچ چیز برای Requestهای ردشده ثبت نکرده است:

```bash
$ curl -X DELETE localhost:3000/orgs/$ACME/members/$CAROL_ID -H "$BOB"
$ curl -X DELETE localhost:3000/orgs/$ACME/projects/$PROJECT -H "$ADA"
$ curl -s localhost:3000/orgs/$ACME/audit-events -H "$BOB" | jq -c '.[] | {action, data}'
{"action":"project.deleted","data":{"name":"Website redesign","projectId":"49b827a9-2fca-403b-bb6e-d31a461fa796"}}
{"action":"member.removed","data":{"userId":"b25e382d-62c2-47c5-8f58-3680c6af6dc1"}}
{"action":"member.role_changed","data":{"role":"admin","userId":"e506ea03-5119-42d3-ad94-8c07e4a9f7c5"}}
{"action":"member.role_changed","data":{"role":"owner","userId":"da02b285-ec5c-419e-a6e4-9efaa8e3d87f"}}
{"action":"member.joined","data":{"role":"member","invitationId":"ccf6b16b-419d-43ca-b4c0-ddf073b89ffe"}}
{"action":"member.joined","data":{"role":"admin","invitationId":"7645d709-4b9d-4165-b0d3-f0ebfdd46451"}}
{"action":"invitation.sent","data":{"role":"member","email":"carol@example.com"}}
{"action":"invitation.sent","data":{"role":"admin","email":"bob@example.com"}}
{"action":"organization.created","data":{"name":"Acme"}}
```

هر ورودی همچنین دارای `id`، `orgId`، `actorId` فرد انجام‌دهندهٔ تغییر و `createdAt` است.

#### Test کردن

تضمین‌هایی که اینجا اهمیت دارند دربارهٔ Tenantها و رقابت‌ها هستند: عضو یک سازمان هیچ چیز از سازمان دیگری دریافت نمی‌کند، یک دعوت‌نامه تنها یک بار مصرف می‌شود و دو Owner نمی‌توانند هم‌زمان کناره‌گیری کنند و سازمانی بدون Owner باقی بگذارند. یک پایگاه‌دادهٔ درون‌فرایندی مانند PGlite تنها یک اتصال دارد که در آن Requestها هرگز واقعاً با هم رقابت نمی‌کنند، بنابراین این Testها روی یک PostgreSQL Server واقعی و از طریق یک Connection Pool اجرا می‌شوند و `app.inject()` Requestهایی را به‌صورت هم‌زمان ارسال می‌کند. Mail Transport با `InMemoryMailTransport` جایگزین می‌شود که ایمیل‌های دریافتی را نگه می‌دارد تا Test بتواند لینک داخل دعوت‌نامه را دنبال کند (بخش [Test کردن](/application/mail#testing) در فصل ایمیل را ببینید):

```typescript
@@filename(test/organizations.e2e-spec)
import { fileURLToPath } from 'node:url';
import { Logger } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { auditEvents, memberships } from '../src/database/schema.js';

// A real PostgreSQL with a pool, so concurrent requests really race.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('SaaS API (e2e)', () => {
  const db = drizzle({ client: new Pool({ connectionString: url, max: 20 }) });
  const mailbox = new InMemoryMailTransport();
  let app: NestNodeApplication;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await db.execute(sql`TRUNCATE users, organizations, refresh_tokens CASCADE`);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      // Keeps the mails, so the test can follow the invitation link.
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  afterAll(() => app.close()); // closes the pool too

  let clients = 0;

  /** Signs a user up, and returns their id and a function that sends requests as them. */
  async function signUp(name: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email: `${name}@example.com`, password: 'correct horse battery' },
      // Sign-up is rate-limited per IP address: each user gets one of their own.
      remoteAddress: `10.0.0.${++clients}`,
    });
    const headers = { authorization: `Bearer ${res.json<{ accessToken: string }>().accessToken}` };
    const me = await app.inject({ method: 'GET', url: '/me', headers });
    const send = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
      app.inject({ method, url, headers, payload });
    return { id: me.json<{ id: string }>().id, send };
  }

  async function createOrganization(owner: Awaited<ReturnType<typeof signUp>>, name: string) {
    const res = await owner.send('POST', '/orgs', { name });
    expect(res.statusCode).toBe(201);
    return res.json<{ id: string }>().id;
  }

  it("keeps each organization's data to its members", async () => {
    const ada = await signUp('ada');
    const bob = await signUp('bob');
    const acme = await createOrganization(ada, 'Acme');
    const globex = await createOrganization(bob, 'Globex');
    const project = (await ada.send('POST', `/orgs/${acme}/projects`, { name: 'Roadmap' })).json<{ id: string }>();

    // Through Acme's routes: Bob isn't a member, so Acme doesn't exist for him.
    for (const path of ['/members', '/projects', `/projects/${project.id}`, '/audit-events']) {
      expect((await bob.send('GET', `/orgs/${acme}${path}`)).statusCode).toBe(404);
    }
    // Through his own organization's routes: the WHERE clause doesn't find Acme's project.
    expect((await bob.send('GET', `/orgs/${globex}/projects/${project.id}`)).statusCode).toBe(404);
    expect((await bob.send('DELETE', `/orgs/${globex}/projects/${project.id}`)).statusCode).toBe(404);
    expect((await bob.send('GET', '/orgs/not-a-uuid/projects')).statusCode).toBe(404);

    expect((await ada.send('GET', `/orgs/${acme}/projects/${project.id}`)).json()).toMatchObject({ name: 'Roadmap' });
  });

  /** The organizations a ProjectsService was created for, while `run` ran. */
  async function projectsServicesCreated(run: () => Promise<unknown>) {
    const log = vi.spyOn(Logger.prototype, 'log');
    try {
      await run();
      return log.mock.calls.map(([message]) => String(message)).filter((m) => m.startsWith('Created for organization'));
    } finally {
      log.mockRestore();
    }
  }

  it('builds one ProjectsService per organization, and reuses it', async () => {
    const ada = await signUp('ada-durable');
    const initech = await createOrganization(ada, 'Initech');

    const created = await projectsServicesCreated(() =>
      Promise.all(Array.from({ length: 5 }, () => ada.send('GET', `/orgs/${initech}/projects`))),
    );

    expect(created).toEqual([`Created for organization ${initech}`]);
  });

  it("never serves one organization's requests from another's instance", async () => {
    const ada = await signUp('ada-two-orgs');
    const [hooli, piedPiper] = await Promise.all([
      createOrganization(ada, 'Hooli'),
      createOrganization(ada, 'Pied Piper'),
    ]);

    // Interleaved, at the same time: five projects in each organization.
    const created = await projectsServicesCreated(() =>
      Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          ada.send('POST', `/orgs/${i % 2 ? piedPiper : hooli}/projects`, { name: `Project ${i}` }),
        ),
      ),
    );

    expect(created.sort()).toEqual([hooli, piedPiper].sort().map((id) => `Created for organization ${id}`));
    for (const orgId of [hooli, piedPiper]) {
      const list = (await ada.send('GET', `/orgs/${orgId}/projects`)).json<{ orgId: string }[]>();
      expect(list).toHaveLength(5);
      expect(list.every((project) => project.orgId === orgId)).toBe(true);
    }
  });

  it('invites by email, with a link that works once, for its recipient only', async () => {
    const ada = await signUp('ada-inviter');
    const carol = await signUp('carol');
    const dave = await signUp('dave');
    const acme = await createOrganization(ada, 'Acme');

    expect((await ada.send('POST', `/orgs/${acme}/invitations`, { email: 'carol@example.com' })).statusCode).toBe(201);
    const mail = mailbox.assertSent({ to: 'carol@example.com', subject: 'Join Acme' });
    const token = mail.link('/invitations/accept').searchParams.get('token');

    // Someone the link was forwarded to can't use it.
    expect((await dave.send('POST', '/invitations/accept', { token })).statusCode).toBe(404);
    // Accepted twice at once: one request spends the token.
    const results = await Promise.all([1, 2].map(() => carol.send('POST', '/invitations/accept', { token })));
    expect(results.map((res) => res.statusCode).sort()).toEqual([200, 404]);

    expect((await carol.send('GET', `/orgs/${acme}/projects`)).statusCode).toBe(200);
    // A member doesn't invite, delete projects or change roles.
    expect((await carol.send('POST', `/orgs/${acme}/invitations`, { email: 'eve@example.com' })).statusCode).toBe(403);
    expect((await carol.send('PATCH', `/orgs/${acme}/members/${carol.id}`, { role: 'admin' })).statusCode).toBe(403);
  });

  it('never leaves an organization without an owner', async () => {
    const ada = await signUp('ada-owner');
    const bob = await signUp('bob-owner');
    // Ten organizations, each with two owners who step down at the same moment.
    const orgs = await Promise.all(Array.from({ length: 10 }, (_, i) => createOrganization(ada, `Org ${i}`)));
    await db.insert(memberships).values(orgs.map((orgId) => ({ orgId, userId: bob.id, role: 'owner' as const })));

    const results = await Promise.all(
      orgs.flatMap((orgId) => [
        ada.send('PATCH', `/orgs/${orgId}/members/${ada.id}`, { role: 'admin' }),
        bob.send('PATCH', `/orgs/${orgId}/members/${bob.id}`, { role: 'admin' }),
      ]),
    );

    for (const [i, orgId] of orgs.entries()) {
      expect([results[2 * i].statusCode, results[2 * i + 1].statusCode].sort()).toEqual([200, 409]);
      const owners = await db
        .select()
        .from(memberships)
        .where(and(eq(memberships.orgId, orgId), eq(memberships.role, 'owner')));
      expect(owners).toHaveLength(1);
      // The refused demotion wrote nothing to the audit log.
      const changes = await db
        .select()
        .from(auditEvents)
        .where(and(eq(auditEvents.orgId, orgId), eq(auditEvents.action, 'member.role_changed')));
      expect(changes).toHaveLength(1);
    }
  });
  it('lets only current owners change owners', async () => {
    const ada = await signUp('ada-third');
    const bob = await signUp('bob-third');
    const carol = await signUp('carol-third');
    // Ten organizations with three owners each. Ada removes Bob while Bob demotes Ada.
    const orgs = await Promise.all(Array.from({ length: 10 }, (_, i) => createOrganization(ada, `Trio ${i}`)));
    await db
      .insert(memberships)
      .values(orgs.flatMap((orgId) => [bob.id, carol.id].map((userId) => ({ orgId, userId, role: 'owner' as const }))));

    const results = await Promise.all(
      orgs.flatMap((orgId) => [
        ada.send('DELETE', `/orgs/${orgId}/members/${bob.id}`),
        bob.send('PATCH', `/orgs/${orgId}/members/${ada.id}`, { role: 'member' }),
      ]),
    );

    // Whichever ran second was no longer allowed to: Bob had been removed, or Ada demoted.
    for (const [i] of orgs.entries()) {
      const statuses = [results[2 * i].statusCode, results[2 * i + 1].statusCode];
      expect(statuses.filter((status) => status < 300)).toHaveLength(1);
    }
  });
});
```

- **Test مربوط به Tenant هر دو راه ورود را امتحان می‌کند.** از طریق URLهای Acme، Guard جلوی Bob را می‌گیرد. از طریق URLهای سازمان خودش، Guard به او اجازهٔ ورود می‌دهد و تنها بند `WHERE` میان او و پروژهٔ Acme قرار دارد.
- **Testهای Durable Provider تعداد Serviceهای ساخته‌شده را می‌شمارند**، با Spy روی `Logger`: با پنج Request برای یک سازمان تنها یک Service ساخته می‌شود. با ده Request یکی‌درمیان برای دو سازمان، برای هر سازمان یک Service ساخته می‌شود و پروژه‌های هر سازمان نیز از دیگری جدا می‌مانند. `ProjectsService` را Request-Scoped اما غیر Durable کنید؛ هر دو Test شکست می‌خورند، چون برای هر Request یک Service ساخته می‌شود.
- **Testهای Race ده رقابت را هم‌زمان اجرا می‌کنند**، دو Request به ازای هر سازمان. در اولی، هر دو Owner برای کناره‌گیری اقدام می‌کنند؛ سپس Test پایگاه‌داده را بررسی می‌کند: در هر کدام یک Owner باقی مانده و برای یک تنزل مقامی که رخ داده یک ورودی Audit ثبت شده است. در دومی، Ada، Bob را حذف می‌کند در حالی که Bob نقش Ada را تنزل می‌دهد و Carol سومین Owner است، بنابراین تنها خواندن مجدد نقش کنشگر می‌تواند جلوی Request دوم را بگیرد.
- **عضویت‌های Owner اضافی مستقیماً درج می‌شوند** تا رقابت‌ها در یک دستور آماده شوند. هر آنچه Testها بررسی می‌کنند از طریق API عبور می‌کند.

یک پایگاه‌دادهٔ اختصاصی بسازید، زیرا Testها جدول‌ها را خالی می‌کنند، و آن‌ها را اجرا کنید. [Test مربوط به Refresh Token Store](/tutorials/rest-api-jwt-authentication#test-it) از آموزش JWT اینجا بدون تغییر صدق می‌کند و هر دو فایل جدول‌های یک پایگاه‌دادهٔ واحد را خالی می‌کنند، پس آن‌ها را یکی پس از دیگری اجرا کنید:

```bash
$ docker exec saas-db psql -U postgres -c "CREATE DATABASE saas_test"
$ TEST_DATABASE_URL=postgres://postgres:saas@localhost:5432/saas_test npm run test:e2e -- --no-file-parallelism

 Test Files  2 passed (2)
      Tests  11 passed (11)
```

`FOR UPDATE` را از `lock()` حذف کنید؛ هر دو Test مربوط به Race شکست می‌خورند: هر دو Owner کناره‌گیری می‌کنند و نه یا ده سازمان از ده سازمان بدون Owner باقی می‌مانند. Lock را نگه دارید اما به‌جای نقشی که `lock()` می‌خواند از نقشی استفاده کنید که Guard خوانده است؛ Test دوم شکست می‌خورد: Bob حذف می‌شود، اما همچنان می‌تواند نقش Ada را تنزل دهد.

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا هم صدق می‌کند. به‌طور خاص برای یک Backend از نوع Multi-Tenant:

- **هر Query متعلق به Tenant را به شناسهٔ سازمان مقید کنید.** قاعده در این آموزش این است که شناسه از عضویت بارگذاری‌شده توسط Guard، یا از یک Durable Provider ساخته‌شده برای Route Parameter بررسی‌شده توسط Guard می‌آید و در بند `WHERE` هر دستور قرار می‌گیرد. Queryهای جدید را از این نظر بازبینی کنید و برای هر Resource جدید یک Test مانند Test مربوط به Tenant در بالا نگه دارید.
- **Row-Level Security را به‌عنوان خط دفاع دوم در نظر بگیرید.** PostgreSQL می‌تواند با یک Policy روی ستون `org_id` دسترسی به ردیف‌های سایر Tenantها را حتی برای Query فاقد بند `WHERE` مسدود کند. این Policy مقداری را می‌خواند که کد شما در هر Transaction تنظیم می‌کند (`set_config('app.org_id', ..., true)`). Superuserها آن را دور می‌زنند و مالک یک جدول نیز همین‌طور، مگر اینکه جدول آن را اجباری کند؛ بنابراین برنامه در این حالت با نقش اختصاصی خودش متصل می‌شود. بخش [Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) را ببینید.
- **Rate Limit به ازای هر Tenant را پس از بررسی عضویت اعمال کنید، نه پیش از آن.** Guard مربوط به Throttler سراسری است، بنابراین پیش از `OrganizationGuard` و پیش از Authentication اجرا می‌شود. یک Throttler Tracker کلیدگذاری‌شده با `:orgId` موجود در URL به هر کسی، عضو یا غیرعضو، اجازه می‌دهد سهمیهٔ یک سازمان را مصرف کند. شمارش به ازای هر سازمان را جایی انجام دهید که عضویت مشخص است: در Guard یا در یک Service، با یک Store مشترک میان همهٔ Instanceها.
- **دعوت‌نامه‌ها را با یک Transport واقعی و در جایی که نباید از دست بروند از طریق Outbox ارسال کنید.** `LogMailTransport` لینک‌های دعوت را در Logها می‌نویسد؛ Logها منتقل و نگهداری می‌شوند، بنابراین تنها برای محیط توسعه است. بخش‌های [ارسال در Production](/application/mail#send-in-production) و [ارسال پس از Commit شدن سفارش](/application/mail#ارسال-پس-از-commit-شدن-سفارش) را ببینید.
- **دعوت‌نامه‌های منقضی‌شده را حذف کنید.** این دعوت‌نامه‌ها در فرایند پذیرش نادیده گرفته می‌شوند، اما در جدول باقی می‌مانند. یک Job روزانه که با [`@nestjs/schedule`](/application/task-scheduling) ردیف‌هایی را حذف کند که زمان `expires_at` آن‌ها گذشته است کافی است.
- **Audit Log را به‌صورت Append-Only نگه دارید.** هیچ بخشی در برنامه رویدادهای Audit را به‌روزرسانی یا حذف نمی‌کند. به نقش پایگاه‌دادهٔ برنامه تنها مجوزهای `INSERT` و `SELECT` روی `audit_events` بدهید تا یک Bug یا اتصال سرقت‌شده نیز نتواند تاریخچه را بازنویسی کند.
- **Transactionهای عضویت را کوتاه نگه دارید.** آن‌ها تا زمان Commit، Lock سازمان را نگه می‌دارند. در این Transactionها فقط برای دریافت پاسخ از پایگاه‌داده منتظر می‌مانیم و ایمیل دعوت پس از Commit ارسال می‌شود؛ همین رویه را حفظ کنید.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) هر Request را همراه با Trace مربوط به Spanهای آن، از جمله دستورهای SQL، ثبت می‌کند. برای دیدن اینکه کدام کاربران و Tenantها تحت تأثیر قرار گرفته‌اند، گزینهٔ `getUserId` آن نمای **Users** را با فعالیت به ازای هر کاربر پر می‌کند (بخش [نسبت دادن کاربران به Telemetry](/observability/sdk#associating-users-with-telemetry) را ببینید)، و یک Tag روی Span مربوط به Request، که با `TracerService` اضافه می‌شود، شناسهٔ سازمان را در Dashboard قابل‌مشاهده می‌کند (بخش [Tagها و Attributeهای سفارشی](/observability/sdk#tagها-و-attributeهای-سفارشی) را ببینید).

#### گام‌های بعدی

- به نقش‌ها مجوزهای دقیق‌تر، Record به Record، بدهید: [Authorization](/security/authorization).
- دعوت‌نامه را از طریق یک Queue، همراه با Retryها و خارج از Request ارسال کنید: [ایمیل](/application/mail) و [Queueها](/application/queues).
- به اعضا اجازه دهید با Google یا با Microsoft Directory شرکتشان وارد شوند: [Authentication](/security/authentication#authentication).
- فعالیت به ازای هر Tenant، Routeهای کند و خطاها را در محیط Production ببینید: [Observability](/observability/overview).
- روی همین پایه یک Backend فروشگاه اینترنتی بسازید: [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend).
