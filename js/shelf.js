// What the reader has done with each book: how far it was read, whether it is finished, whether it waits to be read.

import { get, set } from './store.js';
import { fa } from './util.js';

const entry = (id) => get('progress', {})[id];
export const frac = (id) => entry(id)?.frac ?? 0;
export const readAt = (id) => entry(id)?.at ?? 0;
export const isDone = (id) => get('done', {})[id] ?? frac(id) >= 1;
export const isReading = (id) => frac(id) > 0 && !isDone(id);
export const isWanted = (id) => id in get('want', {});
export const pct = (id) => `٪${fa(Math.max(1, Math.min(99, Math.round(frac(id) * 100))))}`;

export const setDone = (id, on) => set('done', { ...get('done', {}), [id]: on });
export function setWanted(id, on) {
  const { [id]: _, ...rest } = get('want', {});
  set('want', on ? { ...rest, [id]: Date.now() } : rest);
}
export const wantedAt = (id) => get('want', {})[id] ?? 0;
