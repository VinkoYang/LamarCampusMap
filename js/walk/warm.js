// Everything the graphics chip needs is handed over before you start to walk: programs are built side by side while the loading
// screen is up, pictures go over one at a time, and rooms are put together behind the start page. Left to the moment something first
// comes into view, each of these stops the picture for a while.
import * as THREE from 'three';
import { cut } from './inview.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), most = (p, ms) => Promise.race([p.catch(() => {}), wait(ms)]);
const eye = new THREE.PerspectiveCamera(); let R = null, line = Promise.resolve();
export const use = r => { R = r; };
// pictures, one per frame; resolves when the last of them is over
export function feed(list) { if (!R) return line; for (const t of list) line = line.then(async () => { const im = t.image; await im?.decode?.().catch(() => {}); if (t.image) R.initTexture(t); await wait(12); }).catch(() => {}); return line; }
const maps = s => { const L = new Set(); s.traverse(o => { for (const m of [o.material].flat()) for (const k of ['map', 'normalMap', 'roughnessMap', 'alphaMap', 'emissiveMap']) if (m?.[k]?.image) L.add(m[k]); }); return [...L]; };

// builds the programs for what the visitor sees: straight to the screen, or into a picture that is worked on afterwards, which takes other ones
let deep = null; function made(...a) { const was = R.getRenderTarget(); R.setRenderTarget(deep); try { return R.compileAsync(...a); } finally { R.setRenderTarget(was); } }
// the campus itself: programs first, then one picture with everything in it, seen or not, so that shapes and shadows are over as well
export async function campus(scene, cam, lighter, first, draw, off) {
  deep = off ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null; await most(made(scene, cam), 6000); first(); const sets = new Set([...(lighter.E || []), ...lighter.S.map(s => s.o)]);
  const undo = all(scene, sets); cut.all = true; try { draw(); } finally { cut.all = false; undo(); lighter.at = null; }
}
// everything in the scene is drawn for once; gives back the way to undo it
function all(scene, sets) {
  const back = [];
  scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine) return; const { frustumCulled, count } = o, mask = o.layers.mask; if (!mask && !sets?.has(o)) return; back.push(() => { o.frustumCulled = frustumCulled; o.layers.mask = mask; if (o.isInstancedMesh) o.count = count; }); o.frustumCulled = false; o.layers.enable(0); if (o.isInstancedMesh && !count) o.count = 1; });
  return () => { for (const f of back) f(); };
}
// somebody new: hidden until the programs for the clothes and what is carried are there
export async function person(p, scene) { if (R) await most(made(p.root || p, eye, scene), 2500); }
// a room: once for the picture behind the glass, once for being inside
export function room(o, rt, guest) {
  return o.warm ||= (async () => {
    const cam = new THREE.PerspectiveCamera(); await most(o.casting || line, 5000); await feed(maps(o.scene));
    R.setRenderTarget(rt); let p; try { p = R.compileAsync(o.scene, cam); } finally { R.setRenderTarget(null); } await most(p, 4000); await most(made(o.scene, cam), 4000); if (guest) await person(guest, o.scene);
    const suns = o.scene.children.filter(q => q.isDirectionalLight); for (const s of suns) s.shadow.needsUpdate = true;
    const undo = all(o.scene), auto = R.autoClear; try { R.setRenderTarget(rt); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; R.render(o.scene, cam); } finally { R.setRenderTarget(null); R.autoClear = auto; undo(); } o.ready = true;
  })().catch(() => { o.ready = true; });
}
