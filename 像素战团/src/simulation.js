import { GRID_CELL as CELL, UNIT_TYPES } from './config.js';

// 统一 30 Hz 时钟。逻辑不读渲染时间、摄像机、Three.js 对象或全局随机数。
const STEP = 1 / 30, EPS = 1e-8, HQ = 'enemy-base';
const RADIUS = { rifle: .415, scout: .79, guardian: .954 };
// 双方共用的目标减伤与补给折算，均为抽象游戏数值。阵地耐久另计。
const RESIST = { rifle: .2, scout: .3, guardian: .35, base: 0 };
const SALVAGE_RATE = .6;
const PACKS = [['rifle', 'rifle', 'scout'], ['rifle', 'guardian']].map(types => ({
  cost: types.reduce((sum, type) => sum + UNIT_TYPES[type].cost, 0), types
}));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sq = x => x * x;
const d2 = (a, b) => sq(a.x - b.x) + sq(a.z - b.z);
const isAlive = u => u && u.state !== 'dead' && u.hp > 0;
const point = u => ({ x: u.x, z: u.z });
const available = g => g.started && !g.paused && !g.gameOver;
const availableMap = new WeakMap();

export function makeSeededRng(seed = 0x5f3759df) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296);
}
export function gridKey(x, z) { return `${Math.round(x / CELL)},${Math.round(z / CELL)}`; }
export function inRoad(x, z, roads) {
  return roads?.some(r => Math.abs(x - r[0]) <= r[2] / 2 && Math.abs(z - r[1]) <= r[3] / 2) ?? false;
}
export function isBlocked(x, z, level, reservations = null, pad = 0) {
  if (!(Math.abs(x) <= level.width / 2 - .28 - pad && Math.abs(z) <= level.depth / 2 - .28 - pad)) return true;
  for (const r of level.blocks ?? []) {
    if (Math.abs(x - r[0]) < r[2] / 2 + pad && Math.abs(z - r[1]) < r[3] / 2 + pad) return true;
  }
  return reservations?.has(gridKey(x, z)) ?? false;
}

// 线段与膨胀矩形的区间求交：路径平滑后仍不能斜穿水岸、房角或桥墩。
function clear(a, b, level, pad = .22) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
  const minZ = Math.min(a.z, b.z), maxZ = Math.max(a.z, b.z);
  for (const r of level.blocks ?? []) {
    const x0 = r[0] - r[2] / 2 - pad, x1 = r[0] + r[2] / 2 + pad;
    if (minX >= x1 || maxX <= x0) continue;
    const z0 = r[1] - r[3] / 2 - pad, z1 = r[1] + r[3] / 2 + pad;
    if (minZ >= z1 || maxZ <= z0) continue;
    if (!dx || !dz) return false;
    const tx0 = (x0 - a.x) / dx, tx1 = (x1 - a.x) / dx;
    const tz0 = (z0 - a.z) / dz, tz1 = (z1 - a.z) / dz;
    if (Math.max(Math.min(tx0, tx1), Math.min(tz0, tz1)) < Math.min(Math.max(tx0, tx1), Math.max(tz0, tz1))) return false;
  }
  return true;
}

