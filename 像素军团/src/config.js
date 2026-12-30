import { UNIT_TYPES, NODES } from './rules.js';
export { UNIT_TYPES };
export const GRID_CELL = .42;

// +Z 朝近端。这里给的是模板，实际兵种和实例编号由出征快照决定。
const wedge = z => [
  ['guardian', 0, z],
  ['scout', -1.9, z + 1.2], ['scout', 1.9, z + 1.2],
  ['rifle', -3.25, z + 2.7], ['rifle', 0, z + 3.1], ['rifle', 3.25, z + 2.7],
  ['rifle', -1.65, z + 5.05], ['scout', 1.65, z + 5.05],
  ['rifle', -3.2, z + 6.6], ['rifle', 3.2, z + 6.6]
];
const point = (id, name, kind, x, z, radius) => ({
  id, name, kind, x, z, radius, value:kind === 'beacon' ? 0 : 40,
  progress:0, captured:false, contested:false
});
const warehouse = (x,z) => ['warehouse',x,z,4.9,3.36];
const container = (x,z) => ['container',x,z,3.32,1.48];
const house = (x,z) => ['house',x,z,3.32,2.99];
const cafe = (x,z) => ['cafe',x,z,3.5,2.86];
const station = (x,z) => ['station',x,z,4.5,2.44];
const crate = (x,z) => ['crate',x,z,1.32,1.22];
const tank = (x,z) => ['waterTower',x,z,1.6,1.6];
const inside = (x,z,r,pad) => Math.abs(x-r[0]) < r[2]/2+pad && Math.abs(z-r[1]) < r[3]/2+pad;

// 岸线分段 [起始 z, 结束 z, 靠陆地的 x]。渲染和寻路复用同一组矩形，
// 两座桥的可走区也直接由桥的中心与桥宽反推，水体只挡移动，不进 opaque。
function prepare(level) {
  const node = NODES[level.nodeId];
  const {name:title,goal:operation,multiplier,suggested,limit,mission} = node;
  Object.assign(level, {title, operation, multiplier, suggested, limit, number:mission.slice(1),
    startingSupply:0, players:wedge(level.start.z), hasBase:level.baseHp>0});
  const seaOuter = 36;
  level.water = (level.coast ?? []).map(([from,to,edge]) => [(edge+seaOuter)/2,(from+to)/2,seaOuter-edge,to-from]);
  if (level.bridgeXs) {
    const [left,right] = level.bridgeXs, half = level.bridgeWidth/2;
    for (const [a,b] of [[-36,left-half],[left+half,right-half],[right+half,36]]) {
      level.water.push([(a+b)/2,0,b-a,level.riverWidth]);
    }
  }
  // 车头以 -3.48 为原点，车身 3.5，后接五节 3.3 的货运车厢。
  level.opaque = level.props.map(([,x,z,w,d])=>[x,z,w,d]);
  if (level.rail) level.opaque.push([-13.48,level.rail,20,1.48]);
  level.blocks = [...level.water, ...level.opaque];
  if (level.hasBase) level.blocks.push([level.base.x,level.base.z,4.7,3.55]);
  for (const [x,z] of level.cranes ?? []) level.blocks.push([x,z,2.2,2.15]);

  let seed = 19421 + level.id * 137;
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const trees = level.trees = [];
  const plant = (x,z,t,h) => {
    trees.push({x,z,t,h});
    // 只让树干占位，不让树冠阻断火力。
    if (Math.abs(x)<level.width/2 && Math.abs(z)<level.depth/2) level.blocks.push([x,z,.47*h,.47*h]);
  };
  for (const tree of level.groves) plant(...tree);
  const sites = [...level.players,...level.enemies];
  for (let i=0;i<570;i++) {
    const x=(rand()-.5)*(level.width+16), z=(rand()-.5)*(level.depth+20), h=.64+rand()*.55;
    if (Math.abs(x)<3.55 || (level.rail && Math.abs(z-level.rail)<1.6)) continue;
    if (level.id===2 && x>-7 && z>-50 && z<55) continue;
    if (level.roads.some(r=>inside(x,z,r,.85)) || level.blocks.some(r=>inside(x,z,r,1.15*h))) continue;
    if (level.capture.some(p=>Math.hypot(p.x-x,p.z-z)<p.radius+1.45)) continue;
    if (sites.some(s=>Math.hypot(s[1]-x,s[2]-z)<2.1)) continue;
    if (trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.28*h)) continue;
    plant(x,z,rand()<.08?'pink':rand()<.49?'fir':'oak',h);
  }
  return level;
}

