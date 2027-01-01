### ساخت یک Backend چت بلادرنگ در Node.js

یک Backend چت بلادرنگ در Node.js با NestJS و Socket.IO بسازید: WebSocketهای احراز هویت‌شده، Roomها، تاریخچهٔ پیام‌ها در PostgreSQL و وضعیت Presence.

این چت دارای Roomهایی با اعضا، پیام‌هایی که به‌صورت زنده از طریق WebSocket می‌رسند و در PostgreSQL ذخیره می‌شوند، تاریخچه‌ای که Clientها از طریق REST صفحه‌به‌صفحه مرور می‌کنند، و نشانگرهای Presence و «در حال نوشتن» است. یک Backend چت تا زمانی ساده به نظر می‌رسد که بپرسید در حالت‌های مرزی چه رخ می‌دهد: کاربری که یک Room را ترک می‌کند در حالی که هنوز یک تب باز دارد، پیامی که Broadcast می‌شود و سپس هنگام راه‌اندازی مجدد از دست می‌رود، انقضای Token در میانهٔ یک اتصال، یا ارسال هزار پیام در ثانیه توسط یک Client. این آموزش بر همین موارد تمرکز دارد.

در پایان، این API کارهای زیر را انجام می‌دهد:

- اتصال‌های [Socket.IO](https://socket.io/) را که با همان Access Tokenهای Routeهای REST احراز هویت شده‌اند می‌پذیرد و هر اتصال را هنگام انقضای Token آن می‌بندد.
- هر پیام را پیش از Broadcast در PostgreSQL ذخیره می‌کند و در هر پیام، عضویت فرستنده در Room را در همان دستور ذخیره‌سازی بررسی می‌کند.
- هر پیامی را که Client ارسال می‌کند با یک Zod Schema اعتبارسنجی می‌کند و به موارد ردشده با یک Status Code پاسخ می‌دهد که Client می‌تواند بر اساس آن اقدام کند.
- تاریخچهٔ یک Room را از طریق REST، صفحه‌به‌صفحه و با Keyset Pagination ارائه می‌دهد.
- نشان می‌دهد چه کسانی Room را باز کرده‌اند و چه کسی در حال نوشتن است.
- سرعت ارسال پیام به ازای هر کاربر را محدود می‌کند.
- همهٔ این موارد را در End-to-End Testها با Clientهای واقعی Socket.IO و روی یک Server در حال Listen اثبات می‌کند.

این آموزش از API بخش [ساخت REST API با Authentication مبتنی بر JWT](/tutorials/rest-api-jwt-authentication) شروع می‌شود که ورود کاربران را با Access Token و Refresh Token انجام می‌دهد، Requestها را با Zod اعتبارسنجی می‌کند و داده‌های خود را از طریق Drizzle در PostgreSQL نگه می‌دارد. این آموزش آن بخش‌ها را دوباره توضیح نمی‌دهد.

در ادامه، Endpointها و Eventهای WebSocket و بخشی را که هر یک را اضافه می‌کند می‌بینید:

| Endpoint یا Event | بخش |
| --- | --- |
| `POST /auth/sign-up`, `POST /auth/token`, `POST /auth/token/refresh`, `POST /auth/token/revoke`, `GET /me`, `GET /health/live`, `GET /health/ready` | [شروع از JWT API](/tutorials/realtime-chat#شروع-از-jwt-api) |
| `POST /rooms`, `GET /rooms`, `POST /rooms/:id/members`, `DELETE /rooms/:id/members/me`, `GET /rooms/:id/messages` | [ارائهٔ Roomها و تاریخچه از طریق REST](/tutorials/realtime-chat#ارائهٔ-roomها-و-تاریخچه-از-طریق-rest) |
| Eventهای `join`، `leave`، `message` و `typing` ارسالی از Clientها؛ Eventهای `message`، `presence`، `typing` و `exception` ارسالی از Server | [افزودن WebSocket Gateway](/tutorials/realtime-chat#افزودن-websocket-gateway) |

> info **نکته** برنامهٔ تکمیل‌شده همراه با Testها و یک CI Workflow در GitHub با نام [nestjs/example-realtime-chat](https://github.com/nestjs/example-realtime-chat) قرار دارد.

#### شروع از JWT API

پروژه را ایجاد کنید و هر آنچه را در این آموزش استفاده می‌شود نصب کنید. این‌ها پکیج‌های آموزش JWT به‌علاوهٔ [`@nestjs/websockets`](/websockets/gateways) همراه با پلتفرم Socket.IO آن و `socket.io-client` برای Testها هستند:

```bash
$ npm i -g @nestjs/cli
$ nest new chat-api --minimal
$ cd chat-api
$ npm uninstall @nestjs/platform-express @types/express
$ npm i --save @nestjs/platform-node zod @nestjs/config @nestjs/drizzle drizzle-orm@rc pg @nestjs/authentication @nestjs/throttler @nestjs/swagger @nestjs/terminus @nestjs/websockets @nestjs/platform-socket.io socket.io
$ npm i --save-dev drizzle-kit@rc @types/pg @nestjs/testing vitest vite @electric-sql/pglite socket.io-client
```

سپس این فایل‌ها را عیناً از [آموزش تکمیل‌شدهٔ JWT](/tutorials/rest-api-jwt-authentication#sign-users-in-with-jwts) بردارید:

- `src/config.ts`، `src/main.ts`، `drizzle.config.ts` و `vitest.config.e2e.ts`
- همهٔ فایل‌های زیر `src/auth/`، `src/users/` و `src/health/`
- `test/refresh-token.store.e2e-spec.ts`

`src/notes/` و پوشهٔ `drizzle/` مربوط به آموزش JWT را کنار بگذارید: نخستین Migration این برنامه از Schema اختصاصی خودش در بخش بعدی ساخته می‌شود. هر جا نام notes آمده است آن را به chat تغییر دهید: مقدار `realm` در `JwtAuth` (`'chat'`) و عنوان سند OpenAPI در `main.ts`. Script مربوط به Test را به `package.json` اضافه کنید:

```json
"test:e2e": "vitest run --config ./vitest.config.e2e.ts"
```

در پایان، مانند آموزش JWT، URL پایگاه‌داده و یک `JWT_SECRET` را به `.env` اضافه کنید و برای چت یک پایگاه‌دادهٔ اختصاصی بسازید:

```bash
$ docker run -d --name chat-db -e POSTGRES_PASSWORD=chat -e POSTGRES_DB=chat -p 5432:5432 postgres:17
```

URL آن کنار Signing Secret در `.env` قرار می‌گیرد:

```bash
DATABASE_URL=postgres://postgres:chat@localhost:5432/chat
# Generate with: openssl rand -base64 32
JWT_SECRET=
```

#### طراحی Schema

کل Schema در یک فایل قرار دارد. جدول‌های کاربران و Refresh Tokenها همان نسخهٔ آموزش JWT هستند:

```typescript
@@filename(src/database/schema)
import { bigint, boolean, index, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const roomMembers = pgTable(
  'room_members',
  {
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: at('joined_at').notNull().defaultNow(),
  },
  (table) => [
    // Leads with the room: "is this user a member of this room?" is one index lookup.
    primaryKey({ columns: [table.roomId, table.userId] }),
    // For "the rooms of this user".
    index('room_members_user_id_idx').on(table.userId),
  ],
);

export const messages = pgTable(
  'messages',
  {
    // From a sequence, not a UUID: ids grow with time, so "before id X" is a page of history.
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  // Serves the history query: one room's messages, newest first, from any id.
  (table) => [index('messages_room_id_id_idx').on(table.roomId, table.id)],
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

export type Room = typeof rooms.$inferSelect;
export type Message = typeof messages.$inferSelect;
```

- **اعضای یک Room در جدولی نگهداری می‌شوند که کلید اصلی آن ترکیبی از Room و کاربر است.** برای هر پیام، عضویت فرستنده با یک جست‌وجو روی همین Primary Key بررسی می‌شود که ستون اول آن شناسهٔ Room است. Index دوم برای «Roomهای این کاربر» به کار می‌رود.
- **شناسه‌های پیام از یک Sequence می‌آیند**، نه `gen_random_uuid()`. این شناسه‌ها با ذخیره شدن پیام‌ها افزایش می‌یابند، بنابراین «پیام‌های پیش از شناسهٔ 120» محدودهٔ یک صفحه را دقیقاً مشخص می‌کند و مرتب‌سازی بر اساس شناسه معادل مرتب‌سازی بر اساس ترتیب ذخیره در پایگاه‌داده است. UUIDها به این شکل مرتب نمی‌شوند.
- **`(room_id, id)` با هم Index شده‌اند.** Query تاریخچه، پیام‌های یک Room را از یک شناسهٔ مشخص به پایین می‌خواند که تنها یک اسکن از همین Index است، هر قدر هم تاریخچهٔ Room طولانی شود.

Migration را بسازید و اعمال کنید (بخش [Migrationها](/data/drizzle#migrationها) را ببینید):

```bash
$ npx drizzle-kit generate --name=chat
$ npx drizzle-kit migrate
```

#### مدیریت Roomها و اعضا

Schemaهای هر آنچه Clientها از طریق REST و Socket ارسال می‌کنند:

```typescript
@@filename(src/chat/chat.schemas)
import { z } from 'zod';

// Over REST

export const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(100),
});
export type CreateRoomDto = z.infer<typeof createRoomSchema>;

export const addMemberSchema = z.object({
  email: z.email(),
});
export type AddMemberDto = z.infer<typeof addMemberSchema>;

export const historyQuerySchema = z.object({
  // The oldest message id the client has; omit it for the newest page.
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;

// Over the socket

export const roomRefSchema = z.object({
  roomId: z.uuid(),
});
export type RoomRef = z.infer<typeof roomRefSchema>;

export const sendMessageSchema = z.object({
  roomId: z.uuid(),
  body: z.string().trim().min(1).max(4_000),
});
export type SendMessageDto = z.infer<typeof sendMessageSchema>;
```

هر عضو یک Room می‌تواند کاربر دیگری را با ایمیل به آن اضافه کند و هر عضوی می‌تواند آن را ترک کند. Service مانند Notes Service در آموزش JWT شناسهٔ کاربر واردشده را به‌عنوان نخستین آرگومان دریافت می‌کند:

```typescript
@@filename(src/chat/rooms.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { roomMembers, rooms, users, type Room } from '../database/schema.js';

@Injectable()
export class RoomsService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Creates a room with its creator as the first member. */
  create(userId: string, name: string): Promise<Room> {
    return this.db.transaction(async (tx) => {
      const [room] = await tx.insert(rooms).values({ name }).returning();
      await tx.insert(roomMembers).values({ roomId: room.id, userId });
      return room;
    });
  }

  findMine(userId: string): Promise<Room[]> {
    return this.db
      .select({ id: rooms.id, name: rooms.name, createdAt: rooms.createdAt })
      .from(rooms)
      .innerJoin(roomMembers, eq(roomMembers.roomId, rooms.id))
      .where(eq(roomMembers.userId, userId))
      .orderBy(asc(rooms.name), asc(rooms.id));
  }

  /** A member adds another user, by email. Adding a member twice changes nothing. */
  async addMember(userId: string, roomId: string, email: string): Promise<void> {
    // One statement: the caller must be a member, and the user must exist.
    const added = await this.db
      .insert(roomMembers)
      .select((qb) =>
        qb
          .select({ roomId: roomMembers.roomId, userId: users.id })
          .from(roomMembers)
          .innerJoin(users, eq(users.email, normalize(email)))
          .where(this.membership(userId, roomId)),
      )
      .onConflictDoNothing()
      .returning({ userId: roomMembers.userId });
    if (added.length === 0) {
      // Not added: find out why, for the status code.
      await this.assertMember(userId, roomId);
      const [user] = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalize(email)));
      if (!user) {
        throw new NotFoundException('User not found');
      }
      // Otherwise, they were a member already.
    }
  }

  async leave(userId: string, roomId: string): Promise<void> {
    const left = await this.db
      .delete(roomMembers)
      .where(this.membership(userId, roomId))
      .returning({ userId: roomMembers.userId });
    if (left.length === 0) {
      notFound();
    }
  }

  /** 404 unless the user is a member: other people's rooms are as missing as rooms that don't exist. */
  async assertMember(userId: string, roomId: string): Promise<void> {
    const [member] = await this.db
      .select({ one: sql`1` })
      .from(roomMembers)
      .where(this.membership(userId, roomId));
    if (!member) {
      notFound();
    }
  }

  private membership(userId: string, roomId: string) {
    return and(eq(roomMembers.roomId, roomId), eq(roomMembers.userId, userId));
  }
}

function notFound(): never {
  throw new NotFoundException('Room not found');
}

const normalize = (email: string) => email.trim().normalize('NFC').toLowerCase();
```

- **افزودن عضو یک `INSERT ... SELECT` واحد است.** ردیف‌هایی که درج می‌کند از Join شدن عضویت خود فراخوانی‌کننده با کاربری که آن ایمیل را دارد به دست می‌آیند. وقتی فراخوانی‌کننده عضو نباشد یا چنین کاربری وجود نداشته باشد، `SELECT` چیزی پیدا نمی‌کند و هیچ چیز درج نمی‌شود، بنابراین میان بررسی و نوشتن هیچ لحظه‌ای وجود ندارد که پاسخ بتواند تغییر کند. `ON CONFLICT DO NOTHING` باعث می‌شود دو بار افزودن یک نفر به‌جای 500 بی‌اثر باشد.
- **تنها در صورت ناموفق بودن درج به بررسی دوم نیاز است.** وقتی چیزی درج نشده باشد، `addMember()` دوباره Query می‌زند تا Status Code را انتخاب کند: 404 برای حالتی که فراخوانی‌کننده عضو Room نیست، 404 برای ایمیل ناشناس و 204 وقتی کاربر از قبل عضو بوده است.
- **اگر کاربر عضو Room نباشد، پاسخ 404 دریافت می‌کند**، همان پاسخی که برای Room ناموجود برگردانده می‌شود. به این ترتیب شناسه‌های Roomها فاش نمی‌شوند.
- **برای خروج از Room، دستور `DELETE` با شرط عضویت در بند `WHERE` اجرا می‌شود**. نتیجهٔ آن نشان می‌دهد که کاربر عضو Room بوده است یا خیر.

#### ذخیره و صفحه‌بندی پیام‌ها

پیام‌ها از طریق Service اختصاصی خود پردازش می‌شوند. هنگام ارسال پیام، بررسی عضویت فرستنده و ذخیرهٔ پیام در یک دستور انجام می‌شوند:

```typescript
@@filename(src/chat/messages.service)
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { messages, roomMembers, type Message } from '../database/schema.js';
import type { HistoryQuery } from './chat.schemas.js';
import { RoomsService } from './rooms.service.js';

export interface MessagePage {
  /** Newest first. */
  messages: Message[];
  /** Pass as `before` for the next, older page; `null` on the oldest page. */
  nextBefore: number | null;
}

@Injectable()
export class MessagesService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly roomsService: RoomsService,
  ) {}

  /** Stores a message, if its author is a member of the room. */
  async post(authorId: string, roomId: string, body: string): Promise<Message> {
    // The membership row is the source of the insert: a non-member's message,
    // or one sent the moment its author left, inserts nothing.
    const [message] = await this.db
      .insert(messages)
      .select((qb) =>
        qb
          .select({ roomId: roomMembers.roomId, authorId: roomMembers.userId, body: sql<string>`${body}`.as('body') })
          .from(roomMembers)
          .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.userId, authorId))),
      )
      .returning();
    if (!message) {
      throw new NotFoundException('Room not found');
    }
    return message;
  }

  /** A page of a room's history, older than `before`. */
  async history(userId: string, roomId: string, { before, limit }: HistoryQuery): Promise<MessagePage> {
    await this.roomsService.assertMember(userId, roomId);
    const rows = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, roomId), before ? lt(messages.id, before) : undefined))
      .orderBy(desc(messages.id))
      // One more than asked for: whether it comes back says if there's an older page.
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return { messages: page, nextBefore: rows.length > limit ? page[page.length - 1].id : null };
  }
}
```

- **ردیف عضویت منبع درج است.** دستور `INSERT INTO messages ... SELECT ... FROM room_members WHERE room_id = $1 AND user_id = $2` برای یک عضو یک ردیف درج می‌کند و برای هر کس دیگر هیچ ردیفی. اگر کاربر در حین ارسال پیام از Room خارج شود، یا پیام پیش از Commit شدن `DELETE` ثبت می‌شود یا هیچ ردیفی درج نمی‌شود. به این ترتیب، هنگام درج به نتیجهٔ بررسی قبلی عضویت که ممکن است دیگر معتبر نباشد تکیه نمی‌کنیم.
- **تاریخچه با Keyset Pagination صفحه‌بندی می‌شود.** دستور `WHERE room_id = $1 AND id < $before ORDER BY id DESC LIMIT n` از قدیمی‌ترین پیامی که Client دارد شروع می‌کند و از همان نقطه روی Index `(room_id, id)` حرکت می‌کند. استفاده از `OFFSET` ابتدا هر پیام جدیدتر را می‌خواند و دور می‌ریخت و هر بار که کسی هم‌زمان با اسکرول کردن کاربر به عقب پیام جدیدی می‌فرستاد، به اندازهٔ یک ردیف جابه‌جا می‌شد.
- **یک ردیف بیشتر از اندازهٔ صفحه درخواست می‌کند.** بازگشت یا عدم بازگشت آن ردیف مشخص می‌کند آیا صفحهٔ قدیمی‌تری وجود دارد یا نه، بنابراین `nextBefore` در آخرین صفحه به‌جای اشاره به یک صفحهٔ خالی برابر `null` است.
- **برای خواندن تاریخچه، ابتدا عضویت کاربر بررسی می‌شود**. این بررسی در یک Query جداگانه انجام می‌گیرد. این یک عملیات خواندن است: میان بررسی و Query چیزی نوشته نمی‌شود که نیاز به بازگردانی داشته باشد.

#### افزودن WebSocket Gateway

یک [Gateway](/websockets/gateways) پیام‌هایی را مدیریت می‌کند که Clientها از طریق Socket ارسال می‌کنند. این آموزش به‌جای کتابخانهٔ `ws` از Socket.IO از طریق `@nestjs/platform-socket.io` استفاده می‌کند:

- **Access Token در Handshake ارسال می‌شود.** مرورگرها نمی‌توانند روی یک اتصال WebSocket، Header `Authorization` تنظیم کنند. در عوض یک Client از نوع Socket.IO، Token را در Payload `auth` مربوط به Handshake ارسال می‌کند و `JwtBearerProvider` آن را از آنجا می‌خواند، بنابراین Gateway ورود کاربران را با همان Tokenها و همان `JwtAuth` Provider مربوط به Routeهای REST انجام می‌دهد.
- **Roomها داخلی هستند.** Socket.IO به ازای هر Room مجموعه‌ای از Socketها را نگه می‌دارد و به یک Room Broadcast می‌کند، که دقیقاً همان چیزی است که یک Room چت نیاز دارد.
- **Acknowledgmentها داخلی هستند.** Client با ارسال یک پیام، پاسخ Server به آن پیام، یعنی پیام ذخیره‌شده همراه با شناسه‌اش، را دریافت می‌کند.
- **یک Adapter امکان مقیاس‌پذیری افقی را فراهم می‌کند**، همان‌طور که بخش [اجرای بیش از یک Instance](/tutorials/realtime-chat#اجرای-بیش-از-یک-instance) توضیح می‌دهد.

با نصب `@nestjs/platform-socket.io`، Nest، Socket.IO را روی Port مربوط به HTTP Server، زیر `/socket.io/` و روی Node Adapter نیز ارائه می‌دهد. هیچ چیز در `main.ts` تغییر نمی‌کند.

برای هر Socket در حافظه ثبت می‌شود که کاربر کدام Room را باز کرده است. به این ترتیب، کاربری که دو تب باز دارد تنها با بستن آخرین تب آفلاین می‌شود:

```typescript
@@filename(src/chat/presence.service)
import { Injectable } from '@nestjs/common';

/** Who has each room open, on this instance: room id, then socket id, then user id. */
@Injectable()
export class PresenceService {
  private readonly rooms = new Map<string, Map<string, string>>();

  /** Whether this is the user's first socket in the room. */
  add(roomId: string, socketId: string, userId: string): boolean {
    const sockets = this.rooms.get(roomId) ?? new Map<string, string>();
    this.rooms.set(roomId, sockets);
    const first = !this.has(sockets, userId);
    sockets.set(socketId, userId);
    return first;
  }

  /** Removes one socket. Returns its user if that was their last socket in the room. */
  remove(roomId: string, socketId: string): string | undefined {
    const sockets = this.rooms.get(roomId);
    const userId = sockets?.get(socketId);
    if (!sockets || !userId) {
      return undefined;
    }
    sockets.delete(socketId);
    this.prune(roomId, sockets);
    return this.has(sockets, userId) ? undefined : userId;
  }

  /** Removes every socket of a user. Returns whether they had one. */
  removeUser(roomId: string, userId: string): boolean {
    const sockets = this.rooms.get(roomId);
    if (!sockets || !this.has(sockets, userId)) {
      return false;
    }
    for (const [socketId, user] of sockets) {
      if (user === userId) {
        sockets.delete(socketId);
      }
    }
    this.prune(roomId, sockets);
    return true;
  }

  online(roomId: string): string[] {
    return [...new Set(this.rooms.get(roomId)?.values())];
  }

  private has(sockets: Map<string, string>, userId: string): boolean {
    return [...sockets.values()].includes(userId);
  }

  private prune(roomId: string, sockets: Map<string, string>) {
    if (sockets.size === 0) {
      this.rooms.delete(roomId);
    }
  }
}
```

Gateway:

```typescript
@@filename(src/chat/chat.gateway)
import { UseFilters } from '@nestjs/common';
import { CurrentUser, WsAuthenticator, type JwtClaims } from '@nestjs/authentication';
import { Throttle, seconds } from '@nestjs/throttler';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { User } from '../users/user.js';
import { ChatExceptionFilter } from './chat-exception.filter.js';
import { roomRefSchema, sendMessageSchema, type RoomRef, type SendMessageDto } from './chat.schemas.js';
import { MessagesService } from './messages.service.js';
import { PresenceService } from './presence.service.js';
import { RoomsService } from './rooms.service.js';

/** The socket.io room of a chat room: its open sockets, which receive its messages. */
const roomChannel = (roomId: string) => `room:${roomId}`;
/** Every socket of one user, on every instance. */
const userChannel = (userId: string) => `user:${userId}`;

@UseFilters(new ChatExceptionFilter())
@WebSocketGateway()
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly wsAuthenticator: WsAuthenticator,
    private readonly roomsService: RoomsService,
    private readonly messagesService: MessagesService,
    private readonly presence: PresenceService,
  ) {}

  async handleConnection(client: Socket) {
    // Registered first: socket.io empties `client.rooms` before "disconnect".
    client.on('disconnecting', () => this.closeRooms(client));
    // Closes the connection (and returns null) unless the handshake carries a valid access token.
    const auth = await this.wsAuthenticator.authenticateConnection(client);
    if (!auth) {
      return;
    }
    const { id } = auth.user as User;
    client.data.userId = id;
    await client.join(userChannel(id));
    // A connection lasts as long as its access token. The client then
    // reconnects with a fresh one, as it would send one with a request.
    const { exp } = auth.session as JwtClaims;
    if (exp) {
      const expiry = setTimeout(() => client.disconnect(true), exp * 1000 - Date.now());
      client.on('disconnect', () => clearTimeout(expiry));
    }
  }

  /** Opens a room: the socket receives its messages, typing and presence. */
  @SubscribeMessage('join')
  async join(
    @CurrentUser('id') userId: string,
    @ConnectedSocket() client: Socket,
    @MessageBody({ schema: roomRefSchema }) { roomId }: RoomRef,
  ) {
    await this.roomsService.assertMember(userId, roomId);
    await client.join(roomChannel(roomId));
    if (this.presence.add(roomId, client.id, userId)) {
      client.to(roomChannel(roomId)).emit('presence', { roomId, userId, online: true });
    }
    return { roomId, online: this.presence.online(roomId) };
  }

  /** Closes a room on this socket. The user stays a member. */
  @SubscribeMessage('leave')
  async leave(@ConnectedSocket() client: Socket, @MessageBody({ schema: roomRefSchema }) { roomId }: RoomRef) {
    await client.leave(roomChannel(roomId));
    this.wentAway(roomId, this.presence.remove(roomId, client.id));
    return { roomId };
  }

  @Throttle({ default: { limit: 10, ttl: seconds(10) } })
  @SubscribeMessage('message')
  async message(
    @CurrentUser('id') userId: string,
    @ConnectedSocket() client: Socket,
    @MessageBody({ schema: sendMessageSchema }) { roomId, body }: SendMessageDto,
  ) {
    // Stored first, then broadcast: nobody sees a message that a restart could lose.
    const message = await this.messagesService.post(userId, roomId, body);
    client.to(roomChannel(roomId)).emit('message', message);
    // The acknowledgment: the sender learns the message's id.
    return message;
  }

  @SubscribeMessage('typing')
  typing(
    @CurrentUser('id') userId: string,
    @ConnectedSocket() client: Socket,
    @MessageBody({ schema: roomRefSchema }) { roomId }: RoomRef,
  ) {
    // Only from a socket that opened the room, which checked the membership.
    if (client.rooms.has(roomChannel(roomId))) {
      client.to(roomChannel(roomId)).emit('typing', { roomId, userId });
    }
  }

  /** After a user leaves a room over REST: their open sockets stop receiving it. */
  removeFromRoom(roomId: string, userId: string) {
    this.server.in(userChannel(userId)).socketsLeave(roomChannel(roomId));
    if (this.presence.removeUser(roomId, userId)) {
      this.wentAway(roomId, userId);
    }
  }

  private closeRooms(client: Socket) {
    for (const channel of client.rooms) {
      if (channel.startsWith('room:')) {
        const roomId = channel.slice('room:'.length);
        this.wentAway(roomId, this.presence.remove(roomId, client.id));
      }
    }
  }

  private wentAway(roomId: string, userId: string | undefined) {
    if (userId) {
      this.server.to(roomChannel(roomId)).emit('presence', { roomId, userId, online: false });
    }
  }
}
```

- **Authentication روی Handshake با `WsAuthenticator` انجام می‌شود.** Nest هیچ Guard روی `handleConnection()` اجرا نمی‌کند. `authenticateConnection()` همان Credential Providerهای Guard را اجرا می‌کند و یک Socket بدون Access Token معتبر را قطع می‌کند. بخش [GraphQL و WebSocketها](/security/authentication#graphql-و-websocketها) را ببینید. Client ابتدا Event `connect` و سپس یک `disconnect` با دلیل `io server disconnect` می‌بیند.
- **هر پیام دوباره احراز هویت می‌شود.** Global Authentication Guard برای هر Handler دارای `@SubscribeMessage()` مانند هر Route اجرا می‌شود و `@CurrentUser('id')` کاربر آن پیام را می‌خواند. Nest پیش از پردازش پیام‌های یک Socket منتظر `handleConnection()` نمی‌ماند، بنابراین Handshake به‌تنهایی مانع ورود پیام‌ها نیست: Guard این نقش را بر عهده دارد.
- **یک اتصال به اندازهٔ عمر Access Token خود دوام می‌آورد.** Token یک بار هنگام Handshake بررسی شده است و یک Socket می‌تواند روزها باز بماند. یک تایمر هنگام گذشتن `exp` مربوط به Token اتصال را قطع می‌کند و Client با یک Token تازه دوباره متصل می‌شود، همان‌طور که بخش [امتحان کنید](/tutorials/realtime-chat#امتحان-کنید) نشان می‌دهد. بدون آن، یک Socket با Token منقضی‌شده برای هر پیامی که می‌فرستد 401 می‌گرفت اما تا زمانی که باز بود همچنان پیام‌های Room را دریافت می‌کرد.
- **عضویت در هر پیام بررسی می‌شود، نه تنها در `join`.** Event `join` پیش از ورود Socket به کانال Room آن را بررسی می‌کند تا فقط اعضا پیام‌های Room را دریافت کنند. اما Client می‌تواند به هر شناسهٔ Room، چه به آن پیوسته باشد و چه نه، یک `message` بفرستد، بنابراین `post()` در همان دستوری که پیام را ذخیره می‌کند دوباره بررسی می‌کند.
- **پیام‌ها ابتدا ذخیره و سپس Broadcast می‌شوند.** اگر بین این دو مرحله فرایند متوقف شود، پیام در تاریخچه قرار دارد و هر Client هنگام اتصال مجدد آن را پیدا می‌کند. ترتیب برعکس، پیامی را در Room نشان می‌داد که یک راه‌اندازی مجدد می‌توانست آن را از بین ببرد.
- **فرستنده Acknowledgment می‌گیرد و بقیه Broadcast دریافت می‌کنند.** `client.to(channel)` به هر Socket موجود در Room به‌جز Socket فرستنده می‌رسد، از جمله سایر تب‌های فرستنده. هر دو همان پیام را همراه با شناسه‌اش حمل می‌کنند.
- **وضعیت «در حال نوشتن» به دیگران منتقل می‌شود و ذخیره نمی‌شود.** Event «در حال نوشتن» چند ثانیه بعد دیگر ارزشی ندارد، بنابراین هرگز به پایگاه‌داده نمی‌رسد. تنها زمانی این Event به دیگران منتقل می‌شود که از Socket متصل به Room دریافت شده باشد، چون عضویت کاربر آن قبلاً تأیید شده است.
- **ترک کردن از طریق REST همهٔ Socketهای کاربر را از Room خارج می‌کند.** هر Socket هنگام اتصال به کانال اختصاصی کاربر خود می‌پیوندد، بنابراین `removeFromRoom()` می‌تواند به همهٔ Socketهای کاربر و با یک Adapter روی همهٔ Instanceها دسترسی پیدا کند.

WebSocket Exception Filter پیش‌فرض Nest تنها پیام یک `WsException` را به Client می‌فرستد. هر چیز دیگری به‌صورت «Internal server error» به Client می‌رسد: `NotFoundException` پرتاب‌شده توسط Serviceها برای Routeهای REST و `BadRequestException` مربوط به Validation Pipe. یک `WsException` حامل یک Object، مانند 401 مربوط به Authentication Guard، بدون `cause` ارسال می‌شود، در نتیجه مشخص نیست این پاسخ به کدام پیام مربوط است. Filter مربوط به Gateway به هر درخواست ردشده ساختار یکسانی می‌دهد (بخش [Exception Filterها](/websockets/exception-filters) را ببینید):

```typescript
@@filename(src/chat/chat-exception.filter)
import { type ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseWsExceptionFilter, WsException } from '@nestjs/websockets';

/**
 * Sends each refusal to the client as an "exception" event with its status code, its message,
 * and the event and payload it refuses, so the client can tell which message failed.
 */
@Catch(HttpException, WsException)
export class ChatExceptionFilter extends BaseWsExceptionFilter {
  catch(exception: HttpException | WsException, host: ArgumentsHost) {
    const ws = host.switchToWs();
    const cause = { pattern: ws.getPattern(), data: ws.getData() };
    super.catch(new WsException({ status: 'error', ...bodyOf(exception), cause }), host);
  }
}

function bodyOf(exception: HttpException | WsException): object {
  if (exception instanceof WsException) {
    const error = exception.getError();
    return typeof error === 'string' ? { message: error } : error;
  }
  // The services' exceptions, and the validation pipe's, which the client
  // would otherwise get as "Internal server error".
  const response = exception.getResponse();
  return typeof response === 'string' ? { statusCode: exception.getStatus(), message: response } : response;
}
```

`StandardSchemaValidationPipe` سراسری از آموزش JWT، `@MessageBody()` را بر اساس `schema` آن اعتبارسنجی می‌کند، همان‌طور که `@Body()` را اعتبارسنجی می‌کند، بنابراین یک پیام دارای قالب نادرست هرگز به Handler نمی‌رسد. یک پیام ردشده هیچ Acknowledgment دریافت نمی‌کند. در عوض Client یک Event `exception` دریافت می‌کند که `cause` آن Event و Payload ردشده را مشخص می‌کند:

```json
{
  "status": "error",
  "message": ["body: Too small: expected string to have >=1 characters"],
  "error": "Bad Request",
  "statusCode": 400,
  "cause": { "pattern": "message", "data": { "roomId": "5122632a-7885-4d6a-a7b8-8f03f54a4a98", "body": "   " } }
}
```

#### ارائهٔ Roomها و تاریخچه از طریق REST

ایجاد Roomها، افزودن اعضا و خواندن تاریخچه Requestهای معمولی هستند و روی REST باقی می‌مانند: نیازی به اتصال باز ندارند و اعتبارسنجی، Rate Limitها و سند OpenAPI آموزش JWT را حفظ می‌کنند.

```typescript
@@filename(src/chat/rooms.controller)
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { ChatGateway } from './chat.gateway.js';
import {
  addMemberSchema,
  createRoomSchema,
  historyQuerySchema,
  type AddMemberDto,
  type CreateRoomDto,
  type HistoryQuery,
} from './chat.schemas.js';
import { MessagesService } from './messages.service.js';
import { RoomsService } from './rooms.service.js';

const roomId = { schema: z.uuid() };

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly messagesService: MessagesService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createRoomSchema }) { name }: CreateRoomDto) {
    return this.roomsService.create(userId, name);
  }

  @Get()
  findMine(@CurrentUser('id') userId: string) {
    return this.roomsService.findMine(userId);
  }

  @Post(':id/members')
  @HttpCode(204)
  addMember(
    @CurrentUser('id') userId: string,
    @Param('id', roomId) id: string,
    @Body({ schema: addMemberSchema }) { email }: AddMemberDto,
  ) {
    return this.roomsService.addMember(userId, id, email);
  }

  @Delete(':id/members/me')
  @HttpCode(204)
  async leave(@CurrentUser('id') userId: string, @Param('id', roomId) id: string) {
    await this.roomsService.leave(userId, id);
    this.chatGateway.removeFromRoom(id, userId);
  }

  @Get(':id/messages')
  history(
    @CurrentUser('id') userId: string,
    @Param('id', roomId) id: string,
    @Query({ schema: historyQuerySchema }) query: HistoryQuery,
  ) {
    return this.messagesService.history(userId, id, query);
  }
}
```

Endpointهای `POST /rooms/:id/members` و `DELETE /rooms/:id/members/me` پاسخ `204 No Content` می‌دهند: Client از قبل می‌داند چه چیزی تغییر کرده است. هنگام خروج از Room، Gateway فراخوانی می‌شود تا Socketهای باز کاربر بلافاصله دریافت پیام‌های Room را متوقف کنند، نه هنگام اتصال مجدد بعدی.

```typescript
@@filename(src/chat/chat.module)
import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway.js';
import { MessagesService } from './messages.service.js';
import { PresenceService } from './presence.service.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

@Module({
  controllers: [RoomsController],
  providers: [ChatGateway, RoomsService, MessagesService, PresenceService],
})
export class ChatModule {}
```

#### اعمال Rate Limit روی پیام‌ها

`ThrottlerGuard` سراسری از آموزش JWT برای پیام‌های Gateway نیز اجرا می‌شود و Throttler `default` آن نیز همین‌طور. روی یک WebSocket، «Request» مورد شمارش آن خود Socket است که فاقد `ip` است، بنابراین پیام‌های همهٔ Clientها یک شمارندهٔ مشترک داشتند: کاربری با ارسال پیام‌های زیاد می‌توانست مانع ارسال پیام دیگران شود. به Throttler `default` یک Tracker بدهید که پیام‌های Gateway را به ازای هر کاربر بشمارد. بخش [WebSocketها](/security/rate-limiting#websocketها) در فصل Rate Limiting این کار را با یک زیرکلاس از Guard انجام می‌دهد؛ گزینهٔ `getTracker`، که `ExecutionContext` را نیز دریافت می‌کند (بخش [پیکربندی](/security/rate-limiting#پیکربندی) را ببینید)، آن را بدون تعریف زیرکلاس انجام می‌دهد:

```typescript
@@filename(src/chat/throttler-tracker)
import type { ExecutionContext } from '@nestjs/common';
import { normalizeIp } from '@nestjs/throttler';

/**
 * What the throttler counts by. Over WebSockets, `req` is the socket, which has no `ip`:
 * without this, every client's messages would share one counter.
 */
export function tracker(req: Record<string, any>, context: ExecutionContext): string {
  if (context.getType() === 'ws') {
    // The user that the handshake signed in, or the address until it has.
    return req.data.userId ?? normalizeIp(req.handshake.address);
  }
  return normalizeIp(req.ip);
}
```

`client.data.userId` در `handleConnection()` پس از احراز هویت Handshake تنظیم می‌شود. با این Tracker، همهٔ Eventهای Gateway در محاسبهٔ محدودیت `default` یعنی 100 Event در دقیقه به ازای هر کاربر لحاظ می‌شوند، از جمله `join`، `leave` و `typing`. Event `message` به‌واسطهٔ `@Throttle()` روی Handler خود، محدودیت سخت‌گیرانه‌تری یعنی 10 پیام در هر 10 ثانیه دارد. در پاسخ به پیام شمارهٔ 11، Client یک Event `exception` با Status Code 429 دریافت می‌کند که Filter آن را همراه با پیام Throttler ارسال می‌کند.

Root Module همراه با Chat Module و Tracker:

```typescript
@@filename(src/app.module)
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { accountEmail } from './auth/account-email.js';
import { AuthModule } from './auth/auth.module.js';
import { ChatModule } from './chat/chat.module.js';
import { tracker } from './chat/throttler-tracker.js';
import { envSchema, type Env } from './config.js';
import { HealthModule } from './health/health.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // First, so it shuts down last and still sends what the other modules did.
    ObserveModule.forRoot({
      // Empty until `npx @nestjs/observe link` writes the key pair into .env: the SDK then sends nothing.
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'chat-api',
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
          issuer: 'chat-api',
          audience: 'chat-api',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    ThrottlerModule.forRoot([
      // Per IP address on every route, and per user on the chat gateway.
      { name: 'default', ttl: minutes(1), limit: 100, getTracker: tracker },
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

#### اجرای بیش از یک Instance

همهٔ موارد بالا روی یک Instance اجرا می‌شوند. وقتی چند Instance پشت یک Load Balancer اجرا می‌شوند، مدیریت جداگانهٔ سه مورد زیر در هر فرایند دیگر کافی نیست:

- **Broadcastها.** `client.to(channel).emit()` تنها به Socketهای متصل به همین Instance می‌رسد. یک [Redis Adapter](/websockets/adapter#extend-socketio)، Broadcastها و `socketsLeave()` را میان Instanceها به اشتراک می‌گذارد تا `removeFromRoom()` به Socketهای کاربر در هر جایی که متصل باشند برسد. همان‌طور که آن فصل هشدار می‌دهد، Redis به‌تنهایی کافی نیست: Clientهای Socket.IO با HTTP Long-Polling شروع می‌کنند که همهٔ Requestهای آن باید به یک Instance واحد برسند. یا از Sticky Session در Load Balancer استفاده کنید یا با `transports: ['websocket']` متصل شوید، همان‌طور که Clientهای این آموزش انجام می‌دهند.
- **Presence.** `PresenceService` تنها Socketهای Instance خودش را می‌شناسد. برای نمایش افراد آنلاین در سراسر Instanceها، همان Map را با یک زمان انقضا به ازای هر Instance در Redis نگه دارید تا Socketهای یک Instance ازکارافتاده ناپدید شوند، یا با `fetchSockets()` در Socket.IO، که Redis Adapter از آن پشتیبانی می‌کند، از همهٔ Instanceها بپرسید.
- **Rate Limitها.** Throttler در حافظه می‌شمارد، بنابراین هر Instance جداگانه شمارش می‌کند. از یک [فضای ذخیره‌سازی](/security/rate-limiting#storages) مشترک مانند Redis استفاده کنید.

خود پیام‌ها به هیچ چیز نیاز ندارند: در PostgreSQL هستند و هر Instance همان تاریخچه را می‌خواند.

#### امتحان کنید

Socket.IO روی WebSocket از پروتکل اختصاصی خود استفاده می‌کند، بنابراین curl نمی‌تواند به یک Room بپیوندد. یک Client کوچک در `scripts/` می‌تواند این کار را انجام دهد. با یک Access Token متصل می‌شود، به یک Room می‌پیوندد، آنچه را Server می‌فرستد چاپ می‌کند و هر خطی را که می‌نویسید به‌عنوان یک پیام ارسال می‌کند:

```typescript
@@filename(scripts/chat)
// A terminal client for trying the chat: TOKEN=<access token> node scripts/chat.ts <room id>
import { createInterface } from 'node:readline';
import { io } from 'socket.io-client';

const roomId = process.argv[2];
const socket = io(process.env.CHAT_URL ?? 'http://localhost:3000', {
  // The access token, which JwtBearerProvider reads from the handshake.
  auth: { token: process.env.TOKEN },
  // Straight to a WebSocket, without long-polling first.
  transports: ['websocket'],
});

const print = (event: string) => (data: unknown) => console.log(event, JSON.stringify(data));

socket.on('connect', () => {
  // Rooms are opened per connection: open it again after every reconnect.
  socket.emit('join', { roomId }, print('joined'));
});
socket.on('message', print('message'));
socket.on('presence', print('presence'));
socket.on('typing', print('typing'));
socket.on('exception', print('exception'));
socket.on('disconnect', print('disconnect'));

// Each line is a message.
for await (const body of createInterface({ input: process.stdin })) {
  socket.emit('typing', { roomId });
  try {
    print('sent')(await socket.timeout(5000).emitWithAck('message', { roomId, body }));
  } catch {
    // Refused: the "exception" event says why.
  }
}
socket.close();
```

Node.js نسخهٔ 22.18 و بالاتر یک فایل TypeScript مانند این را مستقیماً اجرا می‌کند. برنامه را اجرا کنید:

```bash
$ npm run start
```

Ada و Bob و همچنین Eve را که عضو Room نخواهد بود ثبت‌نام کنید. Ada یک Room می‌سازد و Bob را اضافه می‌کند (Tokenها، شناسه‌ها و Timestampها اینجا و در ادامه کوتاه شده‌اند):

```bash
$ curl localhost:3000/auth/sign-up --json '{"email":"ada@example.com","password":"correct horse battery"}'
{"accessToken":"eyJhbGciOiJIUzI1NiIs...","refreshToken":"hpJMLcGsMXSATrZ2...","expiresIn":900}
$ ADA=eyJhbGciOiJIUzI1NiIs...
$ BOB=eyJhbGciOiJIUzI1NiIs...
$ EVE=eyJhbGciOiJIUzI1NiIs...
$ curl localhost:3000/rooms -H "Authorization: Bearer $ADA" --json '{"name":"general"}'
{"id":"5122632a-7885-4d6a-a7b8-8f03f54a4a98","name":"general","createdAt":"2026-11-19T22:08:55.613Z"}
$ ROOM=5122632a-7885-4d6a-a7b8-8f03f54a4a98
$ curl -i localhost:3000/rooms/$ROOM/members -H "Authorization: Bearer $ADA" --json '{"email":"bob@example.com"}'
HTTP/1.1 204 No Content
$ curl localhost:3000/rooms -H "Authorization: Bearer $BOB"
[{"id":"5122632a-7885-4d6a-a7b8-8f03f54a4a98","name":"general","createdAt":"2026-11-19T22:08:55.613Z"}]
```

در Terminal دوم، Bob وارد Room می‌شود. در اولی، Ada نیز وارد آن می‌شود و پیامی می‌نویسد که Bob به آن پاسخ می‌دهد (خط‌های بدون نام Event همان چیزهایی هستند که هر یک از آن‌ها نوشته‌اند):

Terminal متعلق به Bob:

```bash
$ TOKEN=$BOB node scripts/chat.ts $ROOM
joined {"roomId":"5122632a-...","online":["7154be3b-..."]}
presence {"roomId":"5122632a-...","userId":"092e1b0b-...","online":true}
typing {"roomId":"5122632a-...","userId":"092e1b0b-..."}
message {"id":1,"roomId":"5122632a-...","authorId":"092e1b0b-...","body":"Hi Bob","createdAt":"2026-11-19T22:08:58.259Z"}
Hi Ada
sent {"id":2,"roomId":"5122632a-...","authorId":"7154be3b-...","body":"Hi Ada","createdAt":"2026-11-19T22:08:59.252Z"}
```

Terminal متعلق به Ada:

```bash
$ TOKEN=$ADA node scripts/chat.ts $ROOM
joined {"roomId":"5122632a-...","online":["7154be3b-...","092e1b0b-..."]}
Hi Bob
sent {"id":1,"roomId":"5122632a-...","authorId":"092e1b0b-...","body":"Hi Bob","createdAt":"2026-11-19T22:08:58.259Z"}
typing {"roomId":"5122632a-...","userId":"7154be3b-..."}
message {"id":2,"roomId":"5122632a-...","authorId":"7154be3b-...","body":"Hi Ada","createdAt":"2026-11-19T22:08:59.252Z"}
```

هر پیام با همان Object دریافتی فرستنده در Acknowledgment، از جمله شناسه، به طرف مقابل می‌رسد.

Eve عضو نیست. می‌تواند متصل شود، زیرا Token او معتبر است، اما نمی‌تواند Room را باز کند یا در آن پیام بفرستد:

```bash
$ TOKEN=$EVE node scripts/chat.ts $ROOM
exception {"status":"error","message":"Room not found","error":"Not Found","statusCode":404,"cause":{"pattern":"join","data":{"roomId":"5122632a-..."}}}
Let me in
exception {"status":"error","message":"Room not found","error":"Not Found","statusCode":404,"cause":{"pattern":"message","data":{"roomId":"5122632a-...","body":"Let me in"}}}
```

تاریخچه، یک پیام در هر صفحه، از جدیدترین به قدیمی‌ترین. `nextBefore` برابر `before` صفحهٔ بعدی و در آخرین صفحه برابر `null` است:

```bash
$ curl "localhost:3000/rooms/$ROOM/messages?limit=1" -H "Authorization: Bearer $ADA"
{"messages":[{"id":2,"roomId":"5122632a-...","authorId":"7154be3b-...","body":"Hi Ada","createdAt":"2026-11-19T22:08:59.252Z"}],"nextBefore":2}
$ curl "localhost:3000/rooms/$ROOM/messages?limit=1&before=2" -H "Authorization: Bearer $ADA"
{"messages":[{"id":1,"roomId":"5122632a-...","authorId":"092e1b0b-...","body":"Hi Bob","createdAt":"2026-11-19T22:08:58.259Z"}],"nextBefore":null}
$ curl "localhost:3000/rooms/$ROOM/messages?limit=1" -H "Authorization: Bearer $EVE"
{"message":"Room not found","error":"Not Found","statusCode":404}
```

Bob در حالی که Client او هنوز در حال اجراست، از طریق REST، Room را ترک می‌کند. Client متعلق به Ada خروج او را می‌بیند و پیام بعدی Bob توسط همان `INSERT ... SELECT` ذخیره‌کنندهٔ پیام‌ها رد می‌شود:

```bash
$ curl -i -X DELETE localhost:3000/rooms/$ROOM/members/me -H "Authorization: Bearer $BOB"
HTTP/1.1 204 No Content
```

در Terminal متعلق به Ada:

```bash
presence {"roomId":"5122632a-...","userId":"7154be3b-...","online":false}
```

در Terminal متعلق به Bob:

```bash
Still here?
exception {"status":"error","message":"Room not found","error":"Not Found","statusCode":404,"cause":{"pattern":"message","data":{"roomId":"5122632a-...","body":"Still here?"}}}
```

یک Client واقعی پایان یک اتصال را نیز مدیریت می‌کند: وقتی Access Token منقضی شود، Server اتصال Socket را قطع می‌کند و Client، Token را از طریق REST تازه‌سازی می‌کند و دوباره متصل می‌شود. با تعریف `auth` به‌صورت یک Function، Socket.IO پیش از هر تلاش برای اتصال، Token را درخواست می‌کند:

```typescript
const socket = io('https://chat.example.com', {
  // Called before every connection attempt, so a reconnect sends the current token.
  auth: (send) => send({ token: accessToken }),
  transports: ['websocket'],
});

socket.on('disconnect', async (reason) => {
  // The server ends the connection when its access token expires.
  if (reason === 'io server disconnect') {
    await refreshTokens(); // POST /auth/token/refresh, which sets accessToken
    socket.connect();
  }
});
```

Handler مربوط به `connect` پس از اتصال مجدد دوباره اجرا می‌شود و Roomها را دوباره باز می‌کند: پیوستن به یک Room به ازای هر اتصال است، نه به ازای هر کاربر. پیام‌ها ممکن است به ترتیبی متفاوت با شناسه‌های خود برسند، بنابراین یک Client آن‌ها را مرتب‌شده بر اساس شناسه نمایش می‌دهد و پیامی را که از قبل دارد، مانند پیامی که با تاریخچه گرفته و سپس به‌صورت زنده دریافت کرده، کنار می‌گذارد.

#### Test کردن

Testها برنامهٔ واقعی را روی یک Port آزاد با `app.listen(0)` اجرا می‌کنند و مانند یک مرورگر با `socket.io-client` به آن متصل می‌شوند. پایگاه‌داده مانند Testهای آموزش JWT، PGlite است: تضمین‌های چت به اجرای هر عملیات در یک دستور وابسته‌اند و به ترتیب اجرای مراحل Transactionهای هم‌زمان بستگی ندارند. بنابراین می‌توان این تضمین‌ها را با یک اتصال هم به‌دقت آزمایش کرد.

```typescript
@@filename(test/chat.e2e-spec)
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { io, type Socket } from 'socket.io-client';
import { AppModule, ObserveInstrument } from '../src/app.module.js';

describe('Chat (e2e)', () => {
  const pglite = new PGlite(); // PostgreSQL in-process: no server to start
  let app: NestNodeApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const db = drizzle({ client: pglite });
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    // Instrumented as in main.ts, so NestJS Observe sees the gateway's handlers.
    const moduleRef = await Test.createTestingModule(
      { imports: [AppModule] },
      { instrument: ObserveInstrument },
    )
      .overrideProvider(getDrizzleToken())
      .useValue(db)
      // scrypt at the default cost takes 128 MiB and a few hundred ms per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    // A real server on a free port: the sockets connect to it like any client.
    await app.listen(0);
    url = await app.getUrl();
  });

  afterEach(() => {
    for (const socket of sockets.splice(0)) {
      socket.disconnect();
    }
  });

  afterAll(async () => {
    await app.close();
    await pglite.close();
  });

  let clients = 0;

  /** Signs a user up, and returns their id, the headers of their requests, and their access token. */
  async function signUp(name: string) {
    const signedUp = await app.inject({
      method: 'POST',
      url: '/auth/sign-up',
      payload: { email: `${name}@example.com`, password: 'correct horse battery' },
      // Sign-up is rate-limited per IP address: each user signs up from their own.
      remoteAddress: `10.0.0.${++clients}`,
    });
    const { accessToken } = signedUp.json<{ accessToken: string }>();
    const headers = { authorization: `Bearer ${accessToken}` };
    const { id } = (await app.inject({ method: 'GET', url: '/me', headers })).json<{ id: string }>();
    return { id, headers, accessToken };
  }

  /** A room with its creator and the other users as members. */
  async function createRoom(creator: Awaited<ReturnType<typeof signUp>>, ...members: string[]) {
    const res = await app.inject({
      method: 'POST',
      url: '/rooms',
      headers: creator.headers,
      payload: { name: 'general' },
    });
    const { id } = res.json<{ id: string }>();
    for (const name of members) {
      const added = await app.inject({
        method: 'POST',
        url: `/rooms/${id}/members`,
        headers: creator.headers,
        payload: { email: `${name}@example.com` },
      });
      expect(added.statusCode).toBe(204);
    }
    return id;
  }

  /** An access token like the API's own, that expires within two seconds. */
  function shortLivedToken(sub: string) {
    const now = Math.floor(Date.now() / 1000);
    const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
    const claims = { sub, iss: 'chat-api', aud: 'chat-api', iat: now, exp: now + 2 };
    const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
    return `${unsigned}.${createHmac('sha256', process.env.JWT_SECRET!).update(unsigned).digest('base64url')}`;
  }

  /** A socket.io client, as a browser would open it, with the access token in the handshake. */
  function open(token: string): Socket {
    const socket = io(url, { auth: { token }, transports: ['websocket'] });
    sockets.push(socket);
    return socket;
  }

  function connect(token: string): Promise<Socket> {
    const socket = open(token);
    return new Promise((resolve) => socket.on('connect', () => resolve(socket)));
  }

  /** The next `event` the socket receives. */
  function next<T = any>(socket: Socket, event: string): Promise<T> {
    return new Promise((resolve) => socket.once(event, resolve));
  }

  /** Sends a message and waits for the server's acknowledgment. */
  function send(socket: Socket, event: string, data: unknown) {
    return socket.timeout(2000).emitWithAck(event, data);
  }

  it('disconnects a client without a valid access token', async () => {
    const socket = open('not-a-token');
    expect(await next(socket, 'disconnect')).toBe('io server disconnect');
  });

  it('stores a message, then delivers it to the room', async () => {
    const ada = await signUp('ada');
    const bob = await signUp('bob');
    const roomId = await createRoom(ada, 'bob');
    const adaSocket = await connect(ada.accessToken);
    const bobSocket = await connect(bob.accessToken);
    await send(adaSocket, 'join', { roomId });
    const joined = await send(bobSocket, 'join', { roomId });
    expect(joined.online.sort()).toEqual([ada.id, bob.id].sort());

    const received = next(bobSocket, 'message');
    const ack = await send(adaSocket, 'message', { roomId, body: 'Hi Bob' });

    expect(await received).toEqual(ack);
    expect(ack).toMatchObject({ roomId, authorId: ada.id, body: 'Hi Bob' });
    const history = await app.inject({ method: 'GET', url: `/rooms/${roomId}/messages`, headers: bob.headers });
    expect(history.json().messages).toEqual([ack]);
  });

  it("refuses a non-member's message, and stores nothing", async () => {
    const carol = await signUp('carol');
    const eve = await signUp('eve');
    const roomId = await createRoom(carol);
    const eveSocket = await connect(eve.accessToken);

    const refused = next(eveSocket, 'exception');
    eveSocket.emit('message', { roomId, body: 'Let me in' });

    expect(await refused).toEqual({
      status: 'error',
      statusCode: 404,
      message: 'Room not found',
      error: 'Not Found',
      cause: { pattern: 'message', data: { roomId, body: 'Let me in' } },
    });
    const history = await app.inject({ method: 'GET', url: `/rooms/${roomId}/messages`, headers: carol.headers });
    expect(history.json().messages).toEqual([]);
    expect(
      (await app.inject({ method: 'GET', url: `/rooms/${roomId}/messages`, headers: eve.headers })).statusCode,
    ).toBe(404);
  });

  it('checks the membership on every message, not only on join', async () => {
    const dan = await signUp('dan');
    const fay = await signUp('fay');
    const roomId = await createRoom(dan, 'fay');
    const danSocket = await connect(dan.accessToken);
    const faySocket = await connect(fay.accessToken);
    await send(danSocket, 'join', { roomId });
    const cameOnline = next(danSocket, 'presence');
    await send(faySocket, 'join', { roomId });
    expect(await cameOnline).toEqual({ roomId, userId: fay.id, online: true });

    const wentOffline = next(danSocket, 'presence');
    const left = await app.inject({ method: 'DELETE', url: `/rooms/${roomId}/members/me`, headers: fay.headers });
    expect(left.statusCode).toBe(204);
    expect(await wentOffline).toEqual({ roomId, userId: fay.id, online: false });

    // Fay's socket is still connected, and still names the room.
    const refused = next(faySocket, 'exception');
    faySocket.emit('message', { roomId, body: 'Still here?' });
    expect(await refused).toMatchObject({ statusCode: 404 });

    // And it no longer receives the room's messages.
    const delivered: unknown[] = [];
    faySocket.on('message', (message) => delivered.push(message));
    await send(danSocket, 'message', { roomId, body: 'Bye Fay' });
    await send(faySocket, 'leave', { roomId }); // a round trip on Fay's connection
    expect(delivered).toEqual([]);
  });

  it('disconnects a client when its access token expires', async () => {
    const kim = await signUp('kim');
    const socket = open(shortLivedToken(kim.id));

    await next(socket, 'connect');
    expect(await next(socket, 'disconnect')).toBe('io server disconnect');
  });

  it('validates messages with the Zod schema', async () => {
    const gus = await signUp('gus');
    const roomId = await createRoom(gus);
    const socket = await connect(gus.accessToken);

    const refused = next(socket, 'exception');
    socket.emit('message', { roomId, body: '   ' });

    expect(await refused).toMatchObject({
      statusCode: 400,
      message: ['body: Too small: expected string to have >=1 characters'],
    });
  });

  it('pages through the history, newest first', async () => {
    const hal = await signUp('hal');
    const roomId = await createRoom(hal);
    const socket = await connect(hal.accessToken);
    const sent: number[] = [];
    for (const body of ['one', 'two', 'three', 'four', 'five']) {
      sent.push((await send(socket, 'message', { roomId, body })).id);
    }

    const ids: number[] = [];
    let before: number | null | undefined;
    do {
      const query = before ? `?limit=2&before=${before}` : '?limit=2';
      const page = await app.inject({ method: 'GET', url: `/rooms/${roomId}/messages${query}`, headers: hal.headers });
      const { messages, nextBefore } = page.json<{ messages: { id: number }[]; nextBefore: number | null }>();
      ids.push(...messages.map((message) => message.id));
      before = nextBefore;
    } while (before);

    expect(ids).toEqual(sent.reverse());
  });

  it('limits how fast each user sends messages', async () => {
    const ivy = await signUp('ivy');
    const jon = await signUp('jon');
    const roomId = await createRoom(ivy, 'jon');
    const ivySocket = await connect(ivy.accessToken);
    const jonSocket = await connect(jon.accessToken);

    const refused = next(ivySocket, 'exception');
    for (let i = 1; i <= 11; i++) {
      ivySocket.emit('message', { roomId, body: `Message ${i}` });
    }

    expect(await refused).toMatchObject({ statusCode: 429 });
    // Another user's messages are counted separately.
    expect(await send(jonSocket, 'message', { roomId, body: 'Hello' })).toMatchObject({ body: 'Hello' });
  });
});
```

- `createTestingModule()` مانند `NestFactory.create()` در `main.ts` گزینهٔ `instrument` را می‌پذیرد (در `@nestjs/testing` نسخهٔ 12.6.3 و بالاتر). بدون آن، Handlerهای Gateway بدون Instrument اجرا می‌شوند و NestJS Observe برای هر Event غیرقابل‌Trace خطایی Log می‌کند.
- `open()`، Socket را پیش از اتصال برمی‌گرداند تا نخستین Test از همان ابتدا به `disconnect` گوش دهد. یک Socket ردشده از سوی Server ممکن است پیش از اجرای کد پس از `await` روی `connect`، Event `disconnect` خود را دریافت کند.
- `send()` یک Timeout روی Acknowledgment تنظیم می‌کند. یک پیام ردشده هرگز Acknowledgment نمی‌گیرد، بنابراین بدون Timeout، یک Test منتظر آن به‌جای شکست خوردن معلق می‌ماند.
- `shortLivedToken()` یک Token را دقیقاً به شیوهٔ گزینه‌های `accessToken` در API امضا می‌کند (HS256، Issuer و Audience برابر `chat-api` و `JWT_SECRET` مربوط به Test) که ظرف دو ثانیه از Handshake منقضی می‌شود.

آن‌ها را همراه با Test مربوط به Refresh Token Store از آموزش JWT روی یک پایگاه‌دادهٔ اختصاصی اجرا کنید:

```bash
$ docker exec chat-db psql -U postgres -c "CREATE DATABASE chat_test"
$ TEST_DATABASE_URL=postgres://postgres:chat@localhost:5432/chat_test npm run test:e2e

 Test Files  2 passed (2)
      Tests  13 passed (13)
```

پیام را به‌جای `INSERT ... SELECT` با یک `insert(messages).values()` ساده ذخیره کنید؛ دو Test شکست می‌خورند: پیام غیرعضو ذخیره و Broadcast می‌شود و پیام کاربری که خارج شده نیز همین‌طور. Tracker مربوط به Throttler را حذف کنید؛ Test مربوط به Rate Limit شکست می‌خورد: نخستین پیام Jon رد می‌شود زیرا Ivy سقف شمارندهٔ مشترک آن‌ها را پر کرده است.

#### چک‌لیست Production

همهٔ موارد موجود در [چک‌لیست](/tutorials/rest-api-jwt-authentication#production-checklist) آموزش JWT اینجا هم صدق می‌کند. به‌طور خاص برای چت:

- **پیش از آنکه به چند Instance نیاز پیدا کنید، برای اجرای آن‌ها برنامه‌ریزی کنید.** افزودن Redis Adapter، Presence مشترک و فضای ذخیره‌سازی مشترک Throttler از بخش [اجرای بیش از یک Instance](/tutorials/realtime-chat#اجرای-بیش-از-یک-instance) پیش از راه‌اندازی Instance دوم آسان‌تر است.
- **انتظار اتصال مجدد همهٔ Clientها هنگام Deploy را داشته باشید.** Shutdown Hookها فعال هستند، بنابراین `SIGTERM` مربوط به Deploy اتصال‌های باز را همراه با برنامه می‌بندد. Clientها `transport close` می‌بینند نه `io server disconnect`، و Socket.IO خودش آن‌ها را دوباره به یک Instance در حال اجرا متصل می‌کند و آنجا Roomهای خود را دوباره باز می‌کنند. ظرفیت Instanceها را متناسب با این موج Handshakeها تنظیم کنید.
- **اتصال‌های کاربر مسدود یا حذف‌شده را خودتان ببندید.** Guard پیام بعدی او را رد می‌کند، اما یک Socket باز تا زمان انقضای Access Token خود (تا 15 دقیقه بعد) همچنان پیام‌های Roomهای خود را دریافت می‌کند. Socketهای موجود در کانال کاربر را قطع کنید، به همان شیوه‌ای که `removeFromRoom()` آن‌ها را از یک Room خارج می‌کند.
- **میزان ارسال یک Client را محدود کنید.** Zod Schema هر پیام را به 4,000 نویسه و Throttler نرخ ارسال را محدود می‌کند. `IoAdapter` نیز تعداد پیام‌های یک Client را که هم‌زمان پردازش می‌شوند محدود می‌کند (بخش [محدودیت‌ها](/websockets/adapter#limits) را ببینید).
- **در صورت استفاده از Long-Polling، Origin برنامهٔ وب را مجاز کنید.** اتصال‌های WebSocket مشمول CORS نیستند، اما Requestهای Long-Polling در Socket.IO مشمول آن هستند: اگر Clientها با `transports: ['websocket']` متصل نمی‌شوند، گزینهٔ `cors` را با Origin برنامهٔ وب خود به `@WebSocketGateway()` بدهید.
- **Query تاریخچه را روی Index خود نگه دارید.** `messages_room_id_id_idx` هر صفحه را پوشش می‌دهد. اگر تاریخچه را بر اساس معیار دیگری مانند نویسنده یا عبارت جست‌وجو فیلتر کنید، به Index اختصاصی خود یا یک موتور جست‌وجو نیاز دارید.
- **برای محیط Production یک جفت کلید اختصاصی Observe در نظر بگیرید**. کلیدها را از صفحهٔ **API Keys** پروژه بگیرید و در محیط پلتفرم به‌صورت `OBSERVE_APP_KEY` و `OBSERVE_APP_SECRET` تنظیم کنید. `start:prod` فایل `.env` را بارگذاری نمی‌کند. در این صورت [NestJS Observe](/observability/overview) هر پیام پردازش‌شده توسط `@SubscribeMessage()` را به‌صورت یک Request با پروتکل `ws` با شناسهٔ Operation متشکل از کلاس مربوط به Gateway و الگو، مانند `ChatGateway:message`، گزارش می‌دهد. اتصال‌ها و قطع اتصال‌ها گزارش نمی‌شوند (بخش [WebSocket Gatewayها](/observability/sdk#websocket-gateways) را ببینید).

#### گام‌های بعدی

- به اعضایی که متصل نیستند از طریق ایمیل یا Push، خارج از Request، اطلاع دهید: [ایمیل](/application/mail) و [Queueها](/application/queues).
- برای Roomها Owner و Moderator تعیین کنید، با بررسی مجوز به ازای هر Room: [Authorization](/security/authorization).
- Broadcastها را میان Instanceها به اشتراک بگذارید: [Adapterها](/websockets/adapter#extend-socketio).
- صفحات تاریخچهٔ کند و پیام‌های ردشده را در محیط Production ببینید: [Observability](/observability/overview).
- روی همین پایه یک Backend فروشگاه اینترنتی بسازید: [ساخت Backend فروشگاه اینترنتی](/tutorials/ecommerce-backend).
