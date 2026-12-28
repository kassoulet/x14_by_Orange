# X14 (Orange, 1995) - asm snippets worth reading

`X14.EXE` is a PKLITE-packed real-mode program that switches itself to 32-bit protected mode (the scroller credits "pmode thomas pytel" and "player oskari tammelin"). After that it is plain
386 code, written by hand as far as I can see: no x87 in the routines below, integer tables, byte registers used as halves of a pointer, and a lot of **self-modifying code**.

**Addresses** are *flat* addresses, the ones the program itself uses; linear address = flat + `0x10fc0`. (`re/NOTES.md` mixes both: its fx11 section and most of its fx8 section give linear addresses.)
**Listings** are the real bytes: the memory image taken when the unpacker has finished (`re/x14.mem.gz`), disassembled as 32-bit code and copied by a script, instruction by instruction:

```
gunzip -c re/x14.mem.gz | tail -c +$((0x10fc0 + 1)) > flat.bin
objdump -D -b binary -m i386 -M intel --start-address=0xd62c --stop-address=0xd70e flat.bin
```

(`re/image.dis` is a 16-bit listing of the first 88,810 bytes and useless for the 32-bit part.) Only the operand syntax is shortened (`DWORD PTR ds:0x753b` is written `[0x753b]`), `...` marks left out
instructions, and the groups of four `nop` after forward conditional jumps are dropped without a mark. (My reading of those: the assembler reserved the six bytes of a long jump and used two.) The comments, and every
"why", are my reading of the code; the effects themselves are checked against a run of the original, see [the effects write-up](WRITEUP-effects.md). I give no cycle counts: nothing was timed on a real 386 or 486.

---

## 1. A timer that locks itself to the screen (0x7466, 0x74b8)

Everything in the demo moves "per timer tick", and there is exactly one tick per screen refresh. The PC has no usable refresh interrupt on most cards, so the timer (PIT channel 0, one-shot mode) is made to follow it.
First the refresh is measured:

```
7479: xor al,al                         ; start the count at 0 (= 65536) at the beginning of a retrace
747b: out 0x40,al
747d: out 0x40,al
747f: in al,dx                          ; wait until this retrace is over ...
7480: test al,0x8
7482: jne 0x747f
7484: in al,dx                          ; ... and the next one begins
7485: test al,0x8
7487: je 0x7484
7489: in al,0x40                        ; read the counter
748b: mov ah,al
748d: in al,0x40
748f: xchg ah,al
7491: neg ax                            ; it counts down: negate = PIT counts per refresh
7494: sub ax,0xc0                       ; minus 192
7498: mov [0x750d],ax
```

Then every interrupt starts the next one-shot itself, and corrects the length on the way:

```
74c2: mov dx,0x3da
74c6: in al,dx                          ; bit 3 = in retrace
74c7: and eax,0x8
74ca: dec eax                           ; 0 -> -1      8 -> 7
74cb: neg eax                           ; -> +1        -> -7
74cd: add [0x750d],ax                   ; one count longer, or seven shorter
74d4: in al,dx                          ; wait for the retrace
74d5: test al,0x8
74d7: je 0x74d4
74d9: mov ax,[0x750d]                   ; and start the next one-shot from there
74df: out 0x40,al
74e1: mov al,ah
74e3: out 0x40,al
74e5: call dword [0x73df]               ; the effect's own tick routine
```

Why it is nice: the correction of this phase-locked loop is five instructions without a branch. The interrupt is aimed 192 counts (161 microseconds) before the retrace. If it comes before the retrace, the next interval is made one count longer; if it comes
too late, inside the retrace, seven counts shorter. So it settles just before the edge, waits only a short moment there, and the rest of the frame is free for drawing. The rate is whatever the monitor
runs at: 70.086 Hz in the 400-line modes, 59.714 Hz in the four effects that use a 527-line mode. Nothing in the demo assumes a number. The port uses these two rates (`web/fx/common.js`).

There are eleven copies of this handler in the image, one per timer set-up, each with its own counter.

## 2. The same interrupt in real mode, with its variable inside an instruction (0x73eb, 0x74f4)

DOS and BIOS calls run in real mode, and the timer can fire there too. Each handler has a real-mode twin (shown here as the 16-bit code it is):

