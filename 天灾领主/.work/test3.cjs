const {chromium}=require('playwright'),path=require('path'),assert=require('assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try {
 const p=await b.newPage({viewport:{width:1366,height:790},reducedMotion:'reduce'})
 const err=[]
 p.on('pageerror',e=>{console.log(e);err.push(String(e))});p.on('request',r=>{if(r.url().startsWith('http'))err.push(r.url())})
 p.setDefaultTimeout(2400)
 const url=require('url').pathToFileURL(path.resolve('天灾领主.html')).href
 await p.goto(url)
 const click=s=>p.locator(s).click(),act=(k,i)=>click('[data-action="'+k+'"]'+(i===undefined?'':'[data-n="'+i+'"]')),next=()=>click('#advance'),st=()=>p.evaluate(()=>state)
 for(let i=1;i<=4;i++){
  await click('[data-tier-choice="'+i+'"]')
  await click('[data-place="'+(i-1)+'"]')
  assert.equal(await p.locator('#atlas').getAttribute('data-tier'),''+i)
 }
 await click('.cover [data-sim]')
 await click('[data-focus="3"]');await act('build')
 await act('craft',0);await act('people')
 await next()
 assert.deepEqual((await st()).lv,[1,1,1,2])
 await next();await next()
 await act('craft',1);await act('hero',2);await act('hero',0);await act('push')
 assert.equal(await p.evaluate(()=>resolveFight(state).hp),46)
 await next();assert(await p.locator('#advance').isDisabled())
 await act('convert',0);await next()
 const w2=await st()
 console.log('W2',w2)
 assert.equal(w2.land,1);assert.equal(w2.gold,120);assert.equal(w2.week,2)
 await p.reload();await click('.cover [data-sim]');assert.deepEqual(await st(),w2)
 await click('#chronicle');await click('#advance')
 await click('.gains');await click('#chronicle')
 await click('#dismiss')
 for(let i=0;i<4;i++){
  await click('[data-weather="'+i+'"]')
  await click('#forecast button');assert.equal((await st()).id,i)
  await next();await next();await next();await next();assert.equal((await st()).report.win,false)
  await next();await p.keyboard.press('Escape')
 }
 await click('.cover [data-sim]');assert.deepEqual(await st(),w2)
 await act('build');await next()
 assert.equal((await st()).lv[0],2)
 await click('#undo');assert.equal((await st()).task,0)
 await next();await p.screenshot({path:'.work/week2.jpg',quality:90})
 let history=await p.evaluate(()=>{
 const log=[]
 function order(k,n){const a=document.querySelector('#board [data-action="'+k+'"]'+(n===undefined?'':'[data-n="'+n+'"]'));if(a&&!a.disabled){a.click();return true}}
 while(state.week<20){
 const s=state
 if(s.turn<3){
   for(let i of [1,0,3,2]){
    if(!affordable(s,i)){document.querySelector('[data-focus="'+i+'"]').click();order('build');break}
   }
   if(s.gold>=130)order('craft',0);if(s.week>=10)order('dock')
   if(s.mat<65)order('tax',3)
   else order('tax',1)
   document.querySelector('#advance').click()
 }else if(!s.report){
  order('craft',1)
  const team=[calamities[s.id].types[0],3]
  for(let i of [...s.party])if(!team.includes(i))order('hero',i)
  for(let i of team)if(!s.party.includes(i))order('hero',i)
  order('push')
  document.querySelector('#advance').click()
 }else{
  log.push([s.week,s.lv.join(''),s.land,s.id,s.gold,s.mat,s.report.hp])
  if(s.report.choice===null&&s.report.choices.length)document.querySelector('#results [data-action="convert"]').click()
  document.querySelector('#advance').click()
 }
 }
 return log
 })
 console.table(history)
 const final=await st();assert.equal(final.lv[0],4);assert.equal(final.dock,4);assert.equal(final.land,6);assert.equal(final.owned.length,4)
 assert.equal(final.record.length,19)
 for(let i of [0,4])assert.equal(new Set(final.record.slice(i,i+4).map(r=>r.weather)).size,4)
 for(let i=1;i<final.record.length;i++)assert.notEqual(final.record[i].weather,final.record[i-1].weather)
 await p.reload();await click('.top [data-sim]');assert.deepEqual(await st(),final)
 await p.screenshot({path:'.work/king.jpg',quality:91})
 for(let [width,height] of [[320,600],[360,640],[390,844],[550,900],[768,1024],[820,900],[900,800],[1150,800],[1600,900]]){
 await p.setViewportSize({width,height})
 const overflow=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,dlg.scrollWidth-dlg.clientWidth])
 console.log(width,overflow)
 assert(overflow.every(n=>n<=1))
 }
 console.log('errors',err)
 assert.deepEqual(err,[])
}finally{await b.close()}
})()
