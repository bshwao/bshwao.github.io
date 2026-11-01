# Browser feedback fixes — November 1, 2026

This local checkpoint addresses the two user-provided diagnostic failures. The changes have not been committed or published.

## Mobile help overlap

The controls hint covered the Scene button when the room panel entered Read mode. Panel-view clicks now dismiss the hint. Explicitly reopening help from Read returns to Split first, leaving room for the hint. The old mobile rule that placed help over the reading controls was removed.

The DOM/camera regression exercises Read → Show help → Split → Read and checks visibility. The mobile browser harness now checks both the visible hint above the Split panel and the uncovered Read controls, in addition to the earlier cases. A complete mobile run now contains 51 views.

User-provided failure capture: [mobile-before.png](mobile-before.png).

## WebGL idle detection

The previous audit accepted one 35 ms gap as evidence of inactivity. Its motion signal also omitted camera-control changes. A slower frame cadence could therefore reach an idle assertion before the scene had finished settling.

The audit now requires 200 ms of sustained inactivity, reports camera-control motion, and ignores physical pointer input while its scripted object checks run. Its assertion that a held highlight must stop rendering remains in place. Failed runs now retain room-level context and measurements. A backgrounded test fails with an instruction to keep the tab visible and refresh.

Four deterministic tests cover slow frame gaps, ongoing motion, continuous rendering, missing fresh frames and hidden tabs. A separate object test holds a highlight after simultaneously activating the room's objects and verifies that neither geometry uploads nor animation updates continue afterward.

User-provided failure capture: [webgl-before.png](webgl-before.png). These changes address premature settling and test interference; they do not establish that every possible cause of the reported browser failure has been reproduced.

## Verification scope

- `npm run check`: 226 tests pass; generated content is current. See [check.log](check.log).
- Final syntax and local-reference check: 88 modules pass. See [modules.log](modules.log).
- DOM/camera integration: all five modes pass. See [integration.log](integration.log).
- Real-browser reruns: the user confirms both the WebGL and portrait mobile test pages pass after refresh, running one visible tab at a time, on November 1, 2026. This is user-reported confirmation; fresh JSON reports were not collected by the agent. It closes the two reported failures and does not establish a new landscape, accessibility or physical-device result.

The Windows Computer Use tool could read the existing Edge test page, but stopped at refresh because it could not confidently identify the active URL during reload. No further browser-control actions were attempted in that turn. The earlier native Edge PASS was read before this candidate was reloaded and does not validate these changes.
