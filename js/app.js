// ============================================================
//  app.js — الواجهة
// ============================================================
import {
  LEAVE, EXIT, MONTHS, calcPeriod, dashboard, employeeRow, validateMove,
  fmtHM, fmtDays, parseHM, todayStr,
} from './calc.js';
import { store, uid, emptyState, getAccessKey, setAccessKey, OFFLINE } from './store.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = () => store.state;
const period = () => calcPeriod(S().settings);
const empName = (id) => (S().employees.find((e) => e.id === id) || {}).name || '—';
const sortedEmps = () => [...S().employees].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : '');
const clone = (o) => JSON.parse(JSON.stringify(o));

const ICON = {
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  xlsx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 13 4 5"/><path d="m13 13-4 5"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
};

const chip = (status, level) => {
  const lv = level || (status.startsWith('⚠') ? 'neg' : status.startsWith('تنبيه') ? 'low' : 'ok');
  return `<span class="chip chip--${lv}">${esc(status.replace(/^[⚠✓]\s*/, ''))}</span>`;
};
const days = (v) => (v === '' || v === null || v === undefined ? '' : `<span class="${v < 0 ? 'neg' : ''}">${fmtDays(v)}</span>`);
const hm = (v) => (v === '' || v === null || v === undefined ? '' : `<span class="${v < 0 ? 'neg' : ''}">${fmtHM(v)}</span>`);

