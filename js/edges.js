// iPhone Safari colours the bars above and below a page after whatever is pinned to that edge of the screen, and looks
// again only when something new is pinned there. So a thin strip lies along each edge in the colour of the page, and
// is put in afresh whenever that colour changes or a sheet has gone from over it (the way سُرایش keeps its top edge).

const strips = ['top', 'bottom'].map((side) => Object.assign(document.createElement('div'), { className: `edge ${side}` }));
strips.forEach((s) => s.setAttribute('aria-hidden', 'true'));
let color = '';

export function refreshEdges() {
  for (const s of strips) { s.remove(); s.style.backgroundColor = color; }
  document.body.prepend(...strips);
}
export function setEdges(c) {
  if (c === color) return;
  color = c;
  document.documentElement.style.setProperty('--edge', c);
  document.querySelector('meta[name=theme-color]').content = c;
  refreshEdges();
}
