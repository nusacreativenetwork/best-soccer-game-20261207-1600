[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nusacreativenetwork/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nusacreativenetwork/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Nusa Soccer — Nusa United vs Garuda FC

A five-a-side football game for the make.fun bounty
[best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600):
two original island clubs, a two-minute match on a marked pitch, and a
final whistle that actually ends the game.

## How it plays

- **WASD / arrows** — move the ringed player (auto-switches to the teammate
  nearest the ball).
- **SHIFT** — sprint. It drains stamina; tired legs run slower, so sprint
  for the run that matters and let it refill on the walk back.
- **X** — pass to a teammate in the direction you are facing; **click** —
  pass toward the mouse.
- **C** — through ball, leading a forward runner.
- **Hold SPACE** — charge a shot, release to shoot. A full charge rises
  and flies; a tap is a placed finish.
- **V** — tackle / press when you are off the ball. **P** — pause.
  **M** — mute. **ENTER** — kick off, or play again after full time.

## What makes a move work

Chasing the ball alone tires your player out and leaves gaps. The game
rewards shaping a move instead: teammates make support runs, the nearest
opponent presses your carrier, and a pass that travels beats a dribble
into two defenders. The keeper guards the line and rushes a loose ball;
forwards shoot when they are in range and pass when they are pressed.

## The match

- Two-minute clock on the scoreboard, always visible with the score and
  both club names.
- A goal freezes play for a celebration: a GOAL! banner, confetti over the
  pitch and the crowd on its feet with a roar that swells.
- Full time ends the match with the result, the shots / passes / tackles
  tally and a restart.

## What is in this repo

- `game/` — the whole game, plain static files: `index.html` plus the
  `src/` modules. `main.js` boots the loop, `match.js` is the clock,
  score and rules, `players.js` is movement and AI, `ball.js` is ball
  physics, `pitch.js` draws the ground and the crowd, `render.js` draws
  everything, `audio.js` synthesizes every sound, `input.js` reads the
  keys and mouse, `config.js` holds the tuning, `random.js` is the seeded
  random source, `shots.js` stages the screenshot scenes.
- `game/index.html` opens in desktop Chrome and plays with no network
  request; every sound is synthesized with WebAudio and every sprite is
  drawn in code.
- `screenshots/` — 4 screenshots taken from the real game in a browser:
  a mid-match cover, a goal celebration, the title screen and full time.
- `main.ts` — the entry program: it copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  make.fun library (`vendor/makefun-game.ts`).
- `LICENSE` — the licence for this entry.

## Running it

Serve the game folder with any static server and open `index.html`:

```sh
python3 -m http.server 8080 --directory game
```

Or hand the entry in exactly as the grader does:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`out/` then holds `game/`, `screenshots/` and `dossier.json`. The game needs
no network and no other input, so every run produces the same files.

## Screenshots

The four screenshots are deterministic: each is staged from the real rules
with a fixed seed, via `?shot=cover|goal|title|end&seed=1` on the game's
URL. `?autoplay=1` lets both teams play themselves.

## Bounty

Entry for [best-soccer-game-20261207-1600 on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600).
