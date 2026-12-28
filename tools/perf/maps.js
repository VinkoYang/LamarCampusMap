// Two fingers on the maps of a phone: the campus map opened large, the small round map, and the floor plan inside a building. Does the map
// grow about the point between the fingers, does it stay put when one finger is lifted, does one finger still drag and a tap still choose,
// does the page itself never grow? For development only: walk.html never loads this file.
//
//   node tools/perf/maps.js                    this folder
//   node tools/perf/maps.js --from <folder>    another copy, such as the version before
//   --only big,small,plan                       some of it: the large map, the small one, the plan inside
// Fingers are sent to Chrome as touches (the way of touch.js); Chrome is not Safari: the last word has a real phone.
import { parseArgs } from 'node:util'; import path from 'node:path'; import { open, wait, root } from './browser.js';
const { values: A } = parseArgs({ options: { from: { type: 'string', default: root }, chrome: { type: 'string' }, only: { type: 'string', default: 'big,small,plan' } } }), part = n => A.only.split(',').includes(n);
// the page's own state, shown to the check only: the large map's middle and scale, the small map's range, the plan
const change = (f, s) => f === 'walk.html' ? s.replace(', user-scalable=no', '') : f === 'js/walk/main.js' ? s.replace('window.dbg = { st,', 'window.dbg = { get mv() { return mv; }, get mini() { return { seenR, spanIn, span: { ...span } }; }, get planMap() { return planMap; }, st,') : s;
const B = await open({ from: path.resolve(A.from), size: [402, 874], chrome: A.chrome, change }), { ask, send } = B; let bad = 0;
const say = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}${more === '' ? '' : ': ' + more}`); };
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
// fingers by number: down, moved, up; every move names all the fingers that are down
const F = new Map(), send1 = type => send('Input.dispatchTouchEvent', { type, touchPoints: [...F].map(([id, [x, y]]) => ({ x, y, id })) });
const down = async (id, p) => { F.set(id, p); await send1('touchStart'); await wait(.03); };
const lift = async id => { const p = F.get(id); F.delete(id); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: p[0], y: p[1], id }] }); await wait(.05); };
const glide = async (to, n = 12) => { const from = new Map([...F].map(([i, p]) => [i, [...p]])); for (let k = 1; k <= n; k++) { for (const [i, p] of to) { const a = from.get(i); F.set(i, [a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); } await send1('touchMove'); await wait(.016); } await wait(.05); };
const scale = () => ask('visualViewport.scale'), mv = () => ask('({ ...dbg.mv })'), mapOpen = () => ask('!document.getElementById("map").hidden'), label = () => ask('document.getElementById("mini-r").textContent');
// the campus point under a screen point of the large map
const under = (m, x, y, b) => [m.x + (x - b.left - b.width / 2) / m.z, m.y + (y - b.top - b.height / 2) / m.z];
const mid = s => ask(`(() => { const r = document.querySelector(${JSON.stringify(s)})?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2, r.width] : null; })()`);
const tap = async (p, id = 5) => { await down(id, p); await wait(.06); await lift(id); await wait(.25); };

try {
  await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await B.go('walk.html?low&debug#xy=30,318,0&time=15&weather=clear&season=summer'); await wait(2);

  if (part('big')) {
  console.log('— the campus map, opened large');
  await ask('dbg.showMap(true), 0'); await wait(.4); const b = await ask('(() => { const r = document.getElementById("map-c").getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; })()');
  const M = [200, 520], home = async (k = 1) => { await ask('(() => { const r = document.getElementById("map-c").getBoundingClientRect(); dbg.mv.z = ' + k + ' * Math.min(r.width, r.height) / 900; dbg.mv.x = dbg.st.p.x * .6; dbg.mv.y = dbg.st.p.z * .6; dbg.mv.pin = null; document.getElementById("card").hidden = true; document.getElementById("map-go").hidden = true; })()'); };
  for (const [name, gap0, gap1, shift, z] of [['apart', 60, 200, [0, 0], 1], ['together', 200, 70, [0, 0], 4], ['apart while moving', 60, 180, [50, -80], 1], ['together while moving', 200, 80, [-40, 60], 4]]) for (const first of [0, 1]) {
    await home(z); const m0 = await mv(), w0 = under(m0, M[0], M[1], b), a = [M[0] - gap0 / 2, M[1]], c = [M[0] + gap0 / 2, M[1]], m2 = [M[0] + shift[0], M[1] + shift[1]];
    await down(first, first ? c : a); await down(1 - first, first ? a : c); await glide([[first, first ? [m2[0] + gap1 / 2, m2[1]] : [m2[0] - gap1 / 2, m2[1]]], [1 - first, first ? [m2[0] - gap1 / 2, m2[1]] : [m2[0] + gap1 / 2, m2[1]]]]);
    const m1 = await mv(), w1 = under(m1, m2[0], m2[1], b), k = m1.z / m0.z, off = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
    say(Math.abs(k - gap1 / gap0) < .12 * gap1 / gap0 && off < 2, `two fingers ${name}${first ? ', the right one first' : ''}`, `scale ×${r2(k)} (fingers ×${r2(gap1 / gap0)}), the spot that was between the fingers is ${r1(off)} m from them`);
    const before = await mv(); await lift(0); const after = await mv(); const jump = Math.hypot(after.x - before.x, after.y - before.y);
    await glide([[1, [F.get(1)[0] + 40, F.get(1)[1]]]], 6); const moved = await mv(); await lift(1); const step = r1((before.x - moved.x) * moved.z);
    say(jump < .5 && Math.abs(step - 40) < 3 && !(await ask('dbg.mv.pin')), `  one finger lifted, the other drags on`, `jumps ${r1(jump)} m; then 40 px with one finger moves the map ${step} px`);
  }
  { await home(); const m0 = await mv(); await down(0, [150, 520]); await down(1, [250, 520]); await glide([[0, [5, 520]], [1, [398, 520]]], 30); await glide([[0, [180, 520]], [1, [220, 520]]], 4); await lift(0); await lift(1); for (let i = 0; i < 2; i++) { await down(0, [180, 520]); await down(1, [220, 520]); await glide([[0, [5, 520]], [1, [398, 520]]], 30); await lift(0); await lift(1); } const m1 = await mv(); say(m1.z <= 5.0001 && m1.z > 4.99, 'apart, again and again: no closer than the wheel goes', `scale ${r2(m1.z)}, the wheel stops at 5`); }
  { await home(); for (let i = 0; i < 4; i++) { await down(0, [20, 520]); await down(1, [380, 520]); await glide([[0, [190, 520]], [1, [210, 520]]], 20); await lift(0); await lift(1); } const m1 = await mv(); say(m1.z >= .2999 && m1.z < .5, 'together, again and again: no farther than the wheel goes', `scale ${r2(m1.z)}, the wheel stops at 0.3`); }
  { await home(); const m0 = await mv(); await down(0, [200, 520]); await glide([[0, [120, 460]]], 10); await lift(0); const m1 = await mv(); const dx = r1((m0.x - m1.x) * m1.z), dy = r1((m0.y - m1.y) * m1.z); say(Math.abs(dx + 80) < 3 && Math.abs(dy + 60) < 3 && m1.z === m0.z, 'one finger drags', `the map moved ${dx}, ${dy} px with the finger, which moved -80, -60`); }
  { await home(); await tap([200, 600]); const p = await ask('!!dbg.mv.pin || !document.getElementById("card").hidden'); say(p, 'a tap on the map picks the spot or the building'); }
  say(await scale() === 1, 'the page did not grow', `scale ${await scale()}`);
  await ask('dbg.showMap(false), 0'); await wait(.4);
  }
  const mm = await mid('#mini'), r = mm[2] / 2, lab = await mid('#mini-r');
  const mini = () => ask('dbg.mini'), metres = async () => +((await label()).match(/(\d+) m/)?.[1] ?? NaN), nx = v => [90, 180, 360].find(q => q > v * 1.04) ?? 90;
  const pinchMini = async (g0, g1) => { await down(0, [mm[0] - g0 / 2, mm[1]]); await down(1, [mm[0] + g0 / 2, mm[1]]); await glide([[0, [mm[0] - g1 / 2, mm[1]]], [1, [mm[0] + g1 / 2, mm[1]]]]); await lift(0); await wait(.05); await lift(1); await wait(.3); };
  if (part('small')) {
  console.log('— the small round map'); say(!!mm && !!lab, 'small map and its label are on the screen');
  { const s0 = await metres(); await pinchMini(r * .5, r * 1.6); const s1 = await metres(), q = await mini(); say(s1 < s0 * .5 && !(await mapOpen()), 'two fingers apart on it: closer, and the large map stays shut', `${s0} m to ${s1} m (range ${r1(q.span.foot)})`); }
  { const s0 = await metres(); await pinchMini(r * 1.6, r * .5); const s1 = await metres(); say(s1 > s0 * 2 && !(await mapOpen()), 'two fingers together: farther, and the large map stays shut', `${s0} m to ${s1} m`); }
  { for (let i = 0; i < 4; i++) await pinchMini(r * 1.7, r * .3); const s = await metres(); say(s === 400, 'together again and again: no farther than 400 m', `${s} m`); for (let i = 0; i < 5; i++) await pinchMini(r * .3, r * 1.7); const t = await metres(); say(t === 40, 'apart again and again: no closer than 40 m', `${t} m`); }
  { await pinchMini(r * .8, r * 1.1); const s0 = await metres(); await tap([lab[0], lab[1]]); const s1 = await metres(); await tap([lab[0], lab[1]]); const s2 = await metres(); say(s1 === nx(s0) && s2 === nx(s1) && !(await mapOpen()), 'a tap on the label steps to the next range, as before', `${s0} m, then ${s1} m, then ${s2} m`); }
  { const s0 = await metres(); await down(5, [lab[0], lab[1]]); await wait(.05); await lift(5); await wait(.08); await down(5, [lab[0], lab[1]]); await wait(.05); await lift(5); await wait(.3); const s1 = await metres(); say(s1 === nx(nx(s0)) && (await scale()) === 1, 'a double tap on the label steps twice, and the page does not grow', `${s0} m to ${s1} m`); }
  { await tap([mm[0], mm[1] + r * .4]); const o = await mapOpen(); say(o, 'one finger on the small map opens the large one'); if (o) { await ask('dbg.showMap(false), 0'); await wait(.4); } }
  { const thumb = await mid('#stick'), h = thumb ? [thumb[0], thumb[1]] : [90, 640]; await down(0, h); await glide([[0, [h[0], h[1] - 50]]], 6); await wait(.4); await tap([mm[0], mm[1] + r * .4], 1); const o = await mapOpen(); say(o, 'the left thumb pushes the stick, the right finger taps the small map: the large one opens'); await lift(0); if (o) { await ask('dbg.showMap(false), 0'); } await wait(.4); }
  say(await scale() === 1, 'the page did not grow', `scale ${await scale()}`);
  }

  if (part('plan')) {
  console.log('— inside: the floor plan');
  await ask('dbg.goIn(dbg.rooms.doors.find(d => d.id === "cherry-engineering")), 0'); await wait(3);
  { const s0 = await metres(); await pinchMini(r * .5, r * 1.6); const s1 = await metres(); say(s1 < s0 && !(await ask('document.getElementById("mini").classList.contains("open")')), 'the small plan: two fingers apart, closer, and it does not open', `${s0} m to ${s1} m`); }
  await tap([mm[0], mm[1]]); await wait(.5); const big = await ask('dbg.planMap.open'); say(big, 'a tap on the small plan opens it large');
  if (big) {
    const pm = await mid('#mini'), R0 = await ask('dbg.planMap.view().r'); const pin = async (g0, g1) => { await down(0, [pm[0] - g0 / 2, pm[1]]); await down(1, [pm[0] + g0 / 2, pm[1]]); await glide([[0, [pm[0] - g1 / 2, pm[1]]], [1, [pm[0] + g1 / 2, pm[1]]]]); await lift(0); await lift(1); await wait(.3); };
    await pin(60, 200); const R1 = await ask('dbg.planMap.view().r'); say(R1 < R0 * .6, 'the large plan: two fingers apart, closer', `${r1(R0)} m to ${r1(R1)} m`);
    await pin(200, 90); const R2 = await ask('dbg.planMap.view().r'); say(R2 > R1 * 1.5 && (await ask('dbg.planMap.open')), 'the large plan: two fingers together, farther', `${r1(R1)} m to ${r1(R2)} m`);
  }
  say(await scale() === 1, 'the page did not grow', `scale ${await scale()}`);
  }
  const errs = B.errors.filter(e => !/favicon|^warning: THREE\./.test(e)); say(!errs.length, 'no errors in the console', errs.slice(0, 3).join(' | '));
} finally { await B.close(); }
console.log(bad ? `\n${bad} WRONG` : '\nall ok'); process.exitCode = bad ? 1 : 0;
