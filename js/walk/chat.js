// What people on campus say. The people and their lives are made up; lines under FACTS are about the real campus and carry their source.
import { zh } from './i18n.js'; import { courses, event } from './studies.js';

const any = L => L[Math.random() * L.length | 0], tx = p => p[zh() ? 1 : 0];
let recent = [];
// a line this visitor has not heard lately
const fresh = L => { const f = L.filter(p => !recent.includes(p[0])), p = any(f.length ? f : L); recent.push(p[0]); if (recent.length > 40) recent.shift(); return tx(p); };

const WHO = [
  ['Mechanical engineering, junior', '机械工程，大三', [['I spend half my week in the machine shop.', '我半个星期都泡在机加工车间。'], ['Heat transfer is trying to end me.', '传热学快把我送走了。']]],
  ['Nursing, senior', '护理，大四', [['Clinicals start at six in the morning. I have forgotten what sleep is.', '临床实习早上六点开始，我都忘了睡觉是什么。'], ['I practise taking blood pressure on my roommate.', '我拿室友练量血压。']]],
  ['Music, sophomore', '音乐，大二', [['I play the trombone. My neighbours know.', '我吹长号。邻居都知道。'], ['I have a recital coming up and my hands already shake.', '快独奏会了，手已经开始抖。']]],
  ['Computer science, freshman', '计算机，大一', [['My first program had one bug. Then I fixed it and had nine.', '我第一个程序有一个 bug，修完以后有九个。'], ['I came for games and stayed for algorithms.', '我是冲着做游戏来的，结果留下来学算法。']]],
  ['Industrial engineering, graduate student', '工业工程，研究生', [['I look at any queue and start timing it.', '我看到排队就忍不住掐表。'], ['I am simulating a coffee line. For science.', '我在仿真一条买咖啡的队。为了科学。']]],
  ['Education, junior', '教育，大三', [['I am student teaching second graders. They ask better questions than we do.', '我在带二年级实习，他们问的问题比我们好。'], ['I own more stickers than anyone here.', '我的贴纸比这里谁都多。']]],
  ['Biology, senior', '生物，大四', [['I count birds on the lawn between classes. It is for a project, mostly.', '课间我在草坪上数鸟。基本上是为了作业。'], ['Ask me about frogs. Please.', '问我青蛙的事吧，求你了。']]],
  ['Visiting my sister', '来看妹妹的', [['I do not go here. I just like the trees.', '我不是这里的学生，就是喜欢这些树。'], ['My sister said ten minutes. That was an hour ago.', '我妹说十分钟，那是一小时前的事了。']]],
  ['Art, sophomore', '艺术，大二', [['I draw people on benches. You would be easy, you stand still.', '我画坐长椅的人。你很好画，站着不动。'], ['Everything I own has paint on it.', '我所有东西上都有颜料。']]],
  ['Chemical engineering, junior', '化学工程，大三', [['Half my family works at the refineries. I am next.', '我家一半人在炼油厂上班，下一个是我。'], ['I dream in mass balances now.', '我现在做梦都在算物料平衡。']]],
  ['Business, senior', '商科，大四', [['I have a suit, one interview and no plan.', '我有一套西装、一场面试，没有计划。'], ['Group projects taught me patience. And spreadsheets.', '小组作业教会我耐心，还有电子表格。']]],
  ['Works on campus', '在学校上班', [['I have walked this path a thousand times. I still like it.', '这条路我走过上千遍，还是喜欢。'], ['I take my lunch outside whenever it is not raining.', '只要不下雨，我就到外面吃午饭。']]],
];
const LOOK = ['calm', 'busy', 'funny'];

