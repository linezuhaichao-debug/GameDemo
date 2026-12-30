
const {chromium}=require('playwright'),path=require('path'),assert=require('assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try {
 const p=await b.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce'})
 const err=[]
 p.on('pageerror',e=>{console.log(e);err.push(String(e))});p.on('request',r=>{if(r.url().startsWith('http'))err.push(r.url())})
 p.setDefaultTimeout(2400)
 await p.goto(require('url').pathToFileURL(path.resolve('天灾领主.html')).href)
 const click=s=>p.locator(s).click(),act=(k,i)=>click('[data-action="'+k+'"]'+(i===undefined?'':'[data-n="'+i+'"]')),next=()=>click('#advance'),st=()=>p.evaluate(()=>state),snap=name=>p.screenshot({path:'.work/'+name+'.jpg',quality:92})
 await p.locator('#weather').evaluate(el=>el.scrollIntoView())
 await snap('weather21')
 for(let id=0;id<4;id++){
   await click('[data-weather="'+id+'"]');await click('#try-upgrade')
   let s=await st();assert.equal(s.stock[id],2);assert.equal(s.ranks[id*2],1)
   if(id===0)await snap('facilities')
   await act('improve',id*2)
   let x=await st();assert.equal(x.stock[id],1);assert.equal(x.ranks[id*2],2)
   await click('#undo');assert.deepEqual(await st(),s)
   await act('improve',id*2+1);await act('improve',id*2)
   x=await st();assert.equal(x.stock[id],0);assert.equal(x.ranks[id*2+1],2)
   assert(await p.locator('[data-action=improve]').first().isDisabled())
   await click('[data-ore="'+(id+1)%4+'"]');assert.equal(await p.locator('#results .site-item em').first().innerText(),'未建造')
   await click('#dismiss')
 }
 assert.equal(await p.evaluate(()=>localStorage.getItem(saveKey)),null)
 const tested=await p.evaluate(()=>{
  let count=0;function ok(v,m){if(!v)throw Error(m);count++}
  for(let id=0;id<4;id++){
   for(let m=0;m<4;m++)for(let made=0;made<4;made++){
    const s=fresh(id)
    for(let k of [0,1]){
     if(m&(1<<k)){s.sites.push(2*id+k);s.ranks[2*id+k]=1}
     if(made&(1<<k))s.tools[k]=true
    }
    const start=clone(s),amt=[0,1,1,2][m&made]
    const r=s.report=resolveFight(s);ok(r.drop===amt,'drop '+id+m+made)
    if(r.choices.length)r.choice=r.choices[0]
    rollover(s)
    ok(s.stock[id]===amt,'credited');ok(s.mat===24,'no scrap')
    ok(s.sites.length===start.sites.length+(r.choice!==null?1:0),'unique');ok(s.sites.every(n=>s.ranks[n]===1),'autolevel')
   }
  }
  const s=fresh(0);s.sites=[0,1,2,3,4,5,6,7];s.stock=[20,20,20,20];s.ranks.fill(1)
  for(let i=0;i<8;i++){
   const prev=s.stock[kind(i)]
   for(let l=2;l<=5;l++){ok(!!upgradeSite(s,i),'upgrade');ok(s.ranks[i]===l,'level')}
   ok(prev-s.stock[kind(i)]===10,'price')
   ok(upgradeSite(s,i)==='','max')
  }
  ok(s.stock.every(n=>n===0),'stock')
  ok(maxHP(s)===155,'wall');ok(planPrice(s,1)===20,'build');ok(dockBill(s)[0]===460,'dock');ok(levy(s).cash===87&&levy(s).mat===10,'levy');
  s.tools=[true,true];const r=s.report=resolveFight(s)
  ok(r.rows.map(w=>w.block).join(',')==='40,40,45','battle')
  s.pop=4;rollover(s);ok(s.pop===12,'settlers')
  return count
 })
 console.log('mechanics',tested)
 await p.evaluate(()=>{
  const s=fresh(0);s.week=5;s.turn=3;s.sites=[0];s.tools=[true,true];s.report=resolveFight(s);delete s.ranks;delete s.stock;delete s.report.drop;s.report.scrap=0;
  localStorage.setItem(saveKey,JSON.stringify({data:s,history:[s]}))
 })
 await p.reload();await click('.cover [data-sim]')
 const old=await st();assert.equal(old.report.drop,1);assert.equal(old.report.win,false)
 await snap('drop21')
 await next();const fresh=await st();assert.equal(fresh.ranks[1],1);assert.equal(fresh.stock[0],1);assert.equal(fresh.stock[fresh.id],0)
 await click('#undo');assert.deepEqual(await st(),old)
 await next();await click('#facilities')
 await act('improve',1);const upgraded=await st()
 assert.equal(upgraded.ranks[1],2);assert.equal(upgraded.stock[0],0)
 await p.reload();await click('.cover [data-sim]');assert.deepEqual(await st(),upgraded)
 await click('#dismiss');await click('[data-weather="0"]');await click('#try-upgrade')
 for(const [width,height] of [[1440,900],[820,800],[768,1024],[430,932],[390,844],[375,812],[320,568]]){
  await p.setViewportSize({width,height})
  if(width===390)await snap('lab390')
  const extra=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,dlg.scrollWidth-dlg.clientWidth])
  console.log(width,extra)
  assert(extra.every(n=>n<=1))
 }
 assert.deepEqual(err,[]);console.log('materials tests passed')
}finally{await b.close()}
})()
