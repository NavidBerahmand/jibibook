export const $ = (id) => document.getElementById(id);
export const fa = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
// Minutes as a reader would say them.
export function minutes(m) {
  if (m < 1) return 'کمتر از یک دقیقه';
  if (m < 55) return `حدود ${fa(Math.round(m))} دقیقه`;
  const h = m < 600 ? Math.round(m / 30) / 2 : Math.round(m / 60), whole = Math.floor(h), n = whole === 1 ? 'یک' : fa(whole);
  return h === whole ? `حدود ${n} ساعت` : `حدود ${n} ساعت و نیم`;
}
// A count of words, as roughly as it is of use: «۸۰۰ کلمه», «۳۷ هزار کلمه».
export const wordCount = (n) => (n < 1000 ? `${fa(Math.max(1, Math.round(n / 100)) * 100)} کلمه` : `${fa(Math.round(n / 1000))} هزار کلمه`);
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;  // opened from the home screen
export const PUNCT = /^[.،:؛!؟)»\]]+$/;

// Words a..b as running text, with no space before closing punctuation (the page markers are left out).
export function textOf(entries, a, b) {
  let s = '';
  for (let k = Math.max(0, a); k <= Math.min(b, entries.length - 1); k++) {
    const t = entries[k].t;
    if (!t) continue;  // a picture
    s += (s && !PUNCT.test(t) ? ' ' : '') + t;
  }
  return s;
}

let toastTimer = null;
export function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

// The viewer's frame may refuse the async clipboard; a hidden textarea still copies inside the tap.
export async function copy(text, note = 'کپی شد') {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(note);
}

export async function share(data) {
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copy(data.text, 'متن برای اشتراک کپی شد');
}
