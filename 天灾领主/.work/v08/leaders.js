import * as T from 'three'
import {Batch} from './models.js'
const steel=0xb5cde2,gold=0xffc352,iron=0x314154,leather=0x603320,skin=0xe9a36b
const colors=[0x3075ce,0x208459,0xcb4124,0x803cba]
const gems=[0x68ebff,0x68ec9b,0xff7236,0xd993ff,0x427ddd,0x667482,0x26b288,0x83348d,0xee2d43,0x76e96d,0xfead32,0x6298ff]
export function relic(k){
 const b=new Batch(),c=gems[k]
 if(k<4){
  b.cyl(leather,0,-.28,0,.057,.057,k===0?.57:1.08)
  b.cyl(gold,0,-.787,0,.075,.103,.105)
  if(k===0){
   b.box(iron,0,.32,0,.315,.94,.116);b.box(steel,0,.32,0,.267,.95,.134)
   b.cyl(steel,0,.95,0,0,.207,.36,4,.785)
   b.box(c,0,.34,.075,.054,.91,.035)
   b.box(gold,0,-.16,0,.77,.122,.193)
   for(const f of [-1,1])b.box(gold,f*.37,-.11,0,.12,.22,.17,0,-f*.57)
   b.spike(c,0,-.16,.11,.125,.146,.084)
  }else if(k===1){
   for(const f of [-1,1]){
    b.box(0x176451,.12,f*.31,0,.139,.681,.137,0,f*.47)
    b.box(gold,-.132,f*.759,0,.095,.47,.097,0,f*.71)
    b.spike(c,-.261,f*.931,0,.088,.164,.13)
   }
   b.box(0xfbe2bc,-.265,0,0,.026,1.87,.035)
   b.box(leather,.27,0,0,.16,.402,.172);b.spike(c,.29,0,.124,.136,.211,.089)
  }else if(k===2){
   b.cyl(gold,0,.246,0,.209,.066,.358,7)
   for(const f of [-1,1])b.box(gold,.22*f,.54,0,.109,.42,.134,0,-f*.56)
   b.spike(0xff5822,0,.795,0,.239,.421,.229)
   b.spike(0xffdb4a,0,.838,.15,.112,.281,.124)
  }else{
   b.box(iron,0,.48,0,.96,.481,.405)
   for(const f of [-1,1]){
    b.box(steel,f*.481,.48,0,.16,.583,.49)
    b.box(gold,f*.262,.48,0,.086,.518,.445)
   }
   b.spike(c,0,.48,.224,.189,.214,.079)
  }
 }else if(k<8){
  b.cyl(c,0,.062,0,.51,.389,.92,6)
  b.cyl(leather,0,-.351,0,.454,.488,.16,6)
  b.cyl(gold,0,.54,0,.256,.34,.133,6)
  b.cyl(iron,0,.61,0,.2,.203,.03,6)
  for(let f of [-1,1]){
   b.box(iron,f*.501,.36,0,.384,.28,.62,0,-f*.35)
   b.box(k===5?steel:c,f*.54,.48,0,.469,.21,.66,0,-f*.35)
   b.box(gold,f*.245,.21,.349,.53,.089,.082,0,f*.476)
   if(k===7||k===4)b.cyl(steel,f*.63,.713,0,0,.125,.365,5,0,-f*.5)
   if(k===6)b.spike(0x58ddc0,.51*f,-.16,-.198,.23,.71,.235)
  }
  b.spike(gold,0,0,.458,.168,.232,.08);b.spike(gems[11-k],0,0,.53,.108,.145,.054)
 }else if(k===10){
  for(let f of [-1,1]){
   b.cyl(gold,0,f*.586,0,.468,.447,.131)
   b.cyl(0x75c3d3,0,f*.276,0,f===1?.34:.059,f===1?.059:.34,.513,7)
   b.box(leather,f*.391,0,0,.086,1.12,.083)
   b.spike(c,0,f*.323,.153,.201,.238,.13)
  }
 }else{
  for(let j=0;j<14;j++){
   const a=j*Math.PI/7
   b.box(j%2?gold:0xf19828,.39*Math.sin(a),.39*Math.cos(a),0,k===8?.077:.165,.199,.174,0,-a)
  }
  const y=k===8?-.412:.411
  b.spike(iron,0,y,.075,.39,.336,.203)
  b.spike(c,0,y,.166,.302,.359,.23);b.spike(0xfff2c4,-.09,y+.123,.331,.072,.099,.044)
 }
 return b.mesh()
}
export function commander(i,items){
 const obj=new T.Group(),b=new Batch(),coat=items[1]>=0?gems[items[1]]:colors[i],hair=[0x402618,0xc8702b,0xdb411c,0x624334][i]
 b.cyl(coat,0,.646,0,.26,.332,.595,7)
 b.box(leather,0,.489,0,.621,.102,.429);b.box(gold,0,.49,.241,.152,.14,.08)
 b.box(colors[i],0,.68,-.245,.641,.867,.119,0,0,-.201)
 for(let s of [-1,1]){
  b.box(coat,s*.364,.746,0,.226,.422,.291,0,s*.14)
  b.box(skin,s*.39,.522,.068,.185,.156,.215)
  b.box(items[1]===5?steel:gold,s*.341,.929,0,.283,.138,.423,0,-s*.31)
  b.box(coat,s*.341,.993,0,.28,.126,.398,0,-s*.31)
  if(items[1]===7)b.cyl(steel,s*.405,1.136,0,0,.078,.265,5,0,-s*.65)
 }
 b.box(skin,0,1.242,0,.514,.51,.494)
 for(let f of [-1,1])b.box(0x281e2a,.111*f,1.213,.251,.054,.067,.029)
 b.box(hair,0,1.432,-.051,.584,.258,.535)
 if(i===0||i===3){
  b.cyl(i===0?steel:iron,0,1.48,0,.24,.441,.353,8)
  b.cyl(gold,0,1.337,0,.387,.397,.087,8)
  if(i===0){b.box(0xe33431,0,1.712,-.065,.131,.393,.41);b.box(0xad1825,0,1.66,-.34,.136,.288,.253,0,0,.59)}
  else{b.spike(hair,0,1.003,.24,.278,.368,.155);for(let f of [-1,1])b.cyl(gold,.404*f,1.612,0,0,.146,.451,5,0,-f*.83)}
 }else if(i===1){
  b.cyl(0x198157,0,1.53,-.04,.19,.458,.42,7);b.spike(hair,0,1.16,-.3,.32,.48,.226)
  b.spike(0xc4ff73,-.224,1.737,.063,.093,.33,.124)
 }else{
  b.cyl(0x732949,0,1.427,0,.565,.579,.092,9);b.cyl(0x8e2848,0,1.742,0,.012,.426,.594,8)
  b.cyl(gold,0,1.566,0,.301,.371,.122,8)
 }
 if(items[2]!==-1)b.spike(gems[items[2]],0,.813,.285,.144,.17,.11)
 obj.add(b.mesh())
 for(const f of [-1,1]){
  const limb=new Batch()
  limb.box(iron,0,-.14,0,.212,.283,.234);limb.box(leather,0,-.292,.048,.22,.162,.306)
  const leg=limb.mesh();leg.name=f===-1?'left':'right';leg.position.set(f*.14,.385,0);obj.add(leg)
 }
 const weapon=relic(items[0]<0?i:items[0]);weapon.name='weapon'
 weapon.scale.setScalar(items[0]<0?.603:.834);weapon.position.set(.53,.94,.298);weapon.rotation.set(.416,.13,-.366);obj.add(weapon)
 return obj
}
