import * as THREE from 'three';
import { grassTexture, sandTexture, waterTexture, signTexture } from './textures.js';
import { BALL_RADIUS } from '../golf/physics.js';
import { dist2d } from '../utils/math.js';

const CELL_HIGH = 2.0;
const CELL_LOW = 4.0;

function hexToCss(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

/**
 * A disc of terrain that hugs the height field - used for greens and bunkers
 * so their edges stay crisp instead of being jagged terrain cells.
 */
function buildSurfaceDisc({ cx, cz, radius, heightAt, rings = 7, segments = 44, offset = 0.03 }) {
  const positions = [];
  const uvs = [];
  const indices = [];
  positions.push(cx, heightAt(cx, cz) + offset, cz);
  uvs.push(0.5, 0.5);
  for (let r = 1; r <= rings; r += 1) {
    const rr = (r / rings) * radius;
    for (let s = 0; s < segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const x = cx + Math.cos(a) * rr;
      const z = cz + Math.sin(a) * rr;
      positions.push(x, heightAt(x, z) + offset, z);
      uvs.push(0.5 + (Math.cos(a) * rr) / (radius * 2), 0.5 + (Math.sin(a) * rr) / (radius * 2));
    }
  }
  for (let s = 0; s < segments; s += 1) {
    indices.push(0, 1 + s, 1 + ((s + 1) % segments));
  }
  for (let r = 0; r < rings - 1; r += 1) {
    const base = 1 + r * segments;
    const next = base + segments;
    for (let s = 0; s < segments; s += 1) {
      const s2 = (s + 1) % segments;
      indices.push(base + s, next + s, next + s2);
      indices.push(base + s, next + s2, base + s2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds and owns every 3D object for a single hole.
 */
export class HoleWorld {
  constructor(hole, theme, quality = 'high') {
    this.hole = hole;
    this.theme = theme;
    this.quality = quality;
    this.cell = quality === 'low' ? CELL_LOW : CELL_HIGH;
    this.group = new THREE.Group();
    this.textures = [];
    this.waterMaterials = [];
    this.flagMesh = null;
    this.time = 0;

    this.grassMap = grassTexture('#c2c2c2', '#f2f2f2', 7);
    this.sandMap = sandTexture('#ffffff', 11);
    this.textures.push(this.grassMap, this.sandMap);

    this.buildApron();
    this.buildTerrain();
    this.buildDistantHills();
    this.buildGreens();
    this.buildBunkers();
    this.buildWater();
    this.buildVegetation();
    this.buildFlag();
    this.buildSign();
    this.buildBall();
    this.buildAimVisuals();
  }

  // ---------------------------------------------------------------- terrain
  buildTerrain() {
    const { bounds, terrain, width: holeWidth } = this.hole;
    const hole = this.hole;
    const minX = Math.max(bounds.minX, -300);
    const maxX = Math.min(bounds.maxX, 300);
    const minZ = bounds.minZ;
    const maxZ = bounds.maxZ;
    const cols = Math.max(8, Math.ceil((maxX - minX) / this.cell));
    const rows = Math.max(8, Math.ceil((maxZ - minZ) / this.cell));

    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    const fairway = new THREE.Color(this.theme.fairway);
    const fairwayAlt = new THREE.Color(this.theme.fairwayAlt);
    const rough = new THREE.Color(this.theme.rough);
    const green = new THREE.Color(this.theme.green);
    const sand = new THREE.Color(this.theme.sand);
    const water = new THREE.Color(this.theme.water);
    const tee = new THREE.Color(this.theme.fairwayAlt).lerp(new THREE.Color(0xffffff), 0.12);
    const out = new THREE.Color(0x8a8f72);

    const tmp = new THREE.Color();
    const helpers = terrain.helpers;

    for (let r = 0; r <= rows; r += 1) {
      const z = minZ + (r / rows) * (maxZ - minZ);
      for (let c = 0; c <= cols; c += 1) {
        const x = minX + (c / cols) * (maxX - minX);
        const y = terrain.heightAt(x, z);
        positions.push(x, y, z);
        uvs.push(x / 6, z / 6);

        const surface = terrain.surfaceAt(x, z);
        if (surface === 'fairway') {
          const near = helpers.nearest(x, z);
          tmp.copy(Math.floor(near.s / 9) % 2 === 0 ? fairway : fairwayAlt);
          // Soften the edge where the fairway meets the rough.
          const edge = near.dist - hole.width / 2;
          if (edge > 0 && edge < 5) tmp.lerp(rough, edge / 5);
        } else if (surface === 'green') {
          tmp.copy(green);
        } else if (surface === 'sand') {
          tmp.copy(sand);
        } else if (surface === 'water') {
          tmp.copy(water);
        } else if (surface === 'tee') {
          tmp.copy(tee);
        } else if (surface === 'out') {
          tmp.copy(out);
        } else {
          tmp.copy(rough);
        }
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = a + cols + 1;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.grassMap,
      roughness: 0.97,
      metalness: 0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.group.add(mesh);
  }

  /**
   * A coarse skirt of terrain that continues to the horizon so the hole does
   * not end in a hard edge. It sits just under the detailed mesh.
   */
  buildApron() {
    const { bounds, terrain } = this.hole;
    const pad = 520;
    const cell = this.quality === 'low' ? 40 : 26;
    const minX = bounds.minX - pad;
    const maxX = bounds.maxX + pad;
    const minZ = bounds.minZ - pad;
    const maxZ = bounds.maxZ + pad;
    const cols = Math.ceil((maxX - minX) / cell);
    const rows = Math.ceil((maxZ - minZ) / cell);

    const positions = [];
    const colors = [];
    const indices = [];
    const rough = new THREE.Color(this.theme.rough).multiplyScalar(0.92);
    const tmp = new THREE.Color();

    for (let r = 0; r <= rows; r += 1) {
      const z = minZ + (r / rows) * (maxZ - minZ);
      for (let c = 0; c <= cols; c += 1) {
        const x = minX + (c / cols) * (maxX - minX);
        positions.push(x, terrain.heightAt(x, z) - 0.35, z);
        tmp.copy(rough);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = a + cols + 1;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = false;
    this.group.add(mesh);
  }

  /** Rolling hills on the horizon so the skyline is not a straight line. */
  buildDistantHills() {
    const { bounds } = this.hole;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const count = this.quality === 'low' ? 14 : 22;
    const geo = new THREE.SphereGeometry(1, 7, 5);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.theme.rough).multiplyScalar(0.85),
      roughness: 1,
      flatShading: true
    });
    const hills = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const radius = 420 + ((i * 37) % 130);
      const x = cx + Math.cos(angle) * radius;
      const z = cz + Math.sin(angle) * radius;
      const scale = 46 + ((i * 53) % 70);
      dummy.position.set(x, -scale * 0.35, z);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(scale * 1.8, scale * 0.75, scale * 1.8);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(hills);
  }

  buildGreens() {
    const { green, terrain } = this.hole;
    const geo = buildSurfaceDisc({
      cx: green.x,
      cz: green.z,
      radius: green.radius,
      heightAt: terrain.heightAt,
      rings: 4,
      segments: 52,
      offset: 0.035
    });
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.theme.green).multiplyScalar(1.08),
      map: this.grassMap,
      roughness: 0.92,
      metalness: 0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  buildBunkers() {
    const { bunkers, terrain } = this.hole;
    for (const b of bunkers) {
      const geo = buildSurfaceDisc({
        cx: b.x,
        cz: b.z,
        radius: b.r,
        heightAt: terrain.heightAt,
        rings: 4,
        segments: 30,
        offset: 0.04
      });
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(this.theme.sand),
        map: this.sandMap,
        roughness: 1,
        metalness: 0
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  buildWater() {
    for (const w of this.hole.waters) {
      const map = waterTexture(hexToCss(this.theme.water), 3);
      map.repeat.set(2, 2);
      this.textures.push(map);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map,
        transparent: true,
        opacity: 0.82,
        roughness: 0.12,
        metalness: 0.35
      });
      this.waterMaterials.push(mat);

      const geo = new THREE.CircleGeometry(1, 48);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(w.rx, w.rz, 1);
      mesh.position.set(w.x, w.level, w.z);
      mesh.rotation.z = -w.rot;
      this.group.add(mesh);
    }
  }

  buildVegetation() {
    const { trees, rocks } = this.hole;
    if (!trees.length && !rocks.length) return;

    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.24, 1.4, this.quality === 'low' ? 4 : 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4329, roughness: 1 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, trees.length));
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    const broadGeo = new THREE.ConeGeometry(2.3, 5.4, this.quality === 'low' ? 5 : 7);
    const broadMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.theme.tree), roughness: 0.95, flatShading: true });
    const pineGeo = new THREE.ConeGeometry(1.7, 7.6, this.quality === 'low' ? 5 : 7);
    const pineMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.theme.treeDark), roughness: 0.95, flatShading: true });

    const broadCount = trees.filter((t) => t.kind === 'broad').length;
    const pineCount = trees.length - broadCount;
    const broads = new THREE.InstancedMesh(broadGeo, broadMat, Math.max(1, broadCount));
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, Math.max(1, pineCount));
    broads.castShadow = true;
    pines.castShadow = true;
    broads.receiveShadow = true;
    pines.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let bi = 0;
    let pi = 0;
    let ti = 0;
    for (const t of trees) {
      const y = this.hole.terrain.heightAt(t.x, t.z);
      dummy.position.set(t.x, y + 0.7 * t.scale, t.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti++, dummy.matrix);
      if (t.kind === 'broad') {
        dummy.position.y = y + 3.3 * t.scale;
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        broads.setMatrixAt(bi++, dummy.matrix);
      } else {
        dummy.position.y = y + 4.1 * t.scale;
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        pines.setMatrixAt(pi++, dummy.matrix);
      }
    }
    // Park unused instances out of sight.
    dummy.position.set(0, -9999, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    for (let i = bi; i < broadCount; i += 1) broads.setMatrixAt(i, dummy.matrix);
    for (let i = pi; i < pineCount; i += 1) pines.setMatrixAt(i, dummy.matrix);

    this.group.add(trunks, broads, pines);

    if (rocks.length) {
      const rockGeo = new THREE.IcosahedronGeometry(0.9, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.theme.rock), roughness: 1, flatShading: true });
      const rocksMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
      rocksMesh.castShadow = true;
      rocksMesh.receiveShadow = true;
      rocks.forEach((r, i) => {
        dummy.position.set(r.x, this.hole.terrain.heightAt(r.x, r.z) + 0.2 * r.scale, r.z);
        dummy.rotation.set(Math.random(), Math.random() * Math.PI, Math.random() * 0.4);
        dummy.scale.setScalar(r.scale);
        dummy.updateMatrix();
        rocksMesh.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(rocksMesh);
    }
  }

  buildFlag() {
    const { green, terrain } = this.hole;
    const cup = green.cup;
    const y = terrain.heightAt(cup.x, cup.z);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 2.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 })
    );
    pole.position.set(cup.x, y + 1.2, cup.z);
    pole.castShadow = true;
    this.group.add(pole);

    const flagGeo = new THREE.BufferGeometry();
    const w = 0.95;
    const h = 0.55;
    flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0,
      w, -0.06, 0.12,
      w, -h, 0.02,
      0, -h, 0
    ], 3));
    flagGeo.setIndex([0, 1, 2, 0, 2, 3]);
    flagGeo.computeVertexNormals();
    const flagMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.theme.accent),
      side: THREE.DoubleSide,
      roughness: 0.85
    });
    this.flagMesh = new THREE.Mesh(flagGeo, flagMat);
    this.flagMesh.position.set(cup.x, y + 2.28, cup.z);
    this.flagMesh.castShadow = true;
    this.group.add(this.flagMesh);

    const holeGeo = new THREE.CircleGeometry(0.16, 20);
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b0d0b });
    const holeMesh = new THREE.Mesh(holeGeo, holeMat);
    holeMesh.rotation.x = -Math.PI / 2;
    holeMesh.position.set(cup.x, y + 0.045, cup.z);
    this.group.add(holeMesh);
  }

  buildSign() {
    const { tee, terrain } = this.hole;
    const map = signTexture(this.hole.number, this.hole.par, this.hole.name);
    this.textures.push(map);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
    const y = terrain.heightAt(tee.x, tee.z);
    sign.position.set(tee.x - 2.6, y + 1.15, tee.z - 0.4);
    sign.rotation.y = Math.PI + 0.2;
    sign.castShadow = true;
    this.group.add(sign);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b563a, roughness: 1 })
    );
    post.position.set(tee.x - 2.6, y + 0.4, tee.z - 0.4);
    this.group.add(post);
  }

  buildBall() {
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 1.8, this.quality === 'low' ? 10 : 18, this.quality === 'low' ? 8 : 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 })
    );
    this.ballMesh.castShadow = true;
    this.group.add(this.ballMesh);

    this.ballMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.ballMarker.rotation.x = -Math.PI / 2;
    this.group.add(this.ballMarker);
  }

  buildAimVisuals() {
    // Aim line laid on the turf.
    const positions = [];
    const indices = [];
    this.aimSegments = 28;
    for (let i = 0; i <= this.aimSegments; i += 1) {
      positions.push(0, 0, 0, 0, 0, 0);
    }
    for (let i = 0; i < this.aimSegments; i += 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    this.aimGeo = geo;
    this.aimMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xffd93d, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    this.group.add(this.aimMesh);

    // Predicted landing ring.
    this.previewRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
    );
    this.previewRing.rotation.x = -Math.PI / 2;
    this.previewRing.visible = false;
    this.group.add(this.previewRing);

    // Flight tracer.
    const maxPoints = 600;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(maxPoints * 3), 3));
    trailGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(maxPoints * 3), 3));
    trailGeo.setDrawRange(0, 0);
    this.trailGeo = trailGeo;
    this.trail = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })
    );
    this.trail.frustumCulled = false;
    this.group.add(this.trail);
  }

  // ------------------------------------------------------------------ api
  setBall(x, y, z) {
    this.ballMesh.position.set(x, y, z);
    this.ballMarker.position.set(x, this.hole.terrain.heightAt(x, z) + 0.05, z);
    this.ballMesh.visible = true;
  }

  hideBall() {
    this.ballMesh.visible = false;
  }

  setAim(from, aimDeg, length = 70) {
    const rad = (aimDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dz = Math.cos(rad);
    const halfWidth = 0.16;
    const arr = this.aimGeo.attributes.position.array;
    for (let i = 0; i <= this.aimSegments; i += 1) {
      const t = i / this.aimSegments;
      const d = t * length;
      const x = from.x + dx * d;
      const z = from.z + dz * d;
      const y = this.hole.terrain.heightAt(x, z) + 0.07;
      arr[i * 6 + 0] = x - dz * halfWidth;
      arr[i * 6 + 1] = y;
      arr[i * 6 + 2] = z + dx * halfWidth;
      arr[i * 6 + 3] = x + dz * halfWidth;
      arr[i * 6 + 4] = y;
      arr[i * 6 + 5] = z - dx * halfWidth;
    }
    this.aimGeo.attributes.position.needsUpdate = true;
    this.aimGeo.computeBoundingSphere();
  }

  setPreview(point) {
    if (!point) {
      this.previewRing.visible = false;
      return;
    }
    this.previewRing.visible = true;
    this.previewRing.position.set(point.x, this.hole.terrain.heightAt(point.x, point.z) + 0.09, point.z);
  }

  resetTrail() {
    this.trailGeo.setDrawRange(0, 0);
    this.trailCount = 0;
  }

  pushTrail(x, y, z) {
    const max = this.trailGeo.attributes.position.count;
    if (this.trailCount >= max) return;
    const p = this.trailGeo.attributes.position.array;
    const c = this.trailGeo.attributes.color.array;
    const i = this.trailCount;
    p[i * 3 + 0] = x;
    p[i * 3 + 1] = y;
    p[i * 3 + 2] = z;
    const fade = 1 - i / max;
    c[i * 3 + 0] = 1;
    c[i * 3 + 1] = 0.92 * fade + 0.08;
    c[i * 3 + 2] = 0.3 * fade;
    this.trailCount = (this.trailCount ?? 0) + 1;
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.color.needsUpdate = true;
    this.trailGeo.setDrawRange(0, this.trailCount);
  }

  update(dt) {
    this.time += dt;
    if (this.flagMesh) {
      this.flagMesh.rotation.y = Math.sin(this.time * 2.4) * 0.22;
      this.flagMesh.rotation.z = Math.sin(this.time * 3.1) * 0.06;
    }
    for (const mat of this.waterMaterials) {
      if (mat.map) {
        mat.map.offset.y = (mat.map.offset.y + dt * 0.02) % 1;
        mat.map.offset.x = (mat.map.offset.x + dt * 0.013) % 1;
      }
    }
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
    for (const t of this.textures) t.dispose?.();
    this.group.clear();
  }
}

export { dist2d };
