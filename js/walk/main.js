// Walk the campus in 3D, as yourself or behind an avatar. Reuses the map app's walking network and place data.
// Links: walk.html#pano=<id> | #at=<id> | #to=<id>&from=<id>&via=<id>,<id> | &time=17.5&weather=rain&season=autumn
import * as THREE from 'three';
import { World } from './world.js';
import { Sky, centralOffset, sunTimes, known } from './weather.js';
import { SkyPanel } from './skypanel.js';
import { WalkGraph, joinLegs } from '../graph.js';
import { mendWays, straighten, busyRoads, newWalks } from './mendways.js';
import { Tracks } from './tracks.js';
import { Lighter, quickNoise } from './lighter.js';
import { Lesson } from './lesson.js';
import { Outside } from './window.js'; import { update as inView } from './inview.js'; import { StillShade } from './stillshade.js'; import { joinStill } from './joined.js';
import { Life } from './life.js';
import { dist, pointAlong, formatDist, walkMinutes, cumulative } from '../geo.js';
import { loadPeople, roster, everyone, outdoors, Person, joints, ahead } from './people.js'; import { Mime } from './mymoves.js'; 
import { Nature, loadNature, seasonOf } from './nature.js';
import { Fixtures } from './fixtures.js';
import { ridden } from './bikes.js';
import { loadTrees } from './trees.js'; import { soon, file } from './load.js';
import { Bridges } from './bridges.js';
import { Fields } from './fields.js'; import { Plant } from './plant.js';
import { Campus } from './campus.js';
import { LAKE } from './world.js';
import { Planes } from './planes.js'; import { Orbs } from './orbs.js';
import { Props } from './props.js';
import { Crowd } from './crowd.js';
import { Parking } from './parking.js'; import { Traffic } from './traffic.js';
import { Rooms, Room, HALLS, TOWN, ways as townWay } from './rooms.js'; import { cherry, load as cherryPlan, ways as cherryWays } from './cherry.js'; import { ways as setzerWays } from './setzer.js'; import { Inside } from './inside.js'; import * as warm from './warm.js'; import * as once from './once.js'; import { WhosWho } from './whoswho.js'; import { icon } from './icons.js'; import { StartList } from './startlist.js'; import { Plan, turn as planTurn } from './plan.js'; import { PlanMap } from './planmap.js'; import { Crossings } from './crossings.js'; import { Shelters } from './shelters.js'; import { Active } from './active.js'; import { Scenes } from './scenes.js'; import { JoinIn } from './joinin.js'; import { VERSION, VERSIONS } from './versions.js'; import { MORE } from './interiors.js';
import { Gladys } from './gladys.js';
import { Game } from './game.js';
import { Hear } from './hear.js';
import { INTRO, SPOTS, tx } from './guide.js';
import { Fleet } from './vehicles.js';
import { openPad } from './covered.js'; import { stairSpeed } from './treads.js'; import { footShade } from './footshade.js'; import { floors } from './floors.js';
import * as sound from './sound.js';
import * as chat from './chat.js';
import { t, zh, apply, help, turnText } from './i18n.js';
import { fingers } from './fingers.js';
import { pinch, nextRange, metres } from './pinch.js';

const $ = id => document.getElementById(id), body = document.body;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').trim();
const keep = (k, v) => { if (v !== undefined) localStorage.setItem('walk-' + k, v); return localStorage.getItem('walk-' + k); };
const touch = matchMedia('(pointer: coarse)').matches, Q = new URLSearchParams(location.search);
// A phone that runs out of memory throws the page away and loads it again, over and over. The mark is taken off whenever the page is left in the usual way, so one that is still there means the last visit broke off: then a lighter campus. ?low&frail shows that one at once
function fell() { const s = v => { try { v ? sessionStorage.setItem('walk-open', v) : sessionStorage.removeItem('walk-open'); } catch { /* private window */ } }; let was = null; try { was = sessionStorage.getItem('walk-open') || sessionStorage.getItem('walk-chip'); } catch { /* the same */ } const on = was ? 'light' : 'yes'; s(on); addEventListener('pagehide', () => s(was ? 'light' : '')); addEventListener('pageshow', () => s(on)); document.addEventListener('visibilitychange', () => s(document.hidden && !was ? '' : on)); return !!was; }
const cfg = { q: keep('q') || 'auto', crowd: keep('crowd') || 'many', sens: +(keep('sens') || 1), third: true, tips: keep('tips') || 'on', voice: keep('voice') || 'on' };
const low = Q.has('low') || (!Q.has('high') && (cfg.q === 'low' || (touch && cfg.q !== 'high'))), frail = low && (fell() || Q.has('frail')), CROWD = { none: 0, few: frail ? 8 : low ? 18 : 40, many: frail ? 16 : low ? 44 : 96 };
const STARTS = [['setzer-student-center', 'Setzer Student Center'], ['mary-john-gray-library', 'Gray Library'], ['cherry-engineering', 'Cherry Engineering'], ['nancy-and-ken-evans-welcome-center', 'Evans Welcome Center']];
const WALKS = [['First day on campus', 'nancy-and-ken-evans-welcome-center', ['wimberly', 'setzer-student-center', 'mary-john-gray-library', 'brooks-shivers-dining-hall']], ['Engineering and science', 'cherry-engineering', ['lucas-engineering', 'maes', 'archer-building', 'hayes-biology', 'science-technology-building']],
  ['Arts and music', 'dishman-art-museum', ['art', 'james-m-jimmy-simmons-music-building', 'university-theatre-kvlu', 'communication']], ['Living and playing', 'sheila-umphrey-recreational-sports-center', ['brooks-shivers-dining-hall', 'gentry-hall-cardinal-village-i', 'combs-hall-cardinal-village-iii', 'wayne-a-reaud-building']]];
const SHUTTLE = ['setzer-student-center', 'plummer', 'wayne-a-reaud-building', 'gentry-hall-cardinal-village-i', 'sheila-umphrey-recreational-sports-center'];
// City bus: route 7 South Park serves Lamar (lamar.edu, international students, transportation). OpenStreetMap has one stop here, the first; the others and the way it drives are made up.
const CITY = [{ x: 124.5, z: -68.1, h: [0, 1], at: true, name: 'City bus stop' }, { x: 128, z: 340, h: [0, 1], name: 'East side' }, { x: -100, z: 512, h: [-1, 0], name: 'South side' }, { x: -418, z: 330, h: [0, -1], name: 'Stadium side' }, { x: -462, z: -330, h: [0, -1], name: 'West side' }, { x: -320, z: -712, h: [1, 0], name: 'North side' }, { x: 300, z: -230, h: [.7, .7], name: 'Highway side' }];
const RACKS = ['setzer-student-center', 'mary-john-gray-library', 'cherry-engineering', 'science-technology-building', 'wayne-a-reaud-building', 'gentry-hall-cardinal-village-i', 'combs-hall-cardinal-village-iii', 'sheila-umphrey-recreational-sports-center', 'wimberly', 'maes', 'h-c-galloway-college-of-business'];
const EYE = 1.66, QUAD = [30, -318];

let toastT; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); };
// A step of the loading: the button on the start page is told, see walk.html, and gets one picture's time to show it, as the work in between holds everything up
const stage = n => { performance.mark('at-' + n); window.loadAt(n); return document.hidden ? null : new Promise(r => { const late = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(late); setTimeout(r); }); }); };
async function photo(u, srgb, max, side = 2048) {
  const b = await file(u, 'blob');
  // three does not flip ImageBitmaps, so flip here
  const o = { imageOrientation: 'flipY', colorSpaceConversion: 'none' }; if (low) Object.assign(o, { resizeWidth: side, resizeHeight: side, resizeQuality: 'high' });
  const x = new THREE.Texture(await createImageBitmap(b, o)); x.flipY = false; if (srgb) x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = max; x.needsUpdate = true; return x;
}

const st = { p: new THREE.Vector3(), v: 0, vy: 0, air: false, yaw: 0, pitch: -.02, face: 0, mode: 'foot', third: cfg.third, zoom: 3.7, dist: 3.7, fly: false, alt: 70, keys: new Set(), stick: [0, 0], bob: 0, playing: false, route: null, auto: false, on: false, names: false, runT: 0, blend: 1 };
let R, scene, cam, W, sky, panel, graph, places = new Map(), content, me, crowd, props, nature, fixtures, traffic, bridges, planes, fields, campus, post, streets, nodesXZ, rooms = null, inside = null, crossings, shelters, active, doings, join = null, gladysTown, plant, life, outside, game = null, ears = null, orbs = null;

