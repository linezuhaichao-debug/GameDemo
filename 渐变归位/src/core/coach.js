import {PHASE,misplaced} from './level.js'
// 每次重新查看实盘，以当前排列给出能让至少一格归位的交换。提示层不拦截触摸。
export function instruction(game){
  const {board,selected,phase,steps,level}=game
  const first=level.number===1 && steps===0
  if(phase===PHASE.MOVE)return {line:'两块正在交换位置',tip:'每次交换只计一步'}
  if(phase>=PHASE.WIN)return {line:'全部归位，渐变完成！',tip:'色卡已收入图鉴'}
  const lastPair=level.number===1 && board[1]===5 && board[5]===1 && misplaced(board)===2
  if(selected>=0){
    if(board[selected]===selected){
      return {line:'这块已经归位，再点它取消',tip:'也可先交换，再换回来',target:selected}
    }
    const target=board[selected]
    if(lastPair)return {target,line:selected===1?'点右边的橙色块，完成渐变':'点上面的粉色块，完成渐变',
      tip:'让橙色接在黄色和红色之间'}
    const line=first&&selected===1?'再点最下排的粉块，交换位置':misplaced(board)===2?'点亮框里的另一块，完成渐变':'点亮框里的色块，交换位置'
    return {target,line,tip:'再点原块取消，不计步'}
  }
  const target=board.findIndex((id,i)=>id!==i)
  if(first)return {target,line:'先点最上面的蓝色块',tip:'点两块交换，拼出连续渐变'}
  if(lastPair&&steps===1)return {target,line:'蓝色归位了！再点上面的粉块',tip:'发光表示归位，带锁的色块固定'}
  return {target,line:misplaced(board)===2?'点亮框里的色块，再换一次':'点亮框里的色块',
    tip:game.streak?'发光表示归位，带锁的色块固定':'带锁的色块固定，其余任意两块可换'}
}
