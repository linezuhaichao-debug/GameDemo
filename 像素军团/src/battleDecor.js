import { Batch } from './voxel.js';

const blue = '#287CCA', roof = '#399FE2', ridge = '#80D7F8';
const cream = '#F2DFB8', gold = '#FFB435', frame = '#25405D', shade = '#17334D';
const cold = '#C8F0FF', steel = '#7895A3', orange='#F28D42';
const sides = [-1, 1];

// 双开卷帘门、琥珀色门楣、七段天窗是战场仓库与主城工坊共用的识别特征。
// 只有终点仓库带烟囱和断电天窗；额外装饰不扩大 4.9 × 3.36 的占地。
export function blueWarehouse(box, x, z, landmark = false) {
  const b = (i,y,k,w,h,d,c) => box(x+i,y,z+k,w,h,d,c);
  b(0,0,0,4.9,.16,3.36,shade);
  b(0,.16,-.1,4.54,.29,2.72,frame);
  b(0,.45,-.1,4.47,1.42,2.67,cream);
  b(0,.16,1.27,2.15,1.66,.12,shade);
  b(0,.24,1.35,1.96,1.44,.05,'#819CA6');
  for(let i=0;i<8;i++) b(0,.36+i*.17,1.39,1.86,.042,.04,i%2?'#4C7190':'#658596');
  b(0,1.68,1.4,2.44,.12,.45,gold);
  for(const side of sides){
    for(let i=0;i<6;i++)b(side*2.25,.39,-1.29+i*.45,.084,1.48,.102,steel);
    b(side*2.22,.44,1.25,.12,1.43,.15,blue);
    b(side*1.62,.91,1.28,.86,.58,.076,frame);
    b(side*1.62,.99,1.33,.71,.4,.036,landmark?'#345668':'#89C5D4');
    b(side*1.62,1.25,1.36,.67,.075,.034,landmark?'#52768A':cold);
    b(side*1.62,.99,1.38,.056,.44,.025,frame);
    b(side*1.62,.85,1.36,.95,.057,.22,blue);
    for(let i=0;i<4;i++)b(side*1.14,.16+i*.35,1.36,.135,.35,.19,i%2?shade:gold);
    b(side*1.83,.16,1.46,.13,.53,.16,gold);
    b(side*1.83,.47,1.46,.15,.12,.17,frame);
  }
  b(0,1.86,0,4.82,.14,3.14,frame);
  b(0,2,0,4.76,.13,3.08,blue);
  b(0,2.13,0,4.63,.13,2.94,roof);
  for(let i=-5;i<=5;i++){
    b(i*.42,2.26,0,.052,.061,2.88,i%2?ridge:'#72BCEB');
    b(i*.42,2.015,1.52,.23,.075,.13,i%2?gold:frame);
  }
  b(0,2.31,0,3.82,.1,1.05,frame);
  b(0,2.41,0,3.64,.09,.91,blue);
  for(let i=-3;i<=3;i++){
    b(i*.487,2.5,0,.417,.05,.75,landmark?'#2C546D':i%2?'#69BED5':'#9CDCE3');
    b(i*.487,2.55,-.22,.382,.032,.074,landmark?'#638594':cold);
  }
  if(landmark){
    b(1.84,2.27,-1.03,.72,.19,.66,shade);
    for(let i=0;i<4;i++)b(1.84,2.46+i*.245,-1.03,.47,.245,.47,i%2?orange:'#EAF4E9');
    b(1.84,3.44,-1.03,.6,.105,.6,steel);
    b(1.84,3.545,-1.03,.4,.03,.4,shade);
  }
}

export function warehousePowerMesh(x,z) {
  const batch=new Batch();
  const b=(i,y,k,w,h,d,c)=>batch.add(x+i,y,z+k,w,h,d,c);
  for(const side of sides){
    b(0,.06,side*1.85,5.27,.095,.112,'#4ECCFF');
    b(side*2.58,.06,0,.112,.095,3.74,'#4ECCFF');
    b(side*2.42,1.98,0,.1,.14,3.14,'#9BEAFF');
    b(side*1.62,.99,1.37,.68,.405,.042,'#FFF2A6');
    b(side*1.83,.685,1.46,.18,.14,.18,'#FFF3AF');
  }
  b(0,1.81,1.54,2.16,.059,.155,'#FFF2BC');
  for(let i=-3;i<=3;i++)b(i*.487,2.584,0,.417,.045,.75,i%2?'#FFCE64':'#FFF2A6');
  return batch.mesh();
}

