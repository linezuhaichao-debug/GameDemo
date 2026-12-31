import * as THREE from 'three';
import { MUZZLE } from './troops.js';

// 32 px / 世界单位。短弹尾保留方向，最细的步枪弹芯也有约 1.5 px。
const WEAPON = {
  rocket: {width:.156,tail:2.3,speed:37,power:1.63},
  heli: {width:.073,tail:1.82,speed:55,power:.79},
  rifle:    { width: .051, tail: 1.56, speed: 57, power: .62 },
  scout:    { width: .077, tail: 1.95, speed: 49, power: .91 },
  guardian: { width: .102, tail: 2.35, speed: 44, power: 1.22 }
};
const FIRE = [0xffffe2, 0xfff394, 0xffcb35, 0xff8a16, 0xff511b, 0xe4391b, 0x983020];
const METAL = [0x303443, 0x565263, 0x3e3742, 0xbc7546];
const SIGNAL = [0xcfffff, 0x66eeff, 0x35b9ff, 0x237aff];
const CAPTURE = [0xffffb6, 0xffce42, 0x6dffdd, 0x98f5ff];
// 跟随总部约 1.15 s 的坍塌，依次引爆闸门、哨塔、指挥室和地基。
// [时刻，局部 x，离地高度，局部 z，爆炸尺寸]
const DEMOLITION = [
  [0, .87, 1.43, 1.59, 1.12], [.16, -1.5, 2.86, -.65, 1.36],
  [.37, .44, 2.36, .12, 1.78], [.64, -1.28, 1.38, 1.28, 1.23],
  [.94, .12, .76, .24, 2.16]
];
const TAU = Math.PI * 2;
const valid = o => o && Number.isFinite(o.x) && Number.isFinite(o.z);
const sat = x => Math.max(0, Math.min(1, x));
const CHIP = 0, FLAME = 1, BLUE = 2;

// 使用紧凑前缀，过期时用末项补位。负 age 是同一时间轴上的延迟出生，
// 没有 setTimeout，也不保留任何游戏单位引用。超预算时循环替换，开销恒定。
class Pool {
  constructor(capacity) {
    this.items = Array.from({ length: capacity }, () => ({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, age: 0, life: 0,
      size: 0, yaw: 0, spin: 0, color: 0, alpha: 0, kind: 0, stretch: 0
    }));
    this.reset();
  }
  reset() { this.count = this.cursor = 0; }
  spawn(x, y, z, size, life, delay = 0) {
    const p = this.items[this.count < this.items.length ? this.count++ : this.cursor];
    if (this.count === this.items.length) this.cursor = (this.cursor + 1) % this.count;
    p.x = x; p.y = y; p.z = z; p.size = size; p.life = life; p.age = -delay;
    return p;
  }
  tick(dt) {
    for (let i = this.count - 1; i >= 0; i--) {
      const p = this.items[i];
      if ((p.age += dt) < p.life) continue;
      this.items[i] = this.items[--this.count]; this.items[this.count] = p;
    }
  }
}

// 三批：写深度的实体像素、半透明烟尘和焦痕、加色光晕。
// 用顶点光照区分方块的三个面，光晕是面向相机的小方形渐变，不用全屏后处理。
const vertex = /* glsl */ `
  attribute vec4 fxColor;
  varying vec4 tint;
  varying vec2 coord;
  void main() {
    vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    tint = fxColor;
    coord = uv;
    #ifdef GLOW
      p = modelViewMatrix * instanceMatrix[3];
      p.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
    #else
      vec3 n = normalize(mat3(instanceMatrix) * normal);
      float key = max(0.0, dot(n, vec3(-0.45, 0.82, 0.35)));
      tint.rgb *= 0.62 + 0.50 * key + 0.04 * n.y;
    #endif
    gl_Position = projectionMatrix * p;
  }
`;
const fragment = /* glsl */ `
  varying vec4 tint;
  varying vec2 coord;
  void main() {
    gl_FragColor = tint;
    #ifdef GLOW
      vec2 d = (floor(coord * 24.0) + 0.5) / 12.0 - 1.0;
      float f = max(0.0, 1.0 - dot(d, d));
      gl_FragColor.a *= f * f * f;
    #endif
    #include <colorspace_fragment>
  }
`;

