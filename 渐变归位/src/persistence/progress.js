import {STAGES, VERSION, findLevel, today} from '../core/catalog.js'
import {validRun,PHASE} from '../core/level.js'

export const KEY='gradient-home:progress:'+VERSION
const blank=()=>({version:VERSION,taught:false,active:'c01',records:{},runs:{}})
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
const count=v=>Number.isSafeInteger(v)&&v>0
export function parseSave(raw){
  const src=JSON.parse(raw)
  if(!object(src)||src.version!==VERSION||!object(src.records)||!object(src.runs))return
  const data=blank()
  data.taught=src.taught===true
  if(findLevel(src.active))data.active=src.active
  for(const [key,v] of Object.entries(src.records)){
    const level=findLevel(key)
    if(!level||!object(v)||!count(v.best)||!count(v.wins)||v.best<level.best||(v.best-level.best)%2||
        !Number.isSafeInteger(v.time)||v.time<1||v.time>8640000000000000)continue
    data.records[key]={best:v.best,wins:v.wins,time:v.time}
  }
  for(const [key,v] of Object.entries(src.runs)){
    const level=findLevel(key)
    if(level&&validRun(v,level))data.runs[key]={board:v.board.slice(),steps:v.steps}
  }
  return data
}
export class Journal{
  constructor(storage){
    this.data=blank()
    this.temporary=false
    try{
      this.store=storage
      for(const key of [KEY,KEY+':backup']){
        try{
          const saved=parseSave(this.store.getItem(key))
          if(saved){this.data=saved;break}
        }catch{/* 正本无法解码时继续尝试备份 */}
      }
    }catch{this.temporary=true}
  }
  commit(){
    try{
      const text=JSON.stringify(this.data)
      this.store.setItem(KEY,text)
      this.temporary=false
      try{this.store.setItem(KEY+':backup',text)}catch{/* 正本已经写入 */}
    }catch{this.temporary=true}
  }
  initial(date=today()){
    const active=findLevel(this.data.active)
    if(active.date && active.date!==date)return STAGES.find(s=>!this.data.records[s.key])||STAGES[0]
    return active
  }
  open(level){
    this.data.active=level.key
    if(level.date)for(const key of Object.keys(this.data.runs)){
      if(key.startsWith('d')&&key!==level.key)delete this.data.runs[key]
    }
    this.commit()
    return this.data.runs[level.key]
  }
  teach(done){
    this.data.taught=done
    this.commit()
  }
  checkpoint(round){
    const {level,steps,board,phase}=round
    const {key}=level
    if(phase!==PHASE.PLAY)return
    if(!steps)delete this.data.runs[key]
    else this.data.runs[key]={steps,board:board.slice()}
    this.commit()
  }
  // 归位当帧提交，在特效中刷新也不会二次计胜。
  win(round,ms=Date.now(),trial=false){
    if(round.phase!==PHASE.WIN||round.committed)return
    round.committed=true
    const {level,steps}=round
    const {key}=level
    const {records,runs}=this.data
    const old=records[key]
    const first=!this.collected().has(level.id)
    const best=Math.min(steps,old?.best??Infinity)
    records[key]={best,wins:(old?.wins||0)+1,time:ms}
    if(!trial)delete runs[key]
    if(level.number===1)this.data.taught=true
    if(!trial)this.data.active=level.date?key:(this.next(level)?.key||key)
    this.commit()
    return {first,best,improved:!!old&&old.best>steps,previous:old?.best}
  }
  next(level){
    if(!level.date && STAGES[level.number])return STAGES[level.number]
    return STAGES.find(s=>!this.data.records[s.key])
  }
  entries(){
    return Object.entries(this.data.records).map(([key,value])=>({...value,level:findLevel(key)}))
      .sort((a,b)=>b.time-a.time)
  }
  collected(){return new Set(this.entries().map(r=>r.level.id))}
  stats(){
    const all=this.entries(),normal=all.filter(r=>!r.level.date)
    return {normal:normal.length,days:all.length-normal.length,perfect:all.filter(r=>r.best===r.level.best).length,
      total:all.reduce((sum,r)=>sum+r.wins,0)}
  }
}
