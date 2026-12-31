import * as T from 'three';
import { GUIDANCE, NODES, RULES } from './rules.js';
import { LEVELS } from './config.js';
import { createGame, startGame, updateGame, issueOrder, callReinforcements, retreat, battleResult, orderCard } from './simulation.js';
import { SNOW, snowLevel } from './snowline.js';
import { SnowHud } from './snowHud.js';
import { FACTORY, factoryLevel, buildSite } from './factory.js';
import {FRONT,frontLevel} from './frontMaps.js';
import {FrontHud} from './frontHud.js';
import { MUSTER,musterLevel,GATES } from './muster.js';
import { MusterHud } from './musterHud.js';
import { FactoryHud } from './factoryHud.js';
import { Troops } from './troops.js';
import { VoxelWorld } from './world.js';
import { Sparks } from './sparks.js';
import { View } from './view.js';
import { paint } from './icons.js';

const $ = id => document.getElementById(id);
export const timer = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2,'0')).join(':');
const set = (id,text) => {const e=$(id);if(e.textContent!==String(text))e.textContent=text;};

export class Tactical {
  constructor(renderer, bus) {
    this.bus=bus;
    this.scene=new T.Scene();this.scene.background=new T.Color('#4c7947');
    this.view=new View($('app'),renderer,$('marks'),this.scene);
    this.troops=new Troops(this.scene);this.sparks=new Sparks(this.scene);
  }
  enter(request) {
    this.factory?.dispose();
    this.muster?.dispose();
    this.front?.dispose();
    const level=FRONT[request.nodeId]?frontLevel(request.nodeId):request.nodeId===MUSTER.id?musterLevel():request.nodeId===SNOW.id?snowLevel():request.nodeId===FACTORY.id?factoryLevel():LEVELS[NODES[request.nodeId].level];
    if(level!==this.game?.level||this.game?.gameOver){this.world?.dispose();this.world=new VoxelWorld(this.scene,level);}
    const g=this.game=startGame(createGame(level,request));
    this.sparks.reset();this.view.reset(g,false);this.focusId=null;
    this.elapsed=0;this.nextUI=0;this.ending=0;this.done=false;this.lastInput=-10;this.lastTargets='';
    $('targets').replaceChildren();$('learning').hidden=true;$('battle-hud').hidden=false;
    this.snow=g.snow?new SnowHud():null;
    $('snow-hud').hidden=!this.snow;
    $('home-view').hidden=false;
    this.factory=g.factory?new FactoryHud():null;
    this.muster=g.muster?new MusterHud():null;
    this.front=g.front?new FrontHud(g):null;
    set('mission-tag',(level.missionDef??NODES[level.nodeId]).mission);set('mission-name',level.title);
    this.bus.record('battle_enter',{missionId:level.nodeId,battleId:request.battleId,seed:request.seed,unitIds:request.unitIds});
    this.bus.save();this.hud();
  }
  leave(){
    this.front?.dispose();this.front=null;
    this.muster?.dispose();this.muster=null;
    this.factory?.dispose();this.factory=null;
    this.world?.dispose();this.world=null;this.game=null;this.sparks.reset();this.bus.radio.engine(false);
    $('battle-hud').hidden=$('learning').hidden=true;
    this.view.ctx.clearRect(0,0,this.view.w,this.view.h);
  }
  follow(){this.view.free=0;this.view.recentering=true;this.hud();}
  command(hit){
    const g=this.game;
    if(!g||g.paused||g.gameOver)return;
    if(hit.build){
      const r=buildSite(g,hit.build);
      if(!r.ok){this.bus.notify(r.reason);this.bus.radio.play('denied');return;}
      this.bus.record('site_build_started',{id:hit.build,elapsed:g.elapsed});
      this.bus.radio.play('select');this.hud();return;
    }
    if(hit.card){
      if(orderCard(g,hit.card)){
        this.bus.radio.play('move');
        this.lastInput=this.elapsed;this.hud();
      }
      return;
    }
    const result=issueOrder(g,hit.x,hit.z,hit.target??false);
    if(!result.ok){this.bus.notify(result.reason==='blocked'?'路径不可达，请点道路或草地':result.reason);this.bus.radio.play('denied');return;}
    this.lastInput=this.elapsed;this.focusId=hit.cp?.id||hit.target?.id||hit.target||null;
    this.view.orderAt=this.elapsed;this.view.free=0;this.view.recentering=true;
    this.bus.record('command_issued',{battleId:g.battleId,mode:result.mode,x:hit.x,z:hit.z,elapsed:g.elapsed});
    this.bus.flag(result.mode==='attack'?'FIRST_TARGET':'FIRST_MOVE');
    this.bus.radio.play(result.mode);this.hud();
  }
  objective(id){
    const g=this.game,cp=g.captures.find(c=>c.id===id);
    if(g.muster&&id!=='core'){
      const gate=GATES[g.muster.history.length]?.find(q=>q.id===id);
      if(gate)this.command({...gate,target:id});
      return;
    }
    if(id==='core')return this.command({...g.level.base,target:'enemy-base'});
    if(g.factory){
      if(id.startsWith('build:'))return this.command({build:id.slice(6)});
      const target=g.factory.barriers.find(b=>b.id===id)??g.factory.sites.find(s=>s.id===id);
      if(target)this.command({x:target.x,z:target.z,target:id});
      return;
    }
    if(g.front&&!cp){
      const q=g.level.gates.find(a=>a.id===id)??g.units.find(a=>a.id===id&&a.hp);
      if(q)this.command({...q,target:q.id});return;
    }
    if(cp&&(!cp.captured||g.level.waves))this.command({...cp,target:false,cp});
  }
  reinforcements(){
    const r=callReinforcements(this.game);
    if(!r.ok){this.bus.notify(r.reason==='blocked'?'附近没有可用空地':r.reason);this.bus.radio.play('denied');return;}
    this.events();this.hud();
  }
  retreat(){retreat(this.game);this.game.paused=false;this.finish();}
  events(){
    const g=this.game, {radio,notify,flag,record}=this.bus;
    for(const ev of g.events){
      this.sparks.emit(ev);
      const pan=ev.unit?T.MathUtils.clamp((ev.unit.x-this.view.x)/8,-.85,.85):0;
      if(ev.kind==='shot'){
        radio.play(ev.unit.type==='rocket'?'guardian':ev.unit.type==='heli'?'scout':ev.unit.type,pan);
        if(ev.blast&&!this.bus.reduce())this.view.effects.push({unit:ev.blast,blast:true,t:this.elapsed});
        if(!this.bus.reduce()&&ev.unit.type==='guardian')this.view.impact=.054;
      }else if(ev.kind==='death'){
        radio.play(ev.unit.type==='rifle'?'hit':'boom',pan);
        if(!this.bus.reduce()&&ev.unit.type!=='rifle')this.view.impact=.09;
      }else if(ev.kind==='capture'){
        radio.play('capture');record('capture_completed',{battleId:g.battleId,id:ev.point.id});flag('FIRST_CAPTURE');
        if(!g.gameOver)notify(ev.point.name+'已收复'+(ev.point.value?'　补给 +'+ev.point.value:''));
      }else if(ev.kind==='held'){
        notify('第 '+ev.wave+' 波已击退'+(ev.value?' · 补给 +40':''));radio.play('capture');
      }else if(ev.kind==='wave'||ev.kind==='radio'){
        radio.play('move');if(ev.status==='stopped')notify('联络车已摧毁 · 敌援截断');
        if(ev.status==='arrived')notify('敌军援兵已抵达');
      }else if(ev.kind==='frontGate'){
        if(ev.gate.type==='power')radio.play('capture');
        if(!this.bus.reduce())this.view.effects.push({unit:ev.gate,t:this.elapsed,card:ev.gate.name});
      }else if(ev.kind==='breach'){
        radio.play('boom');if(!this.bus.reduce())this.view.impact=.125;
      }else if(ev.kind==='built'||ev.kind==='liberated'){
        radio.play('capture');record('site_'+ev.kind,{id:ev.site.id,elapsed:g.elapsed});
      }else if(ev.kind==='counterattack'){
        radio.play('boom');record('fortress_wave',{wave:ev.wave,elapsed:g.elapsed});
      }else if(ev.kind==='cross'){
        radio.play('reinforce');record('gate_crossed',{gate:ev.gate.id,before:ev.before,after:ev.after});
        if(!this.bus.reduce()){
          for(const u of ev.units)this.sparks.signal(u,false);
          this.view.effects.push({unit:ev.gate,card:ev.gate.name+'  ·  '+ev.after+' 人',t:this.elapsed});
        }
      }else if(ev.kind==='trained'){
        if(!this.bus.reduce())this.sparks.signal(ev.unit,false);
        radio.play('reinforce');
      }else if(ev.kind==='box'&&g.factory.permit&&g.factory.boxes===FACTORY.permitBoxes){
        radio.play('capture');
      }else if(ev.kind==='reinforcement'&&ev.card){
        radio.play('reinforce');if(g.snow)flag('SNOW_CONTACT');
        record(g.snow?'snow_pickup':'patrol_pickup',{type:ev.card.type,count:ev.units.length,elapsed:g.elapsed});
        if(!this.bus.reduce())this.view.effects.push({unit:ev.card,card:(ev.card.type==='scout'?'坦克 +':'步兵 +')+ev.units.length,t:this.elapsed});
      }else if(ev.kind==='reinforcement'){
        radio.play('reinforce');record('reinforcement_used',{battleId:g.battleId,count:ev.units.length});flag('FIRST_REINFORCE');
        notify('增援抵达　临时部队 +2');
        for(const unit of ev.units)this.view.effects.push({ring:true,unit,t:this.elapsed});
      }else if(ev.kind==='collapse'){radio.play('collapse');if(!this.bus.reduce())this.view.impact=.18;}
      if(ev.kind!=='shot')this.nextUI=0;
    }
    g.events.length=0;
  }
  hud(){
    const g=this.game;if(!g||g.gameOver)return;
    const left=Math.max(0,Math.ceil(g.limit-g.elapsed));
    if(this.snow||this.factory||this.muster){
      (this.snow??this.factory??this.muster).update(g,this.view,this.bus.flags(),timer(left),left);
      $('home-view').classList.toggle('free',!!this.view.free);
      this.bus.radio.engine(!g.paused&&g.units.some(u=>u.team==='blue'&&u.moving));
      this.nextUI=this.elapsed+.09;
      return;
    }
    set('clock',timer(left));$('clock').classList.toggle('warn',left<16);
    const blue=g.units.filter(u=>u.team==='blue'&&u.hp>0),temporary=blue.filter(u=>u.temporary).length;
    set('survivors',blue.length);set('temps',temporary?`含临时 ${temporary}`:'');set('supply',g.supply);
    const full=g.originalCount+g.temporaryUnitCount+2>RULES.combatCap;
    set('manifest',full?'已达出战上限':g.elapsed<g.reinforceAt?'正在集结':'轻装小队＋轻型车');
    const blocked=full||g.supply<RULES.supply||g.elapsed<g.reinforceAt;
    $('reinforce').setAttribute('aria-disabled',String(blocked));
    $('reinforce').setAttribute('aria-label',`呼叫增援，消耗 40 补给。${full?'已满编':`当前 ${g.supply}`}`);
    $('home-view').classList.toggle('free',!!this.view.free);
    const flags=this.bus.flags(),moving=blue.some(u=>u.moving), combat=blue.some(u=>u.state==='engage');
    this.bus.radio.engine(moving&&!g.paused);
    if(this.front){
      this.front.update(g,this.view,this.focusId);this.nextUI=this.elapsed+.09;return;
    }
    const first=g.level.id===0,got=g.captures.filter(p=>p.captured).length;
    const opening=first&&!flags.FIRST_TARGET&&g.kills===0&&!g.command.tick;
    set('objective-copy',first?(got?'夺回物资站信标':'占领林间补给点'):g.level.id===1?'渡河，占领桥镇主控点':got<2?`收复港区据点　${got} / 2`:'摧毁港口核心');
    const targets=g.captures.filter(cp=>!cp.captured&&(!first||got||cp.kind!=='beacon'));
    if(g.level.hasBase&&got===2)targets.push({id:'core',name:'港口核心',kind:'core'});
    const signature=targets.map(cp=>cp.id).join('-');
    if(signature!==this.lastTargets){
      $('targets').replaceChildren();this.lastTargets=signature;
      for(const cp of targets){
        const el=document.createElement('button');el.className='waypoint';el.dataset.action='target';el.dataset.key=cp.id;
        el.innerHTML=`<i data-icon="${cp.kind==='core'?'scope':'flag'}"></i><span>${cp.name}</span> <b>↑</b>`;
        $('targets').append(el);
      }
      paint($('targets'));
    }
    $('targets').hidden=opening;
    for(const el of $('targets').children){
      const cp=g.captures.find(c=>c.id===el.dataset.key)??g.level.base;
      const q=this.view.point(cp);el.classList.toggle('active',el.dataset.key===this.focusId&&g.command.mode!=='idle');
      el.lastChild.textContent=q.y>this.view.h*.59?'↓':q.x<0?'↖':q.x>this.view.w?'↗':'↑';
    }
    let text='';
    if(!flags.SKIP_HINTS){
      if(opening)text=GUIDANCE.FIRST_TARGET;
      else if(this.view.free)text='观察模式 · 点准星回到部队';
      else if(!blocked&&!flags.FIRST_REINFORCE)text=GUIDANCE.FIRST_REINFORCE;
      else if(!moving&&!combat&&(this.elapsed-this.lastInput>=GUIDANCE.wait||!g.command.tick)){
        if(first&&!got)text='点右上「补给点」，清场后驻守 2 秒';
        else if(first)text='点「物资站信标」，收复仓库';
        else if(g.level.id===1)text='左桥有补给，也可直取主控点';
        else text=got===2?'防护已解除，点击港口核心':'西港和东港都要收复，顺序不限';
      }
    }
    $('learning').hidden=!text;set('learning',text);this.nextUI=this.elapsed+.09;
  }
  finish(){
    if(this.done)return;
    this.done=true;this.view.free=0;this.bus.radio.engine(false);
    $('battle-hud').hidden=$('learning').hidden=true;
    for(const u of this.game.units){u.moving=false;u.recoil=0;u.hitFlash=0;}
    this.bus.complete(battleResult(this.game));
  }
  draw(dt,renderer){
    const g=this.game;
    if(g.paused)dt=0;
    this.elapsed+=dt;
    if(!g.gameOver){
      updateGame(g,dt);this.events();
      const siege=g.snow&&(g.snow.gate.hitFlash||g.baseFlash);
      if(!g.gameOver&&(siege||this.elapsed>=this.nextUI))this.hud();
    }
    if(g.gameOver){this.finish();this.ending+=dt;}
    const reduced=this.bus.reduce();
    this.view.focus(g,false,this.elapsed,dt,false,reduced?0:this.ending);
    this.view.reduced=reduced;
    const units=this.snow?this.snow.troops(g):g.units;
    this.world.draw(this.elapsed,g,this.ending,reduced);this.view.units(g,false,units);
    this.troops.draw(units,this.elapsed);
    const slowFinish=(this.snow||this.factory||this.muster)&&g.baseDestroyed&&!reduced&&this.ending<.55;
    this.sparks.draw(slowFinish?dt*.58:dt,units);
    renderer.render(this.scene,this.view.camera);this.view.drawMarks(g,this.elapsed,false,units);
    this.front?.draw(g,this.view);
    this.muster?.draw(g,this.view,this.ending);
    this.factory?.draw(g,this.view,this.bus.flags(),this.ending);
    if(this.snow){
      this.snow.clearPickupArea(g,this.view);
      this.snow.drawGuide(g,this.view,this.bus.flags());
    }
    if(this.snow&&g.baseDestroyed)this.snow.celebrate(this.view,g,this.ending);
    if(g.gameOver&&this.ending>=(reduced?.28:g.outcome==='victory'?2.2:.78))this.bus.report();
  }
}
