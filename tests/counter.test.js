import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { isPageView, record, totals, history, counterImage, statsPage, today, withSecurityHeaders } from '../worker/counter.js';

/** The slice of Cloudflare's D1 API the worker uses, backed by an in-memory SQLite with the real schema. */
function d1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
  const statement = (sql, params = []) => ({
    bind: (...values) => statement(sql, values),
    first: async (column) => {
      const row = sqlite.prepare(sql).get(...params);
      return column ? row?.[column] ?? null : row ?? null;
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
    run: async () => sqlite.prepare(sql).run(...params),
  });
  return { sqlite, prepare: (sql) => statement(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };
}

const visit = (ip, agent = 'Mozilla/5.0 (iPhone)') =>
  new Request('https://winkleqr.com/', { headers: { 'CF-Connecting-IP': ip, 'User-Agent': agent } });

test('counts each person once per day, and again on a new day', async () => {
  const db = d1();
  await record(db, visit('1.1.1.1'), '/', '2026-12-06');
  await record(db, visit('1.1.1.1'), '/app/', '2026-12-06');
  await record(db, visit('2.2.2.2'), '/', '2026-12-06');
  assert.deepEqual(await totals(db, '2026-12-06'), { total: 2, today: 2 });

  await record(db, visit('1.1.1.1'), '/', '2026-12-07');
  assert.deepEqual(await totals(db, '2026-12-07'), { total: 3, today: 1 });
});

test('stores no IP and keeps only today\'s salt and fingerprints, so days cannot be linked', async () => {
  const db = d1();
  await record(db, visit('203.0.113.9'), '/', '2026-12-06');
  const yesterday = db.sqlite.prepare('SELECT hash FROM visitors').get().hash;
  await record(db, visit('203.0.113.9'), '/', '2026-12-07');
  const rows = db.sqlite.prepare('SELECT * FROM visitors').all();
  assert.ok(!JSON.stringify(rows).includes('203.0.113.9'));
  assert.deepEqual(rows.map((r) => r.day), ['2026-12-07']);
  assert.notEqual(rows[0].hash, yesterday, 'the same person gets an unrelated fingerprint each day');
  assert.deepEqual(db.sqlite.prepare('SELECT day FROM salts').all().map((r) => r.day), ['2026-12-07']);
  assert.deepEqual(db.sqlite.prepare('SELECT day, visitors FROM days ORDER BY day').all().map((r) => [r.day, r.visitors]), [['2026-12-06', 1], ['2026-12-07', 1]]);
});

test('page views are counted per page', async () => {
  const db = d1();
  for (const path of ['/', '/app/', '/app/', '/wifi-qr-code-generator/']) await record(db, visit('1.1.1.1'), path, today());
  const { views, visitors } = await history(db);
  assert.deepEqual({ ...views[0] }, { path: '/app/', views: 2 });
  assert.equal(visitors[0].visitors, 1);
});

test('only real page views by people are recorded', () => {
  const ok = new Response('', { status: 200 });
  const page = (headers = {}) => new Request('https://winkleqr.com/', { headers: { 'User-Agent': 'Mozilla/5.0', ...headers } });
  assert.equal(isPageView(page(), ok, '/'), true);
  assert.equal(isPageView(page({ 'User-Agent': 'Googlebot/2.1' }), ok, '/'), false);
  assert.equal(isPageView(page({ 'Sec-Purpose': 'prefetch' }), ok, '/'), false);
  assert.equal(isPageView(page(), new Response('', { status: 404 }), '/'), false);
  assert.equal(isPageView(page(), ok, '/assets/css/base.css'), false);
});

test('the footer counter is a small SVG with readable numbers', async () => {
  const response = counterImage({ total: 12345, today: 67 });
  assert.equal(response.headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
  assert.match(await response.text(), /12,345 visitors · 67 today/);
});

test('the stats page is unindexed and shows the numbers', async () => {
  const html = await statsPage({ visitors: [{ day: '2026-12-06', visitors: 1200 }], views: [{ path: '/app/', views: 900 }] }).text();
  assert.match(html, /noindex/);
  assert.match(html, /2026-12-06<\/td><td>1,200/);
  assert.match(html, /\/app\/<\/td><td>900/);
});

test('pages get the security headers GitHub Pages cannot set, and keep their own', async () => {
  const page = withSecurityHeaders(new Response('<p>hi</p>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('Content-Type'), 'text/html');
  assert.match(page.headers.get('Strict-Transport-Security'), /max-age=31536000/);
  assert.equal(page.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(page.headers.get('Cross-Origin-Opener-Policy'), 'same-origin');
  assert.match(page.headers.get('Permissions-Policy'), /camera=\(self\)/);
  assert.equal(await page.text(), '<p>hi</p>');
});
