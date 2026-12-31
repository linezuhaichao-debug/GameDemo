import * as T from 'three';
import {Batch} from './voxel.js';
import {FACTORY,waveWarning} from './factory.js';
import {CardWorld} from './snowWorld.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const sides=[-1,1];
const iron='#35465b', cream='#fff2bb', blue='#1673df', cyan='#7bffff', red='#dc3730', amber='#ffbf31';

// 动态模型只在进关时组装；战斗中只更新可见性、矩阵和颜色。
function model(parent,build,x=0,y=0,z=0){
  const b=new Batch();build(b.add.bind(b));
  const mesh=b.mesh();mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}

export function factoryRoad(box,level){
  // 两端墙体与战斗碰撞使用相同的缺口。沿墙的红色警示灯保留在通路两侧。
  for(const b of level.barriers)for(const s of sides){
    const inner=b.x+s*b.block[2]*.5,outer=s*level.width*.5;
    const w=Math.abs(outer-inner),mid=(inner+outer)/2,z=b.z;
    box(mid,0,z,w,.26,1,iron);box(mid,.26,z,w,.63,.79,'#828886');
    box(mid,.89,z,w,.13,.87,'#c6c1a6');
    for(let i=.24;i<w;i+=1.18){
      const x=inner+s*i;
      box(x,.24,z,.26,.83,.96,'#4d5c69');box(x,1.07,z,.31,.13,.98,'#bfc2b7');
      box(x,.58,z+.49,.22,.23,.04,amber);
    }
    const x=inner+s*.35;
    box(x,0,z,.7,1.32,.98,iron);box(x,1.32,z,.78,.16,1,red);
    box(x,1.48,z,.32,.24,.32,'#ff693b');box(x,1.72,z,.28,.06,.29,'#ffdf75');
    for(let j=0;j<3;j++)box(x,.26+.32*j,z+.5,.61,.14,.04,amber);
  }
  for(const [x,z] of [[-3.07,24.3],[3.1,19.7],[-2.9,12.3],[4.31,8],[-2.1,3.62],[3.4,-4.5],[-3.3,-18.7]]){
    const s=Math.sign(x);
    box(x,0,z,.34,.3,.37,iron);box(x,.3,z,.11,2.06,.12,'#586779');
    box(x-.32*s,2.33,z,.76,.1,.16,iron);box(x-.69*s,2.23,z,.43,.18,.24,'#99a6aa');
    box(x-.69*s,2.17,z,.33,.08,.19,'#fff89f');
    for(let j=0;j<3;j++)box(x,.4+j*.25,z,.13,.13,.15,amber);
  }
  for(const p of level.sites){
    const {x,z}=p;
    box(x,0,z,3.6,.18,3.4,iron);box(x,.18,z,3.44,.07,3.23,'#748792');
    for(let i=-3;i<=3;i++)box(x+i*.41,.25,z,.03,.018,3.17,'#455466');
    for(const s of sides)for(const a of sides){
      box(x+1.58*s,.19,z+1.48*a,.39,.2,.39,iron);
      box(x+1.58*s,.39,z+1.48*a,.23,.075,.23,amber);
    }
  }
}

