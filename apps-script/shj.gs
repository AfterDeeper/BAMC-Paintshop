// BAMC Paintshop – توزيع يناير (منفصل عن ديسمبر)
// أضف الملف ده لمشروع Apps Script الحالي، وبعدين وصّل التوجيه في doGet و doPost.
// متغيّرش سلوك k=sh ولا تخزين ديسمبر. GET ?k=sh لازم يفضل يرجّع {ops, at} بتوع ديسمبر.
//
// في doGet بعد قراءة k:
//   if (k === 'shj') return shjGet_(e);
//
// في doPost بعد JSON.parse:
//   if (j.k === 'shj') return shjPost_(j);
//
// GET ?k=shj بيرجّع {k:'shj', ops:[], at:''} لو المخزن فاضي.
// الحفظ والتراجع والسجل لازم POST ومعاهم نفس كلمة سر تحرير الورديات بتاعة k=sh.

var SHJ_FILE = 'BAMC_Paintshop_SH_JAN.json';

function shjOut_(o) {
  o = o || {};
  o.k = 'shj';
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function shjAuth_(pw) {
  // لازم نفس تحقق كلمة سر تحرير k=sh.
  // لو المشروع فيه دالة جاهزة، استبدل جسم الدالة دي بندائها.
  // أو حط هاش SHA-256 لكلمة سر التحرير في Script Properties تحت الاسم SH_HASH.
  if (pw == null || pw === '') return false;
  var hash = PropertiesService.getScriptProperties().getProperty('SH_HASH');
  if (!hash) return false;
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pw), Utilities.Charset.UTF_8);
  var hex = raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
  return hex === String(hash).trim();
}

function shjFile_() {
  var sp = PropertiesService.getScriptProperties();
  var id = sp.getProperty('shjid');
  var f = null;
  if (id) {
    try { f = DriveApp.getFileById(id); if (f.isTrashed()) f = null; } catch (x) { f = null; }
  }
  if (!f) {
    f = DriveApp.createFile(SHJ_FILE, '{"ops":[],"at":""}', 'text/plain');
    sp.setProperty('shjid', f.getId());
  }
  return f;
}

function shjRead_() {
  var j = { ops: [], at: '' };
  try {
    var t = shjFile_().getBlob().getDataAsString('UTF-8');
    var p = t ? JSON.parse(t) : null;
    if (p && Array.isArray(p.ops)) j.ops = p.ops;
    if (p && p.at) j.at = String(p.at);
  } catch (x) {}
  return j;
}

function shjWrite_(st) {
  st = st || { ops: [], at: '' };
  st.at = new Date().toISOString();
  shjFile_().setContent(JSON.stringify({ ops: st.ops || [], at: st.at }));
  return st;
}

function shjGet_(e) {
  var st = shjRead_();
  return shjOut_({ ops: st.ops, at: st.at || '' });
}

function shjPost_(j) {
  j = j || {};
  if (!shjAuth_(j.pw)) return shjOut_({ error: 'pw' });
  var op = String(j.op || '');
  var st = shjRead_();

  if (op === 'auth') return shjOut_({ ok: 1 });

  if (op === 'log') return shjOut_({ ops: st.ops, at: st.at || '' });

  if (op === 'add') {
    var add = Array.isArray(j.ops) ? j.ops : [];
    add.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      item.who = String(j.who || item.who || '');
      item.at = item.at || new Date().toISOString();
      item.m = 'jan';
      st.ops.push(item);
    });
    st = shjWrite_(st);
    return shjOut_({ ok: 1, ops: st.ops, at: st.at });
  }

  if (op === 'pop') {
    var id = String(j.i || '');
    if (!id) return shjOut_({ error: 'bad id' });
    if (st.ops.length && String(st.ops[st.ops.length - 1].i) === id) st.ops.pop();
    else st.ops = st.ops.filter(function (x) { return !x || String(x.i) !== id; });
    st = shjWrite_(st);
    return shjOut_({ ok: 1, ops: st.ops, at: st.at });
  }

  return shjOut_({ error: 'bad op' });
}