```
74f6: mov dx,0x3da
74f9: in al,dx
74fa: and ax,0x8
74fd: dec ax
74fe: neg ax
7500: add cs:[0x0],ax                   ; the 0 is patched at start-up, see below
7505: in al,dx
7506: test al,0x8
7508: je 0x7505
750a: jmp 0x750c
750c: mov ax,0x4100                     ; the constant at 0x750d IS the counter
750f: out 0x40,al
7511: mov al,ah
7513: out 0x40,al
```

The protected-mode handler uses `[0x750d]` as its variable: that is the operand of the twin's own `mov ax,imm`. The two versions share one word, and the real-mode one can load it without needing a data segment. For its
`add` it needs the operand's offset in the segment it will be called with, which is known only at run time:

```
73ec: mov eax,0x74f4                    ; flat address of the twin
73f1: add eax,[0x18]                    ; + flat base = linear address L
73f7: shl eax,0xc                       ; high word = L >> 4 = segment
73fa: shr ax,0xc                        ; low word  = L & 15 = offset
73fe: mov edx,0x19                      ; 0x750d - 0x74f4
7403: add dx,ax
7406: mov [0x7503],dx                   ; patch the displacement of the add
740d: xchg gs:[0x20],eax                ; real-mode vector of int 8
```

`shl eax,12 / shr ax,12` turns a linear address into a ready segment:offset pair in one register. The twin does not call the effect's tick routine, so a tick that falls into a DOS call moves nothing; it only keeps the timer locked.

## 3. Texture, old picture and mixing table in three half-patched pointers (0xd66b, fx0)

The zoom of the opening. `ebx` = u, the texture row v is already in `ch`; both are 8.8 fixed point in 32-bit registers, so the 256x256 texture covers 0 to 0xffff.

```
d66b: push ebp
d66c: mov ebp,0x12345678                ; this constant is v, patched once per row (0xd65f)
d671: shr ebp,0x10
d674: cmp ebp,0x0                       ; high word not 0: above or below the texture
d677: jne 0xd6e5
d67d: mov ebp,ebx
d67f: shr ebp,0x10
d682: cmp ebp,0x0                       ; same for u: left or right of it
d685: jne 0xd6e5
d68b: pop ebp
d68c: mov cl,bh                         ; ecx = texture + (v << 8) + u
d68e: mov dh,[ecx]                      ; edx = MIX + (texel << 8)
d690: mov dl,[edi]                      ; + old value of this pixel
d692: mov al,[edx]
d694: mov [edi],al                      ; feedback buffer, red plane
d696: mov dh,[ecx+0x10000]
d69c: mov dl,[edi+0x4b00]               ; green
d6a2: mov al,[edx]
d6a4: mov [edi+0x4b00],al
d6aa: mov dh,[ecx+0x20000]
d6b0: mov dl,[edi+0x9600]               ; blue
d6b6: mov al,[edx]
d6b8: mov [edi+0x9600],al
d6be: add ebx,ebp                       ; u += du
d6c0: add edi,0x1
```

Texture and table start at multiples of 64 KB, so the low two bytes of `ecx` and `edx` are free for an index and are **written directly as `ch`, `cl`, `dh`, `dl`**: no shift, no add, no mask. One register is a pointer and
a two-dimensional index at the same time. The three colour planes reuse the texture address with a different displacement.

The clipping test needs one comparison per axis: as an unsigned number, the high word is non-zero both for coordinates past the end and for negative ones. (It is not perfect: the v test could be outside the loop.) Port: `pass()` in `web/fx/fx00.js`.

## 4. Building that mixing table: `ah` is the division (0xd5f3)

```
d603: mov ebx,0x0
d608: mov ecx,0x100
d60d: mov eax,[esi+0xd3ed]              ; A[new], 256 entries
d613: add eax,[ebx+0xd4ed]              ; B[old]
d619: shl eax,0x2
d61c: mov [edi],ah                      ; (A[new] + B[old]) * 4 / 256
d61e: add ebx,0x4
d621: inc edi
d622: dec ecx
d623: jne 0xd60d
```

The two source tables are ramps in fixed point (6 per step of the new value, 58 per step of the old one), so the table says `(6*new + 58*old) / 64` and the inner loop above mixes with weights that are not powers of two without
multiplying. Effect 1 has the same routine at `0x25791` with ramps that give `(8*new + 56*old) / 64`, effect 2 at `0x292fb` with `(16*noise + 240*old) / 256`. The rounding always goes down, which is why a trail dies out completely (from 63 to 0 in 25 pictures in effect 0, 21 in effect 1).
`mov [edi],ah` is a shift by eight for free.

