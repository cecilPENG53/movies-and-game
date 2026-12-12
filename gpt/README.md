# 回声海 · ECHO TIDE

[在线体验](https://cecilpeng53.github.io/movies-and-game/gpt/) · [观看独立影片](./Echo-Tide.mp4) · [查看接管演示](./Switch-Demo.mp4) · [中文字幕](./Echo-Tide.zh.srt) · [工程源码](./src-project/src/)

地球失联第四十七年，七号探测器从冰海下收到一段求救录音。驾驶员把信号放慢八倍，认出了自己的声音。录音的发送时间却是明天。

《回声海》是一部两分钟的互动科幻短片。点击「播放预告片」，在任一镜头按 **空格**，就能从摄影机所在的位置接管探测器。电影暂停，海面和飞船继续运动。再按一次空格，画面会叠化回离开时的镜头，接着播放。

## 第一次飞行

1. 观影时按 **M**，选择「栖港」。镜头进入橙色灯带之间时，按 **空格** 接管。
2. 按住 **W** 靠近菱形标记，出现「读取录音」后按 **E**。按 **Q** 查找下一个信标。
3. 在栖港、低语阵列、沉城、潮汐井各收集一段录音，顺序不限。集齐后飞到归航环中心附近，按 **E** 发送警告。

也可以从首页选择「自由探索」。读过的录音会保留到刷新或关闭页面。探索任务不会改变电影的结局。

| 模式 | 操作 | 功能 |
| --- | --- | --- |
| 观影与飞行 | 空格 | 接管探测器或继续电影 |
| 观影与飞行 | M | 打开场景导航，观影时跳转镜头，飞行时快速前往目的地 |
| 通用 | H / Esc | 打开操作说明 / 关闭面板，无面板时 Esc 返回首页 |
| 观影 | P / ←、→ / C | 暂停或播放 / 后退或前进 5 秒 / 开关中文字幕 |
| 飞行 | 按住鼠标拖动或使用方向键 | 转向、俯仰 |
| 飞行 | W、S / A、D / R、F | 沿视线前进、后退 / 左右平移 / 升降 |
| 飞行 | 按住 Shift | 加速 |
| 飞行 | Q / E | 声呐定位 / 读取、重听录音或操作归航环 |
| 飞行 | 1 至 5 | 依次前往栖港、低语阵列、沉城、潮汐井、归航环附近 |

触屏可点「进入探索」和「继续电影」切换模式。用左侧摇杆移动，拖动画面转向，点按 ＋ 和 − 升降。

## 本地运行与文件

在仓库根目录运行下面的命令，然后用开启硬件加速、支持 WebGL 2 的浏览器访问 `http://127.0.0.1:8000/gpt/`。推荐桌面版 Chrome 或 Edge。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

发布版由 [index.html](./index.html) 和 [assets/](./assets/) 组成，两者需保持相邻。所有运行资源均随仓库提供，使用以 `./` 开头的相对路径。页面原生使用 JavaScript、WebGL 2、Canvas 和 Web Audio，无第三方浏览器运行库或 CDN 依赖。GitHub Pages 直接发布静态文件，观看时无需运行构建脚本。

| 文件 | 内容 |
| --- | --- |
| [index.html](./index.html) | 互动版入口，支持全部 27 个镜头的接管 |
| [assets/](./assets/) | 浏览器运行的脚本、样式、图标、六张贴图和混音。三维地形、着色器和字幕数据已装入脚本 |
| [Echo-Tide.mp4](./Echo-Tide.mp4) | 1080p、24 帧/秒的独立观影版，含画面内中文字幕和立体声，不提供交互 |
| [Switch-Demo.mp4](./Switch-Demo.mp4) | 约 20 秒的浏览器实录，演示接管、读取录音和回到电影 |
| [Echo-Tide.zh.srt](./Echo-Tide.zh.srt) | 独立中文字幕，供播放器或剪辑软件使用 |
| [src-project/](./src-project/) | 网页源码、素材、音画生成脚本和自动化测试 |

画面采用实时三维渲染，近看仍能辨认部分模型的几何棱角，未达到实拍级写实。五处地点位于同一片约 1.94 千米见方的可飞行海域。栖港通道可以穿行，其他建筑以外观为主。地形和主要结构采用简化碰撞，装饰件和远处飞船没有逐件碰撞。行星和星环是天空背景。网页会在帧率持续偏低时降低渲染分辨率，手机和低性能显卡上的画质与流畅度可能有差异。设备无法运行 WebGL 2 时，可直接观看独立影片。

## 从源码重建

在 [src-project/](./src-project/) 目录中执行以下命令。重建网页只需 Python 3 标准库，已用 Python 3.13 验证。

```powershell
python publish.py
```

[publish.py](./src-project/publish.py) 会重新生成上一级的 `index.html` 与 `assets/`，不处理独立视频。要生成便于单独分享的离线文件，可另运行 `python src/build.py`，双击输出的 `src-project/Echo-Tide.html`。[template.html](./src-project/src/template.html) 是构建模板，需由脚本填入样式、着色器、音频和逻辑。

- [film.js](./src-project/src/film.js) 定义分镜、摄影机路径和字幕绘制。[game.js](./src-project/src/game.js) 与 [app.js](./src-project/src/app.js) 处理飞行、信标、音频及模式切换。
- [engine.js](./src-project/src/engine.js)、[model.js](./src-project/src/model.js)、[sites.js](./src-project/src/sites.js) 和 GLSL 文件负责场景、几何体和渲染。
- [地形数据](./src-project/src/terrain.bin)、[材质贴图](./src-project/src/materials/)、[混音](./src-project/src/track.mp3) 和 [字幕时间表](./src-project/src/subs.json) 均已备好。[分句语音](./src-project/src/voices/) 用于重新混音。

### 可选的素材重建、视频导出与检查

以下命令同样从 `src-project/` 执行。请先安装桌面版 Google Chrome，并确保命令行可以调用 FFmpeg 和 FFprobe。FFmpeg 需支持 libx264、AAC 和 MP3 编码。重新生成素材会覆盖工程内相应文件，修改前请留存原件。

```powershell
python -m pip install numpy scipy playwright
python src/terrain.py
python src/score.py
python src/build.py
python src/export.py
```

[score.py](./src-project/src/score.py) 会生成导出所需的 `work/soundtrack.wav`，并更新网页混音和字幕时间表。[export.py](./src-project/src/export.py) 通过本机回环地址接收 Chrome 渲染的 2,880 帧，再合成 `Echo-Tide.mp4`。脚本会复用 `work/final-frames/` 中已有的帧。更改镜头或画面后，请先将旧帧目录另行保存，再重新导出。仓库中的独立影片经过额外压缩，本地导出文件通常更大。

| 可选命令 | 用途 |
| --- | --- |
| `python src/demo.py` | 录制网页操作与声音，生成 `Switch-Demo.mp4` |
| `python src/qa.py` | 检查播放、接管、收集任务与界面，保存截图 |
| `python src/offline.py` | 在离线浏览器中播放全片，检查镜头覆盖、网络请求与错误 |
| `python src/verify.py` | 检查镜头切换与连续飞行路线，并用 FFprobe 检查已导出的 `src-project/Echo-Tide.mp4` |

脚本会按需创建 `checks/` 和 `work/`。视频导出和浏览器测试需要可用的 WebGL 2 环境。

## 素材、第三方工具与许可

故事、镜头、场景几何、界面和交互为本项目制作。配乐与环境声由程序合成。岩壁使用 Dimitrios Savva 的 [Rock Face 04](https://polyhaven.com/a/rock_face_04)，金属表面使用 Rob Tuytel 的 [Metal Plate 02](https://polyhaven.com/a/metal_plate_02)。两套材质均采用 [Poly Haven 的 CC0 许可](https://polyhaven.com/license)。

普通话对白通过 [edge-tts](https://github.com/rany2/edge-tts) 调用微软在线语音服务合成，使用晓晓、云希和晓伊三种声音。已有语音可离线混音。如需重新合成对白，先安装 `edge-tts`，再联网运行 [dialogue.py](./src-project/src/dialogue.py)。脚本会跳过大于 1,000 字节的已有音频，修改台词后应先移走对应编号的旧文件。客户端软件的许可不代表合成语音的使用授权，项目资料未附单独的语音授权声明。

下列许可对应开发与导出工具。工程未捆绑这些工具的安装包。

| 工具 | 用途与许可 |
| --- | --- |
| [Python](https://docs.python.org/3/license.html) | 构建脚本，PSF License 2 |
| [NumPy](https://numpy.org/doc/stable/license.html) 与 [SciPy](https://github.com/scipy/scipy/blob/main/LICENSE.txt) | 生成地形和音频，主体代码采用 BSD 三条款许可，随包组件另有许可 |
| [Playwright for Python](https://github.com/microsoft/playwright-python) | 自动化操作已安装的 Google Chrome，Playwright 采用 Apache-2.0 |
| [FFmpeg 与 FFprobe](https://www.ffmpeg.org/legal.html) | 音视频编码与校验，许可取决于编译选项。本次核对的 FFmpeg 构建启用了 GPL 和 version3，报告为 GPL-3.0-or-later |
| [edge-tts](https://pypi.org/project/edge-tts/) | 语音客户端，本次核对的 7.4.1 版软件包声明为 `LGPL-3.0-only AND MIT` |

项目代码沿用仓库根目录的 MIT 许可。上述材质、工具和服务的许可分别适用。
