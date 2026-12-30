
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
export const gear=cores.flatMap((core,index)=>patterns.map((pattern,k)=>{
 const stat={...pattern.stat}
 for(const [attr,v] of Object.entries(core.stat))stat[attr]=(stat[attr]||0)+v
 return {...pattern,core:index,base:k,stat,desc:pattern.desc+' · '+core.desc}
}))
export const loadout=()=>Array.from({length:roster.length},()=>[-1,-1,-1])
export function stats(i,items,stars=1){
 const a={...roster[i],haste:0,quick:0,pace:0,push:0,reflect:0,leech:0,splash:0}
 const rankMultiplier=1+.12*Math.max(0,stars-1)
 a.atk=Math.round(a.atk*rankMultiplier);a.hp=Math.round(a.hp*rankMultiplier)
 for(const id of items)if(gear[id])for(const [key,n] of Object.entries(gear[id].stat))a[key]+=n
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
 return missing.length?missing:roster.map((_,i)=>i).filter(i=>s.stars[i]<5)
}
export function draw(s,random=Math.random){
 const choices=pool(s)
 if(!choices.length||!(s.tickets>=drawCost))return null
 const id=choices[Math.floor(random()*choices.length)]
 s.tickets-=drawCost
 if(!s.heroes.includes(id)){
  s.heroes.push(id)
  if(s.team.length<3)s.team.push(id)
 }
 s.stars[id]++
 return id
}

