/**
 * 管理一个页面的唯一绘制循环。Three.js 自行重建 GPU 资源，这里只管暂停、
 * 恢复首帧和用户操作。后台、丢失上下文和结算期间均不空转。
 * @param {object} options 渲染器、界面元素和对局提供的回调。
 * @param {import('./world.js').World} options.world 当前对局共用的场景。
 * @param {Record<string, HTMLElement>} options.ui 由入口收集的页面节点。
 * @param {(dt:number)=>boolean} options.tick 推进一帧，返回是否需要下一帧。
 * @param {()=>void} options.suspend 释放输入并停止音效，不清除对局。
 * @param {()=>void} options.redraw 以零时间差重画当前场景。
 * @returns {()=>void} 恢复首帧或重新开局时调用，多次请求只排队一次。
 */
export function bindDisplay({world,ui,tick,suspend,redraw}) {
  const canvas=world.renderer.domElement;
  let pending=null,last=null,lost=false,away=false,failed=false;

  function pause() {
    if(pending!==null)cancelAnimationFrame(pending);
    pending=last=null;
    suspend();
  }
  function blocked() {return away||lost||failed||document.hidden;}
  function request() {
    if(!blocked()&&pending===null)pending=requestAnimationFrame(frame);
  }
  function frame(stamp) {
    pending=null;
    if(blocked())return;
    const dt=last===null?0:Math.min(.15,Math.max(0,(stamp-last)/1000));
    last=stamp;
    try {
      if(tick(dt))request();
      else last=null;
    } catch(error) {fail(error);}
  }
  function fail(error) {
    failed=true;pause();
    ui.problem.textContent='画面恢复失败，请重新打开游戏。';
    ui.error.hidden=false;
    console.error(error);
  }
  function resize() {
    if(blocked()||!world.resize())return;
    world.feedback.resize(world.w,world.h,world.dpr);
    if(pending===null)redraw();
  }
  function resume() {
    if(blocked())return;
    try {
      resize();
      // 即使窗口尺寸没有变化，恢复后也要刷新 GPU 缓冲，成功以后才允许继续输入。
      if(!ui.error.hidden) {
        redraw();
        ui.error.hidden=true;
      }
      if(ui.stage.dataset.state!=='end')request();
    } catch(error) {fail(error);}
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;pause();
    ui.problem.textContent='正在恢复画面，本局已暂停。若长时间未恢复，可重新打开游戏。';
    ui.error.hidden=false;
  });
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;resume();});
  window.addEventListener('pagehide',()=>{away=true;pause();});
  window.addEventListener('pageshow',()=>{away=false;resume();});
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('resize',resize);
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(ui.stage);
  resume();
  return request;
}
