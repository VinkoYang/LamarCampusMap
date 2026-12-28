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
export async function person(p, scene) { if (R) await most(made(p.root || p, eye, scene), 2500); }
// three materials a frame, a dot on the screen each: the first use of a program takes a millisecond or two, and a room has thirty of them
async function few(scene, cam, rt) {
  const L = [], seen = new Set(); scene.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; L.push(o); });
  const one = L.filter(o => { const m = [o.material].flat(), k = m.some(q => !seen.has(q.customProgramCacheKey() + q.type + !!q.map + q.side + q.transparent + o.isSkinnedMesh + o.isInstancedMesh)); for (const q of m) seen.add(q.customProgramCacheKey() + q.type + !!q.map + q.side + q.transparent + o.isSkinnedMesh + o.isInstancedMesh); return k; });
  for (let i = 0; i < one.length; i += 3) {
    const now = new Set(one.slice(i, i + 3)), back = L.map(o => [o, o.layers.mask, o.frustumCulled]), auto = R.autoClear, to = R.getRenderTarget(); for (const o of L) if (now.has(o)) { o.frustumCulled = false; o.layers.enable(0); } else o.layers.disableAll();
    try { R.setRenderTarget(rt); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; R.render(scene, cam); } finally { R.setRenderTarget(to); R.autoClear = auto; for (const [o, m, f] of back) { o.layers.mask = m; o.frustumCulled = f; } } await wait(16);
  }
}
// a room: once for the picture behind the glass, once for being inside
export function room(o, rt, guest) {
  return o.warm ||= (async () => {
    const cam = new THREE.PerspectiveCamera(); await most(o.casting || line, 5000); await feed(maps(o.scene));
    R.setRenderTarget(rt); let p; try { p = R.compileAsync(o.scene, cam); } finally { R.setRenderTarget(null); } await most(p, 4000); await most(made(o.scene, cam), 4000); if (guest) await person(guest, o.scene);
    const suns = o.scene.children.filter(q => q.isDirectionalLight); for (const s of suns) s.shadow.needsUpdate = true;
    await few(o.scene, cam, rt); for (const s of suns) s.shadow.needsUpdate = true;
    const undo = all(o.scene), auto = R.autoClear; try { R.setRenderTarget(rt); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; R.render(o.scene, cam); } finally { R.setRenderTarget(null); R.autoClear = auto; undo(); } o.ready = true;
  })().catch(() => { o.ready = true; });
}
