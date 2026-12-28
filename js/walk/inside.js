// The rooms seen from the street. While you are near a building you can enter, its room is drawn from your place into a picture, and
// the glass of the facade and the open doorways show that picture. Also here: the open doors themselves, and the light inside the rooms.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js'; import { room as warm } from './warm.js'; import { LOBBIES } from './lobbies.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), inv = new THREE.Matrix4(), N = 24, FAR = 75, DARK = '#26282a';
// what the facade shader and the doorways read. uInV: from the world to the picture, as it was when the picture was drawn
export const peek = { uInT: { value: null }, uInD: { value: null }, uInK: { value: 0 }, uInM: { value: new THREE.Matrix4() }, uInP: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uInQ: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uInN: { value: 0 }, uInZ: { value: new THREE.Vector2(.12, 7000) }, uInB: { value: 1 }, uInR: { value: new THREE.Vector2(1, 1) }, uInV: { value: new THREE.Matrix4() }, uLob: { value: null }, uLobK: { value: 0 }, uEx: { value: 1 } };

// two leaves (or one of boards) swung out of an opening w wide; z = 0 is the wall, +z the street
export function leaves(k, glass, at, ry, { w = 1.9, h = 2.3, wood = null } = {}) {
  const C = Math.cos(ry), S = Math.sin(ry), P = (u, d) => [at[0] + C * u + S * d, at[2] - S * u + C * d], put = (u, y, d, W, H, D, col, r = 0) => { const p = P(u, d); k.box(p[0], at[1] + y, p[1], W, H, D, col, 0, ry + r); }, col = wood ? '#e6dfcd' : DARK, lines = [];
  for (const s of [-1, 1]) put(s * (w / 2 + .05), h / 2, .03, .1, h + .1, .16, col); put(0, h + .05, .03, w + .2, .12, .16, col);
  for (const s of wood ? [-1] : [-1, 1]) {
    const L = wood ? w : w / 2, t = s * 1.72, dx = -s * Math.cos(t), dz = Math.abs(Math.sin(t)), x0 = s * w / 2, mid = f => [x0 + dx * L * f, .06 + dz * L * f], r = Math.atan2(-dz, dx);
    const q = (f, y, W, H, D, col) => { const m = mid(f); put(m[0], y, m[1], W, H, D, col, r); };
    if (wood) { q(.5, h / 2, L, h - .06, .05, wood); for (const y of [.4, h - .45]) q(.5, y, L - .1, .12, .08, '#3f2c1e'); q(.9, 1.02, .05, .05, .16, '#c8a24a'); }
    else { for (const f of [.045, .955]) q(f, h / 2, .08, h - .04, .05, '#3a3c3f'); q(.5, .12, L, .2, .05, '#3a3c3f'); q(.5, h - .08, L, .12, .05, '#3a3c3f'); q(.86, 1.05, .04, .5, .14, '#d5d8db'); const m = mid(.5), p = P(...m), o = new THREE.Mesh(new THREE.PlaneGeometry(L - .12, h - .3), PANE); o.position.set(p[0], at[1] + h / 2 + .03, p[1]); o.rotation.y = ry + r; glass.push(o); }
    const p0 = P(x0, .06), m = mid(1), p1 = P(...m); lines.push([p0[0], p0[1], p1[0], p1[1]]);
  }
  return lines;
}
const PANE = new THREE.MeshStandardMaterial({ color: '#cfe2e8', transparent: true, opacity: .16, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
// the same doors for a room, left out while the room is seen from the street
export function roomLeaves(R, x, z, ry, o) { const k = new Kit(), g = []; leaves(k, g, [x, 0, z], ry, o); const G = new THREE.Group(); G.add(new THREE.Mesh(k.geometry(), kitMaterial({ u: { night: { value: 0 }, snow: { value: 0 } } })), ...g); R.scene.add(G); (R.hide ||= []).push(G); }

// from the opening in the room's wall to the one in the facade, which stands a little further out: floor, sides, ceiling, and the open leaves at the far end
export function passage(R, d, color) {
  const e = d.way, inw = inv.copy(R.m).invert(), h = d.hit, f = new THREE.Vector3(h.x, 0, h.z).applyMatrix4(inw), n = new THREE.Vector3(h.nx, 0, h.nz).transformDirection(inw), o = [-Math.sin(e.face), -Math.cos(e.face)], w = .95, T = 2.4, A = [[e.x + o[1] * w, e.z - o[0] * w], [e.x - o[1] * w, e.z + o[0] * w]], B = [[f.x + n.z * w, f.z - n.x * w], [f.x - n.z * w, f.z + n.x * w]], P = [], I = [], q = (a, b, c, d) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, v = (p, y) => [p[0], y, p[1]];
  const mesh = c => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.splice(0), 3)); g.setIndex(I.splice(0)); g.computeVertexNormals(); R.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide }))); };
  for (const i of [0, 1]) q(v(A[i], 0), v(B[i], 0), v(B[i], T), v(A[i], T)); q(v(A[0], T), v(A[1], T), v(B[1], T), v(B[0], T)); mesh(color); q(v(A[0], .003), v(A[1], .003), v(B[1], .003), v(B[0], .003)); mesh('#8d8f8e'); roomLeaves(R, f.x, f.z, Math.atan2(n.x, n.z));
}

