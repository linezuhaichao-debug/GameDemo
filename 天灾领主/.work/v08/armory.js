
export const slots=['武器','护甲','饰品']
export const roster=[
 {name:'雷蒙',role:'铁壁骑士',gift:'近战横扫，承受冲锋',skill:'坚守',desc:'回复自身 40% 生命，击退近敌',tint:'#63caff',hp:380,atk:28,range:2.65,interval:1.04,speed:2.26,mass:2.1,guard:.18,cool:14},
 {name:'希雅',role:'森林游侠',gift:'远程速射，擅长游击',skill:'连射',desc:'对射程内的敌人连射 5 箭',tint:'#73f5af',hp:215,atk:18,range:7.8,interval:.67,speed:3.02,mass:1.02,guard:.04,cool:10},
 {name:'薇拉',role:'赤焰法师',gift:'火球爆炸，伤及邻敌',skill:'陨火',desc:'轰击目标，造成三倍范围伤害',tint:'#ff9476',hp:190,atk:29,range:6.6,interval:1.22,speed:2.46,mass:1,guard:0,cool:12},
 {name:'布鲁诺',role:'符文重锤',gift:'近战重击，击退目标',skill:'雷震',desc:'震退周围敌人并眩晕 2 秒',tint:'#e5a1ff',hp:335,atk:38,range:2.9,interval:1.36,speed:2.18,mass:1.84,guard:.12,cool:11}
]
export const cores=[
 {name:'利牙',desc:'攻击 +6',stat:{atk:6},tint:'#ffc47c'},
 {name:'硬壳',desc:'生命 +70',stat:{hp:70},tint:'#7acbff'},
 {name:'灵羽',desc:'攻速 +18%',stat:{haste:.18},tint:'#79efc3'},
 {name:'心髓',desc:'吸血 +9%',stat:{leech:.09},tint:'#fc96cb'}
]
export const patterns=[
 ['破阵剑','攻击 +12',[40,16,8],{atk:12}],
 ['逐风弓','攻击 +5 · 射程 +2 米',[50,25,6],{atk:5,range:2}],
 ['熔火杖','攻击 +6 · 溅射 45%',[55,18,14],{atk:6,splash:.45}],
 ['撼山锤','攻击 +9 · 强化击退',[48,10,20],{atk:9,push:2.9}],
 ['狮心铠','生命 +140',[42,12,18],{hp:140}],
 ['磐石甲','减伤 18% · 更难被推挤',[50,8,25],{guard:.18,mass:1.8}],
 ['疾风衣','移速 +40% · 攻速 +10%',[38,18,7],{pace:.4,haste:.1}],
 ['荆棘甲','生命 +80 · 反伤 35%',[46,18,14],{hp:80,reflect:.35}],
 ['血珀坠','普攻吸血 18%',[45,10,10],{leech:.18}],
 ['鹰眼戒','射程 +1 米 · 攻击 +5',[42,12,9],{range:1,atk:5}],
 ['沙漏坠','技能冷却缩短 35%',[52,18,18],{quick:.35}],
 ['风暴戒','攻速 +30%',[55,15,17],{haste:.3}]
].map(([name,desc,[gold,wood,stone],stat],k)=>({name,desc,cost:[gold,0,wood,stone],slot:Math.floor(k/4),stat}))
export const grades=[
 {name:'普通',tint:'#e1e5ed',price:100},
 {name:'精良',tint:'#83e3b4',price:125},
 {name:'史诗',tint:'#d2a3ff',price:155},
 {name:'传说',tint:'#ffd477',price:195},
 {name:'专属',tint:'#ff9878',price:245}
]
const signatures=[
 {stat:{guard:.04},desc:'减伤 +4%'},
 {stat:{range:.5},desc:'射程 +0.5 米'},
 {stat:{splash:.12},desc:'溅射 +12%'},
 {stat:{atk:6},desc:'攻击 +6'}
]
function statDescription(stat){
 const names={atk:'攻击',hp:'生命',range:'射程',haste:'攻速',splash:'溅射',guard:'减伤',reflect:'反伤',pace:'移速',leech:'吸血',quick:'冷却缩短'}
 return Object.entries(stat).map(([key,v])=>{
  if(key==='mass')return '抗击退'
  if(key==='push')return '强化击退'
  const value=key==='range'?v+' 米':key==='atk'||key==='hp'?v:Math.round(v*100)+'%'
  return names[key]+' +'+value
 }).join(' · ')
}
// The original 48 item IDs come first, then a block per grade or personal set.
const blockSize=patterns.length*cores.length
export const gearId=(base,core,tier,hero)=>base+patterns.length*core+blockSize*(tier-1+(tier===5?hero:0))
export const gear=[]
for(let tier=1;tier<=grades.length;tier++){
 const grade=grades[tier-1],n=tier-1
 const bonus=[{stat:{atk:n*4}},{stat:{hp:n*35}},{stat:{haste:n*.04}}]
 for(const owner of tier===5?roster.map((_,i)=>i):[-1]){
  cores.forEach((core,c)=>patterns.forEach((pattern,k)=>{
   const parts=[pattern,core]
   if(n)parts.push(bonus[pattern.slot])
   if(owner>=0)parts.push(signatures[owner])
   const stat={}
   for(const part of parts)for(const [attr,v] of Object.entries(part.stat))stat[attr]=(stat[attr]||0)+v
   const cost=pattern.cost.map(v=>Math.ceil(v*grade.price/100))
   gear[gearId(k,c,tier,owner)]={...pattern,stat,cost,tier,owner,core:c,base:k,desc:statDescription(stat),signature:signatures[owner]?.desc}
  }))
 }
}
export const usableBy=(g,id)=>!!g&&(g.owner<0||g.owner===id)
export function unlocked(smith){
 return smith?.hp>0?smith.lv-(smith.wait>0?1:0):0
}
// Keep the old catalogue stable for pre-0.8 saves. New items are individual rolls.
const firstRoll=gear.length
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
export function preview({slot,tier,owner,materials}){
 if(!Number.isInteger(slot)||!slots[slot]||!Number.isInteger(tier)||!grades[tier-1]||
   !materials.length||materials.length>3||materials.some(k=>!Number.isInteger(k)||!cores[k]))return null
 if(tier!==5)owner=-1
 else if(!Number.isInteger(owner)||!roster[owner])return null
 const n=tier-1,base=slot*4+materials[0],p=patterns[base]
 const bonus=[{atk:n*4},{hp:n*35},{haste:n*.04}][slot]
 const stat=combine([...materials.map(k=>cores[k].stat),bonus,signatures[owner]?.stat||{}])
 const cost=p.cost.map(v=>Math.ceil(v*grades[n].price/100))
 return {slot,base,name:p.name,owner,cost,tier,materials:[...materials],stat,desc:statDescription(stat)}
}
function roll(recipe){
 const g=preview(recipe),effect=effects[recipe.effect]
 return {...g,effect,stat:combine([g.stat,effect.stat])}
}
export function hydrate(s){
 s.xp??=0;s.levels??=roster.map(()=>1);s.copies??=roster.map(()=>0)
 s.crafted??=[]
 gear.length=firstRoll
 for(const recipe of s.crafted)gear.push(roll(recipe))
}
export function canForge(s,recipe){
 const g=preview(recipe),smith=s.placed.find(b=>b.key==='smith')
 return !!g&&g.tier<=unlocked(smith)&&(g.owner<0||s.heroes.includes(g.owner))&&
  cores.every((_,i)=>g.materials.filter(k=>i===k).length<=s.cores[i])&&g.cost.every((v,i)=>v<=s.res[i])
}
export function forge(s,recipe,random=Math.random){
 if(!canForge(s,recipe))return null
 const record={...recipe,materials:[...recipe.materials],effect:Math.floor(random()*effects.length)}
 const g=roll(record)
 g.cost.forEach((v,i)=>s.res[i]-=v)
 for(const k of g.materials)s.cores[k]--
 s.crafted.push(record)
 const id=gear.push(g)-1
 s.bag[id]=1
 return id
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
 const a={...roster[i],haste:0,quick:0,pace:0,push:0,reflect:0,leech:0,splash:0}
 const rankMultiplier=1+.12*Math.max(0,stars-1)
 a.atk=Math.round(a.atk*(rankMultiplier+.04*(level-1)));a.hp=Math.round(a.hp*(rankMultiplier+.05*(level-1)))
 for(const id of items)if(usableBy(gear[id],i))for(const [key,n] of Object.entries(gear[id].stat))a[key]+=n
 a.guard=Math.min(.8,a.guard);a.quick=Math.min(.8,a.quick)
 a.speed*=1+a.pace;a.interval/=1+a.haste;a.cool*=1-a.quick
 return a
}
export function available(s,k){
 return s.bag[k]-s.equipment.filter(row=>row.includes(k)).length
}
export function dress(s,i,k){
 if(!s.heroes.includes(i)||!usableBy(gear[k],i)||available(s,k)<=0)return false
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

