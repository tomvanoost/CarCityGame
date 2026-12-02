import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundHeight, type CollisionWorld } from './collision';

/** The ball's radius (m): big and soft, easy to see and to kick. */
const R = 0.35;
/** Kicks for the ⚽ sticker. */
export const BALL_STICKER_KICKS = 10;

/**
 * A big soft ball on the park lawn: walk into it and it rolls away (a little faster when you run),
 * slows down on the grass, bounces off trees, the fountain and the park's edge, and rolls back into the
 * park if it ever leaves. People aren't in its way (it's not checked against them, nobody is hit).
 * One small mesh (white with colored patches, in the vertex colors).
 */
export class Ball {
  readonly mesh: THREE.Mesh;
  /** The little goal (posts, crossbar and a net of thin white bars): one merged mesh. */
  readonly goalMesh: THREE.Mesh;
  private goal: { x: number; z: number };
  private vx = 0;
  private vz = 0;
  private x: number;
  private z: number;
  private home: { x: number; z: number };
  private rect: { x0: number; z0: number; x1: number; z1: number };
  private tmp = { x: 0, z: 0 };
  private q = new THREE.Quaternion();
  private axis = new THREE.Vector3();
  private cool = 0;

  constructor(layout: CityLayout) {
    this.rect = layout.park.rect;
    this.goal = layout.park.goal;
    // The ball lies on the lawn 12 m in front of the goal.
    this.home = { x: this.goal.x, z: this.goal.z - 12 };
    this.x = this.home.x; this.z = this.home.z;
    // A beach-ball look: colored segments around the poles with white caps.
    const geo = new THREE.SphereGeometry(R, 24, 16).toNonIndexed();
    const pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3);
    const cols = ['#e5484d', '#ffd23c', '#2f8bff', '#20b76b', '#ff8a2b', '#ffffff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < pos.count; i += 3) {
      // One color per triangle, by the triangle's center.
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const c = Math.abs(cy) > R * 0.85 ? cols[5] : cols[Math.floor(((Math.atan2(cz, cx) / Math.PI + 1) / 2) * 5) % 5];
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    this.mesh.castShadow = true;
    this.place();
    this.goalMesh = Ball.goalModel(this.goal);
  }

