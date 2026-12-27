// node tools/pacetest.mjs : the player's picture times (web/timetable.js pictureTimes).
// 1. Drawing at the middle of a picture's time (what pictureTimes answers for a picture taken early) gives the same picture and palette as just after its start and just before its end:
//    130 consecutive pictures in the middle of every effect that has an entry time (all but 4), checkpoints (every 64th picture) included.
// 2. Every effect played at 60 refreshes a second with random clock errors: pictures shown twice or skipped, with and without it.
import fs from 'fs';
import { FX, pictureTimes } from '../web/timetable.js'; import { ENTRY } from '../web/fx/entries.js'; import { vsync } from '../web/fx/common.js';
const web = new URL('../web/', import.meta.url);
globalThis.fetch = async u => { const b = fs.readFileSync(new URL(String(u), web)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), json: async () => JSON.parse(b) }; };
const c = { idx: new Uint8Array(256000), pal: new Uint8Array(768) }; c.fb = c.idx;
const hash = m => t => { c.h = 200; c.w = 320; m.render(t, c); let h = 0; for (const a of [c.idx.subarray(0, c.w * c.h), c.pal]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return h; };
let fails = 0; const count = [0, 1].map(() => ({ twice: 0, skipped: 0, n: 0 })); let seed = 1; const rnd = () => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) / 2 ** 31 - 1;
for (const e of FX) {
  if (!ENTRY[e.i]) continue;
  const m = await import(`../web/fx/fx${String(e.i).padStart(2, '0')}.js`); await m.init(); const pic = hash(m), r = vsync(e.i), k0 = Math.floor((e.t1 - e.t0) / 2 * r); let bad = 0;
  for (let k = k0; k < k0 + 130; k++) { const [a, b, d] = [.02, .5, .98].map(f => pic(e.t0 + (k + f) / r)); if (a !== b || b !== d) bad++; }
  fails += bad; console.log(`effect ${e.i}: ${bad} of 130 pictures change within their time`);
  if (r < 60) for (const steady of [0, 1]) { const f = pictureTimes(), o = count[steady]; let p = null;
    for (let t = e.t0 + .1; t < e.t1 - .1; t += 1 / 60) { const u = t + rnd() * .001, k = Math.floor(((steady ? f(u) : u) - e.t0) * r + 1e-9); if (p !== null) { if (k === p) o.twice++; if (k > p + 1) o.skipped += k - p - 1; if (k < p) fails++; } p = k; o.n++; } }
}
const say = o => `${o.twice} shown twice, ${o.skipped} skipped`;
console.log(`effects 2, 3, 8, 10 (59.7 Hz) at 60 Hz, clock errors up to 1 ms, ${count[0].n} refreshes: ${say(count[0])} drawing at the clock's time, ${say(count[1])} with pictureTimes`);
if (count[1].skipped > 4) fails++; process.exit(fails ? 1 : 0);
