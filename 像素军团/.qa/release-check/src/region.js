import * as T from 'three';
import { Batch, grove } from './voxel.js';
import { ORDER, RULES } from './rules.js';

// 斜向的航道贯穿六岛。u/v 是沿镜头水平和纵深的米数；岛上建筑仍按
// 世界 X/Z 排列。道路折向岛内的车站，不从建筑或 HUD 标签底下穿过。
const YAW = .29, PITCH = .882;
const C = Math.cos(YAW), S = Math.sin(YAW), SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const world = (u, v) => ({x: C*u + S*v, z: C*v - S*u});
const clamp = (x, min=0, max=1) => Math.max(min, Math.min(max, x));
const smooth = x => x*x*(3-2*x);
const SEA = -1.05, ROAD = .125;
const SIDES = [-1, 1];
const INK = '#1D344A', NAVY = '#25405D', STEEL = '#667C8E', SILVER = '#B1C3C2';
const PAPER = '#FFF4D6', CREAM = '#F2DFB8', GOLD = '#FFB435', ORANGE = '#F0792D';
const GLASS = '#66CDDE', ICE = '#B4F4F7', BLUE = '#287CCA', SKY = '#399FE2';
const RED = '#DD5543', MINT = '#4BAB9D';
const TEAM = { blue: 0x31baff, red: 0xec6253, gray: 0xb1c4cb, preview: 0xffd277 };
const EMPTY = {};
const rng = seed => () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);

// 从远到近每行记录左右两条岸线（半米一个台阶）。中央半岛与公路相接；
// 林间物资站呈月牙形，桥镇分成两岸；平直混凝土码头与砂岩海岸不同。
const ISLES = [
  // 设施位置、车站横向位置、表土颜色、海岸线、旗杆位置
  [ 3.55, 11.93,  1.05, 0x82ad5d, [-2,3,-4,5,-5,6,-5,7,-6,7,-6,7,-6,6,-6,6,-6,5,-5,5,-4,4,-2,2], [1.87,.93]],
  [-3.82,  7.22, -1.27, 0x78a952, [-4,0,-6,3,-7,4,-7,6,-6,6,-6,7,-6,7,-6,6,-5,6,-5,4,-5,3,-3,1], [-2.04,.94]],
  [ 3.93,  2.39,  1.28, 0x8db75f, [-2,3,-4,5,-5,6,-5,7,-6,7,-6,7,-6,6,-6,5,-6,6,-6,7,-6,7,-5,6,-3,4], [1.99,-.67]],
  [-3.84, -2.40,  -.96, 0xb3ad67, [-3,2,-5,4,-6,6,-6,6,-7,7,-7,7,-7,7,-7,6,-7,6,-6,5,-4,4], [-2.04,1.21]],
  [ 3.11, -7.18,   .54, 0x80a567, [-3,1,-4,3,-5,5,-6,6,-6,6,-6,6,-6,6,-6,6,-6,4,-6,4,-5,3,-3,1], [-1.64,.58]],
  [-3.49,-11.94,  -.79, 0x9cb8b4, [-5,0,-6,4,-7,5,-7,6,-7,7,-7,7,-6,7,-6,7,-6,6,-5,5,-4,5,-4,4,-2,2], [-1.96,1.15]]
];

function put(group, mesh, name) {
  mesh.name = name;
  group.add(mesh);
  return mesh;
}
function blocks(group, name, build) {
  const b = new Batch();
  build(b.add.bind(b));
  return put(group, b.mesh(), name);
}
function local(box, x, y, z, s = 1) {
  return (a, h, c, w, t, d, color, angle) => box(x+a*s, y+h*s, z+c*s, w*s, t*s, d*s, color, angle);
}
function quad(g, x0, x1, z0, z1, y) {
  const i = g.p.length/3;
  g.p.push(x0,y,z0, x0,y,z1, x1,y,z1, x1,y,z0);
  g.i.push(i,i+1,i+2,i,i+2,i+3);
}
function surface(g, mat) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(g.p,3));
  geo.setIndex(g.i);
  return new T.Mesh(geo, mat);
}

