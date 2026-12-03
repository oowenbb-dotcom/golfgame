/**
 * Headless smoke test.
 *
 * Serves dist/ over a local HTTP server, drives the game in headless
 * Chromium and fails if the page logs an error or the core loop misbehaves.
 *
 * The game simulation is fast-forwarded through the public update() hook so
 * the test does not depend on the (very slow) software renderer's frame rate.
 *
 *   npm run build && npm run smoke
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Playwright is an optional dev tool. Resolve it from the local install or a
// global one, and skip the run gracefully when it is not available.
const require = createRequire(import.meta.url);
let chromium = null;
try {
  ({ chromium } = require('playwright'));
} catch (err) {
  try {
    ({ chromium } = await import('playwright'));
  } catch (err2) {
    console.log('SKIP: playwright is not installed. Run "npx playwright install chromium" to enable this check.');
    process.exit(0);
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'dist');
const shots = path.resolve(here, '..', 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function serve() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent((req.url || '/').split('?')[0]);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const failures = [];
function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`);
  if (!ok) failures.push(name);
  return ok;
}

const { server, port } = await serve();
const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-sandbox'
  ]
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });

const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

/** Advance the simulation without waiting for the renderer. */
const fastForward = (seconds) =>
  page.evaluate((s) => {
    const g = window.__golf;
    const steps = Math.ceil(s / 0.02);
    for (let i = 0; i < steps; i += 1) g.update(0.02);
    return g.state;
  }, seconds);

try {
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__golf, null, { timeout: 60000 });
  check('game boots and exposes the game object', true);

  const webgl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  });
  check('webgl available in the test browser', webgl);

  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(shots, '01-title.png'), timeout: 120000 });

  // --- start a course -------------------------------------------------
  await page.click('#btn-play');
  await page.waitForTimeout(600);
  const afterPlay = await page.evaluate(() => ({
    state: window.__golf.state,
    hole: window.__golf.hole?.number,
    par: window.__golf.hole?.par,
    hudVisible: !document.getElementById('hud').classList.contains('hidden')
  }));
  check('course starts and the HUD appears', afterPlay.hudVisible && afterPlay.state === 'aiming', JSON.stringify(afterPlay));
  await page.screenshot({ path: path.join(shots, '02-hole.png'), timeout: 120000 });

  // --- take a shot ----------------------------------------------------
  const before = await page.evaluate(() => ({ ...window.__golf.ball.pos }));
  await page.keyboard.press('Space');           // start the meter
  await page.waitForTimeout(250);
  const meterState = await page.evaluate(() => window.__golf.state);
  check('space starts the power meter', meterState === 'meter', meterState);
  await page.screenshot({ path: path.join(shots, '03-meter.png'), timeout: 120000 });

  await page.keyboard.press('Space');           // lock the power
  await page.waitForTimeout(200);
  const afterLock = await page.evaluate(() => ({ state: window.__golf.state, strokes: window.__golf.strokes }));
  check('a locked meter fires the shot', afterLock.state === 'flight' && afterLock.strokes === 1, JSON.stringify(afterLock));

  const stateAfterFlight = await fastForward(14);
  const after = await page.evaluate(() => ({ state: window.__golf.state, pos: { ...window.__golf.ball.pos } }));
  const moved = Math.hypot(after.pos.x - before.x, after.pos.z - before.z);
  check('the ball actually travels', moved > 20, `moved ${moved.toFixed(1)} m, state ${stateAfterFlight}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shots, '05-landed.png'), timeout: 120000 });

  // --- club switching and camera --------------------------------------
  await page.keyboard.press('5');
  const club = await page.evaluate(() => window.__golf.clubId);
  check('number keys switch clubs', club === 'nineIron', club);
  await page.keyboard.press('c');
  const cam = await page.evaluate(() => window.__golf.rig.mode);
  check('c toggles the camera', cam === 'top', cam);
  await page.keyboard.press('c');

  // --- scorecard overlay ----------------------------------------------
  await page.click('#btn-scorecard');
  await page.waitForTimeout(250);
  const cardOpen = await page.isVisible('#scorecard');
  check('the scorecard opens', cardOpen);
  await page.screenshot({ path: path.join(shots, '06-scorecard.png'), timeout: 120000 });
  await page.click('#btn-scorecard-close');

  // --- hole out and move on -------------------------------------------
  const holed = await page.evaluate(() => {
    const g = window.__golf;
    const cup = g.hole.green.cup;
    const b = g.ball;
    b.pos.x = cup.x - 0.3;
    b.pos.z = cup.z;
    b.pos.y = g.hole.terrain.heightAt(b.pos.x, b.pos.z) + 0.055;
    b.vel = { x: 0, y: 0, z: 0 };
    b.onGround = true;
    b.resting = false;
    b.holed = false;
    b.lippedOut = false;
    g.aimDeg = g.angleTo(b.pos.x, b.pos.z, cup.x, cup.z);
    g.lie = 'green';
    g.selectClub('putter');
    g.state = 'aiming';
    // Putt straight at the cup with a gentle roll.
    g.strike({ position: 0.045, zone: 'fair', outcome: { id: 'fair', label: 'FAIR', carryMul: 1, spreadMul: 1, color: '#fff' } });
    return g.state;
  });
  await fastForward(6);
  const holeDone = await page.evaluate(() => ({
    state: window.__golf.state,
    strokes: window.__golf.strokes,
    holed: window.__golf.ball.holed,
    scored: window.__golf.scoreRows[0].strokes
  }));
  check('the ball can be holed out', holeDone.holed && holeDone.state === 'holeDone', JSON.stringify(holeDone));
  check('the stroke count is recorded on the scorecard', holeDone.scored === holeDone.strokes, JSON.stringify(holeDone));

  await page.keyboard.press('Space');
  await page.waitForTimeout(700);
  const nextHole = await page.evaluate(() => ({ hole: window.__golf.hole.number, state: window.__golf.state }));
  check('the game advances to the next hole', nextHole.hole === 2 && nextHole.state === 'aiming', JSON.stringify(nextHole));

  // --- every course and every hole builds ----------------------------
  const built = await page.evaluate(() => {
    const g = window.__golf;
    const results = [];
    for (const id of ['seaside-links', 'pine-valley', 'desert-dunes']) {
      g.startCourse(id);
      for (let i = 0; i < 18; i += 1) {
        g.holeIndex = i;
        g.startHole();
        results.push(g.hole.id + ':' + g.hole.par + ':' + g.hole.name);
      }
    }
    return results;
  });
  check('all 54 holes build and are playable', built.length === 54 && new Set(built).size === 54, built.length + ' holes');

  // --- no console errors ----------------------------------------------
  check('no console errors during the run', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error(`\n${failures.length} smoke check(s) failed: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\nAll smoke checks passed.');
