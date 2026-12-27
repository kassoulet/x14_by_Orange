// player.js - stv shell: 320x200 indexed canvas shown 4:3, music via libopenmpt (chiptune3), pause + seek, effect jump.
// FX module API (web/fx/fxNN.js, NN=00..12):  export async function init(assets)  /  export function render(t, ctx)
//   ctx = {fb: Uint8Array(128000) palette indices (first ctx.w*ctx.h used, ctx.w = 320 unless the effect sets 640; ctx.h = 200 unless the effect sets 400), pal: Uint8Array(768) RGB 8-bit (0..255; scale 6-bit VGA values *255/63 yourself),
//          order, row (S3M position, from libopenmpt), t (music seconds, absolute)}. render fills ctx.fb and ctx.pal in place.
import { FX, DUR, fxAt, fmt, displaySize, pictureTimes } from './timetable.js';
import { PlayClock } from './playclock.js';
const $ = id => document.getElementById(id);
const cvs = $('c'), g = cvs.getContext('2d');
let img = g.createImageData(320, 200), px = new Uint32Array(img.data.buffer);
const fbuf = new Uint8Array(256000);   // 320x200, or 320x400 for effects that set ctx.h = 400 (always shown 4:3)   // effects write ctx.idx (the ported fx modules' name); ctx.fb is the same array
const ctx = { fb: fbuf, idx: fbuf, pal: new Uint8Array(768), order: 0, row: 0, t: 0, h: 200, w: 320 };
const mods = [];   // per effect: module | null (missing) | undefined (not tried)
let rgb = false, playing = false, started = false, cp = null, ac = null, muted = false, drag = false;
const now = () => performance.now() / 1000;
const clock = new PlayClock();         // tied to the audio clock; the module is put where the picture is, to the sample
const cur = () => Math.min(DUR, clock.read());

