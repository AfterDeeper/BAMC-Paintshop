# نشر مخزن التقييم الشهري

المخزن ده إضافة لمشروع Apps Script الحالي:

`https://script.google.com/macros/s/AKfycbzxTEUAHiMn5uJcB515LLJSBwbBjWjAeOzN5wdgoh99Cb9-SAxHSLTruzBRgwTqbhmA/exec`

متستبدلش المشروع، ومتغيّرش `k=ss` ولا `k=sh` ولا `k=tj` ولا كشف السهرة.

## 1) إضافة الملف

1. افتح مشروع Apps Script المرتبط بالرابط أعلاه.
2. File → New → Script، وسمّ الملف `eval`.
3. الصق محتوى `apps-script/eval.gs` كما هو.
4. اختياري: Project Settings → Script properties → أضف `EVAL_HASH` بنفس قيمة الهاش الموجودة في `eval.gs`. لو الخاصية مش موجودة، السكربت يستخدم الهاش الافتراضي.

## 2) توصيل التوجيه

في الملف الحالي اللي فيه `doGet` و `doPost`:

داخل `doGet`، بعد قراءة `k` وقبل أي رجوع لكشف السهرة:

```javascript
if (k === 'eval') return evalGet_(e);
```

داخل `doPost`، بعد `JSON.parse` وقبل معالجة كشف السهرة:

```javascript
if (j.k === 'eval') return evalPost_(j);
```

لازم السطرين دول يتضافوا **قبل** المسار الافتراضي بتاع OT. من غيرهم الطلبات المجهولة بترجع كشف السهرة، والتقييم مش هيتحمّل.

`evalGet_` و `evalPost_` موجودين في `eval.gs`. متضيفش تحقق كلمة السر جوه `doGet`/`doPost` نفسهم؛ الملف بيعمل التحقق لوحده.

## 3) إعادة النشر

Deploy → Manage deployments → القلم جنب النشر الحالي → Version: New version → Deploy.

سيب نفس رابط `/exec`. متعملش New deployment لو عايز الصفحة تفضل على نفس الرابط.

بعد النشر:

- `GET ?k=eval` لازم يرجع `{"k":"eval","ready":1}` من غير سجلات.
- `GET` من غير `k` لازم يفضل يرجع كشف السهرة زي ما هو.
- `GET ?k=ss` و `GET ?k=sh` و `GET ?k=tj` لازم يفضلوا زي ما هم.

## 4) شحن البيانات الملتقطة

البيانات الخاصة مش موجودة في المستودع. بعد النشر، ابعت طلب POST واحد بكلمة سر التقييم وملف `eval_data.json` الملتقط.

الاستبدال بيحصل فقط لو المخزن فاضي. لو المخزن فيه بيانات، السيرفر يرجع `{"k":"eval","error":"exists"}`. لإعادة الشحن ابعت `"force": true`.

### الحمولة

```json
{
  "k": "eval",
  "op": "seed",
  "pw": "EVALUATION_PASSWORD",
  "data": {
    "reasons": [],
    "months": {}
  }
}
```

املأ `data.reasons` و `data.months` من `eval_data.json` كما هما:

- `reasons`: المصفوفة ذات 17 سببًا (`label`, `type`, `pct`, `order`)
- `months["2026-12"].entries`: 29 قيدًا، منهم التسعة خصومات بتاريخ `23/12/2026`
- `months["2026-11"].incentive_ref`: 138 سجل حافز
- `months["2026-10"].incentive_ref`: 122 سجل حافز
- `months["2026-09"]`: entries و incentive_ref فاضيين

السكربت يحوّل التاريخ `23/12/2026` إلى `2026-12-23`، ويعطي كل قيد وسبب `id`، ويحوّل `incentive_ref` إلى خريطة حسب `pid`. الأقسام تفضل Paint / F2 / Plastic زي المصدر.

### مثال شحن من الجهاز

احفظ الحمولة في ملف محلي غير منشور، مثل `/tmp/eval-seed.json`، ثم:

```bash
python3 - <<'PY'
import json
src = json.load(open("eval_data.json"))
payload = {
  "k": "eval",
  "op": "seed",
  "pw": "EVALUATION_PASSWORD",
  "data": {
    "reasons": src["reasons"],
    "months": src["months"]
  }
}
json.dump(payload, open("/tmp/eval-seed.json","w"), ensure_ascii=False)
print("wrote /tmp/eval-seed.json")
PY

curl -sSL -X POST \
  -H "Content-Type: text/plain;charset=utf-8" \
  --data-binary @/tmp/eval-seed.json \
  "https://script.google.com/macros/s/AKfycbzxTEUAHiMn5uJcB515LLJSBwbBjWjAeOzN5wdgoh99Cb9-SAxHSLTruzBRgwTqbhmA/exec"
```

الرد الناجح يشبه:

```json
{"k":"eval","ok":1,"at":"...","data":{"reasons":[...],"months":{...}}}
```

بعد الشحن افتح تاب «التقييم الشهري»، اكتب كلمة السر، وراجع ديسمبر 2026: 29 قيدًا، منهم 9 خصم −5% بتاريخ 23/12/2026 بسبب «ترك مكان العمل بدون اذن».

## 5) عمليات الصفحة

كل العمليات التالية POST وبها `pw`:

| op | الغرض |
|---|---|
| `load` | قراءة المخزن |
| `add` | إضافة قيد `{month, entry}` |
| `del` | مسح قيد `{month, id}` |
| `reasons` | حفظ قائمة الأسباب |
| `seed` | شحن أولي إذا كان المخزن فاضيًا |
| `save` | استبدال المخزن كاملًا |

من غير كلمة سر صحيحة الرد: `{"k":"eval","error":"pw"}`.
