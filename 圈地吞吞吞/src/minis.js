import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// sRGB 调色板。只有写入顶点时才转为线性 RGB，所有零件共用一个材质槽。
const WHITE = 0xfff8e9, CREAM = 0xffe6b5, GOLD = 0xffbf32, LEMON = 0xffe35a;
const NAVY = 0x203353, GLASS = 0x286083, SKY = 0x65c9f3, GLINT = 0xaaf2ff;
const SILVER = 0xb4cbd9, ICE = 0xf0fbff, WOOD = 0xbb6a3b, BARK = 0x8e482f;
const RED = 0xff514c, MINT = 0x37c7a6, LIME = 0x9bd944, LEAF = 0x39b758;
const PALETTES = [
  { paint: 0xff5655, dark: 0xd93646, light: 0xff8a66, trim: 0x259fa7, label: GOLD,
    apple: 0xf83246, can: 0x13b7e9, box: 0xe7a057, wood: 0xf7a64b, bin: 0x23c690,
    foliage: [0x259e62, 0x41c85f, 0x78df58, 0xacf464], roof: 0xff6253, shop: 0x22bdb5, icing: 0xff71a2 },
  { paint: 0x29b9ef, dark: 0x1678be, light: 0x73dcff, trim: 0xf48343, label: 0x33c6ee,
    apple: 0xff5135, can: 0xff6447, box: 0xd68d4c, wood: 0xec8050, bin: 0x249de5,
    foliage: [0x138f6a, 0x23bb83, 0x53d899, 0x9aec67], roof: 0x25a6e3, shop: 0xff7964, icing: 0x69e1cf },
  { paint: 0xffbf25, dark: 0xe97a2e, light: 0xffdb53, trim: 0x38ae92, label: 0xff8244,
    apple: 0xe92b54, can: 0x23c79d, box: 0xf0b572, wood: 0xffbc53, bin: 0x6ab948,
    foliage: [0x6ab734, 0x9cd346, 0xbfe85a, 0xffea65], roof: 0xffa639, shop: 0x8c7ae9, icing: 0xffcf5a },
];
const HALF_PI = Math.PI / 2, TAU = Math.PI * 2;
const Z_AXIS = [HALF_PI, 0, 0], X_AXIS = [0, 0, HALF_PI];
const SIDES = [-1, 1];

// 仅在建立实例批次时调用。保留平滑曲面的共用顶点，平面单独法线，
// 组合时直接拼入索引缓冲，不创建 Mesh、材质、纹理或多材质 groups。
class Parts {
  pos = [];
  norm = [];
  rgb = [];
  index = [];
  color = new THREE.Color();
  point = new THREE.Vector3();
  axis = new THREE.Vector3();
  quat = new THREE.Quaternion();
  euler = new THREE.Euler();

  add(g, hex, center, rot, scale, gradient = false) {
    const { position, normal } = g.attributes;
    const start = this.pos.length / 3;
    const [x, y, z] = center;
    const [sx, sy, sz] = scale || [1, 1, 1];
    if (rot) this.quat.setFromEuler(this.euler.set(...rot));
    const { r, g: green, b } = this.color.setHex(hex, THREE.SRGBColorSpace);
    for (let i = 0; i < position.count; ++i) {
      const p = this.point.fromBufferAttribute(position, i);
      const n = this.axis.fromBufferAttribute(normal, i);
      if (scale) {
        p.set(p.x * sx, p.y * sy, p.z * sz);
        n.set(n.x / sx, n.y / sy, n.z / sz).normalize();
      }
      if (rot) { p.applyQuaternion(this.quat); n.applyQuaternion(this.quat); }
      this.pos.push(p.x + x, p.y + y, p.z + z);
      this.norm.push(n.x, n.y, n.z);
      const k = gradient ? 0.85 + 0.15 * p.y / sy : 1;
      this.rgb.push(r * k, green * k, b * k);
    }
    if (g.index) {
      for (const i of g.index.array) this.index.push(start + i);
    } else {
      for (let i = 0; i < position.count; i++) this.index.push(start + i);
    }
  }

