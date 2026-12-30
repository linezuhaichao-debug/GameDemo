// 只读现版。改变指令选择的桥与是否立即增援，不改索敌和伤害。
import assert from 'node:assert/strict';
import { LEVELS } from '../src/config.js';
import { startGame, createGame, updateGame, issueOrder, aliveUnits, battleResult, callReinforcements } from '../src/simulation.js';
import { power } from '../src/rules.js';

const level = LEVELS[1];
const types = ['guardian', ...Array(3).fill('scout'), ...Array(4).fill('rifle')];
const halfRiver = level.riverWidth / 2;
function play(x, callAtSupply, seed) {
  const game = startGame(createGame(level, {nodeId: level.nodeId, seed, types}));
  const main = game.captures.find(c => c.kind === 'main');
  const crossed = new Map();
  const command = (x,z) => assert.ok(issueOrder(game,x,z,false).ok);
  let called = false;
  command(x, -10);
  let secondAt = null;
  while (!game.gameOver) {
    updateGame(game, 1/30);
    const blue = aliveUnits(game,'blue');
    for (const unit of blue) if (unit.z <= 0 && !crossed.has(unit.id)) {
      crossed.set(unit.id, Math.sign(unit.x));
    }
    if (!game.gameOver && secondAt === null && blue.filter(u=>u.z < -halfRiver).length > blue.length/2) {
      secondAt = game.elapsed;
      command(main.x, main.z);
    }
    if (!game.gameOver && callAtSupply && !called && game.supply >= 40) {
      assert.equal(callReinforcements(game).added, 2);
      called = true;
    }
    game.events.length = 0;
  }
  const r = battleResult(game);
  const through = [...crossed.values()].filter(sign=>sign===Math.sign(x)).length;
  return { seed, x, callAtSupply, allCrossersOnChosenBridge:through>0 && through===crossed.size, through,
    secondAt, seconds:r.duration, survivors:r.originalSurvivors, kills:r.kills,
    autoSupply:game.captures.some(c=>c.kind==='supply'&&c.captured),
    actualCall:game.temporaryUnitCount===2, win:r.win,
    three:r.win && r.originalSurvivors/types.length>=.6 && r.duration<=level.suggested };
}
function median(list){ const s=[...list].sort((a,b)=>a-b);return +((s[24]+s[25])/2).toFixed(2); }
const scenarios=[
  {name:'left_supply_unused',x:level.bridgeXs[0],callAtSupply:false},
  {name:'left_supply_and_reinforce',x:level.bridgeXs[0],callAtSupply:true},
  {name:'right_direct',x:level.bridgeXs[1],callAtSupply:false}
];
const rows=scenarios.map(s=>Array.from({length:50},(_,i)=>play(s.x,s.callAtSupply,i+1)));
const summary=rows.map((group,index)=>{
  const count=k=>group.filter(r=>r[k]).length, mid=k=>median(group.map(r=>r[k]));
  return {scenario:scenarios[index].name,x:group[0].x,callAtSupply:group[0].callAtSupply,
    runs:group.length,verifiedBridge:count('allCrossersOnChosenBridge'),wins:count('win'),
    threeStars:count('three'),autoSupply:count('autoSupply'),actualCall:count('actualCall'),majorityCrossedAt:mid('secondAt'),seconds:mid('seconds'),survivors:mid('survivors'),kills:mid('kills')};
});
const compare=(a,b,key)=>{const diff=rows[a].map((r,i)=>r[key]-rows[b][i][key]);return {
  medianDifference:median(diff),aBetter:diff.filter(v=>key==='seconds'?v<0:v>0).length,
  bBetter:diff.filter(v=>key==='seconds'?v>0:v<0).length,tied:diff.filter(v=>v===0).length
}};
console.log(JSON.stringify({design:'Only x-target order and optional real reinforcement button differ; same 50 seeds; 8-unit persistent squad; current published code.',
  power:power(types),summary,pairedComparisons:[
    {a:scenarios[1].name,b:scenarios[0].name,seconds:compare(1,0,'seconds'),survivors:compare(1,0,'survivors')},
    {a:scenarios[0].name,b:scenarios[2].name,seconds:compare(0,2,'seconds'),survivors:compare(0,2,'survivors')},
    {a:scenarios[1].name,b:scenarios[2].name,seconds:compare(1,2,'seconds'),survivors:compare(1,2,'survivors')}
  ],rows},null,2));
