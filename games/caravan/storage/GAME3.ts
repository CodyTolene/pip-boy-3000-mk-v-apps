/*
 * GAME, piece 4 of 6 (see GAME.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const G: Graphics;
declare const ps: CaravanCore['ps'];
declare let ante: CaravanCore['ante'];
declare const opp: CaravanCore['opp'];
declare const bx: CaravanCore['bx'];
declare const fb: CaravanCore['fb'];
declare const rl: CaravanCore['rl'];
declare const tx: CaravanCore['tx'];
declare const card: CaravanCore['card'];
declare const fl: CaravanCore['fl'];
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
declare let tc: number;
declare let fin: number;
declare let ready: number;
declare let gone: number;
declare let t1: number;
declare function rnd(): number;
declare function isN(c: number): boolean;
declare function opening(s: CaravanSide): boolean;
declare function playNum(s: CaravanSide, i: number, card: number): void;
declare function playFace(
  s: number,
  i: number,
  b: number,
  card: number,
): number;
declare function side(cpu: number): CaravanSide;
declare function draw1(s: CaravanSide): void;
declare function winner(): CaravanOutcome | '';
declare function cpuMove(): number;
declare function aStart(): void;
declare function aPlay(kind: number): void;
declare function lanes(): void;
declare function over(w: CaravanOutcome): void;

function top(): void {
  fb(0, 0, 399, 49, 0);
  if (!fin) {
    tx(opp, 28, 20, 16, 2, -1);
    tx(
      'DECK ' + (sd[0].k.length - sd[0].n + sd[0].h.length),
      224,
      20,
      16,
      2,
      0,
    );
    tx('BET ' + ante, 372, 20, 16, 2, 1);
  }
  tx(msg, 200, fin ? 30 : 40, fin ? 23 : 16, 2, 0);
  rl(16, 383, 50, 3);
}
function hand(): void {
  const a = sd[0].h,
    n = a.length,
    st = Math.min(hi > 2 ? hi - 2 : 0, n > 5 ? n - 5 : 0);
  fb(0, 192, 399, 270, 0);
  for (let i = st; i < n && i < st + 5; i++)
    card(a[i], 21 + (i - st) * 74, 194, i === hi && mode !== 5 && mode !== 6);
  for (let i = 0; i < n; i++)
    fb(
      200 - n * 7 + i * 14,
      264,
      200 - n * 7 + i * 14 + 9,
      266,
      i === hi ? 3 : 1,
    );
}
function foot(): void {
  const l =
      mode === 5
        ? 'L/R Scroll Tracks'
        : mode === 2 || mode === 4
          ? 'L/R Target / Edge Back'
          : mode === 1 || mode === 3 || mode === 6
            ? 'L/R Scroll Menu'
            : 'L/R Scroll Cards',
    r =
      mode === 2 || mode === 4
        ? 'Left Press Place'
        : mode === 1 || mode === 3 || mode === 6
          ? 'Left Press Select'
          : 'Left Press Actions';
  fb(0, 271, 399, 299, 0);
  tx(l, 36, 282, 16, 2, -1);
  tx(r, 364, 282, 16, 2, 1);
}
function popup(): void {
  const t =
      mode === 3
        ? ['Player Board', 'Opponent Board', 'Back']
        : mode === 6
          ? ['Disband Caravan', 'Cancel']
          : ['Play Card', 'Discard Card', 'Cancel'],
    y0 = 66,
    y1 = y0 + 38 + t.length * 28;
  fb(80, y0, 320, y1, 0);
  bx(80, y0, 320, y1, 3);
  tx(
    mode === 3 ? 'TARGET BOARD' : mode === 6 ? 'TRACK ACTION' : 'CARD ACTION',
    200,
    y0 + 16,
    16,
    2,
    0,
  );
  rl(96, 304, y0 + 28, 3);
  for (let i = 0; i < t.length; i++) {
    const y = y0 + 46 + i * 28;
    if (i === sel) fb(90, y - 12, 310, y + 12, 3);
    tx(t[i], 200, y, 16, i === sel ? 0 : 2, 0, i === sel ? 3 : 0);
  }
}
function all(): void {
  G.clear();
  top();
  tx('CPU', 25, 88, 16, 2, 0);
  tx('YOU', 25, 155, 16, 2, 0);
  lanes();
  hand();
  foot();
  if (mode === 1 || mode === 3 || mode === 6) popup();
  fl();
}
function say(m: string, snd?: number): void {
  msg = m;
  if (snd) ps(0, 1);
  top();
  fl();
}
// ------------------------------------------------------------ the match
function begin(): void {
  sd = [side(0), side(1)];
  for (let i = 0; i < 8; i++) {
    draw1(sd[0]);
    draw1(sd[1]);
  }
  hi = ti = mode = sel = fbd = fln = fcu = 0;
  fba = -1;
  turn = tc = fin = 0;
  msg = 'OPENING - YOUR TURN';
  all();
  aStart();
  ready = 1;
}
function after(snd: number): void {
  const w = winner();
  tc++;
  if (w) {
    over(w);
    aPlay(snd);
    return;
  }
  turn = 1;
  msg = opening(sd[1]) ? opp + ' OPENING' : opp + "'S TURN";
  mode = 0;
  all();
  aPlay(snd);
  t1 = setTimeout(cpuTurn, 1500 + (rnd() % 1501));
}
function yourTurn(): void {
  t1 = 0;
  if (fin || gone) return;
  turn = 0;
  msg = opening(sd[0]) ? 'OPENING - YOUR TURN' : 'YOUR TURN';
  top();
  hand();
  fl();
}
function cpuTurn(): void {
  const me = sd[1],
    op = opening(me),
    mv = cpuMove();
  let snd = 0,
    w: CaravanOutcome | '',
    i: number,
    l: number,
    b: number,
    k: number;
  t1 = 0;
  if (fin || gone) return;
  if (mv <= -2) {
    l = -mv - 2;
    if (l >= 0 && l < 3 && me.c[l].length) {
      while (me.c[l].length) me.c[l].pop();
      me.d[l] = 0;
      msg = opp + ' DISBANDED';
    } else {
      if (me.h.length) me.h.splice(0, 1);
      draw1(me);
      msg = opp + ' DISCARDED';
    }
    snd = 1;
  } else if (mv < 0 || !me.h.length) {
    if (me.h.length) me.h.splice(0, 1);
    draw1(me);
    msg = opp + ' DISCARDED';
    snd = 1;
  } else {
    i = mv >> 13;
    l = (mv >> 10) & 3;
    b = (mv >> 12) & 1;
    k = (mv & 1023) - 1;
    if (isN(me.h[i])) playNum(me, l, me.h[i]);
    else playFace(b ? 0 : 1, l, k, me.h[i]);
    me.h.splice(i, 1);
    if (!op) draw1(me);
    msg = opp + ' PLAYED';
  }
  tc++;
  w = winner();
  if (w) {
    over(w);
    aPlay(snd);
    return;
  }
  turn = 1;
  all();
  aPlay(snd);
  t1 = setTimeout(yourTurn, 1500 + (rnd() % 1501));
}
