import * as THREE from 'three';
import { createStage } from '../render/scene.js';
import { CameraRig } from '../render/camera.js';
import { HoleWorld } from '../render/world.js';
import { Hud, renderScorecard } from '../ui/hud.js';
import { Minimap } from '../ui/minimap.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { COURSES, courseById } from '../golf/courses.js';
import { buildHole } from '../golf/hole.js';
import { CLUBS, clubById } from '../golf/clubs.js';
import { createMeter, METER_CONFIG, ZONE_OUTCOMES } from '../golf/meter.js';
import { buildShot } from '../golf/shot.js';
import { stepBall, createBall, ballSpeed, BALL_RADIUS } from '../golf/physics.js';
import { scorecardTotals, holeLabel, courseResult, formatDiff } from '../golf/scoring.js';
import { clamp, dist2d } from '../utils/math.js';

const SWEET_SPOT_POWER = 0.66;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.stage = createStage(canvas);
    this.rig = new CameraRig(this.stage.camera);
    this.hud = new Hud();
    this.minimap = new Minimap(document.getElementById('minimap'));
    this.audio = new AudioEngine();
    this.meter = createMeter();

    this.state = 'menu';
    this.course = null;
    this.holeIndex = 0;
    this.hole = null;
    this.world = null;
    this.ball = null;
    this.strokes = 0;
    this.scoreRows = [];
    this.aimDeg = 0;
    this.clubId = CLUBS[0].id;
    this.lie = 'tee';
    this.lastLie = { x: 0, z: 0, surface: 'tee' };
    this.preview = null;
    this.previewTimer = 0;
    this.trailTimer = 0;
    this.pendingShot = null;
    this.muted = false;
    this.clock = new THREE.Clock();

    this.hud.buildClubs(CLUBS, (id) => this.selectClub(id));
    this.hud.setMeterZones(METER_CONFIG.greenZone, METER_CONFIG.redZone);
    this.hud.setMeterMode('idle');
    this.hud.setClub(this.clubId);
    this.buildCourseList();

    this.input = new Input(canvas, {
      onKey: (key, e) => this.handleKey(key, e),
      onDrag: (dx) => this.aimBy(dx * 0.22),
      onClick: () => this.primaryAction(),
      onWheel: (delta) => this.rig.zoom(delta * 0.01)
    });

    document.getElementById('btn-play').addEventListener('click', () => {
      this.audio.ensure();
      this.audio.ui();
      this.startCourse(COURSES[0].id);
    });
    document.getElementById('btn-how').addEventListener('click', () => {
      this.audio.ensure();
      document.getElementById('howto').classList.remove('hidden');
    });
    document.getElementById('btn-how-close').addEventListener('click', () => {
      document.getElementById('howto').classList.add('hidden');
    });
    document.getElementById('btn-scorecard').addEventListener('click', () => this.toggleScorecard());
    document.getElementById('btn-scorecard-close').addEventListener('click', () => this.toggleScorecard(false));
    document.getElementById('btn-scorecard-next').addEventListener('click', () => {
      this.toggleScorecard(false);
      if (this.state === 'courseDone') this.backToMenu();
      else this.nextHole();
    });

    this.stage.renderer.setAnimationLoop(() => this.frame());
  }

  // --------------------------------------------------------------- menu
  buildCourseList() {
    const list = document.getElementById('course-list');
    list.innerHTML = '';
    for (const course of COURSES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'course-card';
      card.innerHTML = `<div><h3>${course.name}</h3><p>${course.subtitle}</p></div>
        <div class="course-meta">Par ${course.par}<small>${course.holes.length} holes · ${course.difficulty}</small></div>`;
      card.addEventListener('click', () => {
        this.audio.ensure();
        this.audio.ui();
        this.startCourse(course.id);
      });
      list.appendChild(card);
    }
  }

  backToMenu() {
    this.state = 'menu';
    document.getElementById('menu').classList.remove('hidden');
    this.hud.show(false);
    if (this.world) {
      this.stage.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
  }

  // ------------------------------------------------------------- course
  startCourse(courseId) {
    this.course = courseById(courseId);
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('scorecard').classList.add('hidden');
    this.hud.show(true);
    this.scoreRows = this.course.holes.map((b) => ({ par: b.par, strokes: 0, name: b.name }));
    this.holeIndex = 0;
    this.startHole();
  }

  startHole() {
    const blueprint = this.course.holes[this.holeIndex];
    this.hole = buildHole(this.course, blueprint, this.holeIndex + 1);
    this.stage.applyTheme(this.course.theme);

    if (this.world) {
      this.stage.scene.remove(this.world.group);
      this.world.dispose();
    }
    this.world = new HoleWorld(this.hole, this.course.theme, this.stage.quality);
    this.stage.scene.add(this.world.group);

    const tee = this.hole.tee;
    const teeY = this.hole.terrain.heightAt(tee.x, tee.z);
    this.ball = createBall(tee.x, teeY + BALL_RADIUS, tee.z);
    this.ball.onGround = true;
    this.ball.resting = false;
    this.ball.surface = 'tee';
    this.strokes = 0;
    this.lie = 'tee';
    this.lastLie = { x: tee.x, z: tee.z, surface: 'tee' };

    this.aimDeg = this.angleTo(tee.x, tee.z, this.hole.green.cup.x, this.hole.green.cup.z);
    this.selectClub(this.autoClubFor(dist2d(tee.x, tee.z, this.hole.green.cup.x, this.hole.green.cup.z), false));
    this.meter.reset();
    this.hud.setMeterMode('idle');
    this.hud.resetMeterNeedle();
    this.hud.setHole(this.hole);
    this.hud.setStrokes(0);
    this.hud.setScore(0, 0);
    this.world.resetTrail();
    this.world.setBall(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
    this.rig.reset();
    this.state = 'aiming';
    this.updateHud();
    this.hud.toast(`Hole ${this.hole.number} - Par ${this.hole.par} - ${this.hole.name}`, 'gold');
  }

  nextHole() {
    if (this.holeIndex + 1 < this.course.holes.length) {
      this.holeIndex += 1;
      this.startHole();
    } else {
      this.finishCourse();
    }
  }

  finishCourse() {
    this.state = 'courseDone';
    const totals = this.scoreTotals();
    const result = courseResult(totals.diff);
    this.showScorecard(true);
    document.getElementById('scorecard-title').textContent = `${this.course.name} - ${result.title}`;
    document.getElementById('btn-scorecard-next').textContent = 'Main menu';
    this.hud.toast(`${result.title} - ${totals.strokes} strokes (${formatDiff(totals.diff)})`, 'gold');
    this.audio.applause();
  }

  scoreTotals() {
    return scorecardTotals(this.scoreRows);
  }

  /** Totals for the holes actually played - the running "to par" figure. */
  playedTotals() {
    const played = this.scoreRows.filter((row) => row.strokes > 0);
    if (!played.length) return { strokes: 0, par: 0, diff: 0 };
    return scorecardTotals(played);
  }

  showScorecard(open) {
    const overlay = document.getElementById('scorecard');
    if (open === undefined) open = overlay.classList.contains('hidden');
    if (open) {
      const totals = this.scoreTotals();
      document.getElementById('scorecard-title').textContent = `${this.course ? this.course.name : 'Scorecard'}`;
      document.getElementById('btn-scorecard-next').textContent = 'Next hole';
      renderScorecard(document.getElementById('scorecard-body'), this.scoreRows, this.course ?? { name: '' }, totals);
      overlay.classList.remove('hidden');
    } else {
      overlay.classList.add('hidden');
    }
  }

  toggleScorecard(force) {
    if (!this.course) return;
    const overlay = document.getElementById('scorecard');
    const open = force ?? overlay.classList.contains('hidden');
    if (open && this.state !== 'courseDone') {
      const totals = this.scoreTotals();
      document.getElementById('scorecard-title').textContent = `${this.course.name} - Scorecard`;
      document.getElementById('btn-scorecard-next').textContent = 'Close';
      renderScorecard(document.getElementById('scorecard-body'), this.scoreRows, this.course, totals);
    }
    overlay.classList.toggle('hidden', !open);
  }

  // ------------------------------------------------------------ controls
  handleKey(key, e) {
    this.audio.ensure();
    if (key === 'escape') {
      if (!document.getElementById('howto').classList.contains('hidden')) {
        document.getElementById('howto').classList.add('hidden');
        return;
      }
      if (!document.getElementById('scorecard').classList.contains('hidden')) {
        this.toggleScorecard(false);
        return;
      }
      if (this.state !== 'menu') this.backToMenu();
      return;
    }
    if (key === 'm') {
      this.muted = this.audio.toggleMute();
      this.hud.toast(this.muted ? 'Sound off' : 'Sound on');
      return;
    }
    if (key === 'c') {
      const mode = this.rig.toggleMode();
      this.hud.toast(`Camera: ${mode}`);
      return;
    }
    if (key >= '1' && key <= '8') {
      const club = CLUBS[Number(key) - 1];
      if (club) this.selectClub(club.id);
      return;
    }
    if (key === 'tab') {
      e?.preventDefault?.();
      const i = CLUBS.findIndex((c) => c.id === this.clubId);
      this.selectClub(CLUBS[(i + 1) % CLUBS.length].id);
      return;
    }
    if (key === 'w' || key === 'arrowup') {
      this.rig.zoom(-1.4);
      return;
    }
    if (key === 's' || key === 'arrowdown') {
      this.rig.zoom(1.4);
      return;
    }
    if (key === 'arrowleft' || key === 'a') {
      this.aimBy(-1.6);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      this.aimBy(1.6);
      return;
    }
    if (key === ' ') {
      this.primaryAction();
    }
  }

  aimBy(deltaDeg) {
    if (this.state !== 'aiming') return;
    this.aimDeg = (this.aimDeg + deltaDeg + 360) % 360;
    this.previewTimer = 0;
  }

  selectClub(id) {
    this.clubId = id;
    this.hud.setClub(id);
    this.previewTimer = 0;
  }

  autoClubFor(distance, onGreen) {
    if (onGreen) return 'putter';
    const sorted = CLUBS.filter((c) => !c.putter).sort((a, b) => b.maxCarry - a.maxCarry);
    const found = sorted.find((c) => c.maxCarry * 0.98 >= distance);
    return (found ?? sorted[sorted.length - 1]).id;
  }

  angleTo(fromX, fromZ, toX, toZ) {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    return (Math.atan2(dx, dz) * 180) / Math.PI;
  }

  /** Space / click: start the meter, lock the power, or advance the hole. */
  primaryAction() {
    this.audio.ensure();
    if (this.state === 'aiming') {
      this.audio.swing();
      this.meter.start();
      this.state = 'meter';
      this.hud.setMeterMode('running');
      return;
    }
    if (this.state === 'meter') {
      const result = this.meter.lock();
      if (!result) return;
      this.hud.showMeterResult(result);
      this.strike(result);
      return;
    }
    if (this.state === 'holeDone') {
      this.nextHole();
      return;
    }
  }

  // ---------------------------------------------------------------- shot
  strike(result) {
    const club = clubById(this.clubId);
    const outcome = result.outcome;
    const shot = buildShot({
      club,
      power: result.position,
      outcome,
      aimAngleDeg: this.aimDeg,
      lie: this.lie,
      rng: Math.random
    });

    this.strokes += 1;
    this.hud.setStrokes(this.strokes);
    this.lastLie = { x: this.ball.pos.x, z: this.ball.pos.z, surface: this.lie };

    const ball = shot.ball;
    ball.pos.x = this.ball.pos.x;
    ball.pos.z = this.ball.pos.z;
    ball.pos.y = this.hole.terrain.heightAt(ball.pos.x, ball.pos.z) + BALL_RADIUS;
    this.ball = ball;

    this.world.resetTrail();
    this.world.setBall(ball.pos.x, ball.pos.y, ball.pos.z);
    this.audio.hit(result.position);
    this.state = 'flight';
    this.trailTimer = 0;

    if (outcome.id === 'pure') {
      this.hud.toast(`PURE - ${club.name} - ${Math.round(result.position * 100)}%`, 'good');
    } else if (outcome.id === 'wild') {
      this.hud.toast(`WILD! ${club.name} - ${Math.round(result.position * 100)}%`, 'bad');
      this.rig.addShake(0.55);
    } else {
      this.hud.toast(`${club.name} - ${Math.round(result.position * 100)}%`);
    }
    this.updateHud();
  }

  env(rng = Math.random) {
    const wind = this.hole.wind;
    const rad = (wind.dirDeg * Math.PI) / 180;
    return {
      heightAt: (x, z) => this.hole.terrain.heightAt(x, z),
      surfaceAt: (x, z) => this.hole.terrain.surfaceAt(x, z),
      normalAt: (x, z) => this.hole.terrain.normalAt(x, z),
      wind: { x: Math.sin(rad) * wind.speed, z: Math.cos(rad) * wind.speed },
      cup: this.hole.green.cup,
      rng
    };
  }

  stepPhysics(dt) {
    const sub = 4;
    const h = dt / sub;
    const env = this.env();
    for (let i = 0; i < sub; i += 1) {
      const events = stepBall(this.ball, h, env);
      for (const ev of events) this.handleEvent(ev);
      if (this.ball.resting) break;
    }
  }

  handleEvent(ev) {
    switch (ev.type) {
      case 'bounce':
        this.audio.bounce();
        if (ev.speed > 14) this.rig.addShake(0.3);
        break;
      case 'water':
        this.audio.splash();
        this.audio.penalty();
        this.penaltyStroke('Water hazard');
        break;
      case 'lipOut':
        this.hud.toast('Lipped out!', 'bad');
        this.audio.penalty();
        break;
      case 'holed':
        this.audio.holed();
        this.audio.applause();
        this.world.setBall(this.ball.pos.x, this.hole.terrain.heightAt(this.ball.pos.x, this.ball.pos.z) + BALL_RADIUS, this.ball.pos.z);
        this.completeHole();
        break;
      case 'rest':
        this.onBallRest();
        break;
      default:
        break;
    }
  }

  penaltyStroke(message) {
    this.strokes += 1;
    this.hud.setStrokes(this.strokes);
    this.hud.toast(`${message} - 1 penalty stroke`, 'bad');
    const lie = this.lastLie;
    const y = this.hole.terrain.heightAt(lie.x, lie.z);
    this.ball = createBall(lie.x, y + BALL_RADIUS, lie.z);
    this.ball.onGround = true;
    this.ball.resting = false;
    this.ball.surface = lie.surface;
    this.lie = lie.surface;
    this.world.setBall(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
    this.state = 'aiming';
    this.meter.reset();
    this.hud.setMeterMode('idle');
    this.hud.resetMeterNeedle();
    this.updateHud();
  }

  onBallRest() {
    if (this.state !== 'flight') return;
    const surface = this.ball.surface;
    if (surface === 'out') {
      this.penaltyStroke('Out of bounds');
      return;
    }
    this.lie = surface;
    const cup = this.hole.green.cup;
    const distance = dist2d(this.ball.pos.x, this.ball.pos.z, cup.x, cup.z);
    this.state = 'aiming';
    this.meter.reset();
    this.hud.setMeterMode('idle');
    this.hud.resetMeterNeedle();
    this.selectClub(this.autoClubFor(distance, surface === 'green'));
    this.updateHud();
    if (surface === 'sand') this.hud.toast('Ball in the bunker - it will come out slowly', 'bad');
    if (surface === 'rough') this.hud.toast('Ball in the rough');
  }

  completeHole() {
    this.scoreRows[this.holeIndex].strokes = this.strokes;
    const label = holeLabel(this.strokes, this.hole.par);
    const tone = this.strokes < this.hole.par ? 'good' : this.strokes > this.hole.par ? 'bad' : 'gold';
    this.hud.toast(`${label}!`, tone);
    this.state = 'holeDone';
    this.hud.setMeterMode('idle');
    this.hud.setAimHelp('Press <b>SPACE</b> or click for the next hole');
    const totals = this.playedTotals();
    this.hud.setScore(totals.strokes, totals.diff);
  }

  // ----------------------------------------------------------------- hud
  updateHud() {
    if (!this.hole) return;
    const cup = this.hole.green.cup;
    const distance = dist2d(this.ball.pos.x, this.ball.pos.z, cup.x, cup.z);
    const onGreen = this.hole.terrain.surfaceAt(this.ball.pos.x, this.ball.pos.z) === 'green';
    this.hud.setTarget(distance, onGreen ? 'To cup' : 'To pin');
    this.hud.setWind(this.hole.wind, this.aimDeg);
  }

  computePreview() {
    const club = clubById(this.clubId);
    const shot = buildShot({
      club,
      power: SWEET_SPOT_POWER,
      outcome: ZONE_OUTCOMES.pure,
      aimAngleDeg: this.aimDeg,
      lie: this.lie,
      rng: () => 0.5
    });
    const ball = shot.ball;
    ball.pos.x = this.ball.pos.x;
    ball.pos.z = this.ball.pos.z;
    ball.pos.y = this.hole.terrain.heightAt(ball.pos.x, ball.pos.z) + BALL_RADIUS;
    const env = this.env(() => 0.5);
    const dt = 1 / 60;
    let t = 0;
    while (t < 22 && !ball.resting && !ball.holed) {
      stepBall(ball, dt, env);
      t += dt;
    }
    return { x: ball.pos.x, z: ball.pos.z };
  }

  // --------------------------------------------------------------- frame
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.update(dt);
    this.stage.renderer.render(this.stage.scene, this.stage.camera);
  }

  update(dt) {
    if (!this.hole || this.state === 'menu' || this.state === 'courseDone') {
      if (this.world) this.world.update(dt);
      return;
    }

    if (this.state === 'meter') {
      this.meter.tick(dt);
      this.hud.setMeterPosition(this.meter.position);
    }

    if (this.state === 'flight') {
      this.stepPhysics(dt);
      this.world.setBall(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
      this.trailTimer += dt;
      if (this.trailTimer > 0.035) {
        this.trailTimer = 0;
        this.world.pushTrail(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
      }
      this.stage.updateSun(this.ball.pos);
    }

    if (this.state === 'aiming') {
      this.previewTimer -= dt;
      if (this.previewTimer <= 0) {
        this.previewTimer = 0.12;
        this.preview = this.computePreview();
        this.world.setPreview(this.preview);
      }
      this.world.setAim(this.ball.pos, this.aimDeg, 70);
      this.updateHud();
      this.stage.updateSun(this.ball.pos);
    }

    if (this.state === 'holeDone') {
      this.stage.updateSun(this.ball.pos);
    }

    this.world.update(dt);

    const flying = this.state === 'flight';
    this.rig.update(dt, this.ball.pos, this.aimDeg, flying ? this.ball.vel : null);

    this.minimap.draw(this.hole, this.ball.pos, this.aimDeg);
  }
}
