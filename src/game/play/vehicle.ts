import * as THREE from 'three';
import type { BuiltCar } from '../vehicles/carBuilder';
import { loadVehicle, vehicleDims } from '../vehicles/factory';
import type { VehicleSpec } from '../vehicles/types';
import { groundHeight, type CollisionWorld } from './collision';
import { SHADOW_ONLY_LAYER } from '../../engine/nearShadows';

export interface Obstacle { x: number; z: number; r: number }

export interface DriveInput { throttle: number; brake: number; steer: number; handbrake: boolean }

/**
 * Arcade car: easy to drive for kids, no damage. A simple bicycle model:
 * the heading changes with speed / wheelbase * tan(steering angle).
 * Bumping into walls pushes the car back and slows it down; trees and lamp posts fall over when hit fast.
 */
/** Parts inside the car or behind the wheels (Sketchfab part names): never a visible shadow. */
const INSIDE = /RInt|interior|seat|dash|steer|brake|caliper|disc|rotor|engine/i;

export class Vehicle {
  readonly car: BuiltCar;
  readonly root = new THREE.Group();
  /** Position on the ground (x, z), heading: 0 = facing +Z. */
  x = 0;
  z = 0;
  heading = 0;
  /** Forward speed in m/s (negative = reversing). */
  speed = 0;
  private steerAngle = 0;
  private y = 0;
  private roll = 0;
  private pitch = 0;
  private wheelSpin = 0;
  private readonly maxSpeed: number;
  private readonly accel: number;
  private readonly wheelbase: number;
  private readonly radius: number;
  private readonly circles: number[];
  private tmp = { x: 0, z: 0 };
  /** Set when the car bumped into something this frame (for a little shake). */
  bumped = 0;
  /** Speed (m/s) of the last bump into a wall, for the bump sound (the game resets it). */
  wallHit = 0;
  /** True while the car is braking by itself for a person. */
  yielding = false;
  /** Extra speed limit in m/s (e.g. empty tank). */
  limit = Infinity;
  /** The player's own max speed (m/s, set with 🏁 in the game); the car never drives faster. */
  cap = Infinity;

  /** Loads the vehicle's model (Sketchfab or built-in) and returns a ready Vehicle. */
  static async create(spec: VehicleSpec, color?: string) {
    return new Vehicle(spec, await loadVehicle(spec, color));
  }

  constructor(readonly spec: VehicleSpec, car: BuiltCar) {
    this.car = car;
    this.root.add(this.car.root);
    const d = vehicleDims(spec);
    this.dims = d;
    this.maxSpeed = spec.topSpeed / 3.6; // the real car's top speed (Golfo: 250 km/h)
    this.accel = 3 + spec.stats.accel * 0.6;
    this.wheelbase = d.wheelbase;
    this.radius = d.width / 2;
    // Three circles along the length approximate the car's footprint.
    const half = d.length / 2 - this.radius;
    this.circles = [half, 0, -half];
    for (const p of Object.values(this.car.wheels)) p.rotation.order = 'YXZ';
    this.trimShadows();
  }

