// ============================================================
//  excel.js — تصدير لملف Excel (كامل أو لصفحة وحدة) واستيراد من ملف الإكسيل الأصلي
//  مكتبة SheetJS بتنحمّل بس لما تحتاجها (بنسخة الكمبيوتر بتكون جوّا الملف)
// ============================================================
import { LEAVE, EXIT, MONTHS, fmtHM, fmtDays, calcPeriod, dashboard, employeeRow, validateMove, ymd } from './calc.js';
import { uid, DEFAULT_SETTINGS } from './store.js';

const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = XLSX_URL;
    s.onload = () => res(window.XLSX);
    s.onerror = () => rej(new Error('تعذّر تحميل مكتبة Excel — تأكد من الاتصال بالإنترنت'));
    document.head.appendChild(s);
  });
}

const safeSheetName = (n, used) => {
  const base = String(n).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'موظف';
  let name = base, i = 2;
  while (used.has(name)) name = `${base.slice(0, 28)} ${i++}`;
  used.add(name);
  return name;
};

const fmtD = (d) => (d ? d.split('-').reverse().join('/') : '');
const stamp = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

// ---------- محتوى كل شيت ----------
function aoaDashboard(dash, period) {
  return [[
    ['لوحة التحكم - ملخص الإجازات والمغادرات'],
    [`شهر الاحتساب: ${period.curM === 0 ? '-' : `${MONTHS[period.curM - 1]} ${period.YR}`}   |   تاريخ الطباعة: ${fmtD(stamp())}`],
    [],
    ['عدد الموظفين', 'إجازات الشهر الحالي (أيام)', 'مغادرات الشهر الحالي (س:د)', 'سالب رصيد الإجازات', 'سالب رصيد المغادرات', 'رصيد إجازات منخفض'],
    [dash.count, dash.monthD, fmtHM(dash.monthM), dash.negD, dash.negM, dash.lowD],
    [],
    ['اسم الموظف', 'الفئة', 'رصيد الإجازات (أيام)', 'رصيد المغادرات (س:د)', 'إجازات هذا الشهر', 'مغادرات هذا الشهر', 'التنبيه'],
    ...dash.rows.map((r) => [r.emp.name, r.category, r.balD, fmtHM(r.balM), r.monthD, r.monthM === '' ? '' : fmtHM(r.monthM), r.status]),
  ], [22, 18, 18, 18, 16, 16, 30]];
}

function aoaEmployees(rows, period) {
  return [[
    ['الموظفين والأرصدة'],
    [`الأرصدة حتى ${fmtD(period.curEnd)}   |   تاريخ الطباعة: ${fmtD(stamp())}`],
    [],
    ['#', 'اسم الموظف', 'رصيد الإجازات الحالي (أيام)', 'رصيد المغادرات الحالي (س:د)', 'حالة الرصيد', 'الفئة', 'سنوات الخدمة', 'تاريخ التعيين',
      'الإجازات المأخوذة هذه السنة (أيام)', 'المغادرات المأخوذة هذه السنة (س:د)',
      'الرصيد المدوّر (أيام)', 'الرصيد المدوّر (س:د)', 'المدوّر كما في بداية'],
    ...rows.map((r, i) => [i + 1, r.emp.name, r.balD, fmtHM(r.balM), r.status, r.category, r.svcYears ?? '', fmtD(r.emp.hireDate),
      r.takenD, fmtHM(r.takenM), Number(r.emp.carryDays) || 0, fmtHM(Number(r.emp.carryMin) || 0), r.carry.label]),
  ], [5, 22, 16, 16, 26, 16, 10, 13, 16, 16, 14, 14, 18]];
}

function aoaMoves(list, state) {
  const nameOf = (id) => (state.employees.find((e) => e.id === id) || {}).name || '';
  const sorted = [...list].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const totD = sorted.filter((m) => m.type === LEAVE).reduce((t, m) => t + (Number(m.days) || 0), 0);
  const totM = sorted.filter((m) => m.type === EXIT).reduce((t, m) => t + (Number(m.minutes) || 0), 0);
  return [[
    ['التاريخ', 'اسم الموظف', 'نوع الحركة', 'عدد أيام الإجازة', 'مدة المغادرة (س:د)', 'ملاحظات', 'تحقق'],
    ...sorted.map((m) => [fmtD(m.date), nameOf(m.empId), m.type, m.type === LEAVE ? Number(m.days) : '',
      m.type === EXIT ? fmtHM(Number(m.minutes)) : '', m.notes || '', validateMove(m, state.employees, state.settings)]),
    ['المجموع', '', '', totD, fmtHM(totM), '', ''],
  ], [13, 22, 12, 14, 16, 26, 30]];
}

