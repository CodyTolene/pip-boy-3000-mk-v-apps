// Shared with the game's other files: each is read into APP.ts's own scope.
declare const G: Graphics;
declare const C: PipTwistConsts;
declare const WORDS: string[];
declare let tin: Uint8Array | undefined;
declare let packed: Uint8Array | undefined;
declare let list: Int32Array;
declare let MODE: PipTwistMode;
declare let kind: number;
declare const up: Uint8Array;
declare const air: Float32Array;
declare const pop: Float32Array;
declare let capNow: string | Uint8Array;
declare const art: PipTwistArt;
declare let colour:
  ((op: number, list: number, unused: number) => number) | undefined;
declare let sent: number;
declare let turned: KnobDirection;
declare let bottleFor: number;
declare let glass: PipTwistPicture | undefined;
declare let caps: number;
declare let hand: number;
declare let auto: number;
declare let gain: number;
declare let gainT: number;
declare let sounded: number;
declare let on: boolean;
declare let level: number;
declare let clicks: number;
declare let lowered: number | undefined;
declare let capFor: number;
declare let face: string | undefined;
declare let setting: boolean;
declare let preview: number;
declare let changed: boolean;
declare let phase: number;
declare let sel: number;
declare let front: boolean;
declare let problem: string;
declare let ang: number;
declare let angTo: number;
declare let turns: number;
declare let lift: number;
declare let since: number;
declare let hits: number;
declare let drink: number;
declare let mine: number;
declare let pace: number;
declare let beat: number;
declare let done: number;
declare let last: number;
declare let flash: number;
declare let msgT: number;
declare let arm: boolean;
declare let noteT: number;
declare let noteLvl: number;
declare let noteA: string;
declare let noteB: string;
declare let shown: string;
declare let affordable: number;
declare let dirty: boolean;
declare let moved: number;
declare let drawn: number;
declare let spent: number;
declare let period: number;
declare let hurried: boolean;
declare let tick: number | undefined;
declare let pictured: boolean;
declare let misses: number;
declare let tinted: (pic: string | Uint8Array) => boolean;
declare let drawCap: (
  pic: string | Uint8Array,
  x: number,
  y: number,
  s: number,
  a: number,
  u: number,
) => void;
declare let drawFlyer: (i: number) => void;
declare let drawBottle: () => void;
declare let drawMouth: () => void;
declare let drawFoam: () => void;
declare let drawGlitz: (r: number) => void;
declare let drawStage: () => void;
declare let drawNote: () => void;
declare let tickScene: (dt: number) => void;
declare let fill: (to: Uint8Array, file: string, from?: number) => number;
declare let bottle: () => void;
declare let loadCap: () => string;
declare let pictures: () => void;
declare let T: {
  TITLES: string[];
  MENU: string[];
  MENU_ABOUT: string[];
  OPENS: number[];
  FROM: number[];
  SAVEM: string[];
  SAVE_ABOUT: string[];
  SOUND_ABOUT: string[];
};
declare let openMenu: () => void;
declare let tickMenu: (dt: number) => void;
declare let menuKnob: (dir: KnobDirection, long?: boolean) => void;
declare let calc: () => void;
declare let cost: (i: number) => number;
declare let bonus: () => number;
declare let boost: () => number;
declare let rows: () => number;
declare let locked: (i: number) => boolean;
declare let rowName: (i: number) => string;
declare let lvl: (i: number) => number;
declare let about: (i: number, k: number) => string;
declare let drawMeter: (y: number, chosen: boolean, v: number) => void;
declare let drawList: (from?: number) => void;
declare let store: () => boolean;
declare let read: (k: number) => PipTwistSave | undefined;
declare let pick: (k: number) => void;
declare let apply: (s: PipTwistSave) => void;
declare let keepVolume: () => void;
declare let say: (m: string, secs: number, more?: string) => void;
declare let buyDrink: () => void;
declare let buy: () => void;
declare let logo: () => boolean;
declare let restart: (s: PipTwistSave, a: string, b: string) => void;
declare let title: () => void;
declare let quit: () => void;
declare let actFront: () => void;
declare let ask: (s: PipTwistSave, what: string) => void;
declare let actSave: () => void;
declare let back: () => void;
declare let actSound: () => void;
declare let act: () => void;