const landmark = {x:-5.8,z:-36.4};
const depot = {
  id:0, nodeId:'DEPOT', subtitle:'铁路边的蓝顶仓库', mapStyle:'town',
  width:24, depth:88, start:{x:0,z:34}, base:{x:0,z:-38}, baseHp:0, landmark,
  enemies:[['scout',.35,24.8],['rifle',-1.8,25.5],['rifle',-1.8,-31.2],['rifle',1.9,-32.4]],
  capture:[point('depot-supply','补给点','supply',-2.6,15.3,2.7),point('depot-beacon','物资站信标','beacon',0,-36.1,2.8)],
  rail:29.6, coast:[[-90,-26,7.5],[-26,-19,10.5]],
  roads:[[0,11,5.25,92],[0,15.3,32,4.1],[0,-1.9,21,3.5],[0,-18.6,26,3.6],[-1.8,-35,16.6,5.35],[-9.5,-10,3.2,50]],
  props:[
    station(-6.2,26.6), warehouse(-5.85,21.35), cafe(5.4,24.6), container(5.25,32.55), crate(7.8,33.36),
    house(-6.65,38.8), tank(-8.15,34.35), warehouse(6.8,39), house(5.3,11.15), tank(-7.45,10.9),
    warehouse(-5.48,6.2), crate(-4.4,3.15), house(5.8,3.35), warehouse(6.2,-6.3), cafe(-5.47,-7.6),
    container(5.25,-11), warehouse(-5.7,-14.35), station(5.6,-22.2), container(-5.6,-23.25),
    warehouse(landmark.x,landmark.z), crate(-7.7,-33.6), tank(-8.3,-39.7), house(4.8,-39.9)
  ],
  groves:[[-4.95,33.27,'pink',1.18],[-6.65,34.8,'fir',1.13],[-4.84,36.7,'oak',.95],[5.82,35.78,'pink',1.18],
    [4.83,27.47,'pink',1.13],[7.1,27.33,'fir',1.09],[-4.55,24.1,'oak',.93],[4.1,20.7,'fir',1.1],
    [-6.75,18.2,'pink',1],[4.55,7.8,'pink',1.16],[-4.3,-4.65,'fir',.95],[4.9,-15.1,'pink',1.16],
    [-4.8,-27.3,'pink',1.25],[4.65,-31.5,'fir',1.17],[-4.27,-40.37,'pink',1.1]]
};

