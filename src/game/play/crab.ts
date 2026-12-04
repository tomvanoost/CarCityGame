import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAKE } from '../city/outskirts';
import { groundHeight } from './collision';

const X0 = -140, X1 = -55;
const shoreZ = (x: number) => LAKE.z - LAKE.rz * Math.sqrt(1 - ((x - LAKE.x) / LAKE.rx) ** 2);

/** A part of the crab: its color, and whether it pulls into the shell (body = 1) or is the shell (0). */
const part = (g: THREE.BufferGeometry, color: string, body: number) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('aBody', new THREE.BufferAttribute(new Float32Array(n).fill(body), 1));
  geo.deleteAttribute('uv');
  return geo;
};

/** The crab, facing +z (it walks sideways, along x): a swirly shell on its back, a red body, legs, claws and eyes. */
function crabGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // The shell: a fat cone curled up a little, cream with a brown band.
    part(new THREE.SphereGeometry(0.11, 10, 8).scale(1, 0.85, 1.2).translate(0, 0.12, -0.04), '#f1d7a6', 0),
    part(new THREE.ConeGeometry(0.075, 0.14, 9).rotateX(-Math.PI / 2 - 0.5).translate(0, 0.17, -0.15), '#e2b878', 0),
    part(new THREE.TorusGeometry(0.085, 0.018, 6, 14).rotateY(Math.PI / 2).translate(0, 0.12, -0.04), '#b9804a', 0),
    // Body, claws, legs and eyes (these pull in).
    part(new THREE.SphereGeometry(0.06, 8, 6).scale(1.3, 0.7, 1).translate(0, 0.06, 0.07), '#e8452c', 1),
  ];
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.SphereGeometry(0.035, 7, 5).scale(1.3, 0.8, 1).translate(s * 0.08, 0.06, 0.14), '#ff5a3a', 1)); // claws
    for (let i = 0; i < 3; i++) parts.push(part(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 4).rotateZ(s * (Math.PI / 2 - 0.5)).translate(s * 0.1, 0.035, 0.08 - i * 0.04), '#d93b25', 1)); // legs
    parts.push(part(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 4).translate(s * 0.022, 0.11, 0.11), '#d93b25', 1)); // eye stalks
    parts.push(part(new THREE.SphereGeometry(0.012, 6, 4).translate(s * 0.022, 0.145, 0.11), '#1c1d20', 1)); // eyes
  }
  const geo = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geo;
}

/**
 * A little hermit crab scuttling sideways along the wet sand of the swimming beach, now and then turning back.
 * When you come close it pulls into its shell and only comes out again after you've gone a bit. One small mesh
 * (the body pulls in through a vertex shader uniform).
 */
export class Crab {
  readonly mesh: THREE.Mesh;
  private uHide = { value: 0 };
  private uTime = { value: 0 };
  private x = -100;
  private dir = 1;
  private hide = 0;
  private wait = 0;
  private turnIn = 8;

  constructor() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uHide = this.uHide;
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aBody;\nuniform float uHide, uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // Scuttling: the legs and claws twitch; hiding: everything that isn't shell shrinks into it.
          transformed.y += aBody * sin(uTime * 22.0 + position.z * 60.0) * 0.006 * (1.0 - uHide);
          transformed = mix(transformed, vec3(0.0, 0.11, -0.04), aBody * uHide);`);
    };
    mat.customProgramCacheKey = () => 'hermitCrab1';
    this.mesh = new THREE.Mesh(crabGeometry(), mat);
    this.mesh.scale.setScalar(1.6); // a little bigger than life, so kids spot it
    this.mesh.castShadow = true;
    this.place();
  }

  /** Where the crab is now (x, z). */
  get pos() { return { x: this.mesh.position.x, z: this.mesh.position.z }; }

  private place() {
    const z = shoreZ(this.x) - 0.9;
    this.mesh.position.set(this.x, groundHeight(this.x, z), z);
    // Walking sideways along the shore: its front faces up the beach (away from the water).
    this.mesh.rotation.y = Math.PI;
  }

  /** Every frame: you on foot (or null). Returns true at the moment it hides from you. */
  update(dt: number, walker: { x: number; z: number } | null): boolean {
    this.uTime.value += dt;
    const p = this.mesh.position;
    const d = walker ? Math.hypot(walker.x - p.x, walker.z - p.z) : Infinity;
    let hid = false;
    if (d < 2.5) { if (this.wait <= 0 && this.hide < 0.5) hid = true; this.wait = 4; }
    else if (this.wait > 0 && d > 3) this.wait -= dt;
    const want = this.wait > 0 ? 1 : 0;
    this.hide += (want - this.hide) * Math.min(1, dt * (want ? 10 : 2));
    this.uHide.value = this.hide;
    if (this.hide < 0.05) {
      this.x += this.dir * 0.45 * dt;
      this.turnIn -= dt;
      if (this.x > X1 || this.x < X0 || this.turnIn <= 0) { this.dir = -this.dir; this.turnIn = 6 + Math.random() * 10; this.x = Math.min(X1, Math.max(X0, this.x)); }
      this.place();
    }
    return hid;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
