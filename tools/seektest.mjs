// seektest.mjs: fx07/fx09 render(t) after sequential playback == render(t) after a direct seek (pure function of t in the ideal schedule)
import fs from 'fs';
for (const [n, t0] of [['00', 4], ['01', 25], ['07', 118.3], ['09', 148]]) {
  const m = await import(`../web/fx/fx${n}.js`); await m.init(fs.readFileSync(new URL(`../web/assets/fx${n}.bin`, import.meta.url)));
  const mk = () => ({ idx: new Uint8Array(320 * 400), pal: new Uint8Array(768), h: 0 }), a = mk(), b = mk(); const T = t0 + 6;
  let tl = 0; for (let t = t0 + 5; t <= T; t += 1 / 70.086) { m.render(t, a); tl = t; }
  m.render(t0 + 1, b); m.render(tl, b);   // b: jump back, then seek to the same instant
  let d = 0; for (let k = 0; k < a.idx.length; k++) d += a.idx[k] !== b.idx[k]; for (let k = 0; k < 768; k++) d += a.pal[k] !== b.pal[k];
  console.log('fx' + n, d === 0 ? 'PASS' : 'FAIL ' + d); if (d) process.exitCode = 1;
}
// fx0 / fx1 (feedback, one pass per refresh): every picture played in order, then 60 jumps to random pictures (fixed seed; every sixth one in a fresh module = a first seek after loading) must equal the played ones.
const { VSYNC } = await import('../web/fx/common.js'), { FX } = await import('../web/timetable.js');
const hash = c => { let h = 0; for (const a of [c.idx, c.pal]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return h; };
for (const i of [0, 1]) {
  const load = async q => { const m = await import(`../web/fx/fx0${i}.js?${q}`); await m.init(fs.readFileSync(new URL(`../web/assets/fx0${i}.bin`, import.meta.url))); return m; };
  const m = await load(0), c = { idx: new Uint8Array(320 * 400), pal: new Uint8Array(768) }, { t0, t1 } = FX[i], H = []; let ms = 0, mx = 0, diff = 0, bad = 0, x = 1;
  for (let k = 0; t0 + (k + .5) / VSYNC < t1; k++) { const a = performance.now(); m.render(t0 + (k + .5) / VSYNC, c); const d = performance.now() - a; ms += d; if (k) mx = Math.max(mx, d); H.push(hash(c)); if (k && H[k] !== H[k - 1]) diff++; }
  for (let j = 0; j < 60; j++) { x = Math.imul(x, 1103515245) + 12345 >>> 0; const k = (x >>> 8) % H.length, q = j % 6 ? m : await load(j + 1); q.render(t0 + (k + .5) / VSYNC, c); if (hash(c) !== H[k]) bad++; }
  const f = await load('end'), a = performance.now(); f.render(t1 - .01, c); const e = performance.now() - a;
  console.log(`fx0${i}: ${H.length} pictures, ${diff} differ from the one before, ${(ms / H.length).toFixed(2)} ms/picture (worst ${mx.toFixed(1)}), first jump to the end ${e.toFixed(0)} ms, jumps that differ ${bad}/60`); if (bad) process.exitCode = 1;
}
