import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

/** Platform floor height above the ground, and where you stand to climb the ladder. */
const FLOOR = 3.6;

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, ry = 0) =>
  paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color);

/** The emptiest spot in the park: as far as possible from trees, things, paths and the pond. */
export function pickSpot(L: CityLayout, avoid: { x: number; z: number; r: number }[] = [], margin = 12) {
  const r = L.park.rect, pd = L.park.pond;
  const near: { x: number; z: number }[] = [...L.nature, ...L.props].filter((p) => p.x > r.x0 - 10 && p.x < r.x1 + 10 && p.z > r.z0 - 10 && p.z < r.z1 + 10);
  const rects = [...L.paths, ...L.colliders].filter((c) => c.x1 > r.x0 && c.x0 < r.x1 && c.z1 > r.z0 && c.z0 < r.z1);
  let best = { x: (r.x0 + r.x1) / 2, z: r.z0 + 14, score: -1 };
  for (let x = r.x0 + margin; x <= r.x1 - margin; x += 2) {
    for (let z = r.z0 + margin; z <= r.z1 - margin; z += 2) {
      let s = Math.hypot(x - pd.x, z - pd.z) - pd.r - 4;
      for (const p of near) s = Math.min(s, Math.hypot(x - p.x, z - p.z) - 2);
      for (const c of rects) s = Math.min(s, Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)) - 3);
      for (const a of avoid) s = Math.min(s, Math.hypot(x - a.x, z - a.z) - a.r);
      if (s > best.score) best = { x, z, score: s };
    }
  }
  return best;
}

/**
 * A treehouse in the park: a big tree with a little wooden hut on a platform and a ladder. Walk to the
 * ladder and climb in: you look out over the park from up there (turn the view by dragging / the right
 * stick), then climb down again. One merged mesh.
 */
export class Treehouse {
  readonly group = new THREE.Group();
  /** Where you stand to climb (at the foot of the ladder), and the lookout point up in the hut. */
  readonly ladder: { x: number; z: number };
  readonly eye: THREE.Vector3;
  /** Which way the hut's open side looks (towards the middle of the park). */
  readonly face: number;

  constructor(L: CityLayout) {
    const s = pickSpot(L), y = groundHeight(s.x, s.z);
    const r = L.park.rect;
    this.face = Math.atan2((r.x0 + r.x1) / 2 - s.x, (r.z0 + r.z1) / 2 - s.z);
    const wood = '#9a6a3c', dark = '#6b4428', roof = '#c0503a', leaf = ['#4f8f3a', '#5fa045', '#3f7a30'];
    const parts: THREE.BufferGeometry[] = [
      // Trunk and a few branches.
      paint(new THREE.CylinderGeometry(0.45, 0.7, 7.5, 10).translate(0, 3.75, 0), '#7a5232'),
      paint(new THREE.CylinderGeometry(0.15, 0.25, 3, 6).rotateZ(0.9).translate(1.4, 5.6, 0.3), '#7a5232'),
      paint(new THREE.CylinderGeometry(0.15, 0.25, 3, 6).rotateZ(-0.8).translate(-1.3, 6.1, -0.4), '#7a5232'),
      // Platform with a railing on three sides, the hut on the back half.
      box(4.2, 0.22, 4.2, 0, FLOOR, 0, wood),
      box(4.2, 0.08, 0.08, 0, FLOOR + 0.9, 2.06, dark), box(0.08, 0.08, 4.2, 2.06, FLOOR + 0.9, 0, dark), box(0.08, 0.08, 4.2, -2.06, FLOOR + 0.9, 0, dark),
    ];
    for (const [x, z] of [[2.06, 2.06], [-2.06, 2.06], [2.06, -2.06], [-2.06, -2.06], [2.06, 0], [-2.06, 0]]) parts.push(box(0.1, 0.9, 0.1, x, FLOOR + 0.45, z, dark));
    // The hut: three walls, a window, a pointy roof.
    parts.push(box(3.2, 1.9, 0.12, 0, FLOOR + 1.06, -1.5, wood), box(0.12, 1.9, 1.6, 1.55, FLOOR + 1.06, -0.75, wood), box(0.12, 1.9, 1.6, -1.55, FLOOR + 1.06, -0.75, wood));
    parts.push(box(0.8, 0.6, 0.02, 0, FLOOR + 1.3, -1.43, '#ffe7a3'));
    parts.push(paint(new THREE.ConeGeometry(2.6, 1.5, 4).rotateY(Math.PI / 4).translate(0, FLOOR + 2.75, -0.7), roof));
    // Leafy crown around and above the hut.
    [[0, 8.2, 0, 2.6], [1.9, 7.4, 0.8, 1.8], [-1.8, 7.6, -0.6, 1.9], [0.4, 7.1, -2.0, 1.7], [-0.6, 9.4, 0.4, 1.6]].forEach(([x, yy, z, rr], i) =>
      parts.push(paint(new THREE.IcosahedronGeometry(rr, 1).translate(x, yy, z), leaf[i % 3])));
    // The ladder at the front, from the ground to the platform.
    const lz = 2.35;
    parts.push(box(0.08, FLOOR + 0.6, 0.08, -0.35, (FLOOR + 0.6) / 2, lz, dark), box(0.08, FLOOR + 0.6, 0.08, 0.35, (FLOOR + 0.6) / 2, lz, dark));
    for (let k = 0.35; k < FLOOR; k += 0.4) parts.push(box(0.7, 0.06, 0.06, 0, k, lz, wood));
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.position.set(s.x, y, s.z);
    this.group.rotation.y = this.face;
    const c = Math.cos(this.face), sn = Math.sin(this.face);
    // Local (0, 0, lz + 0.8) in front of the ladder, turned with the tree.
    const fwd = (d: number) => ({ x: s.x + sn * d, z: s.z + c * d });
    this.ladder = fwd(lz + 0.8);
    const e = fwd(0.9);
    this.eye = new THREE.Vector3(e.x, y + FLOOR + 1.35, e.z);
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
