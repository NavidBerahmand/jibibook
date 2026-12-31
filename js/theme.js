// Reading settings and the colours. A book's page is one of three (css/themes.css); until the reader picks one it goes
// with the app around it, whose `appearance` is light unless the reader chose dark, or to follow the device.

import { setEdges } from './edges.js';
import { get, onChange, set } from './store.js';

export const PAGES = [['paper', 'کاغذ'], ['dusk', 'غروب'], ['ink', 'مرکب']];
// How much of the screen's height the text takes, the size of the letters staying as it is.
export const FILLS = [[1, 'تمام صفحه'], [.79, 'بیشتر صفحه'], [.58, 'نیمی از صفحه'], [.38, 'چند خط']];
// On a screen wide enough for an open book: two pages side by side, or one in the middle.
export const SPREADS = [[1, 'یک صفحه'], [2, 'دو صفحه']];
export const TURNS = [['slide', 'ورق زدن کشویی'], ['fade', 'محو سریع'], ['scroll', 'ورق زدن عمودی']];
export const FONTS = [['kahroba', 'کهربا', '"Kahroba"'], ['vazirmatn', 'وزیرمتن', '"Vazirmatn"'], ['parastoo', 'پرستو', '"Parastoo"']];
export const LOOKS = [['light', 'روشن'], ['dark', 'تیره'], ['auto', 'همراه دستگاه']];
const LAYOUT = { font: 'kahroba', weight: 390, leading: 2.05, margin: 1, justify: true, fill: 1 };
const DEFAULTS = { size: 1, page: null, appearance: 'light', turn: 'slide', sound: false, pages: 2, contrast: 0, ...LAYOUT };

export const settings = {
  get: () => ({ ...DEFAULTS, ...get('settings', {}) }),
  set(patch) { set('settings', { ...get('settings', {}), ...patch }); apply(); },
  resetLayout() { this.set(LAYOUT); },
};

const root = document.documentElement, darkQuery = matchMedia('(prefers-color-scheme: dark)');
const hostDark = () => (root.dataset.theme === 'dark' || root.dataset.theme === 'light' ? root.dataset.theme === 'dark' : darkQuery.matches);
export const pageOf = (s = settings.get()) => (PAGES.some(([id]) => id === s.page) ? s.page : isDark(s) ? 'ink' : 'paper');
export const isDark = (s = settings.get()) => (s.appearance === 'auto' ? hostDark() : s.appearance === 'dark');

// The phone's own bars take the colour of what lies between them: the app's paper, or the book's page. The contrast
// slider takes the page's own two colours to pure black and white, whichever of the two each is nearer: paper to black on
// white, dusk and ink to white on black. The bars go with it.
let reading = false;
export function setPage(on) { reading = on; root.classList.toggle('reading', on); apply(); }
const toward = (hex, end, by) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((c) => Math.round(c + (end - c) * by)).join(' ')})`;
function tint() {
  const css = getComputedStyle(root);
  // Safari may run this before the styles are in; there is nothing to work from yet.
  if (!css.getPropertyValue('--page')) { addEventListener('load', tint, { once: true }); return; }
  const s = settings.get(), dark = pageOf(s) !== 'paper', of = (k, end, by) => toward(css.getPropertyValue(k).trim(), end, by);
  const page = of('--page', dark ? 0 : 255, s.contrast);
  root.style.setProperty('--page-now', page);
  root.style.setProperty('--text-now', of('--text', dark ? 255 : 0, s.contrast));
  setEdges(reading ? page : of('--bg', 0, 0));
}

const listeners = new Set();
export const onApply = (f) => listeners.add(f);

export function apply() {
  const s = settings.get();
  root.dataset.tn = pageOf(s);
  if (reading ? pageOf(s) !== 'paper' : isDark(s)) root.dataset.rt = 'dark'; else delete root.dataset.rt;
  tint();
  const v = (k, x) => root.style.setProperty(k, x);
  v('--read-font', `${(FONTS.find((f) => f[0] === s.font) ?? FONTS[0])[2]}, var(--ui)`);
  v('--text-scale', s.size);
  v('--fw-text', s.weight);
  v('--leading', s.leading);
  v('--margin', s.margin);
  v('--align', s.justify ? 'justify' : 'start');
  listeners.forEach((f) => f(s));
}

darkQuery.addEventListener?.('change', apply);
new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
onChange(apply);
apply();
