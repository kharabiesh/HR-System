// ============================================================
//  store.js — حفظ البيانات
//  1) دائماً على المتصفح (localStorage)
//  2) وإذا الموقع منشور على Netlify مع الـ Function: على السحابة (Netlify Blobs)
//     عشان أي جهاز يفتح الرابط يشوف نفس البيانات
// ============================================================

const LS_KEY = 'kharabiesh-leave-tracker-v1';
const LS_ACCESS = 'kharabiesh-leave-tracker-key';
const API = '/api/data';

// eslint-disable-next-line no-undef
export const OFFLINE = typeof __OFFLINE__ !== 'undefined' && __OFFLINE__;

// IndexedDB صغيرة لحفظ رابط ملف البيانات بين الجلسات
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('kharabiesh-leave-tracker', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
  catch { return null; }
}
async function idbSet(k, v) {
  try { const db = await idb(); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); }
  catch { /* */ }
}

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const DEFAULT_SETTINGS = {
  year: new Date().getFullYear(),
  monthOverride: '',   // فارغ = الشهر الحالي تلقائياً
  thresh: 5,           // عدد سنوات الخدمة للفئة الأعلى
  accDays: 1,          // الإجازات المكتسبة شهرياً (أيام)
  accLowMin: 80,       // 1:20 مغادرات شهرية — أقل من 5 سنوات
  accHighMin: 360,     // 6:00 مغادرات شهرية — 5 سنوات فأكثر
  lowDays: 2,          // حد تنبيه الرصيد المنخفض
};

// البيانات الموجودة بملف الإكسيل الأصلي (تنحمّل أول مرة فقط)
function seed() {
  const E = (name, hireDate, carryDays, carryMin) => ({ id: uid(), name, hireDate, carryDays, carryMin, carryFrom: '2026-01' });
  const employees = [
    E('أحمد خليل', '2018-03-01', 10, 750),
    E('سارة يوسف', '2023-06-15', 4, 220),
    E('محمد عودة', '2021-09-01', 6, 300),
    E('لينا حداد', '2024-02-10', 1, 40),
    E('خالد منصور', '2026-04-01', 0, 0),
  ];
  const id = (n) => employees.find((e) => e.name === n).id;
  const M = (date, name, type, days, minutes, notes = '') =>
    ({ id: uid(), date, empId: id(name), type, days: days ?? '', minutes: minutes ?? '', notes });
  const moves = [
    M('2026-01-12', 'أحمد خليل', 'إجازة', 2, null, 'إجازة سنوية'),
    M('2026-01-20', 'سارة يوسف', 'مغادرة', null, 90, 'مراجعة طبيب'),
    M('2026-02-03', 'لينا حداد', 'إجازة', 3, null),
    M('2026-02-17', 'محمد عودة', 'مغادرة', null, 120),
    M('2026-03-08', 'أحمد خليل', 'مغادرة', null, 195),
    M('2026-03-22', 'لينا حداد', 'مغادرة', null, 165, 'ظرف عائلي'),
    M('2026-04-14', 'سارة يوسف', 'إجازة', 1, null),
    M('2026-05-05', 'لينا حداد', 'إجازة', 4, null, 'سفر'),
    M('2026-06-10', 'محمد عودة', 'إجازة', 5, null),
    M('2026-06-25', 'خالد منصور', 'مغادرة', null, 45),
    M('2026-07-01', 'أحمد خليل', 'إجازة', 7, null, 'إجازة صيفية'),
    M('2026-07-19', 'لينا حداد', 'مغادرة', null, 240),
    M('2026-08-11', 'سارة يوسف', 'مغادرة', null, 140),
    M('2026-08-30', 'لينا حداد', 'إجازة', 2, null),
    M('2026-09-09', 'محمد عودة', 'مغادرة', null, 330),
    M('2026-09-21', 'خالد منصور', 'إجازة', 2, null),
    M('2026-10-04', 'أحمد خليل', 'مغادرة', null, 70),
    M('2026-10-13', 'سارة يوسف', 'إجازة', 0.5, null, 'نصف يوم'),
    M('2026-10-15', 'لينا حداد', 'إجازة', 3, null, 'إجازة مرضية'),
    M('2026-10-18', 'لينا حداد', 'مغادرة', null, 480),
  ];
  return { settings: { ...DEFAULT_SETTINGS, year: 2026 }, employees, moves, updatedAt: new Date().toISOString() };
}

export function emptyState() {
  return { settings: { ...DEFAULT_SETTINGS }, employees: [], moves: [], updatedAt: new Date().toISOString() };
}

function normalize(s) {
  if (!s || typeof s !== 'object') return null;
  const settings = { ...DEFAULT_SETTINGS, ...(s.settings || {}) };
  // بيانات قديمة بدون تاريخ بداية للرصيد المدوّر = كانون الثاني من سنة الاحتساب (نفس الإكسيل)
  const employees = (Array.isArray(s.employees) ? s.employees : []).map((e) =>
    (/^\d{4}-\d{2}$/.test(e.carryFrom || '') ? e : { ...e, carryFrom: `${settings.year}-01` }));
  return {
    settings,
    employees,
    moves: Array.isArray(s.moves) ? s.moves : [],
    updatedAt: s.updatedAt || new Date().toISOString(),
  };
}

function readLocal() {
  try { return normalize(JSON.parse(localStorage.getItem(LS_KEY))); } catch { return null; }
}
function writeLocal(s) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* المتصفح مانع التخزين */ }
}

