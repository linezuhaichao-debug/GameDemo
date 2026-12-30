import {NODES, ORDER, TYPES, UNIT_TYPES, BUILDINGS, power} from './rules.js';
import {available, inventoryCap, groupCap, lockReason} from './campaign.js';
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
  if(s.active)return [s.active.nodeId,`${NODES[s.active.nodeId].name} · 军团出征中`];
  if(!s.nodes.DEPOT.cleared)return ['DEPOT','前往林间物资站'];
  for(const id of ['workshop','training']){
    const b=s.buildings[id];if(!b.level&&!b.endAt)return [id,maxLabel[id]];
  }
  if(!s.buildings.training.level)return ['training','训练中心修复中'];
  if(!s.buildings.workshop.level)return ['workshop','合金工坊修复中'];
  const a=available(s).map(u=>u.type),n=a.length;
  if(!s.nodes.BRIDGE.cleared){
    if(n<8){
      if(s.training)return ['training',`训练中 · 还需 ${sec(s.training.endAt)} 秒`];
      if(power(a)<450||s.wallet.alloy>=15)return ['training',n===6?'训练轻装小队和轻型车':'补充一队，再前往桥镇'];
    }
    return ['BRIDGE','出征 · 环河桥镇'];
  }
  if(!s.nodes.RAILYARD.cleared){
    if(power(a)<450)return ['training','扩充军团，战力达到 450'];
    return ['RAILYARD','派遣军团 · 旧货场'];
  }
  if(s.buildings.hq.level<2){
    if(s.buildings.hq.endAt)return ['hq',`指挥中心升级中 · ${sec(s.buildings.hq.endAt)} 秒`];
    if(s.wallet.alloy<100)return ['workshop','领取合金，准备升级指挥中心'];
    return ['hq','升级指挥中心，开放港湾'];
  }
  if(!s.nodes.PORT.cleared){
    if(n<10&&s.wallet.alloy>=30&&s.wallet.energy>=10)return ['training','扩编至 10 队，备战港湾'];
    return ['PORT','出征 · 港湾指挥站'];
  }
  return ['NORTH','北部边境 · 联盟区域预览'];
}

