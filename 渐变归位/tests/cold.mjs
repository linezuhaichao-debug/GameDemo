// 用独立 Chrome 进程跑每个冷启动样本，记录导航阶段和交互阶段的时间戳。
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const reference=process.argv[2]
const scenarios=[
  ['canvas2d',2,true],['canvas2d',2,true],['canvas2d',2,true],
  ['webgl2',2,true],['webgl2',2,true],['webgl2',2,true],
  ['webgl2',1,false],['canvas2d',1,false]
]
const result={start:new Date().toISOString(),samples:[]}
const out='优化验收/首次运行对照.json'
await mkdir('优化验收',{recursive:true})
for(const [idx,[method,dpr,muted]] of scenarios.entries()){
  const order=reference&&[reference,'dist']||['dist']
  if(idx%2)order.reverse()
  for(const dir of order){
    const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:method==='canvas2d'?['--disable-webgl']:['--enable-unsafe-swiftshader']})
    try{
      result.browser=browser.version()
      const path=dir+'/index.html'
      const sha256=createHash('sha256').update(await readFile(path)).digest('hex')
      const p=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:dpr,hasTouch:true,offline:true})
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.addInitScript(mute=>{
        const m=window.sample={times:[],taps:[],phases:[]}
        function tick(t){m.times.push(t);if(!m.stop)requestAnimationFrame(tick)}
        requestAnimationFrame(tick)
        window.GradientHost={environment:{muted:mute},ready:info=>{m.ready=performance.now();m.renderer=info.renderer}}
        document.addEventListener('pointerdown',()=>m.taps.push(performance.now()),true)
        new MutationObserver(()=>{
          const phase=document.body.dataset.phase
          if(m.phases.at(-1)?.phase!==phase)m.phases.push({phase,t:Math.round(performance.now())})
        }).observe(document,{subtree:true,attributeFilter:['data-phase']})
      },muted)
      await p.goto(pathToFileURL(path).href)
      await p.waitForFunction(()=>sample.ready)
      await p.evaluate(()=>{sample.begin=performance.now()})
      for(const i of [1,10,1,5]){
        await p.locator('.cell').nth(i).tap()
        await p.waitForTimeout(272)
      }
      await p.locator('#result[open] #poster').waitFor({timeout:5000})
      await p.waitForFunction(()=>performance.now()-sample.taps[0]>=3600)
      assert.match(await p.locator('#poster').getAttribute('aria-label'),/用了2步，丝滑度100%/)
      const metrics=await p.evaluate(()=>{
        const {times,taps,ready,begin,renderer,phases}=sample
        sample.stop=true
        function stats(a){
          const ms=a.slice(1).map((t,i)=>t-a[i]).sort((a,b)=>a-b)
          const rnd=x=>Math.round(x*10)/10
          return {frames:ms.length,fps:rnd(1000*ms.length/(a.at(-1)-a[0])),p95:rnd(ms[Math.floor(ms.length*.95)]),maxMs:rnd(ms.at(-1)),slowMs:ms.filter(x=>x>34).map(rnd)}
        }
        const first=times.findIndex(t=>t>=taps[0])
        const paint=performance.getEntriesByName('first-contentful-paint')[0]?.startTime
        return {renderer,readyMs:Math.round(ready),fcpMs:paint==null?null:Math.round(paint),
          firstTapMs:Math.round(taps[0]),beforeTapMaxMs:Math.round(Math.max(0,...times.slice(1,first+1).map((v,i)=>v-times[i]))),
          phases,play:stats(times.slice(Math.max(0,first-1))),sinceMeasurement:stats(times.filter(t=>t>=begin))}
      })
      assert.equal(metrics.renderer,method)
      assert.deepEqual(errors,[])
      const sample={build:dir==='dist'?'优化后':'优化前',run:idx+1,sha256,dpr,muted,...metrics}
      console.log(sample.build,idx+1,method,metrics.fcpMs,metrics.play)
      result.samples.push(sample)
      result.end=new Date().toISOString()
      await writeFile(out,JSON.stringify(result,null,2))
    }finally{await browser.close()}
  }
}