// 两个相同坐标的像素图集，仅建图时烘焙，不访问 document/canvas。
// 等高线来自实际岛岸的距离场。掠过地面和海床的阴影取并集，林子不会叠黑。
function atlas(random) {
  const W = 512, H = 768, P = 12, size = W*H;
  const land = new Uint32Array(size), shadow = new Uint8Array(size), seaShadow = new Uint8Array(size);
  const distance = new Uint16Array(size).fill(200);
  function rect(arr, x, z, w, d, n) {
    const l = Math.max(0, Math.round(W/2 + (x-w/2)*P)), r = Math.min(W, Math.round(W/2 + (x+w/2)*P));
    const t = Math.max(0, Math.round(H/2 + (z-d/2)*P)), b = Math.min(H, Math.round(H/2 + (z+d/2)*P));
    for (let j = t; j < b; j++) arr.fill(n, j*W+l, j*W+r);
  }
  function cast(x, z, w, d, h) {
    if (h < .17) return;
    const dx = h*.54, dz = -h*.35;
    // 太阳光与 voxel.js 的顶点光照同向。
    const steps = Math.ceil(1.25*h/Math.max(.14,Math.min(w,d)));
    for (let j=0; j<=steps; j++) {
      const a = j/steps;
      rect(shadow, x+a*dx, z+a*dz, w+.04, d+.04, 1);
    }
  }
  const grass = {p:[],i:[]}, water = {p:[],i:[]};
  const strip = (x,z,w,d,color,territory) => {
    quad(grass,x-w/2,x+w/2,z-d/2,z+d/2,0);
    if(territory) quad(territory,x-w/2,x+w/2,z-d/2,z+d/2,.006);
    rect(land,x,z,w,d,color);
    rect(distance,x,z,w,d,0);
    rect(seaShadow,x+.38,z-.21,w+.4,d+.34,1);
  };
  function paint(g, data) {
    const texture = new T.DataTexture(data,W,H,T.RGBAFormat);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = texture.magFilter = T.NearestFilter;
    texture.needsUpdate = true;
    const mesh = surface(g,new T.MeshBasicMaterial({map:texture}));
    const uv = [];
    for (let k=0; k<g.p.length; k+=3) uv.push(.5+g.p[k]*P/W,.5+g.p[k+2]*P/H);
    mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return mesh;
  }
  function finish(group) {
    for (let k=W+1;k<size-1;k++) distance[k] = Math.min(distance[k],distance[k-1]+3,distance[k-W]+3,distance[k-W-1]+4,distance[k-W+1]+4);
    for (let k=size-W-2;k>0;k--) distance[k] = Math.min(distance[k],distance[k+1]+3,distance[k+W]+3,distance[k+W+1]+4,distance[k+W-1]+4);
    const floor = new Uint8Array(size*4), sea = new Uint8Array(size*4);
    const noise = new Float32Array(4096);
    for (let k=0;k<noise.length;k++) noise[k]=random()-.5;
    const n = (a,b) => noise[(a&63)+((b&63)<<6)];
    for (let j=0,k=0; j<H; j++) for (let i=0; i<W; i++,k++) {
      const o=k*4, f=n(i>>2,j>>2), broad=n(i>>4,j>>4), fine=random()-.5;
      const a=Math.max(0,distance[k]/(3*P)+.10*f+.07*broad);
      const shelf=clamp(1.1-a*.47), foam=clamp(1.8-3.15*a), abyss=clamp((a-1.6)*.19);
      const wave=11*n(i>>3,j>>1)+6*f+6*broad+4*fine;
      const shade=seaShadow[k]?.61:1;
      sea[o]=(26+44*shelf+109*foam+wave)*shade;
      sea[o+1]=(135+64*shelf+37*foam+wave-40*abyss)*shade;
      sea[o+2]=(168+30*shelf+30*foam+wave-31*abyss)*(.13+.87*shade);
      sea[o+3]=255;
      // 纹理边缘延拓一像素，避免相机移动时草皮出现黑边。
      const rgb=land[k] || land[k+1] || land[k-1] || land[k+W] || land[k-W] || 0x87a65b;
      if(distance[k]>6) continue;
      const ao = .31*shadow[k]+.035*(shadow[k-W]+shadow[k+W]+shadow[k-1]+shadow[k+1]);
      const grain = fine*17+f*10+broad*13+(fine>.47?21:0);
      floor[o] = ((rgb>>16)+grain)*(1-ao);
      floor[o+1] = (((rgb>>8)&255)+grain)*(1-.83*ao);
      floor[o+2] = ((rgb&255)+grain*.7)*(1-.37*ao)+ao*14;
      floor[o+3]=255;
    }
    quad(water,-W/(2*P),W/(2*P),-H/(2*P),H/(2*P),SEA);
    put(group,paint(water,sea),'浅滩与深海');
    put(group,paint(grass,floor),'苔原与草甸 · 日照');
  }
  return {strip,cast,finish,seaShadow,rect};
}

// 每座岛用同一张岸线表生成岩层、草皮、海泡和可变色的领土轮廓。
function coast(site, rows, color, b, edge, map, random, territory) {
  const {x,z,id} = site;
  const snow = id==='NORTH', quay=id==='PORT', river=id==='BRIDGE';
  const count=rows.length/2, start=z-count*.25;
  const ledges = [];
  for(let i=0;i<count;i++) {
    const l=x+rows[2*i]*.5, r=x+rows[2*i+1]*.5, Z=start+i*.5+.25;
    // 两座桥下有实际低于草地和公路的水面。
    const intervals = river && i>=6 && i<=7 ? [[l,x-1.87]] : [[l,r]];
    ledges.push(intervals[0]);
    for(const [a,d] of intervals) {
      const X=(a+d)*.5,w=d-a;
      const band = snow?'#8298A7':quay?'#687A84':i%3?'#A77A56':'#AD8260';
      b(X,SEA-.02,Z,w+.10,.35,.5,'#746957');
      b(X,-.72,Z,w,.45,.5,band);
      b(X,-.27,Z,w+.03,.17,.5,snow?'#B7D2D6':'#6A7946');
      b(X,-.10,Z,w+.05,.097,.5,color);
      map.strip(X,Z,w,.5,color,territory);
      if(i%3!==1 && !quay) {
        const s=i%2?1:-1;
        b(s<0?a-.05:d+.05,SEA-.01,Z,.39+random()*.43,.08+random()*.095,.49,snow?'#ADCCD2':'#E6C28A');
      }
      if(!edge) continue;
      edge(a+.035,-.145,Z,.112,.171,.516,'#FFFFFF');
      edge(d-.035,-.145,Z,.112,.171,.516,'#FFFFFF');
    }
  }
  for(let i=0;i<=count;i++) {
    const cur=ledges[i], prev=ledges[i-1], Z=start+i*.5;
    const ends = !cur?[prev]:!prev?[cur]:[[prev[0],cur[0]],[prev[1],cur[1]]];
    for(const [a,d] of ends) {
      const w=Math.abs(d-a), X=(a+d)/2;
      if(w<.01) continue;
      if(edge) edge(X,-.16,Z,w+.055,.187,.113,'#FFFFFF');
      if(!cur || i>count*.5) {
        b(X,-.82,Z+.04,w*.83,.23,.16,snow?'#7696A8':'#946849');
        if(w>1) for(let j=0;j<w-.32;j+=.55) b(X-w/2+j+.22,-.67,Z+.059,.28,.32+random()*.08,.14,snow?'#A8C6D9':'#B78A63');
        b(X,SEA+.005,Z+.32,w+.38,.034,.137,'#BCF3DF');
      }
    }
  }
}

