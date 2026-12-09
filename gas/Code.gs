/**
 * ============================================================
 *  نظام الموارد البشرية — خرابيش
 *  الخادم: Google Apps Script + Google Sheets
 *  - بينشئ ملف "نظام_الموارد_البشرية_HR" تلقائياً مع كل الأوراق والأعمدة
 *  - API للتطبيق (تسجيل دخول، قراءة، حفظ، حذف، مرفقات)
 *  - كل سطر فيه: أنشئ بواسطة / وقت الإنشاء / آخر تعديل بواسطة / وقت آخر تعديل
 *  - رقم إصدار بيتغير مع كل تعديل، والتطبيق بيسأل عنه كل 10 ثواني
 * ============================================================
 */

var APP_FILE_NAME = 'نظام_الموارد_البشرية_HR';
var OWNER_EMAIL = 'kharabiesh2022@gmail.com';
var FILES_FOLDER = 'مرفقات_نظام_HR';
var TZ = 'Asia/Amman';
var TOKEN_HOURS = 24 * 30;

// ---------- تعريف الجداول (الأعمدة بالترتيب) ----------
var AUDIT = [
  ['createdBy', 'أنشئ بواسطة (الاسم — القسم)'],
  ['createdAt', 'وقت الإنشاء'],
  ['updatedBy', 'آخر تعديل بواسطة (الاسم — القسم)'],
  ['updatedAt', 'وقت آخر تعديل'],
];

var TABLES = {
  employees: {
    sheet: 'الموظفين',
    cols: [
      ['id', 'رقم الموظف'], ['name', 'الاسم'], ['dept', 'القسم'], ['title', 'المسمى الوظيفي'], ['phone', 'الهاتف'],
      ['hireDate', 'تاريخ التعيين'], ['carryDays', 'رصيد إجازات مدوّر (أيام)'], ['carryMin', 'رصيد مغادرات مدوّر (دقائق)'],
      ['carryDate', 'تاريخ الرصيد المدوّر'], ['salary', 'الراتب الأساسي'], ['active', 'فعّال'], ['notes', 'ملاحظات'],
    ],
    text: ['id', 'hireDate', 'carryDate', 'phone'],
  },
  attendance: {
    sheet: 'الحضور والانصراف',
    cols: [
      ['id', 'رقم الحركة'], ['empId', 'رقم الموظف'], ['empName', 'اسم الموظف'], ['date', 'التاريخ'],
      ['inTime', 'وقت الدخول'], ['outTime', 'وقت الخروج'], ['minutes', 'مدة الدوام (دقائق)'], ['notes', 'ملاحظات'],
    ],
    text: ['id', 'empId', 'date', 'inTime', 'outTime'],
  },
  leaves: {
    sheet: 'الإجازات',
    cols: [
      ['id', 'رقم الطلب'], ['empId', 'رقم الموظف'], ['empName', 'اسم الموظف'], ['type', 'النوع'], ['date', 'التاريخ'],
      ['days', 'عدد الأيام'], ['minutes', 'المدة (دقائق)'], ['dir', 'اتجاه التحويل'], ['status', 'الحالة'],
      ['notes', 'ملاحظات'], ['fileId', 'المرفق (رقم الملف على Drive)'], ['fileName', 'اسم المرفق'], ['decidedBy', 'القرار بواسطة'], ['decidedAt', 'وقت القرار'],
    ],
    text: ['id', 'empId', 'date', 'fileId', 'decidedAt'],
  },
  payroll: {
    sheet: 'الرواتب',
    cols: [
      ['id', 'رقم السطر'], ['empId', 'رقم الموظف'], ['empName', 'اسم الموظف'], ['month', 'الشهر'],
      ['basic', 'الراتب الأساسي'], ['allowances', 'العلاوات'], ['overtime', 'الإضافي'], ['deductions', 'الخصومات'],
      ['net', 'الصافي'], ['status', 'الحالة'], ['notes', 'ملاحظات'],
    ],
    text: ['id', 'empId', 'month'],
  },
  users: {
    sheet: 'المستخدمين والصلاحيات',
    cols: [
      ['id', 'رقم المستخدم'], ['name', 'الاسم'], ['dept', 'القسم'], ['role', 'الصلاحية'],
      ['empId', 'رقم الموظف المرتبط'], ['pinHash', 'الرقم السري (مشفّر)'], ['active', 'فعّال'],
    ],
    text: ['id', 'empId', 'pinHash'],
  },
  settings: {
    sheet: 'الإعدادات',
    cols: [['key', 'المفتاح'], ['label', 'البند'], ['value', 'القيمة']],
    text: ['key', 'value'],
    noAudit: false,
  },
  log: {
    sheet: 'سجل التعديلات',
    cols: [
      ['time', 'الوقت'], ['user', 'المستخدم'], ['dept', 'القسم'], ['table', 'الجدول'],
      ['action', 'العملية'], ['recordId', 'رقم السجل'], ['details', 'التفاصيل'],
    ],
    text: ['time', 'recordId'],
    noAudit: true,
  },
};

