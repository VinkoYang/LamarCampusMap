// Walk the campus in 3D. Reuses the map app's walking network and place data.
// Links: safety/#at=<id> | #to=<id>&from=<id>&via=<id>,<id> | &time=17.5&weather=storm (clear partly overcast rain storm severe fog); also ?weather=&time=
import * as THREE from 'three';
import { World } from './world.js';
import { Weather, centralOffset, weatherName, LABELS } from './weather.js';
import { WalkGraph, joinLegs } from '../../js/graph.js';
import { dist, pointAlong, formatDist, walkMinutes } from '../../js/geo.js';
import { Player, Crowd, savedLook, loadPeople } from './crowd.js';

const $ = id => document.getElementById(id), body = document.body;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').trim();
const touch = matchMedia('(pointer: coarse)').matches, Q = new URLSearchParams(location.search);
const low = Q.has('low') || (touch && !Q.has('high'));
const STARTS = [['setzer-student-center', 'Setzer Student Center'], ['mary-john-gray-library', 'Gray Library'], ['cherry-engineering', 'Cherry Engineering'], ['nancy-and-ken-evans-welcome-center', 'Evans Welcome Center']];
const EYE = 1.68, LOW_EYE = 1.0, VIEW_KEY = 'lamarSafety.view';

let toastT; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); };
let done = 0; const step = (p, n = 1) => p.then(v => { done += n; $('load-bar').style.width = `${done / 10 * 100}%`; return v; });
const get = (u, k) => step(fetch(u).then(r => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r[k](); }));
async function photo(u, srgb, max) {
  const b = await (await fetch(u)).blob();
  // three does not flip ImageBitmaps, so flip here
  const o = { imageOrientation: 'flipY', colorSpaceConversion: 'none' }; if (low) Object.assign(o, { resizeWidth: 2048, resizeHeight: 2048, resizeQuality: 'high' });
  const t = new THREE.Texture(await createImageBitmap(b, o)); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = max; t.needsUpdate = true; return t;
}

const st = { p: new THREE.Vector3(), yaw: 0, pitch: -.02, vy: 0, fly: false, alt: 70, keys: new Set(), stick: [0, 0], bob: 0, playing: false, route: null, auto: false, names: false, run: false, third: localStorage.getItem(VIEW_KEY) !== 'first', dist: 3.4, low: false };
let R, scene, cam, W, sky, graph, places = new Map(), content, me = null, crowd = null;

