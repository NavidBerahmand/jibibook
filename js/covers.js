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
  armchair: `<path d="M28 14c4-8 40-8 44 0v40H28z"/><path d="M26 58h48v14H26z"/>|<path d="M28 58V16c4-9 40-9 44 0v42" fill="none" stroke-width="2.8"/><path d="M18 46c0-7 10-7 10 0v26H18zM82 46c0-7-10-7-10 0v26h10z"/><path d="M40 6l5 5 5-8 5 8 5-5-2 9H42z"/><path d="M26 58h48M18 72h64M24 72l-4 20M76 72l4 20" fill="none" stroke-width="2.8"/><circle cx="50" cy="28" r="2"/><circle cx="40" cy="38" r="2"/><circle cx="60" cy="38" r="2"/><circle cx="50" cy="48" r="2"/>`,
  twofaces: `<path d="M8 10h26c-3 8-2 13 1 18l7 13c1 3-1 4-4 4l1 6-3 2 2 4c1 6-2 9-9 9-3 4-1 12 5 24H8zM92 10H66c3 8 2 13-1 18l-7 13c-1 3 1 4 4 4l-1 6 3 2-2 4c-1 6 2 9 9 9 3 4 1 12-5 24h26z"/>|<path d="M27 33c3-3 6-3 8 0M73 33c-3-3-6-3-8 0" fill="none" stroke-width="2.6"/><path d="M50 14v74" fill="none" stroke-width="1.6" stroke-dasharray="1.5 5"/><path d="M8 94h84" fill="none" stroke-width="2.6"/>`,
  lamb: `<path d="M50 18c-6-8-18-6-20 3c-9 0-13 10-7 16c-6 6-3 15 5 16c2 20 10 35 22 35s20-15 22-35c8-1 11-10 5-16c6-6 2-16-7-16c-2-9-14-11-20-3z"/>|<path d="M28 42c-10-2-18 2-22 10c8 5 17 4 23-2zM72 42c10-2 18 2 22 10c-8 5-17 4-23-2z"/><circle cx="40" cy="52" r="3"/><circle cx="60" cy="52" r="3"/><path d="M45 72h10l-5 6zM50 78v5" stroke-width="2"/><path d="M36 34c2-5 8-5 9 0c1-5 9-5 10 0c1-5 7-5 9 0" fill="none" stroke-width="2.2"/><path d="M14 94h72" fill="none" stroke-width="2.6"/>`,
  gallowsgate: `<path d="M50 52a17 17 0 0 1 17 17v21H33V69a17 17 0 0 1 17-17z"/><circle cx="50" cy="16" r="7"/>|<path d="M20 90V30h60v60" fill="none" stroke-width="4"/><path d="M20 44l14-14M80 44L66 30" fill="none" stroke-width="2.6"/><path d="M50 30v10" fill="none" stroke-width="2.2"/><ellipse cx="50" cy="47" rx="5" ry="7" fill="none" stroke-width="2.2"/><path d="M8 90h84" fill="none" stroke-width="3"/>`,
  wallclock: `<circle cx="50" cy="36" r="27"/><path d="M42 66h16v20H42z"/>|<circle cx="50" cy="36" r="27" fill="none" stroke-width="3"/><path d="M50 13v5M50 54v5M27 36h5M68 36h5" fill="none" stroke-width="2.6"/><path d="M50 36L37 26M50 36l13-10" fill="none" stroke-width="3"/><circle cx="50" cy="36" r="3"/><path d="M36 62v28h28V62M50 63v14" fill="none" stroke-width="2.4"/><circle cx="50" cy="81" r="5"/><path d="M30 92h40" fill="none" stroke-width="2.8"/>`,
  mihrab: `<path d="M50 14c15 9 24 19 24 34v40H26V48c0-15 9-25 24-34z"/>|<path d="M50 6c19 10 31 23 31 42v40H19V48C19 29 31 16 50 6z" fill="none" stroke-width="2.8"/><path d="M50 14v18" fill="none" stroke-width="1.8"/><path d="M42 40c0-5 3-8 8-8s8 3 8 8l3 9c0 5-5 8-11 8s-11-3-11-8z"/><path d="M36 76h28v12H36z"/><path d="M8 88h84" fill="none" stroke-width="3"/>`,
  armory: `<path d="M50 24c14 0 25 11 25 25S64 74 50 74S25 63 25 49s11-25 25-25z"/>|<path d="M14 10c24 14 46 38 66 72l-5 4C54 56 34 32 10 16zM86 10C62 24 40 48 20 82l5 4c21-30 41-54 65-70z"/><path d="M70 84l14-10M30 84L16 74" fill="none" stroke-width="3.4"/><path d="M80 82l7 9M20 82l-7 9" fill="none" stroke-width="4"/><circle cx="50" cy="49" r="4"/>`,
  twohands: `<path d="M46 90H18V62L8 46c-1-4 4-6 6-3l6 9V20c0-4 6-4 6 0v22V12c0-4 6-4 6 0v29V16c0-4 6-4 6 0v28V24c0-4 6-4 6 0v32c0 8 2 14 2 20zM54 90h28V62l10-16c1-4-4-6-6-3l-6 9V20c0-4-6-4-6 0v22V12c0-4-6-4-6 0v29V16c0-4-6-4-6 0v28V24c0-4-6-4-6 0v32c0 8-2 14-2 20z"/>|<path d="M22 62c8 6 14 6 20 2M24 72c6 0 12-3 16-9M78 62c-8 6-14 6-20 2M76 72c-6 0-12-3-16-9" fill="none" stroke-width="2"/><path d="M14 84h34v9H14zM86 84H52v9h34z"/>`,
  reeltwelve: `<circle cx="50" cy="48" r="42"/>|<circle cx="50.0" cy="16.0" r="5.2"/><circle cx="66.0" cy="20.3" r="5.2"/><circle cx="77.7" cy="32.0" r="5.2"/><circle cx="82.0" cy="48.0" r="5.2"/><circle cx="77.7" cy="64.0" r="5.2"/><circle cx="66.0" cy="75.7" r="5.2"/><circle cx="50.0" cy="80.0" r="5.2"/><circle cx="34.0" cy="75.7" r="5.2"/><circle cx="22.3" cy="64.0" r="5.2"/><circle cx="18.0" cy="48.0" r="5.2"/><circle cx="22.3" cy="32.0" r="5.2"/><circle cx="34.0" cy="20.3" r="5.2"/><circle cx="50" cy="48" r="42" fill="none" stroke-width="2.4"/><circle cx="50" cy="48" r="20" fill="none" stroke-width="2.2"/><circle cx="50" cy="48" r="5"/><path d="M50 32v9M50 55v9M34 48h9M57 48h9" fill="none" stroke-width="2.6"/><path d="M10 95h80" fill="none" stroke-width="2.6"/>`,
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
