import * as THREE from 'three';
import { LAKE } from '../city/outskirts';
import { groundHeight } from '../play/collision';

const COUNT = 3;
/** Over the middle of the swimming beach (the north shore of the lake). */
const CENTER = { x: -120, z: LAKE.z - LAKE.rz * Math.sqrt(1 - (120 / LAKE.rx) ** 2) + 4 };
const shoreZ = (x: number) => LAKE.z - LAKE.rz * Math.sqrt(1 - Math.min(1, ((x - LAKE.x) / LAKE.rx) ** 2));

/** Seagulls are out by day (clock in minutes since midnight). */
function gullTime(clock: number) {
  const h = ((clock / 60) % 24 + 24) % 24;
  return h >= 7 && h < 19.5;
}

type Mode = 'circle' | 'land' | 'stand' | 'leave';
interface Gull { mode: Mode; t: number; a: number; r: number; h: number; sp: number; x: number; y: number; z: number; heading: number; fx: number; fz: number; sx: number; sy: number; sz: number }

/**
 * Seagulls over the lake beach by day: three white gulls gliding in slow wide circles (a few lazy wing beats now
 * and then); every half minute or so one comes down to stand on the sand near you, and flies off again when you
 * walk up to it (or after a while). A soft cry now and then. One instanced mesh, wings flapped / folded in the
 * vertex shader; hidden (no draw call) at night, in the rain and away from the beach.
 */
export class Seagulls {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private fold: THREE.InstancedBufferAttribute;
  private t = 0;
  private nextLand = 12;
  private nextCry = 4;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private gulls: Gull[] = Array.from({ length: COUNT }, (_, i) => ({
    mode: 'circle' as Mode, t: 0, a: i * 2.1, r: 16 + i * 5, h: 9 + i * 2.5, sp: 3.2 + i * 0.4,
    x: CENTER.x, y: 10, z: CENTER.z, heading: 0, fx: 0, fz: 0, sx: 0, sy: 0, sz: 0,
  }));
  /** Called for a cry (volume 0..1 by distance). */
  onCry?: (vol: number) => void;

