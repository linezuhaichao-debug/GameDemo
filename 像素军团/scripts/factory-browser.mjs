// 只通过界面发令；inspect 仅用于读取战场快照和断言。
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const campaign=process.argv.includes('--campaign'),chain=campaign||process.argv.includes('--opening'),width=chain?390:320,height=chain?844:568;
const game=new URL('../'+(campaign?'像素军团-九关战役.html':chain?'像素军团-开场三关联玩.html':'像素军团-03指挥车亲征.html'),import.meta.url);
const dir=process.env.QA_DIR?new URL('file:///'+process.env.QA_DIR+'/'):new URL('../.qa/',import.meta.url);
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,locale:'zh-CN'});
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
const snap=()=>p.evaluate(()=>window.legion());
const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:35000,polling:90});
const shot=name=>p.screenshot({path:fileURLToPath(new URL(`tf03-${width}-${name}.png`,dir))});
const tap=selector=>p.locator(selector).tap({timeout:16000});
const act=key=>tap(`[data-action="${key}"]:visible`);
const target=key=>tap(`#factory-target[data-key="${key}"]:enabled`);
try{
  await p.goto(game.href+'?inspect');
  await wait(()=>window.legion?.().loadMs);
  if(chain){
    await wait(()=>legion().node==='TF01');assert.equal((await snap()).blue,1);
    for(const [i,side] of [...'00000'].entries()){
      await tap('[data-key="gate-'+i+'-'+side+'"]');
      await wait(i=>legion().muster.history.length>i,i);
      await p.waitForTimeout(1250);
    }
    await tap('.wall-hp');await wait(()=>legion().node==='TF02');
    const end=(await snap()).state;
    assert.ok(end.flags.MUSTER_CLEAR&&!end.nodes.DEPOT.cleared&&end.lastReport.firstClear);
    assert.deepEqual(end.wallet,{alloy:140,energy:75});
    console.log('TF01',end.lastReport.duration,end.wallet);
    await shot('snow');
    await wait(()=>legion().snow?.cards.length&&legion().elapsed>3);
    const {x,y}=(await snap()).snow.cards[0].screen;
    await p.touchscreen.tap(x,y);
    await tap('#targets [data-key="core"]');
    await wait(()=>legion().node==='TF03');
    const snow=(await snap()).state;
    assert.ok(snow.lastReport.win&&snow.flags.SNOW_CLEAR&&!snow.nodes.DEPOT.cleared);
    console.log('TF02',snow.lastReport.duration,snow.wallet);
  }else{
    assert.equal((await snap()).node,'TF03');
    await act('pause');await act('retreat');await act('abandon');await act('retry');
    await p.reload();await wait(()=>window.legion?.().node==='TF03');
  }
  assert.equal(await p.locator('#tabs').isVisible(),false);
  assert.deepEqual((await snap()).state.wallet,{alloy:180,energy:95});
  await wait(()=>legion().factory?.cleared===0);await shot('start');
  const start=await snap();
  assert.equal(start.blue,1);assert.ok(start.units.find(u=>u.team==='blue').commander);
  assert.equal(start.factory.peak,1);assert.equal(start.state.army.length,6);
  for(let j=1;j<=3;j++){
    if(j===1){const {x,y}=(await snap()).factory.barriers[0].screen;await p.touchscreen.tap(x,y);}
    else await target('barrier-'+j);
    await wait(n=>legion().factory.cleared===n,j);
    console.log(width,'拆障',j,(await snap()).elapsed);
    if(j<=2){
      if(j===1){await wait(()=>legion().factory.splashHits>0);await p.waitForTimeout(130);await shot('blast');}
      await wait(n=>legion().factory.cards.some(c=>c.id==='patrol-'+n),j-1);
      await p.waitForTimeout(180);await shot('card-'+j);
      const card=(await snap()).factory.cards[0];
      assert.equal(card.type,j===1?'rifle':'scout');
      if(chain){
        // 行军点在卡片后方，确认不点卡也能在经过时领取。
        const {x,y}=card.screen;
        await p.touchscreen.tap(x+11,y-43);
      }else await p.touchscreen.tap(card.screen.x,card.screen.y);
      await wait(n=>legion().factory.cardUnits===n,j===1?4:6);
      if(j===1){assert.equal((await snap()).blue,5);await shot('first-reinforcement');}
    }
  }
  await target('workshop');await target('build:workshop');
  await wait(()=>legion().factory.sites[0].state==='running');
  if(chain)await wait(()=>legion().factory.permit);
  await target('training');await wait(()=>legion().factory.sites[1].state==='liberated');
  const a=await snap();assert.equal(a.factory.permit,chain);
  await act('pause');const t=(await snap()).elapsed;await p.waitForTimeout(350);assert.equal((await snap()).elapsed,t);await act('resume');
  await target('build:training');await target('core');
  await wait(()=>{const f=legion().factory;return f.shipment&&!document.querySelector('.box-float').hidden&&legion().elapsed*30-f.shipment.start>=12;});
  await shot('gold');
  await wait(()=>legion().factory.trained>=3);await shot('assault');
  const g=await snap();console.log(width,'攻堡',g.fps,g.calls,g.triangles,g.factory.base);
  await wait(()=>legion().factory.wave===3&&legion().factory.sent>=11);await shot('wave');
  if(chain){
    const car=(await snap()).units.find(u=>u.id.startsWith('counter-')&&u.type==='scout'&&u.hp>0);
    assert.ok(car);await p.touchscreen.tap(car.screen.x,car.screen.y);
    await wait(()=>legion().target==='enemy-base');
  }
  await p.waitForFunction(()=>legion().screen==='city',null,{timeout:75000});await shot('report');
  const s=(await snap()).state;console.log(width,s.lastReport.duration,s.lastReport.factory,s.wallet);
  assert.ok(s.lastReport.win&&s.lastReport.firstClear);assert.equal(s.army.length,6);
  assert.equal(s.lastReport.originalCount,1);
  assert.ok(s.lastReport.factory.splashHits>0);assert.equal(s.lastReport.factory.cards,2);
  assert.equal(s.lastReport.temporaryUnitCount,s.lastReport.factory.trained+6);
  assert.equal(s.lastReport.factory.wave,4);assert.ok(s.lastReport.factory.waveKills>0);
  assert.deepEqual(s.wallet,{alloy:240,energy:135});await shot('city');
  assert.ok(await p.locator('#tabs').isVisible());await p.reload();await wait(()=>window.legion?.().screen==='city');
  for(const id of ['workshop','training']){await tap('#pin-'+id);await act('build');}
  await wait(()=>legion().state.buildings.training.level===1);
  assert.deepEqual((await snap()).state.wallet,{alloy:165,energy:105});
  await tap('#pin-workshop');await act('collect');const before=(await snap()).state.wallet;
  for(const id of ['rifle','scout']){
    await tap('#pin-training');await tap(`[data-action=choose][data-key=${id}]`);await act('train');
    await wait(()=>!legion().state.training);await act('close');
  }
  await p.reload();await wait(()=>window.legion?.().screen==='city');
  const base=(await snap()).state;assert.equal(base.army.length,8);
  assert.deepEqual(base.wallet,{alloy:before.alloy-45,energy:90});assert.equal(await p.locator('#power').textContent(),'511');
  await tap('#tabs [data-action=region]');await shot('region');
  if(chain){
    assert.ok(base.nodes.BRIDGE.cleared);
    if(campaign){
      await tap('#next-task');await tap('.front-row.current');await act('dispatch');
      await wait(()=>legion().node==='F04');assert.equal((await snap()).blue,8);
      await tap('#targets [data-key=core]');await wait(()=>legion().node==='F05');
      const win=(await snap()).state;
      assert.ok(win.lastReport.win&&win.frontStars[0]);
      assert.deepEqual(win.army.map(u=>u.type),base.army.map(u=>u.type));
      await p.reload();await wait(()=>window.legion?.().screen==='city');
      await tap('#tabs [data-action=region]');await shot('checkpoint');
      console.log('4-1',win.lastReport.duration,win.wallet);
    }
  }
  await tap('#pin-C4');await tap('[data-action="chapter"][data-key="0"]');
  await shot('review');await tap('[data-action="replay-trial"][data-key="2"]');
  assert.equal((await snap()).factory.boxes,0);assert.equal((await snap()).blue,1);assert.deepEqual(errors,[]);
  console.log(width,'完成回城、修复、领取、训练与重玩，浏览器错误',errors);
}catch(err){await shot('failed').catch(()=>{});console.error(errors,await p.locator('body').innerText());throw err;}
finally{await browser.close();}
