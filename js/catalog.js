// What the library page asks of its books, apart from the page itself: one spelling to search by, which books
// pass a search and a filter, the orders they can stand in, and how many stand under each subject and
// author.

const collator = new Intl.Collator('fa');

// Folds what Persian typing varies: Arabic ي and ك, the joiner in «چشم‌هایش», vowel marks, the seats of hamza and
// alef, and the three sets of digits. A search for «چشم هایش» or «ال احمد» then finds the book.
export const fold = (s) => String(s ?? '').toLowerCase()
  .replace(/[ً-ٰٟـ‌‍]/g, '')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةۀ]/g, 'ه').replace(/[آأإٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ی')
  .replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15);
const words = (q) => fold(q).split(/\s+/).filter(Boolean);

export const prepare = (books) => books.map((b) => ({
  ...b,
  authors: String(b.author ?? '').split(/[،,]| و /).map((a) => a.trim().replace(/^ترجمهٔ /, '')).filter(Boolean),  // a translator counts too
  hay: fold([b.title, b.author, b.shelf].filter(Boolean).join(' ')),
}));

const FIELDS = {
  shelf: (b) => (b.shelf ? [b.shelf] : []),
  author: (b) => b.authors,
};

// The books that hold every word of q, stand on `shelf` (if given) and under `by` = { key, value } (if given).
export function find(books, { q = '', shelf = null, by = null } = {}) {
  const w = words(q);
  return books.filter((b) => (!shelf || b.shelf === shelf) && (!by || FIELDS[by.key](b).includes(by.value)) && w.every((x) => b.hay.includes(x)));
}

const SORTS = {
  // `rank` in the catalogue: 1 for a writer's best-known book. Over all writers the first of each comes before the
  // second of any.
  known: (a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || (a.no ?? 1e9) - (b.no ?? 1e9),
  title: (a, b) => collator.compare(a.title, b.title),
  author: (a, b) => collator.compare(a.author, b.author) || collator.compare(a.title, b.title),
};

export function order(books, sort, q = '') {
  const out = [...books].sort(SORTS[sort] ?? SORTS.known);
  const w = words(q);
  if (sort !== 'known' || !w.length) return out;
  // In that order a search lists the titles it found first, then the authors, then the rest.
  const rank = (b) => { const t = fold(b.title), a = fold(b.author); return w.every((x) => t.includes(x)) ? 0 : w.every((x) => a.includes(x)) ? 1 : 2; };
  return out.map((b) => [rank(b), b]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
}

// name -> number of books, for 'shelf' or 'author'
export function tally(books, key) {
  const m = new Map();
  for (const b of books) for (const v of FIELDS[key](b)) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}
export const byName = (m) => [...m].sort((a, b) => collator.compare(a[0], b[0]));
// The heading a name is filed under in a long index: its first letter, with آ and ا together as a book's index
// has them, and one heading for every name in Latin script.
export function initial(name) {
  const c = fold(name.trim()[0] ?? '');
  return c === 'ا' ? 'آ ا' : /\p{Script=Latin}/u.test(c) ? 'A–Z' : c;
}
export const byCount = (m) => [...m].sort((a, b) => b[1] - a[1]);  // equal counts keep the books' order
