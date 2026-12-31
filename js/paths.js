// The addresses of the site: /<author>/<book> for a book, /<author> for an author's books, and one word for every other
// screen and sheet (/about). GitHub Pages answers each with a small page made by the workshop's pages.py, or with
// 404.html, which hands the address on as /#/<address>; sw.js answers all of them with the app itself.

let names = {};  // library/authors.json: an author's name -> the word that stands for it in an address
export const setNames = (n) => { names = n; };
export const slugOf = (name) => names[name];
export const nameOf = (slug) => Object.keys(names).find((n) => names[n] === slug);
// The address of a book; app.js finds one by its last part alone, whatever stands before it.
export const bookAt = (id, author) => `/${names[author] ?? 'book'}/${id}`;

export const where = () => location.pathname.replace(/\/(index\.html)?$/, '').replace(/^$/, '/') + location.search;

// Addresses handed on by those small pages, and those of before 0.44, when all of them stood behind a #.
const OLD = { home: '/', books: '/books', library: '/my-library', search: '/search' };
export function settle() {
  if (location.hash) {
    const [, name, query = ''] = location.hash.match(/^#([^?]*)(\?.*)?$/);
    const book = name.match(/^book-([\w-]+)$/)?.[1];
    // One slash only: two would make it the address of another site.
    const to = name.startsWith('/') ? `/${name.replace(/^\/+/, '')}` : book ? bookAt(book) : /[?&]author=/.test(query) ? '/books' : OLD[name] ?? '/';
    history.replaceState(null, '', to + query);
  }
  if (location.pathname + location.search !== where()) history.replaceState(history.state, '', where());
}

let route = () => {};
export const onGo = (f) => { route = f; };
// An entry with `in` was reached from inside the app, so there is a screen of it to go back to.
export function go(to, replace = false, state = replace ? null : { in: true }) {
  history[replace ? 'replaceState' : 'pushState'](state, '', to);
  route();
}
