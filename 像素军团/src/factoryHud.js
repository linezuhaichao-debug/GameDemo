import {FACTORY,waveWarning} from './factory.js';
import {CARD,cardHeight} from './snowline.js';
import {paint} from './icons.js';
import './factory.css';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const set=(el,value)=>{if(el.textContent!==String(value))el.textContent=value;};
const walls=['木栅','弯道路障','厂区封锁门'];

// 战场只有一个当前任务标签。标签和实体都可点；拖过标签时只移动镜头。
export class FactoryHud{
  constructor(){
    this.root=document.createElement('div');this.root.id='factory-hud';
    this.root.innerHTML=`<div class="plate factory-plate" aria-label="指挥中心">
      <div class="factory-line"><span><i data-icon="box"></i>战地合金 <b id="factory-alloy"></b></span><strong id="factory-progress"></strong></div>
      <div class="radio-line"><i data-icon="radio"></i><b id="factory-message"></b></div></div>
      <b id="factory-clock" class="plate"></b>
      <button id="factory-target" type="button" data-action="target"><i data-icon="scope"></i><span></span><b></b><em></em></button>
      <div class="box-float" hidden><i data-icon="box"></i><b>${FACTORY.boxValue}</b></div>`;
    document.getElementById('battle-hud').append(this.root);paint(this.root);
    document.getElementById('home-view').hidden=false;
    const get=selector=>this.root.querySelector(selector);
    this.alloy=get('#factory-alloy');this.progress=get('#factory-progress');this.clock=get('#factory-clock');this.message=get('#factory-message');
    this.target=get('#factory-target');this.caption=get('button span');this.arrow=get('button b');this.hp=get('button em');this.icon=get('button i');this.box=get('.box-float');
    const button=this.target;
    let down=null;
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      down={x:e.clientX,y:e.clientY,a:e.clientX,b:e.clientY,drag:false,key:button.dataset.key};
      button.setPointerCapture(e.pointerId);
    };
    button.onpointermove=e=>{
      if(!down||!e.isPrimary)return;
      if(!down.drag&&Math.hypot(e.clientX-down.a,e.clientY-down.b)<9)return;
      down.drag=true;this.view.drag(e.clientX-down.x,e.clientY-down.y,this.game.level);
      down.x=e.clientX;down.y=e.clientY;
    };
    button.onpointercancel=()=>{down=null;};
    button.onclick=e=>{
      if(e.detail&&(!down||down.drag||down.key!==button.dataset.key||Math.hypot(e.clientX-down.a,e.clientY-down.b)>=9))e.stopPropagation();
      down=null;
    };
  }
  update(g,v,flags,clock,left){
    this.view=v;this.game=g;
    const f=g.factory,[workshop,training]=f.sites,wall=f.barriers[f.cleared],hints=!flags.SKIP_HINTS;
    set(this.clock,clock);this.clock.classList.toggle('warn',left<16);
    set(this.alloy,f.stock*FACTORY.boxValue);
    const stage=workshop.state!=='running'?`路障 ${f.cleared}/${f.barriers.length}`:
      training.state==='running'?`已出兵 ${f.trained} 队`:training.state==='building'?'建设中':
      f.permit?'建设令就绪':`金箱 ${f.boxes}/${FACTORY.permitBoxes}`;
    set(this.progress,stage);this.progress.classList.toggle('ready',f.permit);
    let key,point,label,copy,kind='attack',icon='scope',locked=false;
    if(wall){
      key=wall.id;point=wall;label=walls[wall.index];
      copy=g.command.target===key?(f.remaining===1?'集火 · ':'全队集火 · ')+label:
        !hints?'清除'+label:['单车突围 · 点木栅开路','弯道伏击 · 可先点红车','击破封锁门，进入厂区'][wall.index];
      const patrol=f.patrols[f.cleared-1];
      if(patrol?.left)copy=`守军剩 ${patrol.left} · 清场掉援军卡`;
      else if(f.pickup)copy='正在收取援军卡';
      else if(f.cards.length&&hints)copy=f.cards[0].type==='rifle'?'点步兵卡 · 先补 4 人':'点坦克卡 · 增援 2 辆';
    }else if(training.state!=='running'){
      const site=workshop.state==='running'?training:workshop;
      point=site;key=site.id;
      if(site.state==='occupied'){
        kind='free';label='解放'+site.name;icon='flag';copy=label;
        if(site===training&&FACTORY.permitBoxes-f.boxes===1)copy+=' · 还差一箱';
        else if(hints)copy=site===workshop?'解放工坊 · 点发光地基':'解放训练中心 · 清理驻军';
      }else if(site.state==='building'){
        kind='wait';icon='tools';locked=true;copy=label=site.name+'建设中';
      }else{
        locked=site===training&&!f.permit;key='build:'+site.id;icon=locked?'box':'tools';
        kind=locked?'wait':'build';label=locked?stage:'建'+site.name;
        copy=locked?'训练中心已解放 · 等待金箱':site===training?'工坊供料 · 每箱训练 1 队':hints?'点「'+label+'」':label;
      }
    }else{
      key='core';point=g.level.base;label='红色堡垒';
      const warning=waveWarning(g),next=FACTORY.waves[f.wave],left=f.sent-f.waveKills;
      const counter=`反扑 ${f.wave}/${FACTORY.waves.length}`;
      if(warning)copy=`堡垒 · ${next.name}反扑倒计时 ${warning} 秒`;
      else if(left){
        const armor=hints&&g.units.some(u=>u.wave&&u.hp>0&&u.type!=='rifle');
        copy=counter+` · 敌军 ${left}`+(armor?' · 点红车':'');
      }
      else if(!next)copy='反扑已平息 · 击破堡垒';
      else copy=g.command.target==='enemy-base'?'工坊供料 · 每箱训练 1 队':hints?'点堡垒进攻 · 新兵自动增援':'攻破红色堡垒';
    }
    this.message.classList.toggle('alert',!!waveWarning(g));
    set(this.message,copy);
    this.point=point;this.target.dataset.key=key;this.target.dataset.kind=kind;this.target.disabled=locked;
    this.target.classList.toggle('active',g.command.target===(key==='core'?'enemy-base':key));
    if(this.icon.dataset.icon!==icon){this.icon.dataset.icon=icon;this.icon.replaceChildren();paint(this.target);}
    if(kind!=='attack')set(this.caption,label);
  }
  draw(g,v,flags,ending){
    if(g.gameOver){
      if(g.outcome==='victory'&&(v.reduced||ending>.6)){
        v.text(v.w*.5,v.h*.32,'堡垒攻破！','#ffe787',Math.round(v.w*.085));
      }
      return;
    }
    const f=g.factory,point=this.point,button=this.target,core=point===g.level.base;
    for(const card of f.cards){
      const pos=v.point(card,cardHeight(card,g.elapsed,v.reduced)+1.05);
      if(pos.x>0&&pos.x<v.w&&pos.y>v.w*.28&&pos.y<v.h)
        v.text(clamp(pos.x,36,v.w-36),pos.y-6,(card.type==='rifle'?'步兵':'坦克')+' ×'+CARD[card.type],'#ffeb78',13);
    }
    const wall=point.type==='barrier',hp=core?g.baseHp:point.hp;
    const q=v.point(point,core?1.5:wall?.45:0);
    const y=q.y-v.pp*(core?3.12:wall?1.25:2.48)-24;
    if(this.width!==v.w||this.height!==v.h){
      this.width=v.w;this.height=v.h;
      this.top=Math.max(this.clock.offsetTop+this.clock.offsetHeight,this.root.firstChild.offsetTop+this.root.firstChild.offsetHeight)+32;
    }
    const pad=v.w*.225,x=Math.round(clamp(q.x,pad,v.w-pad)),cy=Math.round(clamp(y,this.top,v.h-38));
    if(this.bx!==x||this.by!==cy){button.style.transform=`translate(${x}px,${cy}px) translate(-50%,-50%)`;this.bx=x;this.by=cy;}
    const dir=q.y<this.top?'↑':q.y>v.h?'↓':q.x<0?'←':q.x>v.w?'→':'';
    set(this.arrow,dir);button.classList.toggle('edge',!!dir);
    if(core||wall){
      const ratio=hp/(core?g.baseMaxHp:point.maxHp);
      if(this.lastHp!==hp||this.lastTarget!==point){
        this.hp.style.setProperty('--life',`${100*ratio}%`);
        set(this.caption,(core?'红色堡垒':walls[point.index])+' '+Math.ceil(ratio*100)+'%');
        this.lastHp=hp;this.lastTarget=point;
      }
      if(g.command.target===(core?'enemy-base':point.id))v.frame(q,(core?3.7:3.4)*v.pp,(core?2.9:1)*v.pp,'#ffb13d',v.reduced?0:g.elapsed);
    }else if(!dir){
      const building=point.state==='building';
      v.outline(q.x,q.y,2.15*v.pp,building?'#ffdf6a':'#6bffff',building?(g.ticks-point.startTick)/FACTORY.buildTicks:1);
    }
    for(const site of f.sites)if(site.state==='running'){
      const p=v.point(site),work=site===f.sites[0],period=30*(work?FACTORY.boxPeriod:FACTORY.trainingPeriod);
      if(p.x<0||p.x>v.w||p.y<this.top||p.y>v.h)continue;
      const sx=clamp(p.x,40,v.w-40),sy=p.y+v.pp*1.88;
      if(sy>v.h-15||sx<v.w*.23&&sy>v.h-v.w*.25)continue;
      v.text(sx,sy,site.name,work?'#ffdd6e':'#90f4ff',12);
      if(!v.reduced)v.health(sx,sy+10,56,((g.ticks-site.builtTick)%period)/period,false);
    }
    this.drawBox(g,v);
  }
  drawBox(g,v){
    // 两端始终取建筑的实时投影，拖动镜头也不会把箱子送到屏幕坐标。
    const {sites:[shop,camp],shipment,boxes,trained}=g.factory;
    this.box.hidden=!shipment||g.ticks>=shipment.arrival;
    if(!boxes)return;
    const start=v.point(shop,2.45);
    if(camp.state!=='running'){
      if((g.ticks-shop.builtTick)%(30*FACTORY.boxPeriod)<26)v.text(start.x,start.y-18,'合金 +'+FACTORY.boxValue,'#ffe47c',13);
      return;
    }
    const end=v.point(camp,2.05);
    if(!shipment){
      if(trained){const out=v.point(camp.exit,1.4);v.text(out.x,out.y,'+1 队','#87ffff',15);}
      return;
    }
    if(g.ticks>=shipment.arrival){
      v.text(end.x,end.y,'训练中','#b4fffa',13);
      if(!v.reduced)v.outline(end.x,end.y,18+(g.ticks-shipment.arrival)*.8,'#8afff9');
      return;
    }
    const k=(g.ticks-shipment.start)/FACTORY.shipTicks,arc=v.pp*2.25;
    if(!v.reduced){
      const c=v.ctx;c.save();c.beginPath();c.moveTo(start.x,start.y);
      c.quadraticCurveTo((start.x+end.x)/2,(start.y+end.y)/2-arc*2,end.x,end.y);
      c.lineWidth=2;c.setLineDash([4,5]);c.strokeStyle='#ffdf79d9';c.stroke();c.restore();
    }
    const x=v.reduced?end.x:start.x+(end.x-start.x)*k;
    const y=v.reduced?end.y:start.y+(end.y-start.y)*k-4*arc*k*(1-k);
    this.box.hidden=false;this.box.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
  dispose(){this.root.remove();}
}
