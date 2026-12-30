const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const icons=process.argv[2]==='icons'
 const p=await b.newPage({viewport:{width:Number(process.argv[3])||1440,height:Number(process.argv[4])||900}})
 p.on('pageerror',e=>console.log(e))
 p.on('console',m=>{if(!m.text().includes('GPU stall'))console.log(m.text().slice(0,200))})
 await p.goto(require('url').pathToFileURL(path.resolve(icons?'demo/icons.html':'天灾领主-3D试玩.html')).href)
 if(icons){const dict=await p.evaluate(()=>window.atlas);fs.writeFileSync('demo/items.json',JSON.stringify(dict));return}
 await p.waitForTimeout(970)
 if(process.argv[5])await p.evaluate(process.argv[5])
 await p.waitForTimeout(380)
 await p.screenshot({path:'.work/'+process.argv[2]+'.jpg',quality:93})
 }finally{await b.close()}
})()
