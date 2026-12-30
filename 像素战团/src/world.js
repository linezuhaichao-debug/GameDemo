import * as T from 'three';
import {landscape,seeded,biome,onBridge} from './ground.js';
import {buildProps,train,headquarters} from './structures.js';

const tau=Math.PI*2;
const colorCache=new Map();
const tone=c=>{ if(!colorCache.has(c))colorCache.set(c,new T.Color(c)); return colorCache.get(c); };
const cube=new T.BoxGeometry();
const pos=cube.attributes.position, norm=cube.attributes.normal;

// Bake ambient occlusion, warm tops and cool sides into a mesh per map strip.
// The sun points from (-6,11,4). No per-frame shadow pass or material per cube.
class Batch {
  constructor(){this.vertices=[];this.colors=[];this.indices=[];}
  add(x,y,z,w,h,d,hex,angle=0){
    const sin=Math.sin(angle),cos=Math.cos(angle),col=tone(hex),offset=this.vertices.length/3;
    for(let i=0;i<24;i++){
      const u=pos.getX(i)*w,v=pos.getZ(i)*d,up=pos.getY(i)+.5;
      this.vertices.push(x+u*cos+v*sin,y+h*up,z+v*cos-u*sin);
      const side=norm.getX(i),front=norm.getZ(i),top=norm.getY(i);
      const sun=(-.6*(side*cos+front*sin)+.38*(front*cos-side*sin));
      const l=top===1?1.11:top===-1?.26:(.46+sun*.39)*(.77+.23*up);
      this.colors.push(col.r*l*(top===1?1.06:.92),col.g*l,col.b*l*(top===1?.92:1.19));
    }
    for(const i of cube.index.array)this.indices.push(offset+i);
  }
  mesh(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.setIndex(this.indices);g.computeBoundingSphere();
    return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}));
  }
}

function grove(box,tree,r,season){
  const {x,z,h,t}=tree;
  const pitch=h*.167;
  const b=(i,j,k,w,a,d,col)=>box(x+i*pitch,j*pitch,z+k*pitch,w*pitch,a*pitch,d*pitch,col);
  const pine=season==='snow'||season==='fir'||t==='fir', sakura=t==='pink'||season==='pink'&&t==='oak';
  const colors=season==='snow'?['#254359','#36617c','#59869a','#97c0d1','#cce4ee','#f2ffff']:
    season==='dry'?['#592f2d','#86412c','#af5427','#d07830','#ec9a39','#ffcc5c']:
    sakura&&!pine?['#963958','#cb547b','#ee7595','#ff98b1','#ffb7c2','#ffded0']:
    pine?['#0c3937','#14573c','#186644','#368546','#549d4b','#8bb758']:
    ['#103831','#17543d','#217441','#409648','#69ac4b','#a0c961'];
  b(0,0,0,1.64,6.3,1.65,'#694433');b(.6,1,0,.63,4,1.45,'#482e2d');
  if(pine){
    for(let j=0;j<4;j++){
      const y=3+j*2.6,s=8-j*1.45;
      b(0,y,0,s,1.9,s*.64,colors[j+1]);b(0,y+.04,0,s*.62,2,s,colors[j+1]);
      b(-.24,y+1,0,s*.71,1.84,s*.72,colors[j+2]);
      for(let k=-1;k<=1;k+=2)b(k*.29*s,y-.54,k*.23*s,.31*s,1.42,.31*s,colors[j]);
    }
    b(0,13,0,1.58,1.9,1.56,colors[5]);
  }else{
    b(0,3.7,0,6.95,4.6,7.12,colors[0]);
    for(let j=0;j<3;j++){
      const s=[5,4.65,3.48][j],y=4+j*2.56;
      b(-.16,y,0,1.35*s,3,s*1.3,colors[j+1]);
      for(let k=0;k<7;k++){
        const a=k*tau/7+.2*j;
        const i=Math.round(Math.sin(a)*s*.7),q=Math.round(Math.cos(a)*s*.7);
        const height=1.92+r()*1.4;
        const lit=Math.min(5,j+1+(i<0?1:0)+(r()<.3?1:0));
        b(i,y-.48,q,s*.69,height,s*.73,colors[lit]);
        if(k%2===0||sakura)b(i-.6,y+height-.86,q+.57,1.64,1.19,1.96,colors[Math.min(5,lit+1)]);
      }
    }
    b(-.39,11.21,0,4.32,1.44,3.99,colors[4]);b(-1.9,12.03,.69,2.2,1.25,2.21,colors[5]);
    for(let i=0;i<6;i++)b(r()*5-2,11.5+r(),r()*5-2.5,1.22,.81,1.2,colors[i%2+4]);
  }
}

