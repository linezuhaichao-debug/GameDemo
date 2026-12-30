

const dockNames=['悬空基座','铸铁龙骨','风帆气囊','领主旗舰'];
const dockBill=s=>[500+s.dock*250-power(s,2),50+s.dock*15];
function dockUI(s){
 if(s.lv[0]!==4)return '';
 if(s.dock===4)return '<p class="dock">浮空船坞已竣工 · 旗舰可前往云上海域。</p>';
 const [cash,mat]=dockBill(s),pending=s.task===4;
 const note=pending?'施工中':s.task!==null?'施工队忙碌':s.gold<cash?'还差 '+(cash-s.gold)+' 金':s.mat<mat?'还差 '+(mat-s.mat)+' 木石':'开工';
 return '<div class="build dock"><h3>浮空船坞 · '+(s.dock+1)+'/4　'+dockNames[s.dock]+'</h3><div class="place-order"><span>'+cash+' 金 · '+mat+' 木石</span><button class="pay" data-action="dock" '+(note==='开工'?'':'disabled')+'>'+note+'</button></div></div>';
}
function allowPush(s){return s.land<5||s.land===5&&s.dock===4}


const tiers=['木寨','石堡','城邦','王都'],buildNames=['领主堡','民居','工坊','城墙'];
const costs=[[90,230,460],[60,150,310],[70,160,320],[80,190,380]],materials=[12,28,52];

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


const lands=[['风车谷',10,'每周迁入 2 人'],['黑松林',20,'每周获得 12 份木石'],['河畔矿镇',35,'每周获得 45 金'],['白岩哨塔',55,'每波多抵挡 10 点'],['龙脊王关',75,'获得王旗，每周收入 80 金'],['云上海域',100,'永久解锁天穹领主称号与远航旗']];
const textAt=(i,l)=>[
 l===1?'解锁基础税令与城建':`每次征税额外获得 ${(l-1)*10} 金`,
 `容纳 ${16+(l-1)*8} 名农民`,
 l===1?'可制造民用与军用道具':`两种道具每件节省 ${(l-1)*10} 金`,
 `基础耐久 ${100+50*(l-1)} 点`][i];
