/*
 * CARAVAN - VOLUME scene (Mk V): sound on/off and level for the card sound, the discard sound, the bottle caps, the win sound and the music,
 * with a preview of each. Saved in VOLUME_SOUND.CFG after every change (see cfgGet in CORE.JS).
 *
 * The scene is cut into 2 files (VOL, VOL1). CORE.ts's run() evals them one
 * after the other inside its own scope, so every name below is shared by all of them. The last piece ends with the scene object.
 */
declare const fb: CaravanCore['fb'];
declare const rl: CaravanCore['rl'];
declare const hd: CaravanCore['hd'];
declare const mr: CaravanCore['mr'];
declare const tx: CaravanCore['tx'];
declare const fl: CaravanCore['fl'];
declare const cfgGet: CaravanCore['cfgGet'];

var EN = [0, 2, 4, 9, 6],
  VL = [1, 3, 5, 10, 7],
  TT = [
    'PLAYING CARD SOUND',
    'DISCARD SOUND',
    'BOTTLE CAP',
    'GAME OVER WIN',
    'Lazy Day - Tired',
  ],
  LS = [
    'Playing Card',
    'Discard',
    'Bottle Cap',
    'Game Over Win',
    'Lazy Day - Tired',
    '< Back',
  ],
  PF = [
    'BOTTLE_CAP_PREVIEW.WAV',
    'GAME_OVER_WIN.WAV',
    'LAZY_DAYS-TIRED_PREVIEW.WAV',
  ],
  PD = [2050, 1650, 7680],
  CR = [
    'Sound Effect|by Alex from Pixabay',
    'Sound Effect|by Alex from Pixabay',
    'Sound Distributed From|Wand Company PIP-BOY 3000',
    'Sound Distributed From|Wand Company MK V (TV Series) PIP-BOY',
    'Music|by Geoff Harvey from Pixabay',
  ],
  C = cfgGet();
var detail = 0,
  row = 0,
  kind = 0,
  editing = 0,
  pv = 0,
  wt = 0,
  pT = 0,
  mv = -1;
function lv(): number {
  return C[VL[kind]];
}
function on(): number {
  return C[EN[kind]];
}
function drawList(): void {
  hd('VOLUME ADJUSTMENT', '');
  tx('SOUND EFFECTS - Will Be Applied In-Game', 24, 60, 16, 2, -1);
  rl(20, 380, 70, 3);
  tx('BACKGROUND MUSIC - Will Be Applied In-Game', 24, 204, 16, 2, -1);
  rl(20, 380, 214, 3);
  for (let i = 0; i < 6; i++) {
    const y = i < 4 ? 90 + i * 28 : i === 4 ? 236 : 266;
    mr(LS[i], y, i === row);
    if (i < 5)
      tx(
        C[EN[i]] ? 'ON  ' + C[VL[i]] : 'OFF',
        364,
        y,
        16,
        i === row ? 0 : 2,
        1,
        i === row ? 3 : 0,
      );
  }
  fl();
}
function drawDetail(): void {
  hd('VOLUME', TT[kind]);
  mr(
    (kind === 4 ? 'Music: ' : 'Sound: ') + (on() ? 'ON' : 'OFF'),
    76,
    row === 0,
  );
  mr(editing ? 'Volume: < ' + lv() + ' >' : 'Volume: ' + lv(), 108, row === 1);
  // the level: 15 bars, bright up to the level (inside the row)
  for (let i = 0; i < 15; i++) {
    if (row === 1)
      fb(200 + i * 10, i < lv() ? 114 - i : 114, 206 + i * 10, 115, 0); // on the bar: black bars
    else fb(200 + i * 10, 114 - i, 206 + i * 10, 115, i < lv() ? 3 : 1);
  }
  mr(
    pv ? 'Preview: PLAYING' : wt ? 'Preview: WAIT' : 'Preview: PLAY',
    140,
    row === 2,
  );
  mr('< Back', 172, row === 3);
  const cr = CR[kind].split('|');
  tx(cr[0], 200, 214, 16, 2, 0);
  tx(cr[1], 200, 234, 16, 2, 0);
  if (editing)
    tx('Turn a wheel to adjust. Press to finish.', 200, 266, 16, 2, 0);
  fl();
}
function draw(): void {
  if (detail) drawDetail();
  else drawList();
}
function restoreVol(): void {
  if (mv < 0) return;
  try {
    Pip.setVol(mv);
  } catch (e) {}
  mv = -1;
}
function stopPv(): void {
  if (pT) clearTimeout(pT);
  pT = 0;
  if (pv) {
    try {
      Pip.audioStop();
    } catch (e) {}
  }
  restoreVol();
  pv = wt = 0;
}
function u32(s: string, o: number): number {
  return (
    (s.charCodeAt(o) & 255) +
    ((s.charCodeAt(o + 1) & 255) << 8) +
    ((s.charCodeAt(o + 2) & 255) << 16) +
    (s.charCodeAt(o + 3) & 255) * 16777216
  );
}
function done(): void {
  pT = 0;
  try {
    Pip.audioStop();
  } catch (e) {}
  restoreVol();
  pv = wt = 0;
  draw();
}
