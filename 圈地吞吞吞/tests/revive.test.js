import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../src/game.js';
import {cell,STEP} from '../src/town.js';
import {foregroundClock,homeForRevive,revive} from '../src/taptap/revive.js';
import {rewardedVideo} from '../src/taptap/rewarded.js';

/** @returns {Match} 正常完成第一圈后被电脑对手切线的可复活对局。 */
function interrupted(){
  const game=new Match();
  for(let i=0;i<8/STEP;i++)game.tick();
  game.steer(0,-1);
  while(!game.done)game.tick();
  assert.equal(game.reason,'cut');
  assert.ok(game.me.score>0);
  return game;
}

test('复活不改变地图、物品、对手、进度或剩余时间，下一次切线不再提供复活',()=>{
  const game=interrupted(),p=game.me;
  const snapshot=()=>[game.clock,game.time,game.frames,p.score,p.xp,p.level,p.area,p.count,p.loops,
    Array.from(game.grid.owner),game.items.map(o=>o.taken),JSON.stringify(game.players.slice(1))];
  const before=snapshot();
  assert.ok(revive(game,p));assert.deepEqual(snapshot(),before);
  assert.ok(p.alive&&!p.hitBy&&!p.trail.length&&!p.path.length&&!game.done);
  assert.equal(game.grid.owner[cell(p.x,p.z)],p.id);
  assert.equal(p.lastSafe,cell(p.x,p.z));
  assert.equal(game.lines.includes(p.id),false);
  game.steer(0,-1);game.tick();
  assert.ok(game.clock<before[0]&&p.alive);
  p.hitBy=2;game.eliminate(p);
  assert.equal(homeForRevive(game),-1);
  assert.equal(revive(game,p),false);
  game.reset(51);assert.equal(game.me.revived,undefined);
  assert.equal(revive(game,p),false);
});

test('不在已被抢走的出生点复活，时间到或地块丢光也不展示',()=>{
  const game=interrupted(),p=game.me;
  const initial=homeForRevive(game);
  game.grid.owner[initial]=2;
  assert.notEqual(homeForRevive(game),initial);
  game.reason='lost';assert.equal(homeForRevive(game),-1);
  game.reason='time';assert.equal(homeForRevive(game),-1);
  game.reason='cut';game.clock=0;assert.equal(homeForRevive(game),-1);
  game.clock=1;game.grid.owner.fill(0);assert.equal(homeForRevive(game),-1);
  assert.equal(revive(game,p),false);
});

test('重开后旧广告回调不能用在新一局，原有领地无法被旧角色覆盖',()=>{
  const previous=interrupted(),next=interrupted();
  assert.equal(revive(next,previous.me),false);
  assert.equal(next.me.alive,false);assert.ok(revive(next,next.me));
});

test('首分钟只累计前台时间',()=>{
  const page=new EventTarget();
  let now=0;
  const elapsed=foregroundClock(page,()=>now);
  now=37000;page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
  now+=70000;assert.equal(elapsed(),37000);
  page.hidden=false;page.dispatchEvent(new Event('visibilitychange'));
  now+=22999;assert.equal(elapsed(),59999);
  now++;assert.equal(elapsed(),60000);
});

/** @returns {object} 可控制加载、展示、关闭及失败时机的宿主替身。 */
function mock(){
  const ad={
    created:0,shown:0,onClose(fn){this.close=fn;},onError(fn){this.error=fn;},
    async load(){},async show(){this.shown++;}
  };
  const sdk={createRewardedVideoAd({orientation,adUnitId}){
    assert.equal(orientation,'portrait');assert.equal(adUnitId,'1065042');ad.created++;return ad;
  }};
  return {sdk,ad};
}

test('不因加载成功、展示完成、提前关闭、异常类型、重复关闭或连点而多发奖励',async()=>{
  const {sdk,ad}=mock(),video=rewardedVideo(sdk);
  for(const isEnded of [false,undefined,1,'true',true]){
    const pending=video.watch();
    assert.equal(await video.watch(),'busy');
    ad.close({isEnded});ad.close({isEnded:true});
    assert.equal(await pending,isEnded===true?'watched':'skipped');
  }
  assert.equal(ad.created,1);assert.equal(ad.shown,5);
});

test('无填充、抛错与宿主异步错误能恢复操作，不给复活',async()=>{
  const {sdk,ad}=mock(),video=rewardedVideo(sdk);
  assert.equal(await rewardedVideo({}).watch(),'unavailable');
  const pending=video.watch();ad.error({errCode:'2004'});
  assert.equal(await pending,'unavailable');assert.equal(ad.shown,0);
  ad.show=()=>Promise.reject(Error('播放失败'));
  assert.equal(await video.watch(),'unavailable');
  ad.load=()=>{throw Error('加载失败');};
  assert.equal(await video.watch(),'unavailable');
});

test('超时或免费重开后，原请求延迟加载完成也不会在对局中弹广告',async()=>{
  const {sdk,ad}=mock(),video=rewardedVideo(sdk,8);
  let finish;
  ad.load=()=>new Promise(resolve=>{finish=resolve;});
  assert.equal(await video.watch(),'unavailable');
  finish();await Promise.resolve();
  const pending=video.watch();video.cancel();finish();
  assert.equal(await pending,'cancelled');assert.equal(ad.shown,0);
});

test('重开时原生广告尚未关闭，迟到的完播事件不能发给下一次观看',async()=>{
  const {sdk,ad}=mock(),video=rewardedVideo(sdk);
  const old=video.watch();await Promise.resolve();assert.equal(ad.shown,1);
  video.cancel();assert.equal(await old,'cancelled');
  assert.equal(await video.watch(),'busy');
  ad.close({isEnded:true});
  const next=video.watch();await Promise.resolve();ad.close({isEnded:false});
  assert.equal(await next,'skipped');
});
