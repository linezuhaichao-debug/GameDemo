import {nearest} from '../bot.js';
import {cx,cz,HOMES} from '../town.js';
import {rewardedVideo} from './rewarded.js';

/**
 * 仅在断线结算时查询。出生点被对方占领后，在当前实际拥有的格子中找离出生点最近的一个。
 * @param {import('../game.js').Match} match 当前对局。
 * @returns {number} 可复活地块下标，不可用时返回 -1。
 */
export function homeForRevive(match){
  const p=match.me;
  if(!match.done||match.reason!=='cut'||match.clock<=0||p.alive||p.revived||!p.area)return -1;
  return nearest(match,p,...HOMES[p.id-1]);
}

/**
 * 只恢复本次被切线的角色，不重置地图、敌人、倒计时和物品归属。
 * @param {import('../game.js').Match} match 当前对局。
 * @param {object} player 看广告前的角色，用于拒绝重开后迟到的回调。
 * @returns {boolean} 是否在原局内完成了唯一一次复活。
 */
export function revive(match,player){
  if(player!==match.me)return false;
  const cell=homeForRevive(match);
  if(cell<0)return false;
  match.clearTrail(player);
  Object.assign(player,{x:cx(cell),z:cz(cell),home:cell,lastSafe:cell,hitBy:0,
    speed:0,steps:0,alive:true,revived:true});
  match.done=false;match.reason='';match.manual=true;
  return true;
}

/**
 * 计算本次打开游戏以来的前台时间，重开不清零，后台停留不计入首分钟。
 * @param {Document} page 游戏文档。
 * @param {()=>number} now 单调时钟，单位毫秒。
 * @returns {()=>number} 当前已累计的前台毫秒数。
 */
export function foregroundClock(page,now){
  let total=0,start=page.hidden?null:now();
  page.addEventListener('visibilitychange',()=>{
    const t=now();
    if(start!==null)total+=t-start;
    start=page.hidden?null:t;
  });
  return ()=>total+(start===null?0:now()-start);
}

/**
 * 在免费重开下方添加自愿观看入口。缺少宿主时与普通离线版一致。
 * @param {object} ui 结算页与画布节点。
 * @param {import('../game.js').Match} match 生命周期内复用的对局实例。
 * @param {()=>void} resume 复活成功后同步画面并等待玩家接管。
 * @returns {()=>void} 每次结算时同步入口可见性。
 */
export function createReviveOffer(ui,match,resume){
  ui.game.dataset.maxDpr='1.5';
  const resize=()=>ui.stage.style.setProperty('--unit',ui.stage.clientWidth/100+'px');
  resize();window.addEventListener('resize',resize);
  const elapsed=foregroundClock(document,()=>performance.now());
  const offer=document.createElement('div');
  offer.id='revival';offer.hidden=true;
  offer.innerHTML=`<button type="button" id="watchAd" aria-describedby="adHelp">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="1.5" y="4" width="21" height="16" rx="4" stroke="currentColor" stroke-width="2.2"/>
      <path d="M10 8.4v7.2l6-3.6Z" fill="currentColor"/>
    </svg><span>看完视频广告复活</span></button>
    <div id="adHelp" role="status"></div>`;
  ui.again.after(offer);
  const button=offer.querySelector('button'),help=offer.querySelector('#adHelp');
  let video=null;
  const allowed=()=>elapsed()>=60000&&typeof window.tap?.createRewardedVideoAd==='function'&&homeForRevive(match)>=0;
  ui.again.addEventListener('click',()=>{
    video?.cancel();offer.hidden=true;
  });
  button.addEventListener('click',async()=>{
    if(offer.hidden||button.disabled||!allowed()||document.hidden)return;
    const player=match.me;
    button.disabled=true;
    help.textContent='正在加载视频广告…';
    if(!video)video=rewardedVideo(window.tap);
    const result=await video.watch();
    if(match.me!==player||offer.hidden)return;
    button.disabled=false;
    if(result==='watched'&&revive(match,player)){
      offer.hidden=true;resume();return;
    }
    help.textContent=result==='skipped'?'未看完视频，未复活，可重新观看':'暂无可用广告，可免费再来一局';
  });
  return ()=>{
    offer.hidden=!allowed();button.disabled=false;
    help.textContent='回到领地，保留分数和剩余时间 · 每局一次';
  };
}