// 网格只在地图初始化时构建一次。单位共享可通行邻接表和 A* 堆，搜索期间不创建节点对象。
function navigation(level) {
  if (availableMap.has(level)) return availableMap.get(level);
  const ox = Math.ceil(level.width / CELL / 2), oz = Math.ceil(level.depth / CELL / 2);
  const w = 2 * ox + 1, n = w * (2 * oz + 1);
  const weight = new Float32Array(n), edges = new Uint8Array(n);
  const delta = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1];
  const x = i => (i % w - ox) * CELL, z = i => (Math.floor(i / w) - oz) * CELL;
  const index = p => (Math.round(p.z / CELL) + oz) * w + Math.round(p.x / CELL) + ox;
  const pos = i => ({ x: x(i), z: z(i) });
  for (let i = 0; i < n; i++) {
    if (!isBlocked(x(i), z(i), level, null, .32)) weight[i] = inRoad(x(i), z(i), level.roads) ? 1 : 1.065;
  }
  for (let i = 0; i < n; i++) if (weight[i]) {
    for (let k = 0; k < 8; k++) {
      if (!weight[i + delta[k]]) continue;
      if (k >= 4 && (!weight[i + delta[k - 4]] || !weight[i + delta[(k - 3) % 4]])) continue;
      edges[i] |= 1 << k;
    }
  }
  // 关卡内的同步搜索复用暂存区，最终路径只包含独立的世界坐标。
  const dist = new Float64Array(n), score = new Float64Array(n), parent = new Int32Array(n);
  const heap = new Int32Array(n + 1), slot = new Int32Array(n);
  let size = 0;
  function push(i) {
    let k = slot[i] || ++size;
    while (k > 1 && score[heap[k >> 1]] > score[i]) {
      heap[k] = heap[k >> 1]; slot[heap[k]] = k; k >>= 1;
    }
    heap[k] = i; slot[i] = k;
  }
  function pop() {
    const first = heap[1], last = heap[size--];
    let k = 1;
    while (2 * k <= size) {
      let child = k * 2;
      if (child < size && score[heap[child + 1]] < score[heap[child]]) child++;
      if (score[last] <= score[heap[child]]) break;
      heap[k] = heap[child]; slot[heap[k]] = k; k = child;
    }
    heap[k] = last; slot[last] = k; slot[first] = -1;
    return first;
  }
  function closest(p, limit, reserved, from = null) {
    const c = index(p), radius = Math.ceil(limit / CELL);
    let id = -1, best = limit * limit + EPS;
    for (let row = -radius; row <= radius; row++) for (let col = -radius; col <= radius; col++) {
      const i = c + row * w + col;
      if (!weight[i]) continue;
      const d = sq(x(i) - p.x) + sq(z(i) - p.z);
      if (d >= best || reserved?.has(gridKey(x(i), z(i)))) continue;
      if (from && !clear(from, pos(i), level, .12)) continue;
      best = d; id = i;
    }
    return id;
  }
  function route(a, b, reserved, stop) {
    if (isBlocked(a.x, a.z, level) || !Number.isFinite(b.x + b.z)) return null;
    if (d2(a, b) <= sq(stop)) return [];
    const exact = !isBlocked(b.x, b.z, level, reserved, .24);
    if (exact && !reserved?.size && clear(a, b, level)) return [point(b)];
    const s = closest(a, 1.26, null, a), t = closest(b, Math.max(stop, CELL), reserved);
    if (s < 0 || t < 0) return null;
    const tx = t % w, tz = Math.floor(t / w);
    dist.fill(Infinity); slot.fill(0); size = 0;
    parent[s] = -1; dist[s] = score[s] = 0; push(s);
    while (size) {
      const i = pop();
      if (i === t) break;
      for (let k = 0; k < 8; k++) {
        if (!(edges[i] & (1 << k))) continue;
        const j = i + delta[k];
        if (slot[j] < 0 || reserved?.has(gridKey(x(j), z(j)))) continue;
        const g = dist[i] + weight[j] * (k < 4 ? 1 : Math.SQRT2);
        if (g >= dist[j]) continue;
        const dx = Math.abs(j % w - tx), dz = Math.abs(Math.floor(j / w) - tz);
        dist[j] = g; parent[j] = i;
        score[j] = g + Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
        push(j);
      }
    }
    if (slot[t] !== -1) return null;
    const result = [], reverse = [];
    for (let j = t; j !== -1; j = parent[j]) reverse.push(pos(j));
    if (exact && !reserved?.size && clear(reverse[0], b, level)) reverse.unshift(point(b));
    let anchor = a;
    for (let i = reverse.length - 1; i >= 0;) {
      let j = 0;
      while (j < i && !clear(anchor, reverse[j], level, .19)) j++;
      anchor = reverse[j]; result.push(anchor); i = j - 1;
    }
    return result;
  }
  const nav = { route };
  availableMap.set(level, nav);
  return nav;
}
export function findPath(startX, startZ, destX, destZ, level, reservations = null, stop = CELL * .8) {
  return navigation(level).route({ x: startX, z: startZ }, { x: destX, z: destZ }, reservations, stop);
}

