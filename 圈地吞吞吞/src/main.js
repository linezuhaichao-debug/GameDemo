import {Match} from './game.js';
import {STEP,XP,NAMES} from './town.js';
import {World} from './world.js';
import {SoundKit} from './audio.js';
import {Feedback,logo} from './feedback.js';
import {svgIcons} from './icons.js';
import {bindDisplay} from './display.js';
import {createReviveOffer} from './taptap/revive.js';

const ui=Object.create(null);
for(const el of document.querySelectorAll('[id]'))ui[el.id]=el;
ui.retry.addEventListener('click',()=>window.location.reload());
for(const icon of document.querySelectorAll('[data-icon]'))icon.innerHTML=svgIcons[icon.dataset.icon];
const audio=new SoundKit();
const feedback=new Feedback(ui,audio,announce);
const match=new Match(event);
// 只有 TapTap 出包时才编译广告入口，源站预览及其他渠道不依赖宿主。
const offerRevive=import.meta.tapPlay?createReviveOffer(ui,match,resumeRound):null;
let waitingForAim=false;
const expires={combo:0,upgrade:0,toast:0},messageTime={combo:1.06,upgrade:1.83,toast:1.18};
const pad=n=>String(n).padStart(2,'0');
const format=new Intl.NumberFormat('zh-CN');
const knob=ui.stick.firstElementChild;
const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
const keys=new Set();
let world,state='title',muted=false,active=null,anchorX=0,anchorY=0;
let wake,remaining=0,gameOverAt=Infinity,lastStep=0,warning=-1,visibleScore=0,prevLevel=0,prevXP=-1;
let budget=0,elapsed=0,frames=0,roundIndex=0;
function text(el,value){if(el.textContent!==value)el.textContent=value;}
function announce(key,str){
  expires[key]=world.now+messageTime[key];
  const el=ui[key];text(el,str);el.classList.add('show');
  if(key==='combo'&&el.animate&&!world.reduced)el.animate([{scale:1.2},{scale:1}],{duration:155});
}
function setSound(on){
  muted=!on;audio.mute(muted);
  ui.sound.innerHTML=on?svgIcons.soundOn:svgIcons.soundOff;
  ui.sound.setAttribute('aria-pressed',String(on));ui.sound.setAttribute('aria-label',on?'关闭音效':'开启音效');
}
function toggle(){audio.unlock();setSound(muted);if(!muted)audio.step(false);}
function event(kind,p,info){
  if(kind==='capture'){
    world.capture(p,info);
    if(p===match.me&&info.change.newly>3){
      audio.capture(info.loot.length);
      if(!info.loot.length&&info.change.newly>16)announce('toast',`圈地成功  +${info.change.newly} 格`);
    }
  } else if(kind==='cut') {
    world.cut(p);
    if(p===match.me){audio.hit();feedback.hit=world.now;}
    else if(info===match.me){audio.capture(8);announce('toast',`淘汰${p.name}  +250`);}
  } else if(kind==='end'){
    gameOverAt=world.now+(info==='time'?.18:.58); release();
    if(info==='time')audio.finish();else audio.lose();
  }
}
function start(){
  if(!wake||!ui.error.hidden||state==='play')return;
  audio.unlock();audio.reset();if(!muted)audio.start();
  match.reset(51+roundIndex++*223);feedback.reset();world.reset();
  remaining=visibleScore=prevLevel=lastStep=0;prevXP=warning=-1;gameOverAt=Infinity;
  state=ui.stage.dataset.state='play';
  for(const name in expires){expires[name]=0;ui[name].classList.remove('show');}
  ui.sound.hidden=false;ui.game.focus({preventScroll:true});
  hud(0);world.render(0,false);wake();
}
function finish(){
  state=ui.stage.dataset.state='end';
  const p=match.me, by=NAMES[Math.abs(p.hitBy)];
  if(match.reason==='time'){
    text(ui.headline,'时间到！');
    text(ui.why,`成功圈地 ${p.loops} 次，淘汰 ${p.kills} 个对手`);
  }else if(match.reason==='lost'){
    text(ui.headline,'领地失守！');text(ui.why,`${by}夺走了你最后一块领地`);
  }else{
    text(ui.headline,'轨迹被切断！');text(ui.why,`${by}碰到了你的线，下次早点回家！`);
  }
  text(ui.finalScore,format.format(p.score));text(ui.finalLevel,'Lv.'+p.level);
  text(ui.finalCount,String(p.count));text(ui.finalArea,match.percent().toFixed(2)+'%');
  ui.finalArea.title=p.area+' 格';ui.again.focus({preventScroll:true});ui.sound.hidden=true;
  if(import.meta.tapPlay)offerRevive();
}
/**
 * 复活后将镜头直接移回领地。新方向输入前冻结对局，视频播放与等待均不消耗时间。
 * @returns {void}
 */
