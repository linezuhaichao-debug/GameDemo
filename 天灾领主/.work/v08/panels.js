import {gear,grades,preview,unlocked,usableBy,cores,roster,slots,available,stats,pool,drawCost,effects,xpCost,aggro} from './armory.js'

// Square cells in the workshop atlas. The first row is the four monster cores.
export const relic=(n,cls='')=>`<i aria-hidden="true" class="relic ${cls}" style="--rx:${n%4*100/3}%;--ry:${Math.floor(n/4)*100/3}%"></i>`
const statLine=a=>`<div class="numbers">${[['生命',a.hp],['攻击',a.atk],['射程',Number(a.range.toFixed(2))],['攻速',(1/a.interval).toFixed(2)]].map(([label,n])=>`<div><strong>${n}</strong>${label}</div>`).join('')}</div>`
const rank=n=>`<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5-n)}</i></span>`
const grade=g=>`<span style="color:${grades[g.tier-1].tint}">${g.owner>=0?roster[g.owner].name+'专属':grades[g.tier-1].name}</span>`
const effectLine=g=>g.effect?`<div class="enchant"><b>✦ ${g.effect.name}</b>　${g.effect.desc}</div>`:''
const meter=(v,max)=>`<div class="track"><i style="width:${Math.min(100,100*v/max)}%"></i></div>`
export function createPanels({s,btn,secondary,portrait,icon,scrollIcon,workshop,price,enough,repairCost}){
 const has=(k,i)=>usableBy(gear[k],i)&&available(s,k)>0
 const inSlot=(j,i)=>gear.map((g,k)=>g.slot===j&&has(k,i)?k:-1).filter(k=>k>=0).reverse()
 const gearRow=(i,j,k,equipped)=>{
  const g=gear[k],extra=available(s,k)
  return `<div class="itemRow" style="--quality:${grades[g.tier-1].tint}">
   <div class="itemIcon">${relic(g.base+4)}</div>
   <div><b>${g.name} ${!equipped&&extra>1?'×'+extra:''}</b> <small>${grade(g)}</small>
   <div class="affix">${g.desc}</div></div>
   ${equipped?secondary('strip:'+j,'卸下'):btn('wear:'+k,s.equipment[i][j]<0?'穿戴':'替换')}
   ${effectLine(g)}</div>`
 }
 function heroPanel(id,panel,i,j){
  const on=s.team.includes(i),own=s.heroes.includes(i),level=s.levels[i],star=s.stars[i]
  const a=stats(i,s.equipment[i],star,level)
  if(id==='wardrobe'){
   const worn=s.equipment[i][j],items=inSlot(j,i)
   const locked=gear.filter((g,k)=>g.slot===j&&available(s,k)>0&&!usableBy(g,i)).length
   panel(a.name+' · '+slots[j],`<div class="row"><button class="backHero" data-act="detail:${i}">‹　返回英雄</button><small>换下的装备自动放回背包</small></div>
    <div class="sectionLabel">当前装备</div>${worn>=0?gearRow(i,j,worn,true):'<div class="vacant">尚未装备'+slots[j]+'</div>'}
    <div class="sectionLabel">可用${slots[j]}　${items.length}</div>
    ${items.map(k=>gearRow(i,j,k,false)).join('')||'<div class="vacant">背包里没有可用的'+slots[j]+'。<br>工坊锻造的成品会存放在这里。</div>'}
    ${locked?'<p>另有 '+locked+' 件其他英雄的专属装备。</p>':''}`)
   return
  }
  const selector=roster.map((h,k)=>{
   const owns=s.heroes.includes(k)
   return btn('detail:'+k,portrait(k)+`<span>${owns?s.team.includes(k)?'出战':'后备':'未招募'}</span>`,false,'facePick '+(k===i?'chosen ':'')+(owns?'':'unknown'))
  }).join('')
  const banner=`<div class="faceList">${selector}</div>
   <div class="heroStory">${portrait(i,'splashArt')}<div class="heroText"><span>${a.role}　·　Lv.${level}</span><h3>${a.name}</h3>
   ${own?rank(star):'<small>尚未招募</small>'}
   <div>${own?secondary('deploy:'+i,on?'撤下':s.team.length===3?'阵容已满':'上阵',!on&&s.team.length===3):''}<small>出战 ${s.team.length} / 3</small></div></div></div>`
  const cost=xpCost(level),max=!isFinite(cost),cap=star>=5
  const next=stats(i,s.equipment[i],star,level+1)
  const actions=`<div class="growth">
   <div><div><div class="row"><b>英雄经验 · 共享</b><span>${max?'等级已满':s.xp+' / '+cost}</span></div>${meter(max?1:s.xp,max?1:cost)}
    <small>${max?'已达最高等级':s.xp<cost?'击败怪物，靠近拾取经验':'升级后生命 +'+(next.hp-a.hp)+'，攻击 +'+(next.atk-a.atk)}</small></div>${btn('level:'+i,max?'满级':'升级',s.xp<cost)}</div>
   <div><div><div class="row"><b>重复英雄</b><span>${cap?'星级已满':s.copies[i]+' / 1'}</span></div>${meter(cap?1:s.copies[i],1)}
   <small>${cap?'已达最高星级':s.copies[i]?'每星基础攻击、生命 +12%':'抽到同名英雄后可升星'}</small></div>${btn('promote:'+i,cap?'满星':'升星',cap||!s.copies[i])}</div></div>`
  const equipment=s.equipment[i].map((k,slot)=>{
   const g=gear[k],count=inSlot(slot,i).length
   return btn('slot:'+slot,`<div class="itemIcon" style="--quality:${g?grades[g.tier-1].tint:'#957b50'}">${g?relic(g.base+4):icon('plus')}${count?'<i class="ready"></i>':''}</div><span>${slots[slot]}<b>${g?g.name:count?'可穿戴':'空位'}</b></span>`,false,'equipSlot')
  }).join('')
  panel('英雄',banner+statLine(a)+(own?actions+`<div class="sectionLabel"><b>随身装备</b><small>点选部位穿戴或卸下</small></div>
   <div class="outfit">${equipment}</div>`:`<p>${a.gift}。抽取该英雄后可上阵、培养和穿戴装备。</p>`)+
   `<div class="skillLine"><b>${a.skill}</b>　${a.desc}。<br><small>技能冷却 ${Number(a.cool.toFixed(1))} 秒　·　自动迎敌 ${aggro(a).toFixed(1)} 米</small></div>`)
 }
 function forgePanel(id,panel,r,last){
  const shop=workshop(),limit=unlocked(shop)
  if(id==='forged'){
   const g=gear[last]
   panel('锻造成功',`<div class="treasure" style="--quality:${grades[g.tier-1].tint}"><div class="rewardGlow">${relic(g.base+4)}</div>
   <div>${grade(g)} · ${slots[g.slot]}</div><h3>${g.name}</h3><div>${g.desc}</div>${effectLine(g)}
   <small>已收入背包</small></div><div class="buttons">${btn('again','继续锻造')}</div>`)
   return
  }
  if(!limit){
   panel('装备工坊',`<div class="anvil cold"></div>${!shop?'<p>请先在城镇建造工坊。</p>':shop.hp?'<p>工坊正在施工，完工后即可锻造。</p>':`<p>工坊已停工。维修后保留 Lv.${shop.lv}。</p><div class="row">${price(repairCost(shop))}${btn('repair:'+shop.id,'维修工坊',!enough(repairCost(shop)))}</div>`}`)
   return
  }
  const {slot,tier,owner,materials}=r,g=preview(r),exclusive=tier===5
  const qty=k=>s.cores[k]-materials.filter(n=>n===k).length
  const picker=slots.map((label,k)=>btn('kind:'+k,label,false,slot===k?'active':'')).join('')
  const quality=grades.map((v,k)=>`<button data-act="tier:${k+1}" aria-pressed="${tier===k+1}" style="--grade:${v.tint}" ${k>=limit?'disabled':''}>${v.name}<small>${k>=limit?'Lv.'+(k+1):'◆'}</small></button>`).join('')
  const sockets=[0,1,2].map(j=>{
   const k=materials[j]
   return `<button class="socket" aria-label="${k===undefined?'材料槽 '+(j+1):'取下'+cores[k].name}" data-act="omit:${j}" ${k===undefined?'disabled':''}>${k===undefined?icon('plus'):relic(k)+'<b>−</b>'}</button>`
  }).join('')
  const stock=cores.map((v,k)=>btn('core:'+k,`<span>${relic(k)}<b>×${qty(k)}</b></span><strong>${v.name}</strong><small>${v.desc}</small>`,!qty(k)||materials.length>=3,'ingredient'+(!qty(k)?' spent':''))).join('')
  const who=exclusive?`<div class="ownerList">专属英雄 ${s.heroes.map(k=>btn('owner:'+k,roster[k].name,false,k===owner?'active':'')).join('')||'尚未招募'}</div>`:''
  const label=!materials.length?'请放入材料':!g?'缺少专属英雄':!enough(g.cost)?'资源不足':'锻造'
  panel('装备工坊',`<div class="anvil"><div class="row"><b>Lv.${limit}</b><span>${materials.length} / 3</span></div><div class="sockets">${sockets}</div></div>
   <div class="craftTabs">${picker}</div><div class="qualities">${quality}</div>${who}
   <div class="sectionLabel"><b>怪物材料</b><small>可重复添加，点炉台上的材料取下</small></div>
   <div class="ingredients">${stock}</div>
   <div class="recipe"><div class="itemIcon" style="--quality:${grades[tier-1].tint}">${g?relic(g.base+4):'?'}</div>
    <div><b>${g?grade(g)+' · '+g.name:'自由配方'}</b><div class="affix">${g?g.desc:'任选 1 至 3 枚，首枚决定外观，属性全部叠加。'}</div></div></div>
   <details class="rollInfo"><summary>✦　随机附加 1 条特效 <span>查看效果</span></summary>${effects.map(e=>`<div><b>${e.name}</b>　${e.desc}</div>`).join('')}</details>
   <div class="row craftCost">${g?`<span class="price">${g.cost.map((v,k)=>v?price(g.cost.map((n,j)=>j===k?n:0))+`<small>/${s.res[k]}</small>`:'').join('')}</span>`:'<small>击败怪物，靠近拾取材料</small>'}${btn('make',label,!g||!enough(g.cost))}</div>`)
 }

 function drawPanel(id,panel,i,duplicate){
  const ids=pool(s),chance=ids.length?Number((100/ids.length).toFixed(2)):0
  const coins=`<span class="wallet voucher">${scrollIcon} 招募卷 × ${s.tickets}</span>`
  const rule=!ids.length?'已集齐所有英雄所需的升星材料。':s.heroes.length<roster.length?'本轮只会抽到未拥有的英雄。':'每个重复英雄可在英雄页升一星。集齐五星后退出抽取。'
  const pullButton=btn('draw',ids.length?`${id==='reveal'?'再抽一次':'抽取一次'}　${scrollIcon} ${drawCost}`:'已全部集齐',s.tickets<drawCost||!ids.length,'primary pull')
  const help=ids.length?`<p class="poolHint">${s.tickets?'':'招募卷不足。'}每场首杀和首领各掉 1 张招募卷，靠近拾取。</p>`:''
  if(id==='tavern'){
   panel('招募英雄',`<div class="row poolTitle"><span>已拥有 <strong>${s.heroes.length} / 4</strong></span>${coins}</div>
   <div class="deck">${roster.map((h,j)=>`<div class="ticket ${ids.includes(j)?'':'rest'}" style="--tint:${h.tint}">${portrait(j)}<b>${h.name}</b><small>${h.role}</small><em>${ids.includes(j)?chance+'%':s.stars[j]===5?'已满星':s.copies[j]+s.stars[j]>=5?'已集齐':'已拥有'}</em></div>`).join('')}</div>
   <p>${rule}</p>${help}<div class="buttons">${pullButton}</div>`)
  }else{
   const a=stats(i,s.equipment[i],s.stars[i],s.levels[i])
   panel(duplicate?'获得重复英雄':'新英雄加入',`<div class="row poolTitle"><span>${s.team.includes(i)?'已上阵':'后备英雄'}　·　出战 ${s.team.length} / 3</span>${coins}</div>
    <div class="reveal" style="--tint:${a.tint}">${portrait(i)}<b>${'★'.repeat(s.stars[i])}</b><h3>${a.name} · ${a.role}</h3><p>${duplicate?'重复英雄 +1　·　已有 '+s.copies[i]+' 个，可用于升星':a.gift}</p></div>${statLine(a)}
    <p class="poolHint">${ids.length?'下次可抽取 '+ids.map(j=>roster[j].name).join('、')+'，各 '+chance+'%。':rule}</p>${help}
    <div class="buttons">${pullButton}</div>`)
  }
 }
 return {heroPanel,forgePanel,drawPanel}
}
