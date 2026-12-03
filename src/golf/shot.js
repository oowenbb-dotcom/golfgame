import { clamp01, degToRad } from '../utils/math.js';
import { createBall } from './physics.js';

/**
 * Turn a locked meter result + club + aim into an initial ball state.
 *
 * Green zone -> accurate and far.
 * Red zone   -> full power but wild and inaccurate.
 */
export function buildShot({ club, power, outcome, aimAngleDeg, lie = 'fairway', rng = Math.random }) {
  const p = clamp01(power);
  const speedFactor = Math.sqrt(p); // carry scales roughly with the square of speed
  const lieFactor = lie === 'sand' ? 0.7 : lie === 'rough' ? 0.9 : 1;
  // A putt is about accuracy, not distance: its length comes straight from the
  // meter, and the surface the ball sits on decides how far it actually rolls.
  const carryMul = club.putter ? 1 : outcome.carryMul * lieFactor;
  const spreadMul = outcome.spreadMul;

  // Carry distance scales with the square of the launch speed, so a carry
  // bonus of x needs a speed factor of sqrt(x).
  const speedMultiplier = Math.sqrt(carryMul);
  const speed = club.launchSpeed * speedFactor * speedMultiplier;
  const deviationDeg = (rng() * 2 - 1) * club.spread * spreadMul;
  const launchAngle = club.launchAngle + (outcome.id === 'wild' ? (rng() * 2 - 1) * 5 : 0);
  const direction = aimAngleDeg + deviationDeg;

  const ball = createBall(0, 0, 0);
  ball.onGround = false;
  ball.resting = false;
  ball.bounces = 0;

  if (club.putter) {
    // A putt is a rolling strike: no launch angle, the ball stays on the deck.
    const rad = degToRad(direction);
    ball.vel.x = Math.sin(rad) * speed;
    ball.vel.z = Math.cos(rad) * speed;
    ball.vel.y = 0;
    ball.onGround = true;
  } else {
    const rad = degToRad(direction);
    ball.vel.x = Math.sin(rad) * speed;
    ball.vel.z = Math.cos(rad) * speed;
    ball.vel.y = Math.sin(degToRad(launchAngle)) * speed;
  }

  return {
    ball,
    club,
    power: p,
    zone: outcome.id,
    outcome,
    directionDeg: direction,
    deviationDeg,
    launchAngle,
    speed
  };
}
