// Menu, Speed test (or walk.html?test): finds out on this very device what holds the picture back. Turns a full circle, runs across
// the campus for a while and writes down every stop, then turns the same circle twice more, once with half the pixels.
const wait = s => new Promise(r => setTimeout(r, s * 1000)), at = (L, q) => { const a = [...L].sort((x, y) => x - y); return a[Math.min(a.length - 1, a.length * q | 0)] || 0; }, fps = ms => (1000 / ms).toFixed(0);
const STOP = 45, TURN = 6, RUN = 18;      // a frame longer than STOP ms is felt as a jerk
export async function check({ R, frame, st, scale, top, size, stalls }) {
  document.getElementById('speed-box')?.remove(); const box = document.createElement('div'); box.id = 'speed-box'; box.setAttribute('role', 'status'); box.style.cssText = 'visibility:visible;position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top, 0px));z-index:99;background:#faf8f3;color:#17191c;font:14px/1.45 system-ui;padding:12px;border-top:6px solid #c8202f;white-space:pre-wrap;user-select:text;-webkit-user-select:text;max-height:80vh;overflow:auto'; document.body.append(box);
  box.textContent = 'Test: press Explore freely, then leave the phone alone for 40 seconds.'; while (!st.playing) await wait(.3);
  const home = st.p.clone(), yaw = st.yaw, sprint = st.sprint, foot = st.mode === 'foot' && !st.fly, count = () => [R.info.programs.length, R.info.memory.textures, R.info.memory.geometries]; let o = null, last = 0, was = count(), x = 0, z = 0, stuck = 0; st.test = true;
  R.setAnimationLoop(ms => {
    const gap = last ? ms - last : 0; last = ms;
    if (o && gap) {
      o.gaps.push(gap); o.t += gap / 1000; if (gap > STOP) o.stops.push({ t: o.t, gap, ...o.prev });      // the time between two frames belongs to the work of the one before
      if (o.run) { st.stick = [0, -1]; if ((stuck += gap) > 500) { if (Math.hypot(st.p.x - x, st.p.z - z) < .8) st.yaw += 1.1; x = st.p.x; z = st.p.z; stuck = 0; } } else st.yaw = yaw + Math.min(1, o.t / o.len) * 2 * Math.PI;
    }
    const t = performance.now(); frame(ms); const work = performance.now() - t, now = count(); if (o) { o.work.push(work); o.calls = Math.max(o.calls, R.info.render.calls); o.tris = Math.max(o.tris, R.info.render.triangles); o.prev = { work, what: ['new shader', 'new picture', 'new shape'].filter((_, i) => now[i] > was[i]) }; } was = now;
  });
  const part = async (name, len, pr, run) => { box.textContent = `Testing: ${name}…`; scale(pr); if (!run) { st.p.copy(home); st.yaw = yaw; st.stick = [0, 0]; st.v = 0; } st.sprint = !!run; await wait(.6); last = 0; o = { name, len, run, t: 0, gaps: [], work: [], stops: [], calls: 0, tris: 0, prev: { work: 0, what: [] } }; const q = o, end = performance.now() + len * 2500; while (q.t < len && performance.now() < end) await wait(.1); o = null; return q; };
  const L = [await part('look around', TURN, top)]; if (foot) L.push(await part('run', RUN, top, true)); L.push(await part('half the pixels', TURN, top / 2), await part('look around again', TURN, top));
  st.p.copy(home); st.yaw = yaw; st.stick = [0, 0]; st.v = 0; st.sprint = sprint; scale(top); st.test = false; R.setAnimationLoop(frame); box.onclick = () => box.remove();
  if (L.some(q => q.gaps.length < 20)) { box.textContent = 'The page was in the background, so nothing was measured. Keep it in front and start again. Tap to close.'; return L; }
  for (const q of L) { const usual = at(q.gaps, .5); q.stops = q.stops.filter(s => s.gap > 2.2 * usual); }      // on a screen held at 30 a second, one frame missed is not a jerk
  const m = q => at(q.gaps, .5), full = m(L[L.length - 1]), half = m(L[L.length - 2]), work = at(L[L.length - 1].work, .5), stops = L.flatMap(q => q.stops.map(s => ({ ...s, name: q.name }))), x2 = R.getContext().getExtension('WEBGL_debug_renderer_info'), gpu = x2 ? R.getContext().getParameter(x2.UNMASKED_RENDERER_WEBGL) : 'unknown', ready = performance.getEntriesByName('ready')[0]?.startTime;
  const pace = full < 18.5 ? 'Smooth when nothing new comes up.' : full > 31 && full < 35.5 && half > 31 ? 'Held at 30 frames a second: is low power mode on?' : half < full * .8 ? 'Limit: the graphics chip. Fewer pixels help.' : work > full * .55 ? 'Limit: the processor.' : 'Slow, but neither pixels nor script alone.';
  const jerks = stops.length ? `${stops.length} ${stops.length > 1 ? 'jerks' : 'jerk'}, longest ${Math.max(...stops.map(s => s.gap)).toFixed(0)} ms.` : 'No jerks.';
  box.textContent = `${pace} ${jerks}\n\n${L.map(q => `${q.name}: ${fps(m(q))} fps, slow frames ${fps(at(q.gaps, .95))}, script ${at(q.work, .5).toFixed(1)} ms, ${q.calls} draws, ${(q.tris / 1e6).toFixed(2)} M, ${q.stops.length} jerks`).join('\n')}${stops.length ? '\n\nLongest: ' + [...stops].sort((a, b) => b.gap - a.gap).slice(0, 5).map(s => `${s.gap.toFixed(0)} ms (${s.name} ${s.t.toFixed(0)} s, script ${s.work.toFixed(0)}${s.what.length ? ', ' + s.what.join(', ') : ''})`).join('; ') : ''}\n\n${stalls ? stalls() + '\n\n' : ''}${gpu}\nscreen ${innerWidth} x ${innerHeight}, scale ${top.toFixed(2)} (device ${devicePixelRatio})\n${size}${ready ? `, ready after ${(ready / 1000).toFixed(1)} s` : ''}\n\nPlease send a screenshot of this box. Tap it to close.`;
  return L;
}
