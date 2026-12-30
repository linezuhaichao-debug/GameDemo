import test from 'node:test';
import assert from 'node:assert/strict';
import * as battle from '../src/simulation.js';
import { LEVELS } from '../src/config.js';
import { build, dispatch, fresh, settle, tick, train } from '../src/campaign.js';

// 从出征快照、关卡和公开发令接口进入模拟；不改局内数值或直接触发胜负。
const squad = ['guardian', 'scout', 'scout', 'rifle', 'rifle', 'rifle'];
const trained = [...squad, 'rifle', 'scout'];
const full = [...trained, 'guardian', 'rifle'];
function request(nodeId, types, seed = 41) {
  return { battleId: 'sortie-7', nodeId, types, seed, mode: 'manual',
    unitIds: types.map((_, i) => `trained-${i + 1}`) };
}
function site(kind, x, z, id = kind) {
  return { id, kind, x, z, name: id, radius: 2, value: kind === 'beacon' ? 0 : 40 };
}
function arena(changes = {}) {
  return {
    id: 1, nodeId: 'BRIDGE', width: 30, depth: 40, base: { x: 0, z: -16 }, baseHp: 0,
    players: Array.from({ length: 10 }, (_, i) => ['rifle', (i % 5) * 2, 8 + Math.floor(i / 5) * 2]),
    enemies: [], blocks: [], opaque: [], capture: [site('supply', -8, 8), site('main', 0, -12)],
    ...changes
  };
}
function play(level, types = ['rifle'], seed) {
  return battle.startGame(battle.createGame(level, request(level.nodeId, types, seed)));
}

test('M02 只派出快照部队，敌军 HP 与伤害按关卡系数缩放', () => {
  const game = play(LEVELS[1], ['scout', 'guardian']);
  const scout = battle.aliveUnits(game, 'red').find(u => u.type === 'scout');
  const guardian = battle.aliveUnits(game, 'red').find(u => u.type === 'guardian');
  assert.deepEqual(battle.aliveUnits(game, 'blue').map(u => [u.id, u.type, u.hp]), [
    ['trained-1', 'scout', 150], ['trained-2', 'guardian', 300]
  ]);
  assert.equal(scout.hp, 135);
  assert.equal(guardian.damage, 50);
  assert.equal(game.supply, 0);
});

test('超出该关阵容上限时在模拟开始前拒绝快照', () => {
  assert.throws(() => battle.createGame(LEVELS[1], request('BRIDGE', [...squad, 'rifle', 'rifle', 'rifle'])), /上限/);
});

test('M01 只能派固定阵容，不能替换为同人数的其他编队', () => {
  assert.throws(() => play(LEVELS[0], Array(6).fill('guardian')), /固定阵容/);
});

test('同一出征 seed 和命令在 30、60 Hz 输入下有相同任务结果和交战轨迹', () => {
  const first = playMission(LEVELS[2], full, 9127);
  assert.deepEqual(playMission(LEVELS[2], full, 9127, 1 / 60), first);
});

test('撤退时未阵亡的临时增援不计入永久生还数', () => {
  const game = play(arena({ capture: [site('supply', 0, 8), site('main', 0, -10)] }), squad);
  battle.updateGame(game, 2);
  assert.equal(battle.callReinforcements(game).added, 2);
  assert.equal(battle.battleResult(game), null);
  const result = battle.retreat(game);
  assert.equal(result.originalSurvivors, 6);
  assert.equal(result.temporaryUnitCount, 2);
  assert.equal(game.supply, 0);
});

function move(game, pos) {
  const command = battle.issueOrder(game, pos.x, pos.z, false);
  assert.equal(command.ok, true, `${pos.id ?? '地面'}: ${command.reason}`);
}

test('M01 信标不可提前占领，先取补给再返回信标才能获胜', () => {
  const level = arena({ id: 0, nodeId: 'DEPOT', capture: [site('supply', 0, -6), site('beacon', 0, 8)] });
  const game = play(level, squad);
  const [supply, beacon] = game.captures;
  battle.updateGame(game, 3);
  assert.equal(beacon.captured, false);
  move(game, supply);
  battle.updateGame(game, 12);
  assert.equal(supply.captured, true);
  assert.equal(game.supply, 40);
  move(game, beacon);
  battle.updateGame(game, 12);
  assert.equal(beacon.captured, true);
  assert.equal(game.outcome, 'victory');
  assert.equal(battle.battleResult(game).win, true);
});

