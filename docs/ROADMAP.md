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

- [ ] **Ice cream cart on the beach** (feature): in the afternoon a little ice cream cart rides slowly along the beach
  path ringing a soft bell; walk up and press "🍦 IJsje" to buy a cone (uses the existing ice cream treat), so the
  beach has its own treat. One merged mesh. NL + EN; works with touch and controllers.

- [ ] **Kite festival flags on the beach** (feature): a row of colorful pennant flags on a line between two poles by the
  beach stand, fluttering in the wind (vertex shader), and a "🎏 Vlaggetjes" sticker when you walk under them for
  the first time. One InstancedMesh. NL + EN; works with touch and controllers.

- [ ] **Cheaper water far away** (performance): the water shader does a lot per pixel (waves, glitter, sun path,
  foam, wet sand) and the lake fills much of the screen at the beach; skip the glitter / sun-path / foam work
  beyond ~150 m (where it can't be seen anyway) and measure the beach frame before / after.

(Add new ideas here, in order, for the next runs.)
