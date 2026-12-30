// All sound but the voices is made in the browser. Loops of shaped noise and small synthesized events, on three buses:
// weather (rain, wind), campus (birds, insects, traffic) and what you do yourself (steps, bicycle).
let A, out, wx, amb, own, shelter, hush, talkBus, B = {}, L = {}, off = false;
const get = (k, d) => +(localStorage.getItem('walk-' + k) ?? d), V = { vol: get('vol', .6), wx: get('vol-wx', .8), amb: get('vol-amb', .8) };
const R = Math.random, rnd = (a, b) => a + R() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const volume = (v, k = 'vol') => { if (v !== undefined) { V[k] = v; localStorage.setItem(k === 'vol' ? 'walk-vol' : 'walk-vol-' + k, v); const g = { vol: out, wx, amb }[k]; if (g) g.gain.setTargetAtTime(v, A.currentTime, .1); } return V[k]; };

// ── loops ──
function make() {
  const sr = A.sampleRate, buf = (sec, fn, ch = 2) => { const b = A.createBuffer(ch, sr * sec | 0, sr); for (let c = 0; c < ch; c++) fn(b.getChannelData(c), c); return b; };
  // one grain per drop, wrapped so the loop has no seam
  const drops = (sec, per, len, grain) => buf(sec, d => { const n = d.length, m = per * sec; for (let i = 0; i < m; i++) { const at = R() * n | 0, amp = .15 + .85 * R() ** 3, w = rnd(.7, 1.4), k1 = len * sr | 0; for (let k = 0; k < k1; k++) d[(at + k) % n] += amp * grain(k / sr, w, k); } });
  const white = () => R() * 2 - 1;
  B.white = buf(4, d => { for (let i = 0; i < d.length; i++) d[i] = white(); });
  B.brown = buf(6, d => { let b = 0; const n = d.length; for (let i = 0; i < n; i++) { b = (b + .02 * white()) / 1.02; d[i] = b * 3.5; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } }); B.brown.end = 6 - 4000 / sr;
  B.hard = drops(5, 420, .006, (t, w) => white() * Math.exp(-t * 900 * w));                                                    // drops on pavement: short bright ticks
  B.soft = drops(5, 260, .018, (t, w) => Math.sin(6.283 * 900 * w * t) * Math.exp(-t * 330) * .8 + white() * .25 * Math.exp(-t * 500));   // on leaves and grass: duller pats
  B.roof = drops(5, 150, .05, (t, w) => (Math.sin(6.283 * 310 * w * t) + .5 * Math.sin(6.283 * 740 * w * t)) * Math.exp(-t * 95) + white() * .3 * Math.exp(-t * 700));   // on a metal canopy: hollow knocks
  B.night = buf(8, (d, c) => { for (const [f, rate, on, amp] of c ? [[4350, 27, .55, .5], [5200, 34, .7, .22]] : [[4700, 30, .6, .5], [3950, 22, .5, .25]]) for (let i = 0; i < d.length; i++) { const t = i / sr, chirp = (t * (1 + f % 7 * .06) % 1) < on * .7 ? 1 : 0, p = Math.max(0, Math.sin(6.283 * rate * t)); d[i] += Math.sin(6.283 * f * t) * p * p * chirp * amp; } });
  B.cicada = buf(8, d => { let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, sw = .5 - .5 * Math.cos(6.283 * t / 8), n = white(); y += (n - y) * .55; d[i] = (n - y) * (.35 + .65 * Math.abs(Math.sin(6.283 * 58 * t))) * (.25 + .75 * sw); } });
}
const node = { gain: g => { const n = A.createGain(); n.gain.value = g; return n; }, filt: (type, f, q = .7) => { const n = A.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, pan: p => { const n = A.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; } };
const wire = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
function bed(name, buf, to, ...f) { const s = A.createBufferSource(), g = node.gain(0); s.buffer = B[buf]; s.loop = true; s.loopEnd = B[buf].end || B[buf].duration; wire(s, ...f, g, to); s.start(0, R() * 2); L[name] = { g, f, s }; }
export function start(ctx) {
  if (A && !ctx) { wake(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!ctx && !X) return; off = !!ctx; A = ctx || new X(); L = {}; CW = null; make(); if (!off) hook();
  const lim = A.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .25; out = node.gain(V.vol); wire(out, lim, A.destination);
  wx = node.gain(V.wx); shelter = node.filt('lowpass', 19000, .4); amb = node.gain(V.amb); hush = node.filt('lowpass', 19000, .4); const lift = node.gain(1.9); own = node.gain(1); wire(shelter, wx, out); wire(hush, lift, amb, out); own.connect(out); talkBus = lift;
  const f = node.filt;
  bed('air', 'white', shelter, f('highpass', 1100, .5), f('lowpass', 7500, .5)); bed('body', 'brown', shelter, f('lowpass', 520), f('highpass', 60)); bed('hard', 'hard', shelter, f('highpass', 1500, .5)); bed('soft', 'soft', shelter, f('lowpass', 3200, .5)); bed('leaf', 'soft', shelter, f('bandpass', 2300, .5)); bed('roof', 'roof', wx, f('lowpass', 2600, .5));
  bed('low', 'brown', shelter, f('bandpass', 170, .6)); bed('howl', 'white', shelter, f('bandpass', 420, 5)); bed('flap', 'brown', shelter, f('bandpass', 420, 1.1));
  bed('road', 'brown', hush, f('lowpass', 230, .7)); bed('spray', 'white', hush, f('bandpass', 2600, .6)); bed('cricket', 'night', hush); bed('cicada', 'cicada', hush, f('bandpass', 5600, 1.4)); bed('wheel', 'white', own, f('bandpass', 900, 1.2)); bed('ear', 'brown', own, f('bandpass', 480, .5));
}
const lvl = (k, v, T = .45) => L[k].g.gain.setTargetAtTime(on(k) ? v : 0, A.currentTime, T), tune = (k, i, v, T = .5) => L[k].f[i].frequency.setTargetAtTime(v, A.currentTime, T);

// ── events ──
function hit(f, dur, g, type = 'lowpass', q = .8, to = own, at = 0, pan = 0) { const t = A.currentTime + at, s = A.createBufferSource(), v = node.gain(0); s.buffer = B.white; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.006, dur * .2)); v.gain.exponentialRampToValueAtTime(.0004, t + dur); wire(s, node.filt(type, f, q), v, ...(pan ? [node.pan(pan)] : []), to); s.start(t, R() * 3, dur + .05); }
function tone(f0, f1, dur, g, at = 0, type = 'sine', to = own, pan = 0, rise = .2) { const t = A.currentTime + at, o = A.createOscillator(), v = node.gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + dur * rise); v.gain.exponentialRampToValueAtTime(.0004, t + dur); wire(o, v, ...(pan ? [node.pan(pan)] : []), to); o.start(t); o.stop(t + dur + .03); }

