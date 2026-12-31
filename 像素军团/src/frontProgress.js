import {FRONT,frontLevel,frontNext} from './frontMaps.js';
import {RULES} from './rules.js';

export function prepareFront(s){
  Object.assign(s.nodes.DEPOT,{cleared:true,owner:'blue',firstRewardClaimed:true,bestStars:1});
  s.buildings.workshop.level=s.buildings.training.level=1;
  Object.assign(s.flags,{FRONT_DIRECT:true,MUSTER_CLEAR:true,SNOW_CLEAR:true,FIRST_WIN:true,BUILD_WORKSHOP:true,BUILD_TRAINING:true,
    FIRST_TRAIN:true,CORE_BRIEF:true,FIRST_COLLECT:true});
  for(const type of ['rifle','scout'])
    s.army.push({type,id:'u'+(s.army.length+1),status:'AVAILABLE',lockedBattleId:null});
  Object.assign(s.nodes.BRIDGE,{cleared:true,owner:'blue',firstRewardClaimed:true,bestStars:1});
  s.wallet={alloy:120,energy:90};
  s.frontStars=[];
  return s;
}
export function checkProgress(s){
  const a=s.frontStars??[];
  return Array.isArray(a)&&a.length<=Object.keys(FRONT).length&&(!a.length||s.nodes.BRIDGE.cleared)&&
    a.every(x=>Number.isInteger(x)&&x>=1&&x<=3);
}
export function validFrontResult(id,objectives,win,temporary,count){
  const l=frontLevel(id),def=FRONT[id],flags=objectives?.captures,f=objectives?.front;
  if(!Array.isArray(flags)||flags.length!==l.capture.length||!f||
      typeof objectives.baseDestroyed!=='boolean'||!Number.isInteger(count)||count<1||count>def.cap||
      !Number.isInteger(temporary)||temporary<0||temporary+count>RULES.combatCap)return false;
  for(const [i,c] of flags.entries()){
    const expected=l.capture[i];
    if(!c||c.id!==expected.id||c.kind!==expected.kind||!Number.isFinite(c.progress)||c.progress<0||
       c.progress>1||c.captured!==(c.progress===1))return false;
  }
  const complete=flags.every(c=>c.kind==='supply'||c.captured);
  if(!Number.isInteger(f.cleared)||f.cleared<0||f.cleared>def.waves||f.cleared&&!complete||
     !Number.isInteger(f.baseHp)||f.baseHp<0||f.baseHp>l.baseHp||
     objectives.baseDestroyed!==(l.hasBase&&f.baseHp===0)||!complete&&f.baseHp!==l.baseHp)return false;
  const sources=flags.filter((c,i)=>c.captured&&l.capture[i].value).length+Math.min(f.cleared,Math.max(0,def.waves-1));
  if(!Number.isInteger(f.earned)||f.earned<0||f.earned%RULES.supply||f.earned>sources*RULES.supply||
     !Number.isInteger(f.calls)||f.calls<0||f.calls*RULES.supply>f.earned||
     f.gate!==null&&!l.gates.some(q=>q.type===f.gate)||temporary!==2*(f.calls+Number(f.gate==='army'))||
     (f.gate==='power'?!['ready','active','spent'].includes(f.boost):f.boost!==null)||
     !(l.radio?['waiting','warning','stopped','arrived']:['waiting']).includes(f.radio)||
     !(def.no===19?[null,'西桥','东桥']:[null]).includes(f.route))return false;
  const success=l.hasBase?objectives.baseDestroyed:complete&&(!def.waves||f.cleared===def.waves);
  return win===success;
}
export function validFrontReport(s,r){
  const def=FRONT[r.nodeId];
  if(!def||!s.nodes.BRIDGE.cleared||r.mode!=='manual'||r.duration>def.limit||
    r.win&&s.frontStars?.[def.no-4]<r.stars||def.no>frontNext(s)-Number(r.win)||
    !Number.isInteger(r.originalSurvivors)||r.originalSurvivors<0||r.originalSurvivors>r.originalCount||
    r.reward?.alloy!==(r.firstClear?def.reward.alloy:0)||r.reward?.energy!==(r.firstClear?def.reward.energy:0))return false;
  const stars=r.win?1+Number(r.originalSurvivors/r.originalCount>=.6)+Number(r.duration<=def.suggested):0;
  return r.stars===stars&&validFrontResult(r.nodeId,r.objectives,r.win,r.temporaryUnitCount,r.originalCount);
}
