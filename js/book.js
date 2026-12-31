// A book's own sheet, over the library or the book itself: what it is, one button to read it, and what can be done with it.

import { peopleOf } from './catalog.js';
import { drawCover } from './covers.js';
import { ownWords, remove } from './own.js';
import { drop, isBusy, isKept, keep, onKept } from './offline.js';
import { slugOf } from './paths.js';
import { isDone, isReading, isMine, pct, setDone, setMine } from './shelf.js';
import { closeEl, leave, openEl } from './sheets.js';
import { toRead } from './stats.js';
import { $, isApp, isApple, share, toast, wordCount } from './util.js';

// Safari clears what a site keeps after a week without a visit, but not what an app on the home screen does; and the two
// do not share it, so the book has to be added in the app itself.
const OWN = `این کتاب فقط روی همین دستگاه است و جایی فرستاده نمی‌شود.${isApple && !isApp() ? ' آیفون و آیپد ممکن است بعد از مدتی آن را از مرورگر پاک کنند. برای این‌که بماند، اول کتاب جیبی را روی صفحهٔ اصلی نصب کنید و کتاب را همان‌جا اضافه کنید.' : ''}`;
let book = null, changed = () => {};
export const onMark = (f) => { changed = f; };
let toAuthor = leave;
export const onAuthor = (f) => { toAuthor = f; };  // the library steps aside instead when that author's page is under the sheet

// Each author on a line of their own that leads to their page; a book the reader brought keeps its line as it came.
function by(b) {
  const people = b.own ? [] : peopleOf(b);
  if (!people.some((p) => slugOf(p.name))) return [b.author ?? ''];
  return people.map(({ say, name }) => {
    const slug = slugOf(name), line = document.createElement(slug ? 'a' : 'span');
    line.textContent = say;
    if (!slug) return line;
    line.href = `/${slug}`;
    line.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#i-chev"/></svg>');
    line.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      toAuthor(line.getAttribute('href'));
    });
    return line;
  });
}

export function openBook(b, from) {
  book = b;
  drawCover($('bCover'), b);
  $('bTitle').textContent = b.title;
  $('bAuthor').replaceChildren(...by(b));
  size(b.words);
  if (b.own) ownWords(b.id).then((n) => { if (book === b) size(n); }).catch(() => {});
  $('bMeta').textContent = b.own ? OWN : b.shelf ?? '';
  $('bFrom').hidden = b.from !== 'ganjoor';  // the licence of these texts asks for the credit
  for (const id of ['bKeep', 'bEpub', 'bShare']) $(id).hidden = !!b.own;
  $('bDel').hidden = !b.own;
  calm();
  $('bBlurb').textContent = b.blurb ?? '';
  $('bEpub').href = `/epub/${b.id}.epub`;
  $('bEpub').download = `${b.title}.epub`;
  $('bookSheet').querySelector('.sh-scroll').scrollTop = 0;
  paint();
  openEl($('bookSheet'), from, $('reader').hidden ? `${b.at}?info` : '');  // over the book itself the address stays the book's
  $('bRead').focus({ preventScroll: true });
}

// How long the book is, before it is begun: the time it takes, at the reader's own pace once that is known, and its words.
function size(words) { $('bSize').textContent = words ? `${toRead(words)} خواندن · ${wordCount(words)}` : ''; }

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
// Asks once more on the button itself before the book is gone.
let sure = null;
function calm() { clearTimeout(sure); sure = null; $('bDel').lastElementChild.textContent = 'حذف کتاب'; }
$('bDel').addEventListener('click', async () => {
  if (!sure) { $('bDel').lastElementChild.textContent = 'دوباره بزنید'; sure = setTimeout(calm, 4000); return; }
  calm();
  const { id } = book;
  try { await remove(id); } catch { toast('کتاب حذف نشد'); return; }
  if ($('reader').hidden) closeEl($('bookSheet')); else leave('/my-library');  // the book itself was open under the sheet
  toast('کتاب از این دستگاه حذف شد');
});
$('bShare').addEventListener('click', () => {
  const { at, title, author } = book;
  closeEl($('bookSheet'));
  share({ title, text: `«${title}»، ${author}`, url: location.origin + at });
});