  // 有厚度的主轮廓用真正的圆角，细线/小贴花只用 12 面方块或共面多边形。
  round(w, h, d, radius, hex, p, rot) {
    if (this.compact && !rot) return this.slab(w, h, d, radius, hex, p);
    this.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, 0.48 * Math.min(w, h, d))), hex, p, rot);
  }
  box(w, h, d, hex, p, rot) { this.add(new THREE.BoxGeometry(w, h, d), hex, p, rot); }
  ball(rx, ry, rz, hex, p, rot, detail = 0) {
    this.add(new THREE.IcosahedronGeometry(1, detail), hex, p, rot, [rx, ry, rz], true);
  }
  cyl(top, bottom, h, hex, p, sides = 8, rot, open = false) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, sides, 1, open), hex, p, rot);
  }
  bar(a, b, w, d, hex) {
    const [x, y, z] = a, [u, v, t] = b;
    const dir = this.point.set(u - x, v - y, t - z);
    const len = dir.length();
    this.quat.setFromUnitVectors(this.axis.set(0, 1, 0), dir.normalize());
    this.euler.setFromQuaternion(this.quat);
    this.box(w, len, d, hex, [(x + u) / 2, (y + v) / 2, (z + t) / 2],
      [this.euler.x, this.euler.y, this.euler.z]);
  }

  // 朝外逆时针的凸面；三角扇覆盖同一个平面，不需要贴图。
  face(hex, points) {
    const start = this.pos.length / 3;
    const [a, b, c] = points;
    const normal = this.axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      .cross(this.point.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    const color = this.color.setHex(hex, THREE.SRGBColorSpace);
    for (const p of points) {
      this.pos.push(...p);
      this.norm.push(normal.x, normal.y, normal.z);
      this.rgb.push(color.r, color.g, color.b);
    }
    for (let i = 2; i < points.length; ++i) this.index.push(start, start + i - 1, start + i);
  }
  // 连接两层顺序相同的截面；每层从 +Z 起沿 +X 方向绕行。
  band(hex, bottom, top) {
    for (let i = 0; i < bottom.length; ++i) {
      const j = (i + 1) % bottom.length;
      this.face(hex, [bottom[i], bottom[j], top[j], top[i]]);
    }
  }
  // 倒角矩形截面（28 面），适合低矮檐口、面板和梯形车窗。
  slab(w, h, d, bevel, hex, [x, y, z]) {
    const a = chamfer(x, y - h / 2, z, w, d, bevel);
    const b = chamfer(x, y + h / 2, z, w, d, bevel);
    this.band(hex, a, b);
    this.face(hex, a.reverse());
    this.face(hex, b);
  }
  finish(kind, [w, h, d]) {
    const g = new THREE.BufferGeometry();
    g.name = `mini:${kind}`;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.index);
    // 每种配色共享轮廓。按规格归一边界，包括倾斜小件、车轮、檐口等，落点严格在底部中心。
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(this.point);
    const mid = g.boundingBox.getCenter(this.axis);
    const scale = new THREE.Matrix4().makeScale(w / size.x, h / size.y, d / size.z);
    g.applyMatrix4(scale.multiply(new THREE.Matrix4().makeTranslation(-mid.x, -g.boundingBox.min.y, -mid.z)));
    g.computeBoundingSphere();
    return g;
  }
}

function chamfer(x, y, z, w, d, r) {
  const a = x - w / 2, b = x + w / 2, f = z + d / 2, k = z - d / 2;
  return [[a + r, y, f], [b - r, y, f], [b, y, f - r], [b, y, k + r],
    [b - r, y, k], [a + r, y, k], [a, y, k + r], [a, y, f - r]];
}
function circle(x, y, z, rx, rz, sides) {
  return Array.from({ length: sides }, (_, i) => {
    const a = TAU * i / sides;
    return [x + rx * Math.sin(a), y, z + rz * Math.cos(a)];
  });
}

function apple(b, p) {
  // 苹果的饱满肩部、凹窝与五瓣起伏用同一张连续曲面。
  const profile = [[0.10, 0], [0.225, 0.037], [0.305, 0.15], [0.36, 0.35],
    [0.347, 0.48], [0.277, 0.59], [0.165, 0.638], [0.085, 0.614], [0.016, 0.565]];
  const vertices = [], indices = [], sides = b.compact ? 10 : 16;
  for (let j = 0; j < profile.length; ++j) {
    const [radius, y] = profile[j];
    for (let i = 0; i < sides; ++i) {
      const a = i * TAU / sides, lobe = Math.cos(5 * a);
      const r = radius * (1 + 0.025 * lobe);
      vertices.push(r * Math.sin(a), y + (j > 3 ? 0.012 * lobe : 0), r * Math.cos(a));
      if (j === 0) continue;
      const u = (j - 1) * sides + i, v = (j - 1) * sides + (i + 1) % sides;
      indices.push(u, v, v + sides, u, v + sides, u + sides);
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  skin.setIndex(indices);
  skin.computeVertexNormals();
  b.add(skin, p.apple, [0, 0, 0]);
  b.face(p.apple, circle(0, 0, 0, 0.106, 0.106, sides).reverse());
  b.cyl(0.032, 0.043, 0.216, BARK, [-0.025, 0.663, -0.01], 7, [-0.12, 0, 0.26]);
  // 叶沿主脉折叠，两侧不同色，纵向俯视也能读出形状。
  const tip = [0.318, 0.775, -0.064], root = [-0.018, 0.675, 0];
  const vein = [0.149, 0.772, -0.025];
  const rim = [root, [0.094, 0.719, 0.086], [0.241, 0.752, 0.043], tip,
    [0.19, 0.742, -0.142], [0.056, 0.71, -0.107]];
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i], c = rim[(i + 1) % rim.length];
    b.face(i < 3 ? LEAF : LIME, [vein, a, c]);
    b.face(LEAF, [vein, c, a]);
  }
  b.add(new THREE.SphereGeometry(1, 7, 4), WHITE, [-0.161, 0.539, 0.266],
    [-0.52, -0.53, -0.45], [0.041, 0.072, 0.019]);
  b.ball(0.024, 0.024, 0.021, 0xffd0ac, [-0.068, 0.59, 0.267]);
}