export function createUnit(id, type, team, x, z, extra = {}) {
  const stats = UNIT_TYPES[type], angle = team === 'blue' ? Math.PI : 0;
  return {
    id, type, team, x, z, hp: stats.hp, maxHp: stats.hp,
    angle, aim: angle, recoil: 0, hitFlash: 0, moving: false, phase: 0, cooldown: 0,
    state: 'idle', target: null, goal: null, path: [], pathIndex: 0,
    order: 'none', orderTargetId: null, guard: null, patrol: null,
    // 路线可能暂时改指向追击目标，goal 始终保留原编队落点。
    pathGoal: null, retry: 0, stalled: 0, transit: 0, ...extra
  };
}
export function createGame(level, rng = null) {
  const units = [];
  const random = rng ?? makeSeededRng(73514 + level.id);
  for (const team of ['blue', 'red']) {
    const spawns = team === 'blue' ? level.players : level.enemies;
    for (const [type, x, z] of spawns) {
      const u = createUnit(`l${level.id}-${units.length}`, type, team, x, z);
      u.phase = random() * 2 * Math.PI; u.cooldown = random() * UNIT_TYPES[type].interval;
      if (team === 'red') {
        u.guard = { x, z }; u.order = u.state = 'guard';
        u.patrol = { angle: u.phase, wait: .8 + random() * 4 };
      }
      units.push(u);
    }
  }
  const hp = level.baseHp ?? [2300, 2400, 2600][level.id] ?? 720;
  return {
    level, units, started: false, paused: false, gameOver: false, outcome: null,
    time: 0, elapsed: 0, ticks: 0, fraction: 0,
    command: { mode: 'idle', point: null, target: null, tick: 0, route: [] },
    captures: (level.capture ?? []).map((c, id) => ({ ...c, id, progress: 0, captured: false, contested: false })),
    baseHp: hp, baseMaxHp: hp, baseFlash: 0, baseDestroyed: false,
    defense: level.mission === 'defend' ? { wave: 0, nextAt: null, lost: 0 } : null,
    repairAt: 0,
    supply: level.startingSupply, reinforcements: 0, kills: 0,
    nextUnitId: units.length, events: [], effects: [], _rng: random,
    _nav: navigation(level), _blue: [], _red: []
  };
}
export function startGame(game) { game.started = true; return game; }
export function aliveUnits(game, team) { return game.units.filter(u => u.team === team && isAlive(u)); }
export function canAttackBase(game) {
  const mission = game.level.mission;
  return !mission || (mission === 'siege' && game.captures.every(c => c.captured));
}
export function baseTarget(game) {
  return { ...game.level.base, id: HQ, team: 'red', type: 'base', hp: game.baseHp, maxHp: game.baseMaxHp,
    state: game.baseHp > 0 ? 'idle' : 'dead' };
}
function byId(game, id) {
  return id === HQ ? baseTarget(game) : game.units.find(u => u.id === id && isAlive(u));
}
export function getCommandTarget(game, x, z, maxDistance = 1.45) {
  let closest = null, radius = sq(maxDistance);
  for (const u of game.units) if (u.team === 'red' && isAlive(u)) {
    const dist = sq(x - u.x) + sq(z - u.z);
    if (dist <= radius) { radius = dist; closest = u; }
  }
  if (closest) return closest;
  return game.baseHp > 0 && Math.abs(x - game.level.base.x) <= 2.7 && Math.abs(z - game.level.base.z) <= 2.2
    ? baseTarget(game) : null;
}
function centerOf(units) {
  let x = 0, z = 0;
  for (const u of units) { x += u.x; z += u.z; }
  return { x: x / units.length, z: z / units.length };
}

