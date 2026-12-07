# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/s8fr2hf/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/s8fr2hf/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Sunset Strikers** — a five-a-side soccer game for the make.fun bounty. The Ember Foxes meet the Azure Herons under the floodlights: two minutes on the clock, first to three goals takes the derby. A real match, end to end: kickoff, dribbling, charged shots that rise, passes to a teammate in space, pressing, goalkeeper saves, goal celebrations with a crowd that jumps, and a full-time screen with the match stats and a rematch.

## The game

You play the Ember Foxes (orange, attacking right). The gold ring marks your player and switches to the Fox nearest the ball, so you are always in the move. Your teammates hold a shape and push up in support; the Herons press, dribble and shoot; both goalkeepers track the ball along their line and rush out on a loose ball. Sprinting drains stamina — a tired player runs slower, so pick your moments.

## Controls

| Key / mouse | Does what |
|---|---|
| WASD or arrow keys | Move your player |
| Shift | Sprint (drains stamina, shown under your player) |
| Hold Space, release | Charge and strike a shot at the goal |
| X or mouse click | Pass toward a teammate in that direction |
| Enter / click | Kick off from the title screen |
| R / click | Rematch from the full-time screen |

## How it is built

Plain static files under `game/` — no build step, no libraries, no network requests. A 2D canvas game split into files with one job each: `config.js` (tuning, teams, palette), `random.js` (seeded RNG), `input.js` (keyboard and mouse), `audio.js` (synthesised WebAudio kicks, whistles, crowd and horn), `world.js` (match state, ball physics, AI, goals and kickoffs), `render.js` (stadium, pitch, players, scoreboard and overlays), `shots.js` (deterministic screenshot scenes) and `main.js` (boot and frame loop). All art is drawn in canvas code and all sounds are synthesised; nothing is copied from a commercial game.

`?shot=start|play|end&seed=1` stages the title, mid-match and full-time scenes from the real match simulation for screenshots.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```
