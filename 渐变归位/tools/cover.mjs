import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-webgl']})
try{
  const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:3,offline:true})
  await page.goto(pathToFileURL('dist/index.html').href)
  await page.evaluate(()=>document.fonts.ready)
  // 只改封面排版。使用游戏首局实盘，高度中间的 480 像素对应导出图的 3:4 安全区。
  await page.addStyleTag({content:`
    header{top:87px;justify-content:center;padding:0;font-size:20px}
    main{inset:132px 0 auto}
    .play{width:266px}
    h1{font-size:12.45cqw;height:19cqw}
    .intro{margin-bottom:5cqw}
    .intro p{font-size:6.2cqw;min-height:11.7cqw;margin-top:3cqw}
    .intro p svg,.sound,nav,.caption,.steps{display:none}
    .card{padding:3cqw}
    .ribbon{display:none}
    #board{aspect-ratio:3/4}
    *{animation:none!important}`})
  await page.locator('#hint').evaluate(el=>el.textContent='你几步能复原？')
  await page.waitForTimeout(300)
  const safety=await page.evaluate(()=>['header','h1','#hint','.card'].map(s=>{
    const {top,bottom,left,right}=document.querySelector(s).getBoundingClientRect()
    return {s,top,bottom,left,right}
  }))
  if(!safety.every(b=>b.top>=80&&b.bottom<=560&&b.left>=0&&b.right<=360))throw Error(JSON.stringify(safety))
  await mkdir('评审素材',{recursive:true})
  await page.screenshot({path:'评审素材/渐变归位-封面待审.png'})
  console.log(safety)
}finally{await browser.close()}