function peak(b, x,z, scale, snow=true) {
  const rock=local(b,x,0,z,scale);
  for(let i=0;i<8;i++) {
    const w=2.62-.293*i,h=i*.385, X=i*.052, Z=-i*.069;
    const col = snow && i>4 ? ['#DBE8E7','#EFF6E7','#F8F9EB'][i-5] : ['#596858','#626D68','#7E8882','#88928B','#9CA89D','#ABB1A1'][Math.min(i,5)];
    rock(X,h,Z,w,.39,.61*w,col);
    rock(X-.047,h+.01,Z,.63*w,.387,w,col);
    if(i>1 && i<6) rock(X-.32*w,h-.18,Z+.28*w,.37*w,.36,.25*w,snow&&i===5?'#C3D9D7':'#9CA698');
  }
}
function tree(b, random, x,z,h,type='fir') { grove(b,{x,z,h,t:type},random); }
function cargo(b,x,y,z,w,col) {
  const s=w/1.26;
  const q=local(b,x,y,z,s);
  q(0,0,0,1.29,.08,.68,INK);
  q(0,.08,0,1.23,.48,.62,col);
  for (let j=-2;j<=2;j++) q(j*.225,.55,0,.062,.047,.63,CREAM);
  q(-.29,.27,.325,.34,.15,.04,PAPER);
}
function windows(b,x,y,z,w,n) {
  b(x,y,z,w,.36,.075,INK);
  for(let i=0;i<n;i++) b(x-w/2+w*(i+.5)/n,y+.087,z+.043,w/n-.079,.207,.04,i%3?GLASS:ICE);
}
function cottage(b,x,z,scale,col) {
  const q=local(b,x,0,z,scale);
  q(0,0,0,1.52,.11,1.19,NAVY);
  q(0,.11,0,1.44,.78,1.1,CREAM);
  windows(q,-.22,.31,.566,.73,2);
  q(.42,.13,.57,.32,.6,.06,'#8C5638');
  for(let i=0;i<4;i++) q(0,.89+i*.134,0,1.65-i*.054,.136,1.32-.309*i,col);
  q(.47,1.12,-.17,.23,.47,.23,STEEL);q(.47,1.56,-.17,.3,.1,.3,PAPER);
}
function antenna(b,x,y,z) {
  b(x,y,z,.22,.46,.22,NAVY);
  b(x,y+.46,z,.105,.69,.105,PAPER);
  b(x,y+.78,z,.61,.09,.11,NAVY);
  b(x,y+1.15,z,.177,.165,.177,GOLD);
}
function hq(b, team) {
  // 两层蓝白哨所，瞭望台、识别带和旋转雷达。
  b(0,0,0,3.35,.155,2.4,STEEL);
  b(0,.155,-.09,3.06,.81,1.88,CREAM);
  b(0,.24,.89,.86,.75,.11,INK); b(0,.28,.97,.66,.54,.07,SKY);
  for(const s of SIDES) {
    windows(b,s*1.03,.438,.895,.81,2);
    b(s*1.42,.15,.86,.19,.85,.23,BLUE);
    b(s*1.55,.17,0,.19,.72,1.39,NAVY);
    b(s*.48,.18,1.06,.09,.43,.09,GOLD);
  }
  b(0,.96,-.046,3.27,.14,2.17,NAVY);
  b(0,1.1,-.046,3.17,.112,2.04,SKY);
  b(-.16,1.212,-.16,2.15,.62,1.47,NAVY);
  windows(b,-.16,1.39,.59,2.02,4);
  b(.92,1.43,-.16,.055,.23,1.18,GLASS);
  b(-.16,1.83,-.16,2.36,.117,1.63,PAPER);
  b(-.16,1.95,-.16,2.29,.137,1.55,BLUE);
  team(-.16,2.087,-.16,2.08,.063,1.33,'#FFFFFF');
  for (const s of SIDES) for(let i=0;i<3;i++) b(.18+s*(i+.5)*.126,2.15,.057+i*.1,.13,.031,.18,PAPER);
  b(-.72,2.15,-.245,.24,.24,.24,INK);
  antenna(b,1.24,1.212,-.53);
  for(let j=0;j<3;j++) b(0,.039*j,1.47-j*.133,1.3,.049,.16,SILVER);
  cottage(b,1.93,-1.03,.6,MINT);
}
function depot(b,team) {
  b(0,0,0,3.44,.18,2.34,STEEL);
  b(0,.18,-.16,3.16,1.12,1.78,CREAM);
  for(const s of SIDES) {
    b(s*1.48,.18,.77,.13,1.19,.1,NAVY);
    b(s*.72-.29,.18,.78,.12,1.04,.111,NAVY);
    b(s*.76-.29,.18,1.04,.122,.41,.13,GOLD);
  }
  b(-.29,.18,.79,1.33,.96,.08,INK);
  for(let i=0;i<4;i++) b(-.29,.255+i*.197,.86,1.19,.13,.085,STEEL);
  b(-.29,1.047,.965,1.79,.138,.5,GOLD);windows(b,.95,.62,.76,.76,2);
  b(0,1.3,-.08,3.43,.123,2.16,NAVY);
  b(0,1.423,-.08,3.41,.131,2.12,BLUE);
  b(0,1.55,-.08,3.35,.136,1.67,SKY);
  for(let i=-4;i<=4;i++) b(i*.35,1.679,-.08,.064,.043,1.62,'#66C0F0');
  b(0,1.72,-.08,3.3,.111,.77,'#80D7F8');
  b(-.32,1.831,-.08,1.85,.039,.57,NAVY);
  for(let i=0;i<4;i++) b(-.97+i*.428,1.87,-.08,.34,.036,.44,GLASS);
  const x=1.21; b(x,1.68,-.31,.45,.43,.45,STEEL); b(x,2.11,-.31,.5,.12,.5,INK);
  team(0,.122,1.15,3.36,.085,.12,'#FFFFFF');
  cargo(b,1.09,0,1.41,.82,ORANGE);cargo(b,-.88,0,1.47,.73,'#BC7C49');
}
function town(b,team) {
  cottage(b,.7,-1.19,1.09,'#E05E37');cottage(b,-.8,-1.07,.77,'#168A8D');
  for(const s of SIDES) {
    const x=.86*s;
    b(x,-.26,.25,.83,.33,1.73,NAVY);b(x,.07,.25,.77,.062,1.73,STEEL);
    for(const t of SIDES) {
      const p=x+t*.377;
      b(p,.132,.25,.106,.145,1.73,PAPER);
      for(const z of [-.32,.82]) {
        b(p,.27,z,.123,.68,.13,RED);b(p,.95,z,.145,.096,.146,PAPER);
      }
      for(let j=-4;j<=4;j++) b(p,.5+Math.abs(j)*.095,.25+.14*j,.081,.113,.156,RED);
      b(x,.135,.26+t*.38,.065,.016,.32,CREAM);
    }
  }
  b(0,.01,1.39,3.56,.075,.572,STEEL);team(0,.08,1.651,3.52,.046,.078,'#FFFFFF');
  cottage(b,1.86,1.84,.77,'#DC633D');
  for(let i=0;i<5;i++)b(.04,SEA+.012,.075*i,.59,.056,.073,i%2?'#218EAA':'#6DCCCB');
}
function freight(b) {
  // 长机罩、短驾驶舱、排障器和两个装箱平车。
  for(let i=0;i<3;i++) {
    const x=1.39-i*1.39;
    b(x,.08,0,1.396,.12,.66,INK);
    for(const s of SIDES) b(x+.417*s,0,0,.235,.17,.74,NAVY);
    if(i) { cargo(b,x,.2,0,1.25,i===1?'#F39B30':'#168888');continue; }
    b(x,.2,0,1.32,.32,.73,'#F86321');b(x,.3,0,1.34,.073,.74,PAPER);
    b(x-.31,.51,0,.61,.38,.725,INK);windows(b,x-.31,.53,.373,.58,2);
    b(x-.31,.89,0,.747,.106,.827,PAPER);b(x-.31,.99,0,.67,.057,.78,ORANGE);
    b(x+.21,.516,0,.45,.074,.54,GOLD);b(x+.23,.59,0,.184,.22,.25,NAVY);
    for(const s of SIDES)b(x+.69,.306,s*.225,.08,.127,.136,GOLD);
  }
}
function yard(b,team) {
  b(0,.001,0,5.75,.058,1,'#856853');
  for(let i=-10;i<=10;i++) b(i*.27,.059,0,.158,.036,.937,'#61463B');
  for(const s of SIDES) {
    b(0,.095,s*.251,5.78,.044,.094,SILVER);
    b(s*2.71,0,.53,.1,.78,.102,STEEL); b(s*2.71,.78,.53,.156,.165,.156,GOLD);
  }
  cottage(b,-.92,-1.12,.96,'#B14C39');
  for(const s of SIDES)b(.89+s*.55,.01,-1.17,.106,1.28,.116,STEEL);
  team(.89,1.29,-1.17,1.53,.125,1.17,'#FFFFFF');
  cargo(b,.89,.035,-1.17,1.23,'#CD5232');
  cargo(b,-.43,0,1.03,1.27,'#D48035');cargo(b,.93,0,1.03,1.27,'#437BAD');
  cargo(b,.9,.601,1.03,1.12,'#F2AB40');
}
function port(b,team) {
  b(.19,.012,-.18,3.37,.11,2.99,'#67757B');
  b(-.36,.125,-.45,1.87,.86,1.65,CREAM);b(-.36,.985,-.45,2.05,.112,1.79,NAVY);
  team(-.36,1.097,-.45,2.01,.14,1.72,'#FFFFFF');
  b(-.36,1.237,-.45,1.58,.44,1.24,NAVY);windows(b,-.36,1.3,.21,1.49,3);
  b(-.36,1.67,-.45,1.78,.131,1.46,PAPER);
  team(-.36,1.8,-.45,1.64,.124,1.34,'#FFFFFF');
  antenna(b,-.87,1.924,-.79);
  windows(b,-.47,.41,.41,1.5,3);
  // 岸桥在码头外伸，吊具和货箱一起升降。
  b(2.94,SEA,0,.95,1.12,3.93,STEEL);
  for(const s of SIDES) {
    const x=1.58+s*.55;
    b(x,.13,.006,.229,2.14,.258,ORANGE);
    b(x,.13,.006,.336,.53,.413,INK);
    b(x,.66,.006,.344,.152,.422,GOLD);
    for(let i=0;i<7;i++) b(1.58+s*(i-3)*.153,.78+i*.185,.046,.17,.235,.12,GOLD);
    b(2.31,2.12,.24*s,3.93,.19,.155,GOLD);
    b(2.31,2.54,.24*s,3.93,.111,.151,ORANGE);
  }
  for(let j=0;j<10;j++)b(.525+.39*j,2.31,0,.11,.26,.56,GOLD);
  b(.66,2.01,0,.753,.57,.77,ORANGE);b(1.71,2.639,0,.68,.19,.636,GOLD);
  b(1.71,2.83,0,.537,.36,.575,NAVY);b(1.71,3.19,0,.67,.107,.628,PAPER);
  for(let j=0;j<5;j++)b(3.35,.07,-1.52+.75*j,.19,.174,.259,j%2?INK:GOLD);
  cargo(b,.14,.13,.98,1.24,'#1D968E');cargo(b,1.65,.13,.98,1.24,'#E96439');
}
function north(b,team) {
  peak(b,-.98,-1.21,.93);peak(b,.78,-1.54,.65);
  b(.1,0,.36,3.49,.62,1.02,STEEL);b(.1,.62,.36,3.54,.141,1.12,'#C8D6D5');
  b(.1,.026,.89,.97,.69,.09,INK);
  for(const s of SIDES) {
    const x=.09+s*1.25;
    b(x,.02,.28,.91,1.332,1.03,'#6990A3');
    b(x,1.34,.28,.99,.38,1.08,NAVY);windows(b,x,1.34,.85,.85,2);
    b(x,1.72,.28,1.18,.19,1.2,'#E0F3F4');
    b(x,1.91,.28,.82,.16,.89,'#EAF9F0');
    team(x,1.06,.857,.87,.15,.133,'#FFFFFF');
    team(x,2.07,.28,.236,.253,.254,'#FFFFFF');
  }
  for(let i=-2;i<=2;i++) b(i*.278+.1,.76,.36,.18,.214,1.067,'#D2E5E8');
  team(.1,.071,.976,.91,.073,.156,'#FFFFFF');
}
const BUILD = [hq,depot,town,yard,port,north];

