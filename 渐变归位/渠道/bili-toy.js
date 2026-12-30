// Bilibili Toy · 交接模板，尚未接入官方宿主
// 核实存档版本、图片保存与站内分享，只有具备版本校验时才启用手动同步。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
