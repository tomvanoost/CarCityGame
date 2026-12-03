import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLOAT_STAND } from '../city/outskirts';
import { groundHeight } from './collision';

/** How long you lie on the towel before getting up by yourself (seconds). */
export const LIE_TIME = 12;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/**
 * A striped beach towel with a big parasol on the sand near the float stand. Press "Liggen" by the towel and
 * you lie down on it for a moment, looking up at the parasol, the sky and the clouds. One merged mesh.
 */
export class Towel {
  readonly mesh: THREE.Mesh;
  /** Where you stand to lie down (at the foot of the towel). */
  readonly front: { x: number; z: number };
  /** Your eyes while lying (head end of the towel), and the way the towel points (head → feet). */
  readonly eye: THREE.Vector3;
  readonly dir = { x: 0, z: 1 };
  readonly center: { x: number; z: number };

  constructor() {
    const x = FLOAT_STAND.x + 7, z = FLOAT_STAND.z + 5, y = groundHeight(x, z);
    this.center = { x, z };
    // The towel lies along z (head at -z), the parasol stands beside the head end.
    const stripes = ['#ff6b6b', '#ffffff', '#ffd43b', '#ffffff', '#4dabf7', '#ffffff', '#ff6b6b'];
    const parts: THREE.BufferGeometry[] = stripes.map((c, i) => paint(new THREE.BoxGeometry(0.9, 0.025, 1.9 / stripes.length).translate(0, 0.015, -0.95 + (i + 0.5) * (1.9 / stripes.length)), c));
    parts.push(paint(new THREE.BoxGeometry(0.5, 0.08, 0.28).translate(0, 0.05, -0.75), '#ffffff')); // a little pillow
    // The parasol: a pole, eight orange / white panels, a small knob on top.
    const px = 0.75, pz = -0.5;
    parts.push(paint(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6).rotateZ(-0.12).translate(px - 0.12, 1.15, pz), '#e9e4d8'));
    for (let i = 0; i < 8; i++) parts.push(paint(new THREE.ConeGeometry(1.4, 0.45, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4).translate(px - 0.26, 2.3, pz), i % 2 ? '#ffffff' : '#ff922b'));
    parts.push(paint(new THREE.SphereGeometry(0.06, 6, 4).translate(px - 0.26, 2.55, pz), '#ff922b'));
    // A bucket and spade next to the towel.
    parts.push(paint(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 10).translate(-0.7, 0.1, 0.5), '#20c997'));
    parts.push(paint(new THREE.BoxGeometry(0.05, 0.02, 0.4).rotateZ(0.2).translate(-0.6, 0.05, 0.9), '#fab005'));
    const geo = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    this.mesh.position.set(x, y, z);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.front = { x, z: z + 1.5 };
    this.eye = new THREE.Vector3(x, y + 0.3, z - 0.75);
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
