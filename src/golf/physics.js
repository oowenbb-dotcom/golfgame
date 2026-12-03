import { clamp, clamp01, degToRad, dist2d } from '../utils/math.js';

export const GRAVITY = 9.81;          // m/s^2
export const AIR_DRAG = 0.0016;       // quadratic drag coefficient (1/m)
export const BALL_RADIUS = 0.055;     // m
export const CUP_RADIUS = 0.16;      // m
// A ball rolling into the cup at up to about 3.2 m/s (a firm but makeable
// putt) drops if it is centred. Faster than that and it rims out.
export const CUP_CAPTURE_SPEED = 3.2;
export const LIP_OUT_SPEED = 5.0;
export const RESTITUTION = 0.28;
export const STATIC_FRICTION_RATIO = 0.45; // static friction as a share of rolling friction

/** Rolling deceleration (m/s^2) per surface type. */
export const SURFACE_FRICTION = {
  green: 3.0,
  fairway: 1.7,
  tee: 2.0,
  rough: 4.2,
  sand: 9.0,
  water: 12.0,
  out: 4.2
};

export function createBall(x, y, z) {
  return {
    pos: { x, y, z },
    vel: { x: 0, y: 0, z: 0 },
    onGround: true,
    resting: true,
    holed: false,
    inWater: false,
    bounces: 0,
    surface: 'tee',
    lippedOut: false
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vel.x, ball.vel.y, ball.vel.z);
}

/**
 * Integrate a ball through the air over flat ground.
 * Pure function - used for club calibration and the aim preview.
 */
export function simulateFlight(speed, launchAngleDeg, opts = {}) {
  const drag = opts.drag ?? AIR_DRAG;
  const gravity = opts.gravity ?? GRAVITY;
  const wind = opts.wind ?? { x: 0, z: 0 };
  const dt = opts.dt ?? 1 / 120;
  const angle = degToRad(launchAngleDeg);
  const pos = { x: 0, y: 0, z: 0 };
  const vel = {
    x: speed * Math.cos(angle),
    y: speed * Math.sin(angle),
    z: 0
  };
  let t = 0;
  let apex = 0;
  while (t < 40) {
    const rx = vel.x - wind.x;
    const ry = vel.y;
    const rz = vel.z - wind.z;
    const rel = Math.hypot(rx, ry, rz);
    const k = drag * rel;
    vel.x -= k * rx * dt;
    vel.y -= k * ry * dt;
    vel.z -= k * rz * dt;
    vel.y -= gravity * dt;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;
    t += dt;
    if (pos.y > apex) apex = pos.y;
    if (pos.y <= 0 && t > 0.08) break;
  }
  return {
    carry: Math.hypot(pos.x, pos.z),
    apex,
    flightTime: t,
    landing: pos,
    landingSpeed: Math.hypot(vel.x, vel.y, vel.z)
  };
}

/**
 * Binary search the launch speed that produces a given carry distance.
 * This keeps club tables expressed in metres that a player can reason about.
 */
