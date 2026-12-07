// Footnotes: tidy.py takes them off the foot of the printed page and ties each to its number in the text. The
// number shows small after its word; tapping it opens the note in a card under that line, the text still in view.

const $ = (id) => document.getElementById(id);
let from = null;

export const setBook = () => close();

// After a word's span: one number per note it carries.
export function marks(page, word) {
  return (word.n ?? []).map((k) => {
    const note = page.notes?.[k];
    const s = Object.assign(document.createElement('sup'), { className: 'fn', textContent: note?.m ?? '*' });
    s.note = note;
    s.setAttribute('role', 'button');
    s.tabIndex = 0;
    s.setAttribute('aria-label', `پاورقی ${note?.m ?? ''}`);
    return s;
  });
}

export function show(el) {
  const note = el.note, card = $('note');
  if (!note) return;
  $('noteLabel').textContent = `پاورقی ${note.m}`;
  $('noteText').textContent = note.t;
  document.querySelectorAll('.fn.active').forEach((x) => x.classList.remove('active'));
  el.classList.add('active');
  from = el;
  card.classList.add('open');
  const r = el.getBoundingClientRect(), m = 12, line = parseFloat(getComputedStyle($('prose')).lineHeight) || 36;
  const ch = card.offsetHeight, cw = card.offsetWidth;
  // Under the line, where there is room; over it otherwise.
  const below = r.top + line * .6 + m;
  const top = below + ch < innerHeight - m ? below : Math.max(m, r.top - line * .4 - ch - m);
  card.style.top = `${top}px`;
  card.style.left = `${Math.min(innerWidth - cw - m, Math.max(m, r.left + r.width / 2 - cw / 2))}px`;
}

export function close() {
  const card = $('note');
  if (!card.classList.contains('open')) return;
  card.classList.remove('open');
  document.querySelectorAll('.fn.active').forEach((x) => x.classList.remove('active'));
  if (from && document.activeElement?.closest?.('#note')) from.focus();
  from = null;
}

document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#note')) close(); });
document.addEventListener('scroll', (e) => { if (!e.target.closest?.('#note')) close(); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') close();
  const fn = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.fn');
  if (fn) { e.preventDefault(); show(fn); }
});
$('noteX').addEventListener('click', close);
