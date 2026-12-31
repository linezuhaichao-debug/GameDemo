import * as T from 'three';
import {Batch} from './voxel.js';
import {CARD,SNOW,cardHeight,cardAngle} from './snowline.js';
import infantry from './art/rifle-x4.png';
import armor from './art/tank-x2.png';

// 雪堤、里程柱和关口两侧哨塔与普通地图共用静态批次和烘焙投影。
export function snowRoad(box,level,rng){
  for(let i=0;i<590;i++){
    const x=(i%2?1:-1)*(2.85+rng()*8.4),z=rng()*61-43;
    if(Math.abs(x)<5.7&&z<3&&z>-6.5)continue;
    const size=.06+rng()*.35;
    box(x,0,z,size*1.28,size*.64,size,['#f2faf9','#b9d4dc','#8baab8','#fff5e4','#edc060'][i%5]);
  }
  for(const side of [-1,1]){
    for(let z=-36;z<=13;z+=3.5){
      if(z>-7&&z<4.3||Math.abs(z-level.gate.z)<1.3)continue;
      box(side*2.96,0,z,.16,.54,.17,'#455363');
      box(side*2.96,.45,z,.18,.2,.18,'#ffb341');
      box(side*2.96,.65,z,.2,.055,.2,'#edffff');
    }
    for(const z of [-18.5,-29]){
      const x=side*(z===-18.5?3.47:3.68);
      box(x,0,z,1.48,.42,1.8,'#35435b');
      box(x,.42,z,1.25,1.63,1.52,'#b43337');
      box(x,1.1,z+.72,1.26,.21,.18,'#ffcc8a');
      box(x,1.54,z,1.41,.56,1.6,'#26394b');
      box(x,1.74,z+.81,1.09,.19,.075,'#ff9a47');
      box(x,2.1,z,1.62,.22,1.8,'#e64230');
      box(x,2.32,z,1.5,.095,1.57,'#e9fcff');
      box(x,2.42,z,.45,.27,.45,'#ff4122');
      for(const s of [-1,1])box(x+s*.5,.46,z+.78,.12,1.1,.12,'#f05636');
    }
  }
  for(const [x,z] of [[-3.26,-8.52],[3.27,4.8],[3.18,-11.75],[-3.22,-22]]){
    const sign=Math.sign(x);
    box(x,0,z,.32,.34,.33,'#384657');box(x,.27,z,.095,2,.095,'#526272');
    box(x-sign*.36,2.29,z,.84,.1,.15,'#4c708b');
    box(x-sign*.77,2.22,z,.44,.16,.27,'#7a98a6');
    box(x-sign*.77,2.18,z,.38,.065,.22,'#fff8aa');
  }
}

function barrier(){
  const b=new Batch();
  b.add(0,0,0,5.87,1.52,1.06,'#253047');
  for(let i=-3;i<=3;i++){
    const x=i*.815;
    b.add(x,.13,.04,.746,1.35,1.16,'#cf3635');
    b.add(x,.2,.66,.724,.47,.12,'#7e252e');
    b.add(x,.84,.65,.724,.45,.098,'#f34f36');
    b.add(x,1.48,0,.76,.19,1.15,'#ed5036');
    b.add(x,1.68,-.15,.71,.05,.65,'#ecf8fa');
    for(let j=0;j<3;j++)b.add(x-.16+j*.12,.83+j*.14,.71,.24,.16,.05,'#ffdf9e');
    for(const a of [-1,1])b.add(x+a*.25,.32,.76,.098,.11,.08,'#f9bd57');
  }
  return b.mesh();
}

function blueFlag(){
  const b=new Batch();
  b.add(0,0,0,.88,.35,.89,'#1a4774');
  b.add(0,.35,0,.12,3.2,.12,'#fff4c5');
  b.add(0,3.55,0,.21,.19,.21,'#ffb33a');
  for(let i=0;i<8;i++){
    b.add(.19+i*.235,2.03-i*.036,0,.24,1.36,.12,i%2?'#136cfd':'#1683ee');
    b.add(.19+i*.235,3.29-i*.036,0,.24,.1,.13,'#94faff');
  }
  for(const s of [-1,1])for(let i=0;i<3;i++)b.add(.98+s*i*.225,2.69-i*.143,.075,.24,.24,.05,'#fffbc6');
  return b.mesh();
}

// 破门后保留两侧的断墙和金属碎片，路面中间让给进攻的部队。
function ruins(){
  const b=new Batch();
  for(const s of [-1,1]){
    b.add(s*2.68,0,0,.56,.78,1.04,'#6a3332');
    b.add(s*2.52,.05,.15,.48,.32,1.48,'#455260',s*.24);
    for(let i=0;i<13;i++){
      const x=s*(.39+((i*11)%13)*.19),z=Math.sin(i*7+s)*.78;
      b.add(x,.004,z,.25,.063+i%3*.042,.14,i%2?'#455260':'#a9593c',i*1.28);
    }
  }
  return b.mesh();
}
function capturedTowers(){
  const b=new Batch();
  for(const x of [-3.47,3.47]){
    b.add(x,2.08,0,1.66,.27,1.83,'#147dfa');
    b.add(x,2.41,0,.5,.35,.5,'#43ffff');
    b.add(x,1.72,.82,1.14,.25,.09,'#97fafa');
    b.add(x,.42,.753,1.25,1.06,.081,'#196bc3');
    for(const s of [-1,1])for(let i=0;i<3;i++)b.add(x+s*i*.16,1.11-i*.12,.804,.165,.19,.065,'#deffff');
  }
  return b.mesh();
}

