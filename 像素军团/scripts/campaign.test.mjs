import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, inventoryCap, groupCap, available } from '../src/campaign.js';
import * as campaign from '../src/campaign.js';

const squad = ['guardian', 'scout', 'scout', 'rifle', 'rifle', 'rifle'];

const depotWin = {
  win: true, duration: 50, originalSurvivors: 6, temporaryUnitCount: 0,
  objectives: { captures: [
    { id: 'depot-supply', kind: 'supply', captured: true, progress: 1 },
    { id: 'depot-beacon', kind: 'beacon', captured: true, progress: 1 },
  ], baseDestroyed: false },
};

function success(action) {
  assert.equal(action.ok, true, action.reason);
  return action;
}

function refused(state, action) {
  const before = structuredClone(state);
  const result = action();
  assert.equal(result.ok, false);
  assert.ok(result.reason);
  assert.deepEqual(state, before);
}

test('fresh creates the initial persistent campaign state', () => {
  const state = fresh(1234);

  assert.deepEqual(state.wallet, { alloy: 30, energy: 20 });
  assert.equal(state.schemaVersion, 1);
  assert.equal(state.active, null);
  assert.equal(state.training, null);
  assert.deepEqual(state.army.map((unit) => unit.type), [
    'guardian', 'scout', 'scout', 'rifle', 'rifle', 'rifle',
  ]);
  assert.equal(state.buildings.hq.level, 1);
  assert.equal(state.buildings.workshop.level, 0);
  assert.equal(state.buildings.training.level, 0);
  assert.deepEqual(Object.keys(state.nodes), ['HOME', 'DEPOT', 'BRIDGE', 'RAILYARD', 'PORT', 'NORTH']);
});

test('initial command centre controls group and inventory limits', () => {
  const state = fresh(1234);

  assert.equal(groupCap(state), 8);
  assert.equal(inventoryCap(state), 12);
  assert.equal(available(state).length, 6);
});

test('only the fixed six-unit M01 squad can leave at the start', () => {
  const state = fresh(0);
  assert.equal(campaign.lockReason(state, 'DEPOT'), '');
  assert.deepEqual(campaign.recommend(state, 'DEPOT'), squad);
  for (const id of ['HOME', 'BRIDGE', 'RAILYARD', 'PORT', 'NORTH', 'UNKNOWN']) {
    assert.ok(campaign.lockReason(state, id));
    refused(state, () => campaign.dispatch(state, id, squad, 0));
  }
  for (const types of [[], squad.slice(1), [...squad, 'rifle'], Array(6).fill('rifle'), Array(4).fill('scout')]) {
    refused(state, () => campaign.dispatch(state, 'DEPOT', types, 0));
  }
  const chosen = [...squad];
  success(campaign.dispatch(state, 'DEPOT', chosen, 0));
  chosen.length = 0;
  assert.deepEqual(state.active.types, squad);
  assert.equal(state.active.power, 394);
  assert.equal(state.active.mode, 'manual');
  assert.deepEqual(state.active.unitIds, state.army.map(unit => unit.id));
  assert.ok(state.army.every(unit => unit.status === 'DEPLOYED' && unit.lockedBattleId === state.active.battleId));
  assert.equal(available(state).length, 0);
  refused(state, () => campaign.dispatch(state, 'DEPOT', squad, 0));
});

test('automatic dispatch resolves threshold deterministically and cannot settle early', () => {
  const state = clearedBridge();
  const { active } = success(campaign.dispatch(state, 'RAILYARD', squad, 120_000));
  const request = { battleId: active.battleId };
  refused(state, () => campaign.settle(state, request, 129_999));
  refused(state, () => campaign.settle(state, { ...request, win: true }, 130_000));
  const result = success(campaign.settle(state, request, 130_000));
  assert.equal(result.report.mode, 'auto');
  assert.equal(result.report.win, false);
  assert.equal(result.report.reason, '出战战力不足');
  assert.equal(result.report.stars, 0);
  assert.deepEqual(result.report.reward, { alloy: 0, energy: 0 });
  assert.equal(state.flags.FIRST_AUTO, undefined);
  assert.ok(state.army.every(unit => unit.status === 'AVAILABLE'));
  refused(state, () => campaign.settle(state, request, 131_000));
});

