import * as T from 'three';
import {SIZE,N,COLORS,rng} from './town.js';

// 烘焙一次的街区贴图。人行道、路肩、树池、草叶和斑马线都不产生独立 draw call。
function streets() {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d'), random=rng(409);
  c.scale(32,32);
  const rect=(x,z,w,h,r,color)=>{
    c.beginPath();
    if (c.roundRect) c.roundRect(x,z,w,h,r);
    else {
      // 旧 WebView 没有 roundRect。短边限制与原生圆角矩形一致。
      const k=Math.min(r,w/2,h/2);
      c.moveTo(x+k,z);c.arcTo(x+w,z,x+w,z+h,k);c.arcTo(x+w,z+h,x,z+h,k);
      c.arcTo(x,z+h,x,z,k);c.arcTo(x,z,x+w,z,k);c.closePath();
    }
    c.fillStyle=color;c.fill();
  };
  rect(0,0,64,64,0,'#a1b3bd');
  for(let i=0;i<4;i++) for(let j=0;j<4;j++) {
    c.save();c.translate(i*16,j*16);
    rect(1.85,1.95,12.3,12.4,1.27,'#8099a6');
    rect(1.85,1.82,12.3,12.31,1.27,'#fff9e9');
    rect(2.03,2,11.94,11.96,1.14,'#dfdac4');
    for(let a=0;a<12;a++) for(let b=0;b<12;b++) {
      if((!a||a===11)&&(!b||b===11))continue;
      rect(2.055+a*.993,2.03+b*.993,.954,.955,.09,random()<.45?'#f9f1d8':'#f6ecd3');
    }
    const central=i>0&&i<3&&j>0&&j<3;
    const park=(i+j*3)%4===2;
    const grass=(x,z,w,h)=>{
      rect(x,z+.09,w,h,.6,'#91c576');rect(x,z,w,h,.6,random()<.5?'#b6e883':'#a8e589');
      for(let a=0;a<w*h*.5;a++) {
        let u=x+.25+random()*(w-.55), v=z+.25+random()*(h-.55);
        rect(u,v,.2,.07,.035,random()<.5?'#9bd778':'#cef298');
        if(random()<.33){rect(u+.2,v-.12,.1,.06,.03,'#8ace73'); rect(u+.04,v-.08,.06,.06,.03,'#fff9c1');}
      }
    };
    if(central){
      c.save();if(i===2){c.translate(16,0);c.scale(-1,1);} if(j===1){c.translate(0,16);c.scale(1,-1);}
      grass(3.02,3.01,5.9,8.9);grass(9.52,3.01,3.48,6.83);grass(3.02,12.3,3.89,1.1);
      rect(9.25,5.55,3.97,.32,.16,'#fbefc8');
      c.restore();
    }else if(park){grass(2.84,2.8,10.32,10.42); rect(3.1,7.23,9.82,1.5,.5,'#f6edc9');}
    else{grass(2.92,3.05,10,4.4);grass(2.96,10.9,4.17,2.08);grass(9.78,8.28,3.3,4.69);}
    for(let s=0;s<4;s++){
      c.save();c.translate(8,8);c.rotate(s*Math.PI/2);
      for(let k=0;k<6;k++) rect(-5.48+k*.52,-9.57,.285,3.13,.05,'#fffef1');
      rect(-2.55,-9.61,.1,1.48,.035,'#fffef0');
      rect(-1.95,-8.06,1.3,.12,.045,'#ffefb9'); rect(0.65,-8.06,1.3,.12,.045,'#ffefb9');
      rect(-3.12,-6.62,6.15,.055,.025,'#e4eaeb');
      for(let k=0;k<7;k++)rect(-3.1+k*.9,-6.07,.034,.32,.011,'#cfccb5');
      c.restore();
    }
    c.restore();
  }
  for(let s=0;s<4;s++){
    c.save();c.translate(32,32);c.rotate(s*Math.PI/2);rect(-32,-32,64,.4,0,'#257e9d');
    for(let k=0;k<64;k++)rect(k-32,-32,.98,.29,.04,k%2?'#ff8172':'#fff5d0');c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.flipY=false;map.anisotropy=2;return map;
}

// 着色器直接在显示色域合成两张小型数据纹理，保持地表颜色，不做全屏后处理。
const fragment=`
  varying vec2 v; uniform sampler2D street, ink, birth; uniform float now;
  void main(){
    vec3 base=texture2D(street,v).rgb;
    vec4 a=texture2D(ink,v);vec2 d=vec2(0.85/256.0,0.0);
    float k=max(max(length(texture2D(ink,v+d).rgb-a.rgb),length(texture2D(ink,v-d).rgb-a.rgb)),
                max(length(texture2D(ink,v+d.yx).rgb-a.rgb),length(texture2D(ink,v-d.yx).rgb-a.rgb)));
    float age=now-texture2D(birth,v).r;
    vec3 col=a.rgb/max(a.a,.005);
    vec3 fill=mix(base,col,.66)+vec3(.015,.032,.05);
    float edge=smoothstep(.19,.65,k);
    fill=mix(fill,col*.9,edge*.95);
    float rim=(1.0-smoothstep(.05,.32,abs(a.a-.64)))*edge;
    vec3 result=mix(base,fill,smoothstep(.16,.51,a.a)*smoothstep(-.065,0.0,age));
    result=mix(result,vec3(1.),rim*.96*smoothstep(-.02,.04,age));
    float flash=(1.-smoothstep(.01,.29,age))*smoothstep(-.07,.01,age);
    result=mix(result,vec3(.94,1.,1.),flash*(.48+edge*.48)*a.a);
    gl_FragColor=vec4(result,1.);
  }`;

export class Ground {
  constructor(scene) {
    this.pixels=new Uint8Array(N*N*4);this.stamps=new Float32Array(N*N);
    this.ink=new T.DataTexture(this.pixels,N,N,T.RGBAFormat);
    this.ink.magFilter=this.ink.minFilter=T.LinearFilter;
    this.birth=new T.DataTexture(this.stamps,N,N,T.RedFormat,T.FloatType);
    this.now={value:0};
    const mat=new T.ShaderMaterial({uniforms:{street:{value:streets()},ink:{value:this.ink},birth:{value:this.birth},now:this.now},
      vertexShader:`varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:fragment});
    const ground=new T.Mesh(new T.PlaneGeometry(SIZE,SIZE),mat);
    ground.rotation.x=-Math.PI/2;ground.position.set(SIZE/2,0,SIZE/2);scene.add(ground);
    this.rgb=COLORS.map(color=>Number.parseInt(color.slice(1),16));
    this.wave=new Int16Array(N*N);this.queue=new Uint32Array(N*N);
    this.sides=[1,-1,N,-N];
    // 城市边界外的水面，明确可玩边界。
    const sea=document.createElement('canvas');sea.width=sea.height=256;
    const c=sea.getContext('2d');c.fillStyle='#70dee8';c.fillRect(0,0,256,256);
    c.lineWidth=4;c.lineCap='round';c.strokeStyle='#a8eff0';
    for(let row=0;row<3;row++) {const x=24+row%2*100,y=38+row*77;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+10,y+10,x+20,y);c.quadraticCurveTo(x+30,y+10,x+40,y);c.stroke();}
    const ocean=new T.CanvasTexture(sea);ocean.wrapS=ocean.wrapT=T.RepeatWrapping;ocean.repeat.set(20,20);ocean.colorSpace=T.SRGBColorSpace;
    const water=new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshBasicMaterial({map:ocean}));water.position.set(32,-.4,32);water.rotation.x=-Math.PI/2;scene.add(water);
    const slab=new T.Mesh(new T.BoxGeometry(SIZE,.42,SIZE),new T.MeshBasicMaterial({color:'#f5db98'}));slab.position.set(32,-.22,32);scene.add(slab);
  }
  sync(match,reset=false) {
    const data=this.pixels, owner=match.grid.owner;
    if(reset)this.stamps.fill(-5);
    for(let i=0;i<owner.length;i++) {
      const c=owner[i]?this.rgb[owner[i]]:0, k=i*4;
      data[k]=c>>16;data[k+1]=c>>8;data[k+2]=c;data[k+3]=c?255:0;
      if(!c) this.stamps[i]=-5;
    }
    this.ink.needsUpdate=this.birth.needsUpdate=true;this.revision=match.revision;
  }
  pulse(cells,now) {
    // 从所有新地块的边缘同时推进一轮广度优先搜索；每个格子只写一次开始时刻。
    const dist=this.wave, q=this.queue;
    dist.fill(-1);for(const i of cells)dist[i]=0;
    let h=0,t=0,max=1;
    for(const i of cells) if(dist[i-1]<0||dist[i+1]<0||dist[i-N]<0||dist[i+N]<0){dist[i]=1;q[t++]=i;}
    while(h<t){const i=q[h++];for(const s of this.sides) if(dist[i+s]===0){dist[i+s]=dist[i]+1;max=dist[i+s];q[t++]=i+s;}}
    const delay=Math.min(.043,.33/max);
    for(const i of cells)this.stamps[i]=now+delay*(dist[i]-1);
    this.birth.needsUpdate=true;
  }
}
