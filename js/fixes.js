// Corrections made in the panel (worker/fix.js, at fix.jibibook.com) that the book's own file does not hold yet. A
// reader's report is sent there (js/report.js); what is set right shows in the book the next time it is opened, and the
// workshop writes it into library/<id>/text.json now and then. The panel uses this file too.
//
// A correction is one line of the print: { id, n, i, was, now }, line i of page n. The places in a book, its highlights
// and its bookmarks are counts of words, so `now` always splits into as many as `was`: a word cut in two is held
// together by a no-break space, and one taken away leaves an empty word behind.

export const HOST = 'https://fix.jibibook.com';
const textIn = (l) => (Array.isArray(l) ? l[0] : l);
const plainly = (t) => t.replace(/[\u00a0 ]+/g, ' ').trim();

// Puts the corrections into the book, those of an earlier time taken out first. A line that is no longer as it was when
// it was corrected is left alone. Answers which correction each line took: "n/i" -> the correction.
export function applyFixes(book, fixes) {
  for (const [lines, i, l] of book.unfixed ?? []) lines[i] = l;
  book.unfixed = [];
  const pages = new Map(book.pages.map((p) => [p.n, p])), took = new Map();
  for (const f of fixes) {
    const lines = pages.get(f.n)?.lines;
    if (!lines) continue;
    let at = -1;
    lines.forEach((l, i) => { if (textIn(l) === f.was && !took.has(`${f.n}/${i}`) && (at < 0 || Math.abs(i - f.i) < Math.abs(at - f.i))) at = i; });
    if (at < 0) continue;
    const l = lines[at];
    book.unfixed.push([lines, at, l]);
    took.set(`${f.n}/${at}`, f);
    if (!Array.isArray(l)) { lines[at] = f.now; continue; }
    const [, flags, more] = l;
    lines[at] = [f.now, flags, ...(more ? [more.ch && more.ch === plainly(f.was) ? { ...more, ch: plainly(f.now) } : more] : [])];
  }
  return took;
}

// The corrections of a book: the newest if they come soon enough, or else those that came last time, kept with the book
// for reading offline. Never fails, and never holds a book back for long.
const WAIT = 1500, key = (id) => `/library/${id}/fixes.json`;
export async function fixesOf(id) {
  const cache = 'caches' in self ? await caches.open('books').catch(() => null) : null;
  const kept = async () => (await (await cache?.match(key(id)))?.json().catch(() => null)) ?? [];
  const fresh = fetch(`${HOST}/fixes/${id}`).then(async (r) => {
    if (!r.ok) throw new Error(r.status);
    const list = await r.json();
    await cache?.put(key(id), Response.json(list)).catch(() => {});
    return list;
  });
  let timer;
  const late = new Promise((r) => { timer = setTimeout(() => r(kept()), WAIT); });
  return Promise.race([fresh.catch(kept), late]).catch(() => []).finally(() => clearTimeout(timer));
}