const loading = [];   // per effect: in-flight load promise (one import+init per effect, shared by all callers)
function load(i) {
  return loading[i] ??= (async () => {
    try { const m = await import(`./fx/fx${String(i).padStart(2, '0')}.js`); await m.init(); mods[i] = m; }
    catch (e) { console.error('fx' + i, e); mods[i] = null; }   // broken: nothing drawn
  })();
}
function draw(t) {
  const i = fxAt(t), m = mods[i];
  if (m === undefined) load(i).then(() => { if (fxAt(cur()) === i) draw(cur()); }); // loads async, redrawn once loaded
  if (!m) return;   // module still loading (or failed: see console)
  if (cp) { ctx.order = cp.order | 0; ctx.row = cp.row | 0; }
  ctx.t = t; ctx.h = 200; ctx.w = 320; ctx.rgb = rgb;
  try { m.render(t, ctx); } catch (e) { console.error('fx' + i, e); mods[i] = null; return; }
  if (cvs.height !== ctx.h || cvs.width !== ctx.w) { cvs.width = ctx.w; cvs.height = ctx.h; img = g.createImageData(ctx.w, ctx.h); px = new Uint32Array(img.data.buffer); }
  const p = ctx.pal;
  for (let k = 0; k < ctx.w * ctx.h; k++) { const j = ctx.fb[k] * 3; px[k] = 0xff000000 | p[j + 2] << 16 | p[j + 1] << 8 | p[j]; }
  if (rgb && i === 11) for (let k = 0; k < 320 * 400; k++) {   // fx11: text layer (ctx.fb) blended over the column layer (ctx.mix) instead of the checkerboard
    const a = ctx.fb[k], j = ctx.mix[k] * 3, q = a * 3;
    px[k] = a ? 0xff000000 | (p[q + 2] + p[j + 2]) >> 1 << 16 | (p[q + 1] + p[j + 1]) >> 1 << 8 | (p[q] + p[j]) >> 1 : 0xff000000 | p[j + 2] << 16 | p[j + 1] << 8 | p[j];
  }
  if (rgb && i < 2) for (let r = 0; r < 120; r++) for (let x = 0; x < 320; x++) {   // fx0/fx1: each source row = 3 scanlines (R, G, B ramps): add them into one true RGB pixel, drawn on the 3 scanlines
    const a = (20 + 3 * r) * 320 + x, ca = ctx.fb[a] * 3, cb = ctx.fb[a + 320] * 3, cc = ctx.fb[a + 640] * 3;
    const v = 0xff000000 | Math.min(255, p[ca + 2] + p[cb + 2] + p[cc + 2]) << 16 | Math.min(255, p[ca + 1] + p[cb + 1] + p[cc + 1]) << 8 | Math.min(255, p[ca] + p[cb] + p[cc]);
    px[a] = px[a + 320] = px[a + 640] = v;
  }
  if (rgb && i === 12) {   // fx12: 16-colour dithered picture: [1 2 1] x [1 2 1] smoothing of the RGB values removes the dither pattern
    const W = ctx.w, H = ctx.h, src = px.slice(), K = [1, 2, 1];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let r = 0, gg = 0, b = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const v = src[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))], w = K[dy + 1] * K[dx + 1];
        r += (v & 255) * w; gg += (v >> 8 & 255) * w; b += (v >> 16 & 255) * w;
      }
      px[y * W + x] = 0xff000000 | (b >> 4) << 16 | (gg >> 4) << 8 | r >> 4;
    }
  }
  g.putImageData(img, 0, 0);
}
async function initAudio() {
  const { ChiptuneJsPlayer } = await import('./vendor/chiptune3.js');
  // at another rate libopenmpt's ticks, whole samples, have another length and the row table no longer fits: 0.08 s at the end at 44.1 kHz
  ac = new AudioContext({ sampleRate: 48000 }); cp = new ChiptuneJsPlayer({ context: ac, repeatCount: 0, interpolationFilter: 8 });
  cp.gain.connect(ac.destination);
  await new Promise(r => cp.onInitialized(r));
  const buf = await (await fetch('x14.s3m')).arrayBuffer();
  cp.onEnded(() => { if (!playing) return; playing = false; clock.stop(); clock.seek(DUR); sync(); });
  cp.play(buf); cp.pause();              // silent until clock.start()
  clock.attach(ac, cp); await clock.wake();
}
function layout() {
  const fs = !!document.fullscreenElement, W = innerWidth, H = innerHeight;
  const { w, h } = displaySize(fs ? W : W * .96, fs ? H : H - 220, devicePixelRatio);
  $('stage').style.width = w + 'px'; $('stage').style.height = h + 'px';
}
addEventListener('resize', layout); document.addEventListener('fullscreenchange', layout); layout();
const sync = () => { $('pp').textContent = playing ? 'Pause' : 'Play'; };
async function play() {
  if (!ready || playing) return;
  if (!started) { started = true; $('go').remove(); await initAudio().catch(e => console.error(e)); }   // keeps a seek made before the first Play
  if (playing) return clock.start();     // pressed twice while the sound was starting
  if (cur() >= DUR - 0.05) seek(0);
  playing = true; clock.start(); ac && ac.resume(); sync();
}
function pause() { if (!playing) return; playing = false; clock.stop(); clock.seek(cur()); sync(); }
function seek(t) { t = Math.max(0, Math.min(DUR - 0.01, t)); clock.seek(t); draw(t); }
const toggle = () => playing ? pause() : play();
$('pp').onclick = toggle; $('go').onclick = () => play();
$('b10').onclick = () => seek(cur() - 10); $('f10').onclick = () => seek(cur() + 10);
$('fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen();
const sk = $('seek'); sk.oninput = () => { drag = true; seek(sk.value / 10); }; sk.onchange = () => { drag = false; };
$('fxl').append(...FX.map(e => { const b = document.createElement('button'); b.textContent = `${e.i} ${e.name}`; b.title = fmt(e.t0); b.onclick = () => seek(e.t0 + 0.01); return b; }));
addEventListener('keydown', e => {
  const k = e.key, big = e.shiftKey ? 10 : 5;
  if (e.target === sk && (k === 'ArrowLeft' || k === 'ArrowRight')) e.preventDefault();   // else the native range step (0.1 s) overrides the seek below
  if (k.toLowerCase() === 'r') { toggleRgb(); } else if (k === ' ') { e.preventDefault(); toggle(); } else if (k === 'ArrowLeft') seek(cur() - big); else if (k === 'ArrowRight') seek(cur() + big);
  else if (k === 'ArrowUp') seek(FX[Math.max(0, fxAt(cur()) - 1)].t0 + 0.01);
  else if (k === 'ArrowDown') seek(FX[Math.min(FX.length - 1, fxAt(cur()) + 1)].t0 + 0.01);
  else if (k === 'f' || k === 'F') $('fs').click(); else if (k === 'm' || k === 'M') { muted = !muted; cp && cp.setVol(muted ? 0 : 1); }
});
const pictureTime = pictureTimes();
function loop(at) {
  const t = cur(), i = fxAt(t);
  if (!drag) sk.value = Math.round(t * 10);
  $('tm').textContent = fmt(t) + ' / ' + fmt(DUR);
  [...$('fxl').children].forEach((b, j) => b.classList.toggle('on', j === i));
  if (playing) draw(pictureTime(at === undefined ? t : Math.min(DUR, clock.atRefresh(at))));   // the time of the refresh, steadier than the moment this runs
  requestAnimationFrame(loop);
}
window.x14 = { seek, play, pause, cur };
// preload every effect (import + init) before playback can start, so no effect loads while the demo runs
let ready = false, nl = 0; $('go').textContent = 'Loading 0/' + FX.length + '...';
Promise.all(FX.map(e => load(e.i).then(() => { $('go').textContent = 'Loading ' + (++nl) + '/' + FX.length + '...'; })))
  .then(() => { ready = true; window.x14.ready = true; $('go').textContent = 'Click or press Space to start (sound on)'; });
draw(0); loop();

function toggleRgb() { rgb = !rgb; $('rgb').classList.toggle('on', rgb); draw(cur()); }
$('rgb').onclick = toggleRgb;
