// Readers' reports of mistakes, and the corrections made from them. This Worker (jibibook-fix, at fix.jibibook.com)
// takes a report from the site (js/report.js), gives the site the corrections of a book (js/fixes.js), and holds the
// panel (panel.html, panel.js), where the owner of the site alone corrects the text or turns a report down.
//
// Set on the Worker: DB, a D1 database with the tables of fix.sql; LIMIT and TRIES, two rate limits; and the secret
// PASSWORD, which opens the panel. A new password ends every session. The panel's own files are not on the Worker: it
// hands on those of the site, so they change with a release of the site.

const SITE = 'https://jibibook.com', DAYS = 60, FULL = 5000;  // open reports held before new ones are refused
const OPEN = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
const answer = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const FILES = { '/': ['/worker/panel.html', 'text/html'], '/panel.js': ['/worker/panel.js', 'text/javascript'], '/fixes.js': ['/js/fixes.js', 'text/javascript'] };
async function file([path, type]) {
  const r = await fetch(SITE + path);
  return r.ok ? new Response(r.body, { headers: headers(type) }) : answer({ error: 'site' }, 502);
}
const headers = (type) => ({
  'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src ${SITE}; img-src ${SITE}; connect-src 'self' ${SITE}; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
});

const BOOK = /^[a-z0-9-]{1,60}$/;
const count = (n) => Number.isInteger(n) && n >= 0 && n < 1e7;
const words = (s, most) => typeof s === 'string' && s.trim().length > 0 && s.length <= most;
async function read(request, most) {
  const raw = await request.text();
  if (raw.length > most) throw new Error('too long');
  return JSON.parse(raw);
}

// ---- for the readers
async function report(request, env) {
  const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' });
  if (!success) return answer({ error: 'slow down' }, 429, OPEN);
  const r = await read(request, 8000);
  if (!BOOK.test(r.book) || !count(r.a) || !count(r.b) || r.b < r.a || !count(r.page) || !words(r.text, 1000) || !words(r.note, 1000)) return answer({ error: 'bad' }, 400, OPEN);
  const { meta } = await env.DB.prepare(`INSERT INTO reports (book, a, b, page, text, note, at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM reports WHERE state = 'open') < ${FULL}`)
    .bind(r.book, r.a, r.b, r.page, r.text, r.note.trim(), Date.now()).run();
  return meta.changes ? answer({}, 200, OPEN) : answer({ error: 'full' }, 503, OPEN);
}
const fixes = async (env, book) => (await env.DB.prepare('SELECT id, n, i, was, now FROM fixes WHERE book = ? ORDER BY id').bind(book).all()).results;

