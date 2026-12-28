import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerritory } from '../src/territory.js';

const width = 8;
const cell = (x, y, w = width) => x + y * w;

function square(left, top, right, bottom, w = width) {
  const cells = [];
  for (let x = left; x <= right; x++) cells.push(cell(x, top, w));
  for (let y = top + 1; y <= bottom; y++) cells.push(cell(right, y, w));
  for (let x = right - 1; x >= left; x--) cells.push(cell(x, bottom, w));
  for (let y = bottom - 1; y > top; y--) cells.push(cell(left, y, w));
  return cells;
}

function playerCells(game, playerId = 1) {
  return Array.from(game.owner, (owner, index) => owner === playerId ? index : -1).filter((index) => index >= 0);
}

test('闭合轨迹围住的网格归玩家，闭环之外的边缘保持中立', () => {
  const game = createTerritory(8, 8);
  const result = game.applyCapture(square(1, 1, 6, 6), 1);

  assert.equal(result.newly, 36);
  assert.equal(game.owner[cell(3, 3)], 1);
  assert.equal(game.owner[cell(1, 1)], 1);
  assert.equal(game.owner[cell(0, 0)], 0);
  assert.equal(game.owner[cell(7, 7)], 0);
  assert.ok(result.cells.every((index) => index >= 0 && index < 64));
  assert.deepEqual(result.losses, [0, 0, 0, 0, 0]);
});

test('地图内多个分离闭环可以分别圈地且不误占中间区域', () => {
  const game = createTerritory(14, 8);
  game.applyCapture(square(1, 1, 5, 6, 14), 1);
  game.applyCapture(square(8, 1, 12, 6, 14), 1);

  assert.equal(game.owner[cell(3, 3, 14)], 1);
  assert.equal(game.owner[cell(10, 3, 14)], 1);
  assert.equal(game.owner[cell(6, 3, 14)], 0);
  assert.equal(playerCells(game).length, 60);
});

test('围圈内可覆盖敌方领地并准确返回敌人损失数量', () => {
  const game = createTerritory(10, 10);
  game.owner[cell(4, 4, 10)] = 2;
  game.owner[cell(5, 4, 10)] = 3;
  game.owner[cell(5, 5, 10)] = 4;
  game.owner[cell(7, 5, 10)] = 2;
  const result = game.applyCapture(square(2, 2, 7, 7, 10), 1);

  assert.equal(game.owner[cell(4, 4, 10)], 1);
  assert.equal(game.owner[cell(5, 4, 10)], 1);
  assert.equal(game.owner[cell(5, 5, 10)], 1);
  assert.equal(game.owner[cell(7, 5, 10)], 1);
  assert.equal(result.newly, 36);
  assert.deepEqual(result.losses, [0, 0, 2, 1, 1]);
});

test('不闭合的连续轨迹不能错误占领两侧地图区域', () => {
  const game = createTerritory(10, 10);
  const openTrail = [cell(2, 2, 10), cell(3, 2, 10), cell(4, 2, 10), cell(4, 3, 10), cell(4, 4, 10)];
  const result = game.applyCapture(openTrail, 1);

  // 移动层已判定回家；没有围出内区时只写入轨迹本身。
  assert.deepEqual(new Set(result.cells), new Set(openTrail));
  assert.equal(result.newly, 5);
  assert.equal(game.owner[cell(3, 3, 10)], 0);
  assert.equal(game.owner[cell(8, 8, 10)], 0);
});

test('相同闭环重复捕获具有幂等效果并不改变既有地块', () => {
  const game = createTerritory(10, 10);
  const loop = square(2, 2, 7, 7, 10);
  const first = game.applyCapture(loop, 1);
  const before = Array.from(game.owner);
  const second = game.applyCapture(loop, 1);

  assert.ok(first.newly > 0);
  assert.equal(second.newly, 0);
  assert.deepEqual(Array.from(game.owner), before);
  assert.deepEqual(second.cells, []);
  assert.deepEqual(second.losses, [0, 0, 0, 0, 0]);
});

test('水平、竖直的远距离线迹能以连续格环住目标区域', () => {
  const game = createTerritory(128, 128);
  const loop = [];
  for (let x = 8; x <= 112; x++) loop.push(cell(x, 8, 128));
  for (let step = 1; step <= 104; step++) loop.push(cell(112, 8 + step, 128));
  for (let step = 1; step <= 104; step++) loop.push(cell(112 - step, 112, 128));
  for (let step = 1; step < 104; step++) loop.push(cell(8, 112 - step, 128));

  const result = game.applyCapture(loop, 1);

  assert.equal(result.newly, 11025);
  assert.equal(game.owner[cell(64, 64, 128)], 1);
  assert.equal(game.owner[cell(7, 64, 128)], 0);
  assert.equal(game.owner[cell(120, 64, 128)], 0);
  assert.equal(game.owner.length, 128 * 128);
});