test('automatic victory uses the shared unit power threshold and pays only once', () => {
  const state = clearedBridge();
  success(campaign.train(state, 'scout', 120_000));
  campaign.tick(state, 124_000);
  const types = [...squad, 'scout'];
  assert.equal(campaign.dispatch(state, 'RAILYARD', types, 124_000).ok, true);
  const battleId = state.active.battleId;
  assert.equal(state.active.power, 465);
  const first = success(campaign.settle(state, { battleId }, 134_000));
  assert.equal(first.report.win, true);
  assert.equal(first.report.firstClear, true);
  assert.deepEqual(first.report.reward, { alloy: 80, energy: 40 });
  assert.deepEqual(state.wallet, { alloy: 215, energy: 135 });
  assert.equal(state.flags.FIRST_AUTO, true);
  const replay = success(campaign.dispatch(state, 'RAILYARD', types, 135_000));
  const { report } = success(campaign.settle(state, { battleId: replay.active.battleId }, 145_000));
  assert.equal(report.win, true);
  assert.equal(report.firstClear, false);
  assert.deepEqual(report.reward, { alloy: 0, energy: 0 });
  assert.deepEqual(state.wallet, { alloy: 215, energy: 135 });
});

test('dispatch rejects repeated unit types beyond the available inventory', () => {
  const state = clearedBridge();
  const before = structuredClone(state);
  const result = campaign.dispatch(state, 'BRIDGE', ['scout', 'scout', 'scout'], 120_000);
  assert.equal(result.ok, false);
  assert.match(result.reason, /库存/);
  assert.deepEqual(state, before);
});

test('first manual victory pays once, clears node and restores deployed units', () => {
  const state = fresh(0);
  const { active } = success(campaign.dispatch(state, 'DEPOT', squad, 0));
  const result = { ...depotWin, battleId: active.battleId, originalSurvivors: 4, kills: 4, reason: '目标已完成' };
  const settled = success(campaign.settle(state, result, 50_000));

  assert.equal(settled.report.firstClear, true);
  assert.equal(settled.report.stars, 3);
  assert.deepEqual(settled.report.reward, { alloy: 100, energy: 60 });
  assert.deepEqual(state.wallet, { alloy: 130, energy: 80 });
  assert.equal(state.nodes.DEPOT.owner, 'blue');
  assert.equal(state.nodes.DEPOT.cleared, true);
  assert.equal(state.nodes.DEPOT.firstRewardClaimed, true);
  assert.equal(state.flags.FIRST_WIN, true);
  assert.equal(state.active, null);
  assert.ok(state.army.every(unit => unit.status === 'AVAILABLE' && unit.lockedBattleId === null));
  assert.equal(state.lastReport, settled.report);
  assert.ok(state.settledBattleIds.includes(active.battleId));
});

test('duplicate, early or malformed settlement leaves persistent data unchanged', () => {
  const state = fresh(0);
  const active = success(campaign.dispatch(state, 'DEPOT', squad, 0)).active;
  const valid = { ...depotWin, battleId: active.battleId };
  refused(state, () => campaign.settle(state, valid, 1_000));
  for (const invalid of [
    { battleId: 'wrong-id' }, { duration: 101 }, { duration: -1 }, { duration: NaN },
    { originalSurvivors: 7 }, { temporaryUnitCount: -1 }, { win: 'yes' }, { objectives: undefined },
  ]) refused(state, () => campaign.settle(state, { ...valid, ...invalid }, 120_000));
  success(campaign.settle(state, valid, 120_000));
  refused(state, () => campaign.settle(state, valid, 120_000));
});

test('replaying a cleared node does not pay its first-clear reward again', () => {
  const state = fullBarracks();
  const walletAfterFirst = { ...state.wallet };
  refused(state, () => campaign.dispatch(state, 'DEPOT', ['rifle'], 125_000));
  refused(state, () => campaign.dispatch(state, 'DEPOT', Array(6).fill('rifle'), 125_000));
  const { active } = success(campaign.dispatch(state, 'DEPOT', squad, 125_000));
  assert.deepEqual(active.unitIds, ['u1', 'u2', 'u3', 'u4', 'u5', 'u6']);
  const second = success(campaign.settle(state, { ...depotWin, battleId: active.battleId, duration: 45 }, 170_000));

  assert.equal(second.report.firstClear, false);
  assert.deepEqual(second.report.reward, { alloy: 0, energy: 0 });
  assert.deepEqual(state.wallet, walletAfterFirst);
});

