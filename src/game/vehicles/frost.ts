import * as THREE from 'three';

/** How frosted the windows of your car are (0..1); shared by all its glass materials. */
export const FROST = { value: 0 };
/** How misted up the windows are from the inside (0..1): standing still in the rain. */
export const MIST = { value: 0 };

/**
 * Raindrops on the side windows: how many (0..1, it rains), their clock (runs faster while driving), how
 * far they slant backwards (driving: the wind blows them back) and the car's inverse world matrix (the
 * drops run in the car's own frame: +Z forward, X to the sides, Y up).
 */
export const DROPS = { value: 0 };
export const DROP_TIME = { value: 0 };
export const DROP_SLANT = { value: 0 };
export const CAR_INV = { value: new THREE.Matrix4() };
/**
 * Low sun shining through the windscreen (0..1: only in the dashboard view, with a low sun) and the
 * direction towards the sun (the sky's own vector, shared).
 */
export const GLARE = { value: 0 };
export const GLARE_SUN = { value: new THREE.Vector3(0, 1, 0) };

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
          shader.uniforms.uDrops = DROPS;
          shader.uniforms.uDropT = DROP_TIME;
          shader.uniforms.uSlant = DROP_SLANT;
          shader.uniforms.uCarInv = CAR_INV;
          shader.uniforms.uGlare = GLARE;
          shader.uniforms.uGlareSun = GLARE_SUN;
          shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLo, uHi;\nuniform mat4 uCarInv;\nvarying vec3 vFrostPos, vCarPos, vGlareW;\nvarying float vFrostH, vSide, vFront;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
            vFrostPos = position;
            vFrostH = (position.y - uLo) / max(uHi - uLo, 1e-4);
            // In the car's own frame: where on the car, and whether this glass faces sideways (a side window).
            mat4 toCar = uCarInv * modelMatrix;
            vCarPos = (toCar * vec4(position, 1.0)).xyz;
            vec3 carN = normalize(mat3(toCar) * normal);
            vSide = abs(carN.x);
            vFront = abs(carN.z) * step(0.0, vCarPos.z); // the windscreen: glass facing forward, in the front half
            vGlareW = (modelMatrix * vec4(position, 1.0)).xyz;`);
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
            uniform float uFrost, uMist, uDrops, uDropT, uSlant, uGlare;
            uniform vec3 uGlareSun;
            varying vec3 vFrostPos, vCarPos, vGlareW;
            varying float vFrostH, vSide, vFront;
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
            }
            if (uDrops > 0.001 && vSide > 0.6) {
              // Raindrops running down the side windows: in narrow lanes (slanting backwards while you
              // drive), some lanes with a drop sliding down and a thin wet trail above it, plus tiny beads.
              float W = 0.06;
              float u = vCarPos.z - vCarPos.y * uSlant;
              float lane = floor(u / W);
              float r1 = frostHash(vec3(lane, 1.7, 3.1)), r2 = frostHash(vec3(lane, 5.3, 9.2));
              float x = (fract(u / W) - 0.5) * W;
              float body = 0.0, rim = 0.0, trail = 0.0;
              if (r1 < uDrops * 0.5) {
                float R = 0.006 + r2 * 0.005; // drop size
                float head = fract(r2 * 7.0 - uDropT * (0.12 + r1 * 0.4)) * 1.4; // the drop's height (1.4 m loop)
                float dy = mod(vCarPos.y - head + 0.7, 1.4) - 0.7; // above (+) / below (-) the drop
                float d = length(vec2(x, min(dy, 0.0) * 0.8 + max(dy, 0.0) * 1.5)) / R;
                body = 1.0 - smoothstep(0.75, 1.0, d);
                rim = smoothstep(0.5, 0.85, d) * body;
                trail = step(0.0, dy) * (1.0 - smoothstep(0.0, 0.18, dy)) * (1.0 - smoothstep(R * 0.2, R * 0.45, abs(x)));
              }
              // Round beads sitting on the glass, each a different size.
              vec2 g = vec2(vCarPos.z, vCarPos.y) / 0.05;
              vec2 bc = floor(g), bf = fract(g) - 0.5;
              float bh = frostHash(vec3(bc, 4.4));
              vec2 off = vec2(frostHash(vec3(bc, 8.8)), frostHash(vec3(bc, 2.2))) - 0.5;
              float bd = length(bf - off * 0.5) / (0.07 + 0.12 * frostHash(vec3(bc, 6.6)));
              float bead = step(1.0 - uDrops * 0.3, bh) * (1.0 - smoothstep(0.7, 1.0, bd));
              body = max(body, bead);
              rim = max(rim, bead * smoothstep(0.45, 0.85, bd));
              float k = min(1.0, uDrops * 2.0);
              // A drop: brighter inside (catching the sky) with a darker edge, like a little lens; the trail is just wet.
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.98), body * (1.0 - rim) * 0.5 * k);
              diffuseColor.rgb *= 1.0 - rim * 0.5 * k;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.9, 0.95), trail * 0.18 * k);
              diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, 0.55), max(body, trail * 0.3) * k);
            }
            if (uGlare > 0.001 && vFront > 0.35) {
              // A low sun through the windscreen: a soft warm halo around the sun and a faint warm haze
              // over the glass when you look towards it. Kept light, the road always shows through.
              float toSun = max(dot(normalize(vGlareW - cameraPosition), uGlareSun), 0.0);
              float glow = (pow(toSun, 14.0) * 0.9 + pow(toSun, 3.0) * 0.4) * uGlare * smoothstep(0.3, 0.5, vFront);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.84, 0.58), min(1.0, glow * 1.3));
              diffuseColor.a = max(diffuseColor.a, min(0.42, glow * 0.5)); // never more than a light veil
            }
`);
        };
        f.customProgramCacheKey = () => 'carFrost4';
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
