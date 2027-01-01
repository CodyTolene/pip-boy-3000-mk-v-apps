/*
 * GAME, piece 6 of 6 (see GAME.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const ps: CaravanCore['ps'];
declare const fl: CaravanCore['fl'];
declare let sd: CaravanSide[];
declare let hi: number;
declare let ti: number;
declare let mode: number;
declare let sel: number;
declare let fbd: number;
declare let fcu: number;
declare let msg: string;
declare let turn: number;
declare let fin: number;
declare let ready: number;
declare let gone: number;
declare let t1: number;
declare let t2: number;
declare function aIdle(): void;
declare function lanes(): void;
declare function hand(): void;
declare function popup(): void;
declare function all(): void;
declare function begin(): void;
declare function bad(m: string): void;
declare function nextLane(card: number, f: number, s: number): number;
declare function cards(b: number): number;
declare function target(): void;
declare function press(): void;
declare let $r: CaravanScene | 0;

function turnKnob(d: number): void {
  const n = sd[0].h.length,
    s = d > 0 ? 1 : -1;
  let l: number;
  if (mode === 0) {
    if (!n) return;
    if (d < 0 && hi === 0) {
      mode = 5;
      ti = 2;
      msg = 'YOUR TURN';
      ps(0, 1);
      all();
      return;
    }
    if (d > 0 ? hi >= n - 1 : 0) return;
    hi += s;
    ps(0, 1);
    hand();
    fl();
  } else if (mode === 1 || mode === 3 || mode === 6) {
    sel += s;
    if (sel < 0) sel = mode === 6 ? 1 : 2;
    if (sel > (mode === 6 ? 1 : 2)) sel = 0;
    ps(0, 1);
    popup();
    fl();
  } else if (mode === 5) {
    if (d > 0) {
      if (ti < 2) ti++;
      else {
        mode = 0;
        ti = 0;
        hi = 0;
        msg = 'YOUR TURN';
        ps(0, 1);
        all();
        return;
      }
    } else if (ti > 0) ti--;
    else return;
    ps(0, 1);
    lanes();
    fl();
  } else if (mode === 2) {
    l = nextLane(sd[0].h[hi], ti + s, s);
    if (l < 0 || l > 2) {
      mode = 1;
      sel = 0;
      ti = 0;
      msg = 'YOUR TURN';
      ps(0, 1);
      all();
      return;
    }
    ti = l;
    ps(0, 1);
    lanes();
    fl();
  } else if (mode === 4) {
    l = cards(fbd);
    if (!l) {
      bad('INVALID TARGET');
      return;
    }
    fcu += s;
    if (fcu < 0) fcu = l - 1;
    if (fcu >= l) fcu = 0;
    target();
    ps(0, 1);
    lanes();
    fl();
  }
}
// ------------------------------------------------------------ wheels
function key(d: number): void {
  if (!ready || fin || turn) return;
  if (!d) press();
  else turnKnob(d);
}
function rm(): void {
  gone = 1;
  ready = 0;
  if (t1) clearTimeout(t1);
  if (t2) clearTimeout(t2);
  t1 = t2 = 0;
  aIdle();
  sd = 0 as never;
}
begin();
$r = { k: key, rm: rm };
