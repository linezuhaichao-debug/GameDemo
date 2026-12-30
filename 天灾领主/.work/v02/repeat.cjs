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
  await tap('#builder');await tap('#s-home');await act('placeit')
  await p.addInitScript(()=>{
   if(sessionStorage.didSeed)return
   sessionStorage.didSeed="yes"
   const key='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(key))
   s.placed=s.placed.filter(t=>!(t.key==='tower'&&t.j===-1))
   const smith=s.placed.find(t=>t.key==='smith');smith.i=2;smith.j=-1
   s.placed.push({id:s.next++,i:3,j:-1,key:'tower',lv:2,wait:0,fixed:false},{id:s.next++,i:3,j:1,key:'tower',lv:1,wait:0,fixed:false})
   delete s.version;delete s.bag;delete s.equipment
   Object.assign(s,{tools:[true,false],week:5,step:7,people:16,heroes:[2],team:[],wins:3,sites:[1,1,0,1,1,0,1,0],res:[600,600,600,600]})
   localStorage.setItem(key,JSON.stringify(s))
  })
  await p.reload()
  const migrated=await state()
  assert.equal(migrated.placed.filter(t=>t.key==='tower').length,2);assert.equal(migrated.placed.find(t=>t.key==='tower').lv,2)
  assert.ok(migrated.res[0]>=645);assert.equal(migrated.tools,undefined)
  assert.equal(await p.locator('#s-tower').count(),0)
  assert.equal(migrated.placed.find(t=>t.key==='smith').i,-3)
  await shot('late3d')
  await tap('#start');await act('fight')
  await p.waitForTimeout(4200);await shot('beasts')
  await act('speed');await act('speed')
  await p.locator('#card [data-act="next"]').waitFor({timeout:85000})
  const r=(await state()).report
  console.log('repeat',r)
  assert.equal(r.win,false);assert.ok(r.damage[4]>0);assert.equal(r.ore,2);assert.deepEqual(r.options,[])
  await act('next')
  const s=await state()
  assert.equal(s.sites[0],1);assert.equal(s.stock[0],2);assert.equal(s.placed.length,13);assert.deepEqual(s.heroes,[2])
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
