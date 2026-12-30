const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 for(const weather of [2,3]){
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(6000)
 let errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('url').pathToFileURL(require('path').resolve('.work/android-demo.html')).href)
 await p.addInitScript(weather=>{const k='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(k)); s.week=3;s.weather=weather; s.time=62; localStorage.setItem(k,JSON.stringify(s))},weather)
 await p.reload();await p.locator('#start').tap();await p.locator('[data-act=fight]').tap();await p.waitForTimeout(4100)
 const count=await p.locator('.hp').count()
 console.log(weather,count,errors,await p.locator('body').innerText().then(s=>s.slice(0,110)))
 assert.deepEqual(errors,[]);assert.ok(count>=2)
 await p.close()
 }
 }finally{await b.close()}
})()
