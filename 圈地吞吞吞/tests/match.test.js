import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/game.js';
import { N, PLAYABLE, STEP, XP, cell, cx, cz, speedAt } from '../src/town.js';

function advance(game, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.tick();
}

// 布置同帧碰撞：把角色放到格心，下一次 tick 仍执行真实移动与碰撞。
function place(p, x, z) {
  const i = cell(x, z);
  p.x = cx(i);
  p.z = cz(i);
}

// 用连续格路径布置较长的圈地场景，不直接写领地、线、经验或物品状态。
function walk(game, p, ...points) {
  let i = cell(p.x, p.z);
  for (const [x, z] of points) {
    const end = cell(x, z);
    while (i !== end) {
      const dx = end % N - i % N;
      i += dx ? Math.sign(dx) : Math.sign(end - i) * N;
      p.x = cx(i);
      p.z = cz(i);
      game.enter(p, i);
    }
  }
}

function checkLand(game) {
  const counts = [0, 0, 0, 0, 0];
  for (const owner of game.grid.owner) counts[owner]++;
  for (const p of game.players) {
    assert.equal(p.area, counts[p.id], `${p.name} 的面积与地图不符`);
    assert.equal(p.land.length, p.area);
    assert.equal(new Set(p.land).size, p.area);
    assert.ok(p.land.every(i => game.grid.owner[i] === p.id));
    assert.equal(game.percent(p), 100 * counts[p.id] / PLAYABLE);
  }
}

test('四人同级、同转向的实际位移一致，逐级小幅提速', () => {
  let previous = 0;
  for (let level = 1; level < XP.length; level++) {
    const game = new Match();
    for (const p of game.players) {
      // 只比较运动，排除出生位置和自主选路的差异。
      Object.assign(p, { level, x: 32, z: 32, want: Math.PI / 2 });
      for (let i = 0; i < 120; i++) game.predict(p);
      assert.equal(p.x, game.me.x);
      assert.equal(p.z, game.me.z);
      assert.ok(Math.abs(p.speed - speedAt(level)) < 1e-6);
    }
    const speed = game.me.speed;
    assert.ok(speed > previous);
    if (previous) assert.ok(speed < previous * 1.1);
    previous = speed;
  }
});

test('开局四人等面积，四档物品全部未吞、位置唯一且不落入出生区或障碍', () => {
  const game = new Match();
  assert.equal(game.players.length, 4);
  checkLand(game);
  for (const p of game.players) {
    assert.ok(p.area > 0);
    assert.equal(p.area, game.me.area);
    assert.equal(game.grid.owner[cell(p.x, p.z)], p.id);
    assert.deepEqual([p.alive, p.level, p.xp, p.score], [true, 1, 0, 0]);
  }
  assert.deepEqual(new Set(game.items.map(o => o.tier)), new Set([1, 2, 3, 4]));
  assert.equal(new Set(game.items.map(o => o.cell)).size, game.items.length);
  for (const o of game.items) {
    assert.equal(o.cell, cell(o.x, o.z));
    assert.equal(o.taken, 0);
    assert.equal(game.grid.owner[o.cell], 0);
    assert.equal(game.grid.obstacle[o.cell], 0);
    assert.ok(o.value > 0 && o.xp > 0);
  }
});

test('手动四次转向收圈并升级，松手后保持方向，不交回演示', () => {
  const game = new Match();
  const p = game.me;
  const start = p.area;
  for (const [seconds, x, z] of [[0.4, -1, 0], [1.7, 0, -1], [1.6, 1, 0], [1.55, 0, 1]]) {
    game.steer(x, z);
    advance(game, seconds);
  }
  assert.ok(p.trail.length > 0);
  assert.equal(p.area, start);
  assert.equal(p.count, 0);
  game.steer(-1, 0);
  advance(game, 1.45);
  assert.equal(p.loops, 1);
  assert.ok(p.area > start && p.count > 0 && p.level > 1);
  assert.equal(p.trail.length, 0);
  assert.ok(!game.lines.includes(p.id));
  checkLand(game);
  const x = p.x;
  game.steer(0, 0);
  advance(game, 2);
  assert.equal(game.manual, true);
  assert.ok(p.x < x - 5 && p.trail.length > 0);
});

