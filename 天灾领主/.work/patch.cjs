const fs=require('fs')
process.chdir(__dirname)
const pairs=require('./patch.json')
let s=fs.readFileSync('page.tpl','utf8')
for (const [a,b] of pairs) {
 if(!s.includes(a))throw Error('Not found '+a)
 s=s.replaceAll(a,b)
}
fs.writeFileSync('page.tpl',s)