var DEFAULT_SETTINGS = [
  ['companyName', 'اسم الشركة', 'خرابيش'],
  ['thresh', 'عدد سنوات الخدمة للفئة الأعلى', 5],
  ['accDays', 'الإجازات المكتسبة شهرياً (أيام)', 1],
  ['accLowMin', 'المغادرات الشهرية — أقل من 5 سنوات (دقائق)', 80],
  ['accHighMin', 'المغادرات الشهرية — 5 سنوات فأكثر (دقائق)', 360],
  ['hoursPerDay', 'ساعات يوم العمل للتحويل (دقائق)', 480],
  ['sickDays', 'رصيد الإجازات المرضية بالسنة (أيام)', 14],
  ['lowDays', 'تنبيه رصيد منخفض (أيام)', 2],
  ['workStart', 'بداية الدوام', '08:00'],
  ['workEnd', 'نهاية الدوام', '16:00'],
  ['appUrl', 'رابط التطبيق', ''],
];

var ROLES = { admin: 'مدير النظام', hr: 'الموارد البشرية', accounting: 'المحاسبة', employee: 'موظف' };

// ============================================================
//  الإعداد التلقائي — شغّل هذه الدالة مرة وحدة (أو بتشتغل لحالها)
// ============================================================
function setup() {
  var res = ensureSetup_();
  Logger.log('✓ تم تجهيز النظام');
  Logger.log('ملف البيانات: ' + res.url);
  if (res.adminPin) {
    Logger.log('مستخدم المدير: "مدير النظام" — الرقم السري: ' + res.adminPin);
  }
  return res;
}

function props_() { return PropertiesService.getScriptProperties(); }

function ensureSetup_() {
  var p = props_();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = null;
    var id = p.getProperty('SHEET_ID');
    if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
    if (!ss) {
      var it = DriveApp.getFilesByName(APP_FILE_NAME);
      while (it.hasNext()) {
        var f = it.next();
        if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) { ss = SpreadsheetApp.openById(f.getId()); break; }
      }
    }
    if (!ss) ss = SpreadsheetApp.create(APP_FILE_NAME);
    p.setProperty('SHEET_ID', ss.getId());
    ss.setSpreadsheetTimeZone(TZ);

    // صلاحية تحرير كاملة لحساب الشركة
    try {
      var owner = ss.getOwner() ? ss.getOwner().getEmail() : '';
      if (owner.toLowerCase() !== OWNER_EMAIL) ss.addEditor(OWNER_EMAIL);
    } catch (e) { /* المالك نفسه أو بدون صلاحية مشاركة */ }

    if (!p.getProperty('SECRET')) p.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());

    // الأوراق والأعمدة
    Object.keys(TABLES).forEach(function (k) { ensureSheet_(ss, k); });
    var first = ss.getSheetByName('Sheet1') || ss.getSheetByName('الورقة1') || ss.getSheetByName('ورقة1');
    if (first && ss.getSheets().length > 1) ss.deleteSheet(first);

    // الإعدادات الافتراضية
    var settings = readTable_(ss, 'settings');
    var have = {};
    settings.forEach(function (r) { have[r.key] = true; });
    var sys = { name: 'النظام', dept: 'إعداد تلقائي' };
    DEFAULT_SETTINGS.forEach(function (d) {
      if (!have[d[0]]) appendRow_(ss, 'settings', { key: d[0], label: d[1], value: d[2] }, sys);
    });

    // مستخدم المدير الأول
    var adminPin = null;
    var users = readTable_(ss, 'users');
    if (!users.length) {
      adminPin = String(Math.floor(100000 + Math.random() * 900000));
      appendRow_(ss, 'users', { id: newId_('u'), name: 'مدير النظام', dept: 'الإدارة', role: 'admin', empId: '', pinHash: hashPin_(adminPin), active: 'نعم' }, sys);
      p.setProperty('ADMIN_PIN_HINT', adminPin);
    }
    bumpVersion_();
    return { ok: true, url: ss.getUrl(), id: ss.getId(), adminPin: adminPin || p.getProperty('ADMIN_PIN_HINT') };
  } finally {
    lock.releaseLock();
  }
}

