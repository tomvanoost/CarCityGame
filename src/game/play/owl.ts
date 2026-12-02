import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/**
 * A little owl on a branch of one of the trees around the park pond, only there at night: round and
 * brown with big glowing yellow eyes; it slowly turns its head, blinks now and then and hoots softly.
 * Look at it with the binoculars for the 🦉 sticker. Body and head are merged meshes sharing one
 * material, the eyes are a tiny unlit mesh (3 draws, only at night near the park).
 */
export class Owl {
  readonly group = new THREE.Group();
  private head: THREE.Group;
  private eyes: THREE.Mesh;
  private t = Math.random() * 10;
  private hootIn = 6;

  constructor(layout: CityLayout) {
    const pd = layout.park.pond;
    // On the first tree of the ring around the pond (at pond.r + 4), on the side facing the pond.
    const a = 0, tx = pd.x + Math.cos(a) * (pd.r + 4), tz = pd.z + Math.sin(a) * (pd.r + 4);
    const face = Math.atan2(pd.x - tx, pd.z - tz);
    const body = new THREE.Mesh(mergeGeometries([
      paint(new THREE.SphereGeometry(0.16, 12, 10).scale(1, 1.25, 0.95).translate(0, 0.2, 0), '#7a5638'), // body
      paint(new THREE.SphereGeometry(0.11, 10, 8).scale(1, 1.2, 0.5).translate(0, 0.17, 0.09), '#c9a77c'), // belly
      paint(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateZ(Math.PI / 2).translate(0, 0, 0.02), '#4a3524'), // the branch
    ])!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.head = new THREE.Group();
    this.head.position.set(0, 0.42, 0);
    const headMesh = new THREE.Mesh(mergeGeometries([
      paint(new THREE.SphereGeometry(0.14, 12, 10).scale(1.1, 0.95, 1), '#7a5638'),
      paint(new THREE.ConeGeometry(0.035, 0.08, 6).translate(-0.07, 0.13, 0), '#6a4830'), // ear tufts
      paint(new THREE.ConeGeometry(0.035, 0.08, 6).translate(0.07, 0.13, 0), '#6a4830'),
      paint(new THREE.SphereGeometry(0.055, 10, 8).scale(1, 1, 0.4).translate(-0.055, 0.01, 0.12), '#e8d6b4'), // face discs
      paint(new THREE.SphereGeometry(0.055, 10, 8).scale(1, 1, 0.4).translate(0.055, 0.01, 0.12), '#e8d6b4'),
      paint(new THREE.ConeGeometry(0.018, 0.04, 5).rotateX(Math.PI / 2 + 0.4).translate(0, -0.03, 0.15), '#e0a030'), // beak
    ])!, body.material);
    // Big round eyes that glow softly in the dark.
    this.eyes = new THREE.Mesh(mergeGeometries([
      new THREE.SphereGeometry(0.028, 8, 6).translate(-0.055, 0.015, 0.14),
      new THREE.SphereGeometry(0.028, 8, 6).translate(0.055, 0.015, 0.14),
    ])!, new THREE.MeshBasicMaterial({ color: '#ffd84a' }));
    this.head.add(headMesh, this.eyes);
    this.group.add(body, this.head);
    const y = groundHeight(tx, tz) + 2.6; // on a low branch, under the leaves
    this.group.position.set(tx + Math.sin(face) * 0.7, y, tz + Math.cos(face) * 0.7);
    this.group.rotation.y = face;
    this.group.scale.setScalar(1.6); // a bit bigger than life, so kids can spot it
    this.group.visible = false;
  }

  /** Where the owl's head is (world), for the binoculars. */
  where(out: THREE.Vector3) { return this.head.getWorldPosition(out); }

  get visible() { return this.group.visible; }

  /** Every frame: how dark (0..1) and the camera. Returns true when it hoots (for the sound). */
  update(dt: number, night: number, cam: THREE.Vector3): boolean {
    this.group.visible = night > 0.45 && this.group.position.distanceTo(cam) < 160;
    if (!this.group.visible) return false;
    this.t += dt;
    // It turns (slowly) to look at you, and its head looks around a little.
    const want = Math.atan2(cam.x - this.group.position.x, cam.z - this.group.position.z);
    let d = want - this.group.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * Math.min(1, dt * 0.8);
    this.head.rotation.y = Math.sin(this.t * 0.35) * 0.35 + Math.sin(this.t * 1.7) * 0.06;
    // Blink: eyes squeeze shut for a moment every few seconds.
    const blink = (this.t % 4.3) < 0.15;
    this.eyes.scale.set(1, blink ? 0.15 : 1, 1);
    this.hootIn -= dt;
    if (this.hootIn <= 0) { this.hootIn = 12 + Math.random() * 14; return this.group.position.distanceTo(cam) < 60; }
    return false;
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    for (const m of [this.eyes.material, (this.group.children[0] as THREE.Mesh).material]) (m as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
