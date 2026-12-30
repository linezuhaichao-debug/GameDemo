import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/config.js';
import {
  aliveUnits, baseTarget, callReinforcements, createGame, simulationSnapshot,
  findPath, getCommandTarget, inRoad, isBlocked, issueOrder,
  makeSeededRng, reinforcementInfo, startGame, updateGame, repairSquad, canAttackBase
} from '../src/simulation.js';

const FIXTURE = {
  id: 77, title: '测试', width: 12, depth: 16, mapStyle: 'town',
  start: { x: 0, z: 6 }, base: { x: 0, z: -6 }, startingSupply: 80,
  baseHp: 230, blocks: [[-2.1, 0, 1.4, 4.5], [0, -6, 4.7, 3.55]],
  roads: [[0, 2, 4, 7], [2, 0, 8, 2]],
  capture: [{ x: 2.7, z: 2, radius: 1.2, value: 25, captureTime: 1.2 }],
  players: [['guardian', -1.05, 6], ['scout', 0.7, 6.35], ['rifle', -1.5, 7.1], ['rifle', 0.5, 7.35]],
  enemies: [['rifle', -0.2, 2], ['scout', 2.9, -1.4], ['guardian', 2.1, -3.4]]
};

function sim(game, seconds, { collect = false } = {}) {
  const shots = collect ? [] : null;
  const units = Math.ceil(seconds * 30);
  for (let i = 0; i < units && !game.gameOver; i++) {
    updateGame(game, 1 / 30);
    if (shots && game.events.length) {
      shots.push(...game.events);
      game.events.length = 0;
    }
  }
  return shots;
}

function command(game, x, z, target = null) {
  const result = issueOrder(game, x, z, target);
  assert.equal(result.ok, true, `下达命令失败：${result.reason ?? 'unknown'}`);
  return result;
}

function groupCenter(units) {
  const p = units.reduce((a, u) => ({ x: a.x + u.x, z: a.z + u.z }), { x: 0, z: 0 });
  return { x: p.x / units.length, z: p.z / units.length };
}

test('30Hz fixed-step simulation initializes reproducible squads and red guards', () => {
  const a = createGame(FIXTURE), b = createGame(FIXTURE);
  assert.deepEqual(a.units.map(({ id, type, team, phase, cooldown }) => ({ id, type, team, phase, cooldown })),
    b.units.map(({ id, type, team, phase, cooldown }) => ({ id, type, team, phase, cooldown })));
  assert.equal(a.units.length, FIXTURE.players.length + FIXTURE.enemies.length);
  assert.ok(aliveUnits(a, 'red').every(unit => unit.state === 'guard' && unit.guard));
  const elapsed = a.elapsed;
  updateGame(a, 1 / 30);
  assert.equal(a.elapsed, elapsed, '开局前不能推进游戏');
  startGame(a);
  updateGame(a, 1 / 30);
  assert.ok(a.elapsed > elapsed);
});

test('A* walks around AABB walls, stays in bounds, and flags road cells', () => {
  assert.equal(isBlocked(-2.1, 0, FIXTURE), true);
  assert.equal(isBlocked(-2.1, 4.3, FIXTURE), false);
  assert.equal(isBlocked(8, 0, FIXTURE), true, '可玩区外为阻挡');
  assert.equal(inRoad(0, 0, FIXTURE.roads), true);
  assert.equal(inRoad(5.5, 5, FIXTURE.roads), false);
  const path = findPath(-4.5, 0, 3.5, 0, FIXTURE, null, 0.3);
  assert.ok(path?.length, '路径应能从墙左侧绕至右侧');
  assert.ok(path.every(point => !isBlocked(point.x, point.z, FIXTURE)));
  assert.ok(path.some(point => point.z > 2 || point.z < -2), '路线应绕开长墙');
  assert.equal(findPath(0, 2, 0, 2, FIXTURE)?.length, 0, '已到停止半径时返回空路径');
});

