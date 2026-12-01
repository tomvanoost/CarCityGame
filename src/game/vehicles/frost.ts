import * as THREE from 'three';

/** How frosted the windows of your car are (0..1); shared by all its glass materials. */
export const FROST = { value: 0 };
/** How misted up the windows are from the inside (0..1): standing still in the rain. */
export const MIST = { value: 0 };

const GLASS = /glass|window|windshield|windscreen|wind_?screen/i;
/** Colored lamp glass (tail lights, indicators) stays as it is. */
const LAMP = /red|orange|amber|tail|indicator|lamp|turn/i;

/**
 * Frost on the car windows: the car's see-through glass materials get a soft, icy white pattern that
 * covers them by FROST.value (one shared uniform: frosted on frozen mornings, clearing as you drive).
 * The glass is cloned for this car only, so other cars of the same model stay clear. Returns how many
 * glass materials were patched.
 */
export function applyFrost(root: THREE.Object3D): number {
  const done = new Map<THREE.Material, THREE.Material>();
  // Each glass material's height range (in its own vertices), for the mist that rises from the bottom edge.
  const range = new Map<THREE.Material, { lo: { value: number }; hi: { value: number } }>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material) => {
      const sm = m as THREE.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial || !sm.transparent || !GLASS.test(sm.name) || LAMP.test(sm.name)) return m;
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox!;
      let c = done.get(m);
      if (!c) {
        const f = sm.clone();
        const r = { lo: { value: bb.min.y }, hi: { value: bb.max.y } };
        range.set(f, r);
        f.onBeforeCompile = (shader) => {
          shader.uniforms.uFrost = FROST;
          shader.uniforms.uMist = MIST;
          shader.uniforms.uLo = r.lo;
          shader.uniforms.uHi = r.hi;
          shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLo, uHi;\nvarying vec3 vFrostPos;\nvarying float vFrostH;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrostPos = position;\nvFrostH = (position.y - uLo) / max(uHi - uLo, 1e-4);');
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
            uniform float uFrost, uMist;
            varying vec3 vFrostPos;
            varying float vFrostH;
            float frostHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            float frostNoise(vec3 p) {
              vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(mix(frostHash(i), frostHash(i + vec3(1, 0, 0)), f.x), mix(frostHash(i + vec3(0, 1, 0)), frostHash(i + vec3(1, 1, 0)), f.x), f.y),
                         mix(mix(frostHash(i + vec3(0, 0, 1)), frostHash(i + vec3(1, 0, 1)), f.x), mix(frostHash(i + vec3(0, 1, 1)), frostHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
            }`)
            .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
            if (uFrost > 0.001) {
              // Feathery ice: a coarse and a fine layer; it clears in patches as the frost melts.
              float n = frostNoise(vFrostPos * 9.0) * 0.6 + frostNoise(vFrostPos * 31.0) * 0.4;
              float frost = smoothstep(1.0 - uFrost * 1.15, 1.05 - uFrost * 1.15 + 0.25, n + 0.15);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), frost * 0.8);
              diffuseColor.a = mix(diffuseColor.a, 0.6, frost); // (light enough to still see the road from inside)
            }
            if (uMist > 0.001) {
              // Misted up from the inside: a soft grey haze rising from the bottom edge of the glass.
              float edge = 1.0 - smoothstep(0.08, 0.3 + 0.35 * uMist, vFrostH + (frostNoise(vFrostPos * 14.0) - 0.5) * 0.12);
              float mist = edge * uMist;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.92), mist * 0.85);
              diffuseColor.a = mix(diffuseColor.a, 0.62, mist);
            }`);
        };
        f.customProgramCacheKey = () => 'carFrost2';
        done.set(m, (c = f));
      } else {
        // (The same glass on several meshes: the height range covers them all.)
        const r = range.get(c)!;
        r.lo.value = Math.min(r.lo.value, bb.min.y);
        r.hi.value = Math.max(r.hi.value, bb.max.y);
      }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  return done.size;
}