function ensureSheet_(ss, key) {
  var t = TABLES[key];
  var sh = ss.getSheetByName(t.sheet);
  if (!sh) sh = ss.insertSheet(t.sheet);
  var cols = t.cols.concat(t.noAudit ? [] : AUDIT);
  var labels = cols.map(function (c) { return c[1]; });
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var missing = labels.filter(function (l) { return head.indexOf(l) < 0; });
  if (head.join('') === '') {
    sh.getRange(1, 1, 1, labels.length).setValues([labels]);
  } else if (missing.length) {
    sh.getRange(1, head.filter(String).length + 1, 1, missing.length).setValues([missing]);
  }
  var n = Math.max(sh.getLastColumn(), labels.length);
  sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#f16124').setFontColor('#ffffff').setHorizontalAlignment('center');
  sh.setFrozenRows(1);
  sh.setRightToLeft(true);
  // أعمدة النص (تواريخ، أوقات، أرقام تعريف) ما تتحول تلقائياً
  var headNow = sh.getRange(1, 1, 1, n).getValues()[0].map(String);
  var textKeys = (t.text || []).concat(t.noAudit ? [] : ['createdAt', 'updatedAt']);
  cols.forEach(function (c) {
    if (textKeys.indexOf(c[0]) >= 0) {
      var idx = headNow.indexOf(c[1]);
      if (idx >= 0) sh.getRange(2, idx + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    }
  });
  if (key === 'users') {
    var pi = headNow.indexOf('الرقم السري (مشفّر)');
    if (pi >= 0) sh.hideColumns(pi + 1);
  }
  return sh;
}

// ============================================================
//  قراءة وكتابة الجداول
// ============================================================
function ss_() {
  var id = props_().getProperty('SHEET_ID');
  if (!id) { ensureSetup_(); id = props_().getProperty('SHEET_ID'); }
  return SpreadsheetApp.openById(id);
}

function colMap_(sh, key) {
  var t = TABLES[key];
  var cols = t.cols.concat(t.noAudit ? [] : AUDIT);
  var head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
  var map = {};
  cols.forEach(function (c) { var i = head.indexOf(c[1]); if (i >= 0) map[c[0]] = i; });
  return { map: map, width: head.length };
}

function cellOut_(v) {
  if (v instanceof Date) {
    if (v.getFullYear() <= 1900) return Utilities.formatDate(v, TZ, 'HH:mm');
    return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  }
  return v;
}

function readTable_(ss, key) {
  var sh = ss.getSheetByName(TABLES[key].sheet);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var cm = colMap_(sh, key);
  var vals = sh.getRange(2, 1, last - 1, cm.width).getValues();
  var out = [];
  vals.forEach(function (row, i) {
    var o = { _row: i + 2 };
    var empty = true;
    Object.keys(cm.map).forEach(function (k) {
      var v = cellOut_(row[cm.map[k]]);
      if (v !== '' && v !== null) empty = false;
      o[k] = v;
    });
    if (!empty) out.push(o);
  });
  return out;
}

function stamp_(who) { return who.name + ' — ' + who.dept; }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

function appendRow_(ss, key, obj, who) {
  var sh = ss.getSheetByName(TABLES[key].sheet);
  var cm = colMap_(sh, key);
  if (!TABLES[key].noAudit) {
    obj.createdBy = obj.updatedBy = stamp_(who);
    obj.createdAt = obj.updatedAt = now_();
  }
  var row = new Array(cm.width).fill('');
  Object.keys(cm.map).forEach(function (k) { if (obj[k] !== undefined && obj[k] !== null) row[cm.map[k]] = obj[k]; });
  var r = sh.getLastRow() + 1;
  if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  var range = sh.getRange(r, 1, 1, cm.width);
  range.setNumberFormats([textFormats_(key, cm)]);   // التواريخ والأوقات بتنحفظ نص زي ما هي
  range.setValues([row]);
  return obj;
}

function textFormats_(key, cm) {
  var t = TABLES[key];
  var textKeys = (t.text || []).concat(t.noAudit ? [] : ['createdBy', 'createdAt', 'updatedBy', 'updatedAt']);
  var f = new Array(cm.width).fill('General');
  textKeys.forEach(function (k) { if (cm.map[k] !== undefined) f[cm.map[k]] = '@'; });
  return f;
}

function updateRow_(ss, key, rowNum, obj, who) {
  var sh = ss.getSheetByName(TABLES[key].sheet);
  var cm = colMap_(sh, key);
  obj.updatedBy = stamp_(who);
  obj.updatedAt = now_();
  var range = sh.getRange(rowNum, 1, 1, cm.width);
  var row = range.getValues()[0];
  Object.keys(cm.map).forEach(function (k) {
    if (k === 'createdBy' || k === 'createdAt') return;
    if (obj[k] !== undefined) row[cm.map[k]] = obj[k] === null ? '' : obj[k];
  });
  range.setValues([row]);
  return obj;
}

function newId_(prefix) { return prefix + '-' + Utilities.getUuid().slice(0, 8); }

function bumpVersion_() {
  var v = String(Date.now());
  props_().setProperty('VERSION', v);
  return v;
}
function version_() { return props_().getProperty('VERSION') || '0'; }

function log_(ss, who, table, action, recordId, details) {
  appendRow_(ss, 'log', {
    time: now_(), user: who.name, dept: who.dept, table: TABLES[table] ? TABLES[table].sheet : table,
    action: action, recordId: recordId || '', details: String(details || '').slice(0, 500),
  }, who);
}

// ============================================================
//  الأمان: الرقم السري والتوكن
// ============================================================
function b64url_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function hashPin_(pin) {
  var secret = props_().getProperty('SECRET') || '';
  return b64url_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, secret + '|' + String(pin), Utilities.Charset.UTF_8));
}
function sign_(s) {
  return b64url_(Utilities.computeHmacSha256Signature(s, props_().getProperty('SECRET')));
}
function makeToken_(uid) {
  var exp = Date.now() + TOKEN_HOURS * 3600 * 1000;
  var body = uid + '.' + exp;
  return body + '.' + sign_(body);
}
function userFromToken_(ss, token) {
  var parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('AUTH');
  if (sign_(parts[0] + '.' + parts[1]) !== parts[2]) throw new Error('AUTH');
  if (Number(parts[1]) < Date.now()) throw new Error('AUTH');
  var u = readTable_(ss, 'users').filter(function (x) { return x.id === parts[0]; })[0];
  if (!u || u.active === 'لا') throw new Error('AUTH');
  return u;
}
function publicUser_(u) {
  return { id: u.id, name: u.name, dept: u.dept, role: u.role, roleName: ROLES[u.role] || u.role, empId: u.empId || '', active: u.active };
}

