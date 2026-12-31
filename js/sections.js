// A book goes into the page some thousand words at a time, so a long novel opens as quickly as a short story and
// its pages stay light to turn. plan() reads the whole book once: where each paragraph opens, following the print,
// and where the book can be cut into sections (at a chapter, or at a paragraph once a section has grown long).
// render() turns one section into paragraphs of word spans.

import { PUNCT } from './util.js';

// Spaces are spans of their own so a highlight can colour the stretched space between two justified words.
const SPACE = Object.assign(document.createElement('span'), { className: 'sp', textContent: ' ' });
// Words: a chapter may open a new section once the current one holds SHORT, any paragraph once it holds LONG.
const SHORT = 700, LONG = 1500;
// A book with no chapters marked gets a place in the contents about every so many words, named by how it begins.
const STEP = 1800;

// Paragraphs follow the print: a line indented at the start opens one, a line stopping short ends it, a centred
// line stands alone. Each chapter (edits.py marks them) starts a new page, its heading a third of the way down.
export function plan(book) {
  // A no-break space holds two words together as one, and a word may be empty: js/fixes.js.
  // slim.py writes a line as its text, or [text, flags, { ch, mk, n }]. A book the reader brought (epub.js) has more: a
  // chapter that takes no new page (sub), a new page without one (br), bold and italic words (st), a picture (pic), a
  // line in Latin letters (ltr), and verse, flagged v.
  const read = (l) => {
    const [text, f = '', more = {}] = Array.isArray(l) ? l : [l];
    return { f, ch: more.ch, mk: more.mk, sub: more.sub, br: more.br, ltr: more.ltr, words: text.split(' ').map((t, i) => ({ t: t.replaceAll('\u00a0', ' '), n: more.n?.[i], st: more.st?.[i], pic: more.pic })) };
  };
  const entries = [], chapters = [], lines = [], sections = [];
  let para = false, opening = false, count = 0, afterHead = false;
  for (const page of book.pages) {
    for (const raw of page.lines) {
      const line = read(raw), f = line.f, head = f.includes('h');
      const rec = { page, line, k: entries.length, mk: null, open: null };
      if (line.ch) {
        opening = !line.sub;
        chapters.push({ title: line.ch, k: entries.length });
        if (line.mk) { rec.mk = 'h mk ch'; opening = false; para = false; }
      }
      if (line.br) opening = true;
      const pic = line.words[0].pic;
      if (!para || head || f.includes('s') || f === 'c' || opening) {
        rec.open = [head ? 'h' : f === 'c' ? 'c' : f.includes('n') ? 'who' : f.includes('v') ? 'v' : pic ? 'fig' : '', opening && (line.br || pic ? 'fresh' : 'ch')].filter(Boolean).join(' ');
        opening = false;
        para = true;
      }
      // A heading, or a speaker's name, stays with the paragraph under it.
      if (!sections.length || (rec.open !== null && !afterHead && (((line.ch || line.br) && count >= SHORT) || count >= LONG))) {
        sections.push({ l0: lines.length, k0: entries.length, words: 0 });
        count = 0;
      }
      lines.push(rec);
      line.words.forEach((w) => entries.push({ page, t: w.t, el: null }));
      count += pic ? 150 : line.words.length;  // a picture fills about a page
      sections.at(-1).words += line.words.length;
      if (head || f.includes('e') || f === 'c') para = false;
      afterHead = head || f.includes('n') || rec.mk !== null;
    }
  }
  sections.forEach((s, i) => {
    const next = sections[i + 1];
    s.l1 = next ? next.l0 : lines.length;
    s.k1 = (next ? next.k0 : entries.length) - 1;
  });
  if (!chapters.length) {
    let next = 0;
    for (const { k, open, line } of lines) {
      if (open === null || k < next || line.words.every((w) => /^\**$/.test(w.t))) continue;  // named by words, never by a section break
      const words = entries.slice(k, k + 7).map((e) => e.t).join(' ').replace(/^—\s*|[.،:؛]+$/g, '');
      chapters.push(k ? { title: `${words}…`, k, auto: true } : { title: 'آغاز کتاب', k });
      next = k + STEP;
    }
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
    if (open !== null) { para = document.createElement('p'); para.className = open; if (line.ltr) para.dir = 'ltr'; frag.append(para); }
    line.words.forEach((w, i) => {
      const el = Object.assign(document.createElement('span'), { className: w.st ? `w ${w.st}` : 'w', textContent: w.t });
      if (w.pic) el.append(picture(book, w.pic));
      book.entries[k + i].el = el;
      if (para.lastChild && w.t && !PUNCT.test(w.t)) para.append(SPACE.cloneNode(true));
      para.append(el, ...marks(page, w));
    });
  }
  if (s === book.sections.length - 1) frag.append(Object.assign(document.createElement('p'), { className: 'end', textContent: 'پایان' }));
  return frag;
}

// Its size is set before it is there, so that the pages can be cut at once.
function picture(book, { src, w, h, alt }) {
  const img = Object.assign(document.createElement('img'), { src: book.pics?.[src] ?? '', alt, draggable: false });
  img.style.cssText = `width:min(100%, ${w}px, calc((var(--col-h, 60vh) - 8px) * ${(w / h).toFixed(4)}));aspect-ratio:${w}/${h}`;
  return img;
}

// Title, author and translator, then the subtitle if the book has one.
function titlePage(book) {
  const im = book.imprint || {};
  const sec = Object.assign(document.createElement('section'), { className: 'tp' });
  const line = (cls, text) => { if (text) sec.append(Object.assign(document.createElement('p'), { className: cls, textContent: text })); };
  line('tp-title', book.title);
  line('tp-author', book.author);
  line('tp-tr', im.translator && `ترجمهٔ ${im.translator}`);
  if (im.note) {
    sec.append(Object.assign(document.createElement('hr'), { className: 'tp-rule' }));
    line('tp-imp', im.note);
  }
  return sec;
}
