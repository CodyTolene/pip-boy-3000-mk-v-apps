/*
 * CARAVAN - Fallout: New Vegas card game (Pip-Boy 3000 Mk V)
 * Author: @LlamaYeYe
 *
 * Lives in INV > APPS. This file is only the launcher: it owns the screen
 * buffer, the wheel and torch input, the bottle-cap bankroll and the sound
 * volume, and loads one piece of the game at a time from USER/CARAVAN/ so the
 * Pip-Boy's small memory is never full of things that are not on screen:
 *   CARAVAN_MENU          main menu (play, tutorial, sound settings)
 *   CARAVAN_TUTORIAL      how to play
 *   CARAVAN_VOLUME_SOUND  sound and music settings
 *   CARAVAN_GAME          the match itself (loads its own engine, renderer
 *                         and audio)
 *   CARAVAN_RESULT_MENU   win / lose screen after a match
 *   CARAVAN_WIN_AUDIO     short win jingle played before the result screen
 *
 * Each piece is a file that sets Pip.caravanModule to a function. The launcher
 * calls that function with what the piece needs and keeps the object it
 * returns, which has a remove() function (or, for the game, an array of
 * functions).
 *
 * If USER/caravan.pak exists the first thing the app does is unpack it into
 * USER/CARAVAN/ (a one-time install from a single uploaded file), then delete
 * it.
 *
 * Controls: left wheel rotate/press and right wheel rotate as each screen
 * shows; hold the left wheel for 2 seconds to leave the app. The torch cycles
 * brightness.
 */
