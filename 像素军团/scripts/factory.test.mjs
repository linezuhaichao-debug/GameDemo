import test from 'node:test';
import assert from 'node:assert/strict';
import {build,tick,train,lockReason} from '../src/campaign.js';
import {nextIntro} from '../src/intro.js';
import {FACTORY,factoryLevel,buildSite,waveWarning} from '../src/factory.js';
import {factoryRequest,factoryState,settleFactory} from '../src/factoryTrial.js';
import {createGame,createUnit,startGame,updateGame,issueOrder,retreat,battleResult,aliveUnits,callReinforcements,isBlocked,findPath,orderCard} from '../src/simulation.js';

const launch=(seed=73518)=>startGame(createGame(factoryLevel(),{seed,battleId:'factory-test'}));
const tap=(g,p)=>issueOrder(g,p.x,p.z,p.id);
const attackBase=g=>issueOrder(g,g.level.base.x,g.level.base.z,'enemy-base');
function until(g,ready,label,seconds=22){
  for(let i=0;!ready()&&!g.gameOver&&i<seconds*30;i++)updateGame(g,1/30);
  assert.ok(ready(),`${label} 未完成，${g.elapsed.toFixed(2)} 秒，${g.resultReason??'仍在战斗'}`);
}
function clearRoad(g,side=false){
  for(const b of g.factory.barriers){
    if(side&&b.index===2){
      const vehicle=aliveUnits(g,'red').find(u=>u.squad===1&&u.type==='scout');
      assert.ok(tap(g,vehicle).ok);until(g,()=>!vehicle.hp,'弯道转火');
    }
    assert.ok(tap(g,b).ok);
    until(g,()=>!b.hp,b.id);
    assert.equal(g.factory.cleared,b.index+1);
    assert.equal(isBlocked(b.x,b.z,g.level),false);
    assert.equal(isBlocked(6.8,b.z,g.level),true);
    assert.equal(g.level.opaque.includes(b.block),false);
    assert.equal(g.command.target,null);
    assert.ok(g.factory.barriers.slice(b.index+1).every(q=>q.hp===q.maxHp&&isBlocked(q.x,q.z,g.level)));
    if(b.index<2&&(!side||b.index===0)){
      until(g,()=>g.factory.drops.length>b.index,'守军清场');
      const card=g.factory.drops[b.index];
      assert.ok(orderCard(g,card.id));until(g,()=>card.taken,'收取援军');
    }
  }
}
function liberate(g,site){
  assert.ok(tap(g,site).ok);
  until(g,()=>site.state==='liberated',site.name);
  assert.ok(!aliveUnits(g,'red').some(u=>u.siteId===site.id));
  assert.ok(aliveUnits(g,'blue').some(u=>Math.hypot(u.x-site.x,u.z-site.z)<3.4));
}
function construct(g,s){
  const cmd=g.command;
  assert.ok(buildSite(g,s.id).ok);assert.equal(g.command,cmd);
  assert.equal(buildSite(g,s.id).ok,false);
  updateGame(g,14/30);assert.equal(s.state,'building');
  assert.equal(attackBase(g).ok,false);
  updateGame(g,1/30);assert.equal(s.state,'running');
  assert.equal(s.builtTick-s.startTick,15);
}
function prepare(g,side=false){
  const [workshop,training]=g.factory.sites;
  clearRoad(g,side);
  assert.equal(tap(g,training).ok,false);
  liberate(g,workshop);construct(g,workshop);
}

test('TF03 仅基地车出发，三处封路既挡射线又挡寻路；跳关不吞掉旧命令',()=>{
  const g=launch(),f=g.factory,[a,b]=f.barriers;
  assert.deepEqual(aliveUnits(g,'blue').map(u=>u.type),['guardian']);
  assert.deepEqual(factoryRequest().types,['guardian']);
  assert.equal(g.originalCount,1);assert.equal(f.remaining,1);assert.equal(f.peak,1);
  assert.throws(()=>createGame(factoryLevel(),{types:['guardian','scout']}),/固定车队/);
  assert.equal(g.units.filter(u=>u.commander).length,1);
  assert.throws(()=>createGame(factoryLevel(),{types:['rifle']}),/固定车队/);
  assert.equal(callReinforcements(g).ok,false);
  assert.ok(g.units.every(u=>!isBlocked(u.x,u.z,g.level)));
  updateGame(g,3);assert.equal(a.hp,a.maxHp);
  assert.ok(f.barriers.every(q=>g.level.opaque.includes(q.block)));
  assert.equal(findPath(0,22,0,12,g.level),null);
  assert.ok(issueOrder(g,0,19,false).ok);
  const cmd=g.command;
  for(const result of [tap(g,b),tap(g,f.sites[0]),attackBase(g),issueOrder(g,0,12,false)]){
    assert.equal(result.ok,false);assert.match(result.reason,/路障/);
  }
  assert.equal(g.command,cmd);
  assert.equal(buildSite(g,'workshop').ok,false);
  clearRoad(g);
  assert.ok(findPath(0,22,0,-16,g.level));
  assert.equal(g.baseHp,FACTORY.baseHp);assert.equal(attackBase(g).ok,false);
  assert.equal(g.gameOver,false);
});

