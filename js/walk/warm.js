// Everything the graphics chip needs is handed over before you start to walk: programs are built side by side while the loading
// screen is up, pictures go over one at a time, and rooms are put together behind the start page. Left to the moment something first
// comes into view, each of these stops the picture for a while.
import * as THREE from 'three';
import { cut } from './inview.js'; import { samples } from './scenes.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), most = (p, ms) => Promise.race([p.catch(() => {}), wait(ms)]);
const eye = new THREE.PerspectiveCamera(); let R = null, line = Promise.resolve();
export const use = r => { R = r; };
// pictures, one per frame; resolves when the last of them is over
export function feed(list) { if (!R) return line; for (const t of list) line = line.then(async () => { const im = t.image; await im?.decode?.().catch(() => {}); if (t.image) R.initTexture(t); await wait(12); }).catch(() => {}); return line; }
export const maps = s => { const L = new Set(); s.traverse(o => { for (const m of [o.material].flat()) for (const k of ['map', 'normalMap', 'roughnessMap', 'alphaMap', 'emissiveMap']) if (m?.[k]?.image) L.add(m[k]); }); return [...L]; };

// builds the programs for what the visitor sees: straight to the screen, or into a picture that is worked on afterwards, which takes other ones
let deep = null; function made(...a) { const was = R.getRenderTarget(); R.setRenderTarget(deep); try { return R.compileAsync(...a); } finally { R.setRenderTarget(was); } }
// the campus itself: programs first, then one picture with everything in it, seen or not, so that shapes and shadows are over as well
export async function campus(scene, cam, lighter, first, draw, off) {
  deep = off ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null; await most(made(scene, cam), 6000); first(); const sets = new Set([...(lighter.E || []), ...lighter.S.map(s => s.o)]);
  const extra = samples(); scene.add(...extra); const undo = all(scene, sets), hide = unhide(scene); cut.all = true; try { draw(); } finally { cut.all = false; hide(); undo(); scene.remove(...extra); lighter.at = null; }
}
// What waits out of sight, like the small plane, the dogs and the hawk, is shown for that one picture: a program that is only built still
// stops the picture when it is first used. Groups with a lamp in them stay hidden, as every program counts the lamps.
function unhide(scene) { const L = []; scene.traverse(o => { if (o.visible || o.isLight) return; let lamp = false; o.traverse(q => { if (q.isLight) lamp = true; }); if (!lamp) L.push(o); }); for (const o of L) o.visible = true; return () => { for (const o of L) o.visible = false; }; }
// everything in the scene is drawn for once; gives back the way to undo it
function all(scene, sets) {
  const back = [];
  scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return; const { frustumCulled, count } = o, mask = o.layers.mask; if (!mask && !sets?.has(o)) return; back.push(() => { o.frustumCulled = frustumCulled; o.layers.mask = mask; if (o.isInstancedMesh) o.count = count; }); o.frustumCulled = false; o.layers.enable(0); if (o.isInstancedMesh && !count) o.count = 1; });
  return () => { for (const f of back) f(); };
}
// somebody new: hidden until the programs for the clothes and what is carried are there
export async function person(p, scene) { if (R) await most(made(p.root || p, eye, scene), 12000); }
// The first use of a program stops the page: 20 to 40 ms on a Mac, several times that on a phone, even when the browser has called it
// done. A room has forty of them. So they go one by one, with a picture of the campus in between: built, asked for its variables, then
// drawn with, a dot in the corner. Nothing of a room is shown before its last program is through.
const known = new WeakSet(), LONG = 15000; let turns = [];
// work that has to be done just before a picture is drawn, because it draws to the screen itself; the frame calls turn()
export function turn() { turns.shift()?.(); }
const inTurn = f => new Promise(ok => { const go = () => { clearTimeout(late); try { f(); } finally { ok(); } }, late = setTimeout(() => { turns = turns.filter(q => q !== go); ok(); }, 1500); turns.push(go); });      // no picture is drawn: then it is left out
const meshes = s => { const L = []; s.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.geometry) L.push(o); }); return L; };
// the programs for these things in this scene, for the target to; gives back which programs each of them needs
async function build(L, scene, cam, to, left) {
  const need = new Map(); let t = performance.now();
  for (const o of L) {
    if (left()) return need; const was = R.getRenderTarget(); R.setRenderTarget(to); try { R.compile(o, cam, scene); } finally { R.setRenderTarget(was); }
    need.set(o, [o.material].flat().map(m => R.properties.get(m).currentProgram)); const P = R.info.programs.filter(p => !known.has(p));
    for (const p of P) { known.add(p); const end = performance.now() + LONG; while (!p.isReady() && performance.now() < end) await wait(10); p.getUniforms(); await wait(16); t = performance.now(); }
    if (performance.now() - t > 4) { await wait(8); t = performance.now(); }
  }
  return need;
}
// draws them, one new program or a megabyte of shapes at a time. used: what has been drawn with already
async function draw(L, need, scene, cam, to, used, left) {
  const shade = o => o.castShadow && to ? `shadow ${!!o.isSkinnedMesh} ${!!o.isInstancedMesh} ${[o.material].flat().map(m => `${m.alphaTest > 0} ${m.side}`)}` : null, parts = [], suns = to ? scene.children.filter(q => q.isDirectionalLight) : []; let now = null, bytes = 0;
  for (const o of L) {
    const K = [...need.get(o) || [], shade(o)].filter(k => k && !used.has(k)); let b = 0; if (!used.has(o.geometry)) { used.add(o.geometry); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) b += a?.array?.byteLength || 0; } if (!K.length && !b) continue; for (const k of K) used.add(k);
    if (!now || K.length || bytes + b > 1e6) { parts.push(now = new Set()); bytes = 0; } now.add(o); bytes += b;
  }
  for (const part of parts) {
    if (left()) return;
    const dot = () => {
      const back = meshes(scene).map(o => [o, o.layers.mask, o.frustumCulled, o.count]), auto = R.autoClear, was = R.getRenderTarget(); for (const [o] of back) if (part.has(o)) { o.frustumCulled = false; o.layers.enable(0); if (o.isInstancedMesh && !o.count) o.count = 1; } else o.layers.disableAll(); for (const s of suns) s.shadow.needsUpdate = true;
      try { R.setRenderTarget(to); if (to) { to.scissor.set(0, 0, 1, 1); to.scissorTest = true; } else { R.setScissor(0, 0, 1, 1); R.setScissorTest(true); } R.render(scene, cam); } finally { if (!to) R.setScissorTest(false); R.setRenderTarget(was); R.autoClear = auto; for (const [o, m, f, n] of back) { o.layers.mask = m; o.frustumCulled = f; if (o.isInstancedMesh) o.count = n; } }
    };
    if (to) dot(); else await inTurn(dot); await wait(16);
  }
  for (const s of suns) s.shadow.needsUpdate = true;
}
// a small scene of its own that is drawn straight to the screen, such as the photo you step into
export async function small(scene, cam) { if (!R) return; const L = meshes(scene), left = () => false; await draw(L, await build(L, scene, cam, null, left), scene, cam, null, new Set(), left); }
// a room: once for the picture behind the glass (then it is ready), once for being inside (then it is through)
export function room(o, rt, guest, ball) {
  return o.warm ||= (async () => {
    const cam = new THREE.PerspectiveCamera(), left = () => !!o.left, used = new Set(); await most(o.casting || line, 5000); await feed(maps(o.scene)); const L = meshes(o.scene);
    await draw(L, await build(L, o.scene, cam, rt, left), o.scene, cam, rt, used, left); o.ready = true;
    const G = [guest?.root || guest, ball].flatMap(g => g ? meshes(g) : []), need = await build([...L, ...G], o.scene, cam, deep, left); await draw(L, need, o.scene, cam, deep, used, left); o.through = true;
  })().catch(() => { o.ready = o.through = true; });
}
