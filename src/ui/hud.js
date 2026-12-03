import { formatDiff, holeLabel } from '../golf/scoring.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hud: $('hud'),
      holeCourse: $('hole-course'),
      holeNumber: $('hole-number'),
      holePar: $('hole-par'),
      holeStrokes: $('hole-strokes'),
      targetDistance: $('target-distance'),
      targetLabel: $('target-label'),
      windArrow: $('wind-arrow'),
      windSpeed: $('wind-speed'),
      windDetail: $('wind-detail'),
      scoreTotal: $('score-total'),
      scorePar: $('score-par'),
      clubGrid: $('club-grid'),
      meter: $('meter'),
      meterNeedle: $('meter-needle'),
      meterGreen: $('meter-green'),
      meterRed: $('meter-red'),
      meterStatus: $('meter-status'),
      meterPercent: $('meter-percent'),
      toastStack: $('toast-stack'),
      aimHelp: $('aim-help')
    };
    this.clubButtons = new Map();
  }

  show(on) {
    this.el.hud.classList.toggle('hidden', !on);
  }

  setHole(hole) {
    this.el.holeCourse.textContent = hole.courseName;
    this.el.holeNumber.textContent = String(hole.number);
    this.el.holePar.textContent = String(hole.par);
    this.el.holeStrokes.textContent = '0';
  }

  setStrokes(n) {
    this.el.holeStrokes.textContent = String(n);
  }

  setScore(strokes, diff) {
    this.el.scoreTotal.textContent = String(strokes);
    this.el.scorePar.textContent = formatDiff(diff);
    this.el.scorePar.className = diff < 0 ? 'under' : diff > 0 ? 'over' : '';
  }

  setTarget(distance, label) {
    this.el.targetDistance.textContent = `${Math.round(distance)} m`;
    this.el.targetLabel.textContent = label;
  }

  setWind(wind, aimDeg) {
    const speed = wind.speed;
    this.el.windSpeed.textContent = `${speed.toFixed(1)} m/s`;
    const rad = (aimDeg * Math.PI) / 180;
    const wx = Math.sin((wind.dirDeg * Math.PI) / 180) * speed;
    const wz = Math.cos((wind.dirDeg * Math.PI) / 180) * speed;
    const ax = Math.sin(rad);
    const az = Math.cos(rad);
    const along = wx * ax + wz * az;   // positive = helping
    const cross = wx * az - wz * ax;   // positive = from the right
    const rel = ((wind.dirDeg - aimDeg) % 360 + 360) % 360;
    this.el.windArrow.style.transform = `rotate(${rel}deg)`;
    this.el.windArrow.textContent = '↑';
    if (Math.abs(along) < 0.6) {
      this.el.windDetail.textContent = speed < 0.3 ? 'calm' : `cross ${Math.abs(cross).toFixed(1)}`;
    } else if (along > 0) {
      this.el.windDetail.textContent = `helping ${along.toFixed(1)}`;
    } else {
      this.el.windDetail.textContent = `into ${Math.abs(along).toFixed(1)}`;
    }
  }

  buildClubs(clubs, onSelect) {
    this.el.clubGrid.innerHTML = '';
    this.clubButtons.clear();
    clubs.forEach((club, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'club-btn';
      btn.innerHTML = `<span class="club-short">${club.short}</span><span class="club-dist">${club.maxCarry}m</span><span class="club-key">${i + 1}</span>`;
      btn.title = `${club.name} - about ${club.maxCarry} m`;
      btn.addEventListener('click', () => onSelect(club.id));
      this.el.clubGrid.appendChild(btn);
      this.clubButtons.set(club.id, btn);
    });
  }

  setClub(id) {
    for (const [clubId, btn] of this.clubButtons) {
      btn.classList.toggle('active', clubId === id);
    }
  }

  setMeterZones(greenZone, redZone) {
    this.el.meterGreen.style.left = `${greenZone[0] * 100}%`;
    this.el.meterGreen.style.width = `${(greenZone[1] - greenZone[0]) * 100}%`;
    this.el.meterRed.style.left = `${redZone[0] * 100}%`;
    this.el.meterRed.style.width = `${(redZone[1] - redZone[0]) * 100}%`;
  }

  setMeterMode(mode) {
    this.el.meter.dataset.mode = mode;
    if (mode === 'idle') {
      this.el.meterStatus.innerHTML = 'Press <b>SPACE</b> or click to start the power meter';
      this.el.meterPercent.textContent = '';
      this.el.meterNeedle.style.left = '0%';
      this.el.meterNeedle.style.opacity = '0.35';
    } else if (mode === 'running') {
      this.el.meterStatus.innerHTML = 'Click again to lock the power';
      this.el.meterNeedle.style.opacity = '1';
    }
  }

  setMeterPosition(p) {
    this.el.meterNeedle.style.left = `${Math.max(0, Math.min(1, p)) * 100}%`;
    this.el.meterPercent.textContent = `${Math.round(p * 100)}%`;
  }

  showMeterResult(result) {
    const outcome = result.outcome;
    this.el.meter.dataset.mode = 'locked';
    this.el.meterStatus.innerHTML = `<b style="color:${outcome.color}">${outcome.label}</b> - ${outcome.message}`;
    this.el.meterNeedle.style.background = outcome.color;
    this.el.meterNeedle.style.opacity = '1';
  }

  resetMeterNeedle() {
    this.el.meterNeedle.style.background = '#ffffff';
  }

  toast(message, tone = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = message;
    this.el.toastStack.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 400);
    }, 2100);
  }

  setAimHelp(text) {
    this.el.aimHelp.innerHTML = text;
  }
}

export function renderScorecard(container, rows, course, totals, { showTotals = true } = {}) {
  const head = '<tr><th>Hole</th><th>Par</th><th>Score</th><th>Result</th></tr>';
  const body = rows.map((row, i) => `<tr>
      <td>${i + 1}. ${row.name}</td>
      <td>${row.par}</td>
      <td class="${row.strokes === 0 ? 'muted' : ''}">${row.strokes === 0 ? '-' : row.strokes}</td>
      <td>${row.strokes === 0 ? '' : holeLabel(row.strokes, row.par)}</td>
    </tr>`).join('');
  const totalsRow = showTotals
    ? `<tr class="totals"><td>Total</td><td>${totals.par}</td><td>${totals.strokes}</td><td>${formatDiff(totals.diff)}</td></tr>`
    : '';
  container.innerHTML = `<table class="card-table"><thead>${head}</thead><tbody>${body}${totalsRow}</tbody></table>
    <p class="card-course">${course.name}</p>`;
}