// ============================================================
//  الصلاحيات
// ============================================================
function can_(u, table, action, rec) {
  var r = u.role;
  if (r === 'admin') return true;
  if (table === 'log') return r === 'hr' && action === 'read';
  if (table === 'users') return r === 'hr';
  if (table === 'settings') return r === 'hr' || action === 'read';
  if (table === 'employees') {
    if (r === 'hr') return true;
    if (r === 'accounting') return action === 'read' || action === 'salary';
    return action === 'read' && rec && rec.id === u.empId;
  }
  if (table === 'attendance') {
    if (r === 'hr') return true;
    if (r === 'accounting') return action === 'read';
    return rec && rec.empId === u.empId && (action === 'read' || action === 'self');
  }
  if (table === 'leaves') {
    if (r === 'hr') return true;
    if (r === 'accounting' && action === 'read') return true;
    return !!(rec && u.empId && rec.empId === u.empId && (action === 'read' || action === 'request' || (action === 'delete' && rec.status === 'قيد الانتظار')));
  }
  if (table === 'payroll') {
    if (r === 'accounting' || r === 'hr') return true;
    return action === 'read' && rec && rec.empId === u.empId;
  }
  return false;
}

function clean_(rec) { var o = {}; Object.keys(rec).forEach(function (k) { if (k !== '_row' && k !== 'pinHash') o[k] = rec[k]; }); return o; }

// ============================================================
//  الـ API
// ============================================================
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'ping') return json_({ ok: true, version: version_(), time: now_() });
  if (p.action === 'names') return json_(api_({ action: 'names' }));
  // التطبيق كامل (نسخة احتياطية بتشتغل من رابط Google مباشرة)
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('نظام الموارد البشرية — خرابيش')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, error: 'طلب غير صالح' }); }
  return json_(api_(body));
}

// للاستعمال من داخل صفحة Apps Script (google.script.run)
function api(body) { return api_(body); }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function verifyTokenOnly_(token) {
  var parts = String(token || '').split('.');
  return parts.length === 3 && sign_(parts[0] + '.' + parts[1]) === parts[2] && Number(parts[1]) > Date.now();
}

