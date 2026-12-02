import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BUBBLE_WAND_PRICE = 3;
const COUNT = 40;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** A bubble wand to hold: a pink stick with a ring on top (about 25 cm, y up). */
export function bubbleWandGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6).translate(0, 0.1, 0), '#ff7ab6'),
    paint(new THREE.TorusGeometry(0.035, 0.007, 6, 16).translate(0, 0.235, 0), '#ff7ab6'),
  ])!;
}

/**
 * Soap bubbles from your bubble wand: up to 40 shimmering bubbles that drift away from you, float up
 * and wobble, and pop after a few seconds. One instanced mesh with a light rainbow-film shader (bright
 * at the edges, clear in the middle); hidden when there are none.
 */
export class Bubbles {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private p = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, t: 1, life: 0, seed: 0 }));
  private next = 0;
  private queue: { at: number; x: number; y: number; z: number; yaw: number }[] = [];
  private time = 0;
  private m = new THREE.Matrix4();

  constructor() {
    const geo = new THREE.SphereGeometry(1, 16, 12);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vN;
        varying vec3 vW;
        vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
        void main() {
          float rim = 1.0 - abs(vN.z);
          // A thin soap film: swirling rainbow colors, strongest at the edge; a little white highlight.
          vec3 film = mix(vec3(1.0), hue(dot(vN, vec3(0.6, 0.9, 0.3)) * 1.4 + vW.y * 0.6 + uTime * 0.15), 0.55);
          float hl = smoothstep(0.9, 0.97, dot(vN, normalize(vec3(-0.4, 0.6, 0.7))));
          float a = 0.06 + pow(rim, 2.2) * 0.6 + hl * 0.7;
          gl_FragColor = vec4(film + hl, a);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    for (let i = 0; i < COUNT; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }

  /** Blow a stream of bubbles from (x, y, z) (the wand) towards `yaw`: about 9 over a second. */
  blow(x: number, y: number, z: number, yaw: number) {
    for (let k = 0; k < 9; k++) this.queue.push({ at: this.time + k * 0.11, x, y, z, yaw });
  }

  private spawn(q: { x: number; y: number; z: number; yaw: number }) {
    const b = this.p[this.next];
    this.next = (this.next + 1) % COUNT;
    const a = q.yaw + (Math.random() - 0.5) * 0.9, s = 0.6 + Math.random() * 0.8;
    Object.assign(b, {
      x: q.x + Math.sin(q.yaw) * 0.3, y: q.y, z: q.z + Math.cos(q.yaw) * 0.3,
      vx: Math.sin(a) * s, vy: 0.25 + Math.random() * 0.45, vz: Math.cos(a) * s,
      r: 0.1 + Math.random() * 0.12, t: 0, life: 3.5 + Math.random() * 3.5, seed: Math.random() * 10,
    });
  }

  /** Every frame. Returns how many bubbles popped this frame (for a little sound). */
  update(dt: number): number {
    this.time += dt;
    while (this.queue.length && this.queue[0].at <= this.time) this.spawn(this.queue.shift()!);
    let alive = 0, popped = 0;
    for (let i = 0; i < COUNT; i++) {
      const b = this.p[i];
      if (b.t >= b.life) continue;
      b.t += dt;
      if (b.t >= b.life) { popped++; this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; }
      alive++;
      // Slowing down, drifting up, wobbling in the air.
      const drag = Math.exp(-dt * 1.2);
      b.vx *= drag; b.vz *= drag;
      b.vy = b.vy * drag + dt * 0.12;
      b.x += (b.vx + Math.sin(this.time * 1.7 + b.seed) * 0.25) * dt;
      b.y += b.vy * dt;
      b.z += (b.vz + Math.cos(this.time * 1.3 + b.seed) * 0.25) * dt;
      // Grows out of the wand, and swells a little just before it pops.
      const end = b.life - b.t;
      const s = b.r * Math.min(1, b.t * 5) * (end < 0.12 ? 1 + (0.12 - end) * 3 : 1);
      this.mesh.setMatrixAt(i, this.m.makeScale(s, s * (1 + Math.sin(this.time * 6 + b.seed) * 0.05), s).setPosition(b.x, b.y, b.z));
    }
    this.mesh.visible = alive > 0 || this.queue.length > 0;
    if (this.mesh.visible) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mat.uniforms.uTime.value = this.time;
    }
    return popped;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
