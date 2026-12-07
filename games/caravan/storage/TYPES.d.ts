/**
 * Shared types for the Caravan game's lazily loaded modules
 * (`games/caravan/storage/CARAVAN_*.ts`, installed in `USER/CARAVAN/`).
 *
 * Each module file assigns one factory function to `Pip.caravanModule`. The
 * launcher (`app.ts`) evaluates the file, calls the factory with what the
 * module needs and keeps what it returns. Everything here is type-only.
 */

/** Result of a match: who won, `'DRAW'`, or `''` while it is still running. */
type CaravanOutcome = 'PLAYER' | 'CPU' | 'DRAW' | '';

/**
 * One caravan: number cards, each followed by the face cards attached to it.
 * A card is one byte: rank (1-14) in the low four bits, suit (0-3) above.
 */
type CaravanCards = number[];

/** The three caravans of one player. */
interface CaravanCaravans extends Array<CaravanCards> {
  /** Set to 1 once all three caravans have received their opening card. */
  openingComplete?: number;
}

/** Direction of each of the three caravans: 1 up, -1 down, 0 not set yet. */
type CaravanDirections = Int8Array;

/** Bankroll, bet and opponent passed between the launcher and the menus. */
interface CaravanSessionState {
  /** Bet per match, in bottle caps. */
  ante: number;
  /** The player's bottle caps. */
  funds: number;
  /** The opponent's bottle caps. */
  opponentFunds: number;
  /** Name of the opponent. */
  opponent: string;
}

/** Callback that hands the session state back to whoever opened a menu. */
type CaravanSessionCallback = (state: CaravanSessionState) => void;

/** What every loaded module returns at least: a way to unload it. */
interface CaravanDisposable {
  /** Releases the module's listeners, timers and audio. */
  remove: () => void;
}

/** A module handle that also carries a name. */
interface CaravanNamedModule extends CaravanDisposable {
  /** Name of the module. */
  id: string;
}

/** The launcher services shared with every module (`ui` in `app.ts`). */
interface CaravanUi {
  /** The 400x300 2bpp screen buffer. */
  g: Graphics;
  /** Loads `CARAVAN_VOLUME_APPLY` from `USER/CARAVAN/`; 0 if that failed. */
  load(
    file: 'CARAVAN_VOLUME_APPLY.min.js',
    args: CaravanVolumeApplyApi,
  ): CaravanVolumeApplyModule | 0;
  /** Loads `CARAVAN_PLAY_MENU` from `USER/CARAVAN/`; 0 if that failed. */
  load(
    file: 'CARAVAN_PLAY_MENU.min.js',
    args: CaravanPlayMenuApi,
  ): CaravanDisposable | 0;
  /** Loads any module file and calls its factory; 0 if that failed. */
  load(file: string, args?: CaravanModuleArgs): CaravanLoadedModule | 0;
  /** Sets the current screen's wheel handlers; no arguments clears them. */
  input(knob1?: KnobHandler, knob2?: KnobHandler): void;
  /** Plays the OK sound (`ok`) or a wheel click, optionally mixed in. */
  snd(ok: number, overlap?: number): void;
  /** Clears the screen and shows a short centred message. */
  notice(text: string): void;
  /** Collects garbage; `deep` also defragments memory. */
  reclaim(deep?: number): void;
}

/** File access handed to the modules that read the SD card. */
interface CaravanFileApi {
  /** The SD-card file module. */
  fs: FsModule;
  /** Folder that holds the game's files (`USER/CARAVAN/`). */
  basePath: string;
}

/** Arguments of the main menu (`CARAVAN_MENU`). */
interface CaravanMenuApi extends CaravanFileApi, Partial<CaravanSessionState> {
  /** The launcher services. */
  ui: CaravanUi;
  /** Row highlighted when the menu opens. */
  menuSelection?: number;
  /** Starts a match with the given session state. */
  onStartGame?: CaravanSessionCallback | 0;
  /** Opens the tutorial (1) or the sound settings (0). */
  onOpenTool?: ((isTutorial: number, state: CaravanSessionState) => void) | 0;
  /** Leaves the app. */
  onExit?: (() => void) | 0;
}

/** Main menu factory. */
type CaravanMenuFactory = (api: CaravanMenuApi) => CaravanDisposable;

