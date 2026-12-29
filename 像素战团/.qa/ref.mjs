import {chromium} from 'playwright-core';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:425,height:840},isMobile:true,hasTouch:true});
 await p.goto('https://play.taptap.com/g/yxjaad-age-of-war',{waitUntil:'domcontentloaded',timeout:30000});
 await p.waitForTimeout(8000);
 console.log(await p.evaluate(()=>document.body.innerText.slice(0,480)));
 console.log(await p.evaluate(()=>{let c=document.createElement('canvas'), gl=c.getContext('webgl2');return String(gl.getParameter(gl.RENDERER))+' '+String(typeof gl.createVertexArray)}));
 await p.screenshot({path:'ref-chrome.png',timeout:8000});
 const play=p.getByText('Play',{exact:true}).filter({visible:true}).first();
 if(await play.count())await play.click({timeout:4000}).catch(()=>{});
 else await p.touchscreen.tap(212,440);
 await p.waitForTimeout(11000);
 await p.screenshot({path:'ref-play.png',timeout:8000});
  for(const [x,y] of [[195,375],[218,331],[217,234]]) {
   await p.touchscreen.tap(x,y);await p.waitForTimeout(2900);
   await p.screenshot({path:'ref-'+y+'.png'});
 }
}finally{await b.close()}