const FORESTS = [
  [[-1.82,-1.37,.68],[-1.09,-1.81,.59,'oak'],[.11,-2.14,.57],[2.65,-.42,.51],[2.21,1.35,.49,'pink'],[1.23,1.95,.36,'oak']],
  [[-2.67,-1.48,.65],[-1.84,-1.66,.72,'oak'],[-1.18,-2.1,.63],[-.49,-2.26,.49],[.61,-1.8,.72,'oak'],[1.35,-1.64,.53],[-2.29,-.44,.65,'pink'],[-1.94,1.6,.41],[-1.37,2.14,.38,'oak']],
  [[-.74,-2.07,.53],[-1.5,-1.71,.56,'pink'],[1.71,-1.52,.62],[2.54,-1.02,.52,'oak'],[.87,2.04,.42,'oak'],[-.28,2.16,.56,'pink']],
  [[-2.21,-.94,.48],[-2.05,-1.65,.53],[-1.11,-1.87,.39,'oak'],[.23,-1.97,.45],[1.68,-1.67,.51,'pink'],[-1.28,1.97,.43,'oak']],
  [[-.74,-1.98,.46],[-1.66,-1.22,.44,'oak'],[-.47,1.96,.43],[.38,1.93,.36,'oak']],
  [[-2.31,-.85,.56],[-2.48,.21,.53],[-1.16,1.63,.43],[.4,1.87,.57],[1.52,1.38,.49]]
];

