// =============================================================================
//  Name: Mesmetron, "bombs" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Bombs falling at a slant across a plain black screen, nose first, from the
// top right toward the bottom left. Every bomb is the same shape and size;
// each falls at its own speed, so some overtake others and they can pass
// over one another. Where two bombs overlap, the shared part is one shade
// darker; where three or more overlap, two shades darker (never black).
// Variants: a heavy barrage (more bombs, faster) to start, then a light drop
// and a steady drop.
// See web.js for how a screensaver file works.
(function (M) {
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
  // Two bombs can only touch when they are less than a bomb's length apart
  // along the fall, and less than its widest width (the tail fin) across it.
  const LEN = 20 * K + 2,
    WID = 6.6 * K + 2;
  // Shades: a lone bomb, two overlapping, three or more overlapping
  const ONE = 3,
    TWO = 2,
    THREE = 1;
  // Bombs come in along the top edge or down the right edge: a start x
  // across 0..SPAN (just above the top) covers both, as they drift left.
  const SPAN = 400 + Math.round(((320 + SH) * -DX) / DY);
  const bx = new Float32Array(MAX),
    by = new Float32Array(MAX),
    bv = new Float32Array(MAX);
  // whole-pixel top left corner of each bomb's sprite this frame
  const px = new Int16Array(MAX),
    py = new Int16Array(MAX);
  // bombs in order of px, left to right
  const ord = new Uint8Array(MAX);
  let n = 12,
    sp = 1;
  // img: the bomb. out: 1 everywhere outside the bomb, for cutting it out.
  // S: scratch image where the shared part of overlapping bombs is worked out.
  let img, out, S, simg;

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
    // cylinder body: straight sides, a rounded nose and a slightly rounded back
    const body = [];
    let k, t;
    for (k = 0; k <= 8; k++) {
      t = (k * Math.PI) / 8 - Math.PI / 2;
      body.push(6 + 4 * Math.cos(t), 3.1 * Math.sin(t));
    }
    for (k = 0; k <= 8; k++) {
      t = (k * Math.PI) / 8 + Math.PI / 2;
      body.push(-2.5 + 1.5 * Math.cos(t), 3.1 * Math.sin(t));
    }
    g.setColor(ONE)
      .fillPoly(pts(body))
      // narrow neck behind the body
      .fillPoly(pts([-3.5, -1.4, -6.5, -1.4, -6.5, 1.4, -3.5, 1.4]))
      // boxy tail fin, flaring out from the neck with a square end
      .fillPoly(
        pts([-6, -1.6, -7.4, -3.3, -10, -3.3, -10, 3.3, -7.4, 3.3, -6, 1.6]),
      );
    // a darker spot on the nose
    const b = pts([8.2, 0]);
    g.setColor(ONE - 1).setPixel(b[0], b[1]);
    img = g.asImage('object');
    img.transparent = 0;
    // Draw the image's own colors 0-3 as they are. Without a palette a 2bpp
    // image is shaded between the background and the current foreground
    // color, which comes out black when the menu left the color at 0.
    img.palette = new Uint16Array([0, 1, 2, 3]);

    // The outside of the bomb: start all 1, then stamp the bomb on as 0
    const m = Graphics.createArrayBuffer(SW, SH, 1, { msb: true });
    m.setColor(1).fillRect(0, 0, SW - 1, SH - 1);
    m.drawImage(
      {
        width: SW,
        height: SH,
        bpp: 2,
        buffer: img.buffer,
        transparent: 0,
        palette: new Uint16Array([0, 0, 0, 0]),
      },
      0,
      0,
    );
    out = m.asImage('object');
    // only the outside (1) is drawn, and it is drawn as 0
    out.transparent = 0;
    out.palette = new Uint16Array([0, 0]);

    S = Graphics.createArrayBuffer(SW, SH, 2, { msb: true });
    simg = S.asImage('object');
    simg.transparent = 0;
    simg.palette = new Uint16Array([0, 1, 2, 3]);
  }

  // Could bombs a and b be touching?
  function near(a, b) {
    const dx = px[b] - px[a],
      dy = py[b] - py[a];
    if (dy >= SH || dy <= -SH) return false;
    const u = dx * DX + dy * DY,
      v = dx * DY - dy * DX;
    return u < LEN && u > -LEN && v < WID && v > -WID;
  }

  // Paints the part that bombs a, b (and c, if c >= 0) all cover in shade col
  function shade(col, a, b, c) {
    let x0 = Math.max(px[a], px[b]),
      y0 = Math.max(py[a], py[b]);
    let x1 = Math.min(px[a], px[b]) + SW,
      y1 = Math.min(py[a], py[b]) + SH;
    if (c >= 0) {
      x0 = Math.max(x0, px[c]);
      y0 = Math.max(y0, py[c]);
      x1 = Math.min(x1, px[c] + SW);
      y1 = Math.min(y1, py[c] + SH);
    }
    if (x1 <= x0 || y1 <= y0) return;
    // fill the boxes' shared area, then cut away whatever is outside each bomb
    S.clear()
      .setColor(col)
      .fillRect(0, 0, x1 - x0 - 1, y1 - y0 - 1);
    S.drawImage(out, px[a] - x0, py[a] - y0);
    S.drawImage(out, px[b] - x0, py[b] - y0);
    if (c >= 0) S.drawImage(out, px[c] - x0, py[c] - y0);
    G.drawImage(simg, x0, y0);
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
        ord[i] = i;
      }
    },
    draw: function () {
      'ram';
      let i, j, k, a, b, c, x, pass;
      G.clear();
      for (i = 0; i < n; i++) {
        bx[i] += DX * bv[i];
        by[i] += DY * bv[i];
        // gone off the left or the bottom: drop it again
        if (bx[i] < -HX || by[i] > 320 + HY) drop(i);
        px[i] = (bx[i] - HX) | 0;
        py[i] = (by[i] - HY) | 0;
        G.drawImage(img, px[i], py[i]);
      }
      // Keep the bombs sorted left to right. They barely change order from
      // one frame to the next, so this is quick.
      for (i = 1; i < n; i++) {
        a = ord[i];
        x = px[a];
        for (j = i - 1; j >= 0 && px[ord[j]] > x; j--) ord[j + 1] = ord[j];
        ord[j + 1] = a;
      }
      // Darken where two bombs overlap, then darker again where three do.
      // Every pair goes first, so no pair is painted over a three. Only
      // bombs less than a sprite's width apart need checking.
      for (pass = 0; pass < 2; pass++) {
        for (i = 0; i < n; i++) {
          a = ord[i];
          for (j = i + 1; j < n; j++) {
            b = ord[j];
            if (px[b] - px[a] >= SW) break;
            if (!near(a, b)) continue;
            if (!pass) {
              shade(TWO, a, b, -1);
              continue;
            }
            for (k = j + 1; k < n; k++) {
              c = ord[k];
              if (px[c] - px[a] >= SW) break;
              if (near(a, c) && near(b, c)) shade(THREE, a, b, c);
            }
          }
        }
      }
    },
  };
})(Pip.MSM);
