// What the reader leaves on this device: settings, the place in each book, bookmarks, the books to read and those
// finished. One object in localStorage (or in memory where the browser blocks it); each key carries the time it was
// written, so a backup brought from another device never undoes what is newer here.
//
// What a reader may also keep in their own Google Drive (sync.js) carries a time for each single entry as well, a
// bookmark or the place in one book, removed ones included: two devices are brought together entry by entry, and what
// was deleted on one does not come back from the other.

const KEY = 'br.state';
let state = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

const listeners = new Set(), writes = new Set();
export const onChange = (f) => listeners.add(f);
// Told of every change made here to what is synced, not of those that came from another device.
export const onWrite = (f) => writes.add(f);
export const get = (k, fallback) => state[k]?.v ?? fallback;
const put = (k, v) => { state = { ...state, [k]: { v, t: Date.now() } }; };
export function set(k, v) {
  const mine = k in LISTS || k === 'read';
  if (k === 'read') count(get('read', {}), v); else if (mine) stamp(k, get(k, {}), v);
  put(k, v);
  save();
  if (mine || k === 'settings') writes.forEach((f) => f());
}

// ---- backup: all of it as one file
export const backup = () => ({ app: 'jibibook', v: 1, at: new Date().toISOString(), state });

const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = Number.isFinite;
const ID = /^[\w-]{1,60}$/;
const each = (o, ok) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([id, x]) => ID.test(id) && ok(x)));
// Only well-formed entries are taken in, so a damaged file cannot break the pages that show them.
const CHECK = {
  progress: (o) => each(o, (x) => plain(x) && num(x.k) && num(x.frac) && num(x.at)
    && ['say', 'ch'].every((f) => x[f] === undefined || typeof x[f] === 'string') && (x.left === undefined || num(x.left))),
  marks: (o) => each(o, (x) => Array.isArray(x) && x.every((m) => plain(m) && num(m.k) && num(m.at) && num(m.page) && typeof m.text === 'string')),
  highlights: (o) => each(o, (x) => Array.isArray(x) && x.every((h) => plain(h) && num(h.a) && num(h.b) && num(h.at) && num(h.page) && /^(yellow|green|blue|pink)$/.test(h.color) && typeof h.text === 'string'
    && typeof h.id === 'string' && (h.note === undefined || typeof h.note === 'string'))),
  read: (o) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([day]) => /^\d{4}-\d\d-\d\d$/.test(day))
    .map(([day, books]) => [day, each(books, (x) => Array.isArray(x) && x.length === 2 && x.every((n) => num(n) && n >= 0))])),
  goal: (o) => (plain(o) && num(o.min) && o.min >= 5 && o.min <= 240 ? { min: Math.round(o.min) } : {}),
  paper: (o) => each(o, (x) => Array.isArray(x) && x.every((p) => plain(p) && num(p.at) && num(p.min) && p.min > 0 && p.min <= 600)),
  want: (o) => each(o, num),
  away: (o) => each(o, num),
  done: (o) => each(o, (x) => typeof x === 'boolean'),
};
export function restore(file) {
  if (file?.app !== 'jibibook' || !plain(file.state)) throw new Error('not a backup');
  for (const [k, check] of Object.entries(CHECK)) {
    const theirs = check(file.state[k]?.v), mine = get(k, {}), out = { ...theirs, ...mine };
    if (k === 'progress') for (const id in theirs) if (theirs[id].at > (mine[id]?.at ?? 0)) out[id] = theirs[id];
    if (['marks', 'highlights', 'paper'].includes(k)) for (const id in theirs) {
      const seen = new Set((mine[id] ?? []).map((m) => m.at));
      out[id] = [...(mine[id] ?? []), ...theirs[id].filter((m) => !seen.has(m.at))];
    }
    if (k === 'read') { recount(theirs, partsIn(file.state.parts?.v)); continue; }
    set(k, out);
  }
  tell();
}
const tell = () => listeners.forEach((f) => f());

// ---- one entry at a time, for sync. An entry is named by its list, its book and, where a book has many, its own id.
const LISTS = {
  progress: null, want: null, away: null, done: null, goal: null,
  marks: (m) => m.at, paper: (p) => p.at, highlights: (h) => h.id,
};
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
// The entries of a list, as name -> value.
function entries(k, o) {
  const own = LISTS[k], out = {};
  for (const [id, x] of Object.entries(o)) if (own) for (const y of x) out[`${k}/${id}/${own(y)}`] = y; else out[`${k}/${id}`] = x;
  return out;
}
// When an entry was last changed. Those from before sync have no time kept; most carry one of their own.
const timeOf = (name, x) => get('stamps', {})[name] ?? (x === undefined ? 0 : typeof x === 'number' ? x || 1 : x.at ?? 1);

