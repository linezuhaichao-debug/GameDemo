const KEY='gradient-home:settings:1'
const defaults={music:true,fx:true,texture:false}
export function readSettings(storage) {
  const settings={...defaults}
  try {
    const data=JSON.parse(storage.getItem(KEY))
    for (const key of Object.keys(defaults)) if (typeof data?.[key]==='boolean') settings[key]=data[key]
  } catch { /* 隐私模式或旧数据不可读时使用默认设置 */ }
  return settings
}
export function persist(settings,storage){
  try { storage.setItem(KEY,JSON.stringify(settings)) }
  catch { /* 禁用存储时本次体验仍然可用 */ }
}
