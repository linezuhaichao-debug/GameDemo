const fs=require('fs')
process.chdir(__dirname)
function modify(file,pairs){
 let s=fs.readFileSync(file,'utf8')
 for(const [a,b] of pairs){if(!s.includes(a))throw Error(a);s=s.replaceAll(a,b)}
 fs.writeFileSync(file,s)
}
modify('game.js',[
 ["'石堡镇'","'石堡'"],["2*i+(i===2?3:1)","[1,3,7][i]"],
 ["'主城 '+s.lv[0]+' 级'","'主城 '+s.lv[0]+' 级'"],
 ['<div class="map" data-tier=', '<div class="map" data-tier='],
 ['data-focus\')}</div>', 'data-focus\')}</div>'],
 ['<div class="advice"><strong>${d.name} · 军情','<div class="advice"><strong>${d.name} · 军情']
].slice(0,4))
modify('content.html', [['data-sim="city">查看我的守军','data-sim="hall">查看我的守军'],['留守主城的敌人始终一样强。','留守主城的基础冲击固定。'],['每周获得 80 金与王旗','每周获得 80 金与王旗']].slice(0,2))

