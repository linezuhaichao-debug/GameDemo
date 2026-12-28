import * as T from 'three';
import {Ground} from './ground.js';
import {Monster} from './monster.js';
import {makeMini,MINI_KINDS} from './minis.js';
import {GOODS,SIZE,clip,sizeAt,d2} from './town.js';

const titleProps = [
  // 街口两侧的建筑、行道树和路面，前景留给主角与高价值收集物。
  ['house',0,26.7,29.8,-.21,1.21],['shop',0,37.45,30.7,.22,1.22],
  ['tree',0,24.86,32.8,.25,1.4],['tree',1,28.14,31.8,.12,1.05],
  ['tree',1,39,33.42,.6,1.28],['tree',0,35.83,32.95,-.18,1.01],
  ['house',1,36.8,25.84,-.22,1.13],['shop',2,29,25.67,.21,1.04],
  ['house',2,32.94,24.57,.24,.91],['tree',1,32.87,27.02,0,.79],
  ['car',2,26.61,36.1,1.03,1.26],['car',0,37.47,38.65,-.9,1.41],
  ['apple',0,27.67,38.26,.22,2,2.37],['can',2,36.58,34.22,-.62,1.82,3.16],
  ['box',1,37.53,36.2,.45,1.49,1.84],['apple',0,35.56,39.15,.12,1.32,.6],
  ['tree',1,24.87,40.98,-.2,1.5],['stall',0,27.18,41.93,-.2,1.25],
  ['bench',0,36.42,41.75,-.3,1.16],['tree',1,38.8,42.2,.15,1.4],
  ['tree',2,26.45,46.35,.15,2.14],['tree',1,37.24,46.15,.27,2.35],
  ['car',1,31.02,47.7,1.6,1.3],['house',2,27,51,0,1.3],['shop',1,37.5,50,0,1.3]
];
function makeShadows(scene,count) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const g=canvas.getContext('2d'),grad=g.createRadialGradient(32,32,2,32,32,32);
  grad.addColorStop(0,'rgba(31,52,86,.36)');grad.addColorStop(.43,'rgba(34,61,83,.26)');grad.addColorStop(.72,'rgba(24,63,81,.13)');grad.addColorStop(1,'rgba(37,75,77,0)');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const geometry=new T.PlaneGeometry(2,2);geometry.rotateX(-Math.PI/2);
  const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);return mesh;
}