function resumeRound(){
  release();audio.reset();feedback.reset();
  gameOverAt=Infinity;remaining=0;lastStep=match.time;visibleScore=match.me.score;
  for(const name in expires){expires[name]=0;ui[name].classList.remove('show');}
  waitingForAim=true;state=ui.stage.dataset.state='play';
  ui.sound.hidden=false;ui.game.focus({preventScroll:true});
  world.view(1,false);hud(0);text(ui.hint,'已复活 · 拖动继续');
  wake();
}
/**
 * 复活后第一笔从静止状态出发，直接采用新的输入方向，不沿出局前的朝向滑出领地。
 * @returns {void}
 */
function continueAfterAim(){
  if(waitingForAim){
    waitingForAim=false;match.me.dir=match.me.want;
    audio.unlock();wake();
  }
}
function hud(dt){
  const p=match.me,n=Math.ceil(match.clock);
  text(ui.time,pad(Math.floor(n/60))+':'+pad(n%60));ui.timer.classList.toggle('low',n<=15);
  if(p.score!==visibleScore){
    visibleScore=Math.min(p.score,visibleScore+Math.max(1,Math.ceil((p.score-visibleScore)*dt*6)));
  }
  text(ui.score,format.format(visibleScore));text(ui.area,match.percent().toFixed(1)+'%');
  if(p.xp!==prevXP||p.level!==prevLevel){
    const xp=p.xp-XP[p.level],max=XP[p.level+1]-XP[p.level];
    text(ui.level,'Lv.'+p.level);text(ui.progress,max?`${xp} / ${max} XP`:'MAX');
    ui.fill.style.width=(max?100*xp/max:100)+'%';prevXP=p.xp;prevLevel=p.level;
  }
  let hint='';
  if(!match.manual && !match.done)hint=p.loops?'在任意位置拖动，接管方向':'首圈示范中 · 拖动即可接管';
  else if(!match.done && p.trail.length && !p.danger && (match.time-p.leftAt>5||!p.loops)) hint='转向蓝色领地，回家收集';
  else if(!p.trail.length && p.loops===1 && match.time-p.lastLoop<4.6)hint='松手继续前进 · 小心对手切线';
  text(ui.hint,hint);
  ui.warning.classList.toggle('show',p.danger&&p.alive);
  if(p.danger && match.time-warning>1.95){warning=match.time;audio.warning();}
  for(const key in expires)if(expires[key] && expires[key]<world.now){ui[key].classList.remove('show');expires[key]=0;}
  if(!match.done&&match.time-lastStep>.265){audio.step(Boolean(p.trail.length));lastStep=match.time;}
}
function release(e){
  if(e&&active!==e.pointerId)return;
  const id=active;active=null;ui.stick.hidden=true;keys.clear();ui.stage.classList.remove('drag');
  if(id!=null&&ui.stage.hasPointerCapture(id))ui.stage.releasePointerCapture(id);
}
function move(e){
  if(e.pointerId!==active)return;
  const dx=e.clientX-anchorX,dy=e.clientY-anchorY,len=Math.hypot(dx,dy);
  if(len<4)return;
  match.steer(dx,dy/world.sin);
  if(import.meta.tapPlay)continueAfterAim();
  // 长拖动时原点跟随拇指滑移；反向不必走回初次按下的位置。
  const d=Math.min(1,33/len);
  anchorX=e.clientX-dx*d;anchorY=e.clientY-dy*d;
  const rect=ui.stage.getBoundingClientRect();
  ui.stick.style.left=anchorX-rect.left+'px';ui.stick.style.top=anchorY-rect.top+'px';
  knob.style.transform=`translate(${dx*d}px,${dy*d}px)`;
}
function down(e){
  if(!ui.error.hidden||state!=='play'||match.done||active!==null||e.button!==0||e.target.closest('button'))return;
  e.preventDefault();if(!muted)audio.unlock();active=e.pointerId;ui.stage.setPointerCapture(active);
  anchorX=e.clientX;anchorY=e.clientY;
  const rect=ui.stage.getBoundingClientRect();
  ui.stick.style.left=anchorX-rect.left+'px';ui.stick.style.top=anchorY-rect.top+'px';
  ui.stick.hidden=false;ui.stage.classList.add('drag');knob.style.transform='none';
}
function key(e){
  if(!ui.error.hidden)return;
  const name=e.key.length===1?e.key.toLowerCase():e.key;
  if(name==='m' && e.type==='keydown'&&!e.repeat){toggle();return;}
  if(state!=='play'||!Object.prototype.hasOwnProperty.call(directions,name))return;
  e.preventDefault();if(e.type==='keydown')keys.add(name);else keys.delete(name);
  let x=0,z=0;for(const k of keys){x+=directions[k][0];z+=directions[k][1];}
  if(x||z){
    match.steer(x,z);
    if(import.meta.tapPlay)continueAfterAim();
  }
}
/**
 * @param {number} dt 前台相邻两帧的间隔（秒），恢复首帧为零。
 * @returns {boolean} 结算面板静止后停止主动绘制。
 */
