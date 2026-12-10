// The library (#library, library.js) and a book (#book-<id>). A book is laid out as running paragraphs of word spans, each
// word knowing its line and page on the scan; sections.js puts it into the page a few thousand words at a time and
// pager.js cuts that into screen pages.

import './theme.js';
import { get } from './store.js';
import * as library from './library.js';
import { prepare as prepareCovers } from './covers.js';
import { $, fa } from './util.js';

// Shown small in the library's footer, as in سُرایش. Bump it with every release.
const VERSION = '0.2.56';
$('ver').textContent = `نسخه ${fa(VERSION)}`;
const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => r.json()));
// The reader's code is fetched with the first book, not with the library.
let R = null;
const reader = () => (R ??= Promise.all(['pager', 'panels', 'select', 'scan', 'notes', 'sections', 'gestures'].map((m) => import(`./${m}.js`)))
  .then(([pager, panels, select, scan, notes, sections]) => ({ pager, panels, select, scan, notes, sections })));

async function showLibrary() {
  if (R) { const { pager, panels, scan, notes } = await R; pager.close(); panels.closeAll(); scan.close(); notes.close(); }
  document.title = 'کتاب جیبی';
  const from = $('reader').hidden ? null : $('cTitle').dataset.id;
  // Leaving a book tears down the sections of its text in the page; the loading screen covers that the way it
  // covers opening one.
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

// A long book takes a moment to fetch and lay out; the loading screen covers it, and fades in only if it lasts.
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function showBook(id) {
  $('loading').hidden = false;
  try { await openBook(id); } finally { await frame(); $('loading').hidden = true; }
}

async function openBook(id) {
  const [book, { pager, panels, select, scan, notes, sections }] = await Promise.all([json(`library/${id}/book.json`), reader()]);
  await frame();  // let the loading screen paint before the long synchronous layout
  book.dir = `library/${id}`;
  book.id = id;
  for (const p of book.pages) for (const l of p.lines) l.words = l.words.map((w) => (Array.isArray(w) ? { t: w[0], x0: w[1], x1: w[2], n: w[3] } : w));
  document.title = book.title;
  library.hide();
  $('lib').hidden = true; $('reader').hidden = false;
  notes.setBook(book);
  Object.assign(book, sections.plan(book));
  $('cTitle').textContent = book.title;
  $('cTitle').dataset.id = id;
  scan.setBook(book, book.entries);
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
