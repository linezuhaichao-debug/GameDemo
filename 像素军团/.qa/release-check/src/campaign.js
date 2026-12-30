import { BUILDINGS, INITIAL, NODES, ORDER, QUALITY, RULES, TYPES, UNIT_TYPES, power } from './rules.js';

const SCHEMA_VERSION = 1;
const validNow = now => Number.isSafeInteger(now) && now >= 0;

function uniqueId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function fresh(now = Date.now()) {
  if (!validNow(now)) throw new Error('时间戳必须为非负毫秒整数');
  return {
    schemaVersion: SCHEMA_VERSION,
    profileId: uniqueId(),
    wallet: { ...RULES.initial },
    buildings: Object.fromEntries(Object.keys(BUILDINGS).map(key => [key, {
      level: key === 'hq' ? 1 : 0, endAt: 0, storedAlloy: 0, updatedAt: now,
    }])),
    army: INITIAL.map((type, i) => ({
      id: `u${i + 1}`, type, status: 'AVAILABLE', lockedBattleId: null,
    })),
    nodes: Object.fromEntries(ORDER.map(id => [id, {
      owner: id === 'HOME' ? 'blue' : id === 'NORTH' ? 'gray' : 'red',
      cleared: id === 'HOME', firstRewardClaimed: false, bestStars: 0,
    }])),
    active: null,
    training: null,
    flags: {},
    settings: { muted: false, reduced: false, quality: 'auto' },
    logs: [], lastReport: null, settledBattleIds: [],
  };
}

export function inventoryCap(state) {
  return state.buildings.hq.level >= 2 ? 16 : 12;
}

export function groupCap(state) {
  return state.buildings.hq.level >= 2 ? 10 : 8;
}

export function available(state) {
  return state.army.filter(unit => unit.status === 'AVAILABLE');
}

export function lockReason(state, nodeId) {
  const node = NODES[nodeId];
  if (!node) return '未知区域';
  if (nodeId === 'HOME') return '指挥中心不能出征';
  if (nodeId === 'NORTH') return '北部区域尚未开放';
  if (state.active) return '已有军团正在出征';
  if (nodeId === 'DEPOT') return '';
  if (nodeId === 'BRIDGE') {
    if (!state.nodes.DEPOT.cleared) return '先收复林间物资站';
    if (!state.flags.BUILD_TRAINING || !state.buildings.training.level) return '先修复训练中心';
    return '';
  }
  if (nodeId === 'RAILYARD') return state.nodes.BRIDGE.cleared ? '' : '先收复环河桥镇';
  if (nodeId === 'PORT') {
    if (!state.nodes.RAILYARD.cleared) return '先收复旧货场';
    if (state.buildings.hq.level < 2) return '先将指挥中心升至 Lv.2';
    return '';
  }
  return '该区域尚未开放';
}

export function recommend(state, nodeId) {
  const node = NODES[nodeId];
  if (!node) return [];
  if (nodeId === 'DEPOT') return [...INITIAL];
  return available(state).slice(0, Math.min(groupCap(state), node.cap)).map(unit => unit.type);
}

export function dispatch(state, nodeId, types, now = Date.now()) {
  if (!validNow(now)) return { ok: false, reason: '出征时间无效' };
  const lock = lockReason(state, nodeId);
  if (lock) return { ok: false, reason: lock };
  const node = NODES[nodeId];
  if (!Array.isArray(types) || types.length === 0) return { ok: false, reason: '请选择出战部队' };
  if (types.some(type => !TYPES.includes(type))) return { ok: false, reason: '阵容包含未知兵种' };
  if (types.length > groupCap(state) || types.length > node.cap) return { ok: false, reason: '出战人数超过指挥上限' };
  if (nodeId === 'DEPOT' && (types.length !== INITIAL.length || types.some((type, i) => type !== INITIAL[i]))) {
    return { ok: false, reason: '林间物资站必须使用初始固定阵容' };
  }
  const pool = available(state);
  const chosen = [];
  for (const type of types) {
    const index = pool.findIndex(unit => unit.type === type);
    if (index < 0) return { ok: false, reason: '可用库存不足' };
    chosen.push(pool.splice(index, 1)[0]);
  }
  const battleId = uniqueId();
  const mode = node.mission === 'A01' ? 'auto' : 'manual';
  const active = {
    battleId, nodeId, types: [...types], unitIds: chosen.map(unit => unit.id),
    seed: Math.floor(Math.random() * 0x100000000), startedAt: now,
    configVersion: RULES.version, mode, power: power(types),
  };
  for (const unit of chosen) {
    unit.status = 'DEPLOYED';
    unit.lockedBattleId = battleId;
  }
  state.active = active;
  return { ok: true, active };
}

