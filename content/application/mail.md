### ایمیل

با پکیج `@nestjs/mail` می‌توانید از برنامهٔ Nest ایمیل بفرستید. ایمیل‌ها را به‌صورت کلاس تعریف می‌کنید، با قالب‌های HTML که مقادیر را Escape می‌کنند رندر می‌کنید، از طریق SMTP یا API ایمیل می‌فرستید و در تست‌ها دوباره می‌خوانید.

> info **نکته** برای ارسال ایمیل از یک Queue در یک برنامهٔ کامل، همراه با تلاش مجدد و بدون ارسال تکراری، آموزش [ارسال ایمیل و اجرای Jobهای پس‌زمینه در Node.js](/tutorials/background-jobs) را دنبال کنید.

وقتی مشتری سفارشی در یک فروشگاه آنلاین غذای گربه و لوازم مرتبط ثبت می‌کند، انتظار دارد ظرف یک دقیقه ایمیل تأیید دریافت کند: فهرست اقلام، مبلغ کل، لینک سفارش و فاکتور به‌صورت PDF. ارسال درست این ایمیل فراتر از فراخوانی یک کتابخانه SMTP است:

- **HTML باید ایمن باشد.** نام محصول یا نام مشتری در نشانه‌گذاری قرار می‌گیرد. بدون Escape، نامی مانند `<script>` یا یک `&` سرگردان چیدمان صفحه را خراب می‌کند یا مشکلات بدتری به بار می‌آورد.
- **ایمیل باید در برابر خطاها مقاوم باشد.** Serverهای ایمیل Greylist می‌کنند، Rate-limit اعمال می‌کنند و از دسترس خارج می‌شوند. اگر ارسال ایمیل هنگام پردازش Request ناموفق باشد، یا سفارشی که قبلاً Commit شده است ناموفق اعلام می‌شود یا ایمیل از دست می‌رود.
- **تست‌ها باید ببینند چه چیزی ارسال شده است.** تست سناریوی «مشتری تأییدیه‌ای با لینک سفارش دریافت می‌کند» به ایمیل رندرشده و لینک‌های آن نیاز دارد، نه به فراخوانی یک متد Mock.

پکیج `@nestjs/mail` این موارد را پوشش می‌دهد. کلاس‌های ایمیل Providerهای قابل‌تزریق هستند که موضوع و بدنه را از داده‌های دارای نوع رندر می‌کنند؛ بنابراین می‌توانند سایر Providerهای شما مانند یک Repository یا تولیدکنندهٔ PDF را تزریق کنند. بدنه از یک فایل قالب HTML می‌آید که توسط یک موتور داخلی کوچک (که هر مقدار درج‌شده را Escape می‌کند)، یا توسط Handlebars یا هر موتور دیگری که متصل کنید رندر می‌شود. Transportها نتیجه را تحویل می‌دهند: SMTP (نوشته‌شده روی `node:net` و `node:tls`) و Resend، Postmark، SendGrid و Amazon SES از طریق APIهای HTTP آن‌ها. تست‌ها Transport را با یک نسخهٔ درون‌حافظه جایگزین می‌کنند و ایمیل‌های دریافتی آن را می‌خوانند. این پکیج هیچ وابستگی‌ای فراتر از خود Nest ندارد.

در این آموزش، ایمیل‌های تأیید سفارش را به API سفارش‌های فروشگاه اضافه می‌کنید:

- محیط توسعه به‌جای ارسال، هر ایمیل را در یک فایل `.eml` می‌نویسد.
- تأییدیه یک کلاس ایمیل است که یک قالب HTML را درون یک Layout مشترک میان همهٔ ایمیل‌ها، همراه با فاکتور پیوست‌شده و لوگوی درون‌خطی رندر می‌کند.
- یک Route پیش‌نمایش ایمیل را بدون ارسال آن در مرورگر نشان می‌دهد.
- ایمیل پس از Commit شدن سفارش، از طریق Outbox، با تلاش مجدد و Dead-letter ارسال می‌شود.
- محیط Production ایمیل‌ها را از طریق SMTP یا Resend (به‌انتخاب یک متغیر محیطی) ارسال می‌کند.

#### نصب

برای شروع، وابستگی مورد نیاز را نصب کنید:

```bash
$ npm i --save @nestjs/mail
```

#### ثبت Module ایمیل

`MailModule` را در Module ریشه، کنار `DrizzleModule` ثبت کنید. آموزش ایمیل به Database برای مشتریان و سفارش‌هایشان و همچنین برای جدول‌های Outbox نیاز دارد که ایمیل از طریق آن‌ها [پس از Commit شدن سفارش ارسال می‌شود](/application/mail#send-after-the-order-commits). در محیط توسعه، `FileMailTransport` به‌جای ارسال، هر ایمیل را در فایلی درون `var/mail` می‌نویسد و `FileTemplateEngine` بدنه‌های ایمیل را از فایل‌های HTML در `mail/templates` رندر می‌کند. Feature Moduleهایی که این Module آن‌ها را Import می‌کند در بخش‌های بعدی ساخته می‌شوند:

```typescript
@@filename(app.module)
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { FileMailTransport, FileTemplateEngine, MailModule } from '@nestjs/mail';
import { drizzle } from 'drizzle-orm/node-postgres';
import { join } from 'node:path';
import * as schema from './database/schema.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      // A pg pool on DATABASE_URL: the customers and orders, and the outbox's tables
      useFactory: () => ({ drizzle, connection: process.env.DATABASE_URL!, schema }),
    }),
    MailModule.forRoot({
      // Development: every mail becomes an .eml file in var/mail instead of leaving the machine
      transport: new FileMailTransport({ directory: 'var/mail' }),
      // Mail bodies are HTML files in mail/templates, wrapped in mail/templates/layout.html
      templates: new FileTemplateEngine({
        dir: join(import.meta.dirname, 'mail/templates'),
        layout: 'layout',
        // Development reads the files for every mail, so edits show up without a restart
        cache: process.env.NODE_ENV === 'production',
      }),
      from: 'Orders <orders@example.com>',
    }),
    OrdersModule,
    NotificationsModule,
  ],
})
export class AppModule {}
```

- `transport`: نحوهٔ خروج ایمیل از برنامه. هر Transport از کلاس انتزاعی `MailTransport` ارث می‌برد که Injection Token آن نیز هست؛ بنابراین تست‌ها آن را با `overrideProvider(MailTransport)` جایگزین می‌کنند. `FileMailTransport` برای محیط توسعه است: فایل‌های `.eml` را در هر Client ایمیلی باز کنید تا دقیقاً ببینید چه چیزی ارسال می‌شد. این Transport روی دیسک محلی می‌نویسد و به کسی نمی‌رسد؛ بنابراین [در محیط Production](/application/mail#send-in-production) برنامه به SMTP یا Resend جابه‌جا می‌شود.
- `templates`: ایمیل‌هایی را که یک قالب مشخص می‌کنند رندر می‌کند. `FileTemplateEngine` فایل‌های `.html` را از `dir` می‌خواند و هر ایمیل را درون قالب `layout` یعنی `mail/templates/layout.html` قرار می‌دهد. مسیر نسبی `dir` نسبت به دایرکتوری کاری Resolve می‌شود؛ وقتی با `import.meta.dirname` ساخته شود، صرف‌نظر از محل اجرای برنامه، به مسیری در کنار فایل Compileشدهٔ `app.module.js` اشاره می‌کند. قالب‌ها پس از Compile در Cache نگه داشته می‌شوند. با خاموش بودن `cache`، مانند اینجا بیرون از Production، هر ایمیل فایل‌ها را دوباره می‌خواند تا ویرایش قالب بدون راه‌اندازی مجدد در ایمیل بعدی دیده شود.
- `from`: فرستندهٔ پیش‌فرض. هر پیام می‌تواند آن را جایگزین کند.

Compiler زبان TypeScript فایل‌های HTML را به `dist` کپی نمی‌کند. قالب‌ها را به [Assets](/cli/monorepo#assets) در `nest-cli.json` اضافه کنید تا در `dist/mail/templates` کنار `app.module.js` قرار گیرند:

```json
{
  "compilerOptions": {
    "assets": ["mail/templates/**/*"],
    "watchAssets": true
  }
}
```

با `watchAssets`، دستور `nest start --watch` هر بار که قالبی را ذخیره کنید آن را به `dist` کپی می‌کند.

> info **نکته** این آموزش برای کوتاه ماندن مستقیماً `process.env` را می‌خواند. در یک برنامهٔ واقعی، محیط را از طریق [`@nestjs/config`](/application/configuration) با یک Schema اعتبارسنجی بارگذاری کنید تا نبود `DATABASE_URL` یا `SMTP_URL` برنامه را هنگام راه‌اندازی متوقف کند، و مقادیر را در Factoryها از `ConfigService` بخوانید.

`MailModule` سراسری است و `Mailer` (برای ارسال ایمیل) و `MailEvents` (برای گزارش موارد ارسال‌شده و ناموفق) را ارائه می‌دهد. نبود `transport` یا نامعتبر بودن `from` برنامه را هنگام راه‌اندازی با پیامی که نام گزینه را ذکر می‌کند متوقف می‌کند.

#### نوشتن ایمیل تأیید سفارش

بدنهٔ ایمیل یک قالب HTML است. مقادیر میان آکولادهای دوتایی قرار می‌گیرند و بلوکی مانند `#each` بخش خود از قالب را برای هر عضو فهرست تکرار می‌کند:

```html
@@filename(mail/templates/order-confirmation.html)
<p>Hi {{ '{' }}{{ '{' }} customer.name {{ '}' }}{{ '}' }},</p>
<p>thank you for your order! We are packing it now.</p>
<table>
  <tr><th>Product</th><th>Qty</th><th>Price</th></tr>
  {{ '{' }}{{ '{' }}#each items{{ '}' }}{{ '}' }}
  <tr>
    <td>{{ '{' }}{{ '{' }} name {{ '}' }}{{ '}' }}</td>
    <td>{{ '{' }}{{ '{' }} quantity {{ '}' }}{{ '}' }}</td>
    <td>{{ '{' }}{{ '{' }} price {{ '}' }}{{ '}' }}</td>
  </tr>
  {{ '{' }}{{ '{' }}/each{{ '}' }}{{ '}' }}
</table>
<p><strong>Total: {{ '{' }}{{ '{' }} total {{ '}' }}{{ '}' }}</strong></p>
<p><a href="{{ '{' }}{{ '{' }} orderUrl {{ '}' }}{{ '}' }}">View your order</a></p>
```

هر ایمیل درون Layout قرار می‌گیرد. Layout ایمیل رندرشده را با آکولادهای سه‌تایی دور `body` جای‌گذاری می‌کند و امضا را که یک Partial در `mail/templates/partials/signature.html` است وارد می‌کند:

```html
@@filename(mail/templates/layout.html)
<!DOCTYPE html>
<html>
<body>
{{ '{' }}{{ '{' }}{{ '{' }} body {{ '}' }}{{ '}' }}{{ '}' }}
{{ '{' }}{{ '{' }}> signature{{ '}' }}{{ '}' }}
</body>
</html>
```

```html
@@filename(mail/templates/partials/signature.html)
<p>The customer care team</p>
```

یک کلاس ایمیل Interface `Mailable<TData>` را پیاده‌سازی می‌کند. متد `render()` آن داده‌ها را می‌گیرد و موضوع، نام قالب و Context آن (مقادیری که قالب می‌خواند) را برمی‌گرداند:

```typescript
@@filename(notifications/order-confirmation.mail)
import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';
import type { Customer } from '../customers/customers.repository.js';
import type { Order } from '../orders/order.js';

export interface OrderConfirmation {
  order: Order;
  customer: Customer;
}

const SHOP_URL = process.env.SHOP_URL ?? 'https://shop.example.com';

@Injectable()
export class OrderConfirmationMail implements Mailable<OrderConfirmation> {
  render({ order, customer }: OrderConfirmation) {
    const price = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    return {
      subject: `Your order #${order.number}`,
      // mail/templates/order-confirmation.html, wrapped in the layout
      template: 'order-confirmation',
      // The values the template shows, ready to insert: prices formatted, the link built
      context: {
        customer,
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: price(item.price * item.quantity),
        })),
        total: price(order.total),
        orderUrl: `${SHOP_URL}/orders/${order.id}`,
      },
    };
  }
}
```

این قالب منطق اجرایی ندارد. می‌توانید در آن از مقادیر، بلوک‌های `#if`، `#unless` و `#each`، Partialها و Commentها استفاده کنید، اما قالب از Helper یا Expression پشتیبانی نمی‌کند: کارهایی مانند قالب‌بندی قیمت یا ساخت لینک که به کد نیاز دارند، در کلاس ایمیل انجام می‌شوند. این کد در TypeScript نوع مشخصی دارد و تست می‌شود. این Syntax زیرمجموعه‌ای از Handlebars است (بخش [Syntax قالب](/application/mail#syntax-قالب) را ببینید)؛ بنابراین قالب‌ها بدون تغییر به [موتور دیگری](/application/mail#use-another-template-engine) منتقل می‌شوند.

آکولادهای دوتایی مقدار را Escape می‌کنند. محصولی با نام `Feather wand toy <limited edition>` به `Feather wand toy &lt;limited edition&gt;` تبدیل می‌شود و نام مشتری نمی‌تواند نشانه‌گذاری تزریق کند. دو قاعده اشتباه کردن را دشوار می‌کنند:

- Escape کردن از محتوای عنصر و مقادیر Attribute داخل نقل‌قول محافظت می‌کند؛ بنابراین این‌ها تنها جاهایی هستند که یک مقدار داخل آکولاد دوتایی می‌تواند قرار گیرد. قرار دادن مقدار در هر جای دیگری درون یک تگ خطای Compile است: مانند `href=` که مستقیماً به مقدار وصل شود، یا مقداری که میان Attributeها قرار گیرد. Escape نمی‌تواند از هیچ‌یک از این دو محل محافظت کند (بدون نقل‌قول، یک فاصله در مقدار باعث شروع Attribute جدید می‌شود). مقادیر Attribute را مانند لینک بالا درون نقل‌قول بگذارید. مقادیر یک Partial در محلی که Partial وارد می‌شود بررسی می‌شوند؛ بنابراین همین قاعده در Partialها نیز برقرار است و یک قالب HTML درون Layout باید در محتوای عنصر پایان یابد، نه درون یک تگ، یک Comment یا عنصر `<style>`.
- آکولادهای سه‌تایی مقدار را عیناً درج می‌کنند و برای محتوای HTML که خودتان تولید کرده‌اید به کار می‌روند. در این آموزش فقط `body` در Layout به آن نیاز دارد.

یک مقدار ناموجود مانند Handlebars به‌صورت خالی رندر می‌شود. درون `#each`، `this` همان عضو فعلی است و `@index`، `@first` و `@last` موقعیت آن را توصیف می‌کنند و نامی که عضو نداشته باشد در Context قالب جست‌وجو می‌شود تا یک ردیف بتواند مقداری از بیرون فهرست نشان دهد. قالبی که Compile نشود، ایمیل را با خطای دائمی `MailTemplateError` ناموفق می‌کند که نام فایل و موقعیت را ذکر می‌کند:

```text
order-confirmation.html:5:3: {{ '{' }}{{ '{' }}#each items{{ '}' }}{{ '}' }} is never closed (expected {{ '{' }}{{ '{' }}/each{{ '}' }}{{ '}' }})
```

قالب متنی وجود ندارد. Mailer بخش متن ساده را از HTML استخراج می‌کند: پاراگراف‌ها، ردیف‌های جدول و لینک‌ها به‌صورت `View your order (https://shop.example.com/orders/…)`. Clientهای ایمیلی که HTML نشان نمی‌دهند و فیلترهای هرزنامه آن بخش را می‌خوانند. برای اینکه خودتان آن را بنویسید، فایل `order-confirmation.txt` را کنار فایل HTML قرار دهید: موتور آن را با همان Syntax و بدون Escape به‌عنوان بخش متنی رندر می‌کند.

این کلاس را مانند هر Injectable دیگری به‌عنوان Provider ثبت کنید:

```typescript
@@filename(notifications/notifications.module)
import { Module } from '@nestjs/common';
import { OrderConfirmationMail } from './order-confirmation.mail.js';

@Module({
  providers: [OrderConfirmationMail],
})
export class NotificationsModule {}
```

سپس هنگام ثبت سفارش آن را ارسال کنید. `mailer.send()` کلاس ایمیل و گیرنده را می‌گیرد و نوع `data` از متد `render()` آن کلاس می‌آید:

```typescript
@@filename(orders/orders.service)
async placeOrder({ customerId, items }: PlaceOrderDto): Promise<Order> {
  const customer = await this.customersRepository.findById(customerId);
  if (!customer) {
    throw new BadRequestException(`Unknown customer "${customerId}"`);
  }
  if (!items?.length) {
    throw new BadRequestException('An order needs at least one item');
  }

  const order = await this.db.transaction((tx) => this.insertOrder(tx, customerId, items));

  // After the commit: never inside the transaction, which would stay open, holding its
  // connection and locks, for as long as the mail server takes to answer
  await this.mailer.send(OrderConfirmationMail, {
    to: { name: customer.name, address: customer.email },
    data: { order, customer },
  });
  return order;
}
```

گیرنده شیئی با `name` و `address` است تا نامی که ویرگول یا علامت نقل‌قول دارد به‌صورت یک نام نمایشی واحد باقی بماند. رشته نیز کار می‌کند، مانند `'Ada Lovelace <ada@example.com>'`، اما یک رشته باید دقیقاً یک آدرس داشته باشد: فهرست جداشده با ویرگول خطا پرتاب می‌کند تا نام تایپ‌شده توسط کاربر هرگز نتواند گیرنده‌ای اضافه کند. فهرست گیرنده‌ها آرایه است.

سفارشی ثبت کنید تا فایلی در `var/mail` ظاهر شود. این روش کار می‌کند، اما ایمیل را از درون Request و پس از Commit ارسال می‌کند. بخش [ارسال پس از Commit شدن سفارش](/application/mail#ارسال-پس-از-commit-شدن-سفارش) توضیح می‌دهد چرا این روش کافی نیست و آن را اصلاح می‌کند.

**ایمیل‌های نوشته‌شده به‌صورت درون‌خطی.** ایمیلی که آن‌قدر کوتاه باشد که در TypeScript نوشته شود نیازی به فایل قالب ندارد. `render()` به‌جای `template` و `context`، مقدار `html` ساخته‌شده با Tagged Template `html` را برمی‌گرداند:

```typescript
@@filename(notifications/order-confirmation.mail)
return {
  subject: `Your order #${order.number}`,
  html: html`
    <p>Hi ${customer.name},</p>
    <p>thank you for your order! We are packing it now.</p>
    <table>
      ${order.items.map(
        (item) => html`
          <tr>
            <td>${item.name}</td>
            <td>${item.quantity}</td>
            <td>${price(item.price * item.quantity)}</td>
          </tr>`,
      )}
    </table>
    // ...
};
```

`html` هر مقداری را که درج می‌کنید با همان قواعد قالب Escape می‌کند: مقداری که درون یک تگ باشد باید داخل مقدار نقل‌قول‌شدهٔ یک Attribute قرار گیرد، وگرنه خطا پرتاب می‌کند. قالب‌های تودرتوی `html` و آرایه‌هایی از آن‌ها (مانند ردیف‌های جدول) عیناً درج می‌شوند و `unsafeHtml()`، HTML تولیدشده توسط خودتان را درج می‌کند؛ نام آن خود هشدار است. `mailer.send()` نیز `html` را برای پیامی که بدون کلاس ایمیل ارسال می‌شود می‌پذیرد.

#### پیوست کردن فاکتور و پیش‌نمایش ایمیل

فاکتور یک PDF است که توسط یک Provider کوچک رندر می‌شود. این Provider برای بی‌نیازی مثال از وابستگی خارجی، PDF را به‌صورت دستی با یک فونت داخلی می‌نویسد. یک برنامهٔ واقعی در اینجا از یک کتابخانه PDF یا یک Service رندر استفاده می‌کند. ایمیل فقط به بایت‌ها نیاز دارد:

```typescript
@@filename(notifications/invoice-pdf)
@Injectable()
export class InvoicePdf {
  render(order: Order, customer: Customer): Buffer {
    const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    const lines = [
      `Invoice ${order.number}`,
      `Date: ${order.placedAt.slice(0, 10)}`,
      `Bill to: ${customer.name}`,
      '',
      ...order.items.map((item) => `${item.quantity} x ${item.name}  ${money(item.price * item.quantity)}`),
      '',
      `Total: ${money(order.total)}`,
    ];
    // ...
  }
}
```

`render()` پیوست‌ها را در کنار قالب برمی‌گرداند. فاکتور یک پیوست عادی است. لوگو یک تصویر درون‌خطی است: `cid` آن را بخشی از HTML می‌کند که به‌صورت `cid:logo@example.com` به آن ارجاع می‌دهد. لوگو در ابتدای هر ایمیل می‌آید؛ بنابراین ارجاع آن در Layout قرار می‌گیرد:

```html
@@filename(mail/templates/layout.html)
<!DOCTYPE html>
<html>
<body>
<p><img src="cid:logo@example.com" alt="Logo" width="120" height="32"></p>
{{ '{' }}{{ '{' }}{{ '{' }} body {{ '}' }}{{ '}' }}{{ '}' }}
{{ '{' }}{{ '{' }}> signature{{ '}' }}{{ '}' }}
</body>
</html>
```

کلاس ایمیل لوگو و فاکتور را پیوست می‌کند:

```typescript
@@filename(notifications/order-confirmation.mail)
const LOGO = join(import.meta.dirname, 'assets/logo.png');

@Injectable()
export class OrderConfirmationMail implements Mailable<OrderConfirmation> {
  constructor(private readonly invoicePdf: InvoicePdf) {}

  render({ order, customer }: OrderConfirmation) {
    // ...
    return {
      subject: `Your order #${order.number}`,
      // mail/templates/order-confirmation.html, wrapped in the layout
      template: 'order-confirmation',
      // ...
      attachments: [
        // Inline: the layout's <img> references it by its cid
        { cid: 'logo@example.com', path: LOGO },
        { filename: `invoice-${order.number}.pdf`, content: this.invoicePdf.render(order, customer) },
      ],
    };
  }
}
```

هر ایمیلی که در این Layout رندر شود لوگو را به همین شکل پیوست می‌کند، وگرنه در سربرگ آن تصویر شکسته نمایش داده می‌شود. یک خط دیگر پس از لینک به قالب اضافه می‌شود: `<p>Your invoice is attached.</p>`.

محتوای یک پیوست می‌تواند `Buffer`، رشته یا Stream باشد، یا هنگام ارسال ایمیل از یک `path` محلی خوانده شود. نوع محتوا از نام فایل تعیین می‌شود و نام فایل غیر ASCII طوری Encode می‌شود که هر Client ایمیلی آن را نمایش دهد. Mailer بخش‌ها را همان‌طور که Clientهای ایمیل انتظار دارند می‌چیند: لوگو کنار HTML قرار می‌گیرد تا Client ایمیلی که نسخهٔ متنی را نشان می‌دهد آن را به‌عنوان پیوست فهرست نکند.

> warning **هشدار** هرگز `path` یک پیوست را از ورودی کاربر نسازید. فایل موجود در آن مسیر، هرچه باشد، پیوست می‌شود. URLها رد می‌شوند و واکشی نمی‌شوند.

هنگام کار روی قالب، نمی‌خواهید برای هر تغییر سفارشی ثبت کنید. `mailer.render()` یک کلاس ایمیل را بدون ارسال آن رندر می‌کند. یک Route مخصوص محیط توسعه نتیجه را در مرورگر نشان می‌دهد. با خاموش بودن Cache قالب، با بارگذاری مجدد صفحه، قالب ویرایش‌شده نمایش داده می‌شود:

```typescript
@@filename(notifications/mail-preview.controller)
import { Controller, Get, Header } from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import { OrderConfirmationMail, type OrderConfirmation } from './order-confirmation.mail.js';

const SAMPLE: OrderConfirmation = {
  customer: {
    id: 'sample',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    // ...
  },
  order: {
    id: '00000000-0000-4000-8000-000000000000',
    number: 1001,
    customerId: 'sample',
    items: [
      { productId: 'salmon-kibble-2kg', name: 'Salmon kibble, 2 kg', quantity: 2, price: 2499 },
      { productId: 'feather-wand', name: 'Feather wand toy', quantity: 1, price: 799 },
    ],
    total: 5797,
    placedAt: '2026-09-22T10:00:00.000Z',
  },
};

@Controller('dev/mail')
export class MailPreviewController {
  constructor(private readonly mailer: Mailer) {}

  /** Renders the mail with sample data, without sending it: GET /dev/mail/order-confirmation */
  @Get('order-confirmation')
  @Header('content-type', 'text/html; charset=utf-8')
  async orderConfirmation() {
    const message = await this.mailer.render(OrderConfirmationMail, { data: SAMPLE });

    // Browsers don't resolve cid: references; inline the images as data: URLs instead
    let body = message.html ?? '';
    for (const { cid, contentType, content } of message.attachments) {
      if (cid) {
        body = body.replaceAll(`cid:${cid}`, `data:${contentType};base64,${content.toString('base64')}`);
      }
    }
    return body;
  }
}
```

`render()` شیء نهایی `MailMessage` را برمی‌گرداند: موضوع، HTML و متن استخراج‌شده، پیوست‌ها و `toMime()` برای پیام خام. گیرنده‌ها در اینجا اختیاری هستند. `render()` همچنین یک پیام نوشته‌شده به‌صورت درون‌خطی (مانند موضوع، `template` و `context` آن) را برای پیش‌نمایش قالب بدون کلاس ایمیل می‌پذیرد. این Controller را فقط بیرون از Production ثبت کنید:

```typescript
@@filename(notifications/notifications.module)
@Module({
  // The preview route renders mail with sample data; production doesn't need it
  controllers: process.env.NODE_ENV === 'production' ? [] : [MailPreviewController],
  providers: [OrderConfirmationMail, InvoicePdf],
})
export class NotificationsModule {}
```

#### ارسال دعوت‌نامهٔ تقویم

بازهٔ تحویل، رزرو یا یک جلسه زمانی راحت‌تر پیگیری می‌شود که مستقیماً در تقویم مشتری بنشیند. به پیام گزینهٔ `calendar` بدهید: یک شیء iCalendar (RFC 5545) که برنامهٔ شما می‌سازد و Mailer آن را به شکلی که Clientهای ایمیل برای دعوت‌نامه انتظار دارند ارسال می‌کند تا رویداد را همراه با دکمه‌های پذیرش و رد نشان دهند. `@nestjs/mail` هیچ وابستگی ندارد و خودش رویداد را تولید نمی‌کند. کتابخانه [`ical-generator`](https://github.com/sebbo2002/ical-generator) این کار را انجام می‌دهد و در این مثال استفاده شده است:

```bash
$ npm i --save ical-generator
```

کلاس ایمیل رویداد را در `render()` با `ical-generator` می‌سازد و خروجی `toString()` تقویم (متن iCalendar با شکست خطوط و خطوط تاشده) را به‌عنوان `calendar` برمی‌گرداند:

```typescript
@@filename(notifications/delivery-slot.mail)
import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';
import ical, { ICalAttendeeRole, ICalCalendarMethod, ICalEventStatus } from 'ical-generator';

