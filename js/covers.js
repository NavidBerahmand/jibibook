// Pocket-book covers and spines, drawn from the catalogue alone so every book gets one, however many there are:
// a colour scheme, a two-colour screen-print motif (printed slightly out of register, as cheap paperbacks were),
// the series mark and number, title and author. A book may name its scheme and motif in index.json; otherwise
// both come from its id.

import { fa } from './util.js';

// [paper, ink, second colour]
export const SCHEMES = {
  red: ['#c8372b', '#1b1714', '#f0e6cf'],
  cream: ['#efe5cc', '#1b1714', '#c8372b'],
  black: ['#1f1b18', '#efe5cc', '#d9a425'],
  mustard: ['#d9a425', '#1b1714', '#c8372b'],
  teal: ['#1f6461', '#f0e6cf', '#e9a23b'],
  cobalt: ['#27467f', '#f0e6cf', '#e5533d'],
  olive: ['#5e6b34', '#f2e9d2', '#e0b13a'],
  rose: ['#e7b5a3', '#1b1714', '#27467f'],
};

// Each motif is drawn twice: once in the second colour, once in ink a hair off, so the two "plates" misregister.
const MOTIFS = {
  owl: `<circle cx="36" cy="44" r="15"/><circle cx="64" cy="44" r="15"/><path d="M50 50l-6 10h12z"/><path d="M18 30c10 6 22 6 32 2c10 4 22 4 32-2" fill="none" stroke-width="3"/><path d="M26 74c8 10 40 10 48 0" fill="none" stroke-width="3"/>|<circle cx="36" cy="44" r="5"/><circle cx="64" cy="44" r="5"/>`,
  eyes: `<path d="M10 50C26 26 74 26 90 50C74 74 26 74 10 50z"/>|<circle cx="50" cy="50" r="13"/><path d="M22 34l-6-8M36 28l-3-9M50 26v-9M64 28l3-9M78 34l6-8" fill="none" stroke-width="2.6"/>`,
  drops: `<path d="M30 22c8 12 12 18 12 24a12 12 0 0 1-24 0c0-6 4-12 12-24z"/><path d="M62 40c8 12 12 18 12 24a12 12 0 0 1-24 0c0-6 4-12 12-24z"/><path d="M40 62c6 9 9 13 9 18a9 9 0 0 1-18 0c0-5 3-9 9-18z"/>|<path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  fish: `<path d="M18 50c14-20 44-22 58 0c-14 22-44 20-58 0z"/><path d="M76 50l16-14v28z"/>|<circle cx="32" cy="46" r="3.5"/><circle cx="20" cy="24" r="3" fill="none" stroke-width="2"/><circle cx="28" cy="14" r="2" fill="none" stroke-width="2"/><path d="M8 78c10-6 20 6 30 0s20 6 30 0s16 6 24 0" fill="none" stroke-width="2.6"/>`,
  nib: `<path d="M50 8l22 40l-22 44l-22-44z"/>|<path d="M50 48v44" fill="none" stroke-width="2.6"/><circle cx="50" cy="44" r="5"/><path d="M14 92h72" fill="none" stroke-width="2.6"/>`,
  bell: `<path d="M50 14c-16 0-24 14-24 30v20l-8 10h64l-8-10V44c0-16-8-30-24-30z"/>|<circle cx="50" cy="82" r="6"/><path d="M50 6v8" fill="none" stroke-width="3"/>`,
  houses: `<path d="M8 90V52l16-14l16 14v38z"/><path d="M40 90V40l18-16l18 16v50z"/><path d="M76 90V56l10-9l10 9v34z"/>|<path d="M18 62h10v10H18zM50 52h8v8h-8zM50 68h8v8h-8zM82 66h6v8h-6z"/>`,
  field: `<circle cx="66" cy="32" r="16"/>|<path d="M6 58h88M6 68h88M6 78h88M6 88h88" fill="none" stroke-width="3"/><path d="M24 58V40l8-8l8 8v18" fill="none" stroke-width="2.6"/>`,
  orbits: `<circle cx="50" cy="50" r="10"/><circle cx="82" cy="36" r="5"/><circle cx="22" cy="70" r="4"/>|<ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke-width="2.4" transform="rotate(120 50 50)"/>`,
  sunset: `<path d="M14 62a36 36 0 0 1 72 0z"/>|<path d="M6 68h88M14 76h72M24 84h52M34 92h32" fill="none" stroke-width="3"/>`,
  news: `<path d="M14 14h72v76H14z"/>|<path d="M22 24h56M22 32h56" fill="none" stroke-width="3.4"/><path d="M22 44h24M22 51h24M22 58h24M22 65h24M22 72h24M22 79h24M54 44h24M54 51h24M54 58h24M54 65h24M54 72h24M54 79h24" fill="none" stroke-width="2"/>`,
  road: `<path d="M50 92c-30-10 24-26-4-40c-20-10 14-22 4-40" fill="none" stroke-width="12"/>|<path d="M50 92c-30-10 24-26-4-40c-20-10 14-22 4-40" fill="none" stroke-width="2" stroke-dasharray="4 5"/><path d="M68 30a10 10 0 0 1 20 0v8H68z"/>`,
  moon: `<path d="M58 14a34 34 0 1 0 22 58a28 28 0 1 1-22-58z"/>|<path d="M24 24l2 6l6 2l-6 2l-2 6l-2-6l-6-2l6-2zM80 18l1.5 4l4 1.5l-4 1.5l-1.5 4l-1.5-4l-4-1.5l4-1.5zM84 50l1.5 4l4 1.5l-4 1.5l-1.5 4l-1.5-4l-4-1.5l4-1.5z"/>`,
};

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (o, id, n) => Object.keys(o)[hash(id + n) % Object.keys(o).length];

export function look(b) {
  const scheme = SCHEMES[b.scheme] ?? SCHEMES[pick(SCHEMES, b.id, 's')];
  return { scheme, motif: MOTIFS[b.motif] ?? MOTIFS[pick(MOTIFS, b.id, 'm')] };
}

// One of three wear textures, flipped either way, so no two neighbours on the shelf are worn alike.
const wear = (id) => { const n = hash(id + 'w'); return `w${n % 3}${n & 4 ? ' fx' : ''}${n & 8 ? ' fy' : ''}`; };

const vars = ([paper, ink, second]) => `--pb-paper:${paper};--pb-ink:${ink};--pb-second:${second}`;

function art(motif) {
  const [second, ink] = motif.split('|');
  return `<svg class="pb-art" viewBox="0 0 100 100" aria-hidden="true">
    <g class="pl1" transform="translate(1.6 1.2)">${second}${ink}</g><g class="pl2">${second}</g><g class="pl3">${ink}</g></svg>`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const surname = (a) => (a ?? '').split(/[،,]/)[0].trim().split(/\s+/).at(-1) ?? '';

export function coverHTML(b) {
  const { scheme, motif } = look(b);
  return `<div class="pb ${wear(b.id)}" style="${vars(scheme)}">
    <div class="pb-top"><span class="pb-mark">کتاب جیبی</span><span class="pb-no">${fa(b.no ?? '')}</span></div>
    ${art(motif)}
    <h3 class="pb-title">${esc(b.title)}</h3>
    <p class="pb-author">${esc(b.author)}</p>
    <span class="pb-seal" aria-hidden="true">جیبی</span>
  </div>`;
}

export function spineHTML(b) {
  const { scheme } = look(b);
  return `<div class="ps ${wear(b.id)}" style="${vars(scheme)}">
    <span class="ps-no">${fa(b.no ?? '')}</span>
    <span class="ps-title${b.title.length > 20 ? ' long xl' : b.title.length > 13 ? ' long' : ''}">${esc(b.title)}</span>
    <span class="ps-author">${esc(surname(b.author))}</span>
    <span class="ps-mark" aria-hidden="true">ج</span>
  </div>`;
}
