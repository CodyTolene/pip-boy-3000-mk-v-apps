/**
 * Types shared by PipBoy Notes (`pipBoyNotes.ts`) and the keyboard library it
 * loads with `require('pbkb')` (`storage/PBKB.ts`, installed as
 * `node_modules/pbkb.js`).
 */

/** One on-screen keyboard, as `initKeyboard()` in the Notes `pbkb` module returns it. */
interface NotesKeyboard {
  /** Lower case, upper case and number/symbol key sets, with their control keys. */
  alphabets: string[][];
  /** Index of the key set in use. */
  selectedAlpha: number;
  /** Index of the highlighted key within the key set. */
  selectedLetter: number;
  /** Top of the highlighted key on the OS content buffer. */
  homeY: number;
  /** Left edge of the highlighted key on the OS content buffer. */
  homeX: number;
  /** Distance of the edit position from the end of the text (always 0). */
  cursor: number;
  /** The text entered so far; set it before `textEntryLoop()` to preload text. */
  assembledString: string;
  /** True once END was chosen; the caller polls this. */
  finished: boolean;
  /** Handle of the 16ms flip interval, or -1 before `textEntryLoop()`. */
  intervalId: number;
  /** The `knob1` listener: `input` bound to this keyboard. */
  _onKnob1: KnobHandler;
  /** Draws key `index` (wrapping around the key set) at x, y. */
  drawLetter(index: number, x: number, y: number): void;
  /** Draws the highlighted key in inverse video. */
  drawSelectedLetter(): void;
  /** Redraws the key wheel and the text box, then flips the OS buffers. */
  drawTextEntry(): void;
  /** Handles one `knob1` event: a turn moves the highlight, a press types. */
  input(d: KnobDirection): void;
  /** Draws the keyboard and starts the flip interval. */
  textEntryLoop(): void;
}

/** The Notes `pbkb` constructor function: called by `new`, with its prototype. */
interface NotesKeyboardConstructor {
  new (): NotesKeyboard;
  (this: NotesKeyboard): void;
  prototype: NotesKeyboard;
}

/** The exports of the Notes `pbkb` module. */
interface NotesKeyboardModule {
  /** Creates a keyboard and makes it the only `knob1` listener. */
  initKeyboard(): NotesKeyboard;
}