function barricade(box,index){
  if(index===0){
    for(let j=-6;j<=6;j++){
      const x=j*.473,h=1.1+(j%2===0?.22:0);
      box(x,0,0,.399,h,.38,j%3?'#bc6938':'#d88947');
      box(x,h,0,.32,.12,.3,'#ffc778');box(x,h+.12,0,.17,.14,.17,'#ffdf93');
      box(x,.08,.194,.11,h-.14,.034,'#8a4b32');
    }
    for(const y of [.19,.76]){
      box(0,y,.26,6.33,.22,.14,'#864327');
      for(let i=-3;i<=3;i++)box(i*.94,y+.05,.34,.12,.12,.053,'#ffcc77');
    }
  }else{
    const heavy=index===2;
    box(0,0,0,6.34,heavy?1.45:.75,.65,iron);
    for(let j=-4;j<=4;j++){
      const x=j*.7;
      box(x,.09,0,.64,heavy?1.49:.74,.8,heavy?red:'#be5036');
      box(x,heavy?1.58:.83,0,.66,.1,.81,heavy?'#ff7c54':amber);
      box(x,.14,.407,.54,.26,.055,'#873839');
      if(heavy)box(x,.98,.42,.5,.37,.06,'#f57445');
    }
    for(const s of sides){
      box(s*2.89,0,0,.44,heavy?1.86:1.26,.97,iron);
      box(s*2.89,heavy?1.86:1.26,0,.48,.12,.86,amber);
    }
  }
  // 正面禁止通行标识与斜纹带，和不可拆的灰墙区分开。
  const y=index===2?.72:.52;
  box(0,y-.16,.47,5.67,.39,.08,'#222e40');
  for(let i=-5;i<=5;i++)for(let j=0;j<3;j++)box(i*.51+j*.087,y-.13+j*.115,.53,.252,.125,.052,index?amber:cream);
  box(0,y-.37,.58,.86,.86,.102,red);box(0,y-.05,.64,.65,.19,.06,cream);
}

function banner(box,owned){
  box(0,0,0,.28,.24,.28,iron);box(0,.24,0,.075,2.33,.075,cream);box(0,2.57,0,.15,.16,.15,amber);
  for(let i=0;i<7;i++){
    const h=1.63+.07*Math.sin(i),x=.12+i*.16;
    box(x,h,0,.163,.81,.085,owned?(i%2?blue:'#2794ff'):(i%2?red:'#ff5536'));
    box(x,h+.79,0,.17,.07,.09,owned?cyan:amber);
    if(i>0&&i<6)box(x,h+.45-.092*Math.abs(i-3),.05,.16,.15,.043,cream);
  }
}

function workshop(box){
  box(0,0,0,2.91,1.12,2.6,'#866342');box(0,1.12,0,3.12,.17,2.76,blue);
  box(0,1.29,0,2.92,.13,2.58,'#60b9fc');box(0,1.42,0,2.63,.07,2.29,iron);
  for(const s of sides){
    const x=s*.81;
    box(x,1.49,-.41,.53,1.03,.57,'#aa5c37');box(x,1.87,-.41,.54,.24,.58,cream);
    box(x,2.52,-.41,.66,.14,.66,iron);box(x,2.66,-.41,.45,.02,.45,'#22263a');
    box(s*1.23,.08,1.3,.26,1.04,.23,blue);
    box(s*1.46,.39,.15,.12,.56,1.64,iron);box(s*1.53,.68,.15,.04,.15,1.46,amber);
  }
  box(0,.11,1.32,1.88,.86,.14,iron);
  for(let i=-2;i<=2;i++)box(.32*i,.28,1.4,.21,.47,.06,'#ff952d');
  box(0,1.49,.66,1.62,.17,.62,'#182338');
  for(let i=-2;i<=2;i++)box(.32*i,1.66,.66,.21,.07,.61,'#778b9a');
}

function barracks(box){
  // 营房靠南，面向堡垒的一侧留出真正的出口与集结通道。
  box(0,0,.44,2.91,1.02,1.89,'#a9b9b3');box(0,1.02,.44,3.11,.22,2.03,iron);
  box(0,1.24,.44,3.07,.18,2.03,blue);box(0,1.42,.44,2.77,.18,1.71,'#2597ff');
  for(const s of sides){
    box(s*1.15,0,-.9,.57,1.31,1.35,iron);box(s*1.15,1.31,-.9,.69,.19,1.49,blue);
    box(s*1.15,1.5,-1.29,.48,.13,.34,cyan);
    box(s*.86,.28,1.41,.76,.51,.09,iron);box(s*.86,.57,1.46,.61,.15,.05,cyan);
    for(let j=0;j<4;j++)box(s*(.11+j*.22),1.6,.06+j*.17,.24,.068,.28,cream);
  }
  box(0,.01,-.54,1.72,.98,.09,'#19273e');box(0,.018,-1.15,1.57,.05,1.1,iron);
  for(let j=0;j<3;j++)for(const s of sides)box(s*.17,.076,-1.45+j*.28,.39,.045,.1,cyan,-s*.52);
}

