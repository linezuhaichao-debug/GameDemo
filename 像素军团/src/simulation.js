import {startFront,frontWin,frontTick,frontDamage,frontEnemy,frontSummary,noteMove,supply} from './frontBattle.js';
import {unlockedHQ} from './frontMaps.js';
import {MUSTER,COMBAT_TYPES,createMuster,musterOrder,musterTurn} from './muster.js';
import { GRID_CELL as CELL } from './config.js';
import { INITIAL, NODES, RULES, UNIT_TYPES } from './rules.js';
import { SNOW, CARD, GATE, UNIT_RING, deploySnow, dropSnowCard, updateSnow, noteStrength, snowNotice } from './snowline.js';
import { FACTORY, createFactory, factoryReady, factoryPrerequisite, factoryTick, dropPatrolCard } from './factory.js';

// 统一 30 Hz 时钟。逻辑不读渲染时间、摄像机、Three.js 对象或全局随机数。
const STEP = 1 / 30, EPS = 1e-8, HQ = 'enemy-base';
const RADIUS = { rifle: .415, scout: .79, guardian: .954 };
const REINFORCEMENTS = ['rifle', 'scout'];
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

// 行军按膨胀碰撞盒平滑路径，射击只看实体遮挡，水面和矮树不拦火力。
function clear(a, b, level, pad = .22, obstacles = level.blocks) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
  const minZ = Math.min(a.z, b.z), maxZ = Math.max(a.z, b.z);
  for (const r of obstacles ?? []) {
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
function clearShot(a, b, level) {
  return clear(a, b, level, 0, level.opaque);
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
  const stats = COMBAT_TYPES[type], angle = team === 'blue' ? Math.PI : 0;
  return {
    id, type, team, x, z, hp: stats.hp, maxHp: stats.hp, damage: stats.damage,
    angle, aim: angle, recoil: 0, hitFlash: 0, moving: false, phase: 0, cooldown: 0,
    state: 'idle', target: null, goal: null, path: [], pathIndex: 0,
    order: 'none', orderTargetId: null, guard: null, patrol: null,
    // 路线可能暂时改指向追击目标，goal 始终保留原编队落点。
    pathGoal: null, retry: 0, stalled: 0, transit: 0, ...extra
  };
}
export function createGame(level, request = null) {
  const units = [];
  // 接受旧随机函数仅作迁移兼容；真实出征使用不可变任务快照和固定 seed。
  const legacyRng = typeof request === 'function' ? request : null;
  const snapshot = legacyRng ? null : request;
  const seed = Number.isFinite(snapshot?.seed) ? snapshot.seed : (73514 + level.id);
  const random = legacyRng ?? makeSeededRng(seed);
  const nodeId = snapshot?.nodeId ?? level.nodeId;
  const node = level.missionDef ?? NODES[nodeId];
  const types = snapshot?.types ?? node?.types ?? INITIAL;
  const unitIds = snapshot?.unitIds ?? [];
  if (!node?.mission || node.level !== level.id || node.id !== nodeId) throw new RangeError('关卡与出征节点不匹配');
  if(node===MUSTER&&types?.[0]!=='rifle')throw new RangeError('一人成军仅派一名步兵');
  if (node === SNOW && (!Array.isArray(types) || types.length !== SNOW.cap || types.some(t=>t!=='rifle'))) throw new RangeError('雪线总攻由六名步兵出发');
  if (node === FACTORY && (!Array.isArray(types) || types.length !== FACTORY.cap || types.some((t,i)=>t!==FACTORY.types[i]))) throw new RangeError('指挥车亲征使用固定车队');
  if (!Array.isArray(types) || types.length < 1 || types.length > node.cap ||
      types.some(type => !Object.hasOwn(UNIT_TYPES, type))) throw new RangeError('出战阵容不符合关卡上限');
  if (node.mission === 'M01' && (types.length !== INITIAL.length || types.some((type, i) => type !== INITIAL[i]))) {
    throw new RangeError('林间物资站必须使用初始固定阵容');
  }
  if (!Array.isArray(unitIds) || (unitIds.length && unitIds.length !== types.length)) throw new RangeError('出征快照单位编号无效');
  if (!Array.isArray(level.players) || level.players.length < types.length) throw new RangeError('关卡没有足够的出征部署点');
  const multiplier = node.multiplier;
  for (let i = 0; i < types.length; i++) {
    const [, x, z] = level.players[i];
    const u = createUnit(unitIds[i] ?? `l${level.id}-blue-${i}`, types[i], 'blue', x, z, { temporary: false });
    u.phase = random() * 2 * Math.PI; u.cooldown = random() * UNIT_TYPES[u.type].interval;
    units.push(u);
  }
  for (const [type, x, z] of level.enemies) {
    const u = createUnit(`l${level.id}-${units.length}`, type, 'red', x, z);
    u.hp = u.maxHp = Math.round(u.hp * multiplier);
    u.damage = Math.round(u.damage * multiplier);
    u.phase = random() * 2 * Math.PI; u.cooldown = random() * UNIT_TYPES[type].interval;
    u.guard = { x, z }; u.order = u.state = 'guard';
    u.patrol = { angle: u.phase, wait: .8 + random() * 4 };
    units.push(u);
  }
  const hp = level.front || node === SNOW || node === FACTORY || node === MUSTER ? level.baseHp : node.mission === 'M03' ? (level.baseHp ?? 900) : 0;
  const game = {
    level, units, started: false, paused: false, gameOver: false, outcome: null,
    battleId: snapshot?.battleId ?? null, nodeId,
    seed, mode: snapshot?.mode ?? 'manual', enemyMultiplier: multiplier,
    originalCount: types.length, temporaryUnitCount: 0,
    time: 0, elapsed: 0, ticks: 0, fraction: 0,
    command: { mode: 'idle', point: null, target: null, tick: 0, route: [] },
    previousMove: null,
    captures: (level.capture ?? []).map((c, id) => ({ ...c, id: c.id ?? id, progress: 0, captured: false, contested: false })),
    baseHp: hp, baseMaxHp: hp, baseFlash: 0, baseDestroyed: false,
    supply: 0, reinforcements: 0, reinforceAt: 0, kills: 0, resultReason: null,
    nextUnitId: units.length, events: [], effects: [], _rng: random,
    _nav: navigation(level), _blue: [], _red: [], limit:node.limit
  };
  if(level.front)startFront(game);
  if(node===MUSTER)createMuster(game);
  if(node === SNOW)deploySnow(game);
  if(node === FACTORY)createFactory(game);
  return game;
}
export function startGame(game) { game.started = true; return game; }
export function aliveUnits(game, team) { return game.units.filter(u => u.team === team && isAlive(u)); }
export function baseTarget(game) {
  return { ...game.level.base, id: HQ, team: 'red', type: 'base', hp: game.baseHp, maxHp: game.baseMaxHp,
    state: game.baseHp > 0 ? 'idle' : 'dead' };
}
function activeBase(game) {
  if(game.front)return game.baseHp&&unlockedHQ(game)?baseTarget(game):null;
  if(game.factory)return game.baseHp>0&&factoryReady(game.factory)?baseTarget(game):null;
  if(game.snow)return game.snow.gate.hp>0 ? game.snow.gate : game.baseHp>0 ? baseTarget(game) : null;
  if (!game.baseHp || game.level.id !== 2) return null;
  let captured = 0;
  for (const c of game.captures) if (c.kind === 'relay' && c.captured) captured++;
  return captured === 2 ? baseTarget(game) : null;
}
function byId(game, id) {
  if (id === HQ) return activeBase(game);
  if(game.factory){
    const barrier=game.factory.barriers.find(b=>b.id===id&&b.hp>0);
    if(barrier)return barrier;
  }
  if (id === GATE && game.snow?.gate.hp>0) return game.snow.gate;
  return game.units.find(u => u.id === id && isAlive(u));
}
export function getCommandTarget(game, x, z, maxDistance = 1.45) {
  if(game.factory){
    const barrier=game.factory.barriers.find(b=>b.hp>0&&Math.abs(x-b.x)<=3.2&&Math.abs(z-b.z)<=.75);
    if(barrier)return barrier;
    if(Math.abs(x-game.level.base.x)<2.5&&Math.abs(z-game.level.base.z)<2)return baseTarget(game);
  }
  if(game.snow?.gate.hp>0 && Math.abs(x)<3.6 && Math.abs(z-game.snow.gate.z)<.9)return game.snow.gate;
  if(game.snow && Math.abs(x)<2.6 && Math.abs(z-game.level.base.z)<2)return baseTarget(game);
  let closest = null, radius = sq(maxDistance);
  for (const u of game.units) if (u.team === 'red' && isAlive(u)) {
    const dist = sq(x - u.x) + sq(z - u.z);
    if (dist <= radius) { radius = dist; closest = u; }
  }
  if (closest) return closest;
  return Math.abs(x - game.level.base.x) <= 2.7 && Math.abs(z - game.level.base.z) <= 2.2
    ? activeBase(game) : null;
}
function centerOf(units) {
  let x = 0, z = 0;
  for (const u of units) { x += u.x; z += u.z; }
  return { x: x / units.length, z: z / units.length };
}
const objectiveAt = (game, x, z) => game.captures.find(c => Math.hypot(x - c.x, z - c.z) <= c.radius);
function commandPrerequisite(game, x, z, explicitTarget) {
  const requested = explicitTarget && explicitTarget !== false ? explicitTarget.id ?? explicitTarget : null;
  const nearCore = game.level.id === 2 && Math.abs(x - game.level.base.x) <= 2.7 &&
    Math.abs(z - game.level.base.z) <= 2.2;
  if ((requested === HQ || nearCore) && !activeBase(game)) return game.front?'先占齐据点，解除总部护盾':'需先占领两座据点';
  const point = objectiveAt(game, x, z);
  if (game.level.id === 0 && point?.kind === 'beacon' &&
      !game.captures.some(c => c.kind === 'supply' && c.captured)) return '需先占领补给点';
  return '';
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
  if(game.snow){
    // 一条公路上的密集军团。按现有横向位置分列，避免上百人逐个搜索预留格。
    const slots=[];
    const sorted=units.slice().sort((a,b)=>a.x-b.x);
    const width=Math.min(5.8,1+units.length*.26);
    for(const [i,u] of sorted.entries()){
      const extent=p.z>-5.7?5:3.7;
      const x=clamp(p.x+width*((i+.5)/sorted.length-.5),-extent,extent);
      const goal={x,z:p.z+(i%4)*.38};
      const path=game._nav.route(u,goal,null,.58)??game._nav.route(u,p,null,.85);
      if(!path&&!(focus&&canShoot(game.level,u,focus)))return null;
      slots.push({u,path,goal:path?.at(-1)??point(u)});
    }
    return slots;
  }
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
    if (!path && !(focus && canShoot(game.level, u, focus))) return null;
    const goal = path?.at(-1) ?? point(u);
    placements.push({ u, path, goal }); occupied.push({ ...goal, type: u.type });
  }
  return placements;
}
export function issueOrder(game, x, z, explicitTarget = null) {
  const fail = reason => ({ ok: false, mode: game.command.mode, target: null, reason });
  if (!available(game)) return fail('当前无法下达命令');
  if (!Number.isFinite(x + z)) return fail('blocked');
  const blue = aliveUnits(game, 'blue');
  if (!blue.length) return fail('没有可指挥的部队');
  if(game.muster){
    if(explicitTarget===null)explicitTarget=Math.abs(z-game.level.base.z)<1.2?'enemy-base':getCommandTarget(game,x,z);
    return musterOrder(game,x,z,explicitTarget);
  }
  if(game.factory){
    const f=game.factory;
    if(explicitTarget===null)explicitTarget=f.sites.find(s=>Math.abs(x-s.x)<1.8&&Math.abs(z-s.z)<1.7)??getCommandTarget(game,x,z)??false;
    const id=explicitTarget?.id??explicitTarget;
    const site=f.sites.find(s=>s.id===id),barrier=f.barriers.find(b=>b.id===id);
    const reason=factoryPrerequisite(game,id,barrier?.z??z);
    if(reason)return fail(reason);
    if(site){
      x=site.approach.x;z=site.approach.z;explicitTarget=false;
    }
  }
  const gate=game.front&&game.level.gates.find(q=>q.id===(explicitTarget?.id??explicitTarget));
  if(gate){
    if(game.front.gate)return fail('已穿过本组增益门');
    if(gate.type==='army'&&game.originalCount+game.temporaryUnitCount+2>RULES.combatCap)return fail('编制已满');
    x=gate.x;z=gate.z-2.65;explicitTarget=false;
  }
  const prerequisite = commandPrerequisite(game, x, z, explicitTarget);
  if (prerequisite) return fail(prerequisite);
  let target = explicitTarget === null ? getCommandTarget(game, x, z)
    : explicitTarget === false ? null : byId(game, explicitTarget.id ?? explicitTarget);
  const attackCamp=game.snow && ((explicitTarget?.id??explicitTarget)===HQ||target?.id===HQ);
  if(attackCamp)target=activeBase(game);
  if (explicitTarget && (!isAlive(target) || target.team !== 'red')) return fail('目标已失效');
  const c = centerOf(blue);
  const raw = target ? point(target) : { x, z };
  if(game.snow && (target?.id===GATE || target?.id===HQ))raw.z+=target.id===GATE?2.3:3.35;
  if(game.front&&target?.id===HQ)raw.z+=3.28;
  if(game.factory && (target?.type==='barrier'||target?.id===HQ))raw.z+=target.id===HQ?3.25:2.15;
  const { width, depth } = game.level;
  if (Math.abs(x) > width / 2 + 1 || Math.abs(z) > depth / 2 + 1) return fail('blocked');
  const anchor = isBlocked(c.x, c.z, game.level, null, .17)
    ? blue.reduce((a, b) => d2(a, c) < d2(b, c) ? a : b) : c;
  const approach = game._nav.route(anchor, raw, null, game.snow ? .5 : target?.id === HQ ? 3.5 : target ? 1.1 : 1.25);
  if (!approach) return fail('blocked');
  const dest = approach.at(-1) ?? (isBlocked(raw.x, raw.z, game.level, null, .3) ? point(anchor) : raw);
  const assignments = orderSlots(game, blue, dest, target, c);
  if (!assignments) return fail('blocked');
  const loot=game.snow??game.factory;
  if(loot)loot.runner=loot.pickup=null;
  if(game.factory)game.factory.stormTarget=!!target?.wave&&(game.command.target===HQ||game.factory.stormTarget);
  if(game.front)game.front.selected=gate?.id??null;
  const mode = target ? 'attack' : 'move';
  // 只记住最后一个有效行军落点。追击后站位会变化，不能复用之前的路段。
  if (!target) game.previousMove = null;
  else if (game.factory&&target.type==='barrier')game.previousMove=null;
  else if (game.command.mode === 'move') game.previousMove = game.command.point;
  for (const { u, path, goal } of assignments) {
    u.order = mode; u.target = u.orderTargetId = target?.id ?? null;
    u.goal = goal; u.state = target && canShoot(game.level, u, target) ? 'engage' : 'move';
    // 拉开距离时短暂脱离接敌，避免撤离命令立即被自动索敌覆盖。
    u.transit = !target && d2(dest, game.level.base) > d2(u, game.level.base) + 3 ? .85 : 0;
    setPath(u, path, goal);
  }
  const route = [c, ...approach];
  if (route.length === 1 || d2(route.at(-1), dest) > .02) route.push(point(dest));
  game.command = { mode, point: target ? point(target) : point(dest), target: attackCamp?HQ:target?.id ?? null, tick: game.elapsed, route };
  return { ok: true, mode, target, assigned: assignments.length };
}

