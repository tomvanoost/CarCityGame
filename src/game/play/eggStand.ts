import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PETTING } from '../city/outskirts';
import { groundHeight } from './collision';

/** Money for bringing a box of fresh farm eggs to the bakery in the lake town. */
export const EGG_DELIVERY_REWARD = 10;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** A little cardboard box with six eggs, to carry in your hand (y up, about 15 cm). */
export function eggBoxGeometry(): THREE.BufferGeometry {
  const parts = [paint(new THREE.BoxGeometry(0.16, 0.05, 0.1).translate(0, 0.025, 0), '#c9a26b')];
  for (let i = 0; i < 6; i++) {
    const x = -0.05 + (i % 3) * 0.05, z = i < 3 ? -0.025 : 0.025;
    parts.push(paint(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.3, 1).translate(x, 0.065, z), i % 2 ? '#f6efe2' : '#e8c8a0'));
  }
  return mergeGeometries(parts)!;
}

/**
 * The farm's egg stand, just outside the petting farm's gate: a little wooden table with egg boxes
 * and a sign with an egg. Take a box to the bakery in the lake town. One merged mesh.
 */
export class EggStand {
  readonly mesh: THREE.Mesh;
  /** Where you stand to take the eggs. */
  readonly front: { x: number; z: number };

  constructor() {
    const x = PETTING.x + PETTING.w / 2 + 2.6, z = PETTING.z + PETTING.gate / 2 + 2.2, y = groundHeight(x, z);
    this.front = { x: x + 1.4, z };
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, px: number, py: number, pz: number, c: string) => parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(px, py, pz), c));
    box(1.4, 0.08, 0.8, 0, 0.8, 0, '#a0703c'); // table top
    for (const [dx, dz] of [[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]]) box(0.08, 0.8, 0.08, dx, 0.4, dz, '#7a4f28');
    box(0.06, 1.0, 0.06, -0.65, 1.3, -0.35, '#7a4f28'); // sign post
    box(0.06, 1.0, 0.06, 0.65, 1.3, -0.35, '#7a4f28');
    box(1.4, 0.35, 0.04, 0, 1.65, -0.35, '#f4ead2'); // sign board
    parts.push(paint(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 1.3, 0.3).translate(0, 1.65, -0.31), '#e8c8a0')); // big egg on the sign
    for (let i = 0; i < 3; i++) parts.push(eggBoxGeometry().scale(1.6, 1.6, 1.6).translate(-0.4 + i * 0.4, 0.84, 0.1));
    const geo = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = Math.PI / 2; // facing the road (east)
    this.mesh.castShadow = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
