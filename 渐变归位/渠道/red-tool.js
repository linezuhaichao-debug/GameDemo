// 小红书小工具 · 交接模板，尚未接入官方宿主
// 按授权能力提供图片保存、复制和分享。缺少原生能力时保留结果图供截图。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
