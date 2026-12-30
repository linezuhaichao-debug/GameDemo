import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';

const lan = process.argv.includes('--lan');
const file = new URL('./dist/index.html', import.meta.url);
const port = 8936;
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
  } catch { res.writeHead(503).end('Please run npm run build'); }
});
server.on('error', e => { console.error('启动失败：', e.message); process.exitCode = 1; });
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`电脑试玩：http://127.0.0.1:${port}/`);
  if (lan) for (const n of interfaces) console.log(`同一局域网手机：http://${n.address}:${port}/`);
  console.log('只提供游戏单页，关闭窗口或按 Ctrl+C 停止。');
});
