# 圈地吞吞吞 · 3D 玩具城市

**直接玩：解压后双击 `dist/index.html`。** 也可以直接打开单独交付的 `圈地吞吞吞.html`，两者内容相同。Three.js、游戏代码、模型和字体均已内嵌。离线运行无需安装依赖，无账号或后端。

使用支持 WebGL 2 的新版 Chrome、Edge 或 Safari，开启硬件加速。推荐竖屏。不要直接双击项目根目录的 `index.html`，那是给开发服务器使用的源码入口。

## 手机上玩

可将独立 HTML 复制到手机，用支持执行本地网页脚本的浏览器打开。如果手机的文件预览器只显示静态画面，用以下方式在同一 Wi-Fi 内试玩：

1. 电脑安装 Node.js 20 或更高版本，解压项目，确保手机和电脑连接到同一个可信局域网。
2. Windows 双击 `手机试玩.cmd`。其他系统在项目目录运行 `node tools/serve.mjs --lan`。此方式不需要 `npm ci`。
3. 保持终端打开，在手机浏览器输入终端打印的局域网地址（不是 `127.0.0.1`）。如果有多个地址，选择与手机同一网段的地址。
4. 按 `Ctrl+C` 停止分享。这个可选的静态预览只分享打包后的游戏，不会列出目录或提供源码文件。重新构建后请重启预览。

## 第一圈怎么玩

点击「开始游戏」后，蓝色小怪兽会沿虚线示范第一圈。**在画面任意空白处按住拖动**即可随时接管。第一次改方向后，松手会一直前进，不会自动返航。试试先向上、再向右、向下，最后向左回到蓝色地块。电脑版也支持鼠标按住拖动、WASD 或方向键。右上角喇叭或 M 键切换音效。

- **圈地**：在蓝色范围内安全。到外面留下亮线，再进入蓝色范围时，线和围住的地块一起转为己方领地。可以覆盖敌地。未回家时自交不结算，也不会自杀。
- **攻防**：靠近对手时注意小地图和闪烁警告。谁的线被对手碰到，谁就出局。也可以抢走对手最后一块地。触碰地图边界会反弹。
- **成长**：按物品中心所在格判定归属。暂时吞不下的物品留在原地；升级时重新检查仍在己方领地内的物品。已吞掉的物品不能重复得分。
- **结算**：每局 150 秒，出局则提前结算。点击「再来一局」恢复四名角色、领地和全部物品。无局外养成。

| 解锁等级 | 新增可收集物品 | 累计经验 |
| --- | --- | ---: |
| Lv.1 | 苹果、饮料罐、纸箱 | 0 |
| Lv.2 | 自行车、长椅、垃圾桶 | 90 |
| Lv.3 | 树木、汽车、街边摊位 | 275 |
| Lv.4 | 小房屋、商铺 | 610 |

最高 Lv.8。等级提升会增大体型、略微提速并拉远镜头。三个 AI 和玩家共享一套运动、碰撞、占地与成长逻辑，AI 只规划转向目标。

## 源码开发与测试

在项目目录使用 Node.js 20+ 和 npm：

```sh
npm ci
npm test
npm run build
npm start
```

首次安装开发依赖需联网。`npm start` 默认只在本机提供源码预览：`http://127.0.0.1:4174/`。构建命令同时写入 `dist/index.html` 与项目上一级的 `圈地吞吞吞.html`。

浏览器回归需电脑已安装 Chrome。运行 `npm run check:browser` 测试离线加载、触摸、鼠标、键盘、静音、切线和重开。运行 `npm run check:browser -- --full` 额外验证完整 150 秒对局。截图保存在 `.qa/`。在试玩地址末尾加 `?stats=1` 后，可在控制台执行 `gameStats()` 读取状态和绘制量。

项目已包含三个字体子集，正常构建不需要 Python。只有更新中文字形时才需执行：

```sh
npm install --no-save --package-lock=false @fontsource/noto-sans-sc@6.0.0 @fontsource/zcool-kuaile@6.0.0 @fontsource/rubik@5.2.8
python -m pip install fonttools brotli
python tools/fonts.py
npm run build
```

## 小红书小工具