The ramps of effect 0 have only 64 entries, but the loop reads 256 of each and so runs on into other data and into the program behind it, including the constant patched in snippet 3. Harmless: texels and pixels never
exceed 63, so those parts of the table are never used.

## 5. True colour on a 256-colour card: one scan line per primary (0xd77c)

```
d77c: mov al,[esi+0x4]                  ; pixels 0, 2, 4, 6 of a row of the red plane
d77f: mov ah,[esi+0x6]
d782: rol eax,0x10
d785: mov al,[esi]
d787: mov ah,[esi+0x2]
d78a: mov bl,[esi+0x4b04]               ; green
...
d7a5: mov dl,[esi+0x9604]               ; blue
...
d7c0: add ebx,0x40404040                ; colours 64-127: the green ramp
d7c6: add edx,0x80808080                ; colours 128-191: the blue ramp
d7cc: add esi,0x8
d7cf: mov [edi],eax                     ; scan line 3n     red
d7d1: mov [edi+0x50],ebx                ; scan line 3n+1   green
d7d4: mov [edi+0xa0],edx                ; scan line 3n+2   blue
d7da: add edi,0x4
```

Effects 0 and 1 compute in 18-bit colour (three planes of 6 bits), and the screen shows each source row as three thin lines: red, green, blue. In a 400-line mode the eye mixes them, at the price of a darker picture. The palette is just three ramps.
The ramp is chosen with **one add for four pixels**. The routine is called twice with different plane masks (3, then 12, `0xd72d` and `0xd760`): in the unchained mode every byte lands in two planes, so each stored dword is eight pixels on screen and the
picture is doubled in width by the hardware. The player's "RGB pixels" button (key R) shows what the three lines add up to.

## 6. A picture poured into the instructions (0x25933, fx1)

From music order 6 on, effect 1 lays a 160x16 strip over the last 16 rows. In that loop every register is taken, so the overlay goes into the code:

```
25933: mov al,[ebp+0x4]                 ; four overlay pixels, red plane
25936: mov ah,[ebp+0x6]
25939: rol eax,0x10
2593c: mov al,[ebp+0x0]
2593f: mov ah,[ebp+0x2]
25942: mov [0x259cc],eax                ; -> constant of the or at 0x259cb
...
259cb: or eax,0x12345678                ; patched above
259d0: or ebx,0x12345678                ; patched at 0x25962
259d6: or edx,0x12345678                ; patched at 0x25982
259dc: add ebx,0x40404040
259e2: add edx,0x80808080
259e8: add ebp,0x8
259eb: add esi,0x8
259ee: mov [edi],eax
```

Three instructions are rewritten for every four source pixels. It also confused the emulator used as a reference: Unicorn silently dropped screen writes
after these patches, and for a while the notes listed "lost" rows in this effect that a second emulator (dosbox-x) showed to be there. The placeholder `0x12345678` occurs 27 times in the image, always as an operand that is patched before use.

## 7. A moving warp in one 16-bit add (0x257e9, fx1)

```
257e9: mov cx,[esi]                     ; map: which texel this pixel shows, v:u in one word
257ec: movzx eax,ch                     ; its row v
257ef: add cx,[eax*2+0xfa24]            ; + displacement of that row (both axes)
257f7: mov dh,[ecx]                     ; mix as in snippet 3
257f9: mov dl,[edi]
257fb: mov al,[edx]
257fd: mov [edi],al
```

A stored map gives the swirl; 256 displacements, rebuilt for every picture from four sine waves (`0x25b3c`), make it move. Both coordinates sit in one word, so one add moves both, and the wrap at the edge of the 256x256 texture is simply the
carry that falls off. `mov cx,[esi]` replaces the low half of the texture pointer and leaves the base in the high half. The displacement is picked by the texel's own row, not by the screen position, which is what bends the arms of the swirl instead of shifting the picture.
Effects 7 and 9 are built on the same idea (`0x4d57c`, `0x57cc8`), there with `and eax,0xffff`.

## 8. Rotozoomer: both coordinates in one register (0x2928c, fx2)

```
2928c: mov ah,dh                        ; v = high byte of the low half
2928e: ror edx,0x10
29291: mov al,dh                        ; u = high byte of the high half
29293: ror edx,0x10
29296: mov cl,[eax]                     ; noise[v:u]
29298: mov ch,[edi]                     ; old pixel
2929a: mov bl,[ecx]                     ; MIX[old:noise]
2929c: add edx,esi                      ; step u and v together
...
292dd: mov [edi],ebx                    ; four pixels, over the ones just read
292df: add edi,0x4
292e2: cmp edi,0x12345678               ; end of row: patched
292e8: jne 0x2928c
292ea: add ebp,0x10
292ed: cmp edi,0x12345678               ; end of picture: patched
292f3: jne 0x2923c
```

