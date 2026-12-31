import {SNOW,GATE,cardHeight} from './snowline.js';
import {paint} from './icons.js';
import './snow.css';

const $=id=>document.getElementById(id);
const clamp=(val,min,max)=>Math.max(min,Math.min(val,max));
function set(id,value){
  const el=$(id);
  if(el.textContent!==String(value))el.textContent=value;
}

export class SnowHud{
  constructor(){
    this.counts={blue:SNOW.cap,red:12};
    this.expire={blue:0,red:0};
    this.visible=[];this.grid=new Set();
    this.guide=$('first-drop');this.guide.hidden=true;
    $('snow-hud').hidden=false;
    $('targets').innerHTML='<button class="waypoint" data-action="target" data-key="core"><i data-icon="scope"></i><span>红色大营</span><b>↑</b></button>';
    this.button=$('targets').firstChild;paint(this.button);
    this.follow=$('home-view');this.follow.hidden=false;
    for(const team of ['blue','red'])set(team+'-change','');
  }
  number(team,count,time){
    const delta=count-this.counts[team];
    if(delta){
      this.expire[team]=time+.69;
      set(team+'-change',delta>0?'+'+delta:delta);
    }else if(time>=this.expire[team])set(team+'-change','');
    set(team+'-now',count);this.counts[team]=count;
  }
  update(g,v,flags,clock,left){
    const s=g.snow;
    const blue=SNOW.cap+g.temporaryUnitCount-s.lost,red=s.sent-g.kills;
    const attacking=g.command.target==='enemy-base';
    const guide=!flags.SKIP_HINTS&&!flags.SNOW_CONTACT&&s.cards.length>0;
    this.number('blue',blue,g.elapsed);this.number('red',red,g.elapsed);
    $('blue-share').style.width=(blue/(blue+red)*100)+'%';
    set('snow-clock',clock);$('snow-clock').classList.toggle('warn',left<16);
    const push=s.overtaken||g.elapsed>=9||attacking||v.free;
    $('targets').hidden=!push||(attacking&&!v.free);
    this.button.classList.toggle('active',attacking);
    const loc=v.point(g.level.base,1);
    const arrow=loc.y>v.h*.65?'↓':loc.x<0?'↖':loc.x>v.w?'↗':'↑';
    if(this.button.lastChild.textContent!==arrow)this.button.lastChild.textContent=arrow;
    const label=attacking?(s.gate.hp?'突破关口':'集火大营'):'红色大营';
    const caption=this.button.querySelector('span');
    if(caption.textContent!==label)caption.textContent=label;
    let msg='雪线总攻 · 突破包围';
    if(s.pickup)msg='正在前往黄圈';
    else if(guide)msg='点黄圈，靠近自动拾取';
    else if(v.free&&!flags.SKIP_HINTS)msg='点准星回到部队';
    else if(s.gate.hp<=0&&g.baseHp<g.baseMaxHp)msg='大营耐久  '+Math.ceil(g.baseHp/g.baseMaxHp*100)+'%';
    else if(s.gate.hp>0&&s.gate.hp<s.gate.maxHp)msg='关口耐久  '+Math.ceil(s.gate.hp/s.gate.maxHp*100)+'%';
    else if(g.elapsed<s.until&&(!s.notice.startsWith('兵力反超')||blue>red))msg=s.notice;
    else if(attacking||g.command.target===GATE)msg=s.gate.hp?'向关口推进':'全军集火红色大营';
    else if(!red&&push)msg=flags.SKIP_HINTS?'攻破红色大营':'点「红色大营」进攻';
    else if(s.sent===SNOW.redLimit)msg='敌援已尽，进攻大营';
    else if(push)msg='攻破红色大营';
    else if(s.cards.length)msg='蓝军碰到黄圈自动增援';
    else if(g.kills)msg='突围 · 击敌获取援军';
    set('snow-message',msg);
  }
  // 只合并拥挤的步兵模型。人数、位置、弹道、伤害与拾取仍逐单位计算。
  troops(g){
    const n=SNOW.cap+g.temporaryUnitCount-g.snow.lost;
    if(n<=42)return g.units;
    const result=this.visible,grid=this.grid;
    result.length=0;grid.clear();
    const cell=n>95?.97:.81;
    for(const u of g.units){
      if(u.hp<=0)continue;
      if(u.team==='blue'&&u.type==='rifle'){
        const key=Math.round(u.z/cell)*128+Math.round(u.x/cell);
        if(grid.has(key)&&g.elapsed-(u.arrived??-1)>.45)continue;
        grid.add(key);
      }
      result.push(u);
    }
    return result;
  }
  clearPickupArea(g,v){
    // 镜头已经跟随部队时，左下角的准星临时让开经过的落牌。自由拖动仍能随时回中。
    let hidden=false;
    if(!v.free)for(const card of g.snow.cards){
      const q=v.point(card,cardHeight(card,g.elapsed,v.reduced));
      if(q.x>-1.15*v.pp&&q.x<v.w*.28&&q.y>v.h*.95-v.w*.22&&q.y<v.h+.92*v.pp){
        hidden=true;break;
      }
    }
    if(this.follow.hidden!==hidden)this.follow.hidden=hidden;
  }
  drawGuide(g,v,flags){
    const el=this.guide,card=g.snow.cards[0];
    if(!card||g.gameOver||flags.SKIP_HINTS||flags.SNOW_CONTACT||g.snow.pickup){el.hidden=true;return;}
    const pt=v.point(card,cardHeight(card,g.elapsed,v.reduced));
    if(pt.x<0||pt.x>v.w||pt.y<0||pt.y>v.h){el.hidden=true;return;}
    const tank=card.type==='scout';
    if(el.dataset.type!==card.type){
      el.innerHTML=tank?'<i data-icon="scout"></i><strong>+2</strong> 坦克':'<i data-icon="helmet"></i><strong>+4</strong> 步兵';
      el.dataset.type=card.type;paint(el);
    }
    const dir=pt.y>v.w*.58?1:-1;
    const x=clamp(pt.x-v.w*.145,v.w*.196,v.w*.804),y=pt.y-dir*v.w*.405;
    el.hidden=false;el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
    const c=v.ctx,ex=pt.x+(x<pt.x?-1:1)*v.pp*.22,ey=pt.y-dir*v.pp*.54;
    c.save();
    c.lineJoin=c.lineCap='round';
    for(const [line,width] of [['#653911',5],['#ffe780',2.6]]){
      c.strokeStyle=line;c.lineWidth=width;
      c.setLineDash([4,6]);c.beginPath();c.moveTo(x,y+dir*v.w*.052);
      c.bezierCurveTo(x,y+dir*v.w*.26,ex-(ex-x)*.86,ey-dir*v.w*.118,ex,ey);c.stroke();
      c.setLineDash([]);c.beginPath();c.moveTo(ex-11,ey-dir*6);c.lineTo(ex,ey);c.lineTo(ex+3,ey-dir*11);c.stroke();
    }
    c.restore();
  }
  celebrate(v,g,age){
    if(v.reduced||age<.48)return;
    const c=v.ctx,p=v.point(g.level.base,1.25);
    const t=age-.48;
    c.save();
    const radius=v.pp*(3.2+Math.min(t,1)*4.7);
    const light=c.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
    light.addColorStop(0,'#fff5b389');light.addColorStop(.6,'#ffbd4638');light.addColorStop(1,'#ffc13400');
    c.fillStyle=light;c.globalAlpha=clamp(1.25-t,0,1);c.fillRect(p.x-radius,p.y-radius,2*radius,2*radius);
    for(let i=0;i<46;i++){
      const a=t-(i%9)*.082;
      if(a<0||a>1.06)continue;
      const angle=i*2.39996,length=v.pp*(i%6+2.5)*(.35+a*.81);
      const x=p.x+length*Math.sin(angle),y=p.y+length*.57*Math.cos(angle)-v.pp*6*a*(1-a);
      const size=(i%3+2)*v.w/375;
      c.globalAlpha=clamp((1.06-a)*3,0,1);
      c.fillStyle=i%4?'#ffdf56':'#fffbd4';c.fillRect(x-size,y-size*.32,size*2,size*.64);
      c.fillRect(x-size*.32,y-size,size*.64,size*2);
    }
    c.restore();
  }
}
