import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const lan = process.argv.slice(2).includes('--lan');
const port = Number(process.env.PORT || 4174);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// 局域网模式只共享启动时读入的单文件，不按请求路径读取项目目录。
let game;
if (lan) {
  try {
    game = await readFile(resolve(root, 'dist/index.html'));
  } catch (error) {
    console.error(`无法读取离线版（${error.code}），请先运行 npm run build。`);
    process.exit(1);
  }
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  } catch {
    return response.writeHead(400).end('bad request');
  }
  if (path === '/') path = '/index.html';

  let body = game;
  if (lan) {
    if (path !== '/index.html') return response.writeHead(404).end('not found');
  } else {
    const file = resolve(root, `.${path}`);
    if (!file.startsWith(root + sep)) return response.writeHead(403).end('forbidden');
    try {
      const actual = await realpath(file);
      if (!actual.startsWith(root + sep)) return response.writeHead(403).end('forbidden');
      body = await readFile(actual);
    } catch {
      return response.writeHead(404).end('not found');
    }
  }
  response.writeHead(200, {
    'Content-Type': types[extname(path).toLowerCase()] || 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(request.method === 'HEAD' ? undefined : body);
});

server.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  const { port: boundPort } = server.address();
  console.log(`圈地吞吞吞${lan ? '离线版' : '开发版'}：http://127.0.0.1:${boundPort}/（Ctrl+C 停止）`);
  if (!lan) return;
  const addresses = Object.values(networkInterfaces()).flat()
    .filter(net => !net.internal && (net.family === 'IPv4' || net.family === 4));
  for (const { address } of addresses) console.log(`同一局域网访问：http://${address}:${boundPort}/`);
  if (!addresses.length) console.warn('未检测到局域网 IPv4 地址，请检查网络连接。');
});
