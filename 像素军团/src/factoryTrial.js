import {FRONT} from './frontMaps.js';
import {validFrontReport,checkProgress} from './frontProgress.js';
import {MUSTER} from './muster.js';
import {validMusterReport,settleMuster} from './musterTrial.js';
import {tick, validateSave} from './campaign.js';
import {trialState,settleTrial} from './snowTrial.js';
import {SNOW,CARD} from './snowline.js';
import {FACTORY,factoryReady} from './factory.js';

// 独立试玩可从首关开始，也可用前两关首胜后的资源快照进入厂区。
export function factoryRequest(){
  const now=Date.now();
  return {nodeId:FACTORY.id,battleId:`${FACTORY.id}-${now}`,startedAt:now,seed:73518,
    types:[...FACTORY.types],unitIds:FACTORY.types.map((_,i)=>'convoy-'+i),mode:'manual'};
}

function validReport(s,r){
  const ids=s.settledBattleIds;
  if(!checkProgress(s))return false;
  if(!ids.length)return r===null&&(s.flags.FRONT_DIRECT&&s.nodes.BRIDGE.cleared&&!s.frontStars?.length||!s.nodes.DEPOT.cleared);
  if(!r||r.battleId!==ids.at(-1)||typeof r.win!=='boolean'||typeof r.firstClear!=='boolean'||
     r.firstClear&&!r.win||!Number.isFinite(r.duration)||r.duration<0)return false;
  if(FRONT[r.nodeId])return validFrontReport(s,r);
  const snow=r.nodeId===SNOW.id,def=snow?SNOW:r.nodeId===MUSTER.id?MUSTER:FACTORY;
  if(r.nodeId!==def.id||r.duration>def.limit||r.reward?.alloy!==(r.firstClear?def.reward.alloy:0)||
     r.reward?.energy!==(r.firstClear?def.reward.energy:0))return false;
  if(def===MUSTER)return validMusterReport(s,r);
  const a=snow?r.snow:r.factory;
  const start=def.cap;
  if(!snow&&r.originalCount!==start)return false;
  if(!a||![a.remaining,a.peak,r.kills,r.temporaryUnitCount].every(n=>Number.isSafeInteger(n)&&n>=0)||
     a.remaining>a.peak||a.peak>start+r.temporaryUnitCount)return false;
  if(snow)return !!a.earned&&(!r.win||s.flags.SNOW_CLEAR&&a.gateDestroyed);
  const recruits=a.cardUnits??0;
  return s.flags.SNOW_CLEAR&&Number.isSafeInteger(recruits)&&recruits>=0&&a.trained+recruits===r.temporaryUnitCount&&Number.isSafeInteger(a.boxes)&&a.boxes>=0&&
    Number.isInteger(a.cleared)&&a.cleared>=0&&a.cleared<=3&&
    (!r.win||s.nodes.DEPOT.cleared&&a.cleared===3&&a.workshop&&a.training&&r.objectives?.baseDestroyed);
}

export function factoryState(raw,reduced,startAt=1){
  if(!raw){
    const s=trialState(null,reduced);
    s.opening=true;
    if(startAt>=2){
      s.flags.MUSTER_CLEAR=true;
      s.wallet.alloy+=MUSTER.reward.alloy;s.wallet.energy+=MUSTER.reward.energy;
    }
    if(startAt>=3){
      s.flags.SNOW_CLEAR=true;
      s.wallet.alloy+=SNOW.reward.alloy;s.wallet.energy+=SNOW.reward.energy;
    }
    return s;
  }
  const s=JSON.parse(raw);
  if(!s?.opening||!s.trial)throw Error('新手战役记录无效');
  if(s.schemaVersion!==3||s.flags.SNOW_CLEAR&&!s.flags.MUSTER_CLEAR||
    s.nodes.BRIDGE.cleared&&!s.flags.FIRST_TRAIN)throw Error('战役存档无效');
  // 关内没有永久部队锁定，不恢复生产周期、在途金箱或未结算的战斗。
  const deployed=s.active&&FRONT[s.active.nodeId];
  if(s.active&&!deployed&&![SNOW.id,FACTORY.id,MUSTER.id].includes(s.active.nodeId))throw Error('出征记录无效');
  if(deployed){
    validateSave(s,validReport);
    for(const u of s.army)if(u.status==='DEPLOYED'){u.status='AVAILABLE';u.lockedBattleId=null;}
  }
  s.active=null;
  validateSave(s,validReport);
  if(s.nodes.DEPOT.cleared&&!s.flags.SNOW_CLEAR)throw Error('缺少雪线进度');
  tick(s);
  return s;
}

