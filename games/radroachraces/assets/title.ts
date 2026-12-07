// @ts-nocheck Legacy JavaScript source; remove this line to type-check it.
// =============================================================================
//  Name: Radroach Races
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Radroach-Races-3000a
// =============================================================================
//  File: title.js (scene)
//  Description: Draws the title screen using the full-screen titleimg.bin
//  bitmap as the backdrop, with a map selector box on top. Both wheels
//  scroll through Random Map + Maps 1-20, wrapping in both directions, and a
//  press on either wheel launches a race on the selected map.
// =============================================================================

(function (R) {
  const G = R.G;
  let selected = 0; // 0 = Random Map, 1-20 = Map 1-20

  function drawSelector() {
    G.setColor(0)
      .fillRect(90, 204, 310, 236)
      .setColor(3)
      .drawRect(92, 206, 308, 234);
    G.setFontMonofonto18()
      .setFontAlign(-1, 0)
      .drawString('<', 104, 221)
      .setFontAlign(1, 0)
      .drawString('>', 296, 221)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString(
        selected === 0
          ? 'Random Map'
          : 'Map ' + (selected < 10 ? '0' + selected : selected),
        200,
        222,
      );
    R.dirty = 1;
  }

  // Text on a black strip so it reads over the art
  function label(s, y, col) {
    G.setFontMonofonto16();
    const w = G.stringWidth(s) / 2 + 4;
    G.setColor(0).fillRect(200 - w, y - 10, 200 + w, y + 9);
    G.setColor(col).setFontAlign(0, 0).drawString(s, 200, y);
  }

  function onKnob(dir) {
    if (!dir) {
      Pip.audioStart(R.path + 'bugle.wav');
      return R.go(R.scenes.RACE, { mapId: selected });
    }
    selected = (selected + dir + 21) % 21;
    Pip.audioStart(R.path + 'flap.wav');
    drawSelector();
  }

  Pip.audioStart(R.path + 'flap.wav');

  // 400x300 2bpp image streamed straight into the screen buffer
  try {
    const f = E.openFile(R.path + 'titleimg.bin', 'r'),
      a = new Uint8Array(G.buffer);
    let o = 0,
      b = f.read(2048);
    while (b) {
      a.set(b, o);
      o += b.length;
      b = f.read(2048);
    }
    f.close();
  } catch (e) {
    G.clear();
  }

  G.setFontMonofonto16()
    .setFontAlign(1, -1)
    .setColor(2)
    .drawString('v1.0.0', 366, 12);
  drawSelector();
  label('SELECT A MAP, PRESS LEFT WHEEL TO RACE!', 253, 3);
  label('Art by The Nuka Lounge', 276, 1);

  R.scene = {
    // Left wheel: up = previous map; right wheel: right = next map
    knob1: (dir) => onKnob(-dir),
    knob2: onKnob,
    remove: function () {},
  };
})(Pip.RR);
