import {STAGES,DIFFICULTY,daily,today,label} from '../core/catalog.js'
import {score} from '../core/level.js'
import {fieldFor} from '../core/color.js'
import {syncRecords} from '../persistence/sync.js'
import {surface,gradient} from './board.js'
import {illustration,paintPoster} from './poster.js'

const $=id=>document.getElementById(id)
export const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const button=(id,text,primary=false)=>'<button id="'+id+'" class="pill'+(primary?' primary':'')+'">'+text+'</button>'
const metrics=values=>'<div class="metrics">'+Object.entries(values).map(([key,v])=>'<div><b>'+v+'</b>'+key+'</div>').join('')+'</div>'
const progress=n=>'<div class="progress"><span><i style="width:'+n/STAGES.length*100+'%"></i></span></div>'
const feature=level=>'<div class="feature"><div><b>'+level.name+'</b><span>'+label(level)+'</span></div></div>'
const respond=(id,fn)=>$(id).onclick=fn
const note=text=>'<p class="muted">'+text+'</p>'
const feedback='<p id="feedback" role="status"></p>'

export function menus({journal,current,play,guide,settings,toggle,runtime,refresh}){
  const panel=$('panel'),content=$('content')
  const record=l=>journal.data.records[l.key]
  const run=l=>journal.data.runs[l.key]
  const action=l=>run(l)?'继续挑战':record(l)?'再玩一次':'开始挑战'
  const storage=()=>note(journal.temporary?'当前仅临时保存，离开页面后进度可能丢失':'进度保存在当前设备')
  function show(title,symbol,body,back){
    $('panelTitle').innerHTML=icon(symbol)+title
    $('back').hidden=!back
    $('back').onclick=back||null
    content.innerHTML=body
    content.scrollTop=0
    if(!panel.open)panel.showModal()
    $('close').focus({preventScroll:true})
  }
  function restore(fn){
    const top=content.scrollTop
    return ()=>{fn();content.scrollTop=top}
  }
  function tabs(labels,selected,choose){
    const group=content.querySelector('.tabs')
    labels.forEach((text,i)=>{
      const el=document.createElement('button')
      el.textContent=text;el.setAttribute('aria-pressed',i===selected)
      el.onclick=()=>{choose(i);content.querySelectorAll('.tabs button')[i].focus({preventScroll:true})}
      group.append(el)
    })
  }
  function cards(items,cls,render){
    const root=content.querySelector('.'+cls)
    for(const l of items){
      const el=document.createElement('button')
      render(el,l)
      root.append(el)
    }
  }
  function levels(tier=current().tier){
    const n=journal.stats().normal,items=STAGES.filter(l=>l.tier===tier)
    show('常规关卡','levelsIcon',note('已完成 '+n+' / '+STAGES.length+' 关　·　可自由选关')+
      '<div class="tabs"></div><div class="cardGrid"></div>')
    tabs(DIFFICULTY.map((t,i)=>t+' '+(3+i)+'×'+(4+i)),tier,levels)
    cards(items,'cardGrid',(el,l)=>{
      const best=record(l)?.best,steps=run(l)?.steps
      const active=l.key===current().key
      const status=steps?'继续 · '+steps+' 步':active?'当前':best===l.best?'完美':best?'已完成':''
      el.className='preview'+(active?' current':'')
      el.innerHTML=(status?'<span class="tag">'+status+'</span>':'')+
        '<strong>'+l.number+' · '+l.name+'</strong><small>最少 '+l.best+' 步'+(best?'　最佳 '+best+' 步':'')+'</small>'
      el.prepend(illustration(l,300,171))
      el.onclick=()=>play(l)
    })
  }
  function challenge(){
    const l=daily(),r=record(l)
    show('每日挑战','calendar',feature(l)+metrics({'棋盘':'4×5','最少步数':l.best,'今日最佳':r?.best??'—'})+
      note('北京时间零点换题，今天大家都玩这一局')+
      button('startDay',action(l)+(run(l)?' · 已走 '+run(l).steps+' 步':''),true)+
      '<button class="entry" id="history">'+icon('cup')+'<span>挑战纪录</span>'+icon('arrow')+'</button>')
    content.querySelector('.feature').prepend(illustration(l,600,424))
    respond('startDay',()=>l.date===today()?play(l):challenge())
    respond('history',()=>stats(1,challenge))
  }
  function gallery(){
    const got=journal.collected()
    show('主题图鉴','book',note('已收藏 '+got.size+' / '+STAGES.length+' 幅　·　通关自动收藏')+progress(got.size)+
      '<div class="cardGrid album"></div>')
    cards(STAGES,'album',(el,l)=>{
      const earned=got.has(l.id)
      el.className='preview'
      el.innerHTML=(!earned?'<div class="cloud">'+icon('padlock')+'</div>':'')+'<strong>'+l.name+'</strong>'
      el.setAttribute('aria-label',l.name+(earned?'，已收藏':'，待解锁'))
      if(earned)el.prepend(illustration(l,220,247))
      el.onclick=()=>detail(l,restore(gallery))
    })
  }
  function detail(l,back){
    const source=record(l)?l:journal.entries().find(e=>e.level.id===l.id)?.level
    const r=source&&record(source)
    show(l.name,'book',feature(l)+
      (r?note('已收藏 · '+label(source)+' · 最佳 '+r.best+' 步')+
        '<div class="group">'+(runtime.has('save')?button('wall',icon('save')+'保存壁纸'):'')+button('cardShare',icon('send')+'分享最佳')+'</div>'+feedback:
        note('完成第 '+l.number+' 关，就能收藏这幅色卡和壁纸'))+
      button('startCard',action(l)+' · 第 '+l.number+' 关',true),back)
    content.querySelector('.feature').prepend(illustration(l,600,530))
    if(r){
      if(runtime.has('save'))respond('wall',()=>download(illustration(l,1080,1920),l.name+'-壁纸'))
      respond('cardShare',()=>share(source,score(r.best,source),()=>detail(l,back)))
    }
    respond('startCard',()=>play(l))
  }
  function stats(tab=0,back){
    const {normal,days,perfect,total}=journal.stats()
    const list=journal.entries().filter(e=>Number(!!e.level.date)===tab)
    show('个人纪录','cup',metrics({'常规通关':normal+'/'+STAGES.length,'挑战天数':days,'完美题数':perfect,'完成局数':total})+
      storage()+'<div class="tabs"></div>'+(list.length?'<div class="entries"></div>':
      '<div class="empty">'+icon(tab?'calendar':'cup')+note(tab?'完成每日挑战，留下今天的最佳步数':'完成一关，就能在这里查看最佳步数')+
      button('explore',tab?'挑战今日题目':'去选关',true)+'</div>'),back)
    tabs(['常规关卡','每日挑战'],tab,t=>stats(t,back))
    if(!list.length){respond('explore',()=>tab?challenge():levels());return}
    cards(list,'entries',(el,{level:l,best,wins})=>{
      const result=score(best,l)
      el.className='entry'
      el.innerHTML='<span><b>'+(l.date||'第 '+l.number+' 关')+' · '+l.name+'</b><small>最佳 '+best+' 步　共完成 '+wins+' 次</small></span>'+
        '<em>'+result.percent+'%</em>'+icon('arrow')
      el.prepend(illustration(l,96,96))
      el.onclick=()=>share(l,result,restore(()=>stats(tab,back)),true)
    })
  }
  async function download(canvas,name){
    const message=$('feedback')
    const status=await runtime.request('save',{png:canvas.toDataURL('image/png'),name:'渐变归位-'+name})
    if(status==='busy')return
    message.textContent=status==='done'?'图片已保存':status==='requested'?'已请求保存，请在设备上查看':
      status==='cancelled'?'已取消保存':'无法保存，请尝试截图'
  }
  function share(l,result,back,history=false){
    const pic=surface(900,1260)
    paintPoster(pic,gradient(fieldFor(l)),result,l)
    pic.className='sharePic';pic.setAttribute('role','img')
    const text='《渐变归位》'+label(l)+'「'+l.name+'」，我用了 '+result.steps+' 步，丝滑度 '+result.percent+'%，你呢？'
    const name=(l.date||'第'+l.number+'关')+'-'+l.name+'-'+result.steps+'步'
    const past=l.date&&l.date!==today()
    const save=runtime.has('save'),share=runtime.has('share'),copy=runtime.has('copy')
    show(history?'最佳成绩':'分享色卡','send','<p class="shareCopy">'+text+'</p>'+
      '<div class="group">'+(copy?button('copy','复制文案'):'')+(save?button('download',icon('save')+'保存色卡',true):'')+'</div>'+
      (share?button('systemShare','系统分享',true):'')+feedback+
      (history?button('revisit',past?'挑战今日题目':action(l),true):''),back)
    content.prepend(pic)
    const message=$('feedback')
    if(!save&&!share)message.textContent='可以截图留念，或选中上面的文案手动复制'
    if(save)respond('download',()=>download(pic,name))
    if(copy)respond('copy',async()=>{
      const status=await runtime.request('copy',{text})
      if(!message.isConnected||status==='busy')return
      if(status==='done')message.textContent='已复制挑战文案'
      else if(status==='cancelled')message.textContent='已取消复制'
      else{
        const range=document.createRange()
        range.selectNodeContents(content.querySelector('.shareCopy'))
        const selection=getSelection()
        selection.removeAllRanges();selection.addRange(range)
        message.textContent='请手动复制上面的文案'
      }
    })
    if(share)respond('systemShare',async()=>{
      const status=await runtime.request('share',{text,name:'渐变归位-'+name,png:pic.toDataURL('image/png')})
      if(status==='busy')return
      message.textContent=status==='cancelled'?'已取消分享':status==='done'||status==='requested'?'请以系统分享结果为准':
        save?'无法调起系统分享，请先保存色卡':'无法调起系统分享，可以截图留念'
    })
    if(history)respond('revisit',()=>l.date&&l.date!==today()?challenge():play(l))
  }
  function help(){
    const row=(symbol,title,desc)=>'<div class="guideRow"><i>'+icon(symbol)+'</i><div><b>'+title+'</b><span>'+desc+'</span></div></div>'
    show('玩法教学','helpIcon','<div class="demoRow" aria-hidden="true"><div></div><div></div><div></div></div>'+
      row('point','把颜色拼成平滑的渐变','先找颜色突兀的色块，看看它该放在哪一行、哪一列。')+
      row('swap','先点一块，再点另一块','两块不必相邻。交换一次算一步，再点已选的色块可取消。')+
      row('padlock','带锁的色块不能移动','以它们为参照。色块归位时会发光，全部归位就完成了。')+
      row('pattern','分不清颜色时打开纹理','横线数是行，圆点数是列。两条线、三个点就是第 2 行第 3 列。')+
      button('enableGuide','跟着提示玩本关',true))
    respond('enableGuide',()=>{panel.close();guide()})
  }
  function options(){
    const choices=[['music','note','背景音乐',''],['fx','speaker','游戏音效',''],['texture','pattern','纹理辅助','横线数表示行，圆点数表示列']]
    show('游戏设置','gear','<div class="options">'+choices.map(([key,symbol,title,desc])=>
      '<button class="entry" id="set-'+key+'" aria-pressed="'+settings[key]+'">'+icon(symbol)+'<span><b>'+title+'</b><small>'+desc+'</small></span><i class="option"></i></button>').join('')+'</div>'+
      storage()+(runtime.cloud&&runtime.context.entry==='full'?
        button('sync','同步通关纪录')+note('仅合并已完成题目的成绩，保留较少步数与较多完成次数。')+feedback:'')+button('rules','查看玩法教学'))
    if($('sync'))respond('sync',async()=>{
      const btn=$('sync'),message=$('feedback')
      btn.disabled=true;message.textContent='正在同步…'
      const status=await syncRecords(journal,runtime.cloud)
      btn.disabled=false
      message.textContent=({done:'通关纪录已同步',conflict:'纪录有变化，请重新同步',temporary:'已同步，本机仅临时保存',
        busy:'同步仍在进行',failed:'未能确认同步，请稍后重试'})[status]
      refresh()
    })
    for(const [key] of choices)respond('set-'+key,()=>{
      toggle(key);$('set-'+key).setAttribute('aria-pressed',settings[key])
    })
    respond('rules',help)
  }
  respond('close',()=>panel.close())
  return {levels,challenge,gallery,stats,share,help,options}
}