function api_(b) {
  try {
    // تحديث كل 10 ثواني: إذا ما في تغيير، رد سريع بدون فتح الملف
    if (b.action === 'load' && b.since && b.since === version_() && verifyTokenOnly_(b.token)) {
      return { ok: true, same: true, version: b.since };
    }
    var ss = ss_();
    switch (b.action) {
      case 'names': {
        var list = readTable_(ss, 'users').filter(function (u) { return u.active !== 'لا'; })
          .map(function (u) { return { id: u.id, name: u.name, dept: u.dept }; });
        return { ok: true, users: list };
      }
      case 'login': {
        var u = readTable_(ss, 'users').filter(function (x) { return x.id === b.userId; })[0];
        if (!u || u.active === 'لا' || u.pinHash !== hashPin_(b.pin)) {
          Utilities.sleep(600);
          return { ok: false, error: 'الاسم أو الرقم السري غير صحيح' };
        }
        log_(ss, u, 'users', 'تسجيل دخول', u.id, '');
        return { ok: true, token: makeToken_(u.id), user: publicUser_(u) };
      }
      case 'ping':
        return { ok: true, version: version_() };
    }

    var me = userFromToken_(ss, b.token);
    switch (b.action) {
      case 'load': return load_(ss, me, b.since);
      case 'save': return save_(ss, me, b.table, b.record, b.mode);
      case 'remove': return remove_(ss, me, b.table, b.id);
      case 'decide': return decide_(ss, me, b.id, b.status, b.note);
      case 'checkin': return checkin_(ss, me, b.kind, b.notes);
      case 'genPayroll': return genPayroll_(ss, me, b.month);
      case 'setPin': return setPin_(ss, me, b.userId, b.pin);
      case 'upload': return upload_(ss, me, b);
      case 'file': return file_(ss, me, b.fileId);
      case 'importLegacy': return importLegacy_(ss, me, b.data);
      default: return { ok: false, error: 'عملية غير معروفة' };
    }
  } catch (err) {
    if (String(err.message) === 'AUTH') return { ok: false, auth: true, error: 'انتهت الجلسة — سجّل دخول من جديد' };
    return { ok: false, error: String(err.message || err) };
  }
}

// ---------- قراءة كل البيانات (حسب الصلاحية) ----------
function load_(ss, me, since) {
  var v = version_();
  if (since && since === v) return { ok: true, same: true, version: v };
  var out = { ok: true, version: v, me: publicUser_(me), roles: ROLES };
  ['employees', 'attendance', 'leaves', 'payroll'].forEach(function (k) {
    out[k] = readTable_(ss, k).filter(function (r) { return can_(me, k, 'read', r); }).map(clean_);
  });
  out.settings = readTable_(ss, 'settings').map(clean_);
  if (me.role === 'admin' || me.role === 'hr') {
    out.users = readTable_(ss, 'users').map(function (u) { var o = clean_(u); o.hasPin = !!u.pinHash; o.roleName = ROLES[u.role] || u.role; return o; });
    var log = readTable_(ss, 'log');
    out.log = log.slice(-400).reverse().map(clean_);
    out.sheetUrl = ss.getUrl();
  }
  if (me.role !== 'employee') {
    out.directory = readTable_(ss, 'employees').map(function (e) { return { id: e.id, name: e.name, dept: e.dept, active: e.active }; });
  }
  return out;
}

function findRow_(ss, table, id) {
  return readTable_(ss, table).filter(function (r) { return String(r.id) === String(id); })[0] || null;
}

var EDITABLE = {
  employees: ['name', 'dept', 'title', 'phone', 'hireDate', 'carryDays', 'carryMin', 'carryDate', 'salary', 'active', 'notes'],
  attendance: ['empId', 'empName', 'date', 'inTime', 'outTime', 'minutes', 'notes'],
  leaves: ['empId', 'empName', 'type', 'date', 'days', 'minutes', 'dir', 'status', 'notes', 'fileId', 'fileName'],
  payroll: ['empId', 'empName', 'month', 'basic', 'allowances', 'overtime', 'deductions', 'net', 'status', 'notes'],
  users: ['name', 'dept', 'role', 'empId', 'active'],
  settings: ['value'],
};