test('move order supports false auto-target override, broadcasts, and last click wins', () => {
  const game = startGame(createGame(FIXTURE));
  assert.equal(getCommandTarget(game, -0.2, 2)?.team, 'red');
  const first = command(game, 4.4, 5.2);
  assert.equal(first.mode, 'move');
  assert.ok(game.command.route.length >= 2);
  assert.equal(aliveUnits(game, 'blue').filter(u => u.state === 'move').length, aliveUnits(game, 'blue').length);
  sim(game, 1);
  const oldPoint = game.command.point;
  command(game, -4, 4, false);
  assert.deepEqual(game.command.point, { x: -4, z: 4 });
  assert.notDeepEqual(game.command.point, oldPoint);
  assert.equal(game.command.mode, 'move');
});

test('clicking an enemy makes the whole squad focus fire and wastes no stationary ticks', () => {
  const game = startGame(createGame(FIXTURE));
  const target = aliveUnits(game, 'red')[0];
  const result = command(game, target.x, target.z);
  assert.equal(result.mode, 'attack');
  assert.equal(game.command.target, target.id);
  assert.equal(aliveUnits(game, 'blue').filter(unit => unit.orderTargetId === target.id).length, aliveUnits(game, 'blue').length);
  const initialHp = target.hp;
  const events = sim(game, 4, { collect: true });
  assert.ok(target.hp < initialHp || target.state === 'dead');
  assert.ok(events.some(event => event.kind === 'shot'));
  assert.ok(aliveUnits(game, 'blue').some(unit => Number.isFinite(unit.aim) && unit.recoil >= 0 && unit.recoil <= 1));
});

test('guard AI reacts in range but returns home instead of chasing far past its leash', () => {
  const game = startGame(createGame(FIXTURE));
  const guard = aliveUnits(game, 'red').find(unit => unit.type === 'guardian');
  const home = { ...guard.guard };
  const farBlue = aliveUnits(game, 'blue')[0];
  farBlue.x = home.x; farBlue.z = home.z + 3.2;
  sim(game, 2);
  assert.ok(guard.target === farBlue.id || guard.state === 'engage', '守军应主动交战');
  farBlue.x = home.x; farBlue.z = home.z + 24;
  sim(game, 3);
  assert.ok(Math.hypot(guard.x - home.x, guard.z - home.z) < 2, '守军应留守据点范围');
});

test('capture is blocked while contested, pays once, and reports a semantic event', () => {
  const game = startGame(createGame({ ...FIXTURE, players: [['guardian', 2.1, 2]], enemies: [['guardian', 3.2, 2]] }));
  const point = game.captures[0];
  const blue = aliveUnits(game, 'blue')[0], red = aliveUnits(game, 'red')[0];
  blue.cooldown = red.cooldown = 8;
  const supply = game.supply;
  sim(game, 1.5);
  assert.equal(point.progress, 0);
  assert.equal(point.contested, true);
  red.x = -5; red.z = 6; red.guard = { x: -5, z: 6 };
  const events = sim(game, 1.3, { collect: true });
  assert.equal(point.captured, true);
  assert.equal(game.supply, supply + point.value);
  assert.equal(events.filter(event => event.kind === 'capture').length, 1);
  sim(game, 1, { collect: true });
  assert.equal(game.supply, supply + point.value, '据点奖励只结算一次');
});

test('reinforcement offers rotate mixed squads and remain affordable after first clear', () => {
  const game = startGame(createGame(FIXTURE));
  const offer = reinforcementInfo(game);
  assert.ok(offer.types.includes('rifle'));
  assert.ok(offer.types.some(type => type === 'scout' || type === 'guardian'));
  assert.ok(offer.cost > 0);
  const insufficient = { ...game, supply: offer.cost - 1 };
  assert.equal(callReinforcements(insufficient).reason, 'supply');
  game.supply = offer.cost;
  const before = aliveUnits(game, 'blue').length;
  const result = callReinforcements(game);
  assert.equal(result.ok, true);
  assert.equal(result.added, offer.types.length);
  assert.equal(aliveUnits(game, 'blue').length, before + offer.types.length);
  assert.deepEqual(game.events.at(-1), { kind: 'reinforcement', units: result.units });
  const second = reinforcementInfo(game);
  assert.notDeepEqual(offer.types, second.types);
  assert.ok(game.events.at(-1).units.every(unit => unit.team === 'blue' && !isBlocked(unit.x, unit.z, FIXTURE)));
});

