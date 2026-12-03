# public/

Files in this folder are copied into the build as-is and are served from the
site root (so `public/textures/grass.jpg` ends up at `/textures/grass.jpg`).

The game ships **without any binary assets** - every texture and sound is
generated at runtime. This folder is here for your own artwork:

* `textures/grass.jpg`, `textures/sand.jpg`, `textures/water.jpg` - swap
  them in by editing `grassTexture()`, `sandTexture()` and `waterTexture()`
  in `src/render/textures.js`.
* `sky.jpg` - an equirectangular sky image; wire it into `applyTheme()` in
  `src/render/scene.js`.

`favicon.svg` is the only file the game itself needs.
