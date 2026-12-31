import test from 'node:test';
import assert from 'node:assert/strict';
import {SNOW,snowLevel,GATE,CARD,UNIT_RING,dropSnowCard,cardHeight,cardAngle} from '../src/snowline.js';
import {factoryState,settleFactory} from '../src/factoryTrial.js';
import {nextIntro} from '../src/intro.js';
import {build,lockReason} from '../src/campaign.js';
import {trialState,trialRequest,settleTrial} from '../src/snowTrial.js';
import {createGame,startGame,updateGame,aliveUnits,issueOrder,orderCard,battleResult,
        callReinforcements,retreat,isBlocked} from '../src/simulation.js';

const launch=()=>startGame(createGame(snowLevel(),trialRequest()));
const count=(g,team)=>aliveUnits(g,team).length;
function pick(g){
  if(g.snow.pickup)return false;
  const cards=g.snow.cards;
  const first=cards.find(p=>p.type==='scout')??cards[0];
  if(first)return orderCard(g,first.id);
}
function play({delay=4.9,interval=2,attack=16,single=false}={}){
  const g=launch();
  let next=delay,ordered=false,passed=false;
  for(let i=0;i<90*30&&!g.gameOver;i++){
    updateGame(g,1/30);
    if(g.snow.gate.hp)assert.equal(g.baseHp,SNOW.baseHp);
    else passed=true;
    if(!ordered&&g.elapsed>=attack){
      const {x,z}=g.level.base;
      assert.ok(issueOrder(g,x,z,'enemy-base').ok);ordered=true;
    }
    if(g.elapsed>=next&&pick(g))next=single?Infinity:g.elapsed+interval;
    assert.equal(count(g,'blue'),6+g.temporaryUnitCount-g.snow.lost);
    assert.equal(count(g,'red'),g.snow.sent-g.kills);
    g.events.length=0;
  }
  assert.ok(passed);
  assert.equal(g.outcome,'victory');
  assert.equal(g.snow.cards.length,0);
  assert.equal(isBlocked(0,g.snow.gate.z,g.level),false);
  return g;
}

test('TF02 首张牌在第四个步兵倒下时出现，点击只下达前往命令，停表不转动',()=>{
  const g=launch();
  assert.equal(count(g,'blue'),6);assert.equal(count(g,'red'),12);
  assert.equal(g.units.filter(u=>u.type==='scout').length,1);
  assert.ok(isBlocked(0,g.snow.gate.z,g.level));
  while(g.kills<3&&g.elapsed<3)updateGame(g,1/30);
  assert.equal(g.snow.cards.length,0);
  while(g.kills<4&&g.elapsed<4)updateGame(g,1/30);
  assert.equal(g.kills,4);assert.equal(g.snow.cards.length,1);
  const [card]=g.snow.cards;
  assert.equal(card.type,'rifle');
  const fallen=g.units.find(u=>u.id===card.id);
  assert.equal(card.x,fallen.x);assert.equal(card.z,fallen.z);
  assert.equal(CARD.width,2*UNIT_RING.rifle);assert.equal(CARD.radius,UNIT_RING.rifle);
  const height=cardHeight(card,g.elapsed,false),angle=cardAngle(card,g.elapsed,false);
  g.paused=true;updateGame(g,22);assert.equal(g.snow.sent,12);
  assert.equal(cardHeight(card,g.elapsed,false),height);assert.equal(cardAngle(card,g.elapsed,false),angle);
  assert.equal(orderCard(g,card.id),false);
  g.paused=false;
  assert.ok(orderCard(g,card.id));assert.equal(count(g,'blue'),6);
  updateGame(g,.1);
  assert.equal(count(g,'blue'),6);assert.ok(g.snow.runner);
  assert.notEqual(cardHeight(card,g.elapsed,false),height);assert.notEqual(cardAngle(card,g.elapsed,false),angle);
  assert.equal(cardAngle(card,g.elapsed,true),0);
  updateGame(g,.78);
  assert.equal(count(g,'blue'),10);assert.equal(g.snow.runner,null);
  assert.equal(orderCard(g,card.id),false);assert.equal(callReinforcements(g).ok,false);
});

test('TF02 正常行军经过黄圈即增员，保留原命令，远处无接触不会领到',()=>{
  const g=launch();updateGame(g,2.3);
  const [card]=g.snow.cards;
  assert.equal(count(g,'blue'),6);
  assert.ok(issueOrder(g,0,-6.5,false).ok);
  const cmd=g.command;
  assert.equal(g.snow.runner,null);
  updateGame(g,.77);
  assert.equal(g.command,cmd);assert.equal(g.command.mode,'move');
  assert.equal(count(g,'blue'),10);assert.ok(card.taken);
  assert.equal(g.snow.earned.rifle,4);
  assert.equal(g.units.find(u=>u.id===card.collector).team,'blue');
  assert.equal(g.snow.cards.length,0);
  updateGame(g,.45);assert.equal(g.snow.earned.rifle,4);
});