/** Arguments of the bet / deck menu (`CARAVAN_PLAY_MENU`). */
interface CaravanPlayMenuApi extends Partial<CaravanSessionState> {
  /** The launcher services. */
  ui: CaravanUi;
  /** Starts a match with the chosen bet. */
  onStartGame?: CaravanSessionCallback | 0;
  /** Returns to the main menu with the chosen bet. */
  onBack?: CaravanSessionCallback | 0;
}

/** Bet / deck menu factory. */
type CaravanPlayMenuFactory = (api: CaravanPlayMenuApi) => CaravanDisposable;

/** Arguments of the tutorial and the sound settings. */
interface CaravanToolApi extends CaravanFileApi {
  /** The launcher services. */
  ui: CaravanUi;
  /** Called when the tutorial is finished. */
  onExit?: (() => void) | 0;
  /** Called when the sound settings are left. */
  onBack?: (() => void) | 0;
}

/** Tutorial / sound settings factory. */
type CaravanToolFactory = (api: CaravanToolApi) => CaravanNamedModule;

/** Arguments of the music-volume patcher (`CARAVAN_VOLUME_APPLY`). */
interface CaravanVolumeApplyApi extends CaravanFileApi {
  /** The launcher services. */
  ui: CaravanUi;
}

/** Called when the music-volume patch ends; `ok` is 1 on success. */
type CaravanVolumeApplyDone = (ok: number) => void;

/** Music-volume patcher. */
interface CaravanVolumeApplyModule {
  /**
   * Rewrites the music file at the chosen volume. Returns 1 when nothing had
   * to be done, 0 on failure and 2 when the work continues in the background
   * (`done` is then called at the end).
   */
  apply: (done: CaravanVolumeApplyDone | 0) => number;
  /** Finishes a background patch at once. */
  cancel: () => void;
}

/** Music-volume patcher factory. */
type CaravanVolumeApplyFactory = (
  api: CaravanVolumeApplyApi,
) => CaravanVolumeApplyModule;

/** Callback of a sound preview (started / ended); 0 when there is none. */
type CaravanPreviewCallback = (() => void) | 0;

/** WAV file preview used by the sound settings (`CARAVAN_VOLUME_PREVIEW`). */
interface CaravanVolumePreviewModule extends CaravanDisposable {
  /** Plays one WAV file at a volume level (1-15). Returns 1 if it started. */
  start: (
    fileName: string,
    level: number,
    onStart?: CaravanPreviewCallback,
    onDone?: CaravanPreviewCallback,
  ) => number;
  /** Stops the preview. */
  stop: () => void;
  /** 1 while a preview is playing. */
  isActive: () => number;
  /** Always 0: a preview starts at once. */
  isWaiting: () => number;
}

/** WAV preview factory. */
type CaravanVolumePreviewFactory = (
  api: CaravanFileApi,
) => CaravanVolumePreviewModule;

/** Where a clip is in the sound bank: byte offset and length in bytes. */
type CaravanSfxInfo = [number, number];

/** Card sound preview used by the sound settings (`CARAVAN_SFX_ENGINE`). */
interface CaravanSfxModule extends CaravanDisposable {
  /** Looks a clip (0-5) at a volume level (1-15) up in the index file. */
  info: (clip: number, level: number) => CaravanSfxInfo;
  /** Reads 256-byte blocks of a clip's sound data. */
  readPayload: (
    clip: number,
    level: number,
    startBlock?: number,
    blockCount?: number,
  ) => string;
  /** Plays a clip. Returns 1 if it started. */
  startPreview: (
    clip: number,
    level: number,
    onStart?: CaravanPreviewCallback,
    onDone?: CaravanPreviewCallback,
  ) => number;
  /** Stops the preview. */
  stopPreview: () => void;
  /** 1 while a preview is playing. */
  isPreviewing: () => number;
  /** Path of the sound bank file. */
  bankPath: string;
}

/** Card sound preview factory. */
type CaravanSfxFactory = (api: CaravanFileApi) => CaravanSfxModule;

/**
 * What the match hands to the renderer:
 * [0] opponent name, [1] player's hand, [2] player's caravans, [3] opponent's
 * caravans, [4] selected hand card, [5] selected caravan, [6] 1 during the
 * opponent's turn, [7] action menu (0 closed, 1 card, 2 track), [8] selected
 * menu row, [9] face-card step (0 none, 1 choose board, 2 choose card),
 * [10] face-card board (0 player, 1 opponent), [11] face-card caravan,
 * [12] index of the targeted card (-1 none), [13] cards the player has left,
 * [14] status line, [15] first visible hand card (-1 automatic), [16] caravan
 * selection (0 none, 1 placing a card, 3 browsing tracks).
 */
