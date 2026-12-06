// The reader's per-person state: settings, where each book was left, bookmarks and highlights. Kept on the device
// (localStorage, or memory where the viewer blocks it) and, when the artifact viewer offers db, in the person's
// private document there too, so a phone and a desktop read on from the same place. Each key carries its own time,
// and the newer copy of a key wins.

const KEY = 'br.state';
let memory = null;
const loadLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return memory ?? {}; } };
const saveLocal = (s) => { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

let state = loadLocal();
const listeners = new Set();
export const get = (k, fallback) => state[k]?.v ?? fallback;
export const onChange = (f) => listeners.add(f);

export function set(k, v) {
  state = { ...state, [k]: { v, t: Date.now() } };
  saveLocal(state);
  push();
}

// ---- the person's db document, data/users/<id>/reader
let ref = null, writing = false, again = false, timer = null;
function push() {
  if (!ref) return;
  clearTimeout(timer);
  timer = setTimeout(flush, 900);  // one write per pause, not one per tap
}
async function flush() {
  if (writing) { again = true; return; }
  writing = true;
  try { await ref.set(JSON.parse(JSON.stringify(state))); } catch {}
  writing = false;
  if (again) { again = false; flush(); }
}
function merge(remote) {
  let changed = false, newer = false;
  const next = { ...state };
  for (const [k, r] of Object.entries(remote ?? {})) {
    if (!r || typeof r.t !== 'number') continue;
    if (!next[k] || r.t > next[k].t) { next[k] = r; changed = true; }
  }
  for (const [k, l] of Object.entries(state)) if (!remote?.[k] || l.t > remote[k].t) newer = true;
  if (changed) { state = next; saveLocal(state); listeners.forEach((f) => f()); }
  if (newer) push();
}

(async () => {
  try {
    for (let i = 0; i < 25 && !window.claude?.use; i++) await new Promise((r) => setTimeout(r, 200));  // the viewer may attach it late
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    ref = db.collection(`data/users/${id}`).doc('reader');
    ref.onSnapshot((snap) => { if (!snap.metadata.hasPendingWrites) merge(snap.exists ? snap.data() : {}); }, () => { ref = null; });
  } catch { ref = null; }
})();
