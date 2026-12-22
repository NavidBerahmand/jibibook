// A book's page: a sheet of paper that grows out of its front (or out of its row in the list), straightens and
// fills the screen; the lines rise out of their own masks and the cover bleeds in as ink blots. The blots are
// ready-made images that are only scaled, so nothing is filtered per frame (the brief's SVG filter was too heavy
// for a phone).

import { coverHTML } from './covers.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2,.8,.2,1)', SHEET = 'cubic-bezier(.76,0,.18,1)';
// x, y as a share of the cover, start (ms), which blot
const BLOTS = [[.32, .36, 0, 0], [.72, .66, 120, 1], [.52, .14, 220, 2], [.2, .84, 300, 1], [.84, .28, 360, 0], [.55, .95, 420, 2], [.48, .52, 180, 1]];
const GROW = 1250, INK_START = 520;

export function createDetail({ el, art, fill, onClosed }) {
  let from = null, inkRaf = 0, opened = 0;

  const clip = (r) => (r
    ? `inset(${r.y - r.h / 2}px ${innerWidth - r.x - r.w / 2}px ${innerHeight - r.y - r.h / 2}px ${r.x - r.w / 2}px round 3px)`
    : 'inset(0px 0px 0px 0px round 0px)');

  function setMask(sizes) {
    const w = art.clientWidth, h = art.clientHeight;
    const st = art.style;
    st.webkitMaskImage = st.maskImage = BLOTS.map((b) => `url(img/blot-${b[3]}.webp)`).join(',');
    st.webkitMaskSize = st.maskSize = sizes.map((z) => `${z}px ${z}px`).join(',');
    st.webkitMaskPosition = st.maskPosition = BLOTS.map((b, i) => `${b[0] * w - sizes[i] / 2}px ${b[1] * h - sizes[i] / 2}px`).join(',');
  }
  const unmask = () => { const st = art.style; st.webkitMaskImage = st.maskImage = 'none'; };

  function ink(t0) {
    cancelAnimationFrame(inkRaf);
    const full = Math.max(art.clientWidth, art.clientHeight) * 3.4;
    const tick = (now) => {
      const t = now - t0 - INK_START;
      const sizes = BLOTS.map((b) => { const p = Math.min(1, Math.max(0, (t - b[2]) / GROW)); return full * (1 - (1 - p) ** 3); });
      setMask(sizes);
      if (t < GROW + 420) inkRaf = requestAnimationFrame(tick); else unmask();
    };
    inkRaf = requestAnimationFrame(tick);
  }

  function open(book, rect) {
    from = rect;
    fill(book);
    art.innerHTML = coverHTML(book);
    el.scrollTop = 0;
    el.classList.add('on');
    el.getAnimations().forEach((a) => a.cancel());
    const r = rect();
    el.style.transformOrigin = r ? `${r.x}px ${r.y}px` : '50% 50%';
    const fast = reduce.matches;
    el.animate([{ clipPath: clip(r), transform: `rotate(${r?.lean ?? 0}deg)` }, { clipPath: clip(null), transform: 'rotate(0deg)' }],
      { duration: fast ? 1 : 1050, easing: SHEET, fill: 'both' });
    el.querySelectorAll('.d-text .m > *').forEach((n, i) => n.animate([{ transform: 'translateY(calc(100% + 1.6em))' }, { transform: 'none' }],
      { duration: fast ? 1 : 900, delay: fast ? 0 : 620 + i * 75, easing: EASE, fill: 'both' }));
    if (fast) unmask(); else { setMask(BLOTS.map(() => 0)); ink(performance.now()); }
    opened = performance.now();
    el.querySelector('.d-close').focus({ preventScroll: true });
  }

  function close() {
    if (!el.classList.contains('on') || performance.now() - opened < 200) return;
    cancelAnimationFrame(inkRaf);
    const r = from?.();
    if (r) el.style.transformOrigin = `${r.x}px ${r.y}px`;
    const a = el.animate([{ clipPath: clip(null), transform: 'rotate(0deg)' }, { clipPath: clip(r), transform: `rotate(${r?.lean ?? 0}deg)` }],
      { duration: reduce.matches ? 1 : 850, easing: SHEET, fill: 'both' });
    a.onfinish = () => { el.classList.remove('on'); el.getAnimations({ subtree: true }).forEach((x) => x.cancel()); onClosed(); };
  }

  el.querySelector('.d-close').addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('on')) close(); });
  return { open, close, get isOpen() { return el.classList.contains('on'); } };
}
