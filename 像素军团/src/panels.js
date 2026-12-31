import {FRONT,frontNext,CHAPTERS,chapterNo,chapterTitle,chapterStart,stageId} from './frontMaps.js';
import './front.css';
import {INTRO,nextIntro} from './intro.js';
import {TYPES, UNIT_TYPES, BUILDINGS, power} from './rules.js';
import {available, inventoryCap, groupCap} from './campaign.js';
import {timer} from './tactical.js';
import {paint} from './icons.js';

const $=id=>document.getElementById(id);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const icon=name=>`<i data-icon="${name}"></i>`;
const btn=(action,label,kind='',off=false,key='')=>`<button class="action ${kind}" data-action="${action}" data-key="${key}" ${off?'disabled':''}>${label}</button>`;
const metrics=items=>`<div class="metrics">${items.map(([name,val])=>`<span><b>${escape(val)}</b>${name}</span>`).join('')}</div>`;
const cost=(v,prefix='')=>`<span class="cost">${icon('alloy')}${prefix}${v.alloy}　${icon('energy')}${prefix}${v.energy}</span>`;
const notice=text=>text?`<div class="notice-text">${text}</div>`:'';
const sec=end=>Math.max(0,Math.ceil((end-Date.now())/1000));
const progress=(end,total)=>`<div class="bar"><em style="width:${Math.min(100,Math.max(0,100-(end-Date.now())/10/total))}%"></em></div>`;
const shortage=(s,price)=>{
  const need=[];
  if(price.alloy>s.wallet.alloy)need.push(`合金差 ${price.alloy-s.wallet.alloy}，可从工坊领取`);
  if(price.energy>s.wallet.energy)need.push(`能源差 ${price.energy-s.wallet.energy}，可首胜获取`);
  return need.join('；');
};
const maxLabel={hq:'升级指挥中心',workshop:'修复合金工坊',training:'修复训练中心'};
const qualityName={auto:'自动',low:'省电',high:'精细'};
export function nextStep(s){
  if(s.opening&&s.nodes.BRIDGE.cleared){
    if(s.active)return [s.active.nodeId,'军团出征中'];
    const next=frontNext(s);
    const major=Math.min(9,chapterNo(next)),stage=FRONT[stageId(next)];
    return ['C'+major,!stage?'全九关完成 · 查看战绩':'第 '+major+' 关 '+chapterTitle(major)+' · '+stage.mission+' '+stage.name];
  }
  if(s.opening){
    const {workshop,training}=s.buildings;
    const stage=nextIntro(s);
    if(stage)return [stage.pin,'出征 '+stage.def.id.slice(2)+' · '+stage.def.name];
    if(!workshop.level&&!workshop.endAt)return ['workshop','修复合金工坊'];
    if(!training.level&&!training.endAt)return ['training','修复训练中心'];
    if(!workshop.level)return ['workshop','等待工坊修复'];
    if(!s.flags.FIRST_TRAIN&&!s.flags.FIRST_COLLECT&&workshop.storedAlloy)return ['workshop','领取第一份合金'];
    if(!training.level)return ['training','等待训练中心修复'];
    if(!s.flags.FIRST_TRAIN)return ['training',s.training?`新兵训练中 · ${sec(s.training.endAt)} 秒`:'训练一支轻装小队'];
    return ['C4','第 4 关 · 突袭'];
  }
}

