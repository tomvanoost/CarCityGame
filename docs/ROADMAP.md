# Roadmap

Where the game is going, and the next steps in order. Each scheduled run does **the first unchecked
step** only (see "Each run" in `CLAUDE.md`), then moves it to `docs/PROGRESS.md`.
Every step must respect the requirements in `CLAUDE.md` (no violence, simple UI, fast on tablets, NL/EN).

## Goal
A friendly, non-violent open-world city for kids aged ~6–12: drive and walk around a small, lively city,
earn money with simple jobs, buy cars and clothes, collect stickers. Looks good, runs smoothly on
tablets, Dutch first with English. Overview and history: `docs/PLAN.md`.

## Next steps

The runs take turns (the user's request, 27 Nov): **a new feature, then a performance upgrade, then a
graphics upgrade**, and so on. Keep that rotation when adding steps.
- **Features**: small, kid-friendly, simple big-button UI, NL + EN, keyboard + tablet + controllers;
  in-game money only (the game stays free: no real money, no ads).
- **Performance**: measure before and after (draw calls, triangles, shader programs from
  `window.carcityDebug.game.renderer.info` at the same spots: city spawn, park, lake beach, lake town,
  desert, A2) and write the numbers in `docs/PROGRESS.md`. Nothing may look worse.
  Baseline 27 Nov (Kwaliteit, incl. shadow pass): city spawn 381 calls / 2.38 M triangles / 113 programs,
  park 382 / 1.88 M, lake beach 312 / 1.43 M, lake town 269 / 1.15 M, desert 195 / 0.84 M, A2 342 / 1.14 M.
- **Graphics**: stylized and light, no heavy post-processing; must keep the FPS. (The realistic trees
  glitched once and were reverted: compare screenshots before/after and revert anything that looks off.)

- [ ] **Your car's shadow keeps up** (graphics/performance): the shadow map is only redrawn every 3 m you
  move, so your own car's shadow (and walking people's) is left behind by up to 3 m between redraws (seen in
  close-ups on the A2). Fix it cheaply, e.g. your car casts into the shadow map from a shadow-only copy
  that is drawn every frame into a small separate map, or redraw the map every frame only while your car
  moves slowly; compare close-ups and the frame cost before / after.

- [ ] **Moon path on the lake** (graphics): at night a soft silvery moonlight streak on the lake towards
  the moon (in the water shader, from the night sun direction), gone in the rain; no extra draw calls.

- [ ] **Little goal for the ball** (feature): a small football goal on the park lawn; kick the ball in
  and a happy "GOAL!" toast with confetti-free cheering sound; a 🥅 sticker for the first goal. One small
  merged mesh. NL + EN, works with touch and controllers.

(Add new ideas here, in order, for the next runs.)
