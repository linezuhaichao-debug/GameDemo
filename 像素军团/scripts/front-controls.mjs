import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const folder=process.env.QA_DIR??'.qa';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
async function run(width,height){
  const touch=width<600;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:'zh-CN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=name=>page.screenshot({path:join(folder,'front-'+width+'-'+name+'.png')});
  const wait=fn=>page.waitForFunction(fn,null,{timeout:30000});
  const snap=()=>page.evaluate(()=>window.legion());
  const click=sel=>page.locator(sel+':visible')[touch?'tap':'click']({timeout:5000});
  const act=a=>click('[data-action="'+a+'"]');
  try{
    await page.goto(new URL('../像素军团-第4关起试玩.html?inspect',import.meta.url).href);
    await wait(()=>window.legion?.().panel==='chapter');
    await shot('chapter');
    await click('.front-row.current');await act('dispatch');
    await wait(()=>legion().elapsed>.8);await shot('battle');
    const box=await page.locator('#field').boundingBox();
    const x=box.x+box.width*.45,y=box.y+box.height*.48;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-48,y+50,{steps:7});await page.mouse.up();
    assert.ok((await snap()).free);assert.equal((await snap()).command,'idle');await act('follow');
    await act('pause');const t=(await snap()).elapsed;await page.waitForTimeout(500);
    assert.equal((await snap()).elapsed,t);
    await act('retreat');await act('abandon');await wait(()=>legion().panel==='report');
    await act('retry');await act('dispatch');await wait(()=>legion().node==='F04');
    await page.reload();await wait(()=>window.legion?.().panel==='chapter');
    const s=(await snap()).state;assert.ok(s.army.every(u=>u.status==='AVAILABLE'));
    assert.deepEqual(s.wallet,{alloy:120,energy:90});
    await act('close');await shot('map');
    assert.equal(await page.locator('#scene-labels button').count(),6);
    await click('#pin-C5');assert.equal((await snap()).panel,null);
    await click('#tabs [data-action=city]');await click('#pin-hq');await act('build');
    await wait(()=>legion().state.buildings.hq.level===2);
    await page.reload();await wait(()=>window.legion?.().panel==='chapter');
    assert.deepEqual((await snap()).state.wallet,{alloy:20,energy:40});
    await click('.front-row.current');await act('dispatch');await click('#targets [data-key=core]');
    await wait(()=>legion().node==='F05');await shot('win');
    const end=await snap();assert.ok(end.state.lastReport.win);
    console.log(width,end.fps,end.state.lastReport.duration,end.state.wallet);
    assert.deepEqual(errors,[]);
  }catch(e){await shot('fail');console.log(await page.locator('body').innerText(),errors);throw e;}
  finally{await page.close();}
}
try{await Promise.all([run(320,568),run(1280,800)]);}finally{await browser.close();}
