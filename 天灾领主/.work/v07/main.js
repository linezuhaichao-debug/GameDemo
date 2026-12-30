
import * as T from 'three'
import {S,rnd,building,rotor,person,sheep,tile,landscape,lane,Batch,kinds} from './art.js'
import {disaster,grove,foundation,forest,plotId,hpMax,repairCost,ticket,essence,monster} from './frontier.js'
import {gear,grades,gearId,canForge,forge,unlocked,usableBy,patterns,cores,roster,loadout,slots,available,stats,dress,draw,pool,drawCost,aggro} from './armory.js'
import {body,approach,route,contacts,knock,gap,obstacles,ground} from './field.js'
import {policies,queueLimit,arrivalSeconds,escapeSeconds,minimumPopulation,amount,loadEconomy,taxRate,productionRates,departureJob,settleSecond,works,workerRates,siteRates} from './tax.js'
import {commander} from './leaders.js'
const $=s=>document.querySelector(s)
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('#world'),antialias:true,powerPreference:'high-performance'})}
catch(error){
 document.body.innerHTML='<main style="margin:20vh auto;width:80%;max-width:480px;color:#ffe1a1;line-height:1.8"><h1>天灾领主</h1><p>当前环境无法启动 3D 画面。请使用支持 WebGL 2 的浏览器，或更新 Android 系统 WebView 后重试。</p><button class="primary" onclick="location.reload()">重试</button></main>'
 document.body.style.background='#172334'
 throw error
}
renderer.setPixelRatio(Math.min(innerWidth<=700?1.85:1.4,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0xb5d9e4)
scene.add(new T.HemisphereLight(0xfffffc,0xe0e2ff,1.48))
const sun=new T.DirectionalLight(0xffedc5,2.14)
sun.position.set(-13,24,9);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-24,right:24,top:21,bottom:-21,near:1,far:61});sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(innerWidth<=700?1024:2048,innerWidth<=700?1024:2048);sun.shadow.normalBias=.026;sun.shadow.bias=-.00022
scene.add(sun)
const camera=new T.OrthographicCamera(-16,16,9,-9,.1,140)
const target=new T.Vector3(0,.52,0)
const angle=.363,pitch=.749
let zoom=1,w,h,vh
function view(){
 w=innerWidth;h=innerHeight;vh=(w<=700||h>w?Math.max(23,27.5*h/w):Math.max(18,32*h/w))/zoom
 if(renderer.domElement.style.width!==w+'px'||renderer.domElement.style.height!==h+'px')renderer.setSize(w,h)
 Object.assign(camera,{top:vh/2,bottom:-vh/2,right:w/h*vh/2,left:-w/h*vh/2})
 camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(49).add(target)
 camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 scene.fog??=new T.Fog(0xc9e3ef,53,74)
}
view()
window.addEventListener('resize',()=>{cancelAim();view();hud()})
landscape(scene)
const initial=[['castle',0,0],['home',-2,1],['home',-3,1],['mill',-2,2],['farm',-3,2],['farm',-3,3],['wood',-2,-2],['mine',1,-3],['home',2,-2],['smith',-3,-2]]
const all=s=>Array.from(document.querySelectorAll(s))
const img=(i,cl='')=>`<img class="${cl}" src="${images[i]}" alt="">`
const icon=i=>`<svg aria-hidden="true"><use href="#${i}"/></svg>`
const btn=(action,label,off=false,cls='primary')=>`<button class="${cls}" data-act="${action}" ${off?'disabled':''}>${label}</button>`
const secondary=(a,l,off=false)=>btn(a,l,off,'secondary')
const resourceIds=['gold','food','woodR','stone','population'],resNames=['金币','粮食','木材','石料','人口']
const buildings={
 home:['民居',[20,0,35,8],'每座提供 4 个住房。被摧毁后，超出住房上限的领民会离开。'],
 farm:['农田',[15,0,22,0],'每座有 3 个岗位，每名农夫每秒产出 0.6 粮食。'],
 wood:['伐木场',[15,10,16,10],'每座有 4 个岗位，每名伐木工每秒产出 0.6 木材。'],
 mine:['采石场',[25,10,35,5],'每座有 4 个岗位，每名采石工每秒产出 0.4 石料。'],
 smith:['工坊',[45,0,40,26],'全城仅一座。升级解锁更高品质的装备，耐久归零后可原地维修。'],
 wall:['栅墙',[5,0,15,6],'可放在右路或下路，吸引怪物攻击。耐久归零后消失，需重新建造。'],
 mill:['风车',[15,0,14,5],'在这里管理全城的农夫、伐木工和采石工。'],
 castle:['领主堡',[60,40,65,45],'每级提升城防与征税收入，解锁更高级建筑。']
}
const isWorkplace=key=>works.some(w=>w.id===key)
const permanent=b=>b.key==='smith'||b.key==='castle'
const maxLevel=b=>b.key==='smith'?grades.length:3
const canUpgrade=b=>!isWorkplace(b.key)&&!['home','mill'].includes(b.key)
const welcomeCost=20
function initBuilding(key,i,j,id,fixed=false){
 const b={key,i,j,id,lv:1,wait:fixed?0:3,fixed}
 b.hp=hpMax(b)
 return b
}
const fresh=()=>({version:4,res:[320,175,160,110],tickets:2,drops:[],people:9,jobs:[4,3,2],rate:1,pressure:0,carry:[0,0,0,0],escaped:0,week:1,weather:0,used:[0],heroes:[],team:[],stars:[0,0,0,0],bag:gear.map(()=>0),equipment:loadout(),ordered:false,positions:{},cores:[1,1,0,0],cleared:[],accepted:0,queue:3,arrival:0,time:0,tick:0,wins:0,step:0,report:null,placed:initial.map(([key,i,j],id)=>initBuilding(key,i,j,id,true)),next:initial.length})
const keySave='scourge.lords.three.demo.v1'
let state=fresh(),storeOK=true,legacy=false
function migrate(s){
 if(s.version===4)return s
 legacy=true
 // Refund retired structures once. The original pre-placed foundations were free.
 for(const t of s.placed.filter(b=>b.key==='tower')){
  for(let lv=t.fixed?1:0;lv<t.lv;lv++){
   const factor=lv===0?1:lv===1?1:lv*1.3
   ;[45,0,40,25].forEach((v,j)=>s.res[j]+=Math.ceil(v*factor))
  }
 }
 s.placed=s.placed.filter(b=>b.key!=='tower')
 if(s.version===3){
  if(s.report){s.report.damage=s.report.damage.slice(0,4);s.report.broken=s.report.broken.filter(id=>s.placed.some(b=>b.id===id))}
  s.version=4
  return s
 }
 delete s.tools;delete s.sites;delete s.stock
 s.equipment??=loadout();s.positions??={};s.ordered??=false
 s.bag=gear.map((_,k)=>s.bag?.[k]||0)
 s.placed.forEach(b=>{b.hp=hpMax(b)})
 Object.assign(s,{version:4,cores:[1,1,0,0],cleared:s.placed.filter(b=>tile(b.i,b.j)&&forest(b.i,b.j)).map(b=>plotId(b.i,b.j)),queue:3,arrival:0,accepted:0,step:0})
 if(s.report)s.report={win:s.report.win,kills:s.report.kills,damage:(s.report.damage||[]).slice(0,4),loot:[0,0,0,0],broken:[]}
 return s
}
try{let st=JSON.parse(localStorage.getItem(keySave));if(st&&st.placed?.some(b=>b.key==='castle'&&b.id===0))state=migrate(st)}catch{storeOK=false}
loadEconomy(state)
state.tickets??=Math.max(0,2-state.heroes.length)
state.drops??=[]
state.bag=gear.map((_,i)=>state.bag[i]||0)
let refunded=false,converted=0
function clearSite(b){
 const key=plotId(b.i,b.j)
 if(tile(b.i,b.j)&&forest(b.i,b.j)&&!state.cleared.includes(key))state.cleared.push(key)
}
// Consolidate legacy workshops once, keeping the highest level and the free original foundation.
const oldShops=state.placed.filter(b=>b.key==='smith').sort((a,b)=>b.lv-a.lv||b.hp-a.hp||Number(b.fixed)-Number(a.fixed))
const smithRefund=[0,0,0,0]
if(oldShops.length){
 const main=oldShops[0],freeBase=oldShops.some(b=>b.fixed)
 const refund=c=>c.forEach((v,i)=>{state.res[i]+=v;smithRefund[i]+=v})
 for(const b of oldShops){
  if(!b.fixed&&(b!==main||freeBase))refund(b.paid||cost('smith'))
  if(b===main)continue
  for(let lv=1;lv<b.lv;lv++)refund(cost('smith',lv))
  clearSite(b)
 }
 main.fixed=true
 state.placed=state.placed.filter(b=>b.key!=='smith'||b===main)
}
for(const b of state.placed)if(!b.hp&&!permanent(b))clearSite(b)
state.placed=state.placed.filter(b=>b.hp||permanent(b))
// Convert existing housing into separate dwellings where the map has space.
for(const b of [...state.placed]){
 if(canUpgrade(b)||b.lv<=1)continue
 const health=b.hp/hpMax(b)
 for(let lv=1;lv<b.lv;lv++){
  const plots=[]
  if(b.key==='home')for(let i=-4;i<=4;i++)for(let j=-3;j<=4;j++){
   if(tile(i,j)&&(!forest(i,j)||state.cleared.includes(plotId(i,j)))&&!state.placed.some(t=>t.i===i&&t.j===j))plots.push({i,j,d:Math.hypot(i-b.i,j-b.j)})
  }
  const pos=plots.sort((a,b)=>a.d-b.d)[0]
  if(pos){
   const extra=initBuilding('home',pos.i,pos.j,state.next++)
   extra.wait=0;extra.hp=Math.ceil(hpMax(extra)*health)
   state.placed.push(extra);converted++
  }else{
   cost(b.key,lv).forEach((v,k)=>state.res[k]+=v);refunded=true
  }
 }
 b.lv=1;b.wait=0;b.hp=Math.ceil(hpMax(b)*health)
}
state.stars??=roster.map((_,i)=>state.heroes.includes(i)?1:0)
let focusId=state.team[0]??state.heroes[0]??0,tabSlot=0,chosenGear=0
const leaders=[]
let aim=null,rocks=[],focused=null,woodTarget=null,preferred=null
let mode='',paused=false,speed=1,selected=null,moving=null,inspecting=null,battle=null,toastUntil=0,panelTrigger
let clock=0
function persist(){
 if(battle)return
 try{localStorage.setItem(keySave,JSON.stringify(state))}catch{storeOK=false}
}
window.addEventListener('pagehide',persist)
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.suspendGame?.()})
const cl=(n,min,max)=>Math.max(min,Math.min(max,n)),dist=(x,z,a,b)=>Math.hypot(a-x,b-z)
const tileAt=(i,j)=>state.placed.find(b=>b.i===i&&b.j===j)
const find=id=>state.placed.find(b=>b.id===id)
const active=b=>b.wait<=0&&b.hp>0
const level=b=>b.hp>0?b.lv-(active(b)?0:1):0
const sum=k=>state.placed.reduce((n,b)=>n+(b.key===k?level(b):0),0)
const cap=()=>4*workplaceCount('home')
const workplaceCount=k=>state.placed.filter(b=>b.key===k&&active(b)).length
const seats=()=>works.map(w=>w.seats*workplaceCount(w.id))
function reconcileTown(){
 const s=state,before=s.people
 seats().forEach((n,i)=>s.jobs[i]=Math.min(n,s.jobs[i]))
 s.people=Math.min(s.people,cap())
 for(let extra=s.jobs.reduce((n,v)=>n+v,0)-s.people;extra>0;extra--)s.jobs[s.jobs.indexOf(Math.max(...s.jobs))]--
 if(s.people<=minimumPopulation){s.pressure=0;if(s.rate===2)s.rate=1}
 return before-s.people
}
const oldLoss=reconcileTown()
const free=()=>state.people-state.jobs.reduce((a,b)=>a+b,0)
const keep=()=>find(0)
const workshop=()=>state.placed.find(b=>b.key==='smith')
const levelLimit=b=>permanent(b)?maxLevel(b):Math.min(maxLevel(b),sum('castle')+1)
const castleHP=()=>hpMax(keep())
const damaged=()=>state.placed.filter(b=>b.hp<hpMax(b))
const broken=()=>state.placed.filter(b=>!b.hp)
const danger=()=>state.time>=60
const days=()=>Math.min(7,Math.floor(state.time/30)+1)
const production=(index=state.rate)=>productionRates(state,index,sum('castle'))
function cost(type,l=1){
 if(type==='home'&&!state.placed.some(b=>b.key==='home'))return [20,0,0,0]
 let x=buildings[type][1].map(n=>Math.ceil(n*l*(l===1?1:1.3)))
 return x
}
const enough=c=>c.every((v,i)=>state.res[i]>=v)
const pay=c=>{if(!enough(c)){toast('资源不足，可调整税率或分配领民');return false} c.forEach((v,i)=>state.res[i]-=v);return true}
const price=c=>`<span class="price">${c.map((v,i)=>v?img(resourceIds[i])+`<span class="${v>state.res[i]?'danger':''}">${v}</span>`:'').join('')||'免费'}</span>`
function toast(t){$('#toast').classList.remove('flight');$('#toast').textContent=t;$('#toast').classList.add('on');toastUntil=performance.now()+2400}
const models=new Map(),units=[],animals=[],puffs=[],rotors=[],floats=[],woods=new Map(),plots=new Map(),damageTags=new Map()
const templates=new Map()
function template(name,make){
 if(!templates.has(name))templates.set(name,make())
 return templates.get(name).clone()
}
function model(key,lv=1,cold=false){return template(key+lv+(cold?'-cold':''),()=>building(key,lv,cold))}
function marker(cls,body){
 let m=document.createElement('div');m.className=cls;m.innerHTML=body;$('#marks').appendChild(m);return m
}
const projected=new T.Vector3()
function project(m,x,y,z){
 projected.set(x,y,z).project(camera);m.style.left=(projected.x+1)*w*.5+'px';m.style.top=(1-projected.y)*h*.5+'px'
}
function pop(text,x,y,z){let el=marker('floating',text);floats.push({x,y,z,el,t:0})}
// Use screen-space labels so income stays legible at any zoom. One group follows each building.
const incomeLabels=[]
function clearIncome(){
 for(const label of incomeLabels)label.el.remove()
 incomeLabels.length=0
}
function showIncome(receipts){
 clearIncome()
 const groups=new Map()
 for(const row of receipts){
  if(!groups.has(row.id))groups.set(row.id,[])
  groups.get(row.id).push(row)
 }
 for(const [id,rows] of groups){
  const site=find(id)
  if(!site)continue
  const el=marker('incomeFloat',rows.map(({resource,count})=>
   `<span data-resource="${resourceIds[resource]}" aria-label="${resNames[resource]}增加 ${count}">${img(resourceIds[resource])}<b>+${count}</b></span>`
  ).join(''))
  el.dataset.site=id
  if(!id)el.classList.add('castleIncome')
  incomeLabels.push({el,site,born:clock,duration:1.95*(1+(speed-1)*.48),height:{castle:5.8,farm:.8,wood:2.1,mine:2.15}[site.key]})
 }
 // Measure only when the labels are created, never in the render loop.
 for(const label of incomeLabels){label.width=label.el.offsetWidth;label.size=label.el.offsetHeight}
}
function projectIncome(){
 if(!incomeLabels.length)return
 if(battle||clock-incomeLabels[0].born>=incomeLabels[0].duration){clearIncome();return}
 const t=(clock-incomeLabels[0].born)/incomeLabels[0].duration
 const rise=29*(1-Math.pow(1-t,1.55))
 const opacity=Math.min(1,t*13,(1-t)*3.8)
 for(const label of incomeLabels){
  const {site,el,height}=label
  const [x,y]=asScreen(site.i*S,height,site.j*S)
  label.x=x;label.y=y-rise
  el.hidden=!!selected||!models.has(site.id)||x<0||x>w||y<0||y>h+40
  if(!el.hidden&&site.id===0)crown.hidden=true
 }
 // Work upwards from the front row when adjacent roofs overlap on a narrow screen.
 incomeLabels.sort((a,b)=>b.y-a.y)
 for(let i=0;i<incomeLabels.length;i++){
  const curr=incomeLabels[i],el=curr.el
  if(el.hidden)continue
  for(let k=0;k<i;k++){
   const prev=incomeLabels[k]
   if(prev.el.hidden||Math.abs(curr.x-prev.x)>(prev.width+curr.width)/2+2)continue
   if(Math.abs(curr.y-prev.y)<Math.max(curr.size,prev.size)+3)curr.y=prev.y-prev.size-3
  }
  el.style.left=curr.x+'px';el.style.top=curr.y+'px';el.style.opacity=opacity
 }
}
function sync(){
 syncWoods()
 for(const tag of damageTags.values())tag.remove()
 damageTags.clear()
 for(let g of models.values()){scene.remove(g);if(g.tag)g.tag.remove()}
 models.clear();rotors.length=0
 for(const b of state.placed){
  const obj=model(b.key,b.lv,b.key==='smith'&&!b.hp)
  obj.position.set(b.i*S,.04,b.j*S);obj.userData.id=b.id
  if(b.key==='wall'&&b.i===0)obj.rotation.y=Math.PI/2
  if(b.hp&&b.key==='mill'){const a=template('rotor',rotor);a.rotation.z=.55;obj.add(a);rotors.push(a)}
  if(b.wait>0)obj.tag=marker('mark','施工中')
  models.set(b.id,obj);scene.add(obj)
 }
 for(let p of puffs)scene.remove(p.mesh)
 puffs.length=0
 for(let house of state.placed.filter(b=>['smith','home'].includes(b.key))){
  for(let i=0;i<4;i++){
   let mesh=template('smoke',()=>new T.Mesh(new T.IcosahedronGeometry(.157,0),new T.MeshBasicMaterial({color:0xfff4df,transparent:true,opacity:.37,depthWrite:false})))
   puffs.push({mesh,house,time:rnd()+i});scene.add(mesh)
  }
 }
 for(let u of units)scene.remove(u.obj)
 units.length=0
 refreshResidents()
 syncLeaders()
}
function refreshResidents(){
 const count=Math.min(22,state.people)
 while(units.length>count)scene.remove(units.pop().obj)
 for(let i=units.length;i<count;i++){
  const obj=template('p'+i%4,()=>person(i%4))
  const sites=state.placed.filter(b=>['mine','wood','farm','smith','home'].includes(b.key))
  const b=sites[i%sites.length]||keep()
  let path=i===0?[[-8,.12],[0,.2]]:i===1?[[-1,3],[.1,4.2],[.02,8.98]]:b.j>0?[[0,2.42],[.14,4.23],[b.i*S,4.2],[b.i*S,b.j*S-1]]:[[3,.1],[b.i*S,.05],[b.i*S,b.j*S+1.08]]
  scene.add(obj);units.push({obj,path,phase:rnd()*22,pace:.11+rnd()*.073})
 }
}
for(let i=0;i<6;i++){
 const obj=template('lamb',sheep);scene.add(obj)
 animals.push({obj,x:1.65+rnd()*4.1,z:5.26+rnd()*2.34})
}
const crown=marker('mark',icon('crown')+'晨曦堡')
const gateMark=marker('mark approach east',icon('swords')+'右路')
const roadMark=marker('mark approach south',icon('swords')+'下路')
function animateTown(dt){
 for(let r of rotors)r.rotation.z-=dt*.71
 for(let b of state.placed){
  let obj=models.get(b.id);if(!obj)continue
  if(obj.tag){
   if(!active(b)){obj.scale.y=b.lv>1?1:.1+.9*(1-b.wait/3);obj.tag.textContent='建造中 '+Math.ceil(b.wait)+'s';project(obj.tag,obj.position.x,2,obj.position.z)}
   else{obj.tag.remove();obj.tag=null;obj.scale.y=1}
  }
 }
 for(let u of units){
  if(!u.path)continue
  let {obj,path}=u
  u.phase+=dt*u.pace
  let max=path.length-1,raw=u.phase%(2*max),f=raw<max?raw:2*max-raw,k=Math.min(Math.floor(f),max-1),l=f-k
  let [x,z]=path[k],[X,Z]=path[k+1],a=x+(X-x)*l,c=z+(Z-z)*l
  obj.position.set(a,.061+(a<-9.44?.23+.34*Math.sin(Math.PI*(a+15.65)/6.2):0)+Math.abs(Math.sin(clock*8+u.phase))*.075,c)
  obj.rotation.y=Math.atan2(X-x,Z-z)+(raw>=max?Math.PI:0);obj.rotation.z=Math.sin(clock*8+u.phase)*.082
 }
 for(let [i,a] of animals.entries()){
  const t=i*14+clock*.28
  a.obj.position.set(a.x+.48*Math.sin(t),.04,a.z+.53*Math.cos(t));a.obj.rotation.y=t+1.55
  a.obj.visible=!battle&&!tileAt(Math.round(a.obj.position.x/S),Math.round(a.obj.position.z/S))
 }
 for(let p of puffs){
  let b=p.house,smith=b.key==='smith',t=(clock*.76+p.time)%4
  p.mesh.position.set(b.i*S+(smith?.56:.46)+t*.117,(smith?2.13:1.67)+t*.39,b.j*S-(smith?.31:.47))
  p.mesh.scale.setScalar(.53+t*.176);p.mesh.visible=active(b)
 }
 animateFrontier(dt)
 for(let i=floats.length-1;i>=0;i--){
  let f=floats[i];f.t+=dt*1.1;project(f.el,f.x,f.y+f.t,f.z);f.el.style.opacity=1-f.t*.72
  if(f.t>1.34){f.el.remove();floats.splice(i,1)}
 }
}
const objectives=[['抽取第一位英雄','tavern'],['在工坊锻造一件装备','forge'],['给英雄穿上装备','outfit'],['点击西桥，接纳一名领民','bridge'],['派英雄伐木，开拓一块地','logging'],['抽取第二位英雄','tavern'],['守住右路和下路','start']]
function advanceQuest(n){
 if(state.step!==n)return
 state.step++
 state.res[0]+=25
 toast('手令完成 · 获得 25 金币')
}
function checkQuests(){
 const st=state.step
 if([state.heroes.length,state.bag.some(Boolean),state.equipment.some(a=>a.some(k=>k>=0)),state.accepted,state.cleared.length,state.heroes.length>=2,state.wins][st]){
  advanceQuest(st);checkQuests()
 }
}
function layout(){
 $('#stock').innerHTML=resourceIds.map((k,i)=>`<button data-act="${i===4?'recruit':'economy'}" class="resource">${img(k)}<div><b id="res${i}"></b><small>${resNames[i]}</small></div></button>`).join('')
 $('#build').innerHTML=kinds.map((k,i)=>`<button class="slot" data-act="place:${k}" id="s-${k}"><small>${i+1}</small>${img(k)}<span>${buildings[k][0]}</span></button>`).join('')
 for(let [id,label,k,target] of [['taxes','征税','tax','social'],['recruit','领民','population','social'],['tavern','招募英雄','','military'],['heroes','英雄','hero','military'],['forge','工坊','smith','military']]){
  $('#'+target).insertAdjacentHTML('beforeend',`<button class="orb" data-act="${id}"><span class="medal ${id}">${k?img(k):''}<b id="badge-${id}" hidden>!</b></span>${label}</button>`)
 }
 all('.slot').forEach((b,i)=>{
  b.onpointerenter=e=>{if(e.pointerType!=='touch'&&!selected){$('#tip').hidden=false;$('#tip').innerHTML=`<strong>${buildings[kinds[i]][0]}</strong>${kinds[i]==='smith'&&workshop()?' · Lv.'+workshop().lv:price(cost(kinds[i]))}<p>${buildings[kinds[i]][2]}</p>`}}
  b.onpointerleave=()=>$('#tip').hidden=true
 })
 $('#build').insertAdjacentHTML('beforeend',btn('repairs',icon('gear')+'<span>维修</span>',false,'upkeep')+btn('builder',icon('cross')+'收起',false,'drawer-end'))
}
function timer(n){const s=Math.max(0,Math.ceil(n));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function hud(){
 const d=disaster[state.weather]
 resourceIds.forEach((k,i)=>$('#res'+i).textContent=i===4?state.people+'/'+cap():state.res[i]>=10000&&innerWidth<=700?(state.res[i]/10000).toFixed(1)+'万':Math.floor(state.res[i]).toLocaleString())
 $('#level').textContent='Lv.'+keep().lv
 $('#week').textContent='第 '+state.week+' 周　·　第 '+days()+' 天'
 $('#storm').innerHTML=(state.weather===0?icon('snow'):'')+d.name
 $('#weather').style.setProperty('--pos',state.weather*100/3+'%')
 $('#timer').innerHTML=icon('clock')+(!keep().hp?'城堡损毁<b>已停战</b>':battle?'怪物来袭<b>战斗中</b>':'兽潮倒计时<b>'+timer(210-state.time)+'</b>')
 $('#start').innerHTML=icon('swords')+(battle?'正在守城':keep().hp?'提前迎战':'维修城堡')
 $('#start').disabled=!!battle
 $('#step').textContent=state.step>=7?'周常':(state.step+1)+' / 7'
 $('#objective').textContent=!state.placed.some(b=>b.key==='home')?'重建民居 · 仅需 20 金':!keep().hp?'维修领主堡':workshop()?.hp===0?'维修工坊':objectives[state.step]?.[0]||'守住右路和下路'
 $('#progress i').style.width=(battle?battle.wave/3:state.step/7)*100+'%'
 $('[data-act="pause"]').innerHTML=icon(paused?'play':'pause')
 $('[data-act="speed"]').textContent=speed+'×'
 taxHud()
 $('#badge-recruit').hidden=!free();$('#badge-recruit').textContent=free()
 $('#badge-forge').hidden=workshop()?.hp!==0&&(!state.heroes.length||state.bag.some(Boolean))
 $('#badge-tavern').hidden=!pool(state).length||state.tickets<drawCost
 $('#badge-heroes').hidden=!(state.heroes.length&&state.bag.some((_,k)=>available(state,k)>0))
 for(let k of kinds){
  const shop=k==='smith'&&workshop(),button=$('#s-'+k)
  if(k==='smith'){
   button.dataset.act=shop?'inspect:'+shop.id:'place:smith'
   button.querySelector('small').textContent=shop?'Lv.'+shop.lv:'5'
   button.querySelector('span').textContent=shop?(shop.hp?'管理工坊':'维修工坊'):'建造工坊'
  }
  button.classList.toggle('dull',!shop&&!enough(cost(k)))
  $('#s-'+k).classList.toggle('selected',selected===k)
 }
 $('footer').hidden=!!battle;$('#battle').hidden=!battle
 $('#central').hidden=!paused&&!selected
 const status=[paused,selected,moving,selected&&choice?.ok,innerWidth,innerHeight].join('/')
 if($('#central').dataset.last===status)return
 $('#central').dataset.last=status
 document.body.classList.toggle('paused',paused)
 if(paused)$('#central').innerHTML='游戏已暂停 '+secondary('pause','继续')
 else if(selected)$('#central').innerHTML=`<span>${moving!==null?'搬迁':'建造'}${buildings[selected][0]} · ${mobile()?choice?.ok?'轻点空地或拖动选址':'此处无法放置':'点亮格放置'}</span>${moving!==null?'':price(cost(selected))}${btn('cancel','取消',false,mobile()?'secondary':'')}${mobile()?btn('placeit',moving!==null?'确认搬迁':'确认建造',!choice?.ok):''}`
}
layout()
let controlDrag=false


const mobile=()=>innerWidth<=700||innerHeight>innerWidth
const canvas=$('#world'),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.08),ndc=new T.Vector2()
let grid=new T.Group(),ghost=null,choice=null,slotOpen=false
scene.add(grid)
const touches=new Map()
let dragOrigin=null,pinch=0,dragged=false
function groundAt(x,y){
 ndc.set(x/w*2-1,-y/h*2+1);ray.setFromCamera(ndc,camera)
 return ray.ray.intersectPlane(plane,new T.Vector3())
}
function pan(x,z){
 target.x=cl(target.x+x,-14,14);target.z=cl(target.z+z,-10,14);view()
}
function resetView(){
 target.set(0,.84,.7);view()
}
function scale(newZoom,x=w/2,y=h/2){
 const before=groundAt(x,y);zoom=cl(newZoom,.81,3.25);view();const after=groundAt(x,y)
 pan(before.x-after.x,before.z-after.z)
}
function legal(i,j){
 const existing=tileAt(i,j)
 const road=selected==='wall'&&((j===0&&i>=2&&i<=4)||(i===0&&j>=2&&j<=4))
 return !!(selected&&(tile(i,j)||road)&&!woods.has(plotId(i,j))&&(!existing||existing.id===moving))
}
const square=new T.PlaneGeometry(S*.93,S*.93)
const cellMat=new T.MeshBasicMaterial({color:0xcdf8ff,transparent:true,opacity:.31,depthWrite:false})
const edgeMat=new T.LineBasicMaterial({color:0xf2ffdc,transparent:true,opacity:.91})
const edgeGeo=new T.EdgesGeometry(square)
const brush=new T.MeshBasicMaterial({color:0x6dffae,transparent:true,opacity:.66,depthWrite:false})
const chosen=new T.Mesh(square,brush);chosen.rotation.x=-Math.PI/2;chosen.visible=false;scene.add(chosen)
function cancelBuild(){
 if(moving!==null&&models.has(moving))models.get(moving).visible=true
 moving=null;selected=null;choice=null;chosen.visible=false;grid.clear()
 if(ghost){scene.remove(ghost);ghost.material.dispose();ghost=null}
 canvas.classList.remove('construct');$('#tip').hidden=true;document.body.classList.remove('placing')
}
function buildMode(type,id=null){
 if(type==='smith'&&id===null&&workshop()){cancelBuild();hud();inspecting=workshop().id;openPanel('inspect');return}
 if(battle||(!kinds.includes(type)&&!(type==='mill'&&!state.placed.some(b=>b.key==='mill'))))return
 if(selected===type&&id===null){cancelBuild();hud();return}
 cancelBuild()
 if(id===null&&!enough(cost(type))){toast('资源不足 · 需要 '+cost(type).map((v,i)=>v?resNames[i]+v:'').filter(Boolean).join('、'));return}
 selected=type;moving=id;slotOpen=false;document.body.classList.remove('expanded');document.body.classList.add('placing')
 if(moving!==null)models.get(moving).visible=false
 for(let i=-4;i<=4;i++)for(let j=-3;j<=4;j++)if(legal(i,j)){
  const g=new T.Mesh(square,cellMat);g.rotation.x=-Math.PI/2;g.position.set(i*S,.099,j*S)
  g.add(new T.LineSegments(edgeGeo,edgeMat));grid.add(g)
 }
 canvas.classList.add('construct')
 ghost=model(type,id!==null?find(id).lv:1)
 ghost.material=ghost.material.clone();ghost.material.transparent=true;ghost.material.opacity=.81
 ghost.visible=false;scene.add(ghost)
 if(mobile()){
  const places=grid.children.map(g=>({i:Math.round(g.position.x/S),j:Math.round(g.position.z/S)}))
  const ideal=preferred|| (type==='wall'?[3,0]:[-1,2]);preferred=null
  function rank(p){
   const [px,py]=asScreen(p.i*S,0,p.j*S)
   return dist(p.i,p.j,...ideal)+(px<22||px>w-22||py<Math.min(220,h*.32)||py>h-130?100:0)
  }
  places.sort((a,b)=>rank(a)-rank(b))
  if(places[0])previewCell(places[0].i,places[0].j)
 }
 if(!grid.children.length){cancelBuild();toast('没有空地，请先搬迁或拆除建筑')}
 hud()
}
function previewCell(i,j){
 if(!selected)return
 let ok=legal(i,j)
 choice={i,j,ok}
 ghost.rotation.y=selected==='wall'&&i===0?Math.PI/2:0
 ghost.visible=true;ghost.position.set(i*S,.111,j*S);ghost.material.color.set(ok?0xffffff:0xff6262)
 chosen.visible=true;chosen.position.set(i*S,.127,j*S);brush.color.set(ok?0x75ffb2:0xed4222)
 
}
function place(){
 if(!choice?.ok||!legal(choice.i,choice.j)){toast('请选择高亮的空地');return}
 const {i,j}=choice
 if(moving===null){
  if(selected==='smith'&&workshop()){cancelBuild();hud();toast('全城只能有一座工坊');return}
  const paid=cost(selected)
  if(!pay(paid))return
  state.placed.push({...initBuilding(selected,i,j,state.next++),fixed:selected==='smith',paid})
  toast(buildings[selected][0]+'已开工，3 秒后竣工')
 }else{
  const b=find(moving);b.i=i;b.j=j;toast('已迁至新址')
 }
 paused=false;cancelBuild();sync();hud();persist()
}
function tap(x,y){
 if(slotOpen){toggleBuild(false);return}
 const world=groundAt(x,y),i=Math.round(world.x/S),j=Math.round(world.z/S)
 if(selected){
  previewCell(i,j)
  if(!mobile())place()
  else hud()
  return
 }
 if(paused)return
 const prize=pickDrop(x,y)
 if(prize){fetchDrop(prize);return}
 if(battle)return
 let hit=ray.intersectObjects([...models.values(),...Array.from(woods.values(),t=>t.obj)],false)[0]
 const tree=hit?.object.userData.tree??(!hit?woods.get(plotId(i,j))?.key:null)
 if(tree){woodTarget=tree;openPanel('woodcut');return}
 if(!hit&&i<=-4&&i>=-6&&j===0){welcome();return}
 if(!hit&&plots.has(plotId(i,j))){preferred=[i,j];toggleBuild(true);return}
 const b=hit?find(hit.object.userData.id):tileAt(i,j)
 if(b){inspecting=b.id;openPanel('inspect')}
}
function span(){let [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.addEventListener('pointerdown',e=>{
 if(e.button>0)return
 canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(touches.size===1){
  dragOrigin={x:e.clientX,y:e.clientY};dragged=false
  if(!selected&&!slotOpen&&!paused&&!mode){
   const a=pickHero(e.clientX,e.clientY)
   if(a){
    aim={a,tx:a.x,tz:a.z};focused=a.id;drawAim()
    return
   }
  }
  const pt=groundAt(e.clientX,e.clientY)
  controlDrag=!!(selected&&choice&&dist(pt.x,pt.z,choice.i*S,choice.j*S)<2)
 }else{cancelAim();pinch=span();dragged=true;controlDrag=false}
})
canvas.addEventListener('pointermove',e=>{
 if(!touches.has(e.pointerId)){
  if(e.pointerType==='mouse'&&selected&&!mobile()){const pt=groundAt(e.clientX,e.clientY);let i=Math.round(pt.x/S),j=Math.round(pt.z/S);if(choice?.i!==i||choice?.j!==j)previewCell(i,j)}
  return
 }
 let prev=touches.get(e.pointerId)
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(touches.size>=2){
  const [a,b]=touches.values(),nextSpan=span()
  if(pinch>0)scale(zoom*nextSpan/pinch,(a.x+b.x)/2,(a.y+b.y)/2)
  pinch=nextSpan;return
 }
 if(Math.hypot(dragOrigin.x-e.clientX,dragOrigin.y-e.clientY)>6)dragged=true
 if(!dragged)return
 if(aim){aimAt(e.clientX,e.clientY);return}
 const nextPt=groundAt(e.clientX,e.clientY)
 if(controlDrag&&selected){
  let i=Math.round(nextPt.x/S),j=Math.round(nextPt.z/S)
  if(choice?.i!==i||choice?.j!==j){previewCell(i,j);hud()}
 }else{let before=groundAt(prev.x,prev.y);pan(before.x-nextPt.x,before.z-nextPt.z)}
})
function release(e){
 if(!touches.has(e.pointerId))return
 touches.delete(e.pointerId)
 if(aim){
  if(e.type==='pointerup'&&!paused&&!mode&&aim.a.hp>0){
   if(dragged){aimAt(e.clientX,e.clientY);if(aim.tree)taskTree(aim.a,aim.tree);else orderHero(aim.a,aim.tx,aim.tz)}
   else if(!battle){focusId=aim.a.id;openPanel('outfit')}
  }
  cancelAim();return
 }
 if(!touches.size){if(!dragged&&e.type==='pointerup')tap(e.clientX,e.clientY);controlDrag=false}
}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release)
// The map handles its tap on pointerup. Do not send a second touch click into the dialog it just opened.
canvas.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.0013),e.clientX,e.clientY)},{passive:false})
canvas.oncontextmenu=e=>{e.preventDefault();if(aim)return;cancelBuild();hud()}
function closePanel(){
 mode='';document.body.classList.remove('in-panel');$('#veil').hidden=true;$('#card').innerHTML='';if(panelTrigger?.isConnected)panelTrigger.focus({preventScroll:true})
}
function openPanel(id,bodyTitle,body,wide=false,noClose=false){
 cancelAim()
 if(!mode)panelTrigger=document.activeElement
 if(!mode||id==='report'){$('#toast').classList.remove('on');if(id==='report')toastUntil=0}
 mode=id;document.body.classList.add('in-panel');$('#tip').hidden=true
 if(body===undefined){showPanel(id);return}
 $('#card').classList.toggle('wide',wide)
 $('#veil').hidden=false
 $('#card').innerHTML=`<div class="row"><h2 id="panelname">${bodyTitle}</h2>${noClose?'':btn('close',icon('cross'),false,'close')}</div>${body}`
 $('#card').scrollTop=0
 $('#card .close')?.setAttribute('aria-label','关闭')
 $('#card button:enabled')?.focus({preventScroll:true})
}
let levyIndex=1
function levyPanel(panel){
 const s=state,castle=sum('castle'),storm=danger()&&s.weather===3
 const plans=policies.map((p,i)=>({...p,...taxRate(s,i,castle,storm)}))
 const q=plans[levyIndex],gold=production(levyIndex)[0]
 const remaining=escapeSeconds-s.pressure,job=departureJob(s)
 const effects=['西桥来人加快','正常迁入',s.people<=minimumPopulation?'至少留 4 人':'领民会逃跑','加征木石']
 const rows=plans.map((t,k)=>`<button class="levyOption ${t.id}" data-act="levy:${k}" aria-pressed="${k===levyIndex}" ${k===2&&s.people<=minimumPopulation?'disabled':''}>
   ${img(t.icon)}<span><b>${t.name}</b><small>${amount(t.unit)} 金 / 人</small></span>
   <span class="levyEffect">${effects[k]}</span><b class="levyCash">+${amount(t.tax)}</b><i></i>
 </button>`).join('')
 const calm=s.pressure?'现有不满将在 '+Math.ceil(s.pressure/Math.abs(q.pressure))+' 秒后平息。':''
 let note=''
 if(q.id==='heavy'){
  let lost='本次不影响岗位。'
  if(job>=0){
   const jobs=s.jobs.slice();jobs[job]--
   const reduction=workerRates(s)[job]-workerRates({...s,jobs})[job]
   lost=resNames[job+1]+'每秒减少 '+amount(reduction)+'。'
  }
  note=`<span class="levyLoss">${remaining} 秒后，1 名${job<0?'空闲领民':works[job].job}会逃跑。</span>${lost}<br>重税期间无人新来，降税可阻止逃跑。`
 }else if(q.id==='light'){
  note='西桥每 7 秒来 1 人，点击队伍接纳。'+(calm||'领民的不满消退速度提高到 3 倍。')
 }else if(q.id==='labor'){
  note='每秒另收 '+amount(q.materials)+' 木材和 '+amount(q.materials)+' 石料。'+(calm||'领民照常抵达西桥。')
 }else{
  note='西桥每 14 秒来 1 人。'+(calm||'人口稳定，税收随领民人数增加。')
 }
 panel('调整税率',`<div class="levySheet">
   <div class="row levyStatus"><b>当前 · ${policies[s.rate].name}　${s.people} 人</b><span>每秒自动征税</span></div>
   ${storm?'<div class="stormTax">苍穹雷暴 · 下列税收已减半</div>':''}
   <div class="levyList">${rows}</div>
   <div class="levyImpact" aria-live="polite"><div class="row"><b>每秒金币 +${amount(gold)}</b><span>税收 ${amount(q.tax)} ＋ 城堡 ${amount(gold-q.tax)}</span></div><p>${note}</p></div>
   <div class="buttons">${secondary('economy','查看收支')}${btn('setRate',levyIndex===s.rate?'保持'+q.name:'改为'+q.name)}</div>
 </div>`)
}
function taxHud(){
 const s=state,p=policies[s.rate]
 const badge=$('#badge-taxes')
 badge.hidden=false;badge.textContent=p.name[0];badge.dataset.rate=p.id
 badge.parentElement.parentElement.setAttribute('aria-label','征税 · 当前'+p.name)
 const el=$('#taxAlert')
 el.hidden=!!battle||s.rate!==2||!!selected||!!s.report
 if(!el.hidden)el.innerHTML=`重税 · <b>${escapeSeconds-s.pressure} 秒</b>后有领民逃跑 <span>调税 ›</span>`
}
function escapeResident({job,lowered}){
 const s=state
 depart()
 refreshResidents()
 const who=job<0?'空闲领民':works[job].job
 const loss=job<0?'': ' · '+resNames[job+1]+'每秒 −'+amount(works[job].yield*(danger()&&s.weather===job?.5:1))
 const msg=`重税导致 1 名${who}逃跑　人口 ${s.people+1} → ${s.people}`
 toast(msg+(lowered?' · 已恢复常税':loss))
 $('#toast').classList.add('flight')
 toastUntil=performance.now()+3500
}
function showPanel(id){
 const s=state,d=disaster[s.weather]
 const panel=(title,content,wide=false,sticky=false)=>openPanel(id,title,content,wide,sticky)
 if(id==='woodcut'){
  const t=woods.get(woodTarget)
  if(!t){closePanel();return}
  panel('开拓林地',`<p>选择一位出战英雄前往伐木。砍完获得 32 木材，并永久解锁一块建筑用地。</p>
  ${leaders.map(a=>`<div class="block row review"><div class="stack">${portrait(a.id)}${a.name}</div>${btn('chop:'+a.id,a.tree===woodTarget?'伐木中':'派去伐木',!!a.tree&&a.tree===woodTarget)}</div>`).join('')||`<div class="buttons">${btn('tavern','招募英雄')}${secondary('heroes','我的英雄')}</div>`}
  <p>也可以在地图上按住英雄，拖到树上松手。开战后停止伐木。</p>`)
 }else if(id==='repairs'){
  panel('城镇维修',`<p>领主堡和工坊耐久归零后可以原地维修。其他建筑被摧毁后需要重建。</p>${repairList()||'<p>所有建筑完好。</p>'}<div class="buttons">${btn('close','返回城镇')}</div>`)
 }else if(id==='inspect'){
  const b=find(inspecting),k=b.key,def=buildings[k],upgrade=canUpgrade(b)?cost(k,b.lv):null
  if(!b.hp&&permanent(b)){
   panel(k==='smith'?'工坊 · 已停工':'领主堡 · 城防耗尽',`<p>${canUpgrade(b)?'Lv.'+b.lv+'　':''}耐久 0 / ${hpMax(b)}。${k==='smith'?'维修后恢复锻造，已解锁的品质不变。':'维修后原地恢复。'}</p><div class="block row">${price(repairCost(b))}${btn('repair:'+b.id,'维修',!enough(repairCost(b)))}</div><div class="buttons">${secondary('repairs','全部受损建筑')}${btn('close','返回')}</div>`)
   return
  }
  const deny=b.lv>=levelLimit(b)
  const action={smith:'forge',castle:'castle',home:'recruit',mill:'recruit',mine:'recruit',farm:'recruit',wood:'recruit'}[k]
  const detail=k==='wall'?(b.j===0?'正在阻挡右路进攻。':b.i===0?'正在阻挡下路进攻。':'当前在路旁，可搬到右路或下路阻挡怪物。'):def[2]
  const j=works.findIndex(w=>w.id===k)
  const local=j>=0?siteRates(s,j).find(site=>site.id===b.id):null
  const workInfo=k==='home'?`<div class="block row"><b>全城民居 × ${workplaceCount(k)}</b><span>人口 ${s.people} / ${cap()}</span></div>`:j<0?'':`<div class="block"><div class="row"><h3>本座${def[0]}</h3><b>${works[j].job} ${local?.workers||0} / ${works[j].seats}</b></div><p>每秒产出 ${amount(local?.rate||0)} ${resNames[j+1]}。全城 ${workplaceCount(k)} 座${def[0]}合计每秒产出 ${amount(workerRates(s)[j])}。同类建筑均分工人。</p></div>`
  const improvement=upgrade?`<div class="block"><h3>${deny?b.lv>=maxLevel(b)?'建筑已满级':'先升级领主堡':'升至 Lv.'+(b.lv+1)+(k==='smith'?' · 解锁'+grades[b.lv].name+'装备':'')}</h3>${deny?'':`<div class="row">${price(upgrade)}${btn('upgrade',b.hp<hpMax(b)?'先维修':'升级',b.hp<hpMax(b)||!enough(upgrade))}</div>`}</div>`:workInfo
  const qualityList=k==='smith'?`<div class="smithGrades">${grades.map((g,i)=>`<span style="--grade:${g.tint}" class="${i<unlocked(b)?'known':''}"><small>Lv.${i+1}</small>${g.name}</span>`).join('')}</div>`:''
  const controls=`<div class="buttons">${action?btn(action,{forge:'锻造装备',castle:'城池详情',recruit:'分配领民'}[action]):''}${j>=0||k==='home'?secondary('place:'+k,'增建'+def[0]):''}${k!=='castle'&&k!=='mill'?secondary('move','搬迁'):''}${b.fixed||permanent(b)?'':secondary('demolish','拆除')}</div>`
  panel(def[0]+(upgrade?' · Lv.'+b.lv:''),`<div class="stack"><div>${img(k==='mill'?'farm':k,'item')}</div><p>${detail}<br>耐久 ${b.hp} / ${hpMax(b)}</p></div>${b.hp<hpMax(b)?`<div class="block row">${price(repairCost(b))}${btn('repair:'+b.id,'维修',!enough(repairCost(b)))}</div>`:''}${qualityList}${active(b)?improvement+controls:'<p>正在施工，关闭面板后继续。</p>'}`)
 }else if(id==='recruit'){
  const seatsNow=seats(),rates=workerRates(s),speed=policies[s.rate].arrival
  const bridge=speed?'每 '+arrivalSeconds/speed+' 秒来 1 人。':'重税期间没有新人抵达。'
  panel('领民与分工',`<div class="row"><h3>人口 ${s.people} / ${cap()}</h3><b>空闲 ${free()} 人</b></div>
  <div class="block"><div class="row"><span>西桥等候　${s.queue} / ${queueLimit}</span>${btn('welcome','接纳 · '+welcomeCost+' 金',s.people>=cap()||!s.queue||s.res[0]<welcomeCost)}</div><p>${bridge}${s.people>=cap()?'住房不足，请增建民居。':s.res[0]<welcomeCost?'金币不足，现有 '+s.res[0]+' 金。':'现有 '+s.res[0]+' 金。'}</p></div>
  ${works.map((w,i)=>`<div class="block row staffing"><div class="stack">${img(resourceIds[1+i],'item')}<div>${buildings[w.id][0]} × ${workplaceCount(w.id)}<p>每秒 +${amount(rates[i])} ${resNames[i+1]}</p></div></div><div class="counter">${btn('less:'+i,'−',!s.jobs[i],'')}<b>${s.jobs[i]}/${seatsNow[i]}</b>${btn('more:'+i,'+',!free()||s.jobs[i]>=seatsNow[i],'')}</div></div>`).join('')}
  <p class="workerNote">增建可增加岗位，派人后才有产出。${s.escaped?'已有 '+s.escaped+' 人因重税逃跑。':''}</p>
  <div class="buttons">${secondary('place:home','建民居')}${s.placed.some(b=>b.key==='mill')?'':secondary('place:mill','重建风车')}${secondary('taxes','调税')}${btn('close','完成分工')}</div>`)
 }else if(id==='taxes'){
  levyPanel(panel)
 }else if(id==='economy'){
  const income=taxRate(s,s.rate,sum('castle'),danger()&&s.weather===3)
  panel('城池收支',`<div class="row"><b>${policies[s.rate].name} · ${s.people} 人</b><span>每秒自动结算</span></div>
  <div class="block">${production().map((n,i)=>`<div class="row incomeRow"><div class="stack">${img(resourceIds[i],'item')}${resNames[i]}</div><b>${s.res[i]}　<span class="zero">+${amount(n)} / 秒</span></b></div>`).join('')}</div>
  <p>每秒税收 ${amount(income.tax)} 金，城堡收入 ${amount(production()[0]-income.tax)} 金。${income.materials?'徭役另收 '+amount(income.materials)+' 木材和 '+amount(income.materials)+' 石料，已计入上方总额。':''}${danger()?d.effect+'。':''}<br>不足一个单位的产出会累加到下一秒。</p>
  <div class="buttons">${secondary('recruit','分配领民')}${btn('taxes','调整税率')}</div>`)
 }else if(id==='tavern'||id==='reveal'){
  drawPanel(id,panel)
 }else if(['heroes','forge','outfit'].includes(id)){
  heroPanel(id,panel)
 }else if(id==='forecast'){
  panel(d.name+' · 第 '+s.week+' 周',`<p>第 3 天起，${d.effect}。第 7 天结束后，怪物从右路、下路同时入侵。</p><div class="block"><h3>${d.kind} · ${d.boss}</h3><p>${d.trait}。沿途会攻击建筑，英雄靠近战利品拾取核心和招募卷。</p></div><div class="buttons">${secondary('heroes','整备英雄')}${btn('start','查看战备')}</div>`)
 }else if(id==='castle'){
  panel('晨曦谷 · 领主堡',`<div class="block"><h3>第 ${s.week} 周　｜　成功守城 ${s.wins} 次</h3><p>城防 ${keep().hp} / ${castleHP()}　人口 ${s.people}/${cap()}<br>建筑 ${s.placed.length} 座　已开垦 ${s.cleared.length} 格　受损 ${damaged().length} 座</p></div>
  <p>点林地选择英雄伐木，点击西桥队伍接纳领民。受损建筑可以在此集中维修。</p><div class="buttons">${secondary('inspectcastle','查看城堡')}${btn('repairs','城镇维修')}</div>`)
 }else if(id==='start'){
  panel('守卫晨曦谷',`<p>右路与下路各有三波${d.kind}，首领为<strong>${d.boss}</strong>。${d.trait}。<br>城防 ${keep().hp} / ${castleHP()}　受损建筑 ${damaged().length} 座</p>
  <div class="block"><h3>出战阵容　${s.team.length} / 3</h3>${s.team.map(i=>`<div class="row review"><div class="stack">${portrait(i)}${roster[i].name}</div>${s.equipment[i].map((n,j)=>n<0?`<small>${slots[j]}</small>`:img('gear'+n%12,'mini')).join('')}</div>`).join('')||'<p>还没有英雄上阵，城堡很容易失守。</p>'}</div>
  <p>按住英雄拖出直线，松手让他边走边打。点下方头像释放技能。英雄靠近掉落物即可拾取，战后也能捡。</p>
  <div class="buttons">${secondary('heroes','调整阵容')}${btn('fight',s.team.length?'开始迎战':'无英雄迎战')}</div>`)
 }else if(id==='options'){
  panel('玩法与设置',`<p>在「招募英雄」中抽取守卫，点「英雄」上阵换装。全城只有一座工坊，升级解锁装备品质，5 级可为指定英雄打造专属装备。按住英雄拖出直线，松手后英雄会边走边攻击。战斗中点下方头像施放技能。</p><div class="block"><h3>经营领地</h3><p>在西桥花 20 金接纳一名领民。每座民居容纳 4 人，民居被摧毁时超出上限的人会离开。农田、伐木场和采石场按人数生产，增建可增加岗位。征税与资源每秒自动结算。重税每持续 15 秒就有 1 人逃跑，剩 4 人时恢复常税。轻税能更快平息不满。每 30 秒为一天，第 7 天结束自动迎战。英雄靠近掉落物拾取核心和招募卷。领主堡和工坊可原地维修，其他建筑被摧毁后需重建。</p></div>
  <p>镜头方向固定。拖动空地平移，双指或滚轮缩放。${storeOK?'进度自动保存在本机，战斗中退出会回到开战前。':'浏览器未允许保存，进度仅在本页保留。'}</p><div class="buttons">${secondary('confirm','重新开局')}${btn('close','继续游戏')}</div>`)
 }else if(id==='confirm'){
  panel('重新开局？',`<p>这将清空此试玩版在本机的城镇进度。</p><div class="buttons">${secondary('close','取消')}${btn('reset','确认重新开局')}</div>`)
 }else if(id==='demolish'){
  panel('拆除'+buildings[find(inspecting).key][0]+'？',`<p>拆除后返还一半初始建造费用。已升级的等级将丢失。只想换位置可以免费搬迁。</p><div class="buttons">${secondary('move','免费搬迁')}${btn('remove','确认拆除')}</div>`)
 }
}


