import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,relative,resolve} from 'node:path';

/**
 * 只写出本次构建产生的文件。预览目录可能留有旧资源，压缩时始终使用明确的文件名。
 * @param {string} root 源码工程路径。
 * @param {string} destination 小工具交付目录。
 * @param {string} template 已附带第三方授权的 HTML。
 * @param {import('esbuild').OutputFile[]} outputs 构建器返回的脚本、样式与字体。
 * @returns {Promise<void>} 完成时得到可独立测试的目录和同内容的 ZIP。
 */
export async function writeMiniTool(root,destination,template,outputs) {
  const preview=resolve(destination,'preview');
  const html=template
    .replace('href="./src/style.css"','href="./style.css"')
    .replace('<script type="module" src="./src/main.js"></script>',
      '<script defer src="./shell.js"></script>\n  <script defer src="./main.js"></script>');
  if(/<script\b(?! defer src="\.\/)|\.\/src\/|importmap/i.test(html))throw new Error('小工具入口没有正确转换');
  const files=new Map([['index.html',html.replaceAll('\r\n','\n')]]);
  for(const file of outputs){
    const name=relative(resolve(root,'dist'),file.path).replaceAll('\\','/');
    if(!/^(?:main\.js|shell\.js|style\.css|fonts\/(?:bold|numbers|title)\.woff2)$/.test(name)){
      throw new Error('小工具构建出现意外资源 '+name);
    }
    files.set(name,file.contents);
  }
  if(files.size!==7)throw new Error('小工具构建资源缺失');
  for(const [name,content] of files){
    const path=resolve(preview,name);
    await mkdir(dirname(path),{recursive:true});
    await writeFile(path,content);
  }
  // 使用项目已有的 Python 环境和标准库，不向运行时或工程引入新的压缩依赖。
  execFileSync(process.env.PYTHON || (process.platform==='win32'?'python':'python3'),
    [resolve(root,'tools/zip_minitool.py'),preview,...files.keys()],{stdio:'inherit'});
}
