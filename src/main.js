import './ui/style.css';
import { Game } from './core/game.js';

const canvas = document.getElementById('scene');

function webglSupported() {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (err) {
    return false;
  }
}

if (!webglSupported()) {
  document.getElementById('menu').innerHTML =
    '<div class="menu-card"><h1>FAIRWAY <span>FURY</span></h1><p class="tagline">This browser cannot start WebGL, so the course cannot be rendered. Try an up to date Chrome, Edge, Firefox or Safari with hardware acceleration enabled.</p></div>';
} else {
  const game = new Game(canvas);
  window.__golf = game;
}
