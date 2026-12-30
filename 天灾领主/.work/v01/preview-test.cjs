const path=require('path')
;(async()=>{
 const b=await require('playwright').chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:1280,height:800}})
 try{
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(require('url').pathToFileURL(path.resolve('demo/手机预览.html')).href)
 const frame=p.frames()[1]
 await frame.locator('#social .orb').first().waitFor({timeout:8000})
 await p.waitForTimeout(500)
 await p.screenshot({path:'.work/desktopPreview.jpg',quality:96})
 await frame.locator('#goal').click()
 await frame.locator('[data-act=placeit]').click()
 await p.locator('button').first().click()
 console.log(await frame.evaluate(()=>[innerWidth,innerHeight,!!localStorage.getItem('scourge.lords.three.demo.v1')]))
 }finally{await b.close()}
})()
