// 通用浏览器 · 本地运行
// 保留 P1 键名，未注入时使用浏览器能力。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
