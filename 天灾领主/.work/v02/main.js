
import * as T from 'three'
import {S,rnd,building,landmark,rotor,person,wolf,sheep,tile,landscape,lane,Batch,kinds} from './art.js'
import {gear,roster,loadout,slots,available,stats,dress,draw,pool,drawCost} from './armory.js'
import {body,approach,route,contacts,knock,gap,obstacles,ground} from './field.js'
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
let zoom=1,angle=.414,pitch=.733,w,h,vh
function view(){
 w=innerWidth;h=innerHeight;vh=(w<=700||h>w?Math.min(49,Math.max(22,20.4*h/w)):Math.min(27,Math.max(17.4,31*h/w)))/zoom
 if(renderer.domElement.style.width!==w+'px'||renderer.domElement.style.height!==h+'px')renderer.setSize(w,h)
 Object.assign(camera,{top:vh/2,bottom:-vh/2,right:w/h*vh/2,left:-w/h*vh/2})
 camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(49).add(target)
 camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 scene.fog??=new T.Fog(0xc9e3ef,53,74)
}
view()
window.addEventListener('resize',()=>{cancelAim();if(battle)resetView();else view();hud()})
landscape(scene)
const initial=[['castle',0,0],['home',-2,1],['home',-3,1],['mill',-2,2],['farm',-3,2],['farm',-3,3],['wood',-2,-2],['mine',1,-3],['tower',2,1],['home',2,-2],['smith',-3,-2],['tower',2,-1]]
const all=s=>Array.from(document.querySelectorAll(s))
const img=(i,cl='')=>`<img class="${cl}" src="${images[i]}" alt="">`
const icon=i=>`<svg aria-hidden="true"><use href="#${i}"/></svg>`
const btn=(action,label,off=false,cls='primary')=>`<button class="${cls}" data-act="${action}" ${off?'disabled':''}>${label}</button>`
const secondary=(a,l,off=false)=>btn(a,l,off,'secondary')
const resourceIds=['gold','food','woodR','stone','population'],resNames=['金币','粮食','木材','石料','人口']
const buildings={
 home:['民居',[20,0,35,8],'每级增加 4 个住房。新居民可分配到生产建筑。'],
 farm:['农田',[15,0,22,0],'每级增加 3 个农夫岗位，紧邻风车额外增产 3 粮。'],
 wood:['伐木场',[15,10,16,10],'每级增加 4 个伐木岗位，每名工人每轮产出 3 木材。'],
 mine:['采石场',[25,10,35,5],'每级增加 4 个采石岗位，每名工人每轮产出 2 石料。'],
 smith:['工坊',[45,0,40,26],'专门锻造英雄装备。每增加一级总工坊等级，单件装备少花 4 金，最多减 20 金。'],
 wall:['栅墙',[5,0,15,6],'每级提供 120 耐久。建在东侧道路上拦住狼群，战后自动修复。'],
 tower:['箭塔',[45,0,40,25],'城门两侧各一座，固定守护城堡。'],
 mill:['风车',[],'相邻农田每轮额外生产 3 粮食。可免费搬迁。'],
 castle:['领主堡',[60,40,65,45],'每级提升城防与征税收入，解锁更高级建筑。']
}
const disaster=[
 {name:'永冬寒潮',effect:'粮食产量减半',ore:'寒霜晶',sites:['地热温室','霜冻壕沟'],boss:'霜牙狼王'},
 {name:'陨星火雨',effect:'木材产量减半',ore:'陨火岩',sites:['陨铁窑','赤焰地阵'],boss:'熔岩狼王'},
 {name:'怒海洪潮',effect:'石料产量减半',ore:'潮汐珠',sites:['水运商港','环城水道'],boss:'深渊狼王'},
 {name:'苍穹雷暴',effect:'征税收入减半',ore:'雷鸣石',sites:['雷晶锯场','驭雷石碑'],boss:'风暴狼王'}
]
const siteValue=(n,l)=>l?[3+l,15+5*l,5*l,15+5*l,10+5*l,30+5*l,1+l,20+5*l][n]:0
const siteDesc=(n,l)=>['每周补充 '+siteValue(n,l)+' 名农民','首波每只怪受伤 '+siteValue(n,l),'建造与升级减免 '+siteValue(n,l)+' 金','第二波每只怪受伤 '+siteValue(n,l),'征税额外获得 '+siteValue(n,l)+' 金','增加 '+siteValue(n,l)+' 城防','每轮额外采集 '+siteValue(n,l)+' 木材','首领额外受到 '+siteValue(n,l)+' 伤害'][n]
const fresh=()=>({version:2,res:[320,175,160,110],people:12,jobs:[5,4,3],taxes:1,taxClock:0,week:1,weather:0,used:[0],heroes:[],team:[],stars:[0,0,0,0],bag:gear.map(()=>0),equipment:loadout(),ordered:false,positions:{},sites:Array(8).fill(0),stock:[0,0,0,0],time:0,tick:0,wins:0,step:0,report:null,placed:initial.map(([key,i,j],id)=>({id,key,i,j,lv:1,wait:0,fixed:true})),next:initial.length})
const keySave='scourge.lords.three.demo.v1'
let state=fresh(),storeOK=true,legacy=false
function migrate(s){
 if(s.version===2)return s
 legacy=true
 const towers=s.placed.filter(b=>b.key==='tower').sort((a,b)=>b.lv-a.lv)
 s.placed=s.placed.filter(b=>b.key!=='tower')
 for(const t of towers.slice(2))for(let lv=1;lv<=t.lv;lv++)buildings.tower[1].forEach((v,j)=>s.res[j]+=Math.ceil(v*lv*(lv>1?1.3:1)))
 for(const [n,j] of [1,-1].entries()){
  const other=s.placed.find(b=>b.i===2&&b.j===j)
  if(other){
   const cells=[]
   for(let x=-4;x<=4;x++)for(let z=-3;z<=3;z++)if(tile(x,z)&&!(x===2&&Math.abs(z)===1)&&!s.placed.some(b=>b.i===x&&b.j===z))cells.push([x,z])
   const best=cells.sort((a,b)=>Math.hypot(a[0]+3,a[1]+2)-Math.hypot(b[0]+3,b[1]+2))[0]||[-5,-1]
   ;[other.i,other.j]=best
  }
  s.placed.push({id:s.next++,key:'tower',i:2,j,lv:towers[n]?.lv||1,wait:0,fixed:true})
 }
 delete s.tools
 Object.assign(s,{version:2,bag:gear.map(()=>0),equipment:loadout(),positions:{},ordered:false,step:0})
 return s
}
try{let st=JSON.parse(localStorage.getItem(keySave));if(st&&st.placed?.length>=11)state=migrate(st)}catch{storeOK=false}
state.stars??=roster.map((_,i)=>state.heroes.includes(i)?1:0)
let focusId=state.team[0]??state.heroes[0]??0,tabSlot=0,chosenGear=0
const leaders=[]
let aim=null,rocks=[],focused=null
let mode='',paused=false,speed=1,selected=null,moving=null,inspecting=null,battle=null,toastUntil=0,siteId=0,panelTrigger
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
const active=b=>b.wait<=0
const level=b=>b.lv-(active(b)?0:1)
const sum=k=>state.placed.reduce((n,b)=>n+(b.key===k?level(b):0),0)
const cap=()=>4*sum('home')
const seats=()=>[3*sum('farm'),4*sum('wood'),4*sum('mine')]
const free=()=>state.people-state.jobs.reduce((a,b)=>a+b,0)
const castleHP=()=>320+100*(sum('castle')-1)+siteValue(5,state.sites[5])
const danger=()=>state.time>=60
const days=()=>Math.min(7,Math.floor(state.time/30)+1)
const taxValue=()=>Math.floor((state.people*(4+sum('castle'))+siteValue(4,state.sites[4]))*(danger()&&state.weather===3?.5:1))
const discount=()=>siteValue(2,state.sites[2])
function production(){
 const mill=state.placed.find(b=>b.key==='mill')
 let extra=state.placed.filter(b=>b.key==='farm'&&level(b)&&Math.max(Math.abs(b.i-mill.i),Math.abs(b.j-mill.j))<=1).length*3
 const values=[2*sum('castle'),3*state.jobs[0]+(state.jobs[0]?extra:0),3*state.jobs[1]+siteValue(6,state.sites[6]),state.jobs[2]*2]
 if(danger()&&state.weather<3)values[state.weather+1]=Math.floor(values[state.weather+1]/2)
 return values
}
function cost(type,l=1){
 let x=buildings[type][1].map(n=>Math.ceil(n*l*(l===1?1:1.3)))
 if(x.length)x[0]=Math.max(0,x[0]-discount())
 return x
}
const forgeCost=i=>gear[i].cost.map((n,k)=>k?n:n-Math.min(20,(sum('smith')-1)*4))
const enough=c=>c.every((v,i)=>state.res[i]>=v)
const pay=c=>{if(!enough(c)){toast('资源不足，先征税或分配农民');return false} c.forEach((v,i)=>state.res[i]-=v);return true}
const price=c=>`<span class="price">${c.map((v,i)=>v?img(resourceIds[i])+`<span class="${v>state.res[i]?'danger':''}">${v}</span>`:'').join('')||'免费'}</span>`
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('on');toastUntil=performance.now()+2400}
const models=new Map(),units=[],animals=[],puffs=[],rotors=[],floats=[],hotspots=[]
const templates=new Map()
function template(name,make){
 if(!templates.has(name))templates.set(name,make())
 return templates.get(name).clone()
}
function model(key,lv=1){return template(key+lv,()=>building(key,lv))}
function marker(cls,body){
 let m=document.createElement('div');m.className=cls;m.innerHTML=body;$('#marks').appendChild(m);return m
}
const projected=new T.Vector3()
function project(m,x,y,z){
 projected.set(x,y,z).project(camera);m.style.left=(projected.x+1)*w*.5+'px';m.style.top=(1-projected.y)*h*.5+'px'
}
function pop(text,x,y,z){let el=marker('floating',text);floats.push({x,y,z,el,t:0})}
const points=[[-2.18,10.08],[11.39,-.09],[5.68,10.1],[8.21,10.17],[-11.8,4.2],[1.16,12.35],[-5.08,10.08],[3.16,10.04]]
function syncSites(){
 for(const obj of hotspots)scene.remove(obj)
 hotspots.length=0
 state.sites.forEach((lv,k)=>{
  if(!lv)return
  const [x,z]=points[k],obj=template('site'+k+'-'+lv,()=>landmark(k,lv))
  obj.position.set(x,.035,z);obj.userData.site=k;hotspots.push(obj);scene.add(obj)
 })
}
function focusSite(k){
 const [x,z]=points[k]
 target.set(x*.73,.8,z*.71);zoom=1.22;view()
 pop(disaster[k>>1].sites[k%2]+' Lv.'+state.sites[k],x,3.38,z)
}
function sync(){
 syncSites()
 for(let g of models.values()){scene.remove(g);if(g.tag)g.tag.remove()}
 models.clear();rotors.length=0
 for(const b of state.placed){
  const obj=model(b.key,b.lv)
  obj.position.set(b.i*S,.04,b.j*S);obj.userData.id=b.id
  if(b.key==='mill'){const a=template('rotor',rotor);a.rotation.z=.55;obj.add(a);rotors.push(a)}
  if(!active(b))obj.tag=marker('mark','施工中')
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
 for(let i=0;i<Math.min(22,state.people);i++){
  const obj=template('p'+i%4,()=>person(i%4))
  const b=state.placed.filter(b=>['mine','wood','farm','smith','home'].includes(b.key))[i%state.placed.filter(b=>['mine','wood','farm','smith','home'].includes(b.key)).length]
  let path=i===0?[[-15,.12],[0,.2]]:i===1?[[-1,3],[.1,4.2],[.02,8.98]]:b.j>0?[[0,2.42],[.14,4.23],[b.i*S,4.2],[b.i*S,b.j*S-1]]:[[3,.1],[b.i*S,.05],[b.i*S,b.j*S+1.08]]
  scene.add(obj);units.push({obj,path,phase:rnd()*22,pace:.11+rnd()*.073})
 }
 syncLeaders()
}
for(let i=0;i<6;i++){
 const obj=template('lamb',sheep);scene.add(obj)
 animals.push({obj,x:1.65+rnd()*4.1,z:5.26+rnd()*2.34})
}
const crown=marker('mark',icon('crown')+'晨曦堡')
const cliffMark=marker('mark','')
cliffMark.style.background='#763a27e8';cliffMark.innerHTML=icon('swords')+'兽潮来向'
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
  a.obj.visible=!tileAt(Math.round(a.obj.position.x/S),Math.round(a.obj.position.z/S))
 }
 for(let p of puffs){
  let b=p.house,smith=b.key==='smith',t=(clock*.76+p.time)%4
  p.mesh.position.set(b.i*S+(smith?.56:.46)+t*.117,(smith?2.13:1.67)+t*.39,b.j*S-(smith?.31:.47))
  p.mesh.scale.setScalar(.53+t*.176);p.mesh.visible=active(b)
 }
 project(crown,0,6.89,-.88);crown.hidden=!!selected||!!battle||controlDrag||h<600
 project(cliffMark,12.65,2.29,lane(12.65));cliffMark.hidden=!selected||state.step<2
 for(let i=floats.length-1;i>=0;i--){
  let f=floats[i];f.t+=dt*1.1;project(f.el,f.x,f.y+f.t,f.z);f.el.style.opacity=1-f.t*.72
  if(f.t>1.34){f.el.remove();floats.splice(i,1)}
 }
}
const objectives=[['抽取第一位英雄','tavern'],['在工坊锻造一件装备','forge'],['给英雄穿上装备','outfit'],['按住英雄，拖动后松手','guide'],['向城民征税一次','taxes'],['抽取第二位英雄','tavern'],['击退三波兽潮','start']]
function advanceQuest(n){
 if(state.step!==n)return
 state.step++
 state.res[0]+=25
 toast('手令完成 · 获得 25 金币')
}
function checkQuests(){
 const st=state.step
 if([state.heroes.length,state.bag.some(Boolean),state.equipment.some(a=>a.some(k=>k>=0)),state.ordered,state.collected,state.heroes.length>=2,state.wins][st]){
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
  b.onpointerenter=e=>{if(e.pointerType!=='touch'&&!selected){$('#tip').hidden=false;$('#tip').innerHTML=`<strong>${buildings[kinds[i]][0]}</strong>${price(cost(kinds[i]))}<p>${buildings[kinds[i]][2]}</p>`}}
  b.onpointerleave=()=>$('#tip').hidden=true
 })
 $('#build').insertAdjacentHTML('beforeend',btn('towers',img('tower')+'<span>箭塔 2/2</span>',false,'fortInfo')+btn('builder',icon('cross')+'收起',false,'drawer-end'))
}
function timer(n){const s=Math.max(0,Math.ceil(n));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function hud(){
 const d=disaster[state.weather]
 resourceIds.forEach((k,i)=>$('#res'+i).textContent=i===4?state.people+'/'+cap():state.res[i]>=10000&&innerWidth<=700?(state.res[i]/10000).toFixed(1)+'万':Math.floor(state.res[i]).toLocaleString())
 $('#level').textContent='Lv.'+sum('castle')
 $('#week').textContent='第 '+state.week+' 周　·　第 '+days()+' 天'
 $('#storm').innerHTML=(state.weather===0?icon('snow'):'')+d.name
 $('#weather').style.setProperty('--pos',state.weather*100/3+'%')
 $('#timer').innerHTML=icon('clock')+(battle?'怪物来袭<b>战斗中</b>':'兽潮倒计时<b>'+timer(210-state.time)+'</b>')
 $('#start').innerHTML=icon('swords')+(battle?'正在守城':'提前迎战')
 $('#start').disabled=!!battle
 $('#step').textContent=state.step>=7?'周常':(state.step+1)+' / 7'
 $('#objective').textContent=battle?'击退三波兽群':objectives[state.step]?.[0]||'守住晨曦谷'
 $('#progress i').style.width=(battle?battle.wave/3:state.step/7)*100+'%'
 $('[data-act="pause"]').innerHTML=icon(paused?'play':'pause')
 $('[data-act="speed"]').textContent=speed+'×'
 $('#badge-taxes').hidden=!state.taxes;$('#badge-taxes').textContent=state.taxes
 $('#badge-recruit').hidden=!free();$('#badge-recruit').textContent=free()
 $('#badge-forge').hidden=!state.heroes.length||state.bag.some(Boolean)
 $('#badge-tavern').hidden=state.heroes.length>=2||state.res[0]<drawCost
 $('#badge-heroes').hidden=!(state.heroes.length&&state.bag.some((_,k)=>available(state,k)>0))
 for(let k of kinds){
  $('#s-'+k).classList.toggle('dull',!enough(cost(k)))
  $('#s-'+k).classList.toggle('selected',selected===k)
 }
 $('footer').hidden=!!battle;$('#battle').hidden=!battle
 $('#central').hidden=!paused&&!selected
 const status=[paused,selected,moving,selected&&choice?.ok,innerWidth,innerHeight,discount()].join('/')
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
 target.x=cl(target.x+x,-10,11);target.z=cl(target.z+z,-9,9);view()
}
function resetView(){
 if(battle){
  angle=mobile()?1.39:.47;pitch=mobile()?.92:.83
  target.set(7.54,.72,0);zoom=mobile()?Math.min(1.79,Math.min(49,Math.max(22,20.4*h/w))/Math.max(19.8,11.7*h/w)):1.32;view();return
 }
 angle=.414;pitch=.733
 target.set(mobile()?(state.team.length?1.59:-.62):0,mobile()?1.12:.52,0);zoom=1;view()
}
function scale(newZoom,x=w/2,y=h/2){
 const before=groundAt(x,y);zoom=cl(newZoom,.74,2.15);view();const after=groundAt(x,y)
 pan(before.x-after.x,before.z-after.z)
}
function legal(i,j){
 const existing=tileAt(i,j)
 return !!(selected&&(tile(i,j)||(selected==='wall'&&j===0&&i>=2&&i<=4))&&(!existing||existing.id===moving))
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
 if(battle||!kinds.includes(type)||type==='tower')return
 if(selected===type&&id===null){cancelBuild();hud();return}
 cancelBuild()
 if(id===null&&!enough(cost(type))){toast('资源不足 · 需要 '+cost(type).map((v,i)=>v?resNames[i]+v:'').filter(Boolean).join('、'));return}
 selected=type;moving=id;slotOpen=false;document.body.classList.remove('expanded');document.body.classList.add('placing')
 if(moving!==null)models.get(moving).visible=false
 for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)if(legal(i,j)){
  const g=new T.Mesh(square,cellMat);g.rotation.x=-Math.PI/2;g.position.set(i*S,.099,j*S)
  g.add(new T.LineSegments(edgeGeo,edgeMat));grid.add(g)
 }
 canvas.classList.add('construct')
 ghost=model(type,id!==null?find(id).lv:1)
 ghost.material=ghost.material.clone();ghost.material.transparent=true;ghost.material.opacity=.81
 ghost.visible=false;scene.add(ghost)
 if(mobile()){
  const places=grid.children.map(g=>({i:Math.round(g.position.x/S),j:Math.round(g.position.z/S)}))
  const ideal=type==='wall'?[3,0]:[-1,2]
  places.sort((a,b)=>dist(a.i,a.j,...ideal)-dist(b.i,b.j,...ideal))
  if(places[0]){previewCell(places[0].i,places[0].j);target.x=choice.i*S*.68;target.z=choice.j*S*.68;zoom=1;view()}
 }
 if(!grid.children.length){cancelBuild();toast('没有空地，请先搬迁或拆除建筑')}
 hud()
}
function previewCell(i,j){
 if(!selected)return
 let ok=legal(i,j)
 choice={i,j,ok}
 ghost.visible=true;ghost.position.set(i*S,.111,j*S);ghost.material.color.set(ok?0xffffff:0xff6262)
 chosen.visible=true;chosen.position.set(i*S,.127,j*S);brush.color.set(ok?0x75ffb2:0xed4222)
 
}
function place(){
 if(!choice?.ok||!legal(choice.i,choice.j)){toast('请选择高亮的空地');return}
 const {i,j}=choice
 if(moving===null){
  if(!pay(cost(selected)))return
  state.placed.push({key:selected,i,j,id:state.next++,lv:1,wait:3,fixed:false})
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
 if(battle)return
 let hit=ray.intersectObjects([...models.values(),...hotspots],false)[0]
 if(hit?.object.userData.site!==undefined){siteId=hit.object.userData.site>>1;openPanel('sites');return}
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
   if(dragged){aimAt(e.clientX,e.clientY);orderHero(aim.a,aim.tx,aim.tz)}
   else if(!battle){focusId=aim.a.id;openPanel('outfit')}
  }
  cancelAim();return
 }
 if(!touches.size){if(!dragged&&e.type==='pointerup')tap(e.clientX,e.clientY);controlDrag=false}
}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release)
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
function showPanel(id){
 const s=state,d=disaster[s.weather]
 const panel=(title,content,wide=false,sticky=false)=>openPanel(id,title,content,wide,sticky)
 if(id==='inspect'){
  const b=find(inspecting),k=b.key,def=buildings[k],upgrade=cost(k,b.lv)
  const deny=k==='castle'?b.lv>=3:b.lv>=Math.min(3,sum('castle')+1)
  const action={smith:'forge',castle:'castle',home:'recruit',mine:'recruit',farm:'recruit',wood:'recruit'}[k]
  const detail=k==='tower'?`固定守卫城门 · 全城 2 座。射程 3.9 米，每 1.65 秒造成 ${3+b.lv} 点伤害。`:k==='wall'?(b.j===0?'已封锁东侧道路。':'当前在路旁。搬到东侧道路上才能拦截进攻。'):def[2]
  panel(def[0]+' · Lv.'+b.lv,`<div class="stack"><div>${img(k==='mill'?'farm':k,'item')}</div><p>${detail}</p></div>${!active(b)?'<p>正在施工，关闭面板后继续。</p>':`${k==='mill'?'':`<div class="block"><h3>${deny?b.lv===3?'建筑已满级':'先升级领主堡':'升至 Lv.'+(b.lv+1)}</h3>${deny?'':`<div class="row">${price(upgrade)}${btn('upgrade','升级',!enough(upgrade))}</div>`}</div>`}<div class="buttons">${action?btn(action,{forge:'锻造装备',castle:'城池详情',recruit:'分配农民'}[action]):''}${k!=='castle'&&k!=='tower'?secondary('move','搬迁'):''}${b.fixed?'':secondary('demolish','拆除')}</div>`}`)
 }else if(id==='recruit'){
  const rec=[0,30,0,0],seatsNow=seats()
  panel('招募与分工',`<div class="row"><h3>人口 ${s.people} / ${cap()}</h3><b>空闲 ${free()} 人</b></div>
  <div class="block"><div class="row"><span>招募 4 人　${price(rec)}</span>${btn('hire','招募',cap()-s.people<4||!enough(rec))}</div><p>${cap()-s.people<4?'住房不足，先建造或升级民居。':'新招募的农民可自由安排工作。'}</p></div>
  ${['农耕','伐木','采石'].map((v,i)=>`<div class="block row"><div class="stack">${img(resourceIds[1+i],'item')}<div>${v}<p>每 5 秒 +${production()[i+1]}</p></div></div><div class="counter">${btn('less:'+i,'−',!s.jobs[i],'')}<b>${s.jobs[i]}/${seatsNow[i]}</b>${btn('more:'+i,'+',!free()||s.jobs[i]>=seatsNow[i],'')}</div></div>`).join('')}
  <div class="buttons">${secondary('place:home','建民居')}${btn('close','完成分工')}</div>`)
 }else if(id==='economy'||id==='taxes'){
  panel(id==='economy'?'城池收支':'征收税金',`<p>每 5 秒结算一次生产。税令每 45 秒恢复 1 次，最多存 2 次。</p>
  <div class="block">${production().map((n,i)=>`<div class="row"><div class="stack">${img(resourceIds[i],'item')}${resNames[i]}</div><b>${s.res[i]}　<span class="zero">+${n}</span></b></div>`).join('')}</div>
  <p>可征税 ${s.taxes} / 2　${s.taxes<2?'下次恢复 '+timer(45-s.taxClock):'税令已满'}<br>每位农民缴纳 ${4+sum('castle')} 金，领主堡升级可提高税额。</p>
  <div class="buttons">${secondary('recruit','分配农民')}${btn('collect','征税 +'+taxValue()+' 金',!s.taxes)}</div>`)
 }else if(id==='tavern'||id==='reveal'){
  drawPanel(id,panel)
 }else if(['heroes','forge','outfit'].includes(id)){
  heroPanel(id,panel)
 }else if(id==='forecast'){
  panel(d.name+' · 第 '+s.week+' 周',`<p>第 3 天起，${d.effect}。第 7 天结束后，${d.boss}率领三波狼群攻城。</p><div class="block"><h3>本周战利品</h3><p>守城成功可建造${d.sites[0]}或${d.sites[1]}。已有的对应设施各产出 1 枚${d.ore}，用于永久升级。</p></div><div class="buttons">${secondary('sites:'+s.weather,'永久设施')}${btn('heroes','整备英雄')}</div>`)
 }else if(id==='sites'){
  const t=disaster[siteId]
  panel('永久设施',`<div class="buttons">${disaster.map((a,i)=>btn('sites:'+i,a.ore+' '+s.stock[i],false,i===siteId?'primary':'secondary')).join('')}</div>
  <p>再次遇到${t.name}，每座已有的对应设施在战后产出 1 枚${t.ore}，失守仍能领取。</p>
  ${[0,1].map(m=>{let k=siteId*2+m,l=s.sites[k];return `<div class="block"><div class="row"><h3>${t.sites[m]} · ${l?'Lv.'+l:'未建造'}</h3>${l&&l<5?btn('improve:'+k,'升级 · '+l+' 枚',s.stock[siteId]<l):''}</div><p>${l?btn('locate:'+k,'定位',false,'locate')+siteDesc(k,l):'在'+t.name+'中成功守城后可选。'}<br>${l<5?'下一级 · '+siteDesc(k,l+1):'已满级'}</p></div>`}).join('')}<div class="buttons">${secondary('castle','领主堡')}${btn('close','完成')}</div>`)
 }else if(id==='castle'){
  panel('晨曦谷 · 领主堡',`<div class="block"><h3>第 ${s.week} 周　｜　成功守城 ${s.wins} 次</h3><p>城防 ${castleHP()}　人口 ${s.people}/${cap()}<br>建筑 ${s.placed.length} 座　英雄 ${s.heroes.length} 人　永久设施 ${s.sites.filter(Boolean).length}/8</p></div>
  <p>拖动地图平移，双指缩放。点击建筑可以升级或搬迁。兽群沿东侧道路攻入，栅墙能挡住它们。</p><div class="buttons">${secondary('inspectcastle','升级领主堡')}${btn('sites:'+s.weather,'永久设施')}</div>`)
 }else if(id==='start'){
  panel('守卫晨曦谷',`<p>共三波兽群，首领为<strong>${d.boss}</strong>。两座箭塔只掩护城门，出战英雄将主动迎敌。</p>
  <div class="block"><h3>出战阵容　${s.team.length} / 3</h3>${s.team.map(i=>`<div class="row review"><div class="stack">${portrait(i)}${roster[i].name}</div>${s.equipment[i].map((n,j)=>n<0?`<small>${slots[j]}</small>`:img('gear'+n,'mini')).join('')}</div>`).join('')||'<p>还没有英雄上阵，城堡很容易失守。</p>'}</div>
  <p>按住英雄拖出直线，松手让他边走边打。点下方头像释放技能。伤员在下一波恢复一半生命。</p>
  <div class="buttons">${secondary('heroes','调整阵容')}${btn('fight',s.team.length?'开始迎战':'仅靠箭塔迎战')}</div>`)
 }else if(id==='options'){
  panel('玩法与设置',`<p>在「招募英雄」中抽取守卫，点「英雄」上阵换装。「工坊」可以锻造装备。点英雄可换装，按住拖出直线，松手后英雄会边走边攻击。战斗中点下方头像施放技能。</p><div class="block"><h3>经营领地</h3><p>建民居、招农民、分配生产、征税。点建筑升级。每 30 秒为一天，第 7 天结束自动迎战。战后可在领主堡查看永久设施。</p></div>
  <p>拖动空地平移，双指或滚轮缩放。${storeOK?'进度自动保存在本机，战斗中退出会回到开战前。':'浏览器未允许保存，进度仅在本页保留。'}</p><div class="buttons">${secondary('confirm','重新开局')}${btn('close','继续游戏')}</div>`)
 }else if(id==='confirm'){
  panel('重新开局？',`<p>这将清空此试玩版在本机的城镇进度。</p><div class="buttons">${secondary('close','取消')}${btn('reset','确认重新开局')}</div>`)
 }else if(id==='demolish'){
  panel('拆除'+buildings[find(inspecting).key][0]+'？',`<p>拆除后返还一半初始建造费用。已升级的等级将丢失。只想换位置可以免费搬迁。</p><div class="buttons">${secondary('move','免费搬迁')}${btn('remove','确认拆除')}</div>`)
 }
}


