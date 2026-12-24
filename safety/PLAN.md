# Lamar Safety 3D — 开发清单

网页版 3D 校园 + 天气 + 灾害安全训练 demo。2026-12-23 开始。分支 `safety-3d`。

## 已定的决定(2026-12-23)

- 先做网页版(three.js,无构建步骤,ES modules + importmap,和 LamarCampusMap 一致);Quest 以后走 WebXR。
- 分支 `safety-3d`,用 git worktree 放在 `05_code/LamarCampusMap-safety3d/`(主目录 `LamarCampusMap/` 留给别的会话,不在那里 checkout)。代码在 `safety/` 子目录,地形、楼、树、路网、three.js 用仓库里现有的 `../data/`、`../js/`;`world.js`、`main.js` 从 walk 复制过来改。
- 本地看:在 `LamarCampusMap-safety3d/` 跑 `python -m http.server 8765`,打开 http://localhost:8765/safety/ 。
- Emory Virtual Campus 的代码没有许可证:读它学做法和参数量级,自己写,不原样拷贝(demo 公开在 GitHub Pages)。它的人物素材是 Rocketbox 衍生、按 MIT 发布,可以用,附 MIT 文本;但读这些文件的解码器是它自己的代码,所以人物从 Rocketbox 原始模型转 GLB。
- 场景 C 改成"户外运动遇雷暴 / 龙卷风警报"。场景不限于三个。
- 训练步骤以 Lamar EHS 应急程序、NFPA、NWS 为准,写来源,不编。

## 清单

### 1. 天气(本会话开始做)
1. [x] 天气状态表(云量、云底、雾、雨、风、阵风、闪电频率、曝光),状态之间平滑过渡;`sky.to(state, 秒)` 供场景脚本调用(`js/weather.js` 的 `STATES`;`weather.to(名, 秒)`)
2. [ ] 天空:按太阳高度的大气颜色,日出日落,夜空星星,月光(沿用旧 sky.js 的做法:颜色、日落、星星、月光方向光都有;还没有月亮圆盘和月相)
3. [x] 云层:随云量和风移动;雷暴云底低而暗
4. [x] 雨:随风倾斜,强度可调;地面溅点
5. [x] 闪电:天空闪光 + 闪电折线,照亮场景;雷声按距离延迟(WebAudio 合成)
6. [x] 雾和能见度
7. [x] 湿地面:变暗、积水反光、雨点涟漪
8. [x] 风:树摇幅度随风速和阵风
9. [x] 龙卷风/强风暴:绿灰色天空、远处漏斗云、碎片、冰雹(冰雹、漏斗云、碎片做了;漏斗云和碎片是示意,面板上注明)
10. [x] 环境声:雨、风、雷(合成,无外部素材)
11. [x] 天气面板和深链接 `?weather=&time=`(hash 和 query 都认 `weather=`、`time=`;旧链接 `cloudy` 自动当 `overcast`)
12. [ ] 季节和日期按 Beaumont

### 2. 人物
13. [x] Rocketbox 原始模型 → GLB(Blender,C02 或本机),选 10–20 个学生/教师(分支 avatars:16 个,见 `tools/people/README.md`)
14. [x] 骨骼动画:走、跑、站、蹲(低姿穿烟)、举手(16 个动作,`people.js` 的 `MOVES`;举手用 wave)
15. [x] 第一/第三人称控制器(`V` 切换,默认第三人称,存 `localStorage['lamarSafety.view']`)
16. [x] 自定义 avatar:体型、头、肤色、发色、衣服颜色,存本机(`avatar.html`;体型靠选人,不能单独调)
17. [ ] 可选:导入 VRM
18. [ ] NPC 人群:沿路网走,疏散时按出口和人流移动(沿路网走做了;疏散没做)

### 3. 室内
19. [ ] Cherry 楼层(用 C02 的室内平面):墙、门、楼梯、出口、教室、实验室
20. [ ] 室外进门到室内无缝
21. [ ] 消防设施点位:报警器、灭火器、出口标志、集合点(现场拍照核对)

