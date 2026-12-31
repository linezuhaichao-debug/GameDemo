// 项目设计评审 v0.4 指定的自有《像素战团》12 张地图。仅保留地形、部署与反击数据。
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
  const sites=[...players,...enemies,...capture.map(p=>['flag',p.x,p.z]),
    ...(level.waves ?? []).flatMap(w=>w.enemies)];
  for(let i=0;i<560;i++){
    const x=(rand()-.5)*(level.width+18), z=(rand()-.5)*(depth+23), h=.62+rand()*.63;
    if(Math.abs(x)<3.15 || (level.id===0&&Math.abs(z-6.7)<1.55) || (level.mapStyle==='river'&&Math.abs(z)<4.1))continue;
    if(blocks.some(b=>inside(x,z,b,.94*h)) || roads.some(r=>inside(x,z,r,.84)) || sites.some(s=>Math.hypot(s[1]-x,s[2]-z)<2.05))continue;
    if(level.trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.2*h))continue;
    tree(x,z,rand()<.075?'pink':rand()<.5?'fir':'oak',h);
  }
  return level;
}
const LEVELS = [prepare({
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

// Each formation is a line abreast. Keep reserve entry lanes clear of generated trees.
function line(x,z,types,vertical=false){
  const units={R:'rifle',S:'scout',G:'guardian'};
  return [...types].map((type,i)=>{
    const d=(i-(types.length-1)/2)*2;
    return [units[type],vertical?x:x+d,vertical?z+d:z];
  });
}
const wave=(delay,direction,...groups)=>({delay,direction,enemies:groups.flat()});
function mission(title,mission,mapStyle,start,depth,terrain,fields){
  const id=LEVELS.length;
  const operation={capture:'占领所有黄旗据点',defend:`占旗后击退 ${fields.waves?.length} 波反击`,siege:'占齐黄旗后摧毁总部'}[mission];
  const blocks=mapStyle!=='river'?[]:fields.brokenBridge
    ? [[-11,0,8.34,7.1],[6,0,18.34,7.1]]
    : [[-11,0,8.34,7.1],[0,0,6.34,7.1],[11,0,8.34,7.1]];
  LEVELS.push(prepare({id,number:String(id+1).padStart(2,'0'),title,mission,operation,mapStyle,terrain,
    width:28,depth,start:{x:0,z:start},players:squad(start),base:{x:0,z:4-depth/2},baseHp:2500,
    startingSupply:20,blocks,groves:[],...fields}));
}

// Chapter 2: take the intersections, cross a bottleneck, then sweep both yards.
mission('樱花街区','capture','town',15,50,'spring',{
  capture:[cp(-6,5,35),cp(6,-4,40),cp(-3,-14,30)],
  roads:[[0,20,5,30],[0,5,16,4],[-6,.5,4,9],[6,.5,4,9],[0,-4,24,4],[-3,-16,5,24],[1,-14,12,4]],
  enemies:[...line(-5,4,'RSR'),...line(4,3,'SRR'),...line(6,-5,'RGS'),...line(-3,-9,'SR'),...line(-3,-15,'SGR')],
  props:[['cafe',-6,11,3.5,3],['house',6,11,3.3,3],['station',0,0,4.6,2.6],['waterTower',10,1,1.6,1.6],
    ['house',-9,-10,3.4,3],['cafe',3,-10,3.5,3],['house',9,-14,3.5,3],['warehouse',7,-20,4.8,3.4]],
  groves:[[-4.6,14,'pink',1.25],[-5.5,16,'pink',1],[4.7,14,'pink',1.1],[5.5,16,'pink',1.2],[-10,6,'pink',1.2],[10,-5,'pink',1.25],[0,-8,'pink',1.1]],
  crossings:[[0,5],[-3,-4]],lamps:[[-3,12],[3,16],[-6,-9],[0,-12]]
});
mission('断桥沙洲','capture','river',16,54,'sand',{
  brokenBridge:true,startingSupply:30,capture:[cp(5,9,45),cp(-5,-8,40),cp(6,-17,45)],
  roads:[[0,21,5,24],[0,9,14,4],[-5,0,4.2,19],[5,6.5,4.2,5],[5,-6.5,4.2,5],[0,-9,16,4],[6,-16,4,14],[0,-17,16,4]],
  enemies:[...line(5,8,'RGR'),...line(-5,6,'RSSR'),...line(-5,-6,'RGR'),...line(4,-10,'RSR'),...line(5,-17,'SGGR')],
  props:[['waterTower',-4.8,14,1.6,1.6],['container',6,14,3.3,1.5],['tower',0,5.5,1.8,1.8],['station',-10,10,4,2.5],
    ['tower',0,-5.6,1.9,1.9],['bunker',0,-13,5,3.5],['warehouse',-8,-14,4.8,3.4],['container',10,-13,3,1.5]],
  crossings:[[-5,9],[6,-9]],lamps:[[-3,19],[3,12],[-8,-7],[9,-18]]
});
mission('暮色货场','capture','outpost',19,60,'autumn',{
  capture:[cp(-7,8,35),cp(7,8,35),cp(7,-9,40),cp(-7,-16,40)],
  roads:[[0,20,5,24],[0,8,18,4],[-7,-4,4,24],[7,-1,4,18],[0,-1,18,4],[0,-9,18,4],[0,-16,18,4],[0,-23,5,14]],
  enemies:[...line(0,10,'RSR'),...line(-7,6,'RGR'),...line(7,6,'SSR'),...line(0,-1,'SGS'),
    ...line(7,-9,'RGSR'),...line(-7,-8,'SGR'),...line(-7,-17,'RGGS')],
  props:[['warehouse',-7,15,5,3.5],['waterTower',5,16,1.7,1.7],['container',7,14,3.4,1.5],['warehouse',0,3.5,5,3.5],
    ['container',-2,-5,3.4,1.6],['container',2,-5,3.4,1.6],['tower',11,1,2,2],['tower',-11,-3,2,2],
    ['warehouse',0,-12.5,5,2.8],['crate',-11,-13,1.4,1.4],['warehouse',7,-21,5,3.6],['container',-7,-22,3.3,1.6]],
  crossings:[[0,8],[0,-16]],lamps:[[-3,17],[3,13],[-4,-8],[4,-2]]
});

// Chapter 3: graduated counterattacks from different compass points.
mission('松林哨站','defend','outpost',12,44,'pine',{
  capture:[cp(0,0,55)],roads:[[0,0,5.2,54],[0,0,34,5]],
  enemies:[...line(0,3,'RSR'),...line(0,-2,'SGR')],
  waves:[wave(4,'北侧',line(0,-12,'RSSR')),wave(4,'西侧',line(-12,0,'RSGSR',true)),
    wave(5,'东北两侧',line(0,-13,'SGGS'),line(12,0,'RSR',true))],
  props:[['tower',-5,7,2,2],['container',6,8,3.4,1.5],['warehouse',-8,-7,5,3.4],['tower',5,-6,2,2],['waterTower',10,10,1.6,1.6]],
  groves:[[-4.4,12,'fir',1.3],[4.7,11,'fir',1.28],[5.4,13,'fir',1.2],[-5,4.5,'fir',1.3],[4,4,'fir',1.15]],
  crossings:[[0,0]],lamps:[[-3,9],[3,14],[3,-10]]
});
mission('滨河防线','defend','river',17,50,'marsh',{
  capture:[cp(0,6.5,70)],roads:[[0,19,5,25],[0,6.5,32,4.5],[-5,0,4.2,14],[5,0,4.2,14],[0,-7,16,4],[0,-16,5,18]],
  enemies:[...line(0,8,'RSR'),...line(0,5,'RGS')],
  waves:[wave(3,'西桥',line(-5,-6,'SGS'),line(-5,-8,'RR')),wave(4,'东侧',line(12,9,'RSGSR',true)),
    wave(4,'双桥',line(-5,-6,'SGS'),line(5,-6,'SGS')),wave(5,'两翼',line(-12,8,'SGGS',true),line(12,8,'RGSR',true))],
  props:[['station',-7,13,4.5,2.5],['cafe',6,13,3.5,3],['tower',-10,-6,2,2],['warehouse',6,-13,5,3.4],['house',-7,-15,3.4,3]],
  crossings:[[0,6.5],[0,-7]],lamps:[[-3,10],[3,16],[-3,-11]]
});
mission('雪原枢纽','defend','outpost',13,46,'snow',{
  capture:[cp(0,0,85)],roads:[[0,0,6,56],[0,0,34,6],[-9,0,4,20],[9,0,4,20],[0,-10,22,4],[0,10,22,4]],
  enemies:[...line(0,4,'RSR'),...line(0,-1,'SGS')],
  waves:[wave(3,'南侧',line(0,12,'RSGSR')),wave(3,'北侧',line(0,-12,'SGS'),line(0,-14,'RRR')),
    wave(4,'东西两侧',line(-12,0,'SGS',true),line(12,0,'SGS',true)),
    wave(4,'南北两侧',line(0,-12,'SGGS'),line(0,12,'RGSR')),
    wave(5,'四面合围',line(0,-13,'SGG'),line(0,13,'SGS'),line(-12,0,'RS',true),line(12,0,'SG',true))],
  props:[['tower',-5,5,2,2],['tower',5,-5,2,2],['crate',5,5,1.4,1.4],['crate',-5,-5,1.4,1.4],
    ['container',-8,14,3.4,1.6],['warehouse',8,15,4.8,3.3],['warehouse',-8,-15,4.8,3.3],['waterTower',8,-14,1.6,1.6]],
  crossings:[[0,-10],[0,10]],lamps:[[-6,8],[6,-8]]
});

// Chapter 4: disable the shield before assaulting the stronghold.
mission('赤岩隘口','siege','outpost',18,60,'canyon',{
  startingSupply:30,baseHp:2800,capture:[cp(-7,5,40),cp(7,-7,40)],
  roads:[[0,20,5,22],[0,9,18,4],[-7,3,4,12],[0,-3,18,4],[7,-9,4,12],[0,-15,18,4],[0,-24,5,18]],
  enemies:[...line(0,10,'SGR'),...line(-7,4,'RGSR'),...line(0,-3,'SGS'),...line(7,-8,'RGGS'),
    ...line(1,-15,'SGSR'),...line(0,-20,'SGGGS')],
  props:[['tower',-5,14,2,2],['container',6,15,3.3,1.5],['bunker',0,3,6,6],['warehouse',8,3,5,3.5],['tower',-11,0,2,2],
    ['bunker',0,-9,6,6],['tower',-7,-9,2,2],['container',-6,-11,3.3,1.5],['tower',-6,-21,2,2],['tower',6,-21,2,2]],
  crossings:[[0,9],[0,-15]],lamps:[[-3,16],[3,12],[-4,-5],[4,-12]]
});
mission('寒川突袭','siege','river',20,64,'snow',{
  startingSupply:30,baseHp:3100,capture:[cp(5,10,30),cp(-5,-9,30),cp(6,-17,30)],
  roads:[[0,22,5,24],[0,10,16,4],[-5,0,4.2,20],[5,0,4.2,20],[0,-9,16,4],[6,-13,4,8],[-5,-13,4,8],[0,-17,16,4],[0,-26,5,18]],
  enemies:[...line(0,12,'SGS'),...line(5,7,'RGR'),...line(-5,6,'SSR'),...line(-5,-7,'SGGS'),...line(5,-6,'SGS'),
    ...line(-5,-16,'RGS'),...line(6,-16,'SGGS'),...line(0,-22,'SGGGS')],
  props:[['warehouse',-7,17,5,3.5],['tower',5,16,2,2],['waterTower',0,5.5,1.6,1.6],['tower',0,-5.5,2,2],
    ['bunker',0,-13,4.5,3.5],['tower',10,-11,2,2],['tower',-10,-11,2,2],['warehouse',-8,-24,5,3.5],['container',7,-24,3.4,1.5]],
  crossings:[[0,10],[0,-17]],lamps:[[-3,15],[3,18],[-3,-20],[3,-25]]
});
mission('钢铁王座','siege','outpost',23,74,'steel',{
  startingSupply:35,baseHp:3600,capture:[cp(-7,10,25),cp(7,4,25),cp(-7,-10,25),cp(7,-18,25)],
  roads:[[0,23,5,20],[0,13,18,4],[-7,-5,4,36],[7,-5,4,36],[0,0,18,4],[0,-12,18,4],[0,-23,18,4],[0,-32,5,18]],
  enemies:[...line(0,15,'SGSR'),...line(-7,9,'SGS'),...line(7,7,'RGGS'),...line(0,0,'SGGS'),
    ...line(-7,-8,'SGGS'),...line(7,-7,'SGS'),...line(0,-12,'GGG'),...line(7,-18,'SGGS'),
    ...line(-7,-20,'RGGS'),...line(0,-24,'SGGGS'),...line(0,-29,'SGGGS')],
  props:[['tower',-5,19,2,2],['tower',5,19,2,2],['warehouse',-9,23,5,3.5],['container',8,22,3.3,1.5],
    ['bunker',0,6,6,6],['bunker',0,-6,6,6],['bunker',0,-18,6,5],['tower',11,0,2,2],['tower',-11,0,2,2],
    ['tower',11,-13,2,2],['tower',-11,-13,2,2],['bunker',-8,-28,5,5],['bunker',8,-28,5,5]],
  crossings:[[0,13],[0,-23]],lamps:[[-3,21],[3,17],[-4,-15],[4,-10]]
});

// 16–21 仍以道路定义可见地形，门线、旗位和联络车窗口为独立目标。
const gate=(type,x,z,width=4)=>({id:'gate-'+type,type,x,z,width,name:type==='power'?'火力 ×2':'增援 +2'});
const pair=(z,swap=false,x=3.6)=>[gate(swap?'power':'army',-x,z),gate(swap?'army':'power',x,z)];
const shed=(x,z)=>['warehouse',x,z,4.9,3.36],box=(x,z)=>['container',x,z,3.36,1.48];
const watch=(x,z)=>['tower',x,z,1.9,1.9],fort=(x,z,w=4,d=4)=>['bunker',x,z,w,d];
const fork=z=>[[0,z+12,5,18],[0,z+4,11.4,3.9],[-3.6,z,4.2,10],[3.6,z,4.2,10],[0,z-4,11.4,4],[0,z-15,5,21]];
mission('援军到站','capture','town',14,48,'spring',{
  rail:1,gates:[gate('army',0,7,5.5)],capture:[cp(0,-14,0)],
  roads:[[0,0,5.6,60],[0,-6,27,4],[-6,-11,4,12],[0,-14,16,4]],
  enemies:[...line(0,-1,'RSR'),...line(-1,-7,'SGSR'),...line(1,-14,'RSGGR')],
  props:[['station',-6,4.4,4.5,2.44],box(-6,10),box(5.6,12),watch(5.3,3.4),shed(6,-1),shed(-6,-10),watch(5.2,-11),box(6,-18)]
});
mission('岔路抉择','capture','town',15,50,'autumn',{
  gates:pair(6),capture:[cp(0,-15,0)],roads:[...fork(6),[0,-9,24,4]],
  enemies:[...line(0,-2,'RSGSR'),...line(1,-8,'SGGR'),...line(0,-15,'RGGSR')],
  props:[shed(-7,14),box(6,13),['crate',0,6,1.3,2.6],box(-8,6),box(8,6),shed(-6,-4),shed(6,-4),watch(-4.3,-13),watch(4.3,-13)]
});
mission('最后一道门','capture','outpost',19,58,'canyon',{
  gates:pair(-1,true),capture:[cp(0,-19,0)],roads:[...fork(-1),[0,20,5,16],[0,-12,22,4]],
  enemies:[...line(0,12,'RSGSR'),...line(0,8,'SGS'),...line(0,-9,'SGGSR'),...line(0,-18,'SGGGS')],
  props:[watch(-5,15),watch(5,15),fort(-6,8),fort(6,8),watch(0,-1),box(-8,-5),box(8,-5),fort(-6,-16),fort(6,-16)]
});
mission('双桥截援','capture','river',18,58,'marsh',{
  gates:[gate('power',5,1)],capture:[cp(-5,9,40),cp(0,-19,0)],
  roads:[[0,21,5,24],[0,9,14,4],[-5,0,4.2,19],[5,0,4.2,19],[0,-9,16,4],[0,-19,5,20]],
  enemies:[...line(-5,6,'RSR'),...line(5,6,'RSR'),...line(-5,-6,'SGR'),...line(5,-6,'SGR'),...line(0,-15,'RGGSR'),...line(0,-20,'SGS')],
  props:[box(-6,15),shed(7,15),watch(0,5.6),watch(0,-5.6),shed(-7,-14),shed(7,-14),box(6,-21)],
  radio:{x:0,z:-10.5,road:'北路',reinforce:line(0,-22,'SR')}
});
mission('雪线回防','defend','outpost',18,54,'snow',{
  gates:pair(11),capture:[cp(0,0,40)],roads:[...fork(11),[0,0,32,5],[0,-15,5,25]],
  enemies:[...line(0,3,'SGSR'),...line(0,-2,'RGR')],
  waves:[wave(4,'北侧',line(0,-13,'RSGSR')),wave(5,'东侧',line(12,0,'SGGSR',true)),
    wave(4,'北西两侧',line(0,-14,'SGGS'),line(-12,0,'RSGS',true))],
  props:[watch(0,11),box(7,16),box(-7,16),watch(-5,5),watch(5,5),shed(-8,-6),shed(8,-6)],
  radio:{x:-7.4,z:0,road:'西路',reinforce:line(-12,0,'SR',true)}
});
mission('断援破城','siege','outpost',21,68,'steel',{
  gates:pair(1,true),capture:[cp(-4,11,40),cp(4,-11,40)],
  roads:[...fork(1),[0,11,16,4],[-4,8,4,8],[0,-11,16,4],[4,-7,4,10],[0,-25,5.5,20],[0,-21,25,4]],
  enemies:[...line(0,15,'SGSR'),...line(-4,10,'RGSR'),...line(0,-6,'SGGS'),...line(4,-12,'RGSRS'),
    ...line(0,-18,'GSGS'),...line(0,-25,'SGGGS')],
  props:[shed(-7,19),box(7,18),watch(5,7),watch(0,1),fort(-7,-6),box(8,-5),fort(-6,-15),watch(6,-16),fort(6,-26),fort(-6,-26)],
  radio:{x:3,z:-17,road:'东路',reinforce:line(11,-21,'SR',true)}
});

export const CHAPTERS=[
  ['集结','穿门扩军，突破雪线，攻克堡垒后解锁前哨基地。'],
  ['突袭','直接摧毁红方总部。沿途黄旗可补兵。'],
  ['夺旗','占齐所有黄旗即可获胜，顺序由你决定。'],
  ['坚守','占旗后击退反击。敌军独占旗圈满 5 秒即失守。'],
  ['破城','占齐据点解除护盾，再摧毁红方总部。'],
  ['突围','穿门补兵或强化火力，最后夺下终点旗。'],
  ['断援破城','集火联络车可阻止来援，完成本关主目标即胜。']
];
export const num=n=>String(n).padStart(2,'0');
const hints=['补给旗可跳过，直取总部','两桥任选，过河攻总部','绕过碉堡，两翼可通',
  '占齐三旗，顺序不限','东桥已断，走西桥','绕过仓库，占齐四旗',
  '占旗后守住三波反击','守住桥头，击退四波','守住中心，击退五波',
  '两旗解除保护','渡河占齐三旗','四旗解除王座保护',
  '穿门增援，夺下终点旗','选门后占领街口','突破重装守军，拿下山口',
  '左桥补给，右桥加火力','占旗守三波，留意西侧','先夺两旗，再攻总部'];
const strength=[.69,.61,.50,.59,.54,.49,.58,.54,.46,.5,.45,.38,.72,.67,.61,.55,.49,.45];
const par=[27,36,48,33,40,49,43,58,66,54,68,88,26,34,43,36,50,58];
// 关内编号只负责查找战场和存档。地图、编队、战中及结算共用大关和小关编号。
export const CHAPTER_IDS=CHAPTERS.slice(1).map((_,i)=>'C'+(i+4));
export const chapterNo=no=>4+Math.floor((no-4)/3);
export const stageId=no=>'F'+num(no);
export const stageLabel=no=>chapterNo(no)+'-'+((no-4)%3+1);
export const chapterTitle=major=>CHAPTERS[major-3][0];
export const chapterStart=major=>4+(major-4)*3;
const stages=LEVELS.map((raw,i)=>{
  const no=i+4,id='F'+num(no),kind=raw.mission??'raid',base=kind==='raid'||kind==='siege';
  const title=no===6?'敌军前哨基地':raw.title;
  const def={id,no,name:title,level:100+no,mission:stageLabel(no),major:chapterNo(no),kind,goal:hints[i],cap:no<=6?8:10,
    threshold:no<7?394:no<13?455:500,limit:Math.max(125,par[i]*2),suggested:par[i],multiplier:strength[i],
    reward:no%3?{alloy:15,energy:5}:{alloy:30,energy:10},waves:raw.waves?.length??0};
  const capture=raw.capture.map((p,j)=>{
    const supply=kind==='raid'||no===19&&!j;
    const name=supply?(raw.capture.length===1||no===19?'可选补给':(p.z< -10?'北':p.x<0?'西':'东')+'侧补给'):
      kind==='defend'?'防守旗':no===19?'主控点':raw.capture.length===1?'终点旗':(j+1)+' 号旗';
    return {...p,id:'flag-'+j,name,kind:supply?'supply':'main',value:p.value?40:0};
  });
  const river=raw.mapStyle==='river',rail=no===4?6.7:raw.rail;
  const water=river?(raw.brokenBridge?[[-20,0,26,7.1],[15,0,36,7.1]]:[[-20,0,26,7.1],[0,0,6,7.1],[20,0,26,7.1]]):[];
  const props=base?raw.props:[...raw.props,shed(raw.base.x,raw.base.z)];
  const opaque=props.map(([,x,z,w,d])=>[x,z,w,d]);
  if(rail)opaque.push([-13.48,rail,20,1.48]);
  const players=[...raw.players,['rifle',-1.1,raw.start.z+5.25],['rifle',1.1,raw.start.z+5.25]];
  const trees=raw.trees.map((t,j)=>({...t,t:raw.terrain==='snow'?'snow':raw.terrain==='pine'?'fir':
    raw.terrain==='spring'&&j%3===0?'pink':raw.terrain==='autumn'&&j%2===0?'amber':t.t}));
  return {...raw,id:def.level,title,number:def.mission,missionDef:def,nodeId:id,front:true,startingSupply:0,
    hasBase:base,baseHp:base?(no<7?[860,1080,1360][i]:[1560,1800,2200][no-13]??2000):0,
    water,bridgeXs:river?(raw.brokenBridge?[-5]:[-5,5]):null,bridgeWidth:4,riverWidth:7.1,
    players,rail,opaque,props,blocks:[...raw.blocks,...opaque],trees,capture,gates:raw.gates??[],
    guardLeash:7.2,aggroRadius:6.05};
});
export const FRONT=Object.fromEntries(stages.map(l=>[l.nodeId,l.missionDef]));
export const frontLevel=id=>stages[FRONT[id].no-4];
export const frontNext=s=>4+(s.frontStars?.length??0);
export const slots=g=>Math.floor((12-g.originalCount-g.temporaryUnitCount)/2);
export const unlockedHQ=g=>g.level.hasBase&&g.captures.every(c=>c.kind==='supply'||c.captured);


export function chapterStatus(s,major){
  const start=chapterStart(major),next=frontNext(s);
  const passed=Math.max(0,Math.min(3,next-start));
  return {start,passed,locked:!s.nodes.BRIDGE.cleared||next<start,done:passed===3,
    stage:FRONT[stageId(passed===3?start:next<start?start:next)]};
}
