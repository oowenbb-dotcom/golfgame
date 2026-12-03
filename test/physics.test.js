import { describe, it, expect } from 'vitest';
import {
  simulateFlight,
  solveSpeedForCarry,
  stepBall,
  createBall,
  ballSpeed
} from '../src/golf/physics.js';
import { CLUBS } from '../src/golf/clubs.js';

function flatEnv(overrides = {}) {
  return {
    heightAt: () => 0,
    surfaceAt: () => 'fairway',
    normalAt: () => ({ x: 0, y: 1, z: 0 }),
    wind: { x: 0, z: 0 },
    cup: { x: 0, z: 0 },
    rng: () => 0.5,
    ...overrides
  };
}

function runUntilRest(ball, env, maxSeconds = 25) {
  const dt = 1 / 120;
  let t = 0;
  const events = [];
  while (t < maxSeconds && !ball.resting && !ball.holed) {
    const produced = stepBall(ball, dt, env);
    for (const ev of produced) events.push(ev);
    t += dt;
  }
  return { events, time: t };
}

describe('ballistics', () => {
  it('calibrates every club to its stated carry distance', () => {
    for (const club of CLUBS) {
      if (club.putter) continue;
      const flight = simulateFlight(club.launchSpeed, club.launchAngle);
      const ratio = flight.carry / club.maxCarry;
      expect(ratio, `${club.name} carry`).toBeGreaterThan(0.94);
      expect(ratio, `${club.name} carry`).toBeLessThan(1.06);
    }
  });

  it('solves launch speed for a requested carry distance', () => {
    const speed = solveSpeedForCarry(200, 14);
    const flight = simulateFlight(speed, 14);
    expect(flight.carry).toBeGreaterThan(190);
    expect(flight.carry).toBeLessThan(210);
  });

  it('adds height to the flight and returns to the ground', () => {
    const flight = simulateFlight(70, 13);
    expect(flight.apex).toBeGreaterThan(8);
    expect(flight.landing.y).toBeLessThanOrEqual(0.01);
  });

  it('carries further downwind', () => {
    const still = simulateFlight(70, 13).carry;
    const windy = simulateFlight(70, 13, { wind: { x: 8, z: 0 } }).carry;
    expect(windy).toBeGreaterThan(still);
  });
});

describe('ball simulation', () => {
  it('lands and comes to rest after a full shot', () => {
    const ball = createBall(0, 0, 0);
    ball.onGround = false;
    ball.resting = false;
    ball.vel = { x: 0, y: 30, z: 40 };
    const { events } = runUntilRest(ball, flatEnv());
    expect(events.some((e) => e.type === 'bounce')).toBe(true);
    expect(ball.resting).toBe(true);
    expect(ball.pos.z).toBeGreaterThan(40);
    expect(ballSpeed(ball)).toBe(0);
  });

  it('rolls a putt a sensible distance and stops', () => {
    const ball = createBall(0, 0, 0);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: 8 };
    runUntilRest(ball, flatEnv({ surfaceAt: () => 'green' }));
    const roll = Math.abs(ball.pos.z);
    expect(roll).toBeGreaterThan(6);
    expect(roll).toBeLessThan(26);
  });

  it('sinks a slow ball that reaches the cup', () => {
    const ball = createBall(0.04, 0.056, 0);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: 0.8 };
    const { events } = runUntilRest(ball, flatEnv({ surfaceAt: () => 'green', cup: { x: 0, z: 0 } }));
    expect(events.some((e) => e.type === 'holed')).toBe(true);
    expect(ball.holed).toBe(true);
  });

  it('holes a ball that starts just outside the cup and rolls in', () => {
    // Regression: the ball must not be flagged as "lipped out" before it
    // ever reaches the cup.
    const ball = createBall(0, 0.056, 0.3);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: -2.42 };
    const { events } = runUntilRest(ball, flatEnv({ surfaceAt: () => 'green', cup: { x: 0, z: 0 } }));
    expect(events.some((e) => e.type === 'holed')).toBe(true);
    expect(ball.holed).toBe(true);
  });

  it('rolls past the cup without dropping when it is far too fast', () => {
    const ball = createBall(0.1, 0.056, 0);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: 9 };
    const { events } = runUntilRest(ball, flatEnv({ surfaceAt: () => 'green', cup: { x: 0, z: 0 } }));
    expect(events.some((e) => e.type === 'holed')).toBe(false);
    expect(ball.holed).toBe(false);
    expect(ball.pos.z).toBeGreaterThan(1);
  });

  it('lets a fast ball run across the cup', () => {
    const ball = createBall(0.02, 0.056, 0);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: 4.0 };
    const { events } = runUntilRest(ball, flatEnv({ surfaceAt: () => 'green', cup: { x: 0, z: 0 } }));
    expect(events.some((e) => e.type === 'holed')).toBe(false);
    expect(ball.holed).toBe(false);
  });

  it('drops a ball into water', () => {
    const ball = createBall(0, 0, 0);
    ball.onGround = false;
    ball.resting = false;
    ball.vel = { x: 0, y: 12, z: 0 };
    const { events } = runUntilRest(ball, flatEnv({ surfaceAt: () => 'water' }));
    expect(events.some((e) => e.type === 'water')).toBe(true);
    expect(ball.inWater).toBe(true);
  });

  it('settles on sloping ground', () => {
    const ball = createBall(0, 0, 0);
    ball.onGround = true;
    ball.resting = false;
    ball.vel = { x: 0, y: 0, z: 0 };
    const slope = (x, z) => -0.2 * z;   // 20% grade - steep enough to overcome friction
    const env = flatEnv({
      heightAt: slope,
      normalAt: (x, z) => {
        const dx = (slope(x + 0.6, z) - slope(x - 0.6, z)) / 1.2;
        const dz = (slope(x, z + 0.6) - slope(x, z - 0.6)) / 1.2;
        const len = Math.hypot(-dx, 1, -dz);
        return { x: -dx / len, y: 1 / len, z: -dz / len };
      }
    });
    runUntilRest(ball, env, 40);
    expect(ball.pos.z).toBeGreaterThan(0.5); // rolls downhill
  });
});
