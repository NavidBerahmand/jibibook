// «اسکرین‌شات», after سُرایش: the chosen words as a picture the size of a phone's screen, to send or to keep. The book's
// front at the top, the words in the middle as they stand on the page, in its colours and letters, and under them the
// author. It is shown in a sheet first: a phone only lets a tap that finds the picture ready send it on.

import { paintCover } from './covers.js';
import { isOwn, ownBooks } from './own.js';
import { closeEl, openEl } from './sheets.js';
import { $, PUNCT, toast } from './util.js';

const W = 1080, H = 1920, SIDE = 110, FOOT = 370, TOP = 130;  // always 9 by 16, a phone's story
// The front's width and the least size of letters: a passage too long for the first gets a smaller front and smaller
// letters, and what does not fit even then is left off, with an ellipsis.
const FITS = [[330, 38], [220, 30]], BIG = 56;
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

async function draw(book, a, b) {
  const css = getComputedStyle(document.documentElement), page = css.getPropertyValue('--page-now'), ink = css.getPropertyValue('--text-now');
  const letters = getComputedStyle($('prose')).fontFamily, ui = '"Kahroba", system-ui, sans-serif';
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const tr = book.imprint?.translator, by = book.author ?? '', author = tr && !by.includes(tr) ? `${by}، ترجمهٔ ${tr}` : by;
  const own = isOwn(book.id), front = own ? (await ownBooks()).find((x) => x.id === book.id)?.front : '';
  await Promise.all([`390 40px ${letters}`, `390 40px ${ui}`, `500 40px ${ui}`].map((f) => document.fonts.load(f, 'کتاب').catch(() => {})));

  c.width = W; c.height = H;
  ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
  const paras = paragraphs(book, a, b), width = W - 2 * SIDE;
  let size = BIG + 2, set, lead, tall, cover, head, room;
  for (const [w, least] of FITS) {
    cover = w; head = TOP + Math.round(w * 1.616) + 75; room = H - head - FOOT;
    do {
      size -= 2; lead = size * 1.9;
      ctx.font = `390 ${size}px ${letters}`;
      set = cut(ctx, paras, width);
      tall = set.lines.reduce((t, l) => t + lead * (l.gap ? 1.4 : 1), 0);
    } while (tall > room && size > least);
    if (tall <= room) break;
  }
  const part = tall > room;
  if (part) {
    while (tall > room) tall -= lead * (set.lines.pop().gap ? 1.4 : 1);
    const l = set.lines.at(-1), text = '…', w = ctx.measureText(text).width;
    while (l.words.length > 1 && l.w + set.space + w > width) l.w -= l.words.pop().w + set.space;
    l.words.push({ text, w });
    l.w += set.space + w;
  }

  ctx.fillStyle = page; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;

  await paintCover(ctx, { id: book.id, title: book.title, author, own, front }, (W - cover) / 2, TOP, cover);

  ctx.font = `390 ${size}px ${letters}`;
  let y = head + (room - tall) / 2 + lead / 2;
  for (const l of set.lines) {
    if (l.gap) y += lead * .4;
    drawLine(ctx, l, y, set.space, set.lines.length === 1);
    y += lead;
  }

  // Each on one line, smaller if it is long.
  const name = (text, px, weight, at, alpha) => {
    if (!text) return;
    ctx.globalAlpha = alpha; ctx.textAlign = 'center';
    do ctx.font = `${weight} ${px}px ${ui}`; while (ctx.measureText(text).width > width && --px > 18);
    ctx.fillText(text, W / 2, H - at, width);
  };
  name(author, 38, 450, 290, 1);
  name('کتاب جیبی', 30, 500, 192, .75);
  ctx.direction = 'ltr';
  name('jibibook.com', 25, 390, 150, .75);

  const blob = await new Promise((ok) => { c.toBlob(ok, 'image/png'); });
  c.width = c.height = 0;  // Safari holds on to a canvas's memory otherwise
  if (!blob) throw new Error('no picture');
  return { blob, part };
}

// ---- the sheet
const img = $('shotImg'), touch = matchMedia('(pointer: coarse)');
let file = null, url = '', turn = 0;
export async function openShot(book, a, b, from) {
  const mine = ++turn;
  file = null;
  $('shotPart').hidden = true;
  img.hidden = true; img.removeAttribute('src');
  $('shotSend').disabled = $('shotSave').disabled = true;
  openEl($('shotSheet'), from);
  try {
    const { blob, part } = await draw(book, a, b);
    if (mine !== turn) return;
    file = new File([blob], `${book.title}.png`, { type: 'image/png' });
    URL.revokeObjectURL(url);
    img.src = url = URL.createObjectURL(blob);
    $('shotPart').hidden = !part;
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
