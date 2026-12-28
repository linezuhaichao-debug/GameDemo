// 在独立的浏览器配置中启动离线交付物。仅用真实输入事件和只读指标，不直接改游戏状态。
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const full=process.argv.includes('--full');
// 同一套真实输入同时覆盖常规离线页和解压后的平台版本，截图按构建目标分开。
const xhs=process.env.XHS_PREVIEW;
const shots=process.env.QA_DIR||'.qa';
const entry=xhs?pathToFileURL(resolve(xhs,'index.html')):new URL('../dist/index.html',import.meta.url);
entry.searchParams.set('stats','1');
const url=entry.href;
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
const errors=[];
await mkdir(shots,{recursive:true});
async function open(width,height,touch=false,scale=1) {
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:scale});
  p.on('pageerror',error=>errors.push(error.message));
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))errors.push(r.url());});
  await p.goto(url);await p.waitForFunction(()=>window.gameStats!==undefined,null,{timeout:10000});
  assert.equal(await p.evaluate(()=>document.fonts.check('278px Playful','圈地吞')&&document.fonts.check('800 20px TownFace','开始游戏')),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight),true);
  return p;
}
const shot=(p,name)=>p.screenshot({path:resolve(shots,name+'.png'),scale:'css'});
const read=p=>p.evaluate(()=>gameStats());
const waitTime=(p,t)=>p.waitForFunction(s=>150-gameStats().clock>=s || gameStats().state==='end',t,{timeout:20000});
async function swipe(client,dx,dy) {
  const send=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await send('touchStart',[{x:168,y:690,id:1}]);
  await send('touchMove',[{x:168+dx,y:690+dy,id:1}]);
  await send('touchEnd',[]);
}
async function realTimeMatch(){
  const p=await open(390,844,true,2);
  await p.locator('#play').tap();
  const report=await p.evaluate(async()=>{
    let last=performance.now(),begin=last,dt=[],maxDraws=0,maxFaces=0,maxCombo=0;
    return new Promise(resolve=>{
      function measure(now){
        const s=gameStats();maxDraws=Math.max(maxDraws,s.draws);maxFaces=Math.max(maxFaces,s.triangles);
        maxCombo=Math.max(maxCombo,Number(document.getElementById('combo').textContent.split('×')[1])||0);
        if(now>last)dt.push(now-last);last=now;
        if(s.state==='end'){
          dt.sort((a,b)=>a-b);
          resolve({elapsed:(now-begin)/1000,frames:dt.length,fps:dt.length*1000/(now-begin),p95:dt[Math.floor(dt.length*.95)],maxDraws,maxFaces,maxCombo,s});
        }else if(now-begin>182000)resolve({timeout:true,s});
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
  });
  console.log('完整对局（桌面 Chrome 模拟触摸视口）：',report);
  assert.equal(report.s.reason,'time');assert.equal(report.s.clock,0);assert.equal(report.s.state,'end');
  assert.ok(report.maxCombo>=8);assert.equal(await p.locator('#headline').innerText(),'时间到！');
  await shot(p,'timeout');await p.locator('#again').tap();
  const reset=await read(p);assert.ok(reset.clock>149 && reset.level===1 && reset.alive.every(Boolean));
  await p.close();
}
try {
  if(full)await realTimeMatch();
  const p=await open(390,844,true,2),input=await p.context().newCDPSession(p);
  await p.locator('#sound').tap();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
  await p.locator('#sound').tap();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
  await p.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect.getTiming().iterations===Infinity));
  await shot(p,'mobile-title');await p.locator('#play').tap();
  // 四次转向圈住第一片果园，每次都松手，移动由对局自身继续。
  for(const [t,x,y] of [[.36,0,-55],[2.08,55,0],[3.68,0,55],[5.15,-55,0]]) {
    await waitTime(p,t);await swipe(input,x,y);
    assert.equal((await read(p)).manual,true);
    if(t===3.68){assert.ok((await read(p)).lines>15);await shot(p,'touch-trail');}
  }
  await waitTime(p,6.9);const s=await read(p);console.log('手动首圈：',s);
  assert.ok(s.loops[0]>=1&&s.count>0&&s.score>0);assert.ok(s.alive[0]);
  assert.equal(await p.evaluate(()=>window.scrollY),0);await shot(p,'touch-reward');
  await p.reload();await p.waitForFunction(()=>window.gameStats!==undefined);await p.locator('#play').tap();
  await waitTime(p,.47);await swipe(input,0,-50);
  await p.waitForFunction(()=>gameStats().danger,null,{timeout:10000});await shot(p,'warning');
  await p.waitForFunction(()=>gameStats().state==='end',null,{timeout:16000});
  assert.equal((await read(p)).reason,'cut');assert.match(await p.locator('#why').innerText(),/碰到了你的线/);
  await p.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||a.effect.getTiming().iterations===Infinity));
  await shot(p,'lost');await p.locator('#again').tap();const again=await read(p);
  assert.ok(again.state==='play'&&again.level===1&&!again.count&&!again.manual&&again.clock>149);
  await p.close();
  const pc=await open(1366,768);const box=await pc.locator('#stage').boundingBox();
  assert.ok(Math.abs(box.width/box.height-9/16)<.01);
  await pc.locator('#play').focus();await pc.keyboard.press('Enter');await pc.keyboard.press('ArrowUp');
  assert.equal((await read(pc)).manual,true);await pc.keyboard.press('m');
  assert.equal(await pc.locator('#sound').getAttribute('aria-pressed'),'false');
  const x=box.x+box.width/2;await pc.mouse.move(x,500);await pc.mouse.down();await pc.mouse.move(x+66,500,{steps:4});await pc.mouse.up();
  await waitTime(pc,1.25);assert.ok(Math.cos((await read(pc)).dir)>.92);await shot(pc,'desktop');await pc.close();
  const tiny=await open(320,568,true);await tiny.locator('#play').tap();await waitTime(tiny,.8);await shot(tiny,'small');await tiny.close();
  assert.deepEqual(errors,[]);console.log('离线版回归通过：触屏、鼠标、键盘、危险、结算、重开和静音，未发出联网请求。');
} finally { await browser.close(); }
