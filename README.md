# x14 - "X14" (Orange, 1995, winner of Juhla 2)

<!-- screenshots -->
<p align="center">
<a href="https://kassoulet.github.io/x14_by_Orange/"><img src="figures/screenshots/1.webp" width="24%" alt="Screenshot 1"></a>
<a href="https://kassoulet.github.io/x14_by_Orange/"><img src="figures/screenshots/2.webp" width="24%" alt="Screenshot 2"></a>
<a href="https://kassoulet.github.io/x14_by_Orange/"><img src="figures/screenshots/3.webp" width="24%" alt="Screenshot 3"></a>
<a href="https://kassoulet.github.io/x14_by_Orange/"><img src="figures/screenshots/4.webp" width="24%" alt="Screenshot 4"></a>
</p>

Pictures of the web port. [Play it in the browser](https://kassoulet.github.io/x14_by_Orange/).
<!-- /screenshots -->

Code Hoplite, music Dune (`X14.S3M`), graphics Der Piipo. Original files untouched.

**Status: all 13 effects are ported to JS and run in the browser.** all but fx4 are checked exact against the Unicorn run of the original in the table's sense (fx4: 357 of 547 records, see below). The detailed evidence is in `re/NOTES.md`.

## Files

- `X14.EXE`: 130 KB, a PKLITE real-mode 386 program that switches itself to 32-bit protected mode with its own extender.
- `DATA.DAT`: 932 KB, blobs read by absolute or from-the-end offsets.
- `X14.S3M`, `INFOFILE`, `FILE_ID.DIZ`. Needs a 386+, GUS optional.
- `AO070295.EXE`: copy of an unrelated small executable, not analysed.
- `WRITEUP-effects.md`: how each effect works, and what is exact. `WRITEUP-asm.md`: fifteen pieces of the original's code. Published as HTML next to the player (`web/writeups/`); after editing one, regenerate with `../../tools/mkwriteups.sh . web` (shared script of the workspace, needs pandoc).

## Run and test

```
cd web && python3 -m http.server 8000
node web/test-player.mjs
node tools/uitest.mjs                    # headless Chrome: play/pause/seek on all 13 effects
node tools/fxcheck.mjs FX PREFIX         # diff against the oracle
node tools/nativecheck.mjs FX PREFIX     # fx0/fx1 as the player computes them vs the original at one pass per refresh
node tools/schedcheck.mjs FX PREFIX      # fx0/fx1 replayed with the schedule of the old 12 MIPS run
node tools/seektest.mjs                  # seek = play, ms per picture
node tools/pacetest.mjs                  # a picture is the same whenever it is drawn; pictures shown twice or skipped at 60 Hz
node tools/musictest.mjs                 # headless Firefox: music against picture
```

## Effects and what is checked

Everything the effects do with time is a pure function of `t`. "Exact" means 0 differing pixels (and palette bytes unless noted) against the Unicorn oracle.

| fx | Name | Check against the oracle |
|---|---|---|
| 0 | hoplite/dune logos | the player's own passes against the original at one pass per refresh (200 MIPS): 486 of 486 pictures (every third pass) and 1458 of 1458 palettes exact; the older 12 MIPS run: 262 passes exact |
| 1 | swirl warp | the player's own passes against the original at one pass per refresh (200 MIPS), first 1647 passes (to 44.5 s): 549 of 549 pictures (every third pass) and 1647 of 1647 palettes exact; the last 9.4 s (fills, fade-out) were not run at that rate; the older 12 MIPS run: 469 passes, 0 differing pixels over the whole frame (rows >= 332 and the x&2 planes included), palette exact (oracle `re/oracle1e`) |
| 2 | brown rotozoom | 402 passes exact; the whole tick model exact in 402 of 402 with `T13=531 T14=791` |
| 3 | logo text | picture exact (the 'VRAM as fx2 leaves it' background is confirmed by dosbox-x, max diff 1 over 640x480); palette exact in 126 of 128 uploads (2 harness uploads land 0.93 vsync late) |
| 4 | tunnel | 357 of 547 records match; of the 190 others, 136 differ only in the top 0-10 rows, 53 are a whole-frame or one-tick mismatch, 1 is unclassified (probably the tick-inside-a-pass harness race, not proven); the pre-tunnel phase is unverified |
| 5 | feedback plasma | pixels exact in all 199 passes; palette off by 1 LSB in a few entries in 144 passes: a tick lands inside the harness' 256-entry palette computation (194 of 198 passes are an exact monotone fade sequence, 4 unexplained), the port's formula is right |
| 6 | picture + fade | picture exact; palette exact on 127 of 128 steps (harness uploaded one step 0.93 vsync late) |
| 7 | colour ring | 373 passes exact |
| 8 | organic blob | 266 passes exact, but only with the harness' per-pass tick phase (the port keeps the ideal one) |
| 9 | terrain | 314 passes exact; the unwritten VRAM rows (16 above, 17 below the picture) are palette[0] (dark red, 32,0,0), as in dosbox-x |
| 10 | warped quad | pixels exact in all 386 passes; palette fade differs in 109 passes (harness ticks per pass) |
| 11 | twisted column | pixels exact in all 1023 passes; palette exact in all passes |
| 12 | static picture | 153600 of 153600 pixels and 48 of 48 palette bytes exact |

## Music and picture

libopenmpt goes to the next row when it is sent to a time, so after a jump the music was ahead of the picture by up to a row, and the player only corrected more than 250 ms. Now the picture's time comes from the audio clock without its steps (`web/playclock.js`), and the module starts at the picture's time to the sample (`setPosAt`, added to `web/vendor/chiptune3.worklet.js`).

| music minus picture, ms (Firefox, 48 kHz, 2026-12-27) | before | now |
|---|---|---|
| played from the start | +111.5 | -0.2 |
| after 9 jumps | -1.1 to +197.2 | -0.6 to +2.3 |
| after a pause | +10.7 | +4.2 |
| after 20 s of playing | +20.6 | +2.4 |

Measured with `node tools/musictest.mjs` (headless, muted): the samples the player really puts out are recorded in the page, found again in an uninterrupted rendering of the module, and compared with the picture's time at every refresh; one run each. It fails on the old player (`WEB=DIR` serves another copy). The pictures at the 9 jump times are the same as before (`--pictures`). Not checked: the delay of the sound card and the screen, 44.1 kHz, Chrome, the sound by ear.

(On the version with the picture times below: start +0.7 ms, 9 jumps +0.4 to +2.5, after a pause +1.6, after 20 s +2.4, all checks passed.)

`tools/musictest.mjs` also prints new pictures per second (50.6 before, 51.1 now, from 130 s on). That figure is too low: reading the canvas back at every refresh costs time, and an ideal player shows 57 there because the effects repeat some pictures themselves.

The AudioContext is made with 48 kHz since 2026-12-27. The timetable holds libopenmpt's times at that rate; a tick is a whole number of samples, so on a computer whose sound runs at 44.1 kHz the module would play at another speed and be 0.08 s off by its end (rendered at both rates, not heard in a browser). At 48 kHz nothing changes; `tools/musictest.mjs --short` passes.

## Even pictures

Effects 2, 3, 8 and 10 run at 59.7 pictures a second. On a 60 Hz screen a player has to show one picture twice about every 3.5 s; small clock errors around that moment showed several twice and skipped as many. While playing, the next picture may now be drawn up to 0.3 pictures early (`pictureTimes` in `web/timetable.js`). Measured in muted headless Firefox with a cheap fingerprint of every picture drawn (2026-12-27, one run each; before: 3 s per effect at load 4-5, now: 10 s, effect 3 2.8 s, at load 2.4-2.9):

| effect | needless repeats before | now |
|---|---|---|
| 2 | 1 in 3 s | 1 in 10 s |
| 3 | 2 in 2.8 s | 0 in 2.8 s |
| 8 | 4 in 3 s | 0 in 10 s |
| 10 | 0 in 3 s | 0 in 10 s |

The other effects showed the picture due at every refresh, before the change too. `node tools/pacetest.mjs` repeats the comparison in node with random clock errors, and checks that a picture is the same whenever it is drawn within its time. That test found an error, now corrected: effects 5 and 10 drew every 64th picture black when it was drawn a second time (on screens faster than the effect, or after a jump back to it). Not checked in a browser: screens other than 60 Hz.

## Approximated or unresolved

- **Entry times** of all effects (`entries.js`) and the vsync phase are harness measurements, not derived. On real hardware they depend on CPU and disk.
- **Music clock** is libopenmpt's. The oracle check used the harness' own S3M model, which differs by 0.07 %.
- **One tick and one pass per vsync.** The port assumes it. The harness (Unicorn at 12 MIPS) needs 2 to 3 vsyncs per pass, so its per-pass state differs, mainly in fx4, 5, 7, 8, 9, 10 and 11. For fx0 and fx1 it is confirmed by a run at 200 MIPS with a finer clock model (`FINE=1`): one tick and one pass in every refresh. Whether a 1995 CPU met the condition per effect cannot be derived.
- **fx0 and fx1 draw one pass per refresh since 2026-12-26** (70.086 pictures/s; before, a recorded schedule of the 12 MIPS emulator, 12.7 and 14.2 passes/s). This is the original on a PC that finishes a pass within one refresh: each pass ends with a retrace wait and the timer ticks once per retrace. What it changes:
  - Movement goes per timer tick. The slow emulator run lost ticks (58.6 and 56.8 per second instead of 70.1), so the zoom and the swirl now run about 1.2 times faster than in the old player; that is the original's own speed.
  - The feedback keeps 7/8 of the old picture per pass, so the blur of fx1 is about five times shorter than in the old player.
  - **fx0's light rays, our choice:** the original's rays shrink to about half on a PC this fast. The player keeps them long: it holds 7 feedback buffers, gives them a pass in turn (one per refresh, so each one is the original's arithmetic on a PC that needs 7 refreshes per pass) and shows their mean. The zoom keeps its speed. The pictures of fx0 in the player are therefore **not** pictures of the original; `tools/nativecheck.mjs 0` checks the same code with one buffer. Lit pixels per picture in four parts of the effect (`tools/raysize.mjs`): old player 76598 / 70860 / 52709 / 87803, this one 69902 / 75292 / 51496 / 83111, one buffer 37096 / 69320 / 21127 / 55323.
  - The start times of both effects still depend on the CPU and disk (measured at 200 MIPS).
- **Harness limits:** IRQ0 is injected between 2000-instruction chunks, not per instruction. The CRTC line-compare split was added to the harness display and is not validated on an original frame.
- **Not modelled:** the grey palette flash after the exit.
- **Oracle dumps used instead of generators:** fx1's warp map, texture and LUT (its start buffer is computed: what fx0 leaves, `tools/export_fx1buf.mjs`); fx0's 64 KB LUT window and texture colour tables.

## dosbox-x comparison (21 Nov 2026)

Screenshots of the unmodified original (2 s steps) against the port, same window position, max channel diff 1 = 6 to 8 bit DAC rounding.

| Effect | Result |
|---|---|
| fx3, fx6, fx12 | pixel-exact over the full frame (fx12 confirms the mode 12h VRAM clear) |
| fx9 | unwritten rows 0-47 and 348-399 are palette[0] in both |
| fx0, 1, 2, 4, 5, 7, 8, 10, 11 | blank bands, borders and edges at the same places |
| fx1 | normal data in rows >= 332 and the x&2 planes: the old "lost writes" were a harness artifact |

Mode sets: the original does int 10h mode 13h (fx0, 2, 4-11) and 12h (fx12), never with AL bit 7, so VRAM is always cleared; fx1 and fx3 inherit the mode. The harness now reloads the BIOS default DAC at each mode set (`re/emu.py default_dac()`). An audit (`AUDIT=1`, `re/oracleA/audit.json`) shows every effect fx0-fx12 writes all 256 DAC entries after its mode set and displays no unwritten index, so the reload changes nothing for them (only the intro uses an unwritten index 0, black by default). The default table itself is not checked against dosbox-x.

Limits: only the stable middle sections were compared, and the 0.6-1.2 s video/music offset below is unexplained.

## Refresh rates (dosbox-x cross-check, 20 Nov 2026)

The timer is a PLL locked to the retrace, so an effect's tick rate is its own refresh rate, independent of the CPU.

- **449-line modes** (fx0, 1, 4-7, 9, 11): 70.086 Hz.
- **527-line modes** (fx2, 3, 8, 10, CRTC regs 6/7 = 0x0d/0x3e): 59.714 Hz. Fades are counted in ticks, so they stretch (the fx3 fade lasts 1.07 s, not 0.91 s).
- `web/fx/common.js vsync(fx)` applies this, and the harness takes the refresh from the live CRTC (`re/emu.py refresh_hz()`).
- Verified from the original's own writes over the whole demo: misc output 0x63 (449 lines) or 0xe3 (527 lines), 25.175 MHz, 8-dot clocking.
- **Unresolved:** in dosbox-x the video runs ahead of the port by 0.6 to 1.2 s in fx3 to fx11. It is the same for max cycles and 12 MIPS, and the rate fix does not change it.

## Display options

The "RGB pixels" button (key R) merges the R, G, B scanline triplets of fx0 and fx1 into true RGB pixels. For fx11 it also un-dithers the text and column layers, and for fx12 it applies a 3x3 [1 2 1] smoothing to remove the 16-colour dither. The default is the original interlaced look.

## End of the demo

- fx12 never ends in the original. It ends with `cmpw $0x3b,[0x3575]; jne`, but with the GUS player both bytes hold the order, so the word compared is 0x3b3b and never 0x3b. There is no key check either.
- The music loops to order 0 after order 62.
- The port keeps the final picture on screen and stops at the end of the S3M (250.4 s) instead of looping.

- **The top 40 lines of the final screen are black, no white pixels.** (An earlier revision of this port showed white fx11-text leftovers there and claimed it was faithful: wrong.) fx12 does set a BIOS mode: its first instructions put 0x12 in [0xe0] and call the extender's int 33h gate (int 10h ax=0012, flat 0x7aaef), which clears all four planes; plane 0 is therefore 0 outside the picture, exactly like planes 1-3 are 1 (colour 14 = black). The unmodified original in dosbox-x shows the same (top 120 screenshot rows all black at 224-250 s).

More detail (oracle runs, tick models, per-effect residuals, the old long status paragraphs verbatim): `re/NOTES.md`.
