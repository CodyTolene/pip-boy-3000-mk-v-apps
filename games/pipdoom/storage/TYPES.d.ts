/** The object each Pip-DOOM module's factory returns. */
interface PipDoomRunner {
  /** Starts the module: draws its first screen and hooks the inputs. */
  run: () => void;
}

/** A sprite as stored on the SD card (`USER/PIP_DOOM/*.json`). */
interface PipDoomImageFile {
  width: number;
  height: number;
  /** Bits per pixel. */
  bpp: number;
  /** Colour index drawn as transparent. */
  transparent: number;
  /** Pixel data, base64 encoded. */
  buffer: string;
}

/** A sprite decoded by `loadImage()`, ready for `g.drawImage()`. */
interface PipDoomImage {
  bpp: number;
  /** Pixel data as a binary string. */
  buffer: string;
  height: number;
  transparent: number;
  width: number;
}

/** Switches of the PipUI+ bootloader, when that mod is installed. */
interface PipDoomPipUi {
  enableRamScan?: boolean;
  enableSpecialTab?: boolean;
  enablePerksTab?: boolean;
}

/** The part of the FW.JS radio object the bootstrap (`app.ts`) reads. */
interface PipDoomRadio {
  /** Handle of the radio's tuning interval. */
  tuningInterval?: number;
}