test('death grants exactly one supply reward, releases target, and fails immediately at zero squad', () => {
  const game = startGame(createGame(FIXTURE));
  const target = aliveUnits(game, 'red')[0];
  command(game, target.x, target.z);
  target.hp = 1;
  game.units[0].cooldown = 0;
  const before = game.supply;
  sim(game, 0.2);
  assert.equal(target.state, 'dead');
  const death = game.events.find(event => event.kind === 'death' && event.unit.id === target.id);
  assert.ok(death?.reward > 0);
  assert.equal(game.supply, before + death.reward);
  target.hp = 0;
  sim(game, 0.2);
  assert.equal(game.events.filter(event => event.kind === 'death' && event.unit.id === target.id).length, 1);

  const second = startGame(createGame(FIXTURE));
  for (const unit of aliveUnits(second, 'blue')) { unit.hp = 1; unit.x = -1; unit.z = 6; }
  const killers = aliveUnits(second, 'red');
  for (const enemy of killers) { enemy.x = -1; enemy.z = 6.2; enemy.cooldown = 0; }
  sim(second, 3);
  assert.equal(second.outcome, 'defeat');
});

test('direct attack order destroys HQ and reports base target and collapse without needing escort kills', () => {
  const level = {
    ...FIXTURE, players: [['guardian', 0, -3]], enemies: [['guardian', 5, 6]],
    blocks: [[0, -6, 4.7, 3.55]], capture: []
  };
  const game = startGame(createGame(level));
  game.baseHp = 72; game.baseMaxHp = 72;
  command(game, level.base.x, level.base.z);
  assert.equal(game.command.target, 'enemy-base');
  assert.equal(baseTarget(game).id, 'enemy-base');
  sim(game, 4);
  assert.equal(game.outcome, 'victory');
  assert.equal(game.gameOver, true);
  assert.ok(game.events.some(event => event.kind === 'collapse' && event.x === level.base.x && event.z === level.base.z));
});

test('taking 0.2 seconds as six frames matches six one-frame 30 Hz updates', () => {
  const a = startGame(createGame(FIXTURE, makeSeededRng(91)));
  const b = startGame(createGame(FIXTURE, makeSeededRng(91)));
  command(a, 4, 5, false); command(b, 4, 5, false);
  updateGame(a, 0.2);
  for (let i = 0; i < 6; i++) updateGame(b, 1 / 30);
  for (const unit of aliveUnits(a, 'blue')) {
    const peer = b.units.find(item => item.id === unit.id);
    assert.ok(Math.abs(unit.x - peer.x) < 0.025);
    assert.ok(Math.abs(unit.z - peer.z) < 0.025);
  }
});

test('all maps can issue a traversable lane command and reveal walkable sectors', () => {
  for (const level of LEVELS) {
    const game = startGame(createGame(level));
    assert.ok(level.width >= 20 && level.depth >= 40);
    assert.ok(aliveUnits(game, 'blue').length >= 8 && aliveUnits(game, 'red').length >= 6);
    const center = groupCenter(aliveUnits(game, 'blue'));
    const road = level.roads.find(rect => {
      const a = { x: center.x, z: center.z };
      const b = { x: rect[0], z: rect[1] };
      return findPath(a.x, a.z, b.x, b.z, level, null, 0.45)?.length >= 0;
    });
    assert.ok(road, `${level.title} 至少应有可到达的道路格`);
    const result = issueOrder(game, road[0], road[1], false);
    assert.equal(result.ok, true, `${level.title} 道路指令应可达`);
    assert.equal(game.command.route[0].x, center.x);
    sim(game, 0.75);
    assert.ok(aliveUnits(game, 'blue').every(unit => !isBlocked(unit.x, unit.z, level)), `${level.title} 不应卡在障碍盒内`);
  }
});

