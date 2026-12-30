const fs=require('fs'),esbuild=require('esbuild')
process.chdir(__dirname)
const mobile=process.argv.includes('--mobile')
function bundle(src,mini){return esbuild.buildSync({absWorkingDir:__dirname,entryPoints:[src],bundle:true,write:false,minify:mini,format:'iife',legalComments:'none',target:'es2021'}).outputFiles[0].text.replaceAll('</script','<\\/script')}
if(process.argv.includes('icons')){
 fs.writeFileSync('icons.html','<!doctype html><script>'+bundle('icons.js',true)+'</script>')
 process.exit()
}
let html=fs.readFileSync('shell.html','utf8')
const data=f=>fs.readFileSync(f).toString('base64')
const license=fs.readFileSync('node_modules/three/LICENSE','utf8')+'\n'+fs.readFileSync('assets/LICENSE-font','utf8')
html=html.replace('@@css',()=>fs.readFileSync('style.css','utf8')+'\n'+fs.readFileSync('theme.css','utf8')).replace('@@icons',()=>JSON.stringify(JSON.parse(fs.readFileSync('items.json','utf8'))))
.replace('@@font',data('assets/title.woff2')).replace('@@weather',data('assets/disasters.webp')).replace('@@heroes',data('assets/heroes.webp'))
.replace('@@materialArt',data('assets/materials.webp')).replace('@@forgeArt',data('assets/forge.webp'))
.replace('@@crests',data('assets/icons.webp')).replace('@@market',data('assets/market.webp')).replace('@@cover',data('assets/cover.webp'))
.replace('@@code',()=>bundle('main.js',true)).replace('</html>','<!--\n'+license+'\n--></html>')
if(mobile){
 // Keep the game in its own portrait viewport, including on wide desktop monitors.
 // srcdoc inherits the outer origin so saves remain available across reloads.
 const documentText=html.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
 html=`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#10251f">
<title>天灾领主 · 手机竖屏版</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#10251f}
body:before{content:"";position:fixed;inset:-16px;background:linear-gradient(#0b241dd9,#081b18c9),url(data:image/jpeg;base64,${data('assets/valley.jpg')}) center/cover;filter:blur(9px)}
main{position:fixed;inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);display:grid;place-items:center}
iframe{border:none;display:block;width:100%;height:100%;position:absolute;inset:0;background:#10251f}
@media (min-width:601px),(orientation:landscape){
 iframe{inset:auto;width:390px;height:844px;border-radius:24px;box-shadow:0 0 0 2px #0a1312,0 0 0 7px #1c312b,0 0 0 8px #b49a69,0 20px 60px 12px #020c09ab;transform:scale(var(--fit))}
}
@media (max-width:600px) and (orientation:portrait){body:before{display:none}}
</style></head>
<body><main>
<script>
const host=document.querySelector('main')
function fitPhone(){
 const margin=host.clientHeight<570?20:34
 host.style.setProperty('--fit',Math.min((host.clientWidth-margin)/390,(host.clientHeight-margin)/844))
}
fitPhone()
addEventListener('resize',fitPhone)
if('ResizeObserver' in window)new ResizeObserver(fitPhone).observe(host)
</script>
<iframe title="天灾领主 · 晨曦谷" srcdoc="${documentText}"></iframe>
</main></body></html>`
}
const output=mobile?'../天灾领主-手机竖屏版.html':'../天灾领主-3D试玩.html'
fs.writeFileSync(output,html)
console.log('Packaged:',output,Buffer.byteLength(html))


