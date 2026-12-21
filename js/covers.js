// Pocket-book covers, drawn from the catalogue alone so every book gets one, however many there are: a colour
// scheme, a two-colour screen-print motif, the series mark, title and author, and the house logo. A book may name
// its scheme and motif in catalog.json; otherwise both come from its id.
//
// The motif is printed as two plates: the second colour as a halftone screen, the ink as solid lines over it. The
// plates slip up and down a little, as on a cheap press, never sideways: every motif is mirror-symmetric and stays so.

// [paper, ink, second colour]. Every paper must stand out on both the light and the dark library background
// (contrast ≥ 2 with #efe8da and #141110), except black, which is kept on purpose.
export const SCHEMES = {
  red: ['#c8372b', '#1b1714', '#f0e6cf'],
  slate: ['#3e4a52', '#efe5cc', '#d94a35'],
  orange: ['#d9622b', '#1b1714', '#efe5cc'],
  black: ['#1f1b18', '#efe5cc', '#d9a425'],
  mustard: ['#d9a425', '#1b1714', '#c8372b'],
  teal: ['#1f6461', '#f0e6cf', '#e9a23b'],
  cobalt: ['#27467f', '#f0e6cf', '#e5533d'],
  olive: ['#5e6b34', '#f2e9d2', '#e0b13a'],
  rose: ['#d98f7a', '#1b1714', '#27467f'],
};