test('从新档依次整训和出征，三关实战结果均可交给战役结算', () => {
  let now = 1000;
  const state = fresh(now);
  function complete(task) {
    assert.equal(task.ok, true, task.reason);
    now = task.endAt;
    tick(state, now);
  }
  function manual(level, types, reward) {
    const sortie = dispatch(state, level.nodeId, types, now);
    assert.equal(sortie.ok, true, sortie.reason);
    const game = battle.startGame(battle.createGame(level, sortie.active));
    assert.deepEqual(battle.aliveUnits(game, 'blue').map(u => u.id), sortie.active.unitIds);
    const { result } = runMission(game);
    assert.ok(result.duration <= level.limit);
    now += Math.ceil(result.duration * 1000);
    const settlement = settle(state, result, now);
    assert.equal(settlement.ok, true, settlement.reason);
    assert.deepEqual(settlement.report.reward, reward);
    assert.equal(settlement.report.originalCount, types.length);
    assert.equal(settlement.report.temporaryUnitCount, 2);
  }
  manual(LEVELS[0], squad, { alloy: 100, energy: 60 });
  complete(build(state, 'workshop', now));
  complete(build(state, 'training', now));
  complete(train(state, 'rifle', now));
  complete(train(state, 'scout', now));
  manual(LEVELS[1], trained, { alloy: 110, energy: 55 });
  const rail = dispatch(state, 'RAILYARD', trained, now);
  assert.equal(rail.ok, true, rail.reason);
  now += 10000;
  assert.equal(settle(state, { battleId: rail.active.battleId }, now).report?.win, true);
  complete(build(state, 'hq', now));
  complete(train(state, 'guardian', now));
  complete(train(state, 'rifle', now));
  manual(LEVELS[2], full, { alloy: 160, energy: 80 });
});

test('M02 主控点是胜利目标，不需要先领可选补给', () => {
  const game = play(arena());
  const [supply, main] = game.captures;
  move(game, main);
  battle.updateGame(game, 15);
  assert.equal(supply.captured, false);
  assert.equal(main.captured, true);
  assert.equal(game.outcome, 'victory');
});

function port() {
  return arena({ id: 2, nodeId: 'PORT', baseHp: 120, base: { x: 0, z: 3 },
    blocks: [[0, 3, 4.7, 3.55]], capture: [site('relay', -6, 8, 'west'), site('relay', 6, 8, 'east')] });
}

test('M03 两座据点前不能射核心；都完成后核心才是胜利条件', () => {
  const game = play(port(), ['guardian']);
  const [west, east] = game.captures;
  const premature = battle.issueOrder(game, game.level.base.x, game.level.base.z, 'enemy-base');
  assert.equal(premature.ok, false);
  move(game, west);
  battle.updateGame(game, 8);
  assert.equal(game.baseHp, 120);
  assert.equal(battle.issueOrder(game, 0, 3, 'enemy-base').ok, false);
  move(game, east);
  battle.updateGame(game, 10);
  assert.equal(west.captured && east.captured, true);
  assert.equal(battle.issueOrder(game, game.level.base.x, game.level.base.z, 'enemy-base').ok, true);
  battle.updateGame(game, 15);
  assert.equal(game.baseDestroyed, true);
  assert.equal(game.outcome, 'victory');
  assert.equal(battle.battleResult(game).objectives.baseDestroyed, true);
});

test('撤退立即形成唯一失败结果且不将其伪装成胜利', () => {
  const game = play(LEVELS[0], squad);
  const result = battle.retreat(game);
  assert.equal(result.win, false);
  assert.equal(result.reason, '玩家主动撤退');
  battle.updateGame(game, 100);
  assert.deepEqual(battle.retreat(game), result);
});

