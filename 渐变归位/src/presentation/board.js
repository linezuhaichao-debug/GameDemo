import { Scene, OrthographicCamera, WebGLRenderer, PlaneGeometry, Mesh, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, LinearFilter } from 'three'
import {locked} from '../core/level.js'

export function surface(w,h=w) {
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el
}
export function gradient({sample,level},w=120,h=160,col=(level.cols-1)/2,row=(level.rows-1)/2,spanX=level.cols,spanY=level.rows) {
  const el=surface(w,h)
  // 这张像素底图会反复被光效与海报读取，避免先上传再跨后端读回。
  const ctx=el.getContext('2d',{willReadFrequently:true})
  const pixels=ctx.createImageData(w,h)
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const pos=(y*w+x)*4
    const c=sample(col+((x+.5)/w-.5)*spanX,row+((y+.5)/h-.5)*spanY)
    pixels.data[pos]=c[0];pixels.data[pos+1]=c[1];pixels.data[pos+2]=c[2];pixels.data[pos+3]=255
  }
  ctx.putImageData(pixels,0,0)
  return el
}
function padlock(c) {
  c.save()
  c.translate(128,128)
  c.shadowColor='#4d3f8a6b';c.shadowBlur=5;c.shadowOffsetY=3
  c.lineWidth=5.8
  c.strokeStyle=c.fillStyle='#fff'
  c.beginPath()
  c.moveTo(-11,-1);c.lineTo(-11,-9);c.arc(0,-9,11,Math.PI,0);c.lineTo(11,-1)
  c.stroke()
  c.beginPath()
  c.roundRect(-18,-4,36,27,7)
  c.moveTo(4,7);c.arc(0,7,4,0,Math.PI*2)
  c.fill('evenodd')
  c.restore()
}
function guide(c,t,fixed) {
  c.save()
  c.shadowColor='#10336599';c.shadowBlur=4;c.shadowOffsetY=2
  c.strokeStyle=c.fillStyle='white';c.lineCap='round';c.lineWidth=6
  const offset=fixed?-60:-6
  for(let j=0;j<t.lines;j++){
    const y=offset+114+(j-(t.lines-1)*.5)*14
    c.beginPath();c.moveTo(101,y);c.lineTo(155,y);c.stroke()
  }
  for(let i=0;i<t.dots;i++){
    c.beginPath()
    c.arc(128+(i-(t.dots-1)*.5)*18,fixed?192:169,7,0,Math.PI*2);c.fill()
  }
  c.restore()
}
function skin(t,source) {
  const {cols}=source.level,fixed=locked(t.id,source.level)
  const el=surface(256),c=el.getContext('2d',{willReadFrequently:true})
  const field=gradient(source,16,16,t.id%cols,Math.floor(t.id/cols),.61,.56)
  c.beginPath();c.roundRect(7,7,242,242,30)
  c.fillStyle='rgb('+t.rgb+')';c.fill()
  c.save();c.clip()
  c.drawImage(field,7,7,242,242)
  const glaze=c.createLinearGradient(0,7,0,249)
  glaze.addColorStop(0,'#ffffff61')
  glaze.addColorStop(.04,'#ffffff1c')
  glaze.addColorStop(.35,'#ffffff02')
  glaze.addColorStop(.94,'#28187103')
  glaze.addColorStop(.98,'#28187111')
  glaze.addColorStop(1,'#4c216429')
  c.fillStyle=glaze;c.fillRect(0,0,256,256)
  c.lineWidth=3;c.strokeStyle='#ffffff4a'
  c.beginPath();c.roundRect(9,9,238,236,28);c.stroke()
  const light=c.createRadialGradient(25,12,0,25,12,170)
  light.addColorStop(0,'#ffffff21');light.addColorStop(1,'#ffffff00')
  c.fillStyle=light;c.fillRect(0,0,256,256)
  c.restore()
  if(fixed) padlock(c)
  return el
}
const PAD=.28
export const lowPower=(navigator.hardwareConcurrency||8)<=4 || (navigator.deviceMemory||8)<=2
export const ratio=()=>Math.min(lowPower?1.5:2,devicePixelRatio||1)
const tx=(i,cols)=>i%cols+.5,ty=(i,cols)=>Math.floor(i/cols)+.5
export const center=(i,r,{cols,rows})=>[r.left+tx(i,cols)*r.width/cols,r.top+ty(i,cols)*r.height/rows]

