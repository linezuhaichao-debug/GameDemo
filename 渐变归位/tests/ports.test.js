import test from 'node:test'
import assert from 'node:assert/strict'
import {namespaced,environment,cleanInsets,actions} from '../src/adapters/runtime.js'
import {Journal,KEY} from '../src/persistence/progress.js'
import {syncRecords} from '../src/persistence/sync.js'
import {handoff,destination} from '../src/core/transfer.js'
import {Round,PHASE} from '../src/core/level.js'
import {STAGES} from '../src/core/catalog.js'

const memory=()=>{
  const map=new Map()
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
}
const round=()=>{
  const g=new Round()
  g.tap(1);g.tap(10);g.land()
  return g
}
const win=g=>{g.tap(1);g.tap(5);g.land();return g}
test('浏览器继承 P1 存档，其他渠道独立，异步和禁用存储不能误报持久化',()=>{
  const store=memory()
  const web=new Journal(namespaced(store,'web'))
  web.open(STAGES[3]);assert.equal(JSON.parse(store.getItem(KEY)).active,'c04')
  assert.equal(new Journal(namespaced(store,'web')).initial().key,'c04')
  assert.equal(new Journal(namespaced(store,'xyz')).initial().key,'c01')
  for(const s of [false,{setItem:async()=>true},{setItem:()=>false}]){
    const j=new Journal(namespaced(s,'web'))
    j.open(STAGES[3]);assert.ok(j.temporary)
  }
})
test('暂停来源独立合并，安全区拒绝负数、字符串、无限值和过大值',()=>{
  let state
  const feed=environment({hidden:true,muted:true},s=>{state=s})
  feed.page(true);feed.host({hidden:false})
  assert.ok(state.hidden)
  feed.page(false);assert.ok(!state.hidden&&state.muted)
  feed.host({hidden:true});feed.page(false);assert.ok(state.hidden)
  assert.deepEqual(cleanInsets({left:NaN,right:'10',top:-1,bottom:99999},360,640),{top:0,bottom:192,left:0,right:0})
})
test('接口防重入、缺失、取消、拒绝、超时与未确认结果',async()=>{
  let end,calls=0
  const port=actions({
    save:()=>new Promise(resolve=>{end=resolve;calls++}),
    cancel:()=>{throw Object.assign(Error(),{name:'AbortError'})},
    fail:async()=>{throw Error()},unknown:()=>true,timeout:()=>new Promise(()=>{})
  },30)
  const writing=port.request('save',{})
  assert.equal(await port.request('save',{}),'busy')
  end('requested');assert.equal(await writing,'requested')
  assert.equal(calls,1)
  for(const [op,status] of Object.entries({share:'unsupported',cancel:'cancelled',fail:'failed',unknown:'failed',timeout:'failed'}))
    assert.equal(await port.request(op,{}),status)
})
test('仅交接合法实盘，不从地址参数计胜，已有存档优先',()=>{
  const j=new Journal(memory()),g=round(),value=handoff(g)
  assert.equal(handoff(new Round(true)),undefined)
  for(const bad of [{...value,board:[]},{...value,steps:2},{...value,version:2},{...value,steps:-1}]){
    destination(j,bad);assert.equal(j.data.runs.c01,undefined)
  }
  assert.equal(destination(j,{version:1,next:true}).key,'c02')
  assert.deepEqual(j.data.records,{})
  assert.equal(destination(j,value).key,'c01')
  assert.deepEqual(j.data.runs.c01.board,g.board)
  assert.equal(destination(j,{version:1,next:true}).key,'c01')
  j.open(STAGES[6]);assert.equal(destination(j,value).key,'c07')
  win(g);assert.equal(g.phase,PHASE.WIN)
  j.win(g,100,true)
  assert.equal(j.initial().key,'c07');assert.equal(j.data.runs.c01.steps,1)
  assert.equal(j.data.records.c01.wins,1)
})
test('同步合并最少步数与较多次数，保留本机对局、教学和并发写入',async()=>{
  const journal=new Journal(memory())
  journal.win(win(round()),500)
  const g=round();journal.open(g.level);journal.checkpoint(g)
  const cloud={
    read(){return {version:1,revision:'5',records:{c01:{best:4,wins:3,time:401},c02:{best:3,wins:1,time:345}}}},
    write(data,revision){
      assert.deepEqual(Object.keys(data),['version','records']);assert.equal(revision,'5')
      assert.deepEqual(data.records.c01,{best:2,wins:3,time:500})
      journal.data.records.c03={best:3,wins:1,time:600}
      return true
    }
  }
  const sync=syncRecords(journal,cloud)
  assert.equal(await syncRecords(journal,cloud),'busy')
  assert.equal(await sync,'done')
  assert.equal(journal.data.taught,true)
  assert.deepEqual(journal.data.runs.c01.board,g.board)
  assert.equal(journal.stats().normal,3)
  assert.equal(new Journal(journal.store).stats().total,5)
})
test('坏版本、损坏记录、超时与版本冲突不能覆盖本机或主动清空远端',async()=>{
  const journal=new Journal(memory());journal.win(win(round()),500)
  const before=JSON.stringify(journal.data)
  let writes=0
  const valid={version:1,revision:'0',records:{c02:{best:3,wins:1,time:120}}}
  const run=s=>syncRecords(journal,{read:()=>s,write(){writes++;return false}},15)
  for(const bad of [null,{...valid,version:2},{...valid,records:{c01:{best:1,wins:1,time:1}}},new Promise(()=>{})])
    assert.equal(await run(bad),'failed')
  assert.equal(writes,0)
  assert.equal(await run(valid),'conflict')
  assert.equal(writes,1)
  assert.equal(JSON.stringify(journal.data),before)
})
