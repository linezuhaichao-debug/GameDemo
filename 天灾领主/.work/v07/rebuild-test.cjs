const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(12500)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')))
 const tap=s=>p.locator(s).last().tap(),act=id=>tap('[data-act="'+id+'"]')
 try{
  await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2]||'天灾领主-3D试玩.html')).href)
  await p.addInitScript(()=>{
   if(sessionStorage.seeded)return
   sessionStorage.seeded='yes'
   const k='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(k))
   for(const b of s.placed)b.hp=0
   s.res=[20,0,0,0];s.rate=2
   localStorage.setItem(k,JSON.stringify(s))
  })
  await p.reload()
  const lost=await read()
  assert.deepEqual(lost.placed.map(b=>b.key),['castle','smith']);assert.equal(lost.placed[1].hp,0)
  assert.equal(lost.people,0);assert.deepEqual(lost.jobs,[0,0,0]);assert.equal(lost.rate,1)
  await tap('#goal');await act('placeit')
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')).placed.at(-1).wait===0)
  const built=await read()
  assert.equal(built.placed.at(-1).key,'home');assert.equal(built.res[0],0)
  await tap('.westGate')
  assert.equal((await read()).queue,3);assert.equal((await read()).people,0)
  assert.match(await p.locator('#toast').innerText(),/接纳需要/)
  await tap('footer [data-act=recruit]')
  assert.ok(await p.locator('#card [data-act=welcome]').isDisabled())
  await tap('#card .close')
  await p.evaluate(()=>sessionStorage.extra='yes')
  await p.addInitScript(()=>{
   if(!sessionStorage.extra)return
   sessionStorage.removeItem('extra')
   const k='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(k))
   s.res=[20,0,0,0];localStorage.setItem(k,JSON.stringify(s))
  })
  await p.reload();await tap('.westGate')
  const paid=await read()
  assert.equal(paid.people,1);assert.equal(paid.queue,2);assert.equal(paid.res[0],0)
  await tap('footer [data-act=forge]');assert.equal(await p.locator('#card [data-act="place:smith"]').count(),0);assert.match(await p.locator('#card').innerText(),/维修工坊/)
  assert.deepEqual(errors,[])
  console.log('All dwellings lost, reset jobs, starter house, refused free entry, city recovered with a paid settler.')
 }catch(e){console.error(e);await p.screenshot({path:'.work/rebuildFail.jpg'});process.exitCode=1}finally{await b.close()}
})()
