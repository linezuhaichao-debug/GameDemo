// TF01 的直道没有内部障碍。只让先锋越线结算，队尾和回头行军不触发门。
import {UNIT_TYPES} from './rules.js';

export const MUSTER={
  id:'TF01',mission:'TF01',level:5,name:'一人成军',types:['rifle'],cap:1,limit:150,
  multiplier:.64,baseHp:3800,reward:{alloy:110,energy:55},
  speed:3.7,wallZ:-33,halfWidth:4.45
};
export const COMBAT_TYPES={...UNIT_TYPES,
  rocket:{name:'火箭车',hp:170,damage:128,interval:1.95,range:9,height:1.45},
  heli:{name:'直升机',hp:145,damage:18,interval:.3,range:8,height:3.2}
};
const add=(name,type,count)=>({name:'+'+count+' '+name,type,count});
const twice={name:'×2 全军',type:'double'};
export const GATES=[
  [add('步兵','rifle',3)],
  [add('轻型装甲车','scout',2),twice],
  [add('步兵','rifle',6),twice],
  [twice,add('重型装甲车','guardian',1)],
  [add('火箭车','rocket',1),add('直升机','heli',1)]
].map((choices,i)=>choices.map((reward,j)=>({...reward,id:'gate-'+i+'-'+j,index:i,side:j,
  x:i===0?0:j?2.2:-2.2,z:22-11*i})));
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function musterLevel(){
  const trees=[],props=[];
  for(const side of [-1,1]){
    for(let i=0;i<58;i++){
      const z=46-i*1.6;
      trees.push({x:side*(8.4+i%4*.65),z,t:i%2?'fir':'oak',h:1.1+(i%5)*.12});
      if(Math.abs(z-11)>4&&Math.abs(z+33)>4&&i%3)
        trees.push({x:side*(5.9+.31*(i%4)),z,t:i%5===0?'pink':i%3===1?'oak':'fir',h:.78+.11*(i%5)});
    }
    props.push(['warehouse',side*7.8,11,4.9,3.36],['container',side*7.1,14,3.32,1.48],
      ['crate',side*6,8,1.32,1.22],['waterTower',side*6.6,-32,1.6,1.6]);
  }
  const enemies=[];
  for(const [i,types] of ['rr','rrr','rsrr','rsrsr','rsgrsr'].entries()){
    for(let j=0;j<types.length;j++)enemies.push([{r:'rifle',s:'scout',g:'guardian'}[types[j]],
      (j-(types.length-1)/2)*1.33, GATES[i][0].z-5.7-(j%2)*1.45]);
  }
  return {id:MUSTER.level,nodeId:MUSTER.id,missionDef:MUSTER,title:MUSTER.name,terrain:'muster',
    width:14,depth:80,roads:[[0,0,9.6,120]],water:[],capture:[],base:{x:0,z:MUSTER.wallZ},
    hasBase:true,baseHp:MUSTER.baseHp,trees,props,opaque:[],blocks:[[0,MUSTER.wallZ,14,2]],
    players:[['rifle',0,29]],enemies,aggroRadius:5.5,guardLeash:6};
}
export function createMuster(g){
  g.muster={peak:1,remaining:1,siege:0,history:[],choice:null,leader:g.units[0],lastAt:-10,
    resume:null,wallHits:Array(7).fill(-10)};
  // 每名战士保留独立的命中点，避免在持续集火的每个模拟步分配新对象。
  g.muster.leader.impact=wallTarget();
}
const wallTarget=()=>({id:'enemy-base',type:'wall',x:0,z:MUSTER.wallZ,hp:0});
export function musterOrder(g,x,z,target){
  const m=g.muster,group=GATES[m.history.length],id=target?.id??target;
  const gate=group?.find(q=>q.id===id),wall=id==='enemy-base';
  const foe=g.units.find(u=>u.id===id&&u.team==='red'&&u.hp>0);
  if(id&&!gate&&!wall&&!foe)return {ok:false,reason:'请点前方的增援门'};
  // 点选敌军时暂存门或攻墙指令，击倒后继续。点地面明确取消预选。
  if(foe){
    if(!m.resume&&(m.choice||g.command.mode==='move'||g.command.target==='enemy-base'))
      m.resume={...g.command.point,target:m.choice?.id??g.command.target};
  }else m.resume=null;
  if(!foe)m.choice=gate??null;
  const dest=wall?{...g.level.base}:foe?{x:foe.x,z:foe.z}:gate?{x:gate.x,z:gate.z-3.3}:
    {x:clamp(x,-MUSTER.halfWidth,MUSTER.halfWidth),z:clamp(z,MUSTER.wallZ+2,35)};
  const mode=wall||foe?'attack':'move';
  g.command={mode,point:dest,tick:g.elapsed,target:wall||foe?id:null,route:[]};
  return {ok:true,mode,target:gate??foe??(wall?g.level.base:null)};
}

