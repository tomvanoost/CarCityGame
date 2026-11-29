import * as THREE from 'three';
import { LAKE } from '../city/outskirts';
import type { CityLayout } from '../city/layout';
import { groundHeight } from '../play/collision';

/** How misty it is (0..1) at this game time (minutes since midnight): from 5:00, gone by ~9:30. */
export function morningMist(clock: number): number {
  const h = ((clock / 60) % 24 + 24) % 24;
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(5, 6, h) * (1 - s(7.8, 9.4, h));
}

/**
 * Morning mist: big soft white sheets lying low over the lake and the park pond, slowly drifting and
 * breathing, that thin out and vanish as the sun comes up. One instanced mesh (~32 transparent planes,
 * the softness and drift all in the shader); hidden (no draw call) the rest of the day or when you're far away.
 */
export class Mist {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private spots: { x: number; z: number; r: number }[];
  /** The pond's sheets (the last 4) and their matrices, to hide them while the pond is frozen. */
  private pondMats: THREE.Matrix4[] = [];
  private pondHidden = false;

  constructor(layout: CityLayout) {
    const sheets: { x: number; y: number; z: number; w: number; d: number; rot: number }[] = [];
    let s = 11;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    // The lake: sheets spread over the water (not over the bridge's middle, where the road is).
    for (let i = 0; i < 28; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.8;
      const x = LAKE.x + Math.cos(a) * LAKE.rx * d, z = LAKE.z + Math.sin(a) * LAKE.rz * d;
      sheets.push({ x, y: 0.5 + rnd() * 1.1, z, w: 90 + rnd() * 80, d: 50 + rnd() * 40, rot: rnd() * Math.PI });
    }
    // The park pond: a few small ones.
    const pd = layout.park.pond, py = groundHeight(pd.x, pd.z);
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * pd.r * 0.4;
      sheets.push({ x: pd.x + Math.cos(a) * d, y: py + 0.35 + rnd() * 0.5, z: pd.z + Math.sin(a) * d, w: pd.r * (1.1 + rnd() * 0.5), d: pd.r * (0.8 + rnd() * 0.4), rot: rnd() * Math.PI });
    }
    this.spots = [{ x: LAKE.x, z: LAKE.z, r: Math.max(LAKE.rx, LAKE.rz) + 500 }, { x: pd.x, z: pd.z, r: 260 }];
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const seed = new Float32Array(sheets.length);
    sheets.forEach((_, i) => { seed[i] = rnd() * 100; });
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMist: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        attribute float seed;
        uniform float uTime;
        varying vec2 vUv;
        varying float vSeed, vThick;
        void main() {
          vUv = position.xz + 0.5;
          vSeed = seed;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          // Slow drift and a gentle up-and-down.
          float t = uTime * 0.04 + seed;
          w.xz += vec2(sin(t), cos(t * 0.8)) * 9.0;
          w.y += sin(uTime * 0.3 + seed) * 0.15;
          // Looking across a sheet you see through more mist than looking straight down on it.
          float down = abs(normalize(cameraPosition - w.xyz).y);
          vThick = clamp(0.35 / (down + 0.12), 0.8, 2.6);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime, uMist;
        varying vec2 vUv;
        varying float vSeed, vThick;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
        void main() {
          vec2 c = vUv - 0.5;
          float edge = 1.0 - smoothstep(0.15, 0.5, length(c));
          // Wispy: a soft cloud pattern that slowly changes.
          vec2 q = vUv * 3.0 + vec2(vSeed, uTime * 0.02);
          float wisp = 0.55 * n(q) + 0.3 * n(q * 2.3 + 4.1) + 0.15 * n(q * 5.1);
          float a = min(0.9, edge * smoothstep(0.2, 0.62, wisp) * 0.8 * vThick) * uMist;
          if (a < 0.004) discard;
          gl_FragColor = vec4(0.9, 0.93, 0.96, a);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, sheets.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    sheets.forEach((sh, i) => {
      q.setFromAxisAngle(up, sh.rot);
      m.compose(new THREE.Vector3(sh.x, sh.y, sh.z), q, new THREE.Vector3(sh.w, 1, sh.d));
      this.mesh.setMatrixAt(i, m);
      if (i >= sheets.length - 4) this.pondMats.push(m.clone());
    });
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  /** Every frame: the game clock (minutes) and where the camera is. */
  update(dt: number, clock: number, cam: THREE.Vector3, pondFrozen = false) {
    // Frozen pond: no mist sheets over the ice (you want to see it).
    if (pondFrozen !== this.pondHidden) {
      this.pondHidden = pondFrozen;
      const n = this.mesh.count, zero = new THREE.Matrix4().makeScale(0, 0, 0);
      this.pondMats.forEach((m, k) => this.mesh.setMatrixAt(n - 4 + k, pondFrozen ? zero : m));
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    const mist = morningMist(clock);
    const near = this.spots.some((p) => Math.hypot(cam.x - p.x, cam.z - p.z) < p.r);
    this.mesh.visible = mist > 0.01 && near;
    if (!this.mesh.visible) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uMist.value = mist;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
