/**
 * Types for Book-It, the text file reader (`app.ts`).
 */

/** `BOOK.txt.sav`: where the reader was, and the size of the book it was in. */
interface BookItSaveFile {
  /** Current page, from 0. */
  p: number;
  /** Size of the book in bytes when it was saved. */
  s: number;
}
