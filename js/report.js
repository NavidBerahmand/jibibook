// «گزارش غلط»: a reader marks words that look wrong, writes what is wrong with them, and sends it to the panel where
// reports are gathered (worker/fix.js). Only what is seen here goes: the words, their place in the book, and the note.

import { HOST } from './fixes.js';
import { closeEl, openEl } from './sheets.js';
import { $, textOf, toast } from './util.js';

const sheet = $('repSheet'), field = $('repNote'), send = $('repSend');
let about = null;

export function openReport(book, a, b, from) {
  const next = { book: book.id, a, b, page: book.entries[a].page.n, text: textOf(book.entries, a, b).slice(0, 1000) };
  if (JSON.stringify(next) !== JSON.stringify(about)) field.value = '';  // the same words again: what was typed and not sent is still there
  about = next;
  $('repText').textContent = about.text;
  ready();
  openEl(sheet, from);
  field.focus({ preventScroll: true });
}
let going = false;
const ready = () => { send.disabled = going || !field.value.trim(); };
field.addEventListener('input', ready);

send.addEventListener('click', async () => {
  const mine = about;
  going = true;
  ready();
  try {
    const r = await fetch(`${HOST}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...mine, note: field.value.trim() }), signal: AbortSignal.timeout?.(15000) });
    if (r.status === 429) { toast('چند گزارش پشت هم فرستادید. یک دقیقه صبر کنید'); return; }
    if (!r.ok) throw new Error(r.status);
    if (about === mine) { about = null; field.value = ''; closeEl(sheet); }
    toast('گزارش فرستاده شد. ممنون');
  } catch { toast('فرستاده نشد. اینترنت را بررسی کنید'); } finally { going = false; ready(); }
});
