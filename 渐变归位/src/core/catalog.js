// 每幅画的四行左右控制色。所有网格共用这张连续色场，图鉴和导出也取同一组颜色。
const paints = [
  ['橘子海','sea',   'FFE16B FF725D FFA18D EF60BA E392E4 8056F5 59E2F2 4167EF'],
  ['薄荷湾','ridge', 'FFF39A 50DB95 A1F8CF 24B5AE 5DDAF7 247ACD 627EEE 343781'],
  ['樱花粉','petal', 'F8F59A E2928E FFB19D EE4689 FFA2D9 AD42B5 C08EEF 672296'],
  ['星河夜','stars', '75E6FA 6072FE 679AEE 3F33A4 9864DB 53156E FA88BD AE2366'],
  ['青柠夏','balloon','FFF799 B0DD38 FFB451 5DB037 F08965 138C6C D95593 155A79'],
  ['珊瑚屿','sea',   'FFE961 F77827 FFB39C D94450 F27DD4 B13882 A470F5 471485'],
  ['雾霾蓝','ridge', 'DCF6FB 8EB5E0 8FDBD0 6680B3 41A6C4 434B87 4167BA 1D1F4A'],
  ['莓果露','petal', 'FDF7AC FB7A70 F6AB81 CE2E7F D763B0 8230AF 8654D3 3B1785'],
  ['极光绿','aurora','D0FF8D 2BDA8C 57EDBE 079B93 44A9DE 18568A 6F64D8 142355'],
  ['葡萄冰','stars', 'FCB9EB B870FF BA98FF 7146F9 80A3F4 4624A8 45D3EF 141958'],
  ['杏仁茶','balloon','FCF4B6 ECB45C FEC09D DA6D37 FB8A86 9B3C4E D85A8F 5A154E'],
  ['深海蓝','sea',  '85FBD4 489CF8 31C3DD 334CBD 1480B6 392075 113F6F 370D40'],
  ['落霞紫','ridge','FFE9AA F894D3 FF9E97 C151D8 D85C93 5936C2 79397C 17124E'],
  ['白桃汽水','petal','FFFFB0 FD798A F5DB72 EE5B8C DB9769 A5428D E64A74 5B105F'],
  ['月光湖','stars','AAF1FD 8186F6 61C7DE 5439BC 3F84B7 450F7D 223C6B 370839'],
  ['风铃草','balloon','92F9CF 6CA2FF 42D9AB 6652E7 239CA6 651B99 265890 420D49'],
  ['萤火森','aurora','FCFB7A 30DF82 96D642 09A5A4 4B9553 1066A1 135844 2C1C76'],
  ['日落巡游','sea', 'FFEE60 FF724D EFAA68 E3108C DF6168 8040B5 942F71 24126E']
]
export const THEMES=paints.map(([name,art,colors],id)=>{
  const codes=colors.split(' ').map(c=>'#'+c)
  return {id,name,art,palette:Array.from({length:4},(_,i)=>codes.slice(i*2,i*2+2))}
})
export const VERSION=1
export const DIFFICULTY=['入门','进阶','高级']
const cycles=[
  [3],[4],[2,3],[3,3],[3,2,2],[4,2,2],
  [7],[5,4],[4,4,3],[5,3,3,2],[5,3,3,2,2],[5,4,3,2,2,2],
  [14],[10,7],[8,7,5],[7,6,5,5],[9,7,6,4],[9,7,6,5,3]
]
// 不调用系统随机数。日期、版本相同即可跨设备重放题目。
function generator(key){
  let seed=2166136261
  for(const ch of key)seed=Math.imul(seed^ch.charCodeAt(0),16777619)
  return n=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
}
function create(key,theme,tier,groups,draw,diag=0) {
  const cols=tier+3,rows=cols+1,size=cols*rows
  const anchors=tier===0?[0,cols-1,size-cols,size-1]:tier===1?(diag?[cols-1,size-cols]:[0,size-1]):[]
  const ids=Array.from({length:size},(_,i)=>i).filter(i=>!anchors.includes(i))
  for(let j=ids.length-1;j>0;j--){
    const k=draw(j+1)
    ;[ids[k],ids[j]]=[ids[j],ids[k]]
  }
  const loops=groups.map(k=>ids.splice(0,k))
  if(key==='c01')loops[0]=[1,5,10]
  return {key,theme,...THEMES[theme],tier,cols,rows,anchors,loops,
    minimumDistance:[.060,.042,.035][tier],best:groups.reduce((a,k)=>a+k-1,0)}
}
export const STAGES=THEMES.map((t,i)=>{
  const key='c'+String(i+1).padStart(2,'0')
  return {...create(key,i,Math.floor(i/6),cycles[i],generator(VERSION+key),i%2),number:i+1}
})
export const today=(ms=Date.now())=>new Date(ms+8*3600000).toISOString().slice(0,10)
export function daily(date=today()){
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)
    throw Error('日期无效')
  const draw=generator('gradient/day/'+VERSION+'/'+date)
  const theme=draw(THEMES.length), groups=cycles[7+draw(5)]
  return {...create('d'+date,theme,1,groups,draw,draw(2)),date}
}
export function findLevel(key){
  if(typeof key!=='string')return
  if(key[0]==='d'){try{return daily(key.slice(1))}catch{return}}
  return STAGES.find(level=>level.key===key)
}
export const label=level=>level.date?'每日挑战 · '+level.date:'第 '+level.number+' 关 · '+DIFFICULTY[level.tier]
