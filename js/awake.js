// Keeps the screen from going dark over a page being read, as a book reader does: from each turn of a page for five
// minutes, which is longer than any page takes, and no longer than that if the phone was put down.

const HOLD = 5 * 60e3;
let lock = null, timer = null;

async function hold() {
  clearTimeout(timer);
  timer = setTimeout(rest, HOLD);
  if (lock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } catch {}
}
export function rest() { clearTimeout(timer); timer = null; lock?.release().catch(() => {}); lock = null; }
document.addEventListener('reader:page', hold);
document.addEventListener('visibilitychange', () => { if (timer && document.visibilityState === 'visible') hold(); });
