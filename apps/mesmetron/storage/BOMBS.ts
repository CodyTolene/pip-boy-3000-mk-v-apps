// =============================================================================
//  Name: Mesmetron, "bombs" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Bombs falling at a slant across a plain black screen, nose first, from the
// top right toward the bottom left. Every bomb is the same shape and size;
// each falls at its own speed, so some overtake others and they can pass
// over one another.
// Variants: a heavy barrage (more bombs, faster) to start, then a light drop
// and a steady drop.
// See web.js for how a screensaver file works.
(function (M: MesmetronApi): void {
  const G = M.G,
    R = M.rnd;
  const MAX = 30;
  const COUNT = new Uint8Array([17, 23, 30]),
    SPEED = new Float32Array([0.8, 1, 1.3]);
  // Direction of fall: 50 degrees from straight down, toward the left
  const DX = -0.766,
    DY = 0.643;
  // The bomb is drawn once into a small SW x SH image at the fall angle, then
  // stamped for every bomb each frame. K sets its length (20 * K pixels).
  const SW = 48,
    SH = 44,
    HX = SW / 2,
    HY = SH / 2,
    K = 2.1;
  // Bombs come in along the top edge or down the right edge: a start x
  // across 0..SPAN (just above the top) covers both, as they drift left.
  const SPAN = 400 + Math.round(((320 + SH) * -DX) / DY);
  const bx = new Float32Array(MAX),
    by = new Float32Array(MAX),
    bv = new Float32Array(MAX);
  let n = 12,
    sp = 1,
    img: GraphicsImageObject | undefined;

  // Shape is given along the bomb: u runs from the tail (-10) to the nose
  // (+10), v across it.
  function makeSprite(): void {
    const g = Graphics.createArrayBuffer(SW, SH, 2, { msb: true });
    function pts(a: number[]): number[] {
      const o: number[] = [];
      for (let i = 0; i < a.length; i += 2) {
        const u = a[i] * K,
          v = a[i + 1] * K;
        o.push(HX + u * DX + v * DY, HY + u * DY - v * DX);
      }
      return o;
    }
    // cylinder body: straight sides, a rounded nose and a slightly rounded back
    const body: number[] = [];
    let k: number, t: number;
    for (k = 0; k <= 8; k++) {
      t = (k * Math.PI) / 8 - Math.PI / 2;
      body.push(6 + 4 * Math.cos(t), 3.1 * Math.sin(t));
    }
    for (k = 0; k <= 8; k++) {
      t = (k * Math.PI) / 8 + Math.PI / 2;
      body.push(-2.5 + 1.5 * Math.cos(t), 3.1 * Math.sin(t));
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
    img = g.asImage('object') as GraphicsImageObject;
    img.transparent = 0;
    // Draw the image's own colors 0-3 as they are. Without a palette a 2bpp
    // image is shaded between the background and the current foreground
    // color, which comes out black when the menu left the color at 0.
    img.palette = new Uint16Array([0, 1, 2, 3]);
  }

  // Puts bomb i back in at the top or right edge with a new speed
  function drop(i: number): void {
    bx[i] = R(SPAN);
    by[i] = -HY - R(40);
    bv[i] = (1 + R(15) / 10) * sp;
  }

  M.mod = {
    init: function (v: number): void {
      if (!img) makeSprite();
      // Start on the heavy barrage: the launcher's first variant (0) is the
      // heavy one, then light, then steady.
      v = (v + 2) % 3;
      n = COUNT[v];
      sp = SPEED[v];
      for (let i = 0; i < n; i++) {
        drop(i);
        // start part of the way through the fall, spread over the screen
        const d = R(400);
        bx[i] += DX * d;
        by[i] += DY * d;
      }
    },
    draw: function (): void {
      'ram';
      G.clear();
      for (let i = 0; i < n; i++) {
        bx[i] += DX * bv[i];
        by[i] += DY * bv[i];
        // gone off the left or the bottom: drop it again
        if (bx[i] < -HX || by[i] > 320 + HY) drop(i);
        G.drawImage(img!, (bx[i] - HX) | 0, (by[i] - HY) | 0);
      }
    },
  };
})((Pip as MesmetronPip).MSM!);
