// Counts visits with Cloudflare Web Analytics: which screens and books are opened, from which country, site and kind of
// device. It keeps nothing on the device and uses no cookies. Cloudflare's script watches the address by itself;
// what it sends passes through here first, so nothing of a book the reader added leaves the device.

const TOKEN = '752d308d464c4c9e8b517e8ce3b7cfb6', SCRIPT = 'https://static.cloudflareinsights.com/beacon.min.js', TO = 'https://cloudflareinsights.com/';

// An address as it may be told: no query, and a reader's own book without its fingerprint.
const plain = (url) => url?.replace(/[?#].*$/, '').replace(/\/my\/.*$/, '/my/book');

let last = null, held = 0;
// Takes their message and sends one in its place, or none.
function tell(text, send) {
  const message = JSON.parse(text), at = plain(message.location), from = message.referrer;
  const go = () => {
    // A book's sheet and then the book itself count once.
    if (at === last) return;
    // The small page of a link (paths.js) hands the reader on, and would pass for the site they came from.
    const referrer = last ?? (from?.startsWith(`${location.origin}/`) ? '' : plain(from));
    last = at;
    send(JSON.stringify({ ...message, location: at, referrer }));
  };
  clearTimeout(held);
  if (last === null) go();
  // The app passes through an address or two on its way to a screen; only the one it stays at counts.
  else held = setTimeout(() => { if (plain(location.href) === at) go(); }, 1000);
}

export function countVisits() {
  if (location.hostname !== 'jibibook.com') return;
  const { open, send } = XMLHttpRequest.prototype, theirs = new WeakSet();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (String(url).startsWith(TO)) theirs.add(this);
    return open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (!theirs.has(this)) return send.call(this, body);
    try { tell(body, (text) => send.call(this, text)); } catch { /* a message of a shape not known here stays unsent */ }
  };
  // The speed of the page, sent as it is left, is of no use here.
  const beacon = navigator.sendBeacon?.bind(navigator);
  if (beacon) navigator.sendBeacon = (url, body) => String(url).startsWith(TO) || beacon(url, body);
  const s = document.createElement('script');
  s.type = 'module';
  s.src = SCRIPT;
  s.dataset.cfBeacon = JSON.stringify({ token: TOKEN });
  document.head.append(s);
}
