import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const folder=process.env.QA_DIR??'.qa',width=Number(process.env.WIDTH??390);
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const page=await browser.newPage({viewport:{width,height:width===320?568:width===390?844:800},hasTouch:width<600,isMobile:width<600,locale:'zh-CN'});
const errors=[];
page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text());}});
const shot=name=>page.screenshot({path:join(folder,'front-'+width+'-'+name+'.png')});
const wait=(fn,val)=>page.waitForFunction(fn,val,{polling:65,timeout:26000});
const snap=()=>page.evaluate(()=>window.legion());
const click=selector=>page.locator(selector+':visible')[width<600?'tap':'click']({timeout:4500});
const act=a=>click('[data-action="'+a+'"]');
const target=id=>click('#targets [data-key="'+id+'"]');
const speed=Number(process.env.SPEED??8);
if(speed>1)await page.addInitScript(factor=>{
  const raf=window.requestAnimationFrame.bind(window),now=Date.now.bind(Date),start=now();
  window.requestAnimationFrame=cb=>raf(t=>cb(t*factor));
  Date.now=()=>start+(now()-start)*factor;
},speed);
try{
  await page.goto(new URL('../像素军团-第4关起试玩.html?inspect',import.meta.url).href);
  await wait(()=>window.legion?.().panel==='chapter');
  await shot('intro');
  for(let n=4;n<=Number(process.env.STOP??21);n++){
    const key='F'+String(n).padStart(2,'0');
    if(n%3===1){
      if(n!==4){
        await act('return');await wait(()=>legion().screen==='city');
        await click('#tabs [data-action=region]');await shot(key+'-map');
        await click('#pin-C'+(4+Math.floor((n-4)/3)));await wait(()=>legion().panel==='chapter');
        await shot(key+'-chapter');
      }
      await click('.front-row[data-key="'+key+'"]');
      await wait(()=>legion().panel==='compose');
      if(n===4)await shot('compose');
      await act('dispatch');
    }
    await wait(key=>legion().node===key,key);
    assert.equal(await page.locator('#mission-tag').textContent(),(4+Math.floor((n-4)/3))+'-'+((n-4)%3+1));
    let a=await snap();assert.equal(a.blue,8);
    await shot(key);
    if([13,14,15].includes(n)){
      if(n===13){await target('core');assert.equal((await snap()).target,null);}
    }
    let sent='',radio=false,crossed=false;
    while(!a.panel){
      if(a.front.radio==='warning'&&!radio){
        const b=await page.locator('#targets [data-key=radio-car]').boundingBox({timeout:250}).catch(()=>null);
        if(b)await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
        await shot(key+'-radio');
        radio=true;sent='';
      }else if(a.supply>=40&&a.state.active&&await page.locator('#reinforce[aria-disabled=false]').count()){
        await act('reinforce');
      }else{
        const cp=a.points.find(c=>!c.captured);
        const gates=a.front.gates;
        const q=gates[n===17?1:0];
        if(q&&!a.front.gate&&!crossed&&!(n===21&&!a.points[0].captured)&&n!==19){
          const el=page.locator('#front-gates button[data-key="'+q.id+'"]');
          if(await el.isVisible()){
            const b=await el.boundingBox();
            await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
            crossed=true;await shot(key+'-gate');
          }
        }else if(!crossed||a.front.gate){
          const id=cp?.id??(a.front.hp>0?'core':null);
          if(id&&sent!==id&&a.front.radio!=='warning'){
            await target(id);sent=id;
          }
        }
      }
      await page.waitForTimeout(95);a=await snap();
      if(!a.state.active||a.node!==key){if(n%3===0)await wait(()=>legion().panel==='report');break;}
    }
    const s=(await snap()).state;
    console.log(n,s.lastReport?.win,s.lastReport?.duration,s.lastReport?.objectives?.front?.radio,s.wallet);
    assert.ok(s.lastReport?.win&&s.lastReport.firstClear,key);
    assert.equal(s.frontStars.length,n-3);if(n%3===0)assert.ok(s.army.every(u=>u.status==='AVAILABLE'));
    if(n%3===0)await shot(key+'-report');
  }
  await act('return');await wait(()=>legion().screen==='city');await click('#tabs [data-action=region]');await shot('map');
  await page.reload();await wait(()=>window.legion?.().panel==='chapter');await shot('reload');
  assert.equal((await snap()).state.frontStars.length,Number(process.env.STOP??21)-3);
  assert.deepEqual(errors,[]);
}catch(e){
  await shot('failed');console.log(await page.locator('body').innerText(),errors);
  throw e;
}finally{await browser.close();}
