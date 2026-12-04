import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAKE } from '../city/outskirts';
import { groundHeight } from './collision';

/** Overs in a row for the 🏐 sticker. */
export const VOLLEY_STICKER = 5;
const R = 0.32, NET_H = 1.7, G = 5.5;
/** The court: on the beach west of the jetty; the net runs along z at x = NX. */
const NX = -195;
const SZ = LAKE.z - LAKE.rz * Math.sqrt(1 - ((NX - LAKE.x) / LAKE.rx) ** 2); // the shore there
const Z0 = SZ - 13, Z1 = SZ - 4, HALF = 7; // court from Z0 to Z1, HALF m to each side of the net

/**
 * Beach volleyball: a net on the sand and a big soft beach ball. Walk into the ball to bump it high over the
 * net (it floats down slowly); every time it goes over, a "pok" and a counter; it resets when the ball comes
 * to rest. One merged mesh for the net and posts, one for the ball.
 */
export class Volley {
  readonly group = new THREE.Group();
  private ball: THREE.Mesh;
  /** The net and its posts (never move: merged with other beach things by the game). */
  readonly net: THREE.Mesh;
  private p = new THREE.Vector3(NX + 3, 0, (Z0 + Z1) / 2);
  private v = new THREE.Vector3();
  private still = 0;
  private cool = 0;
  /** Overs in a row. */
  streak = 0;

  constructor() {
    // Net: two posts, a white top band and a mesh of thin dark strings.
    const parts: THREE.BufferGeometry[] = [];
    const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const g = new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z); g.deleteAttribute('uv'); parts.push(g); };
    const len = Z1 - Z0, cz = (Z0 + Z1) / 2;
    for (const z of [Z0, Z1]) box(0, (NET_H + 0.2) / 2, z - cz, 0.08, NET_H + 0.2, 0.08);
    box(0, NET_H - 0.04, 0, 0.03, 0.08, len);
    for (let i = 1; i < 18; i++) box(0, NET_H - 0.45, -len / 2 + (i / 18) * len, 0.012, 0.75, 0.012);
    for (let j = 0; j < 5; j++) box(0, NET_H - 0.1 - j * 0.18, 0, 0.012, 0.012, len);
    const net = this.net = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ color: '#2d3436', roughness: 0.8 }));
    parts.forEach((g) => g.dispose());
    net.position.set(NX, groundHeight(NX, cz), cz);
    net.castShadow = true;
    // The ball: white with blue and yellow panels.
    const geo = new THREE.SphereGeometry(R, 20, 14).toNonIndexed();
    const pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3);
    const cols = ['#ffffff', '#2f8bff', '#ffd23c'].map((c) => new THREE.Color(c));
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz2 = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const c = cols[Math.floor(((Math.atan2(cz2, cx) / Math.PI + 1) / 2) * 6) % 3];
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.ball = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    this.ball.castShadow = true;
    this.p.y = groundHeight(this.p.x, this.p.z) + R;
    this.ball.position.copy(this.p);
    this.group.add(net, this.ball);
  }

  /** Where you'd stand to play (next to the ball's start), for tests and the map. */
  get spot() { return { x: NX + 3, z: (Z0 + Z1) / 2 }; }
  get ballPos() { return this.p; }

  /** Every frame: you on foot (or null). Returns 'over' when the ball just went over the net, 'bump' when you hit it. */
  update(dt: number, player: { x: number; z: number } | null): 'bump' | 'over' | null {
    let out: 'bump' | 'over' | null = null;
    this.cool = Math.max(0, this.cool - dt);
    const ground = groundHeight(this.p.x, this.p.z) + R;
    if (player && this.cool <= 0 && this.p.y < ground + 2.0 && Math.hypot(this.p.x - player.x, this.p.z - player.z) < R + 0.55) {
      // Bump: high up and over to the other side of the net (a little towards the middle of the court).
      const side = Math.sign(NX - player.x) || 1;
      this.v.set(side * (2.6 + Math.random() * 0.8), 6.2, ((Z0 + Z1) / 2 - this.p.z) * 0.25 + (Math.random() - 0.5));
      this.cool = 0.5;
      this.still = 0;
      out = 'bump';
    }
    const px = this.p.x;
    this.v.y -= G * dt;
    this.p.addScaledVector(this.v, dt);
    // Over the net? (crossing the net's line above it)
    if ((px - NX) * (this.p.x - NX) < 0) {
      const top = groundHeight(NX, this.p.z) + NET_H;
      if (this.p.y > top + R * 0.5 && this.p.z > Z0 && this.p.z < Z1) { this.streak++; out = 'over'; }
      else { this.v.x *= -0.4; this.p.x = px; } // into the net: it drops back
    }
    // Court edges: a soft bounce back in.
    if (this.p.x < NX - HALF) { this.p.x = NX - HALF; this.v.x = Math.abs(this.v.x) * 0.5; }
    if (this.p.x > NX + HALF) { this.p.x = NX + HALF; this.v.x = -Math.abs(this.v.x) * 0.5; }
    if (this.p.z < Z0 - 2) { this.p.z = Z0 - 2; this.v.z = Math.abs(this.v.z) * 0.5; }
    if (this.p.z > Z1 + 1) { this.p.z = Z1 + 1; this.v.z = -Math.abs(this.v.z) * 0.5; }
    // Bouncing on the sand, rolling to a stop.
    const g2 = groundHeight(this.p.x, this.p.z) + R;
    if (this.p.y < g2) {
      this.p.y = g2;
      if (this.v.y < -1.2) this.v.y = -this.v.y * 0.45; else this.v.y = 0;
      this.v.x *= 0.8; this.v.z *= 0.8;
    }
    if (this.v.lengthSq() < 0.05 && this.p.y <= g2 + 0.01) {
      this.v.set(0, 0, 0);
      this.still += dt;
      if (this.still > 1.5) this.streak = 0; // it came to rest: start counting again
    } else this.still = 0;
    this.ball.position.copy(this.p);
    this.ball.rotation.x += this.v.z * dt / R;
    this.ball.rotation.z -= this.v.x * dt / R;
    return out;
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