test('TF03 两组守军独立清场，各掉一张；点击派人和自动拾卡不会重复领取',()=>{
  for(const manual of [true,false]){
    const g=launch(),f=g.factory;
    assert.deepEqual(f.patrols.map(q=>q.left),[6,8]);
    for(const b of f.barriers){
      assert.ok(tap(g,b).ok);until(g,()=>!b.hp,'开路');
      if(b.index===2)break;
      assert.equal(f.drops.length,b.index);
      until(g,()=>f.drops.length>b.index,'守军掉牌');
      assert.equal(f.patrols[b.index].left,0);
      assert.ok(!aliveUnits(g,'red').some(u=>u.squad===b.index));
      const card=f.drops[b.index];
      assert.equal(card.type,b.index===0?'rifle':'scout');
      assert.equal(card.taken,false);
      g.paused=true;assert.equal(orderCard(g,card.id),false);updateGame(g,3);g.paused=false;
      if(manual){
        assert.ok(orderCard(g,card.id));until(g,()=>card.taken,'接触援军卡');
        assert.equal(orderCard(g,card.id),false);
      }else{
        assert.ok(issueOrder(g,card.x,card.z,false).ok);until(g,()=>card.taken,'行军路过黄圈');
      }
      if(b.index===0)assert.equal(f.remaining,5);
    }
    assert.equal(f.drops.length,2);assert.equal(f.cardUnits,6);assert.equal(f.trained,0);
    assert.equal(g.events.filter(e=>e.kind==='reinforcement').length,2);
    assert.deepEqual(g.units.filter(u=>u.cardId).map(u=>u.type),['rifle','rifle','rifle','rifle','scout','scout']);
    assert.equal(f.remaining,aliveUnits(g,'blue').length);
    assert.ok(g.events.some(e=>e.kind==='shot'&&e.unit.commander&&e.blast.hits>=2));
    assert.ok(g.events.every(e=>!e.blast||e.unit.commander));
  }
});

test('TF03 基地车主炮只直击一次，邻敌受溅射，隔墙、圈外和友军不受伤',()=>{
  const g=launch(),leader=g.units[0],foes=aliveUnits(g,'red');
  const ally=createUnit('ally-test','rifle','blue',-1.35,16,{hp:100,maxHp:100,temporary:true});g.units.push(ally);
  for(const u of g.units)u.cooldown=10;
  Object.assign(leader,{x:0,z:20,cooldown:0});
  const [target,near,far,behind]=foes;
  Object.assign(target,{x:0,z:16,hp:100});Object.assign(near,{x:1.25,z:16,hp:100});
  Object.assign(far,{x:3,z:16,hp:100});Object.assign(behind,{x:0,z:14,hp:100});
  assert.ok(tap(g,target).ok);updateGame(g,1/30);
  assert.equal(leader.cooldown,FACTORY.cannon.interval);
  assert.deepEqual([target.hp,near.hp,far.hp,behind.hp,ally.hp],[45,70,100,100,100]);
  assert.equal(g.factory.shots,1);assert.equal(g.factory.splashHits,1);
});