async function boot() {
  apply(); if (/[#&](to|at|pano)=/.test(location.hash)) body.classList.add('linked');      // a link goes straight in: only show the progress bar
  R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  if (Q.has('debug') && !Q.has('nostalls')) stalls = await spy(true);
  // the graphics chip gave up: load the page again, once a minute at most, otherwise say so
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); R.setAnimationLoop(null); const go = () => { if (document.hidden) return; removeEventListener('visibilitychange', go, true); let at = Date.now(); try { at = +sessionStorage.getItem('walk-chip') || 0; sessionStorage.setItem('walk-chip', Date.now()); } catch { /* private window */ } if (Date.now() - at > 60000) location.reload(); else { body.classList.remove('gate'); body.classList.add('loading'); window.lost(); $('load-text').firstChild.textContent = 'The 3D picture stopped, most likely for lack of memory. Close other tabs and try again, or '; } }; addEventListener('visibilitychange', go, true); go(); });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .86;
  const an = Math.min(low ? 4 : 12, R.capabilities.getMaxAnisotropy());
  soon('data/walk/people/people.json', 'json'); soon('data/walk/people/anim.bin', 'arrayBuffer'); const kit = loadNature('data/walk/').catch(() => null);      // needed later, but the line is free now
  const marked = once.start(R, low, frail), [data, terrain, trees, ground, surf, g, c, sh, sb, dir, roofs, vh, vb, wood] = await Promise.all([file('data/walk/world.json', 'json'), file('data/walk/terrain.bin', 'arrayBuffer'), file('data/walk/trees.bin', 'arrayBuffer'),
    photo('data/walk/ground.webp', true, an, frail ? 1024 : 2048), photo('data/walk/surface.webp', false, an), file('data/graph.json', 'json'), file('data/content.json', 'json'), file('data/walk/streets.json', 'json'), file('data/walk/streets.bin', 'arrayBuffer'), file('data/directory.json', 'json').catch(() => ({ units: [] })), file('data/walk/covered.json', 'json'), file('data/walk/vehicles.json', 'json'), file('data/walk/vehicles.bin', 'arrayBuffer'), loadTrees('data/walk/')]), photos = await fetch('data/walk/panos.json').then(r => r.json()).then(d => d.panos).catch(() => []);
  await stage('ground'); content = c.buildings; graph = new WalkGraph(g); streets = sh;
  await marked; warm.use(R); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(66, 1, .12, 7000); cam.rotation.order = 'YXZ';
  W = new World(data, { low, frail }); W.keep = photos.filter(p => !p.indoor && !p.of).map(p => [p.x, -p.y]); const natural = await kit; W.bark = natural?.bark; W.turfTop = natural?.top; W.setTerrain(terrain); W.setLawn(surf.image); W.buildGround(ground, surf); once.once(ground); once.once(surf); await stage('walls'); W.covered = roofs; W.buildBuildings(); await stage('streets'); W.fleet = new Fleet(W, vh, vb); W.setStreets(sh, sb); newWalks(graph, W); W.setWalks(graph.edges.filter(e => e.kind === 0 || e.kind === 1 || e.kind === 4).map(e => [...W.toXZ(graph.coord[e.a]), ...W.toXZ(graph.coord[e.b])])); await stage('trees'); W.buildTrees(trees, wood); scene.add(W.group);
  // the map's path node on the library plaza lies inside the new seat wall: walk round it
  { const [x, z] = [-13.2, -209.5], i = graph.coord.findIndex(q => { const [a, b] = W.toXZ(q); return Math.hypot(a + 14.4, b + 206.5) < .4; }); if (i >= 0) graph.coord[i] = W.toLngLat(x, z); }
  await stage('ways'); graph.setObstacles(W.b.map(b => { const r = []; for (let i = 0; i < b.ring.length; i += 2) r.push(W.toLngLat(b.ring[i], -b.ring[i + 1])); r.push(r[0]); return r; }));
  for (const b of W.b) if (b.id && b.name && !places.has(b.id)) {
    const k = content[b.id] || {}, units = (dir.units || []).filter(u => u.building === b.id);
    const inside = [...units.map(u => u.room ? `${u.name}, room ${u.room}` : u.name), ...(k.departments || []).filter(d => !units.some(u => norm(u.name).includes(norm(d)) || norm(d).includes(norm(u.name))))];
    places.set(b.id, { id: b.id, name: b.name, short: b.short || b.name, b, ref: k.ref || b.ref, inside, hay: norm(`${b.name} ${b.short} ${(k.aliases || []).join(' ')} ${inside.join(' ')} ${units.flatMap(u => u.aliases || []).join(' ')}`), get access() { return graph.access[b.id] || (joined[b.id + (noSteps && !!nodesXZ)] ||= nearNodes(b)); }, get desc() { return INTRO[b.id] ? tx(INTRO[b.id]) : k.desc || ''; } });
  }
  // the 2D network does not know buildings that only the lidar shows: close links that run through them
  for (const e of graph.edges) if (e.kind === 5) { const [a, c] = W.toXZ(graph.coord[e.a]), [d, f] = W.toXZ(graph.coord[e.b]); for (let i = 0; i <= 8; i++) if (W.at(a + (d - a) * i / 8, c + (f - c) * i / 8)?.found) { e.cost = Infinity; break; } }
  await stage('sky'); sky = new Sky(scene, W, low, R); panel = new SkyPanel($('sky'), sky, W, { hour: h => { st.tween = null; setTime(h); }, weather: w => { sky.to(w, 7); setTime(sky.hour); }, season: v => season(v), scene: goScene, now: () => { st.tween = null; setTime(central()); panel.setFlow(1); } }); apply($('sky')); nodesXZ = graph.coord.map(q => W.toXZ(q));
  await stage('lawns'); bridges = new Bridges(W); fields = new Fields(W, low); gladysTown = new Gladys(W); plant = new Plant(W, low); await stage('campus'); campus = new Campus(W, fields, sh.drive, sh, low); await stage('props'); planes = new Planes(scene, W); props = new Props(W, nodesXZ, graph.edges, sh.lots, sh.drive, RACKS.map(id => places.get(id)).filter(Boolean).map(rackSpot).filter(Boolean));
  await stage('traffic'); traffic = new Traffic(W, W.fleet, sh.drive, SHUTTLE.map(id => places.get(id)).filter(Boolean).map(p => ({ name: p.short, x: p.b.c[0], z: -p.b.c[1] })), CITY); new Parking(W, traffic);
  shelters = new Shelters(W, [...traffic.lines[0].stops, ...traffic.lines[1].stops.filter(s => s.at)], props.mat, props.benches); sky.cover?.(W); campus.cans(props.benches.filter(b => !b.shelter)); nature = new Nature(W, natural); fixtures = new Fixtures(W, natural, traffic, sh.drive, props.benches, graph.edges.filter(e => e.kind === 0 || e.kind === 1 || e.kind === 4).map(e => [...nodesXZ[e.a], ...nodesXZ[e.b]])); props.more = fixtures.lamps; crossings = new Crossings(W, traffic, fixtures.mat); for (const v of traffic.lines) v.r.cross = crossings.along(v.r); nature.onFlush = d => sound.play.wings(1 / (1 + (d / 9) ** 2));
  await stage('life'); life = new Life(W, campus.beds); W.traffic = traffic; W.weekend = [0, 6].includes(new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })).getDay()); makeRoute(); makeMini(); if (!low && cfg.q !== 'medium') post = (await import('./post.js')).makePost(R, scene, cam); fit(); addEventListener('resize', fit);
  const n = central(), now = seasonOf(new Date()); season(now, true); setTime(n > 7.4 && n < 17 ? n : 15);
  goTo(startAt); await stage('people');
  await loadPeople('data/walk/people/', W, low, frail); await choose(Math.max(0, everyone().indexOf(keep('who') || 'Male_Adult_06'))); await stage('crowd');
  once.rest(); await breath(20); await closeWays(); await breath(20); crowd = new Crowd(W, scene, outdoors(frail ? 8 : low ? 22 : 99), nodesXZ, graph.edges.filter(e => isFinite(e.cost)), props.benches, CROWD[cfg.crowd]); { const ok = new Set(crowd.ok); crowd.doors = [...new Set([...places.values()].flatMap(p => p.access.map(a => a[0])))].filter(i => ok.has(i)); crowd.front = [...places.values()].flatMap(p => p.access.map(([i, lng, lat]) => { const [x, z] = W.toXZ([lng, lat]); return { i, x, z }; })).filter(d => ok.has(d.i)); crowd.me = me?.id; crowd.life = life; } active = new Active(W, scene, joints); doings = new Scenes(W, scene, joints, crowd.ids).place(active.S.map(s => [s.x, s.z]));
  await stage('doors'); outside = new Outside(R, scene, W); rooms = new Rooms(W, roster(), low); inside = new Inside(R, W, rooms); { const m = setzerWays.pose(W); for (const e of setzerWays.list) inside.open(rooms.door('setzer', 0, 0, 2.6, 'Setzer Student Center', HALLS.setzer, { n: e.n }), m, e); } for (const d of W.town || []) inside.open(rooms.door(d.id, d.x, d.z, 1.7, TOWN[d.id].name[0], HALLS[d.id], { at: new THREE.Vector3(...d.at), y: d.at[1] }), townWay(d), { x: 0, z: 4.5, face: Math.PI }, '#4e3a2b');
  cherryPlan().then(D => { const w = cherryWays(D), m = w.pose(W); for (const e of w.list) inside.open(rooms.door('cherry-engineering', 0, 0, 2.6, 'Cherry Engineering', low => cherry(Room, D, low), { n: e.n }), m, e); }).catch(() => {});
  for (const h of MORE) Promise.resolve(h.load?.()).then(D => { const m = h.pose(W, D); for (const e of h.list(D)) inside.open(rooms.door(h.id, 0, 0, 2.6, h.name, low => h.make(Room, D, low), { n: e.n, color: h.color }), m, e); }).catch(e => console.warn(h.id, e));
  ears = new Hear($('say'), sound); ears.on = cfg.voice === 'on'; game = new Game({ W, scene, st, sound, toast, blips, say, sky, zh, $, esc, places, ids: roster(), rooms: () => rooms, me: () => me, playing: () => st.playing && !st.fly, doings, join: () => join, hour: h => { panel.setFlow(0); st.tween = { a: sky.hour, d: ((h - sky.hour + 36) % 24) - 12, t: 0, yaw: null }; if (/rain|snow|drizzle/.test(sky.name)) sky.to('clear', 4); }, busy: () => !!talk || !$('menu').hidden || !$('map').hidden || !$('log').hidden || !st.playing, endTalk: closeTalk, endRoute, route: p => startRoute(null, [p]), begin: c => { closeCard(); talk = c; c.talk = true; st.v = 0; c.idle0 = c.p.idle; st.face = Math.atan2(c.p.pos.x - st.p.x, c.p.pos.z - st.p.z); }, point: (x, y, name) => ({ id: '', name, short: name, get access() { return nearNodes({ c: [x, y], ring: [x - .5, y - .5, x + .5, y - .5, x + .5, y + .5, x - .5, y + .5] }); } }) });
  join = new JoinIn({ clear: (x, z, yaw) => Math.min(...[.42, -.5, 1.4].map(q => clear(x, W.stand(x, z) + EYE, z, yaw, -.06, 4.6, q))), W, st, zh, toast, sound, me: () => me, doings: () => doings, event: (k, s, n) => game.doing(k, s, n), moving: () => K('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown') || Math.hypot(...st.stick) > .15, ready: () => { closeCard(); st.on = false; if (st.lock) lock(false); if (st.auto) { st.auto = false; syncTrip(); } if (!st.third) view3(true); } });
  W.group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.material.map && o.geometry.attributes.position?.count > 300 && o.geometry.attributes.color && !o.material.transparent && !o.parent.position.lengthSq() && !o.rotation.y) W.slabs.add(o, .4, 1.2); });      // porches and low slabs
  tracks = new Tracks(W, traffic, graph.edges.filter(e => e.kind === 0 || e.kind === 1 || e.kind === 4).map(e => [...nodesXZ[e.a], ...nodesXZ[e.b]]), low);
  await stage('order'); await breath(20); lighter = new Lighter(W.group, low); for (const g of [campus, fixtures, props, crossings, shelters]) g.group?.traverse(o => { if (o.isInstancedMesh && !campus.ducks.includes(o)) lighter.row(o); }); for (const o of W.group.children) if (o.userData.still) lighter.row(o); lighter.pack(scene, W.group); lighter.small(campus.group, fields.group, gladysTown.group, fixtures.group, props.group, inside.group, bridges.group); if (!low) { joinStill(W.group, lighter); lighter.gather(); new StillShade(W.group, sky.sun, lighter); } if (low) { quickNoise(scene); sky.dome.renderOrder = 2; sky.dome.material.depthTest = true; }
  orbs = new Orbs(photos, { W, R, scene, cam, st, low, touch, t, zh, toast, sound, root: $('pano'), calm: () => CALM.matches, hud: on => body.classList.toggle('inphoto', on), stop: () => { st.v = 0; st.stick = [0, 0]; st.on = false; if (st.lock) lock(false); st.keys.clear(); closeCard(); closeTalk(); wheel(false); $('sky').hidden = true; $('b-sky').setAttribute('aria-pressed', false); sound.motors([]); },
    place: P => { st.face = st.yaw + Math.PI; st.v = 0; st.air = false; st.vy = 0; if (!rooms.now) W.placeTrees(P.x, P.z, true); me.pos.copy(P); me.yaw = st.face; $('view').focus({ preventScroll: true }); } });
  // so that turning round or walking later does not stop to build shaders; the lamps must exist first, as every program counts them
  await stage('picture'); props.update(0, .016, st.p, 0); lighter.gather(); floors(W); once.thin(W.group, W.group.userData.walls); await breath(20); await warm.campus(scene, cam, lighter, () => frame(performance.now()), () => { R.shadowMap.needsUpdate = true; if (post) post.render(W.u.night.value, sky, W, cam.position); else R.render(scene, cam); }, !!post); last = 0; performance.mark('warm');
  body.classList.add('gate'); body.classList.remove('loading'); stage('ready'); performance.mark('ready'); gate(); behind();
  readHash(); addEventListener('hashchange', readHash); R.setAnimationLoop(frame); if (Q.has('test')) speedTest();
}
// behind the start page, a little at a time: the people of the crowd, and the rooms that take long to build
async function behind() {
  const pause = ms => new Promise(r => setTimeout(r, ms)), L = roster().filter(i => i !== me?.id); await pause(400); while (rooms.now || !mend(4)) await pause(30); for (let k = 0; k < Math.min(L.length, low ? 8 : 16); k++) { await ahead(crowd.ids[(k * 5 + 2 + (k / crowd.ids.length | 0)) % crowd.ids.length]); await pause(30); }
  if (low) return;      // a phone has no memory to spare for eleven buildings: each is built when you come near its door
  for (const d of rooms.doors.slice()) { while (st.playing && (st.test || st.v > .2 || st.lastTurn < 1.5)) await pause(400); while (!rooms.ahead(d, 3)) await pause(20); await pause(100); }
}
function nearNodes(b) {              // a building the 2D map lacks: join it to the closest network points. Without stairs and lawns: also to the closest ones that way can reach
  const L = []; graph.coord.forEach((q, i) => { const [x, z] = W.toXZ(q); if (Math.abs(x - b.c[0]) < 120 && Math.abs(z + b.c[1]) < 120 && !W.at(x, z) && !W.wet(x, z) && graph.adj[i].some(k => isFinite(graph.edges[k].cost))) L.push([W.edge(b, x, z), i, q]); });
  L.sort((a, c) => a[0] - c[0]); const N = L.slice(0, 4).filter(l => l[0] < 40); if (noSteps && nodesXZ) { const ok = easyNodes(); for (const l of L) { if (l[0] > 70 || N.length > 7) break; if (ok[l[1]] && !N.includes(l)) N.push(l); } } return N.map(l => [l[1], ...l[2], l[0]]);
}
// the network points that can be reached from most of the campus without stairs or lawns
let easy = null; const joined = {};
function easyNodes() {
  if (easy) return easy; const o = { stepFree: true, paved }, mark = new Int32Array(graph.n).fill(-1); let best = [0, -1], k = 0;
  for (let s = 0; s < graph.n; s++) { if (mark[s] >= 0) continue; const Q = [s]; mark[s] = k; let c = 0; while (Q.length) { const u = Q.pop(); c++; for (const id of graph.adj[u]) { const e = graph.edges[id], v = e.a === u ? e.b : e.a; if (mark[v] < 0 && isFinite(graph.edgeWeight(e, o))) { mark[v] = k; Q.push(v); } } } if (c > best[0]) best = [c, k]; k++; }
  return easy = Array.from(mark, m => m === best[1]);
}
function rackSpot(p) {                // beside the first door, clear of walls and cars
  for (const [, lng, lat] of p.access) { const [x, z] = W.toXZ([lng, lat]); for (const d of [5, 7, 9]) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!W.at(X, Z, 2.2) && !W.blocked(X, Z) && W.grassAt(X, Z) && !(p.id === 'cherry-engineering' && Math.hypot(X + 35.6, Z + 67.7) < 9)) return { x: X, z: Z, yaw: a }; } } return null;
}
let people, pickNo = 0;
// on the start page: standing at ease, and every few seconds something else, never the same twice in a row
const SHOW = [['stretch', 3.4], ['relaxed', 5.5], ['laugh', 3.8], ['groove', 6], ['present', 5.5], ['excited', 5], ['listen', 4.5]], show = { t: 0, on: false, k: -1 };
function posing(dt) { if (!me || (show.t -= dt) > 0) return; show.on = !show.on; if (!show.on) { me.idle = 'idle'; show.t = 2 + Math.random() * 2; return; } show.k = (show.k + 1 + (Math.random() * (SHOW.length - 1) | 0)) % SHOW.length; [me.idle, show.t] = SHOW[show.k]; }
async function choose(i) {
  const L = everyone(), no = ++pickNo; people ||= new WhosWho(document.querySelector('.pick-who'), L, choose); people.set(i); const p = await Person.make(L[i], rooms?.now?.scene || scene); if (no !== pickNo) return p.dispose(); if (me) { p.yaw = me.yaw; me.dispose(); } me = p; me.mime = new Mime(me, joints()); me.i = i; keep('who', L[i]); me.pos.copy(st.p); me.pos.y = W.floor(st.p.x, st.p.z, st.p.y); show.t = 0; show.on = false;
}
function gate() {
  const top = STARTS.map(s => places.get(s[0])).filter(Boolean), rest = [...places.values()].filter(p => !top.includes(p)).sort((a, b) => a.name.localeCompare(b.name)); starts ||= new StartList($('from'), $('from-list'), { top, rest, esc, norm, pick: id => { startAt = id; goTo(id); } }); starts.set(places.get(startAt));
  const w = `<button data-w="tour">${zh() ? '官方 11 站参观路线' : 'The official tour, 11 stops'}<small>${zh() ? '每站有介绍' : 'With a word about each stop'}</small></button>` + WALKS.map((x, i) => `<button data-w="${i}">${t(x[0])}<small>${esc(x[2].map(id => places.get(id)?.short).filter(Boolean).slice(0, 3).join(', '))}</small></button>`).join(''); $('walks').innerHTML = w; $('map-walks').innerHTML = w;
}
let startAt = STARTS[0][0], starts; $('explore').onclick = () => { endRoute(); play(); };
// phones: the walks lie in a sheet that comes up from below
const sheet = on => { $('gate').classList.toggle('sheet', on); $('b-walks').setAttribute('aria-expanded', on); (on ? $('more').querySelector('.shut') : $('b-walks')).focus({ preventScroll: true }); };
$('b-walks').onclick = () => sheet(true); $('more').onclick = e => { if ($('gate').classList.contains('sheet') && (e.target === $('more') || e.target.closest('.shut'))) sheet(false); }; $('more').onkeydown = e => { if (e.key === 'Escape') sheet(false); };
$('on-map').onclick = () => { body.classList.add('picking'); showMap(true); };
$('walks').onclick = $('map-walks').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.w === 'tour') { showMap(false); if (!st.playing) goTo('wayne-a-reaud-building'); play(); game.tour(st.playing && game.S.tour.length < 11 ? undefined : 0); return; } const [, a, l] = WALKS[+b.dataset.w]; showMap(false); if (st.mode !== 'foot') leave(); startRoute(places.get(a), l.map(id => places.get(id)).filter(Boolean), true); play(); };
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('season')) { const i = ['spring', 'summer', 'autumn', 'winter'].indexOf(h.get('season')); if (i >= 0) season(i); }
  if (h.has('weather') || h.has('time')) { const w = h.get('weather'); if (known(w)) sky.weather = w; const x = parseFloat(h.get('time')); setTime(Number.isFinite(x) ? Math.min(24, Math.max(0, x)) : sky.hour); }
  if (SCENES[h.get('scene')]) goScene(h.get('scene'), true);
  { const o = orbs?.get(h.get('pano')); if (o) { play(); visit(o).then(() => orbs.enter(o, { now: true })); return; } }
  if (h.has('xy')) { const [x, y, a] = h.get('xy').split(',').map(Number); if ([x, y].every(Number.isFinite)) { land(x, -y, Number.isFinite(a) ? -a * Math.PI / 180 : undefined); play(); return; } }
  const to = places.get(h.get('to')), at = places.get(h.get('at'));
  if (to) {
    const from = places.get(h.get('from')) || places.get('nancy-and-ken-evans-welcome-center');
    startRoute(from, [...(h.get('via') || '').split(',').map(i => places.get(i)).filter(Boolean), to], true); play();
  } else if (at) { goTo(at.id); play(); }
}
function play() { $('gate').classList.add('off'); $('gate').classList.remove('sheet'); body.classList.remove('gate'); st.playing = true; me.act = null; me.idle = 'idle'; st.dist = st.third ? 2 : 0; $('view').focus({ preventScroll: true }); if (navigator.userActivation?.hasBeenActive) sound.start(); if (!keep('seen')) { keep('seen', 1); teach(); } }
let lesson = null, lighter = null, tracks = null; function teach() { lesson ||= new Lesson($('lesson'), { touch, t, done: () => toast(t(touch ? 'Jobs opens the campus book: a tour and things to do' : 'J opens the campus book: a tour and jobs to do')) }); lesson.start(st); }
function central() { const d = new Date(), u = d.getUTCHours() + d.getUTCMinutes() / 60 + centralOffset(d); return (u + 24) % 24; }
function setTime(h) { W.hour = h; sky.set(h); panel.sync(st.year ?? 1); }
// one-click scenes: hour from the real sunrise or sunset of the date, weather, sometimes a season; the view turns to the sun for a sunset
const SCENES = { sunset: { w: 'high', h: s => s[1] - .24, sun: true }, mist: { w: 'fog', h: s => s[0] + .7 }, rain: { w: 'rain', h: () => 16.5 }, snow: { w: 'snow', h: s => s[1] + .15, year: 3 } };
function goScene(k, now) {
  const c = SCENES[k]; if (!c) return; if (c.year !== undefined) season(c.year, now); const h = c.h(sunTimes(sky.date, W.lat0, W.lng0)); panel.setFlow(0); st.scene = k;
  if (now) { sky.weather = c.w; setTime(h); if (c.sun) faceSun(); return; } sky.to(c.w, 5); st.tween = { a: sky.hour, d: ((h - sky.hour + 36) % 24) - 12, t: 0, yaw: c.sun && st.mode === 'foot' && !st.fly ? st.yaw : null }; panel.sync(st.year);
}
function faceSun(k = 1, from = st.yaw) { const want = Math.atan2(-sky.dir.x, -sky.dir.z), d = Math.atan2(Math.sin(want - from), Math.cos(want - from)); st.yaw = from + d * k; if (st.v < .1) st.pitch += (.10 - st.pitch) * k; }
function clockwork(dt) {               // moving time: a scene change, real time, or a day in 24 minutes
  const w = st.tween; if (w) { w.t = Math.min(1, w.t + dt / 3.5); const e = w.t * w.t * (3 - 2 * w.t), h = (w.a + w.d * e + 24) % 24; sky.hour = W.hour = h; if (w.yaw !== null) faceSun(e, w.yaw); if (w.t >= 1) { st.tween = null; setTime(h); } else if (tick % 3 === 0) panel.sync(); }
  else if (panel.flow && !panel.held) { sky.hour = W.hour = (sky.hour + dt * panel.flow / 3600) % 24; if (tick % 15 === 0) panel.sync(st.year); }
  panel.tick();
}
function season(i, now) { st.year = i; if (now || !st.playing) W.u.season.value = i; sky.date = new Date(2026, 3, 15 + i * 91.31); setTime(sky.hour); }      // 0 spring … 3 winter, any value between; leaves and colours follow over a few seconds
function turnYear(dt) { const u = W.u.season, d = ((st.year - u.value + 6) % 4) - 2; if (Math.abs(d) < .002) u.value = st.year; else u.value = (u.value + Math.sign(d) * Math.min(Math.abs(d), dt * .45) + 4) % 4; }

