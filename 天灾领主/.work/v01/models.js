
import * as T from 'three'
export const S=2.5
let seed=43522
export function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const pick=a=>a[Math.floor(rnd()*a.length)]
const geos=new Map(),colors=new Map(),v=new T.Vector3(),m=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion(),tr=new T.Vector3(),sc=new T.Vector3()
const mat=new T.MeshStandardMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide})
function col(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
export class Batch{
 constructor(){this.p=[];this.c=[]}
 face(c,...pts){let k=col(c);for(let i=1;i<pts.length-1;i++){this.p.push(...pts[0],...pts[i],...pts[i+1]);for(let j=0;j<3;j++)this.c.push(k.r,k.g,k.b)}}
 put(id,make,c,x,y,z,w,h,d,a=0,r=0,t=0){
  if(!geos.has(id)){let g=make();geos.set(id,(g.index?g.toNonIndexed():g).attributes.position)}
  let g=geos.get(id),k=col(c)
  m.compose(tr.set(x,y,z),q.setFromEuler(e.set(t,a,r,'YXZ')),sc.set(w,h,d))
  for(let i=0;i<g.count;i++){v.fromBufferAttribute(g,i).applyMatrix4(m);this.p.push(v.x,v.y,v.z);this.c.push(k.r,k.g,k.b)}
 }
 box(c,x,y,z,w,h,d,...rot){this.put('box',()=>new T.BoxGeometry(),c,x,y,z,w,h,d,...rot)}
 cyl(c,x,y,z,a,b,h,n=8,...rot){this.put(n+'c'+a/b,()=>new T.CylinderGeometry(a/b,1,1,n),c,x,y,z,b,h,b,...rot)}
 spike(c,x,y,z,w,h=w,d=w,r=0){this.put('ico',()=>new T.IcosahedronGeometry(),c,x,y,z,w,h,d,r)}
 ball(c,x,y,z,w,h=w,d=w,r=0){this.put('ball',()=>new T.DodecahedronGeometry(),c,x,y,z,w,h,d,r)}
 mesh(shadow=true){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();let o=new T.Mesh(g,mat);o.castShadow=shadow;o.receiveShadow=true;return o}
}
export const oak=0x714125,light=0xbd713b,stone=0xc3b7a6,base=0x737888,navy=0x1b3676,lit=0xffc844
const beam=0x492819,white=0xffefcc,blue=0x2b62c6,red=0xcd4626,dark=0x91301f,gold=0xffb821,steel=0x44465a
export function pine(b,x,y,z,s,c=0){
 const shades=[[0x164739,0x23673f,0x508f3c],[0x105345,0x1d7660,0x4d9a61],[0x294b35,0x47793a,0x77a53a],[0x58612e,0x868d30,0xc6b734],[0x894624,0xc3651c,0xe6a129]][c]
 b.cyl(oak,x,y+.4*s,z,.096*s,.164*s,.82*s,6)
 for(let i=0;i<3;i++)b.cyl(shades[i],x,y+(.97+i*.51)*s,z,0,(.78-i*.138)*s,(1.37-i*.117)*s,7,x+i*.5)
}
export function fence(b,x,z,n,a=0,h=.46){
 const dx=Math.cos(a)*.61,dz=-Math.sin(a)*.61
 for(let i=0;i<=n;i++)b.box(light,x+dx*i,h/2,z+dz*i,.084,h,.084,a)
 for(let k of [.38,.8])b.box(oak,x+dx*n/2,k*h,z+dz*n/2,.61*n,.068,.044,a)
}
function roof(b,x,y,z,w,d,h,c=red){
 const shade=c===red?dark:navy
 for(let f of [-1,1]){
  b.face(white,[x-w/2,y,z+f*d*.427],[x+w/2,y,z+f*d*.427],[x,y+h,z+f*d*.427])
  let r=-f*Math.atan2(h,w/2)
  b.box(shade,x+f*w/4,y+h/2,z,Math.hypot(w/2,h)+.09,.125,d,0,r)
  for(let i=0;i<3;i++)b.box(c,x+f*w*(i+.5)/6,y+h*(1-(i+.5)/3)+.083,z,Math.hypot(w/2,h)*.347,.09,d+.055,0,r)
 }
 b.box(shade,x,y+h+.091,z,.123,.11,d+.09)
}
function house(b,x,z,s=1,c=red){
 let h=.86*s,w=1.46*s,d=1.32*s
 b.box(stone,x,.115,z,w+.15,.23,d+.13)
 b.box(white,x,h*.5+.12,z,w,h,d)
 for(let i of [-1,1])for(let j of [-1,1])b.box(oak,x+i*w*.48,h*.57,z+j*d*.48,.098,h,.098)
 roof(b,x,h+.09,z,w+.34,d+.32,.64*s,c)
 b.box(oak,x,h*.39,z+d/2,.34*s,h*.76,.09)
 b.box(light,x,h*.354,z+d/2+.04,.23*s,h*.58,.065)
 b.box(oak,x,h,z+d/2+.02,w,.103,.079)
 b.box(oak,x,h+.285*s,z+d/2+.06,.08,.53*s,.08)
 for(let f of [-1,1]){
  b.box(beam,x+f*w*.317,h*.58,z+d/2,.26*s,.32*s,.075)
  b.box(lit,x+f*w*.317,h*.58,z+d/2+.042,.17*s,.22*s,.03)
  b.box(beam,x+w/2,h*.58,z+f*.27,.06,.32*s,.23*s)
  b.box(lit,x+w/2+.03,h*.58,z+f*.27,.03,.21*s,.147*s)
 }
 b.box(base,x+.46*s,1.22*s,z-.31*s,.23,.86*s,.23);b.box(0x825c4f,x+.46*s,1.65*s,z-.31*s,.29,.11,.29)
}
function banner(b,x,y,z,h,s=1){
 b.cyl(oak,x,y+h/2,z,.03,.043,h,6);b.ball(gold,x,y+h,z,.083)
 let a=y+h-.056
 b.face(0xf0351b,[x,a,z],[x+.4*s,a-.057,z+.07],[x+.91*s,a-.024,z],[x+.713*s,a-.224*s,z],[x+.94*s,a-.44*s,z],[x+.41*s,a-.47*s,z+.07],[x,a-.428*s,z])
 b.box(gold,x+.18*s,a-.211*s,z+.059,.127*s,.127*s,.03,0,.78)
}
function turret(b,x,z,r,h,peak){
 b.cyl(white,x,h/2,z,r,r*1.07,h,10)
 b.cyl(base,x,.18,z,r*1.12,r*1.24,.36,10)
 for(let j of [.31,.89])b.cyl(stone,x,h*j,z,r*1.08,r*1.08,.106,10)
 b.cyl(0x958a79,x,h-.09,z,r*1.206,r,.19,10)
 b.cyl(white,x,h+.067,z,r*1.218,r*1.218,.173,10)
 for(let i=0;i<6;i++){
  let t=i*Math.PI/3,X=x+Math.sin(t)*r,Z=z+Math.cos(t)*r
  b.box(navy,X,h*.68,Z,.24*r,.429,.056,t)
  b.box(lit,X+.03*Math.sin(t),h*.7,Z+.03*Math.cos(t),.11*r,.26,.05,t)
 }
 b.cyl(navy,x,h+.21,z,r*1.325,r*1.39,.122,10)
 b.cyl(blue,x,h+.264+peak*.5,z,.024,r*1.34,peak,10)
 b.cyl(0x3675d1,x,h+.424,z,r*.98,r*1.36,.381,10)
 b.cyl(peak>1.4?gold:navy,x,h+.626,z,r*.89,r*.99,.07,10)
 b.ball(gold,x,h+peak+.291,z,.104)
}
function keep(b){
 b.box(0xa19a89,0,.08,0,5.51,.16,4.3);b.box(0xe6d2a7,0,.168,0,5.28,.064,4.06)
 b.box(white,-.14,1.54,-.47,2.57,2.88,1.91)
 for(let y of [.33,1.67,2.79,2.96])b.box(y===1.67?gold:stone,-.14,y,-.47,2.68,.134,2.05)
 roof(b,-.14,2.96,-.47,2.93,2.37,1.09,blue)
 for(let x of [-1,-.13,.75]){
  b.box(navy,x,2.23,.5,.295,.71,.055);b.box(lit,x,2.28,.534,.18,.5,.04)
  b.box(blue,x,1.55,.574,.33,.52,.04)
 }
 turret(b,-.5,-.93,.712,4.03,1.57);banner(b,-.5,5.87,-.93,1.03,1.33)
 turret(b,1.16,-.68,.526,2.92,1.26);turret(b,-1.51,-.43,.513,2.43,1.16)
 for(let f of [-1,1]){
  b.box(0xd2ccbb,2.16*f,.64,0,.334,1.25,3.32)
  b.box(0xe5ddbf,f*1.38,.64,1.51,1.65,1.18,.375)
  b.box(stone,f*1.4,.28,1.56,1.72,.25,.49)
  for(let i=0;i<7;i++)b.box(white,2.16*f,1.31,i*.5-1.5,.38,.28,.276)
  for(let i=0;i<4;i++)b.box(white,f*(.76+i*.443),1.315,1.51,.24,.29,.41)
  turret(b,2.14*f,-1.51,.506,1.92,.93)
  turret(b,2.14*f,1.52,.498,1.69,1.057)
  banner(b,2.14*f,3.01,1.52,.63,.74)
  b.box(white,.73*f,1.056,1.58,.486,1.925,.71)
  b.box(blue,.73*f,1.33,1.946,.349,.68,.045)
  b.box(gold,.73*f,1.38,1.977,.15,.15,.027,0,.78)
  b.cyl(blue,.73*f,2.33,1.58,0,.558,.776,4,.785)
 }
 b.box(white,0,1.62,1.56,1.3,.545,.66);b.box(stone,0,1.927,1.56,1.48,.124,.783)
 b.box(beam,0,.733,1.768,1.054,1.39,.19)
 for(let i=-2;i<=2;i++)b.box(oak,i*.18,.719,1.88,.151,1.207,.144)
 for(let h of [.39,1.02])b.box(beam,0,h,1.95,.944,.081,.053)
 b.ball(gold,0,1.61,1.944,.224,.231,.068);b.box(stone,0,.1,2.12,1.5,.197,.42)
}
export function rotor(){
 const b=new Batch()
 for(let k=0;k<4;k++){
  let a=k*Math.PI/2
  const rect=(c,u,v,w,h,z)=>b.box(c,Math.cos(a)*u-Math.sin(a)*v,Math.sin(a)*u+Math.cos(a)*v,z,w,h,.04,0,a)
  rect(oak,.747,0,1.54,.085,0);rect(0xfff2d2,.97,.18,1.05,.303,.01)
  for(let i=0;i<5;i++)rect(light,.47+i*.25,.18,.025,.347,.046)
  rect(beam,.99,.352,1.08,.038,.042)
 }
 b.cyl(light,0,0,0,.174,.174,.29,8,0,0,Math.PI/2)
 const g=b.mesh();g.position.set(0,1.817,.74);return g
}
function logs(b,x,z){
 for(let j=0;j<2;j++)for(let i=0;i<3-j;i++){
  let y=.152+j*.25,X=x+(i-1)*.285+j*.142
  b.cyl(oak,X,y,z,.145,.153,1.21,8,0,0,Math.PI/2)
  b.cyl(0xf5bc6a,X,y,z+.61,.112,.106,.021,8,0,0,Math.PI/2)
 }
}


export const kinds=['home','farm','wood','mine','smith','wall','tower']
export function building(id,lv=1){
 const b=new Batch()
 if(id==='castle')keep(b)
 if(id==='mill'){
  b.cyl(stone,0,.192,0,.76,.85,.38,10);b.cyl(white,0,1.15,0,.48,.74,1.95,10);b.cyl(oak,0,.84,0,.71,.72,.1,10)
  b.cyl(dark,0,2.12,0,.78,.81,.14,10);b.cyl(red,0,2.59,0,.07,.8,.87,10)
  b.box(oak,0,.42,.721,.36,.8,.08);b.box(beam,.61,1.37,0,.08,.46,.2);b.ball(gold,0,3.05,0,.114)
  for(let i=0;i<3;i++)b.cyl(0xe0a045,-.77+i*.27,.229,.62,.21,.255,.44)
 }
 if(id==='home'){
  house(b,0,-.16);fence(b,-1.03,.96,1);fence(b,.51,.91,1)
  for(let i=0;i<5;i++)b.spike(i%2?0xcbe54e:0x69a33a,.64+.1*i,.24,.56,.22,.28,.21)
 }else if(id==='farm'){
  b.box(0x99592d,0,.048,0,2.22,.099,2.13)
  for(let i=-2;i<=2;i++){
   b.box(i%2===0?0xe29820:0xf7b72a,i*.406,.155,0,.316,.23,1.89)
   for(let j=0;j<9;j++){
    b.box(j%2===0?0xffd44c:0xffc028,i*.406,.28+.032*Math.sin(j*i),-.88+j*.22,.26,.14,.14)
    b.cyl(0xffde63,i*.406+.07,.36,-.87+j*.22,.043,.021,.21,4)
   }
  }
  fence(b,-.96,1.09,3);fence(b,1.08,-1,3,-Math.PI/2);fence(b,-1,-1.04,3)
 }else if(id==='wood'){
  for(let j of [-1,1])for(let i of [-1,1])b.box(oak,j*.79,.53,i*.53-.33,.15,1.06,.15)
  roof(b,0,1.04,-.31,2.06,1.5,.53,0x577e75)
  logs(b,-.38,-.36);logs(b,.43,-.38);b.cyl(light,.62,.24,.71,.31,.34,.45)
  b.box(0xf7c984,.08,.12,.75,.74,.2,.36);b.box(beam,.61,.72,.73,.103,.63,.09,0,-.55);b.box(steel,.5,.54,.73,.32,.19,.09,0,-.43)
 }else if(id==='mine'){
  for(let i=0;i<11;i++)b.spike([0x727989,0x9295a2,0x545869,0xbcc0c1][i%4],Math.cos(i*4)*.73,.26,Math.sin(i*4)*.29-.41,.54,.62+(i%4)*.24,.56,i)
  b.box(0x242324,0,.52,.27,.81,1.02,.32)
  for(let x of [-.49,.49])b.box(light,x,.61,.53,.16,1.15,.21)
  b.box(oak,0,1.21,.51,1.36,.2,.27)
  for(let i=0;i<4;i++)b.box(oak,0,.041,.58+i*.192,.92,.071,.081)
  for(let s of [-1,1])b.box(steel,s*.27,.098,.85,.08,.08,.86)
  b.box(lit,.51,.81,.7,.16,.26,.16)
 }else if(id==='smith'){
  house(b,-.27,-.08,.87,0x465770)
  b.box(0x70656a,.56,.71,-.1,.78,1.37,.9);b.box(0x4b454c,.56,1.66,-.31,.49,1,.48);b.box(base,.56,2.12,-.31,.59,.16,.57)
  b.box(0xef4113,.57,.51,.367,.54,.63,.06);b.box(0xffcf32,.57,.39,.42,.38,.33,.065)
  b.box(oak,-.1,.29,.86,.32,.58,.41);b.box(steel,-.1,.61,.86,.67,.17,.27)
 }else if(id==='wall'){
  b.box(base,0,.33,0,.63,.66,2.49)
  for(let i=0;i<6;i++)b.cyl(i%2?oak:light,0,.93,i*.4-1,.18,.209,1.22,6)
  for(let s of [-1,1])b.box(beam,s*.212,.98,0,.092,.188,2.48)
 }else if(id==='tower'){
  b.cyl(base,0,.19,0,.76,.89,.38,8);b.cyl(0xc3beb4,0,.986,0,.532,.738,1.58,8)
  for(let i=0;i<8;i++){let a=i*Math.PI/4;b.box(beam,.61*Math.sin(a),1.25,.61*Math.cos(a),.118,.45,.068,a);b.box(light,.63*Math.sin(a),2.13,.63*Math.cos(a),.09,1,.09,a)}
  b.cyl(oak,0,1.69,0,.97,.69,.26,8);b.cyl(0xd6914a,0,1.88,0,.93,.97,.24,8)
  b.cyl(navy,0,2.49,0,1.01,1.06,.135,8);b.cyl(blue,0,2.997,0,0,1.05,.98,8)
  banner(b,0,3.43,0,.76,.7)
 }
 if(lv>1)for(let i=0;i<lv-1;i++)banner(b,(id==='castle'?1.18:.93)-i*.32,id==='castle'?3.15:0,id==='castle'?-.61:-.87,id==='castle'?1.6:1.93,.55)
 return b.mesh()
}
export function person(k){
 const b=new Batch(),hero=k==='hero',cloth=hero?navy:[0x2d73bd,0xeb5642,0x60a07d,0xe8bd45][k%4]
 b.box(beam,0,.078,0,.22,.153,.18);b.box(cloth,0,.274,0,.276,.31,.19)
 b.box(0xffc17e,0,.528,0,.24,.254,.231);b.box(hero?steel:0x733a1c,0,.61,-.036,.259,.13,.26)
 for(let i of [-1,1]){b.box(0xffc17e,i*.175,.277,0,.09,.21,.126);b.box(beam,i*.064,.53,.117,.028,.041,.02)}
 if(hero){
  b.box(steel,0,.65,.01,.302,.164,.28);b.box(gold,0,.596,.138,.322,.047,.08)
  b.box(0xef3423,0,.715,-.027,.082,.22,.162);b.box(red,0,.315,-.137,.356,.45,.083)
  b.box(0xcedae3,.198,.548,.11,.06,.583,.05,0,-.19);b.box(gold,.181,.348,.1,.208,.054,.08)
  b.cyl(gold,-.208,.322,.172,.145,.152,.06,6,0,0,Math.PI/2);b.cyl(blue,-.208,.322,.213,.112,.132,.048,6,0,0,Math.PI/2)
 }else{
  b.cyl(0xfad263,0,.655,0,.235,.245,.052,9);b.cyl(0xe59c3c,0,.723,0,.096,.164,.13,8)
 }
 return b.mesh()
}
export function wolf(boss=false){
 const b=new Batch(),p=boss?0x25334b:0x394153,c=boss?0x54c9e7:0x8f9baa
 b.spike(p,0,.49,0,.43,.44,.76);b.spike(c,0,.76,.36,.36,.42,.43);b.spike(p,0,.78,.62,.43,.39,.41)
 b.box(p,0,.66,.876,.39,.189,.29);b.box(0x262231,0,.673,1.03,.23,.13,.09);b.box(c,0,.658,-.68,.23,.68,.24,0,0,-.7)
 for(let s of [-1,1]){
  b.cyl(p,s*.214,1.107,.556,0,.136,.41,4,.4);b.box(boss?0x69f6ff:0xff4f16,s*.154,.817,.872,.134,.078,.085,0,s*.23)
  for(let j of [-1,1])b.box(p,s*.18,.27,j*.352,.16,.543,.22)
  if(boss)b.cyl(c,.331*s,.98,.18,0,.155,.89,5,0,-s*.46)
 }
 return b.mesh()
}
export function sheep(){
 const b=new Batch()
 b.ball(0xfff7df,0,.328,0,.319,.275,.419);b.box(0x4f4039,0,.405,.33,.29,.268,.29)
 for(let i of [-1,1]){b.box(oak,i*.15,.48,.353,.15,.075,.089);for(let j of [-1,1])b.box(beam,i*.122,.11,j*.17,.074,.212,.086)}
 return b.mesh()
}
export function prop(k){
 const b=new Batch()
 if(k==='gold')for(let i=0;i<4;i++){b.cyl(0xcd6913,0,i*.15+.075,0,.54,.54,.15,12);b.cyl(0xffca38,0,i*.15+.113,0,.535,.535,.081,12);b.cyl(0xffdf53,0,.63,0,.49,.54,.062,12);b.box(0xdb8b22,0,.672,0,.35,.035,.35,.72)}
 if(k==='woodR')logs(b,0,0)
 if(k==='stone'){b.spike(0x707b92,-.17,.32,-.24,.57,.51,.49);b.spike(0xb6bfd4,.27,.27,.2,.51,.4,.43);b.spike(0x828ea1,-.32,.18,.39,.25,.33)}
 if(k==='food'){for(let i=-2;i<=2;i++){b.box(0xe9a217,i*.131,.63,0,.067,1.2,.084,0,-i*.19);for(let j=0;j<3;j++)b.spike(0xffc543,i*(.137+j*.034),.909+j*.168,0,.155,.179,.13)}b.box(0xb75a23,0,.41,0,.67,.138,.24)}
 if(k==='population')return person(1)
 if(k==='tax'){
  b.ball(0xd58a2f,0,.37,0,.57,.41,.52);b.cyl(0x91441e,0,.819,0,.25,.14,.36,8);b.cyl(gold,0,.745,0,.233,.245,.11)
  b.cyl(lit,.14,.41,.48,.24,.24,.098,9,.1,0,1.24)
  for(let i=0;i<4;i++)b.cyl(gold,.49,.068+i*.089,.53,.24,.254,.078)
 }
 if(k==='hero')return person('hero')
 return b.mesh()
}


// Permanent works occupy the river bank, southern road and eastern gate.
export function landmark(k,lv){
 const b=new Batch(),cyan=0x77e7ff,magenta=0xa880e2,ice=0xb1f8ff,turquoise=0x1aaccc
 const jewel=[cyan,ice,0xff8126,0xff5022,turquoise,cyan,magenta,0xe6adff][k]
 const deck=(w,d)=>{b.box(base,0,.14,0,w,.26,d);b.box(stone,0,.295,0,w-.07,.09,d-.07)}
 if(k===0){
  deck(2.7,1.95)
  b.box(0x45a680,0,.54,0,2.42,.56,1.61)
  for(let i=-1;i<=1;i++){
   let x=i*.818
   b.cyl(cyan,x,.88,0,.31,.59,.67,6,.5);b.cyl(white,x,1.24,0,.32,.33,.1,6)
   b.box(0xd1ed9b,x,.55,.823,.64,.41,.07)
   b.box(0xffb935,x,.775,.85,.77,.086,.08)
  }
  for(let i=-1.5;i<=1.5;i++)b.box(oak,i*.81,.55,.85,.074,.55,.095)
  b.cyl(base,1.12,.98,-.72,.155,.19,1.35);b.cyl(lit,1.12,1.7,-.72,.201,.201,.15)
 }else if(k===1||k===5){
  const frost=k===1
  for(const side of [-1,1]){
   const z=frost?side*1.69:0,x=frost?0:side*1.94
   b.box(base,x,.16,z,frost?1.02:3.48,.31,frost?1.59:.88)
   b.box(turquoise,x,.329,z,frost?.74:3.29,.08,frost?1.48:.69)
   for(let i=-1;i<=1;i++)if(frost)b.spike(i?cyan:ice,0,.41,z+i*.47,.27,1.05-Math.abs(i)*.4,.31,i)
   else b.box(cyan,x+i,.39,z,.58,.06,.13)
   if(!frost)b.cyl(white,x+.91*side,.514,z,.18,.27,.58,8)
  }
 }else if(k===2){
  deck(2.37,2.02);b.cyl(0x933b24,0,.94,0,.64,1.01,1.32,8)
  b.cyl(steel,0,1.54,0,.73,.79,.23);b.cyl(red,0,1.98,0,.38,.58,.78)
  b.cyl(steel,0,2.38,0,.51,.51,.17);b.spike(0xff7b09,0,2.54,0,.31,.65,.31)
  b.box(steel,0,.73,.894,.87,.84,.19);b.box(0xff651b,0,.64,1,.62,.48,.07);b.spike(lit,0,.51,1.06,.26,.4,.17)
 }else if(k===4){
  for(let i=0;i<8;i++) b.box(i%2?light:oak,0,.38,-.93+i*.27,2.88,.18,.25)
  for(let x of [-1.32,1.32])for(let z of [-.83,.83])b.cyl(oak,x,.48,z,.1,.12,.91,6)
  house(b,.42,-.21,.86,blue)
  b.box(oak,-.83,1.37,.31,.075,2.16,.075)
  b.face(white,[-.88,2.43,.31],[-1.54,.92,.31],[-.88,.92,.31])
  b.face(lit,[-.79,2.13,.31],[-.79,1.03,.31],[-.24,1.03,.31])
 }else if(k===6){
  house(b,0,0,1,0x7951a1);logs(b,.95,.48)
  b.cyl(steel,-.7,.87,-.32,.094,.173,1.65,7)
  b.spike(jewel,-.7,2,-.32,.32,.72,.32)
 }else{
  const y=2.43+.12*lv
  b.cyl(base,0,.19,0,.79,.98,.32)
  b.cyl(k===3?0x944337:0x464771,0,y/2,0,.52,.78,y)
  for(let i=0;i<3;i++)b.cyl(i===2?gold:steel,0,y-.92*i,0,.83,.79,.19,8)
  for(let i=0;i<5;i++)b.cyl(steel,.66*Math.sin(i*1.256),y+.29,.66*Math.cos(i*1.256),0,.17,.69,5)
  b.spike(jewel,0,y+.57,0,.51,1,.49);b.spike(k===3?gold:ice,.17,y+.48,.18,.28,.61,.28)
 }
 if(k!==1&&k!==5)for(let i=0;i<lv;i++)b.box(gold,(i-(lv-1)/2)*.22,.29,1.01,.128,.17,.12,0,.785)
 return b.mesh()
}

