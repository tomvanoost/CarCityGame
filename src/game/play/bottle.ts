import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { JETTY, LAKE } from '../city/outskirts';
import { groundHeight } from './collision';

/** How many different notes can be in the bottle (i18n keys bottleNote0..). */
export const BOTTLE_NOTES = 5;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** A little glass bottle lying on its side (along x), with a cork and a rolled-up note inside. */
function bottleGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 12).rotateZ(Math.PI / 2), '#7fc8a9'), // body
    paint(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).translate(0.13, 0, 0), '#7fc8a9'), // shoulder
    paint(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8).rotateZ(Math.PI / 2).translate(0.235, 0, 0), '#7fc8a9'), // neck
    paint(new THREE.CylinderGeometry(0.033, 0.03, 0.05, 8).rotateZ(Math.PI / 2).translate(0.29, 0, 0), '#a8794c'), // cork
    paint(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8).rotateZ(Math.PI / 2).translate(-0.01, -0.025, 0), '#f6edd6'), // the note
  ])!;
}

/** A day number from a date string (the same bottle place and note all day). */
function dayHash(day: string) {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Message in a bottle: once a day a bottle lies at the water's edge somewhere on the swimming beach, gently
 * rocking in the waves. One small merged mesh (one draw call); hidden once you opened it.
 */
export class Bottle {
  readonly mesh: THREE.Mesh;
  readonly spot: { x: number; z: number };
  /** Which note is in today's bottle. */
  readonly note: number;
  private t = 0;
  private baseY: number;
  private yaw: number;

  constructor(day: string, avoid: { x: number; z: number }[]) {
    const h = dayHash('bottle' + day);
    let x = -205 + (h % 1000) / 1000 * 165;
    // Not on the jetty or right at the sandcastle / a shell.
    for (let k = 0; k < 6 && (Math.abs(x - JETTY.x) < 6 || avoid.some((a) => Math.abs(a.x - x) < 3)); k++) x += 7;
    const shoreZ = LAKE.z - LAKE.rz * Math.sqrt(1 - ((x - LAKE.x) / LAKE.rx) ** 2);
    this.spot = { x, z: shoreZ - 0.4 };
    this.note = (h >>> 10) % BOTTLE_NOTES;
    this.yaw = ((h >>> 4) % 628) / 100;
    this.baseY = groundHeight(this.spot.x, this.spot.z) + 0.07;
    this.mesh = new THREE.Mesh(bottleGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.05 }));
    this.mesh.position.set(this.spot.x, this.baseY, this.spot.z);
    this.mesh.rotation.y = this.yaw;
    this.mesh.castShadow = true;
  }

  /** Opened (or not today): hidden. */
  set opened(v: boolean) { this.mesh.visible = !v; }

  /** A gentle rocking in the waves. */
  update(dt: number) {
    if (!this.mesh.visible) return;
    this.t += dt;
    this.mesh.rotation.x = Math.sin(this.t * 1.3) * 0.18;
    this.mesh.position.y = this.baseY + Math.sin(this.t * 0.8) * 0.01;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
