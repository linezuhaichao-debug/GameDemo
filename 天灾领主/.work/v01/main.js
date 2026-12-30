
import * as T from 'three'
import {S,rnd,building,landmark,rotor,person,wolf,sheep,tile,landscape,lane,Batch,kinds} from './art.js'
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
window.addEventListener('resize',()=>{view();hud()})
landscape(scene)
const initial=[['castle',0,0],['home',-2,1],['home',-3,1],['mill',-2,2],['farm',-3,2],['farm',-3,3],['wood',-2,-2],['mine',1,-3],['tower',2,1],['home',2,-2],['smith',2,-1]]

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
 smith:['工坊',[45,0,40,26],'制造抗灾道具。每增加 1 级总工坊等级，锻造少花 5 金，最多减 30 金。'],
 wall:['栅墙',[5,0,15,6],'每级提供 120 耐久。建在东侧道路上拦住狼群，战后自动修复。'],
 tower:['箭塔',[45,0,40,25],'自动射击周围的兽群，升级增加射程和伤害。建造时显示射程。'],
 mill:['风车',[],'相邻农田每轮额外生产 3 粮食。可免费搬迁。'],
 castle:['领主堡',[60,40,65,45],'每级提升城防、守卫伤害与征税收入，解锁更高级建筑。']
}
const disaster=[
 ['永冬寒潮','粮食产量减半','恒温炉芯','熔火箭簇','寒霜晶','地热温室','霜冻壕沟','霜牙狼王'],
 ['陨星火雨','木材产量减半','耐火覆瓦','折光穹顶','陨火岩','陨铁窑','赤焰箭塔','熔岩狼王'],
 ['怒海洪潮','石料产量减半','浮木栈桥','分洪闸门','潮汐珠','水运商港','环城水道','深渊狼王'],
 ['苍穹雷暴','征税收入减半','引雷铜塔','绝缘护阵','雷鸣石','雷晶锯场','驭雷高塔','风暴狼王']
]
const heroList=[['雷蒙','铁壁骑士','增加 100 城防',10],['希雅','森林游侠','远射，射程 11 米',13],['薇拉','赤焰法师','命中造成范围伤害',11],['布鲁诺','符文工匠','箭塔伤害提高 40%',9]]
const siteValue=(n,l)=>l?[3+l,15+5*l,5*l,15+5*l,10+5*l,30+5*l,1+l,20+5*l][n]:0
const siteDesc=(n,l)=>['每周补充 '+siteValue(n,l)+' 名农民','首波每只怪受伤 '+siteValue(n,l),'建造与升级减免 '+siteValue(n,l)+' 金','第二波每只怪受伤 '+siteValue(n,l),'征税额外获得 '+siteValue(n,l)+' 金','增加 '+siteValue(n,l)+' 城防','每轮额外采集 '+siteValue(n,l)+' 木材','首领额外受到 '+siteValue(n,l)+' 伤害'][n]
const fresh=()=>({res:[260,175,160,100],people:12,jobs:[5,4,3],taxes:1,taxClock:0,week:1,weather:0,used:[0],tools:[false,false],heroes:[],team:[],sites:Array(8).fill(0),stock:[0,0,0,0],time:0,tick:0,wins:0,step:0,score:0,report:null,placed:initial.map(([key,i,j],id)=>({id,key,i,j,lv:1,wait:0,fixed:true})),next:initial.length,updated:0})
const keySave='scourge.lords.three.demo.v1'
let state=fresh(),storeOK=true
try{let st=JSON.parse(localStorage.getItem(keySave));if(st&&st.placed?.length>=initial.length)state=st}catch{storeOK=false}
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
const castleHP=()=>320+100*(sum('castle')-1)+100*Number(state.team.includes(0))+siteValue(5,state.sites[5])
const danger=()=>state.time>=60&&!state.tools[0]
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
const forgeCost=i=>[Math.max(5,(i?65:40)-Math.min(30,(sum('smith')-1)*5)),0,i?10:25,i?24:10]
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
 pop(disaster[k>>1][5+k%2]+' Lv.'+state.sites[k],x,3.38,z)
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
 for(let i of state.team){
  const obj=template('hero',()=>person('hero'));obj.scale.setScalar(1.47);obj.position.set(3.28,.09,state.team.indexOf(i)===0?.82:-.82);obj.rotation.y=1.36;scene.add(obj);units.push({obj,hero:i})
 }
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
const objectives=[['建造 1 座新民居','place:home'],['招募 4 名农民','recruit'],['向城民征税一次','taxes'],['制造民用抗灾道具','forge'],['召唤一名英雄','heroes'],['增建一座箭塔','place:tower'],['抵御第一场兽潮','start']]
function advanceQuest(n){
 if(state.step!==n)return
 state.step++
 state.res[0]+=25
 toast('手令完成 · 获得 25 金币')
}
function checkQuests(){
 const st=state.step
 if(st===0&&sum('home')>=4||st===1&&state.people>=16||st===2&&state.collected||st===3&&state.tools[0]||st===4&&state.heroes.length||st===5&&sum('tower')>=2||st===6&&state.wins){advanceQuest(st);checkQuests()}
}
function layout(){
 $('#stock').innerHTML=resourceIds.map((k,i)=>`<button data-act="${i===4?'recruit':'economy'}" class="resource">${img(k)}<div><b id="res${i}"></b><small>${resNames[i]}</small></div></button>`).join('')
 $('#build').innerHTML=kinds.map((k,i)=>`<button class="slot" data-act="place:${k}" id="s-${k}"><small>${i+1}</small>${img(k)}<span>${buildings[k][0]}</span></button>`).join('')
 for(let [id,label,k,target] of [['taxes','征税','tax','social'],['recruit','领民','population','social'],['heroes','英雄','','military'],['forge','工坊','smith','military']]){
  $('#'+target).insertAdjacentHTML('beforeend',`<button class="orb" data-act="${id}"><span class="medal ${id}">${k?img(k):''}<b id="badge-${id}" hidden>!</b></span>${label}</button>`)
 }
 all('.slot').forEach((b,i)=>{
  b.onpointerenter=e=>{if(e.pointerType!=='touch'&&!selected){$('#tip').hidden=false;$('#tip').innerHTML=`<strong>${buildings[kinds[i]][0]}</strong>${price(cost(kinds[i]))}<p>${buildings[kinds[i]][2]}</p>`}}
  b.onpointerleave=()=>$('#tip').hidden=true
 })
 $('#build').insertAdjacentHTML('beforeend',btn('builder',icon('cross')+'收起',false,'drawer-end'))
}
function timer(n){const s=Math.max(0,Math.ceil(n));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function hud(){
 const d=disaster[state.weather]
 resourceIds.forEach((k,i)=>$('#res'+i).textContent=i===4?state.people+'/'+cap():state.res[i]>=10000&&innerWidth<=700?(state.res[i]/10000).toFixed(1)+'万':Math.floor(state.res[i]).toLocaleString())
 $('#level').textContent='Lv.'+sum('castle')
 $('#week').textContent='第 '+state.week+' 周　·　第 '+days()+' 天'
 $('#storm').innerHTML=(state.weather===0?icon('snow'):'')+d[0]
 $('#weather').style.setProperty('--pos',state.weather*100/3+'%')
 $('#timer').innerHTML=icon('clock')+(battle?'怪物来袭<b>战斗中</b>':'兽潮倒计时<b>'+timer(210-state.time)+'</b>')
 $('#start').innerHTML=icon('swords')+(battle?'正在守城':'提前迎战')
 $('#start').disabled=!!battle
 $('#step').textContent=state.step>=7?'周常':(state.step+1)+' / 7'
 $('#objective').textContent=battle?'击退三波兽群':objectives[state.step]?.[0]||(state.tools.every(Boolean)?'守住晨曦谷':'制造抗灾道具')
 $('#progress i').style.width=(battle?battle.wave/3:state.step/7)*100+'%'
 $('[data-act="pause"]').innerHTML=icon(paused?'play':'pause')
 $('[data-act="speed"]').textContent=speed+'×'
 $('#badge-taxes').hidden=!state.taxes;$('#badge-taxes').textContent=state.taxes
 $('#badge-recruit').hidden=!free();$('#badge-recruit').textContent=free()
 $('#badge-forge').hidden=state.tools.every(Boolean)
 $('#badge-heroes').hidden=state.team.length>=1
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
layout();sync();hud()

let controlDrag=false
animateTown(.01)
renderer.render(scene,camera)

const mobile=()=>innerWidth<=700||innerHeight>innerWidth
const canvas=$('#world'),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.08),ndc=new T.Vector2()
let grid=new T.Group(),ghost=null,range=null,choice=null,slotOpen=false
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
 if(battle){target.set(mobile()?5.53:1,1,0);zoom=mobile()?1.14:1;view();return}
 target.set(mobile()?-.62:0,mobile()?1.12:.52,0);zoom=1;view()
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
function radius(x,z,r){
 if(range){scene.remove(range);range.geometry.dispose();range.material.dispose();range=null}
 if(!r)return
 range=new T.Mesh(new T.RingGeometry(r-.065,r,80),new T.MeshBasicMaterial({color:0xfff598,transparent:true,opacity:.95,side:T.DoubleSide}))
 range.rotation.x=-Math.PI/2;range.position.set(x,.149,z);scene.add(range)
}
function cancelBuild(){
 if(moving!==null&&models.has(moving))models.get(moving).visible=true
 moving=null;selected=null;choice=null;chosen.visible=false;grid.clear();radius()
 if(ghost){scene.remove(ghost);ghost.material.dispose();ghost=null}
 canvas.classList.remove('construct');$('#tip').hidden=true;document.body.classList.remove('placing')
}
function buildMode(type,id=null){
 if(battle)return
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
  const ideal=type==='wall'?[3,0]:type==='tower'?[3,-1]:[-1,2]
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
 radius(i*S,j*S,selected==='tower'?5.9:0)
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
 if(battle){const foe=battle.mobs.find(m=>dist(world.x,world.z,m.obj.position.x,m.obj.position.z)<(m.isBoss?2.4:1.78));if(foe&&battle.tap<=0){foe.hp-=16;battle.tap=.5;pop('-16',foe.x,1.35,foe.obj.position.z)}return}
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
  const pt=groundAt(e.clientX,e.clientY)
  controlDrag=!!(selected&&choice&&dist(pt.x,pt.z,choice.i*S,choice.j*S)<2)
 }else{pinch=span();dragged=true;controlDrag=false}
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
 const nextPt=groundAt(e.clientX,e.clientY)
 if(controlDrag&&selected){
  let i=Math.round(nextPt.x/S),j=Math.round(nextPt.z/S)
  if(choice?.i!==i||choice?.j!==j){previewCell(i,j);hud()}
 }else{let before=groundAt(prev.x,prev.y);pan(before.x-nextPt.x,before.z-nextPt.z)}
})
function release(e){
 if(!touches.has(e.pointerId))return
 touches.delete(e.pointerId)
 if(!touches.size){if(!dragged&&e.type==='pointerup')tap(e.clientX,e.clientY);controlDrag=false}
}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release)
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(zoom*Math.exp(-e.deltaY*.0013),e.clientX,e.clientY)},{passive:false})
canvas.oncontextmenu=e=>{e.preventDefault();cancelBuild();hud()}
function closePanel(){
 mode='';document.body.classList.remove('in-panel');$('#veil').hidden=true;$('#card').innerHTML='';if(panelTrigger?.isConnected)panelTrigger.focus({preventScroll:true})
}
function openPanel(id,bodyTitle,body,wide=false,noClose=false){
 if(!mode)panelTrigger=document.activeElement
 if(!mode||id==='report')$('#toast').classList.remove('on')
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
  const detail=k==='tower'?`射程 ${(5.9+(b.lv-1)*.9).toFixed(1)} 米，每箭 ${11*b.lv} 伤害。`:k==='wall'?(b.j===0?'已封锁东侧道路。':'当前在路旁。搬到东侧道路上才能拦截进攻。'):def[2]
  panel(def[0]+' · Lv.'+b.lv,`<div class="stack"><div>${img(k==='mill'?'farm':k,'item')}</div><p>${detail}</p></div>${!active(b)?'<p>正在施工，关闭面板后继续。</p>':`${k==='mill'?'':`<div class="block"><h3>${deny?b.lv===3?'建筑已满级':'先升级领主堡':'升至 Lv.'+(b.lv+1)}</h3>${deny?'':`<div class="row">${price(upgrade)}${btn('upgrade','升级',!enough(upgrade))}</div>`}</div>`}<div class="buttons">${action?btn(action,{forge:'制造道具',castle:'城池详情',recruit:'分配农民'}[action]):''}${k!=='castle'?secondary('move','搬迁'):''}${b.fixed?'':secondary('demolish','拆除')}</div>`}`)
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
 }else if(id==='heroes'){
  panel('英雄召唤',`<p>每名英雄只需召唤一次，同时最多驻守 2 人。再次点选可换防。</p>
  <div class="party">${heroList.map(([name,role,skill,power],i)=>{
    let active=s.team.includes(i),have=s.heroes.includes(i),full=s.team.length>=2
    return `<div class="block ${active?'selected':''}"><div class="portrait" style="--x:${i%2*100}%;--y:${i>1?100:0}%"></div><h3>${name}</h3><small>${role} · 攻击 ${power}</small><p>${skill}</p>${btn('hero:'+i,active?'撤下':full?'已满员':have?'上阵':'召唤 80 金',!active&&(full||(!have&&s.res[0]<80)),active?'secondary':'primary')}</div>`
  }).join('')}</div><div class="buttons">${secondary('close','返回城镇')}</div>`,true)
 }else if(id==='forge'||id==='forecast'){
  panel(d[0]+' · 抗灾工坊',`<p>第 3 天起，${d[1]}。兽群获得额外 45% 生命。道具本周生效，战后能改建为永久设施。</p>
  <div class="pair">${s.tools.map((yes,i)=>`<div class="block"><small>${i?'军备':'民用'}</small><h3>${d[2+i]}</h3><p>${i?'驱散怪物生命加成。':'防止灾害造成的减产。'}<br>${s.sites[2*s.weather+i]?'战后获得 '+d[4]+' × 1':'可改建为'+d[5+i]}</p>${price(forgeCost(i))}${btn('craft:'+i,yes?'已生效':'制造',yes||!enough(forgeCost(i)))}</div>`).join('')}</div>
  <p>提升工坊等级能减少制造费用。守城失败也能保留改建和材料。</p>
  <div class="buttons">${secondary('sites:'+s.weather,'永久设施')}${btn('close','返回城镇')}</div>`)
 }else if(id==='sites'){
  const t=disaster[siteId]
  panel('永久设施',`<div class="buttons">${disaster.map((a,i)=>btn('sites:'+i,a[4]+' '+s.stock[i],false,i===siteId?'primary':'secondary')).join('')}</div>
  <p>再次遇到${t[0]}，每制作一件对应已建设施的道具，战后获得 1 枚${t[4]}。</p>
  ${[0,1].map(m=>{let k=siteId*2+m,l=s.sites[k];return `<div class="block"><div class="row"><h3>${t[5+m]} · ${l?'Lv.'+l:'未建造'}</h3>${l&&l<5?btn('improve:'+k,'升级 · '+l+' 枚',s.stock[siteId]<l):''}</div><p>${l?btn('locate:'+k,'定位',false,'locate')+siteDesc(k,l):'制造'+t[2+m]+'，战后改建。'}<br>${l<5?'下一级 · '+siteDesc(k,l+1):'已满级'}</p></div>`}).join('')}<div class="buttons">${secondary('forge','返回工坊')}${btn('close','完成')}</div>`)
 }else if(id==='castle'){
  panel('晨曦谷 · 领主堡',`<div class="block"><h3>第 ${s.week} 周　｜　成功守城 ${s.wins} 次</h3><p>城防 ${castleHP()}　人口 ${s.people}/${cap()}<br>建筑 ${s.placed.length} 座　英雄 ${s.heroes.length} 人　永久设施 ${s.sites.filter(Boolean).length}/8</p></div>
  <p>拖动地图平移，双指缩放。点击建筑可以升级或搬迁。兽群沿东侧道路攻入，栅墙能挡住它们。</p><div class="buttons">${secondary('inspectcastle','升级领主堡')}${btn('sites:'+s.weather,'永久设施')}</div>`)
 }else if(id==='start'){
  panel('兽潮将至',`<p>三波狼群将从东侧冰晶关口出发。最后一波由<strong>${d[7]}</strong>率领。击败野兽，保护领主堡。</p>
  <div class="block"><h3>战前准备</h3><p>城防 ${castleHP()}　箭塔 ${s.placed.filter(b=>b.key==='tower').length} 座　上阵英雄 ${s.team.length}/2<br>${s.tools[1]?'军用道具已启用。':'军用道具未制造，怪物生命 +45%。'}</p></div><p>战斗中点按狼群协助攻击，释放「箭雨」打击所有敌人。战败也不会损毁建筑。</p>
  <div class="buttons">${secondary('close','继续准备')}${btn('fight','开始迎战')}</div>`)
 }else if(id==='options'){
  panel('玩法与设置',`<p>建造民居 → 招募农民 → 征税 → 制造抗灾道具 → 召唤英雄 → 守住城镇。</p><div class="block"><h3>操作</h3><p>拖动平移，双指或滚轮缩放。点城主手令可直达目标。点击建筑查看、搬迁或升级。准备阶段每 30 秒为一天，七天后自动迎战。</p></div>
  <p>${storeOK?'建造进度自动保存在本机。战斗中退出会回到开战前。':'浏览器未允许保存，进度只在当前页面保留。'}<br>工坊可查看灾后设施与专属升级材料。</p><div class="buttons">${secondary('confirm','重新开局')}${btn('close','继续游戏')}</div>`)
 }else if(id==='confirm'){
  panel('重新开局？',`<p>这将清空此试玩版在本机的城镇进度。</p><div class="buttons">${secondary('close','取消')}${btn('reset','确认重新开局')}</div>`)
 }else if(id==='demolish'){
  panel('拆除'+buildings[find(inspecting).key][0]+'？',`<p>拆除后返还一半初始建造费用。已升级的等级将丢失。只想换位置可以免费搬迁。</p><div class="buttons">${secondary('move','免费搬迁')}${btn('remove','确认拆除')}</div>`)
 }
}