在本目录执行以下 PowerShell 命令。构建使用已有的 esbuild 和 Python 3.9+ 标准库，渲染发布素材和浏览器测试需要 Chrome。可以通过 `PYTHON` 和 `BROWSER_CHANNEL` 环境变量指定其他已安装的运行环境。

```powershell
$out = 'E:\小红书\圈地吞吞吞'
node tools/build.mjs --xhs $out
node tools/minitool-art.mjs $out
node tests/minitool.mjs "$out\preview"
$env:XHS_PREVIEW = "$out\preview"
$env:QA_DIR = "$out\测试截图"
node tests/browser.mjs --full
Remove-Item Env:XHS_PREVIEW,Env:QA_DIR
```

不传输出目录时，`npm run build:xhs`、`npm run art:xhs`、`npm run check:xhs` 均使用 `dist-xhs`。普通 `npm run build` 仍生成两份可独立打开的单文件。小工具版只把入口、两份经典脚本、样式表和三份字体放入 ZIP，保留原许可证。图标和封面由标题场景独立渲染，单独上传。

在[小红书创作服务平台](https://creator.xiaohongshu.com/new/red-app)的「小工具」中选择「休闲玩法」。已有作品更新时沿用原记录。按[平台规则](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/h5-zip)核验生成的 `圈地吞吞吞.zip`。只读取窗口信息避让菜单，未使用相册、摄像头、麦克风、位置、头像昵称、AI 或排行榜。应用保持单机运行。

测试覆盖静态首屏、缺失窗口接口、胶囊避让、后台暂停和 WebGL 上下文恢复。仍需支持 WebGL 2，初始化失败时页面提供重试。提交前用同一 ZIP 在创服模拟器及 Android、iOS 真机确认开局、滑动方向、回家吞物、音效、切后台、断线出局、超时和重开，并核对控制区没有被宿主菜单遮挡。桌面浏览器模拟不能替代真机测试。

## TapTap Play 竖屏 H5

```sh
node tools/build.mjs --taptap dist-taptap
node --test tests/*.test.js
node tests/taptap.mjs dist-taptap/game
```

上传目录为 `dist-taptap/game`，内含入口、脚本、样式和三个字体。广告位为本游戏的竖屏激励位。仅 TapTap 构建包含广告调用，普通浏览器没有宿主接口时保留免费重开。

首次启动累计前台时间达到 60 秒后，若轨迹被切断且仍有领地和剩余时间，玩家可以自愿看完一条广告复活。每局最多成功一次。复活后拖动或按方向键继续，继承分数、领地、等级、对手状态和剩余时间。占地全失或自然计时结束时不提供复活。

浏览器回归使用本机 Chrome 及模拟广告回调，不请求真实广告。真机自测时用 TapTap 扫开发版自测码，在首分钟后被对手切断轨迹，分别检查提前关闭、完整观看、再次断线及免费重开。发布前按实际广告能力核对隐私及联网声明。

## 项目结构

```text
dist/index.html         可直接打开的离线版
index.html              源码入口（使用本机开发预览）
src/main.js             页面生命周期、触控与 HUD
src/taptap/             前台计时、视频回调、断线复活和结算入口
src/game.js             60 Hz 局内与圈地判定
src/bot.js              共用规则的三名对手
src/town.js             分档物品配置、对称地形与成长配置
src/territory.js        256×256 归属网格、闭合前后两次外部洪水填充
src/ground.js           单批绘制的程序化街区与渐进铺地
src/world.js            正交镜头、可见实例合批、接触阴影与吸入动画
src/monster.js          球形怪兽、动态表情与四肢动画
src/feedback.js         标题、轨迹、连击、跳字、粒子与小地图
src/minis.js            11 种玩具物件的原创低多边形程序模型
src/audio.js            原创 Web Audio 短音音效
src/icons.js            辅助图标库
src/style.css           移动优先界面和响应式字体
tests/                  网格、碰撞、成长与整局测试
tools/                  离线单文件构建和启动工具
```

## 授权

Three.js 按 MIT 许可证发行。内嵌字体的版权和许可文件见 `LICENSE-FONT-*.txt`。