async function boot() {
  if (/[#&](to|at)=/.test(location.hash)) body.classList.add('linked');      // a link goes straight in: only show the progress bar
  R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .82;
  const an = Math.min(low ? 4 : 12, R.capabilities.getMaxAnisotropy());
  const [data, terrain, trees, ground, surf, g, c] = await Promise.all([get('../data/walk/world.json', 'json'), get('../data/walk/terrain.bin', 'arrayBuffer'), get('../data/walk/trees.bin', 'arrayBuffer'),
    step(photo('../data/walk/ground.webp', true, an), 2), step(photo('../data/walk/surface.webp', false, an), 2), get('../data/graph.json', 'json'), get('../data/content.json', 'json')]), dir = await fetch('../data/directory.json').then(r => r.json()).catch(() => ({ units: [] }));
  content = c.buildings; graph = new WalkGraph(g);
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(66, 1, .15, 7000); cam.rotation.order = 'YXZ';
  W = new World(data, { low }); W.setTerrain(terrain); W.buildGround(ground, surf); W.buildBuildings(); W.buildTrees(trees); scene.add(W.group);
  graph.setObstacles(W.b.map(b => { const r = []; for (let i = 0; i < b.ring.length; i += 2) r.push(W.toLngLat(b.ring[i], -b.ring[i + 1])); r.push(r[0]); return r; }));
  for (const b of W.b) if (b.id && b.name && !places.has(b.id)) {
    const k = content[b.id] || {}, units = (dir.units || []).filter(u => u.building === b.id);
    const inside = [...units.map(u => u.room ? `${u.name}, room ${u.room}` : u.name), ...(k.departments || []).filter(d => !units.some(u => norm(u.name).includes(norm(d)) || norm(d).includes(norm(u.name))))];
    places.set(b.id, { id: b.id, name: b.name, short: b.short || b.name, b, ref: k.ref || b.ref, inside, hay: norm(`${b.name} ${b.short} ${(k.aliases || []).join(' ')} ${inside.join(' ')} ${units.flatMap(u => u.aliases || []).join(' ')}`), access: graph.access[b.id] || nearNodes(b) });
  }
  // the 2D network does not know buildings that only the lidar shows: close links that run through them
  for (const e of graph.edges) if (e.kind === 5) { const [a, c] = W.toXZ(graph.coord[e.a]), [d, f] = W.toXZ(graph.coord[e.b]); for (let i = 0; i <= 8; i++) if (W.at(a + (d - a) * i / 8, c + (f - c) * i / 8)?.found) { e.cost = Infinity; break; } }
  sky = new Weather(scene, W, low, R); wxStart(); makeRoute(); makeMini(); fit(); addEventListener('resize', () => { fit(); syncView(); });
  const n = central(); setTime(Q.fixed ? sky.hour : n > 7.2 && n < 17.2 ? n : 15); step(Promise.resolve(), 1);
  body.classList.add('gate'); body.classList.remove('loading'); performance.mark('ready');
  $('starts').innerHTML = STARTS.filter(s => places.has(s[0])).map(([id, l]) => `<button data-id="${id}"><span>${esc(l)}</span><span>Start here</span></button>`).join('');
  $('starts').onclick = e => { const b = e.target.closest('button'); if (b) { goTo(b.dataset.id); play(); } };
  goTo(STARTS[0][0]); st.gateYaw = st.yaw;
  readHash(); addEventListener('hashchange', readHash);
  R.setAnimationLoop(frame); syncView(); people();
}
// the player's person and the crowd load after the campus: the page works without them
async function people() {
  try {
    const lib = await loadPeople('people/'), look = savedLook();
    me = await Player.make(lib, look, scene); me.low = st.low; scene.add(me.root); me.root.position.set(st.p.x, W.height(st.p.x, st.p.z), st.p.z); me.yaw = st.yaw + Math.PI;
    $('me-name').textContent = `You: ${me.p.info.label}${look.id ? '' : ' (not chosen yet)'}`;
    crowd = new Crowd(scene, W, graph, sky); crowd.px = st.p.x; crowd.pz = st.p.z;
    await crowd.fill(lib, { walkers: Q.has('crowd') ? +Q.get('crowd') : low ? 8 : 18, groups: Q.has('groups') ? +Q.get('groups') : low ? 2 : 4, kinds: low ? 4 : 8, exclude: me.p.info.id });
  } catch (e) { console.error(e); toast('People did not load: the campus works without them'); }
}
function nearNodes(b) {              // a building the 2D map lacks: join it to the closest network points
  const L = []; graph.coord.forEach((q, i) => { const [x, z] = W.toXZ(q); if (Math.abs(x - b.c[0]) < 120 && Math.abs(z + b.c[1]) < 120 && !W.at(x, z)) L.push([W.edge(b, x, z), i, q]); });
  return L.sort((a, c) => a[0] - c[0]).slice(0, 4).filter(l => l[0] < 40).map(l => [l[1], ...l[2]]);
}
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('weather') || h.has('time')) { const w = weatherName(h.get('weather')); if (w) sky.to(w, 0); const t = parseFloat(h.get('time')); setTime(Number.isFinite(t) ? Math.min(24, Math.max(0, t)) : sky.hour); }
  const to = places.get(h.get('to')), at = places.get(h.get('at'));
  if (to) {
    const from = places.get(h.get('from')) || places.get('nancy-and-ken-evans-welcome-center');
    startRoute(from, [...(h.get('via') || '').split(',').map(i => places.get(i)).filter(Boolean), to], true); play();
  } else if (at) { goTo(at.id); play(); }
}
function play() { $('gate').classList.add('off'); body.classList.remove('gate'); st.playing = true; $('view').focus({ preventScroll: true }); }
function central() { const d = new Date(), u = d.getUTCHours() + d.getUTCMinutes() / 60 + centralOffset(d); return (u + 24) % 24; }
function setTime(h) { sky.set(h); $('hour').value = h; const m = Math.round(h * 60) % 1440, H = m / 60 | 0; $('clock').textContent = `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; wxSync(); }
function wxSync() {
  document.querySelectorAll('.wx button').forEach(b => { b.classList.toggle('on', b.dataset.w === sky.weather); b.setAttribute('aria-pressed', b.dataset.w === sky.weather); });
  $('wx-note').hidden = sky.weather !== 'severe'; $('wx-now').textContent = LABELS[sky.weather];
}
function wxStart() {                 // ?weather=storm&time=17.5 in the query works as well as in the hash
  const w = weatherName(Q.get('weather')), t = parseFloat(Q.get('time')); if (w) sky.to(w, 0); if (Number.isFinite(t)) { sky.hour = Math.min(24, Math.max(0, t)); Q.fixed = true; }
  $('b-sound').setAttribute('aria-pressed', sky.sound.on);
}

// ── size and picture quality: follows the measured frame time ──
let pr = Math.min(devicePixelRatio, low ? 1.5 : 1.75), slow = 0, fast = 0; const prMax = pr;
function fit() { R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 76 : 64; cam.updateProjectionMatrix(); }
function pace(dt) {
  if (dt > .2) return; slow = dt > .037 ? slow + 1 : Math.max(0, slow - 2); fast = dt < .0175 ? fast + 1 : 0;
  if (slow > 45 && pr > .8) { pr = Math.max(.8, pr * .85); slow = 0; fit(); }
  else if (slow > 90 && crowd?.thin()) slow = 0;            // still slow at the lowest resolution: fewer people
  else if (fast > 600 && pr < prMax) { pr = Math.min(prMax, pr * 1.1); fast = 0; fit(); }
}

// ── moving ──
function standNear(p) {              // a clear spot outside the door side, looking at the building
  const [cx, cy] = p.b.c, tx = cx, tz = -cy; let best = null;
  for (const [node, lng, lat] of p.access.length ? p.access : [[-1, ...W.toLngLat(tx, tz)]]) {
    const [ax, az] = W.toXZ([lng, lat]); let dx = 0, dz = 0;
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; if (!W.at(ax + Math.cos(a) * 4, az + Math.sin(a) * 4)) { dx += Math.cos(a); dz += Math.sin(a); } }
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; let d = 0; while (d < 30 && !W.blocked(ax + dx * (d + 2), az + dz * (d + 2))) d += 2;
    const x = ax + dx * d, z = az + dz * d; if (W.blocked(x, z)) continue;
    let crowd = 0; for (let i = 0; i < W.nt; i++) { const tX = W.trees[5 * i] - (x + ax) / 2, tZ = W.trees[5 * i + 2] - (z + az) / 2, q = Math.hypot(tX, tZ); if (q < 20) crowd += W.trees[5 * i + 4] * (1 - q / 20); }
    const sun = sky ? dx * sky.L.x + dz * sky.L.z : 0, mapped = node >= 0 ? graph.mappedDegree(node) > 0 : 0;
    const s = Math.min(d, 26) + sun * 6 - crowd * .7 + (mapped ? 4 : 0);
    if (!best || s > best.s) best = { s, x, z, yaw: Math.atan2(dx, dz) };
  }
  return best || { x: tx + 60, z: tz, yaw: Math.PI / 2 };
}
function goTo(id) {
  const p = places.get(id); if (!p) return; const s = standNear(p);
  st.p.set(s.x, W.height(s.x, s.z), s.z); st.yaw = s.yaw; st.pitch = .06; st.y = undefined; if (st.fly) toggleFly(); st.p.set(s.x, W.height(s.x, s.z), s.z); st.pitch = .06; W.placeTrees(s.x, s.z, true);
}
function toggleFly() { st.fly = !st.fly; if (st.fly) setLow(false); syncView(); $('b-fly').setAttribute('aria-pressed', st.fly); st.alt = 70; if (st.fly) { st.auto = false; syncTrip(); st.pitch = Math.min(st.pitch, -.45); } else { st.pitch = 0; free(); } }
function syncView() { $('b-view').setAttribute('aria-pressed', st.third); $('b-view').querySelector('span').textContent = (st.third ? '3rd' : '1st') + (innerWidth > 760 ? ' person' : ''); }
// crouch (low under smoke) and raise a hand: st.low for scenario scripts; the person plays crouch / wave
function setLow(on) { st.low = !!on && !st.fly; if (me) me.low = st.low; $('b-low').setAttribute('aria-pressed', st.low); }
function toggleLow() { if (st.fly) return; setLow(!st.low); }
function raiseHand() { if (st.fly) return; if (st.low) return toast('Stand up first (C) to raise a hand'); if (!me?.raise()) toast('Stop walking to raise a hand'); else if (!st.third || !me) toast('Hand raised'); }
function toggleView() { st.third = !st.third; localStorage.setItem(VIEW_KEY, st.third ? 'third' : 'first'); syncView(); }
function free() { if (!W.blocked(st.p.x, st.p.z)) return; for (let r = 2; r < 120; r += 2) for (let a = 0; a < 6.28; a += .5) { const x = st.p.x + Math.cos(a) * r, z = st.p.z + Math.sin(a) * r; if (!W.blocked(x, z)) { st.p.x = x; st.p.z = z; return; } } }
const K = (...k) => k.some(x => st.keys.has(x)) ? 1 : 0;
function move(dt) {
  let f = K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') - st.stick[1], s = K('KeyD') - K('KeyA') + st.stick[0];
  st.yaw += (K('ArrowLeft') - K('ArrowRight')) * 1.7 * dt;
  const mag = Math.hypot(f, s); if (mag > 1) { f /= mag; s /= mag; }
  if (mag > .1 && st.auto) { st.auto = false; syncTrip(); }
  const run = st.run = !st.low && !!(K('ShiftLeft', 'ShiftRight') || Math.hypot(...st.stick) > .97);
  if (st.auto && st.route) { autoWalk(dt); return; }
  const v = st.fly ? (run ? 110 : 45) : pace0(run), dx = (-Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * v * dt, dz = (-Math.cos(st.yaw) * f - Math.sin(st.yaw) * s) * v * dt;
  if (st.fly) {
    st.alt = Math.min(420, Math.max(22, st.alt + (K('Space', 'KeyR') - K('KeyC')) * 45 * dt));
    const m = W.half - 60; st.p.x = Math.min(m, Math.max(-m, st.p.x + dx)); st.p.z = Math.min(m, Math.max(-m, st.p.z + dz));
  } else {
    const n = Math.ceil(Math.hypot(dx, dz) / .3) || 1;
    // buildings, and (once loaded) people and tree trunks
    const hit = (x, z) => W.blocked(x, z) || !!crowd?.solid(x, z, st.p.x, st.p.z);
    for (let i = 0; i < n; i++) { if (!hit(st.p.x + dx / n, st.p.z)) st.p.x += dx / n; if (!hit(st.p.x, st.p.z + dz / n)) st.p.z += dz / n; }
    st.bob += Math.hypot(dx, dz);
  }
}
// walking speed is the speed the person's walk (or run) clip was made at, so the feet do not slide
function pace0(run) { if (st.low) return me?.crouch ?? .55; return run ? me?.run ?? 2.8 : me?.walk ?? 1.2; }
function autoWalk(dt) {
  const r = st.route, v = pace0(st.run); r.s = Math.min(r.length, r.s + v * dt); st.bob += v * dt;
  const [x, z] = W.toXZ(pointAlong(r.coords, r.cum, r.s)), [ax, az] = W.toXZ(pointAlong(r.coords, r.cum, Math.min(r.length, r.s + 9)));
  st.p.x = x; st.p.z = z;
  if (Math.hypot(ax - x, az - z) > 2 && !drag) { const y = Math.atan2(x - ax, z - az), d = ((y - st.yaw + Math.PI * 3) % (2 * Math.PI)) - Math.PI; st.yaw += d * Math.min(1, dt * 2.2); st.pitch *= 1 - Math.min(1, dt); }
}

// ── route on the ground ──
let discs;
function makeRoute() {
  discs = new THREE.InstancedMesh(new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xE0193A, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 3000);
  discs.count = 0; discs.frustumCulled = false; scene.add(discs);
}
function startRoute(from, list, stand) {
  const legs = []; let a = from ? from.access : W.toLngLat(st.p.x, st.p.z);
  for (const p of list) { const r = graph.route(a, p.access); if (!r) { toast(`No walking route to ${p.name}`); return; } legs.push({ route: r, name: p.name }); const e = r.coords[r.coords.length - 1]; a = p.access.filter(q => dist([q[1], q[2]], e) < 1); if (!a.length) a = p.access; }
  const { route, maneuvers } = joinLegs(legs), M = new THREE.Matrix4(); st.route = Object.assign(route, { s: 0, m: maneuvers, to: list[list.length - 1] });
  let k = 0; for (let s = 1.5; s < route.length && k < 3000; s += Math.max(3, route.length / 2990)) { const [x, z] = W.toXZ(pointAlong(route.coords, route.cum, s)); discs.setMatrixAt(k++, M.makeTranslation(x, W.height(x, z) + .07, z)); }
  discs.count = k; discs.instanceMatrix.needsUpdate = true; st.auto = false;
  if (stand) { if (st.fly) toggleFly(); const [x, z] = W.toXZ(route.coords[0]), [bx, bz] = W.toXZ(pointAlong(route.coords, route.cum, 12)); st.p.set(x, 0, z); free(); st.yaw = Math.atan2(x - bx, z - bz); st.pitch = -.05; W.placeTrees(x, z, true); }
  $('trip').hidden = false; $('card').hidden = true; syncTrip(); trip();
}
function endRoute() { st.route = null; st.auto = false; discs.count = 0; $('trip').hidden = true; }
function syncTrip() { $('trip-auto').textContent = st.auto ? 'Pause' : 'Walk for me'; }
function trip() {
  const r = st.route; if (!r) return;
  if (!st.auto) {                    // progress = nearest point on the line, searched around the last one
    const p = W.toLngLat(st.p.x, st.p.z); let b = [1e9, r.s]; for (let s = Math.max(0, r.s - 40); s <= Math.min(r.length, r.s + 60); s += 2) { const d = dist(p, pointAlong(r.coords, r.cum, s)); if (d < b[0]) b = [d, s]; } r.s = b[1]; r.off = b[0];
  } else r.off = 0;
  const left = r.length - r.s, n = r.m.find(m => m.at > r.s + 3) || r.m[r.m.length - 1];
  if (left < 6 && r.off < 15) { toast(`You have arrived at ${r.to.name}`); const [x, z] = [r.to.b.c[0], -r.to.b.c[1]]; st.yaw = Math.atan2(st.p.x - x, st.p.z - z); st.pitch = .1; endRoute(); return; }
  $('trip-left').textContent = `${formatDist(left)}, ${walkMinutes(left)} min to ${r.to.short}`;
  $('trip-turn').textContent = r.off > 30 ? 'Off the route: follow the red dots back' : `${n.text}${n.at - r.s > 8 ? ` in ${formatDist(n.at - r.s)}` : ''}`;
}
$('trip-auto').onclick = () => { if (!st.route) return; st.auto = !st.auto; if (st.auto && st.fly) toggleFly(); syncTrip(); };
$('trip-end').onclick = endRoute;

// ── what am I looking at ──
let seen = null; const dir = new THREE.Vector3();
function look() {
  cam.getWorldDirection(dir); const b = W.lookAt(cam.position, dir, st.fly ? 700 : 160), p = b && b.id ? places.get(b.id) : null;
  if (p === seen) return; seen = p; $('look').hidden = !p || !$('card').hidden; if (p) $('look-name').textContent = p.name;
}
function card(p) {
  if (!p) return; $('look').hidden = true; $('card').hidden = false; $('sky').hidden = true; $('b-sky').setAttribute('aria-pressed', false);
  const b = p.b, h = b.src === 'lidar' ? `${Math.round(b.top * 3.281)} ft tall (lidar)` : 'Height estimated';
  $('card').innerHTML = `<button class="x" aria-label="Close">×</button><h2>${esc(p.name)}</h2><p class="no">${p.ref ? `Building ${esc(p.ref)} on the campus map. ` : ''}${h}</p>
    <div class="go"><button class="pri" data-a="route">Show me the way</button><button data-a="jump">Go there now</button><a href="../index.html#b=${encodeURIComponent(p.id)}">Open in 2D map</a><a href="../index.html#to=${encodeURIComponent(p.id)}">Live directions</a></div>
    ${p.inside.length ? `<ul>${p.inside.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}`;
  $('card').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (e.target.closest('.x')) closeCard(); if (a === 'route') { if (!p.access.length) return toast('No walking route to this building'); if (st.fly) toggleFly(); startRoute(null, [p]); } if (a === 'jump') { endRoute(); goTo(p.id); closeCard(); } };
}
function closeCard() { $('card').hidden = true; seen = undefined; }
$('look').onclick = () => card(seen);

