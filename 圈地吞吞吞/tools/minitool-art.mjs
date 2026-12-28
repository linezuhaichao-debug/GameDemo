/** 直接渲染游戏标题场景，分别按创作服务平台的图标和封面比例取景。 */
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=resolve(process.argv[2]||'dist-xhs');
await mkdir(output,{recursive:true});

// 仅用于离线渲染，复用原有场景和游戏字体；不会将这段脚本或按钮装入 ZIP。
const bundle=await build({
  stdin:{contents:`
    import {World} from './src/world.js';
    import {Match} from './src/game.js';
    import {Feedback,logo} from './src/feedback.js';
    window.paint=(zoom,offset,time)=>{
      const element=id=>document.getElementById(id);
      const fx=new Feedback({fx:element('fx'),radar:element('radar')});
      const scene=new World(element('game'),new Match(),fx);
      scene.camera.zoom=zoom;
      scene.camera.setViewOffset(innerWidth,innerHeight,0,-offset,innerWidth,innerHeight);
      scene.resize();
      fx.resize(scene.w,scene.h,scene.dpr);
      logo(element('logo'));
      scene.render(time,true);
    };`,resolveDir:root},
  bundle:true,write:false,format:'iife'
});
const style=await build({
  absWorkingDir:root,entryPoints:['src/style.css'],loader:{'.woff2':'dataurl'},bundle:true,write:false
});

/**
 * @param {import('playwright-core').Browser} browser 独立无头浏览器。
 * @param {boolean} cover 是否渲染带原版标题的竖版封面。
 * @returns {Promise<void>} 在交付目录写一张无交互元素的 PNG。
 */
async function render(browser,cover){
  const width=cover?1080:768,height=cover?1440:768;
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${style.outputFiles[0].text}
    #stage{width:100vw;height:100vh;border-radius:0}
    #title{background:none;display:${cover?'block':'none'}}
    .sky{height:43%}h1{width:94%;left:3%;top:5.5%}*{animation:none!important}
    #fx{display:${cover?'block':'none'}}
    </style><main id="stage" data-state="title">
    <div id="game"></div><canvas id="radar" hidden></canvas><canvas id="fx"></canvas>
    <div id="title"><div class="sky"><div class="cloud c1"></div><div class="cloud c2"></div>
    <div class="cloud c3"></div></div><h1><canvas id="logo" width="1440" height="588"></canvas></h1></div></main>`);
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(async isCover=>{
    await document.fonts.load('278px Playful','圈地吞');
    window.paint(isCover?1.22:1.78,isCover?176:21,.42);
  },cover);
  await page.screenshot({path:resolve(output,cover?'封面.png':'图标.png')});
  await page.close();
}

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
try{
  await render(browser,false);
  await render(browser,true);
}finally{await browser.close();}
