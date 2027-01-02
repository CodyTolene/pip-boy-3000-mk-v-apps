# HAMCo Lock

Version 1.0.0 · Pip-Boy 3000 Mk V

A fictional PIN access screen with 26 selectable faction emblems and optional
automatic wake/startup prompts. It displays your configured name, flashes red
for denied access and blue for granted access. Active HAMCo LED effects take
precedence.

## Controls

| Action                        | Control      |
| ----------------------------- | ------------ |
| Change digit / navigate       | Left wheel   |
| Move between digits           | Top scroller |
| Confirm / select / skip video | Left press   |
| Exit or bypass                | Torch        |

Open HAMCo Lock under INV > APPS. Create and confirm your PIN on first use.
Reopen the app for settings. Select LOCK NOW to show the PIN screen. Unlocking
plays the grant video and returns to the regular Pip-Boy menu.

## Automatic mode (experimental, opt-in)

Standard/Blueprint firmware 1.33 or 1.35 only (including numeric CFW suffix).

- OFF: manual use only; removes the RAM service.
- WAKE: prompt after a quick sleep/wake, once the service is armed.
- STARTUP: prompt after long-press boot-style wake; cold boot requires a
  compatible boot loader or separately configured CFW bridge.
- BOTH: startup and wake.

The optional service uses reversible RAM wrappers around the stock main-menu and
sleep routines; these are firmware-specific hooks, not official extension APIs,
and require maintainer review. The service schedules no timer during sleep. OFF
restores the original routines if still owned by the service.

Optional `USER_BOOT/HAMCOLOCK.js` is not installed by default and does not
install any loader or firmware. Cold startup is experimental. See the
[Mk V boot guide](https://www.pip-boy.com/guides/3000-mk-v/firmware-and-boot)
for a compatible existing loader. Remove only that optional SD file and reboot
to disable cold boot integration.

This is a prop, not real device security. Torch always bypasses; hold the left
wheel during automatic launch to skip. PIN and preferences live in
`USER/HAMCOLOCK/LOCK.JSON` on the SD card; remove that file to reset. No flash
writes or firmware changes are performed by the app.

Previews are desktop simulations using the native graphics/font format.

Ported from
[HAMCo Lock for Pip-Boy 3000](https://github.com/CodyTolene/pip-boy-3000-holotapes/tree/main/holotapes/HamcoLock).
Original assets and app by [@joemto20-tech](https://github.com/joemto20-tech).
MIT.
