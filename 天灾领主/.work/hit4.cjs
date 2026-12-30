const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
await p.goto(require('url').pathToFileURL(require('path').resolve('天灾领主-3D试玩.html')).href)
p.on('pageerror',err=>console.log(err.message))
for(const [x,y] of [[60,456],[70,442],[62,465],[154,356],[157,361],[265,366],[270,360],[86,412]]){
console.log(x,y,await p.evaluate(([x,y])=>document.elementFromPoint(x,y).outerHTML.slice(0,70),[x,y]))
await p.touchscreen.tap(x,y)
await p.waitForTimeout(160)
console.log(await p.locator('#panelname').allTextContents())
if(await p.locator('#card .close').count())await p.locator('#card .close').tap()
}
await b.close()})()
