import type * as THREE from 'three';

/** Car materials (traffic and yours) with their dry roughness. */
const mats = new Map<THREE.MeshStandardMaterial, number>();
let last = -1;

/** How much glossier a soaked car gets (roughness × (1 - this)). */
const GLOSS = 0.55;

/** Lets this car material get a wet shine in the rain (opaque parts only: paint, trim, tires). */
export function addWetShine(m: THREE.Material) {
  const sm = m as THREE.MeshStandardMaterial;
  if (!sm.isMeshStandardMaterial || sm.transparent || mats.has(sm)) return;
  mats.set(sm, sm.roughness);
  if (last > 0) sm.roughness = sm.roughness * (1 - GLOSS * last);
  sm.addEventListener('dispose', () => mats.delete(sm));
}

/**
 * Every frame with how wet the world is (WEATHER.wet, 0..1: up while it rains, drying slowly after).
 * Only the roughness numbers change (a uniform): no new shaders, no extra draw calls.
 */
export function updateWetShine(wet: number) {
  const w = Math.round(wet * 50) / 50; // (only when it really changes)
  if (w === last) return;
  last = w;
  for (const [m, dry] of mats) m.roughness = dry * (1 - GLOSS * w);
}