test('fifty rapid replacement commands, forced ground targeting, pause, and an invalid destination', () => {
  const game = startGame(createGame(LEVELS[1]));
  for (let i = 0; i < 50; i++) {
    const target = game.units[8 + (i % 3)];
    command(game, target.x, target.z, target);
    command(game, target.x, target.z, false);
    assert.equal(game.command.mode, 'move');
    assert.ok(aliveUnits(game, 'blue').every(u => !u.target && !u.orderTargetId));
  }
  command(game, 5, -8, false);
  const last = structuredClone(game.command);
  assert.equal(issueOrder(game, 0, 0, false).reason, 'blocked'); // 深水
  assert.equal(issueOrder(game, Infinity, 7).ok, false);
  assert.equal(issueOrder(game, 0, 7, game.units[0]).ok, false); // 不能集火友军
  assert.deepEqual(game.command, last);
  game.paused = true;
  const frozen = simulationSnapshot(game);
  sim(game, 2);
  assert.equal(callReinforcements(game).reason, 'unavailable');
  assert.equal(issueOrder(game, 0, 6).reason, 'unavailable');
  assert.deepEqual(simulationSnapshot(game), frozen);
  game.paused = false; sim(game, .5);
  assert.ok(game.elapsed > 0 && game.units.some(u => u.moving));
});

test('bridge choice carries the entire squad over the intended bridge, never over water', () => {
  for (const sign of [-1, 1]) {
    const level = { ...LEVELS[1], enemies: [] };
    const game = startGame(createGame(level)), crossed = new Set();
    command(game, sign * 5, -8, false);
    for (let i = 0; i < 600 && game.command.mode !== 'idle'; i++) {
      updateGame(game, 1 / 30);
      for (const u of game.units) {
        assert.equal(isBlocked(u.x, u.z, level), false);
        if (Math.abs(u.z) < 3.55) {
          assert.ok(Math.abs(u.x - sign * 5) <= 1.83);
          crossed.add(u.id);
        }
      }
    }
    assert.equal(crossed.size, game.units.length);
    assert.equal(game.command.mode, 'idle');
    assert.ok(game.units.every(u => u.z < -5));
  }
});

test('an encounter suspends marching, then the original destination is reached', () => {
  const level = { ...LEVELS[0], enemies: [['scout', 0, 2.1]], capture: [] };
  const game = startGame(createGame(level));
  command(game, 1, -4, false);
  let engaged = false, resumed = false;
  for (let i = 0; i < 600; i++) {
    updateGame(game, 1 / 30);
    if (game.units.some(u => u.team === 'blue' && u.state === 'engage')) engaged = true;
    if (engaged && game.kills === 1 && game.units.some(u => u.moving)) resumed = true;
  }
  assert.ok(engaged && resumed);
  assert.equal(game.command.mode, 'idle');
  assert.ok(aliveUnits(game, 'blue').every(u => u.z < -1));
});

test('without reinforcements, a frontal charge can lose naturally; no free revival', () => {
  for (const level of LEVELS.slice(1, 3)) {
    const game = startGame(createGame(level));
    command(game, level.base.x, level.base.z, 'enemy-base');
    sim(game, 130);
    assert.equal(game.outcome, 'defeat');
    assert.equal(aliveUnits(game, 'blue').length, 0);
    assert.equal(game.events.filter(e => e.kind === 'death' && e.unit.team === 'blue').length, level.players.length);
    const before = simulationSnapshot(game);
    assert.equal(callReinforcements(game).ok, false);
    assert.equal(issueOrder(game, 0, 1).ok, false);
    sim(game, 1); assert.deepEqual(simulationSnapshot(game), before);
    console.log(`[defeat] ${level.title}: ${game.elapsed.toFixed(1)} s`);
  }
});

