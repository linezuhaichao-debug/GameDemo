import * as T from 'three';
import './style.css';
import {NODES, ORDER, BUILDINGS, INITIAL, UNIT_TYPES, RULES, QUALITY, power} from './rules.js';
import {fresh, restore, dispatch, settle, available, tick, train, build, collect, lockReason, recommend, inventoryCap} from './campaign.js';
import {Tactical} from './tactical.js';
import {CityScene} from './city.js';
import {RegionScene} from './region.js';
import {paint} from './icons.js';
import {Radio} from './sound.js';
import {renderPanel, nextStep, formation, countsOf} from './panels.js';

const $=id=>document.getElementById(id),app=$('app'),field=$('field');
const SLOT='pixel-legion.p0.v1',radio=new Radio(), scenes={};
let renderer,tactical,state,layer='',p=null,selection=null,rawBad=null,drag=null,retrySquad=[];
let t=0,last=0,entry=0,hideAt=0,nextUI=0,frames=0,frameTime=0,fps=0,slow=0,loadMs=0,dirty=true;
let storage=true,queued=false,noticeTimer;
const text=(id,value)=>{const el=$(id);if(el.textContent!==String(value))el.textContent=value;};
const reduce=()=>state.settings.reduced;
function notify(value){
  text('status',value);$('status').hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('status').hidden=true,1950);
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
  $('battle-hud').hidden=$('pause').hidden=!battle;
  $('wallet').hidden=$('lands').hidden=$('settings').hidden=battle;
  $('status').hidden=$('learning').hidden=true;
  $('top').hidden=false;entry=t;drag=null;last=0;nextUI=0;dirty=true;
  frames=frameTime=fps=0;slow=0;
  panel(null);
}
function land(name,quiet=false){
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
  for(const id of isCity?Object.keys(BUILDINGS):ORDER){
    const button=document.createElement('button');button.className='badge';button.id=`pin-${id}`;
    button.dataset.key=id;button.dataset.action='entity';$('scene-labels').append(button);
  }
  for(const tab of $('tabs').children)tab.setAttribute('aria-selected',String(tab.dataset.action===name));
  text('place-id',isCity?'HOME':'MAP');text('place-title',isCity?'临时前哨':'失联群岛');
  landHUD();drawLand(0);if(!quiet)save();
}
function landHUD(){
  if(!layer||layer==='battle')return;
  const isCity=layer==='city',now=Date.now();
  const army=state.army.filter(u=>u.status!=='RESERVED');
  text('alloy',state.wallet.alloy);text('energy',state.wallet.energy);text('power',power(army.map(u=>u.type)));
  text('place-state',isCity?`Lv.${state.buildings.hq.level}  ·  ${available(state).length} 队待命`:`收复 ${ORDER.filter(k=>state.nodes[k].cleared).length}/5`);
  const active=state.active;
  const [id,tip]=nextStep(state);
  if(active){
    const ms=Math.max(0,now-active.startedAt),auto=active.mode==='auto';
    const phase=!auto?'行军中':ms<4000?'前往货场':ms<6000?'自动交战':'返航中';
    text('next-title',`${NODES[id].name} · ${phase}　${Math.ceil(Math.max(0,(auto?RULES.autoMs:RULES.manualMs)-ms)/1000)}s`);
  }else text('next-title',tip);
  for(const pin of $('scene-labels').children){
    const key=pin.dataset.key;let title,subtitle,kind,art;
    if(isCity){
      title=BUILDINGS[key].name;const b=state.buildings[key];
      kind=b.endAt?'busy':key===id?'ready':b.level?'owned':'locked';art=b.endAt?'tools':key==='hq'?'city':key==='training'?'helmet':'alloy';
      subtitle=b.endAt?`施工 ${Math.ceil((b.endAt-now)/1000)}s`:!b.level?state.nodes.DEPOT.cleared?'待修复':'未解锁':key==='workshop'?`合金 ${b.storedAlloy}/${RULES.capacity}`:key==='training'?(state.training?`训练 ${Math.ceil((state.training.endAt-now)/1000)}s`:'可训练'):`Lv.${b.level}`;
    }else{
      const n=state.nodes[key];title=NODES[key].name;
      const north=key==='NORTH'&&state.nodes.PORT.cleared;
      kind=n.cleared?'owned':active?.nodeId===key?'busy':north||!lockReason(state,key)?'ready':'locked';
      art=kind==='locked'?'lock':n.cleared?'flag':key==='RAILYARD'?'speed':'scope';
      subtitle=key==='HOME'?'返回基地':n.cleared?'已收复':north?'联盟预览':kind==='busy'?'行军中':kind==='locked'?'未开放':key==='RAILYARD'?'自动出征':'可出征';
    }
    const signature=kind+subtitle;
    if(pin.dataset.stamp!==signature){pin.dataset.stamp=signature;pin.dataset.kind=kind;pin.innerHTML=`<span><i data-icon="${art}"></i>${title}</span><small>${subtitle}</small>`;paint(pin);}
  }
  nextUI=t+.18;
}
function drawLand(dt){
  const {model,scene}=scenes[layer],now=Date.now(),a=state.active;
  const progress=a?T.MathUtils.clamp((now-a.startedAt)/(a.mode==='auto'?RULES.autoMs:RULES.manualMs),0,1):0;
  model.draw(state,t,dt,{now,reduce:reduce(),selected:selection,entry:t-entry,progress});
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
  save();if(layer!=='battle'){landHUD();if(p?.type==='building'&&p.key==='training'&&state.buildings.training.level)panel('army','rifle');}
}
function enterBattle(){
  layerUI('battle');tactical.enter(state.active);
  retrySquad=[...state.active.types];
}
function startDispatch(id,types,immediate=false){
  const r=dispatch(state,id,types,Date.now());
  if(!r.ok)return deny(r.reason);
  record('dispatch_started',{battleId:state.active.battleId,nodeId:id,types:[...types],mode:state.active.mode});save();
  if(immediate){enterBattle();return;}
  if(layer!=='region')land('region');else panel(null);
  selection=id;retrySquad=[...types];landHUD();radio.play('move');
}
function complete(result){
  const req=state.active;
  if(!req)return;
  const committed=withFlags(()=>settle(state,result,Date.now()));
  if(!committed.ok)throw Error(committed.reason);
  const r=committed.report;
  record('battle_end',{battleId:r.battleId,missionId:NODES[r.nodeId].mission,mode:r.mode,result:r.win?'win':'loss',elapsed:r.duration,originalSurvivors:r.originalSurvivors});
  if(r.mode==='auto')record('auto_result',{battleId:r.battleId,power:r.power,win:r.win});
  record('settlement_complete',{battleId:r.battleId,nodeId:r.nodeId,firstClear:r.firstClear,resourceDelta:r.reward});
  $('top').hidden=layer==='battle';$('status').hidden=true;save();
  radio.play(r.win?'victory':'defeat');
}
function report(){if(p?.type!=='report')panel('report');}
function deny(reason){radio.play('denied');notify(reason);}
function entity(id){
  selection=id;
  if(BUILDINGS[id]){
    if(id==='training'&&state.buildings.training.level){
      const n=available(state).length;
      panel('army',n===6?'rifle':n===9?'guardian':'scout');
    }else panel('building',id);
  }else if(id==='HOME')land('city');
  else{record('node_selected',{nodeId:id});panel('node',id);}
}
function next(){
  if(state.active){if(layer!=='region')land('region');return;}
  const [id]=nextStep(state),to=BUILDINGS[id]?'city':'region';
  if(to!==layer){land(to);selection=id;return;}
  entity(id);
}
function begin(){
  rawBad=null;state=fresh();state.settings.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  preferences();record('demo_start',{newGame:true});startDispatch('DEPOT',INITIAL,true);
}
function resume(){
  if(!state.nodes.DEPOT.cleared)startDispatch('DEPOT',INITIAL,true);
  else land(state.nodes.PORT.cleared?'region':'city');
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
    case 'continue':resume();break;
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
      record('collect',{amount:r.amount});save();panel(null);landHUD();radio.play('capture');notify(`合金 +${r.amount}`);break;
    }
    case 'compose':case 'recommend':{
      const id=key||p.key;
      if(id==='DEPOT')startDispatch(id,INITIAL);else panel('compose',id,{counts:countsOf(recommend(state,id))});break;
    }
    case 'more':case 'less':{
      if(!p?.counts)break;
      const n=p.counts[key]+(action==='more'?1:-1);
      if(n>=0&&n<=available(state).filter(u=>u.type===key).length){p.counts[key]=n;refresh();}break;
    }
    case 'dispatch':startDispatch(key,formation(p.counts));break;
    case 'return':{
      const id=state.lastReport.nodeId;
      land(id==='DEPOT'||id==='RAILYARD'?'city':'region');
      if(id==='PORT'&&state.nodes.PORT.cleared)notify('北部边境已揭开 · 联盟区域预览');break;
    }
    case 'retry':{
      const id=state.lastReport.nodeId;record('retry',{nodeId:id});
      if(id==='RAILYARD'){land('region');input('compose',id);}
      else startDispatch(id,retrySquad,id==='DEPOT'&&!state.nodes.DEPOT.cleared);break;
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
    const click=e.type==='pointerup'&&!p&&!drag.pan&&Math.hypot(e.clientX-drag.a,e.clientY-drag.b)<9;drag=null;
    if(!click)return;
    const r=field.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(layer==='battle')tactical.command(tactical.view.pick(tactical.game,x,y));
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
      const a=state.active;
      if(a&&layer!=='battle'){
        const elapsed=now-a.startedAt;
        if(a.mode==='auto'&&elapsed>=RULES.autoMs){complete({battleId:a.battleId});land('region');report();}
        else if(a.mode==='manual'&&elapsed>=RULES.manualMs){enterBattle();if(!document.hasFocus())pause();}
      }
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
    free:!!v.free,camera:[v.cx,v.cz],points:g?.captures.map(cp=>({...cp,screen:v.point(cp,.8)})),
    units:g?.units.map(u=>({id:u.id,type:u.type,team:u.team,hp:u.hp,x:u.x,z:u.z,temporary:u.temporary,screen:v.point(u,.56)})),
    fps,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,memory:{...renderer.info.memory},loadMs,
    audio:{context:radio.context?.state??'locked',muted:radio.muted,samples:radio.bank.size},
    state:JSON.parse(JSON.stringify(state))};
}
function boot(){
  renderer=new T.WebGLRenderer({canvas:field,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'});
  paint();tactical=new Tactical(renderer,{radio,record,save,reduce,notify,flag,flags:()=>state.flags,complete,report});bind();
  let raw=null;
  try{raw=localStorage.getItem(SLOT);}catch{storage=false;$('offline').hidden=false;}
  if(raw===null){begin();}
  else{
    try{state=restore(raw);}catch{rawBad=raw;}
    if(rawBad!==null){state=fresh();panel('corrupt');}
    else{
      preferences();const aborted=!!JSON.parse(raw).active;
      record('demo_start',{newGame:false,aborted});land('city',true);panel('continue','',{aborted});save();
    }
  }
  if(new URLSearchParams(location.search).has('inspect'))window.legion=inspect;
  requestAnimationFrame(frame);
}
try{boot();}catch(error){failure(error);}
