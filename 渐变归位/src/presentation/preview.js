import {initialBoard,LEVEL} from '../core/level.js'
import {clamp} from '../core/color.js'

// 演示只变换两份独立的数组，不调用 Round.tap、存档或计分。
const start=initialBoard(LEVEL),example=start.slice()
;[example[1],example[10]]=[example[10],example[1]]
const pair=[1,10]
export function preview(board,light,time,pattern){
  const t=time%5700
  const selected=t>=360&&t<1320
  const lift=clamp((t-360)/160)
  if(t>=1320&&t<1630||t>=2480&&t<2790){
    const p=t<1630?(t-1320)/310:1-(t-2480)/310
    board.pose(start,-1,0,pair,p,pattern)
  }else{
    const display=t>=1630&&t<2480?example:start
    board.pose(display,selected?1:-1,lift,null,0,pattern)
    light.steady(display)
    if(selected)light.selected(1,lift)
    light.suggest(selected?10:1)
  }
}