function save_(ss, me, table, rec, mode) {
  if (!EDITABLE[table]) throw new Error('جدول غير معروف');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var existing = rec.id ? findRow_(ss, table, rec.id) : null;
    if (table === 'settings') existing = readTable_(ss, 'settings').filter(function (s) { return s.key === rec.key; })[0] || null;
    var data = {};
    EDITABLE[table].forEach(function (k) { if (rec[k] !== undefined) data[k] = rec[k]; });

    // ---- الصلاحيات ----
    if (table === 'employees' && me.role === 'accounting') {
      if (!existing) throw new Error('ما عندك صلاحية إضافة موظف');
      data = { salary: rec.salary };
    } else if (table === 'leaves' && !(me.role === 'admin' || me.role === 'hr')) {
      // الموظف بيقدّم طلب لنفسه بس، والحالة دايماً قيد الانتظار
      if (existing) throw new Error('ما بتقدر تعدّل طلب بعد ما انبعت — احذفه وقدّم جديد');
      data.empId = me.empId; data.status = 'قيد الانتظار';
      if (['إجازة', 'مرضية', 'مغادرة'].indexOf(data.type) < 0) throw new Error('نوع الطلب غير صالح');
      delete data.dir;
      if (!me.empId) throw new Error('حسابك مش مربوط بموظف — راجع الموارد البشرية');
      if (!can_(me, 'leaves', 'request', data)) throw new Error('ما عندك صلاحية');
    } else if (!can_(me, table, existing ? 'edit' : 'add', existing || data)) {
      throw new Error('ما عندك صلاحية على ' + TABLES[table].sheet);
    }

    // ---- تجهيز القيم ----
    if (table === 'users') {
      if (me.role !== 'admin' && (data.role === 'admin' || (existing && existing.role === 'admin'))) throw new Error('صلاحية «مدير النظام» بيعطيها المدير بس');
    } else if (data.empId !== undefined) {
      var emp = findRow_(ss, 'employees', data.empId);
      if (!emp) throw new Error('الموظف غير موجود');
      data.empName = emp.name;
    }
    if (table === 'leaves') {
      if (!existing && !data.status) data.status = 'موافق عليه';
      if (data.status && data.status !== 'قيد الانتظار' && (!existing || existing.status !== data.status)) { data.decidedBy = stamp_(me); data.decidedAt = now_(); }
    }
    if (table === 'payroll') {
      var g = function (k) { return Number(data[k] !== undefined ? data[k] : (existing ? existing[k] : 0)) || 0; };
      data.net = Math.round((g('basic') + g('allowances') + g('overtime') - g('deductions')) * 1000) / 1000;
      if (!existing && !data.status) data.status = 'مسودة';
    }
    if (table === 'attendance') data.minutes = minutesBetween_(data.inTime !== undefined ? data.inTime : existing && existing.inTime, data.outTime !== undefined ? data.outTime : existing && existing.outTime);
    if (table === 'employees' && !existing && !data.active) data.active = 'نعم';
    if (table === 'users' && data.role && !ROLES[data.role]) throw new Error('صلاحية غير معروفة');

    var id;
    if (existing) {
      updateRow_(ss, table, existing._row, data, me);
      id = existing.id || existing.key;
      log_(ss, me, table, 'تعديل', id, summary_(table, data));
    } else {
      if (table === 'settings') throw new Error('إعداد غير معروف');
      data.id = newId_({ employees: 'e', attendance: 'a', leaves: 'l', payroll: 'p', users: 'u' }[table]);
      if (table === 'users') { if (!rec.pin) throw new Error('أدخل رقم سري للمستخدم'); data.pinHash = hashPin_(rec.pin); data.active = data.active || 'نعم'; }
      appendRow_(ss, table, data, me);
      id = data.id;
      log_(ss, me, table, 'إضافة', id, summary_(table, data));
    }
    var v = bumpVersion_();
    return { ok: true, id: id, version: v };
  } finally { lock.releaseLock(); }
}

function summary_(table, d) {
  var keys = Object.keys(d).filter(function (k) { return ['pinHash', 'updatedBy', 'updatedAt', 'createdBy', 'createdAt'].indexOf(k) < 0; });
  return keys.map(function (k) { return k + '=' + d[k]; }).join(' · ');
}

function remove_(ss, me, table, id) {
  if (!EDITABLE[table] || table === 'settings') throw new Error('غير مسموح');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rec = findRow_(ss, table, id);
    if (!rec) throw new Error('السجل غير موجود');
    if (!can_(me, table, 'delete', rec)) throw new Error('ما عندك صلاحية حذف');
    if (table === 'users' && rec.id === me.id) throw new Error('ما بتقدر تحذف حسابك');
    ss.getSheetByName(TABLES[table].sheet).deleteRow(rec._row);
    log_(ss, me, table, 'حذف', id, (rec.name || rec.empName || '') + ' ' + (rec.date || rec.month || ''));
    return { ok: true, version: bumpVersion_() };
  } finally { lock.releaseLock(); }
}

function decide_(ss, me, id, status, note) {
  if (!(me.role === 'admin' || me.role === 'hr')) throw new Error('الموافقة للموارد البشرية بس');
  if (['موافق عليه', 'مرفوض', 'قيد الانتظار'].indexOf(status) < 0) throw new Error('حالة غير معروفة');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rec = findRow_(ss, 'leaves', id);
    if (!rec) throw new Error('الطلب غير موجود');
    var data = { status: status, decidedBy: stamp_(me), decidedAt: now_() };
    if (note) data.notes = (rec.notes ? rec.notes + ' · ' : '') + note;
    updateRow_(ss, 'leaves', rec._row, data, me);
    log_(ss, me, 'leaves', status, id, rec.empName + ' ' + rec.type + ' ' + rec.date);
    return { ok: true, version: bumpVersion_() };
  } finally { lock.releaseLock(); }
}

