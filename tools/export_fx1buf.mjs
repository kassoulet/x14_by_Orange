// node tools/export_fx1buf.mjs : writes fx1's start buffer (last 57600 bytes of web/assets/fx01.bin) = the 3 planes fx0 leaves in the shared buffer [0xd19f], computed with the port's fx0 at one pass per refresh.
// fx0 leaves after the first pass that ends in order 4 (0xdb91): 1459 passes, as the original at one pass per refresh (tools/nativecheck.mjs 0).
import fs from 'fs'; import { init, init0, step } from '../web/fx/fx00.js';
const A = new URL('../web/assets/', import.meta.url); await init(fs.readFileSync(new URL('fx00.bin', A)));
const s = init0(); for (let k = 0; k < 1459; k++) step(s, k);
const f = fs.readFileSync(new URL('fx01.bin', A)); f.set(s.buf, f.length - 57600); fs.writeFileSync(new URL('fx01.bin', A), f); console.log('non-zero bytes', s.buf.filter(v => v).length);
