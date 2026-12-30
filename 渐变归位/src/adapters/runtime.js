import {browserPort,readFragment,observePage} from './local.js'

export function limit(task,ms=8000){
  let timer
  const expiry=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('超时')),ms)})
  return Promise.race([task,expiry]).finally(()=>clearTimeout(timer))
}
// 同步键值接口。接入方不能把异步返回值当成已持久化。
export function namespaced(store,id){
  const prefix=id==='web'?'':'gradient:'+id+':'
  function run(op,key,value){
    if(!store)throw Error('临时存档')
    const result=store[op](prefix+key,value)
    if(typeof result?.then==='function'){
      Promise.resolve(result).catch(()=>{})
      throw Error('需要同步存储')
    }
    if(result===false)throw Error('存储失败')
    return result
  }
  return {getItem:key=>run('getItem',key),setItem:(key,value)=>run('setItem',key,value)}
}
export function cleanInsets(insets,width,height){
  const valid=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(n,Math.floor(max*.3))):0
  return Object.fromEntries(['top','bottom','left','right'].map(k=>[k,valid(insets?.[k],k==='top'||k==='bottom'?height:width)]))
}
export function environment(initial,changed){
  let hostHidden=false,pageHidden=false,muted=false,insets={}
  const update=()=>changed({hidden:hostHidden||pageHidden,muted,insets})
  function host(value){
    if(!value||typeof value!=='object')return
    if(typeof value.hidden==='boolean')hostHidden=value.hidden
    if(typeof value.muted==='boolean')muted=value.muted
    if('insets' in value)insets=value.insets||{}
    update()
  }
  host(initial)
  return {host,page(h){pageHidden=h;update()}}
}
export function actions(port,timeout){
  const pending=new Set()
  const has=op=>typeof port[op]==='function'
  return {
    has,
    async request(op,payload){
      if(!has(op))return 'unsupported'
      if(pending.has(op))return 'busy'
      pending.add(op)
      try{
        // 直接调用以保留浏览器的用户手势授权。
        const status=await limit(port[op](payload),timeout)
        return ['done','requested','cancelled','unsupported'].includes(status)?status:'failed'
      }catch(e){return e?.name==='AbortError'?'cancelled':'failed'}
      finally{pending.delete(op)}
    }
  }
}
export function connect(config,createHost){
  const context=Object.freeze({...config,version:1})
  let host
  try{
    host=createHost(context)
    if(host?.then){Promise.resolve(host).catch(()=>{});host={storage:false}}
  }catch{host={storage:false}}
  const local=browserPort()
  // 明确注入宿主时只提供其声明的外部操作，避免越过宿主转到网页分享或下载。
  const port=host??local
  const storage=namespaced(port.storage===undefined?local.storage:port.storage,config.id)
  const {has,request}=actions(port)
  function watch(changed){
    const source=environment(port.environment,changed)
    const off=observePage(source.page)
    let remove
    try{remove=port.subscribe?.(source.host)}catch{/* 仍保留浏览器生命周期 */}
    return ()=>{off();if(typeof remove==='function')remove()}
  }
  function ready(info){
    try{Promise.resolve(port.ready?.({...context,...info})).catch(()=>{})}catch{/* 不阻断首帧 */}
  }
  const cloud=typeof port.cloud?.read==='function'&&typeof port.cloud?.write==='function'?port.cloud:null
  return {context,storage,has,request,watch,ready,cloud,
    handoff:config.entry==='full'?(host?port.handoff:readFragment()):undefined}
}
