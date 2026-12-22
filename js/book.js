// A book's own sheet, over the library: what it is, one button to read it, and what can be done with it.

import { coverHTML } from './covers.js';
import { drop, isBusy, isKept, keep, onKept } from './offline.js';
import { isDone, isReading, isWanted, pct, setDone, setWanted } from './shelf.js';
import { closeEl, leave, openEl } from './sheets.js';
import { $, fa, share, toast } from './util.js';

let book = null, changed = () => {};
export const onMark = (f) => { changed = f; };

export function openBook(b, from) {
  book = b;
  $('bCover').innerHTML = coverHTML(b);
  $('bTitle').textContent = b.title;
  $('bAuthor').textContent = b.author;
  $('bMeta').textContent = [b.shelf, b.publisher, b.year && `چاپ ${fa(b.year)}`, `${fa(b.pages)} صفحه`].filter(Boolean).join(' · ');
  $('bBlurb').textContent = b.blurb ?? '';
  $('bookSheet').querySelector('.sh-scroll').scrollTop = 0;
  paint();
  openEl($('bookSheet'), from);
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
  act('bWant', isWanted(id), 'می‌خواهم بخوانم');
  act('bKeep', isKept(id), isBusy(id) ? 'در حال دانلود' : isKept(id) ? 'دانلود شده' : 'دانلود', isBusy(id));
  act('bDone', isDone(id), 'تمام‌شده');
  $('bKeep').querySelector('use').setAttribute('href', isKept(id) ? '#i-kept' : '#i-cloud');
}
onKept(paint);

$('bRead').addEventListener('click', () => leave(`#book-${book.id}`));
$('bWant').addEventListener('click', () => { setWanted(book.id, !isWanted(book.id)); paint(); changed(); });
$('bDone').addEventListener('click', () => { setDone(book.id, !isDone(book.id)); paint(); changed(); });
$('bKeep').addEventListener('click', async () => {
  const { id } = book;
  if (isBusy(id)) return;
  if (isKept(id)) { await drop(id); toast('دانلود حذف شد'); return; }
  if (!await keep(id)) toast('دانلود نشد. اینترنت را بررسی کنید');
});
$('bShare').addEventListener('click', () => {
  const { id, title, author } = book;
  closeEl($('bookSheet'));
  share({ title, text: `«${title}»، ${author}`, url: `${location.origin}${location.pathname}#book-${id}` });
});