// ── size and picture quality: follows the measured frame time ──
const prMax = Math.min(devicePixelRatio, frail ? 1 : low ? 1.5 : 1.75), PMIN = Math.min(prMax, low ? .8 : .75);
let pr = prMax, sum = 0, count = 0, was = 0, dud = 0, calm = 0, thrift = 0, rest = 15, eased = false;      // thrift: 0 full, 1 of the rooms behind glass only the closest doorway, 2 fewer people and shadows drawn less often
function fit() { R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); post?.size(innerWidth, innerHeight, pr); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 74 : 60; cam.updateProjectionMatrix(); cam.wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect * 1.15; if (sky?.snow) sky.snow.material.uniforms.px.value = innerHeight * pr / 900; }
const spare = n => { if (eased) { rest = Math.min(120, rest * 2); eased = false; } thrift = n; };      // back too early: wait twice as long the next time
function pace(dt) {                    // judged on the mean of 40 frames: aim for 45 a second or better, first with fewer pixels, then with less to draw
  if (dt > .2 || st.test) return; sum += dt; if (++count < 40) return; const m = sum / count; sum = count = 0;
  if (m > (low ? .0235 : .029)) {
    calm = 0; dud = was && m > was * .95 ? dud + 1 : 0; was = m;
    if (dud === 2) { pr = Math.min(prMax, pr / .74); if (!thrift) spare(1); fit(); return; }      // fewer pixels did not help, so give them back
    if (dud < 2 && pr > PMIN) { pr = Math.max(PMIN, pr * .86); fit(); } else if (post) { post = null; fit(); } else if (thrift < 2) spare(thrift + 1); else if (crowd.want > 45) crowd.count = 45; else if (low && crowd.want > 28) crowd.count = 28; else if (crowd.want > 16) crowd.count = 16; else if (low && crowd.want > 6) crowd.count = 6;
  } else { was = 0; if (m > .0178 || ++calm < (thrift ? rest : 15)) return; calm = 0; if (thrift) { thrift--; eased = true; } else if (pr < prMax) { pr = Math.min(prMax, pr * 1.1); fit(); } else if (crowd.want < CROWD[cfg.crowd]) crowd.count = Math.min(CROWD[cfg.crowd], crowd.want + 15); }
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
// ── indoors ──
// Through an open door in one take. The room has a true place on the campus, so the person walks a line from one side to the other,
// drawn in whichever space they stand in, and the picture changes space when the camera itself passes the wall.
const flat4 = new THREE.Vector3(), smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// A phone that opens a room before everything for it has been handed over stands still for seconds: it waits at the door instead, eight seconds at most
let knock = null; const opened = d => rooms.made[d.key || d.id]?.through;
function waiting() { const k = knock; if (!k) return; if (st.pass || rooms.now || st.fly || st.mode !== 'foot' || Math.hypot(st.p.x - k.x, st.p.z - k.z) > 2.5) { knock = null; return; } if (opened(k.d) || performance.now() > k.end) { pass(k.d, true); knock = null; } }
function pass(d, into) {
  if (st.pass) return; if (into && low && !opened(d) && !(knock?.d === d && performance.now() > knock.end)) { if (knock?.d !== d) { knock = { d, x: st.p.x, z: st.p.z, end: performance.now() + 8000 }; toast(t('Opening the door…')); } return; } const o = into ? rooms.build(d, me.id) : rooms.now, e = d.way, h = d.hit; if (!o.m || !e || !h || CALM.matches || st.mode !== 'foot' || st.fly) { if (into) return goIn(d); rooms.back = before(d); return goOut(); }
  closeCard(); closeTalk(); if (into) endRoute(); lock(false); sound.play.door(); tip = null; $('near').classList.remove('on');
  const m = o.m, inv = m.clone().invert(), turn = Math.atan2(m.elements[8], m.elements[0]), P = into ? st.p.clone() : st.p.clone().applyMatrix4(m), E = flat4.set(e.x, 0, e.z).applyMatrix4(m).clone(), y0 = d.hole.position.y - d.hole.geometry.parameters.height / 2, far = o.exits?.find(q => q.n === d.n)?.start || o.start, F = new THREE.Vector3(far[0], 0, far[1]).applyMatrix4(m), H = new THREE.Vector3(h.x, y0, h.z), D = new THREE.Vector3(d.x, y0, d.z);
  const L = (into ? [P, H.clone().addScaledVector(D.clone().sub(H), .4), E, F] : [P, E, H.clone().addScaledVector(D.clone().sub(H), .3), D]).filter((q, i, A) => !i || i === 3 || Math.hypot(q.x - P.x, q.z - P.z) > .25), S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z));
  st.pass = { d, o, m, inv, turn, into, L, S, len: S[S.length - 1], s: 0, y: P.y, floor: m.elements[13], door: y0, yaw: st.yaw + (into ? 0 : turn), yaw0: st.yaw + (into ? 0 : turn), yaw1: Math.atan2(h.nx, h.nz) + (into ? 0 : Math.PI), pit0: st.pitch, D0: st.dist, side: st.third ? Math.min(.42, st.dist * .11) : 0, face: st.face + (into ? 0 : turn), P, cam: new THREE.Vector3() }; inside.via = into ? d : null; outside.via = into ? null : { x: H.clone().applyMatrix4(inv).x, z: H.clone().applyMatrix4(inv).z, nx: Math.sin(Math.atan2(h.nx, h.nz) - turn), nz: Math.cos(Math.atan2(h.nx, h.nz) - turn), w: 1.9, y: 1.2, cut: .02, m }; passing(0);
}
const beyond = (q, p) => (p.x - q.d.hit.x) * q.d.hit.nx + (p.z - q.d.hit.z) * q.d.hit.nz;      // metres outside the wall
function passing(dt) {
  const q = st.pass; st.v += (2.5 - st.v) * Math.min(1, dt * 5); const s0 = q.s; q.s = Math.min(q.len, q.s + st.v * dt); st.moved = q.s - s0; st.bob += st.moved;
  // a line with its corners rounded: the mean of the path a little behind and a little ahead
  const at = (s, v) => { s = Math.max(0, Math.min(q.len, s)); let i = 1; while (i < q.S.length - 1 && q.S[i] < s) i++; const k = (s - q.S[i - 1]) / Math.max(1e-4, q.S[i] - q.S[i - 1]); return v.set(q.L[i - 1].x + (q.L[i].x - q.L[i - 1].x) * k, 0, q.L[i - 1].z + (q.L[i].z - q.L[i - 1].z) * k); }, r = Math.min(.5, q.s, q.len - q.s), a = at(q.s - r, new THREE.Vector3()), b = at(q.s + r, new THREE.Vector3()); q.P.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  if (r > .05) q.face = turnTo(q.face, Math.atan2(b.x - a.x, b.z - a.z), dt * 9); const f = beyond(q, q.P), k = q.s / q.len, out = f > .6 && !rooms.now ? W.stand(q.P.x, q.P.z) : q.door; q.y += ((f > .15 ? out : q.floor) - q.y) * Math.min(1, dt * 12); q.P.y = q.y;
  const e = smooth(k * 1.5), dy = Math.atan2(Math.sin(q.yaw1 - q.yaw0), Math.cos(q.yaw1 - q.yaw0)); q.yaw = q.yaw0 + dy * e; q.pit = q.pit0 + (-.02 - q.pit0) * e; q.D = q.D0 > .5 ? q.D0 + (1.5 - q.D0) * smooth(k * 1.25) : q.D0 * (1 - e); q.sd = q.side * (1 - .6 * e);
  const cp = Math.cos(q.pit); q.cam.set(q.P.x + Math.sin(q.yaw) * cp * q.D + Math.cos(q.yaw) * q.sd, q.y + EYE - Math.sin(q.pit) * q.D + (st.third ? .04 : Math.sin(st.bob * 4.4) * .014), q.P.z + Math.cos(q.yaw) * cp * q.D - Math.sin(q.yaw) * q.sd);
  const c = beyond(q, q.cam); if (q.into && !rooms.now && c < .16) { rooms.back = before(q.d); rooms.open(q.d, me.id); enterRoom(q.d, q.o); } else if (!q.into && rooms.now && c > .1) { rooms.back = before(q.d); leaveRoom(); W.placeTrees(q.P.x, q.P.z, true); }
  // the person stands in the space on their side of the wall
  const home = f > .05 ? scene : q.o.scene; if (me.root.parent !== home) home.add(me.root);
  const R0 = !!rooms.now, w = v => R0 ? v.applyMatrix4(q.inv) : v; st.p.copy(q.P); w(st.p); st.yaw = q.yaw - (R0 ? q.turn : 0); st.face = q.face - (R0 ? q.turn : 0); st.pitch = q.pit; st.dist = q.D;
  if (q.s >= q.len - .02) settle();
}
// the walk is over, or something else took the person away
function settle() {
  const q = st.pass; if (!q) return; st.pass = null; inside.via = outside.via = null; st.doorT = .7; st.h = EYE; st.up = undefined; (rooms.now ? rooms.now.scene : scene).add(me.root); if (rooms.now) st.p.y = 0; else { free(); st.p.y = W.stand(st.p.x, st.p.z); }
}
function enterRoom(d, o) { o.enter?.({ st, sound, toast, get me() { return me; } }); $('names').innerHTML = ''; body.classList.add('indoors'); toast(o.title[zh() ? 1 : 0]); game.event('enter', d.id); }
function leaveRoom() { wide(false); rooms.close(); body.classList.remove('indoors'); }
function goIn(d) { closeCard(); endRoute(); closeTalk(); if (st.mode !== 'foot') leave(); sound.play.door(); rooms.back = before(d); st.doorT = .7; const o = rooms.open(d, me.id); o.scene.add(me.root); { const e = o.exits?.find(e => e.n === d.n); st.p.set(...(e ? [e.start[0], 0, e.start[1]] : [o.start[0], 0, o.start[1]])); st.face = e ? e.face : Math.PI; st.yaw = st.face + Math.PI; } st.pitch = -.02; st.v = 0; st.air = false; me.pos.copy(st.p); me.yaw = st.face; tip = null; $('near').classList.remove('on'); enterRoom(d, o); }
const before = d => ({ x: d.x, z: d.z, yaw: Math.atan2(d.hit.nx, d.hit.nz) }), doorOf = q => rooms.doors.find(d => d.id === rooms.now.id && (!q || d.n === q.n));
function goOut() { settle(); if (!rooms?.now) return; st.doorT = .7; closeTalk(); if (st.mode !== 'foot') leave(); sound.play.door(); leaveRoom(); scene.add(me.root); const b = rooms.back; st.p.set(b.x, 0, b.z); free(); st.p.y = W.stand(st.p.x, st.p.z); st.yaw = b.yaw + Math.PI; st.face = b.yaw; st.pitch = 0; st.v = 0; W.placeTrees(b.x, b.z, true); me.pos.copy(st.p); me.yaw = st.face; }
function land(x, z, yaw) {             // any spot on the map
  goOut();
  const m = W.half - 70; endRoute(); if (st.fly) toggleFly(); if (st.mode !== 'foot') leave(); st.p.set(Math.max(-m, Math.min(m, x)), 0, Math.max(-m, Math.min(m, z))); free(); st.p.y = W.top(st.p.x, st.p.z); if (yaw !== undefined) st.yaw = yaw; st.face = st.yaw + Math.PI; st.pitch = 0; st.v = 0; st.dist = st.zoom; W.placeTrees(st.p.x, st.p.z, true); if (me) { me.pos.copy(st.p); me.yaw = st.face; }
}
// beside a photo orb, looking at it the way the photo looks; one inside a building opens that building first
async function visit(o) {
  if (orbs.on) { orbs.exit(); orbs.on = null; orbs.k = 0; orbs.dir = 0; }
  if (o.indoor) { let d; for (let i = 0; i < 60 && !(d = rooms.doors.find(d => d.id === o.indoor.building)); i++) await new Promise(r => setTimeout(r, 200)); if (!d) return; if (st.fly) toggleFly(); if (rooms.now?.id !== d.id) { goOut(); goIn(d); } orbs.room(rooms.now); } else land(o.X, o.Z);
  const Y = o.at.y; let to = null; for (const r of [2.4, 2, 1.6]) for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) { const b = -o.h + a, x = o.X + Math.sin(b) * r, z = o.Z + Math.cos(b) * r; if (!to && !W.blocked(x, z, Y) && Math.abs(W.floor(x, z, Y) - Y) < .7) to = [x, z, b]; }
  if (to) { st.p.set(to[0], W.floor(to[0], to[1], Y), to[1]); st.yaw = to[2]; } st.yaw = to ? to[2] : -o.h; st.face = st.yaw + Math.PI; st.pitch = -.02; o.armed = true; me.pos.copy(st.p); me.yaw = st.face;
}
// where the front of a building shows best: east, north, heading in degrees
const FACADE = { 'setzer-student-center': [-5, 335, 300], 'mary-john-gray-library': [-63, 150, 0], 'cherry-engineering': [20, 40, 5], 'nancy-and-ken-evans-welcome-center': [246, -603, 335], 'brooks-shivers-dining-hall': [-157, 104, 275], 'science-technology-building': [-63, -138, 130], 'wayne-a-reaud-building': [43, -497, 48], 'montagne-center': [340, 320, 33], 'h-c-galloway-college-of-business': [140, 440, 228] };
function goTo(id) {
  const p = places.get(id); if (!p) return; goOut(); if (st.mode !== 'foot') leave(); const F = FACADE[id], s = F && !W.blocked(F[0], -F[1]) ? { x: F[0], z: -F[1], yaw: -F[2] * Math.PI / 180 } : standNear(p); if (st.fly) toggleFly();
  st.p.set(s.x, W.stand(s.x, s.z), s.z); st.yaw = s.yaw; st.face = s.yaw + Math.PI; st.pitch = .04; st.v = 0; st.dist = st.zoom; W.placeTrees(s.x, s.z, true); if (me) { me.pos.copy(st.p); me.yaw = st.face; }
}
function toggleFly() { goOut(); if (st.mode !== 'foot') leave(); st.fly = !st.fly; $('b-fly').setAttribute('aria-pressed', st.fly); st.alt = 70; if (st.fly) { st.auto = false; syncTrip(); st.pitch = Math.min(st.pitch, -.45); } else { st.pitch = 0; free(); st.p.y = W.top(st.p.x, st.p.z); } }
function free() { const y = rooms?.now ? st.p.y : undefined; if (!W.blocked(st.p.x, st.p.z, y)) return; for (let r = .3; r < 120; r += r < 3 ? .3 : 1) for (let a = 0; a < 6.28; a += .5) { const x = st.p.x + Math.cos(a) * r, z = st.p.z + Math.sin(a) * r; if (!W.blocked(x, z, y)) { st.p.x = x; st.p.z = z; return; } } }
function view3(on = !st.third) { st.third = on; toast(t(on ? 'Third person' : 'First person')); }
const K = (...k) => k.some(x => st.keys.has(x)) ? 1 : 0, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
const no = (x, z) => W.blocked(x, z, st.p.y) || W.floor(x, z, st.p.y) > st.p.y + .62;
function slide(dx, dz) {              // steps of at most .2 m; at a post or wall, turn the step along it
  const L = Math.hypot(dx, dz), n = Math.ceil(L / .2) || 1, x0 = st.p.x, z0 = st.p.z; if (!L) return 0; if (no(x0, z0)) free();
  for (let i = 0; i < n; i++) { const a = Math.atan2(dx, dz), l = L / n; for (const o of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.35, -1.35]) { const q = a + o * (st.side || 1), k = l * Math.cos(o), X = st.p.x + Math.sin(q) * k, Z = st.p.z + Math.cos(q) * k; if (no(X, Z)) continue; st.p.x = X; st.p.z = Z; if (o) st.side = o * (st.side || 1) > 0 ? 1 : -1; break; } }
  if (st.mode === 'foot' && Math.hypot(st.p.x - x0, st.p.z - z0) < L * .1) { const o = W.solid.hit(st.p.x + dx / L * .3, st.p.z + dz / L * .3, .26, st.p.y); if (o && (o.l || 0) < 9) for (const s of [st.side || 1, -(st.side || 1)]) { const X = st.p.x + dz / L * s * L * .6, Z = st.p.z - dx / L * s * L * .6; if (!no(X, Z)) { st.p.x = X; st.p.z = Z; st.side = s; break; } } }      // straight into a bench or post: step round it
  if (st.mode === 'foot') for (const c of crowd?.L || []) { if (c.off) continue; const p = c.p.pos, a = p.x - st.p.x, b = p.z - st.p.z, d = Math.hypot(a, b); if (d > .56 || d < .01) continue; const k = (.56 - d) / d, s = c.role === 'sit' ? 1 : .5; if (s < 1 && !W.blocked(p.x + a * k * s, p.z + b * k * s)) { p.x += a * k * s; p.z += b * k * s; } if (!no(st.p.x - a * k * s, st.p.z - b * k * s)) { st.p.x -= a * k * s; st.p.z -= b * k * s; } if (!c.p.act && s < 1 && Math.random() < .1) c.p.lookAt = st.p; }
  return Math.hypot(st.p.x - x0, st.p.z - z0);
}
function move(dt) {
  let f = K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') - st.stick[1], s = K('KeyD') - K('KeyA') + st.stick[0]; if (f < 0 || st.mode === 'bus' || st.mode === 'sit') { st.on = false; if (st.lock) lock(false); } if ((st.on || st.lock) && !f) f = 1;
  st.yaw += (K('ArrowLeft') - K('ArrowRight')) * 1.7 * dt; const mag = Math.hypot(f, s); if (mag > 1) { f /= mag; s /= mag; } const go = mag > .1;
  if (go && st.auto) { st.auto = false; syncTrip(); } const run = K('ShiftLeft', 'ShiftRight') || Math.hypot(...st.stick) > .97 || st.sprint || st.lock;
  if (st.mode === 'bus') { rideBus(); return; }
  if (st.mode === 'sit') { seating(dt, go); return; }
  if (st.fly) { const v = run ? 110 : 45, dx = (-Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * v * dt, dz = (-Math.cos(st.yaw) * f - Math.sin(st.yaw) * s) * v * dt, m = W.half - 60; st.alt = Math.min(420, Math.max(22, st.alt + (K('Space', 'KeyR') - K('KeyC')) * 45 * dt)); st.p.x = Math.min(m, Math.max(-m, st.p.x + dx)); st.p.z = Math.min(m, Math.max(-m, st.p.z + dz)); return; }
  const want = Math.atan2(-Math.sin(st.yaw) * f + Math.cos(st.yaw) * s, -Math.cos(st.yaw) * f - Math.sin(st.yaw) * s);
  if (st.mode === 'bike') {
    if (st.auto && st.route) { autoWalk(dt, 5.5); bikeUp(dt); return; }
    const w = go ? run ? 8.2 : 5 : 0; st.v += Math.max(-(go ? 3 : 2.4) * dt, Math.min(2.6 * dt, w - st.v)); if (go) st.face = turnTo(st.face, want, dt * (1.2 + 5 / (1 + st.v * .5))); const m = slide(Math.sin(st.face) * st.v * dt, Math.cos(st.face) * st.v * dt); if (st.v > 1 && m < st.v * dt * .3) st.v *= .5; st.moved = m; bikeUp(dt); return;
  }
  if (st.auto && st.route) { autoWalk(dt, 2.7); gravity(dt); return; }
  st.runT = go && run ? st.runT + dt : 0; st.lastRun = st.v > 3 ? 0 : (st.lastRun ?? 9) + dt; const w = !go ? 0 : run ? st.runT > 2 ? 7 : 4.4 : K('KeyC') ? 1.05 : 1.95 * Math.min(1, mag + .15), top = onStairs(!!run); st.v += ((top && !st.air ? Math.min(w, top) : w) - st.v) * Math.min(1, dt * (go ? 7 : 11)); if (st.v < .04) st.v = 0;
  if (go) st.face = turnTo(st.face, want, dt * 11); const a = go ? want : st.face; st.moved = slide(Math.sin(a) * st.v * dt, Math.cos(a) * st.v * dt); if (go && st.moved < st.v * dt * .2) st.v *= .8; st.bob += st.moved; gravity(dt); doorway(dt, go, Math.sin(a), Math.cos(a));
}
// an open door needs no key: walk through it
function doorway(dt, go, ux, uz) {
  st.doorT = Math.max(0, (st.doorT || 0) - dt); if (st.doorT || !go || st.air || talk || !rooms) return; const o = rooms.now, P = st.p;
  if (!o) { const d = inside.into(P, ux, uz); if (d) pass(d, true); return; }
  for (const q of o.exits || []) { const nx = -Math.sin(q.face), nz = -Math.cos(q.face), x = P.x - q.x, z = P.z - q.z; if (P.y < 1 && x * nx + z * nz > .25 && Math.abs(x * nz - z * nx) < .85 && ux * nx + uz * nz > .6) { pass(doorOf(q), false); return; } }
}
function gravity(dt) {
  if (K('Space') && !st.air && !st.dip) { st.dip = .10; st.keys.delete('Space'); } if (st.dip && (st.dip = Math.max(0, st.dip - dt)) === 0) { st.vy = 4.3; st.air = true; } const g = W.floor(st.p.x, st.p.z, st.p.y);
  if (st.air || st.p.y > g + .5) { st.air = true; st.vy -= 12 * dt; st.p.y += st.vy * dt; if (st.p.y <= g) { st.p.y = g; st.air = false; st.vy = 0; sound.play.land(); } } else st.p.y += (g - st.p.y) * Math.min(1, dt * 14);
}
const onStairs = run => st.mode === 'foot' ? stairSpeed(W, st.p, run) : 0;      // one tread a step, two when running
function autoWalk(dt, v) {
  const top = onStairs(false); if (top) v = Math.min(v, top);   const r = st.route; r.s = Math.min(r.length, r.s + v * dt); st.v = v; st.moved = v * dt; st.bob += v * dt; const [x, z] = W.toXZ(pointAlong(r.coords, r.cum, r.s)), [ax, az] = W.toXZ(pointAlong(r.coords, r.cum, Math.min(r.length, r.s + 7)));
  if (Math.hypot(ax - x, az - z) > 1) { st.face = turnTo(st.face, Math.atan2(ax - x, az - z), dt * 5); if (!drag && document.pointerLockElement !== view) { st.yaw = turnTo(st.yaw, Math.atan2(x - ax, z - az), dt * 1.8); st.pitch += (-.03 - st.pitch) * Math.min(1, dt); } } const [hx, hz] = W.toXZ(pointAlong(r.coords, r.cum, Math.min(r.length, r.s + .8))), [kx, kz] = W.toXZ(pointAlong(r.coords, r.cum, Math.max(0, r.s - .8))), hl = Math.hypot(hx - kx, hz - kz) || 1, ux = (hx - kx) / hl, uz = (hz - kz) / hl, o = W.dodge(x, z, ux, uz, 0, v * .8, .32); r.o = (r.o || 0) + Math.max(-3 * dt, Math.min(3 * dt, o - (r.o || 0))); st.p.x = x - uz * r.o; st.p.z = z + ux * r.o;
}

// ── sitting, riding ──
function leave() {
  if (st.mode === 'bike') { const b = st.bike; b.position.set(st.p.x, W.stand(st.p.x, st.p.z), st.p.z); b.rotation.set(0, st.face, 0); b.busy = false; st.roll?.end(); st.roll = null; props.park(b); st.bike = null; for (const k of [.9, -.9]) { const X = st.p.x + Math.cos(st.face) * k, Z = st.p.z - Math.sin(st.face) * k; if (!W.blocked(X, Z)) { st.p.x = X; st.p.z = Z; break; } } sound.play.door(); }
  if (st.mode === 'sit') { const q = st.seat; if (q.b) { if (q.e > 0) st.p.copy(q.F); q.b.used = null; } me.poseK = q.e; me.sitK = me.sitU = undefined; st.seat = null; }
  if (st.mode === 'bus') { const b = st.ride; st.p.set(b.x - b.uz * (b.hw + 1.3), 0, b.z + b.ux * (b.hw + 1.3)); free(); st.p.y = W.stand(st.p.x, st.p.z); st.off = false; sound.play.door(); me.root.visible = true; }
  st.mode = 'foot'; st.v = 0; me.pose = null; st.dist = Math.min(st.dist, st.zoom);
}
function mount(b) { st.mode = 'bike'; st.bike = b; b.busy = true; W.solid.drop(b.solid); st.p.set(b.position.x, W.stand(b.position.x, b.position.z), b.position.z); st.face = b.rotation.y; st.v = 0; st.roll = ridden(b, b.look, props.mat); me.bar = st.roll.hold; me.pose = 'bike'; me.crank = 0; sound.play.bell(); }
function bikeUp(dt) { st.p.y = W.floor(st.p.x, st.p.z, st.p.y); me.crank -= st.v * dt * 1.15; st.roll?.roll(st.v * dt, -me.crank); const d = .5, h = Math.atan2(W.floor(st.p.x + Math.sin(st.face) * d, st.p.z + Math.cos(st.face) * d, st.p.y) - W.floor(st.p.x - Math.sin(st.face) * d, st.p.z - Math.cos(st.face) * d, st.p.y), 2 * d); st.tilt = (st.tilt || 0) + (h - (st.tilt || 0)) * Math.min(1, dt * 8); st.bike.position.copy(st.p); st.bike.rotation.set(-st.tilt, st.face, 0, 'YXZ'); }
// Sitting down: walk round to the front of the seat, turn, then lower yourself while the feet stay where they are. Standing up is the same backwards.
const FRONT = .44, ease = u => u * u * u * (u * (6 * u - 15) + 10);
function sit(b) {
  st.mode = 'sit'; st.v = 0; me.act = null; const q = st.seat = { b, ph: b ? 'go' : 'down', t: 0, e: 0, held: true, path: [] }; me.sitOff = 0; if (!b) { me.pose = 'lawn'; me.sitK = me.sitU = 0; return; }
  b.used = me; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = st.p.x - b.x, dz = st.p.z - b.z, side = dx * c - dz * s, ahead = dx * s + dz * c, o = b.one ? 0 : Math.max(-.5, Math.min(.5, side)), at = (u, f) => new THREE.Vector3(b.x + c * u + s * f, 0, b.z - s * u + c * f);
  q.S = at(o, 0); q.S.y = b.y ?? W.stand(q.S.x, q.S.z); q.f = b.one ? .28 : FRONT; q.F = at(o, q.f); q.F.y = b.y ?? W.stand(q.F.x, q.F.z);
  if (ahead < .2) { const k = (side < 0 ? -1 : 1) * (b.one ? .6 : 1.2); if (Math.abs(side) < Math.abs(k)) q.path.push(at(k, Math.min(-.1, ahead))); q.path.push(at(k, b.one ? .3 : .5)); } q.path.push(q.F);
}
function seating(dt, go) {
  const q = st.seat, b = q.b; if (!go) q.held = false; q.t += dt;
  if (q.ph === 'go') {
    const g = q.path[0], dx = g.x - st.p.x, dz = g.z - st.p.z, d = Math.hypot(dx, dz), last = q.path.length === 1; st.v += (Math.min(1.7, last ? .5 + d * 2.6 : 1.7) - st.v) * Math.min(1, dt * 8); const m = Math.min(d, st.v * dt);
    if (d > .001) { st.p.x += dx / d * m; st.p.z += dz / d * m; if (d > .25) st.face = turnTo(st.face, Math.atan2(dx, dz), dt * 9); } st.p.y += ((b.y ?? W.stand(st.p.x, st.p.z)) - st.p.y) * Math.min(1, dt * 10); st.moved = m; st.bob += m; if (d - m < (last ? .015 : .12)) { q.path.shift(); if (last) { q.ph = 'turn'; q.t = 0; st.v = 0; } } return;
  }
  st.v = 0; const soft = () => { if (b && !st.third && !drag && st.lastTurn > .3) st.yaw = turnTo(st.yaw, b.yaw + Math.PI, dt * 2.6); };
  if (q.ph === 'turn') { const a = Math.atan2(Math.sin(b.yaw - st.face), Math.cos(b.yaw - st.face)), w = Math.min(Math.abs(a), Math.min(1, q.t * 5) * (1.2 + Math.abs(a) * 4.5) * dt); st.face += Math.sign(a) * w; soft(); if (Math.abs(a) - w < .02) { st.face = b.yaw; q.ph = 'down'; q.t = 0; me.pose = 'sit'; me.sitK = 0; } return; }
  if (q.ph === 'sat') { if (go && !q.held) stand(); return; }
  const T = sitTime(q, q.ph), u = Math.min(1, q.t / T); if (!b) me.sitU = q.ph === 'down' ? u : 1 - u; q.e = ease(q.ph === 'down' ? u : 1 - u); me.sitK = q.e; if (b) { st.p.lerpVectors(q.F, q.S, q.e); me.sitOff = q.f * (1 - q.e); } if (q.ph === 'down') soft();
  if (u >= 1) { if (q.ph === 'down') q.ph = 'sat'; else { q.e = 0; leave(); } }
}
function stand() { const q = st.seat; if (!q) return; if (q.ph === 'go' || q.ph === 'turn') leave(); else if (q.ph === 'sat') { q.ph = 'up'; q.t = 0; } else if (q.ph === 'down') { q.ph = 'up'; q.t = (1 - q.t / sitTime(q, 'down')) * sitTime(q, 'up'); } }
const sitTime = (q, ph) => q.b ? 1.15 : !me.mime?.ready ? 1.35 : ph === 'up' ? 1.7 : 2.4;      // seconds; the captured way to the grass takes longer
function rideBus() { const b = st.ride, y = Math.atan2(b.ux, b.uz); st.p.set(b.x, b.y, b.z); st.v = b.v; st.face = y; if (!drag && document.pointerLockElement !== view && st.lastTurn > 2.5) st.yaw = turnTo(st.yaw, y + Math.PI, .02); if (st.off && b.hold > 0) leave(); }

// ── frisbee on the Quad ──
// The partner is somebody already here: the person you talked to, or whoever is closest. Only on an empty lawn does someone jog over.
let fr = null;
async function frisbee(who) {
  if (fr) return endFrisbee(); const near = c => Math.hypot(c.p.pos.x - st.p.x, c.p.pos.z - st.p.z); let c = who && !who.off ? who : crowd.L.filter(c => !c.off && !c.hold && !c.talk && c.role !== 'sit' && near(c) < 40).sort((a, b) => near(a) - near(b))[0];
  let x, z, a = c ? Math.atan2(c.p.pos.x - st.p.x, c.p.pos.z - st.p.z) : st.yaw + Math.PI; for (let k = 0; k < 14; k++) { const q = a + (k % 2 ? 1 : -1) * (k + 1 >> 1) * .45; x = st.p.x + Math.sin(q) * 11; z = st.p.z + Math.cos(q) * 11; if (!W.blocked(x, z) && W.grassAt(x, z) && !W.roadAt(x, z)) break; }
  let own = null; if (!c) { own = await Person.make(roster()[(me.i + 4) % roster().length], scene); await own.dress(Math.random() * 1e4 | 0, { pack: 0 }); own.pos.set(st.p.x + Math.sin(st.yaw) * 15, 0, st.p.z + Math.cos(st.yaw) * 15); own.yaw = st.yaw + Math.PI; own.pos.y = W.stand(own.pos.x, own.pos.z); } else { c.hold = true; c.talk = false; c.p.pose = null; c.p.idle = 'idle'; }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe1262d, transparent: true, opacity: .85, depthWrite: false })); ring.visible = false; scene.add(ring);
  const m = new THREE.Mesh(discShape(), new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: .45, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m); const mate = c ? c.p : own;
  fr = { mate, c, own, m, ring, who: 'me', t: 0, n: 0, home: [x, z], goal: new THREE.Vector3(x, 0, z) }; mate.do('wave', 1.6); $('b-end').hidden = false; $('b-end').firstElementChild.textContent = '0'; toast(zh() ? '等对方跑到位，按 E 扔出去。飞回来时跑到落点接住' : 'Let them get into place, then press E to throw. Run to where it lands to catch it');
}
function discShape() { const P = [[0, .013], [.07, .0135], [.108, .010], [.128, .002], [.133, -.008], [.130, -.017], [.123, -.016], [.122, -.004], [.105, .004], [0, .008]]; return new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), 30); }
function endFrisbee() { if (!fr) return; if (fr.c) { fr.c.p.act = null; fr.c.p.pose = null; fr.c.p.do('wave', 1.5); fr.c.hold = false; } else fr.own.dispose(); me.pose = null; fr.m.geometry.dispose(); fr.m.removeFromParent(); fr.ring.geometry.dispose(); fr.ring.removeFromParent(); fr = null; $('b-end').hidden = true; }
function toss(from, to, who) { fr.fly = { a: from.clone(), b: to, t: 0, T: Math.max(.9, Math.hypot(to.x - from.x, to.z - from.z) / (who === 'air-me' ? 7.2 : 10.5)), c: (Math.random() - .5) * 3, q: fr.m.quaternion.clone() }; fr.who = who; sound.play.throw(); if (who === 'air-me') { fr.ring.position.set(to.x, W.stand(to.x, to.z) + .06, to.z); fr.ring.visible = true; if (!st.caught) toast(zh() ? '跑进红圈就能接住，不用按键' : 'Run into the red ring to catch it. No key needed'); } }
const D1 = new THREE.Quaternion(), D2 = new THREE.Quaternion(), YY = new THREE.Vector3(0, 1, 0);
function throwMine() { if (fr.goal) return toast(t('Wait until they are ready')); me.do('throw', .95); st.face = st.yaw + Math.PI; const d = 11 + Math.min(1, Math.max(0, st.pitch + .25) * 1.6) * 14, x = st.p.x - Math.sin(st.yaw) * d, z = st.p.z - Math.cos(st.yaw) * d; fr.who = 'wait'; fr.cue = { t: .37, p: me, to: new THREE.Vector3(x, W.stand(x, z) + 1.2, z), who: 'air-mate' }; }
function jog(m, g, v, dt) { const d = Math.hypot(g.x - m.pos.x, g.z - m.pos.z); m.yaw = turnTo(m.yaw, Math.atan2(g.x - m.pos.x, g.z - m.pos.z), dt * 9); m.speed += (Math.min(v, d * 3 + .4) - m.speed) * Math.min(1, dt * 7); const e = m.speed * dt; for (const o of [0, .5, -.5, 1, -1]) { const X = m.pos.x + Math.sin(m.yaw + o) * e, Z = m.pos.z + Math.cos(m.yaw + o) * e; if (!W.blocked(X, Z)) { m.pos.x = X; m.pos.z = Z; return true; } } return false; }
function playFrisbee(dt) {
  const m = fr.mate, f = fr.fly; if (Math.hypot(st.p.x - fr.home[0], st.p.z - fr.home[1]) > 75) return endFrisbee(); let moving = false;
  if (fr.cue && (fr.cue.t -= dt) <= 0) { const c = fr.cue; fr.cue = null; c.p.discAt(fr.m); toss(fr.m.position, c.to, c.who); }
  else if (f) {
    f.t += dt; const u = Math.min(1, f.t / f.T), l = Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z) || 1, q = Math.sin(u * Math.PI) * f.c, x = f.a.x + (f.b.x - f.a.x) * u, z = f.a.z + (f.b.z - f.a.z) * u, mine = fr.who === 'air-me', P = mine ? st.p : m.pos, to = mine ? me : m; fr.m.position.set(x - (f.b.z - f.a.z) / l * q, f.a.y + (f.b.y - f.a.y) * u + Math.sin(u * Math.PI) * l * .09, z + (f.b.x - f.a.x) / l * q);
    D2.setFromEuler(new THREE.Euler(.10, 0, f.c * .09)); D1.setFromAxisAngle(YY, f.t * 24); fr.m.quaternion.copy(f.q).slerp(D2, Math.min(1, f.t * 5)).multiply(D1);
    const near = Math.hypot(P.x - f.b.x, P.z - f.b.z); if (mine) { fr.ring.material.color.set(near < 2.1 ? 0x2f9e54 : 0xe1262d); fr.ring.scale.setScalar(1.05 + .08 * Math.sin(f.t * 9)); } if (!mine && near > .45) moving = jog(m, f.b, 5.6, dt); if (u > .70 && near < 2.2 && to.act !== 'catch') to.do('catch', f.T * .3 + .35); to.reachFor = fr.m.position;
    if (u >= 1) { const ok = near < (mine ? 2.1 : 1.7); fr.fly = null; if (mine) fr.ring.visible = false; if (ok) { sound.play.catch(); fr.n++; if (mine) st.caught = true; } else { fr.n = 0; sound.play.land(); } $('b-end').firstElementChild.textContent = `${fr.n}`; if (mine) { if (ok) { fr.who = 'me'; toast(`${t('Caught!')} ${fr.n}`); } else { fr.who = 'lost'; fr.m.position.y = W.height(f.b.x, f.b.z) + .03; fr.m.quaternion.identity(); toast(t('Missed. Pick it up')); } } else { fr.who = 'mate'; fr.t = ok ? 1.3 : 2; if (!ok) { fr.fetch = true; fr.goal = f.b.clone(); fr.m.position.y = W.height(f.b.x, f.b.z) + .03; fr.m.quaternion.identity(); } } }
  } else if (fr.who === 'lost') { if (Math.hypot(st.p.x - fr.m.position.x, st.p.z - fr.m.position.z) < 1.1) { fr.who = 'me'; me.do('reach', .5); sound.play.catch(); } }
  if (fr.goal && !fr.fly) { const d = Math.hypot(fr.goal.x - m.pos.x, fr.goal.z - m.pos.z); moving = d > .5 && jog(m, fr.goal, fr.fetch ? 4 : 3.2, dt); if (!moving) { fr.goal = null; if (fr.fetch) { fr.fetch = false; m.do('reach', .5); fr.t = 1.3; } } }
  else if (fr.who === 'mate' && !fr.cue) { m.yaw = turnTo(m.yaw, Math.atan2(st.p.x - m.pos.x, st.p.z - m.pos.z), dt * 7); if ((fr.t -= dt) < 0) { const a = Math.random() * 6.28, r = 1 + Math.random() * 3.4, x = st.p.x + Math.cos(a) * r, z = st.p.z + Math.sin(a) * r; m.do('throw', .95); fr.cue = { t: .37, p: m, to: new THREE.Vector3(x, W.stand(x, z) + 1.1, z), who: 'air-me' }; } }
  else if (!moving && !fr.fly) m.yaw = turnTo(m.yaw, Math.atan2(st.p.x - m.pos.x, st.p.z - m.pos.z), dt * 5);
  if (!moving) m.speed *= Math.max(0, 1 - dt * 10); m.pose = fr.who === 'mate' && !fr.fetch ? 'disc' : null; m.pos.y = W.stand(m.pos.x, m.pos.z); m.lookAt = fr.fly ? fr.m.position : st.p; if (fr.own) m.update(dt); if (!fr.fly && !fr.fetch && fr.who !== 'lost') (fr.who === 'mate' ? m : me).discAt(fr.m);
}

