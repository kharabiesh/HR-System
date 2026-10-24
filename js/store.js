// ============================================================
//  store.js — حفظ البيانات
//  1) دائماً على المتصفح (localStorage)
//  2) وإذا الموقع منشور على Netlify مع الـ Function: على السحابة (Netlify Blobs)
//     عشان أي جهاز يفتح الرابط يشوف نفس البيانات
// ============================================================

const LS_KEY = 'kharabiesh-leave-tracker-v1';
const LS_ACCESS = 'kharabiesh-leave-tracker-key';
const API = '/api/data';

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
  const E = (name, hireDate, carryDays, carryMin) => ({ id: uid(), name, hireDate, carryDays, carryMin });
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
  return {
    settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
    employees: Array.isArray(s.employees) ? s.employees : [],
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