function results(){
 const r=state.report,d=disaster[state.weather]
 const rewards=(r.tickets?`<span>${scrollIcon} 招募卷 × ${r.tickets}</span>`:'')+r.loot.map((v,k)=>v?`<span>${img('core'+k)}${cores[k].name} × ${v}</span>`:'').join('')
 const destroyed=(r.destroyed||[]).map(k=>buildings[k][0])
 const losses=Array.from(new Set(destroyed),k=>k+' × '+destroyed.filter(n=>n===k).length).join('、')
 const total=(r.damage||[]).reduce((n,d)=>n+d,0)
 openPanel('report',r.win?'守住了晨曦谷':'城门失守',`<p>第 ${state.week} 周 · ${d.name}　击退 ${r.kills} 只怪兽<br>${r.win?'获得 80 金和 40 石料。':'英雄和装备保留。'}<br>城防 ${keep().hp} / ${castleHP()}${keep().hp?'':' · 领主堡需要维修'}${workshop()?.hp===0?'<br>工坊停工 · 维修后恢复 Lv.'+workshop().lv+' 锻造能力':''}${losses?'<br>已摧毁 '+losses+'，需重建。':''}${r.displaced?'住房不足，'+r.displaced+' 名领民离开。':''}</p>
 ${total?`<div class="block"><h3>守城伤害</h3>${state.team.map(i=>`<div class="damage"><span>${roster[i].name}</span><div class="meter"><i style="background:${roster[i].tint};width:${100*r.damage[i]/total}%"></i></div>${r.damage[i]}</div>`).join('')}</div>`:''}
 ${rewards?`<div class="block"><h3>英雄已拾取</h3><div class="drops">${rewards}</div></div>`:'<p>本场尚未拾取战利品。</p>'}
 ${state.drops.length?`<p class="remainingLoot">地上还剩 ${state.drops.reduce((n,v)=>n+v.n,0)} 件战利品。进入下一周后，点击掉落物派英雄拾取。</p>`:''}
 <div class="buttons">${btn('next','进入第 '+(state.week+1)+' 周')}</div>`,false,true)
}
function newWeek(){
 const s=state,r=s.report
 if(!r)return
 if(r.win){s.wins++;s.res[0]+=80;s.res[3]+=40}
 s.week++;s.time=0;s.report=null
 if(s.used.length===4)s.used=[]
 const choices=[0,1,2,3].filter(i=>!s.used.includes(i)&&i!==s.weather)
 s.weather=choices[Math.floor(Math.random()*choices.length)]
 s.used.push(s.weather);speed=1;paused=false;closePanel()
 for(const a of leaders){a.tag.remove();scene.remove(a.obj,a.pin,a.ring)}
 leaders.length=0
 sync()
 toast('第 '+s.week+' 周 · '+disaster[s.weather].name+(state.drops.length?' · 点击战利品派英雄拾取':damaged().length?' · 有建筑需要维修':''))
}
function toggleBuild(force){
 slotOpen=force??!slotOpen
 document.body.classList.toggle('expanded',slotOpen)
}
function dispatch(name){
 const [id,value]=name.split(':'),i=Number(value),s=state
 const b=find(inspecting)
 if(id==='pause'){cancelAim();paused=!paused;toggleBuild(false);hud();return}
 if(id==='speed'){speed=speed===1?2:speed===2?3:1;hud();return}
 if(id==='close'){if(!state.report)closePanel();return}
 if(id==='in'||id==='out'){scale(zoom*(id==='in'?1.22:.82));return}
 if(id==='focus'){resetView();return}
 if(id==='skill'&&battle){cast(i);return}
 if(id==='options'){openPanel('options');return}
 if(id==='confirm'){openPanel('confirm');return}
 if(id==='reset'){try{localStorage.removeItem(keySave)}catch{}state=fresh();battle=null;persist();location.reload();return}
 if(battle){toast('拖动英雄走位，点击下方头像释放技能');return}
 if(id==='builder'){cancelBuild();paused=false;toggleBuild();hud();return}
 if(id==='cancel'){cancelBuild();hud();return}
 if(id==='placeit'){place();return}
 if(id==='place'){closePanel();paused=false;toggleBuild(false);buildMode(value);return}
 if(id==='quest'){
  if(!s.placed.some(t=>t.key==='home')){dispatch('place:home');return}
  if(broken().length){openPanel('repairs');return}
  dispatch(objectives[s.step]?.[1]||'start');return
 }
 if(selected)cancelBuild()
 toggleBuild(false)
 if(id==='inspectcastle'){inspecting=0;openPanel('inspect');return}
 if(id==='inspect'&&find(i)){inspecting=i;openPanel('inspect');return}
 if(id==='repair'){fix(find(i));return}
 if(id==='welcome'){welcome();return}
 if(id==='bridge'){openPanel('recruit');return}
 if(id==='plot'){preferred=s.cleared[i].split(',').map(Number);toggleBuild(true);return}
 if(id==='logging'){woodTarget=firstWood()?.key;if(woodTarget)openPanel('woodcut');else toast('林地已全部开垦');return}
 if(id==='chop'){taskTree(leaders.find(a=>a.id===i),woods.get(woodTarget));return}
 if(id==='start'&&!keep().hp){inspecting=0;openPanel('inspect');return}
 if(id==='outfit'&&!s.heroes.includes(focusId))focusId=s.team[0]??s.heroes[0]??0
 if(id==='guide'){guideHero();return}
 if(id==='taxes')levyIndex=s.rate
 if(['tavern','heroes','forge','outfit','start','recruit','economy','taxes','forecast','castle','repairs','demolish'].includes(id)){openPanel(id);return}
 if(id==='levy'&&mode==='taxes'){
  if(!policies[i]||(i===2&&s.people<=minimumPopulation))return
  levyIndex=i;openPanel('taxes');return
 }
 if(id==='setRate'&&mode==='taxes'){
  if(levyIndex===2&&s.people<=minimumPopulation)return
  closePanel()
  if(s.rate===levyIndex)return
  s.rate=levyIndex
  updateQueue(0)
  toast('已改为'+policies[s.rate].name+' · 每秒税收 +'+amount(taxRate(s,s.rate,sum('castle'),danger()&&s.weather===3).tax)+' 金')
 }else if(id==='less'||id==='more'){
  if(id==='more'&&free()&&seats()[i]>s.jobs[i])s.jobs[i]++
  if(id==='less'&&s.jobs[i]>0)s.jobs[i]--
  openPanel('recruit')
 }else if(handleHeroAction(id,i)){
  checkQuests();hud();persist();return
 }else if(id==='move'&&b&&b.key!=='castle'){closePanel();buildMode(b.key,b.id);return}
 else if(id==='upgrade'){
  if(!b||!canUpgrade(b)||b.lv>=levelLimit(b)||!active(b)||b.hp<hpMax(b)||!pay(cost(b.key,b.lv)))return
  b.lv++;b.hp=hpMax(b);b.wait=3;sync();paused=false;closePanel();toast('正在升级 · 3 秒后完工')
 }else if(id==='remove'&&b&&!b.fixed&&!permanent(b)){
  if(b.key==='home'&&s.people>cap()-4){toast('现有住房不足以拆除民居');return}
  s.placed=s.placed.filter(t=>t!==b)
  ;(b.paid||buildings[b.key][1]).forEach((v,i)=>s.res[i]+=Math.floor(v/2))
  seats().forEach((v,i)=>s.jobs[i]=Math.min(v,s.jobs[i]));sync();closePanel()
 }else if(id==='fight'){launch();return}

 else if(id==='next')newWeek()
 checkQuests();hud();persist()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-act]')
 if(el&&!el.disabled)dispatch(el.dataset.act)
 else if(e.target===$('#veil')&&!state.report)closePanel()
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(mode&&!state.report)closePanel()
  else{cancelBuild();toggleBuild(false);hud()}
  return
 }
 if(mode)return
 if(e.code==='KeyP')dispatch('pause')
 if(battle&&e.key>='1'&&e.key<='3'){const hero=leaders[Number(e.key)-1];if(hero)cast(hero.id);return}
 if(e.key>='1'&&e.key<='6'&&!battle)dispatch('place:'+kinds[+e.key-1])
})
function launch(){
 if(battle||!keep().hp)return
 closePanel();cancelAim();paused=false;cancelBuild();toggleBuild(false);speed=1
 for(const b of state.placed)b.wait=0
 checkQuests();persist();sync()
 battle={broken:[],destroyed:[],displaced:0,tickets:0,hp:keep().hp,max:castleHP(),kills:0,mobs:[],wave:1,index:0,spawn:1,elapsed:0,orders:0,damage:[0,0,0,0],loot:[0,0,0,0]}
 for(const a of leaders){a.route=[];a.tree=null}
 contacts(leaders,rocks,true,0)
 for(const u of units)u.obj.visible=false
 $('#battle').innerHTML=`<div class="skills">${leaders.map(a=>btn('skill:'+a.id,`${portrait(a.id)}<span><b>${a.skill}</b><small></small></span>`,false,'cast')).join('')||'<span>本场没有英雄上阵</span>'}</div><small>拖动走位 · 靠近拾取 · 点头像放技能</small>`
 document.body.classList.add('fighting')
 hud();battleHud();toast('第 1 波 · 右路、下路来袭')
}
const transient=[]
function shot(a,b,tint,size=.092,life=.215){
 let ob=template('missile'+tint,()=>new T.Mesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:tint})))
 ob.scale.set(size,size,size*2.65);ob.lookAt(b.clone().sub(a));ob.position.copy(a);scene.add(ob)
 transient.push({ob,a,b,t:0,life})
}
function spawn(){
 const f=battle,boss=f.wave===3&&f.index===5,d=disaster[state.weather],south=f.index%2===1
 const obj=template('monster'+state.weather+boss,()=>monster(state.weather,boss))
 const max=Math.round((boss?298:30+f.wave*15)*d.health*(1+.079*Math.min(10,state.week-1)))
 const k=boss?3:(f.index+(f.wave-1))%3
 const off=[-.33,.36,.06][Math.floor(f.index/2)]
 const m={...body(south?2.06+off:14.04,south?13.97:-1.3+off,boss?.83:.49,boss?3.14:1.14),
  max,hp:max,speed:d.speed*(boss?.79:.95+rnd()*.15),atk:boss?32:8+f.wave*3,boss,obj,
  south,core:k,tag:marker('hp','<i></i>'),age:0}
 if(boss){m.tag.classList.add('boss');toast('下路 · '+d.boss+'来袭！')}
 obj.scale.setScalar(boss?1.65:1.07);obj.rotation.y=south?Math.PI:-1.57
 obj.position.set(m.x,.08,m.z);f.mobs.push(m);scene.add(obj);f.index++
}
// Persist plain world coordinates only. The scene keeps its own disposable views.
const pickups=new Map(),pickupRadius=2.25
function showDrop(d,age=1){
 const isTicket=d.k===4
 const item=template('drop'+d.k,()=>isTicket?ticket():essence(d.k))
 const tint=isTicket?'#ffbd48':cores[d.k].tint
 const ring=template('dropRing'+d.k,()=>new T.Mesh(new T.RingGeometry(.39,.52,12),new T.MeshBasicMaterial({color:tint,depthWrite:false,side:T.DoubleSide})))
 ring.rotation.x=-Math.PI/2
 ring.position.set(d.x,.147,d.z)
 item.scale.setScalar(isTicket?.89:.83)
 item.position.set(d.x,.74,d.z)
 const tag=isTicket?marker('mark ticketDrop','招募卷'):null
 if(tag)tag.onclick=()=>{if(!paused&&!mode&&!selected&&!slotOpen&&pickups.has(d))fetchDrop(d)}
 scene.add(item,ring);pickups.set(d,{item,ring,tag,age})
}
function dropAt(m,k,n,offset){
 const x=m.x+(m.south?offset:0),z=m.z+(m.south?0:offset)
 const d=ground({x,z,r:.27},rocks,!!battle)
 const pile=state.drops.find(t=>t.k===k&&gap(d,t)<.92)
 if(pile){pile.n+=n;pickups.get(pile).age=0;return}
 const loot={x:d.x,z:d.z,k,n}
 state.drops.push(loot);showDrop(loot,0)
}
function loot(m){
 const bonus=m.boss||battle.kills===0
 dropAt(m,m.core,m.boss?2:1,bonus?-.55:0)
 if(bonus)dropAt(m,4,1,.65)
}
function collectDrops(dt){
 let changed=false
 for(let i=state.drops.length-1;i>=0;i--){
  const d=state.drops[i],v=pickups.get(d)
  v.age+=dt
  const hero=v.age>=.45&&closest(d,leaders,pickupRadius)
  if(!hero)continue
  if(d.k===4){
   state.tickets+=d.n
   if(battle)battle.tickets+=d.n
  }else{
   state.cores[d.k]+=d.n
   if(battle)battle.loot[d.k]+=d.n
  }
  const el=marker('floating loot',(d.k===4?scrollIcon+'招募卷':img('core'+d.k))+' +'+d.n)
  floats.push({x:d.x,y:1.55,z:d.z,el,t:0})
  scene.remove(v.item,v.ring);v.tag?.remove();pickups.delete(d);state.drops.splice(i,1);changed=true
 }
 if(changed&&!battle){hud();persist()}
}
function renderDrops(){
 for(const [d,v] of pickups){
  const t=Math.min(v.age/.42,1),hop=Math.sin(t*Math.PI)
  const phase=clock*3+d.x
  v.item.position.y=.74+.1*Math.sin(phase)+hop*.76
  v.item.rotation.y=d.k===4?.36+Math.sin(phase)*.25:clock*1.75
  v.item.rotation.x=d.k===4?-.65:0
  v.item.rotation.z=d.k===4?-.23:0
  v.ring.scale.setScalar(1.15+.16*Math.cos(phase))
  v.item.visible=v.ring.visible=!selected
  if(v.tag){
   v.tag.hidden=!!selected
   if(!selected)project(v.tag,d.x,1.62,d.z)
  }
 }
}
function pickDrop(x,y){
 let best=null,min=Infinity
 for(const d of state.drops){
  const [px,py]=asScreen(d.x,.78,d.z)
  const r=Math.min(Math.hypot(x-px,y-py),d.k===4?Math.hypot(x-px,y-py+19):Infinity)
  if(r<Math.max(15,h/vh*.69)&&r<min){best=d;min=r}
 }
 return best
}
function fetchDrop(d){
 const a=closest(d,leaders)
 if(!a){toast('需要一名可行动的上阵英雄');return}
 const pos=ground({x:d.x,z:d.z,r:a.r},rocks,!!battle)
 if(gap(a,d)>pickupRadius)orderHero(a,pos.x,pos.z)
}
function closest(a,targets,r=Infinity){
 let result=null,d=r
 for(const t of targets){
  if(t.hp<=0)continue
  const n=gap(a,t)
  if(n<=d){result=t;d=n}
 }
 return result
}
function damage(m,n,id){
 if(m.hp<=0||n<=0)return
 const hit=Math.min(m.hp,Math.round(n));m.hp-=hit
 battle.damage[id]+=hit
 m.flinch=.13
 if(hit>=18)pop(hit,m.x,1.56,m.z)
}
function blow(a,m,amount,power=0){
 if(!m||m.hp<=0)return
 a.face=Math.atan2(m.x-a.x,m.z-a.z);a.swing=.26
 damage(m,amount,a.id)
 if(a.leech)a.hp=Math.min(a.max,a.hp+Math.round(amount*a.leech))
 const force=a.push+(a.id===3?4.2:.6)+power
 knock(a,m,force)
 const from=a.obj.position.clone();from.y=1.12
 const to=new T.Vector3(m.x,.74,m.z)
 shot(from,to,a.tint,a.id===2?.18:.109,Math.max(.1,gap(a,m)/19))
 const splash=(a.id===2?.58:a.id===0?.34:0)+a.splash
 if(splash)for(const t of battle.mobs)if(t!==m&&gap(t,m)<2.05)damage(t,amount*splash,a.id)
}
function cast(i){
 const a=leaders.find(o=>o.id===i),f=battle
 if(!f||!a||a.hp<=0||paused||mode||a.cooldown>0)return
 const targets=f.mobs.filter(m=>m.hp>0&&gap(a,m)<=Math.max(a.range+1.8,3.91))
 if(i!==0&&!targets.length){toast('敌人还没进入技能范围');return}
 if(i===0)a.hp=Math.min(a.max,Math.round(a.hp+a.max*.4))
 if(i===1){
  for(let j=0;j<5;j++){
   const t=closest(a,targets)
   if(!t)break
   blow(a,t,a.atk)
  }
 }else if(i===2){
  const m=closest(a,targets)
  shot(new T.Vector3(m.x-1,7,m.z),new T.Vector3(m.x,.51,m.z),0xff7821,.39,.28)
  for(const t of f.mobs)if(gap(m,t)<2.85)damage(t,a.atk*3,i)
 }else for(const m of targets){
  damage(m,a.atk,i);knock(a,m,i===0?8:13)
  if(i===3)m.stun=2
 }
 a.swing=.26;a.cooldown=a.cool;focused=i;pop(a.skill,a.x,2.64,a.z)
 for(let j=0;j<12;j++){
  const t=j*Math.PI/6
  shot(new T.Vector3(a.x,.32,a.z),new T.Vector3(a.x+Math.cos(t)*1.56,.21,a.z+Math.sin(t)*1.56),a.tint,.068,.34)
 }
 battleHud()
}
function battleHud(){
 const f=battle
 $('#life').textContent='城防 '+f.hp+'/'+f.max
 $('#siegeBar .meter i').style.width=f.hp*100/f.max+'%'
 $('#wave').textContent='第 '+f.wave+' / 3 波'
 $('#roundName').textContent=disaster[state.weather].name
 for(const a of leaders){
  const el=$('[data-act="skill:'+a.id+'"]')
  const out=a.hp<=0
  el.disabled=out||a.cooldown>0||paused
  el.querySelector('small').textContent=out?'负伤':a.cooldown>0?Math.ceil(a.cooldown)+' 秒':'可释放'
 }
}
function advanceEnemy(m,dt){
 const f=battle
 m.age+=dt;m.cd-=dt;m.stun-=dt;m.flinch=Math.max(0,m.flinch-dt)
 if(m.stun>0)return
 const victim=closest(m,leaders,3.45)
 let structure=rocks.find(r=>r.id===0)
 let nearest=3.35
 for(const p of rocks){
  if(!p.id)continue
  const b=find(p.id),d=gap(m,p)
  if(!b?.hp)continue
  const block=b.key==='wall'&&((m.south&&b.i===0&&m.z>p.z-.3)||(!m.south&&b.j===0&&m.x>p.x-.3))
  if(d<(block?4.3:nearest)&&d<gap(m,structure)+.2){structure=p;nearest=d}
 }
 const attackHero=victim&&!(structure.id&&gap(m,structure)<gap(m,victim)&&gap(m,structure)<m.r+structure.r+.31&&gap(m,victim)>m.r+victim.r+.27)
 const dest=attackHero?victim:structure,reach=m.r+dest.r+.27
 const d=gap(m,dest)
 m.face=Math.atan2(dest.x-m.x,dest.z-m.z)
 if(attackHero&&d<=reach)approach(m,dest,m.speed*(m.boss?.94:.66),dt)
 else if(d>reach){
  const turn=m.south&&m.z>9.3&&!attackHero&&!structure.id
  const point=turn?{x:0,z:8.96}:dest
  approach(m,point,m.speed,dt)
 }
 if(d>reach||m.cd>0)return
 m.cd=(m.boss?1.34:1.12)*(state.weather===3?.78:1)
 if(attackHero){
  const n=Math.max(1,Math.round(m.atk*(1-victim.guard)))
  victim.hp=Math.max(0,victim.hp-n)
  if(victim.reflect)damage(m,n*victim.reflect,victim.id)
  knock(m,victim,(m.boss?9.4:3.55)*disaster[state.weather].force)
  victim.flinch=.3
  if(victim.hp)pop('−'+n,victim.x,2.43,victim.z)
  else{pop(victim.name+'负伤',victim.x,2.21,victim.z);if(aim?.a===victim)cancelAim()}
 }else{
  const b=find(structure.id),n=Math.round(m.atk*disaster[state.weather].force)
  b.hp=Math.max(0,b.hp-n)
  if(!b.id)f.hp=b.hp
  if(!b.hp)wreck(b)
  else pop('−'+n,structure.x,b.key==='castle'?4.6:2.48,structure.z)
 }
}
function combat(dt){
 const f=battle
 f.spawn-=dt;f.elapsed+=dt
 const count=[4,5,6][f.wave-1]
 if(f.spawn<=0&&f.index<count){
  spawn()
  if(f.index<count)spawn()
  f.spawn=f.wave===3?2.24:2
 }
 directLeaders(dt)
 for(const a of leaders){
  if(a.hp<=0)continue
  const t=closest(a,f.mobs)
  if(!t)continue
  const d=gap(a,t)
  if(!a.route.length&&aim?.a!==a&&!a.hold&&d>a.range&&d<=aggro(a)){
   if(a.chaseTime===undefined||a.chaseTime<=f.elapsed||t!==a.chasing){
    a.chaseTime=f.elapsed+.52;a.chasing=t
    a.pursuit=route(a,ground({x:t.x,z:t.z,r:a.r},rocks,true),rocks,true)
   }
   if(a.pursuit.length>1&&gap(a,a.pursuit[0])<.17)a.pursuit.shift()
   approach(a,a.pursuit.length>1?a.pursuit[0]:t,a.speed*.89,dt)
  }
  if(d<=a.range&&a.cd<=0){blow(a,t,a.atk);a.cd=a.interval}
 }
 for(const m of f.mobs)if(m.hp>0&&f.hp>0)advanceEnemy(m,dt)
 contacts([...leaders,...f.mobs],rocks,true,dt)
 for(let j=f.mobs.length-1;j>=0;j--){
  const m=f.mobs[j]
  if(m.hp<=0){loot(m);scene.remove(m.obj);m.tag.remove();f.mobs.splice(j,1);f.kills++;continue}
  m.obj.position.set(m.x,state.weather===3?.45+.15*Math.sin(clock*6):.1+Math.abs(Math.sin(m.walk*4))*.098,m.z)
  m.obj.rotation.y=m.face;m.obj.rotation.z=m.flinch*1.9+Math.sin(m.walk*4)*.094
  project(m.tag,m.x,m.boss?2.48:1.39,m.z);m.tag.firstChild.style.width=100*m.hp/m.max+'%'
 }
 collectDrops(dt)
 if(!f.hp){finish(false);return}
 if(!f.mobs.length&&f.index===count){
  if(f.wave===3){
   f.wrap=(f.wrap||0)+dt
   if(f.wrap>=.8)finish(true)
   return
  }
  f.spawn=2.46;f.wave++;f.index=0
  for(const a of leaders){
   if(a.hp<=0){a.x=3.43;a.z=.1;a.hp=Math.round(a.max*.5);a.route=[]}
   else a.hp=Math.min(a.max,a.hp+Math.round(a.max*.19))
  }
  toast('第 '+f.wave+' 波 · 兽群集结');hud()
 }
 battleHud()
}
function finish(win){
 const f=battle,s=state
 cancelAim()
 for(const m of f.mobs){scene.remove(m.obj);m.tag.remove()}
 for(const p of transient)scene.remove(p.ob)
 transient.length=0
 battle=null
 for(const a of leaders)s.positions[a.id]={x:a.x,z:a.z}
 s.report={win,loot:f.loot,tickets:f.tickets,kills:f.kills,damage:f.damage,orders:f.orders,broken:f.broken,destroyed:f.destroyed,displaced:f.displaced}
 document.body.classList.remove('fighting')
 hud();persist();results()
}
function update(dt){
 clock+=dt
 for(let i=transient.length-1;i>=0;i--){
  let p=transient[i];p.t+=dt/p.life
  p.ob.position.lerpVectors(p.a,p.b,Math.min(1,p.t));p.ob.position.y+=Math.sin(Math.PI*p.t)*.57
  if(p.t>=1){scene.remove(p.ob);transient.splice(i,1)}
 }
 animateTown(dt)
 if(battle){combat(dt);return}
 if(state.report)return
 directLeaders(dt);chop(dt);collectDrops(dt)
 const s=state
 const last=s.time
 if(keep().hp)s.time+=dt
 s.tick+=dt
 if(last<60&&s.time>=60)toast(disaster[s.weather].name+'来临 · '+disaster[s.weather].effect)

 for(let b of s.placed)if(b.wait>0){
  b.wait=Math.max(0,b.wait-dt)
  if(!b.wait){pop(buildings[b.key][0]+'竣工',b.i*S,2.75,b.j*S);checkQuests();hud();persist()}
 }
 if(s.tick>=1){
  s.tick-=1
  const flight=settleSecond(s,production(),showIncome)
  checkQuests()
  if(flight)escapeResident(flight)
  persist();hud()
 }else if(Math.floor(last)!==Math.floor(s.time))hud()
 if(s.time>=210&&keep().hp)launch()
}
const snowGeo=new T.BufferGeometry(),flakes=new Float32Array(210*3)
for(let i=0;i<flakes.length;i+=3){flakes[i]=rnd()*34-17;flakes[i+1]=rnd()*16;flakes[i+2]=rnd()*27-13.5}
snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3))
const snow=new T.Points(snowGeo,new T.PointsMaterial({color:0xffffff,size:.068,transparent:true,opacity:.84,depthWrite:false}))
scene.add(snow)
let then=performance.now(),lastRender=0
function render(now){
 requestAnimationFrame(render)
 if(document.hidden){then=now;return}
 const dt=Math.max(0,Math.min((now-then)/1000,.12));then=now
 if(!mode&&!paused&&!slotOpen){
  let work=dt*(aim&&battle?.hp?Math.min(.4,speed):speed)
  while(work>0&&!mode){let step=Math.min(.04,work);update(step);work-=step}
 }
 if(now>toastUntil)$('#toast').classList.remove('on')
 if((mode||paused||slotOpen)&&now-lastRender<160)return
 if(mobile()&&now-lastRender<25)return
 const frameDt=(now-lastRender)/1000;lastRender=now
 const weather=state.weather
 snow.visible=state.time>=60||!!battle
 const palette=snow.visible?weather:4
 if(palette!==snow.userData.palette){
  snow.userData.palette=palette
  sun.color.set([0xd4e9ff,0xffbf91,0xc4dfff,0xe1d2ff,0xffedc5][palette])
  sun.intensity=[2.06,2.23,1.75,1.63,2.14][palette]
  snow.material.color.set([0xffffff,0xff922c,0x83d9ff,0xe6ccff][weather])
  snow.material.size=[.108,.136,.087,.132][weather]
 }
 if(snow.visible&&!mode&&!paused&&!slotOpen){
  const step=Math.min(.1,frameDt)
  const dx=step*[.74,2.7,1.3,4][weather],dy=step*[1.75,3.2,9,6][weather]
  for(let i=0;i<flakes.length;i+=3){
   flakes[i]+=dx;flakes[i+1]-=dy
   if(flakes[i+1]<0||flakes[i]>19){flakes[i+1]=15;flakes[i]=rnd()*36-17}
  }
  snowGeo.attributes.position.needsUpdate=true
 }
 trackMap()
 if(!battle)for(let i of floats)project(i.el,i.x,i.y+i.t,i.z)
 drawLeaders()
 renderer.render(scene,camera)
}