type CaravanRenderState = [
  string,
  CaravanCards,
  CaravanCaravans,
  CaravanCaravans,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
];

/** Arguments of the renderer: file module, base path, launcher services. */
type CaravanRendererApi = [FsModule, string, CaravanUi];

/**
 * The renderer (`CARAVAN_DRAW_SCREEN`):
 * [0] draw everything, [1] hand selection moved from `previous`, [2] caravan
 * selection moved from `previous`, [3] redraw the status line, [4] draw the
 * action menu (`face` 1 for the board chooser; `previous` set to move only
 * the highlight), [5] face-card target moved from caravan `previousLane`,
 * [6] release the card images.
 */
type CaravanRenderer = [
  (state: CaravanRenderState) => void,
  (state: CaravanRenderState, previous: number) => void,
  (state: CaravanRenderState, previous: number) => void,
  (state: CaravanRenderState) => void,
  (state: CaravanRenderState, face: number, previous?: number) => void,
  (
    state: CaravanRenderState,
    previousLane: number,
    previousBase: number,
  ) => void,
  () => void,
];

/** Renderer factory. */
type CaravanRendererFactory = (api: CaravanRendererApi) => CaravanRenderer;

/**
 * The rules and the computer player (`CARAVAN_GAME_ENGINE`):
 * [0] is the card a number card, [1] is a board still in its opening round,
 * [2] number cards in a caravan, [3] index of the n-th number card,
 * [4] may a number card be played on a caravan, [5] play a number card,
 * [6] play a face card on a number card (returns 1 if it was played),
 * [7] outcome of the match so far, [8] build a 54-card deck, [9] shuffle a
 * deck, [10] make sure the first 8 cards hold 3 number cards, [11] delay
 * before the opponent moves (ms), [12] choose the opponent's move (packed:
 * hand index << 13, opponent board << 12, caravan << 10, target card + 1;
 * -1 discard, -(caravan + 2) disband).
 */
type CaravanEngine = [
  (card: number) => boolean,
  (caravans: CaravanCaravans) => boolean,
  (cards: CaravanCards) => number,
  (cards: CaravanCards, position: number) => number,
  (
    caravans: CaravanCaravans,
    directions: CaravanDirections,
    lane: number,
    card: number,
  ) => number | boolean,
  (
    caravans: CaravanCaravans,
    directions: CaravanDirections,
    lane: number,
    card: number,
  ) => void,
  (
    caravans: CaravanCaravans,
    directions: CaravanDirections,
    lane: number,
    baseIndex: number,
    card: number,
    playerCaravans: CaravanCaravans,
    cpuCaravans: CaravanCaravans,
    playerDirections: CaravanDirections,
    cpuDirections: CaravanDirections,
  ) => number,
  (
    playerCaravans: CaravanCaravans,
    cpuCaravans: CaravanCaravans,
    turnCount: number,
    playerHand: CaravanCards,
    cpuHand: CaravanCards,
  ) => CaravanOutcome,
  (cpuDeck: number) => Uint8Array,
  (deck: Uint8Array) => Uint8Array,
  (deck: Uint8Array) => void,
  () => number,
  (
    hand: CaravanCards,
    cpuCaravans: CaravanCaravans,
    cpuDirections: CaravanDirections,
    playerCaravans: CaravanCaravans,
    playerDirections: CaravanDirections,
  ) => number,
];

/** Engine factory. */
type CaravanEngineFactory = () => CaravanEngine;

/** Arguments of the in-game audio: file module and base path. */
type CaravanGameAudioApi = [FsModule, string];

/**
 * In-game audio (`CARAVAN_GAME_AUDIO`): [0] start (loads the settings and
 * starts the music), [1] play a card sound (0 card played, 1 discard),
 * [2] stop and release, [3] remove for good.
 */
type CaravanGameAudio = [
  () => void,
  (kind: number) => void,
  () => void,
  () => void,
];

/** In-game audio factory. */
type CaravanGameAudioFactory = (api: CaravanGameAudioApi) => CaravanGameAudio;

/**
 * Arguments of the match (`CARAVAN_GAME`): file module, base path, opponent
 * name, callback for the end of a match (0 once released), launcher services.
 */
type CaravanGameApi = [
  FsModule,
  string,
  string,
  ((outcome: CaravanOutcome) => void) | 0,
  CaravanUi,
];