`edx` holds u in its upper and v in its lower half, both 8.8 fixed point, and `esi` the two steps in the same format: one 32-bit add advances both. The carry from v leaks into the lowest bit of u, 1/256 of a texel, and nobody can see it
(the port keeps it). Rotating by 16 brings either high byte into `dh`. With `ebp` walking the table of rows, all registers are used up, so the loop has **no counter**: it compares `edi` with an end address written into the `cmp`.

The picture is its own feedback buffer: the new pixel is the noise mixed into the old one, 1 part in 16. That is what draws the hair-like streaks: they are the noise smeared along the motion. Port: `renderPass()` in `web/fx/fx02.js`.

## 9. Averaging four pixels with one add (0x5a8b3, fx10)

The red vortex uses the same loop (`0x5a878`) without the table and mixes afterwards:

```
5a8b3: rol eax,0x10                     ; four new texels
5a8b6: add edi,0x4
5a8b9: add eax,[edi]                    ; + the four old pixels
5a8bb: shr eax,1
5a8bd: and eax,0x7f7f7f7f               ; four averages
5a8c2: mov [edi],eax
```

At load the texture was halved to 7 bits per byte, so a sum of two never overflows into its neighbour; the shift moves one bit across each border and the mask removes it. Then the finished 128x120 picture is copied **back into the texture**
(`0x5abee`, at column 70, row 70). The next picture zooms into it again. The spiral is nothing but this loop: the code has no line that draws one.

## 10. A tunnel of straight texture lines (0x49243, 0x494d4, fx4)

Two rings of 100 points are rotated and projected, then row j of the picture is the straight texture line from point j of the first ring to point j of the second. The per-picture values are written into the loop before it starts:

```
491af: mov eax,[0x3030d]                ; centre of the ring
491b4: mov ebx,[0x30311]
491ba: mov [0x492e3],eax                ; -> add eax,imm at 0x492e2
491bf: mov [0x492e9],ebx                ; -> add ebx,imm at 0x492e7
...
492c2: xchg ebx,eax
492c3: cdq
492c4: shl eax,0xa
492c7: idiv ecx                         ; divide by depth
...
492d0: imul eax,eax,0x12345678          ; scale:    patched
492d6: imul ebx,ebx,0x12345678
492dc: sar eax,0xa
492df: sar ebx,0xa
492e2: add eax,0x12345678               ; centre x: patched
492e7: add ebx,0x12345678               ; centre y: patched
```

Seventeen of the 27 placeholders are in this routine and its second copy for the other ring. One of the copies has `0xbc614e` instead in three places, which is 12345678 in decimal: someone forgot an `h`.

The brightness of a row comes from its change in depth, and is again a patched constant:

```
4948a: cdq
4948b: xor eax,edx                      ; absolute value (one off for negative numbers)
4948d: shr eax,0x8
49490: movzx eax,byte [eax+0x478e3]
49497: imul eax,eax,0x1010101           ; the same shade in all four bytes
4949d: mov [0x49511],eax                ; -> constant at 0x4950f
...
494d4: mov al,dh                        ; eax = v:u
494d6: mov ah,bh
494d8: add edx,esi                      ; u += du
494da: mov cl,[eax+0x35351]
494e0: add ebx,ebp                      ; v += dv
...
4950f: add ecx,0x11112222               ; + shade, patched
49515: rol ecx,0x10
49518: mov [edi],ecx
```

The texture has 32 colours and the shades are multiples of 32, so the add picks a darker or lighter copy of the palette and can never carry from one pixel into the next. Four pixels are lit by one instruction.

## 11. Two moving pictures in one byte (0x4bce6, fx5)

