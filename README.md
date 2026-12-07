# Stadium Kick — Pelita FC vs Ombak United

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kazeokhairan-cyber/best-soccer-game-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kazeokhairan-cyber/best-soccer-game-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 5-a-side football game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). No libraries, no network: vanilla JavaScript and canvas, all art drawn in code and all sounds synthesised with WebAudio.

## The game

**Pelita FC** (amber) vs **Ombak United** (teal) at the Stadium Kick arena. First to 5 goals — or the best of 2 minutes — takes the match.

- **Complete match**: marked pitch with penalty boxes and arcs, two goals with nets, two teams of five, a ball, a scoreboard with a live clock, kickoff, throw-ins, corners, goal kicks, and a full-time screen with the result.
- **Depth**: passing to the open teammate, pressing the carrier, shooting with loft, and a stamina system — sprinting drains it, and a tired player passes and shoots weaker. Teammates make supporting runs; opponents press; keepers position on their line and dive at shots.
- **Feel**: passes that travel with a trail, shots that rise (watch the shadow stay on the grass), a crowd that jumps to its feet and confetti that falls when the ball crosses the line.
- **Controls**: WASD / arrows to move, **J** to pass, **K** to shoot, **Shift** to sprint, mouse click to pass toward the pointer, right-click to shoot, **M** to mute, **R** to play again. The controlled player switches automatically — the carrier when you have the ball, the closest player when you don't.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. The game is static files under `game/` with no build step.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config.js` (numbers), `rng.js` (seeded random), `audio.js` (synthesised sounds), `input.js` (keyboard + mouse), `ball.js` (ball physics), `players.js` (movement, stamina, AI), `match.js` (phases, clock, goals, restarts), `render.js` (all drawing), `shots.js` (screenshot scenes), `main.js` (game loop).
- `screenshots/` — four frames of the game itself, staged by playing the real match forward with a seeded director: kickoff, a pass in flight, a shot on goal, and a goal celebration.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — the scenes behind the screenshots.

## License

MIT — see [LICENSE](LICENSE).
