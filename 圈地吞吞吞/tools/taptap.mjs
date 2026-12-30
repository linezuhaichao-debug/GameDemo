import {mkdir,readdir,writeFile} from 'node:fs/promises';
import {relative,resolve} from 'node:path';

/**
 * 写出可直接交给 upload-h5-package 的目录。拒绝混入旧资源、符号链接或其他平台文件。
 * @param {string} root 源码工程的绝对路径。
 * @param {string} destination TapTap 交付目录，入口固定在它的 game 子目录下。
 * @param {string} template 含字体与 Three.js 许可声明的 HTML。
 * @param {import('esbuild').OutputFile[]} outputs 当前构建生成的 JS、CSS 和字体。
 * @returns {Promise<void>} 写入全部六个文件后完成。
 */
export async function writeTapPlay(root,destination,template,outputs) {
  const folder=resolve(destination,'game');
  const html=template.replace('href="./src/style.css"','href="./style.css"')
    .replace('<script type="module" src="./src/main.js"></script>','<script defer src="./main.js"></script>');
  if(/\.\/src\/|importmap/i.test(html)||!html.includes('defer src="./main.js"'))throw Error('TapTap 入口转换失败');
  const files=new Map([['index.html',html.replaceAll('\r\n','\n')]]);
  for(const file of outputs){
    const name=relative(resolve(root,'dist'),file.path).replaceAll('\\','/');
    if(!/^(?:main\.js|style\.css|fonts\/(?:bold|numbers|title)\.woff2)$/.test(name))throw Error('未知资源 '+name);
    files.set(name,file.contents);
  }
  if(files.size!==6)throw Error('TapTap 资源不完整');
  await mkdir(resolve(folder,'fonts'),{recursive:true});
  for(const dir of ['', 'fonts/']){
    for(const item of await readdir(resolve(folder,dir),{withFileTypes:true})){
      if(!dir&&item.isDirectory()&&item.name==='fonts')continue;
      if(!item.isFile()||!files.has(dir+item.name))throw Error('请使用独立输出目录，发现其他文件 '+dir+item.name);
    }
  }
  for(const [name,contents] of files){
    await writeFile(resolve(folder,name),contents);
  }
  console.log('TapTap Play 竖屏 H5 已构建',folder);
}