function clearedDepot() {
  const state = fresh(0);
  const { active } = success(campaign.dispatch(state, 'DEPOT', squad, 0));
  success(campaign.settle(state, { ...depotWin, battleId: active.battleId }, 50_000));
  return state;
}

function clearedBridge() {
  const state = clearedDepot();
  success(campaign.build(state, 'training', 50_000));
  success(campaign.build(state, 'workshop', 50_000));
  campaign.tick(state, 53_000);
  const { active } = success(campaign.dispatch(state, 'BRIDGE', squad, 53_000));
  success(campaign.settle(state, { battleId: active.battleId, win: true, duration: 60, originalSurvivors: 6, temporaryUnitCount: 0, objectives: { captures: [{ id: 'bridge-supply', kind: 'supply', captured: true, progress: 1 }, { id: 'bridge-main', kind: 'main', captured: true, progress: 1 }], baseDestroyed: false } }, 113_000));
  return state;
}

test('repairing the workshop spends resources atomically and produces after completion', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'workshop', 50_000));
  assert.deepEqual(state.wallet, { alloy: 90, energy: 65 });
  assert.equal(state.buildings.workshop.level, 0);
  assert.equal(state.buildings.workshop.endAt, 53_000);
  assert.deepEqual(campaign.tick(state, 52_999), []);
  assert.deepEqual(campaign.tick(state, 53_000), ['workshop']);
  assert.equal(state.buildings.workshop.level, 1);
  assert.equal(state.flags.BUILD_WORKSHOP, true);
  assert.equal(state.buildings.workshop.storedAlloy, 0);
  assert.deepEqual(campaign.tick(state, 114_000), ['produced']);
  assert.equal(state.buildings.workshop.storedAlloy, 20);
  const snapshot = structuredClone(state);
  const denied = campaign.build(state, 'workshop', 114_000);
  assert.equal(denied.ok, false);
  assert.deepEqual(state, snapshot);
});

test('repairing the training centre unlocks bridge and reserves one train slot', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'training', 50_000));
  assert.equal(campaign.lockReason(state, 'BRIDGE'), '先修复训练中心');
  assert.deepEqual(campaign.tick(state, 53_000), ['training']);
  assert.equal(state.flags.BUILD_TRAINING, true);
  assert.equal(campaign.lockReason(state, 'BRIDGE'), '');
  success(campaign.build(state, 'workshop', 53_000));
  campaign.tick(state, 56_000);
  success(campaign.train(state, 'rifle', 56_000));
  assert.deepEqual(state.wallet, { alloy: 40, energy: 45 });
  assert.equal(state.training.type, 'rifle');
  assert.equal(state.training.endAt, 58_000);
  assert.equal(state.army.at(-1).status, 'RESERVED');
  assert.equal(campaign.available(state).length, 6);
  refused(state, () => campaign.train(state, 'scout', 56_000));
  assert.deepEqual(campaign.tick(state, 58_000), ['trained']);
  assert.equal(state.training, null);
  assert.equal(state.army.at(-1).status, 'AVAILABLE');
  assert.equal(state.army.length, 7);
});

test('collecting stored workshop alloy pays once and caps production at capacity', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'workshop', 50_000));
  campaign.tick(state, 53_000);
  campaign.tick(state, 233_000);
  assert.equal(state.buildings.workshop.storedAlloy, 60);
  const collected = success(campaign.collect(state, 233_000));
  assert.equal(collected.amount, 60);
  assert.equal(state.wallet.alloy, 150);
  assert.equal(state.buildings.workshop.storedAlloy, 0);
  assert.equal(campaign.collect(state, 233_000).ok, false);
});

