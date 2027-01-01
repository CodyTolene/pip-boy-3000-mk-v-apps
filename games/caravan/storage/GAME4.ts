/*
 * GAME, piece 5 of 6 (see GAME.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const ps: CaravanCore['ps'];
declare let ante: CaravanCore['ante'];
declare let funds: CaravanCore['funds'];
declare let oppFunds: CaravanCore['oppFunds'];
declare const opp: CaravanCore['opp'];
declare const ld: CaravanCore['ld'];
declare let sd: CaravanSide[];
declare let hi: number;
declare let ti: number;
declare let mode: number;
declare let sel: number;
declare let fbd: number;
declare let fln: number;
declare let fcu: number;
declare let fba: number;
declare let msg: string;
declare let turn: number;
declare let fin: number;
declare let ready: number;
declare let t2: number;
declare let rdelta: number;
declare let rout: CaravanOutcome | '';
declare function isN(c: number): boolean;
declare function nCount(a: number[]): number;
declare function nthN(a: number[], k: number): number;
declare function opening(s: CaravanSide): boolean;
declare function canPlay(
  s: CaravanSide,
  i: number,
  card: number,
): number | boolean;
declare function playNum(s: CaravanSide, i: number, card: number): void;
declare function playFace(
  s: number,
  i: number,
  b: number,
  card: number,
): number;
declare function draw1(s: CaravanSide): void;
declare function aIdle(): void;
declare function all(): void;
declare function say(m: string, snd?: number): void;
declare function after(snd: number): void;

function over(w: CaravanOutcome): void {
  fin = 1;
  turn = 0;
  rout = w;
  msg = w === 'PLAYER' ? 'YOU WIN' : w === 'CPU' ? opp + ' WINS' : 'DRAW';
  mode = 0;
  all();
  t2 = setTimeout(settle, 450);
}
// the bottle caps move, then the win sound, then the results
function settle(): void {
  let m: number;
  t2 = 0;
  rdelta = 0;
  if (rout === 'PLAYER') {
    rdelta = ante;
    funds += ante;
    oppFunds -= ante;
    if (oppFunds < 0) oppFunds = 0;
  } else if (rout === 'CPU') {
    rdelta = -ante;
    funds -= ante;
    if (funds < 0) funds = 0;
    oppFunds += ante;
  }
  m = funds < oppFunds ? funds : oppFunds;
  if (funds < 10 || m < 10) ante = 0;
  else if (ante > m) ante = m;
  aIdle();
  ready = 0;
  ld('RES.JS', { o: rout, d: rdelta } as CaravanResultArg);
}
// ------------------------------------------------------------ the player's moves
function bad(m: string): void {
  say(m, 1);
}
function menuOpen(m: number): void {
  mode = m;
  sel = 0;
  ps(1, 1);
  all();
}
function backMenu(): void {
  mode = 1;
  sel = 0;
  ti = 0;
  fcu = 0;
  fba = -1;
  msg = 'YOUR TURN';
  all();
}
// the caravan that the number card can go to, from lane f in direction s (0: that lane itself)
function nextLane(card: number, f: number, s: number): number {
  let l = f;
  while (l >= 0 && l < 3 && !canPlay(sd[0], l, card)) l += s;
  return l;
}
function cards(b: number): number {
  let n = 0;
  for (let i = 0; i < 3; i++) n += nCount(sd[b].c[i]);
  return n;
}
function target(): void {
  const c = sd[fbd ? 1 : 0].c;
  let r = fcu;
  fba = -1;
  for (let i = 0; i < 3; i++) {
    const n = nCount(c[i]);
    if (r < n) {
      fln = i;
      fba = nthN(c[i], r);
      return;
    }
    r -= n;
  }
}
function drop(n: number | boolean): void {
  // the played card leaves the hand, a new one is drawn
  sd[0].h.splice(hi, 1);
  if (n) draw1(sd[0]);
  if (hi >= sd[0].h.length) hi = Math.max(0, sd[0].h.length - 1);
}
function confirm(): void {
  const c = sd[0].h[hi],
    op = opening(sd[0]);
  if (mode === 6) {
    if (sel === 0) {
      if (op) {
        bad('INVALID OPENING');
        return;
      }
      if (!sd[0].c[ti].length) {
        mode = 5;
        msg = 'EMPTY CARAVAN';
        ps(0, 1);
        all();
        return;
      }
      while (sd[0].c[ti].length) sd[0].c[ti].pop();
      sd[0].d[ti] = 0;
      ti = 0;
      mode = 0;
      msg = 'CARAVAN DISBANDED';
      after(1);
      return;
    }
    ps(1, 1);
    mode = 5;
    all();
    return;
  }
  if (sel === 1) {
    mode = 0;
    drop(1);
    msg = 'CARD DISCARDED';
    after(1);
    return;
  }
  if (sel === 2) {
    ps(1, 1);
    mode = 0;
    all();
    return;
  }
  if (c === undefined) return;
  if (op && !isN(c)) {
    bad('INVALID OPENING');
    return;
  }
  if (!op && !isN(c)) {
    mode = 3;
    sel = 0;
    fbd = fln = fcu = 0;
    fba = -1;
    msg = 'SELECT BOARD';
    ps(1, 1);
    all();
    return;
  }
  const l = nextLane(c, 0, 1);
  if (l > 2) {
    msg = 'NO VALID CARAVAN';
    ps(0, 1);
    all();
    return;
  }
  mode = 2;
  ti = l;
  msg = 'SELECT CARAVAN';
  all();
}
function press(): void {
  const c = sd[0].h[hi],
    op = opening(sd[0]);
  if (mode === 0) {
    if (sd[0].h.length) menuOpen(1);
    return;
  }
  if (mode === 5) {
    menuOpen(6);
    return;
  }
  if (mode === 1 || mode === 6) {
    confirm();
    return;
  }
  if (mode === 2) {
    if (c === undefined || !canPlay(sd[0], ti, c)) {
      mode = 1;
      sel = 0;
      msg = op ? 'INVALID OPENING' : 'INVALID PLAY';
      ps(0, 1);
      all();
      return;
    }
    mode = 0;
    playNum(sd[0], ti, c);
    ti = 0;
    drop(!op);
    msg = 'CARD PLAYED';
    after(0);
    return;
  }
  if (mode === 3) {
    if (sel === 2) {
      backMenu();
      return;
    }
    fbd = sel;
    if (!cards(fbd)) {
      bad('INVALID TARGET');
      return;
    }
    mode = 4;
    fcu = 0;
    target();
    msg = 'TARGET CARD';
    ps(1, 1);
    all();
    return;
  }
  if (mode === 4) {
    if (c === undefined || fba < 0 || !playFace(fbd ? 1 : 0, fln, fba, c)) {
      bad('INVALID TARGET');
      return;
    }
    mode = 0;
    fba = -1;
    drop(1);
    msg = 'CARD PLAYED';
    after(0);
  }
}
