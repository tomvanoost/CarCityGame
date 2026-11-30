import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CURB_HEIGHT, type CityLayout } from '../city/layout';
import { groundHeight } from './collision';

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}

/**
 * A snowy patch by the frozen pond where you build a snowman: each press adds a part (the big base,
 * the middle with stick arms and buttons, the head with coal eyes, a carrot nose and a red scarf).
 * It stays until the frost is gone (the snow patch and snowman only show on frozen mornings).
 * One mesh for the patch, three small meshes for the parts.
 */
export class Snowman {
  readonly group = new THREE.Group();
  /** Where you stand to build. */
  readonly spot: { x: number; z: number };
  /** How many parts are built (0..3). */
  stage = 0;
  private parts: THREE.Mesh[] = [];

  constructor(L: CityLayout) {
    const pd = L.park.pond;
    // On the west bank (the hot chocolate stand is on the south bank).
    const a = Math.PI, d = pd.r + 7;
    const x = pd.x + Math.cos(a) * d, z = pd.z + Math.sin(a) * d;
    this.spot = { x: x + 1.6, z };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    // The snow patch: a flat white disc with a soft bumpy edge.
    const patch = new THREE.CircleGeometry(3.2, 24).rotateX(-Math.PI / 2);
    const pp = patch.getAttribute('position');
    for (let i = 1; i < pp.count; i++) { const k = 1 + Math.sin(i * 2.3) * 0.08; pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
    const patchMesh = new THREE.Mesh(paint(patch.translate(0, 0.04, 0), '#f4f8fb'), mat);
    patchMesh.receiveShadow = true;
    const W = '#fbfdff', coal = '#222225', wood = '#6b4428';
    const base = paint(new THREE.SphereGeometry(0.75, 16, 12).scale(1, 0.9, 1).translate(0, 0.65, 0), W);
    const mid = mergeGeometries([
      paint(new THREE.SphereGeometry(0.52, 14, 10).translate(0, 1.62, 0), W),
      ...[1.5, 1.7, 1.9].map((y) => paint(new THREE.SphereGeometry(0.05, 6, 4).translate(0, y, 0.5), coal)),
      paint(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5).rotateZ(1.1).translate(0.8, 1.85, 0), wood),
      paint(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5).rotateZ(-1.1).translate(-0.8, 1.85, 0), wood),
    ])!;
    const head = mergeGeometries([
      paint(new THREE.SphereGeometry(0.36, 14, 10).translate(0, 2.35, 0), W),
      paint(new THREE.SphereGeometry(0.045, 6, 4).translate(-0.12, 2.43, 0.32), coal),
      paint(new THREE.SphereGeometry(0.045, 6, 4).translate(0.12, 2.43, 0.32), coal),
      paint(new THREE.ConeGeometry(0.06, 0.32, 8).rotateX(Math.PI / 2).translate(0, 2.34, 0.48), '#ff7a1a'),
      paint(new THREE.TorusGeometry(0.33, 0.07, 6, 16).rotateX(Math.PI / 2).translate(0, 2.07, 0), '#d6453a'),
      paint(new THREE.BoxGeometry(0.14, 0.4, 0.05).translate(0.2, 1.88, 0.33), '#d6453a'),
    ])!;
    this.group.add(patchMesh);
    for (const g of [base, mid, head]) {
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      m.visible = false;
      this.parts.push(m);
      this.group.add(m);
    }
    // (The park lies at curb height; groundHeight can say 0 right by the pond's edge.)
    this.group.position.set(x, Math.max(groundHeight(x, z), CURB_HEIGHT), z);
    this.group.rotation.y = Math.atan2(this.spot.x - x, this.spot.z - z); // facing where you stand
    this.group.visible = false;
  }

  /** Adds the next part. Returns the new stage (3 = finished). */
  build(): number {
    if (this.stage >= 3) return 3;
    this.parts[this.stage].visible = true;
    this.parts[this.stage].scale.setScalar(0.01);
    this.stage++;
    return this.stage;
  }

  /** Every frame: show it on frozen mornings (the snowman melts away when the frost is gone); parts pop in. */
  update(dt: number, frozen: boolean) {
    if (!frozen && this.stage) { this.stage = 0; for (const p of this.parts) p.visible = false; }
    this.group.visible = frozen;
    for (const p of this.parts) if (p.visible && p.scale.x < 1) p.scale.setScalar(Math.min(1, p.scale.x + dt * 3));
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    (this.parts[0].material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