// Twisting, popping and sound, moving between the bottle and the menus, and what
// is drawn on both.
// 1234 -> 1,234 below a million; 1.23M, 4.56B ... above.
function fmt(n: number): string {
  let s = '';
  let t = '';
  let k = 0;
  if (n < 1000000) {
    s = String(Math.floor(n));
    for (k = s.length; k > 3; k -= 3) t = ',' + s.substr(k - 3, 3) + t;
    return s.substr(0, k) + t;
  }
  while (n >= 1000 && k < 5) {
    n /= 1000;
    k++;
  }
  return n.toFixed(2) + 'KMBTQ'.charAt(k - 1);
}

// Turns it takes to open this drink's cap: one more for each new drink.
function need(): number {
  return C.NOTCHES + drink;
}

// The Pip-Boy's own interface clicks, for the wheel and its button, at the UI
// volume. 15 is just as the Pip-Boy plays them. It has one volume for all it
// plays, so below 15 that is turned down for the length of a click and then put
// back. While a pop is loud a turned down click is left out, so the pop is never
// turned down with it. SOUND: OFF and UI volume 0 silence them.
function ui(name: string): void {
  if (!on || !clicks) return;
  // The radio is left alone: with it on, the click is as the Pip-Boy plays it.
  if (clicks < 15 && !radio()) {
    if (getTime() - sounded < C.LOUD) return;
    // A step here is 2 dB, and a step of the Pip-Boy's volume is 1.5 dB.
    soften(Math.round(((15 - clicks) * 4) / 3));
  }
  // With the radio or a pop playing the click is mixed in, so neither is cut off.
  click(name === 'SELECT', radio() || getTime() - sounded < C.POP_SECS);
}

function click(ok: boolean, over: boolean): void {
  try {
    if (over) {
      Pip.audioStartVar(Pip.audioBuiltin(ok ? 'OK' : 'CLICK'), {
        overlap: true,
      });
    } else if (ok) Pip.audioStartVar(Pip.audioBuiltin('OK'));
    else Pip.knob1Click(turned);
  } catch (e) {
    // No sound chip to play it: carry on in silence.
  }
}

function radio(): boolean {
  return !!Pip.radioClipPlaying;
}

// The Mk V does not tell an app how loud it is set, so after a turned down
// click it is put back to full, 33, as other games here do.
function volume(): number {
  return 33;
}

// Turns the Pip-Boy down this many of its own steps, for a moment.
function soften(steps: number): void {
  try {
    Pip.setVol(Math.max(0, volume() - steps));
  } catch (e) {
    return;
  }
  if (lowered !== undefined) clearTimeout(lowered);
  lowered = setTimeout(restore, C.CLICK_MS);
}

// The Pip-Boy's own volume again.
function restore(): void {
  lowered = undefined;
  try {
    Pip.setVol(volume());
  } catch (e) {
    // It cannot be changed while the sound chip is off.
  }
}

// Puts the volume back at once, if a click has it turned down.
function loud(): void {
  if (lowered === undefined) return;
  clearTimeout(lowered);
  restore();
}

// Stops a pop still playing (nothing else is stopped).
function hush(): void {
  if (getTime() - sounded < C.POP_SECS) Pip.audioStop();
  sounded = -9;
  preview = 0;
}

// A cap coming off plays the fizz pop, yours or a twister's, on every screen.
// Caps that come off while it is playing leave it be, so it never cuts out.
function popSound(): void {
  const t = getTime();
  if (!on || !level || t - sounded < C.SHARE) return;
  try {
    // A sound file would cut the radio off, so with the radio on it is the
    // Pip-Boy's own click, which plays over it.
    if (radio()) {
      ui('SELECT');
      return;
    }
    // Each volume below 15 has a quieter copy of the sound on the card, so the
    // Pip-Boy's own volume is as it was for the pop.
    loud();
    Pip.audioStart(MODE.POP + (level < 15 ? level : '') + '.WAV');
    sounded = t;
  } catch (e) {
    // No sound file on the card: play on in silence.
  }
}

