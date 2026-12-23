/*
 * VOL, piece 2 of 2 (see VOL.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const ps: CaravanCore['ps'];
declare const D: string;
declare const ld: CaravanCore['ld'];
declare const cfgSet: CaravanCore['cfgSet'];
declare const EN: number[];
declare const VL: number[];
declare const PF: string[];
declare const PD: number[];
declare const C: number[];
declare let detail: number;
declare let row: number;
declare let kind: number;
declare let editing: number;
declare let pv: number;
declare let wt: number;
declare let pT: number;
declare let mv: number;
declare function lv(): number;
declare function on(): number;
declare function drawList(): void;
declare function draw(): void;
declare function restoreVol(): void;
declare function stopPv(): void;
declare function u32(s: string, o: number): number;
declare function done(): void;
declare let $r: CaravanScene | 0;

// a card sound: the clip of the bank is copied to a small file that is played
function sfx(): number {
  let f: EspruinoFile | 0 = 0,
    g: EspruinoFile | 0 = 0,
    r: string | Uint8Array | number | undefined,
    o: number,
    n: number,
    c: string | Uint8Array | undefined;
  try {
    f = E.openFile(D + 'CARAVAN_SFX.IDX', 'r');
    f.seek((kind * 16 + lv()) * 8);
    r = f.read(8);
    f.close();
    f = 0;
    o = u32(r as string, 0);
    n = u32(r as string, 4);
    if (n < 94) throw 'empty';
    f = E.openFile(D + 'CARAVAN_SFX.BIN', 'r');
    g = E.openFile(D + 'CARAVAN_SFX_PLAY.WAV', 'w');
    f.seek(o);
    for (r = n; r > 0; ) {
      c = f.read(r > 1024 ? 1024 : r);
      if (!c || !c.length) throw 'read';
      g.write(c);
      r -= c.length;
    }
    f.close();
    g.close();
    f = g = 0;
    Pip.audioStart(D + 'CARAVAN_SFX_PLAY.WAV');
    return Math.ceil(Math.floor((n - 94) / 256) * 31.5625) + 120;
  } catch (e) {
    try {
      f && f.close();
    } catch (x) {}
    try {
      g && g.close();
    } catch (x) {}
    return 0;
  }
}
function wav(): number {
  try {
    mv = 33;
    Pip.setVol(Math.round((mv * lv()) / 15));
    Pip.audioStart(D + PF[kind - 2]);
    return PD[kind - 2];
  } catch (e) {
    restoreVol();
    return 0;
  }
}
function run(): void {
  pT = 0;
  if (!wt) return;
  const t = kind < 2 ? sfx() : wav();
  if (!t) {
    wt = 0;
    draw();
    return;
  }
  wt = 0;
  pv = 1;
  pT = setTimeout(done, t);
  draw();
}
function startPv(): void {
  if (wt || pv || lv() <= 0) return;
  wt = 1;
  draw();
  pT = setTimeout(run, 80);
}
function back(): void {
  stopPv();
  ld('MENU.JS', { e: 3 });
}
function k(d: number): void {
  if (editing) {
    if (d) {
      C[VL[kind]] = Math.max(0, Math.min(15, lv() + (d > 0 ? 1 : -1)));
      cfgSet(C);
      ps(0, 1);
    } else {
      editing = 0;
      cfgSet(C);
      ps(1, 1);
    }
    draw();
    return;
  }
  if (d) {
    const m = detail ? 3 : 5;
    stopPv();
    row += d > 0 ? 1 : -1;
    if (row < 0) row = m;
    if (row > m) row = 0;
    ps(0, 1);
    draw();
    return;
  }
  if (!(detail && row === 2)) ps(1, 1);
  if (!detail) {
    if (row === 5) {
      back();
      return;
    }
    kind = row;
    row = 0;
    detail = 1;
  } else if (row === 0) {
    C[EN[kind]] = on() ? 0 : 1;
    cfgSet(C);
  } else if (row === 1) {
    stopPv();
    editing = 1;
  } else if (row === 2) {
    if (pv || wt) stopPv();
    else {
      startPv();
      return;
    }
  } else {
    stopPv();
    detail = 0;
    row = kind;
  }
  draw();
}
drawList();
$r = { k: k, rm: stopPv };
