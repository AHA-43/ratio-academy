# أكاديمية ريشيو للقهوة — Ratio Coffee Academy

MVP-1: Next.js + TypeScript + Tailwind + Supabase، بواجهة عربية (RTL) وإنجليزية (LTR).
القرارات وما يحتاج اعتمادًا: [docs/decisions.md](docs/decisions.md).

## تجربة سريعة ببيانات وهمية

```bash
npm install
npm run demo        # http://localhost:3000
```

لا يحتاج حسابًا ولا مفاتيح. البيانات في الذاكرة وتُمسح عند إيقاف الخادم، ويمكن تبديل المستخدم من أعلى الصفحة.
يعمل فقط مع `DEMO_MODE=true` ويُتجاهل إذا ضُبط رابط Supabase. لا تنشره للعموم.
ملف استيراد تجريبي: `supabase/demo/employees.csv`.

## التشغيل مع Supabase

1. أنشئ مشروع Supabase، وانسخ `.env.example` إلى `.env.local` وضع الرابط والمفتاح العام (publishable) فقط.
2. الأسرع: الصق `supabase/setup.sql` كاملًا في SQL Editor. أو طبّق ملفات `supabase/migrations` بالترتيب (عبر SQL Editor أو `npx supabase link` ثم `npx supabase db push`).
3. لا تشغّل `supabase/seed.sql` على الإنتاج؛ فهو بيانات وهمية.
4. في Authentication فعّل الدخول بالبريد مع تأكيد البريد، وأضف `<رابط الموقع>/auth/callback` إلى Redirect URLs.
5. أنشئ الفرع الأول والمسؤول الأول من SQL Editor، ثم ادخل بالبريد نفسه:

```sql
insert into branches (code, name_ar) values ('<رمز الفرع>', '<اسم الفرع>');
insert into employees (employee_no, full_name_ar, email, role, branch_id)
select '<الرقم الوظيفي>', '<الاسم>', '<البريد بحروف صغيرة>', 'admin', id from branches where code = '<رمز الفرع>';
```

6. `npm run build && npm start`.

إدخال الاختبارات وقوائم الفحص من شاشة «المحتوى» (للمسؤول). لتحديد من يسجّل الاعتماد النهائي:

```sql
update employees set can_approve = true where employee_no = '<الرقم الوظيفي>' and role = 'admin';
```

## الاختبارات

```bash
npm test            # الجاهزية، CSV، الترجمة، وقاعدة البيانات مع RLS على Postgres في الذاكرة (PGlite)
npm run typecheck
npm run test:e2e    # (CHROME_PATH لتحديد المتصفح) يحتاج Chrome وخادم demo جديدًا يعمل
```
