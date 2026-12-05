// Cloudflare Worker in front of winkleqr.com's static pages: a cookieless visitor counter, plus the security headers
// GitHub Pages cannot set (HSTS, anti-framing, origin isolation), added to every page it serves.
//
// Daily unique visitors are counted the way privacy-first analytics do it: a SHA-256 of (today's random salt +
// IP + user agent). Older salts and fingerprints are deleted each day, so nothing can be recomputed or linked
// across days, and no IP, cookie or identifier is ever stored. The pages themselves carry no script for this.
//
// Cost: totals come from the per-day `days` table, and the counter image is cached at the edge for five minutes,
// so traffic does not multiply database reads. Set the routes to fail open: if a free-plan limit is reached,
// pages are still served and only counting pauses.
//
// Routes (pages only, so assets never pass through): winkleqr.com/, winkleqr.com/<page>/*, winkleqr.com/stats/*.
// Binding: D1 database as `DB` (schema.sql).

const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse|curl|wget|python|httpclient/i;
const PAGES = new Set(['/', '/app/', '/wifi-qr-code-generator/', '/contact-qr-code-generator/', '/privacy/']);

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/stats/visitors.svg') return cached(request, ctx, async () => counterImage(await totals(env.DB, today())));
    if (pathname === '/stats/' || pathname === '/stats') return statsPage(await history(env.DB));

    const response = await fetch(request);
    if (isPageView(request, response, pathname)) ctx.waitUntil(record(env.DB, request, pathname, today()));
    return withSecurityHeaders(response);
  },
};

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), interest-cohort=()',
};

/** Copies the response with the security headers added; each page's own CSP meta tag still applies alongside. */
export function withSecurityHeaders(response) {
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) secured.headers.set(name, value);
  return secured;
}

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

export function isPageView(request, response, pathname) {
  const purpose = request.headers.get('Sec-Purpose') ?? request.headers.get('Purpose') ?? '';
  return (
    request.method === 'GET' &&
    response.status === 200 &&
    PAGES.has(pathname) &&
    !purpose.includes('prefetch') &&
    !BOT.test(request.headers.get('User-Agent') ?? '')
  );
}

export async function record(db, request, path, day) {
  const salt = await saltFor(db, day);
  const fingerprint = `${salt}|${request.headers.get('CF-Connecting-IP') ?? ''}|${request.headers.get('User-Agent') ?? ''}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
  const hash = [...new Uint8Array(digest).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO visitors (day, hash) VALUES (?, ?)').bind(day, hash),
    db.prepare('INSERT INTO page_views (day, path, views) VALUES (?, ?, 1) ON CONFLICT (day, path) DO UPDATE SET views = views + 1').bind(day, path),
  ]);
}

/** Today's salt, created on the first visit of the day, when older salts and fingerprints are deleted. */
async function saltFor(db, day) {
  const existing = await db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first('salt');
  if (existing) return existing;
  const fresh = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, fresh),
    db.prepare('DELETE FROM salts WHERE day < ?').bind(day),
    db.prepare('DELETE FROM visitors WHERE day < ?').bind(day),
  ]);
  return db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first('salt');
}

export async function totals(db, day) {
  const row = await db
    .prepare('SELECT SUM(visitors) AS total, SUM(CASE WHEN day = ? THEN visitors END) AS today FROM days')
    .bind(day)
    .first();
  return { total: row?.total ?? 0, today: row?.today ?? 0 };
}

export async function history(db) {
  const { results: visitors } = await db
    .prepare('SELECT day, visitors FROM days ORDER BY day DESC LIMIT 30')
    .all();
  const { results: views } = await db
    .prepare('SELECT path, SUM(views) AS views FROM page_views WHERE day >= ? GROUP BY path ORDER BY views DESC')
    .bind(today(new Date(Date.now() - 29 * 864e5)))
    .all();
  return { visitors, views };
}

/** Serves `build()` from the edge cache for five minutes, so the footer counter costs a few reads per hour. */
async function cached(request, ctx, build) {
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await build();
  ctx.waitUntil(cache.put(request, response.clone()));
  return response;
}

const number = (n) => Number(n).toLocaleString('en-US');

export function counterImage({ total, today: todayCount }) {
  const label = `${number(total)} visitors · ${number(todayCount)} today`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="20" role="img" aria-label="${label}">` +
    `<text x="0" y="14" fill="#828993" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="13">${label}</text></svg>`;
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}

export function statsPage({ visitors, views }) {
  const rows = (items, cells) => items.map((item) => `<tr>${cells(item).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Winkle QR stats</title>
<style>body{font:16px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;max-width:560px;margin:32px auto;padding:0 16px;color:#16181c}
h1{font-size:1.5rem}h2{font-size:1.1rem;margin-top:28px}table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid #e6e5e1}
td:last-child{text-align:right;font-variant-numeric:tabular-nums}p{color:#545a63}</style></head><body>
<h1>Winkle QR visitors</h1><p>Unique people per day, counted without cookies or stored IPs. Times are UTC.</p>
<h2>Last 30 days</h2><table>${rows(visitors, (v) => [v.day, number(v.visitors)])}</table>
<h2>Page views, last 30 days</h2><table>${rows(views, (v) => [v.path, number(v.views)])}</table></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