// ── moves ──
const MOVES = [['wave', 'Wave', '👋'], ['cheer', 'Cheer', '🙌'], ['clap', 'Clap', '👏'], ['point', 'Point', '👉'], ['selfie', 'Selfie', '🤳'], ['dance', 'Dance', '💃'], ['sit', 'Sit', '🧘']];
let hov = null;
function wheel(on = $('wheel').hidden) { if ($('wheel').hidden === on) sound.ui(on ? 'open' : 'close'); $('wheel').hidden = !on; $('b-moves').setAttribute('aria-pressed', on); if (!on) return; $('wheel').innerHTML = MOVES.map((m, i) => `<button data-i="${i}" style="--a:${i * 360 / MOVES.length - 90}deg"><b>${m[2]}</b>${t(m[1])}<kbd>${i + 1}</kbd></button>`).join(''); }
function doMove(i) { wheel(false); const m = MOVES[i]; if (!m || st.fly || st.mode === 'bus') return; if (m[0] === 'sit') { st.mode === 'sit' ? stand() : st.mode === 'foot' && sit(); return; } if (!st.third && !st.photo) view3(true); st.v = 0; me.do(m[0]); game?.event(m[0]); if (m[0] === 'point' || m[0] === 'selfie') st.face = st.yaw + (m[0] === 'point' ? Math.PI : 0); if (m[0] === 'wave' || m[0] === 'cheer') for (const c of crowd.L) if (c.role !== 'sit' && Math.hypot(c.p.pos.x - st.p.x, c.p.pos.z - st.p.z) < 9 && Math.random() < .7) setTimeout(() => c.p.do('wave'), 500 + Math.random() * 900); }
$('wheel').onclick = e => { const b = e.target.closest('button'); if (b) doMove(+b.dataset.i); };