window.suspendGame=()=>{
 cancelAim();touches.clear();persist()
 if(!mode&&!slotOpen&&!paused){paused=true;hud()}
}
window.handleDeviceBack=()=>{
 if(state.report)return false
 if(mode)closePanel()
 else if(slotOpen)toggleBuild(false)
 else if(selected){cancelBuild();hud()}
 else if(!paused){paused=true;hud()}
 else return false
 return true
}


const portrait=(i,cls='')=>`<span class="portrait ${cls}" style="--x:${i%2*100}%;--y:${i>1?100:0}%;--tint:${roster[i].tint}"></span>`
const statLine=a=>`<div class="numbers">${[['生命',a.hp],['攻击',a.atk],['射程',Number(a.range.toFixed(2))],['攻速',(1/a.interval).toFixed(2)]].map(([label,n])=>`<div><strong>${n}</strong>${label}</div>`).join('')}</div>`
function heroPanel(id,panel){
 const s=state,i=focusId,a=stats(i,s.equipment[i],s.stars[i]),on=s.team.includes(i),own=s.heroes.includes(i)
 const team=`<div class="row armoryTitle"><span>出战 <strong>${s.team.length} / 3</strong></span><span class="wallet">${img('gold')}${s.res[0]}</span></div>`
 if(id==='heroes'){
  const rows=s.heroes.map(j=>{
   const h=stats(j,s.equipment[j],s.stars[j]),deployed=s.team.includes(j)
   return `<button class="rosterRow ${deployed?'active':''}" style="--tint:${h.tint}" data-act="detail:${j}">
   ${portrait(j)}<div><h3>${h.name} <em>${h.role}</em></h3><p class="rank">${'★'.repeat(s.stars[j])}</p><small>生命 ${h.hp}　攻击 ${h.atk}</small></div>
   <span class="rosterState">${deployed?'出战':'后备'}<br>换装 ›</span></button>`
  }).join('')
  panel('我的英雄',team+(rows||`<div class="emptyTeam">${portrait(0)}<h3>城门还没有英雄驻守</h3><p>前往招募英雄，抽取你的第一位守卫。</p></div>`)+`<div class="buttons">${secondary('forge','装备工坊')}${btn('tavern','招募英雄')}</div>`)
  return
 }
 const shop=workshop()
 const shortcut=id==='outfit'?secondary('heroes','我的英雄'):shop?secondary('inspect:'+shop.id,shop.hp?'工坊 Lv.'+shop.lv+' ›':'工坊停工 ›'):secondary('place:smith','建造工坊')
 const pick=`<div class="row rosterPick"><div class="stack">${s.heroes.map(k=>btn((id==='outfit'?'detail:':'smithFor:')+k,portrait(k),false,'pick '+(k===i?'on':''))).join('')||'<small>尚未招募英雄</small>'}</div>${shortcut}</div>`
 if(id==='outfit'){
  const tiles=s.equipment[i].map((n,j)=>btn('slot:'+j,`<small>${slots[j]}</small>${n<0?icon('plus'):img('gear'+n%12)}<b>${gear[n]?.name||'去锻造'}</b>${n<0?'':`<small style="color:${grades[gear[n].tier-1].tint}">${grades[gear[n].tier-1].name} · ${cores[gear[n].core].name}</small>`}`,false,'kit '+(n>=0?'filled':''))).join('')
  const effects=s.equipment[i].map(k=>gear[k]?.desc).filter(Boolean)
  panel(a.name+' · '+a.role+'　'+s.stars[i]+'★',pick+statLine(a)+`<div class="gearSlots">${tiles}</div>
  <p>${effects.length?effects.join('　/　'):'点装备栏进入工坊，锻造后即可穿戴。'}</p>
  <div class="block"><h3>${a.skill}　<small>自动迎敌 ${aggro(a).toFixed(1)} 米 · 冷却 ${Number(a.cool.toFixed(1))} 秒</small></h3><p>${a.desc}。${a.gift}。</p></div>
  <div class="buttons">${secondary('deploy:'+i,on?'撤下':s.team.length===3?'出战已满':'上阵',!on&&s.team.length===3)}${btn('forge','装备工坊')}${on?btn('guide','指挥英雄'):''}</div>`)
  return
 }
 const selectedItem=gear[chosenGear]
 const n=gearId(selectedItem.base,selectedItem.core,selectedItem.tier,i)
 chosenGear=n
 const g=gear[n],count=available(s,n),core=cores[g.core],grade=grades[g.tier-1],tier=g.tier
 const wearing=own&&s.equipment[i][tabSlot]===n
 const tiers=grades.map((v,k)=>{
  const locked=k>=unlocked(shop)
  const stored=available(s,gearId(g.base,g.core,k+1,i))
  return `<button class="${locked?'locked':''}" style="--grade:${v.tint}" aria-pressed="${tier===k+1}" data-act="tier:${k+1}">${v.name}<small>${stored?'库存 '+stored:locked?'Lv.'+(k+1)+' 解锁':'Lv.'+(k+1)}</small></button>`
 }).join('')
 const tabs=slots.map((v,j)=>btn('slot:'+j,v,false,tabSlot===j?'on':'')).join('')
 const tiles=patterns.map((v,j)=>{
  if(v.slot!==tabSlot)return ''
  const k=gearId(j,g.core,tier,i)
  const total=cores.reduce((v,_,c)=>v+available(s,gearId(j,c,tier,i)),0)
  const equipped=s.equipment[i].some(t=>gear[t]?.base===j&&gear[t].tier===tier)
  return btn('gear:'+k,`${img('gear'+j)}<b>${v.name}</b><small>${equipped?'已穿戴':total?'库存 '+total:tier>unlocked(shop)?'预览':'锻造'}</small>`,false,'kit '+(j===g.base?'chosen':''))
 }).join('')
 const options=cores.map((v,k)=>{
  const ix=gearId(g.base,k,tier,i)
  const detail=s.equipment[i].includes(ix)?'已穿戴':available(s,ix)?'有成品':v.desc
  return btn('core:'+k,`<span>${img('core'+k)}${v.name} ${s.cores[k]}</span><small>${detail}</small>`,false,'coreChoice '+(g.core===k?'on':''))
 }).join('')
 let action,note='英雄靠近掉落物拾取核心。替换后原装备入库。'
 if(!shop){
  action=btn('place:smith','建造工坊')
  note='建造一座工坊即可恢复锻造。已有装备可以继续穿戴。'
 }else if(!shop.hp){
  action=btn('inspect:'+shop.id,'维修工坊')
  note='工坊已停工。维修后保留 Lv.'+shop.lv+'，已有装备仍可穿戴。'
 }else if(tier>unlocked(shop)){
  action=shop.wait>0?btn('close','施工中，返回城镇'):btn('inspect:'+shop.id,'升级工坊')
  note='工坊达到 Lv.'+tier+' 后解锁'+grade.name+'装备。'+(tier===5?'专属装备仅对应英雄可穿戴。':'')
 }else if(tier===5&&!own){
  action=btn('tavern','先招募英雄')
  note='选择一位已招募的英雄，才能为其打造专属装备。'
 }else{
  action=btn('make:'+n,!s.cores[g.core]?'缺少核心':!enough(g.cost)?'资源不足':s.bag[n]?'再锻造':'锻造',!canForge(s,n,i))
  if(tier===5)note=`仅${a.name}可穿戴 · 专属加成 ${g.signature}（已计入属性）`
 }
 panel('装备工坊',pick+`<div class="row purse"><strong>${own?a.name+' · 换装':'锻造入库'}</strong>${price([s.res[0],0,s.res[2],s.res[3]])}</div>
  <div class="gradePicker">${tiers}</div>
  <div class="tabs">${tabs}</div><div class="gearSlots forgeGrid">${tiles}</div>
  <div class="coreTitle">选择怪物核心 <small>每次消耗 1 枚</small></div><div class="coreChoices">${options}</div>
  <div class="block smithSpec"><h3><span style="color:${grade.tint}">${grade.name}</span> · ${core.name}${g.name} <small>库存 ${count}</small></h3><p>${g.desc}</p>
  <div class="row make">${price(g.cost)}${action}</div></div>
  <p class="coreNote">${note}</p>
  <div class="buttons">${secondary(own?'outfit':'heroes',own?'查看英雄':'我的英雄')}${own?(wearing?secondary('strip:'+tabSlot,'卸下'):btn('wear:'+n,'给'+a.name+'穿戴',!count)):btn('tavern','招募英雄')}</div>`)
}
function handleHeroAction(id,i){
 const s=state
 if(id==='draw'){
  const result=draw(s)
  if(result===null)return true
  focusId=result
  syncLeaders();openPanel('reveal')
 }else if(id==='deploy'&&s.heroes.includes(i)){
  if(s.team.includes(i))s.team=s.team.filter(n=>n!==i)
  else if(s.team.length<3)s.team.push(i)
  syncLeaders();openPanel('outfit')
 }else if((id==='detail'||id==='smithFor')&&s.heroes.includes(i)){
  focusId=i;openPanel(id==='detail'?'outfit':'forge')
 }else if(id==='slot'){
  tabSlot=i
  const worn=s.equipment[focusId][i]
  if(mode==='forge'){
   const g=gear[chosenGear]
   chosenGear=gearId(i*4,g.core,g.tier,focusId)
  }else{
   chosenGear=worn>=0?worn:gear.findIndex((g,k)=>g.slot===i&&usableBy(g,focusId)&&available(s,k)>0)
   if(chosenGear<0)chosenGear=gearId(i*4,Math.max(0,s.cores.findIndex(n=>n>0)),1,focusId)
  }
  openPanel('forge')
 }else if((id==='core'&&cores[i])||(id==='tier'&&grades[i-1])){
  const g=gear[chosenGear]
  chosenGear=gearId(g.base,id==='core'?i:g.core,id==='tier'?i:g.tier,focusId)
  openPanel('forge')
 }else if(id==='gear'&&gear[i]){
  chosenGear=i;tabSlot=gear[i].slot;openPanel('forge')
 }else if(id==='make'&&gear[i]){
  if(!forge(s,i,focusId))return true
  openPanel('forge');toast(grades[gear[i].tier-1].name+' · '+gear[i].name+'已入库')
 }else if(id==='wear'){
  if(!dress(s,focusId,i))return true
  syncLeaders();openPanel('outfit')
 }else if(id==='strip'){
  s.equipment[focusId][i]=-1;syncLeaders();openPanel('forge')
 }else return false
 return true
}


