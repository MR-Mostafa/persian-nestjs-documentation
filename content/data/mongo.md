### Mongo

Nest از دو روش برای یکپارچه‌سازی با پایگاه‌دادهٔ [MongoDB](https://www.mongodb.com/) پشتیبانی می‌کند. می‌توانید یا از Module مربوط به [TypeORM](https://github.com/typeorm/typeorm) که در [فصل TypeORM](/data/typeorm) توضیح داده شده و دارای Connector برای MongoDB است استفاده کنید، یا از [Mongoose](https://mongoosejs.com)، محبوب‌ترین ابزار مدل‌سازی شیء برای MongoDB، بهره بگیرید. در این فصل روش دوم با استفاده از پکیج اختصاصی `@nestjs/mongoose` توضیح داده می‌شود.

> info **نکته** برای ساخت یک CRUD REST API کامل روی MongoDB با شناسه‌های اعتبارسنجی‌شده، خطاهای کلید تکراری، صفحه‌بندی مبتنی بر Cursor و به‌روزرسانی‌هایی که هرگز از دست نمی‌روند، راهنمای [ساخت یک CRUD REST API با Node.js و MongoDB](/tutorials/mongodb-crud-api) را دنبال کنید.

ابتدا وابستگی‌های مورد نیاز را نصب کنید:

```bash
$ npm i @nestjs/mongoose mongoose
```

پس از تکمیل نصب، `MongooseModule` را در `AppModule` ریشه Import کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [MongooseModule.forRoot('mongodb://localhost/nest')],
})
export class AppModule {}
```

متد `forRoot()` همان شیء پیکربندی `mongoose.connect()` از پکیج مربوط به Mongoose را می‌پذیرد؛ همان‌طور که در [راهنمای Connectionهای Mongoose](https://mongoosejs.com/docs/connections.html) توضیح داده شده است.

#### تزریق Model

در Mongoose، همه‌چیز از یک [Schema](https://mongoosejs.com/docs/guide.html) نشأت می‌گیرد. هر Schema به یک Collection در MongoDB نگاشت می‌شود و ساختار Documentهای درون آن Collection را تعریف می‌کند. از Schemaها برای تعریف [Modelها](https://mongoosejs.com/docs/models.html) استفاده می‌شود. Modelها مسئول ایجاد و خواندن Documentها از پایگاه‌دادهٔ MongoDB زیربنایی هستند.

می‌توانید Schemaها را با Decoratorهای NestJS یا به‌صورت دستی با خود Mongoose بسازید. استفاده از Decoratorها برای ساخت Schemaها حجم Boilerplate را به‌شکل چشمگیری کاهش می‌دهد و خوانایی کلی کد را بهبود می‌بخشد.

بیایید `CatSchema` را تعریف کنیم:

```typescript
@@filename(schemas/cat.schema)
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CatDocument = HydratedDocument<Cat>;

@Schema()
export class Cat {
  @Prop()
  name: string;

  @Prop()
  age: number;

  @Prop()
  breed: string;
}

