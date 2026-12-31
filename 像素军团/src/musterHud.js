import {GATES,clamp} from './muster.js';
import {paint} from './icons.js';
import './muster.css';

const set=(el,t)=>{if(el.textContent!==t)el.textContent=t;};
export class MusterHud{
  constructor(){
    this.root=document.createElement('div');this.root.id='muster-hud';
    this.root.innerHTML=`<div class="plate strength">
      <div class="muster-count"><i data-icon="helmet"></i>兵力 <b></b><span></span></div>
      <div class="radio-line"><i data-icon="radio"></i><strong></strong></div></div>
      <b class="plate muster-clock"></b>
      <div class="gate-options"></div>
      <button class="wall-hp" data-action="target" data-key="core"><span></span><em></em></button>`;
    document.getElementById('battle-hud').append(this.root);paint(this.root);
    const find=q=>this.root.querySelector(q);
    this.clock=find('.muster-clock');this.count=find('.muster-count b');this.progress=find('.muster-count span');
    // 门牌随镜头移动。按下时记住原目标，拖动则只平移镜头。
    let press=null;
    this.root.onpointerdown=e=>{
      const button=e.target.closest('button');
      if(!button||!e.isPrimary||e.button!==0)return;
      press={x:e.clientX,y:e.clientY,pan:false};
      button.setPointerCapture(e.pointerId);
    };
    this.root.onpointermove=e=>{
      if(!press||!e.isPrimary)return;
      const dx=e.clientX-press.x,dy=e.clientY-press.y;
      if(!press.pan&&Math.hypot(dx,dy)<9)return;
      press.pan=true;
      this.view.drag(dx,dy,this.game.level);
      press.x=e.clientX;press.y=e.clientY;
    };
    this.root.onpointerup=()=>{this.panned=press?.pan;press=null;};
    this.root.onpointercancel=()=>{press=null;};
    this.root.onclick=e=>{if(this.panned&&e.detail)e.stopPropagation();this.panned=false;};
    this.message=find('strong');this.wall=find('.wall-hp');this.group=find('.gate-options');this.index=-1;
  }
  dispose(){this.root.remove();}
  update(g,v,flags,timer,left){
    this.view=v;this.game=g;
    const m=g.muster,i=m.history.length,gate=GATES[i],n=m.remaining;
    set(this.count,String(n));set(this.clock,timer);this.clock.classList.toggle('warn',left<16);
    set(this.progress,gate?'穿门 '+i+' / 5':'巨墙 '+Math.ceil(g.baseHp/g.baseMaxHp*100)+'%');
    const last=m.history.at(-1);
    const copied=last?.types.filter(type=>type==='scout').length;
    const doubled=copied&&GATES[i-1].some(q=>q.id===last.id&&q.type==='double');
    const msg=m.choice?'前进 · '+m.choice.name:g.command.target==='enemy-base'?'全军集火 · 击破巨墙':
      g.command.target?'集中火力 · 清除守军':
      last&&g.elapsed-m.lastAt<1.75&&doubled?'全军翻倍 · 轻车 '+copied+' → '+(2*copied):
      last&&g.elapsed-m.lastAt<1.75?'援军到达 · '+last.before+' → '+(last.before+last.types.length):
      !gate?'点击巨墙，全军集火':flags.SKIP_HINTS?'目标 · 击破装甲巨墙':!i?'点击前方的增援门':i===4?'二选一 · 选择火力支援':'二选一 · 穿门前可改选';
    set(this.message,msg);
    if(this.index!==i){
      this.index=i;this.group.replaceChildren();
      for(const q of gate??[]){
        const b=document.createElement('button');b.dataset.action='target';b.dataset.key=q.id;
        b.className='gate-btn'+(q.type==='double'?' multiply':'');
        b.innerHTML='<b>'+q.name+'</b><span></span>';this.group.append(b);
      }
    }
    for(const q of gate??[]){
      const b=this.group.children[q.side];
      b.setAttribute('aria-pressed',String(m.choice===q));
      set(b.lastChild,'兵力 '+n+' → '+(q.count?n+q.count:n*2));
    }
    set(this.wall.firstChild,'装甲巨墙　'+Math.ceil(g.baseHp/g.baseMaxHp*100)+'%');
    this.wall.lastChild.style.setProperty('--hp',g.baseHp/g.baseMaxHp*100+'%');
    this.wall.classList.toggle('focus',g.command.target==='enemy-base');
  }
  draw(g,v,ending){
    if(g.gameOver){
      if(g.baseDestroyed&&!v.reduced&&ending<.24){
        v.ctx.fillStyle='rgba(255,245,203,'+(.68*(1-ending/.24))+')';
        v.ctx.fillRect(0,0,v.w,v.h);
      }
      if(g.baseDestroyed&&ending>1.03)v.text(v.w/2,v.h*.38,'一人成军！','#ffdf6f',v.w*.085);
      return;
    }
    const line=GATES[this.index],w=v.w;
    const place=(b,x,y)=>{b.style.transform='translate(-50%,-100%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)';};
    if(line){
      const center=v.point(line[0],2.6),gap=.177*w;
      const mid=line.length===1?clamp(center.x,w*.2,w*.8):
        clamp((center.x+v.point(line[1]).x)/2,w*.37,w*.63);
      for(const q of line){
        const b=this.group.children[q.side],p=v.point(q,2.6);
        b.hidden=!!v.free&&(p.y<.26*w||p.y>v.h+48||p.x<0||p.x>w);
        place(b,mid+(line.length===1?0:q.side?gap:-gap),Math.max(w*.42,p.y-4));
      }
    }
    this.wall.hidden=!!line;
    if(!line){
      const p=v.point(g.level.base,4.6);
      place(this.wall,w/2,clamp(p.y-6,.43*w,v.h*.8));
    }
  }
}
