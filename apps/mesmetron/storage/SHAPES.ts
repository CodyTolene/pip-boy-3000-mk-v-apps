// =============================================================================
//  Name: Mesmetron, "shapes" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// A big rotating 3D wireframe.
// Variants: tetrahedron, cube, octahedron.
(function (M: MesmetronApi): void {
  const G = M.G;
  const CX = 200,
    CY = 160,
    DIST = 3.5,
    SCALE = 180;
  // Vertices as x,y,z triples; edges as vertex index pairs
  const SHAPES: MesmetronShape[] = [
    {
      v: new Int8Array([1, 1, 1, 1, -1, -1, -1, 1, -1, -1, -1, 1]),
      e: new Uint8Array([0, 1, 0, 2, 0, 3, 1, 2, 1, 3, 2, 3]),
    },
    {
      v: new Int8Array([
        -1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1,
        1, -1, 1, 1,
      ]),
      e: new Uint8Array([
        0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7,
      ]),
    },
    {
      v: new Float32Array([
        0, -1.5, 0, 0, 1.5, 0, 1.5, 0, 0, -1.5, 0, 0, 0, 0, 1.5, 0, 0, -1.5,
      ]),
      e: new Uint8Array([
        0, 2, 0, 3, 0, 4, 0, 5, 1, 2, 1, 3, 1, 4, 1, 5, 2, 4, 4, 3, 3, 5, 5, 2,
      ]),
    },
  ];
  // Projected points for this frame and the last (8 = most vertices)
  const curX = new Float32Array(8),
    curY = new Float32Array(8),
    prevX = new Float32Array(8),
    prevY = new Float32Array(8);
  let shape = SHAPES[0],
    tick = 0,
    drawn = 0;

  function lines(sx: Float32Array, sy: Float32Array): void {
    'ram';
    const e = shape.e;
    for (let i = 0; i < e.length; i += 2)
      G.drawLine(
        sx[e[i]] | 0,
        sy[e[i]] | 0,
        sx[e[i + 1]] | 0,
        sy[e[i + 1]] | 0,
      );
  }

  M.mod = {
    init: function (v: number): void {
      shape = SHAPES[v % 3];
      tick = drawn = 0;
    },
    draw: function (): void {
      'ram';
      if (drawn) {
        G.setColor(0);
        lines(prevX, prevY);
      }
      const ax = tick * 0.025,
        ay = tick * 0.033,
        az = tick * 0.018,
        xc = Math.cos(ax),
        xs = Math.sin(ax),
        yc = Math.cos(ay),
        ys = Math.sin(ay),
        zc = Math.cos(az),
        zs = Math.sin(az),
        V = shape.v,
        n = V.length / 3;
      for (let i = 0; i < n; i++) {
        const x = V[i * 3],
          y = V[i * 3 + 1],
          z = V[i * 3 + 2];
        // Rotate about X, then Y, then Z
        const y1 = y * xc - z * xs,
          z1 = y * xs + z * xc,
          x2 = x * yc + z1 * ys,
          z2 = -x * ys + z1 * yc,
          x3 = x2 * zc - y1 * zs,
          y3 = x2 * zs + y1 * zc,
          f = SCALE / (z2 + DIST); // perspective
        curX[i] = CX + x3 * f;
        curY[i] = CY + y3 * f;
      }
      G.setColor(3);
      lines(curX, curY);
      prevX.set(curX);
      prevY.set(curY);
      drawn = 1;
      tick++;
    },
  };
})((Pip as MesmetronPip).MSM!);
