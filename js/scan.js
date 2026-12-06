// «Scan»: a card shows the scan of a word (tapped on a touch screen, or chosen from the selection menu) and CONTEXT words either side.
// Near a line's edge the missing words come from the line before or after (on the previous or next
// page if need be), drawn above or below it as in the printed book.

const CONTEXT = 3, SCALE = 2, GAP = 6;
const $ = (id) => document.getElementById(id);
const images = {};
let book = null, entries = [], drawn = 0;

export function setBook(b, list) { book = b; entries = list; close(); }

function image(dir, page) {
  const src = `${dir}/${page.img}`;
  if (!images[src]) { images[src] = new Image(); images[src].src = src; }
  return images[src];
}

// Body lines of the whole book in reading order, so a line's neighbour may sit on another page.
function neighbours(entry) {
  const { page, line } = entry, pi = book.pages.indexOf(page), li = page.lines.indexOf(line);
  const prev = li > 0 ? [page, page.lines[li - 1]] : pi > 0 && book.pages[pi - 1].lines.length ? [book.pages[pi - 1], book.pages[pi - 1].lines.at(-1)] : null;
  const next = li < page.lines.length - 1 ? [page, page.lines[li + 1]] : book.pages[pi + 1]?.lines.length ? [book.pages[pi + 1], book.pages[pi + 1].lines[0]] : null;
  return { prev, next };
}

function segments(entry) {
  const { page, line, i } = entry, n = line.words.length, segs = [];
  const before = i - CONTEXT, after = i + CONTEXT - (n - 1), { prev, next } = neighbours(entry);
  if (before < 0 && prev) segs.push({ page: prev[0], line: prev[1], a: Math.max(0, prev[1].words.length + before), b: prev[1].words.length - 1 });
  segs.push({ page, line, a: Math.max(0, before), b: Math.min(n - 1, i + CONTEXT), target: i });
  if (after > 0 && next) segs.push({ page: next[0], line: next[1], a: 0, b: Math.min(next[1].words.length - 1, after - 1) });
  return segs.map((s) => {
    const ws = s.line.words.slice(s.a, s.b + 1), lh = s.line.box[3] - s.line.box[1], pad = .35 * lh;
    return Object.assign(s, {
      x0: Math.max(0, Math.min(...ws.map((w) => w.x0)) - pad), x1: Math.min(s.page.w, Math.max(...ws.map((w) => w.x1)) + pad),
      y0: Math.max(0, s.line.box[1] - pad), y1: Math.min(s.page.h, s.line.box[3] + pad),
    });
  });
}

function draw(segs) {
  const cv = $('crop'), g = cv.getContext('2d');
  const dark = document.documentElement.dataset.rt === 'dark';
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  cv.width = Math.round(Math.max(...segs.map((s) => s.x1 - s.x0)) * SCALE);
  cv.height = Math.round(segs.reduce((h, s) => h + (s.y1 - s.y0) * SCALE + GAP, -GAP));
  g.fillStyle = dark ? '#23261d' : '#fff'; g.fillRect(0, 0, cv.width, cv.height);  // until the scan arrives
  const paint = () => {
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    let y = 0;
    for (const s of segs) {
      const w = (s.x1 - s.x0) * SCALE, h = (s.y1 - s.y0) * SCALE, x = cv.width - w;  // right-aligned, as RTL text
      g.globalAlpha = s.target === undefined ? .5 : 1;
      g.drawImage(image(book.dir, s.page), s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0, x, y, w, h);
      s.at = [x, y];
      y += h + GAP;
    }
    g.globalAlpha = 1;
    if (dark) {  // the scan in night colours: invert, then tint towards the card
      g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e9e7dc'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-over';
    }
    const s = segs.find((x) => x.target !== undefined), t = s.line.words[s.target];
    const r = [s.at[0] + (t.x0 - s.x0) * SCALE, s.at[1] + (s.line.box[1] - s.y0) * SCALE, (t.x1 - t.x0) * SCALE, (s.line.box[3] - s.line.box[1]) * SCALE];
    g.fillStyle = g.strokeStyle = accent; g.lineWidth = 2;
    g.beginPath(); g.roundRect(...r, 6);
    g.globalAlpha = .2; g.fill(); g.globalAlpha = 1; g.stroke();
  };
  // decode() can be awaited by every segment that shares a page; a newer hold cancels an older paint.
  const ticket = ++drawn;
  Promise.all(segs.map((s) => image(book.dir, s.page).decode().catch(() => {}))).then(() => { if (ticket === drawn) paint(); });
}

export const showScan = (k) => show(entries[k]);

function show(entry) {
  const segs = segments(entry);
  draw(segs);
  $('crop').setAttribute('aria-label', `تصویر اسکن کلمهٔ «${entry.el.textContent}» و کلمه‌های پیش و پس از آن`);
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
  entry.el.classList.add('active');
  const pop = $('pop'), r = entry.el.getBoundingClientRect(), m = 12;
  pop.classList.add('open');
  const ph = pop.offsetHeight, pw = pop.offsetWidth;
  const top = r.top - ph - m > 70 ? r.top - ph - m : Math.min(innerHeight - ph - m, r.bottom + m);
  pop.style.top = `${Math.max(m, top)}px`;
  pop.style.left = `${Math.min(innerWidth - pw - m, Math.max(m, r.left + r.width / 2 - pw / 2))}px`;
}

export function close() {
  $('pop').classList.remove('open');
  document.querySelectorAll('.w.active').forEach((x) => x.classList.remove('active'));
}

document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.pop, #selmenu')) close();
});
document.addEventListener('selectionchange', () => {  // start fetching the scan while the menu is still on its way
  const n = getSelection().anchorNode?.parentElement?.closest?.('.w');
  if (n && book) image(book.dir, entries[+n.dataset.k].page);
});
document.addEventListener('scroll', close, { capture: true, passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
$('popX').addEventListener('click', close);