export const CatSchema = SchemaFactory.createForClass(Cat);
```

> info **نکته** همچنین می‌توانید یک تعریف Schema خام با استفاده از کلاس `DefinitionsFactory` (از پکیج `@nestjs/mongoose`) تولید کنید. این کار به شما امکان می‌دهد تعریف Schema تولیدشده از Metadata ارائه‌شده را به‌صورت دستی تغییر دهید. این قابلیت در موارد خاصی مفید است که توصیف همهٔ جزئیات با Decoratorها دشوار است.

Decorator `@Schema()` یک کلاس را به‌عنوان تعریف Schema نشانه‌گذاری می‌کند. این Decorator کلاس `Cat` را به یک Collection در MongoDB با همان نام اما همراه با یک «s» اضافه در انتها نگاشت می‌کند؛ بنابراین نام نهایی Collection برابر `cats` خواهد بود. این Decorator یک آرگومان اختیاری می‌پذیرد که شیء گزینه‌های Schema است. آن را همان شیئی در نظر بگیرید که به‌طور معمول به‌عنوان آرگومان دوم Constructor کلاس `mongoose.Schema` ارسال می‌کنید (برای نمونه `new mongoose.Schema(_, options)`). برای آشنایی بیشتر با گزینه‌های موجود Schema، مستندات [گزینه‌های Schema در Mongoose](https://mongoosejs.com/docs/guide.html#options) را ببینید.

Decorator `@Prop()` یک Property در Document تعریف می‌کند. برای نمونه، تعریف Schema بالا سه Property تعریف می‌کند: `name`، `age` و `breed`. [Schema Typeها](https://mongoosejs.com/docs/schematypes.html) برای این Propertyها به لطف قابلیت‌های Metadata (و Reflection) در TypeScript به‌صورت خودکار استنتاج می‌شوند. با این حال، در سناریوهای پیچیده‌تر که نوع‌ها را نمی‌توان به‌طور ضمنی با Reflection تشخیص داد (برای نمونه آرایه‌ها یا ساختارهای شیء تودرتو)، باید نوع‌ها را به شکل زیر به‌صراحت مشخص کنید:

```typescript
@Prop([String])
tags: string[];
```

به‌عنوان جایگزین، Decorator `@Prop()` یک شیء گزینه‌ها به‌عنوان آرگومان می‌پذیرد (اطلاعات بیشتر را در [گزینه‌های Schema Type موجود](https://mongoosejs.com/docs/schematypes.html#schematype-options) بخوانید). با آن می‌توانید مشخص کنید آیا یک Property الزامی است، مقدار پیش‌فرض تعیین کنید یا آن را به‌عنوان Immutable علامت‌گذاری کنید. برای نمونه:

```typescript
@Prop({ required: true })
name: string;
```

برای تعریف Relation با یک Model دیگر (برای Populate کردن در ادامه) نیز از Decorator `@Prop()` استفاده کنید. برای نمونه، اگر `Cat` یک `Owner` داشته باشد که در Collection دیگری به نام `owners` ذخیره شده است، Property باید دارای گزینه‌های `type` و `ref` باشد:

```typescript
import mongoose from 'mongoose';
import { Owner } from '../owners/schemas/owner.schema.js';

// inside the class definition
@Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Owner' })
owner: Owner;
```

اگر چند Owner وجود داشته باشد، پیکربندی Property شما باید به شکل زیر باشد:

```typescript
@Prop({ type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Owner' }] })
owners: Owner[];
```

اگر قصد ندارید ارجاع به Collection دیگر را همیشه Populate کنید، بهتر است به‌جای آن از `mongoose.Types.ObjectId` به‌عنوان نوع استفاده کنید:

```typescript
@Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Owner' })
// This ensures the field is not confused with a populated reference
owner: mongoose.Types.ObjectId;
```

بعداً هرگاه خواستید این ارجاع را به‌صورت انتخابی Populate کنید، از یک تابع Repository استفاده کنید که نوع درست را مشخص می‌کند:

```typescript
import { Owner } from './schemas/owner.schema.js';

// e.g. inside a service or repository
async findAllPopulated() {
  return this.catModel.find().populate<{ owner: Owner }>("owner");
}
```

> info **نکته** اگر Document خارجی برای Populate کردن وجود نداشته باشد، بسته به [پیکربندی Mongoose](https://mongoosejs.com/docs/populate.html#doc-not-found) شما، نوع می‌تواند `Owner | null` باشد. ممکن است به‌جای آن خطایی پرتاب شود که در این صورت نوع برابر `Owner` است.

در نهایت، می‌توانید یک تعریف Schema **خام** نیز به Decorator ارسال کنید. این کار برای نمونه زمانی مفید است که یک Property نمایانگر شیئی تودرتو باشد که به‌صورت کلاس تعریف نشده است. برای این منظور، از تابع `raw()` در پکیج `@nestjs/mongoose` به شکل زیر استفاده کنید:

```typescript
@Prop(raw({
  firstName: { type: String },
  lastName: { type: String }
}))
details: Record<string, any>;
```

به‌عنوان جایگزین، اگر ترجیح می‌دهید **از Decoratorها استفاده نکنید**، می‌توانید Schema را به‌صورت دستی تعریف کنید. برای نمونه:

```typescript
export const CatSchema = new mongoose.Schema({
  name: String,
  age: Number,
  breed: String,
});
```

فایل `cat.schema` در پوشهٔ `schemas` درون پوشهٔ `cats` قرار می‌گیرد که `CatsModule` نیز در آن تعریف شده است. گرچه می‌توانید فایل‌های Schema را هرجا ترجیح می‌دهید ذخیره کنید، توصیه می‌کنیم آن‌ها را نزدیک اشیای **Domain** مرتبط و در پوشهٔ Module مناسب نگهداری کنید.

بیایید به `CatsModule` نگاهی بیندازیم:

```typescript
@@filename(cats.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CatsController } from './cats.controller.js';
import { CatsService } from './cats.service.js';
import { Cat, CatSchema } from './schemas/cat.schema.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Cat.name, schema: CatSchema }])],
  controllers: [CatsController],
  providers: [CatsService],
})
export class CatsModule {}
```

`MongooseModule` متد `forFeature()` را برای پیکربندی Module، از جمله تعیین اینکه کدام Modelها باید در Scope فعلی ثبت شوند، فراهم می‌کند. برای استفاده از Modelها در Module دیگری نیز، `MongooseModule` را به آرایهٔ `exports` در `CatsModule` اضافه کنید و `CatsModule` را در Module دیگر Import کنید.

پس از ثبت Schema، می‌توانید یک Model از `Cat` را با استفاده از Decorator `@InjectModel()` در `CatsService` تزریق کنید:

```typescript
@@filename(cats.service)
import { Model } from 'mongoose';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cat } from './schemas/cat.schema.js';
import { CreateCatDto } from './dto/create-cat.dto.js';

