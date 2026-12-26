// A material that serves two kinds of things, or two scenes with different lamps, has its program looked up again at every change from
// one to the other. Here each kind gets a material of its own, so that a program, once found, stays.
import * as THREE from 'three';

// a copy that also keeps what was changed in the shader
export const twin = m => { const c = m.clone(); for (const k of ['onBeforeCompile', 'customProgramCacheKey']) if (Object.hasOwn(m, k)) c[k] = m[k]; return c; };
// for the shadows of single things that do not bend; people keep the one three.js brings along
export const flat = new THREE.MeshDepthMaterial(), rows = new THREE.MeshDepthMaterial();
// Glass seen from both sides is drawn in two passes, back and front, and three.js turns its one material round for each. Two materials
// in the same order give the same picture.
export function bothSides(o, made = new Map()) {
  const m = o.material, g = o.geometry; let L = made.get(m); if (!L) made.set(m, L = [THREE.BackSide, THREE.FrontSide].map(side => Object.assign(twin(m), { side }))); if (!g.groups.length) { g.addGroup(0, Infinity, 0); g.addGroup(0, Infinity, 1); } o.material = L; return L;
}
const turned = o => o.isMesh && !Array.isArray(o.material) && o.material.transparent && o.material.side === THREE.DoubleSide && !o.material.forceSinglePass && !o.geometry.groups.length && !o.castShadow;
// all the glass of a room, once it is built and lit
export function panes(scene) { const made = new Map(), L = []; scene.traverse(o => { if (turned(o)) L.push(o); }); for (const o of L) bothSides(o, made); }
