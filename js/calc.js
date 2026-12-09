// ============================================================
//  calc.js — الحسابات
//  الرصيد = الرصيد المدوّر + الاكتساب الشهري − الحركات ± التحويل
//  - الرصيد المدوّر هو رصيد الموظف "كما في تاريخ" معيّن
//  - الاكتساب الشهري بينضاف بأول كل شهر بعد هذا التاريخ ولحد اليوم
//  - أي حركة بتنخصم (حتى لو قبل تاريخ التعيين أو تاريخ الرصيد)
//  - التحويل: يوم = عدد ساعات يوم العمل (الافتراضي 8)
//  - الإجازات المرضية رصيد منفصل لكل سنة ميلادية (الافتراضي 14 يوم)
//  التواريخ نصوص YYYY-MM-DD، والمغادرات بالدقائق
// ============================================================

export const LEAVE = 'إجازة';
export const EXIT = 'مغادرة';
export const SICK = 'مرضية';
export const CONV = 'تحويل';
export const H2D = 'h2d';   // ساعات ← أيام
export const D2H = 'd2h';   // أيام ← ساعات

export const MONTHS = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
];
export const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const monthLabel = (y, m) => `${MONTHS[m - 1]} / ${MONTHS_EN[m - 1]} ${y}`;

// اسم الحركة للعرض
export function moveLabel(mv) {
  if (mv.type === CONV) return mv.dir === H2D ? 'تحويل ساعات ← أيام' : 'تحويل أيام ← ساعات';
  if (mv.type === SICK) return 'إجازة مرضية';
  if (mv.type === LEAVE) return 'إجازة سنوية';
  return 'مغادرة';
}

