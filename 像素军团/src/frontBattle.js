import {slots,unlockedHQ} from './frontMaps.js';
import {RULES,UNIT_TYPES} from './rules.js';

export function startFront(g){
  g.front={wave:0,cleared:0,looseTicks:0,nextWave:0,gate:null,selected:null,boost:null,boostEnd:0,
    radio:'waiting',deadline:0,route:null,earned:0};
}
export function supply(g){
  const earned=slots(g)*RULES.supply>g.supply?RULES.supply:0;
  g.front.earned+=earned;
  return earned;
}
export function frontWin(g){
  const def=g.level.missionDef;
  if(g.level.hasBase)return unlockedHQ(g)&&g.baseDestroyed&&g.baseHp===0;
  if(def.kind==='defend')return g.front.cleared===def.waves&&g.front.looseTicks<150;
  return g.captures.every(c=>c.kind==='supply'||c.captured);
}
export function noteMove(g){
  for(const u of g._blue){u.beforeX=u.x;u.beforeZ=u.z;}
}
function checkGate(g,reinforce){
  const f=g.front;
  if(f.gate)return;
  for(const gate of g.level.gates){
    if(f.selected&&gate.id!==f.selected)continue;
    if(gate.type==='army'&&!slots(g))continue;
    for(const u of g._blue){
      if(!u.hp||u.beforeZ<=gate.z||u.z>gate.z)continue;
      const x=u.beforeX+(u.x-u.beforeX)*(u.beforeZ-gate.z)/(u.beforeZ-u.z);
      if(Math.abs(x-gate.x)>gate.width/2)continue;
      if(gate.type==='army'){
        if(!reinforce(g).ok)continue;
        g.supply=Math.min(g.supply,slots(g)*RULES.supply);
      }else f.boost='ready';
      f.gate=gate.type;f.selected=null;
      g.events.push({kind:'frontGate',gate});return;
    }
  }
}
export function frontDamage(g,u){
  const f=g.front;
  if(!f||u.team!=='blue')return u.damage;
  if(f.boost==='ready'){f.boost='active';f.boostEnd=g.ticks+240;}
  return f.boost==='active'&&g.ticks<f.boostEnd?2*u.damage:u.damage;
}

function spawn(g,line,create,extras){
  const factor=g.level.missionDef.multiplier;
  for(const [type,x,z] of line){
    const def=UNIT_TYPES[type],hp=Math.round(def.hp*factor);
    const u=create('front-'+g.nextUnitId++,type,'red',x,z,{...extras,hp,maxHp:hp,damage:Math.round(def.damage*factor),
      phase:g._rng()*6.28,cooldown:.3+g._rng()*.35});
    g.units.push(u);
  }
}
function defense(g,create){
  const f=g.front,cp=g.captures[0],waves=g.level.waves;
  if(!cp.captured)return;
  const inside=u=>u.hp>0&&(u.x-cp.x)**2+(u.z-cp.z)**2<=cp.radius**2;
  f.looseTicks=g._red.some(inside)&&!g._blue.some(inside)?f.looseTicks+1:0;
  if(f.looseTicks>=150)return;
  if(f.wave>f.cleared){
    if(g.units.some(u=>u.frontWave===f.wave&&u.hp>0)||f.radio==='warning')return;
    f.cleared=f.wave;
    if(f.cleared===waves.length)return;
    const value=supply(g);
    g.supply+=value;g.events.push({kind:'held',wave:f.cleared,value});
  }
  const w=waves[f.wave];
  if(!w)return;
  if(!f.nextWave)f.nextWave=g.ticks+w.delay*30;
  if(g.ticks<f.nextWave)return;
  f.wave++;f.nextWave=0;
  spawn(g,w.enemies,create,{frontWave:f.wave});
  g.events.push({kind:'wave',wave:f.wave,direction:w.direction});
}
function intercept(g,create){
  const spec=g.level.radio,f=g.front,n=g.level.missionDef.no;
  if(!spec)return;
  if(f.radio==='waiting'){
    if(n===19&&!g._blue.some(u=>u.hp&&u.z<=-5.8)||n===20&&f.wave!==2||n===21&&!unlockedHQ(g))return;
    const van=create('radio-car','scout','red',spec.x,spec.z,{hp:215,maxHp:215,radio:true,damage:0});
    f.radio='warning';f.deadline=g.ticks+180;
    g.units.push(van);g.events.push({kind:'radio',status:f.radio});
  }else if(f.radio==='warning'){
    const van=g.units.find(u=>u.radio);
    if(!van.hp)f.radio='stopped';
    else if(g.ticks>=f.deadline){
      f.radio='arrived';
      spawn(g,spec.reinforce,create,{backup:true,frontWave:n===20?2:0});
    }else return;
    g.events.push({kind:'radio',status:f.radio});
  }
}
export function frontTick(g,create,reinforce){
  const f=g.front;
  if(f.boost==='active'&&g.ticks>=f.boostEnd)f.boost='spent';
  if(g.level.missionDef.no===19&&!f.route){
    const first=g._blue.find(u=>u.hp&&u.z<2);
    if(first)f.route=first.x<0?'西桥':'东桥';
  }
  if(g.level.gates.length)checkGate(g,reinforce);
  if(g.level.waves)defense(g,create);
  if(!frontWin(g)&&f.looseTicks<150)intercept(g,create);
}
export function frontEnemy(g,u,nearest,shoot,walk){
  const stats=UNIT_TYPES[u.type];
  const target=nearest(g.level,u,g._blue,stats.range);
  if(u.frontWave){
    const cp=g.captures[0];
    if(Math.hypot(cp.x-u.x,cp.z-u.z)>cp.radius*.75){
      walk(g,u,cp,stats.speed,'seek');
      if(target)shoot(g,u,target);
    }else if(target)shoot(g,u,target);
  }else if(target)shoot(g,u,target);
  else{
    const unit=nearest(g.level,u,g._blue,Infinity)??g._blue[0];
    if(unit)walk(g,u,unit,stats.speed,'seek');
  }
}
export function frontSummary(g){
  const {gate,boost,cleared,radio,route,earned}=g.front;
  return {gate,boost,cleared,radio,route,earned,calls:g.reinforcements,baseHp:g.baseHp};
}