function asScreen(x,y,z){
 projected.set(x,y,z).project(camera)
 return [(projected.x+1)*w/2,(1-projected.y)*h/2]
}
function syncLeaders(){
 cancelAim()
 const old=new Map(leaders.map(a=>[a.id,a]))
 for(const a of leaders){scene.remove(a.obj,a.ring,a.pin);a.tag.remove()}
 leaders.length=0;rocks=obstacles(state.placed)
 state.team.forEach((id,index)=>{
  const config=stats(id,state.equipment[id],state.stars[id])
  const prev=old.get(id),saved=state.positions[id]
  const pt=prev||saved||[{x:6.84,z:.05},{x:.18,z:4.7},{x:7.44,z:2.62}][index]
  const a={...body(pt.x,pt.z,.53,config.mass),...config,id,max:config.hp,cooldown:0,route:prev?.route||[],age:0}
  if(prev){a.face=prev.face;a.age=prev.age||0;a.tree=prev.tree}
  const key='champion-'+id+'-'+state.equipment[id].map(k=>k%12).join('-')
  a.obj=template(key,()=>commander(id,state.equipment[id].map(n=>n<0?-1:n%12)))
  a.left=a.obj.getObjectByName('left');a.right=a.obj.getObjectByName('right');a.weapon=a.obj.getObjectByName('weapon')
  a.tag=marker('leader',`<b>${a.name}</b><div class="meter"><i></i></div>`)
  a.tag.style.setProperty('--tint',a.tint);a.tag.dataset.hero=id
  for(const [part,inner,outer] of [['ring',.607,.706],['pin',.22,.305]]){
   a[part]=template(part+id,()=>new T.Mesh(new T.RingGeometry(inner,outer,32),new T.MeshBasicMaterial({side:T.DoubleSide,color:a.tint,transparent:true,opacity:.96,depthWrite:false})))
   a[part].rotation.x=-Math.PI/2
  }
  scene.add(a.obj,a.ring,a.pin);leaders.push(a)
 })
 contacts(leaders,rocks,false,0)
}
function pickHero(x,y){
 let best=null,minimum=Infinity
 for(const a of leaders)if(a.hp>0){
  const [u,v]=asScreen(a.x,.91,a.z),[,head]=asScreen(a.x,1.98,a.z)
  const d=Math.hypot(x-u,(y-v)*.79),badge=Math.hypot(x-u,y-head+11)
  const n=Math.min(d,badge)
  if(n<Math.max(24,h/vh*.82)&&n<minimum){best=a;minimum=n}
 }
 return best
}
function aimAt(x,y){
 const p=groundAt(x,y),point=ground({x:p.x,z:p.z,r:aim.a.r},rocks,!!battle)
 aim.tree=battle||pickDrop(x,y)?null:treeOnScreen(x,y)||woods.get(plotId(Math.round(point.x/S),Math.round(point.z/S)))
 aim.tx=aim.tree?.x??point.x;aim.tz=aim.tree?.z??point.z;drawAim()
}
function drawAim(){
 if(!aim)return
 const a=aim.a,[x,y]=asScreen(a.x,.12,a.z),[x1,y1]=asScreen(aim.tx,.12,aim.tz)
 const d=Math.hypot(x1-x,y1-y)||1
 const endX=x1-(x1-x)*Math.min(17,d*.25)/d,endY=y1-(y1-y)*Math.min(17,d*.25)/d
 $('#orders').removeAttribute('hidden')
 for(const line of all('#orders line')){
  line.setAttribute('x1',x);line.setAttribute('y1',y)
  line.setAttribute('x2',endX);line.setAttribute('y2',endY)
 }
 $('#dest').setAttribute('transform',`translate(${x1} ${y1})`)
 $('#dart').setAttribute('transform',`translate(${endX} ${endY}) rotate(${Math.atan2(y1-y,x1-x)*180/Math.PI})`)
}
function cancelAim(){
 aim=null;$('#orders').setAttribute('hidden','')
}
function orderHero(a,x,z){
 a.tree=null
 a.route=route(a,{x,z},rocks,!!battle);a.age=0;a.hold=1.6
 if(!a.route.length){toast('这里无法通行，请选一处空地');return}
 state.ordered=true
 if(!battle){checkQuests();hud();persist()}
 else battle.orders++
}
function guideHero(){
 if(!state.team.length){openPanel('heroes');toast('请先让一位英雄上阵');return}
 const a=leaders.find(t=>t.id===focusId)||leaders[0]
 closePanel();paused=false;toggleBuild(false);focused=a.id
 target.set(a.x,.76,a.z);view();hud()
 toast('按住'+a.name+'拖出直线，松手后移动')
}
function directLeaders(dt){
 for(const a of leaders)if(a.hp>0){
  a.flinch=Math.max(0,a.flinch-dt);a.cd-=dt;a.cooldown=Math.max(0,a.cooldown-dt);a.swing=Math.max(0,a.swing-dt);a.stun=Math.max(0,a.stun-dt)
  a.hold=Math.max(0,(a.hold||0)-dt)
  a.wasX=a.x;a.wasZ=a.z
  const dest=a.route[0]
  if(!dest||aim?.a===a)continue
  const before=gap(a,dest)
  approach(a,dest,a.speed,dt)
  if(gap(a,dest)<.05){a.route.shift();a.hold=1.5;a.age=0}
  else if(before>0){
   a.age+=dt
   if(a.age>1.25){
    const end=a.route[a.route.length-1]
    a.route=route(a,end,rocks,!!battle);a.age=0
   }
  }
 }
 if(!battle){
  contacts(leaders,rocks,false,dt)
  for(const a of leaders)state.positions[a.id]={x:a.x,z:a.z}
 }
}
function drawLeaders(){
 for(const a of leaders){
  a.tag.hidden=!!selected||a.hp<=0
  a.obj.visible=a.ring.visible=a.hp>0
  a.pin.visible=!!a.route.length&&a.hp>0
  if(a.hp<=0)continue
  const pos=a.route[a.route.length-1]
  if(pos)a.pin.position.set(pos.x,.134,pos.z)
  const k=a.swing/.26
  a.obj.position.set(a.x,.078+Math.abs(Math.sin(a.walk*4))*.064,a.z)
  a.obj.rotation.y=a.face;a.obj.rotation.x=Math.sin(k*Math.PI)*.22
  a.left.rotation.x=.51*Math.sin(a.walk*4);a.right.rotation.x=-a.left.rotation.x
  a.weapon.rotation.x=.416+1.42*Math.sin(k*Math.PI)
  a.ring.position.set(a.x,.112,a.z);a.ring.scale.setScalar(aim?.a===a?1.29:focused===a.id?1.09:1)
  a.tag.classList.toggle('chosen',aim?.a===a)
  a.tag.classList.toggle('hurt',a.flinch>0)
  const cutting=a.tree&&woods.get(a.tree)
  const caption=cutting&&cutting.progress>0?'伐木 '+Math.floor(cutting.progress/3.3*100)+'%':a.name
  if(a.tag.firstChild.textContent!==caption)a.tag.firstChild.textContent=caption
  a.tag.querySelector('i').style.width=Math.max(0,a.hp/a.max*100)+'%'
  project(a.tag,a.x,2.04,a.z)
 }
 if(aim)drawAim()
}


