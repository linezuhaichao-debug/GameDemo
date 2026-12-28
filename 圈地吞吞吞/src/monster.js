import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clip} from './town.js';

// 小怪兽模型以脸朝 +Z 建模。眼睛、下颚、四肢单独合批，方便改变表情和步态。
const normal=[new T.SphereGeometry(1,24,16),new T.SphereGeometry(1,12,9)];
const medium=[new T.SphereGeometry(1,18,12),new T.SphereGeometry(1,9,6)];
const lightMesh=[new T.SphereGeometry(1,12,8),new T.SphereGeometry(1,7,5)];
const white='#fffef6', ink='#132247', gum='#ff739b';
const plastic=new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x394456});
function pieces(parent,[sphere,small]) {
  const parts=[];
  function add(geo,hex,x,y,z,w,h,d,rot=0,tilt=0) {
    const g=geo.index?geo.toNonIndexed():geo.clone();g.deleteAttribute('uv');
    g.scale(w,h,d);g.rotateX(tilt);g.rotateZ(rot);g.translate(x,y,z);
    const a=g.getAttribute('position'),col=new Float32Array(a.count*3),c=new T.Color(hex);
    for(let i=0;i<col.length;i+=3)c.toArray(col,i);
    g.setAttribute('color',new T.BufferAttribute(col,3));parts.push(g);
  }
  function ball(hex,x,y,z,w,h,d,rot=0,hi=false){add(hi?sphere:small,hex,x,y,z,w,h,d,rot);}
  function group(){
    const g=mergeGeometries(parts);const m=new T.Mesh(g,plastic);parent.add(m);
    for(const geo of parts)geo.dispose();parts.length=0;return m;
  }
  return {add,ball,group};
}

