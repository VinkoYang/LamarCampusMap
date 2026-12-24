// All sound but the voices is made in the browser. Loops of shaped noise and small synthesized events, on three buses:
// weather (rain, wind, thunder), campus (birds, insects, traffic) and what you do yourself (steps, bicycle).
let A, out, wx, amb, own, shelter, hush, B = {}, L = {}, off = false;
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
  B.ice = drops(5, 75, .03, (t, w) => (Math.sin(6.283 * 2600 * w * t) + .6 * Math.sin(6.283 * 4100 * w * t)) * Math.exp(-t * 260) + white() * .8 * Math.exp(-t * 900));   // hail: hard clicks that ring a little
  B.night = buf(8, (d, c) => { for (const [f, rate, on, amp] of c ? [[4350, 27, .55, .5], [5200, 34, .7, .22]] : [[4700, 30, .6, .5], [3950, 22, .5, .25]]) for (let i = 0; i < d.length; i++) { const t = i / sr, chirp = (t * (1 + f % 7 * .06) % 1) < on * .7 ? 1 : 0, p = Math.max(0, Math.sin(6.283 * rate * t)); d[i] += Math.sin(6.283 * f * t) * p * p * chirp * amp; } });
  B.cicada = buf(8, d => { let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, sw = .5 - .5 * Math.cos(6.283 * t / 8), n = white(); y += (n - y) * .55; d[i] = (n - y) * (.35 + .65 * Math.abs(Math.sin(6.283 * 58 * t))) * (.25 + .75 * sw); } });
}
const node = { gain: g => { const n = A.createGain(); n.gain.value = g; return n; }, filt: (type, f, q = .7) => { const n = A.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, pan: p => { const n = A.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; } };
const wire = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
function bed(name, buf, to, ...f) { const s = A.createBufferSource(), g = node.gain(0); s.buffer = B[buf]; s.loop = true; s.loopEnd = B[buf].end || B[buf].duration; wire(s, ...f, g, to); s.start(0, R() * 2); L[name] = { g, f, s }; }
export function start(ctx) {
  if (A && !ctx) { if (A.state === 'suspended') A.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!ctx && !X) return; off = !!ctx; A = ctx || new X(); L = {}; make();
  const lim = A.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .25; out = node.gain(V.vol); wire(out, lim, A.destination);
  wx = node.gain(V.wx); shelter = node.filt('lowpass', 19000, .4); amb = node.gain(V.amb); hush = node.filt('lowpass', 19000, .4); const lift = node.gain(1.9); own = node.gain(1); wire(shelter, wx, out); wire(hush, lift, amb, out); own.connect(out);
  const f = node.filt;
  bed('air', 'white', shelter, f('highpass', 1100, .5), f('lowpass', 7500, .5)); bed('body', 'brown', shelter, f('lowpass', 520), f('highpass', 60)); bed('hard', 'hard', shelter, f('highpass', 1500, .5)); bed('soft', 'soft', shelter, f('lowpass', 3200, .5)); bed('leaf', 'soft', shelter, f('bandpass', 2300, .5)); bed('roof', 'roof', wx, f('lowpass', 2600, .5)); bed('ice', 'ice', shelter, f('highpass', 900, .5)); bed('iceroof', 'ice', wx, f('lowpass', 1900, .6));
  bed('low', 'brown', shelter, f('bandpass', 170, .6)); bed('howl', 'white', shelter, f('bandpass', 420, 5)); bed('rustle', 'white', shelter, f('bandpass', 3300, .5)); bed('flap', 'brown', shelter, f('bandpass', 420, 1.1));
  bed('road', 'brown', hush, f('lowpass', 230, .7)); bed('spray', 'white', hush, f('bandpass', 2600, .6)); bed('cricket', 'night', hush); bed('cicada', 'cicada', hush, f('bandpass', 5600, 1.4)); bed('wheel', 'white', own, f('bandpass', 900, 1.2)); bed('ear', 'brown', own, f('bandpass', 480, .5));
}
const lvl = (k, v, T = .45) => L[k].g.gain.setTargetAtTime(v, A.currentTime, T), tune = (k, i, v, T = .5) => L[k].f[i].frequency.setTargetAtTime(v, A.currentTime, T);

// ── events ──
function hit(f, dur, g, type = 'lowpass', q = .8, to = own, at = 0, pan = 0) { const t = A.currentTime + at, s = A.createBufferSource(), v = node.gain(0); s.buffer = B.white; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.006, dur * .2)); v.gain.exponentialRampToValueAtTime(.0004, t + dur); wire(s, node.filt(type, f, q), v, ...(pan ? [node.pan(pan)] : []), to); s.start(t, R() * 3, dur + .05); }
function tone(f0, f1, dur, g, at = 0, type = 'sine', to = own, pan = 0, rise = .2) { const t = A.currentTime + at, o = A.createOscillator(), v = node.gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + dur * rise); v.gain.exponentialRampToValueAtTime(.0004, t + dur); wire(o, v, ...(pan ? [node.pan(pan)] : []), to); o.start(t); o.stop(t + dur + .03); }

