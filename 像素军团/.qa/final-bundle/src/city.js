import * as THREE from 'three';
import { Batch, grove } from './voxel.js';
import { BUILDINGS, UNIT_TYPES, RULES } from './rules.js';
import { Troops } from './troops.js';

const clamp = THREE.MathUtils.clamp;
const KEYS = ['hq', 'workshop', 'training'];
const GROUND = .18;
const TAU = Math.PI * 2;
const LAMPS = [[-6.78, -3.08], [4.23, -3.1], [-6.91, 4.7], [7.6, 4.5], [-5.62, 9.84], [7.63, 9.68]];
const COLORS = {
  grassLight: '#83A96A', curb: '#D9D5B9',
  blue: '#287CCA', blueLight: '#399FE2', blueTop: '#80D7F8', blueDeep: '#25405D',
  blueShade: '#17334D', cream: '#F2DFB8', gold: '#FFB435', white: '#EAF4E9',
  concrete: '#9AA9A3', rust: '#8C5245', steel: '#718590', ink: '#253948',
  orange: '#F28D42', pink: '#E77F9D'
};

const BUILDING_LAYOUT = {
  hq: { x: -1.42, z: -5.7, w: 6.65, d: 4.35, top: 5.26, lift: 4.05 },
  workshop: { x: -3.48, z: 2.88, w: 5.25, d: 4.3, top: 3.1, lift: 3.62 },
  training: { x: 4.68, z: 1.63, w: 5.48, d: 4.1, top: 3.1, lift: 3.44 }
};

function addMesh(scene, batch, name) {
  const mesh = batch.mesh();
  mesh.name = name;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

function box(batch, x, y, z, w, h, d, color, angle = 0) {
  batch.add(x, y, z, w, h, d, color, angle);
}

function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// 潮汐口在指挥中心右后方，南段折入检阅坪的码头。水陆分界按半格分段。
function shore(z) {
  const row = Math.floor(z * 2) / 2;
  if (row < -9.5) return 12;
  if (row < -4) return 3.8 + Math.round((row + 8.5) * (row + 8.5) * .32) * .25;
  if (row < -2) return 5.25 + (row + 4) * 1.75;
  return row < 4 ? 8.75 : row < 10 ? 8.25 : 10;
}

function pixelMap(data, width, height) {
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// 一张原生像素图包含草坪、砂石、柏油、停机坪、潮水，脱离 DOM 也能造景。
function groundMap() {
  const s = 16, w = 34 * s, h = 60 * s, rng = seeded(1536);
  const data = new Uint8ClampedArray(w * h * 4);
  const noise = new Float32Array(65536);
  for (let i = 0; i < noise.length; i++) noise[i] = rng() - .5;
  const n = (i, j) => noise[(i & 255) + ((j & 255) << 8)];
  for (let j = 0; j < h; j++) {
    const z = (j - h / 2) / s, bank = shore(z);
    for (let i = 0; i < w; i++) {
      const x = (i - w / 2) / s, k = (j * w + i) * 4;
      const fine = n(i, j), fleck = n(i >> 1, j >> 1), patch = n(i >> 3, j >> 3);
      const edge = Math.min(bank - x, 14 - z, z + 16, x + 14);
      let r, g, b;
      if (edge < 0) {
        const shallow = Math.max(0, 1 + edge * .36);
        const lum = n(i >> 4, j >> 2) * 12 + n(i >> 2, j) * 7 + fine * 3;
        r = 28 + lum + shallow * 19; g = 115 + shallow * 87 + lum; b = 151 + shallow * 47 + lum;
        if (edge > -.4 && patch + fleck * .4 > -.16) { r += 75; g += 37; b += 26; }
        if (n(i >> 3, j) > .478) { r += 45; g += 35; b += 24; }
      } else if (edge < .44 + fleck * .12) {
        const p = fine * 24 + patch * 23;
        r = 218 + p; g = 184 + p; b = 126 + p;
      } else {
        const lanes = Math.min(Math.abs(z + 1.92), Math.abs(z - 11.12),
          x > -9.35 && x < -7.1 ? Math.abs(x + 8.2) : 99,
          z > -1.92 && z < 5.7 ? Math.abs(x - .49) : 99,
          z < -1.92 && z > -5.1 ? Math.abs(x + 1.42) : 99);
        if (Math.abs(x - 1.05) < 6.41 && Math.abs(z - 7.63) < 2.39) {
          const seam = (i % 27 === 0 || j % 19 === 0) ? -16 : 0;
          const p = fine * 12 + patch * 5 + seam + n(Math.floor(i / 27), Math.floor(j / 19)) * 11;
          r = 137 + p; g = 150 + p; b = 148 + p;
        } else if (lanes < 1.12) {
          let p = fine * 16 + fleck * 6 + patch * 5;
          if (lanes > .96) p += (i + j) % 8 ? 84 : 38;
          else if (lanes > .88 || (lanes > .5 && lanes < .74)) p -= 10;
          r = 79 + p; g = 88 + p; b = 101 + p * .75;
        } else {
          const wave = Math.sin(.68 * x - z * .49) * 7 + Math.sin(1.7 * z + x * 1.2) * 5;
          const p = wave + 23 * fine + 14 * fleck + patch * 11 + n(i >> 5, j >> 5) * 14;
          const blades = fine > .46 && fleck < -.15 ? 27 : 0;
          r = 102 + p * 1.14 + blades; g = 154 + p + blades; b = 73 + p * .52;
        }
      }
      data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255;
    }
  }
  return pixelMap(new Uint8Array(data.buffer), w, h);
}

// 沿共用积木的日光方向逐层投到地面。同一栋建筑的阴影先取并集，
// 再以一像素半影扩散；楼层切换随父网格一起显示，不需要实时阴影通道。
function projectedShade(mesh, p) {
  const s = 12, w = Math.ceil((p.w + 6) * s), h = Math.ceil((p.d + 5) * s);
  const cx = p.x + 1.15, cz = p.z - .64;
  const a = mesh.geometry.attributes.position.array;
  const mask = new Uint8Array(w * h), rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < a.length; i += 72) {
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let j = i; j < i + 72; j += 3) {
      l = Math.min(l, a[j]); r = Math.max(r, a[j]);
      y0 = Math.min(y0, a[j + 1]); y1 = Math.max(y1, a[j + 1]);
      t = Math.min(t, a[j + 2]); b = Math.max(b, a[j + 2]);
    }
    if (y1 < GROUND + .04) continue;
    l = (l - cx) * s + w * .5; r = (r - cx) * s + w * .5;
    t = (t - cz) * s + h * .5; b = (b - cz) * s + h * .5;
    y0 = Math.max(0, y0 - GROUND) * s; y1 = (y1 - GROUND) * s;
    const start = Math.max(0, Math.floor(t - y1 * .35));
    const end = Math.min(h, Math.ceil(b - y0 * .35));
    for (let z = start; z < end; z++) {
      const x0 = Math.max(0, Math.floor(l + .55 * Math.max(y0, (t - z - 1) / .35)));
      const x1 = Math.min(w, Math.ceil(r + .55 * Math.min(y1, (b - z) / .35)));
      for (let x = x0; x < x1; x++) mask[z * w + x] = 100;
    }
    if (y0 < 1.6) {
      for (let z = Math.max(0, Math.floor(t) - 1); z < Math.min(h, b + 1); z++) {
        for (let x = Math.max(0, Math.floor(l) - 1); x < Math.min(w, r + 1); x++) mask[z * w + x] = 143;
      }
    }
  }
  for (let k = w + 1; k < mask.length - w - 1; k++) {
    const off = k * 4;
    rgba[off] = 9; rgba[off + 1] = 24; rgba[off + 2] = 48;
    rgba[off + 3] = (4 * mask[k] + mask[k-1] + mask[k+1] + mask[k-w] + mask[k+w]) / 8;
  }
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(w / s, h / s), new THREE.MeshBasicMaterial({
    map: pixelMap(rgba, w, h), transparent: true, depthWrite: false, toneMapped: false
  }));
  shade.name = mesh.name + '/shade';
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(cx, GROUND + .013, cz);
  shade.renderOrder = -2;
  mesh.add(shade);
  return shade;
}

function buildingLevel(state, key) {
  const item = state?.buildings?.[key];
  return Number.isFinite(item?.level) ? item.level : 0;
}

function buildingEndAt(state, key) {
  const value = state?.buildings?.[key]?.endAt;
  return Number.isFinite(value) ? value : 0;
}

