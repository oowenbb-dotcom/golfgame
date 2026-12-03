# Fairway Fury - 3D Golf

A complete 3D golf game that runs in any modern browser. Three courses, 54
holes, eight clubs, a shot power meter and a full scorecard - built with
Three.js and Vite, and deployable to GitHub Pages with one workflow file.

![The first tee at Seaside Links](screenshots/02-hole.png)

---

## Quick start

```bash
git clone <your-repo-url>
cd fairway-fury-3d
npm install          # install dependencies
npm run dev          # start the dev server on http://localhost:5173
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload. |
| `npm run build` | Production build into `dist/`. |
| `npm run preview` | Serve the built `dist/` locally on port 4173. |
| `npm test` | Run the unit test suite (Vitest). |
| `npm run test:watch` | Unit tests in watch mode. |
| `npm run smoke` | Headless browser test of the built game (see below). |

Requires **Node.js 20 or newer**.

---

## How to play

1. **Aim.** Drag the mouse, or press <kbd>&larr;</kbd> / <kbd>&rarr;</kbd>
   (or <kbd>A</kbd> / <kbd>D</kbd>) to swing the aim line. The yellow strip on
   the turf is your line; the white ring shows where a sweet-spot shot would
   land and stop.
2. **Pick a club.** Press <kbd>1</kbd>-<kbd>8</kbd> or click a club card. The
   game suggests a sensible club for the distance to the pin and switches to
   the putter automatically when your ball is on the green.
3. **Swing.** Press <kbd>SPACE</kbd> or click once to start the power meter,
   then press or click again to lock the power.
4. **Read the meter.**

   | Zone | Effect |
   | --- | --- |
   | **Green** | A **pure strike** - full distance *and* accuracy (it travels further and goes much straighter). |
   | **Red** | A **wild strike** - maximum power, but the shot sprays off line, so it can end up anywhere. |
   | Anywhere else | A fair strike - power without the bonus or the punishment. |

   Stopping the needle in the red is tempting because it is the fastest end
   of the bar, but the green zone is almost as long and keeps the ball on
   target. Chasing the red is how you end up in the rough.
5. **Hol out.** Land on the green, then use the putter to find the cup. A ball
   that reaches the cup too fast rims out and carries on.
6. **Hazards.** Water costs a penalty stroke and puts you back where you hit
   from. Sand kills your roll, the rough slows the ball down, and anything
   outside the stakes is out of bounds (also a penalty stroke).

### Controls

| Input | Action |
| --- | --- |
| Mouse drag / <kbd>&larr;</kbd> <kbd>&rarr;</kbd> / <kbd>A</kbd> <kbd>D</kbd> | Aim |
| <kbd>1</kbd>-<kbd>8</kbd>, <kbd>Tab</kbd>, or click a club card | Change club |
| <kbd>SPACE</kbd> or click | Start the meter / lock the power |
| Mouse wheel, <kbd>W</kbd> / <kbd>S</kbd> | Zoom the camera |
| <kbd>C</kbd> | Toggle the behind-the-ball / top-down camera |
| <kbd>M</kbd> | Mute |
| <kbd>Esc</kbd> | Back to the main menu |

Touch is supported: drag to aim, tap to swing.

---

## Testing

### Unit tests

```bash
npm test
```

31 tests cover the parts of the game that are pure logic, with no rendering
involved:

* `test/physics.test.js` - ballistics, club calibration, bounce and roll
  behaviour, cup capture, lip-outs, water and slopes.
* `test/meter.test.js` - the swing meter: zone classification, the sweep,
  locking, and the green/red rewards.
* `test/shot.test.js` - how a locked meter result becomes a shot, putt distances
  and the zone bonuses.
* `test/scoring.test.js` - score names, scorecard totals, round results.
* `test/courses.test.js` - all 54 holes: pars, ids, reachable greens,
  hazards clear of the putting surface, terrain and club tables.

### Browser smoke test

```bash
npm run build
npm run smoke
```

This serves the built `dist/` over a local HTTP server, drives the game in
headless Chromium (it plays a shot, switches clubs, toggles the camera and
opens the scorecard) and fails if anything errors in the console. It needs
Playwright:

```bash
npm install --save-dev playwright
npx playwright install chromium
```

If Playwright is not installed the script skips with a message instead of
failing, so `npm run smoke` is safe on a fresh clone.

---

## Publishing to GitHub Pages

### Option A - the included GitHub Actions workflow (recommended)

1. Push this repository to GitHub with **Settings -> Pages -> Build and
   deployment -> Source** set to **GitHub Actions**.
2. The workflow in `.github/workflows/deploy.yml` runs on every push to
   `main`: it installs the dependencies, runs the unit tests, builds the
   site and publishes `dist/` to GitHub Pages.
3. Your game is live at `https://<your-username>.github.io/<repo-name>/`.

