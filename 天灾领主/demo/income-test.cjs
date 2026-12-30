const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright')
const {buildSync}=require('esbuild')
const api=buildSync({entryPoints:[path.resolve(__dirname,'tax.js')],bundle:true,write:false,platform:'node',format:'cjs'})
const mod={exports:{}}
new Function('module',api.outputFiles[0].text)(mod)
const {productionRates,settleSecond,loadEconomy,siteRates}=mod.exports
const town=()=>{
 const s={people:9,jobs:[4,3,2],res:[0,0,0,0],time:0,weather:0,
  placed:['castle','farm','farm','wood','mine'].map((key,id)=>({key,id,hp:100,wait:0}))}
 loadEconomy(s)
 return s
}
function tick(s){
 let result
 settleSecond(s,productionRates(s,s.rate,1),r=>result=r)
 return result
}
const totals=rows=>rows.reduce((n,r)=>(n[r.resource]+=r.count,n),[0,0,0,0])
{
 let s=town()
 assert.deepEqual(siteRates(s,0).map(w=>w.workers),[2,2])
 for(let i=0;i<4;i++)assert.equal(tick(s),undefined)
 s=JSON.parse(JSON.stringify(s))
 let rows=tick(s)
 assert.deepEqual(rows.map(r=>r.count),[6,6,6,9,4])
 assert.deepEqual(totals(rows),s.res)
 for(let i=0;i<5;i++)rows=tick(s)
 assert.deepEqual(totals(rows),[7,12,9,4])
 s=town()
 tick(s);tick(s);s.jobs[0]=1;s.time=62
 tick(s);tick(s);rows=tick(s)
 assert.deepEqual(totals(rows),s.res)
 assert.deepEqual(rows.filter(r=>r.resource===1).sort((a,b)=>a.id-b.id).map(r=>r.count),[3,2])
 s=town();s.jobs=[0,0,0];s.rate=3;s.people=20
 for(let i=0;i<5;i++)rows=tick(s)
 assert.deepEqual(totals(rows),[8,0,1,1]);assert.ok(rows.every(r=>r.id===0))
 s=town();s.placed[1].hp=0;s.jobs[0]=3
 s.placed.push({id:5,key:'wood',hp:90,wait:2})
 for(let i=0;i<5;i++)rows=tick(s)
 assert.ok(rows.every(r=>r.id!==1&&r.id!==5))
 for(let t=0;t<160;t++){
  const before=s.res.slice()
  for(let j=0;j<5;j++){
   s.rate=(t+j)%4;s.weather=t%4;s.time=60+t
   s.jobs=[(j+t)%4,(2*j+t)%4,2]
   rows=tick(s)
  }
  assert.deepEqual(totals(rows),s.res.map((n,k)=>n-before[k]))
  assert.ok(rows.every(r=>r.count>0&&Number.isInteger(r.count)))
 }
 console.log('Deposits match site labels over 160 cycles, including reassignments, taxes, disasters and reloads')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(14000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v2')))
 const shot=name=>p.screenshot({path:'.work/'+name+'.jpg',quality:97})
 const labels=p.locator('#marks .incomeFloat')
 const ready=()=>p.waitForFunction(()=>[...document.querySelectorAll('.incomeFloat')].some(el=>Number(el.style.opacity)>.95))
 async function inspect(){
  const list=await labels.evaluateAll(items=>items.map(el=>{
   const box=el.getBoundingClientRect(),img=el.querySelector('img')
   const style=getComputedStyle(el)
   const clear=style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.backgroundImage==='none'&&style.borderTopWidth==='0px'&&style.boxShadow==='none'
   return {clear,x:box.x,y:box.y,w:box.width,h:box.height,id:el.dataset.site,
   key:el.firstChild.dataset.resource,text:el.textContent,icon:img.complete&&img.naturalWidth>0}
  }))
  for(let i=0;i<list.length;i++){
   let a=list[i];assert.ok(a.clear);assert.ok(a.icon&&a.text.startsWith('+'))
   for(const v of list.slice(i+1))assert.ok(a.y+a.h<=v.y||v.y+v.h<=a.y||a.x+a.w<=v.x||v.x+v.w<=a.x)
  }
  return list
 }
 try{
  await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2]||'天灾领主-3D试玩.html')).href)
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v2')).time>=2)
  assert.equal(await labels.count(),0)
  await p.reload();await ready()
  const checkCrown=()=>p.evaluate(()=>Array.from(document.querySelectorAll('#marks .mark')).find(el=>el.textContent.includes('晨曦堡')).hidden)
  const first=await inspect()
  assert.equal(await checkCrown(),true)
  assert.deepEqual(first.map(t=>[t.id,t.key,t.text]),[['0','gold','+6'],['4','food','+6'],['5','food','+6'],['6','woodR','+9'],['7','stone','+4']])
  await p.waitForTimeout(350);await shot('income6');assert.equal(await checkCrown(),true)
  assert.ok((await inspect())[0].y<first[0].y)
  await labels.first().waitFor({state:'detached'})
  assert.equal(await checkCrown(),false)
  await p.setViewportSize({width:320,height:568})
  await p.locator('#controls [data-act=speed]').tap();await p.locator('#controls [data-act=speed]').tap()
  await ready()
  assert.equal((await inspect())[0].text,'+7')
  await shot('incomeSmall6')
  await p.locator('#start').tap();await p.locator('[data-act=fight]').tap();await p.waitForTimeout(350)
  assert.equal(await labels.count(),0)
  assert.ok((await read()).time>=10)
  assert.deepEqual(errors,[])
  console.log('Mobile icons, 5-second timer, rise, spacing, 3x speed and battle transition passed')
 }catch(e){console.error(e);await shot('incomeFail6');process.exitCode=1}finally{await b.close()}
})()
