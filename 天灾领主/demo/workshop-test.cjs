const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright')
const mod={exports:{}}
const code=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'armory.js')],bundle:true,write:false,platform:'node',format:'cjs'})
new Function('module',code.outputFiles[0].text)(mod)
const {gear,materials,rollDrop,bossMaterial,canForge,forge,dress,loadout,stats,hydrate,preview,effects,onStrike,damageTaken}=mod.exports
const s={res:[5000,0,5000,5000],bag:[],heroes:[0],equipment:loadout()}
hydrate(s)
const table=[0,0,0,0,0]
for(let i=0;i<1000;i++){
 const fight={},rand=()=>i/1000
 for(let w=0;w<4;w++)assert.ok(rollDrop(fight,false,w%3,w,rand).tier<4)
 const m=rollDrop(fight,true,3,i%4,rand)
 table[m.tier-1]++
 if(m.tier>=4){
  assert.ok(m.trait)
  for(let x=0;x<3;x++)assert.ok(rollDrop(fight,true,3,x,()=>0).tier<=3)
 }
}
assert.deepEqual(table,[0,0,300,550,150])
const shapes=new Set()
for(let slot=0;slot<3;slot++){
 const check=ids=>{
  const result=preview({slot,materials:ids})
  assert.deepEqual(result,preview({slot,materials:ids.slice().reverse()}))
  shapes.add(result.base)
  assert.equal(Math.floor(result.base/4),slot)
  if(ids.length<3)for(let i=0;i<4;i++)check([...ids,i])
 }
 for(let k=0;k<4;k++)check([k])
}
assert.equal(shapes.size,12)
for(let k=0;k<4;k++){
 const ranks=Array.from({length:5},(_,i)=>materials.find(m=>m.core===k&&m.tier===i+1))
 const values=ranks.map(m=>Object.values(m.stat)[0])
 for(let i=1;i<values.length;i++)assert.ok(values[i]>values[i-1])
}
for(const ids of [[],[7],[0,0],[0,1,2,3],[-1],[100]]){
 s.cores[0]=1;assert.equal(canForge(s,{slot:0,materials:ids}),false)
}
s.cores.fill(10)
for(let n=0;n<effects.length;n++){
 const m=materials.find(m=>m.tier===4&&m.trait===effects[n])
 const recipe={slot:0,tier:1,materials:[m.id,5]}
 const k=forge(s,recipe,()=>.01)
 assert.equal(gear[k].tier,4)
 assert.equal(gear[k].inherited[0].name,effects[n].name)
 assert.equal(gear[k].effect.name,effects[0].name)
 assert.equal(gear[k].materials.length,2)
}
for(let j=0;j<4;j++){
 const m=bossMaterial(j),k=forge(s,{slot:0,materials:[m.id,0]},()=>.01)
 assert.equal(gear[k].tier,5)
 assert.ok(dress(s,0,k))
 const a=stats(0,s.equipment[0]),enemy={hp:20,max:100}
 a.max=a.hp;a.hp=1
 const n=onStrike(a,enemy,100)
 if(j===0)assert.equal(enemy.chill,2)
 if(j===1)assert.equal(n,150)
 if(j===2)assert.equal(damageTaken(a,100),57)
 if(j===3){for(let i=0;i<2;i++)assert.equal(onStrike(a,enemy,100),100);assert.equal(onStrike(a,enemy,100),100+a.atk)}
}
const saved=structuredClone(gear);hydrate(JSON.parse(JSON.stringify(s)));assert.deepEqual(saved,gear)
console.log('1,000 drop rolls, boss cap, 252 combinations, 5 grades, 7 legendary and 4 exclusive traits verified')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true})
 p.setDefaultTimeout(6500)
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v2')))
 const tap=selector=>p.locator(selector).last().tap(),act=id=>tap('[data-act="'+id+'"]')
 const shot=async name=>{await p.waitForTimeout(350);await p.screenshot({path:'.work/'+name+'9.jpg',quality:97})}
 const close=()=>act('close')
 try{
  await p.addInitScript(()=>{
   const key='scourge.lords.three.demo.v2'
   if(sessionStorage.seed){localStorage.setItem(key,sessionStorage.seed);sessionStorage.removeItem('seed')}
  })
  await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2]||'天灾领主-3D试玩.html')).href)
  const initial=await read()
  assert.ok(initial.placed.every(b=>b.key!=='smith'))
  assert.equal(await p.locator('[data-act=forge]').count(),1)
  await tap('#builder');assert.doesNotMatch(await p.locator('#build').innerText(),/工坊/);await shot('build')
  await tap('.drawer-end')
  const testState=structuredClone(initial)
  testState.heroes=[0,1,2,3];testState.team=[0,1,2];testState.stars=[3,1,1,1];testState.levels=[4,2,2,1]
  testState.copies=[1,0,0,0];testState.xp=80;testState.step=4;testState.res=[810,230,420,330]
  for(const id of [0,1,2,5,9,10,12,40])testState.cores[id]=3
  await p.evaluate(s=>sessionStorage.seed=JSON.stringify(s),testState);await p.reload()
  await act('start');await shot('boss');await close()
  await act('forge')
  assert.doesNotMatch(await p.locator('#card').innerText(),/Lv\.|升级|维修|英雄/)
  assert.equal(await p.locator('[data-act^="tier:"],[data-act^="owner:"]').count(),0)
  for(const i of [40,12,10])await act('core:'+i)
  const title=await p.locator('.recipe').innerText()
  assert.match(title,/专属/);assert.match(title,/攻击 \+35/);assert.match(title,/攻速 \+30%/)
  assert.equal(await p.locator('.enchant').count(),2)
  await shot('forge')
  for(let i=2;i>=0;i--)await act('omit:'+i)
  for(const i of [10,12,40])await act('core:'+i)
  assert.equal(await p.locator('.recipe').innerText(),title)
  await p.setViewportSize({width:320,height:568});await shot('mini')
  assert.ok(await p.locator('#card').evaluate(el=>el.clientWidth===el.scrollWidth))
  await p.setViewportSize({width:390,height:844})
  await act('make');await p.waitForTimeout(450);await shot('reward')
  const affixes=await p.locator('.enchant').allInnerTexts()
  assert.equal(affixes.length,3)
  const after=await read()
  assert.equal(after.cores[40],2);assert.equal(after.cores[10],2);assert.equal(after.cores[12],2)
  await act('again')
  await act('kind:1');await act('core:9');await act('make');await act('again')
  await act('kind:2');await act('core:5');await act('make');await close()
  await p.reload();await act('heroes');await act('slot:0')
  assert.deepEqual(await p.locator('.enchant').allInnerTexts(),affixes)
  await act('wear:0')
  for(const n of [1,2]){await act('slot:'+n);await act('wear:'+n)}
  await shot('hero');await act('slot:0');await shot('wardrobe')
  await act('strip:0');assert.equal((await read()).equipment[0][0],-1)
  await act('slot:0');await act('wear:0');await close();await shot('hud')
  await act('start');await act('fight')
  await p.evaluate(()=>{Math.random=()=>.06})
  await act('speed');await act('speed')
  await p.locator('#card [data-act=next]').waitFor({timeout:65000})
  await shot('report')
  const post=await read()
  assert.ok(post.report.win)
  assert.equal(post.report.rareId,40)
  assert.equal(post.cores[40]+post.drops.filter(d=>d.k===40).reduce((n,d)=>n+d.n,0),3)
  assert.match(await p.locator('#card').innerText(),/霜狼王牙/)
  await act('next');await p.reload()
  if((await read()).drops.some(d=>d.k===40)){
   await tap('.rareDrop')
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v2')).cores[40]===3)
  }
  assert.equal((await read()).cores[40],3)
  const pending=structuredClone(post)
  pending.drops=[{week:pending.week,x:0,z:10,k:40,n:1,xp:50}]
  pending.cores[40]=2;pending.report.loot[40]=0;pending.positions={};pending.team=[0]
  await p.evaluate(s=>sessionStorage.seed=JSON.stringify(s),pending)
  await p.reload()
  assert.match(await p.locator('#card').innerText(),/待拾取/)
  await act('next');await p.reload()
  assert.equal((await read()).cores[40],2)
  await shot('ground')
  await tap('.rareDrop')
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v2')).cores[40]===3,null,{timeout:12000})
  await p.reload()
  assert.equal((await read()).drops.length,0)
  assert.equal((await read()).cores[40],3)
  assert.deepEqual(errors,[])
  console.log('No building, mixed grades, wear/strip, reload, battle, guaranteed test roll and post-battle pickup passed')
 }catch(e){console.error(e);await shot('oops');process.exitCode=1}finally{await browser.close()}
})()