// 海面散落的无人小岛让主岛之间保留航道和负空间。
function reefs(b, map, random) {
  for(const [u,v,s,mountain] of [[6.5,-14,.91,1],[-7.6,11.44,.73,0],[-7.9,1.8,.61,1],[7.24,7.79,.72,0],[-6.94,-7.33,.68,1],[7.4,-2.69,.55,0],[-2.55,16.54,1.07,0],[.5,-17.5,1.43,1],[2.36,-16.77,1.22,1],[4.9,-17.52,1.04,1],[6.62,16,1.24,0]]) {
    const p=world(u,v), q=local(b,p.x,0,p.z,s);
    const rows=[-1,2,-2,3,-3,4,-4,4,-4,3,-3,3,-2,1];
    const shore=rows.map(k=>k*s);
    coast(p,shore,mountain?0x739788:0x84a85c,b,null,map,random);
    if(mountain) peak(q,0,-.17,.92,v<0);
    else {
      tree(q,random,-.48,-.41,.7,'oak');tree(q,random,.51,.34,.55);tree(q,random,-.51,.71,.38);
    }
  }
}

function flag(b) {
  for(let i=0;i<5;i++) b(.105+.17*i,1.29-.058*(i%3),.038*Math.sin(i*1.6),.178,.58,.128,'#FFFFFF');
  b(.86,1.29,.0,.22,.21,.132,'#FFFFFF');
}

