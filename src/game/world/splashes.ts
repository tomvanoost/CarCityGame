import * as THREE from 'three';
import { isOnRoad } from '../city/layout';
import { WEATHER } from './weather';

const COUNT = 160;
const LIFE = 0.7;
const GRAVITY = 9.8;

// The road shader's puddle noise (materials.ts: hash21 / vnoise / fbm), on the CPU, so the splashes
// happen where the puddles are drawn. The hash amplifies tiny rounding differences, so every step is
// rounded to a 32-bit float (Math.fround) the way the GPU does it.
const f = Math.fround;
const K1 = f(123.34), K2 = f(456.21), K3 = f(45.32);
const fract = (x: number) => f(x - Math.floor(x));
function hash21(x: number, y: number) {
  let px = fract(f(x * K1)), py = fract(f(y * K2));
  const d = f(f(px * f(px + K3)) + f(py * f(py + K3)));
  px = f(px + d); py = f(py + d);
  return fract(f(px * py));
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = f(x - ix), fy = f(y - iy);
  const a = hash21(ix, iy), b = hash21(ix + 1, iy), c = hash21(ix, iy + 1), d = hash21(ix + 1, iy + 1);
  const ux = f(f(fx * fx) * f(3 - f(2 * fx))), uy = f(f(fy * fy) * f(3 - f(2 * fy)));
  const m1 = f(a + f(f(b - a) * ux)), m2 = f(c + f(f(d - c) * ux));
  return f(m1 + f(f(m2 - m1) * uy));
}
const S2 = f(2.1), S3 = f(4.3);
const fbm = (x: number, y: number) => vnoise(x, y) * 0.55 + vnoise(f(x * S2), f(y * S2)) * 0.3 + vnoise(f(x * S3), f(y * S3)) * 0.15;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const P1 = f(0.11), P2 = f(3.1);

/** How much puddle there is at this spot of the road right now (0..1, same formula as the road shader). */
export function puddleAt(x: number, z: number): number {
  const p = WEATHER.puddles.value;
  if (p <= 0.01 || !isOnRoad(x, z)) return 0;
  const pt = 0.7 - 0.08 * p;
  return smooth(pt, pt + 0.05, fbm(f(f(f(x) * P1) + P2), f(f(f(z) * P1) + P2))) * smooth(0, 0.15, p);
}

interface Car { x: number; z: number; heading: number; speed: number; length: number; width: number; root: THREE.Object3D }

/**
 * Splashes after the rain: driving through a puddle throws up a fan of water drops at the wheels
 * (a light spray on wet roads too). One instanced mesh of 160 little drops, hidden (no draw call)
 * whenever no drop is flying, so it costs nothing when the roads are dry.
 */
export class Splashes {
  readonly mesh: THREE.InstancedMesh;
  private pos = new Float32Array(COUNT * 3);
  private vel = new Float32Array(COUNT * 3);
  private age = new Float32Array(COUNT).fill(LIFE);
  /** Height of the road where each drop started (bridges, slopes). */
  private floor = new Float32Array(COUNT);
  private size = new Float32Array(COUNT);
  private next = 0;
  private live = 0;
  private carry = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor() {
    const geo = new THREE.SphereGeometry(1, 6, 4);
    const mat = new THREE.MeshStandardMaterial({ color: '#d6eaf7', emissive: '#56708a', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.7, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, COUNT);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.mesh.count = 0;
  }

  private emit(y: number, x: number, z: number, vx: number, vz: number, side: number, ox: number, oz: number, power: number) {
    const i = this.next;
    this.next = (this.next + 1) % COUNT;
    const out = (0.8 + Math.random() * 1.6) * power, up = (1.6 + Math.random() * 2.2) * power;
    this.floor[i] = y;
    this.pos.set([x + (Math.random() - 0.5) * 0.3, y + 0.08, z + (Math.random() - 0.5) * 0.3], i * 3);
    // Sideways out of the wheel, up, and a bit along with the car (slower than the car, so they trail behind).
    this.vel.set([ox * side * out + vx * 0.35 + (Math.random() - 0.5), up, oz * side * out + vz * 0.35 + (Math.random() - 0.5)], i * 3);
    this.age[i] = 0;
    this.size[i] = (0.022 + Math.random() * 0.032) * power;
  }

  private walked = 0;
  private lastStep: { x: number; z: number } | null = null;

  /**
   * Walking: each step into a puddle throws up a few small drops around your foot. Returns the spot of
   * a splashing step (for a ring on the puddle), or null.
   */
  step(walker: { x: number; y: number; z: number } | null): { x: number; y: number; z: number } | null {
    if (!walker || WEATHER.puddles.value < 0.05) { this.lastStep = null; return null; }
    if (this.lastStep) this.walked += Math.hypot(walker.x - this.lastStep.x, walker.z - this.lastStep.z);
    this.lastStep = { x: walker.x, z: walker.z };
    if (this.walked < 0.62) return null;
    this.walked = 0;
    if (puddleAt(walker.x, walker.z) < 0.35) return null;
    for (let k = 0; k < 9; k++) {
      const a = Math.random() * Math.PI * 2;
      this.emit(walker.y, walker.x, walker.z, 0, 0, 1, Math.cos(a), Math.sin(a), 0.42);
    }
    return { x: walker.x, y: walker.y, z: walker.z };
  }

  /** Jumping into a puddle: a big splash of drops all around you at (x, z), puddle surface y. */
  bigSplash(x: number, y: number, z: number, power = 0.75, count = 26) {
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      this.emit(y, x, z, 0, 0, 1, Math.cos(ang), Math.sin(ang), power);
    }
  }

