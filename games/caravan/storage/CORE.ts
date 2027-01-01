/*
 * CARAVAN core (Pip-Boy 3000 Mk V). USER/caravan.js runs this file in its own scope, so the names below are shared with the scenes
 * (MENU, GAME, RES, TUT, VOL, APPLY). It owns the colour screen, the wheel handlers, the scene loader and the saved settings.
 * Everything else is a scene that is read from the card only while it is on screen.
 *
 * The picture is G, the app's 400 x 300 buffer, with 4 shades:  0 background, 1 dim text colour, 2 text and cards, 3 frames, lines, bars and the highlight.
 * CNAT.BIN writes those 4 shades to the LCD as true colours. Without it the Pip-Boy's own screen shows
 * the same picture in the Pip-Boy's one theme colour and the game plays exactly the same.
 * "Fallout color modes" (main menu): New Vegas = orange text and cards, green for the rest; Fallout 3 = the other way round.
 */
// the launcher's names (APP.JS runs this file in its scope)
declare const D: string;
declare let RM: (() => void) | 0;
declare let K1: ((d: number) => void) | 0;
declare let K2: ((d: number) => void) | 0;
declare let NAT: number;
declare let RF: (() => void) | 0;
declare const G: Graphics & CaravanFontMethods;
declare const GA: number;
declare function quit(): void;
// shared state
let S: CaravanScene | 0 = 0, // the scene on screen: { k(direction, wheel), rm() }
  LT = 0, // the scene-load timer
  FN: CaravanNative | 0 = 0, // the native screen function, or 0
  NP: Int32Array = 0 as never, // its parameter block
  NW = '', // why the colour is off ('' when it is on)
  NV = 1, // the colour mode: 1 New Vegas (orange text and cards), 0 Fallout 3 (green text and cards)
  GONE = 0, // 1 after stop()
  KID = 1, // the wheel that was turned last (1 left, 2 top) ...
  KD = 1, // ... and its direction as the Mk V reports it (for the click sound)
  ante = 50, // the bet
  funds = 500, // your bottle caps
  oppFunds = 500, // the opponent's
  opp = '', // the opponent's name
  lastWin = 0; // 1 when the last match was won (for the menu)
// suit and star pictures: S spade, H heart, D diamond, C club, K star; small 11x11 (GS) and large 21x21 (GL)
const GS: string[] = [
    '\x0b\x0b\x81\x00\x04\x01\xc0\x7c\x1f\xc7\xfd\xff\xff\xff\xff\x7f\xc1\xc0\x7c\x00',
    '\x0b\x0b\x81\x00\x7b\xdf\xff\xff\xff\xff\xfe\xff\x8f\xe0\xf8\x1f\x01\xc0\x10\x00',
    '\x0b\x0b\x81\x00\x04\x01\xc0\x7c\x1f\xc7\xfd\xff\xdf\xf1\xfc\x1f\x01\xc0\x10\x00',
    '\x0b\x0b\x81\x00\x0e\x03\xe0\x7c\x0f\x87\xfd\xff\xff\xff\xff\x7f\xc1\xc0\x38\x00',
    '\x0b\x0b\x81\x00\x00\x00\x80\x10\x07\x0f\xfe\x7f\x07\xc0\xf8\x1f\x06\x30\x82\x00',
  ],
  GL: string[] = [
    '\x15\x15\x81\x00\x00\x20\x00\x03\x80\x00\x3e\x00\x03\xf8\x00\x3f\xe0\x03\xff\x80\x3f\xfe\x03\xff\xf8\x3f\xff\xe3\xff\xff\xbf\xff\xff\xff\xff\xff\xff\xff\xff\xff\xfd\xff\xff\xcf\xff\xfe\x1f\xff\xc0\x07\xc0\x00\x7f\x00\x03\xf8\x00\x3f\xe0\x00',
    '\x15\x15\x81\x00\x1f\x07\xc1\xfe\xff\x1f\xff\xfd\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xfb\xff\xff\x8f\xff\xf8\x3f\xff\x80\xff\xf8\x03\xff\x80\x1f\xfc\x00\x7f\xc0\x01\xfc\x00\x07\xc0\x00\x1c\x00\x00\xe0\x00\x02\x00\x00',
    '\x15\x15\x81\x00\x00\x20\x00\x03\x80\x00\x3e\x00\x03\xf8\x00\x3f\xe0\x03\xff\x80\x3f\xfe\x03\xff\xf8\x3f\xff\xe3\xff\xff\xbf\xff\xfe\xff\xff\xe3\xff\xfe\x0f\xff\xe0\x3f\xfe\x00\xff\xe0\x03\xfe\x00\x0f\xe0\x00\x3e\x00\x00\xe0\x00\x02\x00\x00',
    '\x15\x15\x81\x00\x00\xf8\x00\x0f\xe0\x00\xff\x80\x07\xfc\x00\x7f\xf0\x03\xff\x80\x0f\xf8\x01\xff\xf0\x3f\xff\xe3\xff\xff\xbf\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xef\xff\xfe\x3f\xff\xe0\x67\xcc\x00\x3e\x00\x01\xf0\x00\x1f\xc0\x00',
    '\x15\x15\x81\x00\x00\x00\x00\x01\x00\x00\x08\x00\x00\xe0\x00\x07\x00\x00\x7c\x00\x03\xe0\x00\x3f\x80\x7f\xff\xf1\xff\xff\x07\xff\xf0\x1f\xff\x00\x7f\xf0\x01\xff\x00\x0f\xf8\x00\xff\xe0\x07\xff\x00\x3c\x78\x01\xc1\xc0\x18\x03\x00\x80\x08\x00',
  ];
