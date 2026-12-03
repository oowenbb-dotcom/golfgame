import { createRng, hashSeed } from '../utils/rng.js';
import { buildCorridorHelpers, createTerrainModel } from './terrain.js';
import { dist2d } from '../utils/math.js';

/**
 * Turn a course blueprint into a fully specified, playable hole.
 *
 * Blueprint fields:
 *   name, par, length (m), shape (straight|left|right|sharp),
 *   bunkers (count), water (none|side|front|both), trees (light|medium|dense)
 */
export function buildHole(course, blueprint, number) {
  const rng = createRng(hashSeed(`${course.id}:${number}`));
  const { name, par, length, shape, bunkers = 2, water = 'none', treeDensity = 'medium' } = blueprint;
  const width = par === 3 ? 22 : par === 4 ? 30 : 34;

  // ---- fairway corridor -------------------------------------------------
  const bend = length * 0.15;
  let corridor;
  let pin;
  switch (shape) {
    case 'right':
      corridor = [
        { x: 0, z: 0 },
        { x: 0, z: length * 0.42 },
        { x: bend, z: length * 0.42 },
        { x: bend, z: length }
      ];
      pin = { x: bend, z: length };
      break;
    case 'left':
      corridor = [
        { x: 0, z: 0 },
        { x: 0, z: length * 0.42 },
        { x: -bend, z: length * 0.42 },
        { x: -bend, z: length }
      ];
      pin = { x: -bend, z: length };
      break;
    case 'sharp':
      corridor = [
        { x: 0, z: 0 },
        { x: 0, z: length * 0.5 },
        { x: bend * 1.15, z: length * 0.5 },
        { x: bend * 1.15, z: length * 0.76 },
        { x: 0, z: length }
      ];
      pin = { x: 0, z: length };
      break;
    default:
      corridor = [
        { x: 0, z: 0 },
        { x: 0, z: length }
      ];
      pin = { x: 0, z: length };
  }

  const helpers = buildCorridorHelpers(corridor);
  const tee = { x: 0, z: -6 };

  // ---- green ------------------------------------------------------------
  const greenRadius = par === 3 ? 5.6 + rng.next() * 1.2 : 6.4 + rng.next() * 1.8;
  const green = {
    x: pin.x,
    z: pin.z,
    radius: greenRadius,
    flatten: 5.5,
    height: 0,
    cup: { x: pin.x + (rng.next() - 0.5) * greenRadius * 0.35, z: pin.z + (rng.next() - 0.5) * greenRadius * 0.35 }
  };

  // ---- terrain shape ----------------------------------------------------
  const slope = {
    x: (rng.next() - 0.5) * 0.05,
    z: (rng.next() - 0.5) * 0.03
  };
  const undulation = { amp: 0.8 + rng.next() * 0.9, fx: 38 + rng.next() * 18, fz: 44 + rng.next() * 26 };
  const phase = rng.next() * Math.PI * 2;
  const moundCount = 1 + Math.floor(rng.next() * 3);
  const mounds = [];
  for (let i = 0; i < moundCount; i += 1) {
    const s = helpers.totalLength * (0.2 + rng.next() * 0.6);
    const p = helpers.pointAt(s);
    const side = rng.next() < 0.5 ? -1 : 1;
    mounds.push({
      x: p.x + p.nx * side * (width * 0.55 + 8 + rng.next() * 14),
      z: p.z + p.nz * side * (width * 0.55 + 8 + rng.next() * 14),
      r: 9 + rng.next() * 12,
      h: 1.2 + rng.next() * 2.4
    });
  }

  // ---- bunkers ----------------------------------------------------------
  const bunkerList = [];
  const greenBunkers = Math.max(1, bunkers - 1);
  for (let i = 0; i < greenBunkers; i += 1) {
    const ang = (i / greenBunkers) * Math.PI * 2 + rng.next() * 0.9;
    const d = greenRadius * (1.35 + rng.next() * 0.55);
    bunkerList.push({
      x: green.x + Math.cos(ang) * d,
      z: green.z + Math.sin(ang) * d,
      r: 3.2 + rng.next() * 2.8,
      depth: 0.55 + rng.next() * 0.35
    });
  }
  if (bunkers > 1) {
    const s = helpers.totalLength * (0.3 + rng.next() * 0.4);
    const p = helpers.pointAt(s);
    const side = rng.next() < 0.5 ? -1 : 1;
    bunkerList.push({
      x: p.x + p.nx * side * (width * 0.42 + 2 + rng.next() * 6),
      z: p.z + p.nz * side * (width * 0.42 + 2 + rng.next() * 6),
      r: 3.4 + rng.next() * 2.4,
      depth: 0.5 + rng.next() * 0.3
    });
  }

  // ---- water ------------------------------------------------------------
  const waterList = [];
  const addWater = (x, z, rx, rz, rot) => {
    const item = { x, z, rx, rz, rot, level: 0, bottom: 0 };
    waterList.push(item);
  };
  if (water === 'side' || water === 'both') {
    const s = helpers.totalLength * (0.25 + rng.next() * 0.45);
    const p = helpers.pointAt(s);
    const side = rng.next() < 0.5 ? -1 : 1;
    addWater(
      p.x + p.nx * side * (width * 0.5 + 12 + rng.next() * 10),
      p.z + p.nz * side * (width * 0.5 + 12 + rng.next() * 10),
      11 + rng.next() * 9,
      8 + rng.next() * 7,
      rng.next() * Math.PI
    );
  }
  if (water === 'front' || water === 'both') {
    const ang = rng.next() * Math.PI * 2;
    addWater(
      green.x + Math.cos(ang) * (greenRadius + 13 + rng.next() * 7),
      green.z + Math.sin(ang) * (greenRadius + 13 + rng.next() * 7),
      9 + rng.next() * 6,
      7 + rng.next() * 5,
      rng.next() * Math.PI
    );
  }

  // ---- trees & rocks ----------------------------------------------------
  const treeCount = treeDensity === 'dense' ? 90 : treeDensity === 'medium' ? 45 : 20;
  const trees = [];
  const rocks = [];
  let attempts = 0;
  while (trees.length < treeCount && attempts < treeCount * 30) {
    attempts += 1;
    const s = rng.next() * helpers.totalLength;
    const p = helpers.pointAt(s);
    const side = rng.next() < 0.5 ? -1 : 1;
    const off = width * 0.5 + 3 + rng.next() * 26;
    const x = p.x + p.nx * side * off;
    const z = p.z + p.nz * side * off;
    if (Math.abs(x) > 260 || z < -20 || z > length + 60) continue;
    if (dist2d(x, z, green.x, green.z) < greenRadius + 4) continue;
    if (bunkerList.some((b) => dist2d(x, z, b.x, b.z) < b.r + 2)) continue;
    if (waterList.some((w) => Math.hypot((x - w.x) / w.rx, (z - w.z) / w.rz) < 1.3)) continue;
    trees.push({ x, z, scale: 0.75 + rng.next() * 0.7, kind: rng.next() < 0.25 ? 'pine' : 'broad' });
  }
  const rockCount = treeDensity === 'dense' ? 26 : 12;
  for (let i = 0; i < rockCount; i += 1) {
    const s = rng.next() * helpers.totalLength;
    const p = helpers.pointAt(s);
    const side = rng.next() < 0.5 ? -1 : 1;
    const off = width * 0.5 + 6 + rng.next() * 20;
    rocks.push({
      x: p.x + p.nx * side * off,
      z: p.z + p.nz * side * off,
      scale: 0.6 + rng.next() * 0.9
    });
  }

  const minX = Math.min(...corridor.map((c) => c.x)) - width / 2 - 30;
  const maxX = Math.max(...corridor.map((c) => c.x)) + width / 2 + 30;
  const bounds = { minX, maxX, minZ: -35, maxZ: length + 65 };

  const hole = {
    id: `${course.id}-${number}`,
    courseId: course.id,
    courseName: course.name,
    number,
    name,
    par,
    length,
    shape,
    width,
    corridor,
    tee,
    pin,
    green,
    bunkers: bunkerList,
    waters: waterList,
    trees,
    rocks,
    mounds,
    slope,
    undulation,
    phase,
    bounds,
    wind: {
      speed: course.windRange[0] + rng.next() * (course.windRange[1] - course.windRange[0]),
      dirDeg: rng.next() * 360
    }
  };

  // The green sits at a fixed elevation, so its height is sampled from the
  // surrounding terrain before the flattening is applied.
  const probe = { ...hole, green: { ...green, height: 0 } };
  const model = createTerrainModel(probe);
  green.height = model.baseHeight(green.x, green.z);
  for (const w of waterList) {
    w.level = model.baseHeight(w.x, w.z) - 0.8;
    w.bottom = w.level - 0.9;
  }

  hole.terrain = createTerrainModel(hole);
  return hole;
}