```
4bce6: mov bl,[ebp+0x0]                 ; squared distance from a moving centre
4bce9: mov edx,[ebx*4+0x4ae65]          ; ring table 1: displacement in the picture
4bcf0: push ebx
4bcf1: mov al,[esi+edx*1]
4bcf4: mov bl,[edi]                     ; what is on the screen now
4bcf6: and bl,0xf                       ; low nibble = picture 1
4bcf9: add al,bl
4bcfb: add al,bl
4bcfd: add al,bl
4bcff: shr al,0x2                       ; (new + 3 * old) / 4
4bd02: pop ebx
4bd03: mov edx,[ebx*4+0x4b269]          ; ring table 2: displacement the other way
4bd0a: mov ah,[esi+edx*1]
4bd0d: mov bl,[edi]
4bd0f: shr bl,0x4                       ; high nibble = picture 2
4bd12: add ah,bl
4bd14: add ah,bl
4bd16: add ah,bl
4bd18: shr ah,0x2
4bd1b: shl ah,0x4
4bd1e: add al,ah                        ; both in one byte
4bd20: mov ah,al                        ; and two pixels wide
4bd22: mov [edi],ax
```

The marble effect shows the same 16-colour picture twice, displaced by two different ripples, and each copy leaves its own trail. There is no buffer: the previous picture is read back from video memory. The two layers are never blended either. They stay
separate as two nibbles, and the 256 palette entries are all 16x16 averages of the two layers' colours (`0x4be30`), so **the palette does the transparency**.

## 12. Four bit fields, one palette that adds them up (0x4d9c2, 0x4d5ca, fx7)

Each texel of the coloured ring is the sum of four independent wave patterns with four levels each:

```
4d9c2: and al,0xc0                      ; pattern 1: 2 bits
4d9c4: ror al,0x2                       ; -> bits 4-5
4d9c7: mov [0x4c5ed],al
...
4da66: and al,0xc0
4da68: or al,[0x4c5ed]                  ; pattern 4 in bits 6-7, plus the three others
4da6e: or al,[0x4c5ee]
4da74: or al,[0x4c5ef]
```

The palette start-up (`0x4d5ca`) runs four nested loops of 4 over a table of 16 colours, one group of four per pattern, and stores half the sum, limited to 63: 256 entries = every possible combination. So the `or` of two-bit fields is an addition of four colours, done by the video card.

The texture is a ring of 256 rows. Only **one new row per tick** is computed, and the zoom is an offset: the map gives a texel for each screen position, adding `ticks << 8` with a 16-bit wrap moves every pixel one row deeper.

## 13. Liquid from a height map: a pointer per height (0x50f00, fx8)

```
50f00: mov dl,[ebp+0x2]                 ; height of this pixel
50f03: mov ebx,[edx*4+0x4e6c6]          ; displacement for that height
50f0a: mov al,[esi+ebx*1+0x2]           ; texel, displaced
50f0e: add al,[edx+0x4e25a]             ; + shade for that height
50f14: mov dl,[ebp+0x3]
50f17: mov ebx,[edx*4+0x4e6c6]
50f1e: mov ah,[esi+ebx*1+0x3]
50f22: add ah,[edx+0x4e25a]
50f28: rol eax,0x10
```

The orange blob looks like an environment-mapped surface. There is no normal and no light: the height map is a sum of four sines, the height selects one of 256 displacements and one of 256 shades, and that is all. The displacements are complete memory
offsets (row and column in one number, rebuilt for each picture at `0x510e6`), so a displaced texel costs one indexed load. As in the tunnel the shade selects a 32-colour block of the palette.

The height map (`0x50f6c`) writes its four sine steps into the `add` instructions first. Its inner loop also uses `edx` as scratch, although the outer loop keeps the first sine's phase there: every row therefore continues from the last height of the
row above instead of from its own phase. It looks like an accident, and it is part of the look; the port does the same.

## 14. A twisted column and the text through it (0x69c54, 0x69d66, fx11)

The column is a square prism that has a different angle on every row. Its four corners are projected to x positions, and each face is one horizontal span:

```
69c4f: mov eax,[0x696b6]                ; left edge
69c54: cmp eax,[0x696ba]                ; right edge
69c5a: jge 0x69cc9                      ; the back faces run from right to left: skip
...
69c95: mov eax,0x40                     ; 64 texels ...
69c9a: cdq
69c9b: shl eax,0x10
69c9e: idiv ecx                         ; ... over the width
...
69ca8: mov edx,[0x5b349]                ; angle of the face
69cae: add edx,0x80
69cb4: and dl,0xf0                      ; upper bits of the angle = brightness
69cb7: mov eax,ebp
69cb9: shr eax,0x10
69cbc: mov al,[esi+eax*1]               ; texel, 16 colours
69cbf: or al,dl                         ; shade in the upper nibble
69cc1: mov [edi],al
```

One comparison removes the hidden faces, and at most two are left, so no sorting is needed. The lighting is the angle itself, moved into the upper nibble; the palette holds 16 brightnesses of 16 colours.

