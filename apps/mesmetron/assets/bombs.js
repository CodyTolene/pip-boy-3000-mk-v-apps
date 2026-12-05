// =============================================================================
//  Name: Mesmetron, "bombs" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Bombs falling at a slant across a plain black screen, nose first, from the
// top right toward the bottom left. Every bomb is the same shape and size;
// each falls at its own speed, so some overtake others and they can pass
// over one another.
// Variants: a light drop, a steady drop, a heavy barrage (more bombs, faster).
// See web.js for how a screensaver file works.
(function (M) {
  const G = M.G,
    R = M.rnd;
  const MAX = 50;
  const COUNT = new Uint8Array([25, 35, 50]),
    SPEED = new Float32Array([0.8, 1, 1.3]);
  // Direction of fall: 50 degrees from straight down, toward the left
  const DX = -0.766,
    DY = 0.643;
  // The bomb is drawn once into a small SW x SH image at the fall angle, then
  // stamped for every bomb each frame. K sets its length (20 * K pixels).
  const SW = 24,
    SH = 22,
    HX = SW / 2,
    HY = SH / 2,
    K = 1.05;
  // Bombs come in along the top edge or down the right edge: a start x
  // across 0..SPAN (just above the top) covers both, as they drift left.
  const SPAN = 400 + Math.round(((300 + SH) * -DX) / DY);
  const bx = new Float32Array(MAX),
    by = new Float32Array(MAX),
    bv = new Float32Array(MAX);
  let n = 25,
    sp = 1,
    img;

  // Shape is given along the bomb: u runs from the tail (-10) to the nose
  // (+10), v across it.
  function makeSprite() {
    const g = Graphics.createArrayBuffer(SW, SH, 2, { msb: true });
    function pts(a) {
      const o = [];
      for (let i = 0; i < a.length; i += 2) {
        const u = a[i] * K,
          v = a[i + 1] * K;
        o.push(HX + u * DX + v * DY, HY + u * DY - v * DX);
      }
      return o;
    }
    // oval body, rounded at both ends
    const body = [];
    for (let k = 0; k < 20; k++) {
      const t = (k * Math.PI) / 10;
      body.push(3 + 7 * Math.cos(t), 3.4 * Math.sin(t));
    }
    g.setColor(2)
      .fillPoly(pts(body))
      // narrow neck behind the body
      .fillPoly(pts([-3.5, -1.4, -6.5, -1.4, -6.5, 1.4, -3.5, 1.4]))
      // boxy tail fin, flaring out from the neck with a square end
      .fillPoly(
        pts([-6, -1.6, -7.4, -3.3, -10, -3.3, -10, 3.3, -7.4, 3.3, -6, 1.6]),
      );
    // a darker spot on the nose
    const b = pts([8.2, 0]);
    g.setColor(1).setPixel(b[0], b[1]);
    img = g.asImage('object');
    img.transparent = 0;
  }

  // Puts bomb i back in at the top or right edge with a new speed
  function drop(i) {
    bx[i] = R(SPAN);
    by[i] = -HY - R(40);
    bv[i] = (1 + R(15) / 10) * sp;
  }

  M.mod = {
    init: function (v) {
      if (!img) makeSprite();
      n = COUNT[v];
      sp = SPEED[v];
      for (let i = 0; i < n; i++) {
        drop(i);
        // start part of the way through the fall, spread over the screen
        const d = R(380);
        bx[i] += DX * d;
        by[i] += DY * d;
      }
    },
    draw: function () {
      'ram';
      G.clear();
      for (let i = 0; i < n; i++) {
        bx[i] += DX * bv[i];
        by[i] += DY * bv[i];
        // gone off the left or the bottom: drop it again
        if (bx[i] < -HX || by[i] > 300 + HY) drop(i);
        G.drawImage(img, (bx[i] - HX) | 0, (by[i] - HY) | 0);
      }
    },
  };
})(Pip.MSM);