function stamp(k, was, now) {
  const own = LISTS[k], stamps = { ...get('stamps', {}) };
  for (const id of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (was[id] === now[id]) continue;  // each write copies its list, so an untouched book is the same object
    const at = (o) => (id in o ? entries(k, { [id]: o[id] }) : {}), a = at(was), b = at(now);
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (k === 'progress' && b[name]) {
        // A book only opened has not been read on, and must not win over the place it has on another device.
        if (a[name]?.k === b[name].k) { stamps[name] ??= a[name].at; continue; }
        if (!a[name] && !b[name].k) { stamps[name] ??= 1; continue; }
      }
      if (name in a && name in b && same(a[name], b[name])) continue;
      stamps[name] = Math.max(k === 'progress' && b[name] ? b[name].at : Date.now(), (stamps[name] ?? 0) + 1);
    }
  }
  put('stamps', stamps);
}

// ---- reading time. Two devices each count their own, and the total is the sum, so each device's share is kept apart:
// { from, by: { device: { 'day/book': [seconds, words] } } }. `from` is when the counts were last cleared. What was
// counted before sync, or came in a backup without shares, belongs to no device and is under ''.
const device = () => get('device') ?? (put('device', Math.random().toString(36).slice(2, 10)), get('device'));
const flat = (read) => Object.fromEntries(Object.entries(read).flatMap(([day, books]) => Object.entries(books).map(([id, x]) => [`${day}/${id}`, x])));
const parts = () => get('parts') ?? { from: 0, by: { '': flat(get('read', {})) } };
const fuller = (a, b) => (a && b ? [Math.max(a[0], b[0]), Math.max(a[1], b[1])] : a ?? b);
function count(was, now) {
  const a = flat(was), b = flat(now), p = parts(), me = device();
  if (Object.keys(a).some((k) => !(k in b))) { put('parts', { from: Date.now(), by: { [me]: b } }); return; }  // cleared
  const own = { ...p.by[me] };
  for (const k in b) if (!same(a[k], b[k])) own[k] = [0, 1].map((i) => Math.max(0, (own[k]?.[i] ?? 0) + b[k][i] - (a[k]?.[i] ?? 0)));
  put('parts', { from: p.from, by: { ...p.by, [me]: own } });
}
function sumUp({ by }) {
  const out = {};
  for (const share of Object.values(by)) for (const [name, [s, w]] of Object.entries(share)) {
    const [day, id] = name.split('/'), x = ((out[day] ??= {})[id] ??= [0, 0]);
    x[0] += s; x[1] += w;
  }
  return out;
}
function together(a, b) {
  const by = { ...a };
  for (const d in b) { by[d] = { ...a[d] }; for (const k in b[d]) by[d][k] = fuller(by[d][k], b[d][k]); }
  return by;
}
// A backup's counts, taken in so that a file loaded twice adds nothing: share by share, or, from a file without
// shares, the fuller count of each day.
function recount(theirs, shares) {
  const p = parts();
  let by = p.by;
  if (shares) by = together(by, shares.by);
  else {
    const mine = flat(get('read', {})), rest = { ...by[''] };
    for (const [k, x] of Object.entries(flat(theirs))) if (x[0] > (mine[k]?.[0] ?? 0)) rest[k] = x.map((n, i) => (rest[k]?.[i] ?? 0) + Math.max(0, n - (mine[k]?.[i] ?? 0)));
    by = { ...by, '': rest };
  }
  put('parts', { from: p.from, by });
  put('read', sumUp({ by }));
  save();
  writes.forEach((f) => f());
}
function partsIn(p) {
  if (!plain(p) || !num(p.from) || !plain(p.by)) return null;
  const by = {};
  for (const [d, share] of Object.entries(p.by)) if (/^[a-z0-9]{0,12}$/.test(d) && plain(share)) {
    by[d] = Object.fromEntries(Object.entries(share).filter(([k, x]) => /^\d{4}-\d\d-\d\d\/[\w-]{1,60}$/.test(k) && Array.isArray(x) && x.length === 2 && x.every((n) => num(n) && n >= 0)));
  }
  return { from: p.from, by };
}

