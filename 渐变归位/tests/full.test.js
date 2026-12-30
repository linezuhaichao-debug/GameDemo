import test from 'node:test'
import assert from 'node:assert/strict'
import {STAGES, daily, today, findLevel} from '../src/core/catalog.js'
import {initialBoard,minimumSteps,misplaced,PHASE,Round,score,validRun} from '../src/core/level.js'
import {fieldFor} from '../src/core/color.js'
import {instruction} from '../src/core/coach.js'
import {Journal,KEY} from '../src/persistence/progress.js'

function memory(){
  const data=new Map()
  return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}
}
function solve(g){
  let count=minimumSteps(g.board,g.level)
  while(g.phase===PHASE.PLAY){
    const a=instruction(g).target
    assert.equal(g.tap(a),'select')
    const b=instruction(g).target
    assert.equal(g.tap(b),'swap')
    assert.ok(g.land().length)
    assert.equal(minimumSteps(g.board,g.level),--count)
  }
  assert.equal(g.phase,PHASE.WIN)
  assert.equal(count,0)
  return g
}
test('18 道常规题的色差、排列、理论最优、逐步教学与重开',()=>{
  assert.equal(STAGES.length,18)
  assert.equal(new Set(STAGES.map(l=>l.name)).size,18)
  assert.equal(new Set(STAGES.map(l=>l.palette.flat().join())).size,18)
  let best=0
  for(const l of STAGES){
    const g=new Round(false,l)
    assert.ok(l.best>=best);best=l.best
    assert.equal(l.anchors.length,4-2*l.tier)
    assert.equal(misplaced(g.board),l.loops.flat().length)
    assert.ok(fieldFor(l).distance>=l.minimumDistance)
    assert.equal(solve(g).steps,best)
    assert.equal(g.settle().percent,100)
    g.reset();assert.equal(g.steps,0);assert.deepEqual(g.board,initialBoard(l))
  }
})
test('首关不吞第一次触摸，误点已归位色块会教取消，任意首步后都能继续引导',()=>{
  const g=new Round()
  assert.equal(instruction(g).target,1)
  g.tap(1);assert.equal(instruction(g).target,10)
  g.tap(10);g.land()
  assert.equal(instruction(g).target,1)
  g.tap(1);assert.equal(instruction(g).target,5)
  for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    g.reset();g.tap(i)
    if(g.selected>=0&&g.board[i]===i)assert.equal(instruction(g).target,i)
    g.tap(j)
    if(g.phase===PHASE.MOVE)g.land()
    if(g.selected>=0)g.tap(g.selected)
    solve(g)
  }
})
test('东八区跨年与闰日；连续 1096 天每日题稳定、合法、可解，覆盖全部主题',()=>{
  assert.equal(today(Date.parse('2026-12-31T15:59:59.999Z')),'2026-12-31')
  assert.equal(today(Date.parse('2026-12-31T16:00:00.000Z')),'2027-01-01')
  assert.equal(findLevel('d2026-02-29'),undefined)
  const themes=new Set()
  for(let i=0;i<1096;i++){
    const date=today(Date.UTC(2026,0,1+i))
    const l=daily(date);themes.add(l.id)
    assert.deepEqual(findLevel(l.key),l)
    assert.ok(l.best>=7&&l.best<=12)
    assert.ok(fieldFor(l).distance>=l.minimumDistance)
    assert.equal(solve(new Round(false,l)).steps,l.best)
  }
  assert.equal(themes.size,18)
})
test('存档跨关与跨日分离，损坏时回退，禁用时可在内存完成',()=>{
  const store=memory(),j=new Journal(store),l=STAGES[0]
  const g=new Round()
  j.teach(true);j.open(l)
  g.tap(1);g.tap(10);g.land()
  j.checkpoint(g)
  assert.equal(validRun({board:g.board,steps:2},l),false)
  const d=daily('2028-02-29')
  j.open(d)
  const other=new Round(false,d)
  other.tap(1);other.tap(2);other.land();j.checkpoint(other)
  store.setItem(KEY,'{')
  const restored=new Journal(store)
  assert.equal(restored.initial(d.date).key,d.key)
  assert.equal(restored.initial('2028-03-01').key,l.key)
  assert.equal(restored.data.taught,true)
  assert.deepEqual(restored.open(l).board,g.board)
  assert.deepEqual(restored.open(d).board,other.board)
  restored.open(daily('2028-03-01'))
  assert.equal(restored.data.runs[d.key],undefined)
  for(const k of [KEY,KEY+':backup'])store.setItem(k,'拆坏')
  assert.deepEqual(new Journal(store).data.records,{})
  const tmp=new Journal({getItem(){throw Error()},setItem(){throw Error()}})
  tmp.open(l);tmp.win(solve(g))
  assert.equal(tmp.stats().normal,1);assert.equal(tmp.temporary,true)
})
test('每日与常规分开记分、图鉴去重、只提交一次、刷新最佳、全部完成',()=>{
  const store=memory(),j=new Journal(store)
  const d=daily('2026-12-30'),l=STAGES[d.id]
  function complete(level,pairs=0){
    const g=new Round(false,level)
    j.open(level)
    for(let i=0;i<pairs*2;i++){g.tap(1);g.tap(2);g.land()}
    solve(g)
    const summary=j.win(g)
    assert.equal(j.win(g),undefined)
    assert.equal(j.data.runs[level.key],undefined)
    return summary
  }
  assert.ok(complete(d,1).first)
  assert.ok(complete(d).improved)
  assert.equal(complete(d,2).best,d.best)
  assert.equal(complete(l).first,false)
  assert.equal(j.collected().size,1)
  for(const stage of STAGES)if(stage.id!==d.id)complete(stage)
  const saved=new Journal(store)
  assert.deepEqual(saved.stats(),{normal:18,days:1,perfect:19,total:21})
  assert.equal(saved.collected().size,18)
  assert.equal(saved.next(STAGES.at(-1)),undefined)
  assert.equal(score(9,STAGES[1]).percent,33)
})