// 海侧悬臂、旋转座、司机舱和缆索。两组阶梯格构撑杆在缩小后仍能看清吊臂。
export function portCrane(box,x,z){
  const b=(i,y,k,w,h,d,c)=>box(x+i,y,z+k,w,h,d,c);
  b(0,0,0,2.16,.21,2.1,'#34464F');
  b(0,.21,0,2.05,.12,2.02,steel);
  for(const s of sides){
    for(const a of sides){
      b(s*.8,.33,a*.71,.36,.35,.38,shade);
      b(s*.8,.68,a*.71,.235,2.25,.24,'#187B89');
      b(s*.8,2.68,a*.71,.268,.26,.28,gold);
    }
    b(0,1.07,s*.71,1.65,.122,.095,'#17697A');
    b(s*.8,1.07,0,.096,.122,1.51,'#17697A');
    for(let j=0;j<7;j++)b(s*(.695-.201*j),1.19+j*.215,.78,.267,.223,.095,'#57B7AD');
  }
  b(0,2.93,0,2.08,.16,2,shade);
  b(0,3.09,0,1.61,.24,1.53,steel);
  b(0,3.33,0,2.14,.18,1.75,'#AC5C30');
  b(0,3.51,0,2.08,.38,1.7,orange);
  for(let j=-3;j<=3;j++)b(j*.279,3.58,.863,.142,.195,.078,j%2?gold:shade);
  b(-.48,3.89,0,.93,.76,1.46,frame);
  for(let i=-2;i<=2;i++)b(-.48,4.65,i*.265,.72,.095,.13,steel);
  b(.58,3.89,.29,.86,.21,1.05,gold);
  b(.58,4.1,.29,.82,.49,1,shade);
  for(const side of sides)b(.58+side*.177,4.16,.802,.29,.318,.055,'#87D7DF');
  b(.99,4.15,.3,.05,.35,.79,'#64A3B9');
  b(.58,4.59,.29,.94,.13,1.1,'#FFCD62');
  b(1.57,4.73,0,5.88,.24,.88,'#BF6633');
  b(1.57,4.97,0,5.88,.117,.88,gold);
  for(const side of sides){
    b(1.57,5.48,side*.35,5.88,.12,.14,'#FFCC62');
    for(let i=0;i<12;i++)b(-1.04+i*.477,5.087,side*.35,.116,.397,.128,orange);
  }
  b(-.68,5.12,0,.65,.61,.62,steel);
  b(-.68,5.73,0,.73,.102,.69,cream);
  b(3.73,4.48,0,.83,.25,.72,shade);
  for(const side of sides)b(3.73+side*.22,2.3,0,.058,2.19,.066,frame);
  b(3.73,2.19,0,.68,.24,.325,gold);
  b(3.73,2.01,0,.14,.19,.13,shade);
  b(3.82,1.91,0,.31,.11,.15,frame);
  b(3.96,2.02,0,.1,.13,.14,frame);
}

// 码头从岸线外伸，不侵入可走格。堤边系缆桩、黑黄防撞条、涟漪复用水体数据。
export function harborDocks(box,waterRects){
  for(const [cx,z,w,d] of waterRects){
    const edge=cx-w/2;
    box(edge-.055,0,z,.22,.13,d,'#526779');
    box(edge-.048,.13,z,.18,.048,d,'#B7BEB0');
    const count=Math.ceil(d/3);
    for(let i=0;i<count;i++){
      const at=z-d/2+(i+.5)*d/count;
      box(edge+.13,.011,at,.108,.032,1.5,'#C7F5E7');
      box(edge+.53,.012,at+.36,.6,.028,.072,'#91DFDA');
      box(edge+.84,.012,at-.64,.32,.024,.09,'#B1EDE1');
      box(edge+.06,.02,at,.34,.27,.45,shade);
      box(edge+.06,.29,at,.34,.065,.23,gold);
      for(let j=-1;j<=1;j++)box(edge-.23,.002,at+.22*j,.29,.015,.216,j?shade:gold);
    }
    const dockZ=z+.26*d;
    box(edge+1.56,.055,dockZ,3.12,.108,2.15,'#684C42');
    for(let i=0;i<10;i++)box(edge+.155+i*.31,.163,dockZ,.284,.09,2.08,i%3?'#B88551':'#CD9F66');
    for(const dx of [.28,2.96])for(const s of sides){
      box(edge+dx,0,dockZ+s*.96,.2,.46,.2,'#62483D');
      box(edge+dx,.46,dockZ+s*.96,.23,.075,.23,cream);
    }
  }
}

export function portFoam(box,waterRects){
  for(const [cx,z,w,d] of waterRects){
    const edge=cx-w/2, count=Math.max(2,Math.ceil(d/2.7));
    for(let i=0;i<count;i++){
      const at=z-d/2+(i+.5)*d/count;
      box(edge-.13,.016,at,.11,.032,Math.min(2.35,d/count*.9),'#C7F5E7');
      box(edge+.42,.013,at+.66,.72,.025,.11,'#91DFDA');
      box(edge+.7,.012,at-1.18,.42,.022,.09,'#B1EDE1');
    }
  }
}
