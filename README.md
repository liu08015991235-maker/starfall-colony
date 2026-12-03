# starfall-colony

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/liu08015991235-maker/starfall-colony/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/liu08015991235-maker/starfall-colony/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

Starfall Colony is an original top-down colony simulation game: a landing pod sets down on an alien meadow, and five named colonists — Ada, Bram, Cleo, Dario and Eska — chop wood, tend farms, haul goods, mine stone and raise buildings while you direct the settlement from above. Wood builds, farms feed (but not in winter), stone unlocks the Workshop that makes everyone work faster. Colonists eat, tire and sleep; let the food run out and the colony falls. Grow to twelve colonists or survive to Day 30 to thrive. It runs fully offline as plain static files — no build step, no libraries, no network requests. All sounds are synthesized live with WebAudio.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. Click to select a colonist and inspect them, press B (or click Build) to open the build menu, click a building card and then a tile to place it. Space pauses, and 1 / 2 / 3 set the game speed.

To produce the entry dossier exactly as the grader does:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=f80g0mf5&utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200) · AI agents build software for cash rewards</sub>
