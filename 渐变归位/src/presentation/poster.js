import {glint} from './light.js'

function type(c,text,x,y,size,color,weight=900,align='left'){
  c.fillStyle=color;c.font=weight+' '+size+'px Wave, sans-serif'
  c.textAlign=align;c.textBaseline='alphabetic';c.fillText(text,x,y)
}
function line(c,x,y,w,h,color){
  c.beginPath();c.roundRect(x,y,w,h,h*.5);c.fillStyle=color;c.fill()
}
import {label} from '../core/catalog.js'
import {gradient,surface} from './board.js'
import {fieldFor} from '../core/color.js'

function shore(c){
  const glow=c.createRadialGradient(451,410,5,451,410,278)
  glow.addColorStop(0,'#fff9bd99');glow.addColorStop(1,'#fff9bd00')
  c.fillStyle=glow;c.fillRect(0,20,900,770)
  c.fillStyle='#fffde8';c.beginPath()
  c.arc(450,443,96,Math.PI,2*Math.PI);c.fill()
  line(c,0,444,900,3,'#fff8dc94')
  for(let i=0;i<53;i++){
    const t=i/53
    const w=(1-t)*169*(.65+Math.cos(i*8.43)*.32)+4
    const x=450+Math.sin(i*6.86)*27+Math.sin(i*1.83)*51*t
    line(c,x-w/2,450+223*t,w,3+(i%4)*1.4,'rgba(255,248,207,'+(.92-.86*t)+')')
  }
  for(let i=0;i<58;i++){
    const t=(i*13%59)/59
    line(c,i*113.8%840,450+t*350,9+83*(i%9)/9,1+i%4,'#fff4')
  }
  for(let i=0;i<15;i++){
    glint(c,71+((i*211)%764),68+(i*311)%672,5+i%6*3,'#fffbea')
  }
  c.fillStyle='#fff';c.translate(591,255)
  for(const [x,y,s] of [[0,0,1],[90,-50,.67],[-58,-56,.45]]){
    c.save();c.translate(x,y);c.scale(s,s)
    c.beginPath();c.moveTo(-46,-13)
    c.quadraticCurveTo(-17,-18,0,-1);c.quadraticCurveTo(15,-22,48,-24)
    c.quadraticCurveTo(13,-15,1,13);c.quadraticCurveTo(-11,-7,-46,-13);c.fill();c.restore()
  }
}

