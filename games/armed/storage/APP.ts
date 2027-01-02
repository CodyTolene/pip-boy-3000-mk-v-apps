(function (): void {
  // ARMED! Enclave Protocol: fictional, self-contained puzzle game.
  // Experimental RGB565 Mk V version; all puzzles are self-contained.
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const GRID_COLUMNS = 6,
    GRID_ROWS = 4,
    TILE_COUNT = GRID_COLUMNS * GRID_ROWS,
    Screen = { boot: 0, setup: 1, countdown: 2, puzzle: 3, won: 4, lost: 5 };

  const DIRECTORY = 'USER/ARMEDENCLAVEPROTOCOL',
    MAX_DRAW_COMMANDS = 256,
    MAX_TEXT_BYTES = 384,
    SCRATCH_WORDS = 800,
    BACKGROUND = 0x0841,
    PANEL_COLOR = 0x18c3,
    BORDER_COLOR = 0x39c5,
    MUTED_TEXT = 0x94ad,
    WHITE_TEXT = 0xe75c,
    PHOSPHOR = 0x8f4c,
    FLOW_COLOR = 0x75fd,
    SELECTION_COLOR = 0xed84,
    WARNING_COLOR = 0xf945,
    CONNECTED_COLOR = 0x6e68,
    DARK_INK = 0x0841;
  let errorBuffer: Graphics | undefined,
    workBuffer: ArrayBuffer | undefined,
    drawCommands: Int16Array,
    textBytes: Uint8Array,
    pixelScratch: Uint16Array,
    renderArguments: Int32Array,
    nativeRenderer: (...args: number[]) => number,
    workAddress = 0,
    commandCount = 0,
    textByteCount = 0,
    colorFailed = false,
    markerCreated = false,
    previousClean = false;
  const fs = require('fs');
  let frameTimer: number | undefined,
    exitTimer: number | undefined,
    active = false,
    playedSound = false,
    dirty = true,
    pendingRows = 0,
    firstDrawRow = 0,
    lastDrawRow = 300,
    pressStarted = -1,
    holdHandled = false,
    lastLeftTurn = -1,
    lastRightTurn = -1,
    introPlaying = false,
    introStarted = 0,
    introFinishAt = 0;

  let currentScreen = Screen.boot,
    bootStarted = 0,
    bootPhase = 0,
    configuredSeconds = 180,
    sessionDeadline = 0,
    sessionDuration = 180,
    remainingSeconds = 180,
    puzzleIndex = 0,
    sessionNumber = 0,
    faultCount = 0,
    statusMessage = '',
    statusMessageExpires = 0;

  const tileMasks = new Uint8Array(TILE_COUNT),
    solutionMasks = new Uint8Array(TILE_COUNT),
    routeTiles = new Uint8Array(TILE_COUNT),
    tileShapes = [5, 10, 3, 6, 12, 9];

  let cursorColumn = 0,
    cursorRow = 0,
    entryRow = 0,
    exitRow = 0,
    routeLength = 0,
    hasValidRoute = false,
    highlightedTiles = 0,
    faultTileIndex = -1,
    isAnimatingRoute = false,
    animatedTileCount = 0,
    routeAnimationStartedAt = 0;

  /** Return a bounded value. */
  function clamp(value: number, minimum: number, maximum: number): number {
    return Math.max(minimum, Math.min(maximum, value));
  }

  /** Generate a random tile index on older Mk V firmware too. */
  function randomIndex(count: number): number {
    return Math.floor(Math.random() * count);
  }

  /** Format the game clock as MM:SS. */
  function formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60),
      remainder = seconds % 60;
    return (
      (minutes < 10 ? '0' : '') +
      minutes +
      ':' +
      (remainder < 10 ? '0' : '') +
      remainder
    );
  }

  /** Play a firmware-provided UI sound; audio is optional. */
  function sound(name: PipBuiltinAudioName): void {
    try {
      if (Pip.audioBuiltin && Pip.audioStartVar) {
        Pip.audioStartVar(Pip.audioBuiltin(name));
        playedSound = true;
      }
    } catch (error) {
      // Sound availability must not stop the game.
      console.log('Enclave sound:', error);
    }
  }

  // Each tile uses four bits: N=1, E=2, S=4, W=8.
  // The grid uses at most 24 bits for visited/highlighted route tracking.
  /** Rotate a fictional puzzle tile 90 degrees clockwise. */
  function rotateTileMask(mask: number): number {
    return ((mask << 1) & 15) | (mask >> 3);
  }

  /** Record matching openings on two neighboring solution tiles. */
  function connectSolutionTiles(
    firstTile: number,
    secondTile: number,
    opening: number,
  ): void {
    solutionMasks[firstTile] |= opening;
    solutionMasks[secondTile] |= ((opening << 2) & 15) | (opening >> 2);
  }

  /** Follow the fictional grid route; reject loops, invalid openings and wrong exits. */
  function traceRoute(): void {
    let column = 0,
      row = entryRow,
      entryOpening = 8,
      visitedMask = 0,
      tileIndex: number,
      mask: number,
      exitOpening: number;
    routeLength = 0;
    hasValidRoute = false;
    faultTileIndex = -1;
    while (routeLength < TILE_COUNT) {
      tileIndex = row * GRID_COLUMNS + column;
      mask = tileMasks[tileIndex];
      if (visitedMask & (1 << tileIndex) || !(mask & entryOpening)) {
        faultTileIndex = tileIndex;
        return;
      }
      visitedMask |= 1 << tileIndex;
      routeTiles[routeLength++] = tileIndex;
      exitOpening = mask ^ entryOpening;
      if (exitOpening === 1) {
        if (row === 0) {
          faultTileIndex = tileIndex;
          return;
        }
        row--;
        entryOpening = 4;
      } else if (exitOpening === 2) {
        if (column === GRID_COLUMNS - 1) {
          hasValidRoute = row === exitRow;
          if (!hasValidRoute) faultTileIndex = tileIndex;
          return;
        }
        column++;
        entryOpening = 8;
      } else if (exitOpening === 4) {
        if (row === GRID_ROWS - 1) {
          faultTileIndex = tileIndex;
          return;
        }
        row++;
        entryOpening = 1;
      } else if (exitOpening === 8) {
        if (column === 0) {
          faultTileIndex = tileIndex;
          return;
        }
        column--;
        entryOpening = 2;
      } else {
        faultTileIndex = tileIndex;
        return;
      }
    }
  }

  /** Highlight the connected portion of the route without adding a fault. */
  function refreshRoutePreview(): void {
    traceRoute();
    highlightedTiles = 0;
    for (let routeIndex = 0; routeIndex < routeLength; routeIndex++)
      highlightedTiles |= 1 << routeTiles[routeIndex];
    if (!hasValidRoute) faultTileIndex = -1;
  }

  /** Create a solvable abstract route, randomize tile orientations and reset the cursor. */
  function generatePuzzle(): void {
    let tileIndex: number,
      column: number,
      row: number,
      targetRow: number,
      rotationIndex: number,
      rotationCount: number,
      opening: number,
      nextRow: number,
      mask: number;
    for (tileIndex = 0; tileIndex < TILE_COUNT; tileIndex++) {
      solutionMasks[tileIndex] = 0;
      tileMasks[tileIndex] = tileShapes[randomIndex(6)];
    }
    entryRow = randomIndex(GRID_ROWS);
    row = entryRow;
    solutionMasks[row * GRID_COLUMNS] |= 8;
    for (column = 0; column < GRID_COLUMNS; column++) {
      // A monotonic randomized route: every board has a known solution.
      targetRow = randomIndex(GRID_ROWS);
      if (puzzleIndex === 0 && column % 2 === 0) targetRow = row;
      while (row !== targetRow) {
        tileIndex = row * GRID_COLUMNS + column;
        nextRow = row + (targetRow > row ? 1 : -1);
        opening = nextRow > row ? 4 : 1;
        connectSolutionTiles(
          tileIndex,
          nextRow * GRID_COLUMNS + column,
          opening,
        );
        row = nextRow;
      }
      tileIndex = row * GRID_COLUMNS + column;
      if (column < GRID_COLUMNS - 1)
        connectSolutionTiles(tileIndex, tileIndex + 1, 2);
      else solutionMasks[tileIndex] |= 2;
    }
    exitRow = row;
    for (tileIndex = 0; tileIndex < TILE_COUNT; tileIndex++)
      if (solutionMasks[tileIndex]) {
        mask = solutionMasks[tileIndex];
        rotationCount = randomIndex(4);
        for (rotationIndex = 0; rotationIndex < rotationCount; rotationIndex++)
          mask = rotateTileMask(mask);
        tileMasks[tileIndex] = mask;
      }
    traceRoute();
    if (hasValidRoute) {
      tileIndex = entryRow * GRID_COLUMNS;
      while (tileMasks[tileIndex] & 8)
        tileMasks[tileIndex] = rotateTileMask(tileMasks[tileIndex]);
    }
    cursorColumn = 0;
    cursorRow = entryRow;
    isAnimatingRoute = false;
    animatedTileCount = 0;
    highlightedTiles = 0;
    faultTileIndex = -1;
    statusMessage = '';
    statusMessageExpires = 0;
    refreshRoutePreview();
  }

  /** Return to timer setup without retaining a previous game. */
  function showSetup(): void {
    currentScreen = Screen.setup;
    isAnimatingRoute = false;
    dirty = true;
  }

  /** Begin a local game with a configurable countdown. */
  function startSession(now: number): void {
    currentScreen = Screen.countdown;
    sessionNumber = (sessionNumber % 99) + 1;
    sessionDuration = configuredSeconds;
    sessionDeadline = now + sessionDuration;
    remainingSeconds = sessionDuration;
    faultCount = 0;
    puzzleIndex = 0;
    statusMessage = '';
    isAnimatingRoute = false;
    dirty = true;
    sound('OK');
  }

  /** Finish the game and keep the result visible until dismissed. */
  function finishSession(won: boolean): void {
    currentScreen = won ? Screen.won : Screen.lost;
    isAnimatingRoute = false;
    dirty = true;
    sound(won ? 'OK2' : 'CLICK');
  }

  /** Draw the first board without restarting the countdown. */
  function enterPuzzle(now: number): void {
    remainingSeconds = Math.max(0, Math.ceil(sessionDeadline - now));
    if (!remainingSeconds) {
      finishSession(false);
      return;
    }
    currentScreen = Screen.puzzle;
    generatePuzzle();
    dirty = true;
    sound('OK');
  }

  /** Start the animated highlight along the selected abstract route. */
  function startRouteAnimation(now: number): void {
    if (isAnimatingRoute) return;
    traceRoute();
    highlightedTiles = 0;
    animatedTileCount = 0;
    routeAnimationStartedAt = now;
    isAnimatingRoute = true;
    statusMessage = 'SIGNAL IN TRANSIT';
    statusMessageExpires = now + 99;
    dirty = true;
    sound('CLICK');
  }

  /** Apply abstract puzzle results, then generate the next board if needed. */
  function finishRouteAnimation(now: number): void {
    isAnimatingRoute = false;
    if (hasValidRoute) {
      puzzleIndex++;
      if (puzzleIndex === 3) finishSession(true);
      else {
        generatePuzzle();
        statusMessage = 'ROUTE VERIFIED';
        statusMessageExpires = now + 1.2;
        sound('OK2');
      }
    } else {
      faultCount++;
      sessionDeadline -= 5;
      remainingSeconds = Math.max(0, Math.ceil(sessionDeadline - now));
      statusMessage = 'SIGNAL INTERRUPTED / -5 SEC';
      statusMessageExpires = now + 1.8;
      if (faultCount >= 3 || !remainingSeconds) finishSession(false);
      else sound('CLICK');
    }
    dirty = true;
  }

  /** Update only changed state. The timer is based on elapsed real time. */
  function updateGame(now: number): void {
    if (currentScreen === Screen.boot) {
      const phase = Math.floor((now - bootStarted) * 2);
      if (phase >= 5) showSetup();
      else if (phase !== bootPhase) {
        bootPhase = phase;
        dirty = true;
      }
      return;
    }
    if (currentScreen !== Screen.countdown && currentScreen !== Screen.puzzle)
      return;
    const seconds = Math.max(0, Math.ceil(sessionDeadline - now));
    if (seconds !== remainingSeconds) {
      remainingSeconds = seconds;
      dirty = true;
    }
    if (!seconds) {
      finishSession(false);
      return;
    }
    if (currentScreen !== Screen.puzzle) return;
    if (isAnimatingRoute) {
      const count = Math.min(
        routeLength,
        Math.floor((now - routeAnimationStartedAt) * 12),
      );
      while (animatedTileCount < count) {
        highlightedTiles |= 1 << routeTiles[animatedTileCount++];
        dirty = true;
      }
      if (now - routeAnimationStartedAt > routeLength / 12 + 0.25)
        finishRouteAnimation(now);
    } else if (statusMessage && now >= statusMessageExpires) {
      statusMessage = '';
      dirty = true;
    }
  }

  // --- Draw commands (shared with RENDER.c) ---

  /** Reset the command and text buffers, then draw the background. */
  function beginFrame(): void {
    commandCount = 0;
    textByteCount = 0;
    drawRectangle(0, 0, 400, 300, BACKGROUND);
  }

  /** Reserve one eight-word command slot; refuse buffer overflow. */
  function reserveDrawCommand(): number {
    if (commandCount >= MAX_DRAW_COMMANDS) throw new Error('UI COMMAND LIMIT');
    return commandCount++ * 8;
  }

  /** Queue a filled rectangle (native draw opcode 1). */
  function drawRectangle(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
  ): void {
    if (width <= 0 || height <= 0) return;
    let commandOffset = reserveDrawCommand();
    drawCommands[commandOffset] = 1;
    drawCommands[commandOffset + 1] = Math.round(x);
    drawCommands[commandOffset + 2] = Math.round(y);
    drawCommands[commandOffset + 3] = Math.round(width);
    drawCommands[commandOffset + 4] = Math.round(height);
    drawCommands[commandOffset + 5] = color;
  }

  /** Draw a two-pixel outline using four rectangles. */
  function drawBorder(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
  ): void {
    drawRectangle(x, y, width, 2, color);
    drawRectangle(x, y + height - 2, width, 2, color);
    drawRectangle(x, y, 2, height, color);
    drawRectangle(x + width - 2, y, 2, height, color);
  }

  /** Queue uppercase text (opcode 2) and append its bytes to the text buffer. */
  function drawText(
    label: string,
    x: number,
    y: number,
    scale: number,
    color: number,
  ): void {
    label = String(label).toUpperCase();
    if (label.length > 80 || textByteCount + label.length > MAX_TEXT_BYTES)
      throw new Error('UI TEXT LIMIT');
    let commandOffset = reserveDrawCommand(),
      characterIndex;
    drawCommands[commandOffset] = 2;
    drawCommands[commandOffset + 1] = Math.round(x);
    drawCommands[commandOffset + 2] = Math.round(y);
    drawCommands[commandOffset + 3] = scale;
    drawCommands[commandOffset + 4] = textByteCount;
    drawCommands[commandOffset + 5] = label.length;
    drawCommands[commandOffset + 6] = color;
    for (characterIndex = 0; characterIndex < label.length; characterIndex++)
      textBytes[textByteCount++] = label.charCodeAt(characterIndex) & 127;
  }

  /** Queue a built-in sprite (opcode 3) by its ID. */
  function drawSprite(
    spriteId: number,
    x: number,
    y: number,
    scale: number,
    color: number,
  ): void {
    let commandOffset = reserveDrawCommand();
    drawCommands[commandOffset] = 3;
    drawCommands[commandOffset + 1] = Math.round(x);
    drawCommands[commandOffset + 2] = Math.round(y);
    drawCommands[commandOffset + 3] = spriteId;
    drawCommands[commandOffset + 4] = scale;
    drawCommands[commandOffset + 5] = color;
  }

  /** Position text horizontally within a specified width. */
  function drawCenteredText(
    label: string,
    x: number,
    y: number,
    width: number,
    scale: number,
    color: number,
  ): void {
    drawText(
      label,
      x + (width - String(label).length * 6 * scale + scale) / 2,
      y,
      scale,
      color,
    );
  }

  /** Draw a framed progress meter with a clamped fill percentage. */
  function drawProgressBar(
    x: number,
    y: number,
    width: number,
    height: number,
    fraction: number,
    color: number,
  ): void {
    drawRectangle(x, y, width, height, DARK_INK);
    drawRectangle(
      x + 2,
      y + 2,
      Math.floor((width - 4) * clamp(fraction, 0, 1)),
      height - 4,
      color,
    );
    drawBorder(x, y, width, height, BORDER_COLOR);
  }

  /** Draw a recessed panel with a highlighted top and dark bottom. */
  function drawPanel(
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    drawRectangle(x, y, width, height, PANEL_COLOR);
    drawRectangle(x, y, width, 1, 0x4a48);
    drawRectangle(x, y + height - 1, width, 1, 0x0861);
    drawRectangle(x, y, 1, height, BORDER_COLOR);
    drawRectangle(x + width - 1, y, 1, height, BORDER_COLOR);
  }

  /** Draw the outlined label for a wheel-press action. */
  function drawButton(
    label: string,
    x: number,
    y: number,
    width: number,
  ): void {
    drawRectangle(x, y, width, 26, 0x2924);
    drawBorder(x, y, width, 26, SELECTION_COLOR);
    drawCenteredText(label, x, y + 6, width, 2, WHITE_TEXT);
  }

  // --- RGB565 layout: same design language as the 3000A, reflowed for 400x300 ---
  /** Center the Enclave branding, with gameplay indicators flanking its emblem. */
  function header(): void {
    drawRectangle(0, 0, 400, 52, 0x0020);
    if (currentScreen === Screen.setup) {
      // Center the full emblem-and-wordmark lockup across the screen.
      drawSprite(0, 98, 4, 1, PHOSPHOR);
      drawCenteredText('ENCLAVE', 151, 8, 151, 3, PHOSPHOR);
      drawCenteredText(
        'FIELD OPERATIONS DIVISION',
        151,
        34,
        151,
        1,
        MUTED_TEXT,
      );
    } else {
      // Active screens retain only the centered insignia, as on the 3000A.
      drawSprite(0, 178, 4, 1, PHOSPHOR);
      if (
        currentScreen === Screen.countdown ||
        currentScreen === Screen.puzzle
      ) {
        drawText(
          'SESSION ' + ('0' + sessionNumber).slice(-2),
          18,
          9,
          1,
          MUTED_TEXT,
        );
        drawText('GRID 0' + (puzzleIndex + 1) + '/03', 18, 28, 1, MUTED_TEXT);
        drawCenteredText('FAULTS', 285, 9, 96, 1, MUTED_TEXT);
        for (let i = 0; i < 3; i++) {
          drawRectangle(
            103 + i * 17,
            27,
            13,
            8,
            i < puzzleIndex
              ? CONNECTED_COLOR
              : i === puzzleIndex
                ? SELECTION_COLOR
                : BORDER_COLOR,
          );
          drawRectangle(
            309 + i * 19,
            26,
            13,
            10,
            i < faultCount ? WARNING_COLOR : BORDER_COLOR,
          );
        }
      }
    }
    drawRectangle(0, 54, 400, 2, SELECTION_COLOR);
  }

  /** Draw a seven-segment-style countdown using the native bitmap font. */
  function clockText(value: number, y: number, color: number): void {
    drawCenteredText(formatTime(value), 0, y, 400, 6, color);
  }

  /** Render the startup sequence using the original green badge. */
  function drawBoot(): void {
    drawRectangle(0, 0, 400, 300, 0x0020);
    drawSprite(0, 156, 53, 2, PHOSPHOR);
    drawCenteredText('ENCLAVE', 0, 155, 400, 4, PHOSPHOR);
    drawCenteredText('EXECUTIVE TERMINAL', 0, 194, 400, 2, PHOSPHOR);
    drawProgressBar(52, 231, 296, 9, (bootPhase + 1) / 5, PHOSPHOR);
    drawCenteredText('LEFT PRESS TO SKIP', 0, 278, 400, 1, MUTED_TEXT);
  }

  /** Render the on-screen game's time configuration. */
  function drawSetup(): void {
    header();
    drawPanel(13, 66, 118, 202);
    drawSprite(1, 24, 96, 2, PHOSPHOR);
    drawPanel(139, 66, 248, 202);
    // Cosmetic game status only; this does not read any physical sensor.
    drawCenteredText('STABLE', 139, 99, 248, 3, PHOSPHOR);
    drawRectangle(151, 142, 224, 1, BORDER_COLOR);
    drawText('SET TIMER', 151, 152, 1, MUTED_TEXT);
    drawText(
      '< ' + formatTime(configuredSeconds) + ' >',
      151,
      168,
      3,
      SELECTION_COLOR,
    );
    drawText('L WHEEL: MIN  TOP: SEC', 151, 204, 1, MUTED_TEXT);
    drawButton('ARM DEVICE', 150, 226, 226);
  }

  /** Render the local countdown; the game remains an abstract puzzle. */
  function drawCountdown(): void {
    header();
    drawPanel(13, 66, 374, 202);
    drawRectangle(13, 66, 374, 4, WARNING_COLOR);
    drawCenteredText('ARMED', 13, 75, 374, 3, WARNING_COLOR);
    drawCenteredText('PUZZLE SESSION ACTIVE', 13, 100, 374, 1, MUTED_TEXT);
    drawSprite(2, 23, 125, 1, PHOSPHOR);
    drawSprite(1, 329, 125, 1, PHOSPHOR);
    drawRectangle(78, 113, 244, 88, 0x0020);
    drawBorder(78, 113, 244, 88, BORDER_COLOR);
    drawCenteredText('TIME REMAINING', 78, 122, 244, 1, MUTED_TEXT);
    clockText(remainingSeconds, 143, WARNING_COLOR);
    drawProgressBar(
      86,
      189,
      228,
      6,
      remainingSeconds / sessionDuration,
      SELECTION_COLOR,
    );
    drawButton('DISENGAGE', 42, 225, 316);
  }

  /** Visualize one rotating tile of the fictional route, not real wiring. */
  function drawTile(column: number, row: number): void {
    const index = row * GRID_COLUMNS + column,
      left = 46 + column * 51,
      top = 86 + row * 43,
      centerX = left + 23,
      centerY = top + 19,
      mask = tileMasks[index],
      routed = !!(highlightedTiles & (1 << index)),
      selected = column === cursorColumn && row === cursorRow;
    drawRectangle(left, top, 47, 39, selected ? 0x3330 : 0x18c5);
    drawBorder(left, top, 47, 39, selected ? SELECTION_COLOR : BORDER_COLOR);
    const tileColor = mask === 5 || mask === 10 ? 0x5df2 : 0xd54b;
    const lineColor = routed ? FLOW_COLOR : selected ? PHOSPHOR : tileColor;
    if (mask & 1) drawRectangle(centerX - 3, top + 2, 7, 20, lineColor);
    if (mask & 2) drawRectangle(centerX, centerY - 3, 22, 7, lineColor);
    if (mask & 4) drawRectangle(centerX - 3, centerY, 7, 18, lineColor);
    if (mask & 8) drawRectangle(left + 2, centerY - 3, 22, 7, lineColor);
    drawRectangle(centerX - 3, centerY - 3, 7, 7, lineColor);
    if (selected)
      drawRectangle(centerX - 1, centerY - 1, 3, 3, SELECTION_COLOR);
  }

  /** Show the timer, tile grid, and in-game help. */
  function drawPuzzle(): void {
    // Build commands only for the requested row band, not the entire grid.
    if (firstDrawRow < 56) header();
    if (firstDrawRow < 84 && lastDrawRow > 56) {
      drawText('TIME REMAINING', 22, 67, 1, MUTED_TEXT);
      drawCenteredText(
        formatTime(remainingSeconds),
        0,
        61,
        400,
        3,
        WARNING_COLOR,
      );
    }
    for (let row = 0; row < GRID_ROWS; row++) {
      const rowTop = 86 + row * 43;
      if (rowTop + 39 <= firstDrawRow || rowTop >= lastDrawRow) continue;
      for (let column = 0; column < GRID_COLUMNS; column++)
        drawTile(column, row);
      if (row === entryRow)
        drawText('IN', 26, 101 + entryRow * 43, 1, PHOSPHOR);
      if (row === exitRow)
        drawText(
          'OUT',
          355,
          101 + exitRow * 43,
          1,
          hasValidRoute ? FLOW_COLOR : MUTED_TEXT,
        );
    }
    if (lastDrawRow > 264 && firstDrawRow < 278)
      drawCenteredText(
        statusMessage || 'L: Y  TOP: X  L PRESS: ROTATE  L HOLD: TEST',
        0,
        265,
        400,
        1,
        statusMessage ? SELECTION_COLOR : MUTED_TEXT,
      );
  }

  /** Render the result screen. */
  function drawResult(): void {
    header();
    const won = currentScreen === Screen.won,
      shade = won ? CONNECTED_COLOR : WARNING_COLOR;
    drawPanel(13, 66, 374, 202);
    drawSprite(0, 25, 89, 2, shade);
    drawText('SESSION REPORT', 128, 77, 1, MUTED_TEXT);
    drawText(won ? 'SIMULATION SAFE' : 'SIMULATION FAILED', 128, 95, 2, shade);
    drawText('TIME REMAINING', 128, 122, 1, MUTED_TEXT);
    drawText(formatTime(remainingSeconds), 128, 139, 4, WHITE_TEXT);
    drawText('FAULTS ' + faultCount + '/3', 128, 183, 2, MUTED_TEXT);
    drawButton(won ? 'CONTINUE / NEXT SESSION' : 'RETRY SESSION', 42, 225, 316);
  }

  /** Construct and render the current screen. Native pixels are streamed in two-row bands. */
  function draw(fromRow?: number, toRow?: number): void {
    if (colorFailed) return;
    firstDrawRow = fromRow === undefined ? 0 : fromRow & ~1;
    lastDrawRow = toRow === undefined ? 300 : (toRow + 1) & ~1;
    beginFrame();
    if (currentScreen === Screen.boot) drawBoot();
    else if (currentScreen === Screen.setup) drawSetup();
    else if (currentScreen === Screen.countdown) drawCountdown();
    else if (currentScreen === Screen.puzzle) drawPuzzle();
    else drawResult();
    const first = firstDrawRow,
      last = lastDrawRow;
    renderArguments[0] = workAddress;
    renderArguments[1] = commandCount;
    renderArguments[2] = workAddress + MAX_DRAW_COMMANDS * 16;
    renderArguments[3] = textByteCount;
    renderArguments[4] = workAddress + MAX_DRAW_COMMANDS * 16 + MAX_TEXT_BYTES;
    renderArguments[5] = SCRATCH_WORDS;
    renderArguments[6] = first;
    renderArguments[7] = last;
    const address = E.getAddressOf(renderArguments, true);
    if (!address) throw new Error('ARGUMENT BUFFER UNAVAILABLE');
    const result = nativeRenderer(
      first === 0 && last === 300 ? 0 : 2,
      address,
      0,
    );
    if (result !== commandCount) throw new Error('RENDER ' + result);
    dirty = false;
  }

  /** Stop the native path and offer a safe exit using the standard firmware graphics API. */
  function showColorError(message: string): void {
    colorFailed = true;
    nativeRenderer = undefined as never;
    workBuffer = undefined;
    drawCommands = undefined as never;
    textBytes = undefined as never;
    pixelScratch = undefined as never;
    renderArguments = undefined as never;
    // Do not clear the crash marker on error: a later launch must not retry automatically.
    errorBuffer = Graphics.createArrayBuffer(400, 300, 2, {
      msb: true,
      buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
    });
    errorBuffer.clear().setColor(3).setFontMonofonto16().setFontAlign(0, 0);
    errorBuffer.drawString('COLOR TEST UNAVAILABLE', 200, 85);
    errorBuffer.drawString(message.substr(0, 35), 200, 120);
    errorBuffer.drawString('TORCH: EXIT', 200, 175);
    errorBuffer.drawString('SEE APP README', 200, 205);
    Pip.blitImage(errorBuffer, 40, 11);
  }

  /** Initialize the app-owned native buffers and verify the renderer before drawing. */
  function initializeColor(): void {
    if (fs.statSync(DIRECTORY + '/COLOR.TRY')) {
      previousClean = false;
      throw new Error('DELETE COLOR.TRY TO RETRY');
    }
    if (!E.nativeCall || !E.getAddressOf)
      throw new Error('NATIVE API UNAVAILABLE');
    if (E.defrag) E.defrag();
    let bytes = fs.readFileSync(DIRECTORY + '/RENDER.BIN');
    if (!bytes || bytes.length < 32 || bytes.length > 8192)
      throw new Error('RENDER.BIN MISSING');
    workBuffer = E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000));
    workAddress = E.getAddressOf(workBuffer, true);
    if (workAddress !== 0x10008000 || workBuffer.byteLength < 6080)
      throw new Error('WORK BUFFER UNAVAILABLE');
    drawCommands = new Int16Array(workBuffer, 0, MAX_DRAW_COMMANDS * 8);
    textBytes = new Uint8Array(
      workBuffer,
      MAX_DRAW_COMMANDS * 16,
      MAX_TEXT_BYTES,
    );
    pixelScratch = new Uint16Array(
      workBuffer,
      MAX_DRAW_COMMANDS * 16 + MAX_TEXT_BYTES,
      SCRATCH_WORDS,
    );
    renderArguments = new Int32Array(8);
    if (pixelScratch.length !== SCRATCH_WORDS)
      throw new Error('SCRATCH UNAVAILABLE');
    fs.writeFileSync(DIRECTORY + '/COLOR.TRY', 'RGB565 session in progress');
    if (!fs.statSync(DIRECTORY + '/COLOR.TRY'))
      throw new Error('CANNOT WRITE COLOR GUARD');
    markerCreated = true;
    const nativeBytes = E.toString(bytes);
    if (!nativeBytes || nativeBytes.length !== bytes.length)
      throw new Error('NATIVE MEMORY UNAVAILABLE');
    nativeRenderer = E.nativeCall(1, 'int(int,int,int)', nativeBytes);
    bytes = '';
    if (nativeRenderer(3, 0, 0) !== 0x4d4b5633)
      throw new Error('RENDERER MISMATCH');
    previousClean = true;
  }

  /** Play the user's optional intro before allocating the native display buffers. */
  function startIntroVideo(): boolean {
    if (
      !Pip.videoStart ||
      !Pip.videoStop ||
      !Pip.streamPlaying ||
      fs.statSync(DIRECTORY + '/COLOR.TRY') ||
      !fs.statSync(DIRECTORY + '/EMERGENCY.AVI')
    )
      return false;
    introPlaying = true;
    introStarted = getTime();
    try {
      Pip.videoStart(DIRECTORY + '/EMERGENCY.AVI', { x: 40, y: 27 });
      return true;
    } catch (error) {
      try {
        Pip.videoStop();
      } catch (stopError) {}
      // Defer native handoff even if the decoder rejected the clip.
      introFinishAt = getTime() + 0.15;
      return true;
    }
  }

  /** Stop the firmware's video and allow a short drain interval before color drawing. */
  function finishIntroVideo(now: number): void {
    if (introFinishAt) return;
    Pip.videoStop();
    introFinishAt = now + 0.15;
  }

  /** Watch the firmware decoder without drawing while it owns the LCD. */
  function updateIntroVideo(now: number): void {
    checkLeftButton(now);
    const stream = Pip.streamPlaying(),
      videoActive = stream === 'video' || stream === 'both';
    if (
      !introFinishAt &&
      (now - introStarted >= 5 || (now - introStarted >= 0.4 && !videoActive))
    )
      finishIntroVideo(now);
    if (!introFinishAt || now < introFinishAt) return;
    if (videoActive) {
      if (now > introFinishAt + 1) {
        Pip.videoStop();
        if (Pip.streamPlaying() === 'video' || Pip.streamPlaying() === 'both') {
          // Never let both the decoder and native renderer own the LCD.
          unhook();
          return;
        }
      }
      return;
    }
    introPlaying = false;
    introFinishAt = 0;
    // The game clock starts only when the player starts their puzzle session.
    showSetup();
    g.clear();
    initializeColor();
    draw();
  }

  /** A short press is the only confirmation input. */
  function tapLeft(): void {
    const now = getTime();
    if (introPlaying) {
      finishIntroVideo(now);
      return;
    }
    if (currentScreen === Screen.boot) showSetup();
    else if (currentScreen === Screen.setup) startSession(now);
    else if (currentScreen === Screen.countdown) enterPuzzle(now);
    else if (currentScreen === Screen.puzzle && !isAnimatingRoute) {
      const index = cursorRow * GRID_COLUMNS + cursorColumn;
      pendingRows |= 1 << cursorRow;
      tileMasks[index] = rotateTileMask(tileMasks[index]);
      statusMessage = '';
      refreshRoutePreview();
      if (hasValidRoute) startRouteAnimation(now);
      else sound('CLICK');
      dirty = true;
    } else if (currentScreen === Screen.won || currentScreen === Screen.lost)
      showSetup();
  }

  /** The Mk V has no hold argument; inspect its actual left button pin. */
  function checkLeftButton(now: number): void {
    if (pressStarted < 0) return;
    if (typeof KNOB1_BTN === 'undefined' || !KNOB1_BTN.read()) {
      pressStarted = -1;
      if (!holdHandled) tapLeft();
      holdHandled = false;
    } else if (!holdHandled && now - pressStarted >= 0.7) {
      holdHandled = true;
      if (currentScreen === Screen.puzzle && !isAnimatingRoute)
        startRouteAnimation(now);
    }
  }

  /** Handle Mk V left wheel: positive direction is up. */
  function onKnob1(direction: KnobDirection): void {
    'ram';
    if (!active || colorFailed) return;
    const now = getTime();
    if (!direction) {
      if (pressStarted < 0) {
        pressStarted = now;
        holdHandled = false;
      }
      return;
    }
    if (now - lastLeftTurn < 0.025) return;
    lastLeftTurn = now;
    const previousRow = cursorRow;
    if (currentScreen === Screen.setup) {
      configuredSeconds = clamp(configuredSeconds + direction * 60, 15, 5999);
    } else if (currentScreen === Screen.puzzle && !isAnimatingRoute) {
      cursorRow = clamp(cursorRow - direction, 0, GRID_ROWS - 1);
      if (cursorRow === previousRow) return;
      pendingRows |= (1 << previousRow) | (1 << cursorRow);
    } else return;
    Pip.knob1Click(direction);
    playedSound = true;
    dirty = true;
  }

  /** Top scroller turns only: positive direction moves right. */
  function onKnob2(direction: KnobDirection): void {
    'ram';
    if (!active || colorFailed || !direction) return;
    const now = getTime();
    if (now - lastRightTurn < 0.025) return;
    lastRightTurn = now;
    const previousColumn = cursorColumn;
    if (currentScreen === Screen.setup) {
      configuredSeconds = clamp(configuredSeconds + direction, 15, 5999);
    } else if (currentScreen === Screen.puzzle && !isAnimatingRoute) {
      cursorColumn = clamp(cursorColumn + direction, 0, GRID_COLUMNS - 1);
      if (cursorColumn === previousColumn) return;
      pendingRows |= 1 << cursorRow;
    } else return;
    Pip.knob2Click(direction);
    playedSound = true;
    dirty = true;
  }

  /** Clean up only this game's resources; safe if the firmware calls twice. */
  function unhook(): void {
    if (!active) return;
    active = false;
    if (frameTimer !== undefined) clearInterval(frameTimer);
    frameTimer = undefined;
    if (exitTimer !== undefined) clearTimeout(exitTimer);
    exitTimer = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    if (introPlaying) {
      try {
        Pip.videoStop();
      } catch (error) {}
      introPlaying = false;
    }
    if (playedSound) Pip.audioStop();
    nativeRenderer = undefined as never;
    drawCommands = undefined as never;
    textBytes = undefined as never;
    pixelScratch = undefined as never;
    renderArguments = undefined as never;
    workBuffer = undefined;
    errorBuffer = undefined;
    if (markerCreated && previousClean && !colorFailed) {
      try {
        fs.unlinkSync(DIRECTORY + '/COLOR.TRY');
      } catch (error) {}
    }
    g.clear();
  }

  /** Return to the apps list after the button event has finished. */
  function leaveApp(): void {
    exitTimer = undefined;
    unhook();
    delete Pip.remove;
    if (typeof submenuApps === 'function') {
      showMainMenu();
      submenuApps();
    } else E.reboot();
  }

  /** Torch is the in-game exit button on every screen. */
  function onTorch(): void {
    if (active && exitTimer === undefined) exitTimer = setTimeout(leaveApp, 10);
  }

  /** Single 30ms timer: redraw only the affected game rows and never re-blit monochrome over native pixels. */
  function tick(): void {
    if (!active) return;
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
      return;
    }
    if (colorFailed) return;
    if (introPlaying) {
      try {
        updateIntroVideo(getTime());
      } catch (error) {
        try {
          Pip.videoStop();
        } catch (stopError) {}
        introPlaying = false;
        showColorError(String(error));
      }
      return;
    }
    const now = getTime(),
      screenBefore = currentScreen,
      boardBefore = puzzleIndex,
      faultsBefore = faultCount,
      secondsBefore = remainingSeconds,
      highlightBefore = highlightedTiles,
      routeBefore = hasValidRoute,
      messageBefore = statusMessage;
    try {
      updateGame(now);
      checkLeftButton(now);
      if (dirty) {
        if (
          screenBefore === currentScreen &&
          currentScreen === Screen.puzzle &&
          boardBefore === puzzleIndex
        ) {
          // Only rows with cursor, tile, or highlight changes are emitted.
          const changedHighlights = highlightBefore ^ highlightedTiles;
          for (let row = 0; row < GRID_ROWS; row++)
            if (changedHighlights & (63 << (row * GRID_COLUMNS)))
              pendingRows |= 1 << row;
          if (routeBefore !== hasValidRoute) pendingRows |= 1 << exitRow;
          if (faultsBefore !== faultCount) draw(0, 56);
          if (secondsBefore !== remainingSeconds) draw(60, 84);
          for (let row = 0; row < GRID_ROWS; row++)
            if (pendingRows & (1 << row)) draw(86 + row * 43, 126 + row * 43);
          if (messageBefore !== statusMessage) draw(264, 278);
        } else if (
          screenBefore === currentScreen &&
          currentScreen === Screen.countdown &&
          secondsBefore !== remainingSeconds
        ) {
          // Countdown changes only inside the timer and meter panel.
          draw(112, 202);
        } else draw();
        pendingRows = 0;
        dirty = false;
      }
    } catch (error) {
      showColorError(String(error));
    }
  }

  // No firmware writes. The native renderer only controls the on-screen game.
  g.clear();
  active = true;
  Pip.remove = unhook;
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  bootStarted = getTime();
  try {
    if (!startIntroVideo()) {
      initializeColor();
      draw();
    }
  } catch (error) {
    showColorError(String(error));
  }
  frameTimer = setInterval(tick, 30);
})();