// 这条路线只用玩家可执行的命令：集火首辆车，依次占点，再点总部。全程不改 HP 或补给。
function replay(level) {
  const game = startGame(createGame(level));
  const first = aliveUnits(game, 'red')[0];
  command(game, first.x, first.z, first);
  let step = -1, firstShot = 0, firstOffer = 0;
  const events = [], times = [];
  for (let i = 0; i < 3750 && !game.gameOver; i++) {
    updateGame(game, 1 / 30);
    for (const ev of game.events) {
      if (ev.kind === 'shot' && !firstShot) firstShot = game.elapsed;
      events.push([game.ticks, ev.kind, ev.unit?.id, ev.target?.id, ev.reward]);
    }
    game.events.length = 0;
    if (game.gameOver) break;
    if (game.supply >= reinforcementInfo(game).cost) {
      if (!firstOffer) firstOffer = game.elapsed;
      assert.ok(callReinforcements(game).ok, '每次增援均需成功找到合法降落点');
    }
    const finished = step < 0 ? first.state === 'dead' && i > 150 : game.captures[step]?.captured;
    if (finished) {
      const p = game.captures[++step] ?? level.base;
      command(game, p.x, p.z, p === level.base ? 'enemy-base' : false);
      times.push(game.elapsed.toFixed(1));
    }
    if (i % 5 === 0) for (const u of game.units) assert.ok(!isBlocked(u.x, u.z, level));
  }
  assert.equal(game.outcome, 'victory');
  assert.ok(game.captures.every(c => c.captured));
  assert.equal(events.filter(e => e[1] === 'collapse').length, 1);
  assert.equal(events.filter(e => e[1] === 'capture').length, level.capture.length);
  assert.ok(firstShot < 10 && firstOffer <= 30);
  assert.ok(game.elapsed >= 30 && game.elapsed <= 125);
  return { final: simulationSnapshot(game), events, firstShot, firstOffer, times, seconds: game.elapsed };
}

test('replaying the original assault missions gives identical damage, rewards and victory', () => {
  for (const level of LEVELS.slice(0, 3)) {
    const a = replay(level), b = replay(level);
    assert.deepEqual(a, b);
    console.log(`[objectives] ${level.title}: shot ${a.firstShot.toFixed(1)} s, first offer ${a.firstOffer.toFixed(1)} s, orders ${a.times.join(' / ')} s, victory ${a.seconds.toFixed(1)} s, reinforcements ${a.final.reinforcements}, survivors ${a.final.blue}`);
  }
});

test('all three assault missions support a direct-attack order with reinforcements', () => {
  for (const level of LEVELS.slice(0, 3)) {
    const game = startGame(createGame(level));
    const result = issueOrder(game, level.base.x, level.base.z, 'enemy-base');
    assert.equal(result.ok, true, `${level.title} HQ click should be reachable`);
    let firstAffordableAt = 0;
    for (let i = 0; i < 4500 && !game.gameOver; i++) {
      updateGame(game, 1 / 30);
      if (!firstAffordableAt && game.supply >= reinforcementInfo(game).cost) firstAffordableAt = game.elapsed;
      if (game.supply >= reinforcementInfo(game).cost) callReinforcements(game);
    }
    assert.ok(firstAffordableAt > 0 && firstAffordableAt <= 30, `${level.title} 首次增援时点 ${firstAffordableAt.toFixed(1)} 秒`);
    assert.equal(game.outcome, 'victory', `${level.title} 敌剩 ${aliveUnits(game, 'red').length}、友 ${aliveUnits(game, 'blue').length}`);
    assert.ok(game.elapsed < 125, `${level.title} 过关用时 ${game.elapsed.toFixed(1)} 秒`);
    assert.ok(game.reinforcements > 0, `${level.title} 至少应完成一波增援`);
    console.log(`[cadence] ${level.title}: clear ${game.elapsed.toFixed(1)} s, first reinforcement ${firstAffordableAt.toFixed(1)} s, waves ${game.reinforcements}, captures ${game.captures.filter(c => c.captured).length}`);
  }
});

test('repair never revives casualties, overspends, or advances cooldown during pause', () => {
  const g = startGame(createGame({ ...FIXTURE, enemies: [] }));
  assert.equal(repairSquad(g).reason, 'full');
  const [tank, scout, rifle] = g.units;
  tank.hp = 1; scout.hp--; rifle.hp = 0;
  assert.ok(repairSquad(g).ok);
  assert.equal(tank.hp, 1 + Math.ceil(tank.maxHp * .35));
  assert.equal(scout.hp, scout.maxHp);
  assert.equal(rifle.hp, 0);
  g.paused = true; sim(g, 16); g.paused = false;
  assert.equal(repairSquad(g).reason, 'cooldown');
  assert.equal(g.supply, 50);
  sim(g, 15); assert.ok(repairSquad(g).ok);
  sim(g, 15); assert.equal(repairSquad(g).reason, 'supply');
  assert.equal(g.supply, 20);
});

