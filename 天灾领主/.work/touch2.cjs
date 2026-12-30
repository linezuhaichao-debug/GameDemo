const fs=require('fs');process.chdir(__dirname)
let s=fs.readFileSync('game.js','utf8')
s=s.replace('function weekUI(s){',`function gains(s){
 const buffs=[];
 if(s.lv[0]>1||has(s,4))buffs.push('每轮税金 +'+(10*(s.lv[0]-1)+(has(s,4)?15:0)));
 if(s.lv[2]>1)buffs.push('每件减 '+(s.lv[2]-1)*10+' 金');
 if(maxHP(s)>100)buffs.push('城防 +'+(maxHP(s)-100));
 return [...buffs,...s.sites.map(i=>landmarks[i][0])].map(b=>'<span>'+b+'</span>').join('');
}
function weekUI(s){`)
s=s.replace('${sun?\`<div class="advice">','${gains(s)?\`<button class="gains" data-sim="hall" title="查看城史">\${gains(s)} \${icon(\'next\')}</button>\`:""}\n ${sun?\`<div class="advice">'.replaceAll('\\',''))
s=s.replace("begin(b.dataset.sim??b.dataset.trial,b.dataset.trial!==undefined);","if(dlg.open){chron=true;paint('',true);return}begin(b.dataset.sim??b.dataset.trial,b.dataset.trial!==undefined);")
s=s.replace('日 · ','日 · ').replace('已选中唯一可建项目','已选中唯一可建项目')
s=s.replace('道具已生效，战后可改建为\'+landmarks[2*s.id+n][0]+\'。\';', "道具已生效。'+(has(s,2*s.id+n)?'对应的永久设施已落成。':'战后可改建为'+landmarks[2*s.id+n][0]+'。');")
s=s.replace('王旗在龙脊关上飘扬','王旗在龙脊王关上飘扬')
s=s.replace("if(!trial&&!saveOK)","if(!trial&&!saveOK)")
s=s.replace('每周获得 80 金与王旗','获得王旗，每周收入 80 金')
s=s.replace("s.task=i;","s.task=i;")
fs.writeFileSync('game.js',s)
