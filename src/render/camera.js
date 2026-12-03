import * as THREE from 'three';
import { damp, dampAngle, degToRad } from '../utils/math.js';

/**
 * Camera rig. Keeps the player behind the ball between shots and follows the
 * ball in the air, with a tactical top-down mode on hotkey C.
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'behind';
    this.aimDeg = 0;
    this.distance = 11;
    this.height = 4.4;
    this.pos = new THREE.Vector3(0, 6, -14);
    this.look = new THREE.Vector3(0, 0, 0);
    this.initialised = false;
    this.shake = 0;
  }

  setMode(mode) {
    this.mode = mode;
  }

  toggleMode() {
    this.mode = this.mode === 'behind' ? 'top' : 'behind';
    return this.mode;
  }

  zoom(delta) {
    this.distance = THREE.MathUtils.clamp(this.distance + delta, 5, 45);
  }

  addShake(amount) {
    this.shake = Math.min(1.2, this.shake + amount);
  }

  /** dirDeg: 0 = +Z (down the fairway), 90 = +X (right). */
  update(dt, ballPos, aimDeg, flightVel) {
    this.aimDeg = aimDeg;
    let desired = new THREE.Vector3();
    let lookAt = new THREE.Vector3();

    if (this.mode === 'top') {
      desired.set(ballPos.x, ballPos.y + 62, ballPos.z - 0.01);
      lookAt.set(ballPos.x, ballPos.y, ballPos.z);
    } else if (flightVel && (flightVel.x !== 0 || flightVel.z !== 0)) {
      const speed = Math.hypot(flightVel.x, flightVel.z);
      const dir = Math.atan2(flightVel.x, flightVel.z);
      desired.set(
        ballPos.x - Math.sin(dir) * (this.distance * 1.5 + 6),
        ballPos.y + this.height * 1.25 + 2,
        ballPos.z - Math.cos(dir) * (this.distance * 1.5 + 6)
      );
      lookAt.copy(ballPos);
    } else {
      const rad = degToRad(aimDeg);
      desired.set(
        ballPos.x - Math.sin(rad) * this.distance,
        ballPos.y + this.height,
        ballPos.z - Math.cos(rad) * this.distance
      );
      lookAt.set(
        ballPos.x + Math.sin(rad) * 4,
        ballPos.y + 0.6,
        ballPos.z + Math.cos(rad) * 4
      );
    }

    if (!this.initialised) {
      this.pos.copy(desired);
      this.look.copy(lookAt);
      this.initialised = true;
    } else {
      const lambda = this.mode === 'top' ? 6 : flightVel ? 4.5 : 7;
      this.pos.x = damp(this.pos.x, desired.x, lambda, dt);
      this.pos.y = damp(this.pos.y, desired.y, lambda, dt);
      this.pos.z = damp(this.pos.z, desired.z, lambda, dt);
      this.look.x = damp(this.look.x, lookAt.x, lambda, dt);
      this.look.y = damp(this.look.y, lookAt.y, lambda, dt);
      this.look.z = damp(this.look.z, lookAt.z, lambda, dt);
    }

    this.shake = Math.max(0, this.shake - dt * 2.2);
    const jitter = this.shake > 0 ? this.shake * 0.22 : 0;
    this.camera.position.set(
      this.pos.x + (Math.random() - 0.5) * jitter,
      this.pos.y + (Math.random() - 0.5) * jitter,
      this.pos.z + (Math.random() - 0.5) * jitter
    );
    this.camera.lookAt(this.look);
  }

  reset() {
    this.initialised = false;
    this.shake = 0;
  }
}