test('地图边缘与越界索引不会写坏网格或引发越界归属', () => {
  const game = createTerritory(6, 6);
  game.owner[0] = 1;
  const edgeLoop = square(0, 0, 5, 5, 6);
  const result = game.applyCapture([-9, ...edgeLoop, 999, NaN, 35.4, 0], 1);

  assert.ok(result.cells.every((index) => Number.isInteger(index) && index >= 0 && index < 36));
  assert.equal(game.owner.length, 36);
  assert.ok(Array.from(game.owner).every((owner) => owner >= 0 && owner <= 4));
  assert.equal(game.owner[0], 1);
  assert.equal(game.owner[35], 1);
  assert.equal(result.newly, 35);
});

test('障碍格不能被圈占，领地计算也不把障碍算作新增格', () => {
  const game = createTerritory(8, 8);
  // The production map puts obstacles on its outside rim. They are not a
  // flood-fill wall; the real grid edges must still seed the exterior.
  for (let p = 0; p < 8; p++) {
    game.obstacle[cell(p, 0)] = 1;
    game.obstacle[cell(p, 7)] = 1;
    game.obstacle[cell(0, p)] = 1;
    game.obstacle[cell(7, p)] = 1;
  }
  game.obstacle[cell(3, 3)] = 1;
  const result = game.applyCapture(square(1, 1, 6, 6), 1);

  assert.equal(game.owner[cell(3, 3)], 0);
  assert.equal(game.owner[cell(0, 0)], 0);
  assert.ok(!result.cells.includes(cell(3, 3)));
  assert.equal(result.newly, result.cells.length);
  assert.equal(result.newly, 35);
});

test('从连续纯斜向移动构成的闭环能密封四邻角缝并捕获中心', () => {
  const game = createTerritory(14, 14);
  const corners = [[7, 2], [11, 6], [7, 10], [3, 6], [7, 2]];
  const diagonalTrail = [];

  for (let edge = 0; edge + 1 < corners.length; edge++) {
    let [x, y] = corners[edge];
    const [endX, endY] = corners[edge + 1];
    const stepX = Math.sign(endX - x);
    const stepY = Math.sign(endY - y);
    if (edge === 0) diagonalTrail.push(cell(x, y, 14));
    while (x !== endX || y !== endY) {
      x += stepX;
      y += stepY;
      diagonalTrail.push(cell(x, y, 14));
    }
  }

  const result = game.applyCapture(diagonalTrail, 1);

  assert.ok(result.newly > 0);
  assert.equal(game.owner[cell(7, 6, 14)], 1);
  assert.equal(game.owner[cell(1, 1, 14)], 0);
  assert.ok(diagonalTrail.every((index) => game.owner[index] === 1));
});

test('其他位置归家不应重新占领上一次圈地后被敌人夺走的孤立内洞', () => {
  const game = createTerritory(14, 8);
  game.applyCapture(square(1, 1, 5, 6, 14), 1);
  const oldHole = cell(3, 3, 14);
  const neutralHole = cell(3, 4, 14);
  game.owner[oldHole] = 2;
  game.owner[neutralHole] = 0;

  const result = game.applyCapture(square(8, 1, 12, 6, 14), 1);
  assert.equal(result.newly, 30);
  assert.deepEqual(result.losses, [0, 0, 0, 0, 0]);
  assert.equal(game.owner[oldHole], 2);
  assert.equal(game.owner[neutralHole], 0);
});

test('沿安全区的缺口回家，外圈障碍不封住地图；只填真正围住的部分', () => {
  const game = createTerritory(8, 8);
  for (const i of square(0, 0, 7, 7)) game.obstacle[i] = 1;
  for (let y = 1; y <= 6; y++) game.owner[cell(3, y)] = 3;
  const loop = [cell(4, 2), cell(5, 2), cell(5, 3), cell(5, 4), cell(4, 4)];
  const result = game.applyCapture(loop, 3);
  assert.equal(result.newly, 6);
  assert.equal(game.owner[cell(4, 3)], 3);
  assert.equal(game.owner[cell(1, 3)], 0);
  assert.equal(game.owner[cell(6, 3)], 0);
});

test('单格折返回家，重复路径只记一次；随后空轨迹不再领地', () => {
  const game = createTerritory(8, 8);
  game.owner[12] = 4;
  game.owner[13] = 1;
  assert.deepEqual(game.applyCapture([13, 13], 4), { newly: 1, cells: [13], losses: [0, 1, 0, 0, 0] });
  assert.deepEqual(game.applyCapture([], 4), { newly: 0, cells: [], losses: [0, 0, 0, 0, 0] });
});
