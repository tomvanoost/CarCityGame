import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ORCHARD } from '../city/outskirts';
import { groundHeight } from './collision';

/** Apples you pick in one go (once a day); sold at the supermarket with your vegetables. */
export const APPLES_PICKED = 6;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/**
 * A little orchard beside the petting farm: five round apple trees full of red apples, a wooden crate
 * and a sign with an apple. Walk up to it to pick apples (once a day). One merged mesh.
 */
export class Orchard {
  readonly mesh: THREE.Mesh;
  /** Where you stand to pick apples. */
  readonly front: { x: number; z: number };
  /** The trees (for collisions). */
  readonly trees: { x: number; z: number }[] = [];

  constructor() {
    // South of the farm, along the road side.
    const ox = ORCHARD.x, oz = ORCHARD.z;
    const parts: THREE.BufferGeometry[] = [];
    let s = 5;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (const [dx, dz] of ORCHARD.trees) {
      const x = ox + dx, z = oz + dz, y = groundHeight(x, z), h = 1.6 + rnd() * 0.4, r = 1.5 + rnd() * 0.3;
      this.trees.push({ x, z });
      parts.push(paint(new THREE.CylinderGeometry(0.14, 0.2, h, 7).translate(x, y + h / 2, z), '#6b4a2e'));
      parts.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.85, 1).translate(x, y + h + r * 0.6, z), rnd() < 0.5 ? '#4f8f3a' : '#5a9a40'));
      for (let k = 0; k < 14; k++) {
        const a = rnd() * Math.PI * 2, el = (rnd() - 0.3) * 1.1;
        const px = x + Math.cos(a) * Math.cos(el) * r * 0.98, py = y + h + r * 0.6 + Math.sin(el) * r * 0.85, pz = z + Math.sin(a) * Math.cos(el) * r * 0.98;
        parts.push(paint(new THREE.SphereGeometry(0.11, 7, 5).translate(px, py, pz), rnd() < 0.85 ? '#d8312f' : '#e8b020'));
      }
    }
    // The crate (half full of apples) and the sign, at the front.
    const fx = ox + 1, fz = oz + 4, fy = groundHeight(fx, fz);
    parts.push(paint(new THREE.BoxGeometry(0.8, 0.4, 0.55).translate(fx, fy + 0.2, fz), '#b07a45'));
    for (let k = 0; k < 6; k++) parts.push(paint(new THREE.SphereGeometry(0.11, 7, 5).translate(fx - 0.25 + (k % 3) * 0.25, fy + 0.42, fz - 0.1 + Math.floor(k / 3) * 0.2), '#d8312f'));
    parts.push(paint(new THREE.BoxGeometry(0.07, 1.2, 0.07).translate(fx + 0.8, fy + 0.6, fz), '#6b4a2e'));
    parts.push(paint(new THREE.BoxGeometry(0.7, 0.45, 0.05).translate(fx + 0.8, fy + 1.3, fz), '#f4ead2'));
    parts.push(paint(new THREE.SphereGeometry(0.13, 8, 6).translate(fx + 0.8, fy + 1.3, fz + 0.06), '#d8312f'));
    parts.push(paint(new THREE.BoxGeometry(0.03, 0.08, 0.02).translate(fx + 0.8, fy + 1.45, fz + 0.06), '#5a3a22'));
    const geo = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.front = { x: fx, z: fz + 1.4 };
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
