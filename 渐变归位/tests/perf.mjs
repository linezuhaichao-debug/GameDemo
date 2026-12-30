import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-webgl']})
const samples=[]
try{
  // 在同一进程内重复打开完整版，记录首次运行和后续载入的差异。
  for(const path of ['index','index','feed']){
    const p=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:2,hasTouch:true,offline:true})
    await p.addInitScript(()=>{
      window.GradientHost={environment:{muted:true},ready:()=>{window.firstFrame=performance.now()}}
    })
    const file='dist/'+path+'.html'
    const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
    await p.goto(pathToFileURL(file).href)
    await p.waitForFunction(()=>window.firstFrame)
    await p.evaluate(()=>{
      const list=window.timings=[]
      function record(t){list.push(t);if(t-list[0]<3100)requestAnimationFrame(record)}
      requestAnimationFrame(record)
    })
    if(path==='index'){
      for(const i of [1,10,1,5]){
        await p.locator('.cell').nth(i).tap()
        await p.waitForTimeout(272)
      }
    }
    await p.waitForFunction(()=>timings.at(-1)-timings[0]>=3100)
    if(path==='index')await p.locator('body[data-phase=poster] #poster').waitFor({timeout:5000})
    samples.push(await p.evaluate(({path,sha256,order})=>{
      const delta=timings.slice(1).map((t,i)=>t-timings[i]).sort((a,b)=>a-b)
      return {path,sha256,order,readyMs:Math.round(firstFrame),frameCount:delta.length,
        avgFps:+(1000*delta.length/(timings.at(-1)-timings[0])).toFixed(1),
        p95Ms:+delta[Math.floor(delta.length*.95)].toFixed(2),slowFrames:delta.filter(t=>t>34).length,
        slowMs:delta.filter(t=>t>34).map(t=>Math.round(t))}
    },{path,sha256,order:samples.length+1}))
    await p.close()
  }
  await mkdir('P2验收',{recursive:true})
  await writeFile('P2验收/桌面帧采样.json',JSON.stringify({browser:browser.version(),time:new Date().toISOString(),samples},null,2))
  console.log(samples)
}finally{await browser.close()}