// An open doorway. Three things may be in it, one over the other: warm light, the small picture of this lobby that was taken once by
// tools/shoot_lobbies.mjs, and the room itself while it is drawn. The small picture hangs DEEP metres behind the door, so it moves as you walk by.
export const DEEP = 3.5, TALL = 4.04, WIDE = 5.05, EYE = 1.6;
// A door whose room is not drawn lets light out instead (uSeed.w): worked out from where you stand, no picture. Lighter at the top, a soft patch of light
// further in, a strip of it on the floor, and a faint gleam on the frame that wanders as you walk. uSeed: where the patch is, how wide, how light. No clock in it, so it cannot flicker.
const HOLE = { vertexShader: `uniform mat4 uInV; varying vec2 vQ; varying vec3 vP, vD; varying vec4 vS; void main(){ vQ = uv; vP = position; vD = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vS = uInV * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform sampler2D uInT, uLob; uniform vec4 uTile, uSeed; uniform vec2 uHalf; uniform float uInB, uLobK, uMid, on, uNight, uEx; varying vec2 vQ; varying vec3 vP, vD; varying vec4 vS;
  float bell(float x){ return exp(-x * x); }
  vec3 glow(){ vec2 r = vD.xy / max(.3, -vD.z), q = vP.xy + r * 2.6; float y = vP.y + uHalf.y, up = smoothstep(-.1, 2. * uHalf.y, y + r.y * .5), core = bell((q.x - uSeed.x) / uSeed.y) * bell((q.y - .35) / 1.5);
    float l = .50 + .16 * up + .34 * core, z = r.y < -.001 ? y / -r.y : 60., f = exp(-z * .22), s = bell((vP.x + r.x * z - uSeed.x * .7) / (.22 + .05 * z)); float fl = l * .70 + .22 * s; l = mix(l, fl, f);
    float e = uHalf.x - abs(vP.x), g = bell((vP.y - .25 - r.x * sign(vP.x) * 1.1) / .5) * smoothstep(.12, .02, e); l += .07 * g;
    vec3 day = mix(vec3(1., .80, .56), vec3(1., .93, .80), smoothstep(.45, 1., l)), eve = mix(vec3(1., .60, .24), vec3(1., .80, .48), smoothstep(.45, 1., l)); return mix(day, eve * 1.12, uNight) * l * l * uSeed.z / uEx; }
  void main(){ vec3 c = mix(vec3(.40, .34, .26), vec3(.42, .33, .22), uNight * .8) * (.6 + .5 * vQ.y);
    if (uSeed.w > .5) c = glow();
    else if (uTile.z > 0.) { vec2 q = vP.xy + vD.xy * (float(${DEEP}) / max(.25, -vD.z)); q = clamp(.5 + vec2(q.x, q.y - uMid) / vec2(${WIDE}, ${TALL}), .01, .99); c = mix(c, texture2D(uLob, uTile.xy + q * uTile.zw).rgb * uInB, uLobK); }
    if (on > .001) { vec4 t = texture2D(uInT, vS.xy / vS.w * .5 + .5); c = mix(c, t.rgb * uInB, on * t.a); } gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` };
