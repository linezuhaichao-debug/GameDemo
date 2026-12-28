// 全部空间量均以街区的世界单位表示；逻辑平面 X 向右，Z 向下。
export const SIZE = 64, N = 256, RES = N / SIZE, PLAYABLE = (N - 2) ** 2;
export const STEP = 1 / 60, ROUND = 150, BLOCK = 16, RADIUS = 3.45;
export const COLORS = ['#ffffff', '#199bff', '#ff8539', '#b265ff', '#21cd83'];
export const NAMES = ['', '蓝团团', '橘子糖', '紫芋球', '小青豆'];
export const HOMES = [[20, 44], [20, 20], [44, 20], [44, 44]];
export const FIRST = [[18.35,44],[18.35,36.4],[25.6,36.4],[25.6,42.6],[20,42.6]];
export const XP = [0, 0, 90, 275, 610, 1150, 1970, 3050, 4500];
export const UNLOCK = ['', '水果、饮料罐和纸箱', '自行车、长椅和垃圾桶', '树木、汽车和摊位', '房屋和商铺'];
// tier, score, xp, horizontal shadow radius, vertical shadow radius
export const GOODS = {
  apple:[1,40,10,.43,.42], can:[1,55,12,.38,.37], box:[1,65,14,.65,.64],
  bike:[2,125,25,1.06,.48], bench:[2,125,24,1.06,.54], bin:[2,100,22,.59,.59],
  tree:[3,225,38,1.15,1.06], car:[3,330,54,1.14,1.7], stall:[3,285,49,1.39,1.05],
  house:[4,620,94,2.37,1.98], shop:[4,800,120,2.42,1.98]
};
export const cell = (x,z) => Math.floor(z*RES)*N + Math.floor(x*RES);
export const cx = i => (i%N+.5)/RES, cz = i => ((i/N|0)+.5)/RES;
export const clip = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
export const sizeAt = level => 1 + (level - 1) * .235;
export const speedAt = level => 4.58 + .165 * (level-1);
export const d2 = (x,z,u,v) => (x-u)**2+(z-v)**2;
export function rng(seed) {
  return () => ((seed = (Math.imul(1664525, seed)+1013904223) >>> 0) / 4294967296);
}

// 对称的四个出生街区；商街与公园用不同的地面块和物品组合。
export function makeTown() {
  const random = rng(237); const items = [];
  const add = (kind,x,z,angle=0,variant=Math.floor(random()*3),scale=1) => {
    if(HOMES.some(([u,v])=>d2(x,z,u,v)<(RADIUS+.14)**2)) return;
    const [tier,value,xp] = GOODS[kind];
    items.push({kind,x,z,angle,variant,scale,tier,value,xp,cell:cell(x,z),taken:0});
  };
  const seedFood = ['apple','can','apple','box','apple','can','box','apple'];
  // 每个玩家都能沿同一尺度的初始路线起步，AI 不额外获得资源。
  for (const [x,z] of HOMES) {
    const k = x < SIZE/2 ? 1 : -1, j = z > SIZE/2 ? 1 : -1;
    const place = (kind,dx,dz,angle=0,s=1) => add(kind,x+dx*k,z+dz*j,angle,undefined,s);
    [[-.35,-6.35],[1.55,-6.28],[3.95,-6.42],[-.14,-4.7],[1.63,-4.45],[4,-4.66],[3.6,-2.84],[2.64,-3.37]].forEach(([a,b],i)=>place(seedFood[i],a,b,random()*.65-.32,1.09));
    place('house',7.12,-7.83,-.06); place('tree',7.91,-4.45); place('bench',7.06,-1.75);
    place('bike',5.95,.7,.06); place('bin',7.95,.9); place('tree',-.27,-8.15);
    place('apple',4.06,.28); place('box',3.94,-1.07,-.38); place('can',1.72,-8.24);
    place('can',.68,-5.47,.05,1.05);
    place('box',4,-8.05,.35); place('bin',6.22,-4); place('apple',7.87,-2.83);
  }
  for(let row=0;row<4;row++) for(let col=0;col<4;col++) {
    const x=col*BLOCK+8,z=row*BLOCK+8;
    if(!(col===1||col===2)||!(row===1||row===2)) {
      const type = (col+row*3)%4;
      const at = (kind,u,v,angle=0) => add(kind,x+u,z+v,angle);
      if (type!==2) {
        at(type===0?'house':'shop',-2.38,-2.38); at('tree',-4.15,1.28);
        at(type===3?'house':'stall',2.4,-2.4); at('tree',4.1,1.17);
        at('bench',2.07,3.96); at('bike',-3.15,4); at('bin',-.23,4.06);
        at('tree',.18,-3.83); at('can',.16,-1.98);
        for(let i=-2;i<=2;i++) at(seedFood[(i+3+type)%8],i*1.28,.72,random());
        for(let i=0;i<4;i++) at(seedFood[(i+type)%8],-1.97+i*1.28,2.25,random());
        at('can',4.23,3.42);
      } else {
        for (const u of [-4,0,4]) for (const v of [-3.9,3.9]) at('tree',u,v);
        at('stall',0,0); at('bike',-3,-.33); at('bench',3,.27,Math.PI/2); at('bin',3.49,1.85);
        for(let i=0;i<6;i++) {
          at(seedFood[i],-3.7+i*1.41,-2,random());
          if(i<5) at(seedFood[7-i],-3.9+i*1.4,2,random());
        }
      }
    }
    if(col>0) {
      add('car',x-8+.94,z-2.45,0); add('car',x-8-.94,z+2.66,Math.PI);
      for(let t=0;t<3;t++) add(t===1?'can':'apple',x-8+.84,z+1.2+1.3*t,.16);
      add('box',x-8-1.02,z-1.71,-.28); add('apple',x-8-.93,z-3.15);
    }
    if(row>0) {
      add('car',x-2.45,z-8-.95,-Math.PI/2); add('car',x+2.64,z-8+.95,Math.PI/2);
      for(let t=0;t<3;t++) add(t===1?'box':'apple',x-3.68+1.3*t,z-8+.97,.26);
      add('can',x+1.46,z-8-.88); add('apple',x+2.94,z-8-.88);
    }
    // 街口的果子串，让冒险进入十字路口也有收获。
    if(col>0 && row>0) for (let a=0;a<4;a++) add(a%2?'apple':'can',x-8+Math.sin(a*Math.PI/2)*1.05,z-8+Math.cos(a*Math.PI/2)*1.05);
  }
  return items;
}
