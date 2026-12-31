// 在临时浏览器上下文模拟旧进度，验证九关版独立存储、重开和刷新。
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const p=await browser.newPage({viewport:{width:390,height:844},offline:true});
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
const wait=fn=>p.waitForFunction(fn,null,{timeout:15000});
const snapshot=()=>p.evaluate(()=>legion().state);
const act=a=>p.locator('[data-action="'+a+'"]:visible').click({timeout:5000});
try{
  await p.addInitScript(()=>{
    if(!sessionStorage.getItem('initial')){
      localStorage.setItem('pixel-legion.opening.v1','old');
      localStorage.setItem('pixel-legion.tf03.v2','old');
      localStorage.setItem('unrelated','test');
      sessionStorage.setItem('initial','true');
    }
  });
  await p.goto(new URL('../像素军团-九关战役.html?inspect',import.meta.url).href);
  await wait(()=>window.legion?.().node==='TF01');
  const first=await snapshot();
  assert.equal(first.schemaVersion,3);
  assert.equal(first.active.types.length,1);
  assert.deepEqual(first.wallet,{alloy:30,energy:20});
  assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('pixel-legion.opening.v1'),
    localStorage.getItem('pixel-legion.tf03.v2'),localStorage.getItem('unrelated')]),[null,null,'test']);
  await act('pause');await act('retreat');await act('abandon');
  await wait(()=>legion().panel==='report');
  assert.equal(await p.locator('[data-action="return"]:visible').count(),0);
  await act('retry');
  await wait(()=>legion().node==='TF01'&&!legion().panel);
  await p.reload();await wait(()=>window.legion?.().node==='TF01');
  assert.equal((await snapshot()).profileId,first.profileId);
  await act('pause');await act('settings');await act('reset');await act('confirm-reset');
  await wait(()=>legion().node==='TF01'&&!legion().panel);
  assert.notEqual((await snapshot()).profileId,first.profileId);
  assert.deepEqual(errors,[]);
  console.log('旧存档清理、全新开局、撤退重试、新存档刷新与重置通过');
}finally{await browser.close();}
