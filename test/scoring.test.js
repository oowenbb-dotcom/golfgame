import { describe, it, expect } from 'vitest';
import { holeLabel, formatDiff, scorecardTotals, courseResult } from '../src/golf/scoring.js';

describe('scoring', () => {
  it('names the result of a hole', () => {
    expect(holeLabel(1, 4)).toBe('Hole in one!');
    expect(holeLabel(2, 5)).toBe('Albatross');
    expect(holeLabel(3, 5)).toBe('Eagle');
    expect(holeLabel(4, 5)).toBe('Birdie');
    expect(holeLabel(4, 4)).toBe('Par');
    expect(holeLabel(5, 4)).toBe('Bogey');
    expect(holeLabel(6, 4)).toBe('Double bogey');
    expect(holeLabel(7, 5)).toBe('Double bogey');
    expect(holeLabel(8, 4)).toBe('+4');
  });

  it('formats the score against par', () => {
    expect(formatDiff(0)).toBe('E');
    expect(formatDiff(3)).toBe('+3');
    expect(formatDiff(-2)).toBe('-2');
  });

  it('totals a scorecard', () => {
    const totals = scorecardTotals([
      { par: 4, strokes: 3 },
      { par: 3, strokes: 3 },
      { par: 5, strokes: 6 }
    ]);
    expect(totals.strokes).toBe(12);
    expect(totals.par).toBe(12);
    expect(totals.diff).toBe(0);
  });

  it('describes the round', () => {
    expect(courseResult(-6).tone).toBe('gold');
    expect(courseResult(-4).tone).toBe('good');
    expect(courseResult(-1).title).toBe('Under Par!');
    expect(courseResult(0).title).toBe('Level Par');
    expect(courseResult(9).tone).toBe('bad');
  });
});
