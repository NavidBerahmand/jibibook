// What the reader has done with each book: how far it was read, whether it is finished, whether it is in their library.
// The library is kept under 'want', its name when it was a list of books to read, so nobody's list is lost.

import { get, set } from './store.js';
import { fa } from './util.js';

const entry = (id) => get('progress', {})[id];
export const frac = (id) => entry(id)?.frac ?? 0;
export const readAt = (id) => entry(id)?.at ?? 0;
export const isDone = (id) => get('done', {})[id] ?? frac(id) >= 1;
export const isReading = (id) => frac(id) > 0 && !isDone(id);
// A book being read whose card the reader took off the home screen. Reading on in it writes a later time, and the card is back.
export const isAway = (id) => (get('away', {})[id] ?? 0) >= readAt(id);
export const putAway = (id) => set('away', { ...get('away', {}), [id]: Math.max(Date.now(), readAt(id)) });
export const isMine = (id) => id in get('want', {});
// The words the reader stopped at, the chapter and how many words are left; missing until a book is opened again after 0.11.
export const stop = (id) => ({ say: '', ch: '', left: 0, ...entry(id) });
export const pct = (id) => `٪${fa(Math.max(1, Math.min(99, Math.round(frac(id) * 100))))}`;

export const setDone = (id, on) => set('done', { ...get('done', {}), [id]: on });
// Written down, not only told from the place in the book: a finished book opened again at an earlier page, for a note
// say, stays finished until the reader says otherwise on its sheet.
export const finish = (id) => { if (get('done', {})[id] !== true) setDone(id, true); };
// One left at its end before this was written down.
export const keepFinished = (id) => { if (!(id in get('done', {})) && isDone(id)) finish(id); };
export function setMine(id, on) {
  const { [id]: _, ...rest } = get('want', {});
  set('want', on ? { ...rest, [id]: Date.now() } : rest);
}
export const mineAt = (id) => get('want', {})[id] ?? 0;
