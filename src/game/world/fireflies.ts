import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { NIGHT } from '../city/materials';
import { groundHeight } from '../play/collision';
import { LAKE } from '../city/outskirts';

const PARK = 120;
/** More along the lake's shore on the city side (by the beach). */
const SHORE = 90;
const COUNT = PARK + SHORE;

/**
 * Fireflies over the park and along the lake shore at night: soft yellow-green dots that drift slowly
 * over the grass and the water's edge, each blinking at its own pace. One Points draw call; all movement
 * happens in the vertex shader (no per-frame work on the CPU). Drawn only near the park or the lake,
 * only when it's dark, not in the rain and not on frozen mornings; each fades out far from the camera.
 */
export class Fireflies {
  readonly points: THREE.Points;
  private center: { x: number; z: number };
  private hidden = false;
  private mat: THREE.ShaderMaterial;

  constructor(layout: CityLayout) {
    const r = layout.park.rect, pd = layout.park.pond;
    this.center = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < COUNT; i++) {
      // Most of them around the pond's edge, the rest over the grass.
      let x: number, z: number;
      if (i >= PARK) {
        // Lake shore by the city's beach (north side): just outside the water, a few meters in.
        x = -300 + rnd() * 360;
        z = LAKE.z - LAKE.rz * Math.sqrt(Math.max(0, 1 - ((x - LAKE.x) / LAKE.rx) ** 2)) - 1 - rnd() * 16;
      } else if (i < PARK * 0.6) {
        const a = rnd() * Math.PI * 2, d = pd.r * (0.7 + rnd() * 0.6);
        x = pd.x + Math.cos(a) * d; z = pd.z + Math.sin(a) * d;
      } else {
        x = r.x0 + 8 + rnd() * (r.x1 - r.x0 - 16); z = r.z0 + 8 + rnd() * (r.z1 - r.z0 - 16);
      }
      pos.set([x, groundHeight(x, z) + 0.5 + rnd() * 1.6, z], i * 3);
      seed[i] = rnd() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uNight: NIGHT, uScale: { value: 300 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float seed;
        uniform float uTime, uNight, uScale;
        varying float vGlow;
        void main() {
          float t = uTime * 0.35 + seed;
          // Lazy wandering: a few slow sine waves per firefly.
          vec3 p = position + vec3(sin(t * 1.3) * 1.6 + sin(t * 0.47 + seed) * 2.2, sin(t * 1.9 + seed * 2.0) * 0.45, cos(t * 1.1) * 1.6 + cos(t * 0.53 + seed) * 2.2);
          // Blink: mostly on, now and then fading out for a moment.
          float blink = smoothstep(-0.3, 0.6, sin(uTime * (0.8 + fract(seed) * 0.9) + seed * 5.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Fade out far away (the other group, a kilometer off, never shows as dots).
          vGlow = blink * smoothstep(0.35, 0.8, uNight) * (1.0 - smoothstep(120.0, 180.0, -mv.z));
          gl_PointSize = clamp(uScale * 1.3 / -mv.z, 5.0, 44.0) * (0.6 + 0.4 * blink); // a soft glow ~1.4 m across
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          // A bright little core in a wide soft halo.
          float core = 1.0 - smoothstep(0.0, 0.14, d);
          float a = (core + pow(1.0 - min(d, 1.0), 2.2) * 0.85) * vGlow;
          gl_FragColor = vec4(mix(vec3(0.75, 0.95, 0.3), vec3(1.0, 1.0, 0.75), core) * a, a);
        }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 3;
  }

  /** Not in the rain or on frozen mornings (set by the game every frame). */
  set off(v: boolean) { this.hidden = v; }

  /** camera: only near the park or the lake; viewportHeight (px): point sizes match the screen. */
  update(dt: number, camera: THREE.Vector3, viewportHeight: number) {
    const nearPark = Math.hypot(camera.x - this.center.x, camera.z - this.center.z) < 200;
    const nearLake = ((camera.x - LAKE.x) / (LAKE.rx + 150)) ** 2 + ((camera.z - LAKE.z) / (LAKE.rz + 150)) ** 2 < 1;
    this.points.visible = (nearPark || nearLake) && NIGHT.value > 0.35 && !this.hidden;
    if (!this.points.visible) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uScale.value = viewportHeight;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
    this.points.removeFromParent();
  }
}