// ---------------- toast + undo ----------------
let toastTimer;
function toast(msg, undoSnapshot) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undoSnapshot ? '<button type="button">تراجع</button>' : ''}`;
  if (undoSnapshot) t.querySelector('button').onclick = () => { store.replace(undoSnapshot); hideToast(); };
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undoSnapshot ? 6000 : 2800);
}
function hideToast() { $('#toast').classList.remove('show'); }

// ---------------- routing ----------------
function route() {
  const h = location.hash.replace(/^#/, '') || 'entry';
  const [view, tab = 'dashboard', arg] = h.split('/');
  return { view: view === 'data' ? 'data' : 'entry', tab, arg: arg ? decodeURIComponent(arg) : '' };
}
window.addEventListener('hashchange', render);

// ---------------- header ----------------
function renderHeader() {
  const p = period();
  $('#periodLabel').textContent = p.curM === 0
    ? `قبل بداية سنة ${p.YR}`
    : `شهر الاحتساب: ${MONTHS[p.curM - 1]} ${p.YR} · الأرصدة حتى ${fmtDate(p.curEnd)}`;
  const r = route();
  const btn = $('#switchView');
  if (r.view === 'entry') {
    btn.innerHTML = 'السجل والأرصدة <span class="arrow" aria-hidden="true">←</span>';
    btn.onclick = () => { location.hash = 'data/dashboard'; };
  } else {
    btn.innerHTML = '<span class="arrow" aria-hidden="true">+</span> إدخال حركة';
    btn.onclick = () => { location.hash = 'entry'; };
  }
  renderSync();
}
function renderSync() {
  const b = $('#syncBadge');
  b.onclick = null; b.style.cursor = '';
  if (OFFLINE) {
    if (store.file && store.fileState === 'ok') { b.dataset.s = 'cloud'; b.textContent = `محفوظ بملف: ${store.file.name}`; return; }
    if (store.file) {
      b.dataset.s = 'locked'; b.textContent = 'اضغط هنا لإعادة فتح ملف البيانات'; b.style.cursor = 'pointer';
      b.onclick = async () => { if (await store.reconnectFile()) toast('تم فتح ملف البيانات'); };
      return;
    }
    b.dataset.s = 'local'; b.textContent = 'محفوظ على هذا المتصفح'; return;
  }
  if (store.mode === 'locked') { b.dataset.s = 'locked'; b.textContent = 'السحابة مقفلة — أدخل المفتاح من الإعدادات'; return; }
  if (store.mode === 'local') { b.dataset.s = 'local'; b.textContent = 'محفوظ على هذا الجهاز'; return; }
  const m = { saving: ['saving', 'جارِ الحفظ…'], error: ['error', 'تعذّر الحفظ على السحابة'] }[store.syncState] || ['cloud', 'محفوظ على السحابة'];
  b.dataset.s = m[0]; b.textContent = m[1];
}

// ============================================================
//  صفحة الإدخال
// ============================================================
function fillEmpSelect(sel, selected) {
  const emps = sortedEmps();
  sel.innerHTML = emps.length
    ? `<option value="">اختر الموظف…</option>` + emps.map((e) => `<option value="${e.id}" ${e.id === selected ? 'selected' : ''}>${esc(e.name)}</option>`).join('')
    : `<option value="">أضف موظف أولاً ←</option>`;
}

function moveType() { return $('#moveForm').querySelector('input[name="type"]:checked').value; }

function renderEntry() {
  const sel = $('#mvEmp');
  const keep = sel.value;
  fillEmpSelect(sel, keep);
  if (!$('#mvDate').value) $('#mvDate').value = todayStr();
  if (!$('#emFromM')) $('#emCarryFrom').innerHTML = carryFromHTML('emFromM', 'emFromY');
  updateTypeFields();
  updatePreview();
  renderRecent();
}

function updateTypeFields() {
  const t = moveType();
  $$('#moveForm [data-for]').forEach((f) => { f.hidden = f.dataset.for !== t; });
}

function updatePreview() {
  const box = $('#mvPreview');
  const id = $('#mvEmp').value;
  const emp = S().employees.find((e) => e.id === id);
  if (!emp) { box.innerHTML = ''; return; }
  const r = employeeRow(emp, S().moves, S().settings, period());
  const t = moveType();
  const dVal = Number($('#mvDays').value) || 0;
  const mVal = parseHM($('#mvDur').value);
  const date = $('#mvDate').value;
  // الخصم بيأثر على الرصيد الحالي فقط إذا تاريخ الحركة ضمن فترة الاحتساب
  const p = period();
  const counts = date && date >= `${p.YR}-01-01` && date <= p.curEnd;
  const afterD = t === LEAVE && dVal && counts ? r.balD - dVal : null;
  const afterM = t === EXIT && Number.isFinite(mVal) && mVal && counts ? r.balM - mVal : null;
  const cell = (k, cur, after, f) => `
    <div class="${(after ?? cur) < 0 ? 'is-neg' : ''}">
      <div class="k">${k}</div>
      <div class="v"><span dir="ltr">${f(cur)}</span>${after !== null ? `<span class="after">← بعد الحفظ <b>${f(after)}</b></span>` : ''}</div>
    </div>`;
  box.innerHTML = cell('رصيد الإجازات (أيام)', r.balD, afterD, fmtDays) + cell('رصيد المغادرات (س:د)', r.balM, afterM, fmtHM);
}

function renderRecent() {
  const list = $('#recentList');
  const items = [...S().moves].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || (b.date || '').localeCompare(a.date || '')).slice(0, 6);
  list.innerHTML = items.length ? items.map((m) => `
    <li>
      <span class="type-dot ${m.type === LEAVE ? 'type-dot--leave' : 'type-dot--exit'}" aria-label="${m.type}">${m.type === LEAVE ? 'إج' : 'مغ'}</span>
      <span><span class="who">${esc(empName(m.empId))}</span><br><span class="when">${fmtDate(m.date)}${m.notes ? ' · ' + esc(m.notes) : ''}</span></span>
      <span class="amt">${m.type === LEAVE ? `${fmtDays(m.days)} يوم` : fmtHM(m.minutes)}</span>
    </li>`).join('') : '<li class="empty">لا يوجد حركات بعد</li>';
}

function bindEntry() {
  const f = $('#moveForm');
  f.addEventListener('change', (e) => { if (e.target.name === 'type') updateTypeFields(); updatePreview(); });
  f.addEventListener('input', updatePreview);
  $$('.chips').forEach((c) => c.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const input = $('#' + c.dataset.target);
    input.value = b.dataset.v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }));

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('#mvError'); err.textContent = '';
    $$('[aria-invalid]', f).forEach((x) => x.removeAttribute('aria-invalid'));
    const bad = (el, msg) => { el.setAttribute('aria-invalid', 'true'); el.focus(); err.textContent = msg; };
    const empId = $('#mvEmp').value;
    const date = $('#mvDate').value;
    const type = moveType();
    if (!empId) return bad($('#mvEmp'), 'اختر الموظف');
    if (!date) return bad($('#mvDate'), 'أدخل التاريخ');
    let daysV = '', minutes = '';
    if (type === LEAVE) {
      daysV = Number($('#mvDays').value);
      if (!$('#mvDays').value || !(daysV > 0)) return bad($('#mvDays'), 'أدخل عدد الأيام (1 أو 0.5 لنصف يوم)');
    } else {
      minutes = parseHM($('#mvDur').value);
      if (!Number.isFinite(minutes) || minutes <= 0) return bad($('#mvDur'), 'اكتب المدة بصيغة ساعات:دقائق مثل 1:30 أو 0:45');
    }
    const mv = { id: uid(), date, empId, type, days: daysV, minutes, notes: $('#mvNotes').value.trim(), createdAt: new Date().toISOString() };
    const snap = clone(S());
    store.update((s) => s.moves.push(mv));
    $('#mvDays').value = ''; $('#mvDur').value = ''; $('#mvNotes').value = '';
    toast(`تم تسجيل ${type} لـ ${empName(empId)}`, snap);
  });

  $('#empForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = readEmpForm({
      name: $('#emName'), hireDate: $('#emHire'), carryDays: $('#emCarryD'), carryMin: $('#emCarryM'),
      fromM: $('#emFromM'), fromY: $('#emFromY'),
    }, $('#emError'));
    if (!res) return;
    const emp = { id: uid(), ...res };
    store.update((s) => s.employees.push(emp));
    e.target.reset();
    $('#emCarryFrom').innerHTML = carryFromHTML('emFromM', 'emFromY');
    $('#mvEmp').value = emp.id;
    updatePreview();
    toast(`تمت إضافة ${emp.name}`);
  });
}

// حقل "الرصيد المدوّر كما في بداية شهر / سنة"
function carryFromHTML(idM, idY, value) {
  const [y, m] = (value || `${period().YR}-01`).split('-').map(Number);
  return `<div class="field"><span class="label">الرصيد المدوّر كما في بداية</span>
    <div class="row2 tight">
      <select id="${idM}" aria-label="شهر بداية الرصيد المدوّر">${MONTHS.map((n, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <input type="number" id="${idY}" min="2000" max="2100" value="${y}" aria-label="سنة بداية الرصيد المدوّر" inputmode="numeric">
    </div>
    <small>الحساب بيبلش من هذا الشهر: بينضاف عليه الاكتساب الشهري وبتنخصم الحركات من هون ورايح.</small></div>`;
}

// يتحقق من بيانات الموظف (للإضافة وللتعديل)
function readEmpForm(els, errEl, editingId) {
  errEl.textContent = '';
  Object.values(els).forEach((x) => x.removeAttribute('aria-invalid'));
  const bad = (el, msg) => { el.setAttribute('aria-invalid', 'true'); el.focus(); errEl.textContent = msg; return null; };
  const name = els.name.value.trim().replace(/\s+/g, ' ');
  if (!name) return bad(els.name, 'اكتب اسم الموظف');
  if (S().employees.some((x) => x.name === name && x.id !== editingId)) return bad(els.name, 'هذا الاسم موجود مسبقاً');
  if (!els.hireDate.value) return bad(els.hireDate, 'أدخل تاريخ التعيين');
  const carryDays = els.carryDays.value === '' ? 0 : Number(els.carryDays.value);
  if (!Number.isFinite(carryDays)) return bad(els.carryDays, 'الرصيد المدوّر لازم يكون رقم');
  const carryMin = els.carryMin.value.trim() === '' ? 0 : parseHM(els.carryMin.value);
  if (!Number.isFinite(carryMin)) return bad(els.carryMin, 'اكتب رصيد المغادرات بصيغة ساعات:دقائق مثل 12:30');
  const fy = Number(els.fromY.value);
  if (!Number.isInteger(fy) || fy < 2000 || fy > 2100) return bad(els.fromY, 'اكتب سنة صحيحة لبداية الرصيد المدوّر');
  const carryFrom = `${fy}-${String(els.fromM.value).padStart(2, '0')}`;
  return { name, hireDate: els.hireDate.value, carryDays, carryMin, carryFrom };
}

// ============================================================
//  نافذة التعديل
// ============================================================
function openEmpDialog(emp) {
  const isNew = !emp;
  emp = emp || { name: '', hireDate: '', carryDays: 0, carryMin: 0, carryFrom: `${period().YR}-01` };
  $('#editTitle').textContent = isNew ? 'إضافة موظف' : 'تعديل بيانات الموظف';
  $('#editFields').innerHTML = `
    <div class="field"><label for="dName">اسم الموظف</label><input type="text" id="dName" value="${esc(emp.name)}"></div>
    <div class="field"><label for="dHire">تاريخ التعيين</label><input type="date" id="dHire" value="${esc(emp.hireDate)}"></div>
    <div class="row2">
      <div class="field"><label for="dCD">رصيد إجازات مدوّر (أيام)</label><input type="number" step="0.5" id="dCD" value="${esc(emp.carryDays)}"></div>
      <div class="field"><label for="dCM">رصيد مغادرات مدوّر (س:د)</label><input type="text" dir="ltr" id="dCM" value="${esc(fmtHM(emp.carryMin).replace('سالب ', '-'))}"></div>
    </div>
    ${carryFromHTML('dFromM', 'dFromY', emp.carryFrom)}`;
  openDialog(() => {
    const res = readEmpForm({ name: $('#dName'), hireDate: $('#dHire'), carryDays: $('#dCD'), carryMin: $('#dCM'), fromM: $('#dFromM'), fromY: $('#dFromY') }, $('#editError'), emp.id);
    if (!res) return false;
    const snap = clone(S());
    if (isNew) store.update((s) => s.employees.push({ id: uid(), ...res }));
    else store.update((s) => Object.assign(s.employees.find((x) => x.id === emp.id), res));
    toast(isNew ? `تمت إضافة ${res.name}` : 'تم حفظ التعديل', snap);
    return true;
  });
}

function openMoveDialog(mv) {
  $('#editTitle').textContent = 'تعديل الحركة';
  $('#editFields').innerHTML = `
    <div class="field"><label for="dEmp">الموظف</label><select id="dEmp"></select></div>
    <div class="row2">
      <div class="field"><label for="dDate">التاريخ</label><input type="date" id="dDate" value="${esc(mv.date)}"></div>
      <div class="field"><label for="dType">نوع الحركة</label>
        <select id="dType"><option ${mv.type === LEAVE ? 'selected' : ''}>${LEAVE}</option><option ${mv.type === EXIT ? 'selected' : ''}>${EXIT}</option></select></div>
    </div>
    <div class="field" id="dDaysF"><label for="dDays">عدد أيام الإجازة</label><input type="number" step="0.5" min="0" id="dDays" value="${esc(mv.days)}"></div>
    <div class="field" id="dDurF"><label for="dDur">مدة المغادرة (س:د)</label><input type="text" dir="ltr" id="dDur" value="${mv.minutes === '' ? '' : esc(fmtHM(mv.minutes))}"></div>
    <div class="field"><label for="dNotes">ملاحظات</label><input type="text" id="dNotes" value="${esc(mv.notes)}"></div>`;
  fillEmpSelect($('#dEmp'), mv.empId);
  const sync = () => { const t = $('#dType').value; $('#dDaysF').hidden = t !== LEAVE; $('#dDurF').hidden = t !== EXIT; };
  $('#dType').onchange = sync; sync();
  openDialog(() => {
    const err = $('#editError'); err.textContent = '';
    const type = $('#dType').value;
    const empId = $('#dEmp').value;
    const date = $('#dDate').value;
    if (!empId) { err.textContent = 'اختر الموظف'; return false; }
    if (!date) { err.textContent = 'أدخل التاريخ'; return false; }
    let d = '', m = '';
    if (type === LEAVE) { d = Number($('#dDays').value); if (!(d > 0)) { err.textContent = 'أدخل عدد الأيام'; return false; } }
    else { m = parseHM($('#dDur').value); if (!Number.isFinite(m) || m <= 0) { err.textContent = 'اكتب المدة بصيغة 1:30'; return false; } }
    const snap = clone(S());
    store.update((s) => Object.assign(s.moves.find((x) => x.id === mv.id), { empId, date, type, days: d, minutes: m, notes: $('#dNotes').value.trim() }));
    toast('تم حفظ التعديل', snap);
    return true;
  });
}

let dialogSave = null;
function openDialog(onSave) {
  dialogSave = onSave;
  $('#editError').textContent = '';
  $('#editDialog').showModal();
  setTimeout(() => { const f = $('#editFields input, #editFields select'); if (f) f.focus(); }, 30);
}
function bindDialog() {
  $('#editForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (dialogSave && dialogSave()) $('#editDialog').close();
  });
  $('#editCancel').onclick = () => $('#editDialog').close();
}

function deleteEmployee(id) {
  const emp = S().employees.find((e) => e.id === id);
  const n = S().moves.filter((m) => m.empId === id).length;
  if (!confirm(`حذف ${emp.name}${n ? ` مع ${n} حركة مسجلة له` : ''}؟`)) return;
  const snap = clone(S());
  store.update((s) => { s.employees = s.employees.filter((e) => e.id !== id); s.moves = s.moves.filter((m) => m.empId !== id); });
  toast(`تم حذف ${emp.name}`, snap);
}
function deleteMove(id) {
  const snap = clone(S());
  store.update((s) => { s.moves = s.moves.filter((m) => m.id !== id); });
  toast('تم حذف الحركة', snap);
}

// ============================================================
//  صفحة البيانات
// ============================================================
const PANELS = { dashboard: panelDashboard, employees: panelEmployees, moves: panelMoves, statement: panelStatement, settings: panelSettings };

function renderData() {
  const r = route();
  const tab = PANELS[r.tab] ? r.tab : 'dashboard';
  $$('.tabs a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.tab === tab)));
  const panel = $('#panel');
  // نحافظ على الفلاتر والتركيز عند إعادة الرسم
  const active = document.activeElement && panel.contains(document.activeElement) ? document.activeElement.id : null;
  PANELS[tab](panel, r.arg);
  if (active && $('#' + active)) { const el = $('#' + active); el.focus(); if (el.setSelectionRange && el.type === 'search') el.setSelectionRange(el.value.length, el.value.length); }
}

// ---------- لوحة التحكم ----------
// ---------- طباعة / PDF و Excel من كل صفحة ----------
const exportBar = (extra = '') => `
  <div class="export-bar">
    ${extra}
    <button class="btn btn--ghost btn--sm" data-x="print" type="button">${ICON.print} طباعة / PDF</button>
    <button class="btn btn--ghost btn--sm" data-x="xlsx" type="button">${ICON.xlsx} Excel</button>
  </div>`;

function bindExport(el, title, kind, opts) {
  const pb = $('[data-x="print"]', el); if (pb) pb.onclick = () => printView(title);
  const xb = $('[data-x="xlsx"]', el); if (xb) xb.onclick = () => exportExcel(kind, opts);
}

async function exportExcel(kind, opts) {
  try {
    const { exportView } = await import('./excel.js');
    await exportView(S(), kind, opts);
    toast('تم تجهيز ملف Excel');
  } catch (err) { toast(err.message || 'تعذّر التصدير'); }
}

function fillPrintHead(box, title) {
  const p = period();
  box.innerHTML = `
    <img src="${$('.brand__logo').getAttribute('src')}" alt="خرابيش">
    <div class="print-head__t"><b>${esc(title)}</b>
      <span>${p.curM ? `شهر الاحتساب: ${MONTHS[p.curM - 1]} ${p.YR} · الأرصدة حتى ${fmtDate(p.curEnd)}` : `سنة ${p.YR}`}</span></div>
    <div class="print-head__d">تاريخ الطباعة<br><b>${fmtDate(todayStr())}</b></div>`;
}

// المتصفح بيفتح نافذة الطباعة — منها "حفظ كـ PDF"
function printView(title, mode) {
  const oldTitle = document.title;
  document.title = `${title} - ${todayStr()}`;     // اسم ملف الـ PDF
  if (mode !== 'all') fillPrintHead($('#printHead'), title);
  const done = () => {
    document.title = oldTitle;
    document.body.classList.remove('printing-all');
    $('#printAll').innerHTML = '';
  };
  window.addEventListener('afterprint', done, { once: true });
  setTimeout(() => window.print(), 50);
}

function printAllStatements() {
  const p = period();
  const rows = sortedEmps().map((e) => employeeRow(e, S().moves, S().settings, p));
  if (!rows.length) return toast('لا يوجد موظفين');
  const box = $('#printAll');
  box.innerHTML = rows.map((r) => `<section class="print-page"><div class="print-head"></div>${statementHTML(r, p)}</section>`).join('');
  $$('.print-head', box).forEach((h, i) => fillPrintHead(h, `كشف رصيد الموظف: ${rows[i].emp.name}`));
  document.body.classList.add('printing-all');
  printView('كشوفات كل الموظفين', 'all');
}

// ---------- لوحة التحكم ----------
function panelDashboard(el) {
  const p = period();
  const d = dashboard(S(), p);
  const order = { neg: 0, low: 1, ok: 2 };
  const rows = [...d.rows].sort((a, b) => order[a.level] - order[b.level] || a.emp.name.localeCompare(b.emp.name, 'ar'));
  const kpi = (k, v, alert) => `<div class="kpi ${alert ? 'alert' : ''}"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  el.innerHTML = `
    <div class="toolbar">
      <div class="section-title" style="margin:0"><h2>لوحة التحكم</h2><p>ملخص الإجازات والمغادرات — ${p.curM ? `${MONTHS[p.curM - 1]} ${p.YR}` : '—'}</p></div>
      <span class="grow"></span>${exportBar()}
    </div>
    <div class="kpis">
      ${kpi('عدد الموظفين', d.count)}
      ${kpi('إجازات الشهر الحالي (أيام)', fmtDays(d.monthD))}
      ${kpi('مغادرات الشهر الحالي (س:د)', fmtHM(d.monthM))}
      ${kpi('سالب رصيد الإجازات', d.negD, d.negD > 0)}
      ${kpi('سالب رصيد المغادرات', d.negM, d.negM > 0)}
      ${kpi('رصيد إجازات منخفض', d.lowD, d.lowD > 0)}
    </div>
    <div class="section-title"><h2 style="font-size:18px">التنبيهات وحالة الموظفين</h2></div>
    <div class="table-wrap"><table>
      <thead><tr><th>اسم الموظف</th><th>الفئة</th><th class="num">رصيد الإجازات (أيام)</th><th class="num">رصيد المغادرات (س:د)</th><th class="num">إجازات هذا الشهر</th><th class="num">مغادرات هذا الشهر</th><th>التنبيه</th></tr></thead>
      <tbody>${rows.length ? rows.map((r) => `
        <tr class="${r.level === 'neg' ? 'is-neg' : ''}">
          <td><button class="name-link" data-st="${r.emp.id}">${esc(r.emp.name)}</button></td>
          <td>${esc(r.category)}</td>
          <td class="num">${days(r.balD)}</td><td class="num">${hm(r.balM)}</td>
          <td class="num">${r.monthD === '' ? '' : fmtDays(r.monthD)}</td><td class="num">${r.monthM === '' ? '' : fmtHM(r.monthM)}</td>
          <td>${chip(r.status, r.level)}</td>
        </tr>`).join('') : '<tr><td colspan="7" class="empty">لا يوجد موظفين</td></tr>'}</tbody>
    </table></div>`;
  bindNameLinks(el);
  bindExport(el, 'لوحة التحكم - الإجازات والمغادرات', 'dashboard');
}

function bindNameLinks(el) {
  $$('[data-st]', el).forEach((b) => { b.onclick = () => { location.hash = `data/statement/${b.dataset.st}`; }; });
}

// ---------- الموظفين والأرصدة (الشيت الرئيسي) ----------
function panelEmployees(el) {
  const p = period();
  const rows = sortedEmps().map((e) => employeeRow(e, S().moves, S().settings, p));
  el.innerHTML = `
    <div class="toolbar">
      <div class="section-title" style="margin:0"><h2>الموظفين والأرصدة</h2><p>${rows.length} موظف · الأرصدة حتى ${fmtDate(p.curEnd)}</p></div>
      <span class="grow"></span>
      ${exportBar(`<button class="btn btn--ghost btn--sm" id="allSt" type="button">${ICON.print} كشوفات كل الموظفين</button>
        <button class="btn btn--ghost btn--sm" id="allStX" type="button">${ICON.xlsx} كشوفات الكل Excel</button>`)}
      <button class="btn btn--primary btn--sm" id="addEmp" type="button">+ موظف جديد</button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr>
        <th>#</th><th>اسم الموظف</th><th class="no-print"></th>
        <th class="num">رصيد الإجازات الحالي (أيام)</th><th class="num">رصيد المغادرات الحالي (س:د)</th><th>حالة الرصيد</th>
        <th>الفئة</th><th class="num">سنوات الخدمة</th><th>تاريخ التعيين</th>
        <th class="num">إجازات مأخوذة هذه السنة</th><th class="num">مغادرات مأخوذة هذه السنة</th>
        <th class="num">الرصيد المدوّر (أيام)</th><th class="num">الرصيد المدوّر (س:د)</th><th>المدوّر كما في بداية</th>
      </tr></thead>
      <tbody>${rows.length ? rows.map((r, i) => `
        <tr class="${r.level === 'neg' ? 'is-neg' : ''}">
          <td>${i + 1}</td>
          <td><button class="name-link" data-st="${r.emp.id}">${esc(r.emp.name)}</button></td>
          <td class="no-print"><div class="row-actions">
            <button class="icon-btn" data-edit="${r.emp.id}" title="تعديل الموظف والرصيد المدوّر" aria-label="تعديل ${esc(r.emp.name)}">${ICON.edit}</button>
            <button class="icon-btn" data-del="${r.emp.id}" title="حذف" aria-label="حذف ${esc(r.emp.name)}">${ICON.del}</button>
          </div></td>
          <td class="num"><b>${days(r.balD)}</b></td><td class="num"><b>${hm(r.balM)}</b></td>
          <td>${chip(r.status, r.level)}</td>
          <td>${esc(r.category)}</td><td class="num">${r.svcYears ?? '—'}</td><td>${fmtDate(r.emp.hireDate)}</td>
          <td class="num">${fmtDays(r.takenD)}</td><td class="num">${fmtHM(r.takenM)}</td>
          <td class="num">${days(Number(r.emp.carryDays) || 0)}</td><td class="num">${hm(Number(r.emp.carryMin) || 0)}</td>
          <td>${r.carry.label}</td>
        </tr>`).join('') : '<tr><td colspan="14" class="empty">لا يوجد موظفين — أضف أول موظف</td></tr>'}</tbody>
    </table></div>`;
  $('#addEmp').onclick = () => openEmpDialog(null);
  $('#allSt').onclick = printAllStatements;
  $('#allStX').onclick = () => exportExcel('statements');
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => openEmpDialog(S().employees.find((e) => e.id === b.dataset.edit)); });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => deleteEmployee(b.dataset.del); });
  bindNameLinks(el);
  bindExport(el, 'كشف أرصدة الموظفين', 'employees');
}