// Thunder arrives distance / 343 m/s after the flash. Close: a tearing crack, then the boom. Far: only the roll, darker and longer.
function thunder(m) {
  const at = A.currentTime + m / 343, km = m / 1000, near = 1 / (1 + (km / 2.2) ** 2), len = 4.5 + Math.min(7, km * 1.1), n = 140, c = new Float32Array(n); let e = .5, goal = 1;
  for (let i = 0; i < n; i++) { const s = i / n * len; if (R() < .16) goal = .2 + R() * .8; e += (goal - e) * .35; c[i] = e * (1 - Math.exp(-s / (.03 + km * .12))) * Math.exp(-s / (1.3 + km * .4)) * (.62 + 2.9 * near); } c[n - 1] = 0;
  const p = node.pan(rnd(-.5, .5)), roll = A.createBufferSource(), lp = node.filt('lowpass', 260 + 1500 * near, .3), g = node.gain(0); roll.buffer = B.brown; roll.loop = true; roll.loopEnd = B.brown.end; roll.playbackRate.value = rnd(.7, 1); lp.frequency.setValueAtTime(260 + 1500 * near, at); lp.frequency.exponentialRampToValueAtTime(110, at + len); g.gain.setValueAtTime(0, at); g.gain.setValueCurveAtTime(c, at, len); wire(roll, lp, g, p, shelter); roll.start(at, R() * 3); roll.stop(at + len + .1);
  if (km < 2.4) { const k = (2.4 - km) / 2.4, w = m / 343; let t = w; for (let i = 0; i < 9; i++) { hit(rnd(1200, 4200), rnd(.03, .12), k * rnd(.6, 1.5), 'highpass', .4, shelter, t); t += rnd(.012, .07); } hit(130, 1.1, k * 2.4, 'lowpass', .7, shelter, t); }
}
// Civil-defence style siren: one rotating horn, slow rise and fall. Used only by the severe-weather demo, which the page labels.
let siren; function horn(on) {
  if (on && !siren) { const o = A.createOscillator(), o2 = A.createOscillator(), l = A.createOscillator(), d = node.gain(75), sp = A.createOscillator(), sg = node.gain(.30), g = node.gain(0), am = node.gain(.65), e = A.createDelay(1), eg = node.gain(.32); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = 395; o2.frequency.value = 396.5; l.frequency.value = .1; sp.frequency.value = .22; wire(l, d); d.connect(o.frequency); d.connect(o2.frequency); wire(sp, sg, am.gain); e.delayTime.value = .47; const lp = node.filt('lowpass', 950, .5); o.connect(lp); o2.connect(lp); wire(lp, am, g, shelter); wire(g, e, eg, shelter); eg.connect(e); for (const x of [o, o2, l, sp]) x.start(); g.gain.setTargetAtTime(.075, A.currentTime + 1.5, 2); siren = { g, all: [o, o2, l, sp] }; }
  else if (!on && siren) { const s = siren; siren = null; s.g.gain.cancelScheduledValues(A.currentTime); s.g.gain.setTargetAtTime(0, A.currentTime, 1.2); for (const x of s.all) x.stop(A.currentTime + 7); }
}
const birds = [
  (g, p) => { const f = rnd(2400, 3600); let t = 0; for (let i = 0, n = 5 + R() * 6 | 0; i < n; i++) { const a = f * rnd(.8, 1.25); tone(a, a * rnd(.75, 1.3), rnd(.07, .14), g, t, 'sine', hush, p); t += rnd(.1, .19); } },                    // a warble
  (g, p) => { const f = rnd(2000, 4000), k = rnd(.6, 1.5), n = 3 + R() * 4 | 0; for (let i = 0; i < n; i++) { tone(f, f * k, .1, g, i * .21, 'sine', hush, p); tone(f * 1.3, f * 1.3 / k, .07, g * .7, i * .21 + .1, 'sine', hush, p); } },   // one phrase said again and again, like a mockingbird
  (g, p) => { const f = rnd(470, 540); [[0, .32, 1], [.38, .5, 1.22], [1.05, .45, 1], [1.7, .45, .98]].forEach(([t, d, k]) => tone(f * k, f * k * .95, d, g * 1.5, t, 'sine', hush, p, .3)); },                                  // a dove
  (g, p) => { const f = rnd(3600, 5200); for (let i = 0; i < 2 + R() * 3; i++) tone(f, f * .72, .05, g * .9, i * .11, 'triangle', hush, p); },                                                                            // chips
];
const drip = (g, p) => { const f = rnd(700, 1500); tone(f, f * rnd(1.5, 2.1), .045, g, 0, 'sine', wx, p, .1); hit(rnd(2500, 5000), .02, g * .4, 'bandpass', 1, wx, .002, p); };
const clank = (g, p) => { const k = rnd(.94, 1.06); for (const [f, a, d] of [[1870, 1, .34], [3140, .6, .22], [5230, .35, .12]]) tone(f * k, f * k * .998, d, g * a, 0, 'sine', shelter, p, .01); };
function step(s) {
  const run = s.speed > 2.6 ? 1.35 : 1, to = own;
  if (s.snow > .35) { for (let i = 0; i < 7; i++) hit(rnd(900, 2600), rnd(.02, .05), .10 * run * R(), 'bandpass', 1.2, to, i * .017); hit(260, .11, .10 * run, 'lowpass', .8, to); return; }
  if (s.grass) { hit(720, .11, .085 * run, 'lowpass', .8, to); hit(2600, .07, .018 * run, 'bandpass', .7, to, .02); } else { hit(1400, .045, .10 * run, 'lowpass', .8, to); hit(900, .05, .055 * run, 'lowpass', .8, to, .055); }
  if (s.wet > .3 && !s.under) { const k = s.grass ? .5 : 1; hit(rnd(1500, 2300), .13, .10 * k * s.wet * run, 'bandpass', .8, to, .01); if (R() < .45 * s.wet) { hit(rnd(2800, 4200), .2, .09 * k, 'highpass', .5, to, .03); tone(rnd(380, 620), rnd(800, 1200), .06, .05 * k, .05); } }
  else if (s.litter > .15) for (let i = 0; i < 6; i++) hit(rnd(3000, 6500), rnd(.008, .03), .085 * s.litter * R(), 'highpass', .6, to, rnd(0, .13));
}
// interface: short, soft, its own small gain so that it never drowns the campus
const UI = { tap: () => { tone(740, 620, .05, .045); hit(2600, .018, .05, 'highpass'); }, go: () => { tone(520, 540, .09, .05); tone(780, 790, .14, .045, .06); }, open: () => { tone(430, 640, .09, .045); hit(1800, .03, .03, 'bandpass'); }, close: () => { tone(620, 400, .09, .042); }, tick: v => tone(700 + 700 * (v || 0), 690 + 700 * (v || 0), .025, .035, 0, 'triangle'), key: () => hit(1900, .02, .06, 'bandpass', 1.4), drag: () => hit(900, .05, .035, 'bandpass', .8), hover: () => tone(1150, 1120, .018, .010), step: () => { hit(1500, .015, .06, 'bandpass', 2); } }; let uiT = 0;
export function ui(k, v) { if (!A || (!off && A.state !== 'running')) return; const n = performance.now(); if ((k === 'tick' || k === 'hover' || k === 'drag') && n - uiT < 38) return; uiT = n; UI[k]?.(v); }
export const play = { bell: () => A && [0, .16].forEach(a => { tone(2350, 2340, .5, .10, a); tone(3920, 3900, .3, .04, a); }), catch: () => A && hit(500, .12, .3), throw: () => A && hit(900, .25, .12, 'bandpass'), shutter: () => A && [0, .07].forEach(m => hit(3200, .04, .25, 'highpass', .8, own, m)), door: () => A && hit(260, .5, .3), click: () => A && tone(620, 720, .06, .05), thunder: m => A && (off || A.state === 'running') && thunder(m), land: () => A && hit(300, .14, .18),
  job: () => A && [523, 659, 784].forEach((f, i) => tone(f, f, .22, .07, i * .09)), step: () => A && [784, 1047].forEach((f, i) => tone(f, f, .2, .07, i * .10)), win: () => A && [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .42, .08, i * .11)), lose: () => A && [392, 330, 262].forEach((f, i) => tone(f, f * .97, .34, .07, i * .16)), bird: () => A && [[2100, 3100], [2900, 2200], [2300, 3300]].forEach(([a, b], i) => tone(a, b, .13, .07, i * .12)),
  beat: (g, k, pan = 0) => { if (!A) return; const n = [220, 0, 262, 0, 330, 262, 0, 196][k % 8]; if (k % 2 === 0) tone(110, 48, .14, .20 * g, 0, 'sine', own, pan, .01); if (k % 4 === 2) hit(1900, .09, .10 * g, 'bandpass', .8, own, 0, pan); hit(7600, .03, .05 * g, 'highpass', .7, own, 0, pan); if (n) tone(n, n, .15, .05 * g, 0, 'triangle', own, pan, .02); },
  gush: () => { if (A) for (let i = 0; i < 44; i++) hit(rnd(500, 1100), 1.3, .10 * Math.min(1, i / 5, (44 - i) / 9), 'bandpass', .5, own, i * .5, rnd(-.2, .2)); },
  wings: g => { if (A && g > .02) for (let i = 0; i < 9; i++) hit(rnd(500, 900), .05, .12 * g * (1 - i / 12), 'bandpass', .9, hush, i * .055 + rnd(0, .02), rnd(-.6, .6)); } };