// All copy, availability and cost previews are derived from live game state.
function facility(s,key){
  const def=BUILDINGS[key],b=s.buildings[key],hq=key==='hq',price=def.cost;
  const copy={hq:'升级后出战上限 8 → 10，库存上限 12 → 16。',workshop:'给失联仓库重新供电。每分钟产出 20 合金，仓库最多存 60。',training:'修复训练场，招募三种永久单位。训练完成后可编入同一支出征军团。'}[key];
  if(b.endAt)return [`${hq?'升级':'修复'}中`,def.name,`<p>${copy}</p>${progress(b.endAt,def.seconds)}${btn('close',`剩余 ${sec(b.endAt)} 秒 · 返回基地`,'gold')}`];
  if(b.level&&key==='workshop')return ['生产设施 · Lv.1',def.name,`<p>每 3 秒生产 1 合金。满仓后暂停生产。</p>${metrics([['仓库存量',`${b.storedAlloy}/60`],['持有合金',s.wallet.alloy]])}<div class="bar"><em style="width:${b.storedAlloy/60*100}%"></em></div>${btn('collect',`领取 ${b.storedAlloy} 合金`,'gold',!b.storedAlloy)}`];
  if(hq&&b.level===2)return ['主基地 · Lv.2',def.name,`${metrics([['可出战',groupCap(s)],['军团容量',inventoryCap(s)]])}<p>指挥权限已提升，港湾航线开放。</p>${btn('region','进入区域图','gold')}`];
  const why=s.active?'出征期间不能施工':!s.nodes.DEPOT.cleared?'先收复林间物资站':hq&&!s.nodes.RAILYARD.cleared?'先派军团收复旧货场':shortage(s,price);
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
function node(s,id){
  const n=NODES[id],owned=s.nodes[id].cleared,lock=lockReason(s,id),auto=id==='RAILYARD';
  if(id==='NORTH')return ['北境航线 · 预览',n.name,`<p>${s.nodes.PORT.cleared?'港湾已经恢复供电，通往北部边境的航线浮出海雾。下一片区域将由联盟共同探索与建设。':'收复港湾指挥站后，开启北部联盟区域预览。'}</p>${metrics([['已收复节点',`${ORDER.filter(k=>s.nodes[k].cleared).length}/5`],['军团战力',power(available(s).map(u=>u.type))]])}${btn('close','返回区域图','gold')}`];
  const label=id==='DEPOT'?(owned?'固定 6 队重玩 · 无首奖':'初始 6 队出战'):owned?'训练重玩 · 无首奖':'选择出战阵容';
  return [`${n.mission} · ${auto?'自动派遣':'手动指挥'} · ${owned?'蓝方领地':'红方控制'}`,n.name,`<p>${n.goal}</p>${metrics([[auto?'胜利门槛':'推荐战力',n.threshold],['出战上限',n.cap],[auto?'往返时长':'建议用时',`${n.suggested} 秒`]])}<div class="reward">${owned?'首奖已领取':'首胜奖励'} ${cost(n.reward,'+')}</div>${notice(lock)}${btn('compose',label,'gold',!!lock,id)}${owned?`<span class="caption">最佳成绩 ${s.nodes[id].bestStars} 星 · 重玩不消耗永久部队</span>`:''}`];
}
export const formation = counts=>[...TYPES].reverse().flatMap(type=>Array(counts[type]).fill(type));
export const countsOf = list=>Object.fromEntries(TYPES.map(k=>[k,list.filter(t=>t===k).length]));
function roster(s,id,counts){
  const n=NODES[id],a=countsOf(available(s).map(u=>u.type)),group=formation(counts),p=power(group),cap=Math.min(n.cap,groupCap(s)),auto=id==='RAILYARD';
  const rows=TYPES.map(k=>`<div class="item">${icon(k)}<div><b>${UNIT_TYPES[k].name}</b><small>可用 ${a[k]}</small></div><div class="counter"><button data-action="less" data-key="${k}" aria-label="减少${UNIT_TYPES[k].name}" ${counts[k]<1?'disabled':''}>−</button><b>${counts[k]}</b><button data-action="more" data-key="${k}" aria-label="增加${UNIT_TYPES[k].name}" ${counts[k]===a[k]||group.length>=cap?'disabled':''}>＋</button></div></div>`).join('');
  const prediction=auto?(p>=n.threshold?'推荐 · 战力达标，返程后结算':'挑战不足 · 此阵容会失败，失败不扣资源'):`推荐战力 ${n.threshold}，手操结果取决于实际目标。`;
  return [`${n.mission} · ${n.name}`,'出征编队',`<div class="row spread"><span>出战 <strong>${group.length}/${cap}</strong></span><span>战力 <strong>${p}</strong></span><button class="tiny" data-action="recommend">恢复推荐</button></div><div class="list">${rows}</div><div class="notice-text">${prediction}</div>${btn('dispatch',`${icon('speed')}${auto?'自动出征 · 10 秒':'出发 · 手动指挥'}`,'gold',!group.length,id)}<div class="tiny">出征不消耗资源，战后免费恢复全部永久单位。</div>`];
}
function report(s,r,history){
  const node=NODES[r.nodeId],auto=r.mode==='auto';
  const title=r.win?(r.firstClear?'领地收复':'训练胜利'):'任务未完成';
  const text=r.win?r.firstClear?`${node.name}已归入蓝方领地。${node.id==='DEPOT'?'仓库恢复供电，工坊和训练中心可修复。':node.id==='PORT'?'北部边境预览已开启。':''}`:'领地归属不变，首胜奖励已领取。':`${escape(r.reason)}。部队已免费恢复，无首胜奖励。`;
  const stars=`<div class="stars">${[1,2,3].map(n=>`<i class="${n>r.stars?'off':''}" data-icon="star"></i>`).join('')}</div>`;
  const status=auto?[['出征战力',r.power],['胜利门槛',node.threshold],['往返',timer(r.duration)]]:[['用时',timer(r.duration)],['击败',r.kills],['伤员',r.originalCount-r.originalSurvivors],['临时增援',r.temporaryUnitCount]];
  const show=history?btn('close','关闭战报','gold'):r.win&&r.firstClear?btn('return','返回领地','gold'):btn('retry',r.win?'重玩':'重新出击','gold')+btn('return','返回领地');
  return [`${node.mission} · ${node.name} · ${auto?'自动战报':'战斗结算'}`,title,`${!auto&&r.win?stars:''}<p>${text}</p>${metrics(status)}<div class="reward">${r.firstClear?'首次奖励':'本次奖励'} ${cost(r.reward,'+')}</div><div class="caption">永久出战 ${r.originalCount} → 归队 ${r.originalCount} · 临时单位不保留</div>${show}`];
}

export function panelContent(s,p){
  switch(p.type){
    case 'building':return facility(s,p.key);
    case 'army':return army(s,p.key,p.count);
    case 'node':return node(s,p.key);
    case 'compose':return roster(s,p.key,p.counts);
    case 'report':case 'history':return report(s,s.lastReport,p.type==='history');
    case 'pause':return ['战术指挥 · 已暂停','战斗暂停',`<p>点击红军集火，点击地面行军。拖动后镜头留在原地，点准星恢复跟随。</p>${btn('resume','继续战斗','gold')}${btn('settings','设置与测试记录')}${btn('retreat','撤退','danger')}`];
    case 'retreat':return ['确认撤退','放弃本次战斗？',`<p>不会发放首次通关奖励。临时增援与补给清零，永久部队全部返还。</p>${btn('resume','继续战斗','gold')}${btn('abandon','确认撤退','danger')}`];
    case 'settings':{
      const toggle=(action,label,value)=>`<button class="toggle" data-action="${action}" aria-pressed="${value}"><span>${label}</span><b>${value?'已开启':'已关闭'}</b></button>`;
      return ['像素军团 · 失联群岛','设置',`<div class="list">${toggle('mute','游戏音效',!s.settings.muted)}${toggle('motion','减少动态效果',s.settings.reduced)}${toggle('hints','新手提示',!s.flags.SKIP_HINTS)}<button class="toggle" data-action="quality">画质<b>${qualityName[s.settings.quality]} ›</b></button></div>${s.lastReport?btn('history','查看最近战报'):''}${btn('export','导出本地记录 · JSON')}${btn('reset','重新开始 Demo','danger')}`];
    }
    case 'continue':return ['本机存档 · 失联群岛','继续指挥',`<i data-icon="logo"></i><p>${p.aborted?'上次出征未结算，已安全收回部队，未发奖励。':'已保留上次的领地、军团和建设进度。'}</p>${metrics([['合金',s.wallet.alloy],['能源',s.wallet.energy],['军团',available(s).length]])}${btn('continue','继续游戏','gold')}${btn('reset','从头开始','ghost')}`];
    case 'reset':return ['本机存档','确定重新开始？',`<p>只清除《像素军团》的领地、建筑、军团、设置和测试记录。此操作不能撤销。</p>${btn('cancel-reset','保留进度','gold')}${btn('confirm-reset','清空存档，重新开始','danger')}`];
    case 'corrupt':return ['无法读取本机进度','存档损坏',`<p>原始存档仍保留。下载备份后，可重置此原型，不影响其他游戏。</p>${btn('backup','下载错误备份')}${btn('reset','重新开始 Demo','danger')}`];
  }
}
export function renderPanel(s,p){
  const veil=$('dialog-shade'),d=$('dialog');veil.hidden=!p;if(!p){d.replaceChildren();return;}
  const [kicker,title,content]=panelContent(s,p);
  const canClose=['building','army','node','compose','settings','history'].includes(p.type);
  veil.dataset.layout=['building','node','army','compose'].includes(p.type)?'sheet':p.type==='report'?'report':'center';
  const body=`${canClose?'<button class="close" data-action="close" aria-label="关闭">×</button>':''}<div class="kicker">${kicker}</div><h1 id="heading">${title}</h1>${content}`;
  if(body===p.rendered&&d.childElementCount)return;
  p.rendered=body;const scroll=d.scrollTop;d.innerHTML=body;paint(d);d.scrollTop=scroll;
}
