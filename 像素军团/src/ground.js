import * as THREE from 'three';

export function seeded(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const clamp = n => Math.max(0,Math.min(1,n));
const WATER=8, QUAY=9;

// 单次烘焙：路网、沿岸、草叶、车辙与投影合在同一张最近邻图集上。
// 留白覆盖自由拖动和结束镜头；较长的后两关降低远景纹素密度。
export function landscape(level){
  const snow=level.terrain==='snow';
  const factory=level.terrain==='factory';
  const soil={sand:[194,165,108],spring:[103,159,77],autumn:[159,116,64],pine:[54,108,76],
    marsh:[75,132,111],canyon:[177,97,63],steel:[98,106,125]}[level.terrain];
  const size=snow||factory||level.terrain==='muster'?20:level.id===0?18:14, W=level.width+34, D=level.depth+78, w=W*size, h=D*size;
  const surface=document.createElement('canvas'); surface.width=w;surface.height=h;
  const c=surface.getContext('2d',{alpha:false});
  const rng=seeded(32442+level.id), noise=new Float32Array(65536);
  for(let i=0;i<noise.length;i++)noise[i]=rng()-.5;
  const sample=(x,y)=>noise[(x&255)+((y&255)<<8)];
  const px=c.createImageData(w,h), p=px.data, road=new Uint8Array(w*h);
  const ix=x=>Math.max(0,Math.min(w,Math.round(w*.5+x*size)));
  const iz=z=>Math.max(0,Math.min(h,Math.round(h*.5+z*size)));
  const edgeAt=new Float32Array(h); edgeAt.fill(W);
  if(level.id===2){
    // 港区堆场采用水泥拼板，保留左侧几块草坪作为植被过渡。
    for(let j=0;j<h;j++){
      const z=(j-h/2)/size;
      if(z<=-62||z>=68)continue;
      const left=z>34||z<-32?-7.22:-9.4;
      road.fill(QUAY,j*w+ix(left),j*w+ix(14));
    }
  }
  if(factory){
    // 厂门内铺设水泥地坪。逐行移动路面中心，让矩形寻路段在画面中平顺接弯。
    const [first,bend,last]=level.barriers;
    for(let j=0;j<h;j++){
      const z=(j-h/2)/size;
      if(z<last.z&&z>level.base.z-5)road.fill(QUAY,j*w+ix(-8),j*w+ix(8));
      const k=clamp((Math.abs(z-bend.z)-2)/5);
      const x=bend.x+((z>bend.z?first:last).x-bend.x)*k*k*(3-2*k);
      for(let i=ix(x-2.8);i<ix(x+2.8);i++){
        const u=Math.abs(i-ix(x));
        road[j*w+i]=u>=55?2:u>=51?3:u>=46&&u<=47?4:u===2||u===3?5:
          (u===23||u===24)&&j%40<19?4:u>27&&u<36?6:1;
      }
    }
  }else for(const [x,z,a,b] of level.roads){
    const left=ix(x-a/2), right=ix(x+a/2), top=iz(z-b/2), bottom=iz(z+b/2);
    const vertical=a<b, wide=vertical?right-left:bottom-top;
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      const short=vertical?i-left:j-top, rawEdge=Math.min(short,wide-short-1);
      const v=vertical?j:i, u=Math.floor(Math.abs(short-(wide-1)/2)*20/size), edge=Math.floor(rawEdge*20/size);
      let code=1;
      if(edge===0||edge===4)code=2;
      else if(edge<4)code=3;
      else if(edge===8||edge===9)code=4;
      else if(u===2||u===3)code=5;
      else if(wide>4.9*size && (u===24||u===25) && v%(2*size)<size*.9)code=4;
      else if((u>7&&u<12)||(u>28&&u<35))code=6;
      const k=i+j*w;
      road[k]=road[k]&&road[k]!==QUAY?1:code;
    }
  }
  for(const [x,z,a,b] of level.water){
    const left=ix(x-a/2),right=ix(x+a/2),top=iz(z-b/2),bottom=iz(z+b/2);
    for(let j=top;j<bottom;j++){
      road.fill(WATER,j*w+left,j*w+right);
      if(level.coast)edgeAt[j]=x-a/2;
    }
  }
  const river=!!level.bridgeXs, harbor=level.id===2;
  for(let j=0;j<h;j++){
    const z=(j-h/2)/size, toBank=river?level.riverWidth/2-Math.abs(z):0;
    for(let i=0;i<w;i++){
      const k=j*w+i,o=k*4,x=(i-w/2)/size,code=road[k];
      const n=sample(i,j),fleck=sample(i>>1,j>>1),patch=sample(i>>3,j>>3),tile=sample(i>>5,j>>5);
      let r,g,b;
      if(code===WATER){
        const dist=(river?toBank:x-edgeAt[j])+.13*patch+.07*fleck;
        const near=clamp(1-dist*.38), foam=clamp((.38-dist)*6);
        const wave=sample(i>>3,j>>1)*.65+sample(i>>4,j)*.35;
        const lum=wave*18+n*4+patch*6+tile*5;
        r=25+near*29+foam*104+lum;g=113+near*73+foam*44+lum;b=150+near*43+foam*33+lum;
        if(!harbor&&dist<.12){r=180+lum;g=180+lum;b=128+lum;}
      }else if(code===QUAY){
        const seam=i%28===0||j%28===0;
        const grout=n*15+patch*8+sample(Math.floor(i/28),Math.floor(j/28))*17-(seam?18:0);
        r=149+grout;g=149+grout;b=134+grout;
      }else if(code){
        let lum=22*n+5*fleck+4*patch+6*tile;
        if(code===2)lum-=25;
        if(code===6)lum-=7;
        if(code===3)lum+=48+((i+j)%13===0?-36:0);
        if(code===4&&n>-.46){r=223+lum;g=224+lum;b=205+lum;}
        else if(code===5&&n>-.45){r=242+lum;g=183+lum;b=68+lum;}
        else{r=81+lum;g=87+lum;b=96+lum;}
      }else{
        const bank=sample(i>>6,j>>6)*.85+sample(i>>4,j>>4)*.5+tile*.5;
        const lum=n*26+fleck*15+patch*10+17*bank;
        if(snow){r=190+lum;g=211+lum;b=222+lum;}
        else if(soil){r=soil[0]+lum;g=soil[1]+lum;b=soil[2]+lum*.7;}
        else if(factory){r=119+lum;g=146+lum;b=75+lum*.68;}
        else{r=91+lum;g=143+lum*1.14;b=71+lum*.45;}
      }
      p[o]=r;p[o+1]=g;p[o+2]=b;p[o+3]=255;
    }
  }
  c.putImageData(px,0,0);c.translate(w/2,h/2);
  for(let n=0;n<33000;n++){
    const i=Math.floor(rng()*w),j=Math.floor(rng()*h),code=road[j*w+i],x=i-w/2,z=j-h/2;
    if(code===WATER){
      if(n%4===0){c.fillStyle=n%3?'#a2e1dc4d':'#08527536';c.fillRect(x,z,1+rng()*10,1);}
    }else if(code){
      if(n%5)continue;
      c.fillStyle=n%4?'#1a213544':'#ffeedb38';c.fillRect(x,z,1+rng()*1.6,1+rng()*5);
    }else{
      c.fillStyle='#15293248';c.fillRect(x-1,z,3,2);
      c.fillStyle=n%15===1?'#ffcf60':snow?(n%3?'#f5ffff':'#a1bbce'):n%3?'#a1c75b':'#649339';c.fillRect(x,z-2,1,3);c.fillRect(x+1,z-1,1,2);
      if(n%5===0){c.fillStyle=n%3?'#d5e889':'#fff8c2';c.fillRect(x-1,z-1,1,1);}
    }
  }
  c.scale(size,size);
  const rect=(x,z,a,b,fill)=>{c.fillStyle=fill;c.fillRect(x-a/2,z-b/2,a,b);};
  for(const [,x,z,a,b] of level.props){
    rect(x,z,a+.59,b+.64,'#625c50');rect(x,z,a+.45,b+.52,'#b8ad8c');
    for(let q=0;q<a*b*4;q++)rect(x+(rng()-.5)*(a+.46),z+(rng()-.5)*(b+.5),.15+rng()*.23,.08,rng()>.5?'#ddd4b2':'#a1987c');
  }
  if(factory){
    // 工业区弯道外缘的褪色警示线与混凝土拼缝。
    for(let z=-29;z<22;z+=3.8){
      for(const x of [-7.55,7.55]){
        rect(x,z,.16,1.62,'#d7b75f99');
        rect(x+(x<0?.23:-.23),z,.055,1.62,'#26383b66');
      }
    }
    for(const {x,z} of level.barriers){
      rect(x,z,6.5,.19,'#202b31');
      for(let i=-5;i<=5;i++)rect(x+i*.55,z,.3,.15,i%2?'#e8a53b':'#e4d2a0');
    }
    for(const {x,z} of level.sites??[]){
      rect(x,z,4.65,4.42,'#394348');rect(x,z,4.35,4.12,'#b2a887');
      for(const s of [-1,1])for(let i=-3;i<=3;i++)rect(x+i*.29,z+s*2.03,.13,.17,'#d9c57e');
    }
    if(level.hasBase){const {x,z}=level.base;rect(x,z,8,6.1,'#30383c');rect(x,z,7.76,5.85,'#827d6c');}
  }
  if(!factory)for(const [x,z] of level.crossings??(level.id===0?[[0,15.3],[0,-1.9],[0,-18.6]]:river?[[0,30],[0,-26],[0,-39]]:[[0,37.6],[0,-29.75]])){
    for(const sign of [-1,1])for(let i=-4;i<=4;i++)rect(x+i*.43,z+sign*2.44,.22,.64,'#e9e5cba8');
  }
  if(level.rail){
    for(const sign of [-1,1]){
      const length=sign>0&&harbor?4.6:22.7;
      rect(sign*(2.8+length/2),level.rail,length,2.16,'#686754');
      for(let j=0;j<length*61;j++)rect(sign*(2.8+rng()*length),level.rail-1.14+rng()*2.28,.07+rng()*.18,.07+rng()*.14,j%3===0?'#918772':'#433f38');
      for(let j=0;j<10;j++)rect(-2.23+j*.493,level.rail+1.32*sign,.29,.13,'#eac367');
    }
  }
  if(level.hasBase){
    const {x,z}=level.base;
    rect(x,z,7.5,5.5,'#404955');rect(x,z,7.25,5.26,'#888e89');
    for(let i=-5;i<=5;i++)rect(x+.6*i,z+2.43,.37,.13,'#ffe495');
  }
  for(const {x,z,radius} of level.capture){
    const width=radius*1.32;
    rect(x,z,width,width,'#34414e');rect(x,z,width-.2,width-.2,'#748185');
    for(let i=-3;i<=3;i++)rect(x+i*.47,z,.05,width-.2,'#475864');
    for(const a of [-1,1]) for(const b of [-1,1]){
      rect(x+a*(width/2-.33),z+b*(width/2-.12),.59,.1,'#ffcb5b');
      rect(x+a*(width/2-.12),z+b*(width/2-.33),.1,.59,'#ffcb5b');
    }
  }
  for(const {x,z,h,t} of level.trees){
    for(let j=0;j<18;j++)rect(x+(rng()-.5)*2.65*h,z+(rng()-.5)*2.5*h,rng()*.12+.045,.08,snow?'#effbff':t==='pink'?'#ffb7ca':'#cde1726e');
    rect(x,z,.7*h,.63*h,'#18383266');
  }
  // 各体素投影先合并成不透明遮罩，再一次性混合，以免树叶叠黑。
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const m=mask.getContext('2d');m.translate(w/2,h/2);m.scale(size,size);m.fillStyle='#0b1537';
  const project=(x,z,a,d,y)=>{
    const x0=x-a/2,x1=x+a/2,z0=z-d/2,z1=z+d/2,dx=y*.56,dz=-y*.34;
    m.beginPath();m.moveTo(x0,z0);m.lineTo(x0+dx,z0+dz);m.lineTo(x1+dx,z0+dz);m.lineTo(x1+dx,z1+dz);m.lineTo(x1,z1);m.lineTo(x0,z1);m.fill();
  };
  function finish(){
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=.43;c.drawImage(mask,0,0);c.restore();
    mask.width=mask.height=1;
    const t=new THREE.CanvasTexture(surface);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({map:t}));
    plane.rotation.x=-Math.PI/2;plane.position.y=-.014;return plane;
  }
  return {project,finish};
}
