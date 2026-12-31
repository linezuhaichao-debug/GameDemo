import * as T from 'three';
import './style.css';
import {BUILDINGS, UNIT_TYPES, RULES, QUALITY, power} from './rules.js';
import {dispatch, settle, available, tick, train, build, collect, recommend, inventoryCap} from './campaign.js';
import {Tactical} from './tactical.js';
import {CityScene} from './city.js';
import {RegionScene} from './region.js';
import {paint} from './icons.js';
import {Radio} from './sound.js';
import {renderPanel, nextStep, formation, countsOf} from './panels.js';
import {FRONT,frontNext,CHAPTER_IDS,chapterTitle,chapterStatus,stageId} from './frontMaps.js';
import {prepareFront} from './frontProgress.js';
import {INTRO,nextIntro} from './intro.js';
import {cardHeight} from './snowline.js';
import {factoryState,settleFactory} from './factoryTrial.js';

const $=id=>document.getElementById(id),app=$('app'),field=$('field');
const query=new URLSearchParams(location.search);
const frontStart=query.has('front')||app.dataset.trial==='front';
const direct=['tf01','tf02','tf03'].find(k=>query.has(k)||app.dataset.trial===k);
const SLOT='pixel-legion.'+(frontStart?'front':direct||'campaign')+'.v3';
const radio=new Radio(), scenes={};
const frontline=()=>state.nodes.BRIDGE.cleared;
const chapterIndex=()=>Math.min(6,Math.floor((frontNext(state)-1)/3));
const guided=()=>!!nextIntro(state);
let renderer,tactical,state,layer='',p=null,selection=null,rawBad=null,drag=null,retrySquad=[];
let t=0,last=0,entry=0,hideAt=0,nextUI=0,frames=0,frameTime=0,fps=0,slow=0,loadMs=0,dirty=true;
let storage=true,queued=false,noticeTimer;
const text=(id,value)=>{const el=$(id);if(el.textContent!==String(value))el.textContent=value;};
const reduce=()=>state.settings.reduced;
function notify(value,duration=1950){
  text('status',value);$('status').hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('status').hidden=true,duration);
}
function record(event,data={}){
  state.logs.push({event,at:Date.now(),...data});
  if(state.logs.length>1200)state.logs.splice(0,200);
  queued=true;
}
function save(){
  if(rawBad!==null||!state||!storage)return;
  try{localStorage.setItem(SLOT,JSON.stringify(state));queued=false;}
  catch{storage=false;$('offline').hidden=false;}
}
function flag(name){
  if(!state.flags[name]){state.flags[name]=true;record('tutorial_action_completed',{step:name});save();}
}
function withFlags(run){
  const before={...state.flags},value=run();
  for(const key of Object.keys(state.flags))if(state.flags[key]&&!before[key])record('tutorial_action_completed',{step:key});
  return value;
}
function panel(type,key='',extra={}){
  drag=null;p=type?{type,key,...extra}:null;
  $('dialog').scrollTop=0;renderPanel(state,p);dirty=true;
  if(type)$('status').hidden=true;
}
function refresh(){if(p)renderPanel(state,p);if(layer!=='battle')landHUD();dirty=true;}
function failure(error){
  console.error(error);$('fatal').hidden=false;radio.engine(false);
  if(state&&rawBad===null){record('error',{stage:layer,category:error.name});save();}
}
function resize(){
  tactical.view.resize();
  for(const group of Object.values(scenes))group.model.resize(app.clientWidth,app.clientHeight);
  dirty=true;
}
function preferences(){
  const q=state.settings;
  radio.mute(q.muted);app.dataset.reduced=String(q.reduced);
  $('mute').setAttribute('aria-pressed',String(!q.muted));$('mute').setAttribute('aria-label',q.muted?'打开音效':'关闭音效');
  tactical.view.quality=QUALITY[q.quality]??1;resize();
}
function download(name,contents){
  const url=URL.createObjectURL(new Blob([contents],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function layerUI(name){
  const battle=name==='battle';app.dataset.screen=layer=name;
  {
    const regular=battle&&FRONT[state.active.nodeId];
    if(battle&&!regular)app.dataset.trial=state.active.nodeId.toLowerCase();
    else if(guided())app.dataset.trial='opening';
    else delete app.dataset.trial;
    const mission=battle&&(regular||INTRO.find(stage=>stage.def.id===state.active.nodeId).def);
    const factory=mission===INTRO[2].def,muster=mission===INTRO[0].def;
    app.dataset.mission=battle?state.active.nodeId:'';
    document.title='像素军团 · '+(battle?(regular?mission.mission:mission.id.slice(2))+' '+mission.name:name==='city'?'前哨基地':'区域图');
    field.setAttribute('aria-label',!battle?'点击地图上的目标':regular?regular.goal:muster?'点击增援门扩军，集火击毁装甲巨墙。':factory?'点击路障集火，解放并建设两座设施，攻破红色堡垒。':'点地行军，点敌人集火，碰到黄圈自动补兵。攻破红色大营。');
  }
  $('battle-hud').hidden=$('pause').hidden=!battle;
  $('wallet').hidden=$('lands').hidden=$('settings').hidden=battle;
  $('status').hidden=$('learning').hidden=true;
  $('top').hidden=false;entry=t;drag=null;last=0;nextUI=0;dirty=true;
  frames=frameTime=fps=0;slow=0;
  panel(null);
}
function land(name,quiet=false){
  if(guided())return launchIntro(nextIntro(state));
  const isCity=name==='city';
  if(!scenes[name]){
    const scene=new T.Scene();scene.background=new T.Color(isCity?'#366d64':'#2b879e');
    scene.add(new T.HemisphereLight('#fff5e5','#89a9c0',1.86));
    const light=new T.DirectionalLight('#fff1cf',2);light.position.set(-6,11,4);scene.add(light);
    const model=isCity?new CityScene(scene):new RegionScene(scene);
    model.resize(app.clientWidth,app.clientHeight);scenes[name]={scene,model};
  }
  if(tactical.game)tactical.leave();
  layerUI(name);selection=null;
  if(!quiet){record(isCity?'city_enter':'world_enter');if(!isCity)flag('OPEN_WORLD');}
  $('scene-labels').replaceChildren();
  const pins=isCity?Object.keys(BUILDINGS):CHAPTER_IDS;
  for(const id of pins){
    const button=document.createElement('button');button.className='badge';button.id=`pin-${id}`;
    button.dataset.key=id;button.dataset.action='entity';$('scene-labels').append(button);
  }
  for(const tab of $('tabs').children)tab.setAttribute('aria-selected',String(tab.dataset.action===name));
  text('place-id',isCity?'HOME':'MAP');
  selection=isCity?nextStep(state)[0]:'C'+(chapterIndex()+3);
  text('place-title',isCity?'前哨基地':'战役地图');
  landHUD();drawLand(0);if(!quiet)save();
  if(isCity&&!state.flags.CORE_BRIEF&&!state.flags.SKIP_HINTS){
    notify('两座设施的控制核心已收回。修好它们，前哨就能长期生产和训练。',4400);
    flag('CORE_BRIEF');
  }
}
function landHUD(){
  if(!layer||layer==='battle')return;
  const isCity=layer==='city',now=Date.now();
  const army=state.army.filter(u=>u.status!=='RESERVED');
  text('alloy',state.wallet.alloy);text('energy',state.wallet.energy);text('power',power(army.map(u=>u.type)));
  text('place-state',isCity?`Lv.${state.buildings.hq.level}  ·  ${available(state).length} 队待命`:`已通过 ${3+Math.floor((frontNext(state)-4)/3)}/9`);
  const [id,tip]=nextStep(state);
  text('next-title',tip);
  for(const pin of $('scene-labels').children){
    const key=pin.dataset.key;let title,subtitle,kind,art;
    if(isCity){
      title=BUILDINGS[key].name;const b=state.buildings[key];
      kind=b.endAt?'busy':key===id?'ready':b.level?'owned':'locked';art=b.endAt?'tools':key==='hq'?'city':key==='training'?'helmet':'alloy';
      subtitle=b.endAt?`施工 ${Math.ceil((b.endAt-now)/1000)}s`:!b.level?state.nodes.DEPOT.cleared?'待修复':'未解锁':key==='workshop'?`合金 ${b.storedAlloy}/${RULES.capacity}`:key==='training'?(state.training?`训练 ${Math.ceil((state.training.endAt-now)/1000)}s`:'可训练'):`Lv.${b.level}`;
    }else{
      const major=Number(key.slice(1)),c=chapterStatus(state,major);
      title=major+' '+chapterTitle(major);
      kind=c.locked?'locked':c.done?'owned':'ready';
      art=c.locked?'lock':c.done?'flag':'scope';
      subtitle=c.locked?(major===4?'完成首次训练':'通过第 '+(major-1)+' 关'):c.done?'已通关 · 重玩':c.stage.mission+' '+c.stage.name;
    }
    const signature=kind+title+subtitle;
    if(pin.dataset.stamp!==signature){pin.dataset.stamp=signature;pin.dataset.kind=kind;pin.innerHTML=`<span><i data-icon="${art}"></i>${title}</span><small>${subtitle}</small>`;paint(pin);}
  }
  nextUI=t+.18;
}
function drawLand(dt){
  const {model,scene}=scenes[layer];
  model.draw(state,t,dt,{now:Date.now(),reduce:reduce(),selected:selection,entry:t-entry});
  renderer.render(scene,model.camera);
  for(const q of model.anchors()){
    const button=$(`pin-${q.id}`);if(!button)continue;
    const x=T.MathUtils.clamp(Math.round(q.x),50,app.clientWidth-50),y=Math.round(q.y);
    if(button._x!==x||button._y!==y){button.style.left=x+'px';button.style.top=y+'px';button._x=x;button._y=y;}
  }
}
function updateJobs(now){
  const trainee=state.training?.type;
  if(!trainee&&!state.buildings.hq.endAt&&!state.buildings.training.endAt&&!state.buildings.workshop.endAt&&
    (!state.buildings.workshop.level||now-state.buildings.workshop.updatedAt<60000/RULES.production))return;
  const wasFront=frontline();
  const changes=withFlags(()=>tick(state,now));
  if(!changes.length)return;
  for(const event of changes){
    if(event==='produced')continue;
    if(event==='trained'){
      record('train_completed',{type:trainee});
      if(layer!=='battle'){notify(`${UNIT_TYPES[trainee].name}入列 · 军团 +1`);radio.play('reinforce');}
    }else{
      record('build_completed',{building:event,level:state.buildings[event].level});
      if(layer!=='battle'){notify(BUILDINGS[event].name+(event==='hq'?'已升级':'已修复'));radio.play('capture');}
    }
  }
  if(!wasFront&&frontline()&&layer==='region')land('region',true);
  save();if(layer!=='battle'){landHUD();if(p?.type==='building'&&p.key==='training'&&state.buildings.training.level)panel('army','rifle');}
}
function enterBattle(){
  layerUI('battle');tactical.enter(state.active);
  retrySquad=[...state.active.types];
  const id=state.active.nodeId,stage=INTRO.find(q=>q.def.id===id);
  if(stage)notify('第 '+Number(id.slice(2))+' 关　'+stage.def.name,1650);
}
function launchIntro(stage){
  const next=nextIntro(state);
  if(!stage||state.active)return;
  if(!stage.cleared(state)&&stage!==next)return deny('请先通过「'+next.def.name+'」');
  state.active=stage.request();
  record('dispatch_started',{battleId:state.active.battleId,nodeId:state.active.nodeId});
  enterBattle();
}
function startDispatch(id,types){
  const r=dispatch(state,id,types,Date.now());
  if(!r.ok)return deny(r.reason);
  record('dispatch_started',{battleId:state.active.battleId,nodeId:id,types:[...types],mode:state.active.mode});save();
  enterBattle();
}
function complete(result){
  const req=state.active;
  if(!req)return;
  const regular=FRONT[req.nodeId];
  const committed=withFlags(()=>regular?settle(state,result,Date.now()):settleFactory(state,result,tactical.game));
  if(!committed.ok)throw Error(committed.reason);
  const r=committed.report;
  record('battle_end',{battleId:r.battleId,missionId:r.nodeId,mode:r.mode,result:r.win?'win':'loss',elapsed:r.duration,originalSurvivors:r.originalSurvivors});
  record('settlement_complete',{battleId:r.battleId,nodeId:r.nodeId,firstClear:r.firstClear,resourceDelta:r.reward});
  $('top').hidden=layer==='battle';$('status').hidden=true;save();
  radio.play(r.win?'victory':'defeat');
}
// 在胜利动画完成后切换，原战场已经结算并存档。每次切换重新创建临时部队与战场。
function report(){
  if(p)return;
  const r=state.lastReport,d=FRONT[r.nodeId];
  if(r.win&&!d){
    const next=INTRO[INTRO.findIndex(stage=>stage.def.id===r.nodeId)+1];
    if(next)return launchIntro(next);
    land('city');
    return;
  }
  if(r.win&&d&&d.no%3!==0)return startDispatch(stageId(d.no+1),retrySquad);
  panel('report');
}
function deny(reason){radio.play('denied');notify(reason);}
function entity(id){
  if(state.active||guided())return;
  if(CHAPTER_IDS.includes(id)){
    const major=Number(id.slice(1)),c=chapterStatus(state,major);
    if(c.locked)return deny(major===4?'先修复两座设施并训练一队新兵':'请先通过第 '+(major-1)+' 关');
    selection=id;
    return panel('chapter','',{index:major-3});
  }
  selection=id;
  if(BUILDINGS[id]){
    if(id==='training'&&state.buildings.training.level){
      const n=available(state).length;
      panel('army',n===6?'rifle':n===9?'guardian':'scout');
    }else panel('building',id);
  }
}
function next(){
  if(state.active)return;
  const [id]=nextStep(state),to=BUILDINGS[id]?'city':'region';
  if(to!==layer){land(to);selection=id;return;}
  entity(id);
}
function begin(){
  rawBad=null;
  state=factoryState(null,matchMedia('(prefers-reduced-motion: reduce)').matches,direct?Number(direct.slice(2)):1);
  preferences();
  if(frontStart){prepareFront(state);land('region');panel('chapter','',{index:1});}
  else launchIntro(nextIntro(state));
}
function pause(){
  const g=tactical?.game;if(layer!=='battle'||!g||g.gameOver||p)return;
  g.paused=true;radio.engine(false);radio.play('pause');panel('pause');save();
}
function input(action,key){
  if(action!=='mute'&&action!=='target'&&action!=='pause')radio.play('select');
  switch(action){
    case 'pause':pause();break;
    case 'resume':tactical.game.paused=false;last=0;panel(null);break;
    case 'follow':tactical.follow();break;
    case 'target':tactical.objective(key);break;
    case 'reinforce':tactical.reinforcements();break;
    case 'retreat':panel('retreat');break;
    case 'abandon':panel(null);record('exit_stage',{stage:tactical.game.nodeId});tactical.retreat();break;
    case 'city':case 'region':land(action);break;
    case 'army':entity('training');break;
    case 'entity':entity(key);break;
    case 'chapter':{
      if(!frontline()||state.active)break;
      if(layer!=='region')land('region');
      panel('chapter','',{index:key===''?chapterIndex():Math.min(chapterIndex(),Math.max(0,Number(key)))});break;
    }
    case 'replay-trial':if(frontline())launchIntro(INTRO[Number(key)]);break;
    case 'next':next();break;
    case 'settings':panel('settings');break;
    case 'history':panel('history');break;
    case 'mute':state.settings.muted=!state.settings.muted;preferences();refresh();save();break;
    case 'hints':state.flags.SKIP_HINTS=!state.flags.SKIP_HINTS;refresh();save();break;
    case 'motion':state.settings.reduced=!state.settings.reduced;preferences();refresh();save();break;
    case 'quality':state.settings.quality=({auto:'low',low:'high',high:'auto'})[state.settings.quality];preferences();refresh();save();break;
    case 'export':download('PixelLegion-log.json',JSON.stringify({version:RULES.version,events:state.logs},null,2));break;
    case 'backup':download('PixelLegion-backup.json',rawBad);break;
    case 'reset':panel('reset','',{previous:p.type});break;
    case 'cancel-reset':panel(p.previous);break;
    case 'confirm-reset':begin();break;
    case 'close':{
      if(p?.type==='history'){panel('settings');break;}
      if(p?.type==='settings'&&layer==='battle'){panel('pause');break;}
      selection=null;panel(null);break;
    }
    case 'build':{
      const r=build(state,key);if(!r.ok)return deny(r.reason);
      record('build_started',{building:key});save();panel(null);landHUD();radio.play('move');notify(`${BUILDINGS[key].name} · 施工开始`);break;
    }
    case 'train-more':case 'train-less':{
      if(p?.type!=='army'||state.training)break;
      const next=(p.count??1)+(action==='train-more'?1:-1);
      if(next>=1&&state.army.length+next<=inventoryCap(state)){p.count=next;refresh();}break;
    }
    case 'train':{
      const count=p.count??1;
      const r=train(state,key,Date.now(),count);if(!r.ok)return deny(r.reason);
      record('train_started',{type:key,count});p.count=1;save();refresh();break;
    }
    case 'choose':p.key=key;p.count=1;refresh();break;
    case 'collect':{
      const r=collect(state);if(!r.ok)return deny(r.reason);
      flag('FIRST_COLLECT');
      record('collect',{amount:r.amount});save();panel(null);landHUD();radio.play('capture');notify(`合金 +${r.amount}`);break;
    }
    case 'compose':case 'recommend':{
      const id=key||p.key;
      if(FRONT[id]&&layer==='battle'&&tactical.done)land('region');
      panel('compose',id,{counts:countsOf(recommend(state,id))});break;
    }
    case 'more':case 'less':{
      if(!p?.counts)break;
      const n=p.counts[key]+(action==='more'?1:-1);
      if(n>=0&&n<=available(state).filter(u=>u.type===key).length){p.counts[key]=n;refresh();}break;
    }
    case 'dispatch':startDispatch(key,formation(p.counts));break;
    case 'return':land('city');break;
    case 'retry':{
      const id=state.lastReport.nodeId;
      if(FRONT[id])input('compose',id);
      else launchIntro(INTRO.find(stage=>stage.def.id===id));
      break;
    }
  }
}
function bind(){
  app.addEventListener('pointerdown',()=>radio.unlock(),true);
  app.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');
    if(!b||b.disabled||p&&!$('dialog').contains(b))return;
    if(b.dataset.action==='reinforce'&&b.getAttribute('aria-disabled')==='true'){
      return deny(tactical.game.supply<40?'占领补给点可获得 40 补给':'已满编或正在增援');
    }
    try{input(b.dataset.action,b.dataset.key);}catch(error){failure(error);}
  });
  field.addEventListener('pointerdown',e=>{
    if(drag||p||!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:e.clientX,b:e.clientY,pan:false};field.setPointerCapture(e.pointerId);
    if(layer==='battle'&&!tactical.done){
      const r=field.getBoundingClientRect();
      drag.card=tactical.view.pick(tactical.game,e.clientX-r.left,e.clientY-r.top).card;
    }
  });
  field.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.pan&&Math.hypot(e.clientX-drag.a,e.clientY-drag.b)<9)return;
    drag.pan=true;
    if(layer==='battle'&&!tactical.done)tactical.view.drag(e.clientX-drag.x,e.clientY-drag.y,tactical.game.level);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  function end(e){
    if(!drag||drag.id!==e.pointerId)return;
    const card=drag.card,click=e.type==='pointerup'&&!p&&!drag.pan&&Math.hypot(e.clientX-drag.a,e.clientY-drag.b)<9;drag=null;
    if(!click)return;
    const r=field.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(layer==='battle')tactical.command(card?{card}:tactical.view.pick(tactical.game,x,y));
    else{const id=scenes[layer].model.pick(x,y);if(id)entity(id);}
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(name,end);
  field.oncontextmenu=e=>e.preventDefault();
  window.addEventListener('blur',pause);window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();save();}last=0;});
  field.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();});
  field.addEventListener('webglcontextrestored',()=>{resize();dirty=true;});
  new ResizeObserver(resize).observe(app);
}
function frame(stamp){
  if(document.hidden){last=stamp;requestAnimationFrame(frame);return;}
  const delta=last?Math.min(.18,Math.max(0,(stamp-last)/1000)):0;
  last=stamp;t+=delta;
  try{
    const now=Date.now();
    if(rawBad===null){
      updateJobs(now);
    }
    if(layer==='battle'){
      if(!p||dirty)tactical.draw(p?0:delta,renderer);
    }else if(layer){
      if(t>=nextUI){landHUD();if(p&&['building','army'].includes(p.type))renderPanel(state,p);}
      if(!p||dirty||p.type==='building'||p.type==='army'||state.active)drawLand(delta);
    }
    dirty=false;
    if(!loadMs&&renderer.info.render.calls)loadMs=Math.round(performance.now());
    if(queued&&t>=hideAt){save();hideAt=t+1;}
    if(!p&&delta>0){
      frameTime+=delta;frames++;
      if(frameTime>=1.5){fps=Math.round(frames/frameTime);frameTime=frames=0;
        slow=fps<43?slow+1:0;
        if(slow>1&&state.settings.quality==='auto'&&tactical.view.quality>.8){tactical.view.quality=.78;resize();}
      }
    }
  }catch(e){failure(e);return;}
  requestAnimationFrame(frame);
}
function inspect(){
  const g=tactical.game,v=tactical.view;
  return {screen:layer,panel:p?.type||null,node:g?.nodeId,blue:g?.units.filter(u=>u.team==='blue'&&u.hp>0).length,
    supply:g?.supply,elapsed:g?.elapsed,command:g?.command.mode,target:g?.command.target,tick:g?.command.tick,
    ...(g?.front?{front:{...g.front,hp:g.baseHp,gates:g.level.gates.map(q=>({...q,screen:v.point(q,.3)})),baseScreen:v.point(g.level.base,1)}}:{}),
    ...(g?.muster?{muster:{...g.muster,base:g.baseHp,baseScreen:v.point(g.level.base,1.5)}}:{}),
    ...(g?.factory?{factory:{...g.factory,base:g.baseHp,baseScreen:v.point(g.level.base,1.5),
      cards:g.factory.cards.map(card=>({...card,screen:v.point(card,cardHeight(card,g.elapsed,reduce()))})),
      barriers:g.factory.barriers.map(b=>({...b,screen:v.point(b,.9)})),
      sites:g.factory.sites.map(s=>({...s,screen:v.point(s,.5)}))}}:{}),
    ...(g?.snow?{snow:{gate:g.snow.gate.hp,base:g.baseHp,sent:g.snow.sent,peak:g.snow.peak,
      red:g.snow.sent-g.kills,earned:{...g.snow.earned},defeated:{...g.snow.defeated},runner:g.snow.runner?.id,
      cards:g.snow.cards.map(q=>({id:q.id,type:q.type,x:q.x,z:q.z,ground:v.point(q),screen:v.point(q,cardHeight(q,g.elapsed,reduce()))}))}}:{}),
    free:!!v.free,camera:[v.cx,v.cz],points:g?.captures.map(cp=>({...cp,screen:v.point(cp,.8)})),
    units:g?.units.map(u=>({id:u.id,type:u.type,team:u.team,hp:u.hp,x:u.x,z:u.z,temporary:u.temporary,commander:u.commander,cardId:u.cardId,screen:v.point(u,.56)})),
    fps,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,memory:{...renderer.info.memory},loadMs,
    audio:{context:radio.context?.state??'locked',muted:radio.muted,samples:radio.bank.size},
    state:JSON.parse(JSON.stringify(state))};
}
function boot(){
  renderer=new T.WebGLRenderer({canvas:field,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'});
  paint();tactical=new Tactical(renderer,{radio,record,save,reduce,notify,flag,flags:()=>state.flags,complete,report});bind();
  let raw=null;
  try{
    raw=localStorage.getItem(SLOT);
    if(raw===null){
      // 只清理本游戏旧版的进度键，保留当前版本的其他试玩进度。
      for(const key of ['opening.v1','front.v1','p0.v1','tf01.v1','tf02.v1','tf03.v1','tf01.v2','tf02.v2','tf03.v2'])
        localStorage.removeItem('pixel-legion.'+key);
    }
  }catch{storage=false;$('offline').hidden=false;}
  if(raw===null)begin();
  else{
    try{state=factoryState(raw,matchMedia('(prefers-reduced-motion: reduce)').matches);}catch{rawBad=raw;}
    if(rawBad!==null){state=factoryState(null,false);panel('corrupt');}
    else{
      preferences();
      if(guided())launchIntro(nextIntro(state));
      else if(frontStart){land('region',true);panel('chapter','',{index:chapterIndex()});}
      else land('city',true);
      save();
    }
  }
  if(new URLSearchParams(location.search).has('inspect'))window.legion=inspect;
  requestAnimationFrame(frame);
}
try{boot();}catch(error){failure(error);}
