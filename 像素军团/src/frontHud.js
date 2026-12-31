import {paint} from './icons.js';
import {slots,unlockedHQ} from './frontMaps.js';

const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const write=(el,str)=>{if(el.textContent!==str)el.textContent=str;};
export class FrontHud{
  constructor(g){
    const el=this.root=document.createElement('div');
    el.id='front-gates';
    for(const q of g.level.gates){
      const b=document.createElement('button');b.dataset.action='target';b.dataset.key=q.id;b.className=q.type;
      b.innerHTML='<b>'+q.name+'</b><small>'+(q.type==='army'?'步兵 + 轻车':'首击起 8 秒')+'</small>';el.append(b);
    }
    $('battle-hud').append(el);
    $('objective-copy').innerHTML='<i data-icon="radio"></i><span></span>';
    this.message=$('objective-copy').lastChild;
    paint($('objective-copy'));this.signature=null;
  }
  dispose(){this.root.remove();$('objective-copy').classList.remove('alert');}
  update(g,v,focus){
    const f=g.front,l=g.level,def=l.missionDef,flags=g.captures;
    const flagCount=flags.filter(q=>q.captured).length,total=flags.length;
    const warn=f.radio==='warning',shield=l.hasBase&&!unlockedHQ(g);
    const van=warn&&g.units.find(u=>u.radio);
    let message=def.goal;
    if(l.hasBase&&unlockedHQ(g))message='摧毁总部 · '+Math.ceil(g.baseHp/g.baseMaxHp*100)+'%';
    if(def.kind==='raid'&&!g.command.tick)message='直攻总部，黄旗可补兵';
    if(def.kind==='siege'&&shield)message='占齐据点解除护盾 '+flagCount+'/'+total;
    if(def.kind==='capture'&&total>1&&def.no!==19)message=def.no===8&&flagCount<2?'东桥已断，走西桥':'占齐黄旗 · '+flagCount+' / '+total;
    if(def.no===19&&f.route)message='占领北岸主控点';
    if(l.waves&&flags[0].captured){
      message=f.nextWave?'第 '+(f.wave+1)+' 波 · '+l.waves[f.wave].direction+' '+Math.ceil((f.nextWave-g.ticks)/30)+'秒':
        '坚守旗圈 · 第 '+f.wave+' / '+def.waves+' 波';
    }
    const active=flags.find(c=>!c.captured&&c.progress>0);
    if(active)message=active.contested?'旗圈争夺中 · 先清敌军':'占领中 · '+Math.floor(active.progress*100)+'%';
    if(f.boost==='ready')message='火力 ×2 · 首击启动';
    if(f.boost==='active')message='火力 ×2 · 剩余 '+Math.ceil((f.boostEnd-g.ticks)/30)+' 秒';
    if(warn)message=l.radio.road+'来援 · 截击倒计时 '+Math.ceil((f.deadline-g.ticks)/30)+'秒';
    if(f.looseTicks)message='回防！'+((150-f.looseTicks)/30).toFixed(1)+' 秒后失守';
    $('objective-copy').classList.toggle('alert',!!(warn||f.looseTicks));
    write(this.message,message);
    const targets=[];
    if(van)targets.push({id:van.id,name:'联络车',point:van,icon:'scope',danger:true});
    for(const c of flags){
      if(c.captured&&!l.waves)continue;
      targets.push({id:c.id,name:c.captured?'回防':c.name,point:c,icon:c.kind==='supply'?'box':'flag'});
    }
    if(l.hasBase&&(!shield||targets.length<4))targets.push({id:'core',name:shield?'总部护盾':'红方总部',point:l.base,icon:shield?'lock':'scope',danger:!shield});
    const signature=targets.map(t=>t.name).join('/');
    const root=$('targets');root.hidden=false;
    if(signature!==this.signature){
      this.signature=signature;root.replaceChildren();
      for(const q of targets){
        const b=document.createElement('button');b.className='waypoint'+(q.danger?' danger':'');
        b.dataset.action='target';b.dataset.key=q.id;
        b.innerHTML='<i data-icon="'+q.icon+'"></i><span>'+q.name+'</span><b></b>';root.append(b);
      }
      paint(root);
    }
    for(const [i,q] of targets.entries()){
      const b=root.children[i],p=v.point(q.point);
      b.classList.toggle('active',(focus===q.id||q.id==='core'&&g.command.target==='enemy-base')&&g.command.mode!=='idle');
      write(b.lastChild,p.y>v.h*.67?'↓':p.x<v.w*.23?'↖':p.x>v.w*.77?'↗':'↑');
    }
    this.root.hidden=!!f.gate;
    if(!f.gate)for(const [i,q] of l.gates.entries()){
      const b=this.root.children[i];b.disabled=q.type==='army'&&!slots(g);
      b.classList.toggle('active',f.selected===q.id);
      if(b.disabled)write(b.firstChild,'编制已满');
    }
  }
  draw(g,v){
    if(g.gameOver)return;
    const f=g.front,l=g.level;
    if(!f.gate)for(const [i,q] of l.gates.entries()){
      const b=this.root.children[i],p=v.point(q,.6);
      b.hidden=p.y<-.12*v.h||p.y>v.h*.94||l.missionDef.no===19&&f.route==='西桥'&&v.gz<0;
      const pair=l.gates.length===2;
      const x=clamp(p.x,v.w*(pair&&i===1?.66:.16),v.w*(pair&&i===0?.34:.84));
      const y=clamp(p.y-7,v.w*.58,v.h*.8);
      b.style.transform='translate(-50%,-100%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
    }
    if(f.radio==='warning'){
      const p=v.point(g.units.find(u=>u.radio),2.55);
      v.text(p.x,p.y,'联络车 · '+Math.ceil((f.deadline-g.ticks)/30)+'s','#ffda66',13);
      const [,x,z]=l.radio.reinforce[0],q=v.point({x,z});
      v.text(clamp(q.x,50,v.w-54),clamp(q.y,v.w*.41,v.h-v.w*.28),l.radio.road+'来援','#ffae83',12);
    }
    if(l.waves&&g.captures[0].captured){
      const q=v.point(g.captures[0]);
      v.outline(q.x,q.y,g.captures[0].radius*v.pp,f.looseTicks?'#ff5744':'#7df4ff',1-f.looseTicks/150);
    }
  }
}
