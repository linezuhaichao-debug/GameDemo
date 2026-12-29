export const GRID_CELL = .42;
export const UNIT_TYPES = {
  rifle: { name: '步兵', hp: 58, speed: 2.6, range: 4.65, interval: .87, damage: 8, cost: 10, scale: .71, height: 1.12 },
  scout: { name: '轻型坦克', hp: 130, speed: 2.52, range: 5.8, interval: 1.08, damage: 16, cost: 30, scale: 1, height: 1.04 },
  guardian: { name: '重型坦克', hp: 245, speed: 1.7, range: 6.35, interval: 1.9, damage: 39, cost: 50, scale: 1.24, height: 1.23 }
};

const squad = z => [ ['guardian', -.12,z], ['scout',-1.94,z+1.23], ['scout',1.8,z+1.56],
  ['rifle', -2.96,z+.04], ['rifle', 2.84,z-.06], ['rifle',-1.38,z+2.99], ['rifle',.12,z+2.42], ['rifle',1.64,z+3.16] ];
const cp = (x,z,value) => ({x,z,radius:2.28,value});

// Rectangles in ground coordinates: centre x/z and full width/depth.
// Colliders originate here, not in the renderer. The same data drives scenery and navigation.
function prepare(level) {
  const {base,props,roads,depth,blocks,players,enemies,capture}=level;
  blocks.push([base.x,base.z,4.7,3.55]);
  for(const [,x,z,w,d] of props) blocks.push([x,z,w,d]);
  level.trees=[];
  let state=10923+level.id*37;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function tree(x,z,t,h){
    level.trees.push({x,z,t,h});
    if(Math.abs(x)<level.width*.5 && Math.abs(z)<depth*.5) blocks.push([x,z,.59*h,.59*h]);
  }
  for(const item of level.groves) tree(...item);
  const inside = (x,z,rect,pad)=>Math.abs(x-rect[0])<rect[2]/2+pad && Math.abs(z-rect[1])<rect[3]/2+pad;
  const sites=[...players,...enemies,...capture.map(p=>['flag',p.x,p.z])];
  for(let i=0;i<560;i++){
    const x=(rand()-.5)*(level.width+18), z=(rand()-.5)*(depth+23), h=.62+rand()*.63;
    if(Math.abs(x)<3.15 || (level.id===0&&Math.abs(z-6.7)<1.55) || (level.id===1&&Math.abs(z)<4.1))continue;
    if(blocks.some(b=>inside(x,z,b,.94*h)) || roads.some(r=>inside(x,z,r,.84)) || sites.some(s=>Math.hypot(s[1]-x,s[2]-z)<2.05))continue;
    if(level.trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.2*h))continue;
    tree(x,z,rand()<.075?'pink':rand()<.5?'fir':'oak',h);
  }
  return level;
}
export const LEVELS = [prepare({
  id:0, number:'01', title:'铁路小镇', subtitle:'铁路货场', operation:'摧毁敌方指挥中心', mapStyle:'town',
  width:22,depth:42,start:{x:0,z:10.85},base:{x:-.25,z:-16.9},startingSupply:20,
  players:squad(10.85),
  enemies:[['scout',.35,2.1],['rifle',-1.56,2.9],['rifle',1.92,3.22],['rifle',-.84,.66],
    ['guardian',-2,-7.2],['rifle',-3.85,-6.65],['scout',1.56,-8.32],['rifle',1.15,-6.6],['rifle',3.3,-11.65],['scout',-1.1,-13]],
  capture:[cp(-3.32,-2.36,40)],
  roads:[[0,1.5,5.25,69],[0,-2.4,46,3.85],[8,-9.6,3.6,12.4],[-6.3,-12,12,3.6]],
  blocks:[[-9,6.7,11,1.5]],
  props:[['station',-6.35,3.72,4.5,2.44],['house',5.65,-5.95,3.32,2.99],['cafe',5.95,1.93,3.5,2.86],
    ['container',5.3,9.52,3.32,1.48],['crate',7.9,10.36,1.32,1.22],['warehouse',-7.5,-7.45,4.9,3.36],['house',-6.38,15.78,3.5,3],
    ['container',-6.5,-17.5,3.55,1.55],['tower',5.39,-15.58,2,2],['waterTower',-9.25,11.3,1.6,1.6],['warehouse',10,14.4,4.2,3.6]],
  groves:[[-4.7,10.42,'pink',1.17],[-6.35,11.88,'fir',1.1],[-4.4,13.4,'oak',1.1],[4.3,13.58,'fir',1.02],[5.3,14.89,'pink',1.25],
    [4.76,4.65,'pink',1.04],[7.34,4.29,'fir',1.12],[-4.9,.54,'oak',1.02],[-4.37,-5.72,'fir',.8],[3.91,-8.98,'pink',.92]]
}),prepare({
  id:1,number:'02',title:'河流大桥',subtitle:'双桥渡口',operation:'渡河摧毁指挥中心',mapStyle:'river',
  width:24,depth:48,start:{x:0,z:12.45},base:{x:.1,z:-20},startingSupply:20,
  players:squad(12.45),
  enemies:[['scout',-3.6,4.52],['rifle',-5.22,5.42],['rifle',-2.33,5.18],['scout',4.55,4.35],['rifle',5.6,5.75],
    ['scout',-5.23,-4.71],['rifle',-3.67,-4.54],['guardian',4.3,-6.6],['rifle',6.15,-6.28],['rifle',3.2,-4.9],
    ['guardian',1.7,-13.6],['rifle',-1.9,-12.1],['scout',-2.43,-14.33],['rifle',-.5,-15.72]],
  capture:[cp(-5,7.85,35),cp(5,-9.08,55)],
  roads:[[0,21,4.85,26],[0,8.7,14.1,3.94],[-5,0,4.2,17.4],[5,0,4.2,17.4],[0,-8.9,14.1,3.94],[0,-20,4.85,22.2]],
  blocks:[[-10,0,6.34,7.1],[0,0,6.34,7.1],[10,0,6.34,7.1]],
  props:[['cafe',-6.41,13.7,3.88,2.7],['house',6.28,15.3,3.3,2.73],['tower',-.04,5.44,1.86,1.8],['container',-5.83,-13.2,3.6,1.6],
    ['waterTower',8.66,6.56,1.76,1.76],['station',7.21,-14.32,4.36,2.86],['tower',-5.58,-18.54,1.9,1.9]],
  groves:[[-4.1,12.3,'pink',.95],[4.2,12.95,'fir',1.12],[6.24,11.83,'oak',1.05],[8.55,-4.8,'pink',1.24],[-8.23,-5,'fir',1.13],[.12,-5.4,'pink',1.15]]
}),prepare({
  id:2,number:'03',title:'前哨基地',subtitle:'山地要塞',operation:'突破前哨摧毁指挥中心',mapStyle:'outpost',
  width:26,depth:58,start:{x:0,z:16.5},base:{x:0,z:-24.2},startingSupply:30,
  players:squad(16.5),
  enemies:[['guardian',-2,8.15],['scout',1.36,7.78],['rifle',-.27,9.14],['rifle',3.03,8.7],
    ['guardian',-5.01,1.42],['scout',-7.21,.2],['rifle',-4.1,-.55],['rifle',-6.8,2.54],
    ['guardian',4.75,.9],['rifle',6.26,1.55],['scout',5.7,-1.62],['rifle',3.64,-2.35],
    ['guardian',-1.05,-10.65],['guardian',2.45,-11.17],['rifle',.62,-9.33],['scout',-3.04,-9.57],
    ['guardian',-2.12,-18.79],['scout',.33,-18.33],['rifle',-3.7,-17.71],['scout',3,-17.6],['rifle',1.94,-19.8]],
  capture:[cp(-5.64,4.25,45),cp(5.78,4.25,45),cp(0,-12.6,65)],
  roads:[[0,19.5,5.24,28],[0,5.41,16.3,3.88],[-6,0,4.4,11],[6,0,4.4,11],[0,-5.68,16.3,3.92],[0,-21.5,5.24,31.8]],
  blocks:[],
  props:[['bunker',0,-.05,5.22,6],['tower',-4.92,12.67,1.86,1.83],['container',6.7,10.98,3.44,1.56],['warehouse',-7.93,17.59,4.6,3.6],['bunker',8.43,-11.15,4,4],
    ['warehouse',-6.7,-12.1,4.9,3.4],['tower',-5.17,-20.3,1.8,1.8],['tower',5.17,-20.3,1.8,1.8],['container',6.5,-25.1,3.2,1.54],['container',-6.6,-24.25,3.39,1.55]],
  groves:[[-4.82,17.83,'oak',1.27],[-4.52,15.3,'pink',.93],[4.49,15.2,'fir',1.03],[6.45,14.5,'fir',1.28],[-9.74,2.1,'pink',1.25],[-3.97,-15.42,'fir',1.2]]
})];