@Injectable()
export class CatsService {
  constructor(@InjectModel(Cat.name) private catModel: Model<Cat>) {}

  async create(createCatDto: CreateCatDto): Promise<Cat> {
    const createdCat = new this.catModel(createCatDto);
    return createdCat.save();
  }

  async findAll(): Promise<Cat[]> {
    return this.catModel.find().exec();
  }
}
@@switch
import { Model } from 'mongoose';
import { Injectable, Dependencies } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Cat } from './schemas/cat.schema.js';

@Injectable()
@Dependencies(getModelToken(Cat.name))
export class CatsService {
  constructor(catModel) {
    this.catModel = catModel;
  }

  async create(createCatDto) {
    const createdCat = new this.catModel(createCatDto);
    return createdCat.save();
  }

  async findAll() {
    return this.catModel.find().exec();
  }
}
```

#### انتظار برای Indexها

هنگامی که Mongoose یک Model را Compile می‌کند، Collection مربوط به آن Model را می‌سازد و Indexهای تعریف‌شده در Schema آن را در پس‌زمینه ایجاد می‌کند. Nest منتظر پایان این کار نمی‌ماند. در نتیجه، برنامه ممکن است پیش از ایجاد Unique Index به Requestها پاسخ دهد. اگر ساخت Index به دلیلی مانند وجود مقادیر تکراری در Collection با خطا مواجه شود، این خطا تشخیص داده نمی‌شود. برنامه همچنان راه‌اندازی می‌شود و مقادیر تکراری‌ای را می‌پذیرد که Index باید رد می‌کرد. برای آنکه هر Provider مربوط به Model پیش از Resolve شدن منتظر `model.init()` بماند، گزینهٔ `waitForModelInit` را تنظیم کنید (در نسخهٔ 12.0.2 و بالاتر `@nestjs/mongoose` در دسترس است):

```typescript
@Module({
  imports: [MongooseModule.forRoot('mongodb://localhost/nest', { waitForModelInit: true })],
})
export class AppModule {}
```

در `forRootAsync()`، این گزینه را کنار `uri` از Factory برگردانید. با فعال بودن این گزینه، Collection و Indexهای هر Model پیش از تزریق آن ساخته می‌شوند. اگر `init()` ناموفق باشد، راه‌اندازی برنامه با خطای MongoDB متوقف می‌شود. علت خطا می‌تواند وجود کلید تکراری در یک Unique Index (`E11000`)، تداخل گزینه‌های Index یا نداشتن مجوز ساخت Index باشد. برنامه برای راه‌اندازی منتظر می‌ماند تا ساخت Indexها تمام شود. به همین دلیل، ساخت یک Index جدید روی یک Collection بزرگ راه‌اندازی برنامه را به تأخیر می‌اندازد.

می‌توانید این گزینه را برای یک Model مشخص در ورودی `forFeature()` یا `forFeatureAsync()` نیز تنظیم کنید. چه این گزینه را فعال کنید و چه آن را غیرفعال کنید، تنظیم Model بر تنظیم Connection اولویت دارد. Discriminatorهای آن Model نیز از تنظیم Model پیروی می‌کنند:

```typescript
MongooseModule.forFeature([{ name: Cat.name, schema: CatSchema, waitForModelInit: true }]),
```

> info **نکته** تا زمانی که Connection هنوز باز نشده باشد، مانند حالت `lazyConnection: true`، از این انتظار صرف‌نظر می‌شود. با `autoIndex: false`، متد `model.init()` Indexها را نمی‌سازد؛ بنابراین چیزی برای انتظار وجود ندارد. در محیط Production که معمولاً Indexها در یکی از مراحل انتشار ساخته می‌شوند، با `Model.diffIndexes()` بررسی کنید که همهٔ Indexها ساخته شده باشند.

#### Connection

گاهی ممکن است نیاز داشته باشید به شیء بومی [Mongoose Connection](https://mongoosejs.com/docs/api.html#Connection) دسترسی داشته باشید؛ برای نمونه جهت فراخوانی مستقیم APIهای بومی روی آن. Connection مربوط به Mongoose را به شکل زیر با Decorator `@InjectConnection()` تزریق کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Injectable()
export class CatsService {
  constructor(@InjectConnection() private connection: Connection) {}
}
```

