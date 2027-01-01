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

// The kinds of book, in the order they are shown. They go by the form of the writing alone, never its tone or subject,
// so the catalogue's satire, legends and collections stand together under «نوشته‌های دیگر». Classical prose and the
// translations made by AI (`from: "claude"` in the catalogue, whatever their form) have a kind of their own, and come last.
const OTHER = 'نوشته‌های دیگر', CLASSIC = 'نثر کهن', BY_AI = 'ترجمه با هوش مصنوعی';
const FORMS = ['رمان', 'داستان بلند', 'داستان کوتاه', 'نمایشنامه', 'فیلم‌نامه', OTHER, CLASSIC, BY_AI];
const LATE = [CLASSIC, BY_AI];
export const formOf = (shelf) => (['طنز', 'افسانه', 'مجموعه'].includes(shelf) ? OTHER : shelf);
// Books whose length says more than the catalogue's subject does.
const BY_ID = {
  masakh: 'داستان بلند', 'alaviyeh-khanom': 'داستان بلند', 'masum-e-panjom': 'داستان بلند',
  'sargozasht-e-kanduha': 'داستان بلند', 'khaneha-ye-shahr-e-rey': 'داستان بلند', 'kalate-nan': 'داستان کوتاه',
};

// The people of a book, each as its author line writes them (`say`: «ترجمهٔ صادق هدایت») and by name. A translator counts too.
export const peopleOf = (b) => String(b.author ?? '').split(/[،,]| و /).map((a) => a.trim()).filter(Boolean).map((say) => ({ say, name: say.replace(/^ترجمهٔ /, '') }));
export const authorsOf = (b) => peopleOf(b).map((p) => p.name);

// Books not shown for now, by author or one by one: a visitor does not come across them on any screen, while their links
// go on working and a reader who has one keeps it (library.js). Take a line out to show the books again.
// The files of all of these are off the site too since 0.58.1; the workshop's pipeline/away.py brings them back.
const HIDDEN = ['بهرام بیضایی', 'هوشنگ گلشیری'];
const HIDDEN_IDS = [];
// Books that stay out of the home screen's rows, by author or one by one, but stand everywhere else: all books, the index, search.
const OFF_HOME = ['ایرج پزشک‌زاد'];
const OFF_HOME_IDS = ['dastan-e-yek-shahr'];
export const onHome = (b) => !OFF_HOME_IDS.includes(b.id) && !b.authors.some((a) => OFF_HOME.includes(a));

export const prepare = (books) => books.map((b) => ({
  ...b,
  shelf: b.from === 'claude' ? BY_AI : BY_ID[b.id] ?? formOf(b.shelf),
  authors: authorsOf(b),
  hidden: !b.own && (HIDDEN_IDS.includes(b.id) || authorsOf(b).some((a) => HIDDEN.includes(a))),
  hay: fold([b.title, b.author, b.shelf, BY_ID[b.id], b.from === 'claude' && BY_AI].filter(Boolean).join(' ')),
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
  // `no` counts the books in the order they came to the site, so the last to come has the highest. Classical prose and
  // AI translations come after all the others here, which also keeps them out of the home screen's row of the newest.
  new: (a, b) => LATE.includes(a.shelf) - LATE.includes(b.shelf) || (b.no ?? 0) - (a.no ?? 0),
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
// The kinds among these books with how many each holds, in the order of FORMS; any other comes after them.
export const kinds = (books) => {
  const at = ([name]) => (FORMS.indexOf(name) + 1 || FORMS.length + 1);
  return byCount(tally(books, 'shelf')).sort((a, b) => at(a) - at(b));
};
export const byName = (m) => [...m].sort((a, b) => collator.compare(a[0], b[0]));
// The heading a name is filed under in a long index: its first letter, with آ and ا together as a book's index
// has them, and one heading for every name in Latin script.
export function initial(name) {
  const c = fold(name.trim()[0] ?? '');
  return c === 'ا' ? 'آ ا' : /\p{Script=Latin}/u.test(c) ? 'A–Z' : c;
}
export const byCount = (m) => [...m].sort((a, b) => b[1] - a[1]);  // equal counts keep the books' order
