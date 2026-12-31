import assert from 'node:assert/strict';
import test from 'node:test';
import {CHAPTERS,chapterStatus,FRONT,frontLevel,frontNext,slots,unlockedHQ} from '../src/frontMaps.js';
import {frontDamage} from '../src/frontBattle.js';
import {prepareFront} from '../src/frontProgress.js';
import {factoryState} from '../src/factoryTrial.js';
import {dispatch,recommend,settle,build,tick,lockReason} from '../src/campaign.js';
import {createGame,startGame,aliveUnits,battleResult,retreat,issueOrder,updateGame,callReinforcements,findPath,isBlocked} from '../src/simulation.js';
const army=['guardian','scout','scout','scout','rifle','rifle','rifle','rifle'];
const fresh=()=>prepareFront(factoryState(null,false,3));
const restore=s=>factoryState(JSON.stringify(s),false);
const empty=id=>startGame(createGame({...frontLevel(id),enemies:[]},{types:army}));
function run(id,req={types:army},side=0){
  const l=frontLevel(id),g=startGame(createGame(l,{...req,seed:43})),f=g.front;
  const plan=[...g.captures];
  if(l.gates.length&&id!=='F19')plan.splice(id==='F21'?1:0,0,l.gates[side]??l.gates[0]);
  if(id==='F19'&&side)plan.splice(0,1,l.gates[0]);
  if(l.hasBase)plan.push({...l.base,id:'enemy-base'});
  let sent='';
  while(!g.gameOver){
    if(g.supply>=40&&slots(g))callReinforcements(g);
    while(plan[0]?.captured||plan[0]?.type&&f.gate)plan.shift();
    if(plan[0]?.type==='army'&&!slots(g))plan[0]=l.gates.find(q=>q.type==='power');
    const q=f.radio==='warning'&&!side?g.units.find(u=>u.radio):plan[0];
    if(q&&sent!==q.id){
      sent=q.id;
      assert.ok(issueOrder(g,q.x,q.z,q.kind?false:q.id).ok,id+' '+sent);
    }
    updateGame(g,.2);g.events.length=0;
  }
  const r=battleResult(g);
  assert.ok(r.win,id+' '+r.reason);
  assert.ok(g.originalCount+r.temporaryUnitCount<=12);
  return r;
}
test('04–21 逐关出战、存档、解除锁定、首胜去重、撤退和结算',()=>{
  let s=fresh();const initial=structuredClone(s.army);
  assert.equal(dispatch(s,'F05',army).ok,false);
  for(const id of Object.keys(FRONT)){
    const def=FRONT[id],now=Date.now();
    assert.equal(frontNext(s),def.no);
    assert.ok(dispatch(s,id,recommend(s,id),now).ok);
    assert.deepEqual(restore(s).army,initial);
    const result=run(id,s.active);
    const bad=structuredClone(result);bad.objectives.front.calls+=1;
    assert.equal(settle(s,bad,now+200000).ok,false);
    const out=settle(s,result,now+200000);
    assert.ok(out.ok,id+' '+out.reason);assert.ok(out.report.firstClear);
    assert.equal(settle(s,result,now+200000).ok,false);
    s=restore(s);assert.deepEqual(s.army,initial);
  }
  assert.equal(frontNext(s),22);assert.deepEqual(s.wallet,{alloy:480,energy:210});
  assert.ok(dispatch(s,'F04',army).ok);
  assert.equal(settle(s,run('F04',s.active),Date.now()+200000).report.firstClear,false);
  assert.ok(dispatch(s,'F07',army).ok);
  const g=startGame(createGame(frontLevel('F07'),s.active));
  assert.equal(settle(s,retreat(g)).report.win,false);
  assert.deepEqual(restore(s).wallet,{alloy:480,energy:210});
  s.frontStars[0]=4;assert.throws(()=>restore(s));
});
test('六个大关，每关三战。完成训练即可升级指挥中心，主线不依赖额外出征',()=>{
  const s=fresh(),now=Date.now();
  assert.deepEqual(CHAPTERS.slice(1).map(q=>q[0]),['突袭','夺旗','坚守','破城','突围','断援破城']);
  for(let i=0;i<18;i++){
    const d=Object.values(FRONT)[i];
    assert.equal(d.mission,(4+Math.floor(i/3))+'-'+(1+i%3));
    assert.equal(chapterStatus(s,d.major).locked,d.major!==4);
  }
  assert.ok(lockReason(s,'PORT'));
  assert.ok(build(s,'hq',now).ok);tick(s,now+9000);
  assert.deepEqual(restore(s).wallet,{alloy:20,energy:40});
  s.frontStars=Array(12).fill(2);
  assert.equal(chapterStatus(s,8).locked,false);
  assert.equal(chapterStatus(s,9).locked,true);
  const full=[...army,'scout','guardian'];
  for(const type of full.slice(8))s.army.push({id:'u'+(s.army.length+1),type,status:'AVAILABLE',lockedBattleId:null});
  assert.equal(dispatch(s,'F04',full).ok,false);
  assert.equal(recommend(s,'F07').length,10);
  for(const id of Object.keys(FRONT).slice(3))run(id,{types:full},1);
});
test('断桥仅能从西侧过河，前线各图出发点、增益门和反击通道可达',()=>{
  for(const id of Object.keys(FRONT)){
    const l=frontLevel(id);
    for(const [,x,z] of l.players)assert.ok(!isBlocked(x,z,l,null,.2),id);
    for(const p of l.capture)assert.ok(findPath(0,l.start.z,p.x,p.z,l,null,1.25),id);
    for(const q of l.gates)assert.ok(findPath(0,l.start.z,q.x,q.z-2.65,l,null,.9),id);
    for(const wave of l.waves??[])for(const [,x,z] of wave.enemies)
      assert.ok(findPath(x,z,l.capture[0].x,l.capture[0].z,l,null,1),id);
  }
  const l=frontLevel('F08');
  assert.equal(isBlocked(5,0,l),true);
  assert.ok(findPath(5,9,6,-17,l).some(q=>q.x<-3));
});
test('突袭总部可直接攻击，破城护盾不夺令，夺旗无总部胜利条件',()=>{
  const g=empty('F13');
  issueOrder(g,-7,5,false);const first=g.command;
  assert.equal(issueOrder(g,0,g.level.base.z,'enemy-base').ok,false);assert.equal(g.command,first);
  updateGame(g,16);assert.ok(!unlockedHQ(g));
  issueOrder(g,7,-7,false);updateGame(g,22);
  assert.ok(unlockedHQ(g));assert.equal(g.gameOver,false);
  const h=empty('F04');assert.ok(issueOrder(h,0,h.level.base.z,'enemy-base').ok);updateGame(h,35);
  assert.equal(h.outcome,'victory');
  const l=run('F08');assert.ok(!l.objectives.baseDestroyed&&l.objectives.captures.every(c=>c.captured));
});
test('坚守波间不结算，蓝军回圈重置独占，150 帧失守，暂停不计时',()=>{
  const g=empty('F10'),cp=g.captures[0];
  cp.captured=true;cp.progress=1;updateGame(g,1);
  assert.ok(!g.gameOver&&g.front.nextWave);
  g.front.nextWave=10000;
  const red={...g.units[1],team:'red',id:'tester',x:0,z:0,radio:true};
  g.units.push(red);updateGame(g,3);
  assert.equal(g.front.looseTicks,90);
  g.paused=true;updateGame(g,10);g.paused=false;
  assert.equal(g.front.looseTicks,90);
  g.units[0].z=1;updateGame(g,.1);assert.equal(g.front.looseTicks,0);
  g.units[0].z=12;updateGame(g,149/30);assert.equal(g.gameOver,false);
  updateGame(g,1/30);assert.match(g.resultReason,/独占/);
});
test('过门只在穿线生效，折返不重复，火力从首发起 240 帧，满编可走火力门',()=>{
  const g=empty('F17'),[a,p]=g.level.gates;
  issueOrder(g,a.x,a.z,a.id);updateGame(g,.3);assert.equal(g.front.gate,null);
  issueOrder(g,p.x,p.z,p.id);updateGame(g,7);assert.equal(g.front.gate,'power');
  assert.equal(g.front.boost,'ready');
  const u=g.units[0];assert.equal(frontDamage(g,u),2*u.damage);
  updateGame(g,239/30);assert.equal(frontDamage(g,u),2*u.damage);
  g.paused=true;updateGame(g,2);g.paused=false;assert.equal(frontDamage(g,u),2*u.damage);
  updateGame(g,1/30);assert.equal(frontDamage(g,u),u.damage);
  assert.equal(issueOrder(g,a.x,a.z,a.id).ok,false);
  const h=empty('F16');issueOrder(h,0,-14,false);updateGame(h,4);
  assert.equal(h.temporaryUnitCount,2);assert.equal(h.supply,0);
  issueOrder(h,0,14,false);updateGame(h,5);issueOrder(h,0,-14,false);updateGame(h,8);assert.equal(h.temporaryUnitCount,2);
  const k=empty('F17');k.temporaryUnitCount=4;
  assert.equal(issueOrder(k,a.x,a.z,a.id).ok,false);
  assert.ok(issueOrder(k,p.x,p.z,p.id).ok);
});
test('联络车 6 秒后只来一批，同帧击毁优先，20 关侧援属于第二波',()=>{
  for(const hit of [false,true]){
    const g=empty('F19');g.units[0].z=-6;g.units[0].x=-5;
    updateGame(g,1/30);assert.equal(g.front.radio,'warning');
    g.units[0].z=15;updateGame(g,179/30);
    const van=g.units.find(u=>u.radio);
    if(hit){van.hp=0;van.state='dead';}
    updateGame(g,1/30);
    assert.equal(g.front.radio,hit?'stopped':'arrived');
    updateGame(g,2);assert.equal(g.units.filter(u=>u.backup).length,hit?0:2);
  }
  const r=run('F20',{types:army},1);assert.equal(r.objectives.front.cleared,3);
  assert.equal(r.objectives.front.radio,'arrived');
});