// "second colour shapes|ink lines", on a 100 × 100 box, symmetric about x = 50.
const MOTIFS = {
  owl: `<path d="M50 30c-6-4-14-6-20-12c0 8 2 13 4 16c-6 8-8 18-8 28c0 16 10 28 24 28s24-12 24-28c0-10-2-20-8-28c2-3 4-8 4-16c-6 6-14 8-20 12z"/>|<path d="M8 92c22-4 62-4 84 0" fill="none" stroke-width="3"/>`,
  eyes: `<path d="M10 50C26 26 74 26 90 50C74 74 26 74 10 50z"/>|<circle cx="50" cy="50" r="13"/><path d="M22 34l-6-8M36 28l-3-9M50 26v-9M64 28l3-9M78 34l6-8" fill="none" stroke-width="2.6"/>`,
  drops: `<path d="M50 10c10 15 15 22 15 30a15 15 0 0 1-30 0c0-8 5-15 15-30z"/><path d="M24 44c7 10 10 15 10 20a10 10 0 0 1-20 0c0-5 3-10 10-20z"/><path d="M76 44c7 10 10 15 10 20a10 10 0 0 1-20 0c0-5 3-10 10-20z"/>|<path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  nib: `<path d="M50 8l22 40l-22 44l-22-44z"/>|<path d="M50 48v44" fill="none" stroke-width="2.6"/><circle cx="50" cy="44" r="5"/><path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  bell: `<path d="M50 14c-16 0-24 14-24 30v20l-8 10h64l-8-10V44c0-16-8-30-24-30z"/>|<circle cx="50" cy="82" r="6"/><path d="M50 6v8" fill="none" stroke-width="3"/>`,
  orbits: `<circle cx="50" cy="50" r="10"/><circle cx="10" cy="50" r="4"/><circle cx="90" cy="50" r="4"/>|<ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(120 50 50)"/>`,
  puppet: `<path d="M50 10L90 92H10z"/>|<path d="M28 12h44" fill="none" stroke-width="3"/><path d="M34 12v38M66 12v38M50 12v24" fill="none" stroke-width="1.4"/><circle cx="50" cy="41" r="5"/><path d="M44 48h12v16H44z"/><path d="M44 50l-10 0M56 50l10 0M47 64l-4 14M53 64l4 14" fill="none" stroke-width="2.6"/>`,
  dhow: `<path d="M48 14L20 62h28zM52 14l28 48H52z"/><path d="M14 68h72l-10 14H24z"/>|<path d="M50 10v58" fill="none" stroke-width="2.6"/><path d="M14 68h72" fill="none" stroke-width="3"/><path d="M8 94q10.5-7 21 0q10.5-7 21 0q10.5-7 21 0q10.5-7 21 0" fill="none" stroke-width="2.6"/>`,
  cage: `<path d="M26 86V46a24 24 0 0 1 48 0v40z"/>|<path d="M50 8v14M34 30v56M42 23v63M50 22v64M58 23v63M66 30v56" fill="none" stroke-width="1.8"/><circle cx="50" cy="8" r="3" fill="none" stroke-width="2"/><path d="M20 86h60M26 60h48" fill="none" stroke-width="3"/>`,
  lantern: `<path d="M36 34h28l4 8v34l-4 8H36l-4-8V42z"/>|<path d="M34 28h32l-4-8H38z"/><circle cx="50" cy="12" r="6" fill="none" stroke-width="2.6"/><path d="M50 18v2M32 42h36M32 76h36M40 42v34M60 42v34" fill="none" stroke-width="2.2"/><path d="M50 50c5 7 5 12 0 16c-5-4-5-9 0-16z"/><path d="M30 88h40" fill="none" stroke-width="3"/>`,
  inkwell: `<path d="M30 52h40v34H30z"/><path d="M40 40h20v12H40z"/>|<path d="M30 52h40v34H30zM40 40h20v12" fill="none" stroke-width="2.4"/><path d="M50 4v24" fill="none" stroke-width="3"/><path d="M45 28h10l-5 16z"/><path d="M36 66h28M36 74h28" fill="none" stroke-width="2.2"/><path d="M14 86h72" fill="none" stroke-width="3"/>`,
  sword: `<path d="M4 90L28 48l10 14l12-28l12 28l10-14l24 42z"/>|<circle cx="50" cy="8" r="4"/><path d="M50 12v8M40 20h20" fill="none" stroke-width="3"/><path d="M47 20h6v34l-3 6l-3-6z"/><path d="M4 90h92" fill="none" stroke-width="2.6"/>`,
  globe: `<circle cx="50" cy="44" r="30"/>|<circle cx="50" cy="44" r="30" fill="none" stroke-width="2.4"/><ellipse cx="50" cy="44" rx="13" ry="30" fill="none" stroke-width="2"/><path d="M20 44h60M24 30h52M24 58h52M50 14v60" fill="none" stroke-width="2"/><path d="M50 74v10M34 88h32" fill="none" stroke-width="3"/>`,
  towertomb: `<path d="M50 8L74 40H26z"/>|<path d="M30 40h40v46H30z" fill="none" stroke-width="2.8"/><path d="M36 40v46M43 40v46M57 40v46M64 40v46" fill="none" stroke-width="1.6"/><path d="M44 86V70c0-4 3-7 6-7s6 3 6 7v16" /><path d="M50 4v6" fill="none" stroke-width="2.4"/><path d="M8 86h84" fill="none" stroke-width="2.6"/><path d="M14 86c0-10 4-16 8-16s8 6 8 16M70 86c0-10 4-16 8-16s8 6 8 16" fill="none" stroke-width="2"/>`,
  handmirror: `<ellipse cx="50" cy="36" rx="24" ry="28"/>|<ellipse cx="50" cy="36" rx="24" ry="28" fill="none" stroke-width="3"/><path d="M46 64h8v28h-8z"/><path d="M40 92h20" fill="none" stroke-width="3"/><path d="M38 24c4-6 10-9 16-9" fill="none" stroke-width="2.2"/><circle cx="50" cy="66" r="4"/>`,
  scales: `<path d="M10 54h28c0 9-6 14-14 14s-14-5-14-14zM62 54h28c0 9-6 14-14 14s-14-5-14-14z"/>|<path d="M48 14h4v70h-4z"/><path d="M36 90h28" fill="none" stroke-width="4"/><path d="M14 24h72" fill="none" stroke-width="3"/><circle cx="50" cy="12" r="4"/><path d="M24 24L12 54M24 24l12 30M76 24L64 54M76 24l12 30" fill="none" stroke-width="1.4"/>`,
  padlock: `<path d="M24 46h52v44H24z"/>|<path d="M34 46V32c0-10 7-18 16-18s16 8 16 18v14" fill="none" stroke-width="5"/><circle cx="50" cy="62" r="6"/><path d="M47 64h6l2 14h-10z"/><path d="M24 52h52M24 84h52" fill="none" stroke-width="1.6"/>`,
  kashkul: `<path d="M14 54c10 4 26 6 36 6s26-2 36-6c-2 16-18 26-36 26S16 70 14 54z"/><path d="M10 50c4 2 8 3 12 3M90 50c-4 2-8 3-12 3" fill="none" stroke-width="4" stroke-linecap="round"/>|<path d="M50 14L22 56M50 14L78 56M50 14v44" fill="none" stroke-width="1.8"/><circle cx="50" cy="12" r="4"/><path d="M50 80v8" fill="none" stroke-width="2"/><path d="M46 88h8l-2 8h-4z"/>`,
  kianicrown: `<path d="M22 80V40l14 14 14-22 14 22 14-14v40z"/>|<path d="M20 80h60v9H20z"/><path d="M24 68h52" fill="none" stroke-width="2"/><circle cx="50" cy="56" r="5"/><circle cx="35" cy="60" r="3"/><circle cx="65" cy="60" r="3"/><circle cx="22" cy="38" r="3"/><circle cx="78" cy="38" r="3"/><path d="M50 30c-6-6-6-16 0-24 6 8 6 18 0 24z"/>`,
};

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (o, id, n) => Object.keys(o)[hash(id + n) % Object.keys(o).length];

