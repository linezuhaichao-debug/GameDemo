import {VERSION} from '../core/catalog.js'
import {parseSave} from './progress.js'
import {limit} from '../adapters/runtime.js'

// 只交换完成纪录。未完成的棋盘、当前关卡、设置和教学状态留在本机。
export function mergeRecords(local,remote){
  const records={...local}
  for(const [key,r] of Object.entries(remote)){
    const a=records[key]
    records[key]=!a?{...r}:{best:Math.min(a.best,r.best),wins:Math.max(a.wins,r.wins),time:Math.max(a.time,r.time)}
  }
  return records
}
function validate(snapshot){
  if(!snapshot||typeof snapshot.revision!=='string'||snapshot.version!==VERSION)throw Error('版本不匹配')
  const parsed=parseSave(JSON.stringify({version:VERSION,records:snapshot.records,runs:{}}))
  if(!parsed||Object.keys(parsed.records).length!==Object.keys(snapshot.records).length)throw Error('远端记录不完整')
  return parsed.records
}
const syncing=new WeakSet()
export async function syncRecords(journal,cloud,timeout=8000){
  if(syncing.has(journal))return 'busy'
  syncing.add(journal)
  try{
    const snapshot=await limit(cloud.read(),timeout)
    const data=mergeRecords(journal.data.records,validate(snapshot))
    const records=JSON.parse(JSON.stringify(data))
    const written=await limit(cloud.write({version:VERSION,records},snapshot.revision),timeout)
    if(written!==true)return 'conflict'
    journal.data.records=mergeRecords(journal.data.records,data)
    journal.commit()
    return journal.temporary?'temporary':'done'
  }catch{return 'failed'}
  finally{syncing.delete(journal)}
}