(function (): void {
  if (Pip.removeSubmenu) {
    Pip.removeSubmenu();
  }
  delete Pip.removeSubmenu;
  if (Pip.remove) {
    Pip.remove();
  }
  delete Pip.remove;
  // Shorthand for the SD-card file module.
  const fs = require('fs');
  // Folder that holds the game's files.
  const basePath = 'USER/CARAVAN/';
  // Single-file installer; unpacked on first run, then emptied.
  const PACK = 'USER/caravan.pak';
  // 400x300 2bpp screen buffer in CCM RAM, blitted to the LCD at (40, 11).
  // Shared with every piece.
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(268468224, 30000)),
  });
  // What every piece may use:
  // { g: the buffer, load, input, snd, notice, reclaim }.
  let ui: CaravanUi | 0 = 0;
  // The loaded piece of each kind; 0 when it is not loaded. Menu, result
  // screen, win jingle and tutorial / sound settings ('tool') return
  // { remove() }.
  let menuModule: CaravanDisposable | 0 = 0;
  // The game returns an array of functions: [0] remove everything, [1] start a
  // new match against an opponent, [2] free the renderer after a match, [3]
  // free the engine and audio for the tutorial/settings.
  let gameModule: CaravanGameModule | 0 = 0;
  let resultModule: CaravanResultModule | 0 = 0;
  let winModule: CaravanDisposable | 0 = 0;
  let toolModule: CaravanDisposable | 0 = 0;
  // One shared timeout used to step between screens (so a button press has
  // fully finished first).
  let timer = 0;
  // Pending exit-to-apps timeout.
  let exitTimer = 0;
  // 50 ms timer: re-sends the buffer to the LCD, polls the power button and
  // times the 2 s hold.
  let flipInterval = 0;
  // 1 once the app has been closed; every callback then does nothing.
  let removed = 0;
  // Bet per match, in bottle caps.
  let ante = 50;
  // Player's bottle caps.
  let funds = 500;
  // Opponent's bottle caps.
  let opponentFunds = 500;
  // Name of the current opponent.
  let opponent = '';
  // settings.idleTimeout before the game switched it off.
  let savedIdleTimeout = 0;
  // 1 while the screen is being kept awake.
  let idleDisabled = 0;
  // 'PLAYER', 'CPU' or 'DRAW' for the match that has just ended.
  let pendingOutcome: CaravanOutcome = '';
  // Caps won (+) or lost (-) in that match.
  let pendingDelta = 0;
  // Which tool is open: 1 = tutorial, 0 = sound settings.
  let toolKind = 0;
  // Current screen's left-wheel handler (set through ui.input).
  let knob1Handler: KnobHandler | 0 = 0;
  // Current screen's right-wheel handler (set through ui.input).
  let knob2Handler: KnobHandler | 0 = 0;
  // Time of the last accepted left-wheel event (30 ms debounce).
  let lastKnob = 0;
  // Wheel used last (1 or 2), so the click sound matches.
  let knobId = 1;
  // Direction of the last wheel turn.
  let knobDir = 1;
  // Time the left wheel was pressed; 0 when it is not held.
  let holdStart = 0;
  // Size of caravan.pak in bytes (0 if there is none).
  let packSize = 0;
  // Cancels the shared screen-change timeout.
  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
  }
  // Frees memory after a screen is unloaded; `deep` also defragments.
  function reclaim(deep?: number): void {
    process.memory(true);
    if (deep) {
      E.defrag();
    }
  }
  // Clears the screen and shows a short centred message.
  function notice(text: string): void {
    G!
      .clear()
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString(text, 200, 150)
      .setFontAlign(-1, -1);
    G!.flip();
  }
  // Loads one piece from USER/CARAVAN/ and calls the function it registers with
  // `args`. Returns what that function returns, or 0 if anything failed.
  function load<TModule extends CaravanLoadedModule>(
    file: string,
    args?: CaravanModuleArgs | TModule | 0,
  ): TModule | 0 {
    let factory: CaravanPieceFactory<TModule> | 0 | undefined = 0;
    try {
      eval(fs.readFile(basePath + file));
      factory = (Pip as CaravanPip).caravanModule as
        CaravanPieceFactory<TModule> | undefined;
      delete (Pip as CaravanPip).caravanModule;
      args = factory ? factory(args as CaravanModuleArgs | undefined) : 0;
    } catch (error) {
      delete (Pip as CaravanPip).caravanModule;
      args = 0;
    }
    factory = 0;
    return args;
  }
  // Sets the current screen's wheel handlers (pass nothing to clear them).
  function input(handler1?: KnobHandler, handler2?: KnobHandler): void {
    knob1Handler = handler1 || 0;
    knob2Handler = handler2 || 0;
  }
  // Left wheel: passes the turn (-1 up, 1 down, 0 press) to the current
  // screen's handler. Remembers when it was pressed for the 2 s hold.
  function onKnob1(dir: KnobDirection): void {
    const now = getTime();
    if (!(now - lastKnob < 0.03)) {
      lastKnob = now;
      knobId = 1;
      knobDir = dir;
      if (!dir) {
        holdStart = now;
      }
      if (knob1Handler) {
        knob1Handler(dir ? (dir > 0 ? -1 : 1) : 0);
      }
    }
  }
  // Right wheel: passes the turn (1 right, -1 left) to the current screen's
  // handler.
  function onKnob2(dir: KnobDirection): void {
    if (dir) {
      knobId = 2;
      knobDir = dir;
      if (knob2Handler) {
        knob2Handler(dir > 0 ? 1 : -1);
      }
    }
  }
  // Torch button: cycles the screen brightness.
  function onTorch(): void {
    Pip.brightness =
      [1, 5, 10, 15, 20].find((level) => level > Pip.brightness) || 1;
    Pip.updateBrightness();
  }
  // Plays a UI sound: the OK sound if `ok`, otherwise the wheel click for the
  // wheel used last. `overlap` mixes it into audio that is already playing.
  function snd(ok: number, overlap?: number): void {
    try {
      if (ok || overlap) {
        const sound = Pip.audioBuiltin(
          ok ? 'OK' : knobId === 2 ? (knobDir > 0 ? 'PREV' : 'NEXT') : 'CLICK',
        );
        if (overlap) {
          Pip.audioStartVar(sound, {
            overlap: true,
          });
        } else {
          Pip.audioStartVar(sound);
        }
      } else if (knobId === 2) {
        Pip.knob2Click(knobDir);
      } else {
        Pip.knob1Click(knobDir);
      }
    } catch (error) {}
  }
  // Stops the Pip-Boy from idling or sleeping while a game is open.
  function disableIdle(): void {
    if (!idleDisabled && typeof settings == 'object') {
      savedIdleTimeout = settings.idleTimeout;
      settings.idleTimeout = 0;
      idleDisabled = 1;
      try {
        Pip.kickIdleTimer();
      } catch (error) {}
    }
  }
  // Gives back the idle setting changed by disableIdle().
  function restoreIdle(): void {
    if (
      idleDisabled &&
      ((settings.idleTimeout = savedIdleTimeout),
      (idleDisabled = 0),
      !Pip.sleeping)
    ) {
      try {
        Pip.kickIdleTimer();
      } catch (error) {}
    }
  }
  // Removes the menu piece.
  function unloadMenu(): void {
    if (menuModule && menuModule.remove) {
      menuModule.remove();
    }
    menuModule = 0;
  }
  // Removes the game piece.
  function unloadGame(): void {
    if (gameModule) {
      gameModule[0]();
    }
    gameModule = 0;
  }
  // Removes the result screen piece.
  function unloadResult(): void {
    if (resultModule && resultModule.remove) {
      resultModule.remove();
    }
    resultModule = 0;
  }
  // Removes the win-jingle piece.
  function unloadWin(): void {
    if (winModule && winModule.remove) {
      winModule.remove();
    }
    winModule = 0;
  }
  // Removes the tutorial / sound-settings piece.
  function unloadTool(): void {
    if (toolModule && toolModule.remove) {
      toolModule.remove();
    }
    toolModule = 0;
  }
  // Takes the bankroll, bet and opponent from a menu or result screen.
  function setState(state?: CaravanSessionState): void {
    if (state) {
      ante = state.ante;
      funds = state.funds;
      if (state.opponentFunds !== undefined) {
        opponentFunds = state.opponentFunds;
      }
      opponent = state.opponent || opponent;
    }
  }
  // Shows the main menu with row `selection` highlighted.
  function loadMenu(selection?: number): void {
    if (!removed) {
      disableIdle();
      unloadTool();
      unloadMenu();
      reclaim();
      menuModule = load<CaravanDisposable>('CARAVAN_MENU.min.js', {
        ui: ui as CaravanUi,
        fs: fs,
        basePath: basePath,
        menuSelection: selection || 0,
        ante: ante,
        funds: funds,
        opponentFunds: opponentFunds,
        opponent: opponent,
        onStartGame: requestGame,
        onOpenTool: requestTool,
        onExit: quit,
      });
      if (!menuModule) {
        notice('CARAVAN FILES MISSING\nHold LEFT WHEEL to quit');
      }
      G!.flip();
    }
  }
  // Menu callback: open the tutorial (`isTutorial`) or the sound settings,
  // after the current press has finished.
  function requestTool(isTutorial: number, state: CaravanSessionState): void {
    if (!removed) {
      setState(state);
      toolKind = isTutorial ? 1 : 0;
      clearTimer();
      timer = setTimeout(beginTool, 8);
    }
  }
  // Unloads the menu (and the game's engine) and loads the tutorial or the
  // sound settings.
  function beginTool(): void {
    timer = 0;
    if (!removed) {
      unloadMenu();
      if (gameModule && gameModule[3]) {
        gameModule[3]();
      }
      reclaim(1);
      if (toolKind) {
        notice('LOADING TUTORIAL...');
      }
      toolModule = load<CaravanDisposable>(
        toolKind ? 'CARAVAN_TUTORIAL.min.js' : 'CARAVAN_VOLUME_SOUND.min.js',
        {
          ui: ui as CaravanUi,
          fs: fs,
          basePath: basePath,
          onExit: toolBack,
          onBack: toolBack,
        },
      );
      if (toolModule) {
        reclaim();
      } else {
        loadMenu(toolKind ? 1 : 3);
      }
    }
  }
  // Tutorial / sound-settings callback: unload it and return to the menu.
  function toolBack(): void {
    if (!removed) {
      clearTimer();
      timer = setTimeout(function (): void {
        timer = 0;
        if (!removed) {
          unloadTool();
          reclaim(1);
          loadMenu(toolKind ? 1 : 3);
        }
      }, 1);
    }
  }
  // Menu callback: start a match.
  function requestGame(state: CaravanSessionState): void {
    if (!removed) {
      setState(state);
      notice('LOADING GAME...');
      clearTimer();
      timer = setTimeout(beginGame, 1);
    }
  }
  // Unloads the menus and loads the game, or starts a new match in an already
  // loaded game.
  function beginGame(): void {
    timer = 0;
    if (!removed) {
      unloadMenu();
      unloadResult();
      unloadWin();
      disableIdle();
      reclaim(1);
      if (gameModule) {
        gameModule[1](opponent);
      } else {
        gameModule = load<CaravanGameModule>('CARAVAN_GAME.min.js', [
          fs,
          basePath,
          opponent,
          finishGame,
          ui as CaravanUi,
        ]);
        reclaim();
        if (!gameModule) {
          loadMenu(0);
        }
      }
    }
  }
  // Loads the result screen piece if it is not loaded yet.
  function ensureResult(): number {
    if (!resultModule) {
      resultModule = load<CaravanResultModule>('CARAVAN_RESULT_MENU.min.js', {
        ui: ui as CaravanUi,
        fs: fs,
        basePath: basePath,
      });
    }
    if (resultModule) {
      return 1;
    } else {
      return 0;
    }
  }
  // Shows the win / lose screen for the match that has just ended.
  function showPendingResult(): void {
    timer = 0;
    if (!removed) {
      reclaim(1);
      if (ensureResult()) {
        (resultModule as CaravanResultModule).show({
          outcome: pendingOutcome,
          delta: pendingDelta,
          opponent: opponent,
          funds: funds,
          opponentFunds: opponentFunds,
          onRematch: rematch,
          onNewOpponent: rematch,
          onBack: resultBack,
        });
        pendingOutcome = '';
        pendingDelta = 0;
      } else {
        loadMenu(0);
      }
    }
  }
  // Win jingle finished: go on to the result screen.
  function winDone(): void {
    winModule = 0;
    if (!removed) {
      clearTimer();
      timer = setTimeout(showPendingResult, 8);
    }
  }
  // Game callback: a match ended with `outcome`. Moves the bet between the
  // players, keeps the bet affordable, then plays the win jingle.
  function finishGame(outcome: CaravanOutcome): void {
    let lowestFunds = 0;
    if (!removed) {
      pendingDelta = 0;
      if (outcome === 'PLAYER') {
        pendingDelta = ante;
        funds += ante;
        opponentFunds -= ante;
        if (opponentFunds < 0) {
          opponentFunds = 0;
        }
      } else if (outcome === 'CPU') {
        pendingDelta = -ante;
        funds -= ante;
        if (funds < 0) {
          funds = 0;
        }
        opponentFunds += ante;
      }
      lowestFunds = funds < opponentFunds ? funds : opponentFunds;
      if (funds < 10 || lowestFunds < 10) {
        ante = 0;
      } else if (ante > lowestFunds) {
        ante = lowestFunds;
      }
      pendingOutcome = outcome;
      clearTimer();
      timer = setTimeout(function (): void {
        timer = 0;
        if (!removed) {
          winModule = load<CaravanDisposable>('CARAVAN_WIN_AUDIO.min.js', [
            fs,
            basePath,
            outcome,
            winDone,
            ui as CaravanUi,
          ]);
          if (!winModule) {
            winDone();
          }
        }
      }, 8);
    }
  }
  // Result screen callback: play again, against `newOpponent` if one is given
  // (the opponent gets 500 fresh caps).
  function rematch(newOpponent?: string): void {
    let lowestFunds = 0;
    if (!removed && !(funds < 10)) {
      if (newOpponent) {
        opponent = newOpponent;
        opponentFunds = 500;
      } else if (opponentFunds < 10) {
        return;
      }
      lowestFunds = funds < opponentFunds ? funds : opponentFunds;
      if (!(lowestFunds < 10)) {
        if (ante < 10) {
          ante = Math.min(50, lowestFunds);
        } else if (ante > lowestFunds) {
          ante = lowestFunds;
        }
        clearTimer();
        timer = setTimeout(beginGame, 1);
      }
    }
  }
  // Result screen callback: free the game's renderer and return to the main
  // menu.
  function resultBack(): void {
    clearTimer();
    timer = setTimeout(function (): void {
      timer = 0;
      if (!removed) {
        unloadResult();
        if (gameModule && gameModule[2]) {
          gameModule[2]();
        }
        reclaim(1);
        timer = setTimeout(function (): void {
          timer = 0;
          if (!removed) {
            reclaim(1);
            loadMenu(0);
          }
        }, 8);
      }
    }, 1);
  }
  // Releases every timer, listener and loaded piece, restores sound volume and
  // idle setting. Safe to call more than once; assigned to Pip.remove.
  function unhook(): void {
    if (flipInterval) {
      clearInterval(flipInterval);
    }
    flipInterval = 0;
    if (exitTimer) {
      clearTimeout(exitTimer);
    }
    exitTimer = 0;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    knob1Handler = knob2Handler = holdStart = 0;
    if (!removed) {
      removed = 1;
      pendingOutcome = '';
      clearTimer();
      unloadMenu();
      unloadGame();
      unloadResult();
      unloadWin();
      unloadTool();
    }
    try {
      Pip.audioStop();
    } catch (error) {}
    try {
      Pip.setVol(33);
    } catch (error) {}
    restoreIdle();
    G = undefined;
    ui = 0;
    g.clear();
  }
  // Closes the app and returns to INV > APPS (or reboots if the menu is
  // unavailable).
  function exit(): void {
    exitTimer = 0;
    Pip.remove!();
    delete Pip.remove;
    if (typeof showMainMenu == 'function') {
      showMainMenu();
      try {
        const appsIndex = Object.keys(
          (MODEINFO[MODE.INV] as CaravanModeInfo).submenu,
        ).indexOf('APPS');
        if (appsIndex >= 0) {
          Pip.mode = MODE.INV;
          sm0 = appsIndex;
          drawHeader(MODE.INV);
          drawFooter();
          submenuApps();
        }
      } catch (error) {
        (Pip as CaravanPipMode).mode = null;
      }
    } else {
      E.reboot();
    }
  }
  // Defers exit() by 10 ms so the press that triggered it is not reused.
  function quit(): void {
    if (!exitTimer) {
      exitTimer = setTimeout(exit, 10);
    }
  }
  G.flip = (): void => Pip.blitImage(G, 40, 11);
  G.clear();
  Pip.remove = unhook;
  ui = {
    g: G,
    load: load,
    input: input,
    snd: snd,
    notice: notice,
    reclaim: reclaim,
  };
  g.clear();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
    } else {
      if (holdStart) {
        if (global.KNOB1_BTN && KNOB1_BTN.read()) {
          if (getTime() - holdStart > 2) {
            holdStart = 0;
            quit();
          }
        } else {
          holdStart = 0;
        }
      }
      G!.flip();
    }
  }, 50);
  try {
    packSize = fs.statSync(PACK)!.size;
  } catch (error) {}
  if (packSize > 0) {
    (function (): void {
      let packFile: EspruinoFile | 0 = 0;
      let manifest: CaravanPackEntry[] | 0 = 0;
      let outFile: EspruinoFile | 0 = 0;
      let entryIndex = 0;
      let bytesLeft = 0;
      let bytesDone = 0;
      let totalBytes = 0;
      let lastPercent = -1;
      function closeFile(file: EspruinoFile | 0): void {
        try {
          if (file) {
            file.close();
          }
        } catch (error) {}
      }
      function fileSize(path: string): number {
        const info = fs.statSync(path);
        if (info) {
          return info.size;
        } else {
          return -1;
        }
      }
      function finish(success: number): void {
        closeFile(outFile);
        closeFile(packFile);
        outFile = packFile = manifest = 0;
        if (!removed) {
          if (success) {
            try {
              fs.unlink(PACK);
            } catch (error) {
              try {
                E.openFile(PACK, 'w').close();
              } catch (e) {}
            }
            notice('CARAVAN INSTALLED');
            timer = setTimeout(function (): void {
              timer = 0;
              loadMenu(0);
            }, 800);
          } else {
            notice(
              'INSTALL FAILED\nUpload caravan.pak again\n\nHold LEFT WHEEL to quit',
            );
          }
        }
      }
      disableIdle();
      notice('INSTALLING CARAVAN...');
      try {
        packFile = E.openFile(PACK, 'r');
        const headerLength = parseInt(packFile.read(8) as string, 10);
        manifest = JSON.parse(
          packFile.read(headerLength) as string,
        ) as CaravanPackEntry[];
        for (let k = 0; k < manifest.length; k++) {
          totalBytes += manifest[k][1];
        }
        if (!totalBytes || 8 + headerLength + totalBytes !== packSize) {
          throw 0;
        }
      } catch (error) {
        finish(0);
        return;
      }
      setTimeout(function step(): void {
        const startedAt = getTime();
        let entry: CaravanPackEntry | 0 = 0;
        let chunk: string | 0 | undefined = 0;
        let legacyPath = '';
        let percent = 0;
        if (removed) {
          finish(0);
        } else {
          try {
            while (getTime() - startedAt < 0.05) {
              if (entryIndex >= (manifest as CaravanPackEntry[]).length) {
                finish(1);
                return;
              }
              entry = (manifest as CaravanPackEntry[])[entryIndex];
              if (!outFile) {
                try {
                  fs.mkdir(entry[0].substr(0, entry[0].lastIndexOf('/')));
                } catch (error) {}
                outFile = E.openFile(entry[0], 'w');
                if (!outFile) {
                  throw 0;
                }
                bytesLeft = entry[1];
              }
              if (bytesLeft > 0) {
                chunk = (packFile as EspruinoFile).read(
                  bytesLeft > 2048 ? 2048 : bytesLeft,
                ) as string | undefined;
                if (!chunk || outFile.write(chunk) !== chunk.length) {
                  throw 0;
                }
                bytesLeft -= chunk.length;
                bytesDone += chunk.length;
                chunk = 0;
              }
              if (bytesLeft <= 0) {
                closeFile(outFile);
                outFile = 0;
                if (fileSize(entry[0]) !== entry[1]) {
                  throw 0;
                }
                legacyPath =
                  'USER/' + entry[0].substr(entry[0].lastIndexOf('/') + 1);
                if (fileSize(legacyPath) === entry[1]) {
                  try {
                    fs.unlink(legacyPath);
                  } catch (error) {}
                }
                entryIndex++;
              }
            }
            percent = Math.floor((bytesDone * 100) / totalBytes);
            if (percent !== lastPercent) {
              lastPercent = percent;
              notice('INSTALLING CARAVAN... ' + percent + '%');
            }
          } catch (error) {
            finish(0);
            return;
          }
          setTimeout(step, 1);
        }
      }, 1);
    })();
  } else {
    timer = setTimeout(function (): void {
      timer = 0;
      loadMenu(0);
    }, 8);
  }
})();
