const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
await p.goto(require('url').pathToFileURL(require('path').resolve('天灾领主-3D试玩.html')).href)
p.on('pageerror',err=>console.log(err.message))
p.on("console",e=>console.log(e.text()));await p.evaluate(()=>{for(const type of ["pointerdown","pointerup","pointercancel","click"])document.addEventListener(type,e=>console.log(type,e.target.id,e.clientX,e.clientY,document.querySelector("#panelname")?.innerText),false)});for(const [x,y] of [[60,456],[70,442],[265,366]]){
console.log(x,y,await p.evaluate(([x,y])=>document.elementFromPoint(x,y).outerHTML.slice(0,70),[x,y]))
await p.touchscreen.tap(x,y)
await p.waitForTimeout(160)
console.log(await p.locator('#panelname').allTextContents())
if(await p.locator('#card .close').count())await p.locator('#card .close').tap()
}
await b.close()})()