function validCount(value, max) {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

function makeReport(state, result, now) {
  const active = state.active;
  if (!result || typeof result !== 'object' || result.battleId !== active.battleId) return { error: '战斗编号无效' };
  if (now < active.startedAt) return { error: '结算时间早于出征时间' };
  const node = NODES[active.nodeId];
  const elapsed = (now - active.startedAt) / 1000;
  let win;
  let reason;
  let duration;
  let originalSurvivors;
  let temporaryUnitCount;
  let kills;
  if (active.mode === 'auto') {
    if (now - active.startedAt < RULES.autoMs) return { error: '自动战斗尚未完成' };
    if (Object.keys(result).some(key => key !== 'battleId')) return { error: '自动战斗结果必须由派遣系统计算' };
    duration = RULES.autoMs / 1000;
    win = active.power >= node.threshold;
    reason = win ? '战力达到旧货场门槛' : '出战战力不足';
    originalSurvivors = win ? active.unitIds.length : 0;
    temporaryUnitCount = 0;
    kills = 0;
  } else {
    if (typeof result.win !== 'boolean') return { error: '战斗胜负结果无效' };
    if (!Number.isFinite(result.duration) || result.duration < 0 || result.duration > node.limit + 1 / 30) return { error: '战斗时长超出有效范围' };
    // 逻辑步与毫秒时钟的采样时间允许相差一帧。
    if (result.duration > elapsed + 1 / 30 + 0.001) return { error: '结算时间早于战斗报告时长' };
    if (!validCount(result.originalSurvivors, active.unitIds.length)) return { error: '永久部队存活数量无效' };
    if (!validCount(result.temporaryUnitCount, RULES.combatCap - active.unitIds.length)) return { error: '临时部队数量无效' };
    if (result.kills !== undefined && !validCount(result.kills, 9999)) return { error: '击杀数无效' };
    if (result.objectives !== undefined && (result.objectives === null || typeof result.objectives !== 'object' || Array.isArray(result.objectives))) return { error: '任务目标状态无效' };
    if (result.reason !== undefined && typeof result.reason !== 'string') return { error: '战斗结束原因无效' };
    if (result.objectives === undefined) return { error: '缺少任务目标状态' };
    const objectiveError = validateObjectives(active.nodeId, result.objectives, result.win);
    if (objectiveError) return { error: objectiveError };
    duration = result.duration;
    win = result.win;
    reason = result.reason || (win ? '任务目标完成' : '任务目标未完成');
    originalSurvivors = result.originalSurvivors;
    temporaryUnitCount = result.temporaryUnitCount;
    kills = result.kills ?? 0;
  }
  const nodeState = state.nodes[active.nodeId];
  const firstClear = win && !nodeState.firstRewardClaimed;
  const reward = firstClear ? { ...node.reward } : { alloy: 0, energy: 0 };
  const stars = win ? 1 + (originalSurvivors / active.unitIds.length >= 0.6 ? 1 : 0) + (duration <= node.suggested ? 1 : 0) : 0;
  return {
    report: {
      battleId: active.battleId, nodeId: active.nodeId, mode: active.mode, win, reason,
      duration, originalSurvivors, originalCount: active.unitIds.length,
      temporaryUnitCount, firstClear, reward, stars, power: active.power, kills,
      objectives: active.mode === 'auto' ? { power: active.power, threshold: node.threshold } : (result.objectives ?? {}),
      startedAt: active.startedAt, completedAt: now,
    },
  };
}

function validateObjectives(nodeId, objectives, win) {
  if (!Array.isArray(objectives.captures) || typeof objectives.baseDestroyed !== 'boolean') return '任务目标数据格式无效';
  if (objectives.captures.length > 8) return '任务占点数量无效';
  const expected = nodeId === 'DEPOT' ? { 'depot-supply': 'supply', 'depot-beacon': 'beacon' }
    : nodeId === 'BRIDGE' ? { 'bridge-supply': 'supply', 'bridge-main': 'main' }
      : nodeId === 'PORT' ? { 'port-relay-west': 'relay', 'port-relay-east': 'relay' } : {};
  if (Object.keys(expected).length && objectives.captures.length !== Object.keys(expected).length) return '任务占点清单不完整';
  const seen = new Set();
  for (const capture of objectives.captures) {
    if (!capture || typeof capture.id !== 'string' || typeof capture.kind !== 'string' || typeof capture.captured !== 'boolean' || !Number.isFinite(capture.progress) || capture.progress < 0 || capture.progress > 1) return '占点进度数据无效';
    if (expected[capture.id] !== capture.kind || capture.captured !== (capture.progress >= 1) || seen.has(capture.id)) return '占点目标与完成进度不一致';
    seen.add(capture.id);
  }
  if (nodeId === 'DEPOT' && (objectives.baseDestroyed || (win && !['depot-supply', 'depot-beacon'].every(id => objectives.captures.some(item => item.id === id && item.captured))))) return '林间物资站目标尚未完成';
  if (nodeId === 'BRIDGE' && (objectives.baseDestroyed || (win && !objectives.captures.some(item => item.id === 'bridge-main' && item.captured)))) return '桥镇主控点目标尚未完成';
  if (nodeId === 'PORT' && (win && (!objectives.baseDestroyed || !['port-relay-west', 'port-relay-east'].every(id => objectives.captures.some(item => item.id === id && item.captured))))) return '港湾核心或双据点目标尚未完成';
  if (nodeId !== 'PORT' && objectives.baseDestroyed) return '当前关卡不应销毁核心';
  return '';
}

export function settle(state, result, now = Date.now()) {
  if (!validNow(now)) return { ok: false, reason: '结算时间无效' };
  if (!state.active) return { ok: false, reason: '没有待结算的战斗' };
  if (state.settledBattleIds.includes(state.active.battleId)) return { ok: false, reason: '该战斗已经结算' };
  const outcome = makeReport(state, result, now);
  if (outcome.error) return { ok: false, reason: outcome.error };
  const { report } = outcome;
  const node = state.nodes[report.nodeId];
  const battleId = state.active.battleId;
  const unitIds = new Set(state.active.unitIds);

  state.wallet.alloy += report.reward.alloy;
  state.wallet.energy += report.reward.energy;
  if (report.win) {
    node.owner = 'blue';
    node.cleared = true;
    if (report.firstClear) node.firstRewardClaimed = true;
    node.bestStars = Math.max(node.bestStars, report.stars);
    if (report.nodeId === 'DEPOT') state.flags.FIRST_WIN = true;
    if (report.nodeId === 'RAILYARD') state.flags.FIRST_AUTO = true;
    if (report.nodeId === 'PORT') state.flags.FINAL_WIN = true;
  }
  for (const unit of state.army) {
    if (unitIds.has(unit.id) && unit.lockedBattleId === battleId) {
      unit.status = 'AVAILABLE';
      unit.lockedBattleId = null;
    }
  }
  state.active = null;
  state.lastReport = report;
  state.settledBattleIds.push(battleId);
  return { ok: true, report };
}

export function build(state, key, now = Date.now()) {
  if (!validNow(now)) return { ok: false, reason: '建设时间无效' };
  const config = BUILDINGS[key];
  const building = state.buildings[key];
  if (!Object.hasOwn(BUILDINGS, key) || !building) return { ok: false, reason: '建筑类型无效' };
  if (now < building.updatedAt) return { ok: false, reason: '建设时间早于建筑存档' };
  if (state.active) return { ok: false, reason: '出征期间不能建设' };
  if (building.endAt) return { ok: false, reason: '已安排建设，请等待完工' };
  const maxLevel = key === 'hq' ? 2 : 1;
  if (building.level >= maxLevel) return { ok: false, reason: '建筑已达到最高等级' };
  if (key !== 'hq' && !state.nodes.DEPOT.cleared) return { ok: false, reason: '先收复林间物资站' };
  if (key === 'hq' && !state.nodes.RAILYARD.cleared) return { ok: false, reason: '升级指挥中心需先收复旧货场' };
  if (state.wallet.alloy < config.cost.alloy || state.wallet.energy < config.cost.energy) return { ok: false, reason: '资源不足' };
  state.wallet.alloy -= config.cost.alloy;
  state.wallet.energy -= config.cost.energy;
  building.endAt = now + config.seconds * 1000;
  building.updatedAt = now;
  return { ok: true, endAt: building.endAt };
}

export function train(state, type, now = Date.now(), count = 1) {
  if (!validNow(now)) return { ok: false, reason: '训练时间无效' };
  if (!TYPES.includes(type)) return { ok: false, reason: '兵种类型无效' };
  if (!Number.isInteger(count) || count < 1) return { ok: false, reason: '训练数量无效' };
  if (state.active) return { ok: false, reason: '出征期间不能训练' };
  if (state.training) return { ok: false, reason: '训练队列正在进行' };
  if (state.buildings.training.level < 1 || !state.flags.BUILD_TRAINING) return { ok: false, reason: '先修复训练中心' };
  if (!state.buildings.workshop.level) return { ok: false, reason: '先修复合金工坊' };
  if (state.army.length + count > inventoryCap(state)) return { ok: false, reason: '军队库存已满' };
  const definition = UNIT_TYPES[type];
  const total = { alloy: definition.cost.alloy * count, energy: definition.cost.energy * count };
  if (state.wallet.alloy < total.alloy || state.wallet.energy < total.energy) return { ok: false, reason: '资源不足' };
  const unitIds = [];
  for (let i = 0; i < count; i++) {
    const id = `u${state.army.length + 1}`;
    state.army.push({ id, type, status: 'RESERVED', lockedBattleId: null });
    unitIds.push(id);
  }
  state.wallet.alloy -= total.alloy;
  state.wallet.energy -= total.energy;
  state.training = { type, unitId: unitIds[0], unitIds, count, endAt: now + definition.trainSec * 1000 };
  return { ok: true, endAt: state.training.endAt, unitId: unitIds[0], unitIds: [...unitIds] };
}

export function collect(state, now = Date.now()) {
  if (!validNow(now)) return { ok: false, reason: '领取时间无效' };
  tick(state, now);
  if (state.buildings.workshop.level < 1) return { ok: false, reason: '合金工坊尚未修复' };
  const amount = state.buildings.workshop.storedAlloy;
  if (amount <= 0) return { ok: false, reason: '工坊暂无可领取合金' };
  state.wallet.alloy += amount;
  state.buildings.workshop.storedAlloy = 0;
  return { ok: true, amount };
}

export function tick(state, now = Date.now()) {
  if (!validNow(now)) return [];
  const events = [];
  for (const key of Object.keys(BUILDINGS)) {
    const building = state.buildings[key];
    if (building.endAt > 0 && now >= building.endAt) {
      building.level = Math.min(key === 'hq' ? 2 : 1, building.level + 1);
      building.updatedAt = building.endAt;
      building.endAt = 0;
      events.push(key);
      if (key === 'workshop') state.flags.BUILD_WORKSHOP = true;
      if (key === 'training') state.flags.BUILD_TRAINING = true;
      if (key === 'hq' && building.level >= 2) state.flags.HQ_LV2 = true;
    }
  }
  const workshop = state.buildings.workshop;
  if (workshop.level > 0 && now > workshop.updatedAt) {
    // updatedAt 只向前推进完整的生产周期。未满一份的进度不因领取而丢失。
    const earned = Math.floor((now - workshop.updatedAt) * RULES.production / 60_000);
    const stored = Math.min(RULES.capacity, workshop.storedAlloy + earned);
    if (stored !== workshop.storedAlloy) {
      workshop.storedAlloy = stored;
      events.push('produced');
    }
    workshop.updatedAt = workshop.storedAlloy >= RULES.capacity
      ? now
      : workshop.updatedAt + earned * 60_000 / RULES.production;
  }
  // endAt 指向下一队的完成时刻。按原截止时间向后推，后台恢复不丢失时间。
  while (state.training && now >= state.training.endAt) {
    const batch = state.training;
    const unit = state.army.find(item => item.id === batch.unitId);
    unit.status = 'AVAILABLE';
    events.push('trained');
    state.flags.FIRST_TRAIN = true;
    if (batch.unitIds?.length > 1) {
      batch.unitIds.shift();
      batch.unitId = batch.unitIds[0];
      batch.endAt += UNIT_TYPES[batch.type].trainSec * 1000;
    } else state.training = null;
  }
  return events;
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.trim().length > 0;
const natural = value => Number.isSafeInteger(value) && value >= 0;

function requireSave(valid, field) {
  if (!valid) throw new Error(`存档无效：${field}`);
}

function validateSave(state) {
  requireSave(record(state) && state.schemaVersion === SCHEMA_VERSION && isId(state.profileId), '版本或档案编号');
  requireSave(record(state.wallet) && natural(state.wallet.alloy) && natural(state.wallet.energy), '持久资源');
  const { settings } = state;
  requireSave(record(settings) && typeof settings.muted === 'boolean' && typeof settings.reduced === 'boolean'
    && Object.hasOwn(QUALITY, settings.quality), '偏好设置');
  requireSave(record(state.buildings) && Object.keys(state.buildings).length === Object.keys(BUILDINGS).length && Object.keys(BUILDINGS).every(key => {
    const building = state.buildings[key];
    return record(building) && Number.isInteger(building.level) && building.level >= 0
      && building.level <= (key === 'hq' ? 2 : 1) && natural(building.endAt)
      && natural(building.updatedAt) && natural(building.storedAlloy) && building.storedAlloy <= RULES.capacity
      && (!building.endAt || (building.endAt > building.updatedAt
        && building.endAt - building.updatedAt === BUILDINGS[key].seconds * 1000
        && building.level < (key === 'hq' ? 2 : 1)));
  }), '建筑施工数据');
  requireSave(Array.isArray(state.army) && state.army.length >= INITIAL.length
    && state.army.length <= (state.buildings.hq.level >= 2 ? 16 : 12)
    && state.army.every((unit, index) => record(unit) && unit.id === `u${index + 1}`
      && (index >= INITIAL.length || unit.type === INITIAL[index]) && TYPES.includes(unit.type)
      && ['AVAILABLE', 'DEPLOYED', 'RESERVED'].includes(unit.status)
      && ((unit.status === 'DEPLOYED' && isId(unit.lockedBattleId))
        || (unit.status !== 'DEPLOYED' && unit.lockedBattleId === null)))
    && new Set(state.army.map(unit => unit.id)).size === state.army.length, '军团单位');
  requireSave(record(state.nodes) && Object.keys(state.nodes).length === ORDER.length && ORDER.every(id => {
    const node = state.nodes[id];
    if (!record(node) || typeof node.cleared !== 'boolean' || !validCount(node.bestStars, 3)) return false;
    const claimed = NODES[id].cap > 0 && node.cleared;
    const owner = node.cleared ? 'blue' : id === 'NORTH' ? 'gray' : 'red';
    return node.owner === owner && node.firstRewardClaimed === claimed && (node.bestStars > 0) === claimed;
  }), '区域归属与首奖');
  const { HOME, DEPOT, BRIDGE, RAILYARD, PORT, NORTH } = state.nodes;
  const { hq, training, workshop } = state.buildings;
  requireSave(HOME.cleared && !NORTH.cleared && hq.level >= 1
    && (!BRIDGE.cleared || (DEPOT.cleared && training.level))
    && (!RAILYARD.cleared || BRIDGE.cleared) && (!PORT.cleared || (RAILYARD.cleared && hq.level === 2))
    && (DEPOT.cleared || !(workshop.level || workshop.endAt || training.level || training.endAt))
    && (RAILYARD.cleared || (hq.level === 1 && !hq.endAt))
    && (state.army.length === INITIAL.length || (training.level && workshop.level)), '区域解锁进度');
  requireSave(record(state.flags) && Object.values(state.flags).every(value => typeof value === 'boolean'), '战役标记');
  requireSave(Array.isArray(state.logs), '本地日志');
  requireSave(Array.isArray(state.settledBattleIds) && state.settledBattleIds.every(isId)
    && new Set(state.settledBattleIds).size === state.settledBattleIds.length, '已结算战斗');
  const report = state.lastReport;
  if (state.settledBattleIds.length === 0) {
    requireSave(report === null && !DEPOT.cleared, '初始战报');
  } else {
    const node = NODES[report?.nodeId];
    requireSave(record(report) && node?.cap > 0 && report.battleId === state.settledBattleIds.at(-1)
      && report.mode === (node.mission === 'A01' ? 'auto' : 'manual')
      && typeof report.win === 'boolean' && typeof report.firstClear === 'boolean'
      && (!report.win || state.nodes[node.id].cleared) && (!report.firstClear || report.win)
      && validCount(report.originalCount, node.cap) && report.originalCount > 0
      && validCount(report.originalSurvivors, report.originalCount) && validCount(report.stars, 3)
      && report.reward?.alloy === (report.firstClear ? node.reward.alloy : 0)
      && report.reward?.energy === (report.firstClear ? node.reward.energy : 0), '最近战报');
  }
  const q = state.training;
  requireSave(q === null || (record(q) && TYPES.includes(q.type) && isId(q.unitId) && natural(q.endAt)), '训练队列');
  // 兼容早期单队存档；新队列只引用尚未入列的连续占位，已完训的实体可以出征。
  const ids = q ? (q.unitIds ?? [q.unitId]) : [];
  const reserved = state.army.filter(unit => unit.status === 'RESERVED');
  requireSave(Array.isArray(ids) && reserved.length === ids.length
    && (!q || (ids[0] === q.unitId && validCount(q.count ?? 1, inventoryCap(state))
      && (q.count ?? 1) >= ids.length && reserved.every((unit, i) => unit.id === ids[i] && unit.type === q.type))), '训练预留');
  requireSave(state.active === null || (record(state.active) && isId(state.active.battleId)
    && NODES[state.active.nodeId]?.cap > 0 && Array.isArray(state.active.types) && Array.isArray(state.active.unitIds)
    && state.active.types.length === state.active.unitIds.length && state.active.types.length > 0
    && state.active.types.every(type => TYPES.includes(type))
    && new Set(state.active.unitIds).size === state.active.unitIds.length
    && state.active.unitIds.every(id => state.army.some(unit => unit.id === id && unit.type === state.active.types[state.active.unitIds.indexOf(id)] && unit.status === 'DEPLOYED' && unit.lockedBattleId === state.active.battleId))
    && ['manual', 'auto'].includes(state.active.mode) && Number.isSafeInteger(state.active.seed)
    && natural(state.active.startedAt) && isId(state.active.configVersion)
    && !state.settledBattleIds.includes(state.active.battleId)
    && state.active.mode === (NODES[state.active.nodeId].mission === 'A01' ? 'auto' : 'manual')
    && Math.round(power(state.active.types)) === state.active.power
    && state.active.unitIds.length <= Math.min(groupCap(state), NODES[state.active.nodeId].cap)), '出征快照');
  requireSave(state.army.every(unit => unit.status !== 'DEPLOYED' || (state.active && unit.lockedBattleId === state.active.battleId))
    && state.army.filter(unit => unit.status === 'DEPLOYED').length === (state.active?.unitIds.length ?? 0), '部队锁定');
}

export function restore(serializedJSON, now = Date.now()) {
  if (!validNow(now)) throw new Error('恢复时间戳必须为非负毫秒整数');
  const state = JSON.parse(serializedJSON);
  validateSave(state);
  // 不重放战斗。训练、建筑和工坊则按各自的持久时间戳继续。
  if (state.active) {
    for (const unit of state.army) {
      if (unit.status !== 'DEPLOYED') continue;
      unit.status = 'AVAILABLE';
      unit.lockedBattleId = null;
    }
    state.active = null;
  }
  tick(state, now);
  return state;
}