// All copy, availability and cost previews are derived from live game state.
function facility(s,key){
  const def=BUILDINGS[key],b=s.buildings[key],hq=key==='hq',price=def.cost;
  const copy={hq:'升级后出战上限 8 → 10，库存上限 12 → 16。',workshop:'给失联仓库重新供电。每分钟产出 20 合金，仓库最多存 60。',training:'修复训练场，招募三种永久单位。训练完成后可编入同一支出征军团。'}[key];
  if(b.endAt)return [`${hq?'升级':'修复'}中`,def.name,`<p>${copy}</p>${progress(b.endAt,def.seconds)}${btn('close',`剩余 ${sec(b.endAt)} 秒 · 返回基地`,'gold')}`];
  if(b.level&&key==='workshop')return ['生产设施 · Lv.1',def.name,`<p>每 3 秒生产 1 合金。满仓后暂停生产。</p>${metrics([['仓库存量',`${b.storedAlloy}/60`],['持有合金',s.wallet.alloy]])}<div class="bar"><em style="width:${b.storedAlloy/60*100}%"></em></div>${btn('collect',`领取 ${b.storedAlloy} 合金`,'gold',!b.storedAlloy)}`];
  if(hq&&b.level===2)return ['主基地 · Lv.2',def.name,`${metrics([['可出战',groupCap(s)],['军团容量',inventoryCap(s)]])}<p>指挥权限已提升，可以派出 10 队。</p>${btn('region','进入区域图','gold')}`];
  const why=s.active?'出征期间不能施工':!s.nodes.DEPOT.cleared?('先通过第 3 关「指挥车亲征」'):hq&&s.opening&&!s.nodes.BRIDGE.cleared?'先完成首次训练':shortage(s,price);
  return [hq?'主基地 · Lv.1':'失修设施',def.name,`<p>${copy}</p><div class="reward">${cost(price)}<span>${def.seconds} 秒</span></div>${notice(why)}${btn('build',`${icon(hq?'upgrade':'tools')}${maxLabel[key]}`,'gold',!!why,key)}`];
}

