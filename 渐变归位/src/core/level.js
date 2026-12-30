import {STAGES} from './catalog.js'
export const LEVEL=STAGES[0]
export const locked=(i,level=LEVEL)=>level.anchors.includes(i)
export const SIZE=LEVEL.cols*LEVEL.rows
export const PHASE=Object.freeze({DEMO:0,PLAY:1,MOVE:2,WIN:3,POSTER:4})

export function minimumSteps(board,level=LEVEL) {
  const size=level.cols*level.rows
  if (!Array.isArray(board)||board.length!==size ||new Set(board).size!==size ||
    !board.every(i=>Number.isInteger(i)&&i>=0&&i<size)||
    !level.anchors.every(i=>board[i]===i))throw Error('非法棋盘')
  const visited=new Uint8Array(size)
  let steps=0
  for(let i=0;i<size;i++){
    if(visited[i])continue
    visited[i]=1
    for(let j=board[i];j!==i;j=board[j]){visited[j]=1;steps++}
  }
  return steps
}
export function initialBoard(level=LEVEL){
  const board=Array.from({length:level.cols*level.rows},(_,i)=>i)
  for(const loop of level.loops)
    loop.forEach((to,i)=>{board[to]=loop[(i+loop.length-1)%loop.length]})
  if(!level.best || minimumSteps(board,level)!==level.best)throw Error('关卡参数不匹配')
  return board
}
export function misplaced(board){
  return board.reduce((sum,id,pos)=>sum+Number(id!==pos),0)
}
export function score(steps,level=LEVEL){
  const best=minimumSteps(initialBoard(level),level)
  const percent=Math.min(100,Math.max(0,Math.round(best/Math.max(steps,1)*100)))
  return {steps,best,percent,rank:percent===100?'完美':percent>=50?'丝滑':'已归位'}
}
// 从初始排列变到指定排列的最短距离和奇偶性约束，用于拒绝损坏的中途进度。
export function validRun(run,level){
  if(!Number.isSafeInteger(run?.steps)||run.steps<=0||run.steps>9999999)return false
  try{
    if(!minimumSteps(run.board,level))return false
    const start=initialBoard(level)
    const diff=minimumSteps(run.board.map(id=>start.indexOf(id)),level)
    return run.steps>=diff&&(run.steps-diff)%2===0
  }catch{return false}
}
export class Round{
  constructor(demo=false,level=LEVEL,run){
    this.level=level
    this.reset(demo)
    if(validRun(run,level)){
      this.phase=PHASE.PLAY;this.board=run.board.slice();this.steps=run.steps
    }
  }
  reset(demo=false){
    this.board=initialBoard(this.level)
    this.phase=demo?PHASE.DEMO:PHASE.PLAY
    this.selected=-1;this.steps=this.streak=0
    this.move=this.result=null;this.committed=false
  }
  tap(i){
    if(!Number.isInteger(i)||i<0||i>=this.board.length||this.phase>PHASE.PLAY)return
    this.phase=PHASE.PLAY
    if(locked(i,this.level))return 'anchor'
    if(i===this.selected){this.selected=-1;return 'cancel'}
    if(this.selected<0){this.selected=i;return 'select'}
    this.move=[this.selected,i];this.phase=PHASE.MOVE;this.selected=-1
    return 'swap'
  }
  land(){
    if(this.phase!==PHASE.MOVE)return
    const [a,b]=this.move,board=this.board
    ;[board[a],board[b]]=[board[b],board[a]]
    this.steps++
    const hits=this.move.filter(i=>board[i]===i)
    this.streak=hits.length?this.streak+1:0
    this.move=null
    this.phase=misplaced(board)?PHASE.PLAY:PHASE.WIN
    return hits
  }
  settle(){
    if(this.phase!==PHASE.WIN)return
    this.phase=PHASE.POSTER
    return this.result=score(this.steps,this.level)
  }
}