function construction(parent,site){
  const group=new T.Group();group.position.set(site.x,.27,site.z);parent.add(group);
  const workshopSite=site.id==='workshop';
  const flagX=workshopSite?-1.47:.49;
  const enemy=model(group,b=>banner(b,false),flagX,0,1.23);
  const ally=model(group,b=>banner(b,true),flagX,0,1.23);
  const glow=model(group,b=>{
    for(const s of sides){
      b(s*1.8,.029,0,.09,.09,3.53,cyan);b(0,.029,s*1.71,3.71,.09,.09,cyan);
      for(const t of sides){
        b(s*1.51,.21,t*1.68,.75,.11,.14,cyan);b(s*1.75,.21,t*1.44,.14,.11,.58,cyan);
      }
    }
    b(0,.02,0,1.32,.08,.35,cyan);b(0,.02,0,.35,.08,1.32,cyan);
  });
  const structure=model(group,workshopSite?workshop:barracks);
  const part=workshopSite?model(group,b=>{
    b(0,0,0,.6,.46,.48,'#ce7314');b(0,.46,0,.65,.085,.54,amber);
    for(const s of sides)b(s*.17,0,0,.077,.56,.56,'#fff381');
  },0,1.73,.66):model(group,b=>{
    for(let j=0;j<4;j++)b(0,j*.22,0,1.68,.2,.14,j%2?'#4f87bc':'#7798b8');
    b(0,.02,0,1.66,.15,.17,amber);
  },0,.09,-1.48);
  return {group,enemy,ally,glow,structure,part,workshopSite};
}

