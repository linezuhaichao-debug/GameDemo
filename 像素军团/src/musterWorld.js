import {Batch} from './voxel.js';
import {GATES,clamp} from './muster.js';

export function musterRoad(box,level,rand){
  for(const side of [-1,1]){
    for(let i=0;i<49;i++){
      const z=40-i*1.7,x=side*4.95;
      box(x,0,z,.34,.23,1.66,i%4===0?'#f6af38':'#bec8bc');
      if(i%3===0){
        box(x,.21,z,.18,.56,.2,'#435665');
        box(x,.63,z,.21,.13,.21,'#ffe68a');
        box(x,.43,z-.84,.12,.12,1.7,'#8599a8');
      }
      if(i%6===0)for(let k=0;k<6;k++)box(side*(5.4+rand()*1.35),0,z+rand(),.2,.12,.2,'#ffe37a');
    }
    for(const line of GATES){
      const z=line[0].z;
      for(let j=0;j<5;j++)box(side*4.01,.027,z+1+j*.55,.41,.015,.21,'#ffe98e',side*.48);
    }
  }
  for(let i=0;i<7;i++)box((i-3)*1.52,0,level.base.z,1.5,.32,2.22,'#363949');
}
function mesh(parent,make,x,y,z){
  const b=new Batch();make(b.add.bind(b));
  const m=b.mesh();b.dispose();parent.add(m);m.position.set(x,y,z);return m;
}
function portal(root,gate){
  const w=gate.index===0?4.38:4.04;
  const multiply=gate.type==='double',color=multiply?'#b476ff':'#14ecff',edge=multiply?'#f3c8ff':'#bcffff';
  const frame=mesh(root,b=>{
    b(0,.04,0,w,.08,.46,'#192e46');
    b(0,.12,0,w,.04,.16,edge);
    for(const s of [-1,1]){
      const x=s*w/2;
      b(x,0,0,.56,.38,.84,'#142e45');
      b(x,.32,0,.4,2.14,.42,'#235381');
      b(x,.46,.22,.2,1.91,.11,color);
      b(x,2.32,0,.54,.32,.62,'#e0f2ff');
      b(x,2.61,0,.32,.2,.4,color);
      for(let j=0;j<3;j++)b(s*.34,.055,.88+j*.63,.92,.034,.23,edge,-s*.53);
    }
    b(0,2.25,0,w,.28,.32,'#134378');
    b(0,2.31,.18,w-.2,.14,.08,color);
  },gate.x,0,gate.z);
  const glow=mesh(root,b=>{
    b(0,.16,0,w-.32,2.11,.05,color);
    for(let i=0;i<9;i++)b((i-4)*.4,.18,0,.065,2.06,.08,edge);
  },gate.x,0,gate.z);
  glow.material.transparent=true;glow.material.depthWrite=false;
  return {frame,glow,gate};
}
function armor(root,i,z){
  const x=(i-3)*1.52,height=i%3===0?4.25:3.48;
  const slab=mesh(root,b=>{
    b(0,0,0,1.51,height,1.58,'#491f35');
    b(0,.32,.23,1.43,height-.36,1.42,'#d63236');
    b(0,height-.26,0,1.54,.27,1.82,'#ff5944');
    b(0,height,0,1.21,.18,1.34,'#742234');
    for(const s of [-1,1]){
      b(s*.62,0,.95,.16,height-.21,.26,'#662238');
      b(s*.5,.22,1,.09,height-.55,.08,'#ff9366');
      b(s*.42,height+.18,0,.24,.22,.88,'#fc4a39');
    }
    for(let j=0;j<4;j++)b(0,.38+j*.66,.95,1.13,.08,.1,'#471f36');
    b(0,height-.77,1,.87,.27,.1,'#441728');
    b(0,height-.72,1.07,.71,.14,.07,'#ffbd4c');
    if(i===3)for(let j=0;j<3;j++)for(const s of [-1,1])b(s*j*.15,2.6-j*.16,1.12,.21,.23,.16,'#fff2cd');
  },x,0,z);
  const plate=mesh(root,b=>{
    b(0,0,0,.92,1.23,.16,'#fc4638');
    for(const s of [-1,1])for(const t of [.12,1.01])b(s*.33,t,.1,.13,.12,.12,'#ffd599');
  },x,.68,z+1.12);
  const crack=mesh(root,b=>{
    for(let k=0;k<9;k++)b(Math.sin(k*1.2)*.12,k*.19,0,.18,.23,.05,'#331629');
  },x,1,z+1.25);
  return {slab,plate,crack};
}
export class MusterWorld{
  constructor(root,level){
    this.portals=GATES.flat().map(gate=>portal(root,gate));
    this.wall=Array.from({length:7},(_,i)=>armor(root,i,level.base.z));
  }
  draw(g,time,ending,reduced){
    const m=g.muster;
    for(const {frame,glow,gate} of this.portals){
      const diff=gate.index-m.history.length;
      const k=diff===-1&&!reduced?clamp(1-(g.elapsed-m.lastAt)*2,0,1):diff<0?0:1;
      frame.visible=glow.visible=k>0;
      if(!k)continue;
      frame.scale.y=glow.scale.y=k;
      const chosen=gate===m.choice;
      frame.material.color.setScalar(diff>0?.42:chosen?2.45:1.25);
      glow.material.opacity=diff>0?.08:chosen?.62:.26+(reduced?0:.09*Math.sin(time*5));
    }
    for(let i=0;i<this.wall.length;i++){
      const {slab,plate,crack}=this.wall[i],damage=1-g.baseHp/g.baseMaxHp;
      const delay=Math.abs(i-3)*.13;
      const fall=ending<0?0:reduced?1:clamp((ending-delay-.12)/.88,0,1);
      slab.scale.y=1-.91*fall*fall;
      slab.rotation.z=Math.sin(fall*Math.PI)*.22*(i%2?1:-1);
      const flash=reduced?0:clamp(1-(g.elapsed-m.wallHits[i])*6,0,1);
      slab.material.color.setScalar((1+flash*2.1)*(1-.78*fall));
      const chip=clamp((damage-.35-((i*5)%7)*.065)*7,0,1);
      plate.position.y=.68-.61*chip;plate.rotation.x=-chip*1.45;
      plate.material.color.copy(slab.material.color);
      crack.visible=damage>.18+delay*.56&&!fall;
      crack.scale.y=.5+damage;
    }
  }
}
