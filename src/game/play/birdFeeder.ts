import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

export const FEEDER_PRICE = 15;

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}

/** A little round bird (body, head, beak, tail), facing +Z, ~0.2 m. */
function birdGeometry(body: string, belly: string) {
  return mergeGeometries([
    paint(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.9, 1.25), body),
    paint(new THREE.SphereGeometry(0.05, 8, 6).translate(0, -0.015, 0.03), belly),
    paint(new THREE.SphereGeometry(0.048, 8, 6).translate(0, 0.06, 0.07), body),
    paint(new THREE.ConeGeometry(0.014, 0.04, 5).rotateX(Math.PI / 2).translate(0, 0.055, 0.125), '#e8a020'),
    paint(new THREE.BoxGeometry(0.06, 0.012, 0.08).rotateX(-0.4).translate(0, 0.02, -0.11), body),
    paint(new THREE.SphereGeometry(0.009, 5, 4).translate(-0.03, 0.075, 0.1), '#111111'),
    paint(new THREE.SphereGeometry(0.009, 5, 4).translate(0.03, 0.075, 0.1), '#111111'),
  ])!;
}

/**
 * A bird feeder next to your vegetable garden (once you bought it): a wooden post with a little roofed
 * tray full of seeds. Three small birds (a blue tit, a robin, a sparrow) come and go: they land on the tray,
 * peck, hop, and now and then flutter off and come back. Two small meshes; only when you're near.
 */
export class BirdFeeder {
  readonly group = new THREE.Group();
  /** Where you stand to buy it / watch it. */
  readonly spot: { x: number; z: number };
  private birds: { mesh: THREE.Mesh; phase: number; away: number }[] = [];
  private t = 0;
  private tray: THREE.Vector3;

  constructor(L: CityLayout) {
    const gd = L.pois.home.garden, c = Math.cos(gd.rot), s = Math.sin(gd.rot);
    // Outside the garden fence, by its back corner (garden space (3.9, -2.2)).
    const lx = 3.9, lz = -2.2;
    const x = gd.x + lx * c + lz * s, z = gd.z - lx * s + lz * c;
    this.spot = { x: gd.x + (lx + 1.4) * c + lz * s, z: gd.z - (lx + 1.4) * s + lz * c };
    const wood = '#8a5a35';
    const feeder = mergeGeometries([
      paint(new THREE.BoxGeometry(0.1, 1.5, 0.1).translate(0, 0.75, 0), wood),
      paint(new THREE.BoxGeometry(0.6, 0.06, 0.6).translate(0, 1.52, 0), wood), // tray
      ...[[-0.28, 0], [0.28, 0], [0, -0.28], [0, 0.28]].map(([ex, ez]) => paint(new THREE.BoxGeometry(ex ? 0.04 : 0.6, 0.08, ez ? 0.04 : 0.6).translate(ex, 1.58, ez), wood)),
      paint(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 12).translate(0, 1.57, 0), '#c9a26a'), // seeds
      ...[[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].map(([px, pz]) => paint(new THREE.BoxGeometry(0.04, 0.4, 0.04).translate(px, 1.75, pz), wood)),
      paint(new THREE.ConeGeometry(0.55, 0.35, 4).rotateY(Math.PI / 4).translate(0, 2.12, 0), '#c0503a'), // roof
    ])!;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const fm = new THREE.Mesh(feeder, mat);
    fm.castShadow = true;
    this.group.add(fm);
    this.tray = new THREE.Vector3(0, 1.6, 0);
    [['#3b6fd1', '#f2d23a'], ['#7a5a3a', '#e8642a'], ['#8a6a4a', '#d9c7a8']].forEach(([b, w], i) => {
      const m = new THREE.Mesh(birdGeometry(b, w), mat);
      m.castShadow = true;
      this.group.add(m);
      this.birds.push({ mesh: m, phase: i * 2.1, away: 0 });
    });
    this.group.position.set(x, groundHeight(x, z), z);
    this.group.rotation.y = gd.rot;
    this.group.visible = false;
  }

  /** Every frame. owned: you bought it; near: you're close enough to see it. */
  update(dt: number, owned: boolean, near: boolean) {
    this.group.visible = owned && near;
    if (!this.group.visible) return;
    this.t += dt;
    this.birds.forEach((b, i) => {
      // Each bird: a while on the tray (hopping and pecking), then off for a few seconds.
      const cycle = 9 + i * 1.7, k = ((this.t + b.phase) % cycle) / cycle;
      const onTray = k < 0.72;
      const a = i * 2.09 + Math.floor((this.t + b.phase) / cycle) * 1.3; // a new place on the tray each visit
      const px = Math.cos(a) * 0.17, pz = Math.sin(a) * 0.17;
      if (onTray) {
        const peck = Math.max(0, Math.sin(this.t * 9 + i * 3)) * 0.35;
        const hop = Math.abs(Math.sin(this.t * 3 + i)) < 0.15 ? 0.03 : 0;
        b.mesh.position.set(px, this.tray.y + hop, pz);
        b.mesh.rotation.set(peck, Math.atan2(-px, -pz) + Math.sin(this.t * 1.3 + i) * 0.6, 0);
      } else {
        // Fluttering away and back in a little arc.
        const f = (k - 0.72) / 0.28, arc = Math.sin(f * Math.PI);
        b.mesh.position.set(px + Math.cos(a + 1) * 2.2 * arc, this.tray.y + arc * 1.4 + Math.sin(this.t * 30) * 0.02, pz + Math.sin(a + 1) * 2.2 * arc);
        b.mesh.rotation.set(-0.3, a + 1 + (f < 0.5 ? 0 : Math.PI), 0);
      }
    });
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    ((this.group.children[0] as THREE.Mesh).material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
