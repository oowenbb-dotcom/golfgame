import { solveSpeedForCarry } from './physics.js';

/**
 * Club table. maxCarry is the distance in metres a full-power shot travels
 * through the air; launchSpeed is derived from it so the table stays honest.
 */
export const CLUB_DEFS = [
  { id: 'driver', name: 'Driver', short: 'DR', maxCarry: 235, launchAngle: 13, spread: 3.4 },
  { id: 'threeWood', name: '3-Wood', short: '3W', maxCarry: 212, launchAngle: 15, spread: 3.0 },
  { id: 'fiveIron', name: '5-Iron', short: '5I', maxCarry: 168, launchAngle: 19, spread: 2.5 },
  { id: 'sevenIron', name: '7-Iron', short: '7I', maxCarry: 138, launchAngle: 23, spread: 2.2 },
  { id: 'nineIron', name: '9-Iron', short: '9I', maxCarry: 112, launchAngle: 26, spread: 2.0 },
  { id: 'pitchingWedge', name: 'Pitching Wedge', short: 'PW', maxCarry: 88, launchAngle: 30, spread: 1.8 },
  { id: 'sandWedge', name: 'Sand Wedge', short: 'SW', maxCarry: 60, launchAngle: 34, spread: 1.6 },
  { id: 'putter', name: 'Putter', short: 'PT', maxCarry: 28, launchAngle: 0, spread: 0.9, putter: true }
];

// A putt is a rolling strike, so its speed is derived from the distance it
// has to cover: 100% power rolls about 28 m on a green.
export const PUTT_BASE_SPEED = Math.sqrt(2 * 3.0 * 28); // ~12.96 m/s

function build(club) {
  const launchSpeed = club.putter
    ? PUTT_BASE_SPEED
    : solveSpeedForCarry(club.maxCarry, club.launchAngle);
  return { ...club, launchSpeed, index: -1 };
}

export const CLUBS = CLUB_DEFS.map(build);
CLUBS.forEach((club, i) => {
  club.index = i;
});

export function clubById(id) {
  return CLUBS.find((c) => c.id === id) ?? CLUBS[0];
}

export function clubByIndex(index) {
  return CLUBS[Math.max(0, Math.min(CLUBS.length - 1, index))];
}

/** Expected carry (metres) for a club at a given meter position and zone. */
export function expectedCarry(club, power, zoneOutcome) {
  const mul = zoneOutcome ? zoneOutcome.carryMul : 1;
  return club.maxCarry * Math.max(0, Math.min(1, power)) * mul;
}
