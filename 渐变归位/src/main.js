import {PHASE,Round,locked,misplaced} from './core/level.js'
import {today} from './core/catalog.js'
import {instruction} from './core/coach.js'
import {fieldFor,clamp} from './core/color.js'
import {readSettings,persist} from './persistence/settings.js'
import {Journal} from './persistence/progress.js'
import {cleanInsets} from './adapters/runtime.js'
import {handoff,destination} from './core/transfer.js'
import {LEVEL} from './core/level.js'
import {preview} from './presentation/preview.js'
import {Board} from './presentation/board.js'
import {Light} from './presentation/light.js'
import {AudioBus} from './presentation/audio.js'
import {paintPoster} from './presentation/poster.js'
import {menus,icon} from './presentation/menus.js'

const $=id=>document.getElementById(id)
export function start(runtime){
  const {entry}=runtime.context
  const trial=entry!=='full',feed=entry==='feed'
  const journal=new Journal(runtime.storage),settings=readSettings(runtime.storage),sound=new AudioBus(settings)
  document.body.dataset.entry=entry
  const canOpen=trial&&runtime.has('openFull')
  $('goFull').hidden=!canOpen
  $('goFull').textContent=feed?'挑战完整版':'玩完整版'
  $('goFull').onclick=jump
  $('next').hidden=trial&&!canOpen
  $('share').hidden=feed
  $('collection').hidden=trial
  $('again').hidden=feed&&canOpen
  let insets={},muted=false
  const light=new Light($('light'))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const motion=reduced?85:228,finishTime=reduced?550:1630
  let game,field,board,buttons,coach,target,summary
  let time=0,previous=performance.now(),frame=0,hidden=false
  let moved=0,selected=0,win=0,anchor=-1,anchorTime=0,toastEnd=0,haloEnd=0

  function play(level,restart=false){
    if($('panel').open)$('panel').close()
    if($('result').open)$('result').close()
    const saved=trial?undefined:journal.open(level)
    game=new Round(trial&&!restart&&!reduced,level,restart?undefined:saved)
    if(restart&&!trial)journal.checkpoint(game)
    coach=level.number===1&&(trial||!journal.data.taught)
    $('trialAlert').hidden=true
    anchor=-1;haloEnd=0;light.reset()
    if(field?.level.key!==level.key){
      field=fieldFor(level)
      if(board)board.load(field)
      else board=new Board($('art'),field)
    }
    const {name,number,date,palette,cols,rows,anchors}=level
    $('themeName').textContent=name
    $('levelName').textContent=date?'每日 · '+date.slice(5):'第 '+number+' 关'
    $('levelName').classList.toggle('isDaily',!!date)
    $('sunIcon').style.display=level.id?'none':''
    $('swatch').hidden=!level.id
    $('swatch').style.background='linear-gradient(155deg,'+palette.map((p,i)=>p[i%2]).join(',')+')'
    document.querySelector('.card').setAttribute('aria-label',name+'渐变色卡')
    $('board').setAttribute('aria-label',cols+'列'+rows+'行，'+anchors.length+'块固定')
    $('targets').style.setProperty('--cols',cols)
    $('targets').style.setProperty('--rows',rows)
    buttons=field.tiles.map(({id})=>{
      const button=document.createElement('button')
      button.className='cell'+(locked(id,level)?' fixed':'')
      button.setAttribute('aria-disabled',String(locked(id,level)))
      let touch
      button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return
        if(trial&&e.pointerType==='touch'){
          touch={id:e.pointerId,x:e.clientX,y:e.clientY}
          return
        }
        e.preventDefault()
        if(document.activeElement?.classList.contains('cell'))document.activeElement.blur()
        tap(id)
      })
      if(trial){
        button.addEventListener('pointercancel',()=>{touch=null})
        button.addEventListener('pointerup',e=>{
          if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<12)tap(id)
          touch=null
        })
      }
      button.addEventListener('click',e=>{if(!e.detail)tap(id)})
      return button
    })
    $('targets').replaceChildren(...buttons)
    updateUI();resize();begin()
  }
  function updateBadge(){
    $('daily').classList.toggle('fresh',!journal.data.records['d'+today()])
  }
  function updateUI(){
    const count=misplaced(game.board),level=game.level,{cols}=level
    const amount=$('amount')
    $('before').textContent=count===0?'渐变归位！':count===2?'还差':'有'
    $('after').textContent=count===0?'':count===2?'块啦！':'块放错了！'
    amount.hidden=!count
    amount.textContent=count?String(count):''
    $('moves').textContent=game.steps
    document.querySelector('h1').setAttribute('aria-label',$('before').textContent+amount.textContent+$('after').textContent)
    document.body.toggleAttribute('data-wide',count>=10)
    document.body.toggleAttribute('data-coach',coach)
    document.body.dataset.phase=Object.keys(PHASE)[game.phase].toLowerCase()
    $('lesson').hidden=!coach;$('tools').hidden=coach
    $('texture').setAttribute('aria-pressed',settings.texture)
    const record=journal.data.records[level.key]
    $('best').textContent=journal.temporary?'临时存档':record?'最佳 '+record.best+' 步':'最少 '+level.best+' 步'
    updateBadge()
    const hint=instruction(game)
    target=coach?hint.target:undefined
    $('explain').textContent=game.phase===PHASE.DEMO?'交换示范 · 点一下开始':hint.tip
    $('hint').textContent=game.phase>=PHASE.WIN?level.name+'，归位成功！'
      :anchor!==-1?'带锁的色块固定，试试其他色块'
      :game.phase===PHASE.DEMO?'点两块交换，拼出连续渐变'
      :coach?hint.line
      :game.selected!==-1?'再点一块交换，点原块取消'
      :settings.texture?'横线数看行，圆点数看列'
      :game.steps&&count===2?'还差两块，交换它们就完成了'
      :'点选两块交换，拼出连续渐变'
    buttons.forEach((el,i)=>{
      const t=field.tiles[game.board[i]]
      const pattern=settings.texture?'，'+t.lines+'条纹，'+t.dots+'个点':''
      el.classList.toggle('aim',target===i&&game.phase!==PHASE.DEMO)
      el.setAttribute('aria-label','第'+(1+Math.floor(i/cols))+'行第'+(1+i%cols)+'列'+
        (locked(i,level)?'，固定':game.board[i]===i?'，已归位':'，可交换')+pattern+(target===i?'，请点这里':''))
      el.setAttribute('aria-pressed',String(game.selected===i))
    })
  }
  // 有的内嵌浏览器会将可见页面的帧回调降到每秒一次。
  // 用同一个时钟补齐到达动画终点的帧，切后台时一并暂停。
  let deadline
  function scheduleEnd(){
    clearTimeout(deadline)
    if(hidden)return
    const end=game.phase===PHASE.MOVE?moved+motion:game.phase===PHASE.WIN?win+finishTime:0
    if(!end)return
    deadline=setTimeout(()=>{
      cancelAnimationFrame(frame)
      tick(performance.now())
      scheduleEnd()
    },Math.max(4,end-time+3))
  }
  function begin(){
    if(hidden||frame)return
    previous=performance.now()
    frame=requestAnimationFrame(tick)
  }
  function takeControl(){
    if(game.phase!==PHASE.DEMO)return
    game.phase=PHASE.PLAY
    light.reset()
    updateUI();draw()
  }
  function tap(i){
    if(hidden)return
    takeControl()
    if(frame&&!hidden){
      cancelAnimationFrame(frame)
      tick(performance.now())
    }
    if(game.phase!==PHASE.PLAY)return
    anchor=-1
    const result=game.tap(i)
    if(result==='anchor'){anchor=i;anchorTime=time;toastEnd=time+1250}
    if(result==='select'){selected=time;sound.select(i)}
    if(result==='swap'){moved=time;sound.swap(i);scheduleEnd()}
    updateUI();draw();begin()
  }
  function commit(){
    const hits=game.land()
    if(!reduced)for(const i of hits)light.burst(i,time,12+Math.min(3,game.streak)*3)
    if(hits.length)haloEnd=time+850
    sound.land(hits.length,game.streak)
    if(game.phase===PHASE.WIN){
      win=time
      summary=journal.win(game,Date.now(),trial)
      if(!reduced)light.victory(time)
      sound.finish()
    }else if(!trial)journal.checkpoint(game)
    scheduleEnd()
    updateUI()
  }
  function openResult(){
    const result=game.settle()
    if(!result)return
    clearTimeout(deadline)
    // 胜利时已经更新了格子、标题和步数。弹层只切换阶段，保留融合彩卡作衬底。
    document.body.dataset.phase='poster'
    const level=game.level,next=journal.next(level)
    paintPoster($('poster'),board.fused,result,level)
    const info=summary.improved?'刷新最佳纪录！':summary.first?'新色卡已收入图鉴':summary.previous===game.steps?'追平最佳纪录！':'挑战完成！'
    $('winInfo').textContent=info+' · '+(level.date?'当日':'个人')+'最佳 '+summary.best+' 步'
    $('next').innerHTML=(next?(level.date?'常规第 '+next.number+' 关':next.number===level.number+1?'下一关':'去第 '+next.number+' 关'):'自由选关')+icon('arrow')
    $('next').onclick=()=>next?play(next):ui.levels()
    if(trial){
      $('next').textContent=feed?'挑战完整版':'玩完整版'
      $('next').onclick=jump
      $('winInfo').textContent='完成挑战 · '+result.steps+' 步 · 丝滑度 '+result.percent+'%'
    }
    $('result').showModal()
  }
  async function jump(){
    if(hidden||game.phase===PHASE.MOVE||game.phase===PHASE.WIN)return
    takeControl()
    const from=game
    const status=await runtime.request('openFull',{handoff:handoff(game)})
    if(from!==game||status==='requested'||status==='done'||status==='busy')return
    const msg=status==='cancelled'?'已取消打开':'暂时无法打开，请重试'
    if($('result').open)$('winInfo').textContent=msg
    else{$('trialAlert').textContent=msg;$('trialAlert').hidden=false}
  }
  function draw(){
    if(!light.r)return
    light.clear()
    if(game.phase===PHASE.POSTER){light.fusion(board.fused,1800);return}
    if(game.phase===PHASE.DEMO){preview(board,light,time,settings.texture);return}
    const p=clamp((time-moved)/motion),t=clamp((time-selected)/132)
    const lift=reduced?1:1-(1-t)**3
    const bounce=game.move&&!reduced&&p>.82?1-.027*Math.sin(Math.PI*(p-.82)/.18):1
    board.pose(game.board,game.selected,lift,game.move,reduced?p:Math.min(1,p/.82),settings.texture,bounce)
    if(!game.move)light.steady(game.board)
    if(game.selected>=0)light.selected(game.selected,lift)
    if(anchor>=0 && time-anchorTime<400)light.fixed(anchor,(time-anchorTime)/400)
    if(game.phase===PHASE.WIN)light.fusion(board.fused,reduced?1080:time-win)
    light.animate(time)
    if(target!==undefined)light.suggest(target)
  }
  function tick(stamp){
    frame=0
    if(hidden)return
    const delta=Math.max(0,stamp-previous)
    time+=delta;previous=Math.max(previous,stamp)
    if(game.phase===PHASE.MOVE&&time-moved>=motion)commit()
    if(game.phase===PHASE.WIN&&time-win>=finishTime){openResult();return}
    if(anchor>=0&&time>=toastEnd){anchor=-1;updateUI()}
    const demo=game.phase===PHASE.DEMO,t=time%5700
    if(!demo||delta>=85||t<550||t>=1280&&t<=2890)draw()
    if(demo||game.phase===PHASE.MOVE||game.phase===PHASE.WIN||anchor>=0||
      time<haloEnd||game.selected>=0&&time-selected<145)frame=requestAnimationFrame(tick)
  }
  function resize(){
    const safe=cleanInsets(insets,innerWidth,innerHeight)
    for(const [edge,value] of Object.entries(safe))document.documentElement.style.setProperty('--host-'+edge,value+'px')
    board.resize()
    light.resize($('board').getBoundingClientRect(),game.level)
    draw()
  }
  function guide(enabled=true){
    coach=enabled;anchor=-1
    if(!trial&&game.level.number===1)journal.teach(!enabled)
    updateUI();draw()
  }
  function toggle(key){
    settings[key]=!settings[key];persist(settings,runtime.storage)
    sound.sync()
    if(key==='fx'&&settings.fx)sound.select(2)
    updateUI();draw()
  }
  const ui=menus({journal,current:()=>game.level,play,guide,settings,toggle,runtime,refresh:updateUI})
  const playing=fn=>()=>{if(hidden)return;takeControl();if(game.phase===PHASE.PLAY)fn()}
  for(const [id,fn] of Object.entries({settings:ui.options,help:ui.help,levels:ui.levels,daily:ui.challenge,
    stats:ui.stats,gallery:ui.gallery,texture:()=>toggle('texture'),skip:()=>guide(false),reset:()=>play(game.level,true)}))
    $(id).onclick=playing(fn)
  $('again').onclick=()=>play(game.level,true)
  $('collection').onclick=ui.gallery
  $('share').onclick=()=>ui.share(game.level,game.result)
  $('result').addEventListener('cancel',e=>{e.preventDefault();if(trial)play(LEVEL,true);else ui.levels()})
  document.addEventListener('pointerdown',e=>{if(!hidden&&e.isPrimary){if(!muted)sound.unlock();takeControl()}},{capture:true})
  document.addEventListener('keydown',e=>{
    if(hidden)return
    if(!muted)sound.unlock()
    if(e.key==='Escape'&&!$('panel').open&&game.selected>=0)tap(game.selected)
  })
  document.addEventListener('contextmenu',e=>{if(!e.target.closest('.shareCopy'))e.preventDefault()})
  document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
  play(trial?LEVEL:destination(journal,runtime.handoff))
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe($('board'))
  window.addEventListener('resize',resize)
  let badge
  const unwatch=runtime.watch(state=>{
    const paused=hidden,changed=insets!==state.insets
    hidden=state.hidden;muted=state.muted;insets=state.insets
    sound.pause(hidden||muted)
    for(const el of [document.querySelector('.safe'),$('panel'),$('result')])el.inert=hidden
    if(paused!==hidden)scheduleEnd()
    if(hidden){
      cancelAnimationFrame(frame);frame=0
      clearInterval(badge);badge=undefined
    }else{
      if(!trial&&!badge)badge=setInterval(updateBadge,60000)
      updateBadge()
      if(paused||changed)resize()
      begin()
    }
  })
  window.addEventListener('pagehide',e=>{if(e.persisted===false)unwatch()})
  runtime.ready({renderer:$('art').dataset.renderer,level:game.level.key})
  document.fonts?.ready.then(()=>{
    if(game.result)paintPoster($('poster'),board.fused,game.result,game.level)
  })
}
