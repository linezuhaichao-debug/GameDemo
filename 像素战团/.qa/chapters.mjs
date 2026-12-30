import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const browser = await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:360,height:720},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  const tap=selector=>page.locator(selector).tap({timeout:5000});
  const snap=()=>page.evaluate(()=>window.brigade());
  const shot=label=>page.screenshot({path:join(tmpdir(),`brigade-${label}.png`)});
  // Speed up the clock without changing simulation state or dispatching internal orders.
  await page.addInitScript(()=>{
    const frame=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>frame(t=>fn(t*10));
  });
  await page.goto(new URL('../dist/index.html?inspect',import.meta.url).href);
  for(let i=0;i<12;i++){
    if(i%3===0)await page.locator('#chapters button').nth(i/3).tap();
    await tap(`[data-level="${i}"]`);
    assert.equal((await snap()).level,i);
    assert.equal(await page.locator('#levels button:visible').count(),3);
    if(i===8)await shot('select');
    await tap('#launch');
    assert.equal((await snap()).mode,'play');
    if([4,8,11].includes(i))await shot(i+1);
    await tap('#pause');await tap('#back');
  }
  console.log('12 maps launch and return');
  await page.locator('#chapters button').nth(1).tap();await tap('#launch');
  let sent=-1;
  for(let i=0;i<600;i++){
    const s=await snap();
    if(s.mode==='victory'||s.mode==='defeat')break;
    if(s.mode==='play'){
      const cp=s.points.find(c=>!c.captured);
      if(cp&&sent!==cp.id){
        const p=s.edge?.flag===cp.id?s.edge:cp.screen;
        await page.touchscreen.tap(p.x,p.y);
        if((await snap()).order==='move')sent=cp.id;
      }
      if(await page.locator('#reinforce[data-ready=true]').count())await tap('#reinforce');
    }
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  }
  const end=await snap();
  console.log(end.mode,end.seconds,end.captures,errors);
  assert.equal(end.mode,'victory');assert.equal(end.captures,3);
  await tap('#primary');assert.equal((await snap()).level,4);
  await page.reload();await page.locator('#chapters button').nth(1).tap();
  assert.equal(await page.locator('[data-level="3"].cleared').count(),1);
  await page.locator('#chapters button').nth(2).tap();await tap('#launch');
  await page.waitForFunction(()=>window.brigade().mode==='play');
  const start=await snap(), flag=start.points[0].screen;
  const marker=start.edge??{x:flag.x,y:flag.y-43};
  await page.touchscreen.tap(marker.x,marker.y);
  assert.equal((await snap()).order,'move');
  await page.waitForFunction(()=>document.querySelector('#repair').dataset.ready==='true');
  await tap('#repair');
  assert.equal((await snap()).repairAt>0,true);
  await page.waitForFunction(()=>window.brigade().defense.nextAt!==null);
  await shot('warning');
  await page.waitForFunction(()=>window.brigade().defense.wave===1);
  await tap('#pause');await tap('#restart');
  assert.equal((await snap()).defense.wave,0);
  assert.equal((await snap()).repairAt,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
