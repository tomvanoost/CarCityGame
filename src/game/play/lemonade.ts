import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PETTING } from '../city/outskirts';
import { groundHeight } from './collision';

export const LEMONADE_PRICE = 2;
/** Seconds you hold the cold glass. */
export const LEMONADE_TIME = 45;

/** Open on warm, dry days: from 10:00 to 18:00 when it doesn't rain and nothing is frozen. */
export function lemonadeOpen(clock: number, rain: number, frozen: boolean): boolean {
  const h = ((clock / 60) % 24 + 24) % 24;
  return h >= 10 && h < 18 && rain < 0.1 && !frozen;
}

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** A tall glass of lemonade with ice cubes, a lemon slice and a striped straw (held in the hand, ~13 cm). */
export function lemonadeGlassGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.038, 0.032, 0.12, 12).translate(0, 0.06, 0), '#f7e26b'), // glass full of lemonade
    paint(new THREE.CylinderGeometry(0.039, 0.039, 0.012, 12).translate(0, 0.122, 0), '#fff6c2'), // the top, with a little foam
    paint(new THREE.BoxGeometry(0.022, 0.022, 0.022).rotateY(0.5).translate(-0.012, 0.13, 0.008), '#e8f6ff'), // ice cubes
    paint(new THREE.BoxGeometry(0.02, 0.02, 0.02).rotateY(1.1).rotateX(0.3).translate(0.014, 0.128, -0.01), '#dff2ff'),
    paint(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 12).rotateX(Math.PI / 2).translate(0.03, 0.12, 0.0), '#f2c230'), // lemon slice on the rim
    paint(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6).rotateZ(0.25).translate(-0.01, 0.15, 0), '#e5484d'), // straw
  ])!;
}

/**
 * A lemonade stand by the petting farm's gate (opposite the egg stand): a yellow-and-white table with a
 * striped sign, a big jug and a row of glasses. Open on warm dry days; the jug and glasses are there
 * then (a second, tiny mesh), and the sign says it's closed otherwise. 2 merged meshes.
 */
export class LemonadeStand {
  readonly group = new THREE.Group();
  /** Where you stand to buy. */
  readonly front: { x: number; z: number };
  private drinks: THREE.Mesh;

  constructor() {
    const x = PETTING.x + PETTING.w / 2 + 2.6, z = PETTING.z - PETTING.gate / 2 - 2.4, y = groundHeight(x, z);
    this.front = { x: x + 1.4, z };
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, px: number, py: number, pz: number, c: string) => parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(px, py, pz), c));
    box(1.4, 0.75, 0.7, 0, 0.375, 0, '#fff3c4'); // the stand (a box table)
    for (let i = 0; i < 4; i++) box(0.35, 0.74, 0.02, -0.525 + i * 0.35, 0.375, 0.36, i % 2 ? '#ffffff' : '#f2c230'); // striped front
    box(1.5, 0.06, 0.8, 0, 0.78, 0, '#e0b84a'); // counter top
    for (const sx of [-0.68, 0.68]) box(0.06, 1.1, 0.06, sx, 1.35, -0.3, '#c99a3a'); // sign posts
    box(1.5, 0.42, 0.04, 0, 1.75, -0.3, '#f2c230'); // sign board
    // A big lemon on the sign.
    parts.push(paint(new THREE.SphereGeometry(0.15, 12, 8).scale(1.35, 1, 0.35).translate(0, 1.75, -0.26), '#ffe14d'));
    parts.push(paint(new THREE.SphereGeometry(0.03, 6, 4).translate(0.2, 1.75, -0.24), '#d9b82e'));
    parts.push(paint(new THREE.SphereGeometry(0.06, 8, 4).scale(1.6, 0.6, 0.4).translate(-0.1, 1.9, -0.25), '#5aa83c')); // leaf
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const stand = new THREE.Mesh(mergeGeometries(parts)!, mat);
    parts.forEach((g) => g.dispose());
    stand.castShadow = true;
    // The jug and the glasses (only when open).
    const dp: THREE.BufferGeometry[] = [
      paint(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 14).translate(-0.45, 0.96, 0), '#f7e26b'), // jug
      paint(new THREE.TorusGeometry(0.07, 0.015, 5, 10, Math.PI).rotateZ(-Math.PI / 2).translate(-0.33, 0.97, 0), '#f4f8fb'), // handle
    ];
    for (let i = 0; i < 4; i++) dp.push(lemonadeGlassGeometry().scale(1.4, 1.4, 1.4).translate(-0.1 + i * 0.18, 0.81, 0.12));
    this.drinks = new THREE.Mesh(mergeGeometries(dp)!, mat);
    dp.forEach((g) => g.dispose());
    this.group.add(stand, this.drinks);
    this.group.position.set(x, y, z);
    this.group.rotation.y = Math.PI / 2; // facing the road (east)
  }

  /** Open or closed: the jug and glasses are only on the counter when open. */
  set open(v: boolean) { this.drinks.visible = v; }
  get open() { return this.drinks.visible; }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    ((this.group.children[0] as THREE.Mesh).material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
