import { clamp01, lerp, smoothstep, dist2d } from '../utils/math.js';

/**
 * Geometry helpers for a fairway corridor (a polyline through the hole).
 */
export function buildCorridorHelpers(corridor) {
  const segs = [];
  let acc = 0;
  for (let i = 0; i < corridor.length - 1; i += 1) {
    const a = corridor[i];
    const b = corridor[i + 1];
    const len = dist2d(a.x, a.z, b.x, b.z);
    segs.push({ a, b, len, start: acc });
    acc += len;
  }
  const totalLength = acc;

  function nearest(x, z) {
    let best = { dist: Infinity, s: 0, px: 0, pz: 0 };
    for (const seg of segs) {
      const dx = seg.b.x - seg.a.x;
      const dz = seg.b.z - seg.a.z;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - seg.a.x) * dx + (z - seg.a.z) * dz) / l2 : 0;
      t = clamp01(t);
      const px = seg.a.x + dx * t;
      const pz = seg.a.z + dz * t;
      const d = dist2d(x, z, px, pz);
      if (d < best.dist) best = { dist: d, s: seg.start + t * seg.len, px, pz };
    }
    return best;
  }

  /** Point and right-hand perpendicular at distance s along the corridor. */
  function pointAt(s) {
    const target = clamp01(s / totalLength) * totalLength;
    let seg = segs[segs.length - 1];
    let t = 0;
    for (const candidate of segs) {
      seg = candidate;
      if (target <= candidate.start + candidate.len) {
        t = candidate.len > 0 ? clamp01((target - candidate.start) / candidate.len) : 0;
        break;
      }
      t = 1;
    }
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const len = Math.hypot(dx, dz) || 1;
    return {
      x: seg.a.x + dx * t,
      z: seg.a.z + dz * t,
      nx: dz / len,
      nz: -dx / len,
      totalLength
    };
  }

  return { segs, totalLength, nearest, pointAt };
}

function ellipseDistance(x, z, w) {
  const dx = x - w.x;
  const dz = z - w.z;
  const c = Math.cos(-w.rot);
  const s = Math.sin(-w.rot);
  const rx = dx * c - dz * s;
  const rz = dx * s + dz * c;
  return Math.hypot(rx / w.rx, rz / w.rz);
}

/**
 * Build the height / surface model for a hole.
 * Pure functions so physics, rendering and tests all agree on the world.
 */
export function createTerrainModel(hole) {
  const { corridor, green, bunkers, waters, slope, mounds, undulation, bounds, tee } = hole;
  const helpers = buildCorridorHelpers(corridor);

  function baseHeight(x, z) {
    let h = slope.x * (x - green.x) + slope.z * (z - green.z);
    h += undulation.amp * Math.sin(x / undulation.fx + hole.phase) * Math.cos(z / undulation.fz - hole.phase);
    for (const m of mounds) {
      const d = dist2d(x, z, m.x, m.z);
      if (d < m.r) h += m.h * smoothstep(1 - d / m.r);
    }
    return h;
  }

  function heightAt(x, z) {
    let h = baseHeight(x, z);
    const dg = dist2d(x, z, green.x, green.z);
    const blend = 1 - smoothstep(clamp01((dg - green.radius) / (green.flatten * 2)));
    h = lerp(h, green.height, blend);
    for (const b of bunkers) {
      const d = dist2d(x, z, b.x, b.z);
      if (d < b.r) h -= b.depth * smoothstep(1 - d / b.r);
    }
    for (const w of waters) {
      const d = ellipseDistance(x, z, w);
      if (d < 1) h = lerp(h, w.bottom, smoothstep(1 - d));
    }
    return h;
  }

  function surfaceAt(x, z) {
    for (const w of waters) if (ellipseDistance(x, z, w) <= 1) return 'water';
    for (const b of bunkers) if (dist2d(x, z, b.x, b.z) <= b.r) return 'sand';
    if (dist2d(x, z, green.x, green.z) <= green.radius) return 'green';
    if (dist2d(x, z, tee.x, tee.z) <= 5.5) return 'tee';
    if (helpers.nearest(x, z).dist <= hole.width / 2) return 'fairway';
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return 'out';
    return 'rough';
  }

  function normalAt(x, z) {
    const e = 0.6;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const nx = -dx;
    const nz = -dz;
    const len = Math.hypot(nx, 1, nz);
    return { x: nx / len, y: 1 / len, z: nz / len };
  }

  return {
    helpers,
    heightAt,
    surfaceAt,
    normalAt,
    baseHeight,
    greenHeight: green.height,
    bounds
  };
}