// 目标格预留只影响编队落位，不封堵狭窄道路。增援也走同样的可行走/间距检查。
function freeSpot(level, p, occupied, type, limit = 3, anchor = null) {
  const q = { x: p.x, z: p.z };
  for (let i = 0; i < 1 + Math.ceil(sq(limit / .23)); i++) {
    const r = .23 * Math.sqrt(i), angle = i * 2.39996323;
    q.x = p.x + Math.sin(angle) * r; q.z = p.z + Math.cos(angle) * r;
    if (isBlocked(q.x, q.z, level, null, .36) || (anchor && !clear(anchor, q, level, .09))) continue;
    if (occupied.some(o => o.state !== 'dead' && d2(q, o) < sq(RADIUS[type] + RADIUS[o.type] + .1))) continue;
    return q;
  }
  return null;
}
function setPath(unit, path, dest) {
  unit.path = path ?? []; unit.pathIndex = 0; unit.pathGoal = dest ? point(dest) : null;
  unit.retry = .45; unit.stalled = 0;
}
function orderSlots(game, units, p, focus, center) {
  // 将重坦置于前排，轻坦在两翼，步兵填补后排。小范围重发命令不打乱队形。
  const direction = Math.atan2(p.x - center.x, p.z - center.z);
  const fx = Math.sin(direction), fz = Math.cos(direction);
  const lateral = u => -fz * u.x + fx * u.z;
  const ordered = units.slice().sort((a, b) => RADIUS[b.type] - RADIUS[a.type] || lateral(a) - lateral(b));
  const placements = [], occupied = [];
  const cols = units.length > 10 ? 5 : 3, rows = Math.ceil(units.length / cols);
  for (let i = 0; i < ordered.length; i++) {
    const u = ordered[i], row = Math.floor(i / cols), col = i % cols;
    const across = col === 0 ? 0 : Math.ceil(col / 2) * (col % 2 ? -1 : 1) * 1.82;
    const forward = (rows - 1) * .68 - row * 1.42 - (col === 0 ? 0 : .38);
    const desired = { x: p.x + fx * forward - fz * across, z: p.z + fz * forward + fx * across };
    const slot = freeSpot(game.level, desired, occupied, u.type, 2.6, p)
      ?? freeSpot(game.level, p, occupied, u.type, 4, p) ?? point(p);
    let path = game._nav.route(u, slot, null, .58);
    if (!path) path = game._nav.route(u, p, null, .66);
    if (!path && !(focus && canShoot(u, focus))) return null;
    const goal = path?.at(-1) ?? point(u);
    placements.push({ u, path, goal }); occupied.push({ ...goal, type: u.type });
  }
  return placements;
}
export function issueOrder(game, x, z, explicitTarget = null) {
  const fail = reason => ({ ok: false, mode: game.command.mode, target: null, reason });
  if (!available(game)) return fail('unavailable');
  if (!Number.isFinite(x + z)) return fail('blocked');
  const blue = aliveUnits(game, 'blue');
  if (!blue.length) return fail('no-units');
  const target = explicitTarget === null ? getCommandTarget(game, x, z)
    : explicitTarget === false ? null : byId(game, explicitTarget.id ?? explicitTarget);
  if (explicitTarget && (!isAlive(target) || target.team !== 'red')) return fail('invalid-target');
  if (target?.id === HQ && !canAttackBase(game)) return fail('locked');
  const c = centerOf(blue);
  const raw = target ? point(target) : { x, z };
  const { width, depth } = game.level;
  if (Math.abs(x) > width / 2 + 1 || Math.abs(z) > depth / 2 + 1) return fail('blocked');
  const anchor = isBlocked(c.x, c.z, game.level, null, .17)
    ? blue.reduce((a, b) => d2(a, c) < d2(b, c) ? a : b) : c;
  const approach = game._nav.route(anchor, raw, null, target?.id === HQ ? 3.5 : target ? 1.1 : 1.25);
  if (!approach) return fail('blocked');
  const dest = approach.at(-1) ?? (isBlocked(raw.x, raw.z, game.level, null, .3) ? point(anchor) : raw);
  const assignments = orderSlots(game, blue, dest, target, c);
  if (!assignments) return fail('blocked');
  const mode = target ? 'attack' : 'move';
  for (const { u, path, goal } of assignments) {
    u.order = mode; u.target = u.orderTargetId = target?.id ?? null;
    u.goal = goal; u.state = target && canShoot(u, target) ? 'engage' : 'move';
    // 拉开距离时短暂脱离接敌，避免撤离命令立即被自动索敌覆盖。
    u.transit = !target && d2(dest, game.level.base) > d2(u, game.level.base) + 3 ? .85 : 0;
    setPath(u, path, goal);
  }
  const route = [c, ...approach];
  if (route.length === 1 || d2(route.at(-1), dest) > .02) route.push(point(dest));
  game.command = { mode, point: target ? point(target) : point(dest), target: target?.id ?? null, tick: game.elapsed, route };
  return { ok: true, mode, target, assigned: assignments.length };
}

