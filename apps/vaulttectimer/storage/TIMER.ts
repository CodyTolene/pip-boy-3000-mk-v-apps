// =============================================================================
//  Name: Vault-Tec Timer, Timer
//  Authors: @trekker87, @Theeohn
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Vault-Tec-Timer-3000a
// =============================================================================

(function (V: VaultTecTimerApi): void {
  const G = V.G;
  const C = {
    MODES: { SET: 0, RUNNING: 1, PAUSED: 2, DONE: 3 },
    ALERT_TYPES: ['SOUND', 'SCREEN FLASH'],
    SOUND_DIRS: ['ALARM', 'SOUND/ALARM'],
    BEEP: 'BEEP', // built-in sound, used when no .wav files are found
    FIELD_X: [112, 200, 288], // same coordinates as stopwatch.js's time fields
    FIELD_Y: 128, // centered between the TIMER title and the MENU/START row
    FIELD_LABELS: ['h', 'm', 's'], // lowercase, matching stopwatch.js
    FIELD_BOX_HALF: 20, // field highlight box half-height

    // Everything sits at least 8px inside the display, clear of the bezel.
    // MENU/START share one row directly above the ALERT bar, side by side -
    // MENU keeps its normal size, START is enlarged (bigger text, taller box)
    ROW_Y1: 197,
    ROW_Y2: 231,
    MENU_W: 50,
    START_W: 90,
    PAIR_GAP: 12, // gap between the MENU and START boxes

    ALERT_Y1: 241,
    ALERT_Y2: 265,
    ALERT_MAX_W: 340, // widest the ALERT TYPE label may get, in pixels
  };

  const fs = require('fs');
  const S: Partial<VaultTecTimerSaved> = V.store.timer || {};
  let mode = S.p ? C.MODES.PAUSED : C.MODES.SET;
  let time = S.t || [0, 0, 0]; // hours, minutes, seconds
  let alertType = S.a || 0; // 0 = SOUND, 1 = SCREEN FLASH
  let soundDir = C.SOUND_DIRS[0];
  let soundFiles: string[] = [];
  let soundIdx = 0;
  let browsingSound = false; // true while knob1 or knob2 is scrolling soundFiles instead of navigating
  // Unified position for knob1 in SET mode: 0=hour, 1=minute, 2=second,
  // 3=MENU, 4=START, 5=ALERT.
  let pos = 4; // starts on START
  let lastPair = 4; // remembers whether MENU(3) or START(4) was last active
  let lastTop = 1; // remembers whether Hours(0), Minutes(1), or Seconds(2) was last active
  let editing = false;
  let secondsRemaining = S.s || 0;
  let endT = 0; // getTime() when the running countdown reaches zero
  let ticker: number | undefined,
    alarmTicker: number | undefined,
    flashOn: boolean | undefined;
  let savedBrightness: number | undefined;
  let runRow = 0; // RUNNING: 0 = cancel, 1 = menu | PAUSED: 0 = resume, 1 = cancel, 2 = menu
  let alertW: number; // half-width of the ALERT button
  let menuCx: number, startCx: number; // centers of the MENU/START pair

  function loadSoundFiles(): void {
    soundFiles = [];
    for (let d = 0; d < C.SOUND_DIRS.length && !soundFiles.length; d++) {
      try {
        soundFiles = fs
          .readdir('/' + C.SOUND_DIRS[d])
          .filter((n) => n.length > 4 && n.slice(-4).toLowerCase() === '.wav')
          .sort();
        soundDir = C.SOUND_DIRS[d];
      } catch (e) {}
    }
    if (!soundFiles.length) soundFiles = [C.BEEP];

    // Default to the last sound used, else a Klaxon, else the first file
    soundIdx = soundFiles.indexOf(S.n!);
    for (let i = 0; i < soundFiles.length && soundIdx < 0; i++)
      if (soundFiles[i].toLowerCase().indexOf('klaxon') !== -1) soundIdx = i;
    if (soundIdx < 0) soundIdx = 0;
  }

  function alertLabel(): string {
    if (alertType === 1) return '<  ALERT TYPE: SCREEN FLASH  >';
    const name = soundFiles[soundIdx];
    const dot = name.lastIndexOf('.');
    let n = (dot > 0 ? name.slice(0, dot) : name).toUpperCase();
    // Keep long file names inside the screen
    G.setFontMonofonto18();
    while (
      n.length > 1 &&
      G.stringWidth('<  ALERT TYPE: ' + n + '...  >') > C.ALERT_MAX_W
    )
      n = n.slice(0, -1);
    if (n !== (dot > 0 ? name.slice(0, dot) : name).toUpperCase()) n += '...';
    return '<  ALERT TYPE: ' + n + '  >';
  }

  function layoutAlertWidth(): void {
    alertW = G.setFontMonofonto18().stringWidth(alertLabel()) / 2 + 16;
  }

  function layoutButtonPair(): void {
    const totalSpan = C.MENU_W * 2 + C.PAIR_GAP + C.START_W * 2;
    const leftEdge = 200 - totalSpan / 2;
    menuCx = leftEdge + C.MENU_W;
    startCx = leftEdge + C.MENU_W * 2 + C.PAIR_GAP + C.START_W;
  }

  function hms(sec: number): string {
    return (
      V.pad(Math.floor(sec / 3600)) +
      ':' +
      V.pad(Math.floor((sec % 3600) / 60)) +
      ':' +
      V.pad(sec % 60)
    );
  }

  function drawSet(): void {
    layoutAlertWidth();
    G.setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('TIMER', 200, 36);

    for (let i = 0; i < 3; i++) {
      if (pos === i) {
        const x1 = C.FIELD_X[i] - 45;
        const x2 = C.FIELD_X[i] + 45;
        const y1 = C.FIELD_Y - C.FIELD_BOX_HALF;
        const y2 = C.FIELD_Y + C.FIELD_BOX_HALF;
        if (editing) {
          G.setColor(1).fillRect(x1, y1, x2, y2);
        } else {
          G.setColor(3);
          for (let o = 0; o < 3; o++)
            G.drawRect(x1 - o, y1 - o, x2 + o, y2 + o);
        }
      }
      V.field(C.FIELD_X[i], C.FIELD_Y, V.pad(time[i]), C.FIELD_LABELS[i]);
    }

    V.button(menuCx, C.ROW_Y1, C.ROW_Y2, C.MENU_W, 'MENU', 18, pos === 3, true);
    V.button(
      startCx,
      C.ROW_Y1,
      C.ROW_Y2,
      C.START_W,
      'START',
      28,
      pos === 4,
      true,
    );

    if (browsingSound) {
      G.setColor(2).fillRect(
        200 - alertW,
        C.ALERT_Y1,
        200 + alertW,
        C.ALERT_Y2,
      );
      if (pos === 5) {
        G.setColor(3);
        for (let o = 1; o <= 3; o++)
          G.drawRect(
            200 - alertW - o,
            C.ALERT_Y1 - o,
            200 + alertW + o,
            C.ALERT_Y2 + o,
          );
      }
      G.setColor(0)
        .setFontMonofonto18()
        .setFontAlign(0, 0)
        .drawString(alertLabel(), 200, (C.ALERT_Y1 + C.ALERT_Y2) / 2);
    } else {
      V.button(
        200,
        C.ALERT_Y1,
        C.ALERT_Y2,
        alertW,
        alertLabel(),
        18,
        pos === 5,
        true,
      );
    }

    if (pos === 5) {
      G.setColor(2)
        .setFontMonofonto16()
        .setFontAlign(0, 0)
        .drawString(
          alertType
            ? 'Turn right wheel to use a sound'
            : browsingSound
              ? 'Press left wheel to confirm changes'
              : 'Press: change sound. Right wheel: flash',
          200,
          C.ALERT_Y2 + 17,
        );
    }
  }

  function drawRunning(): void {
    G.setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('TIMER RUNNING', 200, 44)
      .setFontMonofonto36()
      .drawString(hms(secondsRemaining), 200, 139);
    G.setColor(2).setFontMonofonto16().drawString(alertLabel(), 200, 189);

    const labels = ['CANCEL', 'MENU'];
    for (let i = 0; i < 2; i++) {
      const x1 = 80 + i * 140;
      G.setColor(2).drawRect(x1, 219, x1 + 120, 243);
      if (runRow === i) {
        G.setColor(3);
        for (let o = 1; o <= 3; o++)
          G.drawRect(x1 - o, 219 - o, x1 + 120 + o, 243 + o);
      }
      G.setColor(3)
        .setFontMonofonto18()
        .drawString(labels[i], x1 + 60, 231);
    }
  }

  function drawPaused(): void {
    G.setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('TIMER PAUSED', 200, 39)
      .setFontMonofonto36()
      .drawString(hms(secondsRemaining), 200, 119);

    const labels = ['RESUME', 'CANCEL', 'MENU'];
    const y1 = 189;
    const y2 = 213;
    for (let i = 0; i < 3; i++) {
      const cx = 90 + i * 110;
      G.setColor(2).drawRect(cx - 48, y1, cx + 48, y2);
      if (runRow === i) {
        G.setColor(3);
        for (let o = 1; o <= 3; o++)
          G.drawRect(cx - 48 - o, y1 - o, cx + 48 + o, y2 + o);
      }
      G.setColor(3)
        .setFontMonofonto16()
        .drawString(labels[i], cx, (y1 + y2) / 2);
    }
  }

  // With the SCREEN FLASH alert, every other half-second the whole screen
  // lights up at full brightness with the text knocked out in black.
  function drawDone(): void {
    if (flashOn) G.setColor(3).fillRect(0, 0, 399, 299);
    G.setColor(flashOn ? 0 : 3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString("** TIME'S UP! **", 200, 113);
    G.setColor(flashOn ? 0 : 2)
      .setFontMonofonto28()
      .drawString('PRESS LEFT WHEEL TO STOP', 200, 203);
  }

  function draw(): void {
    'ram';
    G.clear();
    if (mode === C.MODES.SET) drawSet();
    else if (mode === C.MODES.RUNNING) drawRunning();
    else if (mode === C.MODES.PAUSED) drawPaused();
    else drawDone();
    G.flip();
  }

  function stopTicker(): void {
    if (ticker) clearInterval(ticker);
    ticker = undefined;
  }

  function stopAlarm(): void {
    if (alarmTicker) clearInterval(alarmTicker);
    alarmTicker = undefined;
    flashOn = false;
    if (savedBrightness !== undefined) {
      Pip.brightness = savedBrightness;
      Pip.updateBrightness();
      savedBrightness = undefined;
    }
    Pip.audioStop();
  }

  // SCREEN FLASH: runs on a 500ms tick so the screen completes one full on/off
  // cycle every second, at full brightness. SOUND: plays the selected .wav file
  // from the ALARM folder on a loop until dismissed (or a built-in beep if none).
  function startAlarm(): void {
    if (alertType === 1) {
      savedBrightness = Pip.brightness;
      Pip.brightness = 20;
      Pip.updateBrightness();
      alarmTicker = setInterval(function (): void {
        flashOn = !flashOn;
        draw();
      }, 500);
      return;
    }
    const name = soundFiles[soundIdx];
    if (name === C.BEEP) {
      alarmTicker = setInterval(function (): void {
        Pip.audioStartVar(Pip.audioBuiltin('OK2'));
      }, 700);
      return;
    }
    try {
      Pip.audioStart(soundDir + '/' + name, { repeat: true });
    } catch (e) {
      console.log('[VAULT-TEC TIMER] audioStart failed: ' + e);
    }
  }

  // Count down from the clock rather than tick counts so it doesn't drift
  function runTicker(): void {
    mode = C.MODES.RUNNING;
    runRow = 0;
    endT = getTime() + secondsRemaining;
    draw();
    ticker = setInterval(function (): void {
      const s = Math.max(0, Math.ceil(endT - getTime()));
      if (s === secondsRemaining) return;
      secondsRemaining = s;
      if (s <= 0) {
        stopTicker();
        mode = C.MODES.DONE;
        startAlarm();
      }
      draw();
    }, 200);
  }

  function startTimer(): void {
    secondsRemaining = time[0] * 3600 + time[1] * 60 + time[2];
    if (secondsRemaining <= 0) return;
    V.ok();
    runTicker();
  }

  function cancelTimer(): void {
    stopTicker();
    mode = C.MODES.SET;
    draw();
  }

  // Leaves for the title menu. If a countdown is in progress it is paused
  // (ticker stopped, secondsRemaining preserved) rather than cancelled, so
  // selecting TIMER again from the menu resumes it. A brief notice is shown
  // before navigating away.
  function goToMenuFromRunning(): void {
    stopTicker();
    mode = C.MODES.PAUSED;
    runRow = 0;
    G.clear();
    G.setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('TIMER PAUSED', 200, 139);
    G.flip();
    V.goTo('USER/VAULT_TEC_TIMER/title.min.js');
  }

  // knob1 press — behavior depends on mode/pos
  function onPress(): void {
    if (mode === C.MODES.SET) {
      if (pos <= 2) {
        editing = !editing;
        V.ok();
        draw();
      } else if (pos === 3) {
        V.ok();
        V.goTo('USER/VAULT_TEC_TIMER/title.min.js');
      } else if (pos === 4) {
        startTimer();
      } else if (pos === 5 && alertType === 0) {
        browsingSound = !browsingSound;
        V.ok();
        draw();
      }
    } else if (mode === C.MODES.RUNNING) {
      V.ok();
      if (runRow === 0) cancelTimer();
      else goToMenuFromRunning();
    } else if (mode === C.MODES.PAUSED) {
      V.ok();
      if (runRow === 0) runTicker();
      else if (runRow === 1) cancelTimer();
      else V.goTo('USER/VAULT_TEC_TIMER/title.min.js');
    } else if (mode === C.MODES.DONE) {
      stopAlarm();
      mode = C.MODES.SET;
      draw();
    }
  }

  // Adjusts the currently-locked time field by -dir (so rotating "down",
  // dir=+1, decreases the value and "up", dir=-1, increases it). If the
  // adjustment would go out of the field's range, editing is exited
  // instead and the caller should continue on to normal navigation.
  function adjustFieldOrExit(dir: number): boolean {
    const max = pos === 0 ? 99 : 59;
    const next = time[pos] - dir;
    if (next < 0 || next > max) {
      editing = false;
      return false;
    }
    time[pos] = next;
    return true;
  }

  // Moves pos vertically across rows:
  // Row 0: time fields [0: Hours, 1: Minutes, 2: Seconds]
  // Row 1: [3: MENU, 4: START]
  // Row 2: [5: ALERT]
  function moveVertical(dir: number): void {
    if (pos <= 2) {
      lastTop = pos;
      if (dir > 0) {
        if (pos === 0) {
          pos = 3; // Hours -> MENU
          lastPair = 3;
        } else if (pos === 2) {
          pos = 4; // Seconds -> START
          lastPair = 4;
        } else {
          pos = lastPair; // Minutes -> last active of MENU or START
        }
      }
    } else if (pos === 3 || pos === 4) {
      lastPair = pos;
      if (dir > 0) {
        pos = 5; // MENU/START -> ALERT
      } else if (lastTop === 1) {
        pos = 1; // back to Minutes if last came from there
      } else if (pos === 3) {
        pos = 0; // MENU -> Hours
      } else {
        pos = 2; // START -> Seconds
      }
    } else if (pos === 5 && dir < 0) {
      pos = lastPair; // ALERT -> last active of MENU/START
    }
  }

  function nextSound(dir: number): boolean {
    const prev = soundIdx;
    soundIdx = (soundIdx + dir + soundFiles.length) % soundFiles.length;
    return soundIdx !== prev;
  }

  // knob1 rotate — in SET mode: adjusts the locked field's value while
  // editing (auto-exiting and continuing to navigate once out of range);
  // otherwise moves vertically across rows.
  function onKnob1(dir: number): void {
    if (!dir) return onPress();
    const raw = dir;
    dir = -dir; // Mk V knob1 is positive = up; below, positive = down
    let changed = false;
    if (mode === C.MODES.SET) {
      if (browsingSound) {
        changed = nextSound(dir);
      } else if (editing && pos <= 2 && adjustFieldOrExit(dir)) {
        changed = true;
      } else {
        const prev = pos;
        moveVertical(dir);
        changed = pos !== prev;
      }
    } else if (mode === C.MODES.RUNNING || mode === C.MODES.PAUSED) {
      const prev = runRow;
      runRow = E.clip(runRow + dir, 0, mode === C.MODES.RUNNING ? 1 : 2);
      changed = runRow !== prev;
    }
    if (changed) {
      Pip.knob1Click(raw);
      draw();
    }
  }

  // Handles knob2's horizontal navigation once not editing: cycles the
  // three time fields, toggles MENU/START, or cycles the alert type.
  function horizontalNav(dir: number): boolean {
    if (pos <= 2) {
      const prev = pos;
      pos = (pos + dir + 3) % 3;
      lastTop = pos;
      return pos !== prev;
    } else if (pos === 3 || pos === 4) {
      pos = pos === 3 ? 4 : 3;
      lastPair = pos;
      return true;
    } else if (pos === 5) {
      const prev = alertType;
      alertType = (alertType + dir + 2) % 2;
      return alertType !== prev;
    }
    return false;
  }

  // knob2 rotate — in SET mode: adjusts values or sound selection while
  // editing/browsing; otherwise cycles between time fields, MENU/START, or
  // alert type. Moves between buttons while RUNNING/PAUSED.
  function onKnob2(dir: KnobDirection): void {
    if (!dir) return;
    let changed = false;
    if (mode === C.MODES.RUNNING || mode === C.MODES.PAUSED) {
      const prev = runRow;
      runRow = E.clip(runRow + dir, 0, mode === C.MODES.RUNNING ? 1 : 2);
      changed = runRow !== prev;
    } else if (mode === C.MODES.SET) {
      if (browsingSound) changed = nextSound(dir);
      else if (editing && pos <= 2 && adjustFieldOrExit(dir)) changed = true;
      else changed = horizontalNav(dir);
    }
    if (changed) {
      Pip.knob2Click(dir);
      draw();
    }
  }

  Pip.audioStop();
  loadSoundFiles();
  layoutButtonPair();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  draw();

  V.screen = {
    remove: function (): void {
      stopTicker();
      stopAlarm();
      Pip.removeListener('knob1', onKnob1);
      Pip.removeListener('knob2', onKnob2);
      // Remember the settings, and a paused countdown, for next time
      V.store.timer = {
        t: time,
        a: alertType,
        n: soundFiles[soundIdx],
        p: mode === C.MODES.PAUSED,
        s: secondsRemaining,
      };
    },
  };
})((Pip as VaultTecTimerPip).VTT!);
