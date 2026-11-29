# Wreckyard — Physics Sandbox

[![Make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/competitions/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/brianwang1226/physics-sandbox-game/rank.svg)](https://make.fun/competitions/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/brianwang1226/physics-sandbox-game/reward.svg)](https://make.fun/competitions/best-physics-sandbox-game-20261129-0300)

A physics sandbox game for [make.fun](https://make.fun/competitions/best-physics-sandbox-game-20261129-0300)'s "Make the best physics sandbox game" competition. Build towers, bridges and catapults from crates, planks and balls, then knock them down: topple the gold star off its tower (+100), land a ball in the basket (+50), or just blow everything up with the bomb tool.

## Play

Open `game/index.html` in a desktop browser (or run a static server over `game/`). No build step, no network requests — every file the game loads sits under `game/`.

- **Tools (keys 1–7):** Box, Plank (drag to lay), Ball, Bomb, Wrecker, Drag (grab and throw), Erase.
- **Presets:** Tower, Dominoes, Bridge, Catapult, Clear.
- **Goals:** knock the star down, sink a ball in the basket on the right.

## Layout

- `game/` — the game itself: `index.html` plus `src/` (a small verlet physics engine in `physics.js`, the world and goals in `world.js`, canvas drawing in `render.js`, input in `input.js`, sounds in `audio.js`, screenshot scenes in `shots.js`).
- `screenshots/` — four real renders of the game, staged through `?shot=` scenes.
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
