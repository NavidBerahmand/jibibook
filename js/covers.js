// A book's front: a square picture edge to edge, and under it a pale panel with the title, the author and the house
// logo. The picture is img/covers/<id>.webp, one of its own for every book: light, ground and one plain shape.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// «و» goes with the word after it, never alone at a line's end.
const title = (s) => esc(s).replace(/ و /g, ' و\u00a0');
const size = (s) => (s.length > 32 ? ' pb-xl' : s.length > 20 ? ' pb-long' : '');

// Beside an author, the translator takes a smaller line below.
const author = (s) => esc(s).replace(/، (ترجمهٔ .*)$/, '<span>$1</span>');

function coverHTML(b) {
  // A book the reader brought has the front its file came with, or a plain one.
  if (b.front) return `<div class="pb"><img class="pb-whole" src="${esc(b.front)}" alt=""></div>`;
  return `<div class="pb">
    ${b.own ? '<div class="pb-art"></div>' : `<img class="pb-art" src="/img/covers/${esc(b.id)}.webp" width="600" height="600" alt="" loading="lazy">`}
    <div class="pb-text"><h3 class="pb-title${size(b.title ?? '')}">${title(b.title)}</h3>
      <p class="pb-author">${author(b.author)}</p>
      <svg class="pb-seal" aria-hidden="true"><use href="#i-logo"/></svg></div>
  </div>`;
}

// Everything on a front is measured by its width, which is kept in --w (covers.css). CSS has cqw for this, but Safari
// gets a font size in cqw wrong as soon as the reader zooms the page with Cmd and minus or plus.
const widths = new ResizeObserver((all) => {
  for (const { target, contentRect } of all) {
    if (contentRect.width) target.style.setProperty('--w', `${contentRect.width}px`);
    else if (!target.isConnected) widths.unobserve(target);
  }
});
export function drawCover(box, b) {
  box.innerHTML = coverHTML(b);
  widths.observe(box.firstElementChild);
}