test('训练批次整批预扣，按单队耗时逐个入列，刷新可续训', () => {
  const s = clearedDepot();
  success(campaign.build(s, 'training', 50_000));
  success(campaign.build(s, 'workshop', 50_000));
  campaign.tick(s, 53_000);
  for (const n of [0, -1, 1.5, 4, 7]) refused(s, () => campaign.train(s, 'rifle', 53_000, n));
  success(campaign.train(s, 'rifle', 53_000, 3));
  assert.deepEqual(s.wallet, {alloy:10,energy:35});
  assert.equal(s.army.length, 9);
  assert.equal(s.training.unitIds.length, 3);
  assert.equal(available(s).length, 6);
  assert.deepEqual(campaign.tick(s, 54_999), []);
  assert.deepEqual(campaign.tick(s, 55_000), ['trained']);
  assert.equal(available(s).length, 7);
  refused(s, () => campaign.train(s, 'rifle', 55_000));
  const partial = campaign.restore(JSON.stringify(s), 57_000);
  assert.equal(available(partial).length, 8);
  assert.equal(partial.training.endAt, 59_000);
  const finished = campaign.restore(JSON.stringify(s), 59_000);
  assert.equal(finished.training, null);
  assert.equal(available(finished).length, 9);
  assert.equal(new Set(finished.army.map(u=>u.id)).size, 9);
  assert.deepEqual(finished.wallet, {alloy:10,energy:35});
});

test('旧版单队训练存档没有 unitIds 和 count 时，仍按原截止时间只入列一次', () => {
  const s = clearedDepot();
  success(campaign.build(s, 'workshop', 50_000));
  success(campaign.build(s, 'training', 50_000));
  campaign.tick(s, 53_000);
  const {unitId, endAt} = success(campaign.train(s, 'scout', 53_000));
  s.training = {type: 'scout', unitId, endAt};
  const pending = campaign.restore(JSON.stringify(s), endAt - 1);
  assert.equal(available(pending).length, 6);
  assert.equal(pending.training.unitId, unitId);
  assert.equal(pending.army.at(-1).status, 'RESERVED');
  const ready = campaign.restore(JSON.stringify(pending), endAt);
  assert.equal(ready.training, null);
  assert.equal(available(ready).length, 7);
  assert.equal(available(ready).at(-1).id, unitId);
  const later = campaign.restore(JSON.stringify(ready), endAt + 10_000);
  assert.deepEqual(later.army, ready.army);
  assert.deepEqual(later.wallet, s.wallet);
});

test('manual results must truthfully satisfy the node objective contract', () => {
  const state = fresh(0);
  let active = success(campaign.dispatch(state, 'DEPOT', squad, 0)).active;
  for (const objectives of [
    { captures: [], baseDestroyed: false },
    { captures: [{ id: 'depot-supply', kind: 'supply', captured: true, progress: 1 }], baseDestroyed: false },
    { captures: [{ id: 'depot-supply', kind: 'supply', captured: true, progress: 1 }, { id: 'depot-beacon', kind: 'beacon', captured: false, progress: 0 }], baseDestroyed: false },
    { captures: [{ id: 'depot-supply', kind: 'supply', captured: true, progress: 1 }, { id: 'depot-beacon', kind: 'beacon', captured: true, progress: 1 }], baseDestroyed: 'yes' },
  ]) {
    refused(state, () => campaign.settle(state, { battleId: active.battleId, win: true, duration: 50, originalSurvivors: 6, temporaryUnitCount: 0, objectives }, 50_000));
  }
  const retreat = {
    win: false, reason: '玩家主动撤退', duration: 50, originalSurvivors: 5, temporaryUnitCount: 2,
    objectives: { captures: [
      { id: 'depot-supply', kind: 'supply', captured: true, progress: 1 },
      { id: 'depot-beacon', kind: 'beacon', captured: false, progress: 0 },
    ], baseDestroyed: false },
  };
  const lost = success(campaign.settle(state, { ...retreat, battleId: active.battleId }, 50_000));
  assert.equal(lost.report.stars, 0);
  assert.deepEqual(state.wallet, { alloy: 30, energy: 20 });
  assert.equal(available(state).length, 6);
  active = success(campaign.dispatch(state, 'DEPOT', squad, 60_000)).active;
  const victory = success(campaign.settle(state, { ...depotWin, battleId: active.battleId }, 110_000));
  assert.equal(victory.report.win, true);
  assert.deepEqual(state.wallet, { alloy: 130, energy: 80 });
});

