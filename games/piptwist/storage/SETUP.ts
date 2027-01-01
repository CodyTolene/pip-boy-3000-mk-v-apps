// Shared with the game's other files: each is read into APP.ts's own scope.
declare const G: Graphics;
declare const C: PipTwistConsts;
declare let tin: Uint8Array | undefined;
declare let packed: Uint8Array | undefined;
declare let list: Int32Array;
declare let code: string | undefined;
declare let MODE: PipTwistMode;
declare const pop: Float32Array;
declare let colour:
  ((op: number, list: number, unused: number) => number) | undefined;
declare let on: boolean;
declare let level: number;
declare let clicks: number;
declare let problem: string;
declare let last: number;
declare let drawBottle: () => void;
declare let bottle: () => void;
declare let loadCap: () => string;
declare let pictures: () => void;
declare let title: () => void;
declare function land(): void;
declare function menu(): void;
declare function scene(): void;
declare function roomy(): boolean;
declare function hold(): void;
declare function dropScene(): void;
declare function show(all: boolean): void;
declare function paint(): void;

// Done once, as the game opens. Nothing here is kept: each part runs and is gone.
land();
pop.fill(9);
// The sound setting from last time.
(function (): void {
  try {
    if (!fs.statSync(C.VOLUME)) return;
    const s = fs.readFileSync(C.VOLUME) as string;
    const n = parseInt(s.charAt(1), 16);
    const u = parseInt(s.charAt(2), 16);
    on = s.charAt(0) !== '0';
    if (n >= 0) level = n;
    if (u >= 0) clicks = u;
  } catch (e) {
    // Unreadable: keep the setting as it is.
  }
})();
G.setClipRect(0, 0, 399, 299);
// Turns true colour on if this Pip-Boy can do it, or says why not ('' if it
// is on, or COLOR.BIN was taken off the card to play in green). COLOR.TRY is
// on the card only while the code is being tried, so if it is still there the
// last try stopped the Pip-Boy.
scene();
problem = (function (): string {
  // The Pip-Boy's own screen color, as RGB565.
  const tint: number = g.theme.fg as number;
  let i = 0;
  try {
    if (!fs.statSync(C.CODE)) return '';
    if (fs.statSync(C.TRY)) return 'DELETE COLOR.TRY';
    // Taken at the very start (STATE.JS); tried once more if they did not come
    // in one piece. The number is how much memory was free.
    hold();
    if (!code || !tin || !packed || !E.getAddressOf(list, true)) {
      return 'LOW MEMORY ' + process.memory().free;
    }
    if (!fs.statSync(MODE.ART + '.COL')) return 'MISSING CAPS.COL';
    // The background and three shades of green, then the same a quarter darker
    // for every other row, just as Pip.blitImage shows them.
    for (i = 0; i < 8; i++) {
      const k = i & 3;
      let r = Math.round(((tint >> 11) * k) / 3);
      let gr = Math.round((((tint >> 5) & 63) * k) / 3);
      let b = Math.round(((tint & 31) * k) / 3);
      if (i > 3) {
        r = (r * 3) >> 2;
        gr = (gr * 3) >> 2;
        b = (b * 3) >> 2;
      }
      list[4 + (i >> 1)] |= ((r << 11) | (gr << 5) | b) << (16 * (i & 1));
    }
    if (!fs.statSync(MODE.PACK)) return 'MISSING BOTTLE.BIN';
    bottle();
    if (!list[61]) return 'BAD BOTTLE.BIN';
    fs.writeFileSync(C.TRY, '1');
    const f = E.nativeCall(1, 'int(int,int,int)', code);
    if (f(0, 0, 0) === 0x43415053) {
      colour = f;
      return '';
    }
    fs.unlink(C.TRY);
  } catch (e) {
    try {
      fs.unlink(C.TRY);
    } catch (e2) {}
  }
  return 'CODE DID NOT RUN';
})();
// The color code is held by the call to it from here on.
code = undefined;
if (!colour) tin = packed = undefined;
if (colour) {
  // Unpack the bottle and read a cap once while COLOR.TRY still guards the code.
  drawBottle();
  problem = loadCap() || problem;
}
// The main menu shows no bottle. With room to spare, the bottle screen is made
// ready now all the same, so the first game starts at once.
if (colour && roomy()) pictures();
else dropScene();
last = getTime();
menu();
title();
if (colour) {
  // The first screen has gone out: the code is good on this Pip-Boy.
  show(true);
  fs.unlink(C.TRY);
} else paint();
