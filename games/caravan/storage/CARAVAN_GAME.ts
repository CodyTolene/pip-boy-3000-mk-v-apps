/*
 * CARAVAN - the match
 *
 * Holds the state of one match (decks, hands, caravans, whose turn it is and
 * what the wheels are selecting) and runs the turns. The rules and the
 * computer player are in CARAVAN_GAME_ENGINE, the drawing in
 * CARAVAN_DRAW_SCREEN and the sound in CARAVAN_GAME_AUDIO; they are loaded
 * when the first match starts. Everything a match holds is set to 0 when it
 * ends, so the memory is free while the result screen and menus are open.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanGameApi,
): CaravanGameModule {
  const fs = api[0];
  const basePath = api[1];
  const ui = api[4];
  let engine: CaravanEngine | 0 = 0;
  let renderer: CaravanRenderer | 0 = 0;
  let audio: CaravanGameAudio | 0 = 0;
  let playerDeck: Uint8Array | 0 = 0;
  let cpuDeck: Uint8Array | 0 = 0;
  // Next card to draw from each deck.
  let playerDeckPosition = 0;
  let cpuDeckPosition = 0;
  let playerHand: CaravanCards | 0 = [];
  let cpuHand: CaravanCards | 0 = [];
  let playerCaravans: CaravanCaravans | 0 = [[], [], []];
  let cpuCaravans: CaravanCaravans | 0 = [[], [], []];
  let playerDirections: CaravanDirections | 0 = new Int8Array(3);
  let cpuDirections: CaravanDirections | 0 = new Int8Array(3);
  let handIndex = 0;
  let laneIndex = 0;
  let cpuTurn = 0;
  let turnCount = 0;
  let finished = 0;
  let removed = 0;
  // Action menu: 0 closed, 1 card actions, 2 track actions.
  let actionMenu = 0;
  let actionSelection = 0;
  let cpuTimer = 0;
  let bootTimer = 0;
  let finishTimer = 0;
  let ready = 0;
  let inputAttached = 0;
  // Playing a face card: 0 no, 1 choosing the board, 2 choosing the card.
  let faceMode = 0;
  // Board the face card goes on: 0 the player's, 1 the opponent's.
  let faceBoard = 0;
  let faceLane = 0;
  // Which number card of that board is targeted, counted over all three
  // caravans, and its index within its caravan.
  let faceCursor = 0;
  let faceBase = -1;
  // Caravan selection: 0 none, 1 placing a number card, 3 browsing tracks.
  let laneMode = 0;
  let message: string | 0 = 'YOUR TURN';
  let renderState: CaravanRenderState | 0 = 0;
  function syncRenderState(): void {
    (renderState as CaravanRenderState)[4] = handIndex;
    (renderState as CaravanRenderState)[5] = laneIndex;
    (renderState as CaravanRenderState)[6] = cpuTurn;
    (renderState as CaravanRenderState)[7] = actionMenu;
    (renderState as CaravanRenderState)[8] = actionSelection;
    (renderState as CaravanRenderState)[9] = faceMode;
    (renderState as CaravanRenderState)[10] = faceBoard;
    (renderState as CaravanRenderState)[11] = faceLane;
    (renderState as CaravanRenderState)[12] = faceBase;
    (renderState as CaravanRenderState)[13] =
      (playerDeck as Uint8Array).length -
      playerDeckPosition +
      (playerHand as CaravanCards).length;
    (renderState as CaravanRenderState)[14] = message as string;
    (renderState as CaravanRenderState)[16] = laneMode;
  }
  function drawGame(): void {
    syncRenderState();
    if (renderer) renderer[0](renderState as CaravanRenderState);
  }
  function redrawStatus(): void {
    syncRenderState();
    if (renderer) renderer[3](renderState as CaravanRenderState);
  }
  function drawPlayerCard(): void {
    if (playerDeckPosition < (playerDeck as Uint8Array).length)
      (playerHand as CaravanCards).push(
        (playerDeck as Uint8Array)[playerDeckPosition++],
      );
  }
  function drawCpuCard(): void {
    if (cpuDeckPosition < (cpuDeck as Uint8Array).length)
      (cpuHand as CaravanCards).push(
        (cpuDeck as Uint8Array)[cpuDeckPosition++],
      );
  }
  // Who has won, or '' while the match goes on. A player whose deck and
  // hand are both empty loses.
  function currentResult(): CaravanOutcome {
    return (
      (engine as CaravanEngine)[7](
        playerCaravans as CaravanCaravans,
        cpuCaravans as CaravanCaravans,
        turnCount,
        playerHand as CaravanCards,
        cpuHand as CaravanCards,
      ) ||
      (playerDeckPosition >= (playerDeck as Uint8Array).length &&
      !(playerHand as CaravanCards).length
        ? 'CPU'
        : cpuDeckPosition >= (cpuDeck as Uint8Array).length &&
            !(cpuHand as CaravanCards).length
          ? 'PLAYER'
          : '')
    );
  }
  function detachInput(): void {
    if (inputAttached) {
      ui.input();
      inputAttached = 0;
    }
  }
  // Releases the match and reports its outcome to the launcher.
  function returnResult(): void {
    const outcome = currentResult() || 'DRAW';
    const callback = api[3];
    finishTimer = 0;
    if (audio) audio[2]();
    ready = 0;
    detachInput();
    renderState = 0;
    message = 0;
    playerDeck =
      cpuDeck =
      playerHand =
      cpuHand =
      playerCaravans =
      cpuCaravans =
      playerDirections =
      cpuDirections =
        0;
    handIndex =
      laneIndex =
      cpuTurn =
      turnCount =
      actionMenu =
      actionSelection =
      faceMode =
      faceBoard =
      faceLane =
      faceCursor =
      laneMode =
        0;
    faceBase = -1;
    process.memory(true);
    if (callback) callback(outcome);
  }
  function finishGame(outcome: CaravanOutcome): void {
    if (finished) return;
    finished = 1;
    cpuTurn = 0;
    detachInput();
    message =
      outcome === 'PLAYER'
        ? 'YOU WIN'
        : outcome === 'CPU'
          ? api[2] + ' WINS'
          : 'DRAW';
    drawGame();
    finishTimer = setTimeout(returnResult, 450);
  }
  // The player has moved: ends the match or hands over to the opponent.
  // `soundKind` is the sound to play (0 card, 1 discard).
  function afterMove(soundKind: number): void {
    const outcome = currentResult();
    turnCount++;
    if (outcome) {
      finishGame(outcome);
      if (audio) audio[1](soundKind);
      return;
    }
    cpuTurn = 1;
    message = (engine as CaravanEngine)[1](cpuCaravans as CaravanCaravans)
      ? api[2] + ' OPENING'
      : api[2] + "'S TURN";
    drawGame();
    if (audio) audio[1](soundKind);
    cpuTimer = setTimeout(runCpuTurn, (engine as CaravanEngine)[11]());
  }
  function showInvalidOpening(): void {
    message = 'INVALID OPENING';
    ui.snd(0, 1);
    redrawStatus();
  }
  function closeActionMenu(redraw: number): void {
    actionMenu = 0;
    actionSelection = 0;
    if (redraw) drawGame();
  }
  function clearFaceTarget(): void {
    faceMode = 0;
    faceBoard = 0;
    faceLane = 0;
    faceCursor = 0;
    faceBase = -1;
  }
  function showInvalidFaceTarget(): void {
    message = 'INVALID TARGET';
    ui.snd(0, 1);
    redrawStatus();
  }
  // Number cards on the board a face card is being played on.
  function faceTargetTotal(): number {
    const caravans = (
      faceBoard ? cpuCaravans : playerCaravans
    ) as CaravanCaravans;
    let count = 0;
    for (let lane = 0; lane < 3; lane++)
      count += (engine as CaravanEngine)[2](caravans[lane]);
    return count;
  }
  // Works out the caravan and card index that `faceCursor` points at.
  function updateFaceBaseFromCursor(): void {
    const caravans = (
      faceBoard ? cpuCaravans : playerCaravans
    ) as CaravanCaravans;
    let cursor = faceCursor;
    faceBase = -1;
    for (let lane = 0; lane < 3; lane++) {
      const count = (engine as CaravanEngine)[2](caravans[lane]);
      if (cursor < count) {
        faceLane = lane;
        faceBase = (engine as CaravanEngine)[3](caravans[lane], cursor);
        return;
      }
      cursor -= count;
    }
  }
  // 1 if the number card may be played on the player's caravan `lane`.
  function lanePlayable(
    lane: number,
    card: number | undefined,
    opening: boolean,
  ): number {
    if (
      lane < 0 ||
      lane > 2 ||
      card === undefined ||
      (opening && (playerCaravans as CaravanCaravans)[lane].length)
    )
      return 0;
    return (engine as CaravanEngine)[4](
      playerCaravans as CaravanCaravans,
      playerDirections as CaravanDirections,
      lane,
      card,
    )
      ? 1
      : 0;
  }
  function openTrackMenu(): void {
    if (finished || cpuTurn || laneMode !== 3) return;
    actionMenu = 2;
    actionSelection = 0;
    syncRenderState();
    ui.snd(1, 1);
    if (renderer) renderer[4](renderState as CaravanRenderState, 0);
  }
  function beginPlayerTurn(): void {
    cpuTimer = 0;
    if (finished) return;
    cpuTurn = 0;
    message = (engine as CaravanEngine)[1](playerCaravans as CaravanCaravans)
      ? 'OPENING - YOUR TURN'
      : 'YOUR TURN';
    syncRenderState();
    if (renderer) renderer[3](renderState as CaravanRenderState);
    if (renderer) renderer[2](renderState as CaravanRenderState, -1);
  }
  // The opponent's move, as chosen by the engine.
  function runCpuTurn(): void {
    const opening = (engine as CaravanEngine)[1](
      cpuCaravans as CaravanCaravans,
    );
    let soundKind: number;
    cpuTimer = 0;
    if (finished) return;
    const move = (engine as CaravanEngine)[12](
      cpuHand as CaravanCards,
      cpuCaravans as CaravanCaravans,
      cpuDirections as CaravanDirections,
      playerCaravans as CaravanCaravans,
      playerDirections as CaravanDirections,
    );
    if (move <= -2) {
      const lane = -move - 2;
      if (
        lane >= 0 &&
        lane < 3 &&
        (cpuCaravans as CaravanCaravans)[lane].length
      ) {
        (cpuCaravans as CaravanCaravans)[lane].splice(
          0,
          (cpuCaravans as CaravanCaravans)[lane].length,
        );
        (cpuDirections as CaravanDirections)[lane] = 0;
        message = api[2] + ' DISBANDED';
        soundKind = 1;
      } else {
        if ((cpuHand as CaravanCards).length)
          (cpuHand as CaravanCards).splice(0, 1);
        drawCpuCard();
        message = api[2] + ' DISCARDED';
        soundKind = 1;
      }
    } else if (move < 0 || !(cpuHand as CaravanCards).length) {
      if ((cpuHand as CaravanCards).length)
        (cpuHand as CaravanCards).splice(0, 1);
      drawCpuCard();
      message = api[2] + ' DISCARDED';
      soundKind = 1;
    } else {
      const cardIndex = move >> 13;
      const board = (move >> 12) & 1;
      const lane = (move >> 10) & 3;
      const baseIndex = (move & 1023) - 1;
      const card = (cpuHand as CaravanCards)[cardIndex];
      if ((engine as CaravanEngine)[0](card))
        (engine as CaravanEngine)[5](
          cpuCaravans as CaravanCaravans,
          cpuDirections as CaravanDirections,
          lane,
          card,
        );
      else if (board)
        (engine as CaravanEngine)[6](
          playerCaravans as CaravanCaravans,
          playerDirections as CaravanDirections,
          lane,
          baseIndex,
          card,
          playerCaravans as CaravanCaravans,
          cpuCaravans as CaravanCaravans,
          playerDirections as CaravanDirections,
          cpuDirections as CaravanDirections,
        );
      else
        (engine as CaravanEngine)[6](
          cpuCaravans as CaravanCaravans,
          cpuDirections as CaravanDirections,
          lane,
          baseIndex,
          card,
          playerCaravans as CaravanCaravans,
          cpuCaravans as CaravanCaravans,
          playerDirections as CaravanDirections,
          cpuDirections as CaravanDirections,
        );
      (cpuHand as CaravanCards).splice(cardIndex, 1);
      if (!opening) drawCpuCard();
      message = api[2] + ' PLAYED';
      soundKind = 0;
    }
    turnCount++;
    const outcome = currentResult();
    if (outcome) {
      finishGame(outcome);
      if (audio) audio[1](soundKind);
      return;
    }
    cpuTurn = 1;
    drawGame();
    if (audio) audio[1](soundKind);
    cpuTimer = setTimeout(beginPlayerTurn, (engine as CaravanEngine)[11]());
  }
  function openActionMenu(): void {
    if (finished || cpuTurn || !(playerHand as CaravanCards).length) return;
    actionMenu = 1;
    actionSelection = 0;
    syncRenderState();
    ui.snd(1, 1);
    if (renderer) renderer[4](renderState as CaravanRenderState, 0);
  }
  function handleRightKnob(dir: KnobDirection): void {
    if (dir) handleKnob(dir);
  }
  // Every wheel event of a match. What a turn or press means depends on
  // what is open: the face-card steps, an action menu, the caravan
  // selection or the hand. The steps are nested function expressions, not
  // separate functions, to keep the shipped code as it was tested.
  function handleKnob(dir: KnobDirection): void {
    if (!ready || finished || cpuTurn) return;
    if (faceMode) {
      (function onFaceKnob(dir: KnobDirection): void {
        if (!dir) {
          (function confirmFaceTarget(): void {
            if (faceMode === 1) {
              if (actionSelection === 2) {
                clearFaceTarget();
                actionMenu = 1;
                actionSelection = 0;
                message = 'YOUR TURN';
                drawGame();
                return;
              }
              faceBoard = actionSelection;
              if (!faceTargetTotal()) {
                showInvalidFaceTarget();
                return;
              }
              faceMode = 2;
              faceCursor = 0;
              updateFaceBaseFromCursor();
              message = 'TARGET CARD';
              ui.snd(1, 1);
              drawGame();
              return;
            }
            if (faceBase < 0) {
              showInvalidFaceTarget();
              return;
            }
            (function finishFacePlay(): void {
              const card = (playerHand as CaravanCards)[handIndex];
              const caravans = (
                faceBoard ? cpuCaravans : playerCaravans
              ) as CaravanCaravans;
              const directions = (
                faceBoard ? cpuDirections : playerDirections
              ) as CaravanDirections;
              if (
                card === undefined ||
                faceBase < 0 ||
                !(engine as CaravanEngine)[6](
                  caravans,
                  directions,
                  faceLane,
                  faceBase,
                  card,
                  playerCaravans as CaravanCaravans,
                  cpuCaravans as CaravanCaravans,
                  playerDirections as CaravanDirections,
                  cpuDirections as CaravanDirections,
                )
              ) {
                showInvalidFaceTarget();
                return;
              }
              clearFaceTarget();
              (playerHand as CaravanCards).splice(handIndex, 1);
              drawPlayerCard();
              if (handIndex >= (playerHand as CaravanCards).length)
                handIndex = Math.max(
                  0,
                  (playerHand as CaravanCards).length - 1,
                );
              actionSelection = 0;
              message = 'CARD PLAYED';
              afterMove(0);
            })();
          })();
          return;
        }
        if (faceMode === 2) {
          const count = faceTargetTotal();
          if (!count) {
            showInvalidFaceTarget();
            return;
          }
          const previousLane = faceLane;
          const previousBase = faceBase;
          faceCursor += dir > 0 ? 1 : -1;
          if (faceCursor < 0) faceCursor = count - 1;
          if (faceCursor >= count) faceCursor = 0;
          updateFaceBaseFromCursor();
          message = 'TARGET CARD';
          syncRenderState();
          ui.snd(0, 1);
          if (renderer)
            renderer[5](
              renderState as CaravanRenderState,
              previousLane,
              previousBase,
            );
          else drawGame();
          return;
        }
        const previous = actionSelection;
        actionSelection += dir > 0 ? 1 : -1;
        if (actionSelection < 0) actionSelection = 2;
        if (actionSelection > 2) actionSelection = 0;
        syncRenderState();
        ui.snd(0, 1);
        if (renderer)
          renderer[4](renderState as CaravanRenderState, 1, previous);
        else drawGame();
      })(dir);
      return;
    }
    if (actionMenu) {
      if (!dir) {
        (function confirmAction(): void {
          if (!actionMenu) return;
          if (actionMenu === 2) {
            if (actionSelection === 0) {
              if (
                (engine as CaravanEngine)[1](playerCaravans as CaravanCaravans)
              ) {
                showInvalidOpening();
                return;
              }
              actionMenu = 0;
              actionSelection = 0;
              (function finishDisband(): void {
                if (laneIndex < 0) return;
                if (!(playerCaravans as CaravanCaravans)[laneIndex].length) {
                  message = 'EMPTY CARAVAN';
                  ui.snd(0, 1);
                  redrawStatus();
                  return;
                }
                laneMode = 0;
                (playerCaravans as CaravanCaravans)[laneIndex].splice(
                  0,
                  (playerCaravans as CaravanCaravans)[laneIndex].length,
                );
                (playerDirections as CaravanDirections)[laneIndex] = 0;
                laneIndex = 0;
                message = 'CARAVAN DISBANDED';
                afterMove(1);
              })();
              return;
            }
            ui.snd(1, 1);
            closeActionMenu(1);
            return;
          }
          if (actionSelection === 0) {
            (function playSelectedCard(): void {
              const card = (playerHand as CaravanCards)[handIndex];
              const opening = (engine as CaravanEngine)[1](
                playerCaravans as CaravanCaravans,
              );
              if (finished || cpuTurn || card === undefined) return;
              if (opening && !(engine as CaravanEngine)[0](card))
                showInvalidOpening();
              else if (opening || (engine as CaravanEngine)[0](card))
                (function startLaneTarget(): void {
                  const card = (playerHand as CaravanCards)[handIndex];
                  const opening = (engine as CaravanEngine)[1](
                    playerCaravans as CaravanCaravans,
                  );
                  let found = -1;
                  for (let lane = 0; lane < 3; lane++)
                    if (lanePlayable(lane, card, opening)) {
                      found = lane;
                      break;
                    }
                  if (found < 0) {
                    message = 'NO VALID CARAVAN';
                    actionMenu = 1;
                    actionSelection = 0;
                    ui.snd(0, 1);
                    drawGame();
                  } else {
                    actionMenu = 0;
                    actionSelection = 0;
                    laneMode = 1;
                    laneIndex = found;
                    message = 'SELECT CARAVAN';
                    drawGame();
                  }
                })();
              else {
                actionMenu = 0;
                actionSelection = 0;
                clearFaceTarget();
                faceMode = 1;
                message = 'SELECT BOARD';
                ui.snd(1, 1);
                drawGame();
              }
            })();
            return;
          }
          if (actionSelection === 1) {
            actionMenu = 0;
            actionSelection = 0;
            if (!(
              finished ||
              cpuTurn ||
              !(playerHand as CaravanCards).length
            )) {
              (playerHand as CaravanCards).splice(handIndex, 1);
              drawPlayerCard();
              if (handIndex >= (playerHand as CaravanCards).length)
                handIndex = Math.max(
                  0,
                  (playerHand as CaravanCards).length - 1,
                );
              message = 'CARD DISCARDED';
              afterMove(1);
            }
            return;
          }
          ui.snd(1, 1);
          closeActionMenu(1);
        })();
        return;
      }
      const previous = actionSelection;
      const last = actionMenu === 2 ? 1 : 2;
      actionSelection += dir > 0 ? 1 : -1;
      if (actionSelection < 0) actionSelection = last;
      if (actionSelection > last) actionSelection = 0;
      syncRenderState();
      ui.snd(0, 1);
      if (renderer) renderer[4](renderState as CaravanRenderState, 0, previous);
      return;
    }
    if (laneMode) {
      (function onLaneKnob(dir: KnobDirection): void {
        let previous: number;
        if (laneMode === 3) {
          if (!dir) {
            openTrackMenu();
            return;
          }
          previous = laneIndex;
          if (dir > 0) {
            if (laneIndex < 2) laneIndex++;
            else {
              laneMode = 0;
              laneIndex = 0;
              handIndex = 0;
              message = 'YOUR TURN';
              ui.snd(0, 1);
              drawGame();
              return;
            }
          } else {
            if (laneIndex > 0) laneIndex--;
            else return;
          }
          syncRenderState();
          ui.snd(0, 1);
          if (renderer)
            renderer[2](renderState as CaravanRenderState, previous);
          else drawGame();
          return;
        }
        if (!dir) {
          (function finishNumberPlay(): void {
            const card = (playerHand as CaravanCards)[handIndex];
            const opening = (engine as CaravanEngine)[1](
              playerCaravans as CaravanCaravans,
            );
            if (card === undefined || laneIndex < 0) return;
            if (!lanePlayable(laneIndex, card, opening)) {
              laneMode = 0;
              actionMenu = 1;
              actionSelection = 0;
              message = opening ? 'INVALID OPENING' : 'INVALID PLAY';
              ui.snd(0, 1);
              drawGame();
              return;
            }
            laneMode = 0;
            (engine as CaravanEngine)[5](
              playerCaravans as CaravanCaravans,
              playerDirections as CaravanDirections,
              laneIndex,
              card,
            );
            laneIndex = 0;
            (playerHand as CaravanCards).splice(handIndex, 1);
            if (!opening) drawPlayerCard();
            if (handIndex >= (playerHand as CaravanCards).length)
              handIndex = Math.max(0, (playerHand as CaravanCards).length - 1);
            message = 'CARD PLAYED';
            afterMove(0);
          })();
          return;
        }
        previous = laneIndex;
        const card = (playerHand as CaravanCards)[handIndex];
        const opening = (engine as CaravanEngine)[1](
          playerCaravans as CaravanCaravans,
        );
        const step = dir > 0 ? 1 : -1;
        let lane = laneIndex + step;
        while (lane >= 0 && lane < 3 && !lanePlayable(lane, card, opening))
          lane += step;
        if (lane < 0 || lane > 2) {
          laneMode = 0;
          actionMenu = 1;
          actionSelection = 0;
          laneIndex = 0;
          message = 'YOUR TURN';
          drawGame();
          ui.snd(0, 1);
          return;
        }
        laneIndex = lane;
        syncRenderState();
        ui.snd(0, 1);
        if (renderer) renderer[2](renderState as CaravanRenderState, previous);
        else drawGame();
      })(dir);
      return;
    }
    if (dir) {
      (function scrollHand(dir: KnobDirection): void {
        if (!dir || !(playerHand as CaravanCards).length) return;
        if (dir < 0 && handIndex === 0) {
          laneMode = 3;
          laneIndex = 2;
          message = 'YOUR TURN';
          ui.snd(0, 1);
          drawGame();
          return;
        }
        const previous = handIndex;
        if (dir > 0) {
          if (handIndex >= (playerHand as CaravanCards).length - 1) return;
          handIndex++;
        } else handIndex--;
        (renderState as CaravanRenderState)[4] = handIndex;
        ui.snd(0, 1);
        if (renderer) renderer[1](renderState as CaravanRenderState, previous);
      })(dir);
      return;
    }
    openActionMenu();
  }
  function dealStartingHands(): void {
    (engine as CaravanEngine)[10](playerDeck as Uint8Array);
    (engine as CaravanEngine)[10](cpuDeck as Uint8Array);
    for (let k = 0; k < 8; k++) {
      drawPlayerCard();
      drawCpuCard();
    }
  }
  // Loads what is not loaded yet and starts a new match.
  function bootMatch(): void {
    bootTimer = 0;
    if (removed) return;
    E.defrag();
    if (!engine)
      engine = loadModule('CARAVAN_GAME_ENGINE.min.js') as CaravanEngine | 0;
    E.defrag();
    if (!renderer)
      renderer = loadModule('CARAVAN_DRAW_SCREEN.min.js', [
        fs,
        basePath,
        ui,
      ]) as CaravanRenderer | 0;
    playerDeck = (engine as CaravanEngine)[9]((engine as CaravanEngine)[8](0));
    cpuDeck = (engine as CaravanEngine)[9]((engine as CaravanEngine)[8](1));
    playerDeckPosition = cpuDeckPosition = 0;
    playerHand = [];
    cpuHand = [];
    playerCaravans = [[], [], []];
    cpuCaravans = [[], [], []];
    playerDirections = new Int8Array(3);
    cpuDirections = new Int8Array(3);
    handIndex =
      laneIndex =
      cpuTurn =
      turnCount =
      finished =
      actionMenu =
      actionSelection =
      laneMode =
        0;
    clearFaceTarget();
    dealStartingHands();
    message = 'OPENING - YOUR TURN';
    renderState = [
      api[2],
      playerHand,
      playerCaravans,
      cpuCaravans,
      handIndex,
      laneIndex,
      cpuTurn,
      actionMenu,
      actionSelection,
      faceMode,
      faceBoard,
      faceLane,
      faceBase,
      0,
      message,
      -1,
      laneMode,
    ];
    drawGame();
    ui.g.flip();
    process.memory(true);
    E.defrag();
    if (!audio)
      audio = loadModule('CARAVAN_GAME_AUDIO.min.js', [fs, basePath]) as
        CaravanGameAudio | 0;
    if (audio) audio[0]();
    ui.input(handleKnob, handleRightKnob);
    inputAttached = 1;
    ready = 1;
  }
  function loadModule(
    file: string,
    args?: CaravanRendererApi | CaravanGameAudioApi,
  ): CaravanLoadedModule | 0 {
    const module = ui.load(file, args);
    process.memory(true);
    return module;
  }
  bootTimer = setTimeout(bootMatch, 1);
  return [
    function (): void {
      if (removed) return;
      removed = 1;
      if (cpuTimer) clearTimeout(cpuTimer);
      if (finishTimer) clearTimeout(finishTimer);
      if (bootTimer) clearTimeout(bootTimer);
      cpuTimer = finishTimer = bootTimer = 0;
      ready = 0;
      detachInput();
      if (audio) audio[3]();
      audio = 0;
      if (renderer) renderer[6]();
      renderer = 0;
      engine = 0;
      renderState = 0;
      message = 0;
      playerDeck =
        cpuDeck =
        playerHand =
        cpuHand =
        playerCaravans =
        cpuCaravans =
        playerDirections =
        cpuDirections =
          0;
      api[3] = 0;
      process.memory(true);
    },
    function (newOpponent?: string): void {
      if (removed || bootTimer) return;
      if (newOpponent) api[2] = newOpponent;
      if (cpuTimer) clearTimeout(cpuTimer);
      if (finishTimer) clearTimeout(finishTimer);
      cpuTimer = finishTimer = 0;
      ready = 0;
      process.memory(true);
      bootTimer = setTimeout(bootMatch, 1);
    },
    function (): void {
      if (removed) return;
      ready = 0;
      detachInput();
      if (renderer) renderer[6]();
      renderer = 0;
      process.memory(true);
      E.defrag();
    },
    function (): void {
      if (removed) return;
      ready = 0;
      detachInput();
      if (renderer) renderer[6]();
      renderer = 0;
      if (audio) audio[3]();
      audio = 0;
      process.memory(true);
      E.defrag();
    },
  ];
};