/**
 * The match: [0] remove everything, [1] start a new match (against
 * `newOpponent` if given), [2] release the renderer, [3] release the renderer
 * and the audio.
 */
type CaravanGameModule = [
  () => void,
  (newOpponent?: string) => void,
  () => void,
  () => void,
];

/** Match factory. */
type CaravanGameFactory = (api: CaravanGameApi) => CaravanGameModule;

/** Result screen callback; a new opponent's name is passed when one is chosen. */
type CaravanResultCallback = ((newOpponent?: string) => void) | 0;

/** What the result screen shows, and where its choices lead. */
interface CaravanResultState {
  /** Who won. */
  outcome?: CaravanOutcome;
  /** Bottle caps won (+) or lost (-). */
  delta?: number;
  /** Name of the opponent. */
  opponent?: string;
  /** The player's bottle caps after the match. */
  funds?: number;
  /** The opponent's bottle caps after the match. */
  opponentFunds?: number;
  /** Plays again against the same opponent. */
  onRematch?: CaravanResultCallback;
  /** Plays again against the opponent whose name is passed. */
  onNewOpponent?: CaravanResultCallback;
  /** Returns to the main menu. */
  onBack?: CaravanResultCallback;
}

/** Arguments of the result screen (`CARAVAN_RESULT_MENU`). */
interface CaravanResultApi extends CaravanFileApi {
  /** The launcher services. */
  ui: CaravanUi;
}

/** Result screen. */
interface CaravanResultModule extends CaravanDisposable {
  /** Shows the result of a match. */
  show: (state: CaravanResultState) => void;
  /** Hides the screen and releases its input, timers and audio. */
  hide: () => void;
}

/** Result screen factory. */
type CaravanResultFactory = (api: CaravanResultApi) => CaravanResultModule;

/**
 * Arguments of the win jingle (`CARAVAN_WIN_AUDIO`): file module, base path,
 * outcome, callback for its end (0 once released), launcher services.
 */
type CaravanWinAudioApi = [
  FsModule,
  string,
  CaravanOutcome,
  (() => void) | 0,
  CaravanUi,
];

/** Win jingle factory. */
type CaravanWinAudioFactory = (api: CaravanWinAudioApi) => CaravanDisposable;

/** Everything `CaravanUi.load` can pass to a module factory. */
type CaravanModuleArgs =
  | CaravanMenuApi
  | CaravanPlayMenuApi
  | CaravanToolApi
  | CaravanVolumeApplyApi
  | CaravanFileApi
  | CaravanResultApi
  | CaravanRendererApi
  | CaravanGameAudioApi
  | CaravanGameApi
  | CaravanWinAudioApi;

/** Everything a module factory can return. */
type CaravanLoadedModule =
  | CaravanDisposable
  | CaravanVolumeApplyModule
  | CaravanVolumePreviewModule
  | CaravanSfxModule
  | CaravanResultModule
  | CaravanRenderer
  | CaravanEngine
  | CaravanGameAudio
  | CaravanGameModule;

/** Every kind of module factory. */
type CaravanModuleFactory =
  | CaravanMenuFactory
  | CaravanPlayMenuFactory
  | CaravanToolFactory
  | CaravanVolumeApplyFactory
  | CaravanVolumePreviewFactory
  | CaravanSfxFactory
  | CaravanResultFactory
  | CaravanRendererFactory
  | CaravanEngineFactory
  | CaravanGameAudioFactory
  | CaravanGameFactory
  | CaravanWinAudioFactory;

/** `Pip` with the slot a module file leaves its factory in. */
interface CaravanPip extends PipController {
  /** Set by a module file when it is evaluated; read and deleted by `load`. */
  caravanModule?: CaravanModuleFactory;
}

/** One file in caravan.pak's manifest: [path on the SD card, size in bytes]. */
type CaravanPackEntry = [string, number];

/** The function a piece file leaves in Pip.caravanModule, as load() calls it. */
type CaravanPieceFactory<TModule> = (args?: CaravanModuleArgs) => TModule | 0;

/** One entry of the OS page table (MODEINFO), as far as exit() reads it. */
interface CaravanModeInfo {
  /** The mode's submenu pages, by name. */
  submenu: Record<string, PipValue>;
}

/** Pip.mode as exit() writes it. */
interface CaravanPipMode {
  /** The current mode; exit() clears it when INV > APPS cannot be opened. */
  mode: number | null;
}