function cross(g,lead,px,pz,createUnit){
  const m=g.muster, line=GATES[m.history.length];
  if(!line||pz<=line[0].z||lead.z>line[0].z)return;
  const x=px+(lead.x-px)*(pz-line[0].z)/(pz-lead.z);
  const gate=m.choice??line[Number(line.length>1&&x>0)];
  const blue=g._blue,before=blue.length;
  const types=gate.type==='double'?blue.map(u=>u.type):Array(gate.count).fill(gate.type);
  const units=[];
  for(const [i,type] of types.entries()){
    const support=type==='rocket'||type==='heli';
    const sx=support?(gate.side?4.4:-4.4):clamp(lead.x+((i%5)-2)*.75,-4.4,4.4);
    const u=createUnit('gate-r'+g.nextUnitId++,type,'blue',sx,lead.z+1.1+Math.floor(i/5)*.76,
      {temporary:true,gateId:gate.id,impact:wallTarget(),phase:g._rng()*6.28,cooldown:.08+i*.026,joined:g.elapsed});
    units.push(u);blue.push(u);g.units.push(u);
  }
  if(m.resume?.target===gate.id)m.resume.target=null;
  m.history.push({id:gate.id,before,types});m.lastAt=g.elapsed;m.choice=null;
  g.temporaryUnitCount+=units.length;m.peak=Math.max(m.peak,blue.length);
  g.events.push({kind:'cross',gate,units,before,after:blue.length});
}

function advance(u,x,z,speed,dt){
  const dx=x-u.x,dz=z-u.z,d=Math.hypot(dx,dz);
  if(d<.001)return;
  const k=Math.min(1,speed*dt/d);
  u.x+=dx*k;u.z+=dz*k;u.moving=true;u.state='move';u.angle=Math.atan2(dx,dz);
}

// 前排步兵按人数展开，装甲车和远程支援独占后排，不会抢占先锋的位置。
function form(g,lead,siege,dt){
  const blue=g._blue;
  let infantry=0,vehicles=0;
  for(const u of blue)if(u.type==='rifle')infantry++;
  const cols=Math.min(9,Math.ceil(Math.sqrt(infantry*2.4))||1);
  const rows=Math.ceil(infantry/cols);
  let slot=0;
  for(const u of blue){
    const foot=u.type==='rifle',support=u.type==='rocket'||u.type==='heli';
    const i=foot?slot++:support?0:vehicles++;
    if(u===lead&&!siege)continue;
    const row=Math.floor(i/cols),size=Math.min(cols,infantry-row*cols);
    const spread=foot?(size-1)*.49:0;
    const x=foot?clamp(siege?0:lead.x,-4.3+spread,4.3-spread)+((i%cols)-(size-1)/2)*.98:
      support?(u.type==='heli'?3:-3):(i%2?1:-1)*(1.02+Math.floor((i%4)/2)*1.97);
    let z=foot?row*.93:support?Math.min(6.38,rows+3.12):rows*.93+.46+Math.floor(i/4)*1.84;
    if(!siege)z+=lead.z+.88;
    else z+=MUSTER.wallZ+2.62;
    advance(u,x,z,siege?4.1:5.45,dt);
  }
}

export function musterTurn(g,dt,createUnit,shoot,nearest){
  const m=g.muster,blue=g._blue;
  if(m.leader.hp<=0)m.leader=blue.reduce((a,b)=>a.z<=b.z?a:b);
  const lead=m.leader,cmd=g.command,wall=cmd.target==='enemy-base';
  const foe=!wall&&cmd.target&&g._red.find(u=>u.id===cmd.target);
  const px=lead.x,pz=lead.z;
  if(cmd.point&&!wall){
    let {x,z}=foe||cmd.point;
    if(!m.history.length&&lead.z>GATES[0][0].z&&z<=GATES[0][0].z){
      // 从路肩出发也经由单门内侧，再恢复玩家点下的落点。
      x=clamp(x,-1.8,1.8);
      if(Math.abs(lead.x)>1.9)z=Math.max(GATES[0][0].z+.1,lead.z-2);
    }
    if(m.choice&&lead.z>m.choice.z&&(!foe||foe.z<m.choice.z)){
      // 中途改令时先横移到正确通道，再向前穿过门面。
      x=m.choice.x;
      if(Math.abs(x-lead.x)>1.5)z=Math.max(m.choice.z+.25,lead.z-3);
      else z=m.choice.z-.3;
    }
    if(!foe||Math.hypot(lead.x-foe.x,lead.z-foe.z)>3.4)advance(lead,x,z,MUSTER.speed,dt);
    if(!foe&&Math.hypot(lead.x-cmd.point.x,lead.z-cmd.point.z)<.001){
      cmd.mode='idle';cmd.point=null;
    }
  }
  form(g,lead,wall,dt);
  cross(g,lead,px,pz,createUnit);
  for(const u of blue){
    const range=COMBAT_TYPES[u.type].range;
    // 按炮口到装甲板的距离判定，双排轻车的后排也能参战。
    const reach=range+1.24+(u.type==='rifle'?0:1.08);
    if(wall&&u.z-MUSTER.wallZ<=reach&&g.baseHp>0){
      const panel=clamp(Math.round(u.x/1.52),-3,3);
      u.impact.x=panel*1.52;u.impact.hp=g.baseHp;
      shoot(g,u,u.impact);
    }else{
      const enemy=foe?.hp>0&&Math.hypot(u.x-foe.x,u.z-foe.z)<=range?foe:nearest(g.level,u,g._red,range);
      if(enemy)shoot(g,u,enemy);
      else {u.target=null;u.aim=u.moving?u.angle:Math.PI;}
    }
    if(g.baseDestroyed)break;
  }
}
