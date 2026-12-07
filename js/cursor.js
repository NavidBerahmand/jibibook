// The library's own cursor, on mouse and trackpad: a ring that follows with a little lag, shrinks over a spine and
// over buttons, and over the open front swells into a red disc that says «باز کن».

// Returns wake(): the ring's loop runs only while it is catching up with the pointer or the shelf is moving.
export function createCursor(el, shelf, isOpen) {
  if (!matchMedia('(pointer: fine)').matches) return () => {};
  let mx = -100, my = -100, x = -100, y = -100, target = null, last = 0, shown = false, raf = 0, idle = 0;
  const wake = () => { idle = 0; if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; target = e.target; if (e.pointerType === 'mouse') shown = true; wake(); });
  document.addEventListener('pointerleave', () => { shown = false; wake(); });
  const tick = (now) => {
    raf = 0;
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
    // A few frames past the last movement, so the classes settle with the shelf.
    if (Math.abs(mx - x) + Math.abs(my - y) > 0.1 || ++idle < 10) raf = requestAnimationFrame(tick);
  };
  wake();
  return wake;
}
