import * as THREE from 'three';
import { JETTY, LAKE } from '../city/outskirts';
import { groundHeight } from './collision';

/** Shells lying on the lake beach each day, and how many make the sandcastle's shell border. */
export const SHELL_COUNT = 6;
export const SHELLS_FOR_BORDER = 5;

export const SHELL_COLORS = ['#ff9fb6', '#ffc27a', '#fff1d6', '#ff9d7a', '#e9a6ff', '#ffd36b'];

/** A small scallop shell: a flattened half dome with ribs, about 25 cm across (lying flat, hinge at -z). */
export function shellGeometry(scale = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.13 * scale, 12, 4, Math.PI, Math.PI, 0, Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(x, -z);
    // Ribs: a little ripple around the fan, the dome flattened.
    pos.setY(i, pos.getY(i) * (0.35 + 0.06 * Math.cos(a * 9)));
  }
  g.translate(0, 0, 0.04 * scale);
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  return g;
}

/** A small seeded random generator (the same shells all day). */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

/**
 * A few shells on the sand along the lake beach (new places each day). Walk over one to pick it up.
 * Two InstancedMeshes (the shells and their sand patches: two draw calls); a picked shell is scaled to zero.
 */
export class Shells {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;
  /** A little patch of sand under each shell (it stays when the shell is picked up). */
  private sand: THREE.InstancedMesh;
  readonly spots: { x: number; z: number }[] = [];
  private got = new Set<number>();

  constructor(day: string, avoid: { x: number; z: number }) {
    const r = rng('shells' + day);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(shellGeometry(1.35), new THREE.MeshStandardMaterial({ roughness: 0.55 }), SHELL_COUNT);
    // An uneven little disc of sand (a wobbly edge so it doesn't look like a coin).
    const disc = new THREE.CircleGeometry(0.6, 20).rotateX(-Math.PI / 2);
    const dp = disc.getAttribute('position');
    for (let i = 1; i < dp.count; i++) { const a = Math.atan2(dp.getZ(i), dp.getX(i)), k = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.cos(a * 5); dp.setX(i, dp.getX(i) * k * 1.15); dp.setZ(i, dp.getZ(i) * k * 0.9); }
    disc.deleteAttribute('uv');
    this.sand = new THREE.InstancedMesh(disc, new THREE.MeshStandardMaterial({ color: '#e8d3a2', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), SHELL_COUNT);
    this.sand.receiveShadow = true;
    for (let i = 0; i < SHELL_COUNT; i++) {
      let x = 0;
      // Spread them along the swimming beach (in six stretches), away from the jetty and the sandcastle.
      for (let k = 0; k < 8; k++) {
        x = -215 + (i + 0.15 + r() * 0.7) * (185 / SHELL_COUNT);
        if (Math.abs(x - JETTY.x) > 5 && Math.abs(x - avoid.x) > 4) break;
      }
      const shoreZ = LAKE.z - LAKE.rz * Math.sqrt(1 - ((x - LAKE.x) / LAKE.rx) ** 2);
      const z = shoreZ - 0.5 - r() * 1.0; // on the wet sand by the water's edge
      this.spots.push({ x, z });
      q.setFromAxisAngle(up, r() * Math.PI * 2);
      const y = groundHeight(x, z);
      m.compose(new THREE.Vector3(x, y + 0.02, z), q, s);
      this.mesh.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + 0.012, z), q, s);
      this.sand.setMatrixAt(i, m);
      this.mesh.setColorAt(i, new THREE.Color(SHELL_COLORS[i % SHELL_COLORS.length]));
    }
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.computeBoundingSphere();
    this.sand.computeBoundingSphere();
    this.group.add(this.sand, this.mesh);
  }

  /** Hide the shells already picked up today. */
  setGot(list: number[]) { for (const i of list) this.hide(i); }

  private hide(i: number) {
    if (this.got.has(i) || i < 0 || i >= SHELL_COUNT) return;
    this.got.add(i);
    this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** The shell you are standing on (picked up and hidden), or -1. */
  pick(x: number, z: number): number {
    for (let i = 0; i < SHELL_COUNT; i++) {
      if (this.got.has(i)) continue;
      const p = this.spots[i];
      if (Math.abs(p.x - x) < 0.8 && Math.abs(p.z - z) < 0.8 && Math.hypot(p.x - x, p.z - z) < 0.8) { this.hide(i); return i; }
    }
    return -1;
  }

  dispose() {
    for (const m of [this.mesh, this.sand]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
    this.group.removeFromParent();
  }
}