test('restore abandons unfinished dispatches, preserving the previous checkpoint and training', () => {
  const state = clearedBridge();
  success(campaign.train(state, 'scout', 120_000));
  const { active } = success(campaign.dispatch(state, 'RAILYARD', squad, 120_000));
  const saved = JSON.stringify(state);
  const restored = campaign.restore(saved, 121_000);
  assert.equal(restored.active, null);
  assert.deepEqual(restored.training, state.training);
  assert.equal(available(restored).length, 6);
  assert.equal(restored.army.at(-1).status, 'RESERVED');
  assert.deepEqual(restored.wallet, state.wallet);
  assert.deepEqual(restored.lastReport, state.lastReport);
  assert.equal(restored.nodes.RAILYARD.cleared, false);
  refused(restored, () => campaign.settle(restored, { battleId: active.battleId }, 140_000));
  const late = campaign.restore(saved, 140_000);
  assert.equal(available(late).length, 7);
  assert.equal(late.active, null);
  assert.equal(late.training, null);
  assert.deepEqual(late.wallet, state.wallet);
  assert.equal(late.army.every(unit => unit.lockedBattleId === null), true);
});

test('restore rejects corrupt or inconsistent save data instead of mutating it', () => {
  const state = fresh(1_000);
  const invalid = [
    '{', 'null', '[]', JSON.stringify({ ...state, schemaVersion: 99 }),
    JSON.stringify({ ...state, wallet: { alloy: -1, energy: 20 } }),
    JSON.stringify({ ...state, wallet: { alloy: 30.5, energy: 20 } }),
    JSON.stringify({ ...state, army: [...state.army, state.army[0]] }),
    JSON.stringify({ ...state, settings: { ...state.settings, quality: 'unknown' } }),
    JSON.stringify({ ...state, nodes: { ...state.nodes, DEPOT: { ...state.nodes.DEPOT, owner: 'purple' } } }),
    JSON.stringify({ ...state, nodes: { ...state.nodes, DEPOT: { ...state.nodes.DEPOT, owner: 'blue', cleared: true } } }),
    JSON.stringify({ ...state, buildings: { ...state.buildings, hq: { ...state.buildings.hq, level: 3 } } }),
    JSON.stringify({ ...state, training: { type: 'rifle', unitId: 'u1', endAt: 3_000 } }),
    JSON.stringify({ ...state, army: state.army.map((unit, i) => i === 0 ? { ...unit, status: 'DEPLOYED', lockedBattleId: 'phantom' } : unit) }),
    JSON.stringify({ ...state, lastReport: { battleId: 'not-settled', win: true } }),
  ];
  for (const [index, serialized] of invalid.entries()) assert.throws(() => campaign.restore(serialized, 1_000), `invalid save case ${index}`);
});

test('canonical campaign path reaches M03 without any workshop production', () => {
  const state = fresh(0);
  let active = success(campaign.dispatch(state, 'DEPOT', squad, 0)).active;
  success(campaign.settle(state, { ...depotWin, battleId: active.battleId }, 50_000));
  success(campaign.build(state, 'workshop', 50_000));
  success(campaign.build(state, 'training', 50_000));
  campaign.tick(state, 53_000);
  success(campaign.train(state, 'rifle', 53_000));
  campaign.tick(state, 55_000);
  success(campaign.train(state, 'scout', 55_000));
  campaign.tick(state, 59_000);
  const bridgeSquad = [...squad, 'rifle', 'scout'];
  active = success(campaign.dispatch(state, 'BRIDGE', bridgeSquad, 59_000)).active;
  assert.equal(active.power, 511);
  success(campaign.settle(state, { battleId: active.battleId, win: true, duration: 60, originalSurvivors: 8, temporaryUnitCount: 0, objectives: { captures: [{ id: 'bridge-supply', kind: 'supply', captured: true, progress: 1 }, { id: 'bridge-main', kind: 'main', captured: true, progress: 1 }], baseDestroyed: false } }, 119_000));
  assert.deepEqual(state.wallet, { alloy: 120, energy: 90 });
  active = success(campaign.dispatch(state, 'RAILYARD', bridgeSquad, 119_000)).active;
  success(campaign.settle(state, { battleId: active.battleId }, 129_000));
  assert.deepEqual(state.wallet, { alloy: 200, energy: 130 });
  success(campaign.build(state, 'hq', 129_000));
  campaign.tick(state, 137_000);
  assert.deepEqual(state.wallet, { alloy: 100, energy: 80 });
  success(campaign.train(state, 'scout', 137_000));
  campaign.tick(state, 141_000);
  success(campaign.train(state, 'guardian', 141_000));
  campaign.tick(state, 147_000);
  assert.equal(state.army.length, 10);
  assert.deepEqual(state.wallet, { alloy: 20, energy: 55 });
  const portSquad = state.army.map(unit => unit.type);
  active = success(campaign.dispatch(state, 'PORT', portSquad, 147_000)).active;
  success(campaign.settle(state, { battleId: active.battleId, win: true, duration: 115, originalSurvivors: 10, temporaryUnitCount: 0, objectives: { captures: [{ id: 'port-relay-west', kind: 'relay', captured: true, progress: 1 }, { id: 'port-relay-east', kind: 'relay', captured: true, progress: 1 }], baseDestroyed: true } }, 262_000));
  assert.deepEqual(state.wallet, { alloy: 180, energy: 135 });
  assert.equal(state.nodes.PORT.cleared, true);
  assert.equal(state.nodes.NORTH.cleared, false);
  assert.equal(state.flags.FINAL_WIN, true);
  const portActive = success(campaign.dispatch(state, 'PORT', portSquad, 263_000)).active;
  success(campaign.settle(state, { battleId: portActive.battleId, win: false, duration: 20, originalSurvivors: 5, temporaryUnitCount: 1, objectives: { captures: [{ id: 'port-relay-west', kind: 'relay', captured: true, progress: 1 }, { id: 'port-relay-east', kind: 'relay', captured: false, progress: .5 }], baseDestroyed: false } }, 283_000));
  assert.equal(state.nodes.PORT.bestStars, 3);
  assert.deepEqual(state.wallet, { alloy: 180, energy: 135 });
});