export interface DeliverySlotChange {
  order: Order;
  customer: Customer;
  start: Date;
  end: Date;
  /** Starts at 0, and goes up each time the slot is moved or cancelled */
  revision: number;
  cancelled?: boolean;
}

@Injectable()
export class DeliverySlotMail implements Mailable<DeliverySlotChange> {
  render({ order, customer, start, end, revision, cancelled = false }: DeliverySlotChange) {
    const calendar = ical({
      prodId: '//Example Shop//Orders//EN',
      method: cancelled ? ICalCalendarMethod.CANCEL : ICalCalendarMethod.REQUEST,
    });
    calendar.createEvent({
      // The same id for every version of this event, so a calendar replaces it instead of adding another
      id: `delivery-${order.id}@shop.example.com`,
      sequence: revision,
      start,
      end,
      summary: `Delivery of order #${order.number}`,
      status: cancelled ? ICalEventStatus.CANCELLED : ICalEventStatus.CONFIRMED,
      organizer: { name: 'Example Shop', email: 'orders@shop.example.com' },
      attendees: [{ name: customer.name, email: customer.email, rsvp: true, role: ICalAttendeeRole.REQ }],
    });

    return {
      subject: cancelled ? `Delivery of order #${order.number} cancelled` : `Delivery of order #${order.number}`,
      html: html`<p>Hi ${customer.name}, ${cancelled ? 'the delivery was cancelled.' : 'your order is on its way. Add the delivery to your calendar.'}</p>`,
      // The method comes from the METHOD that ical-generator wrote into the calendar
      calendar: { content: calendar.toString() },
    };
  }
}
```

`calendar` همچنین یکی از گزینه‌های پیام درون‌خطی ارسال‌شده به `mailer.send()` است و یک ایمیل مبتنی بر قالب آن را در کنار `template` و `context` برمی‌گرداند. فیلدهای آن عبارت‌اند از:

| فیلد | توضیحات |
| --- | --- |
| `content` | شیء iCalendar به‌صورت رشته یا بایت‌های UTF-8. باید شامل `BEGIN:VCALENDAR` باشد. |
| `method` | متد iTIP (RFC 5546): یکی از `PUBLISH`، `REQUEST`، `REPLY`، `ADD`، `CANCEL`، `REFRESH`، `COUNTER` یا `DECLINECOUNTER`. به‌صورت پیش‌فرض برابر `METHOD` موجود در `content` است و اگر `content` این فیلد را داشته باشد، مقدار هر دو باید یکسان باشد. |
| `filename` | نام نسخهٔ پیوست‌شده. به‌صورت پیش‌فرض `invite.ics` است. |

تقویمی که با خودش ناسازگار باشد، پیش از ارسال هر چیزی با `MailMessageError` رد می‌شود: Client ایمیل دعوت‌نامه‌ای را که متد آن هم‌خوانی نداشته باشد نادیده می‌گیرد و به هیچ‌کس خبر نمی‌دهد. Mailer رویداد را دو بار در پیام می‌نویسد، به همان شکلی که `icalEvent` در nodemailer انجام می‌دهد و مدت‌هاست روی Clientهای ایمیل آزموده شده است: به‌عنوان یک بخش `text/calendar` با متد خود در انتهای `multipart/alternative` کنار متن و HTML (جایی که Gmail دنبال آن می‌گردد)، و به‌عنوان یک فایل `.ics` پیوست‌شده برای Clientهایی که فقط پیوست‌ها را می‌خوانند. برخی Clientها بخش اول را نیز بدون نام به‌عنوان پیوست فهرست می‌کنند.

برای تغییر زمان تحویل، ایمیل را دوباره با همان `UID` (`id` رویداد) و یک `SEQUENCE` (`sequence`) بالاتر، یعنی افزایش `revision`، ارسال کنید. تقویمی که از پیش رویداد را دارد آن را به‌روزرسانی می‌کند. برای لغو آن، یک بار دیگر با `SEQUENCE` بالاتر و `METHOD:CANCEL` ارسال کنید که ایمیل هنگام تنظیم بودن `cancelled` همین کار را انجام می‌دهد:

```typescript
// Moved to a new time
await this.mailer.send(DeliverySlotMail, {
  to: customer.email,
  data: { order, customer, start: newStart, end: newEnd, revision: 1 },
});

// Cancelled
await this.mailer.send(DeliverySlotMail, {
  to: customer.email,
  data: { order, customer, start: newStart, end: newEnd, revision: 2, cancelled: true },
});
```

همهٔ ارائه‌دهندگان نمی‌توانند بخشی به پیام اضافه کنند. `SmtpTransport`، `SesTransport`، `FileMailTransport` و `InMemoryMailTransport` پیام را همان‌گونه که ساخته شده ارسال می‌کنند و `SendGridTransport` رویداد را به‌صورت یک بخش محتوای `text/calendar` پس از متن و HTML و همچنین به‌صورت نسخهٔ پیوست ارسال می‌کند. `ResendTransport` و `PostmarkTransport` راهی برای افزودن بخش جایگزین ندارند؛ بنابراین رویداد را به‌صورت یک پیوست `.ics` منفرد با نوع `text/calendar` و متد آن ارسال می‌کنند که Gmail آن را نیز به‌عنوان دعوت‌نامه نشان می‌دهد.

#### ارسال پس از Commit شدن سفارش

بخش [نوشتن ایمیل تأیید سفارش](/application/mail#نوشتن-ایمیل-تأیید-سفارش) ایمیل را از درون Request و پس از Commit شدن سفارش ارسال می‌کند. در این روش سه مشکل پیش می‌آید:

- **یک Crash میان Commit و ارسال باعث از دست رفتن ایمیل می‌شود.** یک Deployment که فرایند را در لحظهٔ نامناسبی راه‌اندازی مجدد کند، سفارشی پرداخت‌شده را بدون تأییدیه باقی می‌گذارد.
- **از کار افتادن Server ایمیل باعث می‌شود نتیجهٔ یک Request موفق به‌صورت خطا به مشتری اعلام شود.** سفارش ذخیره شده، اما مشتری خطای 500 می‌بیند و ممکن است دوباره سفارش دهد.
- **مشتری منتظر Server ایمیل می‌ماند.** یک تبادل SMTP صدها میلی‌ثانیه طول می‌کشد و کندی Server زمان پاسخ‌گویی به Request را هم افزایش می‌دهد.

این همان مسئلهٔ Dual-write از [آموزش Outbox](/reliability/outbox) است و Outbox (`@nestjs/outbox` که در آن آموزش نصب و راه‌اندازی شد) آن را برطرف می‌کند. سفارش و پیام `order.placed` در یک Transaction واحد Commit می‌شوند و یک Relay پیام را به یک Handler می‌سپارد تا ایمیل را ارسال کند. اگر ارسال ناموفق شود، Relay با Backoff دوباره تلاش می‌کند و پیام‌هایی را که هرگز موفق نمی‌شوند به جدول Dead-letter منتقل می‌کند. Outbox از `PostgresOutboxStore` در `@nestjs/outbox/postgres` استفاده می‌کند تا پیام‌ها را کنار سفارش‌ها در همان Database از نوع PostgreSQL نگه دارد که [`@nestjs/drizzle`](/data/drizzle) برای برنامه ثبت می‌کند. این Store جدول‌هایش را هنگام شروع برنامه در یک Schema اختصاصی می‌سازد؛ بخش [نگهداری پیام‌ها در Database](/reliability/outbox#keep-messages-in-your-database) در آموزش Outbox این جدول‌ها و نحوهٔ اعمال Migrationهای آن‌ها در Production را پوشش می‌دهد.

این بخش Transaction سفارش را دو بار نشان می‌دهد: ابتدا با Drizzle که مسیر اصلی این آموزش است و سپس زیر عنوان «با TypeORM» در انتهای بخش، همان Transaction برای برنامه‌ای که ORM آن TypeORM است. یکی از این دو را انتخاب کنید.

در Module ریشه، `OutboxModule` را Import و Store را به‌عنوان Provider ثبت کنید. برای ثبت Store از یک Factory استفاده کنید که Database مربوط به Drizzle و Registry مربوط به `OutboxStorage` را از طریق Dependency Injection دریافت می‌کند. Store خود را در این Registry ثبت می‌کند. بدون این Store، Outbox پیام‌هایش را در حافظه نگه می‌دارد و هنگام راه‌اندازی مجدد از دست می‌دهد:

```typescript
@@filename(app.module)
@Module({
  imports: [
    // ...
    OutboxModule.forRootAsync({
      useFactory: () => ({
        relay: { enabled: process.env.OUTBOX_RELAY !== 'off' },
        // A mail server that is down for a while doesn't lose the confirmation
        retry: { attempts: 10, backoff: { delay: '10s', maxDelay: '10m' } },
      }),
    }),
    // ...
  ],
  providers: [
    {
      // Messages and inbox records in your database, in a schema of their own (nest_outbox)
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, outboxStorage),
    },
  ],
})
export class AppModule {}
```

`OrdersService` به‌جای ارسال ایمیل، پیام را با `tx` مربوط به Drizzle اضافه می‌کند تا پیام همراه با سفارش Commit یا Rollback شود:

```typescript
@@filename(orders/orders.service)
async placeOrder({ customerId, items }: PlaceOrderDto): Promise<Order> {
  if (!(await this.customersRepository.findById(customerId))) {
    throw new BadRequestException(`Unknown customer "${customerId}"`);
  }
  if (!items?.length) {
    throw new BadRequestException('An order needs at least one item');
  }

  const order = await this.db.transaction(async (tx) => {
    const order = await this.insertOrder(tx, customerId, items);
    // Same transaction: the confirmation mail is queued only if the order commits
    await this.outbox.add(tx, { topic: 'order.placed', payload: order });
    return order;
  });

  this.outbox.notify(); // send now instead of at the next poll
  return order;
}
```

Handler ایمیل را ارسال می‌کند:

```typescript
@@filename(notifications/order-mails.handler)
import { Injectable } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';
import { NonRetryableMessageError, OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { CustomersRepository } from '../customers/customers.repository.js';
import type { Order } from '../orders/order.js';
import { OrderConfirmationMail } from './order-confirmation.mail.js';

@Injectable()
export class OrderMailsHandler {
  constructor(
    private readonly mailer: Mailer,
    private readonly customersRepository: CustomersRepository,
  ) {}

  // Runs after the order committed. The inbox skips messages this consumer already handled.
  @OnOutboxMessage('order.placed', { consumer: 'order-confirmation-mail' })
  async sendConfirmation(order: Order, { message, signal }: OutboxHandlerContext) {
    const customer = await this.customersRepository.findById(order.customerId);
    if (!customer) {
      throw new NonRetryableMessageError(`Customer ${order.customerId} not found`);
    }

    try {
      await this.mailer.send(OrderConfirmationMail, {
        to: { name: customer.name, address: customer.email },
        data: { order, customer },
        // Over SMTP, a redelivery of this message keeps its Message-ID; Resend gets the
        // key as its Idempotency-Key and refuses the duplicate
        idempotencyKey: message.id,
        signal,
        // The outbox retries with its own backoff, and dead-letters what never succeeds
        retry: false,
      });
    } catch (error) {
      // A refused address or sender won't be accepted later: dead-letter it now
      if (error instanceof MailError && error.permanent) {
        throw new NonRetryableMessageError(error.message, { cause: error });
      }
      throw error;
    }
  }
}
```

این Handler را در `NotificationsModule` ثبت کنید که `CustomersModule` را برای Repository آن Import می‌کند:

```typescript
@@filename(notifications/notifications.module)
@Module({
  imports: [CustomersModule],
  // The preview route renders mail with sample data; production doesn't need it
  controllers: process.env.NODE_ENV === 'production' ? [] : [MailPreviewController],
  providers: [OrderConfirmationMail, InvoicePdf, OrderMailsHandler],
})
export class NotificationsModule {}
```

هر گزینه در فراخوانی `send()` وظیفه‌ای دارد:

- **`idempotencyKey`.** Outbox هر پیام را دست‌کم یک بار تحویل می‌دهد. اگر Relay پس از ارسال پیام و پیش از ثبت آن Crash کند، پیام را دوباره می‌فرستد. این کلید ایمیل را در طول این تحویل‌ها شناسایی می‌کند. Header `Message-ID` از آن مشتق می‌شود؛ بنابراین در SMTP نسخهٔ تکراری همان شناسه را دارد که Gmail و سایر گیرندگان برای حذف آن استفاده می‌کنند. `ResendTransport` این کلید را به‌عنوان `Idempotency-Key` به Resend می‌فرستد و Resend نسخهٔ تکراری را تا 24 ساعت رد می‌کند. Postmark، SendGrid و SES خودشان `Message-ID` اختصاص می‌دهند و کلید Idempotency ندارند؛ بنابراین با آن‌ها ارسال مجدد می‌تواند دو بار به مشتری برسد.
- **`signal`.** وقتی اجرای Handler از `publishTimeout` بیشتر شود، Relay آن را Abort می‌کند. Mailer تبادل SMTP یا HTTP Request را متوقف می‌کند.
- **`retry: false`.** در صورت بروز خطای موقت، Mailer به‌صورت پیش‌فرض سه بار دیگر با Backoff برای ارسال ایمیل تلاش می‌کند. در اینجا Outbox خودش در مقیاس دقیقه (به‌جای ثانیه) تلاش مجدد انجام می‌دهد؛ بنابراین Mailer در هر تحویل یک تلاش انجام می‌دهد. اگر هر دو لایه دوباره تلاش کنند، تعداد تلاش‌های آن‌ها در هم ضرب می‌شود.

هر خطایی که این پکیج پرتاب می‌کند از `MailError` ارث می‌برد و پرچم `permanent` آن مشخص می‌کند آیا ارسال مجدد همان پیام می‌تواند موفق شود یا خیر. Response 4xx در SMTP (مانند Greylisting یا پر بودن صندوق پستی)، خطای 429 از یک ارائه‌دهندهٔ HTTP، یک Timeout یا قطع اتصال موقت است: Handler آن را دوباره پرتاب می‌کند و Outbox تلاش مجدد انجام می‌دهد. Response 5xx مانند `550 5.1.1 User unknown` دائمی است: Handler خطای `NonRetryableMessageError` پرتاب می‌کند و Outbox به‌جای ده بار تلاش دیگر، بلافاصله پیام را به Dead-letter می‌فرستد.

وقتی SMTP یکی از چند گیرنده را رد کند، Transaction پیش از ارسال پیام Reset می‌شود؛ بنابراین خطا همیشه به این معناست که هیچ‌کس آن را دریافت نکرده و تلاش مجدد Outbox نمی‌تواند دو بار تحویل دهد. تنها استثنا زمانی است که اتصال پس از انتقال پیام و پیش از Response Server قطع شود. Mailer نمی‌تواند بداند آیا Server آن را نگه داشته یا نه، خطای موقت گزارش می‌دهد و تلاش مجدد آن را دوباره با همان `Message-ID` ارسال می‌کند.

**با TypeORM.** همان Transaction سفارش برای برنامه‌ای که ORM آن TypeORM است. Drizzle همچنان مسیر اصلی این آموزش باقی می‌ماند: از این کد به‌جای کد Drizzle بالا استفاده کنید و این دو را با هم به کار نبرید. Outbox پیام‌هایش را از طریق همان Store روی DataSource مربوط به TypeORM نگه می‌دارد، همان‌طور که در [نگهداری پیام‌ها در Database](/reliability/outbox#keep-messages-in-your-database) در آموزش Outbox نشان داده شده است. برنامهٔ نمونه این نسخه را در `src/typeorm` کنار کد Drizzle آموزش نگه می‌دارد و مشتریان، محصولات و سفارش‌ها را به‌صورت Entity تعریف می‌کند.

`TypeOrmModule` جایگزین `DrizzleModule` در Module ریشه می‌شود، با همان گزینه‌های مشترک با TypeORM CLI، و Factory مربوط به Store، `DataSource` را از طریق `fromTypeOrm()` تزریق می‌کند:

```typescript
@@filename(typeorm/app.module)
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      // The entities and migrations the CLI uses; migrations run on deploy (`migration:run`)
      useFactory: () => ({ ...dataSourceOptions, url: process.env.DATABASE_URL }),
    }),
    // ...
    OutboxModule.forRootAsync({
      useFactory: () => ({
        relay: { enabled: process.env.OUTBOX_RELAY !== 'off' },
        // A mail server that is down for a while doesn't lose the confirmation
        retry: { attempts: 10, backoff: { delay: '10s', maxDelay: '10m' } },
      }),
    }),
    // ...
  ],
  providers: [
    {
      // Messages and inbox records in your database, in a schema of their own (nest_outbox)
      provide: PostgresOutboxStore,
      inject: [DataSource, OutboxStorage],
      useFactory: (dataSource: DataSource, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromTypeOrm(dataSource) }, outboxStorage),
    },
  ],
})
export class AppModule {}
```

`OrdersService`، Transaction خود را با DataSource باز می‌کند و در همان Transaction که سفارش را ثبت می‌کند، EntityManager آن را به `outbox.add()` می‌دهد. Type Parameter Outbox برابر `EntityManager` از TypeORM است:

```typescript
@@filename(typeorm/orders.service)
@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly customersRepository: CustomersRepository,
    private readonly outbox: Outbox<EntityManager>,
  ) {}

  async placeOrder({ customerId, items }: PlaceOrderDto): Promise<Order> {
    // ... check the customer and the items, as in the Drizzle version

    const order = await this.dataSource.transaction(async (manager) => {
      const order = await this.insertOrder(manager, customerId, items);
      // The transaction's EntityManager: the confirmation mail is queued only if the order commits
      await this.outbox.add(manager, { topic: 'order.placed', payload: order });
      return order;
    });

    this.outbox.notify(); // send now instead of at the next poll
    return order;
  }

  private async insertOrder(manager: EntityManager, customerId: string, items: PlaceOrderDto['items']): Promise<Order> {
    const found = await manager.findBy(ProductEntity, { id: In(items.map((item) => item.productId)) });
    // ... price the lines and total them, as in the Drizzle version
    // The database numbers the order from its sequence: 1001, 1002, ...
    const { generatedMaps } = await manager.insert(OrderEntity, { id, customerId, items: lines, total, placedAt });
    const { number } = generatedMaps[0] as Pick<OrderEntity, 'number'>;
    return { id, number, customerId, items: lines, total, placedAt: placedAt.toISOString() };
  }
}
```

`OrderEntity` ستون `number` را به‌عنوان یک ستون Identity (`generated: 'identity'`) تعریف می‌کند؛ بنابراین `manager.insert()` عددی را که Database اختصاص داده در `generatedMaps` برمی‌گرداند. یک Entity نمی‌تواند نقطهٔ شروع Sequence را مشخص کند؛ بنابراین Migration مربوط به Seed مثال، آن را کنار مشتریان و محصولاتی که درج می‌کند مجدداً از 1001 شروع می‌کند. Handler و `NotificationsModule` بدون تغییر می‌مانند و `CustomersRepository` مانند بقیهٔ برنامه مشتری را با TypeORM می‌خواند.

#### ارسال در محیط Production

محیط توسعه فایل‌ها را روی دیسک محلی می‌نویسد که یک Container با جایگزین شدن آن را از دست می‌دهد؛ محیط Production به یک Transport واقعی نیاز دارد. آن را از محیط انتخاب کنید تا یک Build واحد همه‌جا اجرا شود:

```typescript
@@filename(mail-transport)
import { FileMailTransport, ResendTransport, SmtpTransport, type MailTransport } from '@nestjs/mail';
import { readFileSync } from 'node:fs';