function armor(b,i) {
  // 履带车、两辆轻装甲和后勤车共享朝向：车头沿局部 +Z。
  const cab=i===3;
  b(0,0,0,.81,.031,1.05,'#22364A');
  for(const side of SIDES) {
    b(side*.31,.027,0,.173,.206,.99,INK);
    for(let k=-2;k<=2;k++) b(side*.336,.086,k*.172,.165,.141,.095,STEEL);
    b(side*.298,.227,0,.183,.068,.92,SKY);
    b(side*.243,.279,.417,.114,.095,.105,GOLD);
  }
  b(0,.176,0,.624,.214,.91,'#1269DA');
  if(cab) {
    b(0,.39,.2,.6,.24,.374,GLASS);b(0,.63,.22,.64,.06,.394,PAPER);
    b(0,.39,-.23,.54,.236,.453,ORANGE);
  } else {
    b(0,.39,-.037,.51,.228,.516,SKY);b(0,.618,-.037,.414,.056,.447,'#2AA2F9');
    b(0,.449,.398,.095,.105,.508,NAVY);b(0,.469,.66,.127,.106,.17,STEEL);
    b(-.12,.674,-.04,.076,.031,.358,PAPER);
    if(!i){b(.164,.596,-.183,.061,.64,.065,INK);b(.369,1.062,-.183,.46,.188,.064,SKY);b(.232,1.072,-.145,.093,.119,.021,PAPER);}
  }
}