test('tactical settlement accepts a one-frame clock difference and rejects impossible future results', () => {
  const state = fresh(1_000);
  const { active } = success(campaign.dispatch(state, 'DEPOT', squad, 1_000));
  success(campaign.settle(state, { ...depotWin, battleId: active.battleId, duration: 2 }, 2_966));
  const next = fresh(1_000);
  const pending = success(campaign.dispatch(next, 'DEPOT', squad, 1_000)).active;
  refused(next, () => campaign.settle(next, { ...depotWin, battleId: pending.battleId, duration: 2 }, 2_900));
});

test('workshop produces from the repair deadline even when offline, preserving sub-unit time', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'workshop', 50_000));
  const saved = JSON.stringify(state);
  const early = campaign.restore(saved, 55_999);
  assert.equal(early.buildings.workshop.storedAlloy, 0);
  assert.deepEqual(campaign.tick(early, 56_000), ['produced']);
  assert.equal(early.buildings.workshop.storedAlloy, 1);
  const late = campaign.restore(saved, 202_999);
  assert.equal(success(campaign.collect(late, 202_999)).amount, 49);
  assert.equal(success(campaign.collect(late, 203_000)).amount, 1);
  assert.equal(success(campaign.collect(late, 9_000_000)).amount, 60);
  refused(late, () => campaign.collect(late, 9_002_999));
  assert.equal(success(campaign.collect(late, 9_003_000)).amount, 1);
});

test('reserved training uses total inventory slots and is not included in recommendations', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'training', 50_000));
  success(campaign.build(state, 'workshop', 50_000));
  campaign.tick(state, 53_000);
  success(campaign.train(state, 'rifle', 53_000));
  const recommended = campaign.recommend(state, 'BRIDGE');
  assert.deepEqual(recommended, squad);
  assert.equal(state.army.length, 7);
  assert.equal(campaign.available(state).length, 6);
  const snapshot = structuredClone(state);
  const noMoney = campaign.train(state, 'guardian', 54_000);
  assert.equal(noMoney.ok, false);
  assert.deepEqual(state, snapshot);
});

test('architecture helpers do not alias the saved state and failed work costs nothing', () => {
  const state = fresh(0);
  const first = campaign.fresh(0);
  first.wallet.alloy = 0;
  assert.equal(state.wallet.alloy, 30);
  assert.equal(state.buildings.hq.storedAlloy, 0);
  refused(state, () => campaign.build(state, 'workshop', 0));
  refused(state, () => campaign.train(state, 'guardian', 0));
});