const birds = [
  (g, p, to = hush) => { const f = rnd(2400, 3600); let t = 0; for (let i = 0, n = 5 + R() * 6 | 0; i < n; i++) { const a = f * rnd(.8, 1.25); tone(a, a * rnd(.75, 1.3), rnd(.07, .14), g, t, 'sine', to, p); t += rnd(.1, .19); } },                    // a warble
  (g, p, to = hush) => { const f = rnd(2000, 4000), k = rnd(.6, 1.5), n = 3 + R() * 4 | 0; for (let i = 0; i < n; i++) { tone(f, f * k, .1, g, i * .21, 'sine', to, p); tone(f * 1.3, f * 1.3 / k, .07, g * .7, i * .21 + .1, 'sine', to, p); } },   // one phrase said again and again, like a mockingbird
  (g, p, to = hush) => { const f = rnd(470, 540); [[0, .32, 1], [.38, .5, 1.22], [1.05, .45, 1], [1.7, .45, .98]].forEach(([t, d, k]) => tone(f * k, f * k * .95, d, g * 1.5, t, 'sine', to, p, .3)); },                                  // a dove
  (g, p, to = hush) => { const f = rnd(3600, 5200); for (let i = 0; i < 2 + R() * 3; i++) tone(f, f * .72, .05, g * .9, i * .11, 'triangle', to, p); },                                                                            // chips
];
const drip = (g, p) => { const f = rnd(700, 1500); tone(f, f * rnd(1.5, 2.1), .045, g, 0, 'sine', wx, p, .1); hit(rnd(2500, 5000), .02, g * .4, 'bandpass', 1, wx, .002, p); };
const clank = (g, p) => { const k = rnd(.94, 1.06); for (const [f, a, d] of [[1870, 1, .34], [3140, .6, .22], [5230, .35, .12]]) tone(f * k, f * k * .998, d, g * a, 0, 'sine', shelter, p, .01); };
function step(s, synth) {
  const run = s.speed > 2.6 ? 1.35 : 1, to = own; if (!synth && tread(s, run)) return wetStep(s, run, to);
  if (s.snow > .35) { for (let i = 0; i < 7; i++) hit(rnd(900, 2600), rnd(.02, .05), .10 * run * R(), 'bandpass', 1.2, to, i * .017); hit(260, .11, .10 * run, 'lowpass', .8, to); return; }
  if (s.grass) { hit(720, .11, .085 * run, 'lowpass', .8, to); hit(2600, .07, .018 * run, 'bandpass', .7, to, .02); } else { hit(1400, .045, .10 * run, 'lowpass', .8, to); hit(900, .05, .055 * run, 'lowpass', .8, to, .055); }
  wetStep(s, run, to, true);
}
function wetStep(s, run, to, synth) {
  if (s.wet > .3 && !s.under && !s.room) { const k = s.grass ? .5 : 1; hit(rnd(1500, 2300), .13, .10 * k * s.wet * run, 'bandpass', .8, to, .01); if (R() < .45 * s.wet) { hit(rnd(2800, 4200), .2, .09 * k, 'highpass', .5, to, .03); tone(rnd(380, 620), rnd(800, 1200), .06, .05 * k, .05); } }
  else if (synth && s.litter > .15) for (let i = 0; i < 6; i++) hit(rnd(3000, 6500), rnd(.008, .03), .085 * s.litter * R(), 'highpass', .6, to, rnd(0, .13));
}
// Recorded birds and steps (data/sound/birds.mp3, steps.mp3, tools/audio/birds.py, steps.py); the synthesized ones above
// stand in while the files load or if they fail. Birds of the trees sing where there is leaf cover, birds of the open on lawns
// and lots; doves and cardinals most in the morning; at night only the mockingbird. A bird further away is quieter and duller.
const SONG = { cardinal: [3, 1], mockingbird: [2, 2.5], grackle: [.5, 3], bluejay: [1.5, .6], redwing: [.2, .8], wren: [2, .4], woodpecker: [1, .1], wwdove: [.8, 1.5], mdove: [.6, 1], sparrow: [.3, 1.2] };
const SONG_K = 4.2, STEP_K = .035, last = {};   // set on 2026-12-26 against the synthesized ones: steps the same loudest-50-ms RMS, birds 2.7 dB under it (their peaks are 4.7 dB higher)
function pick(name, pre) { const all = Object.keys(BANK[name].c).filter(k => k.startsWith(pre + '-')), ks = all.length > 1 ? all.filter(k => k !== last[pre]) : all; return last[pre] = ks[R() * ks.length | 0]; }   // never the same one twice running
// which bird: by the time of day, and by where it sits (kind: 'tree', 'open', 'dove'; none: by the leaf cover around you, as before)
function species(s, kind) {
  const morn = s.hour > 5.5 && s.hour < 10 ? 1.6 : 1; let sum = 0; const w = Object.entries(SONG).map(([k, [t, o]]) => { let v = kind === 'tree' ? t : kind === 'open' ? (/dove/.test(k) ? 0 : o) : kind === 'dove' ? (/dove/.test(k) ? 1 : 0) : t * s.trees + o * (1 - s.trees); if (/dove|cardinal/.test(k)) v *= morn; if (s.night > .5 && k !== 'mockingbird') v *= .03; return [k, sum += v]; });
  const r = R() * sum; return (w.find(([, c]) => c >= r) || w[0])[0];
}
// at: a placed bird (sing1), whose chain sets distance, darkness and side; without it a level g and a fixed side p, as until 2026-12-28
function song(g, p, s, want, at) {
  if (!BANK.birds) return false; const b = want || species(s), k = BANK.birds.c[b] ? b : pick('birds', b), c = BANK.birds.c[k], near = clamp((g - .008) / .034); if (!c) return false;
  const src = A.createBufferSource(), v = node.gain(g * SONG_K * c[2]); src.buffer = BANK.birds.b; src.playbackRate.value = rnd(.985, 1.015);
  if (at) { wire(src, v, at.in); at.end = A.currentTime + c[1] + .3; } else wire(src, v, node.filt('lowpass', 3500 + 14500 * near ** 1.5, .5), node.pan(p), hush); src.start(A.currentTime, c[0], c[1] + .01); return true;
}
// Birds that sit somewhere (2026-12-28: the PI heard them all at one distance, from random sides). Each song comes from a real place,
// picked once when it starts (main.js perch(): a tree near you, a flock on the ground you can see, a lawn), 6–70 m off, the far ones likelier;
// the same bird sings one to five times from there before another takes over. While it sings, its level, brightness and side follow
// where you stand and face; beyond 40 m some echo. BIRD: [level at 10 m, fall-off power, extra loss from 30 to 70 m]; loudest second
// 10 m −46, 30 m −56, 60 m under −64 dBFS A-weighted (tools/audio/measure.html, Round 5).
const BIRD = [.010, 1.15, .6]; let bird = null, SING = [], bEcho = null;
function sing1(s, lively) {
  const [x, z] = s.ear, kinds = Object.values(SONG), t = kinds.reduce((a, [p]) => a + p, 0) * s.trees, o = kinds.reduce((a, [, q]) => a + q, 0) * (1 - s.trees);
  if (!bird || bird.left-- <= 0 || Math.hypot(bird.x - x, bird.z - z) > 80) { const q = s.perch(R() * (t + o) < t, x, z); if (!q) return; bird = { ...q, left: R() * 5 | 0, sp: species(s, q.kind) }; }
  if (!bEcho) { const sr = A.sampleRate, n = sr * 1.2 | 0, ir = A.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (R() * 2 - 1 - y) * .3; d[i] = i < sr * .02 ? 0 : y * Math.exp(-6.9 * i / n); } } bEcho = A.createConvolver(); bEcho.buffer = ir; wire(bEcho, node.gain(.6), hush); }
  const at = { x: bird.x, z: bird.z, up: bird.up || 0, in: node.gain(1), lp: node.filt('lowpass', 18000, .5), pan: node.pan(0), out: node.gain(0), send: node.gain(0), end: A.currentTime + 3 };
  wire(at.in, at.lp, at.pan, at.out, hush); at.pan.connect(at.send); at.send.connect(bEcho); place(at, s.ear, true); SING.push(at);
  const g = BIRD[0] * rnd(.8, 1.2) * (.7 + .3 * lively); song(g, 0, s, bird.sp, at) || birds[R() * birds.length | 0](g * .5, 0, at.in);
}
function place(at, [x, z, yaw], now) {
  const dx = at.x - x, dz = at.z - z, d = Math.max(4, Math.hypot(dx, dz, at.up)), T = now ? .001 : .06, t = A.currentTime, set = (a, v) => a.setTargetAtTime(v, t, T), side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (Math.hypot(dx, dz) + 1);
  set(at.out.gain, (10 / d) ** BIRD[1] * (1 - BIRD[2] * ss(30, 70, d)) * (1 - ss(70, 95, d))); set(at.lp.frequency, Math.min(18000, 2600 + 15400 * (10 / d) ** 1.3)); set(at.pan.pan, clamp(side * .9, -.9, .9)); set(at.send.gain, .35 * clamp((d - 40) / 30));
}
function tread(s, run) {
  if (!BANK.steps || s.snow > .35) return false; const g = s.room ? 'tile' : s.grass ? 'grass' : 'concrete', r = rnd(.95, 1.05) * (run > 1 ? 1.04 : 1), v = STEP_K * run * rnd(.8, 1);
  if (!shot('steps', pick('steps', g), v, r, own)) return false; if (s.grass && s.litter > .15) shot('steps', pick('steps', 'leaves'), v * .9 * clamp(s.litter * 1.4), rnd(.9, 1.1), own, 0, .01); return true;
}
// one bird or one step on demand, recorded or (synth) the old synthesized one: for tools/audio/listen.html
// iPhone. A context made in a touch's pointerdown starts suspended there (pointerdown of a finger is not a gesture that may start
// sound); locking the phone, a call or another app leaves it 'interrupted'; and after unlocking it can say 'running' while its
// clock stands still. So every later tap, key or click (pointerup, touchend, click, keydown: the events that may start sound)
// starts it again, a stuck clock is suspended and resumed, and coming back to the page tries the same without a tap.
let stuck = false, tick = [0, 0];
function wake() {
  if (!A || off || A.state === 'closed') return;
  if (A.state !== 'running') A.resume().catch(() => {});
  else if (stuck) { stuck = false; A.suspend().then(() => A.resume()).catch(() => {}); }
  else return;
  const b = A.createBufferSource(); b.buffer = A.createBuffer(1, 1, A.sampleRate); b.connect(A.destination); b.start();   // older iPhones also want a sound started inside the tap
}
function hook() {
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick = [0, 0]; wake(); } }); addEventListener('pageshow', wake);
}
function frozen() {   // called each frame while running: a clock that has not moved for a second on a visible page is stuck
  const now = performance.now(); if (document.hidden) { tick = [0, 0]; return; }
  if (A.currentTime !== tick[0] || !tick[1]) tick = [A.currentTime, now]; else if (now - tick[1] > 1000) stuck = true;
}
let PLANE = .08, OLD = false, SOLO = null; const on = k => !SOLO || SOLO.includes(k);   // the small plane at its loudest; .16 until 2026-12-27, the PI found it too loud on an iPhone. OLD: the levels of real-sounds-4, for tools/audio/listen.html
export const sample = { bird: (s, synth, g = .03, p = 0, want) => A && (synth ? (birds[R() * birds.length | 0](g, p), true) : song(g, p, s, want)), step: (s, synth) => A && step(s, synth), k: () => ({ song: SONG_K, step: STEP_K, plane: PLANE }), plane: v => (PLANE = v), old: (v = true) => { OLD = v; }, solo: v => (SOLO = v),
  rates: v => Object.assign(RATE, v), air: (k, v) => (AIR[k] = v), crowd: v => CROWD.splice(0, 4, ...v), birdk: v => BIRD.splice(0, 3, ...v), singing: () => SING.map(a => ({ g: +a.out.gain.value.toFixed(4), pan: +a.pan.pan.value.toFixed(2), lp: a.lp.frequency.value | 0 })), perched: () => bird && { ...bird }, bytes: () => Object.fromEntries(Object.entries(BANK).filter(([, v]) => v).map(([k, { b }]) => [k, { rate: b.sampleRate, ch: b.numberOfChannels, bytes: b.length * b.numberOfChannels * 4 }])) };   // for tools/audio/measure.html
