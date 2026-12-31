import * as T from 'three';
import {FrontWorld,bridgeEnd} from './frontWorld.js';
import { Batch, grove } from './voxel.js';
import { landscape, seeded } from './ground.js';
import { buildProps, train, headquarters } from './structures.js';
import { blueWarehouse, harborDocks, portCrane, portFoam, warehousePowerMesh } from './battleDecor.js';
import { SnowWorld, snowRoad } from './snowWorld.js';
import { MusterWorld,musterRoad } from './musterWorld.js';
import { FactoryWorld, factoryRoad } from './factoryWorld.js';

const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => n*n*(3-2*n);
const sides = [-1,1];
const overlaps = (x,z,[a,b,w,d]) => Math.abs(x-a)<w*.5+.28 && Math.abs(z-b)<d*.5+.28;

// 道口保留净空，货运列车停在左侧。火车原蓝图所在 z 是 6.7。
function crossing(box, level) {
  const z=level.rail, right=level.id===2?7.22:24, left=-24;
  for(let x=left;x<right;x+=.46){
    box(x,.001,z,.198,.032,1.79,Math.abs(x)<2.81?'#86776b':Math.round(x/.46)%3?'#7c5744':'#604840');
    for(const s of sides)box(x,.033,z+s*.55,.14,.043,.28,'#2d3744');
  }
  for(const s of sides){
    box((left+right)/2,.035,z+s*.55,right-left,.043,.13,'#47484b');
    box((left+right)/2,.079,z+s*.55,right-left,.022,.069,'#dbd8c1');
    const x=2.95*s, rz=z-1.22*s;
    box(x,0,rz,.46,.21,.5,'#3d4651'); box(x,.2,rz,.108,1.83,.105,'#f0e9cf');
    for(let j=0;j<4;j++)box(x,.35+j*.42,rz,.12,.19,.119,'#db4136');
    box(x,1.46,rz,.79,.32,.19,'#222e3e');
    for(const facing of sides){
      box(x+facing*.2,1.53,rz+.1,.17,.17,.085,'#fe5227');
      for(let i=-2;i<=2;i++)box(x+i*.13,2.08+facing*i*.105,rz,.136,.155,.16,Math.abs(i)>1?'#e94f33':'#ffefcf');
    }
    box(x,.85,rz,.45,.25,.4,'#f89e2f');
    for(let i=0;i<8;i++)box(x+s*.22,.92+i*.35,rz,.105,.35,.11,i%2?'#fff2d8':'#ed4736');
  }
  train((x,y,localZ,w,h,d,color,angle)=>box(x,y,z+localZ-6.7,w,h,d,color,angle));
}

function bridges(box, level, rand) {
  const length=level.riverWidth+.6, width=level.bridgeWidth;
  for(const x of level.bridgeXs){
    for(const side of sides){
      const p=x+side*(width/2-.04);
      box(p,.01,0,.25,.23,length,'#bac2bc'); box(p,.43,0,.16,.12,length,'#658394');
      for(let k=-5;k<=5;k++)box(p,.18,k*.94,.17,.42,.2,'#687688');
      for(const end of sides){
        const z=end*(length/2-.2);
        box(p,0,z,.36,.88,.54,'#414b5e'); box(p,.9,z,.4,.125,.58,'#d8d4ae');
        for(let j=0;j<3;j++)box(p,.09+j*.28,z,.38,.13,.55,'#ffb831');
        box(p,1.02,z,.18,.18,.24,'#ff8c39');
      }
      // 青绿和橙红两种桥栏，低矮的阶梯拱梁不会挡住桥上的队伍。
      const paint=x<0?'#249E96':'#D76241';
      for(let i=-7;i<=7;i++){
        const arch=.65+.82*(1-i*i/49);
        box(p,.54,i*.62,.112,arch-.54,.096,'#485968');
        box(p,arch,i*.62,.21,.16,.63,paint);
        box(p,arch+.16,i*.62,.14,.034,.6,x<0?'#8EDCCE':'#FFAE75');
      }
    }
    for(let j=-10;j<=10;j++)box(x,.001,j*.48,width-.45,.008,.028,'#383f49');
  }
  for(let i=0;i<210;i++){
    const x=rand()*47-23.5;
    if(level.bridgeXs.some(b=>Math.abs(x-b)<width*.5+.22))continue;
    const s=i%2?1:-1,z=s*(level.riverWidth*.5+rand()*.45-.1),rad=.08+rand()*.23;
    box(x,0,z,rad*1.4,rad*.72,rad,['#786e5e','#938772','#aba38b','#d4cdad'][i%4]);
    box(x-.06,0,z-s*.38,rad+.15,.013,.066,'#b8ebe1');
  }
}

