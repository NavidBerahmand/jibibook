// Turning pages by hand: swipes, taps at the sides, the keyboard, a trackpad or mouse wheel; and a tap on a word
// for its scan or on a note number for the note.

import { drag, go, place, view } from './pager.js';
import { close as closeScan, holdsPage, peek, SCANS, showScan } from './scan.js';
import { show as showNote } from './notes.js';
import { $ } from './util.js';

const reader = $('reader'), vp = $('viewport'), flow = $('prose');
const turn = (d) => go(view().cur + d);

const overlay = () => !!String(getSelection()).trim() || !!document.querySelector('.popmenu:not([hidden]), .panel:not([hidden])');
const busy = () => overlay() || !!document.querySelector('.pop.open');
// lastType comes from pointerdown: a tap's click event may call itself a mouse click (so it seemed in Safari on iPhone).
let down = null, wasBusy = false, swallow = false, lastType = 'mouse';
// In a book that holds its page, pressing on a word shows the scanned page until the finger or button lets go.
// The short wait lets a swipe that starts on a word turn the page instead.
let peekTimer = 0, peeking = false, peekEnd = -1e9;

vp.addEventListener('pointerdown', (e) => {
  // A swipe that turned the page meant to swallow its own click, but a touch drag never sends one; left set,
  // it would eat the next tap instead.
  swallow = false;
  wasBusy = busy();
  lastType = e.pointerType;
  down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, type: e.pointerType, moved: false, dx: 0 };
  const w = holdsPage() && !wasBusy && e.button === 0 && e.target.closest('.w');
  if (w) peekTimer = setTimeout(() => { peekTimer = 0; peeking = true; down = null; peek(+w.dataset.k); }, 160);
});
function endPeek(e) {
  clearTimeout(peekTimer); peekTimer = 0;
  if (peeking) { peeking = false; peekEnd = e.timeStamp; closeScan(); }
}
document.addEventListener('pointerup', endPeek, true);
document.addEventListener('pointercancel', endPeek, true);
// Safari can end a long touch without a pointer event; the touch events still come.
document.addEventListener('touchend', endPeek, true);
document.addEventListener('touchcancel', endPeek, true);
vp.addEventListener('contextmenu', (e) => { if (holdsPage()) e.preventDefault(); });
vp.addEventListener('pointermove', (e) => {
  if (peekTimer && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { clearTimeout(peekTimer); peekTimer = 0; }
  const { mode } = view();
  if (!down || e.pointerId !== down.id || down.type === 'mouse' || mode === 'scroll' || wasBusy) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (!down.moved) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
    if (e.timeStamp - down.t > 450 || String(getSelection()).trim()) { down = null; return; }  // a long press is selecting text
    down.moved = true;
    vp.setPointerCapture(e.pointerId);
    flow.style.transition = 'none';
  }
  down.dx = dx;
  if (mode === 'slide') drag(dx);
});
function release(e) {
  if (!down?.moved) { down = null; return; }
  const { dx, t } = down, v = dx / Math.max(1, e.timeStamp - t), { W } = view();
  down = null; swallow = true;
  if (dx > W * .18 || (dx > 30 && v > .4)) turn(1);
  else if (dx < -W * .18 || (dx < -30 && v < -.4)) turn(-1);
  else place(true, false);
}
vp.addEventListener('pointerup', release);
vp.addEventListener('pointercancel', release);

vp.addEventListener('click', (e) => {
  if (swallow) { swallow = false; return; }
  if (e.timeStamp - peekEnd < 500) return;  // the click that ends a held page
  // Tapping or clicking a word shows its scan, with the buttons around the page. While the card is open, a tap
  // anywhere outside it only closes it, so a stray tap on a word doesn't move the card there.
  const fn = !wasBusy && e.target.closest('.fn');
  if (fn) { showNote(fn); return; }
  const word = SCANS && !wasBusy && !holdsPage() && !String(getSelection()).trim() && e.target.closest('.w');
  if (word) { showScan(+word.dataset.k); reader.classList.add('chrome'); return; }
  if (wasBusy || String(getSelection()).trim()) return;
  const { mode, W } = view(), f = (e.clientX - vp.getBoundingClientRect().left) / W;
  if (mode !== 'scroll' && lastType !== 'mouse') {
    if (f < .25) { turn(1); return; }
    if (f > .75) { turn(-1); return; }
  }
  reader.classList.toggle('chrome');
});
for (const el of reader.querySelectorAll('.chrome-top, .chrome-bot')) {
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.ctitle, .pnum')) reader.classList.toggle('chrome'); });
}
$('turnNext').addEventListener('click', () => turn(1));
$('turnPrev').addEventListener('click', () => turn(-1));

addEventListener('keydown', (e) => {
  if (!view().open || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea') || (e.key === ' ' && e.target.closest('.fn')) || document.querySelector('.sheet:not([hidden]), .scanpage.open')) return;
  const next = { ArrowLeft: 1, PageDown: 1, ' ': 1, ArrowRight: -1, PageUp: -1 }[e.key];
  if (!next || (view().mode === 'scroll' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault();
  turn(e.shiftKey && e.key === ' ' ? -1 : next);
});

// A sideways trackpad swipe drags the page under the fingers, as a finger does on a phone, and turns it once it has
// gone far enough; the momentum that follows is ignored until it dies away or the fingers come down again.
// A mouse wheel, or an up-and-down swipe, turns one page per run of notches.
let wheelDrag = 0, wheelSum = 0, wheelLock = false, wheelLast = 0, wheelTimer = null;
vp.addEventListener('wheel', (e) => {
  const { mode, W } = view();
  if (mode === 'scroll' || e.ctrlKey) return;
  e.preventDefault();
  const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), size = Math.abs(side ? e.deltaX : e.deltaY);
  if (wheelLock && size > Math.max(8, wheelLast * 2)) wheelLock = false;  // momentum only shrinks: a jump is a new swipe
  wheelLast = size;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(wheelEnd, 140);
  if (wheelLock) return;
  if (side && mode === 'slide' && e.deltaMode === 0) {
    wheelDrag -= e.deltaX;
    const edge = drag(wheelDrag);
    if (!edge && Math.abs(wheelDrag) > Math.min(W * .2, 140)) wheelTurn(Math.sign(wheelDrag));
    return;
  }
  wheelSum += side ? -e.deltaX : e.deltaY;
  if (Math.abs(wheelSum) > 40) wheelTurn(Math.sign(wheelSum));
}, { passive: false });
function wheelTurn(d) { wheelLock = true; wheelDrag = 0; wheelSum = 0; turn(d); }
function wheelEnd() {
  wheelLock = false; wheelLast = 0; wheelSum = 0;
  if (!wheelDrag) return;
  const d = wheelDrag;
  wheelDrag = 0;
  if (Math.abs(d) > Math.min(view().W * .08, 60)) turn(Math.sign(d)); else place(true, false);
}
