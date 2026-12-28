### نمای کلی

Nest مستقل از پایگاه‌داده است؛ بنابراین می‌توانید آن را با هر پایگاه‌دادهٔ SQL یا NoSQL یکپارچه کنید. در ساده‌ترین سطح، اتصال Nest به یک پایگاه‌داده به معنای بارگذاری Driver مناسب Node.js برای آن پایگاه‌داده، درست مانند [Express](https://expressjs.com/en/guide/database-integration.html) یا Fastify، و در دسترس قرار دادن Client آن برای سایر بخش‌های برنامه از طریق یک [Provider](/providers) است.

بیشتر برنامه‌ها در سطح بالاتری از انتزاع، با یک ORM یا Query Builder کار می‌کنند. فصل‌های این بخش یکپارچه‌سازی‌های زیر را پوشش می‌دهند:

- **[TypeORM](/data/typeorm)** (`@nestjs/typeorm`): این ORM دارای Entityهای مبتنی بر Decorator و الگوی Repository است و از بیشتر پایگاه‌داده‌های SQL و همچنین MongoDB پشتیبانی می‌کند.
- **[Drizzle](/data/drizzle)** (`@nestjs/drizzle`): یک ORM سبک و TypeScript-first. جدول‌ها را با توابع ساده تعریف می‌کنید و Queryها را با یک Query Builder شبیه به SQL می‌نویسید و Drizzle نوع تمام نتایج را از روی Schema استنتاج می‌کند.
- **[MongoDB](/data/mongodb)** (`@nestjs/mongoose`): Schemaها و Modelهای [Mongoose](https://mongoosejs.com/) برای MongoDB.
- **[Prisma](/data/prisma)**: این ORM از روی یک فایل Schema یک Client با تضمین Type Safety تولید می‌کند. پکیج اختصاصی Nest ندارد و Client تولیدشده را از طریق یک Provider در دسترس قرار می‌دهید.
- **[MikroORM](/data/mikroorm)** (`@mikro-orm/nestjs`، تحت نگهداری تیم MikroORM): یک ORM مبتنی بر الگوهای Data Mapper، Unit of Work و Identity Map.
- **[Sequelize](/data/sequelize)** (`@nestjs/sequelize`): یک ORM مبتنی بر Promise برای پایگاه‌داده‌های SQL. با پکیج `sequelize-typescript` می‌توانید Modelها را با Decorator تعریف کنید.

تیم Nest نگهداری پکیج‌های `@nestjs/typeorm`، `@nestjs/drizzle`، `@nestjs/mongoose` و `@nestjs/sequelize` را بر عهده دارد. این پکیج‌ها قابلیت‌های اختصاصی Nest مانند تزریق Repository یا Model، تست‌پذیری و پیکربندی ناهمزمان را اضافه می‌کنند.

همچنین می‌توانید از هر کتابخانهٔ دیگری به‌طور مستقیم استفاده کنید. برای نمونه، ببینید چگونه می‌توان [یک Nest Module برای Knex.js ساخت](https://dev.to/nestjs/build-a-nestjs-module-for-knex-js-or-other-resource-based-libraries-in-5-minutes-12an). برای Cache کردن نتایج Queryها، بخش [Caching](/data/caching) را ببینید.
