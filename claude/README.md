# 第十二碑 · THE TWELFTH STELE

一部可以走进去的原创科幻预告片。

两分钟的预告片和可自由探索的 3D 游戏是同一个实时渲染的世界：观看时在任意镜头按下空格，摄影机就交到你手里；再按一次空格，回到电影。

**在线观看：** https://cecilpeng53.github.io/movies-and-game/claude/

## 故事

勘测员林望舒乘着陆器“长庚”降落在行星 TESSERA-9。荒原上立着十一座碑，各自刻着一个消失的文明。第十二座碑是一面空白的镜子。

## 操作

| 按键 | 作用 |
|---|---|
| 空格 | 电影 ⇄ 游戏 |
| ← → | 上一个 / 下一个镜头 |
| W A S D | 移动 |
| Shift | 加速 |
| R / C | 升 / 降（飞行时） |
| E | 交互 |
| M | 静音 |

点击画面锁定视角，或按住拖动。

## 这里没有视频文件

预告片不是一段录好的视频。27 个镜头由同一个 WebGL 引擎逐帧实时渲染，所以才能在任意一帧无缝切换成游戏。

- **电影** = 轨道上的摄影机 + 世界状态。世界状态是电影时间 `T` 的纯函数，见 [src/film.js](src/film.js)。
- **游戏** = 同一个世界，摄影机改由玩家控制，见 [src/game.js](src/game.js)。
- 画面全部由程序生成，没有贴图和模型文件；配乐和音效由 WebAudio 实时合成，见 [src/audio.js](src/audio.js)。

## 本地运行

需要 Node.js，无需安装依赖，也没有构建步骤。

```
node serve.mjs
```

然后打开 http://127.0.0.1:4173/ 。页面使用 ES 模块，不能直接双击 `index.html` 打开。

## 文件结构

| 文件 | 内容 |
|---|---|
| `index.html` | 页面、字幕、时间轴和界面 |
| `src/main.js` | 启动、主循环、电影与游戏的切换 |
| `src/film.js` | 分镜表、摄影机轨道、字幕 |
| `src/world.js` | 地形、碑、着陆器、浑天仪、风暴等全部场景 |
| `src/game.js` | 玩家控制、碰撞、交互 |
| `src/post.js` | 后期：雾、体积光、辉光、色调映射 |
| `src/shaders.js`, `src/noise.js` | 共用的着色器片段和噪声 |
| `src/audio.js` | 合成配乐与音效 |
| `vendor/` | three.js r160 |

## 许可

本项目以 [MIT 许可](../LICENSE)发布，欢迎参考、修改和二次创作。`vendor/` 中的 three.js 归其作者所有，许可见 [vendor/three.LICENSE.txt](vendor/three.LICENSE.txt)。

本项目由 Claude（Anthropic）协助生成。
