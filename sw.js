// Service worker — يخلي التطبيق يفتح بسرعة ويتحدّث لحاله
// غيّر رقم الإصدار مع كل نشر: الأجهزة بتجيب النسخة الجديدة تلقائياً بدون حذف التطبيق
const VERSION = 'hr-v1.0.0';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/api.js', 'js/calc.js', 'js/config.js',
  'manifest.json', 'assets/logo-horizontal.svg', 'assets/pattern.jpg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// ملفات التطبيق: من الشبكة أولاً (عشان التحديثات توصل فوراً)، ومن الذاكرة إذا ما في إنترنت
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
