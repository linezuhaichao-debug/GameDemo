import {
  BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, ShaderMaterial
} from 'three';

// 车头为局部 +Z。炮口从单位中心沿 aim 伸出，不需要再加车头偏移。
// [静止炮口高，静止水平距离，满后坐行程]；移动时有少量悬挂起伏。
export const MUZZLE = Object.freeze({
  rocket: Object.freeze([1.1,1.05,.14]), heli:Object.freeze([2.36,1.04,.06]),
  rifle:    Object.freeze([.63, .64, .045]),
  scout:    Object.freeze([.76, 1.22, .105]),
  guardian: Object.freeze([.96, 1.51, .16])
});
const GROUND = .026;
// ±1 为双臂，±2 为双腿，3 是枪管，4 是履带链节。
const LINK = 4, GUN = 3;

// 两套涂装共享几何。第一个颜色为矿蓝，第二个为朱红；金属和橡胶为共用色。
const paint = {
  ink: [0x12213a, 0x321e30], dark: [0x103b8c, 0x922033],
  shade: [0x1051c8, 0xc42333], coat: [0x1877fe, 0xef3837],
  sun: [0x48bcff, 0xff6d55], edge: [0x9ce2ff, 0xffab84],
  snow: [0xedfaff, 0xfff6e5], boot: [0x182437], rubber: [0x212d41],
  tread: [0x425063], gun: [0x253348], alloy: [0x697a8b],
  rim: [0xabc4d1], glass: [0x16293f], lens: [0x71ecff],
  lamp: [0xffcd39], tail: [0xff6638],
  leather: [0x8b5747], skin: [0xffbc81]
};
for (const k of Object.keys(paint)) {
  const [blue, red = blue] = paint[k];
  paint[k] = [new Color(blue), new Color(red)];
}

// 块体按底面中心定位。正交镜头始终在上方，因此不生成底面；
// 车顶迷彩、编号色带和百叶都只有一个朝上的面，不额外调用渲染器。
function kit() {
  const xyz = [], normals = [], blue = [], red = [], parts = [], indices = [];
  function face(x, y, z, ux, uy, uz, vx, vy, vz, nx, ny, nz, key, part) {
    const start = parts.length, c = paint[key], b = c[0], r = c[1];
    xyz.push(x, y, z, x+ux, y+uy, z+uz, x+ux+vx, y+uy+vy, z+uz+vz, x+vx, y+vy, z+vz);
    for (let i = 0; i < 4; i++) {
      normals.push(nx, ny, nz);
      blue.push(b.r, b.g, b.b);
      red.push(r.r, r.g, r.b);
      parts.push(part);
    }
    indices.push(start, start+1, start+2, start, start+2, start+3);
  }
  function box(x, y, z, w, h, d, color, part = 0) {
    const l = x - w/2, r = l+w, back = z - d/2, front = back + d;
    face(l,y+h,front, w,0,0, 0,0,-d, 0,1,0, color,part);
    if (h === 0) return;
    face(l,y,front, w,0,0, 0,h,0, 0,0,1, color,part);
    face(r,y,back, -w,0,0, 0,h,0, 0,0,-1, color,part);
    face(l,y,back, 0,0,d, 0,h,0, -1,0,0, color,part);
    face(r,y,front, 0,0,-d, 0,h,0, 1,0,0, color,part);
  }
  function tile(x, y, z, w, d, color, part = 0) {
    box(x, y + .002, z, w, 0, d, color, part);
  }
  // 切掉四角的阶梯轮廓，侧面保留清楚的装甲层次。
  function cut(x, y, z, w, h, d, bevel, color) {
    box(x,y,z, w-2*bevel,h,d,color);
    for (const s of [-1, 1]) box(x+s*(w-bevel)/2,y,z, bevel,h,d-2*bevel,color);
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new Float32BufferAttribute(blue, 3));
    g.setAttribute('redPaint', new Float32BufferAttribute(red, 3));
    g.setAttribute('part', new Float32BufferAttribute(parts, 1));
    g.setIndex(indices);
    g.computeBoundingSphere();
    return g;
  }
  return { box, tile, cut, finish };
}