function streetFurniture(box, level, rand) {
  const signs=level.lamps??(level.id===0
    ? [[3.3,35.25],[-3.15,19.8],[3.2,8.9],[-3.1,.83],[3.3,-13],[-3.1,-26],[3.2,-38]]
    : level.id===1
      ? [[-3.18,46.8],[3.2,36],[-3.2,21],[3,-17.4],[-3,-35],[8.72,-47.15]]
      : [[-3.4,58],[3.26,36],[-10.4,12],[10.12,-1],[-3.6,-24],[3.41,-39],[-3.6,-53]]);
  for(const [x,z] of signs){
    const s=Math.sign(x);
    box(x,0,z,.18,.3,.19,'#313d4a'); box(x,.27,z,.08,2.13,.085,'#586674');
    box(x-s*.36,2.4,z,.82,.08,.095,'#2d4959'); box(x-s*.76,2.35,z,.4,.16,.21,'#7b8a92');
    box(x-s*.76,2.28,z,.32,.074,.19,'#fff6ac');
    if(z>0){
      box(x,.91,z,.89,.55,.088,'#f5edd7'); box(x,.965,z+.05,.79,.44,.03,'#1474aa');
      box(x,1.14,z+.067,.49,.08,.025,'#e3ffff');
      for(const i of sides)box(x-s*.12,1.15+i*.093,z+.067,.14,.086,.025,'#edfffa');
    }
  }
  const grass=['#4d862f','#387132','#659c39'],stones=['#757871','#afa797','#a9ac97'],flowers=['#ea9832','#ffd94c','#f9b732'];
  for(let i=0;i<1050;i++){
    const x=(rand()-.5)*(level.width+12),z=(rand()-.5)*(level.depth+18);
    if(level.rail&&Math.abs(z-level.rail)<1.28 || level.id===2&&x>-9.5)continue;
    if(level.roads.some(r=>overlaps(x,z,r))||level.water.some(r=>overlaps(x,z,r)))continue;
    if(level.capture.some(p=>Math.hypot(p.x-x,p.z-z)<3.6))continue;
    const flower=rand()<.17,rock=!flower&&rand()<.27,colors=rock?stones:flower?flowers:grass;
    for(let j=0;j<(flower?6:3);j++){
      const h=.07+rand()*(rock?.19:flower?.38:.32);
      box(x+rand()*.48-.24,0,z+rand()*.46-.23,h*.94,h,h*.88,colors[j%3]);
    }
  }
  for(const side of sides)for(let z=-level.depth/2;z<level.depth/2;z+=1.87){
    const x=side*(level.width/2-.09);
    if(level.water.some(r=>overlaps(x,z,r)))continue;
    box(x,0,z,.13,.44,.14,'#4a5254'); box(x,.44,z,.14,.15,.15,'#ffdb76');
  }
}

