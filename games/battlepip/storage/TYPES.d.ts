/**
 * Types for Battle-Pip, a Battleship game against the Pip-Boy
 * (`games/battlepip/storage/APP.ts`).
 *
 * Both grids are 10x10 and stored flat, indexed `row * 10 + col`.
 */

// -- Text ---------------------------------------------------------------------

/** Fonts the message boxes use. */
type BattlePipFontName = 'Monofonto18' | 'Monofonto28' | 'Monofonto36';

/** The Graphics method that selects a BattlePipFontName. */
type BattlePipFontSetter = `setFont${BattlePipFontName}`;

/** One run of text in a message box. */
interface BattlePipTextPart {
  /** The text. */
  t: string;
  /** Its font. */
  f: BattlePipFontName;
  /** Its colour index, 0-3. */
  c: number;
}

/** A wrapped message box, cached by width and text. */
interface BattlePipTextBlock {
  /** One entry per line. */
  lines: BattlePipTextPart[];
  /** Height of each line in pixels. */
  lineH: number[];
  /** Box width in pixels. */
  boxW: number;
  /** Box height in pixels. */
  boxH: number;
}

// -- Layout -------------------------------------------------------------------

/** The game's constants: screen layout, file paths and texts. */
interface BattlePipLayout {
  /** Left edge of the grid. */
  GX: number;
  /** Top edge of the grid. */
  GY: number;
  /** Cell size in pixels. */
  CELL: number;
  /** Centre of the rotated logo. */
  LOGO_X: number;
  /** Grid centre. */
  MID_Y: number;
  /** Centre of the right-hand column. */
  RX: number;
  /** Ship lengths, in placement order. */
  LEN: number[];
  /** Image paths on the SD card. */
  IMG: { title: string };
  /** Sound paths on the SD card. */
  SND: {
    title: string;
    sonar1: string;
    sonar2: string;
    hit: string;
    miss: string;
    win: string;
    lose: string;
    gowin: string;
    golose: string;
  };
  /** Lines of text for the right-hand column. */
  TXT: {
    place: string[];
    pTurn: string[];
    pWin: string[];
    pLose: string[];
    sunkE: string[];
    sunkP: string[];
  };
  /** Message boxes. */
  BLK: {
    win: BattlePipTextPart[];
    lose: BattlePipTextPart[];
    start: BattlePipTextPart[];
  };
  /** Grid size in pixels; added after the literal. */
  GS: number;
}

// -- Game state ---------------------------------------------------------------

/** A grid position. */
interface BattlePipCell {
  /** Row 0-9. */
  row: number;
  /** Column 0-9. */
  col: number;
}

/** A placed ship. */
interface BattlePipShip {
  /** Its length in cells. */
  len: number;
  /** Row of its first cell. */
  row: number;
  /** Column of its first cell. */
  col: number;
  /** 1 when it lies along a row, 0 down a column. */
  horiz: number;
  /** Cells hit so far. */
  hits: number;
  /** 1 once every cell is hit. */
  sunk: number;
}

/** Both players' grids. */
interface BattlePipBoard {
  /** Player's board: ship id (1-5) per cell, 0 for water. */
  pShip: Uint8Array;
  /** Player's board: 0 untried, 1 miss, 2 hit. */
  pHit: Uint8Array;
  /** CPU's board: ship id per cell. */
  eShip: Uint8Array;
  /** CPU's board: 0 untried, 1 miss, 2 hit. */
  eHit: Uint8Array;
}

/** Callback of forCells: row, column and index along the ship. */
type BattlePipCellVisitor = (row: number, col: number, i: number) => void;
