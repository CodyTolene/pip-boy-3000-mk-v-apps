/*
 * GAME, piece 2 of 6 (see GAME.ts). CORE.ts's run() evals it after the piece before it.
 */
declare let sd: CaravanSide[];
declare let tc: number;
declare function rnd(): number;
declare function isN(c: number): boolean;
declare function lastN(a: number[]): number;
declare function rmGroup(a: number[], b: number): void;
declare function gVal(a: number[], b: number): number;
declare function tot(a: number[]): number;
declare function dirOf(a: number[]): number;
declare function refresh(): void;
declare function opening(s: CaravanSide): boolean;
declare function canPlay(
  s: CaravanSide,
  i: number,
  card: number,
): number | boolean;
declare function insertAt(a: number[], b: number, card: number): void;

// plays a face card on the number card b of caravan i of side s; 0 when it cannot go there
function playFace(s: number, i: number, b: number, card: number): number {
  const a = sd[s].c[i],
    r = card & 15;
  if (b < 0 || b >= a.length || !isN(a[b])) return 0;
  if (r === 14) {
    // joker: every other number card of the same rank (of the same suit when it is on an ace) leaves the table
    process.memory(true);
    const tr = a[b] & 15,
      ts = (a[b] >> 4) & 3;
    insertAt(a, b, card);
    for (let x = 0; x < 2; x++) {
      for (let l = 0; l < 3; l++) {
        const c = sd[x].c[l];
        for (let k = c.length - 1; k >= 0; k--) {
          if (!isN(c[k]) || (c === a && k === b)) continue;
          if (tr === 1 ? ((c[k] >> 4) & 3) === ts : (c[k] & 15) === tr)
            rmGroup(c, k);
        }
      }
    }
    refresh();
  } else if (r === 11) {
    rmGroup(a, b);
    refresh();
  } else {
    insertAt(a, b, card);
    sd[s].d[i] = dirOf(a);
  }
  return 1;
}
function deck(cpu: number): Uint8Array {
  const k = new Uint8Array(54),
    o = cpu ? 1 : 0;
  let n = 0,
    i: number,
    j: number,
    t: number;
  for (i = 0; i < 4; i++)
    for (j = 1; j <= 13; j++) k[n++] = (((i + o) & 3) << 4) | j;
  k[n++] = ((cpu ? 2 : 0) << 4) | 14;
  k[n] = ((cpu ? 3 : 1) << 4) | 14;
  for (i = 53; i > 0; i--) {
    j = rnd() % (i + 1);
    t = k[i];
    k[i] = k[j];
    k[j] = t;
  }
  // at least 3 number cards among the first 8
  let c = 0,
    r = 0,
    f = 8;
  for (i = 0; i < 8; i++) if (isN(k[i])) c++;
  while (c < 3 && f < 54) {
    while (r < 8 && isN(k[r])) r++;
    while (f < 54 && !isN(k[f])) f++;
    if (r >= 8 || f >= 54) break;
    t = k[r];
    k[r] = k[f];
    k[f] = t;
    c++;
    r++;
    f++;
  }
  return k;
}
function side(cpu: number): CaravanSide {
  return {
    c: [[], [], []],
    d: new Int8Array(3),
    h: [],
    k: deck(cpu),
    n: 0,
    o: 0,
  };
}
function draw1(s: CaravanSide): void {
  if (s.n < s.k.length) s.h.push(s.k[s.n++]);
}
function laneWin(p: number, c: number): number {
  const ps = p >= 21 && p <= 26,
    cs = c >= 21 && c <= 26;
  if (!ps && !cs) return 0;
  if (ps && !cs) return 1;
  if (!ps && cs) return -1;
  return p === c ? 0 : p > c ? 1 : -1;
}
// '' while the match goes on, else PLAYER, CPU or DRAW
function winner(): CaravanOutcome | '' {
  let sold = 0,
    pw = 0,
    cw = 0,
    r: number;
  for (let i = 0; i < 3; i++) {
    r = laneWin(tot(sd[0].c[i]), tot(sd[1].c[i]));
    if (r) sold++;
    if (r > 0) pw++;
    if (r < 0) cw++;
  }
  if (sold === 3) {
    if (pw >= 2) return 'PLAYER';
    if (cw >= 2) return 'CPU';
  }
  if (tc > 120 || (!sd[0].h.length && !sd[1].h.length))
    return pw > cw ? 'PLAYER' : cw > pw ? 'CPU' : 'DRAW';
  if (sd[0].n >= sd[0].k.length && !sd[0].h.length) return 'CPU';
  if (sd[1].n >= sd[1].k.length && !sd[1].h.length) return 'PLAYER';
  return '';
}
// the CPU's move: (hand index << 13) | (board << 12) | (caravan << 10) | (target card + 1); -1 discard; -(caravan + 2) disband
function cpuMove(): number {
  const me = sd[1],
    hd_ = me.h;
  let best = -10000,
    mv = -1,
    sc: number,
    i: number,
    l: number,
    c: number,
    b: number,
    a: number[],
    v: number,
    g: number,
    p: number,
    r: number,
    k: number;
  if (opening(me)) {
    for (i = 0; i < hd_.length; i++) {
      if (!isN(hd_[i])) continue;
      for (l = 0; l < 3; l++) {
        if (me.c[l].length) continue;
        sc = (hd_[i] & 15) * 3 + (rnd() & 7);
        if (sc > best) {
          best = sc;
          mv = (i << 13) | (l << 10);
        }
      }
    }
    return mv;
  }
  for (l = 0; l < 3; l++) {
    if (tot(me.c[l]) > 26) {
      best = 70 + (rnd() & 7);
      mv = -(l + 2);
      break;
    }
  }
  for (i = 0; i < hd_.length; i++) {
    c = hd_[i];
    r = c & 15;
    if (r <= 10) {
      for (l = 0; l < 3; l++) {
        if (!canPlay(me, l, c)) continue;
        v = tot(me.c[l]) + r;
        sc = v > 26 ? -700 - v : v >= 21 ? 250 + v : v * 3;
        sc += rnd() & 7;
        if (sc > best) {
          best = sc;
          mv = (i << 13) | (l << 10);
        }
      }
      continue;
    }
    for (b = 0; b < 2; b++) {
      for (l = 0; l < 3; l++) {
        a = sd[b ? 0 : 1].c[l];
        p = tot(a);
        for (k = 0; k < a.length; k++) {
          if (!isN(a[k])) continue;
          g = gVal(a, k);
          if (r === 13) {
            v = p + g;
            sc = b
              ? p >= 21 && p <= 26 && v > 26
                ? 480 + p
                : 20
              : v > 26
                ? -520
                : v >= 21
                  ? 320 + v
                  : v * 3;
          } else if (r === 11) {
            v = p - g;
            sc = b
              ? p >= 21 && p <= 26
                ? 430 + p
                : 35
              : p > 26 && v <= 26
                ? 360
                : p >= 21 && p <= 26
                  ? -220
                  : 25;
          } else if (r === 12) {
            sc =
              !b && k === lastN(a) && (a[a.length - 1] & 15) !== 12 ? 55 : -300;
          } else {
            sc = b ? 25 + g * 2 : -300;
          }
          sc += rnd() & 7;
          if (sc > best) {
            best = sc;
            mv = (i << 13) | (b << 12) | (l << 10) | (k + 1);
          }
        }
      }
    }
  }
  return best < -200 ? -1 : mv;
}
