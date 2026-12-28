import {createTerritory} from './territory.js';
import {teach,steerBot,nearest} from './bot.js';
import {N, SIZE, STEP, ROUND, RES, RADIUS, PLAYABLE, HOMES, COLORS, NAMES, XP, makeTown, speedAt, clip, cell, cx, cz, d2, rng} from './town.js';

const MARGIN=1/RES+.01;
const shortest = a=>Math.atan2(Math.sin(a),Math.cos(a));
const at = (x,z)=>Math.floor(z*RES)*N+Math.floor(x*RES);

function spawn(id) {
  const [x,z]=HOMES[id-1];
  return {id,name:NAMES[id],color:COLORS[id],x,z,dir:Math.PI,want:Math.PI,speed:0,alive:true,
    score:0,level:1,xp:0,count:0,kills:0,area:0,land:[],trail:[],path:[],loops:0,
    hitBy:0,home:cell(x,z),lastSafe:cell(x,z),leftAt:0,lastLoop:0,danger:false,
    route:null,returning:false,think:.25,target:0,huntAfter:0,planned:new Int32Array(3),steps:0};
}

export class Match {
  constructor(onEvent=()=>{},seed=51) {
    this.onEvent=onEvent;
    this.items=makeTown();
    this.grid=createTerritory(N,N);
    this.lines=new Uint8Array(N*N);
    this.contacts=new Uint8Array(5);
    this.reset(seed);
  }
  reset(seed) {
    this.random=rng(seed); this.guide=0; this.manual=false;
    this.time=0;this.frames=0;this.done=false;this.reason='';this.clock=ROUND;
    this.players=[spawn(1),spawn(2),spawn(3),spawn(4)]; this.me=this.players[0];
    const {owner,obstacle}=this.grid;
    this.lines.fill(0); this.contacts.fill(0); owner.fill(0);
    for(let i=0;i<N*N;i++) {
      const x=i%N,z=i/N|0;
      if(!x||!z||x===N-1||z===N-1){ obstacle[i]=1;continue; }
      for(const p of this.players) if(d2(cx(i),cz(i),p.x,p.z)<RADIUS**2){
        owner[i]=p.id; p.land.push(i); p.area++; break;
      }
    }
    for(const item of this.items) item.taken=0;
    this.revision=0;
  }
  percent(p=this.me) {return p.area*100/PLAYABLE;}
  steer(x,z) {
    if(this.done || !Number.isFinite(x+z) || !(x||z)) return;
    this.manual=true; this.me.want=Math.atan2(z,x);
  }
  predict(p) {
    const own=this.grid.owner;
    let want=p.want;
    // 只对本来就朝向己方边界的玩家略微吸附；不改实际速度、不隔空闭合。
    if(p.trail.length>=8) {
      let best=Infinity, offset=0;
      for(let j=-4;j<=4;j++) {
        const a=want+j*.18;
        for(let s=.26;s<=.95;s+=.22) {
          const x=p.x+Math.cos(a)*s, z=p.z+Math.sin(a)*s;
          if(x<0||x>=SIZE||z<0||z>=SIZE||own[at(x,z)]!==p.id) continue;
          const cost=s+.025*Math.abs(j);
          if(cost<best) {offset=j*.18;best=cost;}
          break;
        }
      }
      want+=offset*.65;
    }
    const delta=shortest(want-p.dir);
    p.dir+=clip(delta*.32,-.225,.225);
    p.speed+=(speedAt(p.level)*(1-.115*Math.min(1,Math.abs(delta)))-p.speed)*.17;
    let dx=Math.cos(p.dir)*p.speed*STEP,dz=Math.sin(p.dir)*p.speed*STEP;
    const x=p.x,z=p.z;
    if(x+dx<MARGIN || x+dx>SIZE-MARGIN){dx=-dx; p.dir=Math.PI-p.dir; p.want=Math.PI-p.want;}
    if(z+dz<MARGIN || z+dz>SIZE-MARGIN){dz=-dz; p.dir=-p.dir; p.want=-p.want;}
    p.x=clip(x+dx,MARGIN,SIZE-MARGIN);p.z=clip(z+dz,MARGIN,SIZE-MARGIN);
    const a=at(x,z),b=at(p.x,p.z);
    // 固定步长最大位移 < 一格，斜穿两条格线时按到达先后补中间格。
    p.steps=0;
    if(Math.abs(a-b)>1 && Math.abs(a-b)!==N) {
      const tx=((a%N+(dx>0?1:0))/RES-x)/dx;
      const tz=(((a/N|0)+(dz>0?1:0))/RES-z)/dz;
      p.planned[p.steps++]=a+(tx<tz?Math.sign(dx):Math.sign(dz)*N);
    }
    p.planned[p.steps++]=b;
  }
  clearTrail(p) {
    for(const i of p.trail) if(this.lines[i]===p.id) this.lines[i]=0;
    p.path.length=p.trail.length=0; p.leftAt=0; p.danger=false;
  }
  capture(p) {
    const change=this.grid.applyCapture(p.trail,p.id);
    this.clearTrail(p);
    p.route=null;p.returning=false;
    if(!change.newly) return;
    this.revision++;p.area+=change.newly;p.loops++;p.lastLoop=this.time;
    for(const i of change.cells) p.land.push(i);
    for(const q of this.players) if(change.losses[q.id]) {
      q.area-=change.losses[q.id];
      let k=0;
      for(const i of q.land) if(this.grid.owner[i]===q.id) q.land[k++]=i;
      q.land.length=k;
      if(q.area===0 && q.alive) q.hitBy=-p.id;
    }
    const landScore=Math.round(change.newly*.28);
    p.score+=landScore;
    const from=p.level, loot=[];
    // 所有权转移与物品消费同 tick 完成；升级时重新检测已占地的待解锁物品。
    for(let tier=1;tier<=Math.min(4,p.level);tier++) {
      for(const o of this.items) if(!o.taken && o.tier===tier && this.grid.owner[o.cell]===p.id) {
        o.taken=p.id; p.xp+=o.xp; p.score+=o.value; p.count++; loot.push(o);
        while(p.level<XP.length-1 && p.xp>=XP[p.level+1]) p.level++;
      }
    }
    loot.sort((a,b)=>a.tier-b.tier || d2(a.x,a.z,p.x,p.z)-d2(b.x,b.z,p.x,p.z));
    this.onEvent('capture',p,{change,landScore,from,loot});
  }
  enter(p,i) {
    if(this.grid.obstacle[i]) return;
    if(this.grid.owner[i]===p.id){
      if(p.trail.length) this.capture(p);
      p.lastSafe=i; p.home=i;
    } else {
      if(!p.trail.length){
        p.leftAt=this.time; p.path.push(cx(p.lastSafe),cz(p.lastSafe));
        this.onEvent('leave',p);
      }
      if(!this.lines[i]) {p.trail.push(i);this.lines[i]=p.id;}
    }
  }
  eliminate(p) {
    const by=this.players[Math.abs(p.hitBy)-1];
    if(p.hitBy<0 && by) {by.kills++;by.score+=250;}
    p.alive=false;
    this.onEvent('cut',p,by);
    this.clearTrail(p);
    if(p===this.me) {
      this.end(p.hitBy<0?'lost':'cut');
    } else {
      for(const i of p.land) if(this.grid.owner[i]===p.id) this.grid.owner[i]=0;
      p.area=0;p.land.length=0;this.revision++;
    }
  }
  resolve() {
    const ps=this.players, own=this.grid.owner, line=this.lines;
    const contacts=this.contacts; contacts.fill(0);
    // 两阶段判定，所有人先读同一批活线，切线优先于同帧闭合。
    for(const p of ps) if(p.alive) {
      for(let k=0;k<p.steps;k++) {
        const i=p.planned[k];
        // 有效触碰距离固定，体型增长不暗中加大攻击范围。
        for(let j=-1;j<=1;j++) for(let a=-1;a<=1;a++) {
          const m=i+N*j+a,id=line[m];
          if(!id || id===p.id) continue;
          if(m===i || d2(p.x,p.z,cx(m),cz(m))<=.34**2) contacts[id]|=1<<p.id;
        }
      }
    }
    // 同一空格同时新画两条线，双方互切；站在自己地盘的人不会留下易受攻击的线。
    for(let a=0;a<4;a++) for(let b=a+1;b<4;b++) {
      const p=ps[a],q=ps[b];
      if(!p.alive||!q.alive) continue;
      for(let j=0;j<p.steps;j++) for(let k=0;k<q.steps;k++) if(p.planned[j]===q.planned[k]) {
        const id=own[p.planned[j]];
        // 若已有一方先留下线，切线者不被同一格反杀；第三人的旧线不排除二者相撞。
        const old=line[p.planned[j]];
        if(old===p.id || old===q.id) continue;
        if(id!==p.id)contacts[p.id]|=1<<q.id;
        if(id!==q.id)contacts[q.id]|=1<<p.id;
      }
    }
    for(const p of ps) if(p.alive && contacts[p.id]) {
      for(const q of ps) if(contacts[p.id] & (1<<q.id)) {
        q.kills++; q.score+=250;
        if(!p.hitBy) p.hitBy=q.id;
      }
    }
    for(const p of ps) if(p.alive && p.hitBy) this.eliminate(p);
    if(this.done) return;
    // 完全同时的领地提交按轮换的优先序处理，不固定偏向编号较小者。
    for(let a=0;a<4;a++) {
      const p=ps[(a+this.frames)%4];
      if(!p.alive || p.hitBy) continue;
      for(let k=0;k<p.steps;k++) this.enter(p,p.planned[k]);
      if(p.trail.length) {
        const path=p.path,n=path.length;
        if(!n || d2(path[n-2],path[n-1],p.x,p.z)>.14**2) path.push(p.x,p.z);
      }
    }
    for(const p of ps) if(p.alive && p.hitBy) this.eliminate(p);
  }
  scan() {
    for(const p of this.players) {
      if(!p.alive || !p.trail.length) continue;
      p.home=nearest(this,p);
      let distance=Infinity;
      for(const q of this.players) if(q.alive && p!==q){
        for(let j=0;j<p.trail.length;j+=2){
          const i=p.trail[j];distance=Math.min(distance,d2(cx(i),cz(i),q.x,q.z));
        }
      }
      p.danger=distance<5.2**2;
    }
  }
  tick() {
    if(this.done) return;
    this.frames++;this.time=this.frames*STEP;this.clock=Math.max(0,ROUND-this.time);
    if(this.frames%6===0) this.scan();
    for(const p of this.players) if(p.alive){
      if(p.id!==1) steerBot(this,p,STEP);
      else if(!this.manual) teach(this,p);
      this.predict(p);
    }
    this.resolve();
    if(!this.clock && !this.done)this.end('time');
  }
  end(reason) {
    this.done=true;this.reason=reason;
    this.onEvent('end',this.me,reason);
  }
}