// ---- the session: the time it ends, signed with the password
const utf = (s) => new TextEncoder().encode(s);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function sign(env, what) {
  const key = await crypto.subtle.importKey('raw', utf(env.PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, utf(what)));
}
const same = (a, b) => a.length === b.length && crypto.subtle.timingSafeEqual(utf(a), utf(b));
const cookie = (value, age) => ({ 'Set-Cookie': `__Host-in=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
async function inside(request, env) {
  const [, until, seal] = (request.headers.get('Cookie') ?? '').match(/(?:^|; )__Host-in=(\d+)\.([0-9a-f]{64})(?:;|$)/) ?? [];
  return !!until && +until > Date.now() && same(seal, await sign(env, `in ${until}`));
}
async function enter(request, env) {
  const { success } = await env.TRIES.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' });
  if (!success) return answer({ error: 'slow down' }, 429);
  const { password } = await read(request, 1000);
  if (typeof password !== 'string' || !same(await sign(env, `try ${password}`), await sign(env, `try ${env.PASSWORD}`))) return answer({ error: 'wrong' }, 403);
  const until = Date.now() + DAYS * 864e5;
  return answer({}, 200, cookie(`${until}.${await sign(env, `in ${until}`)}`, DAYS * 86400));
}

// ---- for the panel
const STATE = /^(open|fixed|rejected)$/;
const DO = {
  async '/api/reports'(env, { state }) {
    if (!STATE.test(state)) return answer({ error: 'bad' }, 400);
    const [list, counts] = await env.DB.batch([
      env.DB.prepare(`SELECT id, book, a, b, page, text, note, at, done FROM reports WHERE state = ? ORDER BY ${state === 'open' ? 'at' : 'done DESC'} LIMIT 200`).bind(state),
      env.DB.prepare('SELECT state, COUNT(*) AS n FROM reports GROUP BY state'),
    ]);
    return answer({ list: list.results, counts: Object.fromEntries(counts.results.map((c) => [c.state, c.n])) });
  },
  // A line corrected before keeps the text it has in the book's file as its `was`, and what stood before this in `prev`.
  async '/api/fix'(env, { report, book, lines }) {
    const whole = (l) => l && count(l.n) && count(l.i) && words(l.was, 40000) && typeof l.now === 'string' && l.now.length <= 40000
      && l.now.split(' ').length === l.was.split(' ').length && (l.id === undefined || count(l.id));
    if (!count(report) || !BOOK.test(book) || !Array.isArray(lines) || !lines.length || lines.length > 40 || !lines.every(whole)) return answer({ error: 'bad' }, 400);
    const now = Date.now();
    const done = await env.DB.batch([
      ...lines.map((l) => (l.id === undefined
        ? env.DB.prepare('INSERT INTO fixes (book, n, i, was, now, at, report) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(book, l.n, l.i, l.was, l.now, now, report)
        : env.DB.prepare('UPDATE fixes SET prev = now, prev_report = report, now = ?, at = ?, report = ? WHERE id = ? AND book = ? AND was = ?').bind(l.now, now, report, l.id, book, l.was))),
      env.DB.prepare("UPDATE reports SET state = 'fixed', done = ? WHERE id = ? AND book = ?").bind(now, report, book),
    ]);
    return done.every((d) => d.meta.changes) ? answer({}) : answer({ error: 'gone' }, 409);
  },
  async '/api/reject'(env, { report }) {
    if (!count(report)) return answer({ error: 'bad' }, 400);
    await env.DB.prepare("UPDATE reports SET state = 'rejected', done = ? WHERE id = ? AND state = 'open'").bind(Date.now(), report).run();
    return answer({});
  },
  // Back among the open ones, and its correction out of the book. `left` tells that no line held it any more.
  async '/api/undo'(env, { report }) {
    if (!count(report)) return answer({ error: 'bad' }, 400);
    const [gone, back] = await env.DB.batch([
      env.DB.prepare('DELETE FROM fixes WHERE report = ? AND prev IS NULL').bind(report),
      env.DB.prepare('UPDATE fixes SET now = prev, report = prev_report, prev = NULL, prev_report = NULL WHERE report = ? AND prev IS NOT NULL').bind(report),
      env.DB.prepare("UPDATE reports SET state = 'open', done = NULL WHERE id = ?").bind(report),
    ]);
    return answer({ left: !(gone.meta.changes + back.meta.changes) });
  },
};

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url), { method } = request, from = request.headers.get('Origin');
    try {
      const book = pathname.match(/^\/fixes\/([^/]+)$/)?.[1];
      if (book && method === 'GET') return BOOK.test(book) ? answer(await fixes(env, book), 200, OPEN) : answer({ error: 'bad' }, 400, OPEN);
      if (pathname === '/report') {
        if (from !== SITE) return new Response(null, { status: 403 });
        if (method === 'OPTIONS') return new Response(null, { status: 204, headers: OPEN });
        return method === 'POST' ? await report(request, env) : answer({ error: 'bad' }, 405);
      }
      if (method === 'GET') {
        return Object.hasOwn(FILES, pathname) ? await file(FILES[pathname]) : answer({ error: 'bad' }, 404);
      }
      if (method !== 'POST' || from !== origin) return new Response(null, { status: 403 });
      if (!env.PASSWORD || env.PASSWORD.length < 12) return answer({ error: 'not set up' }, 503);
      if (pathname === '/login') return await enter(request, env);
      if (pathname === '/logout') return answer({}, 200, cookie('', 0));
      if (!Object.hasOwn(DO, pathname)) return answer({ error: 'bad' }, 404);
      if (!await inside(request, env)) return answer({ error: 'out' }, 401);
      return await DO[pathname](env, await read(request, 2e6));
    } catch { return answer({ error: 'failed' }, 500, from === SITE ? OPEN : {}); }
  },
};
