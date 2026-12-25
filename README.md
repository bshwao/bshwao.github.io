[Live portfolio](https://bshwao.github.io/) · [Reading view](https://bshwao.github.io/reading.html)

## Features

- **Six floors and 23 rooms:** five portfolio sections and a  penthouse, with  interiors and interactive furnishings.
- **Island setting:** a connected city, neighborhoods, river, coastline, ocean, forests, and varied mountain terrain.
- **Local-time environment:** coordinated sky, lighting, windows, and a device-local clock.
- **Penthouse activities:** an audio-reactive music visualizer, local audio import, a game dashboard, a bedroom, atmosphere presets, and an interactive star atlas.
- **Accessible navigation:** keyboard and touch controls, shareable room URLs, reduced motion, a low-graphics setting, and a simplified reading.

Included music is original synthesized audio released under CC0. 

## Navigation

| Input or control | Action |
| --- | --- |
| Left mouse drag or one-finger drag | Orbit Current View|
| Mouse wheel, middle-button drag, or pinch | Zoom |
| Click or tap | Selection |
| Arrow keys with the canvas focused | Orbit |
| `+` / `-` | Zoom |
| Enter / Space with the canvas focused | Unfold the tower |
| Escape | Return |
| Reset view | Restore Default Framing |
| Reading view | Open Reading View |

Settings contains motion, graphics, and introductory guidance preferences. 

### Direct links

| Section | Route |
| --- | --- |
| Expanded tower | `#explore` |
| About | `#about` |
| Projects | `#projects` |
| Experience | `#experience` |
| Résumé | `#resume` |
| Contact | `#contact` |
| Penthouse | `#penthouse` |

Room links append a stable room ID, such as `#projects/b`. Browser history, refresh, and the **Copy link** control preserve these destinations.

## Repository structure

| Location | Purpose |
| --- | --- |
| [assets/content.js](assets/content.js), [assets/floor-content.js](assets/floor-content.js) | Portfolio content and room assignments |
| [assets/tower-geometry.js](assets/tower-geometry.js), [assets/tower-model.js](assets/tower-model.js), [assets/interiors.js](assets/interiors.js) | Tower geometry, furnishings, and object batches |
| [assets/scene-3d.js](assets/scene-3d.js), [assets/spatial-app.js](assets/spatial-app.js) | Rendering, cameras, navigation, and interface state |
| `assets/city-*.js` | City layout, landscape, environment, and scenery rendering |
| `assets/penthouse-*.js` | Music, games, bedroom tools, atmosphere, and star atlas |
| [assets/vendor/](assets/vendor/README.md) | Vendored Three.js modules and license |
| [scripts/](scripts/) | Preview server, generators, automated tests, and browser diagnostics |
| [.github/workflows/check.yml](.github/workflows/check.yml) | CI checks |
| [state/](state/README.md) | Recorded verification reports and screenshots |

Edit shared portfolio content in `assets/content.js` and `assets/floor-content.js`. Regenerate the reading page after content changes:

```sh
npm run reading
```

Theme changes originate in `assets/color-theme.js`; regenerate its CSS and icon with `npm run theme`. See [MAINTENANCE.md](MAINTENANCE.md) for geometry, rendering, content, and release procedures.

## Validation

```sh
npm run check
npm test
```

- `npm run check` validates modules, local assets, generated files, content, geometry, layouts, and feature behavior.
- `npm test` runs DOM and camera integration checks for desktop, mobile layouts, reduced motion, direct room links, and WebGL failure.

With the preview server running, use [browser-qa.html](scripts/browser-qa.html) for WebGL budgets, navigation, idle rendering, resource reuse, and disposal. Use [accessibility-qa.html](scripts/accessibility-qa.html) for automated accessibility checks.

## Deployment

GitHub Pages serves `main` from the repository root. Deployment uses the committed static files; no build output or runtime package installation is required.


## Credits

[Music credits](assets/audio/penthouse/LICENSE.md): CC0 dedication and audio provenance.