export class Monster {
  /** @param {T.Scene} parent 场景 @param {number} id 角色编号 @param {boolean} compact 移动端减面，主角保留更多曲面细节。 */
  constructor(parent,id,compact=false) {
    const root=this.root=new T.Group(), body=this.body=new T.Group();parent.add(root);root.add(body);
    const {add,ball,group}=pieces(body,compact?(id===1?medium:lightMesh):normal);
    const skin=['','#1186ff','#ff792e','#9956f5','#0acc84'][id], light=['','#52dfff','#ffd257','#fa96ff','#b4f561'][id];
    const dark=['','#0962e0','#e34e36','#743ddb','#00ac83'][id];
    const cheekColor=['','#ff89a1','#ffad86','#f08bfa','#8eee92'][id];
    // 亮色下巴、腮红、小短角和头顶的双色芽冠。
    ball(skin,0,0,0,.925,.86,.825,0,true);
    ball(light,0,-.27,.418,.735,.555,.446,0,true);
    for(const s of [-1,1]) {
      const horn=new T.LatheGeometry([[.001,0],[.14,.013],[.164,.057],[.142,.16],[.081,.32],[.041,.355],[.002,.365]].map(([x,y])=>new T.Vector2(x,y)),14);
      add(horn,'#ffb426',s*.53,.516,-.06,1,1.14,1,-s*.37);horn.dispose();
      ball('#ffd950',s*.632,.791,-.06,.112,.115,.105);
      ball(cheekColor,s*.594,-.138,.591,.156,.088,.079,-s*.13);
      ball(white,s*.613,-.121,.658,.036,.021,.015);
      ball(light,s*.759,.225,.427,.061,.065,.049);
      ball(light,s*.826,.076,.338,.038,.04,.035);
    }
    ball(light,-.055,.801,-.146,.155,.245,.133,.48);
    ball(light,.139,.78,-.158,.123,.19,.126,-.75);
    ball('#95efff',-.263,.657,.448,.131,.047,.051,.34);
    group();
    for(const s of [-1,1]) {
      const x=.321*s;
      ball(dark,x,0,.643,.299,.355,.219,0,true);
      ball(white,x,.008,.664,.286,.337,.22,0,true);
      ball(ink,x-s*.029,-.006,.817,.19,.23,.112,0,true);
      ball('#1760aa',x-s*.029,-.097,.885,.133,.106,.035);
      ball('#101e43',x-s*.029,.014,.869,.159,.183,.08);
      ball('#ffffff',x-s*.029-.062,.092,.933,.076,.079,.023);
      ball('#ddffff',x-s*.029+.08,-.05,.937,.034,.034,.018);
    }
    this.eyes=group();this.eyes.position.y=.181;
    ball('#152147',0,0,.842,.411,.258,.075,0,true);
    ball('#682047',0,-.029,.864,.369,.211,.065,0,true);
    ball('#ff607a',0,-.117,.913,.267,.106,.029,0,true);
    ball('#ffb4b1',-.08,-.084,.94,.071,.018,.009);
    for(const s of [-1,1]) {
      const tooth=new T.ConeGeometry(.081,.137,9);
      add(tooth,white,s*.232,.134,.923,1,1,1,Math.PI+s*.13);tooth.dispose();
      ball(white,s*.222,.176,.921,.075,.037,.063);
    }
    this.mouth=group();this.mouth.position.y=-.322;
    this.arms=[];this.feet=[];
    for(const s of [-1,1]) {
      ball(skin,s*.179,0,0,.282,.182,.202,0,true);
      ball(light,s*.326,.025,.091,.125,.09,.119);
      const arm=group();arm.position.set(s*.744,-.234,.1);this.arms.push(arm);
      ball(dark,0,0,0,.253,.171,.288,0,true);
      ball(skin,0,.043,.084,.239,.156,.232);
      const foot=group();foot.position.set(s*.43,-.72,.1);this.feet.push(foot);
    }
    this.id=id;this.reset();
  }
  reset(){this.lastEat=-9;this.levelAt=-9;this.deadAt=-9;this.nextLevel=0;this.growth=1;this.target=1;this.root.visible=true;}
  update(p,now,dt,pitch,cover,reduced){
    const phase=now*(cover?3.1:12.2)+p.id*1.3;
    const hop=reduced?0:Math.abs(Math.sin(phase));
    const dead=p.alive?0:clip((now-this.deadAt)/.52,0,1);
    this.root.visible=dead<1;if(!this.root.visible)return;
    const growT=clip((now-this.levelAt)/.64,0,1);
    const levelPulse=growT<.21 ? -growT*.95: Math.sin((growT-.21)/.79*Math.PI)*.3;
    if(growT>.2)this.growth+=(this.target-this.growth)*(1-Math.exp(-11*dt));
    const bite=clip(1-(now-this.lastEat)/.24,0,1), stride=Math.sin(phase);
    const k=(cover?3.12:this.growth)*(1-dead**3);
    const squash=(hop-.5)*(cover?.049:.094)+levelPulse+bite*.08;
    this.root.scale.set(k*(1-squash*.5),k*(1+squash),k*(1-squash*.5));
    this.body.rotation.order='YXZ';
    this.body.rotation.x=-(pitch-.12)+(cover?.018*stride:.068*Math.sin(p.dir));
    this.body.rotation.y=(cover?-.13+.083*Math.sin(now*1.65):Math.cos(p.dir)*.38);
    this.body.rotation.z=dead*5.6+(cover?.11+.046*stride:stride*.055);
    this.root.position.set(cover?32:p.x,(.938+hop*.14+Math.max(0,levelPulse)*1.39)*k+Math.sin(dead*Math.PI)*1.55,cover?35.6:p.z);
    this.mouth.scale.set(1+bite*.12,cover?.96: .54+bite*.8+.085*hop,1);
    this.eyes.scale.y=1-.946*Math.max(0,1-Math.abs((now+this.id*.31)%3.83-2.4)/.075);
    for(let j=0;j<2;j++){
      const s=j*2-1;
      this.arms[j].rotation.z=s*(cover?.74+stride*.18:.18+stride*s*.53);
      this.feet[j].position.z=.16+s*stride*(cover?.22:.155);this.feet[j].rotation.z=stride*.22;
    }
    this.shadowScale=k;
  }
}
