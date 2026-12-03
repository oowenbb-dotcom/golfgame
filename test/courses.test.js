import { describe, it, expect } from 'vitest';
import { COURSES, buildCourse } from '../src/golf/courses.js';
import { buildHole } from '../src/golf/hole.js';
import { CLUBS } from '../src/golf/clubs.js';

describe('courses', () => {
  it('ships three courses of eighteen holes', () => {
    expect(COURSES.length).toBe(3);
    for (const course of COURSES) {
      expect(course.holes.length).toBe(18);
      expect(course.par).toBe(72);
    }
  });

  it('keeps every par list summing to the course par', () => {
    for (const course of COURSES) {
      const total = course.holes.reduce((sum, h) => sum + h.par, 0);
      expect(total, course.name).toBe(course.par);
    }
  });

  it('gives every hole a unique id and a reachable green', () => {
    const ids = new Set();
    for (const course of COURSES) {
      course.holes.forEach((blueprint, i) => {
        const hole = buildHole(course, blueprint, i + 1);
        expect(ids.has(hole.id)).toBe(false);
        ids.add(hole.id);

        const teeToPin = Math.hypot(hole.pin.x - hole.tee.x, hole.pin.z - hole.tee.z);
        expect(teeToPin, `${hole.id} length`).toBeGreaterThan(90);

        expect(hole.terrain.surfaceAt(hole.green.x, hole.green.z)).toBe('green');
        expect(hole.terrain.surfaceAt(hole.green.cup.x, hole.green.cup.z)).toBe('green');
        expect(hole.terrain.surfaceAt(hole.tee.x, hole.tee.z)).toBe('tee');

        // The fairway centre must be fairway, and the corridor must reach the green.
        const mid = hole.terrain.helpers.pointAt(hole.terrain.helpers.totalLength * 0.5);
        expect(hole.terrain.surfaceAt(mid.x, mid.z)).toBe('fairway');
        expect(hole.terrain.surfaceAt(hole.pin.x, hole.pin.z)).toBe('green');

        // Heights must be finite and the green flat enough to putt on.
        expect(Number.isFinite(hole.terrain.heightAt(hole.green.x, hole.green.z))).toBe(true);
        expect(Math.abs(hole.terrain.heightAt(hole.green.x + 2, hole.green.z) - hole.green.height)).toBeLessThan(0.35);
      });
    }
  });

  it('keeps hazards clear of the putting surface', () => {
    for (const course of COURSES) {
      course.holes.forEach((blueprint, i) => {
        const hole = buildHole(course, blueprint, i + 1);
        for (const w of hole.waters) {
          const d = Math.hypot(w.x - hole.green.x, w.z - hole.green.z);
          expect(d, `${hole.id} water over green`).toBeGreaterThan(hole.green.radius);
        }
        for (const b of hole.bunkers) {
          const d = Math.hypot(b.x - hole.green.x, b.z - hole.green.z);
          expect(d, `${hole.id} bunker over green`).toBeGreaterThan(hole.green.radius * 0.9);
        }
      });
    }
  });

  it('builds a complete course object', () => {
    const { course, holes } = buildCourse('seaside-links');
    expect(course.name).toBe('Seaside Links');
    expect(holes.length).toBe(18);
    expect(holes[0].number).toBe(1);
    expect(holes[17].number).toBe(18);
    expect(holes[0].terrain).toBeDefined();
  });
});

describe('clubs', () => {
  it('orders clubs from longest to shortest', () => {
    for (let i = 1; i < CLUBS.length; i += 1) {
      expect(CLUBS[i].maxCarry).toBeLessThanOrEqual(CLUBS[i - 1].maxCarry);
    }
    expect(CLUBS[0].id).toBe('driver');
    expect(CLUBS[CLUBS.length - 1].id).toBe('putter');
  });

  it('gives every club a launch speed', () => {
    for (const club of CLUBS) {
      expect(club.launchSpeed).toBeGreaterThan(4);
      expect(club.spread).toBeGreaterThan(0);
    }
  });
});