  /** Posts, crossbar and a white net of thin bars; opening towards -z, the net reaching back to +z. */
  private static goalModel(g: { x: number; z: number }): THREE.Mesh {
    const W = 3.0, H = 1.6, D = 1.2, parts: THREE.BufferGeometry[] = [];
    const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => parts.push(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
    // Posts and crossbar (thick), back frame (thin).
    for (const sx of [-1, 1]) { bar(sx * W / 2, H / 2, 0, 0.1, H, 0.1); bar(sx * W / 2, H * 0.35, D, 0.05, H * 0.7, 0.05); bar(sx * W / 2, H * 0.03, D / 2, 0.05, 0.05, D); }
    bar(0, H, 0, W + 0.1, 0.1, 0.1);
    // The net: a grid of thin bars on the back, the sides and the roof (sloping down to the back).
    const t = 0.018;
    for (let i = 0; i <= 10; i++) { const x = -W / 2 + (i / 10) * W; bar(x, H * 0.35, D, t, H * 0.7, t); }
    for (let j = 0; j <= 5; j++) { const y = (j / 5) * H * 0.7; bar(0, y, D, W, t, t); }
    for (const sx of [-1, 1]) for (let k = 0; k <= 4; k++) {
      const z = (k / 4) * D, top = H - (H * 0.3) * (k / 4);
      bar(sx * W / 2, top / 2, z, t, top, t);
    }
    for (let k = 0; k <= 10; k++) {
      // Roof strands from the crossbar back to the top of the back frame.
      const x = -W / 2 + (k / 10) * W, len = Math.hypot(D, H * 0.3);
      parts.push(new THREE.BoxGeometry(t, t, len).rotateX(Math.atan2(H * 0.3, D)).translate(x, H - H * 0.15, D / 2));
    }
    for (const p of parts) p.deleteAttribute('uv');
    const geo = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.6 }));
    m.position.set(g.x, groundHeight(g.x, g.z), g.z);
    m.castShadow = true;
    return m;
  }

  private place() { this.mesh.position.set(this.x, groundHeight(this.x, this.z) + R, this.z); }

  /**
   * Every frame: the player (where, how fast and which way they walk) when on foot, else null. Returns
   * true when the ball was kicked this frame.
   */
  update(dt: number, world: CollisionWorld, player: { x: number; z: number; speed: number; heading: number } | null): 'kick' | 'goal' | null {
    let kicked = false;
    const prevZ = this.z;
    this.cool = Math.max(0, this.cool - dt);
    if (player && this.cool <= 0) {
      const dx = this.x - player.x, dz = this.z - player.z, d = Math.hypot(dx, dz);
      if (d < R + 0.45) {
        // Kicked: away from you, mostly the way you walk; harder when you run.
        const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
        const ax = (dx / (d || 1)) * 0.5 + fx * 0.5, az = (dz / (d || 1)) * 0.5 + fz * 0.5, al = Math.hypot(ax, az) || 1;
        const power = 3 + Math.min(player.speed, 6.5) * 1.1;
        this.vx = (ax / al) * power; this.vz = (az / al) * power;
        // Out of your feet, so it isn't kicked again at once.
        this.x = player.x + (dx / (d || 1)) * (R + 0.5); this.z = player.z + (dz / (d || 1)) * (R + 0.5);
        this.cool = 0.35;
        kicked = true;
      }
    }
    const v = Math.hypot(this.vx, this.vz);
    if (v < 0.02 && !kicked) return null;
    // Rolling on grass: slows down steadily.
    const slow = Math.exp(-dt * 0.9);
    this.vx *= slow; this.vz *= slow;
    if (v < 0.15) { this.vx = 0; this.vz = 0; }
    const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    const res = world.resolveCircle(nx, nz, R, this.tmp, false, true);
    if (res.hit && (res.nx || res.nz)) {
      // Bounce off (trees, the fountain, benches...): mirror the speed along the wall's normal, lose some.
      const nl = Math.hypot(res.nx, res.nz), ux = res.nx / nl, uz = res.nz / nl, dot = this.vx * ux + this.vz * uz;
      if (dot < 0) { this.vx = (this.vx - 2 * dot * ux) * 0.6; this.vz = (this.vz - 2 * dot * uz) * 0.6; }
    }
    this.x = this.tmp.x; this.z = this.tmp.z;
    // The park's edge: bounce back in (it stays in the park, off the road).
    const P = this.rect, m = 2;
    if (this.x < P.x0 + m) { this.x = P.x0 + m; this.vx = Math.abs(this.vx) * 0.6; }
    if (this.x > P.x1 - m) { this.x = P.x1 - m; this.vx = -Math.abs(this.vx) * 0.6; }
    if (this.z < P.z0 + m) { this.z = P.z0 + m; this.vz = Math.abs(this.vz) * 0.6; }
    if (this.z > P.z1 - m) { this.z = P.z1 - m; this.vz = -Math.abs(this.vz) * 0.6; }
    // Roll: turn around the axis across the movement, by the distance rolled.
    const step = Math.hypot(this.vx, this.vz) * dt;
    if (step > 1e-5) {
      this.axis.set(this.vz, 0, -this.vx).normalize();
      this.mesh.quaternion.premultiply(this.q.setFromAxisAngle(this.axis, step / R));
    }
    this.place();
    // Goal: the ball crossed the goal line between the posts (going in, towards the net).
    const g = this.goal;
    if (prevZ < g.z && this.z >= g.z && Math.abs(this.x - g.x) < 1.4) { this.vx *= 0.4; this.vz *= 0.3; return 'goal'; }
    return kicked ? 'kick' : null;
  }

  dispose() {
    for (const m of [this.mesh, this.goalMesh]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.removeFromParent();
    }
  }
}