// ---------- التاريخ ----------
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const todayStr = () => {
  const t = new Date();
  return ymd(t.getFullYear(), t.getMonth() + 1, t.getDate());
};
export const nowStamp = () => {
  const t = new Date();
  return {
    date: ymd(t.getFullYear(), t.getMonth() + 1, t.getDate()),
    time: `${pad(t.getHours())}:${pad(t.getMinutes())}`,
    weekday: WEEKDAYS[t.getDay()],
  };
};
const parts = (s) => s.split('-').map(Number);
export const endOfMonth = (y, m) => ymd(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
export const addDays = (s, n) => {
  const [y, m, d] = parts(s);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};
const ymKey = (y, m) => y * 12 + (m - 1);
const keyYM = (k) => [Math.floor(k / 12), (k % 12) + 1];
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

// DATEDIF(a, b, "y")
export function datedifY(a, b) {
  if (!a || !b || a > b) return null;
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  let y = by - ay;
  if (bm < am || (bm === am && bd < ad)) y -= 1;
  return y;
}

// ---------- تنسيق ----------
export function fmtHM(min) {
  if (min === null || min === undefined || min === '') return '';
  const neg = min < 0;
  const a = Math.round(Math.abs(min));
  return `${neg ? 'سالب ' : ''}${Math.floor(a / 60)}:${pad(a % 60)}`;
}
export function fmtDays(d) {
  if (d === null || d === undefined || d === '') return '';
  const r = Math.round(d * 100) / 100;
  return r < 0 ? `سالب ${Math.abs(r)}` : String(r);
}
export function parseHM(str) {
  if (str === null || str === undefined) return null;
  const s = String(str).trim().replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace('：', ':');
  if (!s) return null;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  let min;
  if (body.includes(':')) {
    const [h, m] = body.split(':');
    if (!/^\d+$/.test(h || '0') || !/^\d{1,2}$/.test(m || '') || Number(m) > 59) return NaN;
    min = Number(h || 0) * 60 + Number(m);
  } else {
    const h = Number(body);
    if (!isFinite(h)) return NaN;
    min = Math.round(h * 60);
  }
  return neg ? -min : min;
}

// ---------- تاريخ الرصيد المدوّر ----------
export function carryDateOf(emp) {
  return isDate(emp.carryDate) ? emp.carryDate : todayStr();
}

// الاكتساب الشهري لشهر معيّن
export function accrualFor(emp, S, y, m) {
  const end = endOfMonth(y, m);
  if (!emp.hireDate || emp.hireDate > end) return { d: 0, min: 0, high: false };
  const high = (datedifY(emp.hireDate, end) ?? 0) >= Number(S.thresh);
  return { d: Number(S.accDays) || 0, min: Number(high ? S.accHighMin : S.accLowMin) || 0, high };
}

const moveSort = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');

// أثر الحركة على الأرصدة: d أيام، min دقائق، sick أيام مرضية
export function moveEffect(mv) {
  const days = Number(mv.days) || 0;
  const mins = Number(mv.minutes) || 0;
  if (mv.type === LEAVE) return { d: -days, min: 0, sick: 0 };
  if (mv.type === EXIT) return { d: 0, min: -mins, sick: 0 };
  if (mv.type === SICK) return { d: 0, min: 0, sick: -days };
  if (mv.type === CONV) return mv.dir === H2D ? { d: days, min: -mins, sick: 0 } : { d: -days, min: mins, sick: 0 };
  return { d: 0, min: 0, sick: 0 };
}

// ---------- كشف الحساب: رصيد بعد كل حركة ----------
export function ledger(emp, moves, S, today = todayStr()) {
  const cd = carryDateOf(emp);
  const rows = [];
  let balD = Number(emp.carryDays) || 0;
  let balM = Number(emp.carryMin) || 0;
  rows.push({ kind: 'open', date: cd, d: balD, min: balM, sick: 0, balD, balM, label: 'الرصيد المدوّر (الافتتاحي)' });

  const events = [];
  const [cy, cm] = parts(cd);
  for (let k = ymKey(cy, cm) + 1; ; k++) {
    const [y, m] = keyYM(k);
    const date = ymd(y, m, 1);
    if (date > today) break;
    const a = accrualFor(emp, S, y, m);
    events.push({ kind: 'accrual', date, d: a.d, min: a.min, sick: 0, high: a.high, y, m, order: 0 });
  }
  const mine = moves.filter((mv) => mv.empId === emp.id && mv.date).sort(moveSort);
  for (const mv of mine) {
    const ef = moveEffect(mv);
    events.push({ kind: mv.type === CONV ? 'conv' : mv.type === SICK ? 'sick' : mv.type === LEAVE ? 'leave' : 'exit', date: mv.date, mv, order: 1, ...ef });
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order || (a.mv && b.mv ? moveSort(a.mv, b.mv) : 0));

  const sickUsedByYear = {};
  const allowance = Number(S.sickDays) || 0;
  for (const e of events) {
    balD += e.d; balM += e.min;
    let sickAfter = null;
    if (e.kind === 'sick') {
      const y = e.date.slice(0, 4);
      sickUsedByYear[y] = (sickUsedByYear[y] || 0) - e.sick;
      sickAfter = allowance - sickUsedByYear[y];
    }
    const notes = [];
    if (e.mv) {
      if (e.date < cd && e.kind !== 'sick') notes.push('قبل تاريخ الرصيد المدوّر');
      if (emp.hireDate && e.date < emp.hireDate) notes.push('قبل تاريخ التعيين');
      if (e.date > today) notes.push('تاريخ لاحق');
    }
    rows.push({
      ...e, balD, balM, sickAfter, notes,
      label: e.kind === 'accrual' ? `اكتساب شهر ${monthLabel(e.y, e.m)}` : moveLabel(e.mv),
    });
  }
  return rows;
}

// ---------- ملخص شهري: من شهر الرصيد لحد الشهر الحالي ----------
export function monthly(emp, led, today = todayStr()) {
  const cd = carryDateOf(emp);
  const [sy, sm] = parts(addDays(cd, 1));
  const [ty, tm] = parts(today);
  const first = ymKey(sy, sm);
  const last = Math.max(first, ymKey(ty, tm));
  const rows = [];
  for (let k = first; k <= last; k++) {
    const [y, m] = keyYM(k);
    rows.push({ y, m, key: k, name: MONTHS[m - 1], nameEn: MONTHS_EN[m - 1], label: monthLabel(y, m),
      start: ymd(y, m, 1), end: endOfMonth(y, m),
      earnD: 0, earnM: 0, takenD: 0, takenM: 0, convD: 0, convM: 0, sickTaken: 0,
      current: k === ymKey(ty, tm) });
  }
  const bucket = (date) => {
    const [y, m] = parts(date);
    const k = Math.min(Math.max(ymKey(y, m), first), last);
    return rows[k - first];
  };
  for (const e of led) {
    if (e.kind === 'open') continue;
    if (e.kind === 'sick') {     // المرضية بتنحسب بشهرها بس (رصيدها سنوي ومنفصل)
      const [y, m] = parts(e.date);
      const k = ymKey(y, m);
      if (k >= first && k <= last) rows[k - first].sickTaken -= e.sick;
      continue;
    }
    const r = bucket(e.date);
    if (e.kind === 'accrual') { r.earnD += e.d; r.earnM += e.min; }
    else if (e.kind === 'conv') { r.convD += e.d; r.convM += e.min; }
    else { r.takenD -= e.d; r.takenM -= e.min; }
  }
  let openD = led[0].balD, openM = led[0].balM;
  for (const r of rows) {
    r.openD = openD; r.openM = openM;
    r.closeD = openD + r.earnD - r.takenD + r.convD;
    r.closeM = openM + r.earnM - r.takenM + r.convM;
    r.status = statusOf(r.closeD, r.closeM, null).status;
    openD = r.closeD; openM = r.closeM;
  }
  const totals = rows.reduce((t, r) => ({
    earnD: t.earnD + r.earnD, takenD: t.takenD + r.takenD, earnM: t.earnM + r.earnM, takenM: t.takenM + r.takenM,
    convD: t.convD + r.convD, convM: t.convM + r.convM, sickTaken: t.sickTaken + r.sickTaken,
  }), { earnD: 0, takenD: 0, earnM: 0, takenM: 0, convD: 0, convM: 0, sickTaken: 0 });
  return { rows, totals, hasConv: rows.some((r) => r.convD || r.convM) };
}

export function statusOf(balD, balM, lowDays) {
  if (balD < 0 && balM < 0) return { status: '⚠ سالب الإجازات والمغادرات', level: 'neg' };
  if (balD < 0) return { status: '⚠ سالب رصيد الإجازات', level: 'neg' };
  if (balM < 0) return { status: '⚠ سالب رصيد المغادرات', level: 'neg' };
  if (lowDays !== null && balD <= Number(lowDays)) return { status: 'تنبيه: رصيد إجازات منخفض', level: 'low' };
  return { status: '✓ ضمن الرصيد', level: 'ok' };
}

// ---------- صف الموظف (الشيت الرئيسي) ----------
export function employeeRow(emp, moves, settings, today = todayStr()) {
  const led = ledger(emp, moves, settings, today);
  const last = led[led.length - 1];
  const mon = monthly(emp, led, today);
  const svcYears = emp.hireDate ? datedifY(emp.hireDate, today) : null;
  const thresh = Number(settings.thresh);
  const category = !emp.hireDate ? '' : (svcYears !== null && svcYears >= thresh ? `${thresh} سنوات فأكثر` : `أقل من ${thresh} سنوات`);
  const ty = today.slice(0, 4);
  const tmPrefix = today.slice(0, 7);
  const mine = moves.filter((m) => m.empId === emp.id && m.date);
  const sum = (list, type) => list.filter((m) => m.type === type).reduce((t, m) => t + (Number(type === EXIT ? m.minutes : m.days) || 0), 0);
  const yearMoves = mine.filter((m) => m.date.startsWith(ty));
  const monthMoves = mine.filter((m) => m.date.startsWith(tmPrefix));
  const st = statusOf(last.balD, last.balM, settings.lowDays);
  const conv = mine.filter((m) => m.type === CONV).map(moveEffect);
  const sickAllowance = Number(settings.sickDays) || 0;
  const sickUsed = sum(yearMoves, SICK);
  return {
    emp, carryDate: carryDateOf(emp),
    hireYear: emp.hireDate ? Number(emp.hireDate.slice(0, 4)) : '',
    svcYears, category,
    balD: last.balD, balM: last.balM, ...st,
    takenD: sum(yearMoves, LEAVE), takenM: sum(yearMoves, EXIT),
    monthD: sum(monthMoves, LEAVE), monthM: sum(monthMoves, EXIT), monthS: sum(monthMoves, SICK),
    totalTakenD: sum(mine, LEAVE), totalTakenM: sum(mine, EXIT),
    convD: conv.reduce((t, e) => t + e.d, 0), convM: conv.reduce((t, e) => t + e.min, 0),
    sickAllowance, sickUsed, sickBal: sickAllowance - sickUsed, sickYear: ty,
    earnedD: led.filter((e) => e.kind === 'accrual').reduce((t, e) => t + e.d, 0),
    earnedM: led.filter((e) => e.kind === 'accrual').reduce((t, e) => t + e.min, 0),
    ledger: led, monthly: mon,
  };
}

// ---------- لوحة التحكم ----------
export function dashboard(state, today = todayStr()) {
  const { employees, moves, settings } = state;
  const rows = employees.map((e) => employeeRow(e, moves, settings, today));
  return {
    rows,
    count: employees.length,
    monthD: rows.reduce((t, r) => t + r.monthD, 0),
    monthM: rows.reduce((t, r) => t + r.monthM, 0),
    monthS: rows.reduce((t, r) => t + r.monthS, 0),
    totalD: rows.reduce((t, r) => t + r.balD, 0),
    totalM: rows.reduce((t, r) => t + r.balM, 0),
    totalS: rows.reduce((t, r) => t + r.sickBal, 0),
    negD: rows.filter((r) => r.balD < 0).length,
    negM: rows.filter((r) => r.balM < 0).length,
    negS: rows.filter((r) => r.sickBal < 0).length,
    lowD: rows.filter((r) => r.balD >= 0 && r.balD <= Number(settings.lowDays)).length,
  };
}

// الرصيد بعد كل حركة (لسجل الحركات)
export function balanceAfterMoves(state, today = todayStr()) {
  const map = new Map();
  for (const emp of state.employees) {
    for (const e of ledger(emp, state.moves, state.settings, today)) {
      if (e.mv) map.set(e.mv.id, { balD: e.balD, balM: e.balM, sickAfter: e.sickAfter, notes: e.notes });
    }
  }
  return map;
}

// ---------- تحقق من الحركة ----------
export function validateMove(mv, employees) {
  if (!mv.date) return '⚠ أدخل التاريخ';
  const emp = employees.find((e) => e.id === mv.empId);
  if (!emp) return '⚠ اسم غير موجود';
  if ((mv.type === LEAVE || mv.type === SICK || mv.type === CONV) && !(Number(mv.days) > 0)) return '⚠ أدخل عدد الأيام';
  if (mv.type === EXIT && !(Number(mv.minutes) > 0)) return '⚠ أدخل المدة';
  return '✓';
}

export const sortMoves = (list) => [...list].sort(moveSort);