export function getAccessKey() { try { return localStorage.getItem(LS_ACCESS) || ''; } catch { return ''; } }
export function setAccessKey(k) { try { localStorage.setItem(LS_ACCESS, k || ''); } catch { /* */ } }

// ---------- المخزن ----------
export const store = {
  state: null,
  mode: 'local',          // 'local' | 'cloud' | 'locked'
  listeners: new Set(),
  syncState: 'idle',      // 'idle' | 'saving' | 'saved' | 'error'

  async init() {
    const local = readLocal();
    if (OFFLINE) {                              // نسخة الكمبيوتر: بدون سحابة
      this.mode = 'local';
      this.state = local || seed();
      writeLocal(this.state);
      await this.restoreFile();
      this.emit();
      return;
    }
    const cloud = await this.fetchCloud();
    if (cloud.ok) {
      this.mode = 'cloud';
      this.state = cloud.data ? normalize(cloud.data) : (local || seed());
      if (!cloud.data) this.pushCloud();       // أول تشغيل على السحابة
    } else {
      this.mode = cloud.status === 401 ? 'locked' : 'local';
      this.state = local || seed();
    }
    writeLocal(this.state);
    this.emit();
  },

  async fetchCloud() {
    try {
      const r = await fetch(API, { headers: { 'x-access-key': getAccessKey() }, cache: 'no-store' });
      const ct = r.headers.get('content-type') || '';
      if (r.status === 401) return { ok: false, status: 401 };
      if (!r.ok || !ct.includes('json')) return { ok: false, status: r.status };
      return { ok: true, data: await r.json() };
    } catch {
      return { ok: false, status: 0 };
    }
  },

  _timer: null,
  pushCloud() {
    if (this.mode !== 'cloud') return;
    clearTimeout(this._timer);
    this.syncState = 'saving'; this.emit(false);
    this._timer = setTimeout(async () => {
      try {
        const r = await fetch(API, {
          method: 'PUT',
          headers: { 'content-type': 'application/json', 'x-access-key': getAccessKey() },
          body: JSON.stringify(this.state),
        });
        this.syncState = r.ok ? 'saved' : 'error';
        if (r.status === 401) this.mode = 'locked';
      } catch { this.syncState = 'error'; }
      this.emit(false);
    }, 500);
  },

  // كل تعديل يمر من هون
  update(fn) {
    fn(this.state);
    this.state.updatedAt = new Date().toISOString();
    writeLocal(this.state);
    this.pushCloud();
    this.pushFile();
    this.emit();
  },

  // ---------- ملف بيانات على الكمبيوتر (Chrome / Edge) ----------
  file: null,             // FileSystemFileHandle
  fileState: 'none',      // 'none' | 'ok' | 'needs-permission' | 'error'
  fileSupported: typeof window !== 'undefined' && 'showSaveFilePicker' in window,

  async restoreFile() {
    if (!this.fileSupported) return;
    const h = await idbGet('dataFile');
    if (!h) return;
    this.file = h;
    const perm = await h.queryPermission({ mode: 'readwrite' }).catch(() => 'denied');
    if (perm === 'granted') await this.readFromFile();
    else this.fileState = 'needs-permission';
  },

  // لازم تنضغط من زر (المتصفح بيطلب إذن)
  async reconnectFile() {
    if (!this.file) return false;
    const perm = await this.file.requestPermission({ mode: 'readwrite' }).catch(() => 'denied');
    if (perm !== 'granted') { this.fileState = 'needs-permission'; this.emit(false); return false; }
    await this.readFromFile();
    writeLocal(this.state);
    this.emit();
    return true;
  },

  async readFromFile() {
    try {
      const text = await (await this.file.getFile()).text();
      const data = text.trim() ? normalize(JSON.parse(text)) : null;
      if (data) this.state = data;            // الملف هو المرجع
      else await this.writeFile();
      this.fileState = 'ok';
    } catch { this.fileState = 'error'; }
  },

  async writeFile() {
    if (!this.file) return;
    try {
      const w = await this.file.createWritable();
      await w.write(JSON.stringify(this.state, null, 2));
      await w.close();
      this.fileState = 'ok';
    } catch { this.fileState = 'needs-permission'; }
    this.emit(false);
  },

  _ftimer: null,
  pushFile() {
    if (!this.file || this.fileState !== 'ok') return;
    clearTimeout(this._ftimer);
    this._ftimer = setTimeout(() => this.writeFile(), 300);
  },

  // ملف جديد: بيحفظ البيانات الحالية فيه
  async createFile() {
    const h = await window.showSaveFilePicker({
      suggestedName: 'بيانات-الإجازات.json',
      types: [{ description: 'ملف بيانات الإجازات', accept: { 'application/json': ['.json'] } }],
    });
    this.file = h; await idbSet('dataFile', h);
    await this.writeFile();
    this.emit();
  },

  // فتح ملف موجود: بيصير هو المرجع
  async openFile() {
    const [h] = await window.showOpenFilePicker({
      types: [{ description: 'ملف بيانات الإجازات', accept: { 'application/json': ['.json'] } }],
    });
    this.file = h; await idbSet('dataFile', h);
    await this.readFromFile();
    if (this.fileState !== 'ok') throw new Error('الملف غير صالح');
    writeLocal(this.state);
    this.emit();
  },

  async unlinkFile() {
    this.file = null; this.fileState = 'none';
    await idbSet('dataFile', null);
    this.emit();
  },

  replace(newState) {
    this.state = normalize(newState) || emptyState();
    this.update(() => {});
  },

  loadSample() { this.replace(seed()); },

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit(full = true) { for (const fn of this.listeners) fn(full); },
};
