import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { groundHeight } from '../play/collision';

const COUNT = 7;

/** Bats are out at dusk: from about 19:00 to 22:30 (clock in minutes since midnight). */
function batTime(clock: number) {
  const h = ((clock / 60) % 24 + 24) % 24;
  return h >= 19 && h < 22.5;
}

/**
 * Bats at dusk over the park pond: a few small dark bats flitting in quick zigzag loops low over the
 * water, wings flapping fast (in the vertex shader). One instanced mesh; hidden (no draw call) the rest
 * of the day, in the rain and away from the park.
 */
export class Bats {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private pond: { x: number; z: number; r: number; y: number };
  private t = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private seeds = Array.from({ length: COUNT }, (_, i) => ({ a: i * 2.1, sp: 0.9 + (i % 3) * 0.25, r: 0.45 + (i % 4) * 0.12, h: 1.8 + (i % 3) * 0.9 }));

  constructor(layout: CityLayout) {
    const pd = layout.park.pond;
    this.pond = { x: pd.x, z: pd.z, r: pd.r, y: groundHeight(pd.x, pd.z) };
    // A small body and two pointed wings (wing tips: side = ±1, so the shader can flap them).
    const pos: number[] = [], side: number[] = [];
    const tri = (a: number[], b: number[], c: number[], s: number[]) => { pos.push(...a, ...b, ...c); side.push(...s); };
    tri([0, 0.03, 0.12], [-0.04, 0, -0.1], [0.04, 0, -0.1], [0, 0, 0]); // body
    tri([0, 0.02, 0.06], [-0.04, 0.01, -0.06], [-0.2, 0, 0.02], [0, 0, -1]); // left wing (inner)
    tri([-0.04, 0.01, -0.06], [-0.32, 0, -0.03], [-0.2, 0, 0.02], [0, -1, -1]);
    tri([0, 0.02, 0.06], [0.2, 0, 0.02], [0.04, 0.01, -0.06], [0, 1, 0]); // right wing
    tri([0.04, 0.01, -0.06], [0.2, 0, 0.02], [0.32, 0, -0.03], [0, 1, 1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
    const phase = new Float32Array(COUNT).map((_, i) => i * 1.7);
    geo.setAttribute('phase', new THREE.InstancedBufferAttribute(phase, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      side: THREE.DoubleSide,
      vertexShader: `
        attribute float side, phase;
        uniform float uTime;
        void main() {
          vec3 p = position;
          // Flap: the wings swing up and down fast, the tips the most.
          float flap = sin(uTime * 18.0 + phase) * 0.9;
          p.y += abs(side) * flap * abs(p.x) * 1.2;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `void main() { gl_FragColor = vec4(0.16, 0.13, 0.13, 1.0); }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.scale.setScalar(2.6); // a bit bigger than life, so kids can see them against the sky
  }

  /** Every frame: the game clock (minutes), how much it rains and the camera. */
  update(dt: number, clock: number, rain: number, cam: THREE.Vector3) {
    const pd = this.pond;
    this.mesh.visible = batTime(clock) && rain < 0.1 && Math.hypot(cam.x - pd.x, cam.z - pd.z) < 160;
    if (!this.mesh.visible) return;
    this.t += dt;
    this.mat.uniforms.uTime.value = this.t;
    const S = this.mesh.scale.x;
    this.seeds.forEach((b, i) => {
      // Loops over the pond with quick zigzags and dips.
      const a = this.t * b.sp + b.a, r = pd.r * b.r;
      const zig = Math.sin(this.t * 5.3 + i) * 1.6, zz = Math.cos(this.t * 4.1 + i * 2) * 1.6;
      const x = pd.x + Math.cos(a) * r + zig, z = pd.z + Math.sin(a * 1.3) * r * 0.8 + zz;
      const y = pd.y + b.h + Math.sin(this.t * 2.7 + i) * 0.8;
      // Facing where it flies (the derivative of the loop), banking into the turn.
      const dx = -Math.sin(a) * r * b.sp + Math.cos(this.t * 5.3 + i) * 8.5, dz = Math.cos(a * 1.3) * r * 0.8 * 1.3 * b.sp - Math.sin(this.t * 4.1 + i * 2) * 6.6;
      this.e.set(0, Math.atan2(dx, dz), Math.sin(this.t * 5.3 + i) * 0.5, 'YXZ');
      this.m.compose(this.p.set(x / S, y / S, z / S), this.q.setFromEuler(this.e), this.s);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
