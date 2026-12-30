import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

const read=path=>readFile(path,'utf8')
const [html,three,font,profiles]=await Promise.all(['src/index.html','licenses/THREE.txt','licenses/Noto.txt','渠道/targets.json'].map(read))
const entries={full:'index.html',feed:'feed.html',card:'card.html'}
const labels={full:'完整版',feed:'推荐流试玩',card:'轻量卡片'}
const targets=JSON.parse(profiles)
const chosen=process.argv[2]
if(chosen&&!targets.some(t=>t.id===chosen))throw Error('未找到指定渠道 '+chosen)
if(new Set(targets.map(t=>t.id)).size!==targets.length)throw Error('渠道标识重复')
const css=(await build({entryPoints:['src/full.css'],bundle:true,minify:true,write:false,
  loader:{'.woff2':'dataurl','.webp':'dataurl'}})).outputFiles[0].text
const escapeScript=str=>str.replaceAll(/<\/script/gi,'<\\/script')
const licenses='<!--\n'+three+'\n'+font+'\n-->'
const stats=text=>({bytes:Buffer.byteLength(text),gzip:gzipSync(text).length,sha256:createHash('sha256').update(text).digest('hex')})
await mkdir('dist/reports',{recursive:true})
for(const target of targets){
  const {id,name,layout}=target
  if(chosen&&id!==chosen)continue
  if(!/^[a-z][a-z0-9-]{0,39}$/.test(id)||!['inline','split'].includes(layout)||!target.entries.includes('full')||
    !target.entries.every(k=>Object.hasOwn(entries,k))||new Set(target.entries).size!==target.entries.length)throw Error('渠道配置不正确')
  const dir=id==='web'?'dist':'dist/channels/'+id
  await mkdir(dir,{recursive:true})
  const input=[
    "import {start} from './src/main.js'",
    "import {connect} from './src/adapters/runtime.js'",
    "import createHost from './渠道/"+id+".js'",
    "start(connect({id:'"+id+"',entry:document.body.dataset.entry},createHost))"
  ].join('\n')
  const js=(await build({stdin:{contents:input,resolveDir:process.cwd(),loader:'js'},
    bundle:true,format:'iife',target:'es2020',minify:true,write:false,
    loader:{'.mp3':'dataurl'},legalComments:'inline'})).outputFiles[0].text
  const split=layout==='split'
  const files=split?{'game.js':js,'game.css':css}:{}
  for(const entry of target.entries){
    files[entries[entry]]=html.replace('<body>','<body data-entry="'+entry+'">')
      .replace('渐变归位 · 完整版','渐变归位 · '+labels[entry])
      .replace('<!--style-->',()=>split?'<link rel="stylesheet" href="./game.css">':'<style>'+css+'</style>')
      .replace('<!--main-->',()=>split?'<script src="./game.js"></script>':'<script>'+escapeScript(js)+'</script>')
      .replace('<!--licenses-->',()=>licenses)
  }
  const report={id,name,layout,status:id==='web'?'本地浏览器':'接入模板，官方宿主未验证',files:{}}
  for(const [file,text] of Object.entries(files)){
    report.files[file]=stats(text)
    await writeFile(dir+'/'+file,text)
  }
  const size=Object.values(report.files).reduce((n,f)=>n+f.bytes,0)
  await writeFile('dist/reports/'+id+'.json',JSON.stringify(report,null,2))
  if(target.maxBytes!=null&&(!Number.isSafeInteger(target.maxBytes)||size>target.maxBytes))throw Error('超过自定字节预算 '+id)
  console.log(name,dir,Object.keys(files).join(' '),size+' 字节')
  if(id==='web'&&layout==='inline'){
    const lab=await read('tools/lab.html')
    const encoded=Buffer.from(files['index.html']).toString('base64')
    await writeFile('dist/lab.html',lab.replace('__GAME__',()=>encoded))
  }
}
if(!chosen){
  await mkdir('dist/core',{recursive:true})
  await build({entryPoints:['src/core/index.js'],outfile:'dist/core/gradient.mjs',bundle:true,
    format:'esm',platform:'neutral',target:'es2020',charset:'utf8'})
  const headless=await import('../dist/core/gradient.mjs')
  const g=new headless.Round()
  g.tap(1);g.tap(10);g.land();g.tap(1);g.tap(5);g.land()
  if(g.settle()?.percent!==100)throw Error('无界面核心检查未通过')
  console.log('独立逻辑模块 dist/core/gradient.mjs，首关两步完成')
}