// The next cap starts upright, nothing turned yet.
function upright(): void {
  mine = 0;
  turns = 0;
  lift = 0;
  ang = 0;
  angTo = 0;
  beat = 0;
  done = 0;
}

// The cap comes off and is paid for, wherever you are: on the bottle it
// flies off, and in a menu its caps show beside the count.
function popCap(): void {
  const n = need();
  // Each side is paid for its share of the turning.
  let p = mine
    ? Math.round((hand * mine + auto * Math.max(0, n - mine)) / n)
    : auto;
  let i = 0;
  let j = 0;
  // Bubble Trouble: every tenth pop you help with pays ten times.
  if (up[1] && mine && ++hits >= 10) {
    hits = 0;
    p *= 10;
  }
  caps += p;
  changed = true;
  shown = fmt(caps);
  if (phase) {
    gain = p;
    gainT = 1;
    // The next drink's row may be affordable now.
    if (phase === 1) dirty = true;
    drawCount();
  } else {
    drawCount();
    // Send the popped one flying, in the free (or oldest) place.
    for (i = 1; i < C.FLYERS; i++) {
      if (air[i * 3] > air[j * 3]) j = i;
    }
    // Starts a little way into its flight, so it is clearly off the bottle
    // in the same picture that shows the new count.
    air[j * 3] = 0.2;
    air[j * 3 + 1] = 72 + Math.floor(Math.random() * 9);
    air[j * 3 + 2] = 100 + Math.floor(Math.random() * 9);
    spawnPop(p);
  }
  popSound();
  upright();
  since = 0;
}

// One notch of the knob, either way. The cap always unscrews to the left
// (against the clock: lefty loosey). The last notch pops it.
function twist(): void {
  angTo -= 1.5708;
  mine++;
  if (++turns < need() - 0.001) {
    ui('SCROLL');
    return;
  }
  popCap();
}

// No popped caps in the air.
function land(): void {
  let i = 0;
  since = 9;
  for (i = 0; i < C.FLYERS; i++) air[i * 3] = 9;
}

// Shows the cap (0), the menu (1), auto twisters (2), upgrades (3), save and
// load (4), volume (5), the main menu (6), or the choice of mode to play (7) or
// to load (8), with row `row` chosen.
function go(v: number, row: number): void {
  phase = v;
  sel = row;
  msgT = 0;
  arm = false;
  flash = 0;
  gainT = 0;
  setting = false;
  preview = 0;
  affordable = -1;
  dirty = true;
  moved = -1;
  land();
  list[2] = 0;
  G.clear();
  if (v) {
    // With room for both, the bottle screen stays in for the way back, so
    // nothing has to be read again. Short of it, the menu gets its memory.
    if (!roomy()) dropScene();
    menu();
    openMenu();
    return;
  }
  // All of the screen has changed, so send all of it. The next frame draws the
  // bottle, first bringing its screen back if that was let go. Not here: this
  // is often called from inside the menu.
  sent = -1;
  drawFrame();
  drawCount();
  noteLvl = -1;
}

// Reads one of the files of code in.
function run(name: string): void {
  eval(fs.readFileSync(name) as string);
}

// Reads the menu in, unless it is here already, with the words that only the
// menus need.
function menu(): void {
  if (typeof drawList === 'function') return;
  run(C.MENU);
  run(C.ACTS);
  words();
}

function words(): void {
  eval(fs.readFileSync(WORDS[kind]) as string);
}

// Reads the bottle screen's code in, unless it is here already.
function scene(): void {
  if (typeof drawStage === 'function') return;
  run(C.SCENE);
}

// Whether there is memory to keep the bottle screen along with a menu.
function roomy(): boolean {
  return (
    process.memory().free > (typeof drawList === 'function' ? C.SPARE : C.ROOM)
  );
}

// Takes the two blocks the cap and bottle pictures go in, the bigger first.
// Ones that are still here, in one piece, are kept.
function hold(): void {
  if (!tin || !E.getAddressOf(tin, true)) tin = block(C.PIC);
  if (!packed || !E.getAddressOf(packed, true)) {
    packed = block(C.PACKED);
    bottleFor = -1;
  }
}

