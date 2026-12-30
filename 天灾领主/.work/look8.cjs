const {chromium}=require('playwright'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>console.log(e))
 const tap=async id=>p.locator('[data-act="'+id+'"]').last().tap(),wait=ms=>p.waitForTimeout(ms)
 const shot=async name=>{await wait(310);console.log(name,await p.locator('#card').evaluate(c=>[c.clientWidth,c.scrollWidth,c.clientHeight,c.scrollHeight]));await p.screenshot({path:'.work/'+name+'.jpg',quality:97})}
 const close=()=>tap('close')
 try{
 await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2]||'天灾领主-3D试玩.html')).href)
 await shot('first8')
 await p.addInitScript(()=>{const key='scourge.lords.three.demo.v1',s=JSON.parse(localStorage.getItem(key));Object.assign(s,{heroes:[0,1,2,3],team:[0,1,2],levels:[3,1,1,1],stars:[2,1,1,1],xp:65,copies:[1,0,0,0],step:4,cores:[6,4,5,3]});Object.assign(s.placed.find(x=>x.key==='smith'),{lv:3});localStorage.setItem(key,JSON.stringify(s))})
 await p.reload()
 for(const [j,k] of [[0,0],[1,1],[2,3]]){
  if(!j)await tap('forge');else await tap('again')
  await tap('kind:'+j);await tap('core:'+k);await tap('core:2')
  if(!j){await tap('core:1');await shot('forge8')}
  await tap('make');if(!j){await wait(520);await shot('item8')}
 }
 await close();await tap('heroes')
 for(let j=0;j<3;j++){await tap('slot:'+j);if(!j)await shot('ward8');await tap('wear:'+(384+j))}
 await shot('hero8');await close();await shot('hud8')
 for(const id of ['tavern','taxes','recruit','start']){await tap(id);await shot(id+'8');await close()}
 await p.setViewportSize({width:320,height:568})
 await shot('mini8');await tap('heroes');await shot('miniHero8');await close()
 await tap('forge');await tap('core:2');await tap('core:0');await tap('core:3');await shot('miniForge8')
 }catch(e){console.log(e);await shot('oops8')}finally{await b.close()}
})()
