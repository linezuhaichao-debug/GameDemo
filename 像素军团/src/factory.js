// TF03 的障碍、地基和生产计时仅存在于本场战斗；时间统一取 30 Hz 模拟时钟。
export const FACTORY={
  id:'TF03',mission:'TF03',name:'指挥车亲征',level:4,limit:150,cap:1,multiplier:.68,
  reward:{alloy:60,energy:40},types:['guardian'],
  baseHp:2450,barrierHp:[145,365,450],commanderHp:600,commanderSpeed:3.5,boxPeriod:2,boxValue:10,permitBoxes:3,trainingPeriod:2,buildTicks:15,
  shipTicks:31,drillTicks:14,warningTicks:60,
  cannon:{interval:1.6,radius:2.45,splash:30},
  patrols:[
    {card:'rifle',members:[['scout',-1.6,9.05],['rifle',-.9,12.7],['rifle',.35,12.5],['rifle',1.6,12.4],['rifle',2.65,10.7],['rifle',.6,10.3]]},
    {card:'scout',members:[['scout',-1.25,.3],['scout',2.2,-.6],['rifle',-.7,3.9],['rifle',.5,3.75],['rifle',1.7,3.8],['rifle',2.9,3.5],['rifle',.1,2.1],['rifle',1.5,1.85]]}
  ],
  // 按训练中心建成后的秒数出动。先步兵试探，再用装甲掩护，最后重车压阵。
  waves:[
    {at:2,name:'步兵',types:['rifle','rifle','rifle']},
    {at:7,name:'轻车',types:['scout','rifle','rifle','rifle']},
    {at:12,name:'双车',types:['scout','scout','rifle','rifle']},
    {at:17,name:'重装',types:['guardian','rifle','rifle','scout','rifle']}
  ],
  rankTicks:12,redStats:{rifle:[73,11],scout:[146,23],guardian:[274,46]}
};

export function factoryLevel(){
  const barriers=[[0,15],[1.35,6],[0,-3]].map(([x,z],index)=>({
    id:'barrier-'+(index+1),x,z,index,block:[x,z,6.4,1]
  }));
  const sites=[
    {id:'workshop',name:'合金工坊',x:-3.3,z:-9,approach:{x:-.65,z:-8.6}},
    {id:'training',name:'训练中心',x:3.3,z:-12.5,approach:{x:.65,z:-12.6},exit:{x:3.3,z:-14.45}}
  ];
  const props=[['container',-5.45,26,3.32,1.48],['house',5.55,23.7,3.32,2.99],
    ['warehouse',-5.95,19.35,4.9,3.36],['crate',-4.4,16.9,1.32,1.22],['waterTower',6.1,17.55,1.6,1.6],
    ['station',-5.65,9.2,4.5,2.44],['container',6.45,11.6,3.32,1.48],['crate',6.3,9.8,1.32,1.22],
    ['container',-5.5,2.4,3.32,1.48],['warehouse',6.4,.3,4.9,3.36],['waterTower',-5,-.8,1.6,1.6],
    ['crate',-6.35,-5.6,1.32,1.22],['container',5.65,-6.05,3.32,1.48],['container',-5.6,-15.2,3.32,1.48],
    ['waterTower',-6.55,-17.75,1.6,1.6],['warehouse',6.3,-20.6,4.9,3.36],['crate',4.45,-17.85,1.32,1.22],
    ['station',-6.3,-23.8,4.5,2.44],['container',6.1,-26.6,3.32,1.48],['warehouse',-5.6,-30,4.9,3.36]];
  const buildings=props.map(([,x,z,w,d])=>[x,z,w,d]);
  for(const s of sites)buildings.push([s.x,s.z,3.6,3.4]);
  // 两侧围栏保留，击破时仅删除中间这一块的同一引用（含射线遮挡）。
  for(const b of barriers)for(const sign of [-1,1]){
    const inner=b.x+sign*3.2,outer=sign*8;
    buildings.push([(inner+outer)/2,b.z,Math.abs(outer-inner),1]);
  }
  const opaque=[...buildings,...barriers.map(b=>b.block)];
  const blocks=[...opaque,[0,-24,4.7,3.55]];
  const trees=[];
  for(const sign of [-1,1])for(let i=0;i<54;i++){
    const z=-46+i*1.65,h=.8+i%5*.11;
    trees.push({x:sign*(8.7+(i*3%7)*.39),z,t:i%4?'fir':'oak',h:h*1.1});
    const x=sign*(5.3+i%4*.56);
    if(opaque.some(([a,b,w,d])=>Math.abs(x-a)<w*.5+1&&Math.abs(z-b)<d*.5+1))continue;
    trees.push({x,z,t:i%7===0?'pink':i%2?'oak':'fir',h});
    blocks.push([x,z,.5*h,.5*h]);
  }
  return {id:FACTORY.level,nodeId:FACTORY.id,missionDef:FACTORY,title:FACTORY.name,terrain:'factory',width:16,depth:64,
    roads:[[0,26.8,5.6,31.2],[1.35,6.55,5.6,10.9],[0,-14.25,5.6,32.3],[0,-17.4,10,3.5]],
    water:[],capture:[],base:{x:0,z:-24},hasBase:true,baseHp:FACTORY.baseHp,props,trees,
    barriers,sites,buildings,opaque,blocks,aggroRadius:5.9,guardLeash:7,
    players:[['guardian',0,22]],
    enemies:[...FACTORY.patrols.flatMap((p,i)=>p.members.map(m=>[...m,null,i])),
      ['rifle',-2.9,-6.3,'workshop'],['rifle',-.55,-9.15,'workshop'],
      ['rifle',.55,-13.6,'training'],['scout',2.6,-15.5,'training'],
      ['rifle',-2.2,-19.5],['scout',.2,-20.6],['rifle',2.55,-20.15]]
  };
}