/**
 * The transport for this environment: `file` in development (the default), `smtp` or
 * `resend` in production. Missing settings fail at startup, naming the variable.
 */
export function mailTransport(env: NodeJS.ProcessEnv = process.env): MailTransport {
  switch (env.MAIL_TRANSPORT ?? 'file') {
    case 'file':
      return new FileMailTransport({ directory: env.MAIL_DIRECTORY ?? 'var/mail' });
    case 'smtp':
      return new SmtpTransport({
        url: required(env, 'SMTP_URL'), // smtp://user:password@smtp.example.com:587
        pool: true,
        // A private CA, e.g. for a relay inside the company network
        ...(env.SMTP_CA_FILE && { tls: { ca: readFileSync(env.SMTP_CA_FILE) } }),
      });
    case 'resend':
      return new ResendTransport({ apiKey: required(env, 'RESEND_API_KEY') });
    default:
      throw new Error(`MAIL_TRANSPORT must be "file", "smtp" or "resend" (got "${env.MAIL_TRANSPORT}")`);
  }
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is required when MAIL_TRANSPORT is "${env.MAIL_TRANSPORT}"`);
  }
  return value;
}
```

Transport را در `forRootAsync()` بسازید. تابع Factory هنگام راه‌اندازی اجرا می‌شود؛ بنابراین یک غلط املایی در `MAIL_TRANSPORT` یا نبود `SMTP_URL` برنامه را همان‌جا متوقف می‌کند، نه هنگام ارسال اولین ایمیل:

```typescript
@@filename(app.module)
MailModule.forRootAsync({
  // Runs at startup: a bad MAIL_TRANSPORT or a missing SMTP_URL stops the app there
  useFactory: () => ({
    transport: mailTransport(),
    templates: new FileTemplateEngine({
      dir: join(import.meta.dirname, 'mail/templates'),
      layout: 'layout',
      cache: process.env.NODE_ENV === 'production',
    }),
    from: process.env.MAIL_FROM ?? 'Orders <orders@example.com>',
  }),
}),
```

**SMTP.** `SmtpTransport` خودش مستقیماً روی `node:net` و `node:tls` پروتکل SMTP را اجرا می‌کند:

- **رمزنگاری.** روی پورت 587 با STARTTLS ارتقا می‌یابد و هر Server که STARTTLS ارائه ندهد به‌جای ارسال به‌صورت متن ساده، رد می‌شود. گزینهٔ `startTls: 'opportunistic'` (پیش‌فرض برای localhost) تنها زمانی ارتقا می‌دهد که Server آن را ارائه دهد و `'never'` برای Relay در یک شبکهٔ مورد اعتماد در حالت متن ساده باقی می‌ماند. روی پورت 465 (`smtps://`) از نخستین بایت از TLS استفاده می‌کند. گواهی‌ها در برابر نام میزبان بررسی می‌شوند و `tls.ca` یک CA خصوصی اضافه می‌کند. Credentials هرگز روی اتصال رمزنگاری‌نشده ارسال نمی‌شوند، مگر به localhost.
- **Authentication.** از AUTH PLAIN یا LOGIN، هرکدام که Server ارائه دهد، استفاده می‌کند و `authMethod` یکی را اجباری می‌کند. برای Gmail و Microsoft 365، یک Access Token مربوط به OAuth را به‌عنوان `accessToken` در `auth` برای XOAUTH2 ارسال کنید. Access Tokenهای OAuth معمولاً پس از یک ساعت منقضی می‌شوند؛ بنابراین `accessToken` می‌تواند تابعی باشد که آن را (یا یک Promise از آن را) برمی‌گرداند: برای هر اتصال جدید فراخوانی می‌شود و می‌تواند Token تازه بگیرد. `name` نامی را تعیین می‌کند که Transport در `EHLO` با آن خود را معرفی می‌کند؛ پیش‌فرض نام کامل میزبان (در صورت FQDN بودن) و در غیر این صورت آدرس IP آن است.
- **Pooling.** گزینهٔ `pool: true` تا پنج اتصال باز نگه می‌دارد و به‌جای Handshake جدید TCP و TLS برای هر ایمیل، از آن‌ها دوباره استفاده می‌کند. یک شیء محدودیت‌ها را تعیین می‌کند: `maxConnections` (پیش‌فرض 5؛ ارسال‌های بیشتر منتظر اتصال آزاد می‌مانند)، `maxMessages` (پیش‌فرض 100 که پس از آن اتصال جایگزین می‌شود) و `idleTimeout` (پیش‌فرض `'30s'` که پس از آن اتصال بیکار بسته می‌شود). هنگام خاموش شدن برنامه، هر اتصال فرمان `QUIT` ارسال می‌کند.
- **Responseها.** Response 4xx یک `MailSmtpError` موقت و Response 5xx یک خطای دائمی است. هر دو دارای `code` Response، کد توسعه‌یافته (مانند `5.1.1`) و متن Server هستند.

برای امضای ایمیل با DKIM هنگامی که Server SMTP شما این کار را انجام نمی‌دهد، گزینهٔ `dkim` را با دامنه (`domainName`)، انتخابگر (`keySelector`) و کلید خصوصی (`privateKey` به‌صورت PEM یا `KeyObject`) اضافه کنید. کلید RSA با `rsa-sha256` و کلید Ed25519 با `ed25519-sha256` (RFC 8463) امضا می‌کند؛ هنوز همهٔ گیرندگان امضاهای Ed25519 را تأیید نمی‌کنند و Transport با یک کلید امضا می‌کند؛ بنابراین مگر اینکه مطمئن باشید Serverهای گیرندگان از این امضاها پشتیبانی می‌کنند، RSA انتخاب مطمئن‌تری است. امضا Headerهای From، Reply-To، To، Cc، Subject، Date، Message-ID و MIME و همچنین Headerهای سفارشی پیام را پوشش می‌دهد؛ `dkim.headers` جایگزین آن فهرست می‌شود. From همیشه امضا می‌شود و یک بار بیشتر از تعداد تکرارش در پیام فهرست می‌شود تا افزودن From دوم زیر امضا آن را باطل کند. ارائه‌دهندگان HTTP خودشان با دامنهٔ تأییدشدهٔ شما امضا می‌کنند.

**ارائه‌دهندگان HTTP.** `ResendTransport`، `PostmarkTransport`، `SendGridTransport` و `SesTransport` APIهای ارائه‌دهندگان را با `fetch` فراخوانی می‌کنند و نیازی به SDK ندارند. گزینهٔ `fetch` جایگزین نسخهٔ سراسری می‌شود تا از طریق Proxy عبور کند یا API را در تست Stub کند. `SesTransport` Requestهای خود را با AWS Signature Version 4 امضا می‌کند و ارائه‌دهندگان Credentials AWS SDK مانند Instance Roleها را به‌عنوان `credentials` می‌پذیرد. از میان این چهار مورد، فقط Resend از کلیدهای Idempotency پشتیبانی می‌کند. Resend و SendGrid دست‌کم به یک گیرندهٔ `to` نیاز دارند: ایمیلی که فقط `cc` یا `bcc` داشته باشد، پیش از ارسال Request با `MailMessageError` ناموفق می‌شود.

**آدرس‌های بین‌المللی.** دامنه‌ای با کاراکترهای غیر ASCII (`zoë@kočka.example`) برای هر Transport به شکل ASCII خود (IDNA، `xn--...`) تبدیل می‌شود تا هیچ Server مجبور به پشتیبانی از آن نباشد. بخش محلی غیر ASCII، پیش از `@`، قابل تبدیل نیست: در SMTP به افزونهٔ SMTPUTF8 Server نیاز دارد. `SmtpTransport` در صورت پشتیبانی Server، از SMTPUTF8 استفاده می‌کند و در غیر این صورت پیش از ارسال هر چیزی با یک `MailConnectionError` دائمی متوقف می‌شود: `The SMTP server ... doesn't support SMTPUTF8, which an address with non-ASCII characters needs`. ارائه‌دهندگان HTTP آدرس را عیناً دریافت می‌کنند و پذیرش آن به خود ارائه‌دهنده بستگی دارد.

در `main.ts` از `app.enableShutdownHooks()` استفاده کنید تا هنگام Deployment، Relay ایمیل‌های در حال ارسال را تکمیل کند و پس از آن Pool مربوط به SMTP بسته شود.

#### ارسال به زبان مشتری

فروشگاه به زبان‌های انگلیسی و لهستانی می‌فروشد. مشتریان هنگام ثبت‌نام زبانی انتخاب می‌کنند و جدول `customers` آن را در ستون `locale` نگه می‌دارد: `en` یا `pl`. Mailer مقدار Locale هر ارسال را به موتور قالب می‌دهد تا قالب متناسب با آن را انتخاب کند.

قالب را ترجمه کنید: فایل `order-confirmation.pl.html` را کنار نسخهٔ انگلیسی قرار دهید.

```html
@@filename(mail/templates/order-confirmation.pl.html)
<p>Cześć {{ '{' }}{{ '{' }} customer.name {{ '}' }}{{ '}' }},</p>
<p>dziękujemy za zamówienie! Właśnie je pakujemy.</p>
<table>
  <tr><th>Produkt</th><th>Ilość</th><th>Cena</th></tr>
  {{ '{' }}{{ '{' }}#each items{{ '}' }}{{ '}' }}
  <tr>
    <td>{{ '{' }}{{ '{' }} name {{ '}' }}{{ '}' }}</td>
    <td>{{ '{' }}{{ '{' }} quantity {{ '}' }}{{ '}' }}</td>
    <td>{{ '{' }}{{ '{' }} price {{ '}' }}{{ '}' }}</td>
  </tr>
  {{ '{' }}{{ '{' }}/each{{ '}' }}{{ '}' }}
</table>
<p><strong>Razem: {{ '{' }}{{ '{' }} total {{ '}' }}{{ '}' }}</strong></p>
<p><a href="{{ '{' }}{{ '{' }} orderUrl {{ '}' }}{{ '}' }}">Zobacz zamówienie</a></p>
<p>Fakturę znajdziesz w załączniku.</p>
```

برای Locale `pl`، `FileTemplateEngine` فایل `order-confirmation.pl.html` و برای هر Locale دیگر یا نبود آن، فایل `order-confirmation.html` را رندر می‌کند. یک Locale منطقه‌ای ابتدا خودش و سپس زبانش را امتحان می‌کند: برای `pt-BR`، موتور ابتدا دنبال `order-confirmation.pt-BR.html` و سپس `order-confirmation.pt.html` می‌گردد. Partialها و Layout نیز به همین شکل جست‌وجو می‌شوند؛ بنابراین Layout مشترک می‌ماند و امضای لهستانی یک Partial مستقل دارد:

```html
@@filename(mail/templates/partials/signature.pl.html)
<p>Zespół obsługi klienta</p>
```

متن ایمیل نثر است و فایل‌به‌فایل ترجمه می‌شود: مترجم کل ایمیل را می‌بیند و به‌جای پر کردن تک‌تک کلیدها، جمله‌های لهستانی می‌نویسد. آنچه کلاس ایمیل محاسبه می‌کند همچنان به Locale وابسته است: موضوع، نام فایل فاکتور و قیمت‌ها. این موارد از `@nestjs/i18n` می‌آیند که در [فصل بین‌المللی‌سازی](/application/i18n) به‌تفصیل پوشش داده شده است. یک Catalog برای ایمیل (یکی به‌ازای هر زبان) اضافه کنید:

```json
@@filename(i18n/en/mail.json)
{
  "orderConfirmation": {
    "subject": "Your order #{number}",
    "invoiceFile": "invoice-{number}.pdf"
  }
}
```

```json
@@filename(i18n/pl/mail.json)
{
  "orderConfirmation": {
    "subject": "Twoje zamówienie #{number}",
    "invoiceFile": "faktura-{number}.pdf"
  }
}
```

ساختار Catalogها را ثبت کنید تا کلیدها در زمان Compile بررسی شوند و `I18nModule` را کنار `MailModule` ثبت کنید:

```typescript
@@filename(i18n/translations)
import type mail from './en/mail.json';

export interface Translations {
  mail: typeof mail;
}

declare module '@nestjs/i18n' {
  interface I18nTypes {
    translations: Translations;
  }
}
```

```typescript
@@filename(app.module)
@Module({
  imports: [
    // ...
    I18nModule.forRoot({
      defaultLocale: 'en',
      supportedLocales: ['en', 'pl'],
      loader: new JsonI18nLoader({ path: join(import.meta.dirname, 'i18n') }),
    }),
    MailModule.forRootAsync({
      // ...
    }),
    // ...
  ],
})
export class AppModule {}
```

Catalogها را همان‌طور که فصل بین‌المللی‌سازی نشان می‌دهد به Assets در `nest-cli.json` نیز اضافه کنید (`i18n/**/*.json`).

کلاس ایمیل یک Provider است؛ بنابراین `I18nService` را در کنار رندرکنندهٔ فاکتور تزریق می‌کند. متد `render()` یک آرگومان دوم یعنی Context رندر دریافت می‌کند که `locale` آن همان مقداری است که به `send()` ارسال شده و Mailer آن را به موتور قالب می‌دهد. فیلد `to` آن گیرندگان را پس از Parse نگه می‌دارد و برای پیش‌نمایش بدون گیرنده خالی است:

```typescript
@@filename(notifications/order-confirmation.mail)
type Key = keyof Translations['mail']['orderConfirmation'];

const SHOP_URL = process.env.SHOP_URL ?? 'https://shop.example.com';
const LOGO = join(import.meta.dirname, 'assets/logo.png');

@Injectable()
export class OrderConfirmationMail implements Mailable<OrderConfirmation> {
  constructor(
    private readonly i18nService: I18nService,
    private readonly invoicePdf: InvoicePdf,
  ) {}

  render({ order, customer }: OrderConfirmation, { locale }: MailRenderContext) {
    // Mail is sent outside the customer's request, so the locale is always passed explicitly
    const t = (key: Key, args?: Record<string, unknown>) =>
      this.i18nService.t(`mail.orderConfirmation.${key}`, { locale, args });
    const price = (cents: number) =>
      this.i18nService.formatNumber(cents / 100, { locale, style: 'currency', currency: 'USD' });
    return {
      subject: t('subject', { number: order.number }),
      // order-confirmation.pl.html for Polish, else order-confirmation.html
      template: 'order-confirmation',
      // ...
      attachments: [
        // Inline: the layout's <img> references it by its cid
        { cid: 'logo@example.com', path: LOGO },
        { filename: t('invoiceFile', { number: order.number }), content: this.invoicePdf.render(order, customer) },
      ],
    };
  }
}
```

Context تغییر نمی‌کند: همان مقادیر هر دو قالب را پر می‌کنند. نوع `Key` برابر `keyof Translations['mail']['orderConfirmation']` است؛ بنابراین غلط املایی در کلید خطای Compile است. قیمت‌ها برای Locale قالب‌بندی می‌شوند: `$25.98` در انگلیسی و `25,98 USD` در لهستانی. نام فایل فاکتور از Catalog می‌آید: `invoice-1001.pdf` یا `faktura-1001.pdf`.

> warning **هشدار** مقدار Locale را به‌صورت صریح ارسال کنید. `I18nService` به Locale مربوط به Request فعلی برمی‌گردد و ایمیل اغلب بیرون از Request گیرنده ارسال می‌شود: از یک Handler مربوط به Outbox (مانند اینجا) یا در جریان پردازش یک Request که فرد دیگری مانند مدیر سیستم ثبت کرده است. Locale آن Request اشتباه است.

Handler مربوط به Outbox هنگام ارسال، Locale مشتری را ارسال می‌کند:

```typescript
@@filename(notifications/order-mails.handler)
await this.mailer.send(OrderConfirmationMail, {
  to: { name: customer.name, address: customer.email },
  data: { order, customer },
  locale: customer.locale,
  // ...
});
```

موضوع یا نام گیرندهٔ لهستانی نمی‌تواند عیناً در Header ایمیل قرار گیرد: Headerها ASCII هستند. Mailer متن غیر ASCII در Header را به‌صورت Encoded-wordهای RFC 2047 (مانند `=?UTF-8?Q?Twoje_zam=C3=B3wienie_=231001?=`) و بدنه را به‌صورت Quoted-printable Encode می‌کند تا هر Server پیام را بدون تغییر حمل کند و Clientهای ایمیل `Twoje zamówienie #1001` را نشان دهند.

پیش‌نمایش زبان را از Query String می‌گیرد تا هر دو نسخه در مرورگر قابل‌بررسی باشند:

```typescript
@@filename(notifications/mail-preview.controller)
/** Renders the mail with sample data, without sending it: GET /dev/mail/order-confirmation?locale=pl */
@Get('order-confirmation')
@Header('content-type', 'text/html; charset=utf-8')
async orderConfirmation(@Query('locale') locale = 'en') {
  const message = await this.mailer.render(OrderConfirmationMail, { data: SAMPLE, locale });
  // ...
}
```

#### استفاده از موتور قالب دیگر

`FileTemplateEngine` کلاس انتزاعی `MailTemplateEngine` را پیاده‌سازی می‌کند که یک متد دارد: `render()` نام قالب، Context و Locale را می‌گیرد و HTML یا شیئی با `html` و `text` (یا Promise هرکدام) برمی‌گرداند. برای رندر با Handlebars، EJS یا هر ابزار دیگری از آن ارث ببرید. در ادامه موتوری برای قالب‌های Handlebars در فایل‌های `.hbs` آمده است:

```typescript
@@filename(mail/handlebars-template.engine)
import { MailTemplateEngine, MailTemplateError, type MailTemplateRenderOptions } from '@nestjs/mail';
import Handlebars from 'handlebars';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const TEMPLATES = join(import.meta.dirname, 'templates');

/** Renders order-confirmation.pl.hbs, else order-confirmation.hbs, with Handlebars. */
export class HandlebarsTemplateEngine extends MailTemplateEngine {
  private readonly templates = new Map<string, ReturnType<typeof Handlebars.compile> | undefined>();

  async render(name: string, context: object, { locale }: MailTemplateRenderOptions) {
    // Only a language code goes into a file name, never whatever the locale holds
    const localized = locale && /^[a-z]{2}$/.test(locale) ? [`${name}.${locale}.hbs`] : [];
    for (const file of [...localized, `${name}.hbs`]) {
      const template = await this.load(file);
      if (template) {
        return template(context);
      }
    }
    throw new MailTemplateError(`No template "${name}" in ${TEMPLATES}`, { template: name });
  }

  private async load(file: string) {
    if (!this.templates.has(file)) {
      const source = await readFile(join(TEMPLATES, file), 'utf8').catch(() => undefined);
      // compat: plain paths fall back to outer contexts, as in FileTemplateEngine
      this.templates.set(file, source === undefined ? undefined : Handlebars.compile(source, { compat: true }));
    }
    return this.templates.get(file);
  }
}
```

آن را به‌جای `FileTemplateEngine` به‌عنوان `templates` ارسال کنید: یک نمونه، یا خود کلاس که Nest از آن نمونه‌سازی کند تا بتواند پیکربندی یا سایر Providerها را تزریق کند. همانند Transport، کلاس در سطح بالای `forRootAsync()` کنار `useFactory` قرار می‌گیرد و Factory نمونه‌ها را برمی‌گرداند.

Mailer خروجی HTML را دقیقاً همان‌طور که موتور برمی‌گرداند ارسال می‌کند؛ بنابراین Escape کردن بر عهدهٔ موتور است: Handlebars مانند `FileTemplateEngine` مقادیر داخل آکولاد دوتایی را Escape می‌کند. گزینهٔ `compat: true` باعث می‌شود اگر نامی درون `#each` پیدا نشد، در Context بیرونی جست‌وجو شود تا قالب‌های این آموزش بدون تغییر با Handlebars رندر شوند. Handlebars دایرکتوری `partials/` و Layout را نمی‌شناسد: Partialها را با `Handlebars.registerPartial()` ثبت کنید و خودتان Layout را دور ایمیل رندر کنید. برای [MJML](https://mjml.io)، پیش از برگرداندن HTML، خروجی رندرشدهٔ MJML را با `mjml2html()` تبدیل کنید. برای قالبی که ناموجود یا خراب است `MailTemplateError` پرتاب کنید: این خطا دائمی است؛ بنابراین Outbox به‌جای تلاش مجدد، ایمیل را به Dead-letter می‌فرستد.

#### نوشتن Transport سفارشی

برای ارائه‌دهنده‌ای که این پکیج Transport آماده‌ای برای آن ندارد، از `MailTransport` ارث ببرید. متد `send()` آن پیام نهایی را می‌گیرد و پس از پذیرش توسط ارائه‌دهنده Resolve می‌شود. در ادامه یک Transport برای Mailgun آمده است که Endpoint `messages.mime` آن پیام را به‌صورت MIME می‌پذیرد، همان‌طور که `SesTransport` آن را به SES ارسال می‌کند:

```typescript
@@filename(mail/mailgun.transport)
import {
  MailProviderError,
  MailTransport,
  type MailMessage,
  type MailTransportResult,
  type MailTransportSendOptions,
} from '@nestjs/mail';

export interface MailgunTransportOptions {
  domain: string;
  apiKey: string;
  /** `https://api.eu.mailgun.net` for a domain in the EU region. */
  baseUrl?: string;
}

/** Sends the finished MIME message through Mailgun's `messages.mime` endpoint. */
export class MailgunTransport extends MailTransport {
  readonly #apiKey: string;
  private readonly url: string;

  constructor({ domain, apiKey, baseUrl = 'https://api.mailgun.net' }: MailgunTransportOptions) {
    super();
    this.#apiKey = apiKey;
    this.url = `${baseUrl}/v3/${encodeURIComponent(domain)}/messages.mime`;
  }

  async send(message: MailMessage, { signal }: MailTransportSendOptions): Promise<MailTransportResult> {
    const form = new FormData();
    // The envelope names every recipient; the MIME message leaves Bcc out
    form.append('to', message.envelope.to.join(','));
    form.append('message', new Blob([new Uint8Array(message.toMime())]), 'message.eml');

    // An abort rejects with signal.reason; a network error is transient, so the mailer retries it
    const response = await fetch(this.url, {
      method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(`api:${this.#apiKey}`).toString('base64')}` },
      body: form,
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });

    if (!response.ok) {
      const retryAfter = Number(response.headers.get('retry-after'));
      // Permanent for 4xx except 408, 409 and 429: those and 5xx are retried
      throw new MailProviderError({
        provider: 'mailgun',
        status: response.status,
        detail: await response.text(),
        ...(retryAfter > 0 && { retryAfterMs: retryAfter * 1_000 }),
      });
    }

    const { id } = (await response.json()) as { id?: string };
    return { accepted: message.envelope.to, providerMessageId: id };
  }
}
```

مانند Transportهای داخلی، یک نمونه از آن را به‌عنوان `transport` ارسال کنید. متد `send(message, options)` موارد زیر را دریافت می‌کند:

- **`message`.** یک `MailMessage` اعتبارسنجی‌شده و تغییرناپذیر: `from`، `to`، `cc`، `bcc`، `replyTo`، `subject`، `html`، `text`، `attachments`، `headers` و `messageId`. فیلد `envelope` شامل Envelope مربوط به SMTP با هر گیرنده به‌صورت یکتا (از جمله Bcc) است و `toMime()` پیام را به‌صورت MIME و بدون Header Bcc برمی‌گرداند. در تمام تلاش‌ها همان شیء ارسال می‌شود.
- **`signal`.** وقتی فراخوانی‌کننده ارسال را لغو کند (مانند Outbox Relay هنگام پایان یافتن Timeout مربوط به Handler) Abort می‌شود. Request را متوقف کنید و با `signal.reason` Reject کنید؛ Mailer برای ارسال لغوشده دوباره تلاش نمی‌کند.
- **`idempotencyKey`.** کلید فراخوانی‌کننده که در تمام تلاش‌ها و ارسال‌های مجدد یکسان است. آن را به ارائه‌دهنده‌ای که Requestهای تکراری را حذف می‌کند بفرستید، مانند `ResendTransport`؛ `Message-ID` از پیش از آن مشتق شده است.
- **`attempt`.** برای اولین تلاش 1 و برای اولین تلاش مجدد 2 است.

این متد به `accepted` (گیرندگان Envelope که ارائه‌دهنده پذیرفته است؛ در صورت حذف، همهٔ آن‌ها)، `providerMessageId` و `response` Resolve می‌شود که `send()` در Mailer نیز به همان Resolve می‌شود.

خطایی که پرتاب می‌کند تعیین می‌کند آیا Mailer دوباره تلاش کند یا خیر. یک `MailError` پرتاب کنید که پرچم `permanent` آن نشان دهد آیا ارسال مجدد همان پیام می‌تواند موفق شود یا نه: `MailProviderError` برای رد Request توسط یک API HTTP (که برای وضعیت‌های 4xx به‌جز 408، 409 و 429 دائمی است، مگر اینکه خودتان `permanent` را ارسال کنید)، و `MailConnectionError` و `MailTimeoutError` برای Request ناموفق یا کند. هر خطای دیگری موقت محسوب می‌شود مگر اینکه `permanent: true` یا `status` از نوع 4xx داشته باشد؛ بنابراین اگر `fetch` با خطای شبکه مواجه شود، Mailer دوباره برای ارسال تلاش می‌کند. خطایی که `retryAfterMs` داشته باشد باعث می‌شود Mailer پیش از تلاش بعدی دست‌کم همان‌قدر صبر کند، تا سقف `maxDelay`.

هر Transport که اتصال‌ها یا یک Client را نگه می‌دارد، متد `close()` را پیاده‌سازی می‌کند که هنگام خاموش شدن برنامه، پس از پایان ارسال‌های در جریان اجرا می‌شود.

#### آزمایش آن

Migrationها را اجرا کنید که دو مشتری و چهار محصول نیز اضافه می‌کنند:

```bash
$ export DATABASE_URL=postgres://localhost:5432/store
$ npx drizzle-kit migrate
```

برنامه را با پیش‌فرض‌ها اجرا کنید: Transport فایل و Relay در حال اجرا. سفارشی برای آدا ثبت کنید:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"customerId":"ada","items":[{"productId":"salmon-kibble-2kg","quantity":2},{"productId":"feather-wand","quantity":1}]}'
{"id":"fd2bfc1c-db5c-455c-8876-bf7331a1029c","number":1001,"customerId":"ada","items":[{"productId":"salmon-kibble-2kg","name":"Salmon kibble, 2 kg","quantity":2,"price":2499},{"productId":"feather-wand","name":"Feather wand toy","quantity":1,"price":799}],"total":5797,"placedAt":"2026-09-25T10:59:00.173Z"}
```

Response پیش از ارسال هر ایمیلی برمی‌گردد. لحظه‌ای بعد، Handler مربوط به Relay ایمیل را رندر می‌کند و Transport فایل آن را می‌نویسد:

```bash
[Nest] 37252  - 09/25/2026, 12:59:00 PM     LOG [FileMailTransport] "Your order #1001" to ada@example.com written to var/mail/2026-09-25T10-59-00-199Z--LtIZd5B_AiZek3-x8nOt88YfUYjgkZi-42ff80.eml
```

این فایل دقیقاً همان پیامی است که SMTP منتقل می‌کرد. Headerها و بخش متنی آن:

```bash
$ head -33 var/mail/*.eml
From: Orders <orders@example.com>
To: Ada Lovelace <ada@example.com>
Subject: Your order #1001
Date: Fri, 25 Sep 2026 10:59:00 +0000
Message-ID: <-LtIZd5B_AiZek3-x8nOt88YfUYjgkZi@example.com>
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="=_bTCd1MQ5LoxTNFNN0nLRwu8d"

--=_bTCd1MQ5LoxTNFNN0nLRwu8d
Content-Type: multipart/alternative; boundary="=_9HVDyVBGuLsAaijTpu4Y2_XU"

--=_9HVDyVBGuLsAaijTpu4Y2_XU
Content-Type: text/plain; charset=utf-8
Content-Transfer-Encoding: quoted-printable

Hi Ada Lovelace,

thank you for your order! We are packing it now.

Product Qty Price
Salmon kibble, 2 kg 2 $49.98
Feather wand toy 1 $7.99

Total: $57.97

View your order (https://shop.example.com/orders/fd2bfc1c-db5c-455c-8876-bf=
7331a1029c)

Your invoice is attached.

The customer care team
--=_9HVDyVBGuLsAaijTpu4Y2_XU
Content-Type: multipart/related; boundary="=_u7PgKDXrb-x3mIz35ZArIBAa"
```

چند نکتهٔ قابل‌توجه:

- `Message-ID` از شناسهٔ پیام Outbox مشتق شده است، نه به‌صورت تصادفی. ارسال مجدد همان شناسه را حمل می‌کند.
- بخش متنی از HTML استخراج شده و لینک به‌طور کامل نوشته شده است.
- بدنه به‌صورت Quoted-printable است که طول هر خط را برای هر Server ایمیلی به‌اندازهٔ کافی کوتاه نگه می‌دارد: علامت `=` در انتهای خط اول لینک آن را به خط بعد متصل می‌کند.

در ادامه HTML، لوگو و فاکتور قرار دارند:

```bash
$ grep -E '^Content-(Type|Disposition|ID):' var/mail/*.eml | tail -5
Content-Type: image/png; name="logo.png"
Content-Disposition: inline; filename="logo.png"
Content-ID: <logo@example.com>
Content-Type: application/pdf; name="invoice-1001.pdf"
Content-Disposition: attachment; filename="invoice-1001.pdf"
```

فایل را در یک Client ایمیل باز کنید تا ایمیل رندرشده را ببینید. برای کار روی قالب، به‌جای آن پیش‌نمایش را در مرورگر باز کنید. Response، HTML ایمیل (قالب درون Layout) با لوگوی درون‌خطی به‌صورت URL از نوع `data:` است (در اینجا کوتاه شده):

```bash
$ curl localhost:3000/dev/mail/order-confirmation
```

```html
<!DOCTYPE html>
<html>
<body>
<p><img src="data:image/png;base64,…" alt="Logo" width="120" height="32"></p>
<p>Hi Ada Lovelace,</p>
<p>thank you for your order! We are packing it now.</p>
<table>
  <tr><th>Product</th><th>Qty</th><th>Price</th></tr>
  <tr>
    <td>Salmon kibble, 2 kg</td>
    <td>2</td>
    <td>$49.98</td>
  </tr>
  <tr>
    <td>Feather wand toy</td>
    <td>1</td>
    <td>$7.99</td>
  </tr>
</table>
<p><strong>Total: $57.97</strong></p>
<p><a href="https://shop.example.com/orders/00000000-0000-4000-8000-000000000000">View your order</a></p>
<p>Your invoice is attached.</p>

<p>The customer care team</p>
</body>
</html>
```

سپس محصولی را سفارش دهید که وجود ندارد:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"customerId":"ada","items":[{"productId":"salmon-kibble-2kg","quantity":1},{"productId":"catnip-mouse","quantity":1}]}'
{"message":"Unknown product \"catnip-mouse\"","error":"Bad Request","statusCode":400}
```

Transaction همراه با پیام `order.placed`، Rollback می‌شود و هیچ ایمیلی نوشته نمی‌شود.

در نهایت، عملکرد [زبان مشتری](/application/mail#send-it-in-the-customers-language) را ببینید. سفارشی برای زوفیا ثبت کنید که هنگام ثبت‌نام زبان لهستانی را انتخاب کرده است:

```bash
$ curl -X POST localhost:3000/orders \
    -H 'Content-Type: application/json' \
    -d '{"customerId":"zofia","items":[{"productId":"feather-wand","quantity":1}]}'
{"id":"7fa5ce1f-9ef3-49b0-8de9-a2d98056c299","number":1002,"customerId":"zofia","items":[{"productId":"feather-wand","name":"Feather wand toy","quantity":1,"price":799}],"total":799,"placedAt":"2026-09-25T10:59:00.424Z"}
```

```bash
[Nest] 37252  - 09/25/2026, 12:59:00 PM     LOG [FileMailTransport] "Twoje zamówienie #1002" to zofia@example.com written to var/mail/2026-09-25T10-59-00-453Z-GnMdyKUxVa0FRBJ6wZ2k5snIWsdQmwC2-697a51.eml
```

بدنه از `order-confirmation.pl.html` می‌آید. موضوع لهستانی و نام زوفیا به‌صورت Encoded-word در فایل قرار می‌گیرند و فاکتور او `faktura-1002.pdf` است:

```bash
$ head -3 var/mail/2026-09-25T10-59-00-453Z-GnMdyKUxVa0FRBJ6wZ2k5snIWsdQmwC2-697a51.eml
From: Orders <orders@example.com>
To: =?UTF-8?Q?Zofia_W=C3=B3jcik?= <zofia@example.com>
Subject: =?UTF-8?Q?Twoje_zam=C3=B3wienie_=231002?=
```

#### تست‌نویسی

Transport را با `InMemoryMailTransport` جایگزین کنید. این Transport هر ایمیلی را که دریافت می‌کند نگه می‌دارد و توابع کمکی برای پیدا کردن و خواندن آن دارد:

```typescript
@@filename(test/order-confirmation.e2e-spec)
import { PGlite } from '@electric-sql/pglite';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailSmtpError, MailTransport } from '@nestjs/mail';
import { OutboxDeadLetters, OutboxRelay } from '@nestjs/outbox';
import { Test, type TestingModule } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { OrderConfirmationMail } from '../src/notifications/order-confirmation.mail.js';
import { OrdersService } from '../src/orders/orders.service.js';

describe('Order confirmation mail', () => {
  const client = new PGlite(); // PostgreSQL in-process
  const mailbox = new InMemoryMailTransport();
  let moduleRef: TestingModule;
  let orders: OrdersService;
  let relay: OutboxRelay;

  beforeAll(async () => {
    const db = drizzle({ client });
    // Your migrations: the tables, and the seeded customers and products. The outbox's store
    // creates its own schema in init().
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    process.env.OUTBOX_RELAY = 'off'; // no poll loop: the test drives the relay
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(db) // the outbox's store runs on it too
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();
    await moduleRef.init();
    orders = moduleRef.get(OrdersService);
    relay = moduleRef.get(OutboxRelay);
  });

  afterAll(async () => {
    await moduleRef.close();
    await client.close();
  });

  beforeEach(() => mailbox.clear());

  it('confirms the order with the invoice and a link to it', async () => {
    const order = await orders.placeOrder({ customerId: 'ada', items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }] });
    mailbox.assertNotSent(); // nothing until the relay publishes the committed order

    await relay.runOnce();

    const mail = mailbox.assertSent({ to: 'ada@example.com', mail: OrderConfirmationMail });
    expect(mail.subject).toBe(`Your order #${order.number}`);
    expect(mail.attachment(`invoice-${order.number}.pdf`).contentType).toBe('application/pdf');
    expect(mail.link('/orders/').pathname).toBe(`/orders/${order.id}`);
  });

  it('dead-letters a confirmation the mail server refuses', async () => {
    mailbox.failNext(new MailSmtpError('RCPT TO', { code: 550, text: 'User unknown' }));
    await orders.placeOrder({ customerId: 'ada', items: [{ productId: 'salmon-kibble-2kg', quantity: 1 }] });

    await relay.runOnce();

    mailbox.assertNotSent();
    const [deadLetter] = await moduleRef.get(OutboxDeadLetters).list();
    expect(deadLetter).toMatchObject({ topic: 'order.placed', reason: 'rejected' });
  });
});
```

- **همه‌چیز به‌جز شبکه واقعی است.** کلاس ایمیل قالب‌هایش را با Catalogها و Provider فاکتور رندر می‌کند، Outbox و Inbox آن اجرا می‌شوند و پیام به‌طور کامل (شامل Headerها و پیوست‌ها) ساخته می‌شود. تنها تحویل جایگزین شده است.
- **برنامه از PostgreSQL به‌صورت درون‌فرایندی استفاده می‌کند.** PGlite (`@electric-sql/pglite`، یک وابستگی توسعه) Migrationهای واقعی شما را اجرا می‌کند و تست، همان Database را که `DrizzleModule` ثبت می‌کند (Token آن از `getDrizzleToken()` می‌آید) با آن جایگزین می‌کند تا Repositoryها و Store مربوط به Outbox از آن استفاده کنند. نیازی به اجرای Server نیست و هر فایل تست Database تازه‌ای دارد.
- **`assertSent()`** جدیدترین ایمیل منطبق را بر اساس گیرنده (`to` با to، cc و bcc تطبیق می‌یابد)، `subject`، کلاس ایمیل یا `template` یا یک تابع Predicate برمی‌گرداند. اگر هیچ موردی منطبق نباشد، خطایی پرتاب می‌کند که ایمیل‌های ارسال‌شده را فهرست می‌کند. `assertNotSent()`، `filter()`، `find()` و `mails` بقیهٔ نیازها را پوشش می‌دهند. این توابع کمکی خطاهای ساده پرتاب می‌کنند؛ بنابراین با هر Test Runner کار می‌کنند.
- **`link()`** اولین لینک موجود در ایمیل را که حاوی یک رشته یا منطبق با یک عبارت منظم باشد، به‌صورت یک `URL` برمی‌گرداند. برای بازنشانی رمز عبور یا Magic Link، تمام تست همین است: ایمیل را بفرستید، سپس `mail.link('/reset-password').searchParams.get('token')` را فراخوانی کنید و لینک را دنبال کنید. Entityهای HTML Decode می‌شوند؛ بنابراین رشتهٔ `&amp;` که Escape در Query String می‌نویسد دوباره `&` است.
- **`calendar`** دعوت‌نامه‌ای است که ایمیل همراه دارد، با `content`، `method` و `filename`: مانند `expect(mail.calendar?.method).toBe('REQUEST')` یا بررسی وجود `UID` رویداد در `content`.
- **`failNext()`** باعث می‌شود ارسال بعدی خطا پرتاب کند (در اینجا یک خطای دائمی SMTP) تا مسیر خطا تست شود.
- **`raw`** پیام به‌صورت MIME است و `mailer.render()` یک کلاس ایمیل یا قالب را به‌تنهایی برای Unit Testهای قالب رندر می‌کند.

#### چک‌لیست محیط Production

- SPF، DKIM و DMARC را برای دامنهٔ فرستنده پیکربندی کنید. ارائه‌دهندگان HTTP پس از تأیید دامنه نزد آن‌ها خودشان با DKIM امضا می‌کنند؛ در SMTP با گزینهٔ `dkim` یا در Relay امضا کنید.
- استفاده از STARTTLS را الزامی و بررسی گواهی را فعال نگه دارید. برای Relay دارای CA خصوصی، به‌جای خاموش کردن بررسی، `tls.ca` را ارسال کنید.
- Credentials را در محیط یا یک Secret Store نگه دارید. Transportها آن‌ها را در فیلدهای خصوصی نگه می‌دارند و پیام‌های خطا هرگز شامل آن‌ها نیستند.
- ایمیل‌های تراکنشی را پس از Commit، از طریق Outbox، با `retry: false` در Handler و سیاست تلاش مجدد Outbox متناسب با مدت‌زمان احتمالی قطعی ارائه‌دهنده ارسال کنید.
- برای هر ایمیلی که از یک Handler با امکان اجرای دو بار ارسال می‌شود، `idempotencyKey` بفرستید.
- خطاهای دائمی ایمیل را به Dead-letter تبدیل کنید و روی رویدادهای `dead-lettered` در Outbox هشدار تنظیم کنید. آدرس ردشده معمولاً به معنای غلط املایی هنگام ثبت‌نام یا صندوق پستی ناموجود است.
- `MailEvents` یا کانال‌های `nestjs:mail:sent` و `nestjs:mail:failed` در Diagnostics Channel را برای خطاهای تحویل و ارسال‌های کند پایش کنید.
- در محیط Production از طریق `SmtpTransport` یا Transport یک ارائه‌دهندهٔ HTTP ارسال کنید. `FileMailTransport` روی دیسک محلی می‌نویسد که Container هنگام راه‌اندازی مجدد یا جایگزینی آن را از دست می‌دهد و `LogMailTransport` فقط Log می‌گیرد: هر دو برای محیط توسعه و `InMemoryMailTransport` برای تست‌ها هستند. این Module هنگام راه‌اندازی در صورت استفاده از یکی از آن‌ها با `NODE_ENV=production` هشدار می‌دهد.
- پیام‌های Outbox را در Database برنامه، از طریق `PostgresOutboxStore` یا یک Store ثبت‌شدهٔ دیگر نگه دارید تا ایمیل صف‌بندی‌شده همراه سفارش Commit شود و پس از راه‌اندازی مجدد باقی بماند. بدون Store، Outbox با `NODE_ENV=production` از شروع کار خودداری می‌کند و Store نیز تا زمانی که Migrationهایش اعمال نشده باشند همین‌طور است: آن‌ها را هنگام Deployment اعمال کنید، همان‌طور که [آموزش Outbox](/reliability/outbox#keep-messages-in-your-database) نشان می‌دهد.
- قالب‌ها را با Assets مربوط به CLI به `dist` منتقل کنید و Cache قالب را در Production روشن نگه دارید که پیش‌فرض است: `cache: false` فایل‌ها را برای هر ایمیل دوباره می‌خواند.
- Routeهای مخصوص محیط توسعه، مانند پیش‌نمایش، را در Production ثبت نکنید.
- از `app.enableShutdownHooks()` استفاده کنید تا هنگام Deployment منتظر پایان ایمیل‌های در حال ارسال بماند و اتصال‌های SMTP را ببندد.

#### مرجع

##### گزینه‌های Module

`MailModule.forRoot()` این گزینه‌ها را می‌پذیرد و Factory مربوط به `forRootAsync()` آن‌ها را برمی‌گرداند. در صورت استفاده از `useClass` یا `useExisting` به‌جای `useFactory`، کلاس Interface `MailOptionsFactory` را پیاده‌سازی می‌کند که `createMailOptions()` آن این گزینه‌ها را برمی‌گرداند. گزینه‌های `transport`، `templates`، `imports` و `isGlobal` نیز در `forRootAsync()` کنار `useFactory`، `useClass` یا `useExisting` قرار می‌گیرند. گزینه‌های نهایی پس از Resolve شدن زیر Token `MAIL_MODULE_OPTIONS` ارائه می‌شوند.

| گزینه | نوع | پیش‌فرض | توضیحات |
| --- | --- | --- | --- |
| `transport` | نمونه یا کلاس `MailTransport` | ندارد (الزامی) | نحوهٔ خروج ایمیل از برنامه. کلاس توسط Nest نمونه‌سازی می‌شود تا بتواند پیکربندی را تزریق کند. بخش [ارسال در محیط Production](/application/mail#ارسال-در-محیط-production) را ببینید. |
| `templates` | نمونه یا کلاس `MailTemplateEngine` | ندارد | ایمیل‌هایی را که `template` دارند رندر می‌کند: `FileTemplateEngine` یا [موتور سفارشی خودتان](/application/mail#use-another-template-engine). کلاس توسط Nest نمونه‌سازی می‌شود. بدون آن، ایمیل دارای قالب با `MailTemplateError` ناموفق می‌شود. |
| `from` | آدرس | ندارد | فرستندهٔ پیش‌فرض. پیام بدون فرستنده با `MailMessageError` ناموفق می‌شود. |
| `replyTo` | آدرس یا آرایه | ندارد | مقدار پیش‌فرض Reply-To. |
| `headers` | `Record<string, string>` | ندارد | به هر پیام اضافه می‌شود. Headerهای خود پیام اولویت دارند. |
| `retry` | عدد، `false` یا گزینه‌های Retry | 3 تلاش | تعداد تلاش‌ها به‌ازای هر ارسال، با Backoff از `1s` که تا `30s` دو برابر می‌شود و Full Jitter. مقدار `false` یک تلاش انجام می‌دهد. بخش [ارسال پس از Commit شدن سفارش](/application/mail#ارسال-پس-از-commit-شدن-سفارش) را ببینید. |
| `imports` | Moduleها | ندارد | Moduleهایی که Exportهای آن‌ها به کلاس Transport یا موتور قالب تزریق می‌شود. |
| `isGlobal` | `boolean` | `true` | `Mailer`، `MailEvents`، `MailTransport` و `MailTemplateEngine` را به‌صورت سراسری ثبت می‌کند. |

گزینه‌های Retry عبارت‌اند از `attempts` (تعداد کل شامل تلاش اول)، `backoff` (شیئی با `delay`، `factor`، `maxDelay` و `jitter`، یا تابعی بر اساس شمارهٔ تلاش) و `retryIf` (فقط می‌تواند دامنهٔ خطاهای موقتی را که باعث تلاش مجدد می‌شوند محدودتر کند). وقتی یک ارائه‌دهندهٔ HTTP با Header `Retry-After` پاسخ دهد (معمولاً با 429 یا 503)، خطا آن را به‌صورت `retryAfterMs` نگه می‌دارد و Mailer پیش از تلاش بعدی دست‌کم همان‌قدر صبر می‌کند، تا سقف `maxDelay` (`30s` با تابع Backoff). `signal` همچنان انتظار را متوقف می‌کند. Responseهای SMTP دارای `Retry-After` نیستند و یک Handler مربوط به Outbox با `retry: false` انتظار را به Backoff مربوط به Outbox می‌سپارد.

##### موتور قالب

`FileTemplateEngine` گزینه‌های زیر را می‌پذیرد:

| گزینه | نوع | پیش‌فرض | توضیحات |
| --- | --- | --- | --- |
| `dir` | `string` | ندارد (الزامی) | دایرکتوری قالب‌ها، همراه با Partialها در دایرکتوری `partials/` آن. مسیر نسبی نسبت به دایرکتوری کاری Resolve می‌شود. |
| `layout` | `string` | ندارد | قالبی که HTML هر ایمیل را در بر می‌گیرد و آن را با آکولادهای سه‌تایی دور `body` قرار می‌دهد. نسخهٔ `.txt` در صورت وجود، متن را در بر می‌گیرد. |
| `cache` | `boolean` | `true` | قالب‌ها را پس از Compile به‌همراه فهرست فایل‌های موجود در حافظه نگه می‌دارد. مقدار `false` فایل‌ها را برای هر ایمیل می‌خواند تا ویرایش‌ها در محیط توسعه دیده شوند. |

`template: 'order-confirmation'` با Locale `pt-BR` اولین فایل موجود از میان `order-confirmation.pt-BR.html`، `order-confirmation.pt.html` و `order-confirmation.html` را برای بخش HTML رندر می‌کند. برای بخش متنی هم همین نام‌ها را با پسوند `.txt` به همان ترتیب بررسی می‌کند و اولین فایل موجود را، در صورت وجود، رندر می‌کند. نام قالب‌ها از حروف، ارقام، `-` و `_` در دایرکتوری‌های جداشده با `/` تشکیل می‌شود. سایر نام‌ها و Localeهایی که برچسب زبان نیستند با `MailTemplateError` ناموفق می‌شوند تا هیچ‌یک نتواند به فایلی بیرون از `dir` دسترسی پیدا کند.

##### Syntax قالب

این Syntax زیرمجموعه‌ای از Handlebars است:

<table>
  <tr>
    <th>Syntax</th>
    <th>خروجی رندر</th>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }} customer.name {{ '}' }}{{ '}' }}</code></td>
    <td>مقدار با HTML Escape. مسیرها از نقطه استفاده می‌کنند و <code>items.0</code> اولین عضو آرایه است. مقدار ناموجود به‌صورت خالی رندر می‌شود. در قالب <code>.txt</code> مقدار عیناً درج می‌شود.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}{{ '{' }} body {{ '}' }}{{ '}' }}{{ '}' }}</code></td>
    <td>مقدار عیناً، برای HTML تولیدشده توسط خودتان. HTML ساخته‌شده با تگ <code>html</code> میان آکولادهای دوتایی نیز عیناً درج می‌شود.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}#if paid{{ '}' }}{{ '}' }} … {{ '{' }}{{ '{' }}else{{ '}' }}{{ '}' }} … {{ '{' }}{{ '{' }}/if{{ '}' }}{{ '}' }}</code></td>
    <td>بخش اول وقتی مقدار truthy باشد، در غیر این صورت بخش <code>else</code> که اختیاری است. مقادیر <code>false</code>، <code>0</code>، رشتهٔ خالی، فهرست خالی و مقدار ناموجود falsy هستند. <code>{{ '{' }}{{ '{' }}else if pending{{ '}' }}{{ '}' }}</code> شرط دیگری را زنجیره می‌کند.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}#unless paid{{ '}' }}{{ '}' }} … {{ '{' }}{{ '{' }}/unless{{ '}' }}{{ '}' }}</code></td>
    <td>معکوس <code>#if</code>، با یک بخش <code>else</code> اختیاری.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}#each items{{ '}' }}{{ '}' }} … {{ '{' }}{{ '{' }}else{{ '}' }}{{ '}' }} … {{ '{' }}{{ '{' }}/each{{ '}' }}{{ '}' }}</code></td>
    <td>بخش اول یک بار به‌ازای هر عضو یک فهرست یا هر مقدار یک شیء؛ بخش <code>else</code> برای فهرست خالی یا ناموجود.</td>
  </tr>
  <tr>
    <td><code>this, &#64;index, &#64;first, &#64;last, &#64;key</code></td>
    <td>درون <code>#each</code>: عضو، موقعیت آن از 0، اینکه آیا اولین یا آخرین است، و کلید یک شیء. نامی که عضو نداشته باشد در Contextهای بیرونی جست‌وجو می‌شود.</td>
  </tr>
  <tr>
    <td><code>../number, &#64;root.shop</code></td>
    <td>Context بیرون از <code>#each</code> فعلی، و Context اصلی قالب.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}> signature{{ '}' }}{{ '}' }}</code></td>
    <td>Partial <code>partials/signature.html</code> (یا <code>.txt</code> در قالب متنی)، به Locale ایمیل، با Context محلی که در آن وارد شده است.</td>
  </tr>
  <tr>
    <td><code>{{ '{' }}{{ '{' }}! note {{ '}' }}{{ '}' }}, {{ '{' }}{{ '{' }}!-- note --{{ '}' }}{{ '}' }}</code></td>
    <td>Commentها که از خروجی حذف می‌شوند. شکل دوم می‌تواند شامل آکولادهای دوتایی باشد.</td>
  </tr>
  <tr>
    <td><code>\{{ '{' }}{{ '{' }}</code></td>
    <td>آکولادهای دوتایی به‌صورت متن عادی.</td>
  </tr>
</table>

هیچ Helper و عبارتی وجود ندارد. مقادیر فقط از ویژگی‌های خود Context خوانده می‌شوند، هرگز از Prototype، و توابع فراخوانی نمی‌شوند. هر چیز دیگری میان آکولادهای دوتایی، بلوکی که هرگز بسته نشده و مقدار داخل آکولاد دوتایی درون یک تگ اما بیرون از مقدار Attribute نقل‌قول‌شده با `MailTemplateError` (دارای `file`، `line` و `column`) ناموفق می‌شوند. این بررسی پس از جای‌گذاری Partialها در محل خود اجرا می‌شود و یک قالب HTML درون Layout اگر درون یک تگ، Comment یا عنصر متن خام مانند `<style>` پایان یابد ناموفق می‌شود.

##### گزینه‌های ارسال

`mailer.send(MailClass, options)` و `mailer.send(message)` گزینه‌های زیر را می‌پذیرند:

| گزینه | توضیحات |
| --- | --- |
| `to`، `cc`، `bcc` | یک آدرس یا آرایه‌ای از آدرس‌ها. هر آدرس رشته‌ای شامل دقیقاً یک آدرس یا شیئی با `name` و `address` است. `bcc` فقط در Envelope مربوط به SMTP قرار می‌گیرد. |
| `data` | داده‌های کلاس ایمیل که نوع آن از `render()` می‌آید. |
| `locale` | در Context رندر به `render()` و همچنین به موتور قالب ارسال می‌شود تا قالب متناسب با آن انتخاب شود. بخش [ارسال به زبان مشتری](/application/mail#ارسال-به-زبان-مشتری) را ببینید. |
| `from`، `replyTo` | پیش‌فرض‌های Module را جایگزین می‌کنند. |
| `subject`، `html`، `text` | محتوا برای پیامی که به‌صورت درون‌خطی نوشته شده است. `text` در صورت حذف از `html` استخراج می‌شود. |
| `template`، `context` | قالبی که بدنه از روی آن رندر می‌شود و مقادیری که می‌خواند، به‌جای `html` و `text`. `render()` در کلاس ایمیل نیز آن‌ها را به همین شکل برمی‌گرداند. |
| `attachments` | هر یک دارای `filename`، `content` (`Buffer`، رشته یا Stream) یا یک `path` محلی، و به‌صورت اختیاری `contentType` و `cid` است. بخش [پیوست کردن فاکتور و پیش‌نمایش ایمیل](/application/mail#پیوست-کردن-فاکتور-و-پیشنمایش-ایمیل) را ببینید. |
| `calendar` | یک دعوت‌نامهٔ تقویم: `content` (شیء iCalendar) و به‌صورت اختیاری `method` و `filename`. بخش [ارسال دعوت‌نامهٔ تقویم](/application/mail#ارسال-دعوتنامهٔ-تقویم) را ببینید. |
| `headers` | Headerهای سفارشی، مانند `List-Unsubscribe`. |
| `retry` | گزینهٔ `retry` مربوط به Module را برای این ارسال جایگزین می‌کند. |
| `signal` | یک `AbortSignal` که ارسال و هر انتظار میان تلاش‌ها را متوقف می‌کند. |
| `idempotencyKey` | ایمیل را در طول ارسال‌های مجدد شناسایی می‌کند. `Message-ID` از آن مشتق می‌شود. |

`mailer.render(MailClass, options)` و `mailer.render(message)` همین گزینه‌ها را بدون گزینه‌های تحویل می‌پذیرند و به `MailMessage` Resolve می‌شوند که `template` و `locale` آن را ثبت می‌کند. `send()` به `messageId`، `providerMessageId` (در صورت وجود در ارائه‌دهنده)، `accepted` (گیرندگان پذیرفته‌شدهٔ Envelope)، `response` (Response نهایی SMTP) و `attempts` Resolve می‌شود.

##### Transportها

| Transport | گزینه‌ها | کلید Idempotency |
| --- | --- | --- |
| `SmtpTransport` | `url` یا `host`، `port`، `secure`، `startTls` (`required`، `opportunistic` یا `never`؛ به‌صورت پیش‌فرض `required` و برای localhost برابر `opportunistic`)، `auth` (`user` به‌همراه `pass` یا `accessToken`)، `authMethod` (`PLAIN`، `LOGIN` یا `XOAUTH2`)، `name`، `tls`، `pool`، `timeouts`، `dkim` (`domainName`، `keySelector`، `privateKey`، `headers`) | فقط `Message-ID` مشتق‌شده |
| `ResendTransport` | `apiKey`، `baseUrl`، `timeout`، `fetch` | `Idempotency-Key`، 24 ساعت |
| `PostmarkTransport` | `serverToken`، `messageStream` (پیش‌فرض `outbound`)، `baseUrl`، `timeout`، `fetch` | ندارد |
| `SendGridTransport` | `apiKey`، `baseUrl`، `timeout`، `fetch` | ندارد |
| `SesTransport` | `region`، `credentials`، `configurationSetName`، `endpoint`، `timeout`، `fetch` | ندارد |
| `FileMailTransport` | `directory`، `log` | فقط محیط توسعه |
| `LogMailTransport` | `body`، `logger` | فقط محیط توسعه |
| `InMemoryMailTransport` | ندارد | فقط تست‌ها، بخش [تست‌نویسی](/application/mail#تستنویسی) را ببینید |

`InMemoryMailTransport.mails` تمام ایمیل‌های دریافتی را (از قدیمی‌ترین) به‌صورت `SentMail` فهرست می‌کند که `filter()`، `find()` و `assertSent()` نیز همان را برمی‌گردانند. هر `SentMail` دارای `messageId`، `from`، `to`، `cc`، `bcc`، `subject`، `html`، `text`، `attachments`، `calendar`، `headers`، `mail` (کلاس ایمیل)، `template` و `locale` به‌علاوهٔ `sentAt` (زمان دریافت توسط Transport)، `raw` (منبع MIME)، `links` (تمام لینک‌ها، ابتدا از HTML و سپس آن‌هایی که فقط در بخش متنی هستند)، `link()`، `attachment()` و خود `message` یعنی `MailMessage` است. `clear()` همهٔ آن‌ها را پاک می‌کند.

با `pool: true`، `SmtpTransport` تا 5 اتصال نگه می‌دارد، تا 100 پیام به‌ازای هر اتصال ارسال می‌کند و اتصال را پس از 30 ثانیه بیکاری می‌بندد؛ یک شیء با `maxConnections`، `maxMessages` و `idleTimeout` به‌عنوان `pool` این محدودیت‌ها را تغییر می‌دهد. Timeoutهای پیش‌فرض آن `30s` برای اتصال، `30s` برای خوش‌آمدگویی، `1m` برای هر دستور و `5m` برای داده‌ها هستند. ارائه‌دهندگان HTTP پس از `30s` به‌ازای هر Request دچار Timeout می‌شوند.

##### رویدادها

`MailEvents.events$` به‌ازای هر ارسال (پس از تلاش‌های مجدد آن) یک رویداد منتشر می‌کند. هر رویداد روی یک کانال `node:diagnostics_channel` نیز منتشر می‌شود.

| نوع رویداد | کانال | زمان رخداد | Payload |
| --- | --- | --- | --- |
| `sent` | `nestjs:mail:sent` | Transport پیام را پذیرفت. | `messageId`، `mail`، `recipients`، `subject`، `transport`، `attempts`، `durationMs`، `providerMessageId` |
| `failed` | `nestjs:mail:failed` | ارسال پس از تلاش‌های مجدد ناموفق شد، یا `signal` آن پیش از اولین تلاش Abort شد (`attempts` برابر 0 است). | همان فیلدها بدون `providerMessageId`، به‌علاوهٔ `error` و `permanent` |

پیامی که در اعتبارسنجی ناموفق شود، پیش از انتشار هر رویدادی خطا پرتاب می‌کند.

##### خطاها

هر خطایی از `MailError` ارث می‌برد که دارای `permanent` (اینکه آیا ارسال مجدد همان پیام نمی‌تواند موفق شود) و `code` (کد Response SMTP یا وضعیت HTTP ارائه‌دهنده) است. Mailer فقط برای خطاهایی که دائمی نیستند دوباره تلاش می‌کند. بخش [ارسال پس از Commit شدن سفارش](/application/mail#ارسال-پس-از-commit-شدن-سفارش) را ببینید.

| خطا | زمان رخداد | دائمی |
| --- | --- | --- |
| `MailMessageError` | پیام پیش از ارسال هر چیزی نامعتبر است. `field` نام فیلد را مشخص می‌کند و `status` برابر 400 است. | بله |
| `MailConnectionError` | DNS، اتصال ردشده یا بازنشانی‌شده، TLS یا گواهی. `cause` خطای Socket را نگه می‌دارد. | خیر، به‌جز مشکلات پیکربندی مانند یک Server بدون STARTTLS هنگامی که الزامی است |
| `MailTimeoutError` | یک مرحله از Timeout خود فراتر رفت. دارای `phase` و `timeoutMs` است. | خیر |
| `MailSmtpError` | یک Response خطای SMTP. دارای `code`، `enhancedCode`، `command` و `response` است. | برای Responseهای 5xx |
| `MailRecipientsRejectedError` | Server یک یا چند گیرنده را رد کرد و هیچ چیزی ارسال نشد. `rejected` آن‌ها را فهرست می‌کند. از `MailSmtpError` ارث می‌برد. | وقتی کد Response برای دست‌کم یکی از گیرندگان ردشده از نوع 5xx باشد |
| `MailTemplateError` | قالبی ناموجود است یا Compile نمی‌شود، یا ایمیلی بدون موتور قالب نام یک قالب را ذکر کرده است. دارای `template` و برای خطای فایل دارای `file`، `line` و `column` است. | بله |
| `MailProviderError` | یک ارائه‌دهندهٔ HTTP Request را رد کرد. دارای `code` (وضعیت HTTP)، `provider`، `providerCode` و در صورت داشتن `Retry-After` معتبر در Response، دارای `retryAfterMs` است. | برای 4xx به‌جز 408، 409 و 429 |
