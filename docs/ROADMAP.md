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

- [ ] **Starry sky reflection at the pond** (graphics): the small park pond also mirrors a few twinkling stars and the
  moon path on clear nights, like the lake (it uses the same water shader; check it's on there and tune for its size);
  no extra draw calls.

- [ ] **Measure on the real game page with an FPS log** (performance): add a dev-only `?fpslog` that records the FPS
  counter's values for a minute and prints min / median / max, so a real tablet run can be compared with the
  headless numbers (which are dominated by software rendering); document how to use it in docs/PROGRESS.md.

- [ ] **Hermit crab on the beach** (feature): a little red hermit crab scuttles sideways along the wet sand by the water;
  when you come close it hides in its shell (and comes out again after a moment), and the first time a 🦀 sticker.
  One small mesh. NL + EN; works with touch and controllers.

(Add new ideas here, in order, for the next runs.)