#### Sessionها

برای شروع یک Session در Mongoose، به‌جای فراخوانی مستقیم `mongoose.startSession()`، Connection پایگاه‌داده را با `@InjectConnection()` تزریق کنید. این کار با سامانهٔ Dependency Injection در Nest یکپارچه می‌شود و تضمین می‌کند Session روی همان Connection تحت مدیریت Nest آغاز شود.

نمونه‌ای از نحوهٔ شروع یک Session در ادامه آمده است:

```typescript
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Injectable()
export class CatsService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async startTransaction() {
    const session = await this.connection.startSession();
    session.startTransaction();
    // Your transaction logic here
  }
}
```

در این مثال، `@InjectConnection()` شیء Connection مربوط به Mongoose را در Service تزریق می‌کند. سپس می‌توانید `connection.startSession()` را برای شروع یک Session جدید فراخوانی کنید و از آن برای مدیریت Transactionهای پایگاه‌داده و تضمین عملیات Atomic در چند Query استفاده کنید. پس از شروع Transaction، به یاد داشته باشید بر اساس منطق خود آن را Commit یا Abort کنید و پس از پایان کار Session را ببندید.

#### چند پایگاه‌داده

برخی پروژه‌ها به چند Connection پایگاه‌داده نیاز دارند و این Module از آن نیز پشتیبانی می‌کند. برای کار با چند Connection، ابتدا Connectionها را ایجاد کنید. در این حالت، نام‌گذاری Connectionها **الزامی** است.

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRoot('mongodb://localhost/test', {
      connectionName: 'cats',
    }),
    MongooseModule.forRoot('mongodb://localhost/users', {
      connectionName: 'users',
    }),
  ],
})
export class AppModule {}
```

> warning **توجه** چند Connection را بدون نام یا با نام یکسان ایجاد نکنید؛ در غیر این صورت یکدیگر را بازنویسی می‌کنند.

با این پیکربندی، باید برای متد `MongooseModule.forFeature()` مشخص کنید که از کدام Connection استفاده کند:

```typescript
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Cat.name, schema: CatSchema }], 'cats'),
  ],
})
export class CatsModule {}
```

همچنین می‌توانید شیء `Connection` یک Connection مشخص را تزریق کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Injectable()
export class CatsService {
  constructor(@InjectConnection('cats') private connection: Connection) {}
}
```

