import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const port=Number(process.env.PORT||4389)
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'}
createServer(async(req,res)=>{
  const raw=req.url.split('?')[0]
  const path=raw==='/'?'/index.html':raw
  if(!/^\/(?:lab\.html|reports\/[a-z0-9-]+\.json|(?:channels\/[a-z0-9-]+\/)?(?:(?:index|card|feed)\.html|game\.(?:css|js)))$/.test(path))
    return res.writeHead(404).end()
  try{
    const data=await readFile('dist'+path)
    res.writeHead(200,{'Content-Type':types[path.split('.').at(-1)]+'; charset=utf-8','Cache-Control':'no-store'}).end(data)
  }catch{res.writeHead(404,{'Content-Type':'text/plain;charset=utf-8'}).end('未找到构建产物，请先执行 npm run build')}
}).listen(port,'127.0.0.1',()=>console.log('本机联调 http://127.0.0.1:'+port+'/lab.html'))