// ── names over buildings ──
const tags = []; const v3 = new THREE.Vector3();
function names() {
  const on = st.names || K('KeyN'); $('names').hidden = !on; if (!on) return;
  const L = []; for (const p of places.values()) { const [x, y] = p.b.c, d = Math.hypot(x - cam.position.x, -y - cam.position.z); if (d > (st.fly ? 900 : 380)) continue; v3.set(x, p.b.g + p.b.top + 2, -y).project(cam); if (v3.z < 1 && Math.abs(v3.x) < 1 && v3.y < 1.6 && v3.y > -1) L.push([d, p, (v3.x + 1) / 2 * innerWidth, Math.max(76, (1 - v3.y) / 2 * innerHeight)]); }
  L.sort((a, b) => a[0] - b[0]); const put = []; let k = 0;
  for (const [d, p, x, y] of L) {
    if (k >= 22) break; const w = p.short.length * 7.4 + 66; let Y = y, ok = false;
    for (let t = 0; t < 4 && !ok; t++, Y -= ok ? 0 : 27) ok = !put.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - Y) < 26) && (ok = true);
    if (!ok) continue; if (Y !== y) Y += 0; put.push([x, Y, w]);
    const e = tags[k] || (tags[k] = $('names').appendChild(document.createElement('div'))); if (e.k !== p.id + (d / 10 | 0)) { e.k = p.id + (d / 10 | 0); e.innerHTML = `${esc(p.short)}<span>${formatDist(d)}</span>`; }
    e.hidden = false; e.style.transform = `translate(${x | 0}px,${Y | 0}px) translate(-50%,-100%)`; k++;
  }
  for (; k < tags.length; k++) tags[k].hidden = true;
}

