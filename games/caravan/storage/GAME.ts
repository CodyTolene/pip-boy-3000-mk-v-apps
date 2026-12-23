/*
 * CARAVAN - GAME scene (Mk V): the rules, the CPU, the match screen and the card sounds.
 * Loaded when a match starts; at the end of the match RES.JS shows the result and loads this file again for a rematch.
 * Shares the names of CORE.JS (tx, bx, fb, rl, fl, ld, pick, cfgGet, ante, funds, oppFunds, opp, D, ...).
 *
 * A card is one byte: (suit << 4) | rank. Rank 1 is the ace, 2 to 10 the numbers, 11 jack, 12 queen, 13 king, 14 joker.
 * The suit is 0 spades, 1 hearts, 2 diamonds, 3 clubs. A side is { c: three caravans (arrays of cards),
 * d: their directions, h: the hand, k: the deck, n: the cards drawn from it, o: 1 after the opening }.
 *
 * The scene is cut into 6 files (GAME, GAME1, GAME2, GAME3, GAME4, GAME5). CORE.ts's run() evals them one
 * after the other inside its own scope, so every name below is shared by all of them. The last piece ends with the scene object.
 */
declare const D: string;

var LX = [44, 160, 276],
  BANK = D + 'CARAVAN_SFX.BIN';
var sd: CaravanSide[] = [0, 0] as never, // the two sides: 0 you, 1 the CPU
  seed = ((Date.now() & 2147483647) ^ 1511508451) >>> 0,
  hi = 0, // the hand card on the cursor
  ti = 0, // the caravan on the cursor
  mode = 0, // 0 hand, 1 card menu, 2 choose caravan, 3 face: choose board, 4 face: choose target, 5 tracks, 6 track menu
  sel = 0, // the row of the menu
  fbd = 0,
  fln = 0,
  fcu = 0,
  fba = -1, // the face card's board, caravan, cursor and target card
  msg = '',
  turn = 0,
  tc = 0,
  fin = 0,
  ready = 0,
  gone = 0,
  t1 = 0,
  t2 = 0, // timers: the CPU, the end of the match
  rdelta = 0,
  rout: CaravanOutcome | '' = '', // the end of the match: who won and how many caps moved
  // card sounds
  acfg: number[] = 0 as never,
  ab: EspruinoFile | 0 = 0,
  sb: Uint8Array | 0 = 0,
  dv: Uint8Array | 0 = 0,
  ba = 0,
  pk = -1,
  pT = 0,
  lk = -1,
  ll = 0,
  aon = 0;
// ------------------------------------------------------------ rules
function rnd(): number {
  if (!seed) seed = 1831565813;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed >>> 0;
}
function isN(c: number): boolean {
  return (c & 15) <= 10;
}
function lastN(a: number[]): number {
  for (let i = a.length - 1; i >= 0; i--) if (isN(a[i])) return i;
  return -1;
}
// the index after the face cards of the number card at b
function gEnd(a: number[], b: number): number {
  let i = b + 1;
  while (i < a.length && !isN(a[i])) i++;
  return i;
}
function rmGroup(a: number[], b: number): void {
  const e = gEnd(a, b),
    n = e - b,
    t = a.length - n;
  if (n <= 0) return;
  for (let i = e; i < a.length; i++) a[i - n] = a[i];
  while (a.length > t) a.pop(); // not a.length = ..., it throws on this Espruino
}
// a number card with its kings
function gVal(a: number[], b: number): number {
  if (b < 0 || b >= a.length || !isN(a[b])) return 0;
  let v = a[b] & 15;
  for (let i = b + 1; i < a.length && !isN(a[i]); i++)
    if ((a[i] & 15) === 13) v <<= 1;
  return v;
}
function tot(a: number[]): number {
  let v = 0;
  for (let i = 0; i < a.length; i++) if (isN(a[i])) v += gVal(a, i);
  return v;
}
function nCount(a: number[]): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (isN(a[i])) n++;
  return n;
}
function nthN(a: number[], k: number): number {
  for (let i = 0, n = 0; i < a.length; i++)
    if (isN(a[i]) && n++ === k) return i;
  return -1;
}
// the suit that counts: the last number card's, or the last queen on it
function effSuit(a: number[]): number {
  const b = lastN(a);
  if (b < 0) return 0;
  let s = (a[b] >> 4) & 3;
  for (let i = b + 1, e = gEnd(a, b); i < e; i++)
    if ((a[i] & 15) === 12) s = (a[i] >> 4) & 3;
  return s;
}
// 1 going up, -1 going down, 0 free: from the last two number cards, turned by each queen on the last one
function dirOf(a: number[]): number {
  let p = -1,
    l = -1,
    d = 0;
  for (let i = 0; i < a.length; i++)
    if (isN(a[i])) {
      p = l;
      l = i;
    }
  if (p >= 0)
    d = (a[l] & 15) > (a[p] & 15) ? 1 : (a[l] & 15) < (a[p] & 15) ? -1 : 0;
  if (l >= 0 && d)
    for (let i = l + 1, e = gEnd(a, l); i < e; i++)
      if ((a[i] & 15) === 12) d = -d;
  return d;
}
function refresh(): void {
  for (let s = 0; s < 2; s++)
    for (let i = 0; i < 3; i++) sd[s].d[i] = dirOf(sd[s].c[i]);
}
function opening(s: CaravanSide): boolean {
  const c = s.c;
  return !s.o && (!c[0].length || !c[1].length || !c[2].length);
}
function canPlay(s: CaravanSide, i: number, card: number): number | boolean {
  const a = s.c[i],
    r = card & 15;
  let p: number, d: number;
  if (opening(s)) return r <= 10 && !a.length;
  if (r > 10) return 0;
  if (!a.length) return 1;
  p = a[lastN(a)] & 15;
  if (r === p) return 0;
  if (nCount(a) === 1) return 1;
  if (((card >> 4) & 3) === effSuit(a)) return 1;
  d = s.d[i];
  return d > 0 ? r > p : d < 0 ? r < p : 1;
}
function playNum(s: CaravanSide, i: number, card: number): void {
  const c = s.c;
  c[i].push(card);
  s.d[i] = dirOf(c[i]);
  if (!s.o && c[0].length && c[1].length && c[2].length) s.o = 1;
}
// the face card goes just after its number card
function insertAt(a: number[], b: number, card: number): void {
  const at = gEnd(a, b);
  a.push(card);
  for (let i = a.length - 1; i > at; i--) a[i] = a[i - 1];
  a[at] = card;
}