function launcher(){
  const {box,finish}=kit();
  box(0,.51,0,1.04,.28,1.15,'dark');
  for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
    const x=i*.36,y=.74+j*.33;
    box(x,y,0,.34,.31,1.52,'tread',GUN);
    box(x,y+.31,-.13,.18,.026,1.01,'rim',GUN);
    box(x,y+.33,.52,.24,.042,.37,'tail',GUN);
    box(x,y+.04,.78,.26,.23,.25,'snow',GUN);
    box(x,y+.07,.96,.16,.16,.17,'tail',GUN);
    box(x,y+.34,-.54,.32,.028,.21,'lamp',GUN);
  }
  return finish();
}
function helicopter(rotor){
  const {box,cut,finish}=kit();
  if(rotor){
    for(let i=0;i<2;i++){
      box(0,1.07,0,i?.14:3.7,.058,i?3.7:.14,'ink');
      for(const s of [-1,1])box(i?0:s*1.72,1.13,i?s*1.72:0,.15,.026,.15,'lamp');
    }
    box(0,1.11,0,.3,.13,.3,'sun');
  }else{
    cut(0,.18,0,1.08,.59,1.73,.2,'coat');
    cut(0,.4,.55,.94,.43,.89,.14,'glass');
    box(0,.84,.62,.8,.02,.34,'lens');
    box(0,.75,-.21,.19,.37,.18,'rim');
    box(0,.42,-1.16,.28,.26,1.33,'dark');
    box(0,.48,-1.73,.18,.59,.41,'coat');
    box(0,.63,-1.45,.97,.1,.24,'snow');
    for(const s of [-1,1]){
      box(s*.5,.01,0,.1,.1,1.53,'ink');
      box(s*.43,.07,0,.12,.27,.88,'gun');
      box(s*.68,.22,.2,.33,.34,.97,'dark');
      box(s*.68,.28,.69,.23,.21,.09,'lamp');
    }
  }
  return finish();
}
function boots() {
  const { box, finish } = kit();
  for (const side of [-1, 1]) {
    const x = side * .112;
    const leg = side * 2;
    box(x,0,.037, .18,.115,.24,'boot',leg);
    box(x,.095,-.002, .154,.105,.166,'ink',leg);
    box(x,.184,.001, .153,.173,.177,'shade',leg);
    box(x,.125,.097, .14,.096,.062,'alloy',leg);
    box(x,.036,-.083, .142,.056,.035,'tread',leg);
  }
  return finish();
}

function trooper() {
  const { box, tile, cut, finish } = kit();
  // 短外套、斜肩挎包与硬壳背囊。背面和正面都有识别色。
  box(0,.282,0, .38,.114,.252,'ink');
  box(0,.37,0, .548,.305,.274,'coat');
  box(0,.406,.15, .292,.23,.065,'shade');
  box(0,.57,.182, .24,.063,.032,'snow');
  box(0,.604,.014, .289,.104,.26,'ink');
  box(0,.348,-.17, .342,.32,.15,'ink');
  box(0,.395,-.212, .295,.247,.115,'shade');
  box(0,.552,-.228, .316,.101,.114,'sun');
  box(-.055,.438,-.274, .16,.07,.024,'coat');
  box(.093,.417,-.272, .057,.13,.025,'snow');
  for (const s of [-1, 1]) {
    box(s*.214,.446,.014, .145,.181,.206,'shade',s);
    box(s*.241,.545,.017, .149,.134,.2,'coat',s);
    box(s*.244,.644,.014, .126,.042,.178,'sun',s);
    box(s*.24,.518,.055, .151,.05,.139,'snow',s);
    box(s*.188,.466,.182, .115,.128,.187,'dark',s);
    box(s*.133,.505,.261, .125,.102,.108,'leather',s);
    box(s*.156,.313,.147, .102,.117,.077,'tread');
  }
  // 厚护目镜、可见面颊以及军盔上的两枚白色识别块。
  box(0,.66,.025, .357,.239,.316,'skin');
  box(0,.695,-.115, .383,.206,.16,'ink');
  box(0,.753,.178, .399,.104,.078,'glass');
  box(0,.747,.211, .056,.064,.044,'ink');
  box(-.077,.797,.219, .118,.035,.019,'lens');
  box(.092,.797,.219, .07,.035,.019,'rim');
  box(0,.68,.189, .09,.024,.02,'leather');
  for (const s of [-1, 1]) {
    box(s*.198,.743,-.018, .081,.134,.155,'dark');
    box(s*.223,.77,-.034, .059,.085,.09,'alloy');
  }
  cut(0,.838,-.008, .53,.107,.484,.059,'dark');
  box(0,.856,.202, .445,.054,.136,'sun');
  cut(0,.914,-.023, .578,.114,.431,.071,'coat');
  cut(0,1.024,-.026, .379,.07,.338,.061,'coat');
  tile(-.109,1.094,-.033, .061,.222,'sun');
  tile(.066,1.094,-.065, .066,.18,'snow');
  tile(.064,1.094,.075, .068,.055,'snow');
  box(.082,.939,-.236, .085,.076,.024,'snow');
  box(-.089,.94,-.236, .116,.048,.023,'sun');
  // 独立后坐的发射器，枪管中心线与瞄准线重合。
  const [height, length] = MUZZLE.rifle, bore = height - GROUND;
  box(0,bore-.041,.405, .075,.082,.392,'gun',GUN);
  box(0,bore-.059,.302, .129,.12,.229,'tread',GUN);
  box(0,bore-.046,.465, .102,.092,.117,'alloy',GUN);
  box(0,bore-.05,length-.058, .109,.10,.116,'ink',GUN);
  box(0,bore-.132,.319, .087,.102,.097,'ink',GUN);
  box(0,bore+.059,.303, .069,.032,.109,'lamp',GUN);
  return finish();
}