// ── small map and compass ──
let mapC; const mini = $('mini').getContext('2d'), comp = $('compass').firstElementChild.getContext('2d');
function makeMini() {
  mapC = document.createElement('canvas'); mapC.width = mapC.height = 1600; const g = mapC.getContext('2d'), k = .8, X = v => (v + 1000) * k, Y = v => (1000 - v) * k;
  g.fillStyle = '#D9D6C3'; g.fillRect(0, 0, 1600, 1600); g.lineCap = 'round';
  for (const e of graph.edges) { if (e.kind === 5) continue; const [a, b] = W.toXZ(graph.coord[e.a]), [c, d] = W.toXZ(graph.coord[e.b]); g.strokeStyle = e.kind === 2 ? '#fff' : '#B9A98F'; g.lineWidth = e.kind === 2 ? 6 : 2; g.beginPath(); g.moveTo(X(a), Y(-b)); g.lineTo(X(c), Y(-d)); g.stroke(); }
  for (const b of W.b) { g.fillStyle = b.id ? '#6A5D55' : '#BDB6A6'; g.beginPath(); for (const r of [b.ring, ...b.holes]) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(r[i]), Y(r[i + 1])); g.closePath(); } g.fill('evenodd'); }
}
function drawMini() {
  const S = 320, z = st.fly ? .55 : 1.5, c = mini, px = (st.p.x + 1000) * .8, py = (st.p.z + 1000) * .8;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#D9D6C3'; c.fillRect(0, 0, S, S); c.translate(S / 2, S / 2); c.rotate(st.yaw); c.scale(z, z); c.translate(-px, -py); c.drawImage(mapC, 0, 0);
  if (st.route) { c.strokeStyle = '#C8102E'; c.lineWidth = 6 / z; c.lineJoin = 'round'; c.beginPath(); st.route.coords.forEach((q, i) => { const [x, y] = W.toXZ(q); c[i ? 'lineTo' : 'moveTo']((x + 1000) * .8, (y + 1000) * .8); }); c.stroke(); }
  c.setTransform(1, 0, 0, 1, S / 2, S / 2); c.fillStyle = '#C8102E'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 6); c.lineTo(-12, 13); c.closePath(); c.stroke(); c.fill();
  c.rotate(st.yaw); c.fillStyle = '#1B1716'; c.font = '800 26px "Big Shoulders Display", sans-serif'; c.textAlign = 'center'; c.fillText('N', 0, -S / 2 + 30);
  const h = ((-st.yaw / Math.PI * 180) % 360 + 360) % 360, k = comp; k.clearRect(0, 0, 560, 56); k.textAlign = 'center'; k.shadowColor = 'rgba(0,0,0,.6)'; k.shadowBlur = 5;
  for (let a = 0; a < 360; a += 15) { const d = ((a - h + 540) % 360) - 180; if (Math.abs(d) > 78) continue; const x = 280 + d * 3.5, t = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[a]; k.globalAlpha = 1 - Math.abs(d) / 82; k.fillStyle = '#fff'; if (t) { k.font = `800 ${t.length > 1 ? 24 : 34}px "Big Shoulders Display", sans-serif`; k.fillText(t, x, 40); } else k.fillRect(x - 1, 22, 3, 14); }
  k.globalAlpha = 1;
}
$('mini').onclick = () => toggleFly();