test('a shielded HQ takes no automatic damage and cannot be targeted', () => {
  for (const mission of ['siege', 'capture', 'defend']) {
    const g = startGame(createGame({ ...FIXTURE, enemies: [], mission, players: [['guardian', 0, -3]] }));
    assert.equal(issueOrder(g, 0, -6).reason, 'locked');
    command(g, .3, -3, false); sim(g, 5);
    assert.equal(g.baseHp, g.baseMaxHp);
    assert.equal(g.gameOver, false);
  }
});

test('enemy occupation loses the flag after five uninterrupted seconds even with survivors', () => {
  const g = startGame(createGame({ ...FIXTURE, mission: 'defend', players: [['rifle', 0, 7]],
    enemies: [['rifle', 0, -3]], capture: [{ x: 0, z: -3, radius: 2, value: 10 }],
    waves: [{ delay: 20, enemies: [['scout', 2, -3]] }] }));
  g.captures[0].captured = true;
  sim(g, 4); assert.ok(!g.gameOver);
  g.paused = true; sim(g, 6); g.paused = false;
  assert.ok(!g.gameOver);
  sim(g, 1); assert.equal(g.outcome, 'defeat'); assert.ok(g.flagLost);
  assert.equal(aliveUnits(g, 'blue').length, 1);
});

// Only player commands: follow the yellow flags, reinforce, then focus the unlocked HQ.
function playMission(level) {
  const g = startGame(createGame(level));
  let target = null;
  assert.equal(issueOrder(g, level.base.x, level.base.z, 'enemy-base').reason, 'locked');
  for (let i = 0; i < 1800 && !g.gameOver; i++) {
    const goal = g.captures.find(c => !c.captured) ?? (canAttackBase(g) ? level.base : null);
    if (goal && goal !== target) {
      command(g, goal.x, goal.z, goal === level.base ? 'enemy-base' : false);
      target = goal;
    }
    if (g.supply >= reinforcementInfo(g).cost) callReinforcements(g);
    updateGame(g, .1);
    if (!canAttackBase(g)) assert.equal(g.baseHp, g.baseMaxHp);
    if (i % 10 === 0) assert.ok(g.units.every(u => !isBlocked(u.x, u.z, level)), level.title);
  }
  const waves = g.events.filter(e => e.kind === 'wave');
  console.log(`[mission] ${level.title}: ${g.outcome} ${g.elapsed.toFixed(1)}s, blue ${aliveUnits(g,'blue').length}, red ${aliveUnits(g,'red').length}, waves ${waves.length}, flags ${g.captures.filter(c=>c.captured).length}`);
  assert.equal(g.outcome, 'victory', level.title);
  assert.ok(g.captures.every(c => c.captured));
  assert.equal(g.baseDestroyed, level.mission === 'siege');
  assert.equal(waves.length, level.waves?.length ?? 0);
  assert.ok(g.units.every(u => !u.raider || !u.hp));
  return simulationSnapshot(g);
}
for (const level of LEVELS.slice(3)) test(`replay ${level.title}`, () => {
  assert.deepEqual(playMission(level), playMission(level));
});

test('per-level setup finishes within mobile simulation budget', () => {
  for (const level of LEVELS) {
    const start = performance.now();
    const game = startGame(createGame(level));
    for (let i = 0; i < 60 && !game.gameOver; i++) updateGame(game, 1 / 30);
    const cost = performance.now() - start;
    assert.ok(cost < 250, `${level.title} 2 秒更新耗时 ${cost.toFixed(1)} ms`);
    assert.ok(game.units.every(unit => Number.isFinite(unit.x) && Number.isFinite(unit.z)));
  }
});
