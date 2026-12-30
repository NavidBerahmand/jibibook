// A book's front: a square picture edge to edge, and under it a pale panel with the title, the author and the house
// logo. The picture is img/covers/<id>.webp, one of its own for every book: light, ground and one plain shape.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// «و» goes with the word after it, never alone at a line's end.
const title = (s) => esc(s).replace(/ و /g, ' و\u00a0');
const size = (s) => (s.length > 32 ? ' pb-xl' : s.length > 20 ? ' pb-long' : '');

// Beside an author, the translator takes a smaller line below.
const author = (s) => esc(s).replace(/، (ترجمهٔ .*)$/, '<span>$1</span>');

function coverHTML(b) {
  // A book the reader brought has the front its file came with, or a plain one.
  if (b.front) return `<div class="pb"><img class="pb-whole" src="${esc(b.front)}" alt=""></div>`;
  return `<div class="pb">
    ${b.own ? '<div class="pb-art"></div>' : `<img class="pb-art" src="/img/covers/${esc(b.id)}.webp" width="600" height="600" alt="" loading="lazy">`}
    <div class="pb-text"><h3 class="pb-title${size(b.title ?? '')}">${title(b.title)}</h3>
      <p class="pb-author">${author(b.author)}</p>
      <svg class="pb-seal" aria-hidden="true"><use href="#i-logo"/></svg></div>
  </div>`;
}

// Everything on a front is measured by its width, which is kept in --w (covers.css). CSS has cqw for this, but Safari
// gets a font size in cqw wrong as soon as the reader zooms the page with Cmd and minus or plus.
const widths = new ResizeObserver((all) => {
  for (const { target, contentRect } of all) {
    if (contentRect.width) target.style.setProperty('--w', `${contentRect.width}px`);
    else if (!target.isConnected) widths.unobserve(target);
  }
});
export function drawCover(box, b) {
  box.innerHTML = coverHTML(b);
  widths.observe(box.firstElementChild);
}

// The same front drawn on a canvas, for the picture of a passage (shot.js); its measures are those of covers.css.
const TALL = 6.87 / 4.25, UI = '"Kahroba", system-ui, sans-serif';
const load = (src) => new Promise((ok) => {
  if (!src) { ok(null); return; }
  const img = new Image();
  img.onload = () => ok(img); img.onerror = () => ok(null);
  img.src = src;
});
// Words in as few lines as fit the width, of lengths as even as can be.
function balanced(ctx, text, width, space) {
  const words = text.split(' ').map((t) => ({ t, w: ctx.measureText(t).width }));
  const cut = (max) => words.reduce((lines, x) => {
    const l = lines.at(-1);
    if (l && l.w + space + x.w <= max) { l.words.push(x); l.w += space + x.w; } else lines.push({ words: [x], w: x.w });
    return lines;
  }, []);
  const least = cut(width).length;
  let lo = Math.max(...words.map((x) => x.w)), hi = width;
  if (cut(lo).length <= least) return cut(lo);
  while (hi - lo > 1) { const m = (lo + hi) / 2; if (cut(m).length > least) lo = m; else hi = m; }
  return cut(hi);
}
export async function paintCover(ctx, b, x, y, w) {
  const [art, seal] = await Promise.all([load(b.front || (b.own ? '' : `/img/covers/${b.id}.webp`)), b.front ? null : load('/icons/logo.svg'),
    ...[500, 600, 800].map((n) => document.fonts.load(`${n} 40px ${UI}`, 'کتاب').catch(() => {}))]);
  const whole = b.front && art, k = whole ? Math.min(w / art.naturalWidth, w * TALL / art.naturalHeight) : 0;
  const fw = whole ? art.naturalWidth * k : w, h = whole ? art.naturalHeight * k : w * TALL, left = x + (w - fw) / 2, right = left + fw * .92;
  const shape = () => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(left, y, fw, h, w * .012); else ctx.rect(left, y, fw, h); };
  ctx.save();
  ctx.shadowColor = 'rgb(15 18 10 / .3)'; ctx.shadowBlur = w * .1; ctx.shadowOffsetY = w * .035;
  ctx.fillStyle = '#dde1da';
  shape(); ctx.fill();
  ctx.shadowColor = 'transparent';
  shape(); ctx.clip();
  if (whole) { ctx.drawImage(art, left, y, fw, h); ctx.restore(); return; }
  ctx.fillStyle = '#242622'; ctx.fillRect(x, y, w, w);
  if (art) ctx.drawImage(art, x, y, w, w);
  ctx.fillStyle = '#231f20'; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  // Lines from `top` down, or with `up` ending there; answers where they begin.
  const write = (text, px, weight, width, top, lead, { wide = 0, up = false } = {}) => {
    ctx.font = `${weight} ${px}px ${UI}`;
    const space = ctx.measureText(' ').width + wide * px, lines = balanced(ctx, text, width, space);
    if (up) top -= lines.length * lead;
    lines.forEach((l, i) => l.words.reduce((r, v) => { ctx.fillText(v.t, r, top + (i + .5) * lead); return r - v.w - space; }, right));
    return top;
  };
  const name = String(b.title ?? ''), [px, lead] = { '': [.119, 1.25], ' pb-long': [.096, 1.32], ' pb-xl': [.083, 1.38] }[size(name)];
  write(name.replace(/ و /g, ' و\u00a0'), px * w, 800, w * .84, y + w * 1.07, px * w * lead, { wide: .07 });
  // The author stands on the foot of the panel, the translator in smaller letters under.
  const [, by, tr] = String(b.author ?? '').match(/^(.*?)(?:، (ترجمهٔ .*))?$/s), foot = y + w * 1.5365, a = w * .064;
  ctx.globalAlpha = .8;
  const over = tr ? write(tr, a * .74, 500, w * .66, foot, a * .74 * 1.3, { up: true }) - a * .74 * .35 : foot;
  if (by) write(by, a, 600, w * .66, over, a * 1.25, { up: true });
  ctx.globalAlpha = 1;
  if (seal) ctx.drawImage(seal, x + w * .08, foot - w * .13, w * .13, w * .13);
  ctx.restore();
}
