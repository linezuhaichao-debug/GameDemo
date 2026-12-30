import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {platform,release,cpus} from 'node:os'
import {createHash} from 'node:crypto'

const file='dist/index.html',target=pathToFileURL(file).href,dir='验收记录/'
await mkdir(dir,{recursive:true})
const summary={time:new Date().toISOString(),system:platform()+' '+release(),processor:cpus()[0].model,
  sha256:createHash('sha256').update(await readFile(file)).digest('hex'),runs:[],errors:[]}
const waitFor=(p,name)=>p.locator('body[data-phase='+name+']').waitFor({timeout:4500})
const press=(p,i)=>p.locator('.cell').nth(i).tap()
const photo=(p,name)=>p.screenshot({path:dir+name+'.png',timeout:5000})
const cases=[
  [390,844,2,'常规'],[360,640,1,'短屏'],[375,812,2,'安全区'],[320,568,1,'小屏'],
  [412,915,2,'无显卡'],[1366,768,1,'桌面'],[390,844,1,'减少动态'],[768,1024,1,'平板'],[474,737,1,'低帧率']
]
for(const soft of [false,true]){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:soft?['--disable-webgl']:[]})
  summary.browser='Chromium '+browser.version()
  try{
    for(const [width,height,dpr,mode] of cases){
      if(soft!==(mode==='无显卡'))continue
      const rec={mode,width,height,dpr}
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,
        hasTouch:true,reducedMotion:mode==='减少动态'?'reduce':'no-preference',offline:true})
      page.setDefaultTimeout(4500)
      page.on('pageerror',e=>summary.errors.push(e.message))
      page.on('request',r=>{if(/^https?:/.test(r.url()))summary.errors.push('发生网络访问')})
      if(mode==='低帧率')await page.addInitScript(()=>{
        // 人为将游戏动画回调限制至每秒两次，仅用于时钟回归。
        window.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),500)
        window.cancelAnimationFrame=clearTimeout
      })
      await page.goto(target)
      await page.evaluate(()=>document.fonts.ready)
      if(mode==='安全区')await page.addStyleTag({content:':root{--top:47px;--bottom:34px;--left:3px;--right:3px}'})
      rec.method=await page.locator('#art').getAttribute('data-renderer')
      rec.layout=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        return {boardWidth:rect('#board').width,boardHeight:rect('#board').height,
          first:rect('h1').top,last:rect('.actions').bottom,safeTop:rect('.safe').top,safeBottom:rect('.safe').bottom,
          gap:rect('.actions').top-rect('.card').bottom}
      })
      if(soft)assert.equal(rec.method,'canvas2d')
      const l=rec.layout
      assert.ok(l.first>l.safeTop && l.last<l.safeBottom && l.gap>0,mode+JSON.stringify(l))
      if(mode==='常规'){
        await photo(page,'01-首屏')
        await page.waitForTimeout(560)
        await photo(page,'02-自动演示')
        await page.waitForTimeout(565)
      }
      if(mode==='桌面'||mode==='短屏'||mode==='安全区')await photo(page,mode)
      await press(page,5)
      assert.equal(await page.locator('.cell').nth(5).getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#moves').textContent(),'0')
      if(mode==='常规'){
        await page.waitForTimeout(205)
        await photo(page,'03-选中')
        await press(page,5)
        await page.touchscreen.tap(l.boardWidth/2,15)
        await page.locator('.cell').nth(1).focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Escape')
        await press(page,4)
        assert.equal(await page.locator('.cell:focus').count(),0)
        assert.equal(await page.locator('.cell').nth(4).getAttribute('aria-pressed'),'true')
        await press(page,4)
        assert.equal(await page.locator('#moves').textContent(),'0')
        await page.locator('#texture').tap()
        await photo(page,'04-纹理')
        await page.locator('#texture').tap()
        await page.locator('#music').tap()
        await page.locator('#fx').tap()
        await page.reload()
        for(const id of ['music','fx']){
          assert.equal(await page.locator('#'+id).getAttribute('aria-pressed'),'false')
          await page.locator('#'+id).tap()
        }
        await press(page,1)
        await press(page,10)
        await page.locator('#reset').tap()
        await page.waitForTimeout(370)
        assert.equal(await page.locator('#moves').textContent(),'0')
        await page.evaluate(()=>{
          window.timings=[]
          let last=performance.now()
          requestAnimationFrame(function tick(t){
            if(last<t)timings.push(t-last)
            last=t;requestAnimationFrame(tick)
          })
        })
        for(let n=0;n<14;n++){
          await press(page,n%2?6:8);await press(page,n%2?8:6)
          await waitFor(page,'play')
        }
        assert.equal(await page.locator('#moves').textContent(),'14')
        rec.frames=await page.evaluate(()=>{
          let samples=timings.slice(2).sort((a,b)=>a-b)
          return {n:samples.length,meanFPS:1000*samples.length/samples.reduce((a,b)=>a+b),
            p95ms:samples[Math.floor(samples.length*.95)],long:samples.filter(n=>n>34).length}
        })
        await page.locator('#reset').tap()
        await press(page,5)
      }
      if(mode==='安全区'){
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
        await page.waitForTimeout(160)
        await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow')))
        assert.equal(await page.locator('.cell').nth(5).getAttribute('aria-pressed'),'true')
      }
      await press(page,1)
      await waitFor(page,'play')
      assert.equal(await page.locator('#moves').textContent(),'1')
      if(mode==='常规')await photo(page,'05-归位')
      await press(page,5);await press(page,10)
      const endStart=performance.now()
      await waitFor(page,'win')
      if(mode==='常规'){
        await page.waitForTimeout(440)
        await photo(page,'06-流光')
        await page.waitForTimeout(355)
        await photo(page,'07-融合')
      }
      await waitFor(page,'poster')
      if(mode==='低帧率'){
        rec.settleMs=Math.round(performance.now()-endStart)
        assert.ok(rec.settleMs<3350)
      }
      rec.result=await page.locator('#poster').getAttribute('aria-label')
      assert.match(rec.result,/用了2步，丝滑度100%/)
      if(mode==='常规'){
        await page.waitForTimeout(550)
        await photo(page,'08-结算')
        const event=page.waitForEvent('download')
        await page.locator('#download').tap()
        await (await event).saveAs(dir+'09-实际导出.png')
        assert.ok((await readFile(dir+'09-实际导出.png')).length>40000)
      }
      await page.locator('#again').tap()
      assert.equal(await page.locator('#moves').textContent(),'0')
      assert.equal(await page.locator('.cell[aria-pressed=true]').count(),0)
      console.log(mode,rec.method,rec.result,rec.frames||'')
      summary.runs.push(rec)
      await page.close()
    }
  }finally{await browser.close()}
}
assert.deepEqual(summary.errors,[])
await writeFile(dir+'浏览器回归.json',JSON.stringify(summary,null,2))
