// ============================================================
//  نظام الموارد البشرية — خرابيش · الواجهة
// ============================================================
import {
  LEAVE, EXIT, SICK, CONV, H2D, D2H, MONTHS, MONTHS_EN, monthLabel, moveLabel, moveEffect,
  employeeRow, fmtHM, fmtDays, parseHM, todayStr, nowStamp, datedifY,
} from './calc.js';
import { api, session, AuthError, cachedData, cacheData, apiUrl, setApiUrl } from './api.js';

// ---------------- أدوات ----------------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const num = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v) || 0);
const money = (v) => num(v).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const thisMonth = () => todayStr().slice(0, 7);
const ymLabel = (k) => { const [y, m] = k.split('-').map(Number); return monthLabel(y, m); };
const PENDING = 'قيد الانتظار', APPROVED = 'موافق عليه', REJECTED = 'مرفوض';

const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  home: I('<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  leave: I('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>'),
  people: I('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>'),
  money: I('<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M6 10v.01M18 15v.01"/>'),
  key: I('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/>'),
  log: I('<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  gear: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  more: I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  edit: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  del: I('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
  check: I('<path d="M20 6 9 17l-5-5"/>'),
  x: I('<path d="M18 6 6 18M6 6l12 12"/>'),
  clip: I('<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  print: I('<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
  download: I('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>'),
  swap: I('<path d="M16 3h5v5"/><path d="M21 3 14 10"/><path d="M8 21H3v-5"/><path d="m3 21 7-7"/>'),
  doc: I('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  out: I('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>'),
};

// داخل Google Apps Script (نسخة احتياطية بدون تثبيت) الشعار بيجي مضمّن
const LOGO = window.HR_LOGO || 'assets/logo-horizontal.svg';
const IN_GAS = !!(window.google && window.google.script);

// ---------------- الحالة ----------------
let data = null;          // كل البيانات من الخادم
let version = '';
let lastSync = null;
let online = navigator.onLine;
const ui = {
  att: { view: 'day', date: todayStr(), month: thisMonth(), emp: '' },
  lv: { status: '', emp: '', type: '', month: '' },
  pay: { month: thisMonth() },
  emp: { q: '' },
  log: { q: '' },
};

const me = () => (data && data.me) || session.user || {};
const role = () => me().role;
const isHR = () => role() === 'admin' || role() === 'hr';
const isAcc = () => role() === 'accounting';
const isStaff = () => isHR() || isAcc();
const settings = () => {
  const o = {};
  ((data && data.settings) || []).forEach((s) => { o[s.key] = s.value; });
  return {
    company: o.companyName || 'خرابيش',
    thresh: num(o.thresh ?? 5), accDays: num(o.accDays ?? 1), accLowMin: num(o.accLowMin ?? 80), accHighMin: num(o.accHighMin ?? 360),
    hoursPerDay: num(o.hoursPerDay || 480), sickDays: num(o.sickDays ?? 14), lowDays: num(o.lowDays ?? 2),
    workStart: o.workStart || '08:00', workEnd: o.workEnd || '16:00', appUrl: o.appUrl || '',
  };
};
const employees = () => (data ? data.employees : []);
const empById = (id) => employees().find((e) => e.id === id);
const empName = (id) => (empById(id) || (data.directory || []).find((e) => e.id === id) || {}).name || '—';
const activeEmps = () => employees().filter((e) => e.active !== 'لا').sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
const myEmp = () => (me().empId ? empById(me().empId) : null);

// ---------------- الأرصدة (نفس معادلات نظام الإجازات) ----------------
const calcEmp = (e) => ({ id: e.id, name: e.name, hireDate: e.hireDate, carryDays: num(e.carryDays), carryMin: num(e.carryMin), carryDate: e.carryDate || '' });
const approvedMoves = () => (data ? data.leaves : []).filter((l) => l.status === APPROVED).map((l) => ({
  id: l.id, empId: l.empId, date: l.date, type: l.type, dir: l.dir,
  days: l.days === '' ? '' : num(l.days), minutes: l.minutes === '' ? '' : num(l.minutes), notes: l.notes, createdAt: l.createdAt,
}));
const balance = (e) => employeeRow(calcEmp(e), approvedMoves(), settings(), todayStr());

// ---------------- عناصر مشتركة ----------------
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 3800);
}
const chip = (txt, kind = 'ok') => `<span class="chip chip--${kind}">${esc(txt)}</span>`;
const statusChip = (s) => chip(s, s === APPROVED ? 'green' : s === REJECTED ? 'neg' : 'low');
const payChip = (s) => chip(s || 'مسودة', s === 'مدفوع' ? 'green' : s === 'معتمد' ? 'dark' : 'ok');
const stampFmt = (t) => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/); return m ? `<span dir="ltr">${m[3]}/${m[2]}/${m[1]} · ${m[4]}</span>` : esc(t); };
const audit = (r) => `<div class="audit"><b>${esc(r.updatedBy || r.createdBy || '')}</b>${stampFmt(r.updatedAt || r.createdAt)}</div>`;
const daysC = (v) => `<span class="${v < 0 ? 'neg' : ''}">${fmtDays(v)}</span>`;
const hmC = (v) => `<span class="${v < 0 ? 'neg' : ''}">${fmtHM(v)}</span>`;
const amountOf = (l) => {
  if (l.type === EXIT) return fmtHM(num(l.minutes));
  if (l.type === CONV) return `${fmtDays(num(l.days))} يوم ⇄ ${fmtHM(num(l.minutes))}`;
  return `${fmtDays(num(l.days))} ${num(l.days) === 1 ? 'يوم' : 'أيام'}`;
};
const typeChip = (l) => chip(moveLabel(l), { [LEAVE]: 'low', [SICK]: 'neg', [EXIT]: 'ok', [CONV]: 'dark' }[l.type] || 'ok');

function openDlg(html, { wide = false } = {}) {
  const d = $('#dlg');
  d.classList.toggle('wide', wide);
  $('#dlgBody').innerHTML = html;
  if (!d.open) d.showModal();
  return $('#dlgBody');
}
function closeDlg() { const d = $('#dlg'); if (d.open) d.close(); }

function pickFile(accept) {
  return new Promise((res) => {
    const inp = $('#fileInput');
    inp.accept = accept; inp.value = '';
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
}
const readAsDataURL = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
async function fileToUpload(file) {
  if (/^image\//.test(file.type)) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return { name: file.name.replace(/\.[^.]+$/, '') + '.jpg', data: c.toDataURL('image/jpeg', 0.82) };
    } finally { URL.revokeObjectURL(url); }
  }
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (file.size > 4.5 * 1024 * 1024) throw new Error('ملف الـ PDF أكبر من 4.5MB');
    const d = await readAsDataURL(file);
    return { name: file.name, data: d.replace(/^data:[^;]*;/, 'data:application/pdf;') };
  }
  throw new Error('المرفق لازم يكون صورة أو PDF');
}
function dataURLtoBlob(u) {
  const [h, b] = u.split(',');
  const type = (h.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(b); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type });
}
async function viewFile(fileId) {
  const body = openDlg(`<h2 class="tab">المرفق</h2><p class="empty">جارِ التحميل…</p>`, { wide: true });
  try {
    const f = await api('file', { fileId });
    const url = URL.createObjectURL(dataURLtoBlob(f.data));
    body.innerHTML = `<h2 class="tab">${esc(f.name)}</h2>
      <div class="dlg__actions" style="margin-bottom:10px"><a class="btn btn--sm" href="${url}" target="_blank" rel="noopener">فتح بنافذة جديدة</a>
      <a class="btn btn--sm" href="${url}" download="${esc(f.name)}">${ICON.download} تنزيل</a><span class="grow"></span><button class="btn btn--sm" data-close>إغلاق</button></div>
      <div class="view-body">${f.type === 'application/pdf' ? `<iframe src="${url}"></iframe>` : `<img src="${url}" alt="">`}</div>`;
    $('[data-close]', body).onclick = closeDlg;
  } catch (e) { body.innerHTML = `<h2 class="tab">المرفق</h2><p class="form-error">${esc(e.message)}</p><button class="btn" data-close>إغلاق</button>`; $('[data-close]', body).onclick = closeDlg; }
}