function frame(dt){
  if(import.meta.tapPlay&&waitingForAim){world.render(0,false);return false;}
  if(state==='play'){
    remaining+=dt;
    while(remaining>=STEP&&!match.done){match.tick();remaining-=STEP;}
    hud(dt);
  }
  // 持续的过高帧耗才降低分辨率，避免偶发卡顿造成画质来回波动。
  if(state==='play'&&dt>0){
    elapsed+=dt;frames++;if(dt>.023)budget++;
    if(elapsed>3){
      if(budget>.32*frames&&world.dpr>1.05){
        world.maxDpr=Math.max(1,world.dpr-.25);
        if(world.resize())feedback.resize(world.w,world.h,world.dpr);
      }
      frames=elapsed=budget=0;
    }
  }
  world.render(dt,state==='title');
  if(match.done&&world.now>=gameOverAt)finish();
  return state!=='end';
}
async function init(){
  ui.stick.hidden=true;setSound(true);
  const fonts=document.fonts&&Promise.all([
    document.fonts.load('278px Playful','圈地吞'),
    document.fonts.load('800 17px TownFace','开始游戏'),
    document.fonts.load('800 17px InterLocal','0123456789')
  ].map(job=>job.catch(()=>null)));
  // 让出一个绘制周期，先展示静态规则和入口，再创建几何体和纹理。
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  world=new World(ui.game,match,feedback);
  ui.play.addEventListener('click',start);ui.again.addEventListener('click',start);ui.sound.addEventListener('click',toggle);
  ui.stage.addEventListener('pointerdown',down);ui.stage.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])ui.stage.addEventListener(name,release);
  ui.stage.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
  document.addEventListener('keydown',key);document.addEventListener('keyup',key);
  window.addEventListener('blur',()=>release());
  await fonts;logo(ui.logo);ui.loading.hidden=true;
  wake=bindDisplay({world,ui,tick:frame,suspend:()=>{release();audio.reset();},redraw:()=>world.render(0,state==='title')});
  ui.play.disabled=false;
  // 可选本地回归指标，只读快照，不提供修改对局的入口。
  if(location.search.includes('stats=1'))window.gameStats=()=>({state,clock:match.clock,alive:match.players.map(p=>p.alive),loops:match.players.map(p=>p.loops),
    count:match.me.count,level:match.me.level,manual:match.manual,x:match.me.x,z:match.me.z,dir:match.me.dir,score:match.me.score,
    lines:match.me.trail.length,danger:match.me.danger,reason:match.reason,dpr:world.dpr,draws:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles});
}
init().catch(error=>{console.error(error);ui.error.hidden=false;});