The text is not drawn over the column but **between** its pixels, in a checkerboard, and the checkerboard comes from the plane register instead of a test per pixel:

```
6a0a5: mov byte [0x5b343],0xa           ; column, even lines: planes 1 and 3
6a0ac: mov byte [0x5b344],0x5           ; column, odd lines:  planes 0 and 2
...
69d66: mov ah,[0x5b343]
69d6c: mov al,0x2
69d6e: mov dx,0x3c4
69d72: out dx,ax
...
69daf: mov [edi],eax                    ; eight pixels on this line ...
69db1: mov [edi+0x4],ebx
69db4: mov [edi+0xa0],eax               ; ... and on the next but one
69dba: mov [edi+0xa4],ebx
```

The text then goes into the remaining plane of each line (four passes, from `0x69e42`). Every pixel of the 320x400 screen is written once, and the eye mixes text and column.

## 15. A picture loader that needs no format (0x7abad, fx12)

```
7abad: mov eax,ebx
7abaf: shr eax,0x2
7abb2: imul edi,eax,0x50                ; row = block / 4
7abb5: add edi,0xa0c8f
7abbb: sub edi,[0x18]
7abc0: imul esi,ebx,0x50                ; block = 80 bytes of the file
7abc3: add esi,[0x7ac0c]
7abc9: add esi,0x3a                     ; skip header and palette
7abcc: mov cl,bl
7abce: and cl,0x3                       ; plane = block & 3
7abd1: mov ax,0x102
7abd5: shl ah,cl                        ; 0x3c4 value: register 2, mask 1 << plane
7abd7: mov dx,0x3c4
7abdb: out dx,ax
7abdd: mov ecx,0x50
7abe2: rep movs byte [edi],byte [esi]
7abe4: inc ebx
7abe5: cmp ebx,0x320                    ; 200 rows * 4 planes
7abeb: jb 0x7abad
```

The last picture is a 640x200 16-colour image stored as it lies in video memory. The CRTC doubles its lines. The start address, `0xa0c8f`, is 40 rows down plus 15 bytes: the position on the screen is one constant.

---

## Left in the program

Small things that are easy to miss, all from the code, none of them seen running by me:

* **Hold the space bar to see how much time is left.** After drawing, the effects do this:

```
295a1: in al,0x60
295a3: cmp al,0x39                      ; space bar held?
295a5: jne 0x295c4
295ab: mov al,0x0
295ad: mov dx,0x3c8
295b1: out dx,al
295b2: inc dx
295b4: mov al,0x20                      ; colour 0 = (32, 16, 48), a purple
295b6: out dx,al
295b7: mov al,0x10
295b9: out dx,al
295ba: mov al,0x30
295bc: out dx,al
```

  and after the retrace set colour 0 back to black. The border and every black pixel turn purple from the moment the work is done until the frame ends: the size of the purple part is the spare time. It is a programmer's meter that stayed in the finished
  demo, in 17 places. The port does not have it.
* **Escape skips an effect** (`in al,0x60 / cmp al,1`, 11 places). `INFOFILE` says "don't press esc.. sorry."
* **The demo cannot end.** The last effect waits with

```
7abed: cmp word [0x3575],0x3b
7abf4: jne 0x7abed
```

  which compares *two* bytes, but the music player stores the position in both of them:

```
3e93: inc byte [0x3575]
3e99: movzx eax,byte [0x3575]
3ea0: cmp al,[0xe7e]                    ; past the last order? back to 0
3ea6: jne 0x3eb3
3eac: xor eax,eax
3eae: mov [0x3575],al
3eb3: mov [0x3576],al                   ; the second byte
```

  At position 0x3b the word is `0x3b3b`, never `0x003b`. With a GUS the picture stays for good and the music starts again; only without sound, where the effects count the rows themselves and leave the second byte 0, does the demo return to DOS.
* **A missing `ret`.** The routine that converts the third logo's colours (`0xd86c`) runs on into the next one (`0xd8ad`), which converts the same picture again with the next colour table:

```
d8aa: dec ecx
d8ab: jne 0xd87d
d8ad: mov edi,[0xd193]                  ; the next routine
```

  The second result is what is shown, so the "wrong" table is the one the original shows, and the port uses it.
* **A pointer nobody follows.** The marble loop keeps a second position, `[0x4a42c]`, up to date for every pixel (`0x4bd27`). The image has three references to that address and all three only write it.
