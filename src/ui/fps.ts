import { t } from '../i18n';

/** How long the `?fpslog` measurement runs (seconds). */
const LOG_SECONDS = 60;

/**
 * Always-visible, very cheap FPS counter (updates twice per second).
 * With `?fpslog` in the address (also on the live site, so a real tablet can be measured): for one minute in the
 * game (starting once the city has loaded) it
 * records every half-second FPS value and the slowest single frame, then shows min / median / max FPS and the
 * worst frame time in the counter (and in the console, and in `window.carcityFpsLog`).
 */
export function startFpsMeter() {
  const el = document.createElement('div');
  el.className = 'fps';
  document.body.append(el);
  const logging = new URLSearchParams(location.search).has('fpslog');
  const samples: number[] = [];
  let worst = 0, logStart = 0, logDone = false;
  let frames = 0;
  let last = performance.now(), prev = last;
  const loop = (now: number) => {
    frames++;
    const dt = now - prev;
    prev = now;
    if (logging && !logDone && logStart && dt < 2000) worst = Math.max(worst, dt); // (a hidden tab pauses: skip that gap)
    if (now - last >= 500) {
      const fps = Math.round((frames * 1000) / (now - last));
      el.dataset.level = fps >= 50 ? 'good' : fps >= 30 ? 'ok' : 'bad';
      // (The minute starts once the city has loaded and you're in the game.)
      const inGame = !!document.querySelector('.game-canvas') && !!document.querySelector('.loading.done');
      if (logging && !logDone && !document.hidden && inGame) {
        if (!logStart) logStart = now;
        samples.push(fps);
        const left = Math.max(0, Math.ceil(LOG_SECONDS - (now - logStart) / 1000));
        el.textContent = `${fps} FPS · ⏱ ${left}s`;
        if (left === 0) {
          logDone = true;
          const sorted = [...samples].sort((a, b) => a - b);
          const res = { min: sorted[0], median: sorted[Math.floor(sorted.length / 2)], max: sorted[sorted.length - 1], worstFrameMs: Math.round(worst), samples: sorted.length };
          (window as unknown as { carcityFpsLog: typeof res }).carcityFpsLog = res;
          console.log('[fpslog]', JSON.stringify(res));
          el.classList.add('fps-log');
          el.textContent = t('fpsLogDone').replace('{min}', String(res.min)).replace('{med}', String(res.median)).replace('{max}', String(res.max)).replace('{worst}', String(res.worstFrameMs));
        }
      } else if (!logDone) el.textContent = `${fps} FPS`;
      frames = 0;
      last = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