  constructor() {
    // A white body with a yellow beak and grey wings with dark tips (side = ±1 on the wing tips for the shader).
    const pos: number[] = [], side: number[] = [], col: number[] = [], leg: number[] = [];
    const W = [0.95, 0.96, 0.97], G = [0.62, 0.66, 0.7], D = [0.2, 0.2, 0.22], Y = [0.98, 0.78, 0.2], WS = [0.82, 0.83, 0.85];
    const tri = (a: number[], b: number[], c: number[], s: number[], cs: number[][], l = 0) => { pos.push(...a, ...b, ...c); side.push(...s); cs.forEach((x) => col.push(...x)); leg.push(l, l, l); };
    // Body (a long diamond, top and bottom) and the head.
    tri([0, 0.06, 0.22], [-0.07, 0, 0], [0.07, 0, 0], [0, 0, 0], [W, W, W]);
    tri([0, 0.04, -0.28], [0.07, 0, 0], [-0.07, 0, 0], [0, 0, 0], [W, W, W]);
    tri([0, -0.05, 0.18], [0.07, 0, 0], [-0.07, 0, 0], [0, 0, 0], [WS, WS, WS]);
    tri([0, -0.03, -0.24], [-0.07, 0, 0], [0.07, 0, 0], [0, 0, 0], [WS, WS, WS]);
    tri([0, 0.09, 0.3], [-0.04, 0.03, 0.18], [0.04, 0.03, 0.18], [0, 0, 0], [W, W, W]);
    tri([0, 0.05, 0.42], [-0.012, 0.06, 0.3], [0.012, 0.06, 0.3], [0, 0, 0], [Y, Y, Y]); // beak
    // Tail.
    tri([0, 0.03, -0.24], [-0.07, 0.02, -0.38], [0.07, 0.02, -0.38], [0, 0, 0], [W, G, G]);
    // Two thin orange legs (only shown when standing: tucked into the body in flight).
    const O = [0.95, 0.55, 0.2];
    for (const lx of [-0.03, 0.03]) {
      tri([lx - 0.012, -0.02, 0], [lx + 0.012, -0.02, 0], [lx, -0.14, 0.01], [0, 0, 0], [O, O, O], 1);
      tri([lx - 0.02, -0.14, 0.04], [lx + 0.02, -0.14, 0.04], [lx, -0.14, -0.01], [0, 0, 0], [O, O, O], 1); // foot
    }
    // Wings: inner part, then the outer part with a dark tip.
    for (const sgn of [-1, 1]) {
      const o = (x: number, y: number, z: number) => [x * sgn, y, z];
      const order = (a: number[], b: number[], c: number[]) => (sgn > 0 ? [a, c, b] : [a, b, c]);
      const [a1, b1, c1] = order(o(0.06, 0.02, 0.08), o(0.06, 0.02, -0.06), o(0.42, 0.04, 0.02));
      tri(a1, b1, c1, [0, 0, sgn * 0.5], [G, G, G]);
      const [a2, b2, c2] = order(o(0.06, 0.02, 0.08), o(0.42, 0.04, 0.02), o(0.4, 0.04, 0.1));
      tri(a2, b2, c2, [0, sgn * 0.5, sgn * 0.5], [G, G, G]);
      const [a3, b3, c3] = order(o(0.42, 0.04, 0.02), o(0.4, 0.04, 0.1), o(0.78, 0.0, -0.02));
      tri(a3, b3, c3, [sgn * 0.5, sgn * 0.5, sgn], [G, G, D]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('leg', new THREE.Float32BufferAttribute(leg, 1));
    geo.setAttribute('phase', new THREE.InstancedBufferAttribute(new Float32Array(COUNT).map((_, i) => i * 2.3), 1));
    this.fold = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
    geo.setAttribute('fold', this.fold);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLight: { value: 1 } },
      side: THREE.DoubleSide,
      vertexShader: `
        attribute float side, phase, fold, leg;
        attribute vec3 color;
        uniform float uTime;
        varying vec3 vCol;
        void main() {
          vec3 p = position;
          // Gliding with now and then a few lazy wing beats; standing: wings folded along the body.
          float beat = 0.1 + 0.55 * smoothstep(0.55, 1.0, sin(uTime * 0.45 + phase));
          float flap = sin(uTime * 7.0 + phase) * beat * (1.0 - fold);
          p.y += abs(side) * flap * abs(p.x) * 1.1;
          float w = step(0.01, abs(side));
          p.x = mix(p.x, p.x * 0.1, fold * w);
          p.z = mix(p.z, p.z - abs(position.x) * 0.25, fold * w);
          p.y += fold * w * 0.04;
          p.y = mix(p.y, -0.02, leg * (1.0 - fold)); // legs tucked in while flying
          vCol = color;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float uLight;
        varying vec3 vCol;
        void main() { gl_FragColor = vec4(vCol * uLight, 1.0); }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.scale.setScalar(1.9); // a little bigger than life, so kids notice them
  }

  /** A dry spot on the sand to land on: near you if you're on the beach, else somewhere along it. */
  private landSpot(player: { x: number; z: number } | null) {
    for (let k = 0; k < 8; k++) {
      let x: number, z: number;
      if (player) {
        const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 3;
        x = player.x + Math.cos(a) * d; z = player.z + Math.sin(a) * d;
      } else {
        x = -200 + Math.random() * 160; z = shoreZ(x) - 3 - Math.random() * 8;
      }
      const sz = shoreZ(x);
      if (x > -230 && x < -30 && z < sz - 2 && z > sz - 20) return { x, z };
    }
    return null;
  }

  /**
   * Every frame: the game clock (minutes), rain (0..1), the camera, you on foot (or null), and whether
   * you're on the beach. `light`: how bright the scene is (0..1), so the gulls don't glow in the evening.
   */
  update(dt: number, clock: number, rain: number, cam: THREE.Vector3, walker: { x: number; z: number } | null, onBeach: boolean, light: number) {
    const camD = Math.hypot(cam.x - CENTER.x, cam.z - CENTER.z);
    this.mesh.visible = gullTime(clock) && rain < 0.3 && camD < 260;
    if (!this.mesh.visible) return;
    this.t += dt;
    this.mat.uniforms.uTime.value = this.t;
    this.mat.uniforms.uLight.value = 0.55 + 0.45 * light;
    const S = this.mesh.scale.x;
    // Now and then one gull comes down to the sand (near you when you're on the beach).
    this.nextLand -= dt;
    if (this.nextLand <= 0) {
      this.nextLand = 25 + Math.random() * 15;
      const g = this.gulls.find((q) => q.mode === 'circle');
      const spot = g && this.landSpot(onBeach ? walker : null);
      if (g && spot) { g.mode = 'land'; g.t = 0; g.sx = g.x; g.sy = g.y; g.sz = g.z; g.fx = spot.x; g.fz = spot.z; }
    }
    this.nextCry -= dt;
    if (this.nextCry <= 0) {
      this.nextCry = 7 + Math.random() * 9;
      const vol = 1 - Math.min(1, camD / 120);
      if (vol > 0.05) this.onCry?.(vol);
    }
    this.gulls.forEach((g, i) => {
      g.t += dt;
      const px = g.x, pz = g.z;
      if (g.mode === 'circle') {
        g.a += (dt * g.sp) / g.r;
        g.x = CENTER.x + Math.cos(g.a) * g.r * 1.6;
        g.z = CENTER.z + Math.sin(g.a) * g.r;
        g.y = g.h + Math.sin(this.t * 0.4 + i) * 1.2;
      } else if (g.mode === 'land' || g.mode === 'leave') {
        // A gliding curve down to the sand (or back up into the circle).
        const dur = 4, k = Math.min(1, g.t / dur), e = k * k * (3 - 2 * k);
        if (g.mode === 'leave') { g.fx = CENTER.x + Math.cos(g.a) * g.r * 1.6; g.fz = CENTER.z + Math.sin(g.a) * g.r; }
        const fy = g.mode === 'land' ? groundHeight(g.fx, g.fz) + 0.27 : g.h;
        g.x = g.sx + (g.fx - g.sx) * e;
        g.z = g.sz + (g.fz - g.sz) * e;
        g.y = g.sy + (fy - g.sy) * (g.mode === 'land' ? Math.sqrt(e) : e * e);
        if (k >= 1) { g.mode = g.mode === 'land' ? 'stand' : 'circle'; g.t = 0; }
      } else {
        // Standing on the sand, looking around a little; off it goes when you come close or after a while.
        g.y = groundHeight(g.x, g.z) + 0.27; // (standing on its legs)
        const near = walker && Math.hypot(walker.x - g.x, walker.z - g.z) < 3.5;
        if (near || g.t > 14) {
          g.mode = 'leave'; g.t = 0; g.sx = g.x; g.sy = g.y; g.sz = g.z;
          if (near) this.onCry?.(1);
        }
      }
      const dx = g.x - px, dz = g.z - pz;
      if (g.mode === 'stand') g.heading += Math.sin(this.t * 0.8 + i * 3) * dt * 0.8;
      else if (dx * dx + dz * dz > 1e-6) g.heading = Math.atan2(dx, dz);
      const bank = g.mode === 'circle' ? -0.35 : 0;
      const pitch = g.mode === 'land' ? 0.15 : g.mode === 'leave' ? -0.2 : g.mode === 'stand' ? -0.15 : 0; // (standing: head up a bit)
      this.e.set(pitch, g.heading, bank, 'YXZ');
      this.m.compose(this.p.set(g.x / S, g.y / S, g.z / S), this.q.setFromEuler(this.e), this.s);
      this.mesh.setMatrixAt(i, this.m);
      // Wings fold in when standing (and open again as it takes off).
      const want = g.mode === 'stand' || (g.mode === 'land' && g.t > 3.4) ? 1 : 0;
      this.fold.setX(i, this.fold.getX(i) + (want - this.fold.getX(i)) * Math.min(1, dt * 8));
    });
    this.fold.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
