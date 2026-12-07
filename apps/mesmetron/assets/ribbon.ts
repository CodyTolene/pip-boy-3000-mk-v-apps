// @ts-nocheck Legacy JavaScript source; remove this line to type-check it.
// =============================================================================
//  Name: Mesmetron, "ribbon" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// A short Lissajous ribbon chasing itself around the screen.
// Variants speed it up and change its path.
(function (M) {
  const G = M.G;
  const CX = 200,
    CY = 160;
  const px = new Float32Array(4),
    py = new Float32Array(4);
  let variant = 0,
    tick = 0;

  M.mod = {
    init: function (v) {
      variant = v;
      tick = 0;
    },
    draw: function () {
      'ram';
      const t = (tick / 26) * (1 + variant * 0.6),
        nx = CX + 192 * Math.sin((3.1 + variant * 0.4) * t + Math.sin(t / 4.7)),
        ny = CY + 151 * Math.sin((2.3 + variant * 0.3) * t);
      if (tick > 10)
        G.setColor(0).drawLineAA(px[3] | 0, py[3] | 0, px[2] | 0, py[2] | 0);
      px[3] = px[2];
      py[3] = py[2];
      px[2] = px[1];
      py[2] = py[1];
      px[1] = px[0];
      py[1] = py[0];
      px[0] = nx;
      py[0] = ny;
      G.setColor(3).drawLineAA(px[0] | 0, py[0] | 0, px[1] | 0, py[1] | 0);
      tick++;
    },
  };
})(Pip.MSM);
