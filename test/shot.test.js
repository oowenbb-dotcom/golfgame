import { describe, it, expect } from 'vitest';
import { buildShot } from '../src/golf/shot.js';
import { CLUBS, clubById } from '../src/golf/clubs.js';
import { ZONE_OUTCOMES } from '../src/golf/meter.js';

describe('shot building', () => {
  it('maps putt power linearly to the distance the ball rolls', () => {
    const putter = clubById('putter');
    const fair = ZONE_OUTCOMES.fair;
    const rolls = [0.1, 0.3, 0.5, 0.8].map((power) => {
      const shot = buildShot({ club: putter, power, outcome: fair, aimAngleDeg: 0, lie: 'green', rng: () => 0.5 });
      return shot.speed;
    });
    // Speed grows with the square root of the distance, so the distance the
    // ball covers (v^2 / 2a) stays proportional to the meter position.
    const distances = rolls.map((v) => (v * v) / (2 * 3.0));
    for (let i = 1; i < distances.length; i += 1) {
      const ratio = distances[i] / distances[i - 1];
      const expected = [0.1, 0.3, 0.5, 0.8][i] / [0.1, 0.3, 0.5, 0.8][i - 1];
      expect(ratio).toBeCloseTo(expected, 1);
    }
    expect(distances[3]).toBeGreaterThan(20);
  });

  it('keeps the green zone straighter and the red zone wilder', () => {
    const club = CLUBS[2];
    const pure = buildShot({ club, power: 0.6, outcome: ZONE_OUTCOMES.pure, aimAngleDeg: 0, lie: 'fairway', rng: () => 1 });
    const wild = buildShot({ club, power: 0.6, outcome: ZONE_OUTCOMES.wild, aimAngleDeg: 0, lie: 'fairway', rng: () => 1 });
    expect(Math.abs(pure.deviationDeg)).toBeLessThan(Math.abs(wild.deviationDeg));
  });

  it('penalises a shot played out of sand', () => {
    const club = CLUBS[2];
    const fairway = buildShot({ club, power: 0.7, outcome: ZONE_OUTCOMES.fair, aimAngleDeg: 0, lie: 'fairway', rng: () => 0.5 });
    const sand = buildShot({ club, power: 0.7, outcome: ZONE_OUTCOMES.fair, aimAngleDeg: 0, lie: 'sand', rng: () => 0.5 });
    expect(sand.speed).toBeLessThan(fairway.speed);
  });
});