// ---- the reading settings, font and colours and the rest, one set for each kind of device: what suits a phone does not
// suit a desk. { kind: [time, settings] }; this device's own set is the one under 'settings', the others are only held.
const primitive = (x) => x === null || ['string', 'number', 'boolean'].includes(typeof x);
const kindsIn = (o) => Object.entries(plain(o) ? o : {}).filter(([k, x]) => /^[a-z]+(-[a-z\d]+)?$/.test(k) && Array.isArray(x) && num(x[0]) && plain(x[1]) && Object.values(x[1]).every(primitive));
let kind = 'desktop';
export const setKind = (k) => { kind = k; };
const kinds = () => ({ ...get('kinds', {}), ...(state.settings && { [kind]: [state.settings.t, state.settings.v] }) });
// On a device just connected (`first`) the set saved for its kind wins, though something may have been changed here
// before connecting: that is how a reader finds their own settings again after installing the app anew.
function mergeKinds(file, first) {
  const held = kinds();
  let changed = false;
  for (const [k, [t, x]] of kindsIn(file)) {
    const [mine, own] = held[k] ?? [-1];
    if (!(first && k === kind) && (t < mine || (t === mine && JSON.stringify(x) <= JSON.stringify(own)))) continue;
    held[k] = [t, x];
    if (k !== kind || same(x, own)) continue;
    state = { ...state, settings: { v: x, t } };
    changed = true;
  }
  put('kinds', held);
  return changed;
}

// ---- the whole of it as the file kept in the reader's Drive: each entry with its time, a removed one with its time alone
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
export function pack() {
  const items = {};
  for (const [name, t] of Object.entries(get('stamps', {}))) items[name] = [t];
  for (const k of Object.keys(LISTS)) for (const [name, x] of Object.entries(entries(k, get(k, {})))) items[name] = [timeOf(name, x), x];
  const { from, by } = parts();
  return { app: 'jibibook-sync', v: 1, kinds: sorted(kinds()), items: sorted(items), read: { from, by: sorted(Object.fromEntries(Object.entries(by).map(([d, x]) => [d, sorted(x)]))) } };
}
// Takes in such a file. `since`, if given, holds the times the places in books had when the app was opened: a place that
// another device left later than that wins over a page turned here while the file was still on its way.
// Answers whether anything here changed.
export function merge(file, since, first) {
  if (file?.app !== 'jibibook-sync' || file.v !== 1 || !plain(file.items)) throw new Error('not a sync file');
  const mine = pack().items, lists = Object.fromEntries(Object.keys(LISTS).map((k) => [k, {}])), stamps = {};
  for (const name of new Set([...Object.keys(mine), ...Object.keys(file.items)])) {
    const [k, id, own, more] = name.split('/');
    if (!(k in LISTS) || !ID.test(id ?? '') || !!LISTS[k] !== (own !== undefined) || more !== undefined) continue;
    const a = mine[name] ?? [0], b = known(k, id, own, file.items[name]) ?? [0];
    const [t, x] = wins(b, a, k === 'progress' && since ? since[name] ?? 0 : undefined) ? b : a;
    stamps[name] = t;
    if (x === undefined) continue;
    if (LISTS[k]) (lists[k][id] ??= []).push(x); else lists[k][id] = x;
  }
  let changed = false;
  for (const [k, o] of Object.entries(lists)) {
    if (same(sorted(entries(k, o)), sorted(entries(k, get(k, {}))))) continue;
    if (LISTS[k]) for (const id in o) o[id].sort((x, y) => x.at - y.at);
    put(k, o);
    changed = true;
  }
  put('stamps', stamps);
  if (mergeKinds(file.kinds, first)) changed = true;
  const p = parts(), q = partsIn(file.read);
  if (q) {
    const next = q.from > p.from ? q : q.from < p.from ? p : { from: p.from, by: together(p.by, q.by) };
    put('parts', next);
    const read = sumUp(next);
    if (!same(sorted(flat(read)), sorted(flat(get('read', {}))))) { put('read', read); changed = true; }
  }
  save();
  if (changed) tell();
  return changed;
}
// An entry of the file, if it is well formed.
function known(k, id, own, e) {
  if (!Array.isArray(e) || !num(e[0])) return null;
  if (e.length < 2) return [e[0]];
  const x = CHECK[k]({ [id]: LISTS[k] ? [e[1]] : e[1] })[id];
  if (x === undefined || (LISTS[k] && String(LISTS[k](x[0])) !== own)) return null;
  return [e[0], LISTS[k] ? x[0] : x];
}
// Whether b is to be taken over a. Every device has to answer alike, whichever of the two is its own.
function wins([tb, b], [ta, a], since) {
  if (since !== undefined && tb > since) return true;
  if (tb !== ta) return tb > ta;
  if (a === undefined || b === undefined) return b !== undefined;
  if (a.at !== b.at) return b.at > a.at;
  return JSON.stringify(b) > JSON.stringify(a);
}
export const places = () => Object.fromEntries(Object.entries(entries('progress', get('progress', {}))).map(([name, x]) => [name, timeOf(name, x)]));