// interface: short, soft, its own small gain so that it never drowns the campus
const UI = { tap: () => { tone(740, 620, .05, .045); hit(2600, .018, .05, 'highpass'); }, go: () => { tone(520, 540, .09, .05); tone(780, 790, .14, .045, .06); }, open: () => { tone(430, 640, .09, .045); hit(1800, .03, .03, 'bandpass'); }, close: () => { tone(620, 400, .09, .042); }, tick: v => tone(700 + 700 * (v || 0), 690 + 700 * (v || 0), .025, .035, 0, 'triangle'), key: () => hit(1900, .02, .06, 'bandpass', 1.4), drag: () => hit(900, .05, .035, 'bandpass', .8), hover: () => tone(1150, 1120, .018, .010), step: () => { hit(1500, .015, .06, 'bandpass', 2); }, page: () => hit(5200, .09, .03, 'highpass', .6) };
// With the ui bank in, every interface sound is one of eight struck or recorded ones (tools/audio/ui.py): the same kind of action always gets the same sound,
// a little higher or lower each time (within 3 %). Light ones (pass) are spaced and get quieter when they come thick and fast; no hover sound on touch screens.
const KIND = { hover: 'pass', tick: 'pass', key: 'pass', drag: 'pass', tap: 'pick', step: 'pick', open: 'open', close: 'close', page: 'page', go: 'begin' };
const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches; let uiT = 0, busy = 0, busyT = 0;
export function ui(k, v) {
  if (!A || (!off && A.state !== 'running') || (k === 'hover' && touch)) return; const n = performance.now(), light = KIND[k] === 'pass';
  busy = Math.max(0, busy - (n - busyT) * .006); busyT = n;   // recent light sounds, draining at six a second
  if (light && (n - uiT < 45 || busy > 6)) return; uiT = n; if (light) busy++;
  if (!shot('ui', KIND[k], light ? 1 / (1 + .15 * busy) : 1, 1 + rnd(-.03, .03))) UI[k]?.(v);
}
export const play = { bell: () => A && [0, .16].forEach(a => { tone(2350, 2340, .5, .10, a); tone(3920, 3900, .3, .04, a); }), catch: () => A && hit(500, .12, .3), knock: () => { if (A) { hit(1700, .035, .34, 'bandpass', 1.2); tone(760, 610, .07, .12); } }, throw: () => A && hit(900, .25, .12, 'bandpass'), shutter: () => A && (shot('ui', 'shutter', 1, 1 + rnd(-.03, .03)) || [0, .07].forEach(m => hit(3200, .04, .25, 'highpass', .8, own, m))), door: () => A && hit(260, .5, .3), click: () => A && tone(620, 720, .06, .05), land: () => A && hit(300, .14, .18),
  job: () => A && (shot('ui', 'begin', 1, 1 + rnd(-.03, .03)) || [523, 659, 784].forEach((f, i) => tone(f, f, .22, .07, i * .09))), step: () => A && (shot('ui', 'arrive', 1, 1 + rnd(-.01, .01)) || [784, 1047].forEach((f, i) => tone(f, f, .2, .07, i * .10))), win: () => A && [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .42, .08, i * .11)), lose: () => A && [392, 330, 262].forEach((f, i) => tone(f, f * .97, .34, .07, i * .16)), bird: () => A && [[2100, 3100], [2900, 2200], [2300, 3300]].forEach(([a, b], i) => tone(a, b, .13, .07, i * .12)),
  beat: (g, k, pan = 0) => { if (!A) return; const n = [220, 0, 262, 0, 330, 262, 0, 196][k % 8]; if (k % 2 === 0) tone(110, 48, .14, .20 * g, 0, 'sine', own, pan, .01); if (k % 4 === 2) hit(1900, .09, .10 * g, 'bandpass', .8, own, 0, pan); hit(7600, .03, .05 * g, 'highpass', .7, own, 0, pan); if (n) tone(n, n, .15, .05 * g, 0, 'triangle', own, pan, .02); },
  gush: () => { if (A) for (let i = 0; i < 44; i++) hit(rnd(500, 1100), 1.3, .10 * Math.min(1, i / 5, (44 - i) / 9), 'bandpass', .5, own, i * .5, rnd(-.2, .2)); },
  wings: g => { if (A && g > .02) for (let i = 0; i < 9; i++) hit(rnd(500, 900), .05, .12 * g * (1 - i / 12), 'bandpass', .9, hush, i * .055 + rnd(0, .02), rnd(-.6, .6)); } };