// ── talking ──
let talk = null;
const dirWord = (x, z) => { const a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360, i = Math.round(a / 45) % 8; return zh() ? ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][i] + '边' : ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][i]; };
function openTalk(c) { talk = c; c.talk = true; c.aim = undefined; c.idle0 = c.p.idle; if (c.role !== 'sit') c.p.idle = 'idle'; if (Math.random() < .5) c.p.do('wave', 1.6); const ran = st.v > 3 || st.lastRun < 4; st.v = 0; st.face = Math.atan2(c.p.pos.x - st.p.x, c.p.pos.z - st.p.z); talk.x = { hour: sky.hour, weather: sky.name, season: W.u.season.value, sit: c.role === 'sit', group: (c.unit?.M.length || 1) > 1, ran }; say(chat.hello(c, talk.x), main()); }
// two of the topics at a time, different ones each time round, so that a talk goes somewhere
function main() { const c = talk, w = c.x, h = !st.fly && !c.hall && game?.lead(c), Q = chat.topics(c), T = Q.map((q, i) => i).filter(i => !(w.done ||= []).includes(i)), pick = T.sort(() => Math.random() - .5).slice(0, h ? 2 : 3).sort(); return [...(h ? [[t('Does anybody need a hand?'), () => { c.p.do('point'); say(h[0], [[t('Show me the way'), () => { closeTalk(); h[1](); }, 1], ['Say goodbye', bye]]); }, 1]] : []), ...pick.map(i => [c.job ? Q[i][0] : chat.tr(Q[i][0]), () => { w.done.push(i); if (w.done.length >= Math.min(4, Q.length - 1)) w.done.shift(); if (!c.p.act) c.p.do(Math.random() < .5 ? 'nod' : 'talk', 1.4); c.p.idle = 'talk'; setTimeout(() => { if (talk === c) c.p.idle = 'idle'; }, 3200); say(c.job ? Q[i][1](c, about(c), w) : Q[i][1](c, w), main()); }, 1]), ...(c.job && c.job !== 'desk' ? [] : [['Ask the way', askWay]]), ...(c.hall ? [] : [['What is that building?', thatOne]]), ...(!c.hall && Math.hypot(st.p.x - QUAD[0], st.p.z - QUAD[1]) < 60 && !fr && c.role !== 'sit' ? [['Play frisbee', () => { closeTalk(); frisbee(c); }]] : []), ['Say goodbye', bye]]; }
// what someone at a desk knows of the building, and the way there
function about(c) { const p = places.get({ setzer: 'setzer-student-center' }[c.hall] || c.hall), L = p?.inside || []; return { name: p?.name, list: L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || 'offices', point: k => { const q = rooms.now?.spotsOf?.[k]; if (q) { talk.aim = Math.atan2(q[0] - c.p.pos.x, q[1] - c.p.pos.z); c.p.do('point', 3.5); } } }; }
// where you are on the campus: indoors, the door you came in by
const here = () => rooms?.now ? rooms.back : st.p;
function bye() { talk.p.do('wave', 1.8); say(chat.bye(), []); setTimeout(closeTalk, 1300); }
function say(text, opts) { $('talk').hidden = false; $('talk').innerHTML = `<p><b>${esc(chat.label(talk))}</b>${esc(text)}</p><div>${opts.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${esc(o[2] ? o[0] : t(o[0]))}</button>`).join('')}</div>`; $('talk').opts = opts; }
$('talk').onclick = e => { const b = e.target.closest('button'); if (b) $('talk').opts[+b.dataset.i]?.[1](); };
function askWay() { const L = ['mary-john-gray-library', 'setzer-student-center', 'cherry-engineering', 'brooks-shivers-dining-hall', 'science-technology-building', 'wimberly', 'sheila-umphrey-recreational-sports-center'].map(i => places.get(i)).filter(p => p && W.edge(p.b, here().x, here().z) > 25).slice(0, 5); say(t('Where to?'), [...L.map(p => [p.name, () => tell(p), 1]), ['Back', () => say(zh() ? '还想知道什么？' : 'Anything else?', main())]]); }
function tell(p) {
  const h = here(), r = walkTo(W.toLngLat(h.x, h.z), p)?.r, dx = p.b.c[0] - h.x, dz = -p.b.c[1] - h.z; if (!rooms?.now) { talk.aim = Math.atan2(dx, dz); talk.p.do('point', 3.5); } if (!r) return say(t('No walking route to this building'), main()); const m = walkMinutes(r.length), D = formatDist(r.length), w = dirWord(dx, dz);
  say(zh() ? `${p.name} 在${w}，走过去大约 ${m} 分钟（${D}）。` : `${p.name} is to the ${w}, about ${m} min on foot (${D}).`, [['Show the dots', () => { closeTalk(); startRoute(null, [p]); }], [chat.tr(['Ask something else', '问点别的']), () => say(zh() ? '好啊，问吧。' : 'Sure, go ahead.', main()), 1], ['Thanks!', bye]]);
}
function thatOne() { const p = seen && seen.id ? seen : [...places.values()].sort((a, b) => W.edge(a.b, st.p.x, st.p.z) - W.edge(b.b, st.p.x, st.p.z))[0]; if (!p) return say(t('I am not sure which one you mean.'), main()); talk.aim = Math.atan2(p.b.c[0] - st.p.x, -p.b.c[1] - st.p.z); talk.p.do('point', 3); const i = p.inside.slice(0, 2).join(zh() ? '、' : ' and '); say(zh() ? `那是 ${p.name}。${i ? `里面有 ${i}。` : ''}` : `That is the ${p.name.replace(/^The /, '')}.${i ? ` Inside you will find ${i}.` : ''}`, [['Ask the way', askWay], [chat.tr(['Ask something else', '问点别的']), () => say(zh() ? '好啊，问吧。' : 'Sure, go ahead.', main()), 1], ['Thanks!', bye]]); }
function closeTalk() { if (talk) { talk.talk = false; talk.aim = undefined; talk.p.idle = talk.idle0 || 'idle'; talk = null; } $('talk').hidden = true; }

// ── route on the ground ──
let discs;
function makeRoute() {
  discs = new THREE.InstancedMesh(new THREE.CircleGeometry(.24, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xE0193A, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }), 3000);
  discs.count = 0; discs.frustumCulled = false; scene.add(discs);
}
// The 2D network knows no fences, planters or kerbs of this scene: a link is closed when its own line and the lines up to 2.4 m to either side all meet one.
const obstructed = (x, z) => { const b = W.at(x, z, .45); return W.wet(x, z) || (b && !b.open && !openPad(W, x, -z)) || (W.solid.hit(x, z, .26) && W.solid.hit(x, z, .26, W.stand(x, z))); };
async function closeWays() {
  let t = performance.now(); for (const e of graph.edges) {
    if (performance.now() - t > 40) { await breath(); t = performance.now(); }
    if (!isFinite(e.cost)) continue; const [a, b] = nodesXZ[e.a], [c, d] = nodesXZ[e.b], l = Math.hypot(c - a, d - b); if (l < .3) continue; const n = Math.ceil(l / .35), u = (d - b) / l, v = (a - c) / l;
    const hit = o => { for (let i = 0; i <= n; i++) if (obstructed(a + (c - a) * i / n + u * o, b + (d - b) * i / n + v * o)) return true; return false; };
    if ([0, .8, -.8, 1.6, -1.6, 2.4, -2.4].every(hit)) e.cost = Infinity;
  }
}
// Loading in one go leaves more rubbish behind than the campus itself weighs, and a browser sweeps only between two pieces of work
// A browser lets a timer of a page in the background ring only once a second, a message comes at once: the many short breaks go by message
const breath = ms => new Promise(r => { if (ms) return setTimeout(r, ms); const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
// ways round what stands in the way: made a little at a time behind the start page, or at once when a route is asked for first
let mending = null, busy = null;
const mend = ms => { mending ||= mendWays(graph, W, nodesXZ, obstructed); const T = performance.now() + ms; while (performance.now() < T) if (mending.next().done) return true; return false; };
// a route of the 2D network, its open-ground parts drawn past the posts, rails and planters of this scene
function routeTo(a, access, how = ways()) {
  if (!rooms?.now) mend(1e9); const r = graph.route(a, access, how); if (!r || how.stepFree || rooms?.now) return r;
  const k = r.kinds.slice(); if (typeof a[0] === 'number' && k[1] === 5) k[0] = 5;
  const q = straighten(W, obstructed, busy ||= busyRoads(graph, nodesXZ), r.coords.map(c => W.toXZ(c)), k), coords = q.pts.map((p, i) => q.from[i] >= 0 ? r.coords[q.from[i]] : W.toLngLat(...p)), cum = cumulative(coords);
  return { ...r, coords, cum, kinds: q.kinds, junction: q.from.map(i => i >= 0 && r.junction[i]), length: cum[cum.length - 1] };
}
// no stairs and no short cuts over lawns; the 2D map keeps the same choice under the same name
let noSteps = localStorage.getItem('stepFree') === '1'; const ways = () => ({ stepFree: noSteps, paved });
// a short cut counts as step-free when the ground picture shows pavement all along and nothing on it is as steep as a kerb or a stair
function paved(e) {
  if (e.hard !== undefined) return e.hard; const [a, b] = nodesXZ[e.a], [c, d] = nodesXZ[e.b], n = Math.max(1, Math.ceil(e.d / .5)); if (!isFinite(e.cost)) return e.hard = false; let y;
  for (let i = 0; i <= n; i++) { const x = a + (c - a) * i / n, z = b + (d - b) * i / n, h = W.stand(x, z); if (W.grassAt(x, z) || W.roadAt(x, z) || W.at(x, z, .3) || W.solid.hit(x, z, .4) || (i && Math.abs(h - y) > .1)) return e.hard = false; y = h; } return e.hard = true;
}
$('map-free').checked = noSteps; $('map-free').onchange = e => { noSteps = e.target.checked; localStorage.setItem('stepFree', noSteps ? '1' : '0'); const r = st.route; if (r?.list) { const auto = st.auto; startRoute(null, r.list.slice(r.list.length - left(r))); if (st.route) { st.auto = auto; syncTrip(); } } drawMap(); };
const left = r => Math.max(1, r.ends.filter(e => e > r.s + 6).length);      // places of the walk still ahead
// a walk to a place. If none keeps clear of stairs and lawns, the ordinary one, and rough = true
function walkTo(a, p) { const T = p.access, r = routeTo(a, T); if (r || !noSteps) return r && { r, T }; const q = routeTo(a, T, {}); return q && { r: q, T, rough: true }; }
function startRoute(from, list, stand) {
  goOut();
  const legs = []; let a = from ? from.access : W.toLngLat(st.p.x, st.p.z);
  let rough = false; for (const p of list) { const f = walkTo(a, p); if (!f) { toast(`${t('No walking route to this building')}: ${p.name}`); return; } const r = f.r; rough ||= !!f.rough; legs.push({ route: r, name: p.name }); const e = r.coords[r.coords.length - 1]; a = f.T.filter(q => dist([q[1], q[2]], e) < 1); if (!a.length) a = f.T; } if (rough) toast(t('No way without stairs or lawns here. This one may have some'));
  const { route, maneuvers } = joinLegs(legs), M = new THREE.Matrix4(); st.route = Object.assign(route, { s: 0, m: maneuvers, to: list[list.length - 1], list, free: noSteps && !rough }); { let q = 0; route.ends = legs.map(l => q += l.route.length); }
  let k = 0; for (let s = 1.5; s < route.length && k < 3000; s += Math.max(2, route.length / 2990)) { const [x, z] = W.toXZ(pointAlong(route.coords, route.cum, s)); discs.setMatrixAt(k++, M.makeTranslation(x, W.stand(x, z) + .08, z)); }
  discs.count = k; discs.instanceMatrix.needsUpdate = true; st.auto = false;
  if (stand) { if (st.fly) toggleFly(); if (st.mode !== 'foot') leave(); const [x, z] = W.toXZ(route.coords[0]), [bx, bz] = W.toXZ(pointAlong(route.coords, route.cum, 12)); st.p.set(x, 0, z); free(); st.p.y = W.stand(st.p.x, st.p.z); st.yaw = Math.atan2(x - bx, z - bz); st.face = st.yaw + Math.PI; st.pitch = -.05; W.placeTrees(x, z, true); }
  $('trip').hidden = false; $('card').hidden = true; syncTrip(); trip();
}
function endRoute() { st.route = null; st.auto = false; discs.count = 0; $('trip').hidden = true; }
function syncTrip() { $('trip-auto').textContent = t(st.auto ? 'Pause' : 'Walk for me'); }
function trip() {
  const r = st.route; if (!r) return;
  if (!st.auto) {                    // progress = nearest point on the line, searched around the last one
    const p = W.toLngLat(st.p.x, st.p.z); let b = [1e9, r.s]; for (let s = Math.max(0, r.s - 40); s <= Math.min(r.length, r.s + 60); s += 2) { const d = dist(p, pointAlong(r.coords, r.cum, s)); if (d < b[0]) b = [d, s]; } r.s = b[1]; r.off = b[0];
  } else r.off = 0;
  const left = r.length - r.s, n = r.m.find(m => m.at > r.s + 3) || r.m[r.m.length - 1];
  if (left < 6 && r.off < 15) { toast(zh() ? `到了：${r.to.name}` : `You have arrived at ${r.to.name}`); endRoute(); if (st.mode === 'foot') me.do('cheer'); return; }
  $('trip-fold').dataset.m = formatDist(left); $('trip-left').textContent = zh() ? `${r.to.short}：${formatDist(left)}，${walkMinutes(left)} 分钟` : `${formatDist(left)}, ${walkMinutes(left)} min to ${r.to.short}${r.free ? ', no stairs' : ''}`;
  $('trip-turn').textContent = r.off > 30 ? t('Off the route: follow the red dots back') : zh() ? `${n.at - r.s > 8 ? `${formatDist(n.at - r.s)} 后` : ''}${turnText(n.text)}` : `${n.text}${n.at - r.s > 8 ? ` in ${formatDist(n.at - r.s)}` : ''}`;
}
$('trip-auto').onclick = () => { if (!st.route) return; if (st.mode === 'sit' || st.mode === 'bus') leave(); st.auto = !st.auto; if (st.auto && st.fly) toggleFly(); syncTrip(); };
$('trip-end').onclick = () => { endRoute(); toast(t('Explore freely')); };

// ── what is near, what am I looking at ──
let seen = null, act = null; const dir = new THREE.Vector3(), eye = new THREE.Vector3();
function look() {
  cam.getWorldDirection(dir); const b = W.lookAt(st.fly ? cam.position : eye.set(st.p.x, st.p.y + 1.6, st.p.z), dir, st.fly ? 700 : 150), P = st.p; let p = b && b.id ? places.get(b.id) : null, a = null; seen = p;
  if (rooms.now) { p = seen = null; if (!talk && !st.photo) a = st.mode === 'sit' ? ['Stand up', stand] : game.act(P) || (orbs?.near(P) ? photoAct(orbs.near(P).o) : indoors(P)); } else if (st.fly || talk || st.photo) a = null;
  else if (st.mode === 'bus') { const L = st.ride, s = L.stops[L.next]; a = [L.hold > 0 ? 'Get off here' : st.off ? 'Stay on' : 'Get off at the next stop', () => { if (L.hold > 0) leave(); else st.off = !st.off; }, t(s?.name)]; }
  else if (st.mode === 'bike') a = ['Get off the bicycle', leave]; else if (st.mode === 'sit') a = ['Stand up', stand]; else if (fr) a = fr.who === 'me' && !fr.goal ? ['Throw', throwMine] : null; else if (join?.on) a = join.act(P);
  else {
    const bus = traffic.lines.find(L => L.v < .6 && (L.hold > 0 || L.idle > 0) && Math.hypot(P.x - L.x, P.z - L.z) < L.hl + 4), c = crowd.nearest(P, 2.5), k = props.bikes.find(b => !b.busy && Math.hypot(b.position.x - P.x, b.position.z - P.z) < 1.7), h = props.benches.find(b => !b.used && Math.hypot(b.x - P.x, b.z - P.z) < 1.6), line = traffic.lines.find(L => L.stops.some(s => Math.hypot(s.px - P.x, s.pz - P.z) < 4)), s = line?.stops.find(s => Math.hypot(s.px - P.x, s.pz - P.z) < 4);
    const D = rooms.near(P), g = game.act(P), O = orbs?.near(P), n = D && orbs?.count(D.id); if (g) a = g; else if (O && (!D || O.d < 1.6)) a = photoAct(O.o); else if (D) a = ['Go inside', () => pass(D, true), t(D.name) + (n ? zh() ? `，里面还有 ${n} 个实景照片` : `. ${n} more photos inside` : '')]; else if (join?.near(P)) a = join.act(P); else if (gladysTown.left <= 0 && Math.hypot(P.x - gladysTown.at[0], P.z - gladysTown.at[1]) < 8) a = ['Set off the gusher', () => { gladysTown.blow(); sound.play.gush(); game.event('gush'); }]; else if (bus) a = [bus.kind === 'zip' ? 'Ride the city bus' : 'Ride the shuttle', () => { closeCard(); st.ride = bus; st.mode = 'bus'; me.root.visible = false; st.off = false; st.dist = 12; sound.play.door(); }]; else if (c) a = ['Talk', () => openTalk(c)]; else if (k) a = ['Ride the bicycle', () => mount(k)]; else if (h) a = ['Sit down', () => sit(h)];
    else if (s) { const L = line.r.len, d = ((s.s - line.s) % L + L) % L, zip = line.kind === 'zip'; a = d > 160 ? [zip ? 'Call the city bus' : 'Call the shuttle', () => { traffic.call(line, s); toast(t('Hop on when it stops')); }, t(s.name)] : [zip ? 'The city bus is coming' : 'The shuttle is coming', () => toast(t('Hop on when it stops')), t(s.name)]; } else if (Math.hypot(P.x - QUAD[0], P.z - QUAD[1]) < 32 && W.grassAt(P.x, P.z)) a = ['Play frisbee', () => frisbee()];
  }
  act = a; $('act').dataset.in = a?.[0] === 'Go inside' ? 1 : 0; $('act').hidden = !a || !$('card').hidden; if (a) { const h = `<kbd>E</kbd><b>${esc(a[3] ? a[0] : t(a[0]))}</b>${a[2] ? `<span>${esc(a[2])}</span>` : ''}`; if ($('act').h !== h) $('act').innerHTML = $('act').h = h; }
  const on = p && !a && $('card').hidden && !talk && !st.photo; $('look').hidden = !on; if (on && $('look-name').textContent !== p.name) $('look-name').textContent = p.name; $('b-look').hidden = !(p && a);
}
const photoAct = o => [zh() ? '走进去看实景' : touch ? 'Enter photo' : 'Step inside the photo', () => orbs.enter(o), orbs.name(o), 1];
function indoors(P) {
  const own = rooms.now.play?.(P); if (own) return own;      // a building may have something of its own to do, like the court of the arena
  const o = rooms.now, c = o.nearest(P, 1.9), e = o.exit; if (Math.hypot(P.x - e[0], P.z - e[1]) < e[2] && P.y < 1) return ['Go outside', () => pass(doorOf(o.exits?.[0]), false)]; if (c) return ['Talk', () => openTalk(c)];
  for (const q of o.exits || []) if (P.y < 1 && Math.hypot(P.x - q.x, P.z - q.z) < 1.7) return ['Go outside', () => pass(doorOf(q), false)];
  for (const q of o.acts || []) if (Math.abs(P.y - q.y) < 1 && Math.hypot(P.x - q.x, P.z - q.z) < q.r) return [q.say, () => { sound.play.door(); st.p.set(...q.to); st.face = q.face; st.yaw = q.face + Math.PI; st.v = 0; me.pos.copy(st.p); me.yaw = st.face; }];
  let s = null, D = 1; for (const q of o.seats) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < D && Math.abs(q.y - P.y) < 1 && !o.people.some(c => Math.hypot(c.p.pos.x - q.x, c.p.pos.z - q.z) < .4)) { D = d; s = q; } }
  return s && ['Sit down', () => { sit({ x: s.x, z: s.z, y: s.y, yaw: s.ry, one: 1 }); }];
}
$('act').onclick = () => act?.[1](); $('b-end').onclick = () => { if (fr) endFrisbee(); };
function card(p) {
  if (!p) return; $('look').hidden = $('act').hidden = true; $('card').hidden = false; $('sky').hidden = true; $('b-sky').setAttribute('aria-pressed', false);
  const b = p.b, ft = Math.round(b.top * 3.281), h = b.src === 'lidar' ? zh() ? `高 ${ft} 英尺（激光雷达实测）` : `${ft} ft tall (lidar)` : t('Height estimated');
  $('card').innerHTML = `<button class="x" aria-label="${t('Close')}">×</button><h2>${esc(p.name)}</h2><p class="no">${p.ref ? zh() ? `校园地图 ${esc(p.ref)} 号楼。` : `Building ${esc(p.ref)} on the campus map. ` : ''}${h}</p>
    <div class="go"><button class="pri" data-a="route">${t('Show me the way')}</button><button data-a="jump">${t('Go there now')}</button><a href="index.html#b=${encodeURIComponent(p.id)}">${t('Open in 2D map')}</a><a href="index.html#to=${encodeURIComponent(p.id)}">${t('Live directions')}</a></div>
    ${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}${p.inside.length ? `<ul>${p.inside.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}`;
  $('card').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (e.target.closest('.x')) closeCard(); if (a === 'route') { if (!p.access.length) return toast(t('No walking route to this building')); if (st.fly) toggleFly(); showMap(false); startRoute(null, [p]); } if (a === 'jump') { endRoute(); showMap(false); goTo(p.id); closeCard(); } };
}
function closeCard() { $('card').hidden = true; seen = null; }
$('look').onclick = $('b-look').onclick = () => card(seen);

