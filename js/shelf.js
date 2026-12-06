// The 3D shelf: every book stands spine out, the one in the middle turns to show its front. One spring (s chases T,
// in book units) drives everything, in one requestAnimationFrame loop. Books run right to left: a higher index
// stands further left, and a book turns out to its left side, where a Persian book's front is.

import { coverHTML, spineHTML } from './covers.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (x) => x * x * (3 - 2 * x);
// Half a front's extra width, eased in as a book comes to the middle, so the shelf never jumps.
const B = (r) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
const mod = (a, n) => ((a % n) + n) % n;
const LEAN = 4.5, PERSPECTIVE = 2200;

export function createShelf({ root, shelf, stage, play, onActive, onOpen }) {
  let books = [], N = 0, L = 0, els = [], lifts = [];
  let s = 0, T = 0, active = -1, hover = -1;
  let H = 0, ws = 0, d = 0, gap = 0, W = 0, cy = 0;
  let mx = -1e4, my = -1e4, tiltX = 0, tiltY = 0, onFront = false, isOpen = false;
  let drag = null, swallowClick = false, wheelTimer = 0, last = 0, running = false, still = 0;

  function measure() {
    const probe = Object.assign(document.createElement('div'), { style: 'position:absolute;visibility:hidden;height:var(--H)' });
    root.append(probe);
    H = probe.getBoundingClientRect().height;
    probe.remove();
    ws = H * 0.17; d = H * (4.25 / 6.87); gap = H * 0.03; W = innerWidth;  // d: a mass-market paperback's front
    for (const [k, v] of [['--Hpx', H], ['--ws', ws], ['--d', d]]) root.style.setProperty(k, `${v}px`);
    where();
    still = 0;
  }
  const where = () => { const r = shelf.getBoundingClientRect(); cy = r.top + r.height / 2; };

  function setBooks(list, focus = 0) {
    books = list; N = list.length; stage.textContent = ''; els = []; lifts = [];
    if (!N) return;
    const copies = Math.max(3, Math.ceil(30 / N));
    L = copies * N;
    for (let v = 0; v < L; v++) {
      const el = Object.assign(document.createElement('div'), { className: 'tape' });
      el.innerHTML = `<div class="face sp">${spineHTML(books[v % N])}</div><div class="face cv">${coverHTML(books[v % N])}</div>`;
      el.addEventListener('pointerenter', () => { hover = v; });
      el.addEventListener('pointerleave', () => { if (hover === v) hover = -1; });
      el.addEventListener('click', () => {
        if (swallowClick) { swallowClick = false; return; }
        const r = rel(v);
        if (Math.abs(r) < 0.5) onOpen(); else T = Math.round(T + r);
        still = 0;
      });
      els.push({ el, sp: el.firstChild, cv: el.lastChild, shown: true });
      lifts.push(0);
      stage.append(el);
    }
    s = T = Math.floor(copies / 2) * N + focus;
    active = -1; still = 0;
  }

  const rel = (v) => { let r = mod(v - s, L); if (r >= L / 2) r -= L; return r; };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!running || !N) return;
    const k = drag?.moved ? 18 : 5.2;
    if (reduce.matches) s = T; else { s += (T - s) * (1 - Math.exp(-k * dt)); if (Math.abs(T - s) < 1e-4) s = T; }
    if (Math.abs(s) > 1e5) { const sh = Math.round(s / N) * N; s -= sh; T -= sh; }

    const a = mod(Math.round(s), N);
    if (a !== active) { const dir = Math.sign(T - s) || 1; active = a; onActive(a, dir); still = 0; }

    onFront = !isOpen && Math.abs(mx - W / 2) < 0.55 * d && Math.abs(my - cy) < 0.55 * H && Math.abs(T - s) < 0.3;
    const seen = mx > -1e3;  // no pointer yet (touch, or before the first move): no tilt
    const tY = !seen ? 0 : onFront ? ((mx - W / 2) / (0.55 * d)) * 9 : ((mx - W / 2) / W) * 5;
    const tX = onFront ? (-(my - cy) / (H / 2)) * 6 : 0;
    const e7 = reduce.matches ? 1 : 1 - Math.exp(-7 * dt), e12 = reduce.matches ? 1 : 1 - Math.exp(-12 * dt);
    tiltY += (tY - tiltY) * e7; tiltX += (tX - tiltX) * e7;

    // Once nothing moves, stop writing styles until something does.
    const busy = s !== T || Math.abs(tY - tiltY) > 0.01 || Math.abs(tX - tiltX) > 0.01 || lifts.some((l, v) => Math.abs((hover === v ? 1 : 0) - l) > 0.002);
    if (!busy && still > 2) return;
    still = busy ? 0 : still + 1;

    for (let v = 0; v < L; v++) {
      const it = els[v], r = rel(v);
      const x = -(r * (ws + gap) + (d - ws + 1.6 * gap) * B(r));
      if (Math.abs(x) > W / 2 + 1.5 * d) { if (it.shown) { it.el.style.visibility = 'hidden'; it.shown = false; } continue; }
      if (!it.shown) { it.el.style.visibility = ''; it.shown = true; }
      const o = smooth(Math.max(0, 1 - Math.abs(r)));
      lifts[v] += ((hover === v && Math.abs(r) > 0.5 ? 1 : 0) - lifts[v]) * e12;
      const y = -o * 0.025 * H - lifts[v] * 0.045 * H;
      it.el.style.transform = `translate3d(${x}px,${y}px,${o * 0.2 * H}px) rotateZ(${LEAN * o}deg) rotateX(${tiltX * o}deg) rotateY(${90 * o + tiltY * o}deg)`;
      it.el.style.zIndex = Math.round(100 - Math.abs(r) * 4);
      it.sp.style.setProperty('--shade', (o * 0.55).toFixed(3));
      it.cv.style.setProperty('--shade', ((1 - o) * 0.5).toFixed(3));
    }
    play.style.transform = `scale(${isOpen ? 0 : smooth(Math.max(0, 1 - Math.abs(T - s) * 3))})`;
  }
  requestAnimationFrame(frame);

  // ---- input
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });
  addEventListener('resize', () => { if (running) measure(); });
  addEventListener('scroll', where, { passive: true });

  shelf.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { x: e.clientX, T0: T, id: e.pointerId, moved: false }; });
  shelf.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; shelf.setPointerCapture(e.pointerId); }
    if (drag.moved) { T = drag.T0 + dx / (ws + gap); still = 0; }
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) { T = Math.round(T); swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); }
    drag = null; still = 0;
  };
  shelf.addEventListener('pointerup', release);
  shelf.addEventListener('pointercancel', release);
  // A sideways swipe turns the shelf; an up-and-down wheel is left to scroll the page down to the list.
  shelf.addEventListener('wheel', (e) => {
    if (isOpen || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    T -= (e.deltaX / (ws + gap)) * 0.5; still = 0;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { T = Math.round(T); still = 0; }, 160);
  }, { passive: false });

  return {
    start() { running = true; measure(); },
    stop() { running = false; },
    setBooks,
    step(n) { T = Math.round(T) + n; still = 0; },
    go(i) { const c = Math.round(T); T = c + mod(i - mod(c, N) + Math.floor(N / 2), N) - Math.floor(N / 2); still = 0; },
    settle() { T = Math.round(T); },
    setOpen(v) { isOpen = v; still = 0; },
    // Where the open front sits on screen, untilted: its centre, and its size as the perspective enlarges it.
    frontRect() {
      const it = els.find((_, v) => Math.abs(rel(v)) < 0.5);
      if (!it) return null;
      const r = it.cv.getBoundingClientRect(), k = PERSPECTIVE / (PERSPECTIVE - 0.2 * H);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: d * k, h: H * k, lean: LEAN };
    },
    state: () => ({ onFront, overSpine: hover >= 0 && Math.abs(rel(hover)) > 0.5 }),
    get active() { return active; },
  };
}