function minutesBetween_(a, b) {
  if (!a || !b) return '';
  var p = function (t) { var m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  var x = p(a), y = p(b);
  if (x === null || y === null) return '';
  var d = y - x; if (d < 0) d += 1440;
  return d;
}

// ---------- تسجيل دخول/خروج للموظف نفسه ----------
function checkin_(ss, me, kind, notes) {
  if (!me.empId) throw new Error('حسابك مش مربوط بموظف — راجع الموارد البشرية');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    var time = Utilities.formatDate(new Date(), TZ, 'HH:mm');
    var emp = findRow_(ss, 'employees', me.empId);
    if (!emp) throw new Error('الموظف غير موجود');
    var open = readTable_(ss, 'attendance').filter(function (r) { return r.empId === me.empId && r.date === today && r.inTime && !r.outTime; })[0];
    if (kind === 'in') {
      if (open) throw new Error('إنت مسجّل دخول من الساعة ' + open.inTime);
      var rec = { id: newId_('a'), empId: me.empId, empName: emp.name, date: today, inTime: time, outTime: '', minutes: '', notes: notes || '' };
      appendRow_(ss, 'attendance', rec, me);
      log_(ss, me, 'attendance', 'تسجيل دخول', rec.id, today + ' ' + time);
    } else {
      if (!open) throw new Error('ما في تسجيل دخول مفتوح اليوم');
      updateRow_(ss, 'attendance', open._row, { outTime: time, minutes: minutesBetween_(open.inTime, time), notes: notes ? (open.notes ? open.notes + ' · ' : '') + notes : undefined }, me);
      log_(ss, me, 'attendance', 'تسجيل خروج', open.id, today + ' ' + time);
    }
    return { ok: true, time: time, version: bumpVersion_() };
  } finally { lock.releaseLock(); }
}

// ---------- إنشاء رواتب الشهر ----------
function genPayroll_(ss, me, month) {
  if (!(me.role === 'admin' || me.role === 'hr' || me.role === 'accounting')) throw new Error('ما عندك صلاحية');
  if (!/^\d{4}-\d{2}$/.test(month || '')) throw new Error('شهر غير صالح');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var have = {};
    readTable_(ss, 'payroll').forEach(function (r) { if (r.month === month) have[r.empId] = true; });
    var n = 0;
    readTable_(ss, 'employees').forEach(function (e) {
      if (e.active === 'لا' || have[e.id]) return;
      var basic = Number(e.salary) || 0;
      appendRow_(ss, 'payroll', { id: newId_('p'), empId: e.id, empName: e.name, month: month, basic: basic, allowances: 0, overtime: 0, deductions: 0, net: basic, status: 'مسودة', notes: '' }, me);
      n++;
    });
    log_(ss, me, 'payroll', 'إنشاء رواتب الشهر', month, n + ' موظف');
    return { ok: true, added: n, version: bumpVersion_() };
  } finally { lock.releaseLock(); }
}

function setPin_(ss, me, userId, pin) {
  if (!/^\d{4,8}$/.test(String(pin || ''))) throw new Error('الرقم السري لازم يكون من 4 لـ 8 أرقام');
  if (userId !== me.id && !(me.role === 'admin' || me.role === 'hr')) throw new Error('ما عندك صلاحية');
  var rec = findRow_(ss, 'users', userId);
  if (!rec) throw new Error('المستخدم غير موجود');
  if (rec.role === 'admin' && me.role !== 'admin') throw new Error('الرقم السري للمدير بيغيّره المدير بس');
  updateRow_(ss, 'users', rec._row, { pinHash: hashPin_(pin) }, me);
  log_(ss, me, 'users', 'تغيير الرقم السري', userId, rec.name);
  if (rec.role === 'admin') props_().deleteProperty('ADMIN_PIN_HINT');
  return { ok: true, version: bumpVersion_() };
}

// ---------- المرفقات على Drive ----------
function folder_() {
  var p = props_();
  var id = p.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* */ } }
  var it = DriveApp.getFoldersByName(FILES_FOLDER);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(FILES_FOLDER);
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}

