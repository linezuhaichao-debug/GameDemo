import {GATES,MUSTER} from './muster.js';

export function musterRequest(){
  const now=Date.now();
  return {nodeId:MUSTER.id,battleId:MUSTER.id+'-'+now,startedAt:now,seed:73519,
    types:[...MUSTER.types],unitIds:['pioneer'],mode:'manual'};
}
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function validMusterReport(s,r){
  const a=r.muster;
  if(!a||!Array.isArray(a.history)||
    a.history.length>GATES.length||!r.objectives||r.win!==r.objectives.baseDestroyed||
    ![a.peak,a.remaining,a.siege,r.kills,r.temporaryUnitCount].every(count)||
    a.remaining>a.peak||a.siege>a.peak||r.win&&(!a.siege||!s.flags.MUSTER_CLEAR))return false;
  // 按门序重放增员。伤亡可以减少每种兵的可复制数，绝不能凭空增加。
  let peak=1,remaining=1,total=0,stock={rifle:1};
  for(const [i,h] of a.history.entries()){
    const gate=GATES[i].find(q=>q.id===h?.id);
    if(!gate||!count(h.before)||!h.before||h.before>remaining||!Array.isArray(h.types)||
      h.types.length!==(gate.count??h.before))return false;
    if(gate.type==='double'){
      const next={};
      for(const type of h.types){
        if(!Object.hasOwn(stock,type))return false;
        next[type]=(next[type]??0)+2;
        if(next[type]>stock[type]*2)return false;
      }
      stock=next;
    }else{
      if(h.types.some(t=>t!==gate.type))return false;
      stock[gate.type]=(stock[gate.type]??0)+gate.count;
    }
    remaining=h.before+h.types.length;total+=h.types.length;peak=Math.max(peak,remaining);
  }
  return peak===a.peak&&total===r.temporaryUnitCount&&a.remaining<=remaining;
}

export function settleMuster(s,result,g){
  const m=g.muster,a=result.muster,blue=g.units.filter(u=>u.team==='blue');
  const win=g.baseDestroyed&&g.baseHp===0,firstClear=win&&!s.flags.MUSTER_CLEAR;
  const report={...result,nodeId:MUSTER.id,originalCount:1,mode:'manual',firstClear,
    reward:firstClear?{...MUSTER.reward}:{alloy:0,energy:0}};
  const flags=firstClear?{...s.flags,MUSTER_CLEAR:true}:s.flags;
  if(!m||!a||result.win!==win||win!==(g.outcome==='victory')||result.kills!==g.kills||
     result.duration!==g.elapsed||result.temporaryUnitCount!==blue.length-1||
     a.remaining!==blue.filter(u=>u.hp>0).length||a.peak!==m.peak||a.siege!==m.siege||
     JSON.stringify(a.history)!==JSON.stringify(m.history)||
     !validMusterReport({...s,flags},report)||
     m.history.some(h=>blue.filter(u=>u.gateId===h.id).map(u=>u.type).join()!==h.types.join()))
    return {ok:false,reason:'增援门与攻墙战报不一致'};
  if(firstClear)s.flags.MUSTER_CLEAR=true;
  s.wallet.alloy+=report.reward.alloy;s.wallet.energy+=report.reward.energy;
  s.active=null;s.settledBattleIds.push(result.battleId);s.lastReport=report;
  return {ok:true,report};
}
