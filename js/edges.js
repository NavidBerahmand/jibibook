// iPhone Safari colours the bars above and below a page after whatever is pinned to that edge of the screen, and looks
// again only when something new is pinned there. So a thin strip lies along each edge in the colour of the page, and
// is put in afresh whenever that colour changes or a sheet has gone from over it (the way سُرایش keeps its top edge).
// The clock's bar over the app on a home screen goes by the same rules, which are WebKit's (LocalFrameView::
// fixedContainerEdges): it looks 4px in from the edge, and reads the colour of what is there only where that is more
// than 10px tall. For anything thinner it keeps the first colour it saw as long as the element is the same one. So
// the strips are taller than that, part of them lying off the screen, and are new elements each time.

let strips = ['top', 'bottom'].map((side) => Object.assign(document.createElement('div'), { className: `edge ${side}` }));
strips.forEach((s) => s.setAttribute('aria-hidden', 'true'));
let color = '';

export function refreshEdges() {
  for (const s of strips) s.remove();
  strips = strips.map((s) => s.cloneNode());
  for (const s of strips) s.style.backgroundColor = color;
  document.body.prepend(...strips);
}
export function setEdges(c) {
  if (c === color) return;
  color = c;
  document.documentElement.style.setProperty('--edge', c);
  document.querySelector('meta[name=theme-color]').content = c;
  refreshEdges();
}
// The loading screen lies over the strips too.
const loading = document.getElementById('loading');
new MutationObserver(() => { if (loading.hidden) refreshEdges(); }).observe(loading, { attributes: true, attributeFilter: ['hidden'] });
