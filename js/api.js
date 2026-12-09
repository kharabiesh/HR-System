// ============================================================
//  api.js — الاتصال بخادم Google Apps Script
// ============================================================
import { API_URL } from './config.js';

const LS_TOKEN = 'kh-hr-token';
const LS_USER = 'kh-hr-user';
const LS_CACHE = 'kh-hr-cache';
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};

export function apiUrl() {
  return ls.get('kh-hr-api') || API_URL || (window.HR_API_URL || '');
}
export function setApiUrl(u) { ls.set('kh-hr-api', u); }

// داخل صفحة Apps Script نفسها: google.script.run — غير هيك: fetch
async function call(body) {
  if (window.google && window.google.script && window.google.script.run) {
    return new Promise((res, rej) => window.google.script.run.withSuccessHandler(res).withFailureHandler(rej).api(body));
  }
  const url = apiUrl();
  if (!url) throw new Error('رابط الخادم مش مضبوط بعد');
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=utf-8' },   // بدون preflight
    body: JSON.stringify(body),
    redirect: 'follow',
    cache: 'no-store',
  });
  if (!r.ok) throw new Error('تعذّر الاتصال بالخادم (' + r.status + ')');
  return r.json();
}

export const session = {
  token: ls.get(LS_TOKEN) || '',
  user: (() => { try { return JSON.parse(ls.get(LS_USER) || 'null'); } catch { return null; } })(),
  save(token, user) { this.token = token; this.user = user; ls.set(LS_TOKEN, token); ls.set(LS_USER, JSON.stringify(user)); },
  clear() { this.token = ''; this.user = null; ls.del(LS_TOKEN); ls.del(LS_USER); ls.del(LS_CACHE); },
};

export class AuthError extends Error {}

export async function api(action, payload = {}) {
  const res = await call({ action, token: session.token, ...payload });
  if (!res || !res.ok) {
    if (res && res.auth) { session.clear(); throw new AuthError(res.error); }
    throw new Error((res && res.error) || 'حصل خطأ');
  }
  return res;
}

export function cachedData() { try { return JSON.parse(ls.get(LS_CACHE) || 'null'); } catch { return null; } }
export function cacheData(d) { ls.set(LS_CACHE, JSON.stringify(d)); }
