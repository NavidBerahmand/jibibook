// The library (#library) and a book (#book-<id>). A book is laid out as running paragraphs of word spans, each
// word knowing its line and page on the scan; pager.js cuts that into screen pages.

import './theme.js';
import { get } from './store.js';
import * as pager from './pager.js';
import * as panels from './panels.js';
import * as select from './select.js';
import { close as closeScan, setBook } from './scan.js';
import { $, fa, PUNCT } from './util.js';
// Spaces are spans of their own so a highlight can colour the stretched space between two justified words.
const SPACE = Object.assign(document.createElement('span'), { className: 'sp', textContent: ' ' });
const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => r.json()));

async function showLibrary() {
  pager.close(); panels.closeAll(); closeScan();
  document.title = 'کتابخانه';
  $('reader').hidden = true; $('lib').hidden = false;
  const books = await json('library/index.json'), progress = get('progress', {});
  $('libNote').textContent = `${fa(books.length)} کتاب`;
  const grid = $('books');
  grid.textContent = '';
  books.forEach((b, k) => {
    const a = Object.assign(document.createElement('a'), { className: 'book', href: `#book-${b.id}` });
    a.style.setProperty('--d', `${k * 70}ms`);
    const cover = document.createElement('span');
    cover.className = `cover${b.cover ? '' : ' c1'}`;
    if (b.cover) cover.append(Object.assign(new Image(), { src: `library/${b.cover}`, alt: `جلد کتاب ${b.title}`, loading: 'lazy' }));
    else {
      cover.innerHTML = '<span class="frame"><b></b><small></small></span>';
      cover.querySelector('b').textContent = b.title; cover.querySelector('small').textContent = b.author;
    }
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.innerHTML = '<span><b></b><small></small></span><span class="pct"></span>';
    meta.querySelector('b').textContent = b.title;
    meta.querySelector('small').textContent = b.author;
    const p = progress[b.id];
    meta.querySelector('.pct').textContent = p ? `٪${fa(Math.round(p.frac * 100))}` : `${fa(b.pages)} صفحه`;
    a.append(cover, meta);
    grid.append(a);
  });
  scrollTo(0, 0);
}

// Paragraphs follow the scan: a line indented at the start opens one, a line stopping short ends it, a centred
// line is a heading. A heading, or else every tenth printed page, is a chapter in the contents.
function build(book) {
  const prose = $('prose'), entries = [], chapters = [];
  prose.textContent = '';
  let para = null;
  const open = (cls) => { para = document.createElement('p'); if (cls) para.className = cls; prose.append(para); };
  for (const page of book.pages) {
    page.lines.forEach((line, li) => {
      const f = line.f || '';
      if (!para || f.includes('s') || f === 'c') open(f === 'c' ? 'c' : '');
      if (f === 'c') chapters.push({ title: line.words.map((w) => w.t).join(' '), k: entries.length });
      if (li === 0) {
        const pg = Object.assign(document.createElement('span'), { className: 'pg', textContent: fa(page.n) });
        pg.dataset.page = page.n;
        para.append(pg);
      }
      line.words.forEach((w, i) => {
        const s = Object.assign(document.createElement('span'), { className: 'w', textContent: w.t });
        s.dataset.k = entries.length;
        entries.push({ el: s, page, line, i });
        if (para.lastChild && !PUNCT.test(w.t)) para.append(SPACE.cloneNode(true));
        para.append(s);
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

async function showBook(id) {
  const book = await json(`library/${id}/book.json`);
  book.dir = `library/${id}`;
  book.id = id;
  for (const p of book.pages) for (const l of p.lines) l.words = l.words.map((w) => (Array.isArray(w) ? { t: w[0], x0: w[1], x1: w[2] } : w));
  document.title = book.title;
  $('lib').hidden = true; $('reader').hidden = false;
  const { entries, chapters, byHeadings } = build(book);
  Object.assign(book, { entries, chapters, byHeadings });
  $('cTitle').textContent = book.title;
  setBook(book, entries);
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
