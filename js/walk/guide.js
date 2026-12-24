// What the places are. Facts come from Lamar's own pages and its official virtual tour (visitour.io, read 24 Dec 2026), the
// campus map 2026-27, and the building directory of this app; nothing that changes often (prices, scores, names of staff).
import { zh } from './i18n.js';
export const tx = p => p[zh() ? 1 : 0];

export const INTRO = {
  'wayne-a-reaud-building': ['Home of the Reaud Honors College on the first floor, with a study room that doubles as a table tennis room. The president and the provost have their offices on the third floor.', '一楼是 Reaud 荣誉学院，自习室里还能打乒乓球。校长和教务副校长的办公室在三楼。'],
  'nancy-and-ken-evans-welcome-center': ['Admissions, and the starting point of every campus tour. The silver sculpture in front is called The Nest: its branches stand for students who grow outward from here.', '招生办公室，也是校园参观的出发点。门前银色的雕塑叫 The Nest（巢），枝条代表从这里伸展出去的学生。'],
  'dade-phelan-building': ['Opened as the center for innovation, commercialization and entrepreneurship. People with a business idea come here for advice, and the study rooms have walls you can write on.', '原来叫创新、商业化与创业中心。有创业点子的人来这里找建议，自习室的墙可以直接写字。'],
  'setzer-student-center': ['The living room of the campus: food, a convenience store, a game room, 18 meeting rooms and the Live Oak Ballroom. Named for Richard W. Setzer, president from 1967 to 1969. You can walk in.', '校园的客厅：吃饭、便利店、游戏室、18 间会议室和 Live Oak 宴会厅。以 1967 到 1969 年的校长 Richard W. Setzer 命名。可以走进去。'],
  'sheila-umphrey-recreational-sports-center': ['Basketball courts, a climbing wall and an indoor track upstairs where ten laps make a mile. The attached McDonald Gym hosts volleyball, and the Student Health Center is here too.', '有篮球场、攀岩墙，二楼室内跑道 10 圈是 1 英里。相连的 McDonald 体育馆打女排，学生健康中心也在这里。'],
  'communication': ['Tutoring, the Accessibility Resource Center and the department of Deaf Studies and Deaf Education. The campus police are across the way, and 38 blue phones around campus reach them.', '辅导中心、无障碍资源中心、聋人研究与教育系都在这里。对面是校警，全校 38 根蓝色求助柱都能直接找到他们。'],
  'mary-john-gray-library': ['The tallest building on campus. From the eighth floor you can see all of it, and people hold receptions up there. The quiet glass room on the first floor is known as the fish bowl.', '全校最高的楼，八楼能看到整个校园，还能办宴会。一楼安静的玻璃自习室，大家叫它"鱼缸"。'],
  'brooks-shivers-dining-hall': ['The all-you-can-eat dining hall. Student clubs set up on the lawn in front, and the outdoor tables have solar panels to charge a phone.', '自助餐厅。学生社团常在门前草坪办活动，户外桌子带太阳能充电。'],
  'science-technology-building': ['One of the newest teaching buildings. It has greenhouses outside, a balcony with tables on the second floor, and the Bird House, a maker space with 3D printers and laser cutters.', '比较新的教学楼，很现代。外面有温室，二楼阳台有桌子，里面的 Bird House 创客空间有 3D 打印机和激光设备。'],
  'campbell-hall-cardinal-village-iv': ['Apartment-style residence hall: everybody has a room of their own. There is a shared kitchen, a pool, and basketball and volleyball courts close by.', '公寓式宿舍，每人一个单间。有公共厨房和泳池，旁边就是篮球场和排球场。'],
  'dishman-art-museum': ['The art museum of the university. It shows contemporary art and the work of students.', '学校的美术馆，常办当代艺术展和学生作品展。'],
  'cherry-engineering': ['Four engineering departments share this building: industrial and systems, mechanical, civil and environmental, and electrical and computer. Their offices are in room 2000.', '四个工程系在这栋楼：工业与系统、机械、土木与环境、电气与计算机，办公室都在 2000 室。'],
  'lucas-engineering': ['Home of chemical and biomolecular engineering, in room 101.', '化学与生物分子工程系在这里，办公室是 101 室。'],
  'h-c-galloway-college-of-business': ['The College of Business, and the Center for Career and Professional Development, where people go for help with a resume or an interview.', '商学院，还有就业与职业发展中心，改简历、练面试都来这里。'],
  'wimberly': ['Where the paperwork gets done: financial aid, the cashier, parking, photo ID, graduate studies and international student services.', '办手续的地方：助学金、缴费、停车、校园卡、研究生院和国际学生服务都在这栋。'],
  'hayes-biology': ['Biology has its home here.', '生物系在这里。'],
  'carl-parker-building': ['The post office of the campus, the university press, undergraduate advising and the digital learning center.', '校内邮局、大学出版社、本科生咨询和数字学习中心都在这里。'],
  'carolyn-j-keating-engineering-building': ['An engineering building on the east side of campus.', '校园东侧的工程楼。'],
  'montagne-center': ['The arena of the campus, now called Neches Arena. Lamar basketball plays here.', '学校的室内体育馆，现在叫 Neches Arena，Lamar 篮球队在这里比赛。'],
  'spindletop-gladys-city-boomtown-museum-visitor-center': ['A copy of the oil town that sprang up after the Lucas Gusher. About fifteen wooden buildings, and a water gusher you can set off. The university runs it.', '仿建的石油小镇，Lucas 井喷之后这里一夜成镇。大约十五座木屋，还有一口能喷水的"油井"。由学校管理。'],
  'university-theatre-kvlu': ['Two theatres and KVLU, the public radio station of the university.', '两个剧场，还有学校的公共电台 KVLU。'],
  'university-police': ['The campus police. The blue phones on campus call here.', '校警办公室，校园里蓝色的求助电话打到这里。'],
  'dauphin-athletic-complex': ['A home base for Lamar athletics, beside the football field.', 'Lamar 体育部的基地，在橄榄球场旁边。'],
};
// places that are not buildings: name, x, y, radius, text
export const SPOTS = [
  ['quad', ['The Quad', 'Quad 中心草坪'], 30, 318, 34, ['The heart of the campus: a big lawn under oak trees, brick rings and the bronze head of Mirabeau B. Lamar. A good place to sit down or take a picture. Press E on the grass to play frisbee.', '校园的核心：橡树下的大草坪、红砖圆环和 Mirabeau B. Lamar 的铜像。适合拍照、休息，站在草地上按 E 可以玩飞盘。']],
  ['bust', ['Mirabeau B. Lamar', 'Mirabeau B. Lamar 铜像'], 21.5, 330.5, 8, ['Mirabeau B. Lamar (1798–1859) was the second president of the Republic of Texas: politician, diplomat, poet and soldier. He is called the Father of Texas Education. David Cargill made this head in bronze and granite in 1965.', 'Mirabeau B. Lamar（1798–1859），德克萨斯共和国第二任总统，政治家、外交家、诗人、军人，被称为"德州教育之父"。这尊铜和花岗岩的头像由 David Cargill 在 1965 年完成。']],
  ['nest', ['The Nest', 'The Nest 雕塑'], 185, -543, 11, ['A sculpture in front of the Welcome Center. The branches stand for students who grow outward from here.', '欢迎中心门前的雕塑，枝条代表从这里伸展出去的学生。']],
  ['plaza', ['Mary Gray Plaza', 'Mary Gray 广场'], -24.4, 201.4, 10, ['The round plaza in front of the renovated library.', '图书馆翻新以后，正门前的环形广场。']],
  ['lake', ['The campus pond', '校园池塘'], -183, -428, 34, ['Quiet water with a fountain and ducks, beside the residence halls. People come here to read.', '宿舍旁边的池塘，有喷泉和鸭子，很安静，常有人来看书。']],
  ['stadium', ['Provost Umphrey Stadium', 'Provost Umphrey 体育场'], 398, 366, 24, ['Opened in 1964 as Cardinal Stadium and now holds about 16,000 people. The field is named for W.S. "Bud" Leonard. You can climb the stands.', '1964 年启用，当时叫 Cardinal Stadium，现在能坐大约 16,000 人。球场以 W.S. "Bud" Leonard 命名。可以走上看台。']],
  ['monument', ['Lucas Gusher Monument', 'Lucas 自喷井纪念碑'], -447, -771, 12, ['Granite, for the well that started the Texas oil boom. It used to stand at the well itself and moved here in 1978.', '花岗岩纪念碑，纪念开启德州石油时代的那口井。原来立在井边，1978 年搬到这里。']],
  ['derrick', ['The derrick', '木井架'], -477, -900, 7, ['A copy of the wooden rig. The gusher here throws water, not oil. Press E to set it off.', '仿建的木井架。这里喷的是水，不是油。按 E 看一次。']],
];
export const TOUR = ['wayne-a-reaud-building', 'nancy-and-ken-evans-welcome-center', 'dade-phelan-building', 'setzer-student-center', 'sheila-umphrey-recreational-sports-center', 'communication', 'quad', 'mary-john-gray-library', 'brooks-shivers-dining-hall', 'science-technology-building', 'campbell-hall-cardinal-village-iv'];
