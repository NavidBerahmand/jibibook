// «اسکرین‌شات», after سُرایش: the chosen words as a picture the size of a phone's screen, to send or to keep. The book
// and its author at the top, the words in the middle as they stand on the page, in its colours and letters, and the
// site's mark, name and address at the foot. It is shown in a sheet first: a phone only lets a tap that finds the picture ready send it on.

import { closeEl, openEl } from './sheets.js';
import { $, PUNCT, toast } from './util.js';

const W = 1080, H = 1920, SIDE = 110, HEAD = 420, FOOT = 380;  // always 9 by 16, a phone's story
const BIG = 56, SMALL = 30;  // a long passage gets smaller letters; what does not fit even then gives way to an ellipsis
const LATIN = /^[^\u0600-\u06ff]*[A-Za-z]/;

// Words a..b in paragraphs: { words, kind }, kind being 'v' for verse, 'who' for a speaker's name, 'ltr' for Latin
// lines and '' for the rest. Closing punctuation stays with its word, and Latin words in a row stay one piece, for they
// run the other way.
function paragraphs(book, a, b) {
  const all = [];
  let p = null;
  for (const { k, line, open } of book.lines) {
    if (k > b) break;
    if (open !== null) p = null;
    if (k + line.words.length <= a) continue;
    const cls = (open ?? '').split(' ');
    if (!p) all.push(p = { words: [], kind: line.ltr ? 'ltr' : ['v', 'who'].find((c) => cls.includes(c)) ?? '' });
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
function cut(ctx, paras, width, even = false) {
  const space = ctx.measureText(' ').width;
  return { space, lines: paras.flatMap(({ words, kind }, i) => {
    const all = words.map((text) => ({ text, w: ctx.measureText(text).width })), before = paras[i - 1]?.kind;
    const gap = i > 0 && before !== 'who' && !(kind === 'v' && before === 'v');
    const wrap = (max) => all.reduce((lines, x) => {
      const l = lines.at(-1);
      if (l && l.w + space + x.w <= max) { l.words.push(x); l.w += space + x.w; } else lines.push({ words: [x], w: x.w, kind, gap: gap && !lines.length });
      return lines;
    }, []);
    // Centred lines look best about as long as each other: the narrowest width that takes no more of them.
    let lo = 0, hi = width;
    if (even) for (const n = wrap(width).length; hi - lo > 2;) { const m = (lo + hi) / 2; if (wrap(m).length > n) lo = m; else hi = m; }
    return wrap(hi);
  }) };
}

// Every line stands in the middle, its spaces as they are.
function drawLine(ctx, { words, w, kind }, y, space) {
  if (kind === 'ltr') {
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText(words.map((x) => x.text).join(' '), W / 2, y, W - 2 * SIDE);
    ctx.direction = 'rtl';
    return;
  }
  let x = (W + w) / 2;
  ctx.textAlign = 'right';
  for (const word of words) { ctx.fillText(word.text, x, y, W - 2 * SIDE); x -= word.w + space; }
}

// The site's mark, in white on a dark page as it is on the site.
async function mark(dark) {
  try {
    let svg = await (await fetch('/icons/logo.svg')).text();
    if (dark) svg = svg.replaceAll('#231f20', '#000').replaceAll('#fff', '#231f20').replaceAll('#000', '#fff');
    const img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg', '<svg width="242" height="242"'))}`;
    await img.decode();
    return img;
  } catch { return null; }
}

async function draw(book, a, b) {
  const css = getComputedStyle(document.documentElement), page = css.getPropertyValue('--page-now'), ink = css.getPropertyValue('--text-now');
  const letters = getComputedStyle($('prose')).fontFamily, ui = '"Kahroba", system-ui, sans-serif';
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const tr = book.imprint?.translator, by = book.author ?? '', author = tr && !by.includes(tr) ? `${by}، ترجمهٔ ${tr}` : by;
  const [logo] = await Promise.all([mark(document.documentElement.dataset.rt === 'dark'), ...[`390 40px ${letters}`, `390 40px ${ui}`, `500 40px ${ui}`].map((f) => document.fonts.load(f, 'کتاب').catch(() => {}))]);

  c.width = W; c.height = H;
  ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
  const paras = paragraphs(book, a, b), width = W - 2 * SIDE;
  const room = H - HEAD - FOOT;
  let size = BIG + 2, set, lead, tall;
  do {
    size -= 2; lead = size * 1.9;
    ctx.font = `390 ${size}px ${letters}`;
    set = cut(ctx, paras, width);
    tall = set.lines.reduce((t, l) => t + lead * (l.gap ? 1.4 : 1), 0);
  } while (tall > room && size > SMALL);
  const part = tall > room;
  if (!part) set = cut(ctx, paras, width, true);
  else {
    while (tall > room) tall -= lead * (set.lines.pop().gap ? 1.4 : 1);
    const l = set.lines.at(-1), text = '…', w = ctx.measureText(text).width;
    while (l.words.length > 1 && l.w + set.space + w > width) l.w -= l.words.pop().w + set.space;
    l.words.push({ text, w });
    l.w += set.space + w;
  }

  ctx.fillStyle = page; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;
  ctx.font = `390 ${size}px ${letters}`;
  let y = HEAD + (room - tall) / 2 + lead / 2;
  for (const l of set.lines) {
    if (l.gap) y += lead * .4;
    drawLine(ctx, l, y, set.space);
    y += lead;
  }

  // Each on one line, smaller if it is long.
  const name = (text, px, weight, at, alpha) => {
    if (!text) return;
    ctx.globalAlpha = alpha; ctx.textAlign = 'center';
    do ctx.font = `${weight} ${px}px ${ui}`; while (ctx.measureText(text).width > width && --px > 18);
    ctx.fillText(text, W / 2, at, width);
  };
  name(book.title, 54, 500, 225, 1);
  name(author, 36, 390, 308, .75);
  name('کتاب جیبی', 32, 500, H - 196, .75);
  ctx.direction = 'ltr';
  name('jibibook.com', 26, 390, H - 150, .75);
  ctx.globalAlpha = 1;
  if (logo) ctx.drawImage(logo, W / 2 - 38, H - 312, 76, 76);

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
