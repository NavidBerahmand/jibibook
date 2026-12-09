// The library (#library, library.js) and a book (#book-<id>). A book is laid out as running paragraphs of word spans, each
// word knowing its line and page on the scan; pager.js cuts that into screen pages.

import './theme.js';
import { get } from './store.js';
import * as library from './library.js';
import { prepare as prepareCovers } from './covers.js';
import { $, fa, PUNCT } from './util.js';

// Shown small in the library's footer, as in سُرایش. Bump it with every release.
const VERSION = '0.2.14';
$('ver').textContent = `نسخه ${fa(VERSION)}`;
// Spaces are spans of their own so a highlight can colour the stretched space between two justified words.
const SPACE = Object.assign(document.createElement('span'), { className: 'sp', textContent: ' ' });
const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => r.json()));
// The reader's code is fetched with the first book, not with the library.
let R = null;
const reader = () => (R ??= Promise.all(['pager', 'panels', 'select', 'scan', 'notes'].map((m) => import(`./${m}.js`)))
  .then(([pager, panels, select, scan, notes]) => ({ pager, panels, select, scan, notes })));

async function showLibrary() {
  if (R) { const { pager, panels, scan, notes } = await R; pager.close(); panels.closeAll(); scan.close(); notes.close(); }
  document.title = 'کتاب جیبی';
  const from = $('reader').hidden ? null : $('cTitle').dataset.id;
  // Leaving a book tears down its text, hundreds of thousands of word spans, which holds the page for a moment;
  // the loading screen covers that the way it covers opening one.
  if (from) { $('loading').hidden = false; await frame(); }
  try {
    $('reader').hidden = true; $('lib').hidden = false;
    // Dropped rather than kept hidden, so the library's own layouts stay quick and the memory comes back.
    if (from) $('prose').replaceChildren();
    const [index, catalog] = await Promise.all([json('library/index.json'), json('library/catalog.json').catch(() => ({})), prepareCovers()]);
    await library.show(index.map((b) => ({ ...b, ...catalog[b.id] })), from);
    if (!from) scrollTo(0, 0);
  } finally {
    if (from) { await frame(); $('loading').hidden = true; }
  }
}

// Paragraphs follow the scan: a line indented at the start opens one, a line stopping short ends it, a centred
// line is a heading. A heading, or else every tenth printed page, is a chapter in the contents.
function build(book, marks) {
  const prose = $('prose'), entries = [], chapters = [];
  prose.textContent = '';
  let para = null;
  const open = (cls) => { para = document.createElement('p'); if (cls) para.className = cls; prose.append(para); };
  for (const page of book.pages) {
    page.lines.forEach((line, li) => {
      const f = line.f || '';
      if (!para || f.includes('s') || f === 'c') open(f === 'c' ? 'c' : '');
      if (f === 'c') chapters.push({ title: line.words.map((w) => w.t).join(' '), k: entries.length });
      line.words.forEach((w, i) => {
        const s = Object.assign(document.createElement('span'), { className: 'w', textContent: w.t });
        s.dataset.k = entries.length;
        entries.push({ el: s, page, line, i });
        if (para.lastChild && !PUNCT.test(w.t)) para.append(SPACE.cloneNode(true));
        para.append(s, ...marks(page, w));
      });
      if (f.includes('e') || f === 'c') para = null;
    });
  }
  prose.append(Object.assign(document.createElement('p'), { className: 'end', textContent: 'پایان' }));
  if (!chapters.length) {
    let next = 0;
    for (const e of entries) if (e.i === 0 && e.line === e.page.lines[0] && e.page.n >= next) {
      chapters.push({ title: chapters.length ? `صفحهٔ ${fa(e.page.n)}` : 'آغاز کتاب', k: entries.indexOf(e) });
      next = Math.ceil((e.page.n + 1) / 10) * 10;
    }
  } else if (chapters[0].k > 0) chapters.unshift({ title: 'آغاز کتاب', k: 0 });
  return { entries, chapters, byHeadings: chapters.some((c) => !c.title.startsWith('صفحهٔ') && c.title !== 'آغاز کتاب') };
}

// A long book takes a moment to fetch and lay out; the loading screen covers it, and fades in only if it lasts.
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function showBook(id) {
  $('loading').hidden = false;
  try { await openBook(id); } finally { await frame(); $('loading').hidden = true; }
}

async function openBook(id) {
  const [book, { pager, panels, select, scan, notes }] = await Promise.all([json(`library/${id}/book.json`), reader()]);
  await frame();  // let the loading screen paint before the long synchronous layout
  book.dir = `library/${id}`;
  book.id = id;
  for (const p of book.pages) for (const l of p.lines) l.words = l.words.map((w) => (Array.isArray(w) ? { t: w[0], x0: w[1], x1: w[2], n: w[3] } : w));
  document.title = book.title;
  library.hide();
  $('lib').hidden = true; $('reader').hidden = false;
  notes.setBook(book);
  const { entries, chapters, byHeadings } = build(book, notes.marks);
  Object.assign(book, { entries, chapters, byHeadings });
  $('cTitle').textContent = book.title;
  $('cTitle').dataset.id = id;
  scan.setBook(book, entries);
  select.setBook(book);
  panels.setBook(book);
  pager.open(book);
}

function route() {
  const m = location.hash.match(/^#book-([\w-]+)/);
  if (m) showBook(m[1]); else showLibrary();
}
addEventListener('hashchange', route);
$('close').addEventListener('click', () => { location.hash = '#library'; });
route();
