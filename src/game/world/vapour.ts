import * as THREE from 'three';
import { HALF_CITY, isOnRoad } from '../city/layout';
import { outRoadDistance, OUT_ROAD_HALF } from '../city/outskirts';

const MAX = 96;

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; s0: number; s1: number; a: number; grey?: number }

/** How cold the morning is (0..1) at this game time (minutes since midnight): from 5:00, gone by 10:00. */
export function morningChill(clock: number): number {
  const h = ((clock / 60) % 24 + 24) % 24;
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(5, 6, h) * (1 - s(8.5, 10, h));
}

/**
 * Cold mornings: small soft white puffs of vapour from your car's exhaust (not from electric cars),
 * and a little cloud of breath now and then while you walk. One Points draw call with up to 96 soft
 * round sprites that grow, rise and fade; hidden (no draw call) when nothing is puffing.
 */
export class Vapour {
  readonly points: THREE.Points;
  private puffs: Puff[] = [];
  private pos = new Float32Array(MAX * 3);
  private size = new Float32Array(MAX);
  private alpha = new Float32Array(MAX);
  /** 1 = white vapour, lower = grey smoke. */
  private shade = new Float32Array(MAX).fill(1);
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  private carry = 0;
  private breath = 1;
  private steamT = 0;
  private roadT = 0;

  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('shade', new THREE.BufferAttribute(this.shade, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      transparent: true, depthWrite: false,
      vertexShader: `
        attribute float size, alpha, shade;
        uniform float uScale;
        varying float vA, vShade;
        void main() {
          vA = alpha;
          vShade = shade;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(uScale * size / -mv.z, 1.0, 160.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA, vShade;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          // A soft round cloud: dense in the middle, fading to nothing at the edge.
          float a = pow(max(0.0, 1.0 - d * d), 1.3) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vec3(0.97, 0.98, 1.0) * vShade, a);
        }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 2;
  }

  private add(p: Puff) {
    if (this.puffs.length >= MAX) this.puffs.shift();
    this.puffs.push(p);
  }

  /**
   * Every frame. chill: morningChill(clock). car: the car you drive (null while walking or in an
   * electric car); walker: you on foot (null while driving).
   */
  update(dt: number, chill: number, camera: THREE.PerspectiveCamera, viewportHeight: number,
    car: { x: number; z: number; heading: number; speed: number; length: number; width: number; y: number; throttle: number; bike: boolean } | null,
    walker: { x: number; z: number; heading: number; y: number } | null, steam: { p: THREE.Vector3; big: boolean }[] = [],
    road: { amount: number; x: number; z: number; ground: (x: number, z: number) => number } | null = null) {
    dt = Math.min(dt, 0.05);
    // Sun after rain: faint wisps of steam rising from the wet asphalt around you (only on the roads).
    if (road && road.amount > 0.02) {
      this.roadT -= dt * (2 + 3 * road.amount);
      while (this.roadT <= 0) {
        this.roadT += 1;
        for (let k = 0; k < 6; k++) {
          const a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 22;
          const x = road.x + Math.cos(a) * d, z = road.z + Math.sin(a) * d;
          const onRoad = Math.abs(x) < HALF_CITY && Math.abs(z) < HALF_CITY ? isOnRoad(x, z) : outRoadDistance(x, z) < OUT_ROAD_HALF;
          if (!onRoad) continue;
          this.add({ x, y: road.ground(x, z) + 0.1, z, vx: 0.15 + (Math.random() - 0.5) * 0.2, vy: 0.22 + Math.random() * 0.15, vz: (Math.random() - 0.5) * 0.2,
            age: 0, life: 3 + Math.random() * 1.5, s0: 0.6, s1: 3 + Math.random(), a: 0.42 * road.amount });
          break;
        }
      }
    } else this.roadT = 0;
    // Steam from hot drinks (the hot chocolate stand, a mug in your hand): small puffs that rise and fade.
    this.steamT -= dt;
    if (steam.length && this.steamT <= 0) {
      this.steamT = 0.35;
      for (const { p, big } of steam) {
        this.add({ x: p.x + (Math.random() - 0.5) * 0.06, y: p.y, z: p.z + (Math.random() - 0.5) * 0.06, vx: (Math.random() - 0.5) * 0.1, vy: big ? 0.7 : 0.35, vz: (Math.random() - 0.5) * 0.1,
          age: 0, life: big ? 3.5 : 1.4, s0: big ? 0.5 : 0.05, s1: big ? 2.6 : 0.25, a: big ? 0.65 : 0.45, grey: big ? 0.72 : 1 });
      }
    }
    if (chill > 0.05 && car) {
      // Idle: a few puffs a second; more when you give gas.
      this.carry += dt * (4 + car.throttle * 5) * chill;
      while (this.carry >= 1) {
        this.carry -= 1;
        const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
        // The exhaust pipes: low at the back, left and right (bikes: one, on the side).
        const back = car.length / 2 + 0.1, side = car.bike ? 0.12 : car.width * 0.27 * (Math.random() < 0.5 ? -1 : 1);
        const x = car.x - fx * back - fz * side, z = car.z - fz * back + fx * side;
        const out = 0.8 + Math.random() * 0.6;
        this.add({
          x, y: car.y + (car.bike ? 0.35 : 0.28), z,
          // Blown out backwards, carried a bit along with the car, drifting up.
          vx: -fx * out + fx * car.speed * 0.25 + (Math.random() - 0.5) * 0.3, vy: 0.25 + Math.random() * 0.2, vz: -fz * out + fz * car.speed * 0.25 + (Math.random() - 0.5) * 0.3,
          age: 0, life: 1.8 + Math.random() * 0.8, s0: 0.25, s1: 1.0 + Math.random() * 0.5, a: 0.6 * chill,
        });
      }
    } else this.carry = 0;
    if (chill > 0.05 && walker) {
      this.breath -= dt;
      if (this.breath <= 0) {
        this.breath = 2.2 + Math.random() * 1.2;
        const fx = Math.sin(walker.heading), fz = Math.cos(walker.heading);
        this.add({
          x: walker.x + fx * 0.4, y: walker.y + 1.3, z: walker.z + fz * 0.4,
          vx: fx * 0.4, vy: 0.08, vz: fz * 0.4, age: 0, life: 1.3, s0: 0.1, s1: 0.48, a: 0.85 * chill,
        });
      }
    }
    // Move, grow and fade the puffs.
    let n = 0;
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) { this.puffs.splice(i, 1); continue; }
      const drag = Math.exp(-dt * 1.6);
      p.vx *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (const p of this.puffs) {
      const k = p.age / p.life;
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      this.size[n] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k);
      this.alpha[n] = p.a * Math.min(1, k * 8) * Math.pow(1 - k, 1.5);
      this.shade[n] = p.grey ?? 1;
      n++;
    }
    this.points.visible = n > 0;
    if (!n) return;
    this.geo.setDrawRange(0, n);
    for (const name of ['position', 'size', 'alpha', 'shade']) (this.geo.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
    this.mat.uniforms.uScale.value = viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.points.removeFromParent();
  }
}
