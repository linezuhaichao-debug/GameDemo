import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const read=p=>readFile(p,'utf8').then(JSON.parse)
const targets=await read('渠道/targets.json')
const output='P2验收/'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-webgl']})
const report={time:new Date().toISOString(),browser:browser.version(),entries:[],checks:[],errors:[]}
const file=p=>pathToFileURL('dist/'+p).href
async function open(path,width=360,height=640,installed){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,offline:true})
  p.setDefaultTimeout(5400)
  p.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)})
  p.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url())})
  if(installed)await p.addInitScript(installed)
  await p.goto(file(path))
  await p.evaluate(()=>document.fonts.ready)
  return p
}
function testPort(){
  const data=new Map()
  window.trace=[]
  window.GradientHost={
    storage:{getItem:k=>data.get(k),setItem:(k,v)=>{data.set(k,v);trace.push(['write',k])}},
    environment:{insets:{top:20,bottom:10},muted:true},
    subscribe(fn){window.change=fn;return ()=>{window.change=null}},
    ready(info){trace.push(['ready',info])},
    share({png,text}){trace.push(['share',png.startsWith('data:image/png'),text]);return 'cancelled'},
    save(){throw Error('不允许')},copy(){return 'unsupported'},
    openFull({handoff}){trace.push(['nav',handoff]);return 'failed'}
  }
}
const tap=(p,i)=>p.locator('.cell').nth(i).tap()
const check=(p,phase)=>p.locator('body[data-phase='+phase+']').waitFor()
const shot=(p,title)=>p.screenshot({path:output+title+'.png'})
const done=label=>{report.checks.push(label);console.log(label)}
try{
  for(const {id,layout,entries} of targets){
    const dir=id==='web'?'':'channels/'+id+'/'
    const manifest=await read('dist/reports/'+id+'.json')
    for(const [name,info] of Object.entries(manifest.files)){
      const raw=await readFile('dist/'+dir+name)
      assert.equal(createHash('sha256').update(raw).digest('hex'),info.sha256)
      if(layout==='split'&&name.endsWith('.html')){
        assert.ok(!/<script(?! src="\.\/game\.js")/.test(raw.toString()))
        assert.ok(raw.toString().includes('href="./game.css"'))
      }
    }
    for(const entry of entries){
      const path=dir+(entry==='full'?'index':entry)+'.html'
      const p=await open(path,entry==='card'?375:360,entry==='card'?300:640,id==='web'?testPort:undefined)
      await check(p,entry==='full'?'play':'demo')
      assert.equal(await p.locator('.cell').count(),12)
      const rect=await p.locator('.cell').first().boundingBox()
      assert.ok(rect.width>=44&&rect.height>=44)
      if(entry!=='full'){
        await p.waitForTimeout(id==='web'?1690:240)
        assert.equal(await p.locator('#moves').innerText(),'0')
        if(id==='web'){
          const events=await p.evaluate(()=>trace)
          assert.equal(events.filter(([k])=>k==='write').length,0)
          assert.equal(events[0][1].entry,entry)
        }
        const pos=await p.locator('.cell').nth(1).boundingBox()
        await p.locator('.cell').nth(1).dispatchEvent('pointerdown',{isPrimary:true,pointerType:'touch',pointerId:41,button:0,clientX:pos.x,clientY:pos.y})
        await p.locator('.cell').nth(1).dispatchEvent('pointerup',{isPrimary:true,pointerType:'touch',pointerId:41,button:0,clientX:pos.x,clientY:pos.y+22})
        assert.equal(await p.locator('.cell[aria-pressed=true]').count(),0)
      }
      await tap(p,1);assert.equal(await p.locator('.cell').nth(1).getAttribute('aria-pressed'),'true')
      await tap(p,10);await check(p,'play')
      assert.equal(await p.locator('#moves').innerText(),'1')
      if(entry!=='full'&&id==='web'){
        await p.tap('#goFull')
        assert.equal(await p.locator('#trialAlert').innerText(),'暂时无法打开，请重试')
        assert.equal(await p.evaluate(()=>trace.find(([k])=>k==='nav')[1].steps),1)
      }else if(entry!=='full'){
        await p.tap('#goFull')
        await p.locator('body[data-entry=full][data-phase=play]').waitFor()
        assert.equal(await p.locator('#moves').innerText(),'1')
        assert.equal(await p.locator('#amount').innerText(),'2')
      }
      report.entries.push({id,entry,cell:[rect.width,rect.height]})
      console.log(id,entry,'通过')
      await p.close()
    }
  }
  done('多渠道独立启动、离线资源、文件指纹、演示隔离、划过容错、真实点击及跳转交接')
  const p=await open('index.html',390,844,testPort)
  assert.equal(await p.locator('.safe').evaluate(el=>el.getBoundingClientRect().top),20)
  await tap(p,1);await tap(p,10)
  await p.evaluate(()=>{change({hidden:true});dispatchEvent(new Event('pageshow'))})
  await p.waitForTimeout(420)
  assert.equal(await p.locator('#moves').innerText(),'0')
  await p.evaluate(()=>change({hidden:false,insets:{top:47,bottom:34}}))
  await check(p,'play')
  assert.equal(await p.locator('.safe').evaluate(el=>el.getBoundingClientRect().top),47)
  await shot(p,'宿主安全区')
  await tap(p,1);await tap(p,5);await check(p,'win')
  await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));change({hidden:false})})
  await p.waitForTimeout(1750);await check(p,'win')
  await p.evaluate(()=>dispatchEvent(new Event('pageshow')))
  await check(p,'poster')
  await p.tap('#share');await p.tap('#systemShare')
  assert.equal(await p.locator('#feedback').innerText(),'已取消分享')
  const message=await p.evaluate(()=>trace.find(([t])=>t==='share'))
  assert.ok(message[1]&&message[2].includes('100%'))
  await shot(p,'取消分享')
  await p.tap('#download')
  assert.match(await p.locator('#feedback').innerText(),/无法保存/)
  await p.tap('#copy');assert.match(await p.locator('#feedback').innerText(),/手动复制/)
  assert.equal(await p.evaluate(()=>trace.filter(([t])=>t==='ready').length),1)
  await p.close()
  done('页面与宿主双重暂停、静音冷启动、安全区更新、唯一就绪、分享取消、下载失败、手动复制')
  for(const [mode,width,height] of [['card',375,300],['feed',360,640]]){
    const tab=await open(mode+'.html',width,height)
    await tab.waitForTimeout(650)
    await shot(tab,mode+'-入口')
    await tap(tab,1);await tab.waitForTimeout(190);await shot(tab,mode+'-教学')
    await tap(tab,10);await check(tab,'play');await tap(tab,1);await tap(tab,5);await check(tab,'poster')
    await tab.waitForTimeout(480);await shot(tab,mode+'-结算')
    assert.equal(await tab.locator('#result button:visible').count(),mode==='card'?3:1)
    const next=await tab.locator('#next').boundingBox()
    assert.ok(next.y+next.height<=height&&next.x+next.width<=width)
    await tab.tap('#next');await tab.locator('body[data-entry=full][data-phase=play]').waitFor()
    assert.equal(await tab.locator('#themeName').innerText(),'薄荷湾')
    if(mode==='card'){
      await shot(tab,'横屏完整版')
      await tab.tap('#levels');await tab.tap('#close')
    }
    await tab.close()
  }
  done('300 像素短卡、推荐流单主按钮、完整结算与下一关')
  const lab=await open('lab.html',1200,890)
  const frame=lab.frameLocator('iframe')
  await check(frame,'play')
  await shot(lab,'联调台')
  await lab.click('#notch');await lab.click('#paused')
  assert.equal(await lab.locator('#veil').isVisible(),true)
  await lab.click('#paused');await lab.click('#notch')
  await lab.click('[data-entry=card]');await check(frame,'demo')
  await tap(frame,1);await tap(frame,10);await check(frame,'play')
  await frame.locator('#goFull').tap()
  await frame.locator('body[data-entry=full][data-phase=play]').waitFor()
  assert.equal(await frame.locator('#moves').innerText(),'1')
  await frame.locator('#settings').tap()
  await frame.locator('#sync').tap()
  assert.match(await frame.locator('#feedback').innerText(),/已同步/)
  await lab.selectOption('#store','denied')
  await frame.locator('body[data-entry=full][data-phase=play] #skip').tap()
  assert.equal(await frame.locator('#best').innerText(),'临时存档')
  await lab.selectOption('#mode','off')
  await frame.locator('#settings').tap()
  assert.equal(await frame.locator('#sync').count(),0)
  await lab.close()
  done('独立联调台离线运行、内存存档、首关交接、模拟同步、存储禁用和能力隐藏')
  assert.deepEqual(report.errors,[])
  report.passed=true
}finally{
  report.end=new Date().toISOString()
  await writeFile(output+'接入测试.json',JSON.stringify(report,null,2))
  await browser.close()
}
