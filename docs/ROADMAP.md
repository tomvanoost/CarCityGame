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

- [ ] **Fireflies on summer evenings** (graphics): after sunset in the park and by the lake, a few soft
  green-yellow fireflies blink slowly over the grass (one small Points object near the camera, hidden
  by day, in the rain and on frozen mornings), no extra draw calls when hidden.

- [ ] **Chalk drawing on the playground** (feature): next to the hopscotch, a pot of chalk: press
  "🖍️ Tekenen" to draw a big colorful chalk picture (sun, flower, house, car) on the path that stays
  for the day (saved in the profile); a 🖍️ sticker. One extra decal. NL + EN, touch and controllers.

- [ ] **Measure a tablet-like frame** (performance): with the browser's CPU throttling (4×) in the smoke
  browser, record where the frame time goes (update vs. render, top 5 systems in game.ts update) at the
  spawn, park and lake; write the numbers in PROGRESS.md and pick the biggest one as the next step.

(Add new ideas here, in order, for the next runs.)