test('TF02 两兵种独立累计，每 4 名步兵、2 辆坦克掉 1 张，敌方和阵亡单位不能拾取',()=>{
  const g=launch();
  let seq=0;
  const drop=(type,x,z)=>dropSnowCard(g,{id:'fixture'+(++seq),type,x,z},isBlocked);
  drop('rifle',0,-3);drop('scout',0,-3);drop('rifle',0,-3);drop('rifle',0,-3);
  assert.equal(g.snow.cards.length,0);
  drop('scout',0,-3.45);drop('rifle',0,-3.45);
  assert.equal(g.snow.cards.length,2);
  const [tank,soldier]=g.snow.cards;
  assert.ok(Math.hypot(tank.x-soldier.x,tank.z-soldier.z)>2*CARD.radius);
  Object.assign(g.units[1],{hp:0,state:'dead',x:tank.x,z:tank.z});
  updateGame(g,1/30);assert.equal(g.snow.cards.length,2);
  Object.assign(g.units[5],{x:tank.x,z:tank.z});
  updateGame(g,1/30);
  assert.deepEqual(g.snow.earned,{rifle:0,scout:2});
  assert.equal(tank.collector,g.units[5].id);
  assert.ok(!soldier.taken);
});

test('TF02 只派人捡第一次，后续总攻路过黄圈，自动破门攻营',()=>{
  const g=play({delay:4.9,attack:9.4,single:true});
  assert.equal(g.snow.sent,50);
  assert.ok(g.snow.overtaken&&g.snow.peak>12);
  assert.equal(new Set(g.snow.drops.map(c=>c.id)).size,g.snow.drops.length);
  assert.ok(g.snow.drops.filter(c=>c.taken).length>1);
  assert.ok(g.snow.earned.scout>0);assert.equal(g.baseHp,0);
  assert.ok(g.snow.gate.brokenAt<g.elapsed);
  assert.ok(battleResult(g).win);
  const done=g.elapsed;updateGame(g,120);assert.equal(g.elapsed,done);
});

test('TF02 累计 50 名红军，最多 11 张步兵牌和 2 张坦克牌',()=>{
  const g=play();
  assert.equal(g.snow.sent,50);assert.equal(g.kills,50);
  assert.deepEqual(g.snow.defeated,{rifle:45,scout:5});
  assert.equal(g.snow.drops.filter(c=>c.type==='rifle').length,11);
  assert.equal(g.snow.drops.filter(c=>c.type==='scout').length,2);
  assert.deepEqual(g.snow.earned,{rifle:44,scout:4});
  assert.equal(count(g,'blue'),54-g.snow.lost);
  assert.ok(g.snow.peak<=54);
});

test('TF02 试玩存档，战报校验、首胜去重、重开及中断恢复',()=>{
  const g=play({delay:2.7,interval:1,attack:14});
  const s=trialState(null,false),r=battleResult(g);
  s.active={battleId:g.battleId};s.flags.SNOW_CONTACT=true;
  assert.ok(!settleTrial(s,{...r,temporaryUnitCount:r.temporaryUnitCount+4},g).ok);
  assert.ok(settleTrial(s,r,g).report.firstClear);
  assert.deepEqual(s.wallet,{alloy:70,energy:40});
  assert.ok(!settleTrial(s,r,g).ok);
  const next=trialState(JSON.stringify(s),false);
  assert.ok(next.flags.SNOW_CONTACT&&next.onMap);
  next.active={battleId:g.battleId};
  assert.ok(!trialState(JSON.stringify(next),false).onMap);
  assert.equal(settleTrial(next,r,g).report.firstClear,false);
  assert.deepEqual(next.wallet,s.wallet);
  assert.equal(next.army.length,6);
});

test('TF02 可单点关口、撤退，未拾牌的败局可以重试',()=>{
  const g=launch(),gate=g.snow.gate;
  assert.ok(issueOrder(g,gate.x,gate.z,GATE).ok);
  assert.equal(g.command.target,GATE);
  assert.equal(retreat(g).win,false);
  const fresh=launch();updateGame(fresh,30);
  assert.equal(fresh.outcome,'defeat');assert.equal(fresh.snow.cards.length,0);
  assert.equal(launch().snow.gate.hp,SNOW.gateHp);
});

test('开场顺序与雪线首胜，通关雪线后基地仍锁定',()=>{
  const g=play(),result=battleResult(g);
  const s=factoryState(null,false);
  assert.equal(nextIntro(s).def.name,'一人成军');
  s.active={nodeId:g.nodeId,battleId:g.battleId};
  assert.equal(settleFactory(s,result,g).ok,false);
  s.active=null;
  assert.equal(build(s,'training').ok,false);
  const afterFirst=factoryState(null,false,2);
  assert.equal(nextIntro(afterFirst).def.name,'雪线总攻');
  afterFirst.active={nodeId:g.nodeId,battleId:g.battleId};
  assert.ok(settleFactory(afterFirst,result,g).report.firstClear);
  const current=factoryState(JSON.stringify(afterFirst),false);
  assert.deepEqual(current.wallet,{alloy:180,energy:95});
  assert.equal(nextIntro(current).def.name,'指挥车亲征');
  assert.equal(build(current,'workshop').ok,false);
  assert.ok(lockReason(current,'F04'));
  delete afterFirst.flags.MUSTER_CLEAR;
  assert.throws(()=>factoryState(JSON.stringify(afterFirst),false));
});
