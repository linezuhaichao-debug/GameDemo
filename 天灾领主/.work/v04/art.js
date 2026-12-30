export * from './models.js';import {Batch,pine,rnd,S,pick,fence,oak,base,lit,navy} from './models.js';
const river=z=>-12.5+Math.sin(z*.45)*.89+Math.sin(z*.21)*.46
export const lane=x=>x<0?Math.sin(x*.48)*.27:Math.sin(x*.41)*.31-Math.max(0,x-11)*.42
export const tile=(i,j)=>Math.abs(i)<=4&&j>=-3&&j<=4&&!(Math.abs(i)<2&&Math.abs(j)<2)&&j!==0&&!(i===0&&j>=1)&&!(i===4&&j===-3)&&!(i===-4&&j>=3)&&!(i===4&&j===4)
export function landscape(scene){
 const ground=new Batch(),b=new Batch(),far=new Batch(),r=new Batch()
 ground.box(0x8fc447,0,-.59,0,90,1.1,90)
 const meadow=[0x97c84e,0x9ccb50,0x98c747,0x91c144,0x9bc849,0x98ca50,0xa3cd54,0x95c24b]
 for(let x=-23;x<23;x+=2)for(let z=-24;z<24;z+=2){
  let k=(x+z)%4===0?.08:-.071
  const pt=(a,b)=>[a+Math.sin(b*27+a)*.49,-.025+Math.sin(b*a)*.008,b+.41*Math.cos(a*13+b)]
  const p=pt(x,z),q=pt(x+2,z),rr=pt(x+2,z+2),s=pt(x,z+2)
  ground.face(pick(meadow),p,s,q);ground.face(pick(meadow),s,rr,q)
 }
 for(let n=-31;n<31;n++){
  let x=river(n),nx=river(n+1)
  for(let [w,y,c] of [[2.55,.007,0xb1c958],[2.22,.018,0xe8ce85],[1.93,.03,0x56d8c7],[1.64,.038,0x23c4cb],[1.23,.045,0x12aebe]]){
   ground.face(c,[x-w,y,n],[nx-w,y,n+1],[nx+w,y,n+1],[x+w,y,n])
  }
  for(let a=0;a<5;a++){
   const s=pick([-1,1])
   if(rnd()<.52){
    let v=.11+rnd()*.46
    b.ball(pick([0x74807c,0x929b89,0xa0a59a]),x+s*(1.85+rnd()*.51),.055,n+rnd(),v,v*.64,v*.67,rnd()*6)
   }else ground.box(0x9de9e3,x+s*rnd()*1.66,.058,n+rnd(),.12+rnd()*.49,.009,.039)
  }
 }
 function path(points,w=1.5){
  for(let i=1;i<points.length;i++){
   let [a,b]=points[i-1],[x,z]=points[i],len=Math.hypot(a-x,b-z),angle=Math.atan2(a-x,b-z)
   for(let [ww,y,c] of [[w+.38,.004,0xafbf5f],[w+.17,.016,0xe0ad60],[w,.025,0xf3cd86]]){
    ground.box(c,(a+x)/2,y,(b+z)/2,ww,.018,len+.07,angle)
    ground.cyl(c,x,y,z,ww/2,ww/2,.02,10)
   }
   for(let j=0;j<len*3;j++){
    let t=rnd();ground.box(pick([0xe0b477,0xffdc98]),x+(a-x)*t+(rnd()-.5)*w*.72,.038,z+(b-z)*t+(rnd()-.5)*w*.72,.095+rnd()*.2,.006,.12,rnd()*.43)
   }
  }
 }
 const pts=[]
 for(let x=-22;x<=24;x+=1)if(Math.abs(x+12.5)>2||x===-12||x===-13)pts.push([x,lane(x)])
 path(pts,1.66)
 path([[0,1],[0,4],[.13,6.28],[0,9],[.6,11],[2.3,14],[3,19]],1.35)
 path([[-3,-.3],[-3.2,-3.4],[-4.2,-5.13],[-4,-8]],.86)
 path([[-3.17,0],[-3.35,2.83],[-2.6,4],[-.02,4.33]],.91)
 path([[-3.3,3.71],[-6.5,3.8],[-8.02,4.15]],.68)
 path([[3.4,0],[3.4,-2.86],[3.56,-5.47],[2.52,-7.49]],.84)
 path([[.1,4.35],[3.4,4.16],[3.92,3.23],[3.91,0]],.8)
 for(let i=0;i<18;i++){
  let x=-15.66+i*.363,y=.21+Math.sin(i/17*Math.PI)*.345
  b.box(i%2?0x9c5729:0xbe7235,x,y,.148,.347,.19,1.99)
  for(let j of [-1,1]){
   if(i%3===0)b.box(0x673621,x,y+.13,j*.989+.14,.164,1.31,.172)
   b.box(0x773815,x,y+.56,j*.99+.14,.398,.11,.134,0,Math.cos(i/17*Math.PI)*.18)
  }
 }
 for(let n=0;n<5900;n++){
  let x=rnd()*40-20,z=rnd()*36-19
  if(Math.abs(river(z)-x)<2.3||Math.abs(z-lane(x))<1.19||Math.abs(x)<1&&z>0||Math.abs(x)<2.61&&Math.abs(z)<2.04)continue
  let s=.023+rnd()*.114
  if(n%6===0){
   for(let k=0;k<3;k++)ground.spike(pick([0x64a034,0x6d9f34,0x78b23d,0xa5ce4c]),x+k*.084,.018,z+s*k*.2,.042,s*(k===1?1.8:1),.06)
  }else if(n%17===0){
   for(let k=0;k<5;k++)ground.box(k%2?0xffeb6a:0xfff4db,x+.31*Math.cos(k),.053,z+.21*Math.sin(k),s*.76,.11,s*.71,rnd())
  }else ground.box(pick([0x7cb441,0xafd758,0x82b742,0xafd051]),x,.003,z,s*2,.012,s*.65,rnd()*.47)
 }
 // Broken cliff faces and conifer groves frame the buildable valley.
 for(let i=0;i<1010;i++){
  let x=rnd()*54-28,z=rnd()*48-24
  if((x>11.6&&x<15.8&&Math.abs(z)<5.9)||Math.abs(river(z)-x)<2.38||Math.abs(z-lane(x))<1.69||Math.abs(x)<11.8&&Math.abs(z)<9.57||z>0&&Math.abs(x)<2.29||z>8&&x>-10&&x<13&&z<13.1)continue
  let size=.55+rnd()*.94
  if(rnd()<.23){
   let t=.28+rnd()*1.1
   far.spike(pick([0x828b75,0x7e897c,0x898d8b]),x,.12,z,t,t*(.36+rnd()),t*.86,rnd()*5)
  }else pine(far,x,0,z,size,pick([0,0,0,1,1,2,2,2,3,4]))
 }
 for(let i=0;i<95;i++){
  let x=-29+rnd()*58,z=-13-rnd()*11
  if(Math.abs(river(z)-x)<2.55)continue
  let h=(rnd()*4+1.78)*(Math.abs(z)/16),w=1+rnd()*2.94,a=rnd()*4
  const c=pick([0x6e7f84,0x7b858a,0x7f8889,0x667c88])
  far.cyl(c,x,h*.49-.39,z,w*.74,w,h,7,a)
  far.cyl(0x7ba43c,x,h-.45,z,w*.684,w*.753,.24,7,a)
  pine(far,x,h-.37,z,.71+rnd()*.67,i%3)
 }
 for(let j=0;j<41;j++){
  let x=rnd()*75-40,z=-29-rnd()*8
  let h=7+rnd()*14,w=4+rnd()*6
  far.cyl(0x74899f,x,h*.5-1,z,0,w,h,7)
  far.cyl(0xe2f5fb,x,h*.823-1,z,0,w*.359,h*.36,7)
 }
 for(let [x,z,n] of [[-8.6,-4,6],[-10.65,-3.88,4],[-9.6,6.8,5],[7.89,-7,4],[9.5,-6.4,5],[11.86,4.1,5],[7,8.96,3],[-1.31,-9.6,6]]){
  for(let i=0;i<n;i++){
   let a=x+(rnd()-.5)*2.4,d=z+(rnd()-.5)*2.1
   if(tile(Math.round(a/S),Math.round(d/S)))continue
   pine(b,a,0,d,.66+rnd()*.69,pick([0,0,1,2,2,4]))
  }
 }
 for(let [x,z,l] of [[-8,1.16,4],[-1.06,5.52,4],[1.05,5.7,3],[9,-1.4,3],[-2.43,-6.5,3]])fence(b,x,z,l,x===-8||x===9?0:-Math.PI/2,.58)
 for(let n of [-1,1])for(let j of [-1,1]){b.cyl(base,n*2.87,.293,j*1.93,.129,.195,.59);b.cyl(oak,n*2.87,.85,j*1.93,.071,.073,.74);b.box(lit,n*2.87,1.29,j*1.93,.241,.36,.241);b.cyl(navy,n*2.87,1.57,j*1.93,0,.249,.25,4,.785)}
 for(let i=0;i<45;i++){
  let x=12.7+rnd()*4,z=(i%2?1:-1)*(5.58+rnd()*3)
  b.spike(pick([0x70828f,0x93aec2,0x53677c,0x6cb2cb]),x,.12,z,.51,.49+rnd()*1.74,.53)
 }
 for(let j of [-1,1]){
  let x=12.93,z=lane(x)+j*1.47
  b.cyl(0x454557,x,.97,z,.264,.47,2,5)
  b.spike(0x8ae9ff,x,2.27,z,.336,.827,.32)
 }
 for(const side of [-1,1]){
  const x=1.98+side*1.54,z=13.6
  b.cyl(0x454557,x,.97,z,.264,.47,2,5);b.spike(0xe89d53,x,2.27,z,.336,.827,.32)
 }
 // Continue the valley beyond the near edge on a tall phone screen.
 for(let i=0;i<380;i++){
  const x=rnd()*48-20,z=21+rnd()*20
  if(Math.abs(x-3)<1.15)continue
  pine(far,x,0,z,.87+rnd()*1.55,pick([0,0,1,1,2,2,3,4]))
 }
 scene.add(ground.mesh(false),b.mesh(),far.mesh())
}

