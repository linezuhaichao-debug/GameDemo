/**
 * 创建本页面唯一的激励视频控制器。仅在玩家点击后创建实例、加载并展示。
 * @param {object} tap TapTap H5 宿主注入的对象，测试可提供同接口的替身。
 * @param {number} loadMs 加载超时上限，超时后异步返回的 load 不能再弹出广告。
 * @returns {{watch:()=>Promise<string>, cancel:()=>void}} 只有 watched 表示完整观看。
 */
export function rewardedVideo(tap,loadMs=10000) {
  let ad=null,pending=null,waitingForClose=false;

  /**
   * 先解除当前请求，再通知界面。迟到的 Promise 和重复回调不得重复结算。
   * @param {object|null} request 发起本次展示的请求。
   * @param {string} status 观看、取消、失败或提前退出的结果。
   * @returns {void}
   */
  function settle(request,status){
    if(!request||pending!==request)return;
    clearTimeout(request.timer);
    pending=null;
    request.resolve(status);
  }

  /** @returns {void} 绑定一次宿主回调，后续对局复用同一实例。 */
  function connect(){
    // 当前游戏的竖屏激励位。H5 同时支持通过 orientation 选择对应方向。
    const video=tap.createRewardedVideoAd({adUnitId:'1065042',orientation:'portrait'});
    if(!['onClose','onError','load','show'].every(k=>typeof video?.[k]==='function')){
      throw Error('当前客户端没有完整的激励视频能力');
    }
    video.onClose(result=>{
      waitingForClose=false;
      if(pending?.showing)settle(pending,result?.isEnded===true?'watched':'skipped');
    });
    video.onError(()=>{
      waitingForClose=false;
      settle(pending,'unavailable');
    });
    ad=video;
  }

  return {
    /** @returns {Promise<string>} 加载成功或 show 返回均不能发奖，只认有效关闭回调。 */
    watch(){
      if(pending||waitingForClose)return Promise.resolve('busy');
      return new Promise(resolve=>{
        const request=pending={resolve,showing:false,timer:null};
        request.timer=setTimeout(()=>settle(request,'unavailable'),loadMs);
        try {
          if(!ad)connect();
          Promise.resolve(ad.load()).then(()=>{
            if(request!==pending)return;
            if(typeof document!=='undefined'&&document.hidden){
              settle(request,'unavailable');return;
            }
            clearTimeout(request.timer);
            request.showing=true;
            // 单例关闭事件不携带局号。超时后允许免费重开，但旧窗口关闭前不接受下一次观看。
            request.timer=setTimeout(()=>{
              waitingForClose=true;
              settle(request,'unavailable');
            },180000);
            return ad.show();
          }).catch(()=>settle(request,'unavailable'));
        } catch {settle(request,'unavailable');}
      });
    },
    /** @returns {void} 免费重开使上一局的请求失效，不干预原生播放器。 */
    cancel(){
      if(pending?.showing)waitingForClose=true;
      settle(pending,'cancelled');
    }
  };
}