// One block of memory, which the colour code needs a picture to be in.
function block(size: number): Uint8Array | undefined {
  // A quick clear-out first: it puts the free memory in order, which is mostly
  // all it takes. Tidying moves everything, and takes long enough to notice.
  process.memory();
  let b: Uint8Array | undefined = new Uint8Array(size);
  let tidied = 0;
  // One tidy moves things up only so far, so it can take more than one.
  while (b && !E.getAddressOf(b, true)) {
    b = undefined;
    if (tidied++ < 3) {
      E.defrag();
      b = new Uint8Array(size);
    }
  }
  return b;
}

// Lets the bottle screen go, pictures and code: a menu has their memory for
// itself.
function dropScene(): void {
  pictured = false;
  packed = undefined;
  bottleFor = -1;
  glass = undefined;
  tin = undefined;
  capNow = '';
  art.buffer = '';
  tinted =
    drawCap =
    drawFlyer =
    drawBottle =
    drawMouth =
    drawFoam =
    drawGlitz =
    drawStage =
    drawNote =
    tickScene =
    fill =
    bottle =
    loadCap =
    pictures =
      undefined!;
}

// Lets the menu go: none of it is needed while you twist.
function dropMenu(): void {
  face = undefined;
  T =
    openMenu =
    tickMenu =
    menuKnob =
    calc =
    cost =
    bonus =
    boost =
    pick =
    rows =
    locked =
    rowName =
    lvl =
    about =
    drawMeter =
    drawList =
    store =
    read =
    apply =
    keepVolume =
    say =
    buyDrink =
    buy =
    logo =
    restart =
    title =
    quit =
    actFront =
    ask =
    actSave =
    back =
    actSound =
    act =
      undefined!;
  if (MODE) MODE.HELPA = MODE.UP = MODE.UPA = MODE.UPB = undefined!;
}

function update(): void {
  const t = getTime();
  let dt = t - last;
  let s = '';
  let step = 0;
  last = t;
  if (dt > 0.25) dt = 0.25;
  if (preview > 0) {
    preview -= dt;
    if (preview <= 0) dirty = true;
  }
  // The twisters turn a quarter, stop, turn, stop: the first half of each
  // beat turns and the second half holds still. One first twister takes a
  // second to turn and then waits a second. They wait for a new cap to land.
  // They carry on in the menus, so a cap pops, and is counted, at the same
  // moment wherever you are.
  if (pace > 0 && since >= 0.5) {
    beat += pace * dt;
    step = Math.min(1, beat * 2) - done;
    done += step;
    // Moved directly, not eased, so that each stop is a clean stop.
    angTo -= step * 1.5708;
    ang -= step * 1.5708;
    turns += step;
    lift += step;
    if (turns >= need() - 0.001) {
      popCap();
    } else if (beat >= 1) {
      beat = 0;
      done = 0;
    }
  }
  if (since < 9) since += dt;
  if (gainT > 0) {
    gainT -= dt;
    // Take the last pop's "+" off the menu's count again.
    if (gainT <= 0 && phase) drawCount();
  }
  s = fmt(caps);
  if (s !== shown) {
    shown = s;
    drawCount();
  }

  if (phase) tickMenu(dt);
  else tickScene(dt);
}

function onFrame(): void {
  const t = getTime();
  const was = problem;
  // Back on the bottle: a frame after the press.
  if (!phase) {
    if (!pictured) {
      // The bottle screen was let go: now the menu makes way for it.
      dropMenu();
      // What the menu left is in small pieces, and each picture needs one big
      // one: tidy up first.
      if (colour) E.defrag();
      // The picture blocks are taken before the code is read in, while the
      // space the menu left is still in one piece. Short of memory the code
      // goes first, as it needs the most room while it is being read.
      if (colour && process.memory().free > 1100) hold();
      scene();
      pictures();
      // Still short, so there would be no bottle: let it all go and take it in
      // again on the next frame.
      if (colour && (!tin || !packed) && misses < 3) {
        misses++;
        problem = was;
        dropScene();
        return;
      }
      misses = 0;
    } else if (capFor !== drink) {
      // Another mode's bottle is not here yet: read it in with the cap.
      if (colour && bottleFor !== kind) pictures();
      else problem = loadCap() || problem;
    }
  }
  update();
  if (colour) show(false);
  else paint();
  timing(t);
}

