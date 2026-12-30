# LamarCampusMap

开发者:Wenhao Yang

Lamar University 校园步行导航网页 app(PWA)。手机浏览器直接打开,可"添加到主屏幕"像 app 一样用;不需要安装,iPhone 和 Android 都能用。

线上地址(发布后):https://vinkoyang.github.io/LamarCampusMap/

## 功能(v2,2026-12-23)

- 校园 3D 地图:96 栋校内建筑按类别上色,55 栋有名字;停车场、餐饮、公交站等 16 个地点。
- 搜索(建筑名、别名、楼号)和分类浏览(Academic / Engineering / Student life / Housing / Athletics / Parking / Food)。
- 步行路线:任意两点之间,给出时间、距离和逐步转向提示;可以改起点(比如从停车场出发)。
- 经停点(2026-12-23):路线预览里点 "Add a stop" 加最多 5 个经停点,可以上移、删除;每段单独算,下一段从上一段到达的那扇门出发。导航中走到经停点会播报 "Stop 1, …" 并接着给下一段的方向;偏离路线重算时只经过还没到的经停点。
- 360 全景照片(2026-12-23):地图上青色 "360" 圆点,楼卡片里的 "360° photos";点开全屏看,手指拖动或双指缩放环顾,"Move phone to look" 用陀螺仪跟着手机转;底部显示当前朝向。深链接 `#pano=<id>`。2026-12-24 起有 50 个室外点。
- 实时导航:GPS 跟随、顶部路牌式转向提示、语音播报、偏离 22 m 以上自动重算、到达判断、导航时屏幕常亮。
- AR 指引:后摄像头画面上叠一个贴地箭头,指向前方约 15 m 的路线点;目的地在视野内时显示一个标签和距离。用手机罗盘,不需要 WebXR。
- 无障碍选项:"Avoid stairs and unpaved shortcuts" 只走已画的路,避开台阶和草地直穿。
- 不在校园的访客:路线从 Visitor Center 起算,"Preview walk" 在地图上演示走一遍(约 90 秒)。
- 深链接:`#b=<建筑id>` 打开某栋楼,`#to=<id>` 直接出路线,`#to=<id>&from=<id>` 指定起点,`&via=<id>,<id>` 加经停点。可以做成二维码贴在楼门口或迎新材料上。
- 离线:打开过一次后,app 本体和校园数据会缓存;看过的地图瓦片也会缓存。
- 画路模式 `?edit=1`:见下文。
- 室内导航(2026-12-23,Cherry Engineering 一、二层):楼层图叠在地图上,右侧切楼层;房间号搜索直接定位到房间;去房间的路线先走到最合适的那扇门,再接室内分步提示(走廊、左右转、楼梯或电梯、房间在左还是右)。两头都在楼里时只出室内路线。见下文「室内导航」。
- 罗盘测试 `?compass=1`:箭头固定指向北,屏幕显示算出的朝向度数,和手机自带指南针 app 对照。不用在校园。

## 3D 校园 `walk.html`(2026-12-23 起)

