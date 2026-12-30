// «اسکرین‌شات», after سُرایش: the chosen words as a picture the size of a phone's screen, to send or to keep. The book's
// picture at the top, the words in the middle as they stand on the page, in its colours and letters, and under them the
// book and its author. It is shown in a sheet first: a phone only lets a tap that finds the picture ready send it on.

import { ownBooks } from './own.js';
import { closeEl, openEl } from './sheets.js';
import { $, PUNCT, toast } from './util.js';

const W = 1080, H = 1920, SIDE = 110, HEAD = 560, FOOT = 470;  // the words keep to what lies between head and foot
const BIG = 56, SMALL = 38;  // the letters shrink this far for a long passage; past that the picture grows taller
const TALLEST = 12000;  // a phone draws nothing larger than some 16 million dots
const LATIN = /^[^\u0600-\u06ff]*[A-Za-z]/;

// Words a..b in paragraphs: { words, kind }, kind being '' for running text, 'c' for what stands centred, 'v' for verse,
// 'who' for a speaker's name and 'ltr' for Latin lines. Closing punctuation stays with its word, and Latin words in a row stay one piece, for they
// run the other way.
function paragraphs(book, a, b) {
  const all = [];
  let p = null;
  for (const { k, line, open } of book.lines) {
    if (k > b) break;
    if (open !== null) p = null;
    if (k + line.words.length <= a) continue;
    const cls = (open ?? '').split(' ');
    if (!p) all.push(p = { words: [], kind: line.ltr ? 'ltr' : ['v', 'who'].find((c) => cls.includes(c)) ?? (cls.includes('h') || cls.includes('c') ? 'c' : '') });
    line.words.forEach(({ t }, i) => {
      if (!t || k + i < a || k + i > b) return;
      const last = p.words.at(-1);
      if (last && PUNCT.test(t)) p.words[p.words.length - 1] += t;
      else if (last && p.kind !== 'ltr' && LATIN.test(last) && LATIN.test(t)) p.words[p.words.length - 1] += ` ${t}`;
      else p.words.push(t);
    });
  }
  return all.filter((x) => x.words.length);
}

// The paragraphs cut into lines, at the size of letters now set.
function cut(ctx, paras, width) {
  const space = ctx.measureText(' ').width, lines = [];
  paras.forEach(({ words, kind }, i) => {
    let line = null;
    const before = paras[i - 1]?.kind, gap = i > 0 && before !== 'who' && !(kind === 'v' && before === 'v');
    for (const text of words) {
      const w = ctx.measureText(text).width;
      if (!line || line.w + space + w > width) lines.push(line = { words: [], w: -space, kind, gap: gap && !line, last: false });
      line.words.push({ text, w });
      line.w += space + w;
    }
    line.last = true;
  });
  return { lines, space };
}

// A justified line widens its spaces only: the letters are never drawn apart.
function drawLine(ctx, { words, w, kind, last }, y, space, centred) {
  const width = W - 2 * SIDE;
  if (kind === 'ltr') {
    ctx.direction = 'ltr'; ctx.textAlign = 'left';
    ctx.fillText(words.map((x) => x.text).join(' '), SIDE, y, width);
    ctx.direction = 'rtl';
    return;
  }
  const middle = centred || kind === 'c' || kind === 'v';
  const gap = middle || last || words.length < 2 ? space : space + (width - w) / (words.length - 1);
  let x = W - SIDE - (middle ? (width - w) / 2 : 0);
  ctx.textAlign = 'right';
  for (const word of words) { ctx.fillText(word.text, x, y, width); x -= word.w + gap; }
}

const load = (src) => new Promise((ok) => {
  if (!src) { ok(null); return; }
  const img = new Image();
  img.onload = () => ok(img); img.onerror = () => ok(null);
  img.src = src;
});
const frontOf = async ({ id }) => load(id.startsWith('own-') ? (await ownBooks()).find((b) => b.id === id)?.front : `/img/covers/${id}.webp`);

