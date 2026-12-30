import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {platform,release,cpus} from 'node:os'
import {createHash} from 'node:crypto'
import {STAGES,daily} from '../src/core/catalog.js'
import {initialBoard} from '../src/core/level.js'
import {KEY} from '../src/persistence/progress.js'

const file='dist/index.html',target=pathToFileURL(file).href,dir='P2验收/完整版/'
await mkdir(dir,{recursive:true})
const summary={start:new Date().toISOString(),system:platform()+' '+release(),processor:cpus()[0].model,
  sha256:createHash('sha256').update(await readFile(file)).digest('hex'),runs:[],levels:[],errors:[]}
const cases=[
  [390,844,2,'常规'],[360,640,1,'短屏'],[375,812,2,'安全区'],[320,568,1,'小屏'],
  [412,915,2,'无显卡'],[1366,768,1,'桌面'],[375,667,1,'九比十六'],[768,1024,1,'平板'],
  [360,640,1,'低帧率'],[390,844,1,'禁用存档'],[390,844,1,'完整流程']
]
for(const soft of [false,true]){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:soft?['--disable-webgl']:['--enable-unsafe-swiftshader']})
  summary.browser='Chrome '+browser.version()
  try{
    for(const [width,height,dpr,mode] of cases){
      if(soft!==(mode==='无显卡'||mode==='完整流程'))continue
      const rec={mode,width,height,dpr}
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,isMobile:width<700,
        reducedMotion:mode==='完整流程'?'reduce':'no-preference',offline:true})
      page.setDefaultTimeout(6000)
      page.on('pageerror',e=>{summary.errors.push(e.message);console.error(e)})
      page.on('request',r=>{if(/^https?:/.test(r.url()))summary.errors.push('发生网络访问')})
      const tap=async s=>page.locator(s).first().tap()
      const press=async i=>page.locator('.cell').nth(i).tap()
      const txt=async s=>page.locator(s).innerText()
      const phase=async name=>page.locator('body[data-phase='+name+']').waitFor()
      const shot=async name=>page.screenshot({path:dir+name+'.png'})
      const read=async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY)
      const save=async(s,name,w,h)=>{
        const transfer=page.waitForEvent('download')
        await tap(s)
        const download=await transfer
        const data=await readFile(await download.path())
        assert.equal(data.readUInt32BE(16),w);assert.equal(data.readUInt32BE(20),h)
        await writeFile(dir+name+'.png',data)
      }
      if(mode==='禁用存档')await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('禁用')}}))
      if(mode==='低帧率')await page.addInitScript(()=>{
        window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),1000)
        window.cancelAnimationFrame=clearTimeout
      })
      await page.goto(target)
      await page.evaluate(()=>document.fonts.ready)
      if(mode==='安全区')await page.addStyleTag({content:':root{--top:47px;--bottom:34px;--left:3px;--right:3px}'})
      rec.method=await page.locator('#art').getAttribute('data-renderer')
      rec.layout=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        return {boardWidth:rect('#board').width,boardHeight:rect('#board').height,
          first:rect('h1').top,last:rect('nav').bottom,safeTop:rect('.safe').top,safeBottom:rect('.safe').bottom,
          gap:rect('nav').top-rect('.card').bottom}
      })
      if(soft)assert.equal(rec.method,'canvas2d')
      const l=rec.layout
      assert.ok(l.first>l.safeTop && l.last<l.safeBottom && l.gap>0,mode+JSON.stringify(l))
      assert.equal(await page.locator('.aim').count(),1)
      if(mode==='常规')await shot('01-首屏教学')
      if(['短屏','安全区','九比十六','小屏'].includes(mode))await shot(mode)
      if(mode==='低帧率'){
        const finger=async i=>{
          const {x,y,width,height}=await page.locator('.cell').nth(i).boundingBox()
          await page.touchscreen.tap(x+width/2,y+height/2)
        }
        await finger(1)
        let t=Date.now()
        await finger(10)
        await page.waitForFunction(()=>document.querySelector('#moves').innerText==='1',null,{polling:16})
        rec.moveMs=Date.now()-t
        assert.ok(rec.moveMs<850)
        await finger(1)
        t=Date.now()
        await finger(5)
        await page.waitForFunction(()=>document.querySelector('#result').open,null,{polling:16})
        rec.finishMs=Date.now()-t
        assert.ok(rec.finishMs<2500)
        assert.equal((await read()).records.c01.wins,1)
        console.log(mode,rec.moveMs,rec.finishMs)
        summary.runs.push(rec)
        await page.close()
        continue
      }
      await press(1)
      assert.equal(await page.locator('.cell').nth(1).getAttribute('aria-pressed'),'true')
      assert.equal(await txt('#moves'),'0')
      if(mode==='常规'){
        await page.waitForTimeout(200);await shot('02-教学第二点')
        await page.locator('.fixed').first().tap({force:true});assert.equal(await txt('#moves'),'0')
        await press(1);await press(4);assert.match(await txt('#hint'),/取消/)
        await press(4);await tap('#skip');await page.reload()
        assert.equal(await page.locator('.aim').count(),0)
        await tap('#help');await page.waitForTimeout(400);await shot('03-随时学')
        await tap('#enableGuide');await press(1);await press(10)
        await phase('play');await page.waitForTimeout(280);await shot('04-首步归位')
        await tap('#levels');await page.waitForTimeout(400);await shot('05-选关')
        await tap('.tabs button:last-child');await tap('.cardGrid button:last-child')
        await tap('#texture');await shot('06-纹理')
        await tap('#settings');await tap('#set-music');await tap('#set-fx');await tap('#close')
        await page.reload()
        await tap('#settings')
        for(const key of ['music','fx','texture'])assert.equal(await page.locator('#set-'+key).getAttribute('aria-pressed'),String(key==='texture'))
        await tap('#close');await tap('#texture');await tap('#levels')
        await tap('.tabs button:first-child');await tap('.preview');assert.equal(await txt('#moves'),'1')
        await press(1);await page.waitForTimeout(190);await shot('04b-暖色衔接')
        await press(5);await phase('win')
        await page.waitForTimeout(500);await shot('07-完成流光')
        await phase('poster');await page.waitForTimeout(620);await shot('08-结算')
        await tap('#share');await page.waitForTimeout(400);await shot('09-分享预览')
        await save('#download','橘子海-成绩',900,1260);await tap('#close')
        await tap('#collection');await tap('.preview')
        await save('#wall','橘子海-壁纸',1080,1920)
        await tap('#cardShare');await tap('#back');await tap('#back');await tap('#close')
        await tap('#again');assert.equal(await txt('#moves'),'0')
        await press(1);await press(10);await phase('play')
        await press(1);await press(5);await phase('win');await page.reload()
        assert.equal((await read()).records.c01.wins,2)
        assert.equal(await txt('#themeName'),STAGES[1].name)
        await tap('#daily');await page.waitForTimeout(430);await shot('10-每日挑战')
        await tap('#startDay');await press(1);await press(2);await phase('play')
        await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'))})
        await page.reload();assert.equal(await txt('#moves'),'1')
        await tap('#reset');assert.equal(await txt('#moves'),'0')
        await page.evaluate(key=>localStorage.setItem(key,'损坏'),KEY)
        await page.reload();assert.equal((await read()).records.c01.best,2)
      }else if(mode==='完整流程'){
        await press(1);await tap('#skip')
        const finish=async level=>{
          const ids=initialBoard(level)
          assert.equal(await txt('#themeName'),level.name)
          assert.equal(await page.locator('.cell').count(),ids.length)
          assert.equal(await page.locator('.fixed').count(),level.anchors.length)
          const pairs=[]
          for(let i=0;i<ids.length;i++)while(ids[i]!==i){
            const j=ids[i]
            pairs.push([i,j])
            ;[ids[i],ids[j]]=[ids[j],ids[i]]
          }
          for(const [i,j] of pairs){
            await phase('play')
            await press(i);await press(j)
          }
          await phase('poster')
          const aria=await page.locator('#poster').getAttribute('aria-label')
          assert.ok(aria.includes('100%')&&aria.includes('用了'+level.best+'步'))
          assert.equal((await read()).records[level.key].best,level.best)
          console.log(level.key,aria)
          summary.levels.push({key:level.key,aria})
        }
        for(const level of STAGES){
          if(level.number===7||level.number===18)await shot('常规第'+level.number+'关')
          await finish(level)
          if(level.number<18)await tap('#next')
        }
        await tap('#collection');assert.equal(await page.locator('.album canvas').count(),18)
        await shot('11-图鉴收齐');await tap('#close');await tap('#next');await tap('.preview')
        await tap('#daily');await tap('#startDay')
        const today=daily()
        await finish(today);await shot('12-每日题结算')
        await tap('#next');await tap('.preview')
        await tap('#stats');await shot('13-个人纪录')
        await tap('.tabs button:last-child');await tap('.entry')
        assert.ok((await txt('.shareCopy')).includes(today.date))
        await tap('#back');await tap('#close')
        assert.equal(Object.keys((await read()).records).length,19)
      }else{
        await press(10);await phase('play');assert.equal(await txt('#moves'),'1')
        await press(1);await press(5);await phase('poster')
        await page.waitForTimeout(520)
        const b=await page.locator('#again').boundingBox()
        assert.ok(b.y+b.height<l.safeBottom+2)
        await tap('#next');assert.equal(await txt('#themeName'),STAGES[1].name)
        if(mode==='禁用存档')assert.equal(await txt('#best'),'临时存档')
      }
      console.log(mode,'通过',rec.method)
      summary.runs.push(rec)
      await page.close()
    }
  }finally{
    await browser.close()
    summary.end=new Date().toISOString()
    await writeFile(dir+'浏览器回归.json',JSON.stringify(summary,null,2))
  }
}
assert.equal(summary.errors.length,0)
