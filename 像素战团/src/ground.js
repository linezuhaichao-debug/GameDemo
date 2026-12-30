import * as THREE from 'three';

export function seeded(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const size = 20;
const ramp = n => Math.max(0,Math.min(1,n));
const mod=(n,d)=>n-d*Math.floor(n/d);

// Ground RGB, sunlit grass, shaded grass, and canopy palette.
const biomes={
  spring:[91,149,75,'#bade75','#6aab46','pink'],
  sand:[190,160,103,'#ffe192','#b59459','dry'],
  autumn:[148,104,65,'#f4bd60','#aa6a41','dry'],
  pine:[59,112,90,'#92c79d','#41896b','fir'],
  marsh:[57,133,99,'#a7de86','#428c61','oak'],
  snow:[190,211,222,'#f5ffff','#a1bbce','snow'],
  canyon:[166,95,66,'#ebac6b','#b87542','dry'],
  steel:[97,117,133,'#9fb7c3','#677e91','fir']
};
export const biome=level=>biomes[level.terrain] ?? [level.id===2?89:78,131,64,'#99c553','#649339',null];
export const onBridge=(level,x,halfWidth)=>Math.abs(x+5)<halfWidth||(!level.brokenBridge&&Math.abs(x-5)<halfWidth);

// Bake all ground detail and the directional shadows into a single pixel atlas.
// This layer is generated once per battlefield, not once per frame.
export function landscape(level){
  const [red,green,blue,bright,shade]=biome(level),river=level.mapStyle==='river';
  const W=level.width+26,D=level.depth+42,w=W*size,h=D*size;
  const surface=document.createElement('canvas');surface.width=w;surface.height=h;
  const c=surface.getContext('2d',{alpha:false});
  const rng=seeded(32442+level.id),noise=new Float32Array(256*256);
  for(let i=0;i<noise.length;i++)noise[i]=rng()-.5;
  const sample=(x,y)=>noise[(x&255)+((y&255)<<8)];
  const px=c.createImageData(w,h),p=px.data;
  const road=new Uint8Array(w*h);
  for(const [x,z,a,b] of level.roads){
    const left=Math.max(0,Math.round(w*.5+(x-a/2)*size)),right=Math.min(w,Math.round(w*.5+(x+a/2)*size));
    const top=Math.max(0,Math.round(h*.5+(z-b/2)*size)),bottom=Math.min(h,Math.round(h*.5+(z+b/2)*size));
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      const short=a<b?i-left:j-top,wide=a<b?right-left:bottom-top;
      const v=a<b?j:i,u=Math.floor(Math.abs(short-(wide-1)/2)),edge=Math.min(short,wide-short-1);
      let code=1;
      if(edge===0 || edge===4)code=2;
      else if(edge<4)code=3;
      else if(edge===8||edge===9)code=4;
      else if(u===2||u===3)code=5;
      else if(wide>92 && (u===24||u===25) && mod(v,42)<18)code=4;
      else if((u>7&&u<12)||(u>28&&u<35))code=6;
      const k=i+j*w;
      road[k]=road[k]?1:code;
    }
  }
  for(let j=0;j<h;j++){
    const z=(j-h/2)/size;
    for(let i=0;i<w;i++){
      const x=(i-w/2)/size,k=j*w+i,o=k*4;
      const n=rng()-.5, fleck=sample(i>>1,j>>1),patch=sample(i>>3,j>>3),t=sample(i>>5,j>>5);
      const cross=river && Math.abs(z)<4.04 && !onBridge(level,x,2.08);
      let r,g,b;
      if(cross){
        const l=Math.abs(z)+.13*Math.sin(x*2)+.08*patch+.06*fleck;
        const near=ramp((l-2.17)*.78),sh=ramp((l-3.42)*3.9);
        const wave=sample(i>>3,j>>1)*.65+sample(i>>4,j)*.35;
        const s=wave*14+n*4+patch*3+sh*40;
        r=20+near*27+sh*101+s;g=105+near*82+sh*4+s;b=135+near*41-sh*35+s;
        if(l>3.76){r=156+patch*33+s;g=154+t*20+s;b=110+t*25+s;}
      }else if(road[k]){
        const code=road[k];let n1=22*n+5*fleck+4*patch+6*t;
        if(code===2)n1-=25;
        if(code===6)n1-=7;
        if(code===3)n1+=48+(mod(i+j,13)<1?-36:0);
        if(code===4 && n>-.46){r=223+n1;g=224+n1;b=205+n1;}
        else if(code===5 && n>-.45){r=242+n1;g=183+n1;b=68+n1;}
        else{r=79+n1;g=85+n1;b=94+n1;}
      }else{
        const bank=Math.sin(x*1.43+z*.64)*.36+Math.sin(z*1.2-x*.41)*.36+Math.sin(x*.45-z*.55)*.52+t*.45;
        const lum=n*26+fleck*15+patch*10+14*bank;
        const tan=ramp(bank-.41)*18;
        r=red+lum+tan;g=green+lum*1.14;b=blue+lum*.42-tan*.24;
      }
      p[o]=r;p[o+1]=g;p[o+2]=b;p[o+3]=255;
    }
  }
  c.putImageData(px,0,0);
  c.translate(w/2,h/2);
  for(let n=0;n<26000;n++){
    const i=Math.floor(rng()*w),j=Math.floor(rng()*h),k=j*w+i,x=i-w/2,z=j-h/2;
    if(road[k]){
      if(n%6)continue;
      c.fillStyle=n%4?'#1a213544':'#ffeedb38';c.fillRect(x,z,1+rng()*1.6,1+rng()*5);
    }else if(!river||Math.abs(z)>82){
      const gold=n%15===1;
      c.fillStyle='#15293248';c.fillRect(x-1,z,3,2);
      c.fillStyle=gold?'#ffcf60':n%3?bright:shade;c.fillRect(x,z-2,1,3);c.fillRect(x+1,z-1,1,2);
      if(n%5===0){c.fillStyle=n%3?'#d5e889':'#fff8c2';c.fillRect(x-1,z-1,1,1);}
    }
  }
  c.scale(size,size);
  const rect=(x,z,a,b,fill)=>{c.fillStyle=fill;c.fillRect(x-a/2,z-b/2,a,b);};
  for(const [,x,z,a,b] of level.props){
    rect(x,z,a+.59,b+.64,'#625c50');rect(x,z,a+.45,b+.52,'#b8ad8c');
    for(let q=0;q<a*b*4;q++)rect(x+(rng()-.5)*(a+.46),z+(rng()-.5)*(b+.5),.15+rng()*.23,.08,rng()>.5?'#ddd4b2':'#a1987c');
  }
  const crossings=level.crossings??(level.id===0?[[0,-2.4]]:river?[[-5,-8.9],[5,8.7]]:[[0,5.41],[0,-5.68]]);
  for(const [x,z] of crossings){
    for(const side of [-1,1])for(let i=-4;i<=4;i++)rect(x+i*.43,z+side*2.54,.22,.7,'#e9e5cba8');
  }
  if(!level.id){
    for(const side of [-1,1]){
      rect(side*13.85,6.7,22.4,2.14,'#686754');
      for(let j=0;j<1450;j++)rect(side*(2.8+rng()*21),5.56+rng()*2.28,.07+rng()*.18,.07+rng()*.14,j%3===0?'#918772':'#433f38');
      for(let j=0;j<10;j++)rect(-2.23+j*.493,6.7+1.32*side,.29,.13,'#eac367');
    }
  }
  const base=level.base;
  rect(base.x,base.z,7.5,5.5,'#404955');rect(base.x,base.z,7.25,5.26,'#888e89');
  for(let i=-5;i<=5;i++)rect(base.x+.6*i,base.z+2.43,.37,.13,'#ffe495');
  for(const {x,z} of level.capture){rect(x,z,2.8,2.8,'#34414e');rect(x,z,2.55,2.55,'#748185');
    for(let i=-2;i<3;i++)rect(x+i*.47,z,.05,2.55,'#475864');
  }
  for(const {x,z,h,t} of level.trees){
    for(let j=0;j<25;j++)rect(x+(rng()-.5)*2.65*h,z+(rng()-.5)*2.5*h,rng()*.12+.045,.08,t==='pink'?'#ffb7ca':'#cde1726e');
  }
  // Projection silhouettes are united on an opaque mask, so overlaps do not go black.
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const m=mask.getContext('2d');m.translate(w/2,h/2);m.scale(size,size);m.fillStyle='#0b1537';
  const project=(x,z,a,d,y)=>{
    const x0=x-a/2,x1=x+a/2,z0=z-d/2,z1=z+d/2,dx=y*.56,dz=-y*.34;
    m.beginPath();m.moveTo(x0,z0);m.lineTo(x0+dx,z0+dz);m.lineTo(x1+dx,z0+dz);m.lineTo(x1+dx,z1+dz);m.lineTo(x1,z1);m.lineTo(x0,z1);m.fill();
  };
  function finish(){
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=.44;c.drawImage(mask,0,0);c.restore();
    mask.width=mask.height=1;
    const t=new THREE.CanvasTexture(surface);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({map:t}));
    plane.rotation.x=-Math.PI/2;plane.position.y=-.014;return plane;
  }
  return {project,finish};
}
