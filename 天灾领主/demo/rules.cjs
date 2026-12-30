const assert=require('node:assert/strict'),{buildSync}=require('esbuild')
const api=buildSync({stdin:{contents:'export * from "./armory.js";export * from "./field.js"',resolveDir:__dirname},bundle:true,write:false,platform:'node',format:'cjs'})
const m={exports:{}};new Function("module",api.outputFiles[0].text)(m)
const {body,gap,knock,contacts,approach,route,stats,pool,draw,gear,dress,loadout,available}=m.exports
let s={tickets:20,res:[2000],bag:gear.map(()=>1),equipment:loadout(),stars:[0,0,0,0],heroes:[],team:[]}
for(let i=0;i<20;i++){
 const before=s.tickets;draw(s)
 assert.equal(before-s.tickets,1)
 if(i<4)assert.equal(s.heroes.length,i+1)
}
assert.equal(s.team.length,3)
assert.deepEqual(s.stars,[1,1,1,1])
assert.deepEqual(s.copies,[4,4,4,4])
assert.deepEqual(pool(s),[])
for(let i=0;i<4;i++){
 for(let n=0;n<4;n++)assert.equal(m.exports.improve(s,i,'promote'),true)
 assert.equal(m.exports.improve(s,i,'promote'),false)
}
m.exports.hydrate(s)
assert.equal(m.exports.improve(s,0,'level'),false)
s.xp=100000
for(let n=1;n<30;n++)assert.ok(m.exports.improve(s,0,'level'))
assert.equal(s.levels[0],30)
assert.equal(m.exports.improve(s,0,'level'),false)
assert.deepEqual(s.stars,[5,5,5,5]);assert.deepEqual(pool(s),[])
assert.equal(draw(s),null);assert.equal(s.res[0],2000);assert.equal(s.tickets,0)
assert.equal(draw({...s,heroes:[]}),null)
s.res=[5000,0,5000,5000]
s.cores.fill(20)
for(let slot=0;slot<3;slot++)for(let i=0;i<4;i++){
 const k=m.exports.forge(s,{materials:[i],slot},()=>.01)
 assert.ok(dress(s,0,k))
 assert.equal(available(s,k),0)
 assert.equal(dress(s,1,k),false)
 if(i)assert.equal(available(s,k-1),1)
 const st=stats(0,s.equipment[0],5)
 for(const v of Object.values(st))if(typeof v==='number')assert.ok(Number.isFinite(v))
}
assert.equal(new Set(gear.map(g=>g.base)).size,12)
for(const a of m.exports.roster)assert.ok(m.exports.aggro(a)>=10.5)
function crowd(mass){
 const a=body(7,0,.53,mass),b=body(8,0,.51,1.14)
 for(let i=0;i<45;i++){
  approach(b,a,1.4,.03)
  if(i===12)knock(b,a,4)
  contacts([a,b],[],true,.03)
  assert.ok(gap(a,b)>=a.r+b.r-1e-5)
 }
 return 7-a.x
}
let normal=crowd(stats(1,[]).mass),heavy=crowd(stats(0,[]).mass)
assert.ok(normal>heavy&&heavy>.12)
const a=body(3,2.5,.53,1),dest={x:8,z:2.5},rocks=[{x:5,z:2.5,r:.82}]
const path=route(a,dest,rocks,true)
assert.ok(path.length>=2)
for(let i=0;i<500&&path.length;i++){
 approach(a,path[0],2,.033)
 contacts([a],rocks,true,.033)
 if(gap(path[0],a)<.04)path.shift()
}
assert.ok(gap(a,dest)<.05)
console.log('20 draws, five-star cap, 12 items, pathing and actor collisions passed',{normal,heavy})