const HELLO = {
  morning: [['Morning! You look awake. Teach me.', '早！你看着挺精神，教教我。'], ['Good morning! Coffee first, then words.', '早上好！先咖啡，再说话。'], ['Hey, early bird.', '嗨，早起的鸟儿。']],
  noon: [['Hey! Going to lunch?', '嗨！去吃午饭吗？'], ['Hi there. Good time to be outside.', '你好，这时候在外面正好。'], ['Hello! It gets busy around now.', '你好！这会儿人最多。']],
  after: [['Hey, how is it going?', '嗨，最近怎么样？'], ['Hi! Need anything?', '你好！需要帮忙吗？'], ['Hello! One more class and I am free.', '你好！再上一节课就自由了。'], ['Oh, hi. I was somewhere else in my head.', '哦，嗨，我刚走神了。']],
  evening: [['Good evening!', '晚上好！'], ['Hey. Nice light at this hour.', '嗨，这会儿光线真好。'], ['Hi! Heading home?', '嗨！回家吗？']],
  night: [['You are out late too?', '你也这么晚还在外面？'], ['Hey. Quiet tonight.', '嗨，今晚真安静。'], ['Hi. The library called me. I answered.', '嗨，图书馆叫我，我就去了。']],
};
const WX = {
  rain: [['I forgot my umbrella. Again.', '我又忘带伞了。'], ['The covered walks are my best friends today.', '今天长廊是我最好的朋友。'], ['My shoes gave up ten minutes ago.', '我的鞋十分钟前就放弃了。']],
  drizzle: [['Is this rain or is the air just wet?', '这算下雨，还是空气太湿？'], ['Not enough rain to run. Enough to complain.', '不够跑起来，够抱怨几句。']],
  snow: [['Snow! In Beaumont! Take a photo of everything!', '下雪了！博蒙特！什么都拍下来！'], ['Nobody here owns a real coat.', '这里没人有像样的大衣。']],
  fog: [['I walked past my own building.', '我刚才走过了自己的楼。'], ['It feels like a film today.', '今天像在电影里。']],
  high: [['Look west in a little while. The sky is going to show off.', '过一会儿往西看，天空要表演了。'], ['Those thin clouds make the best sunsets.', '这种薄云，晚霞最好看。']],
  overcast: [['Good weather for photos, no hard shadows.', '适合拍照，没有硬影子。'], ['Grey, but not cold. I will take it.', '灰蒙蒙的，但不冷，行吧。']],
  partly: [['Sun, shade, sun, shade. I like it.', '一会儿太阳一会儿阴，我喜欢。']],
  clear: [['Not a cloud. Find some shade by noon.', '一朵云都没有，中午记得找阴凉。'], ['On a day like this nobody wants to be in class.', '这种天谁想上课。']],
};
const YEAR = [[['The new leaves came out almost overnight.', '新叶子几乎一夜就长出来了。'], ['Everyone is outside again. That is spring.', '大家又都出来了，春天就是这样。']], [['Walk slowly. The humidity wins if you hurry.', '慢点走，一着急就输给湿气。'], ['I plan my day around air conditioning.', '我按空调安排一天的行程。']], [['I love stepping on the leaves. Do not tell anyone.', '我喜欢踩落叶，别告诉别人。'], ['It finally feels like you can breathe.', '终于能喘口气了。']], [['This is our cold. People up north laugh at us.', '这就是我们的冷，北方人会笑。'], ['The oaks stay green all winter. That still surprises me.', '橡树整个冬天都是绿的，我现在还觉得新鲜。']]];
const DO = [
  [['I throw a disc on the Quad when I can. You should try.', '有空我就在 Quad 扔飞盘，你也该试试。'], ['There is always a disc around if you ask.', '开口问，总有人带着飞盘。']],
  [['I ride a bicycle around the edge at sunset.', '傍晚我沿着校园边上骑车。'], ['Take a bicycle from a rack and just go.', '从车架上骑一辆，随便去哪。']],
  [['I sit by the pond on the south side. Hardly anyone goes there.', '我去南边的池塘坐着，几乎没人去。'], ['The pond is good for thinking.', '池塘边适合想事情。']],
  [['I feed nobody. The squirrels pretend otherwise.', '我谁都没喂，松鼠假装我喂了。'], ['One squirrel here knows my face.', '这里有只松鼠认识我。']],
  [['Football Saturdays. Loud, hot, great.', '周六看橄榄球，又吵又热，特别好。'], ['Come to a game once, even if you do not know the rules.', '不懂规则也该来看一场。']],
  [['Nap in the car between classes. Do not judge.', '课间在车里睡一觉，别笑话我。'], ['I call my grandmother while I walk. She thinks I exercise.', '我边走边给奶奶打电话，她以为我在锻炼。']],
];
const TIP = [
  [['Go up the stairs at the library and look back at the lawn.', '走上图书馆台阶，回头看看草坪。']], [['When it rains, follow the covered walk from Cherry to Maes.', '下雨就走 Cherry 到 Maes 的长廊。']],
  [['See the oil town in the south-west corner. It has its own derrick.', '去西南角看石油小镇，那里有自己的井架。']], [['Stand in the stadium when it is empty. It is strangely calm.', '空的时候去球场站一会儿，出奇地安静。']],
  [['The Quad at sunset. That is the whole tip.', '傍晚的 Quad。建议就这一条。']], [['Parking is easier if you like walking.', '爱走路的话，停车就容易多了。']],
  [['Look up. The oak branches cross right over the path.', '抬头看，橡树枝从路上面横过去。']], [['Take the bus one full loop. Free tour.', '坐公交转一整圈，等于免费游览。']],
];
// source in the comment after each line
const FACTS = [
  ['The big bronze head on the Quad is Mirabeau B. Lamar. David Cargill, a Beaumont sculptor, made it.', 'Quad 上的青铜大头像是 Mirabeau B. Lamar，作者是博蒙特雕塑家 David Cargill。'],                          // lamar.edu/public-art
  ['The university is named for Mirabeau B. Lamar, the second president of the Republic of Texas.', '学校的名字来自 Mirabeau B. Lamar，德克萨斯共和国第二任总统。'],                                              // lamar.edu/about-lu/history
  ['The stadium opened in 1964 as Cardinal Stadium. It holds about sixteen thousand people now.', '球场 1964 年启用，当时叫 Cardinal Stadium，现在大约能坐一万六千人。'],                                    // lamar.edu athletics page, Wikipedia
  ['The granite monument to the Lucas Gusher used to stand at the well itself. They moved it to the museum in 1978.', 'Lucas 自喷井的花岗岩纪念碑原来立在井边，1978 年才搬到博物馆。'],                     // Spindletop-Gladys City museum
  ['The Setzer Student Center is named for Richard W. Setzer, a former president of the university.', 'Setzer 学生中心以前校长 Richard W. Setzer 命名。'],                                                       // lamar.edu/students/student-affairs/setzer-student-center/about/history.html (president 1967-69)
  ['The buildings at the Boomtown Museum are copies of ones that stood in the oil town around 1901.', '石油小镇博物馆的房子，是照 1901 年前后镇上的房子仿建的。'],                                              // beaumontcvb.com
];
const AGAIN = [['You again! Did you find it?', '又是你！找到了吗？'], ['Oh good, it is you.', '哦，是你啊，太好了。'], ['We should stop meeting like this.', '我们老这样碰面可不行。']];
const BYE = [['See you around!', '回头见！'], ['Take care!', '保重！'], ['Have a good one!', '祝你今天愉快！'], ['Do not be a stranger.', '常来啊。'], ['Good luck out there.', '一路顺利。']];
const GROUP = [['We are arguing about lunch. It is serious.', '我们在争午饭吃什么，很严肃。'], ['We have a test in an hour and nobody has started.', '一小时后考试，没人开始复习。'], ['He says it is a good film. It is not.', '他说那电影好看，其实不好看。'], ['We are planning a road trip to the coast.', '我们在计划去海边。'], ['Group project. Pray for us.', '小组作业，为我们祈祷吧。']];
const RUN = [['Whoa, slow down! Are you late?', '哇，慢点！要迟到了？'], ['Running? In this heat?', '跑步？这么热？'], ['Is someone chasing you?', '有人追你吗？']];
const SIT = [['I am not lazy, I am on a break.', '我不是懒，是在休息。'], ['There is room on the bench if you want it.', '长椅还有位置，想坐就坐。'], ['Best seat on campus, right here.', '全校最好的位子就在这。']];