// ── search ──
const q = $('q'), hits = $('hits'); let cur = 0;
function find() {
  const t = norm(q.value).split(/\s+/).filter(Boolean), L = [...places.values()].filter(p => p.access.length && t.every(w => p.hay.includes(w) || p.ref === w)).sort((a, b) => a.name.localeCompare(b.name));
  if (t.length) L.sort((a, b) => norm(b.name).startsWith(t[0]) - norm(a.name).startsWith(t[0]));
  cur = 0; hits.hidden = false; hits.innerHTML = L.map((p, i) => `<button role="option" data-id="${esc(p.id)}" class="${i ? '' : 'on'}"><b>${esc(p.name)}</b><span>${formatDist(Math.hypot(p.b.c[0] - st.p.x, -p.b.c[1] - st.p.z))}</span></button>`).join('') || '<p>No building matches. Rooms and people are in the 2D map search.</p>';
}
q.oninput = q.onfocus = find;
q.onkeydown = e => { const L = [...hits.querySelectorAll('button')]; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); L[cur]?.classList.remove('on'); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % (L.length || 1); L[cur]?.classList.add('on'); L[cur]?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') L[cur]?.click(); if (e.key === 'Escape') shut(); e.stopPropagation(); };
const shut = () => { hits.hidden = true; q.value = ''; q.blur(); $('view').focus({ preventScroll: true }); };
hits.onclick = e => { const b = e.target.closest('button'); if (b) { shut(); card(places.get(b.dataset.id)); } };

