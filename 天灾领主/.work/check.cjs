const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true});
try{
const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const errors=[];const requests=[];
p.on('pageerror',e=>errors.push(String(e)));
p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())});
p.on('request',req=>{if(/https?:/.test(req.url()))requests.push(req.url())});
p.setDefaultTimeout(2300)
await p.goto(require('url').pathToFileURL(path.resolve('天灾领主.html')).href)
await p.evaluate(()=>document.fonts.ready)
const click=async s=>{await p.locator(s).click()}
const action=async k=>click('[data-key="'+k+'"]'), next=async()=>click('#advance'), st=async()=>p.evaluate(()=>state),exit=async()=>p.keyboard.press('Escape')
assert.equal(await p.evaluate(()=>[...document.links].filter(x=>x.hash&&!document.querySelector(x.hash)).length),0)
for(const id of ['weather','town','defend','season','overview']){
 await click('nav [href="#'+id+'"]');await p.waitForTimeout(40)
 assert.equal(await p.locator('nav [aria-current]').getAttribute('href'),'#'+id)
}
for(let n=0;n<4;n++){
 await click('.pin[data-place="'+n+'"]')
 assert.equal(await p.locator('#place .kicker').innerText().then(v=>v.trim()),['领主堡','民居','工坊','城门'][n])
}
for(let i=0;i<4;i++){
 const indices=[[2,0],[1,2],[0,1],[1,0]][i]
 await click('[data-weather="'+i+'"]');await click('#forecast button');
 assert.equal((await st()).id,i)
 await action('recruit');assert.equal((await st()).gold,110)
 assert(await p.locator('[data-key="recruit"]').isDisabled())
 await action('civil');await next();assert.equal((await st()).gold,140)
 await next();await next();await action('war');assert.equal((await st()).gold,220)
 await action('hero'+indices[0]);await action('hero'+indices[1]);await next()
 let r=(await st()).report;assert.equal(r.hp,26);assert.equal(r.medals,3)
 await click('#records summary');assert(await p.locator('#records p').first().isVisible())
 await click('#undo');assert.equal((await st()).turn,3);assert.equal((await st()).report,null)
 await action('hero'+indices[0]);assert.equal((await st()).gold,140)
 await click('#restart')
 await next();await next();await next();
 assert.deepEqual([(await st()).gold,(await st()).hp,(await st()).pop],[[272,100,12],[320,50,12],[275,100,6],[250,100,12]][i])
 assert(await p.locator('[data-key="civil"]').isDisabled());await next()
 assert.equal((await st()).report.win,false);
 await next();assert.equal((await st()).turn,0)
 await exit();assert(await p.evaluate(()=>document.activeElement===$('#forecast button')))
 await click('[data-sim="sunday"]')
 assert.equal((await st()).turn,3)
 assert.equal((await st()).gold,220)
 assert.equal((await st()).id,i)
 await click('#undo')
 await action('reinforce')
 await action('hero'+indices[0]);await action('hero'+indices[1]);await next()
 assert.equal((await st()).report.hp,1)
 await click('#dismiss')
 console.log('passed scenario '+i)
}
await click('.cover [data-sim]')
await action('expand');await action('recruit');await action('recruit');assert.equal((await st()).pop,20)
await action('tax0');await next();assert.equal((await st()).pop,22);assert.equal((await st()).gold,90)
await action('tax2');await next();assert.equal((await st()).pop,20);assert.equal((await st()).gold,200)
await p.selectOption('#scenario','3');assert.equal((await st()).id,3)
await click('#undo');assert.equal((await st()).pop,20)
await exit()
let id=-1
for(let i=0;i<6;i++){await click('.top-in [data-sim]');let d=(await st()).id;assert.notEqual(id,d);id=d;await exit()}
console.log('passed economy & random')
for(const [width,height] of [[320,568],[360,640],[375,812],[390,844],[430,932],[580,720],[690,720],[768,1024],[820,1024],[960,600],[1056,748],[1280,720],[1920,1080]]){
 await p.setViewportSize({width,height})
 if(width===390){
  await click('.menu');await click('nav [href="#season"]');assert.equal(await p.locator('.menu').getAttribute('aria-expanded'),'false')
  await p.focus('.menu');await p.keyboard.press('Enter');await p.keyboard.press('Escape');assert.equal(await p.locator('.menu').getAttribute('aria-expanded'),'false')
 }
 const wide=await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth))
 assert.equal(wide,0,width+' main overflow')
 await click('.cover [data-sim]');
 if(width===390){
  await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'dismiss')
 }
 let check=async(label)=>{
 const res=await p.evaluate(()=>({x:dlg.scrollWidth-dlg.clientWidth,y:Math.round($('#advance').getBoundingClientRect().bottom-innerHeight)}))
 assert(res.x<=1&&res.y<=1,JSON.stringify({label,width,res}))
 }
 await check('Mon')
 if(width===390){
  await action('recruit');await action('civil');await next();await next();await next();await action('war');await action('hero0');await action('hero3')
 }else{await p.evaluate(()=>{next();next();next()})}
 await check('Sun')
 if(width===390) await p.screenshot({path:'.work/finalSun.jpg',quality:91})
 await next();await check('Report')
 if(width===390) await p.screenshot({path:'.work/finalWin.jpg',quality:91})
 await exit()
}
console.log('passed 13 screen sizes')
console.log('Errors',errors,'Outbound requests',requests)
assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
}finally{await b.close()}
})()
