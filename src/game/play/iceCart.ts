import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAKE } from '../city/outskirts';
import { groundHeight } from './collision';

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** The ice cream cart rides along the beach in the afternoon (clock hours). */
const OPEN = 13, CLOSE = 18.5;
/** Its path: along the swimming beach, 8 m up from the water (east of the jetty, past the towel and stands). */
const X0 = -150, X1 = -45;
const pathZ = (x: number) => LAKE.z - LAKE.rz * Math.sqrt(1 - ((x - LAKE.x) / LAKE.rx) ** 2) - 8;

/** A little push cart: a white-and-pink box on two wheels, a striped canopy and a big cone on top (along x). */
function cartGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paint(new THREE.BoxGeometry(1.3, 0.75, 0.75).translate(0, 0.75, 0), '#fff6f0'),
    paint(new THREE.BoxGeometry(1.32, 0.18, 0.77).translate(0, 0.5, 0), '#ff8fab'), // pink band
    paint(new THREE.BoxGeometry(1.34, 0.05, 0.79).translate(0, 1.14, 0), '#ff8fab'), // top rim
    paint(new THREE.BoxGeometry(0.05, 0.05, 0.6).translate(-0.85, 0.95, 0), '#9aa0a6'), // handle
    paint(new THREE.BoxGeometry(0.3, 0.05, 0.05).translate(-0.72, 0.95, 0.28), '#9aa0a6'),
    paint(new THREE.BoxGeometry(0.3, 0.05, 0.05).translate(-0.72, 0.95, -0.28), '#9aa0a6'),
  ];
  for (const z of [-0.42, 0.42]) parts.push(paint(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 14).rotateX(Math.PI / 2).translate(0.25, 0.28, z), '#3b3f45'));
  // Canopy on two poles: red / white stripes.
  for (const x of [-0.55, 0.55]) parts.push(paint(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5).translate(x, 1.6, 0), '#d0d4d8'));
  for (let i = 0; i < 6; i++) parts.push(paint(new THREE.BoxGeometry(0.26, 0.04, 1.0).translate(-0.65 + (i + 0.5) * 0.217, 2.07, 0), i % 2 ? '#ffffff' : '#ff4d6d'));
  // A big cone with a pink scoop on the canopy.
  parts.push(paint(new THREE.ConeGeometry(0.16, 0.42, 10).rotateX(Math.PI).translate(0, 2.32, 0), '#e0a96d'));
  parts.push(paint(new THREE.SphereGeometry(0.18, 10, 8).translate(0, 2.58, 0), '#ffb3c6'));
  const geo = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return geo;
}

/**
 * The beach ice cream cart: in the afternoon it rides slowly up and down the swimming beach, stopping now and
 * then with a soft bell; it waits while you're near, so you can walk up and buy a cone. One merged mesh.
 */
export class IceCart {
  readonly mesh: THREE.Mesh;
  /** Where you stand to buy (at its side). */
  readonly hatch = { x: 0, z: 0 };
  private x = X0 + 30;
  private dir = 1;
  private stop = 0;
  private nextStop = 12;
  /** Called to ring the bell (volume 0..1 by distance). */
  onBell?: (vol: number) => void;

  constructor() {
    this.mesh = new THREE.Mesh(cartGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    this.place();
  }

  /** Out on the beach now? */
  get open() { return this.mesh.visible; }

  private place() {
    const z = pathZ(this.x), ahead = pathZ(this.x + this.dir * 0.5);
    this.mesh.position.set(this.x, groundHeight(this.x, z), z);
    this.mesh.rotation.y = -Math.atan2(ahead - z, this.dir * 0.5); // (the cone end first, the handle behind)
    // (Its side facing up the beach, away from the water: where you stand to buy.)
    this.hatch.x = this.x; this.hatch.z = z - 1.1;
  }

  /** Every frame: the clock (minutes), rain (0..1), the camera and you on foot (or null). */
  update(dt: number, clock: number, rain: number, cam: THREE.Vector3, walker: { x: number; z: number } | null) {
    const h = ((clock / 60) % 24 + 24) % 24;
    const z = pathZ(this.x);
    this.mesh.visible = h >= OPEN && h < CLOSE && rain < 0.2 && Math.hypot(cam.x - this.x, cam.z - z) < 260;
    if (!this.mesh.visible) return;
    const near = walker && Math.hypot(walker.x - this.x, walker.z - z) < 5;
    if (this.stop > 0) this.stop -= dt;
    else if (!near) {
      this.x += this.dir * 1.1 * dt;
      if (this.x > X1 || this.x < X0) { this.dir = -this.dir; this.x = Math.min(X1, Math.max(X0, this.x)); }
      this.nextStop -= dt;
      if (this.nextStop <= 0) {
        this.nextStop = 15 + Math.random() * 10;
        this.stop = 8;
        const vol = 1 - Math.min(1, Math.hypot(cam.x - this.x, cam.z - z) / 70);
        if (vol > 0.05) this.onBell?.(vol);
      }
    }
    this.place();
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
