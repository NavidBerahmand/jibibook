// Every highlight and note in every book, in one sheet, reached from the reader's own library.

import { closeAll, leave, openEl } from './sheets.js';
import { get, onChange, set } from './store.js';
import { $, fa } from './util.js';

const date = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
let books = [];
export const setBooks = (list) => { books = list; };
const of = (id) => get('highlights', {})[id] ?? [];
// Those in a book that is not on this device, one the reader brought to another, are not counted.
export const total = () => books.reduce((n, b) => n + of(b.id).length, 0);

const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
function row(b, h) {
  const li = el('li', ''), go = el('button', 'go'), text = el('span', '');
  go.type = 'button';
  text.append(el('span', 't clip', h.text));
  if (h.note) text.append(el('span', 'nt', h.note));
  text.append(el('span', 's', date.format(h.at)));
  go.append(text);
  go.addEventListener('click', () => leave(`${b.at}?k=${h.a}`));
  const del = el('button', 'del');
  del.type = 'button';
  del.innerHTML = '<svg aria-hidden="true"><use href="#i-trash"/></svg>';
  del.setAttribute('aria-label', `حذف «${h.text.slice(0, 30)}»`);
  del.addEventListener('click', () => { set('highlights', { ...get('highlights', {}), [b.id]: of(b.id).filter((x) => x.id !== h.id) }); changed(); if (total()) paint(); else closeAll(); });
  li.append(el('i', `swatch c-${h.color}`), go, del);
  return li;
}
// The book marked last comes first; within a book, the order of its pages.
function paint() {
  const last = (b) => Math.max(...of(b.id).map((h) => h.at));
  const marked = books.filter((b) => of(b.id).length).sort((a, b) => last(b) - last(a));
  $('markedN').textContent = `${fa(total())} هایلایت در ${fa(marked.length)} کتاب`;
  $('markedList').replaceChildren(...marked.flatMap((b) => [el('li', 'cap', b.title), ...[...of(b.id)].sort((x, y) => x.a - y.a).map((h) => row(b, h))]));
}
let changed = () => {};
export const onMarked = (f) => { changed = f; };
export function openMarked(from) { paint(); openEl($('marked'), from, '/highlights'); $('markedList').scrollTop = 0; }
onChange(() => { if (!$('marked').hidden) paint(); });
