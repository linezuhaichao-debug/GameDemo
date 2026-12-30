// 抖音小站 · 交接模板，尚未接入官方宿主
// 分别处理推荐流和详情页入口，按正式模板实现跳转、暂停和进度交接。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
