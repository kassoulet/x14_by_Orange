# X14 (Orange, 1995) - effects, timing and what is exact

*X14* by **Orange** won the Juhla 2 demo competition in 1995. Code: Hoplite, music: Dune, graphics: Der Piipo (`INFOFILE`). It is one DOS program (`X14.EXE`), one data file and one S3M module, and it wants a 386 and, for sound, a Gravis UltraSound.
Its own scroller says it best: "no complex vectors, no magic environment map, no tricky gouraud". There is not one polygon drawn in the usual sense. Almost everything is a **table lookup** or a **picture fed back into itself**, on 12,800 to 19,200 pixels that the video card stretches to a full screen.

![Effect 12, the final picture](figures/screenshots/1.webp)

This page explains what each effect does and how the web port does it (`web/fx/fx00.js` to `fx12.js`, one file per effect, about 30 to 130 lines each). The original's instructions are in [the asm write-up](WRITEUP-asm.md).
The names of the effects are ours. The pictures on this page are pictures of the port.

## 0. What is exact and what is not

The reference is the original program running in an emulator (Unicorn, `re/fx_oracle.py`) whose video memory and palette are recorded at every picture. "Exact" means 0 differing pixels. Most checks give the port the emulator's own state for that picture (how many timer
ticks had passed), because the emulated PC was too slow for one picture per refresh; they prove the drawing code, not the timing.

