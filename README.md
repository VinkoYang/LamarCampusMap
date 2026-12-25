# LamarCampusMap

开发者:Wenhao Yang

Lamar University 校园步行导航网页 app(PWA)。手机浏览器直接打开,可"添加到主屏幕"像 app 一样用;不需要安装,iPhone 和 Android 都能用。

线上地址(发布后):https://vinkoyang.github.io/LamarCampusMap/

## 功能(v2,2026-12-23)

- 校园 3D 地图:96 栋校内建筑按类别上色,55 栋有名字;停车场、餐饮、公交站等 16 个地点。
- 搜索(建筑名、别名、楼号)和分类浏览(Academic / Engineering / Student life / Housing / Athletics / Parking / Food)。
- 步行路线:任意两点之间,给出时间、距离和逐步转向提示;可以改起点(比如从停车场出发)。
- 经停点(2026-12-23):路线预览里点 "Add a stop" 加最多 5 个经停点,可以上移、删除;每段单独算,下一段从上一段到达的那扇门出发。导航中走到经停点会播报 "Stop 1, …" 并接着给下一段的方向;偏离路线重算时只经过还没到的经停点。
- 360 全景照片(2026-12-23):地图上青色 "360" 圆点,楼卡片里的 "360° photos";点开全屏看,手指拖动或双指缩放环顾,"Move phone to look" 用陀螺仪跟着手机转;底部显示当前朝向。深链接 `#pano=<id>`。目前 `data/panos.json` 是空的,等拍了照片再加。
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


文件:`walk.html`、`css/walk.css`、`js/walk/`(main 交互、world 场景、weather 天气和光(基础在 skybase,2026-12-24 起和安全应用各用各的)、surface 脚下的铺装和平台高度、lighter 减少绘制量、skypanel 天气面板、trees 树、bikes 单车、buildings 和 looks 外墙、covered 长廊、solid 碰撞和台阶、nature 草木落叶动物、fixtures 路灯旗杆停车牌消防栓、vehicles 车模、kit 共用零件、streets 路面和车、people 人物、crowd 行人、traffic 车流和校车、props 长椅路灯单车、sound 声音(全部实时合成,没有录音)、post 画面处理、i18n 中英文、bridges 桥和高速、fields 球场、campus 标志牌灯光池塘、halls 校长楼食堂 Welcome Center、gladys 石油小镇、rooms 室内、interiors 室内登记、cherry 和 setzer 两栋室内、stairs 折叠楼梯、inside 从门外看室内、window 从室内看校园、plan 室内小地图、crossings 斑马线和标志、carlights 车灯、shelters 候车亭、active 瑜伽和健身、studies 课程和活动、versions 版本、planes 飞机、guide 介绍和 11 站、quests 任务内容、game 任务和手册、outfit 服装配饰、hear 旁听交谈)、`js/vendor/`(three.js 0.188,MIT)、`data/walk/`(约 20 MB)。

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