test('战斗暂停时不能发令、增援或计时，仍能确认撤退并清空临时补给', () => {
  const game = play(arena({ capture: [site('supply', 0, 8), site('main', 0, -10)] }));
  battle.updateGame(game, 2);
  assert.equal(game.supply, 40);
  assert.equal(battle.battleResult(game), null);
  game.paused = true;
  assert.equal(battle.issueOrder(game, 0, -10, false).ok, false);
  assert.equal(battle.callReinforcements(game).ok, false);
  battle.updateGame(game, 150);
  assert.equal(game.elapsed, 2);
  const result = battle.retreat(game);
  assert.equal(result.win, false);
  assert.equal(result.duration, 2);
  assert.equal(game.supply, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
});

test('增援一次两名，只扣 40；补给不足时重按无效', () => {
  const game = play(arena({ capture: [site('supply', 0, 8), site('main', 0, -10)] }), squad);
  battle.updateGame(game, 2);
  const reinforcements = battle.callReinforcements(game);
  assert.equal(reinforcements.ok, true);
  assert.equal(reinforcements.added, 2);
  assert.equal(game.supply, 0);
  assert.equal(game.temporaryUnitCount, 2);
  assert.deepEqual(reinforcements.units.map(u => u.type), ['rifle', 'scout']);
  assert.equal(battle.callReinforcements(game).ok, false);
});

test('已出战 11 或 12 个单位时，补给充足也不能再加人或扣费', () => {
  for (const count of [9, 10]) {
    const game = play({ ...port(), capture: [site('relay', 0, 8, 'a'), site('relay', 8, 8, 'b')] }, full.slice(0, count));
    battle.updateGame(game, 2);
    assert.equal(game.supply, 80);
    assert.equal(battle.callReinforcements(game).added, 2);
    battle.updateGame(game, 1);
    assert.match(battle.callReinforcements(game).reason, /上限/);
    assert.equal(game.supply, 40);
    assert.equal(battle.aliveUnits(game, 'blue').length, count + 2);
  }
});

test('争夺时暂停占领，清除守军后驻守满 2 秒只领一次补给', () => {
  const game = play(arena({ enemies: [['rifle', 0, 6.4]], capture: [site('supply', 0, 8)] }), ['guardian']);
  const [target] = game.captures;
  battle.updateGame(game, 1);
  assert.equal(target.contested, true);
  assert.equal(target.progress, 0);
  assert.equal(game.supply, 0);
  battle.updateGame(game, 9);
  assert.equal(target.captured, true);
  assert.equal(game.supply, 40);
  assert.equal(game.events.filter(e => e.kind === 'capture').length, 1);
});

test('中途离开占领范围必须重新计时，到 2 秒整才算领到补给', () => {
  const game = play(arena({ capture: [site('supply', 0, 8)] }));
  const [cp] = game.captures;
  battle.updateGame(game, 1);
  assert.ok(cp.progress > 0);
  move(game, { x: 7, z: 8 });
  battle.updateGame(game, 3);
  assert.equal(cp.progress, 0);
  move(game, cp);
  for (let i = 0; i < 100 && !cp.progress; i++) battle.updateGame(game, 1 / 30);
  battle.updateGame(game, 58 / 30);
  assert.equal(game.supply, 0);
  battle.updateGame(game, 1 / 30);
  assert.equal(game.supply, 40);
  assert.equal(cp.progress, 1);
  assert.equal(game.events.filter(e => e.kind === 'capture').length, 1);
});

test('射程内存在实体遮挡时双方不开火；接到明确命令则绕开继续攻击', () => {
  const wall = [0, 6, 4, 1];
  const level = arena({ blocks: [wall], opaque: [wall], enemies: [['rifle', 0, 4]] });
  const game = play(level, ['guardian']);
  const [enemy] = battle.aliveUnits(game, 'red');
  battle.updateGame(game, 3);
  assert.equal(game.events.some(e => e.kind === 'shot'), false);
  assert.equal(battle.issueOrder(game, enemy.x, enemy.z, enemy).ok, true);
  battle.updateGame(game, 10);
  assert.equal(game.kills, 1);
  assert.equal(game.supply, 0);
});

test('临时集火目标消失后恢复前一个移动指令，重复点失效目标不打断行军', () => {
  const game = play(arena({ enemies: [['rifle', 5, 6]] }), ['guardian']);
  const main = game.captures[1];
  move(game, main);
  const [foe] = battle.aliveUnits(game, 'red');
  assert.equal(battle.issueOrder(game, foe.x, foe.z, foe).ok, true);
  battle.updateGame(game, 5);
  assert.equal(game.kills, 1);
  assert.equal(battle.issueOrder(game, foe.x, foe.z, foe).ok, false);
  battle.updateGame(game, 20);
  assert.equal(battle.battleResult(game)?.win, true);
});

test('两座据点累计 80 补给，快速双击只派一批，稍后可派第二批', () => {
  const game = play(port(), ['guardian']);
  for (const [site, seconds] of [[game.captures[1], 6], [game.captures[0], 10]]) {
    move(game, site);
    battle.updateGame(game, seconds);
  }
  assert.equal(game.supply, 80);
  assert.equal(battle.callReinforcements(game).ok, true);
  battle.updateGame(game, .1);
  assert.equal(battle.callReinforcements(game).ok, false);
  assert.equal(game.supply, 40);
  battle.updateGame(game, .6);
  assert.equal(battle.callReinforcements(game).ok, true);
  assert.equal(game.supply, 0);
  const result = battle.retreat(game);
  assert.equal(result.temporaryUnitCount, 4);
  assert.equal(result.originalSurvivors, 1);
});

test('前置点未完成时说明缺失目标，不覆盖已有有效指令', () => {
  const game = play(LEVELS[0], squad);
  const [supply, beacon] = game.captures;
  move(game, supply);
  const attempted = battle.issueOrder(game, beacon.x, beacon.z, false);
  assert.equal(attempted.ok, false);
  assert.match(attempted.reason, /补给/);
  assert.deepEqual(game.command.point, { x: supply.x, z: supply.z });
  const portGame = play(port());
  assert.match(battle.issueOrder(portGame, 0, 3, 'enemy-base').reason, /据点/);
});

test('目标被横贯地图的墙隔断时提示不可达，全队继续旧的有效命令', () => {
  const barrier = [0, 0, 30, 4];
  const game = play(arena({ blocks: [barrier], capture: [] }), squad);
  const rejected = battle.issueOrder(game, 0, -10, false);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'blocked');
  assert.equal(game.command.mode, 'idle');
  move(game, { x: -8, z: 10 });
  const intoWall = battle.issueOrder(game, 0, 0, false);
  assert.equal(intoWall.ok, false);
  assert.deepEqual(game.command.point, { x: -8, z: 10 });
  battle.updateGame(game, 10);
  assert.ok(battle.aliveUnits(game, 'blue').every(u => u.x < -4));
});

