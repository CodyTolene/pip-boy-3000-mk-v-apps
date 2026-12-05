# Book-It

### Info

**Author:** Theeohn

**Website(s):**

- [YouTube Channel](https://www.youtube.com/@TheeohnM)
- [GitHub](https://github.com/Theeohn)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Book-It for the Pip-Boy 3000A](https://github.com/Theeohn/Book-It-3000a)

### Description

A `.txt` file reader for your Pip-Boy. Supports sub-folders to help organize,
and brightness control with the left wheel while reading. Auto-bookmarks on
every page change with two small files next to the `.txt` file you're reading: a
`.sav` (your page) and an `.idx` (where each page starts, kept on the SD card so
long books don't use up the Pip-Boy's memory). Each visit to the library shows a
random line of flavor text from `USER/BOOK_IT/subs.json`.

### Controls

| Input                   | Library                 | Reading                 |
| ----------------------- | ----------------------- | ----------------------- |
| Top-left knob (rotate)  | Scroll the list         | Change brightness       |
| Top-left knob (press)   | Open a folder or `.txt` | Return to the library   |
| Top-right knob (rotate) | Scroll the list         | Previous / next page    |
| Top-right torch button  | Cycle screen brightness | Cycle screen brightness |
| Mode dial               | Leave the app           | Leave the app           |

Select `< EXIT` at the top of the library to return to `INV > APPS`, or `< BACK`
to go up a folder.

### Instructions

1. Create a `TXT` folder in the root of the SD card (Book-It creates it for you
   the first time it runs).
2. Copy your `.txt` files into `TXT`, or into sub-folders inside it (e.g.
   `TXT/Fallout/`). Sub-folders can be nested.
3. Open `INV > APPS > Book-It`, pick a file, and start reading. Your page is
   saved automatically, so the book reopens where you left off.

### Tips

- Plain ASCII text displays best. Windows (CRLF) line endings and tabs are fine.
- Keep folder and file names short so the full path stays manageable.
- Delete a book's `.sav` file to start it over from page 1. Its `.idx` is
  rebuilt as you read.
- If a book's file changes, Book-It notices and starts it over from page 1.
- Add your own flavor text by editing `USER/BOOK_IT/subs.json` (a JSON array of
  strings).

### Credits

- Claude threw most of this together, I'm no programmer but I edited a lot by
  hand.

### License

Copyright (C) 2026 Theeohn Megistus

This app is free software, licensed under the GNU Affero General Public License,
version 3 or (at your option) any later version. It comes with no warranty. See
the [LICENSE](LICENSE) file or
[GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html) for the full terms.

`SPDX-License-Identifier: AGPL-3.0-or-later`
