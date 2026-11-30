import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

export const FLOWER_PRICE = 8;
/** How long you hold the bouquet if you don't give it away (seconds). */
export const FLOWER_TIME = 180;
const COLORS = ['#e5484d', '#ff8ac0', '#ffd23f', '#9b6bff', '#ff8a2b', '#ffffff'];

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}

/** A bunch of flowers in paper (held in the hand): green stems, colorful round blooms. */
export function bouquetGeometry(): THREE.BufferGeometry {
  const parts = [paint(new THREE.ConeGeometry(0.06, 0.2, 8, 1, true).rotateX(Math.PI).translate(0, 0.08, 0), '#f4ead2')];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, r = i ? 0.035 : 0;
    parts.push(paint(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4).translate(Math.cos(a) * r, 0.2, Math.sin(a) * r), '#3f8f3a'));
    parts.push(paint(new THREE.SphereGeometry(0.028, 8, 6).translate(Math.cos(a) * r, 0.28 + (i ? 0 : 0.02), Math.sin(a) * r), COLORS[i % COLORS.length]));
  }
  return mergeGeometries(parts)!;
}

/**
 * A little flower stall in the park, next to the ice cream stand: a green cart with a striped awning and
 * buckets full of flowers. One merged mesh.
 */
export class FlowerStall {
  readonly group = new THREE.Group();
  /** Where you stand to buy (in front of the cart). */
  readonly front: { x: number; z: number };

  constructor(L: CityLayout) {
    const ic = L.pois.iceCream;
    const x = ic.x + 6, z = ic.z; // east of the ice cream stand, facing the same way (+Z)
    this.front = { x, z: z + 2.2 };
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, bx: number, by: number, bz: number, c: string) => parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(bx, by, bz), c));
    box(2.2, 0.8, 1.0, 0, 0.75, 0, '#3f8f5a'); // cart
    for (const sx of [-1.13, 1.13]) parts.push(paint(new THREE.TorusGeometry(0.3, 0.06, 6, 12).rotateY(Math.PI / 2).translate(sx, 0.3, 0), '#6b4428')); // wheels on the sides
    for (const sx of [-1.0, 1.0]) box(0.07, 1.3, 0.07, sx, 1.8, -0.3, '#6b4428'); // awning posts
    for (let i = 0; i < 5; i++) box(0.46, 0.06, 1.3, -0.92 + i * 0.46, 2.47, 0.1, i % 2 ? '#ffffff' : '#ff8ac0'); // awning
    // Buckets with flowers on the cart.
    for (let b = 0; b < 4; b++) {
      const bx = -0.75 + b * 0.5;
      parts.push(paint(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 10).translate(bx, 1.3, 0.05), '#7a8a99'));
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2 + b, r = 0.08;
        parts.push(paint(new THREE.SphereGeometry(0.07, 7, 5).translate(bx + Math.cos(a) * r, 1.6 + (f % 2) * 0.06, 0.05 + Math.sin(a) * r), COLORS[(b * 2 + f) % COLORS.length]));
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.position.set(x, groundHeight(x, z), z);
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