在浏览器里走 Lamar 校园,第三人称(看着自己的角色)和第一人称随时切换。做法参考 [Emory Virtual Campus](https://github.com/alanhuang116/emory-virtual-campus)(three.js、静态网页、激光雷达 + OSM + 航拍)。那个仓库没有许可证,所以只参考思路,代码和素材都没有用它的。

- 操作:WASD 走(连按两次 W 一直走),Shift 跑,C 慢走,空格跳;拖动或点一下画面转视角;V 切换第三 / 第一人称,滚轮拉远近;E 和附近的东西互动;Q 动作;M 大地图;T 时间、季节、天气;P 拍照模式(相机自由移动);F 飞行;N 楼名;G 结束路线或游戏;J 校园手册(参观路线、任务、收集);H 操作说明;Esc 菜单。手机:左拇指走,右拇指看;摇杆推到上方的锁再松手就一直跑,点左侧停。
- 能做的事:选 22 个角色之一;和行人聊天、问路、问楼;坐长椅或草地;骑车(11 个车架);坐校车或 ZIP 公交(站牌处可以叫车);在 Quad 玩飞盘;走近打太极、跳舞、传球、打棒球的人可以加入(`joinin.js`),有 4 个任务专门带人过去;官方 11 站参观路线(到站有介绍)和四条推荐路线,或从任意一处开始自由探索;走近楼会自动弹出楼牌;八种天气、连续的四季、一键晚霞。界面只用英文。13 个任务、20 只藏起来的红雀;Setzer、Cherry 和 Boomtown 四间屋子可以进去(门开着,从外面看得见里面;室内的小地图是平面图);走近一群人能听到交谈(浏览器自带语音,可关)。
- 路线:和 2D 地图同一套路网,地上画红点,"Walk for me" 自动走。
- 深链接:`walk.html#at=<id>`、`#to=<id>&from=<id>&via=<id>,<id>`,可加 `&time=17.5&weather=clear|partly|high|overcast|fog|drizzle|rain|snow&season=spring|summer|autumn|winter`;`#xy=<东>,<北>,<朝向>` 从任意一点开始;`#scene=sunset|mist|rain|snow` 直接进一个场景。2D 地图的楼卡片和路线预览里有 "3D walk" 按钮。
- 魔球(orbs-1,`js/walk/orbs.js`):53 个 360 实拍点(室外 50,Cherry 室内 3)。走进球里切到照片,视线方向不变;Esc、E 或 W 出来;照片里按住 C 和 3D 叠着看。离得近的三对点(029/028、058/057、060/061)只显示前一个,另一个在照片里用箭头跳。深链接 `walk.html#pano=022`。小图 60 m 内加载、90 m 外释放;大图 6 m 内预加载,最多留 2 张,低画质(手机默认)缩到 2048。电脑上普通版显示后再在后台换成 8000×4000 的高清版(`data/panos/hd/`,每张 1–7 MB,分 16 条上传,免得画面卡住),只有正在看的那张有,离开就释放;手机、`?low`、内存不足 8 GB 和省流量模式不下高清版,service worker 也不缓存它。照片直接画到屏幕上,不经过灯光、雾和色调映射。
  - 数据:`python tools/build_panos.py "<.../04_data/field_2026-12-24/C_360>"` 生成 `data/walk/panos.json`、`data/panos.json`,并把图片拷到 `data/panos/`(普通版和小图约 80 MB,高清版约 220 MB)。
  - 位置来自照片和 GPS 推算,大多准到 5 m。球不挪;离球 2.6 m 内的树(`trees.js`)和 1.15 m 内的步道柱(`covered.js`)让开。
  - 推送前必须逐张检查 53 张照片里的人脸和车牌,还没做。
- 按照片修模型(orbs-2,2026-12-24):
  - 魔球位置写在 `tools/build_panos.py` 的 `FIX`(45 个室外点按楼顶线或柱脚方位重算)和 `TURN`(028、029 朝向补 15°、25°)。011、015、021、025、030 沿用 GPS;017、018、030、034 被树挡,误差可能较大。
  - 图书馆前的长廊已拆。那一带只按照片做,**不要再参考地图或航拍**;长廊数据在 `tools/build_covered.py` 的 `today()` 里改。
  - Setzer 正面、小院、坡道:`covered.js` 的 `SZ`(平面图坐标到校园坐标)、`SETZER` 和 `entrance`;广场、路灯、标牌:`campus.js` 的 `library()`、`setzer()`、`nameSigns()`;Archer 长廊和门:`covered.js` 的 `physics()`。没写来源的尺寸是看照片估的。
  - Setzer 正门(2026-12-25 重做):平面图最东边那条线(像素 1446)是平台边,不是外墙;砖立面在 1404,真正的门在 1352,中间是有顶的室外门廊。魔球 022 按台阶、立面、两组门的距离重算,离平台边 4.9 m。二楼、屋檐、南侧弧墙的高度从 022 量;书店前墙和小院照平面图。平面图存 `04_data/setzer_floorplan_2024-11/`。
  - Setzer 西门实际凹进楼里约 11 m,模型的门还在外墙上,门廊和 028、029 按模型的门摆。
  - Cherry 室内:`tools/build_inside.py`、`cherry.js`、`atrium.js`、`stairs.js`。
- 图片版:`walk.html?pictures`,12 处 360 度全景,不加载 3D。没有 WebGL 2 或 import map 的设备自动用它。全景在 `img/walk/pano-*.webp`,从 3D 校园里渲染,建筑外观大改后要重做。`?high` 强制高画质,`?low` 强制低画质。
- 画质:触屏设备自动用轻量版;`?low` / `?high` 强制;`?debug` 在控制台给 `dbg`。

**哪些是测量的:** 地形、楼高、屋顶坡度、树的位置/高度/冠幅来自 USGS 激光雷达(TX Statewide D24;校园最北约 440 m 新版没覆盖,用 2016 年 Neches);地面颜色来自 2024-10-17 NAIP 航拍;楼的轮廓来自 OSM。Cardinal Village III–V 的内院 OSM 画成实心,按激光雷达挖开。92 个 OSM 没有的建筑体由激光雷达补出(多数在校外,没有名字)。其中 Science & Technology(20 号)靠校园地图标签命名,标签和楼中心差约 23 m。

停车场范围、停着的车(3,563 辆)的位置和颜色来自同一张航拍,车位线按航拍里车的排列推算。

**哪些不是:** 外墙是对着照片用眼睛做的,不是测量;Gray Library(按翻新后的玻璃外墙)、Setzer、Cherry、Montagne、Reaud、Science & Technology 单独做过,其余按类型套。长椅、路灯、应急电话、车架、行人、行驶的车、校车和它的路线都是虚构的示意。第三版另外这些也是示意:停车牌、消防栓、旗杆的位置;Lamar 旗的样子;每棵树是常绿还是落叶;动物;人流和车流随时间变化的曲线(没有实测数据,也没有对照课表);ZIP 公交在校园里的走向和 7 站中的 6 站(7 路 South Park 到 Lamar 来自 lamar.edu 国际学生页,第一站来自 OSM);坡道、扶手和长廊柱距。龙卷风天气和警报声是演示,屏幕上有提示。月亮位置固定;太阳高度按校园经纬度计算。

台阶级数按激光雷达高差推算(米):图书馆南门 6.16 / 5.75、北门 6.42 / 6.19,Reaud 5.71 / 5.40,Science & Technology 5.55 / 5.45 / 5.38。Setzer 的激光雷达早于改建,级数是按照片数的。长廊(45 段)的位置来自激光雷达。MLK 两座天桥的走向来自 OSM,高度和坡道是估的。2026-12-24 对照校方 26–27 年地图和 2024 航拍去掉了 Custodial Services、Human Resources Annex、5 个猜的轮廓和 2 个看台。

第三版新增的示意内容:出入杆、花坛、垃圾桶、电线杆的位置;飞机航线;各楼熄灯时间;任务剧情和人物对话;小镇屋内尺寸和摆设;Setzer 室内的层高、整个二楼、家具、指示牌、三家餐台谁在哪个位置(一楼的墙、房间、楼梯、门照校方 2024 年 11 月董事会会议用的一楼平面图,和外轮廓配准,中位误差 0.4 m);Reaud、食堂、Welcome Center、Setzer 照片没拍到的几面。半身像只是大致像。

V0.16 新增的示意内容:Cherry 六座折叠楼梯的宽度、级数、栏杆和二楼接口(位置照平面图);教室门框;室内灯位;斑马线旁黄色标志的位置和闪光;候车亭(样子照 Wikimedia Commons 的 File:LUBusStopRolfeChristopher.jpg,CC BY-SA 3.0,只参考不使用;放在哪几站、海报内容、简化的红雀是示意);瑜伽和健身的地点;转向灯、刹车和夜间车流量;球场灯开到几点。`tools/mend_walks.py` 接上航拍里被树挡断的步行道(约 200 处小连接是推断),已经跑过,重跑前先还原 ground.webp 和 surface.webp。行人说的课名来自 Lamar 2022–2023 课程目录(不是最新一年),活动来自 lamar.edu 的活动页,网址写在 `js/walk/studies.js`;他们的评论是虚构的。

V0.17 新增的示意内容:雪地车辙和旧脚印的位置(车道和步道来自地图,哪里压过、踩过是随机的);服务台、餐台、店主的对话;员工 polo 的样式(LU 标志照用户给的图);Setzer 西门廊外侧两根柱子的位置(为了让开门口移动过)。

**两个应用:** `walk.html` 是给人看的虚拟校园,没有雷暴、龙卷风、警报和演练;恶劣天气和安全培训在 `safety/`(`safety/index.html`),互不引用代码,虚拟校园里也没有指向它的入口。旧链接 `weather=storm|severe|tornado` 在虚拟校园里当作下雨。

版本:现在都是测试版,每次更新叫 V0.n,内容写在 `js/walk/versions.js`(菜单里的 What changed 页),提交打标签 `v0.n`。V0.15 就是 `v3-cp15`。

几个 AI 同时改时的版本号:
- `V0.n` 只在合进 main 时才定,取 `origin/main` 上最新号加 1。先 `git fetch`,再看 `git show origin/main:js/walk/versions.js`。
- 分支里用自己的名字编号,如 `orbs-1`、`interiors-3`、`safety-2`。`versions.js` 第一行、`sw.js` 的 `VERSION`(`orbs-1-日期`)、git 标签都用它,不用 `V0.n`。
- 合并时把分支的几条并成一条 `V0.n`,`sw.js` 的 `VERSION` 改成 `v0.n-日期`,标签打 `v0.n`。
- main 上已有的条目和标签不改、不重用。

重新生成(原始数据约 330 MB,不进仓库):

```
pip install laspy lazrs numpy scipy rasterio pyproj shapely pillow
python tools/fetch_lidar.py <文件夹>
python tools/fetch_naip.py https://naipeuwest.blob.core.windows.net/naip/v002/tx/2024/tx_060cm_2024/30094/m_3009464_sw_15_060_20241017.tif naip.tif
python tools/clip_lidar.py <文件夹>/a945225.laz a945225.npz      (四个文件各跑一次)
python tools/build_walk.py ../../04_data/osm_raw_2026-12-22.json naip.tif a945225.npz a960225.npz a960240.npz b3963240.npz
python tools/build_streets.py ../../04_data/osm_raw_2026-12-22.json naip.tif      (约 3 分钟:路面、停车场、标线、车)
```

注意:仓库里的 ground.webp 和 surface.webp 已经是 build_streets 处理过的,重跑前要先用 build_walk 重新生成这两张。人物由 `tools/build_people.py` 和 `tools/build_people_textures.py` 从 Microsoft Rocketbox 转换(MIT,许可证在 `data/walk/people/LICENSE.txt`)。后加的 41 人用 `tools/add_people.py` 并入,在 `people.json` 里标 `extra`:访客都能选;其中 17 个像学生的也走在路上(`people.js` 的 `outdoors()`,手机每次随机取 22 种形象);改了人物要用 `tools/portraits.js` 重做头像图。健身、瑜伽、草坪活动(`scenes.js`)、见面握手击掌(`crowd.js`)等动作来自 CMU 动作捕捉库(免费使用),由 `tools/build_moves.py` 转成 `moves.bin`,走近时才下载。玩家自己的动作(招手、欢呼、鼓掌、指、跳舞、坐草地、跳)是另一份全身动作:`python tools/build_moves.py BVH目录 mine` 生成 `mine.bin`,由 `mymoves.js` 播放并平滑衔接;走和跑仍是 Rocketbox 的。自拍库里没有,是取别人拍摄时的身体加代码摆的手臂。室内指路在 `indoorway.js`,直接用楼层平面图的格子找路。

素材来源(都是 CC0):车模按美国常见车型自建,校车和 ZIP 公交也是自建;草、树皮、树叶枝条、消防栓来自 Poly Haven(树的主干和枝条由 `tools/build_trees.py` 在 Blender 里长出来);单车自建。


文件:`walk.html`、`css/walk.css`、`js/walk/`(main 交互、world 场景、weather 天气和光(基础在 skybase,2026-12-24 起和安全应用各用各的)、surface 脚下的铺装和平台高度、lighter 减少绘制量、skypanel 天气面板、trees 树、bikes 单车、buildings 和 looks 外墙、covered 长廊、solid 碰撞和台阶、nature 草木落叶动物、fixtures 路灯旗杆停车牌消防栓、vehicles 车模、kit 共用零件、streets 路面和车、people 人物、crowd 行人、traffic 车流和校车、props 长椅路灯单车、sound 声音(鸟、脚步、界面、人群是录音或模型算的,在 `data/sound/`;天气、车、飞机实时合成)、credits 致谢页、fingers 手机多指、loadsize 加载进度的文件大小(由工具写)、once 用完就放掉的数据、post 画面处理、i18n 中英文、bridges 桥和高速、fields 球场、campus 标志牌灯光池塘、halls 校长楼食堂 Welcome Center、gladys 石油小镇、rooms 室内、interiors 室内登记、cherry 和 setzer 两栋室内、stairs 折叠楼梯、inside 从门外看室内、window 从室内看校园、plan 室内小地图、crossings 斑马线和标志、carlights 车灯、shelters 候车亭、active 瑜伽和健身、studies 课程和活动、versions 版本、planes 飞机、guide 介绍和 11 站、quests 任务内容、game 任务和手册、outfit 服装配饰、hear 旁听交谈)、`js/vendor/`(three.js 0.188,MIT)、`data/walk/`(约 20 MB)。

## 交接:分支 `walk-3d-orbs`(2026-12-25)

开发说明以项目文件夹里的 `01_plan/2026-12-24 全景魔球与实景对齐开发说明.md` 为准。下面「做完的」是 orbs-3(已并入 main 的 V0.22);7 个点照照片重对是 orbs-4;A 级其余部分是 orbs-5;回归检查和候车亭标志是 orbs-6;这些都在 V0.26 里。

**V0.38:real-sounds、birds-map、feet-ground、quality-levels、doors-fit、less-grey(2026-12-30)**

- 画面:对比度加两档,太阳强、天光弱,浅色水泥和沙地压暗;都在 `js/walk/tone.js`,`?contrast=3` 可以试别的档。脚下有柔和暗影(`footshade.js`)。
- 人物:脚贴地面、坡面和台阶,上楼梯一步一级、跑时一步两级。新模块:`treads.js`、`soles.js`、`footing.js`、`floors.js`。
- 门:Cherry 四扇门和 Setzer 西边两扇门落回外墙。`tools/perf/doorfit.js` 量 47 扇门;`tools/build_inside.py` 要用 shapely 2.2.0(GEOS 3.14.1)才能生成一样的文件。
- 声音:汽车换成录音,只响最近两辆;鸟在真实的树上叫,有远近和左右。
- 流畅:着色器和室内分开准备,iPhone 16 Pro 第五次测速停 1 次、386 毫秒。平面图提前描好放在 `data/walk/plans/`,改了墙、门、家具、楼梯后重跑 `node tools/plans.mjs`。
- 查过:三套回归(魔球 53/53、门 47/47、路线 10/10)、触摸、地图、门口亮度;图书馆前 588 MB(上限 600)。
- 没做完:上楼梯时左右走动作怪;说话声没有远近;Cherry 几扇门的真实位置要去校园看。

**V0.37:phone-memory、touch-fixes、credits-page、real-sounds(2026-12-28)**

- 手机省内存:图书馆前从 836 MB 到约 570 MB(电脑上按手机尺寸量)。iPhone 16 Pro 上走 5 分钟没有闪退。
- 手机:跑步时能同时点跳跃等按钮;双指不再放大网页;入口按钮显示加载进度;断网后自己接着加载。
- 门:不画室内时门里是透光,走近才画真室内,不再是黑的。
- 声音:鸟、脚步、界面、人群换成录音;去掉树叶声;不下雨没有风声;飞机、人群、汽车调小(汽车降 14 dB,45 m 外没有声音);进楼和进魔球后室外的声音停。
- 致谢页:每个文件的来源在 `docs/credits/`,页面从 `files.json` 读。
- 发布前最后一步跑 `node tools/loadsize.mjs`,不然加载百分比会偏。
- 没做完:汽车还是电子合成音,等换成录音;画面发灰、脚下的阴影、上楼梯的动作在别的分支。

**V0.36:fewer-draws,画得更少、跑得更快(2026-12-26)**

- 只画镜头里的车、树、行人;不动的东西的影子合并成一次画;行人、车、室内各用自己的材质;4 倍采样只用在场景上;室内分小块装配。新模块:`ownmat.js`、`inview.js`、`inlens.js`、`stillshade.js`、`tiled.js`、`joined.js`。
- 家里 Mac 上 6 个机位站着的平均帧率从 48–56 到 75–85,每帧脚本从 3.9–10.1 毫秒到 3.2–4.9 毫秒。绘制调用 364–685,没到 300 以下的目标。
- 查过:53 个魔球、47 扇门、10 条路线、室内外碰撞抽样。没测:真手机、其他电脑、Safari。正式测速里偶尔有一帧停 110–130 毫秒,原因不明。
- 测速和回归工具在 `tools/perf/`,用法见下面的 Performance baseline。

**V0.35:setzer-1,Setzer 正门(2026-12-25)**
- 前门内移约 7.6 m,门外是有顶的室外门廊;立面、二楼、南侧弧墙、小院、书店前墙照平面图和照片 022 重做,022 往楼移约 7 m。坐标和依据见上面的 Setzer 来源说明。

**V0.34:orbs-9,高清全景(2026-12-25)**

- 53 张都有 8000×4000 的高清版,WebP 质量 82。`HIDE` 改用 8000 像素坐标,三种尺寸一起打码。
- 按 8000 重新查了一遍:可疑处放大目测,另外用肤色加深色头发的规则扫了 53 张找藏着的脸。打码从 19 处增加到 54 处。唯一露脸的是 031 报刊箱后面的人(露出额头和眼睛)。凡是看得到车头或车尾的,认不出号码也打。
- 普通版也跟着重新打码。之前 037 那处码打偏了,没盖住车牌,普通版里认不出号码。
- `data/panos.json` 里 016、017、037 的位置跟着 orbs-8 更新,之前漏了。
- 查过:53 个魔球在两种画质下都能进出;提前离开、换到旁边的照片、文件缺失都正常;手机模拟和 `?low` 不下高清版。换成高清版那一下约卡 85 ms(一次上传约 230 ms)。
- 对比图 `对比_照片与3D/orbs-9/`。

**V0.32:orbs-8,屋顶、紫薇、长廊、Quad 东侧和几处地面(2026-12-25)**

- 把照片转成俯视图(镜头 1.2 m、地面当平的)量步道边线,近处约准到半米,15 m 外差几米。`tools/photo_walks.py` 按这些边线改 `surface.webp`、`ground.webp` 和 `streets.bin` 里的路面;重跑 `build_streets.py` 之后要再跑一次,且只跑一次。
- Quad 东侧:航拍是 2024 年 10 月施工时的,地图上的旧步道现在是草地。照片里是一条宽步道,从 Wimberly 经砖圈到 Lamar 头像。砖圈、两道矮墙、长椅、Blooming 和 017 一起移了约 15 m,016 移了约 5 m。两点之间的走向是直线连的,不是逐段量的。导航网络在 3D 里跟着改(`mendways.js` 的 `newWalks`);2D 地图没动。
- 餐厅:上层屋檐、老虎窗、塔楼按 037 的仰角抬高(塔楼约高 4.7 m)。037 往东移 1.9 m。
- 紫薇:照片里能看到的 11 棵改成近乎光秃的(`yard.js` 的 `myrtle`),夏天也这样。
- 049 方柱廊北端往北 2 m。
- 查过:步道没有新的堵点,348 条路线都通,47 扇门,53 个魔球两种画质进出,手机模拟。
- 还没做:016 的四张长椅和灌木、036 门廊边的弯步道、039 的红路缘。

**V0.30:orbs-7,B 级(2026-12-25)**

- 按照片改了:餐厅(深红砖、屋顶、两块名字墙、花池、绿篱)、University Studies 门前、Geology 和 Psychology 门廊、Chemistry 外墙、Setzer 砖院、正门门岗和红路缘、东南角名字墙、017 石凳、053 矮墙;分类垃圾桶按照片换了模型和位置,球灯和灯笼灯按区域分开。尺寸都是目测。
- 修了 V0.26 合并时的错:Science Auditorium 用回了旧的白框外墙(V0.26 到 V0.29 都是错的)。
- 重测:步道、47 扇门和 V0.26 结果相同,348 条路线都能到,53 个球在正常画质和 `?low` 都能进出,手机模拟正常(没用真手机)。高画质每帧三次平均约 11.8 毫秒,V0.26 约 10.6;同一版本几次之间差 3 毫秒左右,分不出快慢。
- 没做:C 级(自行车架、车位线、圆花坛、步道和草地的地面数据)。016 站在步道哪一侧还没定,049 长廊差几度。
- 对比图 `对比_照片与3D/orbs-7/`(照片、3D、叠图)。

**V0.26:orbs-1 到 orbs-6 并入 main(2026-12-25)**

- 照片公开前逐张查过:53 张全尺寸看了一遍,没有能认出的路人脸。10 张里的车牌和两个远处的人打了码,位置在 `tools/build_panos.py` 的 `HIDE`,重跑脚本会自动再打。照片没有 GPS 信息。
- 没打码的原图留在分支 `walk-3d-orbs` 和 `orbs-*` 标签的历史里,这个分支和这些标签不要推送。main 上只有一个合并好的提交。
- Plummer 和 Gray 图书馆的外形用 main 的版本(`interiors/`),`south.js` 里原来的两段删了。
- 停车场有多满只由 `streets.js` 的 `parkCars` 决定;`parking.js` 只管车开进开出。
- 合并后重测:53 个魔球进出、348 条路线、47 扇门、手机模拟,都没有比 main 的 V0.25 多出问题。

**orbs-6:回归检查(说明第 6 节)和候车亭的标志**

- 候车亭红柱和海报改用项目负责人给的 Cardinals 标志(`img/walk/cardinal.webp`),不再用手画的。柱子照 007 重画:七道条纹绕到侧面,喙和眼睛白色,银色 LAMAR 靠左,NO SMOKING 牌。尺寸目测。
- 步道:13,622 段路逐段走。新围栏、花池、坐墙挡住的捷径在开场时关掉(`main.js` 的 `closeWays`),导航和行人都不走。走不通的路段从 V0.22 的 359 段降到 29 段;从 6 处出发到 58 个地点共 348 条路线都还能到。有 85 段绕一下能走的也一并关了。
- 修了两处走不通:Plummer 南侧通道(看着是开的,碰撞没开)、旗杆圆台的矮路缘(现在能跨过去)。
- 门:15 个门正常画质和 `?low` 都能进出;Cherry 阶梯教室能走到最高一排。检查用的是直接调用进门、出门,没逐个看开门动画。
- 魔球:53 个在 `?low` 下全部能进能出。来回进出 21 次,贴图和模型数量第二轮起基本不再增加。022、049、051、012、037 主楼方向与照片重合(看叠图,差约 2° 以内);049 的长廊差几度。
- 手机:只在电脑上模拟过(390×844、触屏),5 个点进出正常,断网有提示。没用真手机测。
- 帧率(RTX 4500 Ada,每帧毫秒):高画质两遍都不比 V0.22 慢;`?low` 5.5 / 6.5,V0.22 是 5.2 / 6.4,差别在测量波动内。没测过集成显卡和手机。
- 脚本 `脚本/orbs-6/`,对比图 `对比_照片与3D/orbs-6/`。

**orbs-5:A 级做完(说明 4.3、4.4)**

- 相机高度由拍摄者确认是 1.2 m,全部点都用这个值(`js/walk/orbs.js` 的 `EYE`)。
- 手机 GPS 不等于相机位置,按照片里的近处物体重新放球(`tools/build_panos.py` 的 `FIX`、`TURN`)。和 orbs-4 比移动了:009 6.2 m、010 1.3 m、011 5.1 m、015 2.9 m、021 6.3 m、026 3.6 m、028 0.7 m、032 0.9 m、036 3.1 m、040 2.2 m、042 0.6 m、044 5.1 m、056 4.0 m。只对远处楼的轮廓看不出几米的偏差,要用门、柱子、墙角这类近处物体核。
- 建好:Cherry 西南面、北侧和临街门,Education,Maes,Lucas 南翼,方柱廊,指路牌,4 个求助电话,Cherry 旁候车亭的真实位置,拍摄点附近的树。
- 016 没解定:两栋楼的墙角说该往北约 4 m,步道方向说该往南,先没动。
- 还对不上的:045 门上的雨棚和字(照片里门上没有字);026 Chemistry 南面的窗带和门口的顶棚;015 门口的车道、天桥的楼梯形状;034 附近地面;055 停车场标线;部分路灯照片里没有红旗;树冠比照片密。
- 检查过:53 个魔球能进能出、不在墙里、不会马上又进去,页面没有报错。步道、门、`?low`、帧率在 orbs-6 测。
- 对比图 `对比_照片与3D/orbs-5/`,脚本 `脚本/orbs-5/`。

**orbs-4:7 个点照照片重对(017、018、048、051、053、057、058)**

- 018、057、058 的拍摄位置重新解算(`tools/build_panos.py` 的 `FIX`、`TURN`)。相机离地约 1.2 m,不是 1.6 m,由椅子、桌子、门的高度反推。
- 051 的种植池和坐墙没动,与照片对不上。
- 还对不上的:058 停车场照片里是水泥地加黄蓝标线;018 路口草地的形状和台座上的字;053 南面黑色垃圾桶。
- 对比图存在项目文件夹 `04_data/field_2026-12-24/C_360/对比_照片与3D/orbs-4/`,脚本在 `脚本/orbs-4/`。只留每版最终的对比图,过程图不留。

**做完的**

- 魔球:53 个点能进能出;028–033、041、044、057、058 等点的位置和朝向已纠正(`tools/build_panos.py` 的 `FIX`、`TURN`)。
- 雕塑和小地标(`art.js`):Jack Brooks、Blooming、LU 字、书本柱、Cherry 北面 7 个小雕塑、圆亭。
- 西侧(`west.js`):Setzer 西门和侧院、Umphrey、Health & Kinesiology、Chemistry 西端、玻璃公交亭。
- 南侧和东侧的楼(`south.js`):Plummer、Education、Maes、Cherry 外墙、University Studies、Communication、Science Auditorium、图书馆南门、Lucas、门卫亭。
- 院子(`yard.js`):Plummer 前院和檐口的字、Cherry 北门、图书馆南面砖带、Education 前院、旗杆广场、Quad 砖圆和平台、天桥黑栏杆、餐厅名牌墙、棕榈砖院、自行车架、指路牌。
- 室内:Setzer 两个正门,Cherry 走廊招牌、一楼大厅、阶梯教室、台球桌和售货机的位置。
- 人群(`crowd.js`):以前新来的人只能在看不见的地方出现,都从同一个角落冒出来,所以扎堆;现在限制了每处人数。
- 停车(`parking.js`):车少了,有车进出。停车数量和进出时间是编的,不是实测;西停车场的车道是照航拍图手工画的。

**做到一半的:第 4 节的院子部分和书店门口**

- 书店门口(`looks.js`,Setzer 右侧):双开门、平雨棚、砖柱、橱窗、BARNES & NOBLE 字已按 IMG_5162、IMG_5167 和 022 建好并渲染看过。还差:坡道靠墙一侧的扶手挡在门前;橱窗竖框有重影(着色器画的和实体的没对齐);墙脚有一条草,照片里是水泥地。
- 改了但还没看效果:旗杆底座和旗、Cherry 东北角三棵落羽杉、棕榈叶、017 旁边大树的位置、`props.js` 里不让自动路灯进入 `world.bare` 的规则。
- 写了但还没看过:Maes 门口、008 求助电话、天桥上的字和限高牌、034 / IMG_5144 / 5172 / 5179 四块指路牌、LU 字和伞桌的近景。

**已知问题**

- 回归检查见 orbs-6。还没测:真手机、集成显卡。
- 旗杆顶上的国旗是猜的:激光雷达显示有旗,照片看不出是哪面。
- 停车模拟里偶尔有两辆行驶的车重叠(两次模拟分别为 0 和 3 次)。
- 缺照片,先做了简单轮廓:Jack Brooks 正面、Cherry 4–7 号小雕塑、书本柱的铭牌。
- 换照片或加照片时,**推送前必须逐张检查人脸和车牌、打码,并得到用户同意**,因为仓库是公开的。

**下一步**

1. 修书店门口剩下的三处,看完上面没看过的点。
2. 回归检查:53 个魔球不在墙里;步道有没有被新东西挡住(这轮之前是 30 段,原版 32 段);Setzer、Cherry 的门能开;Plummer 通道和阶梯教室能走;帧率;`?low` 模式。
3. 导览里加新雕塑(只写铭牌上有的内容)。
4. 合并前先并入最新的 origin/main。V0.n 只在合并进 main 时定,取 main 最新号加 1;V0.21 留给选人列表。

## 文件

```
index.html              页面骨架
css/app.css             样式(Lamar 红 #C8102E;标题 Big Shoulders Display,正文 Atkinson Hyperlegible)
js/app.js               主程序:地图、搜索、卡片、路线预览、导航界面、深链接
js/graph.js             步行路网、最短路(Dijkstra + 二叉堆)、转向提示生成
js/nav.js               GPS / 演示走路、导航会话(进度、偏航重算、到达、语音)
js/ar.js                摄像头 AR 箭头、罗盘朝向计算
js/edit.js              画路模式
js/geo.js               距离、方位角等几何小函数
js/indoor.js            楼层图叠加、楼层切换、室内最短路和分步提示
data/indoor/            楼层图(webp)和室内路网,由 tools/build_indoor.py 生成,不要手改
tools/build_indoor.py   从描图文件和墙上平面图照片生成 data/indoor/
data/*.geojson, graph.json   由 tools/build_data.py 生成,不要手改
data/content.json       建筑卡片文字(简介、楼里有哪些系、开放时间),手填
data/directory.json     系、学院办公室、老师办公室(楼 + 房间号),由下面两个脚本生成
tools/fetch_directory.py  从 lamar.edu 各系 faculty 页和个人页抓办公室
tools/build_directory.py  生成 directory.json(系和学院办公室在脚本里手列,带来源链接)
tools/fetch_osm.py      从 OpenStreetMap 下载校园数据
tools/build_data.py     生成 data/ 下的文件
sw.js, manifest.webmanifest, icons/   PWA
```

根目录的 `LamarCampus.geojson`、`lamar_paths.geojson`、`test.html` 是 v1 留下的,新版不再用。

## 本地运行

```bash
python -m http.server 8000
```

浏览器打开 http://localhost:8000 。GPS、摄像头、罗盘只在 https 或 localhost 下可用;手机实测要用发布后的 https 地址。

## Performance baseline(画质和速度基线,开发用)

以后每次改画面或优化,都用同一组机位、同一种量法比。网站不加载 `tools/perf/` 里的任何文件。

```bash
node tools/perf/perf.js --out <结果文件夹>                 # 6 个机位各测 3 次,约 1 小时
node tools/perf/perf.js --view quad-shade --runs 1         # 只测一个机位;多个用逗号隔开
node tools/perf/perf.js --shots --out <图片文件夹>         # 每个机位一张 1920×1080 PNG,没有界面,后台运行
```

- 需要 Node 22.7 以上和 Google Chrome(装在别处用 `--chrome <路径>`),不用装别的包。脚本自己起静态服务器(端口 8123,可用 `--port` 改),另开一个干净的 Chrome 窗口,测完自己关。屏幕要放得下 1920×1080 的网页加浏览器边框。
- **测之前:** 关掉其他占显卡的程序,尤其是别的 3D 网页和 Claude 应用里开着 3D 页的浏览器面板。JSON 里的 `gpuBusyBefore` 是开测前显卡的占用(%,只有 Mac 有),应接近 0。
- **测的时候:** 窗口一直在最前,不碰键盘鼠标,屏幕不能熄灭或锁定。页面被藏起来那一次会报错,没有结果,最后列出要补测的机位。
- 每次:重新打开页面,预热 30 秒,站着测 60 秒,再沿 `walk` 路线来回走 60 秒。预热时后台可以装配室内;测量时设 `st.test`,页面不会自己降画质。
- 结果追加到 `results.jsonl`,一行一次。`fps` 平均帧率;`frameMs` 帧时间(中位、95%、99%、最长);`scriptMs` 每帧脚本时间;`drawCalls`、`triangles` 每帧在 WebGL 层数到的绘制调用和三角形,含阴影和后处理;`walk.stuck` 走路被挡住的次数,应为 0;`picture` 开头和结尾的画质设置;`valid` 为 false 的不能用(页面被藏过,或预热时太慢、页面自己降了画质,多半是显卡被别的程序占着);`rendererInfo` 见下。每个机位取 3 次的中位数。
- 帧率会被屏幕刷新率封顶,而且只能落在刷新率的整数分之一上(100 Hz 的屏:10、20、30 ms)。只比同一台机器、同一块屏(`machine.refreshHz`)的数字;帧率没变时看 `scriptMs`、`drawCalls` 和 `triangles`。
- **机位**在 `tools/perf/views.json`。加机位时离魔球(`data/walk/panos.json`)3 m 以上:走进 0.8 m 内页面会打开照片、停画校园,测出来是空的。
- **不要用 `R.info.render` 或菜单里 Speed test 的 draws、M 两个数。** three.js 每次 `render()` 都把它清零,后处理的最后一遍只画一个铺满屏幕的三角形,所以电脑画质下 Speed test 总显示 `1 draws, 0.00 M`。它的帧率和脚本时间不受影响。
- **功能有没有坏:** `node tools/perf/regress.js --out before.json`,改完再跑一次并加 `--against before.json`。后台约 2 分钟:所有魔球进出、所有门进出、开始页的 4 条路线、6 条测速路线、全校园和每个室内的碰撞抽样。加 `--low` 查低画质。
- **画面有没有变:** `node tools/perf/same.js --before <另一版的文件夹> --out <图片文件夹>`。两版用同样的随机数和时钟各画一帧,逐像素比;同一版自己比也会差一点(魔球照片、行人动作的加载先后)。`--sky day,dusk,night,rain` 换天气。
- **每步快速比速度:** `node tools/perf/duel.js --before <另一版的文件夹>`,后台约 4 分钟,两版轮流画,不弹窗口。最后的数字仍以 `perf.js` 为准。
- 不用 Node:本地打开 `walk.html?high&debug#xy=...`(窗口调到 1920×1080),在控制台运行 `(await import('./tools/perf/perf.js')).measure().then(r => console.log(JSON.stringify(r)))`。这样没有俯仰角和走路两部分。

外来素材的登记办法见 `docs/credits/README.md`。

## 更新地图数据

```bash
python tools/fetch_osm.py ../../04_data/osm_raw_YYYY-MM-DD.json
python tools/build_data.py ../../04_data/osm_raw_YYYY-MM-DD.json ../../04_data/lamar_paths_1.geojson ../../04_data/doors_cherry-engineering.geojson [更多手画文件...]
```

`doors_cherry-engineering.geojson` 是 `build_indoor.py` 从平面图导出的 7 扇外门,不能漏,否则 Cherry 的室外路线又会停在最近的外墙。标了门的楼,每扇门各接到离它最近、连线不穿楼的路网节点(包括开阔地节点)。

`build_data.py` 做的事:

1. 用 OSM 里 "Lamar University" 的校园边界(relation 10706204)筛出校内建筑。隔壁 Lamar Institute of Technology 的楼不算。
2. 把所有能走的路(步行道、过街、校内车道、街道)建成路网;繁忙道路权重更高,优先走步行道。
3. 合并手画的步行道:端点在 8 m 内会吸附到已有路上。
4. **开阔地直穿**:OSM 在校园中心几乎没画步行道,所以在校园空地铺了一层 25 m 间距的网格点,每栋有名字的楼外墙外 3 m 每隔 12 m 放一个"楼边到达点"。45 m 以内、不穿楼、不横穿主干道的点之间允许直线走,权重 ×1.35。路线会停在离来路最近的那一面墙。
5. 只保留最大的连通路网,输出 `data/`。

路线质量(55 栋有名字的建筑两两之间,路线长度 / 直线距离):

| | 中位数 | 90% 分位 |
|---|---|---|
| 只用 OSM 路网 | 1.66 | 3.10 |
| 加开阔地直穿 + 拉直 | 1.12 | 1.32 |

前端还会把路线里连续的开阔地段"拉直"(两点连线不穿楼、不横穿主干道、不超过 120 m 就跳过中间点),小角度转弯("Bear left/right")只在真实路口才提示。抽样路线的转向提示从每公里 11.9 条降到 6.3 条。

无障碍模式不用开阔地直穿,目前仍是 1.57 / 2.62。要改善这一项,只能补画真实的步行道。

## 画路模式(补步行道)

打开 `…/index.html?edit=1`(本地或线上都行):

1. 底图换成卫星图;白线是已有步行道,黄线是车道,青色是你画的。
2. 选类型(Walkway / Street crossing / Stairs),点 **New line**,在图上逐点点击;点会自动吸附到附近已有的路口。**Finish** 或双击结束。
3. 点 **Export** 下载 `added_paths_日期.geojson`,放进 `04_data/`,跑一次 `build_data.py`,把这个文件加在命令末尾。
4. 草稿存在这台电脑浏览器的 localStorage 里,导出之前别清浏览器数据。**Import** 可以把以前导出的文件读回来接着改。

卫星图来自 Esri World Imagery,只在画路模式里用。

### 标门(2026-12-23 起)

OSM 里整个校园只标了 1 个门,所以没标门的楼,路线终点是离你最近的那段外墙。标了门的楼,路线只到门口,所以**一栋楼要么把对外的门全标上,要么一个都不标**。

- **Mark doors**:点楼的外墙,门会贴到最近那段墙上;离墙太远会提示"Tap on a building wall"。
- **Door at my location**:站在门口按一下,用 GPS 定位后贴到 12 m 内最近的墙;精度差于 ±20 m 会拒绝,等定位稳定再按。在现场标最准。
- **Step-free door**:打开后标的门记为无台阶(wheelchair=yes),地图上显示绿色。
- 选中一个门后可以 **Delete selected**;**Export** 导出的文件里线和门都有,门是带 `entrance=yes` 的点。放进 `04_data/` 后,和画的路一样加在 `build_data.py` 命令末尾。

卫星图上看不出门:屋檐和树把门口挡住了,楼的轮廓和屋顶也有偏移。谷歌地图和谷歌地球的条款禁止从它们的内容提取数据,所以也不能从那里描。最可靠的来源是现场标门,或者 Facilities 的楼层平面图。

## 建筑介绍

`data/content.json` 里每栋有名字的楼一条:`desc`(一两句简介)、`departments`(楼里的系和办公室)、`hours`、`aliases`(搜索别名,比如 "Gray Library")、`display_name`(想改显示名时填)。留空的字段不会显示。只填对照 lamar.edu 核实过的信息。

## 还没在真机上验证的

- 室内:平面图配准(一层外墙中位误差约 0.3 m,二层用一层的旋转角)、走廊描线、房间挂到哪条走廊、楼梯和电梯位置,都只在照片上核过,没在楼里走过。房间挂接是「离房间号最近的走廊」,门实际开在另一侧的房间会说错左右。Atrium 门和二层下方 Atrium 的连通情况看不清,没连。

- iPhone Safari:罗盘权限弹窗、竖握时 `webkitCompassHeading` 是否等于摄像头朝向。
- AR 箭头贴地(2026-12-23):用 beta/gamma 算俯仰和侧倾(`js/ar.js` 的 `groundPose`),手机低头时箭头正对屏幕,竖握时平躺在地上,侧倾时跟地平线保持水平。只在模拟姿态下测过。
- Android Chrome:`deviceorientationabsolute` 算出的摄像头朝向(公式在 `js/ar.js` 的 `cameraHeading`)。
- 校园里实际走一圈:GPS 在楼边的漂移、22 m 偏航阈值、12 m 到达阈值是否合适。
- 经停点的到站判断(沿路线走到经停点前 12 m 内,或站在它的门口 12 m 内):只在模拟行走里测过;进楼办事后 GPS 漂移会不会让进度倒退,要真机看。

## 360 全景照片(2026-12-23 起)

查看器在 `js/pano.js`,自己写的 WebGL,不依赖外部库:全屏一个四边形,片元着色器把每个像素换成世界坐标里的视线方向,再去 2:1 等距柱状(equirectangular)图里取色。图的正中一列对着 `heading` 方位。图比手机的 `MAX_TEXTURE_SIZE` 大时先缩小再上传。陀螺仪模式用相对方向(`deviceorientation`),开启时保持当前看的方向不跳;iPhone 会先弹动作权限。

**拍摄(Insta360 X6)。** X6 的 360 照片是 120MP、2:1、15520×7760([官方规格](https://www.insta360.com/us/specs/x6))。下面几条是本项目的建议,不是厂商要求:
- 用三脚架或隐形自拍杆,镜头离地约 1.6 m(人眼高度),人走开或躲到机身正下方;拍照用手机 app 遥控或定时。
- 选在路口、楼门口、大厅入口这类"站在这里该往哪走"的地方拍;室外避开正午顶光。
- 站在拍摄点记下位置:手机 GPS 读数,或者事后在地图上定。楼边的 GPS 误差可能有十几米,最好事后核对。
- 记下一个已知位置的地标(楼角、路灯、门),后面用来对朝向。
- 在 Insta360 app 里导出时选 "360 photo"(整个球面),不要选 reframed(平面画面)。导出的文件应该是 2:1;app 导出能不能保持原始分辨率没查到官方说法,需要原图就把相机接电脑拷原始文件,用 Insta360 Studio 导出 equirectangular。

**加进地图。** 需要 Pillow(`pip install pillow`)。
```
python tools/add_pano.py 照片.jpg --id cherry-front --heading 135 --caption "Cherry Engineering, main entrance"
python tools/add_pano.py 照片.jpg --id cherry-front --align 4560 -94.07400 30.04165 --lng -94.07448 --lat 30.04165
```
- 脚本把图缩到 4096×2048(约 1–3 MB,手机都能显示),存为 `data/panos/<id>.jpg`,并写入 `data/panos.json`;同一个 id 再跑一次就是替换。
- 位置和拍摄日期优先从 EXIF 读,`--lng --lat` 可以覆盖;不在校园 2.5 km 内会拒绝。
- `--heading` 是图正中一列的罗盘方位。不知道的话用 `--align X 经度 纬度`:X 是地标在原图里的像素列,经纬度是地标的位置,脚本用拍摄点到地标的方位反推 heading。
- 不给 `--building` 时,自动挂到 40 m 内最近的楼上,并打印出来,不对就手动指定。
- 加完照片后把 `sw.js` 的 VERSION 改一下,再推送。

## 技术栈

原生 HTML / CSS / JavaScript(ES modules),无构建步骤;[MapLibre GL JS](https://maplibre.org/) 4.7;底图 [OpenFreeMap](https://openfreemap.org/) Positron;数据 © OpenStreetMap contributors(ODbL)。

## 许可证

代码 MIT。地图数据遵循 ODbL。

## 系、办公室、房间号(2026-12-23 起,第一批:工学院)

- 搜系名或缩写(ISE、ECE、dean)、老师姓名、"Cherry 2628" / "2628 cherry" / "Lucas rm 101" 都能找到。结果打开后导航到那栋楼,楼层从房间号首位推出来,页面上写明是推断。
- 房间号不存一张表:输入"楼名 + 房间号"就现场生成,所以任何楼、任何房间都能搜;`#b=room-cherry-engineering-2628` 这样的链接也能分享。
- 老师办公室只收个人页上写明了楼和房间号的(53 人里 30 个),去掉 4 位 emeritus,再去掉页面已过时的 Ajit Patki(2026-12-23 告知,现办公室不明;在 `build_directory.py` 的 STALE_NAMES),剩 25 人。没写的不猜,比如 "Office: C2621"、"Science and Technology Room 237"(OSM 里没有这个楼名)。
- 每条都带 lamar.edu 来源链接和核对日期。更新:

```
python tools/fetch_directory.py ../../04_data/directory_raw_YYYY-MM-DD.json
python tools/build_directory.py ../../04_data/directory_raw_YYYY-MM-DD.json
```

- ISE 系办:系主页写 Cherry 2612,faculty 页写 Cherry 2000;2026-12-23 确认是 2000。
- 楼内具体位置(哪条走廊)需要 Facilities 的平面图,本子 v3.0 的内容。

## 停车场和官方楼名(2026-12-23)

- `tools/build_parking.py` 生成 `data/parking.json`:57 个停车场,每个都带停车类型。类型按 2026–27 版 LU Building & Parking Map 的图例照抄;图例没列、但图上涂成绿色的停车场标为 All permit;A-1、H-8、T-4 在图上没有颜色,标"图上没标类型"。
- 停车场的位置:2026–27 版 PDF 没有文字层,2024–25 版有,而且两版是同一张底图。所以用 2024–25 版里楼号的位置做控制点做局部拟合,把停车场标签放到地图上。留一法误差中位约 15 m,80% 的点在 26 m 以内。只有一个标签落进 OSM 停车场轮廓时才挂上轮廓,其他的标为近似位置。
- 楼名:OSM 里有几栋楼名字过时或没名字,在 `build_data.py` 的 `NAME_FIX` 里改了。OSM 的 "Visitor Center" 其实是 Boomtown 博物馆的;OSM 的 "Human Resources" 是 Evans Welcome Center(招生处),所以默认起点改成了 Welcome Center。另外补了 Reaud、Dade Phelan(原 CICE)、Planning & Construction 三栋楼的名字。
- `data/content.json`:48 栋楼按 2026–27 版图例填了官方名、楼号和楼里的单位。地图上的标注仍用简短的 OSM 名。
- 两版 PDF 都存在 `04_data/`。新学年出新地图时:更新 LEGEND、COLOR_ALL_PERMIT、EXTRA_LABELS,再重新跑这个脚本。

## 室内导航(2026-12-23 起,试点:Cherry Engineering)

用户 2026-12-23 拍了楼里墙上的一、二层平面图(`04_data/cherry_floorplans_2026-12-23/`,12 张,另有一张 Engineering Directory)。

**数据怎么来的。** 描图文件 `04_data/indoor/cherry-engineering.trace.json` 是唯一手改的源:
- `panel`:照片里平面图面板的四个角,用来把照片矫正成正视图(`rect` 是矫正后的像素尺寸)。
- `reg`:矫正图像素 ↔ 楼中心为原点的米坐标,相似变换加一个纵横比;用 OSM 楼轮廓对平面图外墙做倒角匹配拟合(`04_data/indoor/prep/register.py`)。一层外墙中位偏差 0.3 m;二层外轮廓和一层不同,固定一层的旋转角再拟合(`register_fixth.py`)。
- `nodes` / `paths`:走廊中心线,在 50 px 网格图上手描(`prep/crops.py` 出网格图)。`paths` 的 `name` 用平面图上的走廊名(West/East/North/South Corridor、Garrett Corridor),没名字的就不写。
- `rooms`:房间号位置,RapidOCR 读出后人工核对(`prep/ocr.py`,原始结果 `prep/F1_ocr.json`、`F2_ocr.json`);一层删了 2 个重复、补了 1607/1616/1618/193,二层补了 2000A–F、2100A/B、2630C。`attach` 可以指定房间挂到哪条走廊(2603/2605/2629/2631 门在 East Corridor 一侧)。
- `doors`:平面图上 EXIT 标记的 7 扇外门(只在一层);`stairs`、`elevators` 和 `links`:6 部楼梯、1 部电梯,两层之间相距都在 8 m 内。

```
python tools/build_indoor.py ../../04_data/indoor/cherry-engineering.trace.json [--check 文件夹]
```
输出 `data/indoor/cherry-engineering.json`(路网、房间、门)、每层一张 webp(只保留楼轮廓外扩 4 m 以内,图例和背景透明),`04_data/doors_cherry-engineering.geojson`(给 build_data 用),`data/indoor/index.json`。`--check` 出叠加检查图。改了描图后:先跑 build_indoor,再跑 build_data(带上门文件)。

**前端(`js/indoor.js`)。**
- 有平面图的楼:房间号、老师办公室、系办的位置直接是平面图上的房间,卡片显示楼层,地图上显示那层平面图和红点。楼卡片里有 "Floor plans" 按钮。
- 去房间:每扇外门的室外代价加上从这扇门走到房间的室内距离(`graph.js` 的 `route()` 目标可以带第 4 个元素 `extra`),选总距离最短的门。预览里显示「室外 + 室内」两段时间和室内步骤;走到门口后自动进入室内步骤页,Back / Next 手动推进(室内没有 GPS),每一步在平面图上标蓝点并切到那一层。
- 两头都在同一栋楼(比如 `#to=room-cherry-engineering-3204&from=room-cherry-engineering-2100`):只出室内路线。楼里贴二维码就用这个链接格式,起点写贴码处的房间号。
- "Avoid stairs" 打开时只走电梯。楼梯按 12 m、电梯按 40 m(含等候)计。

**下一栋楼:** 拍平面图 → 复制一份描图文件,填 `panel` → 用 `prep/register.py` 求 `reg` → `prep/ocr.py` 读房间号 → 描走廊 → `build_indoor.py --check` 看叠加图。

**手机自测:** 点 Explore freely 进入,再点 Menu 里的 Speed test(或打开 `walk.html?test`),放 40 秒不动:它会转一圈、自动跑一段、再转两圈,最后列出帧率和每次停顿的时长、原因。
