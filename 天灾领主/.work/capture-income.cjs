const {chromium}=require('playwright'),path=require('path'),fs=require('fs')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,recordVideo:{dir:'.work',size:{width:780,height:1688}}})
p.on('pageerror',e=>console.log(e.message))
try{
 const vid=p.video()
 await p.goto(require('url').pathToFileURL(path.resolve('天灾领主-3D试玩.html')).href)
 await p.waitForFunction(()=>[...document.querySelectorAll('.incomeFloat')].some(el=>+el.style.opacity>.94))
 await p.waitForTimeout(380)
 await p.screenshot({path:'demo/产出飘字.jpg',quality:98})
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scourge.lords.three.demo.v1')).time>=12.2)
 await p.waitForTimeout(320)
 await p.close()
 await vid.saveAs('.work/incomeClip.webm')
 console.log('Captured')
}finally{await b.close()}
})()
