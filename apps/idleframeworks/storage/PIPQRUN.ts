/*
 * PIP-CO Idle Frameworks - Pipquarium screensaver module (Pip-Boy 3000 Mk V)
 *
 * Loaded by RUNTIME from USER/IDLE_FRAMEWORKS/PIPQRUN.min.js. It starts the
 * installed Pipquarium app as the screensaver: the app's own script is run
 * with Pip.on switched off, so it draws but takes no input, and the
 * Pip.remove it assigns becomes the screensaver's stop function. Pipquarium's
 * files are read, never changed.
 */
(Pip as IdleFrameworksPip).idleframeworksModule = function (
  appPath: string,
): IdleFrameworksRunner | undefined {
  // The Pip.remove that Pipquarium assigned: its own cleanup.
  let appRemove: (() => void) | undefined;
  // Text of the Pipquarium launcher script.
  let source: string | undefined;
  // The page that is open now; put back once Pipquarium has started.
  const pageRemove = Pip.remove;
  const pageRemoveSubmenu = Pip.removeSubmenu;
  const pageOn = Pip.on;
  // True when Pip.on is an own property rather than the built-in one.
  const ownOn = Pip.hasOwnProperty('on');
  try {
    source = require('fs').readFileSync(appPath);
  } catch (error) {
    return;
  }
  // Only run a script that assigns Pip.remove, or it could never be stopped.
  if (
    source &&
    !(source.indexOf('Pip.remove=') < 0 && source.indexOf('Pip.remove =') < 0)
  ) {
    // Without these the app's start-up lines would close the page under us.
    delete Pip.remove;
    delete Pip.removeSubmenu;
    Pip.on = function (): void {
      // Pipquarium's listeners are dropped: any input ends the screensaver.
    };
    try {
      new Function(source)();
    } catch (error) {}
    source = undefined;
    appRemove = Pip.remove;
    if (ownOn) {
      Pip.on = pageOn;
    } else {
      delete (Pip as IdleFrameworksPip).on;
    }
    if (pageRemove) {
      Pip.remove = pageRemove;
    } else {
      delete Pip.remove;
    }
    if (pageRemoveSubmenu) {
      Pip.removeSubmenu = pageRemoveSubmenu;
    } else {
      delete Pip.removeSubmenu;
    }
    if (typeof appRemove == 'function') {
      return {
        stop: function (): void {
          const remove = appRemove;
          appRemove = undefined;
          if (remove) {
            try {
              remove();
            } catch (error) {}
          }
        },
      };
    }
  }
};
