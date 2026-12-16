# CRT Theme Editor

### Description

Choose how the moving scan line looks on your Pip-Boy.

The Pip-Boy draws every screen through four tables of 16 colours: normal rows,
the dimmer rows in between, and the same two again for rows inside the moving
line. The stock line adds an equal amount of red, green and blue. On a theme
whose main colour is already at full brightness that can only make the line
whiter, which is not what a phosphor screen does.

The styles in this app brighten the line along your theme's own colour instead:

| Style               | What the line does                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| ORIGINAL            | The stock tables.                                                                                             |
| TRIAL 1 PURE COLOUR | The whole picture is 15% dimmer, and the line lifts it back to full. Subtle.                                  |
| TRIAL 4 BRIGHT ROWS | Stock brightness. Inside the line the dim rows rise to full, so the line is about a third brighter.           |
| TRIAL 5 BALANCED    | Stock brightness. Inside the line the dim rows rise halfway and every dark and middle shade goes up one step. |

`GLOW ON BLACK` adds a faint glow of the theme colour to the black background
inside the line (off, low or high).

Changes show at once. `SAVE AND EXIT` stores the tables in the OS settings
(`settings.palette` in `settings.json`), the same place the built-in colour menu
stores its palette, so the Pip-Boy loads them every time it starts.
`EXIT WITHOUT SAVING` puts back what was saved before.

The saved tables stay in force after the app closes: that is what the app is
for. Nothing else on the Pip-Boy is changed.

To go back to the stock line later, save `ORIGINAL` here, or choose
`Set to default` in the Pip-Boy's own colour menu. Changing the theme colour in
that menu also replaces the tables with stock ones; open this app again to
re-apply a style in the new colour.

The STAT and MAP screens are videos, and the firmware draws video without the
moving line, so there is no line to change there (the stock line is absent there
too). With `TRIAL 1 PURE COLOUR` saved, video on those screens is about 15%
dimmer, because that style dims the whole picture and the line that lifts it
back never crosses video.

Tested on a Pip-Boy 3000 Mk V with firmware 1.35.

### Controls

| Input                   | Action                                  |
| ----------------------- | --------------------------------------- |
| Top-left knob (rotate)  | Move between the rows                   |
| Top-right knob (rotate) | Change the style or the glow            |
| Top-left knob (press)   | Change the value, or choose an exit row |
| Top-right torch button  | Cycle screen brightness                 |
| Power button            | Sleep (the app closes itself)           |

### Files

- `USER/crtline.js` (the app)
- `USER/CRTLINE/SET.JSON` (created by the app: your style and glow choice)
- `settings.json` (the OS settings file: the app writes `palette` in it)

### License

This app is licensed under the MIT License.

`SPDX-License-Identifier: MIT`