function turn(current, desired, max) {
  const d = desired - current;
  return current + clamp(Math.atan2(Math.sin(d), Math.cos(d)), -max, max);
}
function nearest(unit, foes, radius, leash = Infinity) {
  let best = null, score = Infinity;
  for (const foe of foes) if (isAlive(foe)) {
    const d = d2(unit, foe);
    if (d > sq(radius) || (unit.guard && d2(unit.guard, foe) > sq(leash))) continue;
    const cost = d - (foe.id === unit.target ? 4 : 0);
    if (cost < score) { score = cost; best = foe; }
  }
  return best;
}
// 以基地外缘而非碰撞盒内的中心为距离基准，移动与射击共用同一个射程判定。
function canShoot(u, t) {
  return d2(u, t) <= sq(UNIT_TYPES[u.type].range + (t.id === HQ ? 1.55 : 0));
}
function defeat(game, u) {
  if (u.state === 'dead') return;
  u.state = 'dead'; u.hp = 0; u.moving = false; u.order = 'none';
  u.target = u.orderTargetId = u.goal = null; u.path.length = 0;
  const reward = u.team === 'red' ? Math.round(UNIT_TYPES[u.type].cost * SALVAGE_RATE * (u.raider ? .5 : 1)) : 0;
  if (reward) { game.kills++; game.supply += reward; }
  game.events.push({ kind: 'death', unit: u, reward });
  for (const v of game.units) if (isAlive(v) && v.target === u.id) v.target = null;
  if (game.command.target === u.id) endFocus(game);
  if (u.team === 'blue' && !game._blue.some(isAlive)) { game.gameOver = true; game.outcome = 'defeat'; }
}
function endFocus(game) {
  game.command.target = null; game.command.mode = 'move';
  for (const u of game._blue) if (isAlive(u)) {
    u.orderTargetId = null; u.order = 'move';
    u.state = u.goal ? 'move' : 'idle'; u.retry = 0;
  }
}
function shoot(game, u, t) {
  const stats = UNIT_TYPES[u.type];
  u.state = 'engage'; u.target = t.id;
  const aim = Math.atan2(t.x - u.x, t.z - u.z);
  u.aim = turn(u.aim, aim, STEP * (u.type === 'rifle' ? 14 : 9));
  if (u.type === 'rifle') u.angle = u.aim;
  if (u.cooldown > EPS || Math.cos(u.aim - aim) < .975) return;
  u.cooldown = stats.interval; u.recoil = 1;
  t.hp = Math.max(0, t.hp - Math.round(stats.damage * (1 - RESIST[t.type])));
  game.events.push({ kind: 'shot', unit: u, target: t });
  if (t.id === HQ) {
    game.baseFlash = 1; game.baseHp = t.hp;
    if (t.hp <= 0) {
      game.baseDestroyed = game.gameOver = true; game.outcome = 'victory';
      game.events.push({ kind: 'collapse', x: t.x, z: t.z });
      game.command.target = null;
    }
  } else {
    t.hitFlash = 1;
    if (!t.hp) defeat(game, t);
  }
}
function walk(game, u, goal, speed, state) {
  u.state = state;
  if (d2(u, goal) < .035) return false;
  // 追击结束即恢复原目的地。路径只有在目的地显著移动或边缘挤压时重建。
  if (!u.pathGoal || d2(u.pathGoal, goal) > .5 || u.stalled > .42 || u.pathIndex >= u.path.length) {
    if (u.pathGoal && u.retry > 0 && d2(u.pathGoal, goal) <= .5 && u.stalled <= .42) return true;
    setPath(u, game._nav.route(u, goal, null, state === 'patrol' ? .18 : .9), goal);
  }
  while (u.pathIndex < u.path.length && d2(u, u.path[u.pathIndex]) < .012) u.pathIndex++;
  const p = u.path[u.pathIndex];
  if (!p) return false;
  const dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz);
  const dir = Math.atan2(dx, dz), scale = Math.min(1, speed * STEP / d);
  u.angle = turn(u.angle, dir, STEP * (u.type === 'rifle' ? 12 : 6.5));
  u.aim = turn(u.aim, dir, STEP * 8);
  if (!isBlocked(u.x + dx * scale, u.z + dz * scale, game.level, null, .12)) {
    u.x += dx * scale; u.z += dz * scale; u.moving = true; u.stalled = 0;
  } else u.stalled += STEP;
  return true;
}
function blueTurn(game, u, focus, hq, center) {
  const stats = UNIT_TYPES[u.type];
  if (!isAlive(focus)) focus = null;
  // Defenders share sight around the flag. Rear infantry must respond to long-range tanks too.
  const guarding = game.defense && game.captures[0].captured && d2(u, game.captures[0]) < 49;
  const threat = u.transit > 0 ? null : nearest(u, game._red, guarding ? 10 : stats.range + .9);
  // 指定目标进入射程时强制集火；行军中允许清除拦路者，目标仍然保留。
  let foe = focus && canShoot(u, focus) ? focus : threat;
  if (!foe && !focus && hq && u.order === 'move' && u.transit <= 0 && canShoot(u, hq)) foe = hq;
  if (foe) {
    if (canShoot(u, foe)) shoot(game, u, foe);
    else { u.target = foe.id; walk(game, u, foe, stats.speed, 'seek'); }
    return;
  }
  u.target = focus?.id ?? null;
  if (!focus && game.defense && game.captures[0].captured && !u.goal && (u.state === 'seek' || u.state === 'engage')) {
    u.goal = point(game.captures[0]);
  }
  if (focus && focus.id !== HQ) {
    walk(game, u, focus, stats.speed, 'seek'); return;
  }
  if (u.goal) {
    const groupLag = Math.sqrt(d2(center, u));
    const ahead = d2(u, u.goal) < d2(center, u.goal);
    const speed = ahead && groupLag > 2.5 ? Math.min(stats.speed, 1.67) : stats.speed;
    if (walk(game, u, u.goal, speed, 'move')) return;
    u.goal = null;
  }
  if (focus?.id === HQ) { walk(game, u, hq, stats.speed, 'seek'); return; }
  u.state = 'idle'; u.order = 'none';
}
function redTurn(game, u) {
  const stats = UNIT_TYPES[u.type];
  const enemy = nearest(u, game._blue, game.level.aggroRadius ?? 6.83, u.raider ? Infinity : game.level.guardLeash ?? 9.4);
  if (enemy) {
    if (canShoot(u, enemy)) shoot(game, u, enemy);
    else { u.target = enemy.id; walk(game, u, enemy, stats.speed, 'seek'); }
    return;
  }
  u.target = null;
  if (u.raider) {
    if (!walk(game, u, u.guard, stats.speed, 'move')) u.state = 'guard';
    return;
  }
  if (u.state === 'seek' || u.state === 'engage') u.goal = u.guard;
  if (u.goal && walk(game, u, u.goal, u.goal === u.guard ? stats.speed : .72, 'patrol')) return;
  u.goal = null; u.state = 'guard'; u.patrol.wait -= STEP;
  if (u.patrol.wait > 0) return;
  u.patrol.wait = 2.25 + game._rng() * 3.75; u.patrol.angle += 2.4;
  const p = { x: u.guard.x + .78 * Math.sin(u.patrol.angle), z: u.guard.z + .46 * Math.cos(u.patrol.angle) };
  if (!isBlocked(p.x, p.z, game.level, null, .32) && clear(u, p, game.level)) u.goal = p;
}