// ── a sign that comes up by itself at a building ──
const told = new Map(); let tip = null;
function nearby(now) {
  const quiet = cfg.tips === 'off' || st.route || talk || fr || st.fly || st.photo || st.mode === 'bus' || !$('card').hidden || !$('menu').hidden || !$('map').hidden, P = st.p;
  if (tip && (quiet || now > tip.end || (tip.p && W.edge(tip.p.b, P.x, P.z) > 45))) { tip = null; $('near').classList.remove('on'); } if (tip || quiet || game?.touring >= 0 || now < (nearby.wait || 0)) return;
  const sp = SPOTS.find(s => Math.hypot(s[2] - P.x, -s[3] - P.z) < s[4] && now - (told.get(s[0]) ?? -1e9) > 240); if (sp) { told.set(sp[0], now); nearby.wait = now + 14; tip = { p: null, end: now + 11 }; $('near').innerHTML = `<i>LU</i><span><b>${esc(tx(sp[1]))}</b><small>${esc(tx(sp[5]))}</small></span>${shutTip()}`; $('near').classList.add('on'); return; }
  let q = null, D = 25; for (const p of places.values()) { const b = p.b.box; if (P.x < b[0] - 25 || P.x > b[2] + 25 || -P.z < b[1] - 25 || -P.z > b[3] + 25 || now - (told.get(p.id) ?? -1e9) < 240) continue; const d = W.edge(p.b, P.x, P.z); if (d > D) continue; const x = Math.max(b[0], Math.min(b[2], P.x - Math.sin(st.yaw) * 12)) - P.x, z = -Math.max(b[1], Math.min(b[3], -(P.z - Math.cos(st.yaw) * 12))) - P.z, l = Math.hypot(x, z) || 1; if (seen !== p && (-Math.sin(st.yaw) * x - Math.cos(st.yaw) * z) / l < .5) continue; D = d; q = p; }
  if (!q) return; told.set(q.id, now); nearby.wait = now + 14; tip = { p: q, end: now + 9 }; const ft = Math.round(q.b.top * 3.281), n = q.inside.length;
  const line = q.desc || (n ? zh() ? `里面有 ${q.inside.slice(0, 2).join('、')}${n > 2 ? ` 等 ${n} 个单位` : ''}。` : `Inside: ${q.inside.slice(0, 2).join('; ')}${n > 2 ? `, and ${n - 2} more` : ''}.` : q.b.src === 'lidar' ? zh() ? `楼高 ${ft} 英尺，激光雷达实测。` : `${ft} ft tall, measured by lidar.` : '');
  $('near').innerHTML = `<i>${esc(q.ref || 'LU')}</i><span><b>${esc(q.name)}</b>${line ? `<small>${esc(line)}</small>` : ''}</span>${shutTip()}`; $('near').classList.add('on');
}
// The sign can be put away to the left edge, where it stays a small icon until you open it. The choice is kept
const shutTip = () => `<button class="fold" aria-label="${zh() ? '收起' : 'Put away'}"></button>`;
const smallTip = on => { $('near').classList.toggle('min', on); keep('tip-min', on ? 1 : ''); $('near').setAttribute('role', on ? 'button' : 'group'); if (tip) tip.end = performance.now() / 1000 + 12; }; if (keep('tip-min')) smallTip(true);
const smallTrip = on => { $('trip').classList.toggle('min', on); keep('trip-min', on ? 1 : ''); $('trip-fold').setAttribute('aria-label', on ? 'Show the route' : 'Put away'); }; smallTrip(!!keep('trip-min')); $('trip-fold').onclick = () => { smallTrip(!$('trip').classList.contains('min')); $('view').focus({ preventScroll: true }); };
// on a phone the boxes stand below one another: the route, the job, the sign of a building
const stack = ['trip', 'job', 'near'].map($); function pile() {
  const phone = innerWidth <= 820 || innerHeight <= 520; let y = 0; for (const e of stack) { if (!phone) { e.style.top = ''; continue; } if (e.hidden || getComputedStyle(e).display === 'none') continue; if (!y) y = $('mini').offsetTop + $('mini').offsetHeight + 8; if (e.id !== 'near' || innerWidth <= 760) { e.style.top = `${y}px`; e.style.bottom = 'auto'; } y += e.offsetHeight + 8; }
} { const o = new ResizeObserver(pile); stack.forEach(e => o.observe(e)); const m = new MutationObserver(pile); stack.forEach(e => m.observe(e, { attributes: true, attributeFilter: ['hidden', 'class'] })); m.observe(body, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', pile); }
$('near').onclick = e => { const n = $('near'); if (n.classList.contains('min')) { smallTip(false); return; } if (e.target.closest('.fold')) { smallTip(true); $('view').focus({ preventScroll: true }); return; } if (tip) { if (tip.p) card(tip.p); tip = null; $('near').classList.remove('on'); } };

// ── names over buildings ──
const tags = []; const v3 = new THREE.Vector3();
// From eight metres on a sign over an open door says that you can walk in, whatever the button below is for
let atDoor = null; const doorAt = new THREE.Vector3();
function doorSign() {
  let d = null, D = 8; if (st.playing && !rooms.now && !st.fly && !st.photo && !st.pass && st.mode === 'foot' && !talk && !fr && $('act').dataset.in !== '1') for (const q of rooms.doors) { if (!q.hit || !q.hole) continue; const x = st.p.x - q.hit.x, z = st.p.z - q.hit.z, l = Math.hypot(x, z); if (l < D && x * q.hit.nx + z * q.hit.nz > 0) { D = l; d = q; } }
  if (d) { doorAt.copy(d.hole.position); doorAt.y += d.hole.geometry.parameters.height / 2 + .3; doorAt.project(cam); if (doorAt.z > 1 || Math.abs(doorAt.x) > .95 || doorAt.y < -1) d = null; }
  const e = $('door'); if (d !== atDoor) { atDoor = d; e.hidden = !d; if (d) e.textContent = t('Go inside'); } if (d) e.style.transform = `translate(${(doorAt.x + 1) / 2 * innerWidth | 0}px,${Math.max(120, (1 - doorAt.y) / 2 * innerHeight) | 0}px) translate(-50%,-100%)`;
}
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

// ── small map, compass, large map ──
let mapC, MK; const mini = $('mini').getContext('2d'), comp = $('compass').firstElementChild.getContext('2d');
function makeMini() {
  const N = low ? 1600 : 3200; MK = N / 2000; mapC = document.createElement('canvas'); mapC.width = mapC.height = N; const g = mapC.getContext('2d'), X = v => (v + 1000) * MK, Y = v => (1000 - v) * MK, line = (c, k = 1) => { g.beginPath(); for (let i = 0; i < c.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(c[i] / k), Y(c[i + 1] / k)); };
  // light map colours: land, planting, courts, water, lots, roads, paths, buildings, landmarks
  g.fillStyle = MAPC.land; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round'; g.fillStyle = MAPC.tree; for (let i = 0; i < W.nt; i++) { g.beginPath(); g.arc(X(W.trees[5 * i]), Y(-W.trees[5 * i + 2]), W.trees[5 * i + 4] * MK * .85, 0, 6.3); g.fill(); }
  g.fillStyle = MAPC.lot; for (const l of streets.lots) { line(l); g.fill(); }
  const rect = (x, y, a, w, h, c) => { g.save(); g.translate(X(x), Y(y)); g.rotate(-a); g.fillStyle = c; g.fillRect(-w / 2 * MK, -h / 2 * MK, w * MK, h * MK); g.restore(); }; rect(438.8, 302.3, -.655, 117, 66, MAPC.field); rect(54, -378.5, 0, 116, 65, MAPC.field); rect(-22, -652, 0, 112, 112, MAPC.field); rect(244.2, -755.4, -1.366, 112, 74, MAPC.field); rect(118, -786, 0, 40, 40, MAPC.field); rect(-377, 185.5, .35, 72, 34, MAPC.court); rect(-302, 246, 0, 58, 100, MAPC.court);
  g.strokeStyle = MAPC.track; g.lineWidth = 9.5 * MK; g.beginPath(); g.roundRect(X(-389 - 38), Y(303.6 + 84), 76 * MK, 168 * MK, 38 * MK); g.stroke(); g.fillStyle = MAPC.water; line(LAKE.ring.flat()); g.closePath(); g.fill();
  g.strokeStyle = MAPC.path; g.lineWidth = 1.5 * MK; for (const e of graph.edges) if (e.kind === 0 || e.kind === 1 || e.kind === 4) { const [a, b] = nodesXZ[e.a], [c, d] = nodesXZ[e.b]; g.beginPath(); g.moveTo(X(a), Y(-b)); g.lineTo(X(c), Y(-d)); g.stroke(); }
  for (const pass of [0, 1]) for (const [c, , n, p] of streets.drive) { g.strokeStyle = pass ? (c ? MAPC.road : MAPC.lane) : MAPC.edge; g.lineWidth = ([4.4, 7, Math.max(9, n * 3.4)][c] + (pass ? 0 : 2.4)) * MK; line(p, 10); g.stroke(); }
  for (const b of W.b) { g.fillStyle = b.id ? MAPC.hall : MAPC.house; g.strokeStyle = MAPC.edge; g.lineWidth = .8 * MK; g.beginPath(); for (const r of [b.ring, ...b.holes]) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(r[i]), Y(r[i + 1])); g.closePath(); } g.fill('evenodd'); if (b.id) g.stroke(); }
}
const MAPC = { land: '#dfe3cf', tree: 'rgba(128,164,104,.30)', lot: '#cfcfc9', field: '#9cc489', court: '#8fb3cf', track: '#cf8f7c', water: '#8fc1da', path: '#f6f1e4', road: '#ffffff', lane: '#f7f6f1', edge: '#a9a79b', hall: '#b98f7c', house: '#c9c2b4' };
const poly2 = (c, L, k) => { c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p[0] + 1000) * k, (p[1] + 1000) * k)); };
function arrow(c, a, s, f = '#C8102E', e = '#fff') { c.save(); c.rotate(a); c.scale(s, s); c.fillStyle = f; c.strokeStyle = e; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 6); c.lineTo(-12, 13); c.closePath(); c.stroke(); c.fill(); c.restore(); }
// indoors you stand in room metres; on the campus maps you are where the building is
const roomNow = () => rooms?.now || null, onMap = () => { const o = roomNow(), e = o?.m?.elements; if (!o) return { x: st.p.x, z: st.p.z, face: st.face }; if (!e) return { x: rooms.back.x, z: rooms.back.z, face: rooms.back.yaw }; const a = Math.sin(st.face), b = Math.cos(st.face); return { x: e[0] * st.p.x + e[8] * st.p.z + e[12], z: e[2] * st.p.x + e[10] * st.p.z + e[14], face: Math.atan2(e[0] * a + e[8] * b, e[2] * a + e[10] * b) }; };
const sheetOf = o => o.sheet ||= step('drawing up the floor plan', () => new Plan(o, W.b.find(b => b.id === (o.id === 'setzer' ? 'setzer-student-center' : o.id))?.ring));
const goInside = (x, y, z) => { closeTalk(); closeCard(); if (st.mode !== 'foot') leave(); st.p.set(x, y, z); st.v = 0; st.vy = 0; st.air = false; me.pos.copy(st.p); sound.play.step(); };      // another spot in the same building, at once
const planMap = new PlanMap($('mini'), { st, room: roomNow, sheet: () => sheetOf(rooms.now), redraw: () => drawMini(), wide: on => wide(on), go: goInside, campus: z => { showMap(true, true); const p = onMap(); mv.z = Math.min(4.5, z); mv.x = p.x; mv.y = p.z; drawMap(); } });
const wide = (on = !$('mini').classList.contains('open')) => $('mini').classList.toggle('open', on);
const MS = 352, MR = MS / 2;   // small map: a disc, you in the middle, the way you look is up
const blips = [];       // { x, z, icon, color, edge } set by the game; edge ones stay on the rim when far
const dots = [];         // photo orbs on the small map, for a tap on one
const RANGE_IN = [15, 30, 60]; let spanIn = 30;
const RANGE = [90, 180, 360], span = { foot: 90, ride: 180, fly: 360 }, way = () => st.fly ? 'fly' : st.mode === 'bike' || st.mode === 'bus' ? 'ride' : 'foot'; let seenR = 90;      // metres from the middle to the rim, remembered for walking, riding and flying
function zoomMini() { if (rooms?.now) { spanIn = nextRange(RANGE_IN, spanIn); return; } const k = way(); span[k] = nextRange(RANGE, span[k]); }
// two fingers on the small map: any range in between, at once (pinch.js)
function pinchMini(k) { if (rooms?.now) seenR = spanIn = Math.min(90, Math.max(10, spanIn / k)); else { const w = way(); seenR = span[w] = Math.min(400, Math.max(40, span[w] / k)); } drawMini(); }
$('mini-r').onclick = zoomMini;
function drawMini() {
  if (rooms?.now) {
    const o = rooms.now, p = sheetOf(o), c = $('mini'), full = c.classList.contains('open'), S = full ? 900 : MS, want = spanIn, label = `${p.sheet.length > 1 ? `Floor ${p.level(st.p.y) + 1}${full ? '' : ', '}` : ''}${full ? p.sheet.length > 1 ? '' : 'Plan' : `${metres(want)} m`}`; if (c.width !== S) c.width = c.height = S; seenR += (want - seenR) * .4; if ($('mini-r').textContent !== label) $('mini-r').textContent = label;
    p.draw(mini, S, st.p, st.yaw, seenR, st.third ? st.yaw - st.face + Math.PI : 0, arrow, (x, y, r, f, s) => { x += S / 2; y += S / 2; mini.beginPath(); mini.arc(x, y, r, 0, 6.3); mini.fillStyle = f; mini.fill(); mini.lineWidth = 3; mini.strokeStyle = '#fff'; mini.stroke(); mini.fillStyle = '#fff'; mini.font = `800 ${r * 1.45 | 0}px "Big Shoulders Display", sans-serif`; mini.fillText(s, x, y + 1); }, full && planMap.frame([mapC, MK]), game?.indoors(sheetOf)); return;
  } if ($('mini').width !== MS) $('mini').width = $('mini').height = MS;
  const want = span[way()], label = `${metres(want)} m`; seenR += (want - seenR) * .3; if ($('mini-r').textContent !== label) $('mini-r').textContent = label;
  const z = MR / seenR / MK, px = (st.p.x + 1000) * MK, py = (st.p.z + 1000) * MK, m = mini;
  m.setTransform(1, 0, 0, 1, 0, 0); m.fillStyle = MAPC.land; m.fillRect(0, 0, MS, MS); m.translate(MR, MR); m.rotate(st.yaw); m.scale(z, z); m.translate(-px, -py); m.drawImage(mapC, 0, 0);
  if (st.route) { m.lineJoin = m.lineCap = 'round'; for (const [w, f] of [[11, '#fff'], [7, '#C8102E']]) { m.strokeStyle = f; m.lineWidth = w / z; poly2(m, st.route.xz ||= st.route.coords.map(q => W.toXZ(q)), MK); m.stroke(); } }
  const dot = (x, y, r, f) => { m.fillStyle = f; m.beginPath(); m.arc((x + 1000) * MK, (y + 1000) * MK, r / z, 0, 6.3); m.fill(); }; for (const q of crowd?.L || []) if (!q.off) dot(q.p.pos.x, q.p.pos.z, 2.8, '#5d6b70');
  m.setTransform(1, 0, 0, 1, 0, 0); const co = Math.cos(st.yaw), si = Math.sin(st.yaw), put = (x, zz) => { const dx = (x - st.p.x) * MK * z, dy = (zz - st.p.z) * MK * z; return [dx * co - dy * si, dx * si + dy * co]; };
  m.textAlign = 'center'; m.textBaseline = 'middle'; const blip = (x, y, r, f, s, ink = '#fff') => { x += MR; y += MR; m.beginPath(); m.arc(x, y, r, 0, 6.3); m.fillStyle = f; m.fill(); m.lineWidth = 3; m.strokeStyle = '#fff'; m.stroke(); if (s) { m.fillStyle = ink; m.font = `800 ${r * 1.45 | 0}px "Big Shoulders Display", sans-serif`; m.fillText(s, x, y + 1); } };
  for (const L of traffic?.lines || []) { const [x, y] = put(L.x, L.z); if (Math.hypot(x, y) < MR - 12) blip(x, y, 11, L.kind === 'zip' ? '#2f8f58' : '#3a78d8', 'B'); }
  const rim = MR - 22; for (const b of blips) { let [x, y] = put(b.x, b.z); const d = Math.hypot(x, y); if (d > rim) { if (!b.edge) continue; x *= rim / d; y *= rim / d; } blip(x, y, b.r || 13, b.color, b.icon, b.ink); }
  dots.length = 0; for (const o of orbs?.list || []) { if (!o.m) continue; const [x, y] = put(o.X, o.Z); if (Math.hypot(x, y) > MR - 10) continue; blip(x, y, 7, '#0E6E78'); dots.push([x + MR, y + MR, o]); }
  m.save(); m.translate(MR, MR); arrow(m, st.third && st.mode !== 'bus' && !st.fly ? st.yaw - st.face + Math.PI : 0, 1.15); m.restore();
  blip(si * rim, -co * rim, 14, '#1B1716', 'N');
  const h = ((-st.yaw / Math.PI * 180) % 360 + 360) % 360, k = comp; k.clearRect(0, 0, 560, 56); k.textAlign = 'center'; k.shadowColor = 'rgba(0,0,0,.6)'; k.shadowBlur = 5;
  for (let a = 0; a < 360; a += 15) { const d = ((a - h + 540) % 360) - 180; if (Math.abs(d) > 78) continue; const x = 280 + d * 3.5, T = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[a]; k.globalAlpha = 1 - Math.abs(d) / 82; k.fillStyle = '#fff'; if (T) { k.font = `800 ${T.length > 1 ? 24 : 34}px "Big Shoulders Display", sans-serif`; k.fillText(T, x, 40); } else k.fillRect(x - 1, 22, 3, 14); }
  k.globalAlpha = 1;
}
const mv = { x: 0, y: 0, z: 1, d: null }, big = $('map-c');
function showMap(on = $('map').hidden, far) { if (on && rooms?.now && !far) return wide(); $('map').hidden = !on; $('b-map').setAttribute('aria-pressed', on); mv.pin = null; $('map-go').hidden = true; const pick = body.classList.contains('picking'); $('map-tip').textContent = t(pick ? 'Click anywhere to start there. Drag to move, scroll to zoom.' : 'Click a building to see it. Drag to move, scroll to zoom.'); if (!on) { body.classList.remove('picking'); $('view').focus({ preventScroll: true }); return; } document.exitPointerLock?.(); wheel(false); $('sky').hidden = true; const b = big.getBoundingClientRect(); mv.z = Math.min(b.width, b.height) / 900; mv.x = st.p.x * .6; mv.y = st.p.z * .6; if (far) return; drawMap(); }
function drawMap() {
  const b = big.getBoundingClientRect(), D = Math.min(2, devicePixelRatio), c = big.getContext('2d'); if (big.width !== (b.width * D | 0)) { big.width = b.width * D; big.height = b.height * D; } const z = mv.z * D, k = z / MK, ox = big.width / 2 - (mv.x + 1000) * z, oy = big.height / 2 - (mv.y + 1000) * z, X = x => ox + (x + 1000) * z, Y = y => oy + (y + 1000) * z;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = MAPC.land; c.fillRect(0, 0, big.width, big.height); c.drawImage(mapC, ox, oy, mapC.width * k, mapC.height * k); c.lineJoin = 'round';
  for (const L of [...traffic.lines].reverse()) { c.setLineDash([9 * D, 7 * D]); c.strokeStyle = L.kind === 'zip' ? '#1d6a3a' : '#1d57b5'; c.lineWidth = 3 * D; c.beginPath(); for (let i = 0; i < L.r.K; i++) c[i ? 'lineTo' : 'moveTo'](X(L.r.X[i]), Y(L.r.Z[i])); c.closePath(); c.stroke(); c.setLineDash([]); for (const s of L.stops) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(s.px), Y(s.pz), 6 * D, 0, 6.3); c.fill(); c.stroke(); } }
  if (noSteps) for (const e of graph.edges) if (e.kind === 3) { const a = nodesXZ[e.a], b = nodesXZ[e.b], x = X((a[0] + b[0]) / 2), y = Y((a[1] + b[1]) / 2), r = 5 * D; c.strokeStyle = '#1B1716'; c.lineWidth = 3 * D; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); }
  if (st.route) { c.strokeStyle = '#C8102E'; c.lineWidth = 5 * D; c.beginPath(); st.route.coords.forEach((q, i) => { const p = W.toXZ(q); c[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); c.stroke(); }
  c.font = `700 ${13 * D}px "Atkinson Hyperlegible", sans-serif`; c.textAlign = 'center'; c.lineWidth = 4 * D; const put = [];
  for (const p of [...places.values()].sort((a, b) => (b.b.box[2] - b.b.box[0]) * (b.b.box[3] - b.b.box[1]) - (a.b.box[2] - a.b.box[0]) * (a.b.box[3] - a.b.box[1]))) { const x = X(p.b.c[0]), y = Y(-p.b.c[1]), w = c.measureText(p.short).width; if (put.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 4 && Math.abs(q[1] - y) < 17 * D)) continue; put.push([x, y, w]); c.strokeStyle = 'rgba(255,255,255,.92)'; c.strokeText(p.short, x, y + 4 * D); c.fillStyle = '#1B1716'; c.fillText(p.short, x, y + 4 * D); }
  for (const o of orbs?.all || []) { if (!o.m || o.indoor) continue; c.beginPath(); c.arc(X(o.X), Y(o.Z), 6 * D, 0, 6.3); c.fillStyle = '#0E6E78'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 * D; c.stroke(); }
  for (const b of blips) { const x = X(b.x), y = Y(b.z); c.beginPath(); c.arc(x, y, 12 * D, 0, 6.3); c.fillStyle = b.color; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5 * D; c.stroke(); c.fillStyle = b.ink || '#fff'; c.font = `800 ${16 * D}px "Big Shoulders Display", sans-serif`; c.fillText(b.icon, x, y + 5.5 * D); }
  if (mv.pin) { const x = X(mv.pin[0]), y = Y(mv.pin[1]); c.fillStyle = '#C8102E'; c.strokeStyle = '#fff'; c.lineWidth = 3 * D; c.beginPath(); c.arc(x, y - 22 * D, 11 * D, Math.PI * .85, Math.PI * .15); c.lineTo(x, y); c.closePath(); c.stroke(); c.fill(); }
  { const p = onMap(); c.translate(X(p.x), Y(p.z)); arrow(c, Math.PI - p.face, D); }
}
// one finger drags, two pinch about the point between them (pinch.js); the range is the same as the wheel's
let dragged = 0; pinch(big, { move: (dx, dy) => { if ((dragged += Math.abs(dx) + Math.abs(dy)) > 46) { dragged = 0; sound.ui('drag'); } mv.x -= dx / mv.z; mv.y -= dy / mv.z; drawMap(); },
  zoom: (k, cx, cy) => { const b = big.getBoundingClientRect(), ax = cx - b.left - b.width / 2, ay = cy - b.top - b.height / 2, wx = mv.x + ax / mv.z, wy = mv.y + ay / mv.z; mv.z = Math.min(5, Math.max(.3, mv.z * k)); mv.x = wx - ax / mv.z; mv.y = wy - ay / mv.z; if (k > 1 && backToPlan()) return; drawMap(); }, tap: e => mapTap(e) });
function mapTap(e) { const b = big.getBoundingClientRect(), x = mv.x + (e.clientX - b.left - b.width / 2) / mv.z, z = mv.y + (e.clientY - b.top - b.height / 2) / mv.z; { const o = orbs?.all.filter(o => o.m && !o.indoor).map(o => [Math.hypot(o.X - x, o.Z - z) * mv.z, o]).sort((a, b) => a[0] - b[0])[0]; if (o?.[0] < (touch ? 16 : 10)) { visit(o[1]); showMap(false); if (!st.playing) play(); return; } } let q = null, D = 22; for (const p of places.values()) { const d = W.at(x, z) === p.b ? 0 : W.edge(p.b, x, z); if (d < D) { D = d; q = p; } } if (body.classList.contains('picking')) { if (q && D < 1) goTo(q.id); else land(x, z); showMap(false); play(); return; } if (q && D < 6) { mv.pin = null; $('map-go').hidden = true; card(q); } else { mv.pin = [x, z]; $('card').hidden = true; $('map-go').hidden = false; } drawMap(); }
$('map-go').onclick = () => { const p = mv.pin; if (!p) return; land(...p); showMap(false); };
big.addEventListener('wheel', e => { e.preventDefault(); mv.z = Math.min(5, Math.max(.3, mv.z * Math.exp(-e.deltaY * .0012))); if (e.deltaY < 0 && backToPlan()) return; drawMap(); }, { passive: false });
// zoomed in on the building you are in: its floor plan again
function backToPlan() { const o = roomNow(); if (!o) return false; const p = onMap(), r = sheetOf(o).mid[2], b = big.getBoundingClientRect(); if (mv.z < Math.min(4.7, Math.min(b.width, b.height) / 2.3 / r) || Math.hypot(p.x - mv.x, p.z - mv.y) > r + 60) return false; showMap(false); wide(true); drawMini(); return true; }
const miniFingers = pinch($('mini'), { ok: () => !planMap.open, zoom: pinchMini, tap: e => miniTap(e) });
$('mini').onclick = e => { if (!miniFingers.eaten()) miniTap(e); };
function miniTap(e) { if (planMap.ate) { planMap.ate = false; return; } if (rooms?.now) { if (!planMap.open) wide(true); return; } const b = $('mini').getBoundingClientRect(), x = (e.clientX - b.left) / b.width * MS, y = (e.clientY - b.top) / b.height * MS, o = st.playing && dots.find(q => Math.hypot(q[0] - x, q[1] - y) < 13); if (o) visit(o[2]); else showMap(); }
$('b-map').onclick = () => showMap(); $('map-x').onclick = () => showMap(false); $('map-in').onclick = () => { mv.z = Math.min(5, mv.z * 1.4); if (!backToPlan()) drawMap(); }; $('map-out').onclick = () => { mv.z = Math.max(.3, mv.z / 1.4); drawMap(); };

// ── search ──
const q = $('q'), hits = $('hits'); let cur = 0;
function find() {
  const t = norm(q.value).split(/\s+/).filter(Boolean), L = [...places.values()].filter(p => p.access.length && t.every(w => p.hay.includes(w) || p.ref === w)).sort((a, b) => a.name.localeCompare(b.name));
  if (t.length) L.sort((a, b) => norm(b.name).startsWith(t[0]) - norm(a.name).startsWith(t[0]));
  const me0 = onMap(), o = roomNow(), own = o ? [...new Map((o.names || []).map(n => [`${n[4] || n[0]}`, n]))].map(([name, n]) => ({ name, n })).filter(r => t.every(w => norm(r.name).includes(w))) : [], floors = o && sheetOf(o).sheet.length > 1; if (own.length) hits.own = own;
  const inner = own.map((r, i) => `<button role="option" data-in="${i}" class="${i ? '' : 'on'}"><i>${icon('pin')}</i><b>${esc(r.name)}</b><span>${floors ? `Floor ${(r.n[3] || 0) + 1}` : 'Here'}</span></button>`).join('');
  cur = 0; hits.hidden = false; hits.innerHTML = (inner ? `<h4>In this building</h4>${inner}${L.length ? '<h4>On campus</h4>' : ''}` : '') + L.map((p, i) => `<button role="option" data-id="${esc(p.id)}" class="${i || inner ? '' : 'on'}"><i>${p.ref ? esc(p.ref) : icon('pin')}</i><b>${esc(p.name)}</b><span>${formatDist(Math.hypot(p.b.c[0] - me0.x, -p.b.c[1] - me0.z))}</span></button>`).join('') || inner || `<p>${t('No building matches. Rooms and people are in the 2D map search.')}</p>`;
}
q.oninput = q.onfocus = find;
q.onkeydown = e => { const L = [...hits.querySelectorAll('button')]; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); L[cur]?.classList.remove('on'); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % (L.length || 1); L[cur]?.classList.add('on'); L[cur]?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') L[cur]?.click(); if (e.key === 'Escape') shut(); e.stopPropagation(); };
const shut = () => { hits.hidden = true; q.value = ''; q.blur(); $('view').focus({ preventScroll: true }); };
hits.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.in) { const r = hits.own[+b.dataset.in], q = planMap.near(r.n[1], r.n[2], r.n[3] || 0); shut(); wide(false); if (q) { goInside(q.x, q.y, q.z); toast(r.name); } return; } if (b) { shut(); card(places.get(b.dataset.id)); } };