function aoaStatement(r, period) {
  const st = r.statement;
  const blank = (x, v) => (x.pending ? '—' : v);
  return [[
    [`كشف رصيد الموظف: ${r.emp.name} - سنة ${period.YR}`],
    ['اسم الموظف', r.emp.name, '', 'رصيد الإجازات الحالي (أيام)', r.balD],
    ['تاريخ التعيين', fmtD(r.emp.hireDate), '', 'رصيد المغادرات الحالي (س:د)', fmtHM(r.balM)],
    ['سنوات الخدمة (اليوم)', r.svcYears ?? '', '', 'الحالة', r.status],
    ['الرصيد المدوّر كما في بداية', r.carry.label, '', 'حتى نهاية', fmtD(period.curEnd)],
    ['الرصيد المدوّر (أيام / س:د)', `${Number(r.emp.carryDays) || 0} / ${fmtHM(Number(r.emp.carryMin) || 0)}`],
    [],
    ['الشهر', 'بداية الشهر', 'نهاية الشهر', 'رصيد أول الشهر', 'المكتسب', 'الإجازات المأخوذة', 'الرصيد نهاية الشهر',
      'رصيد أول الشهر (س:د)', 'المكتسب (س:د)', 'المغادرات المأخوذة', 'الرصيد نهاية الشهر (س:د)', 'حالة الرصيد'],
    ...st.rows.map((x) => [x.name, fmtD(x.start), fmtD(x.end),
      blank(x, x.openD), blank(x, x.earnD), blank(x, x.takenD), blank(x, x.closeD),
      blank(x, fmtHM(x.openM)), blank(x, fmtHM(x.earnM)), blank(x, fmtHM(x.takenM)), blank(x, fmtHM(x.closeM)),
      x.pending ? 'قبل بداية الرصيد المدوّر' : x.status]),
    ['المجموع', '', '', '', st.totals.earnD, st.totals.takenD, '', '', fmtHM(st.totals.earnM), fmtHM(st.totals.takenM), '', ''],
  ], [24, 14, 12, 16, 10, 14, 15, 15, 12, 15, 17, 28]];
}

function aoaSettings(S, period) {
  return [[
    ['البند', 'القيمة'],
    ['سنة الاحتساب', S.year],
    ['شهر الاحتساب يدوياً', S.monthOverride || 'تلقائي'],
    ['شهر الاحتساب المعتمد', period.curM],
    ['نهاية شهر الاحتساب', fmtD(period.curEnd)],
    ['عدد سنوات الخدمة للفئة الأعلى', S.thresh],
    ['الإجازات المكتسبة شهرياً (أيام)', S.accDays],
    [`المغادرات المكتسبة شهرياً - أقل من ${S.thresh} سنوات`, fmtHM(S.accLowMin)],
    [`المغادرات المكتسبة شهرياً - ${S.thresh} سنوات فأكثر`, fmtHM(S.accHighMin)],
    ['تنبيه رصيد منخفض (أيام)', S.lowDays],
  ], [40, 16]];
}

function buildBook(XLSX, sheets) {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  const used = new Set();
  for (const [name, [aoa, widths]] of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = widths.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName(name, used));
  }
  return wb;
}

// ---------- ملف كامل (كل الشيتات) ----------
export async function exportWorkbook(state) {
  return exportView(state, 'all');
}