const increments=['每次征税多收 10 金，改变城貌','增加 8 个住房，迁入 4 人','每件抗灾道具省 10 金','城墙耐久上限增加 50 点'];
const portrait=i=>`style="--x:${i%2?100:0}%;--y:${i>1?100:0}%;--tint:${heroes[i].color}"`;
const pins=(levels,selected,attr)=>buildNames.map((name,i)=>`<button class="pin" ${attr}="${i}" aria-pressed="${selected===i}" style="--x:${[51,19,81,50][i]}%;--y:${[21,49,50,80][i]}%">${name} · ${levels[i]}级</button>`).join('');
let bookTier=1,bookPlace=0;
function preview(){
 const i=bookPlace,l=bookTier;
 $('.stages').innerHTML=tiers.map((t,x)=>`<button data-tier-choice="${x+1}" aria-pressed="${x+1===l}">${['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][x]} · ${t}</button>`).join('');
 $('#atlas').dataset.tier=l;
 $('#atlas').innerHTML=pins([l,l,l,l],i,'data-place');
 $('#place').innerHTML=`<span class="kicker">${icon('crest')} 同级示例 · ${tiers[l-1]}</span><h3>${buildNames[i]} ${l} 级</h3><p>${textAt(i,l)}。${[
 '领主堡决定城貌。升级前，至少两座配套建筑要达到领主堡当前等级。',
 '每升一级能多住 8 人，并立即迁入 4 人。还可以花 30 金主动招募 4 人。',
 '每级都降低两种图纸的制造费用。四级工坊造齐一套，每周比一级省 60 金。',
 '城防上限随等级永久提高。兽潮只消耗当周耐久，周一免费恢复。'
 ][i]}${i?'配套建筑最多高出领主堡一级。':''}</p><div class="facts">${l<4?'下一级需要 '+costs[i][l-1]+' 金和 '+materials[l-1]+' 份木石':'已达最高等级'}</div>`;
}
$('.stages').onclick=e=>{if(e.target.dataset.tierChoice){bookTier=+e.target.dataset.tierChoice;preview();$('[data-tier-choice="'+bookTier+'"]').focus({preventScroll:true})}};
$('#atlas').onclick=e=>{if(e.target.dataset.place!=null){bookPlace=+e.target.dataset.place;preview();$('[data-place="'+bookPlace+'"]').focus({preventScroll:true})}};
preview();
$('#frontier').innerHTML=lands.slice(0,5).map(([title,extra,benefit],i)=>`<li><h3>${title}</h3><p><em>每波冲击 +${extra}</em>${benefit}</p></li>`).join('');
$('#roster').innerHTML=heroes.map((h,i)=>`<figure class="person" ${portrait(i)}><div class="portrait"><h3>${h.name}</h3></div><figcaption><span class="kicker">${h.role} · 克制${h.type}</span><p><em>${h.skill}</em>　${h.desc}</p></figcaption></figure>`).join('');
$('#cal-list').innerHTML=calamities.map((d,i)=>`<button class="weather" style="--tint:${d.tint};--x:${i*100/3}%" aria-controls="forecast" data-weather="${i}"><span class="seal">${icon(d.icon)}</span><b>${d.name}</b><small>${d.hint}</small></button>`).join('');
function showWeather(i){
 $('#try-upgrade').dataset.sample=i;
 const d=calamities[i];
 all('.weather').forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
 $('#forecast').innerHTML=[0,1].map(k=>{
  const n=landmarkNames[i*2+k],b=siteText(i*2+k,1);
  return `<div><span class="kicker">${k?'军用 · 基价 80 金':'民用 · 基价 50 金'}</span><h3>${k?d.war:d.civil}</h3><p>${k?d.penalty:d.harm}${k?'开战':'周一征税'}前造好可免除。</p><h4>战后可改建为${n}</h4><p>一级 · ${b}。<br>五级 · ${siteText(i*2+k,5)}。</p></div>`;
 }).join('')+`<div><span class="kicker">周日兽潮 · ${d.name}</span><h3>${d.waves[2]}</h3><p>依次迎战${d.waves.join('、')}。</p><h4>专属材料 · ${relicNames[i]}</h4><p>${landmarkNames[i*2]}与${landmarkNames[i*2+1]}共用，可自由分配。</p><button class="inline" data-trial="${i}">独立试演 · 不影响存档 ${icon('next')}</button></div>`;
}
showWeather(0);all('.weather').forEach(el=>el.onclick=()=>showWeather(+el.dataset.weather));$('#frost').onclick=()=>showWeather(0);
const dlg=$('#sim'),days=['周一','周三','周五','周日'],policies=['轻税','常税','重税','徭役'],saveKey='lord.city.v2';
const clone=obj=>JSON.parse(JSON.stringify(obj));
const fresh=id=>({week:1,id,dock:0,turn:0,gold:240,mat:24,pop:12,lv:[1,1,1,1],used:[id],rate:1,task:null,damage:0,tools:[false,false],owned:[],party:[],sites:[],stock:[0,0,0,0],ranks:Array(8).fill(0),land:0,forward:false,record:[],work:[],report:null});
const cap=s=>16+(s.lv[1]-1)*8;
const has=(s,i)=>s.sites.includes(i);
const maxHP=s=>100+(s.lv[3]-1)*50+power(s,5);
const kitPrice=(s,i)=>[50,80][i]-(s.lv[2]-1)*10;
const planPrice=(s,i)=>costs[i][s.lv[i]-1]-power(s,2);
const affordable=(s,i)=>{
 const l=s.lv[i];
 if(l>=4)return '已满级';
 if(i>0&&l>s.lv[0])return '先升领主堡';
 if(i===0&&s.lv.slice(1).filter(n=>n>=l).length<2)return '需两座 '+l+' 级配套';
 let short=[];
 if(s.gold<planPrice(s,i))short.push((planPrice(s,i)-s.gold)+' 金');
 if(s.mat<materials[l-1])short.push((materials[l-1]-s.mat)+' 木石');
 return short.length?'缺 '+short.join('、'):'';
};
function levy(s,k=s.rate){
 const exposed=s.turn>0&&!s.tools[0];
 const labor=s.pop-(exposed&&s.id===2?3:0);
 const unit=[3,5,7,3][k]-(exposed&&s.id===0?2:0);
 const cash=Math.max(0,labor*unit+10*(s.lv[0]-1)+power(s,4)-(exposed&&s.id===3?35:0));
 const mat=(k===3?labor:0)+power(s,6);
 const pop=Math.min(cap(s),Math.max(4,s.pop+[2,0,-2,0][k]));
 return {cash,mat,pop};
}
function collect(s){
 const receipt=levy(s);s.gold+=receipt.cash;s.mat+=receipt.mat;s.pop=receipt.pop;
 let msg=`${days[s.turn]}收入 ${receipt.cash} 金、${receipt.mat} 木石。`;
 if(s.task===4){const piece=dockNames[s.dock];s.dock++;s.task=null;s.work.push(piece);msg+=piece+'建成！浮空船坞 '+s.dock+'/4。';}else if(s.task!==null){
  const i=s.task;s.task=null;s.lv[i]++;
  if(i===1)s.pop+=4;
  const name=buildNames[i]+s.lv[i]+'级';
  s.work.push(name);msg+=`${name}竣工，${textAt(i,s.lv[i])}。`;
 }
 s.turn++;s.rate=1;
 if(s.turn<3&&s.id===1&&!s.tools[0]){s.damage+=25;msg+='火雨灼墙，耐久 −25。'}
 return msg;
}
function resolveFight(s){
 const d=calamities[s.id];let hp=maxHP(s)-s.damage;
 const rows=[56,70,90].map((base,i)=>{
  const extra=(s.tools[1]?0:d.extra[i])+(s.forward?lands[s.land][1]:0);
  const block=s.party.length*15+(s.party.includes(d.types[i])?26:0)+(s.land>=4?10:0)+power(s,[1,3,7][i]);
  if(hp<=0)return null;
  const loss=Math.max(0,base+extra-block);hp=Math.max(0,hp-loss);
  return {hit:base+extra,block,loss,hp};
 });
 const choices=[s.id*2,s.id*2+1].filter((n,i)=>s.tools[i]&&!has(s,n));
 return {rows,hp,win:hp>0,choices,choice:choices.length===1?choices[0]:null,drop:relicDrop(s)};
}
function rollover(s){
 const r=s.report,d=calamities[s.id];
 if(r.choices.length&&r.choice===null)return false;
 const gained=r.win&&s.forward?lands[s.land][0]:'';
 if(r.win)s.gold+=40;
 if(gained)s.land++;
 if(r.choice!==null){s.sites.push(r.choice);s.ranks[r.choice]=1}
 s.stock[s.id]+=r.drop;
 const payout=r.drop?relicLabel(s.id,r.drop):"";
 const rewards=[...s.work,gained,r.choice!==null?landmarkNames[r.choice]+' 1 级':'',payout].filter(Boolean);
 s.record.push({week:s.week,weather:d.name,win:r.win,gains:rewards.join('、')||'城池与库存保留',hp:r.hp});
 const cash=(s.land>=3?45:0)+(s.land>=5?80:0),wood=s.land>=2?12:0;
 const settlers=Math.min(cap(s)-s.pop,power(s,0)+(s.land>=1?2:0));
 s.pop+=settlers;s.gold+=cash;s.mat+=wood;
 if(s.used.length===4)s.used=[];
 const pool=[0,1,2,3].filter(i=>i!==s.id&&!s.used.includes(i));s.id=pool[Math.floor(Math.random()*pool.length)];s.used.push(s.id);
 Object.assign(s,{turn:0,week:s.week+1,rate:1,report:null,work:[],tools:[false,false],forward:false,damage:0});
 return `第 ${s.week} 周，城墙已修满。${payout?"已入库 "+payout+"，点「设施」升级。":""}${cash||wood||settlers?'本周领地与工程带来 '+cash+' 金、'+wood+' 木石、'+settlers+' 人。':'建筑、库存和已召唤英雄全部继承。'}`;
}
let campaign=fresh(0),permanentUndo=[],state,undoList,trial=false,chron=false,lab=false,labKind=0,focusIndex=0,saveOK=true;
try{
 const raw=localStorage.getItem(saveKey);
 if(raw){const o=JSON.parse(raw);if(o.data&&o.data.lv?.length===4){campaign=loadCity(o.data);permanentUndo=(o.history||[]).map(loadCity);}}
}catch{saveOK=false}
function save(){
 if(trial)return;
 campaign=state;permanentUndo=undoList;
 try{localStorage.setItem(saveKey,JSON.stringify({data:state,history:undoList}));saveOK=true}catch{saveOK=false}
 $('#start-title').textContent='继续建设';
}
if(campaign.week>1||campaign.turn||campaign.task!=null||campaign.gold!==240)$('#start-title').textContent='继续建设';
const remember=()=>{undoList.push(clone(state));if(undoList.length>24)undoList.shift()};
function begin(mode,temporary){
 trial=temporary;lab=false;chron=mode==='hall';focusIndex=0;
 state=trial?fresh(+mode):campaign;undoList=trial?[]:permanentUndo;
 dlg.showModal();
 paint(trial?'试演不影响主城。关闭后，回到「我的城池」继续原进度。':state.week===1&&!state.turn?'点地图选择建筑，开工后征税即可完工。':'已回到上次的进度。',true);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-sim],[data-trial],[data-sample]');if(!b)return;
 if(b.dataset.sample!==undefined){const id=+b.dataset.sample;begin(id,true);state.sites=[id*2,id*2+1];for(const i of state.sites)state.ranks[i]=1;state.stock[id]=2;labKind=id;lab=true;paint('试演已备好两座一级设施和 2 枚'+relicNames[id]+'。可直接升级，不影响主城存档。',true);return}
 if(dlg.open){lab=false;chron=true;paint('',true);return}begin(b.dataset.sim??b.dataset.trial,b.dataset.trial!==undefined);
});
$('#dismiss').onclick=()=>dlg.close();
$('#chronicle').onclick=()=>{lab=false;chron=!chron;paint('',true)};
$('#facilities').onclick=()=>{
 chron=false;lab=!lab;
 if(lab)labKind=kind(available(state)[0]??(state.sites.find(i=>state.stock[kind(i)])??state.id*2));
 paint('',true);
};
$('#undo').onclick=()=>{
 if(!undoList.length)return;state=undoList.pop();chron=false;
 focusIndex=state.task===4?0:state.task??0;save();paint('已撤销上一步。',true);
};


