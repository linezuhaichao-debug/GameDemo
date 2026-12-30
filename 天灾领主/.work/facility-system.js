
const relicNames=['寒霜晶','陨火岩','潮汐珠','雷鸣石'];
const landmarkNames=['地热温室','霜冻壕沟','陨铁窑','赤焰箭塔','水运商港','环城水道','雷晶锯场','驭雷高塔'];
const siteTable=[
 [4,1,'每周迁入 # 人，受住房上限约束'],
 [20,5,'第一波额外抵挡 # 点'],
 [20,5,'每项城建和每期船坞省 # 金'],
 [20,5,'第二波额外抵挡 # 点'],
 [15,3,'每轮征税额外收入 # 金'],
 [35,5,'城墙耐久上限增加 # 点'],
 [6,1,'每轮征税额外产出 # 份木石'],
 [25,5,'第三波额外抵挡 # 点']
];
const maxRank=5;
const kind=i=>Math.floor(i/2);
const sitePower=(i,l)=>l?siteTable[i][0]+(l-1)*siteTable[i][1]:0;
const siteText=(i,l)=>siteTable[i][2].replace('#',sitePower(i,l));
const power=(s,i)=>sitePower(i,s.ranks[i]);
const relicDrop=s=>s.tools.reduce((count,made,k)=>count+Number(made&&s.sites.includes(s.id*2+k)),0);
const relicLabel=(id,n)=>relicNames[id]+' × '+n;
const canImprove=(s,i)=>s.ranks[i]>0&&s.ranks[i]<maxRank&&s.stock[kind(i)]>=s.ranks[i];
const available=s=>s.sites.filter(i=>canImprove(s,i));
function loadCity(data){
 const s={dock:0,...data};
 s.stock=relicNames.map((_,i)=>s.stock?.[i]??0);
 s.ranks=landmarkNames.map((_,i)=>s.sites.includes(i)?s.ranks?.[i]||1:0);
 // An old report can be open when the HTML is updated. Grant its reward only at rollover.
 if(s.report){delete s.report.scrap;s.report.drop=relicDrop(s)}
 return s;
}
function upgradeSite(s,i){
 if(s.report||!canImprove(s,i))return '';
 const id=kind(i),spent=s.ranks[i];
 s.stock[id]-=spent;
 s.ranks[i]++;
 const change=landmarkNames[i]+'升至 '+s.ranks[i]+' 级';
 s.work.push(change+'（消耗'+relicLabel(id,spent)+'）');
 return change+'，'+siteText(i,s.ranks[i])+'。';
}
function siteLab(s){
 const id=labKind,d=calamities[id];
 const tabs=calamities.map((c,j)=>`<button class="ore-tab" style="--tone:${c.tint}" data-ore="${j}" aria-pressed="${j===id}">${icon(c.icon)}<span>${relicNames[j]}</span><strong>${s.stock[j]}</strong></button>`).join('');
 const cards=[id*2,id*2+1].map(i=>{
  const level=s.ranks[i],full=level>=maxRank,cost=level,need=cost-s.stock[id],tool=i%2?d.war:d.civil;
  const action=full?'已满级':s.report?'结算后可升级':need>0?'还差 '+need+' 枚':'升至 '+(level+1)+' 级';
  return `<div class="site-item">
  <div class="between"><h4>${landmarkNames[i]}</h4><em>${level?level+' 级':'未建造'}</em></div>
  <div class="pips" aria-hidden="true">${Array.from({length:maxRank},(_,j)=>`<i class="${j<level?'lit':''}"></i>`).join('')}</div>
  ${level?`<p>当前　${siteText(i,level)}</p><p class="next-stat">${full?'已达到最高等级。':'下级　'+siteText(i,level+1)}</p>
  <div class="between"><span>${full?'永久生效':relicLabel(id,cost)}</span><button class="pay" data-action="improve" data-n="${i}" aria-label="${landmarkNames[i]}，${action}" ${s.report||!canImprove(s,i)?'disabled':''}>${action}</button></div>`:
  `<p>一级　${siteText(i,1)}</p><p class="next-stat">在${d.name}中制造${tool}，战后选择改建。</p><div class="between"><span>首次改建免费</span></div>`}</div>`;
 }).join('');
 return `<section class="lab" style="--tone:${d.tint};--x:${id*100/3}%">
 <div class="between"><h3>灾后设施</h3><p>已建成 ${s.sites.length} / 8</p></div>
 <div class="ore-tabs" role="group" aria-label="切换专属材料">${tabs}</div>
 <div class="ore-info"><div><strong>${d.name} · ${relicNames[id]}</strong>
 <p>${d.civil}对应${landmarkNames[id*2]}，${d.war}对应${landmarkNames[id*2+1]}。设施建成后，每重造一件对应道具，战后可得 1 枚${relicNames[id]}。</p></div></div>
 <div class="site-pair">${cards}</div>
 <p class="lab-foot">两座设施共用${relicNames[id]}。四次升级依次消耗 1、2、3、4 枚。升级立即生效，不占施工队。未用材料可跨周保存。</p></section>`;
}