test('手控折回穿过自己的旧线不会死亡，也不会在外面提前结算', () => {
  const game = new Match();
  const p = game.me;
  game.steer(-1, 0);
  advance(game, 2);
  const firstLeg = new Set(p.trail);
  game.steer(0, -1);
  advance(game, 1);
  game.steer(1, 0);
  advance(game, 0.6);
  game.steer(0, 1);
  let crossed = false;
  for (let i = 0; i < 90; i++) {
    game.tick();
    if (firstLeg.has(cell(p.x, p.z))) crossed = true;
  }
  assert.ok(crossed);
  assert.ok(p.alive && !game.done && p.trail.length > firstLeg.size);
  assert.equal(p.loops, 0);
});

test('演示约 5.38 秒收圈一次，三名 AI 自行扩地、吞物和升级', () => {
  const captures = [];
  const game = new Match((event, p, data) => {
    if (p.id === 1 && event === 'capture') captures.push([game.time, data.loot.length]);
  }, 51);
  const p = game.me;
  const start = p.area;
  advance(game, 5);
  assert.ok(p.trail.length > 0 && p.loops === 0 && p.count === 0);
  advance(game, 1);
  assert.equal(captures.length, 1);
  const [time, loot] = captures[0];
  assert.ok(Math.abs(time - 5.38) < 0.1);
  assert.ok(loot > 0 && p.count === loot && p.level > 1 && p.score > 0);
  assert.ok(p.area > start && p.trail.length === 0);
  advance(game, 18);
  assert.equal(p.loops, 1);
  assert.equal(game.manual, false);
  for (const bot of game.players.slice(1)) {
    assert.ok(bot.loops >= 2 && bot.area > start && bot.count > 0 && bot.level > 1, bot.name);
  }
  checkLand(game);
});

test('第一圈占下的高阶物品原地保留，后续升到对应等级时才吞且只计一次', () => {
  const game = new Match();
  const p = game.me;
  walk(game, p, [28.5, 44], [28.5, 35.5], [23, 35.5], [23, 44]);
  const first = game.items.filter(o => game.grid.owner[o.cell] === p.id);
  assert.deepEqual(new Set(first.map(o => o.tier)), new Set([1, 2, 3, 4]));
  function checkTier(level) {
    assert.equal(p.level, level);
    for (const o of first) assert.equal(o.taken, o.tier <= level ? p.id : 0, o.kind);
    const eaten = game.items.filter(o => o.taken === p.id);
    assert.equal(p.count, eaten.length);
    assert.equal(p.xp, eaten.reduce((total, o) => total + o.xp, 0));
  }
  checkTier(1);
  walk(game, p, [18, 44], [18, 36.25], [23, 36.25]);
  checkTier(2);
  walk(game, p, [20, 44], [20, 51], [29, 51], [29, 43], [28, 43]);
  checkTier(3);
  walk(game, p, [20, 44], [10, 44], [10, 55], [28, 55], [28, 50]);
  checkTier(4);
  checkLand(game);
});

test('覆盖对方部分领地时扣减面积，全部吞并时淘汰对方', () => {
  const game = new Match();
  const [me, bot] = game.players;
  const start = bot.area;
  walk(game, me, [20, 20], [24, 20], [24, 44], [20, 44]);
  assert.ok(bot.area > 0 && bot.area < start && bot.alive);
  assert.equal(game.grid.owner[cell(20, 20)], me.id);
  checkLand(game);
  walk(game, me, [15, 44], [15, 15], [25, 15], [25, 20], [24, 20]);
  game.resolve();
  assert.equal(bot.area, 0);
  assert.ok(!bot.alive && !game.done);
  assert.equal(me.kills, 1);
  checkLand(game);
});