function can(b, p) {
  // 旋压罐身与内凹罐盖，一层截面只存一次。拉环、铆钉和开口分别可读。
  const sections = [[0.218, 0], [0.247, 0.035], [0.27, 0.10], [0.27, 0.787],
    [0.223, 0.858], [0.241, 0.867], [0.241, 0.901], [0.207, 0.901], [0.202, 0.88]];
  const sides = b.compact ? 10 : 14;
  const layers = sections.map(([r, y]) => circle(0, y, 0, r, r, sides));
  const colors = [SILVER, p.can, p.can, p.can, SILVER, ICE, ICE, SILVER];
  layers.slice(1).forEach((row, i) => b.band(colors[i], layers[i], row));
  b.face(SILVER, layers[0].reverse());
  b.face(SILVER, layers[layers.length - 1]);
  b.face(NAVY, circle(0, 0.884, 0.097, 0.116, 0.075, 10));
  b.face(GLASS, circle(0, 0.885, -0.073, 0.07, 0.098, 8));
  b.add(new THREE.TorusGeometry(0.061, 0.023, 4, 8), ICE, [0, 0.902, -0.063], Z_AXIS, [1, 1.24, 0.75]);
  b.face(WHITE, circle(0, 0.911, 0.012, 0.036, 0.032, 7));
  // 贴合罐身的斜飘带和闪电徽标。
  const ribbon = (i, off) => {
    const a = i * TAU / sides;
    return [0.273 * Math.sin(a), 0.27 + 0.09 * Math.sin(a) + off, 0.273 * Math.cos(a)];
  };
  const ring = dy => Array.from({ length: sides }, (_, i) => ribbon(i, dy));
  b.band(WHITE, ring(0), ring(0.21));
  b.band(p.label, ring(0.21), ring(0.25));
  b.cyl(0.141, 0.141, 0.05, p.can, [0, 0.412, 0.254], 10, Z_AXIS);
  const bolt = [[0.026, 0.569], [-0.102, 0.389], [-0.02, 0.389], [-0.051, 0.259],
    [0.105, 0.439], [0.021, 0.439]].map(([x, y]) => [x, y, 0.283]);
  b.face(LEMON, [bolt[0], bolt[1], bolt[2], bolt[5]]);
  b.face(LEMON, [bolt[2], bolt[3], bolt[4], bolt[5]]);
}

function parcel(b, p) {
  b.round(0.884, 0.883, 0.884, 0.053, p.box, [0, 0.4415, 0]);
  // 胶带包边、侧面双向上箭头、顶部物流面单。
  b.box(0.163, 0.2, 0.897, CREAM, [0, 0.791, 0]);
  b.box(0.891, 0.019, 0.121, 0xffcf75, [0, 0.879, -0.158]);
  b.box(0.012, 0.007, 0.831, 0xe2a45b, [0, 0.892, 0]);
  b.box(0.236, 0.16, 0.014, WHITE, [0.211, 0.507, 0.444]);
  for (const x of [0.145, 0.178, 0.19, 0.23, 0.264, 0.28]) {
    b.box(0.009, 0.088, 0.006, NAVY, [x, 0.51, 0.454]);
  }
  b.box(0.22, 0.01, 0.29, WHITE, [-0.247, 0.886, 0.159], [0, -0.11, 0]);
  b.box(0.151, 0.005, 0.058, p.trim, [-0.239, 0.894, 0.084], [0, -0.11, 0]);
  for (let i = 0; i < 3; i++) {
    b.box(i === 2 ? 0.075 : 0.145, 0.005, 0.013, NAVY, [-0.25, 0.894, 0.16 + 0.039 * i], [0, -0.11, 0]);
  }
  for (const x of [-0.292, -0.159]) {
    b.box(0.037, 0.103, 0.011, BARK, [x, 0.28, 0.443]);
    b.face(BARK, [[x - 0.053, 0.323, 0.45], [x + 0.053, 0.323, 0.45], [x, 0.395, 0.45]]);
  }
  b.box(0.253, 0.024, 0.011, BARK, [-0.225, 0.199, 0.443]);
}

