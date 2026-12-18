// «Scan»: tapping or clicking a word shows a card with the scan of the line around it. The scan is drawn at the
// size of the reading text (the page's ordinary line about as tall as a line of type), and shows as much of the
// line as fits, keeping the word in view: centred where it can be, against the line's start or end near one.

const WHOLE_PAGE = new Set(['sangi-bar-guri']);  // trying the whole page on one book before the rest
export const SCANS = false;  // word scans are switched off for now (2026-12-18)
const INK = 1.3;  // a scanned line's box, dots and tall letters included, against the type's font size
const $ = (id) => document.getElementById(id);
const images = {}, typical = new WeakMap();
let book = null, entries = [], drawn = 0;

export function setBook(b, list) { book = b; entries = list; close(); $('reader').classList.toggle('hold', holdsPage()); }

function image(dir, page) {
  const src = `${dir}/${page.img}`;
  if (!images[src]) { images[src] = new Image(); images[src].src = src; }
  return images[src];
}

// The page's ordinary line height: a single line's box grows and shrinks with its dots and tall letters.
function lineHeight(page) {
  if (!typical.has(page)) {
    const hs = page.lines.map((l) => l.box[3] - l.box[1]).sort((x, y) => x - y);
    typical.set(page, hs[hs.length >> 1] || 40);
  }
  return typical.get(page);
}

function window_(entry, cssWidth, shown) {
  const { page, line, i } = entry, t = line.words[i], lh = lineHeight(page), k = shown / lh, span = cssWidth / k;
  const lx0 = Math.max(0, line.box[0] - .3 * lh), lx1 = Math.min(page.w, line.box[2] + .3 * lh);
  let x0 = lx0, x1 = lx1;
  if (lx1 - lx0 > span) {
    x0 = Math.min(Math.max(lx0, (t.x0 + t.x1) / 2 - span / 2), lx1 - span);
    x1 = x0 + span;
  }
  const cy = (line.box[1] + line.box[3]) / 2;
  return { page, line, t, k, x0, x1, y0: Math.max(0, cy - .8 * lh), y1: Math.min(page.h, cy + .8 * lh) };
}

function draw(c) {
  const cv = $('crop'), g = cv.getContext('2d');
  const dark = document.documentElement.dataset.rt === 'dark';
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const w = c.x1 - c.x0, h = c.y1 - c.y0, r = c.k * Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * r); cv.height = Math.round(h * r);
  cv.style.width = `${w * c.k}px`;
  g.fillStyle = dark ? '#23261d' : '#fff'; g.fillRect(0, 0, cv.width, cv.height);  // until the scan arrives
  const paint = () => {
    g.globalCompositeOperation = 'source-over';
    g.drawImage(image(book.dir, c.page), c.x0, c.y0, w, h, 0, 0, cv.width, cv.height);
    if (dark) {  // the scan in night colours: invert, then tint towards the card
      g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e9e7dc'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-over';
    }
    const box = [(c.t.x0 - c.x0) * r, (c.line.box[1] - c.y0) * r, (c.t.x1 - c.t.x0) * r, (c.line.box[3] - c.line.box[1]) * r];
    g.fillStyle = g.strokeStyle = accent; g.lineWidth = 2;
    g.beginPath(); g.roundRect(...box, 6);
    g.globalAlpha = .2; g.fill(); g.globalAlpha = 1; g.stroke();
  };
  const ticket = ++drawn;  // a newer word cancels an older paint
  image(book.dir, c.page).decode().catch(() => {}).then(() => { if (ticket === drawn) paint(); });
}

export const showScan = (k) => (holdsPage() ? showPage : show)(entries[k]);
export const holdsPage = () => SCANS && WHOLE_PAGE.has(book?.id);  // these books show the page only while a word is held
export const peek = (k) => { showPage(entries[k]); $('scanPage').classList.add('held'); };

// The whole scanned page, fitted to the screen, with the word's box marked on it.
function showPage(entry) {
  const { page, line, i } = entry, t = line.words[i], lh = lineHeight(page), m = $('spMark');
  const pct = (v, of) => `${(100 * v) / of}%`;
  $('spFrame').style.setProperty('--ar', page.w / page.h);
  $('spImg').src = image(book.dir, page).src;
  $('spImg').alt = `صفحهٔ اسکن‌شدهٔ کتاب، با کلمهٔ «${entry.t}» نشان‌دار`;
  // A pool of light centred on the word, a little wider than it and about three lines tall
  const w = t.x1 - t.x0 + 2.6 * lh, h = 3 * lh, cx = (t.x0 + t.x1) / 2, cy = (line.box[1] + line.box[3]) / 2;
  for (const el of [m, $('spGlow')]) {
    Object.assign(el.style, { left: pct(cx - w / 2, page.w), width: pct(w, page.w),
      top: pct(cy - h / 2, page.h), height: pct(h, page.h), animation: 'none' });
    void el.offsetWidth; el.style.animation = '';  // replay the fade-in for each word
  }
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
  entry.el.classList.add('active');
  $('scanPage').classList.add('open');
}

function show(entry) {
  const pop = $('pop');
  const type = parseFloat(getComputedStyle($('prose')).fontSize) || 18;
  draw(window_(entry, pop.clientWidth - 28, type * INK));  // 28: the card's side padding
  $('crop').setAttribute('aria-label', `تصویر اسکن کلمهٔ «${entry.t}» در سطرش`);
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
  entry.el.classList.add('active');
  const r = entry.el.getBoundingClientRect(), m = 12;
  pop.classList.add('open');
  const ph = pop.offsetHeight, pw = pop.offsetWidth;
  const top = r.top - ph - m > 70 ? r.top - ph - m : Math.min(innerHeight - ph - m, r.bottom + m);
  pop.style.top = `${Math.max(m, top)}px`;
  pop.style.left = `${Math.min(innerWidth - pw - m, Math.max(m, r.left + r.width / 2 - pw / 2))}px`;
}

export function close() {
  $('pop').classList.remove('open');
  $('scanPage').classList.remove('open', 'held');
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
}

document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.pop, .scanpage')) close();
  const w = e.target.closest?.('.w');
  if (w && book) image(book.dir, entries[+w.dataset.k].page);  // start fetching before the click arrives
});
document.addEventListener('scroll', close, { capture: true, passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
$('popX').addEventListener('click', close);
$('spX').addEventListener('click', close);
$('scanPage').addEventListener('click', (e) => { if (!e.target.closest('.sp-frame, .lb-x')) close(); });
