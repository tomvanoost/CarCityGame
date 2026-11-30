import * as THREE from 'three';
import { CURB_HEIGHT, type CityLayout } from '../city/layout';
import { pickSpot } from './treehouse';

/** The snowy hill: radius and height (m), and how far the sled runs on after the slope. */
const R = 9, H = 3.6, RUN = 7;
/** Seconds: carried up, then sliding down. */
const UP = 1.2, DOWN = 4.2;
export const SLED_TIME = UP + DOWN;

/** Hill height at distance d from its middle (smooth, flat on top a little). */
const heightAt = (d: number) => (d >= R ? 0 : H * Math.cos((Math.PI / 2) * (d / R)) ** 2);

/**
 * A snowy sledding hill in the park on frozen mornings: a smooth white mound. At its foot the button puts
 * you on a red sled at the top, and you slide down the far side and on a bit over the snow.
 * One mesh for the hill and one for the sled; only shown on frozen mornings.
 */
export class SledHill {
  readonly group = new THREE.Group();
  /** Where you stand to start (at the foot of the hill), and where you end up after the ride. */
  readonly front: { x: number; z: number };
  readonly end: { x: number; z: number };
  readonly center: { x: number; z: number };
  readonly seat = new THREE.Object3D();
  private dir: { x: number; z: number };
  private y0: number;
  private t = -1;

  constructor(L: CityLayout, avoid: { x: number; z: number; r: number }[]) {
    const s = pickSpot(L, avoid, R + 4);
    this.center = { x: s.x, z: s.z };
    this.y0 = CURB_HEIGHT;
    // Slide towards the middle of the park.
    const r = L.park.rect, mx = (r.x0 + r.x1) / 2 - s.x, mz = (r.z0 + r.z1) / 2 - s.z, ml = Math.hypot(mx, mz) || 1;
    this.dir = { x: mx / ml, z: mz / ml };
    this.front = { x: s.x - this.dir.x * (R + 1.5), z: s.z - this.dir.z * (R + 1.5) };
    this.end = { x: s.x + this.dir.x * (R + RUN + 1), z: s.z + this.dir.z * (R + RUN + 1) };
    // The hill: a smooth lathe from the hill profile, plus a snowy run-out strip.
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) { const d = (i / 16) * (R + 0.4); prof.push(new THREE.Vector2(d, heightAt(d) + 0.03)); }
    prof.reverse();
    const hill = new THREE.LatheGeometry(prof, 36);
    const mat = new THREE.MeshStandardMaterial({ color: '#f6f9fc', roughness: 0.9, metalness: 0 });
    const hillMesh = new THREE.Mesh(hill, mat);
    hillMesh.position.set(s.x, this.y0, s.z);
    hillMesh.receiveShadow = true;
    hillMesh.castShadow = true;
    const runOut = new THREE.Mesh(new THREE.PlaneGeometry(3, RUN + 2).rotateX(-Math.PI / 2), mat);
    runOut.position.set(s.x + this.dir.x * (R + RUN / 2), this.y0 + 0.03, s.z + this.dir.z * (R + RUN / 2));
    runOut.rotation.y = Math.atan2(this.dir.x, this.dir.z);
    runOut.receiveShadow = true;
    // The sled: a red tray with curled front and two runners.
    const sledG = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: '#d6453a', roughness: 0.5 });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 1.2), red);
    tray.position.y = 0.16;
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), red);
    nose.position.set(0, 0.3, 0.6);
    const runner = new THREE.MeshStandardMaterial({ color: '#c8ccd0', metalness: 0.6, roughness: 0.3 });
    for (const x of [-0.26, 0.26]) { const rn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.3), runner); rn.position.set(x, 0.04, 0.05); sledG.add(rn); }
    sledG.add(tray, nose);
    this.seat.add(sledG);
    this.seat.visible = false;
    this.group.add(hillMesh, runOut, this.seat);
    this.group.visible = false;
  }

  /** Height of the hill above the park ground at (x, z) (0 when it isn't there). */
  groundAt(x: number, z: number) { return this.group.visible ? heightAt(Math.hypot(x - this.center.x, z - this.center.z)) : 0; }

  /** Get on at the top: the sled seat (you sit on it) and how long the ride lasts. */
  board(): { seat: THREE.Object3D; duration: number } {
    this.t = 0;
    this.seat.visible = true;
    this.place(0);
    return { seat: this.seat, duration: SLED_TIME };
  }

  leave() { this.t = -1; this.seat.visible = false; }

  /** Puts the sled at distance s along the slide (0 = top), tilted with the slope. */
  private place(s: number) {
    const c = this.center, d = this.dir;
    const h = heightAt(s), h2 = heightAt(s + 0.3);
    this.seat.position.set(c.x + d.x * s, this.y0 + h + 0.03, c.z + d.z * s);
    this.seat.rotation.set(0, 0, 0);
    this.seat.rotation.y = Math.atan2(d.x, d.z);
    this.seat.rotateX(Math.atan2(h - h2, 0.3));
  }

  /** Every frame: shown on frozen mornings; the sled slides while you ride. */
  update(dt: number, frozen: boolean) {
    this.group.visible = frozen || this.t >= 0;
    if (this.t < 0) return;
    this.t += dt;
    if (this.t < UP) { this.place(0); return; }
    // Sliding: picking up speed down the slope, slowing down on the flat snow.
    const k = Math.min(1, (this.t - UP) / DOWN), e = 1 - (1 - k) * (1 - k);
    this.place(e * (R + RUN));
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