// groups of people talk among themselves, dancers have music
let beatT = 0, beatK = 0;
function listen(dt) {
  if (!ears) return; const P = st.p; ears.update(dt, P, crowd.U.filter(u => u.role === 'chat' || u.role === 'walk' || u.role === 'sit'), cam, innerWidth, innerHeight, !!talk || !st.playing || st.fly || st.photo || st.mode === 'bus' || st.mode === 'bike');
  crowd.noself = st.fly || st.mode === 'bus'; crowd.extra = game ? [...game.givers.filter(g => g.c).map(g => g.c.p.pos), ...(game.job?.p ? [game.job.p.p.pos] : [])] : []; if (active) crowd.extra.push(...active.peds, ...doings.peds);
  const D = [...crowd.U.filter(u => u.kind === 'dance' && u.role === 'chat').map(u => u.M[0].p.pos), ...(doings?.S || []).filter(s => s.on && /macarena|salsa|break|chicken/.test(s.k)), ...(me?.act === 'dance' ? [P] : []), ...(game?.job?.p?.p.idle === 'dance' ? [game.job.p.p.pos] : [])].map(p => [Math.hypot(p.x - P.x, p.z - P.z), p]).sort((a, b) => a[0] - b[0])[0]; beatT -= dt; if (D && D[0] < 26 && beatT <= 0) { beatT = Math.max(0, beatT + .27); const a = Math.atan2(D[1].x - P.x, D[1].z - P.z) - st.yaw; sound.play.beat((1 - D[0] / 26) ** 1.6, beatK++, D[0] < 1 ? 0 : -Math.sin(a) * .7); }
}
// ── menu and help ──
function journal(on = $('log').hidden) { if (on) { document.exitPointerLock?.(); wheel(false); closeTalk(); closeCard(); showMap(false); } game.open(on); $('b-log').setAttribute('aria-pressed', on); if (!on) $('view').focus({ preventScroll: true }); }
$('b-log').onclick = () => journal(); new MutationObserver(() => $('b-log').setAttribute('aria-pressed', !$('log').hidden)).observe($('log'), { attributes: true, attributeFilter: ['hidden'] });
// what holds the picture up, written down for ?debug and the Speed test only
let stalls = null; const spy = panel => import('./stalls.js').then(m => m.watch({ R, st, panel, cold: Q.has('cold'), where: () => { if (!st.playing) return 'start page'; const p = rooms?.now ? null : [...places.values()].sort((a, b) => W.edge(a.b, st.p.x, st.p.z) - W.edge(b.b, st.p.x, st.p.z))[0]; return `${rooms?.now ? `in ${rooms.now.id}` : p ? `near ${p.short}` : 'outdoors'}${orbs?.on ? ', in a photo' : st.fly ? ', flying' : st.v > .3 ? ', walking' : ''}`; }, people: Person.prototype, parts: () => ({ scene, rooms, 'the campus outside': outside, doorways: inside, 'photo balls': orbs, crowd, sky, traffic, benches: props, nature, life, scenes: doings, sport: active, 'sorting shapes': lighter, tracks, campus, game, 'the trees near you': W, 'flags and lamps': fixtures, shelters, 'sports fields': fields, planes, 'plant smoke': plant, 'Gladys City': gladysTown, lesson, 'talk you overhear': ears }) })).then(s => { tap = s.timed; return s; });
let trying = false; const speedTest = async () => { if (st.test || trying) return; trying = true; const s = stalls || await spy(false).catch(() => null), n = s?.list.length || 0; import('./check.js').then(m => m.check({ R, frame, st, top: prMax, size: `${VERSION}, ${low ? 'phone' : 'computer'} picture`, scale: v => { if (v) { pr = v; fit(); } return pr; }, busy: () => !!rooms && Object.keys(rooms.half).length > 0, stalls: () => s ? s.text(s.list.slice(n), 4) : '' })).catch(e => { st.test = false; alert(`Speed test stopped: ${e.message}`); }).finally(() => { trying = false; if (s && s !== stalls) { s.stop(); tap = null; } }); };
function menu(on = $('menu').hidden, page) {
  $('menu').hidden = !on; $('b-menu').setAttribute('aria-pressed', on); if (!on) { $('view').focus({ preventScroll: true }); return; } document.exitPointerLock?.(); wheel(false); const pick = (k, L, v) => `<div class="pick" data-k="${k}">${L.map(([a, b]) => `<button data-v="${a}" class="${a === v ? 'on' : ''}">${t(b)}</button>`).join('')}</div>`;
  $('menu-in').innerHTML = page === 'help' ? `<h2>${t('How to get around')}</h2><dl>${help().map(h => `<dt>${h[0].split(' ').map(k => `<kbd>${k}</kbd>`).join('')}</dt><dd>${h[1]}</dd>`).join('')}</dl><button data-go="teach" class="try">${t('Practise the controls')}</button><button class="pri" data-go="play">${t('Keep walking')}</button>`
    : `<h2>${t('Settings')}</h2><label>${t('Sound')}<input type="range" min="0" max="1" step=".05" value="${sound.volume()}" data-r="vol"></label><label>${t('Weather sounds')}<input type="range" min="0" max="1" step=".05" value="${sound.volume(undefined, 'wx')}" data-r="wx"></label><label>${t('Campus sounds')}<input type="range" min="0" max="1" step=".05" value="${sound.volume(undefined, 'amb')}" data-r="amb"></label><label>${t('Look speed')}<input type="range" min=".4" max="2.2" step=".1" value="${cfg.sens}" data-r="sens"></label><label>${t('People')}</label>${pick('crowd', [['none', 'None'], ['few', 'Few'], ['many', 'Many']], cfg.crowd)}<label>${t('Tell me about buildings nearby')}</label>${pick('tips', [['on', 'On'], ['off', 'Off']], cfg.tips)}<label>${t('Voices of people talking')}</label>${pick('voice', [['on', 'On'], ['off', 'Bubbles only']], cfg.voice)}<label>${t('Picture')}</label>${pick('q', [['auto', 'Automatic'], ['low', 'Low'], ['high', 'High']], cfg.q)}
    <div class="row"><button data-go="sunset">${icon('sunset')}${t('See the sunset')}</button><button data-go="help">${icon('help')}${t('Help')}</button><button data-go="who">${icon('person')}${t('Change person')}</button><button data-go="speed">${icon('gauge')}${t('Speed test')}</button><a href="index.html">${icon('map')}${t('2D map')}</a></div><button class="pri" data-go="play">${t('Keep walking')}</button><button class="ver" data-go="new"><b>${VERSION}</b> Test version. See what changed</button><button class="ver" data-go="credits">Credits and sources</button><p class="dev">Developed by Wenhao Yang</p><p class="dev osm">Streets and paths © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></p>`;
  if (page === 'new') $('menu-in').innerHTML = `<h2>What changed</h2><div class="vers">${VERSIONS.map(([v, d, L]) => `<section><h3>${v}<small>${d}</small></h3><ul>${L.map(s => `<li>${s}</li>`).join('')}</ul></section>`).join('')}</div><button class="pri" data-go="play">${t('Keep walking')}</button>`;
  $('menu-in').insertAdjacentHTML('afterbegin', '<button class="x" data-go="play" aria-label="Close">×</button>');
}
const more = (on = false) => { $('tools').classList.toggle('all', on); $('b-more').setAttribute('aria-expanded', on); }; $('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) more(b.id === 'b-more' && !$('tools').classList.contains('all')); });
$('menu').onclick = e => { if (e.target === $('menu')) return menu(false); const g = e.target.closest('[data-go]')?.dataset.go, v = e.target.closest('[data-v]'); if (g === 'play') menu(false); if (g === 'sunset') { menu(false); goScene('sunset'); } if (g === 'help' || g === 'new') menu(true, g); if (g === 'teach') { menu(false); teach(); } if (g === 'who') { menu(false); toGate(); } if (g === 'speed') { menu(false); speedTest(); } if (g === 'credits') { menu(false); import('./credits.js').then(m => m.open()); } if (v) { const k = v.parentNode.dataset.k, x = v.dataset.v; cfg[k] = x; keep(k, x); if (ears) ears.on = cfg.voice === 'on'; if (k === 'crowd') crowd.count = CROWD[x]; else if (k === 'q') { location.reload(); return; } menu(true); } };
$('menu').oninput = e => { const r = e.target.dataset.r; if (r === 'vol' || r === 'wx' || r === 'amb') { sound.start(); sound.volume(+e.target.value, r); } if (r === 'sens') { cfg.sens = +e.target.value; keep('sens', cfg.sens); } };
$('b-menu').onclick = () => menu();
function toGate() { if (st.fly) toggleFly(); if (st.mode !== 'foot') leave(); endFrisbee(); closeTalk(); closeCard(); st.playing = false; body.classList.remove('linked'); body.classList.add('gate'); $('gate').classList.remove('off'); }

// ── input ──
const view = $('view'); let drag = null, stickId = null, lookId = null, stick0, lastW = 0;
addEventListener('keydown', e => {
  if (!st.playing || e.target === q || e.ctrlKey || e.metaKey || e.altKey) return; if (orbs?.on) { orbs.key(e); return; } const D = /^Digit([1-9])$/.exec(e.code);
  if (e.code === 'Escape') { e.preventDefault(); if (st.photo) photoMode(false); else if (!$('map').hidden) showMap(false); else if (!$('menu').hidden) menu(false); else if (!$('log').hidden) journal(false); else if (talk) closeTalk(); else if (!$('wheel').hidden) wheel(false); else if (!$('card').hidden || !$('sky').hidden) { closeCard(); $('sky').hidden = true; $('b-sky').setAttribute('aria-pressed', false); } else menu(true); return; }
  if (!$('log').hidden) { if (e.code === 'KeyJ') journal(false); return; } if (!$('menu').hidden) return; if (!$('map').hidden) { if (e.code === 'KeyM') showMap(false); return; }
  if (D && !$('talk').hidden) { $('talk').opts[D[1] - 1]?.[1](); return; } if (D && !$('wheel').hidden) { doMove(D[1] - 1); return; }
  if (e.target !== view && (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter')) return;
  st.keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return;
  if (st.photo) { ({ KeyP: () => photoMode(false), Space: snap, Enter: snap, KeyQ: poseNext }[e.code] || (() => {}))(); return; }
  if (e.code === 'KeyW') { const n = performance.now(); if (st.on) st.on = false; else if (n - lastW < 320) { st.on = true; toast(t('Keep walking forward: press S to stop')); } lastW = n; } if (talk && /Key[WASD]/.test(e.code)) closeTalk();
  ({ KeyE: () => { if (!$('card').hidden) closeCard(); else if (act) act[1](); else card(seen); }, KeyF: toggleFly, KeyV: () => view3(), KeyM: () => showMap(true), KeyZ: zoomMini, Enter: () => lesson?.end(true), KeyT: () => $('b-sky').click(), KeyP: () => photoMode(true), KeyQ: () => wheel(), KeyJ: () => journal(), KeyH: () => menu(true, 'help'), KeyG: () => { if (fr) endFrisbee(); else endRoute(); }, KeyB: () => st.mode === 'bike' && sound.play.bell(), Slash: () => { e.preventDefault(); q.focus(); } }[e.code] || (() => {}))();
});
addEventListener('keyup', e => st.keys.delete(e.code)); addEventListener('blur', () => st.keys.clear()); addEventListener('pointerdown', () => sound.start(), { passive: true, capture: true });
// every button, slider and map drag answers with a small sound
document.addEventListener('click', e => { const b = e.target.closest?.('button, a, select, label'); if (!b || e.target.matches('input[type=range]')) return; const open = b.getAttribute('aria-pressed') === 'true' || b.id === 'explore' || b.id === 'go'; sound.ui(b.classList.contains('x') || b.id === 'ph-x' || b.id === 'trip-end' ? 'close' : b.id === 'b-log' || b.dataset.go === 'help' || b.dataset.go === 'new' || b.dataset.j === 'next' ? 'page' : b.hasAttribute('aria-pressed') ? open ? 'open' : 'close' : b.classList.contains('pri') || b.id === 'explore' ? 'go' : 'tap'); });
document.addEventListener('input', e => { if (e.target.type === 'range') { const r = e.target; sound.ui('tick', (r.value - r.min) / (r.max - r.min || 1)); } else if (e.target.type === 'search' || e.target.type === 'text') sound.ui('key'); }, true);
document.addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.target.closest?.('button'); if (b && b !== hov) sound.ui('hover'); hov = b; }, { passive: true });
// push the stick well past its rim and let go: the run goes on by itself until the left thumb comes down again
let ready = false; function lock(on) { st.lock = on; const s = $('stick'); s.classList.toggle('locked', on); if (on) { s.firstElementChild.style.transform = 'translate(0,-34px)'; if (!keep('lock-seen')) { keep('lock-seen', 1); toast('Running by itself. Touch the left side to stop'); } } else if (stickId === null) s.style.display = 'none'; }
const turn = (dx, dy, k) => { k *= cfg.sens; st.lastTurn = 0; st.yaw -= dx * k; st.pitch = Math.min(1.35, Math.max(-1.45, st.pitch - dy * k)); };
view.addEventListener('pointerdown', e => {
  view.focus({ preventScroll: true }); hits.hidden = true; wheel(false); if (!st.playing) return;
  try { view.setPointerCapture(e.pointerId); } catch { /* pointer lock is on */ }
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && stickId === null) { lock(false); stickId = e.pointerId; stick0 = [e.clientX, e.clientY]; const s = $('stick'); s.style.display = 'block'; s.style.left = `${e.clientX - 55}px`; s.style.top = `${e.clientY - 55}px`; s.firstElementChild.style.transform = ''; return; }
  if (lookId === null) { lookId = e.pointerId; drag = { x: e.clientX, y: e.clientY, m: 0 }; view.classList.add('held'); }
});
view.addEventListener('pointermove', e => {
  if (e.pointerId === stickId) { let x = (e.clientX - stick0[0]) / 50, y = (e.clientY - stick0[1]) / 50; const m = Math.hypot(x, y); ready = y < -1.9 && Math.abs(x) < -y * .8; $('stick').classList.toggle('far', m > .97 && y < -.5); $('stick').classList.toggle('ready', ready); if (m > 1) { x /= m; y /= m; } st.stick = [x, y]; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }
  else if (document.pointerLockElement === view) turn(e.movementX, e.movementY, .0022);
  else if (e.pointerId === lookId) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); turn(dx, dy, e.pointerType === 'mouse' ? .0032 : .0052); }
});
const lift = e => { if (e.pointerId === stickId) { stickId = null; st.stick = [0, 0]; $('stick').classList.remove('far', 'ready'); if (ready && e.type === 'pointerup') lock(true); else $('stick').style.display = 'none'; ready = false; } if (e.pointerId === lookId) { if (e.type === 'pointerup' && drag.m < 4 && e.pointerType === 'mouse' && document.pointerLockElement !== view && !st.photo) view.requestPointerLock?.()?.catch?.(() => {}); lookId = null; drag = null; view.classList.remove('held'); } };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift); fingers(() => st.playing);
view.addEventListener('wheel', e => { const k = Math.exp(e.deltaY * .0011); if (st.photo) { st.photo.fov = Math.min(95, Math.max(12, st.photo.fov * k)); $('ph-zoom').value = 107 - st.photo.fov; } else if (st.fly) st.alt = Math.min(420, Math.max(22, st.alt * k)); else { st.zoom = Math.min(11, Math.max(1.4, st.zoom * k)); if (!st.third && e.deltaY > 0) view3(true); else if (st.third && st.zoom < 1.45 && e.deltaY < 0) { view3(false); st.zoom = 2.2; } } }, { passive: true });
$('b-names').onclick = () => { st.names = !st.names; $('b-names').setAttribute('aria-pressed', st.names); };
$('b-fly').onclick = toggleFly; $('b-view').onclick = () => view3(); $('b-moves').onclick = () => wheel(); $('b-run').onclick = () => { st.sprint = !st.sprint; $('b-run').setAttribute('aria-pressed', st.sprint); }; $('b-jump').onclick = () => { st.keys.add('Space'); setTimeout(() => st.keys.delete('Space'), 120); };
$('sky').addEventListener('click', e => { if (e.target.closest('.x')) $('b-sky').click(); }); $('b-sky').onclick = () => { const h = $('sky').hidden = !$('sky').hidden; $('b-sky').setAttribute('aria-pressed', !h); };