export class Board {
  textures(pattern){
    // 玩家首次启用纹理时才复制底色并添加行列标记。
    const index=Number(pattern)
    return this.fields[index]??=this.source.tiles.map(t=>{
      let el
      if(pattern){
        el=surface(256)
        const ctx=el.getContext('2d',{willReadFrequently:true})
        ctx.drawImage(this.fields[0][t.id].image,0,0)
        guide(ctx,t,locked(t.id,this.level))
      }else el=skin(t,this.source)
      const map=new CanvasTexture(el)
      map.colorSpace=SRGBColorSpace
      map.minFilter=map.magFilter=LinearFilter
      map.generateMipmaps=false
      return map
    })
  }
  load(field){
    // 切关只更换几何体和纹理，保留同一个上下文，避免累计占用显存。
    if(this.scene){
      for(const map of this.fields.flat())map.dispose()
      for(const mesh of this.pieces)mesh.material.dispose()
      this.shadows[0].material.map.dispose()
      this.shadows[0].material.dispose()
      this.pieces[0].geometry.dispose()
      this.scene.clear()
    }
    const {level,tiles}=field,{cols,rows}=level
    this.level=level;this.width=cols+2*PAD;this.height=rows+2*PAD
    this.scene=new Scene()
    this.camera=new OrthographicCamera(-PAD,cols+PAD,rows+PAD,-PAD,1,22)
    this.camera.position.z=10
    this.camera.updateMatrixWorld()
    this.source=field
    this.fields=[]
    this.textures(false)
    this.still=null
    const plane=new PlaneGeometry(1,1)
    this.pieces=tiles.map(t=>{
      const piece=new Mesh(plane,new MeshBasicMaterial({transparent:true,depthTest:false,
        depthWrite:false,map:this.fields[0][t.id]}))
      this.scene.add(piece)
      return piece
    })
    const shadow=surface(128)
    const c=shadow.getContext('2d',{willReadFrequently:true})
    c.fillStyle='#332168'
    c.shadowColor='#28265d';c.shadowBlur=8
    c.beginPath();c.roundRect(16,18,96,96,13);c.fill()
    const shade=new MeshBasicMaterial({map:new CanvasTexture(shadow),transparent:true,depthWrite:false,depthTest:false})
    this.shadows=[0,1].map(()=>{
      const planeShadow=new Mesh(plane,shade)
      planeShadow.renderOrder=1
      planeShadow.scale.set(1.33,1.33,1)
      this.scene.add(planeShadow)
      return planeShadow
    })
    this.order=[...this.pieces,...this.shadows]
    this.fused=gradient(field)

    if(this.gpu||this.soft){
      this.install(this.gpu?.domElement||this.soft.canvas,this.gpu?'webgl2':'canvas2d')
      this.resize()
    }
  }
  constructor(container,field) {
    this.root=container
    this.load(field)
    const canvas=surface(2)
    try{
      const opts={alpha:true,antialias:false,powerPreference:'low-power'}
      const context=canvas.getContext('webgl2',opts)
      if(context){
        this.gpu=new WebGLRenderer({...opts,canvas,context})
        canvas.addEventListener('webglcontextlost',()=>{this.useCanvas();this.render()})
        this.install(canvas,'webgl2')
      }
    }catch{this.gpu=null}
    if(!this.gpu)this.useCanvas()
    this.resize()
  }
  install(canvas,method){
    const {level:{cols,rows},width,height}=this
    this.root.dataset.renderer=method
    Object.assign(canvas.style,{width:100*width/cols+'%',height:100*height/rows+'%',
      left:-100*PAD/cols+'%',top:-100*PAD/rows+'%'})
    this.root.replaceChildren(canvas)
  }
  // 软件路径复用同一场景与正交视图，在无 WebGL2 或上下文丢失时接管绘制。
  useCanvas(){
    this.gpu=null
    const soft=surface(2)
    this.soft=soft.getContext('2d',{willReadFrequently:true})
    this.install(soft,'canvas2d')
    this.resize()
  }
  resize(){
    const {level:{cols,rows},width,height}=this
    const rect=this.root.getBoundingClientRect()
    const w=Math.round(rect.width*width/cols*ratio()),h=Math.round(rect.height*height/rows*ratio())
    const canvas=this.gpu?.domElement||this.soft.canvas
    if(canvas.width===w&&canvas.height===h)return
    this.still=null
    if(this.gpu)this.gpu.setSize(w,h,false)
    else {this.soft.canvas.width=w;this.soft.canvas.height=h}
  }
  pose(board,selected,lift,move,p,pattern,bounce=1){
    const {cols,rows}=this.level
    // 动画中的粒子在独立层，落定后避免每帧重新上传整块棋盘。
    const still=!move&&selected===-1
    if(still&&this.still===board&&this.pattern===pattern)return
    this.still=still?board:null
    this.pattern=pattern
    const textures=this.textures(pattern)
    this.shadows[0].visible=this.shadows[1].visible=!!move
    for(let i=0;i<board.length;i++){
      const id=board[i],piece=this.pieces[id]
      let x=tx(i,cols),y=ty(i,cols),z=0,scale=1
      if(move && move.includes(i)){
        const target=move[0]===i?move[1]:move[0]
        const dx=tx(target,cols)-x,dy=ty(target,cols)-y
        const arc=Math.sin(Math.PI*p)*.19/Math.hypot(dx,dy)
        const t=p*p*(3-2*p)
        x+=dx*t+dy*arc
        y+=dy*t-dx*arc-.047*(1-t)*(i===move[0]?1:0)
        scale+=.075*Math.sin(Math.PI*p)+.045*(1-t)*(i===move[0]?1:0)
        scale*=bounce
        const shade=this.shadows[i===move[0]?0:1]
        shade.position.set(x,rows-y-.037,1)
        shade.material.opacity=.24*Math.sin(Math.PI*p)
        z=i===move[0]?3:2
      }else if(i===selected){
        y-=.052*lift;scale+=.052*lift;z=4
      }
      piece.position.set(x,rows-y,z)
      piece.renderOrder=z
      piece.scale.set(scale,scale,1)
      piece.material.map=textures[id]
    }
    this.render()
  }
  render(){
    if(this.gpu){this.gpu.render(this.scene,this.camera);return}
    const {width,height}=this
    const c=this.soft,cam=this.camera
    const sx=c.canvas.width/(cam.right-cam.left),sy=c.canvas.height/(cam.top-cam.bottom)
    c.setTransform(sx,0,0,sy,-cam.left*sx,cam.top*sy)
    c.clearRect(cam.left,-cam.top,width,height)
    for (let z=0;z<=4;z++) for(const piece of this.order){
      if(!piece.visible||piece.renderOrder!==z)continue
      c.globalAlpha=piece.material.opacity
      const size=piece.scale.x
      c.drawImage(piece.material.map.image,piece.position.x-size/2,-piece.position.y-size/2,size,size)
    }
    c.globalAlpha=1
  }
}
