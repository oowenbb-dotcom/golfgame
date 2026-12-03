import { clamp01 } from '../utils/math.js';

/**
 * The swing meter.
 *
 * The needle sweeps back and forth. The player starts it with one press and
 * locks the power with the next.
 *
 *  - GREEN zone (0.55 - 0.78): a pure strike - accurate and far.
 *  - RED zone   (0.88 - 1.00): a wild strike - full power, sprays off line.
 */
export const METER_CONFIG = {
  greenZone: [0.55, 0.78],
  redZone: [0.88, 1.0],
  sweepSpeed: 0.85, // fraction of the bar per second
  minSweepTime: 0.12 // seconds before a lock is accepted (anti double-tap)
};

export const ZONE_PURE = 'pure';
export const ZONE_WILD = 'wild';
export const ZONE_FAIR = 'fair';

export const ZONE_OUTCOMES = {
  [ZONE_PURE]: {
    id: ZONE_PURE,
    label: 'PURE',
    carryMul: 1.22,   // reach bonus - a pure strike goes further
    spreadMul: 0.18,  // and goes much straighter
    color: '#37d67a',
    message: 'Pure strike!'
  },
  [ZONE_WILD]: {
    id: ZONE_WILD,
    label: 'WILD',
    carryMul: 1.0,
    spreadMul: 2.4,   // full power but the shot sprays
    color: '#ff4d4d',
    message: 'Wild shot!'
  },
  [ZONE_FAIR]: {
    id: ZONE_FAIR,
    label: 'FAIR',
    carryMul: 1.0,
    spreadMul: 1.0,
    color: '#f0cf6b',
    message: 'Fair strike'
  }
};

export function classifyZone(position, config = METER_CONFIG) {
  const p = clamp01(position);
  const [gLo, gHi] = config.greenZone;
  const [rLo, rHi] = config.redZone;
  if (p >= gLo && p <= gHi) return ZONE_PURE;
  if (p >= rLo && p <= rHi) return ZONE_WILD;
  return ZONE_FAIR;
}

export function createMeter(config = METER_CONFIG) {
  return {
    config,
    state: 'idle', // idle | running | locked
    position: 0,
    direction: 1,
    elapsed: 0,
    result: null,

    start(now = 0) {
      this.state = 'running';
      this.position = 0;
      this.direction = 1;
      this.elapsed = 0;
      this.result = null;
      this.startedAt = now;
      return this;
    },

    tick(dt) {
      if (this.state !== 'running') return this.position;
      this.elapsed += dt;
      this.position += this.direction * this.config.sweepSpeed * dt;
      if (this.position >= 1) {
        this.position = 1;
        this.direction = -1;
      } else if (this.position <= 0) {
        this.position = 0;
        this.direction = 1;
      }
      return this.position;
    },

    /** Lock the power. Returns {position, zone, outcome} or null if not running. */
    lock(now = 0) {
      if (this.state !== 'running') return null;
      if (this.elapsed < this.config.minSweepTime) return null;
      const zone = classifyZone(this.position, this.config);
      this.state = 'locked';
      this.result = {
        position: this.position,
        zone,
        outcome: ZONE_OUTCOMES[zone],
        lockedAt: now
      };
      return this.result;
    },

    reset() {
      this.state = 'idle';
      this.position = 0;
      this.direction = 1;
      this.elapsed = 0;
      this.result = null;
      return this;
    }
  };
}