function results(){
 let r=state.report,d=disaster[state.weather]
 const desc=r.options.map(i=>`<button class="block ${r.choice===i?'selected':''}" style="text-align:left;width:100%" data-act="take:${i}"><h3>${r.choice===i?'✓ ':''}${d[5+i]}</h3><p>${siteDesc(state.weather*2+i,1)}</p></button>`).join('')
 openPanel('report',r.win?'守住了晨曦谷':'城门失守',`<p>第 ${state.week} 周 · ${d[0]}　击退 ${r.kills} 只怪兽<br>${r.win?'获得 80 金和 40 石料。':'本周没有守城赏，所有建筑和英雄保留。'}下周城防自动修满。</p>
 ${r.ore?`<p class="gold">专属材料　${d[4]} × ${r.ore}，进入下周后可在工坊升级。</p>`:''}
 ${desc?'<h3>选择一项改建，永久保留</h3>'+desc:(!r.ore?'<p>下次可在开战前制造抗灾道具，战后就能改建永久设施。</p>':'')}
 <div class="buttons">${btn('next','进入第 '+(state.week+1)+' 周')}</div>`,false,true)
}
function newWeek(){
 const s=state,r=s.report
 if(!r)return
 if(r.win){s.wins++;s.res[0]+=80;s.res[3]+=40}
 const added=r.choice===null?null:s.weather*2+r.choice
 if(added!==null)s.sites[added]=1
 s.stock[s.weather]+=r.ore
 s.week++;s.time=0;s.tools=[false,false];s.report=null;s.taxes=Math.max(1,s.taxes);s.people=Math.min(cap(),s.people+siteValue(0,s.sites[0]))
 if(s.used.length===4)s.used=[]
 const choices=[0,1,2,3].filter(i=>!s.used.includes(i)&&i!==s.weather)
 s.weather=choices[Math.floor(Math.random()*choices.length)]
 s.used.push(s.weather);speed=1;paused=false;closePanel();sync();resetView();if(added!==null)focusSite(added)
 toast('第 '+s.week+' 周 · '+disaster[s.weather][0]+'，城防已修满')
}
function toggleBuild(force){
 slotOpen=force??!slotOpen
 document.body.classList.toggle('expanded',slotOpen)
}
function dispatch(name){
 const [id,value]=name.split(':'),i=Number(value),s=state
 const b=find(inspecting)
 if(id==='pause'){paused=!paused;toggleBuild(false);hud();return}
 if(id==='speed'){speed=speed===1?2:speed===2?3:1;hud();return}
 if(id==='close'){if(!state.report)closePanel();return}
 if(id==='in'||id==='out'){scale(zoom*(id==='in'?1.22:.82));return}
 if(id==='focus'){resetView();return}
 if(id==='volley'){volley();return}
 if(id==='options'){openPanel('options');return}
 if(id==='confirm'){openPanel('confirm');return}
 if(id==='reset'){try{localStorage.removeItem(keySave)}catch{}state=fresh();battle=null;persist();location.reload();return}
 if(battle){toast('战斗中 · 点按兽群或释放箭雨');return}
 if(id==='builder'){cancelBuild();paused=false;toggleBuild();hud();return}
 if(id==='cancel'){cancelBuild();hud();return}
 if(id==='placeit'){place();return}
 if(id==='place'){closePanel();paused=false;toggleBuild(false);buildMode(value);return}
 if(id==='quest'){
  if(s.step===0&&s.placed.some(t=>t.key==='home'&&t.wait>0)){toast('民居施工中，即将完工');return}
  dispatch(objectives[s.step]?.[1]||(s.tools.every(Boolean)?'start':'forge'));return
 }
 if(selected)cancelBuild()
 toggleBuild(false)
 if(id==='inspectcastle'){inspecting=0;openPanel('inspect');return}
 if(id==='locate'){closePanel();focusSite(i);return}
 if(id==='sites')siteId=i
 if(['heroes','forge','start','recruit','economy','taxes','forecast','castle','sites','demolish'].includes(id)){openPanel(id);return}
 if(id==='collect'&&s.taxes){
  let tax=taxValue();s.res[0]+=tax;s.collected=true;s.taxes--;closePanel();pop('+'+tax+' 金',0,5,0);toast('已征收 '+tax+' 金币')
 }else if(id==='hire'){
  if(cap()-s.people<4||!pay([0,30,0,0]))return
  s.people+=4;sync();openPanel('recruit')
 }else if(id==='less'||id==='more'){
  if(id==='more'&&free()&&seats()[i]>s.jobs[i])s.jobs[i]++
  if(id==='less'&&s.jobs[i]>0)s.jobs[i]--
  openPanel('recruit')
 }else if(id==='hero'){
  if(s.team.includes(i))s.team=s.team.filter(t=>t!==i)
  else if(s.team.length<2){
   if(!s.heroes.includes(i)){if(!pay([80,0,0,0]))return;s.heroes.push(i)}
   s.team.push(i)
  }
  sync();openPanel('heroes')
 }else if(id==='craft'&&!s.tools[i]){
  if(!pay(forgeCost(i)))return
  s.tools[i]=true;openPanel('forge');toast('已制造'+disaster[s.weather][i+2])
 }else if(id==='improve'){
  const l=s.sites[i]
  if(l&&l<5&&s.stock[siteId]>=l){s.stock[siteId]-=l;s.sites[i]++;syncSites();openPanel('sites');toast('升级成功 · '+siteDesc(i,l+1))}
 }else if(id==='move'){closePanel();buildMode(b.key,b.id);return}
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
 if(e.code==='Space'&&battle){e.preventDefault();volley()}
 if(e.key>='1'&&e.key<='7'&&!battle)dispatch('place:'+kinds[+e.key-1])
})
function launch(){
 if(battle)return
 closePanel();paused=false;cancelBuild();toggleBuild(false);speed=1
 for(let b of state.placed)b.wait=0
 persist();sync()
 const hp=castleHP()
 battle={hp,max:hp,kills:0,mobs:[],wave:1,index:0,volley:0,tap:0,spawn:1,turrets:[],walls:[]}
 for(let b of state.placed){
  if(b.key==='tower')battle.turrets.push({x:b.i*S,z:b.j*S,y:2.52,fire:0,dmg:11*b.lv*(state.team.includes(3)?1.4:1),range:5.9+.9*(b.lv-1),delay:.88})
  if(b.key==='wall'&&b.j===0)battle.walls.push({x:b.i*S,hp:b.lv*120,id:b.id})
 }
 battle.walls.sort((a,b)=>b.x-a.x)
 battle.turrets.push({x:1.88,z:0,y:3.24,fire:0,dmg:7*sum('castle'),range:4.66,delay:.96})
 for(let u of units)if(u.hero!==undefined)battle.turrets.push({x:u.obj.position.x,y:1.08,z:u.obj.position.z,fire:0,dmg:heroList[u.hero][3],range:u.hero===1?11:7.5,delay:.95,hero:u.hero})
 $('#battle').innerHTML=`<div>领主堡 <b id="life"></b><div class="meter"><i></i></div></div><span id="wave"></span>${btn('volley','箭雨')}`
 document.body.classList.add('fighting')
 resetView();hud();toast('第 1 波 · 点按狼群协助守城')
}
const transient=[]
function shot(a,b,tint,size=.092,life=.215){
 let ob=template('missile'+tint,()=>new T.Mesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:tint})))
 ob.scale.set(size,size,size*2.65);ob.lookAt(b.clone().sub(a));ob.position.copy(a);scene.add(ob)
 transient.push({ob,a,b,t:0,life})
}
function spawn(){
 let v=battle,isBoss=v.wave===3&&v.index===5
 let obj=template('wolf'+isBoss,()=>wolf(isBoss))
 let max=Math.floor((isBoss?285:34+13*v.wave)*(state.tools[1]?1:1.45)*(1+.093*Math.min(10,state.week-1)))
 let hp=Math.max(1,max-(v.wave===1?siteValue(1,state.sites[1]):v.wave===2?siteValue(3,state.sites[3]):isBoss?siteValue(7,state.sites[7]):0))
 obj.rotation.y=-1.57;obj.scale.setScalar(isBoss?1.82:1.06)
 obj.position.set(13,.09,0);scene.add(obj)
 const tag=marker('hp','<i></i>');if(isBoss)tag.style.width='76px'
 v.mobs.push({x:13.65,d:rnd()*.83-.415,speed:isBoss?.94:1.12+rnd()*.38,hp,max,cd:0,tag,obj,isBoss,hit:isBoss?55:13+v.wave*4})
 if(isBoss)toast(disaster[state.weather][7]+'来袭！')
 v.index++
}
function volley(){
 if(!battle||battle.volley>0||paused)return
 if(!battle.mobs.length){toast('等待敌军进入战场');return}
 battle.volley=10
 for(let m of battle.mobs){
  m.hp-=44;pop('−44',m.x,1.5,m.obj.position.z)
  for(let j=0;j<4;j++)shot(new T.Vector3(m.x-3+rnd(),6+rnd()*4,m.obj.position.z+1),m.obj.position.clone(),0xffcc4a,.076,.25+rnd()*.32)
 }
}
function combat(dt){
 const f=battle
 f.tap-=dt;f.volley-=dt;f.spawn-=dt
 const count=[4,5,6][f.wave-1]
 if(f.spawn<=0&&f.index<count){spawn();f.spawn=f.wave===3?1.02:1.29}
 for(let t of f.turrets){
  t.fire-=dt
  if(t.fire>0)continue
  let victim=null
  for(let m of f.mobs)if(m.hp>0&&dist(m.x,m.obj.position.z,t.x,t.z)<t.range&&(!victim||victim.x>m.x))victim=m
  if(victim){
   t.fire=t.delay;victim.hp-=t.dmg
   shot(new T.Vector3(t.x,t.y,t.z),victim.obj.position.clone().add(new T.Vector3(0,.51,0)),t.hero===2?0xff4f21:0xffdd63,t.hero===2?.182:.092)
   if(t.hero===2)for(let m of f.mobs)if(m!==victim&&Math.abs(m.x-victim.x)<2)m.hp-=7
  }
 }
 for(let i=f.mobs.length-1;i>=0;i--){
  let m=f.mobs[i]
  if(m.hp<=0){
   scene.remove(m.obj);m.tag.remove();f.mobs.splice(i,1);f.kills++;continue
  }
  let wall=f.walls.find(t=>t.hp>0),front=wall?wall.x+.9:3.21
  m.cd-=dt
  if(m.x>front)m.x=Math.max(front,m.x-dt*m.speed)
  else if(m.cd<=0){
   m.cd=1.2
   if(wall){wall.hp-=m.hit;if(wall.hp<=0){models.get(wall.id).visible=false;toast('木栅被突破！')}}
   else{f.hp=Math.max(0,f.hp-m.hit);pop('−'+m.hit,2,3.5,0)}
  }
  m.obj.position.set(m.x,.09+Math.abs(Math.sin(m.x*3+clock*9))*.13,lane(m.x)+m.d)
  m.obj.rotation.z=Math.sin(clock*9)*.09
  project(m.tag,m.x,m.isBoss?3.05:1.68,m.obj.position.z);m.tag.firstChild.style.width=100*m.hp/m.max+'%'
 }
 if(!f.hp){finish(false);return}
 if(!f.mobs.length&&f.index===count){
  if(f.wave===3){finish(true);return}
  f.spawn=2.35;f.wave++;f.index=0;toast('第 '+f.wave+' 波 · 兽群集结');hud()
 }
 $('#life').textContent=f.hp+'/'+f.max
 $('#battle .meter i').style.width=f.hp*100/f.max+'%'
 $('#wave').textContent='第 '+f.wave+'/3 波'
 const el=$('[data-act="volley"]')
 el.disabled=f.volley>0;el.textContent=f.volley>0?'冷却 '+Math.ceil(f.volley)+'s':'释放箭雨'
}
function finish(win){
 const v=battle,s=state
 for(let m of v.mobs){scene.remove(m.obj);m.tag.remove()}
 battle=null
 for(let w of v.walls)models.get(w.id).visible=true
 let options=[],ore=0
 s.tools.forEach((done,i)=>{if(done){if(s.sites[s.weather*2+i])ore++;else options.push(i)}})
 s.report={win,options,choice:options[0]??null,ore,kills:v.kills}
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
 let s=state
 const last=s.time
 s.time+=dt;s.tick+=dt
 if(last<60&&s.time>=60)toast(disaster[s.weather][0]+'来临 · '+(s.tools[0]?'民用道具已生效':disaster[s.weather][1]))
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
  let work=dt*speed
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
 renderer.render(scene,camera)
}
resetView();if(state.report)results()
requestAnimationFrame(render)


window.suspendGame=()=>{
 persist()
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

