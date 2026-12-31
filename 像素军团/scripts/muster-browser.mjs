// 通过成品页上的触摸、鼠标和键盘可访问的按钮完成试玩。inspect 仅读取。
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const dir=process.env.QA_DIR??'.qa';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const errors=[];
async function run(width,height,path){
  const touch=width<600;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:'zh-CN'});
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  const snap=()=>p.evaluate(()=>window.legion());
  const shot=name=>p.screenshot({path:join(dir,'tf01-'+width+'-'+name+'.png')});
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:45000,polling:110});
  const tap=selector=>p.locator(selector)[touch?'tap':'click']({timeout:6000});
  const action=a=>tap('[data-action="'+a+'"]:visible');
  const point=async({x,y})=>{
    const box=await p.locator('#field').boundingBox();
    if(touch)await p.touchscreen.tap(x+box.x,y+box.y);else await p.mouse.click(x+box.x,y+box.y);
  };
  try{
    await p.goto(new URL('../像素军团-01一人成军.html?inspect',import.meta.url).href);
    await wait(()=>window.legion?.().loadMs);await shot('start');
    assert.equal((await snap()).blue,1);
    if(!touch){
      const rect=await p.locator('.gate-btn').boundingBox();
      await p.mouse.move(rect.x+22,rect.y+22);
      await p.mouse.down();await p.mouse.move(rect.x+60,rect.y+115,{steps:6});await p.mouse.up();
      assert.equal((await snap()).free,true);assert.equal((await snap()).command,'idle');
      await action('follow');await p.waitForTimeout(600);
      assert.equal((await snap()).free,false);
    }
    if(width===320){
      await p.reload();await wait(()=>window.legion?.().loadMs);assert.equal((await snap()).blue,1);
      await action('pause');await action('retreat');await action('abandon');
      await wait(()=>legion().panel==='report');await action('retry');
    }
    for(let i=0;i<5;i++){
      const gate='[data-key="gate-'+i+'-'+path[i]+'"]';
      if(i===1&&touch){
        await tap('[data-key="gate-1-'+(1-Number(path[i]))+'"]');
        await p.waitForTimeout(350);
      }
      const rect=await p.locator(gate).boundingBox();
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      await wait(i=>legion().muster.history.length>i,i);
      const a=await snap();
      assert.equal(a.muster.history[i].id,'gate-'+i+'-'+path[i]);
      console.log(width,i,a.blue,a.elapsed,a.fps,a.calls);
      await p.waitForTimeout(1550);await shot('gate'+i);
    }
    const a=await snap();assert.ok(a.muster.base>0);
    await point(a.muster.baseScreen);
    await wait(()=>legion().muster.base<2550);await shot('wall');
    await wait(()=>legion().node==='TF02');await shot('next');
    const s=(await snap()).state;
    console.log(width,s.lastReport.muster,s.lastReport.duration);
    assert.ok(s.lastReport.win&&s.lastReport.firstClear);
    assert.equal(s.army.length,6);assert.deepEqual(s.wallet,{alloy:140,energy:75});
    await p.reload();await wait(()=>window.legion?.().node==='TF02');
    assert.equal((await snap()).blue,6);assert.deepEqual(errors,[]);
  }catch(e){console.log(errors,await p.locator('body').innerText());await shot('failed');throw e;}
  finally{await p.close();}
}
try{
  await Promise.all([[390,844,'01101'],[320,568,'00000'],[1280,800,'01011']].map(args=>run(...args)));
}finally{await browser.close();}
