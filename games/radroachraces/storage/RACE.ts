// =============================================================================
//  Name: Radroach Races
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Radroach-Races-3000a
// =============================================================================
//  File: race.js (scene)
//  Description: Runs a single race on the map chosen at the title screen
//  (or a random one). Counts down the betting timer, simulates the roaches
//  until one reaches the mutfruit, then waits for the left wheel press to
//  return to the title screen.
//
//  Everything on the 3000a track (arena, walls, mutfruit, roach size and
//  speed) is scaled by the same 0.83 to fit the Mk V screen, so the races
//  play out the same way. The scaled maps are in maps.js.
// =============================================================================

(function (R: RadroachRacesShared): void {
  const G = R.G,
    params = R.params,
    rnd = R.rnd;
  const drawLineCached = G.drawLine.bind(G);
  const fillRectCached = G.fillRect.bind(G);
  const drawImageCached = G.drawImage.bind(G);
  const drawCircleCached = G.drawCircle.bind(G);
  const drawRectCached = G.drawRect.bind(G);
  const drawPolyCached = G.drawPoly.bind(G);

  const S = 0.83; // 3000a -> Mk V scale

  // Arena border (the 3000a's 18,18 - 465,298, scaled)
  const BL = 14,
    BT = 26,
    BR = 385,
    BB = 258;

  // Asset files
  const SFX = {
    FLAP: R.path + 'flap.wav',
    WINNER: R.path + 'winner.wav',
  };

  // Winner overlay art, keyed by roach id (matches the id assignments
  // used for hitbox shapes in drawRoachShape()).
  const WINNER_IMG: Record<number, string> = {
    1: 'circlew.bin',
    2: 'trianglew.bin',
    3: 'deltaw.bin',
    4: 'squarew.bin',
    5: 'diamondw.bin',
  };

  const dirty = new Int16Array(20);

  // params.mapId comes from the title screen selector:
  // 0 = Random Map, 1-20 = a specific map (1-based).

  const ROACH_SPEED = 4 * S; // Speed of roach in pixels per frame
  const ROACH_WALL_SPEED = 4 * S; // Speed after wall bounces
  const MIN_V = 1.5 * S; // Least speed away from a border after a bounce

  // Game States: COUNTDOWN -> RACING -> GAMEOVER
  let gameState = 'COUNTDOWN';
  let winnerId = -1;
  let countdownValue = 5;
  let countdownNext = 0;
  let currentMapId = 0;

  let trackWalls: Int16Array | null = new Int16Array(0);

  // Mutfruit: 15x15 drawn, 13x13 for the win check (18 and 16 on the 3000a)
  let goalPos = { x: 0, y: 0, w: 15, h: 15, hitW: 13, hitH: 13 };
  let radroaches: RadroachRacesRoach[] | null = [];

  let trackDirty = 1;
  let lastFlapTime = 0;
  let roachImage: GraphicsImageObject | null = null;

  let gameOverTime = 0;
  let lastBlinkState: number | boolean = -1;

  // Rotate options (the 21x21 roach sprite is scaled with the track)
  const rotOpts = { rotate: 0, scale: S };

  const ROACH_HIT_R = 11.4 * S;
  const ROACH_R_SUM = ROACH_HIT_R * 2; // a.hitR + b.hitR is always this

  const JITTER_COS = new Float32Array(21);
  const JITTER_SIN = new Float32Array(21);
  for (let jd = -10; jd <= 10; jd++) {
    const jrad = jd * 0.017453292519943295;
    JITTER_COS[jd + 10] = Math.cos(jrad);
    JITTER_SIN[jd + 10] = Math.sin(jrad);
  }

  // ─── Track Loading ────────────────────────────────────────────────────────
  /**
   * Pick a track, copy its walls out of the map data, and spawn the roaches.
   * The map data is released again once the track is extracted.
   * @returns {void} Nothing
   */
  function loadTrack(): void {
    eval(require('fs').readFileSync(R.path + 'maps.min.js'));
    let MAP_DATA: number[] | null = R.mapData!;
    delete R.mapData;

    currentMapId = params && params.mapId > 0 ? params.mapId - 1 : rnd(20);

    let base = 0;
    for (let i = 0; i < currentMapId; i++) base += 5 + MAP_DATA[base + 4] * 4;

    const wallCount = MAP_DATA[base + 4];
    trackWalls = new Int16Array(wallCount * 4);
    for (let i = 0; i < wallCount * 4; i++)
      trackWalls![i] = MAP_DATA[base + 5 + i];

    goalPos.x = MAP_DATA[base];
    goalPos.y = MAP_DATA[base + 1];

    const startX = MAP_DATA[base + 2];
    const startYBase = MAP_DATA[base + 3];

    // Only the extracted track is needed from here on.
    MAP_DATA = null;
    R.gc();

    // Maps 2, 4, 5, 7, 9, 12, 15, 16 (0-based: 1, 3, 4, 6, 8, 11, 14, 15)
    // use horizontal spawn spread; all others use vertical.
    const horizSpawn =
      currentMapId === 1 ||
      currentMapId === 3 ||
      currentMapId === 4 ||
      currentMapId === 6 ||
      currentMapId === 8 ||
      currentMapId === 11 ||
      currentMapId === 14 ||
      currentMapId === 15;
    // 20px apart, so the roaches (19px across) never start touching
    const slots = [0, 20, 40, 60, 80];
    for (let s = 4; s > 0; s--) {
      const sv = rnd(s + 1);
      const tmp = slots[s];
      slots[s] = slots[sv];
      slots[sv] = tmp;
    }
    radroaches = [];
    for (let i = 0; i < 5; i++) {
      radroaches!.push({
        id: i + 1,
        cx: startX + 6 + (horizSpawn ? slots[i] : 0),
        cy: startYBase + 6 + (horizSpawn ? 0 : slots[i]),
        vx: 0,
        vy: 0,
      });
      setRandomVelocity(radroaches![i], ROACH_SPEED);
    }
  }

  // ─── Countdown ────────────────────────────────────────────────────────────
  function tickCountdown(): void {
    if (gameState !== 'COUNTDOWN') return;

    G.setColor(0).fillRect(0, 0, 399, 299);
    drawTrack();
    drawAllRoaches();

    if (countdownValue > 0) {
      G.setFontMonofonto96()
        .setFontAlign(0, 0)
        .setColor(3)
        .drawString(countdownValue.toString(), 200, 124);
      G.setColor(0)
        .fillRect(34, 196, 366, 244)
        .setColor(3)
        .drawRect(36, 198, 364, 242);
      G.setFontMonofonto36()
        .setFontAlign(0, -1)
        .setColor(3)
        .drawString('PLACE YOUR BETS!!!', 200, 199);
      countdownValue--;
      R.dirty = 1;
    } else {
      gameState = 'RACING';
      trackDirty = 1;
    }
  }

  // ─── Drawing ──────────────────────────────────────────────────────────────
  /**
   * Draw a roach's type shape, outlined exactly to its collision hitbox
   * radius. Shapes are always drawn in a fixed orientation (never rotated
   * with travel direction) so Square never gets confused for Diamond, etc.
   * @param r
   * @returns {void}
   */
  function drawRoachShape(r: RadroachRacesRoach): void {
    'ram';
    const cx = r.cx,
      cy = r.cy;

    // Circle: outline of the hitbox.
    if (r.id === 1) {
      drawCircleCached(cx, cy, ROACH_HIT_R);
      return;
    }

    // Square: vertices touch the hitbox at the diagonal corners.
    if (r.id === 4) {
      const half = ROACH_HIT_R * 0.7071067811865476;
      drawRectCached(cx - half, cy - half, cx + half, cy + half);
      return;
    }

    // Diamond: same square, rotated so the vertices point at the walls
    // instead of the corners.
    if (r.id === 5) {
      drawPolyCached(
        [
          cx,
          cy - ROACH_HIT_R,
          cx + ROACH_HIT_R,
          cy,
          cx,
          cy + ROACH_HIT_R,
          cx - ROACH_HIT_R,
          cy,
        ],
        true,
      );
      return;
    }

    // Triangle (id 2) points up; Delta (id 3) is the same shape inverted.
    const rot = r.id === 3 ? 1.5707963267948966 : -1.5707963267948966;
    drawPolyCached(
      [
        cx + ROACH_HIT_R * Math.cos(rot),
        cy + ROACH_HIT_R * Math.sin(rot),
        cx + ROACH_HIT_R * Math.cos(rot + 2.0943951023931953),
        cy + ROACH_HIT_R * Math.sin(rot + 2.0943951023931953),
        cx + ROACH_HIT_R * Math.cos(rot - 2.0943951023931953),
        cy + ROACH_HIT_R * Math.sin(rot - 2.0943951023931953),
      ],
      true,
    );
  }

  function drawAllRoaches(): void {
    'ram';
    G.setColor(3);
    for (let i = 0; i < radroaches!.length; i++) {
      const r = radroaches![i];
      drawRoachShape(r);
      // Fallback if the sprite failed to load: just the hitbox shape.
      if (!roachImage) continue;
      // Head (top of image) points along the direction of travel.
      rotOpts.rotate = Math.atan2(r.vy, r.vx) + 1.5707963267948966;
      drawImageCached(roachImage, r.cx, r.cy, rotOpts);
    }
  }

  function drawTrack(
    clipX1?: number,
    clipY1?: number,
    clipX2?: number,
    clipY2?: number,
  ): void {
    'ram';
    // No region given -> drawing everything (countdown / full redraw), so
    // default to the whole screen and every element passes its overlap test.
    if (clipX1 === undefined) {
      clipX1 = 0;
      clipY1 = 0;
      clipX2 = 399;
      clipY2 = 299;
    }

    if (clipX1 <= BR && clipX2! >= BL && clipY1! <= BB && clipY2! >= BT) {
      G.setColor(3).drawRect(BL, BT, BR, BB);
    }

    for (let i = 0; i < trackWalls!.length; i += 4) {
      const lx1 = trackWalls![i],
        ly1 = trackWalls![i + 1],
        lx2 = trackWalls![i + 2],
        ly2 = trackWalls![i + 3];
      const wMinX = lx1 < lx2 ? lx1 : lx2,
        wMaxX = lx1 < lx2 ? lx2 : lx1;
      const wMinY = ly1 < ly2 ? ly1 : ly2,
        wMaxY = ly1 < ly2 ? ly2 : ly1;
      if (
        wMaxX < clipX1 ||
        wMinX > clipX2! ||
        wMaxY < clipY1! ||
        wMinY > clipY2!
      )
        continue;
      drawLineCached(lx1, ly1, lx2, ly2);
    }

    // Map name under the arena
    if (clipY2! >= 264) {
      G.setFontMonofonto16()
        .setFontAlign(0, 0)
        .setColor(3)
        .drawString('Radroach Races  ~  Map ' + (currentMapId + 1), 200, 274);
    }

    // Mutfruit with its stem and leaf
    const goalX1 = goalPos.x - 5,
      goalY1 = goalPos.y - 7;
    const goalX2 = goalPos.x + goalPos.w + 5,
      goalY2 = goalPos.y + goalPos.h + 9;
    if (
      clipX2! >= goalX1 &&
      clipX1 <= goalX2 &&
      clipY2! >= goalY1 &&
      clipY1! <= goalY2
    ) {
      G.setColor(3)
        .fillRect(
          goalPos.x,
          goalPos.y,
          goalPos.x + goalPos.w,
          goalPos.y + goalPos.h,
        )
        .setColor(2)
        .fillRect(goalPos.x + 5, goalPos.y - 7, goalPos.x + 9, goalPos.y)
        .fillRect(goalPos.x - 5, goalPos.y + 5, goalPos.x, goalPos.y + 9);
    }
  }

  // ─── Physics ──────────────────────────────────────────────────────────────
  function setRandomVelocity(r: RadroachRacesRoach, speed: number): void {
    const rad = rnd(400) * 0.017453292519943295;
    r.vx = Math.cos(rad) * speed;
    r.vy = Math.sin(rad) * speed;
  }

  function jitterVelocity(r: RadroachRacesRoach): void {
    'ram';
    const idx = rnd(21); // 0..20 maps to -10..+10 degrees
    const c = JITTER_COS[idx],
      s = JITTER_SIN[idx];
    const vx = r.vx,
      vy = r.vy;
    r.vx = vx * c - vy * s;
    r.vy = vx * s + vy * c;
  }

  function flap(): void {
    if (getTime() - lastFlapTime >= 0.2) {
      lastFlapTime = getTime();
      Pip.audioStart(SFX.FLAP);
    }
  }

  function checkWallCollision(r: RadroachRacesRoach): void {
    'ram';

    // ── Border walls ─────────────────────────────────────────────────────────
    let bounced = false;
    const hr = ROACH_HIT_R;

    if (r.cx - hr <= BL) {
      r.cx = BL + hr;
      r.vx = r.vx < 0 ? -r.vx : r.vx;
      bounced = true;
    } else if (r.cx + hr >= BR) {
      r.cx = BR - hr;
      r.vx = r.vx > 0 ? -r.vx : r.vx;
      bounced = true;
    }
    if (r.cy - hr <= BT) {
      r.cy = BT + hr;
      r.vy = r.vy < 0 ? -r.vy : r.vy;
      bounced = true;
    } else if (r.cy + hr >= BB) {
      r.cy = BB - hr;
      r.vy = r.vy > 0 ? -r.vy : r.vy;
      bounced = true;
    }

    // ── Interior walls: circle vs line-segment ────────────────────────────────
    for (let i = 0; i < trackWalls!.length; i += 4) {
      const x1 = trackWalls![i],
        y1 = trackWalls![i + 1];
      const x2 = trackWalls![i + 2],
        y2 = trackWalls![i + 3];

      const segDx = x2 - x1,
        segDy = y2 - y1;
      const lenSq = segDx * segDx + segDy * segDy;
      let t =
        lenSq > 0 ? ((r.cx - x1) * segDx + (r.cy - y1) * segDy) / lenSq : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;

      const clx = x1 + t * segDx;
      const cly = y1 + t * segDy;
      const ex = r.cx - clx;
      const ey = r.cy - cly;
      const distSq = ex * ex + ey * ey;

      if (distSq < hr * hr && distSq > 0) {
        const dist = Math.sqrt(distSq);
        const nx = ex / dist;
        const ny = ey / dist;

        const pen = hr - dist;
        r.cx += nx * pen;
        r.cy += ny * pen;

        const dot = r.vx * nx + r.vy * ny;
        if (dot < 0) {
          r.vx -= 2 * dot * nx;
          r.vy -= 2 * dot * ny;

          const spd = Math.sqrt(r.vx * r.vx + r.vy * r.vy);
          if (spd > 0) {
            r.vx = (r.vx / spd) * ROACH_WALL_SPEED;
            r.vy = (r.vy / spd) * ROACH_WALL_SPEED;
          }

          jitterVelocity(r);
          bounced = true;
        }
      }
    }

    if (bounced) {
      flap();

      // Don't let a roach slide along a border: make sure it moves away
      const vxAbs = r.vx < 0 ? -r.vx : r.vx;
      const vyAbs = r.vy < 0 ? -r.vy : r.vy;
      let fixed = 0;
      if (r.cx - hr <= BL + 1) {
        if (vxAbs < MIN_V) {
          r.vx = MIN_V;
          fixed = 1;
        }
      } else if (r.cx + hr >= BR - 1) {
        if (vxAbs < MIN_V) {
          r.vx = -MIN_V;
          fixed = 1;
        }
      }
      if (r.cy - hr <= BT + 1) {
        if (vyAbs < MIN_V) {
          r.vy = MIN_V;
          fixed = 1;
        }
      } else if (r.cy + hr >= BB - 1) {
        if (vyAbs < MIN_V) {
          r.vy = -MIN_V;
          fixed = 1;
        }
      }
      if (fixed) {
        const spd = Math.sqrt(r.vx * r.vx + r.vy * r.vy);
        if (spd > 0) {
          r.vx = (r.vx / spd) * ROACH_WALL_SPEED;
          r.vy = (r.vy / spd) * ROACH_WALL_SPEED;
        }
      }
    }
  }

  function checkRoachCollisions(): void {
    'ram';
    for (let i = 0; i < radroaches!.length; i++) {
      for (let j = i + 1; j < radroaches!.length; j++) {
        const a = radroaches![i];
        const b = radroaches![j];
        const rSum = ROACH_R_SUM;

        const dx = a.cx - b.cx;
        const dy = a.cy - b.cy;
        const distSq = dx * dx + dy * dy;

        if (distSq < rSum * rSum && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist,
            ny = dy / dist;

          const overlap = rSum - dist;
          a.cx += nx * overlap * 0.5;
          a.cy += ny * overlap * 0.5;
          b.cx -= nx * overlap * 0.5;
          b.cy -= ny * overlap * 0.5;

          const relVel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (relVel >= 0) continue;

          const aN = a.vx * nx + a.vy * ny;
          const bN = b.vx * nx + b.vy * ny;

          a.vx += (bN - aN) * nx;
          a.vy += (bN - aN) * ny;
          b.vx += (aN - bN) * nx;
          b.vy += (aN - bN) * ny;

          let sMag = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
          if (sMag > 0) {
            a.vx = (a.vx / sMag) * ROACH_SPEED;
            a.vy = (a.vy / sMag) * ROACH_SPEED;
          }
          sMag = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          if (sMag > 0) {
            b.vx = (b.vx / sMag) * ROACH_SPEED;
            b.vy = (b.vy / sMag) * ROACH_SPEED;
          }
          jitterVelocity(a);
          jitterVelocity(b);
          flap();
        }
      }
    }
  }

  function updatePhysics(): void {
    'ram';
    if (gameState !== 'RACING') return;

    if (trackDirty) {
      trackDirty = 0;
      G.setColor(0).fillRect(0, 0, 399, 299);
      drawTrack();
      drawAllRoaches();
      R.dirty = 1;
      return;
    }

    // Erase each roach (with a 4px margin) and remember the area
    let dIdx = 0;
    G.setColor(0);
    const hr = ROACH_HIT_R;
    for (let i = 0; i < radroaches!.length; i++) {
      const r = radroaches![i];
      const dx1 = r.cx - hr - 4,
        dy1 = r.cy - hr - 4;
      const dx2 = r.cx + hr + 4,
        dy2 = r.cy + hr + 4;

      fillRectCached(dx1, dy1, dx2, dy2);

      dirty[dIdx++] = dx1;
      dirty[dIdx++] = dy1;
      dirty[dIdx++] = dx2;
      dirty[dIdx++] = dy2;
    }

    for (let i = 0; i < radroaches!.length; i++) {
      const r = radroaches![i];
      r.cx += r.vx;
      r.cy += r.vy;
      checkWallCollision(r);
    }
    checkRoachCollisions();

    // Redraw the track only inside the erased area
    let minX = dirty[0],
      minY = dirty[1],
      maxX = dirty[2],
      maxY = dirty[3];
    for (let i = 4; i < 20; i += 4) {
      if (dirty[i] < minX) minX = dirty[i];
      if (dirty[i + 1] < minY) minY = dirty[i + 1];
      if (dirty[i + 2] > maxX) maxX = dirty[i + 2];
      if (dirty[i + 3] > maxY) maxY = dirty[i + 3];
    }
    G.setClipRect(minX, minY, maxX, maxY);
    drawTrack(minX, minY, maxX, maxY);
    G.setClipRect(0, 0, 399, 299);

    const goalX1 = goalPos.x - hr,
      goalX2 = goalPos.x + goalPos.hitW + hr;
    const goalY1 = goalPos.y - hr,
      goalY2 = goalPos.y + goalPos.hitH + hr;
    for (let i = 0; i < radroaches!.length; i++) {
      const r = radroaches![i];
      if (
        r.cx >= goalX1 &&
        r.cx <= goalX2 &&
        r.cy >= goalY1 &&
        r.cy <= goalY2
      ) {
        gameState = 'GAMEOVER';
        winnerId = r.id;
        gameOverTime = getTime();
        lastBlinkState = -1; // Reset to force immediate evaluation
        Pip.audioStart(SFX.WINNER);
        break;
      }
    }

    drawAllRoaches();
    R.dirty = 1;
    if (gameState === 'GAMEOVER') updateGameOverAnimation();
  }

  // Alternates every 2.3s between the winner's card and the final track
  function updateGameOverAnimation(): void {
    'ram';
    const showWinner = Math.floor((getTime() - gameOverTime) / 2.3) % 2 === 0;
    if (showWinner === lastBlinkState) return;
    lastBlinkState = showWinner;
    if (showWinner) displayWinner();
    else {
      G.setColor(0).fillRect(0, 0, 399, 299);
      drawTrack();
      drawAllRoaches();
    }
    R.dirty = 1;
  }

  function displayWinner(): void {
    try {
      const f = E.openFile(R.path + WINNER_IMG[winnerId], 'r'),
        a = new Uint8Array(G.buffer);
      let o = 0,
        b = f.read(2048);
      while (b) {
        a.set(b, o);
        o += b.length;
        b = f.read(2048);
      }
      f.close();
    } catch (e) {}

    G.setColor(0)
      .fillRect(70, 260, 330, 287)
      .setColor(3)
      .drawRect(72, 262, 328, 285);
    G.setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString('Press left wheel to race again!', 200, 274);
  }

  // ─── Main Loop (every 33ms, ~30fps, from the shell's frame timer) ────────
  function tick(): void {
    'ram';
    if (gameState === 'COUNTDOWN') {
      if (getTime() >= countdownNext) {
        countdownNext += 1;
        tickCountdown();
      }
    } else if (gameState === 'RACING') updatePhysics();
    else if (gameState === 'GAMEOVER') updateGameOverAnimation();
  }

  /**
   * Handle the left scroll wheel input
   * @param dir
   * @returns {void}
   */
  function onKnob1(dir: KnobDirection): void {
    if (dir === 0 && gameState === 'GAMEOVER') R.go(R.scenes.TITLE);
  }

  // ─── Init ─────────────────────────────────────────────────────────────────
  loadTrack();

  // Head (top of image) faces the direction of travel.
  try {
    const data = JSON.parse(
      require('fs').readFileSync(R.path + 'roach.json'),
    ) as RadroachRacesSprite;
    roachImage = {
      bpp: data.bpp,
      buffer: atob(data.buffer),
      height: data.height,
      transparent: data.transparent,
      width: data.width,
    };
  } catch (e) {
    roachImage = null;
  }

  countdownNext = getTime() + 1;
  tickCountdown();

  R.scene = {
    knob1: onKnob1,
    knob2: function (): void {
      // The right wheel does nothing during a race.
    },
    tick: tick,
    remove: function (): void {
      trackWalls = radroaches = roachImage = null;
    },
  };
})((Pip as RadroachRacesPip).RR!);
