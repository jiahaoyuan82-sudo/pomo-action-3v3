# 泼墨行动 3v3

水墨加美漫风格的网页第一人称射击游戏。你带两名 AI 队友，对阵三名 AI 对手，先取 25 杀获胜，一局最长 7 分钟。单机游玩，不支持真人联机。

![选人界面](docs/menu.jpg)
![战斗画面](docs/bomb.jpg)
![地图全景](docs/map.jpg)

## 运行

用新版 Chrome、Edge 或 Safari 直接打开 `index.html`。需要联网，因为渲染库 three.js 从公共 CDN 载入。

如果画面卡顿，先确认浏览器开启了硬件加速，再到游戏设置里把画质改为“流畅”。

## 操作

| 按键 | 作用 |
|---|---|
| WASD | 移动 |
| Shift / 空格 | 疾跑 / 跳跃 |
| 左键 / 右键 | 开火 / 瞄准 |
| Q / E | 技能 |
| R | 换弹 |
| Tab | 战绩 |
| Esc | 暂停 |

手机上有触屏按键，建议横屏。

## 英雄

| 英雄 | 武器 | Q | E |
|---|---|---|---|
| 渡鸦 | 连发火铳 | 墨遁：冲刺，2 次充能 | 泼墨：墨弹爆炸并减速 |
| 银隼 | 狙击长铳 | 壁垒：升起石墙 7 秒 | 隼视：透视敌人 |
| 赤龙 | 霰弹铳 | 圣辉：范围治疗 6 秒 | 龙啸：墨龙穿墙冲撞 |

## 代码结构

`index.html` 由 `shell.html`、`fonts.css` 和 `src/` 拼接而成，请改源文件，不要直接改它。

| 文件 | 内容 |
|---|---|
| `shell.html` | 页面结构与界面样式 |
| `src/10-core.js` | 数学工具、噪声贴图、几何拼装 |
| `src/20-gfx.js` | 渲染管线与着色器 |
| `src/30-map.js` | 地图、碰撞、寻路 |
| `src/40-models.js` | 英雄与枪械模型、程序化动画 |
| `src/50-fx.js` | 墨迹特效、墨龙、石墙、墨隼 |
| `src/60-audio.js` | 合成音效与配乐 |
| `src/70-game.js` | 对局规则、武器、技能、AI、镜头 |
| `src/80-ui.js` | 界面与输入 |
| `src/85-main.js` | 启动、选人舞台、主循环 |

修改后重新构建：

```bash
bash build.sh
```

如果新增了毛笔字体要显示的汉字，先更新字体子集：

```bash
npm install
pip install fonttools brotli
python3 fonts.py
bash build.sh
```

## 第三方资源

- [three.js](https://github.com/mrdoob/three.js) 0.170.0，MIT 许可
- 字体 Ma Shan Zheng（马善政毛笔楷书）与 Bangers，SIL Open Font License 1.1
