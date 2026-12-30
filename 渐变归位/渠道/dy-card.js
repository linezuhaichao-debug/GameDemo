// 抖音兴趣卡 · 交接模板，尚未接入官方宿主
// 将卡面打开落地页的回调映射到 openFull，核实卡片容器的保存与分享权限。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