export class CityScene {
  constructor(scene) {
    this.scene = scene;
    this.w = 390;
    this.h = 844;
    this.camera = new THREE.OrthographicCamera(-8.4, 8.4, 15.12, -15.12, .1, 100);
    this.yaw = .2;
    this.elevation = .91;
    this.zoom = 1;
    this._projectVector = new THREE.Vector3();
    this._tempObject = new THREE.Object3D();
    this._anchors = [
      { id: 'hq', x: 0, y: 0 },
      { id: 'workshop', x: 0, y: 0 },
      { id: 'training', x: 0, y: 0 }
    ];
    this._hits = KEYS.map(id => ({ id, center: { x: 0, y: 0 } }));
    this._buildingInfo = { hq: {}, workshop: {}, training: {} };
    this._units = [];
    this._displaySlots = Array.from({ length: 16 }, (_, i) => ({team: 'blue', state: 'idle', phase: i * 1.7, moving: false}));
    this._selected = null;
    this._reduced = false;
    this._batchMeshes = [];
    this._rings = {};

    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.elevation) * 40,
      Math.sin(this.elevation) * 40,
      Math.cos(this.yaw) * Math.cos(this.elevation) * 40
    );
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);

    this._buildTerrain();
    this._buildRailAndHarbor();
    this._buildFloraAndProps();
    this._buildBuildings();
    this._buildSelectionRings();
    this._buildVehicles();
    this._buildParticles();
    this.troops = new Troops(scene);
    for (const mesh of this.troops.meshes) mesh.position.y = GROUND;
    this._contacts = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({
      color: 0x0b1c34, transparent: true, opacity: .46, depthWrite: false
    }), this.troops.capacity + 4);
    this._contacts.name = 'city/convoy-and-mooring-shadows';
    this._contacts.count = 0;
    this._contacts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._contacts.frustumCulled = false;
    this._contacts.renderOrder = -1;
    this.scene.add(this._contacts);
    this.resize(this.w, this.h);
  }

  _meshFrom(name, build) {
    const batch = new Batch();
    build(batch);
    const mesh = addMesh(this.scene, batch, name);
    this._batchMeshes.push(mesh);
    return mesh;
  }

  _buildTerrain() {
    this.groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 60),
      new THREE.MeshBasicMaterial({ map: groundMap(), toneMapped: false })
    );
    this.groundPlane.name = 'city/lagoon';
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.set(0, GROUND, 0);
    this.scene.add(this.groundPlane);

    const lot = this._meshFrom('city/island-ground', b => {
      // 低矮的双层路肩、标线和检阅坪的防撞墩。
      const paint = (x, z, w, d, color = '#F2E5BD') => box(b, x, GROUND, z, w, .006, d, color);
      for (let i = -10; i <= 6; i++) {
        if (i < -3 || i > 1) paint(i, -1.92, .57, .09, '#F5BA53');
        paint(i, 11.12, .57, .09, '#F5BA53');
      }
      for (let i = 0; i < 7; i++) paint(.49, -.46 + i * .86, .09, .46, '#F5BA53');
      for (let i = 0; i < 6; i++) {
        paint(-.59, -.75 + i * .99, .1, .87);
        paint(1.59, -.75 + i * .99, .1, .87);
      }
      for (const side of [-1, 1]) {
        const x = 1.05 + side * 6.35;
        box(b, x, GROUND, 7.63, .18, .12, 4.74, COLORS.blueDeep);
        for (let i = 0; i < 9; i++) box(b, x, .3, 5.52 + i * .52, .18, .045, .47, i % 2 ? COLORS.gold : COLORS.cream);
        paint(1.05, 7.63 + side * 2.25, 12.11, .08);
        for (let i = 0; i < 8; i++) {
          const x = -4.55 + i * 1.6;
          paint(x, 7.63 + side * 2.05, .4, .07);
          paint(x - .18, 7.63 + side * 1.82, .07, .42);
        }
      }
      const r = seeded(734);
      for (let i = 0; i < 420; i++) {
        const x = -11 + r() * 20, z = -15 + r() * 28;
        if (x > shore(z) - .55 || Math.abs(z + 1.92) < 1.21 || Math.abs(z - 11.12) < 1.22 ||
            Math.abs(x + 8.2) < 1.2 || Math.abs(z + 11.02) < 1.22 ||
            (Math.abs(x - 1.05) < 6.7 && z > 5.2 && z < 10) ||
            (z > -2 && z < 5.3 && Math.abs(x - .49) < 1.2) ||
            KEYS.some(key => { const p = BUILDING_LAYOUT[key]; return Math.abs(x-p.x) < p.w/2+.24 && Math.abs(z-p.z) < p.d/2+.3; })) continue;
        paint(x, z, .3, .16, '#476A41');
        box(b, x, .186, z, .11, .13, .11, COLORS.grassLight);
        box(b, x + .1, .186, z, .08, .075, .09, '#B1C85A');
        if (i % 3 === 0) box(b, x, .316, z, .12, .08, .12, i % 2 ? '#FFF3D2' : '#FFCE46');
      }
    });
    projectedShade(lot, { x: -1.65, z: 0, w: 27.5, d: 32.4 });
  }

  _buildRailAndHarbor() {
    this._meshFrom('city/rail-harbor', b => {
      // Narrow gauge line running behind the command campus.
      box(b, 0, .145, -11.02, 29.5, .17, 2.44, '#8C8775');
      box(b, 0, .235, -11.02, 29.5, .09, 2.22, '#5B5650');
      for (let i = 0; i < 64; i++) {
        const x = -14.5 + i * .46;
        box(b, x, .294, -11.02, .2, .09, 2.18, i % 4 ? '#795B47' : '#92674A');
        box(b, x, .345, -11.02, .14, .035, 2.08, '#9C7655');
      }
      for (const side of [-1, 1]) {
        box(b, 0, .36, -11.02 + side * .52, 29.5, .12, .13, '#343F4A');
        box(b, 0, .48, -11.02 + side * .52, 29.5, .045, .075, '#DCDCCF');
      }

      // Rail crossing, painted teeth and two striped barriers.
      box(b, -1.4, .28, -1.25, 4.3, .045, .94, '#C9B77F');
      for (let i = 0; i < 10; i++) {
        const x = -3.34 + i * .43;
        box(b, x, .313, -1.25, .22, .025, .82, i % 2 ? '#E5E2CB' : '#334553');
      }
      for (const side of [-1, 1]) {
        const x = 1.85 + side * .38, z = -1.76;
        box(b, x, .28, z, .12, 1.02, .12, '#EEE1BC');
        for (let i = 0; i < 4; i++) box(b, x, .4 + i * .2, z + .07, .13, .085, .04, '#D94B42');
        box(b, x, 1.31, z, .52, .22, .15, COLORS.blueDeep);
        box(b, x, 1.33, z + .1, .15, .12, .06, COLORS.gold);
      }

      // 临水区：漆线、栈桥和两色系缆柱。
      box(b, 8.19, .18, 7.0, .2, .22, 6.0, '#748B88');
      box(b, 8.19, .4, 7.0, .21, .08, 6.0, COLORS.curb);
      for (let i = 0; i < 6; i++) {
        const z = 4.31 + i * 1.05;
        box(b, 8.19, .48, z, .22, .25, .22, COLORS.ink);
        box(b, 8.19, .73, z, .26, .08, .26, COLORS.gold);
        if (i % 3 === 0) continue;
        box(b, 9.29, .18, z, 2.03, .17, .93, i % 2 ? '#8D765E' : '#A88A66');
        for (let j = 0; j < 6; j++) box(b, 8.48 + j * .32, .35, z, .27, .055, .92, j % 3 ? '#C79A62' : '#E0B97E');
      }
      for (const z of [-8.66, -7.86]) {
        box(b, 3.96, .18, z, 1.33, .14, .8, '#80523E');
        for (let i = 0; i < 5; i++) box(b, 3.47 + i * .26, .32, z, .23, .06, .78, '#D4A56E');
        box(b, 4.5, .34, z, .2, .39, .2, COLORS.ink);
        box(b, 4.5, .73, z, .26, .1, .26, COLORS.cream);
      }
      for (let i = 0; i < 32; i++) {
        const z = i < 16 ? -9.1 + i * .39 : 4.3 + (i - 16) * .34;
        const x = shore(z) + .36 + ((i * 11) % 7) * .27;
        box(b, x, .18, z, .29 + (i % 3) * .11, .018, .075, i % 3 ? '#85E4DA' : '#CBF5E8');
      }
    });
  }

  _buildFloraAndProps() {
    const gardens = this._meshFrom('city/gardens-and-street-furniture', b => {
      let seed = 7193;
      const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
      const trees = [
        { x: -10.2, z: -8.55, h: 1.22, t: 'oak' }, { x: -6.3, z: -8.48, h: 1.05, t: 'fir' },
        { x: -6.33, z: -6.47, h: 1.26, t: 'pink' }, { x: -5.95, z: -4.64, h: .73, t: 'oak' },
        { x: -9.86, z: -5.89, h: 1.36, t: 'fir' }, { x: -9.88, z: -3.85, h: .98, t: 'oak' },
        { x: -6.7, z: -.04, h: .91, t: 'fir' }, { x: -5.26, z: -.1, h: .7, t: 'oak' },
        { x: -10.3, z: 5.55, h: 1.2, t: 'oak' }, { x: -6.32, z: 6.93, h: 1.05, t: 'pink' },
        { x: -6.4, z: 8.88, h: .83, t: 'fir' }, { x: 2.91, z: -5.34, h: .81, t: 'fir' },
        { x: 2.84, z: -7.23, h: .72, t: 'oak' }, { x: 5, z: -3.55, h: .99, t: 'pink' },
        { x: 7.5, z: -.26, h: .82, t: 'oak' }, { x: 6.96, z: 12.8, h: 1.13, t: 'fir' }
      ];
      for (let i = 0; i < 11; i++) trees.push({x: -10.5 + i * 2.14, z: -13.4 - random(), h: .86 + random() * .62, t: i % 4 ? 'fir' : 'oak'});
      for (const tree of trees) grove((x, y, z, w, h, d, color) => box(b, x, y + .18, z, w, h, d, color), tree, random);

      // Planters, lamps, benches, signal posts and crates make the island read as a lived-in base.
      for (const [x, z] of LAMPS) {
        box(b, x, .18, z, .42, .16, .42, '#65736F');
        box(b, x, .34, z, .18, 1.32, .18, COLORS.blueDeep);
        box(b, x, 1.65, z, .38, .12, .38, '#405A70');
        box(b, x, 1.76, z, .26, .16, .26, '#FFE3A2');
        box(b, x, 1.92, z, .12, .08, .12, '#FFF3C8');
      }

      for (const [x, z] of [[-5.54, -3.38], [2.91, -3.42], [-6.4, 5.5], [7.25, 3.87]]) {
        box(b, x, .16, z, 1.3, .22, .64, '#9A6248');
        box(b, x, .38, z, 1.22, .12, .58, '#D09261');
        for (let i = 0; i < 4; i++) {
          const px = x - .43 + i * .28;
          box(b, px, .49, z + ((i % 2) * .1 - .05), .27, .19 + random() * .16, .27, i % 3 ? '#5A9657' : '#76A65E');
          box(b, px, .64 + random() * .12, z, .13, .12, .14, i % 2 ? COLORS.pink : '#F7D36D');
        }
      }

      for (const [x, z] of [[-2.23, .08], [-3.61, .08], [-6.74, 2.17], [7.4, 9.25]]) {
        box(b, x, .16, z, 1.12, .14, .46, '#8C674B');
        box(b, x, .3, z - .14, 1.1, .08, .12, '#B28758');
        for (const side of [-1, 1]) box(b, x + side * .46, .24, z, .09, .28, .11, COLORS.blueDeep);
      }
      for (let i = 0; i < 9; i++) {
        const x = -8.3 + i * 1.7;
        box(b, x, .2, 12.5, .62, .4, .55, i % 2 ? '#B88655' : '#936342');
        box(b, x, .6, 12.5, .67, .08, .6, '#D0A06A');
        box(b, x, .68, 12.5, .12, .025, .52, '#E8C68F');
      }

      // Small supply kiosk and a blue guard hut beside the quay approach.
      box(b, 7.57, .15, 7.0, 1.13, .15, .91, COLORS.ink);
      box(b, 7.57, .3, 7.0, .98, .83, .78, '#E1D4B6');
      box(b, 7.57, 1.13, 7.0, 1.18, .13, .96, COLORS.blueDeep);
      box(b, 7.57, 1.26, 7.0, 1.0, .12, .8, COLORS.blueLight);
      box(b, 7.57, .68, 7.405, .64, .37, .045, '#36596A');
      box(b, 7.57, .68, 7.437, .53, .27, .02, '#9ED6D8');
      box(b, 7.57, .38, 7.42, .17, .07, .045, COLORS.gold);
    });
    projectedShade(gardens, { x: -1.8, z: -.6, w: 24, d: 32 });
  }

  _buildHQ(batch, grand = false) {
    const x = BUILDING_LAYOUT.hq.x, z = BUILDING_LAYOUT.hq.z;
    const b = (dx, y, dz, w, h, d, color, a = 0) => box(batch, x + dx, y, z + dz, w, h, d, color, a);
    b(0, .18, 0, 7.25, .21, 4.92, '#344955');
    b(0, .39, 0, 7.05, .14, 4.72, '#D1C8A8');
    b(0, .52, 0, 6.74, .12, 4.43, COLORS.blueDeep);
    b(0, .64, -.16, 6.3, 1.45, 3.84, COLORS.cream);
    b(0, 2.08, -.16, 6.48, .15, 4.0, COLORS.blueDeep);
    b(0, 2.23, -.16, 6.68, .18, 4.2, COLORS.blueLight);
    b(0, 2.41, -.16, 6.35, .12, 3.9, COLORS.blue);
    b(0, 2.53, -.16, 6.1, .075, 3.68, '#1D70C0');
    for (const side of [-1, 1]) {
      b(3.06 * side, 2.53, -.16, .23, .13, 3.78, COLORS.white);
      b(2.7 * side, 2.61, -.16, .15, .035, 3.68, COLORS.blueLight);
      for (let j = -2; j <= 2; j++) {
        b(2.08 * side, 2.605, -.45 + j * .36, .67, .048, .25, '#174E83');
        b(2.08 * side, 2.653, -.48 + j * .36, .56, .04, .08, '#589EDA');
      }
      for (let j = 0; j < 4; j++) {
        const x = side * (.13 + .26 * j);
        b(x, 2.605, 1.17 + j * .105, .26, .063, .24, COLORS.white);
      }
    }

    // Front gate and white wall ribs, oriented toward the +Z approach road.
    b(0, .65, 1.806, 1.48, 1.28, .19, COLORS.blueDeep);
    b(0, .74, 1.92, 1.17, 1.1, .08, '#D5E6E5');
    b(0, .82, 1.967, .86, .87, .048, '#668C9A');
    for (let i = 0; i < 5; i++) b(0, .87 + i * .16, 2.002, .91, .055, .038, '#314E61');
    for (const side of [-1, 1]) {
      b(side * 2.63, .64, 1.85, .36, 1.56, .22, COLORS.blue);
      b(side * 2.45, .74, 1.974, .16, .72, .05, COLORS.gold);
      b(side * 2.82, .74, 1.974, .13, .72, .05, COLORS.white);
      b(side * 2.23, .85, 1.789, .1, .86, .1, COLORS.blueDeep);
      b(side * 1.12, .82, 1.78, .78, .92, .14, '#E6D9B8');
      b(side * 1.12, .91, 1.865, .54, .69, .045, '#75A9B1');
      b(side * 1.12, 1.48, 1.897, .57, .08, .03, '#C7F0F0');
    }
    b(0, .65, 2.04, 2.07, .09, .7, '#D6D4C2');
    b(0, 1.95, 2.03, 2.08, .13, .61, COLORS.white);
    b(0, 2.08, 2.02, 1.88, .07, .44, COLORS.blue);
    for (const side of [-1, 1]) {
      b(1.14 * side, 1.18, 1.84, 1.4, .51, .12, COLORS.blueShade);
      for (let i = 0; i < 3; i++) {
        const px = side * (1.01 + i * .4);
        b(px, 1.24, 1.93, .33, .38, .08, '#4692B0');
        b(px, 1.52, 1.978, .32, .095, .023, '#B8FFFF');
      }
      b(3.14 * side, .8, -.24, .1, .82, 2.36, COLORS.blueDeep);
      for (let i = 0; i < 4; i++) b(3.21 * side, 1, .69 - .58 * i, .055, .46, .44, '#86C6D8');
    }

    // L1 signal mast: a crisp lattice silhouette above the blue-white roof.
    b(-.3, 2.5, -.41, 1.92, .16, 1.72, COLORS.blueDeep);
    b(-.3, 2.66, -.41, 1.68, .12, 1.48, COLORS.white);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b(-.3 + sx * .62, 2.77, -.41 + sz * .54, .15, 1.38, .15, COLORS.blueDeep);
      b(-.3 + sx * .62, 4.15, -.41 + sz * .54, .2, .12, .2, COLORS.blueTop);
    }
    b(-.3, 2.78, -.41, 1.14, .65, .98, COLORS.cream);
    b(-.3, 3.26, -.41, 1.66, .14, 1.6, COLORS.blueDeep);
    b(-.3, 3.41, -.41, 1.91, .12, 1.71, COLORS.white);
    b(-.3, 3.53, -.41, 1.72, .57, 1.49, COLORS.blueShade);
    for (let i = -1; i <= 1; i++) {
      b(-.3 + i * .51, 3.61, .37, .42, .37, .08, '#3AAACC');
      b(-.3 + i * .51, 3.84, .42, .4, .11, .03, '#ABF8FF');
      b(.57, 3.63, -.41 + i * .43, .05, .33, .34, '#60C0D7');
    }
    b(-.3, 4.1, -.41, 1.93, .14, 1.69, COLORS.white);
    b(-.3, 4.24, -.41, 1.74, .11, 1.5, COLORS.blue);
    b(-.3, 3.43, -.41, .72, .59, .68, COLORS.blue);
    b(-.3, 3.56, -.41, .82, .15, .76, COLORS.white);
    b(-.3, 3.65, -.41, .53, .12, .55, COLORS.blueLight);
    b(-.3, 4.28, -.41, .12, .38, .12, COLORS.blueDeep);
    b(-.3, 4.66, -.41, .22, .2, .22, COLORS.gold);
    for (const side of [-1, 1]) {
      b(-.3 + side * .91, 3.99, -.41, .25, .48, .24, COLORS.white);
      b(-.3 + side * .91, 4.24, -.41, .16, .18, .16, COLORS.blueTop);
      b(-.3 + side * .91, 4.38, -.41, .12, .1, .12, COLORS.gold);
    }

    // Lv2 additions: a wider command deck and twin signal fins; the base keeps its identity.
    if (grand) {
      b(0, 2.61, -.16, 5.45, .22, 3.45, COLORS.white);
      b(0, 2.74, -.16, 5.22, .16, 3.21, COLORS.blueDeep);
      b(0, 2.91, -.16, 4.98, .19, 2.98, COLORS.blueLight);
      b(0, 3.1, -.16, 4.6, .07, 2.69, COLORS.blueTop);
      b(0, 2.68, 1.61, 5.48, .54, .27, COLORS.blueShade);
      for (let j = -4; j <= 4; j++) {
        b(j * .58, 2.75, 1.76, .47, .37, .08, '#38C4EA');
        b(j * .58, 3.02, 1.81, .43, .09, .03, COLORS.white);
      }
      b(0, 3.22, 1.59, 5.7, .16, .57, COLORS.gold);
      for (const side of [-1, 1]) {
        b(2.64 * side, 2.61, .11, .83, 1.3, 2.27, COLORS.white);
        b(2.64 * side, 3.91, .11, .91, .17, 2.38, COLORS.blueDeep);
        b(2.64 * side, 4.08, .11, .77, .11, 2.18, COLORS.blue);
        for (let i = 0; i < 3; i++) b(2.64 * side, 4.19, -.58 + i * .58, .49, .08, .27, COLORS.gold);
      }
      for (const side of [-1, 1]) {
        b(side * 1.73, 3.11, -.16, .55, .23, 2.5, COLORS.blueDeep);
        b(side * 1.73, 3.31, -.16, .38, .17, 2.28, COLORS.white);
        b(side * 1.73, 3.45, -.16, .27, .12, 2.13, COLORS.blue);
        b(side * 2.42, 3.1, -.16, .2, .68, .2, COLORS.blueDeep);
        b(side * 2.42, 3.45, -.16, .26, .12, .26, COLORS.gold);
        b(side * 1.35, 3.18, 1.14, .33, .27, .08, '#A9E5EC');
      }
      b(-.3, 4.1, -.41, 1.35, .36, 1.3, COLORS.white);
      b(-.3, 4.3, -.41, 1.1, .12, 1.08, COLORS.blue);
      b(-.3, 4.41, -.41, .85, .12, .85, COLORS.blueTop);
      b(-.3, 4.52, -.41, .55, .11, .55, COLORS.blueDeep);
      b(-.3, 4.63, -.41, .22, .14, .22, COLORS.gold);
      for (const side of [-1, 1]) {
        b(-.3 + side * .74, 4.35, -.41, .12, .91, .12, COLORS.blueDeep);
        b(-.3 + side * .74, 4.74, -.41, .2, .13, .2, COLORS.white);
      }
    }
  }

  _buildWorkshop(batch) {
    const x = BUILDING_LAYOUT.workshop.x, z = BUILDING_LAYOUT.workshop.z;
    const b = (dx, y, dz, w, h, d, c, a = 0) => box(batch, x + dx, y, z + dz, w, h, d, c, a);
    b(0, .18, 0, 5.72, .22, 4.68, '#364650');
    b(0, .4, 0, 5.46, .16, 4.43, COLORS.concrete);
    b(0, .55, -.2, 5.02, 1.47, 3.72, COLORS.cream);
    b(0, 1.98, -.2, 5.22, .16, 3.92, COLORS.blueDeep);
    b(0, 2.14, -.2, 5.34, .13, 4.08, '#C3D4CF');
    b(0, 2.27, -.2, 5.05, .18, 3.82, COLORS.blue);
    b(0, 2.45, -.2, 4.76, .11, 3.57, COLORS.blueLight);
    b(0, 2.56, -.2, 4.38, .09, 3.27, COLORS.blue);
    for (let i = -5; i <= 5; i++) {
      b(i * .41, 2.65, -.2, .072, .064, 3.22, '#5DB6EC');
      b(i * .41, 2.28, 1.75, .21, .06, .22, i % 2 ? COLORS.gold : COLORS.blueDeep);
    }
    // The broad blue workshop roof has a stepped monitor and readable amber gantry stripe.
    b(0, 2.66, -.2, 3.8, .08, 1.32, COLORS.blueDeep);
    b(0, 2.74, -.2, 3.62, .13, 1.1, '#A9D5D7');
    b(0, 2.87, -.2, 3.39, .07, .84, COLORS.blueDeep);
    for (let i = -3; i <= 3; i++) {
      b(i * .46, 2.94, -.2, .36, .055, .69, i % 2 ? '#5EB4CE' : '#86D7E4');
      b(i * .46, 2.995, -.42, .31, .035, .076, '#D6F6EE');
    }
    b(0, .7, 1.69, 2.14, 1.32, .17, COLORS.blueDeep);
    b(0, .79, 1.8, 1.81, 1.1, .08, '#92A9AA');
    for (let i = 0; i < 7; i++) b(0, .9 + i * .13, 1.853, 1.83, .045, .04, i % 2 ? '#3F6374' : '#607D87');
    b(0, 1.89, 1.89, 2.29, .11, .24, COLORS.gold);
    for (const side of [-1, 1]) {
      b(side * 2.34, .72, .15, .18, 1.45, .2, COLORS.blueDeep);
      b(side * 2.12, 1.02, 1.51, .3, .12, .1, COLORS.gold);
      b(side * 1.89, 1.04, 1.41, .17, .68, .17, COLORS.blue);
      b(side * 1.7, 1.07, 1.51, .35, .1, .07, '#CEE7DB');
      b(side * 1.71, 1.95, -1.41, .72, .23, .66, COLORS.steel);
      b(side * 1.71, 2.18, -1.41, .56, .1, .5, COLORS.ink);
      for (let i = 0; i < 4; i++) b(side * (1.52 + i * .12), 2.2, -1.41, .04, .07, .42, '#9CC2C5');
    }
    b(1.76, 2.65, -1.31, .72, .22, .71, COLORS.blueDeep);
    for (let i = 0; i < 4; i++) b(1.76, 2.87 + i * .27, -1.31, .5, .27, .51, i % 2 ? COLORS.orange : COLORS.white);
    b(1.76, 3.95, -1.31, .65, .125, .65, COLORS.steel);
    b(1.76, 4.075, -1.31, .45, .035, .45, COLORS.blueShade);
    for (let i = -2; i <= 2; i++) b(i * .31, .52, 2.18, .15, .38, .14, COLORS.blueDeep);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) b(side * 1.25, .59 + i * .36, 1.82, .14, .34, .27, i % 2 ? COLORS.gold : COLORS.blueDeep);
      for (let i = 0; i < 6; i++) b(side * 2.51, .6, -1.9 + i * .69, .12, 1.36, .12, COLORS.steel);
    }
  }

  _buildTraining(batch) {
    const x = BUILDING_LAYOUT.training.x, z = BUILDING_LAYOUT.training.z;
    const b = (dx, y, dz, w, h, d, c, a = 0) => box(batch, x + dx, y, z + dz, w, h, d, c, a);
    b(0, .18, 0, 5.96, .22, 4.68, '#364650');
    b(0, .4, 0, 5.72, .15, 4.42, COLORS.concrete);
    b(0, .55, -.16, 5.28, 1.35, 3.78, '#DBDCCB');
    b(0, 1.9, -.16, 5.41, .15, 3.91, COLORS.blueDeep);
    b(0, 2.05, -.16, 5.48, .16, 4.01, COLORS.white);
    b(0, 2.21, -.16, 5.2, .15, 3.75, '#547C8F');
    b(0, 2.36, -.16, 4.92, .1, 3.53, '#3F637B');
    // Four clipped roof blocks form a compact training-centre silhouette.
    for (let i = 0; i < 5; i++) {
      b(0, 2.46 + i * .075, -.16, 4.72 - i * .34, .075, 3.28 - i * .2, i % 2 ? '#1797A8' : '#20788C');
    }
    // 双折线军衔和侧壁旗帜，与工坊的长形采光带形成不同的屋顶识别。
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const px = -.21 + side * (.12 + .24 * i);
        b(px, 2.836, -.73 + .14 * i, .24, .074, .31, COLORS.white);
        b(px, 2.836, -.09 + .14 * i, .24, .074, .31, COLORS.gold);
      }
      b(2.25 * side, 2.21, -.16, .31, .36, 3.62, COLORS.cream);
      b(2.25 * side, 2.57, -.16, .18, .09, 3.54, '#4DADBF');
    }
    for (const side of [-1,1]) {
      b(side * 1.55, .29, 2.98, .16, .15, 1.1, COLORS.ink);
      for (let i=0;i<5;i++) b(side * (1.1 + i*.22), .39, 2.92, .13, .13, .73, i%2?COLORS.blueDeep:COLORS.white);
      for (let i=0;i<3;i++) b(side * 1.53, .47, 2.68+i*.31, .42, .08, .16, COLORS.gold);
    }
    b(-1.65, 2.52, .52, .1, 1.41, .11, COLORS.ink);
    b(-1.65, 3.93, .52, .16, .15, .16, COLORS.gold);
    b(-1.37, 3.27, .52, .52, .6, .09, '#1D8FFC');
    b(-.92, 3.2, .57, .4, .6, .12, '#0C65D6');
    b(-1.36, 3.51, .6, .23, .16, .035, COLORS.white);
    b(0, .72, 1.73, 1.54, 1.13, .18, COLORS.blueDeep);
    b(0, .82, 1.85, 1.26, .91, .07, '#7EB8C0');
    b(0, .84, 1.9, 1.02, .62, .04, '#344F66');
    for (const side of [-1, 1]) {
      b(side * 2.29, .68, .88, .2, 1.39, .2, COLORS.blueDeep);
      b(side * 2.12, .82, 1.64, .28, .93, .09, COLORS.blue);
      b(side * 2.12, 1.32, 1.71, .17, .15, .045, COLORS.gold);
      b(side * .96, .88, 1.78, .59, .8, .07, '#E5E6D2');
      b(side * .96, .98, 1.834, .4, .57, .045, '#6392A3');
      b(side * .96, 1.42, 1.86, .43, .07, .025, '#C2E9E8');
      b(side * 1.8, 2.44, -.22, .56, .24, .58, COLORS.ink);
      b(side * 1.8, 2.68, -.22, .4, .09, .42, '#A6B8B4');
    }
    // A training lane and colored lane blocks are part of the centre's recognizable silhouette.
    b(0, .19, 2.95, 4.58, .11, 1.06, '#85979A');
    for (let i = 0; i < 7; i++) {
      const x0 = -1.72 + i * .57;
      b(x0, .27, 2.97, .34, .12, .74, i % 2 ? '#43667A' : '#5E8394');
      b(x0, .34, 2.97, .21, .04, .58, i % 2 ? '#B5D5D0' : '#E2C78B');
    }
    for (const side of [-1, 1]) {
      b(side * 2.22, .25, 3.04, .18, .35, .18, COLORS.ink);
      b(side * 2.22, .44, 3.04, .25, .08, .25, COLORS.gold);
    }
    b(1.96, .55, -.98, .6, .43, .54, '#75878B');
    b(1.96, .98, -.98, .5, .12, .45, COLORS.ink);
  }

  _buildRuins(key, batch) {
    const p = BUILDING_LAYOUT[key];
    const b = (x, y, z, w, h, d, c, a = 0) => box(batch, p.x + x, y, p.z + z, w, h, d, c, a);
    b(0, .18, 0, p.w + .42, .16, p.d + .36, '#485660');
    b(0, .34, 0, p.w + .1, .1, p.d + .04, '#8F8873');
    const debris = [COLORS.rust, '#606E6B', '#A58667', '#56646A', '#B09B76'];
    for (let i = 0; i < 11; i++) {
      const x = (i % 4 - 1.5) * .86 + (i % 2) * .17;
      const z = (Math.floor(i / 4) - 1) * .91;
      b(x, .43, z, .42 + (i % 3) * .12, .18 + (i % 2) * .16, .4 + (i % 4) * .09, debris[i % debris.length], (i % 2 ? .16 : -.2));
    }
    for (const side of [-1, 1]) {
      b(side * (p.w * .39), .41, -.25, .22, .98 + side * .1, .23, '#68797A', side * .1);
      b(side * (p.w * .36), 1.34, -.22, 1.13, .18, .2, side > 0 ? COLORS.blueDeep : '#8A5B43', side * -.08);
    }
    b(-.3, .43, p.d * .38, 1.18, .32, .44, '#5E6C69', -.09);
    b(1.1, .45, -p.d * .24, .72, .21, .66, '#53636A', .12);
    b(-1.34, .42, .91, .64, .37, .56, '#98714B', .2);
    b(.1, .43, -1.1, .49, .27, .43, '#9D8060', -.1);
    // 残损时也要读得出战场上的蓝顶仓库，以及另一侧的露天训练靶场。
    if (key === 'workshop') {
      b(-.46, .44, -1.76, 3.97, 1.34, .31, '#BBAB89');
      b(-2.28, .44, -.75, .35, 1.47, 2.56, '#C7B397');
      b(-1.26, .44, .63, 2.34, 1.36, .24, '#8C7864');
      b(-1.19, .53, .78, 1.76, 1.05, .16, COLORS.ink);
      for (let j = 0; j < 4; j++) b(-1.19, 1.44 - j * .17, .89, 1.58, .11, .08, COLORS.steel);
      b(-1.21, 1.62, .82, 2.11, .14, .39, '#E29B39');
      for (let j = 0; j < 7; j++) {
        const x = -2.29 + j * .44, d = [2.91, 2.69, 2.84, 2.56, 2.7, 1.86, .89][j];
        b(x, 1.9, -2.04 + d / 2, .44, .22, d, j % 3 ? '#2868A2' : '#387EAB');
        b(x - .15, 2.12, -2.04 + d / 2, .074, .06, d, '#80B1CB');
      }
      b(-1.26, 2.12, -.94, 2.38, .14, .44, '#619FBF');
      b(1.68, .44, -1.37, .83, .43, .85, '#62504A');
      for (let i = 0; i < 3; i++) b(1.68, .87 + i * .37, -1.37, .56, .37, .55, i === 1 ? '#D9C899' : COLORS.rust);
      b(1.68, 1.98, -1.37, .61, .08, .57, COLORS.ink);
      b(1.13, .75, .48, 1.31, .14, .58, '#3775A1', -.42);
      b(1.61, .89, .55, .88, .12, .22, '#BF7144', -.42);
    } else if (key === 'training') {
      b(0, .44, -1.76, 4.97, .93, .49, '#816D56');
      b(.96, 1.37, -1.76, 2.94, .5, .51, '#708781');
      b(1.4, 1.87, -1.76, 2.31, .13, .67, '#B0ADA0');
      b(2.25, .44, -.54, .39, 1.28, 2.51, '#687773');
      for (let j = 0; j < 4; j++) b(2.26, 1.72, -1.48 + j * .6, .52, .23 + (j % 2) * .24, .53, '#91896E');
      for (let j = 0; j < 2; j++) {
        const x = -.68 + j * 1.53, y = 1.19 + j * .31;
        b(x, .44, -1.08, .13, y, .12, COLORS.ink);
        b(x, y, -1.06, 1.04, 1, .13, '#A5553F');
        b(x, y+.18, -.97, .68, .64, .09, '#E1D7AF');
        b(x, y+.33, -.91, .34, .34, .06, '#AF4E33');
      }
      for (let j = 0; j < 4; j++) b(-2.21 + j * .58, .44, .88, .54, .38, .33, '#C0A573');
      b(-2.13, .44, -1.38, .12, 1.98, .12, COLORS.ink);
      b(-1.83, 1.83, -1.38, .55, .49, .09, '#61798E');
      b(-1.43, 2.04, -1.34, .31, .23, .09, '#899CAF');
    }
    for (const side of [-1, 1]) {
      b(side * .89, .44, 1.96, .15, .72, .18, COLORS.ink);
      b(side * .89, 1.16, 1.96, .22, .1, .2, COLORS.gold);
      for (let i = 0; i < 4; i++) {
        b(side * (1.77 + i * .18), .44, 1.51 + Math.sin(i) * .25, .21, .18 + i * .06, .23, i % 2 ? '#6F963D' : '#95B254');
      }
    }
    for (let i = -4; i <= 4; i++) b(.25 * i, .79, 2.04, .25, .28, .11, i % 2 ? COLORS.ink : COLORS.gold);
    if (key === 'hq') {
      for (const side of [-1, 1]) {
        b(side * .62, 1.33, -.26, .28, 1.82, .28, '#596F73', side * .06);
        b(side * .62, 2.14, -.26, .68, .25, .65, COLORS.rust, side * .05);
      }
      b(-.65, .7, 1.63, 1.24, .12, .32, COLORS.blueDeep);
      b(-.65, .83, 1.63, .98, .09, .12, COLORS.white);
    }
  }

  _buildScaffold(key, batch) {
    const p = BUILDING_LAYOUT[key];
    const b = (x, y, z, w, h, d, c, a = 0) => box(batch, p.x + x, y, p.z + z, w, h, d, c, a);
    const w = p.w + .42, d = p.d + .38, height = key === 'hq' ? 4.8 : 2.7;
    b(0, .38, 0, w + .38, .12, d + .32, '#64747A');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b(sx * w * .48, .46, sz * d * .48, .14, height * .74, .14, '#627985');
      b(sx * w * .48, height * .74 + .43, sz * d * .48, .21, .14, .21, COLORS.gold);
    }
    for (let row = 0; row < 3; row++) {
      const y = .81 + row * (height * .21);
      b(0, y, -d * .48, w, .12, .12, row % 2 ? COLORS.gold : '#A4B3B0');
      b(0, y, d * .48, w, .12, .12, row % 2 ? '#A4B3B0' : COLORS.gold);
      b(-w * .48, y, 0, .12, .12, d, '#879A9B');
      b(w * .48, y, 0, .12, .12, d, '#879A9B');
    }
    for (let i = 0; i < 6; i++) {
      const x = -w * .4 + i * w * .16;
      const y = .55 + i * .31;
      b(x, y, d * .48, .12, .33, .09, i % 2 ? COLORS.gold : '#A7B6B5');
    }
    // A small tower crane is unique to HQ and reads as an upgrade in progress.
    if (key === 'hq') {
      b(p.w * .37, 1.03, -.1, .25, 3.55, .25, COLORS.blueDeep);
      b(p.w * .37, 4.55, -.1, 2.75, .19, .18, COLORS.gold);
      b(p.w * .37 - 1.02, 4.55, -.1, .14, 1.08, .14, '#819496');
      b(p.w * .37 - 1.02, 3.52, -.1, .9, .11, .13, '#819496');
      b(p.w * .37 + .97, 4.16, -.1, .16, .92, .16, '#819496');
      b(p.w * .37 + .97, 3.7, -.1, .32, .16, .31, COLORS.gold);
    }
  }

  _buildBuildings() {
    this._modelMeshes = {};
    this._ruinMeshes = {};
    this._scaffoldMeshes = {};
    this._progressMeshes = {};

    const buildModel = (key, grand = false) => {
      const mesh = this._meshFrom(`city/${key}${grand ? '-lv2' : '-lv1'}`, b => {
        if (key === 'hq') this._buildHQ(b, grand);
        if (key === 'workshop') this._buildWorkshop(b);
        if (key === 'training') this._buildTraining(b);
      });
      projectedShade(mesh, BUILDING_LAYOUT[key]);
      mesh.visible = false;
      return mesh;
    };
    this._modelMeshes.hq1 = buildModel('hq', false);
    this._modelMeshes.hq2 = buildModel('hq', true);
    this._modelMeshes.workshop = buildModel('workshop');
    this._modelMeshes.training = buildModel('training');

    // 左翼信号阵列绕底座旋转，露出的馈源和背面支架都随天线转动。
    this._radar = this._meshFrom('city/rotating-array', b => {
      box(b, 0, 0, 0, .86, .18, .7, COLORS.blueDeep);
      box(b, 0, .18, 0, .44, .52, .34, COLORS.white);
      box(b, 0, .64, 0, 1.45, .59, .26, COLORS.blueDeep);
      box(b, 0, .72, .13, 1.47, .39, .12, COLORS.white);
      for (let i = -2; i <= 2; i++) {
        box(b, i * .27, .75, .22, .21, .31, .08, i === 0 ? COLORS.gold : COLORS.blueTop);
        box(b, i * .27, .73, -.17, .12, .37, .11, COLORS.steel);
      }
      box(b, 0, .87, .44, .1, .11, .56, COLORS.ink);
      box(b, 0, .84, .7, .22, .18, .14, COLORS.gold);
    });

    for (const key of KEYS) {
      this._ruinMeshes[key] = this._meshFrom(`city/${key}-ruin`, b => this._buildRuins(key, b));
      this._ruinMeshes[key].visible = false;
      this._scaffoldMeshes[key] = this._meshFrom(`city/${key}-construction`, b => this._buildScaffold(key, b));
      this._scaffoldMeshes[key].visible = false;
      const p = BUILDING_LAYOUT[key];
      projectedShade(this._ruinMeshes[key], p);
      if (key !== 'hq') projectedShade(this._scaffoldMeshes[key], p);

      // 预制七组钢架横梁。施工只改变实例数；中间的空隙能看到下面的梁与地基。
      const progressMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ toneMapped: false }), 7 * 6);
      const helper = this._tempObject;
      const isHQ = key === 'hq';
      let index = 0;
      const beam = (x, y, z, w, h, d, color) => {
        helper.position.set(p.x + x, y, p.z + z);
        helper.scale.set(w, h, d);
        helper.updateMatrix();
        progressMesh.setMatrixAt(index, helper.matrix);
        progressMesh.setColorAt(index++, new THREE.Color(color));
      };
      for (let j = 0; j < 7; j++) {
        const y = isHQ ? 2.68 + j * .16 : .66 + j * .31;
        const w = p.w * .8, d = p.d * .79, h = isHQ ? .15 : .29;
        const paint = j === 6 ? COLORS.blueLight : j % 2 ? '#899EAB' : '#DDCC9F';
        for (const side of [-1, 1]) {
          beam(0, y, side * d * .47, w, h, .24, paint);
          beam(side * w * .47, y, 0, .24, h, d - .4, '#577280');
          beam(side * w * .19, y + h * .3, 0, j > 4 ? 1.41 : .31, .14, d, j > 4 ? COLORS.blue : COLORS.gold);
        }
      }
      progressMesh.name = `city/${key}-construction-progress`;
      progressMesh.frustumCulled = false;
      progressMesh.count = 0;
      this.scene.add(progressMesh);
      this._progressMeshes[key] = progressMesh;
      progressMesh.visible = false;
    }

    const training = BUILDING_LAYOUT.training;
    this._trainingRig = this._meshFrom('city/training-current-drill', b => {
      const x = training.x + 1.72, z = training.z + 3.12;
      box(b, x, .38, z, .42, .48, .4, '#6F5643');
      box(b, x, .84, z, .3, .32, .28, '#926C4A');
      box(b, x, 1.12, z, .52, .15, .5, '#B39467');
      box(b, x, 1.29, z, .12, .58, .12, COLORS.ink);
      box(b, x, 1.57, z, .36, .15, .36, COLORS.gold);
      box(b, x - .36, 1.45, z, .24, .1, .11, COLORS.blueDeep);
      box(b, x + .36, 1.45, z, .24, .1, .11, COLORS.blueDeep);
    });
    this._trainingRig.visible = false;
    this._trainingHalo = new THREE.Mesh(
      new THREE.RingGeometry(.84, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0x68d8ff, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    this._trainingHalo.name = 'city/training-current-drill-halo';
    this._trainingHalo.rotation.x = -Math.PI / 2;
    this._trainingHalo.position.set(training.x + 1.72, GROUND + .05, training.z + 3.12);
    this._trainingHalo.scale.set(.68, .58, 1);
    this._trainingHalo.visible = false;
    this._trainingHalo.renderOrder = 1;
    this.scene.add(this._trainingHalo);

    this._activityMeshes = [];
    this._activityRig = this._meshFrom('city/workshop-active-machinery', b => {
      const x = BUILDING_LAYOUT.workshop.x - 1.7, z = BUILDING_LAYOUT.workshop.z - 1.42;
      box(b, x, 2.5, z, .18, .58, .18, COLORS.blueDeep);
      box(b, x, 2.79, z, .5, .15, .5, COLORS.gold);
      box(b, x, 2.88, z, .32, .12, .32, COLORS.white);
      box(b, x - .62, 2.53, z - .29, .21, .2, .21, COLORS.ink);
      box(b, x + .62, 2.53, z + .29, .21, .2, .21, COLORS.ink);
      box(b, x, 2.05, z + .76, .62, .24, .32, COLORS.steel);
      box(b, x, 2.3, z + .76, .42, .12, .16, COLORS.gold);
    });
    this._activityRig.visible = false;
    const parts = [
      { type: 'mill', x: BUILDING_LAYOUT.workshop.x - 1.7, z: BUILDING_LAYOUT.workshop.z - 1.42 },
      { type: 'press', x: BUILDING_LAYOUT.workshop.x + 1.6, z: BUILDING_LAYOUT.workshop.z + 1.2 },
      { type: 'hammer', x: BUILDING_LAYOUT.training.x + 1.72, z: BUILDING_LAYOUT.training.z + 3.12 },
      { type: 'turntable', x: BUILDING_LAYOUT.training.x + 1.0, z: BUILDING_LAYOUT.training.z - .98 }
    ];
    for (const part of parts) {
      const group = new THREE.Group();
      group.name = `city/${part.type}-moving-part`;
      const batch = new Batch();
      if (part.type === 'mill') {
        box(batch, 0, -.12, 0, .48, .12, .48, COLORS.ink);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          box(batch, .37 * Math.cos(a), 0, -.37 * Math.sin(a), .53, .11, .18, i % 2 ? COLORS.white : COLORS.gold, a);
        }
        box(batch, 0, .06, 0, .25, .14, .25, COLORS.blueDeep);
        group.position.set(part.x, 3.09, part.z);
      } else if (part.type === 'press') {
        box(batch, 0, 0, 0, .4, .38, .4, COLORS.blueDeep);
        box(batch, 0, .38, 0, .6, .13, .6, COLORS.steel);
        box(batch, 0, .48, 0, .45, .14, .45, COLORS.gold);
        group.position.set(part.x, 2.48, part.z);
      } else if (part.type === 'hammer') {
        box(batch, 0, .08, 0, .3, .1, .3, COLORS.ink);
        box(batch, 0, .34, 0, .13, .47, .13, COLORS.blueDeep);
        box(batch, 0, .64, 0, .5, .14, .48, COLORS.gold);
        group.position.set(part.x, 1.02, part.z);
      } else {
        box(batch, 0, -.16, 0, .58, .29, .55, COLORS.blueDeep);
        box(batch, 0, .13, 0, .79, .26, .68, COLORS.white);
        box(batch, 0, .39, 0, .48, .12, .56, COLORS.gold);
        box(batch, 0, .22, .55, .16, .13, .78, COLORS.blueShade);
        box(batch, 0, .19, .94, .22, .2, .23, COLORS.steel);
        group.position.set(part.x, 2.91, part.z);
      }
      const mesh = batch.mesh();
      group.add(mesh);
      group.userData.animation = part.type;
      this.scene.add(group);
      this._activityMeshes.push(group);
    }

    this._lightGlow = this._meshFrom('city/streetlight-warm-glow', batch => {
      for (const [x, z] of LAMPS) box(batch, x, 1.7, z, .42, .34, .42, '#FFDB8C');
    });
    this._lightGlow.material.transparent = true;
    this._lightGlow.material.depthWrite = false;

    this._buildingDust = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xf5cb87, transparent: true, opacity: .52, toneMapped: false, depthWrite: false }),
      8 * KEYS.length
    );
    this._buildingDust.name = 'city/repair-dust-flashes';
    this._buildingDust.count = 0;
    this._buildingDust.frustumCulled = false;
    this.scene.add(this._buildingDust);
  }

  _buildSelectionRings() {
    for (const key of ['hq', 'workshop', 'training']) {
      const p = BUILDING_LAYOUT[key];
      const geometry = new THREE.RingGeometry(.94, 1, 64);
      const material = new THREE.MeshBasicMaterial({
        color: 0x77e5ff, transparent: true, opacity: .9, side: THREE.DoubleSide,
        depthWrite: false, toneMapped: false
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(p.x, .38, p.z);
      mesh.scale.set(p.w * .6, p.d * .6, 1);
      mesh.visible = false;
      mesh.renderOrder = 1;
      this.scene.add(mesh);
      this._rings[key] = mesh;
    }
  }

  _vehicleMesh(name, draw) {
    const group = new THREE.Group();
    group.name = name;
    const batch = new Batch();
    draw((x, y, z, w, h, d, c, a = 0) => box(batch, x, y, z, w, h, d, c, a));
    const mesh = batch.mesh();
    mesh.frustumCulled = false;
    group.add(mesh);
    this.scene.add(group);
    this._vehicles.push({ group, mesh });
    return group;
  }

  _buildVehicles() {
    this._vehicles = [];
    this.train = this._vehicleMesh('city/miniature-freight-train', b => {
      b(-.4, .16, 0, 1.65, .22, 1.3, '#303D49');
      b(-.48, .38, 0, 1.44, .52, 1.18, '#DE6239');
      b(.05, .78, 0, .73, .5, 1.1, '#F27842');
      b(.05, .96, 0, .65, .1, 1.03, '#F3C77B');
      for (const side of [-1, 1]) {
        b(-.06, .77, side * .57, .53, .3, .04, '#385B71');
        b(.35, .78, side * .61, .21, .12, .04, '#DFF0DB');
      }
      for (let car = 0; car < 3; car++) {
        const x = 1.42 + car * 2.25;
        const colors = ['#28A49D', '#D99B3D', '#557EB0'];
        b(x, .16, 0, 1.96, .21, 1.3, '#303D49');
        b(x, .36, 0, 1.84, .63, 1.22, colors[car]);
        b(x, 1.01, 0, 1.95, .09, 1.32, '#30495A');
        for (let i = -3; i <= 3; i++) b(x + i * .23, .45, .63, .07, .46, .04, '#E6D6B2');
      }
      for (let x = -1.03; x < 7.9; x += 1.12) {
        for (const side of [-1, 1]) {
          b(x, .12, side * .48, .33, .23, .22, '#202B36');
          b(x, .15, side * .48, .19, .1, .24, '#9CA8A5');
        }
      }
      b(-1.2, .43, 0, .14, .08, 1.0, '#FFE9A7');
    });
    this.serviceTruck = this._vehicleMesh('city/quay-service-truck', b => {
      b(0, .14, 0, 1.12, .23, 1.15, '#243747');
      b(0, .33, -.08, 1.0, .46, .87, '#377C9B');
      b(-.05, .76, -.12, .73, .45, .76, '#E9D9B7');
      b(-.05, .94, -.12, .65, .08, .69, '#399FE2');
      for (const side of [-1, 1]) {
        b(-.12, .77, side * .27, .52, .21, .04, '#305A70');
        b(-.53, .2, side * .42, .26, .24, .16, '#1C2833');
        b(.42, .2, side * .42, .26, .24, .16, '#1C2833');
        b(-.5, .37, side * .57, .1, .1, .05, '#FFE0A0');
        b(.49, .34, side * .57, .1, .11, .05, '#E95A48');
      }
      b(.28, .54, .1, .32, .15, .54, '#D68C43');
      b(.28, .7, .1, .3, .1, .5, '#F1BD62');
    });

    this.boat = this._vehicleMesh('city/pixel-harbor-launch', b => {
      b(0, .06, 0, .95, .18, 2.05, '#1F4D66');
      b(0, .13, 0, .75, .16, 1.75, '#D9C29A');
      b(0, .31, -.18, .6, .36, .72, '#F0EEE0');
      b(0, .49, -.18, .45, .08, .54, '#4E8091');
      b(0, .53, -.18, .1, .12, .08, '#FFE6A0');
      b(0, .33, .58, .13, .36, .12, '#294453');
      b(0, .67, .58, .31, .12, .33, '#F2B743');
    });
  }

  _buildParticles() {
    this._particleCapacity = 72;
    this._particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .58, depthWrite: false, toneMapped: false }),
      this._particleCapacity
    );
    this._particleMesh.count = 0;
    this._particleMesh.frustumCulled = false;
    this._particleMesh.name = 'city/repair-dust-and-workshop-smoke';
    this.scene.add(this._particleMesh);
    this._particleSpecs = [];
    for (let i = 0; i < this._particleCapacity; i++) {
      const key = KEYS[Math.floor(i / 24)];
      const p = BUILDING_LAYOUT[key];
      const k = i % 24;
      const angle = k * TAU / 24;
      this._particleSpecs.push({key, x: p.x + Math.cos(angle) * p.w * .57, z: p.z + Math.sin(angle) * p.d * .58, phase: (k * 11 % 24) / 24});
    }
  }

  resize(w, h) {
    this.w = Math.max(1, w || this.w);
    this.h = Math.max(1, h || this.h);
    // Match the tall base-campus composition while allowing wider formats to show extra lawn.
    const scale = this._scale = Math.min(this.w / 16.8, this.h / 32.9) * this.zoom;
    const halfW = this.w / (2 * scale), halfH = this.h / (2 * scale);
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    this._updateAnchors();
    return this.camera;
  }

  _stateBuildings(state, now) {
    for (const key of KEYS) {
      const level = buildingLevel(state, key);
      const endAt = buildingEndAt(state, key);
      const underConstruction = endAt > now;
      const duration = Math.max(1, (BUILDINGS[key]?.seconds ?? 3) * 1000);
      const progress = underConstruction ? clamp(1 - (endAt - now) / duration, 0, 1) : 1;
      const ready = level > 0 && !underConstruction;
      if (key === 'hq') {
        this._modelMeshes.hq1.visible = level === 1;
        this._modelMeshes.hq2.visible = level >= 2;
      } else {
        this._modelMeshes[key].visible = ready;
      }
      // 解锁由战役层决定；尚未解锁和已解锁未修复时都保留实体可拾取。
      this._ruinMeshes[key].visible = !ready && !underConstruction;
      this._scaffoldMeshes[key].visible = underConstruction;
      this._rings[key].visible = this._selected === key;
      this._rings[key].material.color.set(underConstruction ? 0xffc96f : 0x77e5ff);
      this._rings[key].material.opacity = .8 + .13 * Math.sin(this._time * 4.2);
      const info = this._buildingInfo[key];
      if (level < info.level || this._reduced) info.builtAt = undefined;
      else if (level > info.level && ready) info.builtAt = this._time;
      info.level = level;
      info.underConstruction = underConstruction;
      info.progress = progress;
      info.ready = ready;
    }
  }

  _updateParticles(state, time, reduce) {
    const mesh = this._particleMesh;
    if (reduce) {
      mesh.count = 0;
      return;
    }
    let count = 0;
    for (let i = 0; i < this._particleSpecs.length; i++) {
      const item = this._particleSpecs[i], info = this._buildingInfo[item.key];
      const smoke = item.key === 'workshop' && info.ready && (state.buildings.workshop.storedAlloy ?? 0) < RULES.capacity;
      if (!info.underConstruction && !smoke) continue;
      const p = BUILDING_LAYOUT[item.key];
      if (smoke && i % 3 !== 0) continue;
      const age = (time * (smoke ? .55 : 1.28) + item.phase) % 1;
      const x = smoke ? p.x + 1.76 + age * .98 + .12 * Math.sin(i + time) : item.x + Math.sin(time * 1.5 + i) * .23;
      const y = smoke ? 4.12 + age * 1.32 : .48 + age * 1.25 + info.progress * .71;
      const z = smoke ? p.z - 1.31 - age * .34 : item.z + Math.cos(time * 1.13 + i * .7) * .25;
      const size = (smoke ? .28 : .19) * (1 - age * .79);
      this._tempObject.position.set(x, y, z);
      this._tempObject.rotation.set(age * 1.2, time * .3 + i, age * 1.7);
      this._tempObject.scale.set(size, size * (smoke ? 1.45 : 1), size);
      this._tempObject.updateMatrix();
      mesh.setMatrixAt(count++, this._tempObject.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = count > 0;
  }

  _updateActivity(now, reduce, state) {
    const workshop = this._buildingInfo.workshop.ready;
    const training = this._buildingInfo.training.ready;
    const hq = this._buildingInfo.hq;
    this._radar.visible = hq.ready;
    this._radar.position.set(.27, hq.level === 2 ? 3.57 : 2.69, -5.74);
    this._radar.rotation.y = now * 1.65;
    this._activityRig.visible = workshop;
    this._activityMeshes[0].visible = workshop;
    this._activityMeshes[1].visible = workshop;
    this._activityMeshes[2].visible = training && Boolean(state?.training);
    this._activityMeshes[3].visible = training;
    const running = workshop && (state.buildings.workshop.storedAlloy ?? 0) < RULES.capacity;
    this._activityMeshes[0].rotation.y = running ? now * 3.5 : 0;
    const press = this._activityMeshes[1];
    const pulse = running ? Math.abs(Math.sin(now * 3.9)) : 0;
    press.position.y = 2.53 + pulse * .34;
    this._activityMeshes[2].rotation.x = -.08 - Math.abs(Math.sin(now * 7)) * .24;
    this._activityMeshes[2].position.y = 1.02 - Math.abs(Math.sin(now * 7)) * .21;
    this._activityMeshes[3].rotation.y = Math.sin(now * (state?.training ? 4.5 : .83)) * .9;
    this._lightGlow.visible = workshop || training;
    this._lightGlow.material.opacity = .22 + .09 * Math.sin(now * 2.4);
    let index = 0;
    for (const key of KEYS) {
      const info = this._buildingInfo[key], builtAt = info.builtAt;
      if (builtAt === undefined || now < builtAt || now - builtAt >= .92 || reduce) continue;
      const age = (now - builtAt) / .92;
      const p = BUILDING_LAYOUT[key];
      for (let i = 0; i < 8; i++) {
        this._tempObject.position.set(p.x + Math.cos(i * .79) * (p.w * .5 + age * .98), 1.7 + Math.sin(age * 2.9) * 2.35, p.z + Math.sin(i * .79) * (p.d * .5 + age));
        this._tempObject.rotation.set(age * 2 + i, age * 3, age * 1.3);
        this._tempObject.scale.set(.17 * (1 - age * .7), .16 * (1 - age * .7), .18 * (1 - age * .7));
        this._tempObject.updateMatrix();
        this._buildingDust.setMatrixAt(index++, this._tempObject.matrix);
      }
    }
    this._buildingDust.count = index;
    this._buildingDust.visible = index > 0;
    if (index) this._buildingDust.instanceMatrix.needsUpdate = true;
  }

  _updateConstructionProgress() {
    for (const key of KEYS) {
      const info = this._buildingInfo[key];
      const mesh = this._progressMeshes[key];
      mesh.visible = info.underConstruction;
      mesh.count = info.underConstruction ? Math.ceil(info.progress * 7) * 6 : 0;
    }
  }

  _updateTroops(state, time) {
    const army = state.army;
    this._units.length = 0;
    for (let i = 0; i < (army?.length || 0) && this._units.length < this._displaySlots.length; i++) {
      const member = army[i];
      if (!member || member.status !== 'AVAILABLE' || !UNIT_TYPES[member.type]) continue;
      const unit = this._displaySlots[this._units.length];
      unit.id = member.id;
      unit.type = member.type;
      this._units.push(unit);
    }
    // 两排随库存自适应，步兵穿插在装甲边；缩放复用批次而不改兵种模型。
    const count = this._units.length, columns = count > 6 ? Math.ceil(count / 2) : count;
    const size = count > 14 ? .78 : count > 12 ? .88 : .96;
    const spacing = Math.min(1.93, 11.8 / Math.max(1, columns));
    for (const mesh of this.troops.meshes) mesh.scale.setScalar(size);
    for (let i = 0; i < count; i++) {
      const unit = this._units[i], row = i >= columns ? 1 : 0;
      const n = row ? count - columns : columns;
      unit.x = (1.05 + (i % columns - (n - 1) * .5) * spacing) / size;
      unit.z = (count > 6 ? (row ? 8.68 : 6.49) : 7.44 + (i % 2) * .18) / size;
      unit.angle = .17 + .036 * Math.sin(time * .74 + unit.phase);
      unit.aim = unit.angle + .12 * Math.sin(time * .94 + unit.phase);
    }
    this.troops.draw(this._units, time);
    this._contacts.count = 0;
    for (let i = 0; i < this._units.length; i++) {
      const unit = this._units[i];
      const scale = unit.type === 'rifle' ? .49 : unit.type === 'scout' ? .78 : .94;
      this._tempObject.position.set(unit.x * size + .18, GROUND + .012, unit.z * size - .13);
      this._tempObject.rotation.set(-Math.PI / 2, 0, 0);
      this._tempObject.scale.set(scale * size, scale * size * (unit.type === 'rifle' ? .76 : 1.16), 1);
      this._tempObject.updateMatrix();
      this._contacts.setMatrixAt(i, this._tempObject.matrix);
    }
    this._contacts.count = this._units.length;
    if (this._contacts.count) this._contacts.instanceMatrix.needsUpdate = true;
  }

  _updateAnchors() {
    const s = this._scale, a = Math.cos(this.yaw), b = Math.sin(this.yaw);
    const c = Math.cos(this.elevation), t = Math.sin(this.elevation);
    for (let i = 0; i < this._anchors.length; i++) {
      const anchor = this._anchors[i], p = BUILDING_LAYOUT[anchor.id];
      const point = this._projectVector.set(p.x, 0, p.z).project(this.camera);
      const base = (1 - point.y) * this.h * .5;
      anchor.x = (1 + point.x) * this.w * .5;
      const hit = this._hits[i], w = p.w * .5 + .38, d = p.d * .5 + .38;
      anchor.y = Math.max(.17 * this.h + 18, base - p.lift * s - 23);
      const dx = (a * w + b * d) * s, dz = (b * w + a * d) * t * s;
      hit.left = anchor.x - dx - 6;
      hit.right = anchor.x + dx + 6;
      hit.bottom = base + dz + (anchor.id === 'training' ? .8 * s : 5);
      hit.top = Math.min(anchor.y + 15, base - dz - Math.min(3.1, p.top) * c * s - 4);
      hit.center.x = anchor.x;
      hit.center.y = base - p.top * .39 * c * s;
    }
    return this._anchors;
  }

  draw(state, time = 0, dt = 0, extra = {}) {
    this._selected = extra?.selected ?? null;
    this._reduced = Boolean(extra?.reduce);
    this._time = this._reduced ? 0 : Number.isFinite(time) ? time : 0;
    this._stateBuildings(state, Number.isFinite(extra?.now) ? extra.now : Date.now());
    this._updateConstructionProgress();
    this._updateTroops(state, this._time);
    this._updateParticles(state, this._time, this._reduced);
    this._updateActivity(this._time, this._reduced, state);

    const training = state?.training;
    const trainingActive = Boolean(training && this._buildingInfo.training.ready);
    this._trainingRig.visible = trainingActive;
    this._trainingHalo.visible = trainingActive && !this._reduced;
    if (trainingActive) {
      const scale = .9 + .11 * Math.sin(this._time * 5.6);
      this._trainingHalo.scale.set(.68 * scale, .58 * scale, 1);
      this._trainingHalo.material.opacity = .54 + .3 * (.5 + .5 * Math.sin(this._time * 5.6));
      this._trainingHalo.material.color.set(training.type === 'guardian' ? 0xffc56b : training.type === 'scout' ? 0x74d8ff : 0x9af0d2);
    }

    const trainX = 13.6 - ((this._time * 2.85 + 18) % 37);
    this.train.position.set(trainX, .406, -11.02);
    this.train.visible = trainX > -19.3 && trainX < 10.8;
    this.serviceTruck.position.set(-1.3 + 9.62 * Math.cos(this._time * .45), .046, 11.12);
    this.serviceTruck.rotation.y = Math.sin(this._time * .45) > 0 ? 0 : Math.PI;
    this.serviceTruck.visible = this._buildingInfo.workshop.ready;
    this.boat.position.set(5.41, .15 + Math.sin(this._time * 1.65) * .044, -6.47 + Math.sin(this._time * .47) * .65);
    this.boat.rotation.y = .22 + Math.sin(this._time * .66) * .08;
    return this._anchors;
  }

  anchors() {
    return this._anchors;
  }

  pick(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > this.w || y > this.h) return null;
    for (const p of this._anchors) if (Math.abs(x-p.x) <= 47 && Math.abs(y-p.y) <= 17) return p.id;
    let result = null, best = Infinity;
    for (const hit of this._hits) {
      if (x < hit.left || x > hit.right || y < hit.top || y > hit.bottom) continue;
      const nx = (x - hit.center.x) / Math.max(1, (hit.right - hit.left) * .5);
      const ny = (y - hit.center.y) / Math.max(1, (hit.bottom - hit.top) * .5);
      const score = nx * nx + ny * ny;
      if (score < best) { result = hit.id; best = score; }
    }
    return result;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.troops.dispose();
    const owned = [this.groundPlane, this._contacts, ...this._batchMeshes, ...Object.values(this._rings),
      ...Object.values(this._progressMeshes), ...this._vehicles.map(v => v.group),
      ...this._activityMeshes,
      this._trainingHalo, this._buildingDust, this._particleMesh];
    for (const node of owned) {
      node.removeFromParent();
      node.traverse(obj => {
        if (obj.isInstancedMesh) obj.dispose();
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
      });
    }
    this._batchMeshes.length = 0;
    this._vehicles.length = 0;
    this._activityMeshes.length = 0;
  }
}
