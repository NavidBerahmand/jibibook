// Turning pages by hand: swipes, taps at the sides, the keyboard, a trackpad or mouse wheel;
// and a tap on a note number for the note, or on a highlight for its bar.

import { drag, go, place, view } from './pager.js';
import { show as showNote } from './notes.js';
import { openHighlight } from './select.js';
import { $ } from './util.js';

const reader = $('reader'), vp = $('viewport');
const turn = (d) => go(view().cur + d);
const reach = () => { const { mode, W, tall } = view(); return mode === 'scroll' ? tall : W; };  // the screen's length, the way pages turn

const overlay = () => !!String(getSelection()).trim() || !!document.querySelector('.popmenu:not([hidden]), .panel:not([hidden]), .selbar:not([hidden])');
const busy = () => overlay() || !!document.querySelector('.pop.open');
// lastType comes from pointerdown: a tap's click event may call itself a mouse click (so it seemed in Safari on iPhone).
let down = null, wasBusy = false, swallow = false, lastType = 'mouse';

vp.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;  // a second finger, or the palm, leaves the first one's swipe alone
  // A swipe that turned the page meant to swallow its own click, but a touch drag never sends one; left set,
  // it would eat the next tap instead.
  swallow = false;
  wasBusy = busy();
  lastType = e.pointerType;
  down = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, type: e.pointerType, moved: false, dx: 0 };
});
vp.addEventListener('pointermove', (e) => {
  const { mode } = view();
  if (!down || e.pointerId !== down.id || down.type === 'mouse' || wasBusy) return;
  // dx: the way pages turn, towards the next one: right, or up. dy: across it.
  const x = e.clientX - down.x, y = e.clientY - down.y, [dx, dy] = mode === 'scroll' ? [-y, x] : [x, y];
  if (!down.moved) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
    if (e.timeStamp - down.t > 450 || String(getSelection()).trim()) { down = null; return; }  // a long press is selecting text
    down.moved = true;
    down.slack = dx;  // the page sets off from where it lies, not with a leap to the finger
    vp.setPointerCapture(e.pointerId);
  }
  down.dx = dx;
  if (mode !== 'fade') drag(dx - down.slack);
});
function release(e) {
  if (e.pointerId !== down?.id) return;
  if (!down?.moved) { down = null; return; }
  const { dx, t } = down, v = dx / Math.max(1, e.timeStamp - t), far = reach() * .18;
  down = null; swallow = true;
  if (e.type === 'pointercancel') place(true, false);  // the phone took the touch for something of its own
  else if (dx > far || (dx > 30 && v > .4)) turn(1);
  else if (dx < -far || (dx < -30 && v < -.4)) turn(-1);
  else place(true, false);
}
vp.addEventListener('pointerup', release);
vp.addEventListener('pointercancel', release);

vp.addEventListener('click', (e) => {
  if (swallow) { swallow = false; return; }
  const fn = !wasBusy && e.target.closest('.fn');
  if (fn) { showNote(fn); return; }
  if (wasBusy || String(getSelection()).trim()) return;
  const hl = e.target.closest('.hl');
  if (hl) { openHighlight(hl); return; }
  const { W } = view(), f = (e.clientX - vp.getBoundingClientRect().left) / W;
  if (lastType !== 'mouse') {
    if (f < .25) { turn(1); return; }
    if (f > .75) { turn(-1); return; }
  }
  reader.classList.toggle('chrome');
});
for (const el of reader.querySelectorAll('.chrome-top, .chrome-bot')) {
  el.addEventListener('click', (e) => { if (e.target === el || e.target.matches('.ctitle') || e.target.closest('.pnum')) reader.classList.toggle('chrome'); });
}
$('turnNext').addEventListener('click', () => turn(1));
$('turnPrev').addEventListener('click', () => turn(-1));

addEventListener('keydown', (e) => {
  if (!view().open || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea') || (e.key === ' ' && e.target.closest('.fn')) || document.querySelector('.sheet:not([hidden])')) return;
  const next = { ArrowLeft: 1, PageDown: 1, ' ': 1, ArrowRight: -1, PageUp: -1, ...(view().mode === 'scroll' && { ArrowDown: 1, ArrowUp: -1 }) }[e.key];
  if (!next) return;
  e.preventDefault();
  turn(e.shiftKey && e.key === ' ' ? -1 : next);
});

// A trackpad swipe the way pages turn, sideways or up, drags the page under the fingers, as a finger does on a phone,
// and turns it once it has gone far enough; the momentum that follows is ignored until it dies away or the fingers
// come down again.
// A mouse wheel, or a swipe across that way, turns one page per run of notches.
let wheelDrag = 0, wheelSum = 0, wheelLock = false, wheelLast = 0, wheelTimer = null;
vp.addEventListener('wheel', (e) => {
  const { mode } = view();
  if (e.ctrlKey) return;
  e.preventDefault();
  const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), size = Math.abs(side ? e.deltaX : e.deltaY);
  if (wheelLock && size > Math.max(8, wheelLast * 2)) wheelLock = false;  // momentum only shrinks: a jump is a new swipe
  wheelLast = size;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(wheelEnd, 140);
  if (wheelLock) return;
  if (side === (mode === 'slide') && mode !== 'fade' && e.deltaMode === 0) {
    wheelDrag += side ? -e.deltaX : e.deltaY;
    const edge = drag(wheelDrag);
    if (!edge && Math.abs(wheelDrag) > Math.min(reach() * .2, side ? 140 : 90)) wheelTurn(Math.sign(wheelDrag));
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
  if (Math.abs(d) > Math.min(reach() * .08, 60)) turn(Math.sign(d)); else place(true, false);
}
