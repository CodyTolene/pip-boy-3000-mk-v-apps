(function (): void {
  // Requires an existing, compatible USER_BOOT loader. SD-only opt-in.
  // The service reads OFF by default and refuses unconfigured PINs.
  if (global.HAMCO_LOCK_BOOT_DONE) return;
  try {
    const fs = require('fs');
    const data = fs.statSync('USER/HAMCOLOCK/SERVICE.JS');
    if (!data || data.dir || data.size > 12000) return;
    global.HAMCO_LOCK_BOOT_REQUEST = true;
    // Avoid retaining firmware menu or bootstrap local scopes in RAM.
    new Function(fs.readFileSync('USER/HAMCOLOCK/SERVICE.JS'))();
    if (global.HAMCO_LOCK_AUTO_RESULT === true)
      global.HAMCO_LOCK_BOOT_DONE = true;
  } catch (error) {
    // Fail open; never interfere with another boot script.
  } finally {
    delete global.HAMCO_LOCK_BOOT_REQUEST;
    delete global.HAMCO_LOCK_MODE_REQUEST;
    delete global.HAMCO_LOCK_AUTO_RESULT;
  }
})();
