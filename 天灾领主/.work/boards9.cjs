const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await b.newPage({viewport:{width:1218,height:868}})
 for(const [name,images] of Object.entries({'试玩预览':['hud9','hero9','forge9'],'锻造与穿戴':['forge9','reward9','wardrobe9'],'首领掉落与锻造':['boss9','report9','forge9'],'税率与派工':['tax4','flee4','pop4']})){
 const html='<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0b1a17;display:flex;align-items:center;justify-content:center;gap:12px;height:100vh}img{width:390px;border-radius:12px;outline:1px solid #cbb97e66}</style>'+images.map(k=>'<img src="'+k+'.jpg">').join('')
 require('fs').writeFileSync('.work/board9.html',html)
 await p.goto(pathToFileURL(path.resolve('.work/board9.html')).href)
 await p.evaluate(async()=>Promise.all([...document.images].map(x=>x.decode())))
 await p.screenshot({path:'demo/'+name+'.jpg',quality:97})
 }
 }finally{await b.close()}
})()
