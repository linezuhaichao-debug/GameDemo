import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFile,copyFile,mkdir} from 'node:fs/promises'
await mkdir('.local',{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-webgl']})
const size={width:720,height:1280}
const page=await browser.newPage({viewport:size,hasTouch:true,offline:true,recordVideo:{dir:'.local',size}})
const video=page.video()
await page.addInitScript(()=>{
  // 单独捕获本页声音，保留原 Web Audio 输出。
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dst,...args){
    const ctx=this.context
    if(dst===ctx.destination){
      if(!window.track){
        const dest=ctx.createMediaStreamDestination()
        window.track=dest
        const recorder=new MediaRecorder(dest.stream)
        const chunks=[]
        recorder.addEventListener('dataavailable',e=>chunks.push(e.data))
        window.stopSound=()=>new Promise(resolve=>{
          recorder.addEventListener('stop',async()=>resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))))
          recorder.stop()
        })
        recorder.start()
      }
      connect.call(this,window.track)
    }
    return connect.call(this,dst,...args)
  }
})
await page.goto(pathToFileURL('dist/index.html').href)
await page.evaluate(()=>document.fonts.ready)
const tap=async i=>page.locator('.cell').nth(i).tap()
await page.waitForTimeout(2450)
const from=Date.now()
await tap(1)
await page.waitForTimeout(1810)
await tap(10)
await page.waitForTimeout(2190)
await tap(1)
await page.waitForTimeout(1750)
await tap(5)
await page.locator('dialog[open]').waitFor({timeout:4500})
await page.waitForTimeout(3200)
const data=await page.evaluate(()=>window.stopSound())
console.log('录制时间',Date.now()-from)
await page.close();await browser.close()
await writeFile('.local/p1-sound.webm',Buffer.from(data))
await copyFile(await video.path(),'.local/p1-demo.webm')