function army(s,chosen,count=1){
  const units=available(s),q=s.training,key=q?.type||chosen||'rifle',u=UNIT_TYPES[key];
  const total={alloy:count*u.cost.alloy,energy:count*u.cost.energy};
  const why=s.active?'军团出征期间暂停招募':!s.buildings.training.level?'请先修复训练中心':!s.buildings.workshop.level?'请先修复合金工坊':s.army.length+count>inventoryCap(s)?'军团库存已满':shortage(s,total);
  const rows=TYPES.map(type=>{
    const unit=UNIT_TYPES[type],n=units.filter(v=>v.type===type).length;
    return `<button class="item ${type===key?'selected':''}" data-action="choose" data-key="${type}" aria-pressed="${type===key}">${icon(type)}<div><b>${unit.name} ×${n}</b><small>${unit.trainSec} 秒 · 战力 ${power([type])}</small></div>${cost(unit.cost)}</button>`;
  }).join('');
  const left=q?.unitIds?.length??1;
  const before=s.army.filter(v=>v.status!=='RESERVED').map(v=>v.type);
  const add=q?left:count;
  const delta=power(before.concat(Array(add).fill(key)))-power(before);
  const message=q?`${u.name} · 下一队 ${sec(q.endAt)} 秒`:`训练 ${count} 队 · ${count*u.trainSec} 秒`;
  const chooser=q?`<div class="row spread"><b>还剩 ${left} 队</b><small>每队 ${u.trainSec} 秒，依次入列</small></div>${progress(q.endAt,u.trainSec)}`:
    `<div class="row spread"><div class="counter"><button data-action="train-less" aria-label="减少训练数量" ${count<=1?'disabled':''}>−</button><b id="quantity">${count}</b><button data-action="train-more" aria-label="增加训练数量" ${s.army.length+count>=inventoryCap(s)?'disabled':''}>＋</button></div>${cost(total)}</div>${notice(why)}`;
  const preview=why&&!q?'':`<div class="row spread"><span>永久部队 ${before.length} → ${before.length+add}</span><span>战力 +${delta}</span></div>`;
  return [`库存 ${s.army.length}/${inventoryCap(s)}　·　出战上限 ${groupCap(s)}`,'军团训练',`<div class="list">${rows}</div>${chooser}${preview}${btn('train',message,'gold',!!why||!!q,key)}${btn('region','前往区域图')}`];
}
export const formation = counts=>[...TYPES].reverse().flatMap(type=>Array(counts[type]).fill(type));
export const countsOf = list=>Object.fromEntries(TYPES.map(k=>[k,list.filter(t=>t===k).length]));
function roster(s,id,counts){
  const n=FRONT[id],a=countsOf(available(s).map(u=>u.type)),group=formation(counts),p=power(group),cap=Math.min(n.cap,groupCap(s));
  const rows=TYPES.map(k=>`<div class="item">${icon(k)}<div><b>${UNIT_TYPES[k].name}</b><small>可用 ${a[k]}</small></div><div class="counter"><button data-action="less" data-key="${k}" aria-label="减少${UNIT_TYPES[k].name}" ${counts[k]<1?'disabled':''}>−</button><b>${counts[k]}</b><button data-action="more" data-key="${k}" aria-label="增加${UNIT_TYPES[k].name}" ${counts[k]===a[k]||group.length>=cap?'disabled':''}>＋</button></div></div>`).join('');
  const prediction=`${n.goal} · 建议战力 ${n.threshold}`;
  return [`${n.mission} · ${n.name}`,'出征编队',`<div class="row spread"><span>出战 <strong>${group.length}/${cap}</strong></span><span>战力 <strong>${p}</strong></span><button class="tiny" data-action="recommend">恢复推荐</button></div><div class="list">${rows}</div><div class="notice-text">${prediction}</div>${btn('dispatch',`${icon('speed')}出发 · 手动指挥`,'gold',!group.length,id)}<div class="tiny">小关间沿用编队并恢复永久部队，临时增援仅限本场。</div>${FRONT[id]?btn('chapter','返回关卡','',false,Math.floor((n.no-1)/3)):''}`];
}
function chapter(s,index){
  const [title,rule]=CHAPTERS[index],major=index+3,next=frontNext(s),first=index?chapterStart(major):1;
  const current=Math.min(6,chapterNo(next)-3),count=Math.min(3,next-first);
  const rows=[0,1,2].map(j=>{
    const no=first+j,id=stageId(no),def=FRONT[id],stars=s.frontStars?.[no-4],done=no<next,locked=no>next;
    const sub=locked?'通过 '+FRONT[stageId(no-1)].mission+' 后开放':!index?'已通关 · 重玩':def.goal;
    const right=!index?'✓':locked?icon('lock'):done?'★'.repeat(stars):'出征 ›';
    return `<button class="front-row ${no===next?'current':''}" data-action="${index?'compose':'replay-trial'}" data-key="${index?id:j}" ${locked?'disabled':''}>
      <b>${def?.mission??no}</b><span>${def?.name??INTRO[j].def.name}<small>${sub}</small></span><strong>${right}</strong></button>`;
  }).join('');
  const nav=`<div class="front-nav"><button data-action="chapter" aria-label="上一关" data-key="${index-1}" ${index?'':'disabled'}>‹</button>
    <b>${index?'第 '+major+' 关':'新手引导'}　${count} / 3</b>
    <button data-action="chapter" aria-label="下一关" data-key="${index+1}" ${index>=current?'disabled':''}>›</button></div>`;
  const d=FRONT[stageId(next)];
  const start=index===current&&d?btn('compose','出征 '+d.mission+' · '+d.name,'gold',false,d.id):
    index<current?btn('chapter','第 '+(major+1)+' 关 · '+chapterTitle(major+1),'gold',false,index+1):btn('close','返回区域图','gold');
  return ['战役地图　·　已通过 '+(3+Math.floor((next-4)/3))+' / 9',index?title:'新手三关',nav+'<p>'+rule+'</p><div class="list">'+rows+'</div>'+start];
}
function frontReport(s,r,history){
  const d=FRONT[r.nodeId],major=d.major,end=r.win&&d.no%3===0;
  const title=end?(major===9?'全战役通关':chapterTitle(major)+' · 通关'):r.win?'小关胜利':'任务未完成';
  const stats=metrics([['用时',timer(r.duration)],['击败敌军',r.kills],['永久队生还',r.originalSurvivors+'/'+r.originalCount]]);
  const stages=[0,1,2].map(i=>FRONT[stageId(chapterStart(major)+i)]);
  const rows=end?'<div class="chapter-results">'+stages.map(stage=>{
    const stars=s.frontStars[stage.no-4];
    return '<div><b>'+stage.mission+'</b><span>'+stage.name+'</span><strong>'+'★'.repeat(stars)+'<i>'+'★'.repeat(3-stars)+'</i></strong></div>';
  }).join('')+'</div>':stats;
  const info=!r.win?escape(r.reason)+'。可从本小关重试。':end?
    (major===9?'九关全部完成，可在区域图重玩。':r.firstClear?'已解锁第 '+(major+1)+' 关「'+chapterTitle(major+1)+'」':'已保留各小关最高星级。'):'永久部队已归队。';
  const total=stages.reduce((sum,q)=>({alloy:sum.alloy+q.reward.alloy,energy:sum.energy+q.reward.energy}),{alloy:0,energy:0});
  const reward=r.firstClear?'<div class="reward">'+(end?'三小关首胜合计 ':'小关首胜 ')+cost(end?total:r.reward,'+')+'</div>':'';
  const action=history?btn('close','关闭战报','gold'):r.win?btn('return','返回前哨基地','gold'):
    btn('retry','重试 '+d.mission,'gold')+btn('return','返回前哨基地');
  return ['第 '+major+' 关 · '+(end?'大关结算':d.mission+' '+d.name),title,rows+reward+'<p>'+info+'</p>'+action];
}
function report(s,r,history){
  if(FRONT[r.nodeId])return frontReport(s,r,history);
  const end=history?btn('close','关闭战报','gold'):
    btn('retry','重新出击','gold')+(s.nodes.DEPOT.cleared?btn('return','返回前哨基地'):'');
  if(r.muster){
    const a=r.muster;
    const title=r.win?'一人成军！':r.reason==='玩家主动撤退'?'已撤出战场':'突破失败';
    const army=metrics([['出发人数',1],['峰值兵力',a.peak],['攻墙时兵力',a.siege||'—']]);
    const stats=metrics([['战斗用时',timer(r.duration)],['穿过增援门',a.history.length+'/5'],['存活兵力',a.remaining]]);
    const reward=r.firstClear?`<div class="reward">首胜奖励 ${cost(r.reward,'+')}</div>`:r.win?'<span class="caption">已击破巨墙 · 首胜奖励已领取</span>':'';
    const note=r.win?(s.flags.SNOW_CLEAR?'装甲巨墙已摧毁。':'装甲巨墙已摧毁，下一关前往「02 雪线总攻」。'):escape(r.reason)+'。先穿门扩军，再点击巨墙集中火力。';
    return ['01　一人成军 · 战斗结算',title,army+stats+'<p>'+note+'</p>'+reward+end];
  }
  if(r.factory){
    const a=r.factory;
    const title=r.win?'堡垒攻克':r.reason==='玩家主动撤退'?'已撤出厂区':'进攻受阻';
    const stats=metrics([['工坊产箱',a.boxes],['送达训练中心',a.delivered??'—'],['出兵队数',a.trained]]);
    const troops=metrics([['战斗用时',timer(r.duration)],['击败反扑红军',a.waveKills??'—'],['存活兵力',a.remaining]]);
    const reward=r.firstClear?`<div class="reward">首胜奖励 ${cost(r.reward,'+')}</div>`:r.win?'<span class="caption">已收复厂区 · 首胜奖励已领取</span>':'';
    const advice=a.cards<2&&r.reason!=='玩家主动撤退'?'清完守军，先捡黄圈里的援军卡再推进。':a.wave?'试试先点红方装甲车，击毁后继续攻堡。':'永久军团不受影响。';
    const note=r.firstClear?'前哨基地已解锁！修复工坊和训练中心，完成首次训练后出征第 4 关。':r.win?'战地合金和临时新兵仅限本场使用。':escape(r.reason)+'。'+advice;
    const road=a.cards==null?'':`<span class="caption">援军卡 ${a.cards}/2 · 增援 +${a.cardUnits}　基地车 ${a.shots} 炮 · 溅射 ${a.splashHits} 次</span>`;
    return ['03　指挥车亲征 · 战斗结算',title,road+stats+troops+`<p>${note}</p>`+reward+end];
  }
  if(r.snow){
    const a=r.snow;
    const title=r.win?'全线收复':r.reason==='玩家主动撤退'?'已撤出雪线':'突围受阻';
    const stats=metrics([['战斗用时',timer(r.duration)],['击败红军',r.kills],['存活兵力',a.remaining]]);
    const cards='<div class="snow-summary"><span>'+icon('helmet')+'步兵 <b>+'+a.earned.rifle+'</b></span><span>'+icon('scout')+'坦克 <b>+'+a.earned.scout+'</b></span></div>';
    const trophy=r.firstClear?'<div class="reward">首胜奖励 '+cost(r.reward,'+')+'</div>':r.win?'<span class="caption">已收复雪线 · 首胜奖励已领取</span>':'<p>'+escape(r.reason)+'。让蓝军进入黄圈补兵，集结后点「红色大营」进攻。</p>';
    return ['02　雪线总攻 · 战斗结算',title,'<div class="snow-peak">6 → '+a.peak+'</div><span class="caption">出发人数　→　峰值兵力</span>'+cards+stats+trophy+(r.win&&!s.nodes.DEPOT.cleared?'<p>下一关「03 指挥车亲征」，攻克堡垒后解锁前哨基地。</p>':'')+end];
  }
}