// 物理仅为柔性排斥；移动后固定顺序做一遍对称分离，战斗中也不会完全重叠。
function separate(game) {
  const units = game.units;
  for (let i = 0; i < units.length - 1; i++) {
    const a = units[i]; if (!isAlive(a)) continue;
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j]; if (!isAlive(b)) continue;
      const min = RADIUS[a.type] + RADIUS[b.type];
      let dx = a.x - b.x, dz = a.z - b.z;
      if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue;
      let d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (d < EPS) { dx = .001; dz = 0; d = .001; }
      const force = Math.min(.039, (min - d) * .27) / d;
      dx *= force; dz *= force;
      if (!isBlocked(a.x + dx, a.z + dz, game.level, null, .15)) { a.x += dx; a.z += dz; }
      if (!isBlocked(b.x - dx, b.z - dz, game.level, null, .15)) { b.x -= dx; b.z -= dz; }
    }
  }
}
function capture(game) {
  for (const c of game.captures) if (!c.captured) {
    const friendly = game._blue.some(u => isAlive(u) && d2(u, c) <= sq(c.radius));
    c.contested = friendly && game._red.some(u => isAlive(u) && d2(u, c) <= sq(c.radius));
    if (!friendly || c.contested) continue;
    c.progress += STEP / (c.captureTime ?? game.level.captureTime ?? 3);
    if (c.progress >= 1 - EPS) {
      c.progress = 1; c.captured = true; game.supply += c.value;
      game.events.push({ kind: 'capture', point: c });
    }
  }
}
// Counterattacks use simulation time so pausing also freezes warnings and flag loss.
export const LOSS_SECONDS = 5;
function objectives(game) {
  const { mission, waves } = game.level;
  if (!mission || !game.captures.every(c => c.captured)) return;
  if (mission === 'capture') {
    game.gameOver = true; game.outcome = 'victory';
    return;
  }
  const d = game.defense;
  if (!d) return;
  const flag = game.captures[0];
  const inside = u => isAlive(u) && d2(u, flag) <= sq(flag.radius);
  d.lost = game._red.some(inside) && !game._blue.some(inside) ? d.lost + STEP : 0;
  if (d.lost >= LOSS_SECONDS - EPS) {
    game.gameOver = true; game.outcome = 'defeat'; game.flagLost = true;
    return;
  }
  if (game._red.some(u => u.raider && isAlive(u))) return;
  const wave = waves[d.wave];
  if (!wave) {
    game.gameOver = true; game.outcome = 'victory';
    return;
  }
  if (d.nextAt === null) {
    d.nextAt = game.elapsed + wave.delay;
    if (d.wave) {
      game.supply += 50;
      game.events.push({ kind: 'resupply', value: 50 });
    }
  }
  if (game.elapsed + EPS < d.nextAt) return;
  d.nextAt = null; d.wave++;
  for (const [type, x, z] of wave.enemies) {
    const p = freeSpot(game.level, { x, z }, game.units, type, 3) ?? { x, z };
    game.units.push(createUnit(`w${game.nextUnitId++}`, type, 'red', p.x, p.z, {
      raider: true, guard: point(flag), phase: game._rng() * 2 * Math.PI, cooldown: .45
    }));
  }
  game.events.push({ kind: 'wave', wave: d.wave, direction: wave.direction });
}
function tick(game) {
  game.elapsed = game.time = ++game.ticks * STEP;
  game.baseFlash = Math.max(0, game.baseFlash - STEP * 5);
  const blue = game._blue, red = game._red;
  blue.length = red.length = 0;
  for (const u of game.units) if (isAlive(u)) {
    (u.team === 'blue' ? blue : red).push(u);
    u.moving = false; u.cooldown = Math.max(0, u.cooldown - STEP);
    u.recoil = Math.max(0, u.recoil - STEP * 4.5); u.hitFlash = Math.max(0, u.hitFlash - STEP * 6);
    u.retry = Math.max(0, u.retry - STEP); u.transit = Math.max(0, u.transit - STEP);
  }
  if (!blue.length || game.baseHp <= 0) {
    game.gameOver = true; game.outcome = blue.length ? 'victory' : 'defeat'; return;
  }
  const c = centerOf(blue), hq = canAttackBase(game) ? baseTarget(game) : null;
  const focus = game.command.target === HQ ? hq : game.command.target && byId(game, game.command.target);
  if (game.command.target && !focus) endFocus(game);
  if (focus) { game.command.point.x = focus.x; game.command.point.z = focus.z; }
  for (const u of blue) { blueTurn(game, u, focus, hq, c); if (game.gameOver) return; }
  for (const u of red) if (isAlive(u)) { redTurn(game, u); if (game.gameOver) return; }
  separate(game); capture(game); objectives(game);
  const cmd = game.command;
  if (cmd.mode === 'move' && blue.every(u => !u.goal || !isAlive(u))) {
    cmd.mode = 'idle'; cmd.point = null; cmd.route.length = 0;
  }
}
export function updateGame(game, dt) {
  if (!available(game) || !Number.isFinite(dt) || dt <= 0) return;
  game.fraction += dt;
  while (game.fraction >= STEP - EPS && !game.gameOver) { game.fraction -= STEP; tick(game); }
}
export function reinforcementInfo(game) { return PACKS[game.reinforcements % PACKS.length]; }
export const REPAIR_COST = 30;
export function repairSquad(game) {
  if (!available(game)) return { ok: false, reason: 'unavailable' };
  if (game.elapsed < game.repairAt) return { ok: false, reason: 'cooldown' };
  const units = aliveUnits(game, 'blue').filter(u => u.hp < u.maxHp);
  if (!units.length) return { ok: false, reason: 'full' };
  if (game.supply < REPAIR_COST) return { ok: false, reason: 'supply' };
  for (const u of units) u.hp = Math.min(u.maxHp, u.hp + Math.ceil(u.maxHp * .35));
  game.supply -= REPAIR_COST; game.repairAt = game.elapsed + 15;
  game.events.push({ kind: 'repair', units });
  return { ok: true };
}
export function callReinforcements(game) {
  if (!available(game)) return { ok: false, reason: 'unavailable' };
  const { cost, types } = reinforcementInfo(game);
  if (game.supply < cost) return { ok: false, reason: 'supply', cost, current: game.supply };
  const friends = aliveUnits(game, 'blue');
  if (!friends.length) return { ok: false, reason: 'no-units' };
  const c = centerOf(friends), added = [], occupied = game.units.slice();
  const anchor = friends.reduce((a, b) => d2(a, c) < d2(b, c) ? a : b);
  for (const type of types) {
    const p = freeSpot(game.level, { x: anchor.x, z: anchor.z + 1.9 }, occupied, type, 5, anchor);
    if (!p) return { ok: false, reason: 'blocked' };
    const u = createUnit(`r${game.nextUnitId + added.length}`, type, 'blue', p.x, p.z,
      { phase: 2.4 * (added.length + 1), cooldown: .23 + added.length * .09 });
    added.push(u); occupied.push(u);
  }
  const cmd = game.command;
  if (cmd.point) {
    const assigned = friends.filter(u => u.goal).map(u => ({ ...u.goal, type: u.type }));
    for (const u of added) {
      const slot = freeSpot(game.level, cmd.point, assigned, u.type, 5);
      if (slot) { u.goal = slot; assigned.push({ ...slot, type: u.type }); }
      u.order = cmd.mode; u.target = u.orderTargetId = cmd.target; u.state = 'move';
    }
  }
  game.supply -= cost; game.reinforcements++; game.nextUnitId += added.length;
  game.units.push(...added); game.events.push({ kind: 'reinforcement', units: added });
  return { ok: true, cost, added: added.length, total: friends.length + added.length, units: added };
}
export function simulationSnapshot(game) {
  return {
    level: game.level.id, started: game.started, paused: game.paused,
    defense: game.defense && { ...game.defense }, repairAt: game.repairAt, baseOpen: canAttackBase(game),
    state: game.gameOver ? game.outcome : game.paused ? 'paused' : 'playing', seconds: Math.floor(game.elapsed),
    blue: aliveUnits(game, 'blue').length, red: aliveUnits(game, 'red').length,
    supply: game.supply, mode: game.command.mode, captures: game.captures.filter(c => c.captured).length,
    captureProgress: game.captures.map(c => Math.round(c.progress * 100)), baseHp: game.baseHp,
    baseMaxHp: game.baseMaxHp, baseDestroyed: game.baseDestroyed, reinforcements: game.reinforcements,
    units: game.units.map(({ id, type, team, state, hp, x, z, moving }) => ({ id, type, team, state, hp, x, z, moving }))
  };
}