// How soon to draw again. On the bottle, in color, it is up to 30 times a second
// if a frame is quick enough to leave 20 ms free before the next one, so sound
// and the knob are never crowded out. Otherwise 20 times a second.
function timing(t: number): void {
  let want = 50;
  drawn = getTime();
  spent += ((drawn - t) * 1000 - spent) / 8;
  if (colour && !phase)
    want = Math.round(Math.max(33, Math.min(50, spent + 20)));
  if (!hurried && Math.abs(want - period) < 3) return;
  hurried = false;
  period = want;
  changeInterval(tick!, period);
}

// The left knob does everything. On the bottle, a turn either way unscrews the
// cap and a press opens the menu.
function onKnob(dir: KnobDirection, long?: boolean): void {
  if (phase) menuKnob(dir, long);
  else if (dir) twist();
  else go(1, 0);
  // Draw what the knob did right away, not at the next frame's turn, though
  // never less than 15 ms after the last one.
  hurried = true;
  // (Never more than a frame's wait, even if the clock has been set back.)
  const wait = Math.round((drawn - getTime()) * 1000) + 15;
  changeInterval(tick!, Math.max(1, Math.min(50, wait)));
}

function drawFrame(): void {
  G.setColor(3)
    .setFontMonofonto16()
    .setFontAlign(-1, 0)
    .drawString(
      phase === 2 ? MODE.TWIST : phase ? T.TITLES[phase] : 'PIP-TWIST',
      28,
      24,
    );
  if (!front) {
    G.setFontAlign(1, 0).drawString(
      phase ? 'CAPS ' + shown : MODE.HELP[drink],
      376,
      24,
    );
  }
  G.setColor(3).drawLine(16, 38, 384, 38);
}

function drawCount(): void {
  if (phase) {
    // Stops short of the longest title.
    G.clearRect(204, 14, 383, 35);
    G.setColor(3)
      .setFontMonofonto16()
      .setFontAlign(1, 0)
      .drawString(
        (gainT > 0 ? '+' + fmt(gain) + '  ' : '') + 'CAPS ' + shown,
        376,
        24,
      );
    return;
  }
  G.clearRect(4, 85, 131, 171);
  G.setColor(3)
    .setFontMonofonto36()
    .setFontAlign(0, 0)
    .drawString(shown, C.LX, 115);
  G.setColor(2).setFontMonofonto16();
  // Once your own pops and the twisters' pay differently, both are named.
  if (pace && hand !== auto) {
    payout('YOUR POP +' + fmt(hand), 146);
    payout('AUTO POP +' + fmt(auto), 163);
  } else G.drawString('+' + fmt(pace ? auto : hand) + ' A POP', C.LX, 149);
}

// A line under the count. The column is 16 letters wide, so a big payout loses
// its space.
function payout(t: string, y: number): void {
  G.drawString(t.length > 16 ? t.replace(' +', '+') : t, C.LX, y);
}

function setNote(a: string, b: string, secs: number): void {
  noteA = a;
  noteB = b;
  noteT = secs;
  noteLvl = -1;
}

function spawnPop(v: number): void {
  let i = 0;
  for (i = 0; i < C.POPS; i++) {
    if (pop[i * 4 + 2] < 9) continue;
    pop[i * 4] = C.CX - 30 + Math.floor(Math.random() * 61);
    pop[i * 4 + 1] = MODE.CY + 84;
    pop[i * 4 + 2] = 0;
    pop[i * 4 + 3] = v;
    return;
  }
}

// Sends what changed to the screen, with the caps in their colours.
function show(all: boolean): void {
  list[0] = C.BUF;
  // Anything else that drew on the screen is put right within a second: one of
  // the bands is sent whole each frame. All of it after the screen changes.
  list[3] = all || !++sent ? 1 : 2 + (sent % 19);
  colour!(1, E.getAddressOf(list, true), 0);
}

// The whole picture to the screen, in the Pip-Boy's own color. noScanEffect
// keeps it steady, as it is in true color.
function paint(): void {
  Pip.blitImage(G, 40, 11, { noScanEffect: true });
}