// نموذج عام داخل نافذة
function formDlg({ title, fields, submit = 'حفظ', onSave, onInput, wide = false, extra = '' }) {
  const f = (x) => {
    const v = x.value ?? '';
    const id = `f_${x.key}`;
    if (x.type === 'hidden') return '';
    if (x.type === 'html') return `<div class="field">${x.html}</div>`;
    let input;
    if (x.type === 'select') input = `<select id="${id}">${x.options.map((o) => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
    else if (x.type === 'seg') input = `<div class="seg">${x.options.map(([ov, ol]) => `<label><input type="radio" name="${id}" value="${esc(ov)}" ${String(ov) === String(v) ? 'checked' : ''}><span>${esc(ol)}</span></label>`).join('')}</div>`;
    else if (x.type === 'textarea') input = `<textarea id="${id}">${esc(v)}</textarea>`;
    else if (x.type === 'file') input = `<div class="attach" id="${id}"></div>`;
    else input = `<input type="${x.type || 'text'}" id="${id}" value="${esc(v)}" ${x.step ? `step="${x.step}"` : ''} ${x.dir ? `dir="${x.dir}"` : ''} ${x.placeholder ? `placeholder="${esc(x.placeholder)}"` : ''} ${x.inputmode ? `inputmode="${x.inputmode}"` : ''} autocomplete="off">`;
    return `<div class="field" data-key="${x.key}" ${x.hidden ? 'hidden' : ''}><label for="${id}">${esc(x.label)}${x.hint ? ` <small>${esc(x.hint)}</small>` : ''}</label>${input}${x.chips ? `<div class="chips" data-for="${id}">${x.chips.map((c) => `<button type="button" data-v="${esc(c[0])}">${esc(c[1])}</button>`).join('')}</div>` : ''}</div>`;
  };
  const body = openDlg(`<form class="form" novalidate><h2 class="tab">${esc(title)}</h2>${fields.map(f).join('')}${extra}
    <p class="form-error" data-err></p>
    <div class="dlg__actions"><button class="btn btn--primary" type="submit">${esc(submit)}</button><button class="btn" type="button" data-cancel>إلغاء</button></div></form>`, { wide });
  const form = $('form', body);
  const files = {};
  const get = () => {
    const o = {};
    fields.forEach((x) => {
      if (x.type === 'hidden') o[x.key] = x.value;
      else if (x.type === 'seg') o[x.key] = ($(`input[name="f_${x.key}"]:checked`, form) || {}).value;
      else if (x.type === 'file') o[x.key] = files[x.key];
      else if (x.type !== 'html') o[x.key] = $(`#f_${x.key}`, form).value.trim();
    });
    return o;
  };
  const show = (key, on) => { const el = $(`[data-key="${key}"]`, form); if (el) el.hidden = !on; };
  // المرفق
  fields.filter((x) => x.type === 'file').forEach((x) => {
    files[x.key] = x.value ? { existing: x.value } : null;
    const box = $(`#f_${x.key}`, form);
    const draw = () => {
      const cur = files[x.key];
      box.innerHTML = cur
        ? `<span>${ICON.clip.replace('<svg', '<svg width="16" height="16"')} ${esc(cur.file ? cur.file.name : cur.existing.name)}</span><span class="grow"></span>
           <button class="btn btn--sm" type="button" data-a="pick">تغيير</button><button class="btn btn--sm btn--danger" type="button" data-a="rm">إزالة</button>`
        : `<button class="btn btn--sm" type="button" data-a="pick">${ICON.clip} اختيار صورة أو PDF</button><small>بتقدر تصوّر التقرير بالموبايل</small>`;
      $$('[data-a]', box).forEach((b) => {
        b.onclick = async () => {
          if (b.dataset.a === 'rm') { files[x.key] = null; draw(); return; }
          const file = await pickFile('image/*,application/pdf,.pdf');
          if (file) { files[x.key] = { file }; draw(); }
        };
      });
    };
    draw();
  });
  $$('.chips', form).forEach((c) => c.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const inp = $('#' + c.dataset.for, form); inp.value = b.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  const upd = () => onInput && onInput(get(), { form, show });
  form.addEventListener('input', upd); form.addEventListener('change', upd); upd();
  $('[data-cancel]', form).onclick = closeDlg;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = $('[data-err]', form); err.textContent = '';
    const btn = $('button[type=submit]', form); btn.disabled = true; const old = btn.textContent; btn.textContent = 'جارِ الحفظ…';
    try {
      const ok = await onSave(get(), { form, show });
      if (ok !== false) closeDlg();
    } catch (x) {
      if (x instanceof AuthError) { closeDlg(); boot(); return; }
      err.textContent = x.message;
    } finally { btn.disabled = false; btn.textContent = old; }
  };
  setTimeout(() => { if (form.contains(document.activeElement)) return; const el = $('input:not([type=radio]):not([type=hidden]), select', form); if (el) el.focus(); }, 40);
  return form;
}

async function act(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); await refresh(true); return r; }
  catch (e) { if (e instanceof AuthError) { boot(); return null; } toast(e.message); return null; }
}

// ============================================================
//  المزامنة الحيّة: كل 10 ثواني + فوراً بعد أي حفظ
// ============================================================
let pollT = null;
let refreshing = false;
async function refresh(force = false) {
  if (refreshing || !session.token) return;
  refreshing = true;
  try {
    const res = await api('load', { since: force ? '' : version });
    online = true;
    lastSync = new Date();
    if (!res.same) {
      const first = !data;
      data = res; version = res.version;
      session.save(session.token, res.me);
      cacheData(res);
      if (first) renderShell(); else render();
      pulse();
    }
  } catch (e) {
    if (e instanceof AuthError) { refreshing = false; boot(); return; }
    online = false;
  } finally { refreshing = false; updateLive(); }
}
function startPolling() {
  clearInterval(pollT);
  pollT = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 10000);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
window.addEventListener('online', () => { online = true; refresh(); });
window.addEventListener('offline', () => { online = false; updateLive(); });
function updateLive() {
  const el = $('#live');
  if (!el) return;
  el.dataset.s = online ? 'on' : 'off';
  el.innerHTML = online
    ? `<span>مباشر · آخر تحديث ${lastSync ? lastSync.toLocaleTimeString('en-GB') : '—'}</span>`
    : '<span>غير متصل — بيتحدّث لما يرجع الإنترنت</span>';
  el.title = 'البيانات بتتحدّث تلقائياً كل 10 ثواني';
}
function pulse() { const el = $('#live'); if (el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); } }

// ============================================================
//  تثبيت التطبيق (PWA)
// ============================================================
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { installEvt = null; toast('تم تنزيل التطبيق على جهازك'); });
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function install() {
  if (IN_GAS) {
    const url = settings().appUrl;
    const b = openDlg(`<h2 class="tab">تنزيل التطبيق على جهازك</h2><p>نسخة التطبيق القابلة للتنزيل موجودة على هذا الرابط — افتحه وبعدين اضغط «تنزيل التطبيق على جهازك»:</p>
      ${url ? `<p><a class="btn btn--orange" href="${esc(url)}" target="_blank" rel="noopener">فتح التطبيق</a></p><p dir="ltr" style="font-size:13px;overflow-wrap:anywhere">${esc(url)}</p>` : '<p class="form-error">رابط التطبيق مش مضبوط بالإعدادات بعد.</p>'}
      <button class="btn" data-close>إغلاق</button>`);
    $('[data-close]', b).onclick = closeDlg;
    return;
  }
  if (installEvt) {
    installEvt.prompt();
    const r = await installEvt.userChoice.catch(() => ({}));
    if (r && r.outcome === 'accepted') installEvt = null;
    return;
  }
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const steps = ios
    ? ['افتح الرابط من متصفح <b>Safari</b>.', 'اضغط زر <b>المشاركة</b> (المربع اللي فيه سهم لفوق) تحت.', 'اختار <b>«إضافة إلى الشاشة الرئيسية»</b> (Add to Home Screen).', 'اضغط <b>«إضافة»</b> — بيطلع أيقونة HR خرابيش على شاشتك وبتفتح بملء الشاشة.']
    : android
      ? ['افتح الرابط من <b>Chrome</b>.', 'اضغط القائمة <b>⋮</b> فوق.', 'اختار <b>«تثبيت التطبيق»</b> أو «إضافة إلى الشاشة الرئيسية».', 'اضغط <b>«تثبيت»</b>.']
      : ['افتح الرابط من <b>Chrome</b> أو <b>Edge</b>.', 'اضغط أيقونة التثبيت <b>⊕</b> بآخر شريط العنوان، أو القائمة ← <b>«تثبيت نظام الموارد البشرية»</b>.', 'بيطلع على سطح المكتب وبيفتح بنافذة لحاله بدون شريط المتصفح.', 'على Safari بالماك: File ← <b>Add to Dock</b>.'];
  const b = openDlg(`<h2 class="tab">تنزيل التطبيق على جهازك</h2><ol style="padding-inline-start:1.3em;line-height:2">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p class="muted" style="color:var(--ink-2);font-size:14px">التطبيق بيتحدّث لحاله كل ما نزل تحديث جديد — ما في داعي تحذفه.</p><button class="btn btn--primary" data-close>تمام</button>`);
  $('[data-close]', b).onclick = closeDlg;
}

if ('serviceWorker' in navigator && location.protocol === 'https:' && !IN_GAS) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && navigator.serviceWorker.controller) { reloaded = true; location.reload(); } });
  });
}

// ============================================================
//  الهيكل: شريط علوي + تبويبات
// ============================================================
function pages() {
  const p = [['home', 'الرئيسية', ICON.home], ['attendance', 'الحضور', ICON.clock], ['leaves', 'الإجازات', ICON.leave]];
  if (isStaff()) p.push(['employees', 'الموظفين', ICON.people]);
  p.push(['payroll', isStaff() ? 'الرواتب' : 'راتبي', ICON.money]);
  if (isHR()) p.push(['users', 'المستخدمين', ICON.key], ['log', 'سجل التعديلات', ICON.log], ['settings', 'الإعدادات', ICON.gear]);
  return p;
}
const curPage = () => { const h = (location.hash || '#home').slice(1).split('/')[0]; return pages().some((p) => p[0] === h) || h === 'more' ? h : 'home'; };
const pendingCount = () => (isHR() && data ? data.leaves.filter((l) => l.status === PENDING).length : 0);

function renderShell() {
  const u = me();
  const showInstall = !isStandalone();
  $('#root').innerHTML = `
    <header class="topbar"><div class="topbar__in">
      <a class="brand" href="#home"><img src="${LOGO}" alt="خرابيش" onerror="this.hidden=true">
        <span class="brand__t"><b>نظام الموارد البشرية</b><span>${esc(settings().company)}</span></span></a>
      <div class="top-actions">
        <span class="live" id="live"></span>
        ${showInstall ? `<button class="btn btn--sm install-btn" id="installBtn" type="button">${ICON.download}<span class="lbl">تنزيل التطبيق على جهازك</span><span class="lbl-s">تنزيل التطبيق</span></button>` : ''}
        <button class="me-chip" id="meBtn" type="button"><span><b>${esc(u.name)}</b><small>${esc(u.dept || '')} · ${esc(u.roleName || '')}</small></span><span class="av">${esc(String(u.name || '?').trim().charAt(0))}</span></button>
      </div>
    </div></header>
    <nav class="nav" id="nav"><div class="nav__in"></div></nav>
    <main class="page" id="page"></main>
    <nav class="bnav" id="bnav"></nav>`;
  if (showInstall) $('#installBtn').onclick = install;
  $('#meBtn').onclick = accountDlg;
  render();
}

function renderNav() {
  const cur = curPage();
  const ps = pages();
  const badge = (id) => (id === 'leaves' && pendingCount() ? `<span class="badge">${pendingCount()}</span>` : '');
  $('#nav .nav__in').innerHTML = ps.map(([id, l, ic]) => `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ''}>${ic}${l}${badge(id)}</a>`).join('');
  const main = ps.length > 5 ? ps.slice(0, 4).concat([['more', 'المزيد', ICON.more]]) : ps;
  $('#bnav').innerHTML = main.map(([id, l, ic]) => `<a href="#${id}" ${cur === id || (id === 'more' && !main.some((m) => m[0] === cur)) ? 'aria-current="page"' : ''}>${ic}${badge(id)}<span>${l}</span></a>`).join('');
}

