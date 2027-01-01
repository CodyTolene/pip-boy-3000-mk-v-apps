# PIP-CO Idle Frameworks

### Info

**Author:** LlamaYeYe

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [PIP-CO Idle Frameworks for the Pip-Boy 3000](https://github.com/LlamaYeYe/PIP-CO-Idle-Framworks)

### Description

Adds an automatic idle screensaver framework for **The Wand Company Pip-Boy 3000
Mk V**.

After **2 minutes of inactivity**, PIP-CO Idle Frameworks automatically launches
the selected idle animation while keeping the normal Pip-Boy interface as
lightweight as possible when the screensaver is not active.

This is the Mk V version of the PIP-CO Idle Frameworks holotape for the Pip-Boy
3000 (Fallout 3 / Fallout: New Vegas). It opens from **INV > APPS**.

**MAKE SURE TO SET "DISPLAY TIMEOUT" TO "NEVER"** -> through **DATA** ->
**MAINTENANCE**.

### Controls

| Input                                                    | Action                                                 |
| -------------------------------------------------------- | ------------------------------------------------------ |
| Left wheel (rotate)                                      | Move the selection.                                    |
| Right wheel (rotate)                                     | Move the selection, like the left wheel.               |
| Left wheel (press)                                       | Select, toggle, Preview, Disable Screensaver, or Back. |
| Left wheel (hold 2 s)                                    | Leave the app.                                         |
| Top-right torch button                                   | Cycles screen brightness.                              |
| Any wheel or torch input during a preview or screensaver | Ends the preview or the idle animation.                |

### Features

- **2-minute automatic idle timer**
- **PIP-BOY 3000** built-in screensaver
- **3D PIP-PIPES** and **3D PIP-BALL PIPES** built-in screensavers
- **Mesmetron** idle-animation support
- **Pipquarium** integration when the separate Pipquarium app is installed
- Only **one idle provider** is active at a time
- Live **Preview** option for supported idle animations
- A **Disable Screensaver** row switches every screensaver off with one press
- The same menu look as PIP-CO Startup Systems and the 3000a version: the logo
  and the enabled screensaver on the left, the list with a scroll bar on the
  right, and a screen of its own for every screensaver. Everything is drawn
  inside the visible screen.
- Automatically exits the idle animation when either wheel or the torch button
  is used
- Detects existing radio/audio playback so the built-in screensaver does not
  interrupt audio it does not own

### Idle Animations

#### PIP-BOY 3000

The built-in screensaver: the Pip-Boy logo, then bombs falling across a black
screen, with its own audio bed.

#### 3D PIP-PIPES and 3D PIP-BALL PIPES

The classic 3D pipes screensaver in the Pip-Boy's green. Pipes grow across the
screen, turn at rounded bends, and the picture is wiped to start again. In **3D
PIP-BALL PIPES** some joints are shiny balls.

#### Mesmetron

Adds every screensaver of the installed **Mesmetron** app as an available PIP-CO
idle animation, bringing a Fallout-style animated screensaver to the Pip-Boy
when the device has been inactive.

Mesmetron is **not bundled with PIP-CO Idle Frameworks**. The list of
screensavers is read from `USER/MESMETRON/title.min.js`, and the one you choose
is run the way Mesmetron's own launcher runs it. Nothing in `USER/MESMETRON/` is
changed.

#### Pipquarium

Turns the Pip-Boy display into a small Fallout-style **aquarium screensaver**
using the separately installed Pipquarium app.

Pipquarium is **not bundled with PIP-CO Idle Frameworks**. When
`USER/pipquarium.js` is detected, it automatically becomes available as an
idle-animation option. Idle starts the app and stops it again through the app's
own `Pip.remove` cleanup function; an app that does not set `Pip.remove` cannot
be stopped safely, so Idle does not start it.

### Memory & Stability

PIP-CO Idle Frameworks is designed around the limited Espruino memory available
on the Pip-Boy 3000 Mk V.

The settings app is not kept resident. It loads a small watcher
(`RUNTIME.min.js`) that stays in memory after the app closes, waits for two
minutes of inactivity, and then loads only the selected screensaver. Large
components are loaded only when they are needed.

The chosen screensaver is kept in memory only, so it is forgotten when the
Pip-Boy restarts. When you leave the app with **Disable Screensaver** pressed,
the watcher is removed from memory as well.

Memory numbers measured on a PC copy of the Espruino with the built files, not
on a Pip-Boy: the menu takes about 2100 memory blocks while it runs and leaves
about 6 behind when it is closed. The app is started by the Pip-Boy as one
piece, so it cannot be split into a starter and a main file.

If the Pip-Boy has not been restarted since an older Idle Frameworks was
installed, the new app swaps the old resident runtime for the new one by itself.

### Notes

- Mesmetron and Pipquarium are optional. Install them from their own downloads
  if you want them as idle screens.
- If you used an older Idle Frameworks package that shipped its own copy of
  Mesmetron or Pipquarium, delete those copies first. Idle Frameworks no longer
  contains them.

### Firmware tested

Tested on a PC copy of the Espruino with the built `.min.js` files (menu,
Disable Screensaver, both 3D pipes screensavers, and that nothing is drawn
outside the visible screen). Not tried on a real Pip-Boy 3000 Mk V yet; a device
test of the installed files is still needed.

### Credits

@LlamaYeYe

New logo refined with ChatGPT.