// 软光旗、四角灯和任务徽记共用一份动态网格；旗座与路面齐平，避免吞掉单位脚底。
function captureProp(box, cp){
  const {x,z}=cp;
  box(x,0,z,.52,.15,.52,'#1C3348'); box(x,.15,z,.38,.17,.38,'#708794');
  box(x,.32,z,.092,2.01,.092,'#f6edd8'); box(x,2.3,z,.156,.17,.156,'#ffd469');
  const batch=new Batch();
  for(let i=0;i<6;i++)batch.add(.13+.18*i,1.58-.032*i,0,.186,.63,.09,i===0?'#fff1b5':i%2?'#ffca3a':'#ffb125',.14*Math.sin(i));
  for(const s of sides)for(const a of sides){
    box(x+s*1.47,.009,z+a*1.47,.28,.16,.28,'#233a51');
    batch.add(s*1.47,.17,a*1.47,.23,.094,.23,'#ffda65');
  }
  if(cp.kind==='supply'){
    batch.add(.595,1.62,.068,.14,.45,.04,'#FFFFFF');batch.add(.595,1.77,.07,.455,.146,.043,'#FFFFFF');
  }else{
    for(let i=-2;i<=2;i++)batch.add(.6+i*.11,1.85-Math.abs(i)*.068,.07,.112,.12,.042,'#fcf8d8');
  }
  const mesh=batch.mesh();mesh.position.set(x,0,z);return mesh;
}

// 调整顶点色而不改变场景其它材质；按工坊、桥镇、港区分别围住目标所在街区。
function ownership(level){
  const b=new Batch();
  const [left,right,top,bottom]=level.id===0?[-9.65,4.6,-41.25,-30.15]:level.id===1?[-1.7,11.6,-59,-44.1]:[-7.85,6.15,-60.45,-46.28];
  const a=(left+right)/2,z=(top+bottom)/2;
  const line=(x,z,w,d)=>{
    b.add(x,.008,z,w+.23,.018,d+.23,'#1774CE');
    b.add(x,.026,z,w,.022,d,'#63E9FF');
  };
  line(a,top,right-left,.15);line(a,bottom,right-left,.15);
  line(left,z,.15,bottom-top);line(right,z,.15,bottom-top);
  for(const x of [left,right])for(const p of [top,bottom])b.add(x,.052,p,.49,.14,.49,'#DAFFFF');
  const mesh=b.mesh();mesh.material.transparent=true;mesh.material.depthWrite=false;mesh.visible=false;
  return mesh;
}

// 水色烘焙在地面，动态波光只有一组实例，避免用平面遮掉水岸和投影。
function shimmer(level,rand){
  const n=!level.water.length?0:level.id===0?55:level.id===1?150:265;
  const water=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),n);
  const color=new T.Color(), points=new Float32Array(n*4),stamp=new T.Object3D();
  stamp.rotation.x=-Math.PI/2;
  for(let i=0;i<n;i++){
    const [x,z,w,d]=level.water[i%level.water.length];
    const left=Math.max(x-w/2,-20),right=Math.min(x+w/2,23);
    points[4*i]=left+.45+rand()*(right-left-.9); points[4*i+1]=z+(rand()-.5)*(d-.3);
    points[4*i+2]=.17+rand()*.45;points[4*i+3]=.9+rand()*.7;
    water.setColorAt(i,color.set(i%5?'#60c2c9':'#d0fbef'));
  }
  water.frustumCulled=false;water.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return {water,points,stamp};
}