const PAGES = {};
function render() {
  if (!data || !$('#page')) return;
  renderNav();
  updateLive();
  const page = $('#page');
  const y = window.scrollY;
  const focus = document.activeElement && page.contains(document.activeElement) ? document.activeElement.id : null;
  (PAGES[curPage()] || PAGES.home)(page);
  if (focus && $('#' + focus)) $('#' + focus).focus();
  window.scrollTo(0, y);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

function printPage(title) {
  const page = $('#page');
  let ph = $('.print-head', page);
  if (!ph) { ph = document.createElement('div'); ph.className = 'print-head'; page.prepend(ph); }
  const n = nowStamp();
  ph.innerHTML = `<img src="${LOGO}" alt=""><div><b>${esc(title)}</b><br><small>${n.weekday} ${fmtDate(n.date)} · ${n.time} — ${esc(me().name)}</small></div>`;
  const old = document.title; document.title = `${title} ${n.date}`;
  window.addEventListener('afterprint', () => { document.title = old; }, { once: true });
  window.print();
}

// ============================================================
//  الرئيسية
// ============================================================
let clockT = null;
function clockCard() {
  const emp = myEmp();
  if (!emp) return '';
  const t = todayStr();
  const rec = data.attendance.filter((a) => a.empId === emp.id && a.date === t).sort((a, b) => String(b.inTime).localeCompare(String(a.inTime)))[0];
  const open = rec && rec.inTime && !rec.outTime;
  const st = !rec ? 'ما سجّلت دخول اليوم' : open ? `مسجّل دخول من الساعة <b>${esc(rec.inTime)}</b>` : `دخول ${esc(rec.inTime)} · خروج ${esc(rec.outTime)} · المدة <b>${fmtHM(num(rec.minutes))}</b>`;
  return `<section class="card card--accent clock-card">
    <div><div class="st">${nowStamp().weekday} ${fmtDate(t)}</div><div class="now" id="nowClock">${nowStamp().time}</div><div class="st">${st}</div></div>
    <div class="btns no-print">
      ${open ? `<button class="btn btn--primary btn--lg" data-check="out">${ICON.out} تسجيل خروج</button>` : `<button class="btn btn--orange btn--lg" data-check="in">${ICON.clock} تسجيل دخول</button>`}
    </div></section>`;
}
function bindClock(el) {
  clearInterval(clockT);
  clockT = setInterval(() => { const c = $('#nowClock'); if (c) c.textContent = nowStamp().time; }, 15000);
  $$('[data-check]', el).forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      await act(() => api('checkin', { kind: b.dataset.check }), (r) => (b.dataset.check === 'in' ? `تم تسجيل الدخول الساعة ${r.time}` : `تم تسجيل الخروج الساعة ${r.time}`));
      b.disabled = false;
    };
  });
}

function myBalanceKpis() {
  const emp = myEmp();
  if (!emp) return '';
  const r = balance(emp);
  return `<div class="kpis">
    <div class="kpi"><div class="k">رصيد الإجازات السنوية</div><div class="v ${r.balD < 0 ? 'neg' : ''}">${fmtDays(r.balD)}</div><div class="s">يوم</div></div>
    <div class="kpi"><div class="k">رصيد المغادرات</div><div class="v ${r.balM < 0 ? 'neg' : ''}">${fmtHM(r.balM)}</div><div class="s">ساعات:دقائق</div></div>
    <div class="kpi"><div class="k">المرضية المتبقية ${r.sickYear}</div><div class="v ${r.sickBal < 0 ? 'neg' : ''}">${fmtDays(r.sickBal)}</div><div class="s">من ${r.sickAllowance} يوم</div></div>
    <div class="kpi"><div class="k">طلباتي قيد الانتظار</div><div class="v">${data.leaves.filter((l) => l.empId === emp.id && l.status === PENDING).length}</div><div class="s"><a href="#leaves">عرض الطلبات</a></div></div>
  </div>`;
}

PAGES.home = (el) => {
  const t = todayStr();
  const [y, m] = t.split('-').map(Number);
  let html = `<div class="page-head"><h1>أهلاً ${esc(me().name)}</h1><span class="grow"></span>
    <button class="btn btn--orange no-print" id="newReq">${ICON.plus} طلب إجازة / مغادرة</button>
    <p>${nowStamp().weekday} ${fmtDate(t)} — ${monthLabel(y, m)}</p></div>`;
  html += clockCard();
  if (myEmp()) html += `<h2 class="tab" style="margin-top:20px">أرصدتي</h2>${myBalanceKpis()}`;

  if (isStaff()) {
    const present = new Set(data.attendance.filter((a) => a.date === t && a.inTime).map((a) => a.empId));
    const pend = data.leaves.filter((l) => l.status === PENDING);
    const onLeave = data.leaves.filter((l) => l.status === APPROVED && l.date === t && l.type !== EXIT && l.type !== CONV);
    const pm = data.payroll.filter((p) => p.month === thisMonth());
    html += `<h2 class="tab" style="margin-top:20px">ملخص اليوم</h2>
      <div class="kpis">
        <div class="kpi"><div class="k">الموظفين الفعّالين</div><div class="v">${activeEmps().length}</div></div>
        <div class="kpi"><div class="k">الحاضرين اليوم</div><div class="v">${present.size}</div><div class="s">من ${activeEmps().length}</div></div>
        <div class="kpi ${pend.length ? 'alert' : ''}"><div class="k">طلبات بانتظار الموافقة</div><div class="v">${pend.length}</div></div>
        <div class="kpi"><div class="k">${isAcc() ? `صافي رواتب ${MONTHS[m - 1]}` : 'بإجازة اليوم'}</div><div class="v">${isAcc() ? money(pm.reduce((s, p) => s + num(p.net), 0)) : onLeave.length}</div><div class="s">${isAcc() ? `${pm.filter((p) => p.status === 'مدفوع').length} مدفوع من ${pm.length}` : ''}</div></div>
      </div>
      <div class="grid2">
        <section class="card"><h2 class="tab">طلبات بانتظار الموافقة</h2>
          ${pend.length ? `<ul class="list">${pend.map((l) => `<li><div class="t"><b>${esc(l.empName)}</b><small>${moveLabel(l)} · ${amountOf(l)} · ${fmtDate(l.date)}${l.notes ? ' · ' + esc(l.notes) : ''}</small><small>قدّمه: ${esc(l.createdBy)} · ${stampFmt(l.createdAt)}</small></div>
            ${l.fileId ? `<button class="clip" data-file="${esc(l.fileId)}">${ICON.clip} مرفق</button>` : ''}
            ${isHR() ? `<button class="btn btn--sm btn--primary" data-ok="${l.id}">${ICON.check} موافقة</button><button class="btn btn--sm btn--danger" data-no="${l.id}">${ICON.x} رفض</button>` : statusChip(l.status)}</li>`).join('')}</ul>` : '<p class="empty">ما في طلبات معلّقة</p>'}
        </section>
        <section class="card"><h2 class="tab">حضور اليوم</h2>
          ${activeEmps().length ? `<ul class="list">${activeEmps().map((e) => {
            const a = data.attendance.filter((x) => x.empId === e.id && x.date === t).sort((p, q) => String(q.inTime).localeCompare(String(p.inTime)))[0];
            const lv = onLeave.find((l) => l.empId === e.id);
            return `<li><div class="t"><b>${esc(e.name)}</b><small>${esc(e.dept || '')}</small></div>${a ? `${chip(`دخول ${a.inTime}${a.outTime ? ` · خروج ${a.outTime}` : ''}`, a.outTime ? 'ok' : 'green')}` : lv ? chip(moveLabel(lv), 'low') : chip('غير مسجّل', 'neg')}</li>`;
          }).join('')}</ul>` : '<p class="empty">أضف الموظفين من صفحة الموظفين</p>'}
        </section>
      </div>`;
  } else if (!myEmp()) {
    html += `<section class="card"><p class="empty">حسابك مش مربوط بموظف بعد — اطلب من الموارد البشرية يربطوه.</p></section>`;
  }
  if (myEmp() && !isStaff()) {
    const mine = data.leaves.filter((l) => l.empId === myEmp().id).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5);
    html += `<section class="card" style="margin-top:16px"><h2 class="tab">آخر طلباتي</h2>${mine.length ? `<ul class="list">${mine.map((l) => `<li><div class="t"><b>${moveLabel(l)} · ${amountOf(l)}</b><small>${fmtDate(l.date)}${l.notes ? ' · ' + esc(l.notes) : ''}</small></div>${statusChip(l.status)}</li>`).join('')}</ul>` : '<p class="empty">ما قدّمت طلبات بعد</p>'}</section>`;
  }
  el.innerHTML = html;
  bindClock(el);
  $('#newReq').onclick = () => leaveForm();
  bindDecide(el);
  $$('[data-file]', el).forEach((b) => { b.onclick = () => viewFile(b.dataset.file); });
};

function bindDecide(el) {
  $$('[data-ok]', el).forEach((b) => { b.onclick = () => act(() => api('decide', { id: b.dataset.ok, status: APPROVED }), 'تمت الموافقة'); });
  $$('[data-no]', el).forEach((b) => {
    b.onclick = () => formDlg({
      title: 'رفض الطلب', submit: 'رفض', fields: [{ key: 'note', label: 'السبب (اختياري)', type: 'textarea' }],
      onSave: async (v) => { await act(() => api('decide', { id: b.dataset.no, status: REJECTED, note: v.note ? 'سبب الرفض: ' + v.note : '' }), 'تم رفض الطلب'); },
    });
  });
}