export function look(b) {
  const scheme = SCHEMES[b.scheme] ?? SCHEMES[pick(SCHEMES, b.id, 's')];
  const motif = MOTIFS[b.motif] ? b.motif : pick(MOTIFS, b.id, 'm');
  return { scheme, motif };
}

const vars = ([paper, ink, second]) => `--pb-paper:${paper};--pb-ink:${ink};--pb-second:${second}`;
// Near-black paper: the logo turns over, a white disc with a black bird.
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((l, c, i) => l + c * [0.2126, 0.7152, 0.0722][i], 0);
const dark = ([paper]) => (lum(paper) < 0.03 ? ' dark' : '');

// ---- halftone
const CELL = 2.2, N = 200, SEC = 'translate(0 1)', INK = 'translate(0 -.4)';
const cover = {};  // motif -> coverage of its second-colour shapes, N × N, 0..1
const screens = {};  // motif + colour -> blob URL of its dot screen, made once: books share motifs and colours

function coverage(shapes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 100 100"><g fill="#000" stroke="#000">${shapes}</g></svg>`;
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, N, N).data, a = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) a[i] = d[i * 4 + 3] / 255;
      res(a);
    };
    img.onerror = () => res(new Float32Array(N * N));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function sample(a, x, y) {
  let s = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const px = Math.round((x * N) / 100) + dx, py = Math.round((y * N) / 100) + dy;
    if (px < 0 || py < 0 || px >= N || py >= N) continue;
    s += a[py * N + px]; n++;
  }
  return n ? s / n : 0;
}

// A 45° screen. Dots are fullest away from a light at the top centre; the right half reads the left half's
// coverage, so the two sides get the very same dots.
function screen(motif, colour) {
  const key = motif + colour;
  if (screens[key]) return screens[key];
  const a = cover[motif], c = Math.SQRT1_2, k = Math.ceil(75 / CELL);
  let dots = '';
  for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
    const u = i * CELL, v = j * CELL, x = 50 + u * c - v * c, y = 50 + u * c + v * c;
    if (x < 0 || y < 0 || x > 100 || y > 100) continue;
    const cov = sample(a, x < 50 ? x : 100 - x, y);
    if (cov < 0.02) continue;
    const tone = Math.min(1, 0.3 + Math.hypot(x - 50, y - 22) / 85);
    const r = CELL * 0.56 * Math.sqrt(cov * tone);
    if (r >= 0.12) dots += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="${colour}">${dots}</svg>`;
  return (screens[key] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
}

// Rasterises every motif once; covers can be drawn after this resolves.
let ready;
export const prepare = () => (ready ??= Promise.all(Object.entries(MOTIFS).map(async ([m, s]) => { cover[m] = await coverage(s.split('|')[0]); })));

function art(motif, [, , second]) {
  const ink = MOTIFS[motif].split('|')[1];
  return `<svg class="pb-art" viewBox="0 0 100 100" aria-hidden="true">
    <image href="${screen(motif, second)}" width="100" height="100" transform="${SEC}"/><g class="ink" transform="${INK}">${ink}</g></svg>`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function coverHTML(b) {
  const { scheme, motif } = look(b);
  return `<div class="pb${dark(scheme)}" style="${vars(scheme)}">
    <div class="pb-top"><span class="pb-mark">کتاب جیبی</span></div>
    ${art(motif, scheme)}
    <h3 class="pb-title${[...(b.title ?? '')].length > 24 ? ' pb-long' : ''}">${esc(b.title)}</h3>
    <p class="pb-author">${esc(b.author)}</p>
    <svg class="pb-seal" aria-hidden="true"><use href="#i-logo"/></svg><i class="pb-grain" aria-hidden="true"></i>
  </div>`;
}