برای تزریق یک `Connection` مشخص در یک Provider سفارشی (برای نمونه یک Factory Provider)، از تابع `getConnectionToken()` استفاده کنید و نام Connection را به‌عنوان آرگومان ارسال کنید:

```typescript
{
  provide: CatsService,
  useFactory: (catsConnection: Connection) => {
    return new CatsService(catsConnection);
  },
  inject: [getConnectionToken('cats')],
}
```

برای تزریق یک Model از یک Connection نام‌گذاری‌شده، نام Connection را به‌عنوان آرگومان دوم به Decorator `@InjectModel()` ارسال کنید:

```typescript
@@filename(cats.service)
@Injectable()
export class CatsService {
  constructor(@InjectModel(Cat.name, 'cats') private catModel: Model<Cat>) {}
}
@@switch
@Injectable()
@Dependencies(getModelToken(Cat.name, 'cats'))
export class CatsService {
  constructor(catModel) {
    this.catModel = catModel;
  }
}
```

#### Hookها (Middleware)

Middlewareها (که Pre Hook و Post Hook نیز نامیده می‌شوند) توابعی هستند که هنگام اجرای توابع ناهمزمان کنترل به آن‌ها سپرده می‌شود. Middleware در سطح Schema مشخص می‌شود و برای نوشتن Pluginها مفید است ([مستندات Middleware در Mongoose](https://mongoosejs.com/docs/middleware.html) را ببینید). فراخوانی `pre()` یا `post()` پس از Compile کردن یک Model در Mongoose کار نمی‌کند. برای ثبت یک Hook **پیش از** ثبت Model، از متد `forFeatureAsync()` در `MongooseModule` همراه با یک Factory Provider (یعنی `useFactory`) استفاده کنید. با این روش می‌توانید به شیء Schema دسترسی داشته باشید و سپس با متد `pre()` یا `post()` آن، یک Hook روی همان Schema ثبت کنید. برای نمونه:

```typescript
@Module({
  imports: [
    MongooseModule.forFeatureAsync([
      {
        name: Cat.name,
        useFactory: () => {
          const schema = CatSchema;
          schema.pre('save', function () {
            console.log('Hello from pre save');
          });
          return schema;
        },
      },
    ]),
  ],
})
export class AppModule {}
```

مانند سایر [Factory Providerها](/fundamentals/custom-providers#factory-providers-usefactory)، تابع Factory می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند.

```typescript
@Module({
  imports: [
    MongooseModule.forFeatureAsync([
      {
        name: Cat.name,
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => {
          const schema = CatSchema;
          schema.pre('save', function() {
            console.log(
              `${configService.get('APP_NAME')}: Hello from pre save`,
            );
          });
          return schema;
        },
        inject: [ConfigService],
      },
    ]),
  ],
})
export class AppModule {}
```

#### Pluginها

برای ثبت یک [Plugin](https://mongoosejs.com/docs/plugins.html) برای یک Schema مشخص، از متد `forFeatureAsync()` استفاده کنید:

```typescript
import autopopulate from 'mongoose-autopopulate';

@Module({
  imports: [
    MongooseModule.forFeatureAsync([
      {
        name: Cat.name,
        useFactory: () => {
          const schema = CatSchema;
          schema.plugin(autopopulate);
          return schema;
        },
      },
    ]),
  ],
})
export class AppModule {}
```

برای ثبت یک Plugin برای تمام Schemaها به‌صورت یکجا، متد `.plugin()` را روی شیء `Connection` فراخوانی کنید. باید پیش از ساخت Modelها به Connection دسترسی داشته باشید؛ برای این کار از گزینهٔ `connectionFactory` استفاده کنید:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import autopopulate from 'mongoose-autopopulate';

@Module({
  imports: [
    MongooseModule.forRoot('mongodb://localhost/test', {
      connectionFactory: (connection) => {
        connection.plugin(autopopulate);
        return connection;
      }
    }),
  ],
})
export class AppModule {}
```

#### Discriminatorها

[Discriminatorها](https://mongoosejs.com/docs/discriminators.html) سازوکاری برای ارث‌بری Schema هستند. این قابلیت به شما امکان می‌دهد چند Model با Schemaهای هم‌پوشان روی یک Collection مشترک در MongoDB داشته باشید.

فرض کنید می‌خواهید انواع مختلف Eventها را در یک Collection واحد ثبت کنید. هر Event دارای یک برچسب زمانی است.

```typescript
@@filename(event.schema)
@Schema({ discriminatorKey: 'kind' })
export class Event {
  @Prop({
    type: String,
    required: true,
    enum: [ClickedLinkEvent.name, SignUpEvent.name],
  })
  kind: string;

  @Prop({ type: Date, required: true })
  time: Date;
}

export const EventSchema = SchemaFactory.createForClass(Event);
```

> info **نکته** Mongoose، Modelهای Discriminator را از طریق «discriminator key» از هم تشخیص می‌دهد که به‌صورت پیش‌فرض `__t` است. Mongoose یک مسیر از نوع String به نام `__t` به Schemaهای شما اضافه می‌کند و از آن برای ردیابی اینکه هر Document Instance کدام Discriminator است استفاده می‌کند.
> همچنین می‌توانید از گزینهٔ `discriminatorKey` برای تعریف مسیر تفکیک استفاده کنید.

Instanceهای `SignUpEvent` و `ClickedLinkEvent` در همان Collection مربوط به Eventهای عمومی ذخیره می‌شوند.

اکنون بیایید کلاس `ClickedLinkEvent` را به شکل زیر تعریف کنیم:

```typescript
@@filename(click-link-event.schema)
@Schema()
export class ClickedLinkEvent {
  kind: string;
  time: Date;

  @Prop({ type: String, required: true })
  url: string;
}

export const ClickedLinkEventSchema = SchemaFactory.createForClass(ClickedLinkEvent);
```

و کلاس `SignUpEvent`:

```typescript
@@filename(sign-up-event.schema)
@Schema()
export class SignUpEvent {
  kind: string;
  time: Date;

  @Prop({ type: String, required: true })
  user: string;
}

export const SignUpEventSchema = SchemaFactory.createForClass(SignUpEvent);
```

پس از این مرحله، از گزینهٔ `discriminators` برای ثبت Discriminatorهای یک Schema مشخص استفاده کنید. این گزینه با هر دو متد `MongooseModule.forFeature()` و `MongooseModule.forFeatureAsync()` کار می‌کند:

```typescript
@@filename(event.module)
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Event.name,
        schema: EventSchema,
        discriminators: [
          { name: ClickedLinkEvent.name, schema: ClickedLinkEventSchema },
          { name: SignUpEvent.name, schema: SignUpEventSchema },
        ],
      },
    ]),
  ]
})
export class EventsModule {}
```

#### تست

در زمان اجرای Unit Test برای یک برنامه، معمولاً می‌خواهید از هرگونه اتصال به پایگاه‌داده پرهیز کنید تا راه‌اندازی مجموعهٔ تست‌ها ساده‌تر و اجرای آن‌ها سریع‌تر باشد. با این حال، کلاس‌های شما ممکن است به Modelهایی وابسته باشند که از Instance مربوط به Connection دریافت می‌شوند. برای Resolve کردن این کلاس‌ها، Modelهای Mock بسازید.

برای ساده‌تر کردن این کار، پکیج `@nestjs/mongoose` تابع `getModelToken()` را ارائه می‌دهد که بر اساس نام Model یک [Injection Token](/fundamentals/custom-providers#di-fundamentals) آماده برمی‌گرداند. با استفاده از این Token می‌توانید یک پیاده‌سازی Mock را با هر یک از روش‌های استاندارد [Provider سفارشی](/fundamentals/custom-providers)، از جمله `useClass`، `useValue` و `useFactory` ارائه دهید. برای نمونه:

```typescript
@Module({
  providers: [
    CatsService,
    {
      provide: getModelToken(Cat.name),
      useValue: catModel,
    },
  ],
})
export class CatsModule {}
```

در این مثال، هرگاه مصرف‌کننده‌ای با استفاده از Decorator `@InjectModel()` یک `Model<Cat>` تزریق کند، شیء از پیش تعیین‌شدهٔ `catModel` (یک Object Instance) در اختیار آن قرار می‌گیرد.

<app-banner-courses></app-banner-courses>

#### پیکربندی ناهمزمان

هنگامی که نیاز دارید گزینه‌های Module را به‌جای حالت ایستا، به‌صورت ناهمزمان ارسال کنید، از متد `forRootAsync()` استفاده کنید. مانند بیشتر Dynamic Moduleها، Nest چند روش برای پیکربندی ناهمزمان ارائه می‌دهد.

یک روش، استفاده از تابع Factory است:

```typescript
MongooseModule.forRootAsync({
  useFactory: () => ({
    uri: 'mongodb://localhost/nest',
  }),
});
```

مانند سایر [Factory Providerها](/fundamentals/custom-providers#factory-providers-usefactory)، تابع Factory می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند.

```typescript
MongooseModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    uri: configService.get<string>('MONGODB_URI'),
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید `MongooseModule` را به‌جای Factory، با یک کلاس به شکل زیر پیکربندی کنید:

```typescript
MongooseModule.forRootAsync({
  useClass: MongooseConfigService,
});
```

ساختار بالا `MongooseConfigService` را درون `MongooseModule` نمونه‌سازی می‌کند و از آن برای ساخت شیء گزینه‌های مورد نیاز استفاده می‌کند. در این مثال، `MongooseConfigService` باید Interface `MongooseOptionsFactory` را همان‌طور که در زیر نشان داده شده است پیاده‌سازی کند. `MongooseModule` متد `createMongooseOptions()` را روی Instance ساخته‌شده از کلاس ارائه‌شده فراخوانی می‌کند.

```typescript
@Injectable()
export class MongooseConfigService implements MongooseOptionsFactory {
  createMongooseOptions(): MongooseModuleOptions {
    return {
      uri: 'mongodb://localhost/nest',
    };
  }
}
```

برای استفادهٔ مجدد از یک Provider موجود برای گزینه‌ها به‌جای ساخت یک Instance اختصاصی درون `MongooseModule`، از ساختار `useExisting` استفاده کنید. این Provider باید Interface `MongooseOptionsFactory` را پیاده‌سازی کند:

```typescript
MongooseModule.forRootAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

#### Eventهای Connection

می‌توانید با استفاده از گزینهٔ پیکربندی `onConnectionCreate` به [Eventهای Connection](https://mongoosejs.com/docs/connections.html#connection-events) در Mongoose گوش دهید. Nest به‌محض ایجاد هر Connection و پیش از باز شدن آن، این تابع را با همان Connection فراخوانی می‌کند؛ بنابراین می‌توانید Listenerهایی برای Eventهای `connected`، `open`، `disconnected`، `reconnected` و `disconnecting` ثبت کنید، همان‌طور که در زیر نشان داده شده است:

```typescript
MongooseModule.forRoot('mongodb://localhost/test', {
  onConnectionCreate: (connection: Connection) => {
    connection.on('connected', () => console.log('connected'));
    connection.on('open', () => console.log('open'));
    connection.on('disconnected', () => console.log('disconnected'));
    connection.on('reconnected', () => console.log('reconnected'));
    connection.on('disconnecting', () => console.log('disconnecting'));

    return connection;
  },
}),
```

این قطعه کد یک Connection به پایگاه‌دادهٔ MongoDB در نشانی `mongodb://localhost/test` برقرار می‌کند. گزینهٔ `onConnectionCreate` برای پایش وضعیت Connection، Event Listenerهایی تنظیم می‌کند:

- `connected`: هنگامی که Connection با موفقیت برقرار می‌شود، رخ می‌دهد.
- `open`: هنگامی که Connection به‌طور کامل باز و آمادهٔ اجرای عملیات می‌شود، رخ می‌دهد.
- `disconnected`: هنگامی که Connection قطع می‌شود، رخ می‌دهد.
- `reconnected`: هنگامی که Connection پس از قطع شدن دوباره برقرار می‌شود، رخ می‌دهد.
- `disconnecting`: هنگامی که Connection در حال بسته شدن باشد رخ می‌دهد.

همچنین می‌توانید از Property `onConnectionCreate` در پیکربندی‌های ناهمزمان ساخته‌شده با `MongooseModule.forRootAsync()` استفاده کنید:

```typescript
MongooseModule.forRootAsync({
  useFactory: () => ({
    uri: 'mongodb://localhost/test',
    onConnectionCreate: (connection: Connection) => {
      // Register event listeners here
      return connection;
    },
  }),
}),
```

#### Subdocumentها

برای قرار دادن Subdocumentها به‌صورت تودرتو درون یک Document والد، Schemaهای خود را به شکل زیر تعریف کنید:

```typescript
@@filename(name.schema)
@Schema()
export class Name {
  @Prop()
  firstName: string;

  @Prop()
  lastName: string;
}

export const NameSchema = SchemaFactory.createForClass(Name);
```