// ============================================================
//  الحضور والانصراف
// ============================================================
PAGES.attendance = (el) => {
  const f = ui.att;
  let rows = data.attendance.slice();
  if (f.emp) rows = rows.filter((r) => r.empId === f.emp);
  let body;
  if (f.view === 'day') {
    rows = rows.filter((r) => r.date === f.date).sort((a, b) => String(a.inTime).localeCompare(String(b.inTime)));
    body = `<div class="table-wrap"><table><thead><tr><th>الموظف</th><th>التاريخ</th><th class="num">دخول</th><th class="num">خروج</th><th class="num">المدة</th><th>ملاحظات</th><th>آخر تعديل</th>${isHR() ? '<th class="no-print"></th>' : ''}</tr></thead>
      <tbody>${rows.length ? rows.map((r) => `<tr><td><b>${esc(r.empName)}</b></td><td>${fmtDate(r.date)}</td><td class="num">${esc(r.inTime)}</td><td class="num">${esc(r.outTime) || '<span class="pending">—</span>'}</td><td class="num">${r.minutes !== '' ? fmtHM(num(r.minutes)) : ''}</td><td style="white-space:normal">${esc(r.notes)}</td><td>${audit(r)}</td>
        ${isHR() ? `<td class="no-print"><div class="row-actions"><button class="icon-btn" data-edit="${r.id}" title="تعديل">${ICON.edit}</button><button class="icon-btn" data-del="${r.id}" title="حذف">${ICON.del}</button></div></td>` : ''}</tr>`).join('') : `<tr><td colspan="8" class="empty">ما في سجلات لهذا اليوم</td></tr>`}</tbody></table></div>`;
  } else {
    rows = rows.filter((r) => String(r.date).startsWith(f.month));
    const by = {};
    rows.forEach((r) => { (by[r.empId] = by[r.empId] || { name: r.empName, days: new Set(), min: 0, late: 0 }); by[r.empId].days.add(r.date); by[r.empId].min += num(r.minutes); if (r.inTime && r.inTime > settings().workStart) by[r.empId].late++; });
    const list = Object.entries(by).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'ar'));
    body = `<div class="table-wrap"><table><thead><tr><th>الموظف</th><th class="num">أيام الحضور</th><th class="num">مجموع الساعات</th><th class="num">معدل اليوم</th><th class="num">دخول بعد ${esc(settings().workStart)}</th></tr></thead>
      <tbody>${list.length ? list.map(([, v]) => `<tr><td><b>${esc(v.name)}</b></td><td class="num">${v.days.size}</td><td class="num">${fmtHM(v.min)}</td><td class="num">${fmtHM(v.days.size ? Math.round(v.min / v.days.size) : 0)}</td><td class="num">${v.late}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">ما في سجلات بهذا الشهر</td></tr>'}</tbody></table></div>`;
  }
  el.innerHTML = `<div class="page-head"><h1>الحضور والانصراف</h1><span class="grow"></span>
      ${isHR() ? `<button class="btn btn--primary no-print" id="addAtt">${ICON.plus} إضافة سجل</button>` : ''}
      <button class="btn no-print" id="prAtt">${ICON.print} طباعة</button>
      <p>كل تسجيل بينحفظ مع اسم اللي سجّله ووقته، وبيظهر عند الكل خلال ثواني.</p></div>
    ${clockCard()}
    <div class="toolbar no-print" style="margin-top:16px">
      <div class="seg" style="width:auto"><label><input type="radio" name="attv" value="day" ${f.view === 'day' ? 'checked' : ''}><span>يومي</span></label><label><input type="radio" name="attv" value="month" ${f.view === 'month' ? 'checked' : ''}><span>ملخص شهري</span></label></div>
      ${f.view === 'day' ? `<input type="date" id="attDate" value="${f.date}">` : `<input type="month" id="attMonth" value="${f.month}">`}
      ${isStaff() ? `<select id="attEmp"><option value="">كل الموظفين</option>${activeEmps().map((e) => `<option value="${e.id}" ${f.emp === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>` : ''}
    </div>${body}`;
  bindClock(el);
  $$('input[name=attv]', el).forEach((r) => { r.onchange = () => { f.view = r.value; render(); }; });
  if ($('#attDate')) $('#attDate').onchange = (e) => { f.date = e.target.value || todayStr(); render(); };
  if ($('#attMonth')) $('#attMonth').onchange = (e) => { f.month = e.target.value || thisMonth(); render(); };
  if ($('#attEmp')) $('#attEmp').onchange = (e) => { f.emp = e.target.value; render(); };
  $('#prAtt').onclick = () => printPage(f.view === 'day' ? `الحضور والانصراف ${fmtDate(f.date)}` : `ملخص الحضور ${ymLabel(f.month)}`);
  if ($('#addAtt')) $('#addAtt').onclick = () => attForm();
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => attForm(data.attendance.find((r) => r.id === b.dataset.edit)); });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => { if (confirm('حذف سجل الحضور؟')) act(() => api('remove', { table: 'attendance', id: b.dataset.del }), 'تم الحذف'); }; });
};

function attForm(r) {
  const emps = activeEmps();
  formDlg({
    title: r ? 'تعديل سجل حضور' : 'إضافة سجل حضور',
    fields: [
      { key: 'empId', label: 'الموظف', type: 'select', options: emps.map((e) => [e.id, e.name]), value: r ? r.empId : (emps[0] || {}).id },
      { key: 'date', label: 'التاريخ', type: 'date', value: r ? r.date : ui.att.date },
      { key: 'inTime', label: 'وقت الدخول', type: 'time', value: r ? r.inTime : settings().workStart },
      { key: 'outTime', label: 'وقت الخروج', type: 'time', value: r ? r.outTime : '' },
      { key: 'notes', label: 'ملاحظات', value: r ? r.notes : '' },
    ],
    onSave: async (v) => {
      if (!v.empId || !v.date || !v.inTime) throw new Error('الموظف والتاريخ ووقت الدخول مطلوبين');
      await act(() => api('save', { table: 'attendance', record: { id: r ? r.id : '', ...v } }), 'تم الحفظ');
    },
  });
}

// ============================================================
//  الإجازات والطلبات
// ============================================================
PAGES.leaves = (el) => {
  const f = ui.lv;
  let rows = data.leaves.slice();
  if (f.status) rows = rows.filter((l) => l.status === f.status);
  if (f.emp) rows = rows.filter((l) => l.empId === f.emp);
  if (f.type) rows = rows.filter((l) => l.type === f.type);
  if (f.month) rows = rows.filter((l) => String(l.date).startsWith(f.month));
  rows.sort((a, b) => (a.status === PENDING ? 0 : 1) - (b.status === PENDING ? 0 : 1) || String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const cnt = (s) => data.leaves.filter((l) => !s || l.status === s).length;
  const months = [...new Set(data.leaves.map((l) => String(l.date).slice(0, 7)).filter(Boolean))].sort().reverse();
  const canDel = (l) => isHR() || (l.empId === me().empId && l.status === PENDING);
  el.innerHTML = `<div class="page-head"><h1>الإجازات والطلبات</h1><span class="grow"></span>
      <button class="btn btn--orange no-print" id="newLv">${ICON.plus} ${isHR() ? 'تسجيل حركة' : 'طلب جديد'}</button>
      ${isHR() ? `<button class="btn no-print" id="convLv">${ICON.swap} تحويل رصيد</button>` : ''}
      <button class="btn no-print" id="prLv">${ICON.print} طباعة</button>
      <p>${isHR() ? 'الطلبات اللي بيقدّمها الموظفين بتوصل هون فوراً للموافقة. أي حركة بتسجلها إنت بتنحسب مباشرة.' : 'قدّم طلبك وبيوصل للموارد البشرية فوراً. الرصيد بينخصم بعد الموافقة.'}</p></div>
    ${myEmp() ? myBalanceKpis() : ''}
    <div class="toolbar no-print">
      <div class="seg" style="width:auto">${[['', `الكل (${cnt('')})`], [PENDING, `قيد الانتظار (${cnt(PENDING)})`], [APPROVED, 'موافق عليه'], [REJECTED, 'مرفوض']].map(([v, l]) => `<label><input type="radio" name="lvs" value="${v}" ${f.status === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      ${isStaff() ? `<select id="lvEmp"><option value="">كل الموظفين</option>${activeEmps().map((e) => `<option value="${e.id}" ${f.emp === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>` : ''}
      <select id="lvType"><option value="">كل الأنواع</option>${[[LEAVE, 'إجازة سنوية'], [SICK, 'إجازة مرضية'], [EXIT, 'مغادرة'], [CONV, 'تحويل رصيد']].map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select id="lvMonth"><option value="">كل الأشهر</option>${months.map((k) => `<option value="${k}" ${f.month === k ? 'selected' : ''}>${ymLabel(k)}</option>`).join('')}</select>
    </div>
    <div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الموظف</th><th>النوع</th><th class="num">المدة</th><th>الحالة</th><th>ملاحظات</th><th>مرفق</th><th>القرار</th><th>آخر تعديل</th><th class="no-print"></th></tr></thead>
      <tbody>${rows.length ? rows.map((l) => `<tr>
        <td>${fmtDate(l.date)}</td><td><b>${esc(l.empName)}</b></td><td>${typeChip(l)}</td><td class="num">${amountOf(l)}</td><td>${statusChip(l.status)}</td>
        <td style="white-space:normal;min-width:120px">${esc(l.notes)}</td>
        <td>${l.fileId ? `<button class="clip" data-file="${esc(l.fileId)}">${ICON.clip} عرض</button>` : ''}</td>
        <td><div class="audit">${l.decidedBy ? `<b>${esc(l.decidedBy)}</b>${stampFmt(l.decidedAt)}` : '—'}</div></td>
        <td>${audit(l)}</td>
        <td class="no-print"><div class="row-actions">
          ${isHR() && l.status === PENDING ? `<button class="btn btn--sm btn--primary" data-ok="${l.id}">موافقة</button><button class="btn btn--sm btn--danger" data-no="${l.id}">رفض</button>` : ''}
          ${isHR() ? `<button class="icon-btn" data-edit="${l.id}" title="تعديل">${ICON.edit}</button>` : ''}
          ${canDel(l) ? `<button class="icon-btn" data-del="${l.id}" title="حذف">${ICON.del}</button>` : ''}
        </div></td></tr>`).join('') : '<tr><td colspan="10" class="empty">ما في طلبات</td></tr>'}</tbody></table></div>
    ${isStaff() ? balancesSection() : ''}`;
  $$('input[name=lvs]', el).forEach((r) => { r.onchange = () => { f.status = r.value; render(); }; });
  if ($('#lvEmp')) $('#lvEmp').onchange = (e) => { f.emp = e.target.value; render(); };
  $('#lvType').onchange = (e) => { f.type = e.target.value; render(); };
  $('#lvMonth').onchange = (e) => { f.month = e.target.value; render(); };
  $('#newLv').onclick = () => leaveForm();
  if ($('#convLv')) $('#convLv').onclick = () => convForm();
  $('#prLv').onclick = () => printPage('الإجازات والطلبات');
  bindDecide(el);
  $$('[data-file]', el).forEach((b) => { b.onclick = () => viewFile(b.dataset.file); });
  $$('[data-edit]', el).forEach((b) => { const l = data.leaves.find((x) => x.id === b.dataset.edit); b.onclick = () => (l.type === CONV ? convForm(l) : leaveForm(l)); });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => { if (confirm('حذف الطلب؟ إذا كان موافق عليه، أثره على الرصيد بيرجع.')) act(() => api('remove', { table: 'leaves', id: b.dataset.del }), 'تم الحذف'); }; });
  $$('[data-st]', el).forEach((b) => { b.onclick = () => statementDlg(empById(b.dataset.st)); });
};

function balancesSection() {
  const y = todayStr().slice(0, 4);
  const rows = activeEmps().map((e) => [e, balance(e)]);
  return `<h2 class="tab" style="margin-top:24px">الأرصدة النهائية لتاريخ اليوم</h2>
    <div class="table-wrap"><table><thead><tr><th>الموظف</th><th class="num">الإجازات (أيام)</th><th class="num">المغادرات (س:د)</th><th class="num">المرضية المتبقية ${y}</th><th>الحالة</th><th class="no-print"></th></tr></thead>
    <tbody>${rows.map(([e, r]) => `<tr class="${r.level === 'neg' ? 'is-neg' : ''}"><td><b>${esc(e.name)}</b></td><td class="num"><b>${daysC(r.balD)}</b></td><td class="num"><b>${hmC(r.balM)}</b></td><td class="num">${daysC(r.sickBal)}</td><td>${chip(r.status.replace(/^[⚠✓]\s*/, ''), r.level)}</td>
      <td class="no-print"><button class="btn btn--sm" data-st="${e.id}">${ICON.doc} كشف</button></td></tr>`).join('')}</tbody></table></div>`;
}

function leaveForm(l) {
  const hr = isHR();
  const emps = activeEmps();
  const types = [[LEAVE, 'إجازة سنوية'], [SICK, 'مرضية'], [EXIT, 'مغادرة']];
  const empOf = (v) => (hr ? empById(v.empId) : myEmp());
  formDlg({
    title: l ? 'تعديل الحركة' : hr ? 'تسجيل إجازة / مغادرة' : 'طلب إجازة / مغادرة',
    fields: [
      ...(hr ? [{ key: 'empId', label: 'الموظف', type: 'select', options: emps.map((e) => [e.id, e.name]), value: l ? l.empId : (emps[0] || {}).id }] : []),
      { key: 'type', label: 'النوع', type: 'seg', options: types, value: l ? l.type : LEAVE },
      { key: 'date', label: 'التاريخ', type: 'date', value: l ? l.date : todayStr() },
      { key: 'days', label: 'عدد الأيام', type: 'number', step: '0.5', value: l ? l.days : '1', chips: [['0.5', 'نصف يوم'], ['1', '1'], ['2', '2'], ['3', '3']] },
      { key: 'duration', label: 'المدة (ساعات:دقائق)', dir: 'ltr', inputmode: 'numeric', placeholder: '1:30', value: l && l.type === EXIT ? fmtHM(num(l.minutes)) : '', chips: [['0:30', '0:30'], ['1:00', '1:00'], ['2:00', '2:00']] },
      ...(hr ? [{ key: 'status', label: 'الحالة', type: 'select', options: [APPROVED, PENDING, REJECTED], value: l ? l.status : APPROVED }] : []),
      { key: 'notes', label: 'ملاحظات', value: l ? l.notes : '' },
      { key: 'file', label: 'المرفق', hint: '(تقرير طبي أو صورة الإجازة — اختياري)', type: 'file', value: l && l.fileId ? { id: l.fileId, name: l.fileName || 'مرفق' } : null },
      { key: 'pv', type: 'html', html: '<div class="preview" id="lvPv"></div>' },
    ],
    submit: hr ? 'حفظ' : 'إرسال الطلب',
    onInput: (v, { form, show }) => {
      show('days', v.type !== EXIT); show('duration', v.type === EXIT);
      const emp = empOf(v); const box = $('#lvPv', form);
      if (!emp) { box.innerHTML = ''; return; }
      const r = balance(emp);
      const d = num(v.days); const m = parseHM(v.duration) || 0;
      const cell = (k, cur, after, fmt) => `<div class="${(after ?? cur) < 0 ? 'neg' : ''}"><div class="k">${k}</div><div class="v">${fmt(cur)}${after !== null ? ` <small>← بعد الموافقة ${fmt(after)}</small>` : ''}</div></div>`;
      box.innerHTML = v.type === SICK ? cell(`المرضية المتبقية ${r.sickYear}`, r.sickBal, d > 0 ? r.sickBal - d : null, fmtDays)
        : v.type === EXIT ? cell('رصيد المغادرات', r.balM, m > 0 ? r.balM - m : null, fmtHM)
          : cell('رصيد الإجازات', r.balD, d > 0 ? r.balD - d : null, fmtDays);
    },
    onSave: async (v) => {
      const rec = { id: l ? l.id : '', type: v.type, date: v.date, notes: v.notes };
      if (hr) { rec.empId = v.empId; rec.status = v.status; }
      if (!v.date) throw new Error('أدخل التاريخ');
      if (v.type === EXIT) { const m = parseHM(v.duration); if (!Number.isFinite(m) || m <= 0) throw new Error('اكتب المدة بصيغة 1:30'); rec.minutes = m; rec.days = ''; }
      else { const d = Number(v.days); if (!(d > 0)) throw new Error('أدخل عدد الأيام'); rec.days = d; rec.minutes = ''; }
      if (v.file && v.file.file) {
        const up = await fileToUpload(v.file.file);
        const res = await api('upload', up);
        rec.fileId = res.fileId; rec.fileName = res.fileName;
      } else if (!v.file) { rec.fileId = ''; rec.fileName = ''; }
      await act(() => api('save', { table: 'leaves', record: rec }), hr ? 'تم الحفظ' : 'انبعت طلبك للموارد البشرية');
    },
  });
}

function convForm(l) {
  const emps = activeEmps();
  const hpd = settings().hoursPerDay;
  formDlg({
    title: 'تحويل رصيد بين الأيام والساعات',
    fields: [
      { key: 'empId', label: 'الموظف', type: 'select', options: emps.map((e) => [e.id, e.name]), value: l ? l.empId : (emps[0] || {}).id },
      { key: 'dir', label: `الاتجاه (يوم العمل = ${fmtHM(hpd)} ساعات)`, type: 'seg', options: [[H2D, 'ساعات ← أيام'], [D2H, 'أيام ← ساعات']], value: l ? l.dir : H2D },
      { key: 'days', label: 'عدد الأيام', type: 'number', step: '0.5', value: l ? l.days : '1', chips: [['0.5', 'نصف يوم'], ['1', '1'], ['2', '2']] },
      { key: 'date', label: 'التاريخ', type: 'date', value: l ? l.date : todayStr() },
      { key: 'notes', label: 'ملاحظات', value: l ? l.notes : '' },
      { key: 'pv', type: 'html', html: '<div class="preview" id="cvPv"></div>' },
    ],
    submit: 'تنفيذ التحويل',
    onInput: (v, { form }) => {
      const e = empById(v.empId); const box = $('#cvPv', form);
      if (!e) { box.innerHTML = ''; return; }
      const r = balance(e); const d = num(v.days); const m = Math.round(d * hpd);
      const aD = v.dir === H2D ? r.balD + d : r.balD - d; const aM = v.dir === H2D ? r.balM - m : r.balM + m;
      box.innerHTML = `<div class="${aD < 0 ? 'neg' : ''}"><div class="k">رصيد الإجازات</div><div class="v">${fmtDays(r.balD)} <small>← ${fmtDays(aD)}</small></div></div>
        <div class="${aM < 0 ? 'neg' : ''}"><div class="k">رصيد المغادرات</div><div class="v">${fmtHM(r.balM)} <small>← ${fmtHM(aM)}</small></div></div>`;
    },
    onSave: async (v) => {
      const d = Number(v.days);
      if (!(d > 0)) throw new Error('أدخل عدد الأيام');
      const e = empById(v.empId); const r = balance(e); const m = Math.round(d * hpd);
      const src = v.dir === H2D ? r.balM - m : r.balD - d;
      if (src < 0 && !confirm('الرصيد اللي بتحوّل منه رح يصير سالب. متابعة؟')) return false;
      await act(() => api('save', { table: 'leaves', record: { id: l ? l.id : '', empId: v.empId, type: CONV, dir: v.dir, days: d, minutes: m, date: v.date, notes: v.notes, status: APPROVED } }),
        `تم التحويل لـ ${e.name}`);
    },
  });
}

function statementDlg(emp) {
  if (!emp) return;
  const r = balance(emp);
  const signed = (v, f) => (!v ? '<span class="pending">—</span>' : `<span dir="ltr">${v < 0 ? '−' : '+'}${f(Math.abs(v))}</span>`);
  const b = openDlg(`<h2 class="tab">كشف رصيد: ${esc(emp.name)}</h2>
    <div class="kpis">
      <div class="kpi"><div class="k">الإجازات</div><div class="v">${fmtDays(r.balD)}</div></div>
      <div class="kpi"><div class="k">المغادرات</div><div class="v">${fmtHM(r.balM)}</div></div>
      <div class="kpi"><div class="k">المرضية المتبقية ${r.sickYear}</div><div class="v">${fmtDays(r.sickBal)}</div></div>
      <div class="kpi"><div class="k">الفئة</div><div class="v" style="font-size:16px">${esc(r.category)}</div></div>
    </div>
    <p style="font-size:13.5px;color:var(--ink-2)">المدوّر ${fmtDays(num(emp.carryDays))} يوم و ${fmtHM(num(emp.carryMin))} بتاريخ ${fmtDate(r.carryDate)} + المكتسب ${fmtDays(r.earnedD)} يوم و ${fmtHM(r.earnedM)} − المأخوذ ${fmtDays(r.totalTakenD)} يوم و ${fmtHM(r.totalTakenM)}${r.convD ? ` ± التحويل` : ''}</p>
    <div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>البيان</th><th class="num">أيام</th><th class="num">س:د</th><th class="num">مرضية</th><th class="num">الإجازات بعدها</th><th class="num">المغادرات بعدها</th><th class="num">المرضية المتبقية</th></tr></thead>
      <tbody>${r.ledger.map((e) => `<tr><td>${fmtDate(e.date)}</td><td>${e.kind === 'open' ? '<b>الرصيد المدوّر</b>' : esc(e.label)}</td>
        <td class="num">${e.kind === 'open' ? fmtDays(e.d) : signed(e.d, fmtDays)}</td><td class="num">${e.kind === 'open' ? fmtHM(e.min) : signed(e.min, fmtHM)}</td><td class="num">${signed(e.sick, fmtDays)}</td>
        <td class="num"><b>${daysC(e.balD)}</b></td><td class="num"><b>${hmC(e.balM)}</b></td><td class="num">${e.sickAfter !== null && e.sickAfter !== undefined ? daysC(e.sickAfter) : '<span class="pending">—</span>'}</td></tr>`).join('')}</tbody></table></div>
    <div class="dlg__actions" style="margin-top:12px"><button class="btn btn--primary" data-close>إغلاق</button></div>`, { wide: true });
  $('[data-close]', b).onclick = closeDlg;
}

// ============================================================
//  الموظفين
// ============================================================
PAGES.employees = (el) => {
  const q = ui.emp.q.trim();
  const list = employees().slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'))
    .filter((e) => !q || String(e.name).includes(q) || String(e.dept).includes(q));
  const today = todayStr();
  el.innerHTML = `<div class="page-head"><h1>الموظفين</h1><span class="grow"></span>
      ${isHR() ? `<button class="btn btn--primary no-print" id="addEmp">${ICON.plus} موظف جديد</button>` : ''}
      <button class="btn no-print" id="prEmp">${ICON.print} طباعة</button>
      <p>${isAcc() ? 'بتقدر تعدّل الراتب الأساسي من زر القلم.' : 'الأرصدة محسوبة لتاريخ اليوم من الرصيد المدوّر والحركات الموافق عليها.'}</p></div>
    <div class="toolbar no-print"><input type="search" id="empQ" placeholder="بحث بالاسم أو القسم" value="${esc(ui.emp.q)}"></div>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>الاسم</th><th>القسم</th><th>المسمى</th><th>الهاتف</th><th>تاريخ التعيين</th><th class="num">سنوات الخدمة</th>
      <th class="num">الإجازات</th><th class="num">المغادرات</th><th class="num">المرضية المتبقية</th><th class="num">الراتب الأساسي</th><th>الحالة</th><th>آخر تعديل</th><th class="no-print"></th></tr></thead>
      <tbody>${list.length ? list.map((e, i) => { const r = balance(e); return `<tr class="${e.active === 'لا' ? '' : r.level === 'neg' ? 'is-neg' : ''}" style="${e.active === 'لا' ? 'opacity:.55' : ''}">
        <td>${i + 1}</td><td><button class="name-link" data-st="${e.id}">${esc(e.name)}</button></td><td>${esc(e.dept)}</td><td>${esc(e.title)}</td><td dir="ltr" style="text-align:right">${esc(e.phone)}</td>
        <td>${fmtDate(e.hireDate)}</td><td class="num">${e.hireDate ? datedifY(e.hireDate, today) ?? '—' : '—'}</td>
        <td class="num"><b>${daysC(r.balD)}</b></td><td class="num"><b>${hmC(r.balM)}</b></td><td class="num">${daysC(r.sickBal)}</td>
        <td class="num">${e.salary !== '' ? money(e.salary) : '—'}</td><td>${e.active === 'لا' ? chip('غير فعّال', 'ok') : chip('فعّال', 'green')}</td><td>${audit(e)}</td>
        <td class="no-print"><div class="row-actions">${isHR() || isAcc() ? `<button class="icon-btn" data-edit="${e.id}" title="تعديل">${ICON.edit}</button>` : ''}
          ${isHR() ? `<button class="icon-btn" data-del="${e.id}" title="حذف">${ICON.del}</button>` : ''}</div></td></tr>`; }).join('') : '<tr><td colspan="14" class="empty">ما في موظفين بعد</td></tr>'}</tbody></table></div>`;
  $('#empQ').oninput = (e) => { ui.emp.q = e.target.value; render(); };
  $('#prEmp').onclick = () => printPage('الموظفين والأرصدة');
  if ($('#addEmp')) $('#addEmp').onclick = () => empForm();
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => empForm(empById(b.dataset.edit)); });
  $$('[data-st]', el).forEach((b) => { b.onclick = () => statementDlg(empById(b.dataset.st)); });
  $$('[data-del]', el).forEach((b) => {
    b.onclick = () => {
      const e = empById(b.dataset.del);
      if (confirm(`حذف ${e.name}؟ الأفضل تخليه «غير فعّال» عشان يضل سجله. متابعة بالحذف؟`)) act(() => api('remove', { table: 'employees', id: e.id }), 'تم الحذف');
    };
  });
};

function empForm(e) {
  if (isAcc()) {
    formDlg({
      title: `الراتب الأساسي — ${e.name}`, fields: [{ key: 'salary', label: 'الراتب الأساسي', type: 'number', step: '0.01', value: e.salary }],
      onSave: async (v) => { await act(() => api('save', { table: 'employees', record: { id: e.id, salary: num(v.salary) } }), 'تم تعديل الراتب'); },
    });
    return;
  }
  formDlg({
    title: e ? 'تعديل بيانات الموظف' : 'إضافة موظف',
    fields: [
      { key: 'name', label: 'الاسم', value: e ? e.name : '' },
      { key: 'dept', label: 'القسم', value: e ? e.dept : '' },
      { key: 'title', label: 'المسمى الوظيفي', value: e ? e.title : '' },
      { key: 'phone', label: 'الهاتف', type: 'tel', dir: 'ltr', value: e ? e.phone : '' },
      { key: 'hireDate', label: 'تاريخ التعيين', type: 'date', value: e ? e.hireDate : '' },
      { key: 'carryDays', label: 'رصيد إجازات مدوّر (أيام)', type: 'number', step: '0.5', value: e ? e.carryDays : 0 },
      { key: 'carryMin', label: 'رصيد مغادرات مدوّر (س:د)', dir: 'ltr', value: e ? fmtHM(num(e.carryMin)).replace('سالب ', '-') : '0:00' },
      { key: 'carryDate', label: 'تاريخ الرصيد المدوّر', hint: '(الرصيد كما في هذا التاريخ)', type: 'date', value: e && e.carryDate ? e.carryDate : todayStr() },
      { key: 'salary', label: 'الراتب الأساسي', type: 'number', step: '0.01', value: e ? e.salary : '' },
      { key: 'active', label: 'الحالة', type: 'select', options: [['نعم', 'فعّال'], ['لا', 'غير فعّال']], value: e ? e.active || 'نعم' : 'نعم' },
      { key: 'notes', label: 'ملاحظات', value: e ? e.notes : '' },
    ],
    onSave: async (v) => {
      if (!v.name) throw new Error('اكتب اسم الموظف');
      if (!v.hireDate) throw new Error('أدخل تاريخ التعيين');
      const cm = parseHM(v.carryMin || '0');
      if (!Number.isFinite(cm)) throw new Error('رصيد المغادرات بصيغة 12:30');
      await act(() => api('save', { table: 'employees', record: { id: e ? e.id : '', ...v, carryDays: num(v.carryDays), carryMin: cm, salary: v.salary === '' ? '' : num(v.salary) } }), e ? 'تم الحفظ' : `تمت إضافة ${v.name}`);
    },
  });
}

// ============================================================
//  الرواتب
// ============================================================
PAGES.payroll = (el) => {
  const staff = isStaff();
  const m = ui.pay.month;
  const rows = data.payroll.filter((p) => (staff ? p.month === m : true)).sort((a, b) => (staff ? String(a.empName).localeCompare(String(b.empName), 'ar') : String(b.month).localeCompare(String(a.month))));
  const tot = (k) => rows.reduce((s, p) => s + num(p[k]), 0);
  el.innerHTML = `<div class="page-head"><h1>${staff ? 'الرواتب' : 'راتبي'}</h1><span class="grow"></span>
      ${staff ? `<button class="btn btn--primary no-print" id="genPay">${ICON.plus} إنشاء رواتب ${ymLabel(m)}</button>` : ''}
      <button class="btn no-print" id="prPay">${ICON.print} طباعة</button>
      <p>${staff ? 'الصافي = الأساسي + العلاوات + الإضافي − الخصومات. أي تعديل بيظهر فوراً للموارد البشرية والمحاسبة.' : 'كشوفات رواتبك الشهرية.'}</p></div>
    ${staff ? `<div class="toolbar no-print"><input type="month" id="payM" value="${m}">
      <span>${rows.length} موظف · ${rows.filter((p) => p.status === 'مدفوع').length} مدفوع</span></div>` : ''}
    <div class="table-wrap"><table><thead><tr>${staff ? '<th>الموظف</th>' : '<th>الشهر</th>'}<th class="num">الأساسي</th><th class="num">العلاوات</th><th class="num">الإضافي</th><th class="num">الخصومات</th><th class="num">الصافي</th><th>الحالة</th><th>ملاحظات</th><th>آخر تعديل</th>${staff ? '<th class="no-print"></th>' : ''}</tr></thead>
      <tbody>${rows.length ? rows.map((p) => `<tr><td><b>${staff ? esc(p.empName) : ymLabel(p.month)}</b></td><td class="num">${money(p.basic)}</td><td class="num">${money(p.allowances)}</td><td class="num">${money(p.overtime)}</td><td class="num">${money(p.deductions)}</td>
        <td class="num"><b>${money(p.net)}</b></td><td>${payChip(p.status)}</td><td style="white-space:normal">${esc(p.notes)}</td><td>${audit(p)}</td>
        ${staff ? `<td class="no-print"><div class="row-actions"><button class="icon-btn" data-edit="${p.id}" title="تعديل">${ICON.edit}</button><button class="icon-btn" data-del="${p.id}" title="حذف">${ICON.del}</button></div></td>` : ''}</tr>`).join('')
        : `<tr><td colspan="10" class="empty">${staff ? 'ما في رواتب لهذا الشهر — اضغط «إنشاء رواتب الشهر»' : 'ما في كشوفات بعد'}</td></tr>`}</tbody>
      ${staff && rows.length ? `<tfoot><tr><td>المجموع</td><td class="num">${money(tot('basic'))}</td><td class="num">${money(tot('allowances'))}</td><td class="num">${money(tot('overtime'))}</td><td class="num">${money(tot('deductions'))}</td><td class="num">${money(tot('net'))}</td><td colspan="4"></td></tr></tfoot>` : ''}
    </table></div>`;
  $('#prPay').onclick = () => printPage(staff ? `الرواتب — ${ymLabel(m)}` : `كشف رواتب ${me().name}`);
  if (!staff) return;
  $('#payM').onchange = (e) => { ui.pay.month = e.target.value || thisMonth(); render(); };
  $('#genPay').onclick = () => act(() => api('genPayroll', { month: m }), (r) => (r.added ? `انضاف ${r.added} موظف لرواتب ${ymLabel(m)}` : 'كل الموظفين موجودين بهذا الشهر'));
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => payForm(data.payroll.find((p) => p.id === b.dataset.edit)); });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => { if (confirm('حذف سطر الراتب؟')) act(() => api('remove', { table: 'payroll', id: b.dataset.del }), 'تم الحذف'); }; });
};

function payForm(p) {
  formDlg({
    title: `راتب ${p.empName} — ${ymLabel(p.month)}`,
    fields: [
      { key: 'basic', label: 'الراتب الأساسي', type: 'number', step: '0.01', value: p.basic },
      { key: 'allowances', label: 'العلاوات', type: 'number', step: '0.01', value: p.allowances },
      { key: 'overtime', label: 'الإضافي', type: 'number', step: '0.01', value: p.overtime },
      { key: 'deductions', label: 'الخصومات', type: 'number', step: '0.01', value: p.deductions },
      { key: 'status', label: 'الحالة', type: 'select', options: ['مسودة', 'معتمد', 'مدفوع'], value: p.status || 'مسودة' },
      { key: 'notes', label: 'ملاحظات', value: p.notes },
      { key: 'pv', type: 'html', html: '<div class="preview" id="payPv"></div>' },
    ],
    onInput: (v, { form }) => { $('#payPv', form).innerHTML = `<div><div class="k">الصافي</div><div class="v">${money(num(v.basic) + num(v.allowances) + num(v.overtime) - num(v.deductions))}</div></div>`; },
    onSave: async (v) => {
      await act(() => api('save', { table: 'payroll', record: { id: p.id, basic: num(v.basic), allowances: num(v.allowances), overtime: num(v.overtime), deductions: num(v.deductions), status: v.status, notes: v.notes } }), 'تم حفظ الراتب');
    },
  });
}

// ============================================================
//  المستخدمين والصلاحيات
// ============================================================
const ROLE_OPTS = [['employee', 'موظف'], ['hr', 'الموارد البشرية'], ['accounting', 'المحاسبة'], ['admin', 'مدير النظام']];
const genPin = () => String(Math.floor(1000 + Math.random() * 9000));
PAGES.users = (el) => {
  const users = (data.users || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  const linked = new Set(users.map((u) => u.empId).filter(Boolean));
  const noAcc = activeEmps().filter((e) => !linked.has(e.id));
  el.innerHTML = `<div class="page-head"><h1>المستخدمين والصلاحيات</h1><span class="grow"></span>
      <button class="btn btn--primary" id="addUser">${ICON.plus} مستخدم جديد</button>
      ${noAcc.length ? `<button class="btn btn--orange" id="bulkUsers">${ICON.key} إنشاء حسابات لـ ${noAcc.length} موظف</button>` : ''}
      <p>كل شخص بيدخل باسمه ورقم سري. الصلاحية بتحدد شو بيشوف: الموظف بيشوف حاله بس، المحاسبة الرواتب، والموارد البشرية كل إشي.</p></div>
    <div class="table-wrap"><table><thead><tr><th>الاسم</th><th>القسم</th><th>الصلاحية</th><th>الموظف المرتبط</th><th>الحالة</th><th>آخر تعديل</th><th></th></tr></thead>
      <tbody>${users.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.dept)}</td><td>${chip(u.roleName || u.role, u.role === 'admin' ? 'dark' : u.role === 'employee' ? 'ok' : 'low')}</td>
        <td>${u.empId ? esc(empName(u.empId)) : '<span class="pending">—</span>'}</td><td>${u.active === 'لا' ? chip('موقوف', 'neg') : chip('فعّال', 'green')}</td><td>${audit(u)}</td>
        <td><div class="row-actions"><button class="icon-btn" data-edit="${u.id}" title="تعديل">${ICON.edit}</button><button class="btn btn--sm" data-pin="${u.id}">${ICON.key} رقم سري جديد</button>
          ${u.id !== me().id ? `<button class="icon-btn" data-del="${u.id}" title="حذف">${ICON.del}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;
  $('#addUser').onclick = () => userForm();
  if ($('#bulkUsers')) {
    $('#bulkUsers').onclick = async () => {
      if (!confirm(`إنشاء حساب «موظف» لكل واحد من ${noAcc.length} موظف برقم سري عشوائي؟`)) return;
      const out = [];
      toast('جارِ إنشاء الحسابات…');
      for (const e of noAcc) {
        const pin = genPin();
        try { await api('save', { table: 'users', record: { name: e.name, dept: e.dept || '', role: 'employee', empId: e.id, active: 'نعم', pin } }); out.push([e.name, pin]); }
        catch (x) { out.push([e.name, 'خطأ: ' + x.message]); }
      }
      await refresh(true);
      pinsDlg(out);
    };
  }
  $$('[data-edit]', el).forEach((b) => { b.onclick = () => userForm(users.find((u) => u.id === b.dataset.edit)); });
  $$('[data-pin]', el).forEach((b) => {
    b.onclick = async () => {
      const u = users.find((x) => x.id === b.dataset.pin);
      const pin = genPin();
      if (!confirm(`تعيين رقم سري جديد لـ ${u.name}؟`)) return;
      const r = await act(() => api('setPin', { userId: u.id, pin }));
      if (r) pinsDlg([[u.name, pin]]);
    };
  });
  $$('[data-del]', el).forEach((b) => { b.onclick = () => { if (confirm('حذف المستخدم؟ ما رح يقدر يدخل.')) act(() => api('remove', { table: 'users', id: b.dataset.del }), 'تم الحذف'); }; });
};

function pinsDlg(rows) {
  const b = openDlg(`<h2 class="tab">الأرقام السرية</h2><p style="font-size:14px;color:var(--ink-2)">اعطي كل موظف اسمه ورقمه السري. ما رح تقدر تشوف الأرقام مرة ثانية (بتقدر تعمل رقم جديد بأي وقت).</p>
    <div class="table-wrap"><table><thead><tr><th>الاسم</th><th class="num">الرقم السري</th></tr></thead><tbody>${rows.map(([n, p]) => `<tr><td>${esc(n)}</td><td class="num"><b style="font-size:18px;letter-spacing:.2em">${esc(p)}</b></td></tr>`).join('')}</tbody></table></div>
    <div class="dlg__actions" style="margin-top:12px"><button class="btn" data-print>${ICON.print} طباعة</button><button class="btn btn--primary" data-close>تم</button></div>`);
  $('[data-close]', b).onclick = closeDlg;
  $('[data-print]', b).onclick = () => { const w = window.open('', '_blank'); w.document.write(`<html dir="rtl"><body style="font-family:Tahoma">${b.querySelector('.table-wrap').innerHTML}</body></html>`); w.document.close(); w.print(); };
}

function userForm(u) {
  const emps = activeEmps();
  formDlg({
    title: u ? 'تعديل المستخدم' : 'مستخدم جديد',
    fields: [
      { key: 'name', label: 'الاسم (اللي بيظهر بتسجيل الدخول)', value: u ? u.name : '' },
      { key: 'dept', label: 'القسم', value: u ? u.dept : '' },
      { key: 'role', label: 'الصلاحية', type: 'select', options: ROLE_OPTS, value: u ? u.role : 'employee' },
      { key: 'empId', label: 'الموظف المرتبط', hint: '(عشان يسجّل حضوره ويقدّم طلباته)', type: 'select', options: [['', '— بدون —']].concat(emps.map((e) => [e.id, e.name])), value: u ? u.empId : '' },
      { key: 'active', label: 'الحالة', type: 'select', options: [['نعم', 'فعّال'], ['لا', 'موقوف']], value: u ? u.active || 'نعم' : 'نعم' },
      ...(u ? [] : [{ key: 'pin', label: 'الرقم السري', hint: '(4–8 أرقام)', type: 'text', inputmode: 'numeric', dir: 'ltr', value: genPin() }]),
    ],
    onInput: (v, { form }) => {
      if (!u && v.empId && !$('#f_name', form).dataset.touched) { const e = empById(v.empId); if (e) { $('#f_name', form).value = e.name; if (!$('#f_dept', form).value) $('#f_dept', form).value = e.dept || ''; } }
    },
    onSave: async (v) => {
      if (!v.name) throw new Error('اكتب الاسم');
      if (!u && !/^\d{4,8}$/.test(v.pin)) throw new Error('الرقم السري 4–8 أرقام');
      await act(() => api('save', { table: 'users', record: { id: u ? u.id : '', ...v } }), u ? 'تم الحفظ' : 'تمت إضافة المستخدم');
      if (!u) pinsDlg([[v.name, v.pin]]);
      return !u ? false : true;
    },
  });
}

// ============================================================
//  سجل التعديلات
// ============================================================
PAGES.log = (el) => {
  const q = ui.log.q.trim();
  const rows = (data.log || []).filter((r) => !q || [r.user, r.dept, r.table, r.action, r.details].join(' ').includes(q));
  el.innerHTML = `<div class="page-head"><h1>سجل التعديلات</h1><span class="grow"></span><button class="btn no-print" id="prLog">${ICON.print} طباعة</button>
      <p>كل إضافة أو تعديل أو حذف من أي شخص، مع اسمه وقسمه والوقت (آخر 400 حركة — الكامل بملف Google Sheet).</p></div>
    <div class="toolbar no-print"><input type="search" id="logQ" placeholder="بحث" value="${esc(ui.log.q)}"></div>
    <div class="table-wrap"><table><thead><tr><th>الوقت</th><th>المستخدم</th><th>القسم</th><th>الجدول</th><th>العملية</th><th>التفاصيل</th></tr></thead>
      <tbody>${rows.length ? rows.map((r) => `<tr><td>${stampFmt(r.time)}</td><td><b>${esc(r.user)}</b></td><td>${esc(r.dept)}</td><td>${esc(r.table)}</td><td>${chip(r.action, r.action === 'حذف' ? 'neg' : r.action === 'إضافة' ? 'green' : 'ok')}</td><td style="white-space:normal;max-width:420px;font-size:12.5px">${esc(r.details)}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">ما في سجلات</td></tr>'}</tbody></table></div>`;
  $('#logQ').oninput = (e) => { ui.log.q = e.target.value; render(); };
  $('#prLog').onclick = () => printPage('سجل التعديلات');
};

// ============================================================
//  الإعدادات
// ============================================================
PAGES.settings = (el) => {
  const st = data.settings || [];
  const isMin = (k) => ['accLowMin', 'accHighMin', 'hoursPerDay'].includes(k);
  el.innerHTML = `<div class="page-head"><h1>الإعدادات</h1></div>
    <div class="grid2">
      <section class="card"><h2 class="tab">إعدادات النظام</h2>
        <div class="table-wrap"><table><tbody>${st.map((s) => `<tr><td>${esc(s.label)}</td><td style="width:170px">
          <input type="text" data-set="${esc(s.key)}" value="${esc(isMin(s.key) ? fmtHM(num(s.value)) : s.value)}" ${isMin(s.key) || s.key === 'appUrl' ? 'dir="ltr"' : ''}></td></tr>`).join('')}</tbody></table></div>
        <p style="font-size:13px;color:var(--ink-2)">الأوقات بصيغة ساعات:دقائق (مثل 6:00). أي تغيير بينحفظ لحاله وبيعيد حساب الأرصدة عند الكل.</p>
      </section>
      <div>
        <section class="card"><h2 class="tab">الروابط</h2>
          <ul class="list">
            ${data.sheetUrl ? `<li><div class="t"><b>ملف البيانات على Google Sheets</b><small>كل الجداول: الموظفين، الحضور، الإجازات، الرواتب، المستخدمين، السجل</small></div><a class="btn btn--sm" href="${esc(data.sheetUrl)}" target="_blank" rel="noopener">فتح</a></li>` : ''}
            <li><div class="t"><b>رابط التطبيق للموظفين</b><small dir="ltr" style="text-align:right">${esc(IN_GAS ? settings().appUrl : location.origin + location.pathname)}</small></div><button class="btn btn--sm" id="copyLink">نسخ</button></li>
            <li><div class="t"><b>خادم النظام (Apps Script)</b><small dir="ltr" style="text-align:right;overflow-wrap:anywhere">${esc(apiUrl() || 'داخل Google')}</small></div></li>
          </ul>
        </section>
        <section class="card"><h2 class="tab">نقل البيانات القديمة</h2>
          <p style="font-size:14px;color:var(--ink-2);margin-top:0">استيراد الموظفين والحركات من «نظام الإجازات والمغادرات» السابق (من ملف النسخة الاحتياطية، أو من نسخة Netlify القديمة مباشرة).</p>
          <div class="dlg__actions"><button class="btn" id="impFile">${ICON.download} من ملف نسخة احتياطية</button><button class="btn" id="impOld">من النظام القديم على Netlify</button></div>
        </section>
      </div>
    </div>`;
  $$('[data-set]', el).forEach((inp) => {
    inp.onchange = () => {
      const k = inp.dataset.set;
      let v = inp.value.trim();
      if (isMin(k)) { const m = parseHM(v); if (!Number.isFinite(m)) { toast('الصيغة 6:00'); return; } v = m; }
      else if (!['companyName', 'workStart', 'workEnd', 'appUrl'].includes(k)) { if (!Number.isFinite(Number(v))) { toast('لازم رقم'); return; } v = Number(v); }
      act(() => api('save', { table: 'settings', record: { key: k, value: v } }), 'تم حفظ الإعداد');
    };
  });
  $('#copyLink').onclick = () => { const u = IN_GAS ? settings().appUrl : location.origin + location.pathname; if (navigator.clipboard && u) navigator.clipboard.writeText(u).then(() => toast('تم نسخ الرابط')); };
  const doImport = async (obj) => {
    if (!obj || !Array.isArray(obj.employees)) throw new Error('الملف مش نسخة احتياطية من نظام الإجازات');
    if (!confirm(`استيراد ${obj.employees.length} موظف و ${(obj.moves || []).length} حركة؟ (الموظفين الموجودين بنفس الاسم ما بيتكرروا)`)) return;
    await act(() => api('importLegacy', { data: { employees: obj.employees, moves: obj.moves || [], settings: obj.settings } }), (r) => `تم استيراد ${r.employees} موظف و ${r.moves} حركة`);
  };
  $('#impFile').onclick = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    try { await doImport(JSON.parse(await f.text())); } catch (e) { toast(e.message || 'الملف غير صالح'); }
  };
  $('#impOld').onclick = async () => {
    try {
      const key = prompt('مفتاح الوصول للنظام القديم (إذا ما في، اتركه فاضي):') || '';
      const r = await fetch('/api/data', { headers: { 'x-access-key': key }, cache: 'no-store' });
      if (!r.ok) throw new Error(r.status === 401 ? 'المفتاح غلط' : 'ما لقيت بيانات النظام القديم على هذا الموقع');
      await doImport(await r.json());
    } catch (e) { toast(e.message); }
  };
};

// صفحة «المزيد» للموبايل
PAGES.more = (el) => {
  const rest = pages().slice(4);
  el.innerHTML = `<div class="page-head"><h1>المزيد</h1></div><section class="card"><ul class="list">
    ${rest.map(([id, l, ic]) => `<li><a href="#${id}" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;font-weight:600;flex:1">${ic.replace('<svg', '<svg width="20" height="20"')} ${l}</a></li>`).join('')}
    <li><button class="btn" id="moreAcc" style="flex:1">${ICON.key} حسابي والرقم السري</button></li>
    ${!isStandalone() ? `<li><button class="btn btn--orange" id="moreInst" style="flex:1">${ICON.download} تنزيل التطبيق على جهازك</button></li>` : ''}
  </ul></section>`;
  $('#moreAcc').onclick = accountDlg;
  if ($('#moreInst')) $('#moreInst').onclick = install;
};

function accountDlg() {
  const u = me();
  const b = openDlg(`<h2 class="tab">حسابي</h2>
    <ul class="list"><li><div class="t"><b>${esc(u.name)}</b><small>${esc(u.dept)} · ${esc(u.roleName)}</small></div></li></ul>
    <div class="dlg__actions"><button class="btn" id="chPin">${ICON.key} تغيير الرقم السري</button><button class="btn btn--danger" id="logout">${ICON.out} تسجيل خروج</button><span class="grow"></span><button class="btn btn--primary" data-close>إغلاق</button></div>`);
  $('[data-close]', b).onclick = closeDlg;
  $('#logout', b).onclick = () => { session.clear(); data = null; version = ''; closeDlg(); boot(); };
  $('#chPin', b).onclick = () => formDlg({
    title: 'تغيير الرقم السري',
    fields: [{ key: 'pin', label: 'الرقم السري الجديد (4–8 أرقام)', type: 'password', inputmode: 'numeric', dir: 'ltr' }, { key: 'pin2', label: 'تأكيد', type: 'password', inputmode: 'numeric', dir: 'ltr' }],
    onSave: async (v) => {
      if (!/^\d{4,8}$/.test(v.pin)) throw new Error('4–8 أرقام');
      if (v.pin !== v.pin2) throw new Error('الرقمين مش متطابقين');
      await act(() => api('setPin', { userId: u.id, pin: v.pin }), 'تم تغيير الرقم السري');
    },
  });
}

// ============================================================
//  تسجيل الدخول والتشغيل
// ============================================================
async function loginScreen(msg) {
  clearInterval(pollT);
  $('#root').innerHTML = `<div class="login"><form class="login__card form" id="loginF" novalidate>
      <img src="${LOGO}" alt="خرابيش" onerror="this.hidden=true">
      <h1>نظام الموارد البشرية</h1><p>اختار اسمك واكتب رقمك السري</p>
      <div class="field"><label for="lgUser">الاسم</label><select id="lgUser"><option value="">جارِ التحميل…</option></select></div>
      <div class="field"><label for="lgPin">الرقم السري</label><input type="password" id="lgPin" class="pin" inputmode="numeric" autocomplete="current-password" maxlength="8"></div>
      <p class="form-error" id="lgErr">${esc(msg || '')}</p>
      <button class="btn btn--orange btn--lg btn--block" type="submit">دخول</button>
      ${!isStandalone() ? `<button class="btn btn--block" type="button" id="lgInst">${ICON.download} تنزيل التطبيق على جهازك</button>` : ''}
    </form></div>`;
  if ($('#lgInst')) $('#lgInst').onclick = install;
  try {
    const r = await api('names');
    $('#lgUser').innerHTML = `<option value="">— اختار اسمك —</option>` + r.users.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar')).map((u) => `<option value="${esc(u.id)}">${esc(u.name)}${u.dept ? ' — ' + esc(u.dept) : ''}</option>`).join('');
    try { const last = localStorage.getItem('kh-hr-last'); if (last) $('#lgUser').value = last; } catch { /* */ }
  } catch (e) { $('#lgErr').textContent = 'تعذّر الاتصال بالخادم: ' + e.message; }
  $('#loginF').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#lgErr'); err.textContent = '';
    const userId = $('#lgUser').value; const pin = $('#lgPin').value.trim();
    if (!userId) { err.textContent = 'اختار اسمك'; return; }
    if (!pin) { err.textContent = 'اكتب الرقم السري'; return; }
    const btn = $('button[type=submit]', e.target); btn.disabled = true; btn.textContent = 'جارِ الدخول…';
    try {
      const r = await api('login', { userId, pin });
      session.save(r.token, r.user);
      try { localStorage.setItem('kh-hr-last', userId); } catch { /* */ }
      boot();
    } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'دخول'; }
  };
}

function setupScreen() {
  $('#root').innerHTML = `<div class="login"><form class="login__card form" id="apiF"><img src="${LOGO}" alt="" onerror="this.hidden=true">
    <h1>ربط الخادم</h1><p>الصق رابط Web App من Google Apps Script</p>
    <div class="field"><input type="text" id="apiU" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec"></div>
    <button class="btn btn--orange btn--block" type="submit">حفظ</button></form></div>`;
  $('#apiF').onsubmit = (e) => { e.preventDefault(); const u = $('#apiU').value.trim(); if (/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u)) { setApiUrl(u); boot(); } else toast('الرابط لازم ينتهي بـ /exec'); };
}

async function boot() {
  if (!IN_GAS && !apiUrl()) { setupScreen(); return; }
  if (!session.token) { data = null; loginScreen(); return; }
  const cached = cachedData();
  if (cached && cached.me && session.user && cached.me.id === session.user.id) { data = cached; version = ''; renderShell(); }
  await refresh(true);
  if (!session.token) return;
  if (!data) { loginScreen('تعذّر تحميل البيانات — تأكد من الإنترنت'); return; }
  startPolling();
}

boot();