export function persona(c) { if (!c.who) { const i = Math.random() * WHO.length | 0; c.who = { i, mood: any(LOOK), met: 0, told: 0, does: any(DO) }; } return c.who; }
// people at work indoors: what they are called, what they say first and what they can be asked. a: { name, list, point } of the building
const JOBS = {
  desk: { name: ['Information desk', '服务台'], hello: ['Welcome to the Setzer Student Center. What can I help you find?', 'Hi there! Information desk. Ask me anything.', 'Good to see you. Are you looking for something?'], again: ['Welcome back. Did you find it?', 'Hello again. What else can I look up for you?'], topics: [
    ['What is in this building?', (c, a) => `The campus map lists ${a.list} here. The food court is on this floor.`],
    ['Where can I get food?', (c, a) => { a.point('food'); return 'Down the hall that way. Look for the FOOD COURT sign.'; }],
    ['Where is the Live Oak Ballroom?', (c, a) => { a.point('ballroom'); return 'Over there on this floor, room 110. The board next to my desk shows the other rooms.'; }],
    ['Where are the meeting rooms?', (c, a) => { a.point('rooms'); return 'Rooms 120 to 127 are that way. Neches, Sabine II, Bayou South and Cypress I are on the board.'; }],
    ['When are you open?', () => 'Hours change with the term and the holidays, so check lamar.edu before you come.'],
    ['What do people ask you most?', () => fresh([['Where the food is. Then where the ballroom is. Then where they left their keys.', ''], ['"Is this the library?" It is not, but I can point you to it.', '']])]] },
  cook: { name: ['Food counter', '餐台'], hello: ['Hi! What can I get you?', 'Next, please! What sounds good?'], again: ['Back for seconds?', 'Hungry again? Good.'], topics: [
    ['What is good today?', () => fresh([['Whatever just came out. It is hot and it goes fast.', ''], ['Get in line before noon and you can have your pick.', '']])],
    ['When is it busy?', () => 'Right around noon, when the classes let out.'],
    ['How is your day going?', () => fresh([['On my feet since morning, but the people are nice.', ''], ['Busy. I like busy.', '']])]] },
  keeper: { name: ['Storekeeper', '店主'], hello: ['Come in, come in. Mind the mud on your boots.', 'Welcome to Gladys City, friend.'], again: ['Back again? Make yourself at home.'], topics: [
    ['What is this place?', () => 'Gladys City, the boomtown by the Spindletop oil field, as folks remember it from 1901.'],
    ['What happened at Spindletop?', () => 'The Lucas gusher came in on January 10, 1901, and oil shot up over the derrick for days.'],
    ['How is business?', () => fresh([['Everybody wants boots, rope and a bed, and there is not enough of any of them.', ''], ['Better than before the oil. Louder, too.', '']])]] },
};
export const job = c => JOBS[c.job];
export const topics = c => job(c)?.topics || TOPICS;
export const label = c => c.tag ? tx(c.tag) : c.job ? tx(job(c).name) : tx(WHO[persona(c).i]);
// x = { hour, weather, season, wet, group, sit, ran }
export function hello(c, x) {
  const w = persona(c); w.met++; const j = job(c); if (j) return any(w.met > 1 ? j.again : j.hello); if (w.met > 1) return fresh(AGAIN); if (x.ran) return fresh(RUN); if (x.sit && Math.random() < .6) return fresh(SIT); if (x.group && Math.random() < .5) return fresh(GROUP);
  if (Math.random() < .35 && WX[x.weather]) return fresh(WX[x.weather]); const h = x.hour; return fresh(HELLO[h < 5 || h >= 21.5 ? 'night' : h < 11 ? 'morning' : h < 13.6 ? 'noon' : h < 17.3 ? 'after' : 'evening']);
}
export const bye = () => fresh(BYE);
export const TOPICS = [
  [['About you', '聊聊你'], c => { const w = persona(c); return fresh(WHO[w.i][2]); }],
  [['What are you taking this term?', '这学期上什么课？'], c => { const L = courses(WHO[persona(c).i][0]); return L ? fresh(L.map(s => [s, s])) : fresh([['No classes for me. I am just here for the trees.', ''], ['I am not a student, but I hear a lot of lectures through open doors.', '']]); }],
  [['Anything going on around here?', '最近有什么活动？'], (c, x) => fresh(event(x.season).map(s => [s, s]))],
  [['What do you do here for fun?', '平时在这玩什么？'], c => fresh(persona(c).does)],
  [['How about this weather?', '今天天气怎么样？'], (c, x) => fresh([...(WX[x.weather] || []), ...YEAR[Math.round(x.season) % 4]])],
  [['Any tips?', '有什么推荐？'], () => fresh(TIP.map(q => q[0]))],
  [['Tell me something about Lamar', '讲点 Lamar 的事'], () => fresh(FACTS)],
];
export const tr = p => tx(p);
