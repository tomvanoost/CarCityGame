import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

export const HOT_CHOC_PRICE = 5;
/** Seconds you hold the warm mug (and skate faster). */
export const HOT_CHOC_TIME = 60;

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}

/** A red mug of hot chocolate with a handle and two marshmallows (held in the hand). */
export function mugGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 12).translate(0, 0.05, 0), '#d6453a'),
    paint(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 12).translate(0, 0.096, 0), '#6b3a1f'),
    paint(new THREE.TorusGeometry(0.025, 0.008, 6, 10).rotateY(Math.PI / 2).translate(0, 0.05, 0.05), '#d6453a'),
    paint(new THREE.BoxGeometry(0.018, 0.014, 0.018).translate(-0.012, 0.104, 0.005), '#ffffff'),
    paint(new THREE.BoxGeometry(0.018, 0.014, 0.018).rotateY(0.6).translate(0.014, 0.104, -0.008), '#ffd8e4'),
  ])!;
}

/**
 * A small hot chocolate stand on the bank of the frozen pond: a wooden stall with a striped red-and-white
 * awning, a big steaming mug on top and a snowy roof. Only there on frozen mornings. One merged mesh.
 */
export class HotChocStand {
  readonly group = new THREE.Group();
  /** Where you stand to buy (in front of the counter). */
  readonly front: { x: number; z: number };

  constructor(L: CityLayout) {
    const pd = L.park.pond;
    // On the south bank, facing the pond.
    const a = Math.PI * 0.5, d = pd.r + 6;
    const x = pd.x + Math.cos(a) * d, z = pd.z + Math.sin(a) * d;
    const face = Math.atan2(pd.x - x, pd.z - z);
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, dd: number, bx: number, by: number, bz: number, color: string) =>
      parts.push(paint(new THREE.BoxGeometry(w, h, dd).translate(bx, by, bz), color));
    box(2.4, 1.1, 1.2, 0, 0.55, 0, '#8a5a34'); // stall
    box(2.6, 0.1, 0.5, 0, 1.12, 0.45, '#c9a27a'); // counter
    for (const sx of [-1.15, 1.15]) box(0.1, 1.4, 0.1, sx, 1.85, 0.5, '#6b4428'); // posts
    for (let i = 0; i < 6; i++) box(0.44, 0.08, 1.4, -1.1 + i * 0.44, 2.6, 0.1, i % 2 ? '#ffffff' : '#d6453a'); // awning
    box(2.7, 0.12, 1.5, 0, 2.7, 0.1, '#f4f8fb'); // snow on top
    // A big mug on the roof (with steam it looks warm from far away).
    parts.push(paint(new THREE.CylinderGeometry(0.42, 0.38, 0.8, 16).translate(0, 3.15, 0.1), '#d6453a'));
    parts.push(paint(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16).translate(0, 3.56, 0.1), '#6b3a1f'));
    parts.push(paint(new THREE.TorusGeometry(0.22, 0.07, 6, 12).rotateY(Math.PI / 2).translate(0.48, 3.15, 0.1), '#d6453a'));
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.position.set(x, groundHeight(x, z), z);
    this.group.rotation.y = face;
    this.front = { x: x + Math.sin(face) * 1.6, z: z + Math.cos(face) * 1.6 };
    // The steam puffs over the roof mug come from the game's vapour (see game.ts).
    this.group.visible = false;
  }

  /** Where the steam rises from the big mug on the roof (world space). */
  steamAt(out: THREE.Vector3) { return out.set(0, 3.65, 0.1).applyMatrix4(this.group.matrixWorld); }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
