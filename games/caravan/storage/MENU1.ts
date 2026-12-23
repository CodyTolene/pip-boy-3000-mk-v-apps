/*
 * MENU, piece 2 of 2 (see MENU.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const ps: CaravanCore['ps'];
declare const cmToggle: CaravanCore['cmToggle'];
declare let ante: CaravanCore['ante'];
declare let funds: CaravanCore['funds'];
declare let oppFunds: CaravanCore['oppFunds'];
declare const ld: CaravanCore['ld'];
declare const bye: CaravanCore['bye'];
declare let screen: number;
declare let sel: number;
declare function limit(): number;
declare function broke(): boolean;
declare function draw(): void;
declare function go(file: string, text: string): void;
declare function play(): void;
declare let $r: CaravanScene | 0;

// both wheels scroll the menus (the left wheel counts down as positive here, the top wheel counts right as positive)
function k(d: number): void {
  let n: number;
  if (d) {
    n =
      screen === 0
        ? 6
        : screen === 1
          ? broke()
            ? 1
            : 4
          : screen === 2
            ? 2
            : 1;
    sel += d > 0 ? 1 : -1;
    if (sel < 0) sel = n - 1;
    if (sel >= n) sel = 0;
    ps(0);
    if (n > 1) draw();
    return;
  }
  // no select sound just before the game or the volume screen: the card sounds are 16 kHz and the cue would overlap them
  if (!((screen === 2 && sel === 0) || (screen === 0 && sel === 3))) ps(1);
  if (screen === 0) {
    if (sel === 0) {
      screen = 1;
      sel = 0;
    } else if (sel === 1) {
      go('TUT.JS', 'LOADING TUTORIAL...');
      return;
    } else if (sel === 2) {
      screen = 4;
      sel = 0;
    } else if (sel === 3) {
      ld('VOL.JS');
      return;
    } else if (sel === 4) cmToggle();
    else {
      bye();
      return;
    }
  } else if (screen === 1) {
    if (broke()) {
      screen = 5;
      sel = 0;
    } else if (sel === 0) ante = Math.min(50, limit());
    else if (sel === 1) {
      if (ante >= limit()) ante = 10;
      else ante = Math.min(ante + 10, limit());
    } else if (sel === 2) {
      if (ante < 10 || ante > limit()) {
        draw();
        return;
      }
      screen = 2;
      sel = 0;
    } else {
      screen = 0;
      sel = 0;
    }
  } else if (screen === 5) {
    funds = oppFunds = 500;
    ante = Math.min(50, limit());
    screen = 1;
    sel = 0;
  } else if (screen === 2) {
    if (sel === 0) {
      play();
      return;
    }
    screen = 1;
    sel = 2;
  } else {
    screen = 0;
    sel = 2;
  }
  draw();
}
draw();
$r = {
  k: k,
  rm: function (): void {
    // nothing to take down
  },
};