function bike(b, p) {
  const rear = [-0.537, 0.338, 0], front = [0.537, 0.338, 0];
  for (const [x, y, z] of [rear, front]) {
    b.add(new THREE.TorusGeometry(0.293, 0.045, 6, 16), NAVY, [x, y, z]);
    for (const s of SIDES) {
      b.add(new THREE.RingGeometry(0.232, 0.267, 16), ICE, [x, y, 0.023 * s], [0, s < 0 ? Math.PI : 0, 0]);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      b.box(0.508, 0.014, 0.014, SILVER, [x, y, z], [0, 0, a]);
    }
    b.cyl(0.052, 0.052, 0.133, p.dark, [x, y, 0], 7, Z_AXIS);
  }
  const crank = [-0.066, 0.303, 0], seat = [-0.21, 0.738, 0], head = [0.36, 0.772, 0];
  for (const [a, c] of [[rear, seat], [seat, crank], [rear, crank], [crank, head], [seat, head], [head, front]]) {
    b.bar(a, c, 0.066, 0.066, p.paint);
  }
  b.bar(seat, [-0.26, 0.89, 0], 0.045, 0.056, SILVER);
  b.slab(0.307, 0.087, 0.188, 0.055, NAVY, [-0.243, 0.881, 0]);
  b.bar(head, [0.323, 0.983, 0], 0.044, 0.044, SILVER);
  b.cyl(0.026, 0.026, 0.45, SILVER, [0.324, 0.978, 0], 6, Z_AXIS);
  for (const s of SIDES) {
    b.cyl(0.042, 0.042, 0.122, NAVY, [0.324, 0.978, 0.214 * s], 7, Z_AXIS);
    b.bar([-0.067, 0.303, 0.056 * s], [-0.067 + 0.081 * s, 0.303 - 0.086 * s, 0.065 * s], 0.035, 0.035, NAVY);
    b.box(0.09, 0.031, 0.105, NAVY, [-0.067 + 0.081 * s, 0.303 - 0.086 * s, 0.106 * s]);
  }
  b.cyl(0.095, 0.095, 0.123, p.dark, crank, 8, Z_AXIS);
  b.cyl(0.053, 0.053, 0.143, WHITE, crank, 8, Z_AXIS);
  // 杏色车筐，露出两只水果。
  b.slab(0.262, 0.178, 0.318, 0.042, WOOD, [0.565, 0.794, 0]);
  b.slab(0.291, 0.052, 0.34, 0.045, CREAM, [0.565, 0.882, 0]);
  b.slab(0.246, 0.013, 0.291, 0.032, BARK, [0.565, 0.91, 0]);
  b.ball(0.084, 0.083, 0.084, RED, [0.574, 0.918, 0.064]);
  b.ball(0.073, 0.073, 0.072, LIME, [0.533, 0.922, -0.056]);
}

function bench(b, p) {
  for (let i = 0; i < 3; i++) {
    const z = -0.116 + i * 0.197;
    b.slab(1.80, 0.096, 0.174, 0.034, i === 1 ? p.wood : 0xe58848, [0, 0.56, z]);
  }
  for (let i = 0; i < 2; i++) {
    const y = 0.791 + i * 0.223;
    b.round(1.8, 0.197, 0.082, 0.035, i ? p.wood : 0xe58848, [0, y, -0.209 - 0.04 * i], [-0.18, 0, 0]);
  }
  for (const x of [-0.693, 0.693]) {
    for (const z of [-0.149, 0.236]) {
      b.bar([x, 0.027, z * 1.18], [x, 0.504, z], 0.079, 0.078, NAVY);
      b.slab(0.135, 0.051, 0.124, 0.022, NAVY, [x, 0.026, z * 1.18]);
    }
    b.box(0.1, 0.096, 0.603, NAVY, [x, 0.477, 0.066]);
    b.bar([x, 0.459, -0.213], [x, 1.086, -0.333], 0.087, 0.081, NAVY);
    b.box(0.075, 0.23, 0.072, NAVY, [x, 0.69, 0.24]);
    b.slab(0.103, 0.079, 0.527, 0.031, p.trim, [x, 0.808, 0.055]);
    for (const z of [0.081, 0.278]) b.face(BARK, circle(x, 0.61, z, 0.019, 0.019, 6));
  }
}

function bin(b, p) {
  const bottom = chamfer(0, 0.073, 0, 0.603, 0.56, 0.065);
  const top = chamfer(0, 0.934, 0, 0.764, 0.712, 0.09);
  b.band(p.bin, bottom, top);
  b.face(p.bin, bottom.reverse());
  b.slab(0.743, 0.063, 0.694, 0.087, NAVY, [0, 0.93, 0]);
  b.round(0.85, 0.13, 0.786, 0.058, p.bin, [0, 1.007, -0.014]);
  b.slab(0.467, 0.027, 0.207, 0.058, NAVY, [0, 1.072, 0.091]);
  b.box(0.327, 0.054, 0.072, ICE, [0, 1.128, -0.174]);
  for (const s of SIDES) {
    b.cyl(0.119, 0.119, 0.084, NAVY, [s * 0.296, 0.119, -0.23], 10, X_AXIS);
    b.cyl(0.051, 0.051, 0.094, SILVER, [s * 0.296, 0.119, -0.23], 8, X_AXIS);
    b.box(0.046, 0.074, 0.073, ICE, [s * 0.146, 1.102, -0.174]);
    b.box(0.043, 0.64, 0.048, p.bin, [s * 0.241, 0.516, 0.325], [0.089, 0, 0]);
  }
  // 前面白色循环箭头。
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    const map = (u, v) => {
      const x = Math.cos(a) * u - Math.sin(a) * v;
      const y = Math.sin(a) * u + Math.cos(a) * v;
      return [x, 0.547 + y, 0.329 + y * 0.088];
    };
    b.face(WHITE, [map(-0.102, -0.125), map(0.061, -0.125), map(0.061, -0.066), map(-0.102, -0.066)]);
    b.face(WHITE, [map(0.046, -0.159), map(0.156, -0.096), map(0.046, -0.035)]);
  }
}