const RT = [
    '',
    'A',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'J',
    'Q',
    'K',
    'JK',
  ],
  NAMES =
    'Cliff Briscoe|Dale Barton|Amb. Dennis Crocker|Isaac|Private Jake Erwin|Johnson Nash|Jules|Keith|Lacey|Little Buster|Quartermaster Mayes|No-bark Noonan|Ringo|Jed Masterson'.split(
      '|',
    );

// ---------------------------------------------------------------- drawing
// text: f is the Monofonto size (16, 18 or 23), c the shade (2 text colour on black, 0 black on a fill), a the alignment (-1 left, 0 centre, 1 right);
// y is the middle of the line, b the shade behind the text (0 black, 2 on a text-colour fill, 3 on a frame-colour fill).
// The fonts are smooth: the soft edge of every letter is blended between c and b.
// The font drawing blends with the background colour of the graphics and not with what is already on the screen, so it is set here
// (and back to black afterwards, because clear() fills with it).
// Black on a frame-colour fill would get an edge in the text colour (the blend runs through shades 2 and 1), so that text is made crisp afterwards: sharp()
function tx(
  s: string | number,
  x: number,
  y: number,
  f: number,
  c: number,
  a: number,
  b?: number,
): void {
  s = '' + s;
  if (!s) return;
  G['setFontMonofonto' + f]()
    .setColor(c)
    .setBgColor(b || 0)
    .setFontAlign(a, 0)
    .drawString(s, x, y);
  G.setBgColor(0);
  if (b === 3) {
    const w = s.length * (f === 16 ? 8 : 12),
      r = f === 16 ? 10 : 14,
      l = a < 0 ? x : a ? x - w : x - (w >> 1);
    sharp(l, y - r, l + w, y + r);
  }
}
// makes the soft edge of black text on a frame-colour fill crisp: in the rectangle shades 0 and 1 become black, 2 and 3 the frame colour (the screen routine does it)
function sharp(x1: number, y1: number, x2: number, y2: number): void {
  if (FN && !GONE) {
    const a = E.getAddressOf(NP, true);
    if (a) {
      NP[0] = GA;
      NP[11] = x1;
      NP[12] = y1;
      NP[13] = x2;
      NP[14] = y2;
      NP[15] = 0xf0;
      FN(2, a, 0);
    }
  }
}
// a 2 pixel frame
function bx(x1: number, y1: number, x2: number, y2: number, c: number): void {
  G.setColor(c)
    .drawRect(x1, y1, x2, y2)
    .drawRect(x1 + 1, y1 + 1, x2 - 1, y2 - 1);
}
// a filled box
function fb(x1: number, y1: number, x2: number, y2: number, c: number): void {
  G.setColor(c).fillRect(x1, y1, x2, y2);
}
// the mark of the selected row: dim lines on every second row inside an outline (no solid fill, so the text keeps its normal colour); e is a spare variable
function hx(x1: number, y1: number, x2: number, y2: number, e?: number): void {
  for (e = y1; ++e < y2; e++) fb(x1, e, x2, e, 1);
  G.setColor(3).drawRect(x1, y1, x2, y2);
}
// a 2 pixel line across (the same on the even and the odd rows of the LCD)
function rl(x1: number, x2: number, y: number, c: number): void {
  fb(x1, y, x2, y + 1, c);
}
// a screen title: Caravan's name on the left, a note on the right, a rule under it. The Mk V's bezel is rounded: the top corners cut off the first 24 pixels at this height
function hd(title: string, note?: string): void {
  G.clear();
  tx(title, 26, 26, 23, 2, -1);
  if (note) tx(note, 374, 26, 16, 2, 1);
  rl(16, 383, 44, 3);
}

