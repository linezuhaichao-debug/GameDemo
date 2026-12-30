import {LEVEL} from './level.js'
export const clamp = t => Math.max(0,Math.min(t,1))
const linear = v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4
const byte = v => Math.round(255*clamp(v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055))

export function toLab(rgb) {
  const [r,g,b] = rgb.map(c=>linear(c/255))
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
  return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,
    .0259040371*l+.7827717662*m-.808675766*s]
}
function rgb([L,a,b]) {
  const l=(L+.3963377774*a+.2158037573*b)**3
  const m=(L-.1055613458*a-.0638541728*b)**3
  const s=(L-.0894841775*a-1.291485548*b)**3
  return [byte(4.0767416621*l-3.3077115913*m+.2309699292*s),
    byte(-1.2684380046*l+2.6097574011*m-.3413193965*s),
    byte(-.0041960863*l-.7034186147*m+1.707614701*s)]
}
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)
export function minDistance(tiles) {
  const labs = tiles.map(t=>toLab(t.rgb))
  let min = Infinity
  labs.forEach(([L,a,b],i)=> {
    for(let j=0;j<i;j++) min = Math.min(min,Math.hypot(L-labs[j][0],a-labs[j][1],b-labs[j][2]))
  })
  return min
}

export function fieldFor(level,verify=true){
  const {cols,rows,palette}=level
  const controls=palette.map(row=>row.map(hex=>toLab(hex.match(/\w\w/g).map(c=>parseInt(c,16)))))
  // 以格心为整数坐标，四排控制色连续插值，边缘平滑延展。
  // 一条扫描线共用同一对左右端点，绘制底图时只在换行时重算。
  let rowY,left,right
  function sample(x,y){
    if(y!==rowY||!left){
      rowY=y
      const h=y*(controls.length-1)/(rows-1)
      const i=Math.min(controls.length-2,Math.max(0,Math.floor(h)))
      const off=h-i
      const v=off<0?.33*Math.tanh(off/.33):off>1?1+.105*Math.tanh((off-1)/.105):off
      left=mix(controls[i][0],controls[i+1][0],v)
      right=mix(controls[i][1],controls[i+1][1],v)
    }
    const u=(x+.08)/(cols-1+.16)
    return rgb(mix(left,right,u))
  }
  const tiles=Array.from({length:cols*rows},(_,id)=>({
    id,target:id,rgb:sample(id%cols,Math.floor(id/cols)),dots:1+id%cols,lines:1+Math.floor(id/cols)
  }))
  const distance=minDistance(tiles)
  if(verify && distance<level.minimumDistance)throw Error(level.name+' 色差不足 '+distance)
  return {sample,tiles,distance,level}
}
export const {sample,tiles}=fieldFor(LEVEL)