function results(){
 let r=state.report,d=disaster[state.weather]
 const desc=r.options.map(i=>`<button class="block ${r.choice===i?'selected':''}" style="text-align:left;width:100%" data-act="take:${i}"><h3>${r.choice===i?'✓ ':''}${d.sites[i]}</h3><p>${siteDesc(state.weather*2+i,1)}</p></button>`).join('')
 const total=(r.damage||[]).reduce((n,d)=>n+d,0)
 openPanel('report',r.win?'守住了晨曦谷':'城门失守',`<p>第 ${state.week} 周 · ${d.name}　击退 ${r.kills} 只怪兽<br>${r.win?'获得 80 金和 40 石料。':'城镇、英雄和装备全部保留。'}下周城防与英雄生命恢复。</p>
 ${total?`<div class="block"><h3>守城伤害</h3>${[...state.team,4].map(i=>`<div class="damage"><span>${roster[i]?.name||'双塔'}</span><div class="meter"><i style="background:${roster[i]?.tint||'#e8bd66'};width:${100*r.damage[i]/total}%"></i></div>${r.damage[i]}</div>`).join('')}</div>`:''}
 ${r.ore?`<p class="gold">${d.ore} × ${r.ore}　可在领主堡升级永久设施</p>`:''}
 ${desc?'<h3 style="margin-top:14px">选择一项永久设施</h3>'+desc:''}
 <div class="buttons">${btn('next','进入第 '+(state.week+1)+' 周')}</div>`,false,true)
}
function newWeek(){
 const s=state,r=s.report
 if(!r)return
 if(r.win){s.wins++;s.res[0]+=80;s.res[3]+=40}
 const added=r.choice===null?null:s.weather*2+r.choice
 if(added!==null)s.sites[added]=1
 s.stock[s.weather]+=r.ore
 s.week++;s.time=0;s.report=null;s.taxes=Math.max(1,s.taxes);s.people=Math.min(cap(),s.people+siteValue(0,s.sites[0]))
 if(s.used.length===4)s.used=[]
 const choices=[0,1,2,3].filter(i=>!s.used.includes(i)&&i!==s.weather)
 s.weather=choices[Math.floor(Math.random()*choices.length)]
 s.used.push(s.weather);speed=1;paused=false;closePanel()
 for(const a of leaders){a.tag.remove();scene.remove(a.obj,a.pin,a.ring)}
 leaders.length=0
 sync();resetView();if(added!==null)focusSite(added)
 toast('第 '+s.week+' 周 · '+disaster[s.weather].name+'，城防已修满')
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
  dispatch(objectives[s.step]?.[1]||'start');return
 }
 if(selected)cancelBuild()
 toggleBuild(false)
 if(id==='towers'){inspecting=state.placed.find(t=>t.key==='tower').id;openPanel('inspect');return}
 if(id==='inspectcastle'){inspecting=0;openPanel('inspect');return}
 if(id==='locate'){closePanel();focusSite(i);return}
 if(id==='sites')siteId=i
 if(id==='outfit'&&!s.heroes.includes(focusId))focusId=s.team[0]??s.heroes[0]??0
 if(id==='guide'){guideHero();return}
 if(['tavern','heroes','forge','outfit','start','recruit','economy','taxes','forecast','castle','sites','demolish'].includes(id)){openPanel(id);return}
 if(id==='collect'&&s.taxes){
  let tax=taxValue();s.res[0]+=tax;s.collected=true;s.taxes--;closePanel();pop('+'+tax+' 金',0,5,0);toast('已征收 '+tax+' 金币')
 }else if(id==='hire'){
  if(cap()-s.people<4||!pay([0,30,0,0]))return
  s.people+=4;sync();openPanel('recruit')
 }else if(id==='less'||id==='more'){
  if(id==='more'&&free()&&seats()[i]>s.jobs[i])s.jobs[i]++
  if(id==='less'&&s.jobs[i]>0)s.jobs[i]--
  openPanel('recruit')
 }else if(handleHeroAction(id,i)){
  checkQuests();hud();persist();return
 }else if(id==='improve'){
  const l=s.sites[i]
  if(l&&l<5&&s.stock[siteId]>=l){s.stock[siteId]-=l;s.sites[i]++;syncSites();openPanel('sites');toast('升级成功 · '+siteDesc(i,l+1))}
 }else if(id==='move'&&b&&b.key!=='tower'&&b.key!=='castle'){closePanel();buildMode(b.key,b.id);return}
 else if(id==='upgrade'){
  if(!active(b)||!pay(cost(b.key,b.lv)))return
  b.lv++;b.wait=3;sync();paused=false;closePanel();toast('正在升级 · 3 秒后完工')
 }else if(id==='remove'&&b&&!b.fixed){
  if(b.key==='home'&&s.people>cap()-4*b.lv){toast('现有住房不足以拆除民居');return}
  s.placed=s.placed.filter(t=>t!==b)
  buildings[b.key][1].forEach((v,i)=>s.res[i]+=Math.floor(v/2))
  seats().forEach((v,i)=>s.jobs[i]=Math.min(v,s.jobs[i]));sync();closePanel()
 }else if(id==='fight'){launch();return}
 else if(id==='take'){s.report.choice=i;results()}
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
 if(battle)return
 closePanel();cancelAim();paused=false;cancelBuild();toggleBuild(false);speed=1
 for(const b of state.placed)b.wait=0
 checkQuests();persist();sync()
 const hp=castleHP()
 battle={hp,max:hp,kills:0,mobs:[],wave:1,index:0,spawn:1.5,elapsed:0,orders:0,damage:[0,0,0,0,0],turrets:[],walls:[]}
 for(const b of state.placed){
  if(b.key==='tower'&&battle.turrets.length<2)battle.turrets.push({x:b.i*S,z:b.j*S,cd:0,dmg:3+b.lv})
  if(b.key==='wall'&&b.j===0)battle.walls.push({x:b.i*S,z:0,hp:b.lv*110,id:b.id})
 }
 battle.walls.sort((a,b)=>b.x-a.x)
 for(const a of leaders){
  if(a.x<2.83||Math.abs(a.z)>5.1){a.x=4.1;a.z=0}
  a.route=[];a.face=1.57
 }
 contacts(leaders,rocks,true,0)
 for(const u of units)u.obj.visible=false
 $('#battle').innerHTML=`<div class="skills">${leaders.map(a=>btn('skill:'+a.id,`${portrait(a.id)}<span><b>${a.skill}</b><small></small></span>`,false,'cast')).join('')||'<span>本场没有英雄上阵</span>'}</div><small>按住英雄拖动走位　·　点头像释放技能</small>`
 document.body.classList.add('fighting')
 resetView();hud();battleHud();toast('第 1 波 · 狼群来袭')
}
const transient=[]
function shot(a,b,tint,size=.092,life=.215){
 let ob=template('missile'+tint,()=>new T.Mesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:tint})))
 ob.scale.set(size,size,size*2.65);ob.lookAt(b.clone().sub(a));ob.position.copy(a);scene.add(ob)
 transient.push({ob,a,b,t:0,life})
}
function spawn(){
 const f=battle,boss=f.wave===3&&f.index===5
 const obj=template('wolf'+boss,()=>wolf(boss))
 const max=Math.round((boss?390:42+f.wave*18)*(1+.084*Math.min(10,state.week-1)))
 const k=f.wave===1?1:f.wave===2?3:boss?7:-1
 const m={...body(14.2,-1.45+[-.63,.65,.04][f.index%3],boss?.89:.51,boss?3.14:1.14),
  max,hp:Math.max(1,max-(k<0?0:siteValue(k,state.sites[k]))),speed:boss?1.06:1.32+rnd()*.39,
  atk:boss?40:10+f.wave*3,boss,obj,tag:marker('hp','<i></i>'),age:0}
 if(boss){m.tag.classList.add('boss');toast(disaster[state.weather].boss+'来袭！')}
 obj.scale.setScalar(boss?1.53:.85);obj.rotation.y=-1.57
 f.mobs.push(m);scene.add(obj);f.index++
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
 if(hit>=18&&id!==4)pop(hit,m.x,1.56,m.z)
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
 let victim=closest(m,leaders,3.28)
 const wall=f.walls.find(t=>t.hp>0&&t.x<m.x+.3)
 if(victim&&wall&&victim.x<wall.x&&wall.x<m.x)victim=null
 const dest=victim||wall||{x:2.83,z:0}
 const reach=victim?m.r+victim.r+.24:wall?m.r+.93:m.r+.53
 const d=gap(m,dest)
 m.face=Math.atan2(dest.x-m.x,dest.z-m.z)
 if(victim&&d<=reach){
  // Monsters keep pressing against the front line while attacking.
  approach(m,dest,m.speed*(m.boss?.94:.66),dt)
 }else if(d>reach){
  if(!m.track||m.track.target!==dest.id||m.track.next<=m.age){
   const end=wall&&!victim?{x:wall.x+m.r+.68,z:0}:dest
   const to=ground({x:end.x,z:end.z,r:m.r},rocks,true)
   m.track={target:dest.id,next:m.age+.65,steps:route(m,to,rocks,true)}
  }
  const via=m.track.steps
  if(via.length>1&&gap(m,via[0])<.18)via.shift()
  approach(m,via.length>1?via[0]:dest,m.speed,dt)
 }
 if(d<=reach&&m.cd<=0){
  m.cd=m.boss?1.37:1.14
  if(victim){
   const n=Math.max(1,Math.round(m.atk*(1-victim.guard)))
   victim.hp=Math.max(0,victim.hp-n)
   if(victim.reflect)damage(m,n*victim.reflect,victim.id)
   knock(m,victim,m.boss?10.6:3.7)
   victim.flinch=.3
   if(victim.hp)pop('−'+n,victim.x,2.43,victim.z)
   if(!victim.hp){pop(victim.name+'负伤',victim.x,2.21,victim.z);if(aim?.a===victim)cancelAim()}
  }else if(wall){
   wall.hp-=m.atk
   if(wall.hp<=0){
    models.get(wall.id).visible=false
    rocks=rocks.filter(r=>r.id!==wall.id);toast('栅墙被突破！')
   }
  }else{
   f.hp=Math.max(0,f.hp-m.atk);pop('−'+m.atk,2.41,2.1,0)
  }
 }
}
function combat(dt){
 const f=battle
 f.spawn-=dt;f.elapsed+=dt
 const count=[4,5,6][f.wave-1]
 if(f.spawn<=0&&f.index<count){spawn();f.spawn=f.wave===3&&f.index===5?1.57:f.wave===1?.88:.71}
 directLeaders(dt)
 for(const a of leaders){
  if(a.hp<=0)continue
  const t=closest(a,f.mobs)
  if(!t)continue
  const d=gap(a,t)
  if(!a.route.length&&aim?.a!==a&&!a.hold&&a.x<10.2&&d>a.range&&d<Math.max(3.55,a.range+.61))approach(a,t,a.speed*.89,dt,a.range*.93)
  if(d<=a.range&&a.cd<=0){blow(a,t,a.atk);a.cd=a.interval}
 }
 for(const t of f.turrets){
  t.cd-=dt
  if(t.cd>0)continue
  const m=closest(t,f.mobs,3.9)
  if(!m)continue
  damage(m,t.dmg,4);t.cd=1.65
  shot(new T.Vector3(t.x,2.58,t.z),new T.Vector3(m.x,.58,m.z),0xfed384,.064)
 }
 for(const m of f.mobs)if(m.hp>0)advanceEnemy(m,dt)
 contacts([...leaders,...f.mobs],rocks,true,dt)
 for(let j=f.mobs.length-1;j>=0;j--){
  const m=f.mobs[j]
  if(m.hp<=0){scene.remove(m.obj);m.tag.remove();f.mobs.splice(j,1);f.kills++;continue}
  m.obj.position.set(m.x,.1+Math.abs(Math.sin(m.walk*4))*.098,m.z)
  m.obj.rotation.y=m.face;m.obj.rotation.z=m.flinch*1.9+Math.sin(m.walk*4)*.094
  project(m.tag,m.x,m.boss?2.48:1.39,m.z);m.tag.firstChild.style.width=100*m.hp/m.max+'%'
 }
 if(!f.hp){finish(false);return}
 if(!f.mobs.length&&f.index===count){
  if(f.wave===3){finish(true);return}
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
 for(const wall of f.walls)models.get(wall.id).visible=true
 const built=[0,1].filter(j=>s.sites[s.weather*2+j]>0)
 const options=win?[0,1].filter(j=>!built.includes(j)):[]
 s.report={win,options,choice:options[0]??null,ore:built.length,kills:f.kills,damage:f.damage,orders:f.orders}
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
 directLeaders(dt)
 const s=state
 const last=s.time
 s.time+=dt;s.tick+=dt
 if(last<60&&s.time>=60)toast(disaster[s.weather].name+'来临 · '+disaster[s.weather].effect)
 if(s.taxes<2){s.taxClock+=dt;if(s.taxClock>=45){s.taxes++;s.taxClock-=45}}
 for(let b of s.placed)if(b.wait>0){
  b.wait=Math.max(0,b.wait-dt)
  if(!b.wait){pop(buildings[b.key][0]+'竣工',b.i*S,2.75,b.j*S);checkQuests();hud();persist()}
 }
 if(s.tick>=5){
  s.tick-=5;production().forEach((n,i)=>s.res[i]+=n)
  checkQuests();persist();hud()
 }
 if(Math.floor(last)!==Math.floor(s.time))hud()
 if(s.time>=210)launch()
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
 const pick=`<div class="row rosterPick"><div class="stack">${s.heroes.map(k=>btn((id==='outfit'?'detail:':'smithFor:')+k,portrait(k),false,'pick '+(k===i?'on':''))).join('')||'<small>尚未招募英雄</small>'}</div>${secondary('heroes','我的英雄')}</div>`
 if(id==='outfit'){
  const tiles=s.equipment[i].map((n,j)=>btn('slot:'+j,`<small>${slots[j]}</small>${n<0?icon('plus'):img('gear'+n)}<b>${gear[n]?.name||'去锻造'}</b>`,false,'kit '+(n>=0?'filled':''))).join('')
  const effects=s.equipment[i].map(k=>gear[k]?.desc).filter(Boolean)
  panel(a.name+' · '+a.role+'　'+s.stars[i]+'★',pick+statLine(a)+`<div class="gearSlots">${tiles}</div>
  <p>${effects.length?effects.join('　/　'):'点装备栏进入工坊，锻造后即可穿戴。'}</p>
  <div class="block"><h3>${a.skill}　<small>冷却 ${Number(a.cool.toFixed(1))} 秒</small></h3><p>${a.desc}。${a.gift}。</p></div>
  <div class="buttons">${secondary('deploy:'+i,on?'撤下':s.team.length===3?'出战已满':'上阵',!on&&s.team.length===3)}${btn('forge','装备工坊')}${on?btn('guide','指挥英雄'):''}</div>`)
  return
 }
 const n=chosenGear,g=gear[n],count=available(s,n),cost=forgeCost(n)
 const wearing=own&&s.equipment[i][tabSlot]===n
 const tabs=slots.map((v,j)=>btn('slot:'+j,v,false,tabSlot===j?'on':'')).join('')
 const tiles=gear.map((v,j)=>v.slot===tabSlot?btn('gear:'+j,`${img('gear'+j)}<b>${v.name}</b><small>${s.equipment[i].includes(j)?'已穿戴':available(s,j)?'库存 '+available(s,j):s.bag[j]?'已分配':'可锻造'}</small>`,false,'kit '+(j===n?'chosen':'')):'').join('')
 panel('装备工坊',pick+`<div class="row purse"><strong>${own?a.name+' · 换装':'锻造入库'}</strong>${price([s.res[0],0,s.res[2],s.res[3]])}</div>
  <div class="tabs">${tabs}</div><div class="gearSlots forgeGrid">${tiles}</div>
  <div class="block"><div class="stack spec">${img('gear'+n)}<div><h3>${g.name}</h3><p>${g.desc}</p><small>库存 ${count}　已分配 ${s.bag[n]-count}</small></div></div>
  <div class="row make">${price(cost)}${btn('make:'+n,s.bag[n]?'再锻造一件':'锻造',!enough(cost))}</div></div>
  <p>${own?'当前'+slots[tabSlot]+' · '+(gear[s.equipment[i][tabSlot]]?.name||'未穿戴')+'　替换的装备自动入库。':'装备永久保留，招募英雄后可穿戴。'}</p>
  <div class="buttons">${secondary(own?'outfit':'close',own?'查看英雄':'返回城镇')}${own?(wearing?secondary('strip:'+tabSlot,'卸下'):btn('wear:'+n,'给'+a.name+'穿戴',!count)):btn('tavern','招募英雄')}</div>`)
}
function handleHeroAction(id,i){
 const s=state
 if(id==='draw'){
  const result=draw(s)
  if(result===null)return true
  focusId=result
  syncLeaders();resetView();openPanel('reveal')
 }else if(id==='deploy'&&s.heroes.includes(i)){
  if(s.team.includes(i))s.team=s.team.filter(n=>n!==i)
  else if(s.team.length<3)s.team.push(i)
  syncLeaders();openPanel('outfit')
 }else if((id==='detail'||id==='smithFor')&&s.heroes.includes(i)){
  focusId=i;openPanel(id==='detail'?'outfit':'forge')
 }else if(id==='slot'){
  tabSlot=i
  const worn=s.equipment[focusId][i]
  chosenGear=worn>=0?worn:(gear.findIndex((g,k)=>g.slot===i&&available(s,k)>0))
  if(chosenGear<0)chosenGear=i*4
  openPanel('forge')
 }else if(id==='gear'){
  chosenGear=i;tabSlot=gear[i].slot;openPanel('forge')
 }else if(id==='make'&&gear[i]){
  if(!pay(forgeCost(i)))return true
  s.bag[i]++;openPanel('forge');toast(gear[i].name+'已入库')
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
  const pt=prev||saved||[{x:6.84,z:.05},{x:4.01,z:-.61},{x:7.44,z:2.62}][index]
  const a={...body(pt.x,pt.z,.53,config.mass),...config,id,max:config.hp,cooldown:0,route:prev?.route||[],age:0}
  if(prev){a.face=prev.face;a.age=prev.age||0}
  const key='champion-'+id+'-'+state.equipment[id].join('-')
  a.obj=template(key,()=>commander(id,state.equipment[id]))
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
 aim.tx=point.x;aim.tz=point.z;drawAim()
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
 angle=.56;pitch=.81;target.set(a.x,.76,a.z);zoom=mobile()?1.72:1.43;view();hud()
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
  a.tag.querySelector('i').style.width=Math.max(0,a.hp/a.max*100)+'%'
  project(a.tag,a.x,2.04,a.z)
 }
 if(aim)drawAim()
}


function drawPanel(id,panel){
 const s=state,ids=pool(s),chance=ids.length?Number((100/ids.length).toFixed(2)):0
 const coins=`<span class="wallet">${img('gold')}${s.res[0]}</span>`
 const rule=!ids.length?'所有英雄均已达到五星。':s.heroes.length<roster.length?'优先抽取未拥有的英雄，本轮不会重复。':'重复抽取自动升星，每星提升 12% 基础攻击和生命。满星英雄退出抽取。'
 const pullButton=btn('draw',ids.length?`${id==='reveal'?'再抽一次':'抽取一次'}　${img('gold')} ${drawCost}`:'已全部满星',s.res[0]<drawCost||!ids.length,'primary pull')
 const help=s.res[0]<drawCost&&ids.length?`<p class="need">还差 ${drawCost-s.res[0]} 金${s.taxes?secondary('taxes','去征税'):'，城镇每 5 秒产出金币。'}</p>`:''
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
if(legacy){checkQuests();toast('已保留城镇与英雄，多余箭塔已折回资源')}
sync();hud();resetView()
animateTown(.01);drawLeaders()
renderer.render(scene,camera)
if(state.report)results()
persist()
requestAnimationFrame(render)