const bridge = {
  id:1, nodeId:'BRIDGE', subtitle:'双桥渡口', mapStyle:'river',
  width:28, depth:116, start:{x:0,z:48}, base:{x:5.2,z:-53.6}, baseHp:0,
  bridgeXs:[-5.2,5.2], bridgeWidth:4.2, riverWidth:9.6,
  enemies:[['scout',.52,38.6],['rifle',-1.7,39.5],['rifle',-5.6,8.7],['scout',4.8,-7.9],['rifle',3.55,-46.7],['guardian',5.76,-45.5]],
  capture:[point('bridge-supply','桥头补给','supply',-5.2,13.2,2.65),point('bridge-main','桥镇主控点','main',5.2,-51.7,2.9)],
  roads:[[0,39,5.15,52],[0,30,26,3.85],[0,13,15.4,4.6],[-5.2,0,4.2,26],[5.2,0,4.2,26],[0,-13,15.4,4.6],
    [0,-31.5,5.1,37],[0,-26,27,3.75],[0,-39,22,3.8],[5.2,-45,4.4,12],[3,-51.7,15,5.6]],
  props:[cafe(-5.46,44.8),house(5.8,43.1),tank(-7.55,37.65),station(-5.94,34.25),warehouse(6.25,35.35),
    house(-5.3,24.45),cafe(5.37,22.4),tank(9.7,16.85),house(-9.64,12.6),cafe(9.64,9.5),tank(.12,7.5),
    station(-10.14,-10.7),house(9.73,-10.15),house(-5.15,-18.2),cafe(5.44,-20.4),warehouse(-6.7,-31.2),
    station(6.19,-34.4),house(-5.65,-42.95),tank(9.31,-42.35),cafe(-.97,-47.06),warehouse(5.75,-56.72)],
  groves:[[-4.7,48.5,'pink',1.12],[4.5,47.1,'fir',1.1],[-4.7,39,'oak',1.1],[4.3,26.1,'pink',1.1],
    [-8.87,6.85,'pink',1.2],[8.83,-6.3,'fir',1.25],[.12,-7,'pink',1.2],[-5.03,-22,'fir',1.1],
    [4.72,-30,'pink',1.1],[-4,-35.45,'oak',1.03],[9.65,-49.05,'pink',1.2]]
};

const port = {
  id:2, nodeId:'PORT', subtitle:'双据点 · 最终核心', mapStyle:'harbor',
  width:34, depth:132, start:{x:0,z:57}, base:{x:0,z:-54}, baseHp:900,
  coast:[[-90,-57,9],[-57,-40,6.7],[-40,-23,9.4],[-23,15,12.5],[15,34,7.4],[34,67,6.45],[67,90,9.4]],
  cranes:[[5.12,52.1],[6.1,22],[11.08,-3.2],[7.98,-30.3],[5.35,-49.2]], rail:29.2,
  enemies:[['rifle',-2.2,46.8],['rifle',-.2,48],['scout',2.2,46.5],
    ['guardian',-8.1,12.8],['rifle',-6.6,10.8],['scout',-9.5,7.3],
    ['scout',8.1,-13.6],['rifle',6.5,-11.5],['scout',9.5,-8.7],
    ['guardian',-1.6,-41.2],['rifle',2.2,-43]],
  capture:[point('port-relay-west','西港据点','relay',-7.5,5.5,2.8),point('port-relay-east','东港据点','relay',7.5,-7.5,2.8)],
  roads:[[0,40,5.65,54],[-3.7,37.6,16.3,4.25],[0,13,19.6,4.25],[-7.5,-.5,5.3,27],
    [7.5,-.5,5.3,27],[0,-14.5,19.6,4.2],[0,-34,5.65,39],[-2.2,-29.75,19,4.05],[0,-49.65,10.4,6.3]],
  props:[warehouse(-6.05,55.15),container(-5.57,50.52),crate(-7.46,48.63),container(-5.7,43.74),
    warehouse(-6.13,32.66),station(-6.18,26.41),container(-5.48,19.92),crate(-6.36,18.45),
    warehouse(-13.17,5.7),container(1.35,6.45),['bunker',0,0,5.22,6],container(-1.19,-6.05),
    warehouse(-6.16,-19.45),container(5.84,-22),container(-5.92,-25.35),house(-5.65,-35.6),
    container(5.8,-37.45),container(-5.74,-43.7),tank(-6.33,-51.35),warehouse(-5.93,-57.3)],
  groves:[[-4.84,59.1,'fir',1.15],[-4.8,40.9,'pink',1.1],[-12.7,1.6,'oak',1.05],[-4.42,-23.03,'pink',1.14],
    [-5.18,-39.72,'fir',1.15],[-7.04,-47.36,'oak',1.05],[4.3,-57.2,'fir',1.04]]
};

export const LEVELS = [prepare(depot),prepare(bridge),prepare(port)];
