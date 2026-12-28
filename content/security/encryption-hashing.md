### Encryption و Hashing

**Encryption** فرایند کدگذاری اطلاعات است. این فرایند شکل اصلی اطلاعات را که Plaintext نامیده می‌شود به شکلی جایگزین به نام Ciphertext تبدیل می‌کند. در حالت ایده‌آل، تنها طرف‌های مجاز می‌توانند Ciphertext را دوباره به Plaintext رمزگشایی کنند و به اطلاعات اصلی دسترسی یابند. Encryption به‌خودی‌خود مانع مداخله نمی‌شود، اما محتوای قابل فهم را از دسترس شنودگر احتمالی دور نگه می‌دارد. Encryption یک تابع دوطرفه است: آنچه رمزنگاری شده با کلید مناسب قابل رمزگشایی است.

**Hashing** فرایند تبدیل یک کلید مشخص به مقداری دیگر است. یک تابع Hash مقدار جدید را بر اساس یک الگوریتم ریاضی تولید می‌کند. هنگامی که مقداری Hash شد، بازگشت از خروجی به ورودی باید غیرممکن باشد.

#### Encryption

Node.js یک [Module داخلی به نام crypto](https://nodejs.org/api/crypto.html) فراهم می‌کند که می‌توانید از آن برای رمزنگاری و رمزگشایی رشته‌ها، اعداد، Bufferها، Streamها و موارد دیگر استفاده کنید. Nest برای پرهیز از ایجاد لایه‌های انتزاعی غیرضروری، پکیج اضافه‌ای روی این Module ارائه نمی‌دهد.

به‌عنوان نمونه، می‌توانید از الگوریتم AES (Advanced Encryption Standard) به‌صورت `'aes-256-ctr'` استفاده کنید که از حالت CTR برای Encryption بهره می‌برد.

```typescript
import { createCipheriv, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

const iv = randomBytes(16);
const password = 'Password used to generate key';

// The key length is dependent on the algorithm.
// In this case for aes256, it is 32 bytes.
const key = (await promisify(scrypt)(password, 'salt', 32)) as Buffer;
const cipher = createCipheriv('aes-256-ctr', key, iv);

const textToEncrypt = 'Nest';
const encryptedText = Buffer.concat([
  cipher.update(textToEncrypt),
  cipher.final(),
]);
```

برای رمزگشایی مقدار `encryptedText`:

```typescript
import { createDecipheriv } from 'node:crypto';

const decipher = createDecipheriv('aes-256-ctr', key, iv);
const decryptedText = Buffer.concat([
  decipher.update(encryptedText),
  decipher.final(),
]);
```

#### Hashing

برای Hash کردن رمزهای عبور، از `PasswordHasher` در [`@nestjs/authentication`](/security/authentication) استفاده کنید. این Provider با scrypt از `node:crypto` و با پارامترهای توصیه‌شدهٔ OWASP (N=2^17، r=8، p=1: حدود 128 MiB حافظه به‌ازای هر Hash) روی Thread Pool مربوط به libuv عمل می‌کند؛ بنابراین Event Loop را مسدود نمی‌کند و به هیچ وابستگی Native نیاز ندارد. scrypt یک تابع Memory-Hard است که حدس زدن رمزهای عبور روی GPUها را بسیار پرهزینه‌تر از bcrypt می‌کند.

هنگامی که برنامهٔ شما `AuthenticationModule` را Import می‌کند، `PasswordHasher` یک Provider است؛ بنابراین آن را هرجا رمزهای عبور را ذخیره و بررسی می‌کنید تزریق کنید:

```typescript
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';

@Injectable()
export class CredentialsService {
  constructor(private readonly passwordHasher: PasswordHasher) {}

  async hashPassword(password: string) {
    return this.passwordHasher.hash(password);
  }

  async checkPassword(password: string, storedHash: string | undefined) {
    return this.passwordHasher.verify(password, storedHash);
  }
}
```

- `hash()` یک رشتهٔ خودتوصیف مانند `$scrypt$ln=17,r=8,p=1$<salt>$<hash>` برمی‌گرداند: پارامترها و یک Salt تصادفی همراه Hash ذخیره می‌شوند؛ بنابراین نیازی به نگهداری چیز دیگری نیست.
- `verify()` مقایسه را در زمان ثابت انجام می‌دهد. اگر کاربر پیدا نشد، `undefined` ارسال کنید: در این حالت یک Hash ساختگی را بررسی می‌کند تا زمان پاسخ‌دهی فاش نکند کدام حساب‌ها وجود دارند.
- رمزهای عبور پیش از Hashing به‌صورت Unicode (NFKC) نرمال‌سازی می‌شوند تا رمز عبور یکسان تایپ‌شده روی صفحه‌کلیدهای مختلف تأیید شود.
- `hash()` رمز عبور خالی و رمز عبور بزرگ‌تر از 4 KiB را با `RangeError` رد می‌کند و `verify()` بدون Hashing برای آن‌ها `false` برمی‌گرداند. بر عهدهٔ خودتان است که هر قاعدهٔ دیگری مانند حداقل طول را پیش از آن بررسی کنید.
- `needsRehash()` به شما اطلاع می‌دهد که یک Hash ذخیره‌شده با پارامترهای ضعیف‌تر از پارامترهای فعلی ساخته شده است. آن را پس از یک `verify()` موفق بررسی کنید و تا زمانی که رمز عبور را به‌صورت Plaintext در اختیار دارید یک Hash جدید ذخیره کنید:

```typescript
if (this.passwordHasher.needsRehash(storedHash)) {
  await this.usersRepository.updatePasswordHash(user.id, await this.passwordHasher.hash(password));
}
```

گزینهٔ `password` در Module هزینهٔ محاسباتی را تعیین می‌کند. برای دو برابر کردن این هزینه، `logN` را روی 18 تنظیم کنید. سقف مصرف حافظه برای هر Hash برابر با 1 GiB و سقف حجم محاسبات 16 برابر مقدار پیش‌فرض است. بنابراین اگر `r` همان مقدار پیش‌فرض 8 را داشته باشد، حداکثر مقدار `logN` برابر با 20 است. اگر پارامترها از این حدود فراتر بروند، هنگام ساخت Hasher خطا رخ می‌دهد و Hash ذخیره‌شده‌ای که با این پارامترها ساخته شده باشد هرگز تأیید نمی‌شود. خارج از Module، خودتان با `new PasswordHasher()` یک نمونه بسازید. برای اجرای سریع مجموعهٔ تست‌ها، از نمونه‌ای کم‌هزینه‌تر با `logN` برابر با 10 استفاده کنید.

> info **نکته** اگر ترجیح می‌دهید از Argon2 یا bcrypt استفاده کنید، پکیج‌های [argon2](https://www.npmjs.com/package/argon2) و [bcrypt](https://www.npmjs.com/package/bcrypt) همان‌طور که هستند با Nest کار می‌کنند: توابع `hash()` و `verify()` (در Argon2) یا `compare()` (در bcrypt) آن‌ها را از درون Provider خودتان فراخوانی کنید. هر دو Native Module هستند و bcrypt تنها 72 بایت اول یک رمز عبور را می‌خواند.