test('repair cannot be charged twice when its deadline has passed but no tick has run', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'training', 50_000));
  refused(state, () => campaign.build(state, 'training', 53_000));
  assert.deepEqual(campaign.tick(state, 53_000), ['training']);
  refused(state, () => campaign.build(state, 'training', 53_001));
  assert.deepEqual(state.wallet, { alloy: 95, energy: 65 });
});

test('training cannot consume the workshop repair budget; shortages never charge either currency', () => {
  const state = clearedDepot();
  refused(state, () => campaign.build(state, 'hq', 50_000));
  success(campaign.build(state, 'training', 50_000));
  campaign.tick(state, 53_000);
  refused(state, () => campaign.train(state, 'guardian', 53_000));
  success(campaign.build(state, 'workshop', 53_000));
  refused(state, () => campaign.train(state, 'rifle', 55_999));
  campaign.tick(state, 56_000);
  success(campaign.train(state, 'guardian', 56_000));
  campaign.tick(state, 62_000);
  assert.deepEqual(state.wallet, { alloy: 5, energy: 35 });
  refused(state, () => campaign.train(state, 'rifle', 62_000));
});

function fullBarracks() {
  const state = clearedBridge();
  for (let i = 0; i < 6; i++) {
    const start = 113_000 + i * 2000;
    success(campaign.train(state, 'rifle', start));
    campaign.tick(state, start + 2000);
  }
  return state;
}

test('training reaches HQ inventory cap without reusing a completed unit id', () => {
  const state = fullBarracks();
  assert.equal(state.army.length, 12);
  assert.equal(new Set(state.army.map(unit => unit.id)).size, 12);
  assert.deepEqual(state.wallet, { alloy: 75, energy: 75 });
  refused(state, () => campaign.train(state, 'rifle', 125_000));
  assert.equal(campaign.restore(JSON.stringify(state), 125_000).army.length, 12);
});

test('A01 plus completed HQ2 opens M03, with only ten deployable slots for sixteen units', () => {
  const state = fullBarracks();
  const group = campaign.recommend(state, 'RAILYARD');
  assert.equal(group.length, 8);
  refused(state, () => campaign.dispatch(state, 'PORT', group, 125_000));
  const { active } = success(campaign.dispatch(state, 'RAILYARD', group, 125_000));
  success(campaign.settle(state, { battleId: active.battleId }, 135_000));
  refused(state, () => campaign.dispatch(state, 'PORT', group, 135_000));
  success(campaign.build(state, 'hq', 135_000));
  campaign.tick(state, 142_999);
  refused(state, () => campaign.dispatch(state, 'PORT', group, 142_999));
  assert.equal(groupCap(state), 8);
  campaign.tick(state, 143_000);
  assert.equal(groupCap(state), 10);
  assert.equal(inventoryCap(state), 16);
  success(campaign.collect(state, 143_000));
  for (let i = 0; i < 4; i++) {
    const start = 143_000 + i * 2000;
    success(campaign.train(state, 'rifle', start));
    campaign.tick(state, start + 2000);
  }
  assert.equal(state.army.length, 16);
  refused(state, () => campaign.train(state, 'rifle', 151_000));
  const types = campaign.recommend(state, 'PORT');
  refused(state, () => campaign.dispatch(state, 'PORT', [...types, 'rifle'], 151_000));
  const pending = success(campaign.dispatch(state, 'PORT', types, 151_000)).active;
  assert.equal(pending.unitIds.length, 10);
  assert.equal(new Set(pending.unitIds).size, 10);
  assert.equal(available(state).length, 6);
  assert.equal(available(campaign.restore(JSON.stringify(state), 151_001)).length, 16);
});

test('restore preserves a valid in-flight checkpoint only long enough to return units', () => {
  const state = clearedDepot();
  success(campaign.build(state, 'training', 50_000));
  campaign.tick(state, 53_000);
  const pending = success(campaign.dispatch(state, 'BRIDGE', squad, 53_000)).active;
  const restored = campaign.restore(JSON.stringify(state), 53_001);
  assert.equal(restored.active, null);
  assert.deepEqual(available(restored).map(unit => unit.id), pending.unitIds);
  assert.equal(restored.nodes.BRIDGE.cleared, false);
  assert.deepEqual(restored.wallet, state.wallet);
  assert.equal(restored.settledBattleIds.includes(pending.battleId), false);
});
