// 在游戏脚本之前运行。平台信息只影响留白，接口缺失、过旧或超时都不阻塞开局。
const stage=document.getElementById('stage');
const game=document.getElementById('game');
const xhs=window.xhs;
const api=xhs?.miniTool;
let lastRequest=0;
game.dataset.maxDpr='1.5';

/**
 * 提取主版本、次版本和修订号，忽略末三位打包序号。
 * @param {object|undefined} env 启动参数中的 miniToolEnv。
 * @returns {number} 版本比较值，取不到时为零，仅用于禁用可选窗口接口。
 */
function version(env) {
  const value=env?.buildVersion;
  if(!/^[1-9]\d{6,}$/.test(value)||!Number.isSafeInteger(Number(value)))return 0;
  return Math.floor(Number(value)/1000);
}

/**
 * 矩形和安全区均为容器逻辑坐标。舞台可能在横向窗口居中，扣掉已有的外边距。
 * @param {object} info 平台返回的窗口快照。
 * @param {number} client 去掉打包序号的客户端版本号。
 * @returns {void}
 */
function layout(info,client) {
  if(!info?.safeArea)return;
  const menu=info.menuButtons||{};
  const visible=r=>r&&r.width>0&&r.height>0&&Number.isFinite(r.bottom);
  const buttons=client>=9550&&visible(menu.capsule)?[menu.capsule]:
    [menu.back,menu.me,menu.share].filter(visible);
  const rect=stage.getBoundingClientRect();
  const top=Math.max(info.safeArea.top||0,...buttons.map(r=>r.bottom));
  const bottom=info.safeArea.bottom;
  if(Number.isFinite(top)&&(top>0||buttons.length)){
    stage.style.setProperty('--safe',Math.max(10,Math.ceil(top-rect.top)+8)+'px');
  }
  if(Number.isFinite(bottom)&&bottom>0){
    stage.style.setProperty('--bottom',Math.max(12,Math.ceil(rect.bottom-bottom)+5)+'px');
  }
}

/**
 * 先用首帧快照，再按需异步取窗口尺寸。丢弃旋转前未返回的旧请求。
 * @returns {Promise<void>} 出错时保留当前有效留白或 CSS 兜底。
 */
async function measure() {
  const id=++lastRequest;
  stage.style.setProperty('--unit',stage.clientWidth/100+'px');
  try {
    let env=xhs?.launchOptions?.miniToolEnv;
    if(!version(env)&&typeof api?.getLaunchOptions==='function'){
      env=(await api.getLaunchOptions())?.miniToolEnv;
    }
    const client=version(env);
    if(id!==lastRequest||client<9490)return;
    if(id===1)layout(env.windowInfo,client);
    if(typeof api?.getWindowInfo!=='function')return;
    const info=await api.getWindowInfo();
    if(id===lastRequest)layout(info,client);
  } catch {
    // 模拟器和旧版容器可能不提供测量接口，使用 CSS 安全区。
  }
}

measure();
window.addEventListener('resize',measure);
window.addEventListener('pageshow',measure);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)measure();});