// s: rain hail snow wet wind(m/s) gust · under inside · grass litter trees(0–1 leaf cover near you) · hour night season warm act(animals 0–1) · road flag[distance, pan] · mode speed moved fly severe
let birdT = 1, dripT = 1, clankT = 1, stepS = 0;
export function update(t, dt, s) {
  if (!A || (!off && A.state !== 'running')) return;
  const r = s.rain, heavy = clamp((r - .45) / .55), dull = s.inside ? 1 : s.under ? .72 : 0, open = 1 - dull, w = clamp(s.wind / 21, 0, 1.25), g = s.gust * clamp(s.wind / 9, .1, 1.3), paved = s.grass ? .25 : 1;
  shelter.frequency.setTargetAtTime(19000 * (open ** 2.4) + 620, A.currentTime, .25); hush.frequency.setTargetAtTime(s.inside ? 700 : 19000 - 15500 * clamp(s.snow), A.currentTime, .6);
  // rain: air, ground, leaves, canopy
  lvl('air', .16 * r ** .8 * (1 - .35 * dull)); lvl('body', .60 * r * heavy + .05 * r); lvl('hard', .55 * Math.min(1, r * 2.2) ** .8 * paved * (1 - .3 * heavy)); lvl('soft', .62 * r ** .7 * (1.05 - paved)); lvl('leaf', .75 * r ** .6 * s.trees); lvl('roof', s.under || s.inside ? .30 * r ** .75 : 0); lvl('ice', .8 * s.hail * open); lvl('iceroof', s.under || s.inside ? .45 * s.hail : 0);
  // wind rises and falls with the same gusts that move the trees
  lvl('low', (.09 + .95 * w ** 1.25) * (.55 + .75 * g) * (1 - .55 * clamp(s.snow))); tune('low', 0, 130 + 190 * w + 120 * g); lvl('howl', .30 * clamp((s.wind - 7) / 12) ** 1.2 * (.3 + g)); tune('howl', 0, 330 + 24 * s.wind + 260 * g, .8); lvl('rustle', (.012 + .16 * w) * (.35 + 1.1 * g) * s.trees);
  const near = s.flag ? 1 / (1 + (s.flag[0] / 9) ** 2) : 0; lvl('flap', .55 * near * clamp(s.wind / 9) * (.7 + .3 * Math.sin(t * 9 + 2 * Math.sin(t * 3.1))), .05);
  if (near > .03 && (clankT -= dt * (.15 + 1.5 * clamp(s.wind / 10) * (.4 + g))) < 0) { clankT = rnd(.25, 1.7); clank(.035 * near * clamp(.25 + s.wind / 9), s.flag[1]); }
  // campus
  const dry = 1 - clamp(r * 3), off1 = Math.abs(s.season - 1.15), summer = clamp(1.3 - Math.min(off1, 4 - off1)); lvl('road', .50 * s.road); lvl('spray', .16 * s.road * clamp(s.wet * 1.5)); lvl('cricket', .055 * s.night * summer * dry * (1 - clamp(s.wind / 14)) * (s.inside ? .2 : 1), 1.2); lvl('cicada', .05 * (1 - s.night) * clamp((summer - .55) * 2.4) * dry * s.trees * clamp((s.hour - 9) / 3), 1.5);
  const sing = s.act * dry * (1 - s.night * .9) * (1 - clamp(s.snow) * .8) * (1 - clamp((s.wind - 8) / 6)); if ((birdT -= dt * (.12 + 1.9 * sing)) < 0) { birdT = rnd(.5, 3.4); if (sing > .06) birds[R() * birds.length | 0](rnd(.008, .042) * (.5 + .5 * sing), rnd(-.9, .9)); }
  if (r < .06 && s.wet > .12 && (dripT -= dt * (.5 + 3.2 * s.wet) * (.35 + .65 * Math.max(s.trees, s.under ? 1 : 0))) < 0) { dripT = rnd(.15, 1.3); drip(rnd(.01, .05), rnd(-.8, .8)); }
  horn(s.severe > .55);
  lvl('ear', (s.fly ? .35 : 0) + Math.min(.16, s.speed * .009)); lvl('wheel', s.mode === 'bike' ? Math.min(.05, s.speed * .008) : s.mode === 'bus' ? .06 : 0);
  if (s.mode === 'foot' && s.speed > .4 && !s.fly) { stepS += s.moved; if (stepS > (s.speed > 2.6 ? 1.25 : .68)) { stepS = 0; step(s); } }
}
// Engines: five voices follow the nearest running cars. Firing rate rises with speed inside each gear; tyres hiss with speed; pitch shifts as a car passes.
let voices = [], air = {};
// firing rate at idle, rise with speed, level, brightness, second tone (times the first) and its level, diesel clatter, lope of a big V8
const TYPE = {
  shuttle: [27, 4.4, .13, .9, .5, .5, 1, 0], workvan: [31, 5, .10, 1, .5, .5, .8, 0], fullpickup: [38, 5.6, .11, 1.1, .5, .9, 0, .35], bigsuv: [40, 5.4, .09, .9, .5, .7, 0, .2], fourbyfour: [36, 6, .10, 1.2, 1.5, .4, 0, .15], midpickup: [34, 6.4, .10, 1.2, 1.5, .4, 0, 0], threerow: [42, 6, .075, 1, 1.5, .3, 0, 0],
  crossover: [28, 7.4, .08, 1.5, 2, .5, 0, 0], midsedan: [27, 7.8, .07, 1.4, 2, .5, 0, 0], compact: [26, 9, .085, 1.9, 2, .8, 0, 0], minivan: [41, 6, .07, .9, 1.5, .3, 0, 0], taxi: [30, 7, .08, 1.3, 2, .5, 0, 0], police: [39, 6.6, .12, 1.4, .5, .8, 0, .2], muscle: [36, 7, .17, 1.5, .5, 1.1, 0, .6], sport: [40, 9, .15, 2, 1.5, .6, 0, 0], evsedan: [0, 0, 1], evcross: [0, 0, .8], zip: [0, 0, 1.6] };
