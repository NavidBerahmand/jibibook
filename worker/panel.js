// The panel: each report beside the book's own words, which can be corrected here or left as they are. Served by
// worker/fix.js; the way a correction is put into a book is the site's own (js/fixes.js).

import { applyFixes } from '/fixes.js';

const SITE = 'https://jibibook.com', PUNCT = /^[.،:؛!؟)»\]]+$/, AROUND = 14;
const $ = (id) => document.getElementById(id);
const fa = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const day = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });
const el = (tag, cls, text, more) => Object.assign(document.createElement(tag), cls && { className: cls }, text != null && { textContent: text }, more);
let timer;
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 3200); }

class Out extends Error {}
async function ask(path, body = {}) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 401) { enter(); throw new Out(); }
  if (!r.ok) throw Object.assign(new Error(path), { status: r.status });
  return r.json();
}
const failed = (e) => { if (!(e instanceof Out)) { console.error(e); toast(e.status === 409 ? 'متن در این فاصله عوض شده است. صفحه را تازه کنید' : 'نشد. اینترنت را بررسی کنید و دوباره بزنید'); } };

// ---- the books, as the readers have them now
const json = async (url) => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url); return r.json(); };
const files = {};
let titles = null;
async function bookOf(id) {
  const [text, fixes] = await Promise.all([files[id] ??= json(`${SITE}/library/${id}/text.json`).catch((e) => { delete files[id]; throw e; }), json(`/fixes/${id}`)]);
  const file = (l) => (Array.isArray(l) ? l[0] : l);
  for (const [lines, i, l] of text.unfixed ?? []) lines[i] = l;
  text.unfixed = [];
  const raw = text.pages.map((p) => p.lines.map(file)), took = applyFixes(text, fixes), words = [];
  text.pages.forEach((p, x) => p.lines.forEach((l, i) => file(l).split(' ').forEach((t, w) => words.push({ x, n: p.n, i, w, t }))));
  return { id, raw, took, words };
}
const plain = (t) => t.replaceAll('\u00a0', ' ');
function say(words) {
  let s = '';
  for (const { t } of words) if (t) s += (s && !PUNCT.test(t) ? ' ' : '') + plain(t);
  return s;
}
// Where the reported words stand: at their own count, or, if the text has moved since, at the nearest place that reads the same.
const letters = (s) => s.replace(/[\s\u00a0]/g, '');
function find({ words }, r) {
  const long = r.b - r.a, reads = (a) => a >= 0 && a + long < words.length && letters(say(words.slice(a, a + long + 1))).slice(0, 900) === letters(r.text).slice(0, 900);
  for (let d = 0; d < 6000; d++) for (const a of [r.a + d, r.a - d]) if (reads(a)) return { a, b: a + long, sure: true };
  const a = Math.min(r.a, words.length - 1);
  return { a, b: Math.min(r.b, words.length - 1), sure: false };
}

// ---- from the words typed to the lines of the book. Every new word goes to one of the old places, in order: a word that
// stayed keeps its own, and those between two that stayed share the places between them. A full stop has a place of its
// own in some books, but is written against its word.
export function settle(old, typed) {
  const a = [], out = old.map(() => []);
  old.forEach((t, k) => {
    if (a.length && t && PUNCT.test(t)) { const w = a.at(-1); w.s += t; w.at.push([k, t]); return; }
    for (const s of plain(t).split(' ')) if (s) a.push({ s, at: [[k, s]] });
  });
  const b = typed.replace(/\s+(?=[.،:؛!؟)»\]]+(\s|$))/g, '').split(/[\s\u00a0]+/).filter(Boolean);
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i].s === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  let i = 0, j = 0, gone = [], come = [], last = -1;
  const share = (next) => {
    const free = [...new Set(gone.flatMap((w) => w.at.map(([k]) => k)))].filter((k) => k !== last && k !== next);
    const to = free.length ? free : [last >= 0 ? last : next < old.length ? next : 0];
    come.forEach((s, n) => out[to[Math.min(n, to.length - 1)]].push(s));
    gone = []; come = [];
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].s === b[j]) {
      share(a[i].at[0][0]);
      for (const [k, s] of a[i].at) { out[k].push(s); last = k; }
      i++; j++;
    } else if (j >= b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) gone.push(a[i++]);
    else come.push(b[j++]);
  }
  share(old.length);
  return out.map((s) => s.join('\u00a0'));
}
function linesOf(book, a, b, typed) {
  const part = book.words.slice(a, b + 1), next = settle(part.map((w) => w.t), typed), lines = new Map();
  part.forEach((w, k) => { if (next[k] !== w.t) lines.set(`${w.x}/${w.i}`, w); });
  return [...lines.values()].map(({ x, n, i }) => {
    const now = book.words.map((w, k) => (w.x === x && w.i === i ? (k >= a && k <= b ? next[k - a] : w.t) : null)).filter((t) => t !== null).join(' ');
    return { id: book.took.get(`${n}/${i}`)?.id, n, i, was: book.raw[x][i], now };
  });
}