// 黄圈贴地，牌身有独立的金属边和双面印刷，所有实例参与场景深度测试。
function batch(root,geo,params,order=0,cap=SNOW.redLimit){
  const material=new T.MeshBasicMaterial(params);
  const mesh=new T.InstancedMesh(geo,material,cap);
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
  return mesh;
}
function face(root,src){
  const map=new T.TextureLoader().load(src);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;
  const geo=new T.PlaneGeometry(CARD.width*.965,CARD.height*.945);
  geo.translate(0,0,CARD.depth*.5+.003);
  return batch(root,geo,{map},0,SNOW.redLimit*2);
}
function cardCase(){
  const b=new Batch(),{width:w,height:h,depth:d}=CARD;
  b.add(0,-h*.475,0,w*.966,h*.95,d,'#793714');
  b.add(0,-h*.5,0,w,h,d*.68,'#ffbf23');
  // 两条明亮的镶边和窄边上四个铆钉，在卡片侧转时仍能辨认厚度。
  for(const side of [-1,1]){
    b.add(0,-h*.5,side*d*.38,w*.975,h,d*.13,'#fff18e');
    for(let j=0;j<4;j++)b.add(side*w*.5,(j-1.72)*h*.24,0,.014,h*.11,d*.57,'#fff2ad');
  }
  const shell=b.mesh();shell.material.dispose();
  return shell.geometry;
}
function stamp(mesh,obj){
  obj.updateMatrix();mesh.setMatrixAt(mesh.count++,obj.matrix);
}

export class SnowWorld{
  constructor(root,level){
    this.gate=barrier();this.gate.position.z=level.gate.z;
    this.ruins=ruins();this.ruins.position.z=level.gate.z;
    this.gateLights=capturedTowers();this.gateLights.position.z=level.gate.z;
    this.campLights=capturedTowers();this.campLights.position.z=level.base.z;this.campLights.scale.x=3.68/3.47;
    this.flag=blueFlag();this.flag.position.set(level.base.x-.6,.18,level.base.z+.28);this.flag.visible=false;
    root.add(this.gate,this.ruins,this.gateLights,this.campLights,this.flag);
    this.cards=new CardWorld(root);
  }
  draw(g,time,end,reduced){
    const {gate,cards}=g.snow;
    this.gate.material.color.setScalar(1+gate.hitFlash*2.4);
    const fall=gate.hp?0:reduced?1:Math.min(1,(g.elapsed-gate.brokenAt)*1.9);
    this.gate.scale.y=1-.96*fall;this.gate.rotation.x=-Math.sin(fall*Math.PI)*.23;
    this.gate.visible=fall<1;
    this.ruins.visible=this.gateLights.visible=fall>.7;
    this.flag.visible=g.baseDestroyed&&(reduced||end>.65);
    this.campLights.visible=this.flag.visible;
    if(this.flag.visible){
      this.flag.scale.set(1.52,1.4*(reduced?1:Math.min(1,(end-.65)*2)),1.52);
      this.flag.rotation.y=reduced?0:.16+.126*Math.sin(time*5);
    }
    this.cards.draw(g,cards,reduced);
  }
}

export class CardWorld{
  constructor(root){
    const r=CARD.radius;
    this.pool=batch(root,new T.CircleGeometry(r,36),{color:0xffc115,opacity:.38,transparent:true,depthWrite:false},1);
    this.rim=batch(root,new T.RingGeometry(r*.68,r,36),{color:0xad6400});
    this.ring=batch(root,new T.RingGeometry(r*.75,r*.97,36),{color:0xffed21});
    this.body=batch(root,cardCase(),{vertexColors:true});
    this.faces={rifle:face(root,infantry),scout:face(root,armor)};
    this.sparkle=batch(root,new T.BoxGeometry(1,1,1),{color:0xfff599},0,SNOW.redLimit*4);
    this.batches=[this.pool,this.rim,this.ring,this.body,...Object.values(this.faces),this.sparkle];
    this.obj=new T.Object3D();
  }
  draw(g,cards,reduced){
    const obj=this.obj;
    for(const mesh of this.batches)mesh.count=0;
    for(const card of cards){
      const {x,z,type}=card,t=g.elapsed-card.born;
      const y=cardHeight(card,g.elapsed,reduced);
      obj.scale.set(1,1,1);
      obj.rotation.set(-Math.PI/2,0,0);
      obj.position.set(x,.062,z);stamp(this.pool,obj);
      obj.position.y=.066;stamp(this.rim,obj);
      obj.position.y=.072;stamp(this.ring,obj);
      // 围绕略微朝向镜头的局部竖轴转动，背面也保持图案正读。
      if(g.factory)obj.scale.setScalar(1.6);
      obj.position.set(x,y,z);
      obj.rotation.set(-.57,.224,0,'YXZ');obj.rotateY(cardAngle(card,g.elapsed,reduced));
      stamp(this.body,obj);stamp(this.faces[type],obj);
      obj.rotateY(Math.PI);stamp(this.faces[type],obj);
      for(const side of [-1,1]){
        const lift=reduced?.42:(t*.71+(side+1)*.25)%1;
        const k=.048*Math.sin(lift*Math.PI);
        obj.rotation.set(0,.224,0);
        obj.position.set(x+side*.325,.12+lift*.4,z+side*.09);
        obj.scale.set(2.2*k,k,k);stamp(this.sparkle,obj);
        obj.scale.set(k,2.2*k,k);stamp(this.sparkle,obj);
      }
    }
    for(const mesh of this.batches){mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;}
  }
}