function crossing(box){
  for(let i=-42;i<=42;i++){
    const x=i*.46;
    box(x,.001,6.7,.198,.032,1.79,Math.abs(x)<2.81?'#86776b':i%3?'#7c5744':'#604840');
    for(const s of [-1,1])box(x,.033,6.7+s*.55,.14,.043,.28,'#2d3744');
  }
  for(const s of [-1,1]){
    box(0,.035,6.7+s*.55,40,.043,.13,'#47484b');box(0,.079,6.7+s*.55,40,.022,.069,'#dbd8c1');
    const x=2.95*s,z=6.7-1.22*s;
    box(x,0,z,.46,.21,.5,'#3d4651');box(x,.2,z,.108,1.83,.105,'#f0e9cf');
    for(let j=0;j<4;j++)box(x,.35+j*.42,z,.12,.19,.119,'#db4136');
    box(x,1.46,z,.79,.32,.19,'#222e3e');
    for(const side of [-1,1]){
      box(x+side*.2,1.53,z+.1,.17,.17,.085,'#fe5227');
      for(let i=-2;i<=2;i++)box(x+i*.13,2.08+side*i*.105,z,.136,.155,.16,Math.abs(i)>1?'#e94f33':'#ffefcf');
    }
    box(x,.85,z,.45,.25,.4,'#f89e2f');
    for(let j=0;j<8;j++)box(x+s*.21,.91+j*.35,z,.102,.35,.105,j%2?'#fff2d8':'#ed4736');
  }
  train(box);
}

function bridges(box,r,level){
  if(level.brokenBridge){
    for(const s of [-1,1]){
      // The road ends in two broken spans and striped barriers, not an invisible wall.
      for(let i=-4;i<=4;i++){
        const d=.6+r()*.95;
        box(5+i*.43,.015,s*(4-d/2),.43,.08,d,'#73777c');
        box(5+i*.43,.26,s*3.82,.43,.35,.2,i%2?'#ffb336':'#252a38');
      }
      for(const x of [3.25,6.75])box(x,0,s*3.82,.21,.85,.22,'#bb4735');
    }
  }
  for(const x of level.brokenBridge?[-5]:[-5,5]){
    for(const side of [-1,1]){
      const p=x+side*1.995;
      box(p,.01,0,.27,.23,7.99,'#bac2bc'); box(p,.43,0,.16,.12,7.89,'#658394');
      for(let k=-4;k<=4;k++)box(p,.18,k*.93,.17,.42,.2,'#687688');
      for(const s of [-1,1]){
        const z=s*3.81;
        box(p,0,z,.36,.88,.54,'#414b5e');box(p,.9,z,.4,.125,.58,'#d8d4ae');
        for(let j=0;j<3;j++)box(p,.09+j*.28,z,.38,.13,.55,'#ffb831');
        box(p,1.02,z,.18,.18,.24,'#ff8c39');
      }
    }
    for(let j=-8;j<9;j++)box(x,.001,j*.48,3.71,.008,.027,'#383f49');
  }
  for(let i=0;i<192;i++){
    const x=r()*41-20.5;
    if(onBridge(level,x,2.23))continue;
    const s=i%2?1:-1,z=s*(3.66+r()*.48-.095*Math.sin(x*2));
    const rad=.08+r()*.24;
    box(x,0,z,rad*1.4,rad*.72,rad,['#786e5e','#938772','#aba38b','#d4cdad'][i%4]);
    box(x-.06,0,z-s*.38,rad+.15,.013,.066,'#b8ebe1');
  }
}

