import * as THREE from 'three';
import { skyTexture } from './textures.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Software renderers (SwiftShader / llvmpipe) cannot keep up with the full
  // detail scene, so the game drops to a lighter one automatically.
  let softwareRenderer = false;
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    softwareRenderer = /swiftshader|llvmpipe|software|microsoft basic/i.test(rendererName);
  } catch (err) {
    softwareRenderer = false;
  }
  const forced = new URLSearchParams(location.search).get('quality');
  const quality = forced === 'low' || forced === 'high' ? forced : (softwareRenderer ? 'low' : 'high');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 3000);
  camera.position.set(0, 12, -18);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x54654a, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e0, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'low' ? 1024 : 2048, quality === 'low' ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 420;
  sun.shadow.camera.left = -120;
  sun.shadow.camera.right = 120;
  sun.shadow.camera.top = 120;
  sun.shadow.camera.bottom = -120;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1400, quality === 'low' ? 20 : 32, quality === 'low' ? 12 : 20),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
  );
  skyDome.renderOrder = -1;
  scene.add(skyDome);

  let theme = null;

  function applyTheme(nextTheme) {
    theme = nextTheme;
    skyDome.material.map?.dispose?.();
    skyDome.material.map = skyTexture(`#${nextTheme.sky.toString(16).padStart(6, '0')}`, `#${nextTheme.horizon.toString(16).padStart(6, '0')}`);
    skyDome.material.needsUpdate = true;
    scene.fog = new THREE.Fog(new THREE.Color(nextTheme.fog), 150, 1000);
    hemi.color = new THREE.Color(nextTheme.sky);
    hemi.groundColor = new THREE.Color(nextTheme.rough);
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function updateSun(target) {
    // Keep the shadow frustum tight around the action.
    sun.target.position.copy(target);
    sun.position.set(target.x - 45, target.y + 70, target.z - 35);
    sun.target.updateMatrixWorld();
  }

  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    sun,
    hemi,
    applyTheme,
    resize,
    updateSun,
    quality,
    get theme() { return theme; }
  };
}