function chassis(heavy) {
  const { box, cut, tile, finish } = kit();
  const w = heavy ? 1.68 : 1.28, d = heavy ? 2.06 : 1.66;
  const t = heavy ? .357 : .283, h = heavy ? .312 : .247;
  const deck = heavy ? .615 : .502, cw = w-2*t+.155;
  const count = heavy ? 11 : 9, pitch = (d-.184)/count;
  box(0,.093,0, w-t,.216,d-.295,'ink');
  for (const s of [-1,1]) {
    const tx = (w-t)*.5*s;
    // 黑色连续履带，外缘的铸钢链节由顶点程序沿行驶方向卷动。
    box(tx,.043,0, t-.04,h-.06,d-.024,'rubber');
    box(tx,0,0, t-.055,.086,d-.183,'boot');
    for (let j = 0; j < count; j++) {
      const z = (j-(count-1)*.5)*pitch;
      box(tx,.055,z, t,h-.055,pitch*.60,'tread', LINK);
    }
    for (const sign of [-1,1]) {
      box(tx,.08,sign*(d/2-.042), t-.013,h-.092,.084,'tread');
      box(tx,.096,sign*(d/2-.019), t*.57,.072,.04,'ink');
    }
    // 侧向装甲悬在履带上方。重坦多一排模块，轻坦露出较长的链节。
    const f = tx-s*t*.182, y = h+.052;
    box(f,h,-.009, t*.91,.059,d-.322,'dark');
    const panels = heavy ? 4 : 3, span = (d-.421)/panels;
    for (let j = 0; j < panels; j++) {
      box(f,y,(j-(panels-1)*.5)*span, t*.84,heavy ? .133 : .101,span-.033,
        j === 1 ? 'shade' : 'coat');
    }
    box(f,y+.012,d*.399, t*.86,.109,.213,'coat');
    box(f,y+.106,d*.41, t*.627,.039,.111,'snow');
    box(f,y+.013,d*.399+.108, t*.66,.081,.037,'ink');
    box(f,y+.042,d*.399+.132, t*.457,.056,.023,'lamp');
    box(f,y-.017,-d*.387, t*.79,.123,.206,'shade');
    box(f,y+.081,-d*.413, t*.619,.048,.088,'rim');
    box(f,y+.021,-d*.387-.114, t*.45,.051,.028,'tail');
    if (heavy) box(f,y+.128,-.53, t*.71,.07,.226,'sun');
  }
  // 下车体、前倾分层的车首、车体侧裙。
  cut(0,.193,.008, cw+.11,deck-.275,d-.146,.08,'dark');
  cut(0,deck-.17,0, cw+.052,.129,d-.182,.083,'shade');
  cut(0,deck-.057,-.023, cw,.057,d-.281,.094,'coat');
  const front = d*.5;
  box(0,deck-.225,front-.086, cw*.616,.139,.116,'shade');
  box(0,deck-.22,front-.027, cw*.478,.065,.04,'ink');
  box(0,deck-.086,front-.126, cw*.695,.061,.098,'sun');
  tile(cw*.168,deck,front-.245, cw*.104,.142,'snow');
  tile(-cw*.2,deck,front-.222, cw*.183,.104,'sun');
  tile(-cw*.131,deck,front-.321, cw*.206,.098,'sun');
  // 热交换格栅在车尾，后视时仍能辨认车型而非镜像方盒。
  const rear = -d*.5+.26;
  box(0,deck-.026,rear, cw*.594,.05,.195,'ink');
  for (let i = 0; i < 5; i++) {
    box((i-2)*cw*.111,deck+.023,rear, cw*.06,.022,.153,i===0 ? 'rim' : 'alloy');
  }
  for (const s of [-1,1]) {
    const x = s*cw*.39;
    box(x,deck-.069,rear+.01, .14,.11,.192,'dark');
    box(x,deck+.035,rear-.015, .117,.034,.099,s>0 ? 'snow' : 'sun');
    box(x,deck-.198,-front+.085, .167,.105,.103,'gun');
    box(x,deck-.155,-front+.041, .101,.034,.032,'alloy');
  }
  if (heavy) {
    box(0,.22,-front+.085, .51,.185,.113,'gun');
    box(0,.295,-front+.037, .342,.053,.051,'rim');
  }
  const g = finish();
  g.userData.pitch = pitch;
  return g;
}