  /**
   * Fewer shadow draw calls: the real-car models have many small parts (lights, badges, brake calipers,
   * the seats and dashboard inside) whose shadows fall inside the body's own shadow. Only the big body
   * parts and the wheels keep casting a shadow; the shadow looks the same.
   */
  private trimShadows() {
    const root = this.car.root, box = new THREE.Box3(), size = new THREE.Vector3();
    const small = this.dims.length * 0.25;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      // (All parts, also the ones that already cast no shadow: those were missing from the mirror list.)
      if (!m.isMesh) return;
      if (INSIDE.test(m.name)) { m.castShadow = false; this.mirrorHide.push(m); return; }
      if (m.userData.wheelPart) return;
      box.setFromObject(m).getSize(size);
      if (Math.max(size.x, size.y, size.z) < small) { m.castShadow = false; this.mirrorHide.push(m); }
    });
    // The wheels: their detailed tires and rims (tens of thousands of vertices, several parts per wheel)
    // stop casting; a plain shadow-only cylinder of the same size in each wheel pivot casts instead.
    // It steers with the wheel; a cylinder looks the same rolling. The shadow looks the same.
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const p of new Set(Object.values(this.car.wheels))) {
      const parts: THREE.Mesh[] = [];
      p.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.userData.wheelPart && m.castShadow) parts.push(m); });
      if (!parts.length) continue;
      inv.copy(p.matrixWorld).invert();
      box.makeEmpty();
      for (const m of parts) {
        // Only the vertices this part uses (the wheel parts share the whole car's vertex buffer; the
        // index picks theirs, so the geometry's own bounding box would cover the whole car).
        const pos = m.geometry.getAttribute('position'), idx = m.geometry.getIndex();
        rel.multiplyMatrices(inv, m.matrixWorld);
        const n = idx ? idx.count : pos.count;
        for (let i = 0; i < n; i++) box.expandByPoint(v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(rel));
        m.castShadow = false;
      }
      // (Pivot space: the axle is X, the wheel center at the origin.)
      const r = Math.max(Math.abs(box.min.y), box.max.y, Math.abs(box.min.z), box.max.z);
      const w = Math.max(0.05, box.max.x - box.min.x);
      const geo = new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate((box.min.x + box.max.x) / 2, 0, 0);
      const proxy = new THREE.Mesh(geo, Vehicle.shadowMat);
      proxy.name = 'CCG_WHEEL_SHADOW';
      proxy.castShadow = true;
      proxy.receiveShadow = false;
      proxy.layers.set(SHADOW_ONLY_LAYER);
      p.add(proxy);
      this.wheelShadows.push(proxy);
    }
  }

  /** Shadow-only wheel cylinders (see trimShadows); the material is never drawn in color. */
  private wheelShadows: THREE.Mesh[] = [];
  private static shadowMat = new THREE.MeshBasicMaterial();

  /** Small parts and the inside of the car: not worth drawing again in the little wing mirrors. */
  readonly mirrorHide: THREE.Mesh[] = [];

  private dims: ReturnType<typeof vehicleDims>;
  get length() { return this.dims.length; }
  get width() { return this.dims.width; }
  get isBike() { return this.dims.isBike; }
  get kmh() { return Math.abs(this.speed) * 3.6; }

  place(x: number, z: number, heading: number) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.y = groundHeight(x, z);
    this.syncVisual(0);
  }

  update(dt: number, input: DriveInput | null, world: CollisionWorld, people: Obstacle[] = []) {
    // No driver: parked with the handbrake on (never rolls away).
    const inp = input ?? { throttle: 0, brake: 0, steer: 0, handbrake: true };
    // --- speed ---
    if (inp.throttle > 0) {
      if (this.speed < -0.5) this.speed += 14 * inp.throttle * dt; // braking out of reverse
      else this.speed += this.accel * inp.throttle * (1 - (Math.max(0, this.speed) / this.maxSpeed) ** 2) * dt; // air drag: harder near top speed
    }
    if (inp.brake > 0) {
      if (this.speed > 0.5) this.speed -= 14 * inp.brake * dt;
      else this.speed = Math.max(-5, this.speed - 4 * inp.brake * dt); // reverse
    }
    if (inp.handbrake) this.speed *= Math.pow(0.08, dt);
    this.speed = THREE.MathUtils.clamp(this.speed, -this.limit, this.limit);
    if (this.speed > this.cap) this.speed = Math.max(this.cap, this.speed - 14 * dt); // ease down to the max
    if (!inp.throttle && !inp.brake) {
      const drag = 1.6 * dt;
      this.speed = Math.abs(this.speed) <= drag ? 0 : this.speed - Math.sign(this.speed) * drag;
    }
    // --- steering (less steering angle at high speed = stable) ---
    const maxAngle = (0.52 + this.spec.stats.handling * 0.02) / (1 + Math.abs(this.speed) / 14);
    const target = -inp.steer * maxAngle;
    this.steerAngle += THREE.MathUtils.clamp(target - this.steerAngle, -3 * dt, 3 * dt);
    this.heading += (this.speed / this.wheelbase) * Math.tan(this.steerAngle) * dt;

    // --- never drive into a person: limit speed so the car can always stop in time ---
    this.yielding = this.yieldToPeople(people);

    // --- move + collide (in small steps, so a fast car never skips through a pole or a person) ---
    this.bumped = Math.max(0, this.bumped - dt);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const steps = Math.min(40, Math.max(1, Math.ceil(Math.abs(this.speed * dt) / 0.5)));
    for (let step = 0; step < steps; step++) {
      this.x += fx * this.speed * dt / steps;
      this.z += fz * this.speed * dt / steps;
      for (const off of this.circles) {
        const cx = this.x + fx * off, cz = this.z + fz * off;
        // Faster than ~15 km/h, trees and lamp posts fall over and the car only loses a little speed.
        const r = world.resolveCircle(cx, cz, this.radius, this.tmp, Math.abs(this.speed) > 4);
        if (r.knocked) { this.speed *= 0.88 ** r.knocked; this.bumped = 0.3; }
        if (!r.hit) continue;
        this.x += this.tmp.x - cx;
        this.z += this.tmp.z - cz;
        // Only lose speed when driving *into* the obstacle.
        const into = -(r.nx * fx + r.nz * fz) * Math.sign(this.speed || 1);
        if (into > 0.2) {
          if (Math.abs(this.speed) > 3) { this.bumped = 0.3; this.wallHit = Math.max(this.wallHit, Math.abs(this.speed) * into); }
          this.speed *= 1 - 0.8 * into;
        }
      }
      // Hard safety net: if a person is still touching the car, push the car back and stop.
      for (const off of this.circles) {
        const cx = this.x + fx * off, cz = this.z + fz * off;
        for (const o of people) {
          const dx = cx - o.x, dz = cz - o.z, d = Math.hypot(dx, dz), min = this.radius + o.r;
          if (d < min && d > 1e-4) {
            this.x += (dx / d) * (min - d);
            this.z += (dz / d) * (min - d);
            this.speed = 0;
          }
        }
      }
    }
    this.syncVisual(dt, inp.steer);
  }

  /**
   * Looks ahead (or behind when reversing) for people in the car's path and caps
   * the speed to what still allows a calm stop before them. Returns true if braking.
   */
  private yieldToPeople(people: Obstacle[]): boolean {
    if (Math.abs(this.speed) < 0.05 || !people.length) return false;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const dir = Math.sign(this.speed);
    // While turning, the path bends: look a bit wider.
    const extra = 0.6 + Math.abs(this.steerAngle) * 3;
    let allowed = Infinity;
    // Look far enough ahead to always stop calmly, also at top speed.
    const look = Math.max(30, (this.speed * this.speed) / (2 * 9) + 15);
    for (const o of people) {
      const rx = o.x - this.x, rz = o.z - this.z;
      const ahead = (rx * fx + rz * fz) * dir;
      const lateral = Math.abs(rx * fz - rz * fx);
      if (ahead <= 0 || ahead > look || lateral > this.width / 2 + o.r + extra) continue;
      const gap = ahead - this.length / 2 - o.r - 0.8;
      allowed = Math.min(allowed, gap <= 0 ? 0 : Math.sqrt(2 * 9 * gap));
    }
    if (allowed === Infinity || Math.abs(this.speed) <= allowed) return false;
    this.speed = dir * allowed;
    return true;
  }

  private syncVisual(dt: number, steer = 0) {
    const gy = groundHeight(this.x, this.z);
    this.y += (gy - this.y) * Math.min(1, dt * 12 || 1); // smooth over curbs
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.heading;
    // A bit of body lean in corners and nose dive when braking: feels alive.
    // Cars lean out of a corner a little; motorbikes lean into it a lot.
    const targetRoll = this.dims.isBike
      ? THREE.MathUtils.clamp(-steer * Math.abs(this.speed) * 0.03, -0.45, 0.45)
      : THREE.MathUtils.clamp(steer * Math.abs(this.speed) * 0.006, -0.05, 0.05);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 5);
    this.car.root.rotation.z = this.roll;
    this.car.root.rotation.x = this.pitch;
    this.wheelSpin += (this.speed * dt) / this.dims.wheelRadius;
    const w = this.car.wheels;
    // Spin the inner wheel group (the pivot only steers, so brake calipers stay put).
    for (const p of new Set([w.fl, w.fr, w.rl, w.rr])) ((p.userData.spin as THREE.Object3D) ?? p).rotation.x = this.wheelSpin;
    w.fl.rotation.y = w.fr.rotation.y = this.steerAngle;
  }

  /** World position of a point given in the car's local space. */
  localToWorld(lx: number, lz: number) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    return { x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c };
  }

  dispose() {
    for (const m of this.wheelShadows) { m.geometry.dispose(); m.removeFromParent(); }
    this.car.dispose();
    this.root.removeFromParent();
  }
}
