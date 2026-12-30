// 黑盒操作：不改钱包、战斗时间、节点、库存或存档。用同一个页面的公开触控入口。
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const folder=resolve(root,'.qa');await mkdir(folder,{recursive:true});
const width=Number(process.argv[2]||390),height=Number(process.argv[3]||844),mobile=width/height<.79;
const target=process.env.GAME_URL||pathToFileURL(resolve(root,'dist/index.html')).href;
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--mute-audio']});
const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,locale:'zh-CN'});
p.setDefaultTimeout(7500);
const errors=[];
p.on('pageerror',err=>{errors.push(err.message);console.error(err);});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600));}});
const snap=()=>p.evaluate(()=>window.legion());
const shot=async name=>{await p.waitForTimeout(210);await p.screenshot({path:resolve(folder,`${width}-${name}.png`),scale:'css'});};
const tap=async ({x,y})=>{const off=await p.locator('#app').boundingBox();return mobile?p.touchscreen.tap(x+off.x,y+off.y):p.mouse.click(x+off.x,y+off.y);};
const button=async (id,key)=>{const el=p.locator(`[data-action="${id}"]${key?`[data-key="${key}"]`:''}:visible`).last();return mobile?el.tap():el.click();};
const wait=async (fn,arg=null,timeout=8000)=>p.waitForFunction(fn,arg,{timeout,polling:120});
const targetPoint=async id=>{
  await button('target',id);
  await wait(key=>window.legion().points?.find(c=>c.id===key)?.captured,id,95000);
};
async function waitReport(id){
  await wait(()=>window.legion().panel==='report',null,115000);
  const g=await snap(),r=g.state.lastReport;console.log('结算',r.nodeId,r.win,r.duration,r.stars,r.reward,g.state.wallet);
  assert.equal(r.nodeId,id);assert.ok(r.win);assert.equal(g.state.active,null);assert.ok(g.state.army.every(u=>u.status!=='DEPLOYED'));
  assert.equal(g.state.logs.filter(e=>e.event==='settlement_complete'&&e.battleId===r.battleId).length,1);
  await shot(id+'-report');await button('return');return r;
}
async function send(id){
  await button('entity',id);await button('compose',id);await shot(`${id}-roster`);
  await button('less','rifle');await button('recommend');await button('dispatch',id);
  const active=(await snap()).state.active;assert.equal(active.nodeId,id);assert.ok(active.unitIds.length>=8);
  if(id!=='RAILYARD')await wait(n=>window.legion().node===n,id);
  return active;
}
async function recruit(key){
  await button('choose',key);await button('train',key);const busy=(await snap()).state;
  assert.ok(busy.training);assert.equal(busy.army.at(-1).status,'RESERVED');
  await wait(()=>!window.legion().state.training,null,11500);assert.equal((await snap()).state.army.at(-1).status,'AVAILABLE');
}
try{
  await p.goto(target+'?inspect');
  await p.waitForFunction(()=>window.legion?.().screen==='battle');
  await wait(()=>window.legion().loadMs>0);
  const first=await snap();assert.equal(first.node,'DEPOT');assert.equal(first.blue,6);assert.equal(first.supply,0);
  await p.evaluate(()=>{
    window.performanceLog=[];
    setInterval(()=>{const a=window.legion();if(a.panel||!a.fps)return;window.performanceLog.push([a.node||a.screen,a.fps,a.calls,a.triangles]);},750);
  });
  await shot('opening');const foe=first.units.find(u=>u.team==='red'&&u.type==='scout');
  await tap(foe.screen);await p.waitForFunction(id=>window.legion().target===id,foe.id);
  await p.waitForTimeout(820);await shot('fire');
  console.log('首局直入、6 名永久单位、点击集火通过',width,height,first.loadMs,first.calls);
  if(process.argv.includes('--full')){
    await wait(()=>window.legion().units.filter(u=>u.team==='red'&&u.hp>0).length<=2);
    await targetPoint('depot-supply');
    assert.equal((await snap()).supply,40);await button('reinforce');
    assert.equal((await snap()).supply,0);await shot('reinforced');
    await targetPoint('depot-beacon');await p.waitForTimeout(1490);await shot('recovery');
    await waitReport('DEPOT');
    const s1=await snap();assert.deepEqual(s1.state.wallet,{alloy:130,energy:80});
    assert.equal(s1.state.army.length,6);assert.equal(s1.screen,'city');await shot('city');
    await p.reload();await wait(()=>window.legion?.().panel==='continue');await shot('resume');await button('continue');
    for(const key of ['workshop','training']){await button('entity',key);await shot('build-'+key);await button('build',key);}
    await shot('construction');await wait(()=>window.legion().state.buildings.training.level===1);
    assert.deepEqual((await snap()).state.wallet,{alloy:55,energy:50});
    await button('army');await shot('training');await recruit('rifle');await recruit('scout');await button('close');
    const s2=await snap();assert.deepEqual(s2.state.wallet,{alloy:10,energy:35});assert.equal(s2.state.army.length,8);await shot('built');
    await button('region');await p.waitForTimeout(430);await shot('region');
    await button('entity','PORT');await shot('locked');assert.ok(await p.locator('#dialog [data-action=compose]').isDisabled());await button('close');
    const req=await send('BRIDGE');assert.ok(req.unitIds.includes(s2.state.army.at(-1).id));
    assert.equal((await snap()).blue,8);await targetPoint('bridge-supply');await button('reinforce');await button('target','bridge-main');
    await p.waitForTimeout(4800);await shot('bridges');await waitReport('BRIDGE');
    const a=await send('RAILYARD');assert.equal(a.power,511);await p.waitForTimeout(2200);await shot('rail');
    await button('city');assert.equal((await snap()).state.active.battleId,a.battleId);
    await waitReport('RAILYARD');assert.deepEqual((await snap()).state.wallet,{alloy:200,energy:130});
    await button('entity','hq');await button('build','hq');await wait(()=>window.legion().state.buildings.hq.level===2,null,12000);
    await button('army');await recruit('scout');await recruit('guardian');await button('close');await shot('expanded');
    await button('region');await send('PORT');await shot('harbor');
    await targetPoint('port-relay-west');await button('reinforce');await targetPoint('port-relay-east');
    assert.equal((await snap()).supply,40);assert.equal(await p.locator('#reinforce').getAttribute('aria-disabled'),'true');
    await button('target','core');await p.waitForTimeout(15000);await shot('core');await waitReport('PORT');
    const final=await snap();assert.deepEqual(final.state.wallet,{alloy:180,energy:135});assert.equal(final.state.army.length,10);
    await shot('world-final');await button('entity','NORTH');await shot('north');await button('close');
    await p.reload();await wait(()=>window.legion?.().panel==='continue');await button('continue');
    assert.equal((await snap()).state.settledBattleIds.length,4);assert.equal((await snap()).state.nodes.PORT.cleared,true);
    await button('settings');await button('reset');await button('confirm-reset');
    const reset=await snap();assert.equal(reset.node,'DEPOT');assert.equal(reset.blue,6);assert.deepEqual(reset.state.wallet,{alloy:30,energy:20});
    console.log('三手操、一自动、双修、训练、刷新、北境、重置通过');
  }
  assert.deepEqual(errors,[]);
}catch(error){await shot('failed').catch(()=>{});const g=await snap().catch(()=>null);console.error('运行阶段',g?.screen,g?.node,g?.panel,g?.elapsed,g?.state?.wallet,g?.state?.active?.nodeId);throw error;}
finally{await browser.close();}
