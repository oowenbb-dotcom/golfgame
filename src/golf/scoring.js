export const SCORE_NAMES = [
  'Albatross', 'Eagle', 'Birdie', 'Par', 'Bogey',
  'Double Bogey', 'Triple Bogey', '+4', '+5', '+6'
];

export function holeLabel(strokes, par) {
  if (strokes === 1) return 'Hole in one!';
  const diff = strokes - par;
  if (diff <= -3) return 'Albatross';
  if (diff === -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double bogey';
  if (diff === 3) return 'Triple bogey';
  return '+' + diff;
}

export function formatDiff(diff) {
  if (diff === 0) return 'E';
  return diff > 0 ? '+' + diff : String(diff);
}

export function scorecardTotals(rows) {
  let strokes = 0;
  let par = 0;
  for (const row of rows) {
    strokes += row.strokes;
    par += row.par;
  }
  return { strokes, par, diff: strokes - par };
}

export function courseResult(diff) {
  if (diff <= -5) return { title: 'Course Record!', tone: 'gold' };
  if (diff < 0) return { title: 'Under Par!', tone: 'good' };
  if (diff === 0) return { title: 'Level Par', tone: 'even' };
  if (diff <= 5) return { title: 'Over Par', tone: 'ok' };
  return { title: 'Rough Round', tone: 'bad' };
}