export function createFactory(g){
  const barriers=g.level.barriers.map(b=>{
    const hp=FACTORY.barrierHp[b.index];
    return {...b,type:'barrier',team:'red',state:'idle',hp,maxHp:hp,hitFlash:0,brokenAt:null};
  });
  const sites=g.level.sites.map(s=>({...s,state:'occupied',startTick:null,builtTick:null}));
  g.factory={barriers,sites,cleared:0,boxes:0,trained:0,permit:false,peak:FACTORY.cap,remaining:FACTORY.cap,
    patrols:FACTORY.patrols.map(p=>({left:p.members.length,type:p.card})),cards:[],drops:[],runner:null,pickup:null,cardUnits:0,
    shots:0,splashHits:0,
    stock:0,shipment:null,delivered:0,wave:0,sent:0,rank:0,waveKills:0,stormTarget:false};
  const leader=g.units[0];leader.commander=true;leader.cooldown=Math.min(leader.cooldown,.4);
  leader.hp=leader.maxHp=FACTORY.commanderHp;
  for(const [index,enemy] of g.level.enemies.entries()){
    const u=g.units[FACTORY.cap+index];u.siteId=enemy[3];u.squad=enemy[4];
  }
}

// 守军跟随原分队计数，追出路口也归原组。只有归零的那次阵亡会落牌。
export function dropPatrolCard(g,u){
  const f=g.factory,patrol=f.patrols[u.squad];
  if(!patrol||--patrol.left!==0)return;
  const card={id:'patrol-'+u.squad,type:patrol.type,x:u.x,z:u.z,born:g.elapsed,taken:false,lift:1.35};
  f.cards.push(card);f.drops.push(card);g.events.push({kind:'cardDrop',card});
}

export function buildSite(g,id){
  if(!g.started||g.gameOver||g.paused)return {ok:false,reason:'当前无法建造'};
  const f=g.factory,site=f?.sites.find(s=>s.id===id);
  if(!site)return {ok:false,reason:'设施不存在'};
  if(site.state==='occupied')return {ok:false,reason:'先清除驻军，解放设施'};
  if(site.state!=='liberated')return {ok:false,reason:'已开始建设'};
  if(id==='training'){
    if(f.sites[0].state!=='running')return {ok:false,reason:'请先建成合金工坊'};
    if(!f.permit)return {ok:false,reason:`建设令还差 ${FACTORY.permitBoxes-f.boxes} 箱`};
    f.permit=false;
  }
  site.state='building';site.startTick=g.ticks;
  return {ok:true,site};
}

export function factoryReady(f){
  return f.cleared===f.barriers.length&&f.sites.every(s=>s.state==='running');
}

export function waveWarning(g){
  const f=g.factory,next=FACTORY.waves[f.wave],built=f.sites[1].builtTick;
  if(!next||built===null||g.gameOver)return 0;
  const left=built+next.at*30-g.ticks;
  return left<=FACTORY.warningTicks?Math.ceil(left/30):0;
}

