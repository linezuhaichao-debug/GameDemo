// 仅复核当前发布版中两类固定命令脚本。
// 此脚本不是 AI 自动发令，更不是真人胜率或随机策略模拟。
import { LEVELS } from '../src/config.js';
import { INITIAL, power } from '../src/rules.js';
import {
  aliveUnits, battleResult, callReinforcements, createGame,
  issueOrder, startGame, updateGame
} from '../src/simulation.js';
import assert from 'node:assert/strict';

// 与菜单出征时一致：重型、轻型、轻装，三类按序出阵。
const trained = ['guardian', ...Array(3).fill('scout'), ...Array(4).fill('rifle')];
const expanded = ['guardian', 'guardian', ...Array(4).fill('scout'), ...Array(4).fill('rifle')];
const armies = [INITIAL, trained, expanded];

function simulate(index, route, seed) {
  const level = LEVELS[index];
  const game = startGame(createGame(level, {
    nodeId: level.nodeId,
    seed,
    types: armies[index]
  }));
  const orders = [];
  const orderedCaptures = route === 'direct' && index === 1
    ? game.captures.filter(c => c.kind === 'main')
    : game.captures;
  let previousShot = null;
  let longestFireGap = 0;
  const lastRedFire = new Map();
  let peakRed = 0;

  function advanceUntil(done) {
    for (let frames = 0; frames < 4800 && !done() && !game.gameOver; frames++) {
      updateGame(game, 1 / 30);
      for (const event of game.events) if (event.kind === 'shot') {
        if (previousShot !== null) longestFireGap = Math.max(longestFireGap, game.elapsed - previousShot);
        previousShot = game.elapsed;
        if (event.unit.team === 'red') {
          lastRedFire.set(event.unit.id, game.elapsed);
          peakRed = Math.max(peakRed, [...lastRedFire.values()].filter(t => game.elapsed - t < 2.2).length);
        }
      }
      game.events.length = 0;
    }
    return done();
  }

  function command(target, explicitTarget = false) {
    orders.push({time: Number(game.elapsed.toFixed(2)), target: target.id ?? target.kind ?? 'enemy'});
    assert.equal(issueOrder(game, target.x, target.z, explicitTarget || false).ok, true,
      `seed=${seed} node=${level.nodeId}`);
  }

  if (index === 0) {
    const firstEnemy = aliveUnits(game, 'red')[0];
    command(firstEnemy, firstEnemy);
    assert.ok(advanceUntil(() => firstEnemy.hp <= 0));
  }

  for (const objective of orderedCaptures) {
    if (game.gameOver) break;
    command(objective);
    advanceUntil(() => objective.captured);
    if (route === 'supply' && !game.gameOver && game.supply >= 40 &&
        game.originalCount + game.temporaryUnitCount <= 10) {
      assert.equal(callReinforcements(game).added, 2);
      orders.push({time: Number(game.elapsed.toFixed(2)), target: 'reinforcements'});
    }
  }

  if (index === 2 && !game.gameOver) {
    command(level.base, 'enemy-base');
    assert.ok(advanceUntil(() => game.gameOver), `seed=${seed} core not resolved`);
  }

  const result = battleResult(game);
  assert.ok(result);
  assert.equal(game.originalCount, armies[index].length);
  return {
    node: level.nodeId,
    route,
    seed,
    win: result.win,
    stars: result.win ? 1 + Number(result.originalSurvivors / game.originalCount >= .6) + Number(result.duration <= level.suggested) : 0,
    seconds: result.duration,
    original: game.originalCount,
    survivors: result.originalSurvivors,
    kills: result.kills,
    orders: orders.length,
    longestFireGap, peakRed
  };
}

for (let index = 0; index < LEVELS.length; index++) {
  for (const route of ['direct', 'supply']) {
    const rows = Array.from({length: 50}, (_, seed) => simulate(index, route, seed + 1));
    const range = key => {
      const values = rows.map(row => row[key]).sort((a, b) => a - b);
      return [values[0], (values[24] + values[25]) / 2, values.at(-1)].map(v => Number(v.toFixed(2)));
    };
    console.log(JSON.stringify({
      node: LEVELS[index].nodeId,
      route,
      power: power(armies[index]),
      scriptedRuns: rows.length,
      wins: rows.filter(row => row.win).length,
      threeStars: rows.filter(row => row.stars === 3).length,
      secondsMinMedianMax: range('seconds'),
      survivorsMinMedianMax: range('survivors'),
      killsMinMedianMax: range('kills'),
      ordersMinMedianMax: range('orders'),
      longestFireGapMinMedianMax: range('longestFireGap'),
      peakDistinctRedShootingIn2_2sMinMedianMax: range('peakRed')
    }));
  }
}
