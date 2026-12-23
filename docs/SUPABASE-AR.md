# إعداد Supabase

- **Project URL** و**Publishable key** موجودان في `.env.production`. هذان مفتاحان عامّان مصمَّمان للواجهة الأمامية، وحماية البيانات تتم بسياسات Row Level Security داخل قاعدة البيانات.
- **لا يوجد** Service Role Key في أي ملف ولا يحتاجه الموقع. لا تضعه في أي مكان يصل إليه المتصفح.
- الملفات: `supabase/migrations/001_core.sql` (الإدارة والصفحات والإعدادات والإحصاءات والرسائل) و`002_ads_signage.sql` (نظام الإعلانات). الملف `all-in-one.sql` هو الاثنان معاً.

## الجداول الرئيسية
`admin_users` (المديرون) · `site_settings` (الإعدادات، منها `ad_display` و`notice` و`ads`) · `site_pages` (نصوص الصفحات) · `partner_ads` · `ad_playlists` · `ad_playlist_items` · `ad_stats_daily` · `ad_events` (للتخلص من التكرار فقط، تُحذف خلال 48 ساعة) · `tool_overrides` · `office_templates` · `site_events` (الزيارات) · `contact_messages` · `audit_log`.

## ما يستطيعه الزائر (دور anon) فقط
قراءة الإعلانات الفعّالة ضمن مدتها وحالتها «جاهز»، وقراءة الإعدادات العامة وقوائم التشغيل الفعّالة ونصوص الصفحات المنشورة، واستدعاء 3 دوال: `track_event` و`ad_event` و`submit_contact`. لا يستطيع الكتابة في أي جدول مباشرة ولا قراءة المديرين أو الرسائل أو الأحداث الخام.

## الأدوار
`owner` (كل شيء + إدارة المديرين) · `admin` (كل شيء عدا إدارة المديرين) · `editor` (أقسام محددة فقط: stats, ads, notice, tools, pages, templates, settings, messages). لإضافة مدير: أنشئ المستخدم في Authentication ثم أضفه من تبويب «المديرون» (للمالك فقط).

## التخزين
الحاوية `ad-media` (صور MP4/WebM وWebP/JPG/PNG) بحد 50 ميغابايت للملف (حد الخطة المجانية). القراءة عامة، والرفع والحذف لمن يملك صلاحية `ads` فقط.

## كلمات المرور
تُدار بالكامل بواسطة Supabase Auth (مُشفَّرة). يمكن للمدير تغييرها من زر «تغيير كلمة المرور» في اللوحة.
