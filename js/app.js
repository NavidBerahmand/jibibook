// The library (#library, library.js) and a book (#book-<id>). A book is laid out as running paragraphs of word spans;
// sections.js puts it into the page a few thousand words at a time and pager.js cuts that into screen pages.

import { isDark, onApply, settings } from './theme.js';
import { install } from './install.js';
import { get } from './store.js';
import * as library from './library.js';
import { $, fa, toast } from './util.js';

// Shown small in the library's footer, as in سُرایش. Bump it with every release.
const VERSION = '0.5.0';
$('ver').textContent = `نسخه ${fa(VERSION)}`;

const look = $('look');
const paintLook = () => {
  look.querySelector('use').setAttribute('href', isDark() ? '#i-sun' : '#i-moon');
  look.setAttribute('aria-label', isDark() ? 'حالت روشن' : 'حالت تیره');
};
look.addEventListener('click', () => settings.set({ appearance: isDark() ? 'light' : 'dark' }));
onApply(paintLook);
paintLook();

const cache = {};
const json = (url) => (cache[url] ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); })
  .catch((e) => { delete cache[url]; throw e; }));
// The reader's code is fetched with the first book, not with the library.
let R = null;
const reader = () => (R ??= Promise.all(['pager', 'panels', 'select', 'notes', 'sections', 'gestures'].map((m) => import(`./${m}.js`)))
  .then(([pager, panels, select, notes, sections]) => ({ pager, panels, select, notes, sections })));

async function showLibrary() {
  if (R) { const { pager, panels, notes } = await R; pager.close(); panels.closeAll(); notes.close(); }
  document.title = 'کتاب جیبی';
  const from = $('reader').hidden ? null : $('cTitle').dataset.id;
  // Leaving a book tears down the sections of its text in the page; the loading screen covers that the way it
  // covers opening one.
  if (from) { $('loading').hidden = false; await frame(); }
  try {
    $('reader').hidden = true; $('lib').hidden = false;
    // Dropped rather than kept hidden, so the library's own layouts stay quick and the memory comes back.
    if (from) $('prose').replaceChildren();
    const [index, catalog] = await Promise.all([json('library/index.json'), json('library/catalog.json').catch(() => ({}))]);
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
  try { await openBook(id); } catch (e) {
    console.error(e);
    if (!navigator.onLine) toast('این کتاب هنوز روی دستگاه نیست. با اینترنت بازش کنید');
    location.replace('#library');
  } finally { await frame(); $('loading').hidden = true; }
}

async function openBook(id) {
  const [book, { pager, panels, select, notes, sections }] = await Promise.all([json(`library/${id}/text.json`), reader()]);
  await frame();  // let the loading screen paint before the long synchronous layout
  book.id = id;
  document.title = book.title;
  library.hide();
  $('lib').hidden = true; $('reader').hidden = false;
  notes.setBook(book);
  Object.assign(book, sections.plan(book));
  $('cTitle').textContent = book.title;
  $('cTitle').dataset.id = id;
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
install(VERSION, () => json('library/index.json'));