function tree(b, p) {
  const [deep, base, mid, light] = p.foliage;
  b.cyl(0.125, 0.212, 1.35, WOOD, [0, 0.675, 0], 9);
  b.cyl(0.199, 0.265, 0.15, BARK, [0, 0.075, 0], 9);
  for (const s of SIDES) {
    b.bar([0, 0.66, 0], [0.473 * s, 1.377, 0.108 * s], 0.164, 0.161, WOOD);
  }
  // 低多边形簇状树冠；背光面和顶瓣分色，俯视避免只剩一片扁圆。
  b.ball(0.84, 0.71, 0.79, deep, [-0.061, 1.45, -0.04], [0, 0.26, 0], 1);
  b.ball(0.675, 0.69, 0.668, base, [-0.41, 1.69, -0.03], [0.12, 0.73, 0], 1);
  b.ball(0.637, 0.673, 0.651, mid, [0.45, 1.683, 0.172], [0.31, 0.43, -0.11], 1);
  b.ball(0.667, 0.651, 0.548, base, [0.182, 1.804, -0.461], [0.09, 0.32, 0.19], 1);
  b.ball(0.538, 0.539, 0.545, mid, [-0.205, 1.736, 0.488], [-0.09, 0, 0.28], 1);
  b.ball(0.69, 0.691, 0.655, mid, [-0.072, 1.993, -0.06], [0.2, 0.21, -0.2], 1);
  b.ball(0.432, 0.4, 0.41, light, [-0.32, 2.225, 0.175], [0.12, 0, 0.34], 1);
  for (const [x, y, z] of [[0.498, 2.20, 0.523], [-0.57, 2.126, 0.517], [-0.11, 2.01, 0.926], [0.504, 2.316, -0.38]]) {
    b.ball(0.103, 0.105, 0.103, p.label === GOLD ? GOLD : RED, [x, y, z]);
  }
}

function car(b, p) {
  b.slab(1.345, 0.28, 2.57, 0.21, NAVY, [0, 0.335, 0]);
  b.round(1.421, 0.528, 2.692, 0.206, p.paint, [0, 0.565, 0]);
  // 车头朝 +Z。倾斜环绕式玻璃、双拼顶和车身色立柱，顶视也能分清前、后。
  const lower = chamfer(0, 0.793, -0.172, 1.287, 1.95, 0.199);
  const upper = chamfer(0, 1.309, -0.234, 1.087, 1.146, 0.151);
  b.band(GLASS, lower, upper);
  for (const s of SIDES) {
    const x = 0.694 * s;
    for (const z of [-0.848, 0.845]) {
      b.cyl(0.296, 0.296, 0.145, NAVY, [x, 0.296, z], 12, X_AXIS);
      b.cyl(0.173, 0.173, 0.025, WHITE, [0.769 * s, 0.296, z], 10, X_AXIS);
      b.cyl(0.085, 0.085, 0.026, p.dark, [0.781 * s, 0.296, z], 8, X_AXIS);
    }
    b.bar([0.646 * s, 0.793, -0.278], [0.54 * s, 1.309, -0.295], 0.049, 0.095, p.paint);
    b.slab(0.192, 0.109, 0.187, 0.049, p.paint, [0.694 * s, 0.91, 0.391]);
    b.box(0.053, 0.03, 0.161, WHITE, [s * 0.698, 0.712, -0.054]);
    b.cyl(0.134, 0.134, 0.056, CREAM, [0.455 * s, 0.602, 1.338], 10, Z_AXIS);
    b.cyl(0.091, 0.091, 0.025, LEMON, [0.455 * s, 0.602, 1.368], 8, Z_AXIS);
    b.box(0.238, 0.121, 0.061, 0xd62d45, [0.442 * s, 0.57, -1.329]);
    b.slab(1.122, 0.098, 0.148, 0.06, WHITE, [0, 0.371, 1.318 * s]);
  }
  for (const i of [1, 2, 5, 6]) b.bar(lower[i], upper[i], 0.064, 0.064, p.paint);
  b.round(1.169, 0.183, 1.392, 0.085, WHITE, [0, 1.325, -0.241]);
  b.slab(0.824, 0.041, 0.714, 0.134, p.paint, [0, 1.407, -0.275]);
  b.slab(0.738, 0.027, 0.633, 0.111, GLASS, [0, 1.43, -0.275]);
  for (const x of [-0.179, -0.095]) {
    b.box(0.04, 0.011, 0.448, SKY, [x, 1.446, -0.282], [0, -0.467, 0]);
    b.bar([x - 0.136, 0.876, 0.737], [x + 0.02, 1.226, 0.421], 0.049, 0.032, GLINT);
  }
  b.slab(0.435, 0.089, 0.065, 0.023, NAVY, [0, 0.568, 1.332]);
  b.box(0.241, 0.085, 0.042, GOLD, [0, 0.388, 1.393]);
  b.slab(0.239, 0.022, 0.391, 0.047, p.light, [0, 0.829, 0.958]);
}

