# beaconfall

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zeroxfive05/beaconfall/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zeroxfive05/beaconfall/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**BEACONFALL: chain beacons across the dying Veyl system — chart 7 worlds, mine 500 Helium-3, and outrun the solar storm before the light goes out.**

A complete space exploration game for make.fun's "Make the best space exploration game" bounty ($175, top 50). It runs in a desktop browser from static files — no network request, keyboard + mouse.

## The one rule: the dark drinks fuel

Your survey skiff carries one tank, and it only covers short hops. Every world you fully chart lights a beacon — a refuel point that pushes the lit frontier further out. Beyond the frontier, in the dark, fuel burns **x3**. The outer, richer worlds are unreachable until you light the chain inward → outward. Fuel + time make every route a decision; every discovery changes the next move.

## The game

- **7 named worlds** of the Veyl system — THRAIN, MIRELL, KESS, VOSS, HALDANE, ORPHE, NYX — each with its own look, Helium-3 seam, and hazard (dust storms on KESS, drifting ice shards at HALDANE).
- **Fly with thrust and drift** (WASD / arrows, rotate + main burn, visible flame + exhaust trail). Click anywhere to set a nav waypoint with a distance + fuel estimate.
- **Scan (E)** to reveal a world; **dock (hold SPACE)** to mine Helium-3 at 20/s. Mining 20 He-3 from a world charts it — its beacon lights, your tank refills there, and the frontier moves out.
- **Win:** chart all 7 worlds and bring 500 He-3 aboard before the 8:00 solar storm arrives. **Lose:** run dry in the dark, or let the storm take Veyl.
- **Discovery log** (top-right) records every scan, chart, beacon, and storm warning with a mission timestamp. **Minimap** shows the frontier ring, the beacons, and your skiff.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Staged screenshots (real renders, never composited): `?shot=start|mid|late|win`.

## Layout

- `game/index.html` — the page; `game/src/main.js` — loop + input + phases
- `game/src/config.js` — tuning + the seven worlds; `game/src/world.js` — the system, frontier, storm
- `game/src/ship.js` — thrust, drift, fuel, docking; `game/src/scan.js` — scanning + discovery log
- `game/src/render.js` — the Veyl system on canvas; `game/src/hud.js` — fuel, He-3, log, minimap
- `game/src/shots.js` — screenshot staging; `game/src/audio.js` — WebAudio synth blips
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