export function panelContent(s,p){
  switch(p.type){
    case 'chapter':return chapter(s,p.index);
    case 'building':return facility(s,p.key);
    case 'army':return army(s,p.key,p.count);
    case 'compose':return roster(s,p.key,p.counts);
    case 'report':case 'history':return report(s,s.lastReport,p.type==='history');
    case 'pause':return ['战术指挥 · 已暂停','战斗暂停',`<p>${FRONT[s.active?.nodeId]?FRONT[s.active.nodeId].goal+'。黄旗驻守 2 秒，40 补给可呼叫两队。':s.active?.nodeId===INTRO[0].def.id?'每组门只选一边，先锋越线时生效。翻倍门复制所有存活兵种。点击装甲巨墙，全军持续集火。':s.active?.nodeId===INTRO[2].def.id?'击破三处路障，解放并建造工坊。攒齐三箱后建训练中心。每运到一箱合金，营门就派出一队新兵。堡垒会分四波反扑，点红车集中火力，击毁后继续攻堡。':s.trial?'每击败 4 名步兵或 2 辆坦克掉一张对应的援军牌。蓝军碰到黄圈自动补兵，点黄圈可派人去捡。点「红色大营」发起总攻。':''}点击红军集火，点击地面行军。拖动后镜头留在原地，点准星恢复跟随。</p>${btn('resume','继续战斗','gold')}${btn('settings','设置与测试记录')}${btn('retreat','撤退','danger')}`];
    case 'retreat':return ['确认撤退','放弃本次战斗？',`<p>不会发放首次通关奖励。临时增援与补给清零，永久部队全部返还。</p>${btn('resume','继续战斗','gold')}${btn('abandon','确认撤退','danger')}`];
    case 'settings':{
      const toggle=(action,label,value)=>`<button class="toggle" data-action="${action}" aria-pressed="${value}"><span>${label}</span><b>${value?'已开启':'已关闭'}</b></button>`;
      return ['像素军团 · 失联群岛','设置',`<div class="list">${toggle('mute','游戏音效',!s.settings.muted)}${toggle('motion','减少动态效果',s.settings.reduced)}${toggle('hints','新手提示',!s.flags.SKIP_HINTS)}<button class="toggle" data-action="quality">画质<b>${qualityName[s.settings.quality]} ›</b></button></div>${s.lastReport?btn('history','查看最近战报'):''}${btn('export','导出本地记录 · JSON')}${btn('reset','重新开始','danger')}`];
    }
    case 'reset':return ['本机存档','确定重新开始？',`<p>将清除当前版本的关卡、基地、军团进度和设置。此操作不能撤销。</p>${btn('cancel-reset','保留进度','gold')}${btn('confirm-reset','清空存档，重新开始','danger')}`];
    case 'corrupt':return ['无法读取本机进度','存档损坏',`<p>原始存档仍保留。下载备份后，可重置此原型，不影响其他游戏。</p>${btn('backup','下载错误备份')}${btn('reset','重新开始','danger')}`];
  }
}
export function renderPanel(s,p){
  const veil=$('dialog-shade'),d=$('dialog');veil.hidden=!p;if(!p){d.replaceChildren();return;}
  const [kicker,title,content]=panelContent(s,p);
  const canClose=['chapter','building','army','node','compose','settings','history'].includes(p.type);
  veil.dataset.layout=['chapter','building','node','army','compose'].includes(p.type)?'sheet':p.type==='report'?'report':'center';
  const body=`${canClose?'<button class="close" data-action="close" aria-label="关闭">×</button>':''}<div class="kicker">${kicker}</div><h1 id="heading">${title}</h1>${content}`;
  if(body===p.rendered&&d.childElementCount)return;
  p.rendered=body;const scroll=d.scrollTop;d.innerHTML=body;paint(d);d.scrollTop=scroll;
}
