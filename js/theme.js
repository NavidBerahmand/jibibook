// Reading settings and the themes. A theme is a page colour and a text colour with a light and a night version
// (css/themes.css); `appearance` picks the version: light unless the reader chose dark, or to follow the device.

import { get, onChange, set } from './store.js';

export const THEMES = [
  ['original', 'اصلی'], ['quiet', 'آرام'], ['paper', 'کاغذ'],
  ['bold', 'پررنگ'], ['calm', 'آسوده'], ['focus', 'تمرکز'],
];
export const TURNS = [['slide', 'ورق کشویی'], ['fade', 'محو سریع'], ['scroll', 'اسکرول']];
export const FONTS = [['kahroba', 'کهربا', '"Kahroba"'], ['vazirmatn', 'وزیرمتن', '"Vazirmatn"'], ['parastoo', 'پرستو', '"Parastoo"']];
export const LOOKS = [['light', 'روشن'], ['dark', 'تیره'], ['auto', 'همراه دستگاه']];
const LAYOUT = { font: 'kahroba', weight: 390, leading: 2.05, margin: 1, justify: true };
const DEFAULTS = { size: 1, theme: 'original', appearance: 'light', turn: 'slide', light: 1, ...LAYOUT };

export const settings = {
  get: () => ({ ...DEFAULTS, ...get('settings', {}) }),
  set(patch) { set('settings', { ...get('settings', {}), ...patch }); apply(); },
  resetLayout() { this.set(LAYOUT); },
};

const root = document.documentElement, darkQuery = matchMedia('(prefers-color-scheme: dark)');
const hostDark = () => (root.dataset.theme === 'dark' || root.dataset.theme === 'light' ? root.dataset.theme === 'dark' : darkQuery.matches);
export const isDark = (s = settings.get()) => (s.appearance === 'auto' ? hostDark() : s.appearance === 'dark');

// The strip behind the phone's status bar takes the colour of what lies under it: the app's paper, or the book's page.
let reading = false;
export function setPage(on) { reading = on; root.classList.toggle('reading', on); tint(); }
const tint = () => { document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue(reading ? '--page' : '--bg').trim(); };

const listeners = new Set();
export const onApply = (f) => listeners.add(f);

export function apply() {
  const s = settings.get();
  root.dataset.tn = s.theme;
  if (isDark(s)) root.dataset.rt = 'dark'; else delete root.dataset.rt;
  tint();
  const v = (k, x) => root.style.setProperty(k, x);
  v('--read-font', `${(FONTS.find((f) => f[0] === s.font) ?? FONTS[0])[2]}, var(--ui)`);
  v('--text-scale', s.size);
  v('--fw-text', s.weight + (s.theme === 'bold' ? 140 : 0));
  v('--leading', s.leading);
  v('--margin', s.margin);
  v('--align', s.justify ? 'justify' : 'start');
  v('--dim', (1 - s.light).toFixed(2));
  listeners.forEach((f) => f(s));
}

darkQuery.addEventListener?.('change', apply);
new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
onChange(apply);
apply();