### 4. 灾害系统
22. [ ] 火和烟:按房间/走廊扩散,烟层下降,能见度,报警声光
23. [ ] 洪水:基于激光雷达地形抬水面,一楼进水,断电
24. [ ] 强风:碎片、树枝断落、停电
25. [ ] 警报:LU Alert 手机推送样式、广播、室外警笛
26. [ ] 场景脚本引擎:时间线事件 + 按学员动作分支

### 5. 场景
27. [ ] A 上课时火警(Cherry 教室)
28. [ ] B 实验室遇突发洪水
29. [ ] C 户外运动遇雷暴 / 龙卷风警报
30. [ ] 候选:实验室化学品泄漏;楼内停电疏散;夏季户外中暑;冬季冰冻(参考 2021 年 2 月寒潮);附近化工厂事故就地避难(shelter-in-place)

### 6. 评估
31. [ ] 记录反应时间、路线、错误决定、到集合点用时,导出 CSV
32. [ ] 回放和复盘页;提示级别
33. [ ] 拿学生做研究前走 IRB

### 7. 测试发布
34. [ ] 真机 iPhone / Android / Quest 3S;性能预算

## 现状(2026-12-23 天气做完后)

- 页面能跑:`safety/index.html` 的 importmap、数据、`graph.js`/`geo.js`、返回 2D 地图的链接都改成从 `safety/` 往上一级取。
- 天气在 `safety/js/weather.js`,`main.js` 不再引 `../js/walk/sky.js`(walk 那边原样不动)。接口:`new Weather(scene, world, low, renderer)`;`set(hour)`、`update(t, eye, cam)`、`L`、`dir` 照旧;新加 `to(名, 秒)`、`strike(公里)`(场景脚本手动打一个雷)、`sound.toggle()`。
- 七档:clear、partly、overcast、fog、rain、storm、severe(面板上叫 Tornado warning)。面板有 Sound 开关,存在 localStorage。
- `world.js` 加了:积水 + 雨点涟漪(天空色当假反射)、墙面湿了变暗、树冠随风速和阵风倾斜摆动。新 uniform:`W.u.rain / wind / gust / windDir`。
- 地面湿度是慢变量:下雨约 1 分钟湿透,停雨约 10 分钟干;`to(名, 0)` 立即切换时直接按目标定。
- 测试:无头 Chrome(Playwright,`channel='chrome'`,`--use-angle=d3d11`)能用 GPU 渲染;截图脚本在会话 scratchpad,没进仓库。
- 已知不足:雨滴穿过树冠(只挡楼顶);夜里暴雨很黑,只能靠闪电看清;漏斗云在地面视角常被树挡,在 SW 方向(方位 225°)约 3 km;没做云影;声音没有按室内外区分。

## 现状(2026-12-23 人物接进场景后)

- avatars 分支(a5930e7)已合并进 safety-3d。人物代码 `safety/js/people.js`(avatars 分支原样),场景里的用法在新文件 `safety/js/crowd.js`:`Player`(玩家)、`Crowd`(人群)。`index.html` 的 importmap 加了 `three/addons/`。
- 玩家:外观读 `localStorage['lamarSafety.avatar']`;没选过就用第一个 Student,开场页显示"You: … (not chosen yet)",有链接去 `avatar.html`(那边加了回来的链接)。走路速度 = `person.speed('walk')`,Shift / 摇杆推满 = `person.speed('run')`,"Walk for me" 也用这两个速度(原来是 3.1 / 7.5 / 4.2 m/s,现在约 1.0 / 2.9)。动画按实际位移选 idle / walk / run,timeScale 按实际速度 ÷ clip 速度(0.55–1.25),人朝移动方向转。
- 第三人称镜头:在人身后 3.4 m(滚轮 1.6–9 m),比视线低头 0.2 rad;碰到楼或地面就拉近,拉近立刻、退回慢。飞行模式和第一人称下人隐藏。
- 人群:桌面 20 人、手机 8 人(`?crowd=N` 可改),从 8 / 4 个模型里随机挑(只用 Student 和 Faculty,不用消防、警察、泳装),衣服色相随机。沿 `graph.json` 的边从节点走到节点,不走车道(kind 2)和穿楼的边;靠路一侧偏 0.5–1.1 m,两向错开;路口偶尔停 3–9 s(站、看、看手机、咳嗽)。下雨/冰雹改 hurry,风 > 16 m/s(severe)改 run。离玩家 > 140 m 就挪到 60–125 m 外、尽量在身后。玩家挡在前方 1.6 m 内会停下等。45 m 外且不在画面里的不更新骨骼。
- 测试(无头 Chrome):玩家走 1.01 m/s(这个人的 clip 速度 1.012)、跑 2.88;雨天 14 人全部 hurry;桌面 1280×760 帧时间中位数 0.7 ms → 3.6 ms(0 人 vs 20 人,只看相对值);手机尺寸 390×844 截图看过。
- 已知不足:NPC 互相穿过、穿过玩家(只会停下等);NPC 不避树;路网没画的空地上没人;玩家下雨不打伞(没有道具);人物不受闪电闪光提亮;真机性能没测。

