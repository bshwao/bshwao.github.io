# Final interaction smoothing — November 1, 2026

This checkpoint covers uncommitted local changes based on `e3c1131fb794c3e55820a827862240d89930a8d5`. It does not describe a new deployment. [source-hashes.json](source-hashes.json) records the tested source and test files.

## Changes

- **Camera handoffs:** starting a room/floor flight during an unsettled pointer orbit now retains the displayed camera pose while clearing residual input. The regression reproduced an immediate 3.573-unit camera jump before the fix. Zoom buttons, keyboard orbit and motion preference changes use the same handoff. Existing timing, easing and tower spring motion are retained.
- **Music transport:** track changes, pause, floor departure and disposal invalidate pending playback requests. An interrupted older request can no longer put a stale failure message over the current playback state.
- **Snake reopening:** an old queued modal-close event no longer pauses a game that has already reopened. Actual dialog closure and deactivation still pause its timer.
- **Responsive focus:** returning from desktop to a mobile Scene view moves keyboard focus to the visible Scene control before making the reading content inert.
- **Reading motion:** floor-plan jumps honor the selected Reduced/Full motion preference, including manual overrides of the operating-system setting.

Each issue has regression coverage. Tests for camera handoff, queued game closure, stale playback errors, responsive focus and explicit reading-motion preferences reproduced failures before their fixes.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run check` | 221 tests pass; 87 module/reference checks pass; generated theme and reading content match their sources | [check.log](check.log) |
| `npm test` | All five modes pass: desktop, mobile, reduced motion, fresh room link and unavailable WebGL | [integration.log](integration.log) |
| Patch whitespace | `git diff --check` passes | Local command |

The integration suite exercises desktop, mobile, reduced motion, fresh room links and unavailable WebGL. It includes room-flight continuity, gestures, resizing, interrupted navigation, browser-history state, keyboard controls and idle rendering. It uses a DOM/camera harness rather than a real WebGL renderer. Node's VM-module warning and the deliberately simulated unavailable-WebGL startup message are expected test output.

Browser control was stopped by the user with Escape before the visual checks. No further browser automation was performed. This checkpoint therefore does not claim a new visual WebGL sweep, browser accessibility audit or physical iPhone/Safari check; the earlier reports retain their original scopes.
