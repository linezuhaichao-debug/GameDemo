import * as T from 'three'
import {building,prop,kinds} from './art.js'
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(160,160)
renderer.setClearAlpha(0)
const scene=new T.Scene()
scene.add(new T.HemisphereLight(0xfff4e9,0xffe6df,1.82))
const sun=new T.DirectionalLight(0xfff6eb,2.12)
sun.position.set(4,9,5);scene.add(sun)
const res={}
for(let key of [...kinds,'gold','food','woodR','stone','population','tax','hero','castle']){
 let item=kinds.includes(key)||key==='castle'?building(key):prop(key)
 scene.add(item)
 const target=new T.Box3().setFromObject(item).getCenter(new T.Vector3())
 const cam=new T.OrthographicCamera(-1,1,1,-1,.01,100)
 cam.position.copy(target).add(new T.Vector3(key==='hero'?-2.9:4,key==='population'||key==='hero'?2.7:key==='farm'?8:5,8));cam.lookAt(target);cam.updateMatrixWorld()
 let obj=item.clone();obj.applyMatrix4(cam.matrixWorldInverse);let b=new T.Box3().setFromObject(obj,true)
 const size=Math.max(b.max.x-b.min.x,b.max.y-b.min.y)*.526,center=b.getCenter(new T.Vector3())
 cam.left=center.x-size;cam.right=center.x+size;cam.top=center.y+size;cam.bottom=center.y-size;cam.updateProjectionMatrix()
 renderer.render(scene,cam);res[key]=renderer.domElement.toDataURL('image/webp',.94)
 scene.remove(item)
}
window.atlas=res
