/**
 * Types for File Explorer (`app.ts`).
 */

/** What `FileExplorer()` returns. */
interface FileExplorerApp {
  run: () => void;
}

/** One row of the File Explorer listing. */
interface FileExplorerEntry {
  name: string;
  /** Full path, starting with `/`. */
  path: string;
  type: 'file' | 'dir';
  /** Number of folders between the root and this entry. */
  depth: number;
}

/** The PipUI+ bootloader switch File Explorer turns off, when it is installed. */
interface FileExplorerPipUi {
  enableRamScan?: boolean;
}
