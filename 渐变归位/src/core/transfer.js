import {STAGES,VERSION} from './catalog.js'
import {validRun,PHASE} from './level.js'

// 只携带第一关未完成排列或下一关提示，不从跳转参数授予成绩或奖章。
export function handoff(game){
  if(game.level.key!=='c01')return
  if(game.phase>=PHASE.WIN)return {version:VERSION,next:true}
  if(game.steps&&game.phase===PHASE.PLAY)return {version:VERSION,steps:game.steps,board:game.board.slice()}
}
export function destination(journal,data){
  const current=journal.initial()
  const saved=journal.data
  if(!data||data.version!==VERSION||current.key!=='c01'||saved.runs.c01)return current
  if(data.next===true)return !saved.records.c02?STAGES[1]:current
  if(validRun(data,STAGES[0]))saved.runs.c01={steps:data.steps,board:data.board.slice()}
  return current
}