export function factoryPrerequisite(g,id,z){
  const f=g.factory,barrier=f.barriers[f.cleared];
  const site=f.sites.find(s=>s.id===id);
  if(barrier&&(z<barrier.z-.5||site||id==='enemy-base'))return `请先清除第 ${barrier.index+1} 处路障`;
  if((id==='training'||id==='enemy-base')&&f.sites[0].state!=='running')return '请先解放并建造合金工坊';
  if(id==='enemy-base'&&!factoryReady(f))return '请先解放并建造训练中心';
  return '';
}

// 同一批的红军分排离开闸门。开火、死亡、碰撞均交给普通单位系统。
function counterattack(g,createUnit,age){
  const f=g.factory,next=FACTORY.waves[f.wave];
  if(next&&age===next.at*30){
    f.wave++;f.rank=0;
    g.events.push({kind:'counterattack',wave:f.wave});
  }
  const wave=FACTORY.waves[f.wave-1];
  if(!wave||f.rank>=wave.types.length||age-wave.at*30!==Math.floor(f.rank/2)*FACTORY.rankTicks)return;
  const base=g.level.base;
  for(let col=0;col<2&&f.rank<wave.types.length;col++){
    const type=wave.types[f.rank++],[hp,damage]=FACTORY.redStats[type];
    const x=base.x+(col?1:-1)*.86*(f.wave%2?1:-1),z=base.z+2.28;
    const u=createUnit('counter-'+(++f.sent),type,'red',x,z,{
      hp,maxHp:hp,damage,wave:f.wave,order:'attack',phase:g._rng()*Math.PI*2,cooldown:.34+col*.14
    });
    g.units.push(u);
  }
}

// 前三箱解锁建设令，令与合金分开。中心每轮从仓库提一箱，运抵后才训练。
// 运输和消耗都以战斗时钟为准，不靠屏幕上的动画回调触发。
function supplyFront(g,createUnit,site){
  const f=g.factory,age=g.ticks-site.builtTick,period=FACTORY.trainingPeriod*30;
  counterattack(g,createUnit,age);
  if(age%period===period-FACTORY.shipTicks-FACTORY.drillTicks&&f.stock>0&&!f.shipment){
    f.stock--;
    f.shipment={start:g.ticks,arrival:g.ticks+FACTORY.shipTicks};
  }
  const shipment=f.shipment;
  if(!shipment)return;
  if(g.ticks===shipment.arrival){
    f.delivered++;
    g.events.push({kind:'delivered',site});
  }
  if(g.ticks!==shipment.arrival+FACTORY.drillTicks)return;
  const cmd=g.command,lead=g._blue.find(u=>u.hp>0),aim=cmd.point??lead;
  if(!lead)return;
  f.shipment=null;
  const unit=createUnit('factory-r'+g.nextUnitId++,'rifle','blue',site.exit.x,site.exit.z,{
    temporary:true,arrived:g.elapsed,phase:g._rng()*Math.PI*2,state:'move',order:cmd.target?'attack':'move',
    goal:{x:aim.x,z:aim.z+(cmd.target==='enemy-base'?3:0)},target:cmd.target,orderTargetId:cmd.target
  });
  g.units.push(unit);g.temporaryUnitCount++;f.trained++;f.remaining++;f.peak=Math.max(f.peak,f.remaining);
  g.events.push({kind:'trained',site,unit});
}

export function factoryTick(g,createUnit){
  const f=g.factory;
  for(const b of f.barriers)b.hitFlash=Math.max(0,b.hitFlash-5/30);
  if(f.cleared<f.barriers.length||g.baseDestroyed)return;
  for(const site of f.sites){
    const isWorkshop=site.id==='workshop';
    if(!isWorkshop&&f.sites[0].state!=='running')continue;
    if(site.state==='occupied'){
      if(g._red.some(u=>u.hp>0&&u.siteId===site.id))continue;
      if(!g._blue.some(u=>u.hp>0&&(u.x-site.x)**2+(u.z-site.z)**2<3.4**2))continue;
      site.state='liberated';g.events.push({kind:'liberated',site});
    }else if(site.state==='building'&&g.ticks-site.startTick>=FACTORY.buildTicks){
      site.state='running';site.builtTick=g.ticks;g.events.push({kind:'built',site});
    }else if(site.state==='running'){
      if(!isWorkshop)supplyFront(g,createUnit,site);
      else if((g.ticks-site.builtTick)%(30*FACTORY.boxPeriod)===0){
        f.stock++;
        if(++f.boxes===FACTORY.permitBoxes)f.permit=true;
        g.events.push({kind:'box',site,count:f.boxes});
      }
    }
  }
}
