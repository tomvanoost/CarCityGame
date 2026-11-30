import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { groundHeight } from '../play/collision';
import { SKY } from './sky';
import { BUSHES } from '../city/models';

/** How strong the light shafts are (0..1) at this game time (minutes since midnight): low morning and evening sun. */
export function sunShafts(clock: number): number {
  const h = ((clock / 60) % 24 + 24) % 24;
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(6.2, 6.9, h) * (1 - s(8.2, 9.2, h)) + s(16.4, 17.2, h) * (1 - s(18.7, 19.5, h));
}

const COUNT = 12;
const LENGTH = 8; // from the ground up into the leaves, not above the tree tops

/**
 * Soft golden light shafts between the park trees when the sun is low (early morning, late afternoon).
 * One instanced mesh of camera-facing additive quads, leaning towards the sun; the shape and the soft
 * edges are all in the shader. Hidden (no draw call) the rest of the day, in the rain, or far from the park.
 */
export class SunShafts {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private center: { x: number; z: number };

  constructor(layout: CityLayout) {
    const r = layout.park.rect, pd = layout.park.pond;
    this.center = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    const inPark = (x: number, z: number, m = 4) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
    const bush = new Set<string>(BUSHES);
    const trees = layout.nature.filter((n) => inPark(n.x, n.z, 0) && !bush.has(n.model));
    let s = 23;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    // Light falls through the gaps: between two trees that stand close together, not on the pond.
    const spots: { x: number; z: number }[] = [];
    for (let k = 0; k < 3000 && spots.length < COUNT && trees.length > 1; k++) {
      const a = trees[Math.floor(rnd() * trees.length)], b = trees[Math.floor(rnd() * trees.length)];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 3 || d > 22) continue;
      const t = 0.35 + rnd() * 0.3, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (!inPark(x, z, 8) || Math.hypot(x - pd.x, z - pd.z) < pd.r + 3) continue;
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue;
      spots.push({ x, z });
    }
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); // x: across, y: 0 at the ground .. 1 at the top
    const seed = new Float32Array(Math.max(1, spots.length));
    spots.forEach((_, i) => { seed[i] = rnd() * 100; });
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, sunDir: { value: SKY.sunDir }, uLen: { value: LENGTH } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        attribute float seed;
        uniform vec3 sunDir;
        uniform float uLen, uTime;
        varying vec2 vUv;
        varying float vSeed, vFade;
        void main() {
          vUv = vec2(position.x + 0.5, position.y);
          vSeed = seed;
          vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          // Leans towards the sun (steeper than the real low sun, so it reads as a shaft and not a streak).
          vec3 axis = normalize(vec3(sunDir.x, 0.0, sunDir.z) * 1.1 + vec3(0.0, 1.0, 0.0));
          vec3 toCam = cameraPosition - base;
          vec3 side = normalize(cross(axis, toCam));
          float len = uLen * (0.8 + 0.4 * fract(seed * 7.31));
          float width = mix(1.8, 4.2, position.y) * (0.8 + 0.4 * fract(seed * 3.17));
          vec3 w = base + axis * position.y * len + side * position.x * width;
          // Fade out close by (you walk through it) and far away.
          float d = length(toCam);
          vFade = smoothstep(3.0, 9.0, d) * (1.0 - smoothstep(110.0, 160.0, d));
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime, uStrength;
        varying vec2 vUv;
        varying float vSeed, vFade;
        void main() {
          float across = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5));
          // Strongest in the middle of its height, gone at the ground and at the top (the leaves).
          float along = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 0.9, vUv.y));
          // A few thin streaks inside that slowly shimmer, like light through moving leaves.
          float streak = 0.65 + 0.35 * sin(vUv.x * 19.0 + vSeed) * sin(vUv.x * 7.0 - vSeed * 1.7 + uTime * 0.4);
          float flicker = 0.8 + 0.2 * sin(uTime * 0.7 + vSeed * 5.0);
          float a = across * across * along * streak * flicker * vFade * uStrength * 0.95;
          if (a < 0.002) discard;
          gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * a, 1.0);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, Math.max(1, spots.length));
    this.mesh.count = spots.length;
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => this.mesh.setMatrixAt(i, m.makeTranslation(p.x, groundHeight(p.x, p.z), p.z)));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /** Every frame: the game clock (minutes), the camera and how much it rains (0..1). */
  update(dt: number, clock: number, cam: THREE.Vector3, rain: number) {
    const k = sunShafts(clock) * (1 - Math.min(1, rain * 2));
    this.mesh.visible = k > 0.01 && this.mesh.count > 0 && Math.hypot(cam.x - this.center.x, cam.z - this.center.z) < 300;
    if (!this.mesh.visible) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uStrength.value = k;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
