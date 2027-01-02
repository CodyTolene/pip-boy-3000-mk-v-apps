(function (): void {
  // Prop access screen. Optional SD-only service, never real device security.
  const automatic = global.HAMCO_LOCK_AUTO_LAUNCH === true;
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const fs = require('fs');
  const DIRECTORY = 'USER/HAMCOLOCK';
  const CONFIG = DIRECTORY + '/LOCK.JSON';
  let keys =
    'INTERSTATE80 HAM LEGION ENCLAVE NCR NCRSEAL REDTALON FIENDS VANGRAFFS VAULTTEC BROTHERHOOD ENCLAVE1 GUNNERS OPERATORS KINGS BIGMT TUNNELSNAKES ATOMCATS GREATKHANS FOLLOWERS RESPONDERS VIPERS RANGERS MOTHMAN WHITEGLOVE SMUGGLERS'.split(
      ' ',
    );
  let names =
    "INTERSTATE 80S|H.A.M.|CAESAR'S LEGION|ENCLAVE REMNANTS|NCR|NCR (SEAL)|RED TALON CO.|THE FIENDS|VAN GRAFFS|VAULT-TEC|BROTHERHOOD OF STEEL|ENCLAVE|GUNNERS|OPERATORS|THE KINGS|BIG MT|TUNNEL SNAKES|ATOM CATS|GREAT KHANS|FOLLOWERS OF THE APOCALYPSE|RESPONDERS|VIPERS|RANGERS|MOTHMAN CULT|WHITE GLOVE SOCIETY|SMUGGLERS".split(
      '|',
    );
  const menuOptions = [
    'LOCK NOW',
    'SET PIN',
    'SET FACTION',
    'AUTO MODE',
    'EXIT',
  ];
  const modes: HamcoLockMode[] = ['off', 'startup', 'wake', 'both'];
  let modeIndex = 0,
    bootInstalled = false;
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  let config: HamcoLockConfig = { pin: '', faction: 9, mode: 'off' };
  let screen: HamcoLockScreen = 'create';
  let digits = [0, 0, 0, 0],
    slot = 0,
    firstPin = '',
    selected = 0,
    faction = 9;
  let cachedLogo: string | undefined,
    cachedFaction = -1;
  let notice = '',
    noticeUntil = 0;
  let returnToMain = false;
  let knob1Hooked = false;
  let knob2Hooked = false;
  let torchHooked = false;
  let active = false,
    mediaPlaying = false,
    playedSound = false;
  let timer: number | undefined, exitTimer: number | undefined;
  let ledTimer: number | undefined;
  let ledOwned = false;
  let phaseAt = 0,
    lastLeft = -1,
    lastRight = -1;

  /** Read only the name already configured by the stock Pip-Boy settings. */
  function profileGreeting(): string {
    if (
      typeof settings === 'undefined' ||
      typeof settings.userName !== 'string'
    )
      return 'Welcome';
    const source = settings.userName.trim();
    let name = '';
    // The native font supports printable ASCII. Keep the centered line in bounds.
    for (let index = 0; index < source.length && name.length < 23; index++) {
      const code = source.charCodeAt(index);
      if (code >= 32 && code <= 126) name += source.charAt(index);
    }
    name = name.trim();
    return name ? 'Welcome ' + name : 'Welcome';
  }

  /** The optional resident HAMCo LED effect owns the RGB while customized. */
  function customLedOwner(): boolean {
    const driver = global.HAMCO_LED as Record<string, PipValue> | undefined;
    const state = driver && (driver.s as Record<string, PipValue> | undefined);
    return !!(
      global.HAMCO_TVPIP_LED ||
      global.HAMCO_LED_LOADER ||
      (Pip as PipController & { HAMCoLED?: PipValue }).HAMCoLED ||
      (driver && (!state || state.color !== 0 || state.effect !== 0))
    );
  }

  function ledBrightness(): number {
    return Math.max(0, Math.min(1, Math.pow(2, Pip.brightness / 2) / 1024));
  }

  /** Restore stock RGB only; do not alter LCD, radio/tuning or charging LEDs. */
  function restoreLed(): void {
    if (ledTimer !== undefined) clearTimeout(ledTimer);
    ledTimer = undefined;
    if (!ledOwned) return;
    ledOwned = false;
    if (customLedOwner()) return;
    // RGB is optional. Restore each channel independently so a failed pin
    // operation cannot prevent another channel from being restored.
    const brightness = Pip.sleeping === true ? 0 : ledBrightness();
    try {
      analogWrite(LED_BLUE, 0, { soft: true, freq: 200 });
    } catch (error) {
      // The digital reset below still has a chance to turn blue off.
    }
    try {
      LED_BLUE.write(0);
    } catch (error) {
      // Optional blue reset failed; continue restoring the other channels.
    }
    try {
      analogWrite(LED_RED, brightness, { soft: true });
    } catch (error) {
      // Do not skip green restoration if red is unavailable.
    }
    try {
      analogWrite(LED_GREEN, brightness / 2);
    } catch (error) {
      // LED failure must not interrupt exit or sleep.
    }
  }

  /** One nonblocking RGB flash, using the stock firmware's LED pin aliases. */
  function flashResult(granted: boolean): void {
    restoreLed();
    if (
      Pip.sleeping ||
      customLedOwner() ||
      typeof LED_RED === 'undefined' ||
      typeof LED_GREEN === 'undefined' ||
      typeof LED_BLUE === 'undefined' ||
      typeof analogWrite !== 'function' ||
      typeof Pip.brightness !== 'number'
    )
      return;
    ledOwned = true;
    try {
      const brightness = Math.max(0.15, ledBrightness());
      analogWrite(LED_RED, granted ? 0 : brightness, { soft: true, freq: 200 });
      analogWrite(LED_GREEN, 0, { soft: true, freq: 200 });
      analogWrite(LED_BLUE, granted ? brightness : 0, {
        soft: true,
        freq: 200,
      });
      ledTimer = setTimeout(restoreLed, 480);
    } catch (error) {
      restoreLed();
    }
  }

  /** Accept exactly four digits; no default PIN is accepted. */
  function validPin(pin: string): boolean {
    if (typeof pin !== 'string' || pin.length !== 4) return false;
    for (let index = 0; index < 4; index++) {
      const code = pin.charCodeAt(index);
      if (code < 48 || code > 57) return false;
    }
    return true;
  }

  /** A corrupt or missing SD setting is a fresh setup, never a device lock. */
  function loadConfig(): void {
    try {
      const stat = fs.statSync(CONFIG);
      if (!stat || stat.dir || stat.size > 256) return;
      const saved = JSON.parse(fs.readFileSync(CONFIG)) as HamcoLockConfig;
      if (
        saved &&
        validPin(saved.pin) &&
        typeof saved.faction === 'number' &&
        saved.faction === Math.floor(saved.faction) &&
        saved.faction >= 0 &&
        saved.faction < keys.length
      ) {
        config = saved;
        if (!saved.mode || modes.indexOf(saved.mode) < 0) config.mode = 'off';
        faction = saved.faction;
        // An app selection is settings; only an automatic prompt or LOCK NOW
        // requests a PIN. There is no permanent system lock state.
        screen = automatic ? 'login' : 'settings';
      }
    } catch (error) {
      // Missing/unreadable or malformed settings: keep fresh PIN setup.
    }
  }

  /** Write only after an explicit user-confirmed change, to the SD card. */
  function saveConfig(
    pin: string,
    nextFaction: number,
    nextMode?: HamcoLockMode,
  ): boolean {
    // Espruino does not parse default-valued function parameters.
    if (nextMode === undefined) nextMode = config.mode || 'off';
    if (!validPin(pin)) return false;
    if (
      pin === config.pin &&
      nextFaction === config.faction &&
      nextMode === config.mode
    )
      return true;
    const next: HamcoLockConfig = {
      pin: pin,
      faction: nextFaction,
      mode: nextMode,
    };
    try {
      if (!fs.statSync(DIRECTORY)) fs.mkdir(DIRECTORY);
      if (!fs.writeFileSync(CONFIG, JSON.stringify(next))) return false;
      config = next;
      return true;
    } catch (error) {
      // The caller shows SAVE FAILED; keep the previous in-memory settings.
      return false;
    }
  }

  /** Enable the small optional service in RAM, without writing boot code. */
  function armAuto(nextMode: HamcoLockMode): boolean {
    try {
      if (nextMode === 'off') {
        const service = global.HAMCO_LOCK_AUTO as Record<string, PipValue>;
        if (service && typeof service.stop === 'function') service.stop();
        return true;
      }
      const path = DIRECTORY + '/SERVICE.JS';
      const stat = fs.statSync(path);
      if (!stat || stat.dir || stat.size > 12000) {
        global.HAMCO_LOCK_TRACE = 'NO SERVICE';
        return false;
      }
      global.HAMCO_LOCK_BOOT_REQUEST = false;
      global.HAMCO_LOCK_MODE_REQUEST = nextMode;
      // Espruino's eval retains the caller closure, even in indirect form.
      // Execute in a fresh global-scope function so the service does not hold
      // the entire app and launcher in memory after exit.
      new Function(fs.readFileSync(path))();
      return global.HAMCO_LOCK_AUTO_RESULT === true;
    } catch (error) {
      global.HAMCO_LOCK_TRACE = 'SERVICE ERROR';
      return false;
    } finally {
      delete global.HAMCO_LOCK_BOOT_REQUEST;
      delete global.HAMCO_LOCK_MODE_REQUEST;
      delete global.HAMCO_LOCK_AUTO_RESULT;
    }
  }

  function sound(name: PipBuiltinAudioName): void {
    try {
      Pip.audioStartVar(Pip.audioBuiltin(name));
      playedSound = true;
    } catch (error) {
      // Optional UI audio: the visual response still works.
    }
  }

  /** Hold only the selected faction bitmap in memory. */
  function loadLogo(index: number): void {
    if (cachedFaction === index) return;
    cachedFaction = index;
    cachedLogo = undefined;
    try {
      const path = DIRECTORY + '/' + keys[index] + '.BIN';
      const stat = fs.statSync(path);
      // Verify size before allocating the bitmap, not after the SD read.
      if (!stat || stat.dir || stat.size !== 3540) return;
      const image = fs.readFileSync(path);
      if (
        image.length === 3540 &&
        image.charCodeAt(0) === 136 &&
        image.charCodeAt(1) === 104 &&
        image.charCodeAt(2) === 130
      )
        cachedLogo = image;
    } catch (error) {
      // The fallback renders the faction name instead of a missing image.
    }
  }

  function text(
    label: string,
    x: number,
    y: number,
    size: number,
    color: number,
  ): void {
    if (!G) return;
    G.setColor(color).setFontAlign(0, 0);
    if (size === 28) G.setFontMonofonto28();
    else if (size === 23) G.setFontMonofonto23();
    else if (size === 18) G.setFontMonofonto18();
    else G.setFontMonofonto16();
    G.drawString(label, x, y);
  }

  function logo(index: number, y: number): void {
    if (!G) return;
    if (cachedLogo && cachedFaction === index) G.drawImage(cachedLogo, 132, y);
    else text(keys[index], 200, y + 52, 18, 3);
  }

  /** One clean login strip, with an inverse-video cursor for the selected digit. */
  function pinBoxes(y: number, label: string): void {
    if (!G) return;
    G.setColor(3).fillRect(48, y - 20, 122, y + 20);
    text(label, 85, y, 18, 0);
    G.setColor(3).drawRect(130, y - 20, 352, y + 20);
    for (let index = 0; index < 4; index++) {
      const x = 158 + index * 55;
      if (slot === index) {
        G.setColor(3).fillRect(x - 24, y - 16, x + 24, y + 16);
      }
      text(String(digits[index]), x, y, 28, slot === index ? 0 : 3);
    }
  }

  /** Stock 2bpp framebuffer, never direct LCD memory writes. */
  function draw(): void {
    if (!active || !G || screen === 'video') return;
    G.clear(1);
    if (screen === 'settings' || screen === 'mode' || screen === 'faction')
      G.setColor(2).drawRect(8, 8, 391, 291);
    if (screen === 'settings') {
      text('LOCK SETTINGS', 200, 27, 23, 3);
      text('FACTION: ' + keys[config.faction], 200, 52, 16, 2);
      text('AUTO: ' + (config.mode || 'off').toUpperCase(), 200, 72, 16, 2);
      for (let index = 0; index < menuOptions.length; index++) {
        const y = 110 + index * 29;
        if (selected === index) G.setColor(2).fillRect(46, y - 11, 354, y + 11);
        text(menuOptions[index], 200, y, 18, selected === index ? 3 : 2);
      }
    } else if (screen === 'mode') {
      text('AUTO LOCK MODE', 200, 30, 23, 3);
      for (let index = 0; index < modes.length; index++) {
        const y = 85 + index * 34;
        if (modeIndex === index)
          G.setColor(2).fillRect(52, y - 13, 348, y + 13);
        text(
          (config.mode === modes[index] ? '[X] ' : '[ ] ') +
            modes[index].toUpperCase(),
          200,
          y,
          18,
          3,
        );
      }
      text('STARTUP REQUIRES BOOT LOADER', 200, 218, 16, 2);
      text(
        bootInstalled ? 'BOOT FILE PRESENT' : 'OPTIONAL BOOT FILE ABSENT',
        200,
        258,
        16,
        2,
      );
    } else if (screen === 'faction') {
      text('SELECT FACTION', 200, 27, 23, 3);
      logo(faction, 52);
      text(names[faction], 200, 172, names[faction].length > 24 ? 16 : 18, 3);
      text('LOCK SCREEN PREVIEW', 200, 203, 16, 2);
      text(String(faction + 1) + ' / ' + keys.length, 200, 259, 16, 2);
    } else if (screen === 'create' || screen === 'confirm') {
      text('HAMCO ACCESS CONTROL', 200, 49, 18, 2);
      text('SET LOCK', 200, 88, 28, 3);
      text(
        screen === 'create' ? 'CREATE ACCESS CODE' : 'CONFIRM ACCESS CODE',
        200,
        133,
        18,
        3,
      );
      pinBoxes(189, 'CODE');
    } else {
      logo(config.faction, 31);
      text(profileGreeting(), 200, 157, 23, 3);
      pinBoxes(205, 'LOGIN');
      if (screen === 'granted') text('ACCESS GRANTED', 200, 257, 23, 3);
      else if (notice === 'ACCESS DENIED')
        text('ACCESS DENIED', 200, 257, 18, 3);
    }
    if (notice && notice !== 'ACCESS DENIED') text(notice, 200, 239, 16, 3);
    Pip.blitImage(G, 40, 11);
  }

  function resetDigits(): void {
    digits = [0, 0, 0, 0];
    slot = 0;
  }

  function show(message: string): void {
    notice = message;
    noticeUntil = getTime() + 1.4;
    draw();
  }

  function openSettings(): void {
    screen = 'settings';
    selected = 0;
    notice = '';
    firstPin = '';
    resetDigits();
    draw();
  }

  /** No screen writes while the firmware video owns the display. */
  function stopMedia(): void {
    if (mediaPlaying) {
      mediaPlaying = false;
      try {
        Pip.videoStop();
      } catch (error) {
        // A missing/failed decoder must not block audio or listener cleanup.
      }
    }
    if (playedSound) {
      playedSound = false;
      try {
        Pip.audioStop();
      } catch (error) {
        // The stream may already have ended; continue exit normally.
      }
    }
  }

  function finishGrant(): void {
    stopMedia();
    // Successful access always resumes the normal Pip-Boy menu.
    returnToMain = true;
    onTorch();
  }

  function startVideo(): void {
    const path = DIRECTORY + '/G.AVI';
    try {
      const stat = fs.statSync(path);
      if (!stat || stat.dir) return finishGrant();
    } catch (error) {
      // Video is optional: a missing or unreadable clip does not prevent access.
      return finishGrant();
    }
    screen = 'video';
    phaseAt = getTime();
    if (G) {
      G.clear();
      Pip.blitImage(G, 40, 11);
    }
    mediaPlaying = true;
    try {
      Pip.videoStart(path, { x: 40, y: 27, repeat: false });
    } catch (error) {
      // A decoder failure is recoverable: stop the attempted stream and exit.
      finishGrant();
    }
  }

  function grant(): void {
    screen = 'granted';
    notice = '';
    phaseAt = getTime();
    flashResult(true);
    try {
      Pip.audioStart(DIRECTORY + '/A.WAV');
      playedSound = true;
    } catch (error) {
      sound('OK2');
    }
    draw();
  }

  function submit(): void {
    const pin = digits.join('');
    if (screen === 'create') {
      firstPin = pin;
      screen = 'confirm';
      resetDigits();
      show('RE-ENTER TO CONFIRM');
    } else if (screen === 'confirm') {
      if (pin !== firstPin) {
        firstPin = '';
        screen = 'create';
        resetDigits();
        sound('CLICK');
        show('CODE MISMATCH');
      } else if (!saveConfig(pin, config.faction)) {
        show('SAVE FAILED');
      } else {
        sound('OK2');
        openSettings();
      }
    } else if (screen === 'login') {
      if (pin === config.pin) grant();
      else {
        resetDigits();
        sound('CLICK');
        flashResult(false);
        show('ACCESS DENIED');
      }
    }
  }

  function choose(): void {
    if (screen === 'settings') {
      if (selected === 0) {
        screen = 'login';
        resetDigits();
        loadLogo(config.faction);
        draw();
      } else if (selected === 1) {
        screen = 'create';
        firstPin = '';
        resetDigits();
        draw();
      } else if (selected === 2) {
        faction = config.faction;
        screen = 'faction';
        loadLogo(faction);
        draw();
      } else if (selected === 3) {
        modeIndex = modes.indexOf(config.mode || 'off');
        if (modeIndex < 0) modeIndex = 0;
        bootInstalled = false;
        try {
          bootInstalled = !!fs.statSync('USER_BOOT/HAMCOLOCK.js');
        } catch (error) {
          // Absent optional bootstrap: display BOOT FILE ABSENT.
        }
        screen = 'mode';
        draw();
      } else onTorch();
    } else if (screen === 'mode') {
      const nextMode = modes[modeIndex];
      const previousMode = config.mode || 'off';
      if (
        nextMode === previousMode &&
        (nextMode === 'off'
          ? !global.HAMCO_LOCK_AUTO
          : !!global.HAMCO_LOCK_AUTO)
      ) {
        openSettings();
        return;
      }
      // The service accepts the requested mode against the existing saved PIN.
      // Arm first so a rejected mode never needs a second SD write to undo it.
      if (!armAuto(nextMode)) {
        if (!armAuto(previousMode)) armAuto('off');
        return show('AUTO NOT AVAILABLE');
      }
      if (!saveConfig(config.pin, config.faction, nextMode)) {
        if (!armAuto(previousMode)) armAuto('off');
        return show('SAVE FAILED');
      }
      openSettings();
    } else if (screen === 'faction') {
      if (saveConfig(config.pin, faction)) {
        sound('OK');
        openSettings();
      } else show('SAVE FAILED');
    } else if (screen === 'granted' || screen === 'video') finishGrant();
    else submit();
  }

  /** Positive left-wheel movement is up on Mk V. */
  function onKnob1(direction: KnobDirection): void {
    if (!active || getTime() - lastLeft < 0.03) return;
    lastLeft = getTime();
    if (!direction) return choose();
    if (screen === 'granted' || screen === 'video') return;
    if (screen === 'settings')
      selected =
        (selected - direction + menuOptions.length) % menuOptions.length;
    else if (screen === 'mode')
      modeIndex = (modeIndex - direction + modes.length) % modes.length;
    else if (screen === 'faction') {
      faction = (faction - direction + keys.length) % keys.length;
      loadLogo(faction);
    } else digits[slot] = (digits[slot] + direction + 10) % 10;
    Pip.knob1Click(direction);
    playedSound = true;
    notice = '';
    draw();
  }

  function onKnob2(direction: KnobDirection): void {
    if (!active || !direction || getTime() - lastRight < 0.03) return;
    lastRight = getTime();
    if (screen === 'granted' || screen === 'video') return;
    if (screen === 'settings')
      selected =
        (selected + direction + menuOptions.length) % menuOptions.length;
    else if (screen === 'mode')
      modeIndex = (modeIndex + direction + modes.length) % modes.length;
    else if (screen === 'faction') {
      faction = (faction + direction + keys.length) % keys.length;
      loadLogo(faction);
    } else slot = (slot + direction + 4) % 4;
    Pip.knob2Click(direction);
    playedSound = true;
    notice = '';
    draw();
  }

  /** Exit is always available and does not require a PIN. */
  function unhook(): void {
    if (!active) return;
    active = false;
    delete global.HAMCO_LOCK_ACTIVE;
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    if (exitTimer !== undefined) clearTimeout(exitTimer);
    exitTimer = undefined;
    if (knob1Hooked) Pip.removeListener('knob1', onKnob1);
    knob1Hooked = false;
    if (knob2Hooked) Pip.removeListener('knob2', onKnob2);
    knob2Hooked = false;
    if (torchHooked) Pip.removeListener('torch', onTorch);
    torchHooked = false;
    stopMedia();
    restoreLed();
    G = undefined;
    cachedLogo = undefined;
    cachedFaction = -1;
    keys = [];
    names = [];
    firstPin = '';
    config.pin = '';
    notice = '';
    resetDigits();
    g.clear();
  }

  function exit(): void {
    exitTimer = undefined;
    unhook();
    delete Pip.remove;
    if (typeof showMainMenu === 'function') {
      showMainMenu();
      if (!automatic && !returnToMain && typeof submenuApps === 'function')
        submenuApps();
    } else E.reboot();
  }

  function onTorch(): void {
    if (active && exitTimer === undefined) exitTimer = setTimeout(exit, 10);
  }

  function tick(): void {
    if (!active) return;
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
      return;
    }
    const now = getTime();
    if (screen === 'granted' && now - phaseAt >= 1.25) startVideo();
    else if (screen === 'video') {
      let stream: string | undefined;
      try {
        stream = Pip.streamPlaying();
      } catch (error) {
        // Do not retry a failed decoder status every poll; finish access once.
        finishGrant();
        return;
      }
      if (
        now - phaseAt >= 5 ||
        (now - phaseAt > 0.5 && stream !== 'video' && stream !== 'both')
      )
        finishGrant();
    } else if (notice && now >= noticeUntil) {
      notice = '';
      draw();
    }
  }

  active = true;
  Pip.remove = unhook;
  global.HAMCO_LOCK_ACTIVE = true;
  try {
    loadConfig();
    if (
      !automatic &&
      config.mode &&
      config.mode !== 'off' &&
      !global.HAMCO_LOCK_AUTO &&
      !armAuto(config.mode)
    ) {
      notice = 'AUTO NOT AVAILABLE';
      noticeUntil = getTime() + 1.4;
    }
    if (automatic && validPin(config.pin)) loadLogo(config.faction);
    g.clear();
    Pip.on('knob1', onKnob1);
    knob1Hooked = true;
    Pip.on('knob2', onKnob2);
    knob2Hooked = true;
    Pip.on('torch', onTorch);
    torchHooked = true;
    draw();
    timer = setInterval(tick, 80);
  } catch (error) {
    // Required screen/listener initialization failed. Undo only registered
    // resources, then surface the error rather than leaving a broken app.
    unhook();
    delete Pip.remove;
    throw error;
  }
})();