## 天气实现要点(读 Emory `src/sky/*.ts` 学到的做法,按这个思路自己写)

- 状态表:每种天气一行纯数字(云量 cover、昏暗 dark、云底高 base、雾 fog、雨 rain、冰雹 hail、风速 wind m/s、阵风 gust、闪电 strokes/分钟、绿色调 green、漏斗云 funnel、碎片 debris)。两个状态之间逐项线性插值;雾按对数插值(看起来均匀);雨、冰雹、闪电等云合拢后才开始,云散前先停。`to(name, 秒)` 给场景脚本用。
- 建议的档:clear、partly、overcast、rain、storm(雷暴)、severe(龙卷风警报:绿灰天、风约 20 m/s、冰雹、远处漏斗云、碎片)、fog。
- 雨:InstancedBufferGeometry,每个雨滴一个面片,位置全在顶点着色器里用 `gl_InstanceID` 的哈希算;以相机为中心的盒子循环摆放(近 14 m、中 40 m 两层);风吹的整体漂移在 CPU 上每帧累加成 uniform;雨丝长度 = (雨滴速度 − 相机速度) × 约 0.03 s;小于约 2 像素的按 2 像素画但调淡,否则闪烁;屋顶下不下雨:把楼的轮廓按"地面高 + 楼高"画进一张 2 m 分辨率的高度纹理,雨滴低于它就隐藏。
- 溅点:相机周围约 14 m 的小圆环,地面高度从地形取,楼内不出。
- 湿地面:湿度随下雨慢慢升、停雨后慢慢干;沥青和混凝土变暗,噪声做积水,积水里用天空颜色当假反射(没有环境贴图),雨点涟漪调制反射亮度;墙面湿了也略变暗。
- 风:树冠摇幅和整体弯曲随风速、阵风变化。
- 闪电:按每分钟次数的泊松过程触发;一次 1–4 次回击,每次亮度按约 50 ms 指数衰减;距离随机 0.7–9 km;闪电通道用中点位移折线 + 几条分叉,面向相机的细带,叠加混合;闪光同时提亮天空、环境光和雨滴;雷声按 距离 ÷ 343 m/s 延迟。
- 声音:WebAudio 合成,不用外部素材:雨 = 噪声高通;风 = 噪声带通随阵风调;雷 = 低通噪声长尾。AudioContext 要在用户第一次点击后启动。
- 漏斗云、碎片是示意,界面上要标出来。

## 进展

见文末日志,每次一行。

- 2026-12-23 建目录,写清单。
- 2026-12-23 修好 safety/ 的资源路径(importmap、data、graph/geo、返回链接),页面能跑。
- 2026-12-23 写 `js/weather.js` 替换旧 sky:状态表和过渡、云、雨和溅点、冰雹、碎片、湿地面和积水涟漪、风吹树、闪电和雷声、雾、severe(绿灰天、漏斗云示意)、合成环境声;面板加到七档 + 声音开关。七种天气、夜间、闪电、过渡都用无头 Chrome 截图看过。清单 1、3–11 打勾。
- 2026-12-23 用户同意后 push:safety-3d 合并 main(室内导航)后推到 origin/safety-3d 和 origin/main;在线版 https://vinkoyang.github.io/LamarCampusMap/safety/ ,手机尺寸截图看过。
- 2026-12-23 合并 avatars;玩家人物(第三人称、速度跟 clip)和沿路网走的人群接进 `safety/`,见上面"人物接进场景后"。