export class World {
  constructor(root,match,feedback) {
    this.root=root;this.match=match;this.feedback=feedback;this.now=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer=this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    // 某些移动 GPU 能创建上下文却无法链接着色器，交给页面显示可操作的重试入口。
    renderer.debug.onShaderError=()=>{throw new Error('WebGL 着色器编译失败');};
    this.maxDpr=Number(root.dataset.maxDpr)||2;
    const compact=this.maxDpr<2;
    root.textContent='';root.appendChild(renderer.domElement);
    const scene=this.scene=new T.Scene();scene.background=new T.Color('#6bdeed');
    this.camera=new T.OrthographicCamera(-10,10,20,-20,.1,180);
    const sky=new T.HemisphereLight(0xfffaff,0xd2dcff,1.66);
    const sun=new T.DirectionalLight(0xfff4dc,2.08);sun.position.set(-5,10,6);
    const rim=new T.DirectionalLight(0xb4edff,.86);rim.position.set(5,6,-7);
    scene.add(sky,sun,rim);this.ground=new Ground(scene);
    this.shadow=makeShadows(scene,match.items.length+42);
    this.batches=[];this.batchMap={};
    const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x292f3c,shininess:36});
    // 每一类配色复用一个几何体。每帧把可见实例压到数组前端，不提交屏幕外街区。
    for(const kind of MINI_KINDS) for(let v=0;v<3;v++){
      const name=kind+v;
      const count=match.items.reduce((n,o)=>n+Number(o.kind===kind&&o.variant===v),0);
      const geo=makeMini(kind,v,compact);
      const mesh=new T.InstancedMesh(geo,mat,Math.max(12,count));
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;
      this.batches.push(mesh);this.batchMap[name]=mesh;scene.add(mesh);
    }
    this.items=match.items.map(o=>this.prop(o));
    this.titleProps=titleProps.map(([kind,variant,x,z,angle,scale,lift])=>this.prop({x,z,angle,scale,variant,kind,lift}));
    this.cast=match.players.map(p=>new Monster(scene,p.id,compact));
    this.dummy=new T.Object3D();this.reset();
  }
  prop(o){
    const [,,,rx,rz]=GOODS[o.kind];
    // 用模型真实的水平包围盒裁剪。保留接触阴影的外沿和高楼顶部，空中物品另算。
    const batch=this.batchMap[o.kind+o.variant],bounds=batch.geometry.boundingBox.max;
    const radius=Math.max(Math.hypot(bounds.x,bounds.z),rx*1.6,rz*1.6)*o.scale;
    const prop={item:o,batch,rx,rz,radius,height:bounds.y*o.scale,start:-1,end:-1};
    o.view=prop;return prop;
  }
  /**
   * 同步相机使用的逻辑尺寸和 WebGL 缓冲区，过滤宿主多次上报的相同尺寸。
   * @returns {boolean} 只有实际改动时才需要让特效层重新分配缓冲区。
   */
  resize(){
    const w=this.root.clientWidth,h=this.root.clientHeight;
    if(!w||!h)return false;
    const ratio=Math.min(window.devicePixelRatio||1,this.maxDpr,Math.sqrt(2000000/(w*h)));
    if(w===this.w&&h===this.h&&ratio===this.dpr)return false;
    this.w=w;this.h=h;this.dpr=ratio;
    this.renderer.setDrawingBufferSize(w,h,ratio);
    return true;
  }
  reset(){
    for(const obj of this.items){obj.start=-1;obj.end=-1;}
    for(const a of this.cast)a.reset();
    this.ground.sync(this.match,true);this.x=20.7;this.z=43.4;this.span=17.6;
  }
  capture(p,{change,loot,from}){
    this.ground.pulse(change.cells,this.now);
    this.feedback.wave(p,change.cells,this.now);
    const gap=Math.min(.088,1.72/Math.max(1,loot.length));
    for(let j=0;j<loot.length;j++) {
      const prop=loot[j].view;
      prop.start=this.now+.075+j*gap;prop.end=prop.start+(this.reduced?.22:.51);
    }
    if(p.level>from){const a=this.cast[p.id-1];a.levelAt=this.now+.54+(loot.length-1)*gap;a.nextLevel=p.level;}
  }
  cut(p){this.cast[p.id-1].deadAt=this.now;this.feedback.burst(p.x,p.z,1.4,p.color,this.now,30);}
  view(dt,cover) {
    const p=this.match.me;
    this.pitch=cover?.506:1.003;this.sin=Math.sin(this.pitch);this.cos=Math.cos(this.pitch);
    if(cover){this.x=32;this.z=30.3;this.span=14.3;}
    else {
      const scale=sizeAt(p.level),follow=1-Math.exp(-8.6*dt);
      const target=17.6+(scale-1)*5.45;
      this.span+=(target-this.span)*(1-Math.exp(-2.35*dt));
      const padX=this.span*.29,padZ=Math.min(18,this.span*this.h/this.w*.227);
      const x=clip(p.x+Math.cos(p.dir)*.67,padX,SIZE-padX);
      const z=clip(p.z+Math.sin(p.dir)*.86-.91*scale,padZ,SIZE-padZ);
      this.x+=(x-this.x)*follow;this.z+=(z-this.z)*follow;
    }
    const c=this.camera;c.position.set(this.x,76*this.sin,this.z+76*this.cos);c.rotation.x=-this.pitch;
    this.unit=this.w/this.span;this.depth=this.h/this.unit;
    c.right=this.span*.5;c.left=-c.right;c.top=this.depth*.5;c.bottom=-c.top;c.updateProjectionMatrix();
  }
  sx(x){return this.w*.5+(x-this.x)*this.unit;}
  sy(z,y=0){return this.h*.5+((z-this.z)*this.sin-y*this.cos)*this.unit;}
  shade(x,z,w,d,angle){
    const a=this.dummy;a.position.set(x+w*.14,.019,z-d*.11);a.scale.set(w,1,d);a.rotation.set(0,angle,0);a.updateMatrix();
    this.shadow.setMatrixAt(this.shadow.count++,a.matrix);
  }
  drawProps(cover){
    for(const b of this.batches)b.count=0;
    this.shadow.count=0;
    const a=this.dummy,now=this.now,lo=this.span*.5,hi=this.depth*.5/this.sin;
    const objects=cover?this.titleProps:this.items;
    for(const obj of objects) {
      const o=obj.item;let {x,z,angle,scale}=o, height=.026, tilt=0, roll=0;
      let airborne=false;
      if(o.taken){
        if(obj.end<0)continue;
        const p=this.match.players[o.taken-1];
        if(now>=obj.end){
          obj.end=-1;
          if(p.alive){this.cast[p.id-1].lastEat=now;this.feedback.eat(p,o,now);}
          continue;
        }
        if(now>=obj.start){
          const u=(now-obj.start)/(obj.end-obj.start), t=u*u*(3-2*u);
          airborne=true;
          const arch=Math.sin(Math.PI*u);
          x+=(p.x-x)*t+arch*.45;z+=(p.z-z)*t;
          height+=(2.36+.24*o.tier)*arch+t*sizeAt(p.level);
          tilt=-arch*.69; angle+=u*4.1;roll=.35*arch;
          scale*=(1-.96*t)*(1+.43*Math.sin(Math.PI*Math.min(u*2,1)));
          scale=Math.max(.035,scale);
        }
      }
      const margin=airborne?obj.radius+obj.height:obj.radius;
      if(Math.abs(x-this.x)>lo+margin||z<this.z-hi-margin||
          z>this.z+hi+margin+(obj.height+height+(o.lift||0))*this.cos/this.sin)continue;
      if(o.lift){height+=o.lift+.175*Math.sin(now*2.83+x);roll=.34*Math.cos(now*1.4+z);tilt=.25;angle+=.28*Math.sin(now*2+x);}
      // 靠近大型物体时把模型压低，始终能看清角色和回家点；不改变逻辑尺寸。
      if(!cover&&!airborne){
        let factor=1;
        for(const p of this.match.players)if(p.alive){
          const dist=d2(x,z,p.x,p.z+.43), r=obj.rx*.86+this.cast[p.id-1].growth*.9;
          if(dist<r*r)factor=Math.min(factor,.23+.77*dist/(r*r));
        }
        scale*=factor;
      }
      a.position.set(x,height,z);a.rotation.set(tilt,angle,roll,'YXZ');a.scale.setScalar(scale);a.updateMatrix();
      obj.batch.setMatrixAt(obj.batch.count++,a.matrix);
      if(!airborne&&!o.lift)this.shade(x,z,obj.rx*scale*1.4,obj.rz*scale*1.4,angle);
    }
    for(const b of this.batches){b.visible=b.count>0;if(b.visible)b.instanceMatrix.needsUpdate=true;}
  }
  render(dt,cover=false) {
    this.now+=dt;this.view(dt,cover);
    const match=this.match;
    if(match.revision!==this.ground.revision)this.ground.sync(match);
    this.ground.now.value=this.now;
    this.drawProps(cover);
    for(let i=0;i<4;i++) {
      const a=this.cast[i],p=match.players[i];
      if(cover&&i){a.root.visible=false;continue;}
      if(a.nextLevel && a.levelAt>=0 && this.now>=a.levelAt){
        a.target=sizeAt(a.nextLevel);a.nextLevel=0;
        this.feedback.grow(p,this.now);
      }
      a.update(p,this.now,dt,this.pitch,cover,this.reduced);
      const pos=a.root.position,k=a.shadowScale;
      if(a.root.visible)this.shade(pos.x,pos.z,k*1.25,k,0);
    }
    this.shadow.instanceMatrix.needsUpdate=true;
    this.renderer.render(this.scene,this.camera);
    this.feedback.draw(this,cover);
  }
}
