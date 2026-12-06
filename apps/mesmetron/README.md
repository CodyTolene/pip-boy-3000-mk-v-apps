# Mesmetron

### Info

**Author:** Theeohn

**Website(s):**

- [Theeohn's YouTube Channel](https://www.youtube.com/@TheeohnM)
- [Theeohn's GitHub](https://github.com/Theeohn)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)

### Description

Screensavers of all kinds rendered locally, no videos. Modular so you can make
and add your own!

### Controls

| Input                   | Action                                                       |
| ----------------------- | ------------------------------------------------------------ |
| Top-left knob (rotate)  | Menu: moves the selection. Screensaver: screen brightness.   |
| Top-left knob (press)   | Menu: starts the selected screensaver.                       |
| Top-left knob (hold)    | Screensaver: returns to the menu.                            |
| Top-right knob (rotate) | Menu: moves the selection. Screensaver: changes the variant. |
| Top-right knob (press)  | Menu: starts the selected screensaver. Screensaver: clears.  |
| Top-right torch button  | Cycles screen brightness.                                    |
| Power button            | Restarts the Pip-Boy.                                        |
| Mode dial               | Leaves the app.                                              |

The Pip-Boy won't go to sleep on its own while the Mesmetron is running. Your
brightness and sleep settings are put back when you leave.

### Screensavers

Each one has three variants on the right wheel, and all of them fill the whole
screen, edge to edge.

| Screensaver | Variants                                   |
| ----------- | ------------------------------------------ |
| BOMBS       | Heavy barrage, light drop, steady drop     |
| BOUNCER     | Clock, RobCo logo, roach                   |
| BURST       | Slow, medium, fast                         |
| FIREWORKS   | 3, 4 or 5 shells in the air at once        |
| MATRIX      | Fast, medium, slow                         |
| RIBBON      | Three speeds and paths                     |
| SHAPES      | Tetrahedron, cube, octahedron              |
| SPIRAL      | Two wires, three wires, two out and two in |
| VORTEX      | Triangles, squares, pentagons              |
| WARP        | Slow, medium, fast                         |
| WEB         | Atomic orbits, twisting helix, starburst   |

### Make Your Own

1. Copy `web.js` from the source as a template. It explains the few rules a
   screensaver follows.
2. Minify it and copy it to `USER/MESMETRON/` on the SD card, e.g.
   `mine.min.js`.
3. Add a line for it, in alphabetical order, to the `ITEMS` list at the top of
   `title.js`, e.g. `{ name: 'MINE', file: 'mine.min.js' }`, then minify that to
   `USER/MESMETRON/title.min.js`.

If a screensaver file can't be loaded, you're sent back to the menu with a
message instead.

### License

Copyright (C) 2026 Theeohn Megistus

This app is free software, licensed under the GNU Affero General Public License,
version 3 or (at your option) any later version. It comes with no warranty. See
the [LICENSE](LICENSE) file or
[GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html) for the full terms.

`SPDX-License-Identifier: AGPL-3.0-or-later`
