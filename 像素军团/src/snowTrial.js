import {fresh} from './campaign.js';
import {SNOW,CARD} from './snowline.js';
import {QUALITY} from './rules.js';

// 雪线试玩有独立的存档位，永远不把关内增员写入常规战役的军团或战报。
export function trialState(raw,reduced){
  const s=fresh();
  s.trial=true;s.settings.reduced=reduced;
  if(!raw)return s;
  const old=JSON.parse(raw);
  if(!old?.trial||typeof old.flags!=='object'||!old.flags)throw Error('雪线试玩记录无效');
  for(const key of ['SNOW_CONTACT','SKIP_HINTS','SNOW_CLEAR'])if(old.flags[key]===true)s.flags[key]=true;
  if(typeof old.settings?.muted==='boolean')s.settings.muted=old.settings.muted;
  if(typeof old.settings?.reduced==='boolean')s.settings.reduced=old.settings.reduced;
  if(Object.hasOwn(QUALITY,old.settings?.quality))s.settings.quality=old.settings.quality;
  if(s.flags.SNOW_CLEAR)giveReward(s);
  s.onMap=s.flags.SNOW_CLEAR&&!old.active;
  return s;
}

export function trialRequest(){
  return {nodeId:SNOW.id,battleId:SNOW.id+'-'+Date.now(),startedAt:Date.now(),seed:73517,
    types:SNOW.types,unitIds:SNOW.types.map((_,i)=>'vanguard-'+i),mode:'manual'};
}
function giveReward(s){
  s.wallet.alloy+=SNOW.reward.alloy;s.wallet.energy+=SNOW.reward.energy;
}

export function settleTrial(s,result,game){
  const stats=result.snow,loot=game.snow.drops;
  if(!s.trial||!s.active||result.battleId!==s.active.battleId||!game.gameOver||
     result.win!==result.objectives.baseDestroyed||result.win&&!stats.gateDestroyed||
     stats.sent>SNOW.redLimit||game.snow.defeated.rifle+game.snow.defeated.scout!==result.kills||result.kills>stats.sent||
     new Set(loot.map(c=>c.id)).size!==loot.length)return {ok:false,reason:'战场结果不一致'};
  for(const type of ['rifle','scout']){
    const expected=Math.floor(game.snow.defeated[type]/CARD.threshold[type]);
    if(loot.filter(c=>c.type===type).length!==expected)return {ok:false,reason:'击败数量与掉落不一致'};
    const total=loot.filter(c=>c.type===type&&c.taken).length*CARD[type];
    if(total!==stats.earned[type])return {ok:false,reason:'援军牌数量不一致'};
  }
  const total=stats.earned.rifle+stats.earned.scout;
  if(total!==result.temporaryUnitCount||stats.remaining!==SNOW.cap+total-stats.lost||
    stats.peak<stats.remaining||stats.peak>SNOW.cap+total)return {ok:false,reason:'增援战报不一致'};
  const firstClear=!!(result.win&&!s.flags.SNOW_CLEAR);
  if(firstClear){giveReward(s);s.flags.SNOW_CLEAR=true;}
  s.active=null;
  const report=s.lastReport={...result,nodeId:SNOW.id,firstClear,mode:'manual',
    reward:firstClear?{...SNOW.reward}:{alloy:0,energy:0}};
  return {ok:true,report};
}
