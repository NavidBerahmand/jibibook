// «Scan»: pressing and holding a word shows the scanned page it is printed on, fitted to the screen, with a pool of
// yellow light on the word. The text comes back when the finger or the button lets go (gestures.js).

const $ = (id) => document.getElementById(id);
const images = {}, typical = new WeakMap(), facing = new WeakMap();
let book = null, entries = [];

export function setBook(b, list) { book = b; entries = list; close(); }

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

// A scan wider than it is tall, with no line across its middle, is two facing pages. Whole, it would be too small
// to read on a phone, so it is shown one printed page at a time.
function twoPages(page) {
  if (!facing.has(page)) facing.set(page, page.w > page.h && page.lines.every((l) => l.box[2] <= page.w / 2 || l.box[0] >= page.w / 2));
  return facing.get(page);
}

export function peek(k) {
  const { page, line, i, el, t: text } = entries[k], t = line.words[i], lh = lineHeight(page);
  const two = twoPages(page), vw = two ? page.w / 2 : page.w, vx = two && line.box[0] >= vw ? vw : 0;
  const img = $('spImg'), pic = image(book.dir, page), pct = (v, of) => `${(100 * v) / of}%`;
  $('scanPage').style.setProperty('--ar', vw / page.h);
  // Until this page's scan has come, the frame stays blank: the last page's must not sit under this word's light
  if (img.src !== pic.src) img.style.visibility = pic.complete && pic.naturalWidth ? '' : 'hidden';
  img.src = pic.src;
  img.alt = `صفحهٔ اسکن‌شدهٔ کتاب، با کلمهٔ «${text}» نشان‌دار`;
  img.style.objectFit = two ? 'cover' : '';
  img.style.objectPosition = vx ? 'right' : 'left';
  // A pool of light centred on the word, a little wider than it and about three lines tall
  const w = t.x1 - t.x0 + 2.6 * lh, h = 3 * lh, cx = (t.x0 + t.x1) / 2 - vx, cy = (line.box[1] + line.box[3]) / 2;
  for (const m of [$('spMark'), $('spGlow')]) {
    Object.assign(m.style, { left: pct(cx - w / 2, vw), width: pct(w, vw),
      top: pct(cy - h / 2, page.h), height: pct(h, page.h), animation: 'none' });
    void m.offsetWidth; m.style.animation = '';  // replay the fade-in for each word
  }
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
  el.classList.add('active');
  $('scanPage').classList.add('open');
}

export const held = () => $('scanPage').classList.contains('open');

export function close() {
  $('scanPage').classList.remove('open');
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
}

$('spImg').addEventListener('load', (e) => { e.target.style.visibility = ''; });
document.addEventListener('pointerdown', (e) => {
  close();  // a page whose letting go was missed is put away by the next press
  const w = e.target.closest?.('.w');
  if (w && book) image(book.dir, entries[+w.dataset.k].page);  // start fetching before the press has lasted
});
document.addEventListener('scroll', close, { capture: true, passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