// a menu row: text on black; the row on the cursor gets the box of dim lines and an arrow in the text colour
// y is the middle of the row, x the start of the text (default 40), r the right end of the bar (default 380), l its left end (default 20)
function mr(
  t: string,
  y: number,
  sel: number | boolean,
  x?: number,
  r?: number,
  l?: number,
): void {
  r = r || 380;
  l = l === undefined ? 20 : l;
  if (sel) {
    hx(l, y - 13, r, y + 12);
    for (let i = 0; i < 6; i++)
      fb(l + 8 + i, y - 6 + i, l + 8 + i, y + 5 - i, 2);
  }
  tx(t, x || l + 20, y, 16, 2, -1);
}

// a card of the hand, 62 x 66, with an edge in the text colour; inv: the card on the cursor (a solid face, black text and picture)
function card(c: number, x: number, y: number, inv: number | boolean): void {
  const r = c & 15,
    f = inv ? 0 : 2,
    b = inv ? 3 : 0;
  fb(x, y, x + 61, y + 65, b);
  if (r === 14) {
    tx('JOKER', x + 31, y + 13, 16, f, 0, b);
  } else {
    tx(RT[r], x + 8, y + 14, 23, f, -1, b);
    tx(RT[r], x + 55, y + 56, 16, f, 1, b);
  }
  bx(x, y, x + 61, y + 65, 2); // the edge goes on last: the crisp-edge step above would turn an edge of the text colour into the frame colour
  G.setColor(f).drawImage(r === 14 ? GL[4] : GL[(c >> 4) & 3], x + 14, y + 31);
}
// sends the picture to the screen: through CNAT.BIN in true colour, or the Pip-Boy's own way
function fl(): void {
  if (FN && !GONE) {
    const a = E.getAddressOf(NP, true);
    if (a) {
      NP[0] = GA;
      NP[7] = a + 64;
      FN(1, a, 0);
      return;
    }
  }
  G.flip();
}
function pick(not?: string): string {
  let i = (Date.now() >>> 0) % NAMES.length;
  if (NAMES[i] === not) i = (i + 1) % NAMES.length;
  return NAMES[i];
}
opp = pick();

// the sound of a wheel turn (ok 0) or of a press (ok 1); ov mixes it into the music. KID / KD: the wheel that was turned last and its direction (set by k1 and k2)
function ps(ok?: number, ov?: number): void {
  try {
    if (ok || ov) {
      const s = Pip.audioBuiltin(
        ok ? 'OK' : KID === 2 ? (KD > 0 ? 'PREV' : 'NEXT') : 'CLICK',
      );
      if (ov) Pip.audioStartVar(s, { overlap: true });
      else Pip.audioStartVar(s);
    } else if (KID === 2) Pip.knob2Click(KD);
    else Pip.knob1Click(KD);
  } catch (e) {}
}