و سپس در Schema والد به Subdocument ارجاع دهید:

```typescript
@@filename(person.schema)
@Schema()
export class Person {
  @Prop(NameSchema)
  name: Name;
}

export const PersonSchema = SchemaFactory.createForClass(Person);

export type PersonDocumentOverride = {
  name: Types.Subdocument<Types.ObjectId> & Name;
};

export type PersonDocument = HydratedDocument<Person, PersonDocumentOverride>;
```

برای درج چند Subdocument، از آرایه‌ای از Subdocumentها استفاده کنید. اطمینان حاصل کنید که نوع Property را متناسب با آن بازنویسی کرده‌اید:

```typescript
@@filename(person.schema)
@Schema()
export class Person {
  @Prop([NameSchema])
  name: Name[];
}

export const PersonSchema = SchemaFactory.createForClass(Person);

export type PersonDocumentOverride = {
  name: Types.DocumentArray<Name>;
};

export type PersonDocument = HydratedDocument<Person, PersonDocumentOverride>;
```

#### Virtualها

در Mongoose، **Virtual** نوعی Property است که روی یک Document وجود دارد اما در MongoDB ذخیره نمی‌شود. در عوض، هر بار که به آن دسترسی پیدا شود به‌صورت پویا محاسبه می‌شود. Virtualها معمولاً برای مقادیر مشتق‌شده یا محاسبه‌شده، مانند ترکیب فیلدها (برای نمونه ساخت Property `fullName` از ترکیب `firstName` و `lastName`) یا برای ساخت Propertyهایی که به داده‌های موجود در Document وابسته‌اند استفاده می‌شوند.

```ts
class Person {
  @Prop()
  firstName: string;

  @Prop()
  lastName: string;

  @Virtual({
    get: function (this: Person) {
      return `${this.firstName} ${this.lastName}`;
    },
  })
  fullName: string;
}
```

> info **نکته** Decorator `@Virtual()` از پکیج `@nestjs/mongoose` Import می‌شود.

در این مثال، Virtual مربوط به `fullName` از `firstName` و `lastName` به دست می‌آید. با اینکه هنگام دسترسی مانند یک Property عادی رفتار می‌کند، هرگز در Document مربوط به MongoDB ذخیره نمی‌شود.

#### Observability

[NestJS Observe](https://www.observe.nestjs.com/?ref=docs-mongo 'NestJS Observe')، پلتفرم رسمی Observability ما، Queryهای Mongoose را بدون نیاز به پیکربندی ثبت می‌کند. SDK روی Driver `mongodb` زیربنای Mongoose (از جمله نسخهٔ تودرتویی که Mongoose هنگام ناسازگاری نسخه‌ها نصب می‌کند) Instrumentation انجام می‌دهد؛ بنابراین هر دستور به‌صورت یک Span زیر متد اجراکنندهٔ آن در Provider نمایش داده می‌شود و یک Request کند نشان می‌دهد در انتظار کدام Query بوده است. بخش [Queryهای پایگاه‌داده و HTTP خروجی](/observability/sdk#queryهای-پایگاهداده-و-http-خروجی) را ببینید.

#### مثال

یک مثال اجرایی در [مخزن nestjs/nest](https://github.com/nestjs/nest/tree/master/sample/06-mongoose) در دسترس است.