function turn(current, desired, max) {
  const d = desired - current;
  return current + clamp(Math.atan2(Math.sin(d), Math.cos(d)), -max, max);
}
function nearest(level, unit, foes, radius, leash = Infinity) {
  let best = null, score = Infinity;
  for (const foe of foes) if (isAlive(foe)) {
    const d = d2(unit, foe);
    if (d > sq(radius) || (unit.guard && d2(unit.guard, foe) > sq(leash))) continue;
    const cost = d - (foe.id === unit.target ? 4 : 0);
    if (cost < score && clearShot(unit, foe, level)) { score = cost; best = foe; }
  }
  return best;
}
// 以基地外缘而非碰撞盒内的中心为距离基准，移动与射击共用同一个射程判定。
function canShoot(level, u, t) {
  if(t.id===GATE||t.type==='barrier')return d2(u,t)<=sq(UNIT_TYPES[u.type].range+.5)&&clear(u,t,level,0,level.buildings);
  return d2(u, t) <= sq(UNIT_TYPES[u.type].range + (t.id === HQ ? 1.55 : 0)) && clearShot(u, t, level);
}
function defeat(game, u) {
  if (u.state === 'dead') return;
  u.state = 'dead'; u.hp = 0; u.moving = false; u.order = 'none';
  u.target = u.orderTargetId = u.goal = null; u.path.length = 0;
  if (u.team === 'red') {
    game.kills++;
    if(u.wave)game.factory.waveKills++;
    if(game.factory&&u.squad!=null)dropPatrolCard(game,u);
    if(game.snow)dropSnowCard(game,u,isBlocked);
  }else if(game.snow)game.snow.lost++;
  else if(game.factory)game.factory.remaining--;
  game.events.push({ kind: 'death', unit: u, reward: 0 });
  for (const v of game.units) if (isAlive(v) && v.target === u.id) v.target = null;
  if (game.command.target === u.id) endFocus(game);
}
function endFocus(game) {
  const move = game.previousMove;
  game.previousMove = null;
  if(game.muster){
    const r=game.muster.resume;
    if(r){musterOrder(game,r.x,r.z,r.target);return;}
  }
  if(game.factory?.stormTarget){
    game.factory.stormTarget=false;
    if(issueOrder(game,game.level.base.x,game.level.base.z,HQ).ok)return;
  }
  if (move && issueOrder(game, move.x, move.z, false).ok) return;
  game.command.target = game.command.point = null;
  game.command.mode = 'idle'; game.command.route.length = 0;
  for (const u of game._blue) if (isAlive(u)) {
    u.orderTargetId = u.target = u.goal = null;
    u.order = 'none'; u.state = 'idle'; u.moving = false;
    u.path.length = 0; u.retry = 0;
  }
}
function burst(game,u,target){
  const {radius,splash}=FACTORY.cannon;
  // 爆心贴着朝向来弹的墙面，先按当前遮挡算溅射，再移除被击破的路障。
  const impact={x:target.x,z:target.z};
  if(target.type==='barrier')impact.z+=.51;
  if(target.id===HQ){
    const dx=u.x-target.x,dz=u.z-target.z,k=Math.max(Math.abs(dx)/2.35,Math.abs(dz)/1.78);
    impact.x+=dx/k;impact.z+=dz/k;
  }
  let hits=0;
  for(const foe of game._red){
    if(foe===target||!isAlive(foe)||d2(impact,foe)>sq(radius)||!clearShot(impact,foe,game.level))continue;
    foe.hp=Math.max(0,foe.hp-splash);foe.hitFlash=1;hits++;
    if(!foe.hp)defeat(game,foe);
  }
  game.factory.shots++;game.factory.splashHits+=hits;
  return {...impact,radius,hits};
}
function shoot(game, u, t) {
  const stats = COMBAT_TYPES[u.type];
  u.state = 'engage'; u.target = t.id;
  const aim = Math.atan2(t.x - u.x, t.z - u.z);
  u.aim = turn(u.aim, aim, STEP * (u.type === 'rifle' ? 14 : 9));
  if (u.type === 'rifle') u.angle = u.aim;
  if (u.cooldown > EPS || Math.cos(u.aim - aim) < .975) return;
  u.cooldown = u.commander?FACTORY.cannon.interval:stats.interval; u.recoil = 1;
  t.hp = Math.max(0, t.hp - frontDamage(game,u));
  const blast=u.commander?burst(game,u,t):null;
  game.events.push({ kind: 'shot', unit: u, target: t, blast });
  if(t.type==='barrier'){
    t.hitFlash=1;
    if(!t.hp){
      t.state='dead';t.brokenAt=game.elapsed;game.factory.cleared++;
      const level=game.level;
      game.level={...level,blocks:level.blocks.filter(b=>b!==t.block),opaque:level.opaque.filter(b=>b!==t.block)};
      game._nav=navigation(game.level);
      game.events.push({kind:'breach',x:t.x,z:t.z,barrier:t});
      endFocus(game);
    }
  }else if(t.id===GATE){
    t.hitFlash=1;
    if(!t.hp){
      const l=game.level;
      t.state='dead';t.brokenAt=game.elapsed;
      game.level={...l,blocks:l.blocks.filter(b=>b!==l.barrier),opaque:l.buildings};
      game._nav=navigation(game.level);
      game.events.push({kind:'breach',x:t.x,z:t.z});
      snowNotice(game,'关口已破，直取大营！',4,2.1);
      if(game.command.target===HQ)issueOrder(game,l.base.x,l.base.z,HQ);
      else if(game.command.target===GATE)endFocus(game);
    }
  } else if (t.id === HQ) {
    if(game.muster){
      const m=game.muster;
      if(!m.siege)m.siege=game._blue.length;
      m.wallHits[Math.round(t.x/1.52)+3]=game.elapsed;
    }
    game.baseFlash = 1; game.baseHp = t.hp;
    if (t.hp <= 0) {
      game.baseDestroyed = true;
      game.events.push({ kind: 'collapse', x: game.muster?0:t.x, z: t.z });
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
    setPath(u, game._nav.route(u, goal, null, state === 'patrol'||state === 'collect' ? .18 : .9), goal);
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
  const loot=game.snow??game.factory;
  if(loot?.runner===u){
    walk(game,u,loot.pickup,stats.speed,'collect');
    return;
  }
  // 新手关点地面时能穿过战线拾牌，不让射程边缘的自动索敌把整队钉在原地。
  if(game.snow&&u.order==='move'&&u.goal){
    if(walk(game,u,u.goal,stats.speed,'move')){
      const near=nearest(game.level,u,game._red,stats.range);
      if(near)shoot(game,u,near);
      return;
    }
    u.goal=null;
  }
  if (!isAlive(focus)) focus = null;
  // 点堡垒后由营门新兵拦截反扑，主力继续攻城；点红车则全队优先集火。
  if(game.factory&&focus?.id===HQ&&u.temporary&&!u.cardId){
    const enemy=nearest(game.level,u,game._red,stats.range);
    if(enemy)return shoot(game,u,enemy);
  }
  // 指定目标进入射程时强制集火；行军中允许清除拦路者，目标仍然保留。
  if (focus && canShoot(game.level, u, focus)) {
    // 令旗车在齐射时继续领队压近，不因自身射程较远而始终落到步兵身后。
    if(u.commander&&u.goal&&(focus.type==='barrier'||focus.id===HQ)&&d2(u,focus)>sq(focus.id===HQ?4.85:3.45)){
      walk(game,u,u.goal,FACTORY.commanderSpeed*.7,'move');
    }
    return shoot(game, u, focus);
  }
  const foe = u.transit > 0 ? null : nearest(game.level, u, game._red, stats.range + .9);
  if (foe) {
    if(game.snow&&u.goal&&(focus?.id===GATE||focus?.id===HQ)&&d2(u,foe)>sq(1.44)&&canShoot(game.level,u,foe)){
      // 总攻时边打边压进，前排自然接触沿途黄圈。
      walk(game,u,u.goal,stats.speed*.48,'move');
      if(canShoot(game.level,u,foe))shoot(game,u,foe);
      return;
    }
    if (canShoot(game.level, u, foe)) shoot(game, u, foe);
    else { u.target = foe.id; walk(game, u, foe, stats.speed, 'seek'); }
    return;
  }
  if (!focus && !game.factory && isAlive(hq) && (u.order === 'move'||game.snow) && u.transit <= 0 && canShoot(game.level, u, hq)) {
    return shoot(game, u, hq);
  }
  u.target = focus?.id ?? null;
  if (focus && focus.id !== HQ && focus.id!==GATE && focus.type!=='barrier') {
    walk(game, u, focus, stats.speed, 'seek'); return;
  }
  if (u.goal) {
    const groupLag = Math.sqrt(d2(center, u));
    const ahead = d2(u, u.goal) < d2(center, u.goal);
    const speed = u.commander ? FACTORY.commanderSpeed : ahead && groupLag > 2.5 ? Math.min(stats.speed, 1.67) : stats.speed;
    if (walk(game, u, u.goal, speed, 'move')) return;
    u.goal = null;
  }
  if(game.factory&&focus){
    walk(game,u,{x:focus.x,z:focus.z+(focus.id===HQ?3:2)},stats.speed,'seek');return;
  }
  if(game.snow&&focus){
    walk(game,u,{x:clamp(u.x,-1.9,1.9),z:focus.z+(focus.id===GATE?1.8:2.9)},stats.speed,'seek');return;
  }
  if (focus?.id === HQ) { walk(game, u, hq, stats.speed, 'seek'); return; }
  u.state = 'idle'; u.order = 'none';
}
function redTurn(game, u) {
  if(u.radio)return;
  if(u.frontWave||u.backup)return frontEnemy(game,u,nearest,shoot,walk);
  const stats = UNIT_TYPES[u.type];
  if(u.squad!=null&&game.factory.cleared<=u.squad)return;
  if(u.wave||u.squad!=null){
    const enemy=nearest(game.level,u,game._blue,Infinity)??game._blue.find(isAlive);
    if(!enemy)return;
    if(canShoot(game.level,u,enemy))shoot(game,u,enemy);
    else walk(game,u,enemy,stats.speed,'seek');
    return;
  }
  if(game.factory&&u.siteId){
    const site=game.factory.sites.find(s=>s.id===u.siteId);
    if(site&&site.state==='occupied'){
      const enemy=nearest(game.level,u,game._blue,stats.range+1.6);
      if(enemy&&canShoot(game.level,u,enemy))shoot(game,u,enemy);
      else if(enemy){u.target=enemy.id;walk(game,u,enemy,stats.speed,'seek');}
      else{u.target=null;u.state='guard';u.order='none';u.goal=null;}
      return;
    }
    u.siteId=null;
  }
  if(game.snow){
    if(game.elapsed<u.advanceAt)return;
    const enemy=nearest(game.level,u,game._blue,Infinity);
    if(!enemy)return;
    if(canShoot(game.level,u,enemy)&&(!u.vanguard||d2(u,enemy)<sq(2.85)))shoot(game,u,enemy);
    else {u.target=enemy.id;walk(game,u,enemy,u.speed,'seek');}
    return;
  }
  const enemy = nearest(game.level, u, game._blue, game.level.aggroRadius ?? 6.83, game.level.guardLeash ?? 9.4);
  if (enemy) {
    if (canShoot(game.level, u, enemy)) shoot(game, u, enemy);
    else { u.target = enemy.id; walk(game, u, enemy, stats.speed, 'seek'); }
    return;
  }
  u.target = null;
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
      let min = RADIUS[a.type] + RADIUS[b.type];
      if(game.snow&&a.team==='blue'&&b.team==='blue'&&game._blue.length>21){
        min*=a.type==='rifle'&&b.type==='rifle'?Math.max(.59,1.12-game._blue.length*.007):.88;
      }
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
    if (game.level.id === 0 && c.kind === 'beacon' &&
        !game.captures.some(previous => previous.kind === 'supply' && previous.captured)) continue;
    const friendly = game._blue.some(u => isAlive(u) && d2(u, c) <= sq(c.radius));
    if (!friendly) { c.progress = 0; c.contested = false; continue; }
    c.contested = game._red.some(u => isAlive(u) && d2(u, c) <= sq(c.radius));
    if (c.contested) continue;
    c.progress += STEP / (c.captureTime ?? RULES.captureSec);
    if (c.progress >= 1 - EPS) {
      if(game.front&&c.value)c.value=supply(game);
      c.progress = 1; c.captured = true; game.supply += c.value;
      game.events.push({ kind: 'capture', point: c });
    }
  }
}
function finish(game, outcome, reason) {
  const loot=game.snow??game.factory;
  if(loot){loot.cards.length=0;loot.runner=loot.pickup=null;}
  game.gameOver = true;
  game.outcome = outcome;
  game.resultReason = reason;
  game.supply = 0;
}
function tick(game) {
  game.elapsed = game.time = ++game.ticks * STEP;
  if(game.snow)updateSnow(game,createUnit,STEP);
  game.baseFlash = Math.max(0, game.baseFlash - STEP * 5);
  const blue = game._blue, red = game._red;
  blue.length = red.length = 0;
  for (const u of game.units) if (isAlive(u)) {
    (u.team === 'blue' ? blue : red).push(u);
    u.moving = false; u.cooldown = Math.max(0, u.cooldown - STEP);
    u.recoil = Math.max(0, u.recoil - STEP * 4.5); u.hitFlash = Math.max(0, u.hitFlash - STEP * 6);
    u.retry = Math.max(0, u.retry - STEP); u.transit = Math.max(0, u.transit - STEP);
  }
  if (!blue.length) {
    finish(game, 'defeat', '全队失去战斗能力'); return;
  }
  if(game.muster){
    musterTurn(game,STEP,createUnit,shoot,nearest);
  }else{
    const c = centerOf(blue), hq = activeBase(game);
    const focus = game.command.target === HQ ? hq : game.command.target && byId(game, game.command.target);
    if (game.command.target && !focus) endFocus(game);
    if (focus) { game.command.point.x = focus.x; game.command.point.z = focus.z; }
    const loot=game.snow??game.factory;
    if(loot?.pickup&&!isAlive(loot.runner))orderCard(game,loot.pickup.id);
    if(game.front)noteMove(game);
    for (const u of blue) blueTurn(game, u, focus, hq, c);
    separate(game); capture(game);
    if(loot?.cards.length)collectTouchingCards(game);
  }
  for (const u of red) if (isAlive(u)) redTurn(game, u);
  if(game.muster){
    let remaining=0;
    for(const u of blue)if(isAlive(u))remaining++;
    game.muster.remaining=remaining;
  }
  if(game.snow)noteStrength(game);
  if(game.factory)factoryTick(game,createUnit);
  if(game.front){
    frontTick(game,createUnit,gateReinforce);
    if(game.front.looseTicks>=150){finish(game,'defeat','敌军独占旗圈 5 秒');return;}
  }
  // 同一模拟步中目标完成优先于全灭和超时。
  if (victoryReady(game)) {
    finish(game, 'victory', '完成关卡目标'); return;
  }
  if (!blue.some(isAlive)) {
    finish(game, 'defeat', '全队失去战斗能力'); return;
  }
  if (game.elapsed >= game.limit) {
    game.elapsed = game.time = game.limit;
    finish(game, 'defeat', '战斗超时'); return;
  }
  const cmd = game.command;
  if (!game.muster && cmd.mode === 'move' && blue.every(u => !u.goal || !isAlive(u))) {
    cmd.mode = 'idle'; cmd.point = null; cmd.route.length = 0;
    game.previousMove = null;
  }
}
export function updateGame(game, dt) {
  if (!available(game) || !Number.isFinite(dt) || dt <= 0) return;
  game.fraction += dt;
  while (game.fraction >= STEP - EPS && !game.gameOver) { game.fraction -= STEP; tick(game); }
}
function victoryReady(game) {
  if(game.front)return frontWin(game);
  if(game.muster)return game.baseDestroyed&&game.baseHp===0;
  if(game.factory)return factoryReady(game.factory)&&game.baseDestroyed&&game.baseHp===0;
  if (game.level.id === 0) return game.captures.some(c => c.kind === 'beacon' && c.captured);
  if (game.level.id === 1) return game.captures.some(c => c.kind === 'main' && c.captured);
  // 只有占领双方据点后 activeBase 才会提供可摧毁的核心。
  return game.baseDestroyed;
}
export function retreat(game) {
  if (game.gameOver) return battleResult(game);
  finish(game, 'defeat', '玩家主动撤退');
  return battleResult(game);
}
export function battleResult(game) {
  if (!game.gameOver) return null;
  return {
    battleId: game.battleId, win: game.outcome === 'victory',
    reason: game.resultReason ?? (game.outcome === 'victory' ? '完成关卡目标' : '全队失去战斗能力'),
    duration: Math.min(game.limit, game.elapsed),
    ...(game.muster?{muster:{peak:game.muster.peak,remaining:game.muster.remaining,siege:game.muster.siege,
      history:game.muster.history.map(a=>({...a,types:[...a.types]}))}}:{}),
    ...(game.factory?{factory:{cleared:game.factory.cleared,boxes:game.factory.boxes,trained:game.factory.trained,
      delivered:game.factory.delivered,wave:game.factory.wave,waveKills:game.factory.waveKills,
      cardUnits:game.factory.cardUnits,cards:game.factory.drops.filter(c=>c.taken).length,
      shots:game.factory.shots,splashHits:game.factory.splashHits,
      remaining:game.factory.remaining,peak:game.factory.peak,workshop:game.factory.sites[0].state==='running',
      training:game.factory.sites[1].state==='running'}}:{}),
    ...(game.snow?{snow:{peak:game.snow.peak,earned:{...game.snow.earned},lost:game.snow.lost,sent:game.snow.sent,
      gateDestroyed:!game.snow.gate.hp,remaining:SNOW.cap+game.temporaryUnitCount-game.snow.lost}}:{}),
    originalSurvivors: game.units.filter(u => u.team === 'blue' && !u.temporary && isAlive(u)).length,
    temporaryUnitCount: game.temporaryUnitCount, kills: game.kills,
    objectives: {
      ...(game.front?{front:frontSummary(game)}:{}),
      captures: game.captures.map(({ id, kind, captured, progress }) => ({ id, kind, captured, progress })),
      baseDestroyed: game.baseDestroyed
    }
  };
}
// 点卡只发出接近指令。指定一名就近队员，其他人保持原来的集火或行军目标。
export function orderCard(game,id){
  const s=game.snow??game.factory;
  const card=s?.cards.find(p=>p.id===id);
  if(!card||!available(game))return false;
  const rank=u=>d2(u,card)/sq(UNIT_TYPES[u.type].speed);
  for(const u of aliveUnits(game,'blue').sort((a,b)=>rank(a)-rank(b))){
    const path=game._nav.route(u,card,null,.18);
    if(!path)continue;
    s.runner=u;s.pickup=card;
    setPath(u,path,card);
    return true;
  }
  return false;
}

// 只有模拟中的存活蓝军与地面黄圈相接才发兵，点击、镜头和飘浮高度不参与判定。
function collectTouchingCards(game){
  const s=game.snow??game.factory, prior=game._blue.length;
  for(let i=s.cards.length-1;i>=0;i--){
    const card=s.cards[i];
    // 清场牌先从爆烟中落下。落地前经过黄圈也记下接触，避免快速行军漏领。
    const falling=game.factory&&game.elapsed-card.born<.55;
    for(let j=0;j<prior;j++){
      const u=game._blue[j];
      if(!isAlive(u))continue;
      if(u.id!==card.contact&&(d2(u,card)>sq(CARD.radius+UNIT_RING[u.type])||!clear(u,card,game.level,0)))continue;
      if(falling){card.contact=u.id;break;}
      s.cards.splice(i,1);
      if(s.pickup===card)s.runner=s.pickup=null;
      card.taken=true;card.collector=u.id;card.collectedAt=game.elapsed;
      grantCard(game,card);
      break;
    }
  }
}
function grantCard(game,card){
  const s=game.snow??game.factory,friends=game._blue;
  const {type}=card,count=CARD[type];
  const tank=type==='scout',center=centerOf(friends);
  const added=[],cmd=game.command;
  const front=game.factory?(s.barriers[s.cleared]?.z??game.level.base.z)+1.8:s.gate.hp>0?s.gate.z+1.95:game.level.base.z+2.7;
  const lead=Math.min(...friends.map(u=>u.z));
  for(let j=0;j<count;j++){
    const col=tank?(j%2?1:-1)*1.13:(j%4-1.5)*1.04;
    const start={x:clamp(center.x+col,-3.2,3.2),z:clamp(tank?lead-1.42:center.z+.54+Math.floor(j/4)*.65,front,game.factory?29:6.4)};
    const pos=freeSpot(game.level,start,game.units,type,2.2,game.factory?friends[0]:null)??(game.factory||isBlocked(start.x,start.z,game.level,null,.2)?friends[j%friends.length]:start);
    const u=createUnit((game.factory?'patrol-r':'snow-r')+game.nextUnitId++,type,'blue',pos.x,pos.z,{
      temporary:true,arrived:game.elapsed,phase:game._rng()*Math.PI*2,cooldown:.11+(j%4)*.075
    });
    if(game.factory)u.cardId=card.id;
    if(cmd.point){
      const aim=cmd.target===HQ?activeBase(game):cmd.point;
      const dz=aim.id===HQ?3.2:aim.id===GATE||cmd.target?.startsWith('barrier-')?2.2:0;
      u.goal={x:clamp(aim.x+col,-3.15,3.15),z:aim.z+dz};
      u.order=cmd.mode;u.target=u.orderTargetId=cmd.target;u.state='move';
    }
    game.units.push(u);game._blue.push(u);added.push(u);
  }
  game.temporaryUnitCount+=count;
  game.events.push({kind:'reinforcement',units:added,card});
  if(game.factory){
    s.cardUnits+=count;s.remaining+=count;s.peak=Math.max(s.peak,s.remaining);
    return added;
  }
  s.earned[type]+=count;
  snowNotice(game,(tank?'坦克':'步兵')+' +'+count+' · 已加入战斗',2,1.18);
  noteStrength(game);
  return added;
}
export function reinforcementInfo() { return { types: [...REINFORCEMENTS], cost: RULES.supply }; }
export function callReinforcements(game){return deployPair(game,false);}
function gateReinforce(game){return deployPair(game,true);}
function deployPair(game,free) {
  if(game.muster)return {ok:false,reason:'穿过增援门获得援军'};
  if(game.factory)return {ok:false,reason:'建造训练中心后自动出兵'};
  if(game.snow)return {ok:false,reason:'请拾取战场上的援军牌'};
  if (!available(game)) return { ok: false, reason: '当前无法呼叫增援' };
  if (!free&&game.elapsed < game.reinforceAt) return { ok: false, reason: '增援正在集结' };
  const { types } = reinforcementInfo(game),cost=free?0:RULES.supply;
  if (game.supply < cost) return { ok: false, reason: '战场补给不足', cost, current: game.supply };
  const friends = aliveUnits(game, 'blue');
  if (!friends.length) return { ok: false, reason: '没有可接应的部队' };
  if (game.originalCount + game.temporaryUnitCount + types.length > RULES.combatCap) {
    return { ok: false, reason: '部队人数已达上限' };
  }
  const c = centerOf(friends), added = [], occupied = game.units.slice();
  const anchor = friends.reduce((a, b) => d2(a, c) < d2(b, c) ? a : b);
  for (const type of types) {
    const p = freeSpot(game.level, { x: anchor.x, z: anchor.z + 1.9 }, occupied, type, 5, anchor);
    if (!p) return { ok: false, reason: 'blocked' };
    const u = createUnit(`r${game.nextUnitId + added.length}`, type, 'blue', p.x, p.z,
      { temporary: true, phase: 2.4 * (added.length + 1), cooldown: .23 + added.length * .09 });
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
  game.supply -= cost; if(!free)game.reinforcements++; game.temporaryUnitCount += added.length; game.nextUnitId += added.length;
  game.reinforceAt = game.elapsed + .4;
  game.units.push(...added); game.events.push({ kind: 'reinforcement', units: added });
  return { ok: true, cost, added: added.length, total: friends.length + added.length, units: added };
}
export function simulationSnapshot(game) {
  return {
    level: game.level.id, started: game.started, paused: game.paused,
    state: game.gameOver ? game.outcome : game.paused ? 'paused' : 'playing', seconds: Math.floor(game.elapsed),
    blue: aliveUnits(game, 'blue').length, red: aliveUnits(game, 'red').length,
    supply: game.supply, mode: game.command.mode, captures: game.captures.filter(c => c.captured).length,
    captureProgress: game.captures.map(c => Math.round(c.progress * 100)), baseHp: game.baseHp,
    baseMaxHp: game.baseMaxHp, baseDestroyed: game.baseDestroyed, reinforcements: game.reinforcements,
    units: game.units.map(({ id, type, team, state, hp, x, z, moving }) => ({ id, type, team, state, hp, x, z, moving }))
  };
}