// 真实关卡只用界面可发出的命令，不修改任何局内数值。
function playMission(level, types, seed = 41, frame = 1 / 30, reverse = false) {
  return runMission(play(level, types, seed), frame, reverse);
}
function runMission(game, frame = 1 / 30, reverse = false) {
  const { level } = game;
  const timeline = [];
  function until(done, action) {
    for (let i = 0; i < 160 / frame && !done() && !game.gameOver; i++) battle.updateGame(game, frame);
    timeline.push([action, Number(game.elapsed.toFixed(2)), game.kills, battle.aliveUnits(game, 'blue').length]);
    assert.ok(done(), JSON.stringify({ timeline, outcome: game.outcome, reason: battle.battleResult(game)?.reason }));
  }
  if (level.id === 0) {
    const [target] = battle.aliveUnits(game, 'red');
    assert.equal(battle.issueOrder(game, target.x, target.z, target).ok, true);
    until(() => target.hp === 0, '集火首敌');
  }
  const objectives = reverse ? [...game.captures].reverse() : game.captures;
  for (const cp of objectives) {
    move(game, cp);
    until(() => cp.captured, cp.id);
    if (!game.gameOver && game.supply >= 40) {
      const atCap = game.originalCount + game.temporaryUnitCount >= 11;
      const call = battle.callReinforcements(game);
      if (atCap) assert.match(call.reason, /上限/);
      else assert.equal(call.added, 2, call.reason);
    }
  }
  if (level.hasBase) {
    const { x, z } = level.base;
    assert.equal(battle.issueOrder(game, x, z, 'enemy-base').ok, true);
    until(() => game.baseDestroyed, '核心');
  }
  const result = battle.battleResult(game);
  assert.equal(result?.win, true, JSON.stringify(timeline));
  return { timeline, result };
}

