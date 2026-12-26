// The reader's own Google Drive as the place their devices meet. Entirely optional: without it nothing here runs and
// everything stays on the device. The site may see only its own hidden folder there (the drive.appdata scope), in which
// it keeps one file: what store.js packs. Each sync reads the file if it changed, brings the two together entry by
// entry, and writes it back if there is something to add. The files go straight between the browser and Google;
// worker/sync.js only renews the permission.

import { closeAll } from './sheets.js';
import { get, looks, merge, onWrite, pack, places, setKind } from './store.js';
import { FONTS, pageOf, PAGES, settings } from './theme.js';
import { $, fa, isApple, toast } from './util.js';

// Public by nature: it stands in the address of Google's own page. Were it empty, the site would offer no sync.
const CLIENT = '869019282256-67reit1bcjahqutlo4l23rpfuc87364s.apps.googleusercontent.com';
const HELP = 'https://sync.jibibook.com', SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', NAME = 'jibibook.json';
const HOME = 'https://jibibook.com/';

// Kept apart from the reader's own data, so the permission never ends up in a backup file.
// { sealed, at: last sync, md5: of the file then, lost: the permission is gone, no: the card was closed }
const KEY = 'br.sync';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch })); return true; } catch { return false; } };
const on = () => !!load().sealed;

// ---- permission
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
async function connect() {
  const state = random(), verifier = random();
  if (!keep({ going: { state, verifier, hash: location.hash, at: Date.now() } })) { toast('مرورگر اجازهٔ ذخیره کردن نمی‌دهد'); return; }
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: CLIENT, redirect_uri: HOME, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent',
    state, code_challenge: challenge, code_challenge_method: 'S256', hl: 'en' })}`);
}
// Back from Google, with a code or a refusal in the address. The address is cleaned at once, so reloading does not
// send the same code twice.
async function arrive() {
  const q = new URLSearchParams(location.search), { going } = load();
  if (!q.has('state')) return;
  history.replaceState(history.state, '', `${location.pathname}${location.hash || going?.hash || ''}`);
  keep({ going: undefined });
  if (!going || q.get('state') !== going.state || Date.now() - going.at > 900000) return;
  if (!q.has('code')) { toast('وصل نشد. هر وقت خواستید دوباره امتحان کنید'); return; }
  try {
    const r = await help('/start', { code: q.get('code'), verifier: going.verifier });
    if (!r.scope?.split(' ').includes(SCOPE)) { toast('بدون اجازهٔ ذخیره در درایو نمی‌شود وصل شد'); return; }
    hold(r);
    keep({ sealed: r.sealed, lost: undefined, md5: undefined, at: undefined });
    paint();
    if (await sync()) toast('به گوگل درایو شما وصل شد');
  } catch { toast('وصل نشد. اینترنت را بررسی کنید و دوباره امتحان کنید'); }
}

class Lost extends Error {}
async function help(path, body) {
  const r = await fetch(HELP + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 401) throw new Lost();
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json();
}
let token = null, until = 0;
const hold = (r) => { token = r.token; until = Date.now() + (r.lasts - 60) * 1000; };
async function pass() {
  if (!token || Date.now() > until) hold(await help('/renew', { sealed: load().sealed }));
  return token;
}
async function drive(url, options = {}, again = true) {
  const r = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${await pass()}` } });
  if (r.status === 401 && again) { token = null; return drive(url, options, false); }
  if (!r.ok) throw new Error(`${r.status} drive`);
  return r;
}

