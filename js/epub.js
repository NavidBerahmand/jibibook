// Reads an EPUB the reader brings, on the device itself, into a book of the kind the site's own are: pages of lines, as
// sections.js takes them. Nothing of the file's own layout is kept but what the text needs: headings, centred lines,
// verse, bold and italic words, pictures and footnotes. Text only ever becomes text, and pictures are only ever drawn as
// pictures, so nothing inside a file can run here.

const LIMIT = 200e6;  // bytes; past this a phone runs out of memory
// Why a file cannot be read: 'epub' not an EPUB or a broken one, 'locked' under DRM, 'large', 'old' the browser, 'empty'.
export class Unreadable extends Error { constructor(why) { super(why); this.why = why; } }

// ---- the zip
async function unzip(file) {
  if (file.size > LIMIT) throw new Unreadable('large');
  if (!('DecompressionStream' in self)) throw new Unreadable('old');
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
  const from = Math.max(0, file.size - 65557), tail = await view(from, file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Unreadable('epub');
  const start = tail.getUint32(e + 16, true), dir = await view(start, start + tail.getUint32(e + 12, true)), files = new Map();
  for (let o = 0; o + 46 <= dir.byteLength && dir.getUint32(o, true) === 0x02014b50;) {
    const n = dir.getUint16(o + 28, true), name = new TextDecoder().decode(new Uint8Array(dir.buffer, o + 46, n));
    files.set(name, { method: dir.getUint16(o + 10, true), size: dir.getUint32(o + 20, true), at: dir.getUint32(o + 42, true) });
    o += 46 + n + dir.getUint16(o + 30, true) + dir.getUint16(o + 32, true);
  }
  const low = new Map([...files.keys()].map((k) => [k.toLowerCase(), k]));
  const find = (name) => files.get(name) ?? files.get(low.get(name.toLowerCase()));
  // A file of the book as a blob, or null where it has none by that name.
  async function blob(name, type = '') {
    const f = find(name);
    if (!f) return null;
    const head = await view(f.at, f.at + 30), a = f.at + 30 + head.getUint16(26, true) + head.getUint16(28, true), raw = file.slice(a, a + f.size);
    if (f.method === 0) return raw.slice(0, raw.size, type);
    if (f.method !== 8) throw new Unreadable('epub');
    try { return new Blob([await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()], { type }); }
    catch (err) { if (err instanceof TypeError) throw new Unreadable('epub'); throw err; }
  }
  async function text(name) {
    const b = await blob(name);
    if (!b) return null;
    const bytes = new Uint8Array(await b.arrayBuffer());
    const said = new TextDecoder('latin1').decode(bytes.subarray(0, 120)).match(/^<\?xml[^>]*encoding=["']([\w-]+)["']/)?.[1];
    const code = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : /^utf-?16/i.test(said) ? 'utf-8' : said ?? 'utf-8';
    try { return new TextDecoder(code).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
  }
  return { blob, text };
}

// ---- XML, and the HTML that many files hold in its place
const parse = (s, type) => new DOMParser().parseFromString(s, type);
const broken = (d) => d.getElementsByTagName('parsererror').length > 0;
function xml(s) {
  const d = parse((s ?? '').trim(), 'application/xml');
  if (s === null || broken(d)) throw new Unreadable('epub');
  return d;
}
function page(s) {
  s = s.trim();
  let d = parse(s, 'application/xhtml+xml');
  if (!broken(d)) return d;
  // HTML's own names for characters are unknown to XML; and in HTML a tag that closes itself does not.
  const t = document.createElement('textarea');
  s = s.replace(/&(?!(?:amp|lt|gt|quot|apos);)[a-z]\w*;/gi, (x) => { t.innerHTML = x; return t.value === x ? `&amp;${x.slice(1)}` : t.value; });
  d = parse(s, 'application/xhtml+xml');
  return broken(d) ? parse(s.replace(/<(title|script|style|a|span|p|div|i|b|em|strong|sup)\b([^>]*)\/>/gi, '<$1$2></$1>'), 'text/html') : d;
}
const all = (d, name) => [...d.getElementsByTagNameNS('*', name)];
const tidy = (s) => (s ?? '').replace(/[\u00ad\ufeff]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
// Where a link in `base` leads: [file, id]; a link out of the book leads nowhere.
function to(href, base) {
  if (!href || /^[a-z][\w+.-]*:/i.test(href)) return [null, null];
  const u = new URL(href, `http://x/${base.split('/').map(encodeURIComponent).join('/')}`), plain = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  return [plain(u.pathname.slice(1)), plain(u.hash.slice(1)) || null];
}
const kind = (el) => `${el.getAttribute('epub:type') ?? ''} ${el.getAttribute('role') ?? ''}`;

// ---- what the file says of itself
async function packed(zip) {
  const box = await zip.text('META-INF/container.xml');
  const path = box && all(xml(box), 'rootfile')[0]?.getAttribute('full-path');
  if (!path) throw new Unreadable('epub');
  // Fonts may be scrambled in a file that is otherwise open; anything else scrambled is a lock.
  const lock = await zip.text('META-INF/encryption.xml');
  if (lock && all(xml(lock), 'EncryptedData').some((x) => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(all(x, 'EncryptionMethod')[0]?.getAttribute('Algorithm') ?? ''))) throw new Unreadable('locked');
  const opf = xml(await zip.text(path)), items = new Map(), metas = all(opf, 'meta');
  for (const x of all(opf, 'item')) items.set(x.getAttribute('id'), { path: to(x.getAttribute('href'), path)[0], type: x.getAttribute('media-type') ?? '', props: (x.getAttribute('properties') ?? '').split(/\s+/) });
  const role = (x) => x.getAttribute('opf:role') ?? metas.find((m) => m.getAttribute('refines') === `#${x.id || x.getAttribute('id')}` && m.getAttribute('property') === 'role')?.textContent.trim() ?? '';
  const people = [...all(opf, 'creator'), ...all(opf, 'contributor')].map((x) => [tidy(x.textContent), role(x), x.localName]).filter(([n]) => n && !/^(unknown|ناشناس|نامشخص)$/i.test(n));
  const names = (ok) => [...new Set(people.filter(ok).map(([n]) => n))].join('، ');
  const list = [...items.values()], spine = all(opf, 'spine')[0];
  const cover = list.find((x) => x.props.includes('cover-image')) ?? items.get(metas.find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content'));
  return {
    title: tidy(all(opf, 'title')[0]?.textContent),
    author: names(([, r, tag]) => tag === 'creator' && (!r || r === 'aut')),
    translator: names(([, r]) => r === 'trl'),
    blurb: tidy(parse(all(opf, 'description')[0]?.textContent ?? '', 'text/html').body.textContent).slice(0, 1200),
    items: list, types: new Map(list.map((x) => [x.path, x.type])),
    cover: cover?.type.startsWith('image/') ? cover.path : null,
    nav: list.find((x) => x.props.includes('nav'))?.path,
    ncx: (items.get(spine?.getAttribute('toc')) ?? list.find((x) => x.type === 'application/x-dtbncx+xml'))?.path,
    spine: all(opf, 'itemref').filter((x) => x.getAttribute('linear') !== 'no').map((x) => items.get(x.getAttribute('idref'))?.path).filter(Boolean),
  };
}
// The contents: [{ title, file, id, depth }]
async function contents(zip, { nav, ncx }) {
  const out = [];
  if (nav) {
    const d = page(await zip.text(nav) ?? ''), top = all(d, 'nav').find((n) => /\btoc\b/.test(kind(n))) ?? all(d, 'nav')[0];
    for (const a of top ? all(top, 'a') : []) {
      let depth = -1;
      for (let p = a; p && p !== top; p = p.parentElement) if (p.localName === 'ol') depth++;
      const [file, id] = to(a.getAttribute('href'), nav);
      out.push({ title: tidy(a.textContent), file, id, depth: Math.max(0, depth) });
    }
  }
  if (!out.length && ncx) {
    let d = null;
    try { d = xml(await zip.text(ncx)); } catch { return out; }
    for (const p of all(d, 'navPoint')) {
      let depth = 0;
      for (let q = p.parentElement; q; q = q.parentElement) if (q.localName === 'navPoint') depth++;
      const [file, id] = to(all(p, 'content')[0]?.getAttribute('src'), ncx);
      out.push({ title: tidy(all(p, 'text')[0]?.textContent), file, id, depth });
    }
  }
  return out.filter((x) => x.title && x.file);
}

// ---- the little of its styles that carries meaning, by class: { align, b, i, none, plain }
function learn(css, looks) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  for (const [, names, rules] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const look = lookOf(rules);
    if (Object.keys(look).length) for (const n of names.split(',')) {
      // Of the rules for what lies inside a class (.x p) only the centring is taken, which it hands down anyway.
      const [, c, within] = n.trim().match(/^[a-z\d]*\.([\w-]+)([\s>]+(?:p|div|span))?$/i) ?? [];
      if (c && (!within || look.align)) looks.set(c, { ...looks.get(c), ...(within ? { align: look.align } : look) });
    }
  }
}
function lookOf(rules) {
  const of = (name) => rules.match(new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;!]+)`, 'i'))?.[1].trim().toLowerCase(), out = {};
  const align = of('text-align'), weight = of('font-weight'), slant = of('font-style');
  if (align) out.align = align;
  if (weight) out.b = /^(bold|bolder|[6-9]00)$/.test(weight);
  if (slant) out.i = /^(italic|oblique)/.test(slant);
  if (of('display') === 'none') out.none = true;
  if (/^none\b/.test(of('list-style(?:-type)?') ?? '')) out.plain = true;
  return out;
}

// ---- footnotes: a link that is only a number or a sign, to a place that is no heading. What it leads to becomes the
// note's card; a link back from there is not one more note.
const SIGN = /^[[(]?\s*([\d۰-۹٠-٩]{1,4}|[*†‡]{1,3}|[a-z])\s*[\])]?$/i;
const BLOCK = new Set('p div section article blockquote li ul ol dl dt dd table tr h1 h2 h3 h4 h5 h6 figure figcaption center header footer main aside nav pre address body'.split(' '));
function footnotes(docs) {
  const notes = new Map(), blocks = new Set(), hidden = new Set();
  const inside = (el) => { for (let p = el; p; p = p.parentElement) if (blocks.has(p)) return true; return false; };
  const ids = new Map([...docs].map(([path, { doc }]) => [path, new Map([...doc.querySelectorAll('[id], a[name]')].map((x) => [x.getAttribute('id') ?? x.getAttribute('name'), x]))]));
  for (const [path, { doc }] of docs) for (const a of all(doc, 'a')) {
    const [file, id] = to(a.getAttribute('href'), path), mark = tidy(a.textContent), sure = /noteref/.test(kind(a));
    let el = id && ids.get(file)?.get(id);
    if (!el || (!sure && !SIGN.test(mark)) || inside(a)) continue;
    while (el && !BLOCK.has(el.localName)) el = el.parentElement;
    if (el && !tidy(el.textContent)) el = el.nextElementSibling;
    if (!el || /^(h\d|body|section|article|main|tr|table|[uo]l)$/.test(el.localName) && !/note/.test(kind(el)) || el.contains(a)) continue;
    const copy = el.cloneNode(true), m = mark.match(SIGN)?.[1] ?? (mark.slice(0, 4) || '*');
    for (const back of all(copy, 'a')) if (SIGN.test(tidy(back.textContent)) || /^[^\p{L}\d]*$/u.test(back.textContent) || /backlink/.test(kind(back))) back.remove();
    const t = tidy(copy.textContent).replace(/^(?:[[(]?(?:[\d۰-۹٠-٩]{1,4}|[*†‡]{1,3})[\])]?)?\s*[.:ـ\-–]*\s*/, '');
    if (!t || t.length > 4000) continue;
    notes.set(a, { m, t });
    blocks.add(el);
    if (el.localName === 'aside' || /\bfootnote\b/.test(kind(el))) hidden.add(el);
  }
  return { notes, hidden };
}

// ---- pictures
const XLINK = 'http://www.w3.org/1999/xlink';
const srcOf = (el) => (el.localName === 'img' ? el.getAttribute('src') : el.getAttributeNS(XLINK, 'href') ?? el.getAttribute('xlink:href') ?? el.getAttribute('href'));
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif' };
async function picture(blob, use) {
  const url = URL.createObjectURL(blob), img = new Image();
  try { img.src = url; await img.decode(); return await use(img, img.naturalWidth || 600, img.naturalHeight || 600); }
  catch { return null; } finally { URL.revokeObjectURL(url); }
}
// The front, no larger than the site's own are.
const small = (blob) => picture(blob, (img, w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.min(600, w); c.height = Math.round((c.width * h) / w);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', .86));
});

// ---- a file of the book as lines of text
const SKIP = new Set('script style head title template audio video iframe object noscript math rt rp'.split(' '));
const BOLD = new Set(['b', 'strong']), ITALIC = new Set(['i', 'em', 'cite', 'dfn', 'var']);
const PERSIAN = /[\u0600-\u06ff]/;
const count = (s, re) => s.match(re)?.length ?? 0;

function lines({ doc }, { looks, sizes, path, notes, hidden, marks, heads }) {
  const out = [], own = [];
  let words = [], word = null, styles = {}, refs = {}, waiting = [], broke = null, ahead = [], last = -1;

  const put = (text, flags, more = {}, level = 0) => {
    const first = !out.length;
    if (heads && level && level <= 3 && text.length <= 90) ahead.push({ title: text, depth: level - 1 });
    if (ahead.length) {
      more.ch = [...new Set(ahead.map((x) => x.title))].join(' · ');
      // Contents made by a program often say «Chapter 1» over a heading in Persian; the heading knows better.
      if (level && PERSIAN.test(text) && !PERSIAN.test(more.ch)) more.ch = text;
      if (!first && !ahead.some((x) => !x.depth) && !(level && level <= 2)) more.sub = true;
      ahead = [];
    } else if (first) more.br = true;
    out.push([text, flags, more]);
    return out.at(-1);
  };
  const end = () => { if (word) { words.push(word.t); if (word.st) styles[words.length - 1] = word.st; if (word.n) refs[words.length - 1] = word.n; word = null; } };
  // Ends the line being gathered, at the edge of a block or at a <br>.
  function flush(ctx, br = false) {
    end();
    if (words.length) {
      const text = words.join(' '), more = {};
      if (Object.keys(styles).length && !ctx.h) more.st = styles;
      if (Object.keys(refs).length) more.n = refs;
      if (count(text, /[a-z\u00c0-\u024f\u0370-\u04ff]/gi) > count(text, /[\u0590-\u08ff\ufb1d-\ufefc]/g)) more.ltr = true;
      const line = put(text, ctx.h ? 'h' : ctx.align === 'center' ? 'c' : 'se', more, ctx.h);
      if (broke) for (const l of [broke, line]) if (l[1] === 'se') l[1] = 'sev';
      broke = br ? line : null;
    } else broke = null;
    words = []; styles = {}; refs = {};
  }
  function text(s, ctx) {
    for (const part of s.replace(/[\u00ad\ufeff]/g, '').split(/([ \t\r\n\f\u00a0]+)/)) {
      if (!part) continue;
      if (/^[ \t\r\n\f\u00a0]/.test(part)) { end(); continue; }
      const st = [ctx.b && 'b', ctx.i && 'i'].filter(Boolean).join(' ');
      if (!word) word = { t: '', st, n: waiting.length ? waiting : null };
      else if (word.st !== st) word.st = '';
      waiting = [];
      word.t += part;
    }
  }
  function note(a) {
    const k = own.push(notes.get(a)) - 1;
    if (word) (word.n ??= []).push(k);
    else if (words.length) (refs[words.length - 1] ??= []).push(k);
    else waiting.push(k);
  }
  function draw(el, ctx) {
    const src = to(srcOf(el), path)[0], size = sizes.get(src);
    if (!size) return;
    flush(ctx);
    put('', 'sep', { pic: { src, w: size[0], h: size[1], alt: tidy(el.getAttribute('alt')) } });
  }
  function walk(node, ctx) {
    for (const el of node.childNodes) {
      if (el.nodeType === 3 || el.nodeType === 4) {
        if (!ctx.pre) { text(el.data, ctx); continue; }
        el.data.split('\n').forEach((s, i) => { if (i) flush(ctx, true); text(s, ctx); });
        continue;
      }
      if (el.nodeType !== 1) continue;
      const tag = el.localName, id = el.getAttribute('id') ?? (tag === 'a' ? el.getAttribute('name') : null);
      const look = Object.assign({}, ...(el.getAttribute('class') ?? '').split(/\s+/).map((c) => looks.get(c)), lookOf(el.getAttribute('style') ?? ''));
      if (id && marks.has(id)) { if (BLOCK.has(tag)) flush(ctx); ahead.push(...marks.get(id)); marks.delete(id); }
      if (SKIP.has(tag) || look.none || el.hasAttribute('hidden') || hidden.has(el) || /pagebreak/.test(kind(el))) continue;
      if (notes.has(el)) { note(el); continue; }
      if (tag === 'br') { flush(ctx, true); continue; }
      if (tag === 'hr') { flush(ctx); if (out.length) put('* * *', 'c'); continue; }
      if (tag === 'img' || tag === 'image') { draw(el, ctx); continue; }
      const block = BLOCK.has(tag), h = +tag.match(/^h([1-6])$/)?.[1] || ctx.h;
      const align = tag === 'center' || el.getAttribute('align') === 'center' ? 'center' : look.align ?? ctx.align;
      const inner = { ...ctx, h, align, pre: ctx.pre || tag === 'pre', b: look.b ?? (BOLD.has(tag) || ctx.b), i: look.i ?? (ITALIC.has(tag) || ctx.i), plain: look.plain ?? (tag === 'ul' || tag === 'ol' ? false : ctx.plain) };
      if (block) { flush(ctx); broke = null; }
      if (tag === 'li' && !inner.plain && !/note/.test(kind(el))) {
        const list = el.parentElement, i = [...list.children].filter((x) => x.localName === 'li').indexOf(el);
        text(list.localName === 'ol' ? `${(parseInt(list.getAttribute('start'), 10) || 1) + i}.` : '•', {});
        end();
      }
      if ((tag === 'td' || tag === 'th') && el.previousElementSibling) { end(); if (words.length) words.push('|'); }
      walk(el, inner);
      if (tag === 'td' || tag === 'th') end();
      if (block) {
        // A list's mark with nothing after it is no line.
        if (tag === 'li' && !word && words.length === 1 && /^(•|\d+\.)$/.test(words[0])) words = [];
        flush(inner);
        broke = null;
      }
    }
  }
  if (marks.has(null)) { ahead.push(...marks.get(null)); marks.delete(null); }
  const root = all(doc, 'body')[0] ?? doc.documentElement;
  walk(root, {});
  flush({});
  return { lines: out, notes: own, ahead };
}

// The whole book: { title, author, blurb, book, pics: { path: blob }, cover }
export async function read(file) {
  const zip = await unzip(file), pack = await packed(zip), looks = new Map(), docs = new Map(), sizes = new Map(), pics = {};
  for (const x of pack.items) if (x.type === 'text/css') learn(await zip.text(x.path) ?? '', looks);
  // Notes may stand in a file outside the order of reading, so every file is looked at.
  for (const path of new Set([...pack.spine, ...pack.items.filter((x) => /html/.test(x.type)).map((x) => x.path)])) {
    const s = await zip.text(path);
    if (s === null) continue;
    const doc = page(s);
    for (const x of all(doc, 'style')) learn(x.textContent, looks);
    docs.set(path, { doc });
  }
  const spine = pack.spine.filter((p) => docs.has(p) && p !== pack.nav);
  if (!spine.length) throw new Unreadable('epub');
  // First pages that are only a picture are the front, which the app shows in its own way.
  const images = (p) => [...all(docs.get(p).doc, 'img'), ...all(docs.get(p).doc, 'image')], bare = (p) => !tidy(all(docs.get(p).doc, 'body')[0]?.textContent) && images(p).length === 1;
  let front = pack.cover;
  while (spine.length > 1 && bare(spine[0])) {
    const src = to(srcOf(images(spine[0])[0]), spine[0])[0];
    if (src !== (front ??= src) && !/cover/i.test(`${spine[0]} ${src}`)) break;
    spine.shift();
  }
  const load = (path) => zip.blob(path, pack.types.get(path) || TYPES[path.split('.').pop().toLowerCase()] || '');
  for (const p of spine) for (const el of images(p)) {
    const src = to(srcOf(el), p)[0];
    if (!src || sizes.has(src)) continue;
    const blob = await load(src), size = blob && await picture(blob, (_, w, h) => [w, h]);
    sizes.set(src, size);
    if (size) pics[src] = blob;
  }
  const toc = (await contents(zip, pack)).filter((x) => spine.includes(x.file)), heads = toc.length < 2;
  const { notes, hidden } = footnotes(docs), pages = [];
  let left = [];
  spine.forEach((path, i) => {
    const marks = new Map(), { doc } = docs.get(path);
    if (left.length) marks.set(null, left);
    if (!heads) for (const x of toc) if (x.file === path) {
      const id = x.id && doc.querySelector(`[id="${CSS.escape(x.id)}"], a[name="${CSS.escape(x.id)}"]`) ? x.id : null;
      marks.set(id, [...(marks.get(id) ?? []), x]);
    }
    const p = lines(docs.get(path), { looks, sizes, path, notes, hidden, marks, heads });
    left = p.ahead;  // a chapter whose place holds no text begins with the next file
    if (p.lines.length) pages.push({ n: i + 1, lines: p.lines, notes: p.notes });
  });
  if (!pages.length) throw new Unreadable('empty');
  const title = pack.title || file.name.replace(/\.epub$/i, '').replace(/_/g, ' '), blob = front && await load(front);
  return {
    title, author: [pack.author, pack.translator && `ترجمهٔ ${pack.translator}`].filter(Boolean).join('، '), blurb: pack.blurb,
    book: { title, author: pack.author, ...(pack.translator && { imprint: { translator: pack.translator } }), pages },
    pics, cover: blob ? await small(blob) : null,
  };
}
