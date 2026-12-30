const fs=require('fs'),path=require('path'),sharp=require('sharp')
process.chdir(__dirname)
const art=require('./art.json')
const source='C:/Users/ZuHaiChao/.codex/generated_images/01a2a6c6-081d-7a70-83ce-f86cc631087e';
(async()=>{
let html=fs.readFileSync('page.tpl','utf8')
for(const {id,file} of art){
  if(!fs.existsSync(id+'.webp')) {
   const input=path.join(source,file)
   await sharp(input).webp({quality:id==='cover'?92:88,effort:5}).toFile(id+'.webp')
   const {width,height}=await sharp(input).metadata()
   console.log(id,width,height)
  }
  html=html.replaceAll('@@'+id+'@@','data:image/webp;base64,'+fs.readFileSync(id+'.webp').toString('base64'))
}
html=html.replace('@@title@@','data:font/woff2;base64,'+fs.readFileSync('title.woff2').toString('base64'))
html=html.replace('@@fontlicense@@',fs.readFileSync('fonts/node_modules/@fontsource/ma-shan-zheng/LICENSE','utf8'))
html=html.replace('@@sources@@',JSON.stringify(art.map(({id,prompt})=>({id,prompt})),null,2))
if(/@@\w+@@/.test(html))throw Error('Unfilled template')
fs.writeFileSync('../天灾领主.html',html)
console.log('HTML',Buffer.byteLength(html))
})()
