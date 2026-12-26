// node tools/schedcheck.mjs FX PREFIX : fx0 / fx1 replayed with the pass schedule of the 12 MIPS emulator run (tools/sched12mips.js, no oracle state fed) vs that run's frames (PREFIX from oracle01bin.py). The player had
// this schedule until 2026-12-26; it now makes one pass per refresh (tools/nativecheck.mjs).
import fs from 'fs'; import { SCHED } from './sched12mips.js'; import { pos } from '../web/fx/timeline.js';
const [fx, P] = [process.argv[2], process.argv[3]], m = await import(`../web/fx/fx0${fx}.js`), idx = fs.readFileSync(P + '.idx'), W = 320 * 400, S = SCHED['fx' + fx], PT = S.PT;
await m.init(fs.readFileSync(new URL(`../web/assets/fx0${fx}.bin`, import.meta.url)));
const cOf = f => { let c = 0; for (let i = 1; i <= f; i++) c += i >> 5; return c; };   // fx0 [753b] after f ticks
const s = m.init0(), t = fx === '1' ? m.tick0() : null, out = new Uint8Array(W); let bad = 0, badpx = 0;
if (fx === '1') s.buf.set(fs.readFileSync(P + '.bufd19f').subarray(0, 57600));   // the buffer as that run's fx0 left it (the asset has the one after fx0 at one pass per refresh)
for (let n = 0; n < PT.length - 1; n++) {   // the last frame is overwritten by the exit capture
  if (fx === '0') { m.pass(s, S.ORD[n], cOf(S.F[n])); m.display(s, out); }
  else {   // TK[n] ticks between pass n-1 and n, evenly spread, TM[n] more between the top and the offset table; FILL / ADV = pending sizes as read
    const j0 = S.TK[n] - (n ? S.TM[n - 1] : 0), t1 = PT[n], t0 = n ? PT[n - 1] : t1 - 0.1;
    for (let q = 1; q <= j0; q++) { const p = pos(t0 + (t1 - t0) * q / j0); m.tick(t, p.order, p.row); }
    for (let q = 1; q <= S.TM[n]; q++) { const p = pos(t1 + 0.01 * q); m.tick(t, p.order, p.row); }
    m.pass(s, { order: S.ORD[n], ph: t.ph, size: S.FILL[n], adv: S.ADV[n] }); m.show(s, out);
  }
  let d = 0; for (let i = 0; i < W; i++) if (out[i] !== idx[n * W + i]) d++;
  if (d) { bad++; badpx += d; if (bad < 6) console.log('pass', n, 'differing px', d); }
}
console.log('fx' + fx, 'passes', PT.length - 1, 'differing passes', bad, 'px', badpx); if (bad) process.exitCode = 1;
