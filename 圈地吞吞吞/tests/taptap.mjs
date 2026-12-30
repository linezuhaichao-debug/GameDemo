// 针对真实构建做回归。只替换原生广告接口，不直接修改玩家、地图、时间或得分。
// node tests/taptap.mjs <game 目录> [截图目录]
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const url=pathToFileURL(resolve(process.argv[2]||'dist-taptap/game','index.html'));
url.searchParams.set('stats','1');
const shots=process.argv[3],errors=[];
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url());});
const read=()=>page.evaluate(()=>window.gameStats());
const button=page.locator('#watchAd');
const photo=async name=>{if(shots)await page.screenshot({path:resolve(shots,name+'.png'),scale:'css'});};

/**
 * 在本地通过真实键盘事件驶出领地，由电脑对手自然切线。
 * @param {number} seconds 示范行进时间，单位为秒。
 * @returns {Promise<object>} 本局结算的只读对局快照。
 */
async function cut(seconds){
  await page.locator('#play').tap();
  await page.waitForFunction(t=>150-gameStats().clock>=t,seconds);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(()=>gameStats().state==='end',null,{timeout:40000});
  await page.waitForFunction(()=>document.getAnimations().every(a=>
    a.playState!=='running'||a.effect.getTiming().iterations===Infinity));
  const stats=await read();
  assert.equal(stats.reason,'cut');
  return stats;
}

try{
  await page.addInitScript(()=>{
    const events=window.adTest={created:0,loads:0,shows:0};
    window.tap={createRewardedVideoAd(options){
      events.created++;events.options=options;
      return {
        onClose(fn){events.close=fn;},onError(fn){events.error=fn;},
        async load(){events.loads++;if(events.fail)throw Error('无填充');},
        async show(){events.shows++;}
      };
    }};
  });
  await page.goto(url.href);
  await cut(.46);
  assert.equal(await button.isVisible(),false);
  assert.equal(await page.evaluate(()=>adTest.created),0);
  console.log('首分钟断线无广告入口，也没有创建广告实例。');

  await page.reload();
  await page.waitForFunction(()=>window.gameStats&&performance.now()>=62000,null,{timeout:85000});
  const before=await cut(8);
  assert.ok(before.score>0&&before.count>0&&!before.alive[0]);
  assert.ok(await button.isVisible());
  assert.equal(await page.evaluate(()=>adTest.created),0);
  for(const [width,height] of [[320,568],[360,550],[430,932],[390,844]]){
    await page.setViewportSize({width,height});
    const free=await page.locator('#again').boundingBox(),reward=await button.boundingBox();
    const help=await page.locator('#adHelp').boundingBox(),medal=await page.locator('.medal').boundingBox();
    assert.ok(medal.y>0&&help.y+help.height<height&&reward.y-free.y-free.height>8);
    assert.ok(reward.width>180&&reward.height>=40&&reward.x>=0&&reward.x+reward.width<=width);
    await photo('offer-'+width);
  }
  await page.evaluate(()=>{adTest.fail=true;});
  await button.tap();
  await page.locator('#adHelp').getByText(/暂无可用广告/).waitFor();
  assert.ok(await page.locator('#again').isEnabled());
  await page.evaluate(()=>{adTest.fail=false;});
  await button.tap();
  assert.ok(await button.isDisabled());
  await page.evaluate(()=>adTest.close({isEnded:false}));
  assert.match(await page.locator('#adHelp').innerText(),/未看完/);
  assert.equal((await read()).state,'end');
  await button.tap();
  const result=await page.evaluate(()=>{
    adTest.close({isEnded:true});adTest.close({isEnded:true});
    return [adTest.created,adTest.loads,adTest.shows,adTest.options.orientation];
  });
  assert.deepEqual(result,[1,3,2,'portrait']);
  await page.waitForFunction(()=>gameStats().state==='play'&&gameStats().alive[0]);
  await page.waitForFunction(t=>performance.now()-t>800,await page.evaluate(()=>performance.now()));
  const after=await read();
  for(const key of ['score','clock','count','level','loops'])assert.deepEqual(after[key],before[key]);
  assert.ok(after.lines===0&&Math.abs(after.x-20)<1&&Math.abs(after.z-44)<1);
  assert.equal(await button.isVisible(),false);
  await photo('revived');
  // 完播后用一次真实触摸拖动恢复，而非直接调用游戏内部函数。
  const touch=await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:120,y:665,id:1}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:188,y:665,id:1}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(x=>gameStats().x>x+.25,after.x);
  assert.ok((await read()).clock<before.clock);
  assert.deepEqual(errors,[]);
  console.log('广告模拟通过，完整观看后复活，分数、收集物与剩余时间保留，输入后恢复行进。',after);
} finally {
  await browser.close();
}