// ── banks: recorded and modelled sounds ──
// One mp3 per group in data/sound/ (made by tools/audio/build.py) and a manifest of where each clip starts and how loud it plays. A bank is fetched the first time update() runs,
// that is once you are on campus. Until it has arrived, and if it never does, the synthesized sounds above play instead.
// Decoders differ in how much silence they put in front of an mp3, so each bank starts with one click at a known time and the clips are moved by what is measured.
const BANK = {};
// Memory: a decoded bank is 4 bytes per sample per channel at the rate it is decoded at, which is the page's own (48 kHz on most phones) unless asked.
// The crowd is cut above 4.2 kHz and the birds sing below 10 kHz, so they are decoded at a lower rate in an offline context and played
// from there as they are (a buffer source plays a buffer of any rate). If that fails the page's own rate is used. Steps and buttons keep it: they are bright.
const RATE = { crowd: 16000, birds: 22050, cars: 22050 };
function decode(b, r) {
  const own = () => new Promise((ok, no) => A.decodeAudioData(b, ok, no)), O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!r || !O || r >= A.sampleRate) return own(); let o; const copy = b.slice(0); try { o = new O(1, 1, r); } catch { return own(); }
  return new Promise((ok, no) => o.decodeAudioData(copy, ok, no)).catch(own);
}
export function preload(name = 'ui') {
  if (!A || BANK[name] !== undefined) return; BANK[name] = null; const grab = (u, how) => fetch(u).then(r => { if (!r.ok) throw 0; return r[how](); });
  Promise.all([grab(`data/sound/${name}.json`, 'json'), grab(`data/sound/${name}.mp3`, 'arrayBuffer').then(b => decode(b, RATE[name]))]).then(([m, b]) => {
    const d = b.getChannelData(0), n = Math.min(d.length, (m.mark + .15) * b.sampleRate | 0); let i = 0; for (let k = 1; k < n; k++) if (Math.abs(d[k]) > Math.abs(d[i])) i = k;
    const lag = i / b.sampleRate - m.mark; BANK[name] = { b, c: Object.fromEntries(Object.entries(m.clips).map(([k, [at, len, g]]) => [k, [Math.max(0, at + lag), len, g]])) };
  }).catch(() => { BANK[name] = false; });
}
export const banks = () => Object.fromEntries(Object.entries(BANK).map(([k, v]) => [k, v ? 'ready' : v === null ? 'loading' : 'failed']));
function shot(name, k, g, rate = 1, to = own, pan = 0, at = 0) {
  const b = BANK[name], c = b && b.c[k]; if (!c) return false; const s = A.createBufferSource(), v = node.gain(g * c[2]); s.buffer = b.b; s.playbackRate.value = rate;
  wire(s, v, ...(pan ? [node.pan(pan)] : []), to); s.start(A.currentTime + at, c[0], c[1] + .01); return true;
}

