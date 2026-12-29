### آپلود و Stream کردن فایل

این فصل فایل‌ها را در هر دو جهت پوشش می‌دهد: دریافت فایل‌هایی که Clientها آپلود می‌کنند، و [Stream کردن فایل‌ها](#stream-کردن-فایلها) به سمت Clientها.

> info **نکته** برای ساخت یک Service کامل آپلود همراه با بررسی نوع و حجم، فضای ذخیره‌سازی S3، سهمیه‌ها و لینک‌های دارای انقضا، راهنمای [ساخت Service آپلود فایل در Node.js](/tutorials/file-uploads) را دنبال کنید.

برای مدیریت آپلود فایل، Nest یک Module داخلی ارائه می‌دهد که بر پایهٔ پکیج [multer](https://github.com/expressjs/multer)، یکی از Middlewareهای Express، ساخته شده است. Multer داده‌های ارسال‌شده در قالب `multipart/form-data` را پردازش می‌کند که عمدتاً برای آپلود فایل با یک HTTP Request از نوع `POST` استفاده می‌شود. این Module کاملاً قابل پیکربندی است؛ بنابراین می‌توانید رفتار آن را متناسب با نیازهای برنامهٔ خود تنظیم کنید.

> warning **هشدار** Multer نمی‌تواند داده‌هایی را که در قالب `multipart/form-data` نیستند پردازش کند.

> info **نکته** اگر برنامهٔ شما روی `FastifyAdapter` اجرا می‌شود، همان Interceptorها از پکیج `@nestjs/platform-fastify` با پشتوانهٔ [@fastify/multipart](https://github.com/fastify/fastify-multipart) به‌جای Multer در دسترس هستند و Decoratorها و Pipeهای توضیح‌داده‌شده در این فصل بدون تغییر کار می‌کنند. تنها مسیر Import تغییر می‌کند؛ بخش [Fastify](/http/file-upload#fastify) را در ادامه ببینید.

> info **نکته** اگر برنامهٔ شما روی `NodeAdapter` اجرا می‌شود، Interceptorها و `MulterModule` را به‌جای `@nestjs/platform-express` از `@nestjs/platform-node` Import کنید. این‌ها همان Interceptorهای مبتنی بر Multer هستند؛ بنابراین تمام مطالب این فصل بدون تغییر اعمال می‌شوند.

برای Type Safety، تعریف‌های Type مربوط به Multer را نصب کنید:

```shell
$ npm i -D @types/multer
```

با نصب این پکیج، می‌توانید از Type `Express.Multer.File` استفاده کنید (Namespace `Express` را با `import {{ '{' }} Express {{ '}' }} from 'express'` Import کنید).

#### مثال پایه

برای آپلود یک فایل واحد، Interceptor `FileInterceptor()` را به Route Handler متصل کنید و فایل را با Decorator `@UploadedFile()` از Request استخراج کنید.

```typescript
@@filename()
@Post('upload')
@UseInterceptors(FileInterceptor('file'))
uploadFile(@UploadedFile() file: Express.Multer.File) {
  console.log(file);
}
@@switch
@Post('upload')
@UseInterceptors(FileInterceptor('file'))
@Bind(UploadedFile())
uploadFile(file) {
  console.log(file);
}
```

> info **نکته** Decorator `FileInterceptor()` از پکیج `@nestjs/platform-express` Export شده است. Decorator `@UploadedFile()` از `@nestjs/common` Export شده است.

Decorator `FileInterceptor()` دو آرگومان می‌پذیرد:

- `fieldName`: نام فیلد فرم HTML که فایل را نگه می‌دارد
- `options`: یک شیء اختیاری از نوع `MulterOptions`. این همان شیئی است که سازندهٔ Multer می‌پذیرد ([گزینه‌های Multer](https://github.com/expressjs/multer#multeropts) را ببینید).

> warning **هشدار** `FileInterceptor()` ممکن است با ارائه‌دهندگان ابری شخص ثالث مانند Google Firebase یا موارد مشابه سازگار نباشد.

#### اعتبارسنجی فایل

اغلب می‌خواهید Metadata فایل ورودی، مانند حجم فایل یا MIME Type آن را اعتبارسنجی کنید. برای این کار، یک [Pipe](/pipes) بسازید و آن را به پارامتر دارای `@UploadedFile()` متصل کنید. مثال زیر یک Pipe ساده برای اعتبارسنجی حجم فایل پیاده‌سازی می‌کند:

```typescript
import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';

@Injectable()
export class FileSizeValidationPipe implements PipeTransform {
  transform(value: any, metadata: ArgumentMetadata) {
    // "value" is an object containing the file's attributes and metadata
    const oneKb = 1000;
    return value.size < oneKb;
  }
}
```

از آن همراه با `FileInterceptor` به شکل زیر استفاده کنید:

```typescript
@Post('file')
@UseInterceptors(FileInterceptor('file'))
uploadFileAndValidate(@UploadedFile(
  new FileSizeValidationPipe(),
  // other pipes can be added here
) file: Express.Multer.File, ) {
  return file;
}
```

برای موارد رایج، Nest یک Pipe داخلی به نام `ParseFilePipe` ارائه می‌دهد که نحوهٔ افزودن اعتبارسنجی‌های جدید فایل را نیز استاندارد می‌کند:

```typescript
@Post('file')
uploadFileAndPassValidation(
  @Body() body: SampleDto,
  @UploadedFile(
    new ParseFilePipe({
      validators: [
        // ... Set of file validator instances here
      ]
    })
  )
  file: Express.Multer.File,
) {
  return {
    body,
    file: file.buffer.toString(),
  };
}
```

`ParseFilePipe` به آرایه‌ای از Validatorهای فایل برای اجرا نیاز دارد. Interface مربوط به Validator در ادامه توضیح داده شده است. این Pipe دو گزینهٔ **اختیاری** نیز می‌پذیرد:

<table>
  <tr>
    <td><code>errorHttpStatusCode</code></td>
    <td>مقدار HTTP Status Code که در صورت شکست <b>هر یک</b> از Validatorها پرتاب می‌شود. پیش‌فرض <code>400</code> (BAD REQUEST) است</td>
  </tr>
  <tr>
    <td><code>exceptionFactory</code></td>
    <td>یک Factory که پیام خطا را دریافت می‌کند و یک خطا برمی‌گرداند.</td>
  </tr>
</table>

Validatorهای مورد استفادهٔ این Pipe یا پیاده‌سازی‌های داخلی هستند یا زیرکلاس‌های خودتان از کلاس انتزاعی `FileValidator`:

```typescript
export abstract class FileValidator<TValidationOptions = Record<string, any>> {
  constructor(protected readonly validationOptions: TValidationOptions) {}

  /**
   * Indicates if this file should be considered valid, according to the options passed in the constructor.
   * @param file the file from the request object
   */
  abstract isValid(file?: any): boolean | Promise<boolean>;

  /**
   * Builds an error message in case the validation fails.
   * @param file the file from the request object
   */
  abstract buildErrorMessage(file: any): string;
}
```

> info **نکته** متد `isValid()` می‌تواند ناهمزمان باشد. برای Type Safety، هنگام استفاده از Express (HTTP Adapter پیش‌فرض)، پارامتر `file` را با نوع `Express.Multer.File` مشخص کنید.

یک `FileValidator` شیء فایل را دریافت می‌کند و آن را بر اساس گزینه‌های ارسالی به سازنده‌اش اعتبارسنجی می‌کند. Nest دو پیاده‌سازی داخلی ارائه می‌دهد:

- `MaxFileSizeValidator` بررسی می‌کند که حجم فایل از مقدار ارائه‌شده بر حسب بایت کمتر باشد.
- `FileTypeValidator` بررسی می‌کند که MIME Type فایل با رشته یا عبارت باقاعدهٔ داده‌شده مطابقت داشته باشد. به‌صورت پیش‌فرض، MIME Type را از روی [Magic Number](https://www.ibm.com/support/pages/what-magic-number) محتوای فایل تشخیص می‌دهد.

قطعه‌کد زیر از هر دو Validator با `ParseFilePipe` استفاده می‌کند:

```typescript
@UploadedFile(
  new ParseFilePipe({
    validators: [
      new MaxFileSizeValidator({ maxSize: 1000 }),
      new FileTypeValidator({ fileType: 'image/jpeg' }),
    ],
  }),
)
file: Express.Multer.File,
```

> warning **هشدار** `FileTypeValidator` تنها ابتدای فایل را بررسی می‌کند. مقادیر `file.mimetype` و `file.originalname` را همچنان Client تعیین می‌کند. اگر `overrideMimeType: true` را تنظیم کنید، فقط مقدار `file.mimetype` با نوع تشخیص‌داده‌شده جایگزین می‌شود. یک فایل همچنین می‌تواند هم‌زمان یک تصویر معتبر و یک HTML معتبر باشد؛ بنابراین هنگام ارائهٔ فایل‌های آپلودشده، نام فایل را خودتان تولید کنید و `X-Content-Type-Options: nosniff` ارسال کنید (بخش [ذخیره‌سازی فایل](/application/file-storage) را ببینید).

> info **نکته** اگر فهرست Validatorها طولانی شد، آرایه را در یک فایل جداگانه تعریف کنید و آن را به‌صورت یک ثابت نام‌گذاری‌شده مانند `fileValidators` Import کنید.

به‌عنوان جایگزین، Validatorها را با کلاس `ParseFilePipeBuilder` ترکیب کنید. این Builder هر Validator را برای شما نمونه‌سازی می‌کند؛ بنابراین تنها گزینه‌های آن‌ها را ارسال می‌کنید:

```typescript
@UploadedFile(
  new ParseFilePipeBuilder()
    .addFileTypeValidator({
      fileType: 'jpeg',
    })
    .addMaxSizeValidator({
      maxSize: 1000
    })
    .build({
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY
    }),
)
file: Express.Multer.File,
```

> info **نکته** به‌صورت پیش‌فرض فایل الزامی است. برای اختیاری کردن آن، `fileIsRequired: false` را در گزینه‌های متد `build()` (کنار `errorHttpStatusCode`) ارسال کنید.

#### آرایه‌ای از فایل‌ها

برای آپلود آرایه‌ای از فایل‌ها که با یک نام فیلد واحد شناسایی می‌شوند، از Decorator `FilesInterceptor()` استفاده کنید (به شکل جمع **Files** در نام آن توجه کنید). این Decorator سه آرگومان می‌پذیرد:

- `fieldName`: همان‌طور که در بالا توضیح داده شد
- `maxCount`: حداکثر تعداد فایل‌های قابل پذیرش (اختیاری)
- `options`: یک شیء اختیاری `MulterOptions`، همان‌طور که در بالا توضیح داده شد

هنگام استفاده از `FilesInterceptor()`، فایل‌ها را از `request` با Decorator `@UploadedFiles()` استخراج کنید.

```typescript
@@filename()
@Post('upload')
@UseInterceptors(FilesInterceptor('files'))
uploadFile(@UploadedFiles() files: Array<Express.Multer.File>) {
  console.log(files);
}
@@switch
@Post('upload')
@UseInterceptors(FilesInterceptor('files'))
@Bind(UploadedFiles())
uploadFile(files) {
  console.log(files);
}
```

> info **نکته** Decorator `FilesInterceptor()` از پکیج `@nestjs/platform-express` Export شده است. Decorator `@UploadedFiles()` از `@nestjs/common` Export شده است.

#### اعتبارسنجی آرایه‌ای از فایل‌ها

برای اعتبارسنجی آرایه‌ای از فایل‌های آپلودشده، یک Pipe ساخته‌شده با `ParseFilePipeBuilder` را به Decorator `@UploadedFiles()` ارسال کنید. Validatorهای ثبت‌شده روی هر فایل در آرایه اجرا می‌شوند.

```typescript
@@filename()
@Post('upload')
@UseInterceptors(FilesInterceptor('files', 5))
uploadFiles(
  @UploadedFiles(
    new ParseFilePipeBuilder()
      .addFileTypeValidator({
        fileType: /^image\/(jpeg|png|gif)$/,
      })
      .addMaxSizeValidator({ maxSize: 5242880 })
      .build({
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      }),
  )
  files: Array<Express.Multer.File>,
) {
  console.log(files);
}
```

#### چند فایل

برای آپلود چند فایل با نام‌های فیلد متفاوت، از Decorator `FileFieldsInterceptor()` استفاده کنید. این Decorator دو آرگومان می‌پذیرد:

- `uploadedFields`: آرایه‌ای از اشیا که هر یک دارای ویژگی الزامی `name` (نام فیلد) و ویژگی اختیاری `maxCount` است
- `options`: یک شیء اختیاری `MulterOptions`، همان‌طور که در بالا توضیح داده شد

هنگام استفاده از `FileFieldsInterceptor()`، فایل‌ها را از `request` با Decorator `@UploadedFiles()` استخراج کنید.

```typescript
@@filename()
@Post('upload')
@UseInterceptors(FileFieldsInterceptor([
  { name: 'avatar', maxCount: 1 },
  { name: 'background', maxCount: 1 },
]))
uploadFile(@UploadedFiles() files: { avatar?: Express.Multer.File[], background?: Express.Multer.File[] }) {
  console.log(files);
}
@@switch
@Post('upload')
@Bind(UploadedFiles())
@UseInterceptors(FileFieldsInterceptor([
  { name: 'avatar', maxCount: 1 },
  { name: 'background', maxCount: 1 },
]))
uploadFile(files) {
  console.log(files);
}
```

برای اعتبارسنجی این فایل‌ها، یک `ParseFilePipe` یا یک Pipe ساخته‌شده با `ParseFilePipeBuilder` را، همانند [آرایه‌ای از فایل‌ها](/http/file-upload#آرایهای-از-فایلها)، به Decorator `@UploadedFiles()` ارسال کنید. Validatorها روی هر فایل از هر فیلد اجرا می‌شوند تا همهٔ فیلدها به یک شکل بررسی شوند.

#### هر فایلی

برای پذیرش فایل‌ها با هر نام فیلدی، از Decorator `AnyFilesInterceptor()` استفاده کنید. این Decorator یک شیء اختیاری `options` می‌پذیرد، همان‌طور که در بالا توضیح داده شد.

هنگام استفاده از `AnyFilesInterceptor()`، فایل‌ها را از `request` با Decorator `@UploadedFiles()` استخراج کنید.

```typescript
@@filename()
@Post('upload')
@UseInterceptors(AnyFilesInterceptor())
uploadFile(@UploadedFiles() files: Array<Express.Multer.File>) {
  console.log(files);
}
@@switch
@Post('upload')
@Bind(UploadedFiles())
@UseInterceptors(AnyFilesInterceptor())
uploadFile(files) {
  console.log(files);
}
```

#### بدون فایل

برای پذیرش `multipart/form-data` بدون اجازهٔ آپلود فایل، از `NoFilesInterceptor` استفاده کنید. این Interceptor فیلدهای Multipart را به‌عنوان ویژگی‌های Body مربوط به Request تنظیم می‌کند. هر Request حاوی فایل با خطای `BadRequestException` رد می‌شود.

```typescript
@Post('upload')
@UseInterceptors(NoFilesInterceptor())
handleMultiPartData(@Body() body) {
  console.log(body)
}
```

#### گزینه‌های پیش‌فرض

می‌توانید گزینه‌های Multer را همان‌طور که در بالا توضیح داده شد به هر File Interceptor ارسال کنید. برای تنظیم گزینه‌های پیش‌فرض، هنگام Import کردن `MulterModule` متد ایستای `register()` را فراخوانی کنید. این متد تمام [گزینه‌های Multer](https://github.com/expressjs/multer#multeropts) را می‌پذیرد.

```typescript
MulterModule.register({
  dest: './upload',
});
```

> info **نکته** کلاس `MulterModule` از پکیج `@nestjs/platform-express` Export شده است.

گزینه‌های ارسالی به یک File Interceptor نسبت به این پیش‌فرض‌ها اولویت دارند. از NestJS نسخهٔ 12.0.4 به بعد، دو شیء `limits` کلید به کلید ادغام می‌شوند؛ بنابراین یک Route که تنها `limits.fileSize` را تنظیم می‌کند، پیش‌فرضی مانند `limits.files` را حفظ می‌کند. اگر یکی از آن‌ها تابع باشد، `limits` مربوط به Interceptor به‌طور کامل جایگزین مقدار پیش‌فرض می‌شود. از NestJS نسخهٔ 12.5 به بعد، هر گزینه یا محدودیت Route که `undefined` یا `null` باشد، مانند مقدار پیکربندی تنظیم‌نشده، نادیده گرفته می‌شود تا مقدار Module حفظ شود. برای برداشتن محدودیت Module روی یک Route، آن را روی `Infinity` تنظیم کنید.

#### پیکربندی ناهمزمان

برای تنظیم گزینه‌های `MulterModule` به‌صورت ناهمزمان به‌جای حالت ایستا، از متد `registerAsync()` استفاده کنید. مانند بیشتر Dynamic Moduleها، از چند روش برای پیکربندی ناهمزمان پشتیبانی می‌کند.

یک روش، استفاده از تابع Factory است:

```typescript
MulterModule.registerAsync({
  useFactory: () => ({
    dest: './upload',
  }),
});
```

مانند سایر [Factory Providerها](/fundamentals/custom-providers#factory-providers-usefactory)، تابع Factory می‌تواند `async` باشد و وابستگی‌ها را از طریق `inject` تزریق کند.

```typescript
MulterModule.registerAsync({
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    dest: configService.get<string>('MULTER_DEST'),
  }),
  inject: [ConfigService],
});
```

به‌عنوان جایگزین، می‌توانید `MulterModule` را به‌جای Factory، با یک کلاس به شکل زیر پیکربندی کنید:

```typescript
MulterModule.registerAsync({
  useClass: MulterConfigService,
});
```

ساختار بالا `MulterConfigService` را درون `MulterModule` نمونه‌سازی می‌کند و متد `createMulterOptions()` آن را برای دریافت شیء گزینه‌ها فراخوانی می‌کند. برای این کار، `MulterConfigService` باید Interface `MulterOptionsFactory` را پیاده‌سازی کند:

```typescript
@Injectable()
class MulterConfigService implements MulterOptionsFactory {
  createMulterOptions(): MulterModuleOptions {
    return {
      dest: './upload',
    };
  }
}
```

اگر می‌خواهید به‌جای ساخت یک نمونهٔ خصوصی درون `MulterModule` از یک Provider موجود برای گزینه‌ها دوباره استفاده کنید، از ساختار `useExisting` استفاده کنید.

```typescript
MulterModule.registerAsync({
  imports: [ConfigModule],
  useExisting: ConfigService,
});
```

همچنین می‌توانید `extraProviders` را به متد `registerAsync()` ارسال کنید. این Providerها با Providerهای Module ادغام می‌شوند.

```typescript
MulterModule.registerAsync({
  imports: [ConfigModule],
  useClass: ConfigService,
  extraProviders: [MyAdditionalProvider],
});
```

این قابلیت زمانی مفید است که تابع Factory یا سازندهٔ کلاس به وابستگی‌های اضافی نیاز داشته باشد.

#### مصرف حافظه و ذخیره‌سازی

به‌صورت پیش‌فرض، Multer از Storage Engine درون‌حافظه‌ای خود (`memoryStorage()`) استفاده می‌کند: هر فایل آپلودشده به‌طور کامل در حافظه خوانده می‌شود و پیش از اجرای Route Handler به‌صورت یک `Buffer` روی `file.buffer` در دسترس قرار می‌گیرد. این روش برای فایل‌های کوچک (تصاویر پروفایل یا وارد کردن داده‌های CSV) راحت است، اما هر آپلود در حال انجام به اندازهٔ حجم خود حافظه اشغال می‌کند؛ بنابراین فایل‌های حجیم یا تعداد زیادی آپلود هم‌زمان می‌تواند به‌سرعت حافظهٔ فرایند شما را تمام کند.

> warning **هشدار** Multer به‌صورت پیش‌فرض حجم فایل‌های آپلودشده را محدود نمی‌کند. هنگامی که فایل‌ها را در حافظه نگه می‌دارید، همیشه `limits.fileSize` را تنظیم کنید.

##### محدودیت حجم فایل

برای رد کردن فایل‌های بیش از حد حجیم، از گزینهٔ `limits` استفاده کنید. هنگام عبور از یک محدودیت، Nest با خطای `413 File too large` (برای `fileSize`) یا `400 Bad Request` (برای سایر محدودیت‌ها مانند `files`) پاسخ می‌دهد و Route Handler فراخوانی نمی‌شود.

```typescript
@Post('upload')
@UseInterceptors(
  FileInterceptor('file', {
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  }),
)
uploadFile(@UploadedFile() file: Express.Multer.File) {
  console.log(file.size);
}
```

> info **نکته** برخلاف `MaxFileSizeValidator` که پس از دریافت کل فایل اجرا می‌شود، `limits.fileSize` باعث می‌شود Multer به‌محض رسیدن به محدودیت، ذخیره کردن فایل را متوقف و Request را رد کند تا فایل‌های بیش از حد بزرگ هرگز به‌طور کامل به حافظه یا Disk نرسند. برای فهرست کامل گزینه‌ها، [محدودیت‌های Multer](https://github.com/expressjs/multer#limits) را ببینید.

از NestJS نسخهٔ 12.5 به بعد، حداکثر تعداد بخش‌ها در یک Request (فیلدهای متنی و فایل‌ها روی هم، یعنی `limits.parts`) مانند Fastify به‌صورت پیش‌فرض برابر 1000 است و Requestهایی با تعداد بخش بیشتر با `400 Too many parts` رد می‌شوند. حتی اگر برای `limits.fields`، `limits.files` یا `maxCount` عددی بزرگ‌تر از 1000 تعیین کنید، تا زمانی که `limits.parts` را افزایش ندهید، همین سقف همچنان برقرار است. برای برداشتن محدودیت، آن را روی `Infinity` تنظیم کنید.

##### محدودیت‌های نام فیلد

نام‌هایی مانند `user[address][city]` یا `tags[2]` برای فیلدها، باعث ایجاد اشیا و آرایه‌های تودرتو در Request Body می‌شوند. دو محدودیت برای این ساختارها وجود دارد: `fieldNestingDepth` برای تعداد سطوح تودرتویی (`a[b][c]` دارای 2 سطح است) و `fieldArrayIndexLimit` برای بالاترین اندیس آرایه (`tags[2]` از اندیس 2 استفاده می‌کند). اگر Request از یکی از این دو حد فراتر برود، با Response `400 Bad Request` رد می‌شود. پیش‌فرض آن‌ها به‌ترتیب 5 و 1000 است (Multer آن‌ها را نامحدود می‌گذارد) تا یک Request واحد نتواند یک Body با عمق دلخواه یا یک آرایهٔ عظیم بسازد. پیش از NestJS نسخهٔ 12.7، پیش‌فرض `fieldNestingDepth` برابر 32 بود. برای برداشتن هر محدودیت، آن را روی `Infinity` تنظیم کنید.

##### ذخیره‌سازی روی Disk

برای ثابت نگه داشتن مصرف حافظه صرف‌نظر از حجم فایل، آپلودها را با Storage Engine `diskStorage()` روی Disk بنویسید. در این حالت Multer هر فایل را هم‌زمان با دریافت به‌صورت Stream روی Disk می‌نویسد و شیء فایل به‌جای `buffer` ویژگی‌های `destination`، `filename` و `path` را ارائه می‌دهد.

```typescript
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { diskStorage } from 'multer';

@Post('upload')
@UseInterceptors(
  FileInterceptor('file', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => {
        cb(null, `${randomUUID()}${extname(file.originalname)}`);
      },
    }),
    limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
  }),
)
uploadFile(@UploadedFile() file: Express.Multer.File) {
  console.log(file.path);
}
```

> info **نکته** توابع `diskStorage()` و `memoryStorage()` از پکیج `multer` Export شده‌اند. به‌عنوان میان‌بر، `dest: './uploads'` ارسال کنید تا فایل‌ها با نام‌های تصادفی روی Disk ذخیره شوند. اگر به‌جای رشته یک تابع `destination` ارسال کنید، ایجاد پوشه بر عهدهٔ خودتان است.

برای اعمال Storage و محدودیت‌های یکسان روی تمام File Interceptorهای یک Module، آن‌ها را به‌صورت [گزینه‌های پیش‌فرض](/http/file-upload#گزینههای-پیشفرض) یا با [پیکربندی ناهمزمان](/http/file-upload#پیکربندی-ناهمزمان) تنظیم کنید.

فایل‌های ذخیره‌شده روی Disk پس از اجرای Route Handler به‌صورت خودکار حذف نمی‌شوند. پس از پردازش، حتی اگر پردازش ناموفق بود، فایل‌ها را حذف کنید (برای نمونه با `unlink()` از `fs/promises`). از NestJS نسخهٔ 12.2 به بعد، اگر یک Pipe، Request را رد کند (برای نمونه به دلیل شکست اعتبارسنجی `ParseFilePipe`)، Route Handler اجرا نمی‌شود و فایل‌های ذخیره‌شده پس از ارسال Response خطا حذف می‌شوند.

##### ارسال فایل‌ها به فضای ذخیره‌سازی خارجی

برای ذخیرهٔ آپلودها در S3، Cloudflare R2 یا یک فضای ذخیره‌سازی خارجی دیگر بدون Buffer کردن در حافظه یا نوشتن فایل موقت، از یک Storage Engine استفاده کنید که هر فایل را هم‌زمان با دریافت به مقصدش Stream کند. پکیج [`@nestjs/storage`](/application/file-storage) یکی از آن‌ها یعنی `uploadToDisk()` را ارائه می‌دهد که به‌عنوان گزینهٔ `storage` به `FileInterceptor()` ارسال می‌کنید. بخش [آپلود عکس‌های محصولات](/application/file-storage#آپلود-عکسهای-محصولات) را ببینید. هر [Storage Engine](https://github.com/expressjs/multer/blob/main/StorageEngine.md) دیگر در Multer نیز به همین شکل کار می‌کند.

> info **نکته** در `FastifyAdapter` همچنین می‌توانید فایل را به‌صورت Stream درون Route Handler با `FileStreamInterceptor()` دریافت کنید. بخش [آپلودهای Stream](/http/file-upload#آپلودهای-stream) را ببینید.

#### Fastify

از NestJS نسخهٔ 12.1 به بعد، برنامه‌های اجراشده روی `FastifyAdapter` (بخش [Fastify Adapter](/http/performance#fastify-adapter) را ببینید) می‌توانند آپلود فایل را با همان API، با پشتوانهٔ Plugin [@fastify/multipart](https://github.com/fastify/fastify-multipart) به‌جای Multer، مدیریت کنند. Interceptorهای توضیح‌داده‌شده در این فصل همان آرگومان‌ها و گزینه‌ها را می‌پذیرند، داده‌ها را به همان شکل در Request قرار می‌دهند و در صورت بروز خطا همان Responseهای خطا را برمی‌گردانند، در حالی که `@UploadedFile()`، `@UploadedFiles()`، `ParseFilePipe`، `ParseFilePipeBuilder` و Validatorهای داخلی فایل بدون تغییر کار می‌کنند.

ابتدا Plugin را نصب کنید:

```bash
$ npm i @fastify/multipart
```

نیازی به ثبت آن نیست: `FastifyAdapter` به‌محض اینکه برنامهٔ شما از یکی از Upload Interceptorها استفاده کند، Plugin را به‌صورت خودکار ثبت می‌کند (در برنامه‌هایی که از آن‌ها استفاده نمی‌کنند اصلاً ثبت نمی‌شود). اگر پکیج نصب نشده باشد، راه‌اندازی برنامه با خطا مواجه می‌شود و نام پکیج در پیام خطا می‌آید.

سپس Interceptorها را به‌جای `@nestjs/platform-express` از `@nestjs/platform-fastify/multipart` Import کنید. بقیهٔ Controller یکسان می‌ماند، با این تفاوت که فایل‌ها دارای Type `UploadedMultipartFile` هستند:

```typescript
import {
  Controller,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  FileInterceptor,
  type UploadedMultipartFile,
} from '@nestjs/platform-fastify/multipart';

@Controller('files')
export class FilesController {
  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 1000 }),
          new FileTypeValidator({ fileType: 'image/png' }),
        ],
      }),
    )
    file: UploadedMultipartFile,
  ) {
    console.log(file);
  }
}
```

> info **نکته** هر آنچه از `@nestjs/platform-fastify/multipart` Export شده، از ریشهٔ پکیج `@nestjs/platform-fastify` نیز دوباره Export شده است. این Interceptorها تنها با `FastifyAdapter` کار می‌کنند: با `ExpressAdapter` برنامه هنگام راه‌اندازی شکست می‌خورد؛ بنابراین آنجا همچنان آن‌ها را از `@nestjs/platform-express` Import کنید.

جدول زیر API مربوط به Express را به همتای Fastify آن نگاشت می‌کند:

| `@nestjs/platform-express` | `@nestjs/platform-fastify/multipart` |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `FileInterceptor()`, `FilesInterceptor()`, `FileFieldsInterceptor()`, `AnyFilesInterceptor()`, `NoFilesInterceptor()` | همان نام‌ها، آرگومان‌ها و گزینه‌ها |
| `MulterOptions` | `MultipartOptions` |
| `MulterModule`, `MulterOptionsFactory`, `createMulterOptions()` | `MultipartModule`, `MultipartOptionsFactory`, `createMultipartOptions()` |
| `Express.Multer.File` | `UploadedMultipartFile` |
| `memoryStorage()` و `diskStorage()` از پکیج `multer` | `memoryStorage()` و `diskStorage()` |
| - | `FileStreamInterceptor()` (بخش [آپلودهای Stream](/http/file-upload#آپلودهای-stream) را ببینید) |

گزینه‌های Interceptor همان مواردی هستند که Multer می‌پذیرد: `dest`، `storage`، `limits` (یک شیء یا تابعی که Request را دریافت می‌کند و چنین شیئی برمی‌گرداند)، `fileFilter`، `preservePath` و `defParamCharset`. فایل‌های آپلودشده مانند Multer در `req.file` یا `req.files` و فیلدهای متنی در `req.body` در دسترس هستند. `UploadedMultipartFile` همان ساختار `Express.Multer.File` را دارد؛ بنابراین به پکیج `@types/multer` نیازی ندارید.

`MultipartModule` مانند `MulterModule` گزینه‌های پیش‌فرض را برای Upload Interceptorهای Module واردکننده تنظیم می‌کند. متد `registerAsync()` آن `useFactory` (با `imports` و `inject`)، `useClass` و `useExisting` را می‌پذیرد.

```typescript
MultipartModule.register({
  dest: './upload',
});
```

##### ذخیره‌سازی

مانند Multer، فایل‌ها در حافظه (در `file.buffer`) نگه داشته می‌شوند، مگر آنکه گزینهٔ `dest` یا `storage` را تنظیم کنید. `dest` هر فایل را با نامی تصادفی در پوشهٔ مشخص‌شده می‌نویسد و تابع `diskStorage()` به شما اجازه می‌دهد پوشه و نام فایل را انتخاب کنید. ذخیره‌سازی روی Disk به‌جای `buffer` ویژگی‌های `destination`، `filename` و `path` را روی فایل تنظیم می‌کند.

```typescript
import {
  diskStorage,
  FileInterceptor,
  type UploadedMultipartFile,
} from '@nestjs/platform-fastify/multipart';

@Post('upload')
@UseInterceptors(
  FileInterceptor('file', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, callback) =>
        callback(null, `${Date.now()}-${file.originalname}`),
    }),
  }),
)
uploadFile(@UploadedFile() file: UploadedMultipartFile) {
  console.log(file.path);
}
```

Storage Engineها از قرارداد Storage Engine در Multer (`_handleFile()` و `_removeFile()`) پیروی می‌کنند؛ بنابراین `multer.diskStorage()` خود Multer و Storage Engineهای شخص ثالث Multer را می‌توان بدون تغییر به‌عنوان `storage` ارسال کرد.

##### محدودیت‌ها

`@fastify/multipart` پیش‌فرض سخت‌گیرانه‌تری برای حجم فایل نسبت به Multer اعمال می‌کند. حداکثر حجم فایل (`fileSize`)، مگر آنکه طور دیگری پیکربندی شود، برابر `bodyLimit` در Fastify (به‌صورت پیش‌فرض 1 MiB) است، در حالی که Multer آن را محدود نمی‌کند. حداکثر تعداد بخش‌ها (`parts`) همانند Multer از NestJS نسخهٔ 12.5 برابر 1000 است. فایل‌های بزرگ‌تر با Response `413 File too large` رد می‌شوند. می‌توانید این محدودیت‌ها را افزایش دهید:

- برای یک Route واحد، با گزینهٔ `limits` در Interceptor
- برای یک Module، با `MultipartModule.register()` یا `registerAsync()`
- برای کل برنامه، با گزینهٔ `multipart` در `FastifyAdapter` که گزینه‌ها را به خود Plugin ارسال می‌کند:

```typescript
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter({
    multipart: { limits: { fileSize: 10 * 1024 * 1024 } },
  }),
);
```

محدودیت‌ها کلید به کلید ادغام می‌شوند. برای هر کلید، مقدار تنظیم‌شده روی Route بر مقدار تنظیم‌شده با `MultipartModule` اولویت دارد و هر دو بر مقدار سراسری برنامه مقدم‌اند. استثناها `fieldNameSize`، `fieldNestingDepth`، `fieldArrayIndexLimit` و `jsonFieldsSize` هستند که Interceptorها آن‌ها را از گزینه‌های Plugin نمی‌خوانند؛ آن‌ها را روی Route یا با `MultipartModule` تنظیم کنید.

فیلدهای متنی ارسال‌شده با Content Type `application/json` به‌صورت Parseشده می‌رسند (بخش [تفاوت‌ها با Multer](/http/file-upload#تفاوتها-با-multer) را ببینید). از NestJS نسخهٔ 12.5 به بعد، متن JSON این فیلدها در مجموع به 1 MiB به‌ازای هر Request محدود شده است (برابر با `bodyLimit` پیش‌فرض Fastify) و Requestهایی با حجم بیشتر از آن با `400 JSON field values too large` رد می‌شوند. این محدودیت را با `limits.jsonFieldsSize` افزایش دهید یا برای برداشتن آن، مقدار این گزینه را روی `Infinity` تنظیم کنید.

##### ثبت Plugin

گزینهٔ `multipart` در `FastifyAdapter` نحوهٔ ثبت Plugin `@fastify/multipart` را کنترل می‌کند:

- تنظیم‌نشده (پیش‌فرض): Adapter هنگامی که از یک Upload Interceptor استفاده شود Plugin را ثبت می‌کند، مگر آنکه از قبل ثبت شده باشد
- یک شیء گزینه‌ها (`FastifyMultipartOptions`، برای نمونه `limits`): Adapter هنگام مقداردهی اولیهٔ برنامه، Plugin را با این گزینه‌ها ثبت می‌کند
- `true`: مشابه بالا، با گزینه‌های پیش‌فرض Plugin
- `false`: Adapter هرگز Plugin را ثبت نمی‌کند؛ برای برنامه‌هایی که خودشان آن را ثبت می‌کنند یا Requestهای Multipart را با کتابخانهٔ دیگری Parse می‌کنند (Upload Interceptorها همچنان به `@fastify/multipart` نیاز دارند و اگر ثبت نشده باشد برنامه در زمان راه‌اندازی شکست می‌خورد)

هنگامی که یک Upload Interceptor خارج از سامانهٔ Dependency Injection نمونه‌سازی شود (برای نمونه `new (FileInterceptor('file'))()` ارسالی به `app.useGlobalInterceptors()`)، این گزینه را روی `true` تنظیم کنید (یا شیء گزینه‌ها ارسال کنید)، زیرا نمونه‌سازی خارج از سامانهٔ Dependency Injection باعث ثبت خودکار Plugin نمی‌شود. همین موضوع زمانی صدق می‌کند که Upload Interceptorها تنها در [Moduleهای دارای Lazy Loading](/fundamentals/lazy-loading-modules) استفاده شوند که پس از شروع برنامه بارگذاری می‌شوند، زیرا در آن زمان دیگر نمی‌توان Plugin ثبت کرد.

اگر ترجیح می‌دهید Plugin را خودتان ثبت کنید، آن را پیش یا پس از `app.init()` به `app.register()` ارسال کنید. Adapter این ثبت را بر عهده می‌گیرد تا Plugin تنها یک بار ثبت شود و گزینه‌های شما نسبت به گزینه‌های ارسالی از طریق `multipart` اولویت دارند:

```typescript
import multipart from '@fastify/multipart';

const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter(),
);
await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });
```

> warning **هشدار** ثبت مستقیم `@fastify/multipart` روی نمونهٔ Fastify (`app.getHttpAdapter().getInstance().register(multipart)`) یا ارسال یک `import()` پویا از آن به `app.register()` تنها پیش از `app.init()` (که `app.listen()` برای شما فراخوانی می‌کند) کار می‌کند. پس از آن، Adapter از قبل Plugin را برای Upload Interceptorهای شما ثبت کرده است و Fastify با خطای `FST_ERR_DEC_ALREADY_PRESENT` شکست می‌خورد. به‌جای آن از `app.register(multipart)` یا گزینهٔ `multipart` استفاده کنید، یا گزینه را روی `false` قرار دهید تا خودتان Plugin را مدیریت کنید.

##### آپلودهای Stream

Interceptorهایی که تا اینجا توضیح داده شدند، هر فایل را پیش از اجرای Route Handler (در حافظه یا روی Disk) ذخیره می‌کنند. برای پردازش فایل هم‌زمان با دریافت آن، برای نمونه برای Pipe کردن یک آپلود حجیم به مقصد نهایی‌اش، از `FileStreamInterceptor()` استفاده کنید که تنها در Fastify در دسترس است. این Interceptor نام فیلد نگهدارندهٔ فایل و یک شیء گزینه‌های اختیاری (مشابه سایر Interceptorها به‌جز `dest` و `storage`) می‌پذیرد و به Route Handler فایلی با ویژگی `stream` به‌جای `buffer` تحویل می‌دهد:

```typescript
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  FileStreamInterceptor,
  MultipartFileStream,
} from '@nestjs/platform-fastify/multipart';

@Post('upload')
@UseInterceptors(
  FileStreamInterceptor('file', { limits: { fileSize: 1024 * 1024 * 1024 } }),
)
async uploadFile(@UploadedFile() file: MultipartFileStream, @Body() body) {
  const path = join('uploads', randomUUID());
  await pipeline(file.stream, createWriteStream(path));
  return { originalname: file.originalname, path, body };
}
```

از آنجا که فایل هرگز Buffer نمی‌شود، چند قاعده برقرار است:

- فیلدهای متنی باید در فرم پیش از فایل قرار گیرند. فیلدهایی که پیش از آن ارسال شوند در `req.body` (`@Body()`) در دسترس هستند، در حالی که بخش‌های پس از فایل Parse نمی‌شوند.
- تنها یک فایل و در فیلد مشخص‌شده پذیرفته می‌شود. وجود فایل در هر فیلد دیگری Request را با Response `400 Unexpected file field` رد می‌کند.
- حجم فایل از پیش مشخص نیست؛ بنابراین `MaxFileSizeValidator` اعمال نمی‌شود و بررسی Magic Number در `FileTypeValidator` نیز همین‌طور (گزینهٔ `skipMagicNumbersValidation` آن را روی `true` تنظیم کنید تا تنها MIME Type ارسالی Client مقایسه شود). محدودیت `fileSize` همچنان اعمال می‌شود: به‌محض عبور از آن، Stream با خطای `PayloadTooLargeException` مواجه می‌شود.
- هر بخشی از فایل که Route Handler نخوانده باشد، پیش از ارسال Response دور ریخته می‌شود تا Client بتواند آپلود را تمام کند. هنگامی که Handler یک `StreamableFile` برگرداند (که ممکن است خود آپلود باشد)، باقی‌ماندهٔ فایل پس از ارسال Response دور ریخته می‌شود. به همین دلیل، اگر Handler در پاسخ یک `StreamableFile` حاوی محتوایی غیر از فایل در حال آپلود برمی‌گرداند، بهتر است ابتدا فایل در حال آپلود را بخواند؛ در غیر این صورت، اگر Client همچنان روی اتصالی بدون Keep-Alive در حال آپلود باشد، ممکن است Client با خطای `EPIPE` یا `ECONNRESET` مواجه شود.

##### تفاوت‌ها با Multer

علاوه‌بر [محدودیت‌های پیش‌فرض](/http/file-upload#limits)، Interceptorهای Fastify در موارد زیر با Multer تفاوت دارند:

- یک فیلد متنی با اندازهٔ دقیق `fieldSize` بایت پذیرفته می‌شود، در حالی که Multer آن را رد می‌کند.
- نام‌های فیلدی که می‌توانند Prototype را آلوده کنند (`constructor` یا نام‌هایی با بخش `__proto__`، `constructor` یا `prototype` مانند `user[constructor]`) Request را با Response `400 Invalid field name` رد می‌کنند. Multer آن‌ها را می‌پذیرد.
- فیلدهای متنی ارسال‌شده با Header `Content-Type: application/json` به‌صورت Parseشده در دسترس قرار می‌گیرند و در صورت نامعتبر بودن JSON، درخواست با Response `400` رد می‌شود (قابلیت `@fastify/multipart`). خطوط Header بدقالب در بخش‌ها نادیده گرفته می‌شوند، در حالی که Multer Request را با Response `400` رد می‌کند.
- توابع `fileFilter` و Storage Engineها به‌جای Request مربوط به Express، Request مربوط به Fastify را دریافت می‌کنند.
- گزینهٔ `attachFieldsToBody` در Plugin پشتیبانی نمی‌شود، زیرا پیش از اجرای Interceptorها Body مربوط به Request را مصرف می‌کند.
- گزینه‌های `highWaterMark`، `fileHwm`، `defCharset` و `streamHandler` در Multer توسط Interceptorها پشتیبانی نمی‌شوند.

#### مثال

یک مثال اجرایی از آپلود فایل [اینجا](https://github.com/nestjs/nest/tree/master/sample/29-file-upload) در دسترس است.

#### Stream کردن فایل‌ها

برای ارسال یک فایل از یک Route Handler، می‌توانید یک Stream را به شیء Response Pipe کنید:

```typescript
@Controller('file')
export class FileController {
  @Get()
  getFile(@Res() res: Response) {
    const file = createReadStream(join(process.cwd(), 'package.json'));
    file.pipe(res);
  }
}
```

با این رویکرد، Handler کنترل Response را در دست می‌گیرد؛ بنابراین منطق [Interceptor](/interceptors) پس از Controller دیگر اجرا نمی‌شود. در عوض، یک نمونهٔ `StreamableFile` برگردانید تا Nest آن را برای شما به Response Pipe کند. برای محتوایی که فایل نیست، مانند Tokenهای یک LLM، بخش [Responseهای Stream](/http/streaming-responses) را ببینید.

> info **توجه** Stream کردن فایل‌ها برای **برنامه‌های HTTP** کاربرد دارد. مثال‌های زیر برای برنامه‌های GraphQL یا Microservice کاربرد ندارند.

##### کلاس StreamableFile

یک `StreamableFile` محتوای قابل ارسال را نگه می‌دارد. سازندهٔ آن یک Stream از نوع `Readable` یا یک `Uint8Array` (از جمله `Buffer`) می‌پذیرد. مثال زیر به‌جای Response از نوع JSON، فایل `package.json` را برمی‌گرداند. همین رویکرد برای تصاویر، اسناد و هر نوع فایل دیگری کار می‌کند:

```typescript
import { Controller, Get, StreamableFile } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';

@Controller('file')
export class FileController {
  @Get()
  getFile(): StreamableFile {
    const file = createReadStream(join(process.cwd(), 'package.json'));
    return new StreamableFile(file);
  }
}
```

> info **نکته** کلاس `StreamableFile` از پکیج `@nestjs/common` Export شده است.

هیچ‌یک از دو Interceptor یعنی `ClassSerializerInterceptor` و `StandardSchemaSerializerInterceptor`، Responseهای `StreamableFile` را [Serialize](/application/serialization) نمی‌کنند.

##### Headerهای Response

به‌صورت پیش‌فرض، Header `Content-Type` در Response برابر `application/octet-stream` است. برای تغییر آن و تنظیم Headerهای `Content-Disposition` و `Content-Length`، گزینه‌های `type`، `disposition` و `length` را به سازندهٔ `StreamableFile` ارسال کنید:

```typescript
@Get()
getFile(): StreamableFile {
  const file = createReadStream(join(process.cwd(), 'package.json'));
  return new StreamableFile(file, {
    type: 'application/json',
    disposition: 'attachment; filename="package.json"',
  });
}
```

هنگامی که محتوا یک `Uint8Array` باشد، مقدار `length` به‌صورت پیش‌فرض برابر اندازهٔ آن است. برای Streamها، اگر اندازه را از پیش می‌دانید، `length` را خودتان تنظیم کنید.

Headerهای دارای مقادیر ایستا را می‌توان با Decorator [`@Header()`](/controllers#response-headers) نیز تنظیم کرد:

```typescript
@Get()
@Header('Content-Type', 'application/json')
@Header('Content-Disposition', 'attachment; filename="package.json"')
getFile(): StreamableFile {
  const file = createReadStream(join(process.cwd(), 'package.json'));
  return new StreamableFile(file);
}
```

برای محاسبهٔ Headerها در Runtime، شیء Response را با `passthrough` فعال تزریق کنید تا Nest همچنان `StreamableFile` بازگشتی را ارسال کند:

```typescript
import type { Response } from 'express';

@Get()
getFile(@Res({ passthrough: true }) res: Response): StreamableFile {
  const file = createReadStream(join(process.cwd(), 'package.json'));
  res.set({
    'Content-Type': 'application/json',
    'Content-Disposition': 'attachment; filename="package.json"',
  });
  return new StreamableFile(file);
}
```

##### خطاهای Stream

با Express Adapter، اگر Stream پیش از ارسال هرگونه داده خطایی منتشر کند، Client یک Response `400 Bad Request` دریافت می‌کند و خطا در Log ثبت می‌شود. از NestJS نسخهٔ 12.2 به بعد، Body مربوط به Response دیگر شامل پیام خطا نیست که ممکن بود حاوی مسیر فایل باشد. اگر داده‌ای از قبل ارسال شده باشد، Response پایان می‌یابد. برای سفارشی‌سازی این رفتار، یک Handler به متد `setErrorHandler()` ارسال کنید:

```typescript
@Get()
getReport(): StreamableFile {
  const file = createReadStream(join(process.cwd(), 'report.pdf'));
  return new StreamableFile(file).setErrorHandler((err, res) => {
    if (res.headersSent) {
      res.end();
      return;
    }
    res.statusCode = 404;
    res.send('Report not found');
  });
}
```

متد `setErrorLogger()` تابعی را که خطاها را در Log ثبت می‌کند جایگزین می‌کند: هم خطاهایی که Error Handler پیش‌فرض به آن‌ها پاسخ می‌دهد و هم خطاهایی که Response Stream هنگام نوشتن فایل روی آن منتشر می‌کند.

> info **توجه** Error Handler و Error Logger برای Express Adapter و Node Adapter اعمال می‌شوند. با Fastify Adapter، خطای Stream توسط [لایهٔ Exceptionها](/exception-filters) مدیریت می‌شود؛ بنابراین به‌صورت پیش‌فرض Client یک Response `500 Internal Server Error` دریافت می‌کند.

##### پشتیبانی چندپلتفرمی

Fastify می‌تواند Streamها را بدون `stream.pipe(res)` ارسال کند؛ بنابراین در Fastify کلاس `StreamableFile` به‌طور مطلق الزامی نیست. با این حال، Nest روی هر دو پلتفرم از `StreamableFile` پشتیبانی می‌کند؛ بنابراین کدی که آن را برمی‌گرداند هنگام تغییر میان Express و Fastify بدون تغییر کار می‌کند.
