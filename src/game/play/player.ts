import * as THREE from 'three';
import type { Avatar } from '../avatar/avatar';
import { inSwimZone, isWater, swimDepth } from '../city/outskirts';
import { groundHeight, type CollisionWorld } from './collision';

const WALK = 3.2, RUN = 6.5, GRAVITY = 18, JUMP = 6.2, RADIUS = 0.35;

/** On-foot movement: walk / run / jump with smooth turning and collisions. */
export class Player {
  /** Walking speed right now (m/s), e.g. for other players' walk/run animation in multiplayer. */
  speed = 0;
  x = 0;
  z = 0;
  y = 0;
  heading = 0;
  private vy = 0;
  private grounded = true;
  /** True for the one frame you land after a jump (for splashing into puddles). */
  landed = false;
  private tmp = { x: 0, z: 0 };
  /** Supermarket snacks: seconds left of running faster (juice) / jumping higher (banana). */
  speedBoost = 0;
  /** Swimming in the lake right now (slower, no jumping). */
  swimming = false;
  /** Skating on the frozen pond: you glide (keep your speed, steer slowly). */
  onIce = false;
  /** Warm hot chocolate in your hand: you skate a bit faster. */
  iceBoost = false;
  /** Extra ground height (e.g. the snowy sledding hill), so you walk up and over it. */
  extraGround: ((x: number, z: number) => number) | null = null;
  private vx = 0;
  private vz = 0;
  /** Has the rubber duck float: floats higher and swims faster. */
  hasFloat = false;
  jumpBoost = 0;

  constructor(readonly avatar: Avatar) {}

  place(x: number, z: number, heading: number) {
    this.x = x; this.z = z; this.heading = heading;
    this.y = groundHeight(x, z);
    this.vy = 0;
    this.sync();
  }

  /** move: x = right, y = forward (camera relative). camYaw: direction the camera looks from. */
  update(dt: number, move: { x: number; y: number; run: boolean }, jump: boolean, camYaw: number, world: CollisionWorld) {
    this.landed = false;
    // Camera looks along -(sin camYaw, cos camYaw); "forward" for the player is that direction.
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = -fz, rz = fx; // right-hand side
    let dx = fx * move.y + rx * move.x, dz = fz * move.y + rz * move.x;
    const amount = Math.min(1, Math.hypot(move.x, move.y));
    const running = move.run || amount > 0.92;
    this.speedBoost = Math.max(0, this.speedBoost - dt);
    this.jumpBoost = Math.max(0, this.jumpBoost - dt);
    const speed = (running ? RUN : WALK) * amount * (this.speedBoost > 0 ? 1.6 : 1);
    this.speed = amount > 0.05 ? speed : 0;
    if (this.onIce) {
      // Skating: pushing gives speed, and you keep gliding (very little friction), up to a fast skate.
      if (amount > 0.05) {
        const len = Math.hypot(dx, dz);
        const push = (running ? 7 : 4.5) * (this.iceBoost ? 1.35 : 1);
        this.vx += (dx / len) * push * amount * dt;
        this.vz += (dz / len) * push * amount * dt;
      }
      const fr = Math.exp(-dt * (amount > 0.05 ? 0.35 : 0.6));
      this.vx *= fr; this.vz *= fr;
      const v = Math.hypot(this.vx, this.vz), max = this.iceBoost ? 9.5 : 7.5;
      if (v > max) { this.vx *= max / v; this.vz *= max / v; }
      this.speed = Math.min(max, v);
      if (v > 0.3) {
        const diff = Math.atan2(Math.sin(Math.atan2(this.vx, this.vz) - this.heading), Math.cos(Math.atan2(this.vx, this.vz) - this.heading));
        this.heading += diff * Math.min(1, dt * 6);
      }
      world.resolveCircle(this.x + this.vx * dt, this.z + this.vz * dt, RADIUS, this.tmp, false, true);
      // Bumping into the bank: lose that part of the speed.
      if (Math.abs(this.tmp.x - (this.x + this.vx * dt)) > 1e-4) this.vx *= -0.3;
      if (Math.abs(this.tmp.z - (this.z + this.vz * dt)) > 1e-4) this.vz *= -0.3;
      this.x = this.tmp.x; this.z = this.tmp.z;
    } else if (amount > 0.05) {
      const len = Math.hypot(dx, dz);
      dx /= len; dz /= len;
      const target = Math.atan2(dx, dz);
      let diff = target - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.heading += diff * Math.min(1, dt * 12);
      const ox = this.x, oz = this.z;
      this.x += dx * speed * dt * (this.swimming ? (this.hasFloat ? 0.8 : 0.55) : 1);
      this.z += dz * speed * dt * (this.swimming ? (this.hasFloat ? 0.8 : 0.55) : 1);
      // People may walk into the water at the beach (cars can't): swimming only inside the buoys.
      world.resolveCircle(this.x, this.z, RADIUS, this.tmp, false, true);
      this.x = this.tmp.x;
      this.z = this.tmp.z;
      if (isWater(this.x, this.z) && !inSwimZone(this.x, this.z)) { this.x = ox; this.z = oz; }
      // Remember the walking speed: stepping onto the ice you glide on with it.
      this.vx = dx * speed; this.vz = dz * speed;
    } else { this.vx = 0; this.vz = 0; }
    // Gravity + jumping (also steps up onto curbs smoothly).
    // In the lake you sink in as it gets deeper (only head and shoulders stay above the water).
    const depth = swimDepth(this.x, this.z, this.hasFloat ? 0.75 : 1.05);
    this.swimming = depth > 0.55;
    const gy = groundHeight(this.x, this.z) - depth + (this.onIce ? 0.31 : 0) + (this.extraGround?.(this.x, this.z) ?? 0);
    if (this.swimming) jump = false;
    if (jump && this.grounded) {
      this.vy = JUMP * (this.jumpBoost > 0 ? 1.45 : 1);
      this.grounded = false;
      this.avatar.play('Jump', { once: true, fade: 0.1, then: 'Idle' });
    }
    this.vy -= GRAVITY * dt;
    this.y += this.vy * dt;
    if (this.y <= gy) {
      if (!this.grounded && this.vy < -2 && gy - this.y < 0.3) this.avatar.play('Idle', { fade: 0.15 });
      this.y = this.grounded ? THREE.MathUtils.lerp(this.y, gy, Math.min(1, dt * 15)) : gy;
      if (gy - this.y > 0.01 && this.grounded) this.y = gy;
      this.vy = 0;
      if (!this.grounded) this.landed = true;
      this.grounded = true;
    }
    // Animation follows the movement.
    if (this.grounded && this.avatar.currentName !== 'Jump') {
      this.avatar.play(this.onIce ? (this.speed > 0.6 && amount > 0.05 ? 'Walk' : 'Idle') : amount < 0.05 ? 'Idle' : running ? 'Run' : 'Walk', { fade: 0.2 });
    }
    this.sync();
  }

  private sync() {
    this.avatar.root.position.set(this.x, this.y, this.z);
    this.avatar.root.rotation.y = this.heading;
  }
}
