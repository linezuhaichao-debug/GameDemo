// 专项回归。比较最终可见的棋盘，确保静帧缓存不会遗漏新排列、纹理或尺寸。
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const dir='优化验收/'
const target='dist/index.html'
await mkdir(dir,{recursive:true})
const report={time:new Date().toISOString(),sha256:createHash('sha256').update(await readFile(target)).digest('hex'),cases:[]}
for(const soft of [false,true]){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:soft?['--disable-webgl']:['--enable-unsafe-swiftshader']})
  try{
    report.browser=browser.version()
    const page=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,offline:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(6500)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const tap=i=>page.locator('.cell').nth(i).tap()
    const board=page.locator('#board')
    const snap=async()=>{
      const png=await board.screenshot({animations:'disabled'})
      return createHash('sha256').update(png).digest('hex')
    }
    const swap=async(i,j)=>{
      await tap(i);await tap(j)
      await page.locator('body[data-phase=play]').waitFor()
    }
    await page.goto(pathToFileURL(target).href)
    await page.tap('#skip')
    await page.tap('#levels');await page.tap('.tabs button:last-child');await page.tap('.cardGrid button:last-child')
    const method=await page.locator('#art').getAttribute('data-renderer')
    assert.equal(method,soft?'canvas2d':'webgl2')
    assert.equal(await page.locator('.cell').count(),30)
    // 光晕在单独的画布上消退，比较时只截取其下的色块。
    await page.addStyleTag({content:'#light {visibility:hidden}'})
    const initial=await snap()
    await page.tap('#texture')
    const marked=await snap()
    assert.notDeepEqual(marked,initial)
    await page.tap('#texture')
    assert.deepEqual(await snap(),initial)
    await swap(1,23)
    assert.notDeepEqual(await snap(),initial)
    await swap(1,23)
    assert.deepEqual(await snap(),initial)
    for(let i=0;i<10;i++){
      await swap(i,29-i)
      if(i%3===0)await page.tap('#texture')
    }
    assert.equal(await page.locator('#moves').innerText(),'12')
    const moved=await snap()
    assert.notDeepEqual(moved,initial)
    const before=await page.locator('#art canvas').evaluate(el=>el.width)
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(w=>document.querySelector('#art canvas').width>w,before)
    await page.setViewportSize({width:360,height:640})
    await page.waitForFunction(w=>document.querySelector('#art canvas').width===w,before)
    assert.deepEqual(await snap(),moved)
    await page.reload()
    await page.addStyleTag({content:'#light {visibility:hidden}'})
    assert.equal(await page.locator('#moves').innerText(),'12')
    assert.deepEqual(await snap(),moved)
    if(!soft){
      await page.evaluate(()=>document.querySelector('#art canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await page.locator('#art[data-renderer=canvas2d]').waitFor()
      await swap(2,18)
      assert.equal(await page.locator('#moves').innerText(),'13')
      await page.tap('#texture')
      assert.notDeepEqual(await snap(),moved)
    }
    await page.tap('#reset')
    assert.equal(await page.locator('#moves').innerText(),'0')
    assert.deepEqual(errors,[])
    report.cases.push({method,cells:30,toggles:6,swaps:12,resize:true,reload:true,loss:soft?null:true,errors})
    console.log(method,'通过')
  }finally{await browser.close()}
}
await writeFile(dir+'绘制回归.json',JSON.stringify(report,null,2))
