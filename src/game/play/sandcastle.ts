import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAKE } from '../city/outskirts';
import { groundHeight } from './collision';
import { SHELL_COLORS, shellGeometry } from './shells';

/** Building steps: 1 a mound of sand, 2 walls and four towers, 3 the flag on top. */
export const SANDCASTLE_STEPS = 3;

const SAND = '#e3c58f', WET = '#cfae74';
const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** The castle after `step` steps (1..3), about 1.2 m across; `border`: a ring of shells around it. */
function castleGeometry(step: number, border: boolean): THREE.BufferGeometry {
  // A patch of sand to build on (always there), a little higher than the grass around it.
  const parts: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(1.7, 1.9, 0.08, 24).translate(0, 0.04, 0), '#e8d3a2')];
  if (step >= 1) parts.push(paint(new THREE.CylinderGeometry(0.75, 0.9, 0.25, 16).translate(0, 0.12, 0), WET)); // the mound
  if (step >= 2) {
    parts.push(paint(new THREE.CylinderGeometry(0.32, 0.36, 0.5, 12).translate(0, 0.5, 0), SAND)); // the keep
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      parts.push(paint(new THREE.CylinderGeometry(0.13, 0.15, 0.45, 10).translate(x, 0.45, z), SAND)); // towers
      parts.push(paint(new THREE.ConeGeometry(0.15, 0.16, 10).translate(x, 0.75, z), WET)); // their tops
    }
    for (const [x, z, w, d] of [[0, -0.5, 0.9, 0.08], [0, 0.5, 0.9, 0.08], [-0.5, 0, 0.08, 0.9], [0.5, 0, 0.08, 0.9]]) parts.push(paint(new THREE.BoxGeometry(w, 0.22, d).translate(x, 0.34, z), SAND)); // walls
    // Battlements on the keep.
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push(paint(new THREE.BoxGeometry(0.08, 0.08, 0.08).translate(Math.cos(a) * 0.3, 0.79, Math.sin(a) * 0.3), SAND)); }
  }
  if (step >= 3) {
    parts.push(paint(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 5).translate(0, 1.0, 0), '#8a6a44')); // flag pole
    const flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.2, 0, 0.26, 1.13, 0, 0, 1.05, 0], 3));
    flag.computeVertexNormals();
    parts.push(paint(flag, '#e5484d'));
    // A shell by the door.
    parts.push(paint(new THREE.SphereGeometry(0.05, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.6, 1).translate(0.2, 0.25, 0.7), '#ffd6e0'));
  }
  if (border) {
    // The shells you collected on the beach, in a ring around the castle.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      parts.push(paint(shellGeometry(1.05).rotateY(-a - Math.PI / 2).translate(Math.cos(a) * 1.3, 0.08, Math.sin(a) * 1.3), SHELL_COLORS[i % SHELL_COLORS.length]));
    }
  }
  return mergeGeometries(parts)!;
}

/**
 * A sandy spot on the lake beach (a little sandpit) where you build a sandcastle in three steps. It stays for the rest of the day
 * (the step is saved in the profile). One small merged mesh, swapped as it grows.
 */
export class Sandcastle {
  readonly mesh: THREE.Mesh;
  /** Where you stand to build. */
  readonly front: { x: number; z: number };
  private step = 0;
  private border = false;

  constructor() {
    // On the sand near the water, east of the beach stand.
    const x = -85, shoreZ = LAKE.z - LAKE.rz * Math.sqrt(1 - ((x - LAKE.x) / LAKE.rx) ** 2), z = shoreZ - 1.6;
    this.front = { x, z: z - 1.4 };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    this.mesh.position.set(x, groundHeight(x, z) - 0.05, z);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.step = -1;
    this.show(0);
  }

  /** Show the castle after `step` steps (0: nothing yet), with the shell border once you found enough shells. */
  show(step: number, border = this.border) {
    if (step === this.step && border === this.border) return;
    this.step = step;
    this.border = border;
    this.mesh.geometry.dispose();
    this.mesh.geometry = castleGeometry(step, border);
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
