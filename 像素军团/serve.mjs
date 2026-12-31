import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';

const lan = process.argv.includes('--lan');
const entries={front:['./像素军团-第4关起试玩.html',8942],campaign:['./像素军团-九关战役.html',8943],tf02:['./像素军团-02雪线总攻.html',8939],tf03:['./像素军团-03指挥车亲征.html',8941],tf01:['./像素军团-01一人成军.html',8938],opening:['./像素军团-开场三关联玩.html',8940]};
const trial = Object.keys(entries).find(k=>process.argv.includes('--'+k));
const [path,port]=entries[trial]??['./dist/index.html',8937];
const file = new URL(path, import.meta.url);
const interfaces = Object.values(networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal);
const number = ip => ip.split('.').reduce((n, octet) => (n << 8) | Number(octet), 0);
// Some offices use a non-RFC1918 local range. Limit requests to direct subnets,
// not the entire internet or the whole of all private IPv4 address ranges.
const privateAddress = raw => {
  const ip = raw.startsWith('::ffff:') ? raw.slice(7) : raw;
  return ip === '127.0.0.1' || (lan && /^\d+\.\d+\.\d+\.\d+$/.test(ip) && interfaces.some(n =>
  n.netmask !== '0.0.0.0' && ((number(ip) ^ number(n.address)) & number(n.netmask)) === 0));
};
const server = createServer(async (req, res) => {
  if (!privateAddress(req.socket.remoteAddress) || !['GET','HEAD'].includes(req.method)) return res.writeHead(403).end();
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) return res.writeHead(404).end();
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'Content-Length':data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(503).end(trial ? 'Please run npm run build:'+trial : 'Please run npm run build'); }
});
server.on('error', e => { console.error('启动失败：', e.message); process.exitCode = 1; });
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`电脑试玩：http://127.0.0.1:${port}/`);
  if (lan) for (const n of interfaces) console.log(`同一局域网手机：http://${n.address}:${port}/`);
  console.log('只提供游戏单页，关闭窗口或按 Ctrl+C 停止。');
});