function voice() { const g = node.gain(0), p = node.pan(0), o = A.createOscillator(), o2 = A.createOscillator(), lp = node.filt('lowpass', 300, .8), eg = node.gain(1), t = A.createBufferSource(), bp = node.filt('bandpass', 900, .5), tg = node.gain(0), sub = node.gain(.6), h = A.createOscillator(), hg = node.gain(0), c = A.createBufferSource(), cb = node.filt('bandpass', 2100, 1.1), ca = node.gain(0), cg = node.gain(0), am = node.gain(0), lope = A.createOscillator(), lg = node.gain(0); c.buffer = B.white; c.loop = true; wire(c, cb, ca, cg, g); wire(o2, am, ca.gain); lope.type = 'sine'; wire(lope, lg, eg.gain); lope.start(); c.start(0, R() * 3); am.gain.value = .5; o.type = 'sawtooth'; o2.type = 'square'; h.type = 'sine'; t.buffer = B.white; t.loop = true; wire(o, lp); wire(o2, sub, lp); const ls = A.createBiquadFilter(), md = A.createBiquadFilter(); ls.type = 'lowshelf'; ls.frequency.value = 190; ls.gain.value = -11; md.type = 'peaking'; md.frequency.value = 900; md.Q.value = .5; md.gain.value = 9; wire(lp, ls, md, eg, g); wire(t, bp, tg, g); wire(h, hg, g); wire(g, p, hush); for (const x of [o, o2, h]) x.start(); t.start(0, R() * 3); return { g, p, o, o2, lp, eg, bp, tg, h, hg, sub, cg, lope, lg, id: null }; }
export function motors(list) {
  if (!A || (!off && A.state !== 'running')) return; if (!voices.length) voices = Array.from({ length: 5 }, voice); const now = A.currentTime, set = (a, v, T = .08) => a.setTargetAtTime(v, now, T), use = new Set(list.map(c => c.id));
  for (const v of voices) if (v.id !== null && !use.has(v.id)) { v.id = null; set(v.g.gain, 0, .15); }
  for (const c of list) { let v = voices.find(v => v.id === c.id), fresh = false; if (!v) { v = voices.find(v => v.id === null); if (!v) continue; v.id = c.id; fresh = true; }
    const [f0, k, lo, bright, two, low2, diesel, v8] = TYPE[c.kind] || TYPE.midsedan, odd = 1 + ((c.id * .618) % 1 - .5) * .12, near = 1 / (1 + (c.d / 7) ** 2) * clamp((75 - c.d) / 25), dop = clamp(1 - (c.closing || 0) / -343, .9, 1.1), T = fresh ? .001 : .08;
    let r = 0; const gears = [0, 5, 10, 16, 24, 40]; let i = 1; while (i < 5 && c.v > gears[i]) i++; r = i === 1 ? c.v / 5 : .42 + .58 * (c.v - gears[i - 1]) / (gears[i] - gears[i - 1]); const load = clamp(.35 + (c.acc || 0) * .5, .2, 1), f = f0 ? (f0 + f0 * k * .33 * r) * dop * odd : 1;
    set(v.o.frequency, f, T); set(v.o2.frequency, f * (two || 1), T); set(v.sub.gain, low2 || 0, T); set(v.lp.frequency, f0 ? Math.min(6500, (480 + f * (9 + 18 * load * (.3 + r))) * bright) : 200, T); const e = f0 ? lo * 2.1 * (.5 + .5 * r + .5 * load) : 0; set(v.eg.gain, e, T); set(v.lope.frequency, f / 8, T); set(v.lg.gain, e * (v8 || 0) * (1 - .7 * r), T); set(v.cg.gain, (diesel || 0) * .055 * (.6 + .6 * load), T); set(v.tg.gain, .30 * clamp(c.v / 15) ** 1.3 * (1 + c.wet), T); set(v.bp.frequency, (950 + 75 * c.v) * (1 + .7 * c.wet), T); set(v.h.frequency, (300 + 95 * c.v) * dop, T); set(v.hg.gain, f0 ? 0 : .016 * lo * clamp(c.v / 3), T); set(v.p.pan, c.pan, T); set(v.g.gain, near * .9 * (c.inside ? .5 : 1), fresh ? .2 : .08); }
}
// Aircraft: a propeller drone for the small one, a slow rumble for the jet far above
export function planes(prop, jet) {
  if (!A || (!off && A.state !== 'running')) return; if (!air.g) { const g = node.gain(0), pn = node.pan(0), lp = node.filt('lowpass', 900, .6), am = node.gain(.7), o = A.createOscillator(), o2 = A.createOscillator(), l = A.createOscillator(), lg = node.gain(.25), n = A.createBufferSource(), nl = node.filt('lowpass', 700), ng = node.gain(.5); o.type = o2.type = 'sawtooth'; o.frequency.value = 78; o2.frequency.value = 79.3; l.frequency.value = 26; n.buffer = B.brown; n.loop = true; n.loopEnd = B.brown.end; wire(l, lg, am.gain); o.connect(lp); o2.connect(lp); wire(lp, am, g); wire(n, nl, ng, g); wire(g, pn, hush); const jg = node.gain(0), jp = node.pan(0), jl = node.filt('lowpass', 260); n.connect(jl); wire(jl, jg, jp, hush); for (const x of [o, o2, l]) x.start(); n.start(); air = { g, pn, o, o2, jg, jp, lp }; }
  const now = A.currentTime, set = (a, v, T = .3) => a.setTargetAtTime(v, now, T); set(air.g.gain, prop ? .16 / (1 + (prop.d / 330) ** 2) : 0); if (prop) { const k = clamp(1 + prop.closing / 343, .75, 1.3); set(air.o.frequency, 78 * k); set(air.o2.frequency, 79.3 * k); set(air.pn.pan, prop.pan); set(air.lp.frequency, 1500 / (1 + prop.d / 500) + 180); }
  set(air.jg.gain, jet ? .16 * jet.near : 0, 1.5); if (jet) set(air.jp.pan, jet.pan);
}
export const live = () => !!A && A.state === 'running';
export const state = () => ({ on: !!A, run: A?.state, siren: !!siren, motors: voices.filter(v => v.id !== null).map(v => [v.id, +v.g.gain.value.toFixed(3), +v.o.frequency.value.toFixed(0)]), plane: air.g ? +air.g.gain.value.toFixed(3) : 0, levels: Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.g.gain.value.toFixed(3)])) });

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