test('TF03 先解放再持令，独立计时，暂停冻结；新兵从营门追至堡垒并真实开火',()=>{
  const g=launch(73520),f=g.factory,[w,t]=f.sites;
  prepare(g);
  liberate(g,t);
  assert.ok(f.boxes<3);
  assert.equal(buildSite(g,t.id).ok,false);
  const ticks=g.ticks,boxes=f.boxes;
  g.paused=true;updateGame(g,60);assert.equal(g.ticks,ticks);assert.equal(f.boxes,boxes);
  g.paused=false;
  updateGame(g,(w.builtTick+179-g.ticks)/30);
  assert.equal(f.boxes,2);assert.equal(f.permit,false);
  updateGame(g,1/30);assert.equal(f.boxes,3);assert.equal(f.permit,true);
  construct(g,t);assert.equal(f.permit,false);assert.equal(f.boxes,3);
  assert.ok(attackBase(g).ok);
  updateGame(g,59/30);assert.equal(f.trained,0);
  updateGame(g,1/30);assert.equal(f.trained,1);assert.equal(f.boxes,4);
  const recruit=g.units.at(-1);
  assert.equal(recruit.x,t.exit.x);assert.equal(recruit.z,t.exit.z);assert.equal(recruit.temporary,true);
  assert.equal(recruit.target,'enemy-base');assert.equal(recruit.hp,recruit.maxHp);
  g.paused=true;updateGame(g,3);assert.equal(f.trained,1);assert.equal(f.boxes,4);
  g.paused=false;updateGame(g,4);assert.equal(f.trained,3);assert.equal(f.boxes,6);
  assert.ok(recruit.z<t.exit.z-2);assert.equal(battleResult(g),null);
  until(g,()=>g.gameOver,'堡垒击破',50);
  const shooters=new Set(g.events.filter(e=>e.kind==='shot'&&e.target.id==='enemy-base'&&e.unit.temporary&&!e.unit.cardId).map(e=>e.unit.id));
  assert.ok(shooters.size>=3);
  assert.equal(g.outcome,'victory');assert.equal(g.baseHp,0);assert.equal(f.permit,false);
  assert.equal(g.events.filter(e=>e.kind==='trained').length,f.trained);
  assert.equal(g.events.filter(e=>e.kind==='box').length,f.boxes);
  assert.equal(g.events.filter(e=>e.kind==='liberated').length,2);
  assert.equal(g.events.filter(e=>e.kind==='built').length,2);
  const r=battleResult(g);
  assert.equal(r.temporaryUnitCount,f.trained+f.cardUnits);assert.equal(r.factory.remaining,aliveUnits(g,'blue').length);
  assert.ok(r.factory.peak>=r.factory.remaining&&r.factory.workshop&&r.factory.training);
});

test('TF03 弯道先打侧车，先持令再解放；超过 12 支仍生产，清光驻军不结算',()=>{
  const g=launch(),f=g.factory,[,t]=f.sites;
  prepare(g,true);
  updateGame(g,8);assert.equal(f.boxes,4);assert.equal(f.permit,true);
  assert.equal(t.state,'occupied');assert.equal(buildSite(g,t.id).ok,false);
  liberate(g,t);assert.equal(f.permit,true);
  construct(g,t);
  // 先迎击红军，不再原地等兵。清完反击部队仍需下令攻堡。
  assert.ok(issueOrder(g,0,-17,false).ok);
  updateGame(g,26);
  assert.equal(f.trained,13);assert.equal(f.permit,false);assert.equal(g.gameOver,false);
  assert.equal(new Set(g.units.filter(u=>u.temporary&&!u.cardId).map(u=>u.id)).size,13);
  assert.ok(issueOrder(g,0,-19,false).ok);
  until(g,()=>!aliveUnits(g,'red').length,'清光守军');
  updateGame(g,3);assert.equal(g.gameOver,false);assert.equal(g.baseHp,FACTORY.baseHp);
  assert.ok(attackBase(g).ok);until(g,()=>g.gameOver,'攻破堡垒',50);assert.ok(battleResult(g).win);
});

test('TF03 撤退后不补发产物，重试重新封路且不带入建设令',()=>{
  const g=launch();prepare(g);updateGame(g,6);
  const result=retreat(g);assert.equal(result.win,false);assert.equal(result.factory.boxes,3);
  updateGame(g,20);assert.equal(g.factory.boxes,3);assert.equal(buildSite(g,'training').ok,false);
  const retry=launch();assert.equal(retry.factory.boxes,0);assert.equal(retry.factory.permit,false);
  assert.ok(retry.factory.barriers.every(b=>isBlocked(b.x,b.z,retry.level)));
  updateGame(retry,FACTORY.limit);assert.equal(battleResult(retry).reason,'战斗超时');
});

function assault(){
  const s=factoryState(null,false,3);
  s.active=factoryRequest();
  const g=startGame(createGame(factoryLevel(),s.active)),f=g.factory,t=f.sites[1];
  prepare(g);liberate(g,t);until(g,()=>f.permit,'建设令');construct(g,t);
  assert.ok(attackBase(g).ok);
  return {g,f,s};
}