export class RegionScene {
  constructor(scene) {
    if(!scene || typeof scene.add!=='function') throw new TypeError('RegionScene(scene): scene.add() is required');
    this.root=put(scene,new T.Group(),'失联群岛');
    this.camera=new T.OrthographicCamera(-10,10,17.4,-17.4,.1,140);
    this._v=new T.Vector3();
    this._anchors=ORDER.map(id=>({id,x:0,y:0}));
    this._nodes=ISLES.map(([u,v,roadU],i)=>({id:ORDER[i],u,v,roadU,...world(u,v),owner:null}));
    const random=rng(0x62ac9de), map=atlas(random);
    this._makeLandmarks(map,random);
    this._makeRoads(map);
    map.finish(this.root);
    this._makeCloudsAndWater(random);
    this._convoy=[0,1,2,3].map(i=>blocks(this.root,'车队/'+i,b=>armor(b,i)));
    this.resize(390,844);
    this.draw(null,0,0,EMPTY);
  }
  _makeRoads(map) {
    const start=this._nodes[0];
    start.distance=0;
    const path=this._path=[{...world(start.roadU,start.v+.6),d:0}];
    const deck=new Batch();
    for(let i=1;i<this._nodes.length;i++) {
      const a=this._nodes[i-1], n=this._nodes[i], light=new Batch();
      for(let j=1;j<=18;j++) {
        const t=j/18, p=path[path.length-1];
        const q=world(a.roadU+(n.roadU-a.roadU)*smooth(t),a.v+.6+(n.v-a.v)*t);
        const dx=q.x-p.x, dz=q.z-p.z, len=Math.hypot(dx,dz), ang=Math.atan2(dx,dz);
        q.d=p.d+len; path.push(q);
        const X=(p.x+q.x)*.5, Z=(p.z+q.z)*.5;
        deck.add(X,-.115,Z,1.09,.24,len+.105,'#555A65',ang);
        map.rect(map.seaShadow,X+.54,Z-.31,1.21,.77,1);
        if(j%3===2) deck.add(X,ROAD,Z,.089,.021,.224,'#FFF3BA',ang);
        if(j%6===3) {
          deck.add(X,SEA,Z,.68,.8,.314,NAVY,ang);
          deck.add(X,SEA+.8,Z,1.15,.16,.32,SILVER,ang);
        }
        for(const sign of SIDES) {
          const x=X+sign*.538*dz/len, z=Z-sign*.538*dx/len;
          deck.add(x,.01,z,.132,.192,len+.073,j%4?'#C0B396':'#D4CFB9',ang);
          if(j%5===3) {
            deck.add(x,.2,z,.125,.194,.12,INK,ang);
            deck.add(x,.394,z,.15,.095,.144,GOLD,ang);
          }
          light.add(x,.202,z,.117,.029,len+.079,'#FFFFFF',ang);
        }
      }
      n.distance=path[path.length-1].d;
      n.road=put(this.root,light.mesh(),'航道/'+n.id);
    }
    put(this.root,deck.mesh(),'跨海高架 · 桥墩与灯桩');
  }
  _makeLandmarks(map,random) {
    const terrain=new Batch(), props=new Batch();
    const rock=terrain.add.bind(terrain);
    const box=(x,y,z,w,h,d,col,angle)=>{
      props.add(x,y,z,w,h,d,col,angle);
      map.cast(x,z,w,d,y+h);
    };
    reefs(rock,map,random);
    for(let i=0;i<this._nodes.length;i++) {
      const n=this._nodes[i], [,,,color,rows,[fx,fz]]=ISLES[i];
      const g={p:[],i:[]}, paint=new Batch(), tint=paint.add.bind(paint);
      coast(n,rows,color,rock,tint,map,random,g);
      const b=local(box,n.x,0,n.z);
      BUILD[i](b,local(tint,n.x,0,n.z));
      for(const group of FORESTS[i]) tree(b,random,...group);
      for(let k=0;k<rows.length/2;k++) {
        const left=.5*rows[2*k], right=.5*rows[2*k+1], z=.5*k+.25-rows.length*.125;
        if(i===2 && Math.abs(z-.25)<.45) continue;
        for(let j=0;j<5;j++) {
          const x=left+.16+random()*(right-left-.32);
          if(Math.abs(x)<1.91 && Math.abs(z)<1.81) continue;
          const h=.064+random()*.096;
          b(x,0,z,.107,h,.083,i===5?'#D2EFEC':'#58873C');
          b(x+.072,0,z+.03,.064,h*.75,.133,j%3?'#A5BC50':GOLD);
        }
      }
      b(fx,0,fz,.28,.22,.28,NAVY);b(fx,.21,fz,.086,1.71,.094,PAPER);b(fx,1.92,fz,.146,.132,.146,GOLD);
      n.flag=blocks(this.root,n.id+'/风旗',flag);
      n.flag.position.set(n.x+fx,0,n.z+fz);
      n.trim=put(this.root,paint.mesh(),n.id+'/岸线及设施涂装');
      const mat=new T.MeshBasicMaterial({transparent:true,opacity:.1,depthWrite:false});
      n.land=put(this.root,surface(g,mat),n.id+'/领土');
    }
    put(this.root,terrain.mesh(),'岛礁 · 风化砂岩');
    put(this.root,props.mesh(),'林地与六处地标');
    this.train=blocks(this.root,'橘色货列',freight);
    this.hoist=blocks(this.root,'港湾吊具',b=>cargo(b,0,0,0,1.04,'#E57836'));
    this.cable=blocks(this.root,'吊臂钢索',b=>{
      for(const s of SIDES)b(.33*s,0,0,.054,1,.068,INK);
    });
    this.focus=blocks(this.root,'选中地块 · 角标',b=>{
      for(const s of SIDES) for(const t of SIDES){
        b(s*1.71,.06,t*1.86,.74,.092,.155,GOLD);
        b(s*2,.06,t*1.63,.152,.092,.553,PAPER);
      }
    });
    this.radar=blocks(this.root,'前哨雷达',b=>{
      b(0,0,0,.83,.214,.163,SILVER);
      for(const s of SIDES)b(s*.42,.12,0,.13,.235,.177,PAPER);
      b(0,.18,0,.075,.25,.081,NAVY);
    });
    const home=this._nodes[0];this.radar.position.set(home.x-.72,2.39,home.z-.245);
  }
  _makeCloudsAndWater(random) {
    this.waves=[];
    this.stamp=new T.Object3D();this.stamp.rotation.set(-Math.PI/2,YAW,0,'YXZ');
    const water=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),312);
    this.water=put(this.root,water,'海上碎光');water.frustumCulled=false;
    water.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const col=new T.Color();
    for(let i=0;i<water.count;i++) {
      const p=world(20*random()-10,46*random()-23);
      this.waves.push({x:p.x,z:p.z,w:.16+random()*.64,s:.45+random()*.95});
      water.setColorAt(i,col.setHex(i%5?0x4cadc0:0x8cddda));
    }
    this.fog=blocks(this.root,'北境海雾',b=>{
      for(let j=0;j<11;j++) {
        const p=world(-7.8+j*1.36,-12-random()*2.6);
        b(p.x,1.7+random()*.8,p.z,1.66+random()*2.34,.21+random()*.37,1.37,'#D5E9E9',YAW);
        b(p.x+.5,1.9,p.z+1.09,2.4,.36,.74,'#E3F6EF',YAW);
      }
    });
    this.fog.material.transparent=true;this.fog.material.depthWrite=false;this.fog.renderOrder=3;
    this.gate=blocks(this.root,'北境闭锁路障',b=>{
      for(const s of SIDES)b(s*.48,0,0,.121,.67,.128,INK,YAW);
      for(let j=-3;j<=3;j++)b(j*.18,.42,0,.183,.214,.161,j%2?GOLD:INK);
    });
    const p=this._path[76];this.gate.position.set(p.x,ROAD,p.z);this.gate.rotation.y=YAW;
    this._waterTime=NaN;
  }
  resize(w,h) {
    this.w=Math.max(1,Number(w)||1);this.h=Math.max(1,Number(h)||1);
    const pp=this.pp=Math.min(this.w/15.94,this.h/35.6), cam=this.camera;
    cam.left=-this.w/(2*pp);cam.right=-cam.left;cam.top=this.h/(2*pp);cam.bottom=-cam.top;
    const look=world(0,-1.52);
    cam.position.set(look.x+S*CP*52,SP*52,look.z+C*CP*52);
    cam.lookAt(look.x,0,look.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    // 六个标签都在对应建筑正上方。标签预留固定 CSS 像素，不随 DPR 浮动。
    const clearance=[2.26,2.1,2.37,2.35,2.64,2.09];
    for(let i=0;i<this._nodes.length;i++) {
      const n=this._nodes[i], a=this._anchors[i];
      this._v.set(n.x,0,n.z).project(cam);
      n.sx=(this._v.x+1)*this.w*.5;n.sy=(1-this._v.y)*this.h*.5;
      a.x=Math.round(n.sx);a.y=Math.round(n.sy-pp*clearance[i]-18);
    }
    this._waterTime=NaN;
  }
  anchors() {
    return this._anchors;
  }
  pick(x,y) {
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>this.w||y>this.h) return null;
    let best=null, score=1;
    for(let i=0;i<this._nodes.length;i++) {
      const n=this._nodes[i],a=this._anchors[i];
      if(Math.abs(a.x-x)<=48&&Math.abs(a.y-y)<=19)return a.id;
      const u=(x-n.sx)/this.pp,v=(y-n.sy)/this.pp;
      if(i===4 && u>1.26 && u<4.32 && v>-2.24 && v<.72)return n.id;
      const d=(u/3.1)**2+((v+.29)/2.72)**2;
      if(d<score) {score=d;best=n.id;}
    }
    return best;
  }
  _owner(state,id) {
    if(id==='HOME') return 'blue';
    const s=state?.nodes?.[id];
    if(s?.cleared||s?.owner==='blue') return 'blue';
    if(s?.owner==='red') return 'red';
    return 'gray';
  }
  _march(active,target,extra,t) {
    const auto=active?.mode==='auto', duration=auto?RULES.autoMs:RULES.manualMs;
    const p=clamp(extra.progress??(((extra.now-active?.startedAt)/duration)||0));
    const fraction=auto?clamp(Math.min(p,1-p)/.4):p;
    const turn=auto?smooth(clamp((p-.49)/.11)):0;
    const length=target>0&&target<5?this._nodes[target].distance:0;
    const path=this._path;
    for(let j=0;j<this._convoy.length;j++) {
      const car=this._convoy[j];
      // 每辆车独立按弧长采样，首尾折返沿同一条路线，不在转弯时横穿海面。
      const d=fraction*length-j*1.17;
      car.visible=length>0 && d>=0 && j<(active?.types?.length??4);
      if(!car.visible)continue;
      let left=0,right=path.length-1;
      while(right-left>1){const m=(left+right)>>1;if(path[m].d<d)left=m;else right=m;}
      const a=path[left],b=path[right],f=(d-a.d)/(b.d-a.d),dx=b.x-a.x,dz=b.z-a.z;
      car.position.set(a.x+dx*f,ROAD+.032+.009*Math.sin(t*11+j),a.z+dz*f);
      car.rotation.y=Math.atan2(dx,dz)+turn*Math.PI;
      car.scale.setScalar(j===0?1.05:.88*smooth(clamp(d/.38)));
    }
  }
  draw(state,time=0,dt=0,extra=EMPTY) {
    const reduced=extra.reduce===true,t=reduced?0:time;
    const active=state?.active, target=ORDER.indexOf(active?.nodeId);
    const preview=this._owner(state,'PORT')==='blue';
    this.focus.visible=false;
    for(let i=0;i<this._nodes.length;i++) {
      const n=this._nodes[i], owner=i===5?(preview?'preview':'gray'):this._owner(state,n.id);
      if(n.owner!==owner) {
        n.owner=owner;
        n.flag.material.color.setHex(TEAM[owner]);n.land.material.color.setHex(TEAM[owner]);
        n.trim.material.color.setHex(TEAM[owner]);
        n.land.material.opacity=owner==='blue'?.18:owner==='gray'?.23:.055;
      }
      n.flag.rotation.y=.22+.22*Math.sin(t*3.1+i);
      if(n.road) {
        const captured=owner==='blue'&&this._nodes[i-1].owner==='blue';
        n.road.visible=captured||target>=i||owner==='preview';
        n.road.material.color.setHex(captured?0x32adff:owner==='preview'?TEAM.preview:0x72edf7);
      }
      if(n.id===extra.selected||i===target) {
        this.focus.position.set(n.x,.032+.04*Math.sin(t*4),n.z);
        this.focus.visible=true;
      }
    }
    this.gate.visible=!preview;
    this.fog.position.set(Math.sin(t*.17)*.69,0,preview?-3.2:0);
    this.fog.material.opacity=reduced?.09:preview?.08:.34;
    const yard=this._nodes[3], port=this._nodes[4];
    this.train.position.set(yard.x-.46+.21*Math.sin(t*.54),.145,yard.z);
    this.hoist.position.set(port.x+3.68,.52+.224*Math.sin(t*1.03),port.z);
    this.cable.position.copy(this.hoist.position);this.cable.position.y+=.45;
    this.cable.scale.y=2.47-this.cable.position.y;
    this.radar.rotation.y=.67*t;
    // 小窗或降低动态时不逐帧重写海面实例。
    const tick=reduced?0:Math.floor(t*24);
    if(tick!==this._waterTime) {
      this._waterTime=tick;
      const stamp=this.stamp, water=this.water;
      water.count=this.pp<19?172:this.waves.length;
      for(let i=0;i<water.count;i++) {
        const a=this.waves[i],phase=i+tick/24*a.s;
        stamp.position.set(a.x+.34*Math.sin(phase),SEA+.025,a.z);
        stamp.scale.set(a.w*(.68+.32*Math.sin(phase*1.67)),.064,1);
        stamp.updateMatrix();water.setMatrixAt(i,stamp.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    }
    this._march(active,target,extra,t);
  }
  dispose() {
    if(!this.root)return;
    this.root.removeFromParent();
    this.root.traverse(o=>{
      if(!o.isMesh)return;
      o.material.map?.dispose();o.material.dispose();o.geometry.dispose();
      if(o.isInstancedMesh)o.dispose();
    });
    this.root.clear();this.root=null;
    this._nodes.length=this._path.length=this._convoy.length=this.waves.length=0;
  }
}