// ---- the cards
async function card(r, state) {
  const box = el('article', 'card'), acts = el('div', 'acts');
  const link = el('a', '', `صفحهٔ ${fa(r.page)}`, { href: `${SITE}/book/${r.book}?k=${r.a}`, target: '_blank', rel: 'noopener' });
  const meta = el('p', 'meta');
  meta.append(link, ` · ${day.format(r.at)}`);
  box.append(el('h2', '', titles[r.book] ?? r.book), meta);
  const button = (text, cls, f) => {
    const x = el('button', cls, text, { type: 'button' });
    x.addEventListener('click', async () => {
      const all = [...acts.querySelectorAll('button')];
      all.forEach((y) => { y.disabled = true; });
      try { await f(); } catch (e) { failed(e); } finally { all.forEach((y) => { y.disabled = false; }); }
    });
    acts.append(x);
  };
  const note = [el('span', 'cap', 'نوشتهٔ خواننده'), el('p', 'say', r.note)];
  if (state !== 'open') {
    box.append(el('p', 'context', r.text), ...note, acts);
    button('برگرداندن به تازه‌ها', '', async () => {
      const { left } = await ask('/api/undo', { report: r.id });
      toast(state === 'fixed' && left ? 'گزارش برگشت، ولی متن دیگر با این گزارش عوض نمی‌شود. از همان‌جا دوباره اصلاحش کنید' : 'برگشت');
      show(state);
    });
    return box;
  }
  let book;
  try { book = await bookOf(r.book); } catch { book = null; }
  if (!book) box.append(el('p', 'context', r.text), ...note, el('span', 'cap', 'متن این کتاب باز نشد'));
  else {
    const { a, b, sure } = find(book, r), from = Math.max(0, a - AROUND), to = Math.min(book.words.length - 1, b + AROUND);
    const context = el('p', 'context');
    context.append('… ', say(book.words.slice(from, a)), ' ', el('mark', '', say(book.words.slice(a, b + 1))), ' ', say(book.words.slice(b + 1, to + 1)), ' …');
    const cap = el('label', 'cap', 'متن کتاب. همین‌جا درستش کنید'), field = el('textarea', '', say(book.words.slice(from, to + 1)), { id: `f${r.id}` });
    cap.htmlFor = field.id;
    const first = field.value;
    box.append(context, ...(sure ? [] : [el('p', 'meta', `متن کتاب بعد از این گزارش عوض شده است. خواننده این را انتخاب کرده بود: ${r.text}`)]), ...note, cap, field);
    button('اصلاح', 'main', async () => {
      // The book as it is by now: another report of the same line may have been dealt with since this card was drawn.
      const now = await bookOf(r.book);
      if (say(now.words.slice(from, to + 1)) !== first) { box.replaceWith(await card(r, state)); toast('این جای متن تازه عوض شده است. دوباره ببینید'); return; }
      if (field.value.trim() === first) { toast('هنوز چیزی را در متن عوض نکرده‌اید'); return; }
      if (!field.value.trim()) { toast('متن خالی است'); return; }
      const lines = linesOf(now, from, to, field.value);
      if (!lines.length) { toast('هنوز چیزی را در متن عوض نکرده‌اید'); return; }
      await ask('/api/fix', { report: r.id, book: r.book, lines });
      toast('اصلاح شد و روی سایت است');
      gone(box);
    });
  }
  button('رد', '', async () => { await ask('/api/reject', { report: r.id }); toast('رد شد'); gone(box); });
  box.append(acts);
  return box;
}

// ---- the screen
const tabs = [...document.querySelectorAll('[data-state]')], NAMES = Object.fromEntries(tabs.map((t) => [t.dataset.state, t.textContent]));
let counts = {}, turn = 0;
const paint = () => tabs.forEach((t) => { const n = counts[t.dataset.state]; t.textContent = NAMES[t.dataset.state] + (n ? ` (${fa(n)})` : ''); });
function gone(box) {
  box.remove();
  if ($('list').children.length) { counts.open--; paint(); } else show('open');
}
async function show(state) {
  const mine = ++turn;
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.state === state)));
  try {
    titles ??= Object.fromEntries((await json(`${SITE}/library/index.json`)).map((b) => [b.id, b.title]));
    const got = await ask('/api/reports', { state });
    if (mine !== turn) return;
    counts = got.counts;
    paint();
    $('in').hidden = true; $('panel').hidden = false;
    $('list').replaceChildren(...(got.list.length ? [] : [el('p', 'empty', state === 'open' ? 'گزارش تازه‌ای نیست' : 'چیزی این‌جا نیست')]));
    for (const r of got.list) { const c = await card(r, state); if (mine !== turn) return; $('list').append(c); }
  } catch (e) { failed(e); }
}
tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.state)));

function enter() { turn++; $('panel').hidden = true; $('list').replaceChildren(); $('in').hidden = false; $('password').focus(); }
$('in').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await ask('/login', { password: $('password').value }); $('password').value = ''; show('open'); } catch (x) {
    toast({ 403: 'رمز درست نیست', 429: 'چند بار پشت هم زدید. یک دقیقه صبر کنید', 503: 'رمز هنوز روی سرور گذاشته نشده، یا کوتاه‌تر از ۱۲ حرف است' }[x.status] ?? 'نشد. اینترنت را بررسی کنید');
  }
});
$('out').addEventListener('click', async () => { try { await ask('/logout'); enter(); } catch (e) { failed(e); } });
show('open');
