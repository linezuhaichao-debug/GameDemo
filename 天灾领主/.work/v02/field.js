// Ground-plane movement and weighted contact resolution. World units are metres.
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const body=(x,z,r,mass)=>({x,z,r,mass,kx:0,kz:0,face:1.57,cd:0,walk:0,stun:0,route:[],hp:1,flinch:0,swing:0})
export function obstacles(placed){
 return placed.map(b=>({x:b.i*2.5,z:b.j*2.5,r:b.key==='castle'?2.41:b.key==='wall'?.64:b.key==='tower'?.82:b.key==='farm'?.47:1.02,id:b.id}))
}
const limit=(x,l,h)=>Math.max(l,Math.min(x,h))
export function ground(p,rocks,combat){
 for(let n=0;n<3;n++){
  p.x=limit(p.x,combat?2.83:-10,combat?14.4:13.8)
  p.z=limit(p.z,combat?-5.1:-8.9,combat?5.1:8.9)
  for(const block of rocks){
   const d=gap(p,block),r=p.r+block.r
   if(d>=r)continue
   const ang=Math.atan2(p.z-block.z,p.x-block.x)
   p.x=block.x+Math.cos(ang)*r;p.z=block.z+Math.sin(ang)*r
  }
 }
 return p
}
function clear(a,b,rocks,r){
 const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz||1
 return !rocks.some(t=>{
  const k=limit(((t.x-a.x)*dx+(t.z-a.z)*dz)/d,0,1)
  return Math.hypot(a.x+dx*k-t.x,a.z+dz*k-t.z)<r+t.r-.014
 })
}
// Only compute a detour on release. A clear path always ends at the exact target.
export function route(a,b,rocks,combat){
 if(clear(a,b,rocks,a.r))return [b]
 const step=.38,q=[{x:a.x,z:a.z}],seen=new Set([0])
 let best=q[0]
 for(let j=0;j<q.length&&j<3500;j++){
  const t=q[j]
  if(gap(t,b)<gap(best,b))best=t
  if(clear(t,b,rocks,a.r)){best={...b,prev:t};break}
  for(let [i,k] of [[1,0],[-1,0],[0,-1],[0,1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const x=t.x+i*step,z=t.z+k*step,code=Math.round((x-a.x)/step)*201+Math.round((z-a.z)/step)
   if(seen.has(code)||x<(combat?2.83:-10)||x>(combat?14.4:13.8)||Math.abs(z)>(combat?5.1:8.9))continue
   if(!clear(t,{x,z},rocks,a.r))continue
   seen.add(code);q.push({x,z,prev:t})
  }
 }
 const pts=[]
 while(best.prev){pts.unshift({x:best.x,z:best.z});best=best.prev}
 for(let i=0;i<pts.length-1;){
  if(clear(i?pts[i-1]:a,pts[i+1],rocks,a.r))pts.splice(i,1)
  else i++
 }
 return pts
}
export function approach(a,b,pace,dt,stop=0){
 if(!b||a.stun>0)return
 const d=gap(a,b)
 if(d<=stop||d<.001)return
 const amount=Math.min(pace*dt,d-stop)
 a.walk+=amount
 if(a.swing<=0)a.face=Math.atan2(b.x-a.x,b.z-a.z)
 a.x+=(b.x-a.x)*amount/d;a.z+=(b.z-a.z)*amount/d
}
export function knock(a,b,force){
 const d=gap(a,b)||1
 b.kx+=(b.x-a.x)/d*force/b.mass;b.kz+=(b.z-a.z)/d*force/b.mass
}
export function contacts(all,rocks,battle,dt){
 const actors=all.filter(a=>a.hp>0)
 for(const a of actors){
  a.x+=a.kx*dt;a.z+=a.kz*dt
  a.kx*=Math.exp(-6*dt);a.kz*=Math.exp(-6*dt)
 }
 for(let n=0;n<5;n++){
  for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
   const a=actors[i],b=actors[j],d=gap(a,b),depth=a.r+b.r-d
   if(depth<=0)continue
   const dx=d?(b.x-a.x)/d:0,dz=d?(b.z-a.z)/d:1,part=a.mass/(a.mass+b.mass)
   a.x-=dx*depth*(1-part);a.z-=dz*depth*(1-part)
   b.x+=dx*depth*part;b.z+=dz*depth*part
  }
  for(const a of actors)ground(a,rocks,battle)
 }
}
