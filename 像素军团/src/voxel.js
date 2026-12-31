import * as THREE from 'three';

const unit=new THREE.BoxGeometry();
const pos=unit.attributes.position,norm=unit.attributes.normal;
const colors=new Map();
const color=hex=>{let value=colors.get(hex);if(!value){value=new THREE.Color(hex);colors.set(hex,value)}return value;};

// Fixed sun and sky bounce are baked into vertices. Callers get small,
// independently releasable meshes with contact-shaded face colour.
export class Batch {
  constructor(){this.v=[];this.c=[];this.i=[];this.count=0;}
  add(x,y,z,w,h,d,hex,angle=0){
    const s=Math.sin(angle),c=Math.cos(angle),base=this.v.length/3,col=color(hex);
    for(let k=0;k<pos.count;k++){
      const px=pos.getX(k)*w,pz=pos.getZ(k)*d,up=pos.getY(k)+.5;
      this.v.push(x+px*c+pz*s,y+h*up,z+pz*c-px*s);
      const nx=norm.getX(k),nz=norm.getZ(k),ny=norm.getY(k);
      const sun=-.6*(nx*c+nz*s)+.38*(nz*c-nx*s);
      const light=ny===1?1.11:ny===-1?.26:(.46+sun*.39)*(.77+.23*up);
      this.c.push(col.r*light*(ny===1?1.06:.92),col.g*light,col.b*light*(ny===1?.92:1.19));
    }
    for(const index of unit.index.array)this.i.push(base+index);
    this.count++;return true;
  }
  mesh(){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.v,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));geometry.setIndex(this.i);geometry.computeBoundingSphere();return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true}));}
  dispose(){this.v.length=this.c.length=this.i.length=0;this.count=0;}
}

export function grove(box,tree,r){
  const {x,z,h=1,t='oak'}=tree,scale=h*.167;const b=(i,j,k,w,hh,d,col)=>box(x+i*scale,j*scale,z+k*scale,w*scale,hh*scale,d*scale,col);
  const sakura=t==='pink',pine=t==='fir'||t==='snow';
  const palette=t==='amber'?['#763527','#a74923','#ce6721','#ed8926','#ffb73c','#ffd85e']:t==='snow'?['#254359','#36617c','#59869a','#97c0d1','#cce4ee','#f2ffff']:sakura?['#963958','#cb547b','#ee7595','#ff98b1','#ffb7c2','#ffded0']:pine?['#0c3937','#14573c','#186644','#368546','#549d4b','#8bb758']:['#103831','#17543d','#217441','#409648','#69ac4b','#a0c961'];
  b(0,0,0,1.64,6.3,1.65,'#694433');b(.6,1,0,.63,4,1.45,'#482e2d');
  if(pine){for(let tier=0;tier<4;tier++){const y=3+tier*2.6,s=8-tier*1.45;b(0,y,0,s,1.9,s*.64,palette[tier+1]);b(0,y+.04,0,s*.62,2,s,palette[tier+1]);b(-.24,y+1,0,s*.71,1.84,s*.72,palette[tier+2]);for(const side of [-1,1])b(side*.29*s,y-.54,side*.23*s,.31*s,1.42,.31*s,palette[tier])}b(0,13,0,1.58,1.9,1.56,palette[5]);return;}
  b(0,3.7,0,6.95,4.6,7.12,palette[0]);
  for(let tier=0;tier<3;tier++){const s=[5,4.65,3.48][tier],y=4+tier*2.56;b(-.16,y,0,1.35*s,3,s*1.3,palette[tier+1]);for(let n=0;n<7;n++){const a=n*Math.PI*2/7+.2*tier,dx=Math.round(Math.sin(a)*s*.7),dz=Math.round(Math.cos(a)*s*.7),height=1.92+r()*1.4,light=Math.min(5,tier+1+(dx<0?1:0)+(r()<.3?1:0));b(dx,y-.48,dz,s*.69,height,s*.73,palette[light]);if(n%2===0||sakura)b(dx-.6,y+height-.86,dz+.57,1.64,1.19,1.96,palette[Math.min(5,light+1)]);}}
  b(-.39,11.21,0,4.32,1.44,3.99,palette[4]);b(-1.9,12.03,.69,2.2,1.25,2.21,palette[5]);
  for(let n=0;n<6;n++)b(r()*5-2,11.5+r(),r()*5-2.5,1.22,.81,1.2,palette[n%2+4]);
}