for (const [index, types] of [squad, trained, full].entries()) {
  const level = LEVELS[index];
  test(`实战 ${level.title}：推荐路线可通关`, t => {
    const { timeline, result } = playMission(level, types);
    assert.ok(result.duration <= level.limit);
    assert.equal(result.temporaryUnitCount, 2);
    t.diagnostic(`${level.title} ${JSON.stringify(timeline)} 永久存活 ${result.originalSurvivors}/${types.length}`);
  });
}

test('M03 先东后西仍能通关，不强加据点顺序', () => {
  const { result } = playMission(LEVELS[2], full, 733, 1 / 30, true);
  assert.equal(result.win, true);
  assert.equal(result.objectives.captures.filter(c => c.captured).length, 2);
});

test('M03 沿用桥镇的 8 人队伍，依次占两点各增援一次也可通关', t => {
  const { timeline, result } = playMission(LEVELS[2], trained);
  assert.equal(result.temporaryUnitCount, 4);
  t.diagnostic(`港区 8 人 ${JSON.stringify(timeline)} 永久存活 ${result.originalSurvivors}/8`);
});

test('相同任务路径在三个固定出征 seed 下均能通关', () => {
  for (const seed of [2, 733, 9127]) {
    for (const [index, types] of [squad, trained, full].entries()) {
      const result = playMission(LEVELS[index], types, seed).result;
      assert.equal(result.win, true, `seed=${seed} level=${index}`);
      assert.ok(result.duration <= LEVELS[index].limit);
    }
  }
});

test('M02 两座桥都允许从任务箭头发令通行', () => {
  for (const bridgeX of LEVELS[1].bridgeXs) {
    const game = play(LEVELS[1], trained, 733);
    assert.equal(battle.issueOrder(game, bridgeX, -10, false).ok, true);
    battle.updateGame(game, 28);
    const blue = battle.aliveUnits(game, 'blue');
    assert.ok(blue.some(unit => unit.z < -4.8), `x=${bridgeX} 未渡河`);
    assert.ok(blue.some(unit => unit.x * bridgeX > 0) || Math.abs(bridgeX) < 1);
  }
});

test('胜利目标与最后一名友军同一步失效时按胜利结算', () => {
  // 唯一友军位于两圈交界，敌重甲在步兵警戒范围外。等第一炮后，在下次齐射前一帧发令。
  const level = { ...port(), baseHp: 12, enemies: [['guardian', 4.5, 4.5]],
    capture: [site('relay', -1.9, 8, 'west'), site('relay', 1.9, 8, 'east')] };
  const game = play(level);
  for (let i = 0; i < 65 && !game.events.some(e => e.kind === 'shot'); i++) battle.updateGame(game, 1 / 30);
  battle.updateGame(game, 2.1 - 1 / 30);
  assert.equal(battle.issueOrder(game, 0, 3, 'enemy-base').ok, true);
  battle.updateGame(game, 1 / 30);
  const result = battle.battleResult(game);
  assert.equal(result?.originalSurvivors, 0);
  assert.equal(result?.objectives.baseDestroyed, true);
  assert.equal(result?.win, true);
});

test('作战计时硬上限触发失败，结算时长不会超过关卡 limit', () => {
  const level = arena({ enemies: [['guardian', 0, -8]], capture: [site('main', 0, -10)] });
  const game = play(level, ['rifle']);
  battle.updateGame(game, 131);
  assert.equal(game.gameOver, true);
  assert.equal(game.outcome, 'defeat');
  assert.equal(battle.battleResult(game).reason, '战斗超时');
  assert.equal(battle.battleResult(game).duration, 130);
});
