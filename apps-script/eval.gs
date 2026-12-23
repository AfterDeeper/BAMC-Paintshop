// BAMC Paintshop – التقييم الشهري
// أضف الملف ده لمشروع Apps Script الحالي، وبعدين وصّل التوجيه في doGet و doPost
// قبل الرجوع لكشف السهرة (OT). متغيّرش سلوك k=ss / k=sh / k=tj / الكشف.
//
// في doGet بعد قراءة k:
//   if (k === 'eval') return evalGet_(e);
//
// في doPost بعد JSON.parse:
//   if (j.k === 'eval') return evalPost_(j);
//
// GET ?k=eval بيرجّع {k:'eval', ready:1} من غير أي سجلات.
// القراءة والحفظ لازم POST ومعاهم كلمة سر التقييم.

var EVAL_FILE = 'BAMC_Paintshop_Eval.json';
var EVAL_HASH = 'f2ebc9f24cc90560dcc524c2be0e52f8ee634248e3571dcf591e8bbd5a63144b';

function evalHash_() {
  var p = PropertiesService.getScriptProperties().getProperty('EVAL_HASH');
  return (p && String(p).trim()) || EVAL_HASH;
}

function evalSha256_(s) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s || ''), Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function evalAuth_(pw) {
  if (pw == null || pw === '') return false;
  return evalSha256_(pw) === evalHash_();
}