function street(box,level,r){
  const far=level.depth/2;
  const [,,,bright,shade]=biome(level);
  const grass=level.terrain?[shade,shade,bright]:['#4d862f','#387132','#659c39'];
  for(const s of [-1,1])for(let j=0;j<2;j++){
    const x=level.base.x+3.35*s,z=level.base.z+1.66-j*3.44;
    box(x,0,z,.26,1.3,.26,'#41485a');box(x,1.3,z,.32,.27,.33,'#ff422f');
    for(let i=0;i<4;i++)box(x,.35+i*.19,z,.27,.087,.27,'#ffbe54');
  }
  const lamps=level.lamps??(level.id===0?[[-3.18,15.6],[3.34,12],[-3.17,1.1],[3.18,-4.76],[-3, -9.56],[3.46,16.6]]:
    level.id===1?[[-3.11,17.4],[3.12,11.47],[-2.79,-12.42],[3.3,-14.4]]:[[-3.11,20.62],[3.1,11.3],[-3.3,-15.55],[3.49,-8.66]]);
  for(const [x,z] of lamps){
    const s=Math.sign(x);
    box(x,0,z,.18,.3,.19,'#313d4a');box(x,.27,z,.08,2.13,.085,'#586674');
    box(x-s*.36,2.4,z,.82,.08,.095,'#2d4959');box(x-s*.76,2.35,z,.4,.16,.21,'#7b8a92');
    box(x-s*.76,2.28,z,.32,.074,.19,'#fff6ac');
    if(z>0){
      box(x,.91,z,.89,.55,.088,'#f5edd7');box(x,.965,z+.05,.79,.44,.03,'#1474aa');
      box(x,1.14,z+.067,.49,.08,.025,'#e3ffff');
      for(let i=-1;i<=1;i+=2)box(x-s*.12,1.15+i*.093,z+.067,.14,.086,.025,'#edfffa');
    }
  }
  for(let i=0;i<800;i++){
    const x=(r()-.5)*(level.width+12),z=(r()-.5)*(level.depth+18);
    if(Math.abs(x)<2.94 || (level.id===0&&Math.abs(z-6.7)<1.4)||(level.mapStyle==='river'&&Math.abs(z)<4.05))continue;
    if(level.roads.some(([a,b,w,d])=>Math.abs(a-x)<w/2+.16&&Math.abs(b-z)<d/2+.15))continue;
    const flower=r()<.16,rock=!flower&&r()<.26;
    for(let j=0;j<(flower?7:4);j++){
      const h=.07+r()*(rock?.19:flower?.38:.32);
      const col=rock?['#757871','#afa797','#a9ac97']:flower?['#ea9832','#ffd94c','#f9b732']:grass;
      box(x+r()*.48-.24,0,z+r()*.46-.23,h*.94,h,h*.88,col[j%3]);
    }
  }
  // Boundary stakes signal the playable ground while scenery extends off map.
  for(const s of [-1,1])for(let z=-far;z<far;z+=1.87){
    if(level.mapStyle==='river'&&Math.abs(z)<4.1)continue;
    box(s*(level.width/2-.09),0,z,.13,.44,.14,'#4a5254');box(s*(level.width/2-.09),.44,z,.14,.15,.15,'#ffdb76');
  }
}

function streamer(){
  const b=new Batch();
  for(let i=0;i<5;i++)b.add(.105+.177*i,1.39-.038*i,0,.182,.52,.085,i===0?'#ffe8b1':i%2?'#ffc339':'#ffae1f',.14*Math.sin(i));
  return b.mesh();
}