// 连续遮阳棚，共边条纹与圆弧垂边。通用到街边摊和店铺雨檐。
function awning(b, w, count, profile, drop, hue) {
  const [z, y] = profile[profile.length - 1];
  const step = w / count;
  for (let i = 0; i < count; ++i) {
    const color = i % 2 ? WHITE : hue;
    const x = -w / 2 + i * step;
    for (let j = 1; j < profile.length; ++j) {
      const [za, ya] = profile[j - 1], [zb, yb] = profile[j];
      const panel = [[x, ya, za], [x, yb, zb], [x + step, yb, zb], [x + step, ya, za]];
      b.face(color, panel);
      b.face(color, panel.reverse());
    }
    const valance = [[x, y, z], [x, y - drop * 0.56, z], [x + step * 0.146, y - drop * 0.902, z],
      [x + step / 2, y - drop, z], [x + step * 0.854, y - drop * 0.902, z],
      [x + step, y - drop * 0.56, z], [x + step, y, z]];
    b.face(color, valance);
    b.face(color, valance.reverse());
  }
}

function stall(b, p) {
  // 将水果台前移至篷檐以外：约 55° 的镜头下仍看到三色水果和木箱。
  b.slab(1.964, 0.71, 1.161, 0.061, WOOD, [0, 0.383, 0.175]);
  b.slab(1.985, 0.109, 1.251, 0.052, CREAM, [0, 0.748, 0.176]);
  b.slab(1.981, 0.117, 1.171, 0.052, BARK, [0, 0.061, 0.176]);
  for (let i = -3; i <= 3; ++i) b.box(0.243, 0.522, 0.03, p.wood, [0.268 * i, 0.405, 0.753]);
  for (const s of SIDES) {
    b.box(0.089, 1.935, 0.089, WOOD, [s * 0.9, 0.968, -0.33]);
    b.bar([s * 0.9, 1.374, -0.33], [s * 0.9, 1.77, 0.213], 0.056, 0.052, CREAM);
    b.box(0.061, 0.091, 0.831, WOOD, [s * 0.9, 1.857, -0.35]);
  }
  b.box(2.091, 0.091, 0.09, BARK, [0, 1.914, -0.301]);
  awning(b, 2.15, 7, [[-0.82, 1.786], [-0.454, 1.973], [-0.28, 2], [-0.101, 1.971], [0.216, 1.788]], 0.181, p.paint);
  for (let i = -1; i <= 1; ++i) {
    const x = i * 0.618, fruit = [RED, LEMON, LIME][i + 1];
    b.slab(0.593, 0.133, 0.59, 0.043, p.wood, [x, 0.857, 0.506]);
    b.box(0.519, 0.021, 0.51, BARK, [x, 0.924, 0.506]);
    for (const s of SIDES) for (const t of SIDES) {
      b.ball(0.142, 0.137, 0.148, fruit, [x + 0.119 * s, 1.004, 0.508 + 0.122 * t], [0, 0.81 * t, 0.13 * s]);
    }
    b.ball(0.137, 0.144, 0.137, fruit, [x, 1.155, 0.492]);
    b.ball(0.086, 0.025, 0.045, LEAF, [x + 0.054, 1.297, 0.503], [0, -0.323, 0.22]);
    b.box(0.218, 0.127, 0.026, WHITE, [x, 0.823, 0.807]);
    b.box(0.153, 0.049, 0.012, fruit, [x, 0.829, 0.823]);
  }
}

function windowPane(b, x, y, z, w, h, facing = 0) {
  // 用一条旋转过的局部正轴在前、后、两侧复用窗框和反光。
  const part = (dx, dy, dz, a, c, d, hex) => b.box(a, c, d, hex,
    [x + dx * Math.cos(facing) + dz * Math.sin(facing), y + dy, z - dx * Math.sin(facing) + dz * Math.cos(facing)], [0, facing, 0]);
  part(0, 0, 0, w + 0.135, h + 0.145, 0.09, WHITE);
  part(0, 0, 0.049, w, h, 0.039, GLASS);
  part(0, 0.222 * h, 0.071, w * 0.954, h * 0.422, 0.011, SKY);
  part(0, 0, 0.08, 0.055, h, 0.044, WHITE);
  part(0, 0, 0.081, w, 0.059, 0.043, WHITE);
  part(0, -h / 2 - 0.075, 0.059, w + 0.216, 0.098, 0.158, CREAM);
}

