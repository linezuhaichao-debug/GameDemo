// TF02 的战场编制独立于永久库存。每局创建自己的关口与通行区域。
export const SNOW = {
  id:'TF02', mission:'TF02', name:'雪线总攻', level:3, limit:90, cap:6, multiplier:1,
  reward:{alloy:40, energy:20}, types:Array(6).fill('rifle'),
  gateHp:1080, baseHp:2550, redLimit:50,
  waves:[{at:4,count:8},{at:9,count:10},{at:15,count:10},{at:21,count:10}]
};
export const GATE='snow-gate';
// 拾取物与普通步兵的脚圈共用实际战场尺寸，投影随原镜头自然缩放。
export const UNIT_RING={rifle:.4*1.11,scout:.84*1.11,guardian:1.03*1.11};
export const CARD={
  radius:UNIT_RING.rifle,width:UNIT_RING.rifle*2,height:UNIT_RING.rifle*2*26/48,depth:.116,y:.74,
  rifle:4,scout:2,threshold:{rifle:4,scout:2},period:8
};
const arc=[[-4,1.25],[-1.4,-3.1],[-4.1,-3.5],[-2.95,-5.35],[-1.05,-6.5],
           [1.05,-6.5],[2.95,-5.35],[4.1,-3.5],[4.55,-1.2],[4,1.25]];

export function snowLevel(){
  const props=[['warehouse',-5.85,-12.55,4.8,3.35],['crate',-4.4,-9.86,1.35,1.3],
    ['container',-6.6,-7.35,3.3,1.5],['house',6.48,-15,3.3,3],
    ['container',5.55,-22.8,3.3,1.5],['crate',4.38,-21.25,1.35,1.3],
    ['station',-6,-26,4.5,2.44],['container',-5.3,-29.4,3.3,1.5]];
  const trees=[];
  for(const s of [-1,1])for(let j=0;j<51;j++){
    const z=-47+j*1.73;
    const x=s*(z>-6.6&&z<4.5?6.35+j%3*.33:4.82+(j*31%9)*.2);
    if(!props.some(([,a,b,w,d])=>Math.abs(x-a)<w/2+.86&&Math.abs(z-b)<d/2+1)&&Math.abs(z+18.5)>1.65)
      trees.push({x,z,t:'snow',h:.83+(j%4)*.155});
    trees.push({x:s*(7.8+(j%3)*.6),z:z+.67,t:'snow',h:1.22});
    if(z<-17)trees.push({x:s*(10.2+(j%5)*.77),z,t:'snow',h:1.36});
  }
  const base={x:0,z:-29},gate={x:0,z:-18.5},barrier=[0,gate.z,15,1.1];
  const opaque=props.map(([,x,z,w,d])=>[x,z,w,d]);
  // 密林边界让两侧留出包围位置，又不会让追击中的士兵跑进树冠。
  const edges=[[-6.45,-21,4.3,30],[6.45,-21,4.3,30],[-6.35,1,1.5,14],[6.35,1,1.5,14],
    [0,22,15,29],[0,-34.3,15,6]];
  return {
    id:SNOW.level,nodeId:SNOW.id,missionDef:SNOW,title:SNOW.name,terrain:'snow',
    width:14,depth:74,base,gate,barrier,hasBase:true,baseHp:SNOW.baseHp,
    roads:[[0,0,5.3,90]],water:[],trees,props,capture:[],
    buildings:opaque,opaque:[...opaque,barrier],blocks:[...opaque,...edges,[0,base.z,4.7,3.55],barrier],
    players:[-.8,.8].flatMap(z=>[-1.2,0,1.2].map(x=>['rifle',x,z])),
    enemies:[['rifle',0,-3.45],...arc.map(([x,z])=>['rifle',x,z]),['scout',0,-8.8]]
  };
}

export function deploySnow(g){
  const gate={...g.level.gate,id:GATE,type:'gate',team:'red',state:'idle',hp:SNOW.gateHp,maxHp:SNOW.gateHp,hitFlash:0};
  g.snow={gate,wave:0,sent:g.level.enemies.length,peak:SNOW.cap,earned:{rifle:0,scout:0},
    lost:0,cards:[],drops:[],defeated:{rifle:0,scout:0},pickup:null,runner:null,overtaken:false,notice:'',until:0,priority:0};
  for(const [i,u] of g.units.entries()){
    if(u.team==='blue'){
      u.cooldown=.25+.09*i;
      u.aim=u.angle=Math.PI+Math.sign(u.x)*.2;
      continue;
    }
    const k=i-SNOW.cap;
    u.aim=u.angle=Math.atan2(-u.x,-u.z);
    u.guard=null;
    // 先锋先开火，外围兵的接敌与坦克开炮稍后发生。保留主动点杀、撤离的自由。
    const tank=u.type==='scout';
    const front=k<3||k===10;
    u.hp=u.maxHp=tank?120:front?36:54;
    u.damage=tank?13:5;
    u.cooldown=k===0?.45:tank?7.6:4.8+(k%5)*.58;
    u.advanceAt=k===0?0:tank?2.7:1.6+(k%4)*.52;
    u.speed=tank?2.75:1.72;
    u.vanguard=tank;
  }
}

