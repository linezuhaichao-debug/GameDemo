
const dockNames=['悬空基座','铸铁龙骨','风帆气囊','领主旗舰'];
const dockBill=s=>[500+s.dock*250-(has(s,2)?20:0),50+s.dock*15];
function dockUI(s){
 if(s.lv[0]!==4)return '';
 if(s.dock===4)return '<p class="dock">浮空船坞已竣工 · 旗舰可前往云上海域。</p>';
 const [cash,mat]=dockBill(s),pending=s.task===4;
 const note=pending?'施工中':s.task!==null?'施工队忙碌':s.gold<cash?'还差 '+(cash-s.gold)+' 金':s.mat<mat?'还差 '+(mat-s.mat)+' 木石':'开工';
 return '<div class="build dock"><h3>浮空船坞 · '+(s.dock+1)+'/4　'+dockNames[s.dock]+'</h3><div class="place-order"><span>'+cash+' 金 · '+mat+' 木石</span><button class="pay" data-action="dock" '+(note==='开工'?'':'disabled')+'>'+note+'</button></div></div>';
}
function allowPush(s){return s.land<5||s.land===5&&s.dock===4}

