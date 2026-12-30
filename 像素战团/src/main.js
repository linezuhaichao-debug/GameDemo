import * as T from 'three';
import './style.css';
import {LEVELS} from './config.js';
import {createGame,startGame,updateGame,issueOrder,callReinforcements,reinforcementInfo,simulationSnapshot,
  canAttackBase,repairSquad,REPAIR_COST,LOSS_SECONDS} from './simulation.js';
import {VoxelWorld} from './world.js';
import {Troops} from './troops.js';
import {Sparks} from './sparks.js';
import {Radio} from './sound.js';
import {decorate,showChapter} from './icons.js';
import {View} from './view.js';

const $=id=>document.getElementById(id);
const app=$('app'), canvas=$('battlefield'),ui=$('hud'),toast=$('toast'),modal=$('modal');
const pad=n=>String(Math.floor(n)).padStart(2,'0');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const radio=new Radio();
let renderer,scene,troops,sparks,view,world,game,choices;
let mode='select',selected=0,drag=null,muted=false,dirty=true;
let last=0,t=0,ending=0,hudAt=0,hideToast=0,commanded=false,tipUntil=0;
let frames=0,frameTime=0,slow=0,fps=0;
const saveKey='pixel-brigade.cleared.v1';
const cleared=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(saveKey));
  if(Array.isArray(saved))for(const level of LEVELS)if(saved.includes(level.id))cleared.add(level.id);
}catch{/* File previews may disable local storage. */}

