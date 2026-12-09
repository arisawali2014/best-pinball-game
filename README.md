# Comet Lane Pinball

An original browser pinball game, built for the make.fun **best pinball game** bounty.
No libraries, no network requests: plain HTML, vanilla canvas JavaScript and
WebAudio-synthesized sound effects, all local files.

## The game

Ride the comet. Launch the ball up the lane, keep it alive with the flippers, and
chase the big points:

- **Plunger skill shot** — hold Space to charge, release to launch. Land the power
  in the gold SKILL ZONE for +1000 points and a free lit lane.
- **Pop bumpers** (100) in the classic triangle cluster, **slingshots** (50),
  **rollover lanes** (150) spelling **C-O-M** — light all three to start 2-ball
  **MULTIBALL**, when the ramp pays a 5000-point **JACKPOT**.
- **Ramp** (500), **spinner** (100 a pass) and three **drop targets** (150 each;
  knock all three down for +2500).
- **Combos** grow your multiplier up to **x5** — a drain resets it.
- **3 balls** per game, **ball save** on the first 10 seconds of ball 1, a
  **game-over screen** with a persistent top-5 high-score table (localStorage).

## Controls

- **Z** or **←** — left flipper · **/** or **→** — right flipper
- **Space** (hold + release) — charge and fire the plunger
- **P** — pause · **R** — restart · mouse/touch: tap left/right half to flip,
  hold the launch lane to charge the plunger

## Screenshots

`?shot=start|play|mid|end&seed=1` stages deterministic scenes (title, live play,
mid-game action, game over) for the four screenshots in `screenshots/`.

## Run it

```
node serve.ts   # then open http://localhost:8080
```

## License

MIT — see `LICENSE`.
