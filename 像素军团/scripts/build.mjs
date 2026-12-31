import { build } from 'esbuild';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/main.js 导入样式；esbuild 将其依赖的本地字体和图片转成 data URL。
// 输出普通的 IIFE，而非模块脚本，避免 file:// 跨源和动态分块请求。
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'dist');
const entries={front:'像素军团-第4关起试玩.html',campaign:'像素军团-九关战役.html',tf02:'像素军团-02雪线总攻.html',tf03:'像素军团-03指挥车亲征.html',tf01:'像素军团-01一人成军.html',opening:'像素军团-开场三关联玩.html'};
const mode=Object.keys(entries).find(k=>process.argv.includes('--'+k));
const templateSource = await readFile(join(root, 'index.html'), 'utf8');
const source = mode ? templateSource.replace('<main id="app">',`<main id="app" data-trial="${mode}">`) : templateSource;
const license = await readFile(join(root, 'node_modules', 'three', 'LICENSE'), 'utf8');
const { outputFiles, metafile } = await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  outdir: target,
  write: false,
  bundle: true,
  metafile: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  charset: 'utf8',
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
  loader: {
    '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.otf': 'dataurl',
    '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl',
    '.webp': 'dataurl', '.avif': 'dataurl', '.gif': 'dataurl', '.ico': 'dataurl'
  }
});

const program = outputFiles.find(f => f.path.endsWith('.js'))?.text;
const styles = outputFiles.find(f => f.path.endsWith('.css'))?.text;
if (!program || !styles || outputFiles.length !== 2) {
  throw new Error('应当生成且仅生成一份脚本和一份样式。请检查 src/main.js 的 CSS 导入和资源加载器。');
}
for (const { imports } of Object.values(metafile.outputs)) {
  for (const item of imports) {
    if (item.external && !/^(data:|#)/i.test(item.path)) {
      throw new Error(`发现未内联的资源：${item.path}。请改为本地导入。`);
    }
  }
}

// 只消费约定的入口，不依赖任何游戏 UI 元素。替换回调用于保留 JS 中的 $&、$' 等字符串。
const entry = /<script\b[^>]*\bsrc\s*=\s*["'](?:\.\/|\/)?src\/main\.js["'][^>]*>\s*<\/script\s*>/gi;
if (source.match(entry)?.length !== 1 || !/<\/head\s*>/i.test(source) || !/<\/body\s*>/i.test(source)) {
  throw new Error('请检查 index.html 的 src/main.js 入口及 head、body 结束标签。');
}
const template = source.replace(entry, '');
if (/<(?:script|link|img|source|audio|video|iframe)\b[^>]*\b(?:src|href)\s*=\s*["'](?!data:|#)/i.test(template)) {
  throw new Error('入口 HTML 仍引用独立文件；请改用 data URL 或从 JS、CSS 中导入。');
}
const html = template
  .replace(/<\/head\s*>/i, () => `<style>${styles.replace(/<\/style/gi, '<\\/style')}</style>\n</head>`)
  .replace(/<\/body\s*>/i, () => `<!-- Three.js\n${license.trim()}\n-->\n<script>${program.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`);

// 校验和编译都通过后才替换成品，避免开发中途出错覆盖上一次成功构建。
await mkdir(target, { recursive: true });
const outputName = entries[mode]??'index.html';
const file = join(mode ? root : target, outputName);
const temp = join(dirname(file), `index.${process.pid}.${Date.now()}.tmp`);
await writeFile(temp, html, { encoding: 'utf8', flag: 'wx' });
try {
  await rename(temp, file);
} catch (error) {
  await rm(temp, { force: true });
  throw error;
}
console.log(`已生成离线单文件 ${mode ? outputName : 'dist/index.html'}（${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB）`);