// ── crowd murmur ──
// Two loops from data/sound/crowd.mp3 (tools/audio/crowd.py): near, the people within about 30 m, and far, the rest of the square, duller.
// Each is as loud as the people actually around you: someone in a group counts as one talker, someone alone a quarter, a jogger a tenth, and the level
// goes with the square root of the count (voices that do not keep time with each other add up that way). The sound leans to the side the people are on.
// Inside a building the room's own people make the near loop (Setzer louder and with an echo, the library almost silent) and the square outside
// comes through the walls as a dull far loop. When someone talks to you, or a talk nearby can be heard, the murmur steps back.
let CW = null, cwT = 0, cwOut = [0, 0];
// Levels since 2026-12-28 (on an iPhone the murmur was still the loudest sound that never stops): 0.11 of real-sounds-4 (−19 dB), and nothing
// until twelve people are within 60 m on your floor, full from forty: [near, far, from, full]. [.03, .015, 5, 20] on 12-27. Inside a building the square outside no longer comes through the walls.
const CROWD = [.012, .006, 12, 40], ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function murmur() {
  const b = BANK.crowd; if (!b || !b.c.near || !b.c.far) return null; const sr = A.sampleRate, n = sr * 1.6 | 0, ir = A.createBuffer(2, n, sr), echo = A.createConvolver(), duck = node.gain(1), send = node.gain(0);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (R() * 2 - 1 - y) * .35; d[i] = i < sr * .015 ? 0 : y * Math.exp(-6.9 * i / n); } }   // a dark tail, a different one in each ear
  echo.buffer = ir; wire(duck, talkBus); wire(duck, send, echo, talkBus);
  const lane = k => { const [at, len, g] = b.c[k], s = A.createBufferSource(), v = node.gain(0), f = node.filt('lowpass', 19000, .5), p = node.pan(0); s.buffer = b.b; s.loop = true; s.loopStart = at; s.loopEnd = at + len; wire(s, v, f, p, duck); s.start(0, at + R() * len); return { v, f, p, g }; };
  return { duck, send, near: lane('near'), far: lane('far'), d: 1, n: [0, 0] };
}
// people: [{ off, p: { pos }, unit: { M, jog } } or { p, g }] · ear: [x, z, yaw, y]; y only inside, where people on other floors count less
function heads(P, [x, z, yaw, y]) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw); let a = 0, b = 0, pa = 0, pb = 0, m = 0;
  for (const c of P) {
    if (c.off) continue; const q = c.p.pos, dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz); if (d > 120) continue; const up = y !== undefined && Math.abs((q.y || 0) - y) > 2.5; if (d < 60 && !up) m++;
    let k = c.unit?.jog ? .1 : (c.unit?.M.length > 1 || c.g) ? 1 : .25; if (up) k *= .25;
    const side = (dx * cs - dz * sn) / (d + 2), wn = k / (1 + (d / 9) ** 2) * clamp((32 - d) / 10), wf = k * clamp((d - 8) / 14) / (1 + (d / 45) ** 2); a += wn; b += wf; pa += wn * side; pb += wf * side;
  }
  return [a, b, a ? pa / a : 0, b ? pb / b : 0, m];
}
function crowd(dt, s) {
  if (BANK.crowd === undefined) preload('crowd'); if (!CW && BANK.crowd) CW = murmur(); if (!CW) return; const now = A.currentTime, room = s.room || '';
  if ((cwT -= dt) < 0) { cwT = .25; const [a, b, pa, pb, m] = s.people && s.ear ? heads(s.people, s.ear) : [0, 0, 0, 0, 0]; CW.n = [a, b, m]; let gn, gf, fn = 19000, ff = 19000, echo = 0, pf = pb;
    const [kn, kf] = OLD ? [.11, .055] : CROWD, many = OLD ? 1 : ss(CROWD[2], CROWD[3], m);
    if (room) { const k = /setzer/.test(room) ? 1.6 : /library/.test(room) ? .08 : 1; gn = Math.min(.45, kn * Math.sqrt(a + .5 * b) * k) * many; gf = OLD ? (/library/.test(room) ? .08 : .3) * (cwOut[0] + cwOut[1]) : 0; fn = 6500; ff = 600; echo = /setzer/.test(room) ? .28 : /library/.test(room) ? .08 : .12; pf = 0; }
    else { gn = Math.min(.35, kn * Math.sqrt(a)) * many; gf = Math.min(.3, kf * Math.sqrt(b)) * many; cwOut = [gn, gf]; if (s.inside) { gn *= .5; gf *= .5; fn = ff = 700; } }     // inside on the bus: the windows are shut
    const set = (p, v, T) => p.setTargetAtTime(v, now, T); if (!on('crowd')) gn = gf = 0; set(CW.near.v.gain, gn * CW.near.g, 1.2); set(CW.far.v.gain, gf * CW.far.g, 1.2); set(CW.near.f.frequency, fn, .3); set(CW.far.f.frequency, ff, .3); set(CW.near.p.pan, clamp(pa * .9, -.8, .8), .8); set(CW.far.p.pan, clamp(pf * .6, -.5, .5), 1.2); set(CW.send.gain, echo, .5); }
  const hv = said ? clamp(said.g.gain.value / 1.5) : 0, d = clamp(1 - .6 * hv - (s.talk ? .45 : 0), .3, 1); if (Math.abs(d - CW.d) > .02) { CW.d = d; CW.duck.gain.setTargetAtTime(d, now, .25); }
}
export const murmurs = () => CW && { near: +CW.near.v.gain.value.toFixed(4), far: +CW.far.v.gain.value.toFixed(4), pan: [+CW.near.p.pan.value.toFixed(2), +CW.far.p.pan.value.toFixed(2)], duck: +CW.duck.gain.value.toFixed(2), echo: +CW.send.gain.value.toFixed(2), heads: CW.n.map(v => +v.toFixed(2)) };

