import {center,ratio,lowPower} from './board.js'
import {clamp} from '../core/color.js'
import {locked} from '../core/level.js'

const TAU=2*Math.PI
const hand=new Path2D('M-6 6 L-6 -13 A6 6 0 0 1 6 -13 L6 0 Q13 -5 17 2 Q24 -1 27 6 Q36 4 36 14 C36 29 32 29 28 39 L2 39 Q0 34 -9 26 L-20 13 Q-22 5 -14 6 L-6 12 Z')
const star=new Path2D('M0 -1 Q.12 -.12 .85 0 Q.12 .12 0 1 Q-.12 .12 -.85 0 Q-.12 -.12 0 -1')
export function glint(c,x,y,s,color,angle=0){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(angle)
  c.fillStyle=color;c.fill(star);c.restore()
}
function outline(c,x,y,w,h,r){
  c.beginPath();c.roundRect(x-w*.5,y-h*.5,w,h,r)
}
export class Light {
  constructor(canvas){
    this.el=canvas
    // 使用与渐变底图一致的读写路径，避免首个扫光帧触发图形管线编译。
    this.ctx=canvas.getContext('2d',{willReadFrequently:true})
    this.pool=Array.from({length:lowPower?55:128},()=>({life:0}))
    this.index=0
    this.halo=new Float64Array(30).fill(-Infinity)
  }
  resize(rect,level){
    this.level=level
    const {cols,rows}=level
    this.r=rect
    const d=ratio()
    const w=Math.round(innerWidth*d),h=Math.round(innerHeight*d)
    if(this.el.width!==w)this.el.width=w
    if(this.el.height!==h)this.el.height=h
    this.ctx.setTransform(d,0,0,d,0,0)
    this.u=rect.width/cols;this.v=rect.height/rows
    this.centers=Array.from({length:cols*rows},(_,i)=>center(i,rect,level))
    this.area=new Path2D()
    this.area.roundRect(rect.left+.026*this.u,rect.top+.026*this.v,rect.width-.052*this.u,rect.height-.052*this.v,this.u*.115)
  }
  clear(){
    this.ctx.clearRect(0,0,innerWidth,innerHeight)
  }
  reset(){
    this.halo.fill(-Infinity)
    for(const p of this.pool)p.life=0
    this.clear()
  }
  burst(i,now,n,large=false){
    const [x,y]=this.centers[i]
    if(!large)this.halo[i]=now
    const size=this.u
    for(let k=0;k<n;k++){
      const angle=(k+Math.random())*TAU/n
      const p=this.pool[this.index++%this.pool.length]
      p.t=now+(large?(i%this.level.cols)*340/(this.level.cols-1)+Math.random()*360:Math.random()*80)
      p.life=large?840+Math.random()*650:380+Math.random()*300
      p.star=k%3===0
      p.color=['#fff','#fffacd','#ffdc66','#fff'][k%4]
      const dx=Math.cos(angle),dy=Math.sin(angle)
      p.x=x+dx*size*.39;p.y=y+dy*size*.39
      p.vx=(large?(x-innerWidth*.5)*.65+dx*size*1.18:dx*size*.37)
      p.vy=(large?(y-innerHeight*.5)*.4+dy*size*1.14-size*.45:dy*size*.42)
      p.size=(p.star?.093:.028)*(.55+Math.random()*.7)*size
      p.angle=angle;p.large=large
    }
  }
  victory(now){
    const n=this.centers.length
    for(let i=0;i<n;i++)this.burst(i,now,Math.floor(this.pool.length/n),true)
  }
  selected(i,lift){
    const [x,cy]=this.centers[i],c=this.ctx,u=this.u,v=this.v
    const y=cy-v*.052*lift,w=u*(.95+.05*lift),h=v*(.95+.05*lift)
    c.save()
    c.beginPath()
    c.rect(0,0,innerWidth,innerHeight)
    c.roundRect(x-w*.5,y-h*.5,w,h,u*.12)
    c.clip('evenodd')
    c.shadowColor='#28397198';c.shadowBlur=u*.12*ratio();c.shadowOffsetY=u*.076*ratio()
    c.fillStyle='#284c7a';c.fillRect(x-w*.49,y-h*.44,w*.98,h*.91)
    c.restore()
    c.save()
    outline(c,x,y,w,h,u*.12)
    c.strokeStyle='#fff';c.lineWidth=u*.043;c.shadowColor='#fcfdff';c.shadowBlur=u*.055*ratio()
    c.stroke()
    glint(c,x-w*.38,y-h*.48,u*.102,'white')
    glint(c,x+w*.425,y+h*.456,u*.072,'#fffacc')
    c.restore()
  }
  suggest(i){
    const c=this.ctx,[x,y]=this.centers[i],u=this.u,v=this.v
    c.save()
    c.strokeStyle='#fffce4';c.shadowColor='#ffe250';c.shadowBlur=8*ratio()
    c.lineWidth=u*.038;outline(c,x,y,.89*u,.89*v,.095*u);c.stroke()
    glint(c,x+u*.35,y-v*.43,u*.13,'#fff')
    c.translate(x+u*.16,y+v*.26)
    c.scale(u/110,u/110);c.rotate(-.32)
    c.fillStyle='#fff';c.lineJoin='round';c.lineWidth=2.8;c.strokeStyle='#365c94'
    c.shadowColor='#10459066';c.shadowOffsetY=5;c.shadowBlur=6
    c.fill(hand);c.shadowColor='transparent';c.stroke(hand)
    c.restore()
  }
  fixed(i,progress){
    const c=this.ctx,[x,y]=this.centers[i]
    c.save()
    c.lineWidth=this.u*.022;c.strokeStyle='#fff'
    c.globalAlpha=1-progress
    c.beginPath();c.arc(x,y,(.15+progress*.14)*this.u,0,TAU);c.stroke()
    c.restore()
  }
  steady(board){
    const c=this.ctx
    c.save()
    c.lineWidth=this.u*.016
    c.strokeStyle='#ffffff5c'
    for(let i=0;i<board.length;i++){
      if(i!==board[i]||locked(i,this.level))continue
      const [x,y]=this.centers[i]
      outline(c,x,y,this.u*.918,this.v*.916,this.u*.103);c.stroke()
    }
    c.restore()
  }
  fusion(field,t){
    const c=this.ctx,r=this.r
    c.save()
    c.clip(this.area)
    const a=clamp((t-100)/720),s=clamp(t/1140)
    c.globalAlpha=a*a*(3-2*a)
    c.drawImage(field,r.left,r.top,r.width,r.height)
    c.translate(r.left+(s*1.85-.44)*r.width,r.top+r.height/2)
    c.rotate(.29)
    c.globalAlpha=Math.sin(Math.PI*s)
    // 弧形光带的柔光尾部和细亮边分别着色。
    const radius=r.height*1.22
    const band=c.createRadialGradient(-radius,0,0,-radius,0,radius*1.26)
    for(const [stop,color] of [[0,'#fff0'],[.52,'#fff0'],[.715,'#fff9d933'],[.78,'#fffada99'],[.788,'#fffffbca'],[.799,'#ffffff64'],[.91,'#fff0'],[1,'#fff0']])band.addColorStop(stop,color)
    c.fillStyle=band;c.fillRect(-r.width,-r.height,2*r.width,2*r.height)
    c.restore()
    if(t>400)for(let i=0;i<11;i++){
      const p=clamp((t-400-i*45)/740)
      glint(c,r.left+r.width*(.09+((i*7)%11)/12),r.top+r.height*(.12+((i*13)%9)/11),this.u*.101*Math.sin(Math.PI*p),'#fffdf1')
    }
  }
  animate(now) {
    const c=this.ctx
    for(let i=0;i<this.centers.length;i++){
      const t=(now-this.halo[i])/490
      if(t<0 || t>=1)continue
      const [x,y]=this.centers[i]
      c.save()
      c.globalAlpha=(1-t)**2
      outline(c,x,y,this.u*.95,this.v*.95,this.u*.12)
      c.fillStyle='#fffbdc66';c.fill()
      c.shadowColor='#fff5ad';c.shadowBlur=this.u*.065*ratio()
      c.lineWidth=this.u*.038;c.strokeStyle='white'
      outline(c,x,y,this.u*(.88+.29*t),this.v*(.88+.29*t),this.u*(.1+.14*t));c.stroke()
      c.restore()
    }
    c.save()
    for(const p of this.pool){
      if(!p.life || p.t>now)continue
      const t=(now-p.t)/p.life
      if(t>=1){p.life=0;continue}
      const d=1-(1-t)**2
      const x=p.x+p.vx*d,y=p.y+p.vy*d+this.v*(p.large?.57:.12)*t*t
      const size=p.size*(1-t*t)
      c.globalAlpha=clamp(t*7)*(1-t*t)
      if (p.star)glint(c,x,y,size,p.color,p.angle+t*1.4)
      else {c.fillStyle=p.color;c.beginPath();c.arc(x,y,size,0,TAU);c.fill()}
    }
    c.restore()
  }
}
