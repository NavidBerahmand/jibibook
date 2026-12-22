// A book goes into the page a few thousand words at a time, so a long novel opens as quickly as a short story and
// its pages stay light to turn. plan() reads the whole book once: where each paragraph opens, following the print,
// and where the book can be cut into sections (at a chapter, or at a paragraph once a section has grown long).
// render() turns one section into paragraphs of word spans.

import { fa, PUNCT } from './util.js';

// Spaces are spans of their own so a highlight can colour the stretched space between two justified words.
const SPACE = Object.assign(document.createElement('span'), { className: 'sp', textContent: ' ' });
// Words: a chapter may open a new section once the current one holds SHORT, any paragraph once it holds LONG.
const SHORT = 3000, LONG = 9000;

// Paragraphs follow the print: a line indented at the start opens one, a line stopping short ends it, a centred
// line stands alone. Each chapter (edits.py marks them) starts a new page, its heading a third of the way down.
// A book with no chapters marked gets one every tenth printed page, for the contents.
export function plan(book) {
  // slim.py writes a line as its text, or [text, flags, { ch, mk, n }].
  const read = (l) => {
    const [text, f = '', more = {}] = Array.isArray(l) ? l : [l];
    return { f, ch: more.ch, mk: more.mk, words: text.split(' ').map((t, i) => ({ t, n: more.n?.[i] })) };
  };
  const entries = [], chapters = [], lines = [], sections = [];
  let para = false, opening = false, count = 0, afterHead = false;
  for (const page of book.pages) {
    for (const raw of page.lines) {
      const line = read(raw), f = line.f, head = f.includes('h');
      const rec = { page, line, k: entries.length, mk: null, open: null };
      if (line.ch) {
        opening = true;
        chapters.push({ title: line.ch, k: entries.length });
        if (line.mk) { rec.mk = 'h mk ch'; opening = false; para = false; }
      }
      if (!para || head || f.includes('s') || f === 'c' || opening) {
        rec.open = [head ? 'h' : f === 'c' ? 'c' : '', opening && 'ch'].filter(Boolean).join(' ');
        opening = false;
        para = true;
      }
      // A heading stays with the paragraph under it.
      if (!sections.length || (rec.open !== null && !afterHead && ((line.ch && count >= SHORT) || count >= LONG))) {
        sections.push({ l0: lines.length, k0: entries.length, words: 0 });
        count = 0;
      }
      lines.push(rec);
      line.words.forEach((w) => entries.push({ page, t: w.t, el: null }));
      count += line.words.length;
      sections.at(-1).words += line.words.length;
      if (head || f.includes('e') || f === 'c') para = false;
      afterHead = head || rec.mk !== null;
    }
  }
  sections.forEach((s, i) => {
    const next = sections[i + 1];
    s.l1 = next ? next.l0 : lines.length;
    s.k1 = (next ? next.k0 : entries.length) - 1;
  });
  if (!chapters.length) {
    let next = 0;
    entries.forEach((e, k) => {
      if (e.page === entries[k - 1]?.page || e.page.n < next) return;
      chapters.push({ title: chapters.length ? `صفحهٔ ${fa(e.page.n)}` : 'آغاز کتاب', k });
      next = Math.ceil((e.page.n + 1) / 10) * 10;
    });
  } else if (chapters[0].k > 0) chapters.unshift({ title: 'آغاز کتاب', k: 0 });
  return { entries, chapters, lines, sections };
}

// Section s as a fragment: the title page before the first, «پایان» after the last.
export function render(book, s, marks) {
  const sec = book.sections[s], frag = document.createDocumentFragment();
  if (s === 0) frag.append(titlePage(book));
  let para = null;
  for (let li = sec.l0; li < sec.l1; li++) {
    const { page, line, k, mk, open } = book.lines[li];
    if (mk !== null) frag.append(Object.assign(document.createElement('p'), { className: mk, textContent: line.mk }));
    if (open !== null) { para = document.createElement('p'); para.className = open; frag.append(para); }
    line.words.forEach((w, i) => {
      const el = Object.assign(document.createElement('span'), { className: 'w', textContent: w.t });
      book.entries[k + i].el = el;
      if (para.lastChild && !PUNCT.test(w.t)) para.append(SPACE.cloneNode(true));
      para.append(el, ...marks(page, w));
    });
  }
  if (s === book.sections.length - 1) frag.append(Object.assign(document.createElement('p'), { className: 'end', textContent: 'پایان' }));
  return frag;
}

// Title and author, then the edition the text comes from, as its own imprint gives it.
function titlePage(book) {
  const im = book.imprint || {};
  const sec = Object.assign(document.createElement('section'), { className: 'tp' });
  const line = (cls, text) => { if (text) sec.append(Object.assign(document.createElement('p'), { className: cls, textContent: text })); };
  line('tp-title', book.title);
  line('tp-author', book.author);
  line('tp-tr', im.translator && `ترجمهٔ ${im.translator}`);
  const pub = [im.publisher, im.place].filter(Boolean).join('، '), ed = [im.edition, im.year].filter(Boolean).join('، ');
  if (pub || ed || im.note) {
    sec.append(Object.assign(document.createElement('hr'), { className: 'tp-rule' }));
    line('tp-imp', pub);
    line('tp-imp', ed);
    line('tp-imp', im.note);
  }
  return sec;
}
