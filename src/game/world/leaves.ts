import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { TREES } from '../city/models';
import { groundHeight } from '../play/collision';

const COUNT = 40;
/** Leaf colors: autumn yellows, oranges and reds, and a few pink blossom petals. */
const COLORS = ['#f2b233', '#e8892b', '#d4542a', '#c9a227', '#f7a8c4', '#ffc9dd'];

/** A small leaf: a pointed oval (two triangles fanned from the stem), lying in the XZ plane. */
function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.09);
  s.quadraticCurveTo(0.075, 0, 0, 0.11);
  s.quadraticCurveTo(-0.075, 0, 0, -0.09);
  return new THREE.ShapeGeometry(s, 3).rotateX(-Math.PI / 2);
}

interface Leaf { x: number; y: number; z: number; vy: number; phase: number; spin: number; ground: number; rest: number; alive: boolean }

/**
 * Now and then a leaf (or a pink blossom petal) comes loose from a tree near you and drifts down,
 * swaying and turning, then lies on the ground for a moment. Only the trees within ~30 m of you, ~40
 * leaves at most: one instanced mesh, a few matrix updates per frame.
 */
export class Leaves {
  readonly mesh: THREE.InstancedMesh;
  private trees: { x: number; z: number; top: number }[];
  /** The trees sorted into 30 m cells (key "cx,cz"), to find the ones near you quickly. */
  private grid = new Map<string, { x: number; z: number; top: number }[]>();
  private leaves: Leaf[] = [];
  private spawnT = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1.8, 1.8, 1.8); // a bit bigger than real leaves, so they can be seen
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(layout: CityLayout) {
    const isTree = new Set<string>(TREES);
    this.trees = layout.nature.filter((p) => isTree.has(p.model)).map((p) => ({ x: p.x, z: p.z, top: 3 + 2.2 * (p.scale ?? 1) }));
    for (const t of this.trees) {
      const k = `${Math.floor(t.x / 30)},${Math.floor(t.z / 30)}`;
      const list = this.grid.get(k) ?? [];
      list.push(t);
      this.grid.set(k, list);
    }
    this.mesh = new THREE.InstancedMesh(leafGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), COUNT);
    const c = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      this.mesh.setColorAt(i, c.set(COLORS[i % COLORS.length]));
      this.mesh.setMatrixAt(i, this.zero);
      this.leaves.push({ x: 0, y: 0, z: 0, vy: 0, phase: 0, spin: 0, ground: 0, rest: 0, alive: false });
    }
    this.mesh.frustumCulled = false;
    this.mesh.count = COUNT;
  }

  /** A random tree within ~30 m of (x, z) to drop a leaf from, or null when there's none. */
  private treeNear(x: number, z: number) {
    const cx = Math.floor(x / 30), cz = Math.floor(z / 30), near: { x: number; z: number; top: number }[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const t of this.grid.get(`${cx + i},${cz + j}`) ?? []) if (Math.abs(t.x - x) < 30 && Math.abs(t.z - z) < 30) near.push(t);
    }
    return near.length ? near[Math.floor(Math.random() * near.length)] : null;
  }

  update(dt: number, focus: { x: number; z: number }) {
    if (!this.trees.length) return;
    // A new leaf every ~0.4 s, from a tree near you (often none: then nothing falls).
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.25 + Math.random() * 0.35;
      const free = this.leaves.find((l) => !l.alive);
      const t = free && this.treeNear(focus.x, focus.z);
      if (free && t) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 2.2;
        free.x = t.x + Math.cos(a) * r; free.z = t.z + Math.sin(a) * r;
        free.ground = groundHeight(free.x, free.z) + 0.02;
        free.y = free.ground + t.top + Math.random();
        free.vy = 0.55 + Math.random() * 0.35;
        free.phase = Math.random() * 6.28; free.spin = (Math.random() - 0.5) * 3;
        free.rest = 0; free.alive = true;
      }
    }
    this.leaves.forEach((l, i) => {
      if (!l.alive) return;
      if (l.y > l.ground) {
        // Drifting down: sways from side to side and tumbles slowly.
        l.phase += dt;
        l.y = Math.max(l.ground, l.y - l.vy * dt);
        l.x += Math.cos(l.phase * 1.7) * 0.9 * dt + 0.25 * dt;
        l.z += Math.sin(l.phase * 1.3) * 0.6 * dt;
        this.e.set(Math.sin(l.phase * 2.1) * 0.9, l.phase * l.spin, Math.cos(l.phase * 1.9) * 0.8);
      } else {
        // On the ground for a few seconds, then gone (and ready to fall again).
        l.rest += dt;
        this.e.set(0, l.phase * l.spin, 0);
        if (l.rest > 4) { l.alive = false; this.mesh.setMatrixAt(i, this.zero); return; }
      }
      this.q.setFromEuler(this.e);
      this.p.set(l.x, l.y, l.z);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
