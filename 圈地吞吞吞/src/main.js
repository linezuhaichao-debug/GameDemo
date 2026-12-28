import {Match} from './game.js';
import {STEP,XP,NAMES,clip} from './town.js';
import {World} from './world.js';
import {SoundKit} from './audio.js';
import {Feedback,logo} from './feedback.js';
import {svgIcons} from './icons.js';

const ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
for(const icon of document.querySelectorAll('[data-icon]'))icon.innerHTML=svgIcons[icon.dataset.icon];
const audio=new SoundKit();
const feedback=new Feedback(ui,audio,announce);
const match=new Match(event);
const expires={combo:0,upgrade:0,toast:0},messageTime={combo:1.06,upgrade:1.83,toast:1.18};
const pad=n=>String(n).padStart(2,'0');
const format=new Intl.NumberFormat('zh-CN');
const knob=ui.stick.firstElementChild;
const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
const keys=new Set();
let world,state='title',muted=false,active=null,anchorX=0,anchorY=0;
let previous=0,remaining=0,gameOverAt=Infinity,lastStep=0,warning=-1,visibleScore=0,prevLevel=0,prevXP=-1;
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
  if(!world||state==='play')return;
  audio.unlock();audio.reset();if(!muted)audio.start();
  match.reset(51+roundIndex++*223);feedback.reset();world.reset();
  remaining=visibleScore=prevLevel=lastStep=0;prevXP=warning=-1;previous=performance.now();gameOverAt=Infinity;
  state=ui.stage.dataset.state='play';
  for(const name in expires){expires[name]=0;ui[name].classList.remove('show');}
  ui.sound.hidden=false;ui.game.focus({preventScroll:true});
  hud(0);world.render(0,false);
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
  // 长拖动时原点跟随拇指滑移；反向不必走回初次按下的位置。
  const d=Math.min(1,33/len);
  anchorX=e.clientX-dx*d;anchorY=e.clientY-dy*d;
  const rect=ui.stage.getBoundingClientRect();
  ui.stick.style.left=anchorX-rect.left+'px';ui.stick.style.top=anchorY-rect.top+'px';
  knob.style.transform=`translate(${dx*d}px,${dy*d}px)`;
}
function down(e){
  if(state!=='play'||match.done||active!==null||e.button!==0||e.target.closest('button'))return;
  e.preventDefault();if(!muted)audio.unlock();active=e.pointerId;ui.stage.setPointerCapture(active);
  anchorX=e.clientX;anchorY=e.clientY;
  const rect=ui.stage.getBoundingClientRect();
  ui.stick.style.left=anchorX-rect.left+'px';ui.stick.style.top=anchorY-rect.top+'px';
  ui.stick.hidden=false;ui.stage.classList.add('drag');knob.style.transform='none';
}
function key(e){
  const name=e.key.length===1?e.key.toLowerCase():e.key;
  if(name==='m' && e.type==='keydown'&&!e.repeat){toggle();return;}
  if(state!=='play'||!Object.hasOwn(directions,name))return;
  e.preventDefault();if(e.type==='keydown')keys.add(name);else keys.delete(name);
  let x=0,z=0;for(const k of keys){x+=directions[k][0];z+=directions[k][1];}
  if(x||z)match.steer(x,z);
}
function resize(){world.resize();feedback.resize(world.w,world.h,world.dpr);}
function frame(stamp){
  const dt=clip((stamp-previous)/1000,0,.15);previous=stamp;
  if(!document.hidden && state!=='end'){
    if(state==='play'){
      remaining+=dt;
      while(remaining>=STEP&&!match.done){match.tick();remaining-=STEP;}
      hud(dt);
    }
    world.render(dt,state==='title');
    if(match.done&&world.now>=gameOverAt)finish();
    // 持续的过高帧耗才降低分辨率，避免偶发卡顿造成画质来回波动。
    if(state==='play'&&dt>0){
      elapsed+=dt;frames++;if(dt>.023)budget++;
      if(elapsed>3){
        if(budget>.32*frames&&world.dpr>1.05){world.dpr=Math.max(1,world.dpr-.25);world.renderer.setPixelRatio(world.dpr);resize();}
        frames=elapsed=budget=0;
      }
    }
  }
  requestAnimationFrame(frame);
}
async function init(){
  ui.stick.hidden=true;setSound(true);
  const fonts=Promise.allSettled([document.fonts.load('278px Playful','圈地吞'),document.fonts.load('800 17px TownFace','开始游戏'),document.fonts.load('800 17px InterLocal','0123456789')]);
  world=new World(ui.game,match,feedback);resize();
  ui.play.onclick=ui.again.onclick=start;ui.sound.onclick=toggle;
  ui.stage.addEventListener('pointerdown',down);ui.stage.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])ui.stage.addEventListener(name,release);
  ui.stage.oncontextmenu=e=>e.preventDefault();
  document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
  document.addEventListener('keydown',key);document.addEventListener('keyup',key);
  window.addEventListener('blur',()=>release());
  document.addEventListener('visibilitychange',()=>{release();previous=performance.now();if(document.hidden)audio.reset();});
  new ResizeObserver(()=>{resize();if(state==='end')world.render(0);}).observe(ui.stage);
  await fonts;logo(ui.logo);world.render(0,true);
  ui.play.disabled=false;previous=performance.now();requestAnimationFrame(frame);
  // 可选本地回归指标，只读快照，不提供修改对局的入口。
  if(location.search.includes('stats=1'))window.gameStats=()=>({state,clock:match.clock,alive:match.players.map(p=>p.alive),loops:match.players.map(p=>p.loops),
    count:match.me.count,level:match.me.level,manual:match.manual,x:match.me.x,z:match.me.z,dir:match.me.dir,score:match.me.score,
    lines:match.me.trail.length,danger:match.me.danger,reason:match.reason,dpr:world.dpr,draws:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles});
}
init().catch(error=>{console.error(error);ui.error.hidden=false;});
