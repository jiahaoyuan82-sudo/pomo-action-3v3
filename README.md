# 泼墨行动 3v3

水墨加美漫风格的网页第一人称射击游戏。你带两名 AI 队友，对阵三名 AI 对手，先取 25 杀获胜，一局最长 7 分钟。单机游玩，不支持真人联机。

![选人界面](docs/menu.jpg)
![渡鸦：泼墨](docs/bomb.jpg)
![渡鸦：紫羽红点镜](docs/sight.jpg)
![飞廉：回风](docs/gust.jpg)
![灼华：花间幻客](docs/zhuohua.jpg)
![地图全景](docs/map.jpg)

## 运行

用新版 Chrome、Edge 或 Safari 打开网站即可。渲染库 three.js 已放在 `lib/`；若直接双击本地 `index.html`，会改用外网 CDN 加载，需要联网。

如果画面卡顿，先确认浏览器开启了硬件加速，再到游戏设置里把画质改为“流畅”。

## 操作

| 按键 | 作用 |
|---|---|
| WASD | 移动 |
| Shift / 空格 | 疾跑 / 跳跃 |
| 左键 | 开火 |
| 右键、中键或 F | 瞄准 |
| Q / E | 技能 |
| R | 换弹 |
| 3 / 1 | 切近战武器 / 换回枪（银隼） |
| Tab | 战绩 |
| M | 换一首配乐 |
| Esc | 暂停 |

手机上有触屏按键，画面固定横屏；竖着拿时会自动旋转 90 度。

手机操作都在“设置 → 手机操作”里：

- 陀螺仪瞄准：开镜时用、一直开启或关闭，灵敏度可调。iPhone 第一次使用会弹出授权。
- 按住开火键滑动可以同时瞄准；可加一个左侧开火键。
- 按键可以拖到任意位置，大小和浓淡可调。
- 自动开火、辅助瞄准、震动反馈可单独开关。

对局每两秒保存一次。误关页面后重新打开，可以在选人页点“继续上局”。

用 Edge 时，浏览器的“鼠标手势”会把按住右键拖动当成关闭标签页或后退，网页无权关闭它。需要在 `edge://settings/appearance/browserBehavior/mouseGestures` 关掉手势，或改用中键瞄准；步骤在游戏的“设置”里。

## 英雄

| 英雄 | 武器 | Q | E |
|---|---|---|---|
| 渡鸦 | 连发火铳 | 墨遁：疾冲 7 米，2 次充能，冷却 8 秒 | 泼墨：墨弹爆炸并减速 |
| 银隼 | 狙击长铳，近战短剑“隼翎” | 壁垒：升起石墙 7 秒 | 隼视：标记敌人 8 秒 |
| 赤龙 | 霰弹铳 | 圣辉：范围治疗，每秒恢复 20，持续 6 秒 | 龙啸：墨龙穿墙冲撞 |
| 飞廉 | 三连机弩 | 扶摇：腾空滑翔 | 回风：旋风聚拢敌人 |
| 灼华 | 油纸伞铳 | 落英：隐身 2.5 秒，开火现身 | 缤纷：8 片花刃追踪 20 米内被枪击中的敌人，伤害等量回血 |

名字的出处：

- 渡鸦：「一日方至，一日方出，皆载于乌」，《山海经·大荒东经》
- 银隼：「鴥彼飞隼，其飞戾天」，《诗经·小雅·采芑》
- 赤龙：「以丙丁杀赤龙于南方」，《墨子·贵义》
- 飞廉：「前望舒使先驱兮，后飞廉使奔属」，《楚辞·离骚》
- 灼华：「桃之夭夭，灼灼其华」，《诗经·周南·桃夭》；技能“落英”“缤纷”取自《楚辞·离骚》
- 扶摇出自《庄子·逍遥游》，回风取自《楚辞·九章·悲回风》

## 代码结构

`index.html` 由 `shell.html`、`fonts.css` 和 `src/` 拼接而成，请改源文件，不要直接改它。

| 文件 | 内容 |
|---|---|
| `shell.html` | 页面结构与界面样式 |
| `src/10-core.js` | 数学工具、噪声贴图、几何拼装 |
| `src/20-gfx.js` | 渲染管线与着色器 |
| `src/30-map.js` | 地图、碰撞、寻路 |
| `src/38-human-data.js` | 人体网格数据（由 `bake/bake_human.py` 生成） |
| `src/39-human.js` | 人体着装、头盔、须发 |
| `src/40-models.js` | 英雄与枪械模型、程序化动画 |
| `src/50-fx.js` | 墨迹特效、墨龙、石墙、墨隼 |
| `src/57-portraits.js` | 角色头像（由 `bake/bake_portraits.py` 生成） |
| `src/58-sound-data.js` | 音效数据（由 `bake/bake_sounds.py` 生成） |
| `src/60-audio.js` | 音效播放与配乐 |
| `music/` | 五首配乐 |
| `src/70-game.js` | 对局规则、武器、技能、AI、镜头 |
| `src/80-ui.js` | 界面与输入 |
| `src/83-touch.js` | 手机触控、陀螺仪、按键布局、界面缩放 |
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

重新生成人体或音效数据时，先准备原始素材并设置路径：

```bash
MAKEHUMAN_DATA=makehuman/makehuman/data python3 bake/bake_human.py
SOUND_DIR=node_modules/game-sound-effects/public/sounds python3 bake/bake_sounds.py
```

## 第三方资源

- [three.js](https://github.com/mrdoob/three.js) 0.170.0，MIT 许可
- 字体 Ma Shan Zheng（马善政毛笔楷书）与 Bangers，SIL Open Font License 1.1
- 人体基础网格与体型数据：[MakeHuman](https://github.com/makehumancommunity/makehuman)，CC0 1.0
- 音效素材：npm 包 [game-sound-effects](https://www.npmjs.com/package/game-sound-effects)（来自 Kenney、OpenGameArt、FSD50K），CC0 1.0，已混音处理
- 配乐，取自 FreePD 曲库的镜像 [0lhi/FreePD](https://github.com/0lhi/FreePD)，CC0 1.0，已统一响度并压缩：
  - Rulers of Our Lands、Black Knight：Rafael Krux
  - Bonfire、Blacksmith：Alexander Nakarada
  - Honor Bound：Bryan Teoh

## 复活规则

- 每队 9 处复活点，按离敌人的距离、敌人能否看见、最近阵亡位置和队友位置打分挑选。
- 复活后护体 3 秒（开火即解除）；复活不久又阵亡，下一次护体最多延长到 5 秒，位置也更远。
- 全队阵亡时一起复活；电脑角色不追进对方大本营。

## 渲染库

three.js 0.170.0（MIT）放在 `lib/`，优先从本站加载，失败时才改用外网 CDN。

## 联机（房间号）

- 菜单点“联机”→“创建房间”，把 6 位房间号或邀请链接发给朋友。最多 6 人，空位由电脑补上，可以中途加入。
- 玩家之间用 WebRTC 直连。公共 MQTT 服务（EMQX 上海节点和海外节点）只用来交换连接信息，内容用房间号加密。
- 房主的电脑结算血量、比分和电脑角色；移动、开枪在每个人自己的电脑上即时响应。房主退出，这局就结束。
- 没有中转服务器，两边网络都很严格时可能连不上。直连会让同房间的人能看到彼此的 IP 地址，只和认识的人玩。
- 代码在 `src/75-net.js`。
