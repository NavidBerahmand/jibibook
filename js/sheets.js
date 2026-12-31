// Everything that opens over a screen: sheets, the settings panel and pop-up menus. A sheet can be drawn down with a
// finger, and while one is open it holds one history entry, so the phone's back gesture closes it instead of leaving
// the screen behind it (as in سُرایش). A sheet with an address of its own (/about) shows it for as long as it is open.

import { refreshEdges } from './edges.js';
import { go, where } from './paths.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
let opener = null, entry = false, skip = 0, after = null, under = '';

const OPEN = ['.sheet', '.panel', '.popmenu'].map((s) => `${s}:not([hidden]):not(.closing)`).join();
const HOLDS = ['.sheet', '.panel'].map((s) => `${s}:not([hidden]):not(.closing)`).join();
const top = () => [...document.querySelectorAll(OPEN)].pop();
const card = (el) => (el.matches('.sheet') ? el.firstElementChild : el);

export function openEl(el, from, address = '') {
  closeAll();
  opener = from ?? document.activeElement;
  clearTimeout(el.closing);
  el.classList.remove('closing');
  card(el).style.transform = '';
  el.hidden = false;
  if (from?.hasAttribute('aria-haspopup')) from.setAttribute('aria-expanded', 'true');
  if (!el.matches('.sheet, .panel')) return;
  if (entry) history.replaceState({ sheet: true }, '', address || under);  // from one sheet to the next
  else if (!address || where() !== address) { under = where(); history.pushState({ sheet: true }, '', address || under); }
  entry = true;  // where the address was there already, the reader came forward to a sheet closed before
}

export function closeEl(el) {
  if (el.hidden || el.classList.contains('closing')) return;
  if (opener?.hasAttribute?.('aria-expanded')) opener.setAttribute('aria-expanded', 'false');
  if (el.matches('.sheet, .panel') && !still.matches) {
    el.classList.add('closing');
    el.closing = setTimeout(() => { el.hidden = true; el.classList.remove('closing'); card(el).style.transform = ''; }, 230);
  } else el.hidden = true;
  if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus({ preventScroll: true });
  opener = null;
  if (el.matches('.sheet, .panel')) setTimeout(refreshEdges, 260);
  setTimeout(settle);  // after this tick, in case another sheet takes this one's place
}
export function closeAll() {
  for (const el of document.querySelectorAll('.sheet, .panel, .popmenu:not(.sub)')) closeEl(el);
  for (const el of document.querySelectorAll('.popmenu.sub')) el.hidden = true;
}
function settle() {
  if (!entry || document.querySelector(HOLDS)) return;
  entry = false; skip++;
  history.back();
}
// Runs f once the sheet just closed has given its history entry back, so f may set the address of what is under it.
export function closed(f) { if (entry) after = f; else f(); }
// Goes to another address from inside a sheet: it takes over the sheet's history entry, so back is not a dead step.
export function leave(to) {
  const held = entry;
  entry = false;
  closeAll();
  go(to, held, { in: true });
}
addEventListener('popstate', () => {
  if (skip) { skip--; const f = after; after = null; f?.(); return; }
  if (entry) { entry = false; closeAll(); }
});

document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-close]');
  if (x) closeEl(x.closest('.sheet, .panel'));
  else if (e.target.matches('.sheet')) closeEl(e.target);  // the dimmed space around the card
});
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('[aria-haspopup]')) return;
  for (const el of document.querySelectorAll('.popmenu:not([hidden]), .panel:not([hidden])')) {
    if (el.contains(e.target) || e.target.closest('.sheet')) continue;
    if (el.matches('.sub')) el.hidden = true; else closeEl(el);
  }
});
addEventListener('keydown', (e) => {
  const t = e.key === 'Escape' && top();
  if (!t) return;
  e.preventDefault();
  if (t.matches('.sub')) t.hidden = true; else closeEl(t);
});

// Follows the finger down from the top of its content, and closes past a third of the way or on a flick.
for (const el of document.querySelectorAll('.sheet, .panel')) {
  const c = card(el);
  let y0 = 0, last = 0, t = 0, v = 0, d = 0, on = null;
  c.addEventListener('touchstart', (e) => {
    on = e.touches.length > 1 || e.target.closest('input, textarea, .popmenu') ? false : null;
    y0 = last = e.touches[0].clientY; t = e.timeStamp; v = d = 0;
  }, { passive: true });
  c.addEventListener('touchmove', (e) => {
    if (on === false) return;
    const y = e.touches[0].clientY;
    if (on === null) {
      if (Math.abs(y - y0) < 6) return;
      const list = e.target.closest('.rows, .groups, .sh-scroll');
      on = y > y0 && !(list?.scrollTop > 0);
      if (!on) return;
      y0 = y;
      c.style.transition = 'none';
    }
    e.preventDefault();
    v = .7 * ((y - last) / Math.max(1, e.timeStamp - t)) + .3 * v;
    last = y; t = e.timeStamp; d = Math.max(0, y - y0);
    c.style.transform = `translateY(${d}px)`;
  }, { passive: false });
  const end = () => {
    if (!on) return;
    on = null;
    c.style.transition = '';
    if (d > c.offsetHeight / 3 || v > .6) { closeEl(el); return; }
    c.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
    c.style.transform = '';
  };
  c.addEventListener('touchend', end);
  c.addEventListener('touchcancel', end);
}