const scrollIcon='<svg class="scrollIcon" viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(15 16 16)" stroke="#7d3e22" stroke-width="1.5"><path fill="#ffe5a1" d="M6 4h20v23H6z"/><rect x="3" y="2" rx="2" width="26" height="5" fill="#e5a345"/><rect x="3" y="25" rx="2" width="26" height="5" fill="#e5a345"/><path d="M13 7v17l3-3 3 3V7" fill="#b73924"/><circle cx="16" cy="15" r="5" fill="#ffbf48"/><path d="M16 12l3 3-3 3-3-3z" stroke="none" fill="#ac3825"/></g></svg>'
function drawPanel(id,panel){
 const s=state,ids=pool(s),chance=ids.length?Number((100/ids.length).toFixed(2)):0
 const coins=`<span class="wallet voucher">${scrollIcon} 招募卷 × ${s.tickets}</span>`
 const rule=!ids.length?'所有英雄均已达到五星。':s.heroes.length<roster.length?'优先抽取未拥有的英雄，本轮不会重复。':'重复抽取自动升星，每星提升 12% 基础攻击和生命。满星英雄退出抽取。'
 const pullButton=btn('draw',ids.length?`${id==='reveal'?'再抽一次':'抽取一次'}　${scrollIcon} ${drawCost}`:'已全部满星',s.tickets<drawCost||!ids.length,'primary pull')
 const help=ids.length?`<p class="poolHint">${s.tickets?'每抽消耗 1 张招募卷。':'招募卷不足。'}每场首杀和首领各掉 1 张，派英雄靠近拾取。</p>`:''
 if(id==='tavern'){
  panel('招募英雄',`<div class="row poolTitle"><span>已拥有 <strong>${s.heroes.length} / 4</strong></span>${coins}</div>
  <div class="deck">${roster.map((h,j)=>`<div class="ticket ${ids.includes(j)?'':'rest'}" style="--tint:${h.tint}">${portrait(j)}<b>${h.name}</b><small>${h.role}</small><em>${ids.includes(j)?chance+'%':s.stars[j]===5?'已满星':'已拥有'}</em></div>`).join('')}</div>
  <p>${rule}</p>${help}<div class="buttons">${secondary('heroes','我的英雄')}${pullButton}</div>`)
 }else{
  const i=focusId,star=s.stars[i],a=stats(i,s.equipment[i],star)
  panel(star===1?'新英雄加入':'英雄升星',`<div class="row poolTitle"><span>${s.team.includes(i)?'已上阵':'后备英雄'}　·　出战 ${s.team.length} / 3</span>${coins}</div>
   <div class="reveal" style="--tint:${a.tint}">${portrait(i)}<b>${'★'.repeat(star)}</b><h3>${a.name} · ${a.role}</h3><p>${a.gift}</p></div>${statLine(a)}
   <p class="poolHint">${ids.length?'下次可抽取 '+ids.map(j=>roster[j].name).join('、')+'，各 '+chance+'%。':rule}</p>${help}
   <div class="buttons">${pullButton}${btn('detail:'+i,'整备英雄')}</div>`)
 }
}

