import * as T from 'three';
import {unlockedHQ} from './frontMaps.js';
import {COMBAT_TYPES as UNIT_TYPES,GATES} from './muster.js';
import {CARD, GATE, UNIT_RING, cardHeight} from './snowline.js';

const TAU = 2 * Math.PI;
const clamp = T.MathUtils.clamp;
const SCALE = {heli:.84,rocket:.89,rifle:.4,scout:.84,guardian:1.03};
const ORANGE='#ffab34',CYAN='#66fffa';

// A single orthographic transform drives WebGL, HUD projection, hit testing and dragging.
export class View {
  constructor(app,renderer,marks,scene){
    this.app=app;this.renderer=renderer;this.marks=marks;this.camera=new T.OrthographicCamera(-1,1,1,-1,.2,120);
    this.shadows=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:0x030e21,transparent:true,opacity:.53,depthWrite:false}),256);
    this.rings=new T.InstancedMesh(new T.RingGeometry(.943,1,36),new T.MeshBasicMaterial({color:0x68ffff,transparent:true,opacity:.82,depthWrite:false}),256);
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
  focus(game,preview,t,dt,snap=false,ending=0){
    const L=game.level;
    this.center(game);
    const zoom=game.outcome==='victory'?Math.min(1,ending/1.82):0;
    const pull=zoom*zoom*(3-2*zoom);
    const yaw=.224;
    this.a=Math.cos(yaw);this.b=Math.sin(yaw);
    const pitch=.877+.18*pull;
    this.s=Math.sin(pitch);this.c=Math.cos(pitch);
    const width=L.front?(L.bridgeXs?16.8:L.mapStyle==='outpost'?16.15:14.2):L.id===1?16.8:L.id===2?16.15:13.2;
    this.pp=Math.min(this.w/width,this.h/22.9)/(1+pull*.85);
    const cam=this.camera;
    cam.left=-this.w/(2*this.pp);cam.right=-cam.left;cam.top=this.h/(2*this.pp);cam.bottom=-cam.top;cam.updateProjectionMatrix();
    if(this.free!==Infinity)this.free=Math.max(0,this.free-dt);
    if(!this.free){
      const lead=Math.min(6.4,this.h*.155/this.pp/this.s);
      let x=this.gx-.56, z=Math.max(L.base.z+1.6,this.gz-lead);
      // 在厂区保留后方两座建筑与堡垒门前的交战面，回撤或拖动仍跟随玩家。
      if(game.factory?.sites[1].state==='running'&&this.gz<-10){
        z=Math.max(z,-17.3);x*=.32;
      }
      if(game.muster){
        x=this.gx*.16+.61;
        z=Math.max(L.base.z+4.3,this.gz-lead*.79);
      }
      if(L.waves&&game.captures[0].captured){x*=.64;z=this.gz-1.7;}
      if((L.id===1||L.bridgeXs)&&Math.abs(z)<18)x*=.65;
      if(game.outcome==='victory'){
        const anchor=L.front&&!L.hasBase?{x:this.gx,z:this.gz}:L.landmark??L.base;
        x=L.front?anchor.x:(anchor.x+L.base.x)*.5;z=anchor.z+1.8;
      }
      const k=snap?1:1-Math.exp(-dt*(ending>0?3.4:this.recentering?10:5.35));
      this.x+=(x-this.x)*k;this.z+=(z-this.z)*k;
      if(Math.hypot(x-this.x,z-this.z)<.09)this.recentering=false;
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
    if(game.front&&!game.front.gate){
      const p=this.ground(x,y);
      const gate=game.level.gates.find(q=>Math.abs(p.x-q.x)<=q.width*.5&&Math.abs(p.z-q.z)<.9);
      if(gate)return {...gate,target:gate.id};
    }
    if(game.muster){
      const p=this.ground(x,y);
      if(Math.abs(p.x)<5.6&&p.z-game.level.base.z>=-5.05&&p.z-game.level.base.z<1.37)
        return {...game.level.base,target:'enemy-base'};
      for(const gate of GATES[game.muster.history.length]??[]){
        if(Math.abs(p.x-gate.x)<2.18&&p.z-gate.z>=-2.35&&p.z-gate.z<1.9)
          return {...gate,target:gate.id};
      }
    }
    const loot=game.snow??game.factory;
    if(loot){
      let hit=null,score=Infinity;
      const r=CARD.radius*this.pp*(game.factory?1.6:1);
      for(const card of loot.cards){
        const q=this.point(card,cardHeight(card,game.elapsed,this.reduced)),floor=this.point(card);
        const dx=Math.abs(q.x-x),dy=Math.max(0,q.y-y,y-floor.y);
        if(dx>Math.max(r,game.factory?30:19)||dy>Math.max(r*.8,game.factory?this.pp*.7+14:15))continue;
        const rank=dx*dx+dy*dy+(dx>r||dy>r*.8?1e5:0);
        if(rank<score){hit=card;score=rank;}
      }
      if(hit)return {card:hit.id};
    }
    if(game.snow){
      const gate=game.snow.gate,q=this.point(gate,.92);
      if(gate.hp>0&&Math.abs(x-q.x)<this.pp*3.82&&Math.abs(y-q.y)<this.pp*1.65)return {...gate,target:GATE};
    }
    const base=game.level.base;
    const b=this.point(base,1.5);
    const hitBase=!game.muster&&game.level.hasBase&&Math.abs(b.x-x)<this.pp*2.67&&Math.abs(b.y-y)<this.pp*2.34;
    if(hitBase&&!game.factory)return {...base,target:'enemy-base'};
    for(const cp of game.captures){
      const q=this.point(cp,.9);
      if(Math.hypot(x-q.x,y-q.y)<18)return {x:cp.x,z:cp.z,target:false,cp};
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
    if(hitBase)return {...base,target:'enemy-base'};
    if(game.factory){
      // 先允许点杀贴近木栅或地基的守军，再按模型的地面投影判定目标。
      const p=this.ground(x,y);
      for(const wall of game.factory.barriers){
        const dz=p.z-wall.z;
        if(wall.hp>0&&Math.abs(p.x-wall.x)<3.45&&dz>-2.1&&dz<.85)
          return {x:wall.x,z:wall.z,target:wall.id};
      }
      for(const site of game.factory.sites){
        if(Math.abs(p.x-site.x)>1.9||Math.abs(p.z-site.z)>1.8)continue;
        if(site.state==='liberated')return {build:site.id};
        return {x:site.x,z:site.z,target:site.id};
      }
    }
    for(const cp of game.captures){
      const screen=this.point(cp,.82);
      if(Math.abs(screen.x-x)<this.pp*1.5&&Math.abs(screen.y-y)<this.pp*2.5)return {x:cp.x,z:cp.z,target:false,cp};
    }
    return {...this.ground(x,y),target:false};
  }
  units(game,preview,units=game.units){
    const m=this.stamp;this.shadows.count=this.rings.count=0;
    for(const u of units){
      if(u.state==='dead')continue;
      const scale=u.commander?1.3:1,r=SCALE[u.type]*scale;
      m.position.set(u.x+.19,.034,u.z-.13);m.scale.set(r*1.18,r*.96,1);m.updateMatrix();
      this.shadows.setMatrixAt(this.shadows.count++,m.matrix);
      if(!preview&&u.team==='blue'){
        const radius=(UNIT_RING[u.type]??.95)*scale;
        m.position.set(u.x,.055,u.z);m.scale.set(radius,radius,1);m.updateMatrix();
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
  drawMarks(game,t,preview,units=game.units){
    const c=this.ctx;c.clearRect(0,0,this.w,this.h);this.edge=null;
    if(preview||game.gameOver)return;
    for(const cp of game.captures){
      const p=this.point(cp),y=p.y-this.pp*1.95;
      if(y>this.h||p.y<-80)continue;
      c.setLineDash([6,5]);this.outline(p.x,p.y,cp.radius*this.pp,cp.captured?CYAN:'#ffdc69');c.setLineDash([]);
      if(cp.progress>0&&!cp.captured)this.outline(p.x,p.y,cp.radius*this.pp,CYAN,cp.progress);
      if(y>this.w*.3+18&&p.x>-8&&p.x<this.w+8)this.text(clamp(p.x,45,this.w-45),y,cp.captured?'已收复':cp.contested?'争夺中':cp.progress?`占领 ${Math.floor(cp.progress*100)}%`:cp.kind==='supply'?'补给 +40':cp.name,cp.captured?CYAN:'#ffdc69',13);
    }
    const cmd=game.command,age=t-this.orderAt;
    const loot=game.snow??game.factory;
    if(loot?.pickup&&loot.runner?.hp>0){
      const a=this.point(loot.runner),b=this.point(loot.pickup);
      c.save();c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.setLineDash([4,4]);
      c.lineWidth=2;c.strokeStyle='#fff184';c.stroke();c.restore();
    }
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
    for(const unit of units){
      if(unit.hp<=0)continue;
      const tank=unit.type!=='rifle',enemy=unit.team==='red';
      const scale=unit.commander?1.3:1;
      const q=this.point(unit,UNIT_TYPES[unit.type].height*scale),r=SCALE[unit.type]*scale*this.pp;
      if(q.y<-50||q.y>this.h+50||q.x<-40||q.x>this.w+40)continue;
      const barY=q.y-(tank?r*.76:7)-4;
      if(tank||enemy||unit.hp<unit.maxHp){
        const covered=loot?.cards.some(p=>{
          const a=this.point(p,cardHeight(p,game.elapsed,this.reduced));
          return Math.abs(q.x-a.x)<this.pp*.81&&Math.abs(barY-a.y)<this.pp*.4;
        });
        if(!covered)this.health(q.x,barY,Math.max(tank?24:15,r*1.46),unit.hp/unit.maxHp,enemy);
      }
      if(cmd.target===unit.id){this.frame(this.point(unit,.48),Math.max(20,r*1.33),Math.max(22,r*1.34),ORANGE,t);
        this.text(q.x,q.y-r-18,game.snow?(tank?'坦克':'步兵'):UNIT_TYPES[unit.type].name,'#ffcb71',12);
      }else if(game.level.id===0&&game.kills===0&&cmd.tick===0&&enemy&&tank){
        const y=q.y-r-19+Math.sin(t*5)*3;c.fillStyle=ORANGE;c.strokeStyle='#53291a';c.lineWidth=2;c.beginPath();c.moveTo(q.x-8,y);c.lineTo(q.x+8,y);c.lineTo(q.x,y+8);c.closePath();c.stroke();c.fill();
      }
    }
    const b=this.point(game.level.base,1.54),bar=b.y-this.pp*2.85;
    if(game.snow?.gate.hp>0){
      const gate=game.snow.gate,q=this.point(gate,.88);
      const yy=q.y-this.pp*1.85;
      if(yy>this.w*.35){
        this.health(q.x,yy,4.9*this.pp,gate.hp/gate.maxHp,true,true);
        this.text(q.x,yy-13,'红军关口  '+Math.ceil(gate.hp/gate.maxHp*100)+'%','#ffdd92',13);
        if(cmd.target===GATE||cmd.target==='enemy-base')this.frame(q,3.2*this.pp,1.34*this.pp,ORANGE,t);
      }
    }
    if(game.level.hasBase&&!game.muster&&!game.factory&&b.y>0&&b.y<this.h+90&&(!game.snow||bar>this.w*.35)){
      this.health(b.x,bar,4.2*this.pp,game.baseHp/game.baseMaxHp,true,true);
      this.text(b.x,bar-12,game.front?(unlockedHQ(game)?'红方总部  '+Math.ceil(game.baseHp/game.baseMaxHp*100)+'%':'总部 · 护盾生效'):game.snow?'红色大营  '+Math.ceil(game.baseHp/game.baseMaxHp*100)+'%':game.captures.every(cp=>cp.captured)?'港口核心':'核心 · 据点保护中','#ffce87',13);
      if(cmd.target==='enemy-base'&&!game.snow?.gate.hp)this.frame(b,2.83*this.pp,2.46*this.pp,ORANGE,t);
    }
    for(let i=this.effects.length-1;i>=0;i--){
      const fx=this.effects[i],a=t-fx.t;if(a>1.13){this.effects.splice(i,1);continue;}
      const q=this.point(fx.unit);c.globalAlpha=Math.min(1,(1.13-a)*3);
      if(fx.blast){
        const k=clamp((a-.08)/.36,0,1);
        if(k>0&&k<1){
          c.globalAlpha=1-k*k;
          this.outline(q.x,q.y,fx.unit.radius*this.pp*(1-(1-k)**3),'#ffba47');
        }
        if(fx.unit.hits>0&&a>.1&&a<.86){
          c.globalAlpha=Math.min(1,(.86-a)*4);
          this.text(clamp(q.x,48,this.w-48),q.y-this.pp*(1.6+a),`爆破 ×${fx.unit.hits+1}`,'#ffe58c',14);
        }
      }else if(fx.card)this.text(clamp(q.x,44,this.w-44),q.y-this.pp*(1.4+a*1.55),fx.card,'#ffea7e',17);
      else if(fx.ring)this.outline(q.x,q.y,(.3+a)*this.pp,'#86edff');
      else this.text(q.x,q.y-this.pp*(1.54+a*1.44),`+${fx.reward}`,'#ffdc63',16);
      c.globalAlpha=1;
    }
  }
}
