// ============================================================
//  calc.js — نفس معادلات ملف الإكسيل، مكتوبة بـ JavaScript
//  التواريخ نصوص بصيغة YYYY-MM-DD، والمدد بالدقائق (أرقام صحيحة)
// ============================================================

export const LEAVE = 'إجازة';
export const EXIT = 'مغادرة';

export const MONTHS = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
];

// ---------- أدوات التاريخ ----------
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const todayStr = () => {
  const t = new Date();
  return ymd(t.getFullYear(), t.getMonth() + 1, t.getDate());
};
const parts = (s) => s.split('-').map(Number);
// EOMONTH
export const endOfMonth = (y, m) => ymd(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
// DATEDIF(a, b, "y") — عدد السنوات الكاملة
export function datedifY(a, b) {
  if (!a || !b || a > b) return null;
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  let y = by - ay;
  if (bm < am || (bm === am && bd < ad)) y -= 1;
  return y;
}

// ---------- تنسيق الساعات:الدقائق ----------
// نفس صيغة الإكسيل: "سالب " قبل الرقم إذا كان تحت الصفر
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
// يقبل: 1:30 / 0:45 / 2 / 1.5 / -3:15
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

// ---------- الإعدادات المحسوبة (CUR_M و CUR_END) ----------
export function calcPeriod(settings, today = todayStr()) {
  const YR = Number(settings.year);
  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7));
  let curM;
  if (settings.monthOverride) curM = Number(settings.monthOverride);
  else if (ty > YR) curM = 12;
  else if (ty < YR) curM = 0;
  else curM = tm;
  const curEnd = curM === 0 ? ymd(YR - 1, 12, 31) : endOfMonth(YR, curM);
  return { YR, curM, curEnd, today };
}

// SUMIFS على سجل الحركات
function sumMoves(moves, empId, type, from, to) {
  let t = 0;
  for (const mv of moves) {
    if (mv.type !== type || !mv.date) continue;
    if (empId && mv.empId !== empId) continue;
    if (mv.date < from || mv.date > to) continue;
    t += type === LEAVE ? Number(mv.days) || 0 : Number(mv.minutes) || 0;
  }
  return t;
}

function monthStatus(d, m) {
  if (d < 0 && m < 0) return '⚠ سالب الإجازات والمغادرات';
  if (d < 0) return '⚠ سالب رصيد الإجازات';
  if (m < 0) return '⚠ سالب رصيد المغادرات';
  return '✓ ضمن الرصيد';
}

// ---------- كشف الموظف الشهري (شيت باسم الموظف) ----------
export function statement(emp, moves, settings, period) {
  const { YR } = period;
  const S = settings;
  const rows = [];
  let openD = Number(emp.carryDays) || 0;
  let openM = Number(emp.carryMin) || 0;
  for (let m = 1; m <= 12; m++) {
    const start = ymd(YR, m, 1);
    const end = endOfMonth(YR, m);
    const active = emp.hireDate && emp.hireDate <= end;
    const earnD = active ? Number(S.accDays) : 0;
    const takenD = sumMoves(moves, emp.id, LEAVE, start, end);
    const closeD = openD + earnD - takenD;
    const svc = active ? datedifY(emp.hireDate, end) : null;
    const earnM = active ? (svc >= Number(S.thresh) ? Number(S.accHighMin) : Number(S.accLowMin)) : 0;
    const takenM = sumMoves(moves, emp.id, EXIT, start, end);
    const closeM = openM + earnM - takenM;
    rows.push({
      m, name: MONTHS[m - 1], start, end,
      openD, earnD, takenD, closeD,
      openM, earnM, takenM, closeM,
      status: monthStatus(closeD, closeM),
      future: start > period.today,
      current: m === period.curM,
    });
    openD = closeD;
    openM = closeM;
  }
  const totals = rows.reduce((t, r) => ({
    earnD: t.earnD + r.earnD, takenD: t.takenD + r.takenD,
    earnM: t.earnM + r.earnM, takenM: t.takenM + r.takenM,
  }), { earnD: 0, takenD: 0, earnM: 0, takenM: 0 });
  return { rows, totals };
}

