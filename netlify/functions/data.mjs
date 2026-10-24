// ============================================================
//  Netlify Function: /api/data
//  تحفظ كل بيانات الموقع على Netlify Blobs (قاعدة بيانات مجانية مدمجة)
//  عشان أي جهاز يفتح الرابط يشوف نفس البيانات.
//
//  اختياري: لحماية البيانات أضف متغير بيئة باسم ACCESS_KEY
//  من Netlify > Site configuration > Environment variables
//  وبعدها اكتب نفس المفتاح بالموقع من صفحة الإعدادات.
// ============================================================
import { getStore } from '@netlify/blobs';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export default async (req) => {
  const key = process.env.ACCESS_KEY;
  if (key && req.headers.get('x-access-key') !== key) return json({ error: 'unauthorized' }, 401);

  const store = getStore({ name: 'leave-tracker', consistency: 'strong' });

  if (req.method === 'GET') {
    const data = await store.get('state', { type: 'json' });
    return json(data ?? null);
  }

  if (req.method === 'PUT') {
    let body;
    try { body = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }
    if (!body || !Array.isArray(body.employees) || !Array.isArray(body.moves) || typeof body.settings !== 'object') {
      return json({ error: 'invalid data' }, 400);
    }
    // نسخة احتياطية يومية تلقائية
    const day = new Date().toISOString().slice(0, 10);
    await store.setJSON(`backup/${day}`, body);
    await store.setJSON('state', body);
    return json({ ok: true, savedAt: new Date().toISOString() });
  }

  return json({ error: 'method not allowed' }, 405);
};

export const config = { path: '/api/data' };
