// The sound of a leaf being turned, for readers who switch it on in the settings.

import { settings } from './theme.js';

const FILE = new URL('../sounds/leaf.mp3', import.meta.url), LOUD = .35;  // of 1: to be noticed, not heard across the room
let ctx = null, file = null, leaf = null, idle = null;

const fetched = () => (file ??= fetch(FILE).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).catch((e) => { file = null; throw e; }));

// `late`: play it however long it took to load, as the answer to the switch.
export async function play(late = false) {
  const asked = performance.now();
  try {
    if (!ctx) {
      // On an iPhone it goes along with music that is playing, and keeps still when the phone is on silent.
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = new AudioContext();
    }
    clearTimeout(idle);
    idle = setTimeout(() => ctx.suspend(), 8000);
    if (ctx.state !== 'running') await ctx.resume();
    leaf ??= await ctx.decodeAudioData((await fetched()).slice(0));
    if (!late && performance.now() - asked > 250) return;  // too late to belong to the turn
    const from = ctx.createBufferSource(), gain = ctx.createGain();
    from.buffer = leaf;
    from.playbackRate.value = .93 + Math.random() * .14;  // no two leaves sound quite the same
    gain.gain.value = LOUD * (.8 + Math.random() * .2);
    from.connect(gain).connect(ctx.destination);
    from.start();
  } catch {}  // a browser without sound turns its pages all the same
}
if (settings.get().sound) fetched().catch(() => {});  // at hand before the first turn
document.addEventListener('reader:leaf', () => { if (settings.get().sound) play(); });
