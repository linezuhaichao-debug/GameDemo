import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-webgl']})
try{
  const page=await browser.newPage({viewport:{width:200,height:200},deviceScaleFactor:1,offline:true})
  await page.goto(pathToFileURL('dist/index.html').href)
  await page.evaluate(()=>{
    const icon=document.querySelector('.brand svg').cloneNode(true)
    icon.setAttribute('viewBox','0 0 50 46')
    document.body.replaceChildren(document.querySelector('.icons'),icon)
    document.body.style.cssText='display:grid;place-items:center;background:linear-gradient(150deg,#8cddff,#5a91ed 65%,#958aff)'
    icon.style.cssText='width:168px;height:159px;filter:drop-shadow(0 8px 7px #274e8f59)'
  })
  await mkdir('评审素材',{recursive:true})
  await page.screenshot({path:'评审素材/渐变归位-图标待审.png'})
}finally{await browser.close()}