| fx | name | pixels | palette and remarks |
|---|---|---|---|
| 0 | logos | exact, 486 of 486 (one feedback buffer) | exact, 1458 of 1458. **The player shows something else on purpose**, see 3.0 |
| 1 | swirl | exact, 549 of 549 at full speed | exact, 1647 of 1647; the last 9.4 s only checked in the slower run (469 passes) |
| 2 | rotozoom | exact, 402 passes | fixed palette; the grey flash after its end is not in the port |
| 3 | Orange logo | exact | 126 of 128 fade steps; the other 2 came late in the emulator |
| 4 | tunnel | **357 of 547 records**; of the rest, 136 differ only in the top 0-10 rows, 53 as a whole or by one tick, 1 unclassified | the cause is probably a tick inside a picture, not proven; the phase before the tunnel is not verified |
| 5 | marble | exact, 199 passes | off by one level in a few entries in 144 passes (a tick inside the emulator's palette loop); 4 passes unexplained |
| 6 | picture | exact | 127 of 128 fade steps, the other one late in the emulator |
| 7 | colour ring | exact, 373 passes | exact |
| 8 | blob | exact, 266 passes, given the emulator's tick phase in each pass | exact in an earlier run of 317 passes |
| 9 | terrain | exact, 314 passes | exact |
| 10 | red vortex | exact, 386 passes | fade differs in 109 passes (emulator's ticks per pass) |
| 11 | twisted column | exact, 1023 passes | exact |
| 12 | final picture | exact, 153600 of 153600 | exact |

The commands behind these numbers are in the README and in `re/NOTES.md`. The unmodified original was also compared with the port by screenshots from a second emulator, dosbox-x: effects 3, 6 and 12 are the same picture, and the blank bands and borders of the others are in the same places.

**Not derived from the code:**

* *When each effect starts.* It follows the music, but also the loading and preparing time of the PC. The port uses the times measured in the emulator (`web/fx/entries.js`). In dosbox-x the picture runs 0.6 to 1.2 s ahead of the port in effects 3 to 11; this is unexplained.
* *One picture per screen refresh.* The original draws as fast as it can, at most once per refresh. The port assumes a PC that always makes it. For effects 0 and 1 a run at 200 million instructions per second confirms one tick and one picture per refresh; what a real PC of 1995 managed is unknown.
* The sound was measured, never judged by ear; there was no test in Chrome and none on a 70 Hz screen.

## 1. Clock, music and screen

* **Ticks.** A timer interrupt locked to the screen refresh ([asm 1](WRITEUP-asm.md)) calls a small routine of the current effect once per refresh. It moves counters, mostly positions in a sine table. All motion is counted in these ticks, so the speed does not depend on the CPU (except where a picture feeds back, see below).
* **Two rates.** Effects 2, 3, 8 and 10 use a 527-line mode with 59.714 refreshes per second, the others 70.086. A 64-step fade lasts 1.07 s in one and 0.91 s in the other. The port does the same (`vsync()` in `web/fx/common.js`).
* **The music is the script.** The player writes its position (order and row) to memory, and effects compare it: "leave at order 9", "pulse the light when `row & 7` is 7". The port has the start time of every row in a table (`web/fx/timeline.js`), made with libopenmpt, which also plays the module in the browser. It is not the original's player.
  The player asks for 48 kHz sound, since the table is exact at that rate. After a jump the music is within about 3 ms of the picture (measured in Firefox, `tools/musictest.mjs`).
* **Coarse pixels.** Most effects compute 160x100 or 128x100 points. The video card repeats lines (up to five times), and in the unchained modes one byte written to two planes makes a pixel two wide. The port keeps the original's line count for each effect and shows everything 4:3.
* **Feedback.** Effects 0, 1, 2, 5 and 10 build each picture from the one before. There is no formula for "the picture at 1:07". For a jump the port keeps a copy of the state every 64 pictures and computes on from there; 60 random jumps each in effects 0 and 1 gave the same pictures as playing (`tools/seektest.mjs`).

## 2. Timeline

Times in seconds of music, from `web/timetable.js`.

| fx | from | to | what you see |
|---|---|---|---|
| 0 | 0.0 | 20.9 | "hoplite", "dune", "der piipo" rush away in rays of light |
| 1 | 20.9 | 54.2 | coloured swirl that burns out to red, yellow, white |
| 2 | 54.2 | 74.2 | brown, hair-like streaks turning and zooming |
| 3 | 74.2 | 78.1 | the Orange logo |
| 4 | 78.1 | 96.0 | tunnel of leaves with an "x14" strip (black until 80.6) |
| 5 | 96.0 | 107.4 | marble |
| 6 | 107.4 | 118.2 | a painted picture |
| 7 | 118.2 | 133.9 | a coloured ring grows from a dot |
| 8 | 133.9 | 147.2 | an orange, liquid surface |
| 9 | 147.2 | 160.6 | a brown landscape bends |
| 10 | 160.6 | 173.9 | red vortex |
| 11 | 173.9 | 217.2 | twisted column with text |
| 12 | 217.2 | end | the final picture |

## 3. The effects

### 3.0 Logos in a zoom (fx0)

**Idea.** A logo starts enormous and shrinks into the distance. Every new picture is mixed weakly into the last one, so bright pixels leave a trail, and because everything moves towards the centre the trails become rays.

**Data.** Three 256x256 pictures with 256 colours, one per name, turned into three planes of red, green and blue with 64 levels each.

**Steps.** For each of 160x120 pixels:

1. Find the texel: `u = centre + (x-80) * 3c/4`, `v = centre + (y-60) * c`. Outside the picture it is black.
2. `new = (6 * texel + 58 * old) / 64` in each colour, read from a prepared table ([asm 3 and 4](WRITEUP-asm.md)).
3. Show the three planes as a red, a green and a blue scan line below each other ([asm 5](WRITEUP-asm.md)).

The step `c` starts at 0, one texel filling the screen, and grows faster and faster: a counter goes up by one per tick, and `c` by a 32nd of it. At music orders 2 and 3 both restart with the next name.

**Port.** `fx00.js`: `pass()` is the loop, `display()` the three lines. The original's code with one buffer is exact. **But the player does not show that.** The length of the rays depends on how many pictures the PC draws per second. At one per refresh they shrink to about half of what a slower PC showed. We chose to
keep them long: the player holds seven feedback buffers, gives them a picture in turn, and shows their average. The zoom itself runs at the original's speed. So the pictures of effect 0 in the player are not pictures of the original.

### 3.1 Swirl (fx1)

**Idea.** The same feedback and the same red, green and blue lines, but the texel for each pixel comes from a stored map (a swirl) instead of a zoom, and the map is shaken by sines.

**Steps.** For every picture, 256 displacements are computed from four sine waves. Each pixel looks up its map entry (row and column of a texel in one 16-bit number), adds the displacement that belongs to that row, and reads the texel
([asm 7](WRITEUP-asm.md)). The mix is 7/8 old, 1/8 new.

**The burn-out.** From order 7, row 54 (46.3 s) the texture itself is overwritten with full brightness, a little more per tick: 512 bytes of the red plane, 224 of green, 192 of blue. Red is full first, so the swirl turns red, then yellow, then white from the inside out as the map
reaches the overwritten parts. From order 8, row 32 (50.6 s) the palette fades to black. The fill of the green and blue planes has a small flaw: it stops only when its position is exactly 65536, which steps of 224 and 192 never hit, so it runs on into the next plane. The port does too.

**Port.** `fx01.js`. The map, the texture and the mixing table are copies of the original's memory, not computed by the port.

### 3.2 Brown rotozoom (fx2)

**Idea.** Not a picture that rotates, but *noise* that rotates, mixed at only 1/16 into the last picture. One noise picture would be a grey fog; dozens of them, each slightly turned, draw the streaks.

**Steps.** Noise is made once: 32x32 blocks with random brightness, blurred twice. Then, for each picture, four corners of a rectangle are scaled and rotated, **each with its own angle and scale** (sums of sines), so it is not a rectangle any more. The left and
right edges are cut into 100 steps, and each row is a straight line through the noise ([asm 8](WRITEUP-asm.md)). The result is `(240 * old + 16 * noise) / 256`.

**Accents.** At order 13 (67.2 s) the picture is wiped to one bright colour and the whole screen jumps up and down: the start address of the display follows a sine whose size dies down by one per tick. At order 14, row 60 (73.7 s) it is wiped again and freezes.

**Port.** `fx02.js`; the noise and its random generator are computed as in the original and are equal byte for byte, and so is the mixing table.

### 3.3 The Orange logo (fx3) and 3.6 the painted picture (fx6)

Two 320x200 pictures in PCX format, unpacked and shown with a changed palette per refresh. The logo comes out of white (64 steps), stays, and fades to black when order 16 begins. The painting comes out of black and goes at order 28. The logo is shown in the 240-line mode that effect 2 left behind, 20 lines down.

![Effect 6, the painted picture](figures/screenshots/2.webp)

**Port.** `fx03.js` and `fx06.js`: the picture is constant, the palette a function of the time.

### 3.4 Tunnel of leaves (fx4)

**Idea.** A tunnel wall is a set of straight lines from the near end to the far end. If the texture runs along these lines, no polygon is needed: compute both ends and draw 100 lines.

**Steps.** A ring of 100 points in front and one behind are rotated by two angles and projected. Row j of a 128x100 picture then takes 128 samples of the leaf texture on the straight line between point j of the first and point j of the second ring. The texture coordinates are the projected points themselves, which gives the odd folded perspective. The
brightness of a row depends on the difference in depth of its two ends ([asm 10](WRITEUP-asm.md)). The picture is written to every second screen row, over a still with the "x14" strip at the right.

At the end (order 21, 93.9 s) the display's start address moves with growing speed, so the tunnel slides away, and the light goes down.

**Port.** `fx04.js`, `ring()` and `image()`. This is the least certain effect: see the table above.

### 3.5 Marble (fx5)

**Idea.** One 16-colour picture, seen twice through two different ripples, the two views laid over each other.

**Steps.** For each of 160x100 pixels, the squared distance to a moving centre selects an entry in two tables of displacements (sines, rebuilt for each picture). Each table gives one displaced pixel of the picture. Each is mixed with its own previous value, 1/4 new and 3/4 old. The first goes into the low four bits of the screen byte, the second into the high four.
The palette has an entry for each of the 256 pairs: the average of the two colours. So the video card does the overlay ([asm 11](WRITEUP-asm.md)).

**Port.** `fx05.js`, `pass()`. The first picture starts from an empty screen, as in the emulator.

### 3.7 Coloured ring (fx7)

**Idea.** A tunnel as a lookup: a table says for every screen position which texel is there, once and for all. Only the texture changes.

**Steps.** The texture is 256 texels around and 256 deep. Each tick computes **one new row** of it and adds one to the depth offset, so everything moves outwards by one row, and the ring grows out of a dot because the texture starts black. A row is the sum of four sine patterns with four levels each; the palette contains all 256 possible sums
([asm 12](WRITEUP-asm.md)). After order 31, row 54 (130.0 s) the new rows are black and the ring empties from the centre.

**Port.** `fx07.js`. A row lives for 256 ticks, so a jump only needs the last 256 rows.

### 3.8 Orange blob (fx8)

**Idea.** It looks like light on a liquid. It is a height map, and the height directly says how far to shift the texture and how bright to make it.

**Steps.** A 128x100 height map is the sum of four sines with moving phases. For each of the 256 heights there is one displacement (rebuilt for each picture) and one shade. Each pixel is `texture[position + displacement[height]] + shade[height]` ([asm 13](WRITEUP-asm.md)). The palette is 32 colours in 8 brightnesses.
At the start the texture is uncovered from the top, one of its 256 rows per tick, which is why the liquid seems to flow in. From order 36 (143.9 s) the palette fades.

**Port.** `fx08.js`. The picture depends only on the number of ticks, so jumps are free. One detail had to be found by trial: the displacement table sees the tick after the one the height map saw.

### 3.9 Terrain (fx9)

A stored map gives a texel for each of 160x100 positions, as in effects 1 and 7. The map entry's row selects one of 256 displacements, whole rows of the texture, made from two sine waves; a slow sum of three sines moves everything sideways. Since the displacement depends on the texture row, the landscape stretches and folds along its own lines.
The picture is 100 rows high in a 133-row screen, and the rows above and below are colour 0, a dark red. Fade in at the start, fade out from order 40, row 16 (158.0 s).

**Port.** `fx09.js`, `tableT()` and `blit()`; a function of the tick count, no feedback.

### 3.10 Red vortex (fx10)

![Effect 10, the red vortex](figures/screenshots/4.webp)

**Idea.** The loop of effect 2, with one more twist: the finished picture is **copied into the texture**, and the next picture is made from that texture.

**Steps.** Four corners, each rotated by its own angle, mark a warped square in a 256x256 texture. It is read as 128x120 pixels and averaged half and half with the last picture ([asm 9](WRITEUP-asm.md)). The result is shown between two strips of a still, and copied to the middle of the texture at (70, 70). The square is larger than that copy, so each picture contains the
previous one, smaller and turned. The spiral is this recursion.

**Port.** `fx10.js`, `quad()` and `pass()`.

### 3.11 Twisted column and text (fx11)

![Effect 11, the twisted column with text](figures/screenshots/3.webp)

**Column.** A square prism with 100 rows. Every row has its own angle and its own width, each the sum of three sines. The four corners give four faces; those whose right edge is left of their left edge are at the back and are skipped. Each visible face is a line of 64 texels stretched to its width. The brightness is the angle of the face ([asm 14](WRITEUP-asm.md)).
The column grows downwards from one row to 100 (the player starts when it has 87); near the end (order 57, 213.8 s) its texture is blanked from the top, row by row.

**Text.** A bitmap font, 28 rows high, 9 lines per page. The `@` signs in the text are pauses: each time `row & 7` is 7, the text up to the next `@` appears and the palette flashes to twice its brightness. So the words arrive on the beat.

**Mix.** Text and column share the screen like a chessboard, one pixel each. The "RGB pixels" button shows them blended instead.

**Port.** `fx11.js`, `column()`, `textStep()` and `compose()`. The state at the first picture (86 ticks into the effect) is measured, not derived.

### 3.12 The final picture (fx12)

A 640x200 picture in 16 colours. The black around it is one of the 16 colours too: three of the four bit planes are filled with ones, which is colour 14, and that colour is black.

The original never leaves it. It waits for order 59, but reads two bytes where the position is stored twice, so the comparison is never true ([asm, last section](WRITEUP-asm.md)), and the music starts again from the beginning. The port keeps the picture and stops with the module at 250.4 s.

## 4. Our choices in the player

* Effect 0's long rays (seven buffers), see 3.0.
* One picture per refresh everywhere, for the reasons in section 0.
* While playing, a picture may be shown up to 0.3 pictures early, so that the 59.7 Hz effects do not stutter on a 60 Hz screen (`pictureTimes` in `web/timetable.js`).
* "RGB pixels" (key R) is an extra: true colour instead of coloured lines in effects 0 and 1, blending instead of the chessboard in 11, a soft filter over the 16-colour dither in 12. The default is the original look.
