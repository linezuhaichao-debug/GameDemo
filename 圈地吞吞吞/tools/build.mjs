import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const miniTool = process.argv[2] === '--xhs';
const tapPlay = process.argv[2] === '--taptap';
const mobile = miniTool || tapPlay;
const licenses = [
  ['Three.js', 'node_modules/three/LICENSE'],
  ['ZCOOL KuaiLe', 'LICENSE-FONT-ZCOOL.txt'],
  ['Noto Sans SC', 'LICENSE-FONT-NOTO.txt'],
  ['Rubik', 'LICENSE-FONT-RUBIK.txt'],
];
const notices = await Promise.all(licenses.map(async ([name, file]) =>
  `${name}\n${await readFile(resolve(root, file), 'utf8')}`));

// 各目标共用游戏代码和许可声明。移动版字体随包分离，广告模块仅进 TapTap 构建。
const { outputFiles, metafile } = await build({
  absWorkingDir: root,
  define: { 'import.meta.tapPlay': String(tapPlay) },
  entryPoints: miniTool ? ['src/main.js','src/minitool/shell.js','src/minitool/style.css'] :
    ['src/main.js', tapPlay ? 'src/taptap/style.css' : 'src/style.css'],
  entryNames: '[name]',
  assetNames: 'fonts/[name]',
  outdir: 'dist',
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: mobile ? ['es2017', 'chrome61'] : 'es2020',
  charset: 'utf8',
  minify: true,
  legalComments: 'none',
  loader: { '.woff2': mobile ? 'file' : 'dataurl' },
  metafile: true,
});
const js = outputFiles.find(file => basename(file.path) === 'main.js');
const css = outputFiles.find(file => basename(file.path) === 'style.css');
if (!js || !css || outputFiles.length !== (miniTool ? 6 : tapPlay ? 5 : 2)) throw new Error('离线包文件数量或入口异常。');
if(js.text.includes('createRewardedVideoAd')!==tapPlay)throw Error('广告接口与目标平台不匹配');
for (const output of Object.values(metafile.outputs)) {
  for (const dep of output.imports) {
    if (mobile && dep.kind==='url-token' && Object.hasOwn(metafile.outputs,dep.path)) continue;
    if (!/^(data:|#)/i.test(dep.path)) throw new Error(`离线包仍引用外部资源：${dep.path}`);
  }
}
const inputs = new Set(Object.keys(metafile.inputs).map(file => file.replaceAll('\\', '/')));
for (const font of ['title', 'bold', 'numbers']) {
  const file = `src/fonts/${font}.woff2`;
  if (!inputs.has(file)) throw new Error(`样式表未引用字体：${file}`);
}

let html = await readFile(resolve(root, 'index.html'), 'utf8');
function inline(tag, content) {
  if (!tag.test(html)) throw new Error(`入口页缺少标签：${tag}`);
  // 必须使用回调，避免把打包代码中的 $&、$'、$$ 等解释成替换指令。
  html = html.replace(tag, () => content);
}
inline(/<script\s+type=["']importmap["']\s*>[\s\S]*?<\/script>/i,
  `<!-- Third-party licenses\n${notices.join('\n\n')}\n-->`);
if(tapPlay){
  const {writeTapPlay}=await import('./taptap.mjs');
  await writeTapPlay(root,resolve(process.argv[3]||'dist-taptap'),html,outputFiles);
} else if(miniTool){
  const {writeMiniTool}=await import('./minitool.mjs');
  const destination=resolve(process.argv[3]||'dist-xhs');
  await writeMiniTool(root,destination,html,outputFiles);
} else {
  inline(/<link\s+rel=["']stylesheet["']\s+href=["']\.\/src\/style\.css["']\s*\/?>/i,
    `<style>\n${css.text.replace(/<\/(style)/gi, '<\\/$1')}\n</style>`);
  inline(/<script\s+type=["']module["']\s+src=["']\.\/src\/main\.js["']\s*>\s*<\/script>/i,
    `<script>\n${js.text.replace(/<\/(script)/gi, '<\\/$1')}\n</script>`);

  const dist = resolve(root, 'dist/index.html');
  const standalone = resolve(root, '..', '圈地吞吞吞.html');
  await mkdir(dirname(dist), { recursive: true });
  await Promise.all([dist, standalone].map(file => writeFile(file, html, 'utf8')));
  console.log(`离线版已生成（${Math.ceil(Buffer.byteLength(html) / 1024)} KiB）：\n${dist}\n${standalone}`);
}