// ---------- ملف لصفحة وحدة ----------
// kind: all | dashboard | employees | moves | statement | statements
export async function exportView(state, kind, opts = {}) {
  const XLSX = await loadXLSX();
  const period = calcPeriod(state.settings);
  const dash = dashboard(state, period);
  const byName = [...dash.rows].sort((a, b) => a.emp.name.localeCompare(b.emp.name, 'ar'));
  const statements = (rows) => rows.map((r) => [r.emp.name, aoaStatement(r, period)]);
  let sheets, file;
  switch (kind) {
    case 'dashboard': sheets = [['لوحة التحكم', aoaDashboard(dash, period)]]; file = 'dashboard'; break;
    case 'employees': sheets = [['الموظفين والأرصدة', aoaEmployees(byName, period)]]; file = 'balances'; break;
    case 'moves': sheets = [['سجل الحركات', aoaMoves(opts.list || state.moves, state)]]; file = 'moves'; break;
    case 'statement': {
      const emp = state.employees.find((e) => e.id === opts.empId);
      const r = employeeRow(emp, state.moves, state.settings, period);
      sheets = statements([r]); file = 'statement'; break;
    }
    case 'statements': sheets = statements(byName); file = 'statements'; break;
    default:
      sheets = [
        ['لوحة التحكم', aoaDashboard(dash, period)],
        ['الموظفين والأرصدة', aoaEmployees(byName, period)],
        ['سجل الحركات', aoaMoves(state.moves, state)],
        ...statements(byName),
        ['الإعدادات', aoaSettings(state.settings, period)],
      ];
      file = 'all';
  }
  XLSX.writeFile(buildBook(XLSX, sheets), `leaves-${file}-${stamp()}.xlsx`);
}

// ---------- الاستيراد من ملف الإكسيل الأصلي ----------
const serialToDate = (n) => {
  const d = new Date(Math.round((n - 25569) * 86400000));
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
};
const toDate = (v) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return serialToDate(v);
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  const m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m2) return ymd(+m2[3], +m2[2], +m2[1]);
  return '';
};
const toMin = (v) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return Math.round(v * 1440);
  const s = String(v).trim();
  const m = s.match(/^(-?)(\d+):(\d{2})/);
  return m ? (m[1] ? -1 : 1) * (+m[2] * 60 + +m[3]) : '';
};
const num = (v, d = 0) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? d : Number(v));

export async function importWorkbook(file) {
  const XLSX = await loadXLSX();
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const main = wb.Sheets['الرئيسي'];
  const log = wb.Sheets['سجل الحركات'];
  if (!main || !log) throw new Error('الملف لازم يحتوي شيت "الرئيسي" وشيت "سجل الحركات"');
  const cell = (ws, a) => (ws && ws[a] ? ws[a].v : '');

  const settings = { ...DEFAULT_SETTINGS };
  const set = wb.Sheets['الإعدادات'];
  if (set) {
    settings.year = num(cell(set, 'C4'), settings.year);
    settings.monthOverride = cell(set, 'C5') === '' ? '' : num(cell(set, 'C5'), '');
    settings.thresh = num(cell(set, 'C8'), settings.thresh);
    settings.accDays = num(cell(set, 'C9'), settings.accDays);
    settings.accLowMin = toMin(cell(set, 'C10')) || settings.accLowMin;
    settings.accHighMin = toMin(cell(set, 'C11')) || settings.accHighMin;
    settings.lowDays = num(cell(set, 'C12'), settings.lowDays);
  }

  const employees = [];
  for (let r = 5; r <= 2000; r++) {
    const name = String(cell(main, `B${r}`) || '').trim();
    if (!name) { if (r > 60) break; continue; }
    if (employees.some((e) => e.name === name)) continue;
    employees.push({
      id: uid(), name, hireDate: toDate(cell(main, `C${r}`)),
      carryDays: num(cell(main, `G${r}`)), carryMin: num(toMin(cell(main, `H${r}`))),
      carryFrom: `${settings.year}-01`,
    });
  }

  const byName = new Map(employees.map((e) => [e.name, e.id]));
  const moves = [];
  for (let r = 3; r <= 20000; r++) {
    const date = toDate(cell(log, `A${r}`));
    const name = String(cell(log, `B${r}`) || '').trim();
    if (!date && !name) { if (r > 1100) break; continue; }
    const type = String(cell(log, `C${r}`) || '').trim() === EXIT ? EXIT : LEAVE;
    moves.push({
      id: uid(), date, empId: byName.get(name) || '', type,
      days: type === LEAVE ? num(cell(log, `D${r}`), '') : '',
      minutes: type === EXIT ? toMin(cell(log, `E${r}`)) : '',
      notes: String(cell(log, `F${r}`) || ''),
    });
  }
  return { settings, employees, moves, updatedAt: new Date().toISOString() };
}

export { MONTHS, fmtDays };