test('TF03 运输途中暂停不入账，抵达后才训练；闸门四波出动，战斗资源不进前哨',()=>{
  const {g,f,s}=assault();
  assert.equal(waveWarning(g),2);
  updateGame(g,.5);assert.equal(f.stock,2);assert.ok(f.shipment);
  const inTransit=g.ticks;
  g.paused=true;updateGame(g,9);assert.equal(g.ticks,inTransit);assert.equal(f.delivered,0);assert.equal(f.wave,0);
  g.paused=false;updateGame(g,FACTORY.shipTicks/30);assert.equal(f.delivered,1);assert.equal(f.trained,0);
  updateGame(g,FACTORY.drillTicks/30);assert.equal(f.trained,1);assert.equal(f.wave,1);
  assert.ok(g.units.filter(u=>u.wave).every(u=>Math.abs(u.x)<1&&Math.abs(u.z-g.level.base.z-2.28)<.001));
  until(g,()=>f.wave===3,'第三波');
  const car=g.units.find(u=>u.wave===3&&u.type==='scout');
  assert.ok(tap(g,car).ok);assert.equal(g.command.target,car.id);
  until(g,()=>!car.hp,'转火装甲车');assert.equal(g.command.target,'enemy-base');
  until(g,()=>g.gameOver,'攻破堡垒',60);
  assert.equal(g.outcome,'victory');assert.equal(f.sent,16);
  assert.deepEqual(g.events.filter(e=>e.kind==='counterattack').map(e=>e.wave),[1,2,3,4]);
  assert.ok(g.events.some(e=>e.kind==='shot'&&e.unit.temporary&&e.target.wave));
  assert.ok(g.events.some(e=>e.kind==='shot'&&e.unit.wave&&e.target.team==='blue'));
  const result=battleResult(g);
  assert.ok(!settleFactory(s,{...result,factory:{...result.factory,delivered:999}},g).ok);
  assert.ok(settleFactory(s,result,g).ok);assert.ok(!settleFactory(s,result,g).ok);
  assert.deepEqual(s.wallet,{alloy:240,energy:135});assert.equal(s.army.length,6);
});

test('TF03 不再接受旧版六人战报，重试只派基地车',()=>{
  const s=factoryState(null,false,3);
  s.active=factoryRequest();
  const g=startGame(createGame(factoryLevel(),s.active));
  assert.ok(settleFactory(s,retreat(g),g).ok);
  assert.equal(s.lastReport.originalCount,1);
  const freshReport=factoryState(JSON.stringify(s),false);
  assert.equal(freshReport.lastReport.factory.peak,1);
  delete s.lastReport.originalCount;
  s.lastReport.originalSurvivors=s.lastReport.factory.peak=s.lastReport.factory.remaining=6;
  assert.throws(()=>factoryState(JSON.stringify(s),false));
  const retry=createGame(factoryLevel(),factoryRequest());
  assert.equal(retry.originalCount,1);assert.equal(retry.factory.cardUnits,0);
});

test('TF03 同种子同命令对照：没有合金时训练停摆，原车队扛不住堡垒反扑',()=>{
  for(const supplied of [true,false]){
    const {g,f}=assault();
    // 仅测试夹具：移走库存且截走此后每个生产周期的箱子，不改出兵与红军参数。
    while(!g.gameOver){if(!supplied)f.stock=0;updateGame(g,1/30);}
    assert.equal(g.outcome,supplied?'victory':'defeat');
    if(supplied)assert.ok(f.trained>0);else assert.equal(f.trained,0);
  }
});

test('第 3 关首次攻破堡垒才开放前哨，修复和训练后进入第 4 关',()=>{
  const {g,s}=assault();
  until(g,()=>g.gameOver,'攻破堡垒',90);
  const result=battleResult(g);
  const skip=factoryState(null,false,2);
  skip.active=s.active;
  assert.equal(settleFactory(skip,result,g).ok,false);
  assert.equal(skip.nodes.DEPOT.cleared,false);
  assert.equal(build(s,'workshop').ok,false);
  assert.ok(settleFactory(s,result,g).report.firstClear);
  assert.equal(nextIntro(s),undefined);
  assert.ok(s.nodes.DEPOT.cleared&&!s.nodes.BRIDGE.cleared);
  assert.ok(lockReason(s,'F04'));
  const now=Date.now();
  for(const id of ['training','workshop'])assert.ok(build(s,id,now).ok);
  tick(s,now+3000);
  assert.ok(lockReason(s,'F04'));
  const batch=train(s,'rifle',now+3000);
  assert.ok(batch.ok);
  tick(s,batch.endAt);
  assert.equal(lockReason(s,'F04'),'');
  assert.equal(s.army.length,7);
  const restored=factoryState(JSON.stringify(s),false);
  assert.equal(restored.lastReport.nodeId,'TF03');
  assert.deepEqual(restored.wallet,s.wallet);
  assert.equal(lockReason(restored,'F04'),'');
});
