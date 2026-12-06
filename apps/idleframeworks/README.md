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

### Controls

| Input                                                    | Action                                   |
| -------------------------------------------------------- | ---------------------------------------- |
| Left wheel (rotate)                                      | Move the selection.                      |
| Right wheel (rotate)                                     | Move the selection, like the left wheel. |
| Left wheel (press)                                       | Select, toggle, Preview, or Back.        |
| Left wheel (hold 2 s)                                    | Leave the app.                           |
| Top-right torch button                                   | Cycles screen brightness.                |
| Any wheel or torch input during a preview or screensaver | Ends the preview or the idle animation.  |

### Features

- **2-minute automatic idle timer**
- **PIP-BOY 3000** built-in screensaver
- **Mesmetron** idle-animation support
- **Pipquarium** integration when the separate Pipquarium app is installed
- Only **one idle provider** is active at a time
- Live **Preview** option for supported idle animations
- Automatically exits the idle animation when either wheel or the torch button
  is used
- Detects existing radio/audio playback so the built-in screensaver does not
  interrupt audio it does not own

### Idle Animations

#### PIP-BOY 3000

The built-in screensaver: the Pip-Boy logo, then bombs falling across a black
screen, with its own audio bed.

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
Pip-Boy restarts.

### Notes

- Mesmetron and Pipquarium are optional. Install them from their own downloads
  if you want them as idle screens.
- If you used an older Idle Frameworks package that shipped its own copy of
  Mesmetron or Pipquarium, delete those copies first. Idle Frameworks no longer
  contains them.

### Credits

@LlamaYeYe
