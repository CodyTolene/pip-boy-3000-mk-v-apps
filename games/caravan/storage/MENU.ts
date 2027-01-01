/*
 * CARAVAN - MENU scene (Mk V): the main menu, the bet, the deck, the rules and the reset.
 * The bet (ante, funds, oppFunds) and the opponent (opp) live in CORE.JS, so they stay while other scenes load.
 * argument: { s: screen, e: row } to come back to a row of the main menu from the tutorial or the volume screen.
 * "Fallout Color Modes" (the row before Back) switches between New Vegas (orange text and cards, green for the rest) and Fallout 3
 * (green text and cards, orange for the rest). The Mk V has no Fallout mode of its own, so the game keeps the choice (COLOR.CFG).
 *
 * The scene is cut into 2 files (MENU, MENU1). CORE.ts's run() evals them one
 * after the other inside its own scope, so every name below is shared by all of them. The last piece ends with the scene object.
 */
declare let $a: CaravanSceneArg | undefined;
declare const G: Graphics;
declare const NW: CaravanCore['NW'];
declare const NV: CaravanCore['NV'];
declare let ante: CaravanCore['ante'];
declare let funds: CaravanCore['funds'];
declare let oppFunds: CaravanCore['oppFunds'];
declare const opp: CaravanCore['opp'];
declare const bx: CaravanCore['bx'];
declare const fb: CaravanCore['fb'];
declare const hx: CaravanCore['hx'];
declare const rl: CaravanCore['rl'];
declare const hd: CaravanCore['hd'];
declare const mr: CaravanCore['mr'];
declare const tx: CaravanCore['tx'];
declare const card: CaravanCore['card'];
declare const fl: CaravanCore['fl'];
declare const ld: CaravanCore['ld'];
declare const cfgGet: CaravanCore['cfgGet'];

var a = $a as CaravanMenuArg | undefined;
// screens: 0 main menu, 1 bet, 2 deck, 4 rules, 5 reset
var screen = (a && a.s) || 0,
  sel = (a && a.e) || 0;
var MAIN = [
  'Play Caravan',
  'Tutorial',
  'Rules / Controls',
  'Volume Adjustment',
  'Fallout Color Modes',
  '< Back',
];
function limit(): number {
  return funds < oppFunds ? funds : oppFunds;
}
function broke(): boolean {
  return funds < 10 || oppFunds < 10;
}
function main(): void {
  hd('CARAVAN', 'FALLOUT: NEW VEGAS');
  tx('Opponent: ' + opp, 28, 62, 16, 2, -1);
  rl(20, 214, 74, 3);
  for (let i = 0; i < 6; i++) mr(MAIN[i], 94 + i * 30, i === sel, 40, 214);
  // three cards, as they lie on a caravan table
  card(0x1d, 226, 92, 0);
  card(0x0e, 266, 116, 0);
  card(0x01, 306, 140, 0);
  tx(
    NW
      ? 'Color is off: ' + NW.slice(0, 26)
      : 'Colors: ' + (NV ? 'New Vegas' : 'Fallout 3'),
    28,
    272,
    16,
    2,
    -1,
  );
}
function bet(): void {
  hd('CARAVAN', 'BET');
  bx(16, 54, 384, 130, 3);
  tx(opp + ' has', 32, 70, 16, 2, -1);
  tx(oppFunds + ' caps', 368, 70, 16, 2, 1);
  tx('You have', 32, 92, 16, 2, -1);
  tx(funds + ' caps', 368, 92, 16, 2, 1);
  tx('Your ante', 32, 114, 16, 2, -1);
  tx(ante + ' caps', 368, 114, 16, 2, 1);
  if (funds < 10 || oppFunds < 10) {
    hx(16, 201, 384, 226);
    tx(
      funds < 10
        ? 'Not enough bottle caps to play...CLICK HERE!'
        : 'Opponent has no bottle caps...CLICK HERE!',
      200,
      214,
      16,
      2,
      0,
    );
    return;
  }
  mr('Auto-Match', 154, sel === 0);
  mr('Raise', 184, sel === 1);
  mr('Accept', 214, sel === 2);
  mr('Exit', 244, sel === 3);
}
function deck(): void {
  hd('CARAVAN', 'BUILD DECK');
  bx(16, 54, 384, 130, 3);
  tx('Cards in Deck: 54', 32, 74, 16, 2, -1);
  tx('Total Cards: 54', 32, 110, 16, 2, -1);
  tx('Caravan Deck', 368, 92, 16, 2, 1);
  mr('Play Caravan', 164, sel === 0);
  mr('< Back', 200, sel === 1);
}
function rules(): void {
  const t = [
    'BOTH WHEELS|Turn: scroll menus, cards and targets.',
    'LEFT WHEEL PRESS|Press: open or confirm an action.',
    'NORMAL PLAY|Scroll LEFT past card 1 for tracks.|Card: Play / Discard / Cancel.|Track: Disband Caravan / Cancel.|Face: choose board, then target.|21-26 wins lane; win 2 of 3.|Empty deck + hand = loss.',
  ];
  let y = 58;
  hd('CARAVAN', 'CONTROLS');
  for (let i = 0; i < 3; i++) {
    const l = t[i].split('|');
    tx(l[0], 28, y, 16, 2, -1);
    y += 17;
    for (let k = 1; k < l.length; k++) {
      tx(l[k], 40, y, 16, 2, -1);
      y += 17;
    }
    y += 3;
  }
  mr('< Back', 268, 1);
}
function reset(): void {
  bet();
  fb(40, 66, 360, 196, 0);
  bx(40, 66, 360, 196, 3);
  tx('RESET', 200, 86, 23, 2, 0);
  rl(60, 340, 106, 3);
  hx(70, 130, 330, 166);
  tx('Reset Total Ante', 200, 148, 16, 2, 0);
}
function draw(): void {
  if (screen === 0) main();
  else if (screen === 1) bet();
  else if (screen === 2) deck();
  else if (screen === 5) reset();
  else rules();
  fl();
}
// the volume of the music in the WAV is not the one that is set: the file has to be changed first
function musicNeeds(): number | boolean {
  const c = cfgGet();
  return c[6] && c[7] > 0 && c[7] !== c[8];
}
function go(file: string, text: string): void {
  G.clear();
  tx(text, 200, 150, 16, 2, 0);
  fl();
  ld(file);
}
function play(): void {
  go(musicNeeds() ? 'APPLY.JS' : 'GAME.JS', 'LOADING GAME...');
}