// ---------------------------------------------------------------- settings (VOLUME_SOUND.CFG, 11 characters; COLOR.CFG, 1 character)
// 0 card on, 1 card level, 2 discard on, 3 discard level, 4 caps on, 5 caps level, 6 music on, 7 music level,
// 8 music level written into the WAV, 9 win sound on, 10 win sound level
function cfgGet(): number[] {
  const a = [1, 15, 1, 15, 1, 15, 1, 15, 15, 1, 15];
  let s = '',
    v: number;
  try {
    s = fs.readFileSync(D + 'VOLUME_SOUND.CFG') || '';
  } catch (e) {}
  for (let i = 0; i < 11 && i < s.length; i++) {
    v = parseInt(s[i], 16);
    if (v === v)
      a[i] =
        i === 0 || i === 2 || i === 4 || i === 6 || i === 9 ? (v ? 1 : 0) : v;
  }
  if (a[8] < 1) a[8] = 15;
  return a;
}
function cfgSet(a: number[]): void {
  let s = '';
  for (let i = 0; i < 11; i++) s += '0123456789ABCDEF'[a[i] & 15];
  try {
    fs.writeFileSync(D + 'VOLUME_SOUND.CFG', s);
  } catch (e) {}
}
// the colour mode: the Mk V has no Fallout mode setting of its own, so the game keeps it ("Fallout color modes" in the main menu)
function cmGet(): number {
  let s = '';
  try {
    s = String(fs.readFileSync(D + 'COLOR.CFG') || '');
  } catch (e) {}
  return s[0] === '0' ? 0 : 1;
}
function cmToggle(): void {
  NV = NV ? 0 : 1;
  try {
    fs.writeFileSync(D + 'COLOR.CFG', NV ? '1' : '0');
  } catch (e) {}
  if (NP) cols();
}

