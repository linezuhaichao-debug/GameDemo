const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:360,height:800},deviceScaleFactor:1,hasTouch:true,isMobile:true})
 p.setDefaultTimeout(20000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')))
 const tap=s=>p.locator(s).last().tap(),act=id=>tap('[data-act="'+id+'"]')
 const shot=name=>p.screenshot({path:'.work/'+name+'.jpg',quality:95})
 try{
  await p.goto(require('url').pathToFileURL(path.resolve('天灾领主-3D试玩.html')).href)
  await tap('#goal');await act('placeit')
  await p.addInitScript(()=>{
   if(sessionStorage.didSeed)return
   sessionStorage.didSeed="yes"
   const key='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(key))
   Object.assign(s,{week:5,step:7,people:16,heroes:[2],team:[],wins:3,sites:[1,1,0,1,1,0,1,0],res:[600,600,600,600]})
   localStorage.setItem(key,JSON.stringify(s))
  })
  await p.reload()
  await act('forge');await act('craft:0');await act('craft:1')
  await tap('#card .close')
  await shot('late3d')
  await tap('#start');await act('fight')
  await p.waitForTimeout(4200);await shot('beasts')
  await act('speed');await act('speed')
  await p.locator('#card [data-act="next"]').waitFor({timeout:85000})
  const r=(await state()).report
  console.log('repeat',r)
  assert.equal(r.ore,2);assert.deepEqual(r.options,[])
  await act('next')
  const s=await state()
  assert.equal(s.sites[0],1);assert.equal(s.stock[0],2);assert.equal(s.placed.length,12);assert.deepEqual(s.heroes,[2])
  await tap('#lord');await tap('#card [data-act^="sites:"]');await act('sites:0')
  await shot('oreBefore')
  await act('improve:1')
  const t=await state()
  assert.equal(t.sites[1],2);assert.equal(t.stock[0],1)
  await shot('oreAfter')
  await p.reload();assert.equal((await state()).sites[1],2);assert.deepEqual(errors,[])
  console.log('upgrade OK',t.sites,t.stock)
 }catch(e){console.error(e);console.log(await p.locator('body').innerText());await shot('oops2');process.exitCode=1}finally{await b.close()}
})()
