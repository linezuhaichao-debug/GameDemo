import { SIZE, FIRST, cx, cz, cell, clip, d2 } from './town.js';

// 与玩家共用的导航查询。仅用真实领地，没有固定出生点或隐藏安全区。
export function nearest(game, p, x=p.x, z=p.z) {
  let index=-1, best=Infinity;
  const own=game.grid.owner;
  for (let n=0;n<p.land.length;n++) {
    const i=p.land[n];
    if(own[i]!==p.id) continue;
    const dist=d2(x,z,cx(i),cz(i));
    if(dist<best){ best=dist; index=i; }
  }
  return index;
}

// 从当前位置附近的已占地块向四周试探矩形走廊，按空地、可吞物、风险和行程评分。
function plan(game,p) {
  const rng=game.random, own=game.grid.owner;
  let best=-Infinity, route=null;
  const early=game.time<35;
  for(let n=0;n<28;n++) {
    const base=n<8 ? cell(p.x,p.z) : p.land[Math.floor(rng()*p.land.length)];
    if(own[base]!==p.id) continue;
    const x=cx(base), z=cz(base);
    const orientation=(n&3)*Math.PI*.5+(rng()-.5)*.6;
    const dx=Math.cos(orientation), dz=Math.sin(orientation);
    const side=n&4 ? -1 : 1;
    const reach=5.2+rng()*(early?4.6:7.8), w=4.8+rng()*(early?4:7);
    const ax=x+dx*reach, az=z+dz*reach;
    const bx=ax+dz*side*w, bz=az-dx*side*w;
    if(Math.min(ax,az,bx,bz)<1 || Math.max(ax,az,bx,bz)>SIZE-1) continue;
    if(own[cell(ax,az)]===p.id || own[cell(bx,bz)]===p.id) continue;
    // 尽可能宽地返回己方地块，杜绝画完一圈后向已失守的出生点寻路。
    let tx=x,tz=z;
    for(let k=1;k<=9;k++) {
      const u=x+dz*side*k*w/9,v=z-dx*side*k*w/9;
      if(u<1||u>SIZE-1||v<1||v>SIZE-1||own[cell(u,v)]!==p.id) break;
      tx=u;tz=v;
    }
    const midX=(x+ax+bx+tx)*.25,midZ=(z+az+bz+tz)*.25;
    let gain=0, risk=0;
    for(let s=1;s<=4;s++) for(let j=1;j<=4;j++) {
      const u=x+dx*reach*s/4+dz*side*w*j/4, v=z+dz*reach*s/4-dx*side*w*j/4;
      if(u<0||u>=SIZE||v<0||v>=SIZE) continue;
      const id=own[cell(u,v)];
      gain+=id===p.id ? -1 : !id?1:early?-.95:1.16;
    }
    for(const o of game.items) {
      if(o.taken || o.tier>p.level || Math.abs(o.x-midX)>9 || Math.abs(o.z-midZ)>9) continue;
      const a=(o.x-x)*dx+(o.z-z)*dz, b=((o.x-x)*dz-(o.z-z)*dx)*side;
      if(a>0 && a<reach && b>0 && b<w && own[o.cell]!==p.id) gain+=1.1+o.tier*.55;
    }
    for (const q of game.players) if(q!==p && q.alive){
      const dist=Math.sqrt(d2(q.x,q.z,midX,midZ));
      risk+=Math.max(0,(early?15:8)-dist)*(early?3.2:1.65);
    }
    const travel=Math.sqrt(d2(p.x,p.z,x,z));
    const score=gain+rng()*7-risk-travel*.58-early*.23*Math.min(midX,midZ,SIZE-midX,SIZE-midZ);
    if(score>best){best=score;route=[[x,z],[ax,az],[bx,bz],[tx,tz]];}
  }
  return route || [[clip(p.x+(rng()-.5)*11,2,SIZE-2),clip(p.z+(rng()-.5)*11,2,SIZE-2)],[p.x,p.z]];
}

function retreat(game,p) {
  const i=nearest(game,p);
  if(i<0) return;
  p.route=[[cx(i),cz(i)]]; p.target=0; p.returning=true;
}

export function steerBot(game,p,dt) {
  p.think-=dt;
  if(p.think<=0) {
    p.think=.23+game.random()*.19;
    if(p.trail.length && (p.danger || game.time-p.leftAt>8 || p.returning)) retreat(game,p);
    // 有限观察半径、间隔决策；攻击路线也要走完实际距离才能切线。
    else if(!p.returning && game.time>32 && game.time>p.huntAfter) {
      let target=-1, best=game.time>80 ? 6.4**2 : 4.3**2;
      for(const q of game.players) if(q!==p && q.alive) {
        for(let j=0;j<q.trail.length-5;j+=3) {
          const i=q.trail[j],d=d2(p.x,p.z,cx(i),cz(i));
          if(d<best){best=d;target=i;}
        }
      }
      if(target!==-1 && game.random()<.56){
        const home=nearest(game,p);
        if(home>=0){p.route=[[cx(target),cz(target)],[cx(home),cz(home)]];p.target=0;p.huntAfter=game.time+5;}
      }
    }
  }
  if(!p.route || p.target>=p.route.length){
    if(p.trail.length) retreat(game,p);
    else {p.route=plan(game,p);p.target=0;p.returning=false;}
  }
  while(p.route && p.target<p.route.length) {
    const [x,z]=p.route[p.target];
    if(d2(p.x,p.z,x,z)<.48**2) {p.target++;continue;}
    p.want=Math.atan2(z-p.z,x-p.x);break;
  }
}

// 未接管时示范一圈；首个方向输入即永久退出示范。此后松手不会代操。
export function teach(game,p) {
  if(p.loops) {
    const t=(game.time-p.lastLoop)*2.1;
    p.want=Math.atan2(44+1.55*Math.sin(t)-p.z,20+1.55*Math.cos(t)-p.x);
  } else {
    const k=game.guide;
    if(k<FIRST.length-1 && d2(p.x,p.z,...FIRST[k])<.45**2) game.guide++;
    const [x,z]=FIRST[game.guide];
    p.want=Math.atan2(z-p.z,x-p.x);
  }
}
