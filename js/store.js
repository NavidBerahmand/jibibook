// What the reader leaves on this device: settings, the place in each book, bookmarks, the books to read and those
// finished. One object in localStorage (or in memory where the browser blocks it); each key carries the time it was
// written, so a backup brought from another device never undoes what is newer here.

const KEY = 'br.state';
let state = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

const listeners = new Set();
export const onChange = (f) => listeners.add(f);
export const get = (k, fallback) => state[k]?.v ?? fallback;
export function set(k, v) { state = { ...state, [k]: { v, t: Date.now() } }; save(); }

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
  want: (o) => each(o, num),
  done: (o) => each(o, (x) => typeof x === 'boolean'),
};
export function restore(file) {
  if (file?.app !== 'jibibook' || !plain(file.state)) throw new Error('not a backup');
  for (const [k, check] of Object.entries(CHECK)) {
    const theirs = check(file.state[k]?.v), mine = get(k, {}), out = { ...theirs, ...mine };
    if (k === 'progress') for (const id in theirs) if (theirs[id].at > (mine[id]?.at ?? 0)) out[id] = theirs[id];
    if (k === 'marks' || k === 'highlights') for (const id in theirs) {
      const seen = new Set((mine[id] ?? []).map((m) => m.at));
      out[id] = [...(mine[id] ?? []), ...theirs[id].filter((m) => !seen.has(m.at))];
    }
    // The same day in both: the fuller count of each book, so a file loaded twice adds nothing.
    if (k === 'read') for (const day in theirs) {
      out[day] = { ...theirs[day], ...mine[day] };
      for (const id in theirs[day]) if (theirs[day][id][0] > (mine[day]?.[id]?.[0] ?? 0)) out[day][id] = theirs[day][id];
    }
    set(k, out);
  }
  listeners.forEach((f) => f());
}
