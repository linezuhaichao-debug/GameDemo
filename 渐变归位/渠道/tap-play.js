// TapTap Play · 交接模板，尚未接入官方宿主
// 关注模式接管、启动通知、心跳、静音、存储与多语言。这里的分离入口仅演示交互。
/** @type {import('../src/adapters/host').Factory} */
export default function createHost(context){
  return globalThis.GradientHost
}