class Batch {
  constructor(scene, name, limit, order, glow = false) {
    const geometry = glow ? new THREE.PlaneGeometry() : new THREE.BoxGeometry();
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('fxColor', this.tint);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, defines: glow ? { GLOW: 1 } : {},
      transparent: order > 0, depthWrite: !order, toneMapped: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const m = this.mesh = new THREE.InstancedMesh(geometry, material, limit);
    m.name = 'fx/' + name; m.count = 0; m.visible = false; m.frustumCulled = false;
    m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dummy = new THREE.Object3D(); this.ink = new THREE.Color();
    scene.add(m);
  }
  put(x, y, z, w, h, d, yaw, color, alpha = 1, pitch = 0, roll = 0) {
    const m = this.mesh, o = this.dummy;
    if (m.count >= m.instanceMatrix.count || alpha < .008 || w <= 0 || h <= 0 || d <= 0) return;
    o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.set(pitch, yaw, roll, 'YXZ');
    o.updateMatrix(); m.setMatrixAt(m.count, o.matrix);
    const c = this.ink.setHex(color);
    this.tint.setXYZW(m.count++, c.r, c.g, c.b, alpha);
  }
  finish() {
    const m = this.mesh;
    m.visible = m.count > 0;
    if (!m.visible) return;
    m.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
  }
  dispose() {
    const m = this.mesh;
    m.removeFromParent(); m.dispose(); m.geometry.dispose(); m.material.dispose();
  }
}

export class Sparks {
  constructor(scene) {
    if (!scene || typeof scene.add !== 'function') throw new TypeError('Sparks(scene): scene.add() is required');
    this.disposed = false;
    this.shots = new Pool(56);
    this.bits = new Pool(256);
    this.puffs = new Pool(88);
    this.lights = new Pool(48);
    this.wrecks = new Pool(12);
    this.pools = [this.shots, this.bits, this.puffs, this.lights, this.wrecks];
    // 每发最多五块弹体/枪焰和两处光，每具残骸最多五块实体和三层焦痕。
    this.solid = new Batch(scene, 'voxels', 56 * 5 + 256 + 12 * 5, 0);
    this.mist = new Batch(scene, 'dust', 88 + 12 * 3, 3);
    this.glow = new Batch(scene, 'light', 56 * 2 + 48, 4, true);
    this.batches = [this.solid, this.mist, this.glow];
    this.reset();
  }

  reset() {
    this.seed = 0x6d2b79f5;
    this.time = 0; this.stage = DEMOLITION.length;
    for (const pool of this.pools) pool.reset();
    for (const b of this.batches) { b.mesh.count = 0; b.mesh.visible = false; }
  }
  dispose() {
    if (this.disposed) return;
    this.reset(); this.disposed = true;
    for (const b of this.batches) b.dispose();
  }
  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  emit(e) {
    if (this.disposed || !e) return false;
    switch (e.kind) {
      case 'shot':
        if (!valid(e.unit) || e.unit.state === 'dead' || !valid(e.target)) return false;
        this.shoot(e.unit, e.target,e.blast); break;
      case 'death': {
        const u = e.unit;
        if (!valid(u)) return false; // death 自身携带的单位已经是 dead。
        const tank = u.type !== 'rifle', size = u.type === 'guardian' ? 1.17 : tank ? .92 : .48;
        if (tank) {
          const w = this.wrecks.spawn(u.x, 0, u.z, size, 4.1);
          w.yaw = u.angle || 0; w.color = u.team === 'red' ? 0x8c423e : 0x334f7d;
        }
        this.explode(u.x, tank ? .42 : .36, u.z, size, 0, false);
        break;
      }
      case 'capture':
        if (!valid(e.point)) return false;
        this.signal(e.point, true); break;
      case 'reinforcement':
        if (!Array.isArray(e.units)) return false;
        for (const u of e.units) if (valid(u) && u.state !== 'dead') this.signal(u, false);
        break;
      case 'breach':
        for(const dx of [-2.1,-.7,.7,2.1])this.explode(e.x+dx,.68,e.z,1,0,false);
        break;
      case 'collapse':
        if (!valid(e)) return false;
        this.hqX = e.x; this.hqZ = e.z; this.start = this.time; this.stage = 0;
        break;
      default: return false;
    }
    return true;
  }

