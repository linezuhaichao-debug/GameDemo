import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url)),folder=process.env.QA_DIR??resolve(root,'.qa');await mkdir(folder,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const report=[];
  for(const [w,h] of [[320,568],[390,844],[1280,800]]){
    const phone=w/h<.79,p=await b.newPage({viewport:{width:w,height:h},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,offline:true});
    const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.goto(pathToFileURL(resolve(root,'dist/index.html')).href+'?front&inspect');
    await p.locator('.front-row.current').click();
    await p.locator('[data-action="dispatch"]').click();
    await p.waitForFunction(()=>window.legion?.().screen==='battle'&&window.legion().calls>0);
    const app=await p.locator('#app').boundingBox(),measure=async sel=>{const r=await p.locator(sel).boundingBox();assert.ok(r,'element '+sel);return r};
    const top=await measure('#objective'),mission=await measure('#mission-name'),clock=await measure('#clock'),players=await measure('.squad-line'),commands=await measure('#battle-commands'),reinforce=await measure('#reinforce');
    const mute=await measure('#mute');
    assert.ok(mission.x+mission.width+6<clock.x,'任务文字不能挤压倒计时');
    assert.ok(top.x+top.width<mute.x,'任务卡不能覆盖功能按钮');
    assert.ok(players.y+players.height<commands.y,'军团数据不能覆盖命令区');
    assert.ok(commands.y+commands.height<=app.y+app.height-4,'底部按钮不能被裁切');
    assert.ok(reinforce.width>=194&&reinforce.height>=48,'增援按钮触控面积');
    const color=await p.locator('#field').evaluate(e=>e.getContext('webgl2')?.getParameter(0x1f02));assert.ok(color,'WebGL 2');
    const snap=await p.evaluate(()=>window.legion());
    assert.equal(snap.blue,8);assert.equal(snap.supply,0);assert.ok(snap.calls>0&&snap.triangles>0);
    await p.screenshot({path:resolve(folder,`${w}-ui-final.png`)});
    report.push({width:w,height:h,top,right:app.x+app.width-reinforce.x-reinforce.width,reinforce:reinforce.width,sceneCalls:snap.calls,triangles:snap.triangles});
    assert.deepEqual(errs,[]);await p.close();
  }
  console.log(JSON.stringify({result:'PASS',report},null,2));
}finally{await b.close();}
