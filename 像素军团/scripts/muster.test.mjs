import test from 'node:test';
import assert from 'node:assert/strict';
import {musterLevel,GATES,MUSTER} from '../src/muster.js';
import {musterRequest} from '../src/musterTrial.js';
import {factoryState,settleFactory} from '../src/factoryTrial.js';
import {createGame,startGame,updateGame,issueOrder,aliveUnits,battleResult,retreat,callReinforcements} from '../src/simulation.js';

const blue=g=>aliveUnits(g,'blue');
function game(req=musterRequest(),combat=false){
  const level=musterLevel();
  if(!combat)level.enemies=[];
  return startGame(createGame(level,req));
}
function gate(g,j){
  const a=GATES[g.muster.history.length][j];
  assert.ok(issueOrder(g,a.x,a.z,a.id).ok);
}
function march(g,path){
  for(const side of path){
    const i=g.muster.history.length;
    gate(g,side);updateGame(g,4.6);
    assert.equal(g.muster.history[i]?.id,GATES[i][side].id);
  }
}
function siege(g){
  assert.ok(issueOrder(g,0,MUSTER.wallZ,'enemy-base').ok);
  updateGame(g,100);
  assert.equal(g.outcome,'victory');
  assert.equal(g.baseHp,0);
}
test('TF01 仅派单兵，暂停不结算，改令、折返与尾队过门不重复领兵',()=>{
  assert.throws(()=>game({...musterRequest(),types:['guardian']}));
  const g=game();
  assert.equal(blue(g).length,1);assert.equal(callReinforcements(g).ok,false);
  gate(g,0);g.paused=true;updateGame(g,5);
  assert.equal(g.muster.history.length,0);g.paused=false;
  updateGame(g,1);assert.equal(blue(g).length,1);
  updateGame(g,3);assert.equal(blue(g).length,4);
  gate(g,0);updateGame(g,1.8);gate(g,1);updateGame(g,4);
  assert.equal(blue(g).length,8);
  issueOrder(g,-2,19,false);updateGame(g,5);
  issueOrder(g,-2,6,false);updateGame(g,5);
  assert.equal(g.muster.history.length,2);assert.equal(blue(g).length,8);
  gate(g,1);issueOrder(g,-3,-2,false);updateGame(g,5);
  assert.equal(blue(g).length,14);
});
test('TF01 无伤穿门 33 人、25 人、八辆轻车及重车路线，全部单位可独立攻墙',()=>{
  for(const [path,n,unit] of [['01101',33,'heli'],['00000',25,'rocket'],['00100',25,'scout'],['00011',14,'guardian']]){
    const g=game();march(g,path);
    assert.equal(blue(g).length,n);assert.equal(new Set(blue(g)).size,n);
    assert.ok(blue(g).some(u=>u.type===unit));
    assert.ok(blue(g).every(u=>Math.abs(u.x)<=4.45));
    updateGame(g,4);assert.equal(g.baseHp,MUSTER.baseHp);assert.equal(battleResult(g),null);
    siege(g);
    const ids=new Set(g.events.filter(e=>e.kind==='shot'&&e.target.type==='wall').map(e=>e.unit.id));
    assert.equal(ids.size,n,path);
    assert.equal(g.muster.siege,n);
  }
});
test('TF01 先锋阵亡后补位，7 步 2 车翻倍为 14 步 4 车，不复活伤亡',()=>{
  const g=game();march(g,'000');
  const lost=blue(g).filter(u=>u.type==='rifle').slice(0,3);
  for(const u of lost){u.hp=0;u.state='dead';}
  march(g,'0');
  assert.ok(!lost.includes(g.muster.leader));
  assert.equal(blue(g).filter(u=>u.type==='rifle').length,14);
  assert.equal(blue(g).filter(u=>u.type==='scout').length,4);
  assert.equal(g.muster.peak,18);
});
test('TF01 16 种实战选门均能攻破巨墙，清空守军或站到墙前不提前获胜',()=>{
  for(let i=0;i<16;i++){
    const g=game(musterRequest(),true);
    march(g,i.toString(2).padStart(5,'0'));
    assert.ok(g.baseHp>0&&!g.gameOver);
    siege(g);
    assert.ok(g.kills>0);
  }
  const g=game(musterRequest(),true);march(g,'01101');
  issueOrder(g,0,-30,false);updateGame(g,12);
  assert.equal(aliveUnits(g,'red').length,0);
  assert.equal(g.gameOver,false);
  assert.equal(g.baseHp,MUSTER.baseHp);
});
test('TF01 集火敌军后继续行军，超时不发奖励',()=>{
  const g=game(musterRequest(),true);
  gate(g,0);updateGame(g,2.2);
  const foe=aliveUnits(g,'red')[0];
  issueOrder(g,foe.x,foe.z,foe.id);
  assert.equal(g.command.target,foe.id);
  updateGame(g,5);
  assert.equal(foe.hp,0);
  assert.equal(g.command.mode,'idle');
  assert.equal(g.muster.history.length,1);
  const s=factoryState(null,false);
  const timeout=game(s.active=musterRequest());
  updateGame(timeout,MUSTER.limit);
  assert.equal(timeout.outcome,'defeat');
  assert.equal(timeout.resultReason,'战斗超时');
  assert.ok(settleFactory(s,battleResult(timeout),timeout).ok);
  assert.deepEqual(s.wallet,{alloy:30,energy:20});
  assert.equal(s.nodes.BRIDGE.cleared,false);
});
test('TF01 首胜仅发一次，验收门序和兵种，失败、读档、重玩都不动永久军团',()=>{
  const s=factoryState(null,false);
  assert.equal(s.flags.MUSTER_CLEAR,undefined);
  const army=structuredClone(s.army);
  for(let i=0;i<3;i++){
    s.active={...musterRequest(),battleId:'TF01-test-'+i};
    const g=game(s.active);
    const reload=factoryState(JSON.stringify(s),false);
    assert.equal(reload.active,null);
    assert.deepEqual(reload.army,army);
    if(!i)retreat(g);
    else{
      march(g,'00000');siege(g);
      const fake=battleResult(g);fake.muster.history[3].types[0]='guardian';
      assert.equal(settleFactory(s,fake,g).ok,false);
    }
    const r=battleResult(g),outcome=settleFactory(s,r,g);
    assert.ok(outcome.ok);assert.equal(outcome.report.firstClear,i===1);
    assert.equal(settleFactory(s,r,g).ok,false);
    assert.deepEqual(s.wallet,i?{alloy:140,energy:75}:{alloy:30,energy:20});
    const saved=factoryState(JSON.stringify(s),false);
    assert.deepEqual(saved.army,army);assert.equal(!!saved.flags.MUSTER_CLEAR,!!i);
    assert.ok(!saved.nodes.DEPOT.cleared&&!saved.nodes.BRIDGE.cleared);
  }
  s.lastReport.muster.history[1].types[0]='rocket';
  assert.throws(()=>factoryState(JSON.stringify(s),false));
});

test('新存档只解锁一人成军，旧版存档不再迁移',()=>{
  const s=factoryState(null,false);
  assert.equal(s.schemaVersion,3);
  assert.ok(!s.flags.MUSTER_CLEAR&&!s.flags.SNOW_CLEAR&&!s.nodes.DEPOT.cleared);
  s.schemaVersion=1;
  assert.throws(()=>factoryState(JSON.stringify(s),false));
});
