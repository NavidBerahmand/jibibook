// The sound of a leaf being turned, for readers who switch it on in the settings. It is reckoned here rather than
// fetched: a soft hiss that rises as the leaf lifts and falls as it lands, with the small crackle of paper in it.

import { settings } from './theme.js';

const LONG = .34, LOUD = .32;  // seconds; of 1
let ctx = null, leaf = null, idle = null;

function draw(rate) {
  const n = Math.round(LONG * rate), buffer = ctx.createBuffer(1, n, rate), out = buffer.getChannelData(0);
  const hump = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));
  let low = 0, band = 0, soft = 0, grain = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    // A band of noise whose middle climbs from 700 to 2700 hertz and comes back down.
    const f = 2 * Math.sin((Math.PI * (700 + 2000 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2)) / rate);
    if (Math.random() < 160 / rate) grain = .5 + Math.random();
    grain *= 1 - 420 / rate;
    const high = (Math.random() * 2 - 1) * (1 + 1.6 * grain) - low - 1.1 * band;
    band += f * high;
    low += f * band;
    soft += .35 * (band + .4 * low - soft);  // takes the sharpness off the top
    out[i] = soft * (.75 * hump(t, .3, .17) + hump(t, .68, .1)) * Math.min(1, t * 25, (1 - t) * 12);
    top = Math.max(top, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] /= top;
  return buffer;
}

export async function play() {
  const asked = performance.now();
  try {
    if (!ctx) {
      // On an iPhone it goes along with music that is playing, and keeps still when the phone is on silent.
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = new AudioContext();
      leaf = draw(ctx.sampleRate);
    }
    clearTimeout(idle);
    idle = setTimeout(() => ctx.suspend(), 8000);
    if (ctx.state !== 'running') await ctx.resume();
    if (performance.now() - asked > 250) return;  // too late to belong to the turn
    const from = ctx.createBufferSource(), gain = ctx.createGain();
    from.buffer = leaf;
    from.playbackRate.value = .9 + Math.random() * .2;  // no two leaves sound quite the same
    gain.gain.value = LOUD * (.8 + Math.random() * .2);
    from.connect(gain).connect(ctx.destination);
    from.start();
  } catch {}  // a browser without sound turns its pages all the same
}
document.addEventListener('reader:leaf', () => { if (settings.get().sound) play(); });
