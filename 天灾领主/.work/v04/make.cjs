const fs=require('fs'),esbuild=require('esbuild')
process.chdir(__dirname)
const out='Galehold.html'
function bundle(src,mini){return esbuild.buildSync({absWorkingDir:__dirname,entryPoints:[src],bundle:true,write:false,minify:mini,format:'iife',legalComments:'none',target:'es2021'}).outputFiles[0].text.replaceAll('</script','<\\/script')}
if(process.argv.includes('icons')){
 fs.writeFileSync('icons.html','<!doctype html><script>'+bundle('icons.js',true)+'</script>')
 process.exit()
}
let html=fs.readFileSync('shell.html','utf8')
const data=f=>fs.readFileSync(f).toString('base64')
const license=fs.readFileSync('node_modules/three/LICENSE','utf8')+'\n'+fs.readFileSync('assets/LICENSE-font','utf8')
html=html.replace('@@css',()=>fs.readFileSync('style.css','utf8')).replace('@@icons',()=>JSON.stringify(JSON.parse(fs.readFileSync('items.json','utf8'))))
.replace('@@font',data('assets/title.woff2')).replace('@@weather',data('assets/disasters.webp')).replace('@@heroes',data('assets/heroes.webp'))
.replace('@@code',()=>bundle('main.js',true)).replace('</html>','<!--\n'+license+'\n--></html>')
fs.writeFileSync('../天灾领主-3D试玩.html',html)
console.log('Packaged:',Buffer.byteLength(html))