// ── input ──
const view = $('view'); let drag = null, stickId = null, lookId = null, stick0;
addEventListener('keydown', e => {
  if (!st.playing || e.target === q || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target !== view && (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter')) return;
  st.keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return;
  if (body.classList.contains('photo') && ['Escape', 'KeyP'].includes(e.code)) { body.classList.remove('photo'); return; }
  ({ KeyE: () => $('card').hidden ? card(seen) : closeCard(), KeyF: toggleFly, KeyV: toggleView, KeyC: toggleLow, KeyH: raiseHand, KeyT: () => $('b-sky').click(), KeyP: snap, Escape: () => { closeCard(); $('sky').hidden = true; $('b-sky').setAttribute('aria-pressed', false); }, KeyG: endRoute, Slash: () => { e.preventDefault(); q.focus(); } }[e.code] || (() => {}))();
});
addEventListener('keyup', e => st.keys.delete(e.code)); addEventListener('blur', () => st.keys.clear());
const turn = (dx, dy, k) => { st.yaw -= dx * k; st.pitch = Math.min(1.35, Math.max(-1.45, st.pitch - dy * k)); };
view.addEventListener('pointerdown', e => {
  view.focus({ preventScroll: true }); if (body.classList.contains('photo')) body.classList.remove('photo'); hits.hidden = true;
  view.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && stickId === null) { stickId = e.pointerId; stick0 = [e.clientX, e.clientY]; const s = $('stick'); s.style.display = 'block'; s.style.left = `${e.clientX - 55}px`; s.style.top = `${e.clientY - 55}px`; s.firstElementChild.style.transform = ''; return; }
  if (lookId === null) { lookId = e.pointerId; drag = { x: e.clientX, y: e.clientY, m: 0 }; view.classList.add('held'); }
});
view.addEventListener('pointermove', e => {
  if (e.pointerId === stickId) { let x = (e.clientX - stick0[0]) / 50, y = (e.clientY - stick0[1]) / 50; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } st.stick = [x, y]; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }
  else if (document.pointerLockElement === view) turn(e.movementX, e.movementY, .0022);
  else if (e.pointerId === lookId) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); turn(dx, dy, e.pointerType === 'mouse' ? .0032 : .0052); }
});
const lift = e => { if (e.pointerId === stickId) { stickId = null; st.stick = [0, 0]; $('stick').style.display = 'none'; } if (e.pointerId === lookId) { if (e.type === 'pointerup' && drag.m < 4 && e.pointerType === 'mouse' && document.pointerLockElement !== view) view.requestPointerLock?.()?.catch?.(() => {}); lookId = null; drag = null; view.classList.remove('held'); } };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
view.addEventListener('wheel', e => { const k = 1 + e.deltaY * .0008; if (st.fly) st.alt = Math.min(420, Math.max(22, st.alt * k)); else if (st.third) st.dist = Math.min(9, Math.max(1.6, st.dist * k)); }, { passive: true });
$('b-names').onclick = () => { st.names = !st.names; $('b-names').setAttribute('aria-pressed', st.names); };
$('b-fly').onclick = toggleFly; $('b-view').onclick = toggleView; $('b-low').onclick = toggleLow; $('b-hand').onclick = raiseHand;
$('b-sky').onclick = () => { const h = $('sky').hidden = !$('sky').hidden; $('b-sky').setAttribute('aria-pressed', !h); };
$('hour').oninput = e => setTime(+e.target.value); $('now').onclick = () => setTime(central());
document.querySelector('.wx').onclick = e => { const w = e.target.closest('button')?.dataset.w; if (w) { sky.to(w, 6); wxSync(); } };
$('b-sound').onclick = () => $('b-sound').setAttribute('aria-pressed', sky.sound.toggle());
let shot = false; const snap = () => { shot = true; };
$('b-photo').onclick = snap;
function save() { shot = false; view.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `lamar-campus-${Date.now()}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Photo saved to your downloads'); }, 'image/jpeg', .93); }
document.addEventListener('visibilitychange', () => { last = 0; });

// ── third person: the camera sits behind the person and comes closer when a wall or the ground is in the way ──
function chase() {
  st.pitch = Math.min(.7, Math.max(-.9, st.pitch)); const p = st.pitch - .2;    // looking a little down on the person, feet in view
  const fx = -Math.sin(st.yaw) * Math.cos(p), fy = Math.sin(p), fz = -Math.cos(st.yaw) * Math.cos(p);
  const ox = st.p.x, oy = st.y + .1, oz = st.p.z; let d = .4;
  for (; d < st.dist; d += .2) { const x = ox - fx * d, y = oy - fy * d, z = oz - fz * d, b = W.at(x, z, .25); if (b && !b.open && y < b.g + b.top + .5 || y < W.height(x, z) + .25) break; }
  d = Math.max(.4, d - .3); st.cd = st.cd === undefined || d < st.cd ? d : st.cd + (d - st.cd) * .08;   // pull in at once, ease back out
  const x = ox - fx * st.cd, z = oz - fz * st.cd, y = Math.max(oy - fy * st.cd, W.height(x, z) + .3);
  cam.position.set(x, y, z); cam.rotation.set(p, st.yaw, 0);
}

// ── frame ──
let last = 0, tick = 0;
function frame(t) {
  t /= 1000; const real = last ? t - last : .016, dt = Math.min(.05, real); last = t; tick++;
  if (st.playing) { move(dt); pace(real); } else st.yaw = st.gateYaw + Math.sin(t * .12) * .16;
  const gy = W.height(st.p.x, st.p.z), third = st.third && !st.fly && me, y = st.fly ? gy + st.alt : gy + (st.low ? LOW_EYE : EYE) + (third ? 0 : Math.sin(st.bob * 3.6) * .018);
  st.y = st.y === undefined || Math.abs(st.y - y) < .3 && !st.fly ? y : st.y + (y - st.y) * Math.min(1, dt * 5);
  if (third) chase(); else { cam.position.set(st.p.x, st.y, st.p.z); cam.rotation.set(st.pitch, st.yaw, 0); }
  cam.updateMatrixWorld();
  if (me) { me.root.visible = !!third; me.update(dt, st.p.x, gy, st.p.z, st.run, sky.cur, sky.windV); }
  if (crowd) crowd.update(dt, st.p.x, st.p.z, -Math.sin(st.yaw), -Math.cos(st.yaw), cam);
  W.placeTrees(st.p.x, st.p.z); sky.update(t, cam.position, cam);
  R.render(scene, cam); if (shot) save();
  if (tick % 3 === 0) names(); if (tick % 8 === 0) look(); if (tick % 4 === 0) drawMini(); if (tick % 12 === 0) trip();
}
if (Q.has('debug')) window.dbg = { st, get me() { return me; }, get crowd() { return crowd; }, get W() { return W; }, get sky() { return sky; }, get R() { return R; }, goTo, setTime, places, frame, setLow, raiseHand };
boot().catch(e => { console.error(e); $('load-text').innerHTML = `${esc(/WebGL/i.test(e.message) ? 'This browser cannot show 3D graphics.' : 'The campus did not load. Check the connection and reload.')} <a href="../index.html" style="color:var(--red)">Open the 2D map</a>`; });
