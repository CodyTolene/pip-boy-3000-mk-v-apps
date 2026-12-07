### Description

Add a description of the app here, or any other relevant information.

### Update Checklist

- [ ] What I added/changed

### Cleanup Check

- `npm run verify` passes. No generated `.js`, `.min.js`, `apps.json` or
  `games.json` is committed.
- The app is an invoked function that sets `Pip.remove` to one `unhook()`.
- `unhook()` removes every listener, clears every timeout, interval and watch,
  stops audio/video, restores what the app changed (idle timeout, brightness,
  volume) and is safe to run more than once.
- The app closes itself when the power button is pressed or the Pip-Boy sleeps.
- The app has its own way back to INV > APPS.
- Nothing is drawn in the 8px bezel margin or the rounded corners.
- `metadata.json` version bumped and a `ChangeLog` entry added.
- `README.md` documents the controls and the firmware version tested.

### Pull Request Checklist (to be filled by the reviewer)

- [ ] Tested the installation/update.
- [ ] Tested and working on the Pip-Boy.

### Preview(s)

- Add any preview animations, videos, or screenshots of the app here.
