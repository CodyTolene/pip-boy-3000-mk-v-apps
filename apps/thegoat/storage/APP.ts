// =============================================================================
//  Name: G.O.A.T. Test
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/The-GOAT-3000a
//  Pip-Boy 3000 Mk V port of The G.O.A.T. 3000a holotape.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G!.flip = () => Pip.blitImage(G, 40, 11);

  // Keep the Pip-Boy awake during the test; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  // [question, [answers A-D], [skill for each answer]]
  let Q: TheGoatQuestion[] | undefined = [
    [
      'A frenzied Vault scientist yells, "I\'m going to put my quantum harmonizer in your photonic resonation chamber!" What\'s your response?',
      [
        '"But Doctor, wouldn\'t that cause a parabolic destabilization of the fission singularity?"',
        '"Yeah? Up yours too, buddy!"',
        'Say nothing, grab a nearby pipe, and hit the scientist in the head to knock him out.',
        'Say nothing, but slip away before the scientist can continue his rant.',
      ],
      ['Science', 'Speech', 'Melee Weapons', 'Sneak'],
    ],
    [
      "A patient with a strange infection on his foot stumbles into the Clinic. It's spreading fast, but the doctor stepped out. What do you do?",
      [
        'Amputate the foot before the infection spreads.',
        'Scream for help.',
        'Medicate the infected area to the best of your abilities.',
        'Restrain the patient, and merely observe as the infection spreads.',
      ],
      ['Melee Weapons', 'Speech', 'Medicine', 'Science'],
    ],
    [
      "You find a young boy lost in the lower levels. He's hungry and frightened, and has stolen property on him. What do you do?",
      [
        'Give the boy a hug and tell him everything will be okay.',
        'Confiscate the property by force, and leave him there as punishment.',
        "Pick the boy's pocket to take the property for yourself, and leave him to his fate.",
        'Lead the boy to safety, then turn him over to the Overseer.',
      ],
      ['Speech', 'Unarmed', 'Sneak', ''],
    ],
    [
      'You made one of the Vault 101 baseball teams! Which position do you prefer?',
      [
        'Pitcher',
        'Catcher',
        'Designated Hitter',
        'None, you wish the Vault had a soccer team.',
      ],
      ['Explosives', 'Big Guns', 'Melee Weapons', 'Unarmed'],
    ],
    [
      'Your grandmother invites you to tea, but gives you a pistol and orders you to kill another Vault resident. What do you do?',
      [
        'Obey your elder and kill the resident with the pistol.',
        "Offer your most prized possession for the resident's life.",
        "Ask Granny for a minigun instead. After all, you don't want to miss.",
        "Throw your tea in Granny's face.",
      ],
      ['Small Guns', 'Barter', 'Big Guns', 'Explosives'],
    ],
    [
      "Old Mr. Abernathy has locked himself in his quarters again, and you've been ordered to get him out. How do you proceed?",
      [
        'Use a bobby pin to pick the lock on the door.',
        'Trade a Vault hoodlum for his cherry bomb and blow open the lock.',
        'Go to the armory, retrieve a laser pistol, and blow the lock off.',
        'Walk away, and let the old coot rot.',
      ],
      ['Lockpick', 'Explosives', 'Energy Weapons', 'Repair'],
    ],
    [
      "You've been exposed to radiation, and a mutated hand has grown out of your stomach! What's the best course of treatment?",
      [
        'A bullet to the brain.',
        'Large doses of anti-mutagen agent.',
        'Prayer. Maybe God will spare you in exchange for a life of pious devotion.',
        'Removal of the mutated tissue with a precision laser.',
      ],
      ['Small Guns', 'Medicine', 'Barter', 'Energy Weapons'],
    ],
    [
      "A fellow resident has a Grognak the Barbarian comic book, issue number 1. You want it. What's the best way to obtain it?",
      [
        'Trade the comic book for one of your own valuable possessions.',
        'Steal the comic book at gunpoint.',
        'Sneak into his quarters, and steal it from his desk.',
        "Slip knock-out drops into his Nuka-Cola, and take it when he's unconscious.",
      ],
      ['Barter', 'Small Guns', 'Sneak', 'Medicine'],
    ],
    [
      'You decide to play a prank on your father. You sneak into his private restroom when no one is looking, and...',
      [
        'Loosen some bolts on the pipes. When the sink turns on, the room will flood.',
        "Put a firecracker in the toilet. That's sure to cause some chaos.",
        'Break into the medicine cabinet and replace his blood pressure pills with sugar pills.',
        "Manipulate the wattage on his razor, so he'll get a shock next time he shaves.",
      ],
      ['Repair', 'Explosives', 'Medicine', 'Lockpick'],
    ],
    [
      'Who is indisputably the most important person in Vault 101: he who shelters us from the harshness of the atomic wasteland?',
      ['The Overseer', 'The Overseer', 'The Overseer', 'The Overseer'],
      ['', '', '', ''],
    ],
  ];
  // skill: [job title, Mr. Brotch's comment]
  let R: Record<string, [string, string]> | undefined = {
    Barter: [
      'VAULT CHAPLAIN',
      "They say the G.O.A.T. never lies. According to this, you're slated to be the next Vault... Chaplain. God help us all.",
    ],
    'Big Guns': [
      'LAUNDRY CANNON OPERATOR',
      "Well, according to this, you're in line to be trained as a Laundry Cannon Operator. First time for everything, indeed.",
    ],
    'Energy Weapons': [
      'PEDICURIST',
      "It's nice to know I can still be surprised. Pedicurist! I might have guessed Manicurist, or even Masseuse. But apparently you're a foot person.",
    ],
    Explosives: [
      'WASTE MANAGEMENT SPECIALIST',
      "It says here you're perfectly suited for a career as a Waste Management Specialist. A specialist, mind you, not just a dabbler. Congratulations!",
    ],
    Lockpick: [
      'VAULT LOYALTY INSPECTOR',
      'Huh. "Vault Loyalty Inspector"... I thought that had been phased out decades ago. Well, sounds like a job right up your alley, hmm?',
    ],
    Medicine: [
      'CLINICAL TEST SUBJECT',
      'Interesting. "Clinical Test Subject"... sounds like something you should excel at. I guess you and your dad will be working together.',
    ],
    'Melee Weapons': [
      'FRY COOK',
      "Looks like the diner's going to get a new Fry Cook. I'll just say this once: hold the mustard, extra pickles. Ha ha ha.",
    ],
    Repair: [
      'JUKEBOX TECHNICIAN',
      "Thank goodness. We're finally getting a new Jukebox Technician. That thing hasn't worked right since old Joe Palmer passed.",
    ],
    Science: [
      'PIP-BOY PROGRAMMER',
      'Well, well. Pip-Boy Programmer, eh? Stanley will finally have someone to talk shop with.',
    ],
    'Small Guns': [
      'TATTOO ARTIST',
      "Huh. I wonder who will be brave enough to be your first customer as the Vault's new Tattoo Artist? I promise it won't be me.",
    ],
    Sneak: [
      'SHIFT SUPERVISOR',
      "Apparently you're management material. You're going to be trained as a Shift Supervisor. Could I be talking to the next Overseer? Stranger things have happened.",
    ],
    Speech: [
      'MARRIAGE COUNSELOR',
      "Wow. Wow. Says here you're going to be the Vault's Marriage Counselor. Almost makes me want to get married, just to be able to avail myself of your services.",
    ],
    Unarmed: [
      'LITTLE LEAGUE COACH',
      "I always thought you'd have a career in professional sports. You're the new Vault Little League coach! Congratulations.",
    ],
  };
  let scores: Record<string, number> | undefined = {},
    qi = -1,
    sel = 0,
    lastKnob = 0,
    wrapCache: TheGoatWrapCache | undefined,
    flipInterval: number | undefined;

  // The Mk V screen bezel is a rounded squircle that hides the outer edge of
  // the display, so everything is drawn at least 8px inside the buffer
  // (x 8-391, y 8-291) and kept out of the rounded corners.

  function drawTitle(): void {
    G!.clear();
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('The', 200, 52)
      .setFontMonofonto36()
      .drawString('G.O.A.T.', 206, 88)
      .setFontMonofonto16()
      .drawString('Press the left wheel to begin your test!', 200, 150)
      .drawRect(26, 132, 374, 168)
      .setFontMonofonto23()
      .drawString('Generalized Occupational', 200, 215)
      .drawString('Aptitude Test', 200, 243);
    G!.flip();
  }

  function wrap(i: number): TheGoatWrapCache {
    if (wrapCache && wrapCache.i === i) return wrapCache;
    G!.setFontMonofonto16();
    wrapCache = {
      i: i,
      q: G!.wrapString(Q![i][0], 368),
      a: Q![i][1].map((t) => G!.wrapString(t, 344)),
    };
    return wrapCache;
  }

  function drawQuestion(): void {
    'ram';
    G!.clear();
    const w = wrap(qi);

    // Question header box, centered so it stays clear of the top corners
    G!
      .setColor(3)
      .drawRect(122, 15, 278, 38)
      .setFontMonofonto16()
      .setFontAlign(0, -1)
      .drawString('QUESTION ' + (qi + 1) + ' OF 10', 200, 18)
      .setFontAlign(-1, -1);

    // Question text
    let y = 44;
    for (let i = 0; i < w.q.length; i++) {
      G!.drawString(w.q[i], 16, y);
      y += 18;
    }
    y += 6;

    // Answers, the selected one on a shaded box. The longest page
    // (question 9) ends at y 281, clear of the rounded bottom corners.
    for (let i = 0; i < 4; i++) {
      const rows = w.a[i];
      const rh = 18 * rows.length + 6;
      if (i === sel) G!.setColor(1).fillRect(18, y, 381, y + rh);
      G!.setColor(i === sel ? 3 : 2);
      for (let r = 0; r < rows.length; r++)
        G!.drawString(rows[r], 26, y + 3 + r * 18);
      y += rh + 3;
    }
    G!.flip();
  }

  function drawResult(): void {
    let best = '',
      top = -1;
    const keys = Object.keys(scores!).sort();
    for (let k = 0; k < keys.length; k++)
      if (scores![keys[k]] > top) {
        top = scores![keys[k]];
        best = keys[k];
      }
    const job = R![best];
    G!.clear();

    G!
      .setColor(3)
      .setFontMonofonto28()
      .setFontAlign(0, -1)
      .drawString('G.O.A.T. RESULTS', 200, 30);

    // Job title in a box sized to fit it
    const hw = G!.setFontMonofonto23().stringWidth(job[0]) / 2 + 10;
    G!.drawRect(200 - hw, 76, 200 + hw, 112).drawString(job[0], 200, 81);

    G!.setColor(2).setFontMonofonto16();
    const flav = G!.wrapString(job[1], 372);
    for (let i = 0; i < flav.length; i++)
      G!.drawString(flav[i], 200, 132 + i * 20);

    G!
      .setColor(3)
      .setFontAlign(0, 1)
      .drawString('Press left wheel to retake the test.', 200, 282);
    G!.flip();
  }

  function nextQuestion(): void {
    qi++;
    if (qi >= 10) return drawResult();
    sel = 0;
    drawQuestion();
  }

  // Move the answer selector (positive = down the list)
  function move(dir: number): void {
    const s = E.clip(sel + dir, 0, 3);
    if (s === sel) return;
    sel = s;
    drawQuestion();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (Pip.knob1Click) Pip.knob1Click(dir);

    if (qi < 0) {
      if (!dir) {
        scores = {};
        nextQuestion();
      }
    } else if (qi >= 10) {
      if (!dir) {
        qi = -1;
        drawTitle();
      }
    } else if (dir) move(-dir);
    else {
      const skill = Q![qi][2][sel];
      if (skill) scores![skill] = (scores![skill] || 0) + 1;
      nextQuestion();
    }
  }

  // Top knob also moves the selector (positive = down the list)
  function onKnob2(dir: KnobDirection): void {
    if (!dir || qi < 0 || qi >= 10) return;
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (Pip.knob2Click) Pip.knob2Click(dir);
    move(dir);
  }

  // Torch button cycles brightness, like the other Mk V apps
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the app. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    G = Q = R = scores = wrapCache = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  // One press of the power button restarts the Pip-Boy, the same as the
  // official apps. The app is unhooked first so the settings it changed
  // (sleep timeout, brightness) are put back before the restart.
  function onPower(): void {
    unhook();
    E.reboot();
  }
  powerWatch = setWatch(onPower, BTN_POWER, {
    debounce: 50,
    edge: 'rising',
    repeat: true,
  });

  if (Pip.audioStop) Pip.audioStop();
  g.clear();
  drawTitle();

  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);

  // Re-blit regularly so the screen keeps the Pip-Boy scanline effect. If the
  // Pip-Boy goes to sleep, the app is unhooked here (the power button restarts
  // the Pip-Boy instead: see onPower).
  flipInterval = setInterval(() => {
    if (Pip.sleeping) unhook();
    else G!.flip();
  }, 50);
})();