  /** Paddling in shallow water: a few small drops kicked up around your foot at (x, z), water level y. */
  kick(x: number, y: number, z: number) {
    for (let k = 0; k < 7; k++) {
      const ang = Math.random() * Math.PI * 2;
      this.emit(y, x, z, 0, 0, 1, Math.cos(ang), Math.sin(ang), 0.36);
    }
  }

  /** Watering can: a shower of drops falling on the area around (x, z) (a few square meters). */
  sprinkle(x: number, y: number, z: number, size = 1.6) {
    for (let k = 0; k < 40; k++) {
      const i = this.next;
      this.next = (this.next + 1) % COUNT;
      this.floor[i] = y;
      this.pos.set([x + (Math.random() - 0.5) * size * 2, y + 1.2 + Math.random() * 0.6, z + (Math.random() - 0.5) * size * 2], i * 3);
      this.vel.set([(Math.random() - 0.5) * 0.4, -1 - Math.random(), (Math.random() - 0.5) * 0.4], i * 3);
      this.age[i] = Math.random() * 0.3;
      this.size[i] = 0.02 + Math.random() * 0.02;
    }
  }

  /** Every frame: the car you drive (null while walking). */
  update(dt: number, car: Car | null) {
    dt = Math.min(dt, 0.05);
    const speed = car ? Math.abs(car.speed) : 0;
    if (car && speed > 2.5 && WEATHER.wet.value + WEATHER.puddles.value > 0.05) {
      const fx = Math.sin(car.heading), fz = Math.cos(car.heading); // forward
      const rx = fz, rz = -fx; // right
      const back = car.length * 0.32, half = car.width * 0.45;
      const vx = fx * car.speed, vz = fz * car.speed;
      const power = Math.min(1.3, 0.5 + speed / 14);
      // Drops per second at each rear wheel: lots in a puddle, a light spray on a wet road.
      for (const side of [-1, 1]) {
        const wx = car.x - fx * back + rx * half * side, wz = car.z - fz * back + rz * half * side;
        const pud = puddleAt(wx, wz);
        const rate = (pud * 170 + WEATHER.wet.value * 6 * (isOnRoad(wx, wz) ? 1 : 0)) * Math.min(1, speed / 8);
        this.carry += rate * dt;
        while (this.carry >= 1) { this.carry -= 1; this.emit(car.root.position.y, wx, wz, vx, vz, side, rx, rz, pud > 0.2 ? power : power * 0.6); }
      }
      if (this.carry > 4) this.carry = 0;
    }
    // Move the drops; hide the mesh when none is flying.
    let n = 0;
    for (let i = 0; i < COUNT; i++) {
      if (this.age[i] >= LIFE) continue;
      this.age[i] += dt;
      const k = i * 3;
      this.vel[k + 1] -= GRAVITY * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < this.floor[i] + 0.02 || this.age[i] >= LIFE) { this.age[i] = LIFE; continue; }
      const sz = this.size[i] * (1 - 0.5 * this.age[i] / LIFE);
      // Stretched a little along the way it flies.
      this.v.set(this.pos[k], this.pos[k + 1], this.pos[k + 2]);
      this.s.set(sz, sz * 1.6, sz);
      this.q.setFromUnitVectors(Splashes.UP, this.dir.set(this.vel[k], this.vel[k + 1], this.vel[k + 2]).normalize());
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.live = n;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  get flying() { return this.live; }

  private static readonly UP = new THREE.Vector3(0, 1, 0);

  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
