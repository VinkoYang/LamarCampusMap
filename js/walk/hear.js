// Overheard talk. Stand near a group and you hear what they say: a bubble over whoever speaks, and a voice.
// The voices are recordings in data/voice/, made by tools/build_voices.py: <set><talk>-<line>-<f or m>.mp3. Change a line here, then record it again.
// The people and what they say about themselves are made up; what they say about the campus is from guide.js.
import { zh } from './i18n.js';
const L = s => s.trim().split('\n').map(l => { const [w, en, cn] = l.split('|').map(x => x.trim()); return [+w, en, cn]; });
export const TALK = [`
0|Did you start the lab report?|实验报告你开始写了吗？
1|I opened the file. That counts.|我打开文件了，这也算吧。
0|It is due tonight.|今晚就要交。
1|Then the library it is. Fish bowl, eight o'clock?|那去图书馆吧，八点，"鱼缸"见？`, `
0|Where are we eating?|去哪吃？
1|Dining hall. All you can eat, and I can eat a lot.|食堂，自助的，我很能吃。
0|Setzer has more choice.|Setzer 选择多一点。
1|Setzer has a longer line.|Setzer 队也长一点。`, `
0|I changed my major again.|我又换专业了。
1|Again? To what?|又换？换成什么？
0|Industrial engineering. They want everything to waste less time.|工业工程，他们就想让什么事都别浪费时间。
1|You? You were late today.|你？你今天就迟到了。`, `
0|Have you been up to the eighth floor of the library?|你上过图书馆八楼吗？
1|There is an eighth floor?|还有八楼？
0|You can see the whole campus from there.|从那能看到整个校园。`, `
0|My roommate prints dragons in the Bird House.|我室友在 Bird House 打印龙。
1|Is that a class?|那是一门课？
0|It is the maker space. You just need an idea.|是创客空间，有想法就能去。`, `
0|Ten laps upstairs make a mile, right?|楼上跑道十圈是一英里对吧？
1|Yes. I did three.|对，我跑了三圈。
0|Three miles?|三英里？
1|Three laps.|三圈。`, `
0|The squirrel took my sandwich. In front of everybody.|松鼠抢了我的三明治，当着所有人的面。
1|Which squirrel?|哪只？
0|He looked straight at me. I will know him.|它直直看着我，我认得它。`, `
0|Are you going to the game?|球赛你去吗？
1|If I can find my red shirt.|找得到红衣服就去。
0|Everybody here has a red shirt.|这里谁没有红衣服。`, `
0|Career center looked at my resume.|就业中心帮我看了简历。
1|And?|怎么样？
0|They said good things about one line.|他们夸了其中一行。
1|Which one?|哪一行？
0|My name.|我的名字。`, `
0|Who is the big bronze head on the Quad?|Quad 上那个大铜头是谁？
1|Mirabeau Lamar. The school is named after him.|Mirabeau Lamar，学校的名字就是他的。
0|I have been saying hello to him for two years.|我跟他打了两年招呼了。`, `
0|Do you know where I hand in this form?|这张表交到哪你知道吗？
1|Wimberly. It is always Wimberly.|Wimberly，永远是 Wimberly。`, `
0|It is so humid my notes are bending.|潮得我的笔记都卷了。
1|That is Beaumont. You get used to it.|博蒙特就这样，习惯就好。
0|How long did it take you?|你花了多久习惯的？
1|I will tell you when it happens.|等我习惯了告诉你。`].map(L);
export const SHOW = [`
0|Come closer, I promise this is short!|靠近一点，我保证很短！
0|We are the robotics club. We build things, and then we find out why they fall over.|我们是机器人社，先造出来，再研究它为什么倒。
0|You do not need experience. You need a free evening and some patience.|不需要经验，只需要一个晚上和一点耐心。
0|Questions? No? Then who wants to drive one?|有问题吗？没有？那谁想开一开？`, `
0|Hello everybody! Blue phones. Who knows what they are for?|大家好！蓝色的柱子，谁知道是干什么的？
0|Press the button and you talk to the campus police. There are thirty-eight of them.|按下去就能跟校警通话，全校有三十八根。
0|Please find the one closest to where you park.|请记住离你停车位最近的那一根。`, `
0|The museum up the road has a gusher that still goes off.|北边那个博物馆有口"油井"，现在还能喷。
0|It throws water now, so bring a towel, not a bucket.|现在喷的是水，带毛巾去，别带桶。
0|The real one started the Texas oil boom. Go and see it.|真的那口井开启了德州的石油时代，去看看吧。`, `
0|This week we read outside, by the pond.|这周我们到户外看书，就在池塘边。
0|Bring any book. Bring no homework.|带哪本书都行，别带作业。
0|The ducks are members too.|鸭子也是会员。`].map(L);
export const DANCE = [`
0|From the top! Five, six, seven, eight!|从头来！五，六，七，八！
1|Is it left first or right first?|先左还是先右？
0|Yes!|对！`, `
1|People are watching.|有人在看呢。
0|Good. Smile!|正好，笑一个！`, `
0|Join in, nobody here can dance either!|一起来，反正这里谁也不会跳！
1|Speak for yourself.|你说你自己吧。`].map(L);
export const HALL = [`
0|Is this seat free?|这里有人吗？
1|It is now. I was saving it for my bag.|现在没了，刚才给我的包占的。`, `
0|There is a ballroom upstairs, did you know?|楼上有个宴会厅，你知道吗？
1|For what?|干什么用的？
0|Dinners, talks. And one time, forty people learning salsa.|晚宴、讲座，还有一次四十个人学跳舞。`, `
0|Smoothie or coffee?|冰沙还是咖啡？
1|I have two exams.|我有两场考试。
0|So, both.|那就都要。`].map(L);