function house(b, p) {
  b.slab(3.256, 0.233, 2.591, 0.117, p.trim, [0, 0.118, -0.044]);
  b.round(3.123, 1.949, 2.462, 0.072, 0xffe8bb, [0, 1.119, -0.044]);
  for (const s of SIDES) {
    const z = s * 1.225 - 0.044;
    const gable = [[-1.55, 2.006, z], [1.55, 2.006, z], [0, 3.214, z]];
    b.face(0xffe8bb, s === 1 ? gable : gable.reverse());
    for (const t of SIDES) windowPane(b, 1.56 * s, 1.13, -0.056 + 0.567 * t, 0.634, 0.801, s * HALF_PI);
    windowPane(b, 0.921 * s, 1.225, 1.187, 0.681, 0.784);
    windowPane(b, 0.802 * s, 1.145, -1.275, 0.74, 0.803, Math.PI);
    b.slab(0.861, 0.193, 0.245, 0.046, p.trim, [0.921 * s, 0.69, 1.297]);
    for (let j = -1; j <= 1; j++) {
      b.ball(0.154, 0.123, 0.132, LEAF, [0.921 * s + j * 0.229, 0.819, 1.349]);
      b.ball(0.082, 0.08, 0.074, j ? RED : LEMON, [0.921 * s + j * 0.229, 0.898, 1.392]);
    }
  }
  b.slab(0.997, 0.154, 0.408, 0.059, WHITE, [0, 0.077, 1.338]);
  b.box(0.798, 1.493, 0.109, WHITE, [0, 0.892, 1.217]);
  b.box(0.665, 1.411, 0.081, p.trim, [0, 0.856, 1.274]);
  b.box(0.465, 0.52, 0.049, GLASS, [0, 1.161, 1.313]);
  b.box(0.438, 0.148, 0.032, SKY, [0, 1.314, 1.333]);
  b.ball(0.057, 0.057, 0.054, GOLD, [0.202, 0.743, 1.351]);
  b.slab(0.987, 0.111, 0.393, 0.071, p.roof, [0, 1.699, 1.322]);
  b.cyl(0.326, 0.326, 0.092, WHITE, [0, 2.421, 1.191], 14, Z_AXIS);
  b.cyl(0.248, 0.248, 0.063, GLASS, [0, 2.421, 1.246], 14, Z_AXIS);
  b.box(0.517, 0.053, 0.042, WHITE, [0, 2.421, 1.273]);
  b.box(0.053, 0.517, 0.042, WHITE, [0, 2.421, 1.276]);
  // 实心檐口、阶梯瓦垄、短瓦纹、屋脊。稀疏短纹避免缩小时出现高频闪烁。
  const pitch = 0.61, c = Math.cos(pitch), d = Math.sin(pitch);
  for (const s of SIDES) {
    const tile = (u, v, z, w, h, depth, hex) => b.box(w, h, depth, hex,
      [s * (u * c + v * d), 3.27 - u * d + v * c, z], [0, 0, -s * pitch]);
    tile(1.064, -0.041, 0, 2.158, 0.174, 3, p.dark);
    tile(1.057, -0.085, 0, 2.119, 0.122, 3.031, WHITE);
    for (let i = 0; i < 4; ++i) {
      tile(0.275 + 0.527 * i, 0.057, 0, 0.525, 0.077, 3.006, p.roof);
      tile(0.509 + 0.527 * i, 0.098, 0, 0.061, 0.047, 3.021, p.paint);
      tile(0.278 + 0.527 * i, 0.098, ((i * 3 + s + 3) % 5 - 2) * 0.5, 0.277, 0.022, 0.16, p.light);
    }
  }
  b.cyl(0.147, 0.147, 3.028, p.paint, [0, 3.261, 0], 8, Z_AXIS);
  b.slab(0.444, 0.845, 0.489, 0.038, 0xc15740, [-1.017, 2.862, -0.726]);
  b.slab(0.557, 0.122, 0.587, 0.044, WHITE, [-1.017, 3.28, -0.726]);
  b.slab(0.36, 0.032, 0.367, 0.026, NAVY, [-1.017, 3.347, -0.726]);
}