async function draw(book, a, b) {
  const css = getComputedStyle(document.documentElement), page = css.getPropertyValue('--page-now'), ink = css.getPropertyValue('--text-now');
  const letters = getComputedStyle($('prose')).fontFamily, ui = '"Kahroba", system-ui, sans-serif';
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const [front] = await Promise.all([frontOf(book), ...[`390 40px ${letters}`, `390 40px ${ui}`, `500 40px ${ui}`].map((f) => document.fonts.load(f, 'کتاب').catch(() => {}))]);

  const paras = paragraphs(book, a, b), room = H - HEAD - FOOT, width = W - 2 * SIDE;
  let size = BIG + 2, set, lead, tall;
  do {
    size -= 2; lead = size * 1.95;
    ctx.font = `390 ${size}px ${letters}`;
    set = cut(ctx, paras, width);
    tall = set.lines.reduce((t, l) => t + lead * (l.gap ? 1.4 : 1), 0);
  } while (tall > room && size > SMALL);
  const height = Math.min(TALLEST, Math.round(Math.max(H, tall + HEAD + FOOT)));

  c.width = W; c.height = height;  // this clears what was set on it
  ctx.fillStyle = page; ctx.fillRect(0, 0, W, height);
  ctx.fillStyle = ink; ctx.direction = 'rtl'; ctx.textBaseline = 'middle';

  if (front) {
    const k = Math.min(300 / front.naturalWidth, 340 / front.naturalHeight), w = front.naturalWidth * k, h = front.naturalHeight * k, x = (W - w) / 2, y = 170;
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 14); else ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(front, x, y, w, h);
    ctx.restore();
  }

  ctx.font = `390 ${size}px ${letters}`;
  let y = HEAD + Math.max(0, (height - HEAD - FOOT - tall) / 2) + lead / 2;
  const end = height - FOOT;
  for (const [i, l] of set.lines.entries()) {
    if (l.gap) y += lead * .4;
    if (y + lead * 1.5 > end && i < set.lines.length - 1 && height === TALLEST) { ctx.textAlign = 'center'; ctx.fillText('…', W / 2, y); break; }
    drawLine(ctx, l, y, set.space, set.lines.length === 1);
    y += lead;
  }

  // The names, each on one line, smaller if it is long.
  const name = (text, px, weight, at, alpha) => {
    if (!text) return;
    ctx.globalAlpha = alpha; ctx.textAlign = 'center';
    do ctx.font = `${weight} ${px}px ${ui}`; while (ctx.measureText(text).width > width && --px > 18);
    ctx.fillText(text, W / 2, height - at, width);
  };
  const tr = book.imprint?.translator, author = book.author ?? '';
  name(book.title, 46, 500, 370, 1);
  name(tr && !author.includes(tr) ? `${author}، ترجمهٔ ${tr}` : author, 34, 390, 304, .75);
  name('کتاب جیبی', 30, 500, 192, .75);
  ctx.direction = 'ltr';
  name('jibibook.com', 25, 390, 150, .75);

  const blob = await new Promise((ok) => { c.toBlob(ok, 'image/png'); });
  c.width = c.height = 0;  // Safari holds on to a canvas's memory otherwise
  if (!blob) throw new Error('no picture');
  return { blob, tall: height > H };
}

// ---- the sheet
const img = $('shotImg'), touch = matchMedia('(pointer: coarse)');
let file = null, url = '', turn = 0;
export async function openShot(book, a, b, from) {
  const mine = ++turn;
  file = null;
  img.hidden = true; img.removeAttribute('src');
  $('shotSend').disabled = $('shotSave').disabled = true;
  openEl($('shotSheet'), from);
  try {
    const { blob, tall } = await draw(book, a, b);
    if (mine !== turn) return;
    file = new File([blob], `${book.title}.png`, { type: 'image/png' });
    URL.revokeObjectURL(url);
    img.src = url = URL.createObjectURL(blob);
    img.classList.toggle('tall', tall);
    await img.decode().catch(() => {});
    if (mine !== turn) return;
    img.hidden = false;
    // On a phone the system's own panel both sends a picture and keeps it among the photos.
    const sends = !!navigator.canShare?.({ files: [file] });
    $('shotSend').hidden = !sends;
    $('shotSave').hidden = sends && touch.matches;
    $('shotSend').lastElementChild.textContent = touch.matches ? 'ذخیره یا فرستادن' : 'فرستادن';
    $('shotSend').disabled = $('shotSave').disabled = false;
  } catch (e) {
    if (mine !== turn) return;
    console.error(e);
    closeEl($('shotSheet'));
    toast('تصویر ساخته نشد');
  }
}
function save() {
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  toast('تصویر ذخیره شد');
}
$('shotSave').addEventListener('click', () => { if (file) save(); });
$('shotSend').addEventListener('click', async () => {
  if (!file) return;
  try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') save(); }
});