function turret(heavy) {
  const { box, cut, tile, finish } = kit();
  const base = heavy ? .618 : .505;
  const w = heavy ? 1.151 : .806, d = heavy ? 1.101 : .837;
  const y = heavy ? .966 : .818;
  // 同轴座圈。重坦方肩、双侧护甲；轻坦窄炮盾、圆阶顶与偏置观察镜。
  cut(0,base,0, w*.888,.101,d*.928,.148,'ink');
  cut(0,base+.072,-.029, w,y-base-.126,d,.112,'shade');
  cut(0,base+.124,-.021, w*.965,y-base-.124,d*.927,.129,'coat');
  cut(0,y-.01,-.025, w*.754,.072,d*.717,.087,'coat');
  const roof = y+.062;
  for (const s of [-1,1]) {
    const x = s*w*.408;
    box(x,y-.079,.018, w*.135,.112,d*.531,'sun');
    box(x,y-.132,-d*.374, w*.127,.127,d*.179,'dark');
    box(x,y-.053,-d*.37, .066,.04,d*.139,'edge');
    box(x*.77,y-.132,d*.387, w*.129,.092,.071,'sun');
    if (heavy) {
      box(s*.544,.793,-.016, .114,.159,.53,'dark');
      box(s*.548,.913,.112, .113,.065,.193,'snow');
      box(s*.548,.906,-.121, .115,.059,.177,'sun');
    }
  }
  // 亮色识别带绕到背甲；大色块比亚像素线稿更适合手机观看。
  const stripe = -.19*w, sw = heavy ? .119 : .084;
  tile(stripe,roof,-.028,sw,d*.687,'snow');
  tile(stripe,roof+.003,-d*.135,sw+.108,sw,'snow');
  box(stripe,y-.067,-d*.416, sw,.075,d*.129,'snow');
  box(stripe,y-.15,-d*.51, sw,.097,.067,'snow');
  tile(-.025,roof,.16*d,w*.178,d*.135,'sun');
  tile(.086*w,roof,.224*d,w*.13,d*.105,'sun');
  const hx = .128*w, hz = -.119*d, hw = heavy ? .331 : .242;
  cut(hx,roof,hz, hw,.041,hw,.052,'ink');
  cut(hx,roof+.041,hz, hw-.054,heavy ? .052 : .023,hw-.045,.051,'sun');
  tile(hx,roof+(heavy ? .093 : .064),hz, hw*.478,.047,'shade');
  if (heavy) {
    box(.145,1.114,-.157, .132,.044,.069,'alloy');
    box(.211,roof,.176, .154,.051,.128,'ink');
    tile(.211,roof+.051,.193,.108,.063,'lens');
    for (const s of [-1,1]) box(s*.223,.862,.452,.11,.158,.116,'gun');
  } else {
    box(.21,.874,.115,.096,.055,.102,'dark');
    tile(.21,.929,.121,.066,.068,'lens');
  }
  const ax = -.288*w, az = -.386*d, tip = heavy ? 1.164 : .944;
  box(ax,y-.069,az,.073,.094,.078,'gun');
  box(ax,y+.015,az,.036,tip-y-.032,.033,'alloy');
  box(ax,tip-.038,az,.046,.038,.049,'lamp');
  // 炮盾固定、炮管独立后坐，原点在环座正中，旋转时炮口始终对准 aim。
  const [height, length] = heavy ? MUZZLE.guardian : MUZZLE.scout;
  const bore = height-GROUND, wall = heavy ? .18 : .125;
  box(0,bore-wall*.84,d*.459, wall*2.25,wall*1.476,.219,'dark');
  box(0,bore-wall*.685,d*.507, wall*1.755,wall*1.252,.243,'sun');
  box(0,bore-wall*.596,d*.58, wall*1.368,wall*1.19,.151,'gun');
  const from = d*.501, shaft = length-from-.086;
  box(0,bore-wall*.5,from+shaft*.5, wall,wall,shaft,'alloy',GUN);
  box(0,bore+wall*.49,from+shaft*.48, wall*.62,.015,shaft*.88,'rim',GUN);
  box(0,bore-wall*.566,length-.284, wall*1.123,wall*1.132,.092,heavy ? 'snow':'coat',GUN);
  const muzzle = heavy ? .247 : .17;
  box(0,bore-muzzle*.5,length-.118, muzzle,muzzle,.21,'ink',GUN);
  box(0,bore-muzzle*.521,length-.142, muzzle*1.065,muzzle*1.042,.102,'tread',GUN);
  box(0,bore-muzzle*.28,length-.017, muzzle*.56,muzzle*.56,.034,'boot',GUN);
  return finish();
}