The build uses a **relative base path** (`base: './'` in `vite.config.js`),
so the same build works from a project URL, a user page or a custom domain
without any extra configuration.

### Option B - publish the `dist/` folder by hand

```bash
npm run build
```

Then publish the contents of `dist/`:

* **Branch publishing:** push `dist/` to a `gh-pages` branch and point
  Settings -> Pages -> Source at that branch (with `/` as the folder).
* **Manual upload:** open the repository's Pages settings and upload the
  `dist` folder as an artifact.

To rebuild and republish by hand:

```bash
npm run build
cd dist
git init
git add -A
git commit -m "deploy"
git push -f https://github.com/<you>/<repo>.git main:gh-pages
```

### Deploying anywhere else

`dist/` is a plain static site - upload it to Netlify, Vercel, Cloudflare
Pages, S3 or any static host as-is.

---

## Assets and art

**There are no binary assets in this repository.** Every texture, the sky, the
flags, the trees, the rocks and all of the sound effects are generated at
runtime, so the whole game is a few hundred kilobytes of JavaScript and
there is nothing to license or download.

| Thing | Where it comes from |
| --- | --- |
| Grass, sand and water textures | Procedural canvas noise in `src/render/textures.js` |
| Sky gradient | Canvas gradient painted into a sky dome in `src/render/scene.js` |
| Hole sign, flag, trees, rocks | Three.js primitives assembled in `src/render/world.js` |
| Club names, scores, meter zones | `src/golf/` (plain data modules) |
| All sound effects | Web Audio oscillators and noise buffers in `src/core/audio.js` |

### Replacing the art with your own

* **Sky:** edit `applyTheme()` in `src/render/scene.js` to swap the canvas
  gradient for an equirectangular image loaded with
  `THREE.TextureLoader` and an `EquirectangularReflectionMapping`.
* **Grass and sand:** in `src/render/textures.js`, replace the
  `grassTexture()` / `sandTexture()` bodies with
  `new THREE.TextureLoader().load('/textures/grass.jpg')` - put your files
  in `public/textures/`.
* **Course palettes:** every colour for a course lives in the `theme` object
  in `src/golf/courses.js` (`sky`, `fog`, `fairway`, `rough`, `green`,
  `sand`, `water`, `tree`, `accent`).
* **Sound:** the `AudioEngine` class in `src/core/audio.js` has one method
  per effect; replace a method body with an `AudioBufferSourceNode` to use
  a real recording.

---

## How the game works

The rule of the project is simple: **pure logic, no rendering**. Anything
that can be tested without a canvas lives in `src/golf/` and `src/utils/`,
and the renderer only reads from it.

```
src/
  main.js               entry point, WebGL capability check
  core/
    game.js             state machine: menu -> aiming -> meter -> flight -> hole
    input.js            keyboard, mouse and touch
    audio.js            synthesised sound effects
  golf/                 pure, testable game logic (no Three.js imports)
    physics.js          ballistics, bounce, roll, cup capture
    clubs.js            club table, calibrated to real carry distances
    meter.js            the swing meter and its green/red zones
    shot.js             turns a locked meter result into a ball in motion
    terrain.js          height field and surface lookup
    hole.js             turns a hole blueprint into a playable hole
    courses.js          the three courses and their 18 hole blueprints
    scoring.js          scorecard maths
  render/
    scene.js            renderer, lights, sky, quality detection
    camera.js           camera rig
    world.js            builds the 3D hole
    textures.js         procedural textures
  ui/
    hud.js              HUD, meter, scorecard
    minimap.js          top-down hole map
    style.css           all styling
```

**The swing meter.** The needle sweeps back and forth across a bar that is
divided into three zones. The green zone multiplies the carry of the shot and
shrinks the random deviation; the red zone keeps the power but multiplies the
deviation, so the ball flies wild. Everything is driven by
`src/golf/meter.js`.

**The shot.** `src/golf/physics.js` integrates the ball with gravity,
quadratic air drag, wind, surface-dependent rolling friction and static
friction (so a ball only starts rolling when the slope is steep enough).
Clubs store a carry distance in metres; the launch speed for each club is
solved at start-up so the numbers in the club table are honest.

**Performance.** The game detects software renderers (SwiftShader, llvmpipe)
and drops to a lighter scene automatically. You can force it with
`?quality=low` or `?quality=high` in the URL.

---

## Browser support

Any browser with WebGL 2 and ES2020 support: Chrome, Edge, Firefox and
Safari from the last couple of years, on desktop and mobile. A friendly
message is shown if WebGL is unavailable.

## License

MIT - see [LICENSE](LICENSE).