function load(i,play){
  selected=i;drag=null;commanded=false;ending=0;last=0;dirty=true;
  game=createGame(LEVELS[i]);
  if(!world||world.level!==game.level){
    world?.dispose();world=new VoxelWorld(scene,game.level);world.level=game.level;
  }
  world.hq.rotation.z=0;world.hq.scale.y=1;
  for(const flag of world.flags)flag.material.color.setScalar(1);
  sparks.reset();radio.engine(false);view.reset(game,!play);
  mode=play?'play':'select';app.dataset.mode=mode;ui.hidden=!play;$('select').hidden=play;modal.hidden=toast.hidden=true;
  $('location').textContent=`${game.level.number}  ${game.level.title}`;$('objective').textContent=game.level.operation;
  choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  showChapter(LEVELS,i,cleared);
  if(play){startGame(game);updateHUD();}
}
function objective(){
  const {mission,waves,operation}=game.level;
  if(!mission)return operation;
  const count=game.captures.filter(c=>c.captured).length;
  if(mission==='defend'){
    const d=game.defense;
    if(!count)return `占旗后守住 ${waves.length} 波`;
    if(d.lost)return `快回防！${Math.ceil(LOSS_SECONDS-d.lost)} 秒后失守`;
    if(d.nextAt!==null)return `${waves[d.wave].direction} · ${Math.ceil(d.nextAt-game.elapsed)} 秒后进攻`;
    return `守旗 ${d.wave}/${waves.length} 波 · 剩 ${game.units.filter(u=>u.raider&&u.hp>0).length} 敌`;
  }
  if(canAttackBase(game))return '防线已破 · 摧毁总部';
  return `${mission==='siege'?'占旗解锁总部':'占领全部据点'} ${count}/${game.captures.length}`;
}
function updateHUD(){
  hudAt=t+.11;
  let n=0,moving=false,fighting=false;
  for(const u of game.units)if(u.team==='blue'&&u.hp>0){n++;moving||=u.moving;fighting||=u.state==='engage';}
  $('count').textContent=pad(n);$('supply').textContent=game.supply;
  $('objective').textContent=objective();
  const cd=Math.max(0,Math.ceil(game.repairAt-game.elapsed));
  $('repair').dataset.cooling=String(cd>0);
  $('repairCost').textContent=cd?`${cd}s`:REPAIR_COST;
  $('repair').dataset.ready=String(!cd&&game.supply>=REPAIR_COST&&game.units.some(u=>u.team==='blue'&&u.hp>0&&u.hp<u.maxHp));
  const {types,cost}=reinforcementInfo(game),ready=game.supply>=cost;
  $('price').textContent=cost;
  $('manifest').textContent=types.includes('guardian')?'步兵 ×1　重坦 ×1':'步兵 ×2　轻坦 ×1';
  $('reinforce').dataset.ready=String(ready);
  $('reinforce').setAttribute('aria-label',`呼叫增援，${$('manifest').textContent}，消耗 ${cost} 补给`);
  $('follow').classList.toggle('free',view.free>0);
  let tip='';
  if(view.free>0)tip='松手后自动跟随，或点 <span>准星</span> 回到部队';
  else if(game.defense&&game.captures[0].captured)tip=game.defense.lost?'点 <b>回防</b> 或旗圈，阻止敌军夺旗':
    game.defense.nextAt!==null?'注意 <b>红色箭头</b>，敌军将从该方向进攻':'守住 <span>蓝旗</span>，敌军独占 5 秒即失守';
  else if(!commanded&&!game.kills)tip=game.level.mission?'点 <b>黄旗</b> 或 <b>夺旗</b> 标记，驻守 3 秒':'点 <b>红军</b> 集火　·　点 <span>空地</span> 前进';
  else if(ready&&game.reinforcements===0)tip='补给充足，点 <b>呼叫增援</b> 扩充战团';
  else if(!moving&&!fighting&&game.command.mode==='idle'&&t>tipUntil){
    const cp=game.captures.find(c=>!c.captured&&Math.abs(c.z-view.gz)<13);
    tip=cp?'点 <b>黄旗</b> 占领补给点，驻守 3 秒':canAttackBase(game)?'沿公路推进，点击 <b>敌总部</b> 集火':'点击 <b>夺旗</b> 前往下一处据点';
  }
  if($('hint').innerHTML!==tip)$('hint').innerHTML=tip;
  radio.engine(moving&&!game.paused&&!game.gameOver);
}
function tell(message,seconds=1.35){toast.textContent=message;toast.hidden=false;hideToast=t+seconds;}
function events(){
  if(!game.events.length)return;
  for(const e of game.events){
    sparks.emit(e);
    const pan=e.unit?T.MathUtils.clamp((e.unit.x-view.x)/8,-.85,.85):0;
    switch(e.kind){
      case 'shot':
        radio.play(e.unit.type,pan);
        if(!reduced&&e.unit.type==='guardian')view.impact=.067;
        break;
      case 'death':
        radio.play(e.unit.type==='rifle'?'hit':'boom',pan);
        if(e.reward)view.effects.push({unit:e.unit,reward:e.reward,t});
        if(!reduced&&e.unit.type!=='rifle')view.impact=.12;
        break;
      case 'capture':radio.play('capture');tell(`${game.level.mission==='siege'&&canAttackBase(game)?'总部已解锁':'据点已占领'}　补给 +${e.point.value}`);break;
      case 'wave':radio.play('denied');tell(`第 ${e.wave} 波 · ${e.direction}来袭`);break;
      case 'resupply':radio.play('capture');tell(`击退敌军 · 补给 +${e.value}`);break;
      case 'repair':radio.play('capture');tell(`抢修完成 · ${e.units.length} 支部队恢复耐久`);
        for(const u of e.units)view.effects.push({unit:u,t,repair:true});break;
      case 'reinforcement':radio.play('reinforce');tell(`增援抵达　部队 +${e.units.length}`);
        for(const u of e.units)view.effects.push({unit:u,t,ring:true});break;
      case 'collapse':radio.play('collapse');if(!reduced)view.impact=.21;break;
    }
    if(e.kind!=='shot')hudAt=0;
  }
  game.events.length=0;
}
function order(clientX,clientY){
  const rect=canvas.getBoundingClientRect();
  const hit=view.pick(game,clientX-rect.left,clientY-rect.top);
  const result=issueOrder(game,hit.x,hit.z,hit.target);
  if(!result.ok){radio.play('denied');tell(result.reason==='locked'?'先占领全部黄旗，再进攻总部':'无法到达，请点道路或草地');return;}
  commanded=true;view.orderAt=t;view.free=0;tipUntil=t+2.2;
  radio.play(result.mode);toast.hidden=true;updateHUD();
}
function pause(){
  if(mode!=='play'||game.gameOver)return;
  game.paused=true;radio.play('pause');openDialog('pause');
}
function openDialog(kind){
  mode=kind;drag=null;radio.engine(false);modal.hidden=false;toast.hidden=true;
  const pause=kind==='pause',win=kind==='victory',lastLevel=selected===LEVELS.length-1;
  const sec=game.elapsed;
  const {mission}=game.level;
  const victoryText=mission==='capture'?'全部据点已占领。':mission==='defend'?`成功击退 ${game.defense.wave} 波反击。`:'敌方指挥中心已摧毁。';
  if(win){
    cleared.add(game.level.id);
    try{localStorage.setItem(saveKey,JSON.stringify([...cleared]));}catch{/* Keep in-session marks. */}
  }
  $('ribbon').textContent=`${game.level.number}  /  ${game.level.title}`;
  $('result').textContent=pause?'战斗暂停':win?(cleared.size===LEVELS.length?'战役胜利':'任务完成'):game.flagLost?'据点失守':'全队覆没';
  $('info').textContent=pause?`${game.level.operation}。抢修消耗 30 补给，全队恢复 35% 耐久，冷却 15 秒。`:win?victoryText:
    game.flagLost?'不要追得太远，敌军独占旗圈 5 秒就会夺走据点。':'先拿下黄旗据点，补充装甲部队再推进。';
  $('report').innerHTML=`<span><b>${pad(sec/60)}:${pad(sec%60)}</b>用时</span><span><b>${game.kills}</b>击败</span><span><b>${game.captures.filter(c=>c.captured).length}/${game.captures.length}</b>据点</span><span><b>${game.reinforcements}</b>增援</span>`;
  $('primary').innerHTML=pause?'<span>继续战斗</span><b>→</b>':win&&!lastLevel?`<span>下一关 · ${LEVELS[selected+1].title}</span><b>→</b>`:'<span>再次出击</span><b>↻</b>';
  $('restart').hidden=!pause&&(!win||lastLevel);
  if(!pause)radio.play(kind);
}
function bind(){
  app.addEventListener('pointerdown',()=>radio.unlock(),true);
  $('sound').onclick=()=>{
    muted=!muted;radio.mute(muted);if(!muted)radio.play('select');
    $('sound').setAttribute('aria-pressed',String(!muted));$('sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');
  };
  $('launch').onclick=()=>{radio.play('select');load(selected,true);};
  $('pause').onclick=pause;
  $('primary').onclick=()=>{
    radio.play('select');
    if(mode==='pause'){game.paused=false;mode='play';modal.hidden=true;last=0;view.free=0;updateHUD();}
    else load(mode==='victory'&&selected<LEVELS.length-1?selected+1:selected,true);
  };
  $('restart').onclick=()=>{radio.play('select');load(selected,true);};
  $('repair').onclick=()=>{
    if(mode!=='play')return;
    const r=repairSquad(game);
    if(!r.ok){
      radio.play('denied');
      tell(r.reason==='cooldown'?'抢修冷却中':r.reason==='full'?'全队耐久已满，无需抢修':`抢修还差 ${REPAIR_COST-game.supply} 补给`);
      return;
    }
    events();updateHUD();
  };
  $('back').onclick=()=>{radio.play('select');load(selected,false);};
  $('follow').onclick=()=>{if(mode!=='play')return;view.free=0;view.focus(game,false,t,0,true);radio.play('select');updateHUD();};
  $('reinforce').onclick=()=>{
    if(mode!=='play')return;
    const r=callReinforcements(game);
    if(!r.ok){radio.play('denied');tell(r.reason==='supply'?`还差 ${r.cost-game.supply} 补给，击敌或占旗获取`:'附近无空位，请移至开阔地');return;}
    events();updateHUD();
  };
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='play'||drag||!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,prevX:e.clientX,prevY:e.clientY,id:e.pointerId,pan:false};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.pan&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9)return;
    drag.pan=true;view.drag(e.clientX-drag.prevX,e.clientY-drag.prevY,game.level);drag.prevX=e.clientX;drag.prevY=e.clientY;
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.pan)view.free=1.65;
    else if(mode==='play'&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9)order(e.clientX,e.clientY);
    drag=null;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  canvas.oncontextmenu=e=>e.preventDefault();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();last=0;});
  new ResizeObserver(()=>{view.resize();dirty=true;}).observe(app);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();});
  canvas.addEventListener('webglcontextrestored',()=>{dirty=true;});
}
function render(dt){
  const preview=mode==='select';
  if(!preview&&mode!=='play'&&mode!=='ending'&&!dirty)return;
  if(mode==='play'){
    updateGame(game,dt);events();
    if(game.gameOver){
      mode='ending';drag=null;view.free=0;radio.engine(false);ui.hidden=true;
      for(const u of game.units){u.moving=false;u.hitFlash=0;u.recoil=0;}
    }else if(t>=hudAt)updateHUD();
  }
  if(mode==='ending'){
    ending+=dt;
    if(ending>=(game.outcome==='victory'?2.03:1.17))openDialog(game.outcome);
  }
  if(!toast.hidden&&t>=hideToast)toast.hidden=true;
  view.focus(game,preview,reduced&&preview?0:t,dt);
  world.draw(t,game,ending);view.units(game,preview);troops.draw(game.units,t);sparks.draw(dt,game.units);
  renderer.render(scene,view.camera);view.drawMarks(game,t,preview);dirty=false;
}
function frame(now){
  const delta=last?(now-last)/1000:0;
  if(mode==='select'&&last&&delta<.032&&!dirty){requestAnimationFrame(frame);return;}
  last=now;
  const dt=Math.min(.15,Math.max(0,delta));if(!game.paused)t+=dt;
  try{render(dt);}catch(error){fail(error);return;}
  if(mode==='play'&&delta>0){
    frames++;frameTime+=delta;
    if(frameTime>=1.5){
      fps=Math.round(frames/frameTime);frames=frameTime=0;
      slow=fps<43?slow+1:0;
      if(slow>=2&&view.quality>.79){view.quality=.78;view.resize();slow=0;}
    }
  }
  requestAnimationFrame(frame);
}
function fail(error){
  console.error(error);$('fatal').hidden=false;$('why').textContent='请使用支持 WebGL 2 的新版浏览器，并检查硬件加速是否开启。';
}
try{
  renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false});
  scene=new T.Scene();scene.background=new T.Color('#507444');
  view=new View(app,renderer,$('marks'),scene);troops=new Troops(scene);sparks=new Sparks(scene);
  choices=decorate(LEVELS,i=>{if(i!==selected)load(i,false);radio.play('select');});
  bind();load(0,false);requestAnimationFrame(frame);
  // Read-only QA probe. No commands or game state changes are exposed.
  if(new URLSearchParams(location.search).has('inspect'))window.brigade=()=>({
    ...simulationSnapshot(game),mode,order:game.command.mode,orderTick:game.command.tick,target:game.command.target,
    base:view.point(game.level.base,1.5),edge:view.edge,free:view.free,camera:[view.cx,view.cz],
    units:game.units.map(u=>({id:u.id,type:u.type,team:u.team,hp:u.hp,screen:view.point(u,.56),x:u.x,z:u.z})),
    points:game.captures.map(c=>({...c,screen:view.point(c,.5)})),fps,render:{...renderer.info.render},memory:{...renderer.info.memory}
  });
}catch(error){fail(error);}
