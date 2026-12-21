# 电帕游戏 · DENPA GAMES

**汇聚同频，于此共振**

[访问官网](https://novain1102.github.io/denpa-games/) · [首页动效](preview/home.mp4) · [试玩录像](preview/relay.mp4) · [《月下接力》试听](preview/theme.mp3)

![月下双塔](preview/home.png)

一座月下的山城，一只用鼓机按键打节拍的小猫。点击「发送信号」让两座电塔彼此回应。首页支持中英文、声音开关和全屏，尊重浏览器的减弱动态设置。

## 本地运行与维护

直接在浏览器打开 `docs/index.html`，或从仓库根目录运行 `python -m http.server 8080 --directory docs`，打开 [本地页面](http://localhost:8080/)。官网使用原生 HTML、CSS、Canvas 和 Web Audio，无需构建或外部服务。

| 位置 | 维护内容 |
| --- | --- |
| `docs/index.html`、`docs/index.css` | 页面结构、排版、响应式布局、夜色与灯光 |
| `docs/signal.js`、`docs/valley.js` | 双语文案、标志动画、首页山城和月光 |
| `docs/relay.js`、`docs/horizon.js` | 隐藏小游戏、星能轨迹、飞行物理与滚动景深 |
| `docs/sound.js` | 配乐、鼓机合成、游戏反馈和 Drop 节拍 |
| `assets/` | 猫、字标、透明图、组合标、标志音与动效的原始分件 |
| `preview/` | 官网截图、录像和配乐试听。录像为浏览器画面与按游玩事件重演的音轨合成 |
| `offline/denpa.html` | 可独立打开的离线页面 |
| `scripts/` | 离线页打包、字体生成 |

页面资源在 `docs/` 中使用相对路径。修改源码后运行 `node scripts/offline.mjs` 更新离线文件。需要重制界面字体时，先安装 Python 的 `fonttools` 和 `brotli`，再运行 `python scripts/font.py`。字体源字形来自品牌矢量字标与专门绘制的数字、符号。中文使用设备系统字体。

## 电波接力

<details>
<summary>展开查看隐藏入口和操作</summary>

同一页面内完整播放三次信号。中途停止不计次数。第三次结束后自动起飞，轻点或按空格即可接手。P 暂停，Esc 返回首页。手机也可用右上角按钮。

- 每座塔相隔 100 米，最远距离保存在当前浏览器。撞鸟或坠落会消耗一格电，漏星不扣电。
- 星光在尾部储存，最多六颗。护盾把它们变成绕身运行的小卫星。被撞到的卫星会消耗一颗星，把乌鸦弹向月亮。
- 自动飞行基础两秒，每颗星增加一秒。磁场吸星，助推器加速，补给恢复电量或星能。
- 手动飞行时攒满六颗星，长按屏幕或空格约三分之一秒。八拍 Drop 会跟下一小节对齐，随后减速交还操作。

</details>

## 发布

GitHub Pages 读取 `main` 分支的 `/docs`。合并前检查桌面和手机、三次完整播放、暂停恢复、语言和静音记忆。确认预览与源码版本一致，更新后检查线上页面。配置自有域名时在 Pages 设置中添加目标域名，按提示设置 DNS 和 HTTPS。

站点没有分析脚本或远程计分服务。音频由用户操作启动。作品及品牌素材归电帕游戏所有。
