/*
 * GAME, piece 3 of 6 (see GAME.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const D: string;
declare const G: Graphics;
declare const RT: CaravanCore['RT'];
declare const GS: CaravanCore['GS'];
declare const bx: CaravanCore['bx'];
declare const fb: CaravanCore['fb'];
declare const tx: CaravanCore['tx'];
declare const cfgGet: CaravanCore['cfgGet'];
declare const LX: number[];
declare const BANK: string;
declare let sd: CaravanSide[];
declare let ti: number;
declare let mode: number;
declare let fbd: number;
declare let fln: number;
declare let fba: number;
declare let gone: number;
declare let acfg: number[];
declare let ab: EspruinoFile | 0;
declare let sb: Uint8Array | 0;
declare let dv: Uint8Array | 0;
declare let ba: number;
declare let pk: number;
declare let pT: number;
declare let lk: number;
declare let ll: number;
declare let aon: number;
declare function tot(a: number[]): number;

// ------------------------------------------------------------ card sounds (the same files and offsets as before)
function aStart(): void {
  if (aon) return;
  aon = 1;
  acfg = cfgGet();
  try {
    sb = new Uint8Array(2560);
    dv = new Uint8Array(sb.buffer, 0, 1536);
    ba = E.getAddressOf(sb.buffer as ArrayBuffer, true);
  } catch (e) {
    sb = dv = 0;
    ba = 0;
  }
  try {
    ab = E.openFile(BANK, 'r');
  } catch (e) {
    ab = 0;
  }
  if (acfg[6] && acfg[7])
    try {
      Pip.audioStart(D + 'LAZY_DAYZ-TIRED.WAV', { repeat: true });
    } catch (e) {}
}
function aFill(kind: number, lv: number): number {
  const n = kind ? 1536 : 2560,
    o = 818700 + (lv - 1) * 4284 + (kind ? 2654 : 0) + 94;
  let p = 0,
    c: string | Uint8Array | undefined | 0,
    m: number;
  if (lk === kind && ll === lv && sb) return 1;
  if (!sb || !ba || !ab) return 0;
  try {
    ab.seek(o);
    while (p < n) {
      m = n - p > 256 ? 256 : n - p;
      c = ab.read(m);
      if (!c || c.length !== m) throw 'read';
      poke8(ba + p, c as string);
      c = 0;
      p += m;
    }
    lk = kind;
    ll = lv;
    return 1;
  } catch (e) {
    lk = -1;
    ll = 0;
    return 0;
  }
}
function aSubmit(): void {
  const k = pk;
  pT = 0;
  if (gone || !aon || k < 0) return;
  if (acfg[6] && acfg[7] && Pip.audioGetFree) {
    try {
      if (Pip.audioGetFree() > (k ? 13354 : 11334)) {
        pT = setTimeout(aSubmit, 8);
        return;
      }
    } catch (e) {}
  }
  pk = -1;
  try {
    Pip.audioStartVar((k ? dv : sb) as Uint8Array, {
      encoding: 'adpcm',
      sampleRate: 16000,
      blockAlign: 256,
      overlap: true,
    });
  } catch (e) {}
}
// kind 0: a card is played, 1: a card is thrown away
function aPlay(kind: number): void {
  const lv = acfg && acfg[kind * 2] ? acfg[kind * 2 + 1] : 0;
  if (gone || !aon || !lv || !aFill(kind, lv)) return;
  pk = kind;
  if (pT) clearTimeout(pT);
  pT = setTimeout(aSubmit, 90);
}
function aIdle(): void {
  aon = 0;
  if (pT) clearTimeout(pT);
  pT = 0;
  pk = -1;
  try {
    Pip.audioStop();
  } catch (e) {}
  try {
    ab && ab.close();
  } catch (e) {}
  ab = sb = dv = 0;
  ba = 0;
  lk = -1;
  ll = 0;
}
// ------------------------------------------------------------ drawing (400 x 300; everything keeps 8 pixels from the edges and out of the rounded corners)
// a small card (in a caravan), 25 x 30: inv is 1 for the card on the cursor
function tile(c: number, x: number, y: number, inv: number): void {
  const r = c & 15,
    f = inv ? 0 : 2;
  if (inv) fb(x, y, x + 21, y + 29, 2);
  else bx(x, y, x + 21, y + 29, 2);
  tx(RT[r], x + 11, y + 9, 16, f, 0, inv ? 2 : 0);
  G.setColor(f).drawImage(r === 14 ? GS[4] : GS[(c >> 4) & 3], x + 5, y + 16);
}
// a caravan: s 0 you (lower row), 1 the CPU (upper row); hl: the cursor is on it; sc: the card marked for a face card
function lane(s: number, i: number, hl: number | boolean, sc: number): void {
  const x = LX[i],
    y = s ? 57 : 125,
    a = sd[s].c[i],
    v = tot(a),
    o = tot(sd[1 - s].c[i]),
    sold = v >= 21 && v <= 26 && (o < 21 || o > 26 || v > o),
    d = sd[s].d[i];
  let st = 0,
    n: number,
    k: number,
    px: number;
  fb(x - 3, y - 3, x + 111, y + 64, 0);
  if (hl) bx(x - 3, y - 3, x + 111, y + 64, 3);
  bx(x, y, x + 108, y + 61, 3);
  tx(String(v), x + 8, y + 13, 23, 2, -1);
  if (sold) {
    fb(x + 56, y + 4, x + 100, y + 21, 2);
    tx('SOLD', x + 78, y + 13, 16, 0, 0, 2);
  } else if (v > 26) tx('BUST', x + 78, y + 13, 16, 2, 0);
  if (d) {
    // an arrow: the direction the caravan goes
    for (k = 0; k < 5; k++)
      fb(
        x + 45 - k,
        d > 0 ? y + 7 + k : y + 21 - k,
        x + 45 + k,
        d > 0 ? y + 7 + k : y + 21 - k,
        3,
      );
  }
  fb(x + 8, y + 24, x + 99, y + 27, 1);
  px = (((v > 30 ? 30 : v) * 92) / 30) | 0;
  if (px) fb(x + 8, y + 24, x + 7 + px, y + 27, v > 26 ? 2 : 3);
  fb(x + 8 + 64 - 1, y + 23, x + 8 + 64, y + 28, 2);
  fb(x + 8 + 80 - 1, y + 23, x + 8 + 80, y + 28, 2);
  if (!a.length) {
    tx('EMPTY', x + 54, y + 46, 16, 2, 0);
    return;
  }
  n = a.length > 4 ? a.length - 4 : 0;
  st = sc >= 0 ? (sc > 1 ? sc - 1 : 0) : n;
  if (st > n) st = n;
  if (st > 0)
    for (k = 0; k < 4; k++) fb(x + 3 + k, y + 45 - k, x + 3 + k, y + 45 + k, 3);
  for (k = st; k < a.length && k < st + 4; k++) {
    tile(a[k], x + 9 + (k - st) * 24, y + 30, 0);
    if (k === sc)
      bx(x + 7 + (k - st) * 24, y + 28, x + 32 + (k - st) * 24, y + 61, 3);
  }
}
function lanes(): void {
  const fc = mode === 4;
  for (let i = 0; i < 3; i++) {
    lane(1, i, 0, fc && fbd && i === fln ? fba : -1);
    lane(
      0,
      i,
      (mode === 2 && i === ti) || ((mode === 5 || mode === 6) && i === ti),
      fc && !fbd && i === fln ? fba : -1,
    );
  }
}
