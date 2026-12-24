# دليل النشر (لك وللشخص الذي سيساعدك)

> **حالة صريحة:** لم يُبنَ الموقع في بيئة التطوير (الجهاز هناك لا يتحمل بناء مشروع بهذا الحجم)، لذلك لا يوجد مجلد `out` جاهز داخل هذا الملف. البناء يتم **تلقائياً على خوادم GitHub أو Netlify** بالخطوات التالية. لا تُعدّ الموقع جاهزاً قبل نجاح أول بناء (انظر الخطوة 4).

الوقت المتوقع: 30 إلى 60 دقيقة لمرة واحدة، يفضّل أن يقوم بها شخص يملك كمبيوتراً. بعدها تتحكم أنت بكل شيء من الهاتف عبر `/admin`.

## الخطوة 1: قاعدة البيانات (Supabase) — تستطيع تنفيذها من هاتفك
1. افتح مشروعك في supabase.com ثم **SQL Editor** ثم **New query**.
2. افتح الملف `supabase/all-in-one.sql` والصق محتواه كله واضغط **Run**. (يمكن تكراره بأمان.)
3. من **Authentication > Users > Add user** أنشئ حسابك (بريد + كلمة مرور قوية من 12 حرفاً فأكثر)، وفعّل «Auto Confirm User».
4. من **SQL Editor** نفّذ هذا الأمر مرة واحدة بعد وضع بريدك:
   ```sql
   insert into public.admin_users (user_id, role)
   select id, 'owner' from auth.users where email = 'بريدك@example.com';
   ```
5. من **Authentication > Sign In / Providers > Email** أوقف خيار «Allow new users to sign up» (تحتاجه فقط لإنشاء المديرين يدوياً من لوحة Supabase).
6. تحقق: من **Storage** يجب أن ترى الحاويتين `ad-media` و`ad-images`.

## الخطوة 2: رفع المشروع إلى GitHub (يقوم بها المساعد)
1. أنشئ مستودعاً **خاصاً (Private)** على github.com.
2. فك ضغط الملف وارفع كل محتوياته إلى المستودع (`git push` أو GitHub Desktop). تأكد من وجود `.env.production` ومجلد `.github`.

## الخطوة 3: Netlify
**الطريقة أ (الموصى بها): البناء على GitHub ثم الرفع إلى Netlify**
1. في Netlify: **Add new site > Deploy manually** وارفع أي ملف صغير (مثل `index.html` فيه كلمة test) لإنشاء موقع فارغ. من **Site configuration** انسخ **Site ID**.
2. من **User settings > Applications > Personal access tokens** أنشئ رمزاً وانسخه.
3. في GitHub: **Settings > Secrets and variables > Actions > New repository secret** أضف سرّين: `NETLIFY_AUTH_TOKEN` (الرمز) و`NETLIFY_SITE_ID` (المعرّف).
4. في GitHub: **Actions > Deploy to Netlify > Run workflow**. يفحص الأنواع ويشغّل الاختبارات ويبني الموقع (قد يستغرق 30–90 دقيقة) ثم يرفعه.

**الطريقة ب: بناء Netlify نفسه** — **Add new site > Import from Git** واختر المستودع؛ ملف `netlify.toml` يحوي الإعدادات. قد يفشل إن كانت ذاكرة أو مهلة جهاز البناء غير كافية؛ في هذه الحالة استخدم الطريقة أ.

**الطريقة ج: بناء على كمبيوتر** — `pnpm install --no-frozen-lockfile && pnpm build` ثم اسحب مجلد `out` إلى Netlify (Deploy manually).

## الخطوة 4: فحوص بعد أول نشر (لا تعتبر الموقع جاهزاً قبلها)
- `https://موقعك/ar/` تفتح، و`/en/` تفتح.
- `https://موقعك/ads.txt` يعرض: `google.com, pub-7246014642137885, DIRECT, f08c47fec0942fa0`
- `https://موقعك/admin/` يعرض نموذج الدخول؛ سجّل الدخول بحسابك.
- من لوحة الإدارة: انشر إعلان صورة ثم افتح الصفحة الرئيسية من هاتفك؛ النشر يفعّل قسم الإعلانات تلقائياً. إعداد العرض يبقى قابلاً للتعديل من «نمط العرض والمعاينة».
- جرّب نموذج «اتصل بنا» وتأكد أن الرسالة تظهر في تبويب «الرسائل».

## الخطوة 5: قيمتان يجب تغييرهما (ثم إعادة البناء)
في الملف `.env.production`:
- `NEXT_PUBLIC_SITE_URL` ← عنوان موقعك الحقيقي (مثل `https://albaraa.netlify.app` أو دومينك).
- `NEXT_PUBLIC_CONTACT_EMAIL` ← بريدك الحقيقي.
حالياً مكتوب فيهما `albaraa.example` (قيمة مؤقتة) وتظهر في روابط الموقع وخرائطه إلى أن تُستبدل.

## الخطوة 6: Google AdSense
1. أضف موقعك في حساب AdSense، وانتظر فحص `ads.txt`.
2. بعد الموافقة فقط افتح «الإعدادات» في لوحة الإدارة، أدخل Publisher ID وفعّل Google AdSense.
3. فعّل الوحدة المطلوبة وأدخل رقم Ad Slot. لا يحتاج التغيير إلى إعادة بناء الموقع.
