import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

/** Price of a flower box for your house (at the flower stall). */
export const WINDOW_BOX_PRICE = 10;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/**
 * A flower box on the front of your house (once bought at the flower stall): a wooden box full of red,
 * yellow, pink and purple flowers that pops open when it's new, and two little bees that buzz around it
 * by day. One merged mesh plus one instanced mesh for the bees; only shown when you're near.
 */
export class WindowBox {
  readonly group = new THREE.Group();
  private box: THREE.Mesh;
  private bees: THREE.InstancedMesh;
  private bloom = 1;
  private t = 0;
  private center = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();

  constructor(L: CityLayout) {
    const h = L.pois.home;
    // The front wall: the door spot is 1.5 m in front of it.
    const ox = h.door.x - h.x, oz = h.door.z - h.z, d = Math.hypot(ox, oz), ux = ox / d, uz = oz / d;
    // Beside the door (to its right, seen from the street), against the wall, at window-sill height.
    const side = 1.9, out = 0.22;
    const x = h.door.x - ux * (1.5 - out) - uz * side, z = h.door.z - uz * (1.5 - out) + ux * side;
    const y = groundHeight(h.door.x, h.door.z) + 1.0;
    const parts: THREE.BufferGeometry[] = [
      paint(new THREE.BoxGeometry(1.2, 0.26, 0.34).translate(0, 0.13, 0), '#9a6438'),
      paint(new THREE.BoxGeometry(1.24, 0.05, 0.38).translate(0, 0.27, 0), '#7a4a26'),
      paint(new THREE.BoxGeometry(1.12, 0.05, 0.28).translate(0, 0.28, 0), '#5a3a22'), // soil
      ...[[-0.45, 0], [0.45, 0]].map(([bx]) => paint(new THREE.BoxGeometry(0.06, 0.16, 0.06).translate(bx, -0.08, -0.12), '#5a3a22')), // brackets
    ];
    const colors = ['#e5484d', '#ffd400', '#ff7eb6', '#8e5bd9', '#ff8a2b', '#ffffff'];
    for (let i = 0; i < 11; i++) {
      const fx = -0.5 + i * 0.1 + (i % 2) * 0.02, fz = (i % 3 - 1) * 0.07, fh = 0.18 + ((i * 37) % 10) / 60;
      parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, fh, 4).translate(fx, 0.3 + fh / 2, fz), '#3f8f3a'));
      parts.push(paint(new THREE.SphereGeometry(0.035, 6, 4).translate(fx - 0.03, 0.3 + fh * 0.4, fz + 0.02), '#4fa84a')); // leaf
      parts.push(paint(new THREE.SphereGeometry(0.055, 7, 5).scale(1, 0.6, 1).translate(fx, 0.3 + fh, fz), colors[i % colors.length]));
      parts.push(paint(new THREE.SphereGeometry(0.02, 5, 4).translate(fx, 0.3 + fh + 0.025, fz), '#ffcc33'));
    }
    const geo = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    this.box = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    this.box.castShadow = true;
    this.group.position.set(x, y, z);
    this.group.rotation.y = Math.atan2(ux, uz);
    this.center.set(x, y + 0.6, z);
    const bee = mergeGeometries([
      paint(new THREE.SphereGeometry(0.035, 7, 5).scale(1, 1, 1.4), '#ffcc22'),
      paint(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 8).rotateX(Math.PI / 2), '#222222'),
      paint(new THREE.SphereGeometry(0.025, 5, 4).scale(1.3, 0.25, 0.8).translate(0.03, 0.03, 0), '#eef6ff'),
      paint(new THREE.SphereGeometry(0.025, 5, 4).scale(1.3, 0.25, 0.8).translate(-0.03, 0.03, 0), '#eef6ff'),
    ])!;
    this.bees = new THREE.InstancedMesh(bee, this.box.material as THREE.Material, 2);
    this.bees.frustumCulled = false;
    this.group.add(this.box);
    this.group.visible = false;
    // (The bees fly in world space: their own group-free mesh.)
    this.bees.visible = false;
  }

  /** The bees are added to the scene separately (they fly in world space). */
  get beeMesh() { return this.bees; }

  /** Just bought: the flowers pop open. */
  planted() { this.bloom = 0; }

  /** Every frame: owned, near enough to bother, and whether it's day. */
  update(dt: number, owned: boolean, near: boolean, day: boolean) {
    this.group.visible = owned && near;
    this.bees.visible = this.group.visible && day;
    if (!this.group.visible) return;
    this.t += dt;
    if (this.bloom < 1) {
      this.bloom = Math.min(1, this.bloom + dt / 1.5);
      const k = this.bloom, s = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 9) : 1;
      this.box.scale.set(1, Math.max(0.05, s), 1);
    }
    if (!this.bees.visible) return;
    for (let i = 0; i < 2; i++) {
      const a = this.t * (1.3 + i * 0.4) + i * 3, r = 0.55 + 0.15 * Math.sin(this.t * 0.7 + i);
      const x = this.center.x + Math.cos(a) * r, z = this.center.z + Math.sin(a) * r * 0.6;
      const y = this.center.y + 0.15 * Math.sin(this.t * 3 + i * 2) + i * 0.15;
      this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1));
      this.bees.setMatrixAt(i, this.m);
    }
    this.bees.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.box.geometry.dispose();
    this.bees.geometry.dispose();
    (this.box.material as THREE.Material).dispose();
    this.group.removeFromParent();
    this.bees.removeFromParent();
  }
}
