// 黑盒操作：不改钱包、战斗时间、节点、库存或存档。用同一个页面的公开触控入口。
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const folder=resolve(root,'.qa');await mkdir(folder,{recursive:true});
const width=Number(process.argv[2]||390),height=Number(process.argv[3]||844),mobile=width/height<.79;
const target=process.env.GAME_URL||pathToFileURL(resolve(root,'dist/index.html')).href;
const gameHash=createHash('sha256').update(await readFile(resolve(root,'dist/index.html'))).digest('hex');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--mute-audio']});
const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,locale:'zh-CN'});
p.setDefaultTimeout(7500);
const errors=[],reports=[],samples=[];
const full=process.argv.includes('--full'),edges=process.argv.includes('--edges'),low=process.argv.includes('--low');
const checkBatch=full&&process.argv.includes('--batch');
let legacyFixture,legacyCheck,batchCheck,routeSeconds;
const started=Date.now();
const tag=width+(edges?'-edges':low?'-low':'');
await p.exposeFunction('recordWindow',v=>samples.push(v));
await p.addInitScript(()=>{
  // 真实浏览器回调，排除弹窗暂停、后台帧和场景跨越。页面刷新不会清掉 Node 端已有数据。
  let last=0,frames=0,scene='';
  function sample(stamp){
    const a=document.querySelector('#app');
    const next=a?.dataset.screen==='battle'?document.querySelector('#mission-tag')?.textContent:a?.dataset.screen;
    const allowed=next&&window.legion&&!document.hidden&&document.querySelector('#dialog-shade')?.hidden;
    if(!allowed||next!==scene){last=0;frames=0;scene=next;}
    if(allowed){
      if(!last)last=stamp;else frames++;
      if(stamp-last>=1500){
        const g=window.legion();
        window.recordWindow({scene,fps:+(frames*1000/(stamp-last)).toFixed(1),calls:g.calls,triangles:g.triangles});
        last=stamp;frames=0;
      }
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
});
p.on('pageerror',err=>{errors.push(err.message);console.error(err);});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600));}});
const snap=()=>p.evaluate(()=>window.legion());
const shot=async name=>{await p.waitForTimeout(210);await p.screenshot({path:resolve(folder,`${tag}-${name}.png`),scale:'css'});};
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
  reports.push({mission:id,seconds:r.duration,stars:r.stars,wallet:g.state.wallet,original:r.originalCount,survivors:r.originalSurvivors});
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
  await button('choose',key);await button('train-more');assert.equal(await p.locator('#quantity').textContent(),'2');
  await button('train-less');assert.equal(await p.locator('#quantity').textContent(),'1');
  await button('train',key);const busy=(await snap()).state;
  assert.ok(busy.training);assert.equal(busy.army.at(-1).status,'RESERVED');
  if(checkBatch&&key==='scout'&&!legacyFixture)legacyFixture=busy;
  await wait(()=>!window.legion().state.training,null,11500);assert.equal((await snap()).state.army.at(-1).status,'AVAILABLE');
}
// 单独的无痕上下文：只在已完成主线后，载入去掉两个新版队列字段的旧格式快照。
// 保持快照的真实截止时间、单位 ID 和资源不变，不写入主流程或用户浏览器。
async function verifyLegacySave(state){
  const {type,unitId,endAt}=state.training;
  const old={...state,training:{type,unitId,endAt}};
  const other=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  other.on('pageerror',e=>errors.push(e.message));
  try{
    await other.addInitScript(data=>{
      if(!localStorage.getItem('pixel-legion.p0.v1'))localStorage.setItem('pixel-legion.p0.v1',data);
    },JSON.stringify(old));
    await other.goto(target+'?inspect');
    for(let i=0;i<2;i++){
      if(i)await other.reload();
      await other.waitForFunction(()=>window.legion?.().panel==='continue',null,{timeout:10000});
      const restored=await other.evaluate(()=>window.legion().state);
      assert.equal(restored.training,null);assert.deepEqual(restored.wallet,old.wallet);
      assert.equal(restored.army.length,old.army.length);
      assert.equal(restored.army.filter(u=>u.id===unitId&&u.type===type&&u.status==='AVAILABLE').length,1);
    }
    console.log('独立旧格式单队存档：逾期入列、刷新不重复入列或扣费通过');
    return {type,unitId,units:old.army.length,wallet:old.wallet,reloads:1};
  }finally{await other.close();}
}
async function controls(){
  const off=await p.locator('#app').boundingBox(),a=await snap();
  const x=off.x+off.width*.43,y=off.y+off.height*.47;
  if(mobile){
    const c=await p.context().newCDPSession(p);
    const touch=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
    await touch('touchStart',[{x,y}]);
    for(let i=1;i<=6;i++)await touch('touchMove',[{x:x+9*i,y:y+14*i}]);
    await touch('touchEnd',[]);await c.detach();
  }else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+54,y+84,{steps:6});await p.mouse.up();}
  await wait(()=>window.legion().free);await p.waitForTimeout(450);
  const drag=await snap();assert.equal(drag.tick,a.tick);assert.notDeepEqual(drag.camera,a.camera);assert.ok(drag.free);
  await button('follow');await wait(()=>!window.legion().free);await p.waitForTimeout(420);
  assert.ok(Math.hypot(...(await snap()).camera.map((x,i)=>x-a.camera[i]))<.26);
  for(let i=0;i<12;i++)await tap({x:off.width*(.42+i*.009),y:off.height*(.47+(i%2)*.028)});
  assert.equal((await snap()).command,'move');
  await button('pause');const frozen=await snap();await p.waitForTimeout(340);assert.equal((await snap()).elapsed,frozen.elapsed);
  await button('settings');await button('mute');await button('motion');await button('quality');await shot('settings');
  const prefs=await snap();assert.ok(prefs.audio.muted&&prefs.state.settings.reduced);assert.equal(prefs.state.settings.quality,'low');
  const download=p.waitForEvent('download');await button('export');assert.equal((await download).suggestedFilename(),'PixelLegion-log.json');
  await button('close');await button('retreat');assert.equal((await snap()).panel,'retreat');await button('abandon');await wait(()=>window.legion().panel==='report');
  const loss=await snap();assert.equal(loss.state.lastReport.win,false);assert.deepEqual(loss.state.wallet,{alloy:30,energy:20});await shot('retreat');
  await button('retry');await wait(()=>window.legion().state.active!==null);assert.equal((await snap()).blue,6);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await wait(()=>window.legion().panel==='pause');
  await p.reload();await wait(()=>window.legion?.().panel==='continue');
  const back=await snap();assert.ok(back.state.army.every(u=>u.status==='AVAILABLE'));assert.equal(back.state.active,null);assert.equal(back.state.settledBattleIds.length,1);
  await button('continue');await button('pause');await button('settings');await button('reset');await button('cancel-reset');
  assert.equal((await snap()).panel,'settings');await button('reset');await button('confirm-reset');await wait(()=>window.legion().panel===null);
  assert.equal((await snap()).state.settledBattleIds.length,0);console.log('拖动与回中、连续指令、设置、导出、暂停撤退、重试、失焦、刷新及重置通过');
}
try{
  const response=await p.goto(target+'?inspect');
  if(target.startsWith('http'))assert.equal(createHash('sha256').update(await response.body()).digest('hex'),gameHash);
  await p.waitForFunction(()=>window.legion?.().screen==='battle');
  await wait(()=>window.legion().loadMs>0);
  const first=await snap();assert.equal(first.node,'DEPOT');assert.equal(first.blue,6);assert.equal(first.supply,0);
  const gpu=await p.evaluate(()=>{const gl=document.querySelector('#field').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);});
  if(edges)await controls();
  if(low){await button('pause');await button('settings');await button('quality');await button('mute');await button('close');await button('resume');assert.equal((await snap()).state.settings.quality,'low');}
  const routeStart=Date.now();
  await shot('opening');const foe=first.units.find(u=>u.team==='red'&&u.type==='scout');
  await tap(foe.screen);await p.waitForFunction(id=>window.legion().target===id,foe.id);
  await p.waitForTimeout(820);await shot('fire');
  console.log('首局直入、6 名永久单位、点击集火通过',width,height,first.loadMs,first.calls);
  if(!low){assert.equal((await snap()).audio.context,'running');assert.ok((await snap()).audio.samples>0);}
  if(full){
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
    routeSeconds=Math.round((Date.now()-routeStart)/1000);
    assert.equal(Object.values(final.state.nodes).filter(n=>n.owner==='blue').length,5);
    assert.equal(final.state.nodes.NORTH.cleared,false);
    assert.equal(await p.locator('#power').textContent(),'695');
    await shot('world-final');await button('entity','NORTH');await shot('north');await button('close');
    if(checkBatch){
      await button('city');await button('army');await button('choose','rifle');await button('train-more');await button('train-more');
      assert.equal(await p.locator('#quantity').textContent(),'3');
      await shot('batch');await button('train','rifle');
      const batch=(await snap()).state;assert.equal(batch.training.unitIds.length,3);assert.deepEqual(batch.wallet,{alloy:135,energy:120});
      await shot('queued');
      await wait(()=>window.legion().state.training?.unitIds.length===2);
      const partial=(await snap()).state;
      assert.deepEqual(partial.wallet,batch.wallet);
      assert.equal(partial.army.filter(u=>u.status==='AVAILABLE').length,11);
      assert.deepEqual(partial.training.unitIds,batch.training.unitIds.slice(1));
      await p.reload();await wait(()=>window.legion?.().panel==='continue');await button('continue');
      await wait(()=>!window.legion().state.training);const trained=(await snap()).state;
      assert.equal(trained.army.length,13);assert.ok(trained.army.every(u=>u.status==='AVAILABLE'));assert.deepEqual(trained.wallet,batch.wallet);
      assert.deepEqual(trained.army.slice(-3).map(u=>u.id),batch.training.unitIds);
      batchCheck={pendingBeforeReload:partial.training.unitIds.length,ids:batch.training.unitIds,paidWallet:batch.wallet,finalWallet:trained.wallet,available:trained.army.length};
      await button('city');await button('entity','workshop');await button('collect');assert.ok((await snap()).state.wallet.alloy>135);
      console.log('批次 ×3、首队入列后刷新、后续两队恢复及工坊领取通过');
    }
    await p.reload();await wait(()=>window.legion?.().panel==='continue');await button('continue');
    assert.equal((await snap()).state.settledBattleIds.length,4);assert.equal((await snap()).state.nodes.PORT.cleared,true);
    await button('settings');await button('reset');await button('confirm-reset');
    const reset=await snap();assert.equal(reset.node,'DEPOT');assert.equal(reset.blue,6);assert.deepEqual(reset.state.wallet,{alloy:30,energy:20});
    console.log('三手操、一自动、双修、训练、刷新、北境、重置通过');
  }
  const wallSeconds=Math.round((Date.now()-started)/1000);
  if(checkBatch)legacyCheck=await verifyLegacySave(legacyFixture);
  assert.deepEqual(errors,[]);
  const stats={};
  for(const name of new Set(samples.map(m=>m.scene))){const group=samples.filter(m=>m.scene===name),rates=group.map(m=>m.fps).sort((a,b)=>a-b);
    stats[name]={windows:group.length,min:rates[0],median:rates[Math.floor(rates.length/2)],maxCalls:Math.max(...group.map(m=>m.calls)),maxTriangles:Math.max(...group.map(m=>m.triangles))};}
  const summary={width,height,mode:mobile?'touch':'mouse',quality:low?'low':'auto',entry:new URL(target).protocol,gameHash,full,edges,chrome:browser.version(),gpu,loadMs:first.loadMs,routeSeconds,wallSeconds,reports,batchCheck,legacyCheck,stats,errors};
  console.log(JSON.stringify(summary));await writeFile(resolve(folder,`${tag}-results.json`),JSON.stringify(summary,null,2));
}catch(error){await shot('failed').catch(()=>{});const g=await snap().catch(()=>null);console.error('运行阶段',g?.screen,g?.node,g?.panel,g?.elapsed,g?.state?.wallet,g?.state?.active?.nodeId);throw error;}
finally{await browser.close();}
