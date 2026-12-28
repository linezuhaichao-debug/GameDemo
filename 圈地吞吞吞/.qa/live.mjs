import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

await mkdir('.qa',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const routes=['/','/?stats=1'];
for(const [width,height,label] of [[390,844,'mobile'],[320,568,'small-mobile'],[430,932,'portrait'],[900,720,'desktop']]){
  for(const route of routes.slice(0,1)){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const faults=[];page.on('pageerror',e=>faults.push(e.message));
    page.on('console',m=>{if(m.type()==='error')faults.push(m.text());});
    await page.goto('http://127.0.0.1:4174'+route,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>!document.querySelector('#play').disabled);
    const start=await page.evaluate(()=>({font:document.fonts.check('400 22px Playful','圈地吞'),width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,play:document.querySelector('#play').getBoundingClientRect().toJSON()}));
    await page.screenshot({path:`.qa/${label}-title.png`});
    await page.locator('#play').click();
    const idle=await page.evaluate(()=>window.gameStats());
    const ms=await page.evaluate(()=>performance.now());
    await page.waitForFunction(()=>gameStats().loops[0]===1,{timeout:15000});
    const afterCapture=await page.evaluate(()=>window.gameStats());
    await page.screenshot({path:`.qa/${label}-capture.png`});
    if(width===390){
      // 模拟触摸手指拖到画面上缘。Pointer Events 设置由页面实际按钮接管测试。
      await page.mouse.move(width*.52,height*.58);await page.mouse.down();
      await page.mouse.move(width*.58,height*.51,{steps:5});
      await page.waitForTimeout(150);
      const touch=await page.evaluate(()=>gameStats());await page.mouse.up();
      console.log(JSON.stringify({label,start,idle,afterCapture,touch,faults,bootMs:Math.round(ms)},null,2));
    }else console.log(JSON.stringify({label,start,idle,afterCapture,faults}));
    await page.close();
  }
}
// Native file:// acceptance: import map, inline app CSS and all three base64 WOFF2 fonts.
const offline=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const fileErrors=[];offline.on('pageerror',e=>fileErrors.push(e.message));
await offline.goto(new URL(`file://${process.cwd().replaceAll('\\','/')}/dist/index.html?stats=1`).href);
await offline.waitForFunction(()=>!document.querySelector('#play').disabled);
await offline.locator('#play').click();await offline.waitForFunction(()=>gameStats().loops[0]===1,{timeout:15000});
console.log(JSON.stringify({mode:'file://',font:await offline.evaluate(()=>document.fonts.check('400 22px Playful','圈地吞')),stats:await offline.evaluate(()=>gameStats()),fileErrors}));
await offline.screenshot({path:'.qa/offline.png'});
await offline.close();await browser.close();