// ---------------------------------------------------------------- the colour screen
// copies a file of the card into the flash Storage when it is not there yet (or is not the same) and returns the flash copy
function stor(name: string, file: string, size: number): string {
  const st = require('Storage'),
    f = E.openFile(D + file, 'r');
  try {
    let ok: number | boolean | string | undefined = 0,
      r: number,
      t: string | undefined;
    for (let i = 0; i < 2 && !ok; i++) {
      t = st.read(name);
      ok = t && t.length === size;
      f.seek(0);
      for (r = 0; ok && r < size; r += 240)
        if (st.read(name, r, 240) !== f.read(240)) ok = 0;
      if (!ok) {
        if (i) throw 'the write to Storage failed';
        // no compacting here: that moves the files of other apps. The colour routine then runs from memory (see natInit)
        if (st.getFree() <= size + 256)
          throw 'no room in Storage: ' + st.getFree() + ' bytes free';
        f.seek(0);
        ok = 1;
        for (r = 0; ok && r < size; r += 240)
          ok = st.write(name, f.read(240) as string, r, size);
        if (!ok) {
          st.erase(name);
          throw 'the write to Storage failed';
        }
      }
    }
  } finally {
    f.close();
  }
  return st.read(name) as string;
}
// the colour table: 4 shades, each for the even rows and (a little darker, like the Pip-Boy's own screen) the odd rows
// 0 the dark background, 1 the dim colour of the text (the soft edge of the letters and quiet fills), 2 text and cards, 3 frames, lines, bars and the highlight.
// The colour mode decides who gets which colour: New Vegas: the text and cards are orange and the rest of the screen is green,
// Fallout 3: the text and cards are green and the rest of the screen is orange.
// The green is the Pip-Boy's own: the brightest shade of its green theme (#2EE637, the firmware's palette maths) a little dimmer (x 0.85)
function cols(): void {
  const z = NV
    ? [0x020c05, 0x7f4b0c, 0xff9410, 0x27c42f]
    : [0x020c05, 0x146218, 0x27c42f, 0xff9410];
  try {
    const t = String(fs.readFileSync(D + 'CUI.TXT'))
      .split(/\s+/)
      .map(function (e) {
        return e.replace('#', '');
      })
      .filter(function (e) {
        return e.length === 6 && /^[0-9a-fA-F]+$/.test(e);
      });
    if (t.length > 3) for (let i = 0; i < 4; i++) z[i] = parseInt(t[i], 16);
  } catch (e) {}
  for (let i = 16; i < 24; i++) NP[i] = 0;
  for (let e = 0; e < 2; e++) {
    for (let r = 0; r < 4; r++) {
      const o = 4 * e + r,
        n = z[r],
        f = e ? 25 : 32;
      NP[16 + (o >> 1)] |=
        ((((((n >> 16) & 255) * f) >> 8) << 11) |
          (((((n >> 8) & 255) * f) >> 7) << 5) |
          (((n & 255) * f) >> 8)) <<
        (16 * (o & 1));
    }
  }
}
// starts it; returns '' or the reason why the colour is off
function natInit(): string {
  let why = '',
    tr: string | undefined,
    sz = 0;
  try {
    try {
      tr = fs.readFileSync(D + 'CNAT.TRY');
    } catch (e) {}
    try {
      sz = (fs.statSync(D + 'CNAT.BIN') as { size: number }).size;
    } catch (e) {}
    if (tr) return 'CNAT.TRY found (delete it)';
    if (sz < 100) return 'no CNAT.BIN';
    if (G.getBPP() !== 2 || G.getWidth() !== 400 || G.getHeight() !== 300)
      return 'the screen is not 400x300 at 2 bits';
    G.setPixel(0, 0, 1);
    const lsb = new Uint8Array(G.buffer)[0] === 1 ? 1 : 0;
    G.setPixel(0, 0, 0);
    NP = new Int32Array(20);
    NP.set([GA, 400, 300, 40, 11, 100, 2, 0, 300, lsb, 3]);
    cols();
    let fn: CaravanNative = 0 as never,
      how = '';
    try {
      const c = stor('carnat', 'CNAT.BIN', sz),
        ad = E.getAddressOf(c, true);
      if (!ad || ad & 3) throw 'no address';
      fn = E.nativeCall(ad + 1, 'int(int,int,int)');
      how = 'flash';
    } catch (e) {
      how = 'memory (' + e + ')';
      fn = E.nativeCall(1, 'int(int,int,int)', fs.readFileSync(D + 'CNAT.BIN'));
    }
    const pa = E.getAddressOf(NP, true);
    if (fn(0, pa, 0) !== 0x5a4e4154) throw 'CNAT.BIN did not answer';
    fs.writeFileSync(D + 'CNAT.TRY', '1');
    NP[0] = GA;
    NP[7] = pa + 64;
    G.clear();
    if (fn(1, pa, 0) < 0) throw 'wrong CNAT.BIN';
    fs.unlink(D + 'CNAT.TRY');
    FN = fn;
    NAT = 1;
    why = '';
  } catch (e) {
    why = String(e);
    FN = 0;
    try {
      fs.unlink(D + 'CNAT.TRY');
    } catch (x) {}
  }
  return why;
}

// ---------------------------------------------------------------- wheels (the launcher passes them on: K1, K2)
// the left wheel: the Mk V counts up as positive, the scenes count down as positive
function k1(d: number): void {
  KID = 1;
  KD = d;
  if (S && S.k) S.k(d ? (d > 0 ? -1 : 1) : 0, 1);
}
// the top wheel: positive is right / next
function k2(d: number): void {
  if (d) {
    KID = 2;
    KD = d;
    if (S && S.k) S.k(d > 0 ? 1 : -1, 2);
  }
}