export class VoxelWorld {
  constructor(scene,level){
    const root=this.root=new T.Group();root.name=`battlefield-${level.nodeId}`;scene.add(root);
    const ground=landscape(level),rand=seeded(11451+level.id),clusters=new Map();
    const box=(x,y,z,w,h,d,c,angle=0)=>{
      const key=Math.floor((z+6)/12)*100+Math.floor((x+6)/12);
      let chunk=clusters.get(key);
      if(!chunk){chunk=new Batch();clusters.set(key,chunk);}
      chunk.add(x,y,z,w,h,d,c,angle);
      if(y+h>.12)ground.project(x,z,w,d,y+h);
    };
    for(const tree of level.trees)grove(box,tree,rand);
    if(level.terrain==='muster')musterRoad(box,level,rand);
    else if(level.gate)snowRoad(box,level,rand);
    else if(level.terrain==='factory')factoryRoad(box,level);
    else streetFurniture(box,level,rand);
    if(level.front)this.front=new FrontWorld(root,level);
    if(level.brokenBridge)bridgeEnd(box);
    if(level.rail)crossing(box,level);
    if(level.bridgeXs)bridges(box,level,rand);
    if(level.cranes){
      harborDocks(box,level.water);
      portFoam(box,level.water);
      for(const [x,z] of level.cranes)portCrane(box,x,z);
    }
    const ordinary=[];
    for(const prop of level.props){
      const [kind,x,z]=prop;
      if(level.id===0&&kind==='warehouse')blueWarehouse(box,x,z,x===level.landmark.x&&z===level.landmark.z);
      else ordinary.push(prop);
    }
    buildProps(box,{props:ordinary});
    this.flags=level.capture.map(cp=>captureProp(box,cp));
    if(this.flags.length)root.add(...this.flags);
    if(level.hasBase&&level.terrain!=='muster'){
      const core=new Batch();headquarters(core.add.bind(core));
      this.hq=core.mesh();this.hq.position.set(level.base.x,0,level.base.z);root.add(this.hq);
      ground.project(level.base.x,level.base.z,4.7,3.55,3.3);
    }
    if(level.landmark){
      this.warehouseGlow=warehousePowerMesh(level.landmark.x,level.landmark.z);
      this.warehouseGlow.visible=false;root.add(this.warehouseGlow);
    }
    if(level.terrain==='muster')this.muster=new MusterWorld(root,level);
    else if(level.gate)this.snow=new SnowWorld(root,level);
    else if(level.terrain==='factory')this.factory=new FactoryWorld(root,level,this.hq);
    else{
      this.boundary=ownership(level);root.add(this.boundary);
      this.ripples=shimmer(level,rand);root.add(this.ripples.water);
    }
    root.add(ground.finish());
    for(const chunk of clusters.values()){root.add(chunk.mesh());chunk.dispose();}
  }

  draw(time,game,finishTime=-1,reduced=false){
    const elapsed=game.outcome==='victory'&&finishTime>=0?finishTime:-1;
    if(this.front)this.front.draw(game,time,reduced);
    if(this.hq){
      this.hq.material.color.setScalar(1+(game.baseFlash||0)*2.8);
      if(game.baseDestroyed){
        const k=(this.snow||this.factory)&&reduced?1:clamp((elapsed-.17)/.98);
        this.hq.scale.y=1-.93*k*k;this.hq.rotation.z=Math.sin(k*Math.PI)*.13;
        this.hq.material.color.setScalar(1.4-1.22*k);
      }
    }
    if(this.muster){this.muster.draw(game,time,elapsed,reduced);return;}
    if(this.snow){this.snow.draw(game,time,elapsed,reduced);return;}
    if(this.factory){this.factory.draw(game,time,elapsed,reduced);return;}
    for(let i=0;i<this.flags.length;i++){
      const f=this.flags[i];f.rotation.y=.037*Math.sin(time*4+i);
      if(game.captures[i]?.captured)f.material.color.setRGB(.05,.72,9);
    }
    if(this.warehouseGlow){
      this.warehouseGlow.visible=elapsed>=0;
      if(elapsed>=0){
        const light=smooth(clamp(elapsed/.52));
        this.warehouseGlow.material.color.setScalar(.38+1.72*light);
      }
    }
    this.boundary.visible=!game.front&&elapsed>=0;
    if(elapsed>=0)this.boundary.material.opacity=.28+.72*smooth(clamp(elapsed/.85));
    const {water,points,stamp}=this.ripples;
    for(let i=0;i<water.count;i++){
      const k=i*4,phase=time*points[k+3]+i;
      stamp.position.set(points[k]+Math.sin(phase)*.13,.005,points[k+1]);
      stamp.scale.set(points[k+2]*(.63+.37*Math.sin(phase*1.8)),.055,1);
      stamp.updateMatrix();water.setMatrixAt(i,stamp.matrix);
    }
    water.instanceMatrix.needsUpdate=true;
  }

  dispose(){
    this.root.removeFromParent();
    this.root.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
      if(o.isInstancedMesh)o.dispose();
    });
  }
}
