import {FIRST,N,clip,cx,cz,UNLOCK} from './town.js';

const TAU=Math.PI*2;
const ink='#123d72',gold='#ffdf47';
const accent=['#fff','#b3ffff','#fff6a1','#ffd3ff','#ceff86'];
function star(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.moveTo(x,y-r);
  g.quadraticCurveTo(x+.12*r,y-.13*r,x+.84*r,y);g.quadraticCurveTo(x+.13*r,y+.13*r,x,y+r);
  g.quadraticCurveTo(x-.13*r,y+.13*r,x-.84*r,y);g.quadraticCurveTo(x-.12*r,y-.13*r,x,y-r);g.fill();
}
function stroke(c,w,col){c.lineWidth=w;c.strokeStyle=col;c.stroke();}
function tag(c,str,x,y,fs,color,border=ink){
  c.font=`800 ${fs}px InterLocal,TownFace,sans-serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle=border;c.lineWidth=fs*.23;c.strokeText(str,x,y);c.fillText(str,x,y);
}
function arrow(c,x,y,angle,size,col,border){
  c.save(); c.translate(x,y);c.rotate(angle);c.beginPath();c.moveTo(size*.8,0);
  c.lineTo(-size*.51,-size*.74);c.lineTo(-size*.21,0);c.lineTo(-size*.51,size*.74);c.closePath();
  stroke(c,Math.max(1.6,size*.3),border);c.fillStyle=col;c.fill();c.restore();
}
export function logo(canvas){
  const c=canvas.getContext('2d');c.clearRect(0,0,1440,588);c.lineJoin='round';c.lineCap='round';
  const text='圈地吞吞吞';c.font='278px Playful,TownFace,sans-serif';c.textAlign='center';c.textBaseline='middle';
  // 先画整枚贴纸的背板再画字面，避免后一个字的描边盖住前一个字。
  for (const [offset,width,color] of [[39,82,'#176397'],[24,91,'#fff'],[0,89,'#fff'],[27,65,'#113b77'],[0,64,'#153971'],[8,2,''],[0,0,'']]) {
    for(let i=0;i<text.length;i++) {
      c.save();c.translate(201+i*259,248+[28,-13,5,-9,25][i]+offset);c.rotate([-.115,-.05,.018,.055,.15][i]);c.scale(1,1.13);
      const gradient=c.createLinearGradient(0,-110,0,105);
      gradient.addColorStop(0,i<2?'#fff':'#fff994');gradient.addColorStop(.45,i<2?'#fff':'#ffed44');gradient.addColorStop(1,i<2?'#8feaff':'#ffae13');
      c.strokeStyle=c.fillStyle=color||(offset?(i<2?'#259fe7':'#fb7427'):gradient);
      if(width){c.lineWidth=width;c.strokeText(text[i],0,0);}
      c.fillText(text[i],0,0);c.restore();
    }
  }
  for(const [x,y,r] of [[91,95,59],[1318,85,65],[1390,38,26],[74,474,32],[1102,471,34]]){
    star(c,x,y,r+15,'#fff');star(c,x,y,r,'#ffbc18');
  }
}

// 一个透明画布负责地图上的动态标记、粒子、跳字和小地图。所有坐标都从正交镜头映射。
export class Feedback {
  constructor(ui,sound,announce){
    this.ui=ui;this.sound=sound;this.announce=announce;
    this.c=ui.fx.getContext('2d');this.map=ui.radar.getContext('2d');
    this.staticMap=document.createElement('canvas');this.staticMap.width=this.staticMap.height=N;
    this.mini=this.staticMap.getContext('2d');this.image=this.mini.createImageData(N,N);
    this.bits=Array.from({length:124},()=>({}));this.points=Array.from({length:42},()=>({}));this.rings=Array.from({length:12},()=>({}));
    this.reset();
  }
  reset(){
    this.bn=this.pn=this.rn=this.combo=0;this.lastEat=-12;this.mapTime=-1;this.rev=-1;this.hit=-9;
    for(const pool of [this.bits,this.points,this.rings]) for(const e of pool)e.t=-100;
  }
  resize(w,h,dpr){
    const c=this.c;c.canvas.width=Math.round(w*dpr);c.canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);c.lineCap=c.lineJoin='round';
  }
  burst(x,z,y,color,t,n=16){
    for(let j=0;j<n;j++){
      const b=this.bits[this.bn++%this.bits.length],a=Math.random()*TAU,r=.52+Math.random()*2.14;
      b.x=x;b.z=z;b.y=y;b.dx=Math.cos(a)*r;b.dz=Math.sin(a)*r;b.h=1+Math.random()*3;
      b.t=t;b.life=.32+.46*Math.random();b.col=j%3===0?gold:j%3===1?color:'#ffffff';b.size=3+Math.random()*6;
    }
  }
  ring(p,t,color,r){const e=this.rings[this.rn++%12]; e.x=p.x;e.z=p.z;e.t=t;e.col=color;e.r=r;}
  number(p,value,t,col,slot){
    const b=this.points[this.pn++%this.points.length]; b.x=p.x;b.z=p.z;b.t=t;b.col=col;b.value='+'+value;b.slot=slot;
  }
  wave(p,cells,t){
    this.ring(p,t,'#fff',3.6); this.ring(p,t+.13,accent[p.id],4.5);
    const cnt=Math.min(15,Math.ceil(Math.sqrt(cells.length)*.62));
    for(let j=0;j<cnt;j++){
      const i=cells[Math.floor(j*cells.length/cnt)];this.burst(cx(i),cz(i),.18,accent[p.id],t+j*.012,2);
    }
    if(p.id===1 && cells.length>3)this.number(p,Math.round(cells.length*.28),t,gold,0);
  }
  eat(p,item,t){
    if(p.id!==1)return;
    this.combo=t-this.lastEat<1.15?this.combo+1:1;this.lastEat=t;
    this.sound.eat(this.combo,item.tier);
    this.number(p,item.value,t,item.tier>1?gold:'#fff',this.combo);
    this.burst(p.x,p.z,1.15,accent[1],t,3+Math.min(5,this.combo));
    if(this.combo>=2)this.announce('combo','COMBO ×'+this.combo);
  }
  grow(p,t){
    if(!p.alive)return;
    this.ring(p,t,gold,4);this.ring(p,t+.1,'#fff',5.8);this.burst(p.x,p.z,1.55,gold,t,38);
    if(p.id===1){
      this.sound.level(p.level);
      this.announce('upgrade',`Lv.${p.level}  ${UNLOCK[p.level]?'可吞'+UNLOCK[p.level]:'体型和速度提升'}`);
    }
  }
  radar(w) {
    if(w.now-this.mapTime<.085)return;
    this.mapTime=w.now;const c=this.map,m=w.match;
    if(this.rev!==m.revision){
      this.rev=m.revision;this.image.data.set(w.ground.pixels);this.mini.putImageData(this.image,0,0);
    }
    c.fillStyle='#244771';c.fillRect(0,0,208,208);c.fillStyle='#39648b';
    for(let i=1;i<4;i++){c.fillRect(i*52,0,2,208);c.fillRect(0,i*52,208,2);}
    c.drawImage(this.staticMap,0,0,208,208);
    for(const p of m.players)if(p.alive){
      const path=p.path;if(path.length){
        c.beginPath();for(let j=0;j<path.length;j+=2)c.lineTo(path[j]*3.25,path[j+1]*3.25);stroke(c,3,p.id===1?'#fff':p.color);
      }
      c.beginPath();c.arc(p.x*3.25,p.z*3.25,p.id===1?10:7,0,TAU);c.fillStyle=p.color;c.fill();stroke(c,p.id===1?5:3,'#fff');
    }
  }
  trails(w){
    const m=w.match,c=this.c,p=m.me,now=w.now;
    if(!p.loops && (!m.manual || m.time<7 && p.x>15 && p.x<29 && p.z>34 && p.z<46)) {
      c.save();c.globalAlpha=m.manual?.52:.87;c.beginPath();
      for(let i=0;i<FIRST.length;i++)c.lineTo(w.sx(FIRST[i][0]),w.sy(FIRST[i][1]));
      c.setLineDash([5,10]);c.lineDashOffset=-now*24;stroke(c,6,'#1284dc');stroke(c,3.3,'white');c.setLineDash([]);
      for(const [x,z,a] of [[18.35,39,-1.57],[22.3,36.4,0],[25.6,40.4,1.57],[23.83,42.6,3.14]])arrow(c,w.sx(x),w.sy(z),a,10,'#fff166','#1570c2');
      c.restore();
    }
    for(const q of m.players)if(q.path.length>=2&&q.alive) {
      const path=q.path,col=q.danger && Math.sin(now*15)>0?'#ff3c62':q.color;
      c.beginPath();
      for(let j=0;j<path.length;j+=2)c.lineTo(w.sx(path[j]),w.sy(path[j+1]));
      c.lineTo(w.sx(q.x),w.sy(q.z));
      const thick=Math.max(8,w.unit*.54);
      stroke(c,thick+3,'#13538791');stroke(c,thick,col);stroke(c,thick*.51,accent[q.id]);
      c.setLineDash([2,15]);c.lineDashOffset=-now*30;stroke(c,thick*.33,'#ffffff');c.setLineDash([]);
    }
    // 轨迹永远可见，但不能从角色脸上穿过；清除脸部正下方的画布内容。
    c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#fff';
    for(const q of m.players)if(q.alive){
      const actor=w.cast[q.id-1],pos=actor.root.position;
      c.beginPath();c.ellipse(w.sx(q.x),w.sy(q.z,pos.y),actor.root.scale.x*.91*w.unit,actor.root.scale.y*.84*w.unit,0,0,TAU);c.fill();
    }
    c.restore();
    if(!p.alive)return;
    const x=w.sx(p.x),z=w.sy(p.z),r=w.cast[0].growth*w.unit;
    const a=Math.atan2(Math.sin(p.dir)*w.sin,Math.cos(p.dir)),d=1.46*r+3;
    arrow(c,x+Math.cos(a)*d,z+Math.sin(a)*d-r*.54,a,Math.max(9,w.unit*.44),'white','#075bb0');
    if(p.trail.length>0 && p.home>=0 && m.manual) {
      const u=w.sx(cx(p.home)),v=w.sy(cz(p.home));
      if(Math.hypot(x-u,z-v)>r*3.4) {
        const angle=Math.atan2(v-z,u-x),s=Math.min(1,Math.min((w.w*.46)/Math.abs(x-u),(w.h*.31)/Math.abs(z-v)));
        const px=clip(x+(u-x)*s,34,w.w-34),py=clip(z+(v-z)*s,125,w.h-55);
        arrow(c,px,py,angle,11,'#31aeff','white');tag(c,'回家',px,py-20,13,'white');
      }
    }
    for(const q of m.players) if(q.id>1 && q.alive){
      const u=w.sx(q.x),v=w.sy(q.z,w.cast[q.id-1].growth*2.85);
      if(u<0||u>w.w||v<0||v>w.h) continue;
      tag(c,q.name,clip(u,28,w.w-28),v-7,12,'#fff');
    }
  }
  draw(w,cover){
    const c=this.c,now=w.now;c.clearRect(0,0,w.w,w.h);
    if(cover){
      const s=w.w/390;
      for(let j=0;j<13;j++){
        const h=(j*41%100)*.004+.28;
        star(c,w.w*(.06+(j*79%100)*.0089),w.h*h,(6+Math.sin(now*3+j*1.72)*3)*s,j%3===0?'#fff26d':'#ffffec');
      }
      return;
    }
    this.trails(w);this.radar(w);
    for(const e of this.rings){
      const f=(now-e.t)/.58;if(f<0||f>=1)continue;
      const r=(1-(1-f)**3)*e.r*w.unit;
      c.globalAlpha=1-f;c.beginPath();c.ellipse(w.sx(e.x),w.sy(e.z),r,r*w.sin,0,0,TAU);stroke(c,5-4*f,e.col);
    }
    for(const b of this.bits){
      const f=(now-b.t)/b.life;if(!(f>=0&&f<1))continue;
      const y=b.y+Math.sin(f*Math.PI)*b.h;
      c.globalAlpha=1-f*f;star(c,w.sx(b.x+b.dx*f),w.sy(b.z+b.dz*f,y),b.size*(1-f*.44),b.col);
    }
    // 三条随角色平移的跳字通道，新一排与上一排始终有纵向间隔。
    const me=w.match.me,step=clip(w.w/7.5,39,60),mid=clip(w.sx(me.x),step+26,w.w-step-26);
    for(const b of this.points){
      const f=(now-b.t)/.61;if(f<0||f>=1)continue;
      c.globalAlpha=Math.min(1,3.8*(1-f));const v=w.cast[0].growth;
      const x=mid+((b.slot%3)-1)*step;
      tag(c,b.value,x,w.sy(me.z)-v*w.unit*1.91-76*f,clip(w.w*.043,13,20)+Math.sin(f*Math.PI)*2,b.col);
    }
    c.globalAlpha=1;
    if(now-this.hit<.46){c.fillStyle=`rgba(255,70,88,${.21*(1-(now-this.hit)/.46)})`;c.fillRect(0,0,w.w,w.h);}
  }
}
