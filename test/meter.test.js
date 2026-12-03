import { describe, it, expect } from 'vitest';
import {
  createMeter,
  classifyZone,
  METER_CONFIG,
  ZONE_PURE,
  ZONE_WILD,
  ZONE_FAIR,
  ZONE_OUTCOMES
} from '../src/golf/meter.js';

describe('swing meter', () => {
  it('classifies the three zones', () => {
    expect(classifyZone(0.3)).toBe(ZONE_FAIR);
    expect(classifyZone(0.55)).toBe(ZONE_PURE);
    expect(classifyZone(0.66)).toBe(ZONE_PURE);
    expect(classifyZone(0.78)).toBe(ZONE_PURE);
    expect(classifyZone(0.79)).toBe(ZONE_FAIR);
    expect(classifyZone(0.88)).toBe(ZONE_WILD);
    expect(classifyZone(1)).toBe(ZONE_WILD);
  });

  it('sweeps back and forth between the two ends', () => {
    const meter = createMeter();
    meter.start();
    expect(meter.state).toBe('running');
    const first = meter.tick(0.5);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(1);

    let high = 0;
    let low = 1;
    for (let i = 0; i < 400; i += 1) {
      const p = meter.tick(0.02);
      high = Math.max(high, p);
      low = Math.min(low, p);
    }
    expect(high).toBeLessThanOrEqual(1);
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeGreaterThan(0.95);
  });

  it('locks a result only while running', () => {
    const meter = createMeter();
    expect(meter.lock()).toBeNull();
    meter.start();
    meter.tick(0.4);
    const result = meter.lock();
    expect(result).not.toBeNull();
    expect(result.outcome.id).toBeDefined();
    expect(meter.state).toBe('locked');
    expect(meter.lock()).toBeNull();
  });

  it('rewards the green zone with distance and accuracy', () => {
    const pure = ZONE_OUTCOMES[ZONE_PURE];
    const fair = ZONE_OUTCOMES[ZONE_FAIR];
    const wild = ZONE_OUTCOMES[ZONE_WILD];
    expect(pure.carryMul).toBeGreaterThan(fair.carryMul);
    expect(pure.spreadMul).toBeLessThan(fair.spreadMul);
    expect(wild.spreadMul).toBeGreaterThan(fair.spreadMul);
    expect(wild.carryMul).toBe(fair.carryMul);
  });

  it('keeps the green zone reachable at a sensible power', () => {
    const [lo, hi] = METER_CONFIG.greenZone;
    expect(lo).toBeGreaterThan(0.2);
    expect(hi).toBeLessThan(0.95);
    expect(hi * ZONE_OUTCOMES[ZONE_PURE].carryMul).toBeGreaterThan(0.9);
  });
});
