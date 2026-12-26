// node tools/nativecheck.mjs FX PREFIX : fx0 / fx1 as the player computes them (one pass and one ISR tick per refresh, no oracle state fed) against the original at one pass per refresh:
// FINE=1 NTH=3 python3 re/fx_oracle.py OUT 0,1 200e6 2000, then tools/oracle01bin.py OUT PREFIX FX. Pass k of the player is compared with pass k of the run, pixels and palette.
import fs from 'fs'; import { VSYNC } from '../web/fx/common.js';
const ROWS = JSON.parse(fs.readFileSync(new URL('../re/s3mtime.model.json', import.meta.url))).rows;   // the run's own row times (order, pattern, row, s); the player uses libopenmpt's
const posAt = t => { let lo = 0, hi = ROWS.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ROWS[m][3] <= t) lo = m; else hi = m - 1; } return { order: ROWS[lo][0], row: ROWS[lo][2] }; };
const [fx, P] = [process.argv[2], process.argv[3]], m = await import(`../web/fx/fx0${fx}.js`), M = JSON.parse(fs.readFileSync(P + '.json')), idx = fs.readFileSync(P + '.idx'), pal = fs.readFileSync(P + '.pal'), W = 320 * 400;
await m.init(fs.readFileSync(new URL(`../web/assets/fx0${fx}.bin`, import.meta.url)));
const out = new Uint8Array(W), p6 = new Uint8Array(768), s = m.first(), bad = [], badpal = []; let px = 0, n = -1;
const START = M[0].mt - 1 / VSYNC;   // the first pass is shown one refresh after START
if (fx === '1') s.buf.set(fs.readFileSync(P + '.bufd19f').subarray(0, 57600));   // the buffer as the run's fx0 left it
for (let k = 0; k < M.length - 1; k++) {   // the last frame is overwritten by the exit capture
  m.step(s, k, START, posAt); if (fx === '0') { m.display(s, out); m.palette(p6); } else { m.show(s, out); m.palette(s.t.pal, p6); }
  let d = 0; if (M[k].pic) { n++; for (let i = 0; i < W; i++) if (out[i] !== idx[n * W + i]) d++; }
  if (d) { bad.push(k); px += d; } if (p6.some((v, i) => v !== pal[k * 768 + i])) badpal.push(k);
}
console.log(`fx${fx} passes ${M.length - 1} (${((M.length - 1) / (M.at(-1).mt - M[0].mt)).toFixed(3)}/s, refresh ${VSYNC}), pictures compared ${n + 1}, differing ${bad.length} px ${px} first ${bad.slice(0, 8)} last ${bad.at(-1) ?? '-'}; palettes differing ${badpal.length} ${badpal.slice(0, 8)}`);
if (bad.length || badpal.length) process.exitCode = 1;