// ---------- سجل الحركات ----------
const moveFilter = { emp: '', type: '', month: '', q: '' };
function panelMoves(el) {
  const p = period();
  const f = moveFilter;
  let list = [...S().moves];
  if (f.emp) list = list.filter((m) => m.empId === f.emp);
  if (f.type) list = list.filter((m) => m.type === f.type);
  if (f.month) list = list.filter((m) => m.date && m.date.startsWith(`${p.YR}-${String(f.month).padStart(2, '0')}`));
  if (f.q) { const q = f.q.trim(); list = list.filter((m) => (m.notes || '').includes(q) || empName(m.empId).includes(q)); }
  list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const totD = list.filter((m) => m.type === LEAVE).reduce((t, m) => t + (Number(m.days) || 0), 0);
  const totM = list.filter((m) => m.type === EXIT).reduce((t, m) => t + (Number(m.minutes) || 0), 0);
  const filterNote = [f.emp && empName(f.emp), f.type, f.month && MONTHS[f.month - 1], f.q && `"${f.q}"`].filter(Boolean).join(' · ');

  el.innerHTML = `
    <div class="toolbar">
      <div class="section-title" style="margin:0"><h2>سجل الحركات</h2><p>${list.length} حركة${list.length !== S().moves.length ? ` من أصل ${S().moves.length}` : ''}${filterNote ? ` · ${esc(filterNote)}` : ''}</p></div>
      <span class="grow"></span>${exportBar()}
    </div>
    <div class="toolbar no-print">
      <select id="fEmp" aria-label="فلترة حسب الموظف"><option value="">كل الموظفين</option>${sortedEmps().map((e) => `<option value="${e.id}" ${f.emp === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
      <select id="fType" aria-label="نوع الحركة"><option value="">كل الأنواع</option><option ${f.type === LEAVE ? 'selected' : ''}>${LEAVE}</option><option ${f.type === EXIT ? 'selected' : ''}>${EXIT}</option></select>
      <select id="fMonth" aria-label="الشهر"><option value="">كل أشهر ${p.YR}</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${String(f.month) === String(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <input type="search" id="fQ" placeholder="بحث بالاسم أو الملاحظات" value="${esc(f.q)}">
      <span class="grow"></span>
      <a class="btn btn--primary btn--sm" href="#entry">+ حركة جديدة</a>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>التاريخ</th><th>اسم الموظف</th><th>نوع الحركة</th><th class="num">عدد أيام الإجازة</th><th class="num">مدة المغادرة (س:د)</th><th>ملاحظات</th><th>تحقق</th><th class="no-print"></th></tr></thead>
      <tbody>${list.length ? list.map((m) => {
        const v = validateMove(m, S().employees, S().settings);
        return `<tr>
          <td>${fmtDate(m.date)}</td><td>${esc(empName(m.empId))}</td>
          <td><span class="chip ${m.type === LEAVE ? 'chip--low' : 'chip--ok'}">${m.type}</span></td>
          <td class="num">${m.type === LEAVE ? fmtDays(m.days) : ''}</td><td class="num">${m.type === EXIT ? fmtHM(m.minutes) : ''}</td>
          <td style="white-space:normal;min-width:140px">${esc(m.notes)}</td>
          <td>${v === '✓' ? '<span class="chip chip--ok">✓</span>' : chip(v, 'neg')}</td>
          <td class="no-print"><div class="row-actions">
            <button class="icon-btn" data-edit="${m.id}" title="تعديل" aria-label="تعديل الحركة">${ICON.edit}</button>
            <button class="icon-btn" data-del="${m.id}" title="حذف" aria-label="حذف الحركة">${ICON.del}</button>
          </div></td>
        </tr>`;
      }).join('') : '<tr><td colspan="8" class="empty">لا يوجد حركات مطابقة</td></tr>'}</tbody>
      ${list.length ? `<tfoot><tr><td colspan="3">المجموع</td><td class="num">${fmtDays(totD)}</td><td class="num">${fmtHM(totM)}</td><td colspan="2"></td><td class="no-print"></td></tr></tfoot>` : ''}
    </table></div>`;
  $('#fEmp').onchange = (e) => { f.emp = e.target.value; render(); };
  $('#fType').onchange = (e) => { f.type = e.target.value; render(); };
  $('#fMonth').onchange = (e) => { f.month = e.target.value; render(); };
  $('#fQ').oninput = (e) => { f.q = e.target.value; render(); };
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => openMoveDialog(S().moves.find((m) => m.id === b.dataset.edit)); });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => deleteMove(b.dataset.del); });
  bindExport(el, `سجل الحركات${filterNote ? ' - ' + filterNote : ''}`, 'moves', { list });
}

// ---------- كشف موظف ----------
function statementHTML(r, p) {
  const emp = r.emp;
  const st = r.statement;
  const dash = '<span class="pending">—</span>';
  return `
    <div class="section-title"><h2>كشف رصيد الموظف: ${esc(emp.name)}</h2><p>سنة ${p.YR}</p></div>
    <div class="st-head">
      <div class="facts">
        <div><div class="k">تاريخ التعيين</div><div class="v">${fmtDate(emp.hireDate)}</div></div>
        <div><div class="k">سنوات الخدمة (اليوم)</div><div class="v">${r.svcYears ?? '—'}</div></div>
        <div><div class="k">الفئة</div><div class="v">${esc(r.category)}</div></div>
        <div><div class="k">الرصيد المدوّر كما في بداية</div><div class="v">${r.carry.label}</div></div>
        <div><div class="k">رصيد إجازات مدوّر (أيام)</div><div class="v" dir="ltr" style="text-align:right">${fmtDays(Number(emp.carryDays) || 0)}</div></div>
        <div><div class="k">رصيد مغادرات مدوّر (س:د)</div><div class="v" dir="ltr" style="text-align:right">${fmtHM(Number(emp.carryMin) || 0)}</div></div>
        ${r.carry.y < p.YR ? `<div class="wide"><div class="k">رصيد بداية ${p.YR} (محسوب من ${r.carry.label})</div><div class="v">${fmtDays(st.yearOpenD)} يوم · ${fmtHM(st.yearOpenM)}</div></div>` : ''}
      </div>
      <div class="balance">
        <div class="kpi"><div class="k">رصيد الإجازات الحالي (أيام)</div><div class="v ${r.balD < 0 ? 'neg-v' : ''}">${fmtDays(r.balD)}</div></div>
        <div class="kpi"><div class="k">رصيد المغادرات الحالي (س:د)</div><div class="v ${r.balM < 0 ? 'neg-v' : ''}">${fmtHM(r.balM)}</div></div>
        <div class="balance-status">الحالة ${chip(r.status, r.level)} <span>حتى نهاية ${fmtDate(p.curEnd)}</span></div>
      </div>
    </div>
    <div class="table-wrap"><table>
      <thead>
        <tr class="group-head"><th colspan="3"></th><th colspan="4">رصيد الإجازات (أيام)</th><th colspan="4">رصيد المغادرات (ساعات:دقائق)</th><th></th></tr>
        <tr><th>الشهر</th><th>بداية الشهر</th><th>نهاية الشهر</th>
          <th class="num">رصيد أول الشهر</th><th class="num">المكتسب</th><th class="num">المأخوذة</th><th class="num">نهاية الشهر</th>
          <th class="num">رصيد أول الشهر</th><th class="num">المكتسب</th><th class="num">المأخوذة</th><th class="num">نهاية الشهر</th><th>حالة الرصيد</th></tr>
      </thead>
      <tbody>${st.rows.map((x) => x.pending ? `
        <tr class="is-pending ${x.current ? 'is-current' : ''}">
          <td>${x.name}${x.current ? ' <small>(الحالي)</small>' : ''}</td><td>${fmtDate(x.start)}</td><td>${fmtDate(x.end)}</td>
          <td class="num">${dash}</td><td class="num">${dash}</td><td class="num">${dash}</td><td class="num">${dash}</td>
          <td class="num">${dash}</td><td class="num">${dash}</td><td class="num">${dash}</td><td class="num">${dash}</td>
          <td><small>قبل بداية الرصيد المدوّر</small></td>
        </tr>` : `
        <tr class="${x.current ? 'is-current' : ''} ${x.future ? 'is-future' : ''} ${x.status.startsWith('⚠') ? 'is-neg' : ''}">
          <td>${x.name}${x.current ? ' <small>(الحالي)</small>' : ''}</td><td>${fmtDate(x.start)}</td><td>${fmtDate(x.end)}</td>
          <td class="num">${days(x.openD)}</td><td class="num">${fmtDays(x.earnD)}</td><td class="num">${fmtDays(x.takenD)}</td><td class="num"><b>${days(x.closeD)}</b></td>
          <td class="num">${hm(x.openM)}</td><td class="num">${fmtHM(x.earnM)}</td><td class="num">${fmtHM(x.takenM)}</td><td class="num"><b>${hm(x.closeM)}</b></td>
          <td>${chip(x.status)}</td>
        </tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3">المجموع</td><td></td><td class="num">${fmtDays(st.totals.earnD)}</td><td class="num">${fmtDays(st.totals.takenD)}</td><td></td>
        <td></td><td class="num">${fmtHM(st.totals.earnM)}</td><td class="num">${fmtHM(st.totals.takenM)}</td><td></td><td></td></tr></tfoot>
    </table></div>`;
}

function panelStatement(el, arg) {
  const emps = sortedEmps();
  const p = period();
  const emp = emps.find((e) => e.id === arg) || emps[0];
  if (!emp) { el.innerHTML = '<p class="empty">لا يوجد موظفين بعد.</p>'; return; }
  const r = employeeRow(emp, S().moves, S().settings, p);
  el.innerHTML = `
    <div class="toolbar">
      <select id="stEmp" aria-label="اختر الموظف">${emps.map((e) => `<option value="${e.id}" ${e.id === emp.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
      <span class="grow"></span>
      <button class="btn btn--ghost btn--sm" id="stEdit" type="button">${ICON.edit} تعديل الموظف والرصيد المدوّر</button>
      ${exportBar()}
    </div>
    ${statementHTML(r, p)}`;
  $('#stEmp').onchange = (e) => { location.hash = `data/statement/${e.target.value}`; };
  $('#stEdit').onclick = () => openEmpDialog(emp);
  bindExport(el, `كشف رصيد الموظف ${emp.name}`, 'statement', { empId: emp.id });
}

// ---------- الإعدادات ----------
function panelSettings(el) {
  const s = S().settings;
  const p = period();
  const row = (id, label, hint, input) => `<div class="setting-row"><label for="${id}">${label}${hint ? `<span class="hint">${hint}</span>` : ''}</label>${input}</div>`;
  el.innerHTML = `
    <div class="settings-grid">
      <section class="card">
        <h2 class="tab">الإعدادات</h2>
        ${row('sYear', 'سنة الاحتساب', 'الرصيد المدوّر من السنة اللي قبلها', `<input type="number" id="sYear" value="${s.year}" min="2000" max="2100">`)}
        ${row('sMonth', 'شهر الاحتساب', 'تلقائي = الشهر الحالي. اختر شهر لتشوف الأرصدة حتى نهايته', `<select id="sMonth"><option value="">تلقائي</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${String(s.monthOverride) === String(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}</select>`)}
        ${row('', 'شهر الاحتساب المعتمد', 'محسوب تلقائياً', `<output>${p.curM ? `${p.curM} / ${p.YR}` : '0'}</output>`)}
        ${row('', 'نهاية شهر الاحتساب', 'محسوب تلقائياً', `<output>${fmtDate(p.curEnd)}</output>`)}
        ${row('sThresh', 'عدد سنوات الخدمة للفئة الأعلى', '', `<input type="number" id="sThresh" value="${s.thresh}" min="0">`)}
        ${row('sAccD', 'الإجازات المكتسبة شهرياً (أيام)', 'لكل الموظفين', `<input type="number" step="0.25" id="sAccD" value="${s.accDays}" min="0">`)}
        ${row('sLow', `المغادرات المكتسبة شهرياً — أقل من ${s.thresh} سنوات`, 'ساعات:دقائق', `<input type="text" dir="ltr" id="sLow" value="${fmtHM(s.accLowMin)}">`)}
        ${row('sHigh', `المغادرات المكتسبة شهرياً — ${s.thresh} سنوات فأكثر`, 'ساعات:دقائق', `<input type="text" dir="ltr" id="sHigh" value="${fmtHM(s.accHighMin)}">`)}
        ${row('sLowDays', 'تنبيه رصيد منخفض', 'إذا رصيد الإجازات أقل من أو يساوي (أيام)', `<input type="number" step="0.5" id="sLowDays" value="${s.lowDays}">`)}
      </section>

      <div class="side">
        <section class="card">
          <h2 class="tab">البيانات</h2>
          <div class="data-actions">
            <button class="btn btn--primary" id="aExport" type="button">⬇ تصدير ملف Excel (كل الشيتات)</button>
            <button class="btn btn--ghost" id="aImport" type="button">⬆ استيراد من ملف الإكسيل</button>
            <button class="btn btn--ghost" id="aBackup" type="button">حفظ نسخة احتياطية (JSON)</button>
            <button class="btn btn--ghost" id="aRestore" type="button">استرجاع نسخة احتياطية</button>
            <button class="btn btn--ghost btn--danger" id="aClear" type="button">مسح كل البيانات والبدء من جديد</button>
          </div>
        </section>
        ${OFFLINE ? offlineSaveCard() : `<section class="card">
          <h2 class="subhead" style="margin-bottom:12px">مكان الحفظ</h2>
          <p style="margin:0 0 12px;font-size:14px;color:var(--ink-2)">${store.mode === 'cloud'
            ? 'البيانات محفوظة على السحابة (Netlify) — أي جهاز بيفتح الرابط بيشوف نفس البيانات.'
            : store.mode === 'locked'
              ? 'السحابة محمية بمفتاح. أدخل المفتاح لتفتح البيانات.'
              : 'البيانات محفوظة على هذا المتصفح فقط. لتصير مشتركة بين الأجهزة انشر الموقع مع الـ Function (شوف README).'}</p>
          <div class="field"><label for="aKey">مفتاح الوصول (إذا مفعّل)</label>
            <div style="display:flex;gap:8px"><input type="text" id="aKey" dir="ltr" value="${esc(getAccessKey())}" autocomplete="off"><button class="btn btn--ghost btn--sm" id="aKeySave" type="button">حفظ</button></div></div>
        </section>`}
        <section class="card">
          <h2 class="subhead" style="margin-bottom:12px">طريقة الاحتساب</h2>
          <ol class="help">
            <li>كل شهر بينضاف للموظف ${s.accDays} يوم إجازة، و${fmtHM(s.accLowMin)} مغادرات إذا خدمته أقل من ${s.thresh} سنوات، و${fmtHM(s.accHighMin)} إذا ${s.thresh} سنوات فأكثر.</li>
            <li>الفئة بتتغير لحالها بالشهر اللي بكمل فيه الموظف ${s.thresh} سنوات.</li>
            <li>الإجازات (أيام) والمغادرات (ساعات) منفصلة تماماً، والساعات ما بتتحول لأيام.</li>
            <li>إذا الرصيد نزل تحت الصفر بينكتب (سالب) وبيظهر بالتنبيهات.</li>
            <li>الرصيد المدوّر لكل موظف إله تاريخ بداية (شهر وسنة) بتحدده من تعديل الموظف، والحساب بيبلش منه. الحركات قبله ما بتنحسب.</li>
            <li>بداية سنة جديدة: غيّر سنة الاحتساب بس — الرصيد بيكمل حسابه لحاله من تاريخ بداية المدوّر.</li>
          </ol>
        </section>
      </div>
    </div>`;

  const save = (key, val) => store.update((st) => { st.settings[key] = val; });
  const num = (id, key, min = -Infinity) => {
    $('#' + id).onchange = (e) => {
      const v = Number(e.target.value);
      if (e.target.value === '' || !Number.isFinite(v) || v < min) { e.target.setAttribute('aria-invalid', 'true'); return; }
      save(key, v); toast('تم حفظ الإعداد');
    };
  };
  num('sYear', 'year', 2000); num('sThresh', 'thresh', 0); num('sAccD', 'accDays', 0); num('sLowDays', 'lowDays');
  $('#sMonth').onchange = (e) => { save('monthOverride', e.target.value ? Number(e.target.value) : ''); toast('تم حفظ الإعداد'); };
  const hmSet = (id, key) => {
    $('#' + id).onchange = (e) => {
      const v = parseHM(e.target.value);
      if (!Number.isFinite(v) || v < 0) { e.target.setAttribute('aria-invalid', 'true'); return; }
      save(key, v); toast('تم حفظ الإعداد');
    };
  };
  hmSet('sLow', 'accLowMin'); hmSet('sHigh', 'accHighMin');

  $('#aExport').onclick = async () => {
    try { const { exportWorkbook } = await import('./excel.js'); await exportWorkbook(S()); toast('تم تصدير الملف'); }
    catch (err) { toast(err.message); }
  };
  $('#aImport').onclick = () => pickFile('.xlsx,.xls', async (file) => {
    try {
      const { importWorkbook } = await import('./excel.js');
      const data = await importWorkbook(file);
      if (!confirm(`سيتم استبدال البيانات الحالية بـ ${data.employees.length} موظف و ${data.moves.length} حركة من الملف. متابعة؟`)) return;
      const snap = clone(S());
      store.replace(data);
      toast('تم الاستيراد', snap);
    } catch (err) { toast(err.message || 'تعذّر قراءة الملف'); }
  });
  $('#aBackup').onclick = () => {
    const blob = new Blob([JSON.stringify(S(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#aRestore').onclick = () => pickFile('.json,application/json', async (file) => {
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.employees) || !Array.isArray(data.moves)) throw new Error();
      if (!confirm('استبدال البيانات الحالية بالنسخة الاحتياطية؟')) return;
      const snap = clone(S());
      store.replace(data);
      toast('تم الاسترجاع', snap);
    } catch { toast('الملف غير صالح'); }
  });
  $('#aClear').onclick = () => {
    if (!confirm('مسح كل الموظفين والحركات؟ (الإعدادات بتضل)')) return;
    const snap = clone(S());
    const fresh = emptyState(); fresh.settings = { ...S().settings };
    store.replace(fresh);
    toast('تم مسح البيانات', snap);
  };
  if (!OFFLINE) {
    $('#aKeySave').onclick = async () => { setAccessKey($('#aKey').value.trim()); toast('تم حفظ المفتاح — جارِ إعادة التحميل'); await store.init(); };
    return;
  }
  const act = (id, fn, msg) => { const b = $('#' + id); if (b) b.onclick = async () => { try { await fn(); if (msg) toast(msg); } catch (err) { if (err && err.name !== 'AbortError') toast(err.message || 'تعذّر تنفيذ العملية'); } }; };
  act('fCreate', () => store.createFile(), 'تم إنشاء ملف البيانات — الحفظ صار تلقائي');
  act('fOpen', () => { if (!confirm('فتح ملف بيانات موجود؟ البيانات المعروضة حالياً رح تتبدّل بمحتوى الملف.')) throw Object.assign(new Error(), { name: 'AbortError' }); return store.openFile(); }, 'تم فتح ملف البيانات');
  act('fReconnect', () => store.reconnectFile(), '');
  act('fUnlink', () => store.unlinkFile(), 'تم فك الربط — البيانات محفوظة على المتصفح');
}

function offlineSaveCard() {
  const intro = '<h2 class="subhead" style="margin-bottom:12px">مكان الحفظ</h2>';
  const p = (t) => `<p style="margin:0 0 12px;font-size:14px;color:var(--ink-2)">${t}</p>`;
  if (!store.fileSupported) {
    return `<section class="card">${intro}${p('البيانات محفوظة داخل هذا المتصفح. احفظ «نسخة احتياطية» بشكل دوري، لأنه مسح بيانات المتصفح بيمسحها. (ربط ملف بيانات تلقائي متاح على Chrome و Edge.)')}</section>`;
  }
  if (store.file && store.fileState === 'ok') {
    return `<section class="card">${intro}${p(`كل تعديل بينحفظ تلقائياً بالملف <b dir="auto">${esc(store.file.name)}</b> على جهازك. تقدر تحطه بمجلد OneDrive أو Google Drive أو Dropbox عشان تفتحه من أكثر من جهاز (مش بنفس الوقت).`)}
      <div class="data-actions"><button class="btn btn--ghost" id="fOpen" type="button">فتح ملف بيانات آخر</button><button class="btn btn--ghost btn--danger" id="fUnlink" type="button">فك ربط الملف</button></div></section>`;
  }
  if (store.file) {
    return `<section class="card">${intro}${p(`ملف البيانات <b dir="auto">${esc(store.file.name)}</b> مربوط، بس المتصفح بده إذن كل ما تفتح البرنامج من جديد.`)}
      <div class="data-actions"><button class="btn btn--primary" id="fReconnect" type="button">السماح وفتح ملف البيانات</button><button class="btn btn--ghost btn--danger" id="fUnlink" type="button">فك ربط الملف</button></div></section>`;
  }
  return `<section class="card">${intro}${p('البيانات حالياً محفوظة داخل المتصفح. للأمان اربطها بملف على جهازك وكل تعديل بينحفظ فيه تلقائياً.')}
    <div class="data-actions"><button class="btn btn--primary" id="fCreate" type="button">إنشاء ملف بيانات على الجهاز</button><button class="btn btn--ghost" id="fOpen" type="button">فتح ملف بيانات موجود</button></div></section>`;
}

function pickFile(accept, cb) {
  const inp = $('#fileInput');
  inp.accept = accept; inp.value = '';
  inp.onchange = () => { if (inp.files[0]) cb(inp.files[0]); };
  inp.click();
}

// ============================================================
function render() {
  if (!S()) return;
  const r = route();
  $('#view-entry').hidden = r.view !== 'entry';
  $('#view-data').hidden = r.view !== 'data';
  renderHeader();
  if (r.view === 'entry') renderEntry(); else renderData();
}

bindEntry();
bindDialog();
store.subscribe((full) => (full ? render() : renderSync()));
store.init();
