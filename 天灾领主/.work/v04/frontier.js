import {Batch,oak,pine,lit,stone,base,wolf} from './models.js'

export const disaster=[
 {name:'永冬寒潮',effect:'粮食产量减半',kind:'雪原狼',boss:'霜牙狼王',trait:'移速较快，成群扑向目标',speed:1.67,health:.96,force:1},
 {name:'陨星火雨',effect:'木材产量减半',kind:'熔岩野猪',boss:'烈焰獠王',trait:'冲撞威力强，对建筑伤害提高',speed:1.3,health:1.08,force:1.36},
 {name:'怒海洪潮',effect:'石料产量减半',kind:'潮汐巨蟹',boss:'深渊蟹皇',trait:'甲壳厚重，生命高但移动慢',speed:1.13,health:1.34,force:1.08},
 {name:'苍穹雷暴',effect:'征税收入减半',kind:'雷翼兽',boss:'风暴翼王',trait:'攻击间隔短，能快速扑向英雄',speed:1.83,health:.86,force:1}
]
export const hpMax=b=>b.key==='castle'?320+(b.lv-1)*100:({home:96,wood:94,farm:72,smith:122,mill:100,mine:115,wall:166}[b.key]||90)*(1+.5*(b.lv-1))
export function repairCost(b){
 const frac=1-b.hp/hpMax(b),scale=b.key==='castle'?2.4:b.key==='wall'?.55:b.lv
 return [Math.ceil(12*frac*scale),0,Math.ceil(11*frac*scale),Math.ceil(5*frac*scale)]
}
export const plotId=(i,j)=>i+','+j
export const forest=(i,j)=>j===4||i===4||i===-4||j===-3||j===3&&i!==-3||Math.abs(i)===3&&j!==1&&!(i===-3&&j===2)||i===3&&j===1
export function grove(k){
 const b=new Batch()
 b.cyl(0x6b9b3f,0,.016,0,1.09,1.16,.08,8)
 pine(b,.02,0,-.16,1.04+.055*(k%4),[1,0,2,1,3,4][k%6])
 pine(b,-.71,0,.26,.52,k%3);pine(b,.67,0,.51,.39,2)
 for(const f of [-1,1]) b.spike(0x9fa177,.48*f,.07,.81,.18,.155,.21)
 return b.mesh()
}
export function foundation(){
 const b=new Batch()
 b.box(0xb7cd69,0,.043,0,2.26,.068,2.26)
 for(let x of [-1,1])for(let z of [-1,1]){
  b.box(oak,x,.21,z,.117,.42,.117)
  b.box(lit,x,.389,z,.147,.103,.147)
 }
 return b.mesh(false)
}
export function ruins(){
 const b=new Batch()
 b.cyl(0x52463e,0,.073,0,1.03,1.078,.14,8)
 for(let i=0;i<10;i++){
  const x=Math.cos(i*2.1)*(.3+i*.062),z=Math.sin(i*2.1)*(.3+i*.062)
  b.box([base,0x49414a,0x775644,stone][i%4],x,.192+(i%3)*.105,z,.46,.28,.38,i*.7,i*.164)
 }
 for(const f of [-1,1]){
  b.box(0x58362c,.61*f,.56,-.34,.19,1.28,.18,0,f*.44)
  b.box(0x211e29,.83*f,1.03,-.34,.22,.26,.2,0,f*.44)
 }
 b.box(0x843d2a,0,.49,.32,1.64,.126,.59,.12,-.37)
 return b.mesh()
}
export function essence(k){
 const b=new Batch()
 if(k===0){
  for(let i=0;i<3;i++)b.cyl(i===0?0x935025:0xfff0c7,.114*i,.35-i*.373,0,.33-i*.096,.27-i*.116,.48,6,0,.21+.14*i)
  b.cyl(0xffb431,0,.126,0,.315,.302,.091,7,0,.28)
 }else if(k===1){
  for(let i=0;i<3;i++)b.spike([0x236792,0x52b6c7,0x356ea2][i],0,-.3+.32*i,0,.616-i*.04,.54,.32,i*.3)
  b.spike(0xe1e7ff,.13,.18,.27,.12,.52,.09)
 }else if(k===2){
  b.box(0xffda99,0,0,0,.056,1.67,.055,0,-.49)
  for(let i=-2;i<=2;i++)for(let f of [-1,1])b.box(i%2?0x50c592:0x8cf2bc,i*.116+f*.127,.18+i*.227,.03,.133,.478,.117,0,-f*.81-.49)
 }else{
  b.spike(0x9b287c,0,0,0,.48,.79,.48);b.spike(0xff69aa,.14,.1,.18,.33,.55,.35)
  b.cyl(0xffcb61,0,-.23,0,.51,.5,.146,7,0,-.36)
 }
 return b.mesh()
}
export function monster(k,boss){
 if(k===0)return wolf(boss)
 const b=new Batch(),dark=0x39273b,gem=boss?0xffd566:[0,0xff6941,0x65eeec,0xf488ee][k]
 if(k===1){
  b.ball(0x823d2a,0,.64,0,.52,.59,.8);b.spike(dark,0,.69,.53,.55,.5,.53)
  b.box(0xb66041,0,.52,.912,.43,.26,.19)
  for(let i=0;i<4;i++)b.spike(i%2?gem:dark,0,1.15,-.57+i*.31,.18,.37,.24)
  for(let s of [-1,1]){
   b.cyl(0xffecb9,s*.35,.55,.87,0,.153,.6,5,0,-s*.28)
   for(let f of [-1,1])b.box(dark,s*.32,.26,.39*f,.23,.53,.28)
  }
 }else if(k===2){
  b.ball(0x1b637a,0,.58,0,.78,.46,.62);b.spike(0x39b9bb,0,.91,-.13,.71,.39,.6)
  for(let s of [-1,1]){
   for(let j=-1;j<=1;j++)b.box(0x2c5167,.756*s,.288,.44*j,.74,.14,.165,.18*j*s,-.59*s)
   b.ball(0x208e98,s*.861,.77,.65,.328,.284,.323)
   for(let f of [-1,1])b.spike(gem,s*.86+f*.128,.75,.91,.145,.19,.278,-f*.18)
  }
 }else{
  b.spike(0x594195,0,.98,0,.497,.601,.72)
  b.spike(dark,0,.92,.53,.45,.41,.41)
  b.spike(0xe4b660,0,.72,.91,.21,.213,.381)
  for(let s of [-1,1]){
   for(let i=0;i<3;i++)b.box(i===1?gem:0x8557cc,s*(.63+.19*i),1.18+.16*i,-.18*i,.71,.116,.69,i*.131,-s*.63)
   b.cyl(gem,s*.286,1.33,.36,0,.156,.53,5,0,-s*.47)
  }
 }
 for(let f of [-1,1])b.box(gem,f*.205,k===2?.761:.878,k===2?.536:.856,.124,.09,.09,0,f*.19)
 if(boss)for(let i=-1;i<=1;i++)b.cyl(0xffc24d,i*.254,1.49,.397,0,.153,.79,5,0,-.27*i)
 return b.mesh()
}