export class VoxelWorld {
  constructor(scene,level){
    const root=this.root=new T.Group();scene.add(root);
    const ground=landscape(level),r=seeded(11451+level.id),clusters=new Map();
    function box(x,y,z,w,h,d,c,angle=0){
      const key=Math.floor((z+4)/9)*100+Math.floor((x+6)/12);
      if(!clusters.has(key))clusters.set(key,new Batch());
      clusters.get(key).add(x,y,z,w,h,d,c,angle);
      if(y+h>.12)ground.project(x,z,w,d,y+h);
    }
    const season=biome(level)[5];
    for(const tree of level.trees)grove(box,tree,r,season);
    street(box,level,r);
    if(level.id===0)crossing(box);
    if(level.mapStyle==='river')bridges(box,r,level);
    buildProps(box,level);
    this.flags=level.capture.map(({x,z})=>{
      box(x,0,z,.51,.24,.5,'#334252');box(x,.22,z,.089,1.94,.089,'#ecead4');box(x,2.13,z,.15,.16,.15,'#ffd469');
      for(let i=0;i<4;i++)box(x+(i%2?1:-1)*1.26,.01,z+(i<2?1:-1)*1.24,.25,.21,.25,'#ffc14d');
      const f=streamer();f.position.set(x,0,z);root.add(f);return f;
    });
    const base=new Batch();
    if(level.mission==='capture'||level.mission==='defend'){
      buildProps(base.add.bind(base),{props:[['warehouse',0,0,4.7,3.55]]});
    }else headquarters(base.add.bind(base));
    this.hq=base.mesh();this.hq.position.set(level.base.x,0,level.base.z);root.add(this.hq);
    ground.project(level.base.x,level.base.z,4.56,3.41,2.3);
    root.add(ground.finish());
    for(const chunk of clusters.values())root.add(chunk.mesh());
    if(level.mapStyle==='river'){
      this.river=level;
      this.eddies=[];this.water=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),168);
      this.water.frustumCulled=false;root.add(this.water);this.mm=new T.Object3D();
      for(let j=0;j<168;j++){
        const z=(r()-.5)*6.88;
        this.eddies.push([r()*36-18,z,r()*.46+.11,r()+.22]);
        this.water.setColorAt(j,tone(Math.abs(z)>2.8?'#b1ede1':j%4?'#4caab9':'#83d6d9'));
      }
    }
  }
  draw(time,game,finishTime){
    this.hq.material.color.setScalar(1+(game.baseFlash||0)*2.8);
    if(game.baseHp<=0){
      const k=Math.min(1,Math.max(0,(finishTime-.17)/.98));
      this.hq.scale.y=1-.93*k*k;this.hq.rotation.z=Math.sin(k*Math.PI)*.13;this.hq.material.color.setScalar(1.4-1.22*k);
    }
    for(let i=0;i<this.flags.length;i++){
      const f=this.flags[i];f.rotation.y=.2+.2*Math.sin(time*4+i);
      if(game.captures[i].captured)f.material.color.setRGB(.08,.68,5);
    }
    if(!this.water)return;
    const m=this.mm;m.rotation.x=-Math.PI/2;
    for(let i=0;i<this.eddies.length;i++){
      const [x0,z,l,v]=this.eddies[i];const x=((x0+18+time*v*.34)%36)-18;
      m.position.set(x,onBridge(this.river,x,2.1)?-.1:.006,z);
      m.scale.set(l*(.6+.4*Math.sin(i+time*2.4)),.048,1);m.updateMatrix();this.water.setMatrixAt(i,m.matrix);
    }
    this.water.instanceMatrix.needsUpdate=true;
  }
  dispose(){
    this.root.removeFromParent();this.root.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();o.material.map?.dispose();o.material.dispose();if(o.isInstancedMesh)o.dispose();});
  }
}
