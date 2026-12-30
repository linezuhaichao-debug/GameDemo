// 《像素军团》V0.1：虚构兵种定义，手操和自动出征共用。
export const TYPES=['rifle','scout','guardian'];
export const UNIT_TYPES={
  rifle:{id:'INF',name:'轻装小队',hp:80,damage:12,interval:.8,speed:3.5,range:4.25,scale:.71,height:1.12,cost:{alloy:15,energy:5},trainSec:2},
  scout:{id:'LTN',name:'轻型装甲车',hp:150,damage:25,interval:1.2,speed:3.2,range:5.6,scale:1,height:1.04,cost:{alloy:30,energy:10},trainSec:4},
  guardian:{id:'HTN',name:'重型装甲车',hp:300,damage:55,interval:2.1,speed:2.1,range:6,scale:1.24,height:1.23,cost:{alloy:50,energy:15},trainSec:6}
};
export const BUILDINGS={
  hq:{name:'指挥中心',cost:{alloy:100,energy:50},seconds:8},
  workshop:{name:'合金工坊',cost:{alloy:40,energy:15},seconds:3},
  training:{name:'训练中心',cost:{alloy:35,energy:15},seconds:3}
};
export const ORDER=['HOME','DEPOT','BRIDGE','RAILYARD','PORT','NORTH'];
export const NODES={
  HOME:{id:'HOME',name:'临时前哨',mission:null,level:null,cap:0,reward:{alloy:0,energy:0},goal:'整备与建设',threshold:0,suggested:0,limit:0,multiplier:1},
  DEPOT:{id:'DEPOT',name:'林间物资站',mission:'M01',level:0,cap:6,reward:{alloy:100,energy:60},goal:'先占补给点，再夺回控制信标',threshold:350,suggested:60,limit:100,multiplier:.75},
  BRIDGE:{id:'BRIDGE',name:'环河桥镇',mission:'M02',level:1,cap:8,reward:{alloy:110,energy:55},goal:'选择一座桥渡河，夺回主控点',threshold:455,suggested:90,limit:130,multiplier:.9},
  RAILYARD:{id:'RAILYARD',name:'旧货场',mission:'A01',level:null,cap:8,reward:{alloy:80,energy:40},goal:'战力达到 450，夺回旧货场',threshold:450,suggested:10,limit:10,multiplier:1},
  PORT:{id:'PORT',name:'港湾指挥站',mission:'M03',level:2,cap:10,reward:{alloy:160,energy:80},goal:'先夺两座据点，再摧毁港口核心',threshold:620,suggested:115,limit:150,multiplier:1},
  NORTH:{id:'NORTH',name:'北部边境',mission:null,level:null,cap:0,reward:{alloy:0,energy:0},goal:'联盟区域预览',threshold:0,suggested:0,limit:0,multiplier:1}
};
export const RULES={version:'pixel-legion-0.1',autoPower:450,repairSec:3,capacity:60,production:20,supply:40,captureSec:2,combatCap:12,manualMs:2000,autoMs:10000,initial:{alloy:30,energy:20}};
export const INITIAL=['guardian','scout','scout','rifle','rifle','rifle'];
export function sumCost(types){return types.reduce((sum,type)=>({alloy:sum.alloy+UNIT_TYPES[type].cost.alloy,energy:sum.energy+UNIT_TYPES[type].cost.energy}),{alloy:0,energy:0});}
export function power(types){return Math.round(types.reduce((sum,type)=>{const u=UNIT_TYPES[type];return sum+u.hp*.2+u.damage/u.interval*2},0));}
export const QUALITY={auto:1,low:.74,high:1.18};
export const GUIDANCE={wait:5,FIRST_TARGET:'点击红色单位',FIRST_MOVE:'点击道路，向前推进',FIRST_CAPTURE:'点黄色旗标，清场后驻守 2 秒',FIRST_REINFORCE:'呼叫增援，临时加入 2 个单位',FIRST_WIN:'占领控制信标',BUILD_WORKSHOP:'修复合金工坊，恢复生产',BUILD_TRAINING:'修复训练中心，准备扩军',FIRST_TRAIN:'训练一支轻装小队和一辆轻型装甲车',OPEN_WORLD:'进入区域地图，收复环河桥镇',FIRST_AUTO:'前往旧货场，派遣战力 ≥ 450 的军团',HQ_LV2:'升级指挥中心，扩编到 10 个出战位',FINAL_WIN:'收复港湾，打通北境航线'};
