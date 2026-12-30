// 仅此模块处理浏览器原生的存储、文件、剪贴板、跨入口导航和页面生命周期。
export function browserPort(){
  return {
    storage:{
      getItem:k=>window.localStorage.getItem(k),
      setItem:(k,v)=>window.localStorage.setItem(k,v)
    },
    save({png,name}){
      const link=document.createElement('a')
      link.download=name+'.png'
      link.href=png
      document.body.appendChild(link)
      try{link.click()}finally{link.remove()}
      return 'requested'
    },
    copy:navigator.clipboard?.writeText?async ({text})=>{
      await navigator.clipboard.writeText(text)
      return 'done'
    }:false,
    share:window.isSecureContext&&navigator.canShare&&navigator.share?async ({name,png,text})=>{
      const bytes=Uint8Array.from(atob(png.split(',')[1]),x=>x.charCodeAt(0))
      const file=new File([bytes],name+'.png',{type:'image/png'})
      if(!navigator.canShare({files:[file]}))return 'unsupported'
      await navigator.share({title:'渐变归位',text,files:[file]})
      return 'requested'
    }:false,
    openFull({handoff}){
      const url=new URL('index.html',location.href)
      if(handoff)url.hash='resume='+encodeURIComponent(JSON.stringify(handoff))
      location.assign(url.href)
      return 'requested'
    }
  }
}
export function readFragment(){
  if(!location.hash.startsWith('#resume='))return
  const data=location.hash.slice(8)
  try{history.replaceState(history.state,'',location.pathname+location.search)}catch{/* 某些容器禁止改写地址 */}
  if(data.length<=1024)try{return JSON.parse(decodeURIComponent(data))}catch{/* 损坏时使用正常进度 */}
}
export function observePage(change){
  let away=false
  const refresh=()=>change(away||document.hidden)
  const hide=()=>{away=true;refresh()}
  const show=()=>{away=false;refresh()}
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',show)
  refresh()
  return ()=>{
    document.removeEventListener('visibilitychange',refresh)
    window.removeEventListener('pagehide',hide)
    window.removeEventListener('pageshow',show)
  }
}
