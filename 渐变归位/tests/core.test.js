import test from 'node:test'
import assert from 'node:assert/strict'
import {Round,initialBoard,minimumSteps,misplaced,score,PHASE,LEVEL,locked} from '../src/core/level.js'
import {minDistance,tiles,sample} from '../src/core/color.js'
import {readSettings,persist} from '../src/persistence/settings.js'

test('演示与实盘隔离，固定三循环恰好两步',()=>{
  const demo=initialBoard(),g=new Round(true)
  demo.reverse()
  assert.equal(g.phase,PHASE.DEMO)
  assert.equal(misplaced(g.board),3)
  assert.equal(minimumSteps(g.board),2)
  assert.deepEqual(g.board,initialBoard())
  assert.equal(g.tap(10),'select')
  assert.equal(g.selected,10)
  assert.equal(g.steps,0)
  assert.deepEqual(g.board,initialBoard())
})
test('防止重复、缺失、非法编号及锚点移动',()=>{
  for(const bad of [[],Array(12).fill(0),initialBoard().reverse(),initialBoard().with(4,-1),initialBoard().with(1,1.8)]){
    assert.throws(()=>minimumSteps(bad))
  }
})
test('误触不计步，动画内输入无效，重开撤回尚未落地的交换',()=>{
  const g=new Round()
  g.tap(4)
  for (const i of [null,12,NaN,-1,.5,...LEVEL.anchors])g.tap(i)
  assert.equal(g.selected,4)
  assert.equal(g.tap(4),'cancel')
  g.tap(1);g.tap(5);g.tap(10)
  assert.equal(g.phase,PHASE.MOVE)
  assert.equal(g.selected,-1)
  assert.equal(g.steps,0)
  g.reset()
  assert.equal(g.land(),undefined)
  assert.equal(g.steps,0)
  assert.deepEqual(g.board,initialBoard())
})
test('错误交换可撤回，完成只结算一次，评级随步数变化',()=>{
  for(const [pairs,percent,rank] of [[0,100,'完美'],[1,50,'丝滑'],[2,33,'已归位']]){
    const g=new Round()
    for(let j=0;j<pairs*2;j++){
      g.tap(6);g.tap(8);g.land();g.land()
    }
    g.tap(1);g.tap(10);assert.deepEqual(g.land(),[10])
    g.tap(1);g.tap(5);assert.deepEqual(g.land(),[1,5])
    assert.equal(g.phase,PHASE.WIN)
    g.tap(4)
    assert.deepEqual(g.settle(),{best:2,steps:2+pairs*2,percent,rank})
    assert.equal(g.settle(),undefined)
    g.reset()
    assert.equal(g.result,null)
  }
  assert.equal(score(0).percent,100)
})
test('独立广度优先搜索穷举 8! 种排列，逐一验证理论步数与可达性',()=>{
  const origin=Array.from({length:12},(_,i)=>i)
  const moves=origin.filter(i=>!locked(i))
  const encode=p=>p.map(v=>String.fromCharCode(65+v)).join('')
  const seen=new Set([encode(origin)])
  const queue=[[origin,0]]
  for(const [board,cost] of queue){
    assert.equal(minimumSteps(board),cost)
    for(const a of moves)for(const b of moves){
      if(a>=b) continue
      const copy=board.slice()
      ;[copy[a],copy[b]]=[copy[b],copy[a]]
      const key=encode(copy)
      if(seen.has(key))continue
      seen.add(key);queue.push([copy,cost+1])
    }
  }
  assert.equal(seen.size,40320)
})
test('色域、中心色差和纹理唯一性',()=>{
  assert.ok(minDistance(tiles)>=LEVEL.minimumDistance)
  assert.equal(new Set(tiles.map(t=>t.dots+','+t.lines)).size,12)
  for(let y=-.5;y<=3.5;y+=.05)for(let x=-.5;x<=2.5;x+=.05)
    for(const channel of sample(x,y))assert.ok(channel>=0&&channel<=255&&Number.isInteger(channel))
})
test('设置读写有白名单，兼容损坏、禁用和无存储',()=>{
  const storage={getItem(){return this.raw},setItem(k,v){this.raw=v}}
  const defaults={music:true,fx:true,texture:false}
  storage.raw='损坏'
  assert.deepEqual(readSettings(storage),defaults)
  persist({music:0,fx:false,texture:true,unknown:'bad'},storage)
  assert.deepEqual(readSettings(storage),{music:true,fx:false,texture:true})
  const denied={getItem(){throw Error()},setItem(){throw Error()}}
  assert.deepEqual(readSettings(denied),defaults)
  assert.doesNotThrow(()=>persist(defaults,denied))
})
