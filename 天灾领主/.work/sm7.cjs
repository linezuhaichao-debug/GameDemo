const {chromium}=require('playwright'),path=require('path')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true})
try{
 await p.goto(require('url').pathToFileURL(path.resolve('天灾领主-3D试玩.html')).href)
 await p.locator('footer [data-act=tavern]').tap()
 await p.locator('button[data-act=draw]').tap()
 await p.locator('#card .close').tap()
 await p.locator('footer [data-act=forge]').tap()
 for(const [width,height] of [[320,568],[375,667],[360,740]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(200)
  console.log(width,await p.locator('#card').evaluate(c=>[c.scrollHeight,c.clientHeight,...[...c.children].map(el=>[el.className,el.offsetHeight,el.offsetTop])]))
  await p.screenshot({path:'.work/forge'+width+'v7.jpg',quality:96})
 }
}finally{await b.close()}
})()