export class FactoryWorld{
  constructor(root,level,hq){
    this.level=level;this.hq=hq;
    this.cards=new CardWorld(root);
    this.barriers=level.barriers.map(({x,z,index})=>{
      const live=model(root,b=>barricade(b,index),x,0,z);
      const rubble=model(root,b=>{
        for(let j=-9;j<=9;j++)b(j*.31,.03,.52*Math.sin(j*5),.39,.07+.06*(j%2===0),.19,
          j%2?iron:index?'#aa4734':'#c17c40',j*.78);
      },x,0,z);
      return {live,rubble};
    });
    this.sites=level.sites.map(s=>construction(root,s));
    // 保留原总部的红旗、装甲闸门与受击材质，用额外的垛口和裂纹标识堡垒。
    model(hq,b=>{
      for(const s of sides){
        b(s*2,1.58,1,.65,.61,.89,'#ac2830');b(s*2,2.19,1,.76,.15,.96,iron);
        for(const t of sides)b(s*2+t*.23,2.34,1,.28,.32,.91,red);
        b(s*2,1.84,1.47,.41,.18,.05,amber);
      }
    });
    this.door=model(hq,b=>{
      b(0,.16,1.8,1.54,1.05,.07,'#16182a');
      for(const s of sides){
        b(s*.82,.16,1.82,.1,1.07,.1,'#ff522d');
        b(s*1.12,1.6,1.53,.28,.19,.25,'#ffb737');
      }
      for(let i=0;i<3;i++)for(const s of sides)b(s*.23,.045,1.96+i*.39,.55,.045,.14,'#ff7243',s*.46);
    });
    this.cracks=model(hq,b=>{
      for(const s of sides)for(let i=0;i<10;i++){
        const x=s*(1.06+.09*(i%4));
        b(x,2.49,-.86+i*.205,.19,.065,.22,'#38192a');
        if(i>4)b(x+.08,2.495,-.86+i*.205,.076,.07,.15,'#ff7737');
        b(s*(1.3+.11*(i%3)),.19+i*.13,1.73,.18,.155,.071,'#491d2b');
      }
    });
    this.particles=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),64);
    this.particles.frustumCulled=false;this.particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.particles.count=0;root.add(this.particles);this.stamp=new T.Object3D();this.color=new T.Color();
  }
  cube(x,y,z,w,h,d,a,c){
    const o=this.stamp,m=this.particles;o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,a,0);o.updateMatrix();
    m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,this.color.set(c));
  }
  draw(game,time,end,reduced){
    const f=game.factory,m=this.particles;m.count=0;
    this.cards.draw(game,f.cards,reduced);
    for(let i=0;i<this.barriers.length;i++){
      const b=f.barriers[i],v=this.barriers[i],fall=b.hp?0:reduced?1:clamp((game.elapsed-b.brokenAt)*2);
      v.live.visible=fall<1;v.live.scale.y=1-.99*fall;v.live.rotation.x=-fall*.63;
      v.live.material.color.setScalar(1+(reduced?0:1.8*b.hitFlash));v.rubble.visible=fall>.62;
      if(fall>0&&fall<1)for(let j=-5;j<=5;j++){
        this.cube(b.x+j*(.37+.31*fall),.1+(1.2+.47*Math.cos(j))*Math.sin(fall*Math.PI),b.z+Math.sin(j*3.5)*fall,
          .36,.18,.16,4*fall+j,i?red:'#e6994d');
      }
    }
    for(let i=0;i<this.sites.length;i++){
      const v=this.sites[i],s=f.sites[i],building=s.state==='building',running=s.state==='running';
      v.enemy.visible=s.state==='occupied';v.ally.visible=!v.enemy.visible;
      v.glow.visible=!running&&f.cleared===3&&(!i||f.sites[0].state==='running');
      v.glow.material.color.setScalar(reduced?1.6:1.5+.65*Math.sin(time*5));
      v.structure.visible=running||building;
      v.structure.scale.y=running||reduced?1:Math.max(.03,(game.ticks-s.startTick)/FACTORY.buildTicks);
      v.part.visible=running;
      if(!running)continue;
      const period=v.workshopSite?FACTORY.boxPeriod:FACTORY.trainingPeriod;
      const phase=reduced?.5:((game.ticks-s.builtTick)/(30*period))%1;
      if(v.workshopSite){
        v.part.position.x=-.56+phase*1.11;
        if(!reduced)for(let j=0;j<6;j++){
          const k=(time*.7+j/6)%1,size=.14+.18*k;
          this.cube(s.x+(j%2?.81:-.81)+k*.44,3+k*1.45,s.z-.41,size,size,size,j,'#c1ced4');
        }
      }else v.part.position.y=.09+.98*(reduced?1:clamp(Math.abs(phase-.5)*8-2.5));
    }
    const ratio=game.baseHp/game.baseMaxHp,base=this.level.base;
    const wave=FACTORY.waves[f.wave-1],age=game.ticks-f.sites[1].builtTick;
    this.door.visible=!game.gameOver&&(!!waveWarning(game)||!!wave&&age-wave.at*30<44);
    if(this.door.visible)this.door.material.color.setScalar(reduced?1.3:1.5+.5*Math.sin(time*10));
    this.cracks.visible=ratio<.55&&!game.baseDestroyed;
    if(!reduced&&ratio<.78&&!game.baseDestroyed)for(let i=0;i<(ratio<.36?15:7);i++){
      const k=(time*.58+i*.21)%1,size=.17+.38*Math.sin(k*Math.PI);
      this.cube(base.x+(i%2?1.42:-1.14)+.82*k,2.54+2.4*k,base.z+.53*Math.sin(i),size,size,size,i,
        k<.18?amber:k<.48?'#4a3a42':'#686678');
    }
    m.visible=m.count>0;
    if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
  }
}