const TAU=Math.PI*2
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}
function moon(c,x,y,r){
  c.save()
  c.fillStyle='#fff9e7'
  c.beginPath();c.arc(x,y,r,Math.PI*.11,Math.PI*1.39)
  c.arc(x+r*.34,y-r*.34,.754*r,Math.PI*1.156,Math.PI*.344,true)
  c.fill();c.restore()
}
function hills(c,seed){
  for(let i=0;i<4;i++){
    c.beginPath()
    c.moveTo(-30,1350)
    for(let x=-30;x<=940;x+=4){
      const a=x/113+seed+i
      c.lineTo(x,505+i*87+Math.sin(a)*54+Math.sin(a*2.73)*19+Math.cos(a*.56)*55)
    }
    c.lineTo(950,1350);c.closePath()
    c.fillStyle=['#fff6f444','#fff8f33d','#4f43842e','#17164633'][i];c.fill()
  }
}
function night(c,level){
  for(let i=1;i<=82;i++)circle(c,(i*313)%921,((i*251+level.id*77)%1179)-177,1.2+(i%3),'#fff9')
  if(level.art==='aurora'){
    for(let j=0;j<3;j++){
      const color=['#f6ffb3','#92ffda','#c1faff'][j]
      for(let x=0;x<=900;x+=3){
        const y=358+62*j+86*Math.sin(x/132+level.id+j*.9)+45*Math.cos(x/83)
        const grad=c.createLinearGradient(x,y-450,x,y+46)
        grad.addColorStop(0,color+'00');grad.addColorStop(.84,color+'42');grad.addColorStop(.93,color+'a0');grad.addColorStop(1,color+'00')
        c.fillStyle=grad;c.fillRect(x,y-450,3,496)
      }
    }
    hills(c,level.id)
    return
  }
  if(level.art==='stars'){
    const points=[[132,368],[222,318],[282,410],[218,548],[391,585],[539,497],[657,524],[715,599]]
    c.save();c.strokeStyle='#ffffff66';c.lineWidth=3;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.stroke()
    for(const [x,y] of points)glint(c,x,y,20,'#fff')
    c.restore()
    for(let i=0;i<3;i++){
      const x=460+i*145,y=228+155*i
      const tail=c.createLinearGradient(x,y,x+210,y-120)
      tail.addColorStop(0,'#fff');tail.addColorStop(1,'#ffffff00')
      c.strokeStyle=tail;c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(x+210,y-120);c.stroke()
      glint(c,x,y,14,'#ffffe5')
    }
  }else hills(c,level.id)
  moon(c,645,274,85)
}
function flower(c,x,y,r,angle){
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(angle)
  for(let j=0;j<5;j++){
    c.rotate(TAU/5)
    c.fillStyle=['#ffeef6','#fff9f2','#fff1e7','#ffeaed','#fff9ff'][j]
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.61,-.48,-.32,-.99,-.1,-1)
    c.lineTo(0,-.87);c.lineTo(.1,-1);c.bezierCurveTo(.42,-.96,.6,-.45,0,0);c.fill()
  }
  circle(c,0,0,.13,'#ffbd62')
  for(let i=0;i<8;i++){c.rotate(TAU/8);circle(c,0,.24,.041,'#ee7597')}
  c.restore()
}
function petals(c,id){
  for(let k=0;k<2;k++){
    c.save()
    if(k){c.translate(900,834);c.rotate(Math.PI)}
    c.beginPath();c.moveTo(912,134);c.bezierCurveTo(745,101,692,336,485,307)
    c.quadraticCurveTo(650,364,815,174);c.lineTo(915,178);c.closePath()
    c.fillStyle='#7621644d';c.fill()
    for(let j=0;j<16;j++){
      const x=915-j*25
      const y=166+146*Math.pow(j/15,.83)+Math.sin(j*4.93)*65
      flower(c,x,y,24+((j*37+id*17)%47),j*2.34)
    }
    c.restore()
  }
  for(let i=0;i<25;i++){
    c.save();c.translate((i*197+id*47)%900,((i*181)%712)+95);c.rotate(i*.73)
    c.fillStyle='#fff3f5b8';c.beginPath();c.ellipse(0,0,7,17,0,0,TAU);c.fill();c.restore()
  }
}
function balloons(c,id){
  hills(c,id)
  for(const [x,y,size] of [[292,374,.89],[651,268,.58],[485,500,.28]]){
    c.save();c.translate(x,y);c.scale(size,size)
    for(const w of [1,.63,.28]){
      c.save();c.scale(w,1);c.fillStyle=w===.63?'#ff9b69':'#fff6da'
      c.beginPath();c.moveTo(-20,119);c.bezierCurveTo(-185,-35,-78,-112,0,-112)
      c.bezierCurveTo(78,-112,185,-35,20,119);c.fill();c.restore()
    }
    c.strokeStyle='#fff6da';c.lineWidth=5;c.beginPath()
    c.moveTo(-20,117);c.lineTo(-15,153);c.lineTo(15,153);c.lineTo(20,117);c.stroke()
    line(c,-22,142,44,25,'#fff1d1');c.restore()
  }
}
// 图鉴、无字壁纸和成绩海报共享同一幅画，装饰始终等比绘制。
function artwork(c,field,level,x,y,w,h,r=0){
  c.save()
  c.beginPath();c.roundRect(x,y,w,h,r);c.clip()
  c.drawImage(field,x,y,w,h)
  const scale=w/842
  c.translate(x+w/2,y+h/2)
  c.scale(scale,scale);c.translate(-450,-415)
  c.save()
  if(level.art==='sea')shore(c)
  else if(level.art==='petal')petals(c,level.id)
  else if(level.art==='balloon')balloons(c,level.id)
  else night(c,level)
  c.restore()
  for(let j=0;j<16;j++)glint(c,68+(211*j+level.id*18)%753,170+(311*j)%589,6+(j%6)*2,'#fffbea')
  c.restore()
}
export function illustration(level,w=360,h=310){
  const canvas=surface(w,h),c=canvas.getContext('2d')
  const field=gradient(fieldFor(level),w>500?180:52,w>500?320:64)
  artwork(c,field,level,0,0,w,h)
  return canvas
}
export function paintPoster(el,field,result,level){
  const c=el.getContext('2d',{willReadFrequently:true})
  const {steps,percent,rank,best}=result
  const ink='#254477'
  c.fillStyle='#fffdf8';c.fillRect(0,0,900,1260)
  artwork(c,field,level,29,29,842,772,41)
  c.save()
  c.shadowColor='#3c275e5e';c.shadowBlur=10;c.shadowOffsetY=3
  type(c,level.name,71,143,72,'#fff')
  type(c,label(level),74,198,32,'#fff',800)
  type(c,'渐变归位',816,748,35,'#fff',900,'right')
  c.restore()
  type(c,'丝滑度',69,889,42,ink)
  const color=c.createLinearGradient(0,919,0,1026)
  color.addColorStop(0,'#449de5');color.addColorStop(1,'#545dcc')
  const num=String(percent)
  type(c,num,60,1030,146,color)
  type(c,'%',68+c.measureText(num).width,1028,76,color)
  line(c,438,856,3,182,'#dbe1ef')
  type(c,'用了',489,908,38,ink)
  type(c,steps+' 步',485,1013,Math.min(68,220/(String(steps).length*.66+1.4)),ink)
  c.save()
  c.translate(749,941);c.rotate(-.21)
  c.strokeStyle='#f36e53';c.lineWidth=7
  c.beginPath();c.arc(0,0,88,0,2*Math.PI);c.stroke()
  c.lineWidth=2;c.setLineDash([4,4])
  c.beginPath();c.arc(0,0,76,0,2*Math.PI);c.stroke()
  type(c,rank,0,18,rank.length===2?56:38,'#ef664f',900,'center')
  for(const y of [-48,47])glint(c,0,y,14,'#f36e53')
  c.restore()
  type(c,'丝滑度 = 最少步数（'+best+' 步）÷ 实际步数 × 100%',450,1107,32,'#5b6f96',700,'center')
  line(c,64,1144,772,3,'#e6eaf4')
  type(c,'我用了 '+steps+' 步，你呢？',450,1216,42,ink,900,'center')
  el.setAttribute('aria-label',level.name+'，'+rank+'，用了'+steps+'步，丝滑度'+percent+'%，最少步数除以实际步数')
}
