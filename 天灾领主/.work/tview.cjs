const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
p.setDefaultTimeout(6500)
const tap=s=>p.locator(s).last().tap(),act=id=>tap('[data-act="'+id+'"]'),shot=name=>p.screenshot({path:'.work/'+name+'.jpg',quality:97})
p.on('pageerror',e=>console.log(e.message,e.stack.slice(0,200)))
try{
 await p.goto(pathToFileURL(path.resolve('天灾领主-3D试玩.html')).href)
 await tap('footer [data-act=taxes]');await act('levy:2');await shot('tax4')
 await act('setRate');await p.waitForTimeout(450);await shot('alert4')
 await act('speed');await act('speed')
 await p.locator('#toast.flight').waitFor();await p.waitForTimeout(440);await shot('flee4')
 await tap('footer [data-act=recruit]');await shot('pop4')
 await tap('#card [data-act=taxes]');await act('levy:0');await shot('light4')
 await p.setViewportSize({width:320,height:568});await act('levy:2');await shot('smalltax4')
 await act('economy');await shot('income4')
}catch(e){console.log(e.message);await shot('taxerror')}finally{await b.close()}
})()