// ── photo mode ──
let shot = false; const snap = () => { shot = true; sound.play.shutter(); body.classList.add('flash'); setTimeout(() => body.classList.remove('flash'), 160); };
let poseI = 0; const poseNext = () => { const m = MOVES[poseI++ % 6]; me.do(m[0], 999); };
function photoMode(on) { closeCard(); wheel(false); closeTalk(); if (on && !st.photo) { st.photo = { p: cam.position.clone(), fov: cam.fov, was: st.third }; if (!st.third && st.mode !== 'bus') { st.photo.p.add(new THREE.Vector3(Math.sin(st.yaw) * 3, .3, Math.cos(st.yaw) * 3)); } document.exitPointerLock?.(); $('ph-zoom').value = 107 - cam.fov; } else if (!on && st.photo) { st.photo = null; me.act = null; fit(); } body.classList.toggle('photo', !!st.photo); $('photo-bar').hidden = !st.photo; }
$('b-photo').onclick = () => photoMode(true); $('ph-shot').onclick = snap; $('ph-pose').onclick = poseNext; $('ph-x').onclick = () => photoMode(false); $('ph-zoom').oninput = e => { if (st.photo) st.photo.fov = 107 - e.target.value; };
function photoMove(dt) { const c = st.photo, v = (K('ShiftLeft') ? 12 : 3.2) * dt, f = K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') - st.stick[1], s = K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + st.stick[0], u = K('KeyR', 'KeyE') - K('KeyC', 'KeyF'), h = Math.cos(st.pitch); c.p.x += (-Math.sin(st.yaw) * f * h + Math.cos(st.yaw) * s) * v; c.p.z += (-Math.cos(st.yaw) * f * h - Math.sin(st.yaw) * s) * v; c.p.y += (u + Math.sin(st.pitch) * f) * v; c.p.y = Math.max(W.stand(c.p.x, c.p.z) + .25, c.p.y); cam.position.copy(c.p); if (Math.abs(cam.fov - c.fov) > .01) { cam.fov = c.fov; cam.updateProjectionMatrix(); } }
function save() { shot = false; game?.event('photo', cam); view.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `lamar-campus-${Date.now()}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(t('Photo saved to your downloads')); }, 'image/jpeg', .93); }
document.addEventListener('visibilitychange', () => { last = 0; });

// ── camera ──
const head = new THREE.Vector3(), CALM = matchMedia('(prefers-reduced-motion: reduce)');
// how much of the height is free above the row of people, so that the chosen one stands on top of it from head to foot
let freeAt = 0, freeH = 1, freeT = 0;      // the part of the screen the start page leaves open: from freeT down to freeH
function gateFree() { const n = performance.now(); if (n - freeAt > 300) { freeAt = n; const t = document.querySelector('.pick-who').getBoundingClientRect(); freeH = t.height ? Math.min(1, Math.max(.24, t.top / innerHeight)) : 1; const h = document.querySelector('#gate .dev').getBoundingClientRect(); freeT = h.height && h.bottom < t.top && innerWidth <= 760 && innerHeight > 520 ? h.bottom / innerHeight : 0; } return freeH; }
// how far the camera can go back from here before a wall, the ground, a post or a limb of a tree comes between
function clear(hx, hy, hz, yaw, pit, want, side = 0) {
  const cp = Math.cos(pit), sx = Math.sin(yaw) * cp, sy = -Math.sin(pit), sz = Math.cos(yaw) * cp, X = hx + Math.cos(yaw) * side, Z = hz - Math.sin(yaw) * side, T = rooms?.now || !W.tree ? null : W.tree.about(X, Z, want + 9);
  for (let s = .3; s <= want + .25; s += .15) { const x = X + sx * s, y = hy + sy * s, z = Z + sz * s, b = W.at(x, z, .12), o = W.solid.hit(x, z, .1), g = W.stand(x, z); if ((b && !b.open && y < b.g + b.top + .4 && !openPad(W, x, -z)) || y < g + .22 || (o && (o.r > .2 || s > want - .6) && (o.y0 === undefined ? y < g + (o.h || 9) : y > o.y0 && y < o.y1)) || (T?.length && W.tree.inWood(T, x, y, z))) return Math.max(0, s - .25); }
  return want;
}
function camera(dt, time) {
  if (cam.view?.enabled && (st.playing || !freeT)) { cam.clearViewOffset(); fit(); }
  if (!st.playing) { posing(dt);     // start page: the chosen person, beside the panel
    const a = st.yaw + Math.sin(time * .25) * .14, wide = innerWidth > 820 || cam.aspect > 1.4, T = 2 * Math.tan(cam.fov * Math.PI / 360), free = gateFree();
    // on a phone like a portrait: from six metres, level, with a long lens. Close up with a wide one the head grows and the legs shrink
    if (freeT) { const Y = st.p.y + .95, d = Math.max(3, clear(st.p.x, Y, st.p.z, a, 0, 6)), H = 1.9 / (free - freeT - .07), f = Math.atan(H / 2 / d) * 360 / Math.PI; if (Math.abs(cam.fov - f) > .05) cam.fov += (f - cam.fov) * (Math.abs(cam.fov - f) > 20 ? 1 : Math.min(1, dt * 4)); cam.position.set(st.p.x + Math.sin(a) * d, Math.max(Y, W.stand(st.p.x + Math.sin(a) * d, st.p.z + Math.cos(a) * d) + .3), st.p.z + Math.cos(a) * d); cam.rotation.set(0, a, 0); cam.setViewOffset(innerWidth, innerHeight, 0, (.5 - (freeT + free) / 2) * innerHeight, innerWidth, innerHeight); st.face = a; return; }
    const d = Math.max(3.9, 1.85 / T / (free - .08)), mid = Math.min(.5, free - .03 - .925 / T / d); cam.position.set(st.p.x + Math.sin(a) * d, st.p.y + 1.35, st.p.z + Math.cos(a) * d); const hf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); cam.rotation.set(-Math.atan((.5 - mid) * T) - Math.atan(.43 / d), a + (wide ? Math.atan(Math.tan(hf) * .44) : 0), 0); st.face = a; return;
  }
  if (st.photo) { photoMove(dt); cam.rotation.set(st.pitch, st.yaw, 0); return; }
  if (st.fly) { const y = W.stand(st.p.x, st.p.z) + st.alt; st.fy = st.fy === undefined ? y : st.fy + (y - st.fy) * Math.min(1, dt * 5); cam.position.set(st.p.x, st.fy, st.p.z); cam.rotation.set(st.pitch, st.yaw, 0); return; } st.fy = undefined;
  if (st.pass) { const q = st.pass, i = !!rooms.now; cam.position.copy(q.cam); if (i) cam.position.applyMatrix4(q.inv); cam.rotation.set(q.pit, q.yaw - (i ? q.turn : 0), 0); return; }
  const bus = st.mode === 'bus', h = bus ? st.third ? 2.4 : 2.0 : st.mode === 'sit' ? EYE + ((st.seat.b ? 1.2 : .72) - EYE) * st.seat.e : st.mode === 'bike' ? 1.62 : EYE; st.h = st.h === undefined ? h : st.h + (h - st.h) * Math.min(1, dt * (st.mode === 'sit' ? 16 : 6)); head.set(st.p.x, st.p.y + st.h, st.p.z); if (bus && !st.third) { const a = st.face; const f = st.ride.hl - (st.ride.kind === 'zip' ? 2.9 : 3.4); head.x += Math.sin(a) * f; head.z += Math.cos(a) * f; }
  const want = (st.third ? bus ? Math.max(11, st.zoom * 2.4) : st.zoom : 0) * (1 + .16 * (st.kick || 0)); let d = want, pit = st.pitch;
  // under a roof the camera comes down until it sees along beneath it
  if (want > 0) { let up = 1, on = false; const r = -Math.sin(st.pitch), X = Math.sin(st.yaw), Z = Math.cos(st.yaw); if (r > 0) for (let s = 0, b = head.y; s <= want + .6; s += .3) { const y = head.y + r * s, h = W.lid(head.x + X * s, head.z + Z * s, head.y); on = h !== null && (on || b < h); if (on) up = Math.min(up, Math.max(-.05, (h - .22 - head.y) / Math.max(s, .3))); b = y; } st.up = st.up === undefined ? up : st.up + (up - st.up) * Math.min(1, dt * (up < st.up ? 14 : 3)); if (r > st.up) pit = -Math.asin(Math.max(-1, Math.min(1, st.up))); }
  const cp = Math.cos(pit), sx = Math.sin(st.yaw) * cp, sy = -Math.sin(pit), sz = Math.cos(st.yaw) * cp, side = st.third && !bus ? Math.min(.42, want * .11) : 0, ox = Math.cos(st.yaw) * side, oz = -Math.sin(st.yaw) * side;
  if (d > 0) d = clear(head.x, head.y, head.z, st.yaw, pit, want, side);
  st.dist += (d - st.dist) * Math.min(1, d < st.dist ? st.mode === 'sit' ? dt * 9 : 1 : dt * 5); const s = st.dist; // speed is felt: a wider view, the camera hanging back and lower, a light sway in step
  const calm = CALM.matches ? .3 : 1, fast = st.mode === 'foot' || st.mode === 'bike' ? Math.max(0, Math.min(1, (st.v - 2.3) / (st.mode === 'bike' ? 6.4 : 4.4))) : 0; st.kick = (st.kick || 0) + (fast - (st.kick || 0)) * Math.min(1, dt * (fast > (st.kick || 0) ? 3.2 : 4.5)); const k = st.kick * calm, step = st.bob * 2.3, on = st.mode === 'foot' && !st.air ? k : 0;
  cam.position.set(head.x + ox * Math.min(1, s) + sx * s, head.y + sy * s + (st.third ? .04 - .10 * k + Math.abs(Math.sin(step)) * .030 * on : Math.sin(st.bob * 4.4) * (.014 + .030 * on)), head.z + oz * Math.min(1, s) + sz * s); cam.rotation.set(pit, st.yaw, Math.sin(step) * .006 * on + Math.max(-.022, Math.min(.022, (st.turn || 0) * .012)) * k);
  st.turn = (st.turn || 0) + ((Math.atan2(Math.sin(st.yaw - (st.yaw0 ?? st.yaw)), Math.cos(st.yaw - (st.yaw0 ?? st.yaw))) / Math.max(dt, .004)) - (st.turn || 0)) * Math.min(1, dt * 5); st.yaw0 = st.yaw; const fv = (innerWidth < innerHeight ? 74 : 60) + 11 * k; if (Math.abs(cam.fov - fv) > .03) { cam.fov = fv; cam.updateProjectionMatrix(); }
}

// ── frame ──
function walkers() { const L = crowd.L.filter(c => !c.off).map(c => c.p); if (st.playing && st.mode === 'foot' && !st.fly && !rooms?.now && !st.air) L.push(me); return L; }
let last = 0, tick = 0, dbgV = null, voiceN = 0;
let near = { trees: 0, flag: null, litter: 0, perch: [] }, heard = -9;
// where a bird about to sing sits (sound.js sing1), 6–70 m off, the far ones likelier: a tree near you (tree), else a flock on the ground you can see, else a lawn
function perch(tree, x, z) {
  const T = W.trees, P = near.perch, ground = W.height(x, z) + 1.6, at = (px, pz, y, kind) => ({ x: px, z: pz, up: y - ground, kind });
  if (tree && P.length) { const i = P[Math.random() * P.length | 0]; return at(T[5 * i], T[5 * i + 2], T[5 * i + 1] + T[5 * i + 3] * (.55 + .35 * Math.random()), 'tree'); }
  const F = (nature?.G || []).filter(f => { const d = !f.high && f.on ? Math.hypot(f.x - x, f.z - z) : 0; return d > 6 && d < 70; });
  if (F.length) { const f = F[Math.random() * F.length | 0]; return at(f.x, f.z, W.height(f.x, f.z) + .2, f.dove ? 'dove' : 'open'); }
  for (let k = 0; k < 20; k++) { const d = 6 + 64 * Math.sqrt(Math.random()), a = Math.random() * 6.283, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (W.grassAt(px, pz) || k === 19) return at(px, pz, W.height(px, pz) + .2, 'open'); }
}
function hear(time, dt) {              // what the ears need to know about this spot
  const p = st.p, y = W.u.season.value;
  if (time - heard > .4) { heard = time; let n = 0; const T = W.trees, P = near.perch; P.length = 0; for (let i = 0; i < W.nt; i++) { const d = Math.hypot(T[5 * i] - p.x, T[5 * i + 2] - p.z); if (d < 26) n += 1 - d / 26; if (d > 6 && d < 70 && T[5 * i + 3] > 2) P.push(i); } near.trees = Math.min(1, n * .45) * (1 - .3 * Math.max(0, 1 - Math.abs(y - 3))); let f = null; for (const q of fixtures.poles) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 60 && (!f || d < f[0])) f = [d, ((q.x - p.x) * Math.cos(st.yaw) - (q.z - p.z) * Math.sin(st.yaw)) / (d + 3)]; } near.flag = f; near.litter = W.grassAt(p.x, p.z) ? Math.min(1, n * .5) * Math.max(0, 1 - Math.abs(y - 2.6) / .9) : 0; }
  const ears = [...traffic.cars, ...traffic.lines].map(c => { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1; return { id: c.eid ||= ++voiceN, d, pan: (dx * Math.cos(st.yaw) - dz * Math.sin(st.yaw)) / (d + 4), v: c.v, acc: (c.v - (c.vl ?? c.v)) / Math.max(dt, .008), closing: -(dx * (c.ux || 0) + dz * (c.uz || 0)) / d * c.v, kind: c.kind, wet: W.u.wet.value, inside: st.ride === c && st.mode === 'bus', c }; }).filter(e => e.d < 75).sort((a, b) => a.d - b.d).slice(0, 5); for (const c of [...traffic.cars, ...traffic.lines]) c.vl = c.v; sound.motors(ears); sound.planes(...planes.ears(cam));
  const rd = Math.min(1, [...traffic.cars, ...traffic.lines].reduce((s, c) => s + c.v / (60 + (c.x - p.x) ** 2 + (c.z - p.z) ** 2), 0) * 1.6), S = sky.cur;
  sound.update(time, dt, { rain: S.rain, snow: W.u.snow.value, wet: W.u.wet.value, wind: sky.speed || S.wind, gust: sky.gNow * S.gust, under: !!W.under(p.x, p.z, p.y + 2), inside: st.mode === 'bus', grass: W.grassAt(p.x, p.z), litter: near.litter, trees: near.trees, hour: W.hour, night: W.u.night.value, season: y, act: nature.act ?? 0, road: rd, flag: near.flag, mode: st.mode, speed: st.v, moved: st.moved, fly: st.fly, people: crowd.L, ear: [p.x, p.z, st.yaw], perch, talk: !!talk });
}
function hearIn(time, dt) { const S = sky.cur; sound.motors([]); sound.planes(); sound.update(time, dt, { rain: S.rain, snow: 0, wet: 0, wind: S.wind, gust: 0, under: true, inside: true, grass: false, litter: 0, trees: 0, hour: W.hour, night: 0, season: 3, act: 0, road: 0, flag: null, mode: st.mode, speed: st.v, moved: st.moved, fly: false, people: rooms.now?.people, ear: [st.p.x, st.p.z, st.yaw, st.p.y], room: rooms.now?.id, talk: !!talk }); }
// the campus goes on while you look at it from inside
function alive(time, dt, P, c) {
  W.weather = sky.name; W.placeTrees(P.x, P.z); lighter.update(P, 0); props.update(time, dt, P, W.u.wet.value); nature.update(time, dt, P); life.update(time, dt, P, R.domElement.height); fixtures.update(time); crowd.noself = true; crowd.update(time, dt, P, tick, false, c); crowd.noself = false; traffic.update(dt, P, false);
  sky.update(time, c.position, c); W.u.hour.value = W.hour; planes.update(dt, c.position, sky); campus.update(time, dt, c.position); inView(c, sky.sun, sky.ext, low);
}
// a piece of the work for one picture, by name for the record of stops; nothing but a call when nobody keeps one
let tap = null; function step(name, f, ...a) { return tap ? tap(name, f, null, a) : f(...a); }
function frame(ms) {
  const time = ms / 1000, real = last ? time - last : .016, dt = Math.max(0, Math.min(.05, real)); last = time; tick++; st.lastTurn = (st.lastTurn || 0) + dt; st.moved = 0;
  if (orbs?.frame(dt)) { sound.rest(); return; }      // inside a photo the campus rests, and so do its sounds
  step('trying out shaders', warm.turn); step('going through a door', waiting); step('drawing up the floor plan', planTurn);
  const stop = !$('menu').hidden || !$('map').hidden || !$('log').hidden || !!orbs?.on; if (st.playing) { if (st.pass) { if (!stop) step('going through a door', passing, dt); } else if (!stop && !st.photo && !talk) { if (join?.on) { st.yaw += (K('ArrowLeft') - K('ArrowRight')) * 1.7 * dt; join.move(dt); } else step('walking', move, dt); } else st.v = 0; pace(real); }
  me.pos.copy(st.p); me.yaw = st.face; if (st.pass) { const q = st.pass, i = me.root.parent !== scene; me.pos.copy(q.P); if (i) me.pos.applyMatrix4(q.inv); me.yaw = q.face - (i ? q.turn : 0); } me.speed = (st.mode === 'foot' || st.seat?.ph === 'go') && st.v > .1 ? st.v : 0; if (join?.on && (rooms?.now || st.pass || st.fly || st.mode !== 'foot' || !st.playing)) join.stop(); if (join?.on && join.pose) { me.pose = me.last = join.pose; me.clock = join.clock(); } else if (st.mode === 'foot') me.pose = fr && fr.who !== 'mate' && !fr.fly && fr.who !== 'lost' ? 'disc' : null; me.lookAt = talk ? talk.p.pos : fr?.fly ? fr.m.position : join?.V?.lookAt || null; crowd.speed = st.playing && !st.fly && st.mode !== 'bus' ? st.v : 0; if (st.v > .4 && me.act && me.actD < 900 && me.act !== 'throw' && me.act !== 'catch') me.act = null; if (me.has === 'phone' && me.act !== 'selfie') me.hold(null); me.careful = !st.air; if (st.mode === 'foot' && (st.air || st.dip)) Object.assign(me.hop ||= {}, { air: st.air, dip: st.dip > 0, vy: st.vy }); else if (me.hop) me.hop.air = me.hop.dip = false; me.flat = !!st.pass || st.mode !== 'foot'; if (st.mode !== 'bus') me.update(dt);
  step('camera', camera, dt, time); for (const L of traffic?.lines || []) L.inside.visible = st.mode === 'bus' && !st.third && L === st.ride; me.root.visible = st.mode !== 'bus' && !st.fly && (!!st.photo || !st.playing || st.dist > .75);
  if (dbgV) { const [x, y, h, yaw, pitch] = dbgV; st.p.set(x, W.stand(x, -y), -y); cam.position.set(x, W.stand(x, -y) + h, -y); cam.rotation.set(pitch * Math.PI / 180, -yaw * Math.PI / 180, 0); me.root.visible = false; }
  if (orbs) { orbs.lens(); if (orbs.side) me.root.visible = false; orbs.update(time, dt, st.p, rooms.now, st.playing && st.mode === 'foot' && !stop && !st.fly && !st.photo && !st.pass && !st.auto && !talk && !fr && !join?.on && !game.job && !(game.touring >= 0)); }
  sky.look(rooms?.now);
  if (rooms?.now) { const o = rooms.now; step('names and signs', doorSign); R.shadowMap.autoUpdate = true; step('clock and season', clockwork, dt); o.dull = (o.dull ?? 0) + ((/clear|high|partly/.test(sky.name) ? 0 : 1) - (o.dull ?? 0)) * Math.min(1, dt); o.update(time, dt, st.p, W.u.night.value); game.update(time, dt, st.p, cam); cam.updateMatrixWorld(); ears.update(dt, st.p, o.groups || [], cam, innerWidth, innerHeight, !!talk || !st.playing); if (st.playing) { step('sound', hearIn, time, dt); if (tick % 4 === 0) step('small map', drawMini); if (tick % 8 === 0) step('what is near', look); } const draw = () => { footShade(W, cam, !!post); const seen = outside.draw(rooms, o, cam, (P, c) => alive(time, dt, P, c)); R.autoClear = !seen; if (seen) R.clearDepth(); R.render(o.scene, cam); R.autoClear = true; }; if (post) post.render(W.u.night.value, null, W, cam.position, draw); else draw(); orbs?.over(); if (shot) save(); return; }
  cam.updateMatrixWorld(); if (rooms) step('names and signs', doorSign); cam.getWorldDirection(dir); cam.dx = dir.x; cam.dz = dir.z; const P = st.photo ? cam.position : st.p, wet = W.u.wet.value;
  step('clock and season', clockwork, dt); W.weather = sky.name; W.placeTrees(P.x, P.z); props.update(time, dt, P, wet); step('clock and season', turnYear, dt); nature.update(time, dt, P); life.update(time, dt, P, R.domElement.height); fixtures.update(time); shelters.update(); fields.glowing(cam.position); active?.update(time, dt, st.p, cam); doings?.update(time, dt, st.p, cam); crowd.update(time, dt, st.p, tick, time - (st.t0 ??= time) < 12, cam); traffic.update(dt, st.p, st.playing && st.mode !== 'bus' && !st.fly, cam); if (fr) playFrisbee(dt);
  sky.update(time, cam.position, cam); if (st.playing) step('sound', hear, time, dt);
  W.u.hour.value = W.hour; planes.update(dt, cam.position, sky); plant.update(dt, cam.position.x, cam.position.z, R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360))); gladysTown.update(dt, W.u.night.value); game?.update(time, dt, st.p, cam); step('sound', listen, dt); campus.update(time, dt, cam.position);
  tracks.update(time, P, walkers()); lighter.update(P, st.fly || st.photo || dbgV ? cam.position.y - W.height(cam.position.x, cam.position.z) : 0); R.shadowMap.autoUpdate = true;
  if (inside) { inside.me = me.id; inside.guest = me; inside.ball = orbs?.sample; inside.ask = knock?.d; inside.lean = low && !!thrift && !inside.via; inside.reach = !low || inside.via ? 75 : thrift || frail ? 12 : 24; inside.from = frail ? 24 : 75; inside.draw(time, dt, cam, W.u.night.value, /clear|high|partly/.test(sky.name) ? 0 : 1, low); }
  footShade(W, cam, !!post); step('what is in view', inView, cam, sky.sun, sky.ext, low); if (post) post.render(W.u.night.value, sky, W, cam.position); else { if (low) { R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = tick % (thrift > 1 ? 4 : 2) === 0 || !!dbgV; } R.render(scene, cam); } orbs?.over(); if (shot) save();
  if (!st.playing || st.photo) return; if (tick % 3 === 0) step('names and signs', names); if (tick % 8 === 0) step('what is near', look); if (tick % 20 === 0) step('what is near', nearby, time); lesson?.update(dt, st, !$('wheel').hidden || (me.act && me.act !== 'cheer')); if (tick % 4 === 0) step('small map', drawMini); if (tick % 12 === 0) step('the route', trip);
}
if (Q.has('see')) import('./showme.js').then(m => m.showme({ st, get W() { return W; }, get doings() { return doings; }, get crowd() { return crowd; }, get sky() { return sky; }, setTime }));
if (Q.has('debug')) window.dbg = { st, get stalls() { return stalls; }, get graph() { return graph; }, get crossings() { return crossings; }, get shelters() { return shelters; }, get active() { return active; }, get doings() { return doings; }, get join() { return join; }, goIn, goOut, visit, sheetOf, get orbs() { return orbs; }, get lighter() { return lighter; }, get tracks() { return tracks; }, get rooms() { return rooms; }, get gladys() { return gladysTown; }, get game() { return game; }, get hear() { return ears; }, get talk() { return talk; }, scene: goScene, sound, get planes() { return planes; }, get bridges() { return bridges; }, get fields() { return fields; }, get campus() { return campus; }, blips, get streets() { return streets; }, get places() { return places; }, get panel() { return panel; }, slide, free, blocked: no, land, card, startRoute, endRoute, get tip() { return tip; }, get W() { return W; }, get sky() { return sky; }, get R() { return R; }, get me() { return me; }, get crowd() { return crowd; }, get props() { return props; }, get nature() { return nature; }, get life() { return life; }, get fixtures() { return fixtures; }, get traffic() { return traffic; }, get post() { return post; }, get fr() { return fr; }, get act() { return act; }, get cam() { return cam; }, goTo, setTime, season, frame, frisbee, showMap, menu, move, photoMode, doMove, choose, run(s, d = .033) { let x = last * 1000; st.test = true; for (let i = 0; i < s / d; i++) frame(x += d * 1000); st.test = false; }, see(...v) { dbgV = v.length ? v : null; for (let i = 0; i < 3; i++) frame(last * 1000 + 16); return R.info.render.triangles; } };
boot().catch(e => {
  console.error(e); if (/WebGL/i.test(e.message)) { window.can3d = false; import('./still.js'); return; }
  window.lost();
});