// s: rain snow wet wind(m/s) gust · under inside · grass litter trees(0–1 leaf cover near you) · hour night season warm act(animals 0–1) · road flag[distance, pan] · mode speed moved fly
// · people (the crowd near you, or the room's people inside) ear[x, z, yaw, y] room (building id inside) talk (someone is talking to you)
let birdT = 1, dripT = 1, clankT = 1, stepS = 0, gale = 0;
export function update(t, dt, s) {
  if (!A || (!off && A.state !== 'running')) return; if (!off) frozen(); if (BANK.ui === undefined) { preload('ui'); preload('birds'); preload('steps'); } crowd(dt, s);
  const r = s.rain, heavy = clamp((r - .45) / .55), dull = s.inside ? 1 : s.under ? .72 : 0, open = 1 - dull, w = clamp(s.wind / 21, 0, 1.25), g = s.gust * clamp(s.wind / 9, .1, 1.3), paved = s.grass ? .25 : 1;
  shelter.frequency.setTargetAtTime(19000 * (open ** 2.4) + 620, A.currentTime, .25); hush.frequency.setTargetAtTime(s.inside ? 700 : 19000 - 15500 * clamp(s.snow), A.currentTime, .6);
  // rain: air, ground, leaves, canopy
  lvl('air', .16 * r ** .8 * (1 - .35 * dull)); lvl('body', .60 * r * heavy + .05 * r); lvl('hard', .55 * Math.min(1, r * 2.2) ** .8 * paved * (1 - .3 * heavy)); lvl('soft', .62 * r ** .7 * (1.05 - paved)); lvl('leaf', .75 * r ** .6 * s.trees); lvl('roof', s.under || s.inside ? .30 * r ** .75 : 0);
  // wind rises and falls with the same gusts that move the trees
  // only while it rains (2026-12-28: on an iPhone the wind on a dry day was a rumble and the leaves a hiss, so the leaves are gone and the wind
  // comes with the rain, in and out over about two seconds); none inside a building. The flag's halyard still clanks on a dry day.
  gale += ((s.room ? 0 : clamp(r / .55) ** .5) - gale) * (1 - Math.exp(-dt / .7)); if (gale < 1e-4) gale = 0; const blow = gale;
  lvl('low', blow * (.09 + .95 * w ** 1.25) * (.55 + .75 * g) * (1 - .55 * clamp(s.snow))); tune('low', 0, 130 + 190 * w + 120 * g); lvl('howl', blow * .30 * clamp((s.wind - 7) / 12) ** 1.2 * (.3 + g)); tune('howl', 0, 330 + 24 * s.wind + 260 * g, .8);
  const near = s.flag ? 1 / (1 + (s.flag[0] / 9) ** 2) : 0; lvl('flap', blow * .55 * near * clamp(s.wind / 9) * (.7 + .3 * Math.sin(t * 9 + 2 * Math.sin(t * 3.1))), .05);
  if (near > .03 && on('clank') && (clankT -= dt * (.15 + 1.5 * clamp(s.wind / 10) * (.4 + g))) < 0) { clankT = rnd(.25, 1.7); clank(.035 * near * clamp(.25 + s.wind / 9), s.flag[1]); }
  // campus
  const dry = 1 - clamp(r * 3), off1 = Math.abs(s.season - 1.15), summer = clamp(1.3 - Math.min(off1, 4 - off1)); lvl('road', .50 * s.road); lvl('spray', .16 * s.road * clamp(s.wet * 1.5)); lvl('cricket', .055 * s.night * summer * dry * (1 - clamp(s.wind / 14)) * (s.inside ? .2 : 1), 1.2); lvl('cicada', .05 * (1 - s.night) * clamp((summer - .55) * 2.4) * dry * s.trees * clamp((s.hour - 9) / 3), 1.5);
  const sing = s.act * dry * (1 - s.night * .9) * (1 - clamp(s.snow) * .8) * (1 - clamp((s.wind - 8) / 6)); if ((birdT -= dt * (.12 + 1.9 * sing)) < 0) { birdT = rnd(.5, 3.4); if (sing > .06 && on('birds')) { if (s.perch && s.ear && !OLD) sing1(s, sing); else { const g = rnd(.008, .042) * (.5 + .5 * sing), p = rnd(-.9, .9); song(g, p, s) || birds[R() * birds.length | 0](g, p); } } }
  if (SING.length) { const now = A.currentTime; SING = SING.filter(a => { if (a.end > now && s.ear) { place(a, s.ear); return true; } a.out.gain.setTargetAtTime(0, now, .05); return false; }); }
  if (r < .06 && s.wet > .12 && on('drip') && (dripT -= dt * (.5 + 3.2 * s.wet) * (.35 + .65 * Math.max(s.trees, s.under ? 1 : 0))) < 0) { dripT = rnd(.15, 1.3); drip(rnd(.01, .05), rnd(-.8, .8)); }
  lvl('ear', blow * ((s.fly ? .35 : 0) + Math.min(.16, s.speed * .009))); lvl('wheel', s.mode === 'bike' ? Math.min(.05, s.speed * .008) : s.mode === 'bus' ? .06 : 0);
  if (s.mode === 'foot' && s.speed > .4 && !s.fly) { stepS += s.moved; if (stepS > (s.speed > 2.6 ? 1.25 : .68)) { stepS = 0; if (on('steps')) step(s); } }
}
// Cars, from data/sound/cars.mp3 (tools/audio/cars.py): four recorded loops, idle and drive of a petrol car, a diesel for the buses and vans, and
// tyres on asphalt. Until V0.37 the engines were synthesized (sawtooth and square waves lifted 9 dB at 900 Hz), which the PI heard as a buzz saw;
// those are gone, and until the recordings have arrived the cars make no sound. Only the two nearest cars within 45 m are heard.
// A car standing is its idle; moving off it crossfades into drive (playback rate within ±15 % with speed); a car rolling steadily is mostly
// its tyres, its engine back up only while it speeds up. Electric cars and the zip shuttle are tyres alone.
// Level (A-weighted, measured in tools/audio/measure.html): a car passing 5 m away at 45 km/h, loudest second -42 dBFS or less; idling 5 m away
// -50 or less; past 25 m under -55; nothing from 45 m. [loudest, distance it is set at, fade from, silent at]
const CAR = [.11, 5, 20, 45], DIESEL = new Set(['shuttle', 'workvan']), EV = new Set(['evsedan', 'evcross', 'zip']);
// how a type sounds next to the others: engine pitch (playback rate) and loudness
const TYPE = { fullpickup: [.9, 1.15], bigsuv: [.92, 1.1], fourbyfour: [.95, 1.1], midpickup: [.95, 1], threerow: [.95, 1], minivan: [.97, .9], crossover: [1, .9],
  midsedan: [1.02, .85], compact: [1.08, .9], taxi: [1, .9], police: [.95, 1.1], muscle: [.9, 1.2], sport: [1.1, 1.1], shuttle: [.95, 1], workvan: [1, .9] };