function commandFlag(){
  const {box,finish}=kit();
  // 令旗随车移动，旗面迎向镜头；金边和白色折线在小屏上也可辨认。
  box(0,.53,0,.12,.31,.12,'dark');
  box(0,.84,0,.055,1.46,.055,'rim');
  box(0,2.3,0,.112,.108,.112,'lamp');
  for(let i=0;i<8;i++){
    const x=-.09-i*.12,y=1.49+.06*Math.sin(i*.78);
    box(x,y,0,.124,.69,.075,i%4===3?'shade':'coat');
    box(x,y+.69,0,.124,.065,.08,'lamp');
    box(x,y,0,.124,.065,.08,'sun');
    if(i>0&&i<7)box(x,y+.43-Math.abs(i-3.5)*.078,.04,.12,.14,.029,'snow');
  }
  return finish();
}

// 一组几何同时服务两军。pose.x 是当前步幅或履带偏移，y 是后坐距离，
// z 是受击强度，w 是阵营。色块在世界空间取光，不随部队转向一起旋转。
const vertexShader = /* glsl */ `
  attribute vec3 redPaint;
  attribute float part;
  attribute vec4 pose;
  varying vec3 tint;
  void main() {
    vec3 p = position;
    if (abs(part) == 1.0) {
      float gait = part * pose.x;
      p.z -= gait * (0.63-p.y) * 0.29;
      p.y += max(gait,0.0)*0.021;
    } else if (abs(part) == 2.0) {
      float stride = sign(part) * pose.x;
      p.z += stride * (0.154 - 0.39*p.y);
      p.y += 0.087 * max(0.0, stride);
    } else if (part == 3.0) {
      p.z -= pose.y;
    } else if (part == 4.0) {
      p.z += pose.x;
    }
    vec3 n = normalize(mat3(instanceMatrix) * normal);
    float direct = max(dot(n, normalize(vec3(-6.0, 11.0, 4.0))), 0.0);
    vec3 lighting = vec3(0.43, 0.48, 0.59) + vec3(0.68, 0.59, 0.39) * direct + 0.078 * n.y;
    tint = mix(mix(color,redPaint,pose.w) * lighting, vec3(1.0, 0.90, 0.69), pose.z * 0.92);
    gl_Position = projectionMatrix * (modelViewMatrix * (instanceMatrix * vec4(p,1.0)));
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 tint;
  void main() {
    gl_FragColor = vec4(tint,1.0);
    #include <colorspace_fragment>
  }
`;

