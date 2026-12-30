const {chromium}=require('playwright'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
 p.on('pageerror',e=>console.log(e.message))
 try{
 await p.goto(require('url').pathToFileURL(path.resolve('天灾领主-3D试玩.html')).href)
 await p.locator('.incomeFloat').first().waitFor({timeout:11000})
 await p.waitForTimeout(480);await p.screenshot({path:'.work/income6.jpg',quality:97})
 console.log(await p.locator('.incomeFloat').allTextContents())
 await p.waitForTimeout(570);await p.screenshot({path:'.work/income6b.jpg',quality:97})
 await p.touchscreen.tap(60,456);await p.screenshot({path:'.work/income6c.jpg',quality:97})
 }finally{await b.close()}
})()
