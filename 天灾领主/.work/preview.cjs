const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try {
 const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'})
 page.on('pageerror',e=>console.log('ERROR',e))
 page.on('console',m=>console.log('console',m.text()))
 await page.goto(require('url').pathToFileURL(path.resolve('天灾领主.html')).href)
 await page.evaluate(()=>document.fonts.ready)
 for(let input of process.argv.slice(2)){
 let [sw,sh,section,tag]=input.split(',')
 const width=+sw,height=+sh
 await page.setViewportSize({width,height})
 if(section==='board'||section==='results'){
 await page.locator('.cover [data-sim]').click()
 if(section==='results')for(let i=0;i<4;i++)await page.locator('#advance').click()
 }else if(section)await page.locator('#'+section).evaluate(e=>e.scrollIntoView({block:'start'}))
 else await page.evaluate(()=>scrollTo(0,0))
 await page.waitForTimeout(150)
 console.log(width,section,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.documentElement.scrollHeight]))
 await page.screenshot({path:'.work/'+(tag||section||'a')+width+'.jpg',type:'jpeg',quality:91})
 if(await page.locator('dialog[open]').count())await page.keyboard.press('Escape')
 }
 } finally {await browser.close()}
})()