let voices = [], air = {};
function voice() {
  const b = BANK.cars, g = node.gain(0), p = node.pan(0), lp = node.filt('lowpass', 9000, .5), loop = k => { const [at, len] = b.c[k], s = A.createBufferSource(), v = node.gain(0);
    s.buffer = b.b; s.loop = true; s.loopStart = at; s.loopEnd = at + len; wire(s, v, lp); s.start(0, at + R() * len); return { s, v }; };
  const V = { idle: loop('idle'), drive: loop('drive'), diesel: loop('diesel'), tyre: loop('tyre') }; wire(lp, g, p, hush); return { g, p, lp, ...V, id: null };
}
export function motors(list) {
  if (!A || (!off && A.state !== 'running')) return; if (BANK.cars === undefined) preload('cars'); if (!BANK.cars) return;
  if (!voices.length) voices = Array.from({ length: 3 }, voice); const now = A.currentTime, set = (a, v, T = .08) => a.setTargetAtTime(v, now, T);
  list = list.filter(c => c.d < CAR[3]).slice(0, 2); const use = new Set(list.map(c => c.id));
  for (const v of voices) if (v.id !== null && !use.has(v.id)) { v.id = null; set(v.g.gain, 0, .15); }
  for (const c of list) { let v = voices.find(v => v.id === c.id), fresh = false; if (!v) { v = voices.find(v => v.id === null); if (!v) continue; v.id = c.id; fresh = true; }
    const [pitch, loud] = TYPE[c.kind] || TYPE.midsedan, odd = 1 + ((c.id * .618) % 1 - .5) * .06, dop = clamp(1 + (c.closing || 0) / 343, .95, 1.05), T = fresh ? .001 : .08;
    const go = ss(.5, 5, c.v), load = clamp((c.acc || 0) / 1.5), cruise = ss(6, 14, c.v), ev = EV.has(c.kind), dz = DIESEL.has(c.kind);
    const E = ev ? 0 : loud * ((1 - go) * .6 + go * (.5 + .5 * load) * (1 - .6 * cruise * (1 - load))), tyre = 1.3 * clamp(c.v / 14) ** 1.5 * (1 + .4 * c.wet);
    const rate = pitch * odd * dop, idleR = rate * (1 + .04 * go), driveR = rate * (.9 + .25 * clamp(c.v / 14));
    set(v.idle.v.gain, dz ? 0 : E * (1 - go), T); set(v.drive.v.gain, dz ? 0 : E * go, T); set(v.diesel.v.gain, dz ? E : 0, T); set(v.tyre.v.gain, tyre, T);
    set(v.idle.s.playbackRate, idleR, T); set(v.drive.s.playbackRate, driveR, T); set(v.diesel.s.playbackRate, rate * (1 + .12 * go * clamp(c.v / 10)), T); set(v.tyre.s.playbackRate, dop * (.88 + .24 * clamp(c.v / 15)), T);
    const near = c.inside ? 1 : CAR[1] / Math.max(2.5, c.d) * (1 - ss(CAR[2], CAR[3], c.d));
    set(v.lp.frequency, c.inside ? 1100 : 1500 + 8500 * (CAR[1] / Math.max(CAR[1], c.d)) ** .6, T); set(v.p.pan, c.inside ? 0 : c.pan, T);
    set(v.g.gain, on('cars') ? near * CAR[0] : 0, fresh ? .2 : .08); }
}
// Aircraft: a propeller drone for the small one, a slow rumble for the jet far above
export function planes(prop, jet) {
  if (!A || (!off && A.state !== 'running')) return; if (!air.g) { const g = node.gain(0), pn = node.pan(0), lp = node.filt('lowpass', 900, .6), am = node.gain(.7), o = A.createOscillator(), o2 = A.createOscillator(), l = A.createOscillator(), lg = node.gain(.25), n = A.createBufferSource(), nl = node.filt('lowpass', 700), ng = node.gain(.5); o.type = o2.type = 'sawtooth'; o.frequency.value = 78; o2.frequency.value = 79.3; l.frequency.value = 26; n.buffer = B.brown; n.loop = true; n.loopEnd = B.brown.end; wire(l, lg, am.gain); o.connect(lp); o2.connect(lp); wire(lp, am, g); wire(n, nl, ng, g); wire(g, pn, hush); const jg = node.gain(0), jp = node.pan(0), jl = node.filt('lowpass', 260); n.connect(jl); wire(jl, jg, jp, hush); for (const x of [o, o2, l]) x.start(); n.start(); air = { g, pn, o, o2, jg, jp, lp }; }
  const now = A.currentTime, set = (a, v, T = .3) => a.setTargetAtTime(v, now, T); set(air.g.gain, prop && on('plane') ? prop1(prop.d) : 0); if (prop) { const k = clamp(1 + prop.closing / 343, .75, 1.3); set(air.o.frequency, 78 * k); set(air.o2.frequency, 79.3 * k); set(air.pn.pan, prop.pan); set(air.lp.frequency, 1500 / (1 + prop.d / 500) + 180); }
  set(air.jg.gain, jet && on('jet') ? jet1(jet) : 0, 1.5); if (jet) set(air.jp.pan, jet.pan);
}
// How loud the planes are with distance. Until 2026-12-27 (OLD) the small one was PLANE / (1 + (d/330)²), heard from 2.3 km and over the wind
// for about 25 s, and the jet .16 times its nearness, over 100 s. Now both fall off with the square of that curve and fade to nothing:
// the small plane by 600 m, the jet by 3.5 km along its sky (r, planes.js ears). The jet .055 until 2026-12-28: with no wind under it, its
// rumble was -54 dBFS A-weighted overhead; now -61. [loudest, half-way distance, fade from, silent at]
const AIR = { prop: [.036, 260, 420, 600], jet: [.025, 1300, 2500, 3500] }, fall = ([k, h, a, b], d) => k / (1 + (d / h) ** 2) ** 2 * (1 - ss(a, b, d));
const prop1 = d => OLD ? PLANE / (1 + (d / 330) ** 2) : fall(AIR.prop, d), jet1 = j => OLD ? .16 * j.near : fall(AIR.jet, j.r ?? (1 - j.near) * 12000);
// Inside a photo orb the campus stands still: everything it was making fades out (the orb's own clicks still play)
export function rest() {
  if (!A || (!off && A.state !== 'running')) return; const now = A.currentTime, z = (p, T = .4) => p.setTargetAtTime(0, now, T);
  for (const k in L) z(L[k].g.gain); for (const v of voices) z(v.g.gain); if (air.g) { z(air.g.gain, .3); z(air.jg.gain, .3); } if (CW) { z(CW.near.v.gain); z(CW.far.v.gain); } for (const a of SING) z(a.out.gain, .2);
}
export const live = () => !!A && A.state === 'running';
export const state = () => ({ on: !!A, run: A?.state, motors: voices.filter(v => v.id !== null).map(v => [v.id, +v.g.gain.value.toFixed(3), +v.drive.s.playbackRate.value.toFixed(2)]), plane: air.g ? +air.g.gain.value.toFixed(3) : 0, levels: Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.g.gain.value.toFixed(3)])) });

// Recorded voices. clip(url): the sound once it has arrived, null while it is on its way, undefined if there is none.
const clips = new Map(); let said = null;
export function clip(url) {
  if (!A || off || A.state !== 'running') return undefined; if (clips.has(url)) return clips.get(url); clips.set(url, null); if (clips.size > 60) clips.delete(clips.keys().next().value);
  fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => A.decodeAudioData(b)).then(b => clips.set(url, b)).catch(() => clips.set(url, undefined)); return null;
}
export function speak(buf) {
  if (said) { const q = said; said = null; q.g.gain.setTargetAtTime(0, A.currentTime, .04); q.s.stop(A.currentTime + .25); } if (!buf || !A) return;
  const s = A.createBufferSource(), g = node.gain(0), p = node.pan(0); s.buffer = buf; wire(s, g, p, out); const q = said = { s, g, p }; s.onended = () => { if (said === q) said = null; }; s.start();
}
export function heard(g, pan) { if (!said) return; const t = A.currentTime; said.g.gain.setTargetAtTime(g * 1.5, t, .03); said.p.pan.setTargetAtTime(clamp(pan, -1, 1), t, .06); }