function upload_(ss, me, b) {
  var data = String(b.data || '');
  var m = data.match(/^data:(image\/jpeg|image\/png|application\/pdf);base64,(.+)$/);
  if (!m) throw new Error('المرفق لازم يكون صورة أو PDF');
  if (data.length > 7000000) throw new Error('المرفق كبير — الحد 5MB');
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], String(b.name || 'مرفق').slice(0, 120));
  var file = folder_().createFile(blob);
  file.setDescription('رُفع بواسطة ' + stamp_(me) + ' — ' + now_());
  log_(ss, me, 'leaves', 'رفع مرفق', file.getId(), file.getName());
  return { ok: true, fileId: file.getId(), fileName: file.getName() };
}

function file_(ss, me, fileId) {
  var rec = readTable_(ss, 'leaves').filter(function (r) { return r.fileId === fileId; })[0];
  if (!rec || !can_(me, 'leaves', 'read', rec)) throw new Error('ما عندك صلاحية على هذا المرفق');
  var f = DriveApp.getFileById(fileId);
  var blob = f.getBlob();
  return { ok: true, name: f.getName(), type: blob.getContentType(), data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

// ---------- استيراد من نظام الإجازات القديم ----------
function importLegacy_(ss, me, data) {
  if (!(me.role === 'admin' || me.role === 'hr')) throw new Error('الاستيراد للموارد البشرية بس');
  if (!data || !Array.isArray(data.employees)) throw new Error('ملف غير صالح');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var existing = {};
    readTable_(ss, 'employees').forEach(function (e) { existing[e.name] = e.id; });
    var idMap = {}, ne = 0, nl = 0;
    var sh = ss.getSheetByName(TABLES.employees.sheet);
    data.employees.forEach(function (e) {
      if (existing[e.name]) { idMap[e.id] = existing[e.name]; return; }
      var id = newId_('e');
      idMap[e.id] = id;
      appendRow_(ss, 'employees', {
        id: id, name: e.name, dept: e.dept || '', title: '', phone: '', hireDate: e.hireDate || '',
        carryDays: Number(e.carryDays) || 0, carryMin: Number(e.carryMin) || 0, carryDate: e.carryDate || '', salary: '', active: 'نعم', notes: 'مستورد من نظام الإجازات',
      }, me);
      ne++;
    });
    var rows = [];
    (data.moves || []).forEach(function (mv) {
      var empId = idMap[mv.empId];
      if (!empId) return;
      var emp = data.employees.filter(function (e) { return e.id === mv.empId; })[0];
      rows.push({
        id: newId_('l'), empId: empId, empName: emp ? emp.name : '', type: mv.type, date: mv.date,
        days: mv.days === '' ? '' : Number(mv.days) || '', minutes: mv.minutes === '' ? '' : Number(mv.minutes) || '',
        dir: mv.dir || '', status: 'موافق عليه', notes: mv.notes || '', fileId: '', fileName: '',
        decidedBy: stamp_(me), decidedAt: now_(),
      });
    });
    rows.forEach(function (r) { appendRow_(ss, 'leaves', r, me); nl++; });
    if (data.settings) {
      var st = readTable_(ss, 'settings');
      ['thresh', 'accDays', 'accLowMin', 'accHighMin', 'hoursPerDay', 'sickDays', 'lowDays'].forEach(function (k) {
        var row = st.filter(function (s) { return s.key === k; })[0];
        if (row && data.settings[k] !== undefined) updateRow_(ss, 'settings', row._row, { value: data.settings[k] }, me);
      });
    }
    log_(ss, me, 'employees', 'استيراد من النظام القديم', '', ne + ' موظف، ' + nl + ' حركة');
    return { ok: true, employees: ne, moves: nl, version: bumpVersion_() };
  } finally { lock.releaseLock(); }
}

// ============================================================
//  طوارئ: إذا المدير نسي رقمه السري
//  افتح المشروع على script.google.com ← اختار resetAdminPin ← Run
//  بيطلع بالـ Execution log اسم كل مدير ورقم سري جديد إله
// ============================================================
function resetAdminPin() {
  var ss = ss_();
  var users = readTable_(ss, 'users');
  var admins = users.filter(function (u) { return u.role === 'admin' && u.active !== 'لا'; });
  if (!admins.length) admins = users.filter(function (u) { return u.role === 'admin'; }).slice(0, 1);
  if (!admins.length) { Logger.log('ما في أي حساب مدير'); return; }
  var sys = { name: 'النظام', dept: 'استعادة الرقم السري' };
  admins.forEach(function (u) {
    var pin = String(Math.floor(100000 + Math.random() * 900000));
    updateRow_(ss, 'users', u._row, { pinHash: hashPin_(pin), active: 'نعم' }, sys);
    log_(ss, sys, 'users', 'استعادة الرقم السري', u.id, u.name);
    Logger.log('المدير: ' + u.name + ' — الرقم السري الجديد: ' + pin);
  });
  bumpVersion_();
}