// ---------------------------------------------------------------- scenes
// ld('MENU.JS', argument): the old scene is removed and collected, then the new one is read from the card and started
// loads a scene: the old one is removed first, then the new one's file is read and built in run(), which is a top-level function
// so that what the new scene remembers is only the names of CORE.JS (the old scene and the file text are not kept alive)
function ld(file: string, arg?: CaravanSceneArg): void {
  if (LT) clearTimeout(LT);
  const o = S;
  S = 0;
  LT = setTimeout(function () {
    try {
      o && o.rm && o.rm();
    } catch (e) {}
    process.memory(true);
    LT = setTimeout(go, 8, file, arg);
  }, 1);
}
function go(file: string, arg?: CaravanSceneArg): void {
  LT = 0;
  if (GONE) return;
  try {
    // when memory runs out the interpreter just stops (nothing can be caught), so a match is not started without room for it
    const f = process.memory(true).free;
    if (file === 'GAME.JS' && f < 2100) return low(f);
    S = run(file, arg);
  } catch (e) {
    bad(file, e);
  }
}
function low(f: number): void {
  S = {
    k: function (d) {
      if (!d) ld('MENU.JS');
    },
    rm: function (): void {
      // nothing to take down
    },
  };
  G.clear();
  hd('CARAVAN', 'MEMORY');
  tx('Not enough memory for a match.', 200, 80, 16, 2, 0);
  tx(f + ' blocks free, 2100 needed.', 200, 108, 16, 2, 0);
  tx('Restart the Pip-Boy, then open', 200, 150, 16, 2, 0);
  tx('Caravan again.', 200, 172, 16, 2, 0);
  mr('< Back', 232, 1);
  fl();
}
function run($f: string, $a?: CaravanSceneArg): CaravanScene {
  let $r: CaravanScene | 0 = 0 as CaravanScene | 0,
    $i = 0,
    $t: string | 0;
  while (!$r) {
    $t = fs.readFileSync(D + ($i ? $f.slice(0, -1) + $i : $f));
    if (!$t) throw 'missing ' + $f + $i;
    eval($t); // one piece of the file (the last one sets $r to the scene); its text is gone when eval returns
    $t = 0;
    if (++$i > 9) throw 'scene too long';
  }
  if (typeof $r.k !== 'function') throw 'not a scene file';
  return $r;
}
function bad(file: string, e: string): void {
  S = {
    k: function (d) {
      if (!d) bye();
    },
    rm: function (): void {
      // nothing to take down
    },
  };
  hd('CARAVAN', 'ERROR');
  tx(file, 28, 70, 16, 2, -1);
  const m = G.wrapString(String(e), 340);
  for (let i = 0; i < m.length && i < 6; i++)
    tx(m[i], 28, 100 + i * 22, 16, 2, -1);
  tx('Press the left wheel to leave', 200, 262, 16, 2, 0);
  fl();
}
// leaves the game (the launcher's exit() runs the launcher's unhook(), which calls stop())
function bye(): void {
  quit();
}

// ---------------------------------------------------------------- the game's end: the launcher calls this
function stop(): void {
  if (GONE) return;
  GONE = 1;
  if (LT) clearTimeout(LT);
  LT = 0;
  try {
    S && S.rm && S.rm();
  } catch (e) {}
  S = 0;
  K1 = K2 = 0;
  try {
    Pip.audioStop();
  } catch (e) {}
  FN = 0;
  NAT = 0;
  // erased files keep taking room in the flash Storage until it is compacted: do it now, while the game's memory is free again
  try {
    const st = require('Storage'),
      t = st.getStats && st.getStats();
    if (t && t.trashBytes > 0) {
      process.memory(true);
      G.clear();
      G.setColor(2)
        .setFontMonofonto16()
        .setFontAlign(0, 0)
        .drawString('Cleaning up memory...', 200, 150);
      G.flip();
      st.compact();
    }
  } catch (e) {}
}
RM = stop;

// ---------------------------------------------------------------- start
(function () {
  NV = cmGet();
  NW = natInit();
  K1 = k1;
  K2 = k2;
  RF = fl;
  ld('MENU.JS');
})();