  shoot(u, target,blast) {
    const gun = WEAPON[u.type] ?? WEAPON.rifle, bore = MUZZLE[u.type] ?? MUZZLE.rifle;
    const yaw = u.aim ?? u.angle ?? 0, dx = Math.sin(yaw), dz = Math.cos(yaw);
    const scale = u.commander ? 1.3 : 1;
    const reach = (bore[1] - sat(u.recoil || 0) * bore[2]) * scale;
    const x = u.x + dx * reach, y = bore[0]*scale, z = u.z + dz * reach;
    const base = target.id === 'enemy-base';
    // 打在来弹一侧的外壳上，而不是被深度缓冲遮掉的车体/总部中心。
    const rx = x - target.x, rz = z - target.z;
    const radius = target.type === 'guardian' ? .61 : target.type === 'scout' ? .48 : .22;
    const edge = base ? Math.max(Math.abs(rx) / 2.33, Math.abs(rz) / 1.79) : Math.hypot(rx, rz) / radius;
    const k = 1 / Math.max(1.1, edge);
    const wall=target.type==='wall';
    const tx = wall?target.x+this.rand()*.88-.44:blast?.x??target.x + rx * k, tz = wall?target.z+1.24:blast?.z??target.z + rz * k;
    const ty = wall?1.1+this.rand()*1.9:target.type==='heli'?2.42:base ? .88 + this.rand() * .36 : target.type === 'guardian' ? 1.02 : target.type === 'scout' ? .86 : .89;
    const distance = Math.hypot(tx - x, ty - y, tz - z);
    const flight = Math.max(.048, Math.min(.145, distance / gun.speed));
    const s = this.shots.spawn(x, y, z, gun.width*(blast?1.75:1), flight + .042);
    if(u.type==='rocket')this.explode(tx,ty,tz,1.05,flight,false);
    if(blast)this.explode(tx,.42,tz,1.18,flight,false);
    s.vx = tx - x; s.vy = ty - y; s.vz = tz - z; s.yaw = yaw;
    s.length = distance; s.flight = flight; s.tail = gun.tail; s.power = gun.power;
    s.dir = Math.atan2(s.vx, s.vz); s.pitch = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz));
    const power = gun.power;
    const count = this.bits.count > 190 ? 2 : u.type === 'guardian' ? 7 : u.type === 'scout' ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const a = yaw + Math.PI + (this.rand() - .5) * 4.6;
      const p = this.bit(tx, ty, tz, .045 + this.rand() * .044, .16 + this.rand() * .15, flight,
        a, (1.4 + this.rand() * 2.4) * power, .6 + this.rand() * 2.3, 13, FIRE[i % 4]);
      p.stretch = 1.7 + this.rand() * 1.5;
    }
    this.flash(tx, ty, tz, 1.42 * power, .135, 0xff8d16, flight);
    this.smoke(tx - dx * .12, ty, tz - dz * .12, .39 * power, .44, .54, .42, flight, 0xb9a797);
    if (power > .8) {
      this.smoke(x, y, z, .29 * power, .33, .62, .29, .046, 0xddd2bb);
      this.smoke(tx, .12, tz, .52 * power, .38, .44, .34, flight, 0xd7b389);
    }
  }

  bit(x, y, z, size, life, delay, yaw, speed, up, gravity, color, kind = CHIP) {
    const p = this.bits.spawn(x, y, z, size, life, delay);
    p.vx = Math.sin(yaw) * speed; p.vz = Math.cos(yaw) * speed; p.vy = up; p.gravity = gravity;
    p.color = color; p.kind = kind; p.yaw = yaw; p.spin = (this.rand() - .5) * 15; p.stretch = 1;
    return p;
  }
  flash(x, y, z, size, life, color, delay) {
    this.lights.spawn(x, y, z, size, life, delay).color = color;
  }
  smoke(x, y, z, size, life, up, alpha, delay, color) {
    const p = this.puffs.spawn(x, y, z, size, life, delay);
    p.yaw = this.rand() * TAU; p.vx = this.rand() * .7 - .19; p.vz = this.rand() * .52 - .33;
    p.vy = up; p.color = color; p.alpha = alpha;
    return p;
  }

  explode(x, y, z, size, delay, hq) {
    // 外层橘红色块先铺开；沿镜头方向抬起白热核心，错峰变成红褐余烬。
    const count = hq ? 17 : size > .6 ? 11 : 6;
    this.flash(x + .13 * size, y + .69 * size, z + .59 * size, size * 3.05, .29, 0xff7309, delay);
    for (let i = 0; i < count; i++) {
      const a = i * 2.399963, core = i >= count - 3, r = (core ? .15 : .31 + .19 * this.rand()) * size;
      const h = core ? .31 + (i % 3) * .14 : this.rand() * .32;
      const p = this.bit(x + Math.sin(a) * r + (core ? .11 * size : 0), y + h * size,
        z + Math.cos(a) * r + (core ? .33 * size : 0), size * (.35 + .29 * this.rand()),
        .26 + .1 * size + this.rand() * .14, delay + (core ? 0 : .055 * this.rand()), a,
        core ? .14 : .55 * size, .7 + this.rand() * size, 1.4, core ? 0 : 2 + i % 2, FLAME);
      p.yaw = Math.round(a * 2) * Math.PI / 8;
    }
    const debris = hq ? 16 : size > .6 ? 10 : 5;
    for (let i = 0; i < debris; i++) {
      const dark = i % 3 === 0, a = TAU * this.rand();
      const p = this.bit(x, y + .13, z, (dark ? .17 : .075) * (.66 + size * .37),
        dark ? .86 : .36 + .23 * this.rand(), delay, a, (1.6 + this.rand() * 2.42) * Math.sqrt(size),
        1.8 + this.rand() * (hq ? 5.2 : 3.5), 17, dark ? METAL[i % 4] : FIRE[i % 4]);
      p.stretch = dark ? 1.44 : 2.5;
    }
    for (let i = 0; i < (hq ? 8 : size > .6 ? 5 : 2); i++) {
      const a = i * 2.4, r = size * (.24 + this.rand() * .38);
      this.smoke(x + Math.cos(a) * r, y + .17 * i, z + Math.sin(a) * r, size * (.51 + this.rand() * .36),
        (hq ? 1.33 : .9) + this.rand() * .36, .67 + this.rand() * .62, .53,
        delay + .09 + .041 * i, i % 2 ? 0x665d60 : 0x4c4952);
    }
  }

  signal(u, capture) {
    const r = capture ? 1 : u.type === 'rifle' ? .49 : .92;
    const palette = capture ? CAPTURE : SIGNAL, count = capture ? 17 : 9;
    this.flash(u.x, capture ? 1.9 : 1.12, u.z, capture ? 2.6 : 1.86, .41, capture ? 0x45ffc3 : 0x238dff, 0);
    for (let i = 0; i < count; i++) {
      const a = 2.4 * i, d = r * (.58 + this.rand() * .43);
      this.bit(u.x + Math.sin(a) * d, capture ? 1.12 : .08, u.z + Math.cos(a) * d,
        .057 + .048 * this.rand(), .39 + .27 * this.rand(), this.rand() * .12,
        a, capture ? 1.7 : .22, 1.83 + this.rand() * 1.74, capture ? 7 : 1.8,
        palette[i % 4], capture ? CHIP : BLUE);
    }
  }

  tracks(units, dt) {
    if (!units || !dt || this.puffs.count > 55) return;
    // 按车错开采样，每辆车每秒约五颗尘粒；不在模拟对象上保存上次发射时间。
    const clock = this.time * 5;
    for (let i = 0; i < units.length && this.puffs.count < 56; i++) {
      const u = units[i];
      if (!u?.moving || u.state === 'dead' || u.type === 'rifle' || !valid(u)) continue;
      const phase = clock + i * .618034;
      if (Math.floor(phase) === Math.floor(phase - dt * 5)) continue;
      const a = u.angle || 0, dx = Math.sin(a), dz = Math.cos(a), scale = u.type === 'guardian' ? 1.26 : 1;
      const side = (Math.floor(phase) % 2 ? .5 : -.5) * scale, back = .86 * scale;
      const p = this.smoke(u.x - dx * back + dz * side, .105, u.z - dz * back - dx * side,
        .28 * scale, .42, .37, .3, 0, 0xe6cc9d);
      p.vx -= dx * .47; p.vz -= dz * .47;
    }
  }

  drawShot(s) {
    const t = s.age, f = s.flight, power = s.power;
    const head = Math.min(1, .07 + .93 * t / f);
    const tail = Math.max(0, head - s.tail / Math.max(.01, s.length));
    const fade = sat(1 - (t - f) / .042);
    const len = (head - tail) * s.length * fade;
    const x = s.x + s.vx * head, y = s.y + s.vy * head, z = s.z + s.vz * head;
    if (len > .012) {
      const back = .5 * len / s.length, width = s.size * (.45 + .55 * fade);
      this.solid.put(x - s.vx * back, y - s.vy * back, z - s.vz * back,
        width, width, len, s.dir, 0xffc113, 1, s.pitch);
      const tip = .31 * back;
      this.solid.put(x - s.vx * tip, y - s.vy * tip, z - s.vz * tip,
        width * 1.45, width * 1.45, len * .31, s.dir, 0xfff9a5, 1, s.pitch);
      this.glow.put(x, y, z, power * .7, power * .7, 1, 0, 0xffb400, fade * .56);
    }
    const flash = sat(1 - t / (.071 + .035 * power));
    if (!flash) return;
    const k = power * (.24 + flash * .76), a = s.yaw, dx = Math.sin(a), dz = Math.cos(a);
    const mx = s.x + dx * .17 * k, mz = s.z + dz * .17 * k;
    this.solid.put(mx, s.y, mz, .21 * k, .21 * k, .58 * k, a, 0xffffc4);
    this.solid.put(mx, s.y, mz, .58 * k, .105 * k, .12 * k, a, 0xffc21b);
    this.solid.put(mx, s.y, mz, .105 * k, .51 * k, .13 * k, a, 0xffdc46);
    this.glow.put(mx, s.y + .08, mz, 1.68 * power, 1.68 * power, 1, 0, 0xff970d, .87 * flash);
  }

  drawWreck(w) {
    const s = w.size, a = w.yaw, x = w.x, z = w.z, dim = sat((w.life - w.age) * .82);
    this.mist.put(x, .016, z, s * 1.77, .012, s * 1.24, a, 0x291e27, dim * .46);
    this.mist.put(x, .018, z, s * 1.17, .012, s * 1.96, a, 0x341e21, dim * .45);
    this.mist.put(x + .08, .02, z, s * 1.26, .012, s * 1.32, a + .46, 0x271b1e, dim * .34);
    const k = s * sat((1.67 - w.age) * 2.55);
    if (!k) return;
    this.solid.put(x, .15 * k, z, .89 * k, .25 * k, 1.21 * k, a, 0x3b3440);
    for (let i = -1; i <= 1; i += 2) {
      this.solid.put(x + Math.cos(a) * i * .52 * k, .11 * k, z - Math.sin(a) * i * .52 * k,
        .21 * k, .2 * k, 1.32 * k, a + .08 * i, 0x252436);
    }
    this.solid.put(x - .11 * k, .33 * k, z + .06 * k, .55 * k, .19 * k, .67 * k, a + .51, w.color, 1, .19, -.27);
    this.solid.put(x + .23 * k, .3 * k, z, .092 * k, .077 * k, .4 * k, a, 0xff681f);
  }

  drawBit(p) {
    const t = p.age, f = t / p.life;
    const x = p.x + p.vx * t, z = p.z + p.vz * t, y = p.y + t * (p.vy - .5 * p.gravity * t);
    if (p.kind === FLAME) {
      const k = p.size * Math.min(.54 + f * 3, 1, (1 - f) * 1.58);
      this.solid.put(x, y, z, k, k * 1.13, k, p.yaw, FIRE[Math.min(6, p.color + Math.floor(f * 5))]);
    } else if (p.kind === BLUE) {
      const k = p.size * (1 - f);
      this.solid.put(x, y, z, k, k * (1 + 6 * (1 - f)), k, 0, p.color);
    } else {
      const k = p.size * sat((1 - f) * 1.47);
      this.solid.put(x, Math.max(k * .57, y), z, k, k, k * p.stretch, p.yaw + t * p.spin, p.color, 1, t * p.spin);
    }
  }

  draw(dt, units) {
    if (this.disposed) return;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    this.time += step;
    for (let i = 0; i < this.pools.length; i++) this.pools[i].tick(step);
    for (let i = 0; i < this.batches.length; i++) this.batches[i].mesh.count = 0;
    while (this.stage < DEMOLITION.length) {
      const b = DEMOLITION[this.stage], delay = this.start + b[0] - this.time;
      if (delay > 0) break;
      if (delay > -2) this.explode(this.hqX + b[1], b[2], this.hqZ + b[3], b[4], delay, true);
      this.stage++;
    }
    this.tracks(units, step);
    for (let i = 0; i < this.shots.count; i++) this.drawShot(this.shots.items[i]);
    for (let i = 0; i < this.wrecks.count; i++) this.drawWreck(this.wrecks.items[i]);
    for (let i = 0; i < this.bits.count; i++) {
      const p = this.bits.items[i];
      if (p.age >= 0 && p.age < p.life) this.drawBit(p);
    }
    for (let i = 0; i < this.puffs.count; i++) {
      const p = this.puffs.items[i], t = p.age;
      if (t < 0 || t >= p.life) continue;
      const f = t / p.life, size = p.size * (.38 + f * .88);
      this.mist.put(p.x + p.vx * t, p.y + p.vy * t, p.z + p.vz * t,
        size, size * .83, size, p.yaw + t * .43, p.color, p.alpha * (1 - f * f));
    }
    for (let i = 0; i < this.lights.count; i++) {
      const p = this.lights.items[i];
      if (p.age < 0 || p.age >= p.life) continue;
      const f = p.age / p.life, size = p.size * (.91 + f * .33);
      this.glow.put(p.x, p.y, p.z, size, size, 1, 0, p.color, (1 - f) * .78);
    }
    for (let i = 0; i < this.batches.length; i++) this.batches[i].finish();
  }
}