export function solveSpeedForCarry(targetCarry, launchAngleDeg, opts = {}) {
  let lo = 5;
  let hi = 150;
  for (let i = 0; i < 34; i += 1) {
    const mid = (lo + hi) / 2;
    if (simulateFlight(mid, launchAngleDeg, opts).carry < targetCarry) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Advance a ball by dt seconds.
 *
 * env = {
 *   heightAt(x, z), surfaceAt(x, z), normalAt(x, z),
 *   wind: {x, z}, cup: {x, z}, rng: () => number
 * }
 * Returns a list of events: bounce | roll | water | holed | lipOut | rest
 */
export function stepBall(ball, dt, env) {
  const events = [];
  if (ball.resting || ball.holed) return events;

  const gravity = env.gravity ?? GRAVITY;
  const drag = env.drag ?? AIR_DRAG;
  const wind = env.wind ?? { x: 0, z: 0 };
  const rng = env.rng ?? Math.random;

  if (!ball.onGround) {
    // ---------------- airborne ----------------
    const rx = ball.vel.x - wind.x;
    const ry = ball.vel.y;
    const rz = ball.vel.z - wind.z;
    const rel = Math.hypot(rx, ry, rz);
    const k = drag * rel;
    ball.vel.x -= k * rx * dt;
    ball.vel.y -= k * ry * dt;
    ball.vel.z -= k * rz * dt;
    ball.vel.y -= gravity * dt;

    ball.pos.x += ball.vel.x * dt;
    ball.pos.y += ball.vel.y * dt;
    ball.pos.z += ball.vel.z * dt;

    const ground = env.heightAt(ball.pos.x, ball.pos.z);
    if (ball.pos.y <= ground + BALL_RADIUS) {
      const surface = env.surfaceAt(ball.pos.x, ball.pos.z);
      ball.surface = surface;
      const normal = env.normalAt ? env.normalAt(ball.pos.x, ball.pos.z) : { x: 0, y: 1, z: 0 };

      if (surface === 'water') {
        events.push({ type: 'water', speed: ballSpeed(ball), x: ball.pos.x, z: ball.pos.z });
        ball.inWater = true;
        ball.pos.y = ground - 0.5;
        ball.vel.x = ball.vel.y = ball.vel.z = 0;
        ball.onGround = true;
        ball.resting = true;
        return events;
      }

      const vn = ball.vel.x * normal.x + ball.vel.y * normal.y + ball.vel.z * normal.z;
      const impact = Math.abs(vn);
      if (vn < 0) {
        const e = RESTITUTION * (surface === 'sand' ? 0.35 : 1);
        ball.vel.x -= (1 + e) * vn * normal.x;
        ball.vel.y -= (1 + e) * vn * normal.y;
        ball.vel.z -= (1 + e) * vn * normal.z;
      }
      // The ball grips the turf: most of the horizontal speed is lost on impact.
      const grip = ball.bounces === 0 ? 0.45 : 0.4;
      ball.vel.x *= grip;
      ball.vel.z *= grip;
      ball.vel.y *= 0.85;
      ball.pos.y = ground + BALL_RADIUS;
      ball.bounces += 1;
      events.push({ type: 'bounce', speed: impact, surface, x: ball.pos.x, z: ball.pos.z });

      if (ballSpeed(ball) < 1.6 || ball.bounces > 4) ball.onGround = true;
    }
  } else {
    // ---------------- rolling ----------------
    const surface = env.surfaceAt(ball.pos.x, ball.pos.z);
    ball.surface = surface;
    if (surface === 'water') {
      const ground = env.heightAt(ball.pos.x, ball.pos.z);
      events.push({ type: 'water', speed: ballSpeed(ball), x: ball.pos.x, z: ball.pos.z });
      ball.inWater = true;
      ball.pos.y = ground - 0.5;
      ball.vel.x = ball.vel.y = ball.vel.z = 0;
      ball.resting = true;
      return events;
    }

    const normal = env.normalAt ? env.normalAt(ball.pos.x, ball.pos.z) : { x: 0, y: 1, z: 0 };
    // Gravity projected onto the slope drives the ball downhill.
    const slopeAx = gravity * normal.y * normal.x;
    const slopeAz = gravity * normal.y * normal.z;
    ball.vel.x += slopeAx * dt;
    ball.vel.z += slopeAz * dt;

    const friction = SURFACE_FRICTION[surface] ?? SURFACE_FRICTION.rough;
    const speed = ballSpeed(ball);
    if (speed > 0) {
      const drop = Math.min(speed, friction * dt);
      const scale = (speed - drop) / speed;
      ball.vel.x *= scale;
      ball.vel.z *= scale;
    }

    // Static friction: a ball sitting still stays put unless the slope is
    // steep enough to break it loose.
    const slopeMag = Math.hypot(slopeAx, slopeAz);
    const staticLimit = friction * STATIC_FRICTION_RATIO;
    if (slopeMag > staticLimit) ball.resting = false;

    ball.pos.x += ball.vel.x * dt;
    ball.pos.z += ball.vel.z * dt;
    const ground = env.heightAt(ball.pos.x, ball.pos.z);
    ball.pos.y = ground + BALL_RADIUS;

    // ---------------- cup ----------------
    const cup = env.cup;
    if (cup && surface === 'green') {
      const d = dist2d(ball.pos.x, ball.pos.z, cup.x, cup.z);
      const spd = ballSpeed(ball);
      if (!ball.lippedOut && d <= CUP_RADIUS + BALL_RADIUS) {
        if (spd < CUP_CAPTURE_SPEED) {
          // Straight into the cup.
          ball.holed = true;
          ball.resting = true;
          ball.pos.x = cup.x;
          ball.pos.z = cup.z;
          ball.vel.x = ball.vel.y = ball.vel.z = 0;
          events.push({ type: 'holed', speed: spd, x: cup.x, z: cup.z });
          return events;
        }
        if (spd < LIP_OUT_SPEED) {
          // Rims the cup and spits out - a painful near miss. The ball can no
          // longer drop, it carries on past the hole.
          ball.lippedOut = true;
          ball.vel.x *= 0.3;
          ball.vel.z *= 0.3;
          const side = rng() < 0.5 ? -1 : 1;
          ball.vel.x += -ball.vel.z * 0.22 * side;
          ball.vel.z += ball.vel.x * 0.22 * side;
          events.push({ type: 'lipOut', speed: spd, x: ball.pos.x, z: ball.pos.z });
        }
      }
    }

    if (ballSpeed(ball) < 0.24 && slopeMag <= staticLimit) {
      ball.vel.x = ball.vel.y = ball.vel.z = 0;
      ball.resting = true;
      events.push({ type: 'rest', surface, x: ball.pos.x, z: ball.pos.z });
    }
  }

  return events;
}

/** Rough idea of how far a ball travels once it lands, used for the aim preview. */
export function estimateRoll(speed, friction) {
  return (speed * speed) / (2 * Math.max(0.1, friction));
}

export { clamp, clamp01 };
