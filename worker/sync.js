// The one thing the site cannot do from the browser: Google hands out and renews permission only to someone who holds
// the app's secret, so this Worker (jibibook-sync, at sync.jibibook.com) asks on the reader's behalf. It keeps nothing.
// The lasting permission goes back to the reader's own browser, sealed with a key that only this Worker has; what the
// reader has read never passes through here, but goes straight from the browser to their Google Drive (js/sync.js).
//
// Set on the Worker: CLIENT_ID; and as secrets CLIENT_SECRET and SEAL (32 random bytes, base64).

const SITE = 'https://jibibook.com', BACK = `${SITE}/`;
const TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke';
const HEADERS = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
const answer = (body, status = 200) => Response.json(body, { status, headers: HEADERS });

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const text = (b) => btoa(String.fromCharCode(...b));
const key = (env) => crypto.subtle.importKey('raw', bytes(env.SEAL), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(env, token) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), new TextEncoder().encode(token));
  return text(new Uint8Array([...iv, ...new Uint8Array(box)]));
}
async function unseal(env, sealed) {
  try {
    const b = bytes(sealed);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await key(env), b.slice(12)));
  } catch { return null; }
}

async function ask(env, params) {
  const r = await fetch(TOKEN, { method: 'POST', body: new URLSearchParams({ client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET, ...params }) });
  return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
}
// `again` tells the browser that the permission is gone and the reader has to give it anew; any other failure passes.
const failed = ({ status, body }) => (body.error === 'invalid_grant' ? answer({ error: 'again' }, 401) : answer({ error: 'google' }, status === 429 ? 429 : 502));

const DO = {
  async '/start'(env, { code, verifier }) {
    if (typeof code !== 'string' || typeof verifier !== 'string') return answer({ error: 'bad' }, 400);
    const r = await ask(env, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: BACK });
    if (!r.ok || !r.body.refresh_token) return failed(r);
    return answer({ sealed: await seal(env, r.body.refresh_token), token: r.body.access_token, lasts: r.body.expires_in, scope: r.body.scope });
  },
  async '/renew'(env, { sealed }) {
    const refresh_token = typeof sealed === 'string' && await unseal(env, sealed);
    if (!refresh_token) return answer({ error: 'again' }, 401);
    const r = await ask(env, { grant_type: 'refresh_token', refresh_token });
    return r.ok ? answer({ token: r.body.access_token, lasts: r.body.expires_in }) : failed(r);
  },
  // Takes the site's permission back at Google, for every device of the reader.
  async '/forget'(env, { sealed }) {
    const token = typeof sealed === 'string' && await unseal(env, sealed);
    if (token) await fetch(REVOKE, { method: 'POST', body: new URLSearchParams({ token }) });
    return answer({});
  },
};

export default {
  async fetch(request, env) {
    if (request.headers.get('Origin') !== SITE) return new Response(null, { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    const run = Object.hasOwn(DO, new URL(request.url).pathname) && DO[new URL(request.url).pathname];
    if (!run || request.method !== 'POST') return answer({ error: 'bad' }, 404);
    if (!env.CLIENT_ID || !env.CLIENT_SECRET || !env.SEAL) return answer({ error: 'not set up' }, 503);
    try { return await run(env, await request.json()); } catch { return answer({ error: 'failed' }, 502); }
  },
};
