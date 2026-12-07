/**
 * App conventions for the Pip-Boy 3000 Mk V.
 *
 * A Mk V app is evaluated when it is launched and runs immediately, so the
 * whole file is one invoked function (the opposite of a 3000a holotape,
 * which is an un-invoked function that returns an object):
 *
 * ```ts
 * (function (): void {
 *   if (Pip.removeSubmenu) Pip.removeSubmenu();
 *   delete Pip.removeSubmenu;
 *   if (Pip.remove) Pip.remove();
 *   delete Pip.remove;
 *
 *   // state, then ALL function declarations, then side effects
 *
 *   Pip.remove = unhook;
 * })();
 * ```
 *
 * See the minimal app template in AGENTS.md, and `games/gameexample`.
 */

/**
 * The object a parent app passes to a lazily loaded screen module, and what
 * the module hands back. Modules live in `USER/<APP_ID>/` and are loaded with
 * `eval(require('fs').readFileSync(path))`.
 *
 * A module removes its own listeners and timers in `remove()`.
 */
interface AppModule {
  remove: () => void;
}

/** A lazily loaded module file: one function expression taking the `api`. */
type AppModuleFactory<
  TApi = PipValue,
  TModule extends AppModule = AppModule,
> = (api: TApi) => TModule;