// ---------- الشيت الرئيسي: صف لكل موظف ----------
export function employeeRow(emp, moves, settings, period) {
  const { YR, curM, curEnd, today } = period;
  const st = statement(emp, moves, settings, period);
  const svcYears = emp.hireDate ? datedifY(emp.hireDate, today) : null;
  const thresh = Number(settings.thresh);
  const category = !emp.hireDate ? '' : (svcYears !== null && svcYears >= thresh ? `${thresh} سنوات فأكثر` : `أقل من ${thresh} سنوات`);
  const yearStart = ymd(YR, 1, 1);
  const takenD = sumMoves(moves, emp.id, LEAVE, yearStart, curEnd);
  const takenM = sumMoves(moves, emp.id, EXIT, yearStart, curEnd);
  const balD = curM === 0 ? Number(emp.carryDays) || 0 : st.rows[curM - 1].closeD;
  const balM = curM === 0 ? Number(emp.carryMin) || 0 : st.rows[curM - 1].closeM;
  let status, level;
  if (balD < 0 && balM < 0) { status = '⚠ سالب الإجازات والمغادرات'; level = 'neg'; }
  else if (balD < 0) { status = '⚠ سالب رصيد الإجازات'; level = 'neg'; }
  else if (balM < 0) { status = '⚠ سالب رصيد المغادرات'; level = 'neg'; }
  else if (balD <= Number(settings.lowDays)) { status = 'تنبيه: رصيد إجازات منخفض'; level = 'low'; }
  else { status = '✓ ضمن الرصيد'; level = 'ok'; }

  let monthD = '', monthM = '';
  if (curM > 0) {
    const from = ymd(YR, curM, 1);
    monthD = sumMoves(moves, emp.id, LEAVE, from, curEnd);
    monthM = sumMoves(moves, emp.id, EXIT, from, curEnd);
  }
  return {
    emp,
    hireYear: emp.hireDate ? Number(emp.hireDate.slice(0, 4)) : '',
    svcYears, category, takenD, takenM, balD, balM, status, level,
    monthD, monthM, statement: st,
  };
}

// ---------- لوحة التحكم ----------
export function dashboard(state, period) {
  const { employees, moves, settings } = state;
  const rows = employees.map((e) => employeeRow(e, moves, settings, period));
  const { YR, curM, curEnd } = period;
  let monthD = 0, monthM = 0;
  if (curM > 0) {
    const from = ymd(YR, Math.max(curM, 1), 1);
    monthD = sumMoves(moves, null, LEAVE, from, curEnd);
    monthM = sumMoves(moves, null, EXIT, from, curEnd);
  }
  return {
    rows,
    count: employees.length,
    monthD, monthM,
    negD: rows.filter((r) => r.balD < 0).length,
    negM: rows.filter((r) => r.balM < 0).length,
    lowD: rows.filter((r) => r.balD >= 0 && r.balD <= Number(settings.lowDays)).length,
  };
}

// ---------- عمود "تحقق" بسجل الحركات ----------
export function validateMove(mv, employees) {
  if (!mv.date && !mv.empId) return '';
  if (!mv.date) return '⚠ أدخل التاريخ';
  if (!employees.some((e) => e.id === mv.empId)) return '⚠ اسم غير موجود بالرئيسي';
  if (mv.type === LEAVE && (mv.days === '' || mv.days === null || mv.days === undefined)) return '⚠ أدخل عدد الأيام';
  if (mv.type === EXIT && (mv.minutes === '' || mv.minutes === null || mv.minutes === undefined)) return '⚠ أدخل المدة';
  if (!mv.type) return '⚠ اختر نوع الحركة';
  return '✓';
}