// The bridge queue and the walk into town are separate from the resident count.
const queueTag=marker('mapButton arrivals',btn('welcome','',false,'westGate'))
const queuePeople=[],inside=[],outgoing=[],chopHint=marker('mapButton woodHint',btn('logging','伐木',false,''))
let treeIndex=0
function spawnArrival(x){
 const obj=template('arrival'+(treeIndex%4),()=>person(treeIndex%4))
 treeIndex++;obj.scale.setScalar(1.64);obj.rotation.y=1.5;obj.position.set(x,.12,.06);scene.add(obj)
 queuePeople.push(obj)
}
for(let i=0;i<state.queue;i++)spawnArrival(-10.79-i*1.026)
function depart(){
 const obj=template('arrival1',()=>person(1))
 obj.scale.setScalar(1.72);obj.rotation.y=-Math.PI/2;obj.position.set(-2.8,.14,.65)
 const tag=marker('mark fleeing','逃跑 −1')
 scene.add(obj);outgoing.push({obj,tag})
}
function welcome(){
 if(battle||!state.queue)return
 if(state.people>=cap()){openPanel('recruit');toast('住房不足，请增建民居');return}
 if(state.res[0]<welcomeCost){toast('接纳需要 '+welcomeCost+' 金，还差 '+(welcomeCost-state.res[0])+' 金');return}
 state.res[0]-=welcomeCost
 state.people++;state.accepted++;state.queue--
 const newcomer=queuePeople.shift()
 if(newcomer)inside.push(newcomer)
 if(mode==='recruit')openPanel('recruit')
 updateQueue(0)
 checkQuests();hud();persist()
 if(!mode)pop('领民 +1 · −'+welcomeCost+' 金',-8.1,2,.05)
}
function updateQueue(dt){
 const pace=policies[state.rate].arrival
 if(!battle&&!state.report&&state.queue<queueLimit&&pace){
  state.arrival+=dt*pace
  if(state.arrival>=arrivalSeconds){state.arrival-=arrivalSeconds;state.queue++;spawnArrival(-16.48);hud();persist()}
 }
 const walk=(obj,end)=>{
  const p=obj.position
  const dx=cl(end-p.x,-dt*2.05,dt*1.92)
  p.x+=dx
  p.y=.078+(p.x< -9.45?.22+.34*Math.max(0,Math.sin(Math.PI*(p.x+15.65)/6.2)):0)+.024*Math.sin(clock*3+p.x)
  obj.rotation.z=dx?Math.sin(clock*10)*.1:0
  obj.visible=!battle
 }
 queuePeople.forEach((v,i)=>walk(v,-10.37-i*1.048))
 for(let j=inside.length-1;j>=0;j--){
  const obj=inside[j];walk(obj,-2.66)
  if(obj.position.x>=-2.67){scene.remove(obj);inside.splice(j,1);refreshResidents()}
 }
 for(let j=outgoing.length-1;j>=0;j--){
  const {obj,tag}=outgoing[j]
  walk(obj,-16.6)
  tag.hidden=!!battle||obj.position.x< -6.1||!!selected
  if(!tag.hidden)project(tag,obj.position.x,1.65,.65)
  if(obj.position.x<=-16.55){scene.remove(obj);tag.remove();outgoing.splice(j,1)}
 }
 const [x,y]=asScreen(-10.78,2.31,.2)
 queueTag.hidden=!!battle||!!selected||slotOpen||x< -32||x>w+32
 queueTag.style.left=cl(x,67,w-67)+'px';queueTag.style.top=y+'px'
 const el=queueTag.firstChild
 const label=state.queue?'接纳 · '+welcomeCost+'金 ('+state.queue+')':pace?'到达 '+Math.ceil((arrivalSeconds-state.arrival)/pace)+'s':'重税停迁'
 if(el.textContent!==label)el.textContent=label
 el.disabled=!state.queue
}
function syncWoods(){
 for(const t of woods.values()){scene.remove(t.obj);t.tag?.remove()}
 for(const t of plots.values()){scene.remove(t.obj);t.tag.remove()}
 const old=new Map(woods);woods.clear();plots.clear()
 for(let i=-4;i<=4;i++)for(let j=-3;j<=4;j++){
  if(!tile(i,j)||!forest(i,j)||tileAt(i,j))continue
  const key=plotId(i,j),x=i*S,z=j*S
  if(state.cleared.includes(key)){
   const obj=template('plot',foundation)
   obj.position.set(x,0,z);scene.add(obj)
   const tag=marker('mapButton plusPlot',btn('plot:'+state.cleared.indexOf(key),icon('plus'),false,''))
   tag.firstChild.setAttribute('aria-label','在开垦地块建造')
   plots.set(key,{key,i,j,x,z,obj,tag})
  }else{
   const index=Math.abs(i*13+j*7)%6
   const obj=template('tree'+index,()=>grove(index))
   obj.position.set(x,0,z);obj.userData.tree=key;scene.add(obj)
   woods.set(key,{key,x,z,i,j,obj,progress:old.get(key)?.progress||0})
  }
 }
}
function firstWood(){
 return woods.get('2,3')||woods.get('3,1')||woods.values().next().value
}
function treeOnScreen(x,y){
 let best=null,min=Infinity
 for(const tree of woods.values()){
  const [u,v]=asScreen(tree.x,1.23,tree.z)
  const dx=Math.hypot(x-u,y-v)
  if(dx<Math.max(15,h/vh*.88)&&dx<min){best=tree;min=dx}
 }
 return best
}
function taskTree(a,tree){
 if(!a||!tree||battle)return
 for(const other of leaders)if(other.tree===tree.key&&a!==other){toast('已有英雄在此伐木');return}
 const angle=Math.atan2(a.z-tree.z,a.x-tree.x)
 const dest=ground({x:tree.x+.96*Math.cos(angle),z:tree.z+.96*Math.sin(angle),r:a.r},rocks,false)
 a.route=route(a,dest,rocks,false);a.age=0;a.tree=tree.key;focused=a.id
 if(!a.route.length&&gap(a,tree)>1.62){a.tree=null;toast('道路受阻，请先移开建筑');return}
 closePanel();toggleBuild(false);paused=false;hud()
 toast(a.name+'前往伐木 · 完成后可在此建造')
}
function chop(dt){
 for(const a of leaders){
  if(!a.tree)continue
  const tree=woods.get(a.tree)
  if(!tree){a.tree=null;continue}
  if(gap(a,tree)>1.61){
   if(!a.route.length){a.tree=null;toast('伐木路线被挡住了')}
   continue
  }
  a.route=[];a.face=Math.atan2(tree.x-a.x,tree.z-a.z)
  tree.progress+=dt
  if(a.swing<=0)a.swing=.26
  tree.obj.rotation.z=tree.progress>2.75?-1.28*(tree.progress-2.75)/.55:Math.sin(tree.progress*15)*.066
  if(tree.progress<3.3)continue
  state.res[2]+=32
  state.cleared.push(tree.key);a.tree=null
  syncWoods();checkQuests();hud();persist()
  pop('+32 木材',tree.x,2,tree.z)
  toast('开拓成功 · 点击地块上的 ＋ 建造')
 }
}
function trackMap(){
 project(crown,0,6.89,-.88);crown.hidden=!!selected||!!battle||controlDrag||h<600||!keep().hp
 renderDrops();projectIncome()
 const show=!battle&&!selected&&!slotOpen
 for(const t of plots.values()){
  t.tag.hidden=!show;project(t.tag,t.x,.32,t.z)
 }
 const suggested=firstWood()
 chopHint.hidden=!show||!suggested||!leaders.length||state.cleared.length>0||leaders.some(a=>a.tree)
 if(!chopHint.hidden)project(chopHint,suggested.x,2.86,suggested.z)
 for(const t of woods.values()){
  const worker=leaders.find(a=>a.tree===t.key)
  if(worker&&!t.tag)t.tag=marker('mark cutting','')
  if(t.tag){
   t.tag.hidden=!show||!worker||t.progress>0
   if(!t.tag.hidden){
    t.tag.textContent=t.progress?'伐木 '+Math.floor(t.progress/3.3*100)+'%':'前往林地'
    project(t.tag,t.x,3.2,t.z)
   }
  }
 }
 gateMark.hidden=roadMark.hidden=!battle&&!selected
 if(!gateMark.hidden){
  for(const [tag,x,z] of [[gateMark,12.4,-.7],[roadMark,1.61,13.94]]){
   const [px,py]=asScreen(x,2.68,z)
   tag.style.left=cl(px+(tag===roadMark?-47:0),37,w-37)+'px'
   tag.style.top=cl(py+(tag===roadMark?44:-46),145,h-126)+'px'
  }
 }
 for(const b of damaged()){
  let tag=damageTags.get(b.id)
  if(!tag){
   tag=marker('damageTag',`<div class="meter"><i></i></div>${btn('inspect:'+b.id,'维修',false,'')}`)
   damageTags.set(b.id,tag)
  }
  tag.hidden=!!selected
  tag.classList.toggle('ruined',!b.hp)
  tag.querySelector('i').style.width=100*b.hp/hpMax(b)+'%'
  tag.querySelector('button').hidden=!!battle||!!b.hp
  project(tag,b.i*S,b.key==='castle'?6.52:b.key==='farm'?1.14:2.74,b.j*S)
 }
}
function animateFrontier(dt){updateQueue(dt)}
function wreck(b){
 if(permanent(b)){
  if(b.key==='smith'){
   models.get(b.id).geometry=model('smith',b.lv,true).geometry
   pop('工坊停工',b.i*S,2.6,b.j*S)
   toast('工坊损毁 · 战后维修可恢复锻造')
  }else pop('城防耗尽',0,5,0)
  return
 }
 const obj=models.get(b.id)
 scene.remove(obj);obj.tag?.remove();models.delete(b.id)
 damageTags.get(b.id)?.remove();damageTags.delete(b.id)
 for(let i=puffs.length-1;i>=0;i--)if(puffs[i].house===b){
  scene.remove(puffs[i].mesh);puffs.splice(i,1)
 }
 for(let i=rotors.length-1;i>=0;i--)if(rotors[i].parent===obj)rotors.splice(i,1)
 clearSite(b)
 state.placed=state.placed.filter(t=>t.id!==b.id)
 rocks=obstacles(state.placed)
 const lost=reconcileTown()
 battle.broken.push(b.id);battle.destroyed.push(b.key);battle.displaced+=lost
 const text=buildings[b.key][0]+'被摧毁'+(lost?' · '+lost+' 人离开':'')
 pop(text,b.i*S,1.86,b.j*S)
 if(lost)toast(text+' · 人口 '+state.people+'/'+cap())
 for(let j=0;j<7;j++){
  const a=j*Math.PI*2/7
  shot(new T.Vector3(b.i*S,.68,b.j*S),new T.Vector3(b.i*S+Math.sin(a),.08,b.j*S+Math.cos(a)),j%2?'#986645':'#d0b184',.16,.55)
 }
 hud()
}
function repairList(){
 return damaged().sort((a,b)=>a.hp-b.hp).map(b=>`<div class="block row"><div><h3>${buildings[b.key][0]}${canUpgrade(b)?' Lv.'+b.lv:''}</h3><small>${b.hp?'耐久 '+b.hp+' / '+hpMax(b):'已损毁'}</small><br>${price(repairCost(b))}</div>${btn('repair:'+b.id,'维修',!enough(repairCost(b)))}</div>`).join('')
}
function fix(b){
 if(!b||(!b.hp&&!permanent(b))||b.hp>=hpMax(b)||!pay(repairCost(b)))return
 b.hp=hpMax(b);sync()
 if(mode==='repairs'&&damaged().length)openPanel('repairs')
 else closePanel()
 toast(buildings[b.key][0]+'已修复，等级保留');hud();persist()
}

if(legacy){checkQuests();toast('旧城镇、英雄和装备已保留')}
if(smithRefund.some(Boolean))toast(`已合并工坊 · 退回 ${smithRefund[0]} 金、${smithRefund[2]} 木材、${smithRefund[3]} 石料`)
if(refunded||converted||oldLoss)toast([converted?'原有民居已拆分为独立住房':'',refunded?'已退回未转换的升级花费':'',oldLoss?'住房不足，'+oldLoss+' 人离开':''].filter(Boolean).join(' · '))
for(const d of state.drops)showDrop(d)
sync();hud();resetView()
animateTown(.01);drawLeaders()
renderer.render(scene,camera)
if(state.report)results()
persist()
requestAnimationFrame(render)