// ---- the file
const files = async () => (await (await drive(`${API}?${new URLSearchParams({ spaces: 'appDataFolder', q: `name = '${NAME}'`, orderBy: 'createdTime', fields: 'files(id,md5Checksum)' })}`)).json()).files;
async function write(id, body) {
  const cut = `jb${random()}`, part = (type, x) => `--${cut}\r\nContent-Type: ${type}\r\n\r\n${x}\r\n`;
  const about = id ? {} : { name: NAME, parents: ['appDataFolder'] };
  const r = await drive(`${UP}${id ? `/${id}` : ''}?uploadType=multipart&fields=id,md5Checksum`, { method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${cut}` },
    body: `${part('application/json; charset=UTF-8', JSON.stringify(about))}${part('application/json', body)}--${cut}--` });
  return (await r.json()).md5Checksum;
}

// Drive has no way to write only if nobody else has in the meantime. Should two devices write at the same moment, one
// of them is lost from the file but not from its own device, which finds it missing at its next sync and adds it again.
let moved = () => {};
export const onMoved = (f) => { moved = f; };  // a book read further on another device
let dirty = true, busy = null, before = null, woke = 0;
async function once() {
  const all = await files(), [first, ...twins] = all;
  let there = null;
  if (first && all.length === 1 && first.md5Checksum === load().md5) {
    if (!dirty) return;
    there = false;  // as it was left; what is new here is only added
  } else for (const f of all) {
    there = await (await drive(`${API}/${f.id}?alt=media`)).json();
    const was = get('progress', {});
    merge(there, Date.now() - woke < 20000 ? before : undefined);
    for (const [id, x] of Object.entries(get('progress', {}))) if (x.k !== was[id]?.k) moved(id, x.k);
  }
  before = null;
  dirty = false;
  const mine = JSON.stringify(pack());
  let md5 = first?.md5Checksum;
  try {
    if (!first || twins.length || there === false || mine !== JSON.stringify(there)) md5 = await write(first?.id, mine);
    // Two devices connected at the same moment can each have made a file; the older one now holds both.
    for (const f of twins) await drive(`${API}/${f.id}`, { method: 'DELETE' });
  } catch (e) { dirty = true; throw e; }
  keep({ md5 });
}
function sync() {
  if (!on() || load().lost) return Promise.resolve(false);
  clearTimeout(timer); timer = null;
  return (busy ??= once().then(() => { keep({ at: Date.now() }); return true; }, (e) => {
    if (e instanceof Lost) keep({ lost: true }); else console.warn(e);
    return false;
  }).finally(() => { busy = null; last = Date.now(); paint(); if (dirty) later(); }));
}

// ---- when: as the app is opened or comes back into view, a little after something changes, and as it is left
const SOON = 10000, EVERY = 60000;
let timer = null, last = 0;
function later() { if (on()) timer ??= setTimeout(sync, Math.max(SOON, last + EVERY - Date.now())); }
function wake() { woke = Date.now(); before = places(); sync(); }
onWrite(() => { dirty = true; later(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); else if (dirty) sync(); });
addEventListener('online', () => sync());

// ---- the card on the home screen, and the part in the settings
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'همین حالا' : m < 60 ? `${fa(m)} دقیقه پیش` : new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(t); };
// Which kind of device this is, for the reader to know its settings by from another one.
const KINDS = { iphone: 'آیفون', ipad: 'آیپد', mac: 'مک', android: 'اندروید', windows: 'ویندوز', other: 'دستگاه دیگر' };
const ua = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
setKind((/iPhone|iPod/.test(ua) ? 'iphone' : isApple ? 'ipad' : /Android/.test(ua) ? 'android' : /Macintosh/.test(ua) ? 'mac' : /Windows/.test(ua) ? 'windows' : 'other') + (app ? '-app' : ''));
const nameOf = (of) => `${KINDS[of.replace(/-app$/, '')] ?? KINDS.other}${of.endsWith('-app') ? '، برنامهٔ نصب‌شده' : ''}`;
const day = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
const looksLike = (s) => [FONTS.find(([id]) => id === s.font)?.[1], PAGES.find(([id]) => id === pageOf(s))?.[1]].filter(Boolean).join('، ');
function paintLooks(linked) {
  const seen = new Set([JSON.stringify(settings.whole(settings.get()))]), list = [];
  for (const x of linked ? looks() : []) {  // the same settings are offered once
    const as = JSON.stringify(settings.whole(x.settings));
    if (!seen.has(as)) { seen.add(as); list.push(x); }
  }
  $('sLooks').hidden = !list.length;
  $('sLooksList').replaceChildren(...list.slice(0, 5).map(({ of, at, settings: theirs }) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'g-row act', textContent: `${nameOf(of)}، ${day.format(at)} · ${looksLike(settings.whole(theirs))}` });
    b.addEventListener('click', () => { settings.adopt(theirs); paint(); toast('تنظیمات خواندن آن دستگاه این‌جا هم آمد'); });
    return b;
  }));
}
function paint() {
  paintLooks(on());
  const { at, lost, no } = load(), linked = on();
  $('drive').hidden = !CLIENT || linked || !!no;
  $('sDrive').hidden = !CLIENT;
  $('sDriveNow').hidden = !linked;
  $('sDriveNow').textContent = lost ? 'اتصال قطع شده است' : at ? `آخرین همگام‌سازی: ${ago(at)}` : 'وصل است';
  $('sDriveGo').textContent = !linked ? 'ذخیره در گوگل درایو من' : lost ? 'دوباره وصل شدن' : 'همگام‌سازی حالا';
  $('sDriveOff').hidden = $('sDriveWipe').hidden = !linked;
  $('sDriveWipe').hidden ||= !!lost;
}
$('driveGo').addEventListener('click', connect);
$('driveNo').addEventListener('click', () => { keep({ no: true }); paint(); toast('در تنظیمات هم هست، هر وقت خواستید'); });
$('sDriveGo').addEventListener('click', async () => {
  if (!on() || load().lost) { connect(); return; }
  $('sDriveGo').disabled = true;
  const ok = await sync();
  $('sDriveGo').disabled = false;
  toast(ok ? 'همگام شد' : 'همگام نشد. اینترنت را بررسی کنید');
});
function leave(say) { try { localStorage.setItem(KEY, JSON.stringify({ no: true })); } catch {} token = null; dirty = true; clearTimeout(timer); timer = null; paint(); toast(say); }
$('sDriveOff').addEventListener('click', () => leave('این دستگاه از درایو جدا شد. چیزی پاک نشد'));
// Asks once more on the button itself, as clearing the reading time does.
const wipe = $('sDriveWipe'), label = wipe.textContent;
let sure = null;
const calm = () => { clearTimeout(sure); sure = null; wipe.textContent = label; };
wipe.addEventListener('click', async () => {
  if (!sure) { wipe.textContent = 'برای پاک شدن دوباره بزنید'; sure = setTimeout(calm, 4000); return; }
  calm();
  wipe.disabled = true;
  try {
    await busy;
    for (const f of await files()) await drive(`${API}/${f.id}`, { method: 'DELETE' });
    await help('/forget', { sealed: load().sealed });
    leave('نسخهٔ درایو پاک شد. اطلاعات این دستگاه سر جایش است');
    closeAll();
  } catch { toast('پاک نشد. اینترنت را بررسی کنید'); } finally { wipe.disabled = false; }
});
$('gear').addEventListener('click', paint);

export function start() {
  paint();
  if (!CLIENT) return;
  if (new URLSearchParams(location.search).has('state')) arrive(); else wake();
}
