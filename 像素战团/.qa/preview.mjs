import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const [ww=390,hh=844,mode='live']=process.argv.slice(2);
  const w=Number(ww),h=Number(hh),mobile=w/h<.8;
  const p=await b.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,locale:'zh-CN'});
  p.setDefaultTimeout(5500);
  const errors=[];
  p.on('console',m=>{ if(m.type()==='error')errors.push(m.text()); if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,1000));});
  p.on('pageerror',e=>{errors.push(e.message);console.log(String(e));});
  const addr=mode==='local'?pathToFileURL(resolve('../dist/index.html')).href:'http://127.0.0.1:8936/';
  const shot=async n=>p.screenshot({path:`${w}-${n}.png`,scale:'css'});
  const click=async selector=>{let l=p.locator(selector);if(mobile)await l.tap();else await l.click();};
  const snap=()=>p.evaluate(()=>window.brigade());
  const tap=async ({x,y})=>{const off=await p.locator('#app').boundingBox();return mobile?p.touchscreen.tap(x+off.x,y+off.y):p.mouse.click(x+off.x,y+off.y);};
  await p.goto(addr+'?inspect');await p.waitForTimeout(540);await shot('start');
  console.log('READY',await p.evaluate(()=>{let gl=document.getElementById('battlefield').getContext('webgl2');return {renderer:gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL),ready:!!window.brigade,err:document.getElementById('why').innerText}}));
  await click('#launch');await p.waitForTimeout(320);await shot('battle');
  let g=await snap();console.log({counts:[g.blue,g.red],edge:g.edge,camera:g.camera,render:g.render});
  let first=g.units.find(u=>u.team==='red');console.log('target',first.screen);await tap(first.screen);g=await snap();assert.equal(g.target,first.id);
  await p.waitForTimeout(920);await shot('fight');
  await p.waitForFunction(()=>window.brigade().supply>=50,null,{timeout:17000});await shot('ready');
  const before=await snap();await click('#reinforce');await p.waitForTimeout(260);g=await snap();console.log({fps:g.fps,elapsed:g.seconds,units:g.blue,reinforced:g.reinforcements,delta:g.blue-before.blue,calls:g.render.calls,tri:g.render.triangles});assert.equal(g.reinforcements,1);await shot('reinforced');
  await click('#pause');await shot('paused');await click('#restart');assert.equal((await snap()).reinforcements,0);
  const activeBox=await p.locator('#app').boundingBox();
  await tap({x:activeBox.width*.37,y:activeBox.height*.51});await p.waitForTimeout(120);await shot('move');assert.equal((await snap()).order,'move');
  for(let i=1;i<=2;i++){
    await click('#pause');await click('#back');await click(`[data-level="${i}"]`);await p.waitForTimeout(160);await shot('select'+i);await click('#launch');await p.waitForTimeout(200);await shot('map'+i);
    assert.equal((await snap()).level,i);
  }
  console.log('errors:',errors.length);assert.equal(errors.length,0);
}finally{await b.close();}