export function settleFactory(s,result,g){
  const id=result?.battleId;
  if(!s.opening||!s.active||s.active.battleId!==id||g.battleId!==id||!g.gameOver||
     g.nodeId!==s.active.nodeId||s.settledBattleIds.includes(id))return {ok:false,reason:'出征记录不一致'};
  if(g.nodeId===MUSTER.id){
    const outcome=settleMuster(s,result,g);
    if(outcome.ok&&s.nodes.DEPOT.cleared)tick(s);
    return outcome;
  }
  if(!s.flags.MUSTER_CLEAR)return {ok:false,reason:'请先通过一人成军'};
  if(g.nodeId===SNOW.id){
    const outcome=settleTrial(s,result,g);
    if(outcome.ok)s.settledBattleIds.push(id);
    return outcome;
  }
  const f=g.factory,a=result.factory,win=g.baseDestroyed&&g.baseHp===0&&factoryReady(f);
  const blue=g.units.filter(u=>u.team==='blue');
  const taken=f.drops.filter(c=>c.taken);
  const recruits=taken.reduce((sum,c)=>sum+CARD[c.type],0);
  if(!s.flags.SNOW_CLEAR||g.nodeId!==FACTORY.id||!a||result.win!==win||win!==(g.outcome==='victory')||
     result.objectives?.baseDestroyed!==g.baseDestroyed||a.cleared!==f.barriers.filter(b=>!b.hp).length||
     a.workshop!==(f.sites[0].state==='running')||a.training!==(f.sites[1].state==='running')||
      a.cards!==taken.length||a.cardUnits!==recruits||f.cardUnits!==recruits||
      a.shots!==f.shots||a.splashHits!==f.splashHits||
      a.boxes!==f.boxes||a.trained!==f.trained||a.trained+recruits!==result.temporaryUnitCount||
      a.delivered!==f.delivered||a.wave!==f.wave||a.waveKills!==f.waveKills||
      f.stock+f.trained+Number(!!f.shipment)!==f.boxes||f.delivered!==f.trained+Number(!!f.shipment&&f.shipment.arrival<=g.ticks)||
      f.waveKills!==g.units.filter(u=>u.wave&&u.hp===0).length||
      recruits!==blue.filter(u=>u.cardId).length||a.trained!==blue.filter(u=>u.temporary&&!u.cardId).length||a.remaining!==blue.filter(u=>u.hp>0).length||
     a.peak!==f.peak||a.remaining>a.peak||result.kills!==g.kills||result.duration!==g.elapsed)
    return {ok:false,reason:'厂区战报不一致'};
  const node=s.nodes.DEPOT,firstClear=win&&!node.firstRewardClaimed;
  const reward=firstClear?{...FACTORY.reward}:{alloy:0,energy:0};
  if(firstClear){
    Object.assign(node,{cleared:true,owner:'blue',firstRewardClaimed:true,bestStars:1});
    s.flags.FIRST_WIN=true;
    s.wallet.alloy+=reward.alloy;s.wallet.energy+=reward.energy;
  }
  s.active=null;s.settledBattleIds.push(id);
  const report=s.lastReport={...result,nodeId:FACTORY.id,originalCount:g.originalCount,mode:'manual',firstClear,reward};
  return {ok:true,report};
}