function shop(b, p) {
  b.slab(3.52, 0.216, 2.51, 0.102, p.shop, [0, 0.108, -0.151]);
  b.round(3.431, 2.018, 2.38, 0.105, 0xffe4ad, [0, 1.161, -0.151]);
  b.slab(3.81, 0.324, 2.784, 0.206, p.shop, [0, 2.222, -0.154]);
  b.slab(3.711, 0.123, 2.692, 0.192, WHITE, [0, 2.422, -0.154]);
  b.slab(3.441, 0.045, 2.413, 0.157, p.shop, [0, 2.488, -0.154]);
  for (const s of SIDES) {
    windowPane(b, 1.724 * s, 1.102, -0.173, 1.591, 1.113, HALF_PI * s);
    windowPane(b, 0.835 * s, 1.151, -1.347, 0.918, 0.817, Math.PI);
    b.box(0.1, 1.92, 0.1, WHITE, [s * 1.588, 1.102, 1.014]);
  }
  // 通透橱窗、玻璃门和柜台点心。
  b.box(2.047, 1.385, 0.136, WHITE, [-0.48, 1.118, 1.069]);
  b.box(1.896, 1.235, 0.07, GLASS, [-0.48, 1.118, 1.13]);
  b.box(1.886, 0.418, 0.025, SKY, [-0.48, 1.521, 1.17]);
  for (const x of [-1.131, -0.973, 0.106]) b.box(0.074, 0.627, 0.021, GLINT, [x, 1.317, 1.192], [0, 0, -0.403]);
  b.box(0.072, 1.238, 0.066, WHITE, [-0.436, 1.118, 1.183]);
  b.box(1.973, 0.137, 0.219, CREAM, [-0.48, 0.583, 1.166]);
  for (let j = 0; j < 5; j++) {
    b.ball(0.174, 0.145, 0.135, j % 2 === 0 ? p.icing : GOLD, [-1.19 + j * 0.355, 0.724, 1.197]);
  }
  b.box(0.825, 1.733, 0.133, WHITE, [1.05, 0.978, 1.079]);
  b.box(0.691, 1.597, 0.098, p.shop, [1.05, 0.964, 1.154]);
  b.box(0.571, 1.128, 0.04, GLASS, [1.05, 1.134, 1.215]);
  b.box(0.537, 0.307, 0.022, SKY, [1.05, 1.513, 1.241]);
  b.box(0.055, 0.295, 0.088, GOLD, [0.869, 0.924, 1.269]);
  b.slab(1.043, 0.143, 0.43, 0.061, WHITE, [1.055, 0.072, 1.26]);
  awning(b, 3.531, 11, [[1.03, 2.181], [1.236, 2.113], [1.462, 1.912]], 0.184, p.icing);
  // 商店屋顶的立体甜甜圈招牌，倾向街道；亮色糖针放在糖霜曲面上。
  const tilt = 0.383;
  const place = (x, y, z) => [x, 2.866 + y * Math.cos(tilt) - z * Math.sin(tilt),
    -0.15 + y * Math.sin(tilt) + z * Math.cos(tilt)];
  b.add(new THREE.TorusGeometry(0.721, 0.331, 8, 20), 0xe88e38, place(0, 0, 0), [-HALF_PI + tilt, 0, 0]);
  b.add(new THREE.TorusGeometry(0.721, 0.342, 6, 20), p.icing, place(0, 0.105, 0), [-HALF_PI + tilt, 0, 0], [1, 1, 0.897]);
  const sugar = [LEMON, WHITE, RED, MINT, 0x8761d8];
  for (let i = 0; i < 17; i++) {
    const a = i * TAU / 17, r = 0.741 + 0.09 * Math.sin(5 * a);
    b.box(0.145, 0.045, 0.057, sugar[i % sugar.length], place(r * Math.sin(a), 0.406, r * Math.cos(a)), [tilt, i * 1.113, 0]);
  }
}

// 规格为世界坐标 X 宽、Y 高、Z 深；同种不同配色的实例可共用判定尺寸。
const MODELS = {
  apple: [apple, [0.72, 0.785, 0.72]], can: [can, [0.54, 0.92, 0.54]], box: [parcel, [0.9, 0.9, 0.9]],
  bike: [bike, [1.75, 1.02, 0.55]], bench: [bench, [1.8, 1.12, 0.75]], bin: [bin, [0.85, 1.15, 0.786]],
  tree: [tree, [2.1, 2.65, 2]], car: [car, [1.55, 1.45, 2.8]], stall: [stall, [2.15, 2, 1.65]],
  house: [house, [3.6, 3.4, 3]], shop: [shop, [3.8, 3.3, 3]],
};

/**
 * @param {string} kind 玩具类别。
 * @param {number} variant 调色板序号。
 * @param {boolean} compact 小屏使用较少的曲面切片，尺寸和碰撞范围保持不变。
 * @returns {THREE.BufferGeometry} 底部居中、朝 +Z 的合批几何体，调用方负责释放。
 */
export function makeMini(kind, variant = 0, compact = false) {
  if (!Object.prototype.hasOwnProperty.call(MODELS, kind)) throw new RangeError(`Unknown mini kind: ${kind}`);
  const [build, size] = MODELS[kind];
  const b = new Parts();
  b.compact = compact;
  build(b, PALETTES[(((variant | 0) % 3) + 3) % 3]);
  return b.finish(kind, size);
}

export const MINI_KINDS = Object.freeze(Object.keys(MODELS));