export function snowNotice(g,copy,priority=1,duration=1.55){
  const s=g.snow;
  if(s.priority>priority&&g.elapsed<s.until)return;
  s.notice=copy;s.priority=priority;s.until=g.elapsed+duration;
}

export function updateSnow(g,createUnit,dt){
  const s=g.snow, wave=SNOW.waves[s.wave];
  s.gate.hitFlash=Math.max(0,s.gate.hitFlash-dt*5);
  if(!wave||g.elapsed<wave.at||s.sent>=SNOW.redLimit)return;
  const z=s.gate.hp>0?s.gate.z+1.45:g.level.base.z+2.7;
  const count=Math.min(wave.count,SNOW.redLimit-s.sent);
  for(let i=0;i<count;i++){
    const tank=i===count-1;
    const x=tank?0:(i<5?(i-2)*1.26:(i-6.5)*1.45);
    const pz=z+(i<5?2.65:i<9?1.35:0);
    const hp=tank?158:76;
    g.units.push(createUnit('wave-'+(++s.sent),tank?'scout':'rifle','red',x,tank?z:pz,{
      order:'attack',phase:g._rng()*Math.PI*2,cooldown:.45+g._rng()*.65,
      hp,maxHp:hp,damage:tank?14:6,speed:tank?2.28:2.92,advanceAt:0,vanguard:tank&&s.wave===0
    }));
  }
  s.wave++;
  g.events.push({kind:'enemyWave',count});
  if(s.sent===SNOW.redLimit)snowNotice(g,'敌援已尽，进攻大营',3,2.25);
  else snowNotice(g,'敌援正在靠近  ＋'+count);
}

export function noteStrength(g){
  const s=g.snow;
  const blue=SNOW.cap+g.temporaryUnitCount-s.lost;
  s.peak=Math.max(s.peak,blue);
  if(!s.overtaken&&blue>s.sent-g.kills){
    s.overtaken=true;
    snowNotice(g,'兵力反超！进攻大营',4,2.35);
  }
}

// 两种击杀进度独立累计，达到门槛的那名敌人所在位置才产生一张卡。
export function dropSnowCard(g,u,isBlocked){
  const s=g.snow;
  if(++s.defeated[u.type]%CARD.threshold[u.type])return;
  const space=(x,z)=>!isBlocked(x,z,g.level,null,.29)
    && !s.cards.some(other=>(other.x-x)**2+(other.z-z)**2<1.04);
  let x=u.x,z=u.z;
  // 不叠牌。被另一圈或障碍物占用时，落在旁边最近的可走位置。
  if(!space(x,z)){
    for(let i=0;i<32;i++){
      const a=i*Math.PI*.25,r=1.08+.34*Math.floor(i/8);
      const px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
      if(space(px,pz)){x=px;z=pz;break;}
    }
  }
  const card={id:u.id,type:u.type,x,z,born:g.elapsed,taken:false};
  s.cards.push(card);s.drops.push(card);
  g.events.push({kind:'cardDrop',card});
}

// 悬浮与旋转只读战斗时钟，暂停保持姿态。关闭动态效果时固定在正面。
export function cardHeight(card,time,reduced){
  if(reduced)return CARD.y;
  const age=Math.max(0,time-card.born);
  // 厂区清场牌从爆烟上方落下；雪线保持原来的小幅弹跳。
  const rise=card.lift?card.lift*Math.max(0,1-(age/.68)**2):Math.sin(Math.min(1,age/.38)*Math.PI)*.29;
  return CARD.y+Math.sin(age*2.9)*.085+rise;
}
export function cardAngle(card,time,reduced){
  if(reduced)return 0;
  const turn=(time-card.born)*2*Math.PI/CARD.period;
  // 两面正对镜头时稍慢，经过窄边时稍快。
  return turn-.26*Math.sin(turn*2);
}
