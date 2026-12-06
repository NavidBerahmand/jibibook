// The library's own cursor, on mouse and trackpad: a ring that follows with a little lag, shrinks over a spine and
// over buttons, and over the open front swells into a red disc that says «باز کن».

export function createCursor(el, shelf, isOpen) {
  if (!matchMedia('(pointer: fine)').matches) return;
  let mx = -100, my = -100, x = -100, y = -100, target = null, last = 0, shown = false;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; target = e.target; if (e.pointerType === 'mouse') shown = true; });
  document.addEventListener('pointerleave', () => { shown = false; });
  const tick = (now) => {
    requestAnimationFrame(tick);
    if (el.closest('[hidden]')) return;  // the library is hidden behind a book
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const k = 1 - Math.exp(-16 * dt);
    x += (mx - x) * k; y += (my - y) * k;
    el.style.transform = `translate3d(${x}px,${y}px,0)`;
    const st = shelf.state(), open = isOpen();
    const control = target?.closest?.('button, a, input');
    el.classList.toggle('off', !shown);
    el.classList.toggle('open', !open && st.onFront);
    el.classList.toggle('spine', !open && !st.onFront && st.overSpine);
    el.classList.toggle('btn', !!control && !(st.onFront && !open));
  };
  requestAnimationFrame(tick);
}
