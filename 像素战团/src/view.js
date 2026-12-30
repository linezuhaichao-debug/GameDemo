import * as T from 'three';
import {UNIT_TYPES} from './config.js';
import {canAttackBase,LOSS_SECONDS} from './simulation.js';

const TAU = 2 * Math.PI;
const clamp = T.MathUtils.clamp;
const SCALE = {rifle:.4,scout:.84,guardian:1.03};
const ORANGE='#ffab34',CYAN='#66fffa';

// A single orthographic transform drives WebGL, HUD projection, hit testing and dragging.
export class View {
  constructor(app,renderer,marks,scene){
    this.app=app;this.renderer=renderer;this.marks=marks;this.camera=new T.OrthographicCamera(-1,1,1,-1,.2,120);
    this.shadows=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:0x030e21,transparent:true,opacity:.53,depthWrite:false}),128);
    this.rings=new T.InstancedMesh(new T.RingGeometry(.943,1,36),new T.MeshBasicMaterial({color:0x68ffff,transparent:true,opacity:.82,depthWrite:false}),128);
    scene.add(this.shadows,this.rings);this.shadows.frustumCulled=this.rings.frustumCulled=false;
    this.shadows.renderOrder=-3;this.rings.renderOrder=-2;this.stamp=new T.Object3D();this.stamp.rotation.x=-Math.PI/2;
    this.effects=[];this.edge=null;this.quality=1;this.resize();
  }
  resize(){
    this.w=this.app.clientWidth;this.h=this.app.clientHeight;
    const dpr=Math.min(2,devicePixelRatio||1);
    this.renderer.setSize(Math.round(this.w*this.quality),Math.round(this.h*this.quality),false);
    this.marks.width=Math.round(this.w*dpr);this.marks.height=Math.round(this.h*dpr);
    this.ctx=this.marks.getContext('2d');this.ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  center(game){
    let x=0,z=0,n=0;
    for(const u of game.units)if(u.team==='blue'&&u.hp>0){x+=u.x;z+=u.z;n++;}
    if(n){this.gx=x/n;this.gz=z/n;}
  }
  reset(game,preview){
    this.effects.length=0;this.edge=null;this.impact=0;this.center(game);
    this.free=0;this.x=0;this.z=this.gz;this.orderAt=-10;this.focus(game,preview,0,0,true);
  }
  focus(game,preview,t,dt,snap=false){
    const L=game.level;
    this.center(game);
    const yaw=preview?.36+Math.sin(t*.28)*.035:.255;
    this.a=Math.cos(yaw);this.b=Math.sin(yaw);
    const pitch=preview?.715:.817;
    this.s=Math.sin(pitch);this.c=Math.cos(pitch);
    const river=L.mapStyle==='river';
    const width=preview?(river?13.65:10.75):river?15.55:13.55;
    this.pp=Math.min(this.w/width,this.h/(preview?18.9:22.65));
    const cam=this.camera;
    cam.left=-this.w/(2*this.pp);cam.right=-cam.left;cam.top=this.h/(2*this.pp);cam.bottom=-cam.top;cam.updateProjectionMatrix();
    if(this.free!==Infinity)this.free=Math.max(0,this.free-dt);
    if(!this.free){
      const lead=preview?(river?5.25:1.54):Math.min(6.1,this.h*.164/this.pp/this.s);
      let x=preview?-.41:this.gx-.6, z=preview?L.start.z+1.51-lead:Math.max(L.base.z+1.6,this.gz-lead);
      if(!preview&&river)x*=.84;
      if(game.baseDestroyed){x=L.base.x;z=L.base.z+1.35;}
      const k=snap?1:1-Math.exp(-dt*(game.baseDestroyed?3.4:5.35));
      this.x+=(x-this.x)*k;this.z+=(z-this.z)*k;
    }
    this.impact=Math.max(0,this.impact-1.8*dt);
    this.cx=this.x+this.impact*Math.sin(t*113);this.cz=this.z+this.impact*Math.sin(t*73);
    cam.position.set(this.cx+this.b*this.c*46,this.s*46,this.cz+this.a*this.c*46);
    cam.lookAt(this.cx,0,this.cz);cam.updateMatrixWorld();
  }
  drag(dx,dy,level){
    this.free=Infinity;
    this.x=clamp(this.x-(dx*this.a+dy*this.b/this.s)/this.pp,-level.width/2+1,level.width/2-1);
    this.z=clamp(this.z-(-dx*this.b+dy*this.a/this.s)/this.pp,-level.depth/2+2,level.depth/2-2);
  }
  point(p,y=0){
    const dx=p.x-this.cx,dz=p.z-this.cz;
    return {x:this.w*.5+(this.a*dx-this.b*dz)*this.pp,y:this.h*.5+(this.s*(this.b*dx+this.a*dz)-this.c*y)*this.pp};
  }
  ground(x,y){
    const dx=(x-this.w/2)/this.pp,dz=(y-this.h/2)/this.pp/this.s;
    return {x:this.cx+dx*this.a+dz*this.b,z:this.cz-dx*this.b+dz*this.a};
  }
  pick(game,x,y){
    const base=game.level.base;
    if(this.edge&&Math.abs(x-this.edge.x)<32&&Math.abs(y-this.edge.y)<23){
      const cp=game.captures[this.edge.flag];
      return cp?{x:cp.x,z:cp.z,target:false}:{...base,target:'enemy-base'};
    }
    for(const cp of game.captures){
      const p=this.point(cp);
      if(Math.abs(p.x-x)<33&&Math.abs(p.y-this.pp*1.95-y)<15)return {x:cp.x,z:cp.z,target:false};
    }
    let best=1,u=null;
    for(const foe of game.units){
      if(foe.hp<=0||foe.team!=='red')continue;
      const q=this.point(foe,.54);
      const size=Math.max(21,(SCALE[foe.type]+.16)*this.pp);
      const score=Math.hypot(q.x-x,q.y-y)/size;
      if(score<best){best=score;u=foe;}
    }
    if(u)return {x:u.x,z:u.z,target:u};
    const b=this.point(base,1.5);
    if((!game.level.mission||game.level.mission==='siege')&&Math.abs(b.x-x)<this.pp*2.67&&Math.abs(b.y-y)<this.pp*2.34)return {...base,target:'enemy-base'};
    for(const cp of game.captures){
      const screen=this.point(cp,.82);
      if(Math.abs(screen.x-x)<this.pp*1.48&&Math.abs(screen.y-y)<this.pp*1.96)return {x:cp.x,z:cp.z,target:false};
    }
    return {...this.ground(x,y),target:false};
  }
  units(game,preview){
    const m=this.stamp;this.shadows.count=this.rings.count=0;
    for(const u of game.units){
      if(u.state==='dead')continue;
      const r=SCALE[u.type];
      m.position.set(u.x+.19,.034,u.z-.13);m.scale.set(r*1.18,r*.96,1);m.updateMatrix();
      this.shadows.setMatrixAt(this.shadows.count++,m.matrix);
      if(!preview&&u.team==='blue'){
        m.position.set(u.x,.055,u.z);m.scale.set(r*1.11,r*1.11,1);m.updateMatrix();
        this.rings.setMatrixAt(this.rings.count++,m.matrix);
      }
    }
    this.shadows.instanceMatrix.needsUpdate=true;this.rings.instanceMatrix.needsUpdate=true;
  }
  text(x,y,label,color,size=13){
    const c=this.ctx;c.font=`bold ${size}px 'Microsoft YaHei',sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    c.lineWidth=3.5;c.strokeStyle='#0b1c32';c.strokeText(label,x,y);c.fillStyle=color;c.fillText(label,x,y);
  }
  health(x,y,w,fraction,enemy,large=false){
    const c=this.ctx,a=Math.round(x-w/2),b=Math.round(y),h=large?6:3;
    c.fillStyle='#0a1426';c.fillRect(a-1.4,b-1.4,w+2.8,h+2.8);
    c.fillStyle='#3a4755';c.fillRect(a,b,w,h);
    c.fillStyle=enemy?'#ff554a':'#5bffcf';c.fillRect(a,b,w*fraction,h);
    c.fillStyle=enemy?'#ffab78':'#aefff7';c.fillRect(a,b,w*fraction,1);
    if(large)for(let i=1;i<8;i++){c.fillStyle='#1b182652';c.fillRect(a+w*i/8,b,1,h);}
  }
  frame(p,w,h,color,t){
    const c=this.ctx,sweep=1+Math.sin(t*6)*.039;w*=sweep;h*=sweep;
    c.beginPath();for(const i of [-1,1])for(const j of [-1,1]){
      const x=p.x+i*w,y=p.y+j*h,k=Math.min(12,w*.39);c.moveTo(x-i*k,y);c.lineTo(x,y);c.lineTo(x,y-j*k);
    }
    c.lineWidth=5;c.strokeStyle='#281520aa';c.stroke();c.lineWidth=2.7;c.strokeStyle=color;c.stroke();
  }
  outline(x,y,r,tone,progress=1){
    const c=this.ctx;c.beginPath();c.ellipse(x,y,r,r*this.s,0,-Math.PI*.5,TAU*progress-Math.PI*.5);
    c.strokeStyle='#031322aa';c.lineWidth=4;c.stroke();c.strokeStyle=tone;c.lineWidth=2.15;c.stroke();
  }
  warnFlanks(game,t){
    const d=game.defense;
    if(d?.nextAt==null)return;
    const flag=game.captures[0],p=this.point(flag),c=this.ctx;
    // Group nearby spawns into one inward marker per approach, including both bridges.
    const approaches=[];
    for(const [,x,z] of game.level.waves[d.wave].enemies){
      const angle=Math.atan2(z-flag.z,x-flag.x);
      if(approaches.some(a=>Math.cos(a-angle)>.84))continue;
      approaches.push(angle);
      const r=3.75+.16*Math.sin(t*8);
      const q=this.point({x:flag.x+r*Math.cos(angle),z:flag.z+r*Math.sin(angle)});
      c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(p.y-q.y,p.x-q.x));
      c.beginPath();c.moveTo(9,0);c.lineTo(-6,-9);c.lineTo(-3,0);c.lineTo(-6,9);c.closePath();
      c.lineWidth=3;c.strokeStyle='#441c25';c.stroke();c.fillStyle='#ff744b';c.fill();c.restore();
    }
  }
  drawMarks(game,t,preview){
    const c=this.ctx;c.clearRect(0,0,this.w,this.h);this.edge=null;
    if(preview||game.gameOver)return;
    for(const cp of game.captures){
      const p=this.point(cp),y=p.y-this.pp*1.95;
      if(y>this.h||p.y<-80)continue;
      c.setLineDash([6,5]);this.outline(p.x,p.y,cp.radius*this.pp,cp.captured?CYAN:'#ffdc69');c.setLineDash([]);
      if(cp.progress>0&&!cp.captured)this.outline(p.x,p.y,cp.radius*this.pp,CYAN,cp.progress);
      const lost=game.defense?.lost;
      if(lost)this.outline(p.x,p.y,cp.radius*this.pp,'#ff634d',lost/LOSS_SECONDS);
      const label=lost?`失守倒计时 ${Math.ceil(LOSS_SECONDS-lost)}`:cp.captured?(game.defense?'防守中':'已占领'):
        cp.contested?'争夺中':cp.progress?`占领 ${Math.floor(cp.progress*100)}%`:`${game.level.mission?'占领':'补给'} +${cp.value}`;
      this.text(p.x,y,label,lost?'#ff9484':cp.captured?CYAN:'#ffdc69',12);
    }
    this.warnFlanks(game,t);
    const cmd=game.command,age=t-this.orderAt;
    if(cmd.mode==='move'&&cmd.point){
      const p=this.point(cmd.point),start=this.point({x:this.gx,z:this.gz});
      const route=cmd.route||[];
      let j=1;
      while(j+1<route.length){
        const a=route[j],b=route[j+1];
        if((this.gx-a.x)*(b.x-a.x)+(this.gz-a.z)*(b.z-a.z)<0)break;
        j++;
      }
      c.beginPath();c.moveTo(start.x,start.y);
      for(;j<route.length;j++){const q=this.point(route[j]);c.lineTo(q.x,q.y);}
      c.lineTo(p.x,p.y);c.setLineDash([7,6]);c.lineDashOffset=-t*19;c.strokeStyle='#04273ca6';c.lineWidth=4;c.stroke();c.lineWidth=2;c.strokeStyle=CYAN;c.stroke();c.setLineDash([]);c.lineDashOffset=0;
      this.outline(p.x,p.y,15+Math.sin(t*5)*2,CYAN);
      c.fillStyle=CYAN;c.fillRect(p.x-3,p.y-3,6,6);if(age<.58)this.outline(p.x,p.y,16+age*32,CYAN);
    }
    for(const unit of game.units){
      if(unit.hp<=0)continue;
      const tank=unit.type!=='rifle',enemy=unit.team==='red';
      const q=this.point(unit,UNIT_TYPES[unit.type].height),r=SCALE[unit.type]*this.pp;
      if(q.y<-50||q.y>this.h+50||q.x<-40||q.x>this.w+40)continue;
      if(tank||enemy||unit.hp<unit.maxHp)this.health(q.x,q.y-(tank?r*.76:7)-4,Math.max(tank?24:15,r*1.46),unit.hp/unit.maxHp,enemy);
      if(cmd.target===unit.id)this.frame(this.point(unit,.48),Math.max(20,r*1.33),Math.max(22,r*1.34),ORANGE,t);
      else if(!game.level.mission&&game.kills===0&&cmd.tick===0&&enemy&&tank&&unit===game.units[game.level.players.length]){
        const y=q.y-r-19+Math.sin(t*5)*3;c.fillStyle=ORANGE;c.strokeStyle='#53291a';c.lineWidth=2;c.beginPath();c.moveTo(q.x-8,y);c.lineTo(q.x+8,y);c.lineTo(q.x,y+8);c.closePath();c.stroke();c.fill();
      }
    }
    const b=this.point(game.level.base,1.54),bar=b.y-this.pp*2.85;
    if(!canAttackBase(game)){
      const cp=game.captures.find(p=>!p.captured)??game.captures[0];
      const p=this.point(cp),top=Math.max(115,this.w*.32),bottom=this.h-Math.max(135,this.w*.34);
      const x=clamp(p.x,36,this.w-36),y=clamp(p.y-this.pp*1.95,top,bottom);
      if(x!==p.x||y!==p.y-this.pp*1.95){
        this.edge={x,y,flag:cp.id};
        c.fillStyle='#132b36f2';c.fillRect(x-27,y-12,54,24);c.strokeStyle='#ffdf70';c.lineWidth=1.5;c.strokeRect(x-27,y-12,54,24);
        this.text(x,y+1,cp.captured?'回防':'夺旗','#ffdf70',13);
        c.save();c.translate(x,y);c.rotate(Math.atan2(p.y-this.pp*1.95-y,p.x-x));
        c.fillStyle='#ffdf70';c.beginPath();c.moveTo(35,0);c.lineTo(28,-5);c.lineTo(28,5);c.fill();c.restore();
      }
      if(game.level.mission==='siege')this.text(b.x,bar,'总部 · 先占全旗','#ffd676');
    }else if(b.y<this.pp*3.25 || b.x<12 || b.x>this.w-12 || b.y>this.h-68){
      const x=clamp(b.x,39,this.w-39),y=b.y>this.h-68?this.h-156:Math.max(this.w*.337,110);
      this.edge={x,y};
      c.fillStyle='#3c1820eb';c.fillRect(x-25,y-11,50,23);c.lineWidth=1;c.strokeStyle='#ff9c67';c.strokeRect(x-25,y-11,50,23);
      this.text(x,y+1,'敌总部','#ffcf9a',12);c.fillStyle='#ff7048';c.beginPath();c.moveTo(x-6,y-14);c.lineTo(x,y-20);c.lineTo(x+6,y-14);c.fill();
    } else {
      this.health(b.x,bar,4.2*this.pp,game.baseHp/game.baseMaxHp,true,true);
      this.text(b.x,bar-12,'敌方指挥中心','#ffce87',13);
      if(cmd.target==='enemy-base')this.frame(b,2.83*this.pp,2.46*this.pp,ORANGE,t);
    }
    for(let i=this.effects.length-1;i>=0;i--){
      const fx=this.effects[i],a=t-fx.t;if(a>1.13){this.effects.splice(i,1);continue;}
      const q=this.point(fx.unit);c.globalAlpha=Math.min(1,(1.13-a)*3);
      if(fx.repair)this.text(q.x,q.y-this.pp*(1+a),'✚','#89ffad',18);
      else if(fx.ring)this.outline(q.x,q.y,(.3+a)*this.pp,'#86edff');
      else this.text(q.x,q.y-this.pp*(1.54+a*1.44),`+${fx.reward}`,'#ffdc63',16);
      c.globalAlpha=1;
    }
  }
}
