import * as THREE from 'three';
import { LAKE } from '../city/outskirts';
import type { CityLayout } from '../city/layout';
import { groundHeight } from '../play/collision';

const COUNT = 56;
/** The last few rings are for footsteps in puddles (stepRing), not for the rain. */
const STEP_RINGS = 4;
const RAIN_RINGS = COUNT - STEP_RINGS;
/** Ripples appear within this distance of the camera (m). */
const NEAR = 26;

/**
 * Rain on the water: small rings that pop up on the lake and the park pond near you, grow and fade,
 * then start again somewhere else, as long as it rains (more rain, more rings). One instanced mesh of
 * flat quads (the ring is drawn in the shader); hidden when it's dry or there's no water nearby.
 */
export class RainRipples {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private life: THREE.InstancedBufferAttribute;
  private t = new Float32Array(COUNT);
  private speed = new Float32Array(COUNT);
  private pond: { x: number; z: number; r: number; y: number };
  private m = new THREE.Matrix4();

  constructor(layout: CityLayout) {
    const pd = layout.park.pond;
    this.pond = { x: pd.x, z: pd.z, r: pd.r, y: groundHeight(pd.x, pd.z) + 0.04 };
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(COUNT).fill(2), 1);
    geo.setAttribute('life', this.life);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `
        attribute float life;
        varying vec2 vUv;
        varying float vLife;
        void main() {
          vUv = position.xz * 2.0;
          vLife = life;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        varying float vLife;
        void main() {
          if (vLife >= 1.0) discard;
          float r = length(vUv);
          // Two rings: the outer one first, a smaller one following it.
          float ring = 1.0 - smoothstep(0.0, 0.09, abs(r - vLife));
          float ring2 = (1.0 - smoothstep(0.0, 0.05, abs(r - vLife * 0.6))) * 0.5;
          float a = max(ring, ring2) * (1.0 - vLife) * (1.0 - step(1.0, r)) * 0.75;
          if (a < 0.01) discard;
          gl_FragColor = vec4(0.92, 0.96, 1.0, a);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    for (let i = 0; i < COUNT; i++) { this.t[i] = i < RAIN_RINGS ? Math.random() : 1; this.speed[i] = 0.9 + Math.random() * 0.6; }
  }

  /** A random spot on open water near (x, z), or null (no water there). */
  private spot(x: number, z: number, pondOk: boolean): { x: number; y: number; z: number } | null {
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * NEAR;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (((px - LAKE.x) / LAKE.rx) ** 2 + ((pz - LAKE.z) / LAKE.rz) ** 2 < 0.95) return { x: px, y: 0.02, z: pz };
      if (pondOk && Math.hypot(px - this.pond.x, pz - this.pond.z) < this.pond.r * 0.9) return { x: px, y: this.pond.y, z: pz };
    }
    return null;
  }

  private nextStep = 0;

  /** A ring where you stepped into a puddle (x, y = the puddle's surface, z). */
  stepRing(x: number, y: number, z: number) {
    const i = RAIN_RINGS + this.nextStep;
    this.nextStep = (this.nextStep + 1) % STEP_RINGS;
    this.t[i] = 0;
    this.speed[i] = 1.4;
    this.m.makeScale(0.75, 1, 0.75).setPosition(x, y + 0.02, z);
    this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Bread crumbs landing on the park pond at (x, z): a little ring there. */
  crumb(x: number, z: number) { this.stepRing(x, this.pond.y - 0.02, z); }

  /** Every frame: the camera, how much it rains (0..1) and whether the pond is frozen. */
  update(dt: number, cam: THREE.Vector3, rain: number, pondFrozen: boolean) {
    // Footstep rings: grow once and stay gone (2 = hidden).
    let steps = false;
    for (let i = RAIN_RINGS; i < COUNT; i++) {
      if (this.t[i] >= 1) { this.life.setX(i, 2); continue; }
      this.t[i] += dt * this.speed[i];
      this.life.setX(i, this.t[i] < 1 ? this.t[i] : 2);
      steps ||= this.t[i] < 1;
    }
    const nearLake = ((cam.x - LAKE.x) / (LAKE.rx + 60)) ** 2 + ((cam.z - LAKE.z) / (LAKE.rz + 60)) ** 2 < 1;
    const nearPond = !pondFrozen && Math.hypot(cam.x - this.pond.x, cam.z - this.pond.z) < this.pond.r + 60;
    const raining = rain > 0.05 && (nearLake || nearPond);
    this.mesh.visible = raining || steps;
    this.life.needsUpdate = true;
    if (!raining) {
      // (No rain: park the rain rings, hidden.)
      for (let i = 0; i < RAIN_RINGS; i++) this.life.setX(i, 2);
      return;
    }
    const active = Math.ceil(RAIN_RINGS * Math.min(1, rain * 1.4)); // light rain: fewer rings
    let moved = false;
    for (let i = 0; i < RAIN_RINGS; i++) {
      this.t[i] += dt * this.speed[i];
      if (this.t[i] < 1) { this.life.setX(i, this.t[i]); continue; }
      // Start a new ring somewhere else (or rest, when it rains less).
      this.t[i] -= 1;
      const p = i < active ? this.spot(cam.x, cam.z, !pondFrozen) : null;
      const s = 0.5 + Math.random() * 0.5;
      this.m.makeScale(p ? s : 0, 1, p ? s : 0).setPosition(p ? p.x : 0, p ? p.y : -50, p ? p.z : 0);
      this.mesh.setMatrixAt(i, this.m);
      this.life.setX(i, p ? this.t[i] : 2);
      moved = true;
    }
    this.life.needsUpdate = true;
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