const GLOW = ['mary-john-gray-library'];      // the buildings whose doors let light out; the others still have their picture
// every door a little different, and always the same: from its name
function seed(d) { let h = 2166136261; for (const c of `${d.id} ${d.n || ''}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const f = k => { h = Math.imul(h ^ h >>> 15, 2246822519 + k); return ((h ^ h >>> 13) >>> 0) / 4294967296; }; return new THREE.Vector4((f(1) - .5) * 1.5, .6 + .5 * f(2), .59, GLOW.includes(d.id) ? 1 : 0); }

// where the picture of a building is on the sheet
function tile(id) { const i = LOBBIES.ids.indexOf(id), { across: A, down: D } = LOBBIES; return i < 0 ? new THREE.Vector4() : new THREE.Vector4(i % A / A, 1 - (Math.floor(i / A) + 1) / D, 1 / A, 1 / D); }

export class Inside {
  constructor(R, W, rooms) { this.R = R; this.w = W; this.rooms = rooms; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.group = new THREE.Group(); W.group.add(this.group); this.doors = []; this.n = 0; this.size = new THREE.Vector2(); this.far = V().set(0, -4, 0); }
  // the sheet of small pictures; called once the campus is up, so that nobody waits for it
  lobbies() { new THREE.TextureLoader().load('img/walk/lobbies.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; peek.uLob.value = t; peek.uLobK.value = 1; }); }
  // an open door for a way in. m: room → world; e: the way out in the room { x, z, face }
  open(d, m, e, wood) {
    const W = this.w; const walls = W.group.userData.walls || (this.walls ||= W.group.children.find(o => o.isMesh && o.geometry.attributes.wl));      // in pieces by the time a late building asks
    a.set(e.x, 1.2, e.z).applyMatrix4(m); c.set(-Math.sin(e.face), 0, -Math.cos(e.face)).transformDirection(m);
    // where the facade stands: the last wall within three metres on the way out
    const ray = new THREE.Raycaster(a, c, 0, 9), hits = () => { const H = d.at ? [] : ray.intersectObject(walls, false), near = H.filter(h => h.distance < 3.6); return near[near.length - 1] || H[0]; }; let H = hits();
    if (H) { const f = H.face.normal.clone(); f.y = 0; f.normalize(); if (f.dot(c) < 0) f.negate(); if (f.dot(c) < .97) { c.copy(f); H = hits() || H; } else c.copy(f); } d.way = e; b.copy(d.at || (H ? H.point : a.clone().addScaledVector(c, 1))); const y = d.y ?? Math.max(W.stand(b.x + c.x * .8, b.z + c.z * .8), W.height(b.x, b.z)), ry = Math.atan2(c.x, c.z), o = wood ? { w: 1.15, h: 2.24, wood } : { w: 1.9, h: 2.3 };
    d.hit = { x: b.x, z: b.z, nx: c.x, nz: c.z }; d.x = b.x + c.x * 1.7; d.z = b.z + c.z * 1.7;
    const k = new Kit(), g = [], L = leaves(k, g, [b.x + c.x * .03, y, b.z + c.z * .03], ry, o); for (const l of L) W.solid.line(...l, .05, y - 1, y + 2);
    if (!wood && [-1, 0, 1].some(s => W.grassAt(b.x + c.x * 1.4 + c.z * s, b.z + c.z * 1.4 - c.x * s))) k.box(b.x + c.x * 1.1, y - .03, b.z + c.z * 1.1, 3.2, .12, 2.2, '#b9b5a9', 0, ry);      // a slab where the door would open on grass
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.ShaderMaterial({ ...HOLE, uniforms: { ...peek, on: { value: 0 }, uNight: W.u.night, uTile: { value: tile(d.id) }, uMid: { value: EYE - o.h / 2 }, uSeed: { value: seed(d) }, uHalf: { value: new THREE.Vector2(o.w / 2, o.h / 2) } } })); hole.position.set(b.x + c.x * .03, y + o.h / 2, b.z + c.z * .03); hole.rotation.y = ry; d.hole = hole;
    const s = new THREE.Mesh(k.geometry(), kitMaterial(W)); s.castShadow = s.receiveShadow = true; this.group.add(s, hole, ...g); this.doors.push(d); if (!wood) this.path(d);
  }
  // a paved way from the door to the nearest pavement, where the map has grass in front of it
  path(d) {
    const W = this.w, h = d.hit, P = (f, s) => [h.x + h.nx * f + h.nz * s, h.z + h.nz * f - h.nx * s]; if (!W.grassAt(...P(2.4, 0)) && !W.grassAt(...P(1.4, 0))) return; let best = null;
    for (let i = -14; i <= 14; i++) { const t = i * .1, ux = h.nx * Math.cos(t) + h.nz * Math.sin(t), uz = h.nz * Math.cos(t) - h.nx * Math.sin(t), [x0, z0] = P(1.6, 0); let bad = 0; for (let l = .4; l < 45; l += .4) { const x = x0 + ux * l, z = z0 + uz * l; if (W.at(x, z, 1)) break; if (W.solid.hit(x, z, .9)) bad += 1; const c = l * (1 + Math.abs(t) * .25) + bad * 4; if (best && c > best.c) break; if (!W.grassAt(x, z) && !W.grassAt(x + ux * .9, z + uz * .9)) { best = { c, x0, z0, ux, uz, l: l + .9 }; break; } } }
    if (!best) return; const { x0, z0, ux, uz, l } = best, p = [], n = [], I = [], w = 1.05, N = Math.ceil(l / .5); for (let i = 0; i <= N; i++) for (const s of [-1, 0, 1]) { const x = x0 + ux * l * i / N + uz * w * s, z = z0 + uz * l * i / N - ux * w * s; p.push(x, W.height(x, z) + .035, z); n.push(0, 1, 0); if (i && s < 1) { const k = (i - 1) * 3 + s + 1; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(I); const m = new THREE.Mesh(g, this.stone ||= W.snowy ? (() => { const q = new THREE.MeshStandardMaterial({ color: '#b3afa4', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); W.snowy(q); return q; })() : null); m.receiveShadow = true; this.group.add(m); W.pave(u => [[x0 + ux * u, -(z0 + uz * u)], 1], l); d.path = l;
  }
  // the door you walk into, if any
  into(P, ux, uz) { for (const d of this.doors) { const h = d.hit, x = P.x - h.x, z = P.z - h.z, f = x * h.nx + z * h.nz; if (f > -.6 && f < .78 && Math.abs(x * h.nz - z * h.nx) < .8 && ux * h.nx + uz * h.nz < -.6) return d; } return null; }
  // Draws the closest room, if one is near and in view. lean: a phone that falls behind gets the doorway only, in a smaller picture, every third time
  draw(time, dt, cam, night, dull, low) {
    let best = null, D = this.from ?? FAR; for (const d of this.doors) { const l = Math.hypot(d.x - cam.position.x, d.hole.position.y - cam.position.y, d.z - cam.position.z); if (l < D) { D = l; best = d; } } if (this.via) { best = this.via; D = 1; }      // somebody walks through this one now
    // a phone keeps one building, and changes over only when another is clearly closer: between two of them it would build for ever
    else if (low) { const k = d => d.key || d.id, had = Object.keys(this.rooms.made)[0] || Object.keys(this.rooms.half)[0]; if (had && (!best || k(best) !== had)) { let e = null, E = D + (best ? 8 : 15); for (const d of this.doors) if (k(d) === had) { const l = Math.hypot(d.x - cam.position.x, d.hole.position.y - cam.position.y, d.z - cam.position.z); if (l < E) { E = l; e = d; } } if (e) { best = e; D = E; } } }
    // On a phone one doorway shows the room, the closest, from twelve metres on; on a computer all of the building do. Before another one takes
    // over, the room in the last one has faded out: the picture only fits the door it was drawn for.
    const far = d => Math.hypot(d.x - cam.position.x, d.hole.position.y - cam.position.y, d.z - cam.position.z), same = (p, q) => low ? p === q : p.id === q.id, on = d => d.hole.material.uniforms.on, cur = this.cur; let out = false;
    if (!this.via && cur && !(best && same(cur, best))) { const l = far(cur); if (low && best && cur.id === best.id && l < D + .3) { best = cur; D = l; } else if (on(cur).value > .01) { best = cur; D = l; out = true; } } this.cur = best; if (low && !this.via) this.rooms.keep(best && (best.key || best.id));
    const u = peek.uInK; let show = false, ready = false; peek.uEx.value = this.R.toneMappingExposure;
    if (best && (this.via || this.rooms.ahead(best, 4))) { const o = this.rooms.build(best, this.me); this.n++; if (!o.warm) warm(o, this.target(low), this.guest); ready = o.ready || !!this.via; if (ready && D < (this.reach ?? FAR)) { this.gone = (this.gone || 0) + dt; const now = `${best.id} ${this.lean ? best.n : ''}`; if (this.lean && this.n % 3 !== 1 && this.of === now && this.saw) show = true; else { show = this.saw = this.shot(o, best, cam, time, this.gone, night, dull, low); this.gone = 0; this.of = now; } } else this.of = null; } else this.of = null;
    if (this.last !== best?.id) { u.value = 0; this.last = best?.id; } const R0 = this.reach || FAR, near = Math.max(0, Math.min(1, (R0 - D) / (R0 < 40 ? 6 : 12))), k = Math.max(0, Math.min(1, (11.5 - D) / 5.5)), to = !show || out ? 0 : low && !this.via ? k * k * (3 - 2 * k) : near;
    u.value = show ? Math.min(near, u.value + dt * 2.5) : 0; const was = best ? on(best).value : 0, now = this.via ? +show : !show ? 0 : was + Math.max(-dt * 1.5, Math.min(dt * 1.5, to - was)); for (const d of this.doors) on(d).value = best && same(d, best) ? now : 0;
  }
  // the picture the rooms are drawn into, as large as the screen asks for
  target(low) {
    this.R.getDrawingBufferSize(this.size); const k = this.lean ? .3 : low ? .5 : .7, w = Math.max(2, this.size.x * k | 0), h = Math.max(2, this.size.y * k | 0);
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: low ? 0 : 2, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); peek.uInT.value = this.rt.texture; peek.uInD.value = this.rt.depthTexture; } if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); return this.rt;
  }
  shot(o, d, cam, time, dt, night, dull, low) {
    const R = this.R, c2 = this.cam, m = o.m; if (!m) return false; c2.projectionMatrix.copy(cam.projectionMatrix); c2.projectionMatrixInverse.copy(cam.projectionMatrixInverse); inv.copy(m).invert(); c2.matrix.multiplyMatrices(inv, cam.matrixWorld); c2.matrixWorld.copy(c2.matrix); c2.matrixWorldAutoUpdate = false; c2.matrixWorldInverse.copy(c2.matrixWorld).invert(); a.setFromMatrixPosition(c2.matrixWorld);
    // panes that face you, and the part of the screen they take
    let n = 0, x0 = 1, y0 = 1, x1 = -1, y1 = -1; const vp = this.vp ||= new THREE.Matrix4(); vp.multiplyMatrices(c2.projectionMatrix, c2.matrixWorldInverse);
    if (!this.lean) for (const g of o.glass) { if ((a.x - g.x) * g.nx + (a.z - g.z) * g.nz < .2 || n >= N) continue; const h = g.h || 2.6; let near = false, X0 = 1, Y0 = 1, X1 = -1, Y1 = -1; for (const s of [-1, 1]) for (const v of [-1, 1]) for (const f of [0, 5]) { b.set(g.x + g.nz * s * (g.w / 2 + .5) + g.nx * f, g.y + v * h, g.z - g.nx * s * (g.w / 2 + .5) + g.nz * f); const e = vp.elements, w = e[3] * b.x + e[7] * b.y + e[11] * b.z + e[15]; if (w < .1) { near = true; continue; } b.applyMatrix4(vp); X0 = Math.min(X0, b.x); X1 = Math.max(X1, b.x); Y0 = Math.min(Y0, b.y); Y1 = Math.max(Y1, b.y); }
      if (near) { X0 = Y0 = -1; X1 = Y1 = 1; } if (X1 <= -1 || X0 >= 1 || Y1 <= -1 || Y0 >= 1) continue; x0 = Math.min(x0, X0); x1 = Math.max(x1, X1); y0 = Math.min(y0, Y0); y1 = Math.max(y1, Y1); peek.uInP.value[n].set(g.x, g.z, g.nx, g.nz); peek.uInQ.value[n++].set(g.w / 2 + .5, g.y, h); }
    // the doorway alone, when that is all there is to draw or the door has no glass beside it
    if ((!n || low) && !this.via) { const g = d.hole.geometry.parameters, e = vp.elements; let near = false; b.copy(cam.position); d.hole.worldToLocal(b); if (b.z < 0) { if (!n) return false; } else { let X0 = 1, Y0 = 1, X1 = -1, Y1 = -1; for (const s of [-1, 1]) for (const v of [-1, 1]) { b.set(s * g.width / 2, v * g.height / 2, 0); d.hole.localToWorld(b).applyMatrix4(inv); if (e[3] * b.x + e[7] * b.y + e[11] * b.z + e[15] < .1) { near = true; continue; } b.applyMatrix4(vp); X0 = Math.min(X0, b.x); X1 = Math.max(X1, b.x); Y0 = Math.min(Y0, b.y); Y1 = Math.max(Y1, b.y); } if (near) { X0 = Y0 = -1; X1 = Y1 = 1; } if (X1 <= -1 || X0 >= 1 || Y1 <= -1 || Y0 >= 1) { if (!n) return false; } else { x0 = Math.min(x0, X0); x1 = Math.max(x1, X1); y0 = Math.min(y0, Y0); y1 = Math.max(y1, Y1); } } }
    if (this.via) { x0 = y0 = -1; x1 = y1 = 1; } peek.uInN.value = n; peek.uInM.value.copy(inv); peek.uInB.value = .8 + .25 * night; R.getDrawingBufferSize(this.size); peek.uInR.value.copy(this.size); peek.uInV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const { width: w, height: h } = this.target(low);
    const X = Math.max(0, Math.floor((Math.max(-1, x0) + 1) / 2 * w) - 2), Y = Math.max(0, Math.floor((Math.max(-1, y0) + 1) / 2 * h) - 2); this.rt.scissor.set(X, Y, Math.min(w - X, Math.ceil((Math.min(1, x1) + 1) / 2 * w) - X + 2), Math.min(h - Y, Math.ceil((Math.min(1, y1) + 1) / 2 * h) - Y + 2)); this.rt.scissorTest = true;
    // the room lives on: its people walk, and the lamps throw their shadows round the point you look at
    o.dull = dull; const bx = o.box; this.far.set(Math.max(bx[0], Math.min(bx[2], a.x)), -4, Math.max(bx[1], Math.min(bx[3], a.z))); o.update(time, dt, this.far, night); const every = this.n % (low ? 30 : 8) === 1; for (const s of o.suns ||= o.scene.children.filter(q => q.isDirectionalLight)) { s.shadow.autoUpdate = false; if (every) s.shadow.needsUpdate = true; }
    const bg = o.scene.background, hid = o.hide || [], auto = R.autoClear, col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(); o.scene.background = null; for (const q of hid) q.visible = false; R.setClearColor(0, 0); R.autoClear = true; R.setRenderTarget(this.rt); R.render(o.scene, c2); R.setRenderTarget(null); R.setClearColor(col, al); R.autoClear = auto; for (const q of hid) q.visible = true; o.scene.background = bg; return true;
  }
}
// for the facade shader: the picture behind the glass, where a pane of the room lies behind this spot and nothing stands right at the glass
export const PEEK_GLSL = `uniform sampler2D uInT; uniform highp sampler2D uInD; uniform float uInK, uInB; uniform mat4 uInM; uniform vec4 uInP[${N}]; uniform vec3 uInQ[${N}]; uniform int uInN; uniform vec2 uInR, uInZ;
  vec4 peekIn(vec3 wp, float dist){ if (uInK < .01) return vec4(0.); vec3 q = (uInM * vec4(wp, 1.)).xyz; float ok = 0.;
    for (int i = 0; i < ${N}; i++) { if (i >= uInN) break; vec4 p = uInP[i]; vec3 s = uInQ[i]; vec2 d = q.xz - p.xy; float f = dot(d, p.zw); if (f > -1.2 && f < 5.5 && abs(d.x * p.w - d.y * p.z) < s.x && abs(q.y - s.y) < s.z) { ok = 1.; break; } }
    if (ok < .5) return vec4(0.); vec2 uv = gl_FragCoord.xy / uInR; vec4 t = texture2D(uInT, uv); float z = texture2D(uInD, uv).r * 2. - 1.; z = 2. * uInZ.x * uInZ.y / (uInZ.y + uInZ.x - z * (uInZ.y - uInZ.x)); return vec4(t.rgb * uInB, t.a * uInK * smoothstep(.0, .25, z - dist)); }`;

// ── light inside ──
// A plan of the room with the light that reaches every square metre: lamps (found by their glow) and daylight from the panes, stopped by walls.
const LIT = { v: 'varying vec3 vLw;\n#include <common>', f: `varying vec3 vLw; uniform sampler2D uLm; uniform vec4 uLo; uniform float uLs, uLn, uLd;
  #include <common>`, e: `{ float lv = uLn > 1.5 && vLw.y > uLs - .3 ? 1. : 0.; vec2 q = clamp((vLw.xz + normalize(vec3(0.0001) + (vec4(normal, 0.) * viewMatrix).xyz).xz * .7 - uLo.xy) / uLo.zw, .004, .996); vec2 l = texture2D(uLm, vec2(q.x, (q.y + lv) / uLn)).rg * 3.;
  float up = (vec4(normal, 0.) * viewMatrix).y, hy = vLw.y - lv * uLs; irradiance *= .34 + vec3(1.04, .97, .84) * l.r * mix(1., .72, step(.5, -up)) * (.80 + .24 * smoothstep(0., 2.6, hy)) + vec3(.80, .92, 1.08) * l.g * uLd; }
  #include <lights_fragment_end>` };
export function light(R, o) { for (const _ of lit(R, o)); }
// the same in small pieces: it may stop at every yield and go on later
export function* lit(R, { up = 0, power = 1 } = {}) {
  const B = R.box, S = 1, w = Math.ceil((B[2] - B[0]) / S), h = Math.ceil((B[3] - B[1]) / S), L = up ? 2 : 1, lamp = new Map(), D = new Float32Array(w * h * L), G = new Float32Array(w * h * L);
  R.scene.updateMatrixWorld(true); R.scene.traverse(o => { const g = o.isMesh && o.geometry, q = g && g.attributes.glow; if (!q) return; const p = g.attributes.position, I = g.index?.array, n = I ? I.length : p.count; for (let i = 0; i < n; i += 3) { const x = I ? I[i] : i; if (q.getX(x) < .9) continue; a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, I ? I[i + 1] : i + 1); c.fromBufferAttribute(p, I ? I[i + 2] : i + 2); const X = (a.x + b.x + c.x) / 3, Y = (a.y + b.y + c.y) / 3, Z = (a.z + b.z + c.z) / 3, s = b.sub(a).cross(c.sub(a)).length() / 2, k = Math.round(X / 1.3) + ',' + Math.round(Y / 2) + ',' + Math.round(Z / 1.3), e = lamp.get(k) || lamp.set(k, [0, 0, 0, 0]).get(k); e[0] += X * s; e[1] += Y * s; e[2] += Z * s; e[3] += s; } });
  const clear = (x0, z0, x1, z1, y) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .45); for (let i = 1; i < n; i++) if (R.solid.hit(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0, y)) return false; return true; };
  const spread = (A, x, z, r, lv, f) => { for (let i = Math.max(0, Math.floor((x - r - B[0]) / S)); i < Math.min(w, (x + r - B[0]) / S); i++) for (let j = Math.max(0, Math.floor((z - r - B[1]) / S)); j < Math.min(h, (z + r - B[1]) / S); j++) { const X = B[0] + (i + .5) * S, Z = B[1] + (j + .5) * S, d = Math.hypot(X - x, Z - z); if (d > r) continue; const e = f(X, Z, d); if (e > .008 && (d < 1.2 || clear(x, z, X, Z, lv * up + 2))) A[(lv * h + j) * w + i] += e; } };
  yield; for (const e of lamp.values()) { yield; const x = e[0] / e[3], y = e[1] / e[3], z = e[2] / e[3], p = Math.min(1.15, e[3] * power); if (p < .12) continue; for (let lv = 0; lv < L; lv++) { const H = y - lv * up; if (H < 1.7) continue; const top = R.lid?.(x, z, lv * up + 1.6); if (up && !lv && top && top < y - .6) continue; const r = Math.min(13, H * 2.1); spread(D, x, z, r, lv, (X, Z, d) => p * .62 / (1 + (d / (H * .72)) ** 2) ** 2); } }
  for (const g of R.glass || []) { yield; const lv = up && g.y > up ? 1 : 0, A = g.w * Math.min(4, 2 * (g.h || 2.2)), x = g.x - g.nx * .8, z = g.z - g.nz * .8; spread(G, x, z, 17, lv, (X, Z, d) => { const f = -(X - g.x) * g.nx - (Z - g.z) * g.nz; return f < 0 ? 0 : A * .16 * (f + .6) / (d + .6) / (3 + d * d * .32); }); }
  yield; const T = new Uint8Array(w * h * L * 4); for (let i = 0; i < w * h * L; i++) { T[4 * i] = Math.min(255, D[i] / (1 + .16 * D[i]) * 85); T[4 * i + 1] = Math.min(255, G[i] / (1 + .3 * G[i]) * 85); T[4 * i + 3] = 255; }
  const t = new THREE.DataTexture(T, w, h * L); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; R.lightMap = t; const U = { uLm: { value: t }, uLo: { value: new THREE.Vector4(B[0], B[1], w * S, h * S) }, uLs: { value: up }, uLn: { value: L }, uLd: R.day = { value: 1 } }, done = new Set();
  R.scene.traverse(o => { const m = o.isMesh && o.material; if (!m?.isMeshStandardMaterial || m === PANE || done.has(m)) return; done.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', LIT.v).replace('#include <project_vertex>', '#include <project_vertex>\nvLw = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', LIT.f).replace('#include <lights_fragment_end>', LIT.e); }; m.customProgramCacheKey = () => key + 'lit'; m.needsUpdate = true; });
  R.lamps = lamp.size;
}
