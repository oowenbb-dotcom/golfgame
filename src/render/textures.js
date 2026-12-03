import * as THREE from 'three';
import { createRng } from '../utils/rng.js';

/**
 * All artwork in the game is generated procedurally at runtime, so the
 * repository stays tiny and the build has no binary asset dependencies.
 * See README "Replacing the art" for how to swap in your own images.
 */
function canvas2d(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function makeTexture(canvas, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function grassTexture(base, accent, seed = 7) {
  const { canvas, ctx } = canvas2d(256);
  const rng = createRng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i += 1) {
    const x = rng.next() * 256;
    const y = rng.next() * 256;
    const s = rng.next() * 2.1 + 0.5;
    ctx.globalAlpha = 0.06 + rng.next() * 0.16;
    ctx.fillStyle = rng.next() < 0.5 ? accent : '#ffffff';
    ctx.fillRect(x, y, s, s * (0.6 + rng.next()));
  }
  ctx.globalAlpha = 1;
  const tex = makeTexture(canvas, 1);
  return tex;
}

export function sandTexture(base, seed = 11) {
  const { canvas, ctx } = canvas2d(256);
  const rng = createRng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i += 1) {
    ctx.globalAlpha = 0.05 + rng.next() * 0.2;
    ctx.fillStyle = rng.next() < 0.55 ? '#ffffff' : '#8b7a4e';
    const s = rng.next() * 1.9 + 0.4;
    ctx.fillRect(rng.next() * 256, rng.next() * 256, s, s);
  }
  ctx.globalAlpha = 1;
  return makeTexture(canvas, 1);
}

export function waterTexture(base, seed = 3) {
  const { canvas, ctx } = canvas2d(256);
  const rng = createRng(seed);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, base);
  grad.addColorStop(1, '#0f4f70');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 34; i += 1) {
    const y = rng.next() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, y + Math.sin((x + i * 30) / 42) * 4);
    }
    ctx.globalAlpha = 0.2 + rng.next() * 0.35;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return makeTexture(canvas, 1);
}

export function skyTexture(top, bottom) {
  const { canvas, ctx } = canvas2d(512);
  // The dome is mapped so canvas y=0 is the zenith and y=0.5 is the horizon,
  // so the blue has to give way to the pale horizon colour right around 0.5.
  const mid = mixHex(top, bottom, 0.4);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, top);
  grad.addColorStop(0.34, mid);
  grad.addColorStop(0.5, bottom);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function signTexture(number, par, name) {
  const { canvas, ctx } = canvas2d(256);
  ctx.fillStyle = '#12351f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f3f0e2';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.fillStyle = '#f3f0e2';
  ctx.font = 'bold 74px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(number), 128, 96);
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(`PAR ${par}`, 128, 146);
  ctx.font = '20px Georgia, serif';
  ctx.fillText(name.slice(0, 18), 128, 186);
  ctx.font = '15px Georgia, serif';
  ctx.fillText('FAIRWAY FURY', 128, 218);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
