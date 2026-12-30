const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright')
const mod={exports:{}}
const code=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'armory.js')],bundle:true,write:false,platform:'node',format:'cjs'})
new Function('module',code.outputFiles[0].text)(mod)
const {gear,gearId,stats,canForge,forge,dress,loadout}=mod.exports
const shop=s=>s.placed.find(b=>b.key==='smith')
{
 const s={res:[500,0,500,500],bag:gear.map(()=>0),cores:[9,1,3,1],heroes:[0,1,2,3],equipment:loadout(),placed:[{key:'smith',hp:100,lv:1,wait:0}]}
 const {hydrate,preview,effects}=mod.exports
 hydrate(s)
 assert.equal(gear.length,384)
 for(const [i,g] of gear.entries())assert.equal(gearId(g.base,g.core,g.tier,g.owner),i)
 const r={slot:0,tier:5,owner:2,materials:[0,0,1]}
 assert.equal(forge(s,r),null)
 shop(s).lv=5
 shop(s).wait=2;assert.equal(forge(s,r),null);assert.equal(canForge(s,{...r,tier:4}),true)
 shop(s).wait=0;shop(s).hp=0;assert.equal(forge(s,r),null)
 shop(s).hp=100
 for(const bad of [[],[1,1],[0,1,2,3],[4]]){
  assert.equal(forge(s,{...r,materials:bad}),null)
 }
 assert.deepEqual(s.cores,[9,1,3,1]);assert.deepEqual(s.res,[500,0,500,500])
 assert.deepEqual(preview(r).stat,{atk:28,hp:70,splash:.12})
 const k=forge(s,r,()=>0)
 assert.equal(k,384)
 assert.deepEqual(s.cores,[7,0,3,1]);assert.deepEqual(s.res,[402,0,460,480])
 assert.equal(dress(s,0,k),false);assert.equal(dress(s,2,k),true)
 const a=stats(2,s.equipment[2])
 assert.equal(a.splash,.44);assert.equal(a.atk,57);assert.equal(a.hp,260)
 s.cores[1]=20;s.cores[0]=30;s.res=[5000,0,5000,5000]
 for(let i=1;i<effects.length;i++){
  const id=forge(s,r,()=>(i+.2)/effects.length)
  assert.equal(gear[id].effect.name,effects[i].name)
  assert.equal(dress(s,2,id),true)
  const b=stats(2,s.equipment[2])
  const field=['splash','reflect','speed','guard','range','cool','push'][i]
  assert.notEqual(b[field],a[field])
 }
 const before=structuredClone(gear)
 r.materials.length=0
 hydrate(JSON.parse(JSON.stringify(s)));assert.deepEqual(gear,before)
 console.log('Legacy IDs, recipe costs, stacking, every rolled effect, owner restrictions and reload passed')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(8500)
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')))
 const tap=s=>p.locator(s).last().tap(),act=id=>tap('[data-act="'+id+'"]')
 const shot=name=>p.screenshot({path:'.work/'+name+'.jpg',quality:97})
 const load=async s=>{await p.evaluate(s=>sessionStorage.setItem('shopTest',JSON.stringify(s)),s);await p.reload()}
 const inspect=async()=>{await tap('#builder');await tap('#s-smith')}
 const close=()=>tap('#card .close')
 try{
  await p.addInitScript(()=>{
   const data=sessionStorage.getItem('shopTest')
   if(data){localStorage.setItem('scourge.lords.three.demo.v1',data);sessionStorage.removeItem('shopTest')}
  })
  await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2]||'天灾领主-3D试玩.html')).href)
  const initial=await read()
  await inspect();await shot('manage7')
  assert.equal(await p.locator('[data-act=demolish]').count(),0)
  assert.match(await p.locator('#card').innerText(),/解锁精良/)
  await close()
  const legacy=structuredClone(initial)
  legacy.bag=Array(48).fill(0);legacy.bag[12]=1;legacy.equipment[0][0]=12
  legacy.heroes=[0,1];legacy.team=[0,1];legacy.stars=[1,1,0,0];legacy.step=4
  Object.assign(shop(legacy),{lv:2,hp:183})
  legacy.placed.push({key:'smith',i:2,j:1,id:legacy.next++,lv:3,hp:244,wait:0,fixed:false})
  await load(legacy)
  const migrated=await read()
  assert.equal(migrated.placed.filter(t=>t.key==='smith').length,1)
  assert.equal(shop(migrated).lv,3);assert.equal(shop(migrated).i,2)
  assert.equal(migrated.equipment[0][0],12);assert.equal(migrated.bag[12],1)
  assert.equal(migrated.bag.length,384)
  assert.deepEqual(migrated.res,[410,175,240,162])
  await p.reload();assert.deepEqual((await read()).res,migrated.res)
  console.log('Duplicate workshops consolidated, costs returned once and legacy equipment retained')
  const fresh=structuredClone(initial)
  Object.assign(fresh,{heroes:[0,1],stars:[1,1,0,0],team:[0,1],cores:[8,8,8,8],res:[1800,980,1600,1300],step:4})
  await load(fresh)
  await act('speed');await act('speed')
  for(let level=1;level<=5;level++){
   await inspect()
   assert.match(await p.locator('#panelname').innerText(),new RegExp('Lv.'+level))
   if(level===5)assert.equal(await p.locator('#card [data-act=upgrade]').count(),0)
   await close();await tap('footer [data-act=forge]');await act('tier:'+level)
   if(level<5)assert.equal(await p.locator('[data-act="tier:'+(level+1)+'"]').isDisabled(),true)
   await act('core:0');await act('core:1');await act('core:2')
   assert.ok(await p.locator('[data-act="core:3"]').isDisabled())
   await act('omit:1');await act('core:3')
   if(level===5)await shot('personal7')
   const id=383+level
   await act('make')
   const current=await read()
   assert.equal(current.bag[id],1)
   assert.equal(current.crafted.at(-1).tier,level)
   assert.deepEqual(current.crafted.at(-1).materials,[0,2,3])
   const effect=await p.locator('.enchant b').innerText()
   await close()
   if(level<5){
    await inspect();await act('upgrade')
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')).placed.find(b=>b.key==='smith').wait===0)
   }else{
    await act('heroes');await act('slot:0');await act('wear:'+id)
    assert.equal((await read()).equipment[0][0],id)
    await p.reload();await act('heroes');await act('slot:0')
    assert.equal(await p.locator('.enchant b').first().innerText(),effect)
    await act('strip:0');assert.equal((await read()).equipment[0][0],-1)
    await act('detail:1');await act('slot:0')
    assert.equal(await p.locator('[data-act="wear:'+id+'"]').count(),0)
    await p.setViewportSize({width:320,height:568});await shot('small7')
    assert.ok(await p.locator('#card').evaluate(c=>c.scrollWidth<=c.clientWidth+1))
    await p.setViewportSize({width:390,height:844})
    await tap('.backHero');await act('detail:0');await act('slot:0');await act('wear:'+id)
   }
  }
  console.log('Reached workshop level 5, forged all tiers, equipped and checked hero lock')
  const siege=await read()
  Object.assign(siege,{team:[],weather:1,week:5,used:[1],time:0})
  Object.assign(shop(siege),{hp:6,i:1,j:3})
  siege.cleared.push('1,3')
  await load(siege)
  await tap('#start');await act('fight');await act('speed');await act('speed')
  await p.locator('#card [data-act="next"]').waitFor({timeout:50000})
  const after=await read()
  assert.equal(shop(after).hp,0);assert.equal(shop(after).lv,5)
  assert.ok(!after.report.destroyed.includes('smith'))
  assert.match(await p.locator('#card').innerText(),/工坊停工/)
  await act('next');await p.reload()
  assert.equal(shop(await read()).hp,0)
  await shot('repairMap7')
  await tap('footer [data-act=forge]');await shot('offline7')
  assert.equal(await p.locator('#card [data-act="make"]').count(),0)
  await shot('repair7')
  await act('repair:9')
  const fixed=await read()
  assert.equal(shop(fixed).hp,366);assert.equal(shop(fixed).lv,5)
  assert.equal(shop(fixed).i,1);assert.equal(shop(fixed).j,3)
  assert.ok(fixed.res[2]<after.res[2]);assert.equal(fixed.equipment[0][0],388)
  await tap('footer [data-act=forge]');await act('tier:5');await act('core:0');await act('make')
  assert.equal((await read()).bag[389],1)
  assert.deepEqual(errors,[])
  console.log('Workshop survived siege, reload and full repair, forged exclusive equipment again')
 }catch(e){console.error(e);console.log((await p.locator('#card').innerText({timeout:300}).catch(()=>'' )).slice(0,240));await shot('shopFail7');process.exitCode=1}finally{await b.close()}
})()