function buildUI(s){
 const task=s.task!==null&&s.task!==4,i=task?s.task:focusIndex,l=s.lv[i];
 const lock=s.task===4?'施工队忙碌':affordable(s,i);
 const canRecruit=cap(s)-s.pop>=4&&s.gold>=30;
 return `<div class="build">
 <div class="between"><h3>${buildNames[i]} · ${l} 级</h3><small>${task?'施工中 · 征税后完工':'点地图切换建筑'}</small></div>
 <p>${l===4?textAt(i,l)+'。已达最高等级。':increments[i]+'。'}</p>
 ${l===4?'':`<div class="place-order"><span>${planPrice(s,i)} 金 · ${materials[l-1]} 木石</span><button class="pay" data-action="build" ${task||lock?'disabled':''}>${task?'已开工':lock||'升至 '+(l+1)+' 级'}</button></div>`}</div>
 <div class="between"><h3>招募农民 <small>　4 人 / 30 金</small></h3><button data-action="people" class="recruit" ${canRecruit?'':'disabled'}>${canRecruit?'招募 4 人':cap(s)-s.pop<4?'住房不足':'还差 '+(30-s.gold)+' 金'}</button></div>`;
}
function taxUI(s){
 return `<div><h3>颁布税令 <small>　预计本轮实收</small></h3>
 <div class="tax-choice">${policies.map((pol,k)=>{
 const {cash,mat,pop}=levy(s,k);
 return `<button class="pick" data-action="tax" data-n="${k}" aria-pressed="${s.rate===k}"><b>${pol}</b><span>${cash} 金 · ${mat} 材</span><span>税后 ${pop} 人</span></button>`
 }).join('')}</div><p class="taxnote">轻税与徭役每人 3 金，常税 5 金，重税 7 金。轻税增 2 人，重税减 2 人。服役者另采 1 份木石。人口至少保留 4 人。</p></div>`;
}
function toolsUI(s,d){
 return `<div><h3>抗灾工坊 <small>　新建或提炼${relicNames[s.id]}</small></h3><div class="kit">
 ${s.tools.map((done,i)=>{
 const owned=has(s,2*s.id+i),cost=kitPrice(s,i),late=!i&&s.turn>0,disabled=done||late||cost>s.gold;
 return `<button data-action="craft" data-n="${i}" class="pick ${done?'done':''}" ${disabled?'disabled':''}><b>${i?d.war:d.civil}</b><span>${i?'军用':'民用'} · ${done?'已启用':late?'工期已过':cost>s.gold?'还差 '+(cost-s.gold)+' 金':cost+' 金'}</span><span class="yield-note">${owned?relicNames[s.id]+' × 1':'可建'+landmarkNames[s.id*2+i]}</span></button>`;
 }).join('')}</div></div>`;
}
function heroUI(s){
 return `<div><h3>守城阵容 <small>　首召 80 金 · 已上阵 ${s.party.length}/2</small></h3><div class="crew">
 ${heroes.map((h,i)=>{
 const owned=s.owned.includes(i),active=s.party.includes(i),lock=!active&&(s.party.length>=2||(!owned&&s.gold<80));
 return `<button data-action="hero" data-n="${i}" class="pick face" ${lock?'disabled':''} aria-pressed="${active}"><i class="portrait" ${portrait(i)}></i><div><b>${h.name}</b><span>${h.type} · ${active?'已上阵':s.party.length>=2?'满员':owned?'可上阵':lock?'金币不足':'召唤'}</span></div></button>`
 }).join('')}</div><p class="taxnote">点已上阵的英雄可换将。永久招募，换将不退金币。每波每人抵挡 15 点，克制再挡 26 点。</p></div>`
}
function clashUI(s){
 const land=allowPush(s)?lands[s.land]:null,r=resolveFight(s),d=calamities[s.id];
 return `<div><h3>部署防线</h3>${land?`<div class="kit"><button class="pick" data-action="safe" aria-pressed="${!s.forward}">留守主城<span>常规兽潮</span></button><button class="pick" data-action="push" aria-pressed="${s.forward}">争夺${land[0]}<span>每波冲击 +${land[1]}</span></button></div><p class="impact">拿下${land[0]}后，${land[2]}。</p>`:(s.land===6?'远航旗已升起。天穹领主统辖六处领地。':'王关已夺下。将领主堡升至 4 级，建完浮空船坞即可前往云上海域。')}</div>
 <div><h3>战前侦察 <small>　${r.win?'预计剩余 '+r.hp+' 点耐久':'预计无法守住'}</small></h3><div class="wave-mini">${d.waves.map((name,i)=>`<div><span>${name} · ${heroes[d.types[i]].type}</span><b>${r.rows[i]?r.rows[i].hit+' 冲击 ／ 挡 '+r.rows[i].block:'尚未接战'}</b></div>`).join('')}</div></div>`;
}
function gains(s){
 const buffs=[];
 if(s.lv[0]>1||has(s,4))buffs.push('每轮税金 +'+(10*(s.lv[0]-1)+power(s,4)));
 if(s.lv[2]>1)buffs.push('每件减 '+(s.lv[2]-1)*10+' 金');
 if(maxHP(s)>100)buffs.push('城防 +'+(maxHP(s)-100));
 return [...buffs,...s.sites.map(i=>landmarkNames[i]+' '+s.ranks[i]+'级')].map(b=>'<span>'+b+'</span>').join('');
}
function weekUI(s){
 const d=calamities[s.id],sun=s.turn===3;
 return `<div class="section-row">
 <div class="between"><h3>${tiers[s.lv[0]-1]} <small>　领地 ${s.land}/6 · 永久设施 ${s.sites.length}/8</small></h3><em class="compact">${s.land===6?'天穹领主':s.land===5?'王旗领主':'主城 '+s.lv[0]+' 级'}</em></div>
 <div class="map" data-tier="${s.lv[0]}" role="group" aria-label="主城建筑">${pins(s.lv,s.task===4?focusIndex:s.task??focusIndex,'data-focus')}</div>
 ${gains(s)?`<button class="gains" data-sim="hall" title="查看城史">${gains(s)} ${icon('next')}</button>`:""}
 ${sun?`<div class="advice"><strong>${d.name} · 军情</strong>${s.tools[1]?'军用道具已消除额外冲击。':d.penalty}${s.forward?'若争夺失败，原有领土和资产仍然保留。':'胜利奖励 40 金。'}</div><p id="inspect">${buildNames[focusIndex]} · ${textAt(focusIndex,s.lv[focusIndex])}。本周施工已结束。</p>`:`<div class="advice"><strong>${d.name} · ${s.turn===0?'民用道具限周一制造':s.tools[0]?'民用防护已生效':'灾情持续中'}</strong>${s.tools[0]?'民用道具已保护城镇。':d.harm}${s.tools[1]?'军用道具就绪。':d.penalty}</div><p>周日将迎战${d.types.map(t=>heroes[t].type).join('、')}敌军。${s.owned.length?'可从 '+s.owned.length+' 名常驻英雄中选将。':'建议留 160 金，周日首次召唤两人。'}</p>`}
 </div><div class="section-row">${sun?toolsUI(s,d)+heroUI(s)+clashUI(s):buildUI(s)+toolsUI(s,d)+taxUI(s)+dockUI(s)}</div>`;
}
function reportUI(s){
 const r=s.report,d=calamities[s.id],success=s.forward&&r.win;
 return `<div class="verdict ${r.win?'':'lost'}"><h3>${success?'占领'+lands[s.land][0]:r.win?'守城成功':'防线失守'}</h3>
 <p>${r.win?'获得 40 金守城赏。'+(success?'从下周起，'+lands[s.land][2]+'。':''):'没有失去任何建筑、库存或领地。'}下周城墙免费修复。</p></div>
 <table class="results-table"><thead><tr><th>怪兽</th><th>冲击</th><th>抵挡</th><th>伤害</th><th>剩余耐久</th></tr></thead><tbody>
 ${r.rows.map((w,i)=>`<tr><td>${d.waves[i]}</td>${w?`<td>${w.hit}</td><td>${w.block}</td><td>${w.loss}</td><td>${w.hp}</td>`:'<td colspan="4">防线已失守</td>'}</tr>`).join('')}</tbody></table>
 <div class="outcome">${r.drop?`<p class="reward" style="--tone:${d.tint}">${icon(d.icon)} ${relicLabel(s.id,r.drop)}　进入下周时入库，可在「设施」中升级。</p>`:""}<p><em>本周建设</em>　${s.work.length?s.work.join('、'):'本周没有新工程'}</p><p><em>永久保留</em>　${buildNames.map((b,i)=>b+s.lv[i]+'级').join(' · ')}　／　${s.owned.length} 名英雄　／　${s.land+(success?1:0)} 处领地</p></div>
 ${r.choices.length?`<h4>战后改建 · ${r.choices.length===1?'已选中唯一可建项目':'两种方案只能选一项'}</h4><div class="kit">${r.choices.map(i=>`<button data-action="convert" data-n="${i}" class="pick" aria-pressed="${r.choice===i}"><b>${i%2?d.war:d.civil} → ${landmarkNames[i]}</b><span>${siteText(i,1)}</span></button>`).join('')}</div><p>改建不花费额外资源。选择会永久保留，从下周一开始生效。</p>`:r.drop?'':'<p>本周没有制造抗灾道具，未获得改建项目或材料。</p>'}`;
}
function hallUI(s){
 const lines=(title,arr)=>`<section><h4>${title}</h4>${arr.map(t=>`<p>${t}</p>`).join('')||'<p>尚未解锁</p>'}</section>`;
 return `<div class="hall">
 ${lines('主城 · '+tiers[s.lv[0]-1],s.lv.map((l,i)=>buildNames[i]+l+' 级 · '+textAt(i,l)).concat(s.lv[0]===4?['浮空船坞 '+s.dock+'/4 · '+(dockNames[s.dock]?'待建'+dockNames[s.dock]:'旗舰就绪')]:[]))}
 ${lines('常驻英雄',s.owned.map(i=>heroes[i].name+' · '+heroes[i].role+' · 克制'+heroes[i].type))}
 ${lines('灾后工程',s.sites.map(i=>landmarkNames[i]+' '+s.ranks[i]+' 级 · '+siteText(i,s.ranks[i])))}
 ${lines('城外领地',lands.slice(0,s.land).map(l=>l[0]+' · '+l[2]))}
 </div><h4>历周纪事</h4><p>本周新增　${s.work.join('、')||'暂未完工'}</p>
 ${s.record.slice().reverse().map(e=>`<div class="entry"><strong>第 ${e.week} 周 · ${e.weather}</strong><p>${e.win?'守住城池':'防线失守'}，剩余耐久 ${e.hp}　／　${e.gains}</p></div>`).join('')}`;
}
function paint(message,scroll=false,refocus){
 const s=state,r=s.report,review=!!r||chron||lab;
 $('#facilities').textContent=lab?'返回':'设施'+(!r&&available(s).length?' ↑':'');
 $('#facilities').classList.toggle('ready',!!(!lab&&!r&&available(s).length));
 $('#sim-title').textContent=(trial?'试演 · ':'')+'第 '+s.week+' 周 · '+calamities[s.id].name;
 $('#undo').disabled=!undoList.length||chron;$('#chronicle').textContent=chron?'返回':'城史';
 all('.sim-steps li').forEach((x,i)=>{x.className=i===s.turn?'now':i<s.turn?'past':''});
 $('#stats').innerHTML=[['金币',s.gold],['木石',s.mat],['农民',s.pop+'/'+cap(s)],['城墙耐久',(r?r.hp:maxHP(s)-s.damage)+'/'+maxHP(s)]].map(([n,v])=>`<div>${n}<strong>${v}</strong></div>`).join('');
 $('#board').hidden=review;$('#results').hidden=!review;
 $('#results').innerHTML=lab?siteLab(s):chron?hallUI(s):r?reportUI(s):'';
 if(!review)$('#board').innerHTML=weekUI(s);
 const submit=$('#advance');
 submit.disabled=!!(!chron&&!lab&&r&&r.choices.length&&r.choice===null);
 submit.textContent=chron||lab?(r?'返回战报':'返回城池'):r?(submit.disabled?'先选择改建项目':'进入第 '+(s.week+1)+' 周'):s.turn===3?'迎战兽潮':'征税 +'+levy(s).cash+' 金 · 到'+days[s.turn+1];
 const hint=lab?(r?'先确认战报，下一周即可升级。':trial?'独立试演，不会改动主城存档。':'专属材料只能用于同一种天灾的两座设施。'):chron?(trial?'这是独立试演，不改动主城。':'进度保存在此浏览器中。'):r?(submit.disabled?'选择本周留下的永久工程。':'确认后封存本周战报。'):'所有建筑与英雄永久保留。';
 $('#message').textContent=(!trial&&!saveOK?'浏览器未允许存档，当前进度只在本页保留。':'')+(message||hint);
 if(scroll)dlg.scrollTop=0;
 if(refocus){
  const node=(review?$("#results"):$("#board")).querySelector(refocus);
  if(node&&!node.disabled)node.focus({preventScroll:true});else if(!submit.disabled)submit.focus({preventScroll:true});
 }
}
function perform(type,n){
 const s=state;
 let msg='';
 if(type==='improve'&&(!lab||s.report||kind(n)!==labKind||!canImprove(s,n)))return;
 remember();
 if(type==='improve'){msg=upgradeSite(s,n)}else if(type==='dock'){const [gold,mat]=dockBill(s);s.gold-=gold;s.mat-=mat;s.task=4;msg=dockNames[s.dock]+'正在施工，征税后完工。'}else if(type==='build'){
  const i=focusIndex;
  s.gold-=planPrice(s,i);s.mat-=materials[s.lv[i]-1];s.task=i;
  msg=buildNames[i]+'施工中，本轮征税后竣工。';
 }else if(type==='people'){
  s.pop+=4;s.gold-=30;msg='新招募 4 名农民，本轮即可参与生产。';
 }else if(type==='craft'){
  s.gold-=kitPrice(s,n);s.tools[n]=true;
  msg='道具已生效。'+(has(s,2*s.id+n)?'战后获得 '+relicLabel(s.id,1)+'。':'战后可改建为'+landmarkNames[2*s.id+n]+'。');
 }else if(type==='tax'){
  s.rate=n;const t=levy(s);msg=`本轮将收 ${t.cash} 金、${t.mat} 份木石，税后有 ${t.pop} 人。`;
 }else if(type==='hero'){
  if(s.party.includes(n)){s.party=s.party.filter(i=>n!==i);msg=heroes[n].name+'暂离阵容，仍留在城中。'}
  else{
   if(!s.owned.includes(n)){s.gold-=80;s.owned.push(n);s.work.push('招募'+heroes[n].name)}
   s.party.push(n);msg=heroes[n].name+'上阵，克制'+heroes[n].type+'敌人。';
  }
 }else if(type==='convert'){
  s.report.choice=n;msg='已选'+landmarkNames[n]+'，进入下周后生效。';
 }else if(type==='safe'||type==='push'){
  s.forward=type==='push';msg=s.forward?'争夺新据点，失败也不会丢失旧领地。':'留守主城，守住可获得 40 金。';
 }
 save();paint(msg,false,`[data-action="${type}"]${n!==null?'[data-n="'+n+'"]':''}`);
}
dlg.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 if(el.dataset.ore!==undefined){
  labKind=+el.dataset.ore;paint('',false,'[data-ore="'+labKind+'"]');return;
 }
 if(el.dataset.focus!==undefined){
  if(state.task!==null&&state.task!==4){$('#message').textContent=buildNames[state.task]+'正在施工。征税完工后可选择另一项工程。';return}
  focusIndex=+el.dataset.focus;paint('',false,`[data-focus="${focusIndex}"]`);
 }else if(el.dataset.action)perform(el.dataset.action,el.dataset.n===undefined?null:+el.dataset.n);
});
$('#advance').onclick=()=>{
 if(chron||lab){chron=false;lab=false;paint('',true);return}
 const s=state;
 let msg='';
 remember();
 if(s.report){
  msg=rollover(s);focusIndex=0;
 }else if(s.turn===3)s.report=resolveFight(s);
 else msg=collect(s);
 save();paint(msg,true);
};