test('三人撞线：两人同帧切中第三人的不同线段，双方得分，死者清线清地不复活', () => {
  const game = new Match();
  const [me, bot, other] = game.players;
  walk(game, bot, [20, 30]);
  place(me, 20, 26);
  place(other, 20, 28);
  game.tick();
  assert.ok(me.alive && other.alive && !bot.alive && !game.done);
  for (const p of [me, other]) assert.deepEqual([p.kills, p.score], [1, 250]);
  assert.equal(bot.area, 0);
  assert.equal(bot.trail.length, 0);
  assert.ok(!game.lines.includes(bot.id));
  checkLand(game);
  advance(game, 15);
  assert.ok(game.time >= 15 && !game.players[1].alive);
});

test('三名 AI 同帧在中立空格画线会互切，不能按处理顺序幸存', () => {
  const game = new Match();
  for (const bot of game.players.slice(1)) place(bot, 32, 32);
  game.tick();
  assert.ok(game.players.slice(1).every(bot => !bot.alive));
  assert.ok(game.me.alive && !game.done);
  assert.equal(game.lines[cell(32, 32)], 0);
  checkLand(game);
});

test('同帧两个入侵者踏上第三人的同一线格，不能由先写入者占据', () => {
  const game = new Match();
  const [, bot, other, last] = game.players;
  walk(game, bot, [20, 30]);
  place(other, 20, 26);
  place(last, 20, 26);
  game.tick();
  assert.ok(!bot.alive && !other.alive && !last.alive);
  assert.equal(game.lines[cell(20, 26)], 0);
  checkLand(game);
});

test('同格碰撞保护安全区主人，入侵者被切', () => {
  const game = new Match();
  const [me, bot] = game.players;
  place(me, 20, 44);
  place(bot, 20, 44);
  game.tick();
  assert.ok(me.alive && !bot.alive && !game.done);
  assert.equal(me.trail.length, 0);
  assert.equal(me.kills, 1);
});

test('同帧切线优先于归家：玩家不获圈地奖励，立即结束且不再更新', () => {
  const events = [];
  const game = new Match((type, p) => { if (p.id === 1) events.push(type); });
  const [me, bot] = game.players;
  walk(game, me, [20, 38], [22, 38], [22, 41]);
  place(me, 22, 41.25);
  place(bot, 20, 39);
  assert.equal(game.grid.owner[cell(me.x, me.z)], me.id);
  assert.equal(game.lines[cell(bot.x, bot.z)], me.id);
  game.tick();
  assert.ok(game.done && !me.alive);
  assert.equal(game.reason, 'cut');
  assert.equal(bot.kills, 1);
  assert.deepEqual([me.loops, me.count, me.score, me.trail.length], [0, 0, 0, 0]);
  advance(game, 10);
  assert.equal(game.frames, 1);
  assert.deepEqual(events, ['leave', 'cut', 'end']);
});

test('固定种子跑满 150 秒到时仅结算一次，重开恢复四人、物品和领地', () => {
  const endings = [];
  const game = new Match((event, p, reason) => { if (event === 'end') endings.push(reason); }, 51);
  const initial = game.grid.owner.slice();
  advance(game, 150 - STEP);
  assert.ok(!game.done && game.clock > 0);
  game.tick();
  assert.ok(game.done && game.me.alive);
  assert.deepEqual([game.time, game.clock, game.reason], [150, 0, 'time']);
  game.tick();
  assert.deepEqual(endings, ['time']);
  checkLand(game);
  assert.ok(game.items.some(o => o.taken));
  game.reset(51);
  assert.deepEqual([game.time, game.frames, game.clock, game.done, game.reason], [0, 0, 150, false, '']);
  assert.equal(game.me, game.players[0]);
  assert.ok(!game.manual && !game.lines.some(Boolean) && game.items.every(o => !o.taken));
  assert.deepEqual(game.grid.owner, initial);
  for (const p of game.players) {
    assert.deepEqual([p.alive, p.level, p.xp, p.count, p.score, p.kills, p.loops, p.trail.length],
      [true, 1, 0, 0, 0, 0, 0, 0]);
  }
  checkLand(game);
  advance(game, 6);
  assert.equal(game.me.loops, 1);
});
