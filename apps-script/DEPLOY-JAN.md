# نشر مخزن توزيع يناير

المخزن ده إضافة لمشروع Apps Script الحالي:

`https://script.google.com/macros/s/AKfycbzxTEUAHiMn5uJcB515LLJSBwbBjWjAeOzN5wdgoh99Cb9-SAxHSLTruzBRgwTqbhmA/exec`

متستبدلش المشروع، ومتغيّرش `k=sh` ولا بيانات ديسمبر. `GET ?k=sh` لازم يفضل يرجّع `{ops, at}` بتوع ديسمبر زي ما هو.

لحد ما الملف ده يتنشر، صفحة الورديات بتحفظ تعديلات يناير على الجهاز في `localStorage` تحت المفتاح `sh_ops_jan`، ومش بتكتب أي حاجة على مخزن ديسمبر `sh_ops`.

## 1) إضافة الملف

1. افتح مشروع Apps Script المرتبط بالرابط أعلاه.
2. File → New → Script، وسمّ الملف `shj`.
3. الصق محتوى `apps-script/shj.gs` كما هو.
4. اربط تحقق كلمة السر:
   - إمّا استبدل جسم `shjAuth_` بنفس التحقق المستخدم في تحرير `k=sh`
   - أو أضف Script Property باسم `SH_HASH` وقيمته هاش SHA-256 لكلمة سر التحرير الحالية
5. متتحطش كلمة السر نفسها في المستودع.

## 2) توصيل التوجيه

داخل `doGet`، بعد قراءة `k` وقبل أي رجوع لكشف السهرة:

```javascript
if (k === 'shj') return shjGet_(e);
```

داخل `doPost`، بعد `JSON.parse`:

```javascript
if (j.k === 'shj') return shjPost_(j);
```

السطرين دول لازم يتضافوا من غير ما يتغيّر مسار `k=sh`.

## 3) إعادة النشر

Deploy → Manage deployments → القلم جنب النشر الحالي → Version: New version → Deploy.

سيب نفس رابط `/exec`.

بعد النشر:

- `GET ?k=shj` لازم يرجع `{"k":"shj","ops":[...],"at":"..."}`
- `GET ?k=sh` لازم يفضل يرجع تعديلات ديسمبر فقط
- `GET ?k=ss` و `GET ?k=tj` وكشف السهرة يفضلوا زي ما هم

تعديلات يناير بعد النشر بتتحفظ في ملف Drive منفصل: `BAMC_Paintshop_SH_JAN.json`.
