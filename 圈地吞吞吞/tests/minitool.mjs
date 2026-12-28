/** 小红书构建的容器边界测试。模拟缺失的接口，不将桌面浏览器结果记作真机验收。 */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const preview=process.argv[2]||'dist-xhs/preview';
const url=pathToFileURL(resolve(preview,'index.html')).href+'?stats=1';
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
const errors=[];

/**
 * @param {string} mode 要模拟的启动条件。
 * @returns {Promise<import('playwright-core').Page>} 已加载小工具的独立触屏页面。
 */
async function open(mode) {
  const page=await browser.newPage({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3,
    javaScriptEnabled:mode!=='static'
  });
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url());});
  await page.addInitScript(scenario=>{
    if(scenario==='legacy'){
      window.ResizeObserver=undefined;
      Object.fromEntries=Object.hasOwn=Array.prototype.at=Promise.allSettled=undefined;
      CanvasRenderingContext2D.prototype.roundRect=Element.prototype.replaceChildren=undefined;
    }
    if(scenario==='unavailable'){
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==='webgl2'?null:context.call(this,type,...args);
      };
    }
    window.calls=0;
    window.xhs={miniTool:{
      getLaunchOptions:async()=>({miniToolEnv:{buildVersion:scenario==='legacy'?'9489000':'9551002'}}),
      getWindowInfo:async()=>{
        window.calls++;
        if(scenario==='rejected')throw new Error('unavailable');
        return {safeArea:{top:47,bottom:810},menuButtons:{capsule:{width:88,height:32,bottom:92}}};
      }
    }};
  },mode);
  await page.goto(url);
  return page;
}

try {
  const fallback=await open('static');
  assert.ok(await fallback.locator('#loading').isVisible());
  assert.ok(await fallback.locator('.tutorial').isVisible());
  await fallback.close();
  const unavailable=await open('unavailable');
  await unavailable.locator('#retry').waitFor();
  assert.match(await unavailable.locator('#problem').innerText(),/WebGL 2/);
  await unavailable.close();
  for(const mode of ['legacy','rejected','capsule']){
    const p=await open(mode);
    await p.locator('#play:enabled').tap();
    const {y}=await p.locator('.meters').boundingBox();
    assert.equal(y,mode==='capsule'?100:51);
    assert.equal(await p.evaluate(()=>calls>0),mode!=='legacy');
    assert.ok(await p.evaluate(()=>gameStats().dpr<=1.5));
    if(mode==='capsule'){
      // 模拟后台停留，时钟不补走；重复恢复不能令对局突然加速。
      const paused=await p.evaluate(()=>{
        dispatchEvent(new Event('pagehide'));
        return gameStats().clock;
      });
      await p.waitForTimeout(450);
      assert.equal(await p.evaluate(()=>gameStats().clock),paused);
      await p.evaluate(()=>{for(let i=0;i<3;i++)dispatchEvent(new Event('pageshow'));});
      await p.waitForFunction(t=>gameStats().clock<t,paused);
      await p.evaluate(()=>{
        const canvas=document.querySelector('#game canvas');
        window.loss=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
        window.loss.loseContext();
      });
      await p.locator('#error').waitFor();
      const stopped=await p.evaluate(()=>gameStats().clock);
      await p.waitForTimeout(300);
      assert.equal(await p.evaluate(()=>gameStats().clock),stopped);
      await p.evaluate(()=>window.loss.restoreContext());
      await p.locator('#error').waitFor({state:'hidden'});
      await p.waitForFunction(t=>gameStats().clock<t,stopped);
      assert.ok(await p.evaluate(t=>gameStats().clock>t-1,stopped));
    }
    await p.setViewportSize({width:320,height:568});
    await p.waitForFunction(()=>document.querySelector('#game canvas').width===480);
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('小工具回归通过，覆盖静态首屏、缺失接口、胶囊避让、窗口变化、后台与 WebGL 恢复。');
} finally {await browser.close();}
