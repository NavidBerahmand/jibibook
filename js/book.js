// A book's own sheet, over the library or the book itself: what it is, one button to read it, and what can be done with it.

import { coverHTML } from './covers.js';
import { drop, isBusy, isKept, keep, onKept } from './offline.js';
import { isDone, isReading, isMine, pct, setDone, setMine } from './shelf.js';
import { closeEl, leave, openEl } from './sheets.js';
import { $, isApple, share, toast } from './util.js';

let book = null, changed = () => {};
export const onMark = (f) => { changed = f; };

export function openBook(b, from) {
  book = b;
  $('bCover').innerHTML = coverHTML(b);
  $('bTitle').textContent = b.title;
  $('bAuthor').textContent = b.author;
  $('bMeta').textContent = b.shelf ?? '';
  $('bBlurb').textContent = b.blurb ?? '';
  $('bEpub').href = `/epub/${b.id}.epub`;
  $('bEpub').download = `${b.title}.epub`;
  $('bookSheet').querySelector('.sh-scroll').scrollTop = 0;
  paint();
  openEl($('bookSheet'), from, $('reader').hidden ? `${b.at}?info` : '');  // over the book itself the address stays the book's
  $('bRead').focus({ preventScroll: true });
}

function act(id, on, label, busy = false) {
  $(id).setAttribute('aria-pressed', String(on));
  $(id).classList.toggle('busy', busy);
  $(id).lastElementChild.textContent = label;
}
function paint() {
  if (!book) return;
  const { id } = book;
  $('bRead').textContent = isReading(id) ? `ادامهٔ خواندن · ${pct(id)}` : isDone(id) ? 'دوباره خواندن' : 'خواندن';
  act('bMine', isMine(id), 'کتابخانهٔ من');
  $('bMine').querySelector('use').setAttribute('href', isMine(id) ? '#i-check' : '#i-plus');
  act('bKeep', isKept(id), isBusy(id) ? 'در حال دانلود' : isKept(id) ? 'دانلود شده' : 'دانلود', isBusy(id));
  act('bDone', isDone(id), 'تمام‌شده');
  $('bKeep').querySelector('use').setAttribute('href', isKept(id) ? '#i-kept' : '#i-cloud');
}
onKept(paint);

$('bRead').addEventListener('click', () => {
  if (!$('reader').hidden) closeEl($('bookSheet')); else leave(book.at);  // opened over the book itself, it only steps aside
});
$('bMine').addEventListener('click', () => {
  const on = !isMine(book.id);
  setMine(book.id, on);
  toast(on ? 'به کتابخانه‌تان اضافه شد' : 'از کتابخانه‌تان برداشته شد');
  paint(); changed();
});
$('bDone').addEventListener('click', () => { setDone(book.id, !isDone(book.id)); paint(); changed(); });
$('bKeep').addEventListener('click', async () => {
  const { id } = book;
  if (isBusy(id)) return;
  if (isKept(id)) { await drop(id); toast('دانلود حذف شد'); return; }
  if (!await keep(id)) toast('دانلود نشد. اینترنت را بررسی کنید');
});
// On an iPhone or iPad the share sheet hands the file straight to Books; everywhere else it is a plain download.
$('bEpub').addEventListener('click', async (e) => {
  const a = $('bEpub');
  if (!isApple || a.dataset.plain || !navigator.canShare) return;
  e.preventDefault();
  if (a.classList.contains('busy')) return;
  a.classList.add('busy');
  try {
    const r = await fetch(a.href);
    if (!r.ok) throw new Error(r.status);
    const file = new File([await r.blob()], a.download, { type: 'application/epub+zip' });
    if (!navigator.canShare({ files: [file] })) throw new Error('share');
    await navigator.share({ files: [file] });
  } catch (err) {
    if (err.name === 'AbortError') return;
    if (err instanceof TypeError) { toast('فایل دانلود نشد. اینترنت را بررسی کنید'); return; }
    a.dataset.plain = '1'; a.click(); delete a.dataset.plain;
  } finally { a.classList.remove('busy'); }
});
$('bShare').addEventListener('click', () => {
  const { at, title, author } = book;
  closeEl($('bookSheet'));
  share({ title, text: `«${title}»، ${author}`, url: location.origin + at });
});
