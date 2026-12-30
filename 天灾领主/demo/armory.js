
export const slots=['武器','护甲','饰品']
export const roster=[
 {name:'雷蒙',role:'铁壁骑士',gift:'近战横扫，承受冲锋',skill:'坚守',desc:'回复自身 40% 生命，击退近敌',tint:'#63caff',hp:380,atk:28,range:2.65,interval:1.04,speed:2.26,mass:2.1,guard:.18,cool:14},
 {name:'希雅',role:'森林游侠',gift:'远程速射，擅长游击',skill:'连射',desc:'对射程内的敌人连射 5 箭',tint:'#73f5af',hp:215,atk:18,range:7.8,interval:.67,speed:3.02,mass:1.02,guard:.04,cool:10},
 {name:'薇拉',role:'赤焰法师',gift:'火球爆炸，伤及邻敌',skill:'陨火',desc:'轰击目标，造成三倍范围伤害',tint:'#ff9476',hp:190,atk:29,range:6.6,interval:1.22,speed:2.46,mass:1,guard:0,cool:12},
 {name:'布鲁诺',role:'符文重锤',gift:'近战重击，击退目标',skill:'雷震',desc:'震退周围敌人并眩晕 2 秒',tint:'#e5a1ff',hp:335,atk:38,range:2.9,interval:1.36,speed:2.18,mass:1.84,guard:.12,cool:11}
]
const cores=['利牙','硬壳','灵羽','心髓']
const patterns=[
 ['破阵剑',40,16,8],['逐风弓',50,25,6],['熔火杖',55,18,14],['撼山锤',48,10,20],
 ['狮心铠',42,12,18],['磐石甲',50,8,25],['疾风衣',38,18,7],['荆棘甲',46,18,14],
 ['血珀坠',45,10,10],['鹰眼戒',42,12,9],['沙漏坠',52,18,18],['风暴戒',55,15,17]
].map(([name,gold,wood,stone])=>({name,cost:[gold,0,wood,stone]}))
export const grades=[
 {name:'普通',tint:'#d1dacd'},
 {name:'精良',tint:'#83e3b4'},
 {name:'史诗',tint:'#d2a3ff'},
 {name:'传说',tint:'#ffd477'},
 {name:'专属',tint:'#ff9878'}
]
function statDescription(stat){
 const names={atk:'攻击',hp:'生命',range:'射程',haste:'攻速',splash:'溅射',guard:'减伤',reflect:'反伤',pace:'移速',leech:'吸血',quick:'冷却缩短'}
 return Object.entries(stat).map(([key,v])=>{
  const value=key==='range'?v+' 米':key==='atk'||key==='hp'?v:Math.round(v*100)+'%'
  return names[key]+' +'+value
 }).join(' · ')
}
export const gear=[]
export const effects=[
 {name:'裂风',stat:{splash:.32},desc:'普攻对附近敌人造成 32% 溅射伤害'},
 {name:'荆棘',stat:{reflect:.28},desc:'反弹所受伤害的 28%'},
 {name:'轻灵',stat:{pace:.24},desc:'移动速度提高 24%'},
 {name:'磐石',stat:{guard:.1},desc:'受到的伤害减少 10%'},
 {name:'远瞩',stat:{range:1},desc:'普攻射程增加 1 米'},
 {name:'回响',stat:{quick:.15},desc:'技能冷却缩短 15%'},
 {name:'震荡',stat:{push:2.6},desc:'普攻大幅增强击退'}
]
function combine(parts){
 const stat={}
 for(const part of parts)for(const [k,v] of Object.entries(part))if(v)stat[k]=(stat[k]||0)+v
 return stat
}
// Material IDs are permanent save keys. The first four are the old, ungraded stock.
// Legendary variants include the rolled trait in the ID so unlike drops never merge.
const attributeValues=[
 [6,70,18,9],[8,90,23,12],[11,120,30,15],[15,165,40,20],[20,220,52,26]
]
const bossTraits=[
 {core:0,name:'霜狼王牙',trait:{name:'霜咬',stat:{frost:1},desc:'普攻使敌人减速 35%，持续 2 秒'}},
 {core:3,name:'熔岩心髓',trait:{name:'焚尽',stat:{execute:.5},desc:'对生命低于 40% 的敌人，普攻伤害 +50%'}},
 {core:1,name:'深渊甲壳',trait:{name:'潮盾',stat:{tide:1},desc:'自身生命低于一半时，所受伤害再减少 30%'}},
 {core:2,name:'雷翼王羽',trait:{name:'奔雷',stat:{thunder:1},desc:'每第 4 次普攻额外造成 100% 攻击伤害'}}
]
export const materials=[]
function register(core,tier,trait=null,name=cores[core]){
 const v=attributeValues[tier-1][core]
 const stat=[{atk:v},{hp:v},{haste:v/100},{leech:v/100}][core]
 const grade=grades[tier-1]
 materials.push({id:materials.length,core,tier,grade,name,stat,desc:statDescription(stat),trait})
}
for(let tier=1;tier<=3;tier++)for(let k=0;k<4;k++)register(k,tier)
const legendBase=materials.length
for(const effect of effects)for(let k=0;k<4;k++)register(k,4,effect)
const uniqueBase=materials.length
for(const {core,name,trait} of bossTraits)register(core,5,trait,name)
export const bossMaterial=weather=>materials[uniqueBase+weather]
export function rollDrop(fight,boss,core,weather,random=Math.random){
 const roll=random()
 if(boss&&!fight.rareDropped&&roll<.7){
  fight.rareDropped=true
  if(roll<.15)return bossMaterial(weather)
  return materials[legendBase+4*Math.floor(random()*effects.length)+Math.floor(random()*4)]
 }
 // A boss that misses the rare roll still drops an epic heart.
 return materials[boss?11:core+4*(roll<.66?0:roll<.92?1:2)]
}
// A canonical multiset determines the mesh and icon. Count and type both matter.
// For weapons the columns are sword, bow, staff and hammer. The same index
// selects a matching style in the armour or jewellery row.
const forms={
 '0':0,'1':3,'2':1,'3':2,
 '00':0,'01':3,'02':1,'03':2,'11':3,'12':0,'13':1,'22':1,'23':3,'33':2,
 '000':0,'001':0,'002':2,'003':3,'011':3,'012':2,'013':0,'022':1,'023':1,'033':2,
 '111':3,'112':3,'113':2,'122':1,'123':0,'133':0,'222':1,'223':0,'233':2,'333':2
}
export function preview({slot,materials:ids}){
 if(!Number.isInteger(slot)||!slots[slot]||!Array.isArray(ids)||!ids.length||ids.length>3||
    ids.some(k=>!Number.isInteger(k)||!materials[k]))return null
 const parts=ids.map(id=>materials[id]).sort((a,b)=>a.core-b.core||a.id-b.id)
 const tier=Math.max(...parts.map(m=>m.tier))
 const base=slot*4+forms[parts.map(m=>m.core).join('')],p=patterns[base]
 const stats=combine(parts.map(m=>m.stat))
 const inherited=parts.map(m=>m.trait&&({...m.trait,source:m.name,tier:m.tier})).filter(Boolean)
 return {slot,base,name:p.name,cost:p.cost,tier,materials:parts.map(m=>m.id),inherited,
  stat:combine([stats,...inherited.map(e=>e.stat)]),desc:statDescription(stats)}
}
function roll(recipe){
 const g=preview(recipe),effect=effects[recipe.effect]
 return {...g,effect,stat:combine([g.stat,effect.stat])}
}
export function hydrate(s){
 s.xp??=0;s.levels??=roster.map(()=>1);s.copies??=roster.map(()=>0)
 s.crafted??=[]
 s.cores=materials.map((_,i)=>s.cores?.[i]||0)
 gear.length=0
 for(const recipe of s.crafted)gear.push(roll(recipe))
}
export function canForge(s,recipe){
 const g=preview(recipe)
 return !!g&&g.materials.every((k,i,list)=>s.cores[k]>=list.filter(n=>n===k).length)
  &&g.cost.every((v,i)=>v<=s.res[i])
}
export function forge(s,recipe,random=Math.random){
 if(!canForge(s,recipe))return null
 const record={slot:recipe.slot,materials:[...recipe.materials],effect:Math.floor(random()*effects.length)}
 const g=roll(record)
 g.cost.forEach((v,i)=>s.res[i]-=v)
 for(const k of g.materials)s.cores[k]--
 s.crafted.push(record)
 const id=gear.push(g)-1
 s.bag[id]=1
 return id
}
export function onStrike(a,m,amount){
 if(a.frost)m.chill=2*a.frost
 if(a.execute&&m.hp<m.max*.4)amount*=1+a.execute
 if(a.thunder){
  a.hitCount=(a.hitCount||0)+1
  if(a.hitCount%4===0)amount+=a.atk*a.thunder
 }
 return amount
}
export function damageTaken(a,amount){
 const tide=a.tide&&a.hp<a.max*.5 ? .7**a.tide : 1
 return Math.max(1,Math.round(amount*(1-a.guard)*tide))
}
export const maxLevel=30
export const xpCost=level=>level>=maxLevel?Infinity:20+10*(level-1)
export function improve(s,i,kind){
 if(!s.heroes.includes(i))return false
 if(kind==='level'){
  const cost=xpCost(s.levels[i])
  if(s.xp<cost)return false
  s.xp-=cost;s.levels[i]++
 }else if(kind==='promote'){
  if(s.stars[i]>=5||s.copies[i]<1)return false
  s.copies[i]--;s.stars[i]++
 }else return false
 return true
}
export const loadout=()=>Array.from({length:roster.length},()=>[-1,-1,-1])
export function stats(i,items,stars=1,level=1){
 const a={...roster[i],haste:0,quick:0,pace:0,push:0,reflect:0,leech:0,splash:0,frost:0,execute:0,tide:0,thunder:0}
 const rankMultiplier=1+.12*Math.max(0,stars-1)
 a.atk=Math.round(a.atk*(rankMultiplier+.04*(level-1)));a.hp=Math.round(a.hp*(rankMultiplier+.05*(level-1)))
 for(const id of items)if(gear[id])for(const [key,n] of Object.entries(gear[id].stat))a[key]+=n
 a.guard=Math.min(.8,a.guard);a.quick=Math.min(.8,a.quick)
 a.speed*=1+a.pace;a.interval/=1+a.haste;a.cool*=1-a.quick
 return a
}
export function available(s,k){
 return s.bag[k]-s.equipment.filter(row=>row.includes(k)).length
}
export function dress(s,i,k){
 if(!s.heroes.includes(i)||!gear[k]||available(s,k)<=0)return false
 s.equipment[i][gear[k].slot]=k
 return true
}


// Recruit every hero before allowing duplicate rolls. Never charge for a capped pool.
export const drawCost=1
export const aggro=a=>Math.max(10.5,a.range+2.5)
export function pool(s){
 const missing=roster.map((_,i)=>i).filter(i=>!s.heroes.includes(i))
 return missing.length?missing:roster.map((_,i)=>i).filter(i=>s.stars[i]+(s.copies?.[i]||0)<5)
}
export function draw(s,random=Math.random){
 const choices=pool(s)
 if(!choices.length||!(s.tickets>=drawCost))return null
 const id=choices[Math.floor(random()*choices.length)]
 s.tickets-=drawCost
 if(!s.heroes.includes(id)){
  s.heroes.push(id)
  if(s.team.length<3)s.team.push(id)
  s.stars[id]=1
 }else{
  s.copies??=roster.map(()=>0)
  s.copies[id]++
 }
 return id
}