for (const [k, S] of [['t', TALK], ['s', SHOW], ['d', DANCE], ['h', HALL]]) S.forEach((T, i) => { T.id = k + i; });
const any = L => L[Math.random() * L.length | 0];
export class Hear {
  constructor(el, sound) { this.el = el; this.sound = sound; this.u = null; this.used = []; this.on = true; this.n = 0; }
  file(k, c) { return `data/voice/en/${this.s.id}-${k}-${c.p.sex === 'f' ? 'f' : 'm'}.mp3`; }
  say(line, c) {
    const t = line[zh() ? 2 : 1], b = this.on && this.sound.clip(this.file(this.k, c)); this.text = t; this.c = c; this.t = b ? b.duration + .5 : zh() ? 1.1 + t.length * .19 : 1.2 + t.length * .058; this.el.textContent = t; this.el.classList.add('on'); this.n++; if (b) this.sound.speak(b);
  }
  stop() { if (!this.u) return; this.u.heard = false; this.u = null; this.el.classList.remove('on'); this.sound.speak(null); }
  // groups: { M: [{p}], kind, role }; the talk moves the group's own speaker mark so that lips and hands agree
  update(dt, P, groups, cam, w, h, quiet) {
    const near = u => { let d = 99; for (const c of u.M) d = Math.min(d, Math.hypot(c.p.pos.x - P.x, c.p.pos.z - P.z)); return d; };
    if (this.u && (quiet || !groups.includes(this.u) || near(this.u) > 10 || this.u.M.length < 2 || this.u.M.some(c => c.talk))) this.stop(); this.rest = (this.rest || 0) - dt;
    if (!this.u && !quiet && this.rest < 0) { this.rest = .3; let b = null, D = 7; for (const u of groups) if (u.M.length > 1 && !u.M.some(c => c.talk) && (u.told || 0) < 2) { const d = near(u); if (d < D) { D = d; b = u; } } if (b) { const S = b.kind === 'show' ? SHOW : b.kind === 'dance' ? DANCE : b.kind === 'hall' ? HALL : TALK, F = S.filter(s => !this.used.includes(s)); this.s = any(F.length ? F : S); this.used.push(this.s); if (this.used.length > 12) this.used.shift(); this.u = b; b.heard = true; b.told = (b.told || 0) + 1; this.k = -1; this.t = .4; this.wait = 2.5; if (this.on) this.s.forEach((l, k) => this.sound.clip(this.file(k, b.M[l[0] % b.M.length]))); } }
    const u = this.u; if (!u) return; this.t -= dt; if (this.t < .45 && this.k >= 0) this.el.classList.remove('on');
    if (this.k < 0 && this.t <= 0 && this.on && (this.wait -= dt) > 0 && this.sound.clip(this.file(0, u.M[this.s[0][0] % u.M.length])) === null) return;   // the first recording is still on its way
    if (this.t <= 0) { this.k++; const l = this.s[this.k]; if (!l) { this.stop(); this.rest = 5; return; } const i = l[0] % u.M.length; u.who = i; u.quiet = false; this.say(l, u.M[i]); u.say = this.t; }
    const c = this.c; if (this.k < 0 || !c) return; { const dx = c.p.pos.x - P.x, dz = c.p.pos.z - P.z, d = Math.hypot(dx, dz), e = cam.matrixWorld.elements; this.sound.heard(Math.max(0, 1 - d / 10.5) ** 1.3, (dx * e[0] + dz * e[2]) / (d + 1.5) * .7); } const v = this.v ||= cam.position.clone(); v.set(c.p.pos.x, c.p.pos.y + 1.98 * (c.p.size || 1) - (c.role === 'sit' ? .5 : 0), c.p.pos.z).project(cam); const ok = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.2, W = Math.min(280, w * .6) / 2 + 8; this.el.style.transform = `translate(${Math.max(W, Math.min(w - W, (v.x * .5 + .5) * w)).toFixed(1)}px, ${Math.max(90, Math.min(h - 150, (.5 - v.y * .5) * h)).toFixed(1)}px) translate(-50%, -100%)`; this.el.classList.toggle('off', !ok);
  }
}