// 每类两次绘制：腿 / 上身，或车体 / 炮塔；仅指挥车出场时增加令旗批次。
function makeBatch(scene, geometry, material, name, capacity) {
  const pose = new InstancedBufferAttribute(new Float32Array(4*capacity), 4);
  pose.setUsage(DynamicDrawUsage);
  geometry.setAttribute('pose', pose);
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

// 纯 Y 轴旋转的矩阵直接写入复用缓冲区，不为每个实体创建 Matrix/Vector。
function stamp(mesh, x, y, z, angle, motion, recoil, flash, team, scale=1) {
  const idx = mesh.count++, i = idx*16, j = idx*4;
  const mat = mesh.instanceMatrix.array, pose = mesh.geometry.attributes.pose.array;
  const s = Math.sin(angle)*scale, c = Math.cos(angle)*scale;
  mat[i] = c; mat[i+1] = 0; mat[i+2] = -s; mat[i+3] = 0;
  mat[i+4] = 0; mat[i+5] = scale; mat[i+6] = 0; mat[i+7] = 0;
  mat[i+8] = s; mat[i+9] = 0; mat[i+10] = c; mat[i+11] = 0;
  mat[i+12] = x; mat[i+13] = y; mat[i+14] = z; mat[i+15] = 1;
  pose[j] = motion; pose[j+1] = recoil; pose[j+2] = flash; pose[j+3] = team;
}

export class Troops {
  constructor(scene) {
    this.scene = scene;
    this.material = new ShaderMaterial({ vertexColors: true, vertexShader, fragmentShader, toneMapped: false });
    this.capacity = 32;
    this.meshes = [];
    for (const [name, geometry] of [
      ['rifle/boots', boots()], ['rifle/crew', trooper()],
      ['scout/tracks', chassis(false)], ['scout/turret', turret(false)],
      ['guardian/tracks', chassis(true)], ['guardian/turret', turret(true)],
      ['commander/flag',commandFlag()],['rocket/rack',launcher()],['heli/hull',helicopter(false)],['heli/rotor',helicopter(true)]
    ]) this.meshes.push(makeBatch(scene, geometry, this.material, name, this.capacity));
  }

  // 只在实际编队超过上限时倍增，重开关卡复用所有缓冲。
  grow(size) {
    while (size > this.capacity) this.capacity *= 2;
    for (let i = 0; i < this.meshes.length; i++) {
      const old = this.meshes[i];
      old.removeFromParent();
      old.dispose();
      old.geometry.dispose(); // 释放旧 VAO 和属性缓冲；静态顶点数组原样复用。
      this.meshes[i] = makeBatch(this.scene, old.geometry, this.material, old.name, this.capacity);
    }
  }

  draw(units, time = 0) {
    if (!this.meshes.length) return;
    if (units.length > this.capacity) this.grow(units.length);
    const meshes = this.meshes;
    for (let i = 0; i < meshes.length; i++) meshes[i].count = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u || u.state === 'dead') continue;
      const group = u.type === 'rifle' ? 0 : u.type === 'scout'||u.type==='rocket' ? 2 : u.type === 'guardian' ? 4 : -1;
      if(u.type==='heli'){
        const h=2.06+.1*Math.sin(time*4)+Math.max(0,1-(time-u.joined))*2;
        stamp(meshes[8],u.x,h,u.z,u.aim,0,0,u.hitFlash,0);
        stamp(meshes[9],u.x,h,u.z,time*22,0,0,u.hitFlash,0);
        continue;
      }
      if (group < 0) continue;
      if (u.team !== 'blue' && u.team !== 'red') continue;
      const team = u.team === 'red' ? 1 : 0;
      const phase = u.phase ?? 0, yaw = u.angle ?? 0, aim = u.aim ?? yaw;
      const moving = u.moving ?? (u.state === 'move' || u.state === 'seek');
      const recoil = Math.max(0, Math.min(1, u.recoil || 0)) * MUZZLE[u.type][2];
      const flash = Math.max(0, Math.min(1, u.hitFlash || 0));
      let motion, y;
      if (group === 0) {
        motion = moving ? Math.sin(time*14.5+phase) : 0;
        y = GROUND + (moving ? .045*Math.abs(motion) : .005*Math.sin(time*3.7+phase));
      } else {
        const turn = phase + time * (group === 2 ? 10.7 : 7.1);
        motion = moving ? (turn - Math.floor(turn) - .5)*meshes[group].geometry.userData.pitch : 0;
        y = GROUND + (moving ? .013*(1+Math.sin(turn*2.6)) : 0);
      }
      const scale=u.commander?1.3:1;
      stamp(meshes[group], u.x, group ? y : GROUND, u.z, yaw, motion, 0, flash, team,scale);
      stamp(meshes[u.type==='rocket'?7:group+1], u.x, y, u.z, aim, motion, recoil, flash, team,scale);
      if(u.commander){
        const s=Math.sin(yaw),c=Math.cos(yaw);
        stamp(meshes[6],u.x+.65*c-.76*s,y,u.z-.65*s-.76*c,.12,0,0,flash,team,scale);
      }
    }
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.attributes.pose.needsUpdate = true;
    }
  }

  dispose() {
    if (!this.meshes.length) return;
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
    }
    this.material.dispose();
    this.meshes.length = 0;
  }
}