function evalOut_(o) {
  o = o || {};
  o.k = 'eval';
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function evalFile_() {
  var sp = PropertiesService.getScriptProperties();
  var id = sp.getProperty('evid');
  var f = null;
  if (id) {
    try { f = DriveApp.getFileById(id); if (f.isTrashed()) f = null; } catch (x) { f = null; }
  }
  if (!f) {
    f = DriveApp.createFile(EVAL_FILE, '{"v":1,"reasons":[],"months":{}}', 'text/plain');
    sp.setProperty('evid', f.getId());
  }
  return f;
}

function evalRead_() {
  try {
    var t = evalFile_().getBlob().getDataAsString('UTF-8');
    var j = t ? JSON.parse(t) : null;
    if (!j || typeof j !== 'object') j = {};
  } catch (x) { j = {}; }
  if (!Array.isArray(j.reasons)) j.reasons = [];
  if (!j.months || typeof j.months !== 'object') j.months = {};
  j.v = 1;
  return j;
}

function evalWrite_(st) {
  st = st || {};
  st.v = 1;
  st.at = new Date().toISOString();
  evalFile_().setContent(JSON.stringify(st));
  return st;
}

function evalPad_(n) {
  n = String(n);
  return n.length < 2 ? '0' + n : n;
}

function evalDate_(s) {
  s = String(s || '').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return s;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return m[3] + '-' + evalPad_(m[2]) + '-' + evalPad_(m[1]);
  return s;
}

function evalId_(prefix) {
  return String(prefix || 'e') + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}

function evalNormReason_(r, k) {
  r = r || {};
  return {
    id: String(r.id || ('r' + (r.order != null ? r.order : k))),
    label: String(r.label || '').trim(),
    type: r.type === '+' ? '+' : '-',
    pct: +r.pct || 0,
    order: r.order != null ? +r.order : k,
    active: r.active !== false
  };
}

function evalNormEntry_(e, reasons) {
  e = e || {};
  var label = String(e.label || '');
  var type = e.type === '+' ? '+' : '-';
  var pct = +e.pct || 0;
  var rid = e.rid ? String(e.rid) : '';
  if (!rid && reasons && reasons.length) {
    for (var i = 0; i < reasons.length; i++) {
      var r = reasons[i];
      if (r && r.label === label && r.type === type && +r.pct === pct) { rid = r.id; break; }
    }
  }
  return {
    id: String(e.id || evalId_('e')),
    pid: String(e.pid || ''),
    date: evalDate_(e.date),
    rid: rid,
    label: label,
    type: type,
    pct: pct,
    note: String(e.note || ''),
    ts: +e.ts || Date.now()
  };
}

function evalNormRef_(src) {
  var out = {};
  if (!src) return out;
  if (Array.isArray(src)) {
    src.forEach(function (v) {
      if (!v || v.pid == null) return;
      out[String(v.pid)] = { pid: String(v.pid), pct: v.pct, comment: v.comment || '', sheet: v.sheet || '' };
    });
    return out;
  }
  Object.keys(src).forEach(function (id) {
    var v = src[id] || {};
    var pid = String(v.pid || id);
    out[pid] = { pid: pid, pct: v.pct, comment: v.comment || '', sheet: v.sheet || '' };
  });
  return out;
}

function evalNormStore_(raw) {
  raw = raw || {};
  var reasons = (Array.isArray(raw.reasons) ? raw.reasons : []).map(evalNormReason_).filter(function (r) { return r.label; });
  reasons.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  var months = {};
  var src = raw.months && typeof raw.months === 'object' ? raw.months : {};
  Object.keys(src).forEach(function (mk) {
    var bag = src[mk] || {};
    var entries = Array.isArray(bag.entries) ? bag.entries : [];
    months[mk] = {
      entries: entries.map(function (e) { return evalNormEntry_(e, reasons); }).filter(function (e) { return e.pid && e.date; }),
      ref: evalNormRef_(bag.ref || bag.incentive_ref)
    };
  });
  return { v: 1, reasons: reasons, months: months };
}

function evalEmpty_(st) {
  if (!st) return true;
  if (st.reasons && st.reasons.length) return false;
  var months = st.months || {};
  var keys = Object.keys(months);
  for (var i = 0; i < keys.length; i++) {
    var b = months[keys[i]] || {};
    if ((b.entries && b.entries.length) || (b.ref && Object.keys(b.ref).length) || (b.incentive_ref && b.incentive_ref.length)) return false;
  }
  return true;
}

function evalGet_(e) {
  return evalOut_({ ready: 1 });
}

function evalPost_(j) {
  j = j || {};
  if (!evalAuth_(j.pw)) return evalOut_({ error: 'pw' });

  var op = String(j.op || 'load');
  var st = evalRead_();

  if (op === 'load') {
    return evalOut_({ ok: 1, at: st.at || '', empty: evalEmpty_(st) ? 1 : 0, data: { reasons: st.reasons, months: st.months } });
  }

  if (op === 'seed' || op === 'save') {
    if (op === 'seed' && !evalEmpty_(st) && !j.force) return evalOut_({ error: 'exists' });
    var next = evalNormStore_(j.data || j);
    next = evalWrite_(next);
    return evalOut_({ ok: 1, at: next.at, data: { reasons: next.reasons, months: next.months } });
  }

  if (op === 'add') {
    var month = String(j.month || '');
    if (!/^\d{4}-\d{2}$/.test(month)) return evalOut_({ error: 'bad month' });
    if (!st.months[month]) st.months[month] = { entries: [], ref: {} };
    if (!Array.isArray(st.months[month].entries)) st.months[month].entries = [];
    var entry = evalNormEntry_(j.entry, st.reasons);
    if (!entry.pid || !entry.date) return evalOut_({ error: 'bad entry' });
    st.months[month].entries.push(entry);
    st = evalWrite_(st);
    return evalOut_({ ok: 1, at: st.at, id: entry.id, data: { reasons: st.reasons, months: st.months } });
  }

  if (op === 'del') {
    var m2 = String(j.month || '');
    var id = String(j.id || '');
    if (!m2 || !id) return evalOut_({ error: 'bad id' });
    var bag = st.months[m2];
    if (bag && Array.isArray(bag.entries)) bag.entries = bag.entries.filter(function (e) { return e && e.id !== id; });
    st = evalWrite_(st);
    return evalOut_({ ok: 1, at: st.at, data: { reasons: st.reasons, months: st.months } });
  }

  if (op === 'reasons') {
    if (!Array.isArray(j.reasons)) return evalOut_({ error: 'bad reasons' });
    st.reasons = j.reasons.map(evalNormReason_).filter(function (r) { return r.label; });
    st.reasons.forEach(function (r, k) { if (!r.id) r.id = 'r' + k; r.order = k; r.active = true; });
    st = evalWrite_(st);
    return evalOut_({ ok: 1, at: st.at, data: { reasons: st.reasons, months: st.months } });
  }

  return evalOut_({ error: 'bad op' });
}
